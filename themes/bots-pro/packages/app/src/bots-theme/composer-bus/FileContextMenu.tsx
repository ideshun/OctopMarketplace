import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { cn } from "@octop/ui";

export interface FileContextMenuItem {
  key: string;
  label: string;
  icon?: ReactNode;
  shortcut?: string;
  danger?: boolean;
  disabled?: boolean;
  dividerBefore?: boolean;
  onSelect: () => void;
}

export interface FileContextMenuProps {
  open: boolean;
  x: number;
  y: number;
  items: readonly FileContextMenuItem[];
  onClose: () => void;
}

const VIEWPORT_PADDING = 8;

/**
 * Clean shadcn right-click context menu rendered in a portal at z-[70],
 * clamped within viewport bounds, closing on outside click, Escape, or scroll.
 */
export function FileContextMenu({
  open,
  x,
  y,
  items,
  onClose,
}: FileContextMenuProps) {
  const menuRef = useRef<HTMLDivElement | null>(null);
  const [pos, setPos] = useState<{ left: number; top: number }>({
    left: x,
    top: y,
  });

  useLayoutEffect(() => {
    if (!open) return;
    const menu = menuRef.current;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const width = menu?.offsetWidth ?? 210;
    const height = menu?.offsetHeight ?? items.length * 34 + 12;

    const clampedLeft = Math.max(
      VIEWPORT_PADDING,
      Math.min(x, vw - width - VIEWPORT_PADDING),
    );
    const clampedTop = Math.max(
      VIEWPORT_PADDING,
      Math.min(y, vh - height - VIEWPORT_PADDING),
    );
    setPos({ left: clampedLeft, top: clampedTop });
    menu
      ?.querySelector<HTMLButtonElement>(
        'button[role="menuitem"]:not(:disabled)',
      )
      ?.focus({ preventScroll: true });
  }, [open, x, y, items.length]);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (menuRef.current && target && menuRef.current.contains(target)) {
        return;
      }
      onClose();
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    const handleScrollOrResize = () => {
      onClose();
    };

    window.addEventListener("pointerdown", handlePointerDown, true);
    window.addEventListener("keydown", handleKeyDown, true);
    window.addEventListener("scroll", handleScrollOrResize, true);
    window.addEventListener("resize", handleScrollOrResize);
    return () => {
      window.removeEventListener("pointerdown", handlePointerDown, true);
      window.removeEventListener("keydown", handleKeyDown, true);
      window.removeEventListener("scroll", handleScrollOrResize, true);
      window.removeEventListener("resize", handleScrollOrResize);
    };
  }, [open, onClose]);

  if (!open || items.length === 0 || typeof document === "undefined") {
    return null;
  }

  return createPortal(
    <div
      ref={menuRef}
      role="menu"
      data-slot="file-context-menu"
      data-marquee-ignore="true"
      className="fixed z-[70] min-w-[196px] max-w-[280px] rounded-lg border border-border bg-popover p-1 text-popover-foreground shadow-lg ring-1 ring-black/5 dark:ring-white/10"
      style={{ left: pos.left, top: pos.top }}
      onContextMenu={(e) => {
        e.preventDefault();
      }}
    >
      {items.map((item) => (
        <div key={item.key}>
          {item.dividerBefore && (
            <div className="my-1 h-px bg-border" role="separator" />
          )}
          <button
            type="button"
            role="menuitem"
            disabled={item.disabled}
            onClick={(e) => {
              e.stopPropagation();
              if (item.disabled) return;
              onClose();
              item.onSelect();
            }}
            className={cn(
              "flex w-full cursor-pointer items-center gap-2 rounded-md border-0 bg-transparent px-2.5 py-1.5 text-left text-xs transition-colors",
              "hover:bg-accent hover:text-accent-foreground focus-visible:bg-accent focus-visible:outline-none",
              item.danger &&
                "text-destructive hover:bg-destructive/10 hover:text-destructive",
              item.disabled &&
                "cursor-not-allowed opacity-45 hover:bg-transparent",
            )}
          >
            {item.icon ? (
              <span className="inline-flex size-3.5 shrink-0 items-center justify-center opacity-80">
                {item.icon}
              </span>
            ) : null}
            <span className="min-w-0 flex-1 truncate">{item.label}</span>
            {item.shortcut ? (
              <span className="ml-2 shrink-0 font-mono text-[10px] text-muted-foreground">
                {item.shortcut}
              </span>
            ) : null}
          </button>
        </div>
      ))}
    </div>,
    document.body,
  );
}

export interface ContextMenuState<T> {
  open: boolean;
  x: number;
  y: number;
  target: T | null;
  openAt: (event: ReactMouseEvent, target: T) => void;
  close: () => void;
}

export function useContextMenuState<T>(): ContextMenuState<T> {
  const [state, setState] = useState<{
    open: boolean;
    x: number;
    y: number;
    target: T | null;
  }>({ open: false, x: 0, y: 0, target: null });

  const openAt = useCallback((event: ReactMouseEvent, target: T) => {
    event.preventDefault();
    event.stopPropagation();
    setState({
      open: true,
      x: event.clientX,
      y: event.clientY,
      target,
    });
  }, []);

  const close = useCallback(() => {
    setState((prev) => (prev.open ? { ...prev, open: false } : prev));
  }, []);

  return {
    open: state.open,
    x: state.x,
    y: state.y,
    target: state.target,
    openAt,
    close,
  };
}
