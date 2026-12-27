#!/usr/bin/env node
// site-conformance-check.mjs — machine-checked baseline conformance for
// Ribose property sites (harmonization drive, riboseinc/www.ribose.com).
//
// Dependency-light by design: Node built-ins only. Run it against a built
// site directory (default `dist/`) or against a deployed base URL. Exit code
// is 0 when every check passes, 1 when any check fails, and 2 on usage or
// setup errors, so it can gate CI directly.
//
// Usage:
//   node scripts/site-conformance-check.mjs [--site-dir dist] [--origin URL]
//   node scripts/site-conformance-check.mjs --url https://www.example.org
//
// Options:
//   --site-dir <dir>   Built site directory (default: dist).
//   --url <base>       Deployed site base URL; fetch-based checks.
//   --origin <url>     Origin used to treat absolute links as internal when
//                      checking a directory. Auto-detected from
//                      ../astro.config.mjs when omitted.
//   --max-pages <n>    Remote crawl request cap (default: 200).
//   --timeout <ms>     Per-request timeout for --url mode (default: 10000).
//   --json             Emit a machine-readable report instead of text.
//   -h, --help         Show this help.
//
// Baseline enforced:
//   1. Required routes serve content: /, /privacy/, /terms/, 404 handling,
//      sitemap, robots, the NewsML-G2 feed, and the playground.
//   2. Home page carries the network chrome: Ribose attribution, copyright,
//      ribose.com link, GitHub link, theme toggle, mobile nav, content
//      license link.
//   3. The site's own pages say what they exist to say: each route carries its
//      headings, the format and runtime facts, and the limits the site states
//      rather than hides.
//   4. Internal links resolve: every local href in the built HTML maps to a
//      file (directory mode) or returns a non-error response (URL mode).
//   5. The playground is sealed against the engine: every example runs through
//      the published `ceradoc` package in Node and must reproduce the sealed
//      CoreModel, canonical form and conversion byte-for-byte; the format list
//      must match what that engine really converts; and the built page must
//      ship the island, the examples and the same-origin WebAssembly binary.
//   6. The playground's semantic-diff and fidelity panels are sealed too: every
//      diff example pair replays to its sealed change list, and every sealed
//      conversion replays to its sealed loss list — the verdict, the losses and
//      their treatments — through the same client-side derivation the page runs.

import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { basename, join, relative, resolve, sep } from "node:path";
import { parseArgs } from "node:util";

import { playgroundDiffExamples } from "../src/data/playground-diff-examples.mjs";
import {
  playgroundExamples,
  playgroundFormats,
} from "../src/data/playground-examples.mjs";
import {
  playgroundDiffVectors,
  playgroundFidelityVectors,
} from "../src/data/playground-report-vectors.mjs";
import { playgroundVectors } from "../src/data/playground-vectors.mjs";
import { fromCore, toCore } from "../src/lib/engine-lanes.mjs";
import { TREATMENTS, fidelityReport, summaryText } from "../src/lib/fidelity.mjs";
import { semanticDiff } from "../src/lib/semantic-diff.mjs";

const REQUIRED_ROUTES = [
  { id: "home", label: "/", routes: ["/"] },
  {
    id: "playground",
    label: "/playground/ (or /playground)",
    routes: ["/playground/", "/playground"],
  },
  {
    id: "privacy",
    label: "/privacy/ (or /privacy)",
    routes: ["/privacy/", "/privacy"],
  },
  { id: "terms", label: "/terms/ (or /terms)", routes: ["/terms/", "/terms"] },
  {
    id: "not-found",
    label: "404 handling (/404.html)",
    routes: ["/404.html"],
    kind: "404",
  },
  {
    id: "sitemap",
    label: "/sitemap-index.xml (or /sitemap.xml)",
    routes: ["/sitemap-index.xml", "/sitemap.xml"],
  },
  { id: "robots", label: "/robots.txt", routes: ["/robots.txt"] },
  {
    id: "newsml",
    label: "/news-data/newsml.xml",
    routes: ["/news-data/newsml.xml"],
  },
];

const MAX_REPORTED_BROKEN = 25;
const GROUP_ROUTES = "Required routes";
const GROUP_ELEMENTS = "Home page elements";
const GROUP_CONTENT = "Page content";
const GROUP_CLAIMS = "Claims stay within what shipped";
const GROUP_LINKS = "Internal link integrity";
const GROUP_ENGINE = "Playground examples match the sealed vectors";
const GROUP_REPORTS = "Playground diff and fidelity reports";
const GROUP_WIRING = "Playground page wiring";

// Selagraph's interpretive layer is specified and in progress in
// ceradoc-ruby#630; no page may claim it ships. The rest guard against
// attribution trailers and tooling footers.
const FORBIDDEN_PATTERNS = [
  {
    re: /interpretive (?:mode|layer)[^.]{0,24}(?:is released|is shipped|is available|ships today)/i,
    label: "a claim that the interpretive layer ships",
  },
  { re: /Co-authored-by:/i, label: "attribution trailers" },
  { re: /Generated with/i, label: "tooling attribution" },
];

// The site's own pages, and what each must say. `includes` are matched as
// substrings of the page's text content; `hrefs` must appear as link targets.
// A route that renders empty — or renders without the facts it exists to
// state — fails here rather than shipping.
const CONTENT_ROUTES = [
  {
    id: "home",
    route: "/",
    file: "index.html",
    includes: [
      "Interoperable document information",
      "A superset, not a fork",
      "Four runtimes, one engine",
      "What does not hold yet",
      "reStructuredText",
      "Selagraph",
      "LaTeX",
      "ODT",
      "OSCAL",
      "ceradoc-rs#30",
      "model-authoring language",
      "two modes",
      "ceradoc-ruby#630",
      // One version cell per runtime row: four published runtimes.
      { pattern: /\b\d+\.\d+\.\d+\b/g, min: 4, label: "four runtime versions" },
    ],
    hrefs: ["/docs/", "https://www.selagraph.org", "/guide/selagraph"],
  },
  {
    id: "guide-index",
    route: "/guide/",
    file: "guide/index.html",
    includes: [
      "Documentation",
      "The formats",
      "The runtimes",
      "Selagraph",
      "model-authoring language",
      "two modes",
      "ceradoc-ruby#630",
    ],
    hrefs: ["/docs/", "https://www.selagraph.org", "/guide/selagraph"],
  },
  {
    id: "guide-getting-started",
    route: "/guide/getting-started",
    file: "guide/getting-started/index.html",
    includes: [
      "Getting started",
      "Other formats",
      "extendable superset",
      "model-authoring language",
      "two modes",
      "ceradoc-ruby#630",
    ],
  },
  {
    id: "guide-architecture",
    route: "/guide/architecture",
    file: "guide/architecture/index.html",
    includes: [
      "Architecture",
      "The superset principle",
      "The Rust core and the four runtimes",
      "ceradoc-rs#30",
      "The Selagraph spoke",
      "model-authoring language",
      "two modes",
      "ceradoc-ruby#630",
    ],
  },
  {
    id: "guide-selagraph",
    route: "/guide/selagraph",
    file: "guide/selagraph/index.html",
    includes: [
      "Selagraph in Ceradoc",
      "model-authoring language",
      "two modes",
      "ceradoc-ruby#630",
      "ToCoreModel",
      "FromCoreModel",
      "www.selagraph.org",
    ],
    hrefs: ["https://www.selagraph.org"],
  },
  {
    id: "guide-round-trip",
    route: "/guide/round-trip",
    file: "guide/round-trip/index.html",
    includes: [
      "The round-trip guarantee",
      "Stated limits",
      "Citations into AsciiDoc or Markdown",
      "ceradoc-ruby#630",
    ],
  },
  {
    id: "about",
    route: "/about",
    file: "about/index.html",
    includes: [
      "About Ceradoc",
      "The ecosystem",
      "crates.io",
      "PyPI",
      "model-authoring language",
      "two modes",
      "ceradoc-ruby#630",
    ],
  },
  {
    id: "playground",
    route: "/playground/",
    file: "playground/index.html",
    includes: [
      "Playground",
      "Press a document",
      "CoreModel JSON",
      "Diagnostics",
      "Round trip",
      "Semantic diff",
      "What does this conversion lose?",
      "Format reach",
      "Live on this page",
      "Not on this page",
      "WebAssembly",
      "ceradoc-ruby#672",
      // One card per format the site claims, reached or not.
      {
        pattern: /Live on this page|Not on this page/g,
        min: playgroundFormats.length,
        label: "one reach card per format",
      },
    ],
    hrefs: ["/guide/round-trip", "/guide/getting-started"],
  },
];

const results = [];
const context = { mode: null, target: null, origin: null };

function add(group, status, label, detail = "", details = []) {
  results.push({ group, status, label, detail, details });
}
const pass = (group, label, detail = "") =>
  add(group, "pass", label, detail);
const fail = (group, label, detail = "", details = []) =>
  add(group, "fail", label, detail, details);
const skip = (group, label, detail = "") =>
  add(group, "skip", label, detail);

function printUsage() {
  console.log(`Usage:
  node scripts/site-conformance-check.mjs [--site-dir dist] [--origin URL]
  node scripts/site-conformance-check.mjs --url https://www.example.org

Options:
  --site-dir <dir>   Built site directory (default: dist)
  --url <base>       Deployed site base URL; fetch-based checks
  --origin <url>     Treat absolute links to this origin as internal in
                     directory mode (auto-detected from ../astro.config.mjs)
  --max-pages <n>    Remote crawl request cap (default: 200)
  --timeout <ms>     Per-request timeout in URL mode (default: 10000)
  --hub              Corporate hub mode (skip spoke-only attribution check)
  --json             Emit a machine-readable report
  -h, --help         Show this help`);
}

let opts;
try {
  opts = parseArgs({
    options: {
      "site-dir": { type: "string" },
      url: { type: "string" },
      origin: { type: "string" },
      timeout: { type: "string", default: "10000" },
      "max-pages": { type: "string", default: "200" },
      hub: { type: "boolean", default: false },
      json: { type: "boolean", default: false },
      help: { type: "boolean", short: "h", default: false },
    },
  }).values;
} catch (err) {
  console.error(`site-conformance-check: ${err.message}`);
  printUsage();
  process.exit(2);
}

if (opts.help) {
  printUsage();
  process.exit(0);
}
if (opts.url && opts["site-dir"]) {
  console.error(
    "site-conformance-check: use either --url or --site-dir, not both",
  );
  process.exit(2);
}
if (opts.url && opts.origin) {
  console.error(
    "site-conformance-check: --origin only applies to --site-dir mode",
  );
  process.exit(2);
}

const timeout = Number.parseInt(opts.timeout, 10);
if (!Number.isFinite(timeout) || timeout <= 0) {
  console.error(`site-conformance-check: invalid --timeout: ${opts.timeout}`);
  process.exit(2);
}
const maxPages = Number.parseInt(opts["max-pages"], 10);
if (!Number.isFinite(maxPages) || maxPages <= 0) {
  console.error(
    `site-conformance-check: invalid --max-pages: ${opts["max-pages"]}`,
  );
  process.exit(2);
}
const siteDir = opts["site-dir"] || "dist";

// ---------------------------------------------------------------------------
// HTML helpers (regex-based: no DOM dependency, good enough for conformance).
// ---------------------------------------------------------------------------

function decodeEntities(input) {
  return input.replace(
    /&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]+);/gi,
    (match, entity) => {
      const lower = entity.toLowerCase();
      switch (lower) {
        case "amp":
          return "&";
        case "lt":
          return "<";
        case "gt":
          return ">";
        case "quot":
          return '"';
        case "apos":
          return "'";
        case "nbsp":
          return " ";
        case "copy":
          return "©";
        case "hellip":
          return "…";
        case "mdash":
          return "—";
        case "ndash":
          return "–";
        default:
          break;
      }
      try {
        if (lower.startsWith("#x")) {
          return String.fromCodePoint(Number.parseInt(lower.slice(2), 16));
        }
        if (lower.startsWith("#")) {
          return String.fromCodePoint(Number.parseInt(lower.slice(1), 10));
        }
      } catch {
        // Invalid code point: leave the entity untouched.
      }
      return match;
    },
  );
}

function stripTagBlock(html, tagName, replacement) {
  const openToken = `<${tagName}`;
  const closeToken = `</${tagName}`;
  let current = html;
  for (;;) {
    const lower = current.toLowerCase();
    let start = lower.indexOf(openToken);
    while (start !== -1) {
      const nextChar = lower[start + openToken.length];
      if (!nextChar || /[\s/>]/.test(nextChar)) break;
      start = lower.indexOf(openToken, start + openToken.length);
    }
    if (start === -1) break;
    const closeStart = lower.indexOf(closeToken, start + openToken.length);
    if (closeStart === -1) {
      current = current.slice(0, start) + replacement;
      break;
    }
    const closeEnd = current.indexOf(">", closeStart + closeToken.length);
    if (closeEnd === -1) {
      current = current.slice(0, start) + replacement;
      break;
    }
    current = current.slice(0, start) + replacement + current.slice(closeEnd + 1);
  }
  return current;
}

function stripComments(html, replacement) {
  let current = html;
  for (;;) {
    const start = current.indexOf("<!--");
    if (start === -1) break;
    const end = current.indexOf("-->", start + 4);
    if (end === -1) {
      current = current.slice(0, start) + replacement;
      break;
    }
    current = current.slice(0, start) + replacement + current.slice(end + 3);
  }
  return current;
}

function htmlToText(html) {
  let cleaned = stripTagBlock(html, "script", " ");
  cleaned = stripTagBlock(cleaned, "style", " ");
  cleaned = stripComments(cleaned, " ");
  let prev;
  do {
    prev = cleaned;
    cleaned = cleaned.replace(/<[^>]+>/g, " ");
  } while (cleaned !== prev);
  return decodeEntities(cleaned).replace(/\s+/g, " ").trim();
}

function stripNonMarkup(html) {
  let cleaned = stripTagBlock(html, "script", "");
  cleaned = stripTagBlock(cleaned, "style", "");
  cleaned = stripComments(cleaned, "");
  return cleaned;
}

function extractHrefs(html) {
  const hrefs = [];
  const pattern = /\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi;
  for (const match of html.matchAll(pattern)) {
    const raw = match[1] ?? match[2] ?? match[3] ?? "";
    hrefs.push(decodeEntities(raw.trim()));
  }
  return hrefs;
}

function findAnchor(html, pattern) {
  const anchorPattern = /<a\b([^>]*)>([\s\S]*?)<\/a>/gi;
  for (const match of html.matchAll(anchorPattern)) {
    const attrs = match[1];
    const hrefMatch = attrs.match(
      /\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i,
    );
    const href = decodeEntities(
      hrefMatch
        ? (hrefMatch[1] ?? hrefMatch[2] ?? hrefMatch[3] ?? "")
        : "",
    );
    const text = htmlToText(match[2]);
    if (pattern.test(href) || pattern.test(text)) {
      return { href, text };
    }
  }
  return null;
}

function findControl(html, pattern) {
  const tagPattern = /<(?:button|input|select|label|summary)\b[^>]*>/gi;
  for (const match of html.matchAll(tagPattern)) {
    if (pattern.test(match[0])) return match[0];
  }
  const rolePattern =
    /<[a-z][a-z0-9-]*\b[^>]*\brole=["'](?:button|switch)["'][^>]*>/gi;
  for (const match of html.matchAll(rolePattern)) {
    if (pattern.test(match[0])) return match[0];
  }
  return null;
}

function snippet(html, limit = 120) {
  const compact = html.replace(/\s+/g, " ").trim();
  return compact.length > limit ? `${compact.slice(0, limit)}…` : compact;
}

// ---------------------------------------------------------------------------
// Page content checks (built HTML, directory or fetched body).
// ---------------------------------------------------------------------------

function checkPageContent(route, html) {
  const text = htmlToText(html);
  const missing = [];

  for (const expected of route.includes) {
    if (typeof expected === "string") {
      if (!text.includes(expected)) missing.push(expected);
      continue;
    }
    const found = (text.match(expected.pattern) || []).length;
    if (found < expected.min) {
      missing.push(`${expected.label} (found ${found}, need ${expected.min})`);
    }
  }

  for (const href of route.hrefs ?? []) {
    if (!extractHrefs(html).includes(href)) missing.push(`link to ${href}`);
  }

  if (missing.length) {
    fail(
      GROUP_CONTENT,
      `${route.route} says what it exists to say`,
      `missing: ${missing.join(" | ")}`,
    );
  } else {
    pass(
      GROUP_CONTENT,
      `${route.route} says what it exists to say`,
      `${route.includes.length} claims${route.hrefs ? ` + ${route.hrefs.length} links` : ""}`,
    );
  }
}

// ---------------------------------------------------------------------------
// Shared element checks (run against the home page HTML).
// ---------------------------------------------------------------------------

function checkHomeElements(html) {
  const footerMatch = html.match(/<footer\b[^>]*>([\s\S]*?)<\/footer>/i);
  const footer = footerMatch ? footerMatch[1] : "";
  const footerText = htmlToText(footer);

  if (!footer) {
    fail(GROUP_ELEMENTS, "footer element", "no <footer> found on /");
  } else {
    pass(GROUP_ELEMENTS, "footer element", "<footer> found on /");
  }

  if (opts.hub) {
    skip(
      GROUP_ELEMENTS,
      'footer Ribose attribution ("An open source project of Ribose")',
      "corporate hub (--hub)",
    );
  } else if (/an open source project of ribose/i.test(footerText)) {
    pass(
      GROUP_ELEMENTS,
      'footer Ribose attribution ("An open source project of Ribose")',
    );
  } else {
    fail(
      GROUP_ELEMENTS,
      'footer Ribose attribution ("An open source project of Ribose")',
      footer
        ? `footer text: "${snippet(footerText, 160)}"`
        : "no <footer> to inspect",
    );
  }

  const hasCopyrightMark = /(?:©|&copy;|copyright)/i.test(footerText);
  const hasYear = /\b(?:19|20)\d{2}\b/.test(footerText);
  const hasRibose = /\bribose\b/i.test(footerText);
  if (hasCopyrightMark && hasYear && hasRibose) {
    pass(GROUP_ELEMENTS, "footer copyright line (© year Ribose)");
  } else {
    const missing = [
      !hasCopyrightMark ? "©/copyright" : null,
      !hasYear ? "year" : null,
      !hasRibose ? "Ribose" : null,
    ]
      .filter(Boolean)
      .join(", ");
    fail(
      GROUP_ELEMENTS,
      "footer copyright line (© year Ribose)",
      missing ? `missing: ${missing}` : "footer not found",
    );
  }

  const riboseLink = findAnchor(footer, /(?:^|\.)ribose\.com(?:\/|$)/i);
  if (riboseLink) {
    pass(GROUP_ELEMENTS, "footer link to ribose.com", riboseLink.href);
  } else {
    fail(
      GROUP_ELEMENTS,
      "footer link to ribose.com",
      footer ? "no anchor to ribose.com in footer" : "no <footer> to inspect",
    );
  }

  const githubLink = findAnchor(html, /github\.com\//i);
  if (githubLink) {
    pass(
      GROUP_ELEMENTS,
      "GitHub link (nav or footer)",
      githubLink.href || githubLink.text,
    );
  } else {
    fail(GROUP_ELEMENTS, "GitHub link (nav or footer)", "no github.com link");
  }

  const themeControl = findControl(
    html,
    /theme|dark[\s_-]?mode|light[\s_-]?dark|color[\s_-]?scheme/i,
  );
  if (themeControl) {
    pass(GROUP_ELEMENTS, "theme toggle control", snippet(themeControl));
  } else {
    fail(
      GROUP_ELEMENTS,
      "theme toggle control",
      "no button/control with a theme/dark label or id",
    );
  }

  const navControl = findControl(
    html,
    /menu|navigation|\bnav\b|hamburger|drawer/i,
  );
  if (navControl) {
    pass(GROUP_ELEMENTS, "mobile nav control", snippet(navControl));
  } else {
    fail(
      GROUP_ELEMENTS,
      "mobile nav control",
      "no button/control with a menu/nav label or id",
    );
  }

  const licenseLink = findAnchor(
    footer,
    /creativecommons\.org|\blicen[cs]e\b|licensing|cc[\s_-]?by/i,
  );
  if (licenseLink) {
    pass(
      GROUP_ELEMENTS,
      "footer content license link",
      licenseLink.href || licenseLink.text,
    );
  } else {
    fail(
      GROUP_ELEMENTS,
      "footer content license link",
      footer ? "no license anchor in footer" : "no <footer> to inspect",
    );
  }
}

// ---------------------------------------------------------------------------
// Filesystem (built directory) mode.
// ---------------------------------------------------------------------------

function safeDecode(value) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function candidateFiles(routePath) {
  const decoded = safeDecode(
    (routePath || "/").split("?")[0].split("#")[0],
  );
  const relativePath = decoded.replace(/^\/+/, "");
  if (relativePath === "") return ["index.html"];
  if (decoded.endsWith("/")) return [`${relativePath}index.html`];
  return [relativePath, `${relativePath}.html`, `${relativePath}/index.html`];
}

function safeJoin(root, relativePath) {
  const full = resolve(root, relativePath);
  if (full !== root && !full.startsWith(root + sep)) return null;
  return full;
}

function findFsFile(root, routePath) {
  for (const candidate of candidateFiles(routePath)) {
    const full = safeJoin(root, candidate);
    if (full && existsSync(full) && statSync(full).isFile()) {
      return full;
    }
  }
  return null;
}

function relativeToRoot(root, file) {
  return relative(root, file).split(sep).join("/");
}

function fileToRoute(root, file) {
  const relativePath = relativeToRoot(root, file);
  if (relativePath === "index.html") return "/";
  if (relativePath.endsWith("/index.html")) {
    return `/${relativePath.slice(0, -"index.html".length)}`;
  }
  return `/${relativePath}`;
}

function walkHtmlFiles(dir, out) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      walkHtmlFiles(full, out);
    } else if (entry.isFile() && entry.name.endsWith(".html")) {
      out.push(full);
    }
  }
}

function configuredOrigin(dir, explicit) {
  if (explicit) {
    try {
      return new URL(explicit).origin;
    } catch {
      console.error(
        `site-conformance-check: invalid --origin URL: ${explicit}`,
      );
      process.exit(2);
    }
  }
  const parent = resolve(dir, "..");
  for (const name of ["astro.config.mjs", "astro.config.ts", "astro.config.js"]) {
    try {
      const source = readFileSync(join(parent, name), "utf8");
      const match = source.match(
        /\bsite\s*:\s*["'`]([^"'`]+)["'`]/,
      );
      if (match) return new URL(match[1]).origin;
    } catch {
      // No readable Astro config next to the build directory.
    }
  }
  return null;
}

// Subtrees served by sibling GitHub Pages deployments under the same origin
// (the API-docs build at /ceradoc-ruby/ and the Ceradoc specification site at
// /docs/). They are not part of this Astro site's dist/ and must not be
// flagged as internal filesystem misses.
const EXTERNAL_SUBTREES = ["/ceradoc-ruby/", "/docs/"];

function isExternalSubtree(pathname) {
  return EXTERNAL_SUBTREES.some((prefix) => pathname.startsWith(prefix));
}

function localHrefTarget(rawHref, sourceRoute, origin) {
  const href = rawHref.trim();
  if (!href || href.startsWith("#")) return null;
  if (/^(?:mailto:|tel:|javascript:|data:|blob:|ftp:)/i.test(href)) {
    return null;
  }
  if (href.startsWith("//")) {
    let url;
    try {
      url = new URL(`https:${href}`);
    } catch {
      return null;
    }
    if (!origin || url.origin !== origin) return null;
    const pathname = safeDecode(url.pathname);
    return isExternalSubtree(pathname) ? null : { pathname };
  }
  if (/^[a-z][a-z0-9+.-]*:/i.test(href)) {
    let url;
    try {
      url = new URL(href);
    } catch {
      return null;
    }
    if (!/^https?:$/.test(url.protocol)) return null;
    if (!origin || url.origin !== origin) return null;
    const pathname = safeDecode(url.pathname);
    return isExternalSubtree(pathname) ? null : { pathname };
  }
  let url;
  try {
    url = new URL(href, `https://local.invalid${sourceRoute}`);
  } catch {
    return null;
  }
  const pathname = safeDecode(url.pathname);
  return isExternalSubtree(pathname) ? null : { pathname };
}

function crawlFilesystem(root, origin) {
  const htmlFiles = [];
  walkHtmlFiles(root, htmlFiles);

  const broken = [];
  let checked = 0;
  for (const file of htmlFiles) {
    const sourceRoute = fileToRoute(root, file);
    const html = stripNonMarkup(readFileSync(file, "utf8"));
    for (const href of extractHrefs(html)) {
      const target = localHrefTarget(href, sourceRoute, origin);
      if (!target) continue;
      checked++;
      if (!findFsFile(root, target.pathname)) {
        broken.push({
          source: sourceRoute,
          href,
          target: target.pathname,
        });
      }
    }
  }
  return { pages: htmlFiles.length, checked, broken };
}

function checkFilesystem() {
  const root = resolve(siteDir);
  if (!existsSync(root) || !statSync(root).isDirectory()) {
    console.error(
      `site-conformance-check: site directory not found: ${siteDir}\n` +
        "Build the site first (npm run build).",
    );
    process.exit(2);
  }
  const origin = configuredOrigin(root, opts.origin);
  context.mode = "filesystem";
  context.target = root;
  context.origin = origin;

  if (!opts.json) {
    console.log(`target: ${root} (filesystem)`);
    console.log(
      `origin: ${origin || "unknown (absolute internal links are not checked)"}`,
    );
  }

  let homeHtml = null;
  for (const spec of REQUIRED_ROUTES) {
    if (spec.kind === "404") {
      const file = findFsFile(root, "/404.html");
      if (file && statSync(file).size > 0) {
        pass(GROUP_ROUTES, spec.label, relativeToRoot(root, file));
      } else {
        fail(
          GROUP_ROUTES,
          spec.label,
          "no non-empty dist/404.html (Astro: src/pages/404.astro)",
        );
      }
      continue;
    }

    let found = null;
    for (const route of spec.routes) {
      const file = findFsFile(root, route);
      if (file && statSync(file).size > 0) {
        found = { route, file };
        break;
      }
    }
    if (found) {
      const via =
        found.route !== spec.routes[0] ? ` (via ${found.route})` : "";
      pass(
        GROUP_ROUTES,
        spec.label,
        `${relativeToRoot(root, found.file)}${via}`,
      );
      if (spec.id === "home") {
        homeHtml = readFileSync(found.file, "utf8");
      }
    } else {
      fail(
        GROUP_ROUTES,
        spec.label,
        `no non-empty file for ${spec.routes.join(" or ")}`,
      );
    }
  }

  if (homeHtml) {
    checkHomeElements(homeHtml);
  } else {
    skip(
      GROUP_ELEMENTS,
      "all home page element checks",
      "home page missing or empty",
    );
  }

  for (const route of CONTENT_ROUTES) {
    const file = findFsFile(root, route.route);
    if (!file) {
      fail(GROUP_CONTENT, `${route.route} exists`, `no file for ${route.file}`);
      continue;
    }
    if (statSync(file).size < 2048) {
      fail(
        GROUP_CONTENT,
        `${route.route} exists`,
        `${route.file} is only ${statSync(file).size} bytes`,
      );
      continue;
    }
    checkPageContent(route, readFileSync(file, "utf8"));
  }

  // Pages that talk about Selagraph's interpretive layer must not claim it
  // ships: it is specified and in progress in ceradoc-ruby#630.
  {
    const htmlFiles = [];
    walkHtmlFiles(root, htmlFiles);
    const offenders = [];
    for (const file of htmlFiles) {
      const html = readFileSync(file, "utf8");
      for (const pattern of FORBIDDEN_PATTERNS) {
        if (pattern.re.test(html)) {
          offenders.push(`${relativeToRoot(root, file)}: ${pattern.label}`);
        }
      }
    }
    if (offenders.length) {
      fail(
        GROUP_CLAIMS,
        "no claim that the interpretive layer ships",
        offenders.slice(0, 10).join(", "),
      );
    } else {
      pass(
        GROUP_CLAIMS,
        "no claim that the interpretive layer ships",
        `${FORBIDDEN_PATTERNS.length} patterns checked`,
      );
    }
  }

  if (homeHtml) {
    const crawl = crawlFilesystem(root, origin);
    const details = crawl.broken
      .slice(0, MAX_REPORTED_BROKEN)
      .map(
        (broken) =>
          `${broken.source} -> ${broken.href} (no file for ${broken.target})`,
      );
    if (crawl.broken.length > MAX_REPORTED_BROKEN) {
      details.push(
        `… and ${crawl.broken.length - MAX_REPORTED_BROKEN} more`,
      );
    }
    if (crawl.broken.length === 0) {
      pass(
        GROUP_LINKS,
        `${crawl.checked} local hrefs checked across ${crawl.pages} HTML pages`,
        "0 broken",
      );
    } else {
      fail(
        GROUP_LINKS,
        `${crawl.checked} local hrefs checked across ${crawl.pages} HTML pages`,
        `${crawl.broken.length} broken`,
        details,
      );
    }
  } else {
    skip(
      GROUP_LINKS,
      "internal link integrity",
      "home page missing; crawl skipped",
    );
  }
}

// ---------------------------------------------------------------------------
// Remote (deployed URL) mode.
// ---------------------------------------------------------------------------

function joinBase(base, route) {
  const url = new URL(base.href);
  const prefix = url.pathname.replace(/\/+$/, "");
  url.pathname = `${prefix}${route.startsWith("/") ? route : `/${route}`}`;
  url.search = "";
  url.hash = "";
  return url;
}

async function fetchWithTimeout(url, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      redirect: "follow",
      signal: controller.signal,
      headers: { "user-agent": "ribose-site-conformance/1.0" },
    });
  } finally {
    clearTimeout(timer);
  }
}

function describeFetchError(err) {
  if (err && err.name === "AbortError") return "timeout";
  return (err && err.message) || String(err);
}

async function discardBody(response) {
  try {
    await response.body?.cancel();
  } catch {
    // Response already consumed or closed.
  }
}

async function probeRoutes(base, routes) {
  const failures = [];
  for (const route of routes) {
    const url = joinBase(base, route);
    try {
      const response = await fetchWithTimeout(url, timeout);
      const body = await response.text();
      if (response.ok && body.trim().length > 0) {
        return {
          ok: true,
          route,
          bytes: body.length,
          body,
        };
      }
      failures.push(
        `${route} -> ${response.status}${body.trim() ? "" : " (empty)"}`,
      );
    } catch (err) {
      failures.push(`${route} -> ${describeFetchError(err)}`);
    }
  }
  return { ok: false, detail: failures.join("; ") };
}

async function probe404(base) {
  try {
    const response = await fetchWithTimeout(joinBase(base, "/404.html"), timeout);
    const body = await response.text();
    if (response.ok && body.trim().length > 0) {
      return { ok: true, detail: "/404.html served (200)" };
    }
  } catch {
    // Fall through to the unknown-path probe.
  }
  const missingPath = `/_conformance_missing_${Date.now()}`;
  try {
    const response = await fetchWithTimeout(
      joinBase(base, missingPath),
      timeout,
    );
    await discardBody(response);
    if (response.status === 404) {
      return { ok: true, detail: "unknown path returns 404" };
    }
    return {
      ok: false,
      detail: `unknown path returned ${response.status}, expected 404`,
    };
  } catch (err) {
    return {
      ok: false,
      detail: `unknown path probe failed: ${describeFetchError(err)}`,
    };
  }
}

async function crawlRemote(base, homeUrl) {
  const queue = [{ url: homeUrl.href, source: "/" }];
  const seen = new Set();
  const broken = [];
  let requests = 0;
  let pages = 0;

  while (queue.length > 0 && requests < maxPages) {
    const current = queue.shift();
    if (seen.has(current.url)) continue;
    seen.add(current.url);
    requests++;

    let response;
    try {
      response = await fetchWithTimeout(current.url, timeout);
    } catch (err) {
      broken.push({
        source: current.source,
        href: current.url,
        detail: describeFetchError(err),
      });
      continue;
    }

    if (!response.ok) {
      broken.push({
        source: current.source,
        href: current.url,
        detail: `HTTP ${response.status}`,
      });
      await discardBody(response);
      continue;
    }

    const contentType = response.headers.get("content-type") || "";
    if (!/text\/html/i.test(contentType)) {
      await discardBody(response);
      continue;
    }

    pages++;
    const html = stripNonMarkup(await response.text());
    for (const href of extractHrefs(html)) {
      if (!href || href.startsWith("#")) continue;
      let target;
      try {
        target = new URL(href, current.url);
      } catch {
        continue;
      }
      if (!/^https?:$/.test(target.protocol)) continue;
      if (target.origin !== base.origin) continue;
      target.search = "";
      target.hash = "";
      if (seen.has(target.href)) continue;
      queue.push({ url: target.href, source: current.url });
    }
  }

  return {
    requests,
    pages,
    broken,
    truncated: queue.length > 0,
  };
}

async function checkRemote() {
  let base;
  try {
    base = new URL(opts.url.endsWith("/") ? opts.url : `${opts.url}/`);
  } catch {
    console.error(
      `site-conformance-check: invalid --url base: ${opts.url}`,
    );
    process.exit(2);
  }
  if (!/^https?:$/.test(base.protocol)) {
    console.error(
      `site-conformance-check: --url must be http(s), got ${base.protocol}`,
    );
    process.exit(2);
  }

  context.mode = "remote";
  context.target = base.href;
  context.origin = base.origin;

  if (!opts.json) {
    console.log(`target: ${base.href} (remote)`);
  }

  let homeHtml = null;
  for (const spec of REQUIRED_ROUTES) {
    if (spec.kind === "404") {
      const outcome = await probe404(base);
      if (outcome.ok) {
        pass(GROUP_ROUTES, spec.label, outcome.detail);
      } else {
        fail(GROUP_ROUTES, spec.label, outcome.detail);
      }
      continue;
    }

    const outcome = await probeRoutes(base, spec.routes);
    if (outcome.ok) {
      pass(
        GROUP_ROUTES,
        spec.label,
        `${outcome.route} (200, ${outcome.bytes} bytes)`,
      );
      if (spec.id === "home") homeHtml = outcome.body;
    } else {
      fail(GROUP_ROUTES, spec.label, outcome.detail);
    }
  }

  if (homeHtml) {
    checkHomeElements(homeHtml);
    for (const route of CONTENT_ROUTES) {
      const outcome = await probeRoutes(base, [route.route]);
      if (outcome.ok) {
        checkPageContent(route, outcome.body);
      } else {
        fail(GROUP_CONTENT, `${route.route} exists`, outcome.detail);
      }
    }
    const crawl = await crawlRemote(base, joinBase(base, "/"));
    const details = crawl.broken
      .slice(0, MAX_REPORTED_BROKEN)
      .map(
        (broken) =>
          `${broken.source} -> ${broken.href} (${broken.detail})`,
      );
    if (crawl.broken.length > MAX_REPORTED_BROKEN) {
      details.push(
        `… and ${crawl.broken.length - MAX_REPORTED_BROKEN} more`,
      );
    }
    if (crawl.broken.length === 0) {
      pass(
        GROUP_LINKS,
        `${crawl.requests} internal URLs checked across ${crawl.pages} HTML pages`,
        crawl.truncated
          ? `0 broken (crawl capped at --max-pages ${maxPages})`
          : "0 broken",
      );
    } else {
      fail(
        GROUP_LINKS,
        `${crawl.requests} internal URLs checked across ${crawl.pages} HTML pages`,
        `${crawl.broken.length} broken${crawl.truncated ? ` (crawl capped at --max-pages ${maxPages})` : ""}`,
        details,
      );
    }
  } else {
    skip(
      GROUP_ELEMENTS,
      "all home page element checks",
      "home page missing or empty",
    );
    skip(
      GROUP_LINKS,
      "internal link integrity",
      "home page missing; crawl skipped",
    );
  }
}

// ---------------------------------------------------------------------------
// Playground: the engine reproduces the sealed vectors, and the page is wired.
// ---------------------------------------------------------------------------

function sha256(text) {
  return createHash("sha256").update(text).digest("hex");
}

// The sealed CoreModel text was written by the Ruby side, whose key order
// differs from the WASM engine's; the models are compared by value, key order
// aside, and any drift is reported at the first differing path.
function firstDifference(engineValue, sealedValue, path = "$") {
  if (engineValue === sealedValue) return null;
  if (
    typeof engineValue !== typeof sealedValue ||
    engineValue === null ||
    sealedValue === null ||
    typeof engineValue !== "object"
  ) {
    return `${path}: engine ${JSON.stringify(engineValue)?.slice(0, 60)} vs sealed ${JSON.stringify(sealedValue)?.slice(0, 60)}`;
  }
  const engineKeys = Object.keys(engineValue);
  const sealedKeys = Object.keys(sealedValue);
  for (const key of engineKeys) {
    if (!sealedKeys.includes(key)) {
      return `${path}.${key}: only in the engine output`;
    }
  }
  for (const key of sealedKeys) {
    if (!engineKeys.includes(key)) {
      return `${path}.${key}: only in the sealed vector`;
    }
  }
  for (const key of engineKeys) {
    const found = firstDifference(
      engineValue[key],
      sealedValue[key],
      `${path}.${key}`,
    );
    if (found) return found;
  }
  return null;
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

// The published package, loaded once and shared by the engine and report
// checks: null when it did not load (the engine check reports that failure).
let loadedPackage = null;
let packageLoadError = null;

async function loadEnginePackage() {
  if (loadedPackage) return loadedPackage;
  try {
    loadedPackage = await import("ceradoc");
  } catch (err) {
    packageLoadError = err;
    return null;
  }
  return loadedPackage;
}

async function initEngine() {
  const pkg = await loadEnginePackage();
  if (!pkg) return null;
  try {
    return await pkg.initCeradoc();
  } catch {
    return null;
  }
}

async function checkPlaygroundEngine() {
  const describe = (err) =>
    err && typeof err.message === "string" ? err.message : String(err);

  const pkg = await loadEnginePackage();
  if (!pkg) {
    fail(
      GROUP_ENGINE,
      "the published ceradoc package loads in Node",
      `${describe(packageLoadError)} (run npm ci)`,
    );
    return;
  }
  const { initCeradoc } = pkg;

  let engine;
  try {
    engine = await initCeradoc();
  } catch (err) {
    fail(
      GROUP_ENGINE,
      "the engine initializes from the installed package",
      describe(err),
    );
    return;
  }
  pass(
    GROUP_ENGINE,
    "the engine initializes from the installed package",
    `${playgroundExamples.length} examples`,
  );

  // The format list must say exactly what this engine converts: a format
  // marked reached converts, a format marked unreached does not.
  const reachProblems = [];
  for (const format of playgroundFormats) {
    let converts = true;
    try {
      engine.convert(`${format.id} probe`, format.id, format.id);
    } catch {
      converts = false;
    }
    if (converts !== Boolean(format.reached)) {
      reachProblems.push(
        `${format.id}: ${format.reached ? "marked reached but does not convert" : "marked unreached but converts"}`,
      );
    }
  }
  if (reachProblems.length) {
    fail(
      GROUP_ENGINE,
      "the format list matches what the engine converts",
      `${reachProblems.length} wrong`,
      reachProblems,
    );
  } else {
    const reached = playgroundFormats.filter((f) => f.reached);
    pass(
      GROUP_ENGINE,
      "the format list matches what the engine converts",
      `${reached.length} reached, ${playgroundFormats.length - reached.length} disabled`,
    );
  }

  // Every example is sealed, and every sealed vector is shown.
  const exampleIds = new Set(playgroundExamples.map((e) => e.id));
  const vectorIds = Object.keys(playgroundVectors);
  const unsealed = playgroundExamples
    .filter((e) => !playgroundVectors[e.id])
    .map((e) => e.id);
  const unshown = vectorIds.filter((id) => !exampleIds.has(id));
  if (unsealed.length || unshown.length) {
    fail(
      GROUP_ENGINE,
      "every example is sealed and every sealed vector is shown",
      [
        unsealed.length ? `unsealed: ${unsealed.join(", ")}` : null,
        unshown.length ? `sealed but not shown: ${unshown.join(", ")}` : null,
      ]
        .filter(Boolean)
        .join("; "),
    );
  } else {
    pass(
      GROUP_ENGINE,
      "every example is sealed and every sealed vector is shown",
      `${exampleIds.size} examples`,
    );
  }

  // The sealed bytes are self-consistent before they are used as the oracle.
  const integrityProblems = [];
  for (const id of vectorIds) {
    const vector = playgroundVectors[id];
    if (vector.hubJson && sha256(vector.hubJson) !== vector.hubSha256) {
      integrityProblems.push(`${id}: CoreModel text does not match hubSha256`);
    }
    if (sha256(vector.canonical) !== vector.canonicalSha256) {
      integrityProblems.push(
        `${id}: canonical text does not match canonicalSha256`,
      );
    }
    if (
      vector.conversion &&
      sha256(vector.conversion.text) !== vector.conversion.sha256
    ) {
      integrityProblems.push(
        `${id}: conversion text does not match conversion.sha256`,
      );
    }
    const example = playgroundExamples.find((e) => e.id === id);
    const expectedInput = vector.projectionOf
      ? vector.sourceSha256
      : vector.inputSha256;
    if (example && sha256(example.source) !== expectedInput) {
      integrityProblems.push(`${id}: example source does not match its sha256`);
    }
  }
  if (integrityProblems.length) {
    fail(
      GROUP_ENGINE,
      "the sealed vectors are self-consistent",
      `${integrityProblems.length} problems`,
      integrityProblems,
    );
  } else {
    pass(
      GROUP_ENGINE,
      "the sealed vectors are self-consistent",
      `${vectorIds.length} vectors`,
    );
  }

  // The engine reproduces each sealed vector through the page's own lanes:
  // text → CoreModel → text.
  for (const example of playgroundExamples) {
    const vector = playgroundVectors[example.id];
    const label = `${example.id}: ${example.format} → CoreModel → ${example.format}`;
    if (!vector) {
      fail(GROUP_ENGINE, label, "no sealed vector");
      continue;
    }
    const problems = [];
    let core;
    let canonical;
    try {
      core = toCore(engine, example.source, example.format);
    } catch (err) {
      fail(GROUP_ENGINE, label, `parse failed: ${describe(err)}`);
      continue;
    }
    if (vector.hubJson) {
      const drift = firstDifference(core, JSON.parse(vector.hubJson));
      if (drift) problems.push(`CoreModel drift at ${drift}`);
    } else if (vector.projectionOf) {
      // A projection is the canonical form of another vector shown as an
      // example in its own right; it carries no CoreModel of its own, so it
      // is pinned through the vector it projects instead.
      const base = playgroundVectors[vector.projectionOf];
      if (!base || !base.hubJson) {
        problems.push(`projects ${vector.projectionOf}, which has no sealed CoreModel`);
      } else if (base.canonical !== example.source) {
        problems.push(
          "source is not the canonical form of the vector it projects",
        );
      }
    } else {
      problems.push("no sealed CoreModel to compare");
    }
    try {
      canonical = fromCore(engine, core, example.format);
    } catch (err) {
      problems.push(`serialize failed: ${describe(err)}`);
    }
    if (canonical !== undefined) {
      if (canonical !== vector.canonical) {
        problems.push(
          `canonical output drift (engine sha256 ${sha256(canonical).slice(0, 12)}, sealed ${vector.canonicalSha256.slice(0, 12)})`,
        );
      }
      try {
        const again = fromCore(
          engine,
          toCore(engine, canonical, example.format),
          example.format,
        );
        if (again !== canonical) {
          problems.push("the sealed canonical form is not a fixed point");
        }
      } catch (err) {
        problems.push(`the canonical form does not re-parse: ${describe(err)}`);
      }
    }
    if (vector.conversion) {
      const target = vector.conversion.format;
      try {
        const converted = fromCore(engine, core, target);
        if (converted !== vector.conversion.text) {
          problems.push(
            `conversion drift ${example.format} → ${target} (engine sha256 ${sha256(converted).slice(0, 12)}, sealed ${vector.conversion.sha256.slice(0, 12)})`,
          );
        }
      } catch (err) {
        problems.push(
          `conversion failed ${example.format} → ${target}: ${describe(err)}`,
        );
      }
    }
    if (problems.length) {
      fail(GROUP_ENGINE, label, problems[0], problems.slice(1));
    } else {
      pass(
        GROUP_ENGINE,
        label,
        `CoreModel ${countModelNodes(core)} nodes, canonical sha256 ${vector.canonicalSha256.slice(0, 12)}${vector.conversion ? `, conversion to ${vector.conversion.format} sha256 ${vector.conversion.sha256.slice(0, 12)}` : ""}`,
      );
    }
  }
}

// ---------------------------------------------------------------------------
// Playground diff and fidelity: the two panels replay their sealed reports.
// ---------------------------------------------------------------------------

// A report's sealed bytes: the package's own canonical JSON form (sorted keys,
// compact), hashed — the same form the sealed vectors are compared in.
function reportDigest(canonical, report) {
  return sha256(canonical(JSON.stringify(report)));
}

async function checkPlaygroundReports() {
  const pkg = await loadEnginePackage();
  const engine = pkg ? await initEngine() : null;
  if (!engine) {
    skip(
      GROUP_REPORTS,
      "the diff and fidelity reports replay through the engine",
      "the engine did not load (reported under the example checks)",
    );
    return;
  }
  const canonical = pkg.conformanceCanonical;

  // Every diff example is sealed, and every sealed pair is shown.
  const pairIds = new Set(playgroundDiffExamples.map((e) => e.id));
  const sealedPairs = Object.keys(playgroundDiffVectors);
  const unsealedPairs = playgroundDiffExamples.filter(
    (e) => !playgroundDiffVectors[e.id],
  );
  const unshownPairs = sealedPairs.filter((id) => !pairIds.has(id));
  if (unsealedPairs.length || unshownPairs.length) {
    fail(
      GROUP_REPORTS,
      "every diff pair is sealed and every sealed pair is shown",
      [
        unsealedPairs.length
          ? `unsealed: ${unsealedPairs.map((e) => e.id).join(", ")}`
          : null,
        unshownPairs.length ? `sealed but not shown: ${unshownPairs.join(", ")}` : null,
      ]
        .filter(Boolean)
        .join("; "),
    );
  } else {
    pass(
      GROUP_REPORTS,
      "every diff pair is sealed and every sealed pair is shown",
      `${pairIds.size} pairs`,
    );
  }

  // The sealed inputs are the bytes the page shows.
  const integrity = [];
  for (const example of playgroundDiffExamples) {
    const vector = playgroundDiffVectors[example.id];
    if (!vector) continue;
    if (sha256(example.a.source) !== vector.aSha256) {
      integrity.push(`${example.id}: document A does not match aSha256`);
    }
    if (sha256(example.b.source) !== vector.bSha256) {
      integrity.push(`${example.id}: document B does not match bSha256`);
    }
    if (reportDigest(canonical, vector.changes) !== vector.reportSha256) {
      integrity.push(`${example.id}: the sealed change list does not match reportSha256`);
    }
  }
  if (integrity.length) {
    fail(
      GROUP_REPORTS,
      "the sealed diff vectors are self-consistent",
      `${integrity.length} problems`,
      integrity,
    );
  } else {
    pass(
      GROUP_REPORTS,
      "the sealed diff vectors are self-consistent",
      `${sealedPairs.length} vectors`,
    );
  }

  // The engine reproduces each sealed change list from the two documents.
  for (const example of playgroundDiffExamples) {
    const vector = playgroundDiffVectors[example.id];
    const label = `${example.id}: diffCore(parse(A), parse(B))`;
    if (!vector) {
      fail(GROUP_REPORTS, label, "no sealed report");
      continue;
    }
    const result = semanticDiff(engine, {
      aText: example.a.source,
      aFormat: example.a.format,
      bText: example.b.source,
      bFormat: example.b.format,
    });
    if (result.error) {
      fail(GROUP_REPORTS, label, `did not run: ${JSON.stringify(result.error)}`);
      continue;
    }
    const drift = firstDifference(result.changes, vector.changes);
    if (drift) {
      fail(GROUP_REPORTS, label, `report drift at ${drift}`);
      continue;
    }
    const kinds = new Set(result.changes.map((change) => change.kind));
    pass(
      GROUP_REPORTS,
      label,
      `${result.counts.total} changes (${[...kinds].sort().join(", ") || "none"}), report sha256 ${reportDigest(canonical, result.changes).slice(0, 12)}`,
    );
  }

  // A document against itself: no change at all.
  const selfPair = playgroundDiffExamples[0];
  const selfResult = semanticDiff(engine, {
    aText: selfPair.a.source,
    aFormat: selfPair.a.format,
    bText: selfPair.a.source,
    bFormat: selfPair.a.format,
  });
  if (selfResult.error) {
    fail(
      GROUP_REPORTS,
      "a document diffs to nothing against itself",
      `did not run: ${JSON.stringify(selfResult.error)}`,
    );
  } else if (selfResult.counts.total !== 0) {
    fail(
      GROUP_REPORTS,
      "a document diffs to nothing against itself",
      `${selfResult.counts.total} changes`,
      selfResult.changes.map((change) => `${change.kind} ${change.path}`),
    );
  } else {
    pass(GROUP_REPORTS, "a document diffs to nothing against itself", "0 changes");
  }

  // A side that does not parse is reported with the side it came from.
  const rejected = semanticDiff(engine, {
    aText: selfPair.a.source,
    aFormat: "latex",
    bText: selfPair.b.source,
    bFormat: selfPair.b.format,
  });
  if (rejected.error && rejected.error.side === "A") {
    pass(
      GROUP_REPORTS,
      "a side that cannot be parsed is named, never diffed around",
      rejected.error.message,
    );
  } else {
    fail(
      GROUP_REPORTS,
      "a side that cannot be parsed is named, never diffed around",
      JSON.stringify(rejected.error ?? rejected.counts),
    );
  }

  // --- fidelity -------------------------------------------------------------
  //
  // The page derives the report itself (parse → serialize → re-parse → diff);
  // every sealed conversion must replay to the same verdict and loss list.
  const sealedConversions = Object.values(playgroundFidelityVectors).reduce(
    (total, vector) => total + vector.conversions.length,
    0,
  );
  const unknownExamples = Object.keys(playgroundFidelityVectors).filter(
    (id) => !playgroundExamples.some((example) => example.id === id),
  );
  if (unknownExamples.length) {
    fail(
      GROUP_REPORTS,
      "every fidelity vector is sealed against an example the page shows",
      `no example: ${unknownExamples.join(", ")}`,
    );
  } else {
    pass(
      GROUP_REPORTS,
      "every fidelity vector is sealed against an example the page shows",
      `${sealedConversions} conversions`,
    );
  }

  const fidelityIntegrity = [];
  for (const [id, vector] of Object.entries(playgroundFidelityVectors)) {
    for (const conversion of vector.conversions) {
      if (reportDigest(canonical, conversion.report) !== conversion.reportSha256) {
        fidelityIntegrity.push(`${id} → ${conversion.to}: report does not match reportSha256`);
      }
      const { losses, lossless } = conversion.report;
      const lossy = losses.some(
        (loss) => loss.treatment === "dropped" || loss.treatment === "downgraded",
      );
      if (lossless !== !lossy) {
        fidelityIntegrity.push(
          `${id} → ${conversion.to}: lossless is ${lossless} with ${losses.map((l) => l.treatment).join(", ") || "no"} losses`,
        );
      }
      for (const loss of losses) {
        if (!TREATMENTS.includes(loss.treatment)) {
          fidelityIntegrity.push(
            `${id} → ${conversion.to}: ${loss.path} has the unknown treatment "${loss.treatment}"`,
          );
        }
      }
    }
  }
  if (fidelityIntegrity.length) {
    fail(
      GROUP_REPORTS,
      "the sealed fidelity vectors are self-consistent",
      `${fidelityIntegrity.length} problems`,
      fidelityIntegrity,
    );
  } else {
    pass(
      GROUP_REPORTS,
      "the sealed fidelity vectors are self-consistent",
      `${sealedConversions} reports`,
    );
  }

  for (const [id, vector] of Object.entries(playgroundFidelityVectors)) {
    const example = playgroundExamples.find((candidate) => candidate.id === id);
    if (!example) continue;
    for (const conversion of vector.conversions) {
      const label = `${id}: fidelity ${example.format} → ${conversion.to}`;
      const report = fidelityReport(engine, example.source, {
        from: example.format,
        to: conversion.to,
      });
      const drift = firstDifference(report, conversion.report);
      if (drift) {
        fail(GROUP_REPORTS, label, `report drift at ${drift}`);
        continue;
      }
      pass(
        GROUP_REPORTS,
        label,
        report.lossless
          ? "lossless"
          : `not lossless (${summaryText(report.summary)}), report sha256 ${reportDigest(canonical, report).slice(0, 12)}`,
      );
    }
  }
}

function walkAllFiles(dir, out) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      walkAllFiles(full, out);
    } else if (entry.isFile()) {
      out.push(full);
    }
  }
}

function checkPlaygroundWiring(root) {
  const page = findFsFile(root, "/playground/");
  const html = page ? readFileSync(page, "utf8") : "";
  if (!html) {
    fail(
      GROUP_WIRING,
      "the playground page mounts the engine island",
      "no non-empty dist/playground/index.html",
    );
    return;
  }
  if (!/<astro-island\b[^>]*component-url=/i.test(html)) {
    fail(
      GROUP_WIRING,
      "the playground page mounts the engine island",
      "no <astro-island component-url=…> in the built page",
    );
  } else {
    pass(
      GROUP_WIRING,
      "the playground page mounts the engine island",
      `${Math.round(html.length / 1024)} KB of markup`,
    );
  }

  const files = [];
  walkAllFiles(root, files);
  const scripts = files
    .filter((file) => file.endsWith(".js"))
    .map((file) => readFileSync(file, "utf8"));
  const binaries = files.filter((file) => file.endsWith(".wasm"));
  const served = binaries.filter((file) =>
    scripts.some((text) => text.includes(basename(file))),
  );
  if (binaries.length === 0) {
    fail(
      GROUP_WIRING,
      "the engine binary is emitted and referenced same-origin",
      "no .wasm under the built site",
    );
  } else if (served.length === 0) {
    fail(
      GROUP_WIRING,
      "the engine binary is emitted and referenced same-origin",
      `${binaries.map((file) => relativeToRoot(root, file)).join(", ")} referenced by no script`,
    );
  } else {
    pass(
      GROUP_WIRING,
      "the engine binary is emitted and referenced same-origin",
      relativeToRoot(root, served[0]),
    );
  }

  const bundle = scripts.join("\n");
  const missing = playgroundExamples
    .filter((example) => !bundle.includes(example.id))
    .map((example) => example.id);
  if (missing.length) {
    fail(
      GROUP_WIRING,
      "every example is in the client bundle",
      `missing: ${missing.join(", ")}`,
    );
  } else {
    pass(
      GROUP_WIRING,
      "every example is in the client bundle",
      `${playgroundExamples.length} examples`,
    );
  }

  const staticExamples = playgroundExamples.filter((example) =>
    html.includes(`value="${example.id}"`),
  );
  if (staticExamples.length !== playgroundExamples.length) {
    fail(
      GROUP_WIRING,
      "every example is offered in the rendered page",
      `missing: ${playgroundExamples.filter((e) => !staticExamples.includes(e)).map((e) => e.label).join(", ")}`,
    );
  } else {
    pass(
      GROUP_WIRING,
      "every example is offered in the rendered page",
      `${staticExamples.length} options`,
    );
  }

  // The diff mode and the fidelity toggle are on the page, and the diff
  // example pairs reach the client bundle with their formats.
  const missingPairs = playgroundDiffExamples
    .filter((example) => !bundle.includes(example.id))
    .map((example) => example.id);
  const modeControls =
    html.includes("Semantic diff") &&
    html.includes("What does this conversion lose?");
  if (!modeControls || missingPairs.length) {
    fail(
      GROUP_WIRING,
      "the diff mode and the fidelity toggle are wired into the page",
      [
        modeControls ? null : "the mode switch or the fidelity toggle is missing from the built page",
        missingPairs.length ? `diff pairs not in the bundle: ${missingPairs.join(", ")}` : null,
      ]
        .filter(Boolean)
        .join("; "),
    );
  } else {
    pass(
      GROUP_WIRING,
      "the diff mode and the fidelity toggle are wired into the page",
      `${playgroundDiffExamples.length} diff pairs in the bundle`,
    );
  }

  // The page names the engine version it ships with, and that version is the
  // installed package's — a stale number would misstate what runs.
  let installedVersion = "";
  try {
    const manifest = new URL("../node_modules/ceradoc/package.json", import.meta.url);
    installedVersion = JSON.parse(readFileSync(manifest, "utf8")).version;
  } catch {
    installedVersion = "";
  }
  if (!installedVersion) {
    fail(
      GROUP_WIRING,
      "the page states the installed engine version",
      "node_modules/ceradoc/package.json could not be read",
    );
  } else if (!html.includes(installedVersion)) {
    fail(
      GROUP_WIRING,
      "the page states the installed engine version",
      `v${installedVersion} is not on the page`,
    );
  } else {
    pass(
      GROUP_WIRING,
      "the page states the installed engine version",
      `v${installedVersion}`,
    );
  }
}

// ---------------------------------------------------------------------------
// Report and entry point.
// ---------------------------------------------------------------------------

function report() {
  const passed = results.filter((r) => r.status === "pass").length;
  const failed = results.filter((r) => r.status === "fail").length;
  const skipped = results.filter((r) => r.status === "skip").length;
  const summary = { passed, failed, skipped };

  if (opts.json) {
    console.log(
      JSON.stringify(
        {
          target: context.target,
          mode: context.mode,
          origin: context.origin,
          results,
          summary,
        },
        null,
        2,
      ),
    );
  } else {
    let currentGroup = null;
    for (const result of results) {
      if (result.group !== currentGroup) {
        console.log(`\n${result.group}`);
        currentGroup = result.group;
      }
      const detail = result.detail ? `  ${result.detail}` : "";
      console.log(
        `  ${result.status.toUpperCase().padEnd(4)}  ${result.label}${detail}`,
      );
      for (const line of result.details) {
        console.log(`        ${line}`);
      }
    }
    console.log(
      `\nSummary: ${passed} passed, ${failed} failed, ${skipped} skipped`,
    );
    console.log(
      failed === 0
        ? "Conformance check PASSED"
        : "Conformance check FAILED",
    );
  }

  process.exit(failed > 0 ? 1 : 0);
}

if (!opts.json) {
  console.log("Ribose property-site conformance check\n");
}

if (opts.url) {
  await checkRemote();
} else {
  checkFilesystem();
  checkPlaygroundWiring(resolve(siteDir));
}

// The sealed vectors are compared against the engine in both modes: the
// deployed page claims the engine this repository installs.
await checkPlaygroundEngine();
await checkPlaygroundReports();

report();
