import test from "node:test";
import assert from "node:assert/strict";

import { render } from "../src/render/index.js";
import { enhanceTable } from "../src/render/tables.js";
import { validateHtml } from "../src/html-policy.js";

const rows = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join("\n");
const TYPES = ["1 bed", "1 bed + den", "2 bed"];
const MOVE = ["Dec 20", "Jan 1", "Jan 4", "Nov 15"];
const LONG = [
  "# Units", "",
  "| Price | Walk | Type | Move in | Unit |",
  "| ---: | ---: | --- | --- | --- |",
  rows(12, (i) => `| $${(2000 + i * 50).toLocaleString("en-US")} | ${20 - i} min | ${TYPES[i % 3]} | ${MOVE[i % 4]} | [Unit ${i}](https://e.test/${i}) |`),
  "",
].join("\n");

test("a long table sorts and filters, and still passes the upload policy", () => {
  const { html, errors } = render(LONG, { file: "t.md" });
  assert.deepEqual(errors, []);
  assert.match(html, /<div class="tbl-sf"><div class="tbl-filter" hidden>/);
  assert.match(html, /<table class="full sortable">/);
  // numbers key on their value, not their text
  assert.match(html, /<td class="num" data-k="2550">\$2,550<\/td>/);
  // min and max boxes for numeric columns, a pick list for the few-valued one, none for links or dates
  assert.match(html, /data-col="0" data-op="min" placeholder="2000"/);
  assert.match(html, /data-col="1" data-op="max" placeholder="20"/);
  assert.match(html, /<select data-col="2" data-op="eq"><option value="">Any<\/option><option value="1 bed">1 bed<\/option>/);
  assert.doesNotMatch(html, /data-col="4"/);
  assert.ok(html.includes('table.closest(".tbl-sf")'), "the tables script ships");
  assert.deepEqual(validateHtml(html).errors ?? [], []);
});

test("year-less dates that run into January sort after December", () => {
  const out = enhanceTable(
    "<thead><tr><th>Move in</th></tr></thead><tbody>" +
    ["Jan 4", "Dec 20", "Nov 15", "Jan 1"].map((d) => `<tr><td>${d}</td></tr>`).join("") + "</tbody>");
  assert.ok(out);
  const keys = [...out.inner.matchAll(/data-k="(\d+)">([^<]+)/g)].map((m) => [m[2], Number(m[1])]);
  const order = [...keys].sort((a, b) => a[1] - b[1]).map((k) => k[0]);
  assert.deepEqual(order, ["Nov 15", "Dec 20", "Jan 1", "Jan 4"]);
});

test("a short table sorts without a filter bar, and a tiny one stays plain and script-free", () => {
  const mid = render(["# T", "", "| A | B |", "| --- | --- |", rows(5, (i) => `| r${i} | ${i} |`), ""].join("\n"), { file: "m.md" }).html;
  assert.match(mid, /<table class="sortable">/);
  assert.doesNotMatch(mid, /tbl-filter" hidden/);

  const tiny = render(["# T", "", "| A | B |", "| --- | --- |", "| x | 1 |", "| y | 2 |", ""].join("\n"), { file: "s.md" }).html;
  assert.match(tiny, /<div class="tbl-wrap"><table>/);
  assert.doesNotMatch(tiny, /<script>/);
});

test("cell text with $ patterns survives the rewrite", () => {
  const out = enhanceTable("<thead><tr><th>A</th></tr></thead><tbody>" +
    rows(4, (i) => `<tr><td>$&amp; $' ${i}</td></tr>`) + "</tbody>");
  assert.ok(out);
  assert.equal((out.inner.match(/\$&amp; \$'/g) ?? []).length, 4);
});
