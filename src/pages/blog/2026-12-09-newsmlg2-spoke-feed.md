---
layout: ../../layouts/Markdown.astro
title: Ceradoc now publishes a NewsML-G2 news feed
date: 2026-12-09
description: This site now emits a static NewsML-G2 feed at /news-data/newsml.xml for ingestion by the Ribose network hub.
authors:
  - Ceradoc
---

# Ceradoc now publishes a NewsML-G2 news feed

The Ceradoc website now publishes news posts alongside a static, machine-readable NewsML-G2 feed at `/news-data/newsml.xml`.

Each dated post in the blog generates a corresponding NewsML-G2 package under `/news-data/articles/` with canonical links pointing back to its URL on `https://www.ceradoc.org/blog/`.

The Ribose network hub ingests this feed at build time so updates published here can be syndicated across the network with full attribution.
