#!/usr/bin/env python3
"""
Render the site from data/*.json into dist/.

    python scripts/build.py

Data is the source of truth. Nothing about a deal is written in this file;
edit the JSON and rebuild.
"""

import json
import shutil
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
DIST = ROOT / "dist"

ASSETS = ROOT / "assets"


def load(name):
    return json.loads((DATA / name).read_text(encoding="utf-8"))


def main():
    deals = load("deals.json")
    payload = {
        "deals": deals,
        "pipeline": load("pipeline.json"),
        "notes": load("notes.json"),
        "changelog": load("changelog.json"),
        "built": date.today().strftime("%-d %b %Y"),
    }
    missing = [d["id"] for d in deals if d.get("lane") not in ("infra", "credit", "equity")]
    if missing:
        raise SystemExit(f"these deals need a lane (infra, credit or equity): {missing}")

    # "</" is escaped so that no text in the data can close the script tag
    blob = json.dumps(payload, ensure_ascii=False).replace("</", "<\\/")
    html = (ROOT / "template.html").read_text(encoding="utf-8").replace("{{DATA}}", blob)

    DIST.mkdir(exist_ok=True)
    (DIST / "index.html").write_text(html, encoding="utf-8")
    shutil.copytree(ASSETS, DIST / "assets", dirs_exist_ok=True)
    disclosed = sum(1 for d in deals if d["confidence"] == "disclosed")
    print(f"built dist/index.html: {len(deals)} deals, {disclosed} disclosed")


if __name__ == "__main__":
    main()
