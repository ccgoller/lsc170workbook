// LSC 170: Microbial Superheroes — Typst PDF Theme
// Matches go.ncsu.edu/lsc170 palette (#B8191F, #4A4A4A, #24272B, #8A6410) + Roboto font

#let lsc-red = rgb("#B8191F")
#let lsc-charcoal = rgb("#4A4A4A")
#let lsc-ink = rgb("#24272B")
#let lsc-gold = rgb("#8A6410")
#let lsc-gold-bright = rgb("#E3B13B")
#let lsc-tint = rgb("#FBE9EA")
#let lsc-alt = rgb("#F8F9FA")
#let lsc-border = rgb("#C8D0D8")

#set page(
  paper: "us-letter",
  margin: (x: 0.85in, y: 0.85in),
  header: context {
    if counter(page).get().first() > 1 [
      #set text(font: "Roboto", size: 8.5pt, fill: lsc-charcoal, weight: "medium")
      #grid(
        columns: (1fr, auto),
        [LSC 170: Microbial Superheroes],
        text(fill: lsc-red, weight: "bold")[NC State Course Workbook],
      )
      #v(2pt)
      #line(length: 100%, stroke: 0.75pt + lsc-gold)
    ]
  },
  footer: context [
    #line(length: 100%, stroke: 0.5pt + lsc-border)
    #v(3pt)
    #set text(font: "Roboto", size: 8.5pt, fill: lsc-charcoal)
    #grid(
      columns: (1fr, auto),
      [go.ncsu.edu/lsc170],
      [Page #counter(page).display("1 of 1", both: true)],
    )
  ],
)

#set text(
  font: ("Roboto", "Helvetica Neue", "Arial"),
  size: 10.5pt,
  fill: lsc-ink,
)

#set par(
  leading: 0.68em,
  spacing: 0.9em,
)

#show raw: set text(font: ("Roboto Mono", "Menlo"), size: 9.2pt)

#show heading.where(level: 1): it => {
  v(0.5em)
  block(width: 100%, below: 0.6em)[
    #set text(font: "Roboto", size: 19pt, weight: "bold", fill: lsc-red)
    #it
    #v(-4pt)
    #line(length: 100%, stroke: 2pt + lsc-gold)
  ]
}

#show heading.where(level: 2): it => {
  v(0.75em)
  block(width: 100%, below: 0.5em)[
    #set text(font: "Roboto", size: 14pt, weight: "bold", fill: lsc-charcoal)
    #it
    #v(-4pt)
    #line(length: 100%, stroke: 1.2pt + lsc-gold)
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
#set table(
  stroke: 0.6pt + lsc-border,
  inset: 7pt,
  fill: (x, y) => if y == 0 { lsc-red } else if calc.odd(y) { white } else { lsc-alt },
)
#show table.cell.where(y: 0): set text(fill: white, weight: "bold")

#show quote: it => block(
  width: 100%,
  fill: lsc-tint,
  stroke: (left: 4pt + lsc-red),
  inset: (x: 10pt, y: 8pt),
  radius: 3pt,
  it,
)
