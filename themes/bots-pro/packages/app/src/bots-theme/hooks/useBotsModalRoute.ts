import { FULLSCREEN_PATHS } from "../../routes";

export type LocalSettingsTab =
  | "account:profile"
  | "account:appearance"
  | "account:security";

export function isChatRoutePath(pathname: string): boolean {
  return (
    pathname === "/" || pathname === "/chat" || pathname.startsWith("/chat/")
  );
}

export function parseChatRouteParams(pathname: string): {
  agentId?: string;
  threadId?: string;
} {
  if (!pathname.startsWith("/chat/")) return {};
  const parts = pathname.slice("/chat/".length).split("/").filter(Boolean);
  const decode = (raw: string | undefined) => {
    if (!raw) return undefined;
    try {
      return decodeURIComponent(raw);
    } catch {
      return raw;
    }
  };
  return {
    agentId: decode(parts[0]),
    threadId: decode(parts[1]),
  };
}

export function isFullscreenSettingsPath(pathname: string): boolean {
  if (isChatRoutePath(pathname)) return false;
  if (FULLSCREEN_PATHS.has(pathname)) return true;
  for (const prefix of FULLSCREEN_PATHS) {
    if (prefix !== "/chat" && pathname.startsWith(`${prefix}/`)) {
      return true;
    }
  }
  return false;
}

const NESTED_OVERLAY_SELECTOR = [
  '[data-slot="dialog-content"]',
  '[data-slot="sheet-content"]',
  '[data-slot="alert-dialog-content"]',
  '[data-slot="popover-content"]',
  '[data-slot="menu-content"]',
  '[data-slot="select-content"]',
  '[role="dialog"]:not([data-bots-settings-modal="true"])',
  '[role="alertdialog"]',
  '[role="menu"]',
  '[role="listbox"]',
  ".ant-modal-wrap",
  ".ant-drawer-open",
].join(",");

function isElementVisible(el: Element): boolean {
  if (el.getAttribute("aria-hidden") === "true") return false;
  if (el.hasAttribute("hidden")) return false;
  if (el instanceof HTMLElement) {
    const style = el.style;
    if (style.display === "none" || style.visibility === "hidden") return false;
  }
  return true;
}

/**
 * Returns true when any inner Base UI / @octop/ui modal, sheet, popover, menu,
 * or select listbox is mounted above SettingsConsoleModal.
 */
export function hasNestedOverlayOpen(
  rootDoc: Document | undefined = typeof document !== "undefined"
    ? document
    : undefined,
): boolean {
  if (!rootDoc) return false;
  const nodes = rootDoc.querySelectorAll(NESTED_OVERLAY_SELECTOR);
  for (const node of nodes) {
    if (isElementVisible(node)) {
      return true;
    }
  }
  return false;
}

export function shouldCloseSettingsModalOnEscape(
  event: Pick<KeyboardEvent, "key" | "defaultPrevented">,
  rootDoc: Document | undefined = typeof document !== "undefined"
    ? document
    : undefined,
): boolean {
  if (event.key !== "Escape" || event.defaultPrevented) return false;
  return !hasNestedOverlayOpen(rootDoc);
}
