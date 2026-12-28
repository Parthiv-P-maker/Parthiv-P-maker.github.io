import "./sound.js";
import Lenis from "lenis";

/* ---------- Email: built here so spam bots reading the HTML don't see it ---------- */
{
  const addr = ["moc.liamg", "652pvihtrap"].map((x) => x.split("").reverse().join("")).reverse().join("@");
  document.querySelectorAll("[data-mail]").forEach((a) => { a.href = "mailto:" + addr; });
  document.querySelectorAll("[data-mail-text]").forEach((el) => { el.textContent = addr; });
}

const html = document.documentElement;
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const canHover = () => innerWidth > 768;

/* ---------- Adaptive rem: scale up above 1920px ---------- */
function scaleRoot() {
  const FONT_BASE = 16, BASE_W = 1920, COEF = 0.6666;
  const reduction = ((BASE_W - innerWidth) / BASE_W) * 100 * COEF;
  const size = FONT_BASE - (FONT_BASE * reduction) / 100;
  if (size > FONT_BASE) html.style.fontSize = size + "px";
  else html.style.removeProperty("font-size");
}
scaleRoot();
addEventListener("resize", scaleRoot);

/* ---------- Lenis smooth scroll ---------- */
const lenis = new Lenis({ smoothWheel: true });
export const scroll = {
  stop() { lenis.stop(); html.classList.add("is-locked"); },
  start() { lenis.start(); html.classList.remove("is-locked"); },
};
window.scrollTo(0, 0);

/* ---------- Tiny spring helper ---------- */
const springs = new Set();
function spring(initial, { tension = 200, friction = 26 } = {}, onUpdate) {
  const s = { x: initial, v: 0, target: initial, tension, friction, onUpdate };
  s.to = (t) => { s.target = t; springs.add(s); };
  s.set = (t) => { s.x = s.target = t; s.v = 0; onUpdate(s.x); };
  onUpdate(initial);
  return s;
}
function stepSprings(dt) {
  for (const s of springs) {
    // integrate in small steps for stability
    const steps = Math.ceil(dt / 0.004);
    const h = dt / steps;
    for (let i = 0; i < steps; i++) {
      const a = -s.tension * (s.x - s.target) - s.friction * s.v;
      s.v += a * h;
      s.x += s.v * h;
    }
    if (Math.abs(s.v) < 0.0005 && Math.abs(s.x - s.target) < 0.0005) { s.x = s.target; s.v = 0; springs.delete(s); }
    s.onUpdate(s.x);
  }
}

/* Animate an element between {opacity,y,scale} states with one spring (0 -> 1) */
function springState(el, from, to, config) {
  const lerp = (a, b, t) => a + (b - a) * t;
  return spring(0, config, (t) => {
    const o = lerp(from.opacity ?? 1, to.opacity ?? 1, t);
    const y = lerp(from.y ?? 0, to.y ?? 0, t);
    const x = lerp(from.x ?? 0, to.x ?? 0, t);
    const sc = lerp(from.scale ?? 1, to.scale ?? 1, t);
    el.style.opacity = o;
    el.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${sc})`;
  });
}

/* ---------- Parallax (scroll progress) ---------- */
const parallaxEls = [...document.querySelectorAll("[data-parallax]")].map((el) => {
  const [from, to] = el.dataset.parallax.split(",").map(Number);
  return { el, host: el.closest("section") || el.parentElement, from, to };
});
function updateParallax() {
  if (reduceMotion) return;
  const vh = innerHeight;
  for (const p of parallaxEls) {
    const r = p.host.getBoundingClientRect();
    // 0 when section top hits viewport bottom, 1 when section bottom hits viewport top
    let t = (vh - r.top) / (vh + r.height);
    t = Math.min(1, Math.max(0, t));
    p.el.style.transform = `translate3d(0, ${p.from + (p.to - p.from) * t}%, 0)`;
  }
}

/* ---------- Main rAF loop ---------- */
let last = performance.now();
function raf(t) {
  const dt = Math.min(0.05, (t - last) / 1000);
  last = t;
  lenis.raf(t);
  stepSprings(dt);
  updateParallax();
  requestAnimationFrame(raf);
}
requestAnimationFrame(raf);

/* ---------- Reveals ---------- */
function revealWords(el, { stagger = 140, baseDelay = 0 } = {}) {
  [...el.querySelectorAll(":scope > .clip-inline > span")].forEach((s, i) => {
    s.style.setProperty("--delay", `${baseDelay + i * stagger}ms`);
  });
  el.classList.add("is-in");
}
function revealLines(el, { stagger = 120, baseDelay = 0 } = {}) {
  [...el.querySelectorAll(":scope > .clip > span")].forEach((s, i) => {
    s.style.setProperty("--delay", `${baseDelay + i * stagger}ms`);
  });
  el.classList.add("is-in");
}

/* In-view rise-in, played once */
const inviewEls = [...document.querySelectorAll("[data-inview]")];
const inviewSprings = new Map();
inviewEls.forEach((el) => {
  const y = Number(el.dataset.y ?? 28);
  const from = el.dataset.from === "scale" ? { opacity: 0, scale: 0.88 } : { opacity: 0, y };
  const to = el.dataset.from === "scale" ? { opacity: 1, scale: 1 } : { opacity: 1, y: 0 };
  inviewSprings.set(el, springState(el, from, to, { tension: 190, friction: 26 }));
});
function playInview(el) {
  const s = inviewSprings.get(el);
  setTimeout(() => s.to(1), Number(el.dataset.delay || 0));
}
const gatedInview = new Set(document.querySelectorAll(".hero [data-inview]"));
const io = new IntersectionObserver((entries) => {
  for (const e of entries) {
    if (!e.isIntersecting) continue;
    io.unobserve(e.target);
    playInview(e.target);
  }
}, { threshold: 0.15 });

/* ---------- Hero: live clock (India time) ---------- */
const clockEl = document.querySelector("[data-clock]");
function tickClock() {
  const t = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", second: "2-digit" }).format(new Date());
  clockEl.textContent = `${t} IST`;
}
tickClock();
setInterval(tickClock, 1000);

/* ---------- Hero: name scramble (in on load, out when scrolled away) ---------- */
const SCRAMBLE_GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ#$%&+=<>/";
const nameParts = [...document.querySelectorAll(".hero [data-scramble]")].map((el) => ({ el, text: el.textContent, raf: 0 }));
function scrambleTo(part, show, dur = 700) {
  cancelAnimationFrame(part.raf);
  const t0 = performance.now();
  const n = part.text.length;
  const step = (t) => {
    const p = Math.min(1, (t - t0) / dur);
    let out = "";
    for (let i = 0; i < n; i++) {
      // letters settle left to right when showing, break up right to left when hiding
      const settled = show ? i < p * n : i < (1 - p) * n;
      out += settled ? part.text[i] : (show || p < 1 ? SCRAMBLE_GLYPHS[(Math.random() * SCRAMBLE_GLYPHS.length) | 0] : " ");
    }
    part.el.textContent = out;
    if (p < 1) part.raf = requestAnimationFrame(step);
    else part.el.textContent = show ? part.text : part.text.replace(/./g, " ");
  };
  part.raf = requestAnimationFrame(step);
}
nameParts.forEach((p) => { p.el.textContent = p.text.replace(/./g, " "); });
let nameShown = false;
function showName(show) {
  if (show === nameShown) return;
  nameShown = show;
  nameParts.forEach((p, i) => (reduceMotion ? (p.el.textContent = show ? p.text : p.text) : setTimeout(() => scrambleTo(p, show), i * 120)));
}
const heroEl = document.querySelector(".hero");
lenis.on("scroll", () => {
  if (!heroReady) return;
  const r = heroEl.getBoundingClientRect();
  showName(r.bottom > innerHeight * 0.45);
});
let heroReady = false;

/* ---------- Hero: dot grid that lights up near the pointer ---------- */
const dotCanvas = document.querySelector(".hero__dots");
const dctx = dotCanvas.getContext("2d");
let dotW = 0, dotH = 0, dpr = 1, gap = 28;
const pointer = { x: -9999, y: -9999, tx: -9999, ty: -9999, active: false };
function sizeDots() {
  const r = heroEl.getBoundingClientRect();
  dpr = Math.min(2, devicePixelRatio || 1);
  dotW = r.width; dotH = r.height;
  dotCanvas.width = dotW * dpr; dotCanvas.height = dotH * dpr;
  gap = Math.max(22, Math.round(r.width / 60));
}
sizeDots();
addEventListener("resize", sizeDots);
heroEl.addEventListener("pointermove", (e) => {
  const r = heroEl.getBoundingClientRect();
  pointer.tx = e.clientX - r.left; pointer.ty = e.clientY - r.top; pointer.active = true;
});
heroEl.addEventListener("pointerleave", () => { pointer.active = false; });
function drawDots(t) {
  // with no pointer (phones), a soft light drifts slowly on its own
  if (!pointer.active) {
    pointer.tx = dotW * (0.5 + 0.35 * Math.sin(t / 3200));
    pointer.ty = dotH * (0.45 + 0.25 * Math.cos(t / 4100));
  }
  pointer.x += (pointer.tx - pointer.x) * 0.12;
  pointer.y += (pointer.ty - pointer.y) * 0.12;
  if (pointer.x < -1000) { pointer.x = pointer.tx; pointer.y = pointer.ty; }
  dctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  dctx.clearRect(0, 0, dotW, dotH);
  const R = Math.max(140, dotW * 0.12);
  for (let y = gap / 2; y < dotH; y += gap) {
    for (let x = gap / 2; x < dotW; x += gap) {
      const d = Math.hypot(x - pointer.x, y - pointer.y);
      const k = Math.max(0, 1 - d / R);
      if (k > 0) {
        dctx.fillStyle = k > 0.55 ? `rgba(212,255,36,${0.25 + k * 0.6})` : `rgba(255,255,255,${0.08 + k * 0.4})`;
        const s = 1 + k * 2.2;
        dctx.fillRect(x - s / 2, y - s / 2, s, s);
      } else {
        dctx.fillStyle = "rgba(255,255,255,0.09)";
        dctx.fillRect(x - 0.5, y - 0.5, 1, 1);
      }
    }
  }
}
let heroVisible = true;
new IntersectionObserver(([e]) => { heroVisible = e.isIntersecting; }).observe(heroEl);
function dotLoop(t) { if (heroVisible) drawDots(reduceMotion ? 0 : t); requestAnimationFrame(dotLoop); }
requestAnimationFrame(dotLoop);

/* ---------- Hero photo: 3D tilt + RGB shift toward the mouse, face-tracking frame ---------- */
const tiltEl = document.querySelector(".hero__photo-tilt");
const trackEl = document.querySelector(".track");
const trackState = trackEl.querySelector("[data-track-state]");
const trackData = trackEl.querySelector("[data-track-data]");
const tilt = { x: 0, y: 0, tx: 0, ty: 0 };
heroEl.addEventListener("pointermove", (e) => {
  if (!canHover() || reduceMotion) return;
  const r = heroEl.getBoundingClientRect();
  tilt.tx = ((e.clientX - r.left) / r.width) * 2 - 1;   // -1 .. 1
  tilt.ty = ((e.clientY - r.top) / r.height) * 2 - 1;
});
heroEl.addEventListener("pointerleave", () => { tilt.tx = 0; tilt.ty = 0; });
let trackConf = 0, trackLocked = false, lastData = 0;
function tiltLoop(t) {
  if (heroVisible) {
    tilt.x += (tilt.tx - tilt.x) * 0.08;
    tilt.y += (tilt.ty - tilt.y) * 0.08;
    tiltEl.style.transform = `perspective(1100px) rotateY(${(tilt.x * 7).toFixed(2)}deg) rotateX(${(-tilt.y * 5).toFixed(2)}deg)`;
    tiltEl.style.setProperty("--sx", (tilt.x * 9).toFixed(2));
    tiltEl.style.setProperty("--sy", (tilt.y * 5).toFixed(2));
    // frame drifts a little toward the mouse, like it is following the eyes
    const jx = reduceMotion ? 0 : Math.sin(t / 380) * 0.6, jy = reduceMotion ? 0 : Math.cos(t / 450) * 0.5;
    trackEl.style.translate = `${(tilt.x * 6 + jx).toFixed(1)}px ${(tilt.y * 4 + jy).toFixed(1)}px`;
    if (trackLocked && t - lastData > 140) {
      lastData = t;
      trackConf = 0.94 + Math.random() * 0.05;
      const gx = 0.45 + tilt.x * 0.08 + (Math.random() - 0.5) * 0.004;
      const gy = 0.31 + tilt.y * 0.06 + (Math.random() - 0.5) * 0.004;
      trackData.textContent = `CONF ${trackConf.toFixed(2)} · X ${gx.toFixed(3)} · Y ${gy.toFixed(3)}`;
    }
  }
  requestAnimationFrame(tiltLoop);
}
requestAnimationFrame(tiltLoop);
function startTracking() {
  trackEl.classList.add("is-on");
  setTimeout(() => {
    trackLocked = true;
    trackEl.classList.add("is-locked");
    trackState.textContent = "TRACKING";
  }, 750);
}

/* ---------- Section headings: line reveal on scroll ---------- */
const lineIO = new IntersectionObserver((entries) => {
  for (const e of entries) {
    if (!e.isIntersecting) continue;
    lineIO.unobserve(e.target);
    revealLines(e.target, { stagger: 120 });
    if (!reduceMotion) e.target.querySelectorAll(".clip > span").forEach((s, i) => scramble(s, i * 120));
  }
}, { threshold: 0.3 });

/* ---------- Horizontal parallax (ghost words) ---------- */
const parallaxX = [...document.querySelectorAll("[data-parallax-x]")].map((el) => {
  const [from, to] = el.dataset.parallaxX.split(",").map(Number);
  return { el, host: el.closest("section"), from, to };
});
function updateParallaxX() {
  if (reduceMotion) return;
  const vh = innerHeight;
  for (const p of parallaxX) {
    const r = p.host.getBoundingClientRect();
    const t = Math.min(1, Math.max(0, (vh - r.top) / (vh + r.height)));
    p.el.style.transform = `translate3d(${p.from + (p.to - p.from) * t}%, 0, 0)`;
  }
}
lenis.on("scroll", updateParallaxX);
addEventListener("resize", updateParallaxX);
updateParallaxX();

/* ---------- Research carousel ---------- */
const RESEARCH = [
  /* Street-safety slide hidden for now (Sir asked 2026-12-28). To bring it back, move it out of this comment.
  {
    index: "#01",
    title: "VR Street-Safety Perception Study",
    meta: "Undergraduate Researcher, VR Systems Developer · Aug 2026 – present",
    body: "Designed and built the full study system: a Unity app on Meta Quest Pro showing 18 street panoramas, with eye tracking and heart-rate data on one clock, and the analysis pipeline for fixations, gaze heatmaps and heart-rate variability. Manuscript in preparation.",
    badgeValue: "18",
    badgeCaption: "360° street scenes from 9 locations",
    ghost: ["How", "Safe", "Streets", "Feel"],
    role: "VR Systems Developer",
    place: "Street-Safety Study",
    photo: '<img src="images/vr-study.webp" alt="Live heart-rate chart from the Polar H10 strap during a study session" width="759" height="1012">',
    link: "https://github.com/Parthiv-P-maker/DataCollectionProject",
  },
  */
  {
    index: "#01",
    title: "Milo Studio",
    meta: "Personal project · Dec 2026 · Python, three.js, Blender, ComfyUI",
    body: "A Windows app that turns a short typed story into a finished cartoon Short for YouTube. Each line becomes a 1080×1920 scene with rigged 3D characters, voices, captions and music, all made on my own laptop GPU with a custom-trained SDXL art style.",
    badgeValue: "9:16",
    badgeCaption: "Story to cartoon Short, made on a laptop",
    ghost: ["Story", "To", "Cartoon", "Short"],
    role: "Solo Developer",
    place: "Milo Studio",
    photo: '<img src="images/milo.webp" alt="Milo Studio home page with Milo standing in a lantern-lit autumn street at night" width="759" height="1012">',
  },
  {
    index: "#02",
    title: "Project Hina",
    meta: "Personal project · Python, Ollama, Qwen2.5-3B",
    body: "An offline AI desktop assistant. A rule-based parser handles everyday commands and falls back to tool-calling on a local LLM, with embedding-based memory recall, offline speech recognition and 400+ unit tests.",
    badgeValue: "400+",
    badgeCaption: "Unit tests keeping Hina honest",
    ghost: ["An", "AI", "That", "Listens"],
    role: "Solo Developer",
    place: "Project Hina",
    photo: '<img src="images/hina.webp" alt="Project Hina assistant screen with its glowing cyan core" width="759" height="1012">',
    link: "https://github.com/Parthiv-P-maker/PROJECT_HINA",
  },
  {
    index: "#03",
    title: "Reel Maker + IG Autopilot",
    meta: "Personal project · Nov 2026 – present · Gemini agents, n8n, FFmpeg",
    body: "An agentic AI pipeline that makes and posts science Reels. AI agents pick topics, write and fact-check scripts and choose pictures; Python renders the reel with voice and word-by-word captions, and n8n posts it to Instagram after I approve it on Telegram.",
    badgeValue: "AI",
    badgeCaption: "Agents write, fact-check and post",
    ghost: ["Reels", "On", "Auto", "Pilot"],
    role: "Solo Developer",
    place: "Reel Maker",
    photo: '<img src="images/reel-maker.webp" alt="Reel Maker editor showing a reel about the oldest living land animal" width="759" height="1012">',
  },
  {
    index: "#04",
    title: "Research Intern, Advanced Geometric Computing Lab",
    meta: "IIT Madras · May 2026 – present · Advisor: Prof. Ramanathan Muthuganapathy",
    body: "Built the VR system for Harmony, a team project that makes music from harmony instead of single notes. Movement drives the music and visuals, built in Unreal Engine with OpenXR, MetaSounds and Niagara.",
    badgeValue: "UE5",
    badgeCaption: "Unreal Engine, OpenXR, MetaSounds",
    ghost: ["Music", "You", "Move", "Through"],
    role: "Research Intern",
    place: "AGCL, IIT Madras",
    photo: "", // no picture card for Harmony (Sir asked 2026-12-28)
  },
];
const research = document.getElementById("research");
const rDots = research.querySelector("[data-research-dots]");
const ghostSpans = [...research.querySelectorAll("[data-ghost]")];
const rPhoto = research.querySelector('[data-r="photo"]');
let rIndex = 0;

function setR(key, html) { research.querySelectorAll(`[data-r="${key}"]`).forEach((el) => { el.innerHTML = html; }); }
function renderResearch(i, animate) {
  const r = RESEARCH[i];
  setR("index", r.index);
  setR("title", r.link ? `${r.title} <a class="inline-link" href="${r.link}" target="_blank" rel="noopener">GitHub</a>` : r.title);
  setR("meta", r.meta);
  setR("body", r.body);
  setR("badgeValue", r.badgeValue);
  setR("badgeCaption", r.badgeCaption);
  setR("role", r.role);
  setR("place", r.place);
  rPhoto.innerHTML = r.photo;
  research.querySelector(".research__card").style.display = r.photo ? "" : "none";
  ghostSpans.forEach((s, j) => { s.textContent = r.ghost[j]; });
  research.querySelector(".ghost").setAttribute("aria-label", r.ghost.join(" "));
  rDots.querySelectorAll("button").forEach((b, j) => b.setAttribute("aria-current", j === i ? "true" : "false"));
  if (animate) playGhost();
}
function playGhost() {
  const h = document.getElementById("research-title");
  h.classList.remove("is-in");
  ghostSpans.forEach((s, j) => { s.style.transition = "none"; s.parentElement.style.setProperty("--delay", `${j * 90}ms`); });
  void h.offsetWidth;
  ghostSpans.forEach((s) => { s.style.transition = ""; s.style.transitionDelay = s.parentElement.style.getPropertyValue("--delay"); });
  h.classList.add("is-in");
}
const ghostIO = new IntersectionObserver((entries) => {
  if (entries.some((e) => e.isIntersecting)) { ghostIO.disconnect(); playGhost(); }
}, { threshold: 0.2 });

const rPhotoSpring = springState(rPhoto, { opacity: 0.2, scale: 0.97 }, { opacity: 1, scale: 1 }, { tension: 260, friction: 26 });
rPhotoSpring.set(1);
function goResearch(i) {
  i = (i + RESEARCH.length) % RESEARCH.length;
  if (i === rIndex) return;
  rIndex = i;
  rPhotoSpring.set(0);
  rPhotoSpring.to(1);
  renderResearch(i, true);
}
RESEARCH.forEach((r, i) => {
  const b = document.createElement("button");
  b.type = "button";
  b.setAttribute("aria-label", `Show ${r.title}`);
  b.innerHTML = "<i></i>";
  b.addEventListener("click", () => goResearch(i));
  rDots.appendChild(b);
});
research.querySelector("[data-research-prev]").addEventListener("click", () => goResearch(rIndex - 1));
research.querySelector("[data-research-next]").addEventListener("click", () => goResearch(rIndex + 1));
renderResearch(0, false);

/* ---------- Hover springs (desktop only) ---------- */
function hoverSpring(trigger, target, from, to, config) {
  const s = springState(target, from, to, config);
  s.set(0);
  trigger.addEventListener("pointerenter", () => { if (canHover()) s.to(1); });
  trigger.addEventListener("pointerleave", () => s.to(0));
}
document.querySelectorAll(".proj-row").forEach((row) => {
  hoverSpring(row, row.querySelector(".proj-row__arrow > span"), { x: 0, opacity: 0.55 }, { x: 6, opacity: 1 }, { tension: 300, friction: 20 });
});
document.querySelectorAll(".arrow-btn").forEach((btn) => {
  hoverSpring(btn, btn.firstElementChild, { scale: 1 }, { scale: 1.15 }, { tension: 320, friction: 18 });
});

/* ---------- More hover springs ---------- */
document.querySelectorAll(".pill").forEach((pill) => {
  hoverSpring(pill, pill.querySelector(".pill__arrow"), { x: 0 }, { x: 5 }, { tension: 320, friction: 20 });
});
document.querySelectorAll(".role-card").forEach((card) => {
  // lift the card, but after its rise-in: use a wrapper-free approach with a separate spring on the card itself
  hoverSpring(card, card, { y: 0 }, { y: -8 }, { tension: 300, friction: 22 });
});

/* ---------- Fullscreen menu ---------- */
const menu = document.getElementById("menu");
const menuBackdrop = menu.querySelector(".menu__backdrop");
const menuPanel = menu.querySelector(".menu__panel");
const menuBurger = document.querySelector("[data-menu-open]");
const menuLinks = [...menu.querySelectorAll(".menu__nav a")];
const bdSpring = springState(menuBackdrop, { opacity: 0 }, { opacity: 1 }, { tension: 260, friction: 30 });
const panelSpring = springState(menuPanel, { opacity: 0, y: -24 }, { opacity: 1, y: 0 }, { tension: 220, friction: 28 });
const linkSprings = menuLinks.map((a) => springState(a, { opacity: 0, y: 28 }, { opacity: 1, y: 0 }, { tension: 200, friction: 26 }));
let menuOpen = false, linkTimers = [];
function openMenu() {
  if (menuOpen) return;
  menuOpen = true;
  menu.classList.add("is-open");
  menu.setAttribute("aria-hidden", "false");
  menuBurger.setAttribute("aria-expanded", "true");
  scroll.stop();
  bdSpring.to(1); panelSpring.to(1);
  linkTimers = linkSprings.map((s, i) => setTimeout(() => s.to(1), 120 + i * 70));
  setTimeout(() => menu.querySelector(".menu__close").focus(), 50);
}
function closeMenu(restoreFocus = true) {
  if (!menuOpen) return;
  menuOpen = false;
  linkTimers.forEach(clearTimeout);
  menu.classList.remove("is-open");
  menu.setAttribute("aria-hidden", "true");
  menuBurger.setAttribute("aria-expanded", "false");
  scroll.start();
  bdSpring.to(0); panelSpring.to(0);
  linkSprings.forEach((s) => s.to(0));
  if (restoreFocus) menuBurger.focus();
}
menuBurger.addEventListener("click", () => (reduceMotion ? openMenu() : pixelWipe(openMenu)));
menu.querySelectorAll("[data-menu-close]").forEach((el) => el.addEventListener("click", () => closeMenu()));
menu.querySelectorAll("[data-menu-link]").forEach((a) => a.addEventListener("click", () => closeMenu(false)));
addEventListener("keydown", (e) => { if (e.key === "Escape") closeMenu(); });
// keep Tab inside the open menu
menu.addEventListener("keydown", (e) => {
  if (e.key !== "Tab") return;
  const f = [...menu.querySelectorAll("a, button")];
  const first = f[0], last = f[f.length - 1];
  if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
});
const closeIcon = menu.querySelector(".menu__close span");
const closeSpring = spring(0, { tension: 300, friction: 18 }, (v) => { closeIcon.style.transform = `rotate(${v}deg)`; });
menu.querySelector(".menu__close").addEventListener("pointerenter", () => { if (canHover()) closeSpring.to(90); });
menu.querySelector(".menu__close").addEventListener("pointerleave", () => closeSpring.to(0));

/* ---------- Count-up numbers ---------- */
function countUp(dd) {
  const em = dd.querySelector("em");
  const suffix = em ? em.outerHTML : "";
  const text = dd.childNodes[0].textContent.trim();
  const target = parseFloat(text);
  const decimals = (text.split(".")[1] || "").length;
  const dur = 1100, t0 = performance.now();
  const tick = (t) => {
    const p = Math.min(1, (t - t0) / dur);
    const eased = 1 - Math.pow(1 - p, 4);
    dd.innerHTML = (target * eased).toFixed(decimals) + suffix;
    if (p < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
const countIO = new IntersectionObserver((entries) => {
  for (const e of entries) {
    if (!e.isIntersecting) continue;
    countIO.unobserve(e.target);
    if (!reduceMotion) countUp(e.target);
  }
}, { threshold: 0.6 });

/* ---------- Title scramble ---------- */
const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/#<>_";
function scramble(el, delay = 0) {
  const final = el.textContent;
  const dur = 550;
  setTimeout(() => {
    const t0 = performance.now();
    const tick = (t) => {
      const p = Math.min(1, (t - t0) / dur);
      const fixed = Math.floor(p * final.length);
      let out = final.slice(0, fixed);
      for (let i = fixed; i < final.length; i++) {
        out += final[i] === " " ? " " : GLYPHS[(Math.random() * GLYPHS.length) | 0];
      }
      el.textContent = out;
      if (p < 1) requestAnimationFrame(tick); else el.textContent = final;
    };
    requestAnimationFrame(tick);
  }, delay);
}

/* ---------- Magnetic buttons ---------- */
function magnet(el, strength = 0.25, max = 8) {
  let sx = null, sy = null;
  function apply() { if (sx && sy) el.style.translate = `${sx.x}px ${sy.x}px`; }
  sx = spring(0, { tension: 220, friction: 18 }, apply);
  sy = spring(0, { tension: 220, friction: 18 }, apply);
  el.addEventListener("pointermove", (e) => {
    if (!canHover()) return;
    const r = el.getBoundingClientRect();
    const dx = (e.clientX - (r.left + r.width / 2)) * strength;
    const dy = (e.clientY - (r.top + r.height / 2)) * strength;
    sx.to(Math.max(-max, Math.min(max, dx)));
    sy.to(Math.max(-max, Math.min(max, dy)));
  });
  el.addEventListener("pointerleave", () => { sx.to(0); sy.to(0); });
}
document.querySelectorAll(".pill, .burger, .arrow-btn, .menu__close, .proj-row__arrow").forEach((el) => magnet(el));

/* ---------- Skills ticker (word swaps every 1.6s, never pauses) ---------- */
const TICKER = ["Unity", "Unreal Engine", "OpenXR", "Meta Quest Pro", "Blender", "ROS2", "Gazebo", "SLAM", "LiDAR", "Point clouds", "Lab Streaming Layer", "NumPy", "Ollama", "Graph Neural Networks", "Python", "C++", "C#"];
const tickerWord = document.querySelector("[data-ticker-word]");
const tickerIndex = document.querySelector("[data-ticker-index]");
document.querySelector("[data-ticker-total]").textContent = String(TICKER.length).padStart(2, "0");
let tIdx = 0;
setInterval(() => {
  tIdx = (tIdx + 1) % TICKER.length;
  const next = () => {
    tickerWord.textContent = TICKER[tIdx];
    tickerIndex.textContent = String(tIdx + 1).padStart(2, "0");
  };
  if (reduceMotion) { next(); return; }
  tickerWord.classList.add("is-out");
  setTimeout(() => {
    next();
    tickerWord.classList.remove("is-out");
    tickerWord.classList.add("is-in-start");
    void tickerWord.offsetWidth;
    tickerWord.classList.remove("is-in-start");
  }, 380);
}, 1600);

/* ---------- Pixel-block wipe ---------- */
const wipe = document.querySelector(".wipe");
const wctx = wipe.getContext("2d");
let wiping = false;
function pixelWipe(onCovered) {
  if (wiping) { onCovered(); return; }
  wiping = true;
  const w = innerWidth, h = innerHeight, d = Math.min(2, devicePixelRatio || 1);
  wipe.width = w * d; wipe.height = h * d;
  wctx.setTransform(d, 0, 0, d, 0, 0);
  const size = Math.ceil(Math.max(w, h) / 16);
  const cols = Math.ceil(w / size), rows = Math.ceil(h / size);
  const cells = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    // sweep left to right with a little randomness, a few lime blocks
    cells.push({ c, r, t: (c / cols) * 0.7 + Math.random() * 0.3, lime: Math.random() < 0.05 });
  }
  const IN = 380, OUT = 380;
  const t0 = performance.now();
  let covered = false;
  const frame = (t) => {
    const e = t - t0;
    wctx.clearRect(0, 0, w, h);
    let p, phaseOut = false;
    if (e < IN) p = e / IN;
    else { if (!covered) { covered = true; onCovered(); } p = (e - IN) / OUT; phaseOut = true; }
    for (const cell of cells) {
      const show = phaseOut ? cell.t > p : cell.t < p;
      if (!show) continue;
      wctx.fillStyle = cell.lime ? "#D4FF24" : "#030407";
      wctx.fillRect(cell.c * size, cell.r * size, size + 0.5, size + 0.5);
    }
    if (phaseOut && p >= 1) { wctx.clearRect(0, 0, w, h); wiping = false; return; }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

/* ---------- Side section label ---------- */
const sideLabel = document.querySelector(".side-label");
const sideText = document.querySelector("[data-side-label]");
const SECTIONS = [["research", "Research"], ["projects", "Projects"], ["education", "Education"], ["numbers", "Numbers"], ["skills", "Skills"], ["roles", "Roles"], ["contact", "Contact"]]
  .map(([id, name], i) => ({ el: document.getElementById(id), text: `${String(i + 1).padStart(2, "0")} / ${name}` }))
  .filter((s) => s.el);
let currentSide = "";
function updateSide() {
  const mid = innerHeight / 2;
  let found = null;
  for (const s of SECTIONS) {
    const r = s.el.getBoundingClientRect();
    if (r.top <= mid && r.bottom >= mid) { found = s; break; }
  }
  sideLabel.classList.toggle("is-on", !!found);
  if (found && found.text !== currentSide) {
    currentSide = found.text;
    sideText.textContent = found.text;
    if (!reduceMotion) scramble(sideText, 0);
  }
}
lenis.on("scroll", updateSide);
updateSide();

/* ---------- Custom cursor (mouse only) ---------- */
if (matchMedia("(hover: hover) and (pointer: fine)").matches) {
  html.classList.add("has-cursor");
  const cur = document.querySelector(".cursor");
  const ring = cur.querySelector(".cursor__ring");
  const dot = cur.querySelector(".cursor__dot");
  let mx = -100, my = -100, rx = -100, ry = -100;
  addEventListener("pointermove", (e) => {
    mx = e.clientX; my = e.clientY;
    dot.style.transform = `translate3d(${mx}px, ${my}px, 0)`;
    cur.classList.remove("is-hidden");
    cur.classList.toggle("is-link", !!e.target.closest("a, button, .proj-row"));
  });
  document.addEventListener("pointerleave", () => cur.classList.add("is-hidden"));
  addEventListener("pointerdown", () => cur.classList.add("is-down"));
  addEventListener("pointerup", () => cur.classList.remove("is-down"));
  const follow = () => {
    const k = reduceMotion ? 1 : 0.2;
    rx += (mx - rx) * k; ry += (my - ry) * k;
    ring.style.transform = `translate3d(${rx}px, ${ry}px, 0)`;
    requestAnimationFrame(follow);
  };
  requestAnimationFrame(follow);
}

/* ---------- Loader: rolling 0-100 counter, then a pixel reveal ---------- */
const MIN_VISIBLE_MS = reduceMotion ? 200 : 1700, MAX_VISIBLE_MS = 3200;
const loader = document.getElementById("loader");
const wordmark = document.getElementById("loaderWordmark");
const rolls = [...loader.querySelectorAll(".roll__strip")];
const hundreds = loader.querySelector(".roll--h");
const fill = loader.querySelector(".loader__fill");
scroll.stop();
springState(wordmark, { opacity: 0, y: 16 }, { opacity: 1, y: 0 }, { tension: 200, friction: 22 }).to(1);

let pageLoaded = document.readyState === "complete";
addEventListener("load", () => { pageLoaded = true; });
const loadStart = performance.now();
let shownPct = -1;
function setPct(p) {
  if (p === shownPct) return;
  shownPct = p;
  const h = p === 100 ? 1 : 0, t = Math.floor((p % 100) / 10), o = p % 10;
  hundreds.classList.toggle("is-on", h === 1);
  rolls[0].style.transform = `translateY(${-h}em)`;
  rolls[1].style.transform = `translateY(${-t}em)`;
  rolls[2].style.transform = `translateY(${-o}em)`;
  fill.style.transform = `scaleX(${p / 100})`;
}
function loaderTick(t) {
  const e = t - loadStart;
  // ease toward 100; hold at 90 until the page has loaded (or the max time passes)
  let target = Math.min(1, e / MIN_VISIBLE_MS);
  target = 1 - Math.pow(1 - target, 2.2);
  let pct = Math.round(target * 100);
  if (!pageLoaded && e < MAX_VISIBLE_MS) pct = Math.min(pct, 90);
  setPct(pct);
  if (pct >= 100) { setTimeout(pixelReveal, reduceMotion ? 0 : 250); return; }
  requestAnimationFrame(loaderTick);
}
setPct(0);
requestAnimationFrame(loaderTick);

/* The loader breaks into blocks that flash lime and clear from the middle out */
function pixelReveal() {
  if (reduceMotion) { loader.remove(); onReady(); return; }
  const w = innerWidth, h = innerHeight, d = Math.min(2, devicePixelRatio || 1);
  wipe.width = w * d; wipe.height = h * d;
  wctx.setTransform(d, 0, 0, d, 0, 0);
  const size = Math.ceil(Math.max(w, h) / 18);
  const cols = Math.ceil(w / size), rows = Math.ceil(h / size);
  const cx = cols / 2, cy = rows / 2, maxD = Math.hypot(cx, cy);
  const cells = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    cells.push({ c, r, t: (Math.hypot(c - cx, r - cy) / maxD) * 0.75 + Math.random() * 0.25 });
  }
  // draw the full black cover, then hide the loader under it
  wctx.fillStyle = "#030407"; wctx.fillRect(0, 0, w, h);
  loader.classList.add("is-out");
  onReady();
  const DUR = 800, FLASH = 0.08;
  const t0 = performance.now();
  const frame = (t) => {
    const p = (t - t0) / DUR;
    wctx.clearRect(0, 0, w, h);
    for (const cell of cells) {
      if (cell.t < p - FLASH) continue;          // already cleared
      wctx.fillStyle = cell.t < p ? "#D4FF24" : "#030407"; // a short lime flash just before it clears
      wctx.fillRect(cell.c * size, cell.r * size, size + 0.5, size + 0.5);
    }
    if (p < 1 + FLASH) requestAnimationFrame(frame);
    else { wctx.clearRect(0, 0, w, h); loader.remove(); }
  };
  requestAnimationFrame(frame);
}

function onReady() {
  scroll.start();

  // Hero reveals, gated on the loader
  heroReady = true;
  showName(true);
  setTimeout(startTracking, 600);
  revealLines(document.querySelector(".hero__tagline"), { stagger: 110, baseDelay: 350 });
  gatedInview.forEach(playInview);

  // Everything else reveals on scroll
  inviewEls.filter((el) => !gatedInview.has(el)).forEach((el) => io.observe(el));
  document.querySelectorAll("[data-reveal]").forEach((el) => lineIO.observe(el));
  document.querySelectorAll(".stat dd").forEach((el) => countIO.observe(el));
  ghostIO.observe(document.getElementById("research-title"));
}

/* ---------- Smooth anchor links (with the pixel wipe) ---------- */
document.addEventListener("click", (e) => {
  const a = e.target.closest('a[href^="#"]');
  if (!a) return;
  const target = document.querySelector(a.getAttribute("href"));
  if (!target) return;
  e.preventDefault();
  if (reduceMotion) { lenis.scrollTo(target, { offset: -12, immediate: true }); return; }
  pixelWipe(() => lenis.scrollTo(target, { offset: -12, immediate: true, force: true }));
});

export { spring, springState, revealWords, revealLines, lenis, canHover };
