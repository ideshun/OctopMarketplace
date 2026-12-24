import { request } from "../request";

export type ExtensionNavGroup = "top" | "settings" | "control" | "admin";

export interface ExtensionNavItem {
  key: string;
  path: string;
  label: string;
  labels?: Record<string, string>;
  icon?: string;
  group?: ExtensionNavGroup;
  full_page?: boolean;
  order?: number;
  badge?: string;
}

/** Custom window event dispatched when an extension changes its nav config. */
export const EXTENSION_NAV_UPDATED_EVENT = "octop:extension-nav-updated";

/**
 * Remember when the connected backend does not expose Fork's optional
 * `/api/extensions/nav` endpoint (404/405/501) so we do not re-query it.
 */
let _extensionNavUnsupported = false;

export function resetExtensionNavSupportCache(): void {
  _extensionNavUnsupported = false;
}

export const extensionsApi = {
  getNavItems: async (): Promise<ExtensionNavItem[]> => {
    if (_extensionNavUnsupported) return [];
    try {
      const res = await request<{ items?: ExtensionNavItem[] }>(
        "/extensions/nav",
      );
      return Array.isArray(res?.items) ? res.items : [];
    } catch (err: unknown) {
      const status = (err as { status?: unknown })?.status;
      if (status === 404 || status === 405 || status === 501) {
        _extensionNavUnsupported = true;
      }
      return [];
    }
  },
};
