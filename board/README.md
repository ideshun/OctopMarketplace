<div align="center">

<img src="./icon.png" width="84" height="84" alt="Octop Board Icon" />

# Octop Board

**Mission Control, Agent Session Monitoring, Async Task Orchestration & Voice Announcements for [Octop](https://github.com/TencentCloud/Octop)**

[![Release](https://img.shields.io/github/v/release/ideshun/octop-board?style=flat-square)](https://github.com/ideshun/octop-board/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg?style=flat-square)](./LICENSE)
[![Python](https://img.shields.io/badge/Python-3.11+-3776AB?style=flat-square&logo=python&logoColor=white)](https://www.python.org/)
[![Zero-Patch Extension](https://img.shields.io/badge/Octop-octop.extensions-000000?style=flat-square)](https://github.com/TencentCloud/Octop)

English | [简体中文](./README.zh-CN.md) | [日本語](./README.ja.md)

</div>

---

## Overview

**Octop Board** is a zero-patch extension and companion agent toolset for **Octop**. It brings a centralized operational control plane to multi-agent workspaces—combining an asynchronous task board, real-time fleet & session telemetry, AI-assisted task decomposition/polishing, and an event-driven voice announcer—without modifying a single file in Octop's core repository.

> **Design Philosophy**: Inspired by agent-first workflow practices across the broader open-source agent ecosystem (such as task-queue orchestration and triage decomposition seen in Hermes Agent, and fleet/session mission control patterns in the OpenClaw ecosystem), Octop Board adapts these ideas natively to Octop's `octop.extensions` architecture, JWT auth layer, `AppRuntime`, and `VoiceManager`.

### Preview

![Octop Board Plugin App Preview](https://raw.githubusercontent.com/ideshun/octop-board/main/docs/screenshots/octop-board-plugin-app.png)

---

## Key Features

### 1. Zero-Patch Native Integration
- **Standard Server Extension**: Registers via Python's `octop.extensions` entry point—automatically mounts `/board`, `/api/board/*`, and `/ws/board` ahead of Octop's SPA fallback, with zero patches to Octop's core repository.
- **Native Octop Plugin App (Zero-Patch Sidebar & Permissions)**: Declares `apps: [board]` in `plugin.yaml` as a self-contained sandboxed `iframe` Plugin App (`/apps/board/board`), natively appearing under Octop's **Apps** sidebar section with custom navigation ordering/grouping and per-app role permissions—no patches to Octop required. Standalone `/board/` access remains supported for older versions or dedicated windows.
- **Dual-Mode Host Bridge & Resilience**: Seamlessly switches between Octop's `postMessage` API/asset proxy (sandboxed Plugin App) and direct same-origin JWT calls (`/board/`). Uses one-time WebSocket tickets (`/api/board/ws-ticket` → `/ws/board?ticket=...`) with automatic incremental polling fallback (`/api/board/sync`), JSON data-URL TTS synthesis (`/api/board/voice/tts`), and server-persisted UI preferences (`/api/board/ui-prefs`).
- **Self-Contained Persistence**: Stores boards, cards, comments, audit events, and voice preferences in an isolated WAL-mode SQLite database (`~/.octop/board.db`) and config in `~/.octop/board.config.json`, keeping Octop's control-plane schema untouched.

### 2. Multi-Entry Async Task Board & Triage Decomposition
- **Two-Row Responsive Board (with Single-Row Option)**: Displays all 7 lifecycle columns at a glance (`Triage`, `Todo`, `Ready`, `In Progress` on the top row; `Review`, `Blocked`, `Done` on the bottom row), each with independent internal scrolling and HTML5 drag-and-drop.
- **7-Stage Agent Lifecycle**:
  - `Triage` — Raw goals waiting for scoping; supports one-click or automated **AI Triage Decomposition** into 2–5 linked `Todo` sub-tasks with `depends_on` edges.
  - `Todo` — Scoped backlog (never auto-dispatched).
  - `Ready` — Dispatch queue; the background dispatcher respects priority, prerequisite dependencies (`depends_on`), and per-agent WIP limits.
  - `In Progress` — Live execution with real-time streaming output & tool-call previews.
  - `Review` — Human-in-the-loop review gate & tool approval checkpoint (opens in read-only review mode by default with one-click unlock, Markdown rendering, direct approval, or instruction-attached re-dispatch).
  - `Blocked` — Execution errors or agent-reported blockers.
  - `Done` — Confirmed completion that automatically unlocks dependent downstream cards.
- **Three Ways to Create Tasks**:
  1. Directly in the `/board` UI (with **AI Description Polish**, provider-grouped model selector, and Markdown preview).
  2. From any Octop chat, IM group (QQ/Slack/Feishu/etc.), or cron job via the optional `board_*` agent tool plugin.
  3. One-click **Promote Session → Task** directly from the live Sessions Monitor.
- **Full Chat Thread Continuity**: Every dispatched card binds to a standard Octop Dashboard thread (`rebind=False`, preserving your active 1:1 DM), projects complete turn history into Octop's message store, and opens cleanly at `/chat/{agentId}/{threadId}`.

### 3. Fleet Telemetry & Live Agent Sessions Monitor
- **At-a-Glance Telemetry Strip**: Tracks online/busy agents, in-progress/review/blocked card counts, active sessions, today & 7-day token consumption, per-card token usage, and enabled cron jobs.
- **Live Agent Fleet Rail**: Displays authenticated agent avatars, live runtime indicators, active session counts, and one-click filtering.
- **Dedicated Sessions View**: Inspect live (`in-flight`) and recent conversations across all accessible agents, channels, and token budgets; jump straight into any conversation or promote it into a tracked board task.
- **Collapsible Live Activity Feed**: Real-time audit stream with unread badge, explicit close/collapse controls, and edge reopen handle.

### 4. Event-Driven Voice Announcer
- **Dual-Engine Playback**: Prioritizes Octop's configured server-side TTS (`POST /api/voice/tts`) with seamless fallback to the browser's Web Speech API (zero external cost).
- **Per-Agent Voices**: Map individual `agent_id=voice_id` pairs so different agents report in distinct voices.
- **Smart Anti-Storm Queue**:
  - **P0 (Urgent)**: Preempts queue with alert chime for HITL approvals, execution failures, and blockers.
  - **P1 (Milestones)**: Ordered announcements for task completion, review readiness, dispatch, and triage decomposition.
  - **P2 (Routine)**: Opt-in announcements for manual card creation/moves.
  - Configurable **coalescing window** merges rapid bursts into concise summaries, plus **quiet hours** and one-click browser audio unlock.

---

## Architecture

```text
Browser (/board — Same-Origin SPA, zero external CDN)
  ├── REST: /api/board/*      (Protected by Octop JWT middleware)
  ├── WS:   /ws/board         (Live cards, stream previews, telemetry, voice events)
  └── TTS:  /api/voice/tts    (Reuses Octop VoiceManager + Web Speech fallback)
                     │
          octop-board (octop.extensions)
  ┌──────────────────┼──────────────────────┐
  ▼                  ▼                      ▼
Task Store &      Telemetry &            Voice Policy
Dispatcher        Sessions Hub           (P0/P1/P2, Coalescing,
  │                 │                     Quiet Hours, Per-Agent Voice)
  ├─ ~/.octop/board.db (WAL SQLite)
  ├─ Octop AppRuntime (AgentManager, Gateway, ThreadRegistry, CronManager)
  └─ Companion Harness Tool Plugin (board_list/show/create/comment/block/complete)
```

---

## Installation

### 1. Install from the Octop Marketplace (Recommended)

Install **Board** from Octop's plugin marketplace. The plugin's bundled `requirements.txt` automatically installs the matching [`octop-board`](https://pypi.org/project/octop-board/) Python backend into Octop's environment. Restart Octop after the first installation or a backend upgrade, then open **`http://<your-octop-host>:<port>/board`**.

For manual installs, install the server extension into the same Python virtual environment that runs Octop:

```bash
# From PyPI (recommended for manual installs)
uv pip install --python /path/to/octop/.venv/bin/python octop-board==0.3.1

# Or from a GitHub Release wheel
uv pip install --python /path/to/octop/.venv/bin/python --no-deps \
  https://github.com/ideshun/octop-board/releases/download/v0.3.1/octop_board-0.3.1-py3-none-any.whl

# Or from a local clone (editable mode for development)
uv pip install --python /path/to/octop/.venv/bin/python --no-deps -e ./octop-board
```

Restart your Octop service after manual backend installation.

### 2. Install the Plugin App & Agent Tool Plugin (Recommended)

Installing the companion plugin ZIP adds the native **Apps → Board** sidebar entry (`/apps/board/board`) and exposes `board_*` tools (`board_list`, `board_show`, `board_create`, `board_comment`, `board_block`, `board_complete`) so your Octop agents can read and update the board autonomously from any chat or IM channel.

- **Via Octop Dashboard**: Go to **Admin → Plugins → Install from URL**, and paste the plugin ZIP URL from the [Releases](https://github.com/ideshun/octop-board/releases) page (`octop-board-plugin-v0.3.1.zip`).
- **Via CLI**:
  ```bash
  octop plugin install ./octop-board --force
  ```

After installation, enable **Octop Board** per agent under **Personalization → Plugins**.

---

## Configuration

Settings can be managed visually under **Admin → Plugins → Board → Settings** (persisted to `~/.octop/board.config.json`) or overridden via environment variables (**precedence: environment variable > config file > default**). Sidebar placement, grouping, and per-app access permissions are managed natively by Octop's **Customize Navigation** and **Role Permissions**.

| Setting / Env Var | Description | Default | Hot Reload |
| --- | --- | --- | --- |
| `OCTOP_BOARD_POLL_SECONDS` (`poll_seconds`) | Background dispatcher polling interval (seconds, `0.5`–`60`) | `3.0` | Instant |
| `OCTOP_BOARD_DB` (`db_path`) | Path to the SQLite database file | `~/.octop/board.db` | Restart required |

---

## Key API Endpoints

All `/api/board/*` endpoints inherit Octop's JWT authentication automatically.

| Method & Path | Description |
| --- | --- |
| `GET /api/board/bootstrap` | Initial payload: boards, cards, available models, telemetry, sessions, and voice settings |
| `GET/POST/PATCH/DELETE /api/board/boards` | Multi-board management (WIP limit, auto-dispatch, Triage decomposer settings) |
| `GET/POST/PATCH/DELETE /api/board/cards` | Task card CRUD, drag-and-drop column transitions, and comments |
| `POST /api/board/cards/{id}/dispatch` | Dispatch or re-dispatch a card to an agent (with optional extra instruction) |
| `POST /api/board/cards/{id}/complete` | Approve or mark any card (agent or human) as completed with summary note |
| `POST /api/board/cards/{id}/decompose` | Run AI Triage decomposition into linked `Todo` sub-tasks |
| `POST /api/board/polish` | AI-polish or draft structured Markdown task descriptions & acceptance criteria |
| `POST /api/board/sessions/promote` | Convert an existing agent conversation into a tracked board task |
| `GET/PUT /api/board/voice/settings` | Manage voice engine, speed, priority filters, quiet hours, and per-agent voice mapping |
| `WS /ws/board?token=<jwt>` | Real-time push channel for board events, live output streams, and voice announcements |

---

## Development & Testing

```bash
# Lint & format
ruff check .
ruff format --check .

# Run unit & router tests (requires Octop in the Python environment)
pytest -v

# Check frontend ES module syntax
node --check src/octop_board/web/markdown.js
node --check src/octop_board/web/voice.js
node --check src/octop_board/web/app.js
node --check ui/dist/settings.js

# Build release artifacts (wheel, sdist, and clean plugin ZIP)
python scripts/pack_plugin.py
```

---

## Community & Contact

QQ Groups:

- **Harness Discussion**: `1032295728`
- **Octop Discussion & Feedback**: `967323892`

---

## License

Released under the [MIT License](./LICENSE).
