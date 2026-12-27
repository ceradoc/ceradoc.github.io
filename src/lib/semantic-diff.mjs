// The semantic diff on the page (#21): two documents parsed to the canonical
// CoreModel hub and compared by meaning.
//
// `diffCore` is the WebAssembly port of Ruby's `Ceradoc::Diff.compare`
// (ceradoc-rs#50, ceradoc-ruby#707): the same changes, at the same structural
// paths. This module drives it from two documents in any two reached formats,
// counts and groups the changes for display, and resolves a change's path
// back to an element of a CoreModel document — the path grammar Ruby's
// `Ceradoc::Diff::Path` defines (`section[1]/paragraph[2]`).

import { messageOf, toCore } from "./engine-lanes.mjs";

export const DIFF_KINDS = ["added", "removed", "changed", "moved"];

export const DIFF_KIND_LABELS = {
  added: "Added",
  removed: "Removed",
  changed: "Changed",
  moved: "Moved",
};

export const DIFF_KIND_MARKERS = {
  added: "+",
  removed: "−",
  changed: "~",
  moved: "↕",
};

/**
 * Diff two documents through the engine.
 *
 * Returns `{ changes, counts }` or `{ error }` — a parse failure on either
 * side is reported with the side it came from, never guessed around.
 */
export function semanticDiff(engine, { aText, aFormat, bText, bFormat }) {
  let a;
  try {
    a = toCore(engine, aText, aFormat);
  } catch (err) {
    return { error: { side: "A", format: aFormat, message: messageOf(err) } };
  }
  let b;
  try {
    b = toCore(engine, bText, bFormat);
  } catch (err) {
    return { error: { side: "B", format: bFormat, message: messageOf(err) } };
  }
  let changes;
  try {
    changes = engine.diffCore(a, b).changes ?? [];
  } catch (err) {
    return { error: { side: null, format: null, message: messageOf(err) } };
  }
  return { changes, counts: countByKind(changes) };
}

export function countByKind(changes) {
  const counts = { added: 0, removed: 0, changed: 0, moved: 0, total: changes.length };
  for (const change of changes) {
    if (change.kind in counts) counts[change.kind] += 1;
  }
  return counts;
}

/** The changes grouped by kind, in the fixed kind order, empty groups left out. */
export function groupByKind(changes) {
  return DIFF_KINDS.map((kind) => ({
    kind,
    label: DIFF_KIND_LABELS[kind],
    changes: changes.filter((change) => change.kind === kind),
  })).filter((group) => group.changes.length > 0);
}

/**
 * What a change did to the element, in words — the same wording Ruby's
 * fidelity reasons use: before → after, or "attributes differ" when the
 * visible text is the same and the element's own attributes changed.
 */
export function changeDetail(change) {
  if (change.before === change.after) return "attributes differ";
  if (change.before === undefined && change.after === undefined) return "";
  if (change.after === undefined) return `${quote(change.before)} was removed`;
  if (change.before === undefined) return `${quote(change.after)} was added`;
  return `${quote(change.before)} → ${quote(change.after)}`;
}

export function quote(text) {
  return `"${text}"`;
}

// --- path resolution --------------------------------------------------------
//
// Mirrors Ceradoc::Diff::Path.resolve and Ceradoc::Diff::Slots.children: a
// path segment is a selector name — the snake_cased CoreModel class, or its
// declared element_type (document, header, section, preamble, paragraph,
// quote) — and an ordinal among like-named siblings.

const SEGMENT_PATTERN = /^([a-z_][a-z0-9_]*)(?:\[(\d+)\])?$/i;

const INLINE_TYPES = new Set(["TextContent", "InlineElement"]);

// The attributes that hold a node's container children, by CoreModel class:
// a table's rows, a row's cells, a list's items, a list item's blocks plus
// its nested list. Every other container carries its blocks in `children`.
const SLOT_ATTRIBUTES = {
  Table: ["rows"],
  TableRow: ["cells"],
  ListBlock: ["items"],
  ListItem: ["children", "nested_list"],
};

function parsePath(path) {
  const text = String(path ?? "");
  if (text === "") return [];
  const segments = [];
  for (const part of text.split("/")) {
    const match = SEGMENT_PATTERN.exec(part);
    if (!match) return null;
    segments.push({
      name: match[1],
      index: match[2] === undefined ? null : Number.parseInt(match[2], 10),
    });
  }
  return segments;
}

function snakeCase(name) {
  return name
    .replace(/([A-Z])/g, (letter) => `_${letter.toLowerCase()}`)
    .replace(/^_/, "")
    .toLowerCase();
}

function selectorNames(node) {
  if (!node || typeof node.type !== "string") return [];
  const names = [snakeCase(node.type)];
  const shortened = node.type.replace(/(?:Block|Element)$/, "");
  if (shortened !== node.type) names.push(snakeCase(shortened));
  return names;
}

function containerChildren(node) {
  if (!node || typeof node !== "object") return [];
  const slots = SLOT_ATTRIBUTES[node.type] ?? ["children"];
  const children = [];
  for (const slot of slots) {
    const value = node[slot];
    if (Array.isArray(value)) children.push(...value);
    else if (value && typeof value === "object") children.push(value);
  }
  return children.filter(
    (child) => child && typeof child === "object" && !INLINE_TYPES.has(child.type),
  );
}

/** The element a structural path addresses in `core`, or null. */
export function resolvePath(core, path) {
  const segments = parsePath(path);
  if (!segments || segments.length === 0) return null;
  let current = core;
  for (let position = 0; position < segments.length; position += 1) {
    if (current === null || current === undefined) return null;
    const segment = segments[position];
    if (position === 0 && segment.index === null) {
      if (!selectorNames(current).includes(segment.name)) return null;
      continue;
    }
    if (segment.index === null || segment.index < 1) return null;
    const named = containerChildren(current).filter((child) =>
      selectorNames(child).includes(segment.name),
    );
    current = named[segment.index - 1] ?? null;
  }
  return current ?? null;
}

/**
 * The 1-based source line of the element a change path addresses, when the
 * path resolves to an element of the reported class in the source CoreModel
 * (Ruby's Ceradoc::Fidelity::Reporter#source_line does the same).
 */
export function sourceLineOf(core, path, elementClass) {
  const element = resolvePath(core, path);
  if (!element || element.type !== elementClass) return null;
  return typeof element.source_line === "number" ? element.source_line : null;
}
