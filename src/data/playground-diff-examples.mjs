// The playground's semantic-diff example pairs (#21).
//
// Each pair is two documents and their formats: the engine parses both to the
// canonical CoreModel hub and `diffCore` reports what changed by meaning
// (ceradoc-ruby#707, ceradoc-rs#50).
//
// - diff-revisions: two revisions of one AsciiDoc document, the engine's
//   shared diff fixture (ceradoc-ts tests/fixtures/diff_semantic.json, from
//   ceradoc-rs#50). It exercises all four change kinds: a changed paragraph
//   and table cell, a list item moved and one added, a table row removed and
//   a section added — while a blank-line run before the second section
//   shifts only its source_line and diffs to nothing.
// - diff-cross-format: the same document as AsciiDoc and as Markdown. The
//   diff is only what the two formats induce — Markdown has no document
//   header (the title line comes back as a section) and its paragraphs land
//   with different attributes — while the bullet list's marker spelling
//   (`*` versus `-`) is not a change at all.
//
// The sealed reports live in playground-report-vectors.mjs and are replayed
// by scripts/site-conformance-check.mjs.

export const playgroundDiffExamples = [
  {
    id: "diff-revisions",
    label: "Two revisions of one document",
    summary:
      "Two AsciiDoc revisions of one document, the engine's shared diff fixture: all four change kinds, while a reformatted blank-line run diffs to nothing.",
    a: {
      format: "asciidoc",
      source: `= Diff Fixture

== Overview

The original paragraph.

* one
* two

|===
| Name | Value
| a | 1
| b | 2
|===

== Details

Old details.
`,
    },
    b: {
      format: "asciidoc",
      source: `= Diff Fixture

== Overview

The revised paragraph.

* two
* one
* three

|===
| Name | Value
| a | 9
|===


== Details

Old details.

=== Notes

Added notes.
`,
    },
  },
  {
    id: "diff-cross-format",
    label: "One document, two formats",
    summary:
      "The same document written as AsciiDoc and as Markdown. The diff is only what the formats themselves induce: Markdown has no document header and brings the title back as a section; the list's marker spelling is not a change.",
    a: {
      format: "asciidoc",
      source: `= Release Notes

Ceradoc 0.1.4 ships the semantic diff.

* Two editors
* One change list
`,
    },
    b: {
      format: "markdown",
      source: `# Release Notes

Ceradoc 0.1.4 ships the semantic diff.

- Two editors
- One change list
`,
    },
  },
];
