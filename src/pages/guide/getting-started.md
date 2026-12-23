---
layout: ../../layouts/Markdown.astro
title: Getting started
description: Install the ceradoc gem, parse AsciiDoc, Markdown, CHAM or LaTeX into the CoreModel, and press it into another format.
---

# Getting started

Ceradoc ships as one gem around one hub. The fronts read AsciiDoc, Markdown,
CHAM and LaTeX into the CoreModel; the presses stamp it back out into any
supported format. The former per-format gem names remain as deprecated
compatibility shims that depend on `ceradoc`.

## Install

```sh
gem install ceradoc
```

The `ceradoc` gem carries the CoreModel hub, the AsciiDoc, Markdown, CHAM and
LaTeX fronts, the HTML and DOCX presses, and the ProseMirror mirror.
`ceradoc-adoc`, `ceradoc-markdown`, `ceradoc-html`, `ceradoc-docx` and
`ceradoc-mirror` are kept on RubyGems as deprecated shims for existing pins.

Native bindings are also published for Python (`pip install ceradoc`) and
TypeScript/WebAssembly (`npm install ceradoc`); the Rust core lives in the
[`ceradoc-rs`](https://github.com/ceradoc/ceradoc-rs) repository.

## Parse into the CoreModel

```ruby
require "ceradoc"

core = Ceradoc.parse_file("document.adoc", format: :asciidoc)
```

The CoreModel is a typed tree: sections, blocks, inline elements, metadata —
every construct a real object, not a hash bag. What the parser cannot seal,
it rejects loudly.

## Other formats

```ruby
# CHAM: one model for both cham.md and cham.adoc
model = Ceradoc::Cham.parse_file("poem.cham.md")
adoc_style = Ceradoc::Cham.serialize(model, representation: "adoc")

# LaTeX: sealed PARG tokenizer into a typed parsing model and CoreModel
paper = Ceradoc.parse_file("paper.tex", format: :latex)
html = Ceradoc.serialize(paper, to: :html)
```

## Mixed formats and the graph

```ruby
require "ceradoc"

core = Ceradoc.parse("include::chapter.adoc[]\n", format: :markdown)
resolved = Ceradoc.resolve_includes(core, base_dir: "docs")
graph = Ceradoc.information_graph(resolved, source_format: :markdown,
                                            source_document: "index.md")
```

Include and embed directives stay as link nodes until an explicit
resolution pass runs. Cross-format targets are dispatched through the format
catalog, and `Ceradoc.resolve_snippets` resolves typed embedded snippets
(for example multiple snippets in a table cell).

## Inspect

```ruby
core.children.each do |node|
  puts "#{node.class.name}: #{node.title || node.flat_text[0, 60]}"
end
```

## Press into another format

```ruby
html = Ceradoc.serialize(core, to: :html)
adoc = Ceradoc.serialize(core, to: :asciidoc)
```

Or from the command line:

```sh
ceradoc convert document.adoc -t html
ceradoc convert document.adoc -t adoc   # byte-stable round trip
```

## What you get back

The document arrives sealed: headings and authored IDs keep their names,
links and emphasis keep their structure, and the round trip through the
CoreModel is held byte-stable by the property harness. See
[the round-trip guarantee](/guide/round-trip) for what that means and how it
is enforced.
