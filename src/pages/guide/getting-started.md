---
layout: ../../layouts/Markdown.astro
title: Getting started
description: Install the ceradoc gem, parse a document into the CoreModel, and press it into another format.
---

# Getting started

Ceradoc ships as one gem around one hub. The fronts read documents into the
CoreModel; the presses stamp it back out into any supported format. The
former per-format gem names remain as deprecated compatibility shims that
depend on `ceradoc`.

## Install

```sh
gem install ceradoc
```

The `ceradoc` gem carries the CoreModel hub, the AsciiDoc and Markdown
fronts, the HTML and DOCX presses, and the ProseMirror mirror.
`ceradoc-adoc`, `ceradoc-markdown`, `ceradoc-html`, `ceradoc-docx` and
`ceradoc-mirror` are kept on RubyGems as deprecated shims for existing pins.

## Parse into the CoreModel

```ruby
require "ceradoc"

core = Ceradoc.parse_file("document.adoc", format: :asciidoc)
```

The CoreModel is a typed tree: sections, blocks, inline elements, metadata —
every construct a real object, not a hash bag. What the parser cannot seal,
it rejects loudly.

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
