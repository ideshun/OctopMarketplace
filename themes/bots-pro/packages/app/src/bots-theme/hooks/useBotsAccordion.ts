import { useCallback, useEffect, useState } from "react";

export function botsAccordionStorageKey(
  userId: number | string | null | undefined,
): string {
  const scope =
    userId != null && String(userId).trim() !== "" ? String(userId) : "anon";
  return `octop:bots-theme:u:${scope}:expanded-bots`;
}

export function botsAccordionSnapshotKey(
  userId: number | string | null | undefined,
): string {
  const scope =
    userId != null && String(userId).trim() !== "" ? String(userId) : "anon";
  return `octop:bots-theme:u:${scope}:expanded-bots-prev`;
}

function readIdSet(key: string): Set<string> | null {
  try {
    const raw = localStorage.getItem(key);
    if (raw == null) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return new Set();
    return new Set(
      parsed.filter(
        (item): item is string =>
          typeof item === "string" && item.trim() !== "",
      ),
    );
  } catch {
    return null;
  }
}

function writeIdSet(key: string, ids: ReadonlySet<string>): void {
  try {
    localStorage.setItem(key, JSON.stringify([...ids]));
  } catch {
    /* ignore storage errors */
  }
}

export function useBotsAccordion(
  userId: number | string | null | undefined,
  initialActiveAgentId?: string | null,
) {
  const storageKey = botsAccordionStorageKey(userId);
  const snapshotKey = botsAccordionSnapshotKey(userId);

  const [expandedBotIds, setExpandedBotIds] = useState<Set<string>>(() => {
    const stored = readIdSet(storageKey);
    if (stored !== null) return stored;
    return initialActiveAgentId ? new Set([initialActiveAgentId]) : new Set();
  });

  useEffect(() => {
    const stored = readIdSet(storageKey);
    if (stored !== null) {
      setExpandedBotIds(stored);
    } else if (initialActiveAgentId) {
      setExpandedBotIds(new Set([initialActiveAgentId]));
    } else {
      setExpandedBotIds(new Set());
    }
    // Re-hydrate when the user changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storageKey]);

  const persist = useCallback(
    (next: Set<string>) => {
      writeIdSet(storageKey, next);
      return next;
    },
    [storageKey],
  );

  const isExpanded = useCallback(
    (agentId: string): boolean => expandedBotIds.has(agentId),
    [expandedBotIds],
  );

  const toggleBot = useCallback(
    (agentId: string) => {
      setExpandedBotIds((prev) => {
        const next = new Set(prev);
        if (next.has(agentId)) {
          next.delete(agentId);
        } else {
          next.add(agentId);
        }
        return persist(next);
      });
    },
    [persist],
  );

  const expandBot = useCallback(
    (agentId: string) => {
      if (!agentId) return;
      setExpandedBotIds((prev) => {
        if (prev.has(agentId)) return prev;
        const next = new Set(prev);
        next.add(agentId);
        return persist(next);
      });
    },
    [persist],
  );

  const collapseBot = useCallback(
    (agentId: string) => {
      setExpandedBotIds((prev) => {
        if (!prev.has(agentId)) return prev;
        const next = new Set(prev);
        next.delete(agentId);
        return persist(next);
      });
    },
    [persist],
  );

  const collapseAll = useCallback(() => {
    setExpandedBotIds((prev) => {
      if (prev.size > 0) {
        writeIdSet(snapshotKey, prev);
      }
      return persist(new Set());
    });
  }, [persist, snapshotKey]);

  const toggleCollapseAll = useCallback(
    (allOrFallback?: readonly string[] | string | null) => {
      setExpandedBotIds((prev) => {
        if (prev.size > 0) {
          writeIdSet(snapshotKey, prev);
          return persist(new Set());
        }
        if (Array.isArray(allOrFallback)) {
          const ids = allOrFallback.filter(
            (id): id is string => typeof id === "string" && id.trim() !== "",
          );
          if (ids.length > 0) {
            return persist(new Set(ids));
          }
        }
        const restored = readIdSet(snapshotKey);
        if (restored && restored.size > 0) {
          return persist(new Set(restored));
        }
        if (typeof allOrFallback === "string" && allOrFallback.trim() !== "") {
          return persist(new Set([allOrFallback]));
        }
        return persist(new Set());
      });
    },
    [persist, snapshotKey],
  );

  return {
    expandedBotIds,
    allCollapsed: expandedBotIds.size === 0,
    isExpanded,
    toggleBot,
    expandBot,
    collapseBot,
    collapseAll,
    toggleCollapseAll,
  };
}
