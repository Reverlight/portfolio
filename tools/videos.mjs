// Reads and writes videos.json (shared by make-previews.mjs and dev-server.mjs).
import { readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
export const PREVIEW_DIR = join(ROOT, "assets", "previews");
export const DATA_FILE = join(ROOT, "videos.json");

export function readData() {
  return JSON.parse(readFileSync(DATA_FILE, "utf8"));
}

// One video per line, so git diffs stay readable.
const inline = (o) =>
  `{ ${Object.entries(o).map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(", ")} }`;

export function writeData(data) {
  const cats = Object.entries(data.categories)
    .map(([k, c]) => `    ${JSON.stringify(k)}: ${inline(c)}`)
    .join(",\n");
  const vids = data.videos.map((v) => `    ${inline(v)}`).join(",\n");
  const text = `{\n  "categories": {\n${cats}\n  },\n  "videos": [\n${vids}\n  ]\n}\n`;
  JSON.parse(text); // never write a broken file
  const tmp = DATA_FILE + ".tmp";
  writeFileSync(tmp, text);
  renameSync(tmp, DATA_FILE);
}

// All videos, archived included (so previews are ready if you unarchive one).
export function readVideos() {
  return readData().videos;
}
