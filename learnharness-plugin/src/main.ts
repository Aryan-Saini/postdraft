import type { PluginCodeBlockProps, PluginFrontendContext } from "learnharness-plugin-api";
import { FENCES, SHADOW_CSS, renderFence } from "./render.js";

/**
 * Draw one fence into its own shadow root, so postdraft's stylesheet and the
 * lesson's never touch. A fence still streaming in shows a one-line placeholder;
 * a fence that fails validation shows postdraft's messages, which name the key at
 * fault, so the learner (or the teacher, when told) can fix it.
 */
function mount(container: HTMLElement, block: PluginCodeBlockProps): () => void {
  const host = document.createElement("div");
  const root = host.attachShadow({ mode: "open" });
  const style = document.createElement("style");
  style.textContent = SHADOW_CSS;
  const body = document.createElement("div");
  body.className = "pd";
  root.append(style, body);

  if (block.incomplete) {
    body.innerHTML = `<div class="pd-wait">Drawing ${block.language}…</div>`;
  } else {
    const result = renderFence(block.language, block.meta, block.source);
    if (result.ok) {
      // Postdraft escapes every authored string; the markup holds no scripts.
      body.innerHTML = result.html;
    } else {
      const pre = document.createElement("pre");
      pre.className = "pd-error";
      const head = document.createElement("b");
      head.textContent = `This ${block.language} diagram has ${result.errors.length === 1 ? "an error" : `${result.errors.length} errors`}:\n`;
      pre.append(head, result.errors.map((e) => `• ${e}`).join("\n"));
      body.append(pre);
    }
  }
  container.append(host);
  return () => host.remove();
}

export function activate(ctx: PluginFrontendContext): () => void {
  const unregister = FENCES.map((language) => ctx.registerCodeBlock({ language, mount }));
  return () => unregister.forEach((off) => off());
}
