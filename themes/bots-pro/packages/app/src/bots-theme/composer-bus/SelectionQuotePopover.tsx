import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { Copy, Plus } from "lucide-react";
import { message } from "@/utils/message";
import { useComposerBridgeOptional } from "./ComposerBridgeContext";

export interface SelectionQuotePopoverProps {
  containerRef: RefObject<HTMLElement | null>;
  filePath?: string;
  language?: string;
  enabled?: boolean;
}

interface FloatingSelection {
  text: string;
  left: number;
  top: number;
  placement: "above" | "below";
  startLine?: number;
  endLine?: number;
}

/**
 * Best-effort line range calculator when selection lives inside a `<pre>`
 * plain-text source container.
 */
function inferLineRangeFromRange(
  container: HTMLElement,
  range: Range,
): { startLine?: number; endLine?: number } {
  const pre =
    container.tagName === "PRE" ? container : container.querySelector("pre");
  if (
    !pre ||
    !pre.contains(range.startContainer) ||
    !pre.contains(range.endContainer)
  ) {
    return {};
  }
  try {
    const beforeStart = document.createRange();
    beforeStart.selectNodeContents(pre);
    beforeStart.setEnd(range.startContainer, range.startOffset);
    const startLine = beforeStart.toString().split("\n").length;

    const beforeEnd = document.createRange();
    beforeEnd.selectNodeContents(pre);
    beforeEnd.setEnd(range.endContainer, range.endOffset);
    const endLine = beforeEnd.toString().split("\n").length;

    return {
      startLine,
      endLine: Math.max(startLine, endLine),
    };
  } catch {
    return {};
  }
}

const POPOVER_HALF_WIDTH = 115;
const VIEWPORT_PAD = 10;

/**
 * Floating shadcn pill attached to text/Markdown preview containers in Col 3.
 * When the user selects non-empty text inside `containerRef`, floats
 * `[+ 添加到输入框] [复制]` right above (or below) the selection rect.
 */
export function SelectionQuotePopover({
  containerRef,
  filePath,
  language,
  enabled = true,
}: SelectionQuotePopoverProps) {
  const { t } = useTranslation();
  const composer = useComposerBridgeOptional();
  const [selection, setSelection] = useState<FloatingSelection | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  const readSelection = useCallback(() => {
    if (!enabled || !composer) {
      setSelection(null);
      return;
    }
    const container = containerRef.current;
    if (!container) {
      setSelection(null);
      return;
    }
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || sel.isCollapsed) {
      setSelection(null);
      return;
    }
    const text = sel.toString().trim();
    if (!text) {
      setSelection(null);
      return;
    }
    const anchor = sel.anchorNode;
    const focus = sel.focusNode;
    if (
      !anchor ||
      !focus ||
      !container.contains(anchor) ||
      !container.contains(focus)
    ) {
      setSelection(null);
      return;
    }

    const range = sel.getRangeAt(0);
    const rect = range.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) {
      setSelection(null);
      return;
    }

    const vw = window.innerWidth;
    const centerX = rect.left + rect.width / 2;
    const clampedLeft = Math.max(
      VIEWPORT_PAD + POPOVER_HALF_WIDTH,
      Math.min(centerX, vw - VIEWPORT_PAD - POPOVER_HALF_WIDTH),
    );
    const showAbove = rect.top > 56;
    const top = showAbove ? rect.top - 8 : rect.bottom + 8;
    const lines = inferLineRangeFromRange(container, range);

    setSelection({
      text,
      left: clampedLeft,
      top,
      placement: showAbove ? "above" : "below",
      startLine: lines.startLine,
      endLine: lines.endLine,
    });
  }, [composer, containerRef, enabled]);

  useEffect(() => {
    if (!enabled || !composer) {
      setSelection(null);
      return;
    }
    let rafId = 0;
    const schedule = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(readSelection);
    };

    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (popoverRef.current && target && popoverRef.current.contains(target)) {
        return;
      }
      if (
        containerRef.current &&
        target &&
        !containerRef.current.contains(target)
      ) {
        setSelection(null);
      }
    };

    const handleScroll = () => {
      setSelection(null);
    };

    document.addEventListener("mouseup", schedule);
    document.addEventListener("keyup", schedule);
    document.addEventListener("selectionchange", schedule);
    window.addEventListener("pointerdown", handlePointerDown, true);
    window.addEventListener("scroll", handleScroll, true);

    return () => {
      cancelAnimationFrame(rafId);
      document.removeEventListener("mouseup", schedule);
      document.removeEventListener("keyup", schedule);
      document.removeEventListener("selectionchange", schedule);
      window.removeEventListener("pointerdown", handlePointerDown, true);
      window.removeEventListener("scroll", handleScroll, true);
    };
  }, [composer, containerRef, enabled, readSelection]);

  if (!selection || !composer || typeof document === "undefined") return null;

  const lineBadge =
    selection.startLine != null
      ? selection.endLine != null && selection.endLine !== selection.startLine
        ? ` L${selection.startLine}-L${selection.endLine}`
        : ` L${selection.startLine}`
      : "";

  return createPortal(
    <div
      ref={popoverRef}
      data-slot="selection-quote-popover"
      data-marquee-ignore="true"
      onMouseDown={(e) => {
        // Keep browser text selection intact until click fires.
        e.preventDefault();
      }}
      className="fixed z-[65] flex -translate-x-1/2 items-center gap-1 rounded-full border border-border bg-popover/95 px-1.5 py-1 shadow-md backdrop-blur-sm"
      style={{
        left: selection.left,
        top: selection.top,
        transform:
          selection.placement === "above"
            ? "translate(-50%, -100%)"
            : "translate(-50%, 0)",
      }}
    >
      <button
        type="button"
        onClick={() => {
          composer.addQuote({
            text: selection.text,
            filePath,
            startLine: selection.startLine,
            endLine: selection.endLine,
            language,
          });
          window.getSelection()?.removeAllRanges();
          setSelection(null);
        }}
        className="inline-flex h-6 cursor-pointer items-center gap-1 rounded-full border-0 bg-primary px-2.5 text-[11px] font-medium whitespace-nowrap text-primary-foreground transition-opacity hover:opacity-90"
      >
        <Plus className="size-3" />
        <span>
          {t("botsTheme.selection.addToComposer", "添加到输入框")}
          {lineBadge}
        </span>
      </button>
      <button
        type="button"
        onClick={() => {
          void navigator.clipboard?.writeText(selection.text).then(
            () => {
              message.success(t("common.copied", "已复制"));
            },
            () => undefined,
          );
          window.getSelection()?.removeAllRanges();
          setSelection(null);
        }}
        className="inline-flex h-6 cursor-pointer items-center gap-1 rounded-full border-0 bg-transparent px-2 text-[11px] font-medium whitespace-nowrap text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
      >
        <Copy className="size-3" />
        <span>{t("common.copy", "复制")}</span>
      </button>
    </div>,
    document.body,
  );
}
