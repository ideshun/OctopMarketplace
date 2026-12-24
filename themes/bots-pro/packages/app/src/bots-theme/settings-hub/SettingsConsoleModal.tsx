import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Button, cn } from "@octop/ui";
import {
  Maximize2,
  Menu as MenuIcon,
  Minimize2,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldCheck,
  UserRound,
  X,
} from "lucide-react";
import {
  isWorkbenchPath,
  resolveSelectedKey,
  routeConfigs,
} from "../../routes";
import { routeNeedsPermission } from "../../utils/permissions";
import {
  buildNavSections,
  navItemLabel,
  navSectionLabel,
} from "../../layouts/sidebarNav";
import { useCurrentUser } from "../../hooks/useCurrentUser";
import { useServerCapabilities } from "../../hooks/useServerCapabilities";
import { pluginsApi, type PluginAppItem } from "../../api/modules/plugins";
import {
  EXTENSION_NAV_UPDATED_EVENT,
  extensionsApi,
  type ExtensionNavItem,
} from "../../api/modules/extensions";
import { PLUGINS_CHANGED_EVENT } from "../../pages/Admin/Plugins/pluginsEvents";
import RequirePermission from "../../components/RequirePermission";
import PageLoading from "../../components/PageLoading";
import GlobalErrorBoundary from "../../components/ErrorBoundary";
import {
  hasNestedOverlayOpen,
  isChatRoutePath,
  isFullscreenSettingsPath,
  shouldCloseSettingsModalOnEscape,
  type LocalSettingsTab,
} from "../hooks/useBotsModalRoute";
import { useBotsWorkspace } from "../shell/BotsWorkspaceContext";
import AccountSettingsPane from "./AccountSettingsPane";

const WorkbenchPage = lazy(() => import("../../pages/Control/Workbench"));

/** 应用入口（插件 App / 扩展应用）：打开设置弹窗时自动收起左侧导航，把宽度让给应用内容 */
function isAppEntryPath(pathname: string): boolean {
  return (
    pathname === "/apps" ||
    pathname.startsWith("/apps/") ||
    pathname === "/ext" ||
    pathname.startsWith("/ext/")
  );
}

export default function SettingsConsoleModal() {
  const { t, i18n } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const user = useCurrentUser();
  const capabilities = useServerCapabilities();
  const {
    isMobile,
    settingsModalOpen,
    localSettingsTab,
    openLocalSettings,
    openSettingsRoute,
    modalNavCollapseKey,
    closeSettingsModal,
  } = useBotsWorkspace();

  const [maximized, setMaximized] = useState(false);
  const [navCollapsed, setNavCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [pluginApps, setPluginApps] = useState<PluginAppItem[]>([]);
  const [extensionNavItems, setExtensionNavItems] = useState<
    ExtensionNavItem[]
  >([]);

  const currentPath = location.pathname;
  const onWorkbench = !localSettingsTab && isWorkbenchPath(currentPath);
  const [workbenchMounted, setWorkbenchMounted] = useState(() => onWorkbench);

  useEffect(() => {
    if (onWorkbench) {
      setWorkbenchMounted(true);
    }
  }, [onWorkbench]);

  // 仅在 Dashboard 左栏点击「应用」时（openSettingsRoute 带 collapseModalNav 标记）
  // 自动收起弹窗左侧导航；从设置弹窗自己的侧栏点击（包括进入应用）保持原样不收起。
  const navAutoCollapsedRef = useRef(false);
  const lastCollapseKeyRef = useRef(modalNavCollapseKey);
  useEffect(() => {
    if (modalNavCollapseKey === lastCollapseKeyRef.current) return;
    lastCollapseKeyRef.current = modalNavCollapseKey;
    navAutoCollapsedRef.current = true;
    setNavCollapsed(true);
  }, [modalNavCollapseKey]);
  // 若是自动收起的，切回普通设置页时自动展开（用户手动折叠的不受影响）。
  useEffect(() => {
    if (!settingsModalOpen || !navAutoCollapsedRef.current) return;
    if (isAppEntryPath(currentPath)) return;
    navAutoCollapsedRef.current = false;
    setNavCollapsed(false);
  }, [currentPath, settingsModalOpen]);

  // Load dynamic plugin apps & extension nav items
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

  // Safe Escape handler + Focus Trap: never closes when a nested overlay is open
  const modalRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!settingsModalOpen) return;
    const prevFocused = document.activeElement as HTMLElement | null;
    requestAnimationFrame(() => {
      const root = modalRef.current;
      if (root && !root.contains(document.activeElement)) {
        root.focus({ preventScroll: true });
      }
    });
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Tab" && modalRef.current && !hasNestedOverlayOpen()) {
        const focusables = Array.from(
          modalRef.current.querySelectorAll<HTMLElement>(
            'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
          ),
        ).filter((el) => el.offsetParent !== null);
        if (focusables.length > 0) {
          const first = focusables[0];
          const last = focusables[focusables.length - 1];
          if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last.focus();
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
          }
        }
      }
      if (!shouldCloseSettingsModalOnEscape(event)) return;
      event.preventDefault();
      closeSettingsModal();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      prevFocused?.focus?.({ preventScroll: true });
    };
  }, [closeSettingsModal, settingsModalOpen]);

  const navSections = useMemo(() => {
    const raw = buildNavSections(user, {
      mobileEnabled: capabilities.mobileEnabled,
      extensionNavItems,
      pluginApps,
      locale: i18n.language,
    });
    // Strip the "chat" entry since closing the modal returns directly to chat
    return raw
      .map((sec) => ({
        ...sec,
        items: sec.items.filter((item) => item.key !== "chat"),
      }))
      .filter((sec) => sec.items.length > 0);
  }, [
    capabilities.mobileEnabled,
    extensionNavItems,
    i18n.language,
    pluginApps,
    user,
  ]);

  const selectedRouteKey = localSettingsTab
    ? localSettingsTab
    : resolveSelectedKey(currentPath);

  const accountItems: Array<{
    key: LocalSettingsTab;
    label: string;
    icon: React.ReactNode;
  }> = useMemo(
    () => [
      {
        key: "account:profile",
        label: t("botsTheme.menu.profile", "个人资料"),
        icon: <UserRound size={15} strokeWidth={1.8} />,
      },
      {
        key: "account:appearance",
        label: t("botsTheme.menu.appearance", "外观与语言"),
        icon: <Palette size={15} strokeWidth={1.8} />,
      },
      {
        key: "account:security",
        label: t("botsTheme.menu.security", "账号安全"),
        icon: <ShieldCheck size={15} strokeWidth={1.8} />,
      },
    ],
    [t],
  );

  const activeTitle = useMemo(() => {
    if (localSettingsTab) {
      const found = accountItems.find((i) => i.key === localSettingsTab);
      return found?.label ?? t("account.settings", "设置");
    }
    for (const sec of navSections) {
      const found = sec.items.find((i) => i.key === selectedRouteKey);
      if (found) return navItemLabel(found, t);
    }
    if (currentPath === "/agent-config") {
      return t("nav.agentConfig", "专家运行配置");
    }
    return t("botsTheme.settingsModal.title", "设置与控制台");
  }, [
    accountItems,
    currentPath,
    localSettingsTab,
    navSections,
    selectedRouteKey,
    t,
  ]);

  const isFullscreenBody =
    !localSettingsTab && isFullscreenSettingsPath(currentPath);

  const handleBackdropClick = useCallback(() => {
    if (hasNestedOverlayOpen()) return;
    closeSettingsModal();
  }, [closeSettingsModal]);

  const nonChatRoutes = useMemo(
    () =>
      routeConfigs.filter(
        (rc) =>
          !rc.useWrapper && rc.path !== "/" && !rc.path.startsWith("/chat"),
      ),
    [],
  );

  // Even when the modal is closed, keep WorkbenchPage mounted (hidden) if it
  // was visited once so live PTY terminals and browser streams NEVER drop!
  const keepAliveWorkbenchHost = workbenchMounted ? (
    <div
      className={cn(
        "min-h-0 flex-1 flex-col overflow-hidden",
        settingsModalOpen && onWorkbench ? "flex" : "hidden",
      )}
    >
      <RequirePermission>
        <Suspense fallback={<PageLoading />}>
          <WorkbenchPage isVisible={settingsModalOpen && onWorkbench} />
        </Suspense>
      </RequirePermission>
    </div>
  ) : null;

  if (!settingsModalOpen) {
    // Keep-alive Workbench host stays mounted off-screen when closed
    return keepAliveWorkbenchHost ? (
      <div className="hidden" aria-hidden>
        {keepAliveWorkbenchHost}
      </div>
    ) : null;
  }

  const navList = (
    <nav
      aria-label={t("botsTheme.settingsModal.navLabel", "设置导航")}
      className="flex h-full min-h-0 flex-col overflow-y-auto px-2 py-3 text-[13px]"
    >
      <div className="mb-3">
        <div className="px-2.5 pb-1 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
          {t("botsTheme.menu.groupAccount", "个人账户")}
        </div>
        <div className="flex flex-col gap-0.5">
          {accountItems.map((item) => {
            const active = selectedRouteKey === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  openLocalSettings(item.key);
                  setMobileNavOpen(false);
                }}
                className={cn(
                  "flex w-full cursor-pointer items-center gap-2 rounded-lg border-0 px-2.5 py-1.5 text-left text-[13px] transition-colors",
                  active
                    ? "bg-accent font-medium text-foreground"
                    : "bg-transparent text-muted-foreground hover:bg-accent/60 hover:text-foreground",
                )}
              >
                <span className="shrink-0 opacity-80">{item.icon}</span>
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {navSections.map((section, idx) => {
        const heading =
          navSectionLabel(section, t) ||
          (idx === 0
            ? t("botsTheme.menu.groupCapabilities", "专家与能力")
            : "");
        return (
          <div key={section.id ?? `sec-${idx}`} className="mb-3">
            {heading && (
              <div className="px-2.5 pb-1 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                {heading}
              </div>
            )}
            <div className="flex flex-col gap-0.5">
              {section.items.map((item) => {
                const active =
                  !localSettingsTab && selectedRouteKey === item.key;
                const label = navItemLabel(item, t);
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => {
                      setMobileNavOpen(false);
                      if (item.fullPage) {
                        window.open(item.path, "_blank", "noopener,noreferrer");
                        return;
                      }
                      openSettingsRoute(item.path);
                    }}
                    className={cn(
                      "flex w-full cursor-pointer items-center gap-2 rounded-lg border-0 px-2.5 py-1.5 text-left text-[13px] transition-colors",
                      active
                        ? "bg-accent font-medium text-foreground"
                        : "bg-transparent text-muted-foreground hover:bg-accent/60 hover:text-foreground",
                    )}
                  >
                    <span className="shrink-0 opacity-80">{item.icon}</span>
                    <span className="min-w-0 flex-1 truncate">{label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </nav>
  );

  return (
    <div
      data-slot="bots-settings-modal-root"
      className="fixed inset-0 z-40 flex items-center justify-center p-3 max-md:p-0"
    >
      {/* Subtle backdrop at z-40 — all child @octop/ui portals render cleanly above at z-50+ */}
      <div
        aria-hidden
        onClick={handleBackdropClick}
        className="fixed inset-0 bg-black/45 backdrop-blur-[2px] transition-opacity"
      />

      {/* Centered large shadcn console modal */}
      <div
        ref={modalRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={activeTitle}
        data-bots-settings-modal="true"
        className={cn(
          "relative z-10 flex overflow-hidden border border-border bg-background text-foreground shadow-2xl outline-none transition-[width,height,border-radius] duration-150",
          maximized || isMobile
            ? "h-[calc(100vh-16px)] w-[calc(100vw-16px)] rounded-xl max-md:h-full max-md:w-full max-md:rounded-none max-md:border-0"
            : "h-[min(88vh,900px)] w-[min(94vw,1320px)] rounded-xl",
        )}
      >
        {/* Left grouped collapsible navigation (220px) */}
        {!isMobile && !navCollapsed && (
          <aside className="flex h-full w-[220px] shrink-0 flex-col border-r border-border bg-sidebar">
            <div className="flex h-12 shrink-0 items-center justify-between border-b border-border px-3">
              <span className="truncate text-xs font-semibold tracking-tight text-foreground">
                {t("botsTheme.settingsModal.title", "设置与控制台")}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-7 text-muted-foreground hover:text-foreground"
                onClick={() => setNavCollapsed(true)}
                title={t("layout.collapseNav", "收起导航栏")}
                aria-label={t("layout.collapseNav", "收起导航栏")}
              >
                <PanelLeftClose size={14} />
              </Button>
            </div>
            <div className="min-h-0 flex-1 overflow-hidden">{navList}</div>
          </aside>
        )}

        {/* Mobile drawer nav inside modal */}
        {isMobile && mobileNavOpen && (
          <div className="absolute inset-0 z-20 flex">
            <div className="flex h-full w-[240px] max-w-[80%] flex-col border-r border-border bg-sidebar shadow-xl">
              <div className="flex h-12 shrink-0 items-center justify-between border-b border-border px-3">
                <span className="text-xs font-semibold">
                  {t("botsTheme.settingsModal.title", "设置与控制台")}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-7"
                  onClick={() => setMobileNavOpen(false)}
                >
                  <X size={15} />
                </Button>
              </div>
              <div className="min-h-0 flex-1 overflow-hidden">{navList}</div>
            </div>
            <div
              className="flex-1 bg-black/30"
              onClick={() => setMobileNavOpen(false)}
            />
          </div>
        )}

        {/* Right main content area */}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-background">
          {/* Top Modal Header */}
          <header className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-border px-3.5">
            <div className="flex min-w-0 items-center gap-2">
              {isMobile ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-7 text-muted-foreground"
                  onClick={() => setMobileNavOpen(true)}
                  aria-label={t("botsTheme.settingsModal.navLabel", "设置导航")}
                >
                  <MenuIcon size={16} />
                </Button>
              ) : navCollapsed ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-7 text-muted-foreground hover:text-foreground"
                  onClick={() => setNavCollapsed(false)}
                  title={t("layout.expandNav", "展开导航栏")}
                  aria-label={t("layout.expandNav", "展开导航栏")}
                >
                  <PanelLeftOpen size={15} />
                </Button>
              ) : null}

              <h2 className="m-0 truncate text-sm font-semibold text-foreground">
                {activeTitle}
              </h2>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              {!isMobile && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-7 text-muted-foreground hover:text-foreground"
                  onClick={() => setMaximized((prev) => !prev)}
                  title={
                    maximized
                      ? t("botsTheme.settingsModal.restoreSize", "还原弹窗大小")
                      : t("botsTheme.settingsModal.maximize", "最大化视图")
                  }
                  aria-label={
                    maximized
                      ? t("botsTheme.settingsModal.restoreSize", "还原弹窗大小")
                      : t("botsTheme.settingsModal.maximize", "最大化视图")
                  }
                >
                  {maximized ? (
                    <Minimize2 size={14} strokeWidth={1.85} />
                  ) : (
                    <Maximize2 size={14} strokeWidth={1.85} />
                  )}
                </Button>
              )}

              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-7 text-muted-foreground hover:text-foreground"
                onClick={closeSettingsModal}
                title={t("common.close", "关闭")}
                aria-label={t("common.close", "关闭")}
              >
                <X size={15} strokeWidth={1.9} />
              </Button>
            </div>
          </header>

          {/* Modal Body */}
          <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-background">
            {keepAliveWorkbenchHost}

            {localSettingsTab ? (
              <div className="min-h-0 flex-1 overflow-y-auto p-6 max-md:p-4">
                <AccountSettingsPane tab={localSettingsTab} />
              </div>
            ) : !onWorkbench && !isChatRoutePath(currentPath) ? (
              <div
                className={cn(
                  "min-h-0 flex-1",
                  isFullscreenBody
                    ? "flex flex-col overflow-hidden"
                    : "page-content overflow-y-auto",
                )}
              >
                <GlobalErrorBoundary
                  resetKey={currentPath}
                  compact
                  onHome={() => {
                    closeSettingsModal();
                    navigate("/chat");
                  }}
                >
                  <Suspense fallback={<PageLoading />}>
                    <Routes>
                      {nonChatRoutes.map((rc) => {
                        let el = rc.element;
                        if (routeNeedsPermission(rc.path)) {
                          el = <RequirePermission>{el}</RequirePermission>;
                        }
                        return (
                          <Route key={rc.path} path={rc.path} element={el} />
                        );
                      })}
                    </Routes>
                  </Suspense>
                </GlobalErrorBoundary>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
