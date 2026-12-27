// The fidelity report of a conversion, computed on the page (#21).
//
// The WebAssembly engine carries the diff but no fidelity function, so the
// report is derived here exactly as Ruby's `Ceradoc::Fidelity::Reporter`
// derives it (ceradoc-ruby#708): the source is parsed to CoreModel A,
// serialized to the target format, the output is re-parsed with the target
// format to CoreModel B, and every change `diffCore(A, B)` reports is a loss
// of the conversion —
//
//   `removed`            → `dropped`     the target output no longer has it
//   `changed` / `moved`  → `downgraded`  it came back different or reordered
//   `added`              → `added`       only the target output has it
//
// `lossless` is true only when nothing was dropped or downgraded; an `added`
// loss is reported but takes nothing away. When the output cannot be
// re-parsed, `lossless` is null and `note` says why — nothing is guessed.

import { fromCore, messageOf, toCore } from "./engine-lanes.mjs";
import { changeDetail, quote, sourceLineOf } from "./semantic-diff.mjs";

export const TREATMENTS = ["dropped", "downgraded", "added"];

export const TREATMENT_MARKERS = {
  dropped: "-",
  downgraded: "~",
  added: "+",
};

/**
 * Run a conversion and report what it lost.
 *
 * @param engine the initialized engine
 * @param source the source document text
 * @param {{ from: string, to: string }} formats the conversion's two formats
 */
export function fidelityReport(engine, source, { from, to }) {
  const base = {
    source_format: from,
    target_format: to,
    lossless: null,
    losses: [],
    note: null,
    summary: countTreatments([]),
  };

  let core;
  try {
    core = toCore(engine, source, from);
  } catch (err) {
    return { ...base, note: `the ${from} source did not parse: ${messageOf(err)}` };
  }

  let output;
  try {
    output = fromCore(engine, core, to);
  } catch (err) {
    return { ...base, note: `CoreModel → ${to} failed: ${messageOf(err)}` };
  }

  return reportOf(engine, core, output, { from, to });
}

/** The report of a conversion already performed: CoreModel A against the
 * re-parsed output. */
export function reportOf(engine, core, output, { from, to }) {
  let reparsed;
  try {
    reparsed = toCore(engine, output, to);
  } catch (err) {
    return {
      source_format: from,
      target_format: to,
      lossless: null,
      losses: [],
      note: `re-parsing the ${to} output failed: ${messageOf(err)}`,
      summary: countTreatments([]),
    };
  }

  const changes = engine.diffCore(core, reparsed).changes ?? [];
  const losses = changes.map((change) => lossFor(change, core, to));
  return {
    source_format: from,
    target_format: to,
    lossless: !losses.some((loss) => loss.treatment !== "added"),
    losses,
    note: null,
    summary: countTreatments(losses),
  };
}

function lossFor(change, source, to) {
  // A reordered element is located where it came from, as Ruby's reporter
  // locates it.
  const located = change.kind === "moved" ? (change.from_path ?? change.path) : change.path;
  const loss = {
    path: change.path,
    element_class: change.element_class,
    source_line: sourceLineOf(source, located, change.element_class),
    before: change.before ?? null,
    after: change.after ?? null,
  };
  switch (change.kind) {
    case "removed":
      return {
        ...loss,
        treatment: "dropped",
        reason: `not present in the re-parsed ${to} output${withText("was", change.before)}`,
      };
    case "changed":
      return {
        ...loss,
        treatment: "downgraded",
        reason: `changed in the re-parsed ${to} output: ${changeDetail(change)}`,
      };
    case "moved":
      return {
        ...loss,
        treatment: "downgraded",
        reason: `reordered in the re-parsed ${to} output (moved from ${change.from_path})`,
      };
    default:
      return {
        ...loss,
        treatment: "added",
        reason: `present only in the re-parsed ${to} output${withText("", change.after)}`,
      };
  }
}

function countTreatments(losses) {
  const counts = { dropped: 0, downgraded: 0, added: 0, total: losses.length };
  for (const loss of losses) {
    if (loss.treatment in counts) counts[loss.treatment] += 1;
  }
  return counts;
}

export function isLossless(report) {
  return report?.lossless === true;
}

export function isUnknown(report) {
  return report?.lossless === null || report?.lossless === undefined;
}

/** The report's text channel, as Ruby's `Report#to_s` headline states it. */
export function reportHeadline(report) {
  const prefix = `fidelity: ${report.source_format} -> ${report.target_format}: `;
  if (isUnknown(report)) return `${prefix}unknown (${report.note})`;
  if (isLossless(report)) return `${prefix}lossless`;
  return `${prefix}not lossless (${summaryText(report.summary)})`;
}

export function summaryText(summary) {
  return `${summary.dropped} dropped, ${summary.downgraded} downgraded, ${summary.added} added`;
}

function withText(label, text) {
  if (text === null || text === undefined || text === "") return "";
  return ` (${label ? `${label} ` : ""}${quote(text)})`;
}
