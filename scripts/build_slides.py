#!/usr/bin/env python3
"""Render a RevealJS slide deck for every workbook page into _book/slides/.

Each deck is generated from the page's own .qmd source, so slide content stays
in step with the workbook. filters/slides.lua splits the page into slides and
styles.scss plus styles/slides.scss provide the workbook look.
"""

import json
import re
import shutil
import tempfile
from pathlib import Path

from build_pdfs import PAGES, ROOT, run_quarto

OUT_DIR = ROOT / "_book" / "slides"
BOOK_TITLE = "LSC 170: Microbial Superheroes"
# The deck list page links to the decks; it does not get a deck of its own.
SLIDE_PAGES = [p for p in PAGES if p != "slides.qmd"]

QUARTO_YML = """project:
  type: default
  output-dir: _slides
  lib-dir: slide_libs
  render:
{render}
bibliography: references.bib
lang: en
format:
  revealjs:
    theme: [default, styles.scss, styles/slides.scss]
    width: 1280
    height: 720
    margin: 0.06
    center: false
    transition: none
    background-transition: none
    slide-number: c/t
    hash: true
    controls: true
    progress: true
    navigation-mode: linear
    auto-stretch: false
    code-copy: false
    code-line-numbers: false
    link-external-icon: false
    html-math-method: plain
    citeproc: false
    link-citations: false
    filters:
      - filters/print-ojs.lua
      - filters/slides.lua
    include-after-body:
      text: |
        <script>
        // Column-header semantics for screen readers, as on the workbook pages.
        document.addEventListener('DOMContentLoaded', function () {{
          var ths = document.querySelectorAll('.reveal thead th:not([scope])');
          for (var i = 0; i < ths.length; i++) ths[i].setAttribute('scope', 'col');
        }});
        </script>
"""

OJS_CELL = re.compile(r"^```\{ojs\}\n(.*?)^```[ \t]*$", re.S | re.M)


def yaml_str(text: str) -> str:
    return json.dumps(text, ensure_ascii=False)


def split_page(raw: str, stem: str):
    """Return (title, nocite, body) with the title taken out of the body."""
    title = stem.replace("-", " ").title()
    nocite = False
    m_yaml = re.match(r"^---\s*\n(.*?)\n---\s*\n", raw, re.S)
    if m_yaml:
        ym = re.search(r'^title:\s*["\']?(.*?)["\']?\s*$', m_yaml.group(1), re.M)
        if ym:
            title = ym.group(1)
        nocite = "@*" in m_yaml.group(1)
        raw = raw[m_yaml.end():]
    m_h1 = re.match(r"^\s*#{1,2}\s+(.+?)(?:\s*\{[^}]*\})?\s*\n", raw)
    if m_h1 and not (m_yaml and ym):
        title = m_h1.group(1).strip()
        raw = raw[m_h1.end():]
    return title, nocite, raw


def annotate_ojs(match: re.Match) -> str:
    """Tell the slide filter what each interactive cell shows so it can size it."""
    code = "\n".join(
        line for line in match.group(1).splitlines() if not line.lstrip().startswith("//")
    ).strip()
    attrs = 'kind="import"'
    call = re.match(r"^(quiz|notes|checklist)\s*\((.*)\)$", code, re.S)
    if call:
        args = json.loads(f"[{call.group(2)}]")
        kind = call.group(1)
        if kind == "quiz":
            attrs = f'kind="quiz" n="{len(args[2])}" len="{len(args[1])}"'
        elif kind == "checklist":
            attrs = f'kind="checklist" n="{len(args[1])}"'
        else:
            attrs = f'kind="notes" len="{len(args[1])}"'
    return f"::: {{.lsc-ojs {attrs}}}\n{match.group(0)}\n:::"


def slide_source(page: str, raw: str) -> str:
    stem = Path(page).stem
    title, nocite, body = split_page(raw, stem)
    plain_title = title.replace("*", "")

    # Interactive widgets that have a static alternative use that alternative.
    body = body.replace('{.content-visible when-format="html"}', "{.lsc-web-only}")
    body = body.replace('{.content-visible unless-format="html"}', "{.lsc-slide-only}")
    body = body.replace("{.panel-tabset}", "{.lsc-unwrap}")
    body = body.replace("- ☐ ", "- ")
    # Internal links lead back to the workbook, one folder up from the decks.
    body = re.sub(
        r"\]\(([a-zA-Z0-9_-]+)\.qmd(#[^)]*)?\)",
        lambda m: f"](../{m.group(1)}.html{m.group(2) or ''})",
        body,
    )
    body = OJS_CELL.sub(annotate_ojs, body)

    header = [
        "---",
        f"title: {yaml_str(title)}",
        f"subtitle: {yaml_str(BOOK_TITLE + ' — Slides')}",
        'author: "Carlos C. Goller"',
        f"pagetitle: {yaml_str(f'{plain_title} — Slides — {BOOK_TITLE}')}",
        f"footer: {yaml_str(f'[Workbook page: {plain_title}](../{stem}.html)')}",
    ]
    if nocite:
        header.append('nocite: "@*"')
    header.append("---")
    return "\n".join(header) + "\n\n" + body


def main():
    with tempfile.TemporaryDirectory() as tmp:
        proj = Path(tmp) / "proj"
        shutil.copytree(
            ROOT,
            proj,
            ignore=shutil.ignore_patterns("_book", ".quarto", ".git", ".licenses"),
        )
        render = "\n".join(f"    - {page}" for page in SLIDE_PAGES)
        (proj / "_quarto.yml").write_text(QUARTO_YML.format(render=render), encoding="utf-8")
        for page in SLIDE_PAGES:
            path = proj / page
            path.write_text(slide_source(page, path.read_text(encoding="utf-8")), encoding="utf-8")

        print(f"Rendering {len(SLIDE_PAGES)} slide decks")
        run_quarto(["quarto", "render", "--to", "revealjs"], cwd=proj)

        built = proj / "_slides"
        missing = [p for p in SLIDE_PAGES if not (built / f"{Path(p).stem}.html").exists()]
        if missing:
            raise FileNotFoundError(f"Slide decks were not created for: {', '.join(missing)}")
        if OUT_DIR.exists():
            shutil.rmtree(OUT_DIR)
        OUT_DIR.parent.mkdir(parents=True, exist_ok=True)
        shutil.copytree(built, OUT_DIR)

    print(f"Done! Generated {len(SLIDE_PAGES)} slide decks in {OUT_DIR}")


if __name__ == "__main__":
    main()
