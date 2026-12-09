import type { PluginBackendContext } from "learnharness-plugin-api";
import INSTRUCTIONS from "./instructions.md";

/** Teach every agent that writes lesson content which fences draw and how. */
export function activate(ctx: PluginBackendContext): () => void {
  return ctx.registerInstructions({ agents: ["prober", "teacher", "practice"], text: INSTRUCTIONS });
}
