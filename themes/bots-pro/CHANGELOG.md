# Changelog

All notable changes to this theme are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
adheres to Semantic Versioning.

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
