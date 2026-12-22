# Octop Marketplace

[English](./README.md)

[Octop](https://github.com/TencentCloud/Octop) 的社区专家、插件与主题目录。

Octop 从这里安装专家、技能、插件和主题。这些包不打进 Octop 的安装包，Octop 启动时也不会读取这棵目录。

```text
experts/    每个专家一个目录；技能在 skills/<name>/
plugins/    每个插件一个目录（plugin.yaml + main.py）
themes/     每个主题一个目录（源码和构建方式；theme.json）
```

没有单独的技能目录。一份技能就是所属专家里的 `skills/<name>/SKILL.md`。

## 新增专家

```text
experts/<id>/
├── manifest.json    # id 与目录名一致；label、description 同时写 zh 和 en
├── SOUL.md
├── avatar.png       # 或 avatar.jpg
└── skills/<name>/
    └── SKILL.md
```

头像放在该专家自己的目录里，文件名用 `avatar.png` 或 `avatar.jpg`。`manifest.json` 如果有 `icon_url`，就写成同一个文件名。发布时会把这张图复制到专家 zip 旁边。

- 尺寸 128×128。
- 扁平插画用 PNG，照片风格的人像用 JPG。
- 只接受 JPG 和 PNG。不要提交 SVG、AVIF、WebP，也不要写远程图片地址。
- 不要放在 `assets/avatars/` 或 `.octop/`。

## 新增插件

```text
plugins/<id>/
├── plugin.yaml      # id 与目录名一致
├── main.py
└── icon.svg         # 可选
```

`plugin.yaml` 至少要有 `id`、`version`、`name`、`description`、`entry`、`kind`。

## 新增主题

主题是一套完整前端，不是换肤样式。只提交源码，以及一份写明构建方式的 `package.json` 清单。构建产物不入库。本地构建之后，Octop 读取 `theme.json`。现成示例在 `themes/theme-starter/`。

```text
themes/<id>/
├── package.json       # 清单：name、version、scripts.build、files
├── theme.json         # Octop 运行时清单；id 与目录名一致
├── preview.png        # 可选：png、jpg、webp、gif、svg
└── src/               # package.json 的 files 里点名的源码
```

```json
{
  "name": "my-theme",
  "version": "1.0.0",
  "private": true,
  "description": "自定义 Octop 前端。",
  "scripts": {
    "build": "vite build"
  },
  "files": ["src", "theme.json", "preview.png"]
}
```

- `name` 与目录名、`theme.json` 的 `id` 一致。`version` 与 `theme.json` 的 `version` 一致。
- `scripts.build` 就是构建方式。它把 `index.html` 写到 `theme.json` 的 `entry`（通常为 `"dist"`）。构建命令依赖的配置和源码放在一起，并写进 `files`。
- `files` 只列源码和清单。`dist/`、`node_modules/` 不写进 `files`，也不提交。
- `theme.json` 和 `preview` 放在构建输出旁边，不要放进输出目录。
- `theme.json` 至少要有 `id`、`name`、`version`、`entry`。可选：`author`、`description`、`min_octop_version`、`preview`。
- 不要使用 id `default`（内置控制台保留）。

## 参与贡献

欢迎提 Pull Request。新的专家、插件、主题、技能、翻译和勘误都可以放在这里。

1. Fork 本仓库，从 `main` 拉分支。
2. 新增或修改一个专家、插件或主题。目录名要和它的 `id` 一致。
3. 格式里有 `zh` / `en` 字段时，面向用户的文案两种语言都写。
4. 不要提交密钥、令牌或私人数据。内容不是你能改许可的，请在该包里保留原来的 license 文件。
5. 向 `main` 提 Pull Request，说明这个包做什么、你怎么验证过。

评审会看目录是否符合上面的结构、描述是否和实际行为一致，以及改动是否只落在这个包里。

## 发布

合并到 `master` 或 `main` 后，工作流会生成 `octop/market/`，上传到 COS，再用 [PurgePathCache](https://cloud.tencent.com/document/product/228/37871) 刷新 CDN 目录。zip、图标和 `meta.json` 先上传，两个 `index.json` 最后上传。密钥写在 `.github/workflows/publish-market.yml` 的说明里。
