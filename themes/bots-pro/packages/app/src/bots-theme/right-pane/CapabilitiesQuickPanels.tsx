import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Badge, Button, Input, Switch, cn } from "@octop/ui";
import { message } from "@/utils/message";
import {
  Copy,
  ExternalLink,
  Puzzle,
  Radio,
  Search,
  Sparkles,
  Wrench,
} from "lucide-react";
import { request } from "../../api/request";
import { pluginsApi, type AgentPlugin } from "../../api/modules/plugins";
import type { ChannelRow } from "../../pages/Agent/Channels/useChannels";
import { useCurrentUser } from "../../hooks/useCurrentUser";
import { userCan } from "../../utils/permissions";
import {
  useBotsChatStage,
  useBotsWorkspace,
} from "../shell/BotsWorkspaceContext";
import {
  FileContextMenu,
  useComposerBridgeOptional,
  useContextMenuState,
  type FileContextMenuItem,
} from "../composer-bus";

interface SkillRecord {
  slug: string;
  name?: string;
  description?: string;
  enabled?: boolean;
  kind?: "builtin" | "workspace" | string;
  emoji?: string;
}

function PluginsQuickPanel({ agentId }: { agentId: string | null }) {
  const { t } = useTranslation();
  const user = useCurrentUser();
  const { openSettingsRoute } = useBotsWorkspace();
  const chatStage = useBotsChatStage();
  const [plugins, setPlugins] = useState<AgentPlugin[]>([]);
  const [loading, setLoading] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const agent = chatStage?.activeAgent ?? null;
  const canToggle = Boolean(agent && (agent.is_owner ?? true) && !agent.bridge);
  const canAdminPlugins = userCan(user, "plugins");

  const load = useCallback(async () => {
    if (!agentId) {
      setPlugins([]);
      return;
    }
    setLoading(true);
    try {
      const res = await pluginsApi.listAgentPlugins(agentId);
      const list = Array.isArray(res?.plugins)
        ? res.plugins
        : Array.isArray(res)
        ? (res as unknown as AgentPlugin[])
        : [];
      setPlugins(list);
    } catch {
      setPlugins([]);
    } finally {
      setLoading(false);
    }
  }, [agentId]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleToggle = async (plugin: AgentPlugin, nextEnabled: boolean) => {
    if (!agentId || !canToggle || togglingId) return;
    setTogglingId(plugin.id);
    try {
      const res = await pluginsApi.patchAgentPlugins(agentId, {
        [plugin.id]: { enabled: nextEnabled },
      });
      if (Array.isArray(res?.plugins)) {
        setPlugins(res.plugins);
      } else {
        setPlugins((prev) =>
          prev.map((p) =>
            p.id === plugin.id
              ? {
                  ...p,
                  agent_enabled: nextEnabled,
                  enabled: p.global_enabled && nextEnabled,
                }
              : p,
          ),
        );
      }
      message.success(
        nextEnabled
          ? t("botsTheme.capabilities.pluginEnabled", "已启用插件")
          : t("botsTheme.capabilities.pluginDisabled", "已停用插件"),
      );
    } catch (err: unknown) {
      message.error(
        (err instanceof Error ? err.message : String(err)) ||
          t("common.operationFailed", "操作失败"),
      );
    } finally {
      setTogglingId(null);
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex-1 overflow-y-auto px-3.5 py-3">
        {loading ? (
          <div className="py-8 text-center text-xs text-muted-foreground">
            {t("common.loading", "加载中…")}
          </div>
        ) : plugins.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-10 text-center text-xs text-muted-foreground">
            <Puzzle className="size-7 opacity-35" />
            <span>
              {t("botsTheme.inspector.emptyCapability", "暂无已配置项")}
            </span>
          </div>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
            {plugins.map((plugin) => {
              const toolCount = plugin.tools?.length ?? 0;
              const disabledGlobal = !plugin.global_enabled;
              return (
                <li
                  key={plugin.id}
                  className="flex items-start justify-between gap-2.5 rounded-lg border border-border/70 bg-background/90 px-3 py-2.5 text-xs transition-colors hover:border-border hover:bg-background"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5 font-medium text-foreground">
                      <span className="truncate">
                        {plugin.name || plugin.id}
                      </span>
                      {plugin.version && (
                        <span className="font-mono text-[10px] text-muted-foreground">
                          v{plugin.version}
                        </span>
                      )}
                      {toolCount > 0 && (
                        <Badge
                          variant="secondary"
                          className="h-4 gap-0.5 px-1.5 py-0 text-[10px] font-normal tabular-nums"
                        >
                          <Wrench className="size-2.5" />
                          {t("botsTheme.capabilities.toolCount", {
                            count: toolCount,
                            defaultValue: "{{count}} 工具",
                          })}
                        </Badge>
                      )}
                      {disabledGlobal && (
                        <Badge
                          variant="outline"
                          className="h-4 px-1.5 py-0 text-[10px] font-normal text-muted-foreground"
                        >
                          {t(
                            "botsTheme.capabilities.globallyDisabled",
                            "全局已禁用",
                          )}
                        </Badge>
                      )}
                    </div>
                    {plugin.description ? (
                      <p className="mt-1 mb-0 line-clamp-2 text-[11px] leading-relaxed text-muted-foreground">
                        {plugin.description}
                      </p>
                    ) : null}
                  </div>
                  {canToggle ? (
                    <Switch
                      checked={plugin.agent_enabled}
                      disabled={disabledGlobal || togglingId === plugin.id}
                      onCheckedChange={(checked) =>
                        void handleToggle(plugin, checked)
                      }
                      aria-label={plugin.name || plugin.id}
                    />
                  ) : (
                    <span
                      className={cn(
                        "mt-1 size-2 shrink-0 rounded-full",
                        plugin.enabled
                          ? "bg-emerald-500"
                          : "bg-muted-foreground/35",
                      )}
                    />
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
      <div className="flex shrink-0 flex-col gap-1.5 border-t border-border/60 px-3.5 py-2.5 pb-[max(10px,env(safe-area-inset-bottom,0px))]">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-8 w-full justify-between bg-background text-xs"
          onClick={() => openSettingsRoute("/personalization/plugins")}
        >
          <span>
            {t("botsTheme.capabilities.manageBotPlugins", "管理专家插件")}
          </span>
          <ExternalLink className="size-3.5" />
        </Button>
        {canAdminPlugins && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 w-full justify-between text-xs text-muted-foreground hover:text-foreground"
            onClick={() => openSettingsRoute("/admin/plugins")}
          >
            <span>
              {t(
                "botsTheme.capabilities.manageGlobalPlugins",
                "全局插件与市场",
              )}
            </span>
            <ExternalLink className="size-3" />
          </Button>
        )}
      </div>
    </div>
  );
}

function SkillsQuickPanel({ agentId }: { agentId: string | null }) {
  const { t } = useTranslation();
  const { openSettingsRoute } = useBotsWorkspace();
  const composer = useComposerBridgeOptional();
  const [skills, setSkills] = useState<SkillRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState("");
  const [scope, setScope] = useState<"all" | "workspace" | "builtin">("all");
  const menu = useContextMenuState<SkillRecord>();

  useEffect(() => {
    if (!agentId) {
      setSkills([]);
      return;
    }
    let alive = true;
    setLoading(true);
    void request<SkillRecord[]>(`/agents/${agentId}/skills`)
      .then((res) => {
        if (!alive) return;
        setSkills(Array.isArray(res) ? res : []);
      })
      .catch(() => {
        if (alive) setSkills([]);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [agentId]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return skills.filter((s) => {
      if (s.enabled === false) return false;
      if (scope === "builtin" && s.kind !== "builtin") return false;
      if (scope === "workspace" && s.kind === "builtin") return false;
      if (!q) return true;
      return (
        s.slug.toLowerCase().includes(q) ||
        (s.name ?? "").toLowerCase().includes(q) ||
        (s.description ?? "").toLowerCase().includes(q)
      );
    });
  }, [query, scope, skills]);

  const menuItems = useMemo<FileContextMenuItem[]>(() => {
    const target = menu.target;
    if (!target) return [];
    const out: FileContextMenuItem[] = [];
    if (composer) {
      out.push({
        key: "insert",
        label: t("botsTheme.capabilities.insertSkillSlash", {
          slug: target.slug,
          defaultValue: "插入 /{{slug}} 到输入框",
        }),
        icon: <Sparkles className="size-3.5" />,
        onSelect: () => composer.addSkill(target.slug),
      });
    }
    out.push({
      key: "copy",
      label: t("botsTheme.capabilities.copySkillSlash", {
        slug: target.slug,
        defaultValue: "复制 /{{slug}}",
      }),
      icon: <Copy className="size-3.5" />,
      onSelect: () => {
        void navigator.clipboard?.writeText(`/${target.slug}`).then(
          () => message.success(t("common.copied", "已复制")),
          () => undefined,
        );
      },
    });
    return out;
  }, [composer, menu.target, t]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="shrink-0 space-y-2 border-b border-border/60 px-3.5 py-3">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="h-8 bg-background/90 pl-8 text-xs"
            placeholder={t(
              "botsTheme.capabilities.searchSkills",
              "搜索技能名称或 /slug…",
            )}
          />
        </div>
        <div className="flex h-7 items-center gap-0.5 rounded-lg bg-muted/65 p-0.5">
          {(
            [
              {
                key: "all" as const,
                label: t("botsTheme.sidebar.filterAll", "全部"),
              },
              {
                key: "workspace" as const,
                label: t("botsTheme.capabilities.workspaceSkills", "工作区"),
              },
              {
                key: "builtin" as const,
                label: t("botsTheme.capabilities.builtinSkills", "内置"),
              },
            ] as const
          ).map((chip) => {
            const active = scope === chip.key;
            return (
              <button
                key={chip.key}
                type="button"
                onClick={() => setScope(chip.key)}
                className={cn(
                  "inline-flex h-6 min-w-0 flex-1 cursor-pointer items-center justify-center rounded-md border-0 px-2 text-xs font-medium transition-all",
                  active
                    ? "bg-background text-foreground shadow-[0_1px_2px_rgba(0,0,0,0.06)] dark:shadow-[0_1px_2px_rgba(0,0,0,0.32)]"
                    : "bg-transparent text-muted-foreground hover:text-foreground",
                )}
              >
                {chip.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-3.5 py-3">
        {loading ? (
          <div className="py-8 text-center text-xs text-muted-foreground">
            {t("common.loading", "加载中…")}
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-10 text-center text-xs text-muted-foreground">
            <Sparkles className="size-7 opacity-35" />
            <span>
              {query.trim()
                ? t("botsTheme.capabilities.noMatchingSkills", "没有匹配的技能")
                : t("botsTheme.inspector.emptyCapability", "暂无已配置项")}
            </span>
          </div>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
            {filtered.map((skill) => (
              <li
                key={skill.slug}
                onContextMenu={(e) => menu.openAt(e, skill)}
                className="group/skill flex items-start justify-between gap-2 rounded-lg border border-border/70 bg-background/90 px-3 py-2 text-xs transition-colors hover:border-primary/35 hover:bg-background"
              >
                <button
                  type="button"
                  onClick={() => composer?.addSkill(skill.slug)}
                  className="min-w-0 flex-1 cursor-pointer border-0 bg-transparent p-0 text-left"
                >
                  <div className="flex items-center gap-1.5 font-medium text-foreground">
                    {skill.emoji && (
                      <span className="shrink-0 text-sm leading-none">
                        {skill.emoji}
                      </span>
                    )}
                    <span className="truncate">{skill.name || skill.slug}</span>
                    {skill.kind === "builtin" && (
                      <Badge
                        variant="secondary"
                        className="h-4 px-1 py-0 text-[9.5px] font-normal"
                      >
                        {t("botsTheme.capabilities.builtinSkills", "内置")}
                      </Badge>
                    )}
                  </div>
                  {skill.description ? (
                    <p className="mt-0.5 mb-0 line-clamp-2 text-[11px] text-muted-foreground">
                      {skill.description}
                    </p>
                  ) : null}
                </button>
                <span className="shrink-0 rounded-md bg-primary/10 px-1.5 py-0.5 font-mono text-[11px] font-medium text-primary transition-colors group-hover/skill:bg-primary group-hover/skill:text-primary-foreground">
                  /{skill.slug}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="shrink-0 border-t border-border/60 px-3.5 py-2.5 pb-[max(10px,env(safe-area-inset-bottom,0px))]">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-8 w-full justify-between bg-background text-xs"
          onClick={() => openSettingsRoute("/personalization/skills")}
        >
          <span>
            {t("botsTheme.inspector.manageInSettings", "在设置中心管理")}
          </span>
          <ExternalLink className="size-3.5" />
        </Button>
      </div>

      <FileContextMenu
        open={menu.open}
        x={menu.x}
        y={menu.y}
        items={menuItems}
        onClose={menu.close}
      />
    </div>
  );
}

function ChannelsQuickPanel({ agentId }: { agentId: string | null }) {
  const { t } = useTranslation();
  const { openSettingsRoute } = useBotsWorkspace();
  const [channels, setChannels] = useState<ChannelRow[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!agentId) {
      setChannels([]);
      return;
    }
    let alive = true;
    setLoading(true);
    void request<ChannelRow[]>(`/agents/${agentId}/channels`)
      .then((res) => {
        if (alive) setChannels(Array.isArray(res) ? res : []);
      })
      .catch(() => {
        if (alive) setChannels([]);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [agentId]);

  const onlineCount = channels.filter(
    (c) => c.enabled && c.runtime?.connected,
  ).length;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {channels.length > 0 && (
        <div className="flex shrink-0 items-center justify-between border-b border-border/60 px-3.5 py-2 text-[11px] text-muted-foreground">
          <span>
            {t("botsTheme.capabilities.boundChannels", {
              count: channels.length,
              defaultValue: "已绑定 {{count}} 个通道",
            })}
          </span>
          <span className="inline-flex items-center gap-1 font-medium text-emerald-600 tabular-nums dark:text-emerald-400">
            <span className="size-1.5 rounded-full bg-emerald-500" />
            {t("botsTheme.capabilities.onlineChannels", {
              count: onlineCount,
              defaultValue: "{{count}} 在线",
            })}
          </span>
        </div>
      )}

      <div className="flex-1 overflow-y-auto px-3.5 py-3">
        {loading ? (
          <div className="py-8 text-center text-xs text-muted-foreground">
            {t("common.loading", "加载中…")}
          </div>
        ) : channels.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-10 text-center text-xs text-muted-foreground">
            <Radio className="size-7 opacity-35" />
            <span>
              {t("botsTheme.inspector.emptyCapability", "暂无已配置项")}
            </span>
          </div>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
            {channels.map((ch) => {
              const online = ch.enabled && Boolean(ch.runtime?.connected);
              const hasErr = Boolean(ch.runtime?.error);
              return (
                <li
                  key={ch.id}
                  className="flex items-start justify-between gap-2 rounded-lg border border-border/70 bg-background/90 px-3 py-2.5 text-xs transition-colors hover:border-border hover:bg-background"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 font-medium text-foreground">
                      <span className="truncate">{ch.name || ch.kind}</span>
                      <Badge
                        variant="secondary"
                        className="h-4 px-1.5 py-0 font-mono text-[10px] font-normal uppercase"
                      >
                        {ch.kind}
                      </Badge>
                    </div>
                    {hasErr ? (
                      <p className="mt-1 mb-0 line-clamp-2 text-[11px] text-destructive">
                        {ch.runtime?.error}
                      </p>
                    ) : null}
                  </div>
                  <span
                    className={cn(
                      "inline-flex shrink-0 items-center gap-1 rounded-full px-1.5 py-0.5 text-[10.5px] font-medium",
                      online
                        ? "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400"
                        : ch.enabled
                        ? "bg-amber-500/12 text-amber-600 dark:text-amber-400"
                        : "bg-muted text-muted-foreground",
                    )}
                  >
                    <span
                      className={cn(
                        "size-1.5 rounded-full",
                        online
                          ? "bg-emerald-500"
                          : ch.enabled
                          ? "bg-amber-500"
                          : "bg-muted-foreground/45",
                      )}
                    />
                    {online
                      ? t("botsTheme.capabilities.channelOnline", "在线")
                      : ch.enabled
                      ? t("botsTheme.capabilities.channelOffline", "离线")
                      : t("botsTheme.capabilities.channelDisabled", "已停用")}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="shrink-0 border-t border-border/60 px-3.5 py-2.5 pb-[max(10px,env(safe-area-inset-bottom,0px))]">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-8 w-full justify-between bg-background text-xs"
          onClick={() => openSettingsRoute("/personalization/channels")}
        >
          <span>
            {t("botsTheme.inspector.manageInSettings", "在设置中心管理")}
          </span>
          <ExternalLink className="size-3.5" />
        </Button>
      </div>
    </div>
  );
}

export default function CapabilitiesQuickPanels({
  kind,
}: {
  kind: "plugins" | "skills" | "channels";
}) {
  const chatStage = useBotsChatStage();
  const agentId = chatStage?.resolvedAgentId ?? null;

  if (kind === "plugins") return <PluginsQuickPanel agentId={agentId} />;
  if (kind === "skills") return <SkillsQuickPanel agentId={agentId} />;
  return <ChannelsQuickPanel agentId={agentId} />;
}
