// Shared scroll-story timing, used by app.js (page) and scene.js (3D).
// Keyframes: 0 hero · 1 coarse-grain · 2 design · 3 inverse-design · 4 shape · 5 sampling · 6 applied · 7 dossier
//
// Each keyframe has a "hold": the scroll range where its text is on screen. During a hold,
// progress is a whole number, so the particles never change chapter under text you are reading.
// Chapter-to-chapter morphs happen only in the gaps. Inside a hold, a few small "beats"
// (beads collapsing, polymer length growing, the cube turning, training points moving) are scrubbed by `t`.

export const KEYFRAMES = 8;
export const K = { hero: 0, cg: 1, design: 2, inverse: 3, shape: 4, sample: 5, applied: 6, dossier: 7 };
export const ACCENTS = ["#7FDBEA", "#7FDBEA", "#F5B567", "#A68BFF", "#86E3C3", "#86E3C3", "#F0A07A", "#F0A07A"];

// The scene is choreographed to these chapter ids (content.js → chapters[].id), in this order.
export const CHAPTER_IDS = ["coarse-grain", "design", "inverse-design", "shape", "sampling", "applied"];

// Polymer length α (beads per chain), the range the X-ChIMES model was trained over.
export const ALPHA_MIN = 3;
export const ALPHA_MAX = 8;

// Chapter 2 colour scale for interaction strength (schematic): pale = weaker, deep gold = stronger.
// Longer chains strengthen both the two-body attraction and the three-body repulsion, so one
// magnitude scale is enough. The page's colour bar and the scene's shells both read from here.
export const STRENGTH_RAMP = ["#FBF0DA", "#F8D9A0", "#F5B567", "#E08E2E", "#B5651A"];
export const strengthAt = (alpha) => Math.min(1, Math.max(0, (alpha - ALPHA_MIN) / (ALPHA_MAX - ALPHA_MIN)));
export function strengthColor(t) {
  const n = STRENGTH_RAMP.length - 1;
  const x = Math.min(1, Math.max(0, t)) * n;
  const i = Math.min(n - 1, Math.floor(x));
  const f = x - i;
  const a = parseInt(STRENGTH_RAMP[i].slice(1), 16);
  const b = parseInt(STRENGTH_RAMP[i + 1].slice(1), 16);
  const ch = (s) => Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * f);
  return `rgb(${ch(16)}, ${ch(8)}, ${ch(0)})`;
}

// Live state. app.js writes it, scene.js reads it.
export const story = {
  progress: 0, // 0..7, whole numbers during holds
  collapse: 0, // 0 = beaded particle, 1 = one site (chapter 1)
  alpha: ALPHA_MIN, // polymer length from scrolling (chapters 2–3)
  alphaInput: null, // polymer length while the visitor is using the slider
  angle: 0, // cube rotation from scrolling, degrees (chapter 4)
  dialAngle: null, // degrees while the visitor is using the dial
  sample: 0, // training points: 0 none, 1 even grid, 2 shells that follow the cube (chapter 5)
  reducedMotion: false,
  sceneVisible: true,
};

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (t) => t * t * (3 - 2 * t);
export const smoothstep = (a, b, x) => smooth(clamp((x - a) / (b - a)));

let holds = [{ start: 0, end: 1 }];
let hideAfter = Infinity;

const docTop = (el) => el.getBoundingClientRect().top + window.scrollY;

// panels: the .chapter-panel element for each CHAPTER_IDS entry (null if missing).
export function measureStops(hero, panels, dossier) {
  const vh = window.innerHeight;
  const stops = [{ start: 0, end: Math.max(1, (hero?.offsetHeight || vh) * 0.2) }];
  for (const panel of panels) {
    const prev = stops[stops.length - 1];
    if (!panel) {
      stops.push({ start: prev.end + 1, end: prev.end + 2 });
      continue;
    }
    const chapter = panel.parentElement;
    const sticky = getComputedStyle(panel).position === "sticky";
    const top = docTop(chapter);
    // A sticky panel is visible for its whole chapter; a flowing one only where it sits.
    const enter = sticky ? top : top + panel.offsetTop;
    const leave = sticky ? top + chapter.offsetHeight : top + panel.offsetTop + panel.offsetHeight;
    // Sticky (desktop): from panel top 65% down the screen. Flowing (phones): as soon as the panel
    // rises into view, so the in-chapter beats play above it while the scene is still visible.
    const start = Math.max(enter - vh * (sticky ? 0.65 : 0.9), prev.end + 1);
    const end = Math.max(leave - vh * 0.4, start + 1); // panel bottom 40% down the screen
    // Beats span the whole hold on desktop, and the first half-screen of scrolling on phones.
    stops.push({ start, end, beatLen: sticky ? end - start : Math.min(end - start, vh * 0.5) });
  }
  const prev = stops[stops.length - 1];
  const dTop = dossier ? docTop(dossier) : prev.end + vh;
  stops.push({ start: Math.max(dTop + vh * 0.05, prev.end + 1), end: Infinity });
  holds = stops;
  // The dossier is opaque once you are this far in, so the scene can stop drawing.
  hideAfter = dTop + vh * 0.45;
}

// Returns { p, t }: p = progress (0..7), t = how far through the current hold's beats (0..1).
export function computeProgress(y) {
  y = Math.max(0, y);
  for (let k = 0; k < holds.length; k++) {
    const h = holds[k];
    if (y > h.end) continue;
    if (y >= h.start || k === 0) return { p: k, t: clamp((y - h.start) / Math.max(1, h.beatLen ?? h.end - h.start)) };
    const prev = holds[k - 1];
    return { p: k - 1 + clamp((y - prev.end) / Math.max(1, h.start - prev.end)), t: 1 };
  }
  return { p: holds.length - 1, t: 1 };
}

export function hideSceneAfter() {
  return hideAfter;
}

// A value that goes from `a` to `b` during keyframe k's hold (between t0 and t1).
// Before the hold it is `a`, after it `b`. With reduced motion it switches once, mid-hold.
function beat(p, t, k, a, b, t0, t1, reduced) {
  if (p < k) return a;
  if (p > k) return b;
  if (reduced) return t < 0.5 ? a : b;
  return a + (b - a) * smoothstep(t0, t1, t);
}

// Chapter 1: the beads of every polymer chain fall into the core.
export function scrollCollapse(p, t, reduced) {
  return beat(p, t, K.cg, 0, 1, 0.3, 0.75, reduced);
}

// Chapters 2–3: polymer length grows 3 → 8 (design), then settles back to 3 as the
// lattice tightens (inverse design: dense targets favour short chains).
export function scrollAlpha(p, t, reduced) {
  if (p <= K.design + 0.5) return beat(p, t, K.design, ALPHA_MIN, ALPHA_MAX, 0.2, 0.8, reduced);
  return beat(p, t, K.inverse, ALPHA_MAX, ALPHA_MIN, 0.25, 0.8, reduced);
}

// Chapter 4: the cube's rotation (degrees). With reduced motion it stays put;
// the visitor can still turn it with the dial.
export function scrollAngle(p, t, reduced) {
  if (reduced || p < K.shape) return 0;
  if (p === K.shape) return 90 * smoothstep(0.3, 0.75, t);
  return 90;
}

// Chapter 5: training points appear on an even grid (0 → 1), then move onto shells
// that follow the cube's contact surface (1 → 2).
export function scrollSample(p, t, reduced) {
  if (p < K.sample) return 0;
  if (p > K.sample) return 2;
  if (reduced) return t < 0.5 ? 1 : 2;
  return smoothstep(0.05, 0.3, t) + smoothstep(0.5, 0.85, t);
}

function hexToRgb(h) {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function accentAt(p) {
  const k = Math.min(Math.floor(p), KEYFRAMES - 2);
  const t = smooth(clamp(p - k));
  const a = hexToRgb(ACCENTS[k]);
  const b = hexToRgb(ACCENTS[k + 1]);
  return a.map((v, i) => Math.round(v + (b[i] - v) * t));
}
