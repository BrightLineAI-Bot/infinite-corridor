// Capture scenes, batch 2 of the named foes (Tim, 2026-12-31: "the creatures that are Gate Revenant level and above... get their
// own cutscene"; docs/art-bible.md, its lessons and build checklist): the Deep bosses and the Margin Wardens. None of these can be
// penned, so each plays on its fifth felling (capture-scenes.ts, `fell` rows at table version 5): the Gravitant Bell, the Choir of
// Knives, the Void Sentinel, the Vesperwing and the Mire Apostle. Each is the game's own model (renderer.ts actor()'s branches;
// the Void Sentinel's Close View, close-view-arcology-models.ts) painted as one lit, shaded body in a big, dark, misty place,
// with its own light plan:
//   Gravitant Bell   the lowest camp of a Deep under a shaft of cold light; the bell hangs from nothing and rings without a
//                    sound: the stones lift off the floor and drift up into its mouth, the air bends round it in rings, the
//                    brass rim glows. The shaft is the key, the brass the warm rim.
// Calm (Reduced Motion, Safe Mode): no shake, no flash, no burst; each shot's keyframe is its best still. Bounded like the rest:
// every painting inside PAINT's caps, painted once while play is calm (generators yield between paintings), scenes inside the
// capture caps (16 layers, 48 colours, 110000 pixels), the whole build inside the calm wait's budget (capture-scene-run.ts
// CAPTURE_BUILD). Deterministic: constants and value noise only.
import { paintBody, paintRock, paintBand, gridSprite, bodyActor, blank, PAINT_WORK } from "./capture-scene-paint.ts";
import { smokeOf, sculptRig, sweptTail } from "./capture-scene-art-3.ts";
import { seqOf, nameCaption } from "./capture-scene-kit.ts";
import { vnoise } from "./pixel-scene.ts";
import { wayfarerSprite } from "./pixel-figures.ts";

const f = Object.freeze, W0 = 180, H0 = 320;
const postWork = (n) => { PAINT_WORK.by.post = (PAINT_WORK.by.post || 0) + n; }; // this module's own per-pixel passes, in the painter's work count
const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const bay = (x, y) => (BAY[(y & 3) * 4 + (x & 3)] + .5) / 16;
// Pose frames of a creature as an image layer's sprite, anchored: poses { name: [pose, ...] } painted by make(pose).
function* poseSprite(make, poses, anchor, fps = 4) {
  const fr = {}; for (const [name, list] of Object.entries(poses)) { fr[name] = []; for (const pose of list) { fr[name].push(make(pose)); yield; } }
  return bodyActor((q) => q, fr, anchor, { idleFps: fps });
}
const keysOf = (rows) => rows.map(([t, x, y, more]) => ({ t, ...(x == null ? {} : { x, y }), ...(more || {}) }));
// Lay painting b over a (same size).
function overlay(a, b) {
  const idx = b.names.map((nm) => { let i = a.names.indexOf(nm); if (i < 0) { i = a.names.length; a.names.push(nm); } return i; });
  for (let p = 0; p < b.grid.length; p++) if (b.grid[p] >= 0) a.grid[p] = idx[b.grid[p]];
  return a;
}
const ih = (i, s) => ((Math.imul(i + 1, 2654435761) ^ Math.imul(s + 7, 40503)) >>> 0) % 1000 / 1000;
const V0 = f({ x: 0, y: 0, scale: 1, squash: 1, up: 0 });

// ================================================================== the Gravitant Bell
// renderer.ts actor(): a hovering bell of teal-grey bronze (#54726e) edged in brass (#c0a66b), five dark bars (#252b2a) hanging
// from its mouth; elites.ts: "The Weight Below", movement hover, its pull ("gravity") drawing loose things to it; "A fallen transit
// bell still calls every loose thing toward its mouth." / "A bell that rings without a sound. Loose stones roll toward it before
// anyone hears it." Painted as one cast body of patinated bronze, verdigris running down it, brass bands and lip, a broken chain
// from its crown loop, five iron clappers hanging in the dark of its mouth; seen from below, as the Wayfarer would.
export const BELL_PALETTE = f({
  ink: "#040608", c0: "#080c10", c1: "#0e141a", c2: "#161e26", c3: "#222c36", c4: "#323e4a", c5: "#4a5866",
  s0: "#1e2e3a", s1: "#3a5466", s2: "#6a8a9c", s3: "#a8c4d0", s4: "#e0f0f4",
  b0: "#111817", b1: "#252b2a", b2: "#354644", b3: "#54726e", b4: "#7a9e94", b5: "#b0d0c4",
  r0: "#2e220e", r1: "#6e5626", r2: "#c0a66b", r3: "#ecd89c", r4: "#fff6d8",
  i0: "#0a0a0c", i1: "#1a1a1e", i2: "#34343a",
  tx: "#eef4f2",
});
export const BELL_SCENE = f({ dur: 9200, title: "The Gravitant Bell" });
const BELL_MATS = f({
  bronze: { ramp: ["ink", "b0", "b1", "b2", "b3", "b4", "b5"], tex: "bark", texK: .26, rim: "s3", rimDither: false, dither: .14 },
  brass: { ramp: ["b0", "r0", "r1", "r2", "r3"], tex: "soft", texK: .15, spec: .05, glint: "r4", rim: "r3", rimDither: false, dither: .14 },
  mouth: { ramp: ["ink", "ink", "b0"], dither: .1 },
  iron: { ramp: ["ink", "i0", "i1", "i2", "b2"], tex: "soft", texK: .15, spec: .03, glint: "s2", rim: "s2", rimDither: false, dither: .12 },
  chain: { ramp: ["ink", "i0", "i1", "i2", "b3"], spec: .05, glint: "s3", rim: "s2", rimDither: false, dither: .1 },
});
// The bell's silhouette: its radius down from the crown (y 0) to the lip (y 118), a cast bell's profile (crown, shoulder,
// waist, flare, sound bow, lip).
const BELL_PROFILE = f([[4, 18], [10, 27], [18, 33], [28, 35], [44, 36], [60, 37], [74, 40], [88, 46], [100, 54], [110, 60], [116, 62]]);
const bellR = (y) => { const P = BELL_PROFILE; if (y <= P[0][0]) return P[0][1]; for (let i = 1; i < P.length; i++) if (y <= P[i][0]) { const [a, ra] = P[i - 1], [b, rb] = P[i]; return ra + (rb - ra) * (y - a) / (b - a); } return P[P.length - 1][1]; };
// The bell, crown at o; `sway` a small lean of the clappers (radians); `lift` 0..1 the mouth's view (from below).
function bellParts({ sway = 0 }, o) {
  const P = [], X = (x) => o[0] + x, Y = (y) => o[1] + y;
  const e = (c, r, m, z = 0, sg = 0, rot = 0, blend = 6) => P.push({ k: "ell", c: [X(c[0]), Y(c[1]), z], r, m, rot, ...(sg ? { sg, blend } : {}) });
  const c = (a, b, r, m, za = 0, zb = za, sg = 0, blend = 3) => P.push({ k: "cap", a: [X(a[0]), Y(a[1]), za], b: [X(b[0]), Y(b[1]), zb], r, m, ...(sg ? { sg, blend } : {}) });
  // ONE cast body: thin slices along the profile melted into one surface (a lathe), rounder toward us than across
  P.push({ k: "lathe", cx: X(0), prof: [[Y(-1), 9], [Y(1), 14], ...BELL_PROFILE.map(([y, r]) => [Y(y), r])], z: 0, dz: .62, m: "bronze" });
  // the crown loop (the argent) and a broken chain hanging from it, three links and a snapped one, swung aside
  c([-7, 2], [-5, -10], [3.4, 3], "bronze", 4, 4, 2); c([7, 2], [5, -10], [3.4, 3], "bronze", 4, 4, 2); c([-5, -10], [5, -10], [3, 3], "bronze", 5, 5, 2);
  const links = [[0, -12], [-6, -21], [-14, -27], [-23, -30]];
  for (let i = 0; i + 1 < links.length; i++) { const [ax, ay] = links[i], [bx, by] = links[i + 1], dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy) || 1, nx = -dy / l * 2.2, ny = dx / l * 2.2;
    c([ax + nx, ay + ny], [bx + nx, by + ny], [1.6, 1.6], "chain", 6 + i, 6 + i); c([ax - nx, ay - ny], [bx - nx, by - ny], [1.6, 1.6], "chain", 6 + i, 6 + i); c([ax + nx, ay + ny], [ax - nx, ay - ny], [1.6, 1.6], "chain", 6 + i, 6 + i); }
  // brass bands round it, seen from below (each arcs up toward us), and the lip a thick brass ring
  const band = (y, r, z0 = 1) => { const R = bellR(y) + .6, n = 12, pts = []; for (let i = 0; i <= n; i++) { const a = Math.PI * i / n; pts.push([-Math.cos(a) * R, y - Math.sin(a) * 2.6, Math.sin(a) * R * .62 + z0]); }
    for (let i = 0; i < n; i++) c(pts[i].slice(0, 2), pts[i + 1].slice(0, 2), [r, r], "brass", pts[i][2], pts[i + 1][2], 3, 1.5); };
  band(22, 2.2); band(80, 1.6); band(92, 1.6);
  // the mouth from below: a brass lip all round, the dark inside, five iron clappers hanging in it and below it
  e([0, 117], [63.5, 7.5, 3], "brass", 44);
  e([0, 117.5], [57, 5, 2], "mouth", 48);
  for (let i = 0; i < 5; i++) { const x = (i - 2) * 13, top = [x * .92, 115], len = 38 - Math.abs(i - 2) * 4, bot = [x + Math.sin(sway + i) * 1.5, 115 + len];
    c(top, bot, [2.6, 2.2], "iron", 52, 53); c([bot[0], bot[1] - 3], [bot[0], bot[1] + 2], [3.8, 2.6], "iron", 54, 54); }
  return P;
}
const BELL_LIGHT = f({ key: [-.5, -.75, .45], keyK: .7, amb: .05, fill: .05, wrap: .2, gamma: 1.5, rim: [.2, -1], rimK: 1.4, outline: "ink", edgeRim: false, rough: 0, line: 5 });
// The stones the bell draws up: each from the floor along a curve into its mouth, shrinking as it goes into the dark.
function bellStones(calm, mouth) {
  const out = [];
  for (let i = 0; i < 22; i++) {
    const sx = 12 + ih(i, 3) * 156, sy = 272 + ih(i, 5) * 40, r = 2 + ih(i, 7) * 3.2, t0 = 2.3 + ih(i, 9) * 2.2, t1 = t0 + 3.4 + ih(i, 11) * 2, mx = sx + (mouth[0] - sx) * .45 + (ih(i, 13) - .5) * 30, my = sy - (sy - mouth[1]) * .55;
    const ramp = ih(i, 15) > .5 ? ["c1", "c3", "c5", "s2", "s3"] : ["c1", "c2", "c4", "s1", "s2"];
    if (calm) { const k = .2 + ih(i, 17) * .6; out.push({ shape: "ball", r, x: sx + (mx - sx) * k, y: sy + (my - sy) * k * 1.2, ramp, light: [-.2, -1] }); continue; }
    out.push({ shape: "ball", r, x: sx, y: sy, ramp, light: [-.2, -1], keys: [{ t: 0, x: sx, y: sy }, { t: t0, x: sx, y: sy }, { t: t0 + .5, x: sx + (ih(i, 19) - .5) * 3, y: sy - 4 }, { t: (t0 + t1) / 2 + .3, x: mx, y: my, r, alpha: 1 }, { t: t1, x: mouth[0] + (ih(i, 21) - .5) * 40, y: mouth[1] + 4, r: r * .6, alpha: 1 }, { t: t1 + .3, alpha: 0, r: r * .3 }] });
  }
  return out;
}
function* bellScene(calm) {
  const W = W0, H = H0, D = BELL_SCENE.dur / 1000, g = blank(W, H);
  // the Deep's lowest camp: a cavern wall far back, lit faintly by the shaft; the shaft of cold light from far overhead
  paintRock(g, W, H, [[-4, -4], [W + 4, -4], [W + 4, 272], [-4, 272]], { cell: 11, stretch: [1.2, 1.4], value: .04, gain: .4, grain: .02, dither: .2, crack: .14, ramp: ["ink", "c0", "c1", "c2", "c3"], key: [0, -.6, .7], lip: "c3", lipW: 1, lipMin: .55, seed: 7111,
    light: [{ x: 96, y: 120, r: 110, sx: .7, sy: 1.6, k: .25 }] }); yield;
  const shaft = [[70, -4], [124, -4], [150, 280], [44, 280]];
  paintBand(g, W, H, shaft, ["s2", "s1", "s0", "c3", "c2"], 0, 280, { tx: 4, ty: 30, grain: .3, dither: .9, seed: 7112 });
  // keep the shaft's pixels faint where the wall shows through: every other dark step of it
  let n = 0; for (let y = 0; y < 280; y++) for (let x = 40; x < 154; x++) { const p = y * W + x, v = g[p]; n++; if ((v === "c3" || v === "c2") && bay(x, y) < .5) g[p] = "c1"; }
  postWork(n); yield;
  // the cavern's near walls: huge dark masses framing the shaft, lit on their inner faces
  paintRock(g, W, H, [[-4, -4], [36, -4], [44, 60], [30, 140], [40, 220], [22, 300], [-4, 300]], { cell: 10, stretch: [.7, 1.6], value: .02, gain: .5, ramp: ["ink", "ink", "c0", "c1", "c2", "c3"], key: [.8, -.4, .5], lip: "s1", lipW: 1, lipMin: .55, seed: 7113 });
  paintRock(g, W, H, [[W + 4, -4], [150, -4], [140, 70], [154, 150], [146, 230], [164, 300], [W + 4, 300]], { cell: 10, stretch: [.7, 1.6], value: .02, gain: .45, ramp: ["ink", "ink", "c0", "c1", "c2", "c3"], key: [-.8, -.4, .5], lip: "s1", lipW: 1, lipMin: .6, seed: 7114 }); yield;
  // the camp's floor, a pale pool where the shaft falls, and rubble
  paintRock(g, W, H, [[-4, 268], [W + 4, 264], [W + 4, H + 4], [-4, H + 4]], { cell: 9, stretch: [2.2, .5], value: .05, gain: .6, ramp: ["ink", "c0", "c1", "c2", "c3", "c4"], key: [0, -.9, .4], lip: "c5", lipW: 1, lipMin: .5, seed: 7115,
    light: [{ x: 97, y: 284, r: 64, sx: 1.4, sy: .45, k: .45 }] });
  for (let i = 0; i < 9; i++) { const x = 8 + ih(i, 31) * 164, y = 276 + ih(i, 33) * 40, rx = 4 + ih(i, 35) * 9, ry = 2.5 + ih(i, 37) * 4, pts = Array.from({ length: 7 }, (_, k) => { const a = k / 7 * Math.PI * 2; return [x + Math.cos(a) * rx * (.8 + ih(k + i * 7, 39) * .4), y + Math.sin(a) * ry * (.8 + ih(k + i * 7, 41) * .4)]; });
    paintRock(g, W, H, pts, { cell: 4, value: .06, gain: .7, ramp: ["ink", "c1", "c2", "c3", "c4"], key: [-.2, -.9, .4], lip: "c5", lipW: 1, lipMin: .45, seed: 7120 + i }); }
  yield;
  const o = [96, 64], poses = calm ? { hang: [{ sway: .4 }] } : { hang: [{ sway: 0 }, { sway: .9 }] };
  const spr = yield* poseSprite((p) => paintBody(bellParts(p, o), { w: W, h: 230, mats: BELL_MATS, light: BELL_LIGHT, seed: 7116 }), poses, o, .8);
  const BK = calm ? [{ t: 0, x: 96, y: 64 }] : keysOf([[0, 96, 66], [2.2, 96, 66], [2.6, 96, 64], [5, 96, 62], [9.2, 96, 63]]);
  const mouth = [96, 182];
  const rings = calm ? [] : [2.4, 3.9, 5.4].flatMap((t, k) => [0, 1].map((j) => ({ shape: "circle", x: mouth[0], y: mouth[1], r: 0, dots: 48 + j * 16, stroke: j ? "s2" : "s3", alpha: 0,
    keys: [{ t: 0, r: 4, alpha: 0 }, { t: t + j * .15, r: 6, alpha: 0 }, { t: t + j * .15 + .1, alpha: 1 }, { t: t + j * .15 + 1.6, r: 70 + k * 8 + j * 10, alpha: 0 }] })));
  const sc = { id: "bellDeep", w: W, h: H, period: 8, still: .3, seed: 7110, palette: BELL_PALETTE, layers: [
    gridSprite("deep", g, W, H),
    smokeOf(calm, "shaftDust", [44, 0, 112, 270], { scale: [22, 40], ramp: ["c2", "s0", "s1"], threshold: .6, dither: .2, column: [97, 30, 46], light: [0, -1], lit: .5, speed: [0, -1], warpSpeed: [1, -1], seed: 7117 }),
    { id: "bell", kind: "image", sprite: spr, keys: BK, area: [0, 0, W, 240] },
    // the silent toll: the brass catches a light of its own, rising each time it rings
    { kind: "glow", x: 96, y: 181, r: 12, ring: 60, squash: 7, tint: "r3", amounts: [.2, .4, .6], into: ["ink", "b0", "b1", "b2", "r0", "r1", "r2", "r3", "r4"], only: ["bell"], falloff: 1.2, ...(calm ? { strength: .7 } : { level: [[0, 0], [2.3, 0], [2.5, .9], [3.4, .45], [3.9, 1], [4.8, .6], [5.4, 1.1], [9.2, 1]] }) },
    { kind: "glow", x: 96, y: 60, r: 64, squash: .9, tint: "s3", amounts: [.12, .24], into: ["b2", "b3", "b4", "b5", "s2", "s3"], only: ["bell"], falloff: 1.4, edgeOnly: true, rim: 2 },
    { id: "rings", kind: "vector", area: [0, 100, W, 170], view: { ...V0, squash: .32 }, shapes: rings.map((q) => ({ ...q, y: mouth[1] / .32 })) },
    { id: "stones", kind: "vector", area: [0, 150, W, 170], view: V0, shapes: bellStones(calm, mouth) },
    { id: "wayfarer", kind: "actor", sprite: wayfarerSprite(28), key: { "#": "ink", d: "c1", r: "s3", f: "r1", L: "r4", l: "r3" }, path: [{ t: 0, x: 62, y: 288, pose: "idle", face: "right" }], reach: [40, 250, 90, 290] },
    { kind: "glow", follow: "wayfarer", r: 20, squash: 1.2, tint: "r3", amounts: [.12, .24], into: ["c1", "c2", "c3", "c4", "c5", "r1", "r2"], falloff: 1.5, ...(calm ? {} : { flicker: .08 }) },
    smokeOf(calm, "floorMist", [0, 284, W, 36], { scale: [38, 9], ramp: ["c1", "c2", "c3", "s0"], threshold: .55, profile: [0, .5, 1], light: [0, -1], lit: .5, speed: [-1, 0], warpSpeed: [1, 1], seed: 7119 }),
    { kind: "particles", area: [30, 180, 130, 110], count: calm ? 10 : 34, drift: [0, -70], wobble: 3, bob: 1, ramp: ["c3", "c4", "s1", "s2"], cycles: 1, spread: 2, seed: 7121 },
    { kind: "particles", area: [60, 0, 70, 200], count: calm ? 8 : 20, drift: [2, 40], wobble: 2, bob: 1, ramp: ["s1", "s2", "s3"], cycles: 1, spread: 2, seed: 7122 },
  ] };
  return seqOf("gravitantBell", BELL_SCENE.title, { sc }, [{ scene: "sc", duration: BELL_SCENE.dur, transition: { kind: "fade", duration: 800 }, key: calm ? 6200 : 6600, captions: [nameCaption(BELL_SCENE.title, [D * 1000 - 3000, D * 1000], 300)] }], { color: "tx", shadow: "ink" });
}
export const gravitantBellSequenceGen = bellScene;

export const CAPTURE_PAINTED_7 = f({ gravitantBell: gravitantBellSequenceGen });
void sweptTail; void sculptRig; void vnoise;
