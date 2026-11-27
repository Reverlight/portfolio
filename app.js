/* ============================================================
   Content lives in videos.json. Edit it with the local admin:
     node tools/dev-server.mjs  ->  http://localhost:8000/admin
   ============================================================ */
let CATEGORIES = {};
let VIDEOS = { long: [], short: [], archived: [] };
// true only when served by tools/dev-server.mjs (shows archived videos)
const DEV = window.PORTFOLIO_DEV === true;

async function loadVideos() {
  const data = await (await fetch("videos.json", { cache: "no-cache" })).json();
  CATEGORIES = data.categories;
  const live = data.videos.filter((v) => !v.archived);
  VIDEOS = {
    long: live.filter((v) => v.format === "long"),
    short: live.filter((v) => v.format === "short"),
    archived: DEV ? data.videos.filter((v) => v.archived) : [],
  };
}

/* ============================================================ */
const $ = (s, r = document) => r.querySelector(s);
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const state = { format: "long" };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const catOf = (v) => CATEGORIES[v.cat] || { name: v.cat, color: "var(--dim)" };

const thumb = (id) => `https://drive.google.com/thumbnail?id=${id}&sz=w800`;
const preview = (id) => `https://drive.google.com/file/d/${id}/preview`;
const view = (id) => `https://drive.google.com/file/d/${id}/view`;

/* ---------- work: grouped by format ---------- */
const GROUPS = [
  { format: "long",  title: "Long-form",  blurb: "Horizontal edits for YouTube channels" },
  { format: "short", title: "Short-form", blurb: "Vertical edits for YouTube Shorts (also used on Reels and TikTok)" },
];
if (DEV) GROUPS.push({ format: "archived", title: "Archived", blurb: "Only visible locally. Unarchive a video in the admin to put it back on the site." });

function setFormat(format) {
  state.format = format;
  renderChips();
  renderGroups();
}

function renderChips() {
  const el = $("#chips");
  el.innerHTML = "";
  el.setAttribute("role", "tablist");
  GROUPS.forEach((g) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "chip";
    b.setAttribute("role", "tab");
    b.setAttribute("aria-selected", String(state.format === g.format));
    b.setAttribute("aria-pressed", String(state.format === g.format));
    b.innerHTML = `${g.title} <span class="count">${VIDEOS[g.format].length}</span>`;
    b.addEventListener("click", () => setFormat(g.format));
    el.appendChild(b);
  });
}

function grid(list, format) {
  const el = document.createElement("div");
  el.className = `grid ${format}`;
  list.forEach((v) => el.appendChild(card(v)));
  return el;
}

function renderGroups() {
  const root = $("#groups");
  root.innerHTML = "";
  const g = GROUPS.find((x) => x.format === state.format);
  const sec = document.createElement("div");
  sec.className = "group";
  sec.innerHTML = `<p class="group-blurb">${g.blurb}</p>`;
  if (g.format === "archived") {
    // archived mixes both formats, so show each in its own grid
    for (const f of GROUPS.filter((x) => x.format !== "archived")) {
      const list = VIDEOS.archived.filter((v) => v.format === f.format);
      if (!list.length) continue;
      sec.insertAdjacentHTML("beforeend", `<p class="group-blurb"><b>${f.title}</b></p>`);
      sec.appendChild(grid(list, f.format));
    }
    if (!VIDEOS.archived.length) sec.insertAdjacentHTML("beforeend", `<p class="group-blurb">Nothing archived.</p>`);
  } else {
    sec.appendChild(grid(VIDEOS[g.format], g.format));
  }
  root.appendChild(sec);
}

function card(v) {
  const c = catOf(v);
  const el = document.createElement("button");
  el.type = "button";
  el.className = "card";
  el.dataset.id = v.id;
  el.style.setProperty("--c", c.color);
  el.setAttribute("aria-label", `Play ${v.title} (${c.name})`);
  el.innerHTML = `
    <div class="poster">
      <img alt="" loading="lazy" src="${thumb(v.id)}" referrerpolicy="no-referrer" />
    </div>
    <p class="card-title">${esc(v.title)}</p>
    <p class="card-row">${esc(c.name)}</p>`;
  const img = el.querySelector("img");
  img.addEventListener("error", () => img.remove());
  attachHoverPreview(el, v);
  el.addEventListener("click", () => openVideo(v));
  return el;
}


/* ---------- hover previews ----------
   Put a short muted clip at assets/previews/<drive-id>.mp4
   and it plays on hover. No file = card just shows the thumbnail. */
const canHover = window.matchMedia("(hover: hover)").matches;
function attachHoverPreview(el, v) {
  if (!canHover || reduceMotion) return;
  const poster = el.querySelector(".poster");
  let vid = null, bar = null, failed = false, timer = null;
  const tick = () => {
    if (!vid || vid.paused) return;
    bar.style.transform = `scaleX(${vid.duration ? vid.currentTime / vid.duration : 0})`;
    requestAnimationFrame(tick);
  };
  const play = () => {
    if (failed) return;
    if (!vid) {
      vid = document.createElement("video");
      Object.assign(vid, { muted: true, loop: true, playsInline: true, preload: "auto" });
      vid.className = "hover-preview";
      vid.src = `assets/previews/${v.id}.mp4`;
      vid.addEventListener("error", () => { failed = true; vid.remove(); bar.remove(); vid = null; });
      vid.addEventListener("playing", () => { poster.classList.add("previewing"); tick(); });
      bar = document.createElement("span");
      bar.className = "preview-bar";
      poster.append(vid, bar);
    }
    vid.currentTime = 0;
    vid.play().catch(() => {});
  };
  // short delay like YouTube, so sweeping the mouse across the grid doesn't start everything
  const start = () => { clearTimeout(timer); timer = setTimeout(play, 250); };
  const stop = () => {
    clearTimeout(timer);
    poster.classList.remove("previewing");
    if (vid) vid.pause();
  };
  el.addEventListener("mouseenter", start);
  el.addEventListener("mouseleave", stop);
  el.addEventListener("focus", start);
  el.addEventListener("blur", stop);
}

/* ---------- modal ---------- */
const modal = $("#modal");
function openVideo(v) {
  const short = v.format === "short";
  $("#modalTitle").textContent = v.title;
  $("#modalCat").textContent = `${catOf(v).name}, ${short ? "short-form" : "long-form"}`;
  $("#modalOpen").href = view(v.id);
  const p = $("#player");
  p.className = `player ${short ? "vertical" : "wide"}`;
  p.innerHTML = `<iframe src="${preview(v.id)}" title="${esc(v.title)}" allow="autoplay; fullscreen" allowfullscreen></iframe>`;
  modal.showModal();
}
function closeVideo() { modal.close(); }
modal.addEventListener("close", () => ($("#player").innerHTML = ""));
modal.addEventListener("click", (e) => { if (e.target === modal) closeVideo(); });
$("#modalClose").addEventListener("click", closeVideo);

/* ---------- misc ---------- */
$("#copyEmail").addEventListener("click", async (e) => {
  const btn = e.currentTarget;
  try { await navigator.clipboard.writeText("artem3766@gmail.com"); btn.textContent = "Copied"; }
  catch { btn.textContent = "Select and copy"; }
  setTimeout(() => (btn.textContent = "Copy email"), 1800);
});
$("#year").textContent = new Date().getFullYear();
// highlight current section in the pill nav
const pillLinks = [...document.querySelectorAll(".pill a")];
const io = new IntersectionObserver((entries) => {
  entries.forEach((e) => {
    if (!e.isIntersecting) return;
    pillLinks.forEach((a) => a.classList.toggle("active", a.getAttribute("href") === `#${e.target.id}`));
  });
}, { rootMargin: "-45% 0px -50% 0px" });
["work", "services", "about"].forEach((id) => io.observe(document.getElementById(id)));

loadVideos()
  .then(() => { renderChips(); renderGroups(); })
  .catch(() => { $("#groups").innerHTML = `<p class="group-blurb">Couldn't load the videos. Please refresh the page.</p>`; });
