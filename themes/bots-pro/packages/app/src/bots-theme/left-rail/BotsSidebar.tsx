import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  Button,
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  cn,
} from "@octop/ui";
import {
  Bot,
  ChevronsDownUp,
  ChevronsUpDown,
  Cpu,
  PanelLeftClose,
  Plus,
  Search,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import {
  selectEnabledExperts,
  useAgent,
  type OctopAgent,
} from "../../context/AgentContext";
import { useCurrentUser } from "../../hooks/useCurrentUser";
import { useServerTimezone } from "../../hooks/useServerTimezone";
import { userCan } from "../../utils/permissions";
import { isTeamAgent } from "../../utils/teamAgent";
import { octopThreadsApi } from "../../api/modules/octopThreads";
import {
  sortSessions,
  toSession,
  type Session,
} from "../../pages/Chat/hooks/useSessions";
import { onSessionEvent } from "../../pages/Chat/hooks/chatStore";
import { useSessionWorkIds } from "../../pages/Chat/hooks/useSessionWorkIds";
import { canEditExpertFromChat } from "../../pages/Chat/components/canEditExpertFromChat";
import { deleteConversation } from "../../pages/Chat/utils/deleteConversation";
import {
  useBotsChatStage,
  useBotsWorkspace,
} from "../shell/BotsWorkspaceContext";
import CurrentVersionBadge from "../../components/CurrentVersionBadge";
import { publicUrl } from "../../utils/publicUrl";
import BotRowItem from "./BotRowItem";
import BotsSidebarFooter from "./BotsSidebarFooter";
import {
  renderDynamicAppIcon,
  resolveLocalizedLabel,
} from "../feature-rail/FarRightFeatureRail";
import { pluginsApi, type PluginAppItem } from "../../api/modules/plugins";
import {
  EXTENSION_NAV_UPDATED_EVENT,
  extensionsApi,
  type ExtensionNavItem,
} from "../../api/modules/extensions";
import { PLUGINS_CHANGED_EVENT } from "../../pages/Admin/Plugins/pluginsEvents";
import { isExtensionNavKey, isPluginAppNavKey } from "../../layouts/sidebarNav";
import { resolveSelectedKey } from "../../routes";

type BotFilterMode = "all" | "experts" | "teams" | "cloud" | "unread";

const THREAD_PREVIEW_LIMIT = 12;
const THREAD_EXPANDED_LIMIT = 50;

/** Cloud-collab shadow experts, including links that dropped but stay pinned. */
function isCloudAgent(agent: OctopAgent): boolean {
  return Boolean(agent.bridge || agent.bridge_disconnected);
}

interface BotsSidebarProps {
  expandedBotIds: ReadonlySet<string>;
  allCollapsed: boolean;
  onToggleBot: (agentId: string) => void;
  onExpandBot: (agentId: string) => void;
  onToggleCollapseAll: () => void;
  /** Optional ref map exposed for Command Palette quick thread search */
  onThreadCacheChange?: (cache: Record<string, Session[]>) => void;
}

export default function BotsSidebar({
  expandedBotIds,
  allCollapsed,
  onToggleBot,
  onExpandBot,
  onToggleCollapseAll,
  onThreadCacheChange,
}: BotsSidebarProps) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const user = useCurrentUser();
  const serverTimezone = useServerTimezone();
  const {
    agents,
    activeAgentId,
    setActiveAgent,
    refresh: refreshAgents,
  } = useAgent();
  const {
    isMobile,
    setSidebarCollapsed,
    setMobileSidebarOpen,
    primaryAgentId,
    togglePrimaryAgent,
    openCreateBotDrawer,
    openEditBotDrawer,
    openSettingsRoute,
  } = useBotsWorkspace();
  const chatStage = useBotsChatStage();

  const [pluginApps, setPluginApps] = useState<PluginAppItem[]>([]);
  const [extensionNavItems, setExtensionNavItems] = useState<
    ExtensionNavItem[]
  >([]);
  const [query, setQuery] = useState("");
  const [filterMode, setFilterMode] = useState<BotFilterMode>("all");
  const [threadCache, setThreadCache] = useState<Record<string, Session[]>>({});
  const threadCacheRef = useRef(threadCache);
  threadCacheRef.current = threadCache;
  const [loadingMap, setLoadingMap] = useState<Record<string, boolean>>({});
  const [hasMoreMap, setHasMoreMap] = useState<Record<string, boolean>>({});
  const [loadingMoreMap, setLoadingMoreMap] = useState<Record<string, boolean>>(
    {},
  );
  const [listScrolled, setListScrolled] = useState(false);
  const inFlightRef = useRef<Set<string>>(new Set());

  const liveWorkingIds = useSessionWorkIds();

  useEffect(() => {
    let alive = true;
    const load = () => {
      void pluginsApi
        .listApps()
        .then((apps) => {
          if (alive) setPluginApps(apps);
        })
        .catch(() => {
          if (alive) setPluginApps([]);
        });
      void extensionsApi
        .getNavItems()
        .then((items) => {
          if (alive) setExtensionNavItems(items);
        })
        .catch(() => {
          if (alive) setExtensionNavItems([]);
        });
    };
    load();
    window.addEventListener(PLUGINS_CHANGED_EVENT, load);
    window.addEventListener(EXTENSION_NAV_UPDATED_EVENT, load);
    return () => {
      alive = false;
      window.removeEventListener(PLUGINS_CHANGED_EVENT, load);
      window.removeEventListener(EXTENSION_NAV_UPDATED_EVENT, load);
    };
  }, []);

  const resolvedAgentId = chatStage?.resolvedAgentId ?? activeAgentId;
  const activeThreadId = chatStage?.activeThreadId ?? null;
  const activeLiveSessions = chatStage?.sessions;
  const activeSessionsLoading = Boolean(chatStage?.sessionsLoading);

  // Keep the active Bot's threads synchronized with the live ChatStage list
  useEffect(() => {
    if (!resolvedAgentId || !activeLiveSessions || activeSessionsLoading)
      return;
    setThreadCache((prev) => {
      if (prev[resolvedAgentId] === activeLiveSessions) return prev;
      return { ...prev, [resolvedAgentId]: activeLiveSessions };
    });
  }, [activeLiveSessions, activeSessionsLoading, resolvedAgentId]);

  useEffect(() => {
    onThreadCacheChange?.(threadCache);
  }, [onThreadCacheChange, threadCache]);

  const fetchThreadsForBot = useCallback(
    async (agentId: string, opts?: { force?: boolean; limit?: number }) => {
      if (!agentId) return;
      if (inFlightRef.current.has(agentId)) return;
      if (!opts?.force && threadCacheRef.current[agentId] !== undefined) return;
      const limit = opts?.limit ?? THREAD_PREVIEW_LIMIT;
      inFlightRef.current.add(agentId);
      if (limit > THREAD_PREVIEW_LIMIT) {
        setLoadingMoreMap((prev) => ({ ...prev, [agentId]: true }));
      } else {
        setLoadingMap((prev) => ({ ...prev, [agentId]: true }));
      }
      try {
        const rows = await octopThreadsApi.list(agentId, limit + 1);
        const hasMore = rows.length > limit;
        const mapped = sortSessions(rows.slice(0, limit).map(toSession));
        setThreadCache((prev) => ({ ...prev, [agentId]: mapped }));
        setHasMoreMap((prev) => ({ ...prev, [agentId]: hasMore }));
      } catch {
        setThreadCache((prev) =>
          prev[agentId] ? prev : { ...prev, [agentId]: [] },
        );
      } finally {
        inFlightRef.current.delete(agentId);
        setLoadingMap((prev) => ({ ...prev, [agentId]: false }));
        setLoadingMoreMap((prev) => ({ ...prev, [agentId]: false }));
      }
    },
    [],
  );

  const handleLoadMoreSessions = useCallback(
    (agentId: string) => {
      void fetchThreadsForBot(agentId, {
        force: true,
        limit: THREAD_EXPANDED_LIMIT,
      });
    },
    [fetchThreadsForBot],
  );

  // Fetch threads immediately for the active Bot and expanded Bots
  useEffect(() => {
    const targets = new Set<string>(expandedBotIds);
    if (resolvedAgentId) targets.add(resolvedAgentId);
    for (const id of targets) {
      if (
        id === resolvedAgentId &&
        activeLiveSessions &&
        !activeSessionsLoading
      ) {
        continue;
      }
      if (threadCache[id] === undefined) {
        void fetchThreadsForBot(id);
      }
    }
  }, [
    activeLiveSessions,
    activeSessionsLoading,
    expandedBotIds,
    fetchThreadsForBot,
    resolvedAgentId,
    threadCache,
  ]);

  // Live refresh on session events from chatStore
  useEffect(() => {
    return onSessionEvent((event) => {
      if (event.kind !== "sessionsChanged") return;
      const targetId = event.agentId;
      if (!targetId) return;
      if (targetId === resolvedAgentId) return; // handled by useSessions in ChatStage
      if (expandedBotIds.has(targetId) || threadCache[targetId] !== undefined) {
        void fetchThreadsForBot(targetId, { force: true });
      }
    });
  }, [expandedBotIds, fetchThreadsForBot, resolvedAgentId, threadCache]);

  // A turn that @-dispatches another expert creates threads outside this
  // page's socket; the dashboard push that fires sessionsChanged does not
  // cover it. Settle of the owning turn is the reliable low-frequency signal:
  // force-refresh every cached expert's thread list so new sessions appear
  // without a page reload, and refresh the agents snapshot for timestamps.
  useEffect(() => {
    return onSessionEvent((event) => {
      if (event.kind !== "turnSettled") return;
      void refreshAgents({ silent: true });
      for (const cachedId of Object.keys(threadCacheRef.current)) {
        if (cachedId === resolvedAgentId && activeLiveSessions) continue;
        void fetchThreadsForBot(cachedId, { force: true });
      }
    });
  }, [activeLiveSessions, fetchThreadsForBot, refreshAgents, resolvedAgentId]);

  // Chat-ready Bots (running experts, teams, managed, bridge shadows)
  const chatReadyAgents = useMemo(
    () => selectEnabledExperts(agents, resolvedAgentId, { pinActive: false }),
    [agents, resolvedAgentId],
  );

  // Background-prefetch thread lists for collapsed sidebar Bots so 0-session
  // experts hide their expand chevron upfront (and global search covers them).
  useEffect(() => {
    const uncachedIds = chatReadyAgents
      .map((a) => a.agent_id)
      .filter((id) => Boolean(id) && threadCache[id] === undefined);
    if (uncachedIds.length === 0) return;
    const timer = window.setTimeout(() => {
      for (const id of uncachedIds) {
        void fetchThreadsForBot(id);
      }
    }, 120);
    return () => window.clearTimeout(timer);
  }, [chatReadyAgents, fetchThreadsForBot, threadCache]);

  const totalUnreadCount = useMemo(
    () =>
      chatReadyAgents.reduce(
        (sum, agent) => sum + Math.max(0, agent.unread_count ?? 0),
        0,
      ),
    [chatReadyAgents],
  );

  const visibleAgents = useMemo(() => {
    const base: OctopAgent[] = chatReadyAgents.filter((agent) => {
      switch (filterMode) {
        case "experts":
          return !isTeamAgent(agent) && !isCloudAgent(agent);
        case "teams":
          return isTeamAgent(agent);
        case "cloud":
          return isCloudAgent(agent);
        case "unread":
          return (agent.unread_count ?? 0) > 0;
        default:
          return true;
      }
    });

    const q = query.trim().toLowerCase();
    if (!q) return base;

    return base.filter((agent) => {
      if (agent.name.toLowerCase().includes(q)) return true;
      if ((agent.description ?? "").toLowerCase().includes(q)) return true;
      const threads = threadCache[agent.agent_id] ?? [];
      return threads.some((s) => s.name.toLowerCase().includes(q));
    });
  }, [chatReadyAgents, filterMode, query, threadCache]);

  const appItems = useMemo(() => {
    const out: Array<{
      key: string;
      path: string;
      label: string;
      icon: React.ReactNode;
      fullPage?: boolean;
    }> = [];
    for (const app of pluginApps) {
      if (!isPluginAppNavKey(app.key) || !app.plugin_id || !app.app_id)
        continue;
      out.push({
        key: app.key,
        path: `/apps/${encodeURIComponent(app.plugin_id)}/${encodeURIComponent(
          app.app_id,
        )}`,
        label: resolveLocalizedLabel(app.name, app.labels, i18n.language),
        icon: renderDynamicAppIcon(app.icon),
      });
    }
    for (const ext of extensionNavItems) {
      if (!isExtensionNavKey(ext.key) || !ext.path || !ext.label) continue;
      const isExternal =
        ext.path.startsWith("http://") || ext.path.startsWith("https://");
      const slug = ext.key.slice("ext:".length);
      out.push({
        key: ext.key,
        path: isExternal || ext.full_page ? ext.path : `/ext/${slug}`,
        label: resolveLocalizedLabel(ext.label, ext.labels, i18n.language),
        icon: renderDynamicAppIcon(ext.icon),
        fullPage: isExternal || Boolean(ext.full_page),
      });
    }
    return out;
  }, [extensionNavItems, i18n.language, pluginApps]);

  const selectedRouteKey = resolveSelectedKey(location.pathname);

  const primaryBot = useMemo(() => {
    if (!primaryAgentId) return null;
    return visibleAgents.find((a) => a.agent_id === primaryAgentId) ?? null;
  }, [primaryAgentId, visibleAgents]);

  const regularBots = useMemo(() => {
    if (!primaryBot) return visibleAgents;
    return visibleAgents.filter((a) => a.agent_id !== primaryBot.agent_id);
  }, [primaryBot, visibleAgents]);

  const filteredSessionsFor = useCallback(
    (agentId: string): Session[] => {
      const list = threadCache[agentId] ?? [];
      const q = query.trim().toLowerCase();
      if (!q) return list;
      const agent = agents.find((a) => a.agent_id === agentId);
      const agentMatches =
        agent &&
        (agent.name.toLowerCase().includes(q) ||
          (agent.description ?? "").toLowerCase().includes(q));
      if (agentMatches) return list;
      return list.filter((s) => s.name.toLowerCase().includes(q));
    },
    [agents, query, threadCache],
  );

  const handleSelectBot = useCallback(
    (agentId: string) => {
      setActiveAgent(agentId);
      onExpandBot(agentId);
      if (chatStage?.onSelectAgent) {
        chatStage.onSelectAgent(agentId);
      } else {
        navigate(`/chat/${encodeURIComponent(agentId)}`);
      }
      if (isMobile) setMobileSidebarOpen(false);
    },
    [
      chatStage,
      isMobile,
      navigate,
      onExpandBot,
      setActiveAgent,
      setMobileSidebarOpen,
    ],
  );

  const handleNewChat = useCallback(
    (agentId: string) => {
      setActiveAgent(agentId);
      onExpandBot(agentId);
      if (chatStage?.onNewChatWithAgent) {
        chatStage.onNewChatWithAgent(agentId);
      } else {
        navigate(`/chat/${encodeURIComponent(agentId)}`, {
          state: { newChat: true },
        });
      }
      if (isMobile) setMobileSidebarOpen(false);
    },
    [
      chatStage,
      isMobile,
      navigate,
      onExpandBot,
      setActiveAgent,
      setMobileSidebarOpen,
    ],
  );

  const handleSelectSession = useCallback(
    (sessionId: string, agentId: string) => {
      setActiveAgent(agentId);
      if (chatStage?.onSelectSession) {
        chatStage.onSelectSession(sessionId, agentId);
      } else {
        void octopThreadsApi.rebind(agentId, sessionId).catch(() => {});
        navigate(
          `/chat/${encodeURIComponent(agentId)}/${encodeURIComponent(
            sessionId,
          )}`,
        );
      }
      if (isMobile) setMobileSidebarOpen(false);
    },
    [chatStage, isMobile, navigate, setActiveAgent, setMobileSidebarOpen],
  );

  const handleRenameSession = useCallback(
    (agentId: string, sessionId: string, name: string) => {
      if (agentId === resolvedAgentId && chatStage?.onRenameSession) {
        chatStage.onRenameSession(sessionId, name);
        return;
      }
      void octopThreadsApi
        .rename(agentId, sessionId, name)
        .then(() => fetchThreadsForBot(agentId, { force: true }))
        .catch(() => {});
    },
    [chatStage, fetchThreadsForBot, resolvedAgentId],
  );

  const handlePinSession = useCallback(
    (agentId: string, sessionId: string, pinned: boolean) => {
      if (agentId === resolvedAgentId && chatStage?.onPinSession) {
        chatStage.onPinSession(sessionId, pinned);
        return;
      }
      void octopThreadsApi
        .patch(agentId, sessionId, { pinned })
        .then(() => fetchThreadsForBot(agentId, { force: true }))
        .catch(() => {});
    },
    [chatStage, fetchThreadsForBot, resolvedAgentId],
  );

  const handleForkSession = useCallback(
    (agentId: string, sessionId: string) => {
      if (chatStage?.onForkSession) {
        chatStage.onForkSession(sessionId, agentId);
      }
    },
    [chatStage],
  );

  const handleDeleteSession = useCallback(
    (agentId: string, sessionId: string, compact: boolean) => {
      if (agentId === resolvedAgentId && chatStage?.onDeleteSession) {
        void chatStage.onDeleteSession(sessionId, compact);
        return;
      }
      void deleteConversation(agentId, sessionId, compact, t)
        .then(() => fetchThreadsForBot(agentId, { force: true }))
        .catch(() => {});
    },
    [chatStage, fetchThreadsForBot, resolvedAgentId, t],
  );

  const handleShareSession = useCallback(
    (agentId: string, sessionId: string) => {
      chatStage?.onShareSession?.(sessionId, agentId);
    },
    [chatStage],
  );

  const canCreateExperts = userCan(user, "experts");
  const createMenuItems = useMemo(
    () => [
      {
        key: "template",
        label: t("botsTheme.create.fromTemplate", "从模板新建专家"),
        icon: <Sparkles size={14} />,
        onClick: () => openCreateBotDrawer("template"),
      },
      {
        key: "blank",
        label: t("botsTheme.create.blank", "新建空白专家"),
        icon: <Bot size={14} />,
        onClick: () => openCreateBotDrawer("blank"),
      },
      {
        key: "team",
        label: t("botsTheme.create.team", "新建协作团队"),
        icon: <Users size={14} />,
        onClick: () => openCreateBotDrawer("team"),
      },
      {
        key: "managed",
        label: t("botsTheme.create.managed", "新建托管专家"),
        icon: <Cpu size={14} />,
        onClick: () => openCreateBotDrawer("managed"),
      },
    ],
    [openCreateBotDrawer, t],
  );

  const handleCreateSuperTeam = useCallback(
    () => openCreateBotDrawer("super-team"),
    [openCreateBotDrawer],
  );

  const renderBotItem = (agent: OctopAgent, variant: "hero" | "row") => (
    <BotRowItem
      key={agent.agent_id}
      agent={agent}
      variant={variant}
      isMobile={isMobile}
      isActive={agent.agent_id === resolvedAgentId}
      isPrimary={agent.agent_id === primaryAgentId}
      isExpanded={query.trim().length > 0 || expandedBotIds.has(agent.agent_id)}
      sessions={filteredSessionsFor(agent.agent_id)}
      sessionsLoading={
        Boolean(loadingMap[agent.agent_id]) ||
        (agent.agent_id === resolvedAgentId &&
          activeSessionsLoading &&
          threadCache[agent.agent_id] === undefined)
      }
      sessionsLoaded={
        threadCache[agent.agent_id] !== undefined ||
        (agent.agent_id === resolvedAgentId &&
          activeLiveSessions !== undefined &&
          !activeSessionsLoading)
      }
      hasMoreSessions={
        agent.agent_id !== resolvedAgentId &&
        !query.trim() &&
        Boolean(hasMoreMap[agent.agent_id])
      }
      loadingMoreSessions={Boolean(loadingMoreMap[agent.agent_id])}
      onLoadMoreSessions={handleLoadMoreSessions}
      activeThreadId={activeThreadId}
      liveWorkingIds={liveWorkingIds}
      serverTimezone={serverTimezone}
      canEdit={canEditExpertFromChat(agent)}
      canCreateTeam={canCreateExperts}
      onSelectBot={handleSelectBot}
      onToggleExpand={onToggleBot}
      onNewChat={handleNewChat}
      onTogglePrimary={togglePrimaryAgent}
      onEditBot={openEditBotDrawer}
      onCreateSuperTeam={handleCreateSuperTeam}
      onSelectSession={handleSelectSession}
      onRenameSession={handleRenameSession}
      onPinSession={handlePinSession}
      onForkSession={handleForkSession}
      onDeleteSession={handleDeleteSession}
      onShareSession={
        chatStage?.onShareSession ? handleShareSession : undefined
      }
      forkDisabled={chatStage?.forkDisabled}
      forkDisabledHint={chatStage?.forkDisabledHint}
    />
  );

  return (
    <div
      data-slot="bots-sidebar"
      className="flex h-full min-h-0 w-full flex-col bg-sidebar text-foreground"
    >
      {/* Top 44px architectural datum band (mobile gets safe-area + 48px row + close button) */}
      <div
        className="flex shrink-0 items-center justify-between gap-2 border-b border-border/60 pr-3"
        style={
          isMobile
            ? {
                paddingTop: "env(safe-area-inset-top, 0px)",
                minHeight: "calc(48px + env(safe-area-inset-top, 0px))",
                paddingLeft: "12px",
              }
            : {
                height: "var(--octop-shell-top-band, 44px)",
                paddingLeft:
                  "max(12px, var(--window-controls-inset-start, 0px))",
              }
        }
      >
        <div className="flex min-w-0 flex-1 items-center gap-1.5">
          <img
            src={publicUrl("logo_horizontal_dark.png")}
            alt="Octop"
            className="h-6 w-auto max-w-full min-w-0 shrink object-contain object-left dark:hidden"
          />
          <img
            src={publicUrl("logo_horizontal_white.png")}
            alt="Octop"
            className="hidden h-6 w-auto max-w-full min-w-0 shrink object-contain object-left dark:block"
          />
          {!isMobile && (
            /* Let the version badge shrink without squeezing the wordmark. */
            <div className="flex min-w-0 flex-1 items-center gap-1 overflow-hidden">
              <CurrentVersionBadge isMobile={isMobile} />
            </div>
          )}
        </div>

        {isMobile ? (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-8 shrink-0 rounded-md text-muted-foreground hover:bg-sidebar-accent hover:text-foreground"
            onClick={() => setMobileSidebarOpen(false)}
            aria-label={t("common.close", "关闭")}
          >
            <X size={16} strokeWidth={1.85} />
          </Button>
        ) : (
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-7 shrink-0 rounded-md text-muted-foreground/80 hover:bg-sidebar-accent hover:text-foreground"
                  onClick={() => setSidebarCollapsed(true)}
                  aria-label={t("botsTheme.sidebar.collapseRail", "收起左侧栏")}
                >
                  <PanelLeftClose size={15} strokeWidth={1.8} />
                </Button>
              }
            />
            <TooltipContent side="bottom">
              {t("botsTheme.sidebar.collapseRail", "收起左侧栏")}
            </TooltipContent>
          </Tooltip>
        )}
      </div>

      {/* Header: Search + Quick Actions on row 1, Segmented Filter Track on row 2 */}
      <div
        className={cn(
          "flex shrink-0 flex-col gap-2 px-3 pt-2.5 pb-2 transition-colors",
          listScrolled && "border-b border-border/60",
        )}
      >
        {/* Search Input + Collapse All / New Expert */}
        <div className="flex items-center gap-1.5">
          <div className="relative flex min-w-0 flex-1 items-center">
            <Search
              size={14}
              strokeWidth={1.8}
              className="pointer-events-none absolute left-2.5 text-muted-foreground/80"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t(
                "botsTheme.sidebar.searchPlaceholder",
                "搜索专家或会话…",
              )}
              className="h-8 w-full rounded-lg border border-border/70 bg-background/85 pr-7 pl-8 text-xs text-foreground outline-none transition-colors placeholder:text-muted-foreground/80 focus:border-ring focus:bg-background"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label={t("common.close", "清空")}
                className="absolute right-2 inline-flex size-4 cursor-pointer items-center justify-center rounded border-0 bg-transparent text-muted-foreground hover:text-foreground"
              >
                <X size={12} />
              </button>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-0.5">
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-7 shrink-0 rounded-md text-muted-foreground hover:bg-sidebar-accent hover:text-foreground"
                    onClick={onToggleCollapseAll}
                    aria-label={
                      allCollapsed
                        ? t("botsTheme.sidebar.expandAll", "展开会话")
                        : t("botsTheme.sidebar.collapseAll", "一键折叠全部会话")
                    }
                  >
                    {allCollapsed ? (
                      <ChevronsUpDown size={15} strokeWidth={1.8} />
                    ) : (
                      <ChevronsDownUp size={15} strokeWidth={1.8} />
                    )}
                  </Button>
                }
              />
              <TooltipContent side="bottom">
                {allCollapsed
                  ? t("botsTheme.sidebar.expandAll", "展开会话")
                  : t("botsTheme.sidebar.collapseAll", "一键折叠全部会话")}
              </TooltipContent>
            </Tooltip>

            {canCreateExperts && (
              <Menu>
                <MenuTrigger
                  render={
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-7 shrink-0 rounded-md text-muted-foreground hover:bg-sidebar-accent hover:text-foreground"
                      title={t("botsTheme.sidebar.newBot", "新建专家")}
                      aria-label={t("botsTheme.sidebar.newBot", "新建专家")}
                    >
                      <Plus size={16} strokeWidth={2} />
                    </Button>
                  }
                />
                <MenuContent side="bottom" align="end" className="w-44">
                  {createMenuItems.map((item) => (
                    <MenuItem
                      key={item.key}
                      onClick={item.onClick}
                      className="gap-2 text-[13px]"
                    >
                      <span className="shrink-0 text-muted-foreground">
                        {item.icon}
                      </span>
                      <span>{item.label}</span>
                    </MenuItem>
                  ))}
                </MenuContent>
              </Menu>
            )}
          </div>
        </div>

        {/* Full-width Segmented Filter Track */}
        <div
          role="tablist"
          aria-label={t("botsTheme.sidebar.filterLabel", "专家筛选")}
          className="flex h-8 min-w-0 items-center gap-0.5 rounded-lg bg-muted/65 p-0.5"
        >
          {(
            [
              {
                id: "all",
                label: t("botsTheme.sidebar.filterAll", "全部"),
              },
              {
                id: "experts",
                label: t("botsTheme.sidebar.filterExperts", "专家"),
              },
              {
                id: "teams",
                label: t("botsTheme.sidebar.filterTeams", "团队"),
              },
              {
                id: "cloud",
                label: t("botsTheme.sidebar.filterCloud", "云端"),
              },
              {
                id: "unread",
                label: t("botsTheme.sidebar.filterUnread", "未读"),
              },
            ] as const
          ).map((tab) => {
            const active = filterMode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilterMode(tab.id)}
                className={cn(
                  "inline-flex h-7 min-w-0 flex-1 cursor-pointer items-center justify-center gap-1 rounded-md border-0 px-1.5 text-xs font-medium whitespace-nowrap transition-all",
                  active
                    ? "bg-background text-foreground shadow-[0_1px_2px_rgba(0,0,0,0.06)] dark:shadow-[0_1px_2px_rgba(0,0,0,0.32)]"
                    : "bg-transparent text-muted-foreground hover:text-foreground",
                )}
              >
                <span className="truncate">{tab.label}</span>
                {tab.id === "unread" && totalUnreadCount > 0 && (
                  <span
                    className={cn(
                      "inline-flex h-1.5 w-1.5 shrink-0 rounded-full bg-primary",
                      active && "bg-primary",
                    )}
                    aria-label={String(totalUnreadCount)}
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Scrollable Bots & Threads Area */}
      <div
        onScroll={(e) => {
          const scrolled = e.currentTarget.scrollTop > 4;
          if (scrolled !== listScrolled) setListScrolled(scrolled);
        }}
        className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-3 pt-1 pb-2"
      >
        {primaryBot && (
          <div className="shrink-0">{renderBotItem(primaryBot, "hero")}</div>
        )}

        {primaryBot && regularBots.length > 0 && (
          <div className="px-1.5 pt-2 pb-0.5">
            <span className="text-[11px] font-medium tracking-wide text-muted-foreground/80">
              {t("botsTheme.sidebar.allBots", "专家")}
            </span>
          </div>
        )}

        {regularBots.length === 0 && !primaryBot ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-2 px-4 py-10 text-center text-xs text-muted-foreground">
            <Bot size={26} className="opacity-35" />
            <p className="m-0">
              {query.trim()
                ? t("botsTheme.sidebar.noSearchResults", "没有匹配的专家或会话")
                : filterMode !== "all"
                ? t("botsTheme.sidebar.noFilterResults", "该筛选下暂无专家")
                : t("botsTheme.sidebar.noBots", "暂无运行中的专家")}
            </p>
            {!query.trim() && filterMode === "all" && canCreateExperts && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="mt-1 h-7 gap-1 text-xs"
                onClick={() => openCreateBotDrawer("blank")}
              >
                <Plus size={13} />
                {t("botsTheme.sidebar.newBot", "新建专家")}
              </Button>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-1 pb-1">
            {regularBots.map((agent) => renderBotItem(agent, "row"))}
          </div>
        )}

        {appItems.length > 0 && (
          <div className="mt-1 flex flex-col gap-0.5 pb-1">
            <div className="px-1.5 pt-2 pb-1">
              <span className="text-[11px] font-medium tracking-wide text-muted-foreground/80">
                {t("botsTheme.menu.apps", "应用")}
              </span>
            </div>
            {appItems.map((app) => (
              <button
                key={app.key}
                type="button"
                onClick={() => {
                  if (app.fullPage) {
                    window.open(app.path, "_blank", "noopener,noreferrer");
                  } else {
                    openSettingsRoute(app.path, {
                      collapseModalNav: true,
                    });
                  }
                }}
                className={cn(
                  "group/app relative flex h-8 cursor-pointer items-center gap-2.5 rounded-lg px-2 text-[13px] transition-colors",
                  selectedRouteKey === app.key
                    ? "bg-sidebar-accent font-medium text-foreground"
                    : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground",
                )}
              >
                <span className="flex size-5 shrink-0 items-center justify-center text-muted-foreground group-hover/app:text-foreground">
                  {app.icon}
                </span>
                <span className="min-w-0 flex-1 truncate text-left">
                  {app.label}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Fixed Bottom Footer */}
      <BotsSidebarFooter />
    </div>
  );
}
