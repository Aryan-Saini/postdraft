/**
 * One fenced block in, postdraft markup out.
 *
 * LearnHarness hands the plugin each fence's language, info-string tail and body.
 * This runs the same parse -> validate -> normalise -> render path `postdraft
 * render` does, on a one-block document, so a fence that renders in a doc renders
 * the same in a lesson and fails with the same messages.
 *
 * Pure: no DOM, no Node APIs at call time, so it runs in the app window and in
 * node tests alike.
 *
 * @module learnharness-plugin/render
 */

import { parseMarkdown } from "../../src/render/parse.js";
import { normalize, validateDoc } from "../../src/render/schema/index.js";
import { renderBlock } from "../../src/render/blocks.js";
import { CSS } from "../../src/render/shell.js";
import { DIAGRAM_FENCES } from "../../src/render/diagrams/names.js";

/** Fence languages the plugin draws. `chart` takes its kind in the info string. */
export const FENCES = /** @type {const} */ ([...DIAGRAM_FENCES, "flow", "sequence", "chart"]);

/** Largest fence body accepted, in characters. Postdraft's own budgets apply after. */
export const MAX_SOURCE = 64 * 1024;

/**
 * Render one fence.
 * @param {string} language  the fence language, one of FENCES
 * @param {string} meta      the rest of the info string (`lines` in ```chart lines)
 * @param {string} source    the fence body, JSON
 * @returns {{ ok: true, html: string } | { ok: false, errors: string[] }}
 */
export function renderFence(language, meta, source) {
  if (!FENCES.includes(/** @type {never} */ (language))) return { ok: false, errors: [`unknown fence ${language}`] };
  if (source.length > MAX_SOURCE) return { ok: false, errors: [`the body is ${source.length} characters; at most ${MAX_SOURCE} fit`] };
  if (/^\s*(```|~~~)/m.test(source)) return { ok: false, errors: ["the body may not contain a fence line"] };

  // A heading supplies the title postdraft requires of a document; it is not drawn.
  const md = `# Lesson figure\n\n\`\`\`${language}${meta.trim() ? ` ${meta.trim()}` : ""}\n${source}\n\`\`\`\n`;
  const parsed = parseMarkdown(md, { file: "lesson" });
  const errors = [...parsed.errors, ...validateDoc(parsed.doc, { file: "lesson" })];
  if (errors.length) return { ok: false, errors: errors.map((e) => e.message) };

  const doc = normalize(parsed.doc);
  const block = doc.blocks.find((b) => b.type !== "heading");
  if (!block) return { ok: false, errors: ["the fence produced nothing to draw"] };
  return { ok: true, html: renderBlock(block) };
}

/**
 * Postdraft's page stylesheet, re-scoped for a shadow root: `:root` variables move
 * to `:host`, and the page `body` rules move to the `.pd` wrapper the plugin draws
 * into. Everything else is the figure and chart styling, unchanged.
 */
export const SHADOW_CSS = CSS
  .replace(/:root\{/g, ":host{")
  .replace(/(^|\n)body\{/g, "$1.pd{")
  + `
:host{display:block;color-scheme:dark}
.pd{background:#0b0b0b;border-radius:8px;padding:14px 16px 10px;font-size:15px;max-width:100%;overflow:hidden}
.pd .fig{margin:0}
/* Diagrams without their own max-width (flow, sequence) would blow up to the full lesson width. */
.pd svg.diagram:not([style*="max-width"]){max-width:460px;display:block;margin:0 auto}
.pd-error{font:13px/1.5 var(--mono);color:#ec835a;white-space:pre-wrap;margin:0}
.pd-error b{color:#fff;font-weight:600}
.pd-wait{font:13px/1.5 var(--mono);color:var(--mark)}
`;
