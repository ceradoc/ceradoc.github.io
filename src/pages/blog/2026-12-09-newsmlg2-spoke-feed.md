---
layout: ../../layouts/Markdown.astro
date: 2026-12-09
authors:
  - Ceradoc


title: "Ceradoc: a canonical CoreModel for AsciiDoc and Markdown"
description: "Ceradoc parses AsciiDoc and Markdown into one canonical CoreModel — interoperable document information, sealed."
---

Cera is the Latin word for wax, and refers to the sealing wax that was pressed
into documents to mark them authentic. Ceradoc applies the same principle to
document information: it parses AsciiDoc and Markdown into one canonical
CoreModel, and presses that model into the outputs that a downstream pipeline
requires.

The problem that the canonical model addresses is structural. The
same document, authored in two lightweight markup languages, carries two
different information structures; every downstream tool must therefore learn
both formats, and the interpretations do not agree. A canonical model resolves
the disagreement: the document is parsed once, sealed into the model, and
exchanged.

Ceradoc is developed as open source under the ceradoc
organization, with documentation and getting-started guides published on this
site.
