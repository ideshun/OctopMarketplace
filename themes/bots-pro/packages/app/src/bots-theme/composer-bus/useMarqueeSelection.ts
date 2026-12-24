import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from "react";

export interface MarqueeRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface SelectableItemRect {
  key: string;
  rect: MarqueeRect;
}

/**
 * Pure geometry intersection helper for marquee rubber-band selection.
 * Returns keys whose bounding rect overlaps `rect` (strict positive area).
 */
export function computeIntersectingKeys(
  rect: MarqueeRect,
  itemRects: readonly SelectableItemRect[],
): string[] {
  const left = Math.min(rect.left, rect.right);
  const right = Math.max(rect.left, rect.right);
  const top = Math.min(rect.top, rect.bottom);
  const bottom = Math.max(rect.top, rect.bottom);

  const out: string[] = [];
  for (const item of itemRects) {
    const r = item.rect;
    if (r.right <= r.left || r.bottom <= r.top) continue;
    const overlaps =
      r.left < right && r.right > left && r.top < bottom && r.bottom > top;
    if (overlaps) {
      out.push(item.key);
    }
  }
  return out;
}

/**
 * Compute an inclusive range slice between `anchor` and `target` in `orderedKeys`.
 */
export function computeRangeSelection(
  orderedKeys: readonly string[],
  anchor: string | null,
  target: string,
): string[] {
  const targetIdx = orderedKeys.indexOf(target);
  if (targetIdx === -1) return [target];
  if (!anchor) return [target];
  const anchorIdx = orderedKeys.indexOf(anchor);
  if (anchorIdx === -1) return [target];
  const start = Math.min(anchorIdx, targetIdx);
  const end = Math.max(anchorIdx, targetIdx);
  return orderedKeys.slice(start, end + 1);
}

/**
 * Toggle a single key inside a selection set (immutable).
 */
export function toggleSelectionKey(
  prev: ReadonlySet<string>,
  key: string,
): Set<string> {
  const next = new Set(prev);
  if (next.has(key)) next.delete(key);
  else next.add(key);
  return next;
}

export interface UseMarqueeSelectionOptions {
  containerRef: RefObject<HTMLElement | null>;
  orderedKeys: readonly string[];
  enabled?: boolean;
  /** CSS selector for selectable items inside `containerRef`. */
  itemSelector?: string;
  /** Attribute storing the item's key (default: `data-selectable-path`). */
  pathAttribute?: string;
  /** Drag threshold in pixels before rubber-band activates (default: 4). */
  thresholdPx?: number;
}

export interface UseMarqueeSelectionResult {
  selectedPaths: Set<string>;
  selectedCount: number;
  marqueeRect: MarqueeRect | null;
  isSelecting: boolean;
  isSelected: (key: string) => boolean;
  toggleKey: (key: string) => void;
  selectOnly: (key: string) => void;
  clearSelection: () => void;
  /**
   * Handle modifier clicks (`Cmd/Ctrl + Click` or `Shift + Click`).
   * Returns `true` if the click was consumed as multi-selection, `false` if
   * the caller should run its default click behavior (e.g., open preview).
   */
  handleItemClick: (
    key: string,
    event: Pick<
      ReactMouseEvent,
      "metaKey" | "ctrlKey" | "shiftKey" | "preventDefault" | "stopPropagation"
    >,
  ) => boolean;
  /** Attach to the scrollable container's `onPointerDown`. */
  onContainerPointerDown: (event: ReactPointerEvent<HTMLElement>) => void;
}

const INTERACTIVE_SKIP_SELECTOR =
  'button, a, input, textarea, select, [role="menuitem"], [data-marquee-ignore="true"]';

export function useMarqueeSelection({
  containerRef,
  orderedKeys,
  enabled = true,
  itemSelector = "[data-selectable-path]",
  pathAttribute = "data-selectable-path",
  thresholdPx = 4,
}: UseMarqueeSelectionOptions): UseMarqueeSelectionResult {
  const [selectedPaths, setSelectedPaths] = useState<Set<string>>(
    () => new Set(),
  );
  const [marqueeRect, setMarqueeRect] = useState<MarqueeRect | null>(null);
  const anchorRef = useRef<string | null>(null);
  const orderedKeysRef = useRef<readonly string[]>(orderedKeys);
  orderedKeysRef.current = orderedKeys;
  const selectedRef = useRef<Set<string>>(selectedPaths);
  selectedRef.current = selectedPaths;
  const suppressNextClickRef = useRef(false);

  // Drop selected keys that no longer exist in the rendered list.
  useEffect(() => {
    const valid = new Set(orderedKeys);
    setSelectedPaths((prev) => {
      if (prev.size === 0) return prev;
      let changed = false;
      const next = new Set<string>();
      for (const k of prev) {
        if (valid.has(k)) next.add(k);
        else changed = true;
      }
      return changed ? next : prev;
    });
  }, [orderedKeys]);

  // Escape clears active selection.
  useEffect(() => {
    if (!enabled || selectedPaths.size === 0) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSelectedPaths(new Set());
        anchorRef.current = null;
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [enabled, selectedPaths.size]);

  const clearSelection = useCallback(() => {
    setSelectedPaths(new Set());
    anchorRef.current = null;
  }, []);

  const toggleKey = useCallback((key: string) => {
    anchorRef.current = key;
    setSelectedPaths((prev) => toggleSelectionKey(prev, key));
  }, []);

  const selectOnly = useCallback((key: string) => {
    anchorRef.current = key;
    setSelectedPaths(new Set([key]));
  }, []);

  const isSelected = useCallback(
    (key: string) => selectedPaths.has(key),
    [selectedPaths],
  );

  const handleItemClick = useCallback(
    (
      key: string,
      event: Pick<
        ReactMouseEvent,
        | "metaKey"
        | "ctrlKey"
        | "shiftKey"
        | "preventDefault"
        | "stopPropagation"
      >,
    ): boolean => {
      if (!enabled) return false;
      if (suppressNextClickRef.current) {
        suppressNextClickRef.current = false;
        event.preventDefault();
        event.stopPropagation();
        return true;
      }
      if (event.shiftKey) {
        event.preventDefault();
        event.stopPropagation();
        const range = computeRangeSelection(
          orderedKeysRef.current,
          anchorRef.current,
          key,
        );
        if (!anchorRef.current) anchorRef.current = key;
        setSelectedPaths((prev) => {
          const next = new Set(prev);
          for (const item of range) next.add(item);
          return next;
        });
        return true;
      }
      if (event.metaKey || event.ctrlKey) {
        event.preventDefault();
        event.stopPropagation();
        anchorRef.current = key;
        setSelectedPaths((prev) => toggleSelectionKey(prev, key));
        return true;
      }
      return false;
    },
    [enabled],
  );

  const onContainerPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      if (!enabled) return;
      if (event.button !== 0) return;
      const target = event.target as HTMLElement | null;
      if (!target) return;
      // Don't hijack clicks on buttons, inputs, draggable items (unless Shift/Alt held), or scrollbars.
      if (target.closest(INTERACTIVE_SKIP_SELECTOR)) return;
      const container = containerRef.current;
      if (!container) return;
      // Ignore scrollbar clicks on the right/bottom edge.
      const cRect = container.getBoundingClientRect();
      if (
        event.clientX > cRect.left + container.clientWidth ||
        event.clientY > cRect.top + container.clientHeight
      ) {
        return;
      }
      // If pointer starts directly on a draggable row (without Shift/Meta/Ctrl),
      // let native HTML5 drag-and-drop win! Starting in row margins/empty area starts marquee.
      const draggableAncestor = target.closest("[draggable='true']");
      if (
        draggableAncestor &&
        !event.shiftKey &&
        !event.metaKey &&
        !event.ctrlKey
      ) {
        return;
      }

      const startX = event.clientX;
      const startY = event.clientY;
      const additive = event.metaKey || event.ctrlKey || event.shiftKey;
      const baseSelection = additive
        ? new Set(selectedRef.current)
        : new Set<string>();
      let active = false;

      const computeRect = (cx: number, cy: number): MarqueeRect => ({
        left: Math.min(startX, cx),
        top: Math.min(startY, cy),
        right: Math.max(startX, cx),
        bottom: Math.max(startY, cy),
      });

      const handleMove = (moveEvent: PointerEvent) => {
        const dx = moveEvent.clientX - startX;
        const dy = moveEvent.clientY - startY;
        if (!active && Math.hypot(dx, dy) < thresholdPx) {
          return;
        }
        if (!active) {
          active = true;
          suppressNextClickRef.current = true;
        }
        const rect = computeRect(moveEvent.clientX, moveEvent.clientY);
        setMarqueeRect(rect);

        const nodes = container.querySelectorAll<HTMLElement>(itemSelector);
        const itemRects: SelectableItemRect[] = [];
        nodes.forEach((node) => {
          const key = node.getAttribute(pathAttribute);
          if (!key) return;
          const r = node.getBoundingClientRect();
          itemRects.push({
            key,
            rect: {
              left: r.left,
              top: r.top,
              right: r.right,
              bottom: r.bottom,
            },
          });
        });
        const hit = computeIntersectingKeys(rect, itemRects);
        const next = new Set(baseSelection);
        for (const k of hit) next.add(k);
        setSelectedPaths(next);
        if (hit.length > 0) {
          anchorRef.current = hit[hit.length - 1];
        }
      };

      const cleanup = () => {
        window.removeEventListener("pointermove", handleMove);
        window.removeEventListener("pointerup", handleUp);
        window.removeEventListener("pointercancel", handleUp);
        setMarqueeRect(null);
        if (active) {
          // Reset click suppression on next tick after click event bubbles.
          window.setTimeout(() => {
            suppressNextClickRef.current = false;
          }, 0);
        }
      };

      const handleUp = () => {
        cleanup();
      };

      window.addEventListener("pointermove", handleMove);
      window.addEventListener("pointerup", handleUp);
      window.addEventListener("pointercancel", handleUp);
    },
    [containerRef, enabled, itemSelector, pathAttribute, thresholdPx],
  );

  return {
    selectedPaths,
    selectedCount: selectedPaths.size,
    marqueeRect,
    isSelecting: marqueeRect !== null,
    isSelected,
    toggleKey,
    selectOnly,
    clearSelection,
    handleItemClick,
    onContainerPointerDown,
  };
}
