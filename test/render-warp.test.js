import test from "node:test";
import assert from "node:assert/strict";

import { validate, normalize, render, layout } from "../src/render/diagrams/warp.js";

/** Diagnostics for one fence body, message text only. */
const errs = (data) => {
  const out = [];
  validate(out, { data, line: 1 }, "t.md");
  return out.map((e) => e.message);
};
const draw = (data) => render({ data: normalize(data) });
const count = (html, re) => (html.match(re) ?? []).length;

test("threads, blockSize and warpSize are bounded integers; paths are required", () => {
  assert.deepEqual(errs({}), [
    "/threads expected an integer from 1 to 4096, got nothing",
    "/paths expected at least one path { label, threads }, got nothing",
  ]);
  assert.deepEqual(errs({ threads: 64, blockSize: 0, warpSize: 3, paths: [{ label: "a", threads: [0] }] }), [
    "/blockSize expected an integer from 1 to 1024, got 0",
    "/warpSize expected an integer from 4 to 64, got 3",
  ]);
  assert.deepEqual(errs({ threads: 4096, warpSize: 32, paths: [{ label: "a", threads: [0] }] }),
    ["/threads draws 128 warps; at most 64 fit, so show a smaller launch"]);
});

test("a lane takes one path, and indices stay inside the launch", () => {
  assert.deepEqual(errs({ threads: 64, paths: [
    { label: "a", threads: [[0, 40]] },
    { label: "b", threads: [[40, 63], 64, [9, 2], "x"], size: 1 },
  ] }), [
    '/paths/1/size unknown key "size"; keys: label tone threads',
    "/paths/1/threads/0 thread 40 is already in /paths/0; a lane takes one path",
    "/paths/1/threads/1 thread 64 is past the launch; indices run 0 to 63",
    "/paths/1/threads/2 expected from <= to, got [9, 2]",
    '/paths/1/threads/3 expected a thread index or a [from, to] range, got "x"',
  ]);
});

test("normalize fills block, warp and idle defaults and turns indices into ranges", () => {
  assert.deepEqual(normalize({ threads: 40, paths: [{ label: "a", threads: [3, [5, 7]] }] }), {
    title: "", note: "", compact: false, threads: 40, blockSize: 40, warpSize: 32, idle: "idle (masked off)",
    paths: [{ label: "a", tone: "", ranges: [[3, 3], [5, 7]] }],
  });
});

test("warps never span blocks, so an uneven block ends in a partial warp", () => {
  const { rows } = layout(normalize({ threads: 96, blockSize: 48, paths: [{ label: "a", threads: [[0, 95]] }] }));
  assert.deepEqual(rows.map((r) => [r.block, r.warp, r.lanes.filter((t) => t >= 0).length]), [[0, 0, 32], [0, 1, 16], [1, 0, 32], [1, 1, 16]]);
  assert.equal(rows[1].lanes[16], -1);
  assert.equal(rows[2].lanes[0], 48);
});

test("only warps with lanes on both sides of a branch are diverged", () => {
  const cutoff = normalize({ threads: 128, blockSize: 64, paths: [{ label: "i < n", threads: [[0, 100]] }] });
  assert.deepEqual(layout(cutoff).rows.map((r) => r.diverged), [false, false, false, true]);
  assert.equal(layout(cutoff).rows[3].idle, 27);
  const parity = normalize({ threads: 32, paths: [
    { label: "even", threads: Array.from({ length: 16 }, (_, k) => 2 * k) },
    { label: "odd", threads: Array.from({ length: 16 }, (_, k) => 2 * k + 1) },
  ] });
  assert.deepEqual(layout(parity).rows[0].paths, [0, 1]);
});

test("render draws a cell per lane, tags each row and outlines diverged ones", () => {
  const html = draw({ threads: 128, blockSize: 64, paths: [{ label: "i < n", tone: "good", threads: [[0, 100]] }] });
  assert.equal(count(html, /<rect [^>]*width="14" height="14"/g), 128 + 2);
  assert.equal(count(html, />uniform</g), 3);
  assert.match(html, />diverged · 27 idle</);
  assert.equal(count(html, />block \d</g), 2);
  assert.match(html, />idle \(masked off\)</);
  assert.match(html, /<svg viewBox="[^"]+" width="100%"/);
  assert.doesNotMatch(html, /min-width/);
});
