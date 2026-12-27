import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Badge,
  Button,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  cn,
} from "@octop/ui";
import { message } from "@/utils/message";
import {
  AtSign,
  BookOpen,
  Bot,
  ChevronRight,
  Cloud,
  Copy,
  Cpu,
  Crown,
  ExternalLink,
  Eye,
  FileText,
  Loader2,
  Pencil,
  Plug,
  Plus,
  RotateCcw,
  Sparkles,
  Users,
} from "lucide-react";
import { request } from "../../api/request";
import {
  listAgentSubagents,
  type AgentSubagentSummary,
} from "../../api/modules/subagents";
import { teamsApi, type TeamMemberSummary } from "../../api/modules/teams";
import { useAgent } from "../../context/AgentContext";
import { useCurrentUser } from "../../hooks/useCurrentUser";
import { isAgentChatReady } from "../../utils/agentError";
import { isTeamAgent } from "../../utils/teamAgent";
import { fetchConfigMdFiles } from "../../pages/Experts/components/expertFileGroups";
import {
  ExpertIcon,
  metaForFile,
} from "../../pages/Experts/components/iconForName";
import { ManagedAvatarMark } from "../../pages/Experts/components/ManagedAvatarMark";
import { canEditExpertFromChat } from "../../pages/Chat/components/canEditExpertFromChat";
import { CopyableResourceId } from "../../components/CopyableResourceId";
import MbtiPersonaTag from "../../components/MbtiPersonaTag";
import {
  incomingShareProps,
  SharedAvatarMark,
} from "../../components/SharedResourceBadge";
import {
  useBotsChatStage,
  useBotsWorkspace,
} from "../shell/BotsWorkspaceContext";
import {
  FileContextMenu,
  normalizeWorkspaceMentionPath,
  useComposerBridgeOptional,
  useContextMenuState,
  type FileContextMenuItem,
} from "../composer-bus";

interface SkillLite {
  slug?: string;
  name: string;
  enabled?: boolean;
  kind?: "builtin" | "workspace";
}

export default function ExpertInfoPanel() {
  const { t } = useTranslation();
  const { agents, refresh } = useAgent();
  const viewerId = useCurrentUser()?.id;
  const composer = useComposerBridgeOptional();
  const {
    isPrimaryBot,
    openEditBotDrawer,
    openSettingsRoute,
    openInspectorPanel,
  } = useBotsWorkspace();
  const chatStage = useBotsChatStage();

  const agent = chatStage?.activeAgent ?? null;
  const [lifecycleBusy, setLifecycleBusy] = useState<
    "start" | "stop" | "reload" | null
  >(null);

  // Overview fetched data
  const [configFiles, setConfigFiles] = useState<string[]>([]);
  const [configFilesError, setConfigFilesError] = useState(false);
  const [filesLoading, setFilesLoading] = useState(false);
  const [skillsCount, setSkillsCount] = useState<number>(0);
  const [subagents, setSubagents] = useState<AgentSubagentSummary[]>([]);
  const [teamMembers, setTeamMembers] = useState<TeamMemberSummary[]>([]);

  const configMenu = useContextMenuState<{ path: string; relPath: string }>();

  const agentId = agent?.agent_id ?? null;
  const isTeam = agent ? isTeamAgent(agent) : false;
  const isManaged = agent?.kind === "managed";
  const isBridge = Boolean(agent?.bridge);
  const isOwner = Boolean(agent && (agent.is_owner ?? true) && !isBridge);
  const isReady = agent ? isAgentChatReady(agent.state) : false;
  const managedRunner =
    isManaged && typeof agent?.config?.managed_runner === "string"
      ? agent.config.managed_runner
      : null;

  // Load Overview metadata (config files, skills count, subagents, team members)
  useEffect(() => {
    if (!agent) {
      setConfigFiles([]);
      setSkillsCount(0);
      setSubagents([]);
      setTeamMembers([]);
      return;
    }

    let cancelled = false;
    const load = async () => {
      if (isTeam) {
        try {
          const team = await teamsApi.get(agent.agent_id);
          if (!cancelled) setTeamMembers(team.members ?? []);
        } catch {
          if (!cancelled) {
            setTeamMembers(
              (agent.member_ids ?? []).map((id) => ({
                agent_id: id,
                name: id,
              })),
            );
          }
        }
      } else {
        setTeamMembers([]);
      }

      if (isReady) {
        setFilesLoading(true);
        setConfigFilesError(false);
        void fetchConfigMdFiles(agent.agent_id)
          .then((files) => {
            if (!cancelled) setConfigFiles(files);
          })
          .catch(() => {
            if (!cancelled) {
              setConfigFiles([]);
              setConfigFilesError(true);
            }
          })
          .finally(() => {
            if (!cancelled) setFilesLoading(false);
          });

        if (!isTeam) {
          void request<SkillLite[]>(`/agents/${agent.agent_id}/skills`)
            .then((rows) => {
              if (!cancelled) {
                const list = Array.isArray(rows) ? rows : [];
                setSkillsCount(list.filter((s) => s.enabled !== false).length);
              }
            })
            .catch(() => {
              if (!cancelled) setSkillsCount(0);
            });

          void listAgentSubagents(agent.agent_id)
            .then((rows) => {
              if (!cancelled) setSubagents(Array.isArray(rows) ? rows : []);
            })
            .catch(() => {
              if (!cancelled) setSubagents([]);
            });
        } else {
          setSkillsCount(0);
          setSubagents([]);
        }
      } else {
        setConfigFiles([]);
        setSkillsCount(0);
        setSubagents([]);
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [agent, isBridge, isReady, isTeam]);

  const enrichedTeamMembers = useMemo(() => {
    const source: TeamMemberSummary[] =
      teamMembers.length > 0
        ? teamMembers
        : (agent?.members ?? []).map((m) => ({
            agent_id: m.agent_id,
            name: m.name,
            color: m.color ?? undefined,
            icon_name: m.icon_name ?? undefined,
            icon_url: m.icon_url ?? undefined,
            kind: m.kind ?? undefined,
            is_shared: m.is_shared,
            user_id: m.user_id ?? undefined,
            managed_runner: m.managed_runner ?? undefined,
          }));
    return source.map((member) => {
      const found = agents.find((a) => a.agent_id === member.agent_id);
      if (!found) return member;
      return {
        ...member,
        name: found.name || member.name,
        color: found.color ?? member.color,
        icon_name: found.icon_name ?? member.icon_name,
        icon_url: found.icon_url ?? member.icon_url,
        state: found.state || member.state,
        kind: found.kind || member.kind,
        managed_runner:
          (found.kind === "managed" &&
          typeof found.config?.managed_runner === "string"
            ? found.config.managed_runner
            : null) || member.managed_runner,
      };
    });
  }, [agent?.members, agents, teamMembers]);

  const runLifecycle = useCallback(
    async (action: "start" | "stop" | "reload") => {
      if (!agent || lifecycleBusy) return;
      setLifecycleBusy(action);
      try {
        await request(`/agents/${agent.agent_id}/${action}`, {
          method: "POST",
        });
        await refresh({ silent: true, force: true });
        message.success(
          action === "start"
            ? t("botsTheme.inspector.startedToast", "已启动专家")
            : action === "stop"
            ? t("botsTheme.inspector.stoppedToast", "已停止专家")
            : t("botsTheme.inspector.reloadedToast", "已重载专家"),
        );
      } catch (err: unknown) {
        message.error(
          (err instanceof Error ? err.message : String(err)) ||
            t("common.operationFailed", "操作失败"),
        );
      } finally {
        setLifecycleBusy(null);
      }
    },
    [agent, lifecycleBusy, refresh, t],
  );

  const configMenuItems = useMemo<FileContextMenuItem[]>(() => {
    const target = configMenu.target;
    if (!target) return [];
    const items: FileContextMenuItem[] = [];
    if (composer && target.relPath) {
      items.push({
        key: "quote",
        label: t("botsTheme.contextMenu.addToComposer", {
          path: target.relPath,
          defaultValue: "添加到输入框 (@{{path}})",
        }),
        icon: <AtSign className="size-3.5" />,
        onSelect: () => composer.addFiles([target.relPath]),
      });
      items.push({
        key: "preview",
        label: t("botsTheme.contextMenu.previewFile", "预览文件"),
        icon: <Eye className="size-3.5" />,
        onSelect: () => composer.openFilePreview(target.path, agentId),
      });
    }
    if (target.relPath) {
      items.push({
        key: "copy",
        label: t("botsTheme.contextMenu.copyRelativePath", "复制相对路径"),
        icon: <Copy className="size-3.5" />,
        onSelect: () => {
          void navigator.clipboard?.writeText(target.relPath).then(
            () => message.success(t("common.copied", "已复制")),
            () => undefined,
          );
        },
      });
    }
    return items;
  }, [agentId, composer, configMenu.target, t]);

  if (!agent) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center text-xs text-muted-foreground">
        <Bot className="size-8 opacity-35" />
        <p className="m-0">
          {t("botsTheme.inspector.noBotSelected", "请选择一个专家查看详情")}
        </p>
      </div>
    );
  }

  const isPrimary = isPrimaryBot(agent.agent_id);
  const editableDrawer = canEditExpertFromChat(agent);
  const stateLabel = t(`common.agentState.${agent.state}`, {
    defaultValue: agent.state,
  });

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-3.5 py-3.5 text-sm">
        {/* Identity Section */}
        <section className="flex flex-col">
          <div className="flex items-start gap-3">
            <div className="relative shrink-0">
              <SharedAvatarMark {...incomingShareProps(agent)}>
                <ManagedAvatarMark runner={managedRunner}>
                  <span className="inline-flex overflow-hidden rounded-lg bg-muted/60">
                    <ExpertIcon
                      iconName={agent.icon_name || undefined}
                      iconUrl={agent.icon_url || undefined}
                      size={40}
                    />
                  </span>
                </ManagedAvatarMark>
              </SharedAvatarMark>
              <span
                className={cn(
                  "absolute -right-0.5 -bottom-0.5 size-2.5 rounded-full ring-2 ring-[var(--bots-inspector-surface,var(--card))]",
                  agent.state === "running"
                    ? "bg-emerald-500"
                    : agent.state === "failed"
                    ? "bg-destructive"
                    : "bg-muted-foreground/45",
                )}
              />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-1.5">
                <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                  <h3 className="m-0 truncate text-sm font-semibold text-foreground">
                    {agent.name}
                  </h3>
                  {isPrimary && (
                    <Badge
                      variant="secondary"
                      className="gap-1 bg-primary/12 px-1.5 py-0 text-[10px] font-medium text-primary"
                    >
                      <Crown className="size-2.5" />
                      Super Agent
                    </Badge>
                  )}
                  {isTeam && (
                    <Badge
                      variant="outline"
                      className="gap-1 px-1.5 py-0 text-[10px]"
                    >
                      <Users className="size-2.5" />
                      {t("botsTheme.sidebar.teamTag", "团队")}
                    </Badge>
                  )}
                  {isBridge && (
                    <Badge
                      variant="outline"
                      className="gap-1 px-1.5 py-0 text-[10px]"
                    >
                      <Cloud className="size-2.5" />
                      {agent.bridge_connection_name || "Bridge"}
                    </Badge>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-0.5">
                  {isOwner && !isTeam && agent.state === "running" && (
                    <Tooltip>
                      <TooltipTrigger
                        render={
                          <button
                            type="button"
                            className="inline-flex size-6 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent p-0 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:cursor-not-allowed disabled:opacity-35"
                            disabled={lifecycleBusy !== null}
                            onClick={() => void runLifecycle("reload")}
                            aria-label={t("common.reload", "重载")}
                          >
                            {lifecycleBusy === "reload" ? (
                              <Loader2 className="size-3.5 animate-spin" />
                            ) : (
                              <RotateCcw className="size-3.5" />
                            )}
                          </button>
                        }
                      />
                      <TooltipContent side="top">
                        {t("common.reload", "重载")}
                      </TooltipContent>
                    </Tooltip>
                  )}
                  {editableDrawer && (
                    <Tooltip>
                      <TooltipTrigger
                        render={
                          <button
                            type="button"
                            className="inline-flex size-6 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent p-0 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                            onClick={() => openEditBotDrawer(agent)}
                            aria-label={t(
                              "botsTheme.inspector.editBot",
                              "编辑专家",
                            )}
                          >
                            <Pencil className="size-3.5" />
                          </button>
                        }
                      />
                      <TooltipContent side="top">
                        {t("botsTheme.inspector.editBot", "编辑专家")}
                      </TooltipContent>
                    </Tooltip>
                  )}
                </div>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                <span className="font-mono">
                  <CopyableResourceId
                    label="ID"
                    value={agent.agent_id}
                    inline
                    valueOnly
                  />
                </span>
                <span
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full border px-1.5 py-px font-medium",
                    agent.state === "running"
                      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                      : agent.state === "failed"
                      ? "border-destructive/30 bg-destructive/10 text-destructive"
                      : "border-border bg-muted/60 text-muted-foreground",
                  )}
                >
                  <span
                    className={cn(
                      "size-1.5 rounded-full",
                      agent.state === "running"
                        ? "bg-emerald-500"
                        : agent.state === "failed"
                        ? "bg-destructive"
                        : "bg-muted-foreground/50",
                    )}
                  />
                  {stateLabel}
                </span>
                {agent.persona_mbti ? (
                  <MbtiPersonaTag
                    value={agent.persona_mbti}
                    showDefault={false}
                  />
                ) : null}
              </div>
            </div>
          </div>

          <p className="mt-2.5 mb-0 text-xs leading-relaxed text-muted-foreground">
            {agent.description?.trim() ||
              t("botsTheme.inspector.noDescription", "暂无简介")}
          </p>
        </section>

        {/* Default Model & 2x2 Bento Capabilities Summary */}
        <section className="border-t border-border/60 pt-3.5">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium tracking-wide text-muted-foreground">
              {t("botsTheme.inspector.capabilitiesSummary", "模型与能力")}
            </span>
          </div>

          <div
            className="mb-2 flex items-center gap-2 rounded-lg border border-border/70 bg-background/90 px-2.5 py-2 text-xs"
            title={agent.default_model || undefined}
          >
            <Cpu className="size-3.5 shrink-0 text-muted-foreground" />
            <span className="min-w-0 flex-1 truncate font-mono text-[12px] text-foreground">
              {agent.default_model || t("common.auto", "自动")}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            {!isTeam && (
              <button
                type="button"
                onClick={() => openInspectorPanel("skills")}
                className="group/cap flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-border/70 bg-background/90 px-2.5 py-2 text-xs text-foreground transition-colors hover:border-border hover:bg-background"
              >
                <span className="inline-flex min-w-0 items-center gap-1.5">
                  <Sparkles className="size-3.5 shrink-0 text-primary" />
                  <span className="truncate">
                    {t("botsTheme.rail.skills", "技能")}
                  </span>
                </span>
                <span className="inline-flex shrink-0 items-center gap-0.5 font-mono text-[11px] text-muted-foreground tabular-nums">
                  {skillsCount}
                  <ChevronRight className="size-3 opacity-45 transition-transform group-hover/cap:translate-x-0.5 group-hover/cap:opacity-90" />
                </span>
              </button>
            )}
            {!isTeam && (
              <button
                type="button"
                onClick={() => openSettingsRoute("/personalization/subagents")}
                className="group/cap flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-border/70 bg-background/90 px-2.5 py-2 text-xs text-foreground transition-colors hover:border-border hover:bg-background"
              >
                <span className="inline-flex min-w-0 items-center gap-1.5">
                  <Bot className="size-3.5 shrink-0 text-primary" />
                  <span className="truncate">
                    {t("botsTheme.inspector.subagents", "子智能体")}
                  </span>
                </span>
                <span className="inline-flex shrink-0 items-center gap-0.5 font-mono text-[11px] text-muted-foreground tabular-nums">
                  {subagents.length}
                  <ChevronRight className="size-3 opacity-45 transition-transform group-hover/cap:translate-x-0.5 group-hover/cap:opacity-90" />
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={() => openSettingsRoute("/knowledge-bases")}
              className="group/cap flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-border/70 bg-background/90 px-2.5 py-2 text-xs text-foreground transition-colors hover:border-border hover:bg-background"
            >
              <span className="inline-flex min-w-0 items-center gap-1.5">
                <BookOpen className="size-3.5 shrink-0 text-primary" />
                <span className="truncate">
                  {t("nav.knowledgeBases", "知识库")}
                </span>
              </span>
              <span className="inline-flex shrink-0 items-center gap-0.5 font-mono text-[11px] text-muted-foreground tabular-nums">
                {agent.knowledge_base_ids?.length ?? 0}
                <ChevronRight className="size-3 opacity-45 transition-transform group-hover/cap:translate-x-0.5 group-hover/cap:opacity-90" />
              </span>
            </button>
            <button
              type="button"
              onClick={() => openSettingsRoute("/connectors")}
              className="group/cap flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-border/70 bg-background/90 px-2.5 py-2 text-xs text-foreground transition-colors hover:border-border hover:bg-background"
            >
              <span className="inline-flex min-w-0 items-center gap-1.5">
                <Plug className="size-3.5 shrink-0 text-primary" />
                <span className="truncate">
                  {t("nav.connectors", "连接器")}
                </span>
              </span>
              <span className="inline-flex shrink-0 items-center gap-0.5 font-mono text-[11px] text-muted-foreground tabular-nums">
                {agent.mcp_servers?.length ?? 0}
                <ChevronRight className="size-3 opacity-45 transition-transform group-hover/cap:translate-x-0.5 group-hover/cap:opacity-90" />
              </span>
            </button>
          </div>
        </section>

        {/* Team Roster */}
        {isTeam && enrichedTeamMembers.length > 0 && (
          <section className="border-t border-border/60 pt-3.5">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[11px] font-medium tracking-wide text-muted-foreground">
                {t("botsTheme.inspector.teamMembers", "团队成员")}
              </span>
              <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                {enrichedTeamMembers.length}
              </span>
            </div>
            <div className="-mx-1.5 flex flex-col gap-0.5">
              {enrichedTeamMembers.map((member) => {
                const memberAgent = agents.find(
                  (a) => a.agent_id === member.agent_id,
                );
                const shareSource =
                  memberAgent ??
                  (member.user_id != null && viewerId != null
                    ? {
                        is_shared: member.is_shared,
                        is_owner: Number(member.user_id) === Number(viewerId),
                        user_id: member.user_id,
                      }
                    : null);
                const memberState = member.state || "unknown";
                return (
                  <div
                    key={member.agent_id}
                    className="flex items-center gap-2 rounded-lg px-1.5 py-1.5 text-xs transition-colors hover:bg-accent/60"
                  >
                    <SharedAvatarMark {...incomingShareProps(shareSource)}>
                      <ManagedAvatarMark runner={member.managed_runner}>
                        <ExpertIcon
                          iconName={member.icon_name || undefined}
                          iconUrl={member.icon_url || undefined}
                          size={22}
                        />
                      </ManagedAvatarMark>
                    </SharedAvatarMark>
                    <span className="min-w-0 flex-1 truncate font-medium text-foreground">
                      {member.name}
                    </span>
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 text-[11px]",
                        memberState === "running"
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-muted-foreground",
                      )}
                    >
                      <span
                        className={cn(
                          "size-1.5 rounded-full",
                          memberState === "running"
                            ? "bg-emerald-500"
                            : "bg-muted-foreground/45",
                        )}
                      />
                      {t(`common.agentState.${memberState}`, {
                        defaultValue: memberState,
                      })}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Config Files (SOUL.md, AGENTS.md, USER.md, ...) */}
        <section className="border-t border-border/60 pt-3.5">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[11px] font-medium tracking-wide text-muted-foreground">
              {t("botsTheme.inspector.configFiles", "配置文件")}
            </span>
            <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
              {configFiles.length}
            </span>
          </div>
          {filesLoading ? (
            <div className="py-3 text-center text-xs text-muted-foreground">
              {t("common.loading", "加载中…")}
            </div>
          ) : configFiles.length === 0 ? (
            <div className="py-2 text-xs text-muted-foreground">
              {configFilesError
                ? t("botsTheme.inspector.configFilesError", "配置文件加载失败")
                : isReady
                ? t("botsTheme.inspector.noConfigFiles", "暂无配置文件")
                : t(
                    "workspace.requiresRunning",
                    "专家运行中才可查看工作区文件",
                  )}
            </div>
          ) : (
            <ul className="-mx-1.5 m-0 flex list-none flex-col gap-0.5 p-0">
              {configFiles.map((filePath) => {
                const relPath = normalizeWorkspaceMentionPath(filePath);
                const meta = metaForFile(relPath, t);
                return (
                  <li
                    key={filePath}
                    onContextMenu={(e) =>
                      configMenu.openAt(e, { path: filePath, relPath })
                    }
                    className="group/cfg flex items-center gap-1.5 rounded-lg px-1.5 py-1.5 text-xs transition-colors hover:bg-accent/65"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        composer?.openFilePreview(filePath, agent.agent_id)
                      }
                      className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 border-0 bg-transparent p-0 text-left text-foreground"
                      title={relPath}
                    >
                      <FileText className="size-3.5 shrink-0 text-muted-foreground" />
                      <span className="min-w-0 flex-1 truncate font-mono text-[12px]">
                        {relPath}
                      </span>
                      {meta.label ? (
                        <span className="shrink-0 text-[11px] text-muted-foreground">
                          {meta.label}
                        </span>
                      ) : null}
                    </button>
                    {composer && relPath && (
                      <Tooltip>
                        <TooltipTrigger
                          render={
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                composer.addFiles([relPath]);
                              }}
                              className="inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent p-0 text-muted-foreground opacity-0 transition-opacity group-hover/cfg:opacity-100 hover:bg-background hover:text-primary focus-visible:opacity-100"
                              aria-label={t(
                                "botsTheme.selection.addToComposer",
                                "添加到输入框",
                              )}
                            >
                              <Plus className="size-3.5" />
                            </button>
                          }
                        />
                        <TooltipContent side="top">
                          {t("botsTheme.contextMenu.addToComposer", {
                            path: relPath,
                            defaultValue: "添加到输入框 (@{{path}})",
                          })}
                        </TooltipContent>
                      </Tooltip>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* Pinned bottom action bar matching CapabilitiesQuickPanels */}
      <div className="shrink-0 border-t border-border/60 px-3.5 py-2.5 pb-[max(10px,env(safe-area-inset-bottom,0px))]">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-8 w-full justify-between bg-background px-3 text-xs text-foreground"
          onClick={() => openSettingsRoute("/personalization/skills")}
        >
          <span>
            {t("botsTheme.inspector.openFullConfig", "打开完整个性化配置")}
          </span>
          <ExternalLink className="size-3.5" />
        </Button>
      </div>

      <FileContextMenu
        open={configMenu.open}
        x={configMenu.x}
        y={configMenu.y}
        items={configMenuItems}
        onClose={configMenu.close}
      />
    </div>
  );
}
