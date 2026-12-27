// Sealed expectations for the playground's semantic-diff and fidelity panels
// (#21).
//
// scripts/site-conformance-check.mjs replays both panels through the
// published `ceradoc` package in Node and compares the reports with these
// documents; a drift fails the build before it ships, so the page cannot show
// a diff or a loss list its engine does not produce.
//
// - Diff: `diffCore(parse(A), parse(B))` must reproduce the sealed change
//   list. `diff-revisions` carries the report of the engine's shared fixture
//   (ceradoc-ts tests/fixtures/diff_semantic.json, copied from ceradoc-rs#50,
//   produced by Ruby's `ceradoc diff --format json`); `diff-cross-format` is
//   sealed through the engine itself, as no fixture covers it.
// - Fidelity: the report the page derives from a conversion (parse →
//   serialize → re-parse → diff, the rule Ruby's
//   `Ceradoc::Fidelity::Reporter` applies, ceradoc-ruby#708) must reproduce
//   the verdict and every loss, with its treatment.
//
// `reportSha256` is the sha256 of the report's canonical JSON (sorted keys,
// compact — the `conformanceCanonical` form), so an edited report cannot
// pass as the sealed one.

export const playgroundDiffVectors = {
  "diff-revisions": {
    sealedBy:
      "ceradoc-ts tests/fixtures/diff_semantic.json (ceradoc-rs#50, ceradoc-ruby#707)",
    aSha256: "c8f5bfdd094fd6ec36d1f9c32d78416b3fc234a7ba896911f5017a57fa6889f5",
    bSha256: "fdd2de2ff852f57715d9a2f3e691ea95a0d08bd0aec6b06eaf53053b836834f2",
    reportSha256:
      "b66bb0560226ed3ba80e4f6d4c8531e256ebae7f83206b34479e24be40aabb18",
    changes: [
      {
        path: "section[1]/paragraph[1]",
        kind: "changed",
        element_class: "ParagraphBlock",
        before: "The original paragraph.",
        after: "The revised paragraph.",
      },
      {
        path: "section[1]/list_block[1]/list_item[2]",
        kind: "moved",
        element_class: "ListItem",
        before: "one",
        after: "one",
        from_path: "section[1]/list_block[1]/list_item[1]",
      },
      {
        path: "section[1]/list_block[1]/list_item[3]",
        kind: "added",
        element_class: "ListItem",
        after: "three",
      },
      {
        path: "section[1]/table[1]/table_row[2]/table_cell[2]",
        kind: "changed",
        element_class: "TableCell",
        before: "1",
        after: "9",
      },
      {
        path: "section[1]/table[1]/table_row[3]",
        kind: "removed",
        element_class: "TableRow",
        before: "b | 2",
      },
      {
        path: "section[2]/section[1]",
        kind: "added",
        element_class: "SectionElement",
        after: "Notes",
      },
    ],
  },
  "diff-cross-format": {
    sealedBy:
      "the published package itself — the same document as AsciiDoc and as Markdown",
    aSha256: "96e061ee08560f99aa7f8bd1898f081771cb1b6a334f5c4ca79d665e007ee550",
    bSha256: "1034c8d0e34d239b7aac65008172601d92fda4147da32009bfd3ff23097db76d",
    reportSha256:
      "f6c0e2d0859145cd1d974c38a5dee1da27497237a8a7f7c0ae3ea6cf5bda0246",
    changes: [
      {
        path: "document",
        kind: "changed",
        element_class: "DocumentElement",
        before: "Release Notes",
        after: "Release Notes",
      },
      {
        path: "section[1]",
        kind: "added",
        element_class: "SectionElement",
        after: "Release Notes",
      },
      {
        path: "header[1]",
        kind: "removed",
        element_class: "HeaderElement",
        before: "Release Notes",
      },
      {
        path: "paragraph[1]",
        kind: "changed",
        element_class: "ParagraphBlock",
        before: "Ceradoc 0.1.4 ships the semantic diff.",
        after: "Ceradoc 0.1.4 ships the semantic diff.",
      },
    ],
  },
};

export const playgroundFidelityVectors = {
  // Markdown has no admonition: the AnnotationBlock is dropped and a
  // QuoteBlock stands in its place. AsciiDoc keeps it, so the same document
  // converted to its own format is lossless.
  "asciidoc-admonition": {
    conversions: [
      {
        to: "markdown",
        reportSha256:
          "180366c8ab93d6472ae7fc1748b9a9f71a69563b38e0c2d8f2b304bf7226db38",
        report: {
          source_format: "asciidoc",
          target_format: "markdown",
          lossless: false,
          note: null,
          summary: { dropped: 1, downgraded: 1, added: 1, total: 3 },
          losses: [
            {
              path: "document",
              element_class: "DocumentElement",
              source_line: null,
              before: "be careful",
              after: "**NOTE:** be careful",
              treatment: "downgraded",
              reason:
                'changed in the re-parsed markdown output: "be careful" → "**NOTE:** be careful"',
            },
            {
              path: "quote[1]",
              element_class: "QuoteBlock",
              source_line: null,
              before: null,
              after: "**NOTE:** be careful",
              treatment: "added",
              reason:
                'present only in the re-parsed markdown output ("**NOTE:** be careful")',
            },
            {
              path: "annotation_block[1]",
              element_class: "AnnotationBlock",
              source_line: 1,
              before: "be careful",
              after: null,
              treatment: "dropped",
              reason:
                'not present in the re-parsed markdown output (was "be careful")',
            },
          ],
        },
      },
      {
        to: "asciidoc",
        reportSha256:
          "9c5e899241978b43d5719245a75027fa9d3ddc2e7d0537a1cf18d43c79807427",
        report: {
          source_format: "asciidoc",
          target_format: "asciidoc",
          lossless: true,
          note: null,
          summary: { dropped: 0, downgraded: 0, added: 0, total: 0 },
          losses: [],
        },
      },
    ],
  },
  // The page's default example, pressed back into its own format: lossless.
  "asciidoc-basic": {
    conversions: [
      {
        to: "asciidoc",
        reportSha256:
          "9c5e899241978b43d5719245a75027fa9d3ddc2e7d0537a1cf18d43c79807427",
        report: {
          source_format: "asciidoc",
          target_format: "asciidoc",
          lossless: true,
          note: null,
          summary: { dropped: 0, downgraded: 0, added: 0, total: 0 },
          losses: [],
        },
      },
    ],
  },
};
