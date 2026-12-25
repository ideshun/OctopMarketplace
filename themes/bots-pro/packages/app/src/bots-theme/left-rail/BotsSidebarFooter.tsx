import { useCallback, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  Button,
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
  Activity,
  ChartNetwork,
  Cloudy,
  Command,
  Cpu,
  Github,
  GraduationCap,
  HardDrive,
  Link2,
  LogOut,
  Monitor,
  Moon,
  Package,
  Palette,
  PanelsTopLeft,
  Puzzle,
  Settings,
  Share2,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Timer,
  UserRound,
  Users as UsersIcon,
  Waypoints,
} from "lucide-react";
import { useCurrentUser } from "../../hooks/useCurrentUser";
import { useUserRole } from "../../hooks/useUserRole";
import { useTheme } from "../../context/ThemeContext";
import { useServerCapabilities } from "../../hooks/useServerCapabilities";
import { navAllowed, userCan } from "../../utils/permissions";
import { authApi } from "../../api/modules/auth";
import { clearAuthToken } from "../../api/request";
import { holdDesktopLocalAutoLogin } from "../../api/desktopSession";
import { isDesktopShell } from "../../utils/desktopBridge";
import { applyGuestLocale } from "../../utils/locale";
import { ProfileAvatar } from "../../pages/Admin/Users/ProfileAvatar";
import { useBotsWorkspace } from "../shell/BotsWorkspaceContext";

const GITHUB_URL = "https://github.com/TencentCloud/Octop";

interface MenuEntry {
  key: string;
  label: string;
  icon: React.ReactNode;
  onSelect: () => void;
}

export default function BotsSidebarFooter() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const user = useCurrentUser();
  const role = useUserRole();
  const { isDark, toggle: toggleTheme } = useTheme();
  const capabilities = useServerCapabilities();
  const {
    isMobile,
    setMobileSidebarOpen,
    openLocalSettings,
    openSettingsRoute,
    setCommandPaletteOpen,
  } = useBotsWorkspace();

  const [menuOpen, setMenuOpen] = useState(false);

  const closeAfter = useCallback(
    (fn: () => void) => {
      setMenuOpen(false);
      if (isMobile) setMobileSidebarOpen(false);
      fn();
    },
    [isMobile, setMobileSidebarOpen],
  );

  const handleLogout = useCallback(async () => {
    setMenuOpen(false);
    if (isDesktopShell() && user?.username === "local") {
      holdDesktopLocalAutoLogin();
    }
    try {
      await authApi.logout();
    } catch {
      /* continue local cleanup */
    }
    clearAuthToken();
    await applyGuestLocale();
    navigate("/login", { replace: true });
  }, [navigate, user?.username]);

  const displayName = user?.display_name || user?.username || "—";
  const roleLabel =
    role === "admin" ? t("account.roleAdmin") : t("account.roleUser");

  const accountGroup = useMemo<MenuEntry[]>(
    () => [
      {
        key: "account:profile",
        label: t("botsTheme.menu.profile", "个人资料"),
        icon: <UserRound size={15} strokeWidth={1.8} />,
        onSelect: () => closeAfter(() => openLocalSettings("account:profile")),
      },
      {
        key: "account:appearance",
        label: t("botsTheme.menu.appearance", "外观与语言"),
        icon: <Palette size={15} strokeWidth={1.8} />,
        onSelect: () =>
          closeAfter(() => openLocalSettings("account:appearance")),
      },
      {
        key: "account:security",
        label: t("botsTheme.menu.security", "账号安全"),
        icon: <ShieldCheck size={15} strokeWidth={1.8} />,
        onSelect: () => closeAfter(() => openLocalSettings("account:security")),
      },
    ],
    [closeAfter, openLocalSettings, t],
  );

  const capabilitiesGroup = useMemo<MenuEntry[]>(() => {
    const items: MenuEntry[] = [];
    if (navAllowed(user, "experts")) {
      items.push({
        key: "experts",
        label: t("nav.experts", "专家与团队"),
        icon: <GraduationCap size={15} strokeWidth={1.8} />,
        onSelect: () => closeAfter(() => openSettingsRoute("/experts")),
      });
    }
    if (navAllowed(user, "personalization")) {
      items.push({
        key: "personalization",
        label: t("botsTheme.menu.personalization", "个性化与记忆"),
        icon: <Sparkles size={15} strokeWidth={1.8} />,
        onSelect: () =>
          closeAfter(() => openSettingsRoute("/personalization/skills")),
      });
    }
    if (navAllowed(user, "channels")) {
      items.push({
        key: "channels",
        label: t("nav.channels", "通道"),
        icon: <Waypoints size={15} strokeWidth={1.8} />,
        onSelect: () =>
          closeAfter(() => openSettingsRoute("/personalization/channels")),
      });
    }
    if (navAllowed(user, "connectors")) {
      items.push({
        key: "connectors",
        label: t("nav.connectors", "连接器"),
        icon: <Link2 size={15} strokeWidth={1.8} />,
        onSelect: () => closeAfter(() => openSettingsRoute("/connectors")),
      });
    }
    if (navAllowed(user, "knowledge-bases")) {
      items.push({
        key: "knowledge-bases",
        label: t("nav.knowledgeBases", "知识库"),
        icon: <ChartNetwork size={15} strokeWidth={1.8} />,
        onSelect: () => closeAfter(() => openSettingsRoute("/knowledge-bases")),
      });
    }
    if (navAllowed(user, "skill-packages")) {
      items.push({
        key: "skill-packages",
        label: t("nav.skillPackages", "技能包"),
        icon: <Package size={15} strokeWidth={1.8} />,
        onSelect: () => closeAfter(() => openSettingsRoute("/skill-packages")),
      });
    }
    if (navAllowed(user, "bridge")) {
      items.push({
        key: "bridge",
        label: t("nav.bridge", "云协作 Bridge"),
        icon: <Cloudy size={15} strokeWidth={1.8} />,
        onSelect: () => closeAfter(() => openSettingsRoute("/bridge")),
      });
    }
    if (navAllowed(user, "tasks")) {
      items.push({
        key: "tasks",
        label: t("nav.tasks", "定时任务"),
        icon: <Timer size={15} strokeWidth={1.8} />,
        onSelect: () => closeAfter(() => openSettingsRoute("/tasks")),
      });
    }
    if (navAllowed(user, "token-usage")) {
      items.push({
        key: "token-usage",
        label: t("nav.tokenUsage", "Token 用量"),
        icon: <Activity size={15} strokeWidth={1.8} />,
        onSelect: () => closeAfter(() => openSettingsRoute("/token-usage")),
      });
    }
    return items;
  }, [closeAfter, openSettingsRoute, t, user]);

  const opsGroup = useMemo<MenuEntry[]>(() => {
    const items: MenuEntry[] = [];
    if (navAllowed(user, "workbench")) {
      items.push({
        key: "workbench",
        label: t("nav.workbench", "工作台"),
        icon: <PanelsTopLeft size={15} strokeWidth={1.8} />,
        onSelect: () => closeAfter(() => openSettingsRoute("/workbench")),
      });
    }
    if (
      userCan(user, "desktop") ||
      (capabilities.mobileEnabled && userCan(user, "mobile"))
    ) {
      items.push({
        key: "remote-desktop",
        label: t("nav.remoteDesktop", "远程桌面/手机"),
        icon: <Monitor size={15} strokeWidth={1.8} />,
        onSelect: () => closeAfter(() => openSettingsRoute("/remote-desktop")),
      });
    }
    if (navAllowed(user, "acp")) {
      items.push({
        key: "acp",
        label: t("nav.acp", "ACP"),
        icon: <Share2 size={15} strokeWidth={1.8} />,
        onSelect: () => closeAfter(() => openSettingsRoute("/acp")),
      });
    }
    return items;
  }, [capabilities.mobileEnabled, closeAfter, openSettingsRoute, t, user]);

  const adminGroup = useMemo<MenuEntry[]>(() => {
    const items: MenuEntry[] = [];
    if (navAllowed(user, "models")) {
      items.push({
        key: "models",
        label: t("nav.models", "模型配置"),
        icon: <Cpu size={15} strokeWidth={1.8} />,
        onSelect: () => closeAfter(() => openSettingsRoute("/admin/models")),
      });
    }
    if (navAllowed(user, "admin-users")) {
      items.push({
        key: "admin-users",
        label: t("nav.adminUsers", "用户与 SSO"),
        icon: <UsersIcon size={15} strokeWidth={1.8} />,
        onSelect: () => closeAfter(() => openSettingsRoute("/admin/users")),
      });
    }
    if (navAllowed(user, "admin-storage")) {
      items.push({
        key: "admin-storage",
        label: t("nav.adminStorage", "存储后端"),
        icon: <HardDrive size={15} strokeWidth={1.8} />,
        onSelect: () => closeAfter(() => openSettingsRoute("/admin/backend")),
      });
    }
    if (navAllowed(user, "admin-plugins")) {
      items.push({
        key: "admin-plugins",
        label: t("botsTheme.menu.pluginsAndThemes", "插件与主题管理"),
        icon: <Puzzle size={15} strokeWidth={1.8} />,
        onSelect: () =>
          closeAfter(() => openSettingsRoute("/admin/plugins?tab=themes")),
      });
    }
    if (navAllowed(user, "admin-security")) {
      items.push({
        key: "admin-security",
        label: t("nav.security", "安全与审计"),
        icon: <Shield size={15} strokeWidth={1.8} />,
        onSelect: () => closeAfter(() => openSettingsRoute("/admin/security")),
      });
    }
    if (navAllowed(user, "admin-advanced")) {
      items.push({
        key: "admin-advanced",
        label: t("nav.adminAdvanced", "高级设置"),
        icon: <SlidersHorizontal size={15} strokeWidth={1.8} />,
        onSelect: () => closeAfter(() => openSettingsRoute("/admin/advanced")),
      });
    }
    return items;
  }, [closeAfter, openSettingsRoute, t, user]);

  const canTasks = navAllowed(user, "tasks");
  const canUsage = navAllowed(user, "token-usage");

  const renderSection = (title: string, entries: MenuEntry[]) => {
    if (entries.length === 0) return null;
    return (
      <div>
        <div className="px-2.5 pt-2 pb-1 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
          {title}
        </div>
        <div className="flex flex-col gap-0.5">
          {entries.map((entry) => (
            <MenuItem
              key={entry.key}
              onClick={entry.onSelect}
              className="gap-2 rounded-md px-2.5 py-1.5 text-[13px]"
            >
              <span className="shrink-0 text-muted-foreground">
                {entry.icon}
              </span>
              <span className="truncate">{entry.label}</span>
            </MenuItem>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div
      data-slot="bots-sidebar-footer"
      className="shrink-0 border-t border-border/60 bg-sidebar px-3 pt-2 pb-[max(10px,env(safe-area-inset-bottom,0px))]"
    >
      {/* Cohesive quick-action utility deck */}
      <div className="mb-2 flex items-center gap-0.5 rounded-lg bg-muted/55 p-0.5">
        <Tooltip>
          <TooltipTrigger
            render={
              <button
                type="button"
                onClick={() => {
                  if (isMobile) setMobileSidebarOpen(false);
                  setCommandPaletteOpen(true);
                }}
                className="flex h-7 flex-1 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent text-muted-foreground transition-all hover:bg-background hover:text-foreground hover:shadow-[0_1px_2px_rgba(0,0,0,0.06)]"
                aria-label={t("botsTheme.quickBar.commandPalette", "快速跳转")}
              >
                <Command size={15} strokeWidth={1.8} />
              </button>
            }
          />
          <TooltipContent side="top">
            {t("botsTheme.quickBar.commandPalette", "快速跳转 (⌘K)")}
          </TooltipContent>
        </Tooltip>

        {canTasks && (
          <Tooltip>
            <TooltipTrigger
              render={
                <button
                  type="button"
                  onClick={() => closeAfter(() => openSettingsRoute("/tasks"))}
                  className="flex h-7 flex-1 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent text-muted-foreground transition-all hover:bg-background hover:text-foreground hover:shadow-[0_1px_2px_rgba(0,0,0,0.06)]"
                  aria-label={t("nav.tasks", "定时任务")}
                >
                  <Timer size={15} strokeWidth={1.8} />
                </button>
              }
            />
            <TooltipContent side="top">
              {t("nav.tasks", "定时任务")}
            </TooltipContent>
          </Tooltip>
        )}

        {canUsage && (
          <Tooltip>
            <TooltipTrigger
              render={
                <button
                  type="button"
                  onClick={() =>
                    closeAfter(() => openSettingsRoute("/token-usage"))
                  }
                  className="flex h-7 flex-1 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent text-muted-foreground transition-all hover:bg-background hover:text-foreground hover:shadow-[0_1px_2px_rgba(0,0,0,0.06)]"
                  aria-label={t("nav.tokenUsage", "Token 用量")}
                >
                  <Activity size={15} strokeWidth={1.8} />
                </button>
              }
            />
            <TooltipContent side="top">
              {t("nav.tokenUsage", "Token 用量")}
            </TooltipContent>
          </Tooltip>
        )}

        <Tooltip>
          <TooltipTrigger
            render={
              <button
                type="button"
                onClick={toggleTheme}
                className="flex h-7 flex-1 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent text-muted-foreground transition-all hover:bg-background hover:text-foreground hover:shadow-[0_1px_2px_rgba(0,0,0,0.06)]"
                aria-label={t("account.appearance", "外观")}
              >
                {isDark ? (
                  <Sun size={15} strokeWidth={1.8} />
                ) : (
                  <Moon size={15} strokeWidth={1.8} />
                )}
              </button>
            }
          />
          <TooltipContent side="top">
            {isDark
              ? t("botsTheme.quickBar.lightMode", "切换到浅色模式")
              : t("botsTheme.quickBar.darkMode", "切换到暗色模式")}
          </TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger
            render={
              <a
                href={GITHUB_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="flex h-7 flex-1 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent text-muted-foreground transition-all hover:bg-background hover:text-foreground hover:shadow-[0_1px_2px_rgba(0,0,0,0.06)]"
                aria-label={t("account.projectUrl", "GitHub")}
              >
                <Github size={15} strokeWidth={1.8} />
              </a>
            }
          />
          <TooltipContent side="top">
            {t("account.projectUrl", "GitHub")}
          </TooltipContent>
        </Tooltip>
      </div>

      {/* User Info Card + Upward Consolidated Settings Menu + Gear shortcut */}
      <div className="flex items-center gap-1.5">
        <Menu open={menuOpen} onOpenChange={setMenuOpen}>
          <MenuTrigger
            className="flex min-w-0 flex-1"
            render={
              <button
                type="button"
                data-slot="bots-user-menu-trigger"
                className={cn(
                  "flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 rounded-lg border border-transparent bg-transparent px-1.5 py-1 text-left transition-colors hover:bg-sidebar-accent",
                  menuOpen && "bg-sidebar-accent",
                )}
              >
                <ProfileAvatar
                  key={`${user?.avatar_icon ?? ""}:${user?.avatar_url ?? ""}`}
                  url={user?.avatar_url}
                  icon={user?.avatar_icon}
                  kind="user"
                  className="inline-flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-muted/75 [&_img]:block [&_img]:size-full [&_img]:object-cover [&_svg]:block [&_svg]:size-4"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-[13px] leading-tight font-medium text-foreground">
                      {displayName}
                    </span>
                    <span
                      className={cn(
                        "shrink-0 rounded px-1.5 py-0.5 text-[10px] leading-none font-medium",
                        role === "admin"
                          ? "bg-primary/12 text-primary"
                          : "bg-muted text-muted-foreground",
                      )}
                    >
                      {roleLabel}
                    </span>
                  </div>
                  {user?.username && (
                    <div className="mt-0.5 truncate text-[11px] leading-tight text-muted-foreground">
                      @{user.username}
                    </div>
                  )}
                </div>
              </button>
            }
          />
          <MenuContent
            side="top"
            align="start"
            sideOffset={8}
            className="max-h-[min(78vh,620px)] w-[276px] overflow-y-auto rounded-xl p-1.5 shadow-lg"
          >
            {renderSection(
              t("botsTheme.menu.groupAccount", "个人与外观"),
              accountGroup,
            )}
            {capabilitiesGroup.length > 0 && <MenuSeparator className="my-1" />}
            {renderSection(
              t("botsTheme.menu.groupCapabilities", "专家与能力"),
              capabilitiesGroup,
            )}
            {opsGroup.length > 0 && <MenuSeparator className="my-1" />}
            {renderSection(
              t("botsTheme.menu.groupOps", "运维工作台"),
              opsGroup,
            )}
            {adminGroup.length > 0 && <MenuSeparator className="my-1" />}
            {renderSection(
              t("botsTheme.menu.groupAdmin", "系统管理"),
              adminGroup,
            )}
            <MenuSeparator className="my-1" />
            <MenuItem
              className="gap-2 rounded-md px-2.5 py-1.5 text-[13px] text-destructive data-[highlighted]:bg-destructive/10 data-[highlighted]:text-destructive"
              onClick={() => void handleLogout()}
            >
              <LogOut size={15} strokeWidth={1.8} />
              <span>{t("auth.logout", "退出登录")}</span>
            </MenuItem>
          </MenuContent>
        </Menu>

        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-8 shrink-0 rounded-lg text-muted-foreground hover:bg-sidebar-accent hover:text-foreground"
                onClick={() =>
                  closeAfter(() => openLocalSettings("account:profile"))
                }
                aria-label={t("botsTheme.menu.openSettings", "设置中心")}
              >
                <Settings size={16} strokeWidth={1.8} />
              </Button>
            }
          />
          <TooltipContent side="top">
            {t("botsTheme.menu.openSettings", "设置中心")}
          </TooltipContent>
        </Tooltip>
      </div>
    </div>
  );
}
