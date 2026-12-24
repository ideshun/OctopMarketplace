import { useEffect, useState } from "react";

/**
 * 聊天主列是否处于「窄屏」紧凑状态（与输入框工具栏 compact 阈值对齐：
 * 工具栏宽 ≤ 560px ≈ chat-main 容器宽 ≤ 640px）。
 * 用于消息元信息在小屏下自动收起为图标/折叠标签。
 */
const COMPACT_CHAT_COLUMN_WIDTH = 640;

export function useCompactChatColumn(): boolean {
  const [compact, setCompact] = useState(false);

  useEffect(() => {
    const el = document.querySelector(".chat-main");
    if (!el) return;
    const update = (width: number) =>
      setCompact(width > 0 && width <= COMPACT_CHAT_COLUMN_WIDTH);
    update(el.getBoundingClientRect().width);
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) update(entry.contentRect.width);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return compact;
}
