/**
 * `warp` fence: GPU threads grouped into warps (and blocks), each lane coloured by
 * the branch path it takes, so divergence is visible at a glance.
 *
 * Body:
 *   { title?, note?, compact?, threads, blockSize?, warpSize?, idle?,
 *     paths: [{ label, tone?, threads: (index | [from, to])[] }] }
 *
 * `threads` is the total launched; `blockSize` (default: all of them) splits them
 * into blocks, and every block is cut into warps of `warpSize` (default 32), as the
 * hardware does, so a block that is not a multiple of the warp size ends in a
 * partial warp whose missing lanes are drawn dashed. Thread indices in `paths` are
 * global (`blockIdx.x * blockDim.x + threadIdx.x`); ranges are inclusive. A lane in
 * no path is idle: it is masked off while the others run.
 *
 * One warp is one row, always `warpSize` cells, scaled to the page width rather
 * than wrapped, so lane k sits in the same column in every row. Each row is tagged:
 * `uniform` when every lane takes the same path, otherwise `diverged`, with how
 * many paths run one after another or how many lanes sit idle.
 *
 * @module render/diagrams/warp
 */

import {
  Ctx, ptr, show, wantObject, wantNonEmptyArray, wantText, optionalString, optionalBoolean, optionalEnum,
  unknownKeys, tooMany,
} from "../schema/common.js";
import { mix, SERIES, TONE_INK } from "../charts.js";
import { DIAGRAM_TONES, INK, inkOf, nextId, text, svgOpen, figure, textW, n } from "./svg.js";

/**
 * @typedef {{ label: string, tone: string, ranges: [number, number][] }} Path
 * @typedef {{ title: string, note: string, compact: boolean, threads: number, blockSize: number,
 *   warpSize: number, idle: string, paths: Path[] }} WarpData
 */

const KEYS = ["title", "note", "compact", "threads", "blockSize", "warpSize", "idle", "paths"];
const PATH_KEYS = ["label", "tone", "threads"];
const MAX_THREADS = 4096, MAX_BLOCK = 1024, MAX_ROWS = 64, MAX_PATHS = 8, MAX_LABEL = 40;

/** An integer in [lo, hi], when present (or always, when `required`). */
function intIn(ctx, v, pointer, lo, hi, required = false) {
  if (v === undefined && !required) return true;
  if (Number.isInteger(v) && /** @type {number} */ (v) >= lo && /** @type {number} */ (v) <= hi) return true;
  ctx.at(pointer, `expected an integer from ${lo} to ${hi}, got ${v === undefined ? "nothing" : show(v)}`);
  return false;
}

/** Rows a launch draws: one per warp, warps never spanning two blocks. */
function rowCount(threads, blockSize, warpSize) {
  const full = Math.floor(threads / blockSize), rest = threads % blockSize;
  return full * Math.ceil(blockSize / warpSize) + (rest ? Math.ceil(rest / warpSize) : 0);
}

/** Validate a `warp` fence body. */
export function validate(errors, block, file) {
  const ctx = new Ctx(errors, file, block.line, "warp");
  if (!wantObject(ctx, block.data, "", "an object { threads, paths }")) return;
  const body = /** @type {Record<string, unknown>} */ (block.data);
  optionalString(ctx, body.title, "/title");
  optionalString(ctx, body.note, "/note");
  optionalBoolean(ctx, body.compact, "/compact");
  optionalString(ctx, body.idle, "/idle");
  unknownKeys(ctx, body, "", KEYS);

  const sized = [
    intIn(ctx, body.threads, "/threads", 1, MAX_THREADS, true),
    intIn(ctx, body.blockSize, "/blockSize", 1, MAX_BLOCK),
    intIn(ctx, body.warpSize, "/warpSize", 4, 64),
  ].every(Boolean);
  const threads = /** @type {number} */ (body.threads);
  if (sized) {
    const rows = rowCount(threads, /** @type {number} */ (body.blockSize ?? threads), /** @type {number} */ (body.warpSize ?? 32));
    if (rows > MAX_ROWS) ctx.at("/threads", `draws ${rows} warps; at most ${MAX_ROWS} fit, so show a smaller launch`);
  }

  const { paths } = body;
  if (tooMany(ctx, paths, "/paths", MAX_PATHS, "paths")) return;
  if (!wantNonEmptyArray(ctx, paths, "/paths", "at least one path { label, threads }")) return;
  /** @type {Map<number, number>} thread -> path index, to catch a lane in two paths */
  const owner = new Map();
  paths.forEach((p, i) => {
    const pp = ptr("", "paths", i);
    if (!wantObject(ctx, p, pp, "a path { label, tone, threads }")) return;
    unknownKeys(ctx, p, pp, PATH_KEYS);
    if (wantText(ctx, p.label, ptr(pp, "label")) && p.label.length > MAX_LABEL) {
      ctx.at(ptr(pp, "label"), `expected at most ${MAX_LABEL} characters, got ${p.label.length}`);
    }
    optionalEnum(ctx, p.tone, ptr(pp, "tone"), DIAGRAM_TONES);
    const tp = ptr(pp, "threads");
    if (!wantNonEmptyArray(ctx, p.threads, tp, "thread indices or [from, to] ranges")) return;
    p.threads.forEach((r, k) => {
      const rp = ptr(tp, k);
      const range = Array.isArray(r) ? r : [r, r];
      if (range.length !== 2 || !range.every((v) => Number.isInteger(v) && v >= 0)) {
        ctx.at(rp, `expected a thread index or a [from, to] range, got ${show(r)}`);
        return;
      }
      const [a, b] = range;
      if (a > b) { ctx.at(rp, `expected from <= to, got [${a}, ${b}]`); return; }
      if (sized && b >= threads) { ctx.at(rp, `thread ${b} is past the launch; indices run 0 to ${threads - 1}`); return; }
      if (!sized) return;
      for (let t = a; t <= b; t++) {
        const prev = owner.get(t);
        if (prev !== undefined && prev !== i) { ctx.at(rp, `thread ${t} is already in /paths/${prev}; a lane takes one path`); return; }
        owner.set(t, i);
      }
    });
  });
}

/**
 * Fill defaults on a validated body.
 * @returns {WarpData}
 */
export function normalize(data) {
  return {
    title: data.title ?? "",
    note: data.note ?? "",
    compact: data.compact ?? false,
    threads: data.threads,
    blockSize: data.blockSize ?? data.threads,
    warpSize: data.warpSize ?? 32,
    idle: data.idle ?? "idle (masked off)",
    paths: data.paths.map((p) => ({
      label: p.label,
      tone: p.tone ?? "",
      ranges: p.threads.map((r) => /** @type {[number, number]} */ (Array.isArray(r) ? [r[0], r[1]] : [r, r])),
    })),
  };
}

/**
 * The launch as rows: one per warp, each `warpSize` lanes holding the global
 * thread index (or -1 past the end of a partial warp), plus its tag.
 * @param {WarpData} d
 */
export function layout(d) {
  /** @type {Int8Array} path index per thread, -1 idle */
  const pathOf = new Int8Array(d.threads).fill(-1);
  d.paths.forEach((p, i) => { for (const [a, b] of p.ranges) for (let t = a; t <= b; t++) pathOf[t] = i; });

  /** @type {{ block: number, warp: number, lanes: number[], paths: number[], idle: number, diverged: boolean }[]} */
  const rows = [];
  for (let start = 0, block = 0; start < d.threads; start += d.blockSize, block++) {
    const end = Math.min(start + d.blockSize, d.threads);
    for (let w = start, warp = 0; w < end; w += d.warpSize, warp++) {
      const lanes = Array.from({ length: d.warpSize }, (_, k) => (w + k < end ? w + k : -1));
      const seen = new Set();
      let idle = 0;
      for (const t of lanes) {
        if (t < 0) continue;
        if (pathOf[t] < 0) idle++;
        else seen.add(pathOf[t]);
      }
      const paths = [...seen].sort((a, b) => a - b);
      rows.push({ block, warp, lanes, paths, idle, diverged: paths.length > 1 || (paths.length === 1 && idle > 0) });
    }
  }
  return { rows, pathOf };
}

const CELL = 14, GAP = 2, ROW_H = 22, HEAD_H = 24, LABEL_SIZE = 11.5, TAG_SIZE = 11;

/** Render a validated, normalized `warp` block. */
export function render(block) {
  const d = /** @type {WarpData} */ (block.data);
  const { rows, pathOf } = layout(d);
  const blocks = Math.ceil(d.threads / d.blockSize);
  const ink = d.paths.map((p, i) => inkOf(p.tone, SERIES[i % SERIES.length]));
  const hatch = nextId("hatch");

  const rangeOf = (r) => {
    const live = r.lanes.filter((t) => t >= 0);
    return `${live[0]}–${live[live.length - 1]}`;
  };
  const rowLabel = (r) => `warp ${r.warp} · ${rangeOf(r)}`;
  const tagOf = (r) => {
    if (!r.diverged) return "uniform";
    if (r.paths.length > 1) return `diverged · ${r.paths.length} paths in turn`;
    return `diverged · ${r.idle} idle`;
  };

  let labelW = 0, tagW = 0;
  for (const r of rows) {
    labelW = Math.max(labelW, textW(rowLabel(r), LABEL_SIZE, true));
    tagW = Math.max(tagW, textW(tagOf(r), TAG_SIZE));
  }
  const x0 = labelW + 12;
  const gridW = d.warpSize * (CELL + GAP) - GAP;
  const tagX = x0 + gridW + 12;
  const width = tagX + tagW + 4;

  let body = `<defs><pattern id="${hatch}" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">` +
    `<rect width="4" height="4" fill="${INK.fill}"/><line x1="0" y1="0" x2="0" y2="4" stroke="${INK.rule}" stroke-width="1.4"/></pattern></defs>`;
  let y = 0, lastBlock = -1;
  for (const r of rows) {
    if (blocks > 1 && r.block !== lastBlock) {
      y += lastBlock < 0 ? 0 : 8;
      body += text(0, y + 15, `block ${r.block}`, { anchor: "start", size: 12, weight: 600 });
      y += HEAD_H;
    }
    lastBlock = r.block;
    const cy = y + ROW_H / 2;
    body += text(0, cy + 4, rowLabel(r), { anchor: "start", mono: true, size: LABEL_SIZE });
    r.lanes.forEach((t, k) => {
      const x = x0 + k * (CELL + GAP), top = cy - CELL / 2;
      if (t < 0) {
        body += `<rect x="${n(x + 0.5)}" y="${n(top + 0.5)}" width="${CELL - 1}" height="${CELL - 1}" rx="2" fill="none" stroke="${INK.box}" stroke-dasharray="2 2"/>`;
      } else if (pathOf[t] < 0) {
        body += `<rect x="${n(x)}" y="${n(top)}" width="${CELL}" height="${CELL}" rx="2" fill="url(#${hatch})" stroke="${INK.box}"/>`;
      } else {
        body += `<rect x="${n(x)}" y="${n(top)}" width="${CELL}" height="${CELL}" rx="2" fill="${mix(ink[pathOf[t]], 0.85)}"/>`;
      }
    });
    if (r.diverged) {
      body += `<rect x="${n(x0 - 4)}" y="${n(cy - CELL / 2 - 3)}" width="${n(gridW + 8)}" height="${CELL + 6}" rx="4" fill="none" stroke="${TONE_INK.warn}" stroke-width="1.3"/>`;
    }
    body += text(tagX, cy + 4, tagOf(r), { anchor: "start", size: TAG_SIZE, color: r.diverged ? TONE_INK.warn : INK.bright });
    y += ROW_H;
  }

  // Legend: one swatch per path, then idle and missing lanes when the launch has any.
  y += 12;
  const items = d.paths.map((p, i) => ({ label: p.label, swatch: `fill="${mix(ink[i], 0.85)}"` }));
  if (rows.some((r) => r.idle > 0)) items.push({ label: d.idle, swatch: `fill="url(#${hatch})" stroke="${INK.box}"` });
  if (rows.some((r) => r.lanes.includes(-1))) items.push({ label: "no thread (partial warp)", swatch: `fill="none" stroke="${INK.box}" stroke-dasharray="2 2"` });
  let lx = 0;
  for (const it of items) {
    const w = CELL + 6 + textW(it.label, LABEL_SIZE) + 18;
    if (lx > 0 && lx + w > width) { lx = 0; y += 20; }
    body += `<rect x="${n(lx)}" y="${n(y)}" width="${CELL}" height="${CELL}" rx="2" ${it.swatch}/>`;
    body += text(lx + CELL + 6, y + 11, it.label, { anchor: "start", size: LABEL_SIZE });
    lx += w;
  }
  y += CELL;

  const label = d.title || `${d.threads} threads in warps of ${d.warpSize}, by branch path`;
  const box = { x: -8, y: -8, w: width + 16, h: y + 16 };
  return figure(svgOpen(box, { label, compact: d.compact }) + body + "</svg>", d.title, d.note);
}
