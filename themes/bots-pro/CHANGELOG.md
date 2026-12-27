# Changelog

All notable changes to this theme are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
adheres to Semantic Versioning.

## [0.1.4] - 2026-12-28

### Added

- Support for `openai-compatible` media generation providers (`mediaGeneration.ts`, `PROVIDER_LOGOS`, `MediaGeneration/index.tsx`, `zh.json`/`en.json`), including optional API keys, `http://` self-hosted endpoints, persisted candidate model lists (`image_models`/`video_models`/`three_d_models`), and inline provider test status with elapsed time inside the configuration modal.
- Dedicated `BotsChatStageContext` (`useBotsChatStage()`) split out of `BotsWorkspaceContext` so live chat stage updates no longer re-render `ChatPage` or shell-only controls.
- Compact `GlobalErrorBoundary` isolation around `BotsChatStage` and `BotsInspectorSlot` so a single-pane render error cannot take down the rest of the workspace or `SettingsConsoleModal`.
- Regression tests in `controls.autocomplete.test.tsx`, `DecisionSettingsPanel.test.tsx`, `provider.test.ts`, `select.search.test.tsx`, and `index.providerDraft.test.ts`.

### Changed

- Stabilized `useChatNavigation` (`resetNavForAgentSwitch` / `markInitialNavDone` wrapped in `useCallback`) and `Chat/index.tsx` (`EMPTY_TODO_ITEMS`) to eliminate redundant `registerChatStage` updates.
- Skipped no-op `setButtonStyle` state updates in `useToolUiDockButtonStyle` when `ResizeObserver` reports unchanged coordinates.

### Fixed

- Fixed React 19 void-element crash (`input is a void element tag`) when opening Decision Model edit drawers (`JEV`, `Microsoft`, `Custom`): `AutoComplete` now filters all non-DOM props, clones custom child inputs (`<Input />`) cleanly via `cloneElement` to preserve their full props and handlers, adds `aria-invalid`/`status` error borders and `Escape` dismissal, and guards `TimePicker` against `children` forwarding.
- Fixed single-select `Select showSearch` interaction (`select.tsx`): hides the underlying label span while searching, displays the selected option as placeholder, stops leaking non-matching selected values into filtered results, and prevents clicking inside the active search input from closing the dropdown.
- Hardened `providerApi.listResolvedModels`, `bridgeApi.listResolvedModels`, and `useChatComposerResources` against malformed non-array `/api/providers/resolved` payloads by rejecting invalid responses (preventing both runtime crashes and accidental clearing of saved thread model overrides).
- Added strict payload normalization (`isPresetId` + `normalizeDecisionSettings`) and separated server save from local state hydration in `DecisionSettingsPanel` so malformed responses neither crash the page nor misreport a successful save as failed.
- Updated `AssistantProcessSummary.test.tsx` for `keepMounted={hasOpened}` (`not.toBeVisible()` + `aria-expanded="false"`) and fixed async race conditions in `Overview.test.tsx` and `ProfileOverview.test.tsx`.

## [0.1.3] - 2026-12-25

### Added

- GitHub entry button (`https://github.com/TencentCloud/Octop`) at the end of the left-sidebar quick-action utility deck (`BotsSidebarFooter`), reusing `t("account.projectUrl", "GitHub")` with matching tooltip and hover styling.
- Localized required validation messages (`providerTypeRequired`, `displayNameRequired`, `imageModelRequired`, `videoModelRequired`, `threeDModelRequired`) for media generation settings in `zh.json` and `en.json`.
- Regression tests in `packages/app/src/ui/components/form.validation.test.tsx` covering `validateFields()` before blur, clearing a required `Select`, and `setFields()` error set/clear behavior.

### Changed

- Aligned the running `trace-title` shimmer text vertically with surrounding icons in `AssistantProcessSummary`, `reasoning.tsx`, and `GeneratingIndicator`, and tightened spacing above the generating indicator.
- Made expanded reasoning headers and their expert avatars stick to the top of `.messageList` while scrolling (returning cleanly to the block header on collapse) and enabled lazy persistent mounting (`keepMounted={hasOpened}`) to avoid expensive remounts.
- Moved `ToolContent` padding and top border into an inner `data-slot="ai-tool-content-inner"` container and shortened its collapse transition to `150ms ease-out` (with `[contain:layout_style]` on reasoning content) to avoid height jumps on collapse.
- Split the shared `saving` boolean in `MediaGeneration` into per-action `savingAction` (`"routing"`, `"provider"`, `toggle:<id>`, `delete:<id>`) so saving a provider no longer spins the "Save routing" button or unrelated card switches.

### Fixed

- Fixed site-wide `Form` validation errors staying hidden after programmatic `validateFields()` or `setFields()` calls (`form.tsx` switched to `mode: "onChange"`, removed the `isTouched`/`isSubmitted` display gate, cleared errors on `errors: []`, added `getFieldState` fallback, and merged `onBlur` in `cloneChildWithProps`).
- Fixed `aria-invalid` error styling and prop forwarding (`id`, `onBlur`, `onKeyDown`, `aria-invalid`, `aria-describedby`) across `Select`, `@octop/ui` `Input`, `Input` decorations, `InputNumber`, `DatePicker`/`RangePicker`, and `MediaGeneration` `ModelSelector` (including base-field-only validation for fetching models / credential tests and `scrollToField`).
- Fixed stationary loading spinners by adding `animate-spin motion-reduce:animate-none` to `Button`'s `LoadingIcon` and to four `<Loader2>` indicators in `ChannelCard`, `ProfileOverview`, and `ProviderConfigModal`.
- Replaced invalid Tailwind v4 `group-[]/` variants across 7 components (`AssistantTurnView`/`MessageBubble`, `ContextChip`/`skillChipIcon`, `MinimalAgentSessionNav`/`ExpertNavActions`, `SearchablePickerPanel`, `ConversationModePicker`, `SessionModeMenu`, `ChatInputActionsRow`) with native `in-data-[...]` and `in-[.chat-plus-flyout-panel]:`, removing the unintended `24px` bottom margin on assistant turn bubbles.

## [0.1.2] - 2026-12-25

### Added

- Desktop left-sidebar collapse/expand controls (`PanelLeftClose` / `PanelLeftOpen`), safe-area mobile header with close button, segmented 5-tab filter track with unread dot, and "Show more sessions" pagination (`THREAD_EXPANDED_LIMIT = 50`).
- Vertical tree spine (`border-l`) under the 32px expert avatar axis for child threads, plus `← Back` breadcrumb navigation in `ChatDockPanel` plain-header sub-documents (`file`, `turnDiff`, `knowledge`, `toolUi`, `gitHistory`).
- 44px far-right feature rail (`w-11`) with a top 44x44 inspector toggle aligned to the global header datum line, standalone Default Model row and `2x2` Bento capabilities grid in `ExpertInfoPanel`, and segmented filters in `TodosInspectorPanel` / `CapabilitiesQuickPanels`.

### Changed

- Applied a subtle two-tier surface contrast (`#ffffff`/`#111113` stage vs `#fafafa`/`#141417` sidebars and feature rail) across desktop, inspector, and mobile drawers.
- Removed the redundant empty-state "Start a new chat" child row and empty tree spine under experts with zero sessions, and added background prefetch + a 220ms loading delay to eliminate expand flicker.
- Made the model picker "Auto" option a single-line compact row, widened the composer model pill (`260px`) and menu (`380px`), deduplicated the model chip inside collapsed connector popovers with an `@/ui` `Tooltip`, and refined the reasoning/tool summary row to `text-xs` (`12px`).
- Eliminated duplicate double headers/close buttons in `< 1280px` compact inspector drawers, cleared default browser margins on `Dialog`/`AlertDialog`/`Card` titles, and aligned dialog close buttons.

### Fixed

- Fixed a closed re-render loop in `ChatPageInner` (`openFileAtInShell` callbacks depending on the full `botsWorkspace` context) and `TurnFileChangeCard` `files/summary` request storms (`[msg]` fresh array allocations in `MessageList` + unguarded effect deps), which could saturate the browser HTTP/1.1 connection pool and leave plugin apps (such as Expert Workbench and Board) blank.
- Added startup eviction of residual default-dashboard Service Workers in `main.tsx` and a `1500ms` timeout guard in `bustServiceWorkerAndReload()` to prevent theme-switch refresh hangs.
- Fixed cross-expert session switching not refreshing the right-side trajectory/dock panel (auto-resync in `BotsInspectorSlot` + keyed `TrajectoryDrawer`), and fixed file/diff/citation previews being overwritten back to the file list (`syncDock: false`).
- Restored missing `<SheetFooter>` action buttons in `JobDrawer` and `JobDetailDrawer`, and guarded `ChatPageInner` against overwriting `activeAgentId` while `SettingsConsoleModal` is open.

## [0.1.1] - 2026-12-24

### Added

- Scrollable `CompactPanelTabStrip` inside the compact/mobile inspector drawer (`< 1280px`) with wheel-to-horizontal scrolling, scroll-step arrows, auto-scroll to active tab, and an integrated close button.
- Subtle vertical separator and bordered pill styling (`Cpu` + `ChevronDown`) for the composer model picker, matching adjacent toolbar buttons.
- Keyboard focus trap in `SettingsConsoleModal` and a `Brain` icon for the collapse-thinking menu item in `BotsChatHeader`.

### Changed

- Unified all `bots-theme` primitives onto `@octop/ui` (removed remaining `@/ui` imports across sidebar, inspector, chat header, composer strip, and settings panes) and mounted `<TooltipProvider delay={250}>` at the app shell root.
- Refined light and dark three-tier surface hierarchy (`--bots-sidebar-surface` / `--bots-stage-surface` / `--bots-inspector-surface` / `--bots-feature-surface`) for symmetric contrast across both modes.
- Reorganized the left sidebar header so collapse-all and new-expert icon actions sit compactly on the search row, freeing a dedicated full-width row for all five filter tabs with tighter tab-to-list spacing (`6px` vs `10px` from search).
- Upgraded sidebar and inspector drag-resize to zero-rerender CSS variable updates driven by `requestAnimationFrame` with `React.memo(BotsChatStage)` and `localStorage` persistence on drag end; capped inspector width at `520px` while preserving a minimum `480px` chat stage.
- Polished visual details across the shell: dual-mounted light/dark logos without theme-switch flicker, subtle active expert highlight, trailing thread pin indicator that fades cleanly for hover actions, borderless footer quick-action icons, flattened `ExpertInfoPanel` sections, refined `AccountSettingsPane` header/badge, and bottom-right `ScrollToBottomButton` placement on mobile.
- Unified composer toolbar action spacing to `gap-1` and removed press-shrink animations on toolbar/menu buttons (`Button`, `PromptInputButton`, `ChatInputActionsRow`).

### Fixed

- Fixed React #185 (`Maximum update depth exceeded`) crash when clicking `<MenuTrigger render={<Button />} />` actions (such as "New Expert" and session settings) by memoizing `mergedRef` in `@octop/ui` `Button`.
- Fixed left-sidebar top collapse/expand button so it toggles all enabled experts together (collapse all ↔ expand all) instead of only the active expert.
- Fixed chat message list scrollbar inconsistency and half-clipping when the right inspector is open by removing the legacy `10px` override (unifying on `5px`) and keeping resize handles strictly inside their own column bounds.
- Reduced redundant React re-renders and subscriptions in `BotsAppShell`, `BotsSidebar`, and `CompactPanelTabStrip` (`threadCacheRef`, memoized `handleCreateSuperTeam`, and `rAF`-throttled scroll sync).

## [0.1.0] - 2026-12-22

### Added

- Initial release of the Octop Bots Pro theme: a shadcn-crafted three-column
  Bots workspace (expert sidebar / chat stage / inspector panel) with a
  far-right feature rail for files, git, terminal, and trajectory.
- Adaptive composer tag tiers (model chip standalone, context stack
  collapse), compact-model toolbar, usage pill, and narrow-screen layouts.
- Dock panels with plain inspector-style headers; rail panel switches
  replace instead of accumulating tabs.
- Settings console modal with dashboard-driven nav collapse; i18n
  (zh/en) across the shell.
- Theme catalog metadata for the Octop marketplace (zh/en description).
