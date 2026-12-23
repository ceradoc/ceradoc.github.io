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
   for `cham.md` and `cham.adoc`, LaTeX's parsing model), generated and
   checked against the grammar.
3. **The CoreModel** — the harmonized hub. Every format translates into it
   on the way in and out of it on the way back.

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

## The Rust core

The same sealed artifacts run on a Rust core, `ceradoc-rs`, which executes
the grammar through parsanol and applies the embedded model-bindings table
without a Ruby runtime in the loop. The model schema is shared
runtime-neutrally between the Ruby models, the Rust crate and the generated
TypeScript types.

The AsciiDoc parse lane routes through the native engine when its binding is
built and falls back to the pure-Ruby lane otherwise. Native bindings ship
from their runtime repositories: Ruby (`ceradoc` on RubyGems), Python
(`ceradoc` on PyPI), TypeScript/WebAssembly (`ceradoc` on npm), all backed by
the `ceradoc-rs` core.

## The harness

The round-trip property harness runs a real corpus — fixtures, generated
edge cases, and a full ISO standard document — on every change. It enforces
serialization idempotence and catalogues known divergences that may only
shrink. See [the round-trip guarantee](/guide/round-trip).

## Adding a format

A format is a typed parsing model, a grammar where one is needed, and two
transformers (`ToCoreModel` and `FromCoreModel`). Input-only formats such as
LaTeX implement the parse direction and convert through the CoreModel to any
target. No hub changes. That is the hub-and-spoke contract.
