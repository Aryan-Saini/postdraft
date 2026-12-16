/**
 * Sortable and filterable tables, from plain GFM tables.
 *
 * Nothing to author: a table with `SORT_MIN_ROWS` body rows sorts when a
 * header is clicked, and one with `FILTER_MIN_ROWS` also gets a filter bar
 * above it. The bar has a search box plus one control per column the render
 * can type:
 *
 * - numbers (`$2,200`, `13 min`, `45%`, `500-599`): a min and a max box
 * - few distinct values (`1 bed`, `Yes`): a pick list
 * - anything else: the search box covers it
 *
 * Sort keys are worked out here, not in the browser, so `$2,200` sorts as
 * 2200 and `Dec 20` sorts before `Jan 4` (a column that runs from late in
 * one year into the next without naming years is read that way). The bar
 * ships `hidden` and `TABLES_SCRIPT` reveals it, so with scripts blocked the
 * reader gets the plain table in its authored order.
 *
 * @module render/tables
 */

import { escapeHtml } from "./parse.js";
import { unescapeHtml } from "./math.js";

/** Body rows from which header clicks sort the table. */
export const SORT_MIN_ROWS = 4;
/** Body rows from which the table also gets a filter bar. */
export const FILTER_MIN_ROWS = 10;
/** A column with at most this many distinct values gets a pick list. */
const MAX_CHOICES = 8;

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
// "$2,200", "~13 min", "-4.5%", "500-599 sqft", "under 500": the first number is the key.
const NUMBER = /^(?:under|over|about|approx\.?|up to|from|[~≈<>≤≥])?\s*([-+−]?)[$€£]?\s*(\d[\d,]*(?:\.\d+)?|\.\d+)\s*(?:[-–]\s*[$€£]?\d[\d,]*(?:\.\d+)?)?\s*(?:%|[a-zA-Z]{1,6}\.?)?\s*$/i;
const MONTH_DAY = /^([a-z]{3})[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(\d{4}))?\b/i;
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})\b/;

/** Visible text of a cell's HTML. */
const textOf = (html) => unescapeHtml(html.replace(/<[^>]*>/g, "")).replace(/\s+/g, " ").trim();

/** @param {string} s @returns {number | null} */
function numberKey(s) {
  const m = NUMBER.exec(s);
  if (!m) return null;
  const n = Number(m[2].replace(/,/g, ""));
  return m[1] && m[1] !== "+" ? -n : n;
}

/** @param {string} s @returns {{ y: number | null, m: number, d: number } | null} */
function dateParts(s) {
  const iso = ISO_DATE.exec(s);
  if (iso) return { y: +iso[1], m: +iso[2] - 1, d: +iso[3] };
  const md = MONTH_DAY.exec(s);
  const m = md ? MONTHS.indexOf(md[1].toLowerCase()) : -1;
  if (!md || m < 0) return null;
  return { y: md[3] ? +md[3] : null, m, d: +md[2] };
}

/**
 * Type one column from its cell texts. Numeric or date when at least 80% of
 * the non-empty cells read as one; the others then sort last and fail a
 * min/max filter.
 *
 * @param {string[]} texts
 * @returns {{ kind: "number" | "date" | "text", keys: (number | null)[], choices: string[] }}
 */
function typeColumn(texts) {
  const filled = texts.filter((t) => t && t !== "-" && t !== "—");
  const enough = (n) => filled.length > 0 && n >= filled.length * 0.8;
  const distinct = [...new Set(filled)];
  const choices = distinct.length >= 2 && distinct.length <= MAX_CHOICES && distinct.length < texts.length
    ? distinct.sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
    : [];

  const dates = texts.map(dateParts);
  if (enough(dates.filter(Boolean).length)) {
    // Month-day cells with no year: a column holding both Oct-Dec and Jan-Mar runs across New Year.
    const months = dates.filter((d) => d && d.y === null).map((d) => /** @type {any} */ (d).m);
    const wraps = months.some((m) => m >= 9) && months.some((m) => m <= 2);
    // Year-less cells take the latest year the column names (or a placeholder), less one when they wrap.
    const named = dates.filter((d) => d && d.y !== null).map((d) => /** @type {any} */ (d).y);
    const base = named.length ? Math.max(...named) : 2000;
    const keys = dates.map((d) => d && ((d.y ?? base - (wraps && d.m >= 9 ? 1 : 0)) * 10000 + d.m * 100 + d.d));
    return { kind: "date", keys, choices };
  }
  const nums = texts.map(numberKey);
  if (enough(nums.filter((n) => n !== null).length)) return { kind: "number", keys: nums, choices: [] };
  return { kind: "text", keys: texts.map(() => null), choices };
}

/**
 * Make one rendered table sortable, and filterable when it is long enough.
 *
 * @param {string} inner the HTML between `<table>` and `</table>`
 * @returns {{ inner: string, bar: string } | null} null when the table is too short to bother
 */
export function enhanceTable(inner) {
  const head = /<thead>([\s\S]*?)<\/thead>/.exec(inner)?.[1];
  const body = /<tbody>([\s\S]*?)<\/tbody>/.exec(inner)?.[1];
  if (!head || !body) return null;
  const rowHtml = body.match(/<tr\b[^>]*>[\s\S]*?<\/tr>/g) ?? [];
  if (rowHtml.length < SORT_MIN_ROWS) return null;

  const labels = (head.match(/<th\b[^>]*>[\s\S]*?<\/th>/g) ?? []).map(textOf);
  const cells = rowHtml.map((r) => r.match(/<td\b[^>]*>[\s\S]*?<\/td>/g) ?? []);
  const cols = labels.map((_, c) => typeColumn(cells.map((row) => textOf(row[c] ?? ""))));

  // Sort keys ride on the cells as data-k; text columns sort by their text in the browser.
  const keyed = rowHtml.map((r, i) => {
    let c = 0;
    return r.replace(/<td\b([^>]*)>/g, (tag, attrs) => {
      const key = cols[c++]?.keys[i];
      return key === null || key === undefined ? tag : `<td${attrs} data-k="${key}">`;
    });
  });
  const newInner = inner.replace(body, () => `\n${keyed.join("\n")}\n`);
  if (rowHtml.length < FILTER_MIN_ROWS) return { inner: newInner, bar: "" };

  const controls = cols.map((col, c) => {
    const label = escapeHtml(labels[c] || `Column ${c + 1}`);
    if (col.kind === "number") {
      const vals = col.keys.filter((k) => k !== null);
      const lo = Math.min(...vals), hi = Math.max(...vals);
      if (lo === hi) return "";
      const box = (op, ph, aria) => `<input type="number" inputmode="decimal" data-col="${c}" data-op="${op}" ` +
        `placeholder="${ph}" aria-label="${label} ${aria}">`;
      return `<label class="tf">${label} ${box("min", lo, "at least")}<span class="tf-dash">to</span>${box("max", hi, "at most")}</label>`;
    }
    if (col.choices.length) {
      const opts = col.choices.map((v) => `<option value="${escapeHtml(v)}">${escapeHtml(v)}</option>`).join("");
      return `<label class="tf">${label} <select data-col="${c}" data-op="eq"><option value="">Any</option>${opts}</select></label>`;
    }
    return "";
  }).filter(Boolean);
  const bar = `<div class="tbl-filter" hidden>` +
    `<input type="search" class="tf-q" placeholder="Search" aria-label="Search the table">${controls.join("")}` +
    `<span class="tf-count" aria-live="polite"></span><button type="button" class="tf-reset">Reset</button></div>`;
  return { inner: newInner, bar };
}

/**
 * Table behaviour, one pass over every `table.sortable`. A header click (or
 * Enter/Space on a focused header) sorts ascending, then descending, then back
 * to the authored order. Cells with a `data-k` sort by it as a number; others
 * by text, numbers inside text compared as numbers. Empty keys sort last
 * either way. The filter bar's controls AND together.
 */
export const TABLES_SCRIPT = `(() => {
  for (const table of document.querySelectorAll("table.sortable")) {
    const tbody = table.tBodies[0];
    const rows = [...tbody.rows];
    const heads = [...table.tHead.rows[0].cells];
    const key = (row, c) => { const td = row.cells[c]; if (!td) return null; const k = td.dataset.k;
      if (k !== undefined) return Number(k); const t = td.textContent.trim(); return t === "" ? null : t; };
    let col = -1, dir = 0;
    const sort = () => {
      const order = dir === 0 ? rows : [...rows].sort((a, b) => {
        const x = key(a, col), y = key(b, col);
        if (x === null || y === null) return x === y ? 0 : x === null ? 1 : -1;
        const d = typeof x === "number" && typeof y === "number" ? x - y
          : String(x).localeCompare(String(y), undefined, { numeric: true, sensitivity: "base" });
        return d * dir;
      });
      for (const r of order) tbody.appendChild(r);
      heads.forEach((h, c) => h.setAttribute("aria-sort", c !== col || dir === 0 ? "none" : dir > 0 ? "ascending" : "descending"));
    };
    heads.forEach((h, c) => {
      h.tabIndex = 0;
      h.setAttribute("aria-sort", "none");
      const go = () => { if (col !== c) { col = c; dir = 1; } else dir = dir === 1 ? -1 : dir === -1 ? 0 : 1; sort(); };
      h.addEventListener("click", go);
      h.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } });
    });
    const bar = table.closest(".tbl-sf")?.querySelector(".tbl-filter");
    if (!bar) continue;
    bar.hidden = false;
    const q = bar.querySelector(".tf-q"), count = bar.querySelector(".tf-count");
    const ctrls = [...bar.querySelectorAll("[data-col]")];
    const apply = () => {
      const needle = q.value.trim().toLowerCase();
      let shown = 0;
      for (const r of rows) {
        const ok = (!needle || r.textContent.toLowerCase().includes(needle)) && ctrls.every((el) => {
          if (el.value === "") return true;
          const td = r.cells[Number(el.dataset.col)];
          if (el.dataset.op === "eq") return !!td && td.textContent.trim() === el.value;
          const k = td && td.dataset.k !== undefined ? Number(td.dataset.k) : NaN;
          if (Number.isNaN(k)) return false;
          return el.dataset.op === "min" ? k >= Number(el.value) : k <= Number(el.value);
        });
        r.hidden = !ok;
        if (ok) shown++;
      }
      count.textContent = shown === rows.length ? rows.length + " rows" : shown + " of " + rows.length;
    };
    bar.addEventListener("input", apply);
    bar.addEventListener("change", apply);
    bar.querySelector(".tf-reset").addEventListener("click", () => { q.value = ""; for (const el of ctrls) el.value = ""; apply(); });
    apply();
  }
})();`;
