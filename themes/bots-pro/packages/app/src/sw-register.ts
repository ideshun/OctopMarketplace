/**
 * Standalone theme Service Worker stub.
 *
 * Custom Octop themes must NOT register a site-wide Service Worker.
 * Octop automatically serves a self-unregistering reset script at `/sw.js`
 * whenever a non-default theme is active without its own `sw.js`.
 *
 * These no-op exports keep shared diagnostics and notification callers
 * type-safe without ever calling `navigator.serviceWorker.register(...)`.
 */

export function peekSystemNotifyRegistration(): ServiceWorkerRegistration | null {
  return null;
}

export function hasPendingAppUpdate(): boolean {
  return false;
}

export async function applyUpdate(): Promise<void> {
  if (typeof window !== "undefined") {
    window.location.reload();
  }
}

export async function registerProductionSW(): Promise<void> {
  // Intentionally disabled in standalone themes.
}

export async function registerSW(): Promise<void> {
  // Intentionally disabled in standalone themes.
}
