export {
  ComposerBridgeProvider,
  useComposerBridge,
  useComposerBridgeOptional,
  OCTOP_WORKSPACE_PATHS_MIME,
  hasWorkspacePathsDrag,
  parseDraggedPaths,
  serializeDraggedPaths,
  type ComposerBridgeContextValue,
  type ComposerQuoteSnippet,
} from "./ComposerBridgeContext";
export {
  appendFileMentions,
  appendPlainText,
  appendQuoteSnippet,
  appendSkillSlash,
  formatQuoteSnippetBlock,
  normalizeUniqueWorkspacePaths,
  normalizeWorkspaceMentionPath,
} from "./composerUtils";
export {
  computeIntersectingKeys,
  computeRangeSelection,
  toggleSelectionKey,
  useMarqueeSelection,
  type MarqueeRect,
  type SelectableItemRect,
  type UseMarqueeSelectionOptions,
  type UseMarqueeSelectionResult,
} from "./useMarqueeSelection";
export { MarqueeOverlay } from "./MarqueeOverlay";
export {
  SelectionActionBar,
  type SelectionActionBarProps,
} from "./SelectionActionBar";
export {
  FileContextMenu,
  useContextMenuState,
  type ContextMenuState,
  type FileContextMenuItem,
  type FileContextMenuProps,
} from "./FileContextMenu";
export {
  SelectionQuotePopover,
  type SelectionQuotePopoverProps,
} from "./SelectionQuotePopover";
