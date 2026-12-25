---
layout: ../../layouts/Markdown.astro
title: Architecture
description: Hub and spokes, compiled grammars, the Rust core, and the bidirectional translation pairs.
---

# Architecture

Ceradoc is a hub-and-spoke library. Everything routes through the CoreModel;
nothing talks from format to format directly.

## The three stages

1. **Serialization syntax** — the grammar of each format lives in a single
   `.parg` source, compiled by [parsanol](https://rubygems.org/gems/parsanol)
   into a sealed artifact. The grammar source is the only source of truth.
2. **Serialization model** — each format has its own typed model classes
   (AsciiDoc's document model, Markdown's document model, CHAM's shared model
   for `cham.md` and `cham.adoc`, LaTeX's 37 typed classes,
   reStructuredText's 41, Selagraph's 49), generated and checked against the
   grammar.
3. **The CoreModel** — the harmonized hub. Every format translates into it
   on the way in and out of it on the way back.

## The superset principle

A front does not parse the lowest common denominator of its language. It parses
an **extendable superset**: a document may carry an open-defined set of expanded
semantics, and a new semantic type is *declared data* — a vocabulary the document
imports and configures — rather than a parser change. The CoreModel holds such a
declared type as data, so a semantic vocabulary can grow while the engine stays
still.

Selagraph is the newest spoke, and the one where that is the design rather than
an accommodation: it is a **model-authoring language with two modes**. A
preamble directive selects `mode: markup` — the default, inert — or
`mode: interpretive`, where the document is also a program over its own model.
A vocabulary is itself a Selagraph document — `type`, `meta` and `fn`
declarations in the same syntax — so the superset principle is native rather
than approximated.

Ceradoc reads the markup layer today: `use iso-standard` declares the
vocabulary, blocks carry namespaced semantic types (`~~ Scope` with
`type: iso-standard.section.scope`), and metadata, references, terms and
review annotations are all constructs. The interpretive layer is specified and
in progress in
[ceradoc-ruby#630](https://github.com/ceradoc/ceradoc-ruby/issues/630); the
language itself is documented at [www.selagraph.org](https://www.selagraph.org).
The principle is specified as Ceradoc specification CD 2, *The superset
principle*, among the [seven specifications](/docs/) (CD 1–CD 7).

## The Selagraph spoke

Selagraph is the youngest front and the one whose vocabulary is authored in
the same syntax as its documents. Its role in the hub is the spoke's role:
`.sel` parses into the CoreModel through `ToCoreModel` and serializes back
through `FromCoreModel`, with the same round-trip guarantee as every other
front. The difference is that its superset principle is native rather than
approximated. [Selagraph in Ceradoc](/guide/selagraph) covers the spoke; the
language has its own site at [www.selagraph.org](https://www.selagraph.org).

## Mixed formats and the graph

Parsing is graph-first: `include::` and `embed::` directives become
`CoreModel::Include` and `CoreModel::Embed` link nodes rather than performing
file I/O during parse. Explicit passes then splice the graph:

- `Ceradoc.resolve_includes` resolves include edges, including cross-format
  targets (Markdown including AsciiDoc, CHAM including Markdown, and so on).
- `Ceradoc.resolve_embeds` adopts whole documents with header and clause
  policy.
- `Ceradoc.resolve_snippets` resolves typed `EmbeddedContent` snippets — for
  example multiple snippets inside a table cell.
- `Ceradoc.information_graph` exposes the whole document as typed nodes and
  edges with source provenance, ready for analysis without materializing a
  flat file.

The format catalog dispatches by registered extension, preferring the
longest match so `.cham.md` and `.cham.adoc` stay CHAM while `.md` and
`.adoc` remain Markdown and AsciiDoc.

## Bidirectional pairs

Each front-end ships two transformers that are equally load-bearing:

- `ToCoreModel` — parse direction: format model to CoreModel.
- `FromCoreModel` — rebuild direction: CoreModel to format model.

One-aspect lossiness is not accepted as one-directionality: the CoreModel
carries what round trips need — authored IDs, nested lists, include edges,
document attributes, emphasis constraint — so the rebuild is the document.

## Why compiled grammars

The parsers do not hand-walk text. Each `.parg` grammar compiles to a
checksum-sealed artifact and runs on a native engine, with a Ruby engine as
parity reference. Differential specs hold both engines to identical output,
and grammar-level parity specs cover a standing corpus.

## The Rust core and the four runtimes

The same sealed artifacts run on a Rust core, `ceradoc-rs`, which executes
the grammar through parsanol and applies the embedded model-bindings table
without a Ruby runtime in the loop. The model schema is shared
runtime-neutrally between the Ruby models, the Rust crate and the generated
TypeScript types.

The crate *is* the engine: Ruby, Python and TypeScript/JavaScript bind it, so
all four runtimes parse with the same sealed `.parg` grammars against the same
canonical document model. Each ships from its own repository — Ruby
(`ceradoc` on RubyGems, the reference implementation with a native extension),
Rust (`ceradoc` on crates.io), Python (`ceradoc` on PyPI, a pyo3 binding) and
TypeScript/WebAssembly (`ceradoc` on npm, a wasm-bindgen binding). Current
versions are in [the runtimes section](/#runtimes).

The AsciiDoc parse lane routes through the native engine when its binding is
built and falls back to the pure-Ruby lane otherwise. LaTeX and Selagraph
cannot yet use the engine's declarative bindings lane — the hooks they need
live in the Rust core, tracked as
[ceradoc-rs#30](https://github.com/ceradoc/ceradoc-rs/issues/30) — so those two
formats parse through the Parsanol PARG artifact lane.

## The harness

The round-trip property harness runs a real corpus — fixtures, generated
edge cases, and a full ISO standard document — on every change. It enforces
serialization idempotence and catalogues known divergences that may only
shrink. See [the round-trip guarantee](/guide/round-trip).

## Adding a format

A format is a typed parsing model, a grammar where one is needed, and two
transformers (`ToCoreModel` and `FromCoreModel`). A front implements the parse
direction and, where the format can be written back, the rebuild direction;
anything it can express converts through the CoreModel to every other target.
No hub changes. That is the hub-and-spoke contract.
