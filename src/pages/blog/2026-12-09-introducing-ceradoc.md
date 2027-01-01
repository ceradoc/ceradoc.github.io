---
layout: ../../layouts/Markdown.astro
date: 2026-12-09
authors:
  - Ceradoc
title: "Ceradoc: a canonical CoreModel for AsciiDoc and Markdown"
description: "Ceradoc parses AsciiDoc and Markdown into one canonical CoreModel and presses it into any supported output — a hub-and-spoke library with checksum-sealed grammars, byte-stable round-trips, and an editor bridge to ProseMirror."
---

Cera is the Latin word for wax, and it refers to the sealing wax that was
pressed into documents to mark them authentic. Ceradoc applies the same
principle to document information: you can parse AsciiDoc and Markdown into
one canonical CoreModel, and press that model into the outputs that your
downstream pipeline requires. The seal is not a metaphor carried by the
name alone — the library's round-trip discipline is enforced by a property
harness that requires serialization to be byte-stable, and a format adapter
that diverges from its recorded behavior is catalogued, named, and cannot
be silently re-accepted. You can see the model and its conversions at work
in the [playground](/playground) before reading further.

The problem that the canonical model addresses is structural, and the
project's own announcement states it directly: the same document, authored
in two lightweight markup languages, carries two different information
structures; every downstream tool you build must therefore learn both
formats, and the interpretations do not agree. The disagreement is not cosmetic. A
section boundary in Markdown is a run of hash marks, and its level is a
count of characters; in AsciiDoc it is a symmetric delimiter whose depth
follows an ordered list of characters. A table in one is a grid of pipes;
in the other, a delimited block with its own cell syntax. A tool that
reads both must therefore maintain two models of what a document is, and
the moment the two models disagree — on where a block ends, on whether a
line is a caption or a paragraph — the tool's output depends on which
model you consulted.

The project's origin tells the same story
from the consumption side. Standards documents — ISO, IEC, CEN — are
authored in AsciiDoc and Markdown and consumed as XML, HTML, DOCX, and
JSON, and every lossy hop between those formats erodes the document: an
attribute dropped at one boundary, a block delimiter flattened at another,
an identifier lost where the receiving format had no slot for it. In a
normative document the erosion is not an aesthetic loss; a dropped
identifier breaks a cross-reference, and a lost attribute silently changes
how a clause is rendered.

Ceradoc resolves the disagreement by parsing once and exchanging: the
document is parsed into the CoreModel, sealed, and rendered outward from
that single representation.

## The CoreModel

The CoreModel is the hub of the [architecture](/guide/architecture), and
its design is that of a typed, format-agnostic document model built on
[lutaml](https://github.com/lutaml/lutaml) (formerly published as
`lutaml-model`), the same declarative modeling library that carries the
Ribose network's data formats. When you build the model on lutaml, the
model is declared rather than hand-wired: attributes, types, defaults, and serialization
mappings are statements about the model that the library enforces, and
every format adapter works against typed structures instead of untyped
hashes, so a conversion error surfaces as a type error at the boundary
where it occurred. Its documented classes name the parts of a document rather than
the parts of a markup language: a document is composed of structural
elements, which carry an element type of document or section, a title, a
nesting level from one to five, an identifier, their children, and their
attributes; blocks carry content, a delimiter type drawn from the AsciiDoc
delimiters, an optional language, a title, and an identifier; and list
blocks, inline elements, tables, and images are classes of their own.

Beyond the visible classes, the model gives first-class typed slots to the
artifacts that conversions usually destroy: identifiers that authors chose
deliberately, document attributes, include edges, and emphasis constraints
each have a declared place in the model, so a conversion cannot lose them
for lack of anywhere to put them. This is the property that makes the
model canonical rather than merely intermediate: a document's information
is fully represented, with nothing living in comments, escape hatches, or
format-specific side channels. A canonical model also gives the
ecosystem a vocabulary for comparison: two documents can be diffed as
models, and a conversion between two formats can be tested as a model
equality rather than as a string comparison, which is what makes the
round-trip discipline in the section below mechanical rather than
editorial.

A mirror of the model, shipped in the core gem as `Ceradoc::Mirror`, emits
the CoreModel as ProseMirror-compatible JSON and YAML, so that editor
applications built on ProseMirror — the document model underneath many web
editors — can open, edit, and save a document's semantic content without
ever touching the markup grammars directly.

## Hub and spoke

The architectural consequence of the hub is counted in transformers. A
library that converts between N formats pairwise needs N(N−1) transformers,
each an independent opportunity for divergence, and the combinations grow
quadratically. Ceradoc's hub-and-spoke design needs 2N: every format ships
a transformer into the CoreModel and a transformer out of it, and every
conversion is the composition of two spokes through the hub. When you add
a format, you add two spokes, not N new converters, and the model is the
single place where semantics are defined.

The grammars that implement the spokes are themselves engineered as
artifacts. Each front-end's grammar lives in a single Parsanol `.parg`
source — the same grammar-artifact discipline the Etassia diagram engine
applies — compiled into a checksum-sealed artifact, with a native parsing
engine, a Ruby parity engine, and differential specifications between
them, so that a grammar change is a versioned, verified event rather than
an edit inside a parser. The differential specifications run both engines
over the same corpus and require agreement, which is what keeps the
native engine's speed from becoming a second, divergent definition of the
grammar: where the two disagree, the build fails, and the disagreement is
resolved in the grammar rather than in whichever engine noticed it.

The spoke structure also disciplines the library's architecture: no spoke
depends on another spoke, because no format meets another format — every
format meets the model. The fronts and presses now ship in the one `ceradoc`
gem; the former per-format gem names remain as deprecated compatibility
shims that depend on it.

## The formats

Today the spokes cover the formats of the authoring-and-consumption loop
the project was built for. On the input side, Ceradoc parses AsciiDoc;
Markdown, defined as CommonMark with the GitHub Flavored Markdown
extensions, with authored block identifiers carried through the Kramdown
inline attribute list syntax on the Metanorma path; HTML; and DOCX,
parsed through the Uniword library. On the output side, it presses the
CoreModel into AsciiDoc, Markdown, HTML in two themes, DOCX as
WordprocessingML, and ProseMirror JSON.

The project publishes its fidelity honestly, as a feature matrix rather
than as a claim. AsciiDoc and Markdown round-trip in full in both
directions; HTML round-trips partially; DOCX is parsed and produced through
Uniword. The matrix is documentation of exactly where the seals hold and
where work continues, and it is part of the repository, so a consumer's
decision can rest on stated boundaries rather than on trial and error.

The two HTML themes reflect the two consumers the outputs serve: the
classic theme renders the document as traditional published HTML, and the
modern theme renders for the current web, with the choice belonging to
the pipeline rather than to the library. The DOCX output is Word 2007
WordprocessingML, the form Word opens natively, which is the requirement
that authoring and review committees actually place on a pipeline: a
document must arrive in Word, and it must arrive without its structure
flattened to plain paragraphs.

## Sealed round-trips

Round-tripping is where Ceradoc's name earns its meaning, and the
mechanism is explicit. A property harness enforces byte-stable
serialization idempotence: parsing a document and rendering it back must
reproduce the same bytes, and rendering an already-rendered document must
change nothing. The second half of the property is the one that catches
the failures other test suites miss: a converter that passes once can
still drift — a normalization applied on the second pass, a delimiter
style that changes between render and re-render — and only an idempotence
check makes that drift a failure. Divergences from the property are catalogued in a
`known_failures.yml` whose entries are named, and the catalogue may only
shrink — a change that reintroduces a catalogued divergence is a build
failure. The round-trip corpus is drawn from real standards corpora,
including the full ISO 14911 Rice document set of the Metanorma samples,
forty-six files that exercise the constructs a standards document
actually carries: titled annexes with deep nesting, delimited blocks with
languages, tables with headers and footnotes, document attributes, and
authored identifiers that cross-references rely on.

The result is the guarantee the name promises: a document that enters the
model comes out with its information intact, and your pipeline can pass a
document through the CoreModel without auditing the hop each time. The
[round-trip guide](/guide/round-trip) describes the harness and corpus in
detail.

## The Metanorma path

Ceradoc began as Coradoc in the Metanorma ecosystem — the project
absorbed the reverse_adoc library in 2024, was renamed Coridoc and then
Ceradoc in November 2026, and its repository lineage runs unbroken from
the original. The Metanorma relationship remains available as an
integration: the library can build a native Metanorma document object
from the CoreModel, with the ISO variant supported, so a document authored
in Markdown can enter the Metanorma rendering pipeline without being
hand-rewritten in AsciiDoc.

The integration is bounded by design. The builder is a bounded semantic
producer: where the CoreModel carries a construct the target document
model cannot express, it raises an UnsupportedNode error rather than
approximating, so a conversion either preserves the document's semantics
or refuses loudly — the same honesty the feature matrix applies to
formats, applied to semantics. The refusal is also diagnostic: the error
names the node that could not be represented, so an author resolves the
construct in the source rather than discovering a silent approximation in
the rendered standard.

The editor bridge completes the pipeline around the model. Because the
mirror emits the CoreModel as ProseMirror-compatible JSON, an editor
session and a publishing pipeline operate on the same
representation: an editor saves through the mirror, the pipeline parses
through a spoke, and both meet in the model — which is why the model's
typed slots for authored identifiers and attributes matter in practice,
since they are precisely the fields an editor must preserve and a
publisher must render.

## Usage

The library is a Ruby gem, and the command line interface follows the
hub-and-spoke shape. The [getting-started guide](/guide/getting-started)
walks you through installation and your first conversion. You can convert a
document directly between formats:

```
ceradoc convert document.adoc -t html
```

parsed into the canonical model itself, for pipelines that want to
operate on the model:

```ruby
core = Ceradoc.parse_file("document.adoc", format: :asciidoc)
```

and the installed formats are listed with `ceradoc formats`. The parse API
is also the seam for custom consumers: if your organization has its own
document model, you can read the CoreModel — as Ruby objects or through
the mirror's JSON — and press it into its own outputs, extending the
architecture the way the architecture extends. Install the gem with
`gem install ceradoc` from [RubyGems](https://rubygems.org/gems/ceradoc):
it brings the CoreModel hub, the AsciiDoc and Markdown fronts, the HTML
and DOCX presses, and the ProseMirror mirror.
The former per-format gem names — `ceradoc-adoc`, `ceradoc-markdown`,
`ceradoc-html`, `ceradoc-docx`, and `ceradoc-mirror` — remain on RubyGems
as deprecated compatibility shims that depend on `ceradoc`. The core
library is licensed under the MIT license.

## History and availability

The project's history is the history of its model. Ceradoc's lineage
begins with Coradoc's first release in January 2023 and continues through
the absorption of reverse_adoc in May 2024 into the rename that settled
the identity in November 2026; the legacy `coradoc` gems remain frozen on
RubyGems and the current line is the one this announcement describes. The
monorepo under the [ceradoc organization](https://github.com/ceradoc)
carries the `ceradoc` gem, the compatibility shims, the Rust core, the
round-trip harness and corpus, and the examples; the [documentation](/guide/),
the [getting-started guide](/guide/getting-started), the
[architecture guide](/guide/architecture), and the
[round-trip guide](/guide/round-trip) are published on this site.

Ceradoc is developed in the open in the
[ceradoc-ruby repository](https://github.com/ceradoc/ceradoc-ruby). When
you author in either of the two dominant lightweight markup languages,
your document parses into one canonical model — and from that model, you
choose the output, because the seal is on the information, not on the
format. Where a format cannot carry a construct, the library says
so, by entry in a feature matrix, by a catalogued divergence, or by a
raised error; and where it can, the round trip is byte-stable, on every
run, in both directions.
