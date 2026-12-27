import {
  createContext,
  useContext,
  type MutableRefObject,
  type ReactNode,
  type RefObject,
} from "react";
import type { OctopAgent } from "../../context/AgentContext";
import type { Session } from "../../pages/Chat/hooks/useSessions";
import type { ChatInputHandle } from "../../pages/Chat/components/ChatInput";
import type { TodoListItem } from "../../utils/parseWriteTodos";
import type { LocalSettingsTab } from "../hooks/useBotsModalRoute";
import type {
  DockTab,
  DockTabId,
} from "../../pages/Chat/hooks/useChatDockPanel";
import type { DisplayEnvironment } from "../../api/types/browser";
import type { ChatDockAddTabHandlers } from "../../pages/Chat/components/ChatDockPanel";
import type { PanelMode } from "../../components/BrowserWorkspace";

export type InspectorPanelId =
  | "info"
  | "artifacts"
  | "todos"
  | "workspace"
  | "plugins"
  | "skills"
  | "channels"
  | "git"
  | "browser"
  | "terminal"
  | "trajectory";

export const DOCK_BACKED_PANELS = new Set<InspectorPanelId>([
  "artifacts",
  "workspace",
  "git",
  "browser",
  "terminal",
  "trajectory",
]);

export type BotCreateDrawerKind =
  | "template"
  | "blank"
  | "team"
  | "super-team"
  | "managed";

export interface BotsDockBridgeProps {
  isMobile: boolean;
  dockOpen: boolean;
  dockMode: PanelMode;
  agentId: string;
  filePaths: Array<string | { path: string; agentId?: string }>;
  agentNameById?: Record<string, string>;
  openTabs: DockTab[];
  activeTabId: DockTabId | null;
  onSelectTab: (id: DockTabId) => void;
  onCloseTab: (id: DockTabId) => void;
  onOpenFile: (path: string, agentId?: string | null) => void;
  onOpenGitHistory?: () => void;
  browserEnvironment: DisplayEnvironment;
  bridgeConnectionId?: string | null;
  threadId?: string | null;
  isStreamingTurn?: boolean;
  onModeChange: (mode: PanelMode) => void;
  onClose: () => void;
  addTab?: ChatDockAddTabHandlers;
}

export interface BotsChatStageBridge {
  resolvedAgentId: string | null;
  activeAgent: OctopAgent | null;
  activeThreadId: string | null;
  sessions: Session[];
  sessionsLoading?: boolean;
  agentChatReady: boolean;
  sharedExpertViewer: boolean;
  canTerminal: boolean;
  trajectoryEnabled: boolean;
  artifactCount: number;
  todoItems: TodoListItem[];
  todoLive: boolean;
  browserSessionId: string | null;
  browserSessionState: string | null;
  browserControlOwner: string | null;
  composerRef: RefObject<ChatInputHandle | null>;
  dockProps: BotsDockBridgeProps | null;
  openDockPanel: (panel: InspectorPanelId) => void;
  onSelectSession: (sessionId: string, agentId: string) => void;
  onSelectAgent: (agentId: string) => void;
  onNewChatWithAgent: (agentId: string) => void;
  onRenameSession: (sessionId: string, title: string) => void;
  onPinSession: (sessionId: string, pinned: boolean) => void;
  onForkSession: (sessionId: string, agentId?: string | null) => void;
  onDeleteSession: (
    sessionId: string,
    compact: boolean,
  ) => void | Promise<boolean | null | void>;
  onShareSession?: (sessionId: string, agentId?: string | null) => void;
  forkDisabled?: boolean;
  forkDisabledHint?: string;
}

export interface BotsWorkspaceContextValue {
  // Layout & Responsive state
  isMobile: boolean;
  isCompactDesktop: boolean; // < 1280px
  sidebarWidth: number;
  setSidebarWidth: (width: number, persist?: boolean) => void;
  sidebarCollapsed: boolean;
  setSidebarCollapsed: (collapsed: boolean) => void;
  mobileSidebarOpen: boolean;
  setMobileSidebarOpen: (open: boolean) => void;

  // Col 3 Inspector & Col 4 Feature Rail
  inspectorOpen: boolean;
  setInspectorOpen: (open: boolean) => void;
  activeInspectorPanel: InspectorPanelId;
  openInspectorPanel: (
    panel: InspectorPanelId,
    opts?: { syncDock?: boolean },
  ) => void;
  toggleInspectorPanel: (panel: InspectorPanelId) => void;
  inspectorWidth: number;
  setInspectorWidth: (width: number, persist?: boolean) => void;

  // Settings Console Modal
  settingsModalOpen: boolean;
  localSettingsTab: LocalSettingsTab | null;
  openLocalSettings: (tab: LocalSettingsTab) => void;
  openSettingsRoute: (
    path: string,
    opts?: { collapseModalNav?: boolean },
  ) => void;
  /** 递增计数：Dashboard 左栏点击「应用」时请求设置弹窗自动收起左侧导航 */
  modalNavCollapseKey: number;
  closeSettingsModal: () => void;
  lastChatPath: string;

  // Command Palette
  commandPaletteOpen: boolean;
  setCommandPaletteOpen: (open: boolean) => void;

  // Bot Create / Edit Drawers
  openCreateBotDrawer: (kind: BotCreateDrawerKind) => void;
  openEditBotDrawer: (agent: OctopAgent) => void;

  // Primary Bot
  primaryAgentId: string | null;
  setPrimaryAgentId: (agentId: string | null) => void;
  togglePrimaryAgent: (agentId: string) => void;
  isPrimaryBot: (agentId: string | null | undefined) => boolean;

  // Accordion state (shared with Command Palette & Sidebar)
  allBotsCollapsed: boolean;
  toggleCollapseAllBots: () => void;

  // Live Chat Stage Bridge (populated by BotsChatStage via BotsChatStageContext)
  chatStageRef: MutableRefObject<BotsChatStageBridge | null>;
  registerChatStage: (bridge: BotsChatStageBridge | null) => void;
}

const BotsWorkspaceContext = createContext<BotsWorkspaceContextValue | null>(
  null,
);
const BotsChatStageContext = createContext<BotsChatStageBridge | null>(null);

export function BotsWorkspaceProvider({
  value,
  chatStage = null,
  children,
}: {
  value: BotsWorkspaceContextValue;
  chatStage?: BotsChatStageBridge | null;
  children: ReactNode;
}) {
  return (
    <BotsWorkspaceContext.Provider value={value}>
      <BotsChatStageContext.Provider value={chatStage}>
        {children}
      </BotsChatStageContext.Provider>
    </BotsWorkspaceContext.Provider>
  );
}

export function useBotsWorkspace(): BotsWorkspaceContextValue {
  const ctx = useContext(BotsWorkspaceContext);
  if (!ctx) {
    throw new Error(
      "useBotsWorkspace must be used inside BotsWorkspaceProvider",
    );
  }
  return ctx;
}

export function useBotsWorkspaceOptional(): BotsWorkspaceContextValue | null {
  return useContext(BotsWorkspaceContext);
}

/**
 * Subscribe to the live chat stage bridge published by `BotsChatStage`.
 * Kept in its own context so `ChatPage` and shell-only controls never
 * re-render when `registerChatStage` publishes updated chat state.
 */
export function useBotsChatStage(): BotsChatStageBridge | null {
  return useContext(BotsChatStageContext);
}
