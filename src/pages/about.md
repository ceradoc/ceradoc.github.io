---
layout: ../layouts/Markdown.astro
title: About
description: Ceradoc — the seal of interoperable document information. The name, the mark, the origin, and the ecosystem.
---

# About Ceradoc

**Ceradoc** is a hub-and-spoke document transformation library. Documents are
parsed into a canonical **CoreModel**, and every supported format talks to
that hub — never to another format directly. Add a new format, and it converts
to and from all the others for free.

## The name

**Ceradoc** = **Cera** + **Doc**:

- **Cera** — Latin for *wax*. For over two thousand years, a document's
  authority traveled under a seal pressed into wax. The seal proved identity,
  integrity and origin; it was tamper-evident; and it was permanent — it
  could not be quietly rewritten without showing.
- **Doc** — *document*. The subject matter: semantically typed, faithful,
  interoperable documents.

Together: **the seal of interoperable document information**. The canonical
CoreModel is the matrix — the engraved stamp — and every output format is a
press of that stamp into fresh wax. The document that arrives is the document
that was sealed.

## The mark

The Ceradoc seal is a scalloped wax disc in sealing-wax red, with an
engraved inner ring and the Cera monogram. The scalloped edge is not
decoration — it is how real wax takes the impression of the matrix, and no
two presses are exactly alike.

## The colors

The palette comes from the seal itself and the desk it rests on:

- **Sealing wax** (oxblood red) — the wax body, primary accent
- **Brass** — the matrix and handle, used for highlights
- **Patina** (verdigris green) — what aged brass earns; links and quiet
  accents
- **Parchment ink** — the light of the page itself
- **Umber night** — the warm, wax-dark canvas

## Origin story

Ceradoc solves a concrete problem: standards documents (ISO, IEC, CEN and
friends) are authored in AsciiDoc and Markdown, consumed as XML, HTML, DOCX
and JSON, and every lossy hop between those formats erodes the document.
Rather than pair every format with every other format, Ceradoc gives them
one hub: parse into the CoreModel, press out any format, and keep the
round trip byte-stable.

The project began as **Coradoc** in the Metanorma ecosystem, became
**Coridoc** (cor, Latin for *heart* — the CoreModel as the heart every
document beats through), and is now **Ceradoc**: the heart keeps the model
beating, and the seal is what makes its output trustworthy.

## Mission statement

Ceradoc's mission is **interoperable document information** that never has
to choose between fidelity and reach. A document should keep its identity,
integrity and structure no matter how many formats it passes through.

## The ecosystem

Everything ships in the one [ceradoc](https://rubygems.org/gems/ceradoc) gem
— the CoreModel hub, every format front and press (AsciiDoc, Markdown, HTML,
DOCX, ODT, OSCAL, CHAM, LaTeX, reStructuredText, Selagraph), the ProseMirror
mirror, and native-language markup normalization for CJK input. The former
per-format gem names remain published as deprecated compatibility shims that
depend on `ceradoc`:

| Gem | Role |
| --- | --- |
| [ceradoc](https://rubygems.org/gems/ceradoc) | The gem — CoreModel hub, format fronts and presses |
| [ceradoc-adoc](https://rubygems.org/gems/ceradoc-adoc) | Deprecated compatibility shim |
| [ceradoc-markdown](https://rubygems.org/gems/ceradoc-markdown) | Deprecated compatibility shim |
| [ceradoc-html](https://rubygems.org/gems/ceradoc-html) | Deprecated compatibility shim |
| [ceradoc-docx](https://rubygems.org/gems/ceradoc-docx) | Deprecated compatibility shim |
| [ceradoc-mirror](https://rubygems.org/gems/ceradoc-mirror) | Deprecated compatibility shim |

Under the hub sit the machinery gems: [lutaml](https://rubygems.org/gems/lutaml)
(formerly `lutaml-model`) for typed serialization,
[parsanol](https://rubygems.org/gems/parsanol) for the compiled grammar
runtimes, [leptris](https://rubygems.org/gems/leptris) for HTML processing and
[uniword](https://rubygems.org/gems/uniword) for OOXML.

The engine is implemented once in Rust, `ceradoc-rs`, which executes the same
sealed PARG artifacts against a model schema shared with the Ruby models. The
other three runtimes bind that engine — the same sealed grammars, the same
canonical document model — and each ships from its own repository:

| Runtime | Package | Registry | Repository |
| --- | --- | --- | --- |
| Ruby | `ceradoc` | [RubyGems](https://rubygems.org/gems/ceradoc) | [`ceradoc-ruby`](https://github.com/ceradoc/ceradoc-ruby) |
| Rust | `ceradoc` | [crates.io](https://crates.io/crates/ceradoc) | [`ceradoc-rs`](https://github.com/ceradoc/ceradoc-rs) |
| Python | `ceradoc` | [PyPI](https://pypi.org/project/ceradoc/) | [`ceradoc-py`](https://github.com/ceradoc/ceradoc-py) |
| TypeScript / JavaScript | `ceradoc` | [npm](https://www.npmjs.com/package/ceradoc) | [`ceradoc-ts`](https://github.com/ceradoc/ceradoc-ts) |

Current versions are in [the runtimes section](/#runtimes). The Ruby gem's
AsciiDoc parse lane routes through the native engine when the binding is built
and falls back to pure Ruby otherwise.

The semantics are specified too, not only implemented: the
[Ceradoc specifications](/docs/) — seven documents, CD 1–CD 7 — cover the
generic document model, the superset principle, and the AsciiDoc, Markdown,
LaTeX, reStructuredText and Selagraph supersets. [Selagraph](https://www.selagraph.org),
the newest spoke, is a model-authoring language with two modes: a vocabulary
is authored in the same syntax, and the interpretive layer — where the
document is also a program — is specified and in progress in
[ceradoc-ruby#630](https://github.com/ceradoc/ceradoc-ruby/issues/630). The
language has its own site, and
[Selagraph in Ceradoc](/guide/selagraph) covers the spoke's place in the hub.

## Use cases

- **Standards authoring** — author in AsciiDoc, deliver HTML, DOCX and XML
  from one source, without hand-maintaining each.
- **Document conversion** — move between AsciiDoc and Markdown without the
  usual flattening of links, emphasis and lists.
- **Tooling and review** — read any supported format into the CoreModel and
  build editors, linters and previews on one typed model.
- **Faithful archives** — seal a document today; the round-trip harness
  keeps re-opening it as itself.

## The fidelity envelope

Ceradoc states its guarantees explicitly. Round trips through the CoreModel
are held byte-stable by a property harness that runs a real corpus —
including a full ISO standard document — on every change. Constructs the
model cannot yet seal are rejected loudly, never silently rewritten. The
catalogue of open divergences lives in the monorepo's round-trip harness and
only ever shrinks. The limits that are known today are written down in
[the round-trip guarantee](/guide/round-trip) rather than left to be
discovered.
