<p align="center">
  <strong>Octop Bots Pro 主题</strong>
</p>

<p align="center">
  <a href="README.md">English</a> · <b>中文</b>
</p>

基于 shadcn 打造的三栏式 Bots 工作台主题，把重点聚焦到专家，与 Octop 控制台界面 100% 对齐。

- **左栏** — 专家侧栏：每位专家独立的会话树，支持置顶、派生、重命名、实时工作状态徽标；专家折叠时当前会话仍然常显。
- **中栏** — 会话主舞台：决策 / 工具 / 推理流式过程块、轮次时间线，输入区与消息头像在任意宽度下像素级对齐。
- **右栏** — 检查器面板（文件 / Git / 终端 / 执行轨迹），纯标题风格面板头；切换快捷栏面板时替换而非累加标签。
- 处处自适应：输入区上下文标签按「数量 + 实测可用宽度」三档退化（全展开 → 图标栈 → 模型纯图标）；窄栏下模型按钮与用量 pill 自动收成图标。
- 设置中心弹窗、界面中英双语全覆盖、最右侧功能栏快速入口。

![预览](preview.svg)

![会话主舞台](docs/screenshot-chat.png)

## 安装

需要 Node.js >= 20 与运行中的 Octop 服务（默认端口 8088）。

```bash
git clone https://github.com/ideshun/octop-theme-bots.git
cd octop-theme-bots
npm install
npm run build
```

然后把主题目录（含 `theme.json`、`preview.svg` 与构建产物 `dist/`）复制到 Octop 主题目录：

```bash
mkdir -p ~/.octop/themes
cp -R . ~/.octop/themes/bots-pro
```

打开 Octop → 设置 → 主题，点击 _Octop Bots Pro_ 的「使用」，刷新页面即可。

> 同时正在向上游 [OctopMarketplace](https://github.com/jubaoliang/OctopMarketplace) 主题目录提交收录。

## 开发

```bash
npm run dev        # Vite 开发服务器；/api 与 /ws 代理到 127.0.0.1:8088
npm run typecheck  # tsc -b
npm run test       # vitest
```

工作区包含两个包：`packages/app`（前端）与 `packages/ui`（共享 shadcn 风格组件，包名 `@octop/ui`）。

### Marketplace 快照

`npm run export:market` 会在 `market-export/` 生成 npm workspaces 快照：pnpm catalog
版本固化为实际版本、剔除测试与构建产物、内置上游目录规则校验。用纯 npm 验证：

```bash
cd market-export && npm install && npm run build
```

## 目录结构

```
packages/app/    React 前端（Vite + Tailwind v4）
packages/ui/     共享 UI 组件库（@octop/ui）
scripts/         预览同步、zip 打包、marketplace 导出
theme.json       Octop 运行时清单
preview.svg      主题预览图
```

`npm run build` 会把 `index.html` 与资源写入 `dist/`，与 `theme.json` 声明的
`entry` 一致。构建产物不提交到仓库。

## 兼容性

|          |                                          |
| -------- | ---------------------------------------- |
| Octop    | >= 1.0.3（`min_octop_version`）          |
| Node.js  | >= 20                                    |
| 包管理器 | pnpm >= 12 < 13（开发）/ npm（快照构建） |

## 联系方式

- QQ & 微信：1209278955
- QQ 群：967323892

## 许可证

[MIT](LICENSE)
