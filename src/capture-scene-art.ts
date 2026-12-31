// Capture scenes, the paintings (Tim, 2026-12-30/31; rules in capture-scenes.ts, the player in capture-scene-run.ts). Each scene is
// a pixel sequence (pixel-scene.ts renderSequence) of a few shots over paintings made here: a 180x320 frame, one palette a scene,
// static masses for the ground, the engine's living layers for the weather, and `vector` layers for the creatures, keyed on the
// story clock so a beast moves, turns and grows exactly the same every time. Every scene ends on a strong shot and the creature's
// name.
//
// Calm versions (Reduced Motion and Safe Mode, which the game reads as one; main.ts passes `calm`): the player draws one still a shot
// (pixel-scene.ts reduced motion), and a calm sequence is built without anything that could flash or strobe: no lightning bolts, no
// sequence flashes, no meteors, no shaking camera, no bursts of light. Its shots' keyframes are chosen to be the scene's best stills.
// Full versions keep every bright event inside the engine's photosensitivity limits (pixel-scene.ts FLASH_LIMITS: at most three
// brief flashes a sequence, two in any second): the Lightning Giant's three strikes light the sky only (never the whole frame, so
// the Giant stands black against it), each for CAPTURE_FLASH.duration ms, and its bolts last no longer (tests hold both).
//
// Bounded: at most a handful of shots and layers a scene, vector shapes within the engine's caps, paintings and sequences built once
// (captureSequence caches them; the engine caches each painting's static layers), nothing allocated per frame by this module.
// Deterministic: no random numbers; every seed is a constant here. Original designs: each creature as this game draws it.
import { wayfarerSprite } from "./pixel-figures.ts";

const R = Math.round, f = Object.freeze;
export const CAPTURE_VIEW = f({ w: 180, h: 320 });
// The bright events of a full scene: the most there may be, and how long a bolt is drawn (never longer than its flash).
export const CAPTURE_FLASH = f({ bolt: .2, duration: 200 });

// ------------------------------------------------------------------ small builders
const ell = (cx, cy, rx, ry, n = 18, turn = 0) => Array.from({ length: n }, (_, i) => { const t = turn + i / n * Math.PI * 2; return [+(cx + Math.cos(t) * rx).toFixed(2), +(cy + Math.sin(t) * ry).toFixed(2)]; });
// An almond (an eye, a leaf): pointed at both ends.
const almond = (rx, ry, n = 16) => Array.from({ length: n }, (_, i) => { const t = i / n * Math.PI * 2, k = Math.abs(Math.sin(t)) ** .6; return [+(Math.cos(t) * rx).toFixed(2), +(Math.sin(t) * ry * k).toFixed(2)]; });
// Keys that rock a value about its rest: n swings of `amp` from t0 to t1 (a tree in a gust, a tail, a heaving flank).
function rock(name, base, amp, t0, t1, n, settle = true) {
  const out = [{ t: t0, [name]: base }];
  for (let i = 1; i <= n; i++) out.push({ t: +(t0 + (t1 - t0) * i / (n + (settle ? 1 : 0))).toFixed(3), [name]: +(base + amp * (i % 2 ? 1 : -1) * (settle ? 1 - (i - 1) / (n + 1) * .5 : 1)).toFixed(3) });
  if (settle) out.push({ t: t1, [name]: base });
  return out;
}
// Merge key lists (several values keyed at once) into one list sorted by time; keys at the same time merge.
function keys(...lists) {
  const m = new Map(); for (const L of lists) for (const k of L) m.set(k.t, { ...(m.get(k.t) || {}), ...k });
  return [...m.values()].sort((a, b) => a.t - b.t);
}
// A band along a polyline [[x, y], ...], `w0` wide at its start and `w1` at its end (a tail, a neck, an arm, a trunk).
function band(pts, w0, w1 = w0) {
  const L = [], Rt = [], n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1, k = n > 1 ? i / (n - 1) : 0, hw = (w0 + (w1 - w0) * k) / 2;
    L.push([+(pts[i][0] - dy / d * hw).toFixed(2), +(pts[i][1] + dx / d * hw).toFixed(2)]); Rt.push([+(pts[i][0] + dy / d * hw).toFixed(2), +(pts[i][1] - dx / d * hw).toFixed(2)]);
  }
  return L.concat(Rt.reverse());
}
// Points moved by (dx, dy) and scaled by k about the origin (a shape's parts laid about its place).
const shift = (pts, dx, dy, k = 1) => pts.map(([x, y]) => [+(x * k + dx).toFixed(2), +(y * k + dy).toFixed(2)]);
// A bat-like wing about its shoulder (0, 0): `span` long, `dir` 1 to the right, -1 to the left. The arm runs out and up to the wrist;
// `fingers` bones fan from the wrist, the membrane scalloped between their tips back to the flank.
function wing(span, dir, fill, bone, { lift = .55, fingers = 3, droop = .45 } = {}) {
  const P = (x, y) => [+(dir * x * span).toFixed(2), +(y * span).toFixed(2)], elbow = P(.28, -lift * .85), wrist = P(.52, -lift);
  const tips = Array.from({ length: fingers + 1 }, (_, i) => { const k = i / fingers; return P(1 - k * .62, -lift * .7 + (droop + lift * .5) * k); });
  const membrane = [[0, 0], elbow, wrist, tips[0]];
  for (let i = 1; i < tips.length; i++) { const a = tips[i - 1], b = tips[i], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, wx = wrist[0] - mx, wy = wrist[1] - my;
    membrane.push([+(mx + wx * .18).toFixed(2), +(my + wy * .18).toFixed(2)], b); }
  membrane.push(P(.12, .3));
  return { membrane, bones: [[[0, 0], elbow, wrist], ...tips.map((t) => [wrist, t])], fill, bone };
}
const wingShapes = (W, x, y, rotKeys, extra = {}) => [
  { shape: "poly", points: W.membrane, x, y, fill: W.fill, stroke: W.bone, keys: rotKeys, ...extra },
  ...W.bones.map((b) => ({ shape: "poly", open: true, points: b, x, y, stroke: W.bone, keys: rotKeys, ...extra })),
];
// A vector layer drawn in plain screen pixels (no tilt), in an `area` so its repaint is bounded.
const plane = (id, area, shapes, extra = {}) => ({ id, kind: "vector", area, view: { x: 0, y: 0, scale: 1, squash: 1, up: 0 }, shapes, ...extra });
// A rock mass with sensible defaults.
const rockMass = (id, points, ramp, extra = {}) => ({ id, kind: "mass", points, ramp, value: .35, texture: .3, texScale: [5, 7], lit: .35, light: [.4, -1], jag: 1.6, ...extra });
// The name, last: tracked capitals on a soft band near the foot of the frame.
const NAME_STYLE = { band: .6, track: 1, size: 1 };
function nameCaption(text, at, y = 290) { return { text: text.toUpperCase(), at, y, style: "name" }; }
// A capture sequence: the 180x320 frame, the scenes it paints from, its shots, a fade out.
function seqOf(id, title, scenes, shots, { color = "tx", shadow = "ink", end = { kind: "fade", duration: 800 } } = {}) {
  return { id: `capture:${id}`, title, ...CAPTURE_VIEW, scenes, caption: { color, shadow, band: .55 }, captionStyles: { name: { color, shadow, ...NAME_STYLE } }, end, shots };
}

// ------------------------------------------------------------------ the Doom Chaser (Tim): the mouth of a deep cave, far off and big,
// rubble strewn round it. The ground shakes; then, at the back of the dark, purple dragon eyes open.
const DOOM_PALETTE = {
  ink: "#040308", cv0: "#08070d", cv1: "#0e0c15", cv2: "#15121d",
  sk0: "#1a1722", sk1: "#252030", sk2: "#342c40", sk3: "#4a3f55", sk4: "#62546a", sk5: "#7c6c80",
  rk0: "#110f16", rk1: "#1b1822", rk2: "#26222e", rk3: "#35303d", rk4: "#4a4352", rk5: "#615868", rim: "#7f7486",
  ds0: "#5a5060", ds1: "#8a7e8c",
  ey0: "#2c0c4a", ey1: "#5a1c94", ey2: "#9246f0", ey3: "#c890ff", ey4: "#f6e8ff",
  tx: "#ece2f4",
};
const DOOM_ROCK = ["rk0", "rk1", "rk2", "rk3", "rk4"];
// The eyes: two slanted almonds with slit pupils, opened by the layer's view squash (0: shut, 1: open).
// t0..t1: the story seconds they open over (a flicker half open first, then wide).
function doomEyes(cx, cy, gap, size, t0, t1, extra = {}) {
  const seen = [{ t: 0, alpha: 0 }, { t: t0, alpha: 0 }, { t: t0 + .12, alpha: 1 }];
  const eye = (dx, tilt) => [
    { shape: "poly", points: almond(size, size * .42), x: cx + dx, y: 0, rot: tilt, fill: "ey2", stroke: "ey1", keys: seen },
    { shape: "poly", points: almond(size * .62, size * .26), x: cx + dx, y: -size * .04, rot: tilt, fill: "ey3", keys: seen },
    { shape: "poly", points: almond(size * .13, size * .4, 10), x: cx + dx + (dx < 0 ? 1 : -1) * size * .06, y: 0, rot: 0, fill: "ink", keys: seen },
    { shape: "circle", r: Math.max(.6, size * .08), x: cx + dx - size * .3, y: -size * .12, fill: "ey4", keys: seen },
  ];
  const k = t1 - t0, open = [{ t: t0, squash: .05 }, { t: t0 + k * .3, squash: .22 }, { t: t0 + k * .5, squash: .14 }, { t: t1, squash: 1 }];
  return { kind: "vector", view: { x: 0, y: cy, scale: 1, squash: .05, up: 0 }, keys: open, shapes: [...eye(-gap, .22), ...eye(gap, -.22)], ...extra };
}
function doomMouthScene(calm) {
  const w = 196, h = 340, my = 252;
  const arch = [[58, my], [60, 228], [64, 206], [72, 186], [82, 170], [96, 160], [108, 158], [122, 164], [132, 176], [140, 196], [144, 222], [146, my]];
  return {
    id: "doomMouth", w, h, period: 12, still: .3, seed: 7101, palette: DOOM_PALETTE,
    layers: [
      { id: "sky", kind: "sky", stops: [[0, "sk0"], [36, "sk1"], [70, "sk2"], [96, "sk3"], [118, "sk4"]] },
      { id: "clouds", kind: "clouds", area: [0, 6, w, 64], scale: [44, 12], threshold: .52, ramp: ["sk1", "sk2", "sk3"], rim: "sk4", light: [.3, -1], lit: .5, speed: 1, tile: w * 2, seed: 11 },
      { id: "far", kind: "mass", points: [[-8, 112], [30, 100], [62, 108], [96, 94], [130, 104], [168, 90], [w + 8, 100], [w + 8, 200], [-8, 200]], ramp: ["sk2", "sk3", "sk4"], value: .45, texture: .1, lit: .2, jag: 2.2, seed: 12 },
      // the dark inside, deepest in the middle
      { id: "inside", kind: "mass", points: arch.concat([[146, my + 4], [58, my + 4]]), ramp: ["ink", "cv0", "cv1", "cv2"], value: .5, texture: .1, texScale: [8, 6], lit: .6, light: [0, -1], litDepth: 6, jag: 1.4, jagStep: 4, fade: [[160, 200, .5], [236, 256, -.25]], seed: 13 },
      // the cliff the cave goes into: high in the middle, its shoulders falling away to the canyon's walls
      { id: "cliff", kind: "mass", points: [[18, 252], [24, 196], [36, 150], [52, 124], [74, 112], [100, 104], [126, 110], [150, 122], [166, 146], [176, 190], [182, 252]], holes: [arch], holeJag: 2.5,
        ramp: DOOM_ROCK, rim: "rim", value: .4, texture: .3, texScale: [3, 14], lit: .45, light: [-.5, -1], litDepth: 5, strata: 1, jag: 2.8, jagStep: 5, fade: [[110, 150, -.15], [200, 252, .25]], seed: 14 },
      // the mouth's own throat: a darker band of rock just inside the edge, so the dark goes back and back
      { id: "throat", kind: "mass", points: [[64, my], [66, 224], [72, 202], [82, 184], [96, 172], [108, 170], [120, 176], [130, 190], [136, 210], [139, 232], [140, my], [132, my], [128, 214], [118, 190], [104, 184], [90, 190], [78, 210], [72, my]],
        ramp: ["cv1", "cv2", "rk0", "rk1"], value: .4, texture: .3, texScale: [2, 6], lit: .3, light: [-.5, -1], jag: 1.6, jagStep: 3, fade: [200, 252, .3], seed: 25 },
      // the canyon's walls either side, nearer and darker
      { id: "wallL", kind: "mass", points: [[-8, 60], [14, 84], [30, 132], [40, 190], [44, 250], [30, 290], [-8, 300]], ramp: DOOM_ROCK, rim: "rk4", value: .25, texture: .3, texScale: [3, 16], lit: .3, light: [1, -.4], strata: 1.2, jag: 3, jagStep: 6, fade: [200, 300, .3], seed: 18 },
      { id: "wallR", kind: "mass", points: [[w + 8, 48], [180, 76], [168, 128], [160, 196], [158, 252], [170, 286], [w + 8, 296]], ramp: DOOM_ROCK, rim: "rk3", value: .2, texture: .3, texScale: [3, 16], lit: .25, light: [-1, -.4], strata: 1.2, jag: 3, jagStep: 6, fade: [200, 300, .3], seed: 19 },
      // the canyon floor running up to the mouth
      { id: "floor", kind: "mass", points: [[-8, 262], [40, 252], [80, 251], [130, 251], [170, 254], [w + 8, 262], [w + 8, h + 8], [-8, h + 8]], ramp: ["rk1", "rk2", "rk3", "rk4"], value: .5, texture: .25, texScale: [9, 2], lit: .2, jag: .8, fade: [[250, 270, -.2], [290, 340, .35]], seed: 20 },
      // rubble: small at the mouth, big in front
      { id: "rubble", kind: "mass", shapes: [ell(8, 316, 30, 22, 10), ell(58, 324, 22, 13, 9), ell(150, 322, 26, 14, 9), ell(194, 306, 24, 20, 8), ell(108, 334, 34, 10, 10), ell(30, 268, 14, 10, 8), ell(172, 272, 16, 10, 8), ell(20, 258, 8, 8, 7), ell(186, 262, 9, 9, 7), ell(70, 290, 7, 4, 6), ell(132, 286, 8, 5, 6), ell(112, 300, 5, 3, 6), ell(88, 312, 6, 4, 6), ell(40, 288, 9, 6, 7), ell(168, 292, 10, 6, 7), ell(80, 262, 5, 3, 6), ell(128, 263, 6, 3, 6), ell(100, 270, 4, 2, 6), ell(56, 270, 6, 4, 6), ell(150, 270, 5, 3, 6), ell(26, 304, 6, 4, 6), ell(178, 300, 5, 4, 6)],
        ramp: DOOM_ROCK, rim: "rk5", value: .45, texture: .4, texScale: [3, 3], lit: .5, light: [-.4, -1], jag: 2, jagStep: 3, seed: 15 },
      { kind: "particles", area: [30, 236, w - 60, 40], count: 16, drift: [12, -8], wobble: 3, bob: 1, ramp: ["ds0", "ds1"], cycles: 1, spread: 2, seed: 16 },
      // at the back of the dark, far off, two small eyes open (on the story clock, at the end of the shake)
      { kind: "glow", x: 102, y: 214, r: 34, squash: 1.6, tint: "ey1", amounts: [.12, .24], into: ["ink", "cv0", "cv1", "cv2", "ey0", "ey1"], only: ["inside"], falloff: 1.4, rise: [3.1, 4] },
      doomEyes(102, 214, 6, 4, 3.1, 3.8, { area: [86, 206, 34, 16] }),
    ],
  };
}
// Closer: the dark of the mouth fills the frame, the lip and the rubble at its edges; the eyes open large and the cave glows violet.
function doomDeepScene(calm) {
  const w = 180, h = 320;
  return {
    id: "doomDeep", w, h, period: 12, still: .4, seed: 7102, palette: DOOM_PALETTE,
    layers: [
      { id: "dark", kind: "sky", stops: [[0, "cv1"], [60, "cv0"], [140, "ink"], [220, "ink"], [300, "cv0"]] },
      // the back wall's shapes, just seen once the eyes light it
      { id: "back", kind: "mass", shapes: [[[-8, 210], [30, 170], [60, 190], [76, 230], [40, 260], [-8, 270]], [[w + 8, 196], [150, 168], [122, 186], [110, 228], [146, 256], [w + 8, 262]], [[50, 290], [90, 270], [130, 290], [130, h + 8], [50, h + 8]]],
        ramp: ["ink", "cv0", "cv1", "cv2"], value: .35, texture: .3, texScale: [4, 6], lit: .4, light: [0, -1], jag: 2, seed: 21 },
      { id: "lip", kind: "mass", shapes: [[[-8, -8], [w + 8, -8], [w + 8, 44], [150, 30], [120, 40], [90, 26], [56, 42], [24, 30], [-8, 48]], [[-8, 60], [22, 90], [30, 160], [18, 240], [26, h + 8], [-8, h + 8]], [[w + 8, 70], [158, 110], [152, 190], [164, 260], [154, h + 8], [w + 8, h + 8]]],
        ramp: DOOM_ROCK, rim: "rk5", value: .3, texture: .35, texScale: [4, 10], lit: .4, light: [.3, -.8], strata: .6, jag: 3, jagStep: 6, fade: [0, 320, .2], seed: 22 },
      { id: "rubble", kind: "mass", shapes: [ell(24, 306, 30, 18, 9), ell(158, 312, 30, 16, 9), ell(92, 326, 44, 14, 10), ell(54, 296, 10, 7, 7), ell(128, 298, 9, 6, 7)], ramp: DOOM_ROCK, rim: "rk4", value: .3, texture: .4, texScale: [3, 3], lit: .4, jag: 2.4, jagStep: 3, seed: 23 },
      { kind: "particles", area: [30, 120, 120, 150], count: 14, drift: [8, -10], wobble: 2, bob: 1, ramp: ["rk3", "ds0"], cycles: 1, spread: 2, seed: 24 },
      // the eyes' light on the back wall and the floor: up as they open (shot time 1.0 s on)
      { kind: "glow", x: 90, y: 200, r: 96, squash: 1.3, tint: "ey1", amounts: [.12, .24, .36], into: ["ink", "cv0", "cv1", "cv2", "rk0", "rk1", "rk2", "rk3", "ey0", "ey1"], only: ["back", "dark", "rubble"], falloff: 1.5, rise: [1.2, 2.6], ...(calm ? {} : { pulse: .08, pulseK: 2 }) },
      { kind: "glow", x: 90, y: 200, r: 30, squash: 1.2, tint: "ey2", amounts: [.15, .3], into: ["ink", "cv0", "cv1", "cv2", "ey0", "ey1", "ey2"], only: ["dark", "back"], falloff: 1.2, rise: [1.4, 2.4] },
      doomEyes(90, 200, 22, 14, 1, 2.3, { area: [50, 180, 80, 40] }),
    ],
  };
}
function doomSequence(calm) {
  const mouth = doomMouthScene(calm), deep = doomDeepScene(calm);
  return seqOf("doomChaser", "The Doom Chaser", { mouth, deep }, [
    { scene: "mouth", duration: 4400, transition: { kind: "fade", duration: 900 }, camera: calm ? { from: [8, 10], to: [8, 10] } : { from: [8, 14], to: [8, 8], ease: "linear", shake: 2, shakeAt: [900, 2900] }, key: 3950 },
    { scene: "deep", duration: 4600, transition: { kind: "fade", duration: 700 }, camera: "still", key: 4000, captions: [nameCaption("The Doom Chaser", [2300, 4600])] },
  ]);
}


// ------------------------------------------------------------------ the Crimson Tyrant (Tim): a dragon posed at the top of an erupting
// volcano, curled round its rim, its wings half lifted as if it might rise; seen from the air, the camera sinking toward it.
const TYRANT_PALETTE = {
  ink: "#070304", sk0: "#120507", sk1: "#22090a", sk2: "#3a100d", sk3: "#5c1a10", sk4: "#842a12", sk5: "#b04618",
  as0: "#1a0d0e", as1: "#2b1617", as2: "#412222", as3: "#5a302c", as4: "#7a4434",
  rk0: "#0b0607", rk1: "#150c0c", rk2: "#221212", rk3: "#321a17", rk4: "#48261e", rim: "#8a4422",
  la0: "#5a0e06", la1: "#a8240a", la2: "#e05a12", la3: "#ffa63a", la4: "#fff0b4",
  dr0: "#2e0605", dr1: "#5a0f0b", dr2: "#a8221a", dr3: "#d2452e", dr4: "#e09a4a", dm0: "#4a0c09", dm1: "#7a1410", dh: "#241612", dy: "#ffd24a",
  tx: "#fbe8d8",
};
const TY_ROCK = ["rk0", "rk1", "rk2", "rk3", "rk4"];
// A vertical bob as keys of absolute y about `base` ([[t, dy], ...]).
const bobY = (base, offs) => offs.map(([t, dy]) => ({ t, y: base + dy }));
function tyrantDragon(cx, cy, calm) {
  // wings: a slow half lift and settle; the body rises a little with them (held in the calm version)
  const BOB = calm ? [] : [[0, 0], [3.2, 0], [4.4, -3], [5.8, -2], [7.6, -4]];
  const lift = calm ? [] : [{ t: 0, rot: 0 }, { t: 2.4, rot: 0 }, { t: 3.6, rot: -.32 }, { t: 4.6, rot: -.2 }, { t: 5.8, rot: -.36 }, { t: 7.6, rot: -.3 }];
  const liftR = lift.map((k) => ({ ...k, rot: -k.rot * .8 }));
  const at = (dx, dy) => [cx + dx, cy + dy];
  const WF = wing(64, -1, "dm0", "dr0", { lift: .85, droop: .3 }), WN = wing(72, 1, "dm1", "dr0", { lift: .95, droop: .25 });
  const body = [at(-30, 6), at(-26, -4), at(-12, -10), at(6, -14), at(18, -12), at(26, -4), at(24, 8), at(10, 13), at(-12, 13), at(-26, 11)];
  const neckLine = [at(18, -8), at(26, -20), at(26, -32), at(22, -42), at(26, -52), at(34, -58)];
  const neck = band(neckLine, 15, 8), throat = band(neckLine.map(([x, y]) => [x + 3, y + 2]).slice(0, 5), 6, 3);
  const tail = band([at(-26, 6), at(-44, 14), at(-58, 28), at(-56, 44), at(-40, 54), at(-22, 56), at(-8, 52)], 12, 2);
  const head = [[0, -2], [8, -6], [18, -5], [28, -2], [30, 1], [20, 3], [26, 6], [14, 7], [4, 6], [-2, 3]];
  const P = (pts, fill, stroke) => ({ shape: "poly", points: pts, fill, stroke, keys: bobY(0, BOB) });
  const hx = cx + 32, hy = cy - 60, hk = keys(bobY(hy, BOB), calm ? [] : [{ t: 0, rot: -.2 }, { t: 4.4, rot: -.2 }, { t: 5.4, rot: -.5 }, { t: 7.6, rot: -.45 }]);
  return [
    ...wingShapes(WF, cx - 6, cy - 10, keys(lift, bobY(cy - 10, BOB))),
    P(tail, "dr1", "dr0"),
    ...[[-38, 12], [-52, 24], [-56, 38]].map(([dx, dy]) => P(shift([[-3, 0], [0, -5], [3, 0]], cx + dx, cy + dy), "dh", null)),
    P(body, "dr2", "dr0"),
    P([at(-22, 9), at(-6, 11), at(14, 9), at(20, 4), at(8, 8), at(-10, 8)], "dr4", null),
    ...wingShapes(WN, cx + 8, cy - 12, keys(liftR, bobY(cy - 12, BOB))),
    P(neck, "dr2", "dr0"),
    P(throat, "dr4", null),
    { shape: "poly", points: head, x: hx, y: hy, rot: -.2, fill: "dr2", stroke: "dr0", keys: hk },
    { shape: "poly", open: true, points: [[4, -4], [-4, -10], [-12, -12]], x: hx, y: hy, rot: -.2, stroke: "dh", keys: hk },
    { shape: "poly", open: true, points: [[9, -5], [4, -11], [-2, -14]], x: hx, y: hy, rot: -.2, stroke: "dh", keys: hk },
    { shape: "poly", points: [[14, -4], [18, -4], [16, -2]], x: hx, y: hy, rot: -.2, fill: "dy", keys: hk },
    // forelegs gripping the rim, a hind leg on the slope
    P(band([at(16, 6), at(22, 14), at(26, 22)], 7, 4), "dr1", "dr0"),
    P(band([at(-18, 8), at(-24, 16), at(-22, 24)], 8, 4), "dr1", "dr0"),
  ];
}
function tyrantScene(calm) {
  const w = 200, h = 420, rimY = 262, cx = 104;
  const cone = [[-12, h + 8], [-12, 380], [30, 340], [62, 300], [80, rimY + 6], [cx - 26, rimY], [cx, rimY + 4], [cx + 26, rimY - 1], [128, rimY + 6], [146, 302], [176, 344], [w + 12, 372], [w + 12, h + 8]];
  return {
    id: "tyrantPeak", w, h, period: 8, still: .4, seed: 7201, palette: TYRANT_PALETTE,
    layers: [
      { id: "sky", kind: "sky", stops: [[0, "sk0"], [60, "sk1"], [130, "sk2"], [200, "sk3"], [250, "sk4"], [300, "sk5"]] },
      { id: "ash", kind: "clouds", area: [0, 20, w, 120], scale: [56, 16], threshold: .46, ramp: ["as0", "as1", "as2", "as3"], rim: "as4", light: [0, 1], lit: .6, speed: 1, tile: w * 2, seed: 31 },
      { id: "ash2", kind: "clouds", area: [0, 150, w, 70], scale: [40, 12], threshold: .55, ramp: ["as1", "as2", "as3"], rim: "as4", light: [0, 1], lit: .6, speed: -1, tile: w * 2, seed: 32 },
      // the far ranges, low and hazed red
      { id: "far", kind: "mass", points: [[-8, 330], [24, 312], [50, 322], [170, 318], [196, 306], [w + 8, 316], [w + 8, h + 8], [-8, h + 8]], ramp: ["sk2", "sk3", "sk4"], value: .4, texture: .1, jag: 2, seed: 33 },
      { id: "cone", kind: "mass", points: cone, ramp: TY_ROCK, rim: "rim", value: .38, texture: .35, texScale: [3, 9], lit: .45, light: [.2, -1], strata: .8, jag: 2.2, jagStep: 4, fade: [rimY, h, .3], seed: 34 },
      // the crater's glow and the lava running down
      { id: "crater", kind: "mass", points: [[cx - 24, rimY + 1], [cx - 10, rimY - 3], [cx + 12, rimY - 4], [cx + 24, rimY], [cx + 8, rimY + 3], [cx - 12, rimY + 3]], ramp: ["la1", "la2", "la3", "la4"], value: .7, texture: .4, texScale: [3, 2], lit: .2, jag: .6, seed: 35 },
      { kind: "water", x: cx - 16, y0: rimY + 3, y1: 300, w0: 2, w1: 4, lean: -14, ramp: ["la0", "la1", "la2", "la3"], streak: 6, cycles: 2, seed: 36 },
      { kind: "water", x: cx - 30, y0: 299, y1: 372, w0: 4, w1: 6, lean: -22, ramp: ["la0", "la1", "la2", "la3"], streak: 6, cycles: 2, seed: 41 },
      { kind: "water", x: cx + 18, y0: rimY + 2, y1: 330, w0: 2, w1: 4, lean: 22, ramp: ["la0", "la1", "la2", "la3"], streak: 5, cycles: 2, seed: 37 },
      // the plume: smoke rolling up, embers flung up through it
      { kind: "mist", area: [cx - 40, 120, 80, 130], count: 12, puffs: 5, r: [12, 22], drift: [6, -60], tint: "as0", amounts: [.25, .5, .75], into: ["ink", "sk0", "sk1", "sk2", "sk3", "as0", "as1", "as2", "as3"], alpha: .8, gain: 1.1, seed: 39 },
      { kind: "glow", x: cx, y: rimY - 30, r: 110, squash: 1.1, tint: "la2", amounts: [.1, .2, .3], into: ["sk2", "sk3", "sk4", "sk5", "as1", "as2", "as3", "as4", "rk2", "rk3", "rk4", "rim", "la1", "la2"], only: ["sky", "ash", "ash2", "cone"], falloff: 1.6, ...(calm ? {} : { pulse: .12, pulseK: 3 }) },
      { id: "dragon", ...plane("dragon", [0, 120, w, 170], tyrantDragon(cx - 4, rimY - 12, calm)) },
      // lava light on its belly and the undersides of its wings
      { kind: "glow", x: cx, y: rimY + 10, r: 70, squash: 1.2, tint: "la3", amounts: [.15, .3, .45], into: ["dr0", "dr1", "dr2", "dr3", "dr4", "dm0", "dm1", "la2", "la3"], only: ["dragon"], falloff: 1.4, rim: 1, ...(calm ? {} : { flicker: .15, flickerK: [5, 9] }) },
      { kind: "particles", area: [cx - 30, 150, 60, 110], count: calm ? 18 : 40, drift: [10, -90], wobble: 4, bob: 2, ramp: ["la1", "la2", "la3", "la4"], cycles: 2, spread: 2, seed: 40 },
    ],
  };
}
function tyrantSequence(calm) {
  const peak = tyrantScene(calm);
  return seqOf("crimsonTyrant", "The Crimson Tyrant", { peak }, [
    { scene: "peak", duration: 3600, transition: { kind: "fade", duration: 900 }, camera: { from: [10, 10], to: [10, 60], ease: "linear" }, key: 2600 },
    { scene: "peak", duration: 4600, sceneAt: 3600, camera: { from: [10, 60], to: [10, 92], ease: "out" }, key: 3600, captions: [nameCaption("The Crimson Tyrant", [1500, 4600])] },
  ]);
}


// ------------------------------------------------------------------ the Lightning Giant (Tim): a dark night under a storm cloud.
// Lightning cracks the sky; something huge whips past, side to side, too fast to see. Then dark and calm, and the view (her own eyes)
// looks left, right, and slowly forward. Lightning strikes: the Giant stands there with its mace raised, the bolt on its tip, black
// against the lit sky. The calm version: the storm without a bolt or a flash, then the Giant standing in the rain, its mace's coil
// glowing steadily.
const GIANT_PALETTE = {
  ink: "#030407", sk0: "#06080f", sk1: "#0a0e18", sk2: "#101624", sk3: "#182034", sk4: "#222c44", sk5: "#313d58",
  cl0: "#0c1019", cl1: "#131a28", cl2: "#1c2436", cl3: "#29334a", cl4: "#3e4a66",
  rk0: "#040509", rk1: "#090b12", rk2: "#10131c", rk3: "#181c28", gr0: "#08100e", gr1: "#0e1c18", gr2: "#162a24",
  ra0: "#26314a", ra1: "#46567a", ar0: "#07080d", ar1: "#10131c", ar2: "#1e2330", ar3: "#3a4560",
  bo0: "#4a6cff", bo1: "#a8c0ff", bo2: "#f2f6ff", cg0: "#2a4cff", cg1: "#7aa8ff", tx: "#e2ebff",
};
// The three strikes: [story s] (each one of the sequence's flashes) and where its bolt runs.
const GIANT_STRIKES = f([f({ t: 1, from: [70, -6], to: [52, 120] }), f({ t: 2.6, from: [236, -6], to: [262, 130] }), f({ t: 7.9, from: [170, -8], to: [176, 22] })]);
const GIANT_SHOTS = f({ storm: 2200, past: 1600, left: 1100, right: 1300, front: 1400, strike: 3400 });
function boltPoints(from, to, seed, jag = 9) {
  const pts = [from], n = Math.max(4, Math.round((to[1] - from[1]) / 12));
  for (let i = 1; i < n; i++) { const k = i / n, j = (((seed * 7919 + i * 104729) % 97) / 97 - .5) * jag; pts.push([+(from[0] + (to[0] - from[0]) * k + j).toFixed(1), +(from[1] + (to[1] - from[1]) * k).toFixed(1)]); }
  pts.push(to); return pts;
}
function giantShapes(reveal) {
  const seen = reveal == null ? [] : [{ t: 0, alpha: 0 }, { t: reveal, alpha: 0 }, { t: reveal + .005, alpha: 1 }];
  const S = (pts, fill, stroke = "ar1") => ({ shape: "poly", points: pts, fill, stroke, keys: seen });
  const B = (line, w0, w1, fill = "ar1") => S(band(line, w0, w1), fill);
  return [
    B([[140, 170], [134, 200], [132, 232]], 15, 10), B([[160, 170], [168, 202], [170, 232]], 15, 10),
    S([[124, 236], [140, 236], [142, 228], [126, 228]], "ar1"), S([[162, 236], [180, 236], [178, 228], [164, 228]], "ar1"),
    S([[132, 158], [168, 158], [164, 178], [136, 178]], "ar1"),
    S([[120, 112], [180, 110], [174, 148], [162, 164], [138, 164], [126, 150]], "ar0"),
    S([[132, 124], [168, 123], [164, 140], [136, 141]], "ar1"),
    S([[112, 108], [130, 102], [134, 120], [118, 126]], "ar1"), S([[170, 102], [190, 106], [186, 124], [168, 120]], "ar1"),
    S([[142, 94], [158, 94], [161, 110], [139, 110]], "ar1"),
    { shape: "poly", open: true, points: [[144, 102], [156, 102]], stroke: "cg1", keys: seen },
    // the empty shoulder: a torn stump
    S([[112, 116], [104, 120], [108, 126], [102, 130], [112, 132], [116, 124]], "ar0"),
    // the raised arm and the Tesla mace
    B([[182, 112], [194, 90], [182, 64]], 13, 9),
    { shape: "poly", open: true, points: [[182, 66], [178, 30]], stroke: "ar3", keys: seen },
    { shape: "poly", open: true, points: [[183, 66], [179, 30]], stroke: "ar2", keys: seen },
    { shape: "ball", x: 178, y: 26, r: 7, ramp: ["ar0", "ar1", "ar2", "ar3"], keys: seen },
    { shape: "circle", x: 178, y: 26, r: 10, stroke: "cg0", keys: seen },
    { shape: "circle", x: 178, y: 26, r: 2, fill: "cg1", keys: seen },
  ];
}
function giantScene(calm) {
  const w = 300, h = 320, hz = 236;
  const strikes = calm ? [] : GIANT_STRIKES;
  const bolts = strikes.flatMap((B, i) => { const pts = boltPoints(B.from, B.to, i + 3), k = [{ t: 0, alpha: 0 }, { t: B.t - .01, alpha: 0 }, { t: B.t, alpha: 1 }, { t: B.t + CAPTURE_FLASH.bolt * .6, alpha: 1 }, { t: B.t + CAPTURE_FLASH.bolt, alpha: 0 }];
    return [-2, 2, -1, 1].map((dx) => ({ shape: "poly", open: true, points: shift(pts, dx, 0), stroke: Math.abs(dx) > 1 ? "bo0" : "bo1", keys: k })).concat([{ shape: "poly", open: true, points: pts, stroke: "bo2", keys: k }]); });
  // the things that whip past: a dark smear and its fading tail, crossing the frame in a third of a second
  const streak = (dir, k) => [[-dir * 60 * k, 0], [0, -9 * k], [dir * 12 * k, -5 * k], [dir * 16 * k, 0], [dir * 12 * k, 5 * k], [0, 9 * k]];
  const smear = (t, y, dir, x0, x1) => [0, 1, 2].map((i) => ({ shape: "poly", points: streak(dir, 1 - i * .25), x: x0, y: y + i * 3, fill: i ? "cl3" : "cl4", alpha: 0,
    keys: [{ t: t - .01, alpha: 0, x: x0 - dir * i * 22 }, { t, alpha: .7 - i * .2, x: x0 - dir * i * 22 }, { t: t + .3, alpha: .7 - i * .2, x: x1 - dir * i * 22 }, { t: t + .32, alpha: 0, x: x1 - dir * i * 22 }] }));
  const lit = (B, i) => ({ kind: "glow", x: B.to[0], y: 30, r: 300, squash: .8, tint: "bo1", amounts: [.2, .4, .6], into: ["sk1", "sk2", "sk3", "sk4", "sk5", "cl1", "cl2", "cl3", "cl4", "bo0", "bo1"], only: ["sky", "cloudsA", "cloudsB"], falloff: .8, rise: [B.t, B.t + .02], fall: [B.t + .05, B.t + CAPTURE_FLASH.duration / 1000], seed: i });
  const reveal = calm ? 3 : GIANT_STRIKES[2].t;
  return {
    id: "giantStorm", w, h, period: 12, still: .3, seed: 7301, palette: GIANT_PALETTE,
    layers: [
      { id: "sky", kind: "sky", stops: [[0, "ink"], [50, "sk0"], [120, "sk1"], [180, "sk2"], [226, "sk3"]] },
      { id: "cloudsA", kind: "clouds", area: [0, 0, w, 110], scale: [60, 18], threshold: .42, ramp: ["cl0", "cl1", "cl2", "cl3"], rim: "cl4", light: [0, 1], lit: .5, speed: 1, tile: w * 2, seed: 51 },
      { id: "cloudsB", kind: "clouds", area: [0, 96, w, 80], scale: [48, 12], threshold: .5, ramp: ["cl0", "cl1", "cl2"], rim: "cl3", light: [0, 1], lit: .5, speed: 2, tile: w * 2, seed: 52 },
      ...strikes.map(lit),
      // after the strike, the mace's coil keeps the sky behind it faintly lit (steady, not a flash)
      { kind: "glow", x: 178, y: 40, r: 120, squash: .9, tint: "cg0", amounts: [.1, .2], into: ["ink", "sk0", "sk1", "sk2", "sk3", "cl0", "cl1", "cl2", "cl3", "cg0"], only: ["sky", "cloudsA", "cloudsB"], falloff: 1.4, rise: [reveal, reveal + .4] },
      { id: "hills", kind: "mass", points: [[-8, hz + 4], [40, hz - 6], [90, hz - 2], [150, hz - 8], [210, hz - 2], [262, hz - 10], [w + 8, hz - 2], [w + 8, h + 8], [-8, h + 8]], ramp: ["rk0", "rk1", "rk2"], value: .45, texture: .15, lit: .3, jag: 1.6, seed: 53 },
      { id: "bolts", ...plane("bolts", [0, 0, w, 240], bolts) },
      { id: "giant", ...plane("giant", [96, 12, 110, 228], giantShapes(reveal)) },
      { kind: "glow", x: 178, y: 26, r: 60, squash: 1, tint: "cg1", amounts: [.15, .3, .45], into: ["ar0", "ar1", "ar2", "ar3", "cg0", "cg1"], only: ["giant"], edgeOnly: true, rim: 2, falloff: 1.2, rise: [reveal, reveal + .3], ...(calm ? {} : { flicker: .2, flickerK: [7, 13] }) },
      { id: "blurs", ...plane("blurs", [0, 120, w, 90], calm ? [] : [...smear(1.5, 176, 1, -40, 340), ...smear(3.3, 160, -1, 340, -40)]) },
      // a dead tree near by, for scale
      { id: "tree", kind: "mass", shapes: [band([[22, h + 4], [26, 260], [22, 228], [30, 200]], 9, 3), band([[24, 246], [8, 230], [2, 214]], 4, 2), band([[25, 232], [42, 216], [50, 206]], 3, 1)], ramp: ["ink", "rk0", "rk1"], value: .3, texture: .2, lit: .2, jag: .5, seed: 54 },
      { kind: "rain", area: [0, 0, w, h], count: 130, slope: .25, len: [5, 9], ramp: ["ra0", "ra1"], cycles: 10, spread: 3, seed: 55 },
      { id: "grass", kind: "grass", line: [[-4, h - 18], [w + 4, h - 14]], depth: 16, count: 260, h: [6, 18], ramp: ["gr0", "gr1", "gr2"], near: ["ink", "gr0", "gr1"], bias: 1, wind: { k: 2, wave: 90, amp: 3 }, lean: 2, seed: 56 },
    ],
  };
}
function giantSequence(calm) {
  const storm = giantScene(calm), T = GIANT_SHOTS, at = (k) => Object.keys(T).slice(0, Object.keys(T).indexOf(k)).reduce((a, n) => a + T[n], 0);
  if (calm) return seqOf("lightningGiant", "The Lightning Giant", { storm }, [
    { scene: "storm", duration: 3000, transition: { kind: "fade", duration: 900 }, camera: { from: [0, 0], to: [0, 0] }, key: 1500 },
    { scene: "storm", duration: 4400, sceneAt: 3000, transition: { kind: "fade", duration: 900 }, camera: { from: [60, 0], to: [60, 0] }, key: 1500, captions: [nameCaption("The Lightning Giant", [1400, 4400])] },
  ]);
  const S = GIANT_STRIKES;
  return seqOf("lightningGiant", "The Lightning Giant", { storm }, [
    { scene: "storm", duration: T.storm, transition: { kind: "fade", duration: 700 }, camera: { from: [56, 0], to: [62, 0], ease: "linear" }, key: 1400 },
    { scene: "storm", duration: T.past, sceneAt: at("past"), camera: { from: [62, 0], to: [66, 0], ease: "linear" }, key: 1200 },
    { scene: "storm", duration: T.left, sceneAt: at("left"), camera: { from: [66, 0], to: [4, 0] }, key: 1000 },
    { scene: "storm", duration: T.right, sceneAt: at("right"), camera: { from: [4, 0], to: [116, 0] }, key: 1200 },
    { scene: "storm", duration: T.front, sceneAt: at("front"), camera: { from: [116, 0], to: [60, 0], ease: "out" }, key: 1300 },
    { scene: "storm", duration: T.strike, sceneAt: at("strike"), camera: { from: [60, 0], to: [60, 0] }, key: 2400, captions: [nameCaption("The Lightning Giant", [1000, T.strike])] },
  ]);
}


// ------------------------------------------------------------------ Gnashmane (Tim): trees shaking, shaking; then its maw breaks
// through, shouldering the trunks aside, and bites three times, the last right at the camera, which it all but swallows.
const GNASH_PALETTE = {
  ink: "#040504", sk0: "#141c10", sk1: "#232e16", sk2: "#3c4820", sk3: "#66702e", sk4: "#9c9a48",
  tr0: "#0e0a07", tr1: "#1a130c", tr2: "#2a1f14", tr3: "#3e2f1e", lf0: "#09140c", lf1: "#102214", lf2: "#19341c", lf3: "#274e28", lf4: "#3e6c34",
  mn0: "#360b07", mn1: "#62150d", mn2: "#922814", mn3: "#c44628", bn0: "#5c5240", bn1: "#9a8c6e", bn2: "#cdbf9e", bn3: "#efe6cf",
  gm0: "#260707", gm1: "#561313", mo0: "#120303", mo1: "#320909", th: "#fff7e4", ey0: "#9c5e0e", ey1: "#ffbe3a", ds: "#6a6440", tx: "#f4ead4",
};
// The bites: [open at, shut at, scale it reaches] on the story clock; the last comes at the camera.
const GNASH_BITES = f([f([2.75, 3.1, 1]), f([3.35, 3.75, 1.4]), f([3.95, 4.45, 4.4])]);
// Its head in profile, the snout to the left: a long pale crocodilian snout under a ruff of red quills. The lower jaw hinges at the
// back of the mouth (local 0, 0); the view carries the whole head in, growing, bite by bite.
function gnashHead(calm) {
  const jaw = [], top = [], sc = [{ t: 0, scale: .5, x: 104, y: 200 }, { t: 2.3, scale: .5, x: 104, y: 200 }, { t: 2.6, scale: .75, x: 100, y: 196 }];
  if (!calm) for (const [a, b, k] of GNASH_BITES) { jaw.push({ t: a, rot: -.05 }, { t: a + (b - a) * .62, rot: -.6 }, { t: b, rot: 0 }); top.push({ t: a, rot: 0 }, { t: a + (b - a) * .62, rot: .14 }, { t: b, rot: 0 }); sc.push({ t: b, scale: k, x: k > 3 ? 262 : 104 + k * 6, y: k > 3 ? 136 : 198 }); }
  else { jaw.push({ t: 0, rot: -.5 }); top.push({ t: 0, rot: .12 }); sc.length = 0; sc.push({ t: 0, scale: 1.25, x: 112, y: 190 }); }
  const show = calm ? [] : [{ t: 0, alpha: 0 }, { t: 2.3, alpha: 0 }, { t: 2.42, alpha: 1 }];
  const J = (q) => ({ ...q, keys: keys(jaw, show) }), U = (q) => ({ ...q, keys: keys(top, show) }), H = (q) => ({ ...q, keys: show });
  const tooth = (x, dir, l, lean) => ({ shape: "poly", points: [[x - 2, 0], [x + lean, dir * l], [x + 2, 0]], fill: "th", stroke: "bn1" });
  const upperTeeth = [-86, -76, -66, -56, -46, -36, -26, -16].map((x, i) => tooth(x, 1, i % 2 ? 6 : 9, i % 2 ? 1 : -1));
  const lowerTeeth = [-80, -70, -60, -50, -40, -30, -20].map((x, i) => ({ ...tooth(x, -1, i % 2 ? 9 : 6, i % 2 ? -1 : 1), points: tooth(x, -1, i % 2 ? 9 : 6, i % 2 ? -1 : 1).points.map(([px, py]) => [px, py + 3]) }));
  const quills = Array.from({ length: 18 }, (_, i) => { const a = -2.1 + i / 17 * 4.2, r1 = 36 + ((i * 7) % 5) * 6; return { shape: "poly", points: [[16 + Math.cos(a - .14) * 16, -6 + Math.sin(a - .14) * 16], [16 + Math.cos(a) * r1, -6 + Math.sin(a) * r1], [16 + Math.cos(a + .14) * 16, -6 + Math.sin(a + .14) * 16]], fill: i % 3 ? "mn2" : "mn1", stroke: "mn0" }; });
  const shapes = [
    // the red body behind, shouldering through
    H({ shape: "poly", points: [[30, -30], [90, -36], [150, -20], [170, 30], [120, 60], [40, 50], [20, 20]], fill: "mn1", stroke: "mn0" }),
    H({ shape: "poly", points: band([[60, 40], [70, 70], [62, 96]], 22, 14), fill: "mn1", stroke: "mn0" }),
    ...quills.map(H),
    H({ shape: "poly", points: [[-2, -30], [20, -38], [44, -28], [50, 4], [36, 30], [10, 34], [-2, 16]], fill: "mn1", stroke: "mn0" }),
    H({ shape: "poly", points: [[6, -24], [26, -28], [38, -14], [36, 10], [18, 22], [4, 10]], fill: "mn2" }),
    H({ shape: "poly", points: [[14, -20], [26, -22], [30, -8], [20, 2]], fill: "mn3" }),
    // the inside of the mouth, seen as the jaws part
    H({ shape: "poly", points: [[4, -2], [-84, -1], [-70, 18], [-20, 26], [4, 12]], fill: "mo0" }),
    ...lowerTeeth.map(J),
    J({ shape: "poly", points: [[6, 2], [-30, 3], [-70, 5], [-86, 8], [-80, 13], [-40, 15], [-6, 14], [8, 9]], fill: "bn1", stroke: "bn0" }),
    J({ shape: "poly", points: [[4, 2], [-84, 7], [-84, 5], [4, 0]], fill: "gm1" }),
    ...upperTeeth.map(U),
    U({ shape: "poly", points: [[10, -16], [-10, -18], [-40, -14], [-72, -9], [-90, -5], [-94, -1], [-60, 0], [10, 2]], fill: "bn2", stroke: "bn0" }),
    U({ shape: "poly", points: [[-90, -1], [8, 1], [8, -1], [-90, -3]], fill: "gm1" }),
    ...[-80, -64, -48, -32, -16].map((x) => U({ shape: "poly", points: [[x - 4, -10 + (x + 90) * -.06], [x, -15 + (x + 90) * -.07], [x + 4, -10 + (x + 90) * -.06]], fill: "bn3", stroke: "bn0" })),
    U({ shape: "poly", points: [[-94, -3], [-90, -6], [-88, -3]], fill: "gm0" }),
    U({ shape: "poly", points: [[-6, -18], [10, -24], [16, -16], [2, -14]], fill: "bn0", stroke: "tr0" }),
    U({ shape: "poly", points: almond(3.5, 1.8, 10), x: 4, y: -13, fill: "ey1", stroke: "ey0" }),
  ];
  return { shapes, sc };
}
function gnashTrees(front, calm) {
  // [base x, base y, height, lean, crown radius, the way it is pushed (-1 left, 1 right, 0 never)]
  const T = front ? [[42, 330, 230, -.04, 34, -1], [126, 334, 240, .05, 36, 1], [-6, 336, 260, .02, 30, 0], [182, 330, 250, -.03, 30, 0]]
    : [[70, 262, 170, .03, 26, 0], [104, 258, 180, -.04, 28, 0], [24, 270, 190, 0, 24, 0], [156, 266, 186, .02, 26, 0], [88, 250, 150, 0, 22, 0]];
  const out = [];
  T.forEach(([x, y, hgt, lean, cr, push], i) => {
    const shake = calm ? [] : keys(rock("rot", lean, .025 + (front ? .02 : .01), .3, 1.4, 5, false), rock("rot", lean, .05 + (front ? .04 : .02), 1.4, 2.4, 6, false).slice(1), front && push ? [{ t: 2.42, rot: lean }, { t: 2.65, rot: lean + push * .55 }, { t: 3.2, rot: lean + push * .5 }] : [{ t: 2.5, rot: lean }]);
    const k = calm ? (front && push ? [{ t: 0, rot: lean + push * .5 }] : []) : shake;
    const trunk = [[-5 - hgt * .02, 0], [-3, -hgt * .6], [-2, -hgt], [2, -hgt], [3, -hgt * .6], [5 + hgt * .02, 0]];
    out.push({ shape: "poly", points: trunk, x, y, rot: lean, fill: front ? "tr1" : "tr2", stroke: front ? "tr0" : "tr1", keys: k });
    for (let j = 0; j < 3; j++) out.push({ shape: "poly", points: shift(ell(0, 0, cr * (1 - j * .2), cr * (.62 - j * .1), 14, j * .4), (j - 1) * cr * .4, -hgt + j * cr * .3 - cr * .2), x, y, rot: lean, fill: front ? ["lf1", "lf2", "lf3"][j] : ["lf2", "lf3", "lf4"][j], stroke: front ? "lf0" : "lf1", keys: k });
  });
  return out;
}
function gnashScene(calm) {
  const w = 180, h = 340, head = gnashHead(calm);
  return {
    id: "gnashWood", w, h, period: 8, still: .3, seed: 7401, palette: GNASH_PALETTE,
    layers: [
      { id: "sky", kind: "sky", stops: [[0, "sk0"], [70, "sk1"], [140, "sk2"], [200, "sk3"], [240, "sk4"]] },
      { id: "far", kind: "mass", shapes: [band([[20, 280], [22, 120]], 8, 5), band([[60, 280], [58, 100]], 9, 6), band([[140, 280], [142, 110]], 9, 6), band([[170, 280], [168, 130]], 7, 5), ell(20, 120, 30, 22, 12), ell(60, 96, 34, 24, 12), ell(140, 104, 34, 24, 12), ell(176, 126, 26, 20, 12), [[-8, 250], [w + 8, 244], [w + 8, h], [-8, h]]],
        ramp: ["sk1", "sk2", "sk3"], value: .4, texture: .2, lit: .2, jag: 2, seed: 61 },
      { id: "back", ...plane("back", [0, 40, w, 240], gnashTrees(false, calm)) },
      { id: "ground", kind: "mass", points: [[-8, 268], [60, 262], [120, 266], [w + 8, 262], [w + 8, h + 8], [-8, h + 8]], ramp: ["tr0", "tr1", "lf0", "lf1"], value: .4, texture: .3, texScale: [6, 2], lit: .2, jag: 1, seed: 62 },
      { id: "maw", kind: "vector", view: { x: 104, y: 200, scale: .5, squash: 1, up: 0 }, keys: head.sc, shapes: head.shapes },
      { id: "front", ...plane("front", [0, 0, w, h], gnashTrees(true, calm)) },
      { kind: "particles", area: [10, 60, w - 20, 160], count: calm ? 8 : 26, drift: [6, 70], wobble: 5, bob: 2, ramp: ["lf2", "lf3", "lf4"], cycles: 1, spread: 2, seed: 63 },
    ],
  };
}

// The last bite, from inside: the jaws closing round the frame, teeth top and bottom, the mane's red at the edges; then the name.
function gnashGulletScene() {
  const w = 180, h = 320, tooth = (x, y, dir, l) => [[x - 7, y], [x + (dir > 0 ? 2 : -2), y + dir * l], [x + 7, y]];
  const top = Array.from({ length: 7 }, (_, i) => tooth(8 + i * 27, -2, 1, 34 + (i % 2) * 12)), bot = Array.from({ length: 6 }, (_, i) => tooth(22 + i * 28, h + 2, -1, 30 + (i % 2 ? 14 : 0)));
  return {
    id: "gnashGullet", w, h, period: 8, still: .3, seed: 7402, palette: GNASH_PALETTE,
    layers: [
      { id: "dark", kind: "sky", stops: [[0, "gm0"], [60, "mo1"], [130, "mo0"], [190, "ink"], [260, "mo0"], [h, "mo1"]] },
      { id: "gums", kind: "mass", shapes: [[[-8, -8], [w + 8, -8], [w + 8, 30], [120, 40], [60, 38], [-8, 30]], [[-8, h + 8], [w + 8, h + 8], [w + 8, h - 26], [120, h - 36], [60, h - 34], [-8, h - 26]]], ramp: ["gm0", "gm1", "mn0"], value: .5, texture: .3, lit: .3, light: [0, 1], jag: 1.5, seed: 64 },
      { id: "teeth", kind: "mass", shapes: [...top, ...bot], ramp: ["bn1", "bn2", "th"], rim: "bn3", value: .6, texture: .2, lit: .4, light: [-.4, -1], jag: .3, seed: 65 },
      { kind: "glow", x: 90, y: 160, r: 70, squash: 1, tint: "mn2", amounts: [.08, .16], into: ["ink", "mo0", "mo1", "gm0", "gm1"], only: ["dark"], falloff: 1.6 },
    ],
  };
}
function gnashSequence(calm) {
  const wood = gnashScene(calm), gullet = gnashGulletScene();
  if (calm) return seqOf("gnashmane", "Gnashmane", { wood, gullet }, [
    { scene: "wood", duration: 3600, transition: { kind: "fade", duration: 900 }, camera: { from: [0, 10], to: [0, 10] }, key: 1000 },
    { scene: "gullet", duration: 3400, transition: { kind: "fade", duration: 700 }, camera: "still", key: 1200, captions: [nameCaption("Gnashmane", [800, 3400], 152)] },
  ]);
  return seqOf("gnashmane", "Gnashmane", { wood, gullet }, [
    { scene: "wood", duration: 4500, transition: { kind: "fade", duration: 700 }, camera: { from: [0, 12], to: [0, 10], ease: "linear", shake: 1, shakeAt: [1400, 2700] }, key: 3300 },
    { scene: "gullet", duration: 3300, transition: "cut", camera: { from: [0, 0], to: [0, 0], shake: 2, shakeAt: [0, 260] }, key: 1500, captions: [nameCaption("Gnashmane", [900, 3300], 152)] },
  ]);
}


// ------------------------------------------------------------------ Lumenlynx (Tim): a starry night over an uneven horizon. Purple
// meteors fall far off; one falls nearer, behind the ridge, and only its glow is seen beyond it. Then a violet crest rises over the
// ridge, and Lumenlynx stands there, its body lit white, its crest and frill glowing violet.
const LYNX_PALETTE = {
  ink: "#030308", sk0: "#05050f", sk1: "#090a1a", sk2: "#0f1026", sk3: "#171836", sk4: "#221f48", st0: "#2a2a50", st1: "#5a5a8a", st2: "#a0a0d0", st3: "#e8e8ff",
  rg0: "#040409", rg1: "#08080f", rg2: "#0e0d18", rg3: "#171524", rim: "#3a2c5e",
  vi0: "#2a1050", vi1: "#4a1e86", vi2: "#7a36c8", vi3: "#b070ff", vi4: "#e2c4ff", wh0: "#8a8aa6", wh1: "#c4c4dc", wh2: "#eeeefa", wh3: "#ffffff", ey: "#d0a0ff", tx: "#ece4ff",
};
const LYNX_METEORS = f([[.6, 30, 40, .7], [1.3, 150, 20, .6], [2.0, 90, 30, .8], [2.6, 60, 70, 1.4], [3.4, 140, 50, .7], [4.4, 30, 26, .6]]); // [t, x, y, size]: the fourth falls behind the ridge
function lynxShapes(fy, calm) {
  // facing left, feet on y 0 at x 0; a lean white cat-lizard: long legs, a wedge head swept into a flat frill, violet fur-quills on the spine
  const S = (pts, fill, stroke = "wh0") => ({ shape: "poly", points: pts, fill, stroke });
  return [
    S(band([[16, -18], [30, -24], [40, -22], [48, -28], [48, -38]], 6, 3), "wh1"),
    ...[[48, -38], [52, -42], [46, -42], [50, -46]].map(([x, y], i) => S([[x - 3, y + 2], [x + (i % 2 ? 3 : -1), y - 6], [x + 3, y + 2]], "vi3", "vi1")),
    S(band([[14, -16], [18, -8], [16, 0]], 5, 3), "wh0"), S(band([[-10, -16], [-14, -8], [-12, 0]], 5, 3), "wh0"),
    S([[-18, -20], [-10, -27], [4, -25], [14, -26], [21, -20], [18, -13], [8, -12], [-2, -13], [-12, -11], [-17, -14]], "wh2"),
    S(band([[10, -16], [14, -8], [12, 0]], 5, 3), "wh1"), S(band([[-6, -15], [-8, -8], [-6, 0]], 5, 3), "wh1"),
    ...[-6, 0, 6, 12].map((x, i) => S([[x - 3, -24], [x + 1, -30 - (i % 2) * 2], [x + 4, -24]], "vi3", "vi1")),
    S(band([[-14, -20], [-20, -28], [-22, -34]], 7, 5), "wh2"),
    S([[-20, -38], [-30, -36], [-36, -33], [-30, -30], [-22, -30], [-18, -34]], "wh3"),
    S([[-18, -36], [-12, -46], [-8, -42], [-6, -34], [-14, -32]], "vi2", "vi1"),
    S([[-17, -37], [-13, -43], [-10, -40], [-12, -35]], "vi4", null),
    { shape: "circle", r: .8, x: -26, y: -35, fill: "ey" },
  ].map((q) => ({ ...q, keys: fy }));
}
function lynxScene(calm) {
  const w = 180, h = 320, ridge = [[-8, 300], [30, 282], [70, 252], [100, 228], [118, 214], [132, 220], [160, 232], [w + 8, 240]];
  const meteor = ([t, x, y, k], i) => { const pts = [[0, 0], [16 * k, -12 * k]], dx = -26 * k * 1.5, dy = 36 * k * 1.5, near = i === 3;
    const kk = [{ t: 0, alpha: 0, x, y }, { t: t - .01, alpha: 0, x, y }, { t, alpha: 1, x, y }, { t: t + .55, alpha: 1, x: x + dx, y: y + dy * (near ? 3 : 1) }, { t: t + .62, alpha: 0, x: x + dx, y: y + dy * (near ? 3 : 1) }];
    return [{ shape: "poly", open: true, points: pts, stroke: near ? "vi3" : "vi2", keys: kk }, { shape: "poly", open: true, points: [[0, 0], [8 * k, -6 * k]], stroke: "vi4", keys: kk }, { shape: "circle", r: near ? 1.6 : .8, fill: "wh3", keys: kk }]; };
  const up = calm ? [{ t: 0, y: 219 }] : [{ t: 0, y: 290 }, { t: 4.3, y: 290 }, { t: 5.4, y: 238 }, { t: 6.2, y: 219 }];
  const seen = calm ? [] : [{ t: 0, alpha: 0 }, { t: 4.3, alpha: 0 }, { t: 4.32, alpha: 1 }];
  return {
    id: "lynxRidge", w, h, period: 10, still: .3, seed: 7501, palette: LYNX_PALETTE,
    layers: [
      { id: "sky", kind: "sky", stops: [[0, "sk0"], [80, "sk1"], [150, "sk2"], [210, "sk3"], [250, "sk4"]] },
      { kind: "stars", area: [0, 0, w, 250], count: 160, ramp: ["st0", "st1", "st2", "st3"], twinkle: calm ? 0 : .5, dim: 2.4, bias: 1.2, seed: 71 },
      { kind: "glow", x: 150, y: 60, r: 120, squash: 1.2, tint: "vi0", amounts: [.08, .16], into: ["sk0", "sk1", "sk2", "sk3", "vi0"], only: ["sky"], falloff: 1.4 },
      { id: "meteors", ...plane("meteors", [0, 0, w, 260], calm ? [] : LYNX_METEORS.flatMap(meteor)) },
      // the near one's glow beyond the ridge: up slowly, then settling
      { kind: "glow", x: 64, y: 254, r: 80, squash: 1.6, tint: "vi2", amounts: [.12, .24, .36], into: ["sk1", "sk2", "sk3", "sk4", "vi0", "vi1", "vi2"], only: ["sky"], falloff: 1.3, ...(calm ? {} : { rise: [3.4, 4] }) },
      { id: "lynx", kind: "vector", area: [50, 130, 120, 110], view: { x: 104, y: 215, scale: 1.3, squash: 1, up: 0 }, shapes: lynxShapes(seen, calm), keys: up },
      { id: "ridge", kind: "mass", points: ridge.concat([[w + 8, h + 8], [-8, h + 8]]), ramp: ["rg0", "rg1", "rg2", "rg3"], rim: "rim", value: .3, texture: .3, texScale: [5, 4], lit: .4, light: [.6, -1], jag: 1.4, seed: 72 },
      { kind: "glow", x: 64, y: 252, r: 30, squash: 3, tint: "vi1", amounts: [.12, .24], into: ["rg0", "rg1", "rg2", "rg3", "rim", "vi0", "vi1"], only: ["ridge"], edgeOnly: true, rim: 1, falloff: 1, ...(calm ? {} : { rise: [3.4, 4] }) },
      // its own light: white on its body, violet on its crest
      { kind: "glow", x: 98, y: 198, r: 40, squash: 1, tint: "vi3", amounts: [.15, .3], into: ["vi1", "vi2", "vi3", "vi4", "rg1", "rg2", "rg3", "rim"], only: ["lynx", "ridge"], falloff: 1.6, ...(calm ? {} : { rise: [5.4, 6.4], pulse: .1, pulseK: 2 }) },
    ],
  };
}
function lynxSequence(calm) {
  const ridge = lynxScene(calm);
  if (calm) return seqOf("lumenLynx", "Lumenlynx", { ridge }, [{ scene: "ridge", duration: 6000, transition: { kind: "fade", duration: 900 }, camera: "still", key: 3000, captions: [nameCaption("Lumenlynx", [2400, 6000])] }]);
  return seqOf("lumenLynx", "Lumenlynx", { ridge }, [
    { scene: "ridge", duration: 4300, transition: { kind: "fade", duration: 800 }, camera: "still", key: 3000 },
    { scene: "ridge", duration: 4600, sceneAt: 4300, camera: "still", key: 3200, captions: [nameCaption("Lumenlynx", [2000, 4600])] },
  ]);
}

// ------------------------------------------------------------------ the Questing Beast (Tim): a red sky, red clouds in a ring like a
// halo, and the Questing Beast coming slowly down through it toward the viewer, wings spread, malevolent.
const QUEST_PALETTE = {
  ink: "#060203", sk0: "#1a0406", sk1: "#300708", sk2: "#4c0c0b", sk3: "#6e1510", sk4: "#962414", sk5: "#c03c1c",
  cl0: "#2a0607", cl1: "#480c0c", cl2: "#6a1612", cl3: "#922818", cl4: "#c24a26", ha: "#f08a4a",
  ld0: "#0a0405", ld1: "#140809", ld2: "#200d0c", qb0: "#0c0506", qb1: "#1a0a0a", qb2: "#2e1412", sp0: "#a89a8a", sp1: "#e4d8c8", ey0: "#ff6a20", ey1: "#ffe0a0", tx: "#ffe6d4",
};
function questBeast(calm) {
  const flap = calm ? [] : keys(rock("rot", 0, .12, 0, 7.5, 6, false));
  const flapR = flap.map((k) => ({ ...k, rot: -k.rot }));
  const WL = wing(70, -1, "qb1", "qb0", { lift: .55, droop: .5, fingers: 4 }), WR = wing(70, 1, "qb1", "qb0", { lift: .55, droop: .5, fingers: 4 });
  const B = (pts, fill = "qb0", stroke = "qb1") => ({ shape: "poly", points: pts, fill, stroke });
  return [
    ...wingShapes(WL, -12, -20, flap), ...wingShapes(WR, 12, -20, flapR),
    B([[-18, -26], [0, -34], [18, -26], [22, 0], [12, 26], [0, 34], [-12, 26], [-22, 0]]),
    B(band([[-12, 20], [-18, 40], [-14, 56]], 9, 5)), B(band([[12, 20], [18, 40], [14, 56]], 9, 5)),
    B(band([[0, 30], [6, 54], [-4, 76], [4, 90]], 8, 2)),
    ...[-1, 1].map((d) => B(band([[d * 18, -18], [d * 30, -2], [d * 28, 14]], 8, 5))),
    ...[-1, 1].flatMap((d) => [-4, 0, 4].map((o) => B([[d * 28 + o - 1.5, 14], [d * 28 + o * 1.6, 24], [d * 28 + o + 1.5, 14]], "sp0", "qb1"))),
    B([[-12, -16], [0, -20], [12, -16], [8, 4], [-8, 4]], "qb1", "qb2"),
    B([[-14, -30], [-8, -46], [0, -50], [8, -46], [14, -30], [0, -26]]),
    ...[-18, -10, 10, 18].map((x, i) => B([[x - 2, -26], [x * 1.5, -34 - (i % 2) * 4], [x + 2, -26]], "sp0", "qb1")),
    ...[-1, 1].map((d) => B(band([[d * 8, -46], [d * 16, -56], [d * 26, -58], [d * 32, -52]], 5, 1.5), "sp1", "sp0")),
    B(almond(3, 1.4, 10).map(([x, y]) => [x - 6, y - 38]), "ey0", null), B(almond(3, 1.4, 10).map(([x, y]) => [x + 6, y - 38]), "ey0", null),
    { shape: "circle", r: .7, x: -6, y: -38, fill: "ey1" }, { shape: "circle", r: .7, x: 6, y: -38, fill: "ey1" },
  ];
}
function questScene(calm) {
  const w = 180, h = 320, cx = 90, cy = 118;
  const ring = (r0, r1, n) => Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2, r = (i % 2 ? r0 : r1); return ell(cx + Math.cos(a) * r, cy + Math.sin(a) * r * .82, 16 + (i % 3) * 4, 9 + (i % 2) * 3, 10, i); });
  const desc = calm ? [{ t: 0, scale: 1.1, y: 150 }] : [{ t: 0, scale: .35, y: 112 }, { t: 1, scale: .38, y: 114 }, { t: 8, scale: 1.35, y: 176 }];
  return {
    id: "questHalo", w, h, period: 12, still: .3, seed: 7601, palette: QUEST_PALETTE,
    layers: [
      { id: "sky", kind: "sky", stops: [[0, "sk0"], [50, "sk1"], [110, "sk3"], [160, "sk4"], [220, "sk3"], [260, "sk2"]] },
      { kind: "glow", x: cx, y: cy, r: 70, squash: 2, tint: "ha", amounts: [.12, .24, .36], into: ["sk2", "sk3", "sk4", "sk5", "cl3", "cl4", "ha"], only: ["sky"], falloff: 1.4 },
      { id: "halo", kind: "mass", shapes: [...ring(58, 66, 18), ...ring(76, 84, 22)], ramp: ["cl0", "cl1", "cl2", "cl3"], rim: "cl4", value: .4, texture: .35, texScale: [6, 3], lit: .5, light: [-(0), 1], jag: 3, jagStep: 4, seed: 81 },
      { kind: "glow", x: cx, y: cy, r: 120, squash: 2, tint: "cl4", amounts: [.1, .2], into: ["cl0", "cl1", "cl2", "cl3", "cl4"], only: ["halo"], edgeOnly: true, rim: 1, falloff: 1.2 },
      { id: "beast", kind: "vector", area: [0, 30, w, 250], view: { x: cx, y: 112, scale: .35, squash: 1, up: 0 }, keys: desc, shapes: questBeast(calm) },
      { kind: "glow", x: cx, y: cy - 20, r: 140, squash: 1.2, tint: "cl4", amounts: [.2, .4], into: ["qb0", "qb1", "qb2", "cl3", "cl4"], only: ["beast"], edgeOnly: true, rim: 1, falloff: .8 },
      { id: "land", kind: "mass", points: [[-8, 262], [40, 256], [90, 260], [140, 252], [w + 8, 258], [w + 8, h + 8], [-8, h + 8]], ramp: ["ld0", "ld1", "ld2"], value: .4, texture: .3, lit: .3, light: [0, -1], jag: 1.5, seed: 82 },
      { kind: "particles", area: [0, 60, w, 200], count: calm ? 0 : 24, drift: [-6, 50], wobble: 4, bob: 2, ramp: ["cl2", "cl3", "cl4"], cycles: 1, spread: 2, seed: 83 },
    ],
  };
}
function questSequence(calm) {
  const halo = questScene(calm);
  return seqOf("questingBeast", "The Questing Beast", { halo }, [
    { scene: "halo", duration: 8600, transition: { kind: "fade", duration: 1100 }, camera: "still", key: calm ? 4000 : 7400, captions: [nameCaption("The Questing Beast", [5600, 8600], 296)] },
  ]);
}

// ------------------------------------------------------------------ Thunderbelly (Tim): a picturesque distant shot of the sky whale
// flying through the clouds, an airship hull that is also a whale, on a bright afternoon.
const WHALE_PALETTE = {
  ink: "#0a1018", sk0: "#3a6aa8", sk1: "#4c80bc", sk2: "#6496cc", sk3: "#82acd8", sk4: "#a6c6e4", sk5: "#cadcec",
  cl0: "#7c90ac", cl1: "#9eb0c8", cl2: "#c2d0e0", cl3: "#e2eaf2", cl4: "#fbfdff", lu: "#fff4d8",
  wh0: "#232c3a", wh1: "#3a4658", wh2: "#566478", wh3: "#7a889a", be0: "#a89c80", be1: "#d8ccae", fn: "#2c3440", gd: "#5a4a3a", ey: "#f4e0a0", lm: "#3a5a70", lm2: "#2e4a5c", tx: "#ffffff",
};
function whaleShapes() {
  const S = (pts, fill, stroke = "wh0") => ({ shape: "poly", points: pts, fill, stroke });
  const hull = [[-52, 0], [-46, -12], [-30, -20], [0, -22], [30, -18], [48, -10], [56, -2], [50, 6], [30, 12], [0, 14], [-30, 12], [-46, 8]];
  return [
    S([[48, -6], [68, -22], [72, -18], [60, -2]], "fn"), S([[48, 2], [68, 18], [72, 14], [60, 0]], "fn"),
    S([[-20, -16], [-4, -36], [4, -34], [-6, -16]], "fn"),
    S(hull, "wh2"),
    S([[-46, 4], [-30, 10], [0, 12], [30, 10], [48, 4], [30, 8], [0, 9], [-30, 7]], "be1", null),
    ...[-30, -14, 2, 18, 34].map((x) => ({ shape: "poly", open: true, points: [[x, -20 + Math.abs(x) * .08], [x + 4, 0], [x, 10]], stroke: "wh1" })),
    S([[-14, 12], [14, 12], [10, 18], [-10, 18]], "gd", "wh0"),
    S(ell(-36, -4, 3, 1.6, 10), "ey", null),
    S([[6, 8], [20, 20], [26, 18], [16, 6]], "fn"),
    { shape: "circle", r: 4, x: 22, y: 21, stroke: "wh0", fill: "wh1" },
    S([[60, -6], [64, -6], [64, 6], [60, 6]], "wh1"),
  ];
}
function whaleScene(calm) {
  const w = 180, h = 320;
  const drift = calm ? [{ t: 0, x: 96, y: 150, scale: .8 }] : [{ t: 0, x: 190, y: 166, scale: .58 }, { t: 9, x: 34, y: 144, scale: .8 }];
  return {
    id: "whaleSky", w, h, period: 20, still: .3, seed: 7701, palette: WHALE_PALETTE,
    layers: [
      { id: "sky", kind: "sky", stops: [[0, "sk0"], [60, "sk1"], [120, "sk2"], [180, "sk3"], [230, "sk4"], [280, "sk5"]] },
      { kind: "glow", x: 150, y: 20, r: 140, squash: 1.2, tint: "lu", amounts: [.1, .2, .3], into: ["sk0", "sk1", "sk2", "sk3", "sk4", "sk5", "cl3", "cl4", "lu"], only: ["sky"], falloff: 1.4 },
      { id: "high", kind: "clouds", area: [0, 30, w, 50], scale: [70, 10], threshold: .58, ramp: ["cl1", "cl2", "cl3"], rim: "cl4", light: [.4, -1], lit: .8, speed: 1, tile: w * 2, seed: 91 },
      { id: "back", kind: "clouds", area: [0, 176, w, 100], scale: [44, 26], threshold: .5, ramp: ["cl0", "cl1", "cl2", "cl3"], rim: "cl4", light: [.4, -1], lit: .8, speed: 1, tile: w * 2, seed: 92, profile: [0, .4, 1] },
      { id: "whale", kind: "vector", area: [0, 90, w, 110], view: { x: 190, y: 166, scale: .58, squash: 1, up: 0 }, keys: drift, shapes: whaleShapes() },
      { kind: "glow", x: 150, y: 40, r: 200, squash: 1, tint: "lu", amounts: [.12, .24], into: ["wh0", "wh1", "wh2", "wh3", "be0", "be1", "lu"], only: ["whale"], edgeOnly: true, rim: 1, falloff: 1 },
      { id: "front", kind: "clouds", area: [0, 150, w, 60], scale: [40, 12], threshold: .6, ramp: ["cl1", "cl2", "cl3", "cl4"], rim: "cl4", light: [.4, -1], lit: .8, speed: calm ? 0 : 2, tile: w * 2, seed: 93 },
      { id: "sea", kind: "clouds", area: [0, 260, w, 60], scale: [36, 10], threshold: .3, ramp: ["cl1", "cl2", "cl3", "cl4"], rim: "cl4", light: [.4, -1], lit: .8, speed: 1, tile: w * 2, seed: 94, profile: [0, .3, 1] },
      { kind: "particles", area: [0, 80, w, 40], count: calm ? 0 : 5, drift: [40, -4], wobble: 2, ramp: ["wh1", "wh2"], cycles: 1, spread: 1, seed: 95 },
    ],
  };
}
function whaleSequence(calm) {
  const sky = whaleScene(calm);
  return seqOf("skyWhale", "Thunderbelly", { sky }, [
    { scene: "sky", duration: 8400, transition: { kind: "fade", duration: 1100 }, camera: "still", key: 4200, captions: [nameCaption("Thunderbelly", [5400, 8400], 292)] },
  ], { color: "tx", shadow: "wh0" });
}

// ------------------------------------------------------------------ the Aeromantle (Tim): on a wide windy prairie, the great octopus
// sits in the moving grass and readies itself to fly, arms gathering, siphon puffing; its mantle fills, and it lifts off and floats
// away on the wind like a balloon, arms trailing.
const OCTO_PALETTE = {
  ink: "#0c0a10", sk0: "#5a7ab0", sk1: "#7a96c4", sk2: "#9ab0d4", sk3: "#bccce2", sk4: "#dce4ee", cl1: "#b8c4d8", cl2: "#d4dcea", cl3: "#eef2f8",
  gr0: "#3a4a1e", gr1: "#56682a", gr2: "#7a8a36", gr3: "#a4aa4a", gr4: "#c8c46a", gd0: "#4a4a24", gd1: "#6a6a30", hl: "#8a9a6a",
  oc0: "#3a0e2a", oc1: "#62163e", oc2: "#8e2452", oc3: "#b84068", ob: "#e8d0b8", lp: "#5ae0c8", si: "#e8e4d8", st: "#3ac0b0", tx: "#ffffff",
};
function octoShapes(calm) {
  // the mantle fills (scale), the arms gather then trail; all about the mantle's foot (0, 0)
  const fill = calm ? [] : [{ t: 0, scale: .8 }, { t: 1.6, scale: .82 }, { t: 2.4, scale: 1 }, { t: 3.4, scale: 1.18 }];
  const arms = Array.from({ length: 8 }, (_, i) => {
    const side = i < 4 ? -1 : 1, k = (i % 4), base = [side * (4 + k * 3), 2];
    const splay = [base, [side * (14 + k * 6), 6], [side * (26 + k * 8), 4 + k], [side * (34 + k * 10), -2 + k * 2]];
    const trail = [base, [side * (4 + k * 2), 14], [side * (2 + k * 3), 26 + k * 2], [side * (6 + k * 4), 36 + k * 3]];
    return { splay, trail, side, k };
  });
  const out = [];
  for (const A of arms) {
    const pts0 = band(A.splay, 10 - A.k, 2.5), pts1 = band(A.trail, 9 - A.k * .8, 2);
    // two copies, one splayed (on the ground), one trailing (aloft), crossfaded as it lifts
    const a0 = calm ? [] : [{ t: 0, alpha: 1 }, { t: 3.9, alpha: 1 }, { t: 4.4, alpha: 0 }], a1 = calm ? [{ t: 0, alpha: 0 }] : [{ t: 0, alpha: 0 }, { t: 3.9, alpha: 0 }, { t: 4.4, alpha: 1 }];
    const curl = calm ? [] : rock("rot", 0, .06 * A.side, 1, 3.3, 5, true);
    out.push({ shape: "poly", points: pts0, fill: A.k % 2 ? "oc1" : "oc2", stroke: "oc0", keys: keys(a0, curl) });
    out.push({ shape: "poly", points: pts1, fill: A.k % 2 ? "oc1" : "oc2", stroke: "oc0", alpha: calm ? 0 : 0, keys: keys(a1, calm ? [] : rock("rot", 0, .1, 3.8, 9, 6, false)) });
  }
  const mantle = [[-14, 0], [-20, -12], [-20, -30], [-12, -42], [0, -46], [12, -42], [20, -30], [20, -12], [14, 0]];
  out.push({ shape: "poly", points: mantle, fill: "oc2", stroke: "oc0", keys: fill });
  out.push({ shape: "poly", points: [[-10, -36], [-4, -42], [4, -40], [-4, -32]], fill: "oc3", keys: fill });
  out.push({ shape: "poly", points: [[-16, -4], [-12, -14], [12, -14], [16, -4], [10, 0], [-10, 0]], fill: "oc1", keys: fill });
  out.push({ shape: "poly", points: [[-18, -20], [-10, -24], [-14, -30], [-20, -26]], fill: "oc1", keys: fill }, { shape: "poly", points: [[18, -26], [10, -32], [14, -38], [19, -32]], fill: "oc1", keys: fill });
  for (const [x, y] of [[-12, -18], [-6, -26], [8, -22], [12, -12], [0, -34], [-2, -12]]) out.push({ shape: "circle", r: 1.3, x: x * 1, y, fill: "lp", keys: fill.map((q) => ({ ...q })) });
  out.push({ shape: "poly", points: almond(3, 2, 10).map(([x, y]) => [x - 9, y - 6]), fill: "ob", stroke: "oc0" }, { shape: "poly", points: almond(3, 2, 10).map(([x, y]) => [x + 9, y - 6]), fill: "ob", stroke: "oc0" });
  out.push({ shape: "circle", r: 1, x: -9, y: -6, fill: "ink" }, { shape: "circle", r: 1, x: 9, y: -6, fill: "ink" });
  out.push({ shape: "poly", points: [[16, -6], [26, -10], [28, -6], [18, -2]], fill: "si", stroke: "st" });
  return out;
}
function octoScene(calm) {
  const w = 180, h = 440, gy = 396;
  const sit = gy - 12, rise = calm ? [{ t: 0, x: 88, y: sit, scale: 1.5 }] : [{ t: 0, x: 88, y: sit, scale: 1.5 }, { t: 3.6, x: 88, y: sit, scale: 1.5 }, { t: 5.2, x: 98, y: 300, scale: 1.25 }, { t: 9.4, x: 148, y: 110, scale: .6 }];
  return {
    id: "octoPrairie", w, h, period: 8, still: .3, seed: 7801, palette: OCTO_PALETTE,
    layers: [
      { id: "sky", kind: "sky", stops: [[0, "sk0"], [100, "sk1"], [200, "sk2"], [300, "sk3"], [360, "sk4"]] },
      { id: "clouds", kind: "clouds", area: [0, 40, w, 200], scale: [60, 16], threshold: .55, ramp: ["cl1", "cl2", "cl3"], rim: "cl3", light: [.3, -1], lit: .7, speed: calm ? 0 : 2, tile: w * 2, seed: 101 },
      { id: "far", kind: "mass", points: [[-8, 366], [50, 360], [110, 364], [w + 8, 358], [w + 8, h + 8], [-8, h + 8]], ramp: ["gd0", "gd1", "hl"], value: .6, texture: .15, lit: .2, jag: 1, seed: 102 },
      { id: "octo", kind: "vector", area: [0, 50, w, 380], view: { x: 88, y: sit, scale: 1.5, squash: 1, up: 0 }, keys: rise, shapes: octoShapes(calm) },
      { kind: "particles", area: [100, gy - 20, 30, 14], count: calm ? 0 : 10, drift: [40, -10], wobble: 3, ramp: ["sk4", "cl3"], cycles: 3, spread: 2, seed: 103 },
      { id: "grass", kind: "grass", line: [[-4, gy - 4], [w + 4, gy - 2]], depth: 40, count: 620, h: [3, 18], ramp: ["gr1", "gr2", "gr3", "gr4"], near: ["gr0", "gr1", "gr2", "gr3"], bias: 1.2, wind: { k: 3, wave: 70, amp: calm ? 0 : 5 }, lean: 3, seed: 104 },
    ],
  };
}
function octoSequence(calm) {
  const prairie = octoScene(calm);
  if (calm) return seqOf("greatOctopus", "The Aeromantle", { prairie }, [{ scene: "prairie", duration: 6000, transition: { kind: "fade", duration: 900 }, camera: { from: [0, 120], to: [0, 120] }, key: 3000, captions: [nameCaption("The Aeromantle", [2400, 6000])] }]);
  return seqOf("greatOctopus", "The Aeromantle", { prairie }, [
    { scene: "prairie", duration: 4000, transition: { kind: "fade", duration: 800 }, camera: { from: [0, 120], to: [0, 116] }, key: 3000 },
    { scene: "prairie", duration: 5600, sceneAt: 4000, camera: { from: [0, 116], to: [0, 0], ease: "out" }, key: 4400, captions: [nameCaption("The Aeromantle", [2800, 5600])] },
  ]);
}


// ------------------------------------------------------------------ the Stalker (Tim): the Wayfarer seen from behind, through the
// trees, from where it watches. It is never seen. It creeps closer; she stops, half turns; it holds still. Then its name.
const STALK_PALETTE = {
  ink: "#020305", sk0: "#0a1220", sk1: "#122034", sk2: "#1c3048", sk3: "#2a4460", sk4: "#3e5c78",
  tr0: "#03050a", tr1: "#080c14", tr2: "#0e1520", tr3: "#18222e", tr4: "#243242", lf0: "#040808", lf1: "#08100f", lf2: "#0e1a18",
  pa0: "#1a2430", pa1: "#26323e", pa2: "#34424e", mi: "#4a6078", am0: "#2c1810", am1: "#5e2e18", am2: "#a9531f", am3: "#e8963a", am4: "#ffd77a", tx: "#dde8f4",
};
function stalkerScene(calm) {
  const w = 200, h = 340, path = [[-8, 262], [40, 258], [90, 254], [140, 248], [w + 8, 242]];
  const walkPath = calm ? [{ t: 0, x: 104, y: 252, pose: "idle", face: "left" }] : [{ t: 0, x: 62, y: 256, pose: "walk" }, { t: 4.6, x: 126, y: 249, pose: "idle", face: "right" }, { t: 5.3, x: 126, y: 249, pose: "idle", face: "left" }];
  const leaf = (x, y, rx, ry, turn, fill) => ({ shape: "poly", points: almond(rx, ry, 12), x, y, rot: turn, fill, keys: calm ? [] : keys(rock("rot", turn, .08, 0, 4.6, 7, false), [{ t: 4.7, rot: turn }]) });
  const near = [[8, 40, 30, 10, .6], [34, 18, 26, 9, -.4], [56, 6, 22, 8, .2], [168, 30, 28, 9, .9], [192, 62, 26, 9, -.8], [146, 10, 22, 8, -.3], [44, 54, 18, 6, .9],
    [10, 300, 30, 10, -.5], [40, 324, 28, 9, .3], [68, 336, 24, 8, -.6], [176, 312, 30, 10, .7], [150, 332, 26, 9, -.2], [196, 280, 24, 8, .4], [2, 268, 24, 8, .9], [124, 340, 22, 8, .5]];
  return {
    id: "stalkWood", w, h, period: 10, still: .3, seed: 7901, palette: STALK_PALETTE,
    layers: [
      { id: "sky", kind: "sky", stops: [[0, "sk0"], [80, "sk1"], [160, "sk2"], [210, "sk3"], [240, "sk4"]] },
      { id: "farTrees", kind: "mass", shapes: [band([[30, 250], [34, 40]], 10, 6), band([[70, 250], [66, 30]], 12, 7), band([[120, 246], [124, 20]], 14, 8), band([[160, 244], [158, 40]], 9, 5), band([[96, 250], [94, 60]], 6, 4), band([[48, 250], [50, 90]], 4, 3), band([[142, 246], [140, 80]], 5, 3), band([[66, 120], [44, 96], [30, 92]], 4, 2), band([[122, 110], [146, 92]], 4, 2), [[-8, 236], [w + 8, 230], [w + 8, h], [-8, h]]],
        ramp: ["tr2", "tr3", "tr4"], value: .4, texture: .25, texScale: [2, 9], lit: .2, jag: .8, seed: 111 },
      { kind: "mist", area: [-20, 210, w + 40, 40], count: 10, puffs: 5, r: [14, 24], drift: [16, -2], tint: "mi", amounts: [.12, .24, .36], into: ["sk2", "sk3", "sk4", "tr2", "tr3", "tr4", "pa1", "pa2", "mi"], alpha: .6, seed: 112 },
      { id: "path", kind: "mass", points: path.concat([[w + 8, 262], [140, 270], [90, 280], [40, 290], [-8, 300]]), ramp: ["pa0", "pa1", "pa2"], value: .5, texture: .3, texScale: [7, 2], lit: .3, jag: 1, seed: 113 },
      { id: "floor", kind: "mass", shapes: [[[-8, 300], [40, 290], [90, 280], [140, 270], [w + 8, 262], [w + 8, h + 8], [-8, h + 8]], [[-8, 262], [40, 258], [90, 254], [140, 248], [w + 8, 242], [w + 8, 236], [-8, 240]]], ramp: ["tr1", "tr2", "lf1", "lf2"], value: .4, texture: .35, texScale: [4, 2], lit: .2, jag: 1, seed: 114 },
      { id: "wayfarer", kind: "actor", sprite: wayfarerSprite(32), key: { "#": "ink", d: "tr1", r: "tr3", f: "am1", L: "am4", l: "am3" }, path: walkPath, reach: [30, 200, 160, 262] },
      { kind: "glow", follow: "wayfarer", feet: 1, r: 22, squash: 2.6, tint: "am2", amounts: [.12, .24, .36], into: ["pa0", "pa1", "pa2", "tr1", "tr2", "lf1", "lf2", "am0", "am1", "am2"], only: ["path", "floor"], falloff: 1.6, flicker: calm ? 0 : .15, flickerK: [17, 29] },
      { kind: "glow", follow: "wayfarer", r: 6, tint: "am4", amounts: [.2, .45], into: ["ink", "tr1", "tr2", "pa1", "am1", "am2", "am3", "am4"], falloff: 1.3, flicker: calm ? 0 : .2, flickerK: [17, 29] },
      // the trunks it watches from, near and out of focus
      { id: "trunks", kind: "mass", shapes: [band([[18, h + 8], [26, 180], [20, -8]], 34, 26), band([[186, h + 8], [178, 160], [184, -8]], 30, 24)], ramp: ["ink", "tr0", "tr1"], value: .4, texture: .25, texScale: [2, 12], lit: .25, light: [.6, -.2], jag: .6, seed: 115 },
      { id: "leaves", ...plane("leaves", [0, 0, w, h], near.map(([x, y, rx, ry, t], i) => ({ ...leaf(x, y, rx, ry, t, i % 2 ? "lf1" : "lf0"), stroke: "lf2" }))) },
    ],
  };
}
function stalkerSequence(calm) {
  const wood = stalkerScene(calm);
  if (calm) return seqOf("stalker", "The Stalker", { wood }, [{ scene: "wood", duration: 6000, transition: { kind: "fade", duration: 900 }, camera: { from: [10, 10], to: [10, 10] }, key: 3000, captions: [nameCaption("The Stalker", [2400, 6000], 292)] }]);
  return seqOf("stalker", "The Stalker", { wood }, [
    { scene: "wood", duration: 4700, transition: { kind: "fade", duration: 900 }, camera: { from: [2, 20], to: [14, 12], ease: "linear" }, key: 3200 },
    { scene: "wood", duration: 3800, sceneAt: 4700, camera: { from: [14, 12], to: [14, 12] }, key: 2000, captions: [nameCaption("The Stalker", [1200, 3800], 292)] },
  ]);
}

// ------------------------------------------------------------------ the Morphing Blob (Tim): a bubbling green pool. Its eyes ooze out,
// then form and grow out of the ooze, and look at you. End.
const BLOB_PALETTE = {
  ink: "#020403", sk0: "#050a07", sk1: "#08120c", sk2: "#0d1a12", rk0: "#060908", rk1: "#0c120f", rk2: "#141c17", rk3: "#1e2a22", rim: "#2e4a36",
  gn0: "#0e2a12", gn1: "#1a4a1a", gn2: "#2c7424", gn3: "#4aa032", gn4: "#86d04a", gn5: "#c8f08a", ew0: "#b8d8a8", ew1: "#eef8e4", pu: "#0a1408", tx: "#e4f8d8",
};
const BLOB_EYES = f([[66, 222, 30, 3.0, .8], [96, 226, 44, 3.4, 1], [124, 222, 26, 3.8, .7]]); // [x, pool y, stalk height, starts, size]
function blobShapes(calm) {
  const out = [];
  // bubbles: born at the surface, swelling, popping (a fixed set, each its own time)
  if (!calm) for (let i = 0; i < 12; i++) {
    const x = 50 + (i * 37) % 90, t0 = .2 + (i * .53) % 5.4, r = 2 + (i % 3);
    out.push({ shape: "circle", x, y: 226 + (i % 3) * 3, r: 0, stroke: "gn4", fill: "gn2", keys: [{ t: t0, r: 0 }, { t: t0 + .5, r }, { t: t0 + .56, r: r + 1, alpha: 1 }, { t: t0 + .6, r: 0, alpha: 0 }, { t: t0 + .62, alpha: 1 }] });
  }
  for (const [x, y, hgt, t0, k] of BLOB_EYES) {
    const grow = calm ? [] : [{ t: 0, scale: .05 }, { t: t0, scale: .05 }, { t: t0 + .5, scale: .4 }, { t: t0 + 1.4, scale: 1 }];
    const top = calm ? [{ t: 0, y: y - hgt }] : [{ t: 0, y: y - 2 }, { t: t0, y: y - 2 }, { t: t0 + .5, y: y - hgt * .4 }, { t: t0 + 1.4, y: y - hgt }];
    const sway = calm ? [] : rock("x", x, 1.5, t0 + 1.4, 8, 4, false);
    out.push({ shape: "poly", points: ell(0, 0, 10 * k, 4 * k, 14), x, y, fill: "gn3", stroke: "gn2", keys: calm ? [] : [{ t: 0, scale: 0 }, { t: t0 - .6, scale: 0 }, { t: t0, scale: 1 }] });
    out.push({ shape: "poly", points: band([[0, 0], [1, -hgt * .5], [0, -hgt]], 9 * k, 5 * k), x, y, fill: "gn2", stroke: "gn1", keys: grow });
    out.push({ shape: "poly", points: band([[-2, -2], [-1, -hgt * .5], [-2, -hgt + 2]], 2.5 * k, 1.5 * k), x, y, fill: "gn4", keys: grow });
    out.push({ shape: "ball", x, y: y - hgt, r: 7 * k, ramp: ["ew0", "ew1"], keys: keys(top, sway, calm ? [] : [{ t: 0, r: 0 }, { t: t0 + .3, r: 0 }, { t: t0 + 1.4, r: 7 * k }]) });
    out.push({ shape: "circle", x, y: y - hgt + 1, r: 3 * k, fill: "pu", keys: keys(top.map((q) => ({ ...q, y: q.y + 1 })), sway, calm ? [] : [{ t: 0, r: 0 }, { t: t0 + .6, r: 0 }, { t: t0 + 1.5, r: 3 * k }]) });
    out.push({ shape: "circle", x: x - 2 * k, y: y - hgt - 2 * k, r: 1, fill: "ew1", keys: keys(top.map((q) => ({ ...q, y: q.y - 2 * k })), calm ? [] : [{ t: 0, alpha: 0 }, { t: t0 + 1.4, alpha: 0 }, { t: t0 + 1.5, alpha: 1 }]) });
  }
  return out;
}
function blobScene(calm) {
  const w = 180, h = 320;
  return {
    id: "blobPool", w, h, period: 6, still: .3, seed: 8001, palette: BLOB_PALETTE,
    layers: [
      { id: "dark", kind: "sky", stops: [[0, "ink"], [80, "sk0"], [160, "sk1"], [210, "sk2"]] },
      { id: "walls", kind: "mass", shapes: [[[-8, -8], [60, -8], [40, 60], [20, 160], [30, 230], [-8, 240]], [[w + 8, -8], [120, -8], [140, 80], [160, 170], [150, 230], [w + 8, 236]]], ramp: ["rk0", "rk1", "rk2", "rk3"], rim: "rim", value: .3, texture: .35, texScale: [4, 8], lit: .4, light: [-.6, .4], jag: 2.4, seed: 121 },
      { id: "bank", kind: "mass", points: [[-8, 226], [30, 220], [90, 216], [150, 220], [w + 8, 226], [w + 8, h + 8], [-8, h + 8]], ramp: ["rk0", "rk1", "rk2", "rk3"], rim: "rim", value: .35, texture: .35, texScale: [4, 3], lit: .4, jag: 1.6, seed: 122 },
      { id: "pool", kind: "mass", points: ell(94, 236, 104, 24, 26), ramp: ["gn1", "gn2", "gn3"], rim: "gn4", value: .45, texture: .45, texScale: [5, 1.5], lit: .4, light: [0, -1], jag: 1.2, seed: 123 },
      { kind: "glow", x: 94, y: 226, r: 110, squash: 1.4, tint: "gn3", amounts: [.08, .16, .24], into: ["ink", "sk0", "sk1", "sk2", "rk1", "rk2", "rk3", "rim", "gn0", "gn1", "gn2"], only: ["dark", "walls", "bank"], falloff: 1.5, ...(calm ? {} : { pulse: .15, pulseK: 2 }) },
      { id: "blob", kind: "vector", area: [0, 60, w, 200], view: { x: 94 - 94 * 1.9, y: 226 - 226 * 1.9 + 8, scale: 1.9, squash: 1, up: 0 }, shapes: blobShapes(calm) },
      { kind: "particles", area: [40, 200, 110, 30], count: calm ? 0 : 14, drift: [0, -40], wobble: 3, bob: 1, ramp: ["gn2", "gn3", "gn4"], cycles: 2, spread: 2, seed: 124 },
      { kind: "glow", x: 96, y: 190, r: 60, squash: 1.2, tint: "gn4", amounts: [.1, .2], into: ["gn0", "gn1", "gn2", "gn3", "gn4", "ew0"], only: ["blob"], edgeOnly: true, rim: 1, falloff: 1 },
    ],
  };
}
function blobSequence(calm) {
  const pool = blobScene(calm);
  return seqOf("morphingBlob", "The Morphing Blob", { pool }, [
    { scene: "pool", duration: 3000, transition: { kind: "fade", duration: 900 }, camera: "still", key: 1600 },
    { scene: "pool", duration: 4600, sceneAt: 3000, camera: "still", key: 2600, captions: [nameCaption("The Morphing Blob", [2200, 4600], 292)] },
  ]);
}


// ------------------------------------------------------------------ the forged mounts (Tim): played when Sela's forge hands one over.
// The Hodback: tactical. It hops high over the field lobbing mortar shells onto a pack of foes, lands, lays a course of stone across
// their way, and scuttles into its cover as their shots crack on the stone.
const HOD_PALETTE = {
  ink: "#08070a", sk0: "#5e7aa0", sk1: "#7c96b6", sk2: "#a0b4c8", sk3: "#c8d2d8", sk4: "#e6e2d4",
  gd0: "#3a3424", gd1: "#52482e", gd2: "#6e6038", gd3: "#8c7c4a", rk0: "#2e2a26", rk1: "#46403a", rk2: "#625a50", rk3: "#827868",
  hb0: "#2a241e", hb1: "#4a4034", hb2: "#6a5c48", hb3: "#8e7c60", hl: "#ffd27a", mt0: "#30343c", mt1: "#50565e", st0: "#6a645a", st1: "#948c7e", st2: "#bab2a2",
  fo0: "#1a1014", fo1: "#2e1a20", fe: "#ff5a3a", bu0: "#ff8a2a", bu1: "#ffd86a", ds: "#b8a888", tx: "#fff8e8",
};
// Its body facing right, feet on y 0 (an original stocky mason-beast, a hod turret on its back), and its keys.
function hodShapes(turretRot) {
  const S = (pts, fill, stroke = "hb0") => ({ shape: "poly", points: pts, fill, stroke });
  return [
    S(band([[-12, -6], [-14, 0]], 6, 5), "hb1"), S(band([[10, -6], [12, 0]], 6, 5), "hb1"),
    S([[-20, -6], [-18, -16], [-6, -22], [12, -20], [20, -12], [22, -6], [14, -2], [-14, -2]], "hb2"),
    S([[18, -14], [30, -12], [32, -8], [22, -6]], "hb3"),
    { shape: "circle", r: 1.4, x: 21, y: -14, fill: "hl" },
    S(band([[-8, -6], [-9, 0]], 6, 5), "hb2"), S(band([[6, -6], [7, 0]], 6, 5), "hb2"),
    S([[-12, -20], [-10, -30], [8, -30], [10, -20]], "mt1", "mt0"),
    { shape: "poly", points: [[0, -3], [18, -3], [18, 3], [0, 3]], x: 2, y: -26, rot: -.4, fill: "mt0", stroke: "ink", keys: turretRot },
    S(ell(-1, -31, 7, 2, 10), "mt0", "ink"),
    { shape: "circle", r: 3, x: -1, y: -34, fill: "hb1", stroke: "hb0" },
  ];
}
function hodScene(calm) {
  const w = 180, h = 320, gy = 246;
  // its course: from the hop (0.3 s) up and over to its landing (1.8 s), then a scuttle back into cover behind the stone (3.9 s on)
  const hop = calm ? [{ t: 0, x: 62, y: gy }] : [{ t: 0, x: 4, y: gy }, { t: .3, x: 4, y: gy }, { t: 1, x: 34, y: gy - 96 }, { t: 1.8, x: 62, y: gy }, { t: 3.9, x: 62, y: gy }, { t: 4.5, x: 48, y: gy }];
  const turret = calm ? [] : [{ t: 0, rot: -.4 }, { t: .8, rot: -.7 }, { t: 1.6, rot: -.3 }];
  const shell = (t0, x0, y0, x1, y1) => [{ shape: "circle", r: 3, x: x0, y: y0, fill: "mt0", stroke: "ink", keys: [{ t: 0, alpha: 0 }, { t: t0 - .01, alpha: 0, x: x0, y: y0 }, { t: t0, alpha: 1, x: x0, y: y0 }, { t: t0 + .35, x: (x0 + x1) / 2, y: Math.min(y0, y1) - 40 }, { t: t0 + .7, alpha: 1, x: x1, y: y1 }, { t: t0 + .72, alpha: 0, x: x1, y: y1 }] },
    { shape: "circle", x: x1, y: y1, r: 0, dots: 14, stroke: "bu1", keys: [{ t: 0, alpha: 0 }, { t: t0 + .69, alpha: 0, r: 0 }, { t: t0 + .7, r: 1, alpha: 1 }, { t: t0 + 1.05, r: 22, alpha: .4 }, { t: t0 + 1.15, r: 25, alpha: 0 }] },
    { shape: "circle", x: x1, y: y1 - 3, r: 0, fill: "bu0", keys: [{ t: 0, alpha: 0 }, { t: t0 + .69, alpha: 0, r: 0 }, { t: t0 + .7, r: 3, alpha: 1 }, { t: t0 + .9, r: 13, alpha: .8 }, { t: t0 + 1.1, r: 14, alpha: 0 }] }];
  const foe = (x, i) => ({ shape: "poly", points: shift([[-5, 0], [-6, -8], [-2, -13], [3, -12], [6, -6], [5, 0]], 0, 0, 2.2), x, y: gy - 2, fill: "fo1", stroke: "fo0", keys: calm ? [] : rock("y", gy - 2, 1.5, 0, 6, 6 + i, false) });
  const eye = (x, i) => ({ shape: "circle", r: 1.2, x: x + 3, y: gy - 22, fill: "fe", keys: calm ? [] : rock("y", gy - 22, 1.5, 0, 6, 6 + i, false) });
  const block = (x, i) => ({ shape: "poly", points: [[-7, 0], [-7, -26], [7, -26], [7, 0]], x, y: gy + 2, fill: "st1", stroke: "st0", keys: calm ? [] : [{ t: 0, scale: 0 }, { t: 2.2 + i * .35, scale: 0 }, { t: 2.5 + i * .35, scale: 1.08 }, { t: 2.6 + i * .35, scale: 1 }] });
  const crack = (t, y) => ({ shape: "circle", x: 116, y, r: 0, dots: 8, stroke: "fe", keys: [{ t: 0, alpha: 0 }, { t: t - .01, alpha: 0, r: 0 }, { t, r: 1, alpha: 1 }, { t: t + .2, r: 8, alpha: 0 }] });
  const bolt = (t, y) => ({ shape: "poly", open: true, points: [[0, 0], [8, 0]], x: 150, y, stroke: "fe", keys: [{ t: 0, alpha: 0 }, { t: t - .26, alpha: 0, x: 150 }, { t: t - .25, alpha: 1, x: 150 }, { t, alpha: 1, x: 118 }, { t: t + .02, alpha: 0, x: 118 }] });
  return {
    id: "hodField", w, h, period: 8, still: .3, seed: 8101, palette: HOD_PALETTE,
    layers: [
      { id: "sky", kind: "sky", stops: [[0, "sk0"], [60, "sk1"], [120, "sk2"], [170, "sk3"], [196, "sk4"]] },
      { id: "far", kind: "mass", points: [[-8, 196], [40, 172], [80, 186], [130, 160], [w + 8, 178], [w + 8, h], [-8, h]], ramp: ["rk1", "rk2", "rk3"], value: .5, texture: .2, lit: .3, jag: 2, seed: 131 },
      { id: "field", kind: "mass", points: [[-8, 204], [60, 200], [120, 204], [w + 8, 200], [w + 8, h + 8], [-8, h + 8]], ramp: ["gd0", "gd1", "gd2", "gd3"], value: .5, texture: .3, texScale: [8, 2], lit: .2, jag: 1, fade: [[200, 230, -.15], [250, 320, .35]], seed: 132 },
      { id: "foes", ...plane("foes", [120, 190, 60, 70], [...[142, 158, 174].map(foe), ...[142, 158, 174].map(eye)]) },
      { id: "wall", ...plane("wall", [90, 200, 50, 60], calm ? [100, 114, 128].map((x) => ({ shape: "poly", points: [[-7, 0], [-7, -26], [7, -26], [7, 0]], x, y: gy + 2, fill: "st1", stroke: "st0" })) : [100, 114, 128].map(block)) },
      { id: "hod", kind: "vector", area: [0, 40, 150, 220], view: { x: 62, y: gy, scale: 2, squash: 1, up: 0 }, keys: hop, shapes: hodShapes(turret) },
      { id: "fx", ...plane("fx", [0, 0, w, 270], calm ? [] : [...shell(.75, 46, gy - 160, 150, gy - 8), ...shell(1.25, 52, gy - 140, 170, gy - 8), bolt(4.6, gy - 18), crack(4.6, gy - 18), bolt(5.1, gy - 10), crack(5.1, gy - 10)]) },
      { kind: "particles", area: [36, gy - 8, 50, 10], count: calm ? 0 : 12, drift: [24, -14], wobble: 2, ramp: ["ds", "sk3"], cycles: 2, spread: 2, seed: 133 },
    ],
  };
}
function hodSequence(calm) {
  const field = hodScene(calm);
  return seqOf("hodback", "The Hodback", { field }, [
    { scene: "field", duration: 3200, transition: { kind: "fade", duration: 700 }, camera: "still", key: 2900 },
    { scene: "field", duration: 4200, sceneAt: 3200, camera: "still", key: 2200, captions: [nameCaption("The Hodback", [1400, 4200], 292)] },
  ], { shadow: "hb0" });
}

// The Lynx Engine (Tim): a robotic foundry, robot arms putting it together, sparks at the joins; its visor lights at last.
const ENGINE_PALETTE = {
  ink: "#050407", bg0: "#0c0a0e", bg1: "#141116", bg2: "#1e1a20", bg3: "#2a252c", fu0: "#5a1e08", fu1: "#a8400c", fu2: "#f08a2a", fu3: "#ffd88a",
  sl0: "#1c1e24", sl1: "#30343c", sl2: "#4a505a", sl3: "#6e7680", ra0: "#2a2418", ra1: "#c89a2a", ra2: "#f0c84a",
  br0: "#4a3010", br1: "#8a5e22", br2: "#c08a3a", br3: "#e8bc6a", si0: "#8a9098", si1: "#c8ccd2", qw: "#f2f0ea", vi0: "#3a1a6a", vi1: "#7a3ad0", vi2: "#c08aff", sp: "#fff2b0", tx: "#fff4e0",
};
// A two-segment arm from a base: angle keys [[t, shoulder, elbow], ...] -> its two segments' shapes (forward kinematics at each key).
function robotArm(bx, by, l1, l2, poses, w1 = 7, w2 = 5) {
  const k1 = poses.map(([t, a]) => ({ t, rot: a })), k2 = poses.map(([t, a, b]) => ({ t, rot: a + b, x: +(bx + Math.cos(a) * l1).toFixed(2), y: +(by + Math.sin(a) * l1).toFixed(2) }));
  const seg = (l, wd) => [[0, -wd / 2], [l, -wd / 2 + 1], [l, wd / 2 - 1], [0, wd / 2]];
  return [
    { shape: "poly", points: [[-10, 8], [10, 8], [6, -2], [-6, -2]], x: bx, y: by, fill: "sl1", stroke: "sl0" },
    { shape: "poly", points: seg(l1, w1), x: bx, y: by, fill: "ra1", stroke: "ra0", keys: k1 },
    { shape: "poly", points: seg(l2, w2), x: k2[0].x, y: k2[0].y, fill: "ra1", stroke: "ra0", keys: k2 },
    { shape: "circle", r: 3, x: k2[0].x, y: k2[0].y, fill: "sl2", stroke: "sl0", keys: k2.map(({ t, x, y }) => ({ t, x, y })) },
    { shape: "circle", r: 3, x: bx, y: by, fill: "sl2", stroke: "sl0" },
  ];
}
function engineParts(calm) {
  const at = (t) => calm ? [] : [{ t: 0, alpha: 0 }, { t: t - .01, alpha: 0, r: 0 }, { t, alpha: 0 }, { t: t + .08, alpha: 1 }];
  const S = (pts, fill, t, stroke = "br0") => ({ shape: "poly", points: pts, fill, stroke, keys: at(t) });
  // the Engine facing right, feet on y 0 at x 0 (local), placed by the layer's view
  return [
    S([[-30, -22], [-18, -30], [14, -30], [28, -24], [30, -16], [16, -12], [-20, -12], [-30, -16]], "br2", -1),
    ...[-20, -10, 0, 10].map((x) => ({ shape: "circle", r: 1, x, y: -27, fill: "br3", keys: at(-1) })),
    S([[-8, -22], [8, -22], [6, -16], [-6, -16]], "vi0", -1, "sl0"),
    S(band([[18, -14], [20, -6], [18, 0]], 6, 4), "sl2", 1.4, "sl0"), S(band([[-20, -14], [-22, -6], [-20, 0]], 6, 4), "sl2", 2.0, "sl0"),
    S(band([[12, -14], [14, -6], [12, 0]], 6, 4), "sl3", 1.7, "sl0"), S(band([[-14, -14], [-16, -6], [-14, 0]], 6, 4), "sl3", 2.3, "sl0"),
    S([[24, -26], [34, -34], [46, -30], [48, -24], [36, -20], [26, -20]], "br2", 3.0),
    S([[38, -30], [46, -29], [44, -26], [37, -26]], "vi0", 3.0, "sl0"),
    S([[30, -33], [32, -42], [34, -34]], "si1", 3.0, "si0"), S([[36, -33], [40, -41], [40, -32]], "si1", 3.0, "si0"),
    ...[0, 1, 2, 3, 4].map((i) => S([[20 - i * 5, -30], [18 - i * 5, -37], [16 - i * 5, -30]], "qw", 3.3, "si0")),
    S(band([[-30, -20], [-40, -28], [-46, -40]], 4, 2), "si1", 3.7, "si0"),
  ];
}
function engineScene(calm) {
  const w = 180, h = 320, gy = 236, ex = 86;
  const P = (t, a, b) => [t, a, b];
  const armA = calm ? [P(0, -1.2, 1.4)] : [P(0, -1.6, .8), P(1, -1.1, 1.5), P(1.4, -1.05, 1.6), P(1.8, -1.5, .9), P(2.0, -1.3, 1.2), P(2.4, -1.25, 1.3), P(3, -1.6, .7), P(3.6, -1.1, 1.2), P(4.2, -1.6, .8)];
  const armB = calm ? [P(0, -2, -1.4)] : [P(0, -1.6, -.8), P(1.5, -2, -1.5), P(1.75, -2.05, -1.55), P(2.3, -2.1, -1.4), P(2.9, -1.7, -1.6), P(3.1, -1.75, -1.7), P(3.6, -2.2, -1.2), P(4.2, -1.6, -.8)];
  const spark = (x, y, t) => calm ? [] : [{ shape: "circle", x, y, r: 0, dots: 8, stroke: "sp", keys: [{ t: 0, alpha: 0 }, { t: t - .01, alpha: 0, r: 0 }, { t, r: 1, alpha: 1 }, { t: t + .25, r: 7, alpha: 0 }] }, { shape: "circle", x, y, r: 0, fill: "fu3", keys: [{ t: 0, alpha: 0 }, { t: t - .01, alpha: 0, r: 0 }, { t, r: 2, alpha: 1 }, { t: t + .15, r: 1, alpha: 0 }] }];
  return {
    id: "engineFoundry", w, h, period: 6, still: .3, seed: 8201, palette: ENGINE_PALETTE,
    layers: [
      { id: "back", kind: "sky", stops: [[0, "ink"], [60, "bg0"], [140, "bg1"], [200, "bg2"], [236, "bg3"]] },
      { id: "beams", kind: "mass", shapes: [[[-8, 30], [w + 8, 24], [w + 8, 34], [-8, 40]], band([[30, 30], [30, 236]], 8), band([[150, 26], [150, 236]], 8), band([[30, 120], [150, 60]], 4)], ramp: ["sl0", "sl1", "sl2"], value: .4, texture: .2, lit: .3, jag: 0, seed: 141 },
      { id: "furnace", kind: "mass", points: [[64, 236], [64, 150], [90, 136], [116, 150], [116, 236]], holes: [[[76, 236], [76, 170], [90, 160], [104, 170], [104, 236]]], ramp: ["sl0", "sl1", "sl2"], value: .4, texture: .3, lit: .3, jag: .4, seed: 142 },
      { id: "fire", kind: "mass", points: [[76, 236], [76, 170], [90, 160], [104, 170], [104, 236]], ramp: ["fu0", "fu1", "fu2", "fu3"], value: .6, texture: .5, texScale: [3, 2], lit: .3, light: [0, -1], jag: .4, seed: 143 },
      { kind: "glow", x: 90, y: 200, r: 110, squash: 1.2, tint: "fu1", amounts: [.12, .24, .36], into: ["ink", "bg0", "bg1", "bg2", "bg3", "sl0", "sl1", "sl2", "sl3", "fu0", "fu1"], only: ["back", "beams", "furnace", "floor"], falloff: 1.4, ...(calm ? {} : { flicker: .12, flickerK: [5, 11] }) },
      { id: "floor", kind: "mass", points: [[-8, 236], [w + 8, 236], [w + 8, h + 8], [-8, h + 8]], ramp: ["bg1", "bg2", "sl1", "sl2"], value: .4, texture: .25, texScale: [10, 2], lit: .2, jag: 0, fade: [236, 320, .3], seed: 144 },
      { id: "dais", kind: "slabs", slabs: [[40, 244, 100, 6, 10]], ramp: ["sl1", "sl2", "sl3"], topFace: { value: .6 }, frontFace: { value: .3 }, texture: .2, lit: .2, seed: 145 },
      { id: "cradle", kind: "mass", shapes: [band([[70, 246], [72, 226]], 5, 4), band([[104, 246], [102, 226]], 5, 4)], ramp: ["sl0", "sl1", "sl2"], value: .4, texture: .1, lit: .3, jag: 0, seed: 147 },
      { id: "engine", kind: "vector", area: [20, 150, 150, 100], view: { x: ex, y: 244, scale: 1.3, squash: 1, up: 0 }, shapes: engineParts(calm) },
      { id: "arms", ...plane("arms", [0, 120, w, 140], [...robotArm(20, 250, 46, 40, armA), ...robotArm(160, 250, 46, 40, armB), ...spark(110, 236, 1.45), ...spark(60, 236, 2.05), ...spark(104, 234, 1.75), ...spark(132, 202, 3.05), ...spark(70, 208, 3.75)]) },
      { kind: "particles", area: [76, 150, 30, 30], count: calm ? 0 : 12, drift: [4, -60], wobble: 3, ramp: ["fu1", "fu2", "fu3"], cycles: 2, spread: 2, seed: 146 },
      // the visor and the core light, last
      { kind: "glow", x: ex + 54, y: 207, r: 14, squash: 1, tint: "vi2", amounts: [.2, .4, .6], into: ["br2", "br3", "vi0", "vi1", "vi2", "sl2", "bg2", "bg3"], falloff: 1, ...(calm ? {} : { rise: [4.4, 4.7] }) },
      { kind: "glow", x: ex, y: 219, r: 22, squash: 1.4, tint: "vi1", amounts: [.15, .3, .45], into: ["br1", "br2", "vi0", "vi1", "vi2", "sl1", "sl2"], only: ["engine", "dais"], falloff: 1.2, ...(calm ? {} : { rise: [4.5, 5.1], pulse: .15, pulseK: 2 }) },
    ],
  };
}
function engineSequence(calm) {
  const foundry = engineScene(calm);
  return seqOf("lynxEngine", "The Lynx Engine", { foundry }, [
    { scene: "foundry", duration: 3300, transition: { kind: "fade", duration: 700 }, camera: "still", key: 2400 },
    { scene: "foundry", duration: 4300, sceneAt: 3300, camera: "still", key: 2400, captions: [nameCaption("The Lynx Engine", [1700, 4300], 292)] },
  ]);
}

// The Little Keel (Tim): small figures on jetpacks flying round the little walking keep at night, trailing sparks, like a fireworks
// display.
const KEEL_PALETTE = {
  ink: "#03040a", sk0: "#060a1a", sk1: "#0c1430", sk2: "#141e44", sk3: "#1e2a58", st0: "#3a4470", st1: "#8890c0", st2: "#e0e4ff",
  hl0: "#080c10", hl1: "#0e161c", hl2: "#16222a", ke0: "#2a2a30", ke1: "#44444c", ke2: "#62626a", ke3: "#86868e", ld0: "#3a6aff", ld1: "#a8c4ff",
  fw0: "#ff5a7a", fw1: "#ffd24a", fw2: "#6ae0ff", fw3: "#b8ff8a", jt0: "#ff8a2a", jt1: "#fff0a0", fg: "#1a1a24", tx: "#f0f2ff",
};
function keelShapes() {
  const S = (pts, fill, stroke = "ke0") => ({ shape: "poly", points: pts, fill, stroke });
  return [
    ...[-18, -8, 8, 18].map((x, i) => S(band([[x, -14], [x * 1.25, -4], [x * 1.3, 0]], 7, 6), i % 2 ? "ke1" : "ke2")),
    S([[-14, -18], [14, -18], [10, -12], [-10, -12]], "ke0", "ink"),
    S([[-20, -16], [-20, -50], [20, -50], [20, -16]], "ke2"),
    ...[-20, -12, -4, 4, 12].map((x) => S([[x, -50], [x, -56], [x + 5, -56], [x + 5, -50]], "ke3")),
    S([[-6, -16], [-6, -28], [0, -32], [6, -28], [6, -16]], "ke0", "ink"),
    { shape: "circle", r: 2.4, x: 0, y: -24, fill: "ld1", stroke: "ld0" },
    S([[-16, -44], [-12, -44], [-12, -38], [-16, -38]], "jt1", "ke0"), S([[12, -44], [16, -44], [16, -38], [12, -38]], "jt1", "ke0"),
    ...[-14, 0, 14].map((x) => ({ shape: "poly", open: true, points: [[x - 4, -34], [x + 4, -34]], stroke: "ke1" })),
  ];
}
function keelScene(calm) {
  const w = 180, h = 320, gy = 240, kx = 90;
  // the fliers: each an ellipse round the keep, a lap every `lap` s; a dark body with a flame at its back
  const fliers = calm ? [[0, 50, 20, -40, 0], [1, 64, 30, -70, 0], [2, 40, 14, -100, 0]].map(([i, rx, ry, cy, ph]) => [{ shape: "poly", points: [[-1.5, -3], [1.5, -3], [1.5, 2], [-1.5, 2]], x: kx + Math.cos(i * 2.1) * rx, y: gy + cy + Math.sin(i * 2.1) * ry, fill: "fg" }, { shape: "circle", r: 1.2, x: kx + Math.cos(i * 2.1) * rx, y: gy + cy + 3 + Math.sin(i * 2.1) * ry, fill: "jt1" }]).flat()
    : [[0, 56, 18, -50, 2.4, 0], [1, 72, 26, -80, 3.0, .3], [2, 46, 12, -112, 2.0, .6], [3, 80, 30, -36, 3.4, .15]].flatMap(([i, rx, ry, cy, lap, ph]) => {
      const kk = Array.from({ length: 17 }, (_, j) => { const t = j / 16 * 8, a = (t / lap + ph) * Math.PI * 2; return { t: +t.toFixed(3), x: +(kx + Math.cos(a) * rx).toFixed(2), y: +(gy + cy + Math.sin(a) * ry).toFixed(2) }; });
      const tail = (d, c) => ({ shape: "circle", r: 1, fill: c, keys: kk.map((q, j) => { const a = ((q.t - d) / lap + ph) * Math.PI * 2; return { t: q.t, x: +(kx + Math.cos(a) * rx).toFixed(2), y: +(gy + cy + Math.sin(a) * ry + 3).toFixed(2) }; }) });
      return [tail(.36, "jt0"), tail(.24, "jt0"), tail(.12, "jt1"), { shape: "poly", points: [[-2, -5], [2, -5], [2.5, 3], [-2.5, 3]], fill: "fg", stroke: "ke1", keys: kk }, { shape: "circle", r: 1.5, fill: "ke2", keys: kk.map((q) => ({ ...q, y: q.y - 6 })) }, { shape: "circle", r: 1.6, fill: "jt1", keys: kk.map((q) => ({ ...q, y: q.y + 4 })) }];
    });
  // a rocket climbing from the keep's parapet, then its ring of sparks opening and falling away
  const burst = (x, y, t, c, r = 22) => [{ shape: "poly", open: true, points: [[0, 0], [0, 6]], x: kx, y: gy - 66, stroke: "jt1", keys: [{ t: 0, alpha: 0 }, { t: t - .6, alpha: 0, x: kx, y: gy - 66 }, { t: t - .58, alpha: 1 }, { t: t - .02, alpha: 1, x, y }, { t, alpha: 0, x, y }] },
    { shape: "circle", x, y, r: 0, dots: 24, stroke: c, keys: [{ t: 0, alpha: 0 }, { t: t - .01, alpha: 0, r: 0 }, { t, r: 2, alpha: 1, y }, { t: t + .5, r, alpha: .9 }, { t: t + 1.2, r: r + 5, alpha: 0, y: y + 8 }] },
    { shape: "circle", x, y, r: 0, dots: 12, stroke: "jt1", keys: [{ t: 0, alpha: 0 }, { t: t - .01, alpha: 0, r: 0 }, { t, r: 1, alpha: 1 }, { t: t + .4, r: r * .55, alpha: .7 }, { t: t + .9, r: r * .65, alpha: 0 }] }];
  const bursts = calm ? [] : [...burst(44, 70, 1.2, "fw0"), ...burst(136, 56, 2.0, "fw1", 26), ...burst(90, 40, 2.9, "fw2"), ...burst(52, 104, 3.7, "fw3", 18), ...burst(128, 96, 4.4, "fw0", 22), ...burst(86, 64, 5.2, "fw1", 30), ...burst(40, 50, 6.1, "fw2", 20)];
  return {
    id: "keelNight", w, h, period: 8, still: .3, seed: 8301, palette: KEEL_PALETTE,
    layers: [
      { id: "sky", kind: "sky", stops: [[0, "sk0"], [100, "sk1"], [180, "sk2"], [230, "sk3"]] },
      { kind: "stars", area: [0, 0, w, 200], count: 90, ramp: ["st0", "st1", "st2"], twinkle: calm ? 0 : .5, dim: 2.4, seed: 151 },
      { id: "bursts", ...plane("bursts", [0, 0, w, 200], bursts) },
      { id: "hill", kind: "mass", points: [[-8, 262], [40, 248], [90, 240], [140, 246], [w + 8, 258], [w + 8, h + 8], [-8, h + 8]], ramp: ["hl0", "hl1", "hl2"], value: .5, texture: .2, lit: .3, jag: 1, seed: 152 },
      { id: "keel", kind: "vector", area: [40, 140, 100, 104], view: { x: kx, y: gy, scale: 1.6, squash: 1, up: 0 }, shapes: keelShapes() },
      { kind: "glow", x: kx, y: gy - 38, r: 22, squash: 1, tint: "ld1", amounts: [.15, .3], into: ["ke0", "ke1", "ke2", "ld0", "ld1", "hl1", "hl2"], falloff: 1, ...(calm ? {} : { pulse: .15, pulseK: 2 }) },
      { id: "fliers", ...plane("fliers", [0, 100, w, 170], fliers) },
    ],
  };
}
function keelSequence(calm) {
  const night = keelScene(calm);
  return seqOf("littleKeel", "The Little Keel", { night }, [
    { scene: "night", duration: 7600, transition: { kind: "fade", duration: 900 }, camera: "still", key: 4200, captions: [nameCaption("The Little Keel", [4600, 7600], 292)] },
  ]);
}

// ------------------------------------------------------------------ the Beast Hotel Triceratops, one scene a form (Tim): the hatchling
// freed, the young one grown, the great one grown at last.
const TRI_PALETTE = {
  ink: "#060805", sk0: "#5a8ac0", sk1: "#7aa4d0", sk2: "#a4c2dc", sk3: "#d0dce4", sk4: "#f2e8d0", ss0: "#3a1e3a", ss1: "#6a2a3a", ss2: "#b0483a", ss3: "#e8823a", ss4: "#ffc860", su: "#fff0c0",
  gr0: "#1e3a18", gr1: "#2e5a22", gr2: "#4a7e2e", gr3: "#76a43c", gr4: "#a8c85a", fl0: "#f0e070", fl1: "#f0a0c0", wa0: "#2a5a7a", wa1: "#4a86a8", wa2: "#8ac0d8", wa3: "#e0f4ff",
  tr0: "#2a3a1e", tr1: "#3e5a2a", tr2: "#5a7e3a", tr3: "#7ea04e", be: "#c8c08a", hn: "#ece4c8", hn0: "#a89c78", fr: "#7a5a2e", fr1: "#a87a3a", ey: "#140c08", lg0: "#4a3420", lg1: "#6a4a2a", rk0: "#3a3028", rk1: "#5a4c3e", rk2: "#7a6a58", tx: "#ffffff",
};
// The Triceratops facing right, feet on y 0. `k`: its form (0 the hatchling: a big head, nub horns; 1 young; 2 grown), `head`: the
// head's turn keys (it nods, sniffs, bellows), `step`: the legs' swing keys.
function triShapes(k, head = [], step = []) {
  const S = (pts, fill, stroke = "tr0", kk = []) => ({ shape: "poly", points: pts, fill, stroke, keys: kk });
  const hs = [1.6, 1.1, 1][k], horn = [.12, .6, 1][k], frill = [.5, .8, 1][k];
  const hx = 26, hy = -22;
  const legF = step.map((q) => ({ t: q.t, rot: q.rot })), legB = step.map((q) => ({ t: q.t, rot: -q.rot }));
  const leg = (x, kk, fill) => ({ shape: "poly", points: band([[0, 0], [0, 12], [1, 20]], 9, 8), x, y: -20, fill, stroke: "tr0", keys: kk });
  const headPart = (pts, fill, stroke = "tr0") => ({ shape: "poly", points: shift(pts, 0, 0, hs), x: hx, y: hy, fill, stroke, keys: head });
  return [
    leg(-16, legB, "tr1"), leg(14, legF, "tr1"),
    S([[-30, -14], [-40, -10], [-46, -6], [-36, -8], [-28, -6]], "tr2"),
    S([[-30, -20], [-24, -32], [-6, -38], [14, -36], [26, -28], [28, -16], [20, -8], [-20, -8], [-30, -12]], "tr2"),
    S([[-24, -12], [-4, -9], [18, -10], [24, -16], [10, -12], [-16, -11]], "be", null),
    S([[-20, -32], [-6, -37], [10, -35], [-4, -33]], "tr3", null),
    leg(-12, legF, "tr2"), leg(18, legB, "tr2"),
    headPart([[-6 * frill, 4], [-10 * frill, -14 * frill], [-2, -24 * frill], [10, -20 * frill], [12, -6], [4, 4]], "fr", "tr0"),
    headPart([[-4 * frill, 0], [-6 * frill, -12 * frill], [0, -18 * frill], [8, -15 * frill], [8, -4]], "fr1", null),
    headPart([[2, -4], [14, -8], [24, -6], [30, 0], [26, 6], [12, 8], [2, 6]], "tr2"),
    headPart([[22, 2], [30, 0], [32, 4], [26, 7]], "tr1"),
    headPart([[24, -5], [26 + 2 * horn, -6 - 9 * horn], [28, -5]], "hn", "hn0"),
    headPart([[12, -8], [14 + 10 * horn, -9 - 22 * horn], [17, -7]], "hn", "hn0"),
    headPart([[8, -7], [9 + 8 * horn, -8 - 19 * horn], [12, -6]], "hn", "hn0"),
    headPart(ell(14, -3, k ? 1.2 : 2.2, k ? 1.2 : 2.4, 10), "ey", null),
    ...(k ? [] : [headPart(ell(13.4, -4, .7, .7, 6), "tx", null)]),
  ];
}
// Recolour shapes through a map of palette names (a silhouette against the sun).
const tone = (shapes, map) => shapes.map((q) => ({ ...q, fill: q.fill && (map[q.fill] ?? q.fill), stroke: q.stroke && (map[q.stroke] ?? q.stroke) }));
const TRI_DUSK = f({ tr0: "ink", tr1: "ink", tr2: "ink", tr3: "rk0", be: "rk0", fr: "ink", fr1: "rk0", hn: "ss3", hn0: "ss1", ey: "ink", tx: "ss3" });
function triScene(stage, calm) {
  const w = 180, h = 320;
  if (stage === 0) { // dawn meadow: the hatchling trots in through the flowers, stops at one, sniffs, sneezes, and sits
    const walk = calm ? [{ t: 0, x: 84, y: 262 }] : [{ t: 0, x: -50, y: 266 }, { t: 2.6, x: 80, y: 262 }];
    const head = calm ? [] : [{ t: 0, rot: 0 }, { t: 2.6, rot: 0 }, { t: 3.1, rot: .35 }, { t: 3.6, rot: .3 }, { t: 3.75, rot: -.35 }, { t: 3.9, rot: .1 }, { t: 4.6, rot: 0 }];
    const step = calm ? [] : rock("rot", 0, .3, 0, 2.6, 10, true);
    return {
      id: "triBaby", w, h, period: 8, still: .3, seed: 8401, palette: TRI_PALETTE,
      layers: [
        { id: "sky", kind: "sky", stops: [[0, "sk1"], [90, "sk2"], [170, "sk3"], [214, "sk4"]] },
        { kind: "glow", x: 30, y: 210, r: 120, squash: 1.2, tint: "su", amounts: [.1, .2, .3], into: ["sk1", "sk2", "sk3", "sk4", "su"], only: ["sky"], falloff: 1.4 },
        { id: "hills", kind: "mass", points: [[-8, 214], [50, 200], [110, 208], [w + 8, 196], [w + 8, h], [-8, h]], ramp: ["gr1", "gr2", "gr3"], value: .5, texture: .15, lit: .3, jag: 1.5, seed: 161 },
        { id: "meadow", kind: "mass", points: [[-8, 232], [w + 8, 228], [w + 8, h + 8], [-8, h + 8]], ramp: ["gr1", "gr2", "gr3", "gr4"], value: .55, texture: .25, texScale: [6, 2], lit: .2, jag: 1, seed: 162 },
        { id: "tri", kind: "vector", area: [0, 150, w, 130], view: { x: 90, y: 262, scale: 1.5, squash: 1, up: 0 }, keys: walk, shapes: triShapes(0, head, step) },
        { id: "flowers", ...plane("flowers", [0, 230, w, 90], Array.from({ length: 22 }, (_, i) => ({ shape: "circle", r: 1.2 + (i % 2), x: (i * 41) % 180, y: 252 + (i * 13) % 60, fill: i % 3 ? "fl0" : "fl1" }))) },
        { id: "grass", kind: "grass", line: [[-4, 270], [w + 4, 268]], depth: 46, count: 340, h: [3, 12], ramp: ["gr2", "gr3", "gr4"], near: ["gr1", "gr2", "gr3"], bias: 1.2, wind: { k: 2, wave: 80, amp: calm ? 0 : 2 }, seed: 163 },
        { kind: "particles", area: [100, 220, 30, 20], count: calm ? 0 : 3, drift: [10, -8], wobble: 5, bob: 3, ramp: ["fl1", "fl0"], cycles: 1, spread: 1, seed: 164 },
      ],
    };
  }
  if (stage === 1) { // a river's shallows at noon: the young one charges a fallen log, shoves it over in a burst of spray, and shakes his head
    const run = calm ? [{ t: 0, x: 66, y: 266 }] : [{ t: 0, x: -50, y: 266 }, { t: 1.6, x: 52, y: 266 }, { t: 2.2, x: 72, y: 266 }, { t: 2.6, x: 66, y: 266 }];
    const head = calm ? [] : [{ t: 0, rot: .1 }, { t: 1.6, rot: .25 }, { t: 2.1, rot: .4 }, { t: 2.4, rot: -.2 }, { t: 3.4, rot: -.2 }, { t: 3.6, rot: .15 }, { t: 3.8, rot: -.25 }, { t: 4, rot: .1 }, { t: 4.4, rot: -.1 }];
    const step = calm ? [] : rock("rot", 0, .45, 0, 2.2, 12, true);
    const log = calm ? [{ t: 0, rot: .5, x: 134 }] : [{ t: 0, rot: 0, x: 122 }, { t: 2.1, rot: 0, x: 122 }, { t: 2.5, rot: .5, x: 134 }];
    const spray = calm ? [] : [0, 1, 2, 3, 4, 5].map((i) => ({ shape: "circle", x: 116 + i * 5, y: 262, r: 0, dots: 8, stroke: i % 2 ? "wa3" : "wa2", keys: [{ t: 0, alpha: 0 }, { t: 2.09 + i * .03, alpha: 0, r: 0 }, { t: 2.1 + i * .03, r: 1, alpha: 1 }, { t: 2.6 + i * .03, r: 8 + i, alpha: 0 }] }));
    return {
      id: "triYoung", w, h, period: 6, still: .3, seed: 8402, palette: TRI_PALETTE,
      layers: [
        { id: "sky", kind: "sky", stops: [[0, "sk0"], [100, "sk1"], [180, "sk2"], [220, "sk3"]] },
        { id: "far", kind: "mass", points: [[-8, 174], [60, 150], [120, 160], [w + 8, 146], [w + 8, h], [-8, h]], ramp: ["tr0", "tr1", "gr1"], value: .5, texture: .25, lit: .3, jag: 2.5, seed: 171 },
        { id: "bank", kind: "mass", points: [[-8, 186], [w + 8, 182], [w + 8, 198], [-8, 202]], ramp: ["gr1", "gr2", "gr3"], value: .5, texture: .3, lit: .3, jag: 1.2, seed: 172 },
        { id: "river", kind: "sea", area: [0, 198, w, 122], ramp: ["wa0", "wa1", "wa2", "wa3"], cycles: calm ? 0 : 2, streak: [18, 6], value: [.5, .35], chop: .6 },
        { id: "log", ...plane("log", [80, 220, 100, 80], [{ shape: "poly", points: [[-4, 0], [-4, -10], [40, -12], [42, -2]], x: 122, y: 268, fill: "lg1", stroke: "lg0", keys: log }, { shape: "circle", r: 5, x: 122, y: 263, fill: "lg0", keys: log.map((q) => ({ t: q.t, x: q.x })) }]) },
        { id: "tri", kind: "vector", area: [0, 150, w, 140], view: { x: 70, y: 266, scale: 1.5, squash: 1, up: 0 }, keys: run, shapes: triShapes(1, head, step) },
        { id: "spray", ...plane("spray", [90, 220, 90, 70], spray) },
      ],
    };
  }
  // a hilltop at sunset: the grown Triceratops climbs to the summit, stops, lifts his head and bellows; the sun behind him
  const climb = calm ? [{ t: 0, x: 100, y: 214 }] : [{ t: 0, x: 40, y: 248 }, { t: 3.2, x: 100, y: 214 }];
  const head = calm ? [{ t: 0, rot: -.3 }] : [{ t: 0, rot: .1 }, { t: 3.2, rot: .1 }, { t: 3.8, rot: -.4 }, { t: 5, rot: -.42 }, { t: 5.6, rot: -.2 }];
  const step = calm ? [] : rock("rot", 0, .3, 0, 3.2, 10, true);
  return {
    id: "triBig", w, h, period: 8, still: .3, seed: 8403, palette: TRI_PALETTE,
    layers: [
      { id: "sky", kind: "sky", stops: [[0, "ss0"], [70, "ss1"], [140, "ss2"], [190, "ss3"], [220, "ss4"]] },
      { kind: "disc", x: 120, y: 196, r: 22, ramp: ["ss4", "su"], texture: 0, light: [0, -1] },
      { kind: "glow", x: 120, y: 196, r: 100, squash: 1.1, tint: "ss4", amounts: [.12, .24, .36], into: ["ss1", "ss2", "ss3", "ss4", "su"], only: ["sky"], falloff: 1.4 },
      { id: "far", kind: "mass", points: [[-8, 236], [40, 226], [90, 232], [150, 222], [w + 8, 230], [w + 8, h], [-8, h]], ramp: ["ss0", "ss1", "ss2"], value: .4, texture: .1, lit: .2, jag: 2, seed: 181 },
      { id: "hill", kind: "mass", points: [[-8, 262], [30, 248], [70, 226], [96, 212], [120, 212], [160, 232], [w + 8, 246], [w + 8, h + 8], [-8, h + 8]], ramp: ["ink", "rk0", "rk1"], rim: "ss3", value: .25, texture: .08, lit: .3, light: [.4, -1], jag: 1.4, seed: 182 },
      { id: "tri", kind: "vector", area: [0, 120, w, 140], view: { x: 40, y: 240, scale: 1.4, squash: 1, up: 0 }, keys: climb, shapes: tone(triShapes(2, head, step), TRI_DUSK) },
      { kind: "glow", x: 120, y: 196, r: 90, squash: 1, tint: "ss3", amounts: [.3, .55], into: ["ink", "rk0", "rk1", "rk2", "ss2", "ss3", "ss4"], only: ["tri"], edgeOnly: true, rim: 1.5, falloff: .8 },
      { kind: "particles", area: [0, 140, w, 100], count: calm ? 0 : 10, drift: [20, -10], wobble: 3, ramp: ["ss3", "ss4"], cycles: 1, spread: 2, seed: 183 },
    ],
  };
}
const triSequence = (stage, id, title) => (calm) => {
  const sc = triScene(stage, calm), dur = [7000, 6800, 7600][stage];
  return seqOf(id, title, { sc }, [{ scene: "sc", duration: dur, transition: { kind: "fade", duration: 800 }, camera: "still", key: [3300, 2800, 4400][stage], captions: [nameCaption(title, [dur - 3000, dur], 296)] }]);
};

// ------------------------------------------------------------------ the registry
export const CAPTURE_SEQUENCE_BUILDERS = f({
  doomChaser: doomSequence,
  crimsonTyrant: tyrantSequence,
  lightningGiant: giantSequence,
  gnashmane: gnashSequence,
  lumenLynx: lynxSequence,
  questingBeast: questSequence,
  skyWhale: whaleSequence,
  greatOctopus: octoSequence,
  stalker: stalkerSequence,
  morphingBlob: blobSequence,
  hodback: hodSequence,
  lynxEngine: engineSequence,
  littleKeel: keelSequence,
  tricBaby: triSequence(0, "tricBaby", "Your Triceratops"),
  tricYoung: triSequence(1, "tricYoung", "Your Triceratops Grows"),
  tricBig: triSequence(2, "tricBig", "Your Triceratops, Grown"),
});
const BUILT = new Map();
// The sequence for a capture scene (full or calm), built once.
export function captureSequence(id, { calm = false } = {}) {
  const make = CAPTURE_SEQUENCE_BUILDERS[id]; if (!make) return null;
  const key = `${id}:${calm ? 1 : 0}`; let q = BUILT.get(key);
  if (!q) { q = make(!!calm); BUILT.set(key, q); }
  return q;
}
