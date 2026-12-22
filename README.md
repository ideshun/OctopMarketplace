# Octop Marketplace

[中文版](./README_CN.md)

Community catalog of experts, plugins, and themes for [Octop](https://github.com/TencentCloud/Octop).

Octop installs experts, skills, plugins, and themes from this catalog. The Octop wheel does not ship these packages, and Octop does not read this tree at startup.

```text
experts/    one directory per expert; skills live in skills/<name>/
plugins/    one directory per plugin (plugin.yaml + main.py)
themes/     one directory per theme (source and how to build it; theme.json)
```

There is no separate skill directory. A skill is the `skills/<name>/SKILL.md` package inside its expert.

## Add an expert

```text
experts/<id>/
├── manifest.json    # id matches the directory name; label and description in zh and en
├── SOUL.md
├── avatar.png       # or avatar.jpg
└── skills/<name>/
    └── SKILL.md
```

Put the portrait in that expert directory and name it `avatar.png` or `avatar.jpg`. If `manifest.json` has `icon_url`, set it to that same filename. The publisher copies this file next to the expert zip.

- Draw it at 128×128.
- Use PNG for a flat illustration and JPG for a photo-like portrait.
- JPG and PNG only. Do not commit SVG, AVIF, WebP, or a remote image URL.
- Do not put the portrait in `assets/avatars/` or `.octop/`.

## Add a plugin

```text
plugins/<id>/
├── plugin.yaml      # id matches the directory name
├── main.py
└── icon.svg         # optional
```

`plugin.yaml` needs `id`, `version`, `name`, `description`, `entry`, and `kind`.

## Add a theme

A theme is a complete frontend (not a CSS skin). Commit the source and a `package.json` manifest that records how to build it, the same way a DSH plugin manifest records its package. Leave build output out of the repository. After a local build, Octop loads `theme.json`. A working example is `themes/theme-starter/`.

```text
themes/<id>/
├── package.json       # manifest: name, version, scripts.build, files
├── theme.json         # Octop runtime manifest; id matches the directory
├── preview.png        # optional: png, jpg, webp, gif, or svg
└── src/               # source listed in package.json "files"
```

```json
{
  "name": "my-theme",
  "version": "1.0.0",
  "private": true,
  "description": "A custom Octop frontend.",
  "scripts": {
    "build": "vite build"
  },
  "files": ["src", "theme.json", "preview.png"]
}
```

- `name` matches the directory and `theme.json` `id`. `version` matches `theme.json` `version`.
- `scripts.build` is the build. It writes `index.html` into the directory named by `theme.json` `entry` (usually `"dist"`). Put the toolchain config next to the source and list it in `files` when the command needs it.
- `files` lists source and the manifests. Leave `dist/` and `node_modules/` out of `files` and out of the commit.
- Put `theme.json` and `preview` next to the build output, not inside it.
- `theme.json` needs `id`, `name`, `version`, and `entry`. Optional: `author`, `description`, `min_octop_version`, `preview`.
- Do not use id `default` (reserved for the built-in dashboard).

## Contributing

Pull requests are welcome. Experts, plugins, themes, skills, translations, and fixes all belong here.

1. Fork this repository and branch from `main`.
2. Add or update one expert, plugin, or theme. Keep the directory name equal to its `id`.
3. Write user-facing copy in both Chinese and English when the format has `zh` and `en` fields.
4. Leave secrets, tokens, and private data out. Keep a license file inside a package when you are not the one who can relicense it.
5. Open a pull request against `main` and say what the package does and how you checked it.

Review looks at whether the package matches the layout above, whether the description matches what it actually does, and whether the diff stays limited to that package.

## Publish

A merge into `master` or `main` builds `octop/market/`, uploads it to COS, then refreshes the CDN directories with [PurgePathCache](https://cloud.tencent.com/document/product/228/37871). Zip files, icons, and `meta.json` go up before the two `index.json` files. Secrets are listed in `.github/workflows/publish-market.yml`.
