"""Harness tool plugin entry for Octop Board.

Install via ``octop plugin install ./plugins/octop-board`` so agents can read,
create, comment on, block, and complete cards on the shared SQLite board from
any chat, IM group, or scheduled run.
"""

from __future__ import annotations

import json
import time
from typing import Any

from octop_board.config import (
    build_settings_payload,
    load_config,
    resolve_effective_db_path,
    save_config,
    validate_config_values,
)
from octop_board.extension import extension as board_extension
from octop_board.store import KanbanStore


def _store() -> KanbanStore:
    db_path, _env = resolve_effective_db_path(octop_home=board_extension.octop_home)
    return KanbanStore(db_path)


class BoardSettingsProvider:
    """Octop generic plugin settings provider exposed in Admin → Plugins → Octop Board."""

    async def get_settings(self, context: dict[str, Any]) -> dict[str, Any]:
        del context
        return build_settings_payload(
            octop_home=board_extension.octop_home,
            mounted_path=board_extension.mounted_path,
            active_db_path=board_extension.active_db_path,
            active_poll_seconds=board_extension.active_poll_seconds,
        )

    async def save_settings(self, context: dict[str, Any], values: dict[str, Any]) -> None:
        del context
        current = load_config(board_extension.octop_home)
        updated = validate_config_values(values, base=current)
        save_config(updated, board_extension.octop_home)
        board_extension.apply_runtime_config(updated)


def _json(data: Any) -> str:
    return json.dumps(data, ensure_ascii=False, indent=2)


async def board_list(
    column: str = "",
    assignee_id: str = "",
    board_id: str = "",
    limit: int = 30,
) -> str:
    """List cards from Octop Board, optionally filtered by column or assignee."""
    store = _store()
    cards = store.list_cards(
        board_id=board_id.strip() or None,
        column=column.strip() or None,
        assignee_id=assignee_id.strip() or None,
    )
    capped = max(1, min(100, int(limit)))
    return _json(
        [
            {
                "id": c["id"],
                "board_id": c["board_id"],
                "title": c["title"],
                "column": c["column"],
                "priority": c["priority"],
                "assignee_id": c["assignee_id"],
                "assignee_name": c["assignee_name"],
                "run_status": c["run_status"],
                "tags": c["tags"],
            }
            for c in cards[:capped]
        ]
    )


async def board_show(card_id: str) -> str:
    """Show full details and comments for a Board card."""
    store = _store()
    card = store.get_card(card_id.strip())
    if card is None:
        return _json({"error": f"card {card_id!r} not found"})
    card["comments"] = store.list_comments(card["id"])
    return _json(card)


async def board_create(
    title: str,
    description: str = "",
    column: str = "todo",
    priority: str = "medium",
    assignee_id: str = "",
    tags: str = "",
    board_id: str = "",
) -> str:
    """Create a new task card on Octop Board (from chat, IM, or task decomposition)."""
    store = _store()
    target_board = board_id.strip()
    user_id = 1
    if target_board:
        board = store.get_board(target_board)
        if board is None:
            return _json({"error": f"board {target_board!r} not found"})
        user_id = int(board["user_id"])
    else:
        existing_cards = store.list_cards()
        if existing_cards:
            target_board = existing_cards[0]["board_id"]
            user_id = int(existing_cards[0]["user_id"])
        else:
            board = store.ensure_default_board(user_id)
            target_board = board["id"]

    tag_list = [t.strip() for t in tags.split(",") if t.strip()]
    card = store.create_card(
        board_id=target_board,
        user_id=user_id,
        title=title,
        description=description,
        column=column,
        priority=priority,
        assignee_type="agent" if assignee_id.strip() else "unassigned",
        assignee_id=assignee_id.strip(),
        tags=tag_list,
    )
    store.record_event(
        board_id=target_board,
        card_id=card["id"],
        user_id=user_id,
        event_type="card.created",
        actor="agent",
        message=f"专家创建任务「{card['title']}」",
    )
    return _json(card)


async def board_comment(card_id: str, body: str, author_name: str = "agent") -> str:
    """Append a progress note or artifact comment onto a Board card."""
    store = _store()
    card = store.get_card(card_id.strip())
    if card is None:
        return _json({"error": f"card {card_id!r} not found"})
    comment = store.add_comment(
        card_id=card["id"],
        user_id=card["user_id"],
        body=body,
        author_type="agent",
        author_id=card.get("assignee_id") or "",
        author_name=author_name.strip() or card.get("assignee_name") or "agent",
    )
    return _json(comment)


async def board_block(card_id: str, reason: str) -> str:
    """Mark a Board card as blocked with a clear reason."""
    store = _store()
    card = store.get_card(card_id.strip())
    if card is None:
        return _json({"error": f"card {card_id!r} not found"})
    updated = store.update_card(
        card["id"],
        fields={
            "column": "blocked",
            "run_status": "blocked",
            "last_error": reason.strip()[:1000],
        },
    )
    assert updated is not None
    store.add_comment(
        card_id=card["id"],
        user_id=card["user_id"],
        body=f"[阻塞原因] {reason.strip()}",
        author_type="agent",
        author_id=card.get("assignee_id") or "",
        author_name=card.get("assignee_name") or "agent",
    )
    store.record_event(
        board_id=card["board_id"],
        card_id=card["id"],
        user_id=card["user_id"],
        event_type="card.blocked",
        severity="warn",
        actor=card.get("assignee_name") or "agent",
        message=f"任务「{card['title']}」被标记为阻塞：{reason.strip()[:180]}",
    )
    return _json(updated)


async def board_complete(card_id: str, summary: str, move_to: str = "review") -> str:
    """Record completion summary on a card and move it to 'review' (default) or 'done'."""
    store = _store()
    card = store.get_card(card_id.strip())
    if card is None:
        return _json({"error": f"card {card_id!r} not found"})
    target = "done" if move_to.strip().lower() == "done" else "review"
    updated = store.update_card(
        card["id"],
        fields={
            "column": target,
            "run_status": "completed",
            "last_summary": summary.strip()[:2000],
            "last_error": "",
            "completed_at": time.time(),
        },
    )
    assert updated is not None
    store.record_event(
        board_id=card["board_id"],
        card_id=card["id"],
        user_id=card["user_id"],
        event_type="card.completed" if target == "done" else "card.review_ready",
        severity="success",
        actor=card.get("assignee_name") or "agent",
        message=summary.strip()[:220],
    )
    return _json(updated)


def setup(ctx: Any) -> None:
    ctx.tool("board_list", board_list, description="列出 Octop Board 任务卡，可按列或专家筛选")
    ctx.tool("board_show", board_show, description="查看某张任务卡的完整详情与评论")
    ctx.tool("board_create", board_create, description="在 Octop Board 中创建新任务卡或子任务")
    ctx.tool("board_comment", board_comment, description="向任务卡追加进度汇报或产物说明")
    ctx.tool("board_block", board_block, description="将任务卡标记为已阻塞并记录原因")
    ctx.tool("board_complete", board_complete, description="提交任务卡成果摘要并移入待验收或已完成")
    register_settings = getattr(ctx, "settings", None)
    if callable(register_settings):
        register_settings(BoardSettingsProvider())
