<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref, shallowRef, watch } from "vue";
import { initCeradoc } from "ceradoc";
// Same-origin WebAssembly: Vite emits the binary as a hashed asset next to the
// page's chunks and hands back its URL, so nothing is fetched cross-origin.
import wasmUrl from "ceradoc/pkg/ceradoc_bg.wasm?url";
import PlaygroundDiff from "./PlaygroundDiff.vue";
import { playgroundDiffExamples } from "../data/playground-diff-examples.mjs";
import {
  playgroundExamples,
  playgroundFormats,
} from "../data/playground-examples.mjs";
import { fromCore, isReachedFormat, messageOf, toCore } from "../lib/engine-lanes.mjs";
import { TREATMENT_MARKERS, reportHeadline, reportOf } from "../lib/fidelity.mjs";

const HASH_VERSION = 1;
const DEBOUNCE_MS = 250;
const DIFF_LINE_CAP = 1200;
const DIFF_RENDER_CAP = 400;

const reachedFormats = playgroundFormats.filter((f) => f.reached);
const defaultExample =
  playgroundExamples.find((e) => e.id === "asciidoc-basic") ??
  playgroundExamples[0];
const defaultDiffExample = playgroundDiffExamples[0];

// --- state ------------------------------------------------------------------

const mode = ref("convert"); // convert | diff
const source = ref(defaultExample.source);
const fromFormat = ref(defaultExample.format);
const otherFormat = reachedFormats.find((f) => f.id !== defaultExample.format);
const toFormat = ref(otherFormat ? otherFormat.id : defaultExample.format);
const exampleId = ref(defaultExample.id);
const roundTrip = ref(true);
const fidelity = ref(false);
const fidelityResult = ref(null); // the report of the last conversion

// The diff pair is the page's state as well, so a copied link reopens it.
const diffState = reactive({
  exampleId: defaultDiffExample.id,
  aText: defaultDiffExample.a.source,
  aFormat: defaultDiffExample.a.format,
  bText: defaultDiffExample.b.source,
  bFormat: defaultDiffExample.b.format,
});

const engineState = ref("loading"); // loading | ready | error
const engineDetail = ref("");
const engine = shallowRef(null);
const output = ref("");
const coreJson = ref("");
const diagnostics = ref([]);
const elapsedMs = ref(null);
const roundTripOutput = ref(null); // output -> CoreModel -> output
const roundTripInput = ref(null); // input -> output (same format only)
const copyNote = ref("");

let mounted = false;
let runTimer = null;
let copyTimer = null;

// --- helpers ----------------------------------------------------------------

function isFormat(value) {
  return isReachedFormat(value);
}

function countModelNodes(value, seen = new Set()) {
  let count = 0;
  if (Array.isArray(value)) {
    for (const item of value) count += countModelNodes(item, seen);
    return count;
  }
  if (value && typeof value === "object") {
    if (seen.has(value)) return 0;
    seen.add(value);
    if (typeof value.type === "string") count += 1;
    for (const key of Object.keys(value)) {
      count += countModelNodes(value[key], seen);
    }
  }
  return count;
}

// A minimal line diff (longest common subsequence). Returns null when either
// side exceeds DIFF_LINE_CAP, so a pasted book never freezes the page.
function lineDiff(aText, bText) {
  const a = aText.split("\n");
  const b = bText.split("\n");
  if (a.length > DIFF_LINE_CAP || b.length > DIFF_LINE_CAP) return null;
  const width = b.length + 1;
  const table = new Uint32Array((a.length + 1) * width);
  for (let i = a.length - 1; i >= 0; i -= 1) {
    for (let j = b.length - 1; j >= 0; j -= 1) {
      table[i * width + j] =
        a[i] === b[j]
          ? table[(i + 1) * width + j + 1] + 1
          : Math.max(table[(i + 1) * width + j], table[i * width + j + 1]);
    }
  }
  const lines = [];
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      lines.push({ kind: "same", text: a[i] });
      i += 1;
      j += 1;
    } else if (table[(i + 1) * width + j] >= table[i * width + j + 1]) {
      lines.push({ kind: "del", text: a[i] });
      i += 1;
    } else {
      lines.push({ kind: "add", text: b[j] });
      j += 1;
    }
  }
  while (i < a.length) {
    lines.push({ kind: "del", text: a[i] });
    i += 1;
  }
  while (j < b.length) {
    lines.push({ kind: "add", text: b[j] });
    j += 1;
  }
  return lines;
}

function compare(a, b, aLabel, bLabel) {
  const base = { aLabel, bLabel, a, b };
  if (a === b) {
    return { ...base, identical: true, tooLarge: false, lines: null, added: 0, removed: 0 };
  }
  const lines = lineDiff(a, b);
  if (!lines) return { ...base, identical: false, tooLarge: true, lines: null, added: 0, removed: 0 };
  let added = 0;
  let removed = 0;
  for (const line of lines) {
    if (line.kind === "add") added += 1;
    if (line.kind === "del") removed += 1;
  }
  return { ...base, identical: false, tooLarge: false, lines, added, removed };
}

function visibleDiff(result) {
  if (!result || !result.lines) return [];
  return result.lines.slice(0, DIFF_RENDER_CAP);
}

// --- engine run -------------------------------------------------------------

function run() {
  const active = engine.value;
  if (!active) return;
  const from = fromFormat.value;
  const to = toFormat.value;
  const text = source.value;
  const notes = [];

  if (text.trim() === "") {
    output.value = "";
    coreJson.value = "";
    roundTripOutput.value = null;
    roundTripInput.value = null;
    fidelityResult.value = null;
    elapsedMs.value = null;
    diagnostics.value = [
      {
        level: "info",
        label: "Nothing to convert",
        text: "The input is empty. Type a document or load an example.",
      },
    ];
    return;
  }

  const started = performance.now();
  let core;
  try {
    core = toCore(active, text, from);
  } catch (err) {
    output.value = "";
    coreJson.value = "";
    roundTripOutput.value = null;
    roundTripInput.value = null;
    fidelityResult.value = null;
    elapsedMs.value = null;
    diagnostics.value = [
      {
        level: "error",
        label: `The engine rejected the ${from} input`,
        text: messageOf(err),
      },
    ];
    return;
  }
  const parsedMs = performance.now() - started;
  const nodes = countModelNodes(core);
  coreJson.value = JSON.stringify(core, null, 2);
  notes.push({
    level: "info",
    label: `${from} → CoreModel`,
    text: `${nodes} model nodes in ${parsedMs.toFixed(1)} ms.`,
  });

  let converted;
  try {
    converted = fromCore(active, core, to);
  } catch (err) {
    output.value = "";
    roundTripOutput.value = null;
    roundTripInput.value = null;
    fidelityResult.value = null;
    elapsedMs.value = null;
    notes.push({
      level: "error",
      label: `CoreModel → ${to} failed`,
      text: messageOf(err),
    });
    diagnostics.value = notes;
    return;
  }
  output.value = converted;

  // What the conversion lost, when asked: the output is read back as the
  // target format and diffed against the source CoreModel.
  fidelityResult.value = fidelity.value
    ? reportOf(active, core, converted, { from, to })
    : null;

  if (roundTrip.value) {
    try {
      const back = toCore(active, converted, to);
      const again = fromCore(active, back, to);
      const result = compare(
        converted,
        again,
        `Output (${to})`,
        `Output read back and pressed again (${to})`,
      );
      // Does the second pass settle? A conversion usually needs it to reach
      // the target format's canonical form; a third press must change nothing.
      result.settled = result.identical
        ? true
        : fromCore(active, toCore(active, again, to), to) === again;
      roundTripOutput.value = result;
      notes.push(
        result.identical
          ? {
              level: "pass",
              label: "Round trip: output → CoreModel → output",
              text: "Byte-identical. The output is a fixed point.",
            }
          : {
              level: result.settled ? "info" : "warn",
              label: "Round trip: output → CoreModel → output",
              text: result.tooLarge
                ? "Differs; the document is too long to diff here."
                : result.settled
                  ? `Differs by ${result.added} added and ${result.removed} removed lines; the second pass is the canonical form, and a third press changes nothing.`
                  : `Differs by ${result.added} added and ${result.removed} removed lines, and the second pass differs again — the engine has not settled.`,
            },
      );
      if (from === to) {
        roundTripInput.value = compare(
          text,
          converted,
          `Input (${from})`,
          `Output (${to})`,
        );
        notes.push(
          roundTripInput.value.identical
            ? {
                level: "pass",
                label: "Round trip: input → CoreModel → output",
                text: "Byte-identical to the input as written.",
              }
            : {
                level: "info",
                label: "Round trip: input → CoreModel → output",
                text: roundTripInput.value.tooLarge
                  ? "Differs from the input; the document is too long to diff here."
                  : `Differs from the input: ${roundTripInput.value.added} lines added, ${roundTripInput.value.removed} removed. The output is the canonical form.`,
              },
        );
      } else {
        roundTripInput.value = null;
      }
    } catch (err) {
      roundTripOutput.value = null;
      roundTripInput.value = null;
      notes.push({
        level: "warn",
        label: "Round trip",
        text: `The output could not be read back: ${messageOf(err)}`,
      });
    }
  } else {
    roundTripOutput.value = null;
    roundTripInput.value = null;
  }

  elapsedMs.value = performance.now() - started;
  diagnostics.value = notes;
}

function scheduleRun() {
  if (runTimer) clearTimeout(runTimer);
  runTimer = setTimeout(() => {
    run();
    writeHash();
  }, DEBOUNCE_MS);
}

// --- shareable URL hash ----------------------------------------------------

function encodeHash() {
  const payload = JSON.stringify({
    v: HASH_VERSION,
    m: mode.value,
    s: source.value,
    f: fromFormat.value,
    t: toFormat.value,
    r: roundTrip.value ? 1 : 0,
    o: fidelity.value ? 1 : 0,
    e: exampleId.value || null,
    d: {
      e: diffState.exampleId || null,
      af: diffState.aFormat,
      bf: diffState.bFormat,
      a: diffState.aText,
      b: diffState.bText,
    },
  });
  const bytes = new TextEncoder().encode(payload);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function decodeHash(raw) {
  try {
    let b64 = raw.replace(/-/g, "+").replace(/_/g, "/");
    while (b64.length % 4) b64 += "=";
    const binary = atob(b64);
    const bytes = Uint8Array.from(binary, (ch) => ch.charCodeAt(0));
    const data = JSON.parse(new TextDecoder().decode(bytes));
    if (!data || data.v !== HASH_VERSION || typeof data.s !== "string") {
      return null;
    }
    return data;
  } catch {
    return null;
  }
}

function applyState(data) {
  fromFormat.value = isFormat(data.f) ? data.f : reachedFormats[0].id;
  toFormat.value = isFormat(data.t) ? data.t : reachedFormats[0].id;
  source.value = data.s;
  roundTrip.value = data.r === 1 || data.r === true;
  fidelity.value = data.o === 1 || data.o === true;
  mode.value = data.m === "diff" ? "diff" : "convert";
  const match = playgroundExamples.find((e) => e.id === data.e);
  exampleId.value = match && match.source === data.s ? match.id : "";
  applyDiffState(data.d);
}

// The diff pair in the address: formats are checked against what the page
// reaches, texts are taken as written, and the example id is kept only while
// both sides still are that example.
function applyDiffState(diff) {
  if (!diff || typeof diff !== "object") return;
  diffState.aFormat = isFormat(diff.af) ? diff.af : diffState.aFormat;
  diffState.bFormat = isFormat(diff.bf) ? diff.bf : diffState.bFormat;
  if (typeof diff.a === "string") diffState.aText = diff.a;
  if (typeof diff.b === "string") diffState.bText = diff.b;
  const example = playgroundDiffExamples.find((e) => e.id === diff.e);
  diffState.exampleId =
    example &&
    example.a.source === diffState.aText &&
    example.b.source === diffState.bText
      ? example.id
      : "";
}

function writeHash() {
  const encoded = encodeHash();
  const next = `#${encoded}`;
  if (window.location.hash === next) return;
  window.history.replaceState(null, "", next);
}

function onHashChange() {
  const data = decodeHash(window.location.hash.slice(1));
  if (!data) return;
  applyState(data);
  if (mounted) {
    if (mode.value === "convert") run();
    writeHash();
  }
}

// --- actions ---------------------------------------------------------------

function chooseExample(event) {
  const id = event.target.value;
  const example = playgroundExamples.find((e) => e.id === id);
  exampleId.value = example ? example.id : "";
  if (!example) return;
  source.value = example.source;
  fromFormat.value = example.format;
  const target = reachedFormats.find((f) => f.id !== example.format);
  toFormat.value = target ? target.id : example.format;
  roundTrip.value = true;
}

async function copyText(text, done) {
  try {
    await navigator.clipboard.writeText(text);
    copyNote.value = done;
  } catch {
    copyNote.value = "Copy failed — select the text and copy it by hand.";
  }
  if (copyTimer) clearTimeout(copyTimer);
  copyTimer = setTimeout(() => {
    copyNote.value = "";
  }, 2000);
}

async function copyLink() {
  writeHash();
  await copyText(window.location.href, "Link copied");
}

function forceRun() {
  if (runTimer) clearTimeout(runTimer);
  run();
  writeHash();
}

// --- derived ----------------------------------------------------------------

const selectedExample = computed(
  () => playgroundExamples.find((e) => e.id === exampleId.value) ?? null,
);

const roundTripResults = computed(() =>
  [roundTripOutput.value, roundTripInput.value].filter(Boolean),
);

// The engine line both modes share: it is written once, above the mode.
const engineStatusLine = computed(() => {
  if (engineState.value === "loading") {
    return "Loading the engine — WebAssembly served from this site.";
  }
  if (engineState.value === "error") {
    return "The engine did not load. The convert view's diagnostics say why.";
  }
  return `Engine ready in ${engineDetail.value}.`;
});

const statusLine = computed(() => {
  if (engineState.value !== "ready") return engineStatusLine.value;
  if (source.value.trim() === "") return "Engine ready. Type a document or load an example.";
  if (elapsedMs.value === null) return "Converting…";
  return `Converted in ${elapsedMs.value.toFixed(1)} ms.`;
});

function treatmentClass(treatment) {
  if (treatment === "dropped") return "text-wax";
  if (treatment === "downgraded") return "text-brass";
  return "text-dim";
}

// --- lifecycle --------------------------------------------------------------

watch(source, () => {
  if (exampleId.value) {
    const example = playgroundExamples.find((e) => e.id === exampleId.value);
    if (!example || example.source !== source.value) exampleId.value = "";
  }
  if (mounted) scheduleRun();
});

watch([fromFormat, toFormat, roundTrip, fidelity], () => {
  if (mounted) scheduleRun();
});

watch(mode, () => {
  if (mounted) writeHash();
});

// The diff pair lives in the address with the rest of the page's state; the
// diff panel runs itself, so only the address is written here.
watch(diffState, () => {
  if (mounted) writeHash();
});

onMounted(async () => {
  mounted = true;
  const data = decodeHash(window.location.hash.slice(1));
  if (data) applyState(data);
  window.addEventListener("hashchange", onHashChange);
  try {
    const started = performance.now();
    engine.value = await initCeradoc(undefined, { module_or_path: wasmUrl });
    engineState.value = "ready";
    engineDetail.value = `${Math.round(performance.now() - started)} ms`;
    if (mode.value === "convert") run();
    writeHash();
  } catch (err) {
    engineState.value = "error";
    engineDetail.value = messageOf(err);
    diagnostics.value = [
      {
        level: "error",
        label: "The engine did not load",
        text: `${messageOf(err)} Reload the page, or read the guide to run the same conversion locally.`,
      },
    ];
  }
});

onBeforeUnmount(() => {
  mounted = false;
  window.removeEventListener("hashchange", onHashChange);
  if (runTimer) clearTimeout(runTimer);
  if (copyTimer) clearTimeout(copyTimer);
});
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-wrap items-center gap-x-3 gap-y-2">
      <div class="flex gap-2" role="group" aria-label="Playground mode">
        <button
          type="button"
          class="rounded-md border px-3 py-1.5 text-sm transition focus:border-dim focus:outline-none motion-reduce:transition-none"
          :class="mode === 'convert'
            ? 'border-wax font-semibold text-ink'
            : 'border-line text-dim hover:border-dim hover:text-ink'"
          :aria-pressed="mode === 'convert' ? 'true' : 'false'"
          @click="mode = 'convert'"
        >
          Convert
        </button>
        <button
          type="button"
          class="rounded-md border px-3 py-1.5 text-sm transition focus:border-dim focus:outline-none motion-reduce:transition-none"
          :class="mode === 'diff'
            ? 'border-wax font-semibold text-ink'
            : 'border-line text-dim hover:border-dim hover:text-ink'"
          :aria-pressed="mode === 'diff' ? 'true' : 'false'"
          @click="mode = 'diff'"
        >
          Semantic diff
        </button>
      </div>
      <button
        type="button"
        class="ml-auto rounded-md border border-line px-3 py-1.5 text-sm text-ink transition hover:border-dim focus:border-dim focus:outline-none motion-reduce:transition-none"
        @click="copyLink"
      >
        Copy link
      </button>
      <p class="w-full text-xs text-dim" aria-live="polite">
        <span
          :class="engineState === 'ready' ? 'text-patina' : engineState === 'error' ? 'text-wax' : 'text-dim'"
        >{{ engineStatusLine }}</span>
        <span v-if="copyNote" class="ml-2 text-ink">{{ copyNote }}</span>
      </p>
    </div>

    <template v-if="mode === 'convert'">
    <div class="rounded-2xl border border-line bg-panel p-4 sm:p-5">
      <div class="flex flex-wrap items-end gap-x-4 gap-y-3">
        <div class="min-w-[14rem] flex-1">
          <label for="pg-example" class="block font-mono text-xs uppercase tracking-widest text-dim">
            Example
          </label>
          <select
            id="pg-example"
            class="mt-1 w-full rounded-md border border-line bg-night px-3 py-2 text-sm text-ink transition hover:border-dim focus:border-dim focus:outline-none motion-reduce:transition-none"
            :value="exampleId"
            @change="chooseExample"
          >
            <option value="">Your own document</option>
            <option v-for="example in playgroundExamples" :key="example.id" :value="example.id">
              {{ example.label }} ({{ example.format === "asciidoc" ? ".adoc" : ".md" }})
            </option>
          </select>
        </div>
        <div>
          <label for="pg-from" class="block font-mono text-xs uppercase tracking-widest text-dim">
            Source format
          </label>
          <select
            id="pg-from"
            v-model="fromFormat"
            class="mt-1 rounded-md border border-line bg-night px-3 py-2 text-sm text-ink transition hover:border-dim focus:border-dim focus:outline-none motion-reduce:transition-none"
          >
            <option
              v-for="format in playgroundFormats"
              :key="`from-${format.id}`"
              :value="format.id"
              :disabled="!format.reached"
              :title="format.reason || undefined"
            >
              {{ format.label }}{{ format.reached ? "" : " — not in this build" }}
            </option>
          </select>
        </div>
        <div>
          <label for="pg-to" class="block font-mono text-xs uppercase tracking-widest text-dim">
            Target format
          </label>
          <select
            id="pg-to"
            v-model="toFormat"
            class="mt-1 rounded-md border border-line bg-night px-3 py-2 text-sm text-ink transition hover:border-dim focus:border-dim focus:outline-none motion-reduce:transition-none"
          >
            <option
              v-for="format in playgroundFormats"
              :key="`to-${format.id}`"
              :value="format.id"
              :disabled="!format.reached"
              :title="format.reason || undefined"
            >
              {{ format.label }}{{ format.reached ? "" : " — not in this build" }}
            </option>
          </select>
        </div>
        <label
          for="pg-round-trip"
          class="inline-flex cursor-pointer items-center gap-2 pb-2 text-sm text-ink"
        >
          <input
            id="pg-round-trip"
            v-model="roundTrip"
            type="checkbox"
            class="h-4 w-4 accent-[var(--color-wax)]"
          />
            Round-trip check
        </label>
        <label
          for="pg-fidelity"
          class="inline-flex cursor-pointer items-center gap-2 pb-2 text-sm text-ink"
        >
          <input
            id="pg-fidelity"
            v-model="fidelity"
            type="checkbox"
            class="h-4 w-4 accent-[var(--color-wax)]"
          />
          What does this conversion lose?
        </label>
      </div>

      <p v-if="selectedExample" class="mt-3 text-sm leading-relaxed text-dim">
        {{ selectedExample.summary }}
      </p>
      <p class="mt-2 text-xs text-dim" aria-live="polite">
        <span
          :class="engineState === 'ready' ? 'text-patina' : engineState === 'error' ? 'text-wax' : 'text-dim'"
        >{{ statusLine }}</span>
      </p>
    </div>

    <div class="grid gap-4 lg:grid-cols-2">
      <section class="min-w-0 rounded-2xl border border-line bg-panel p-4 sm:p-5" aria-labelledby="pg-input-heading">
        <div class="flex items-baseline justify-between gap-3">
          <h2 id="pg-input-heading" class="font-display text-lg font-black">
            Input
            <span class="ml-1 font-mono text-xs font-normal text-dim">{{ fromFormat }}</span>
          </h2>
          <button
            type="button"
            class="rounded-md border border-line px-2.5 py-1 text-xs text-dim transition hover:border-dim hover:text-ink focus:border-dim focus:outline-none motion-reduce:transition-none"
            @click="forceRun"
          >
            Convert now
          </button>
        </div>
        <label for="pg-source" class="sr-only">Source document</label>
        <textarea
          id="pg-source"
          v-model="source"
          spellcheck="false"
          rows="16"
          class="mt-3 h-72 w-full resize-y rounded-lg border border-line bg-night p-3 font-mono text-sm leading-relaxed text-ink focus:border-dim focus:outline-none"
          @keydown.ctrl.enter.prevent="forceRun"
          @keydown.meta.enter.prevent="forceRun"
        ></textarea>
        <p class="mt-2 text-xs text-dim">
          Conversion runs live as you type. The state of this page — the document and both formats — is kept in the address, so a copied link reopens it.
        </p>
      </section>

      <section class="min-w-0 rounded-2xl border border-line bg-panel p-4 sm:p-5" aria-labelledby="pg-output-heading">
        <div class="flex items-baseline justify-between gap-3">
          <h2 id="pg-output-heading" class="font-display text-lg font-black">
            Output
            <span class="ml-1 font-mono text-xs font-normal text-dim">{{ toFormat }}</span>
          </h2>
          <button
            type="button"
            class="rounded-md border border-line px-2.5 py-1 text-xs text-dim transition hover:border-dim hover:text-ink focus:border-dim focus:outline-none motion-reduce:transition-none"
            @click="copyText(output, 'Output copied')"
          >
            Copy output
          </button>
        </div>
        <pre
          class="mt-3 h-72 overflow-auto rounded-lg border border-line bg-night p-3 font-mono text-sm leading-relaxed text-ink"
          tabindex="0"
          aria-label="Converted output"
        >{{ output }}</pre>
        <p class="mt-2 text-xs text-dim">
          Pressed from the CoreModel hub, never from the input text directly.
        </p>
      </section>
    </div>

    <section
      v-if="roundTrip"
      class="rounded-2xl border border-line bg-panel p-4 sm:p-5"
      aria-labelledby="pg-round-trip-heading"
    >
      <h2 id="pg-round-trip-heading" class="font-display text-lg font-black">Round trip</h2>
      <p class="mt-1 text-sm leading-relaxed text-dim">
        The output is read back through the engine and pressed again. Byte-identical means the output is a fixed point of its own format. A conversion usually needs that second pass to reach the target's canonical form; the diff shows exactly what changes, and nothing changes after it.
      </p>

      <div v-if="roundTripResults.length === 0" class="mt-3 text-sm text-dim">
        Nothing to compare yet.
      </div>
      <template v-for="result in roundTripResults" :key="result.aLabel">
        <div class="mt-4">
          <p class="text-sm">
            <span
              class="font-mono text-xs font-semibold"
              :class="result.identical ? 'text-patina' : 'text-brass'"
            >{{ result.identical ? "Byte-identical" : "Differs" }}</span>
            <span class="ml-2 text-dim">{{ result.aLabel }} against {{ result.bLabel }}</span>
          </p>
          <p v-if="!result.identical" class="mt-1 font-mono text-xs text-dim">
            <span v-if="result.tooLarge">More than {{ DIFF_LINE_CAP }} lines on one side; the diff is not shown.</span>
            <span v-else>
              +{{ result.added }} added, −{{ result.removed }} removed —
              {{ result.settled ? "the second pass is the fixed point" : "the second pass differs again" }}
            </span>
          </p>
          <ol
            v-if="!result.identical && result.lines"
            class="mt-2 max-h-72 overflow-auto rounded-lg border border-line bg-night py-1 font-mono text-xs leading-relaxed"
            tabindex="0"
            aria-label="Line diff"
          >
            <li
              v-for="(line, index) in visibleDiff(result)"
              :key="index"
              class="flex gap-2 px-3"
              :class="line.kind === 'del' ? 'bg-waxdeep/40 text-ink' : line.kind === 'add' ? 'bg-patina/20 text-ink' : 'text-dim'"
            >
              <span class="w-3 shrink-0 select-none" aria-hidden="true">{{ line.kind === "del" ? "−" : line.kind === "add" ? "+" : " " }}</span>
              <span class="whitespace-pre-wrap break-words">{{ line.text === "" ? " " : line.text }}</span>
            </li>
            <li v-if="result.lines.length > DIFF_RENDER_CAP" class="px-3 text-dim">
              … {{ result.lines.length - DIFF_RENDER_CAP }} more lines
            </li>
          </ol>
        </div>
      </template>
    </section>

    <section
      v-if="fidelity"
      class="rounded-2xl border border-line bg-panel p-4 sm:p-5"
      aria-labelledby="pg-fidelity-heading"
    >
      <h2 id="pg-fidelity-heading" class="font-display text-lg font-black">
        What does this conversion lose?
      </h2>
      <p class="mt-1 text-sm leading-relaxed text-dim">
        The output is read back as {{ toFormat }} and compared with the source CoreModel by the
        engine's semantic diff. Every difference is a loss of the conversion: removed is
        <code class="font-mono text-ink">dropped</code>, changed or moved is
        <code class="font-mono text-ink">downgraded</code>, and added is
        <code class="font-mono text-ink">added</code>. Lossless means nothing was dropped or
        downgraded — an addition takes nothing away.
      </p>

      <template v-if="fidelityResult">
        <p class="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
          <span
            v-if="fidelityResult.lossless === true"
            class="rounded-full border border-patina/50 px-2.5 py-0.5 font-mono text-xs uppercase tracking-wider text-patina"
          >lossless</span>
          <span
            v-else-if="fidelityResult.lossless === false"
            class="rounded-full border border-brass/50 px-2.5 py-0.5 font-mono text-xs uppercase tracking-wider text-brass"
          >not lossless</span>
          <span
            v-else
            class="rounded-full border border-line px-2.5 py-0.5 font-mono text-xs uppercase tracking-wider text-dim"
          >unknown</span>
          <span class="font-mono text-xs text-dim">{{ reportHeadline(fidelityResult) }}</span>
        </p>

        <p
          v-if="fidelityResult.lossless === true"
          class="mt-3 text-sm leading-relaxed text-patina"
        >
          The re-parsed {{ toFormat }} output carries the source document's CoreModel — nothing
          was dropped or downgraded.
        </p>
        <p v-else-if="fidelityResult.lossless === false" class="mt-2 text-xs text-dim">
          {{ fidelityResult.summary.dropped }} dropped, {{ fidelityResult.summary.downgraded }}
          downgraded, {{ fidelityResult.summary.added }} added — in document order.
        </p>
        <p v-else class="mt-3 text-sm leading-relaxed text-brass">
          Losslessness is unknown: {{ fidelityResult.note }}
        </p>

        <ol
          v-if="fidelityResult.losses.length"
          class="mt-3 space-y-2"
          aria-label="Losses of this conversion"
        >
          <li
            v-for="(loss, index) in fidelityResult.losses"
            :key="index"
            class="rounded-md border border-line bg-night px-3 py-2"
          >
            <p class="flex flex-wrap items-baseline gap-x-2 gap-y-1">
              <span
                class="w-4 shrink-0 select-none font-mono text-xs font-semibold"
                :class="treatmentClass(loss.treatment)"
                aria-hidden="true"
              >{{ TREATMENT_MARKERS[loss.treatment] }}</span>
              <code class="font-mono text-xs text-ink">{{ loss.path }}</code>
              <span class="font-mono text-xs text-dim">{{ loss.element_class }}</span>
              <span v-if="loss.source_line" class="font-mono text-xs text-dim">
                line {{ loss.source_line }}
              </span>
              <span
                class="ml-auto rounded-full border px-2 py-0.5 font-mono text-[11px] uppercase tracking-wider"
                :class="treatmentClass(loss.treatment)"
              >{{ loss.treatment }}</span>
            </p>
            <p
              v-if="loss.before !== null || loss.after !== null"
              class="mt-1 break-words font-mono text-xs leading-relaxed text-dim"
            >
              <span>{{ loss.before === null ? "—" : `"${loss.before}"` }}</span>
              <span class="mx-1" aria-hidden="true">→</span>
              <span>{{ loss.after === null ? "—" : `"${loss.after}"` }}</span>
            </p>
            <p class="mt-1 break-words text-sm leading-relaxed text-ink">{{ loss.reason }}</p>
          </li>
        </ol>
      </template>
      <p v-else class="mt-3 text-sm text-dim">No conversion to report on yet.</p>
    </section>

    <div class="grid gap-4 lg:grid-cols-2">
      <section class="min-w-0 rounded-2xl border border-line bg-panel p-4 sm:p-5" aria-labelledby="pg-core-heading">
        <div class="flex items-baseline justify-between gap-3">
          <h2 id="pg-core-heading" class="font-display text-lg font-black">CoreModel JSON</h2>
          <button
            type="button"
            class="rounded-md border border-line px-2.5 py-1 text-xs text-dim transition hover:border-dim hover:text-ink focus:border-dim focus:outline-none motion-reduce:transition-none"
            @click="copyText(coreJson, 'JSON copied')"
          >
            Copy JSON
          </button>
        </div>
        <pre
          class="mt-3 max-h-80 overflow-auto rounded-lg border border-line bg-night p-3 font-mono text-xs leading-relaxed text-ink"
          tabindex="0"
          aria-label="CoreModel JSON"
        >{{ coreJson }}</pre>
        <p class="mt-2 text-xs text-dim">
          The canonical hub every format parses into and presses out of.
        </p>
      </section>

      <section class="min-w-0 rounded-2xl border border-line bg-panel p-4 sm:p-5" aria-labelledby="pg-diagnostics-heading">
        <h2 id="pg-diagnostics-heading" class="font-display text-lg font-black">Diagnostics</h2>
        <p class="mt-1 text-xs text-dim">
          <template v-if="engineState === 'ready'">Engine ready in {{ engineDetail }}.</template>
          <template v-else-if="engineState === 'error'">Engine load failed: {{ engineDetail }}</template>
          <template v-else>Engine loading.</template>
        </p>
        <ul class="mt-3 space-y-2" aria-live="polite">
          <li
            v-for="(note, index) in diagnostics"
            :key="index"
            class="rounded-md border border-line bg-night px-3 py-2 text-sm"
          >
            <span
              class="font-mono text-xs font-semibold uppercase tracking-wider"
              :class="note.level === 'error' ? 'text-wax' : note.level === 'warn' ? 'text-brass' : note.level === 'pass' ? 'text-patina' : 'text-dim'"
            >{{ note.level === "pass" ? "seal" : note.level }}</span>
            <span class="ml-2 font-semibold text-ink">{{ note.label }}</span>
            <p class="mt-1 break-words leading-relaxed text-dim">{{ note.text }}</p>
          </li>
          <li v-if="diagnostics.length === 0" class="text-sm text-dim">No messages.</li>
        </ul>
        <p class="mt-3 text-xs text-dim">
          The JavaScript engine carries the AsciiDoc and Markdown grammars; the other formats are reached by the Ruby runtime only. See format reach below.
        </p>
      </section>
    </div>
    </template>

    <PlaygroundDiff v-else :engine="engine" :state="diffState" />
  </div>
</template>
