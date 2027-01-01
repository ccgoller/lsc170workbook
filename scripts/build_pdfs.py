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
BASE_URL = "https://ccgoller.github.io/lsc170workbook"

PAGES = [
    "index.qmd",
    "about.qmd",
    "background.qmd",
    "knowledge-checks.qmd",
    "slides.qmd",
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


def rewrite_qmd_links(text: str, base_url: str = BASE_URL) -> str:
    """Convert internal .qmd links into working absolute web workbook URLs for PDFs."""
    def _repl(m):
        target_qmd, anchor = m.group(1), m.group(2) or ""
        stem = target_qmd[:-4]
        return f"]({base_url}/{stem}.html{anchor})"
    return re.sub(r"\]\(([a-zA-Z0-9_-]+\.qmd)(#[^)]*)?\)", _repl, text)


def typst_escape(text: str) -> str:
    return text.replace("\\", "\\\\").replace('"', '\\"')


def has_citations(text: str) -> bool:
    stripped = re.sub(r"```.*?```", "", text, flags=re.S)
    stripped = re.sub(r"`[^`]*`", "", stripped)
    return bool(re.search(r"(?<![a-zA-Z0-9_])@[a-zA-Z][a-zA-Z0-9_-]*", stripped))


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
            "    lang: en\n"
            "    citeproc: true\n"
            "    pdf-standard: ua-1\n"
            "    filters:\n"
            "      - filters/print-ojs.lua\n"
            "    mainfont: Roboto\n"
            "    fontsize: 10.5pt\n"
            "    linkcolor: \"#B8191F\"\n"
            "    margin:\n"
            "      x: 0.85in\n"
            "      y: 0.85in\n"
            "    include-before-body: styles/lsc170-pdf.typ\n",
            encoding="utf-8",
        )
        for page in PAGES:
            stem = Path(page).stem
            qmd_path = proj / page
            raw_txt = qmd_path.read_text(encoding="utf-8")
            # Extract title from YAML front matter or first heading so our styled banner shows it
            m_yaml = re.match(r"^---\s*\n(.*?)\n---\s*\n", raw_txt, re.S)
            page_title = stem.replace("-", " ").title()
            body_txt = raw_txt
            if m_yaml:
                ym = re.search(r'^title:\s*["\']?(.*?)["\']?\s*$', m_yaml.group(1), re.M)
                if ym:
                    page_title = ym.group(1)
                body_txt = raw_txt[m_yaml.end():]
                # Remove YAML title so Quarto doesn't emit a duplicate plain black title
                new_yaml = re.sub(r'^title:.*\n?', '', m_yaml.group(1), flags=re.M).strip()
                header_yaml = f"---\n{new_yaml}\n---\n\n" if new_yaml else ""
            else:
                m_h1 = re.match(r"^\s*#{1,2}\s+(.+?)(?:\s*\{\.unnumbered\})?\s*\n", raw_txt)
                if m_h1:
                    page_title = m_h1.group(1).strip()
                    body_txt = raw_txt[m_h1.end():]
                header_yaml = ""

            typ_title = page_title.replace("*", "")
            doc_title = typst_escape(f"{typ_title} — LSC 170: Microbial Superheroes")
            body_txt = rewrite_qmd_links(body_txt)
            if page != "references.qmd" and "{#refs}" not in body_txt and has_citations(body_txt):
                body_txt = body_txt.rstrip() + "\n\n## References\n\n::: {#refs}\n:::\n"

            banner = (
                "```{=typst}\n"
                f'#set document(title: "{doc_title}", author: "Carlos C. Goller")\n'
                f'#lsc-title-banner(title: "{typst_escape(typ_title)}", is-section: false)\n'
                "```\n\n"
            )
            qmd_path.write_text(header_yaml + banner + body_txt, encoding="utf-8")

            print(f"Rendering page PDF: {stem}.pdf")
            run_quarto(["quarto", "render", page, "--to", "typst"], cwd=proj)
            pdf_src = proj / f"{stem}.pdf"
            if not pdf_src.exists():
                raise FileNotFoundError(f"Expected {pdf_src} was not created")
            shutil.copy2(pdf_src, OUT_DIR / f"{stem}.pdf")

        # 2. Combined section PDFs (rendered with type: default so our gray/red/yellow cover + logo is used instead of orange-book)
        shutil.rmtree(proj)
        shutil.copytree(
            ROOT,
            proj,
            ignore=shutil.ignore_patterns("_book", ".quarto", ".git", ".licenses"),
        )
        sanitize_copy(proj)
        (proj / "_quarto.yml").write_text(
            "project:\n"
            "  type: default\n"
            "bibliography: references.bib\n"
            "format:\n"
            "  typst:\n"
            "    lang: en\n"
            "    citeproc: true\n"
            "    pdf-standard: ua-1\n"
            "    filters:\n"
            "      - filters/print-ojs.lua\n"
            "    mainfont: Roboto\n"
            "    fontsize: 10.5pt\n"
            "    linkcolor: \"#B8191F\"\n"
            "    margin:\n"
            "      x: 0.85in\n"
            "      y: 0.85in\n"
            "    toc: false\n"
            "    include-before-body: styles/lsc170-pdf.typ\n",
            encoding="utf-8",
        )
        for sec_slug, cfg in SECTIONS.items():
            print(f"Rendering section PDF: {sec_slug}.pdf")
            sec_title = cfg["title"]
            doc_title = typst_escape(f"{sec_title} — LSC 170: Microbial Superheroes")
            parts = [
                "```{=typst}\n"
                f'#set document(title: "{doc_title}", author: "Carlos C. Goller")\n'
                f'#lsc-title-banner(title: "{typst_escape(sec_title)}", subtitle: "Combined Section Modules", is-section: true)\n'
                "```\n\n"
            ]
            for qmd_name in cfg["chapters"]:
                txt = (proj / qmd_name).read_text(encoding="utf-8")
                m_yaml = re.match(r"^---\s*\n(.*?)\n---\s*\n", txt, re.S)
                ch_title = None
                body = txt
                if m_yaml:
                    ym = re.search(r'^title:\s*["\']?(.*?)["\']?\s*$', m_yaml.group(1), re.M)
                    if ym:
                        ch_title = ym.group(1)
                    body = txt[m_yaml.end():]
                body = rewrite_qmd_links(body)
                if ch_title:
                    parts.append(f"# {ch_title}\n\n{body}\n")
                else:
                    parts.append(f"{body}\n")

            sec_body = "\n\n".join(parts)
            if has_citations(sec_body):
                sec_body = sec_body.rstrip() + "\n\n# References\n\n::: {#refs}\n:::\n"

            sec_qmd = proj / f"{sec_slug}.qmd"
            sec_qmd.write_text(sec_body, encoding="utf-8")
            run_quarto(["quarto", "render", sec_qmd.name, "--to", "typst"], cwd=proj)
            pdf_src = proj / f"{sec_slug}.pdf"
            if not pdf_src.exists():
                raise FileNotFoundError(f"Expected {pdf_src} was not created")
            shutil.copy2(pdf_src, OUT_DIR / f"{sec_slug}.pdf")

    print(f"Done! Generated {len(list(OUT_DIR.glob('*.pdf')))} PDFs in {OUT_DIR}")


if __name__ == "__main__":
    main()
