import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { validateOutput } from "newsmlg2";

const POSTS_DIR = "src/pages/blog";
const OUT_DIR = "dist/news-data";
const BASE_URL = "https://www.ceradoc.org";
const DATED_POST_RE = /^(\d{4}-\d{2}-\d{2})-(.+)\.(md|adoc)$/;

function walkFiles(dir) {
  const results = [];
  for (const entry of readdirSync(dir).sort()) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      results.push(...walkFiles(full));
    } else {
      results.push(full);
    }
  }
  return results;
}

function getDatedPosts() {
  return readdirSync(POSTS_DIR)
    .filter((name) => DATED_POST_RE.test(name))
    .sort()
    .map((name) => {
      const [, date, slug] = name.match(DATED_POST_RE);
      return { name, id: `${date}-${slug}` };
    });
}

describe("NewsML-G2 spoke emission", () => {
  it("builds the site and emits a valid, deterministic NewsML-G2 feed", () => {
    execFileSync("npm", ["run", "build"], { stdio: "inherit" });

    // 1. validateOutput returns []
    assert.deepStrictEqual(validateOutput(OUT_DIR), []);

    // 2. One article package per dated post, and one NewsItem per post in newsml.xml
    const posts = getDatedPosts();
    assert.ok(posts.length >= 1, "expected at least one dated post in src/pages/blog");

    const articlesDir = join(OUT_DIR, "articles");
    const emittedPackages = readdirSync(articlesDir).sort();
    assert.deepStrictEqual(
      emittedPackages,
      posts.map((p) => p.id),
    );

    for (const post of posts) {
      assert.ok(existsSync(join(articlesDir, post.id, "newsml.xml")));
      assert.ok(existsSync(join(articlesDir, post.id, "body.md")));
    }

    const feedXml = readFileSync(join(OUT_DIR, "newsml.xml"), "utf8");
    const newsItems = feedXml.match(/<newsItem\b/g) ?? [];
    assert.strictEqual(newsItems.length, posts.length);

    // 3. Every canonical equals https://www.ceradoc.org/blog/<date>-<slug>/
    //    (the page's final URL, trailing slash included) and the matching
    //    page dist/blog/<date>-<slug>/index.html exists
    const canonicals = [...feedXml.matchAll(/<link\s+rel="irel:canonical"\s+href="([^"]+)"/g)].map(
      (m) => m[1],
    );
    const expectedCanonicals = posts.map((p) => `${BASE_URL}/blog/${p.id}/`);
    assert.deepStrictEqual(canonicals.slice().sort(), expectedCanonicals.slice().sort());

    for (const post of posts) {
      assert.ok(
        existsSync(join("dist", "blog", post.id, "index.html")),
        `missing built page dist/blog/${post.id}/index.html`,
      );
    }

    // 4. Re-emitting produces byte-identical output (determinism)
    const beforeFiles = walkFiles(OUT_DIR);
    const beforeBytes = new Map(beforeFiles.map((f) => [f, readFileSync(f)]));

    execFileSync("node", ["scripts/emit-newsml.mjs"], { stdio: "inherit" });

    const afterFiles = walkFiles(OUT_DIR);
    assert.deepStrictEqual(afterFiles, beforeFiles);
    for (const f of afterFiles) {
      assert.strictEqual(
        Buffer.compare(beforeBytes.get(f), readFileSync(f)),
        0,
        `non-deterministic output in ${f}`,
      );
    }
  });

  it("excludes internal network-membership posts and serves real product launch content", () => {
    const feedXml = readFileSync(join(OUT_DIR, "newsml.xml"), "utf8");
    const blogIndexHtml = readFileSync(join("dist", "blog", "index.html"), "utf8");

    // a. Internal network-membership post is gone from site and feed
    assert.ok(!existsSync(join(POSTS_DIR, "2026-12-09-newsmlg2-spoke-feed.md")));
    assert.ok(!existsSync(join("dist", "blog", "2026-12-09-newsmlg2-spoke-feed")));
    assert.ok(!existsSync(join(OUT_DIR, "articles", "2026-12-09-newsmlg2-spoke-feed")));
    assert.doesNotMatch(feedXml, /newsmlg2-spoke-feed/);
    assert.doesNotMatch(blogIndexHtml, /newsmlg2-spoke-feed/);

    // b. The feed carries the product launch post among its headlines
    const headlines = [...feedXml.matchAll(/<headline>([^<]+)<\/headline>/g)].map((m) => m[1]);
    assert.ok(headlines.length >= 1, "expected at least one headline in newsml.xml");
    assert.ok(
      headlines.some((headline) =>
        /Ceradoc: a canonical CoreModel for AsciiDoc and Markdown/.test(headline),
      ),
      "expected the product launch post among the feed headlines",
    );

    // c. /blog listing shows real product launch content
    assert.doesNotMatch(blogIndexHtml, /No posts yet/);
    assert.match(blogIndexHtml, /Ceradoc: a canonical CoreModel for AsciiDoc and Markdown/);
    assert.match(blogIndexHtml, /\/blog\/2026-12-09-introducing-ceradoc\//);
  });
});
