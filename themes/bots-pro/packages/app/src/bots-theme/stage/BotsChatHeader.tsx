import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Button,
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
  Switch,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  cn,
} from "@octop/ui";
import {
  Brain,
  GitFork,
  Link2,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Pencil,
  Pin,
  PinOff,
  Share2,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import { useAgent, type OctopAgent } from "../../context/AgentContext";
import type { Session } from "../../pages/Chat/hooks/useSessions";
import { ExpertIcon } from "../../pages/Experts/components/iconForName";
import SessionShareMark from "../../pages/Chat/components/SessionShareMark";
import TeamChatBadge from "../../pages/Chat/components/TeamChatBadge";
import RemoteExpertHint from "../../pages/Chat/components/RemoteExpertHint";
import { confirmDeleteConversation } from "../../pages/Chat/utils/deleteConversation";
import { useCollapseThinking } from "../../pages/Chat/hooks/useCollapseThinking";
import { isImeComposing } from "../../utils/ime";
import {
  useBotsChatStage,
  useBotsWorkspace,
} from "../shell/BotsWorkspaceContext";

export interface BotsChatHeaderProps {
  agent: OctopAgent | null;
  session: Session | null;
  title: string | null;
  isTeam?: boolean;
  onRename?: (id: string, name: string) => void;
  onPin?: (id: string, pinned: boolean) => void;
  onFork?: (id: string) => void;
  onDelete?: (
    id: string,
    compact: boolean,
  ) => void | Promise<boolean | null | void>;
  onShare?: () => void;
  onContribute?: (contributed: boolean) => void;
  forkDisabled?: boolean;
  forkDisabledHint?: string;
}

export default function BotsChatHeader({
  agent,
  session,
  title,
  isTeam = false,
  onRename,
  onPin,
  onFork,
  onDelete,
  onShare,
  onContribute,
  forkDisabled,
  forkDisabledHint,
}: BotsChatHeaderProps) {
  const { t } = useTranslation();
  const { agents } = useAgent();
  const {
    isMobile,
    sidebarCollapsed,
    setSidebarCollapsed,
    setMobileSidebarOpen,
    inspectorOpen,
    setInspectorOpen,
    openInspectorPanel,
  } = useBotsWorkspace();
  const chatStage = useBotsChatStage();

  const hasAnyUnread = agents.some((item) => (item.unread_count ?? 0) > 0);
  const hasMobileInspectorActivity = Boolean(
    chatStage?.todoLive || (chatStage?.artifactCount ?? 0) > 0,
  );

  const [collapseThinking, setCollapseThinking] = useCollapseThinking(isTeam);
  const [isEditing, setIsEditing] = useState(false);
  const [editValue, setEditValue] = useState(title ?? "");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isEditing) setEditValue(title ?? "");
  }, [isEditing, title]);

  useEffect(() => {
    if (isEditing) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [isEditing]);

  const commitEdit = useCallback(() => {
    if (!session || !onRename) {
      setIsEditing(false);
      return;
    }
    const trimmed = editValue.trim();
    if (trimmed && trimmed !== session.name) {
      onRename(session.id, trimmed);
    } else {
      setEditValue(title ?? "");
    }
    setIsEditing(false);
  }, [editValue, onRename, session, title]);

  const owned = session?.owned !== false;
  const canShare = Boolean(onShare) && owned;
  const canContribute = Boolean(onContribute) && owned;

  const panelToggleLabel = inspectorOpen
    ? t("chat.closeSidePanel", "收起右侧面板")
    : t("chat.openSidePanel", "展开右侧面板");

  return (
    <header
      data-slot="bots-chat-header"
      className="relative z-[2] box-border flex h-[44px] min-h-[44px] shrink-0 items-center justify-between gap-2 border-b border-border/60 bg-background px-3.5 text-foreground max-md:px-3"
      style={
        isMobile
          ? {
              paddingTop: "env(safe-area-inset-top, 0px)",
              height: "calc(44px + env(safe-area-inset-top, 0px))",
              minHeight: "calc(44px + env(safe-area-inset-top, 0px))",
            }
          : undefined
      }
    >
      {/* Left: sidebar trigger (mobile or desktop collapsed) + active Bot pill + Session Title + inline Edit */}
      <div className="flex min-w-0 flex-1 items-center gap-1.5">
        {isMobile ? (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="relative size-8 shrink-0 rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
            onClick={() => setMobileSidebarOpen(true)}
            aria-label={t("botsTheme.sidebar.openList", "打开专家列表")}
          >
            <PanelLeftOpen size={17} strokeWidth={1.8} />
            {hasAnyUnread && (
              <span
                aria-hidden
                className="pointer-events-none absolute top-1.5 right-1.5 size-1.5 rounded-full bg-primary"
              />
            )}
          </Button>
        ) : sidebarCollapsed ? (
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-7 shrink-0 rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
                  onClick={() => setSidebarCollapsed(false)}
                  aria-label={t("botsTheme.sidebar.expandRail", "展开左侧栏")}
                >
                  <PanelLeftOpen size={15} strokeWidth={1.8} />
                </Button>
              }
            />
            <TooltipContent side="bottom">
              {t("botsTheme.sidebar.expandRail", "展开左侧栏")}
            </TooltipContent>
          </Tooltip>
        ) : null}

        {agent && (
          <button
            type="button"
            onClick={() => openInspectorPanel("info")}
            className="inline-flex h-7 max-w-[180px] shrink-0 cursor-pointer items-center gap-1.5 rounded-md border-0 bg-transparent px-1.5 text-[13px] font-medium text-foreground transition-colors hover:bg-accent"
            title={agent.name}
          >
            <span className="relative inline-flex shrink-0">
              <ExpertIcon
                iconName={agent.icon_name || undefined}
                iconUrl={agent.icon_url || undefined}
                size={18}
              />
              {agent.state === "running" && (
                <span
                  aria-hidden
                  className="absolute -right-0.5 -bottom-0.5 size-1.5 rounded-full bg-emerald-500 ring-1 ring-background"
                />
              )}
            </span>
            <span className="truncate">{agent.name}</span>
          </button>
        )}

        {session && title ? (
          <>
            <span
              className="shrink-0 text-xs text-muted-foreground/50 select-none max-sm:hidden"
              aria-hidden
            >
              /
            </span>
            <div className="flex min-w-0 flex-1 items-center gap-1.5">
              {isEditing ? (
                <input
                  ref={inputRef}
                  value={editValue}
                  onChange={(e) => setEditValue(e.target.value)}
                  onBlur={commitEdit}
                  onKeyDown={(e) => {
                    if (isImeComposing(e)) return;
                    if (e.key === "Enter") commitEdit();
                    if (e.key === "Escape") {
                      setEditValue(title);
                      setIsEditing(false);
                    }
                  }}
                  aria-label={t("botsTheme.header.renameSession", "重命名会话")}
                  className="h-7 w-[min(360px,100%)] min-w-0 rounded-md border border-input bg-background px-2.5 text-sm font-medium text-foreground outline-none focus:border-ring focus:ring-2 focus:ring-ring/20"
                />
              ) : (
                <>
                  <h1
                    className="m-0 min-w-0 truncate text-sm font-medium text-foreground"
                    title={title}
                  >
                    {title}
                  </h1>
                  {owned && onRename && (
                    <Tooltip>
                      <TooltipTrigger
                        render={
                          <button
                            type="button"
                            onClick={() => setIsEditing(true)}
                            aria-label={t(
                              "botsTheme.header.editTitle",
                              "编辑会话标题",
                            )}
                            className="inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent text-muted-foreground/75 transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                          >
                            <Pencil size={13} strokeWidth={1.9} />
                          </button>
                        }
                      />
                      <TooltipContent side="bottom">
                        {t("botsTheme.header.editTitle", "编辑会话标题")}
                      </TooltipContent>
                    </Tooltip>
                  )}
                  <SessionShareMark
                    contributed={session.contributed}
                    owned={session.owned}
                  />
                  <TeamChatBadge show={isTeam} />
                  <RemoteExpertHint agent={agent} />
                  {session.pinned && (
                    <Pin
                      size={12}
                      className="shrink-0 text-primary/80"
                      aria-hidden
                    />
                  )}
                </>
              )}
            </div>
          </>
        ) : (
          <span className="truncate text-xs text-muted-foreground">
            {t("chatWelcome.newChat", "新对话")}
          </span>
        )}
      </div>

      {/* Right: Session Settings Dropdown + Right Inspector Panel Toggle */}
      <div className="flex shrink-0 items-center gap-1">
        <Menu>
          <MenuTrigger
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-7 rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
                title={t("botsTheme.header.sessionSettings", "会话设置")}
                aria-label={t("botsTheme.header.sessionSettings", "会话设置")}
              >
                <SlidersHorizontal size={15} strokeWidth={1.85} />
              </Button>
            }
          />
          <MenuContent side="bottom" align="end" className="min-w-48">
            <MenuItem
              title={t("chat.collapseThinkingHint")}
              onClick={() => setCollapseThinking(!collapseThinking)}
              className="justify-between gap-3 text-[13px]"
            >
              <span className="inline-flex items-center gap-2">
                <Brain size={14} className="shrink-0 text-muted-foreground" />
                <span>{t("chat.collapseThinking", "折叠思考过程")}</span>
              </span>
              <Switch
                checked={collapseThinking}
                tabIndex={-1}
                aria-hidden
                className="pointer-events-none scale-75"
              />
            </MenuItem>

            {session && (
              <>
                <MenuSeparator />
                {onPin && (
                  <MenuItem
                    onClick={() => onPin(session.id, !session.pinned)}
                    className="gap-2 text-[13px]"
                  >
                    {session.pinned ? <PinOff size={14} /> : <Pin size={14} />}
                    <span>
                      {session.pinned
                        ? t("chat.unpin", "取消置顶")
                        : t("chat.pin", "置顶")}
                    </span>
                  </MenuItem>
                )}
                {onFork && (
                  <MenuItem
                    disabled={forkDisabled}
                    title={
                      forkDisabled && forkDisabledHint
                        ? forkDisabledHint
                        : undefined
                    }
                    onClick={() => onFork(session.id)}
                    className="gap-2 text-[13px]"
                  >
                    <GitFork size={14} />
                    <span>{t("chat.fork", "分叉会话")}</span>
                  </MenuItem>
                )}
                {canShare && (
                  <MenuItem
                    onClick={() => onShare?.()}
                    className="gap-2 text-[13px]"
                  >
                    <Link2 size={14} />
                    <span>{t("chat.publicShare.action", "公开分享")}</span>
                  </MenuItem>
                )}
                {canContribute && (
                  <MenuItem
                    onClick={() => onContribute?.(!session.contributed)}
                    className="gap-2 text-[13px]"
                  >
                    <Share2 size={14} />
                    <span>
                      {session.contributed
                        ? t("chat.uncontribute", "取消共享")
                        : t("chat.contribute", "共享给成员")}
                    </span>
                  </MenuItem>
                )}
                {onRename && owned && (
                  <MenuItem
                    onClick={() => setIsEditing(true)}
                    className="gap-2 text-[13px]"
                  >
                    <Pencil size={14} />
                    <span>
                      {t("botsTheme.header.renameSession", "重命名会话")}
                    </span>
                  </MenuItem>
                )}
                {onDelete && owned && (
                  <>
                    <MenuSeparator />
                    <MenuItem
                      onClick={() => {
                        confirmDeleteConversation(t, (compact) =>
                          onDelete(session.id, compact),
                        );
                      }}
                      className="gap-2 text-[13px] text-destructive data-[highlighted]:bg-destructive/10 data-[highlighted]:text-destructive"
                    >
                      <Trash2 size={14} />
                      <span>
                        {t("botsTheme.header.deleteSession", "删除会话")}
                      </span>
                    </MenuItem>
                  </>
                )}
              </>
            )}
          </MenuContent>
        </Menu>

        {isMobile && (
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className={cn(
                    "relative size-8 rounded-md text-muted-foreground hover:bg-accent hover:text-foreground",
                    inspectorOpen && "bg-accent/70 text-foreground",
                  )}
                  onClick={() => setInspectorOpen(!inspectorOpen)}
                  aria-label={panelToggleLabel}
                  aria-expanded={inspectorOpen}
                >
                  {inspectorOpen ? (
                    <PanelRightClose size={16} strokeWidth={1.85} />
                  ) : (
                    <PanelRightOpen size={16} strokeWidth={1.85} />
                  )}
                  {!inspectorOpen && hasMobileInspectorActivity && (
                    <span
                      aria-hidden
                      className={cn(
                        "pointer-events-none absolute top-1.5 right-1.5 size-1.5 rounded-full bg-primary",
                        chatStage?.todoLive && "animate-pulse",
                      )}
                    />
                  )}
                </Button>
              }
            />
            <TooltipContent side="bottom">{panelToggleLabel}</TooltipContent>
          </Tooltip>
        )}
      </div>
    </header>
  );
}
