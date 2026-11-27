#!/usr/bin/env node
/*
  Makes a 3-second muted hover preview for every video listed in app.js.

  Usage (from the site folder):
    node tools/make-previews.mjs            # only videos without a preview yet
    node tools/make-previews.mjs --force    # redo all of them
    node tools/make-previews.mjs <drive-id> # redo just one

  Needs ffmpeg and ffprobe on PATH. Each Drive file must be shared as
  "Anyone with the link". ffmpeg reads only the part of the video it needs
  straight from Google Drive, so nothing is fully downloaded.

  Output: assets/previews/<drive-id>.mp4 (app.js plays it on hover).
*/
import { execFile } from "node:child_process";
import { existsSync, mkdirSync, statSync, unlinkSync } from "node:fs";
import { join } from "node:path";
import { promisify } from "node:util";
import { PREVIEW_DIR as OUT_DIR, readVideos } from "./videos.mjs";

const run = promisify(execFile);

const CLIP_SECONDS = 3;
// Where the clip starts if no override is set:
// Shorts open on the hook, so start near the beginning;
// long-form often has an intro, so start a bit in.
const DEFAULT_START = { short: 1, long: 20 };
// Pick a better moment for a specific video: { "<drive-id>": seconds }
const START_OVERRIDES = {};
const WIDTH = { short: 360, long: 480 };

const driveUrl = (id) =>
  `https://drive.usercontent.google.com/download?id=${id}&export=download&confirm=t`;

async function duration(url) {
  const { stdout } = await run("ffprobe", [
    "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", url,
  ]);
  return parseFloat(stdout) || 0;
}

async function makePreview(v) {
  const url = driveUrl(v.id);
  const out = join(OUT_DIR, `${v.id}.mp4`);
  const len = await duration(url);
  if (!len) throw new Error("could not read the video (is it shared as 'Anyone with the link'?)");
  let start = START_OVERRIDES[v.id] ?? DEFAULT_START[v.format];
  start = Math.max(0, Math.min(start, len - CLIP_SECONDS));
  await run("ffmpeg", [
    "-y", "-v", "error",
    "-ss", String(start), "-t", String(CLIP_SECONDS), "-i", url,
    "-vf", `scale=${WIDTH[v.format]}:-2,fps=24`,
    "-an", "-c:v", "libx264", "-crf", "28", "-preset", "veryfast",
    "-pix_fmt", "yuv420p", "-movflags", "+faststart",
    out,
  ], { maxBuffer: 1 << 24 });
  if (!existsSync(out) || statSync(out).size < 1000) {
    if (existsSync(out)) unlinkSync(out);
    throw new Error("ffmpeg produced an empty file");
  }
  return { start, kb: Math.round(statSync(out).size / 1024) };
}

const args = process.argv.slice(2);
const force = args.includes("--force");
const only = args.filter((a) => !a.startsWith("--"));

mkdirSync(OUT_DIR, { recursive: true });
let videos = readVideos();
if (only.length) videos = videos.filter((v) => only.includes(v.id));

let made = 0, skipped = 0;
const failed = [];
for (const [i, v] of videos.entries()) {
  const tag = `[${i + 1}/${videos.length}] ${v.title}`;
  if (!force && !only.length && existsSync(join(OUT_DIR, `${v.id}.mp4`))) {
    console.log(`${tag}: already has a preview, skipping`);
    skipped++;
    continue;
  }
  let lastErr;
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const r = await makePreview(v);
      console.log(`${tag}: done (from ${r.start}s, ${r.kb} KB)`);
      made++;
      lastErr = null;
      break;
    } catch (e) {
      lastErr = e;
    }
  }
  if (lastErr) {
    console.log(`${tag}: FAILED - ${String(lastErr.stderr || lastErr.message).trim().split("\n").pop()}`);
    failed.push(v);
  }
}

console.log(`\nMade ${made}, skipped ${skipped}, failed ${failed.length}.`);
if (failed.length) {
  console.log("Failed ids:", failed.map((v) => v.id).join(" "));
  process.exitCode = 1;
}
