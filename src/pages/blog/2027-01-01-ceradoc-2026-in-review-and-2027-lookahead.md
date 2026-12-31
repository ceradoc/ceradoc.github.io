---
layout: ../../layouts/Markdown.astro
date: 2027-01-01
authors:
  - Ceradoc
title: "Ceradoc in 2027: the seal of 2026 and the programme for the year"
description: "The Ceradoc team wishes the community a happy New Year. In 2026 the project settled its name, published the canonical CoreModel for AsciiDoc and Markdown, carried the same sealed grammar engine into Ruby, Rust, Python and TypeScript, and filled in the formats, the tooling and the specifications. This post records what shipped, what the repository names as the next work, and the boundaries that remain."
---

As 2026 closes and 2027 begins, the Ceradoc team thanks everyone who tried
the library, reported a document that did not round-trip, contributed a
grammar rule or a fixture, and read the specifications — and wishes the
community a happy New Year. In 2026 the project settled its name as
Ceradoc, published the canonical CoreModel for AsciiDoc and Markdown,
carried one sealed grammar engine into four runtimes — Ruby, Rust, Python
and TypeScript/WebAssembly — and, through the December release line, filled
in the formats, the tooling and the specifications. The Ruby gem `ceradoc`
published 3.0.0 on 2026-11-24 and 3.0.54 on 2026-12-31, 116 gem releases
across the year.

## The name, the model and the seal

The project began as Coradoc in the Metanorma ecosystem — its first
release was in January 2023 — absorbed `reverse_adoc` in May 2024, and was
renamed through Coridoc to **Ceradoc** in November 2026. The name is
*cera* (Latin: wax, the sealing wax pressed into a document to mark it
authentic) and *doc*; the seal is the round-trip discipline the library
enforces. The announcement on 2026-12-09, [Ceradoc: a canonical CoreModel
for AsciiDoc and Markdown](/blog/2026-12-09-introducing-ceradoc/), set out
the model the year's releases implement.

The CoreModel is the hub. Each format talks only to the hub — a front
parses into the model, a press serializes from it — so a library converts
between N formats with 2N spokes instead of N(N−1) pairwise transformers.
The model is a typed, format-agnostic document model built on `lutaml`:
sections carry a type, title, nesting level, identifier, children and
attributes; blocks carry content, a delimiter type, language, title and
identifier; list blocks, inline elements, tables and images are classes of
their own. The artifacts conversions usually destroy — authored
identifiers, document attributes, include edges and emphasis constraints —
have typed slots, and a mirror of the model, `Ceradoc::Mirror`, emits the
CoreModel as ProseMirror-compatible JSON and YAML for editor applications.

The grammars that implement the spokes are artifacts as well: each format
is defined by one Parsanol `.parg` grammar compiled into a checksum-sealed
artifact, run by a native Rust engine (`ceradoc-rs`) and a Ruby parity
engine, with differential specifications that require both engines to
agree. A grammar change is a versioned, verified event rather than an edit
inside a parser.

## The year of the formats

The 2026 release line turned a two-format library into a hub that speaks
eleven document forms. At the end of the year the feature matrix records
AsciiDoc, Markdown, HTML, DOCX, CHAM, LaTeX, reStructuredText, Selagraph
and Mirror JSON/YAML as parsed and serialized, ODT as input-only, and
OSCAL as output-only.

The late-December work bound each lane to the shared engine:

- **AsciiDoc and Markdown** run through the engine's declarative model
  bindings, with the format's `model_bindings` table embedded in its sealed
  artifact.
- **LaTeX, Selagraph, reStructuredText and CHAM** run through the native
  engine's hub transform and serializer, pinned against the sealed vector
  corpus by `native_shadow_spec.rb`.
- **HTML** runs through the engine's HTML lane (moxml-rs and leptris-rs)
  in both directions; **ODT and DOCX** run through the engine's container
  hub lane, with DOCX's hub lane including the package serializer.
- **OSCAL** is projected from the CoreModel hub and serialized as YAML,
  JSON or XML.
- **Mirror** serialization is projected by the engine, and Mirror JSON and
  YAML can be read back into the CoreModel through the Ruby Mirror lane.

The forms themselves were new in 2026. LaTeX arrived as a structural
grammar with a typed model and a pinned citation; reStructuredText and
Selagraph arrived as structural grammars with typed classes and transforms
both ways; CHAM is one typed model for both its `.cham.md` and `.cham.adoc`
representations; ODT and OSCAL joined through the container and output
lanes. Native-language markup normalization for CJK input sits alongside
the fronts, so Chinese, Japanese and Korean markup reaches the same hub in
CHAM, AsciiDoc and Markdown.

The round-trip harness held the seal to its promise. The property harness
requires serialization to be byte-stable — rendering an already-rendered
document must change nothing — and lists every divergence it cannot yet
hold in `known_failures.yml`, whose entries may only shrink. With the
3.0.54 wave the catalogue is empty: the remaining AsciiDoc, Markdown and
reStructuredText corpus cases round-trip, and the corpus includes the full
ISO 14911 *Rice* standard document set of forty-six files. The harness
reports a failing case with its stage (`parse`, `model`, `canonical`), a
JSON path to the first differing node, and both snippets.

## One engine, four runtimes, and the tools around it

The engine is implemented once in Rust and published four times. As of
2027-01-01 the published versions are the Ruby gem `ceradoc` 3.0.54, the
Rust crate 0.1.7, the Python wheel 0.1.9 (a pyo3 binding) and the
TypeScript/WASM package 0.1.8 (a wasm-bindgen binding). All four run the
same sealed grammars against the same model schema, and the release series
keeps the runtimes pinned and synced.

December also added the tools that sit around the conversion core:

- `ceradoc refs` reports cross-reference, anchor, include and image
  integrity over a document set, with a typed report and `--exit-code` for
  CI gating.
- `Ceradoc.fingerprint` (and `ceradoc hash`) hashes the canonical CoreModel
  tree to a SHA-256 digest that is stable across formatting and, where a
  conversion preserves meaning, across formats.
- `Ceradoc::Cache` is a content-addressed conversion cache keyed by input
  bytes, formats, options, version and the sealed grammar checksums;
  `ceradoc convert --cache DIR` consults it with byte-identical output.
- `ceradoc lsp` provides a language server: definition, document links,
  references, anchor rename and code actions.
- `ceradoc serve` runs a dependency-free HTTP/JSON conversion API with an
  OpenAPI 3.1 description; `ceradoc mcp` serves MCP tools, resources and
  prompts for AI clients.
- Selagraph gained its edition 5 model fill-in syntax and LML document
  fill-in inside evaluation, and CoreModel document-profile labels ride the
  wire and the Mirror projection.

The AsciiDoc parser also stopped degrading quadratically inside delimited
blocks: a 1.18 MB preprocessed ISO 10303-41 document that took more than
twelve minutes of CPU now parses in about 23 seconds.

The website at [www.ceradoc.org](https://www.ceradoc.org) accompanies the
library: the [getting-started](/guide/getting-started),
[architecture](/guide/architecture) and [round-trip guarantee](/guide/round-trip)
guides, [Selagraph in Ceradoc](/guide/selagraph), seven published
specifications (CD 1–CD 7), and a [playground](/playground) that runs the
published WebAssembly package in the browser over the AsciiDoc and Markdown
grammars, with a semantic diff and a fidelity panel that reads the converted
output back and diffs it against the source CoreModel. The Metanorma bridge
moved to the `metanorma` gem in 3.0.26; it remains a bounded semantic
producer that raises `UnsupportedNode` rather than approximating a construct
the target model cannot express.

## The 2027 look-ahead

The repository records no dated 2027 roadmap, and the project does not
invent dates it has not committed to. What it does record is specific and
named:

- **The open change at the turn of the year** is `#807`, "Preserve AsciiDoc
  section scope through block headers and list continuations", in review on
  the Ruby repository.
- **The remaining format work is stated by the feature matrix's cells.**
  HTML, DOCX, LaTeX, reStructuredText, Selagraph and Mirror are marked
  partial round-trips, with a per-construct table naming which features
  hold; ODT is input-only and OSCAL output-only. Closing a cell means
  changing its row in the matrix and its vectors in the corpus.
- **Parity is the standing gate.** Native output is compared with the Ruby
  lane vector by vector (`native_shadow_spec.rb`), and the sealed vector
  corpus is re-sealed when a lane changes. The four runtimes are synced per
  wave so the same sealed grammar gives the same result everywhere.
- **Format reach across runtimes.** The browser playground states the
  scope as CD 8: the JavaScript/WASM engine carries the AsciiDoc and
  Markdown grammars, and the other formats are reached by the Ruby runtime.
  Widening which grammars the WebAssembly package carries is the named
  next step for that boundary.
- **The Selagraph corpus and LML integration** follow edition 5 of the
  language; `use <module> from "<path>"` imports a schema through the
  engine's LML runtime (`lml_import`, `lml_describe`, `lml_fill`,
  `lml_validate`, `lml_materialize`, `lml_schema_json`).

## Boundaries

The boundaries are the same records kept with the work. OSCAL is
output-only: there is no OSCAL parse lane, and the corpus manifest records
it as `parse: false`. ODT is input-only: there is no ODT serializer. HTML
rendering uses Liquid and runs on the main Ractor only, while HTML parsing
and every text-format conversion work in any Ractor. The CJK markup profile
is implemented for CHAM, AsciiDoc and Markdown; the other text formats do
not take a `markup_profile`. The JavaScript/WASM engine reaches only
AsciiDoc and Markdown. The partial round-trip entries in the matrix are
partial by feature, not by intent, and each is documented construct by
construct. The empty `known_failures.yml` covers the AsciiDoc, Markdown and
reStructuredText corpus cases the harness tracks; it is not a claim that
every construct in every format round-trips. The Ruby gem is the
reference implementation, and the Rust, Python and TypeScript packages
follow it.

## Thank you, and where to start

Ceradoc is developed in the open under the ceradoc organization. To
everyone who opened an issue, contributed a fixture or a grammar fix,
tested a release and read a specification: thank you. The team wishes the
community a happy New Year and a productive 2027.

- The site and guides: [www.ceradoc.org](https://www.ceradoc.org), [getting started](/guide/getting-started), [architecture](/guide/architecture), [the round-trip guarantee](/guide/round-trip), [Selagraph in Ceradoc](/guide/selagraph)
- The playground: [press a document in your browser](/playground)
- The announcement: [Ceradoc: a canonical CoreModel for AsciiDoc and Markdown](/blog/2026-12-09-introducing-ceradoc/)
- The repositories: [ceradoc-ruby](https://github.com/ceradoc/ceradoc-ruby), [ceradoc-rs](https://github.com/ceradoc/ceradoc-rs), [ceradoc-py](https://github.com/ceradoc/ceradoc-py), [ceradoc-ts](https://github.com/ceradoc/ceradoc-ts)
- Install: `gem install ceradoc`, `pip install ceradoc`, `npm install ceradoc`, `cargo add ceradoc`
- The specifications: [the Ceradoc specifications](/docs/)
