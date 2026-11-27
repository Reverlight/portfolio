/*
  Local-only "Previews" panel. tools/dev-server.mjs injects this into the page;
  the live site never loads it.
*/
(() => {
  const API = "/__previews";
  const css = `
  .dp { position: fixed; left: 16px; bottom: 16px; z-index: 9999; font: 500 14px/1.4 var(--sans, system-ui);
        color: #f4f4f5; }
  .dp-toggle { display: inline-flex; align-items: center; gap: 8px; padding: 9px 14px; border-radius: 999px;
        background: #1d1d20; border: 1px solid rgba(255,255,255,.16); color: inherit; font: inherit; cursor: pointer;
        box-shadow: 0 8px 24px rgba(0,0,0,.45); }
  .dp-dot { width: 8px; height: 8px; border-radius: 50%; background: #3ecf8e; }
  .dp-dot.warn { background: #f5a524; } .dp-dot.busy { background: #4a9ff5; animation: dp-pulse 1s infinite; }
  .dp-dot.err { background: #ff5f7e; }
  @keyframes dp-pulse { 50% { opacity: .35; } }
  .dp-box { position: absolute; left: 0; bottom: calc(100% + 10px); width: min(380px, calc(100vw - 32px));
        background: #161618; border: 1px solid rgba(255,255,255,.16); border-radius: 14px; padding: 16px;
        box-shadow: 0 16px 40px rgba(0,0,0,.55); }
  .dp-box[hidden] { display: none; }
  .dp-box h4 { margin: 0 0 2px; font-size: 15px; }
  .dp-sub { margin: 0 0 12px; color: #9a9aa1; font-size: 13px; }
  .dp-list { margin: 0 0 12px; padding: 0; list-style: none; max-height: 160px; overflow: auto;
        border: 1px solid rgba(255,255,255,.09); border-radius: 10px; }
  .dp-list li { display: flex; justify-content: space-between; gap: 10px; padding: 7px 10px; font-size: 13px; }
  .dp-list li + li { border-top: 1px solid rgba(255,255,255,.09); }
  .dp-list span { color: #9a9aa1; flex: none; }
  .dp-row { display: flex; gap: 8px; flex-wrap: wrap; }
  .dp-btn { padding: 8px 14px; border-radius: 999px; border: 1px solid rgba(255,255,255,.16); background: transparent;
        color: inherit; font: inherit; font-size: 13px; cursor: pointer; }
  .dp-btn.primary { background: #f4f4f5; color: #0c0c0d; border-color: #f4f4f5; }
  .dp-btn:disabled { opacity: .4; cursor: default; }
  .dp-log { margin: 12px 0 0; padding: 10px; max-height: 150px; overflow: auto; background: #0c0c0d;
        border-radius: 10px; font: 12px/1.5 ui-monospace, Consolas, monospace; color: #c9c9cf; white-space: pre-wrap; }
  .dp-log:empty { display: none; }
  .card .dp-missing { position: absolute; top: 8px; left: 8px; z-index: 2; padding: 3px 8px; border-radius: 999px;
        background: rgba(12,12,13,.85); border: 1px solid #f5a524; color: #f5a524; font: 600 11px/1.3 var(--sans, system-ui); }`;

  document.head.insertAdjacentHTML("beforeend", `<style>${css}</style>`);
  const root = document.createElement("div");
  root.className = "dp";
  root.innerHTML = `
    <div class="dp-box" hidden>
      <h4>Hover previews <small style="color:#6b6b72;font-weight:500">· local only</small></h4>
      <p class="dp-sub"></p>
      <ul class="dp-list" hidden></ul>
      <div class="dp-row">
        <button class="dp-btn primary" data-run="missing" type="button">Generate missing</button>
        <button class="dp-btn" data-run="all" type="button">Redo all</button>
        <button class="dp-btn" data-reload type="button" hidden>Reload page</button>
        <a class="dp-btn" href="/admin" target="_blank" rel="noopener" style="text-decoration:none">Open admin ↗</a>
      </div>
      <pre class="dp-log"></pre>
    </div>
    <button class="dp-toggle" type="button" aria-expanded="false"><i class="dp-dot"></i><b>Previews</b><span></span></button>`;
  document.body.appendChild(root);

  const $ = (s) => root.querySelector(s);
  const box = $(".dp-box"), toggle = $(".dp-toggle");
  let last = null, wasRunning = false, timer = null;

  toggle.addEventListener("click", () => {
    box.hidden = !box.hidden;
    toggle.setAttribute("aria-expanded", String(!box.hidden));
  });
  $("[data-reload]").addEventListener("click", () => location.reload());
  root.querySelectorAll("[data-run]").forEach((b) =>
    b.addEventListener("click", async () => {
      const all = b.dataset.run === "all";
      if (all && !confirm("Regenerate the preview for every video? This takes a few minutes.")) return;
      const r = await fetch(`${API}/run${all ? "?force=1" : ""}`, { method: "POST" });
      render(await r.json());
      poll();
    }));

  function markCards() {
    if (!last) return;
    const missing = new Set(last.videos.filter((v) => !v.hasPreview).map((v) => v.id));
    document.querySelectorAll(".card[data-id]").forEach((card) => {
      const poster = card.querySelector(".poster");
      let tag = poster.querySelector(".dp-missing");
      if (missing.has(card.dataset.id)) {
        if (!tag) poster.insertAdjacentHTML("beforeend", '<span class="dp-missing">No preview</span>');
      } else if (tag) tag.remove();
    });
  }
  new MutationObserver(markCards).observe(document.getElementById("groups"), { childList: true });

  function render(s) {
    last = s;
    const total = s.videos.length, ready = total - s.missing, running = s.job.running;
    const failed = !running && s.job.exitCode && s.job.exitCode !== 0;
    $(".dp-dot").className = `dp-dot ${running ? "busy" : failed ? "err" : s.missing ? "warn" : ""}`;
    toggle.querySelector("span").textContent = running ? "generating…" : `${ready}/${total}`;
    $(".dp-sub").textContent = running
      ? "Generating previews… you can keep browsing."
      : s.missing
        ? `${s.missing} of ${total} videos have no preview yet.`
        : `All ${total} videos have a preview.`;

    const list = $(".dp-list");
    const missing = s.videos.filter((v) => !v.hasPreview);
    list.hidden = !missing.length;
    list.innerHTML = missing
      .map((v) => `<li>${v.title.replace(/</g, "&lt;")}<span>${v.format === "short" ? "Short-form" : "Long-form"}</span></li>`)
      .join("");

    $('[data-run="missing"]').textContent = s.missing ? `Generate missing (${s.missing})` : "Generate missing";
    $('[data-run="missing"]').disabled = running || !s.missing;
    $('[data-run="all"]').disabled = running;

    const log = $(".dp-log");
    log.textContent = s.job.log.trim().split("\n").slice(-40).join("\n");
    log.scrollTop = log.scrollHeight;

    if (wasRunning && !running) {
      $("[data-reload]").hidden = false; // new previews only load after a reload
      if (failed || s.missing) box.hidden = false;
    }
    wasRunning = running;
    markCards();
  }

  async function refresh() {
    try { render(await (await fetch(`${API}/status`)).json()); } catch { /* server stopped */ }
  }
  function poll() {
    clearTimeout(timer);
    const tick = async () => {
      await refresh();
      if (last && last.job.running) timer = setTimeout(tick, 1000);
    };
    tick();
  }

  refresh().then(() => { if (last && last.job.running) poll(); });
  // check again when you come back to the tab (e.g. after adding a video to app.js)
  document.addEventListener("visibilitychange", () => { if (!document.hidden) refresh(); });
})();
