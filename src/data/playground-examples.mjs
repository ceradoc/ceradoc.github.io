// The playground's example library and format reach.
//
// The in-browser engine is the published `ceradoc` WebAssembly package
// (0.1.4). Its bundled sealed artifacts are the AsciiDoc and Markdown
// grammars, so those are the formats it parses and converts; the rest are
// disabled with the reason CD 8 (Format reach) states.
//
// Each enabled example is drawn from the round-trip vector corpus
// (ceradoc/ceradoc roundtrip/vectors, hub layer); the sealed expectations
// live in playground-vectors.mjs and are checked by
// scripts/site-conformance-check.mjs.

export const playgroundFormats = [
  { id: "asciidoc", label: "AsciiDoc", ext: ".adoc", reached: true },
  { id: "markdown", label: "Markdown", ext: ".md", reached: true },
  {
    id: "latex",
    label: "LaTeX",
    ext: ".tex",
    reached: false,
    reason:
      "Reached by the Ruby runtime only — the JavaScript engine carries the AsciiDoc and Markdown grammars (CD 8, Format reach).",
  },
  {
    id: "rst",
    label: "reStructuredText",
    ext: ".rst",
    reached: false,
    reason:
      "Reached by the Ruby runtime only — the JavaScript engine carries the AsciiDoc and Markdown grammars (CD 8, Format reach).",
  },
  {
    id: "selagraph",
    label: "Selagraph",
    ext: ".sel",
    reached: false,
    reason:
      "Reached by the Ruby runtime only — the JavaScript engine carries the AsciiDoc and Markdown grammars (CD 8, Format reach).",
  },
  {
    id: "html",
    label: "HTML",
    ext: ".html",
    reached: false,
    reason:
      "A Ruby-runtime spoke — no other runtime reaches it (CD 8, Format reach).",
  },
  {
    id: "docx",
    label: "DOCX",
    ext: ".docx",
    reached: false,
    reason:
      "A Ruby-runtime spoke — no other runtime reaches it (CD 8, Format reach).",
  },
  {
    id: "odt",
    label: "ODT",
    ext: ".odt",
    reached: false,
    reason:
      "A Ruby-runtime spoke — no other runtime reaches it (CD 8, Format reach).",
  },
  {
    id: "oscal",
    label: "OSCAL",
    ext: ".oscal.json",
    reached: false,
    reason:
      "A Ruby-runtime spoke — no other runtime reaches it (CD 8, Format reach).",
  },
  {
    id: "cham",
    label: "CHAM",
    ext: ".cham.md / .cham.adoc",
    reached: false,
    reason:
      "A Ruby-runtime spoke — no other runtime reaches it (CD 8, Format reach).",
  },
  {
    id: "mirror",
    label: "Mirror",
    ext: ".mirror.json",
    reached: false,
    reason:
      "A Ruby-runtime spoke — no other runtime reaches it (CD 8, Format reach).",
  },
];

export const playgroundExamples = [
  {
    id: "asciidoc-basic",
    format: "asciidoc",
    label: "Basic document",
    summary:
      "A short AsciiDoc document: sections, a bullet list and two source blocks.",
    source: `= Basic Document Example

This is a simple AsciiDoc document to demonstrate basic Ceradoc parsing.

== Introduction

Ceradoc is a parser, model, and serializer for AsciiDoc documents. It provides a complete toolchain for working with AsciiDoc content.

== Features

* Parsing - Convert AsciiDoc text into a structured document model
* Manipulation - Modify document content through Ruby objects
* Serialization - Generate AsciiDoc output from document models

== Getting Started

To parse an AsciiDoc document:

[source,ruby]
----
doc = Ceradoc.parse("= Title\\n\\nContent")
----

To serialize back to AsciiDoc:

[source,ruby]
----
output = doc.to_adoc
----
`,
  },
  {
    id: "asciidoc-canonical",
    format: "asciidoc",
    label: "Basic document, canonical form",
    summary:
      "The same document after one trip through the CoreModel — the sealed canonical output, which round-trips byte-identically.",
    source: `= Basic Document Example
This is a simple AsciiDoc document to demonstrate basic Ceradoc parsing.

[[_introduction]]
== Introduction
Ceradoc is a parser, model, and serializer for AsciiDoc documents. It provides a complete toolchain for working with AsciiDoc content.

[[_features]]
== Features

* Parsing - Convert AsciiDoc text into a structured document model
* Manipulation - Modify document content through Ruby objects
* Serialization - Generate AsciiDoc output from document models


[[_getting_started]]
== Getting Started
To parse an AsciiDoc document:

[source,ruby]
----
doc = Ceradoc.parse("= Title\\n\\nContent")
----

To serialize back to AsciiDoc:

[source,ruby]
----
output = doc.to_adoc
----


`,
  },
  {
    id: "markdown-man",
    format: "markdown",
    label: "Manual page",
    summary:
      "A manual page in Markdown: headings, lists, a blockquote, a table and math.",
    source: `# name(1) - description
{: data-date="November 2016" data-extra="Some extra data"}

## SYNOPSIS

\`name\` \\[\`OPTIONS\`\\] *arguments*...

## DESCRIPTION

This is a normal paragraph.

* A
* compact
* list
* with multiple
  * items and
    * nested
* as well
{:.compact}

> blockquotes are fine
>
> 1. numbered lists
>
> 2. work too
>    1. and they
>    2. can be
>       1. nested
>
> 3. again

~~~
Some fancy code
   going
     on
       here
~~~

\`-o\`
\`--option\`
: Description lists
: are useful as well

And compact definition lists:

\`o\`
: Option

\`k\`
: Key

\`v\`
: Value
{:.compact}

| tables | can | be | centered |
{:.center}

|-----------------+------------+-----------------+----------------|
| Default aligned |Left aligned| Center aligned  | Right aligned  |
|-----------------|:-----------|:---------------:|---------------:|
| First body part |Second cell | Third cell      | fourth cell    |
| Second *line*   |foo         | **strong**      | baz            |
| Third line      |\`quux\`      | baz             | bar            |
|-----------------+------------+-----------------+----------------|
| Second body     |            |                 |                |
| 2nd line        |            |                 |                |
|=================+============+=================+================|
| Footer row one  |            |                 |                |
| Footer row two  |            |                 |                |
|-----------------+------------+-----------------+----------------|


Inline formatting like *emphasis*, **strong** and \`code span\` work
as ususal. [Links](are_well.html) work, too! As do\\\\
line breaks.

Abbreviations like MD can be used but the abbreviation title is
ignored.

*[MD]: Markdown

Math elements work $$\\lambda = 5$$ inline and in block form:

$$\\lambda_5 = \\alpha + 4$$
`,
  },
  {
    id: "asciidoc-admonition",
    format: "asciidoc",
    label: "Admonition",
    summary:
      "One AsciiDoc admonition (the corpus edge/admonition vector). Markdown has no admonition, so the conversion turns it into a block quote — the fidelity panel says exactly what it loses.",
    source: `NOTE: be careful
`,
  },
];
