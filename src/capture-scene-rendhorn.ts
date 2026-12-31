// The Rendhorn's capture scene (2026-12-31; docs/art-bible.md). It cannot be penned (it is no mount), so its scene plays on its fifth
// felling (capture-scenes.ts, a `fell` row). The brute is the one the Questing Beast's scene painted (capture-scene-art-3.ts questParts),
// as the game now draws it (rendhorn-render.ts): the hump of shoulder over a bare chest, great horns sweeping out and forward, long arms with
// huge forearms, crouched goat legs on cloven hooves, bat wings raised behind, and in its right fist the black slab of its greatsword.
//
// One shot under a sky the colour of a forge:
//   0 - 3.4 s  a lava field at the foot of a black ridge, smoke rolling over it; out of the smoke the Rendhorn walks toward you, slow,
//              the blade dragging behind it through the cinders, sparks off the iron.
//   3.4 - 5.2  it stops and raises the blade over its shoulder.
//   5.2 - 5.5  it cuts the air: a rent opens beside it, a slit of red light with a void inside.
//   5.5 - 9    it stands by the rent, wings lifting; its name.
// Light plan: the lava below is the key (warm, from beneath and behind: rims on the horns, the shoulders and the blade's edge); the red
// sky the fill; the rent a second, cold-hot red light. Three depth planes: the far ridge and its smoke, the lava field, the near smoke and
// embers. Smoke and embers drift in layers; under Reduced Motion and Safe Mode (`calm`) it holds one still, the cut done, the rent open.
// Bounded like the rest: three body paintings (each inside PAINT.maxArea), painted once while play is calm (a generator, yielding between
// paintings); deterministic (constants and the engine's value noise only).
import { paintBody, backlight, bodyActor, paintMasses } from "./capture-scene-paint.ts";
import { smokeOf } from "./capture-scene-art-3.ts";
import { seqOf, nameCaption, ell } from "./capture-scene-kit.ts";
import { REND_NAME } from "./rendhorn.ts";

const f = Object.freeze;
export const REND_SCENE_PALETTE = f({
  ink: "#070406", tx: "#f4e6d8",
  sk0: "#12060a", sk1: "#2a0c10", sk2: "#4a1414", sk3: "#7a2418", sk4: "#a8401e", sk5: "#d66a2a",
  rk0: "#0c0709", rk1: "#1a0f10", rk2: "#2a1816", rk3: "#3e221c", rk4: "#5a3022",
  lv0: "#5a1206", lv1: "#c43a0c", lv2: "#ff7a1e", lv3: "#ffd27a",
  sm0: "#1e0e10", sm1: "#3a1a16", sm2: "#5e2a1e",
  fu0: "#0e080a", fu1: "#1c1012", fu2: "#2e1a18", fu3: "#4a2a22", fu4: "#7a4030",
  sn0: "#2a1416", sn1: "#4a2a28", sn2: "#74463c", sn3: "#a46a56",
  hn0: "#3e2c1e", hn1: "#8a7254", hn2: "#c9b48e", hn3: "#f2e6cc",
  wg0: "#1c0a0c", wg1: "#3e1414", wg2: "#6a2420", wg3: "#a83a26",
  ir0: "#0e0e12", ir1: "#26272c", ir2: "#4a4c54", ir3: "#8a8e98",
  ey0: "#a8401a", ey1: "#ffd27a",
  rt0: "#3a020c", rt1: "#c8102e", rt2: "#ff6a7a", rt3: "#fff0f2",
});
export const REND_SCENE = f({ w: 180, h: 320, duration: 9200, walk: f([0, 3.4]), raise: f([3.4, 5.2]), cut: 5.2, cutTime: .3, title: REND_NAME });

// ------------------------------------------------------------------ the body (faithful to the scene's brute and the game's drawing)
const MATS = f({
  fur: { ramp: ["ink", "fu0", "fu1", "fu2", "fu3", "fu4"], tex: "fur", texK: .55, rim: "lv2" },
  skin: { ramp: ["ink", "sn0", "sn1", "sn2", "sn3"], tex: "skin", texK: .4, rim: "lv2" },
  wing: { ramp: ["ink", "wg0", "wg1", "wg2", "wg3"], tex: "soft", trans: .45, vein: "wg0", rim: "lv2" },
  horn: { ramp: ["hn0", "hn1", "hn2", "hn3"], spec: .05, glint: "hn3", rim: "lv3" },
  hoof: { ramp: ["ink", "rk1", "rk2", "rk3"], spec: .04, glint: "rk4" },
  iron: { ramp: ["ink", "ir1", "ir1", "ir2", "ir3"], tex: "metal", spec: .05, glint: "ir3", rim: "lv2" },
  eye: { ramp: ["ey0", "ey0", "ey1"], emit: .95, spec: .3, glint: "ey1" },
});
const LIGHT = backlight([0, 1], [-.2, .5, .6], { keyK: .35, rough: .4, rimK: 2.2, edgeRim: false });
// The brute seen from the front, its origin `o` in the painting: `pose` "drag" (the blade trailing at its right side), "raise" (over its
// right shoulder) or "cut" (swept across in front of it, held level to its left); `flap` lifts the wings.
function rendParts(pose, flap = 0) {
  const P = [], o = [110, 92], c = (a, b, r, m) => P.push({ k: "cap", a: [a[0] + o[0], a[1] + o[1], a[2] ?? 0], b: [b[0] + o[0], b[1] + o[1], b[2] ?? 0], r, m }), e = (q, r, m, rot = 0) => P.push({ k: "ell", c: [q[0] + o[0], q[1] + o[1], q[2] ?? 0], r, m, rot });
  // the wings, raised behind its shoulders: arm, forearm, three fingers, the membrane between them and back to its flank
  for (const d of [-1, 1]) { const a = flap * d, rot = ([x, y]) => [d * 16 + (x - d * 16) * Math.cos(a) - (y + 26) * Math.sin(a), -26 + (x - d * 16) * Math.sin(a) + (y + 26) * Math.cos(a)];
    const R = [d * 16, -26], E = rot([d * 40, -60]), W = rot([d * 70, -52]), T = [rot([d * 96, -26]), rot([d * 92, 6]), rot([d * 76, 28]), rot([d * 52, 34])];
    P.push({ k: "mem", pts: [R, E, W, T[0], T[1], T[2], T[3], [d * 22, 6]].map(([x, y]) => [x + o[0], y + o[1]]), z: -10, m: "wing", veins: T.map((t) => [W[0] + o[0], W[1] + o[1], t[0] + o[0], t[1] + o[1]]), tilt: [d * .25, .1], hub: [W[0] + o[0], W[1] + o[1]], fold: .5, folds: 3 });
    c([R[0], R[1], -6], [E[0], E[1], -6], [5, 3.6], "fur"); c([E[0], E[1], -6], [W[0], W[1], -6], [3.6, 2.6], "fur"); T.forEach((t) => c([W[0], W[1], -6], [t[0], t[1], -7], [2, .5], "fur")); }
  // goat legs: a heavy furred haunch, the knee forward, the hock back, a lean cannon, cloven hooves
  for (const d of [-1, 1]) { e([d * 14, 30, 2], [11, 14, 10], "fur"); c([d * 16, 34, 6], [d * 20, 48, 9], [8, 6], "fur"); c([d * 20, 48, 9], [d * 18, 62, 5], [5.5, 3.5], "fur"); c([d * 18, 62, 5], [d * 19, 76, 8], [3.4, 2.6], "fur");
    c([d * 17, 77, 10], [d * 15, 81, 11], [2.4, 1.8], "hoof"); c([d * 21, 77, 10], [d * 23, 81, 11], [2.4, 1.8], "hoof"); [-1, 1].forEach((k) => c([d * 18 + k * 3, 58, 6], [d * 18 + k * 4.5, 66, 6], [1.6, .3], "fur")); } // the shag at the hock
  // the trunk: a waist under a great hump of shoulder and back, a bare chest of two great pectorals over a ridged belly
  e([0, 16, 0], [16, 18, 11], "fur"); e([0, -8, 4], [24, 16, 13], "fur"); e([0, -24, -2], [32, 12, 12], "fur");
  for (const d of [-1, 1]) e([d * 11, -12, 14], [12, 9, 6], "skin", d * .35);
  e([0, 4, 13], [9, 11, 5], "skin"); [-2, 4, 10].forEach((y) => c([-5, y, 17], [5, y, 17], [.8, .8], "fur"));
  // the arms: shoulder masses, furred upper arms, huge bare forearms, fists; its right (screen left) holds the blade per pose
  const sword = (hx, hy, ang, len = 120, z = 18) => { const cx = hx + Math.cos(ang) * len * .5, cy = hy + Math.sin(ang) * len * .5; P.push({ k: "box", c: [cx + o[0], cy + o[1], z], s: [len * .5, 6.5, 3], rot: ang, bev: 2, m: "iron" });
    P.push({ k: "box", c: [hx + Math.cos(ang) * 4 + o[0], hy + Math.sin(ang) * 4 + o[1], z + 2], s: [2, 11, 2], rot: ang, bev: 1, m: "iron" }); c([hx - Math.cos(ang) * 6, hy - Math.sin(ang) * 6, z + 3], [hx + Math.cos(ang) * 2, hy + Math.sin(ang) * 2, z + 3], [2.4, 2.4], "fur"); };
  const arm = (d, el, wr, fist) => { e([d * 30, -26, 6], [15, 13, 12], "fur"); c([d * 33, -22, 8], el, [9, 7.5], "fur"); c(el, [el[0] + (wr[0] - el[0]) * .45, el[1] + (wr[1] - el[1]) * .45, 12], [7.5, 10], "skin"); c([el[0] + (wr[0] - el[0]) * .45, el[1] + (wr[1] - el[1]) * .45, 12], wr, [10, 6], "skin"); e(fist, [7, 7, 6], "skin"); };
  if (pose === "raise") { arm(-1, [-44, -38, 12], [-30, -62, 14], [-27, -66, 16]); sword(-27, -66, -2.2, 124); }
  else if (pose === "cut") { arm(-1, [-30, 0, 14], [6, 10, 20], [10, 11, 22]); sword(10, 11, -.08, 124, 34); }
  else { arm(-1, [-40, 2, 10], [-40, 26, 12], [-40, 30, 13]); sword(-40, 30, 2.25, 120); }
  arm(1, [40, 2, 10], [38, 26, 12], [38, 30, 13]);
  // the head, low and forward between the shoulders: a heavy brow, ember eyes, the horns sweeping out, up and forward to points
  e([0, -30, 14], [12, 11, 11], "fur"); e([0, -21, 20], [8, 6, 7], "fur"); c([-9, -37, 20], [9, -37, 20], [3.4, 3.4], "fur");
  for (const d of [-1, 1]) { c([d * 7, -38, 16], [d * 20, -50, 14], [4.6, 3.6], "horn"); c([d * 20, -50, 14], [d * 36, -54, 14], [3.6, 2.6], "horn"); c([d * 36, -54, 14], [d * 44, -48, 18], [2.6, 1.6], "horn"); c([d * 44, -48, 18], [d * 46, -56, 22], [1.6, .3], "horn");
    e([d * 5, -31, 26], [3.2, 1.2, 1], "eye", d * .35); }
  return P;
}

// ------------------------------------------------------------------ the scene
const W = REND_SCENE.w, H = REND_SCENE.h, HORIZON = 196;
function field(calm) {
  const crack = (pts, w = "lv1") => ({ shape: "poly", open: true, points: pts, stroke: w });
  return {
    id: "ashField", w: W, h: H, period: 12, still: .3, seed: 9311, palette: REND_SCENE_PALETTE,
    layers: [
      { id: "sky", kind: "sky", stops: [[0, "sk0"], [60, "sk1"], [120, "sk2"], [160, "sk3"], [190, "sk4"], [200, "sk5"]] },
      { kind: "glow", x: 90, y: HORIZON, r: 120, squash: 3, tint: "lv2", amounts: [.08, .18, .3], into: ["sk2", "sk3", "sk4", "sk5"], only: ["sky"], falloff: 1.3 },
      { id: "ridge", kind: "mass", points: [[-8, 200], [10, 170], [30, 158], [52, 166], [70, 150], [96, 160], [118, 146], [140, 158], [162, 152], [W + 8, 166], [W + 8, 206], [-8, 206]], ramp: ["rk0", "rk1", "rk2"], value: .4, texture: .3, lit: .3, light: [0, 1], jag: 2, seed: 9312 },
      smokeOf(calm, "farSmoke", [0, 130, W, 80], { scale: [36, 10], ramp: ["sm0", "sm1", "sm2"], threshold: .5, profile: [0, .55, 1], speed: [1, 0], seed: 9313 }),
      { id: "plain", kind: "mass", points: [[-8, 198], [60, 194], [120, 197], [W + 8, 193], [W + 8, H + 8], [-8, H + 8]], ramp: ["ink", "rk0", "rk1", "rk2"], value: .35, texture: .35, lit: .3, light: [0, 1], jag: 1.2, seed: 9314 },
      { id: "cracks", kind: "vector", area: [0, 190, W, 130], view: { x: 0, y: 0, scale: 1, squash: 1, up: 0 }, shapes: [
        crack([[0, 232], [22, 226], [40, 236], [62, 228]]), crack([[118, 240], [140, 230], [160, 238], [W, 232]]), crack([[30, 262], [54, 254], [70, 266], [96, 258]], "lv2"),
        crack([[110, 280], [128, 272], [150, 284], [176, 276]], "lv2"), crack([[6, 300], [30, 292], [44, 304]], "lv1"), crack([[70, 210], [86, 206], [104, 212]], "lv0"), crack([[140, 214], [160, 208]], "lv0")] },
      { id: "pools", kind: "mass", shapes: [ell(34, 246, 16, 3.5, 14), ell(150, 262, 20, 4, 14), ell(70, 296, 26, 5, 16), ell(128, 222, 9, 2, 12)], ramp: ["lv0", "lv1", "lv2", "lv3"], value: .6, texture: .3, lit: .7, light: [0, -1], jag: 1, seed: 9317 }, // pools of standing lava, the field's key light
      { kind: "glow", x: 90, y: 260, r: 110, squash: 1.6, tint: "lv1", amounts: [.06, .12], into: ["rk0", "rk1", "rk2", "ink"], only: ["plain"], falloff: 1.2 },
      { id: "beast", kind: "vector", area: [0, 30, W, 260], shapes: [] }, // replaced by the painted brute
      { id: "rent", kind: "vector", area: [0, 30, W, 260], view: { x: 0, y: 0, scale: 1, squash: 1, up: 0 }, shapes: [] }, // replaced by the rent
      smokeOf(calm, "nearSmoke", [0, 262, W, 58], { scale: [44, 12], ramp: ["sm0", "sm1", "sm2"], threshold: .62, profile: [0, .5, 1], speed: [-1, 0], seed: 9315 }),
      { kind: "particles", area: [0, 120, W, 190], count: calm ? 0 : 26, drift: [4, -38], wobble: 5, bob: 2, ramp: ["lv1", "lv2", "lv3"], cycles: 1, spread: 2, seed: 9316 },
    ],
  };
}
// The rent: a slit of red light torn in the air beside it, a void inside, a glow round it; it opens with the cut.
function rentShapes() {
  return [
    { shape: "poly", points: [[0, -50], [6, -34], [4, -26], [11, -12], [7, 2], [10, 14], [4, 26], [3, 38], [0, 48], [-3, 36], [-6, 24], [-4, 12], [-10, 0], [-7, -12], [-9, -24], [-4, -34]], fill: "rt0", stroke: "rt1" },
    { shape: "poly", points: [[0, -40], [3, -28], [6, -12], [4, 2], [6, 14], [2, 28], [0, 38], [-2, 26], [-4, 12], [-6, 0], [-4, -14], [-5, -26]], fill: "ink", stroke: "rt2" },
    { shape: "poly", open: true, points: [[0, -50], [1, -36], [-1, -22], [2, -8], [-1, 6], [2, 20], [0, 34], [0, 48]], stroke: "rt3" },
  ];
}
export function* rendhornSequenceGen(calm) {
  const C = REND_SCENE, frames = { drag: [], raise: [], cut: [] };
  for (const [name, list] of [["drag", calm ? [] : [0, .05]], ["raise", calm ? [] : [.12]], ["cut", calm ? [.1] : [.1, .18]]]) for (const fl of list) {
    frames[name].push(rendParts(name, fl)); yield; }
  const sprite = bodyActor((parts) => paintBody(parts, { w: 220, h: 200, mats: MATS, light: LIGHT, seed: 9321 }), frames, [110, 176], { idleFps: 2 });
  yield;
  const sc = field(calm);
  const keys = calm ? [{ t: 0, x: 96, y: 262, scale: .95, pose: "cut" }] : [
    { t: 0, x: 92, y: 214, scale: .42, pose: "drag" }, { t: C.walk[1], x: 92, y: 254, scale: .82, pose: "drag" },
    { t: C.raise[0] + .01, pose: "raise" }, { t: C.raise[1], y: 252, scale: .84 }, { t: C.cut, pose: "cut", y: 254 }, { t: C.cut + C.cutTime, scale: .86 }, { t: 9, y: 256, scale: .9 }];
  const rentKeys = calm ? [{ t: 0, x: 150, y: 168, scale: 1, alpha: 1 }] : [{ t: 0, x: 150, y: 170, scale: .05, alpha: 0 }, { t: C.cut - .01, alpha: 0 }, { t: C.cut, alpha: 1, scale: .1 }, { t: C.cut + C.cutTime, scale: 1 }, { t: 7, scale: 1.05 }, { t: 9, scale: 1.02 }];
  sc.layers = sc.layers.map((L) => L.id === "beast" ? { id: "beast", kind: "image", sprite, keys, area: [0, 30, W, 260] }
    : L.id === "rent" ? { ...L, view: { x: 150, y: 170, scale: 1, squash: 1, up: 0 }, keys: rentKeys, shapes: rentShapes() } : L);
  sc.layers.splice(sc.layers.findIndex((L) => L.id === "rent") + 1, 0, { kind: "glow", x: 150, y: 170, r: 60, squash: .8, tint: "rt1", amounts: [.12, .24], into: ["sk1", "sk2", "sk3", "fu1", "fu2", "fu3", "rk1", "rk2", "ir1", "ir2", "ir3"], only: ["beast", "sky", "ridge"], falloff: 1.1 });
  const painted = yield* paintMasses(sc, { ridge: { ramp: ["rk0", "rk1", "rk2", "rk3"], cell: 7, stretch: [1.6, .7], key: [0, .8, .4], value: .12, gain: .55, lip: "lv1", lipMin: .55 },
    plain: { ramp: ["ink", "rk0", "rk1", "rk2", "rk3"], cell: 8, stretch: [2, .5], key: [0, .9, .3], value: .1, gain: .55, lip: "lv0", lipMin: .6 } });
  return seqOf("rendhorn", C.title, { field: painted }, [
    { scene: "field", duration: C.duration, transition: { kind: "fade", duration: 900 }, camera: "still", key: calm ? 4000 : 6200, captions: [nameCaption(C.title, [6000, 9200], 296)] },
  ]);
}
export const CAPTURE_RENDHORN = f({ rendhorn: rendhornSequenceGen });
