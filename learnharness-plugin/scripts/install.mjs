// Copy dist/ into a LearnHarness plugins directory as postdraft-diagrams/dist,
// leaving the plugin's data/ alone. Usage: npm run install:local -- "<plugins dir>"
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const plugins = process.argv[2];
if (!plugins || !fs.statSync(plugins, { throwIfNoEntry: false })?.isDirectory()) throw new Error("Pass an existing plugins directory.");
const id = JSON.parse(fs.readFileSync(path.join(root, "manifest.json"), "utf8")).id;
const target = path.join(plugins, id, "dist");
const staged = `${target}.new`;
fs.rmSync(staged, { recursive: true, force: true });
fs.cpSync(path.join(root, "dist"), staged, { recursive: true });
fs.rmSync(target, { recursive: true, force: true });
fs.renameSync(staged, target);
console.log(`Installed ${id} into ${target}`);
