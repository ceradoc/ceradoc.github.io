<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { playgroundDiffExamples } from "../data/playground-diff-examples.mjs";
import { playgroundFormats } from "../data/playground-examples.mjs";
import {
  DIFF_KIND_MARKERS,
  changeDetail,
  groupByKind,
  semanticDiff,
} from "../lib/semantic-diff.mjs";

// The semantic-diff mode of the playground (#21): two documents, each in a
// format of its own, parsed to the CoreModel hub and compared by the engine's
// `diffCore` — the same changes, at the same paths, as Ruby's
// `Ceradoc::Diff.compare` (ceradoc-ruby#707, ceradoc-rs#50).
//
// The two documents and their formats live in the page's shared state (and so
// in the address); this component owns only what the engine answered.

const props = defineProps({
  engine: { type: Object, default: null },
  state: { type: Object, required: true },
});

const DEBOUNCE_MS = 250;
const RENDER_CAP = 400;

const result = ref(null); // { changes, counts } | null
const failure = ref(null); // { side, format, message } | null
const elapsedMs = ref(null);
const compared = ref(false);

let timer = null;
let mounted = false;

function kindClass(kind) {
  if (kind === "added") return "text-patina";
  if (kind === "removed") return "text-wax";
  if (kind === "changed") return "text-brass";
  return "text-dim";
}

function loadExample(example) {
  props.state.exampleId = example.id;
  props.state.aText = example.a.source;
  props.state.aFormat = example.a.format;
  props.state.bText = example.b.source;
  props.state.bFormat = example.b.format;
}

function chooseExample(event) {
  const example = playgroundDiffExamples.find((e) => e.id === event.target.value);
  if (!example) {
    props.state.exampleId = "";
    return;
  }
  loadExample(example);
}

function run() {
  if (!props.engine) return;
  const { aText, aFormat, bText, bFormat } = props.state;
  failure.value = null;
  if (aText.trim() === "" && bText.trim() === "") {
    result.value = null;
    elapsedMs.value = null;
    compared.value = false;
    return;
  }
  const started = performance.now();
  const outcome = semanticDiff(props.engine, { aText, aFormat, bText, bFormat });
  elapsedMs.value = performance.now() - started;
  compared.value = true;
  if (outcome.error) {
    failure.value = outcome.error;
    result.value = null;
    return;
  }
  result.value = outcome;
}

function scheduleRun() {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    run();
  }, DEBOUNCE_MS);
}

function forceRun() {
  if (timer) clearTimeout(timer);
  run();
}

const selectedExample = computed(
  () => playgroundDiffExamples.find((e) => e.id === props.state.exampleId) ?? null,
);

const groups = computed(() =>
  result.value ? groupByKind(result.value.changes) : [],
);

const statusLine = computed(() => {
  if (!props.engine) return "Loading the engine — WebAssembly served from this site.";
  if (!compared.value) return "Engine ready. Paste two documents or load an example.";
  if (failure.value) return "The diff did not run. The message below says why.";
  if (result.value && result.value.counts.total === 0) {
    return `No semantic change. Both sides parse to the same CoreModel in ${elapsedMs.value.toFixed(1)} ms.`;
  }
  return `${result.value.counts.total} changes in ${elapsedMs.value.toFixed(1)} ms.`;
});

const failureLabel = computed(() => {
  if (!failure.value) return "";
  if (!failure.value.side) return "The engine could not diff the two documents";
  const format = failure.value.format;
  return `The engine rejected document ${failure.value.side} (${format})`;
});

watch(
  () => props.engine,
  () => {
    if (mounted) run();
  },
);

watch(
  () => [
    props.state.aText,
    props.state.aFormat,
    props.state.bText,
    props.state.bFormat,
  ],
  () => {
    if (props.state.exampleId) {
      const example = playgroundDiffExamples.find(
        (candidate) => candidate.id === props.state.exampleId,
      );
      if (
        !example ||
        example.a.source !== props.state.aText ||
        example.b.source !== props.state.bText
      ) {
        props.state.exampleId = "";
      }
    }
    if (mounted) scheduleRun();
  },
);

onMounted(() => {
  mounted = true;
  run();
});

onBeforeUnmount(() => {
  mounted = false;
  if (timer) clearTimeout(timer);
});
</script>

<template>
  <div class="space-y-4">
    <div class="rounded-2xl border border-line bg-panel p-4 sm:p-5">
      <div class="flex flex-wrap items-end gap-x-4 gap-y-3">
        <div class="min-w-[14rem] flex-1">
          <label
            for="pg-diff-example"
            class="block font-mono text-xs uppercase tracking-widest text-dim"
          >
            Example pair
          </label>
          <select
            id="pg-diff-example"
            class="mt-1 w-full rounded-md border border-line bg-night px-3 py-2 text-sm text-ink transition hover:border-dim focus:border-dim focus:outline-none motion-reduce:transition-none"
            :value="state.exampleId"
            @change="chooseExample"
          >
            <option value="">Your own pair</option>
            <option
              v-for="example in playgroundDiffExamples"
              :key="example.id"
              :value="example.id"
            >
              {{ example.label }}
            </option>
          </select>
        </div>
        <button
          type="button"
          class="rounded-md border border-wax px-3 py-2 text-sm font-semibold text-ink transition hover:border-dim focus:border-dim focus:outline-none motion-reduce:transition-none"
          @click="forceRun"
        >
          Semantic diff
        </button>
      </div>

      <p v-if="selectedExample" class="mt-3 text-sm leading-relaxed text-dim">
        {{ selectedExample.summary }}
      </p>
      <p class="mt-2 text-xs text-dim" aria-live="polite">
        <span
          :class="!engine ? 'text-dim' : failure ? 'text-wax' : result && result.counts.total === 0 ? 'text-patina' : 'text-ink'"
        >{{ statusLine }}</span>
      </p>
    </div>

    <div class="grid gap-4 lg:grid-cols-2">
      <section
        class="min-w-0 rounded-2xl border border-line bg-panel p-4 sm:p-5"
        aria-labelledby="pg-diff-a-heading"
      >
        <div class="flex items-baseline justify-between gap-3">
          <h2 id="pg-diff-a-heading" class="font-display text-lg font-black">
            Document A
            <span class="ml-1 font-mono text-xs font-normal text-dim">{{ state.aFormat }}</span>
          </h2>
          <label class="sr-only" for="pg-diff-a-format">Document A format</label>
          <select
            id="pg-diff-a-format"
            v-model="state.aFormat"
            class="rounded-md border border-line bg-night px-3 py-2 text-sm text-ink transition hover:border-dim focus:border-dim focus:outline-none motion-reduce:transition-none"
          >
            <option
              v-for="format in playgroundFormats"
              :key="`diff-a-${format.id}`"
              :value="format.id"
              :disabled="!format.reached"
              :title="format.reason || undefined"
            >
              {{ format.label }}{{ format.reached ? "" : " — not in this build" }}
            </option>
          </select>
        </div>
        <label for="pg-diff-a" class="sr-only">Document A</label>
        <textarea
          id="pg-diff-a"
          v-model="state.aText"
          spellcheck="false"
          rows="14"
          class="mt-3 h-64 w-full resize-y rounded-lg border border-line bg-night p-3 font-mono text-sm leading-relaxed text-ink focus:border-dim focus:outline-none"
          @keydown.ctrl.enter.prevent="forceRun"
          @keydown.meta.enter.prevent="forceRun"
        ></textarea>
      </section>

      <section
        class="min-w-0 rounded-2xl border border-line bg-panel p-4 sm:p-5"
        aria-labelledby="pg-diff-b-heading"
      >
        <div class="flex items-baseline justify-between gap-3">
          <h2 id="pg-diff-b-heading" class="font-display text-lg font-black">
            Document B
            <span class="ml-1 font-mono text-xs font-normal text-dim">{{ state.bFormat }}</span>
          </h2>
          <label class="sr-only" for="pg-diff-b-format">Document B format</label>
          <select
            id="pg-diff-b-format"
            v-model="state.bFormat"
            class="rounded-md border border-line bg-night px-3 py-2 text-sm text-ink transition hover:border-dim focus:border-dim focus:outline-none motion-reduce:transition-none"
          >
            <option
              v-for="format in playgroundFormats"
              :key="`diff-b-${format.id}`"
              :value="format.id"
              :disabled="!format.reached"
              :title="format.reason || undefined"
            >
              {{ format.label }}{{ format.reached ? "" : " — not in this build" }}
            </option>
          </select>
        </div>
        <label for="pg-diff-b" class="sr-only">Document B</label>
        <textarea
          id="pg-diff-b"
          v-model="state.bText"
          spellcheck="false"
          rows="14"
          class="mt-3 h-64 w-full resize-y rounded-lg border border-line bg-night p-3 font-mono text-sm leading-relaxed text-ink focus:border-dim focus:outline-none"
          @keydown.ctrl.enter.prevent="forceRun"
          @keydown.meta.enter.prevent="forceRun"
        ></textarea>
      </section>
    </div>

    <section
      class="rounded-2xl border border-line bg-panel p-4 sm:p-5"
      aria-labelledby="pg-diff-heading"
    >
      <h2 id="pg-diff-heading" class="font-display text-lg font-black">Semantic diff</h2>
      <p class="mt-1 text-sm leading-relaxed text-dim">
        Both sides are parsed to the canonical CoreModel first, so the documents may be in
        different formats and a spelling difference is not a change: a list marker, a blank
        line, a wrapped line all diff to nothing, while a meaning change is located exactly.
        Each change carries the structural path, the element's CoreModel class and the
        before/after text.
      </p>

      <div
        v-if="failure"
        class="mt-4 rounded-lg border border-wax/60 bg-night px-4 py-3"
        role="alert"
      >
        <p class="font-mono text-xs font-semibold uppercase tracking-wider text-wax">error</p>
        <p class="mt-1 text-sm font-semibold text-ink">{{ failureLabel }}</p>
        <p class="mt-1 break-words font-mono text-xs leading-relaxed text-dim">
          {{ failure.message }}
        </p>
        <p class="mt-2 text-sm leading-relaxed text-dim">
          Nothing is diffed until both sides parse. Fix the document or switch its format.
        </p>
      </div>

      <p v-else-if="result && result.counts.total === 0" class="mt-4 text-sm text-patina">
        No semantic change — the two documents parse to the same CoreModel.
      </p>

      <template v-for="group in groups" :key="group.kind">
        <h3
          class="mt-4 flex items-baseline gap-2 font-mono text-xs uppercase tracking-widest"
          :class="kindClass(group.kind)"
        >
          {{ group.label }}
          <span class="text-dim">{{ group.changes.length }}</span>
        </h3>
        <ol class="mt-2 space-y-2" :aria-label="`${group.label} changes`">
          <li
            v-for="(change, index) in group.changes.slice(0, RENDER_CAP)"
            :key="`${group.kind}-${index}`"
            class="rounded-md border border-line bg-night px-3 py-2"
          >
            <p class="flex flex-wrap items-baseline gap-x-2 gap-y-1">
              <span
                class="w-4 shrink-0 select-none font-mono text-xs font-semibold"
                :class="kindClass(group.kind)"
                aria-hidden="true"
              >{{ DIFF_KIND_MARKERS[group.kind] }}</span>
              <code class="font-mono text-xs text-ink">{{ change.path }}</code>
              <span class="font-mono text-xs text-dim">{{ change.element_class }}</span>
            </p>
            <p class="mt-1 break-words text-sm leading-relaxed text-ink">
              <template v-if="change.kind === 'moved'">
                The same element, in a new position{{ change.before ? ` — ${change.before}` : "" }}.
              </template>
              <template v-else>{{ changeDetail(change) }}</template>
            </p>
            <p
              v-if="change.kind === 'moved' && change.from_path"
              class="mt-1 font-mono text-xs text-dim"
            >
              moved from {{ change.from_path }}
            </p>
          </li>
        </ol>
        <p v-if="group.changes.length > RENDER_CAP" class="mt-1 text-xs text-dim">
          … {{ group.changes.length - RENDER_CAP }} more {{ group.label.toLowerCase() }} changes
        </p>
      </template>
    </section>
  </div>
</template>
