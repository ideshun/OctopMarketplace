import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import {
  Button,
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  cn,
} from "@octop/ui";
import {
  Activity,
  ArrowLeft,
  Bot,
  ChevronLeft,
  ChevronRight,
  FolderTree,
  GitBranch,
  Globe,
  ListTodo,
  Package,
  Puzzle,
  Radio,
  Sparkles,
  Terminal,
  X,
} from "lucide-react";
import {
  DOCK_BACKED_PANELS,
  useBotsWorkspace,
  type InspectorPanelId,
} from "../shell/BotsWorkspaceContext";
import ChatDockPanels from "../../pages/Chat/components/ChatDockPanels";
import { beginPointerDragSession } from "../../hooks/usePointerDragSession";
import ExpertInfoPanel from "./ExpertInfoPanel";
import TodosInspectorPanel from "./TodosInspectorPanel";
import CapabilitiesQuickPanels from "./CapabilitiesQuickPanels";

const PANEL_META: Record<
  InspectorPanelId,
  {
    icon: ReactNode;
    titleKey: string;
    defaultTitle: string;
  }
> = {
  info: {
    icon: <Bot size={15} strokeWidth={1.8} />,
    titleKey: "botsTheme.rail.info",
    defaultTitle: "专家信息",
  },
  artifacts: {
    icon: <Package size={15} strokeWidth={1.8} />,
    titleKey: "botsTheme.rail.artifacts",
    defaultTitle: "产物",
  },
  todos: {
    icon: <ListTodo size={15} strokeWidth={1.8} />,
    titleKey: "botsTheme.rail.todos",
    defaultTitle: "待办清单",
  },
  workspace: {
    icon: <FolderTree size={15} strokeWidth={1.8} />,
    titleKey: "botsTheme.rail.workspace",
    defaultTitle: "工作区",
  },
  plugins: {
    icon: <Puzzle size={15} strokeWidth={1.8} />,
    titleKey: "botsTheme.rail.plugins",
    defaultTitle: "插件",
  },
  skills: {
    icon: <Sparkles size={15} strokeWidth={1.8} />,
    titleKey: "botsTheme.rail.skills",
    defaultTitle: "技能",
  },
  channels: {
    icon: <Radio size={15} strokeWidth={1.8} />,
    titleKey: "botsTheme.rail.channels",
    defaultTitle: "通道",
  },
  git: {
    icon: <GitBranch size={15} strokeWidth={1.8} />,
    titleKey: "botsTheme.rail.git",
    defaultTitle: "Git 变更",
  },
  browser: {
    icon: <Globe size={15} strokeWidth={1.8} />,
    titleKey: "botsTheme.rail.browser",
    defaultTitle: "远程浏览器",
  },
  terminal: {
    icon: <Terminal size={15} strokeWidth={1.8} />,
    titleKey: "botsTheme.rail.terminal",
    defaultTitle: "终端",
  },
  trajectory: {
    icon: <Activity size={15} strokeWidth={1.8} />,
    titleKey: "botsTheme.rail.trajectory",
    defaultTitle: "运行轨迹",
  },
};

function CompactPanelTabStrip({
  tabs,
  activePanel,
  open,
  onSelect,
  onClose,
}: {
  tabs: Array<{ id: InspectorPanelId; disabled?: boolean }>;
  activePanel: InspectorPanelId;
  open: boolean;
  onSelect: (panel: InspectorPanelId) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const rafRef = useRef<number | null>(null);
  const syncScrollState = () => {
    if (rafRef.current !== null) return;
    rafRef.current = window.requestAnimationFrame(() => {
      rafRef.current = null;
      const el = scrollerRef.current;
      if (!el) return;
      setCanScrollLeft(el.scrollLeft > 2);
      setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 2);
    });
  };

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    syncScrollState();
    const ro = new ResizeObserver(syncScrollState);
    ro.observe(el);
    return () => ro.disconnect();
  }, [tabs.length, open]);

  useEffect(() => {
    if (!open) return;
    const el = scrollerRef.current;
    if (!el) return;
    const activeBtn = el.querySelector<HTMLElement>(
      `[data-panel-tab="${activePanel}"]`,
    );
    if (activeBtn) {
      activeBtn.scrollIntoView({
        behavior: "smooth",
        inline: "center",
        block: "nearest",
      });
    }
    const timer = window.setTimeout(syncScrollState, 180);
    return () => window.clearTimeout(timer);
  }, [activePanel, open]);

  const scrollByOffset = (delta: number) => {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollBy({ left: delta, behavior: "smooth" });
  };

  return (
    <div className="flex h-[44px] w-full min-w-0 shrink-0 items-center border-b border-border/60 bg-sidebar/70">
      <div className="relative flex h-full min-w-0 flex-1 items-center">
        {canScrollLeft && (
          <div className="absolute inset-y-0 left-0 z-10 flex items-center bg-gradient-to-r from-sidebar via-sidebar/95 to-transparent pr-4 pl-1.5">
            <button
              type="button"
              onClick={() => scrollByOffset(-160)}
              aria-label={t("common.previous", "向左滚动")}
              className="inline-flex size-6 cursor-pointer items-center justify-center rounded-md border border-border/70 bg-background/95 text-muted-foreground shadow-xs transition-colors hover:bg-accent hover:text-foreground"
            >
              <ChevronLeft className="size-3.5" />
            </button>
          </div>
        )}

        <div
          ref={scrollerRef}
          role="tablist"
          aria-label={t("botsTheme.rail.ariaLabel", "快捷功能栏")}
          onScroll={syncScrollState}
          onWheel={(e) => {
            const el = scrollerRef.current;
            if (!el || el.scrollWidth <= el.clientWidth) return;
            if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
              el.scrollLeft += e.deltaY;
            }
          }}
          className={cn(
            "flex h-full min-w-0 flex-1 touch-pan-x items-center gap-1 overflow-x-auto px-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
            canScrollLeft && "pl-8",
            canScrollRight && "pr-8",
          )}
        >
          {tabs.map((tab) => {
            const tabMeta = PANEL_META[tab.id];
            const active = activePanel === tab.id;
            const label = t(tabMeta.titleKey, tabMeta.defaultTitle);
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                data-panel-tab={tab.id}
                aria-selected={active}
                disabled={tab.disabled}
                onClick={() => onSelect(tab.id)}
                title={label}
                aria-label={label}
                className={cn(
                  "inline-flex h-7 shrink-0 cursor-pointer items-center gap-1.5 rounded-md border border-transparent px-2 text-xs font-medium transition-colors",
                  active
                    ? "border-border/70 bg-background text-foreground shadow-xs"
                    : "bg-transparent text-muted-foreground hover:bg-accent hover:text-foreground",
                  tab.disabled &&
                    "cursor-not-allowed opacity-35 hover:bg-transparent hover:text-muted-foreground",
                )}
              >
                <span className="inline-flex shrink-0 items-center">
                  {tabMeta.icon}
                </span>
                <span className="whitespace-nowrap">{label}</span>
              </button>
            );
          })}
        </div>

        {canScrollRight && (
          <div className="absolute inset-y-0 right-0 z-10 flex items-center bg-gradient-to-l from-sidebar via-sidebar/95 to-transparent pr-1.5 pl-4">
            <button
              type="button"
              onClick={() => scrollByOffset(160)}
              aria-label={t("common.next", "向右滚动")}
              className="inline-flex size-6 cursor-pointer items-center justify-center rounded-md border border-border/70 bg-background/95 text-muted-foreground shadow-xs transition-colors hover:bg-accent hover:text-foreground"
            >
              <ChevronRight className="size-3.5" />
            </button>
          </div>
        )}
      </div>

      <div className="flex h-full shrink-0 items-center border-l border-border/60 px-1.5">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-7 text-muted-foreground hover:text-foreground"
          onClick={onClose}
          title={t("common.close", "关闭")}
          aria-label={t("common.close", "关闭")}
        >
          <X className="size-4" />
        </Button>
      </div>
    </div>
  );
}

/**
 * Col 3 Inspector Host.
 *
 * Mounts keep-alive `ChatDockPanels` for dock-backed panels (`artifacts`,
 * `workspace`, `git`, `browser`, `terminal`, `trajectory`, and `file:<path>`)
 * so PTY/browser WebSockets stay alive across panel switches, alongside
 * rich native panels (`ExpertInfoPanel`, `TodosInspectorPanel`,
 * `CapabilitiesQuickPanels`).
 */
export default function BotsInspectorSlot() {
  const { t } = useTranslation();
  const {
    isCompactDesktop,
    sidebarCollapsed,
    sidebarWidth,
    inspectorOpen,
    setInspectorOpen,
    openInspectorPanel,
    activeInspectorPanel,
    inspectorWidth,
    setInspectorWidth,
    chatStage,
  } = useBotsWorkspace();

  const meta = PANEL_META[activeInspectorPanel];
  const isDockPanel = DOCK_BACKED_PANELS.has(activeInspectorPanel);
  const dockProps = chatStage?.dockProps ?? null;
  const hasKeepAliveDock = Boolean(dockProps && dockProps.openTabs.length > 0);
  const showDockNow = inspectorOpen && isDockPanel && hasKeepAliveDock;

  const handleResizeStart = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const shellEl = e.currentTarget.closest<HTMLElement>(
      '[data-slot="bots-app-shell"]',
    );
    const startX = e.clientX;
    const startWidth = inspectorWidth;
    const viewportMax = !isCompactDesktop
      ? Math.max(
          300,
          window.innerWidth - 480 - 40 - (!sidebarCollapsed ? sidebarWidth : 0),
        )
      : 520;
    const maxAllowed = Math.min(520, viewportMax);
    let latestWidth = startWidth;
    let rafId = 0;

    if (shellEl) shellEl.dataset.resizing = "true";

    beginPointerDragSession({
      pointerId: e.pointerId,
      target: e.currentTarget,
      cursor: "col-resize",
      onMove: (clientX) => {
        const delta = startX - clientX;
        latestWidth = Math.min(
          maxAllowed,
          Math.max(300, Math.round(startWidth + delta)),
        );
        if (!rafId && shellEl) {
          rafId = window.requestAnimationFrame(() => {
            rafId = 0;
            shellEl.style.setProperty("--bots-inspector-w", `${latestWidth}px`);
          });
        }
      },
      onEnd: () => {
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
        if (shellEl) {
          delete shellEl.dataset.resizing;
          shellEl.style.setProperty("--bots-inspector-w", `${latestWidth}px`);
        }
        setInspectorWidth(latestWidth, true);
      },
    });
  };

  const sharedExpertViewer = chatStage?.sharedExpertViewer ?? false;
  const agentChatReady = chatStage?.agentChatReady ?? false;
  const canTerminal = chatStage?.canTerminal ?? false;
  const trajectoryEnabled = chatStage?.trajectoryEnabled ?? false;
  const activeThreadId = chatStage?.activeThreadId ?? null;

  const compactPanelTabs: Array<{
    id: InspectorPanelId;
    disabled?: boolean;
  }> = [
    { id: "info" },
    ...(!sharedExpertViewer ? [{ id: "artifacts" as const }] : []),
    { id: "todos" },
    ...(!sharedExpertViewer
      ? [{ id: "workspace" as const, disabled: !agentChatReady }]
      : []),
    { id: "plugins" },
    { id: "skills" },
    { id: "channels" },
    ...(!sharedExpertViewer
      ? [{ id: "git" as const, disabled: !agentChatReady }]
      : []),
    ...(canTerminal ? [{ id: "terminal" as const }] : []),
    ...(trajectoryEnabled
      ? [
          {
            id: "trajectory" as const,
            disabled: !agentChatReady || !activeThreadId,
          },
        ]
      : []),
  ];

  const innerContent = (
    <div className="flex h-full min-h-0 w-full min-w-0 flex-col bg-card text-foreground">
      {/* Compact/mobile panel switcher strip (replaces FarRightFeatureRail and panel header when < 1280px) */}
      {isCompactDesktop && (
        <CompactPanelTabStrip
          tabs={compactPanelTabs}
          activePanel={activeInspectorPanel}
          open={inspectorOpen}
          onSelect={openInspectorPanel}
          onClose={() => setInspectorOpen(false)}
        />
      )}

      {/* Header shown for non-dock panels on desktop inline mode (drawer uses tab strip above) */}
      {!showDockNow && !isCompactDesktop && (
        <div className="flex h-[44px] shrink-0 items-center justify-between gap-2 border-b border-border/60 px-3.5">
          <div className="flex min-w-0 items-center gap-2 text-sm font-medium text-foreground">
            <span className="inline-flex items-center text-muted-foreground">
              {meta.icon}
            </span>
            <span className="truncate">
              {t(meta.titleKey, meta.defaultTitle)}
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            {activeInspectorPanel !== "info" && (
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-7 text-muted-foreground hover:text-foreground"
                      onClick={() => openInspectorPanel("info")}
                      aria-label={t(
                        "botsTheme.inspector.backToInfo",
                        "返回专家信息",
                      )}
                    >
                      <ArrowLeft className="size-4" />
                    </Button>
                  }
                />
                <TooltipContent side="bottom">
                  {t("botsTheme.inspector.backToInfo", "返回专家信息")}
                </TooltipContent>
              </Tooltip>
            )}
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-7 text-muted-foreground hover:text-foreground"
              onClick={() => setInspectorOpen(false)}
              title={t("common.close", "关闭")}
              aria-label={t("common.close", "关闭")}
            >
              <X className="size-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Keep-alive ChatDockPanels host (preserved across panel switches) */}
      {dockProps && hasKeepAliveDock && (
        <div
          className={cn(
            "min-h-0 flex-1 flex-col overflow-hidden [&_[data-dock-panel]]:rounded-none [&_[data-dock-panel]]:border-0 [&_[data-dock-panel]]:shadow-none",
            showDockNow ? "flex" : "hidden",
          )}
        >
          <ChatDockPanels
            {...dockProps}
            addTab={undefined}
            hideLayoutMenu
            plainHeader
            isMobile={false}
            dockOpen={showDockNow}
            dockMode="right"
            onClose={() => setInspectorOpen(false)}
          />
        </div>
      )}

      {/* Native Bots Inspector Panels */}
      {!showDockNow && (
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          {activeInspectorPanel === "info" && <ExpertInfoPanel />}
          {activeInspectorPanel === "todos" && <TodosInspectorPanel />}
          {(activeInspectorPanel === "plugins" ||
            activeInspectorPanel === "skills" ||
            activeInspectorPanel === "channels") && (
            <CapabilitiesQuickPanels kind={activeInspectorPanel} />
          )}
          {isDockPanel && !hasKeepAliveDock && (
            <div className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center text-xs text-muted-foreground">
              <span className="opacity-40">{meta.icon}</span>
              <p className="m-0">
                {t(
                  "botsTheme.inspector.panelEmpty",
                  "正在准备面板或当前无内容",
                )}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );

  // < 1280px: slide over as a right Sheet (keep dock mounted cleanly)
  if (isCompactDesktop) {
    return (
      <Sheet open={inspectorOpen} onOpenChange={setInspectorOpen}>
        <SheetContent
          side="right"
          showClose={false}
          className="w-[min(420px,92vw)] max-w-none p-0 sm:max-w-none"
        >
          <SheetHeader className="sr-only">
            <SheetTitle>{t(meta.titleKey, meta.defaultTitle)}</SheetTitle>
          </SheetHeader>
          {innerContent}
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <aside
      data-slot="bots-inspector-slot"
      className={cn(
        "relative h-full shrink-0 bg-card",
        !inspectorOpen && "hidden",
      )}
      style={{ width: "var(--bots-inspector-w, 340px)" }}
    >
      {/* Divider drawn inside the inspector edge so it never overlaps the chat scrollbar. */}
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label={t("botsTheme.inspector.resize", "调整右侧面板宽度")}
        onPointerDown={handleResizeStart}
        className="absolute inset-y-0 left-0 z-20 w-1.5 cursor-col-resize bg-transparent transition-colors hover:bg-primary/25"
      >
        <span
          aria-hidden
          className="pointer-events-none absolute inset-y-0 left-0 w-px bg-border/60"
        />
      </div>
      {innerContent}
    </aside>
  );
}
