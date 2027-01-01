// LSC 170: Microbial Superheroes — Typst PDF Theme (included inside body, no #set page mid-doc)
// Palette: Grays (#4A4A4A, #F4F5F7, #24272B), Reds (#B8191F, #FBE9EA), Yellows/Golds (#E3B13B, #8A6410, #FDF6E2)

#let lsc-red = rgb("#B8191F")
#let lsc-charcoal = rgb("#4A4A4A")
#let lsc-ink = rgb("#24272B")
#let lsc-gray-bg = rgb("#F4F5F7")
#let lsc-gray-border = rgb("#C8D0D8")
#let lsc-gold = rgb("#8A6410")
#let lsc-yellow = rgb("#E3B13B")
#let lsc-yellow-soft = rgb("#FDF6E2")
#let lsc-red-soft = rgb("#FBE9EA")

// Override Quarto's default callout colors (eliminates default blue #0758E5/#dae6fb)
#let callout(
  body: [],
  title: "Callout",
  background_color: rgb("#FBE9EA"),
  icon: none,
  icon_color: rgb("#B8191F"),
  body_background_color: white,
) = {
  let is-tip = (
    icon_color == rgb("#1A8A3E")
      or icon_color == rgb("#0C6B2E")
      or icon_color == rgb("#00A047")
      or icon_color == rgb("#E67E22")
      or icon_color == rgb("#EB9113")
      or icon_color == rgb("#C07000")
  )
  let accent = if is-tip { lsc-gold } else { lsc-red }
  let tint = if is-tip { lsc-yellow-soft } else { lsc-red-soft }
  block(
    breakable: false,
    fill: tint,
    stroke: (left: 4pt + accent, rest: 0.75pt + lsc-gray-border),
    width: 100%,
    radius: 4pt,
    above: 0.9em,
    below: 0.9em,
    [
      #block(
        fill: tint,
        width: 100%,
        inset: (x: 10pt, y: 7pt),
        text(font: "Roboto", size: 10pt, weight: "bold", fill: accent)[#title],
      )
      #if body != [] {
        block(
          fill: white,
          width: 100%,
          inset: (x: 10pt, y: 8pt),
          body,
        )
      }
    ],
  )
}

// Styled Title Header Card (grays, reds, yellows + LSC 170 logo)
#let lsc-title-banner(title: none, subtitle: none, is-section: false) = {
  if is-section {
    v(0.8in)
    block(
      width: 100%,
      fill: lsc-gray-bg,
      stroke: (top: 6pt + lsc-red, bottom: 4pt + lsc-yellow, left: 1pt + lsc-gray-border, right: 1pt + lsc-gray-border),
      radius: 8pt,
      inset: 24pt,
      [
        #align(center)[
          #image("images/Microbial-Superheroes-course-logo.png", width: 1.4in, alt: "LSC 170: Microbial Superheroes course logo")
          #v(12pt)
          #text(font: "Roboto", size: 10pt, weight: "bold", fill: lsc-gold, tracking: 0.08em)[
            LSC 170: MICROBIAL SUPERHEROES · COURSE WORKBOOK
          ]
          #v(8pt)
          #text(font: "Roboto", size: 22pt, weight: "bold", fill: lsc-red)[#title]
          #if subtitle != none {
            v(6pt)
            text(font: "Roboto", size: 12pt, fill: lsc-charcoal)[#subtitle]
          }
          #v(12pt)
          #line(length: 60%, stroke: 2.5pt + lsc-yellow)
          #v(10pt)
          #text(font: "Roboto", size: 10.5pt, fill: lsc-charcoal)[
            Carlos C. Goller · North Carolina State University · go.ncsu.edu/lsc170
          ]
        ]
      ],
    )
    pagebreak()
  } else {
    block(
      width: 100%,
      fill: lsc-gray-bg,
      stroke: (left: 5pt + lsc-red, bottom: 2.5pt + lsc-yellow, top: 0.75pt + lsc-gray-border, right: 0.75pt + lsc-gray-border),
      radius: 6pt,
      inset: (x: 14pt, y: 12pt),
      below: 1.1em,
      [
        #grid(
          columns: (auto, 1fr),
          gutter: 12pt,
          align: horizon,
          image("images/Microbial-Superheroes-course-logo.png", width: 0.72in, alt: "LSC 170: Microbial Superheroes course logo"),
          [
            #text(font: "Roboto", size: 8.5pt, weight: "bold", fill: lsc-gold, tracking: 0.06em)[
              LSC 170: MICROBIAL SUPERHEROES
            ]
            #v(2pt)
            #text(font: "Roboto", size: 16.5pt, weight: "bold", fill: lsc-red)[#title]
            #if subtitle != none {
              v(2pt)
              text(font: "Roboto", size: 10pt, fill: lsc-charcoal)[#subtitle]
            }
          ],
        )
      ],
    )
  }
}

#set text(
  font: ("Roboto", "Helvetica Neue", "Arial"),
  size: 10.5pt,
  fill: lsc-ink,
  lang: "en",
)

#set par(
  leading: 0.68em,
  spacing: 0.9em,
)

#show raw: set text(font: ("Roboto Mono", "DejaVu Sans Mono"), size: 9.2pt)

#show heading.where(level: 1): it => {
  v(0.55em)
  block(width: 100%, below: 0.6em)[
    #set text(font: "Roboto", size: 16.5pt, weight: "bold", fill: lsc-red)
    #it
    #v(-4pt)
    #line(length: 100%, stroke: 2pt + lsc-yellow)
  ]
}

#show heading.where(level: 2): it => {
  v(0.7em)
  block(width: 100%, below: 0.5em)[
    #set text(font: "Roboto", size: 13.5pt, weight: "bold", fill: lsc-charcoal)
    #it
    #v(-4pt)
    #line(length: 100%, stroke: 1.2pt + lsc-yellow)
  ]
}

#show heading.where(level: 3): it => {
  v(0.45em)
  text(font: "Roboto", size: 11.5pt, weight: "bold", fill: lsc-red)[#it]
}

#show heading.where(level: 4): it => {
  v(0.3em)
  text(font: "Roboto", size: 10.5pt, weight: "bold", fill: lsc-charcoal)[#it]
}

#show link: it => {
  set text(fill: lsc-red)
  underline(stroke: 0.5pt + lsc-red, offset: 2pt, it)
}

#show table: set text(size: 9.5pt)
#show table.cell: set par(justify: false)
#set table(
  stroke: 0.6pt + lsc-gray-border,
  inset: 7pt,
  fill: (x, y) => if y == 0 { lsc-red } else if calc.odd(y) { white } else { lsc-gray-bg },
)
#show table.cell.where(y: 0): set text(fill: white, weight: "bold")

#show quote: it => block(
  width: 100%,
  fill: lsc-red-soft,
  stroke: (left: 4pt + lsc-red),
  inset: (x: 10pt, y: 8pt),
  radius: 3pt,
  it,
)
