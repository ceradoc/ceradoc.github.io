---
layout: ../../layouts/Markdown.astro
title: Documentation
description: Guides for parsing, building, rendering and trusting Ceradoc.
---

# Documentation

Ceradoc turns documents into a canonical CoreModel and presses that model
into any supported format. Start here:

1. **[Getting started](/guide/getting-started)** — install the gem, parse
   AsciiDoc, Markdown, CHAM or LaTeX, and press it into another format.
2. **[Architecture](/guide/architecture)** — hub and spokes, compiled
   grammars, the Rust core, mixed formats and the information graph.
3. **[The round-trip guarantee](/guide/round-trip)** — what "sealed" means:
   idempotence, the corpus, and the shrinking divergence catalogue.

## The gems

Everything ships in one gem, `ceradoc`: the CoreModel hub, the AsciiDoc,
Markdown, CHAM and LaTeX fronts, the HTML and DOCX presses, and the
ProseMirror mirror. Native bindings live in their own runtime repositories:
Python (`ceradoc` on PyPI), TypeScript/WebAssembly (`ceradoc` on npm), and
the `ceradoc-rs` core.

| Gem | Role |
| --- | --- |
| `ceradoc` | The gem — CoreModel hub, format fronts and presses |
| `ceradoc-adoc` | Deprecated compatibility shim — depends on `ceradoc` |
| `ceradoc-markdown` | Deprecated compatibility shim — depends on `ceradoc` |
| `ceradoc-html` | Deprecated compatibility shim — depends on `ceradoc` |
| `ceradoc-docx` | Deprecated compatibility shim — depends on `ceradoc` |
| `ceradoc-mirror` | Deprecated compatibility shim — depends on `ceradoc` |

Full API documentation lives at
[ceradoc.github.io/ceradoc-ruby/](https://ceradoc.github.io/ceradoc-ruby/);
sources at [github.com/ceradoc/ceradoc-ruby](https://github.com/ceradoc/ceradoc-ruby).
