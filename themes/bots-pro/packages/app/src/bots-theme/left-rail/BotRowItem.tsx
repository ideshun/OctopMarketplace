import { memo, useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Badge,
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  cn,
} from "@octop/ui";
import {
  ChevronRight,
  Crown,
  GitFork,
  Link2,
  MoreHorizontal,
  Pencil,
  Pin,
  PinOff,
  Plus,
  Settings2,
  Sparkles,
  Trash2,
  Users,
} from "lucide-react";
import type { OctopAgent } from "../../context/AgentContext";
import type { Session } from "../../pages/Chat/hooks/useSessions";
import { ExpertIcon } from "../../pages/Experts/components/iconForName";
import {
  ManagedAvatarMark,
  managedRunnerId,
} from "../../pages/Experts/components/ManagedAvatarMark";
import {
  incomingShareProps,
  SharedAvatarMark,
} from "../../components/SharedResourceBadge";
import SessionWorkStatusIcon from "../../pages/Chat/components/SessionWorkStatusIcon";
import {
  resolveSessionWorkStatus,
  type SessionWorkStatus,
} from "../../pages/Chat/utils/sessionWorkStatus";
import { formatThreadTitle } from "../../pages/Chat/utils/threadTitle";
import { confirmDeleteConversation } from "../../pages/Chat/utils/deleteConversation";
import { isTeamAgent } from "../../utils/teamAgent";
import { isImeComposing } from "../../utils/ime";
import { formatBotLastActive } from "./formatBotLastActive";

interface ThreadItemProps {
  session: Session;
  isActive: boolean;
  isMobile?: boolean;
  workStatus: SessionWorkStatus;
  onSelect: () => void;
  onRename: (id: string, name: string) => void;
  onPin: (id: string, pinned: boolean) => void;
  onFork: (id: string) => void;
  onDelete: (id: string, compact: boolean) => void;
  onShare?: (id: string) => void;
  forkDisabled?: boolean;
  forkDisabledHint?: string;
}

const BotThreadRow = memo(function BotThreadRow({
  session,
  isActive,
  isMobile = false,
  workStatus,
  onSelect,
  onRename,
  onPin,
  onFork,
  onDelete,
  onShare,
  forkDisabled,
  forkDisabledHint,
}: ThreadItemProps) {
  const { t } = useTranslation();
  const [editing, setEditing] = useState(false);
  const [editValue, setEditValue] = useState(session.name);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!editing) setEditValue(session.name);
  }, [editing, session.name]);

  useEffect(() => {
    if (editing) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [editing]);

  const commit = useCallback(() => {
    const trimmed = editValue.trim();
    if (trimmed && trimmed !== session.name) {
      onRename(session.id, trimmed);
    } else {
      setEditValue(session.name);
    }
    setEditing(false);
  }, [editValue, onRename, session.id, session.name]);

  const displayTitle = formatThreadTitle(session.name);
  const owned = session.owned !== false;
  const itemForkDisabled = Boolean(forkDisabled) || !session.hasActivity;

  return (
    <div
      onClick={() => {
        if (!editing) onSelect();
      }}
      className={cn(
        "group/thread relative flex h-7 cursor-pointer items-center gap-1.5 rounded-md pr-1 pl-2 text-[13px] transition-colors",
        isActive
          ? "bg-sidebar-accent font-medium text-foreground"
          : "text-muted-foreground hover:bg-sidebar-accent/55 hover:text-foreground",
      )}
    >
      {workStatus !== "idle" && (
        <span className="inline-flex size-3.5 shrink-0 items-center justify-center">
          <SessionWorkStatusIcon status={workStatus} />
        </span>
      )}

      {editing ? (
        <input
          ref={inputRef}
          value={editValue}
          onChange={(e) => setEditValue(e.target.value)}
          onBlur={commit}
          onClick={(e) => e.stopPropagation()}
          onKeyDown={(e) => {
            if (isImeComposing(e)) return;
            if (e.key === "Enter") commit();
            if (e.key === "Escape") {
              setEditValue(session.name);
              setEditing(false);
            }
          }}
          className="h-6 min-w-0 flex-1 rounded border border-input bg-background px-1.5 text-[13px] text-foreground outline-none focus:border-ring"
        />
      ) : (
        <span className="min-w-0 flex-1 truncate" title={displayTitle}>
          {displayTitle}
        </span>
      )}

      {!editing && (
        <div className="relative flex size-6 shrink-0 items-center justify-center">
          {session.pinned && (
            <Pin
              size={11}
              strokeWidth={1.8}
              className={cn(
                "pointer-events-none rotate-[-60deg] text-muted-foreground/70 transition-opacity group-hover/thread:opacity-0 group-focus-within/thread:opacity-0",
                isMobile && isActive && "opacity-0",
              )}
              aria-hidden
            />
          )}
          <Menu>
            <MenuTrigger
              render={
                <button
                  type="button"
                  onClick={(e) => e.stopPropagation()}
                  aria-label={t("common.more", "更多")}
                  className={cn(
                    "absolute inset-0 inline-flex size-6 cursor-pointer items-center justify-center rounded border-0 bg-transparent text-muted-foreground opacity-0 transition-opacity hover:bg-accent hover:text-foreground group-hover/thread:opacity-100 group-focus-within/thread:opacity-100 focus-visible:opacity-100",
                    isMobile && isActive && "opacity-70",
                  )}
                >
                  <MoreHorizontal size={13} />
                </button>
              }
            />
            <MenuContent side="bottom" align="end" className="min-w-36">
              {owned ? (
                <>
                  {onShare && (
                    <MenuItem
                      onClick={(e) => {
                        e.stopPropagation();
                        onShare(session.id);
                      }}
                      className="gap-2 text-[13px]"
                    >
                      <Link2 size={13} />
                      <span>{t("chat.publicShare.action", "公开分享")}</span>
                    </MenuItem>
                  )}
                  <MenuItem
                    onClick={(e) => {
                      e.stopPropagation();
                      onPin(session.id, !session.pinned);
                    }}
                    className="gap-2 text-[13px]"
                  >
                    {session.pinned ? <PinOff size={13} /> : <Pin size={13} />}
                    <span>
                      {session.pinned
                        ? t("chat.unpin", "取消置顶")
                        : t("chat.pin", "置顶")}
                    </span>
                  </MenuItem>
                  <MenuItem
                    disabled={itemForkDisabled}
                    title={itemForkDisabled ? forkDisabledHint : undefined}
                    onClick={(e) => {
                      e.stopPropagation();
                      onFork(session.id);
                    }}
                    className="gap-2 text-[13px]"
                  >
                    <GitFork size={13} />
                    <span>{t("chat.fork", "分叉")}</span>
                  </MenuItem>
                  <MenuItem
                    onClick={(e) => {
                      e.stopPropagation();
                      setEditing(true);
                    }}
                    className="gap-2 text-[13px]"
                  >
                    <Pencil size={13} />
                    <span>{t("common.rename", "重命名")}</span>
                  </MenuItem>
                  <MenuSeparator />
                  <MenuItem
                    onClick={(e) => {
                      e.stopPropagation();
                      confirmDeleteConversation(t, (compact) =>
                        onDelete(session.id, compact),
                      );
                    }}
                    className="gap-2 text-[13px] text-destructive data-[highlighted]:bg-destructive/10 data-[highlighted]:text-destructive"
                  >
                    <Trash2 size={13} />
                    <span>{t("common.delete", "删除")}</span>
                  </MenuItem>
                </>
              ) : (
                <MenuItem
                  disabled={itemForkDisabled}
                  title={itemForkDisabled ? forkDisabledHint : undefined}
                  onClick={(e) => {
                    e.stopPropagation();
                    onFork(session.id);
                  }}
                  className="gap-2 text-[13px]"
                >
                  <GitFork size={13} />
                  <span>{t("chat.fork", "分叉")}</span>
                </MenuItem>
              )}
            </MenuContent>
          </Menu>
        </div>
      )}
    </div>
  );
});

export interface BotRowItemProps {
  agent: OctopAgent;
  variant?: "hero" | "row";
  isMobile?: boolean;
  isActive: boolean;
  isPrimary: boolean;
  isExpanded: boolean;
  sessions: Session[];
  sessionsLoading: boolean;
  sessionsLoaded?: boolean;
  hasMoreSessions?: boolean;
  loadingMoreSessions?: boolean;
  onLoadMoreSessions?: (agentId: string) => void;
  activeThreadId: string | null;
  liveWorkingIds: ReadonlySet<string>;
  serverTimezone?: string;
  canEdit: boolean;
  canCreateTeam: boolean;
  onSelectBot: (agentId: string) => void;
  onToggleExpand: (agentId: string) => void;
  onNewChat: (agentId: string) => void;
  onTogglePrimary: (agentId: string) => void;
  onEditBot: (agent: OctopAgent) => void;
  onCreateSuperTeam: () => void;
  onSelectSession: (sessionId: string, agentId: string) => void;
  onRenameSession: (agentId: string, sessionId: string, name: string) => void;
  onPinSession: (agentId: string, sessionId: string, pinned: boolean) => void;
  onForkSession: (agentId: string, sessionId: string) => void;
  onDeleteSession: (
    agentId: string,
    sessionId: string,
    compact: boolean,
  ) => void;
  onShareSession?: (agentId: string, sessionId: string) => void;
  forkDisabled?: boolean;
  forkDisabledHint?: string;
}

const BotRowItem = memo(function BotRowItem({
  agent,
  variant = "row",
  isMobile = false,
  isActive,
  isPrimary,
  isExpanded,
  sessions,
  sessionsLoading,
  sessionsLoaded = false,
  hasMoreSessions = false,
  loadingMoreSessions = false,
  onLoadMoreSessions,
  activeThreadId,
  liveWorkingIds,
  serverTimezone,
  canEdit,
  canCreateTeam,
  onSelectBot,
  onToggleExpand,
  onNewChat,
  onTogglePrimary,
  onEditBot,
  onCreateSuperTeam,
  onSelectSession,
  onRenameSession,
  onPinSession,
  onForkSession,
  onDeleteSession,
  onShareSession,
  forkDisabled,
  forkDisabledHint,
}: BotRowItemProps) {
  const { t } = useTranslation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [showDelayedLoading, setShowDelayedLoading] = useState(false);

  // Delay the empty-list "加载中…" row so fast (<220ms) responses returning []
  // never pop open a sub-row and immediately collapse it ("闪一下").
  useEffect(() => {
    if (!isExpanded || !sessionsLoading || sessions.length > 0) {
      setShowDelayedLoading(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setShowDelayedLoading(true);
    }, 220);
    return () => window.clearTimeout(timer);
  }, [isExpanded, sessions.length, sessionsLoading]);

  const isTeam = isTeamAgent(agent);
  const runnerId = managedRunnerId(agent);
  const shareProps = incomingShareProps(agent);
  const unread = agent.unread_count ?? 0;

  // Fallback for remote Bridge shadow agents that omit agent.last_active
  const latestThreadTs = sessions.reduce<number | null>((acc, s) => {
    const raw = s.updatedAt;
    if (raw == null) return acc;
    const candidate = typeof raw === "number" ? raw : Date.parse(String(raw));
    if (!Number.isFinite(candidate) || candidate <= 0) return acc;
    return acc == null || candidate > acc ? candidate : acc;
  }, null);
  const effectiveLastActive: number | null =
    typeof agent.last_active === "number" && agent.last_active > 0
      ? agent.last_active
      : latestThreadTs;
  const lastActiveText = formatBotLastActive(
    effectiveLastActive,
    serverTimezone,
    t("botsTheme.time.yesterday", "昨天"),
  );

  // 折叠状态下仍常显当前会话（类似 T3 Code：即使专家折叠，当前会话也显示在下面）。
  const activeSession =
    isActive && activeThreadId
      ? sessions.find((session) => session.id === activeThreadId) ?? null
      : null;

  const renderSessionRow = (session: Session) => (
    <BotThreadRow
      key={session.id}
      session={session}
      isActive={isActive && activeThreadId === session.id}
      isMobile={isMobile}
      workStatus={resolveSessionWorkStatus(session, liveWorkingIds)}
      onSelect={() => onSelectSession(session.id, agent.agent_id)}
      onRename={(id, name) => onRenameSession(agent.agent_id, id, name)}
      onPin={(id, pinned) => onPinSession(agent.agent_id, id, pinned)}
      onFork={(id) => onForkSession(agent.agent_id, id)}
      onDelete={(id, compact) => onDeleteSession(agent.agent_id, id, compact)}
      onShare={
        onShareSession ? (id) => onShareSession(agent.agent_id, id) : undefined
      }
      forkDisabled={forkDisabled}
      forkDisabledHint={forkDisabledHint}
    />
  );

  const hasActiveChildThread = Boolean(activeSession);

  const teamMemberCount =
    agent.members?.length ?? agent.member_ids?.length ?? 0;
  const fallbackSummary = isTeam
    ? t("botsTheme.primary.teamSummary", {
        count: teamMemberCount,
        defaultValue: "统筹 {{count}} 个专家",
      })
    : agent.default_model?.trim() ||
      (agent.bridge && agent.bridge_connection_name
        ? agent.bridge_connection_name
        : t("botsTheme.sidebar.readyHint", "点击开始对话"));

  const descriptionText = agent.description?.trim() || fallbackSummary;

  const isHero = variant === "hero";

  return (
    <div
      data-slot={isHero ? "bots-primary-hero" : "bots-list-item"}
      data-agent-id={agent.agent_id}
      className={cn(
        "rounded-xl transition-colors",
        isHero
          ? "border border-border/75 bg-background/90 p-1.5"
          : "border border-transparent",
      )}
    >
      {isHero && (
        <div className="mb-1 flex items-center justify-between gap-1.5 px-1.5 pt-0.5">
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold tracking-wide text-primary">
            <Crown size={11} strokeWidth={2.2} />
            {t("botsTheme.primary.badge", "Super Agent")}
          </span>
          {isTeam ? (
            <span className="text-[11px] font-medium text-muted-foreground tabular-nums">
              {t("botsTheme.primary.teamSummary", {
                count: teamMemberCount,
                defaultValue: "统筹 {{count}} 个专家",
              })}
            </span>
          ) : canCreateTeam ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onCreateSuperTeam();
              }}
              className="inline-flex cursor-pointer items-center gap-0.5 rounded border-0 bg-transparent px-1 py-0.5 text-[11px] font-medium text-primary/85 transition-colors hover:bg-primary/10 hover:text-primary"
            >
              <Sparkles size={10} />
              {t("botsTheme.primary.createSuperTeam", "创建统筹团队")}
            </button>
          ) : null}
        </div>
      )}

      {/* Main Contact Row */}
      <div
        role="button"
        tabIndex={0}
        onClick={() => onSelectBot(agent.agent_id)}
        onContextMenu={(e) => {
          e.preventDefault();
          setMenuOpen(true);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onSelectBot(agent.agent_id);
          }
        }}
        className={cn(
          "group/bot relative flex min-w-0 cursor-pointer items-center gap-2.5 rounded-lg px-1.5 py-1.5 transition-colors select-none",
          isActive && !hasActiveChildThread
            ? "bg-sidebar-accent text-foreground"
            : "text-foreground/90 hover:bg-sidebar-accent/55",
        )}
      >
        {/* Bot Avatar + Shared/Managed badges */}
        <div
          className={cn(
            "relative flex size-8 shrink-0 items-center justify-center rounded-md",
            isActive &&
              hasActiveChildThread &&
              "ring-1 ring-primary/35 ring-offset-1 ring-offset-sidebar",
          )}
        >
          {(() => {
            let iconNode: React.ReactNode = (
              <span className="inline-flex overflow-hidden rounded-md bg-muted/60">
                <ExpertIcon
                  iconName={agent.icon_name || undefined}
                  iconUrl={agent.icon_url || undefined}
                  size={32}
                />
              </span>
            );
            if (runnerId) {
              iconNode = (
                <ManagedAvatarMark runner={runnerId}>
                  {iconNode}
                </ManagedAvatarMark>
              );
            }
            if (shareProps) {
              iconNode = (
                <SharedAvatarMark {...shareProps}>{iconNode}</SharedAvatarMark>
              );
            }
            return iconNode;
          })()}
        </div>

        {/* Name + Description + Timestamp + Unread */}
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-1.5">
            <div className="flex min-w-0 items-center gap-1">
              <span
                className={cn(
                  "truncate text-[13px] leading-snug text-foreground",
                  isActive ? "font-semibold" : "font-medium",
                )}
              >
                {agent.name}
              </span>
              {isTeam && !isHero && (
                <Users
                  size={11}
                  className="shrink-0 text-muted-foreground"
                  aria-hidden
                />
              )}
              {agent.bridge && (
                <Badge
                  variant="outline"
                  className="h-4 shrink-0 px-1 py-0 text-[10px] font-normal text-muted-foreground"
                >
                  Bridge
                </Badge>
              )}
            </div>

            {/* Trailing cluster: timestamp by default, hover/focus actions overlay it; expand control stays visible. */}
            <div className="flex h-6 shrink-0 items-center justify-end gap-0.5">
              <div className="relative flex h-6 min-w-[44px] items-center justify-end">
                <div
                  className={cn(
                    "flex items-center gap-1 transition-opacity group-hover/bot:opacity-0 group-focus-within/bot:opacity-0",
                    (menuOpen || (isMobile && isActive)) && "opacity-0",
                  )}
                >
                  {unread > 0 && (
                    <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] leading-none font-semibold text-primary-foreground tabular-nums">
                      {unread > 99 ? "99+" : unread}
                    </span>
                  )}
                  {lastActiveText && (
                    <span className="text-[11px] whitespace-nowrap text-muted-foreground tabular-nums">
                      {lastActiveText}
                    </span>
                  )}
                </div>
                <div
                  className={cn(
                    "pointer-events-none absolute top-0 right-0 flex h-6 items-center gap-0.5 opacity-0 transition-opacity group-hover/bot:pointer-events-auto group-hover/bot:opacity-100 group-focus-within/bot:pointer-events-auto group-focus-within/bot:opacity-100",
                    (menuOpen || (isMobile && isActive)) &&
                      "!pointer-events-auto !opacity-100",
                  )}
                >
                  <Tooltip>
                    <TooltipTrigger
                      render={
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onNewChat(agent.agent_id);
                          }}
                          aria-label={t(
                            "botsTheme.sidebar.newChat",
                            "新建会话",
                          )}
                          className="inline-flex size-6 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent text-muted-foreground hover:bg-accent hover:text-foreground"
                        >
                          <Plus size={13} strokeWidth={2} />
                        </button>
                      }
                    />
                    <TooltipContent side="top">
                      {t("botsTheme.sidebar.newChat", "新建会话")}
                    </TooltipContent>
                  </Tooltip>
                  <Menu open={menuOpen} onOpenChange={setMenuOpen}>
                    <MenuTrigger
                      render={
                        <button
                          type="button"
                          onClick={(e) => e.stopPropagation()}
                          aria-label={t("common.more", "更多")}
                          className="inline-flex size-6 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent text-muted-foreground hover:bg-accent hover:text-foreground"
                        >
                          <MoreHorizontal size={13} strokeWidth={2} />
                        </button>
                      }
                    />
                    <MenuContent side="bottom" align="end" className="min-w-36">
                      <MenuItem
                        onClick={(e) => {
                          e.stopPropagation();
                          onTogglePrimary(agent.agent_id);
                        }}
                        className="gap-2 text-[13px]"
                      >
                        <Crown size={14} />
                        <span>
                          {isPrimary
                            ? t("botsTheme.primary.unset", "取消主专家")
                            : t("botsTheme.primary.set", "设为主专家")}
                        </span>
                      </MenuItem>
                      <MenuItem
                        onClick={(e) => {
                          e.stopPropagation();
                          onNewChat(agent.agent_id);
                        }}
                        className="gap-2 text-[13px]"
                      >
                        <Plus size={14} />
                        <span>
                          {t("botsTheme.sidebar.newChat", "新建会话")}
                        </span>
                      </MenuItem>
                      {canEdit && (
                        <MenuItem
                          onClick={(e) => {
                            e.stopPropagation();
                            onEditBot(agent);
                          }}
                          className="gap-2 text-[13px]"
                        >
                          <Settings2 size={14} />
                          <span>
                            {t("botsTheme.sidebar.botSettings", "专家设置")}
                          </span>
                        </MenuItem>
                      )}
                    </MenuContent>
                  </Menu>
                </div>
              </div>
              {sessionsLoaded && !sessionsLoading && sessions.length === 0 ? (
                <span
                  aria-hidden
                  className={cn(
                    "inline-flex shrink-0",
                    isMobile ? "size-7" : "size-6",
                  )}
                />
              ) : (
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleExpand(agent.agent_id);
                        }}
                        aria-label={
                          isExpanded
                            ? t("botsTheme.sidebar.collapseBot", "折叠会话")
                            : t("botsTheme.sidebar.expandBot", "展开会话")
                        }
                        aria-expanded={isExpanded}
                        className={cn(
                          "inline-flex shrink-0 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent p-0 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground",
                          isMobile ? "size-7" : "size-6",
                        )}
                      >
                        <ChevronRight
                          size={13}
                          strokeWidth={2}
                          className={cn(
                            "transition-transform duration-150",
                            isExpanded && "rotate-90",
                          )}
                        />
                      </button>
                    }
                  />
                  <TooltipContent side="top">
                    {isExpanded
                      ? t("botsTheme.sidebar.collapseBot", "折叠会话")
                      : t("botsTheme.sidebar.expandBot", "展开会话")}
                  </TooltipContent>
                </Tooltip>
              )}
            </div>
          </div>

          <p className="m-0 mt-0.5 truncate text-xs leading-tight text-muted-foreground">
            {descriptionText}
          </p>
        </div>
      </div>

      {/* Hero single-bot @ coordination subtle hint (only when collapsed or empty so expanded lists stay clean) */}
      {isHero && !isTeam && (!isExpanded || sessions.length === 0) && (
        <div className="px-2 pt-0.5 pb-1 text-[11px] text-muted-foreground/85">
          {t(
            "botsTheme.primary.mentionHint",
            "在对话中输入 @ 可调度其他专家协同",
          )}
        </div>
      )}

      {/* Per-Bot Thread List with vertical tree spine aligned under the 32px avatar center */}
      {(isExpanded
        ? showDelayedLoading || sessions.length > 0
        : Boolean(activeSession)) && (
        <div className="mt-0.5 mb-1 ml-[21px] flex flex-col gap-0.5 border-l border-border/65 pl-2.5">
          {!isExpanded ? (
            activeSession ? (
              renderSessionRow(activeSession)
            ) : null
          ) : showDelayedLoading && sessions.length === 0 ? (
            <div className="px-2 py-1.5 text-[11px] text-muted-foreground">
              {t("common.loading", "加载中…")}
            </div>
          ) : (
            <>
              {sessions.map((session) => renderSessionRow(session))}
              {hasMoreSessions && onLoadMoreSessions && (
                <button
                  type="button"
                  disabled={loadingMoreSessions}
                  onClick={() => onLoadMoreSessions(agent.agent_id)}
                  className="flex h-6 cursor-pointer items-center gap-1.5 rounded-md border-0 bg-transparent px-2 text-left text-[11px] font-medium text-muted-foreground transition-colors hover:bg-sidebar-accent/55 hover:text-foreground disabled:opacity-50"
                >
                  <span>
                    {loadingMoreSessions
                      ? t("common.loading", "加载中…")
                      : t("botsTheme.sidebar.showMoreSessions", "展开更多会话")}
                  </span>
                </button>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
});

export default BotRowItem;
