#!/usr/bin/env python3
"""
从正版 Wonders G2 Reading/Writing Workshop PDF 按 curriculum.json 页码提取课文文本，
写入 data/passages/u{unit}-w{week}.json，供网站「文字版」展示。

依赖: pip install pymupdf

用法:
  python scripts/extract_passages.py --pdf "D:/Books/ReadWrite.G2.U1.pdf" --workshop-unit 1
  python scripts/extract_passages.py --pdf-dir "D:/Books/wonders-g2" --all-units

PDF 页码 = 学生书上印的页码（与 curriculum 中 "Student Book X-Y" 一致；若你的 PDF 有偏移，加 --page-offset N）。
"""
from __future__ import annotations

import argparse
import json
import re
from pathlib import Path

try:
    import fitz  # pymupdf
except ImportError as e:
    raise SystemExit("请先安装: pip install pymupdf") from e

ROOT = Path(__file__).resolve().parents[1]
CURRICULUM = ROOT / "data" / "curriculum.json"
OUT_DIR = ROOT / "data" / "passages"

PAGE_RE = re.compile(
    r"Unit\s*(\d)\s*Student Book\s*(\d+)\s*[–—-]\s*(\d+)", re.IGNORECASE
)


def load_curriculum():
    with CURRICULUM.open(encoding="utf-8") as f:
        return json.load(f)


def extract_pages(doc: fitz.Document, start: int, end: int, offset: int) -> list[str]:
    paragraphs: list[str] = []
    for printed in range(start, end + 1):
        idx = printed - 1 + offset
        if idx < 0 or idx >= doc.page_count:
            continue
        text = doc.load_page(idx).get_text("text").strip()
        if not text:
            continue
        for block in re.split(r"\n\s*\n", text):
            line = " ".join(block.split())
            if len(line) > 40:
                paragraphs.append(line)
    return paragraphs


def week_payload(unit_id: int, week: dict, paragraphs: list[str]) -> dict:
    titles = week.get("texts") or []
    title = titles[0] if titles else f"Unit {unit_id} Week {week['weekInUnit']}"
    return {
        "unit": unit_id,
        "week": week["weekInUnit"],
        "readings": [
            {
                "kind": "workshop",
                "title": title,
                "source": "Extracted from licensed PDF (local)",
                "paragraphs": paragraphs,
            }
        ],
    }


def process_unit_pdf(pdf_path: Path, workshop_unit: int, offset: int, dry_run: bool) -> int:
    data = load_curriculum()
    unit = next(u for u in data["units"] if u["id"] == workshop_unit)
    doc = fitz.open(pdf_path)
    written = 0
    OUT_DIR.mkdir(parents=True, exist_ok=True)

    for week in unit["weeks"]:
        m = PAGE_RE.search(week.get("workshopPages") or "")
        if not m or int(m.group(1)) != workshop_unit:
            continue
        start, end = int(m.group(2)), int(m.group(3))
        paras = extract_pages(doc, start, end, offset)
        payload = week_payload(workshop_unit, week, paras)
        out = OUT_DIR / f"u{workshop_unit}-w{week['weekInUnit']}.json"
        if dry_run:
            print(f"Would write {out.name}: {len(paras)} paragraphs, pages {start}-{end}")
        else:
            out.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
            print(f"Wrote {out.name} ({len(paras)} paragraphs)")
        written += 1
    doc.close()
    return written


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--pdf", type=Path, help="Single unit RWW PDF")
    ap.add_argument("--pdf-dir", type=Path, help="Folder with ReadWrite.G2.U1.pdf … U6.pdf")
    ap.add_argument("--workshop-unit", type=int, choices=range(1, 7))
    ap.add_argument("--all-units", action="store_true")
    ap.add_argument("--page-offset", type=int, default=0)
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()

    total = 0
    if args.pdf and args.workshop_unit:
        total += process_unit_pdf(args.pdf, args.workshop_unit, args.page_offset, args.dry_run)
    elif args.pdf_dir and args.all_units:
        for u in range(1, 7):
            candidates = list(args.pdf_dir.glob(f"*U{u}*.pdf")) + list(
                args.pdf_dir.glob(f"*Unit{u}*.pdf")
            )
            if not candidates:
                print(f"Skip unit {u}: no PDF found in {args.pdf_dir}")
                continue
            total += process_unit_pdf(candidates[0], u, args.page_offset, args.dry_run)
    else:
        ap.error("需要 --pdf + --workshop-unit，或 --pdf-dir + --all-units")

    print(f"Done. {total} week file(s).")


if __name__ == "__main__":
    main()