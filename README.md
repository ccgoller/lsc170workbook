# LSC 170: Microbial Superheroes — Course Workbook

[![Deploy](https://github.com/ccgoller/lsc170workbook/actions/workflows/jekyll.yml/badge.svg)](https://github.com/ccgoller/lsc170workbook/actions/workflows/jekyll.yml)
[![License](https://img.shields.io/badge/license-CC0%201.0-blue)](LICENSE)

An interactive [Quarto](https://quarto.org) book for NC State's LSC 170 course, guiding students through primary literature on *Delftia* and two case studies: malaria and sand flies (leishmaniasis).

**Live workbook:** <https://ccgoller.github.io/lsc170workbook/>

## Contents

| Path | Description |
|------|-------------|
| `index.qmd`, `about.qmd`, `background.qmd` | Home, author info, and *Delftia* background |
| `module-1…7.qmd` | Section 1: Malaria |
| `sandfly-intro.qmd`, `sandfly-module-1…7.qmd` | Section 2: Sand flies |
| `knowledge-checks.qmd`, `appendix-methods.qmd`, `references.qmd` | Assessments, methods, bibliography (`references.bib`) |
| `styles*.scss`, `styles/` | Light/dark themes and PDF templates |
| `scripts/` | Interactive JavaScript and PDF build script |
| `filters/` | Quarto Lua filters |

## Build

Requires [Quarto](https://quarto.org/docs/get-started/) 1.9 or later (with TinyTeX for PDF output) and the Roboto font (`fonts-roboto` on Debian/Ubuntu) for the PDFs.

```bash
quarto preview          # live preview
quarto render           # build site into _book/
python scripts/build_pdfs.py   # optional: per-page and per-section PDFs
```

## Deployment

Pushes to `main` build and publish the site to GitHub Pages via `.github/workflows/jekyll.yml`.

## Accessibility

Figures include alt text, and the site offers coordinated light and dark themes, switchable from the navigation bar. The PDFs are tagged for screen readers (headings, lists, tables, alt text, document title and language): the book PDF declares PDF/UA-2 and the per-page and per-section PDFs PDF/UA-1.

## License

Released under [CC0 1.0 Universal](LICENSE).
