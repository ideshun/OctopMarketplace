#!/usr/bin/env python3
"""Upload the generated market tree to Tencent COS, then refresh CDN.

Uploads are additive and overwrite-in-place (never deletes existing objects or
prior versions). Before uploading a ``{scope}/{slug}/{version}/`` directory,
checks COS for both ``{slug}-{version}.zip`` and ``meta.json`` and skips the
version if it already exists unless ``--force`` is passed.

Each remote ``index.json`` is fetched and merged by ``slug`` before being
uploaded last, so existing entries not present in the local build are kept.
"""

from __future__ import annotations

import argparse
import json
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

from env_file import load_env, redact_secrets
from purge_cdn import purge_market_cache

VALID_SCOPES = ("plugins", "experts", "themes")
DEFAULT_SCOPES = ("plugins", "experts")


def endpoint(bucket: str, region: str) -> str:
    """Public COS host, unless COS_ENDPOINT overrides it.

    GitHub-hosted runners cannot reach ``cos-internal``. A VPC upload can set
    COS_ENDPOINT to ``{bucket}.cos-internal.{region}.tencentcos.cn``.
    """
    configured = os.environ.get("COS_ENDPOINT", "").strip()
    host = configured or f"{bucket}.cos.{region}.myqcloud.com"
    for prefix in ("https://", "http://"):
        if host.startswith(prefix):
            host = host[len(prefix) :]
    return host.strip("/")


def required(name: str) -> str:
    value = os.environ.get(name, "").strip()
    if not value:
        raise SystemExit(f"missing {name}; copy .env.example to .env and fill it")
    return value


def purge_enabled() -> bool:
    return os.environ.get("CDN_PURGE", "1").strip().lower() not in {"0", "false", "no"}


def parse_scopes(raw: str) -> list[str]:
    scopes: list[str] = []
    for part in raw.split(","):
        scope = part.strip().lower()
        if not scope:
            continue
        if scope not in VALID_SCOPES:
            raise SystemExit(f"invalid scope {scope!r}; expected one of {', '.join(VALID_SCOPES)}")
        if scope not in scopes:
            scopes.append(scope)
    if not scopes:
        raise SystemExit("no scopes specified")
    return scopes


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--scopes",
        default=",".join(DEFAULT_SCOPES),
        help="Comma-separated scopes to upload (plugins,experts,themes). Default: plugins,experts.",
    )
    parser.add_argument(
        "--force",
        action="store_true",
        help="Upload versions even if they already exist on COS.",
    )
    args = parser.parse_args()
    scopes = parse_scopes(args.scopes)

    repo_root = Path(__file__).resolve().parents[1]
    load_env(repo_root / ".env")

    coscli = shutil.which("coscli")
    if not coscli:
        raise SystemExit("coscli is not installed or is not on PATH")

    secret_id = required("COS_SECRET_ID")
    secret_key = required("COS_SECRET_KEY")
    bucket = required("COS_BUCKET")
    region = required("COS_REGION")
    host = endpoint(bucket, region)
    token = os.environ.get("COS_SESSION_TOKEN", "").strip()
    market = repo_root / "octop" / "market"

    for scope in scopes:
        index_path = market / scope / "index.json"
        if not index_path.is_file():
            builder = "scripts/build-themes.py" if scope == "themes" else "scripts/build-market.py"
            raise SystemExit(f"octop/market/{scope}/index.json is missing; run {builder} first")

    base_common = [
        "-e",
        host,
        "--customized",
        "--close_auto_switch_host",
        "true",
        "-i",
        secret_id,
        "-k",
        secret_key,
        "--init-skip",
        "--disable-log=true",
    ]
    if token:
        base_common.extend(["--token", token])
    cp_common = [*base_common, "--process-log=false", "--fail-output=false"]

    any_uploaded = False
    for scope in scopes:
        if upload_scope(coscli, bucket, market, scope, base_common, cp_common, force=args.force):
            any_uploaded = True

    if any_uploaded:
        print(f"uploaded scopes: {', '.join(scopes)}")
        if purge_enabled():
            purge_market_cache()
    else:
        print(f"no new uploads for scopes: {', '.join(scopes)}")
    return 0


def upload_scope(
    coscli: str,
    bucket: str,
    market: Path,
    scope: str,
    base_common: list[str],
    cp_common: list[str],
    *,
    force: bool,
) -> bool:
    index_path = market / scope / "index.json"
    local_entries = load_index(index_path)
    if not local_entries:
        print(f"skip scope {scope}: local index.json is empty")
        return False

    uploaded_versions = 0
    skipped_versions = 0
    for entry in local_entries:
        slug = entry["slug"]
        version = entry["version"]
        local_version_dir = market / scope / slug / version
        if not local_version_dir.is_dir():
            raise SystemExit(f"missing local directory for {scope}/{slug}/{version}")
        if not force and version_exists_on_cos(coscli, bucket, scope, slug, version, base_common):
            print(f"skip {scope} {slug} {version} (already exists)")
            skipped_versions += 1
            continue
        source = f"{local_version_dir}/"
        target = f"cos://{bucket}/octop/market/{scope}/{slug}/{version}/"
        print(f"upload {scope} {slug} {version}")
        run([coscli, "cp", "-r", source, target, *cp_common])
        uploaded_versions += 1

    remote_entries = fetch_remote_index(coscli, bucket, scope, cp_common)
    merged_entries = merge_indexes(remote_entries, local_entries)
    index_changed = merged_entries != remote_entries

    if index_changed or force:
        with tempfile.TemporaryDirectory(prefix=f"octop-index-{scope}-") as tmp:
            merged_path = Path(tmp) / "index.json"
            merged_path.write_bytes(
                json.dumps(merged_entries, ensure_ascii=False, indent=2).encode("utf-8") + b"\n"
            )
            target = f"cos://{bucket}/octop/market/{scope}/index.json"
            print(f"upload {scope} index ({len(merged_entries)} entries)")
            run([coscli, "cp", str(merged_path), target, *cp_common])
    else:
        print(f"skip {scope} index (unchanged, {len(merged_entries)} entries)")

    print(f"scope {scope}: uploaded={uploaded_versions} skipped={skipped_versions}")
    return uploaded_versions > 0 or index_changed or force


def load_index(path: Path) -> list[dict[str, str]]:
    raw = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(raw, list):
        raise SystemExit(f"{path}: index.json must be a JSON array")
    entries: list[dict[str, str]] = []
    for item in raw:
        if not isinstance(item, dict):
            continue
        slug = str(item.get("slug") or "").strip()
        version = str(item.get("version") or "").strip()
        if slug and version:
            entries.append({"slug": slug, "version": version})
    return entries


def merge_indexes(
    remote: list[dict[str, str]],
    local: list[dict[str, str]],
) -> list[dict[str, str]]:
    by_slug: dict[str, dict[str, str]] = {item["slug"]: item for item in remote}
    for item in local:
        by_slug[item["slug"]] = item
    return [by_slug[slug] for slug in sorted(by_slug)]


def is_not_found_output(output: str) -> bool:
    lowered = output.lower()
    return any(marker in lowered for marker in ("404", "nosuchkey", "not found"))


def version_exists_on_cos(
    coscli: str,
    bucket: str,
    scope: str,
    slug: str,
    version: str,
    base_common: list[str],
) -> bool:
    keys = (
        f"octop/market/{scope}/{slug}/{version}/{slug}-{version}.zip",
        f"octop/market/{scope}/{slug}/{version}/meta.json",
    )
    for key in keys:
        result = run_quiet([coscli, "stat", f"cos://{bucket}/{key}", *base_common])
        if result.returncode == 0:
            continue
        output = redact_secrets(_output_text(result.stdout) + _output_text(result.stderr)).strip()
        if not is_not_found_output(output):
            print(
                f"warning: stat failed for {key}; proceeding with upload ({output})",
                file=sys.stderr,
            )
        return False
    return True


def fetch_remote_index(
    coscli: str,
    bucket: str,
    scope: str,
    cp_common: list[str],
) -> list[dict[str, str]]:
    remote_key = f"octop/market/{scope}/index.json"
    with tempfile.TemporaryDirectory(prefix=f"octop-remote-{scope}-") as tmp:
        dest = Path(tmp) / "index.json"
        result = run_quiet([coscli, "cp", f"cos://{bucket}/{remote_key}", str(dest), *cp_common])
        if result.returncode != 0:
            output = redact_secrets(
                _output_text(result.stdout) + _output_text(result.stderr)
            ).strip()
            if is_not_found_output(output):
                return []
            raise SystemExit(f"failed to fetch remote {remote_key}: {output}")
        if not dest.is_file():
            return []
        return load_index(dest)


def run_quiet(command: list[str]) -> subprocess.CompletedProcess[bytes]:
    # The command line holds COS credentials, so keep it out of logs and tracebacks.
    return subprocess.run(command, check=False, capture_output=True)


def run(command: list[str]) -> None:
    result = run_quiet(command)
    output = redact_secrets(_output_text(result.stdout) + _output_text(result.stderr)).strip()
    if output:
        print(output)
    if result.returncode != 0:
        raise SystemExit(result.returncode)


def _output_text(raw: bytes | None) -> str:
    return (raw or b"").decode("utf-8", errors="replace")


if __name__ == "__main__":
    sys.exit(main())
