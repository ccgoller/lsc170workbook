#!/usr/bin/env python3
"""Render standalone PDFs for every page and section of LSC 170 into _book/pdfs/."""

import os
import re
import shutil
import subprocess
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "_book" / "pdfs"

PAGES = [
    "index.qmd",
    "about.qmd",
    "background.qmd",
    "knowledge-checks.qmd",
    "module-1.qmd",
    "module-2.qmd",
    "module-3.qmd",
    "module-4.qmd",
    "module-5.qmd",
    "module-6.qmd",
    "module-7.qmd",
    "sandfly-intro.qmd",
    "sandfly-module-1.qmd",
    "sandfly-module-2.qmd",
    "sandfly-module-3.qmd",
    "sandfly-module-4.qmd",
    "sandfly-module-5.qmd",
    "sandfly-module-6.qmd",
    "sandfly-module-7.qmd",
    "appendix-methods.qmd",
    "references.qmd",
]

SECTIONS = {
    "section-1-malaria": {
        "title": "Section 1: Delftia and Malaria",
        "chapters": [f"module-{i}.qmd" for i in range(1, 8)],
    },
    "section-2-sandflies": {
        "title": "Section 2: Sand Flies and Leishmania",
        "chapters": ["sandfly-intro.qmd"] + [f"sandfly-module-{i}.qmd" for i in range(1, 8)],
    },
}


def run_quarto(cmd, cwd):
    env = os.environ.copy()
    env.setdefault("XDG_CACHE_HOME", "/tmp/q-cache")
    env.setdefault("XDG_DATA_HOME", "/tmp/q-data")
    res = subprocess.run(cmd, cwd=cwd, env=env, capture_output=True, text=True)
    if res.returncode != 0:
        raise RuntimeError(f"Command failed: {' '.join(cmd)}\n{res.stdout}\n{res.stderr}")


def sanitize_copy(proj_dir: Path):
    """Replace space-containing image paths in temp copies so Typst resolves them cleanly."""
    images_dir = proj_dir / "images"
    rename_map = {}
    if images_dir.exists():
        for img in list(images_dir.rglob("*")):
            if img.is_file() and " " in img.name:
                safe_name = img.name.replace(" ", "-")
                target = img.with_name(safe_name)
                shutil.copy2(img, target)
                rename_map[img.name] = safe_name
                rename_map[img.name.replace(" ", "%20")] = safe_name

    for qmd in proj_dir.glob("*.qmd"):
        txt = qmd.read_text(encoding="utf-8")
        changed = False
        for old, new in rename_map.items():
            if old in txt:
                txt = txt.replace(old, new)
                changed = True
        if changed:
            qmd.write_text(txt, encoding="utf-8")


def main():
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        proj = Path(tmp) / "proj"
        shutil.copytree(
            ROOT,
            proj,
            ignore=shutil.ignore_patterns("_book", ".quarto", ".git", ".licenses"),
        )
        sanitize_copy(proj)

        # 1. Individual page PDFs
        (proj / "_quarto.yml").write_text(
            "project:\n"
            "  type: default\n"
            "bibliography: references.bib\n"
            "format:\n"
            "  typst:\n"
            "    include-in-header: styles/lsc170-pdf.typ\n",
            encoding="utf-8",
        )
        for page in PAGES:
            stem = Path(page).stem
            print(f"Rendering page PDF: {stem}.pdf")
            run_quarto(["quarto", "render", page, "--to", "typst"], cwd=proj)
            pdf_src = proj / f"{stem}.pdf"
            if not pdf_src.exists():
                raise FileNotFoundError(f"Expected {pdf_src} was not created")
            shutil.copy2(pdf_src, OUT_DIR / f"{stem}.pdf")

        # 2. Combined section PDFs
        base_url = "https://ccgoller.github.io/lsc170workbook"
        for sec_slug, cfg in SECTIONS.items():
            print(f"Rendering section PDF: {sec_slug}.pdf")
            # Rewrite cross-chapter .qmd links not in this section to live web URLs
            in_section = set(cfg["chapters"])
            for qmd_name in cfg["chapters"]:
                qmd_path = proj / qmd_name
                txt = qmd_path.read_text(encoding="utf-8")
                def _repl(m):
                    target_qmd, anchor = m.group(1), m.group(2) or ""
                    if target_qmd in in_section:
                        return m.group(0)
                    stem = target_qmd[:-4]
                    return f"]({base_url}/{stem}.html{anchor})"
                txt = re.sub(r"\]\(([a-zA-Z0-9_-]+\.qmd)(#[^)]*)?\)", _repl, txt)
                qmd_path.write_text(txt, encoding="utf-8")

            chapters_yaml = "\n".join(f"    - {c}" for c in cfg["chapters"])
            # Quarto book mode requires index.qmd as the home chapter
            (proj / "index.qmd").write_text(
                f"# {cfg['title']} {{.unnumbered}}\n\n"
                f"Combined workbook modules for **{cfg['title']}** (*LSC 170: Microbial Superheroes*).\n",
                encoding="utf-8",
            )
            book_out = proj / f"_sec_{sec_slug}"
            (proj / "_quarto.yml").write_text(
                f"project:\n  type: book\n  output-dir: {book_out.name}\n"
                f"bibliography: references.bib\n"
                f"book:\n  title: \"LSC 170: {cfg['title']}\"\n"
                f"  author: \"Carlos C. Goller\"\n"
                f"  chapters:\n    - index.qmd\n{chapters_yaml}\n"
                f"format:\n  typst:\n    toc: true\n    include-in-header: styles/lsc170-pdf.typ\n",
                encoding="utf-8",
            )
            run_quarto(["quarto", "render", "--to", "typst"], cwd=proj)
            pdfs = list(book_out.glob("*.pdf"))
            if not pdfs:
                raise FileNotFoundError(f"No section PDF generated in {book_out}")
            shutil.copy2(pdfs[0], OUT_DIR / f"{sec_slug}.pdf")

    print(f"Done! Generated {len(list(OUT_DIR.glob('*.pdf')))} PDFs in {OUT_DIR}")


if __name__ == "__main__":
    main()
