from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile
import json
import shutil

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"
RUNTIME_PATHS = [
    "manifest.json",
    "_locales",
    "background",
    "pages",
    "popup",
    "options",
    "privacy",
    "shared",
    "icons",
]

manifest = json.loads((ROOT / "manifest.json").read_text(encoding="utf-8"))
version = manifest["version"]
DIST.mkdir(exist_ok=True)
out = DIST / f"page-rescue-web-store-v{version}.zip"
if out.exists():
    out.unlink()

with ZipFile(out, "w", ZIP_DEFLATED) as archive:
    for relative in RUNTIME_PATHS:
        source = ROOT / relative
        if source.is_file():
            archive.write(source, relative)
        else:
            for file in sorted(source.rglob("*")):
                if file.is_file() and not file.name.startswith("."):
                    archive.write(file, file.relative_to(ROOT).as_posix())

with ZipFile(out) as archive:
    names = archive.namelist()
    if "manifest.json" not in names:
        raise RuntimeError("manifest.json is not at the ZIP root.")
    if any(name.startswith("tests/") or name.startswith("store-assets/") for name in names):
        raise RuntimeError("Development files were included in the Web Store ZIP.")

print(out)
