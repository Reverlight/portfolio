// Reads the video list from app.js (shared by make-previews.mjs and dev-server.mjs).
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
export const PREVIEW_DIR = join(ROOT, "assets", "previews");

export function readVideos() {
  const src = readFileSync(join(ROOT, "app.js"), "utf8");
  const longAt = src.indexOf("long: [");
  const re = /\{\s*cat:\s*"[^"]+",\s*id:\s*"([^"]+)",\s*title:\s*"([^"]*)"/g;
  const videos = [];
  for (const m of src.matchAll(re)) {
    videos.push({ id: m[1], title: m[2], format: m.index > longAt ? "long" : "short" });
  }
  return videos;
}
