/* ============================================================
   Content — edit this list to add or change videos.
   id = Google Drive file id (the part after /file/d/)
   ============================================================ */
const CATEGORIES = {
  talking:  { name: "Talking head",    color: "var(--c-talking)" },
  faceless: { name: "Faceless",        color: "var(--c-faceless)" },
  ugc:      { name: "UGC ads",         color: "var(--c-ugc)" },
  meta:     { name: "Meta ads",        color: "var(--c-meta)" },
  podcast:  { name: "Podcast",         color: "var(--c-podcast)" },
  motion:   { name: "Motion graphics", color: "var(--c-motion)" },
  car:      { name: "Car edits",       color: "var(--c-car)" },
  vsl:      { name: "VSL UGC",         color: "var(--c-vsl)" },
  gaming:   { name: "Gaming",          color: "var(--c-gaming)" },
};

const VIDEOS = {
  short: [
    { cat: "talking",  id: "1WpcgGln2euytrUNKoQx7dLABxDVSPrSO", title: "Content creation advice" },
    { cat: "talking",  id: "1hyDlO08PuQ76V9HrI0igsGbMLBDGOiWS", title: "Private investigator career advice" },
    { cat: "talking",  id: "1xBbpjhYJSrppZIBzB4yMxmdHlAxL70bN", title: "Talking head, example 3" },
    { cat: "talking",  id: "1CHbfaVKG7CgKbGLLTgsf9IHSfEAES5Tu", title: "Talking head, example 4" },
    { cat: "faceless", id: "1krodsDShRD9lS9wnfNxsqHHxRab9uFGP", title: "History video" },
    { cat: "faceless", id: "1Citi-d1f4V5nEzpghklTbXWIaeXTKZ1o", title: "Educational self-development" },
    { cat: "faceless", id: "1iOMq4eh2nKbBRMZeWeR3K_ztFl9jsVGj", title: "AI avatar tech video 1" },
    { cat: "faceless", id: "1n65Gz27RY8IKgSerF7EomZGvE6G7eVP2", title: "AI avatar tech video 2" },
    { cat: "ugc",      id: "1IXGAb9pBPk-YadQS6J6xpms2Rf3usp9j", title: "UGC ad" },
    { cat: "ugc",      id: "1IxLipw5VW9x-taJDAWb5BaRFNbr56l8I", title: "UGC AI video" },
    { cat: "ugc",      id: "1yF4tpUOiS0FKrRaotdh2d2Z4wHp3xdjt", title: "AI bag ad" },
    { cat: "meta",     id: "1YEBV5shDXoyKeYTy7CCChG4ScIRGB8tD", title: "Heart pills ad" },
    { cat: "podcast",  id: "1xRJT9__DJQ-B2cwX83sIHZVJqoqvX1VN", title: "Podcast clip" },
    { cat: "motion",   id: "1nTAdjIgklrOZ50r-dTXBtNIOKwyhc6bE", title: "Motion graphics reel" },
    { cat: "car",      id: "1dyg9EwF199SjzgKlyF5LyyWT38XzznYs", title: "Car edit" },
    { cat: "vsl",      id: "148wP2hF9nUGVlqcmt42p1Bb0POnIdtOO", title: "VSL UGC" },
    { cat: "gaming",   id: "1uzPsjSJBSAKvM4wkCuxXhf2XnIOjYYvw", title: "Minecraft edit" },
    { cat: "gaming",   id: "152-ioMx1vfwjp3XLwC5OVk0JliW8Sndr", title: "Vintage Story edit" },
  ],
  long: [
    { cat: "talking",  id: "1BcAZtYtA-EolpbRp1FPkK6-d6Bbw2gqS", title: "Talking head long-form" },
    { cat: "talking",  id: "14Tmfhw9mNcnwDkLINkUn9U2s0aTsqvr3", title: "Long-form example 1" },
    { cat: "talking",  id: "1fFqE_bC4EFJJ9UMfeVKLdMftWcn8ab9d", title: "Long-form example 2" },
    { cat: "podcast",  id: "1SrEHvDjJhRkN20wiUjQ9NGsfms02v6av", title: "Podcast episode" },
    { cat: "faceless", id: "1YghqEDX7Fj3-EPuspzf0zRdQA84t-CwN", title: "AI cartoon narration" },
    { cat: "gaming",   id: "1SwV8N-vCJy4q4ne60NNQk0-6aTLk-ibl", title: "Gaming video" },
  ],
};

/* ============================================================ */
const $ = (s, r = document) => r.querySelector(s);
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const state = { format: "long" };

const thumb = (id) => `https://drive.google.com/thumbnail?id=${id}&sz=w800`;
const preview = (id) => `https://drive.google.com/file/d/${id}/preview`;
const view = (id) => `https://drive.google.com/file/d/${id}/view`;

function catsIn(format) {
  const counts = {};
  VIDEOS[format].forEach((v) => (counts[v.cat] = (counts[v.cat] || 0) + 1));
  return Object.entries(counts);
}

/* ---------- work: grouped by format ---------- */
const GROUPS = [
  { format: "long",  title: "Long-form",  blurb: "Horizontal edits for YouTube channels" },
  { format: "short", title: "Short-form", blurb: "Vertical edits for YouTube Shorts (also used on Reels and TikTok)" },
];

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

function renderGroups() {
  const root = $("#groups");
  root.innerHTML = "";
  const g = GROUPS.find((x) => x.format === state.format);
  const list = VIDEOS[g.format];
  const sec = document.createElement("div");
  sec.className = "group";
  sec.innerHTML = `<p class="group-blurb">${g.blurb}</p>`;
  const grid = document.createElement("div");
  grid.className = `grid ${g.format}`;
  list.forEach((v) => grid.appendChild(card(v, g.format)));
  sec.appendChild(grid);
  root.appendChild(sec);
}

function card(v, format) {
  const c = CATEGORIES[v.cat];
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
    <p class="card-title">${v.title}</p>
    <p class="card-row">${c.name}</p>`;
  const img = el.querySelector("img");
  img.addEventListener("error", () => img.remove());
  attachHoverPreview(el, v);
  el.addEventListener("click", () => openVideo(v, format));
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
function openVideo(v, format) {
  $("#modalTitle").textContent = v.title;
  $("#modalCat").textContent = `${CATEGORIES[v.cat].name}, ${format === "short" ? "short-form" : "long-form"}`;
  $("#modalOpen").href = view(v.id);
  const p = $("#player");
  p.className = `player ${format === "short" ? "vertical" : "wide"}`;
  p.innerHTML = `<iframe src="${preview(v.id)}" title="${v.title}" allow="autoplay; fullscreen" allowfullscreen></iframe>`;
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

renderChips();
renderGroups();
