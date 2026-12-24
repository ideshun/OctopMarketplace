import { useCallback, useEffect, useState } from "react";

const PRIMARY_BOT_CHANGED_EVENT = "octop:bots-primary-changed";

export function primaryBotStorageKey(
  userId: number | string | null | undefined,
): string {
  const scope =
    userId != null && String(userId).trim() !== "" ? String(userId) : "anon";
  return `octop:bots-theme:u:${scope}:primary-agent-id`;
}

export function readPrimaryBotId(
  userId: number | string | null | undefined,
): string | null {
  try {
    const raw = localStorage.getItem(primaryBotStorageKey(userId));
    const trimmed = raw?.trim();
    return trimmed ? trimmed : null;
  } catch {
    return null;
  }
}

export function writePrimaryBotId(
  userId: number | string | null | undefined,
  agentId: string | null,
): void {
  const key = primaryBotStorageKey(userId);
  try {
    const trimmed = agentId?.trim();
    if (trimmed) {
      localStorage.setItem(key, trimmed);
    } else {
      localStorage.removeItem(key);
    }
  } catch {
    /* ignore storage errors */
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent(PRIMARY_BOT_CHANGED_EVENT, {
        detail: { key, agentId: agentId?.trim() || null },
      }),
    );
  }
}

export function usePrimaryBot(userId: number | string | null | undefined) {
  const storageKey = primaryBotStorageKey(userId);
  const [primaryAgentId, setPrimaryAgentIdState] = useState<string | null>(() =>
    readPrimaryBotId(userId),
  );

  useEffect(() => {
    setPrimaryAgentIdState(readPrimaryBotId(userId));
  }, [userId]);

  useEffect(() => {
    const onCustom = (event: Event) => {
      const detail = (
        event as CustomEvent<{ key?: string; agentId?: string | null }>
      ).detail;
      if (detail?.key && detail.key !== storageKey) return;
      setPrimaryAgentIdState(readPrimaryBotId(userId));
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key && event.key !== storageKey) return;
      setPrimaryAgentIdState(readPrimaryBotId(userId));
    };
    window.addEventListener(PRIMARY_BOT_CHANGED_EVENT, onCustom);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(PRIMARY_BOT_CHANGED_EVENT, onCustom);
      window.removeEventListener("storage", onStorage);
    };
  }, [storageKey, userId]);

  const setPrimaryAgentId = useCallback(
    (agentId: string | null) => {
      const normalized = agentId?.trim() || null;
      setPrimaryAgentIdState(normalized);
      writePrimaryBotId(userId, normalized);
    },
    [userId],
  );

  const togglePrimaryAgent = useCallback(
    (agentId: string) => {
      const normalized = agentId.trim();
      if (!normalized) return;
      const next = primaryAgentId === normalized ? null : normalized;
      setPrimaryAgentIdState(next);
      writePrimaryBotId(userId, next);
    },
    [primaryAgentId, userId],
  );

  const isPrimaryBot = useCallback(
    (agentId: string | null | undefined): boolean =>
      Boolean(agentId && primaryAgentId && agentId === primaryAgentId),
    [primaryAgentId],
  );

  return {
    primaryAgentId,
    setPrimaryAgentId,
    togglePrimaryAgent,
    isPrimaryBot,
  };
}
