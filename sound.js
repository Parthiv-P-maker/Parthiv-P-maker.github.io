/* ---------- Sound: soft ambient pad + tiny UI sounds, all made with Web Audio (no files) ---------- */
const KEY = "pp-sound";
const btn = document.querySelector("[data-sound]");
let enabled = true;
try { enabled = localStorage.getItem(KEY) !== "off"; } catch (e) {}

let ctx = null, master = null, fx = null, ambient = null, started = false;

function build() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return false;
  ctx = new AC();
  master = ctx.createGain(); master.gain.value = 1; master.connect(ctx.destination);
  fx = ctx.createGain(); fx.gain.value = 1; fx.connect(master);

  // Ambient bus: chord -> slow-moving low-pass -> echo -> master
  ambient = ctx.createGain(); ambient.gain.value = 0;
  const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 750; lp.Q.value = 0.6;
  const lfo = ctx.createOscillator(); lfo.frequency.value = 0.045;
  const lfoAmt = ctx.createGain(); lfoAmt.gain.value = 320;
  lfo.connect(lfoAmt).connect(lp.frequency); lfo.start();
  const delay = ctx.createDelay(2); delay.delayTime.value = 0.42;
  const fb = ctx.createGain(); fb.gain.value = 0.38;
  const dlp = ctx.createBiquadFilter(); dlp.type = "lowpass"; dlp.frequency.value = 1200;
  lp.connect(ambient);
  lp.connect(delay); delay.connect(dlp).connect(fb).connect(delay); dlp.connect(ambient);
  ambient.connect(master);

  // A calm minor chord (A, E, G, B, D), each note two slightly detuned voices that breathe slowly
  [110, 164.81, 196, 246.94, 293.66].forEach((f, i) => {
    const g = ctx.createGain(); g.gain.value = 0.11 - i * 0.012;
    const trem = ctx.createOscillator(); trem.frequency.value = 0.05 + i * 0.023;
    const tremAmt = ctx.createGain(); tremAmt.gain.value = g.gain.value * 0.6;
    trem.connect(tremAmt).connect(g.gain); trem.start();
    ["sine", "triangle"].forEach((type, j) => {
      const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = j ? -6 : 5;
      const v = ctx.createGain(); v.gain.value = j ? 0.35 : 0.65;
      o.connect(v).connect(g); o.start();
    });
    g.connect(lp);
  });
  return true;
}

function fadeAmbient(to, secs) {
  const t = ctx.currentTime;
  ambient.gain.cancelScheduledValues(t);
  ambient.gain.setValueAtTime(ambient.gain.value, t);
  ambient.gain.linearRampToValueAtTime(to, t + secs);
}

function start() {
  if (!enabled) return;
  if (!ctx && !build()) return;
  ctx.resume();
  started = true;
  fadeAmbient(0.09, 4);
}
function stop() {
  if (!ctx) return;
  fadeAmbient(0, 0.6);
  setTimeout(() => { if (!enabled) ctx.suspend(); }, 700);
}

// Browsers only allow sound after the visitor touches the page, so the ambient starts on the first click/tap/key
function firstGesture(e) {
  if (e.target.closest && e.target.closest("[data-sound]")) return;
  removeEventListener("pointerdown", firstGesture, true);
  removeEventListener("keydown", firstGesture, true);
  start();
}
addEventListener("pointerdown", firstGesture, true);
addEventListener("keydown", firstGesture, true);

// Pause when the tab is hidden
document.addEventListener("visibilitychange", () => {
  if (!ctx || !enabled || !started) return;
  if (document.hidden) ctx.suspend(); else ctx.resume();
});

/* UI sounds */
function blip({ freq = 1500, to = 1700, dur = 0.05, vol = 0.02, type = "sine" } = {}) {
  if (!ctx || !enabled || ctx.state !== "running") return;
  const t = ctx.currentTime;
  const o = ctx.createOscillator(); o.type = type;
  o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(to, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(fx); o.start(t); o.stop(t + dur + 0.02);
}
export const sfx = {
  hover: () => blip({ freq: 1900, to: 2300, dur: 0.045, vol: 0.018 }),
  click: () => { blip({ freq: 620, to: 300, dur: 0.11, vol: 0.06, type: "triangle" }); blip({ freq: 2400, to: 1800, dur: 0.03, vol: 0.02 }); },
};

const TARGETS = "a, button, [role=button], .project, .role-card, .edu-card";
let lastHover = null, lastHoverAt = 0;
document.addEventListener("pointerover", (e) => {
  if (e.pointerType !== "mouse") return;
  const el = e.target.closest(TARGETS);
  if (!el || el === lastHover) return;
  lastHover = el;
  const now = performance.now();
  if (now - lastHoverAt < 70) return;
  lastHoverAt = now;
  sfx.hover();
});
document.addEventListener("pointerout", (e) => {
  const el = e.target.closest(TARGETS);
  if (el && !el.contains(e.relatedTarget)) lastHover = null;
});
document.addEventListener("click", (e) => { if (e.target.closest(TARGETS)) sfx.click(); }, true);

/* On/off button */
function paint() {
  btn.setAttribute("aria-pressed", String(enabled));
  btn.setAttribute("aria-label", enabled ? "Turn sound off" : "Turn sound on");
  btn.classList.toggle("is-on", enabled && started);
}
btn.addEventListener("click", () => {
  enabled = !enabled;
  try { localStorage.setItem(KEY, enabled ? "on" : "off"); } catch (e) {}
  if (enabled) { start(); sfx.click(); } else stop();
  paint();
});
addEventListener("pointerdown", () => setTimeout(paint, 0));
paint();
