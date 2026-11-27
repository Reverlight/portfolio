#!/usr/bin/env node
/*
  Local preview server with a "Previews" admin panel.

    node tools/dev-server.mjs          -> http://localhost:8000

  Serves the site like GitHub Pages does, and injects tools/dev-panel.js into
  index.html. The panel shows which videos have no hover preview yet and has a
  button that runs make-previews.mjs. None of this exists on the live site:
  GitHub Pages serves index.html as is, without the panel.
*/
import { spawn } from "node:child_process";
import { createReadStream, existsSync, readFileSync, statSync, unlinkSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize, sep } from "node:path";
import { PREVIEW_DIR, ROOT, readData, readVideos, writeData } from "./videos.mjs";

const PORT = Number(process.env.PORT) || 8000;
const HOST = "127.0.0.1";

const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg", ".svg": "image/svg+xml", ".mp4": "video/mp4",
  ".ico": "image/x-icon", ".md": "text/plain; charset=utf-8",
};

/* ---------- the background job ---------- */
const job = { running: false, log: "", exitCode: null, startedAt: null, queued: false };

function startJob(force) {
  if (job.running) { if (!force) job.queued = true; return false; }
  Object.assign(job, { running: true, log: "", exitCode: null, startedAt: Date.now() });
  const args = [join(ROOT, "tools", "make-previews.mjs")];
  if (force) args.push("--force");
  const child = spawn(process.execPath, args, { cwd: ROOT });
  const add = (d) => { job.log += d.toString(); process.stdout.write(d); };
  child.stdout.on("data", add);
  child.stderr.on("data", add);
  child.on("error", (e) => { add(`\n${e.message}\n`); job.running = false; job.exitCode = -1; });
  child.on("close", (code) => {
    job.running = false;
    job.exitCode = code;
    // a video was added while this run was going: pick it up now
    if (job.queued) { job.queued = false; startJob(false); }
  });
  return true;
}

/* ---------- admin: edit videos.json ---------- */
const hasPreview = (id) => existsSync(join(PREVIEW_DIR, `${id}.mp4`));

function adminData() {
  const data = readData();
  return {
    categories: data.categories,
    videos: data.videos.map((v) => ({ ...v, hasPreview: hasPreview(v.id) })),
    job: { running: job.running || job.queued, exitCode: job.exitCode, log: job.log },
  };
}

// Accepts a bare id or any Google Drive link (/file/d/<id>/..., ?id=<id>, /open?id=<id>)
function driveId(input) {
  const s = String(input || "").trim();
  const m = s.match(/\/d\/([A-Za-z0-9_-]{10,})/) || s.match(/[?&]id=([A-Za-z0-9_-]{10,})/) || s.match(/^([A-Za-z0-9_-]{10,})$/);
  return m ? m[1] : null;
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (d) => { body += d; if (body.length > 1e5) req.destroy(); });
    req.on("end", () => { try { resolve(body ? JSON.parse(body) : {}); } catch { reject(new Error("bad json")); } });
    req.on("error", reject);
  });
}

async function adminApi(req, res, path) {
  const data = readData();
  const fail = (msg, code = 400) => json(res, code, { error: msg });
  const idMatch = path.match(/^\/__admin\/videos\/([A-Za-z0-9_-]+)(\/move)?$/);
  const find = (id) => data.videos.findIndex((v) => v.id === id);

  if (path === "/__admin/data" && req.method === "GET") return json(res, 200, adminData());

  if (path === "/__admin/videos" && req.method === "POST") {
    const b = await readBody(req);
    const id = driveId(b.link);
    const title = String(b.title || "").trim();
    if (!id) return fail("That doesn't look like a Google Drive link or file id.");
    if (!title) return fail("Give the video a title.");
    if (!["short", "long"].includes(b.format)) return fail("Pick Long-form or Short-form.");
    if (!data.categories[b.cat]) return fail("Pick a category.");
    if (find(id) !== -1) return fail("This video is already in the list.");
    const video = { format: b.format, cat: b.cat, id, title };
    // new videos go first in their format
    const first = data.videos.findIndex((v) => v.format === b.format);
    data.videos.splice(first === -1 ? data.videos.length : first, 0, video);
    writeData(data);
    startJob(false); // make its hover preview
    return json(res, 201, adminData());
  }

  if (idMatch) {
    const i = find(idMatch[1]);
    if (i === -1) return fail("Video not found.", 404);
    const v = data.videos[i];

    if (idMatch[2] && req.method === "POST") {
      // move up/down among videos of the same format
      const { dir } = await readBody(req);
      const same = data.videos.map((x, k) => [x, k]).filter(([x]) => x.format === v.format).map(([, k]) => k);
      const pos = same.indexOf(i);
      const j = same[pos + (dir < 0 ? -1 : 1)];
      if (j !== undefined) [data.videos[i], data.videos[j]] = [data.videos[j], data.videos[i]];
      writeData(data);
      return json(res, 200, adminData());
    }

    if (req.method === "PATCH") {
      const b = await readBody(req);
      if ("archived" in b) { if (b.archived) v.archived = true; else delete v.archived; }
      if ("title" in b) { const t = String(b.title).trim(); if (!t) return fail("Title can't be empty."); v.title = t; }
      if ("cat" in b) { if (!data.categories[b.cat]) return fail("Unknown category."); v.cat = b.cat; }
      if ("format" in b) { if (!["short", "long"].includes(b.format)) return fail("Unknown format."); v.format = b.format; }
      writeData(data);
      return json(res, 200, adminData());
    }

    if (req.method === "DELETE") {
      data.videos.splice(i, 1);
      writeData(data);
      const file = join(PREVIEW_DIR, `${v.id}.mp4`);
      if (existsSync(file)) unlinkSync(file);
      return json(res, 200, adminData());
    }
  }
  return fail("Not found.", 404);
}

function status() {
  const videos = readVideos().map((v) => ({
    ...v, hasPreview: existsSync(join(PREVIEW_DIR, `${v.id}.mp4`)),
  }));
  return {
    videos,
    missing: videos.filter((v) => !v.hasPreview).length,
    job: { running: job.running || job.queued, exitCode: job.exitCode, log: job.log },
  };
}

/* ---------- http ---------- */
const json = (res, code, body) => {
  res.writeHead(code, { "Content-Type": "application/json", "Cache-Control": "no-store" });
  res.end(JSON.stringify(body));
};

// Only accept admin calls made from this page, not from other websites.
function fromThisSite(req) {
  const origin = req.headers.origin;
  const host = req.headers.host || "";
  const okHost = /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host);
  return okHost && (!origin || origin === `http://${host}`);
}

createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const path = decodeURIComponent(url.pathname);

  if (path.startsWith("/__previews/")) {
    if (!fromThisSite(req)) return json(res, 403, { error: "forbidden" });
    if (path === "/__previews/status" && req.method === "GET") return json(res, 200, status());
    if (path === "/__previews/run" && req.method === "POST") {
      const started = startJob(url.searchParams.get("force") === "1");
      return json(res, started ? 202 : 409, status());
    }
    return json(res, 404, { error: "not found" });
  }

  if (path.startsWith("/__admin/")) {
    if (!fromThisSite(req)) return json(res, 403, { error: "forbidden" });
    return adminApi(req, res, path).catch((e) => json(res, 500, { error: e.message }));
  }

  // the admin page lives in tools/, so it is never part of the site's pages
  if (path === "/admin" || path === "/admin/") {
    res.writeHead(200, { "Content-Type": TYPES[".html"], "Cache-Control": "no-store" });
    return res.end(readFileSync(join(ROOT, "tools", "admin.html")));
  }

  // static files
  let file = normalize(join(ROOT, path));
  if (!file.startsWith(ROOT + sep) && file !== ROOT) { res.writeHead(403); return res.end(); }
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, "index.html");
  if (!existsSync(file)) { res.writeHead(404); return res.end("Not found"); }

  const type = TYPES[extname(file).toLowerCase()] || "application/octet-stream";
  if (file === join(ROOT, "index.html")) {
    const html = readFileSync(file, "utf8")
      .replace("</head>", "  <script>window.PORTFOLIO_DEV = true;</script>\n</head>")
      .replace("</body>", '  <script src="/tools/dev-panel.js"></script>\n</body>');
    res.writeHead(200, { "Content-Type": type, "Cache-Control": "no-store" });
    return res.end(html);
  }

  // range support so <video> can seek
  const size = statSync(file).size;
  const range = req.headers.range && /bytes=(\d*)-(\d*)/.exec(req.headers.range);
  if (range && (range[1] || range[2])) {
    const start = range[1] ? Number(range[1]) : size - Number(range[2]);
    const end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
    res.writeHead(206, {
      "Content-Type": type, "Content-Length": end - start + 1,
      "Content-Range": `bytes ${start}-${end}/${size}`, "Accept-Ranges": "bytes", "Cache-Control": "no-store",
    });
    return createReadStream(file, { start, end }).pipe(res);
  }
  res.writeHead(200, { "Content-Type": type, "Content-Length": size, "Accept-Ranges": "bytes", "Cache-Control": "no-store" });
  createReadStream(file).pipe(res);
}).listen(PORT, HOST, () => {
  console.log(`Portfolio running at http://localhost:${PORT} (with the local Previews panel)`);
});
