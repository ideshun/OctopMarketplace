import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  cn,
} from "@octop/ui";
import {
  Bot,
  ChevronsDownUp,
  MessageSquare,
  Moon,
  Palette,
  Search,
  Settings,
  ShieldCheck,
  Sun,
  UserRound,
} from "lucide-react";
import { selectEnabledExperts, useAgent } from "../../context/AgentContext";
import { useCurrentUser } from "../../hooks/useCurrentUser";
import { useTheme } from "../../context/ThemeContext";
import { useServerCapabilities } from "../../hooks/useServerCapabilities";
import { buildNavSections, navItemLabel } from "../../layouts/sidebarNav";
import type { Session } from "../../pages/Chat/hooks/useSessions";
import { formatThreadTitle } from "../../pages/Chat/utils/threadTitle";
import { useBotsWorkspace } from "../shell/BotsWorkspaceContext";

interface PaletteItem {
  id: string;
  group: "bots" | "threads" | "settings" | "actions";
  label: string;
  subtitle?: string;
  icon: React.ReactNode;
  onSelect: () => void;
}

export default function BotsCommandPalette({
  threadCache,
}: {
  threadCache: Record<string, Session[]>;
}) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const user = useCurrentUser();
  const capabilities = useServerCapabilities();
  const { agents, setActiveAgent } = useAgent();
  const { isDark, toggle: toggleTheme } = useTheme();
  const {
    commandPaletteOpen,
    setCommandPaletteOpen,
    openLocalSettings,
    openSettingsRoute,
    closeSettingsModal,
    allBotsCollapsed,
    toggleCollapseAllBots,
  } = useBotsWorkspace();

  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandPaletteOpen(!commandPaletteOpen);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [commandPaletteOpen, setCommandPaletteOpen]);

  useEffect(() => {
    if (commandPaletteOpen) {
      setQuery("");
      setSelectedIndex(0);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [commandPaletteOpen]);

  const chatReadyBots = useMemo(
    () => selectEnabledExperts(agents, null, { pinActive: false }),
    [agents],
  );

  const allItems = useMemo<PaletteItem[]>(() => {
    const list: PaletteItem[] = [];

    // 1. Bots
    for (const bot of chatReadyBots) {
      list.push({
        id: `bot:${bot.agent_id}`,
        group: "bots",
        label: bot.name,
        subtitle: bot.description?.trim() || bot.default_model || undefined,
        icon: <Bot size={15} strokeWidth={1.8} />,
        onSelect: () => {
          closeSettingsModal();
          setActiveAgent(bot.agent_id);
          navigate(`/chat/${encodeURIComponent(bot.agent_id)}`);
        },
      });
    }

    // 2. Loaded Threads
    for (const [agentId, sessions] of Object.entries(threadCache)) {
      const botName =
        agents.find((a) => a.agent_id === agentId)?.name ?? agentId;
      for (const s of sessions.slice(0, 6)) {
        list.push({
          id: `thread:${agentId}:${s.id}`,
          group: "threads",
          label: formatThreadTitle(s.name),
          subtitle: botName,
          icon: <MessageSquare size={14} strokeWidth={1.8} />,
          onSelect: () => {
            closeSettingsModal();
            setActiveAgent(agentId);
            navigate(
              `/chat/${encodeURIComponent(agentId)}/${encodeURIComponent(
                s.id,
              )}`,
            );
          },
        });
      }
    }

    // 3. Account & Settings routes
    list.push(
      {
        id: "settings:profile",
        group: "settings",
        label: t("botsTheme.menu.profile", "个人资料"),
        icon: <UserRound size={14} strokeWidth={1.8} />,
        onSelect: () => openLocalSettings("account:profile"),
      },
      {
        id: "settings:appearance",
        group: "settings",
        label: t("botsTheme.menu.appearance", "外观与语言"),
        icon: <Palette size={14} strokeWidth={1.8} />,
        onSelect: () => openLocalSettings("account:appearance"),
      },
      {
        id: "settings:security",
        group: "settings",
        label: t("botsTheme.menu.security", "账号安全"),
        icon: <ShieldCheck size={14} strokeWidth={1.8} />,
        onSelect: () => openLocalSettings("account:security"),
      },
    );

    const sections = buildNavSections(user, {
      mobileEnabled: capabilities.mobileEnabled,
      locale: i18n.language,
    });
    for (const sec of sections) {
      for (const item of sec.items) {
        if (item.key === "chat") continue;
        list.push({
          id: `route:${item.key}`,
          group: "settings",
          label: navItemLabel(item, t),
          subtitle: item.path,
          icon: item.icon ?? <Settings size={14} />,
          onSelect: () => openSettingsRoute(item.path),
        });
      }
    }

    // 4. Quick actions
    list.push(
      {
        id: "action:theme",
        group: "actions",
        label: isDark
          ? t("botsTheme.quickBar.lightMode", "切换到浅色模式")
          : t("botsTheme.quickBar.darkMode", "切换到暗色模式"),
        icon: isDark ? <Sun size={14} /> : <Moon size={14} />,
        onSelect: () => toggleTheme(),
      },
      {
        id: "action:collapse-all",
        group: "actions",
        label: allBotsCollapsed
          ? t("botsTheme.sidebar.expandAll", "展开会话")
          : t("botsTheme.sidebar.collapseAll", "一键折叠全部会话"),
        icon: <ChevronsDownUp size={14} />,
        onSelect: () => toggleCollapseAllBots(),
      },
    );

    return list;
  }, [
    agents,
    allBotsCollapsed,
    capabilities.mobileEnabled,
    chatReadyBots,
    closeSettingsModal,
    i18n.language,
    isDark,
    navigate,
    openLocalSettings,
    openSettingsRoute,
    setActiveAgent,
    t,
    threadCache,
    toggleCollapseAllBots,
    toggleTheme,
    user,
  ]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allItems.slice(0, 24);
    return allItems
      .filter(
        (item) =>
          item.label.toLowerCase().includes(q) ||
          (item.subtitle ?? "").toLowerCase().includes(q),
      )
      .slice(0, 30);
  }, [allItems, query]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  const runItem = (item: PaletteItem | undefined) => {
    if (!item) return;
    setCommandPaletteOpen(false);
    item.onSelect();
  };

  return (
    <Dialog open={commandPaletteOpen} onOpenChange={setCommandPaletteOpen}>
      <DialogContent
        showClose={false}
        className="w-[min(560px,calc(100vw-24px))] overflow-hidden p-0"
      >
        <DialogHeader className="sr-only">
          <DialogTitle>
            {t("botsTheme.quickBar.commandPalette", "快速跳转")}
          </DialogTitle>
        </DialogHeader>

        <div className="flex items-center gap-2 border-b border-border px-3.5 py-2.5">
          <Search size={15} className="shrink-0 text-muted-foreground" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setSelectedIndex((prev) =>
                  filtered.length > 0 ? (prev + 1) % filtered.length : 0,
                );
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setSelectedIndex((prev) =>
                  filtered.length > 0
                    ? (prev - 1 + filtered.length) % filtered.length
                    : 0,
                );
              } else if (e.key === "Enter") {
                e.preventDefault();
                runItem(filtered[selectedIndex]);
              }
            }}
            placeholder={t(
              "botsTheme.commandPalette.placeholder",
              "搜索专家、会话、设置或操作…",
            )}
            className="h-7 flex-1 border-0 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
          />
          <kbd className="rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
            ESC
          </kbd>
        </div>

        <div className="max-h-[min(420px,62vh)] overflow-y-auto p-1.5">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-xs text-muted-foreground">
              {t("botsTheme.commandPalette.empty", "没有找到匹配项")}
            </div>
          ) : (
            <div className="flex flex-col gap-0.5">
              {filtered.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={() => runItem(item)}
                  className={cn(
                    "flex w-full cursor-pointer items-center gap-2.5 rounded-lg border-0 px-3 py-2 text-left text-xs transition-colors",
                    idx === selectedIndex
                      ? "bg-accent text-foreground"
                      : "bg-transparent text-foreground/85 hover:bg-accent/60",
                  )}
                >
                  <span className="shrink-0 text-muted-foreground">
                    {item.icon}
                  </span>
                  <span className="min-w-0 flex-1 truncate font-medium">
                    {item.label}
                  </span>
                  {item.subtitle && (
                    <span className="max-w-[180px] shrink-0 truncate text-[11px] text-muted-foreground">
                      {item.subtitle}
                    </span>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
