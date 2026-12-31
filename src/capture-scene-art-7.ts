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
import { paintBody, paintRock, paintBand, gridSprite, gridBody, stampBody, bodyActor, blank, PAINT_WORK } from "./capture-scene-paint.ts";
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
function bellParts({ sway = 0, lean = 0 }, o) {
  // `lean` the swing: every point sheared by `lean` pixels of x per pixel down from the crown (the bell turning about it)
  const P = [], X = (x, y) => o[0] + x + lean * y, Y = (y) => o[1] + y;
  const e = (c, r, m, z = 0, sg = 0, rot = 0, blend = 6) => P.push({ k: "ell", c: [X(c[0], c[1]), Y(c[1]), z], r, m, rot: rot + lean * .6, ...(sg ? { sg, blend } : {}) });
  const c = (a, b, r, m, za = 0, zb = za, sg = 0, blend = 3) => P.push({ k: "cap", a: [X(a[0], a[1]), Y(a[1]), za], b: [X(b[0], b[1]), Y(b[1]), zb], r, m, ...(sg ? { sg, blend } : {}) });
  // ONE cast body: a lathe of the profile, rounder toward us than across, leaning with the swing
  P.push({ k: "lathe", cx: X(0, -1), lean, prof: [[Y(-1), 9], [Y(1), 14], ...BELL_PROFILE.map(([y, r]) => [Y(y), r])], z: 0, dz: .62, m: "bronze" });
  // the crown loop (the argent) and a broken chain hanging from it, swinging against the bell's lean
  c([-7, 2], [-5, -10], [3.4, 3], "bronze", 4, 4, 2); c([7, 2], [5, -10], [3.4, 3], "bronze", 4, 4, 2); c([-5, -10], [5, -10], [3, 3], "bronze", 5, 5, 2);
  const sw = -lean * 60, links = [[0, -12], [-6 + sw * .2, -21], [-14 + sw * .5, -27], [-23 + sw, -30 + Math.abs(sw) * .3], [-28 + sw * 1.4, -24 + Math.abs(sw) * .4]];
  for (let i = 0; i + 1 < links.length; i++) { const [ax, ay] = links[i], [bx, by] = links[i + 1], dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy) || 1, nx = -dy / l * 2.2, ny = dx / l * 2.2;
    c([ax + nx, ay + ny], [bx + nx, by + ny], [1.6, 1.6], "chain", 6 + i, 6 + i); c([ax - nx, ay - ny], [bx - nx, by - ny], [1.6, 1.6], "chain", 6 + i, 6 + i); c([ax + nx, ay + ny], [ax - nx, ay - ny], [1.6, 1.6], "chain", 6 + i, 6 + i); }
  // brass bands round it, seen from below (each arcs up toward us), and the lip a thick brass ring
  const band = (y, r, z0 = 1) => { const R = bellR(y) + .6, n = 12, pts = []; for (let i = 0; i <= n; i++) { const a = Math.PI * i / n; pts.push([-Math.cos(a) * R, y - Math.sin(a) * 2.6, Math.sin(a) * R * .62 + z0]); }
    for (let i = 0; i < n; i++) c(pts[i].slice(0, 2), pts[i + 1].slice(0, 2), [r, r], "brass", pts[i][2], pts[i + 1][2], 3, 1.5); };
  band(22, 2.2); band(80, 1.6); band(92, 1.6);
  // the mouth from below: a brass lip all round, the dark inside, five iron clappers hanging in it and below it, hanging plumb
  // (they swing back against the bell's lean)
  e([0, 117], [63.5, 7.5, 3], "brass", 44);
  e([0, 117.5], [57, 5, 2], "mouth", 48);
  for (let i = 0; i < 5; i++) { const x = (i - 2) * 13, top = [x * .92, 115], len = 38 - Math.abs(i - 2) * 4, bot = [x + Math.sin(sway + i) * 1.5 - lean * 115 * .9, 115 + len];
    c(top, bot, [2.6, 2.2], "iron", 52, 53); c([bot[0], bot[1] - 3], [bot[0], bot[1] + 2], [3.8, 2.6], "iron", 54, 54); }
  return P;
}
const BELL_LIGHT = f({ key: [-.5, -.75, .45], keyK: .7, amb: .05, fill: .05, wrap: .2, gamma: 1.5, rim: [.2, -1], rimK: 1.4, outline: "ink", edgeRim: false, rough: 0, line: 5 });
// The stones the bell draws up: rough shards, each from the floor along a curve into its mouth, tumbling a little and shrinking
// as it goes into the dark; each a dark body, a lit facet toward the shaft above and a bright chip on its top edge.
function bellStones(calm, mouth) {
  const out = [];
  for (let i = 0; i < 22; i++) {
    const sx = 12 + ih(i, 3) * 156, sy = 272 + ih(i, 5) * 40, r = 2.4 + ih(i, 7) * 3.4, t0 = 2.3 + ih(i, 9) * 2.2, t1 = t0 + 3.4 + ih(i, 11) * 2, mx = sx + (mouth[0] - sx) * .45 + (ih(i, 13) - .5) * 30, my = sy - (sy - mouth[1]) * .55;
    const n = 5 + Math.floor(ih(i, 23) * 3), a0 = ih(i, 25) * 6.28, pts = Array.from({ length: n }, (_, k) => { const a = a0 + k / n * Math.PI * 2 + (ih(k + i * 9, 27) - .5) * .7, rr = r * (.65 + ih(k + i * 9, 29) * .6) * (k % 2 ? 1 : .85); return [Math.cos(a) * rr, Math.sin(a) * rr * .8]; });
    // the lit facet: the shard's points facing up (toward the shaft), closed through a point a little under its middle
    let top = 0; pts.forEach((q, k) => { if (q[1] < pts[top][1]) top = k; });
    const fa = [pts[(top + n - 1) % n], pts[top], pts[(top + 1) % n], [r * .1, r * .1]], chip = [pts[top], [pts[top][0] + r * .35, pts[top][1] + r * .2], [pts[top][0] - r * .3, pts[top][1] + r * .25]];
    const dark = ih(i, 15) > .5, body = dark ? "c1" : "c2", lit = dark ? "c5" : "s2", hi = dark ? "s2" : "s3", spin = (ih(i, 31) - .5) * 1.6;
    const shard = (points, fill) => calm ? { shape: "poly", points, fill, x: sx + (mx - sx) * (.2 + ih(i, 17) * .6), y: sy + (my - sy) * (.2 + ih(i, 17) * .6) * 1.2, rot: spin * .3 }
      : { shape: "poly", points, fill, x: sx, y: sy, keys: [{ t: 0, x: sx, y: sy, rot: 0 }, { t: t0, x: sx, y: sy, rot: 0 }, { t: t0 + .5, x: sx + (ih(i, 19) - .5) * 3, y: sy - 4, rot: spin * .1 }, { t: (t0 + t1) / 2 + .3, x: mx, y: my, scale: 1, alpha: 1, rot: spin * .5 }, { t: t1, x: mouth[0] + (ih(i, 21) - .5) * 40, y: mouth[1] + 4, scale: .6, alpha: 1, rot: spin }, { t: t1 + .3, alpha: 0, scale: .3 }] };
    out.push(shard(pts, body), shard(fa, lit), shard(chip, hi));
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
  const o = [96, 64], swing = [-.09, -.055, 0, .055, .09, .055, 0, -.055], poses = calm ? { hang: [{ sway: .4, lean: -.05 }] } : { hang: swing.map((lean, k) => ({ sway: k * .3, lean })) };
  const spr = yield* poseSprite((p) => paintBody(bellParts(p, o), { w: W, h: 230, mats: BELL_MATS, light: BELL_LIGHT, seed: 7116 }), poses, o, 1.6);
  const BK = calm ? [{ t: 0, x: 96, y: 64 }] : keysOf([[0, 96, 66], [2.2, 96, 66], [2.6, 96, 64], [5, 96, 62], [9.2, 96, 63]]);
  const mouth = [96, 182];
  const sc = { id: "bellDeep", w: W, h: H, period: 8, still: .3, seed: 7110, palette: BELL_PALETTE, layers: [
    gridSprite("deep", g, W, H),
    smokeOf(calm, "shaftDust", [44, 0, 112, 270], { scale: [22, 40], ramp: ["c2", "s0", "s1"], threshold: .6, dither: .2, column: [97, 30, 46], light: [0, -1], lit: .5, speed: [0, -1], warpSpeed: [1, -1], seed: 7117 }),
    { id: "bell", kind: "image", sprite: spr, keys: BK, area: [0, 0, W, 240] },
    // the silent toll: the brass catches a light of its own, rising each time it rings
    { kind: "glow", x: 96, y: 181, r: 12, ring: 60, squash: 7, tint: "r3", amounts: [.2, .4, .6], into: ["ink", "b0", "b1", "b2", "r0", "r1", "r2", "r3", "r4"], only: ["bell"], falloff: 1.2, ...(calm ? { strength: .7 } : { level: [[0, 0], [2.3, 0], [2.5, .9], [3.4, .45], [3.9, 1], [4.8, .6], [5.4, 1.1], [9.2, 1]] }) },
    { kind: "glow", x: 96, y: 60, r: 64, squash: .9, tint: "s3", amounts: [.12, .24], into: ["b2", "b3", "b4", "b5", "s2", "s3"], only: ["bell"], falloff: 1.4, edgeOnly: true, rim: 2 },
    // the silent toll: rings of bent light spreading out from its mouth, the cavern and the bell itself warping as each passes
    ...(calm ? [] : [{ id: "rings", kind: "ripple", x: mouth[0], y: mouth[1], area: [0, 60, W, 210], squash: 2.4, width: 10, amp: 6, rings: [2.4, 3.9, 5.4, 6.9].flatMap((t, k) => [[t, t + 2.2, 4, 92 + k * 6], [t + .25, t + 2.4, 2, 70 + k * 6]]),
      tint: "s3", amounts: [.15, .3], into: ["ink", "c0", "c1", "c2", "c3", "c4", "c5", "s0", "s1", "s2", "s3", "b1", "b2", "b3", "b4", "r1", "r2"] }]),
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

// ================================================================== the Choir of Knives
// renderer.ts actor(): a dark column (#211b29), six knives (#675174) standing out round it, a lilac light (#c28fe0) high on it;
// elites.ts: "The Divided Cantor", movement skitter, summons and splits; "Each orbiting shard sings one missing part of the body at
// its center." / "A segmented thing whose knives circle it like singers round a cantor." / "Struck together, its knives ring in a
// key no instrument uses." Painted as one column of stacked drums, each a barrel of dark violet stone banded in violet, a lilac
// crystal for a head, in the forbidden reading room it keeps; its six knives of violet steel circling it, each a flat blade turning
// edge-on as it passes the sides, catching the window's light on its face; then turning as one and fanning out at the viewer.
export const CHOIR_PALETTE = f({
  ink: "#050308", h0: "#0a0810", h1: "#120e1a", h2: "#1c1626", h3: "#2a2236", h4: "#3c3249", h5: "#574a66",
  c0: "#0e0b13", c1: "#211b29", c2: "#342a40", c3: "#4c3e5c", c4: "#675174", c5: "#8e74a0",
  l0: "#5a3c78", l1: "#9a6cc0", l2: "#c28fe0", l3: "#e6c8ff", l4: "#fff4ff",
  w0: "#2a2448", w1: "#4a3e78", w2: "#7a68aa", w3: "#b8a8dc",
  bk0: "#180f14", bk1: "#28171d", bk2: "#3a2226", bk3: "#523030", g1: "#7a5e34", g2: "#b89656", st: "#b4a8c8",
  tx: "#f2eaff",
});
export const CHOIR_SCENE = f({ shots: f({ room: 6600, close: 3800 }), title: "The Choir of Knives" });
const CHOIR_MATS = f({
  drum: { ramp: ["ink", "c0", "c1", "c2", "c3", "c4", "c5"], tex: "soft", texK: .12, rim: "w3", rimDither: false, dither: .12 },
  band: { ramp: ["c1", "c2", "l0", "l1", "l2"], emit: .2, tex: "soft", texK: .1, spec: .05, glint: "l4", rim: "l3", rimDither: false, dither: .12 },
  crown: { ramp: ["ink", "c1", "c3", "c4", "c5", "l1"], tex: "soft", texK: .1, spec: .04, glint: "l3", rim: "l3", rimDither: false, dither: .12 },
  gem: { ramp: ["c3", "l0", "l1", "l2", "l3", "l4"], emit: .3, facet: 5, facetTilt: .4, spec: .06, glint: "l4", dither: .1 },
  blade: { ramp: ["ink", "c1", "c2", "c3", "c4", "c5", "st"], vein: "c0", rim: "l3", rimDither: false, dither: .12 },
  edge: { ramp: ["c4", "st", "l3", "l4"], dither: .1 },
  hilt: { ramp: ["ink", "c0", "c1", "c2", "c3"], tex: "soft", texK: .2, rim: "c5", rimDither: false, dither: .1 },
  wrap: { ramp: ["ink", "ink", "c0", "c1"], dither: .1 },
  guard: { ramp: ["ink", "c0", "c2", "c4", "c5", "l2"], rim: "l2", rimDither: false, dither: .1 },
  flash: { ramp: ["l4", "l4"], emit: 1 },
});
const CHOIR_LIGHT = f({ key: [-.55, -.45, .7], keyK: .5, amb: .04, fill: .04, wrap: .2, gamma: 1.5, rim: [0, -1], rimK: 1.5, outline: "ink", edgeRim: false, rough: 0, line: 4 });
const CHOIR = f({ cx: 90, top: 56, base: 254, orbit: f([156, 66, 16, 40]), fan: f([118, 50]) });
// A knife: hilt end at `b`, pointing along unit `d` (screen), blade `len` long and `w` wide, at depth z; `tilt` the blade face's
// turn to the light ([nx, ny]); `gl` 0..1 where a glint rides its lit edge (-1 none). A real blade: two faces meeting at a
// ridge down its middle (each turned its own way to the light), a dark fuller down its first half, a bright bevel on its
// cutting edges, a long taper to a sharp point; a guard with rounded quillons, a wrapped grip, a pommel.
function knifeParts(P, b, d, len, w, z, tilt, gl = -1) {
  const n = [-d[1], d[0]], at = (k, s) => [b[0] + d[0] * len * k + n[0] * s, b[1] + d[1] * len * k + n[1] * s];
  const prof = [[0, .42], [.08, .46], [.5, .5], [.72, .4], [.88, .2], [1, 0]];
  const lit = n[0] * -.6 + n[1] * -.8 > 0 ? 1 : -1, tw = .5;
  for (const side of [-1, 1]) { const pts = [at(0, 0), ...prof.map(([k, r]) => at(k, side * r * w)), at(1, 0)], t = [tilt[0] + n[0] * side * tw, tilt[1] + n[1] * side * tw];
    P.push({ k: "mem", pts, z: z + (side === lit ? .4 : 0), m: "blade", veins: [[...at(.05, side * w * .06), ...at(.55, side * w * .04)]], veinW: Math.max(.5, w * .07), tilt: t }); }
  const er = Math.max(.4, w * .04); let prev = null;
  for (const [k, r] of prof.slice(1)) { const q = at(Math.min(.985, k), lit * r * w * .97); if (prev) P.push({ k: "cap", a: [prev[0], prev[1], z + 1], b: [q[0], q[1], z + 1], r: [er, er], m: "edge" }); prev = q; }
  if (gl >= 0) { const k = .12 + gl * .8, r = prof.reduce((acc, [kk, rr], i) => i && k >= prof[i - 1][0] && k <= kk ? prof[i - 1][1] + (rr - prof[i - 1][1]) * (k - prof[i - 1][0]) / (kk - prof[i - 1][0]) : acc, .3), q = at(k, lit * r * w * .8);
    P.push({ k: "ell", c: [q[0], q[1], z + 2], r: [Math.min(1.5, Math.max(.8, w * .09)), Math.min(1.5, Math.max(.8, w * .09)), 1], m: "flash" }); }
  const gw = Math.max(w * .72, 3.2), g0 = at(-.01, gw), g1 = at(-.01, -gw), gm = at(-.01, 0), gr = Math.max(1.1, w * .1);
  P.push({ k: "cap", a: [g0[0], g0[1], z + 2], b: [gm[0], gm[1], z + 2.6], r: [gr * .6, gr * 1.15], m: "guard" }); P.push({ k: "cap", a: [gm[0], gm[1], z + 2.6], b: [g1[0], g1[1], z + 2], r: [gr * 1.15, gr * .6], m: "guard" });
  const gl0 = at(-.02, 0), gl1 = [b[0] - d[0] * len * .24, b[1] - d[1] * len * .24], hr = Math.max(1, w * .1);
  for (let k = 0; k < 4; k++) { const t0 = k / 4, t1 = (k + 1) / 4, A = [gl0[0] + (gl1[0] - gl0[0]) * t0, gl0[1] + (gl1[1] - gl0[1]) * t0], B = [gl0[0] + (gl1[0] - gl0[0]) * t1, gl0[1] + (gl1[1] - gl0[1]) * t1];
    P.push({ k: "cap", a: [A[0], A[1], z + 1], b: [B[0], B[1], z + 1], r: [hr * (k % 2 ? .9 : 1.05), hr * (k % 2 ? .9 : 1.05)], m: k % 2 ? "wrap" : "hilt" }); }
  P.push({ k: "ell", c: [gl1[0] - d[0] * 1.6, gl1[1] - d[1] * 1.6, z + 2], r: [hr * 1.7, hr * 1.7, hr * 1.4], m: "guard" });
}
// The cantor's body: one tall sculpted form, ribbed segments flowing into each other (a lathe whose radius swells and narrows
// smoothly down it), widening to the floor like a robe; a carved crown of tapering points round the crystal head.
function choirBody(P, cx, y0, y1, r0, r1, ribs, z = 0) {
  const prof = [], N = 72; for (let i = 0; i <= N; i++) { const t = i / N, y = y0 + (y1 - y0) * t, base = r0 + (r1 - r0) * Math.pow(t, 1.6) + Math.sin(t * Math.PI) * 1.5, rib = .5 - .5 * Math.cos(t * ribs * Math.PI * 2);
    prof.push([y, base * (1 - .15 * rib * (1 - t * .4))]); }
  P.push({ k: "lathe", cx, prof, z, dz: .85, m: "drum" });
}
function choirCrown(P, cx, y, r, h, z, K = 1) {
  P.push({ k: "lathe", cx, prof: [[y - 2 * K, r * .55], [y + 3 * K, r * .9], [y + 7 * K, r * .75], [y + 11 * K, r * .55]], z, dz: .8, m: "crown" });
  for (let k = 0; k < 11; k++) { const a = Math.PI * 2 * k / 11 + .14, front = Math.sin(a), x = cx + Math.cos(a) * r * .92, zz = z + front * r * .8, tall = h * (.7 + .3 * (1 - Math.abs(Math.cos(a)))) * (k % 2 ? .72 : 1);
    P.push({ k: "cap", a: [x, y, zz], b: [x + Math.cos(a) * r * .35, y - tall, zz + front * 2], r: [1.9 * K, .3 * K], m: "crown" }); }
}
// The column and its six knives: `ph` the orbit's turn (radians), `fan` 0..1 from circling to fanned out at the viewer.
function choirParts({ ph = 0, fan = 0 }) {
  const P = [], C = CHOIR, cx = C.cx;
  choirBody(P, cx, C.top + 20, C.base - 6, 9, 22, 7);
  P.push({ k: "lathe", cx, prof: [[C.base - 8, 23], [C.base - 3, 27], [C.base, 28]], z: 0, dz: .7, m: "drum" });
  P.push({ k: "ell", c: [cx, C.top + 2, 12], r: [8.5, 17, 8], m: "gem" });
  choirCrown(P, cx, C.top + 14, 12, 20, 4);
  const [oy, rx, ry, rz] = C.orbit, [fy, fr] = C.fan;
  for (let i = 0; i < 6; i++) {
    const a = ph + i * Math.PI / 3, front = Math.sin(a);
    const ox = cx + Math.cos(a) * rx, oyy = oy + front * ry, oz = front * rz, ow = 10 * (.28 + .72 * Math.abs(front)), olen = 58;
    const fa = Math.PI * (-1.1 + i * .24), fx = cx + Math.cos(fa) * fr, fyy = fy + Math.sin(fa) * fr * .9, fz = 60, fw = 12, flen = 30;
    const k = fan * fan * (3 - 2 * fan), bx = ox + (fx - ox) * k, by = oyy + (fyy - oyy) * k;
    const d0 = [0, -1], d1 = [Math.cos(fa), Math.sin(fa)], dx = d0[0] + (d1[0] - d0[0]) * k, dy = d0[1] + (d1[1] - d0[1]) * k, dl = Math.hypot(dx, dy) || 1;
    const tilt = [Math.cos(a) * .7 * (1 - k) - d1[0] * .2 * k, -.25 + .1 * k];
    knifeParts(P, [bx, by + olen * .5 * (1 - k)], [dx / dl, dy / dl], olen + (flen - olen) * k, ow + (fw - ow) * k, oz + (fz - oz) * k, tilt, (ph * 1.7 + i * .23 + fan * .5) % 1);
  }
  return P;
}
// Shot 2, close and from below: the crystal head in its crown, the body under it, the six knives fanned round it, aimed out at
// the viewer (`k` 0..1: from gathered to fanned wide; `gl` the glint's run along them).
function choirCloseParts({ k = 1, gl = 0 }) {
  const P = [], cx = 90;
  choirBody(P, cx, 150, 268, 14, 34, 3, 3);
  P.push({ k: "ell", c: [cx, 108, 24], r: [19, 40, 17], m: "gem" });
  choirCrown(P, cx, 146, 26, 44, 10, 2.2);
  for (let i = 0; i < 6; i++) { const fa = Math.PI * (-.97 + i * .188), d = [Math.cos(fa), Math.sin(fa)], R = 30 + 30 * k, len = 42 + 18 * k;
    knifeParts(P, [cx + d[0] * R, 120 + d[1] * R * .95], d, len, 15 + 3 * k, 70, [d[0] * .5 - .1, -.2], (gl + i * .17) % 1); }
  return P;
}
function* choirScene(calm) {
  const W = W0, H = H0, g = blank(W, H), C = CHOIR;
  // the reading room: a back wall, a tall lancet window of violet night behind the column, its tracery dark across it
  paintRock(g, W, H, [[-4, -4], [W + 4, -4], [W + 4, 262], [-4, 262]], { cell: 10, stretch: [1.4, 1], value: .05, gain: .35, grain: .02, dither: .2, crack: .14, ramp: ["ink", "h0", "h1", "h2", "h3"], key: [0, .2, .8], lip: "h3", lipW: 1, lipMin: .6, seed: 7211,
    light: [{ x: 90, y: 120, r: 90, sx: .8, sy: 1.4, k: .2 }] }); yield;
  const win = [[58, 250], [58, 92], [62, 66], [72, 44], [90, 30], [108, 44], [118, 66], [122, 92], [122, 250]];
  paintBand(g, W, H, win, ["w3", "w2", "w1", "w0", "h2"], 40, 250, { tx: 8, ty: 14, grain: .2, seed: 7212 });
  let n = 0; for (let y = 28; y < 252; y++) for (let x = 56; x < 124; x++) { const p = y * W + x, v = g[p]; if (!v || v[0] !== "w") continue; n++;
    if (x === 74 || x === 106 || y === 120 || y === 186) g[p] = "h1"; }
  postWork(n); yield;
  // the shelves either side: tall cases of book spines (boards a few pixels wide, each its own colour), dark and close
  for (const [x0, x1, s] of [[-4, 50, 1], [130, W + 4, -1]]) {
    paintRock(g, W, H, [[x0, -4], [x1, -4], [x1, 300], [x0, 300]], { cell: 12, stretch: [.6, 2], value: .02, gain: .3, ramp: ["ink", "ink", "h0", "h1", "h2"], key: [s, -.2, .6], lip: "h3", lipW: 1, lipMin: .6, seed: 7213 + x0 });
    for (let k = 0; k < 7; k++) { const y0 = 20 + k * 36, xa = Math.max(0, x0 + (s > 0 ? 2 : 6)), xb = Math.min(W - 1, x1 - (s > 0 ? 6 : 2)); let x = xa;
      while (x < xb) { const bw = 2 + Math.floor(ih(x + k * 31, 3) * 3), bh = 22 + Math.floor(ih(x + k * 17, 5) * 9), lit = (s > 0 ? x - xa : xb - x) / (xb - xa), tone = ["bk0", "bk1", "bk2", "bk3", "h2"][Math.min(4, Math.floor(ih(x, k) * 3 + lit * 2))];
        for (let y = y0 + 30 - bh; y < y0 + 30; y++) for (let i = 0; i < bw && x + i < xb; i++) { const p = y * W + x + i; g[p] = i === bw - 1 ? "ink" : (y === y0 + 30 - bh + 3 && ih(x, k + 9) > .6) ? "g1" : tone; n++; }
        x += bw; }
      for (let x = xa; x < xb; x++) { g[(y0 + 30) * W + x] = "h3"; g[(y0 + 31) * W + x] = "ink"; } }
  }
  postWork(n); yield;
  // the floor: worn flags, a pale pool where the window falls
  paintRock(g, W, H, [[-4, 256], [W + 4, 256], [W + 4, H + 4], [-4, H + 4]], { cell: 10, stretch: [2.4, .5], value: .06, gain: .55, ramp: ["ink", "h0", "h1", "h2", "h3", "h4"], key: [0, -.8, .5], lip: "h4", lipW: 1, lipMin: .45, seed: 7215,
    light: [{ x: 90, y: 276, r: 60, sx: 1.4, sy: .5, k: .35 }] }); yield;
  const poses = calm ? { orbit: [{ ph: .3 }] } : { orbit: Array.from({ length: 6 }, (_, i) => ({ ph: i * Math.PI / 18 })), turn: [{ ph: .2, fan: .5 }], fan: [{ ph: 0, fan: 1 }] };
  const spr = yield* poseSprite((p) => paintBody(choirParts(p), { w: W, h: 268, mats: CHOIR_MATS, light: CHOIR_LIGHT, seed: 7216 }), poses, [0, 0], 6);
  const CK = calm ? [{ t: 0, x: 0, y: 0, pose: "orbit" }] : keysOf([[0, 0, 0, { pose: "orbit" }], [5.6, null, null, { pose: "turn" }], [6.0, null, null, { pose: "fan" }]]);
  // the singing: rings of lilac out from the knives, struck as they pass round
  const rings = calm ? [] : [1.6, 2.8, 4.0, 5.0, 6.05].flatMap((t, k) => [0, 1].map((j) => ({ shape: "circle", x: C.cx, y: (k === 4 ? C.fan[0] : C.orbit[0]) / .4, r: 0, dots: 56, stroke: j ? "l1" : "l3", alpha: 0,
    keys: [{ t: 0, r: 8, alpha: 0 }, { t: t + j * .12, r: 20, alpha: 0 }, { t: t + j * .12 + .08, alpha: 1 }, { t: t + j * .12 + 1.3, r: 96 + j * 12, alpha: 0 }] })));
  const sc = { id: "choirRoom", w: W, h: H, period: 8, still: .3, seed: 7210, palette: CHOIR_PALETTE, layers: [
    gridSprite("room", g, W, H),
    smokeOf(calm, "dust", [40, 30, 100, 230], { scale: [24, 36], ramp: ["h2", "w0", "w1"], threshold: .62, dither: .2, column: [90, 34, 40], light: [0, -1], lit: .5, speed: [0, -1], warpSpeed: [1, -1], seed: 7217 }),
    { kind: "glow", x: 90, y: 70, r: 76, squash: 1, tint: "l2", amounts: [.1, .2, .3], into: ["h1", "h2", "h3", "h4", "bk1", "bk2", "bk3", "l0", "l1"], only: ["room"], falloff: 1.4, ...(calm ? {} : { pulse: .25, pulseK: 3 }) },
    { id: "choir", kind: "image", sprite: spr, keys: CK, area: [0, 0, W, 270] },
    { kind: "glow", x: 90, y: 64, r: 48, squash: 1, tint: "l3", amounts: [.15, .3], into: ["c1", "c2", "c3", "c4", "c5", "l1", "l2", "l3"], only: ["choir"], falloff: 1.4, ...(calm ? {} : { pulse: .3, pulseK: 3 }) },
    { id: "rings", kind: "vector", area: [0, 40, W, 230], view: { ...V0, squash: .4 }, shapes: rings },
    smokeOf(calm, "floorMist", [0, 262, W, 58], { scale: [40, 9], ramp: ["h1", "h2", "h3", "w0"], threshold: .55, profile: [0, .5, 1], light: [0, -1], lit: .5, speed: [-1, 0], warpSpeed: [1, 1], seed: 7218 }),
    { kind: "particles", area: [30, 60, 120, 200], count: calm ? 10 : 30, drift: [0, -30], wobble: 4, bob: 1, ramp: ["l0", "l1", "l2"], cycles: 1, spread: 2, seed: 7219 },
  ] };
  // shot 2: the close, its own painted backdrop, kept quiet behind the head: dark stone, the window's arch a soft violet glow
  const gc = blank(W, H);
  paintRock(gc, W, H, [[-4, -4], [W + 4, -4], [W + 4, H + 4], [-4, H + 4]], { cell: 22, stretch: [.8, 1.6], value: .02, gain: .22, grain: .01, ramp: ["ink", "h0", "h1", "h2"], key: [0, -.2, .7], seed: 7221 }); yield;
  paintBand(gc, W, H, [[22, 330], [22, 120], [34, 64], [60, 22], [90, 6], [120, 22], [146, 64], [158, 120], [158, 330]], ["w1", "w0", "h3", "h2", "h1"], 30, 320, { tx: 30, ty: 40, grain: .06, dither: .6, seed: 7222 });
  postWork(W * H); yield;
  // the body runs on past the bottom of the frame, painted into the backdrop under the sprite
  const lb = paintBody([{ k: "lathe", cx: 90, prof: [[0, 33.6], [40, 35], [80, 37]], z: 3, dz: .85, m: "drum" }], { w: W, h: 72, mats: CHOIR_MATS, light: CHOIR_LIGHT, seed: 7227 }); stampBody(gc, W, H, lb, 0, 252);
  // the sprite's last rows cleared, so the body runs on into the backdrop's without an edge
  const closeMk = (p) => { const bb = paintBody(choirCloseParts(p), { w: W, h: 268, mats: CHOIR_MATS, light: CHOIR_LIGHT, seed: 7223 }); for (let q = 258 * W; q < 268 * W; q++) if (q % W > 40 && q % W < 140) bb.grid[q] = -1; return bb; };
  const close = yield* poseSprite(closeMk, calm ? { fan: [{ k: 1, gl: .4 }] } : { gather: [{ k: 0, gl: 0 }], fan: [{ k: 1, gl: .15 }, { k: 1, gl: .45 }, { k: 1, gl: .75 }] }, [0, 0], 3);
  const scC = { id: "choirClose", w: W, h: H, period: 8, still: .3, seed: 7220, palette: CHOIR_PALETTE, layers: [
    gridSprite("arch", gc, W, H),
    smokeOf(calm, "dustC", [10, 0, 160, 300], { scale: [30, 40], ramp: ["h2", "w0", "w1"], threshold: .72, dither: .2, light: [0, -1], lit: .5, speed: [0, -1], warpSpeed: [1, -1], seed: 7224 }),
    { id: "head", kind: "image", sprite: close, keys: calm ? [{ t: 0, x: 0, y: 0, pose: "fan" }] : keysOf([[0, 0, 0, { pose: "gather" }], [.45, null, null, { pose: "fan" }]]), area: [0, 0, W, 268] },
    { kind: "glow", x: 90, y: 112, r: 70, squash: 1, tint: "l3", amounts: [.12, .24, .36], into: ["c1", "c2", "c3", "c4", "c5", "l1", "l2", "l3"], only: ["head"], falloff: 1.5, ...(calm ? {} : { pulse: .3, pulseK: 3 }) },
    smokeOf(calm, "lowMist", [0, 250, W, 70], { scale: [40, 12], ramp: ["h1", "h2", "w0", "w1"], threshold: .55, profile: [0, .5, 1], light: [0, -1], lit: .5, speed: [-2, 0], warpSpeed: [1, 1], seed: 7225 }),
    { kind: "particles", area: [10, 20, 160, 260], count: calm ? 10 : 28, drift: [0, -26], wobble: 4, bob: 1, ramp: ["l0", "l1", "l2"], cycles: 1, spread: 2, seed: 7226 },
  ] };
  const T = CHOIR_SCENE.shots;
  return seqOf("knifeChoir", CHOIR_SCENE.title, { sc, scC }, [
    { scene: "sc", duration: T.room, transition: { kind: "fade", duration: 800 }, key: calm ? 3000 : 3400 },
    { scene: "scC", duration: T.close, key: calm ? 1800 : 2600, captions: [nameCaption(CHOIR_SCENE.title, [800, T.close], 300)] },
  ], { color: "tx", shadow: "ink" });
}
export const knifeChoirSequenceGen = choirScene;

// ================================================================== the Void Sentinel
// renderer.ts actor(): a dark ovoid (#282333) rimmed in lilac (#b896cf), a visor band (#645375) across it with a lilac eye in it,
// seven tentacles (#645375 and #282333) curling from under it; its Close View (close-view-arcology-models.ts): an oval shell with
// a dorsal crest carrying one large lit eye with a dark slit pupil between a heavy upper lid and a fixed lower lid, seven
// independently curling tapered tentacles. "Lamps burn lower in a room one has passed through." / "Some say it is not watching
// the room at all, but something behind it." Painted as one shell of dark violet, the visor band raised round it, a tall swept
// crest of spines and webbing on its crown; the eye wet and deep, a lilac iris dark at its rim and bright at its heart round a
// lens-shaped pupil, a glint on it; seven muscular tentacles, each one swept spline tapering from a thick root to a coiled tip,
// sheen ridges along it and suckers on its inner curve. The light plan (pre-review pass, 2026-12-31): a hall gone almost black,
// a shaft of cold light falling far behind it (its silhouette and rim), the dying lamps either side warm on the stone and on its
// flank (the key), and its own eye lighting its face lilac; fog lying in planes between the arches.
export const SENT_PALETTE = f({
  ink: "#040306", h0: "#09080c", h1: "#111017", h2: "#1b1922", h3: "#282530", h4: "#3a3542", h5: "#524b58",
  a0: "#3a1e0c", a1: "#7a4418", a2: "#c47a2c", a3: "#f2b45a", a4: "#fff0c0", ws1: "#3a2a22", ws2: "#5e4230", ws3: "#8a6444",
  v0: "#0e0b12", v1: "#1a1622", v2: "#282333", v3: "#3a3248", v4: "#4e4362", v5: "#645375", v6: "#8a78a0", wv: "#a07c8c",
  l0: "#5e4a7a", l1: "#8e72b0", l2: "#b896cf", l3: "#e2ccf2", l4: "#fbf4ff", f0: "#141a2a", f1: "#24304a", f2: "#3e5072", f3: "#64809e", f4: "#a2bcd2", f5: "#dceaf2",
  tx: "#f2ecf6",
});
export const SENT_SCENE = f({ dur: 9800, title: "The Void Sentinel" });
const SENT_MATS = f({
  shell: { ramp: ["ink", "v0", "v1", "v2", "v3", "v4", "v5", "v6"], tex: "soft", texK: .14, rim: "l2", rimDither: false, spec: .02, glint: "l3", dither: .12 },
  visor: { ramp: ["v0", "v1", "v3", "v4", "v5", "v6", "l1"], tex: "plate", texK: .1, rim: "l3", rimDither: false, spec: .03, glint: "l3", dither: .12 },
  tent: { ramp: ["ink", "v0", "v1", "v2", "v3", "v4", "v5"], tex: "soft", texK: .1, rim: "l1", rimDither: false, spec: .025, glint: "l2", dither: .12 },
  ridge: { ramp: ["ink", "v0", "v1", "v2", "v3", "v5", "v6"], tex: "soft", texK: .1, rim: "l2", rimDither: false, spec: .035, glint: "l3", dither: .12 },
  sucker: { ramp: ["v0", "v1", "v3", "v4", "v6"], spec: .04, glint: "l1", dither: .1 },
  spine: { ramp: ["ink", "v1", "v3", "v5", "l1"], spec: .05, glint: "l3", rim: "l3", rimDither: false, dither: .1 },
  crest: { ramp: ["ink", "v0", "v1", "v2", "v3", "v4"], vein: "v1", trans: .12, rim: "l2", rimDither: false, dither: .12 },
  socket: { ramp: ["ink", "ink", "v0", "v1"], dither: .1 },
  eye: { ramp: ["v0", "v2", "v4", "l0", "l1"], emit: .2, fres: -.8, spec: .03, glint: "l4", dither: .12 },
  iris: { ramp: ["ink", "v2", "l0", "l1", "l2", "l3"], emit: .36, fres: -1.2, dither: .25 },
  core: { ramp: ["l0", "l1", "l2", "l3", "l4"], emit: .7, fres: -.9, dither: .3 },
  catch: { ramp: ["l4", "l4"], emit: 1 },
  pupil: { ramp: ["ink", "ink", "v0"], dither: .05 },
  lid: { ramp: ["ink", "v0", "v1", "v2", "v3", "v4"], tex: "soft", texK: .1, rim: "l2", rimDither: false, dither: .12 },
});
const SENT_LIGHT = f({ key: [.65, -.3, .7], keyK: .95, amb: .02, fill: .03, wrap: .12, gamma: 1.8, rim: [-.35, -1], rimK: 1.9, outline: "ink", edgeRim: false, rough: 0, line: 5 });
// One tentacle's spine (sculpt units about the shell's middle): from its root under the shell, out and down, turning ever
// faster toward its tip into a coil; `ph` the curl phase (a slow writhe along it).
function tentaclePath(i, ph) {
  const a = (i - 3) / 3, s = i === 3 ? (Math.sin(ph * Math.PI * 2) > 0 ? 1 : -1) : Math.sign(a), L = 128 + ih(i, 71) * 40 - Math.abs(a) * 14, N = 14, turn = Math.PI * (1.0 + ih(i, 73) * .5);
  let x = a * 17, y = 24, th = Math.PI / 2 - a * (.42 + ih(i, 75) * .2); const pts = [[x * .85, 20]];
  for (let k = 1; k <= N; k++) { const u = k / N, ds = L / N * (1 - u * .45);
    th += -s * turn * (Math.pow(u, 4) - Math.pow((k - 1) / N, 4)) + s * .05 * (u < .5 ? 1 : 0) + Math.sin(ph * Math.PI * 2 + i * 1.7 + u * 4.2) * .14 * (1 - u * .5);
    x += Math.cos(th) * ds; y += Math.sin(th) * ds; pts.push([x, y]); }
  return { pts, s };
}
// The Sentinel about o (its shell's middle): `lid` 0..1 (shut to open), `look` [x, y] the pupil's turn (-1..1), `ph` the
// tentacles' curl phase.
function sentinelParts({ lid = .5, look = [0, 0], ph = 0 }, o) {
  const R = sculptRig(o, 1), P = R.P, RX = 30, RY = 40, ex = 6, ey = -8, shellR = (y) => RX * Math.sqrt(Math.max(0, 1 - (y / RY) ** 2));
  // seven tentacles, each one swept spline: thick and muscular at the root, tapering to a coiled tip; a sheen ridge every few
  // pixels along it (the lit side only) and suckers down its inner curve
  const order = [0, 6, 1, 5, 2, 4, 3];
  for (const i of order) { const { pts, s } = tentaclePath(i, ph), z = 6 - Math.abs(i - 3) * 2.6 + (i % 2 ? -3 : 0), rf = (k) => .4 + 6.4 * Math.pow(1 - k, 1.35) * (1 + .1 * Math.sin(k * 9));
    const mats = []; for (let k = 0; k < 18; k++) mats.push([k / 18, k % 2 ? "ridge" : "tent"]);
    const T = sweptTail(R, pts, rf, .45, mats, z, z - 5, 30, 3 + i);
    for (let j = 3; j < T.n - 2; j += 2) { const r = T.rad[j]; if (r < 1.3) continue; const [tx, ty] = T.tan[j], nx = s > 0 ? ty : -ty, ny = s > 0 ? -tx : tx, zz = z + (z - 5 - z) * j / T.n;
      P.push({ k: "ell", c: [o[0] + T.pts[j][0] + nx * r * .7, o[1] + T.pts[j][1] + ny * r * .7, zz + r * .6], r: [r * .3 + .3, r * .3 + .3, r * .3], m: "sucker" }); } }
  // the shell: one tall ovoid
  R.e([0, 0, 0], [RX, RY, 25], "shell", 0, 1);
  // the crest: four spines rising off its crown and swept back, webbing between them, scalloped
  const sp = [[[-9, -34], [-20, -56], [-34, -70]], [[-3, -37], [-10, -62], [-22, -82]], [[3, -38], [0, -60], [-6, -78]], [[9, -36], [10, -52], [6, -64]]];
  R.mem([[-11, -33], [-20, -56], [-34, -70], [-24, -64], [-10, -62], [-22, -82], [-12, -70], [0, -60], [-6, -78], [2, -64], [10, -52], [6, -64], [12, -48], [12, -34]], 4, "crest", { veins: sp.flatMap(([a, b, c]) => [[a[0], a[1], b[0], b[1]], [b[0], b[1], c[0], c[1]]]), veinW: .8 });
  for (const [a, b, c] of sp) { R.c(a, b, 2.8, 1.5, "spine", 7, 9, 7); R.c(b, c, 1.5, .3, "spine", 7, 7, 5); }
  // the visor: a plate hugging the shell's own curve round its upper third, a little proud of it
  const vp = []; for (let y = -26; y <= 8; y += 2) vp.push([o[1] + y, shellR(y) + (y <= -24 || y >= 6 ? .6 : 2.6)]);
  P.push({ k: "lathe", cx: o[0], prof: vp, z: 0, dz: 25 / 30, m: "visor" });
  // the one great eye: a dark socket, the wet orb in it, the iris dark at its rim and bright at its heart, a lens-shaped pupil,
  // a glint on it toward the light and a small second one
  const lx = ex + look[0] * 5, ly = ey + look[1] * 3;
  R.e([ex, ey, 25], [19.5, 15.5, 4], "socket", 0, 0);
  R.e([ex, ey, 26], [17, 13.5, 5.5], "eye", 0, 0);
  R.e([lx, ly, 28], [11.2, 10.8, 5], "iris", 0, 0); R.e([lx, ly, 29.4], [7.2, 8, 3.4], "core", 0, 0);
  const ph2 = 10.5 - Math.abs(look[1]) * 2; R.mem([[lx, ly - ph2], [lx + 3.2, ly - ph2 * .3], [lx + 3.2, ly + ph2 * .3], [lx, ly + ph2], [lx - 3.2, ly + ph2 * .3], [lx - 3.2, ly - ph2 * .3]], 33.2, "pupil");
  R.e([lx + 4.4, ly - 4.2, 34], [2.3, 1.9, 1], "catch", 0, 0); R.e([lx - 3.6, ly + 4.6, 33.8], [.8, .8, .6], "catch", 0, 0);
  // the heavy upper lid, a dark hood whose lower edge comes down across the eye (lid 0: shut); the lower lid a fixed lip
  const top = ey - 9 + 18 * (1 - lid), arc = (y0, bow, n = 8) => Array.from({ length: n + 1 }, (_, k) => { const t = k / n * 2 - 1; return [ex + t * 17.5, y0 + bow * (1 - t * t)]; });
  R.e([ex, top - 10, 33], [19, 10, 2.5], "lid", 0, 0);
  const up = arc(top + 1, -3.5), lo = arc(ey + 11.5, 2.5);
  for (let k = 0; k + 1 < up.length; k++) R.c(up[k], up[k + 1], 2.4, 2.4, "lid", 0, 35, 35);
  for (let k = 0; k + 1 < lo.length; k++) R.c(lo[k], lo[k + 1], 1.8, 1.8, "lid", 0, 34, 34);
  return P;
}
// The hall: arches receding toward the far end, each pillar's lamp; `S` the arches' scales, near to far.
const HALL = f({ vp: f([90, 150]), S: f([1, .62, .4, .27, .18]), hw: 92, pw: 24, ht: 236, lamp: 128 });
const archAt = (s) => { const [vx, vy] = HALL.vp, base = vy + (304 - vy) * s; return { s, base, hw: HALL.hw * s, pw: HALL.pw * s, top: base - HALL.ht * s, lampY: base - HALL.lamp * s, cx: vx }; };
function* sentinelScene(calm) {
  const W = W0, H = H0, D = SENT_SCENE.dur / 1000, g = blank(W, H), [vx, vy] = HALL.vp;
  paintRock(g, W, H, [[-4, -4], [W + 4, -4], [W + 4, H + 4], [-4, H + 4]], { cell: 12, stretch: [1, 1.3], value: .0, gain: .25, ramp: ["ink", "h0", "h1", "h2"], key: [0, .2, .8], seed: 7311 }); yield;
  // the far end: a shaft of cold light falling from a break in the vault far behind, bright where it meets the floor
  paintBand(g, W, H, [[vx - 9, -4], [vx + 15, -4], [vx + 30, vy + 32], [vx - 26, vy + 32]], ["h1", "f0", "f1", "f2", "f3", "f4"], 0, vy + 40, { tx: 3, ty: 40, grain: .35, dither: .9, seed: 7312 });
  let n = 0; for (let y = 0; y < vy + 33; y++) for (let x = vx - 30; x < vx + 32; x++) { const p = y * W + x, v = g[p]; n++; if (v && v[0] === "f" && bay(x, y) < .32 * (1 - y / (vy + 33))) g[p] = "h1"; }
  postWork(n);
  // the floor: flags running away to the far end, pale where the shaft falls, a warm pool under each lamp
  const lit = [{ x: vx + 2, y: vy + 36, r: 46, sx: 1.4, sy: .45, k: .75 }, { x: vx, y: 250, r: 110, sx: .3, sy: 1, k: .18 }, ...HALL.S.slice(0, 4).flatMap((s) => { const A = archAt(s); return [{ x: A.cx - A.hw, y: A.base + 4 * s, r: 44 * s, sx: 1.3, sy: .5, k: .5 }, { x: A.cx + A.hw, y: A.base + 4 * s, r: 44 * s, sx: 1.3, sy: .5, k: .5 }]; })];
  paintRock(g, W, H, [[-4, 300], [vx - 20, vy + 30], [vx + 20, vy + 30], [W + 4, 300], [W + 4, H + 4], [-4, H + 4]], { cell: 8, stretch: [2.2, .5], value: .0, gain: .3, ramp: ["ink", "h0", "h1", "h2", "h3", "f1", "f2"], key: [0, -.8, .5], lip: "h3", lipW: 1, lipMin: .55, seed: 7313, light: lit }); yield;
  // the arches, far to near: two pillars and a pointed vault each, their inner faces warm by their lamps, the far ones sunk in fog
  for (let i = HALL.S.length - 1; i >= 0; i--) { const A = archAt(HALL.S[i]), sd = 7314 + i * 3, warm = i < 4 ? .3 : .05, far = i > 2, mid = i === 2;
    const pr = far ? ["h1", "f0", "f1", "f2"] : mid ? ["ink", "h0", "h1", "h2", "f0", "f1"] : ["ink", "ink", "h0", "h1", "h2", "h3", "ws1", "ws2"];
    for (const d of [-1, 1]) { const xi = A.cx + d * A.hw, xo = xi + d * A.pw;
      paintRock(g, W, H, [[Math.min(xi, xo), A.top + 60 * A.s], [Math.max(xi, xo), A.top + 60 * A.s], [Math.max(xi, xo), A.base], [Math.min(xi, xo), A.base]], { cell: Math.max(3, 10 * A.s), stretch: [.8, 1.6], value: far ? .25 : .0, gain: far ? .2 : .35, ramp: pr, key: [-d * .8, -.2, .6], lip: far ? "f2" : "h4", lipW: 1, lipMin: .6, seed: sd + d,
        light: [{ x: xi, y: A.lampY, r: 70 * A.s, k: warm * 2.2 }] }); }
    const arc = (r, n = 12) => Array.from({ length: n + 1 }, (_, k) => { const t = k / n, a = Math.PI * (1 + t); return [A.cx + Math.cos(a) * r, A.top + 60 * A.s + Math.sin(a) * r * 1.25 * (1 - .25 * Math.abs(Math.cos(a)))]; });
    const outer = arc(A.hw + A.pw), inner = arc(A.hw).reverse();
    paintRock(g, W, H, [...outer, ...inner], { cell: Math.max(3, 9 * A.s), stretch: [1, 1], value: far ? .22 : .0, gain: far ? .2 : .3, ramp: far ? ["h1", "f0", "f1", "f2"] : mid ? ["ink", "h0", "h1", "h2", "f0"] : ["ink", "ink", "h0", "h1", "h2", "h3"], key: [0, .6, .6], lip: far ? "f2" : "f1", lipW: 1, lipMin: .6, seed: sd + 2 });
    if (i < 4) for (const d of [-1, 1]) { const lx = Math.round(A.cx + d * (A.hw + A.pw * .5)), ly = Math.round(A.lampY), sz = Math.max(1, Math.round(3 * A.s));
      for (let y = ly; y <= ly + sz * 2; y++) for (let x = lx - sz; x <= lx + sz; x++) if (x >= 0 && x < W) g[y * W + x] = y === ly || y === ly + sz * 2 ? "ws2" : "a1"; }
    yield; }
  postWork(W * 40);
  // the Sentinel: drifting with its eye half-lidded, stopping, the lid lifting, the pupil sliding past the viewer
  const o = [90, 96], mk = (p) => paintBody(sentinelParts(p, o), { w: W, h: 262, mats: SENT_MATS, light: SENT_LIGHT, seed: 7316 });
  const poses = calm ? { past: [{ lid: 1, look: [-.8, -.7], ph: .3 }] } : { drift: [{ lid: .35, ph: 0 }, { lid: .35, ph: .33 }, { lid: .35, ph: .66 }], open: [{ lid: 1, ph: .2 }], past: [{ lid: 1, look: [-.8, -.7], ph: .45 }] };
  const spr = yield* poseSprite(mk, poses, o, 1.5);
  // its way down the hall: from the far end to the near arch, passing each arch at its scale (the lamps there burn lower)
  const pass = [1.4, 2.7, 3.7, 4.6, 5.5], SK = calm ? [{ t: 0, x: 90, y: 150, scale: 1, pose: "past" }] : keysOf([[0, 90, vy + 4, { scale: .16, pose: "drift", alpha: 0 }], [.8, 90, vy + 4, { scale: .17, alpha: 1 }], ...HALL.S.slice().reverse().map((s, k) => [pass[k], 90, vy + 4 + (150 - vy - 4) * s, { scale: s }]), [6.0, 90, 150, { scale: 1 }], [6.3, null, null, { pose: "open" }], [7.3, null, null, { pose: "past" }]]);
  const lamps = HALL.S.slice(0, 3).flatMap((s, i) => { const A = archAt(s), tp = pass[4 - i]; return [-1, 1].map((d) => ({ kind: "glow", x: Math.round(A.cx + d * (A.hw + A.pw * .5)), y: Math.round(A.lampY), r: Math.round(56 * s), squash: .8, tint: "a3", amounts: [.16, .32, .48], into: ["h0", "h1", "h2", "h3", "h4", "h5", "ws1", "ws2", "ws3", "a1", "a2", "a3"], only: ["hall"], falloff: 1.3, dither: .6,
    ...(calm ? { strength: .35 } : { level: [[0, 1], [tp - .2, 1], [tp + .5, .32]] }) })); });
  const flames = HALL.S.slice(0, 4).flatMap((s, i) => { const A = archAt(s), tp = pass[4 - i], k = Math.max(.5, 2.6 * s); return [-1, 1].flatMap((d) => { const x = Math.round(A.cx + d * (A.hw + A.pw * .5)), y = Math.round(A.lampY) - 1;
    const kk = calm ? [] : [{ t: 0, scale: 1 }, { t: tp - .2, scale: 1 }, { t: tp + .5, scale: .45 }];
    return [{ shape: "poly", points: [[0, -3.4 * k], [1.4 * k, -.6 * k], [0, 1 * k], [-1.4 * k, -.6 * k]], x, y, fill: "a2", keys: kk, scale: calm ? .45 : 1 }, { shape: "poly", points: [[0, -2 * k], [.7 * k, -.3 * k], [0, .6 * k], [-.7 * k, -.3 * k]], x, y, fill: "a4", keys: kk, scale: calm ? .45 : 1 }]; }); });
  const sc = { id: "lampHall", w: W, h: H, period: 8, still: .3, seed: 7310, palette: SENT_PALETTE, layers: [
    gridSprite("hall", g, W, H),
    // the shaft's light, a column of cold dust turning in it, and the fog lying in the far bays
    { kind: "glow", x: vx + 2, y: vy + 30, r: 40, squash: 2, tint: "f4", amounts: [.2, .4, .6], into: ["h1", "h2", "h3", "f0", "f1", "f2", "f3"], only: ["hall"], falloff: 1.2, dither: .6 },
    smokeOf(calm, "farFog", [10, vy - 6, 160, 44], { scale: [40, 8], ramp: ["f0", "f1", "f2", "f3"], threshold: .57, dither: .12, edge: .03, profile: [0, .6, 1], light: [0, -1], lit: .5, speed: [1, 0], warpSpeed: [1, -1], seed: 7321 }),
    ...lamps,
    { id: "flames", kind: "vector", area: [0, 60, W, 200], view: V0, shapes: flames },
    smokeOf(calm, "hallMist", [0, 196, W, 50], { scale: [44, 9], ramp: ["h2", "h3", "f0", "f1"], threshold: .6, dither: .2, profile: [0, .5, 1], light: [0, -1], lit: .5, speed: [-1, 0], warpSpeed: [1, -1], seed: 7317 }),
    { id: "sentinel", kind: "image", sprite: spr, keys: SK, area: [0, 0, W, H] },
    // the shaft behind it rims its silhouette cold; its own eye lights its face and the roots of its arms lilac
    { kind: "glow", x: 92, y: 120, r: 110, squash: .9, tint: "f4", amounts: [.35, .6], into: ["ink", "v0", "v1", "v2", "v3", "v4", "v5", "f1", "f2", "l1"], only: ["sentinel"], edgeOnly: true, rim: 2, falloff: .5 },
    { kind: "glow", x: 96, y: 144, r: 58, squash: 1, tint: "l2", amounts: [.2, .38, .56], into: ["v1", "v2", "v3", "v4", "v5", "v6", "l1", "l2", "l3", "l4"], only: ["sentinel"], falloff: 1.5, ...(calm ? {} : { rise: [6.2, 7.0] }) },
    smokeOf(calm, "floorMist", [0, 266, W, 54], { scale: [40, 9], ramp: ["h0", "h1", "h2", "f0"], threshold: .55, profile: [0, .5, 1], light: [0, -1], lit: .5, speed: [-2, 0], warpSpeed: [1, 1], seed: 7318 }),
    { kind: "particles", area: [vx - 26, 20, 56, 160], count: calm ? 8 : 22, drift: [0, 18], wobble: 3, bob: 1, ramp: ["f2", "f3", "f4"], cycles: 1, spread: 2, seed: 7319 },
  ] };
  return seqOf("voidSentinel", SENT_SCENE.title, { sc }, [{ scene: "sc", duration: SENT_SCENE.dur, transition: { kind: "fade", duration: 800 }, key: calm ? 6000 : 8200, captions: [nameCaption(SENT_SCENE.title, [D * 1000 - 2800, D * 1000], 300)] }], { color: "tx", shadow: "ink" });
}
export const voidSentinelSequenceGen = sentinelScene;

// ================================================================== the Vesperwing, the Ashen Meridian
// renderer.ts actor(): a narrow dark body (#251d1d), two angular rust-red wings (#8b4b35) raised up and out from its shoulders, an
// orange ember (#ed8a45) high on its body; elites.ts: "The Ashen Meridian", base form the veil moth, hovering, diving; "A winged
// hunter of the hour when the light goes grey." / "Its ruined wings measure the Corridor by the shadows they erase." Painted as one
// dark moth-hunter, a long tapering abdomen, feathered antennae, hooked forelegs, an ember burning in its chest; its forewings
// and hindwings membranes of rust, torn along their trailing edges and holed, glowing where the low sun comes through them.
export const VESPER_PALETTE = f({
  ink: "#060405", sk0: "#1c1620", sk1: "#2e2230", sk2: "#4a2c30", sk3: "#7a3a2c", sk4: "#b4562c", sk5: "#e68a44", sk6: "#ffd08a",
  gy0: "#2a2a2e", gy1: "#46464c", gy2: "#6a686c", gy3: "#8e8a8a",
  as0: "#0e0c0e", as1: "#1a1618", as2: "#2a2224", as3: "#3e3230", as4: "#5a4640", as5: "#7e6252",
  d0: "#0a0707", d1: "#251d1d", d2: "#3a2a26", d3: "#54403a",
  r0: "#2e1610", r1: "#5a2c1e", r2: "#8b4b35", r3: "#b2643c", r4: "#d88a52",
  e0: "#7a2c10", e1: "#ed8a45", e2: "#ffc070", e3: "#fff0c8",
  tx: "#fff2e6",
});
export const VESPER_SCENE = f({ dur: 9600, title: "The Vesperwing" });
const VESPER_MATS = f({
  body: { ramp: ["ink", "d0", "d1", "d2", "d3"], tex: "soft", texK: .15, rim: "e1", rimDither: false, dither: .12 },
  belly: { ramp: ["ink", "d0", "d1", "d2", "d3", "as5"], tex: "soft", texK: .12, emit: .2, rim: "e1", rimDither: false, dither: .12 },
  fur: { ramp: ["ink", "d0", "d1", "d2", "r1"], tex: "fur", texK: .3, rim: "sk5", rimDither: false, dither: .14 },
  wing: { ramp: ["d0", "r0", "r1", "r2", "r3", "r4"], tex: "scales", texK: .34, vein: "d1", trans: .3, rim: "e1", rimDither: false, dither: .14 },
  hind: { ramp: ["d0", "r0", "r1", "r2", "r3"], tex: "scales", texK: .3, vein: "d1", trans: .25, rim: "sk5", rimDither: false, dither: .14 },
  wingDark: { ramp: ["d0", "d1", "r0", "r1", "r2", "r3"], tex: "scales", texK: .3, vein: "ink", trans: .2, dither: .14 },
  wingAsh: { ramp: ["d2", "as4", "as5", "gy3", "sk5", "sk6"], tex: "scales", texK: .4, emit: .12, vein: "d1", trans: .2, dither: .16 },
  seg: { ramp: ["ink", "ink", "d0", "d1"], tex: "soft", texK: .1, rim: "e0", rimDither: false, dither: .1 },
  ember: { ramp: ["e0", "e1", "e2", "e3"], emit: .7, dither: .3 },
  eye: { ramp: ["ink", "d0", "d1"], spec: .2, glint: "e2" },
  leg: { ramp: ["ink", "d0", "d1", "d2"], rim: "sk5", rimDither: false },
});
const VESPER_LIGHT = f({ key: [0, -.4, .6], keyK: .3, amb: .04, fill: .05, wrap: .15, gamma: 1.6, rim: [0, 1], rimK: 1.7, outline: "ink", edgeRim: false, rough: 0, line: 4 });
// The hunter about o (its thorax): `beat` -1..1 the wings' stroke (raised to lowered).
function vesperParts({ beat = 0 }, o) {
  const R = sculptRig(o, 1), P = R.P, lift = -beat * 22;
  // the forewings: angular, raised up and out, the trailing edge torn into ragged points, a few holes eaten through
  for (const d of [-1, 1]) {
    const tip = [d * 86, -66 + lift], root = [d * 5, -8], lead = [[d * 24, -30 + lift * .3], [d * 52, -52 + lift * .7]], tr = [];
    for (let k = 1; k <= 9; k++) { const t = k / 10, x = tip[0] + (d * 50 - tip[0]) * t, y = tip[1] + (8 - tip[1]) * t + (lift * .2) * (1 - t), cut = (k % 2 ? 6 : 1) + ih(k, d + 5) * 5; tr.push([x - d * cut * .5, y - cut]); }
    const pts = [root, ...lead, tip, ...tr, [d * 30, 10], [d * 8, 8]], veins = [], ends = [lead[1], tip, tr[1], tr[2], tr[3], tr[5], tr[7], tr[8]], O = ([x, y]) => [o[0] + x, o[1] + y];
    const lerp = (q, k) => [root[0] + (q[0] - root[0]) * k, root[1] + (q[1] - root[1]) * k];
    for (const q of ends) veins.push([...O(root), ...O(q)]);
    // cross-veins closing the cell, and between the outer veins near the margin
    for (let k = 0; k + 1 < ends.length; k++) { veins.push([...O(lerp(ends[k], .42)), ...O(lerp(ends[k + 1], .46))]); if (k % 2) veins.push([...O(lerp(ends[k], .8)), ...O(lerp(ends[k + 1], .78))]); }
    P.push({ k: "mem", pts: pts.map(O), z: -6, m: "wing", veins, veinW: .9, hub: O(root), fold: .2, folds: 4 });
    // its pattern: a dark basal patch, and a pale band of ash across it short of the torn margin
    const band = (k0, k1) => [...ends.map((q) => lerp(q, k0)), ...ends.slice().reverse().map((q) => lerp(q, k1))];
    P.push({ k: "mem", pts: band(.1, .3).map(O), z: -5.8, m: "wingDark", veins: veins.slice(0, ends.length), veinW: .9, hub: O(root), fold: .2, folds: 4 });
    P.push({ k: "mem", pts: band(.56, .74).map(O), z: -5.7, m: "wingAsh", veins, veinW: .8, hub: O(root), fold: .2, folds: 4 });
    // the hindwings: smaller, lower, swept back and torn
    const ht = [d * 60, 22 + lift * .2], hp = [[d * 6, 4], [d * 34, 4 + lift * .1], ht]; for (let k = 1; k <= 6; k++) { const t = k / 7; hp.push([ht[0] + (d * 16 - ht[0]) * t - d * (k % 2 ? 5 : 0), ht[1] + (54 - ht[1]) * t]); }
    hp.push([d * 8, 26]);
    P.push({ k: "mem", pts: hp.map(([x, y]) => [o[0] + x, o[1] + y]), z: -8, m: "hind", veins: [[o[0] + d * 6, o[1] + 6, o[0] + ht[0], o[1] + ht[1]], [o[0] + d * 6, o[1] + 8, o[0] + d * 26, o[1] + 46]], veinW: .8, hub: [o[0] + d * 6, o[1] + 6], fold: .15, folds: 3 });
    // hooked forelegs and the feathered antennae
    R.tube([[d * 6, 4, 2, 4], [d * 15, 15, 1.4, 5], [d * 13, 27, .8, 6], [d * 9, 31, .5, 6]], "leg", 20 + d);
    const ant = [[d * 2, -19], [d * 9, -32], [d * 17, -44], [d * 26, -50]];
    for (let k = 0; k + 1 < ant.length; k++) R.c(ant[k], ant[k + 1], .9, .7, "leg", 0, 8, 8);
    for (let k = 1; k < 8; k++) { const t = k / 8, i = Math.min(2, Math.floor(t * 3)), u = t * 3 - i, a = ant[i], b = ant[i + 1], x = a[0] + (b[0] - a[0]) * u, y = a[1] + (b[1] - a[1]) * u, L = 4 * (1 - t * .5);
      R.c([x, y], [x + d * L * .6, y + L * .8], .45, .3, "leg", 0, 8, 8); R.c([x, y], [x - d * L * .3, y - L * .9], .45, .3, "leg", 0, 8, 8); }
  }
  // one body: thorax, a furred collar, a small head with two glossy eyes, the abdomen a long tapering sweep, curling a little
  R.e([0, 0, 0], [9, 13, 8], "fur", 0, 1); R.e([0, -14, 2], [6, 6, 5], "body", 0, 1);
  const segs = [[0, "belly"]]; for (let k = 1; k < 9; k++) segs.push([k / 9 - .03, "seg"], [k / 9 + .012, "belly"]);
  sweptTail(R, [[0, 8], [1, 30], [-1, 54], [3, 74], [7, 86]], (k) => .8 + 7.6 * Math.pow(1 - k, 1.1) * (1 - .13 * Math.cos(k * 9 * Math.PI * 2)), .8, segs, -1, -3, 36, 1);
  for (const d of [-1, 1]) R.e([d * 4.6, -14.5, 4], [1.7, 2.3, 1.6], "eye", 0, 0);
  // the ember burning in its chest, seen through the cracks between the dark plates over it
  R.e([0, -3, 7], [4.4, 5.6, 1.5], "ember", 0, 0);
  for (const [a, b] of [[[-6, -8], [5, -5]], [[-5, -1], [6, 1]], [[-6, 4], [4, 6]]]) R.c(a, b, 1.7, 1.5, "fur", 0, 8.4, 8.4);
  return P;
}
function* vesperScene(calm) {
  const W = W0, H = H0, D = VESPER_SCENE.dur / 1000, HZ = 196, g = blank(W, H);
  // the sky: dusk going from ember at the horizon to violet-grey overhead, banded cloud low over the sun
  paintBand(g, W, H, [[-4, -4], [W + 4, -4], [W + 4, HZ + 2], [-4, HZ + 2]], ["sk0", "sk1", "sk2", "sk3", "sk4", "sk5", "sk6"], 10, HZ, { tx: 30, ty: 3, grain: .12, dither: .8, seed: 7411 }); yield;
  // the far ridge, low and flat, a little paler (the ash in the air)
  paintRock(g, W, H, [[-4, HZ - 6], [30, HZ - 9], [62, HZ - 5], [118, HZ - 8], [150, HZ - 4], [W + 4, HZ - 7], [W + 4, HZ + 4], [-4, HZ + 4]], { cell: 6, stretch: [2, .6], value: .2, gain: .3, ramp: ["as2", "as3", "gy1", "sk3"], key: [0, 1, .3], lip: "sk5", lipW: 1, lipMin: 0, seed: 7412 }); yield;
  // the ash plain, the low sun raking it: pale streaks toward the light
  const gr = blank(W, H);
  paintRock(gr, W, H, [[-4, HZ], [W + 4, HZ], [W + 4, H + 4], [-4, H + 4]], { cell: 9, stretch: [3, .45], value: .08, gain: .5, ramp: ["ink", "as0", "as1", "as2", "as3", "as4", "as5"], key: [0, 1, .25], lip: "sk4", lipW: 1, lipMin: .2, seed: 7413,
    light: [{ x: 90, y: HZ + 4, r: 90, sx: 1.4, sy: .35, k: .45 }] }); yield;
  // the plain's surface in the raking light: ripples of ash, each crest lit toward the sun and shadowed behind; rubble, each
  // stone lit on its top and throwing a long shadow toward us; dark masses of rock close in either corner, rimmed by the sun
  { let m = 0;
    for (let y = HZ + 6; y < H; y += 3 + Math.floor((y - HZ) / 30)) { const near = (y - HZ) / (H - HZ);
      for (let x = 0; x < W; x++) { m++; const wv = Math.round(Math.sin(x / (9 + near * 10) + y * .7) * (1 + near * 2)), yy = y + wv; if (yy >= H || vnoise(x / (6 + near * 8), y / 3, 7431) < .5) continue;
        const sun = Math.max(0, 1 - Math.hypot((x - 90) / 90, (yy - HZ) / 60)), p = yy * W + x; gr[p] = sun > .45 ? "sk4" : sun > .2 ? "as5" : "as4"; if (yy + 1 < H) gr[p + W] = "ink"; } }
    for (let i = 0; i < 46; i++) { const y = HZ + 8 + Math.pow(ih(i, 41), .8) * (H - HZ - 10), near = (y - HZ) / (H - HZ), x = 4 + ih(i, 43) * 172, r = .8 + near * 3 * (.5 + ih(i, 45)), dx = (x - 90) / (y - HZ + 4), L = 6 + near * 26;
      for (let k = 0; k < L; k++) { const yy = Math.round(y + k), xx = Math.round(x + dx * k * 1.6); if (yy >= H || xx < 0 || xx >= W) break; for (let j = -r; j <= r; j++) { const x2 = Math.round(xx + j); if (x2 >= 0 && x2 < W && !(k > L * .6 && bay(x2, yy) < (k / L - .6) * 2.5)) gr[yy * W + x2] = "ink"; m++; } }
      for (let yy = Math.floor(y - r * .8); yy <= y; yy++) for (let xx = Math.floor(x - r); xx <= x + r; xx++) { if (xx < 0 || xx >= W || yy < 0) continue; m++; const e = ((xx - x) / r) ** 2 + ((yy - y) / (r * .8)) ** 2; if (e > 1) continue; gr[yy * W + xx] = yy < y - r * .45 ? (near < .5 ? "sk5" : "sk4") : e > .6 ? "ink" : "as1"; } }
    postWork(m); }
  paintRock(gr, W, H, [[-4, 262], [18, 270], [34, 290], [52, 300], [60, H + 4], [-4, H + 4]], { cell: 8, stretch: [1, .8], value: .02, gain: .35, ramp: ["ink", "as0", "as1", "as2", "as3"], key: [0, -.6, .4], lip: "sk5", lipW: 1, lipMin: .1, seed: 7432 });
  paintRock(gr, W, H, [[W + 4, 276], [160, 282], [146, 298], [132, 310], [126, H + 4], [W + 4, H + 4]], { cell: 8, stretch: [1, .8], value: .02, gain: .35, ramp: ["ink", "as0", "as1", "as2", "as3"], key: [0, -.6, .4], lip: "sk5", lipW: 1, lipMin: .1, seed: 7433 }); yield;
  // the meridian stones: a ring of standing stones on the plain, each throwing a long shadow toward the viewer
  const stones = [[28, 244, 8, 62], [64, 216, 4.5, 30], [118, 220, 4.5, 33], [152, 250, 9, 70], [92, 207, 3, 17], [-2, 336, 22, 190]], sh = blank(W, H), st = blank(W, H);
  let n = 0;
  for (const [x, y, hw, ht] of stones) {
    // the shadow: a long wedge from its foot away from the sun, toward the bottom of the frame, widening
    const dx = (x - 90) / (y - HZ + 4), len = (H - y) + 8;
    for (let yy = y; yy < Math.min(H, y + len); yy++) { const t = (yy - y) / len, cx = x + dx * (yy - y) * 1.6, half = hw * (1 + t * 1.6); for (let xx = Math.floor(cx - half); xx <= Math.ceil(cx + half); xx++) { if (xx < 0 || xx >= W) continue; n++; const e = Math.abs(xx - cx) / half; if (e > 1 || (e > .8 && bay(xx, yy) < (e - .8) * 5) || (t > .7 && bay(xx, yy) < (t - .7) * 3)) continue; sh[yy * W + xx] = t < .4 ? "ink" : "as0"; } } }
  postWork(n);
  for (const [x, y, hw, ht] of stones) paintRock(st, W, H, [[x - hw, y + 1], [x - hw * .9, y - ht * .7], [x - hw * .5, y - ht], [x + hw * .4, y - ht * .96], [x + hw * .95, y - ht * .6], [x + hw, y + 1]], { cell: Math.max(3, hw * .8), stretch: [.8, 1.6], value: .04, gain: .4, ramp: ["ink", "as0", "as1", "as2", "as3"], key: [0, -.3, .3], lip: "sk5", lipW: 1, lipMin: 0, seed: 7414 + x });
  yield;
  // the wings' holes, eaten through them: cleared to the sky, an ember-burnt rim round each
  const HOLES = [[44, -36, 5.5], [66, -50, 3.2], [36, 30, 4], [56, -22, 2.4], [26, -42, 2], [48, 40, 2.6]];
  const mk = (p) => { const b = paintBody(vesperParts(p, o), { w: W, h: 210, mats: VESPER_MATS, light: VESPER_LIGHT, seed: 7416 }), lift = -(p.beat || 0) * 22;
    const nm = (c) => { let i = b.names.indexOf(c); if (i < 0) { i = b.names.length; b.names.push(c); } return i; }, ri = nm("e1"), r2i = nm("e0"), r3i = nm("e2"); let m = 0;
    for (const d of [-1, 1]) for (const [hx, hy, hr] of HOLES) { const cx = o[0] + d * hx, cy = o[1] + hy + (hy < 0 ? lift * (hx / 86) : lift * .2);
      for (let y = Math.floor(cy - hr * 2); y <= cy + hr * 2; y++) for (let x = Math.floor(cx - hr * 2); x <= cx + hr * 2; x++) { if (x < 0 || y < 0 || x >= W || y >= 210) continue; m++;
        const q = y * W + x, ux = x + .5 - cx, uy = y + .5 - cy, dd = Math.hypot(ux * .8 + uy * d * .5, (uy - ux * d * .6) * 1.3) / (hr * (.45 + 1.1 * vnoise(x / 1.6, y / 1.6, 7420 + d))); if (b.grid[q] < 0) continue; if (dd < 1) b.grid[q] = -1; else if (dd < 1.12) b.grid[q] = r3i; else if (dd < 1.3) b.grid[q] = ri; else if (dd < 1.55 && bay(x, y) < .6) b.grid[q] = r2i; } }
    postWork(m); return b; };
  const o = [90, 96];
  const poses = calm ? { hover: [{ beat: -.2 }] } : { rise: [{ beat: -1 }, { beat: 0 }, { beat: .9 }, { beat: 0 }], hover: [{ beat: -.4 }, { beat: -.1 }, { beat: .2 }, { beat: -.1 }] };
  const spr = yield* poseSprite(mk, poses, o, 3);
  // its shadow: the wings' silhouette laid flat on the plain, sweeping toward the viewer and over the stones' shadows
  const shw = 140, shh = 40, shp = blank(shw, shh); n = 0;
  for (let y = 0; y < shh; y++) for (let x = 0; x < shw; x++) { n++; const u = (x - shw / 2) / (shw / 2), v = (y - shh * .45) / (shh * .5), wing = Math.abs(v + Math.abs(u) * .9 - .25) < .55 * (1 - Math.abs(u) * .5) && Math.abs(u) < 1, body = Math.abs(u) < .06 && v > -.6;
    if ((wing || body) && !(Math.abs(u) > .8 && bay(x, y) < .5)) shp[y * shw + x] = "ink"; }
  postWork(n);
  const shadowSpr = bodyActor((q) => q, { flat: [(() => { const names = ["ink"], grid = new Int16Array(shw * shh).fill(-1); for (let p = 0; p < shw * shh; p++) if (shp[p]) grid[p] = 0; return { w: shw, h: shh, grid, names }; })()] }, [shw / 2, shh / 2]);
  const VK = calm ? [{ t: 0, x: 90, y: 104, scale: 1, pose: "hover" }] : keysOf([[0, 90, HZ + 70, { scale: .5, pose: "rise" }], [1.6, 90, HZ + 50, { scale: .52 }], [3.6, 90, 132, { scale: .78 }], [5.0, 90, 106, { scale: .96, pose: "hover" }], [6.0, 90, 104, { scale: 1 }], [9.6, 90, 100, { scale: 1 }]]);
  const sc = { id: "ashPlain", w: W, h: H, period: 8, still: .3, seed: 7410, palette: VESPER_PALETTE, layers: [
    gridSprite("sky", g, W, H),
    // the light going grey: the sky's warmth drained as it comes
    { kind: "glow", x: 90, y: 60, r: 180, squash: .55, tint: "gy1", amounts: [.2, .4, .6], into: ["sk0", "sk1", "sk2", "gy0", "gy1", "gy2", "gy3", "as2", "as3"], only: ["sky"], falloff: .6, dither: .9, ...(calm ? { strength: .7 } : { rise: [4.2, 7.2] }) },
    { id: "sun", kind: "vector", area: [50, 150, 80, 50], view: V0, shapes: [{ shape: "circle", x: 90, y: HZ - 2, r: 12, fill: "sk6", ...(calm ? { y: HZ + 6 } : { keys: [{ t: 0, y: HZ - 2 }, { t: 6.5, y: HZ + 14 }] }) }, { shape: "circle", x: 90, y: HZ - 2, r: 8, fill: "e3", ...(calm ? { y: HZ + 6 } : { keys: [{ t: 0, y: HZ - 2 }, { t: 6.5, y: HZ + 14 }] }) }] },
    smokeOf(calm, "cloudBand", [0, 120, W, 60], { scale: [60, 8], ramp: ["sk2", "sk3", "sk4", "sk5"], rim: "sk6", threshold: .55, dither: .3, profile: [0, .5, 1], light: [0, 1], lit: .6, speed: [1, 0], warpSpeed: [1, 0], seed: 7417 }),
    { id: "vesper", kind: "image", sprite: spr, keys: VK, area: [0, 0, W, H], fps: 3 },
    { kind: "glow", x: 90, y: 104, r: 120, squash: 1, tint: "e1", amounts: [.3, .5], into: ["d1", "d2", "d3", "r1", "r2", "r3", "r4", "e1"], only: ["vesper"], edgeOnly: true, rim: 2, falloff: .5 },
    { kind: "glow", x: 90, y: 102, r: 16, squash: 1, tint: "e2", amounts: [.2, .4], into: ["d1", "d2", "d3", "r2", "r3", "r4", "e1", "e2"], only: ["vesper"], falloff: 1.3, ...(calm ? {} : { rise: [4.6, 6] }) },
    gridSprite("plain", gr, W, H),
    { id: "shadows", kind: "image", sprite: bodyActor((q) => q, { flat: [(() => { const names = [], seen = new Map(), grid = new Int16Array(W * H).fill(-1); for (let p = 0; p < W * H; p++) { const nm = sh[p]; if (!nm) continue; let i = seen.get(nm); if (i === undefined) { i = names.length; names.push(nm); seen.set(nm, i); } grid[p] = i; } return { w: W, h: H, grid, names }; })()] }, [0, 0]),
      keys: calm ? [{ t: 0, x: 0, y: 0, alpha: .7 }] : [{ t: 0, x: 0, y: 0, alpha: 1 }, { t: 3.6, alpha: 1 }, { t: 5.2, alpha: .7 }], area: [0, HZ, W, H - HZ] },
    ...(calm ? [] : [{ id: "wingShadow", kind: "image", sprite: shadowSpr, keys: [{ t: 0, x: 90, y: HZ + 2, scale: .2, alpha: 0 }, { t: 3.0, x: 90, y: HZ + 6, scale: .3, alpha: .7 }, { t: 4.4, x: 90, y: 250, scale: .7, alpha: .9 }, { t: 5.6, x: 90, y: 330, scale: 1, alpha: .6 }], area: [0, HZ, W, H - HZ] }]),
    gridSprite("stones", st, W, H),
    smokeOf(calm, "ashDrift", [0, HZ - 6, W, 70], { scale: [44, 8], ramp: ["as2", "as3", "gy1", "as4"], threshold: .56, profile: [0, .4, 1], light: [0, -1], lit: .5, speed: [-2, 0], warpSpeed: [1, 1], seed: 7418 }),
    { kind: "particles", area: [10, 60, 160, 200], count: calm ? 12 : 40, drift: [-14, -36], wobble: 3, bob: 1, ramp: ["e0", "e1", "e2"], cycles: 1, spread: 2, seed: 7419 },
  ] };
  return seqOf("vesperwing", VESPER_SCENE.title, { sc }, [{ scene: "sc", duration: VESPER_SCENE.dur, transition: { kind: "fade", duration: 800 }, key: calm ? 6000 : 6800, captions: [nameCaption(VESPER_SCENE.title, [D * 1000 - 3000, D * 1000], 300)] }], { color: "tx", shadow: "ink" });
}
export const vesperwingSequenceGen = vesperScene;

// ================================================================== the Mire Apostle, Saint of the Low Water
// renderer.ts actor(): a low dark mound (#25291f) with a mossy block (#71804d) on it and a lime light (#b6d05c) in that; elites.ts:
// "Saint of the Low Water", base form the root brute, moving as ooze, poisoning and leaving its trail; "It carries a drowned chapel
// on its back and blesses the ground behind it." / "Fen folk call it a saint because the reeds grow back greener where it has
// passed, and the poison it leaves behind seems not to count." Painted as one living colossus seen from the water: a vast domed
// mound-shell, headless, its growth ridges running round its crown in raised bands, barnacled and weeded, moss heaped on it,
// water sheeting off its flanks as it rises; a small stone chapel of weathered courses leaning on its back, its lancet window and
// slits lit lime; under the water something vaster, one plated limb arching out of the fen and churning it, a wake spreading.
// Low on the water, dead trees and reeds dwarfed by it; the lime light lighting the fog round it; the reeds green behind it.
export const APOSTLE_PALETTE = f({
  ink: "#050706", s0: "#10181a", s1: "#1a2628", s2: "#28383a", s3: "#3c5052", s4: "#58706c", s5: "#86a094",
  w0: "#081012", w1: "#10201f", w2: "#1a302c", w3: "#2a4440", w4: "#4a6a60",
  m0: "#1e2414", m1: "#33401f", m2: "#4d5a30", m3: "#71804d", m4: "#9aa868", dk0: "#121510", dk1: "#25291f",
  st0: "#141614", st1: "#222622", st2: "#353a34", st3: "#4e544a", st4: "#6e7466",
  lm0: "#4a5a18", lm1: "#b6d05c", lm2: "#e0f090", lm3: "#fbffd8",
  rd0: "#2a2418", rd1: "#4a3e2a", rd2: "#7a6a48", rg0: "#1e3414", rg1: "#3a6020", rg2: "#6a9a34",
  bn0: "#7c867a", bn1: "#b8c2b0", fm: "#d4e8e0",
  tx: "#eef6e6",
});
export const APOSTLE_SCENE = f({ dur: 10200, title: "The Mire Apostle" });
const APOSTLE_K = 1.6; // painted larger than the fen can hold: the mound runs on past the frame
const APOSTLE_MATS = f({
  shell: { ramp: ["ink", "dk0", "dk1", "m0", "m1", "m2", "s4"], tex: "scales", texK: .32, bump: 1.2, rim: "s5", rimDither: false, dither: .14 },
  ridge: { ramp: ["ink", "dk0", "dk1", "m1", "m2", "m3", "s5"], tex: "scales", texK: .2, rim: "s5", rimDither: false, spec: .02, glint: "s5", dither: .12 },
  moss: { ramp: ["ink", "m0", "m1", "m2", "m3", "m4"], tex: "scales", texK: .4, rim: "s5", rimDither: false, dither: .14 },
  foot: { ramp: ["ink", "dk0", "dk1", "m0", "m1"], tex: "soft", texK: .2, rim: "s3", rimDither: false, dither: .14 },
  barn: { ramp: ["dk1", "st2", "st3", "bn0"], spec: .05, glint: "bn1", dither: .2 },
  mouth: { ramp: ["ink", "ink", "st0"] },
  sheet: { ramp: ["s2", "s3", "s4", "s5"], spec: .08, glint: "s5", dither: .3 },
  weed: { ramp: ["ink", "dk1", "m0", "m1", "m2"], rim: "s4", rimDither: false, dither: .1 },
  stone: { ramp: ["ink", "st0", "st1", "st2", "st3", "st4"], tex: "ashlar", texK: .55, rim: "s5", rimDither: false, dither: .12 },
  roof: { ramp: ["ink", "st0", "st1", "st2", "st3"], tex: "plate", texK: .3, rim: "s5", rimDither: false, dither: .12 },
  win: { ramp: ["lm0", "lm1", "lm2", "lm3"], emit: .55, dither: .3 },
  hide: { ramp: ["ink", "dk0", "dk1", "m0", "m1", "s4"], tex: "beast", texK: .3, bump: 1.4, rim: "s5", rimDither: false, dither: .14 },
});
const APOSTLE_LIGHT = f({ key: [-.5, -.6, .5], keyK: .6, amb: .04, fill: .06, wrap: .2, gamma: 1.5, rim: [-.6, -1], rimK: 1.6, outline: "ink", edgeRim: false, rough: 0, line: 4 });
const APO_SHELL = f({ SX: 72, SY: 54, SZ: 40, CY: -18 });
const shellZ = (x, y) => { const { SX, SY, SZ, CY } = APO_SHELL, k = 1 - (x / SX) ** 2 - ((y - CY) / SY) ** 2; return k > 0 ? SZ * Math.sqrt(k) : -1; };
// The Apostle about o (the shell's middle at the waterline); `sway` a drift phase for the hanging weed and the running water.
function apostleParts({ sway = 0 }, o) {
  const R = sculptRig(o, APOSTLE_K), P = R.P, { SX, SY, SZ, CY } = APO_SHELL, lean = -.09, cs = .7, rot = ([x, y]) => { x *= cs; y = -30 + (y + 26) * cs - 40; return [-8 + (x + 8) * Math.cos(lean) - (y + 26) * Math.sin(lean), -26 + (x + 8) * Math.sin(lean) + (y + 26) * Math.cos(lean)]; };
  // ONE mound: a vast domed shell, its growth ridges raised round its crown (horizontal rings seen from low on the water: the
  // near side of each arcs up), melted into it; the dark foot under its rim
  R.e([0, CY, 0], [SX, SY, SZ], "shell", 0, 1, { blend: 3 });
  // the growth ridges: concentric with its outline (rings round the crown, seen from below), widening toward the rim
  for (const [sk, r, a0] of [[.42, 1.8, .26], [.6, 2.2, .2], [.76, 2.6, .13], [.9, 3, .06]]) { const pts = [];
    for (let j = 0; j <= 18; j++) { const a = Math.PI * (a0 + (1 - 2 * a0) * j / 18), x = Math.cos(a) * SX * sk, y = CY + 10 - Math.sin(a) * (SY + 10) * sk + (1 - sk) * 8, z = shellZ(x, y); pts.push([x, y, Math.max(0, z) - r * .4]); }
    for (let j = 0; j < 18; j++) R.c(pts[j], pts[j + 1], r, r, "ridge", 1, pts[j][2], pts[j + 1][2]); }
  for (let i = 0; i < 9; i++) { const x = (ih(i, 121) - .5) * 70, y = CY - SY * (.86 - ih(i, 123) * .3) + Math.abs(x) * .25, r = 5 + ih(i, 125) * 6; R.e([x, y, Math.max(0, shellZ(x, y)) - r * .4], [r * 1.3, r * .7, r * .8], "moss", (ih(i, 127) - .5) * .6, 1); }
  R.e([0, 14, 8], [74, 12, 24], "foot", 0, 1);
  // barnacles crusting its lower flanks and the ridges, each a pale cone with a dark mouth
  for (let c = 0; c < 7; c++) { const cx = (ih(c, 91) * 2 - 1) * SX * .8, cy = CY + (ih(c, 93) * .5 + .05) * SY;
    for (let i = 0; i < 8; i++) { const x = cx + (ih(i + c * 9, 95) - .5) * 14, y = cy + (ih(i + c * 9, 97) - .5) * 8, z = shellZ(x, y); if (z < 5) continue; const r = .7 + ih(i + c * 9, 99) * 1.1;
      R.e([x, y, z + .2], [r, r * .8, r * .8], "barn", 0, 0); } }
  // weed and water hanging from its rim; water sheeting down its flanks in broken runs (the runs move with `sway`)
  for (let i = 0; i < 12; i++) { const x = -62 + i * 11 + ih(i, 81) * 4, y0 = 6 + Math.abs(x) * .04, L = 6 + ih(i, 83) * 12, w = Math.sin(sway * Math.PI * 2 + i) * 1.5;
    R.tube([[x, y0, 1.6, 24], [x + w, y0 + L * .6, 1.1, 25], [x + w * 1.6, y0 + L, .5, 25]], "weed", 30 + i); }
  for (let i = 0; i < 11; i++) { const x = -62 + ih(i, 97) * 124, ya = CY - SY * (.2 + ih(i, 99) * .6) + Math.abs(x) * .2, yb = 4 - ih(i, 113) * 10, L = yb - ya; if (L < 8) continue;
    const ph = (sway + ih(i, 101)) % 1;
    for (let s = 0; s < 2; s++) { const t0 = (s / 2 + ph * .5 + ih(i, 115) * .2) % 1, t1 = Math.min(1, t0 + .18 + ih(i + s, 117) * .2); if (t1 - t0 < .08) continue; const y0 = ya + L * t0, y1 = ya + L * t1, z0 = shellZ(x, y0), z1 = shellZ(x, y1); if (z0 < 0 || z1 < 0) continue;
      R.c([x, y0], [x + .3, y1], .35, .5, "sheet", 0, z0 + .6, z1 + .6); } }
  // the drowned chapel on its back, leaning: its gable end toward us, a side wall going back, the roof, a bell-cote; its stone in
  // weathered courses
  const mem = (pts, z, m, x = {}) => R.mem(pts.map(rot), z, m, x), Z0 = 26;
  mem([[-26, -24], [-26, -58], [-8, -76], [10, -58], [10, -24]], Z0 + 2, "stone", { tilt: [-.35, -.2] });
  mem([[10, -24], [10, -58], [34, -64], [34, -30]], Z0, "stone", { tilt: [.55, 0] });
  mem([[-8, -76], [10, -58], [34, -64], [16, -82]], Z0 + 1, "roof", { tilt: [.3, -.55] });
  mem([[-11, -77], [-11, -86], [-5, -86], [-5, -77]], Z0 + 3, "stone", { tilt: [-.2, 0] });
  mem([[-12, -86], [-8, -96], [-4, -86]], Z0 + 3.5, "roof", { tilt: [-.3, -.3] });
  // the lancet window lit lime (the game's light), a stone mullion and sill; two slits in the side wall
  mem([[-13, -32], [-13, -50], [-8, -57], [-3, -50], [-3, -32]], Z0 + 4, "win");
  { const [a, b] = [rot([-8, -33]), rot([-8, -54])]; P.push({ k: "cap", a: [o[0] + a[0] * APOSTLE_K, o[1] + a[1] * APOSTLE_K, (Z0 + 5) * APOSTLE_K], b: [o[0] + b[0] * APOSTLE_K, o[1] + b[1] * APOSTLE_K, (Z0 + 5) * APOSTLE_K], r: [.7, .7], m: "stone" }); }
  mem([[-15, -31], [-15, -33.5], [-1, -33.5], [-1, -31]], Z0 + 4.5, "stone", { tilt: [-.2, -.8] });
  for (const x of [18, 28]) mem([[x, -36], [x, -50], [x + 2.5, -51], [x + 2.5, -37]], Z0 + 1.5, "win");
  // moss creeping up its walls and over the roof's foot
  mem([[-27, -24], [-27, -34], [-20, -30], [-14, -38], [-6, -30], [4, -36], [11, -28], [11, -24]], Z0 + 4.5, "moss", { tilt: [-.2, -.3] });
  mem([[10, -24], [10, -32], [20, -36], [28, -32], [34, -38], [35, -30]], Z0 + 2.5, "moss", { tilt: [.3, -.3] });
  mem([[-8, -76], [-2, -70], [4, -72], [10, -62], [12, -60], [6, -66], [0, -66], [-6, -72]], Z0 + 3.2, "moss", { tilt: [-.1, -.6] });
  return P;
}
// One great limb of what carries it, arching out of the fen in front of it: a plated hump, water sheeting off it; `up` 0..1.
function apostleLimbParts({ up = 1, sway = 0 }, o) {
  const R = sculptRig(o, 1.25), P = R.P, h = 30 + 10 * up;
  R.tube([[-30, 12, 8, 0], [-22, -h * .6, 9, 2], [-4, -h, 9.5, 4], [16, -h * .7, 8.5, 2], [28, 6, 7, 0]], "hide", 1);
  for (let k = 0; k < 6; k++) { const t = k / 5, x = -24 + t * 48, y = -h * (1 - Math.pow(t * 2 - 1, 2) * .82) - 7; R.e([x, y, 9], [6.5, 3.6, 5], "ridge", -.5 + t, 1); }
  for (let i = 0; i < 9; i++) { const x = -20 + i * 5 + ih(i, 103), a = -h * (1 - Math.pow((x + 24) / 48 * 2 - 1, 2) * .82) + 2, ph = (sway + ih(i, 105)) % 1, y0 = a + (8 - a) * ph * .5, y1 = y0 + 10 + ih(i, 107) * 8;
    R.c([x, y0], [x + .4, y1], .5, .7, "sheet", 0, 14, 12); }
  for (let i = 0; i < 8; i++) R.e([-22 + ih(i, 109) * 44, -h * .5 + ih(i, 111) * 14, 10], [1.4, 1.2, 1.2], "barn", 0, 0);
  void P; return P;
}
// Reed clumps into a grid: each reed a stalk from the water up, bent where it is dead; `ramp` [dark, mid, light], `dead` bends
// and tops them with seed heads. The same seeds draw the same reeds, dead or green.
function paintReeds(out, W, H, clumps, ramp, dead) {
  let n = 0;
  for (const [cx, by, count, hgt, sd] of clumps) for (let i = 0; i < count; i++) {
    const x0 = cx + (ih(i, sd) - .5) * 18, h = hgt * (.55 + ih(i, sd + 1) * .6) * (dead ? 1 : 1.1), lean = (ih(i, sd + 2) - .5) * .5, bend = dead ? .45 + ih(i, sd + 3) * .5 : 1, col = ramp[Math.min(2, Math.floor(ih(i, sd + 4) * 3))];
    for (let k = 0; k < h; k++) { const t = k / h, br = dead && t > bend, u = br ? (t - bend) * h : 0, sgn = ih(i, sd + 5) > .5 ? 1 : -1, x = Math.round(x0 + lean * Math.min(k, bend * h) + (br ? sgn * u * .7 : 0)), y = Math.round(by - (br ? bend * h - u * .55 : k)); n++;
      if (x >= 0 && y >= 0 && x < W && y < H) out[y * W + x] = k < 3 ? ramp[0] : !dead && t > .7 && ih(i, sd + 8) > .5 ? ramp[2] : col; }
    if (dead && ih(i, sd + 6) > .55) { const x = Math.round(x0 + lean * h * bend), y = Math.round(by - bend * h); for (let k = 0; k < 4; k++) if (y - k >= 0 && x >= 0 && x < W) out[(y - k) * W + x] = ramp[0]; }
    if (!dead && ih(i, sd + 7) > .5) { const x = Math.round(x0 + lean * h), y = Math.round(by - h); for (let k = 0; k < 5; k++) if (y + k >= 0 && y + k < H && x >= 0 && x < W) out[(y + k) * W + x] = k < 3 ? "rd1" : ramp[1]; }
  }
  postWork(n);
}
// A dead tree into a grid: a trunk tapering up from `base`, bare forked branches; dark, its right edge lit by `rim`.
function paintSnag(out, W, H, x0, base, hgt, w0, seed, dark, rim) {
  let n = 0; const put = (x, y, c) => { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < W && y < H) { out[y * W + x] = c; n++; } };
  for (let k = 0; k < hgt; k++) { const t = k / hgt, w = w0 * (1 - t * .8), cx = x0 + Math.sin(t * 3 + seed) * 2 * t; for (let d = -w; d <= w; d += 1) put(cx + d, base - k, d >= w - 1 ? rim : dark); }
  const br = (x, y, a, L, w, depth) => { for (let k = 0; k < L; k++) { const t = k / L, xx = x + Math.cos(a) * k, yy = y + Math.sin(a) * k; for (let d = 0; d < Math.max(1, w * (1 - t)); d++) put(xx + d, yy, d === 0 && Math.cos(a) > 0 ? rim : dark); }
    if (depth > 0) { const ex = x + Math.cos(a) * L, ey = y + Math.sin(a) * L; br(ex, ey, a - .45 - ih(depth, seed) * .3, L * .6, w * .6, depth - 1); br(ex, ey, a + .4 + ih(depth, seed + 1) * .3, L * .5, w * .5, depth - 1); } };
  for (let b = 0; b < 4; b++) { const t = .35 + b * .16, side = b % 2 ? 1 : -1; br(x0 + Math.sin(t * 3 + seed) * 2 * t, base - hgt * t, -Math.PI / 2 + side * (.7 + ih(b, seed) * .5), hgt * (.28 - b * .04), 2.2 - b * .3, 2); }
  br(x0 + Math.sin(3 + seed) * 2, base - hgt, -Math.PI / 2 - .2, hgt * .14, 1.2, 1);
  postWork(n);
}
function* apostleScene(calm) {
  const W = W0, H = H0, D = APOSTLE_SCENE.dur / 1000, WL = 244, g = blank(W, H);
  // dusk over the fen, seen from low on the water: a cold green-grey sky, a far bank of dead trees, the still water mirroring it
  paintBand(g, W, H, [[-4, -4], [W + 4, -4], [W + 4, WL + 1], [-4, WL + 1]], ["s0", "s1", "s2", "s3", "s4", "s5"], 0, WL - 6, { tx: 40, ty: 4, grain: .12, dither: .8, seed: 7511 }); yield;
  paintRock(g, W, H, [[-4, WL - 9], [20, WL - 12], [48, WL - 8], [90, WL - 11], [130, WL - 7], [160, WL - 11], [W + 4, WL - 8], [W + 4, WL + 1], [-4, WL + 1]], { cell: 4, stretch: [2, .7], value: .1, gain: .3, ramp: ["s1", "s2", "s3"], key: [-.4, -.8, .4], lip: "s4", lipW: 1, lipMin: .5, seed: 7512 });
  let n = 0;
  for (const [x, hh] of [[10, 30], [30, 20], [142, 26], [166, 36], [112, 14], [58, 12]]) { const top = WL - 9 - hh;
    for (let y = top; y < WL - 6; y++) { g[y * W + x] = "s2"; n++; }
    for (let b = 0; b < 3; b++) { const by = top + 3 + b * hh * .2, d = b % 2 ? 1 : -1, L = 3 + ih(b, x) * 5; for (let k = 0; k < L; k++) { const xx = Math.round(x + d * k), yy = Math.round(by - k * .6); if (xx >= 0 && xx < W) g[yy * W + xx] = "s2"; n++; } } }
  postWork(n); yield;
  const water = blank(W, H);
  paintBand(water, W, H, [[-4, WL], [W + 4, WL], [W + 4, H + 4], [-4, H + 4]], ["s3", "s2", "w3", "w2", "w1", "w0"], WL, H, { tx: 30, ty: 1.5, grain: .3, dither: .7, seed: 7513 });
  for (let y = WL; y < H; y++) for (let x = 0; x < W; x++) if (vnoise(x / 14, y / 1.2, 7514) > .72 && y % 2 === 0) water[y * W + x] = y < WL + 20 ? "s4" : "w3";
  postWork(W * (H - WL)); yield;
  // the wake it leaves on rising: foam broken along its waterline, and two arms of it spreading toward us
  const wake = blank(W, H); n = 0;
  for (let x = 0; x < W; x++) for (let dy = 0; dy < 4; dy++) { n++; const y = WL + 2 + dy + Math.round(vnoise(x / 5, dy, 7522) * 2); if (vnoise(x / 3, dy * 2, 7523) > .45 + dy * .1) wake[y * W + x] = dy < 2 ? "fm" : "s5"; }
  // the wake: short crests feathering out from its flanks, each a few pixels long, fading with distance
  for (const d of [-1, 1]) for (let k = 0; k < 16; k++) { const t = k / 16, x = 90 + d * (40 + k * 4.2 + ih(k, d + 9) * 3), y = WL + 5 + k * 2.6 + ih(k, d + 11) * 2, L = 3 + (1 - t) * 6;
    for (let j = 0; j < L; j++) { n++; const xx = Math.round(x - d * j * .9), yy = Math.round(y + j * .45); if (xx < 0 || xx >= W || yy >= H) continue; if (t > .5 && bay(xx, yy) < t - .4) continue; wake[yy * W + xx] = j === 0 && t < .4 ? "fm" : t < .55 ? "s5" : "s4"; } }
  postWork(n);
  // the reeds: clumps standing in the water, dead; the same reeds green, to come back where it passes; a dead tree near, dwarfed
  const clumps = [[30, 266, 14, 34, 7520], [62, 254, 9, 20, 7530], [150, 268, 14, 36, 7540], [118, 256, 8, 20, 7550], [8, 312, 16, 60, 7560], [176, 318, 16, 64, 7570]];
  const dL = blank(W, H), dR = blank(W, H); paintReeds(dL, W, H, clumps.filter((c) => c[0] < 80), ["rd0", "rd1", "rd2"], true); paintReeds(dR, W, H, clumps.filter((c) => c[0] >= 80), ["rd0", "rd1", "rd2"], true);
  const greenL = blank(W, H), greenR = blank(W, H);
  paintReeds(greenL, W, H, clumps.filter((c) => c[0] < 80), ["rg0", "rg1", "rg2"], false); paintReeds(greenR, W, H, clumps.filter((c) => c[0] >= 80), ["rg0", "rg1", "rg2"], false);
  // (into the water's grid: they stand in it, in front of the Apostle)
  paintSnag(water, W, H, 20, 262, 92, 2.2, 3.1, "ink", "lm0"); paintSnag(water, W, H, 164, 258, 64, 1.6, 5.3, "ink", "s3");
  const dAll = blank(W, H); for (let p = 0; p < W * H; p++) dAll[p] = dL[p] || dR[p];
  yield;
  const o = [90, 214], mk = (p) => paintBody(apostleParts(p, o), { w: W, h: 246, mats: APOSTLE_MATS, light: APOSTLE_LIGHT, seed: 7516 });
  const spr = yield* poseSprite(mk, calm ? { still: [{ sway: .2 }] } : { still: [{ sway: 0 }, { sway: .33 }, { sway: .66 }] }, o, 2);
  const lo = [50, 62], limb = yield* poseSprite((p) => paintBody(apostleLimbParts(p, lo), { w: 100, h: 72, mats: APOSTLE_MATS, light: APOSTLE_LIGHT, seed: 7525 }), calm ? { churn: [{ up: 1, sway: .2 }] } : { churn: [{ up: 1, sway: 0 }, { up: .7, sway: .5 }] }, lo, 1.5);
  const AK = calm ? [{ t: 0, x: 94, y: WL + 8 }] : keysOf([[0, 80, WL + 170], [1.8, 80, WL + 160], [4.4, 80, WL + 10], [5.4, 82, WL + 8], [9.2, 98, WL + 8], [10.2, 100, WL + 8]]);
  const LK = calm ? [{ t: 0, x: 136, y: WL + 14 }] : keysOf([[0, 132, WL + 60, { alpha: 0 }], [4.2, 132, WL + 60, { alpha: 0 }], [4.3, null, null, { alpha: 1 }], [5.6, 134, WL + 14], [9.2, 142, WL + 16], [10.2, 143, WL + 16]]);
  const asGrid = (G) => bodyActor((q) => q, { flat: [gridBody(G, W, H)] }, [0, 0]);
  const fade = (on, t0, t1) => calm ? [{ t: 0, x: 0, y: 0, alpha: on ? 1 : 0 }] : [{ t: 0, x: 0, y: 0, alpha: on ? 0 : 1 }, { t: t0, alpha: on ? 0 : 1 }, { t: t1, alpha: on ? 1 : 0 }];
  const ripples = calm ? [] : [1.6, 2.4, 3.2, 4.0].flatMap((t, k) => [{ shape: "circle", x: 80, y: (WL + 4) / .25, r: 0, dots: 52, stroke: k % 2 ? "s4" : "s5", alpha: 0, keys: [{ t: 0, r: 6, alpha: 0 }, { t, r: 8, alpha: 0 }, { t: t + .1, alpha: 1 }, { t: t + 2.2, r: 80 + k * 10, alpha: 0 }] }]);
  const lime = (only, x, y, r, sq, amounts) => ({ kind: "glow", x, y, r, squash: sq, tint: "lm1", amounts, into: ["s1", "s2", "s3", "s4", "s5", "m1", "m2", "m3", "m4", "st1", "st2", "st3", "st4", "w2", "w3", "w4", "lm0", "lm1", "lm2"], only, falloff: 1.3, dither: .6, ...(calm ? {} : { rise: [5.5, 8.0] }) });
  const sc = { id: "fen", w: W, h: H, period: 8, still: .3, seed: 7510, palette: APOSTLE_PALETTE, layers: [
    gridSprite("far", g, W, H),
    smokeOf(calm, "fogBank", [0, WL - 46, W, 50], { scale: [50, 10], ramp: ["s2", "s3", "s4", "s5"], threshold: .54, dither: .3, profile: [0, .55, 1], light: [-1, -1], lit: .5, speed: [1, 0], warpSpeed: [1, 0], seed: 7517 }),
    { id: "apostle", kind: "image", sprite: spr, keys: AK, area: [0, 0, W, WL + 6], fps: 2 },
    ...(calm ? [] : [{ kind: "particles", area: [10, 150, 160, 96], count: 50, drift: [0, 60], wobble: 1, bob: 0, ramp: ["s3", "s4", "s5"], cycles: 2, spread: 1, seed: 7521 }]),
    // the window's lime light on its walls and crown, and out into the fog round it
    lime(["apostle", "fogBank", "far"], 86, 150, 96, 1.1, [.12, .24, .36]),
    gridSprite("water", water, W, H),
    { kind: "glow", x: 86, y: WL + 24, r: 30, squash: 2.6, tint: "lm1", amounts: [.15, .3], into: ["s3", "s4", "w2", "w3", "w4", "lm0", "lm1"], only: ["water"], falloff: 1.2, ...(calm ? {} : { rise: [6.5, 8.5] }) },
    { id: "ripples", kind: "vector", area: [0, WL, W, H - WL], view: { ...V0, squash: .25 }, shapes: ripples },
    { id: "wake", kind: "image", sprite: asGrid(wake), keys: fade(true, 4.0, 4.8), area: [0, WL, W, H - WL] },
    { id: "limb", kind: "image", sprite: limb, keys: LK, area: [0, WL - 60, W, 70], fps: 1.5 },
    // the dead reeds: all of them, then the right ones alone once the left have greened over, then none
    { id: "dead", kind: "image", sprite: bodyActor((q) => q, { both: [gridBody(dAll, W, H)], right: [gridBody(dR, W, H)] }, [0, 0]), keys: calm ? [{ t: 0, x: 0, y: 0, alpha: 0, pose: "both" }] : keysOf([[0, 0, 0, { pose: "both" }], [6.8, null, null, { pose: "right" }], [8.6, null, null, { alpha: 1 }], [9.2, null, null, { alpha: 0 }]]), area: [0, 150, W, 170] },
    { id: "greenL", kind: "image", sprite: asGrid(greenL), keys: fade(true, 6.0, 7.4), area: [0, 150, 90, 170] },
    { id: "greenR", kind: "image", sprite: asGrid(greenR), keys: fade(true, 8.0, 9.4), area: [80, 150, 100, 170] },
    smokeOf(calm, "lowFog", [0, WL - 8, W, 60], { scale: [44, 8], ramp: ["s2", "s3", "s4", "s5"], threshold: .6, dither: .3, profile: [0, .4, 1], light: [-1, -1], lit: .5, speed: [-2, 0], warpSpeed: [1, 1], seed: 7518 }),
    lime(["lowFog"], 86, WL, 70, 2, [.15, .3]),
    { kind: "particles", area: [10, 150, 160, 120], count: calm ? 10 : 30, drift: [4, -20], wobble: 4, bob: 2, ramp: ["lm0", "lm1", "lm2"], cycles: 1, spread: 2, seed: 7519 },
  ] };
  return seqOf("mireApostle", APOSTLE_SCENE.title, { sc }, [{ scene: "sc", duration: APOSTLE_SCENE.dur, transition: { kind: "fade", duration: 800 }, key: calm ? 6000 : 9000, captions: [nameCaption(APOSTLE_SCENE.title, [D * 1000 - 3000, D * 1000], 300)] }], { color: "tx", shadow: "ink" });
}
export const mireApostleSequenceGen = apostleScene;

export const CAPTURE_PAINTED_7 = f({ gravitantBell: gravitantBellSequenceGen, knifeChoir: knifeChoirSequenceGen, voidSentinel: voidSentinelSequenceGen, vesperwing: vesperwingSequenceGen, mireApostle: mireApostleSequenceGen });
void sweptTail; void sculptRig; void vnoise;
