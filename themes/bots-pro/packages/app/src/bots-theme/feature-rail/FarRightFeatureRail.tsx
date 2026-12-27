import { useMemo, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Tooltip, TooltipContent, TooltipTrigger, cn } from "@octop/ui";
import {
  Users as UsersIcon,
  Activity,
  Blocks,
  Bot,
  ClipboardList,
  Compass,
  Cpu,
  FolderTree,
  Gauge,
  GitBranch,
  Globe,
  Kanban,
  Layers,
  LayoutGrid,
  ListTodo,
  Monitor,
  Package,
  PanelRightClose,
  PanelRightOpen,
  Puzzle,
  Radar,
  Radio,
  Rocket,
  Sparkles,
  Terminal,
} from "lucide-react";
import {
  useBotsChatStage,
  useBotsWorkspace,
  type InspectorPanelId,
} from "../shell/BotsWorkspaceContext";

export function resolveLocalizedLabel(
  fallback: string,
  labels?: Record<string, string>,
  locale?: string,
): string {
  if (!labels) return fallback;
  const normalized = (locale ?? "").trim();
  if (normalized) {
    if (labels[normalized]) return labels[normalized];
    const lower = normalized.toLowerCase();
    const base = lower.split(/[-_]/)[0];
    for (const [k, v] of Object.entries(labels)) {
      if (!v) continue;
      const kl = k.toLowerCase();
      if (kl === lower || kl === base || kl.split(/[-_]/)[0] === base) {
        return v;
      }
    }
  }
  return fallback;
}

export function renderDynamicAppIcon(name?: string): ReactNode {
  const raw = (name ?? "").trim();
  const props = { size: 16, strokeWidth: 1.75 };
  switch (raw.toLowerCase()) {
    case "kanban":
      return <Kanban {...props} />;
    case "layout-grid":
    case "grid":
      return <LayoutGrid {...props} />;
    case "compass":
      return <Compass {...props} />;
    case "rocket":
      return <Rocket {...props} />;
    case "terminal":
      return <Terminal {...props} />;
    case "bot":
      return <Bot {...props} />;
    case "activity":
      return <Activity {...props} />;
    case "puzzle":
      return <Puzzle {...props} />;
    case "sparkles":
      return <Sparkles {...props} />;
    case "layers":
      return <Layers {...props} />;
    case "gauge":
      return <Gauge {...props} />;
    case "globe":
      return <Globe {...props} />;
    case "clipboard-list":
      return <ClipboardList {...props} />;
    case "monitor":
      return <Monitor {...props} />;
    case "radar":
      return <Radar {...props} />;
    case "cpu":
      return <Cpu {...props} />;
    case "users":
      return <UsersIcon {...props} />;
    case "blocks":
    case "":
      return <Blocks {...props} />;
    default:
      if (/[^\u0020-\u007e]/.test(raw) && [...raw].length <= 4) {
        return (
          <span
            aria-hidden
            className="inline-flex size-[16px] items-center justify-center text-[12px] leading-none"
          >
            {raw}
          </span>
        );
      }
      return <Blocks {...props} />;
  }
}

interface RailActionItem {
  id: InspectorPanelId;
  label: string;
  icon: ReactNode;
  disabled?: boolean;
  disabledHint?: string;
  badge?: string | number | null;
  dot?: "green" | "amber" | "pulse" | null;
}

function RailIconButton({
  active,
  disabled,
  label,
  icon,
  badge,
  dot,
  onClick,
}: {
  active: boolean;
  disabled?: boolean;
  label: string;
  icon: ReactNode;
  badge?: string | number | null;
  dot?: "green" | "amber" | "pulse" | null;
  onClick: () => void;
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <button
            type="button"
            disabled={disabled}
            onClick={onClick}
            aria-label={label}
            aria-pressed={active}
            className={cn(
              "group relative flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-transparent bg-transparent text-muted-foreground transition-all duration-150",
              "hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring",
              active &&
                "border-border/75 bg-background text-primary shadow-[0_1px_2px_rgba(0,0,0,0.06)] dark:shadow-[0_1px_2px_rgba(0,0,0,0.35)]",
              disabled &&
                "cursor-not-allowed opacity-35 hover:bg-transparent hover:text-muted-foreground",
            )}
          >
            {icon}
            {badge != null && badge !== "" && badge !== 0 ? (
              <span className="pointer-events-none absolute -top-0.5 -right-0.5 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-primary px-1 text-[9.5px] leading-none font-semibold text-primary-foreground tabular-nums ring-2 ring-[var(--bots-feature-surface,var(--background))]">
                {badge}
              </span>
            ) : null}
            {dot ? (
              <span
                aria-hidden
                className={cn(
                  "pointer-events-none absolute top-1.5 right-1.5 size-1.5 rounded-full ring-2 ring-[var(--bots-feature-surface,var(--background))]",
                  dot === "green" && "bg-emerald-500",
                  dot === "amber" && "animate-pulse bg-amber-500",
                  dot === "pulse" && "animate-pulse bg-primary",
                )}
              />
            ) : null}
          </button>
        }
      />
      <TooltipContent side="left">{label}</TooltipContent>
    </Tooltip>
  );
}

export default function FarRightFeatureRail() {
  const { t } = useTranslation();
  const {
    inspectorOpen,
    setInspectorOpen,
    activeInspectorPanel,
    toggleInspectorPanel,
  } = useBotsWorkspace();
  const chatStage = useBotsChatStage();

  const sharedExpertViewer = chatStage?.sharedExpertViewer ?? false;
  const agentChatReady = chatStage?.agentChatReady ?? false;
  const canTerminal = chatStage?.canTerminal ?? false;
  const trajectoryEnabled = chatStage?.trajectoryEnabled ?? false;
  const activeThreadId = chatStage?.activeThreadId ?? null;
  const artifactCount = chatStage?.artifactCount ?? 0;
  const todoItems = chatStage?.todoItems ?? [];
  const todoDone = todoItems.filter(
    (item) => item.status === "completed",
  ).length;
  const todoTotal = todoItems.length;
  const todoRemaining = Math.max(0, todoTotal - todoDone);
  const todoLive = chatStage?.todoLive ?? false;

  const panelToggleLabel = inspectorOpen
    ? t("chat.closeSidePanel", "收起右侧面板")
    : t("chat.openSidePanel", "展开右侧面板");

  const contextGroup = useMemo<RailActionItem[]>(() => {
    const items: RailActionItem[] = [
      {
        id: "info",
        label: t("botsTheme.rail.info", "专家信息"),
        icon: <Bot size={16} strokeWidth={1.75} />,
        dot: agentChatReady ? "green" : null,
      },
    ];
    if (!sharedExpertViewer) {
      items.push({
        id: "artifacts",
        label: t("botsTheme.rail.artifacts", "产物"),
        icon: <Package size={16} strokeWidth={1.75} />,
        badge: artifactCount > 99 ? "99+" : artifactCount || null,
      });
    }
    items.push({
      id: "todos",
      label:
        todoTotal > 0
          ? `${t(
              "botsTheme.rail.todos",
              "待办清单",
            )} (${todoDone}/${todoTotal})`
          : t("botsTheme.rail.todos", "待办清单"),
      icon: <ListTodo size={16} strokeWidth={1.75} />,
      badge:
        todoTotal > 0
          ? todoRemaining > 0
            ? todoRemaining > 99
              ? "99+"
              : todoRemaining
            : null
          : null,
      dot: todoLive
        ? "pulse"
        : todoTotal > 0 && todoRemaining === 0
        ? "green"
        : null,
    });
    if (!sharedExpertViewer) {
      items.push({
        id: "workspace",
        label: agentChatReady
          ? t("botsTheme.rail.workspace", "工作区")
          : t("workspace.requiresRunning", "专家运行中才可打开工作区"),
        icon: <FolderTree size={16} strokeWidth={1.75} />,
        disabled: !agentChatReady,
      });
    }
    return items;
  }, [
    agentChatReady,
    artifactCount,
    sharedExpertViewer,
    t,
    todoDone,
    todoLive,
    todoRemaining,
    todoTotal,
  ]);

  const capabilityGroup = useMemo<RailActionItem[]>(
    () => [
      {
        id: "plugins",
        label: t("botsTheme.rail.plugins", "插件"),
        icon: <Puzzle size={16} strokeWidth={1.75} />,
      },
      {
        id: "skills",
        label: t("botsTheme.rail.skills", "技能"),
        icon: <Sparkles size={16} strokeWidth={1.75} />,
      },
      {
        id: "channels",
        label: t("botsTheme.rail.channels", "通道"),
        icon: <Radio size={16} strokeWidth={1.75} />,
      },
    ],
    [t],
  );

  const toolsGroup = useMemo<RailActionItem[]>(() => {
    const items: RailActionItem[] = [];
    if (!sharedExpertViewer) {
      items.push({
        id: "git",
        label: t("botsTheme.rail.git", "Git 变更"),
        icon: <GitBranch size={16} strokeWidth={1.75} />,
        disabled: !agentChatReady,
      });
    }
    if (canTerminal) {
      items.push({
        id: "terminal",
        label: t("botsTheme.rail.terminal", "终端"),
        icon: <Terminal size={16} strokeWidth={1.75} />,
      });
    }
    if (trajectoryEnabled) {
      items.push({
        id: "trajectory",
        label: !agentChatReady
          ? t("workspace.requiresRunning", "专家运行中才可查看")
          : !activeThreadId
          ? t("chat.trajectorySelectSession", "请选择会话查看运行轨迹")
          : t("botsTheme.rail.trajectory", "运行轨迹"),
        icon: <Activity size={16} strokeWidth={1.75} />,
        disabled: !agentChatReady,
      });
    }
    return items;
  }, [
    activeThreadId,
    agentChatReady,
    canTerminal,
    sharedExpertViewer,
    t,
    trajectoryEnabled,
  ]);

  return (
    <aside
      data-slot="bots-feature-rail"
      aria-label={t("botsTheme.rail.ariaLabel", "快捷功能栏")}
      className="flex h-full w-11 shrink-0 flex-col items-center border-l border-border/60 select-none"
    >
      {/* Top 44x44 datum anchor: dedicated inspector toggle aligned with the 44px header line */}
      <div className="flex h-[44px] w-full shrink-0 items-center justify-center border-b border-border/60">
        <Tooltip>
          <TooltipTrigger
            render={
              <button
                type="button"
                onClick={() => setInspectorOpen(!inspectorOpen)}
                aria-label={panelToggleLabel}
                aria-expanded={inspectorOpen}
                className={cn(
                  "inline-flex size-8 cursor-pointer items-center justify-center rounded-lg border-0 bg-transparent text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring",
                  inspectorOpen && "text-foreground",
                )}
              >
                {inspectorOpen ? (
                  <PanelRightClose size={16} strokeWidth={1.8} />
                ) : (
                  <PanelRightOpen size={16} strokeWidth={1.8} />
                )}
              </button>
            }
          />
          <TooltipContent side="left">{panelToggleLabel}</TooltipContent>
        </Tooltip>
      </div>

      {/* Grouped panel shortcuts */}
      <div className="flex min-h-0 flex-1 flex-col items-center gap-1 overflow-y-auto py-2.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div className="flex flex-col items-center gap-1">
          {contextGroup.map((item) => (
            <RailIconButton
              key={item.id}
              active={inspectorOpen && activeInspectorPanel === item.id}
              disabled={item.disabled}
              label={item.label}
              icon={item.icon}
              badge={item.badge}
              dot={item.dot}
              onClick={() => toggleInspectorPanel(item.id)}
            />
          ))}
        </div>

        <div className="my-1.5 h-px w-5 shrink-0 bg-border/70" aria-hidden />

        <div className="flex flex-col items-center gap-1">
          {capabilityGroup.map((item) => (
            <RailIconButton
              key={item.id}
              active={inspectorOpen && activeInspectorPanel === item.id}
              disabled={item.disabled}
              label={item.label}
              icon={item.icon}
              badge={item.badge}
              dot={item.dot}
              onClick={() => toggleInspectorPanel(item.id)}
            />
          ))}
        </div>

        {toolsGroup.length > 0 && (
          <>
            <div
              className="my-1.5 h-px w-5 shrink-0 bg-border/70"
              aria-hidden
            />
            <div className="flex flex-col items-center gap-1">
              {toolsGroup.map((item) => (
                <RailIconButton
                  key={item.id}
                  active={inspectorOpen && activeInspectorPanel === item.id}
                  disabled={item.disabled}
                  label={item.label}
                  icon={item.icon}
                  badge={item.badge}
                  dot={item.dot}
                  onClick={() => toggleInspectorPanel(item.id)}
                />
              ))}
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
