---
layout: ../../layouts/Markdown.astro
title: Selagraph in Ceradoc
description: Selagraph is Ceradoc's newest spoke — a model-authoring language with two modes, and the format whose superset principle is native rather than approximated.
---

# Selagraph in Ceradoc

[Selagraph](https://www.selagraph.org) is the newest spoke in the Ceradoc hub,
and the one whose superset principle is native rather than approximated. It is
a **model-authoring language with two modes**: a preamble directive selects
`mode: markup` — the default, inert — or `mode: interpretive`, where the
document is also a program over its own model.

The language itself has its own site, [www.selagraph.org](https://www.selagraph.org).
This page is Ceradoc's side of the relationship — the spoke, not the language.

## The spoke in the hub

| | |
| --- | --- |
| Extensions | `.sel` |
| Direction | in and out |
| Grammar | a structural grammar of about 300 lines and 49 typed model classes |
| Transforms | `ToCoreModel` and `FromCoreModel`, through the CoreModel hub |
| Parse lane | the Parsanol PARG artifact lane — the engine's declarative bindings lane needs hooks tracked at [ceradoc-rs#30](https://github.com/ceradoc/ceradoc-rs/issues/30) |
| Ships in | the `ceradoc` gem from 3.0.25 |

Because the hub is shared, a Selagraph document converts to and from every
other front — AsciiDoc, Markdown, CHAM, LaTeX, reStructuredText and the rest —
like any other spoke. See [the architecture](/guide/architecture) for the
hub-and-spoke contract and [the round-trip guarantee](/guide/round-trip) for
what the hub holds.

## A vocabulary authored in the same syntax

The superset principle says a new semantic type is declared data, not a parser
change. In Selagraph that is not an accommodation: a vocabulary is itself a
Selagraph document. A `module` declares its `type`, `meta` and `fn`
declarations in the same syntax as the document that uses them, so the
vocabulary needs no schema file outside the language.

In the CoreModel a declared semantic type stays data: the parser carries
`type: iso-standard.section.scope` as a string on the section node, and
nothing branches on it. What evaluates a type belongs to Selagraph's
interpretive layer (see below), not to the hub.

## Two modes

- `mode: markup` — the default and inert. `{`, `(` and the tilde sigils are
  literal text; nothing evaluates.
- `mode: interpretive` — the document is also a program: expressions read its
  own model, contexts name where the program is standing, introspection asks
  what the document contains, rules derive content, and `assert` checks the
  document against its own statements.

## What is implemented today

The released implementation — the grammar, the typed document model and the
transforms into and out of the CoreModel — reads markup mode: modules imported
and configured, typed sections, metadata blocks, interpolation carried as
text, method calls carried as nodes, review annotations, terms, cross-references
and tables.

The interpretive layer — the mode directive, module declaration, evaluation,
contexts, introspection, rules and `assert` — is specified and in progress in
[ceradoc-ruby#630](https://github.com/ceradoc/ceradoc-ruby/issues/630).

## Read more

- [Selagraph](https://www.selagraph.org) — the language, its two modes, model
  authoring and the interpretive layer
- [The superset principle](/guide/architecture#the-superset-principle)
- [Architecture](/guide/architecture)
- [The round-trip guarantee](/guide/round-trip)
