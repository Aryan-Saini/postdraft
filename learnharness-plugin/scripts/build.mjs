// Build the plugin straight into dist/: the browser bundle (postdraft's renderer
// included), the backend that registers the teacher instructions, and the manifest.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const root = fileURLToPath(new URL("../", import.meta.url));
const output = path.join(root, "dist");
if (fs.existsSync(output) && fs.lstatSync(output).isSymbolicLink()) throw new Error("Refusing to build into a symlinked dist directory.");
if (fs.existsSync(path.join(output, "data"))) throw new Error("Refusing to build over dist/data; move it out first.");
fs.rmSync(output, { recursive: true, force: true });
fs.mkdirSync(output, { recursive: true });

const common = { absWorkingDir: root, bundle: true, target: "es2022", minify: true, legalComments: "eof", logLevel: "warning" };
await build({
  ...common, entryPoints: ["src/main.ts"], outfile: path.join(output, "main.js"), format: "esm", platform: "browser",
  // fonts.js reads font files only when a full page is assembled, which the plugin never does.
  plugins: [{ name: "no-node-fs", setup(b) {
    b.onResolve({ filter: /^node:fs$/ }, () => ({ path: "node:fs", namespace: "stub" }));
    b.onLoad({ filter: /.*/, namespace: "stub" }, () => ({ contents: "export function readFileSync() { throw new Error('No file access in the lesson window.'); }", loader: "js" }));
  } }],
});
await build({ ...common, entryPoints: ["src/backend.ts"], outfile: path.join(output, "backend.cjs"), format: "cjs", platform: "node", loader: { ".md": "text" } });
fs.copyFileSync(path.join(root, "manifest.json"), path.join(output, "manifest.json"));
fs.copyFileSync(path.join(root, "..", "LICENSE"), path.join(output, "LICENSE"));
console.log(`Built postdraft-diagrams into ${output} (main.js ${fs.statSync(path.join(output, "main.js")).size} bytes)`);
