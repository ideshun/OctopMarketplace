import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  type ReactNode,
} from "react";
import { useTranslation } from "react-i18next";
import { message } from "@/utils/message";
import type { ComposerQuoteSnippet } from "../../pages/Chat/components/ChatInput";
import { useBotsWorkspace } from "../shell/BotsWorkspaceContext";
import {
  OCTOP_WORKSPACE_PATHS_MIME,
  hasWorkspacePathsDrag,
  normalizeUniqueWorkspacePaths,
  parseDraggedPaths,
  serializeDraggedPaths,
} from "./composerUtils";

export {
  OCTOP_WORKSPACE_PATHS_MIME,
  hasWorkspacePathsDrag,
  parseDraggedPaths,
  serializeDraggedPaths,
};
export type { ComposerQuoteSnippet };

export interface ComposerBridgeContextValue {
  /** Normalize workspace paths and insert `@path` mentions without overwriting draft. */
  addFiles: (paths: readonly string[]) => number;
  /** Insert a code/text quote snippet with path & optional line range. */
  addQuote: (snippet: ComposerQuoteSnippet) => boolean;
  /** Insert a `/skill-slug ` slash token into the composer. */
  addSkill: (slug: string) => boolean;
  /** Non-destructively append a plain-text prompt/follow-up into the composer. */
  addText: (text: string) => boolean;
  /** Open a workspace/config file in the Col 3 preview dock. */
  openFilePreview: (path: string, agentId?: string | null) => void;
  /** Focus the center chat composer textarea. */
  focusComposer: () => void;
}

const ComposerBridgeContext = createContext<ComposerBridgeContextValue | null>(
  null,
);

export function ComposerBridgeProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const { chatStageRef } = useBotsWorkspace();

  const addFiles = useCallback(
    (paths: readonly string[]) => {
      const clean = normalizeUniqueWorkspacePaths(paths);
      if (clean.length === 0) return 0;
      const composer = chatStageRef.current?.composerRef.current;
      if (!composer) return 0;
      composer.insertFileMentions(clean);
      message.success(
        t("botsTheme.composer.addedFilesToast", {
          count: clean.length,
          defaultValue: "已添加 {{count}} 个文件到输入框",
        }),
      );
      return clean.length;
    },
    [chatStageRef, t],
  );

  const addQuote = useCallback(
    (snippet: ComposerQuoteSnippet) => {
      const trimmed = snippet.text.trim();
      if (!trimmed) return false;
      const composer = chatStageRef.current?.composerRef.current;
      if (!composer) return false;
      composer.insertQuoteSnippet({
        ...snippet,
        text: trimmed,
      });
      message.success(
        t("botsTheme.composer.addedQuoteToast", "已引用片段到输入框"),
      );
      return true;
    },
    [chatStageRef, t],
  );

  const addSkill = useCallback(
    (slug: string) => {
      const trimmed = slug.trim().replace(/^\/+/, "");
      if (!trimmed) return false;
      const composer = chatStageRef.current?.composerRef.current;
      if (!composer) return false;
      composer.insertSkillSlash(trimmed);
      message.success(
        t("botsTheme.composer.addedSkillToast", {
          slug: trimmed,
          defaultValue: "已插入技能 /{{slug}}",
        }),
      );
      return true;
    },
    [chatStageRef, t],
  );

  const addText = useCallback(
    (text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return false;
      const composer = chatStageRef.current?.composerRef.current;
      if (!composer) return false;
      if (composer.insertPlainText) {
        composer.insertPlainText(trimmed);
      } else {
        composer.insertQuoteSnippet({ text: trimmed });
      }
      message.success(
        t("botsTheme.composer.addedToInputToast", "已添加到输入框"),
      );
      return true;
    },
    [chatStageRef, t],
  );

  const openFilePreview = useCallback(
    (path: string, agentId?: string | null) => {
      const stage = chatStageRef.current;
      if (!stage?.dockProps) return;
      stage.dockProps.onOpenFile(path, agentId ?? stage.resolvedAgentId);
    },
    [chatStageRef],
  );

  const focusComposer = useCallback(() => {
    chatStageRef.current?.composerRef.current?.focusComposer();
  }, [chatStageRef]);

  const value = useMemo<ComposerBridgeContextValue>(
    () => ({
      addFiles,
      addQuote,
      addSkill,
      addText,
      openFilePreview,
      focusComposer,
    }),
    [addFiles, addQuote, addSkill, addText, openFilePreview, focusComposer],
  );

  return (
    <ComposerBridgeContext.Provider value={value}>
      {children}
    </ComposerBridgeContext.Provider>
  );
}

export function useComposerBridge(): ComposerBridgeContextValue {
  const ctx = useContext(ComposerBridgeContext);
  if (!ctx) {
    throw new Error(
      "useComposerBridge must be used inside ComposerBridgeProvider",
    );
  }
  return ctx;
}

export function useComposerBridgeOptional(): ComposerBridgeContextValue | null {
  return useContext(ComposerBridgeContext);
}
