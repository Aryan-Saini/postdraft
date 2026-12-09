import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

import { FENCES, SHADOW_CSS, renderFence } from "../src/render.js";

const instructions = fs.readFileSync(new URL("../src/instructions.md", import.meta.url), "utf8");
/** Every fenced example in the teacher instructions, with its info string. */
const examples = [...instructions.matchAll(/^```(\w+)( [\w-]+)?\n([\s\S]*?)\n```$/gm)]
  .map(([, language, meta = "", body]) => ({ language, meta: meta.trim(), body }));

test("every example the teacher is shown renders", () => {
  assert.ok(examples.length >= 17, `found ${examples.length} examples`);
  for (const { language, meta, body } of examples) {
    const r = renderFence(language, meta, body);
    assert.ok(r.ok, `${language} ${meta}: ${r.ok ? "" : r.errors.join("; ")}`);
    assert.match(r.html, /<figure|<svg|class="chart/);
  }
});

test("every registered fence has an example in the instructions", () => {
  const shown = new Set(examples.map((e) => e.language));
  for (const fence of FENCES) if (fence !== "er") assert.ok(shown.has(fence), `no example for ${fence}`);
});

test("bad bodies come back as postdraft's messages, not a throw", () => {
  const r = renderFence("warp", "", '{"threads":64,"paths":[{"label":"a","threads":[70]}],"size":1}');
  assert.equal(r.ok, false);
  assert.ok(r.errors.some((e) => e.includes('unknown key "size"')));
  assert.ok(r.errors.some((e) => e.includes("thread 70 is past the launch")));
  assert.equal(renderFence("warp", "", "{not json").ok, false);
  assert.equal(renderFence("mermaid", "", "graph TD").ok, false);
  assert.equal(renderFence("tree", "", '"A(B)"\n```\nx').ok, false);
});

test("the stylesheet is scoped to the shadow root", () => {
  assert.doesNotMatch(SHADOW_CSS, /:root\{/);
  assert.match(SHADOW_CSS, /:host\{/);
  assert.match(SHADOW_CSS, /\.pd\{/);
});
