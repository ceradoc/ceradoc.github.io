---
layout: ../../layouts/Markdown.astro
title: Documentation
description: Guides for parsing, building, rendering and trusting Ceradoc.
---

# Documentation

Ceradoc turns documents into a canonical CoreModel and presses that model
into any supported format. Start here:

1. **[Getting started](/guide/getting-started)** — install the gem, parse
   AsciiDoc, Markdown, CHAM, LaTeX, reStructuredText or Selagraph, and press
   it into another format.
2. **[Architecture](/guide/architecture)** — hub and spokes, compiled
   grammars, the Rust core, mixed formats and the information graph.
3. **[The round-trip guarantee](/guide/round-trip)** — what "sealed" means:
   idempotence, the corpus, the shrinking divergence catalogue, and the limits
   that are stated rather than implied.
4. **[Selagraph in Ceradoc](/guide/selagraph)** — the newest spoke: a
   model-authoring language with two modes, whose vocabulary is authored in
   the same syntax.

The normative side lives in the [Ceradoc specifications](/docs/) — seven
specifications (CD 1–CD 7) covering the generic document model, the superset
principle, and the AsciiDoc, Markdown, LaTeX, reStructuredText and Selagraph
supersets.

## The formats

| Format | Extensions | Direction |
| --- | --- | --- |
| AsciiDoc | `.adoc`, `.asciidoc` | in and out |
| Markdown | `.md`, `.markdown`, `.mdown`, `.mkd` | in and out |
| HTML | `.html`, `.htm` | in and out |
| DOCX | `.docx` | in and out |
| ODT | `.odt` | in and out |
| OSCAL | `.oscal.json`, `.oscal.yaml`, `.oscal.yml`, `.oscal.xml` | in and out |
| CHAM | `.cham`, `.cham.md`, `.cham.adoc` | in and out |
| LaTeX | `.tex`, `.latex` | in and out |
| reStructuredText | `.rst` | in and out |
| Selagraph | `.sel` | in and out |
| Mirror | `.mirror.json`, `.mirror.yaml`, `.mirror.yml` | in and out |

Native-language markup normalization for CJK input sits alongside the fronts,
so Chinese, Japanese and Korean markup reaches the same hub.

## Selagraph

[Selagraph](https://www.selagraph.org) is the newest spoke, and the one where
the superset principle is native rather than approximated. It is a
**model-authoring language with two modes**: `mode: markup` — the default,
inert — or `mode: interpretive`, where the document is also a program over its
own model. A vocabulary is itself a Selagraph document, so a semantic type
needs no schema file outside the language. Ceradoc reads the markup layer
today; the interpretive layer is in progress in
[ceradoc-ruby#630](https://github.com/ceradoc/ceradoc-ruby/issues/630). See
[Selagraph in Ceradoc](/guide/selagraph) for the spoke's place in the hub.

## The runtimes

One engine, four published runtimes. The Rust crate is the core; Ruby, Python
and TypeScript/JavaScript bind it, so the same sealed `.parg` grammars and the
same canonical document model run everywhere:

- Ruby — [`ceradoc`](https://rubygems.org/gems/ceradoc) on RubyGems, the
  reference implementation with a native extension.
- Rust — [`ceradoc`](https://crates.io/crates/ceradoc) on crates.io, the core.
- Python — [`ceradoc`](https://pypi.org/project/ceradoc/) on PyPI, a pyo3
  binding of the Rust core.
- TypeScript / JavaScript — [`ceradoc`](https://www.npmjs.com/package/ceradoc)
  on npm, a wasm-bindgen binding of the Rust core.

Current versions are in [the runtimes section](/#runtimes) of the home page.

## The gems

Everything ships in one gem, `ceradoc`: the CoreModel hub, every format front
and press, and the ProseMirror mirror.

| Gem | Role |
| --- | --- |
| `ceradoc` | The gem — CoreModel hub, format fronts and presses |
| `ceradoc-adoc` | Deprecated compatibility shim — depends on `ceradoc` |
| `ceradoc-markdown` | Deprecated compatibility shim — depends on `ceradoc` |
| `ceradoc-html` | Deprecated compatibility shim — depends on `ceradoc` |
| `ceradoc-docx` | Deprecated compatibility shim — depends on `ceradoc` |
| `ceradoc-mirror` | Deprecated compatibility shim — depends on `ceradoc` |

Full API documentation lives at
[www.ceradoc.org/ceradoc-ruby/](https://www.ceradoc.org/ceradoc-ruby/);
sources at [github.com/ceradoc/ceradoc-ruby](https://github.com/ceradoc/ceradoc-ruby).
