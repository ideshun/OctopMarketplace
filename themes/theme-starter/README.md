# Octop Theme Starter

最小可运行的 Octop 主题。仓库里只放源码；`npm run build` 把 `index.html` 写到 `dist/`。Octop 读取旁边的 `theme.json`。

## 构建

```bash
cd themes/theme-starter
npm install
npm run build
```

`npm run dev` 会把 `/api` 和 `/ws` 代理到 `http://127.0.0.1:8088`。开发端口不读 Octop 的 `config.json`。装好的主题以 `octop run` 提供的页面为准。

## 安装

构建完成后，把主题根目录拷到 `~/.octop/themes/theme-starter/`。目录里要有 `theme.json`、`preview.svg` 和 `dist/`。

```bash
mkdir -p ~/.octop/themes/theme-starter
cp theme.json preview.svg ~/.octop/themes/theme-starter/
rm -rf ~/.octop/themes/theme-starter/dist
cp -R dist ~/.octop/themes/theme-starter/
```

打开 **应用设置 → 主题**（`/admin/advanced?tab=themes`），对 **Octop Theme Starter** 点 **使用**，然后刷新 `http://127.0.0.1:8088/`。

切回默认主题：把 `~/.octop/config.json` 的 `"theme"` 改成 `"default"`，或以 `OCTOP_THEME=default` 启动。

## English

A minimal Octop theme. This directory keeps source only. `npm run build` writes `index.html` into `dist/`. Octop loads `theme.json` next to that output.

```bash
cd themes/theme-starter
npm install
npm run build
```

Copy the theme root to `~/.octop/themes/theme-starter/`, including `theme.json`, `preview.svg`, and `dist/`. Then open **Application Settings → Themes**, choose **Use**, and refresh `http://127.0.0.1:8088/`.
