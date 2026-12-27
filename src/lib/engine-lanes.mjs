// The page's parse and serialize lanes, per format.
//
// The published `ceradoc` WebAssembly package carries the AsciiDoc and
// Markdown grammars: each format names one parse lane into the canonical
// CoreModel hub and one serializer out of it. Every panel on the playground
// — convert, round trip, fidelity, diff — goes through these two functions,
// so "which lane parses this format" is stated once.

import { playgroundFormats } from "../data/playground-examples.mjs";

export const reachedFormats = playgroundFormats.filter((format) => format.reached);

export function isReachedFormat(format) {
  return reachedFormats.some((candidate) => candidate.id === format);
}

export function toCore(engine, text, format) {
  if (format === "asciidoc") return engine.parseToCore(text);
  if (format === "markdown") return engine.parseMarkdownToCore(text);
  throw new Error(`no parser for ${format} on this page`);
}

export function fromCore(engine, core, format) {
  if (format === "asciidoc") return engine.serializeCoreToAsciidoc(core);
  if (format === "markdown") return engine.serializeCoreToMarkdown(core);
  throw new Error(`no serializer for ${format} on this page`);
}

export function messageOf(err) {
  if (err && typeof err.message === "string") return err.message;
  return String(err);
}
