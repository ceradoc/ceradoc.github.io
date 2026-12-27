// Sealed expectations for the playground examples.
//
// Vendored from the round-trip vector corpus (ceradoc/ceradoc
// roundtrip/vectors, manifest schema 1) and the sealed conversion fixtures
// (ceradoc-ts tests/fixtures). scripts/site-conformance-check.mjs runs each
// example through the `ceradoc` package in Node and compares the results
// with these bytes; a drift fails the build.
//
// - hubJson: the sealed CoreModel (hub layer) JSON, byte-for-byte; its
//   sha256 matches the manifest's `json` sha256.
// - canonical: the sealed canonical round-trip output (source → CoreModel →
//   source). A canonical form is a fixed point.
// - conversion.text: the sealed conversion output where a fixture covers
//   the example; markdown-man's Markdown → AsciiDoc output and
//   asciidoc-admonition's Markdown output are pinned from the sealed hub
//   through the serializer because no fixture covers them.

export const playgroundVectors = {
  "asciidoc-basic": {
    vector: "asciidoc/hub/examples/documents/basic_document.adoc",
    inputSha256: "6f9399d593b2ef2e6f773e7705f9da86761a39390cbba6de5a98e5eb43013216",
    hubSha256: "05f9f42920a475724bcd9d92ad020fb4a58224587074183590c30f5819032c7c",
    hubJson: `{"type":"DocumentElement","title":"Basic Document Example","children":[{"type":"HeaderElement","id":"_basic_document_example","title":"Basic Document Example","level":0,"content":"Basic Document Example"},{"type":"ParagraphBlock","source_line":3,"children":[{"type":"TextContent","text":"This is a simple AsciiDoc document to demonstrate basic Ceradoc parsing."}],"content":"This is a simple AsciiDoc document to demonstrate basic Ceradoc parsing.","lines":["This is a simple AsciiDoc document to demonstrate basic Ceradoc parsing."],"callouts":[]},{"type":"SectionElement","id":"_introduction","title":"Introduction","source_line":5,"level":1,"children":[{"type":"ParagraphBlock","source_line":7,"children":[{"type":"TextContent","text":"Ceradoc is a parser, model, and serializer for AsciiDoc documents. It provides a complete toolchain for working with AsciiDoc content."}],"content":"Ceradoc is a parser, model, and serializer for AsciiDoc documents. It provides a complete toolchain for working with AsciiDoc content.","lines":["Ceradoc is a parser, model, and serializer for AsciiDoc documents. It provides a complete toolchain for working with AsciiDoc content."],"callouts":[]}]},{"type":"SectionElement","id":"_features","title":"Features","source_line":9,"level":1,"children":[{"type":"ListBlock","source_line":11,"marker_type":"unordered","marker_level":1,"items":[{"type":"ListItem","source_line":11,"children":[{"type":"TextContent","text":"Parsing - Convert AsciiDoc text into a structured document model"}],"marker":"*","content":"Parsing - Convert AsciiDoc text into a structured document model"},{"type":"ListItem","source_line":12,"children":[{"type":"TextContent","text":"Manipulation - Modify document content through Ruby objects"}],"marker":"*","content":"Manipulation - Modify document content through Ruby objects"},{"type":"ListItem","source_line":13,"children":[{"type":"TextContent","text":"Serialization - Generate AsciiDoc output from document models"}],"marker":"*","content":"Serialization - Generate AsciiDoc output from document models"}]}]},{"type":"SectionElement","id":"_getting_started","title":"Getting Started","source_line":15,"level":1,"children":[{"type":"ParagraphBlock","source_line":17,"children":[{"type":"TextContent","text":"To parse an AsciiDoc document:"}],"content":"To parse an AsciiDoc document:","lines":["To parse an AsciiDoc document:"],"callouts":[]},{"type":"SourceBlock","source_line":19,"children":[],"content":"doc = Ceradoc.parse(\\"= Title\\\\n\\\\nContent\\")","lines":["doc = Ceradoc.parse(\\"= Title\\\\n\\\\nContent\\")"],"language":"ruby","callouts":[]},{"type":"ParagraphBlock","source_line":24,"children":[{"type":"TextContent","text":"To serialize back to AsciiDoc:"}],"content":"To serialize back to AsciiDoc:","lines":["To serialize back to AsciiDoc:"],"callouts":[]},{"type":"SourceBlock","source_line":26,"children":[],"content":"output = doc.to_adoc","lines":["output = doc.to_adoc"],"language":"ruby","callouts":[]}]}],"attributes":{"type":"Metadata"}}`,
    canonicalSha256: "cffcd1c14b3390cf6298dcf8884baff3344088850da84f42690a5929192c3c8f",
    canonical: `= Basic Document Example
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
    canonicalSource: "adoc_roundtrip_expected.json",
    conversion: {
      format: "markdown",
      sha256: "4113c55b5ef614d799af29601781867c2003cf8be0aab297e01d2da808a7de95",
      text: `# Basic Document Example



This is a simple AsciiDoc document to demonstrate basic Ceradoc parsing.

# Introduction

Ceradoc is a parser, model, and serializer for AsciiDoc documents. It provides a complete toolchain for working with AsciiDoc content.

# Features

- Parsing - Convert AsciiDoc text into a structured document model
- Manipulation - Modify document content through Ruby objects
- Serialization - Generate AsciiDoc output from document models

# Getting Started

To parse an AsciiDoc document:

\`\`\`ruby
doc = Ceradoc.parse("= Title\\n\\nContent")
\`\`\`

To serialize back to AsciiDoc:

\`\`\`ruby
output = doc.to_adoc
\`\`\``,
      source: "adoc_to_markdown_expected.json",
    },
  },
  "asciidoc-canonical": {
    vector: "asciidoc/hub/examples/documents/basic_document.adoc",
    projectionOf: "asciidoc-basic",
    sourceSha256: "cffcd1c14b3390cf6298dcf8884baff3344088850da84f42690a5929192c3c8f",
    canonicalSha256: "cffcd1c14b3390cf6298dcf8884baff3344088850da84f42690a5929192c3c8f",
    canonical: `= Basic Document Example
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
    canonicalSource: "adoc_roundtrip_expected.json",
    conversion: {
      format: "markdown",
      sha256: "4113c55b5ef614d799af29601781867c2003cf8be0aab297e01d2da808a7de95",
      text: `# Basic Document Example



This is a simple AsciiDoc document to demonstrate basic Ceradoc parsing.

# Introduction

Ceradoc is a parser, model, and serializer for AsciiDoc documents. It provides a complete toolchain for working with AsciiDoc content.

# Features

- Parsing - Convert AsciiDoc text into a structured document model
- Manipulation - Modify document content through Ruby objects
- Serialization - Generate AsciiDoc output from document models

# Getting Started

To parse an AsciiDoc document:

\`\`\`ruby
doc = Ceradoc.parse("= Title\\n\\nContent")
\`\`\`

To serialize back to AsciiDoc:

\`\`\`ruby
output = doc.to_adoc
\`\`\``,
      source: "adoc_to_markdown_expected.json",
    },
  },
  "markdown-man": {
    vector: "markdown/hub/ceradoc-markdown/spec/fixtures/kramdown/man/example.text",
    inputSha256: "beb29cd7299f38dcbebd71417c4f0164bd5b5bb41455fa1aaf2267c6b3bac734",
    hubSha256: "144575db381481223f41f96bc73e3cf68e389bd723def8884707efd1a0c3e7e0",
    hubJson: `{"type":"DocumentElement","title":"name(1) - description","children":[{"type":"SectionElement","title":"name(1) - description","element_attributes":[{"type":"ElementAttribute","name":"data-date","value":"November 2016"},{"type":"ElementAttribute","name":"data-extra","value":"Some extra data"}],"level":1,"children":[]},{"type":"SectionElement","title":"SYNOPSIS","level":2,"children":[]},{"type":"ParagraphBlock","children":[{"type":"MonospaceElement","children":[],"content":"name"},{"type":"TextContent","text":" ["},{"type":"MonospaceElement","children":[],"content":"OPTIONS"},{"type":"TextContent","text":"] "},{"type":"ItalicElement","children":[],"content":"arguments"},{"type":"TextContent","text":"..."}],"content":"\`name\` \\\\[\`OPTIONS\`\\\\] *arguments*...","callouts":[]},{"type":"SectionElement","title":"DESCRIPTION","level":2,"children":[]},{"type":"ParagraphBlock","children":[{"type":"TextContent","text":"This is a normal paragraph."}],"content":"This is a normal paragraph.","callouts":[]},{"type":"ListBlock","marker_type":"unordered","marker_level":1,"items":[{"type":"ListItem","children":[{"type":"TextContent","text":"A"}],"marker":"*","content":"A"},{"type":"ListItem","children":[{"type":"TextContent","text":"compact"}],"marker":"*","content":"compact"},{"type":"ListItem","children":[{"type":"TextContent","text":"list"}],"marker":"*","content":"list"},{"type":"ListItem","children":[{"type":"TextContent","text":"with multiple"}],"marker":"*","content":"with multiple","nested_list":{"type":"ListBlock","marker_type":"unordered","marker_level":1,"items":[{"type":"ListItem","children":[{"type":"TextContent","text":"items and"}],"marker":"*","content":"items and","nested_list":{"type":"ListBlock","marker_type":"unordered","marker_level":1,"items":[{"type":"ListItem","children":[{"type":"TextContent","text":"nested"}],"marker":"*","content":"nested"}]}}]}},{"type":"ListItem","children":[{"type":"TextContent","text":"as well"},{"type":"TextContent","text":"\\n"},{"type":"TextContent","text":"{:.compact}"}],"marker":"*","content":"as well\\n{:.compact}"}]},{"type":"QuoteBlock","children":[],"content":"blockquotes are fine\\n\\n1. numbered lists\\n1. work too\\n    1. and they\\n    1. can be\\n        1. nested\\n1. again","callouts":[]},{"type":"SourceBlock","children":[],"content":"Some fancy code\\n   going\\n     on\\n       here","callouts":[]},{"type":"DefinitionList","items":[{"type":"DefinitionItem","term":"\`-o\`\`--option\`","terms":["\`-o\`\`--option\`"],"definitions":["Description lists","are useful as well"],"attached_children":[]}]},{"type":"ParagraphBlock","children":[{"type":"TextContent","text":"And compact definition lists:"}],"content":"And compact definition lists:","callouts":[]},{"type":"DefinitionList","items":[{"type":"DefinitionItem","term":"\`o\`","terms":["\`o\`"],"definitions":["Option"],"attached_children":[]},{"type":"DefinitionItem","term":"\`k\`","terms":["\`k\`"],"definitions":["Key"],"attached_children":[]},{"type":"DefinitionItem","term":"\`v\`","terms":["\`v\`"],"definitions":["Value{:.compact}"],"attached_children":[]}]},{"type":"ParagraphBlock","element_attributes":[{"type":"ElementAttribute","name":"class","value":"center"}],"children":[{"type":"TextContent","text":"| tables | can | be | centered |"}],"content":"| tables | can | be | centered |","callouts":[]},{"type":"ParagraphBlock","children":[{"type":"TextContent","text":"|-----------------+------------+-----------------+----------------|"},{"type":"TextContent","text":"\\n"},{"type":"TextContent","text":"| Default aligned |Left aligned| Center aligned  | Right aligned  |"},{"type":"TextContent","text":"\\n"},{"type":"TextContent","text":"|-----------------|:-----------|:---------------:|---------------:|"},{"type":"TextContent","text":"\\n"},{"type":"TextContent","text":"| First body part |Second cell | Third cell      | fourth cell    |"},{"type":"TextContent","text":"\\n"},{"type":"TextContent","text":"| Second "},{"type":"ItalicElement","children":[],"content":"line"},{"type":"TextContent","text":"   |foo         | "},{"type":"BoldElement","children":[],"content":"strong"},{"type":"TextContent","text":"      | baz            |"},{"type":"TextContent","text":"\\n"},{"type":"TextContent","text":"| Third line      |"},{"type":"MonospaceElement","children":[],"content":"quux"},{"type":"TextContent","text":"      | baz             | bar            |"},{"type":"TextContent","text":"\\n"},{"type":"TextContent","text":"|-----------------+------------+-----------------+----------------|"},{"type":"TextContent","text":"\\n"},{"type":"TextContent","text":"| Second body     |            |                 |                |"},{"type":"TextContent","text":"\\n"},{"type":"TextContent","text":"| 2nd line        |            |                 |                |"},{"type":"TextContent","text":"\\n"},{"type":"TextContent","text":"|=================+============+=================+================|"},{"type":"TextContent","text":"\\n"},{"type":"TextContent","text":"| Footer row one  |            |                 |                |"},{"type":"TextContent","text":"\\n"},{"type":"TextContent","text":"| Footer row two  |            |                 |                |"},{"type":"TextContent","text":"\\n"},{"type":"TextContent","text":"|-----------------+------------+-----------------+----------------|"}],"content":"|-----------------+------------+-----------------+----------------|\\n| Default aligned |Left aligned| Center aligned  | Right aligned  |\\n|-----------------|:-----------|:---------------:|---------------:|\\n| First body part |Second cell | Third cell      | fourth cell    |\\n| Second *line*   |foo         | **strong**      | baz            |\\n| Third line      |\`quux\`      | baz             | bar            |\\n|-----------------+------------+-----------------+----------------|\\n| Second body     |            |                 |                |\\n| 2nd line        |            |                 |                |\\n|=================+============+=================+================|\\n| Footer row one  |            |                 |                |\\n| Footer row two  |            |                 |                |\\n|-----------------+------------+-----------------+----------------|","callouts":[]},{"type":"ParagraphBlock","children":[{"type":"TextContent","text":"Inline formatting like "},{"type":"ItalicElement","children":[],"content":"emphasis"},{"type":"TextContent","text":", "},{"type":"BoldElement","children":[],"content":"strong"},{"type":"TextContent","text":" and "},{"type":"MonospaceElement","children":[],"content":"code span"},{"type":"TextContent","text":" work"},{"type":"TextContent","text":"\\n"},{"type":"TextContent","text":"as ususal. "},{"type":"LinkElement","children":[],"content":"Links","target":"are_well.html","edges":[{"kind":"link","address":{"scheme":"anchor","target":"are_well.html"},"label":"Links","options":{"type":"LinkOptions"}}]},{"type":"TextContent","text":" work, too! As do\\\\"},{"type":"TextContent","text":"\\n"},{"type":"TextContent","text":"line breaks."}],"content":"Inline formatting like *emphasis*, **strong** and \`code span\` work\\nas ususal. [Links](are_well.html) work, too! As do\\\\\\\\\\nline breaks.","callouts":[]},{"type":"ParagraphBlock","children":[{"type":"TextContent","text":"Abbreviations like MD can be used but the abbreviation title is"},{"type":"TextContent","text":"\\n"},{"type":"TextContent","text":"ignored."}],"content":"Abbreviations like MD can be used but the abbreviation title is\\nignored.","callouts":[]},{"type":"Abbreviation","term":"MD","definition":"Markdown"},{"type":"ParagraphBlock","children":[{"type":"TextContent","text":"Math elements work $$\\\\lambda = 5$$ inline and in block form:"}],"content":"Math elements work $$\\\\lambda = 5$$ inline and in block form:","callouts":[]},{"type":"ParagraphBlock","children":[{"type":"TextContent","text":"$$\\\\lambda"},{"type":"TextContent","text":"_"},{"type":"TextContent","text":"5 = \\\\alpha + 4$$"}],"content":"$$\\\\lambda_5 = \\\\alpha + 4$$","callouts":[]}]}`,
    canonicalSha256: "c1965d00541f5d7b31d918a983e48dd055f9f77323fedfd4a7f5c61cdffea419",
    canonical: `# name(1) - description

{:data-date="November 2016" data-extra="Some extra data"}

## SYNOPSIS

\`name\` [\`OPTIONS\`] *arguments*...

## DESCRIPTION

This is a normal paragraph.

- A
- compact
- list
- with multiple
    - items and
        - nested
- as well
    {:.compact}

> blockquotes are fine
> 
> 1. numbered lists
> 1. work too
>     1. and they
>     1. can be
>         1. nested
> 1. again

\`\`\`
Some fancy code
   going
     on
       here
\`\`\`

\`-o\`\`--option\`
: Description lists
: are useful as well

And compact definition lists:

\`o\`
: Option

\`k\`
: Key

\`v\`
: Value{:.compact}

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
as ususal. [Links](are_well.html) work, too! As do\\
line breaks.

Abbreviations like MD can be used but the abbreviation title is
ignored.

*[MD]: Markdown

Math elements work $$\\lambda = 5$$ inline and in block form:

$$\\lambda_5 = \\alpha + 4$$`,
    canonicalSource: "markdown_serialized.json",
    conversion: {
      format: "asciidoc",
      sha256: "1009d88dbe1888df8ae3d10c3d6822d505b0e88a6d302b0a8fb94f41b41f3161",
      text: `= name(1) - description

== name(1) - description

=== SYNOPSIS

\`name\` [\`\`OPTIONS\`\`] _arguments_...

=== DESCRIPTION

This is a normal paragraph.

* A
* compact
* list
* with multiple
* items and
* nested
* as well
{:.compact}

____
blockquotes are fine

1. numbered lists
1. work too
    1. and they
    1. can be
        1. nested
1. again
____

[source]
----
Some fancy code
   going
     on
       here
----

\`-o\`\`--option\`:: Description listsare useful as well

And compact definition lists:

\`o\`:: Option
\`k\`:: Key
\`v\`:: Value{:.compact}

[class=center]
| tables | can | be | centered |

|-----------------+------------+-----------------+----------------|
| Default aligned |Left aligned| Center aligned  | Right aligned  |
|-----------------|:-----------|:---------------:|---------------:|
| First body part |Second cell | Third cell      | fourth cell    |
| Second _line_   |foo         | *strong*      | baz            |
| Third line      |\`\`quux\`\`      | baz             | bar            |
|-----------------+------------+-----------------+----------------|
| Second body     |            |                 |                |
| 2nd line        |            |                 |                |
|=================+============+=================+================|
| Footer row one  |            |                 |                |
| Footer row two  |            |                 |                |
|-----------------+------------+-----------------+----------------|

Inline formatting like _emphasis_, *strong* and \`code span\` work
as ususal. link:are_well.html[Links] work, too! As do\\
line breaks.

Abbreviations like MD can be used but the abbreviation title is
ignored.

MD (Markdown)Math elements work $$\\lambda = 5$$ inline and in block form:

$$\\lambda_5 = \\alpha + 4$$`,
      source: "pinned from the sealed hub (serializeCoreToAsciidoc)",
    },
  },

  "asciidoc-admonition": {
    vector: "asciidoc/hub/edge/admonition.adoc",
    inputSha256: "0b386d51846194a20626216ee9ac45150528e8120b9298f8d98be6f5be0cc578",
    hubSha256: "857b80c9159b7a3b508699bd95bb9cecba800053e2101cf77672de8f225ab0f6",
    hubJson: `{"type":"DocumentElement","title":"","children":[{"type":"AnnotationBlock","source_line":1,"children":[{"type":"ParagraphBlock","source_line":1,"children":[{"type":"TextContent","text":"be careful"}],"content":"be careful","callouts":[]}],"content":"be careful","callouts":[],"annotation_type":"NOTE"}],"attributes":{"type":"Metadata"}}`,
    canonicalSha256: "353d8a3f187149f7813fdbfc761b3f29775d38b152c0164568320de98c14d73d",
    canonical: `NOTE: be careful

`,
    conversion: {
      format: "markdown",
      sha256: "05699d5f7ece2df455e4b0a833962b87b0a897f4455bd2c1cc29f53f410cd582",
      text: `> **NOTE:** be careful`,
      source: "pinned from the sealed hub (serializeCoreToMarkdown)",
    },
  },
};
