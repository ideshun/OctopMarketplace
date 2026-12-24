<p align="center">
  <strong>Octop Bots Pro Theme</strong>
</p>

<p align="center">
  <b>English</b> · <a href="README_CN.md">中文</a>
</p>

A shadcn-crafted **three-column Bots workspace theme** for Octop, focused on experts and 100% aligned with the Octop console UI.

- **Left** — expert sidebar with per-expert session trees, pinning, forking, renaming, live work-status badges, and a persistent active-session row even when experts are collapsed.
- **Center** — chat stage with streaming process blocks (decision / tool / reasoning), turn timelines, and a composer aligned pixel-perfect with message avatars at any width.
- **Right** — inspector panel (files / git / terminal / trajectory) with plain inspector-style headers; rail panel switches replace instead of accumulating tabs.
- Adaptive everywhere: composer context tags degrade through three fit tiers (full → icon stack → icon-only model chip) by tag count and measured width; model picker and usage pills collapse to icons on narrow columns.
- Full settings console modal, zh/en i18n across the shell, and a far-right feature rail for quick access.

![preview](preview.svg)

![chat stage](docs/screenshot-chat.png)

## Install

Requires Node.js >= 20 and a running Octop server (default port 8088).

```bash
git clone https://github.com/ideshun/octop-theme-bots.git
cd octop-theme-bots
npm install
npm run build
```

Then copy the theme directory (with `theme.json`, `preview.svg`, and the built `dist/`) into your Octop themes directory:

```bash
mkdir -p ~/.octop/themes
cp -R . ~/.octop/themes/bots-pro
```

Open Octop → Settings → Themes, click **Use** on _Octop Bots Pro_, and refresh.

> Also being submitted to the [OctopMarketplace](https://github.com/jubaoliang/OctopMarketplace) themes catalog.

## Develop

```bash
npm run dev        # Vite dev server; /api and /ws proxy to 127.0.0.1:8088
npm run typecheck  # tsc -b
npm run test       # vitest
```

The workspace has two packages: `packages/app` (the frontend) and
`packages/ui` (shared shadcn-style components, published as `@octop/ui`).

### Marketplace snapshot

`npm run export:market` writes an npm-workspaces snapshot to `market-export/`:
pnpm catalog versions resolved to exact versions, tests and build output
stripped, upstream directory rules validated. Verify it with plain npm:

```bash
cd market-export && npm install && npm run build
```

## Layout

```
packages/app/    React frontend (Vite + Tailwind v4)
packages/ui/     Shared UI kit (@octop/ui)
scripts/         Preview sync, zip packaging, marketplace export
theme.json       Octop runtime manifest
preview.svg      Theme preview image
```

`npm run build` writes `index.html` and assets into `dist/`, which matches
the `entry` declared in `theme.json`. Build output is not committed.

## Compatibility

|                 |                                              |
| --------------- | -------------------------------------------- |
| Octop           | >= 1.0.3 (`min_octop_version`)               |
| Node.js         | >= 20                                        |
| Package manager | pnpm >= 12 < 13 (dev) / npm (snapshot build) |

## Contact

- QQ & WeChat: 1209278955
- QQ Group: 967323892

## License

[MIT](LICENSE)
