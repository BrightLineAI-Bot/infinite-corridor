// The Crown Sling's flight as a living painting (Tim, 2026-12-30: "a short scene using the pixel art scene generator... shows him
// flying through the sky, loosed from a canopy going into the big beyond, and then it can cut to white"). Played by main.ts after
// the commit (she is already on the far crown), over the paused game, in the scene system of pixel-scene.ts:
//   shot 1, "loose": the great tree's canopy under a wide sky; the bough, drawn back, snaps forward and flings the Wayfarer up out
//     of the leaves, a spray of leaves behind her;
//   shot 2, "beyond": open sky, two cloud decks streaming past, the Wayfarer flying across it, cloak streaming;
//   then a cut to white (a white veil over the canvas), and the game resumes on the landing.
// A tap skips to the white. The heading ("NE · 300") is laid over the painting as one line of text. Reduced motion or safe mode do
// not play it: main.ts keeps the 0.35 s white fade (crown-sling-render.ts). Deterministic data, built once (one sequence object, so
// the engine's caches hold one entry); no randomness and nothing per launch but the caption's text.
import { timePalette } from "./pixel-compose.ts";
import { createScenePlayer, sequenceStats, renderSequence } from "./pixel-scene.ts";
import { fitCanvas } from "./pixel-story.ts";

const f = Object.freeze;
export const SLING_SCENE = f({ w: 180, h: 320, looseMs: 1400, beyondMs: 1800, whiteMs: 320, skipAfterMs: 300, period: 4, palette: "day" });
const W = SLING_SCENE.w, H = SLING_SCENE.h, R = Math.round;

// ------------------------------------------------------------------ small rasters for the actors (rows of characters)
const grid = (w, h) => Array.from({ length: h }, () => new Array(w).fill("."));
const put = (G, x, y, ch) => { x = R(x); y = R(y); if (y >= 0 && y < G.length && x >= 0 && x < G[0].length) G[y][x] = ch; };
const blob = (G, cx, cy, rx, ry, ch) => { for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) { const dx = (x + .5 - cx) / rx, dy = (y + .5 - cy) / ry; if (dx * dx + dy * dy <= 1) put(G, x, y, ch); } };
const line = (G, x0, y0, x1, y1, ch, wd = 1) => { const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)))); for (let s = 0; s <= n; s++) { const x = x0 + (x1 - x0) * s / n, y = y0 + (y1 - y0) * s / n; for (let k = 0; k < wd; k++) for (let j = 0; j < wd; j++) put(G, x + k - (wd >> 1), y + j - (wd >> 1), ch); } };
const quad = (G, a, c, b, ch, w0, w1) => { for (let i = 0; i <= 24; i++) { const t = i / 24, u = 1 - t, x = u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], y = u * u * a[1] + 2 * u * t * c[1] + t * t * b[1], wd = Math.max(1, R(w0 + (w1 - w0) * t)); blob(G, x, y, wd / 2, wd / 2, ch); } };
const rows = (G) => G.map((r) => r.join(""));

// The Wayfarer in the air: hood, body stretched out along the flight, the cloak streaming behind (two frames), facing right.
function flyerSprite(k0 = 2) {
  const K = (v) => v * k0, Wd = R(22 * k0), Ht = R(12 * k0);
  const fr = (k) => { const G = grid(Wd, Ht);
    for (let i = 0; i < 6; i++) { const x = K(13.5 - i * 1.6), y = K(3.2 + i * .35 + (i % 2 ? k : -k) * .6); blob(G, x, y, K(1.5 - i * .12), K(.8), "c"); } // the cloak streaming back from the shoulders
    line(G, K(14.5), K(5.5), K(8.5), K(7.5), "#", R(K(2))); // the body, stretched along the flight
    line(G, K(8.5), K(7.2), K(3), K(7.5 + k * .6), "#", 2); line(G, K(8.5), K(8), K(3.5), K(9.4 - k * .6), "d", 2); // legs trailing, one a shade apart
    line(G, K(15), K(5.6), K(20.5), K(4.2), "#", 2); // an arm reaching ahead
    blob(G, K(16.6), K(4.2), K(1.9), K(1.9), "#"); put(G, K(17.6), K(4.4), "e"); // the hood, a glint of face
    for (let y = 0; y < Ht; y++) for (let x = 0; x < Wd; x++) if (G[y][x] === "#" && (y === 0 || G[y - 1][x] === ".")) G[y][x] = "r";
    return rows(G); };
  const crouch = (() => { const G = grid(Wd, Ht); blob(G, K(11), K(4.5), K(2.3), K(2.3), "#"); line(G, K(11), K(6.5), K(10), K(10.5), "#", R(K(2.6))); line(G, K(8.5), K(11), K(13.5), K(11.3), "d", 2); blob(G, K(8), K(8.5), K(2), K(2.6), "c"); return rows(G); })();
  return { anchor: [R(K(11)), Ht - 1], poses: { fly: [fr(0), fr(1)], crouch: [crouch], idle: [crouch] }, key: { "#": "nr1", d: "nr2", c: "am2", r: "cl4", e: "lu2" }, stride: 8, idleFps: 6, speed: 60 };
}
// The bough: drawn back (bent) and snapped forward (loosed), with its cupped leaf; its foot at the anchor.
function boughSprite() {
  const pose = (tip, ctl) => { const G = grid(60, 70), base = [8, 68];
    quad(G, base, ctl, tip, "b", 6, 3); quad(G, [base[0] - 1, base[1]], [ctl[0] - 1, ctl[1]], [tip[0] - 1, tip[1]], "h", 2, 1);
    blob(G, tip[0] + 3, tip[1] - 1, 7, 2.6, "l"); blob(G, tip[0] + 3, tip[1] - 2, 4.5, 1.2, "k"); // the cupped leaf and its hollow
    return rows(G); };
  return { anchor: [8, 68], poses: { bent: [pose([30, 46], [-6, 20])], loosed: [pose([44, 6], [20, 18])], idle: [pose([30, 46], [-6, 20])] }, key: { b: "am1", h: "am2", l: "nr3", k: "fo1" }, stride: 99, idleFps: 1, speed: 999 };
}

// ------------------------------------------------------------------ the two paintings
const leafBlob = (cx, cy, r, n = 10) => Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2, k = 1 + .18 * Math.sin(i * 2.7); return [R(cx + Math.cos(a) * r * k), R(cy + Math.sin(a) * r * .7 * k)]; });
const skyStops = (h) => [[0, "sky0"], [R(h * .16), "sky1"], [R(h * .32), "sky2"], [R(h * .5), "sky3"], [R(h * .66), "sky4"], [R(h * .82), "sky5"], [h, "sky6"]];
function looseScene(P) {
  const canopy = [leafBlob(10, 262, 58), leafBlob(70, 280, 64), leafBlob(140, 270, 60), leafBlob(190, 250, 46), leafBlob(30, 320, 70), leafBlob(120, 330, 80)];
  const near = [leafBlob(-6, 300, 40, 9), leafBlob(186, 310, 44, 9)];
  return { id: "crownSlingLoose", title: "The Crown Sling: loosed", w: W, h: H, period: SLING_SCENE.period, still: .3, palette: P, layers: [
    { id: "sky", kind: "sky", stops: skyStops(H) },
    { kind: "glow", x: R(W * .8), y: R(H * .08), r: R(W * .8), squash: 1.2, tint: "lu1", amounts: [.1, .2, .3], into: ["sky0", "sky1", "sky2", "sky3", "sky4", "sky5", "sky6", "lu0", "lu1", "cl3", "cl4"], only: ["sky"], falloff: 1.4, dither: 1 },
    { id: "cloudsFar", kind: "clouds", area: [0, R(H * .1), W, R(H * .3)], scale: [48, 14], threshold: .52, ramp: ["cl1", "cl2", "cl3", "cl4"], rim: "lu3", light: [.4, -1], lit: .8, speed: 1, tile: W * 2, seed: 51, profile: [0, .5, 1] },
    { id: "canopy", kind: "mass", shapes: canopy, ramp: ["fo0", "fo1", "nr3", "fo2"], rim: "fo3", value: .5, texture: .45, texScale: [3, 3], lit: .5, light: [.4, -1], jag: 2, seed: 52 },
    { id: "bough", kind: "actor", sprite: boughSprite(), path: [{ t: 0, x: 66, y: 252, pose: "bent" }, { t: .42, x: 66, y: 252, pose: "bent" }, { t: .46, x: 66, y: 252, pose: "loosed" }] },
    { id: "wayfarer", kind: "actor", sprite: flyerSprite(), path: [{ t: 0, x: 90, y: 228, pose: "crouch" }, { t: .44, x: 90, y: 228, pose: "crouch" }, { t: .46, x: 104, y: 190, pose: "fly" }, { t: 1.4, x: 200, y: 40, pose: "fly" }] },
    { kind: "particles", area: [60, 150, 90, 110], count: 14, drift: [40, -120], wobble: 4, bob: 3, ramp: ["fo2", "fo3", "nr3"], cycles: 1, spread: 3, seed: 53 },
    { id: "near", kind: "mass", shapes: near, ramp: ["nr0", "nr1", "nr2"], value: .4, texture: .4, texScale: [3, 3], lit: .2, light: [.4, -1], jag: 2, seed: 54 },
  ] };
}
function beyondScene(P) {
  return { id: "crownSlingBeyond", title: "The Crown Sling: the beyond", w: W, h: H, period: SLING_SCENE.period, still: .3, palette: P, layers: [
    { id: "sky", kind: "sky", stops: skyStops(H) },
    { kind: "glow", x: R(W * .85), y: R(H * .05), r: R(W * .9), squash: 1.2, tint: "lu1", amounts: [.08, .18, .28], into: ["sky0", "sky1", "sky2", "sky3", "sky4", "sky5", "sky6", "lu0", "lu1", "cl3", "cl4"], only: ["sky"], falloff: 1.4, dither: 1 },
    { id: "cloudsHigh", kind: "clouds", area: [0, R(H * .04), W, R(H * .3)], scale: [56, 16], threshold: .5, ramp: ["cl1", "cl2", "cl3", "cl4"], rim: "lu3", light: [.4, -1], lit: .8, speed: -8, tile: W * 2, seed: 61, profile: [0, .5, 1] },
    { id: "wayfarer", kind: "actor", sprite: flyerSprite(), path: [{ t: 0, x: -20, y: 230, pose: "fly" }, { t: 1.8, x: 210, y: 120, pose: "fly" }] },
    { kind: "particles", area: [0, R(H * .2), W, R(H * .6)], count: 10, drift: [-W, 0], wobble: 1, bob: 1, ramp: ["lu2", "lu3"], cycles: 3, spread: 2, seed: 62 },
    { id: "cloudsLow", kind: "clouds", area: [0, R(H * .6), W, R(H * .4)], scale: [64, 20], threshold: .46, ramp: ["cl0", "cl1", "cl2", "cl3", "cl4"], rim: "lu2", light: [.4, -1], lit: .8, speed: -14, tile: W * 2, seed: 63, profile: [0, .55, 1] },
  ] };
}
let SEQ = null;
// The flight's sequence (built once): the canopy shot, a cut, the sky shot. No end of its own: main.ts cuts to white.
export function crownSlingSequence() {
  if (SEQ) return SEQ;
  const P = timePalette(SLING_SCENE.palette), scenes = { loose: looseScene(P), beyond: beyondScene(P) };
  SEQ = { id: "crownSlingFlight", title: "The Crown Sling", w: W, h: H, scenes, shots: [
    { scene: "loose", duration: SLING_SCENE.looseMs, camera: "still", key: 700 },
    { scene: "beyond", duration: SLING_SCENE.beyondMs, transition: "cut", camera: "still", key: 900 },
  ] };
  return SEQ;
}
// Compile and paint the opening frame once ahead (main.ts calls this when the wind has been read), so pressing Loose shows the
// scene at once. The engine keeps the compiled sequence; the scratch target is dropped.
export function warmCrownSlingScene() { const st = sequenceStats(crownSlingSequence()); renderSequence(crownSlingSequence(), 0, { width: st.w, height: st.h, data: new Uint8ClampedArray(st.w * st.h * 4) }); return true; }
export const crownSlingSceneMs = () => SLING_SCENE.looseMs + SLING_SCENE.beyondMs + SLING_SCENE.whiteMs;

// ------------------------------------------------------------------ playback
// Over the page: the painting full-screen, the heading over it, a tap skips to the white; then the white veil, then done().
// `work` (the commit: main.ts looseCrownSling) runs once the first frame has been painted, while the opening shot holds still
// (the Wayfarer crouched on the leaf), and the scene's clock is then restarted from that frame, so the load behind it never shows
// as a skipped frame. `work` returns false to abort (the overlay goes and failed() runs). `stats.workMs`: how long it took.
// Returns { stop, skip, stats }. Throws only if the canvas cannot be made (main.ts then falls back to the plain overlay).
export function playCrownSlingScene({ label = "", work = null } = {}, done = () => {}, failed = () => {}) {
  const root = document.createElement("section"), canvas = document.createElement("canvas"), cap = document.createElement("p"), white = document.createElement("div"), started = performance.now();
  root.className = "glimpse"; root.id = "crownSlingScene"; root.setAttribute("aria-label", `The Crown Sling: ${label}`); canvas.setAttribute("role", "img"); canvas.style.imageRendering = "pixelated";
  Object.assign(cap.style, { position: "absolute", left: "0", right: "0", top: "18%", textAlign: "center", font: "bold 26px monospace", color: "#fffbe6", textShadow: "2px 2px 0 #1d2a40", letterSpacing: "2px", margin: "0", pointerEvents: "none" });
  cap.textContent = label;
  Object.assign(white.style, { position: "absolute", inset: "0", background: "#ffffff", opacity: "0", transition: `opacity ${SLING_SCENE.whiteMs}ms linear`, pointerEvents: "none" });
  root.append(canvas, cap, white); document.body.append(root); fitCanvas(canvas);
  let over = false, timer = 0, player = null, worked = !work;
  const stats = { workMs: 0 };
  const finish = () => { if (over) return; over = true; clearTimeout(timer); player?.stop(); root.remove(); done(); };
  const abort = () => { if (over) return; over = true; clearTimeout(timer); player?.stop(); root.remove(); failed(); };
  const toWhite = () => { if (!worked || white.style.opacity === "1") return; player?.stop(); white.style.opacity = "1"; timer = setTimeout(finish, SLING_SCENE.whiteMs); };
  player = createScenePlayer(canvas, crownSlingSequence(), { reducedMotion: false, onEnd: toWhite });
  if (work) requestAnimationFrame(() => requestAnimationFrame(() => { // the first frame is on screen
    const t = performance.now(); let ok = false; try { ok = work() !== false; } catch (error) { console.warn("Crown Sling commit failed", error); }
    stats.workMs = performance.now() - t; worked = true; if (!ok) return abort(); player.seek(0); // the clock starts again from the held first frame
  }));
  root.onclick = () => { if (performance.now() - started > SLING_SCENE.skipAfterMs) toWhite(); };
  return { stop: finish, skip: toWhite, stats };
}
