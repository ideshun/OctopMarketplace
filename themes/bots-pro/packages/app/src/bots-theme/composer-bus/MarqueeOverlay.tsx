import { createPortal } from "react-dom";
import type { MarqueeRect } from "./useMarqueeSelection";

/**
 * Translucent shadcn rubber-band selection rectangle rendered via portal
 * in viewport coordinates so scrollable containers never drift.
 */
export function MarqueeOverlay({ rect }: { rect: MarqueeRect | null }) {
  if (!rect || typeof document === "undefined") return null;
  const width = Math.max(0, rect.right - rect.left);
  const height = Math.max(0, rect.bottom - rect.top);
  if (width < 2 && height < 2) return null;

  return createPortal(
    <div
      data-slot="marquee-overlay"
      aria-hidden
      className="pointer-events-none fixed z-[60] rounded-sm border border-primary/60 bg-primary/10"
      style={{
        left: rect.left,
        top: rect.top,
        width,
        height,
      }}
    />,
    document.body,
  );
}
