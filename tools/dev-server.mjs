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
import { createReadStream, existsSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize, sep } from "node:path";
import { PREVIEW_DIR, ROOT, readVideos } from "./videos.mjs";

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
const job = { running: false, log: "", exitCode: null, startedAt: null };

function startJob(force) {
  if (job.running) return false;
  Object.assign(job, { running: true, log: "", exitCode: null, startedAt: Date.now() });
  const args = [join(ROOT, "tools", "make-previews.mjs")];
  if (force) args.push("--force");
  const child = spawn(process.execPath, args, { cwd: ROOT });
  const add = (d) => { job.log += d.toString(); process.stdout.write(d); };
  child.stdout.on("data", add);
  child.stderr.on("data", add);
  child.on("error", (e) => { add(`\n${e.message}\n`); job.running = false; job.exitCode = -1; });
  child.on("close", (code) => { job.running = false; job.exitCode = code; });
  return true;
}

function status() {
  const videos = readVideos().map((v) => ({
    ...v, hasPreview: existsSync(join(PREVIEW_DIR, `${v.id}.mp4`)),
  }));
  return {
    videos,
    missing: videos.filter((v) => !v.hasPreview).length,
    job: { running: job.running, exitCode: job.exitCode, log: job.log },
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

  // static files
  let file = normalize(join(ROOT, path));
  if (!file.startsWith(ROOT + sep) && file !== ROOT) { res.writeHead(403); return res.end(); }
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, "index.html");
  if (!existsSync(file)) { res.writeHead(404); return res.end("Not found"); }

  const type = TYPES[extname(file).toLowerCase()] || "application/octet-stream";
  if (file === join(ROOT, "index.html")) {
    const html = readFileSync(file, "utf8")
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
