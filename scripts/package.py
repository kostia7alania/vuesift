#!/usr/bin/env python3
"""Build a deterministic, allowlisted Chrome extension ZIP using only stdlib."""

from pathlib import Path, PurePosixPath
import json
import re
import zipfile

ROOT = Path(__file__).resolve().parents[1]
STAMP = (1980, 1, 1, 0, 0, 0)


def safe_path(value):
    if not isinstance(value, str) or not value or "\\" in value:
        raise ValueError(f"Invalid package path: {value!r}")
    path = PurePosixPath(value)
    if path.is_absolute() or any(part in {".", ".."} for part in path.parts):
        raise ValueError(f"Invalid package path: {value!r}")
    candidate = ROOT / value
    if candidate.is_symlink() or not candidate.is_file() or not candidate.resolve().is_relative_to(ROOT):
        raise ValueError(f"Missing or unsafe package file: {value}")
    return value


def main():
    manifest = json.loads((ROOT / "manifest.json").read_text(encoding="utf-8"))
    version = manifest.get("version", "")
    if not re.fullmatch(r"\d+(?:\.\d+){0,3}", version):
        raise ValueError("Manifest version must be a dotted numeric Chrome version")
    if manifest.get("manifest_version") != 3:
        raise ValueError("Expected a Manifest V3 extension")

    files = {"manifest.json", "README.md", "VALIDATION.md"}
    for pattern in ("*.js", "*.css", "*.html"):
        files.update(path.name for path in ROOT.glob(pattern) if path.is_file())
    for directory in ("icons", "_locales"):
        folder = ROOT / directory
        if folder.is_dir():
            files.update(path.relative_to(ROOT).as_posix() for path in folder.rglob("*") if path.is_file())
    for name in files:
        safe_path(name)

    references = list(manifest.get("icons", {}).values())
    action = manifest.get("action", {})
    if action.get("default_popup"):
        references.append(action["default_popup"])
    action_icons = action.get("default_icon", {})
    references.extend(action_icons.values() if isinstance(action_icons, dict) else [action_icons])
    if manifest.get("background", {}).get("service_worker"):
        references.append(manifest["background"]["service_worker"])
    for content_script in manifest.get("content_scripts", []):
        references.extend(content_script.get("js", []) + content_script.get("css", []))
    for name in references:
        safe_path(name)
        if name not in files:
            raise ValueError(f"Manifest reference excluded from runtime package: {name}")
    if manifest.get("default_locale"):
        name = f"_locales/{manifest['default_locale']}/messages.json"
        if name not in files:
            raise ValueError(f"Missing default locale: {name}")
        for path in (ROOT / "_locales").glob("*/messages.json"):
            json.loads(path.read_text(encoding="utf-8"))

    output = ROOT / "dist" / f"vuesift-{version}.zip"
    output.parent.mkdir(exist_ok=True)
    with zipfile.ZipFile(output, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as archive:
        for name in sorted(files):
            entry = zipfile.ZipInfo(name, date_time=STAMP)
            entry.compress_type = zipfile.ZIP_DEFLATED
            entry.create_system = 3
            entry.external_attr = 0o100644 << 16
            source = ROOT / "docs/INSTALL.md" if name == "README.md" and (ROOT / "docs/INSTALL.md").is_file() else ROOT / name
            archive.writestr(entry, source.read_bytes())
    with zipfile.ZipFile(output) as archive:
        if archive.testzip() is not None or "manifest.json" not in archive.namelist():
            raise ValueError("Package integrity check failed")
    print(f"{output.relative_to(ROOT)}: {len(files)} files, {output.stat().st_size} bytes; integrity OK")


if __name__ == "__main__":
    main()
