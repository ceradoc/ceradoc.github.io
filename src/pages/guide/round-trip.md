---
layout: ../../layouts/Markdown.astro
title: The round-trip guarantee
description: What "sealed" means — idempotence, the corpus, the shrinking catalogue, and the limits Ceradoc states up front.
---

# The round-trip guarantee

"Sealed" is not a metaphor without receipts. Ceradoc pins its fidelity with
a property harness that runs on every change.

## The properties

1. **Idempotence** — serializing the re-parse of a serialization reproduces
   it byte-for-byte. A document that has been through the hub once is a
   fixed point.
2. **Catalogued divergence** — every case the harness cannot yet hold is
   listed in `known_failures.yml` with a reason. The list may only shrink:
   a catalogued case that starts passing must have its entry removed, and
   an uncatalogued failure fails the suite.

## The corpus

The harness runs fixtures, generated edge cases, and a standing real-world
corpus — currently the full ISO 14911 *Rice* standard document set from
`mn-samples-iso`: forty-six files across body sections, annexes,
bibliography and translations.

## How to read a failure

The checker reports a stage (`parse`, `model`, `canonical`, `timeout`), a
JSON-path to the first differing node, and both snippets. A `model`-stage
failure means the CoreModel itself changed across the round trip; a
`canonical` failure means serialization is not a fixed point.

## Sealing rules

- Constructs the model cannot seal are **rejected loudly** (an explicit
  error), never silently rewritten into prose.
- Document attributes, authored IDs, include edges and emphasis constraint
  are carried by the CoreModel as first-class typed slots.
- When a guarantee cannot hold for a construct, the guarantee is stated as
  an envelope in the documentation instead of being implied.

## Stated limits

The envelope, as it stands today. These are known, tracked, and stated here
rather than left to be discovered:

- **Citations into AsciiDoc or Markdown** — neither format can express a
  citation, so a citation degrades to a cross-reference when it is converted
  into either of them. Nothing is invented to fill the gap.
- **reStructuredText normalization** — a simple table round-trips as a grid
  table, and a non-docinfo field list round-trips as a definition list.
- **The declarative bindings lane** — LaTeX and Selagraph cannot yet use it,
  because the hooks they need live in the Rust core
  ([ceradoc-rs#30](https://github.com/ceradoc/ceradoc-rs/issues/30)). Both
  parse through the Parsanol PARG artifact lane meanwhile; the grammars and the
  CoreModel transforms are the same either way.
- **The interpretive layer** — Selagraph's `mode: interpretive` layer is
  specified and in progress
  ([ceradoc-ruby#630](https://github.com/ceradoc/ceradoc-ruby/issues/630)).
  Ceradoc reads the markup layer today.
