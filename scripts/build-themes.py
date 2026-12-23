#!/usr/bin/env python3
"""Build theme packages under ``themes/`` into ``<out>/octop/market/themes/``.

Runs independently from ``scripts/build-market.py`` so theme builds do not block
plugins or experts. Each theme is isolated: a failure in one theme is recorded
in ``<out>/octop/market/.theme-build-failures.json`` without aborting other
themes. Call with ``--check-failures`` after uploading successful themes to fail
the CI job when any theme failed.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import zipfile
from datetime import datetime, timezone
from pathlib import Path

from env_file import load_env

CDN_BASE = "https://download.octop.cloud"
MARKET_ROOT = "octop/market"
FAILURES_FILENAME = ".theme-build-failures.json"

MAX_THEME_ZIP_BYTES = 100 * 1024 * 1024
MAX_THEME_ZIP_ENTRIES = 5000
MAX_THEME_UNCOMPRESSED_BYTES = 250 * 1024 * 1024
_THEME_ID_RE = re.compile(r"^[A-Za-z0-9._-]{1,64}$")
_PREVIEW_SUFFIXES = frozenset({".png", ".jpg", ".jpeg", ".webp", ".gif", ".svg"})
_PREVIEW_FALLBACK_NAMES = (
    "preview.png",
    "preview.jpg",
    "preview.jpeg",
    "preview.webp",
    "preview.gif",
    "preview.svg",
    "screenshot.png",
)
_DEFAULT_NODE_HEAP_FLAG = "--max-old-space-size=4096"


def main() -> int:
    repo_root = Path(__file__).resolve().parents[1]
    load_env(repo_root / ".env")
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--out",
        default=".",
        help="Directory that will contain octop/market/themes/. Default: this repository.",
    )
    parser.add_argument(
        "--themes",
        default="",
        help="Optional comma-separated theme slugs to build.",
    )
    parser.add_argument(
        "--skip-build",
        action="store_true",
        help="Skip npm ci / npm run build and package the existing entry directory.",
    )
    parser.add_argument(
        "--check-failures",
        action="store_true",
        help="Exit non-zero if a previous build recorded theme failures.",
    )
    args = parser.parse_args()

    out_root = Path(args.out)
    if not out_root.is_absolute():
        out_root = (repo_root / out_root).resolve()

    if args.check_failures:
        return check_failures(out_root / MARKET_ROOT / FAILURES_FILENAME)

    only = {item.strip() for item in args.themes.split(",") if item.strip()} or None
    entries, failures = build_all_themes(
        repo_root / "themes",
        out_root / MARKET_ROOT,
        only=only,
        skip_build=args.skip_build,
    )
    print(f"themes ok={len(entries)} failed={len(failures)}")
    print(out_root / MARKET_ROOT / "themes")
    return 0


def check_failures(failures_path: Path) -> int:
    if not failures_path.is_file():
        print("theme build failures: 0")
        return 0
    try:
        failures = json.loads(failures_path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        print(f"failed to read {failures_path}: {exc}", file=sys.stderr)
        return 1
    if not isinstance(failures, list) or not failures:
        print("theme build failures: 0")
        return 0
    print(f"theme build failures: {len(failures)}", file=sys.stderr)
    for item in failures:
        if isinstance(item, dict):
            slug = item.get("slug", "?")
            error = item.get("error", "")
            print(f"  - {slug}: {error}", file=sys.stderr)
        else:
            print(f"  - {item}", file=sys.stderr)
    return 1


def build_all_themes(
    themes_root: Path,
    market_root: Path,
    *,
    only: set[str] | None = None,
    skip_build: bool = False,
) -> tuple[list[dict[str, str]], list[dict[str, str]]]:
    """Build each valid theme independently and record failures without aborting."""
    market_root.mkdir(parents=True, exist_ok=True)
    themes_out = market_root / "themes"
    if themes_out.exists():
        remove_tree(themes_out)
    themes_out.mkdir(parents=True)

    failures_path = market_root / FAILURES_FILENAME
    entries: list[dict[str, str]] = []
    failures: list[dict[str, str]] = []

    if not themes_root.is_dir():
        print(f"themes directory not found under {themes_root}", file=sys.stderr)
        write_json(themes_out / "index.json", [])
        if failures_path.exists():
            failures_path.unlink()
        return entries, failures

    directories = sorted(
        (p for p in themes_root.iterdir() if p.is_dir() and not p.name.startswith(".")),
        key=lambda p: p.name.lower(),
    )
    for directory in directories:
        if only is not None and directory.name not in only:
            continue
        if not (directory / "theme.json").is_file():
            print(f"theme skip {directory.name}: no theme.json")
            continue
        try:
            entry = build_one_theme(directory, themes_out, skip_build=skip_build)
            entries.append(entry)
        except Exception as exc:
            message = str(exc).strip() or exc.__class__.__name__
            failures.append({"slug": directory.name, "error": message})
            print(f"theme FAILED {directory.name}: {message}", file=sys.stderr)
            if os.environ.get("GITHUB_ACTIONS", "").lower() == "true":
                single_line = message.replace("\r", " ").replace("\n", " ")
                print(f"::error::theme {directory.name}: {single_line}", file=sys.stderr)

    entries.sort(key=lambda item: item["slug"])
    write_json(themes_out / "index.json", entries)

    if failures:
        write_json(failures_path, failures)
    elif failures_path.exists():
        failures_path.unlink()

    return entries, failures


def build_one_theme(
    directory: Path,
    themes_out: Path,
    *,
    skip_build: bool = False,
) -> dict[str, str]:
    directory = directory.resolve()
    manifest = load_and_validate_manifest(directory)
    load_and_validate_package_json(directory, manifest)

    slug = manifest["id"]
    version = manifest["version"]
    entry_rel = manifest["entry"]

    if not skip_build:
        run_theme_build(directory)

    entry_dir = resolve_safe_dir(directory, entry_rel)
    if not entry_dir.is_dir():
        raise ValueError(f"entry directory '{entry_rel}' does not exist after build")
    if not (entry_dir / "index.html").is_file():
        raise ValueError(f"entry directory '{entry_rel}' is missing index.html")

    preview_src = find_preview_file(directory, manifest.get("preview", ""))

    version_dir = themes_out / slug / version
    version_dir.mkdir(parents=True, exist_ok=True)
    archive_path = version_dir / f"{slug}-{version}.zip"

    files_to_zip: list[Path] = [directory / "theme.json"]
    if preview_src is not None:
        files_to_zip.append(preview_src)
    files_to_zip.extend(list_entry_files(entry_dir))

    uncompressed_bytes = write_theme_zip(archive_path, directory, files_to_zip)
    stat = archive_path.stat()
    if stat.st_size > MAX_THEME_ZIP_BYTES:
        archive_path.unlink(missing_ok=True)
        raise ValueError(
            f"theme archive is {stat.st_size} bytes, over {MAX_THEME_ZIP_BYTES} bytes limit"
        )

    preview_url = ""
    if preview_src is not None:
        suffix = preview_src.suffix.lower()
        preview_filename = f"preview{suffix}"
        shutil.copyfile(preview_src, version_dir / preview_filename)
        preview_url = f"{CDN_BASE}/{MARKET_ROOT}/themes/{slug}/{version}/{preview_filename}"

    meta: dict[str, object] = {
        "id": slug,
        "version": version,
        "name": manifest["name"],
        "entry": entry_rel,
        "size_bytes": stat.st_size,
        "uncompressed_bytes": uncompressed_bytes,
        "file_count": len(files_to_zip),
        "sha256": sha256(archive_path),
        "updated_at": iso_from_mtime(max(p.stat().st_mtime for p in files_to_zip)),
    }
    for key in ("author", "description", "min_octop_version"):
        if manifest.get(key):
            meta[key] = manifest[key]
    if preview_url:
        meta["preview"] = preview_url

    write_json(version_dir / "meta.json", meta)
    print(
        f"theme {slug} {version} {stat.st_size} bytes "
        f"({uncompressed_bytes} uncompressed, {len(files_to_zip)} files)"
    )
    return {"slug": slug, "version": version}


def load_and_validate_manifest(directory: Path) -> dict[str, str]:
    manifest_path = directory / "theme.json"
    raw = json.loads(manifest_path.read_text(encoding="utf-8"))
    if not isinstance(raw, dict):
        raise ValueError("theme.json must contain a JSON object")

    theme_id = _require_str(raw, "id")
    if not _THEME_ID_RE.match(theme_id):
        raise ValueError(f"theme.json id {theme_id!r} is invalid")
    if theme_id == "default":
        raise ValueError("theme id 'default' is reserved")
    if theme_id != directory.name:
        raise ValueError(
            f"theme.json id {theme_id!r} does not match directory name {directory.name!r}"
        )

    name = _require_str(raw, "name")
    version = _require_str(raw, "version")
    if version in {".", ".."} or "/" in version or "\\" in version:
        raise ValueError(f"theme version must be one path segment, got {version!r}")

    entry = _require_str(raw, "entry")
    resolve_safe_dir(directory, entry)

    result = {
        "id": theme_id,
        "name": name,
        "version": version,
        "entry": entry,
    }
    for key in ("author", "description", "min_octop_version", "preview"):
        value = raw.get(key)
        if value is None:
            result[key] = ""
        elif isinstance(value, str):
            result[key] = value.strip()
        else:
            raise ValueError(f"theme.json field {key!r} must be a string")
    return result


def load_and_validate_package_json(directory: Path, manifest: dict[str, str]) -> dict[str, object]:
    pkg_path = directory / "package.json"
    if not pkg_path.is_file():
        raise ValueError("missing package.json")
    raw = json.loads(pkg_path.read_text(encoding="utf-8"))
    if not isinstance(raw, dict):
        raise ValueError("package.json must contain a JSON object")

    pkg_name = str(raw.get("name") or "").strip()
    if pkg_name != manifest["id"]:
        raise ValueError(
            f"package.json name {pkg_name!r} does not match theme id {manifest['id']!r}"
        )
    pkg_version = str(raw.get("version") or "").strip()
    if pkg_version != manifest["version"]:
        raise ValueError(
            f"package.json version {pkg_version!r} does not match theme.json version {manifest['version']!r}"
        )
    scripts = raw.get("scripts")
    build_script = scripts.get("build") if isinstance(scripts, dict) else None
    if not isinstance(build_script, str) or not build_script.strip():
        raise ValueError("package.json missing non-empty scripts.build")
    return raw


def run_theme_build(directory: Path) -> None:
    npm = shutil.which("npm")
    if not npm:
        raise RuntimeError("npm is not installed or is not on PATH")

    env = os.environ.copy()
    node_opts = env.get("NODE_OPTIONS", "").strip()
    if "--max-old-space-size" not in node_opts:
        env["NODE_OPTIONS"] = f"{node_opts} {_DEFAULT_NODE_HEAP_FLAG}".strip()

    install_cmd = [npm, "ci"] if (directory / "package-lock.json").is_file() else [npm, "install"]
    print(f"theme {directory.name}: running {' '.join(install_cmd[1:])}")
    run_cmd(install_cmd, cwd=directory, env=env)
    print(f"theme {directory.name}: running npm run build")
    run_cmd([npm, "run", "build"], cwd=directory, env=env)


def run_cmd(cmd: list[str], *, cwd: Path, env: dict[str, str]) -> None:
    result = subprocess.run(cmd, cwd=str(cwd), env=env, check=False, capture_output=True, text=True)
    if result.returncode != 0:
        tail = (result.stderr or result.stdout or "").strip().splitlines()[-15:]
        summary = " | ".join(line.strip() for line in tail if line.strip())
        raise RuntimeError(
            f"command '{' '.join(cmd)}' exited {result.returncode}"
            + (f": {summary}" if summary else "")
        )


def resolve_safe_dir(theme_dir: Path, relative: str) -> Path:
    text = relative.strip()
    if not text:
        raise ValueError("theme.json 'entry' must not be empty")
    raw = Path(text)
    if raw.is_absolute() or ".." in raw.parts:
        raise ValueError("theme.json 'entry' must be a relative path inside the theme directory")
    root = theme_dir.resolve()
    candidate = (root / raw).resolve()
    try:
        candidate.relative_to(root)
    except ValueError as exc:
        raise ValueError("theme.json 'entry' escapes the theme directory") from exc
    return candidate


def find_preview_file(theme_dir: Path, declared: str) -> Path | None:
    candidates = [declared] if declared else []
    candidates.extend(_PREVIEW_FALLBACK_NAMES)
    root = theme_dir.resolve()
    for text in candidates:
        name = text.strip()
        if not name:
            continue
        raw = Path(name)
        if raw.is_absolute() or ".." in raw.parts:
            continue
        if raw.suffix.lower() not in _PREVIEW_SUFFIXES:
            continue
        candidate = (root / raw).resolve()
        try:
            candidate.relative_to(root)
        except ValueError:
            continue
        if candidate.is_file() and not candidate.is_symlink():
            return candidate
    return None


def list_entry_files(entry_dir: Path) -> list[Path]:
    files: list[Path] = []
    for path in sorted(entry_dir.rglob("*")):
        if path.is_symlink():
            raise ValueError(f"entry directory contains symlink: {path.relative_to(entry_dir)}")
        if not path.is_file():
            continue
        if "__pycache__" in path.parts or path.suffix == ".pyc" or path.name == ".DS_Store":
            continue
        files.append(path)
    return files


def write_theme_zip(archive_path: Path, theme_dir: Path, files: list[Path]) -> int:
    if len(files) > MAX_THEME_ZIP_ENTRIES:
        raise ValueError(
            f"theme archive would contain {len(files)} files, over {MAX_THEME_ZIP_ENTRIES} limit"
        )
    uncompressed = 0
    seen: set[str] = set()
    root = theme_dir.resolve()
    with zipfile.ZipFile(archive_path, "w", compression=zipfile.ZIP_DEFLATED) as archive:
        for path in files:
            if path.is_symlink():
                raise ValueError(f"refusing symlink {path}")
            relative = path.resolve().relative_to(root).as_posix()
            if relative.startswith("/") or ".." in relative.split("/"):
                raise ValueError(f"refusing unsafe zip path {relative}")
            if relative in seen:
                continue
            seen.add(relative)
            size = path.stat().st_size
            uncompressed += size
            if uncompressed > MAX_THEME_UNCOMPRESSED_BYTES:
                raise ValueError(
                    f"theme uncompressed size exceeds {MAX_THEME_UNCOMPRESSED_BYTES} bytes limit"
                )
            archive.write(path, relative)
    return uncompressed


def _require_str(data: dict[str, object], key: str) -> str:
    value = data.get(key)
    if not isinstance(value, str) or not value.strip():
        raise ValueError(f"theme.json missing required string field {key!r}")
    return value.strip()


def write_json(path: Path, payload: object) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(json.dumps(payload, ensure_ascii=False, indent=2).encode("utf-8") + b"\n")


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    digest.update(path.read_bytes())
    return digest.hexdigest()


def iso_from_mtime(mtime: float) -> str:
    return datetime.fromtimestamp(mtime, timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.000Z")


def remove_tree(path: Path) -> None:
    for child in sorted(path.rglob("*"), reverse=True):
        if child.is_file() or child.is_symlink():
            child.unlink()
        else:
            child.rmdir()
    path.rmdir()


if __name__ == "__main__":
    raise SystemExit(main())
