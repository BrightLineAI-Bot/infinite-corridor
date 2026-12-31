// Painted capture scenes (Tim, 2026-12-31; docs/art-bible.md): the creature is a lit, textured volume painted by
// capture-scene-paint.ts and faithful to its Standard View model; the near world is painted faceted rock; the soft
// volumes (ash, smoke, mist, cloud) drift and wisp on the engine's `smoke` layers. These builders replace the flat
// ones of the same id in capture-scene-art.ts and capture-scene-art-2.ts.
import { paintBody, paintRock, paintBand, gridSprite, bodyActor, blank, paintMasses, backlight } from "./capture-scene-paint.ts";
import { nameCaption, seqOf, plane } from "./capture-scene-kit.ts";
import { vnoise } from "./pixel-scene.ts";

const f = Object.freeze;
const lerp = (a, b, k) => a + (b - a) * k;
const mix2 = (A, B, k) => [lerp(A[0], B[0], k), lerp(A[1], B[1], k)];
const along = (pts, k) => { const n = pts.length - 1, i = Math.min(n - 1, Math.floor(k * n)), t = k * n - i; return mix2(pts[i], pts[i + 1], t); };

// ------------------------------------------------------------------ the Crimson Tyrant, painted
// As the game draws it (crimson-dragon-render.ts DRAGON_ART, drawDragonBody): a great red dragon. Red hide over a darker
// back (#a8221a, #5a0f0b, #d2452e), an orange-gold belly (#e09a4a), two red membrane wings (#7a1410, #b8382a) on dark bones,
// a long S-curved neck, a long head with a toothed jaw, two dark horns swept back (#2a1c18), a gold eye (#ffd24a), four
// legs with dark claws, spines down its back, a long heavy tail. The ramps below are those colours hue-shifted: shadows
// toward violet, lights toward orange.
export const TYRANT_PAINT = f({
  ink: "#07040a",
  // the sky: a smoke-choked night, violet above, ember-red at the horizon
  sk0: "#070816", sk1: "#110f26", sk2: "#24142e", sk3: "#461a2e", sk4: "#7a2a26", sk5: "#b2482a",
  // ash and smoke: cool violet-grey in shadow, lit warm from the lava below
  as0: "#1c1220", as1: "#2e1a28", as2: "#46242e", as3: "#6a3430", as4: "#9a5236", as5: "#d0823e",
  // basalt: blue-violet shadow to a warm lit face; the far ridges are paler and cooler
  rk0: "#07070e", rk1: "#10101c", rk2: "#1c1828", rk3: "#30202c", rk4: "#50302e", rk5: "#7a4636",
  fr0: "#241c36", fr1: "#33264a", fr2: "#4a3456",
  // lava: deep red to white-hot
  la0: "#5a0a08", la1: "#a81c0c", la2: "#e04a12", la3: "#ff8a26", la4: "#ffd25a", la5: "#fff6c8",
  // the dragon: hide, belly, membrane, horn, eye
  dh0: "#1e0814", dh1: "#3e0c18", dh2: "#661216", dh3: "#931c16", dh4: "#be301a", dh5: "#e45a26",
  db1: "#8a3a1e", db2: "#c06a28", db3: "#e8a048",
  dm1: "#4a0a14", dm2: "#7a1412", dm3: "#b02c18",
  dk1: "#2a1c18", dk2: "#4a3830", dk3: "#86705e",
  ey0: "#ffb02a", ey1: "#fff2b0",
  tx: "#fbe8d8",
});
const DRAGON_MATS = f({
  hide: { ramp: ["dh0", "dh0", "dh1", "dh2", "dh3", "dh4", "dh5"], tex: "scale", rim: "la3" },
  back: { ramp: ["dh0", "dh0", "dh1", "dh2", "dh3", "dh4"], tex: "scale", rim: "la3" },
  belly: { ramp: ["dh1", "db1", "db2", "db3", "la4"], tex: "plate", rim: "la4" },
  wing: { ramp: ["dh0", "dm1", "dm2", "dm3", "dh5"], tex: "soft", trans: .12, vein: "dh0", rim: "la3" },
  wingFar: { ramp: ["dh0", "dh0", "dh0", "dm1", "dm2"], tex: "soft", trans: .03, vein: "ink", rim: "la2", emit: -.12 },
  horn: { ramp: ["ink", "dk1", "dk2", "dk3"], tex: "none", spec: .025, glint: "ey1", rim: "la3" },
  spine: { ramp: ["ink", "dk1", "dk2", "dk3"], tex: "none", rim: "la3" },
  eye: { ramp: ["ey0", "ey0", "ey1"], emit: .9, spec: .2, glint: "la5" },
  tooth: { ramp: ["dk2", "dk3", "ey1"], spec: .15, glint: "la5" },
  maw: { ramp: ["la0", "la1", "la2", "la3"], emit: .55 },
});
// The light: the lava pool below and in front is the key (warm, from beneath); the sky gives a cool fill from above; the
// glowing plume behind gives the rim.
const DRAGON_LIGHT = f({ key: [-.25, .9, .35], keyK: 1.1, amb: .03, fill: .05, wrap: .25, gamma: 1.5, rim: [.2, -1], rimK: 1.5, outline: "ink" });

// A pose: wing 0 (folded) to 1 (spread high), head 0 (low, forward) to 1 (raised, roaring), jaw 0..1, breath -1..1.
function dragonParts({ wing = 1, head = 0, jaw = 0, breath = 0 }) {
  const P = [], cap = (a, b, r, m, extra = {}) => P.push({ k: "cap", a, b, r, m, ...extra }), ell = (c, r, m, rot = 0) => P.push({ k: "ell", c, r, m, rot });
  const by = breath * .6;
  // the far legs (behind the body)
  cap([84, 118, -12], [78, 140, -12], [8, 6], "back"); cap([78, 140, -12], [84, 156, -12], [6, 4.5], "back"); ell([82, 160, -12], [7, 3, 3], "back");
  cap([128, 128, -12], [134, 142, -12], [8, 5.5], "back"); cap([134, 142, -12], [128, 157, -12], [5.5, 4], "back"); ell([124, 160, -12], [8, 3, 3], "back");
  // the far wing: up and forward behind the neck
  const fw = (A, B) => mix2(A, B, wing);
  const fR = [82, 100], fE = fw([88, 92], [74, 62]), fW = fw([96, 86], [84, 18]), fT = [fw([104, 98], [58, 2]), fw([106, 100], [34, 14]), fw([108, 102], [22, 40]), fw([106, 104], [30, 68])];
  P.push({ k: "mem", pts: [fR, fE, fW, fT[0], mix2(fT[0], fT[1], .5).map((v, i) => v + (i ? 6 : 4) * wing), fT[1], mix2(fT[1], fT[2], .5).map((v, i) => v + (i ? 4 : 6) * wing), fT[2], mix2(fT[2], fT[3], .5).map((v) => v + 5 * wing), fT[3], [70, 98]], z: -22, m: "wingFar", veins: fT.map((t) => [fW[0], fW[1], t[0], t[1]]), tilt: [.2, -.1], hub: fW, fold: .7, folds: 3.2 });
  cap([fR[0], fR[1], -18], [fE[0], fE[1], -20], [4, 3], "back"); cap([fE[0], fE[1], -20], [fW[0], fW[1], -20], [3, 2.2], "back");
  fT.forEach((t) => cap([fW[0], fW[1], -20], [t[0], t[1], -21], [1.8, .6], "back"));
  // the tail, heavy, curling down the rock behind it
  const tail = [[130, 122], [146, 128], [158, 138], [166, 150], [164, 162], [152, 170], [138, 173]];
  for (let i = 0; i < tail.length - 1; i++) { const r0 = 11 - i * 1.5, r1 = 11 - (i + 1) * 1.5; cap([tail[i][0], tail[i][1], -2 - i], [tail[i + 1][0], tail[i + 1][1], -3 - i], [r0, r1], i < 2 ? "hide" : "back"); }
  // body masses
  ell([118, 122 + by * .3, 0], [17, 15, 13], "hide", .2);
  ell([96, 114 + by, 2], [30, 17 + by * .5, 16], "hide", -.12);
  ell([72, 110 + by, 6], [17, 16, 15], "hide");
  ell([92, 126 + by, 12], [24, 7, 6], "belly", -.12);
  // spines down the back and tail
  [[88, 97], [100, 98], [112, 102], [124, 106], [136, 112], [148, 122], [158, 133]].forEach(([x, y], i) => cap([x, y + 3 + by, 14], [x + 5, y - 8 + by + i * .3, 14], [3, .3], "spine"));
  // the neck: an S from the chest, low and forward (head 0) or raised high (head 1)
  const low = [[66, 102], [58, 92], [50, 84], [42, 80], [34, 80]], high = [[66, 100], [60, 86], [58, 72], [62, 58], [58, 46]];
  const neck = low.map((p, i) => mix2(p, high[i], head));
  for (let i = 0; i < neck.length - 1; i++) { cap([neck[i][0], neck[i][1] + by, 8 + i], [neck[i + 1][0], neck[i + 1][1] + by, 9 + i], [11 - i * 1.3, 11 - (i + 1) * 1.3], "hide"); }
  for (let i = 0; i < neck.length - 1; i++) { const a = neck[i], b = neck[i + 1]; cap([a[0] - 3, a[1] + 4 + by, 13 + i], [b[0] - 3, b[1] + 4 + by, 14 + i], [5.5 - i * .6, 5 - i * .6], "belly"); }
  neck.slice(0, 4).forEach(([x, y], i) => { const n = neck[i + 1], dx = n[0] - x, dy = n[1] - y, l = Math.hypot(dx, dy) || 1, ox = dy / l, oy = -dx / l; cap([x + ox * 8, y + oy * 8 + by, 9], [x + ox * 14 + dx / l * -2, y + oy * 14 + by, 9], [2.2, .3], "spine"); });
  // the head: a long wedge, snout forward along `a`
  const H0 = neck[neck.length - 1], a = lerp(Math.PI + .12, -2.25, head), d = [Math.cos(a), Math.sin(a)], dn = [Math.sin(a) * -1 * -1, -Math.cos(a)], up = [-dn[0], -dn[1]];
  const hx = H0[0], hy = H0[1] + by, HS = 1.4, Q = (s, t) => [hx + d[0] * s * HS + dn[0] * t * HS, hy + d[1] * s * HS + dn[1] * t * HS], z = 16;
  const j = jaw * .75, jd = [d[0] * Math.cos(j) + dn[0] * Math.sin(j), d[1] * Math.cos(j) + dn[1] * Math.sin(j)];
  // horns swept back, over the neck
  const hA = Q(-2, -5), hB = Q(-26, -11), hC = Q(-4, -2), hD = Q(-20, -2);
  cap([hC[0], hC[1], z - 4], [hD[0], hD[1], z - 6], [2.4, .4], "horn");
  // the lower jaw (behind the skull), the maw's fire between
  const jA = Q(1, 4), jB = [hx + (jd[0] * 19 + dn[0] * 4) * HS, hy + (jd[1] * 19 + dn[1] * 4) * HS];
  if (jaw > .05) { const mc = mix2(Q(11, 3), jB, .45); ell([mc[0], mc[1], z - 3], [8, 2 + jaw * 4, 3], "maw", a + j * .5); }
  cap([jA[0], jA[1], z - 1], [jB[0], jB[1], z - 1], [4.4, 2.4], "hide");
  if (jaw > .05) [6, 10, 14].forEach((s) => { const b = [hx + (jd[0] * s + dn[0] * 2.5) * HS, hy + (jd[1] * s + dn[1] * 2.5) * HS], t = [b[0] + up[0] * 2.6, b[1] + up[1] * 2.6]; cap([b[0], b[1], z + 1], [t[0], t[1], z + 1], [1.1, .2], "tooth"); });
  ell([Q(2, 0)[0], Q(2, 0)[1], z], [12, 9, 9], "hide", a);
  const s0 = Q(6, -.5), s1 = Q(22, 1.5); cap([s0[0], s0[1], z + 2], [s1[0], s1[1], z + 1], [7.4, 4.2], "hide");
  [9, 13, 17, 21].forEach((s) => { const b = Q(s, 4.2), t = [b[0] + dn[0] * (jaw > .05 ? 3 : 1.6), b[1] + dn[1] * (jaw > .05 ? 3 : 1.6)]; cap([b[0], b[1], z + 3], [t[0], t[1], z + 3], [1.1, .2], "tooth"); });
  cap([Q(-2, -6)[0], Q(-2, -6)[1], z + 5], [Q(9, -5)[0], Q(9, -5)[1], z + 6], [2.6, 1.6], "hide");
  const e = Q(3, -3.2); ell([e[0], e[1], z + 8], [2.4, 1.5, 1.4], "eye", a);
  { const hM = Q(-12, -11); cap([hA[0], hA[1], z + 2], [hM[0], hM[1], z], [3.8, 2.4], "horn"); cap([hM[0], hM[1], z], [hB[0], hB[1], z - 2], [2.4, .4], "horn"); }
  // the near legs
  ell([74, 124 + by, 12], [10, 13, 9], "hide", -.2); cap([70, 132, 15], [62, 146, 16], [8, 6], "hide"); cap([62, 146, 16], [68, 157, 16], [6, 4.5], "hide"); ell([65, 160, 16], [8, 3.2, 4], "hide");
  [-1, 0, 1].forEach((i) => cap([60 + i * 2, 160 + i, 16], [55 + i * 2, 163 + i * 1.5, 16], [1.5, .3], "horn"));
  ell([118, 130 + by, 12], [12, 15, 10], "hide", .3); cap([124, 138, 15], [120, 150, 16], [8, 6], "hide"); cap([120, 150, 16], [112, 157, 16], [6, 4.5], "hide"); ell([110, 160, 16], [9, 3.2, 4], "hide");
  [-1, 0, 1].forEach((i) => cap([103 + i * 2, 160 + i, 16], [98 + i * 2, 163 + i * 1.5, 16], [1.5, .3], "horn"));
  // the near wing: up and back over the hips
  const nR = [90, 100], nE = fw([108, 94], [110, 66]), nW = fw([104, 82], [100, 24]), nT = [fw([118, 98], [128, 2]), fw([124, 100], [160, 18]), fw([128, 104], [174, 52]), fw([126, 106], [160, 86])];
  const sc = (A, B, k) => { const m = mix2(A, B, .5), dx = B[0] - A[0], dy = B[1] - A[1], l = Math.hypot(dx, dy) || 1; return [m[0] - dy / l * k * wing, m[1] + dx / l * k * wing]; };
  P.push({ k: "mem", pts: [nR, nE, nW, nT[0], sc(nT[0], nT[1], 6), nT[1], sc(nT[1], nT[2], 7), nT[2], sc(nT[2], nT[3], 6), nT[3], [122, 108]], z: 22, m: "wing", veins: [...nT.map((t) => [nW[0], nW[1], t[0], t[1]]), [nW[0], nW[1], nR[0] + 26, nR[1] + 6]], tilt: [-.15, .25], hub: nW, fold: .75, folds: 3.4 });
  cap([nR[0], nR[1], 24], [nE[0], nE[1], 26], [5, 3.6], "hide"); cap([nE[0], nE[1], 26], [nW[0], nW[1], 26], [3.6, 2.6], "hide");
  nT.forEach((t) => cap([nW[0], nW[1], 26], [t[0], t[1], 25], [2.2, .7], "hide"));
  cap([nW[0], nW[1], 27], [nW[0] - 4, nW[1] - 6, 27], [1.8, .3], "horn");
  // the tail's spade
  P.push({ k: "mem", pts: [[140, 170], [128, 166], [124, 172], [130, 178], [138, 176]], z: 6, m: "horn" });
  // crouch: everything above the knees sinks, the feet stay planted
  const sink = (pt) => { const dy = 9 * Math.max(0, Math.min(1, (152 - pt[1]) / 18)); return [pt[0], pt[1] + dy, pt[2]]; };
  return P.map((q) => q.k === "cap" ? { ...q, a: sink(q.a), b: sink(q.b) } : q.k === "ell" ? { ...q, c: sink(q.c) } : { ...q, pts: q.pts.map((pt) => sink([pt[0], pt[1], 0]).slice(0, 2)), veins: (q.veins || []).map((v) => [...sink([v[0], v[1], 0]).slice(0, 2), ...sink([v[2], v[3], 0]).slice(0, 2)]), hub: q.hub && sink([q.hub[0], q.hub[1], 0]).slice(0, 2) });
}
// Scale a part list about the origin (a creature painted smaller or larger than it was laid out).
export function scaleParts(P, k) {
  const v = (a) => a && [a[0] * k, a[1] * k, (a[2] ?? 0) * k];
  return P.map((q) => ({ ...q, ...(q.a ? { a: v(q.a), b: v(q.b), r: q.r.map((r) => r * k) } : {}), ...(q.c ? { c: v(q.c), r: q.r.map((r) => r * k) } : {}),
    ...(q.pts ? { pts: q.pts.map(([x, y]) => [x * k, y * k]), z: q.z * k, veins: (q.veins || []).map((s) => s.map((c) => c * k)), hub: q.hub && [q.hub[0] * k, q.hub[1] * k] } : {}) }));
}
export const DRAGON_SCALE = .82;
export function paintDragon(pose) { const k = DRAGON_SCALE; return paintBody(scaleParts(dragonParts(pose), k), { w: Math.ceil(180 * k), h: Math.ceil(176 * k), mats: DRAGON_MATS, light: DRAGON_LIGHT, seed: 7203 }); }
void along;

// The caldera at night: a smoke-choked violet sky, the ash plume boiling up behind the crag lit red from below, pale cool
// ridges far off, the caldera walls in faceted basalt lit by the lava, the lava lake, and on a crag at its heart the
// dragon, wings folded; it unfolds them, lifts its head and roars. Steam and ash wisp across the lake; embers rise.
const TY = f({ w: 180, h: 320, crag: [96, 233], lake: 262 });
const TY_POSES = f({
  perch: [{ wing: .08, head: .1, breath: 0 }, { wing: .1, head: .12, breath: 1 }],
  u1: [{ wing: .35, head: .15 }], u2: [{ wing: .68, head: .2 }],
  spread: [{ wing: 1, head: .25, breath: 0 }, { wing: .97, head: .27, breath: 1 }],
  lift: [{ wing: 1, head: .65, jaw: .2 }],
  roar: [{ wing: 1, head: 1, jaw: 1 }, { wing: .96, head: .97, jaw: .85 }],
});
const TY_CALM_POSES = f({ perch: [TY_POSES.perch[0]], roar: [{ wing: 1, head: 1, jaw: .5 }] });
function* tyrantBackdrop() {
  const { w, h, lake } = TY, far = blank(w, h), mid = blank(w, h), near = blank(w, h);
  // the far ridges: pale, cool, low contrast, behind the plume's foot
  paintRock(far, w, h, [[-4, 222], [18, 210], [34, 214], [52, 202], [70, 212], [84, 222], [112, 220], [128, 206], [146, 212], [160, 200], [184, 210], [184, 262], [-4, 262]],
    { ramp: ["fr0", "fr1", "fr2", "as3"], cell: 5, stretch: [1.4, .8], key: [.2, .6, .6], value: .25, gain: .5, grain: .06, seed: 31, lip: "as4", lipW: 1, lipMin: .5 });
  yield;
  // the caldera walls, left and right: faceted basalt, cool violet in shade, lit hot where they face the lake
  const glow = [{ x: 96, y: lake + 10, r: 190, sx: 1, sy: .6, k: .9 }, { x: 96, y: 110, r: 110, sx: .8, sy: 1.4, k: .35 }];
  const wall = { ramp: ["ink", "rk0", "rk1", "rk2", "fr1", "rk3", "rk4", "rk5", "la2"], cell: 11, stretch: [.55, 1.6], value: .02, gain: .7, grain: .03, dither: .3, lip: "la3", lipW: 1, lipMin: .5, moss: "la2", mossK: .58, light: glow, upBias: .25, crack: .14 };
  paintRock(mid, w, h, [[-4, -4], [26, -4], [30, 20], [24, 44], [34, 70], [30, 96], [42, 124], [40, 150], [50, 176], [48, 200], [58, 222], [64, 244], [68, lake + 2], [-4, lake + 2]], { ...wall, key: [.6, .5, .5], slope: .35, seed: 33 });
  paintRock(mid, w, h, [[184, -4], [156, -4], [150, 24], [158, 50], [146, 78], [150, 104], [138, 132], [142, 160], [130, 188], [132, 210], [124, 232], [120, 250], [118, lake + 2], [184, lake + 2]], { ...wall, key: [-.6, .5, .5], slope: -.35, seed: 34 });
  yield;
  // the ledge the dragon stands on, a basalt shelf running out into the lake
  paintRock(mid, w, h, [[34, lake + 8], [40, 250], [50, 244], [56, 236], [70, 234], [84, 232], [104, 232], [118, 234], [132, 236], [140, 242], [150, 250], [156, lake + 8]],
    { ramp: ["ink", "rk0", "rk1", "rk2", "rk3", "rk4", "rk5", "la2"], cell: 9, stretch: [1.6, .7], key: [.15, -.6, .7], value: -.05, gain: .85, upBias: .3, grain: .04, dither: .3, seed: 35, lip: "la3", lipW: 1, lipMin: .2, light: [{ x: 96, y: lake + 6, r: 50, sx: 1.6, sy: .6, k: .6 }], crack: .1 });
  // the near shore, black with a hot lip, across the bottom of the frame
  paintRock(near, w, h, [[-4, 292], [14, 288], [30, 292], [48, 300], [64, 298], [80, 304], [100, 302], [118, 306], [136, 300], [152, 296], [168, 290], [184, 292], [184, h + 4], [-4, h + 4]],
    { ramp: ["ink", "rk0", "rk1", "rk2", "rk3", "rk4"], cell: 6, stretch: [1.4, .8], key: [0, -.2, .9], value: 0, gain: .35, seed: 36, lip: "la2", lipW: 1, lipMin: .1, light: [{ x: 96, y: 280, r: 70, sx: 1.6, sy: .5, k: .45 }], crack: .12 });
  paintRock(near, w, h, [[-4, 250], [8, 252], [18, 262], [26, 280], [30, 296], [-4, 300]], { ramp: ["ink", "rk0", "rk1", "rk2", "rk3"], cell: 6, key: [.5, .6, .5], value: 0, gain: .4, seed: 38, lip: "la2", lipW: 1, lipMin: .3 });
  paintRock(near, w, h, [[184, 246], [170, 252], [160, 266], [154, 284], [152, 298], [184, 300]], { ramp: ["ink", "rk0", "rk1", "rk2", "rk3"], cell: 6, key: [-.5, .6, .5], value: 0, gain: .4, seed: 39, lip: "la2", lipW: 1, lipMin: .3 });
  yield;
  return { far: gridSprite("far", far, w, h), mid: gridSprite("walls", mid, w, h), near: gridSprite("near", near, w, h) };
}
function* tyrantSequenceGen(calm) {
  const { w, h, crag, lake } = TY, poses = calm ? TY_CALM_POSES : TY_POSES, frames = {};
  for (const [name, list] of Object.entries(poses)) { frames[name] = []; for (const p of list) { frames[name].push(paintDragon(p)); yield; } }
  const dragon = bodyActor((b) => b, frames, [Math.round(90 * DRAGON_SCALE), Math.round(162 * DRAGON_SCALE)], { idleFps: 1.6 });
  const back = yield* tyrantBackdrop();
  const path = calm ? [{ t: 0, x: crag[0], y: crag[1], pose: "perch", face: "right" }, { t: 4, x: crag[0], y: crag[1], pose: "roar", face: "right" }]
    : [{ t: 0, x: crag[0], y: crag[1], pose: "perch", face: "right" }, { t: 1.7, x: crag[0], y: crag[1], pose: "u1", face: "right" }, { t: 1.95, x: crag[0], y: crag[1], pose: "u2", face: "right" },
      { t: 2.2, x: crag[0], y: crag[1], pose: "spread", face: "right" }, { t: 4.6, x: crag[0], y: crag[1], pose: "lift", face: "right" }, { t: 5, x: crag[0], y: crag[1], pose: "roar", face: "right" }];
  const still = calm ? 0 : 1, scene = {
    id: "tyrantCaldera", w, h, period: 8, still: .4, seed: 7210, palette: TYRANT_PAINT,
    layers: [
      { id: "sky", kind: "sky", stops: [[0, "sk0"], [60, "sk1"], [120, "sk2"], [170, "sk3"], [205, "sk4"], [222, "sk5"]] },
      // high ash, drifting slowly left, cool and dark
      { id: "ashHigh", kind: "smoke", area: [0, 0, w, 130], scale: [60, 22], ramp: ["sk1", "as0", "as1", "as2"], detail: .12, threshold: .5, edge: .04, dither: .25, profile: [0, .35, 1], light: [0, 1], lit: .5, value: .2, warp: 8, speed: [-1 * still, 0], warpSpeed: [1 * still, 1 * still], seed: 3 },
      back.far,
      // the plume: a column of ash boiling up from the lake behind the crag, lit hot from below
      { id: "plume", kind: "smoke", area: [0, 0, w, 262], scale: [32, 28], ramp: ["as1", "as2", "as3", "as4", "as5", "la3"], rim: "la4", rimAt: .55, detail: .14, threshold: .4, edge: .04, dither: .25, column: [96, 86, 26], columnSoft: .1, profile: [0, .25, 3], gain: 1.1, bias: [-.08, .16], light: [0, 1], litDepth: 5, lit: .8, value: .25, coreK: .35, warp: 15, speed: [0, -2 * still], warpSpeed: [1 * still, -1 * still], seed: 5 },
      { kind: "glow", x: 96, y: lake, r: 170, squash: .8, tint: "la2", amounts: [.12, .24, .36, .48], into: ["sk2", "sk3", "sk4", "sk5", "as1", "as2", "as3", "as4", "fr0", "fr1", "fr2"], only: ["sky", "far"], falloff: 1.6 },
      back.mid,
      { id: "lake", kind: "sea", area: [0, lake, w, 40], ramp: ["la0", "la1", "la2", "la3", "la4"], cycles: calm ? 0 : 1, streak: [16, 3], value: [.55, .35], chop: .5 },
      { kind: "glow", x: 96, y: lake + 4, r: 40, squash: 2.6, tint: "la5", amounts: [.2, .4], into: ["la2", "la3", "la4"], only: ["lake"], falloff: 1.2, ...(calm ? {} : { flicker: .15, flickerK: 3 }) },
      { id: "dragon", kind: "actor", sprite: dragon, path, reach: [0, 50, w, 250] },
      // steam and ash crawling over the lake, in front of the crag's foot
      { id: "steam", kind: "smoke", area: [0, lake - 16, w, 40], scale: [30, 8], ramp: ["as2", "as3", "as4", "as5"], threshold: .55, edge: .06, dither: .4, profile: [0, .5, 1], light: [0, 1], lit: .6, value: .3, warp: 5, speed: [2 * still, 0], warpSpeed: [-1 * still, 0], seed: 9 },
      back.near,
      { kind: "particles", area: [30, 120, 130, 150], count: calm ? 10 : 40, drift: [10, -110], wobble: 5, bob: 2, ramp: ["la2", "la3", "la4", "la5"], cycles: 2, spread: 2, seed: 41 },
    ],
  };
  return seqOf("crimsonTyrant", "The Crimson Tyrant", { caldera: scene }, [
    { scene: "caldera", duration: 4400, transition: { kind: "fade", duration: 900 }, key: calm ? 1000 : 3200 },
    { scene: "caldera", duration: 4400, sceneAt: 4400, key: calm ? 1500 : 2200, ...(calm ? {} : { camera: { from: [0, 0], to: [0, 0], shake: 1.5, shakeAt: [600, 1400] } }), captions: [nameCaption("The Crimson Tyrant", [1500, 4400])] },
  ]);
}
// ------------------------------------------------------------------ upgrading a flat scene
// A scene with layers edited: `palette` added colours; `replace` { id: layer | layer[] | null }; `before`/`after` { id: [layers] }.
function edit(scene, { palette = {}, replace = {}, before = {}, after = {}, top = [] } = {}) {
  const layers = [];
  for (const L of scene.layers) {
    if (L.id && before[L.id]) layers.push(...before[L.id]);
    if (L.id && L.id in replace) { const r = replace[L.id]; if (r) layers.push(...(Array.isArray(r) ? r : [r])); } else layers.push(L);
    if (L.id && after[L.id]) layers.push(...after[L.id]);
  }
  return { ...scene, palette: { ...scene.palette, ...palette }, layers: [...layers, ...top] };
}
// A sequence with each named scene passed through a generator `fn(scene, name)`.
function* upgrade(seq, fns) {
  const scenes = { ...seq.scenes };
  for (const [name, fn] of Object.entries(fns)) if (scenes[name]) scenes[name] = yield* fn(scenes[name], name);
  return { ...seq, scenes };
}
const still = (calm, v) => (calm ? 0 : v);

// ------------------------------------------------------------------ the Doom Chaser, repainted
// The cave mouth and the canyon in faceted stone; dust crawling over the canyon floor and a cold haze between the far
// ridge and the cliff; the clouds wisping. In the deep: nothing of the Doom Chaser
// but its eyes (Tim: only its eyes in the dark, no face).
function* doomUpgrade(seq, calm) {
  return yield* upgrade(seq, {
    mouth: function* (sc) {
      const s2 = edit(sc, {
        palette: { dh0: "#2a2436", dh1: "#3c3448", mn0: "#8c88aa", mn1: "#bdb8d4" },
        replace: { clouds: { id: "clouds", kind: "smoke", area: [0, 0, sc.w, 80], scale: [56, 18], ramp: ["sk1", "sk2", "sk3", "sk4"], rim: "sk5", rimAt: .5, threshold: .5, edge: .05, dither: .3, profile: [0, .4, 1], light: [-.3, -1], lit: .6, value: .2, detail: .15, warp: 8, speed: [still(calm, 1), 0], warpSpeed: [still(calm, -1), still(calm, 1)], seed: 11 } },
        after: {
          far: [{ id: "haze", kind: "smoke", area: [0, 92, sc.w, 60], scale: [40, 10], ramp: ["sk3", "sk4", "sk5"], threshold: .5, edge: .06, dither: .3, profile: [0, .5, 1], light: [0, -1], lit: .4, value: .3, warp: 6, speed: [still(calm, -1), 0], warpSpeed: [still(calm, 1), 0], seed: 17 }],
          floor: [{ id: "dust", kind: "smoke", area: [0, 236, sc.w, 40], scale: [30, 8], ramp: ["rk3", "rk4", "ds0", "ds1"], threshold: .5, edge: .06, dither: .3, profile: [0, .55, 1], light: [-.4, -1], lit: .5, value: .3, warp: 5, speed: [still(calm, 2), 0], warpSpeed: [still(calm, -1), 0], seed: 19 }],
        },
      });
      return yield* paintMasses(s2, {
        far: { ramp: ["sk2", "sk3", "sk4", "sk5"], cell: 6, stretch: [1.4, .8], value: .25, gain: .45, grain: .05, lip: "sk5" },
        cliff: { ramp: ["ink", "rk0", "rk1", "rk2", "rk3", "rk4", "rk5", "rim", "mn0"], cell: 9, stretch: [.7, 1.5], slope: .15, key: [-.6, -.7, .4], value: -.1, gain: 1, lip: "mn1", lipMin: .5, crack: .14, fade: [190, 252, .45], ledge: 4 },
        throat: { ramp: ["cv1", "cv2", "rk0", "rk1"], cell: 6, value: 0, gain: .5, lip: null, fade: [200, 252, .4] },
        wallL: { ramp: ["ink", "rk0", "rk1", "rk2", "rk3", "rk4", "rim"], cell: 10, stretch: [.6, 1.6], slope: .3, value: -.1, gain: .85, lip: "mn0", crack: .14, key: [.4, -.7, .5], fade: [200, 300, .5], ledge: 4 },
        wallR: { ramp: ["ink", "rk0", "rk1", "rk2", "rk3", "rk4"], cell: 10, stretch: [.6, 1.6], slope: -.3, value: -.1, gain: .7, lip: "rim", crack: .14, key: [-.6, -.6, .5], fade: [200, 300, .5], ledge: 4 },
        floor: { ramp: ["ink", "rk0", "rk1", "rk2", "rk3", "rk4"], cell: 8, stretch: [2, .55], key: [-.5, -.8, .3], value: .05, gain: .7, lip: null, upBias: .3, fade: [262, 340, .6] },
        rubble: { ramp: ["ink", "rk0", "rk1", "rk2", "rk3", "rk4", "rk5", "rim"], cell: 6, key: [-.6, -.7, .4], value: -.05, gain: 1, lip: "mn0", lipMin: .6, crack: .14, ledge: 3 },
      });
    },
    deep: function* (sc) {
      const s2 = edit(sc, {
        before: { back: [] },
        after: {
          back: [{ id: "mist", kind: "smoke", area: [0, 220, sc.w, 100], scale: [36, 12], ramp: ["cv0", "cv1", "cv2", "rk1"], threshold: .55, edge: .05, dither: .3, profile: [0, .5, 1], light: [0, -1], lit: .5, value: .25, warp: 7, speed: [still(calm, 1), 0], warpSpeed: [still(calm, -1), still(calm, 1)], seed: 29 }],
        },
      });
      // the eyes' light now falls on the head and the mist too
      // (Tim: only the eyes in the dark; the face stays unseen)
      s2.layers = s2.layers.map((L) => L.kind === "glow" && L.only && L.only.includes("back") ? { ...L, only: [...L.only, "mist"], into: [...new Set([...L.into, "rk1", "rk2", "rk3", "rk4"])] } : L);
      return yield* paintMasses(s2, {
        lip: { ramp: ["ink", "rk0", "rk1", "rk2", "rk3", "rk4", "rk5"], cell: 10, stretch: [.7, 1.5], value: 0, gain: .65, lip: "rk5", crack: .14, dither: .3, key: [.3, -.8, .5] },
        back: { ramp: ["ink", "cv0", "cv1", "cv2"], cell: 9, value: .05, gain: .5, lip: null },
        rubble: { ramp: ["ink", "rk0", "rk1", "rk2", "rk3", "rk4"], cell: 5, value: .05, gain: .7, lip: "rk4", crack: .12 },
      });
    },
  });
}
// A painted tree into a grid: a trunk of bark (rock facets stretched tall) and a crown of leaf clusters (small facets,
// lit at the top toward `key`, a lighter lip where the light catches leaves).
function paintTree(grid, W, H, [x, y, hgt, lean, cr], { bark, leaf, key = [-.4, -.8, .4], seed = 1, leafLip = null }) {
  const tx = (k) => x + Math.sin(lean) * hgt * k, trunk = [[x - 5 - hgt * .02, y], [tx(.6) - 3, y - hgt * .6], [tx(1) - 2, y - hgt], [tx(1) + 2, y - hgt], [tx(.6) + 3, y - hgt * .6], [x + 5 + hgt * .02, y]];
  paintRock(grid, W, H, trunk, { ramp: bark, cell: 4, stretch: [.5, 3], key, value: .05, gain: .6, grain: .06, seed, lip: null, crack: .1 });
  for (let j = 0; j < 3; j++) { const cx = tx(1) + (j - 1) * cr * .45, cy = y - hgt + j * cr * .25 - cr * .2, r = cr * (1 - j * .15);
    const blob = []; for (let k = 0; k < 18; k++) { const a = k / 18 * Math.PI * 2, rr = r * (.8 + .3 * Math.sin(k * 2.3 + seed + j)); blob.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * .62]); }
    paintRock(grid, W, H, blob, { ramp: leaf, cell: 4, key, value: .05, gain: .7, grain: .08, seed: seed + j * 5, lip: leafLip, lipMin: .4, lipW: 1, ledge: 3 }); }
}
// Fern fronds into a grid (dark foreground silhouettes): from a root, curved fronds of leaflets, lit only at their tips.
function paintFern(grid, W, H, x, y, size, ramp, seed = 1) {
  for (let f = 0; f < 5; f++) {
    const a = -Math.PI / 2 + (f - 2) * .45 + (vnoiseLite(seed + f) - .5) * .3, L = size * (.75 + vnoiseLite(seed + f * 3) * .4), bend = (f - 2) * .25;
    for (let k = 1; k < 12; k++) { const t = k / 12, ang = a + bend * t * t, px = x + Math.cos(a) * L * t + Math.cos(ang + Math.PI / 2) * 0, py = y + Math.sin(ang) * L * t + t * t * L * .25, lw = (1 - t) * size * .22 + 1;
      for (const sd of [-1, 1]) { const lx = px + Math.cos(ang + sd * 1.1) * lw, ly = py + Math.sin(ang + sd * 1.1) * lw * .7 + lw * .4;
        paintRock(grid, W, H, [[px, py], [lx, ly], [lx + Math.cos(ang) * 2, ly + Math.sin(ang) * 2], [px + Math.cos(ang) * 2.5, py + Math.sin(ang) * 2.5]], { ramp, cell: 3, value: 0, gain: .3, grain: 0, lip: null, seed: seed + k }); } }
  }
}
const vnoiseLite = (k) => vnoise(k * 1.37 + .5, 3.5, 77);
// A grid as an image layer's sprite (one pose), anchored at (ax, ay) of the grid.
function gridImage(grid, W, H, ax, ay) { const g = gridSprite("x", grid, W, H); return { poses: { idle: [g.rows] }, key: g.key, anchor: [ax, ay] }; }

// ------------------------------------------------------------------ the Lightning Giant, repainted
// As the game draws it (lightning-giant-render.ts): a towering armoured giant in dark steel plate, a crest of blue arcs
// on its helm, the visor slit lit blue, one shoulder a torn stump, and the Tesla mace raised high (a steel haft, a copper
// head in a coil that holds the bolt). Lit by its own coil from above and rimmed blue by the lightning behind.
const GIANT_MATS = f({
  steel: { ramp: ["ar0", "ar0", "ar1", "ar2", "st0", "st1", "st2"], tex: "metal", texK: .6, spec: .02, glint: "bo2", rim: "bo1" },
  dark: { ramp: ["ar0", "ar0", "ar1", "ar2", "st0"], tex: "metal", rim: "bo0" },
  copper: { ramp: ["cu0", "cu1", "cu2"], spec: .08, glint: "bo2", rim: "bo1" },
  coil: { ramp: ["cg0", "cg1", "bo1"], emit: .45 },
  crystal: { ramp: ["cg0", "cg1", "bo1", "bo2"], spec: .1, glint: "bo2", emit: .25, rim: "bo2" },
  rivet: { ramp: ["ar1", "st1", "st2"], spec: .3, glint: "bo2" },
  visor: { ramp: ["cg1", "bo2", "bo2"], emit: .95 },
});
function giantParts() {
  // armour as bevelled plates (boxes): each plate's bevel catches the coil's light and the lightning's rim; rivets on the seams
  const P = [], o = [90, 4], c = (a, b, r, m) => P.push({ k: "cap", a: [a[0] - o[0], a[1] - o[1], a[2] ?? 0], b: [b[0] - o[0], b[1] - o[1], b[2] ?? 0], r, m }), e = (q, r, m, rot = 0) => P.push({ k: "ell", c: [q[0] - o[0], q[1] - o[1], q[2] ?? 0], r, m, rot });
  const box = (q, sz, m, rot = 0, bev = 2.6) => P.push({ k: "box", c: [q[0] - o[0], q[1] - o[1], q[2] ?? 0], s: sz, m, rot, bev });
  const seg = (A, B, w, d, m, z) => { const dx = B[0] - A[0], dy = B[1] - A[1]; box([(A[0] + B[0]) / 2, (A[1] + B[1]) / 2, z], [w, Math.hypot(dx, dy) / 2 + 1, d], m, Math.atan2(dy, dx) - Math.PI / 2); };
  const rivets = (pts, z) => pts.forEach(([x, y]) => e([x, y, z], [1, 1, 1], "rivet"));
  // the far leg, then the near: thigh, knee plate, greave, sabaton
  seg([164, 168], [168, 198], 9, 6, "dark", -8); seg([168, 200], [170, 228], 8, 6, "dark", -8); box([172, 232, -6], [11, 3.5, 5], "dark");
  seg([140, 168], [136, 198], 10, 7, "steel", 4); box([136, 200, 14], [7, 5, 4], "steel"); seg([135, 204], [132, 228], 9, 7, "steel", 6); box([130, 232, 10], [12, 4, 6], "steel");
  rivets([[131, 210], [139, 210], [133, 222], [131, 196]], 22);
  // hips and faulds, the chest in three plates, the belly bands
  box([150, 166, 2], [22, 7, 9], "dark"); [-14, 0, 14].forEach((dx) => box([150 + dx, 172, 10], [6, 5, 3], "steel", dx * .01));
  box([150, 150, 6], [16, 6, 10], "steel"); box([150, 140, 8], [20, 6, 11], "steel");
  box([150, 125, 10], [25, 11, 12], "steel"); box([150, 118, 16], [18, 6, 8], "steel");
  rivets([[128, 116], [172, 116], [128, 133], [172, 133], [136, 140], [164, 140]], 24);
  // the torn stump of the left shoulder, the right pauldron in layered plates
  box([118, 120, 8], [10, 9, 9], "steel", .3); c([112, 126, 10], [104, 132, 10], [5, 3], "dark"); c([110, 122, 10], [102, 120, 10], [3, 1], "dark");
  box([180, 106, 14], [13, 8, 10], "steel", -.25); box([182, 116, 16], [11, 4, 8], "steel", -.25);
  // the raised arm: upper arm, elbow, forearm, gauntlet; the mace: haft, copper head, the coil round it
  seg([184, 116], [194, 92], 7, 7, "steel", 12); e([194, 90, 22], [6, 6, 5], "dark"); seg([194, 90], [184, 66], 6.5, 7, "steel", 14); box([183, 63, 20], [8, 7, 7], "dark");
  c([182, 66, 26], [178, 32, 26], [2.4, 2], "steel"); e([178, 26, 28], [7.5, 7.5, 7], "copper"); [0, 1, 2, 3].forEach((i) => box([178, 26, 32], [10, 1.6, 2], "copper", i * Math.PI / 4, 1));
  for (let i = 0; i < 8; i++) { const a0 = i / 8 * Math.PI * 2, a1 = (i + 1) / 8 * Math.PI * 2; c([178 + Math.cos(a0) * 11, 26 + Math.sin(a0) * 11, 30], [178 + Math.cos(a1) * 11, 26 + Math.sin(a1) * 11, 30], [1.2, 1.2], "coil"); }
  // the helm: a heavy bucket in plates, the visor slit lit, the crown of blue crystals
  box([150, 102, 14], [10, 11, 10], "steel"); box([150, 96, 20], [9, 4, 6], "steel"); c([142, 104, 30], [158, 104, 30], [1.3, 1.3], "visor");
  [[141, 93, 134, 78], [146, 91, 144, 74], [150, 90, 151, 71], [154, 91, 157, 74], [159, 93, 166, 79]].forEach(([x0, y0, x1, y1]) => c([x0, y0, 18], [x1, y1, 16], [2.4, .5], "crystal"));
  return P;
}
function* giantUpgrade(seq, calm) {
  return yield* upgrade(seq, {
    storm: function* (sc) {
      const giant = paintBody(giantParts(), { w: 120, h: 238, mats: GIANT_MATS, light: backlight([.7, -.7], [.4, -.7, .5], { keyK: .35, rough: 0 }), seed: 7311 });
      yield;
      const reveal = calm ? 3 : 7.9;
      const actor = { id: "giant", kind: "actor", sprite: bodyActor((b) => b, { idle: [giant] }, [60, 232]), path: [{ t: 0, x: 150, y: 236, pose: "hidden", face: "right" }, { t: reveal, x: 150, y: 236, pose: "idle", face: "right" }], reach: [80, 0, 130, 245] };
      const cloud = (id, area, scale, ramp, rim, speed, seed, thr = .45) => ({ id, kind: "smoke", area, scale, ramp, rim, rimAt: .45, threshold: thr, edge: .05, dither: .3, profile: [0, .45, 1], light: [0, 1], lit: .6, value: .2, detail: .15, warp: 10, speed: [still(calm, speed), 0], warpSpeed: [still(calm, -1), still(calm, 1)], seed });
      const s2 = edit(sc, {
        palette: { st0: "#3c475e", st1: "#5e6c88", st2: "#97a4c0", cu0: "#4a2814", cu1: "#94562a", cu2: "#dc9a5a" },
        replace: {
          cloudsA: cloud("cloudsA", [0, 0, sc.w, 120], [70, 22], ["cl0", "cl1", "cl2", "cl3"], "cl4", 1, 51, .42),
          cloudsB: cloud("cloudsB", [0, 90, sc.w, 90], [52, 14], ["cl0", "cl1", "cl2"], "cl3", 2, 52, .5),
          giant: actor,
        },
        after: { hills: [cloud("mist", [0, 196, sc.w, 50], [40, 10], ["rk2", "rk3", "cl2"], null, 2, 57, .55)] },
      });
      // the strike light now falls on the painted giant's rim colours too
      s2.layers = s2.layers.map((L) => L.kind === "glow" && L.only && L.only.includes("giant") ? { ...L, into: [...new Set([...L.into, "st0", "st1", "st2"])] } : L);
      return yield* paintMasses(s2, {
        hills: { ramp: ["ink", "rk0", "rk1", "rk2", "rk3"], cell: 8, stretch: [1.8, .6], key: [0, -.9, .3], value: .05, gain: .6, lip: "cl3", lipMin: .55, crack: .12 },
      });
    },
  });
}

// ------------------------------------------------------------------ Gnashmane, repainted
// As the game draws it: a long pale crocodilian snout of bone, rows of ivory teeth, a ruff of red quills behind the skull
// and a red-maned body shouldering through; a hot amber eye. Painted in profile, snout left (mirrored for the right-hand
// bites), its jaw closed, half and wide; placed on the story clock by GNASH_BITES as the flat version was.
const GNASH_MATS = f({
  bone: { ramp: ["bn0", "bn1", "bn2", "bn3", "th"], tex: "stone", texK: .6, rim: "sk5" },
  mane: { ramp: ["ink", "mn0", "mn1", "mn2", "mn3"], tex: "fur", rim: "sk5" },
  maneDark: { ramp: ["ink", "ink", "mn0", "mn1", "mn2"], tex: "fur", rim: "sk4" },
  maneLit: { ramp: ["mn0", "mn1", "mn2", "mn3", "bn2"], tex: "fur", rim: "sk5" },
  boneLit: { ramp: ["bn1", "bn2", "bn3", "th"], tex: "stone", texK: .5, rim: "sk5" },
  gum: { ramp: ["mo1", "gm0", "gm1", "mn3"], tex: "soft", spec: .06, glint: "th" },
  maw: { ramp: ["mo0", "mo1", "gm0", "gm1"], tex: "soft" },
  tooth: { ramp: ["bn1", "bn2", "bn3", "th"], spec: .14, glint: "th" },
  eye: { ramp: ["ey0", "ey1", "ey1"], emit: .9, spec: .25, glint: "th" },
});
function gnashParts(jaw) {
  const P = [], o = [104, 72], c = (a, b, r, m) => P.push({ k: "cap", a: [a[0] + o[0], a[1] + o[1], a[2] ?? 0], b: [b[0] + o[0], b[1] + o[1], b[2] ?? 0], r, m }), e = (q, r, m, rot = 0) => P.push({ k: "ell", c: [q[0] + o[0], q[1] + o[1], q[2] ?? 0], r, m, rot });
  // the mane: three layers of thick curved tufts, dark behind to lit in front, framing the skull
  e([44, 2, -22], [30, 26, 12], "maneDark");
  const tuft = (a, L, r0, z, m) => { const bx = 16 + Math.cos(a) * 12, by = -6 + Math.sin(a) * 12, mx = 16 + Math.cos(a + .18) * (L * .6), my = -6 + Math.sin(a + .18) * (L * .6), tx = 16 + Math.cos(a + .42) * L, ty = -6 + Math.sin(a + .42) * L; c([bx, by, z], [mx, my, z - 2], [r0, r0 * .7], m); c([mx, my, z - 2], [tx, ty, z - 5], [r0 * .7, .6], m); };
  // layered locks, shingled in rows from the nape forward (pass 2: no radial burst): each a fat clump at its root, a
  // curving lock swept back and down, its tip tapering; the rear rows dark and deep, the front rows lit
  const lock = (bx, by, L, ang, r0, z, m) => { const ax = Math.cos(ang), ay = Math.sin(ang), bx2 = Math.cos(ang + .45), by2 = Math.sin(ang + .45), mx = bx + ax * L * .5, my = by + ay * L * .5;
    e([bx, by, z], [r0 * 1.3, r0 * 1.05, r0], m, ang); c([bx, by, z], [mx, my, z - 1], [r0, r0 * .72], m); c([mx, my, z - 1], [mx + bx2 * L * .5, my + by2 * L * .5, z - 3], [r0 * .72, .5], m); };
  for (let row = 3; row >= 0; row--) { const n = 9 - row, m = row >= 2 ? "maneDark" : row === 1 ? "mane" : "maneLit";
    for (let j = 0; j < n; j++) { const k = j / (n - 1), y = -38 + k * 70 + ((row * 7 + j * 3) % 5) - 2, x = 20 + row * 11 + Math.abs(k - .45) * 10;
      lock(x, y, 20 + row * 4 + ((j * 5) % 4) * 3, -.35 + k * 1.2 + ((j + row) % 3 - 1) * .14, 5.4 + ((j * 3 + row) % 3) * .9 - row * .3, 8 - row * 5, m);
      if ((j + row) % 2) lock(x + 4, y + 3, 12 + (j % 3) * 2, -.1 + k * 1.1, 3.4, 9 - row * 5, m); } }
  // the mouth's inside as the jaw drops
  const ja = -jaw * .6, jx = Math.cos(ja), jy = Math.sin(ja), J = (x, y) => [x * jx - y * jy, x * jy + y * jx];
  if (jaw > .05) { e([-40, 6 + jaw * 12, -4], [42, 4 + jaw * 11, 4], "maw", -ja * .5); const t0 = J(-60, 6); e([t0[0] + 20, t0[1] - 2 + jaw * 4, -2], [16, 3, 3], "gum"); }
  // the lower jaw: bone in two tapering masses, its gum, its teeth
  { const a1 = J(2, 6), a2 = J(-44, 8), a3 = J(-86, 9); c([a1[0], a1[1], 2], [a2[0], a2[1], 3], [8.5, 6], "bone"); c([a2[0], a2[1], 3], [a3[0], a3[1], 3], [6, 3.6], "bone");
    const g1 = J(-4, 3), g2 = J(-82, 5); c([g1[0], g1[1], 7], [g2[0], g2[1], 7], [2, 1.4], "gum"); }
  [-78, -68, -58, -48, -38, -28, -18].forEach((x, i) => { const b = J(x, 3.5), t = J(x + (i % 2 ? -1 : 1), 3.5 - (i % 2 ? 8 : 5.5)); c([b[0], b[1], 9], [t[0], t[1], 9], [1.8, .3], "tooth"); });
  // the skull, the snout in tapering masses with a ridge and nostrils, the gum of the upper jaw, its teeth
  e([6, -10, 6], [19, 15, 13], "bone"); e([-22, -7, 8], [20, 10, 10], "bone"); e([-52, -5, 8], [18, 8, 8], "bone", .03); e([-80, -3, 7], [14, 6.5, 6], "bone", .05);
  c([-6, -17, 15], [-84, -7, 11], [2.4, 1.4], "boneLit");
  [-80, -64, -48, -32, -16].forEach((x) => e([x, -11 - (x + 90) * .025, 15], [4, 2, 2], "boneLit"));
  c([-4, 2, 13], [-90, 1, 10], [2.2, 1.5], "gum");
  [-86, -76, -66, -56, -46, -36, -26, -16].forEach((x, i) => c([x, 2.5, 14], [x + (i % 2 ? 1 : -1), 2.5 + (i % 2 ? 6.5 : 9.5), 14], [1.9, .3], "tooth"));
  e([-92, -6, 12], [2.2, 1.4, 2], "maw"); e([-86, -8, 13], [1.6, 1.2, 1], "maw");
  // brow and the hot eye under it
  c([-12, -21, 18], [12, -24, 14], [3.6, 2.6], "boneLit"); e([2, -15, 19], [4, 2.4, 2], "eye");
  return P;
}
const GNASH_LIGHT = f({ key: [-.35, -.6, .6], keyK: .62, amb: .03, fill: .06, wrap: .25, gamma: 1.45, rim: [.8, -.2], rimK: 1.4, outline: "ink" });
function* gnashUpgrade(seq, calm) {
  const B = [[-1, 2.55, 2.9, .72, 74, 200], [1, 3.05, 3.45, 1.02, 108, 198], [-1, 3.6, 4.0, 1.5, 70, 196], [-1, 4.15, 4.6, 4.4, 262, 136]], OUT = { at: 2.3, scale: .42, x: 92, y: 202 };
  const frames = { closed: [], half: [], open: [] };
  for (const [n, j] of [["closed", 0], ["half", .5], ["open", 1]]) { frames[n].push(paintBody(gnashParts(j), { w: 200, h: 140, mats: GNASH_MATS, light: GNASH_LIGHT, seed: 7411 })); yield; }
  const sprite = bodyActor((b) => b, frames, [104, 72]);
  // the last bite, on the camera: painted at (nearly) its own size, only the part of the snout that fills the frame
  const CK = 3.3, close = { closed: [], half: [], open: [] };
  if (!calm) for (const [n, j] of [["closed", 0], ["half", .5], ["open", 1]]) { close[n].push(paintBody(shiftParts(scaleParts(gnashParts(j).map((q) => q), CK), -104 * CK + 205, -72 * CK + 106), { w: 172, h: 248, mats: GNASH_MATS, light: GNASH_LIGHT, seed: 7411 })); yield; }
  const closeSprite = calm ? null : bodyActor((b) => b, close, [205, 106]);
  // its path: out of the trees, then each bite nearer, its jaw half, wide, half, shut; mirrored for the right-hand bites
  const keysOf = () => {
    if (calm) return [{ t: 0, x: 112, y: 190, scale: 1.25, pose: "open", flip: false }];
    const K = [{ t: 0, x: OUT.x, y: OUT.y, scale: OUT.scale, alpha: 0, pose: "closed", flip: false }, { t: OUT.at - .01, alpha: 0 }, { t: OUT.at, alpha: 1 }];
    B.slice(0, 3).forEach(([side, a, b, k, x, y]) => { const fl = side > 0;
      K.push({ t: a, x, y, scale: k * .82, pose: "half", flip: fl }, { t: a + (b - a) * .3, pose: "open" }, { t: a + (b - a) * .7, pose: "half" }, { t: b, x, y, scale: k, pose: "closed" }); });
    K.push({ t: B[3][1] - .01, alpha: 1 }, { t: B[3][1], alpha: 0 });
    return K;
  };
  return yield* upgrade(seq, {
    wood: function* (sc) {
      const head = { id: "maw", kind: "image", sprite, keys: keysOf(), area: [0, 0, sc.w, sc.h] };
      const [, a4, b4, k4, x4, y4] = B[3], closeLayer = calm ? [] : [{ id: "mawClose", kind: "image", sprite: closeSprite, area: [0, 0, sc.w, sc.h],
        keys: [{ t: 0, x: x4, y: y4, scale: k4 * .82 / CK, alpha: 0, pose: "half" }, { t: a4 - .01, alpha: 0 }, { t: a4, alpha: 1 }, { t: a4 + (b4 - a4) * .3, pose: "open" }, { t: a4 + (b4 - a4) * .7, pose: "half" }, { t: b4, scale: k4 / CK, pose: "closed" }] }];
      const trees = blank(sc.w, sc.h);
      [[24, 270, 190, 0, 24], [156, 266, 186, .02, 26], [70, 262, 170, .03, 26], [104, 258, 180, -.04, 28], [88, 250, 150, 0, 22]].forEach((T, i) => paintTree(trees, sc.w, sc.h, T, { bark: ["ink", "tr0", "tr1", "tr2", "tr3"], leaf: ["lf0", "lf1", "lf2", "lf3", "lf4"], seed: 70 + i * 3 }));
      yield;
      // the near trees: the two it shoulders aside are images that shake, then swing away (left, right); the others stand
      const nearStill = blank(sc.w, sc.h), near = [];
      [[-6, 336, 260, .02, 30], [182, 330, 250, -.03, 30]].forEach((T, i) => paintTree(nearStill, sc.w, sc.h, T, { bark: ["ink", "ink", "tr0", "tr1"], leaf: ["ink", "lf0", "lf1", "lf2"], key: [-.4, -.6, .4], seed: 90 + i }));
      for (const [T, push, i] of [[[42, 330, 230, -.04, 34], -1, 0], [[126, 334, 240, .05, 36], 1, 1]]) {
        const g = blank(sc.w, sc.h); paintTree(g, sc.w, sc.h, T, { bark: ["ink", "ink", "tr0", "tr1", "tr2"], leaf: ["ink", "lf0", "lf1", "lf2", "lf3"], key: [-.4, -.6, .4], seed: 94 + i * 3 });
        const shake = calm ? [{ t: 0, x: T[0] + push * 46, y: T[1] }] : [{ t: 0, x: T[0], y: T[1] }, ...Array.from({ length: 14 }, (_, k) => ({ t: +(.3 + k * .15).toFixed(2), x: T[0] + (k % 2 ? 1 : -1) * (1 + k * .12) })), { t: 2.42, x: T[0] }, { t: 2.65, x: T[0] + push * 52 }, { t: 3.2, x: T[0] + push * 46 }];
        near.push({ id: `near${i}`, kind: "image", sprite: gridImage(g, sc.w, sc.h, T[0], T[1]), keys: shake, area: [0, 0, sc.w, sc.h] }); yield;
      }
      const s2 = edit(sc, {
        replace: { maw: [head, ...closeLayer], mawR: null, back: gridSprite("back", trees, sc.w, sc.h), front: [gridSprite("front", nearStill, sc.w, sc.h), ...near] },
        after: { ground: [{ id: "mist", kind: "smoke", area: [0, 190, sc.w, 90], scale: [40, 12], ramp: ["sk2", "sk3", "mi", "sk4"], threshold: .52, edge: .05, dither: .3, profile: [0, .5, 1], light: [0, -1], lit: .5, value: .25, warp: 8, speed: [still(calm, 1), 0], warpSpeed: [still(calm, -1), still(calm, 1)], seed: 66 }] },
      });
      s2.layers = s2.layers.filter((L) => !(L.kind === "mist"));
      s2.layers = s2.layers.map((L) => L.kind === "glow" && L.only && L.only.includes("maw") ? { ...L, only: calm ? ["maw"] : ["maw", "mawClose"], into: [...new Set([...L.into, "th", "ey1"])] } : L);
      return yield* paintMasses(s2, {
        far: { ramp: ["sk1", "sk2", "sk3", "sk4"], cell: 6, stretch: [.6, 1.6], value: .2, gain: .45, lip: null, grain: .05 },
        ground: { ramp: ["ink", "tr0", "tr1", "lf0", "lf1", "lf2"], cell: 7, stretch: [1.8, .6], key: [0, -.8, .4], value: .1, gain: .6, lip: "lf3", lipMin: .5, moss: "lf4", mossK: .5 },
      });
    },
    gullet: function* (sc) {
      return yield* paintMasses(sc, {
        gums: { ramp: ["mo0", "gm0", "gm1", "mn0", "mn1"], cell: 8, value: .1, gain: .6, lip: "mn2", lipMin: .5, key: [0, -.5, .7] },
        teeth: { ramp: ["bn0", "bn1", "bn2", "bn3", "th"], cell: 6, stretch: [.6, 1.6], value: .15, gain: .8, lip: "th", key: [-.4, -.7, .5] },
      });
    },
  });
}

// ------------------------------------------------------------------ the Questing Beast, repainted
// The winged shape Tim approved, painted: a dark hide with bone spines and horns, ember eyes; its wing membranes glow red
// where the halo's light comes through them from behind; it comes down through a halo of boiling red cloud.
const QUEST_MATS = f({
  hide: { ramp: ["ink", "ink", "qb0", "qb1", "qb2", "qb3"], tex: "scales", texK: .7, rim: "ha" },
  wing: { ramp: ["ink", "qb0", "cl0", "cl1", "cl2", "cl3"], tex: "soft", trans: .4, vein: "qb0", rim: "ha" },
  bone: { ramp: ["qb1", "sp0", "sp1"], spec: .04, glint: "ey1", rim: "ha" },
  eye: { ramp: ["ey0", "ey0", "ey1"], emit: .95, spec: .3, glint: "ey1" },
});
function questParts(flap) {
  // a hunched, massive beast-warrior seen from the front: the head carried low between great shoulders, heavy horns sweeping
  // out and forward, long arms ending in claws, crouched digitigrade legs, and a bat-wing span raised behind
  const P = [], o = [113, 80], c = (a, b, r, m) => P.push({ k: "cap", a: [a[0] + o[0], a[1] + o[1], a[2] ?? 0], b: [b[0] + o[0], b[1] + o[1], b[2] ?? 0], r, m }), e = (q, r, m, rot = 0) => P.push({ k: "ell", c: [q[0] + o[0], q[1] + o[1], q[2] ?? 0], r, m, rot });
  for (const d of [-1, 1]) {
    const a = flap * d, rot = ([x, y]) => [d * 18 + (x - d * 18) * Math.cos(a) - (y + 30) * Math.sin(a), -30 + (x - d * 18) * Math.sin(a) + (y + 30) * Math.cos(a)];
    const R = [d * 18, -30], E = rot([d * 46, -66]), W = rot([d * 78, -60]), T = [rot([d * 108, -30]), rot([d * 106, 4]), rot([d * 92, 30]), rot([d * 68, 44])];
    const sc = (A, B, k) => { const m = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], dx = B[0] - A[0], dy = B[1] - A[1], l = Math.hypot(dx, dy) || 1; return [m[0] - dy / l * k * d, m[1] + dx / l * k * d]; };
    P.push({ k: "mem", pts: [R, E, W, T[0], sc(T[0], T[1], -8), T[1], sc(T[1], T[2], -8), T[2], sc(T[2], T[3], -8), T[3], [d * 26, 4]].map(([x, y]) => [x + o[0], y + o[1]]), z: -10, m: "wing", veins: T.map((t) => [W[0] + o[0], W[1] + o[1], t[0] + o[0], t[1] + o[1]]), tilt: [d * .25, .1], hub: [W[0] + o[0], W[1] + o[1]], fold: .5, folds: 3 });
    c([R[0], R[1], -6], [E[0], E[1], -6], [5.5, 4], "hide"); c([E[0], E[1], -6], [W[0], W[1], -6], [4, 2.8], "hide"); T.forEach((t) => c([W[0], W[1], -6], [t[0], t[1], -7], [2.2, .6], "hide"));
    c([W[0], W[1], -5], [W[0] + d * 4, W[1] - 9, -5], [2, .3], "bone");
  }
  // crouched legs, a thick tail between them
  c([0, 24, -4], [10, 50, -4], [7, 4], "hide"); c([10, 50, -4], [2, 72, -4], [4, 1], "hide");
  for (const d of [-1, 1]) { e([d * 14, 24, 2], [10, 13, 9], "hide"); c([d * 16, 30, 4], [d * 24, 44, 6], [7, 5.5], "hide"); c([d * 24, 44, 6], [d * 18, 60, 6], [5, 4], "hide"); [-4, 0, 4].forEach((k) => c([d * 18 + k, 60, 8], [d * 18 + k * 1.8, 66, 8], [1.6, .3], "bone")); }
  // a V of a torso under a great hump of shoulder and back
  e([0, 4, 0], [17, 24, 12], "hide"); e([0, -18, 4], [26, 16, 13], "hide"); e([0, -30, -2], [30, 12, 12], "hide");
  for (const d of [-1, 1]) e([d * 10, -16, 13], [11, 8, 6], "hide", d * .4);
  for (const d of [-1, 1]) { e([d * 30, -30, 6], [15, 13, 12], "hide"); c([d * 34, -24, 8], [d * 40, 2, 10], [9, 7], "hide"); c([d * 40, 2, 10], [d * 38, 26, 12], [7, 5], "hide"); e([d * 38, 28, 13], [6, 5, 5], "hide");
    [-5, -1.5, 2, 5.5].forEach((k) => c([d * 38 + k, 30, 15], [d * 38 + k * 2, 42, 15], [1.8, .3], "bone"));
    [0, 7, 14].forEach((k) => c([d * (22 + k), -38 + k * .3, 12], [d * (28 + k * 1.4), -48 - k * .2, 10], [2.6, .3], "bone")); }
  // the head, low and forward between the shoulders: heavy horns sweeping out and forward, ember slit eyes
  e([0, -32, 14], [12, 12, 11], "hide"); e([0, -22, 22], [8, 7, 7], "hide");
  for (const d of [-1, 1]) { c([d * 8, -38, 16], [d * 24, -50, 14], [5, 3.6], "bone"); c([d * 24, -50, 14], [d * 34, -44, 16], [3.6, 2], "bone"); c([d * 34, -44, 16], [d * 32, -32, 20], [2, .4], "bone"); e([d * 5.5, -31, 27], [3.6, 1.3, 1], "eye", d * .3); }
  [-4, 0, 4].forEach((x) => c([x, -18, 28], [x, -13, 28], [1, .2], "bone"));
  return P;
}
function* questUpgrade(seq, calm) {
  const frames = { idle: [] };
  for (const fl of calm ? [0] : [-.1, 0, .1, 0]) { frames.idle.push(paintBody(questParts(fl), { w: 220, h: 200, mats: QUEST_MATS, light: backlight([0, -1], [0, -.3, .6], { keyK: .3, rough: .5 }), seed: 7611 })); yield; }
  const sprite = bodyActor((b) => b, frames, [Math.round(113 * 1.0), Math.round(80 * 1.0)], { idleFps: 2 });
  return yield* upgrade(seq, {
    halo: function* (sc) {
      const k = 1 / 1.05, desc = calm ? [{ t: 0, x: 90, y: 150, scale: 1.1 * k }] : [{ t: 0, x: 90, y: 112, scale: .35 * k }, { t: 1, y: 114, scale: .38 * k }, { t: 8, y: 176, scale: 1.35 * k }];
      const s2 = edit(sc, {
        palette: { qb3: "#4a2018", qb4: "#6e3424" },
        replace: {
          halo: { id: "halo", kind: "smoke", area: [0, 0, sc.w, 240], scale: [26, 20], ring: [90, 118, 52, 92, .82], ramp: ["cl0", "cl1", "cl2", "cl3"], rim: "cl4", rimAt: .45, threshold: .42, edge: .05, dither: .3, light: [0, 1], lit: .6, value: .2, detail: .18, warp: 9, speed: [still(calm, 1), 0], warpSpeed: [still(calm, -1), still(calm, 1)], seed: 81 },
          beast: { id: "beast", kind: "image", sprite, keys: desc, area: [0, 30, sc.w, 250] },
        },
        after: { land: [{ id: "haze", kind: "smoke", area: [0, 238, sc.w, 40], scale: [40, 9], ramp: ["ld1", "ld2", "cl0"], threshold: .55, edge: .05, dither: .3, profile: [0, .5, 1], light: [0, -1], lit: .5, value: .25, warp: 6, speed: [still(calm, -1), 0], warpSpeed: [still(calm, 1), 0], seed: 84 }] },
      });
      s2.layers = s2.layers.map((L) => L.kind === "glow" && L.only && L.only.includes("beast") ? { ...L, into: [...new Set([...L.into, "qb3", "qb4"])] } : L);
      return yield* paintMasses(s2, { land: { ramp: ["ink", "ld0", "ld1", "ld2", "cl0"], cell: 8, stretch: [1.8, .6], key: [0, -.9, .3], value: .1, gain: .6, lip: "cl2", lipMin: .55 } });
    },
  });
}

// A part-list helper: caps and ellipsoids offset by `o` (frame coordinates of the creature's origin).
function rig(o) {
  const P = [];
  return { P, c: (a, b, r, m) => P.push({ k: "cap", a: [a[0] + o[0], a[1] + o[1], a[2] ?? 0], b: [b[0] + o[0], b[1] + o[1], b[2] ?? 0], r, m }),
    e: (q, r, m, rot = 0) => P.push({ k: "ell", c: [q[0] + o[0], q[1] + o[1], q[2] ?? 0], r, m, rot }),
    mem: (pts, z, m, extra = {}) => P.push({ k: "mem", pts: pts.map(([x, y]) => [x + o[0], y + o[1]]), z, m, ...extra, ...(extra.veins ? { veins: extra.veins.map((v) => [v[0] + o[0], v[1] + o[1], v[2] + o[0], v[3] + o[1]]) } : {}), ...(extra.hub ? { hub: [extra.hub[0] + o[0], extra.hub[1] + o[1]] } : {}) }),
    chain: (pts, r0, r1, m, z0 = 0, z1 = z0) => { for (let i = 0; i < pts.length - 1; i++) { const k0 = i / (pts.length - 1), k1 = (i + 1) / (pts.length - 1); P.push({ k: "cap", a: [pts[i][0] + o[0], pts[i][1] + o[1], z0 + (z1 - z0) * k0], b: [pts[i + 1][0] + o[0], pts[i + 1][1] + o[1], z0 + (z1 - z0) * k1], r: [r0 + (r1 - r0) * k0, r0 + (r1 - r0) * k1], m }); } } };
}
const smokeOf = (calm, id, area, o) => ({ id, kind: "smoke", area, threshold: .5, edge: .05, dither: .3, light: [0, -1], lit: .5, value: .25, detail: .15, warp: 8, ...o, speed: [still(calm, (o.speed || [1, 0])[0]), still(calm, (o.speed || [1, 0])[1])], warpSpeed: [still(calm, (o.warpSpeed || [-1, 1])[0]), still(calm, (o.warpSpeed || [-1, 1])[1])] });

// ------------------------------------------------------------------ the Stalker: the wood repainted (it is never seen)
function* stalkerUpgrade(seq, calm) {
  return yield* upgrade(seq, {
    wood: function* (sc) {
      const s2 = edit(sc, { replace: {}, after: { farTrees: [smokeOf(calm, "mist", [0, 196, sc.w, 66], { scale: [40, 11], ramp: ["sk2", "sk3", "mi"], threshold: .52, profile: [0, .55, 1], speed: [1, 0] })] } });
      s2.layers = s2.layers.filter((L) => L.kind !== "mist");
      return yield* paintMasses(s2, {
        farTrees: { ramp: ["tr2", "tr3", "tr4", "sk3"], cell: 4, stretch: [.5, 3], key: [-.5, -.3, .6], value: .2, gain: .55, lip: null },
        path: { ramp: ["pa0", "pa1", "pa2", "mi"], cell: 6, stretch: [2, .5], key: [0, -.9, .3], value: .15, gain: .55, lip: null },
        floor: { ramp: ["ink", "tr1", "tr2", "lf1", "lf2"], cell: 6, stretch: [1.8, .6], key: [0, -.9, .3], value: .1, gain: .55, lip: "lf2", lipMin: .6, moss: "lf2", mossK: .5 },
        trunks: { ramp: ["ink", "ink", "tr0", "tr1", "tr2"], cell: 5, stretch: [.45, 3], key: [.6, -.2, .6], value: .05, gain: .5, lip: null },
      });
    },
  });
}

// A painted body as a static sprite layer placed at (x, y) in the scene.
function bodySprite(id, b, x = 0, y = 0) { const g = new Array(b.w * b.h).fill(null); for (let p = 0; p < b.w * b.h; p++) if (b.grid[p] >= 0) g[p] = b.names[b.grid[p]]; return gridSprite(id, g, b.w, b.h, x, y); }

// ------------------------------------------------------------------ the Morphing Blob: the pool, the eyes painted
const BLOB_MATS = f({
  ooze: { ramp: ["gn0", "gn1", "gn2", "gn3", "gn4", "gn5"], tex: "skin", spec: .05, glint: "gn5", rim: "gn5" },
  slime: { ramp: ["gn0", "gn1", "gn2", "gn2", "gn3", "gn4"], tex: "soft", emit: .12, spec: .03, glint: "gn5", rim: "gn5" },
  bubble: { ramp: ["gn2", "gn3", "gn4", "gn5"], emit: .25, spec: .25, glint: "ew1" },
  eye: { ramp: ["gn2", "ew0", "ew0", "ew1", "ew1"], spec: .16, glint: "tx", rim: "gn5" },
  pupil: { ramp: ["pu", "pu", "ink"], spec: .12, glint: "ew1" },
});
function* blobUpgrade(seq, calm) {
  const EYES = [[66, 222, 30, 3.0, .8], [96, 226, 44, 3.4, 1], [124, 222, 26, 3.8, .7]], K = 1.9, eyes = [];
  for (const [ex, ey, hgt, t0, k] of EYES) {
    const H = hgt * K, r = 7 * k * K, R = rig([24, Math.ceil(r + 8 + H)]);
    R.e([0, 0, 0], [10 * k * K, 4 * k * K, 4], "ooze"); R.chain([[0, 0], [2, -H * .5], [0, -H + r * .6]], 9 * k * K * .5, 5 * k * K * .5, "ooze", 2, 4);
    R.e([0, -H, 8], [r, r, r], "eye"); R.e([0, -H + 1, 8 + r * .9], [r * .45, r * .5, r * .3], "pupil");
    const b = paintBody(R.P, { w: 48, h: Math.ceil(2 * r + 20 + H), mats: BLOB_MATS, light: { key: [-.4, -.5, .7], keyK: .8, amb: .08, fill: .1, wrap: .3, gamma: 1.2, rim: [0, 1], rimK: 1, outline: "ink" }, seed: 8011 });
    const sx = 94 + (ex - 94) * K, sy = 226 + (ey - 226) * K + 8;
    const keysE = calm ? [{ t: 0, x: sx, y: sy, scale: 1 }] : [{ t: 0, x: sx, y: sy, scale: .05, alpha: 0 }, { t: t0 - .01, alpha: 0 }, { t: t0, alpha: 1, scale: .1 }, { t: t0 + .5, scale: .4 }, { t: t0 + 1.4, scale: 1 },
      ...Array.from({ length: 6 }, (_, i) => ({ t: +(t0 + 1.4 + (i + 1) * .9).toFixed(2), x: sx + (i % 2 ? 1.5 : -1.5) * K }))];
    eyes.push({ id: `eye${eyes.length}`, kind: "image", sprite: bodyActor((q) => q, { idle: [b] }, [24, Math.ceil(r + 8 + H)]), keys: keysE, area: [0, 40, 180, 220] }); yield;
  }
  return yield* upgrade(seq, {
    pool: function* (sc) {
      const blob = sc.layers.find((L) => L.id === "blob");
      const bubbles = { ...blob, shapes: blob.shapes.filter((q) => q.shape === "circle" && q.stroke === "gn4") };
      // the pool is the slime itself: a translucent green body welling up, bubbles held inside it, a wet rim of light
      const SR = rig([90, 30]); SR.e([4, 6, 0], [104, 24, 14], "slime"); SR.e([4, 2, 6], [70, 12, 12], "slime");
      [[-60, 4, 3], [-38, 10, 2.4], [-20, 2, 3.6], [8, 12, 2], [30, 4, 3], [52, 10, 2.6], [70, 2, 2], [-6, -4, 2.2], [40, -2, 1.8]].forEach(([x, y, r]) => SR.e([x, y, 12 + r], [r, r * .8, r], "bubble"));
      const slime = bodySprite("pool", paintBody(SR.P, { w: 180, h: 64, mats: BLOB_MATS, light: { key: [-.3, -.8, .5], keyK: .6, amb: .1, fill: .1, wrap: .35, gamma: 1.2, rim: [0, -1], rimK: 1.2, outline: "ink" }, seed: 8021 }), 0, 206); yield;
      const s2 = edit(sc, { replace: { blob: [bubbles, ...eyes], pool: slime }, after: { pool: [smokeOf(calm, "vapour", [20, 150, 150, 80], { scale: [26, 14], ramp: ["gn0", "gn1", "gn2", "gn3"], threshold: .48, profile: [0, .7, 1], column: [94, 70, 60], light: [0, 1], lit: .6, speed: [0, -1], warpSpeed: [1, -1] })] } });
      s2.layers = s2.layers.map((L) => L.kind === "glow" && L.only && L.only.includes("blob") ? { ...L, only: ["eye0", "eye1", "eye2"], into: [...new Set([...L.into, "gn5", "ew1"])] } : L);
      return yield* paintMasses(s2, {
        walls: { ramp: ["ink", "rk0", "rk1", "rk2", "rk3", "rim"], cell: 9, stretch: [.6, 1.6], key: [0, .5, .6], value: 0, gain: .6, lip: "rim", lipMin: .5, moss: "gn1", mossK: .55, light: [{ x: 94, y: 236, r: 120, sx: 1, sy: .8, k: .4 }] },
        bank: { ramp: ["ink", "rk0", "rk1", "rk2", "rk3"], cell: 6, stretch: [1.8, .6], key: [0, -.9, .3], value: .05, gain: .55, lip: "rim", lipMin: .5, moss: "gn2", mossK: .5 },

      });
    },
  });
}

// ------------------------------------------------------------------ the Aeromantle: the octopus painted
const OCTO_MATS = f({
  skin: { ramp: ["ink", "oc0", "oc1", "oc2", "oc3", "rim"], tex: "skin", rim: "rim" },
  mantle: { ramp: ["ink", "oc0", "oc1", "oc2", "oc3"], tex: "gore", rim: "rim" },
  spot: { ramp: ["st", "lp", "lp"], emit: .5 },
  ring: { ramp: ["oc1", "si", "si"], spec: .05 },
  eye: { ramp: ["go1", "go2", "go2", "si"], spec: .15, glint: "tx" },
  pupil: { ramp: ["ink", "ink"] },
  gold: { ramp: ["go0", "go0", "go1", "go2", "si"], tex: "plate", spec: .08, glint: "tx", rim: "rim" },
  orb: { ramp: ["go1", "or", "su"], emit: .85, spec: .2, glint: "tx" },
});
// As the game draws it (the Aeromantle's Standard View): a maroon octopus, its ribbed mantle a dome behind the head, a great
// yellow eye under a heavy lid, eight thick arms spotted teal and ringed with pale suckers, and its brass: a banded cone on
// one arm, a horn on the head, a staff in its right arms with a glowing orb.
function octoParts(fly, fill = 1) {
  const R = rig([105, 88]), K = 1.5, p = (x, y) => [x * K, y * K];
  // the mantle, filling as it readies itself (fill), behind the head
  R.e([-4 * K, -30 * K * fill, -6], [19 * K * fill, 22 * K * fill, 15 * K], "mantle");
  for (let i = 0; i < 8; i++) { const side = i < 4 ? -1 : 1, k = i % 4, base = [side * (3 + k * 3), 2];
    const splay = [base, [side * (14 + k * 6), 6], [side * (26 + k * 8), 4 + k], [side * (34 + k * 10), -2 + k * 2]], trail = [base, [side * (4 + k * 2), 14], [side * (2 + k * 3), 26 + k * 2], [side * (6 + k * 4), 36 + k * 3]];
    const pts = (fly ? trail : splay).map(([x, y]) => p(x, y)), z = k % 2 ? -4 : 4; R.chain(pts, (5.4 - k * .5) * K, 1.3 * K, "skin", z, z - 2);
    for (let j = 1; j < 4; j++) { const [x, y] = pts[j]; R.e([x, y - 1.5 * K, z + 6], [1.1 * K, 1.1 * K, 1], j % 2 ? "spot" : "ring"); } }
  // the head and its eye under the heavy lid
  R.e([0, -10 * K, 6], [14 * K, 12 * K, 12 * K], "skin");
  R.e([3 * K, -11 * K, 6 + 11 * K], [6 * K, 4.6 * K, 3], "eye"); R.e([3.6 * K, -10.6 * K, 9 + 11 * K], [3.6 * K, 1.2 * K, 1], "pupil");
  R.c([-4 * K, -15.5 * K, 9 + 11 * K], [10 * K, -15 * K, 8 + 11 * K], [2.4 * K, 1.8 * K], "skin");
  [[-9, -4], [-6, -17], [8, -2]].forEach(([x, y]) => R.e([x * K, y * K, 6 + 10 * K], [1.2 * K, 1.2 * K, 1], "spot"));
  // brass: the horn, the banded cone on a lower arm, the staff and its orb
  R.c([10 * K, -18 * K, 10], [14 * K, -30 * K, 6], [2.6 * K, .5 * K], "gold");
  R.c([2 * K, 4 * K, 14], [6 * K, 24 * K, 12], [4 * K, .8 * K], "gold");
  R.c([16 * K, 0, 16], [34 * K, -18 * K, 10], [1.3 * K, 1.1 * K], "gold"); R.e([35 * K, -19 * K, 14], [4 * K, 4 * K, 4 * K], "orb");
  return R.P;
}
function* octoUpgrade(seq, calm) {
  const frames = { sit: [], fly: [] };
  frames.sit.push(paintBody(octoParts(false, calm ? 1.1 : 1), { w: 220, h: 170, mats: OCTO_MATS, light: { key: [.7, .1, .6], keyK: .85, amb: .12, fill: .12, wrap: .4, gamma: 1.15, rim: [.9, .35], rimK: 1.5, outline: "ink" }, seed: 7811 })); yield;
  if (!calm) { frames.fly.push(paintBody(octoParts(true, 1.12), { w: 220, h: 170, mats: OCTO_MATS, light: { key: [.7, .1, .6], keyK: .85, amb: .12, fill: .12, wrap: .4, gamma: 1.15, rim: [.9, .35], rimK: 1.5, outline: "ink" }, seed: 7811 })); yield; }
  const sprite = bodyActor((q) => q, calm ? { sit: frames.sit } : frames, [105, 88]);
  return yield* upgrade(seq, {
    prairie: function* (sc) {
      sc = { ...sc, palette: { ...sc.palette, go0: "#5a3c10", go1: "#b0802a", go2: "#f0c84a", or: "#ffa83a" } };
      const sit = 380, k = 1 / 1.5, rise = calm ? [{ t: 0, x: 88, y: sit, scale: 1 }] : [{ t: 0, x: 88, y: sit, scale: 1, pose: "sit" }, { t: 3.6, x: 88, y: sit, scale: 1 }, { t: 4.2, pose: "fly" }, { t: 5.2, x: 98, y: 300, scale: 1.25 * k }, { t: 9.4, x: 148, y: 110, scale: .6 * k }];
      const s2 = edit(sc, {
        replace: {
          octo: { id: "octo", kind: "image", sprite, keys: rise, area: [0, 50, sc.w, 380] },
          clouds: smokeOf(calm, "clouds", [0, 30, sc.w, 240], { scale: [60, 24], ramp: ["cl1", "cl2", "cl3"], rim: "su", rimAt: .45, threshold: .48, profile: [0, .4, 1], light: [.4, 1], lit: .7, speed: [2, 0] }),
        },
        after: { far: [smokeOf(calm, "haze", [0, 340, sc.w, 40], { scale: [40, 8], ramp: ["sk3", "sk4", "cl3"], threshold: .55, profile: [0, .5, 1], light: [.3, -1], speed: [2, 0] })] },
      });
      s2.layers = s2.layers.map((L) => L.kind === "glow" && L.only && L.only.includes("clouds") ? { ...L } : L);
      return yield* paintMasses(s2, { far: { ramp: ["gd0", "gd1", "hl", "sk3"], cell: 6, stretch: [2, .5], key: [.4, -.8, .4], value: .2, gain: .55, lip: "sk4", lipMin: .5 } });
    },
  });
}

// ------------------------------------------------------------------ Thunderbelly: the airship-whale painted
const WHALE_MATS = f({
  hide: { ramp: ["wh0", "wh1", "wh2", "wh3"], tex: "skin", rim: "rim" },
  belly: { ramp: ["be0", "be0", "be1", "be1"], tex: "plate", rim: "rim" },
  env: { ramp: ["ev0", "ev1", "ev2", "ev3", "ev4"], tex: "gore", rim: "rim" },
  keel: { ramp: ["kl0", "kl0", "kl1", "fn1"], tex: "metal", spec: .05, glint: "su", rim: "rim" },
  glass: { ramp: ["gl", "gl", "su"], emit: .8 },
  eye: { ramp: ["ew", "ew", "su"], spec: .15, glint: "su" },
  iris: { ramp: ["pu", "ir", "ir"], emit: .3 },
  fan: { ramp: ["fn0", "fn1", "fn1"], spec: .06, glint: "su" },
});
function whaleParts(blade) {
  const R = rig([84, 34]);
  R.mem([[50, -6], [72, -26], [80, -24], [64, -2]], -2, "hide"); R.mem([[50, 4], [72, 22], [80, 20], [64, 2]], -2, "hide");
  R.e([0, 0, 0], [60, 16, 16], "hide"); R.e([0, 8, 7], [50, 7, 8], "belly");
  R.e([2, -12, 6], [56, 12, 13], "env");
  R.e([0, 17, 10], [15, 5, 5], "keel"); [-7, -1, 5].forEach((x) => R.e([x, 17, 15], [1.4, 1.2, 1], "glass"));
  R.e([-46, -2, 14], [4.4, 3.2, 3], "eye"); R.e([-46.5, -2, 16.5], [2.4, 2.4, 1], "iris"); R.c([-50, -5, 16], [-41, -6, 16], [1.4, 1.2], "hide");
  R.c([10, 10, 8], [22, 22, 8], [3, 2], "hide"); R.e([24, 23, 10], [5, 5, 2], "fan");
  R.e([70, 0, 4], [6, 6, 2], "fan"); R.c([70, -5 * blade, 6], [70, 5 * blade, 6], [1.2, 1.2], "keel"); R.c([24 - 4 * blade, 23, 12], [24 + 4 * blade, 23, 12], [1, 1], "keel");
  return R.P;
}
function* whaleUpgrade(seq, calm) {
  const frames = { idle: [] };
  for (const b of calm ? [1] : [1, .3]) { frames.idle.push(paintBody(whaleParts(b), { w: 170, h: 66, mats: WHALE_MATS, light: { key: [.4, .2, .8], keyK: .75, amb: .1, fill: .14, wrap: .35, gamma: 1.2, rim: [.5, .8], rimK: 1.3, outline: "ink" }, seed: 7711 })); yield; }
  const sprite = bodyActor((q) => q, frames, [84, 34], { idleFps: 6 });
  return yield* upgrade(seq, {
    sky: function* (sc) {
      const drift = calm ? [{ t: 0, x: 96, y: 150, scale: .95 }] : [{ t: 0, x: 210, y: 160, scale: .78 }, { t: 9, x: 40, y: 140, scale: 1 }];
      const cl = (id, area, scale, ramp, thr, speed, seed, profile) => smokeOf(calm, id, area, { scale, ramp, rim: "cl4", rimAt: .45, threshold: thr, profile, light: [.2, -1], lit: .7, speed: [speed, 0], seed });
      return edit(sc, { replace: {
        whale: { id: "whale", kind: "image", sprite, keys: drift, area: [0, 80, sc.w, 130] },
        high: cl("high", [0, 24, sc.w, 80], [70, 14], ["cl0", "cl1", "cl2"], .52, 2, 91, [0, .5, 1]),
        back: cl("back", [0, 186, sc.w, 96], [46, 24], ["cl0", "cl1", "cl2", "cl3"], .46, 3, 92, [0, .35, 1]),
        front: cl("front", [0, 156, sc.w, 56], [36, 12], ["cl1", "cl2", "cl3"], .58, 5, 93, [0, .5, 1]),
        sea: cl("sea", [0, 258, sc.w, 62], [34, 12], ["cl0", "cl1", "cl2", "cl3"], .3, 2, 94, [0, .25, 1.4]),
      } });
    },
  });
}

// ------------------------------------------------------------------ the Triceratops, painted (four scenes)
// As the game draws it (triceratops-render.ts TRI_ART): a yellow hide striped darker over the back, a pale belly, an
// orange shield frill spotted darker and edged with pale knobs, long curved ivory brow horns and a short nose horn, a dark
// hooked beak, a round bright eye. `k` its form: 0 the hatchling (big head, small frill, nub horns), 1 young, 2 grown.
const TRI_MATS = f({
  hide: { ramp: ["ink", "tr0", "tr0", "tr1", "tr2", "tr3", "be"], tex: "hide", texK: 1.15, rim: "su" },
  far: { ramp: ["ink", "tr0", "tr0", "tr1", "tr2", "tr3"], tex: "hide", texK: 1, rim: "su", emit: -.06 },
  belly: { ramp: ["ink", "tr0", "tr0", "tr1", "tr2", "be"], tex: "wrinkle", texK: 1.6, rim: "su" },
  frill: { ramp: ["tr0", "fr", "fr", "fr1", "fr1"], tex: "skin", rim: "su" },
  spot: { ramp: ["tr0", "tr1", "fr"], tex: "none" },
  horn: { ramp: ["hn0", "hn0", "hn", "hn"], spec: .05, glint: "su", rim: "su" },
  beak: { ramp: ["ink", "bk", "bk", "lg1"], spec: .04, glint: "hn" },
  eye: { ramp: ["ew", "ew", "su"], spec: .1, glint: "su" },
  pupil: { ramp: ["ey", "ey", "ink"] },
});
function triParts(k, { head = 0, phase = 0, walk = 0, jaw = 0 } = {}) {
  const hs = [1.45, 1.1, 1][k], horn = [.12, .6, 1][k], frill = [.55, .8, 1][k], leg = [.75, .9, 1][k], L = 16 * leg, top = -14 - (16 - L);
  const R = rig([0, 0]);
  const legAt = (x, y, len, r0, m, z, ph) => { const sw = Math.sin(phase * Math.PI * 2 + ph) * 5 * walk, lift = Math.max(0, Math.cos(phase * Math.PI * 2 + ph)) * 2.5 * walk;
    R.e([x, y + 2, z], [r0 * 1.5, r0 * 1.7, r0], m); R.c([x, y + 4, z], [x + sw * .5 + 1, y + len * .55 - lift * .5, z + 1], [r0 * 1.15, r0 * .95], m); R.c([x + sw * .5 + 1, y + len * .55 - lift * .5, z + 1], [x + sw, -lift - 1, z + 1], [r0 * .95, r0 * .9], m); R.e([x + sw + 1.5, -lift - 1.2, z + 2], [r0 * 1.1, 2.2, r0 * .8], m);
    R.e([x + sw * .5 + 1, y + len * .55 - lift * .5, z + 2], [r0 * 1.05, r0 * .9, r0 * .9], m); R.e([x + sw + 1, -lift - 1.4, z + 1], [r0 * 1.25, r0 * .6, r0], m);
    [-1, 0, 1].forEach((t) => R.e([x + sw + 2 + t * r0 * .6, -lift - .6, z + 3], [1.1, 1, 1], "horn")); };
  // far legs, tail, body
  legAt(12, top - 2, L + 2, 4.5, "far", -10, Math.PI); legAt(-20, top - 4, L + 4, 6, "far", -10, 0);
  R.chain([[-34, top - 12], [-46, top - 10], [-60, top - 4]], 8, 1.5, "hide", -2, -4);
  R.e([-22, top - 15, -2], [16, 17, 14], "hide"); R.e([-6, top - 16, 0], [27, 17, 15], "hide"); R.e([12, top - 14, 2], [13, 15, 13], "hide");
  R.e([-14, top - 12, 4], [22, 14, 14], "hide"); R.c([14, top - 16, 4], [24, top - 16, 6], [11, 9], "hide");
  R.e([-4, top - 3, 10], [22, 7, 6], "belly");
  legAt(16, top - 4, L + 4, 5.5, "hide", 10, 0); legAt(-24, top - 6, L + 6, 7, "hide", 10, Math.PI);
  // the head turned by `head` about the neck (20, top - 14): negative lifts it
  const cx = 20, cy = top - 14, a = head, H = (x, y) => { const dx = (x - cx) * hs, dy = (y - cy) * hs; return [cx + dx * Math.cos(a) - dy * Math.sin(a), cy + dx * Math.sin(a) + dy * Math.cos(a)]; };
  const hc = (p, q, r, m, z0, z1 = z0) => { const A = H(...p), B = H(...q); R.c([A[0], A[1], z0], [B[0], B[1], z1], r.map((v) => v * hs), m); };
  const he = (p, r, m, z, rot = 0) => { const A = H(...p); R.e([A[0], A[1], z], r.map((v) => v * hs), m, rot + a); };
  // the frill: a fan behind the skull, spotted, edged with knobs
  const fc = H(22, cy - 12), fr = 17 * frill * hs, fan = [];
  for (let i = 0; i <= 12; i++) { const t = -2.7 + i / 12 * 3.1 + a; fan.push([fc[0] + Math.cos(t) * fr, fc[1] + Math.sin(t) * fr]); }
  fan.push(H(30, cy + 2), H(16, cy + 4));
  R.P.push({ k: "mem", pts: fan, z: 2, m: "frill", tilt: [-.2, -.2] });
  [[-4, -14, 3.4], [4, -10, 2.6], [-8, -6, 2]].forEach(([dx, dy, r]) => R.e([fc[0] + dx * frill * hs, fc[1] + (dy + 8) * frill * hs, 4], [r * frill * hs, r * .8 * frill * hs, 1], "spot"));
  for (let i = 0; i <= 8; i++) { const t = -2.6 + i / 8 * 2.9 + a; R.e([fc[0] + Math.cos(t) * (fr + 1), fc[1] + Math.sin(t) * (fr + 1), 3], [1.8 * hs, 1.8 * hs, 1.5], "horn"); }
  // skull, snout, beak, the jaw
  he([28, cy - 2], [10, 8.5, 9], "hide", 10); hc([32, cy], [46, cy + 5], [6, 4.2], "hide", 12, 11); hc([45, cy + 5], [50, cy + 9], [3.6, 1.6], "beak", 12);
  hc([30, cy + 6], [44, cy + 10 + jaw * 4], [3.6, 2.4], "hide", 9); hc([43, cy + 10 + jaw * 4], [47, cy + 11 + jaw * 4], [2.2, 1.2], "beak", 9);
  // horns: the nose horn and the long curved brow horns
  hc([40, cy + 1], [42, cy - 5 - 4 * horn], [2.4, .5], "horn", 14);
  const tipA = [28 + 10 * horn, cy - 10 - 12 * horn], tipB = [34 + 20 * horn, cy - 12 - 14 * horn];
  hc([27, cy - 7], tipA, [2.8, 2], "horn", 13); hc(tipA, tipB, [2, .4], "horn", 13);
  hc([24, cy - 6], [26 + 8 * horn, cy - 9 - 10 * horn], [2.4, 1.6], "horn", 4); hc([26 + 8 * horn, cy - 9 - 10 * horn], [30 + 16 * horn, cy - 11 - 12 * horn], [1.6, .4], "horn", 4);
  he([33, cy - 3], [2.6, 2.6, 2], "eye", 17); he([33.6, cy - 3], [1.3, 1.5, 1], "pupil", 19);
  return R.P;
}
const TRI_LIGHT = (key, rim) => ({ key, keyK: .85, amb: .1, fill: .12, wrap: .35, gamma: 1.2, rim, rimK: 1.2, outline: "ink" });
// Paint a form's poses at `S` times its laid-out size: walk (four frames), stand, and the head poses asked for.
function* triFrames(k, S, light, extra = {}) {
  const pose = (o) => paintBody(scaleParts(triParts(k, o), S).map((q) => q), { w: Math.ceil(130 * S), h: Math.ceil(76 * S), mats: TRI_MATS, light, seed: 8410 + k });
  const shift = (P) => P; void shift;
  const frames = { walk: [], stand: [] };
  for (const ph of [0, .25, .5, .75]) { frames.walk.push(pose({ phase: ph, walk: 1, head: extra.walkHead || 0 })); yield; }
  frames.stand.push(pose({})); yield;
  for (const [name, o] of Object.entries(extra.poses || {})) { frames[name] = [pose(o)]; yield; }
  return frames;
}
// A body painted with its origin (feet) at `o` in a frame: scaleParts scales about (0, 0), so shift the parts after.
function shiftParts(P, dx, dy) { return P.map((q) => ({ ...q, ...(q.a ? { a: [q.a[0] + dx, q.a[1] + dy, q.a[2]], b: [q.b[0] + dx, q.b[1] + dy, q.b[2]] } : {}), ...(q.c ? { c: [q.c[0] + dx, q.c[1] + dy, q.c[2]] } : {}), ...(q.pts ? { pts: q.pts.map(([x, y]) => [x + dx, y + dy]), veins: (q.veins || []).map((v) => [v[0] + dx, v[1] + dy, v[2] + dx, v[3] + dy]), hub: q.hub && [q.hub[0] + dx, q.hub[1] + dy] } : {}) })); }
function* triSprite(k, S, light, extra = {}, frameSize = null) {
  const [fw, fh] = frameSize || [Math.ceil(124 * S), Math.ceil(70 * S)], ox = Math.round(66 * S), oy = Math.round(62 * S);
  const pose = (o) => paintBody(shiftParts(scaleParts(triParts(k, o), S), ox + (extra.dx || 0), oy + (extra.dy || 0)), { w: fw, h: fh, mats: TRI_MATS, light: { line: 6, ...light }, seed: 8410 + k });
  const frames = { walk: [], stand: [] };
  for (const ph of extra.still ? [] : [0, .25, .5, .75]) { frames.walk.push(pose({ phase: ph, walk: 1, head: extra.walkHead || 0 })); yield; }
  frames.stand.push(pose({ head: extra.standHead || 0 })); yield;
  for (const [name, o] of Object.entries(extra.poses || {})) { frames[name] = [pose(o)]; yield; }
  if (!frames.walk.length) delete frames.walk;
  return bodyActor((q) => q, frames, [ox + (extra.dx || 0), oy + (extra.dy || 0)], { idleFps: extra.fps || 8 });
}
function* triUpgrade0(seq, calm) {
  // dawn in mist: the hatchling backlit by the low sun on the left, dark ferns in front, mist in three drifting layers
  const S = 1.5, spr = yield* triSprite(0, S, backlight([-.95, -.2], [-.5, -.3, .5], { keyK: .5 }), { poses: calm ? {} : { sniff: { head: .35 }, sneeze: { head: -.35, jaw: 1 } }, still: calm });
  return yield* upgrade(seq, { sc: function* (sc) {
    const K = calm ? [{ t: 0, x: 84, y: 262, pose: "stand" }] : [{ t: 0, x: -50, y: 266, pose: "walk" }, { t: 2.6, x: 80, y: 262, pose: "stand" }, { t: 3.1, pose: "sniff" }, { t: 3.75, pose: "sneeze" }, { t: 3.95, pose: "stand" }];
    const ferns = blank(sc.w, sc.h); [[4, 330, 64, 1], [40, 336, 44, 5], [150, 334, 60, 9], [182, 326, 50, 13], [110, 340, 36, 17]].forEach(([x, y, sz, sd]) => paintFern(ferns, sc.w, sc.h, x, y, sz, ["ink", "ink", "gr0", "gr1"], sd)); yield;
    const s2 = edit(sc, {
      replace: { tri: { id: "tri", kind: "image", sprite: spr, keys: K, area: [0, 150, sc.w, 130] }, flowers: null },
      after: {
        hills: [smokeOf(calm, "mistFar", [0, 186, sc.w, 50], { scale: [50, 10], ramp: ["dw2", "dw3", "dw4"], threshold: .46, profile: [0, .5, 1], light: [-.8, -1], lit: .6, speed: [1, 0] })],
        meadow: [smokeOf(calm, "mistMid", [0, 222, sc.w, 50], { scale: [40, 10], ramp: ["dw2", "dw3", "mi"], threshold: .55, profile: [0, .5, 1], light: [-.8, -1], lit: .6, speed: [2, 0], seed: 7 })],
        grass: [smokeOf(calm, "mistNear", [0, 262, sc.w, 40], { scale: [30, 8], ramp: ["dw3", "mi", "dw4"], threshold: .6, profile: [0, .5, 1], light: [-.8, -1], lit: .6, speed: [3, 0], seed: 9 }), gridSprite("ferns", ferns, sc.w, sc.h)],
      },
    });
    s2.layers = s2.layers.filter((L) => L.kind !== "mist");
    s2.layers = s2.layers.map((L) => L.kind === "glow" && L.only && L.only.includes("tri") ? { ...L, amounts: [.3, .55], rim: 2 } : L.kind === "grass" ? { ...L, ramp: ["ink", "gr0", "gr1", "dw3"], near: ["ink", "ink", "gr0"] } : L);
    return yield* paintMasses(s2, {
      hills: { ramp: ["dw0", "dw1", "dw2"], cell: 7, stretch: [2, .6], key: [-.8, -.5, .4], value: .3, gain: .4, lip: "dw4", lipMin: .55 },
      meadow: { ramp: ["ink", "ink", "gr0", "gr1"], cell: 6, stretch: [2.2, .5], key: [-.8, -.6, .3], value: .05, gain: .5, lip: "dw3", lipMin: .65, moss: "gr2", mossK: .6 },
    });
  } });
}
function* triUpgrade1(seq, calm) {
  // a dusk river: the sun low behind him, the young one rim-lit, a streak of reflected light, the far bank a silhouette
  const S = 1.5, spr = yield* triSprite(1, S, backlight([.95, -.25], [.5, -.4, .5], { keyK: .5 }), { walkHead: .3, poses: calm ? {} : { up: { head: -.2 }, left: { head: .15 }, right: { head: -.3 } }, still: calm, fps: 12 });
  return yield* upgrade(seq, { sc: function* (sc) {
    const K = calm ? [{ t: 0, x: 66, y: 266, pose: "stand" }] : [{ t: 0, x: -50, y: 266, pose: "walk" }, { t: 1.6, x: 52, y: 266 }, { t: 2.2, x: 72, y: 266, pose: "walk" }, { t: 2.4, pose: "up" }, { t: 2.6, x: 66, y: 266 }, { t: 3.5, pose: "left" }, { t: 3.7, pose: "right" }, { t: 3.9, pose: "left" }, { t: 4.2, pose: "stand" }];
    const reeds = blank(sc.w, sc.h); [[2, 330, 56, 21], [170, 334, 60, 25], [30, 340, 40, 29]].forEach(([x, y, sz, sd]) => paintFern(reeds, sc.w, sc.h, x, y, sz, ["ink", "ink", "ss0"], sd)); yield;
    const s2 = edit(sc, {
      replace: {
        sky: { id: "sky", kind: "sky", stops: [[0, "ss0"], [60, "ss1"], [120, "ss2"], [160, "ss3"], [178, "ss4"]] },
        river: { id: "river", kind: "sea", area: [0, 198, sc.w, 122], ramp: ["ink", "ss0", "ss1", "ss2"], cycles: calm ? 0 : 2, streak: [18, 6], value: [.45, .3], chop: .6, glint: { x: 150, w0: 4, w1: 36, ramp: ["ss3", "ss4", "su"] } },
        tri: { id: "tri", kind: "image", sprite: spr, keys: K, area: [0, 150, sc.w, 140] },
      },
      after: { far: [smokeOf(calm, "haze", [0, 150, sc.w, 50], { scale: [50, 10], ramp: ["ss1", "ss2", "ss3"], threshold: .5, profile: [0, .5, 1], light: [.8, -1], lit: .6, speed: [1, 0] })],
        river: [smokeOf(calm, "mist", [0, 190, sc.w, 30], { scale: [40, 8], ramp: ["ss1", "ss2", "ss3"], threshold: .58, profile: [0, .5, 1], light: [.8, -1], lit: .6, speed: [2, 0], seed: 5 })] },
      top: [gridSprite("reeds", reeds, sc.w, sc.h)],
    });
    s2.layers = s2.layers.map((L) => L.kind === "glow" && L.only && L.only.includes("sky") ? { ...L, x: 150, y: 172, tint: "ss4", into: ["ss1", "ss2", "ss3", "ss4", "su"] } : L);
    s2.layers = s2.layers.map((L) => L.kind === "glow" && L.only && L.only.includes("tri") ? { ...L, x: 150, y: 172, tint: "ss4", amounts: [.35, .6], rim: 2 } : L);
    return yield* paintMasses(s2, {
      far: { ramp: ["ink", "ss0", "ss1"], cell: 5, key: [.8, -.4, .4], value: .1, gain: .45, lip: "ss3", lipMin: .55 },
      bank: { ramp: ["ink", "ink", "ss0"], cell: 5, stretch: [2, .6], key: [.8, -.4, .4], value: .1, gain: .4, lip: "ss3", lipMin: .6 },
    });
  } });
}
function* triUpgrade2(seq, calm) {
  // the ridge at sunset in a gathering storm: the grown one in silhouette against the sun, a hot rim, storm cloud boiling over
  const S = 1.4, spr = yield* triSprite(2, S, backlight([.9, -.4], [.5, -.3, .4]), { standHead: -.1, poses: calm ? { bellow: { head: -.3, jaw: 1 } } : { bellow: { head: -.42, jaw: 1 }, lift: { head: -.2 } }, still: calm });
  return yield* upgrade(seq, { sc: function* (sc) {
    const K = calm ? [{ t: 0, x: 100, y: 214, pose: "bellow" }] : [{ t: 0, x: 40, y: 248, pose: "walk" }, { t: 3.2, x: 100, y: 214, pose: "stand" }, { t: 3.6, pose: "lift" }, { t: 3.9, pose: "bellow" }, { t: 5.6, pose: "lift" }];
    const s2 = edit(sc, {
      replace: { tri: { id: "tri", kind: "image", sprite: spr, keys: K, area: [0, 110, sc.w, 150] } },
      after: { sky: [smokeOf(calm, "storm", [0, 0, sc.w, 150], { scale: [60, 22], ramp: ["ss0", "ss1", "ss2"], rim: "ss3", rimAt: .45, threshold: .45, profile: [0, .4, 1.2], light: [.3, 1], lit: .7, speed: [1, 0] })],
        far: [smokeOf(calm, "haze", [0, 196, sc.w, 50], { scale: [40, 9], ramp: ["ss1", "ss2", "ss3"], threshold: .5, profile: [0, .5, 1], light: [.5, -1], speed: [2, 0] })] },
    });
    s2.layers = s2.layers.filter((L) => L.kind !== "haze");
    return yield* paintMasses(s2, {
      far: { ramp: ["ss0", "ss1", "ss2"], cell: 6, stretch: [1.8, .6], key: [.6, -.5, .5], value: .2, gain: .45, lip: "ss3", lipMin: .5 },
      hill: { ramp: ["ink", "ink", "rk0", "rk1"], cell: 7, stretch: [1.6, .7], key: [.7, -.5, .4], value: .02, gain: .5, lip: "ss3", lipMin: .35, crack: .12 },
    });
  } });
}
function* triCamUpgrade(seq, calm) {
  const far = yield* triSprite(2, 1.15, TRI_LIGHT([.2, -.7, .6], [.5, -.8]), { still: calm });
  const near = yield* triSprite(2, 3, TRI_LIGHT([.3, -.4, .8], [.8, -.5]), { still: true, standHead: .1, poses: calm ? {} : { sniff: { head: .22 }, look: { head: -.05 } }, dx: -178, dy: 14 }, [220, 220]);
  return yield* upgrade(seq, { fern: function* (sc) {
    const walker = (id, x0, x1, t0, t1, sc2, y) => ({ id, kind: "image", sprite: far, keys: calm ? [{ t: 0, x: (x0 + x1) / 2, y, scale: sc2 / 1.15, pose: "stand" }] : [{ t: 0, x: x0, y, scale: sc2 / 1.15, pose: "walk" }, { t: t0, x: x0 }, { t: t1, x: x1 }], area: [0, 120, sc.w, 140] });
    const nk = calm ? [{ t: 0, x: -50, y: 340, scale: 3.6 / 3, pose: "stand" }] : [{ t: 0, x: -300, y: 320, scale: 1, pose: "stand" }, { t: 3.4, x: -300, y: 320 }, { t: 4.6, x: -70, y: 336, scale: 1.2 }, { t: 4.9, pose: "sniff" }, { t: 5.2, pose: "look" }, { t: 5.5, pose: "sniff" }, { t: 5.6, x: -50, y: 342, scale: 1.3 }, { t: 6, pose: "stand" }, { t: 7.4, x: 300, y: 320, scale: 3.2 / 3 }];
    const s2 = edit(sc, { palette: { su: "#e8ffd0", lg1: "#6a4a2a" }, replace: { far1: walker("far1", -60, 240, .3, 6.5, 1.0, 236), far2: walker("far2", -100, 220, 1.2, 7.8, 1.15, 244), near: { id: "near", kind: "image", sprite: near, keys: nk, area: [0, 0, sc.w, sc.h] } } });
    return yield* paintMasses(s2, {
      far: { ramp: ["g0", "g1", "g2"], cell: 6, key: [0, -.8, .5], value: .2, gain: .5, lip: null },
      ground: { ramp: ["g0", "g1", "g2", "g3"], cell: 6, stretch: [2, .5], key: [0, -.8, .4], value: .2, gain: .5, lip: null },
    });
  } });
}

// ------------------------------------------------------------------ Lumenlynx, painted
// As the game draws it (lumen-lynx-render.ts): a long white cat-lizard, low in the shoulder, a big wedge head with a
// toothed grin, a crest of violet fur-spikes swept back from the skull down the neck, a violet stripe along the back and
// violet freckles, thin legs, a long tail curling up to a violet fan of quills. Lit cold by the stars, rimmed violet.
const LYNX_MATS = f({
  fur: { ramp: ["ink", "rg2", "rg3", "rim", "wh0", "wh1", "wh2", "wh3"], tex: "fur", texK: 1.3, rim: "vi4" },
  far: { ramp: ["ink", "rg3", "rg3", "rim", "wh0", "wh1"], tex: "fur", texK: .7, rim: "vi3" },
  crest: { ramp: ["vi0", "vi1", "vi2", "vi3", "vi4"], spec: .04, glint: "wh3", rim: "vi4" },
  tooth: { ramp: ["wh1", "wh2", "wh3"], spec: .1, glint: "wh3" },
  eye: { ramp: ["vi2", "ey", "vi4"], emit: .95, spec: .2, glint: "wh3" },
  mouth: { ramp: ["ink", "ink", "vi0"] },
});
function lynxParts() {
  // a great feral cat-lizard on a ridge, low and coiled: deep chest, heavy shoulders, a long powerful back, the head carried low
  // and forward with the jaw half open on its teeth, the violet crest flared, the tail high in a curl to its quill fan
  const K = 2.1, R = rig([92, 120]), P = (x, y) => [x * K, y * K], c = (a, b, r, m, z0 = 0, z1 = z0) => R.c([...P(...a), z0], [...P(...b), z1], r.map((v) => v * K), m), e = (q, r, m, z = 0, rot = 0) => R.e([...P(...q), z], r.map((v) => v * K), m, rot);
  const leg = (x, m, z, fwd, sh) => { e([x, -14, z], [5, 6, 4], m); c([x, -11], [x + fwd * 4, -6], [3.4, 2.4], m, z); c([x + fwd * 4, -6], [x - fwd * .5, -1.4], [2.4, 1.8], m, z); e([x - fwd * 1.5, -.8, z + 1], [3, 1, 1.8], m, z + 1);
    [-1, 0, 1].forEach((t) => c([x - fwd * 1.5 + t * 1.2 - 2, -.6, z + 3], [x - fwd * 1.5 + t * 1.2 - 3.4, .2, z + 3], [.5, .2], "tooth")); void sh; };
  leg(18, "far", -7, 1); leg(-14, "far", -7, -1);
  R.chain([P(22, -16), P(32, -20), P(38, -29), P(38, -40), P(33, -48)], 3.2 * K, 1.4 * K, "fur", -3, -4);
  [[-.9, 10], [-.5, 12], [-.1, 12], [.3, 11], [.7, 9], [-1.3, 8]].forEach(([a, l]) => c([33, -48], [33 + Math.sin(a) * l, -48 - Math.cos(a) * l], [1.6, .3], "crest", -2, -3));
  e([4, -16, 0], [22, 8, 8], "fur"); e([16, -17, -1], [10, 8, 7], "fur"); e([-12, -18, 2], [12, 10, 9], "fur");
  c([-18, -24], [18, -22], [1.8, 1.2], "crest", 7, 6);
  [[-6, -13], [2, -12], [10, -14], [-2, -17], [6, -18]].forEach(([x, y]) => e([x, y, 8], [.7, .7, .5], "crest"));
  leg(14, "fur", 7, 1); leg(-10, "fur", 7, -1);
  // the neck, low and thick; the head big and wedge-shaped, carried forward; the jaw half open on its teeth
  c([-16, -18], [-28, -20], [7.5, 6], "fur", 4, 6);
  e([-34, -21, 7], [10, 6, 7], "fur", .1); c([-36, -21], [-48, -18], [4.2, 2.8], "fur", 8);
  c([-30, -15], [-46, -12], [3, 2], "fur", 6); e([-38, -15.5, 7], [8, 1.8, 2], "mouth", .1);
  [-32, -36, -40, -44].forEach((x) => c([x, -17.2], [x - .4, -14.8], [.8, .2], "tooth", 10));
  [-34, -38, -42].forEach((x) => c([x, -13.2], [x + .3, -15.4], [.7, .2], "tooth", 9));
  // the crest: long violet spikes flared back from the brow and down the neck
  [[-34, -27, -1.2, 9], [-30, -28, -.9, 10], [-26, -27, -.6, 10], [-22, -25, -.4, 9], [-18, -23, -.2, 8], [-14, -22, 0, 7], [-10, -22, .2, 6]].forEach(([x, y, a, l], i) => c([x, y], [x + 5 + Math.sin(a) * l * .5, y - l * .7 - Math.cos(a) * 2], [2, .3], "crest", 5 + i * .3, 3));
  e([-37, -23, 13], [2.2, 1, 1], "eye", -.2);
  return R.P;
}
function* lynxUpgrade(seq, calm) {
  const b = paintBody(lynxParts(), { w: 200, h: 200, mats: LYNX_MATS, light: backlight([.5, -.85], [-.5, -.5, .5], { keyK: .72, amb: .02, fill: .03, gamma: 1.5, rough: .4, line: 4 }), seed: 7511 });
  yield;
  const sprite = bodyActor((q) => q, { idle: [b] }, [92, 120]);
  return yield* upgrade(seq, { ridge: function* (sc) {
    const K = calm ? [{ t: 0, x: 94, y: 219, scale: .78 }] : [{ t: 0, x: 94, y: 300, scale: .78, alpha: 0 }, { t: 4.29, alpha: 0 }, { t: 4.3, y: 300, alpha: 1 }, { t: 5.4, y: 238 }, { t: 6.2, y: 219 }];
    const s2 = edit(sc, { replace: { lynx: { id: "lynx", kind: "image", sprite, keys: K, area: [0, 60, 180, 180] } }, after: { meteors: [smokeOf(calm, "haze", [0, 150, sc.w, 110], { scale: [50, 16], ramp: ["sk2", "sk3", "sk4", "rim"], threshold: .55, profile: [0, .5, 1], light: [.5, -1], lit: .5, speed: [1, 0] }), smokeOf(calm, "hazeHigh", [0, 20, sc.w, 90], { scale: [70, 20], ramp: ["sk1", "sk2", "sk3"], threshold: .58, profile: [0, .5, 1], light: [.5, 1], lit: .5, speed: [-1, 0], seed: 5 })] },
      top: [smokeOf(calm, "mistNear", [0, 250, sc.w, 70], { scale: [40, 12], ramp: ["rg2", "rg3", "rim"], threshold: .55, profile: [0, .45, 1], light: [-.4, -1], lit: .5, speed: [2, 0], seed: 9 })] });
    return yield* paintMasses(s2, { ridge: { ramp: ["ink", "rg0", "rg1", "rg2", "rg3", "rim"], cell: 7, stretch: [.9, 1.2], slope: .2, key: [-.3, -.8, .4], value: .02, gain: .6, lip: "rim", lipMin: .4, crack: .14 } });
  } });
}

// ------------------------------------------------------------------ the forged mounts, painted
// The Hodback as the Standard View draws it (forge-mounts-render.ts): a squat grey-brown mason-beast on four short thick
// legs, a paler belly, a steel trowel for a snout, a lamp-bead eye; on its back the hod, a riveted brown turret box on a
// strap with a plated hatch ring and the mortar's barrel. Lit by the low sun behind and to the right.
const HOD_MATS = f({
  hide: { ramp: ["ink", "hd0", "hd0", "hd1", "hd2", "hd3"], tex: "hide", texK: 1.4, rim: "sk5" },
  far: { ramp: ["ink", "hd0", "hd0", "hd1", "hd2"], tex: "hide", texK: 1.2, rim: "sk4" },
  belly: { ramp: ["ink", "hd0", "hd1", "hd2", "hd3"], tex: "plate", rim: "sk5" },
  box: { ramp: ["hbr", "hbr", "hb", "hd3", "rv"], tex: "plate", rim: "sk5" },
  steel: { ramp: ["br", "pl0", "pl1", "tw", "te"], tex: "metal", spec: .05, glint: "su", rim: "sk5" },
  rivet: { ramp: ["hbr", "rv", "te"], spec: .2, glint: "su" },
  eye: { ramp: ["ey", "ey", "su"], emit: .9 },
});
function hodParts({ phase = 0, walk = 0, air = 0, turret = -.4 } = {}) {
  const K = 1.55, R = rig([90, 70]), P = (x, y) => [x * K, y * K], c = (a, b, r, m, z0 = 0, z1 = z0) => R.c([...P(...a), z0], [...P(...b), z1], r.map((v) => v * K), m), e = (q, r, m, z = 0, rot = 0) => R.e([...P(...q), z], r.map((v) => v * K), m, rot);
  const leg = (x, m, z, ph) => { const sw = Math.sin(phase * Math.PI * 2 + ph) * 3 * walk + air * (x > 0 ? 3 : -3), lift = air * 4 + Math.max(0, Math.cos(phase * Math.PI * 2 + ph)) * 1.5 * walk;
    e([x, -9, z], [5.5, 5, 4], m); c([x, -8], [x + sw, -1 - lift], [4.4, 4], m, z); e([x + sw, -1 - lift, z + 1], [5.6, 2, 3], m); };
  leg(-12, "far", -6, Math.PI); leg(10, "far", -6, 0);
  e([0, -13, 0], [24, 11, 12], "hide"); e([0, -6, 8], [18, 4.5, 5], "belly"); c([-24, -12], [-31, -9], [3.6, 2], "hide", -2);
  e([22, -12, 6], [7.5, 6.5, 6], "hide"); c([28, -10], [44, -5], [1.6, 1], "steel", 10); R.P.push({ k: "mem", pts: [P(28, -10), P(44, -6.5), P(46, -3.5), P(28, -5)].map(([x, y]) => [x + 90, y + 70]), z: 11, m: "steel", tilt: [0, -.5] });
  e([24, -14, 12], [1.7, 1.7, 1], "eye");
  // the hod: the box on its strap, rivets, the hatch ring and the barrel
  c([0, -22], [0, -4], [2, 2], "box", 9);
  e([0, -28, 2], [14.5, 6.5, 10], "box"); [-9, -3, 3, 9].forEach((x) => e([x, -30, 11], [1, 1, 1], "rivet"));
  e([0, -35, 4], [10, 2.6, 8], "steel"); e([0, -37.5, 5], [7, 1.6, 6], "steel");
  const bx = Math.cos(turret), by = Math.sin(turret); c([4, -36], [4 + bx * 22, -36 + by * 22], [2.6, 2.4], "steel", 8);
  leg(-8, "hide", 8, 0); leg(14, "hide", 8, Math.PI);
  return R.P;
}
function* hodUpgrade(seq, calm) {
  const light = backlight([.9, -.4], [.5, -.55, .55], { keyK: .8, amb: .1, fill: .1, rimK: 2.2, rough: .15 });
  const pose = (o) => paintBody(hodSculpt(o), { w: 180, h: 126, mats: HOD4_MATS, light, seed: 8111 }), frames = { stand: [pose({})] }; yield;
  if (!calm) { frames.walk = []; for (const ph of [0, .25, .5, .75]) { frames.walk.push(pose({ phase: ph, walk: 1 })); yield; } frames.air = [pose({ air: 1, turret: -.8 })]; yield; }
  const sprite = bodyActor((q) => q, frames, [90, 96], { idleFps: 9 });
  return yield* upgrade(seq, { dusk: function* (sc) {
    const gy = 360, K = calm ? [{ t: 0, x: 44, y: gy, pose: "stand" }] : [{ t: 0, x: -40, y: gy, pose: "walk" }, { t: .6, x: -4, y: gy, pose: "air" }, { t: 1.4, x: 26, y: gy - 120 }, { t: 2.2, x: 50, y: gy - 60 }, { t: 2.7, x: 58, y: gy, pose: "stand" }, { t: 5.5, x: 58, y: gy, pose: "walk" }, { t: 6.1, x: 40, y: gy, pose: "stand" }];
    const s2 = edit(sc, { replace: {
      hod: { id: "hod", kind: "image", sprite, keys: K, area: [0, 60, sc.w, 310] },
      clouds: smokeOf(calm, "clouds", [0, 150, sc.w, 140], { scale: [60, 12], ramp: ["cl0", "cl1", "cl2"], rim: "cl3", rimAt: .45, threshold: .52, profile: [0, .5, 1], light: [.2, 1], lit: .7, speed: [1, 0] }),
    }, after: { far: [smokeOf(calm, "haze", [0, 312, sc.w, 40], { scale: [40, 8], ramp: ["cl1", "cl2", "sk3"], threshold: .55, profile: [0, .5, 1], light: [.3, -1], speed: [2, 0] })],
      field: [smokeOf(calm, "dust", [0, 340, sc.w, 40], { scale: [30, 8], ramp: ["gd2", "gd3", "ds", "sk3"], threshold: .58, profile: [0, .5, 1], light: [.6, -1], lit: .6, speed: [3, 0], seed: 7 })] } });
    return yield* paintMasses(s2, {
      far: { ramp: ["rk0", "rk1", "rk2", "cl1"], cell: 6, stretch: [1.6, .7], key: [.6, -.5, .5], value: .15, gain: .5, lip: "sk4", lipMin: .55 },
      field: { ramp: ["gd0", "gd1", "gd2", "gd3", "ds"], cell: 6, stretch: [2.2, .5], key: [.5, -.8, .3], value: .15, gain: .6, lip: "sk4", lipMin: .6, crack: .12 },
    });
  } });
}
// The Lynx Engine (forge-mounts-render.ts lynxEngine): a lean clockwork cat of riveted brass over steel plates, a violet
// visor, ringed horn-prongs, a mane of white spikes, a white curled tail; assembled on the dais by the foundry's arms.
const ENGINE_MATS = f({
  brass: { ramp: ["ink", "br0", "br0", "br1", "br2", "br3"], tex: "metal", spec: .04, glint: "sp", rim: "fu3" },
  steel: { ramp: ["ink", "sl0", "sl0", "sl1", "sl2", "sl3"], tex: "metal", spec: .04, glint: "si1", rim: "fu2" },
  far: { ramp: ["sl0", "sl0", "sl1", "sl2"], tex: "metal", rim: "fu1" },
  white: { ramp: ["si0", "si0", "si1", "qw"], spec: .06, glint: "sp", rim: "fu3" },
  visor: { ramp: ["vi0", "vi1", "vi2"], emit: .6, spec: .2, glint: "sp" },
  rivet: { ramp: ["br1", "br3", "sp"], spec: .2, glint: "sp" },
});
function engineParts2(stage) {
  const K = 1.3, R = rig([80, 76]), P = (x, y) => [x * K, y * K], c = (a, b, r, m, z0 = 0, z1 = z0) => R.c([...P(...a), z0], [...P(...b), z1], r.map((v) => v * K), m), e = (q, r, m, z = 0, rot = 0) => R.e([...P(...q), z], r.map((v) => v * K), m, rot);
  const leg = (x, y, fwd, m, z) => { e([x, y + 2, z], [3.6, 4, 3], m); c([x, y + 2], [x + fwd * 3, y + 9], [2.4, 1.8], m, z); c([x + fwd * 3, y + 9], [x - fwd, y + 16], [1.8, 1.5], m, z); c([x - fwd, y + 16], [x + fwd * 2, y + 21], [1.5, 1.3], m, z); e([x + fwd * 2 + 1, y + 21.6, z], [2.6, 1, 1.5], m, z); };
  if (stage >= 1) { leg(16, -22, 1, "far", -6); leg(-18, -22, -1, "far", -6); }
  e([-2, -26, 0], [30, 7, 8], "brass"); e([-18, -25, 2], [10, 7, 7], "brass"); e([16, -27, 2], [10, 7, 7], "brass");
  [-20, -10, 0, 10, 20].forEach((x) => e([x, -31, 8], [.9, .9, .8], "rivet"));
  e([-16, -26, 8], [7, 5.5, 3], "steel"); e([17, -27, 8], [7, 5.5, 3], "steel");
  e([0, -23, 9], [9, 2.6, 2], "visor");
  if (stage >= 1) { leg(12, -22, 1, "steel", 10); leg(-22, -22, -1, "steel", 10); }
  if (stage >= 2) { c([24, -28], [32, -36], [4.4, 3.4], "brass", 6); e([40, -37, 8], [11, 5.5, 6], "brass", -.25); c([44, -34], [52, -33], [2.6, 1.6], "brass", 9);
    c([39, -40], [48, -37.5], [1.5, 1.3], "visor", 13); c([33, -43], [34, -50], [1.3, .3], "white", 9); c([38, -43], [42, -50], [1.3, .3], "white", 9); }
  if (stage >= 3) { [0, 1, 2, 3, 4].forEach((i) => c([22 - i * 5, -32], [20 - i * 5, -39 + (i % 2)], [1.6, .3], "white", 4));
    R.chain([P(-30, -24), P(-38, -32), P(-40, -44), P(-36, -50), P(-32, -48)], 2 * K, 1.1 * K, "white", -2, -3); }
  return R.P;
}
function* engineUpgrade(seq, calm) {
  const light = backlight([0, -1], [.15, .1, .8], { keyK: .75, amb: .08, rimK: 2, rough: .1 }), frames = {};
  for (const st of calm ? [3] : [0, 1, 2, 3]) { frames[`s${st}`] = [paintBody(engineSculpt(st), { w: 190, h: 140, mats: ENGINE4_MATS, light, seed: 8211 })]; yield; }
  const sprite = bodyActor((q) => q, frames, [95, 116]);
  return yield* upgrade(seq, { foundry: function* (sc) {
    sc = smoothArms(sc);
    const K = calm ? [{ t: 0, x: 86, y: 244, pose: "s3" }] : [{ t: 0, x: 86, y: 244, pose: "s0" }, { t: 1.6, pose: "s1" }, { t: 3.0, pose: "s2" }, { t: 3.5, pose: "s3" }];
    const s2 = edit(sc, { replace: { engine: { id: "engine", kind: "image", sprite, keys: K, area: [0, 130, 180, 120] } }, after: { fire: [smokeOf(calm, "smoke", [40, 40, 100, 130], { scale: [24, 18], ramp: ["bg1", "bg2", "bg3", "sl1"], threshold: .5, column: [90, 46, 14], profile: [0, .3, 2], bias: [-.1, .15], light: [0, 1], lit: .6, speed: [0, -2], warpSpeed: [1, -1] })] } });
    s2.layers = s2.layers.map((L) => L.kind === "glow" && L.only && L.only.includes("engine") ? { ...L, into: [...new Set([...L.into, "br3", "sl3"])] } : L);
    return yield* paintMasses(s2, {
      beams: { ramp: ["sl0", "sl1", "sl2", "sl3"], cell: 4, stretch: [.5, 3], key: [0, .6, .6], value: .1, gain: .55, lip: "fu2", lipMin: .6 },
      furnace: { ramp: ["ink", "sl0", "sl1", "sl2", "sl3"], cell: 5, key: [0, .5, .7], value: .05, gain: .6, lip: "fu2", lipMin: .5, light: [{ x: 90, y: 200, r: 50, k: .4 }] },
      floor: { ramp: ["bg1", "bg2", "sl1", "sl2"], cell: 8, stretch: [2.4, .5], key: [0, -.8, .4], value: .1, gain: .5, lip: null, light: [{ x: 90, y: 236, r: 60, sx: 1.6, sy: .6, k: .3 }] },
    });
  } });
}
// The Little Keel (forge-mounts-render.ts littleKeel): a round stone keep of banded courses, two merlons, an arched gate
// with the lodestone lit blue in it, a red pennant on a staff, splayed buttress legs; fireworks over it at night.
const KEEL_MATS = f({
  stone: { ramp: ["ink", "ke0", "ke0", "ke1", "ke2", "ke3"], tex: "plate", rim: "fw1" },
  dark: { ramp: ["ink", "ke0", "ke1", "ke2"], tex: "stone", rim: "ld0" },
  stone2: { ramp: ["ink", "ke0", "ke1", "ke2", "ke3"], tex: "stone", rim: "fw1" },
  gate: { ramp: ["ink", "ink", "fg"] },
  lode: { ramp: ["ld0", "ld1", "st2"], emit: .8, spec: .2, glint: "st2" },
  pennant: { ramp: ["pl", "pn", "pn", "fw0"], tex: "soft", rim: "fw1" },
});
function* keelUpgrade(seq, calm) {
  const R = rig([50, 120]), K = 1.6, c = (a, b, r, m, z0 = 0, z1 = z0) => R.c([a[0] * K, a[1] * K, z0], [b[0] * K, b[1] * K, z1], r.map((v) => v * K), m), e = (q, r, m, z = 0) => R.e([q[0] * K, q[1] * K, z], r.map((v) => v * K), m);
  c([-20, -12], [-28, 0], [4, 3], "dark", -2); c([20, -12], [28, 0], [4, 3], "dark", -2); c([0, -12], [0, 0], [6, 7], "dark", -4);
  R.P.push({ k: "cyl", c: [50, -50 * K + 120, -12 * K + 120], r: 20 * K, z: 0, m: "stone" });
  e([0, -51, 2], [22, 4, 18], "stone2"); c([-18, -53], [-18, -58], [4, 4], "stone2", 14); c([18, -53], [18, -58], [4, 4], "stone2", 14);
  e([0, -19, 34], [6, 8, 2], "gate"); e([0, -20, 37], [2.6, 2.6, 2], "lode");
  c([-17.5, -58], [-17.5, -76], [.7, .7], "dark", 14);
  R.P.push({ k: "mem", pts: [[-17 * K + 50, -75 * K + 120], [-5 * K + 50, -72 * K + 120], [-17 * K + 50, -68 * K + 120]], z: 16, m: "pennant", tilt: [0, -.2] });
  const b = paintBody(R.P, { w: 100, h: 130, mats: KEEL_MATS, light: backlight([.2, -1], [-.4, -.5, .6], { keyK: .5, rough: .25 }), seed: 8311 });
  yield;
  const sprite = bodyActor((q) => q, { idle: [b] }, [50, 120]);
  return yield* upgrade(seq, { night: function* (sc) {
    const s2 = edit(sc, { replace: { keel: { id: "keel", kind: "image", sprite, keys: [{ t: 0, x: 90, y: 240 }], area: [30, 100, 120, 145] } }, after: { hill: [smokeOf(calm, "smoke", [0, 150, sc.w, 100], { scale: [40, 14], ramp: ["sk1", "sk2", "sk3", "st0"], threshold: .55, profile: [0, .4, 1], light: [0, -1], speed: [1, 0] })] } });
    return yield* paintMasses(s2, { hill: { ramp: ["ink", "hl0", "hl1", "hl2", "sk3"], cell: 7, stretch: [1.8, .6], key: [-.3, -.8, .4], value: .05, gain: .55, lip: "st0", lipMin: .5 } });
  } });
}

// ------------------------------------------------------------------ batch 3 (backlit, misted, framed)
// The flat vector layer's view and keys as image keys (scale relative to the painting's own scale S0), with pose keys.
function vecKeys(L, S0, extra = []) {
  const v = L.view || {}, K = [{ t: 0, x: v.x, y: v.y, scale: (v.scale ?? 1) / S0 }];
  for (const k of L.keys || []) { const q = { t: k.t }; if (k.x != null) q.x = k.x; if (k.y != null) q.y = k.y; if (k.scale != null) q.scale = k.scale / S0; if (k.t <= 0) Object.assign(K[0], q); else K.push(q); }
  return [...K, ...extra].sort((a, b) => a.t - b.t);
}
const layerOf = (sc, id) => sc.layers.find((L) => L.id === id);
// A walking four-legged frame helper: thigh mass, shin and foot swinging with `phase`.
function legSwing(R, x, y, len, r0, m, z, phase, ph, walk = 1, toes = null) {
  const sw = Math.sin(phase * Math.PI * 2 + ph) * len * .25 * walk, lift = Math.max(0, Math.cos(phase * Math.PI * 2 + ph)) * len * .12 * walk;
  R.e([x, y + 2, z], [r0 * 1.4, r0 * 1.7, r0], m); R.c([x, y + 3, z], [x + sw * .5, y + len * .55 - lift * .5, z + 1], [r0, r0 * .75], m); R.c([x + sw * .5, y + len * .55 - lift * .5, z + 1], [x + sw, -lift - 1, z + 1], [r0 * .75, r0 * .6], m);
  if (toes) R.e([x + sw + 1, -lift - 1, z + 2], [r0 * .9, 1.6, r0 * .6], toes);
}
// The Briar Stag (briar-stag-render.ts): a great brown stag, moss on its back, antlers of bare branches with white blossoms,
// eyes lit green. In a dark glade, backlit by the low gold light through the trunks.
const STAG_MATS = f({
  hide: { ramp: ["ink", "hd0", "hd0", "hd1", "hd2", "an1"], tex: "fur", rim: "su" },
  far: { ramp: ["ink", "ink", "hd0", "hd1", "hd2"], tex: "fur", rim: "sk4" },
  moss: { ramp: ["lf0", "lf1", "ms", "sk3"], tex: "skin", rim: "su" },
  antler: { ramp: ["ink", "an0", "an0", "an1", "an2"], tex: "bark", rim: "su" },
  bloom: { ramp: ["bc", "bl", "bl"], emit: .3, spec: .1, glint: "bl" },
  eye: { ramp: ["ey", "ey", "ec"], emit: .95 },
  hoof: { ramp: ["ink", "bd", "an0"] },
});
function stagParts({ phase = 0, walk = 0, head = 0 } = {}) {
  const R = rig([70, 200]), K = 2.1, P = (x, y) => [x * K, y * K], c = (a, b, r, m, z0 = 0, z1 = z0) => R.c([...P(...a), z0], [...P(...b), z1], r.map((v) => v * K), m), e = (q, r, m, z = 0, rot = 0) => R.e([...P(...q), z], r.map((v) => v * K), m, rot);
  const leg = (x, m, z, ph) => { const sw = Math.sin(phase * Math.PI * 2 + ph) * 4 * walk; e([x, -22, z], [4.5, 6, 4], m); c([x, -20], [x + sw * .4, -10], [2.4, 1.6], m, z); c([x + sw * .4, -10], [x + sw, -1.2], [1.6, 1.2], m, z); e([x + sw, -.8, z + 1], [1.6, 1, 1], "hoof"); };
  leg(-14, "far", -6, Math.PI); leg(12, "far", -6, 0);
  e([0, -26, 0], [24, 8.5, 9], "hide"); e([-16, -26, 1], [9, 9, 8], "hide"); e([14, -27, 2], [9, 9.5, 8], "hide");
  e([-6, -32, 6], [14, 3, 4], "moss"); e([8, -33, 6], [8, 2.6, 3], "moss");
  leg(-11, "hide", 7, 0); leg(15, "hide", 7, Math.PI);
  // neck, head (turned by `head` about the neck's root), ears, the branch antlers with blossoms
  const hx = 18, hy = -30, a = head, H = (x, y) => { const dx = x - hx, dy = y - hy; return [hx + dx * Math.cos(a) - dy * Math.sin(a), hy + dx * Math.sin(a) + dy * Math.cos(a)]; };
  const hc = (p, q, r, m, z0, z1 = z0) => c(H(...p), H(...q), r, m, z0, z1), he = (p, r, m, z) => e(H(...p), r, m, z, a);
  hc([18, -28], [28, -42], [5, 3.6], "hide", 6, 8); he([34, -44], [7, 3.6, 4], "hide", 9); hc([36, -43], [42, -41], [2.2, 1.6], "hide", 10);
  hc([30, -47], [26, -52], [1.6, .6], "hide", 8);
  for (const d of [-1, 1]) { const z = d > 0 ? 12 : 2, root = [30, -48];
    const pts = [[0, 0], [d * 6, -8], [d * 4, -16], [d * 10, -24], [d * 8, -30]].map(([x, y]) => [root[0] + x, root[1] + y]);
    for (let i = 0; i < pts.length - 1; i++) hc(pts[i], pts[i + 1], [1.5 - i * .25, 1.2 - i * .22], "antler", z);
    [[1, [d * 14, -12]], [2, [d * -2, -22]], [3, [d * 18, -28]], [3, [d * 6, -36]]].forEach(([i, t]) => hc(pts[i], [root[0] + t[0], root[1] + t[1]], [1, .3], "antler", z));
    [[d * 14, -12], [d * 18, -28], [d * 6, -36], [d * -2, -22], [d * 9, -30], [d * 12, -18], [d * 3, -26]].forEach(([x, y]) => he([root[0] + x, root[1] + y], [1.6, 1.5, 1], "bloom", z + 2)); }
  he([36, -45], [1.2, .8, .8], "eye", 14);
  return R.P;
}
function* stagUpgrade(seq, calm) {
  const light = backlight([.95, -.3], [.4, -.4, .5], { keyK: .5 }), pose = (o) => paintBody(stagParts(o), { w: 200, h: 214, mats: STAG_MATS, light, seed: 9211 });
  const frames = { stand: [pose({})] }; yield;
  if (!calm) { frames.walk = []; for (const ph of [0, .25, .5, .75]) { frames.walk.push(pose({ phase: ph, walk: 1 })); yield; } frames.look = [pose({ head: .12 })]; yield; }
  const sprite = bodyActor((q) => q, frames, [70, 200], { idleFps: 7 });
  return yield* upgrade(seq, { glade: function* (sc) {
    const L = layerOf(sc, "stag"), K = vecKeys(L, 2.1, calm ? [{ t: 0, pose: "stand" }] : [{ t: 0, pose: "stand" }, { t: 4.8, pose: "look" }, { t: 5.6, pose: "walk" }]);
    const ferns = blank(sc.w, sc.h); [[0, 326, 60, 31], [176, 330, 66, 35], [120, 340, 40, 39]].forEach(([x, y, sz, sd]) => paintFern(ferns, sc.w, sc.h, x, y, sz, ["ink", "ink", "lf0"], sd)); yield;
    const s2 = edit(sc, { replace: { stag: { id: "stag", kind: "image", sprite, keys: K, area: L.area } },
      after: { far: [smokeOf(calm, "mistFar", [0, 150, sc.w, 110], { scale: [50, 16], ramp: ["sk1", "sk2", "mi", "sk3"], threshold: .5, profile: [0, .5, 1], light: [.8, -.6], lit: .6, speed: [1, 0] })],
        ground: [smokeOf(calm, "mistLow", [0, 236, sc.w, 50], { scale: [36, 10], ramp: ["sk2", "mi", "sk3"], threshold: .56, profile: [0, .5, 1], light: [.8, -1], lit: .6, speed: [2, 0], seed: 7 })] },
      top: [gridSprite("ferns", ferns, sc.w, sc.h)] });
    s2.layers = s2.layers.filter((L2) => L2.kind !== "mist");
    return yield* paintMasses(s2, {
      far: { ramp: ["sk1", "sk2", "sk3"], cell: 4, stretch: [.5, 3], key: [.8, -.3, .5], value: .2, gain: .45, lip: null },
      ground: { ramp: ["ink", "tr1", "tr2", "lf0", "lf1"], cell: 6, stretch: [2, .6], key: [.6, -.8, .3], value: .05, gain: .5, lip: "sk4", lipMin: .6, moss: "ms", mossK: .55 },
      trunks: { ramp: ["ink", "ink", "tr0", "tr1", "tr2"], cell: 4, stretch: [.45, 3], key: [.8, -.2, .5], value: .02, gain: .5, lip: "sk4", lipMin: .7 },
    });
  } });
}
// The Wild Stego (stego-render): a blue stegosaur with pale blue back plates in two rows, a spiked tail. At a dusky river,
// backlit by the cold last light, river spray and mist round its legs.
const STEGO_MATS = f({
  hide: { ramp: ["ink", "sg0", "sg0", "sg1", "sg2", "sg3"], tex: "scales", rim: "sk4" },
  far: { ramp: ["ink", "ink", "sg0", "sg1", "sg2"], tex: "scales", rim: "sk3" },
  plate: { ramp: ["sg0", "sg1", "sg3", "pl", "pl"], tex: "skin", spec: .04, glint: "sk4", rim: "pl" },
  eye: { ramp: ["sk3", "sk4", "sk4"], emit: .5 },
});
function stegoParts({ phase = 0, walk = 0, tail = 0 } = {}) {
  const R = rig([110, 90]), K = 1.8, P = (x, y) => [x * K, y * K], c = (a, b, r, m, z0 = 0, z1 = z0) => R.c([...P(...a), z0], [...P(...b), z1], r.map((v) => v * K), m), e = (q, r, m, z = 0, rot = 0) => R.e([...P(...q), z], r.map((v) => v * K), m, rot);
  const leg = (x, len, r0, m, z, ph) => { const sw = Math.sin(phase * Math.PI * 2 + ph) * 3 * walk; e([x, -16, z], [r0 * 1.2, r0 * 1.5, r0], m); c([x, -15], [x + sw * .4, -7], [r0, r0 * .8], m, z); c([x + sw * .4, -7], [x + sw, -1], [r0 * .8, r0 * .75], m, z); };
  leg(-14, 16, 4, "far", -6, Math.PI); leg(12, 14, 3.5, "far", -6, 0);
  // plates: the far row behind the back, the near row in front
  [[-22, -30, 8], [-12, -36, 12], [-2, -38, 14], [8, -36, 12], [17, -31, 9], [24, -26, 6]].forEach(([x, y, l], i) => { const near = i % 2 === 0, z = near ? 8 : -4;
    R.P.push({ k: "mem", pts: [P(x - l * .45, y + 6), P(x + (i % 2 ? 1 : -1) * 1.5, y - l), P(x + l * .45, y + 6)].map(([px, py]) => [px + 110, py + 90]), z, m: "plate", tilt: [near ? -.3 : .3, -.3] }); });
  const ta = tail, T = (x, y) => [-24 + (x + 24) * Math.cos(ta) - (y + 22) * Math.sin(ta), -22 + (x + 24) * Math.sin(ta) + (y + 22) * Math.cos(ta)];
  R.chain([P(...T(-24, -22)), P(...T(-36, -19)), P(...T(-50, -20))], 5 * K, 1.6 * K, "hide", -2, -4);
  [[-48, -21, -52, -30], [-46, -20, -50, -10], [-44, -21, -46, -30]].forEach(([x0, y0, x1, y1]) => c(T(x0, y0), T(x1, y1), [1.4, .3], "plate", 0));
  e([0, -24, 0], [26, 11, 12], "hide"); e([-14, -26, 1], [12, 11, 10], "hide"); e([16, -22, 2], [10, 8, 9], "hide");
  c([26, -20], [38, -17], [4, 3], "hide", 4); e([43, -17, 5], [5.5, 3.4, 4], "hide"); e([44, -18, 9], [.9, .7, .6], "eye");
  leg(-10, 16, 4.2, "hide", 8, 0); leg(16, 14, 3.6, "hide", 8, Math.PI);
  return R.P;
}
function* stegoUpgrade(seq, calm) {
  const light = backlight([.9, -.4], [.3, -.5, .5], { keyK: .55 }), pose = (o) => paintBody(stegoParts(o), { w: 210, h: 120, mats: STEGO_MATS, light, seed: 9311 });
  const frames = { walk: [] }; for (const [ph, tl] of calm ? [[0, .1]] : [[0, .2], [.25, .05], [.5, -.15], [.75, .05]]) { frames.walk.push(pose({ phase: ph, walk: calm ? 0 : 1, tail: tl })); yield; }
  const sprite = bodyActor((q) => q, frames, [110, 90], { idleFps: 5 });
  return yield* upgrade(seq, { river: function* (sc) {
    const L = layerOf(sc, "stego"), K = vecKeys(L, 1.8);
    const s2 = edit(sc, { replace: { stego: { id: "stego", kind: "image", sprite, keys: K, area: L.area } },
      after: { far: [smokeOf(calm, "mistFar", [0, 150, sc.w, 80], { scale: [50, 14], ramp: ["sk1", "sk2", "mi"], threshold: .5, profile: [0, .5, 1], light: [.8, -.6], lit: .6, speed: [1, 0] })],
        water: [smokeOf(calm, "spray", [0, 226, sc.w, 40], { scale: [30, 8], ramp: ["wa2", "wa3", "mi"], threshold: .58, profile: [0, .5, 1], light: [.8, -1], lit: .6, speed: [3, 0], seed: 7 })] } });
    s2.layers = s2.layers.filter((L2) => L2.kind !== "mist");
    return yield* paintMasses(s2, {
      far: { ramp: ["bk0", "bk1", "bk2", "sk2"], cell: 6, key: [.8, -.4, .5], value: .15, gain: .45, lip: "sk3", lipMin: .55 },
      bank: { ramp: ["ink", "bk0", "bk1", "bk2"], cell: 6, stretch: [2, .6], key: [.8, -.5, .4], value: .05, gain: .5, lip: "sk3", lipMin: .6 },
    });
  } });
}
// Spino-Rex (spino-render): an orange spinosaur, a tall sail ribbed darker, a long crocodile snout, standing in a storm-dark
// river at dusk, rim-lit by the last light; it lunges and comes up with a fish.
const SPINO_MATS = f({
  hide: { ramp: ["ink", "sp0", "sp0", "sp1", "sp2", "sp3"], tex: "scales", rim: "sp4" },
  far: { ramp: ["ink", "ink", "sp0", "sp1", "sp2"], tex: "scales", rim: "sp3" },
  sail: { ramp: ["ink", "sp0", "sp1", "sp2", "sp3", "sp4"], tex: "skin", trans: .18, vein: "sp0", rim: "sp4" },
  tooth: { ramp: ["fm", "tt", "tt"], spec: .1, glint: "tt" },
  fish: { ramp: ["wa2", "fs", "fs", "tt"], spec: .15, glint: "tt" },
  eye: { ramp: ["sp3", "sp4", "tt"], emit: .6 },
});
function spinoParts({ lunge = 0, fish = false } = {}) {
  const R = rig([90, 110]), K = 1.8, P = (x, y) => [x * K, y * K], c = (a, b, r, m, z0 = 0, z1 = z0) => R.c([...P(...a), z0], [...P(...b), z1], r.map((v) => v * K), m), e = (q, r, m, z = 0, rot = 0) => R.e([...P(...q), z], r.map((v) => v * K), m, rot);
  // the far leg, the tail, the sail (a ribbed membrane), the body, the near leg, the arms
  c([4, -14], [6, 0], [4, 3], "far", -6); c([-28, -18], [-44, -16], [6, 3], "hide", -2); c([-44, -16], [-62, -10], [3, 1], "hide", -3);
  const top = [[-22, -26], [-20, -44], [-16, -40], [-12, -58], [-8, -52], [-4, -66], [0, -58], [4, -64], [8, -54], [12, -58], [15, -46], [18, -48], [22, -28]];
  R.P.push({ k: "mem", pts: top.map(([x, y]) => [x * K + 90, y * K + 110]), z: -2, m: "sail", veins: [-14, -6, 2, 10].map((x) => [x * K + 90, -27 * K + 110, (x + 1) * K + 90, (-56 + Math.abs(x) * .6) * K + 110]), tilt: [-.1, -.2], veinW: 1.2 });
  e([0, -20, 0], [26, 9, 11], "hide"); e([-18, -20, 1], [10, 9, 9], "hide"); e([18, -22, 2], [10, 9, 9], "hide");
  c([-10, -16], [-12, 0], [5, 3.6], "hide", 8); e([-13, -1, 9], [4, 1.5, 2], "hide");
  c([20, -18], [26, -10], [1.8, 1.2], "hide", 10); c([26, -10], [30, -12], [1.2, .6], "tooth", 10);
  // the head on its neck, turned by the lunge
  const a = -lunge * .8, H = (x, y) => { const dx = x - 24, dy = y + 26; return [24 + dx * Math.cos(a) - dy * Math.sin(a), -26 + dx * Math.sin(a) + dy * Math.cos(a)]; };
  c(H(22, -24), H(34, -32), [5.5, 4.4], "hide", 6, 8); e(H(38, -33), [6, 4.6, 5], "hide", 10, a); c(H(40, -33), H(68, -31), [3.4, 2.2], "hide", 12); c(H(40, -29), H(66, -27), [2.4, 1.8], "hide", 10);
  [46, 51, 56, 61].forEach((x) => c(H(x, -29.5), H(x + .5, -27.5), [.8, .2], "tooth", 14));
  e(H(42, -36), [1.1, .9, .8], "eye", 16);
  if (fish) { const f0 = H(68, -32), f1 = H(76, -30); c([f0[0], f0[1], 15], [f1[0], f1[1], 15], [3, 1.6], "fish"); }
  return R.P;
}
function* spinoUpgrade(seq, calm) {
  const light = backlight([-.8, -.5], [-.4, -.5, .5], { keyK: .5 }), pose = (o) => paintBody(spinoParts(o), { w: 210, h: 150, mats: SPINO_MATS, light, seed: 9411 });
  const frames = { stand: [pose({})] }; yield;
  if (!calm) { frames.lunge = [pose({ lunge: .55 })]; yield; frames.fish = [pose({ lunge: .2, fish: true })]; yield; }
  const sprite = bodyActor((q) => q, frames, [90, 110]);
  return yield* upgrade(seq, { river: function* (sc) {
    const L = layerOf(sc, "spino"), K = vecKeys(L, 1.8, calm ? [{ t: 0, pose: "stand" }] : [{ t: 0, pose: "stand" }, { t: 3.9, pose: "lunge" }, { t: 5, pose: "fish" }, { t: 6.2, pose: "stand" }]);
    const s2 = edit(sc, { replace: { spino: { id: "spino", kind: "image", sprite, keys: K, area: L.area },
      clouds: smokeOf(calm, "clouds", [0, 0, sc.w, 160], { scale: [60, 22], ramp: ["cl0", "cl1", "cl2"], rim: "cl3", rimAt: .45, threshold: .45, profile: [0, .4, 1.2], light: [-.3, 1], lit: .7, speed: [1, 0] }) },
      after: { far: [smokeOf(calm, "mist", [0, 200, sc.w, 60], { scale: [40, 10], ramp: ["cl1", "cl2", "sk3"], threshold: .55, profile: [0, .5, 1], light: [-.8, -1], lit: .6, speed: [-2, 0], seed: 7 })] } });
    return yield* paintMasses(s2, { far: { ramp: ["ink", "wa1", "cl1", "cl2"], cell: 6, key: [-.8, -.4, .5], value: .1, gain: .45, lip: "sk4", lipMin: .55 } });
  } });
}

// The Ashen Moth (ashen-moth-render.ts): broad ash-dark fore and hind wings veined with ember, a great glowing ember
// eyespot on each forewing, a furred grey body, antennae tipped with embers. Against the moon, it unfolds and flies.
const MOTH_MATS = f({
  wing: { ramp: ["ink", "wg0", "wg1", "wg2", "wg3"], tex: "soft", trans: .06, vein: "vn", rim: "mn0" },
  hind: { ramp: ["ink", "ink", "wg0", "wg1", "wg2"], tex: "soft", vein: "vn", rim: "mn0" },
  fur: { ramp: ["ink", "wg0", "wg1", "wg2", "wg3"], tex: "fur", rim: "mn1" },
  spotRing: { ramp: ["wg0", "wg0", "ink"] },
  spot: { ramp: ["vn", "em", "ey", "ec"], emit: .75, spec: .1, glint: "ec" },
  ember: { ramp: ["vn", "em", "ec"], emit: .8 },
});
function mothParts(open = 1, flap = 0) {
  const R = rig([110, 100]), K = 1.5;
  for (const d of [-1, 1]) {
    const a = flap * d, rot = ([x, y]) => [(x * Math.cos(a) - y * Math.sin(a)) * open, x * Math.sin(a) + y * Math.cos(a)], P = (pt) => { const [x, y] = rot(pt); return [x * K, y * K]; };
    const fore = [[0, -2], [d * 8, -16], [d * 24, -23], [d * 35, -19], [d * 36, -9], [d * 26, -1], [d * 4, 2]].map(P), hind = [[0, 0], [d * 22, 0], [d * 28, 8], [d * 22, 18], [d * 10, 17], [d * 2, 8]].map(P);
    const veins = [[[0, -1], [d * 30, -18]], [[0, 0], [d * 34, -9]], [[0, 1], [d * 24, 6]], [[0, 2], [d * 18, 16]]].map(([p0, p1]) => [...P(p0), ...P(p1)]);
    R.mem(hind, -4, "hind", { veins: veins.slice(2), tilt: [d * .2, .2], veinW: .8 }); R.mem(fore, -2, "wing", { veins: veins.slice(0, 2), tilt: [d * .25, -.2], hub: P([0, 0]), fold: .3, folds: 2.5, veinW: .8 });
    const sc = P([d * 23, -12]); R.e([sc[0], sc[1], 2], [5.6 * K * Math.max(.2, open), 5.6 * K, 1], "spotRing"); R.e([sc[0], sc[1], 3], [4.2 * K * Math.max(.2, open), 4.2 * K, 2], "spot");
  }
  R.e([0, 2 * K, 6], [3.6 * K, 12 * K, 4 * K], "fur"); R.e([0, -11 * K, 8], [3.6 * K, 3.4 * K, 3 * K], "fur");
  for (const d of [-1, 1]) { R.c([d * K, -14 * K, 10], [d * 5 * K, -22 * K, 10], [.7 * K, .5 * K], "fur"); R.c([d * 5 * K, -22 * K, 10], [d * 7 * K, -26 * K, 10], [.5 * K, .4 * K], "fur"); R.e([d * 7 * K, -26 * K, 12], [1.6 * K, 1.6 * K, 1], "ember"); R.e([d * 1.4 * K, -12 * K, 12], [1, 1, 1], "ember"); }
  return R.P;
}
function* mothUpgrade(seq, calm) {
  const light = backlight([.5, -.85], [.3, -.5, .7], { keyK: .6, rough: .3 }), pose = (o, f2) => paintBody(mothParts(o, f2), { w: 220, h: 170, mats: MOTH_MATS, light, seed: 9511 });
  const frames = {}; if (calm) { frames.open = [pose(1, 0)]; yield; } else { for (const [n, o] of [["u0", .18], ["u1", .5], ["u2", .8]]) { frames[n] = [pose(o, 0)]; yield; } frames.open = [pose(1, 0)]; yield; frames.flap = [pose(1, .3), pose(1, 0), pose(1, -.3), pose(1, 0)]; yield; }
  const sprite = bodyActor((q) => q, frames, [110, 100], { idleFps: 8 });
  return yield* upgrade(seq, { ash: function* (sc) {
    const L = layerOf(sc, "moth"), K = vecKeys(L, 1.5, calm ? [{ t: 0, pose: "open" }] : [{ t: 0, pose: "u0", alpha: 0 }, { t: 2.59, alpha: 0 }, { t: 2.6, alpha: 1 }, { t: 3.2, pose: "u1" }, { t: 3.8, pose: "u2" }, { t: 4.4, pose: "open" }, { t: 5, pose: "flap" }]);
    const s2 = edit(sc, { replace: { moth: { id: "moth", kind: "image", sprite, keys: K, area: L.area } },
      after: { far: [smokeOf(calm, "ashHigh", [0, 60, sc.w, 120], { scale: [60, 18], ramp: ["sk1", "sk2", "sk3"], threshold: .52, profile: [0, .5, 1], light: [.5, -1], lit: .6, speed: [1, 0] })],
        ground: [smokeOf(calm, "ashLow", [0, 236, sc.w, 50], { scale: [36, 10], ramp: ["as1", "as2", "as3", "sk3"], threshold: .55, profile: [0, .5, 1], light: [.4, -1], lit: .6, speed: [2, 0], seed: 7 })] } });
    return yield* paintMasses(s2, {
      far: { ramp: ["as0", "as1", "as2", "sk2"], cell: 6, stretch: [1.6, .7], key: [.5, -.6, .5], value: .15, gain: .45, lip: "sk4", lipMin: .55 },
      tree: { ramp: ["ink", "ink", "tr", "as0", "as1"], cell: 3, stretch: [.5, 2.5], key: [.6, -.5, .5], value: .02, gain: .45, lip: "mn0", lipMin: .75 },
      ground: { ramp: ["ink", "as0", "as1", "as2", "as3"], cell: 6, stretch: [2, .6], key: [.5, -.8, .3], value: .05, gain: .55, lip: "sk4", lipMin: .65 },
    });
  } });
}
// The Joka (kaiju-render): a towering dark-green upright reptile, a ridge of white dorsal tines down its back, an ember
// chest, a black dorsal horn, a crested head with a hot amber eye. It rises from the night sea in rain, lit by the storm.
const JOKA_MATS = f({
  hide: { ramp: ["ink", "jk0", "jk1", "jk2", "jk3", "cl3"], tex: "scales", rim: "mn" },
  dark: { ramp: ["ink", "ink", "jk0", "jk1", "jk2"], tex: "scales", rim: "cl3" },
  chest: { ramp: ["jr0", "jr0", "jr", "jr", "tn"], tex: "plate", emit: .15, rim: "tn" },
  tine: { ramp: ["tn0", "tn0", "tn", "tn"], spec: .06, glint: "mn", rim: "mn" },
  horn: { ramp: ["ink", "jk0", "rk", "tn0"], spec: .04, glint: "mn" },
  eye: { ramp: ["ey", "ey", "tn"], emit: .95 },
  maw: { ramp: ["ink", "jr0", "jr"], emit: .3 },
});
function jokaParts(roar = 0) {
  const R = rig([110, 190]), K = 1.25, P = (x, y) => [x * K, y * K], c = (a, b, r, m, z0 = 0, z1 = z0) => R.c([...P(...a), z0], [...P(...b), z1], r.map((v) => v * K), m), e = (q, r, m, z = 0, rot = 0) => R.e([...P(...q), z], r.map((v) => v * K), m, rot);
  c([-14, -40], [-40, -24], [11, 8], "dark", -6); c([-40, -24], [-64, -12], [8, 5], "dark", -8); c([-64, -12], [-90, -4], [5, 2], "dark", -9);
  c([-6, -44], [-8, -20], [9, 8], "dark", -4); c([-8, -20], [-6, 0], [8, 7], "dark", -4); e([-8, -1, -2], [9, 3, 4], "dark");
  e([0, -74, 0], [22, 34, 16], "hide"); e([4, -96, 4], [16, 14, 12], "hide");
  for (let i = 0; i < 9; i++) { const k = i / 8, x = 2 - k * 30 - k * k * 30, y = -104 + k * 60 + k * k * 30, l = 13 * (1 - k * .6); c([x - 6, y + 2], [x - 6 - l * .7, y - l], [2.6, .3], "tine", -2 + (i % 2) * 2); }
  c([-12, -100], [-20, -142], [3.4, .4], "horn", -4);
  e([16, -74, 12], [8, 22, 6], "chest", .1); [-90, -80, -70, -60].forEach((y) => c([10, y], [22, y + 2], [.7, .7], "dark", 18));
  c([10, -48], [12, -24], [10, 9], "hide", 6); c([12, -24], [10, 0], [9, 8], "hide", 6); e([12, -1, 8], [10, 3, 4], "hide");
  c([18, -86], [30, -78], [4.2, 3], "hide", 10); c([30, -78], [34, -70], [3, 2.4], "hide", 10); [0, 1, 2].forEach((i) => c([32 + i * 2, -70], [34 + i * 2, -65], [.8, .2], "tine", 12));
  // the head: crested, the jaw dropping as it roars, the hot eye
  const a = -roar * .45, H = (x, y) => { const dx = x - 18, dy = y + 112; return [18 + dx * Math.cos(a) - dy * Math.sin(a), -112 + dx * Math.sin(a) + dy * Math.cos(a)]; };
  c([4, -100], H(18, -112), [11, 9], "hide", 6); e(H(26, -113), [16, 9, 9], "hide", 10, a); c(H(14, -118), H(8, -128), [3, .5], "tine", 8);
  if (roar > .1) e(H(36, -106), [12, 3 + roar * 3, 3], "maw", 12, a + roar * .3);
  c(H(22, -106), H(44, -100 + roar * 6), [4, 2.4], "hide", 9);
  e(H(30, -118), [1.8, 1.1, 1], "eye", 19, a);
  return R.P;
}
function* jokaUpgrade(seq, calm) {
  const light = backlight([.7, -.7], [.4, -.6, .4], { keyK: .45, rough: .45 }), pose = (r) => paintBody(jokaParts(r), { w: 170, h: 220, mats: JOKA_MATS, light, seed: 9611 });
  const frames = { stand: [pose(0)] }; yield; frames.roar = [pose(calm ? .6 : 1)]; yield;
  const sprite = bodyActor((q) => q, frames, [110, 190]);
  return yield* upgrade(seq, { coast: function* (sc) {
    const L = layerOf(sc, "joka"), K = vecKeys(L, 1.25, calm ? [{ t: 0, pose: "roar" }] : [{ t: 0, pose: "stand" }, { t: 4.6, pose: "roar" }]);
    const s2 = edit(sc, { replace: { joka: { id: "joka", kind: "image", sprite, keys: K, area: L.area },
      clouds: smokeOf(calm, "clouds", [0, 0, sc.w, 150], { scale: [60, 22], ramp: ["cl0", "cl1", "cl2"], rim: "cl3", rimAt: .45, threshold: .42, profile: [0, .4, 1.2], light: [.3, 1], lit: .7, speed: [2, 0] }) },
      after: { sea: [smokeOf(calm, "spray", [0, 210, sc.w, 50], { scale: [34, 9], ramp: ["se2", "se3", "se4"], threshold: .56, profile: [0, .5, 1], light: [.4, -1], lit: .6, speed: [3, 0], seed: 7 })] } });
    s2.layers = s2.layers.map((L2) => L2.kind === "glow" && L2.only && L2.only.includes("joka") ? { ...L2, into: [...new Set([...L2.into, "cl3"])] } : L2);
    return yield* paintMasses(s2, { rocks: { ramp: ["ink", "ink", "rk", "se1", "se2"], cell: 6, key: [.5, -.7, .5], value: .02, gain: .5, lip: "se4", lipMin: .55, crack: .14 } });
  } });
}
// The Mountain Turtle (mountain-turtle-render.ts): a stone tortoise whose shell is a stepped temple of three courses with
// a dark doorway, ice shards at the corners and a crown of shards; a long blocky neck. In fog among snowy peaks.
const TURTLE_MATS = f({
  stone: { ramp: ["ink", "sh0", "sh1", "sh2", "sh3", "sh4"], tex: "stone", rim: "sn3" },
  dark: { ramp: ["ink", "sh0", "sh1", "sh2"], tex: "stone", rim: "sn2" },
  skin: { ramp: ["ink", "sh0", "sk", "sl", "sh4"], tex: "wrinkle", rim: "sn3" },
  ice: { ramp: ["ic0", "ic0", "ic1", "ic2"], spec: .12, glint: "su", emit: .15, rim: "ic2" },
  door: { ramp: ["ink", "ink"] },
  eye: { ramp: ["ink", "ink"] },
});
function turtleParts(phase = 0, walk = 0, head = 0) {
  const R = rig([100, 110]), K = 1.7, P = (x, y) => [x * K, y * K], c = (a, b, r, m, z0 = 0, z1 = z0) => R.c([...P(...a), z0], [...P(...b), z1], r.map((v) => v * K), m), e = (q, r, m, z = 0, rot = 0) => R.e([...P(...q), z], r.map((v) => v * K), m, rot);
  const box = (cx, cy, hx, hy, hz, m, z = 0) => R.P.push({ k: "box", c: [cx * K + 100, cy * K + 110, z], s: [hx * K, hy * K, hz * K], m, bev: 2.4 });
  const leg = (x, m, z, ph) => { const sw = Math.sin(phase * Math.PI * 2 + ph) * 2.5 * walk; c([x, -12], [x + sw, -1], [5, 4.6], m, z); e([x + sw, -.6, z + 1], [5.6, 1.6, 3], m); };
  leg(-22, "dark", -6, Math.PI); leg(14, "dark", -6, 0);
  // neck and head, out to the left, lifting with `head`
  c([-26, -12], [-40, -16 - head * 6], [6, 5], "skin", 4); e([-46, -18 - head * 8, 6], [7, 4.6, 5], "skin"); e([-49, -19.5 - head * 8, 11], [.9, .9, .6], "eye");
  // the temple shell: three stepped courses and a cap, a doorway, ice at the corners and a crown of shards
  [[0, -11, 38, 5], [0, -21, 30, 5.5], [0, -32, 20, 5], [0, -40, 11, 3]].forEach(([cx, cy, hx, hy], i) => box(cx, cy, hx, hy, 8 - i, i % 2 ? "stone" : "dark", i * 3));
  box(0, -20, 4, 4, 2, "door", 16);
  const shard = (x, y, hgt, lean) => c([x, y], [x + lean * hgt * .3, y - hgt], [2.2, .3], "ice", 18);
  [[-36, -15, 8, -.6], [36, -15, 8, .6], [-28, -26, 9, -.5], [28, -26, 9, .5], [-18, -36, 9, -.3], [18, -36, 9, .3], [-6, -43, 12, -.3], [2, -43, 17, .1], [9, -43, 10, .5]].forEach((q) => shard(...q));
  leg(-18, "skin", 10, 0); leg(18, "skin", 10, Math.PI);
  return R.P;
}
function* turtleUpgrade(seq, calm) {
  const light = backlight([-.6, -.8], [-.4, -.6, .5], { keyK: .55, rough: .25 }), pose = (o) => paintBody(turtleParts(o.phase || 0, o.walk || 0, o.head || 0), { w: 200, h: 130, mats: TURTLE_MATS, light, seed: 9711 });
  const frames = { stand: [pose({})] }; yield;
  if (!calm) { frames.walk = []; for (const ph of [0, .25, .5, .75]) { frames.walk.push(pose({ phase: ph, walk: 1, head: .5 })); yield; } frames.look = [pose({ head: 1 })]; yield; }
  const sprite = bodyActor((q) => q, frames, [100, 110], { idleFps: 4 });
  return yield* upgrade(seq, { fog: function* (sc) {
    // pass 2: dusk going to night, not foggy daylight; a last warm band low behind the peaks, the snow blue in shadow
    sc = { ...sc, palette: { ...sc.palette, sk0: "#070a18", sk1: "#141a34", sk2: "#2e3052", sk3: "#6a4c62", sk4: "#c07a62", su: "#ffcf9a", sn0: "#141a28", sn1: "#263048", sn2: "#4a5674", sn3: "#8e9cba", mi: "#3e4664" } };
    const L = layerOf(sc, "turtle"), K = vecKeys(L, 1.7, calm ? [{ t: 0, pose: "stand" }] : [{ t: 0, pose: "stand" }, { t: 2.6, pose: "look" }, { t: 3.6, pose: "walk" }]);
    const s2 = edit(sc, { replace: { turtle: { id: "turtle", kind: "image", sprite, keys: K, area: L.area } },
      after: { peaks: [smokeOf(calm, "fogFar", [0, 140, sc.w, 80], { scale: [50, 14], ramp: ["sk1", "sk2", "mi", "sn2"], threshold: .48, profile: [0, .5, 1], light: [-.6, -1], lit: .6, speed: [1, 0] })],
        snow: [smokeOf(calm, "fogMid", [0, 220, sc.w, 60], { scale: [40, 12], ramp: ["sn1", "mi", "sn2", "sn3"], threshold: .55, profile: [0, .5, 1], light: [-.6, -1], lit: .6, speed: [2, 0], seed: 7 })] } });
    s2.layers = s2.layers.filter((L2) => L2.kind !== "mist");
    return yield* paintMasses(s2, {
      peaks: { ramp: ["sn0", "sn1", "sn2", "sn3"], cell: 7, stretch: [.8, 1.3], slope: .3, key: [-.6, -.6, .5], value: .15, gain: .65, lip: "sn3", lipMin: .45, crack: .12 },
      snow: { ramp: ["sn0", "sn1", "sn2", "sn3"], cell: 8, stretch: [2, .6], key: [-.5, -.8, .3], value: .3, gain: .5, lip: null },
    });
  } });
}
// The worms: their segments as lit spheres (the engine's ball shapes) instead of flat rings, in drifting dust and nebula.
// Pass 5 (Tim: "made of jointed segments"): a worm drawn as a chain of balls made continuous. Between each pair of neighbouring
// balls whose keys share one timeline, two more are set at the thirds (positions, radii and alpha interpolated), so the beads
// overlap into one smooth tube; the per-ball highlight then runs along the body as a single lit ridge.
function smoothChain(shapes, isBody) {
  const out = [];
  for (let i = 0; i < shapes.length; i++) { const a = shapes[i], b = shapes[i + 1]; out.push(a);
    if (!b || !isBody(a) || !isBody(b) || (a.keys || []).length !== (b.keys || []).length || (a.keys || []).some((k, j) => k.t !== b.keys[j].t)) continue;
    for (const u of [1 / 3, 2 / 3]) { const mix = (p, q) => (p == null || q == null ? p ?? q : p + (q - p) * u);
      out.push({ ...a, r: mix(a.r, b.r), x: mix(a.x, b.x), y: mix(a.y, b.y), stroke: null, keys: (a.keys || []).map((k, j) => { const k2 = b.keys[j], q = { t: k.t }; for (const f of ["x", "y", "alpha", "r", "scale"]) if (k[f] != null || k2[f] != null) q[f] = mix(k[f], k2[f]); return q; }) }); } }
  return out;
}
function* tremorUpgrade(seq, calm) {
  return yield* upgrade(seq, { dunes: function* (sc) {
    const worm = layerOf(sc, "worm"), shapes0 = worm.shapes.map((q) => q.shape === "circle" && (q.fill === "wm1" || q.fill === "wm2") ? { ...q, shape: "ball", ramp: q.fill === "wm1" ? ["wm0", "wm1", "wm2"] : ["wm0", "wm1", "wm2", "wm3"], light: [-.7, -.5] } : q);
    const shapes = smoothChain(shapes0, (q) => q.shape === "ball");
    const s2 = edit(sc, { replace: { worm: { ...worm, shapes } },
      after: { far: [smokeOf(calm, "haze", [0, 190, sc.w, 60], { scale: [50, 10], ramp: ["sk3", "sk4", "du3"], threshold: .5, profile: [0, .5, 1], light: [-.6, -1], lit: .6, speed: [1, 0] })],
        dunes: [smokeOf(calm, "sand", [0, 232, sc.w, 50], { scale: [30, 7], ramp: ["du2", "du3", "du4", "sd"], threshold: .56, profile: [0, .5, 1], light: [-.6, -1], lit: .6, speed: [4, 0], seed: 7 })] } });
    return yield* paintMasses(s2, {
      far: { ramp: ["du0", "du1", "du2", "sk3"], cell: 6, stretch: [1.8, .6], key: [-.6, -.6, .5], value: .15, gain: .45, lip: "sk4", lipMin: .55 },
      dunes: { ramp: ["ink", "du0", "du1", "du2", "du3"], cell: 8, stretch: [2.6, .5], key: [-.7, -.6, .3], value: .05, gain: .6, lip: "du4", lipMin: .5 },
    });
  } });
}
function* astralUpgrade(seq, calm) {
  return yield* upgrade(seq, { voidSc: function* (sc) {
    const worm = layerOf(sc, "worm"), shapes = smoothChain(worm.shapes.map((q) => q.shape === "circle" && (q.fill === "wm1" || q.fill === "wm2") ? { ...q, shape: "ball", ramp: ["wm0", "wm1", "wm2", "ed"], light: [-.6, -.6] } : q), (q) => q.shape === "ball");
    return edit(sc, { replace: { worm: { ...worm, shapes } }, after: { sky: [
      smokeOf(calm, "nebula", [0, 60, sc.w, 180], { scale: [70, 40], ramp: ["sk1", "sk2", "sk3", "st0"], threshold: .56, edge: .08, light: [.4, .6], lit: .5, value: .2, speed: [1, 0], warpSpeed: [-1, 1], fps: 6 }),
] } });
  } });
}

// ------------------------------------------------------------------ the rest: the environment repainted for every scene
// Every mass as lit facets (its own ramp, darkened at the foot), every puff-mist as wisping smoke in its own tint, and a
// low drifting haze over the horizon; `paint` then gives a scene's creature its own painted body where it has one.
function* autoScene(sc, calm, o = {}) {
  const spec = {}, extra = [];
  for (const L of sc.layers) if (L.kind === "mass" && !(o.keep || []).includes(L.id)) spec[L.id] = { ramp: L.ramp.includes("ink") ? L.ramp : ["ink", ...L.ramp], cell: L.id && /wall|cliff|peak|spire|keep|shel|ruin|arch|cave/.test(L.id) ? 9 : 7, stretch: /floor|ground|plain|bank|field|valley|dune|crest|near|marsh|ridge/.test(L.id || "") ? [2, .6] : [.8, 1.3], value: .02, gain: .6, lipMin: .45, crack: .12, ...(o.rock || {})[L.id] };
  let n = 0; const layers = sc.layers.map((L) => {
    if (L.kind !== "mist") return L; n++;
    const [ax, ay, aw, ah] = L.area, ramp = [...new Set([...(L.into || []).slice(-3), L.tint])].slice(-4);
    return smokeOf(calm, `mist${n}`, [Math.max(0, ax), Math.max(0, ay - 6), Math.min(sc.w, aw), ah + 12], { scale: [40, 11], ramp, threshold: .52, profile: [0, .5, 1], light: [0, -1], lit: .6, speed: [n % 2 ? 1 : 2, 0], seed: 300 + n });
  });
  if (o.haze) extra.push(smokeOf(calm, "hazeAuto", o.haze.area, { scale: [46, 10], ramp: o.haze.ramp, threshold: .52, profile: [0, .5, 1], light: o.haze.light || [0, -1], lit: .6, speed: [1, 0], seed: 333 }));
  let s2 = { ...sc, layers };
  if (extra.length) { const at = s2.layers.findIndex((L) => L.id === o.haze.after); s2.layers.splice(at < 0 ? 1 : at + 1, 0, ...extra); }
  if (o.palette) s2.palette = { ...s2.palette, ...o.palette };
  s2 = yield* paintMasses(s2, spec);
  return s2;
}
const autoUpgrade = (o = {}) => function* (seq, calm) { return yield* upgrade(seq, Object.fromEntries(Object.keys(seq.scenes).map((n) => [n, function* (sc) { return yield* autoScene(sc, calm, typeof o === "function" ? o(n, sc) : o); }]))); };
const AUTO = f({
  earthApato: autoUpgrade({ haze: { area: [0, 196, 180, 50], ramp: ["sk2", "sk3", "sk4"], after: "canopy" } }),
  pachy: autoUpgrade(), ankylo: autoUpgrade(), machineQueen: autoUpgrade(), kingCobra: autoUpgrade(), sunTitan: autoUpgrade(), mimicEye: autoUpgrade(),
  unfolder: autoUpgrade(), belfry: autoUpgrade(), gnomon: autoUpgrade(), lodestarKeel: autoUpgrade(), errata: autoUpgrade(), stormwheel: autoUpgrade(),
  sidelong: autoUpgrade(), nanobotKnight: autoUpgrade(), psychicCrystal: autoUpgrade(), voidWalker: autoUpgrade({ keep: ["body", "cap", "base", "cables"] }),
});

// ------------------------------------------------------------------ painted bodies for the auto-repainted scenes
// A generic heavy quadruped laid out facing right, feet on y 0 at the origin (scaled by K): body masses, a neck and head,
// legs with knee masses, a tail. `o` shapes it: { len, hgt, belly, neck: [[x, y]...], head: [rx, ry], snout, tail: [[x, y]...] }.
function quadParts(o, K, origin, mats, phase = 0, walk = 0) {
  const R = rig(origin), P = (x, y) => [x * K, y * K], c = (a, b, r, m, z0 = 0, z1 = z0) => R.c([...P(...a), z0], [...P(...b), z1], r.map((v) => v * K), m), e = (q, r, m, z = 0, rot = 0) => R.e([...P(...q), z], r.map((v) => v * K), m, rot);
  const top = -o.leg, legs = [[o.fx, "far", -6, Math.PI], [o.hx, "far", -6, 0], [o.fx + 3, "hide", 8, 0], [o.hx + 3, "hide", 8, Math.PI]];
  const leg = ([x, m, z, ph]) => { const sw = Math.sin(phase * Math.PI * 2 + ph) * o.leg * .22 * walk; e([x, top + 2, z], [o.lr * 1.5, o.lr * 1.7, o.lr], m); c([x, top + 3], [x + sw * .5, top * .45], [o.lr, o.lr * .85], m, z + 1); c([x + sw * .5, top * .45], [x + sw, -1], [o.lr * .85, o.lr * .8], m, z + 1); e([x + sw + 1, -1, z + 2], [o.lr * 1.05, 1.6, o.lr * .7], m); };
  leg(legs[0]); leg(legs[1]);
  if (o.tail) R.chain(o.tail.map(([x, y]) => P(x, y)), o.tr * K, 1.2 * K, "hide", -2, -4);
  e([0, top - o.bh * .6, 0], [o.len, o.bh, o.bh * .9], "hide"); e([o.hx, top - o.bh * .6, 1], [o.bh * .9, o.bh * 1.05, o.bh * .85], "hide"); e([o.fx, top - o.bh * .55, 2], [o.bh * .85, o.bh, o.bh * .85], "hide");
  if (o.back) o.back(R, P, c, e, top);
  leg(legs[2]); leg(legs[3]);
  if (o.neck) R.chain(o.neck.map(([x, y]) => P(x, y)), o.nr[0] * K, o.nr[1] * K, "hide", 4, 8);
  if (o.headFn) o.headFn(R, P, c, e, top);
  return R.P;
}
const BEAST_LIGHT = (rim, key, x = {}) => backlight(rim, key, { keyK: .5, line: 9, ...x });
function* paintQuad(o, K, origin, size, mats, light, seed, still) {
  const frames = { stand: [paintBody(quadParts(o, K, origin, mats), { w: size[0], h: size[1], mats, light, seed })] }; yield;
  if (!still) { frames.walk = []; for (const ph of [0, .25, .5, .75]) { frames.walk.push(paintBody(quadParts(o, K, origin, mats, ph, 1), { w: size[0], h: size[1], mats, light, seed })); yield; } }
  return bodyActor((q) => q, frames, origin, { idleFps: 6 });
}
// The Earth Apato (apato-render): a green sauropod, a long neck held high, a mossy back, a whip tail; at dawn in haze.
const APATO_MATS = f({ hide: { ramp: ["ink", "ap0", "ap0", "ap1", "ap2", "ap3"], tex: "wrinkle", rim: "su" }, far: { ramp: ["ink", "ink", "ap0", "ap1", "ap2"], tex: "wrinkle", rim: "sk4" }, moss: { ramp: ["ap0", "ap1", "rt", "sl"], tex: "skin", rim: "su" }, eye: { ramp: ["sl", "sl", "su"], emit: .8 } });
const APATO = f({ leg: 22, lr: 5.5, len: 26, bh: 13, fx: 16, hx: -18, tr: 6, tail: [[-30, -36], [-50, -32], [-70, -24], [-88, -16]], neck: [[22, -40], [32, -60], [38, -82], [40, -100]], nr: [7, 4],
  back: (R, P, c, e, top) => { [-14, -4, 6, 16].forEach((x) => e([x, top - 24, 10], [6, 2.6, 3], "moss")); },
  headFn: (R, P, c, e) => { e([44, -103, 10], [7, 4, 4], "hide", .2); e([47, -105, 14], [1, .8, .6], "eye"); c([40, -100], [43, -109], [1.4, .4], "moss", 6); } });
// The Ancient Ankylosaurus (ankylo-render): a low, broad tan armoured beast, its back studded with pale knobs, a bony club
// on its tail, a short horned head.
const ANKY_MATS = f({ hide: { ramp: ["ink", "ak0", "ak0", "ak1", "ak2", "ak3"], tex: "scales", rim: "sk4" }, far: { ramp: ["ink", "ink", "ak0", "ak1", "ak2"], tex: "scales", rim: "sk3" }, stud: { ramp: ["ak1", "ak2", "ak3", "bs"], spec: .08, glint: "bs", rim: "sk4" }, eye: { ramp: ["ink", "ink"] } });
const ANKY = f({ leg: 11, lr: 4.5, len: 30, bh: 11, fx: 18, hx: -18, tr: 6, tail: [[-30, -18], [-46, -14], [-62, -10]],
  back: (R, P, c, e, top) => { for (let i = 0; i < 14; i++) { const x = -28 + (i % 7) * 9 + (i > 6 ? 4 : 0), y = top - (i > 6 ? 18 : 12) - Math.cos(x / 30) * 4; e([x, y, 12], [2.6, 2.2, 2.4], "stud"); } e([-64, -10, 2], [6, 4.5, 4], "stud"); },
  headFn: (R, P, c, e, top) => { e([34, top - 6, 8], [8, 6, 6], "hide"); c([30, top - 10], [26, top - 16], [1.8, .3], "stud", 10); c([36, top - 10], [40, top - 15], [1.6, .3], "stud", 10); e([38, top - 8, 13], [1, .8, .6], "eye"); } });
function* apatoPainted(seq, calm) {
  const spr = yield* paintQuad(APATO, 1.15, [100, 150], [200, 160], APATO_MATS, BEAST_LIGHT([-.9, -.35], [-.5, -.4, .5]), 9811, true);
  return yield* upgrade(seq, { dawn: function* (sc) {
    const s2 = yield* autoScene(sc, calm, { haze: { area: [0, 196, 180, 50], ramp: ["sk2", "sk3", "sk4"], after: "canopy" } });
    return edit(s2, { replace: { apato: { id: "apato", kind: "image", sprite: spr, keys: vecKeys(layerOf(sc, "apato"), 1.15, [{ t: 0, pose: "stand" }]), area: [0, 40, 180, 200] } } });
  } });
}
function* ankyPainted(seq, calm) {
  const spr = yield* paintQuad(ANKY, 1.9, [130, 80], [220, 100], ANKY_MATS, BEAST_LIGHT([.8, -.6], [.4, -.6, .5]), 9821, true);
  return yield* upgrade(seq, { gorge: function* (sc) {
    const s2 = yield* autoScene(sc, calm, { haze: { area: [0, 210, 180, 50], ramp: ["sk2", "sk3", "rk3"], after: "walls" } });
    return edit(s2, { replace: { anky: { id: "anky", kind: "image", sprite: spr, keys: vecKeys(layerOf(sc, "anky"), 1.9, [{ t: 0, pose: "stand" }]), area: [0, 130, 180, 150] } } });
  } });
}
// The Sun Titan (sun-titan-render.ts): a great lion of the dunes, tawny-orange, its mane a ragged ruff of flame, its face
// blazing like the sun, a flame at its tail's tip. It climbs the dune crest at night.
const SUN_MATS = f({ hide: { ramp: ["ink", "ln0", "ln0", "ln1", "ln2", "ln3"], tex: "fur", rim: "or0" }, far: { ramp: ["ink", "ink", "ln0", "ln1", "ln2"], tex: "fur", rim: "ln2" }, mane: { ramp: ["mn1", "rd", "mn", "ln2", "or0"], tex: "fur", emit: .3, rim: "or1" }, face: { ramp: ["or0", "or1", "or2"], emit: .9 }, flame: { ramp: ["rd", "mn", "or0", "or1"], emit: .7 } });
const SUN = f({ leg: 20, lr: 4.6, len: 22, bh: 9, fx: 14, hx: -16, tr: 2.4, tail: [[-24, -26], [-34, -32], [-40, -44], [-44, -54]],
  // pass 2: a lion's build, not a box: a deep chest and heavy shoulders, the waist tucked up, round hard haunches
  back: (R, P, c, e, top) => { e([-44, -56, 4], [4, 5, 3], "flame"); e([12, top - 7, 6], [10, 11, 9], "hide", 6, -.2); e([16, top - 15, 5], [9, 7, 8], "hide", 5, .3);
    e([-15, top - 10, 5], [9.5, 10, 9], "hide", 5, .15); e([-2, top - 4, 2], [12, 4, 6], "far", 2); },
  // the flame mane (pass 2): tongues of fire rising from round the blazing face in three layers, each licking out and
  // then up in an S, deep red behind, orange in the middle, gold-tipped in front; longest over the crown and nape
  headFn: (R, P, c, e, top) => { const hx = 22, hy = top - 22;
    const tongue = (a, L, r0, z, m) => { const ox = Math.cos(a), oy = Math.sin(a), b = [hx + ox * 6, hy + oy * 6], m1 = [b[0] + ox * L * .35, b[1] + oy * L * .35 - L * .12], m2 = [m1[0] + ox * L * .15 - L * .06, m1[1] - L * .3], t = [m2[0] + L * .1, m2[1] - L * .22];
      c(b, m1, [r0, r0 * .8], m, z, z - 1); c(m1, m2, [r0 * .8, r0 * .5], m, z - 1, z - 2); c(m2, t, [r0 * .5, .3], m, z - 2, z - 3); };
    for (let i = 0; i < 13; i++) { const a = -Math.PI + i / 12 * TAU_3 * 1.05 - .1; tongue(a, 20 + Math.max(0, -Math.sin(a)) * 12 + (i % 3) * 3, 3.6, 2, "mane"); }
    for (let i = 0; i < 11; i++) { const a = -Math.PI + (i + .5) / 11 * TAU_3; tongue(a, 15 + Math.max(0, -Math.sin(a)) * 9 + (i % 2) * 3, 3, 7, "flame"); }
    for (let i = 0; i < 7; i++) { const a = -2.6 + i / 6 * 2.4; tongue(a, 10 + (i % 2) * 3, 2.4, 11, "flame"); }
    e([24, top - 21, 16], [9, 8.5, 8], "face"); } });
const TAU_3 = Math.PI * 2;
function* sunPainted(seq, calm) {
  const spr = yield* paintQuad(SUN, 1.6, [110, 140], [220, 160], SUN_MATS, BEAST_LIGHT([.8, -.5], [.6, -.3, .6], { keyK: .55 }), 9831, true);
  return yield* upgrade(seq, { dunes: function* (sc) {
    const s2 = yield* autoScene(sc, calm, { haze: { area: [0, 200, 180, 60], ramp: ["sk2", "sk3", "du3"], after: "crest" } });
    s2.layers = s2.layers.map((L) => L.kind === "glow" && L.only && L.only.includes("sun") ? { ...L, into: [...new Set([...L.into, "ln1", "ln2"])] } : L);
    return edit(s2, { replace: { sun: { id: "sun", kind: "image", sprite: spr, keys: vecKeys(layerOf(sc, "sun"), 1.6, [{ t: 0, pose: "stand" }]), area: [0, 60, 180, 220] } } });
  } });
}
// The Pachydomus (pachy-render): green bipeds with a heavy yellow dome, rimmed by the red sunset; two of them charge and clash.
const PACHY_MATS = f({ hide: { ramp: ["ink", "pc0", "pc0", "pc1", "pc2", "gy"], tex: "scales", rim: "sk4" }, far: { ramp: ["ink", "ink", "pc0", "pc1", "pc2"], tex: "scales", rim: "sk3" }, dome: { ramp: ["st", "kn", "dm", "dm", "su"], spec: .08, glint: "su", rim: "su" }, knob: { ramp: ["st", "kn", "gy"], rim: "sk4" }, eye: { ramp: ["ink", "ink"] } });
function pachyParts(lean = 0) {
  const R = rig([80, 90]), K = 1.9, P = (x, y) => [x * K, y * K], c = (a, b, r, m, z0 = 0, z1 = z0) => R.c([...P(...a), z0], [...P(...b), z1], r.map((v) => v * K), m), e = (q, r, m, z = 0, rot = 0) => R.e([...P(...q), z], r.map((v) => v * K), m, rot);
  c([-6, -18], [-10, -1], [3.4, 2.4], "far", -5); R.chain([P(-10, -26), P(-26, -28), P(-40, -24)], 4 * K, 1 * K, "hide", -2, -3);
  e([0, -26 + lean * 4, 0], [14, 8, 8], "hide"); e([-6, -22, 4], [6, 8, 5], "hide"); c([-6, -18], [-2, -1], [3.6, 2.6], "hide", 8); c([8, -24], [12, -18], [1.4, 1], "hide", 8);
  c([10, -28 + lean * 6], [16, -32 + lean * 10], [5, 4], "hide", 4); e([20, -32 + lean * 10, 6], [6, 4.4, 5], "hide"); e([20, -37 + lean * 10, 8], [6.4, 4.6, 5], "dome");
  [-2, 2, 6].forEach((dx) => e([14 + dx, -40 + lean * 10, 6], [1.4, 1.2, 1], "knob")); e([22, -32 + lean * 10, 11], [.8, .6, .5], "eye");
  return R.P;
}
function* pachyPainted(seq, calm) {
  const light = BEAST_LIGHT([.6, -.8], [.3, -.6, .5]), fr = { stand: [paintBody(pachyParts(0), { w: 160, h: 110, mats: PACHY_MATS, light, seed: 9841 })] }; yield;
  fr.butt = [paintBody(pachyParts(1), { w: 160, h: 110, mats: PACHY_MATS, light, seed: 9841 })]; yield;
  const spr = bodyActor((q) => q, fr, [80, 90]);
  return yield* upgrade(seq, { ridge: function* (sc) {
    const s2 = yield* autoScene(sc, calm, { haze: { area: [0, 186, 180, 40], ramp: ["sk2", "sk3", "sk4"], after: "ridge" } });
    const A = layerOf(sc, "pA"), Bl = layerOf(sc, "pB");
    return edit(s2, { replace: { pA: { id: "pA", kind: "image", sprite: spr, keys: vecKeys(A, 1.9, calm ? [{ t: 0, pose: "stand" }] : [{ t: 0, pose: "stand" }, { t: 2.6, pose: "butt" }, { t: 3.6, pose: "stand" }]), area: A.area },
      pB: { id: "pB", kind: "image", sprite: spr, keys: vecKeys(Bl, 1.9, calm ? [{ t: 0, pose: "stand", flip: true }] : [{ t: 0, pose: "stand", flip: true }, { t: 2.6, pose: "butt" }, { t: 3.6, pose: "stand" }]), area: Bl.area } } });
  } });
}

// ------------------------------------------------------------------ the Lodestar Keel, the walking citadel (both Keel scenes)
// As the game draws it (lodestar-keel-render.ts drawKeel; Tim: "a walking upside-down continent-citadel on robot strider legs"):
// an inverted island of basalt strata narrowing to a point, amber windows and copper pipes in its underworks, the lodestone eye
// at its tip; a bronze girdle; on top a pale deck and rim wall, white towers with cyan glass spires, a tall central spire with
// its cyan beacon, gardens of round trees and the striped fairground launcher; six long dark strider legs, knees high above
// the girdle, orange joints and yellow hazard bands, walking in tripods. Seen from far off, vast; lit from above by the night.
const KEEL_COLS = f({ kb0: "#3a2414", kb1: "#7a4a22", kb2: "#d29a52", kg0: "#1c2026", kg1: "#3e464f", kg2: "#8a96a2", kj: "#d18e3e", kh: "#f0b838",
  kw0: "#8a949e", kw1: "#dde3e8", kc0: "#2a8ca6", kc1: "#58e6ff", kc2: "#c4fcff", ka: "#ffbf5a", kt: "#3c7a34", kr: "#4e463f", kr1: "#7a6e62" });
const STRIDER_MATS = f({
  rock: { ramp: ["ink", "kr", "kr", "kr1", "kw0"], tex: "stone", rim: "kc2" },
  bronze: { ramp: ["kb0", "kb0", "kb1", "kb2"], tex: "metal", spec: .06, glint: "kc2", rim: "kb2" },
  leg: { ramp: ["ink", "kg0", "kg0", "kg1", "kg2"], tex: "metal", spec: .05, glint: "kc2", rim: "kg2" },
  joint: { ramp: ["kb0", "kj", "kh"], spec: .1, glint: "kh" },
  hazard: { ramp: ["kj", "kh", "kh"] },
  stone: { ramp: ["kr", "kw0", "kw0", "kw1", "kw1"], tex: "plate", rim: "kc2" },
  glass: { ramp: ["kc0", "kc1", "kc2"], emit: .45, spec: .2, glint: "kc2" },
  beacon: { ramp: ["kc1", "kc2", "kc2"], emit: .95 },
  window: { ramp: ["kj", "ka", "ka"], emit: .9 },
  tree: { ramp: ["ink", "kt", "kt"], tex: "fur" },
  eye: { ramp: ["ink", "kg0", "kc0", "kc1"], emit: .4, spec: .2, glint: "kc2" },
  red: { ramp: ["pn", "pn", "kw1"] },
});
function keelStriderParts(step = 0) {
  const R = rig([100, 212]);
  // the legs: hips on the girdle, knees high and out, feet walking in two tripods
  const hips = [[-22, 1], [-38, 1], [-48, -1], [22, -1], [38, 1], [48, 1]], feet = [-44, -74, -96, 44, 74, 96];
  hips.forEach(([hx, side], i) => { const far = i % 2 === 1, z = far ? -26 : 26, tri = (i % 2 === 0) === (step % 2 === 0), lift = tri ? 6 : 0, fx = feet[i] + (tri ? Math.sign(feet[i]) * -4 : 2) * (step ? 1 : 0);
    const knee = [hx * 1.6 + Math.sign(hx) * 10, -150 - lift * .3];
    R.c([hx, -112, z], [knee[0], knee[1], z], [3.2, 2.6], "leg"); R.e([knee[0], knee[1], z + 3], [3.4, 3.4, 3], "joint"); R.e([hx, -112, z + 3], [3, 3, 3], "joint");
    R.c([knee[0], knee[1], z], [fx, -2 - lift, z], [2.4, 1.6], "leg"); R.c([knee[0] + (fx - knee[0]) * .62, knee[1] + (-2 - knee[1]) * .62, z + 2], [knee[0] + (fx - knee[0]) * .68, knee[1] + (-2 - knee[1]) * .68, z + 2], [2.4, 2.2], "hazard");
    R.e([fx, -1 - lift, z + 2], [4, 1.4, 2], "leg"); void side; });
  // the hull: basalt strata narrowing to its point, amber windows and copper pipes, the lodestone eye at the tip
  for (let k = 0; k < 7; k++) { const y = -114 + k * 8.5, rx = 52 * Math.pow(1 - k / 7.4, .85); R.e([0, y, 0], [rx, 6, rx * .5], "rock"); }
  for (let k = 1; k < 5; k++) { const y = -110 + k * 8.5, rx = 52 * Math.pow(1 - k / 7.4, .85); for (let j = -3; j <= 3; j++) if ((j + k) % 2 === 0) R.e([j * rx * .26, y, rx * .5 + 2], [1.2, 1.4, 1], "window"); R.c([-rx * .6, y + 2, rx * .45], [rx * .6, y + 2, rx * .45], [.6, .6], "bronze"); }
  R.e([0, -60, 6], [5, 5, 4], "eye"); R.c([0, -56, 4], [0, -48, 4], [2.4, .3], "rock");
  // the girdle and the deck with its rim wall, merlons along the front
  R.e([0, -116, 0], [54, 5, 28], "bronze"); R.e([0, -121, 0], [51, 8.5, 26], "stone");
  for (let j = -6; j <= 6; j++) R.P.push({ k: "box", c: [100 + j * 7.4, 212 - 119 + Math.abs(j) * .35, 30], s: [1.6, 1.8, 2], m: "stone", bev: .8 });
  // the citadel: towers with glass spires, the central spire and its beacon, domes, trees, the striped fairground launcher
  [[-34, 5, 22], [-20, 4, 28], [-6, 4.5, 18], [14, 5, 24], [30, 4, 30], [40, 3.5, 16]].forEach(([x, r, hgt], i) => { const z = 8 + (i % 3) * 5; R.P.push({ k: "cyl", c: [100 + x, 212 - 122 - hgt, 212 - 122], r, z, m: "stone" }); R.c([x, -122 - hgt, z + r], [x, -122 - hgt - r * 2.2, z + r], [r, .3], "glass"); });
  R.c([0, -124, 14], [0, -186, 14], [7, 1.2], "stone"); R.e([0, -164, 22], [4, 2.2, 3], "beacon"); R.c([0, -186, 16], [0, -196, 16], [.7, .3], "glass");
  [[-26, -126], [-12, -124], [22, -125]].forEach(([x, y]) => R.e([x, y, 30], [3.4, 2.4, 3], "tree"));
  R.P.push({ k: "box", c: [100 + 26, 212 - 127, 32], s: [4, 2.6, 2], m: "red", bev: .6 });
  return R.P;
}
function* keelStriderSprite(calm) {
  const light = backlight([0, -1], [-.4, -.6, .6], { keyK: .65, amb: .06, rough: .15, line: 6 }), fr = { walk: [] };
  for (const st of calm ? [0] : [0, 1]) { fr.walk.push(paintBody(keelStriderParts(st), { w: 200, h: 216, mats: STRIDER_MATS, light, seed: 8312 })); yield; }
  return bodyActor((q) => q, fr, [100, 212], { idleFps: 2 });
}
function* littleKeelStrider(seq, calm) {
  const spr = yield* keelStriderSprite(calm);
  return yield* upgrade(seq, { night: function* (sc) {
    sc = { ...sc, palette: { ...sc.palette, ...KEEL_COLS } };
    const s2 = yield* autoScene(sc, calm, { haze: { area: [0, 200, 180, 60], ramp: ["sk1", "sk2", "sk3"], after: "hill" } });
    // the Keel far off on the hill, vast, the fireworks launched from its deck and the jetpack fliers round it
    return edit(s2, { replace: { keel: { id: "keel", kind: "image", sprite: spr, keys: [{ t: 0, x: 90, y: 252, scale: .78, pose: "walk" }], area: [0, 60, 180, 200] } } });
  } });
}
function* lodestarKeelStrider(seq, calm) {
  const spr = yield* keelStriderSprite(calm);
  return yield* upgrade(seq, { valley: function* (sc) {
    sc = { ...sc, palette: { ...sc.palette, ...KEEL_COLS, pn: "#e8413a" } };
    const s2 = yield* autoScene(sc, calm, { haze: { area: [0, 220, 180, 60], ramp: ["sk2", "sk3", "sk4"], after: "far" } });
    const L = layerOf(sc, "keel"), K = (L.keys || []).map((k) => ({ t: k.t, x: k.x, y: 280, scale: .72, pose: "walk" }));
    return edit(s2, { replace: { keel: { id: "keel", kind: "image", sprite: spr, keys: K.length ? K : [{ t: 0, x: 92, y: 280, scale: .72, pose: "walk" }], area: [0, 40, 180, 250] } } });
  } });
}

// ================================================================== pass 4: sculpted beasts (Tim, 2026-12-31)
// Tim: the dinosaurs, the Triceratops forms, the Sun Titan, Lumenlynx, the Hodback and the Lynx Engine "look like shit":
// choppy, lumpy, stacked tubes. Each is rebuilt as ONE sculpted body (capture-scene-paint.ts sculpt groups: the parts of a
// group melt together with fillets, the light runs across them without seams, the hide raised in relief by `bump`), on a
// real skeleton: hip and shoulder masses, thighs that flow into the flank, knees, ankles, feet, a neck carrying the head.
// The far legs are their own group, a step darker and behind. Each scene is built whole: dusk, night or storm, three
// depth planes, dark framing, mist and cloud always drifting.
// A sculpt rig: parts laid out facing right with feet on y 0 at the origin, scaled by K, placed at `o` in the frame.
function sculptRig(o, K = 1) {
  const P = [], X = (x) => o[0] + x * K, Y = (y) => o[1] + y * K;
  const R = {
    P, K,
    c: (a, b, r0, r1, m, sg = 1, z0 = a[2] ?? 0, z1 = b[2] ?? z0, x = {}) => P.push({ k: "cap", a: [X(a[0]), Y(a[1]), z0 * K], b: [X(b[0]), Y(b[1]), z1 * K], r: [r0 * K, r1 * K], m, sg, ...x }),
    e: (c, r, m, rot = 0, sg = 1, x = {}) => P.push({ k: "ell", c: [X(c[0]), Y(c[1]), (c[2] ?? 0) * K], r: r.map((v) => v * K), m, rot, sg, ...x }),
    // a tube through [x, y, r, z] points, each span a capsule (one smooth limb, neck or tail)
    tube: (pts, m, sg = 1, x = {}) => { for (let i = 0; i + 1 < pts.length; i++) { const A = pts[i], B = pts[i + 1]; R.c([A[0], A[1]], [B[0], B[1]], A[2], B[2], m, sg, A[3] ?? 0, B[3] ?? 0, x); } },
    mem: (pts, z, m, x = {}) => P.push({ k: "mem", pts: pts.map(([a, b]) => [X(a), Y(b)]), z: z * K, m, ...x, ...(x.veins ? { veins: x.veins.map((v) => [X(v[0]), Y(v[1]), X(v[2]), Y(v[3])]) } : {}), ...(x.hub ? { hub: [X(x.hub[0]), Y(x.hub[1])] } : {}) }),
    box: (c, s, m, rot = 0, bev = 1.2, x = {}) => P.push({ k: "box", c: [X(c[0]), Y(c[1]), (c[2] ?? 0) * K], s: s.map((v) => v * K), m, rot, bev: bev * K, ...x }),
  };
  return R;
}
// Turn a point about a pivot (radians, + is clockwise on screen: y is down).
const turn = (p, q, a) => { const dx = p[0] - q[0], dy = p[1] - q[1], c = Math.cos(a), s = Math.sin(a); return [q[0] + dx * c - dy * s, q[1] + dx * s + dy * c, p[2]]; };
// A walking leg: hip (or shoulder) at `top`, swinging by `sw` (radians) and lifting its foot by `lift`; joints [knee, ankle, foot]
// as offsets from the hip, bending the knee as it lifts.
function legPts(top, joints, sw, lift = 0) {
  const pts = [top]; let prev = top;
  joints.forEach(([dx, dy, r], i) => { const q = turn([top[0] + dx, top[1] + dy], top, sw); const k = (i + 1) / joints.length; pts.push([q[0] + lift * .4 * (i === 0 ? 1 : 0), q[1] - lift * k, r]); prev = q; });
  void prev; return pts;
}

// ------------------------------------------------------------------ the Triceratops, sculpted (Beast Hotel forms and the trail cam)
// Faithful to triceratops-render.ts: yellow hide with darker stripes over the back, a pale belly, the orange shield frill with
// darker spots and pale rim knobs, ivory brow horns, a short nose horn, a dark hooked beak. Its forms differ in build, not only
// in size: the hatchling all head and belly on short legs, its horns nubs; the adolescent long-legged and lean, its frill half
// grown and its brow horns curving UP and back as a young one's do; the grown one massive, high-hipped, its frill a great
// shield and its brow horns long and forward.
const TRI4 = f({
  // [body length, hip height, body depth, leg length, head scale, frill radius, brow horn, horn curl up, neck lift]
  0: { len: .62, hip: .9, deep: .86, leg: 1, head: 1.5, frill: .5, horn: .14, curl: 0, lift: 9 },
  1: { len: .92, hip: 1, deep: .78, leg: 1.22, head: 1.18, frill: .74, horn: .55, curl: 1, lift: 4 },
  2: { len: 1, hip: 1, deep: 1, leg: 1, head: 1.25, frill: 1, horn: 1, curl: 0, lift: 0 },
});
const TRI4_MATS = f({
  hide: { ramp: ["ink", "t0", "t1", "t2", "t3", "t4"], tex: "beast", texK: .45, bump: 2.4, rim: "t4" },
  belly: { ramp: ["ink", "t0", "t1", "t2", "t3", "be"], tex: "beast", texK: .35, bump: 2, rim: "rm" },
  far: { ramp: ["ink", "ink", "t0", "t1", "t2"], tex: "beast", texK: .3, bump: 1.6, rim: "t1" },
  frill: { ramp: ["f0", "f1", "f2", "f3", "f4"], tex: "skin", texK: .6, bump: 1.4, rim: "rm" },
  spot: { ramp: ["f0", "f1", "f2"], tex: "skin", texK: .4 },
  knob: { ramp: ["t1", "h1", "h2", "be"], spec: .06, glint: "rm", rim: "rm" },
  horn: { ramp: ["h0", "h1", "h2", "h3"], tex: "bark", texK: .5, spec: .05, glint: "rm", rim: "rm" },
  beak: { ramp: ["ink", "bk", "bk", "h1"], spec: .05, glint: "h2", rim: "h1" },
  eye: { ramp: ["ink", "ink", "bk", "ey"], spec: .25, glint: "rm" },
  mouth: { ramp: ["ink", "ink", "ink", "bk"] },
});
function triSculpt(k, { head = 0, phase = 0, walk = 0, jaw = 0, breath = 0 } = {}, o = [0, 0], K = 1) {
  const T = TRI4[k], R = sculptRig(o, K), L = 36 * T.leg * T.hip, hipY = -L, D = 13 * T.deep, len = 30 * T.len;
  const hip = [-len * .72, hipY], sh = [len * .62, hipY + 7 * T.hip], ph = phase * Math.PI * 2;
  const sw = (p0) => Math.sin(ph + p0) * .38 * walk, lf = (p0) => Math.max(0, Math.cos(ph + p0)) * 4 * walk * T.leg;
  // legs: hind thigh, shin, foot; fore upper arm, forearm, hand (columnar, a little sprawl at the elbow)
  const limb = (top, s, l, m, sg, z, J, rr, mass, foot) => { const H = -top[1], P = legPts(top, J.map(([dx, fy], i) => [dx, H * fy, rr[i + 1]]), s, l);
    R.e([top[0] + mass[3], top[1] + mass[4], z], [mass[0], mass[1], mass[2]], m, mass[5], sg);
    R.tube(P.map((q, i) => [q[0], q[1], rr[i] * Math.max(.85, T.deep), z + 1]), m, sg);
    const f2 = P[P.length - 1]; R.e([f2[0] + 2, -foot[1] * .9 - l * .3, z + 1], [foot[0], foot[1], foot[2]], m, 0, sg); };
  const hind = (top, s, l, m, sg, z) => limb(top, s, l, m, sg, z, [[2.5 * T.leg, .5], [-1.5 * T.leg, .86], [1, 1]], [8, 6.4, 5, 5.2], [11 * T.deep, 14 * T.deep, 10, -1, 6, -.15], [7, 2.8, 5]);
  const fore = (top, s, l, m, sg, z) => limb(top, s, l, m, sg, z, [[2, .5], [1, .86], [2.5, 1]], [7, 5.6, 4.6, 4.8], [9 * T.deep, 11 * T.deep, 9, 0, 5, .2], [6, 2.6, 4.5]);
  // the far pair first (their own sculpt group, behind and darker)
  hind([hip[0] + 9, hip[1] + 6, -12], sw(Math.PI), lf(Math.PI), "far", 2, -12); fore([sh[0] + 7, sh[1] + 6, -12], sw(0), lf(0), "far", 2, -12);
  // the trunk: high hips, the back falling to the shoulders, a deep barrel, the belly slung low
  const bob = Math.abs(Math.sin(ph)) * walk * .8, by = hipY + 7 + bob;
  R.e([hip[0], hipY + 3 + bob, 0], [15 * T.deep, 13 * T.deep, 15], "hide", .1);
  R.e([(hip[0] + sh[0]) / 2, by - 2 + breath * .4, 2], [len * .95 + 6, D, 16 * T.deep], "hide", .06);
  R.e([sh[0] - 2, sh[1] + 4 + bob, 2], [13 * T.deep, 13 * T.deep, 14], "hide", -.1);
  R.e([(hip[0] + sh[0]) / 2 + 4, by + D * .5, 6], [len * .8, D * .48, 11 * T.deep], "belly", .04);
  // the tail: thick at the root, tapering, carried off the ground
  R.tube([[hip[0] - 4, hipY + 4, 11 * T.deep, 0], [hip[0] - 20 * T.len, hipY + 8, 7 * T.deep, -2], [hip[0] - 36 * T.len, hipY + 15, 3.6, -3], [hip[0] - 48 * T.len, hipY + 22, 1.2, -4]], "hide");
  hind([hip[0] + 1, hip[1] + 4, 8], sw(0), lf(0), "hide", 1, 8); fore([sh[0] + 1, sh[1] + 5, 8], sw(Math.PI), lf(Math.PI), "hide", 1, 8);
  // the neck and the great head, turned by `head` about the neck's root (negative lifts it)
  const nk = [sh[0] + 6, sh[1] - 2 - T.lift], hs = T.head, a = head - T.lift * .03, Hd = (x, y) => turn([nk[0] + x * hs, nk[1] + y * hs], nk, a);
  const hc = (p, q, r0, r1, m, z0, z1 = z0, sg = 1) => { const A = Hd(...p), B = Hd(...q); R.c(A, B, r0 * hs, r1 * hs, m, sg, z0, z1); };
  const he = (p, r, m, z, rot = 0, sg = 1) => { const A = Hd(...p); R.e([A[0], A[1], z], r.map((v) => v * hs), m, rot + a, sg); };
  R.c([sh[0] - 2, sh[1] + 2], Hd(7, 2), 12 * T.deep, 9 * hs, "hide", 1, 4, 6);
  // the frill: a domed shield rising up and back from the skull over the neck, its rim knobbed, spots on its face
  const fr = 16.5 * T.frill * hs, fc = Hd(6 - 2 * T.frill, -4 - 8 * T.frill), fa = -.7 + a;
  R.e([fc[0], fc[1], 5], [fr * .72, fr, 4], "frill", fa, 0);
  for (let i = 0; i < 12; i++) { const t = -Math.PI * .92 + i / 11 * Math.PI * 1.25, cx = Math.cos(t) * fr * .72, cy = Math.sin(t) * fr, rx = cx * Math.cos(fa) - cy * Math.sin(fa), ry = cx * Math.sin(fa) + cy * Math.cos(fa);
    const kr = 1.6 + 1.1 * T.frill; R.e([fc[0] + rx, fc[1] + ry, 6], [kr, kr, 2], "knob", 0, 0); }
  [[-.25, -.4, .3], [.18, -.6, .2], [-.4, .1, .2], [.1, -.1, .14]].forEach(([u, v, r]) => { const cx = u * fr, cy = v * fr, rx = cx * Math.cos(fa) - cy * Math.sin(fa), ry = cx * Math.sin(fa) + cy * Math.cos(fa); R.e([fc[0] + rx, fc[1] + ry, 9], [r * fr, r * fr * .8, 1], "spot", fa, 0); });
  // the skull (its own group: a crisp jaw line against the neck), the long snout, the hooked beak and the lower jaw
  he([13, 1], [13, 10.5, 9], "hide", 12, .12, 3); he([9, 8], [8, 6.5, 7], "hide", 14, 0, 3); hc([18, 3], [31, 8], 8.6, 5.4, "hide", 14, 14, 3);
  hc([30, 7], [37, 15], 5.2, 1.4, "beak", 15, 15, 0);
  // pass 5: the jaw hinges from the back of the skull and swings down, short and deep, its beak tip turned up under the
  // hooked upper beak; the mouth dark between (no flat duck's bill)
  const jE = turn([26, 14.5], [13, 11], jaw * .38), jB = turn([30, 13.4], [13, 11], jaw * .38);
  if (jaw > .1) hc([16, 11.5], [(jE[0] + 29) / 2, (jE[1] + 10) / 2], 3.4, 2.4, "mouth", 10, 10, 0);
  hc([14, 12], [jE[0], jE[1]], 6, 3.4, "hide", 11, 12, 3); hc([jE[0] - 1, jE[1]], [jB[0], jB[1]], 3, 1.1, "beak", 12, 12, 0);
  // horns: the nose horn, then the brow horns (the far one first, in shadow)
  hc([28, 3], [30 + 2 * T.horn, -2 - 5 * T.horn], 3, .6, "horn", 19, 19, 0);
  const brow = (z, dz, dx) => { const b0 = [15 + dx, -5], up = T.curl, L1 = 17 * T.horn + 3;
    const m1 = [b0[0] + L1 * (.5 - up * .4), b0[1] - L1 * (.62 + up * .3)], tip = [b0[0] + L1 * (1.2 - up * 1.05), b0[1] - L1 * (.88 + up * .3)];
    hc(b0, m1, 3.6, 2.4, "horn", z, z + dz, 0); hc(m1, tip, 2.4, .4, "horn", z + dz, z + dz, 0); };
  brow(7, 1, 3); brow(21, 1, 0);
  he([19, -1], [1.9, 1.7, 1.6], "eye", 23, 0, 0); he([19, -3.4], [3.6, 1.3, 2], "hide", 22, -.2, 0);
  return R.P;
}
// Debug hooks for the render tools (the scratchpad's body sandbox): name -> { paint(pose), palette }.
export const SCULPT_DEBUG = {};
const TRI4_PAL = f({ ink: "#140c14", t0: "#3a2420", t1: "#6e4424", t2: "#a8702c", t3: "#d8a436", t4: "#f4d258", be: "#f6e6a4", rm: "#fff0b8",
  f0: "#4a1c18", f1: "#8c3418", f2: "#cc6224", f3: "#ee9038", f4: "#f8b858", h0: "#4e4238", h1: "#8e806a", h2: "#d2c6a4", h3: "#f4ecd2", bk: "#2e1c14", ey: "#ffd24a" });
for (const k of [0, 1, 2]) SCULPT_DEBUG[`tri${k}`] = { palette: TRI4_PAL, parts: (pose = {}) => triSculpt(k, pose, [96, 150], 1.6), paint: (pose = {}, light = backlight([.8, -.5], [.4, -.6, .6], { keyK: .7, amb: .08, rough: .2 })) => paintBody(triSculpt(k, pose, [96, 150], 1.6), { w: 220, h: 170, mats: TRI4_MATS, light, seed: 8410 }) };
// ------------------------------------------------------------------ the pass 4 scene kit
// Paint a creature's poses (a generator: it yields after each frame) into an image sprite anchored at its feet.
function* sculptSprite(make, poses, { w, h, o, mats, light, seed, fps = 6 }) {
  const fr = {};
  for (const [name, list] of Object.entries(poses)) { fr[name] = []; for (const pose of list) { fr[name].push(paintBody(make(pose, o), { w, h, mats, light, seed })); yield; } }
  return bodyActor((q) => q, fr, o, { idleFps: fps });
}
// Rock painted into one static sprite layer: [[points, paintRock options], ...].
function* rockLayer(id, W, H, list) { const g = blank(W, H); for (const [pts, o] of list) { paintRock(g, W, H, pts, o); yield; } return gridSprite(id, g, W, H); }
// The walk cycle's four frames.
const WALK4 = f([0, .25, .5, .75]);
const walkPoses = (extra = {}) => WALK4.map((phase) => ({ phase, walk: 1, ...extra }));
// The scene's keys for a creature that walks in and stops, then strikes poses: [t, x, y, pose?] rows.
const keysOf = (rows) => rows.map(([t, x, y, pose, more]) => ({ t, ...(x == null ? {} : { x, y }), ...(pose ? { pose } : {}), ...(more || {}) }));
// A soft rim of light on a creature from a light source (the glow filter on its edge pixels only).
const rimGlow = (only, x, y, tint, into, amounts = [.35, .6], r = 200) => ({ kind: "glow", x, y, r, squash: 1, tint, amounts, into, only, edgeOnly: true, rim: 2, falloff: .5 });

// The grown one on the headland at sunset, a storm gathering: he climbs into the light, stops on the crest, lifts his head
// high and bellows; the wind combs the grass, cloud boils overhead, haze crawls through the valley below.
const TRI_SKY = f({ s0: "#120c24", s1: "#2a1838", s2: "#5a2440", s3: "#9a3a3a", s4: "#d8663a", s5: "#f6a44a", su: "#fff0c0", c0: "#1e1428", c1: "#3a2034", c2: "#6a3038", c3: "#b4503a", r0: "#1a1018", r1: "#2c1c22", r2: "#4a2c2a", r3: "#7a4430", r4: "#b46a3a", g0: "#1a140e", g1: "#3a2a14", g2: "#7a5a24", g3: "#c49a40", fz0: "#3a2440", fz1: "#5a3448", fz2: "#8a4a4a" });
function* tricBigScene(seq, calm) {
  const W = 180, H = 320, light = backlight([.9, -.45], [.5, -.5, .45], { keyK: .42, amb: .03, rimK: 1.5, rough: .25 });
  const make = (pose, o) => triSculpt(2, pose, o, .98);
  const poses = calm ? { bellow: [{ head: -.6, jaw: .7 }] } : { walk: walkPoses({ head: .06 }), stand: [{ head: -.05 }], lift: [{ head: -.45 }], bellow: [{ head: -.72, jaw: 1, breath: 1 }] };
  const tri = yield* sculptSprite(make, poses, { w: 176, h: 118, o: [80, 113], mats: TRI4_MATS, light, seed: 8410, fps: 7 });
  const far = yield* rockLayer("far", W, H, [
    [[[-4, 214], [20, 204], [44, 208], [70, 196], [96, 204], [118, 200], [150, 190], [184, 198], [184, 240], [-4, 240]], { ramp: ["fz0", "fz1", "fz2", "c3"], cell: 6, stretch: [1.6, .7], key: [.6, -.5, .5], value: .25, gain: .45, lip: "s4", lipW: 1, lipMin: .45, seed: 401 }]]);
  const head = yield* rockLayer("headland", W, H, [
    [[[-4, 262], [14, 252], [34, 240], [56, 228], [78, 220], [100, 216], [124, 217], [146, 222], [164, 230], [184, 236], [184, 330], [-4, 330]], { ramp: ["ink", "r0", "r1", "r2", "r3", "r4"], cell: 7, stretch: [1.8, .6], key: [.7, -.6, .4], value: -.08, gain: .5, lip: "s5", lipW: 1, lipMin: .3, crack: .12, seed: 402, fade: [222, 300, .7], light: [{ x: 146, y: 206, r: 70, sx: 1.4, sy: .5, k: .35 }] }]]);
  const near = yield* rockLayer("near", W, H, [
    [[[-4, 270], [10, 274], [22, 288], [34, 300], [52, 306], [70, 312], [96, 316], [120, 314], [150, 306], [184, 300], [184, 330], [-4, 330]], { ramp: ["ink", "ink", "r0", "r1"], cell: 6, stretch: [1.4, .8], key: [.6, -.6, .5], value: 0, gain: .35, lip: null, seed: 403 }],
    [[[-4, 150], [3, 158], [5, 176], [9, 196], [7, 214], [12, 236], [10, 262], [18, 290], [-4, 330]], { ramp: ["ink", "ink", "r0", "r1", "r2"], cell: 5, stretch: [.6, 1.6], key: [.9, -.2, .4], value: 0, gain: .55, lip: "r3", lipW: 1, lipMin: .3, seed: 404 }]]);
  const K = calm ? keysOf([[0, 80, 219, "bellow"]]) : keysOf([[0, 6, 250, "walk"], [3.0, 80, 219], [3.1, null, null, "stand"], [3.6, null, null, "lift"], [4.1, null, null, "bellow"], [6.2, null, null, "lift"]]);
  const sc = {
    id: "tricHeadland", w: W, h: H, period: 8, still: .3, seed: 8430, palette: { ...TRI_SKY, ...TRI4_PAL, tx: "#fff4dc" },
    layers: [
      { id: "sky", kind: "sky", stops: [[0, "s0"], [50, "s1"], [110, "s2"], [150, "s3"], [182, "s4"], [204, "s5"]] },
      { kind: "disc", x: 146, y: 198, r: 20, ramp: ["s5", "su"], texture: 0, light: [0, -1] },
      { kind: "glow", x: 146, y: 198, r: 150, squash: 1.1, tint: "su", amounts: [.15, .3, .45], into: ["s2", "s3", "s4", "s5", "c2", "c3"], only: ["sky", "storm"], falloff: 1.3 },
      smokeOf(calm, "storm", [0, 0, W, 150], { scale: [64, 24], ramp: ["c0", "c1", "c2", "c3"], rim: "s5", rimAt: .5, threshold: .44, profile: [0, .35, 1.3], light: [.4, 1], lit: .75, speed: [2, 0], warpSpeed: [-1, 1], seed: 431 }),
      smokeOf(calm, "cloudLow", [0, 150, W, 44], { scale: [56, 9], ramp: ["c1", "c2", "c3", "s4"], threshold: .55, profile: [0, .5, 1], light: [.5, 1], lit: .6, speed: [-1, 0], seed: 432 }),
      far,
      smokeOf(calm, "valley", [0, 200, W, 44], { scale: [44, 9], ramp: ["fz1", "fz2", "c3"], threshold: .5, profile: [0, .5, 1], light: [.6, -1], lit: .6, speed: [3, 0], seed: 433 }),
      head,
      { id: "grass", kind: "grass", line: [[-4, 260], [34, 240], [78, 221], [124, 218], [184, 236]], depth: 14, count: 220, h: [2, 8], ramp: ["g0", "g1", "g2"], near: ["ink", "g0", "g1"], bias: 1.4, wind: { k: 2, wave: 60, amp: calm ? 0 : 3 }, seed: 434 },
      { id: "tri", kind: "image", sprite: tri, keys: K, area: [0, 100, W, 160] },
      rimGlow(["tri", "grass"], 146, 198, "s5", ["t1", "t2", "t3", "f1", "f2", "h1", "g1", "g2", "r2", "r3"], [.3, .55], 160),
      smokeOf(calm, "spume", [0, 236, W, 50], { scale: [34, 8], ramp: ["r1", "r2", "fz1"], threshold: .6, profile: [0, .5, 1], light: [.6, -1], lit: .5, speed: [4, 0], seed: 435 }),
      near,
      { kind: "particles", area: [0, 120, W, 160], count: calm ? 0 : 18, drift: [26, -6], wobble: 4, bob: 2, ramp: ["s4", "s5"], cycles: 1, spread: 2, seed: 436 },
    ],
  };
  const dur = 7600;
  return seqOf("tricBig", "Your Triceratops, Grown", { sc }, [{ scene: "sc", duration: dur, transition: { kind: "fade", duration: 800 }, camera: "still", key: calm ? 2000 : 4600,
    ...(calm ? {} : { camera: { from: [0, 0], to: [0, 0], shake: .8, shakeAt: [4100, 4600] } }), captions: [nameCaption("Your Triceratops, Grown", [dur - 3000, dur], 296)] }]);
}
SCULPT_DEBUG.tricBig = tricBigScene;
// The adolescent at dusk in a river's shallows: long in the leg and lean, frill half grown, brow horns still curling up.
// He wades in against the low sun, stops mid-stream, tosses his head left and right and looks up the river; the water
// breaks round his legs, mist crawls over the far bank, the reeds in front sway.
const TRI_RIVER = f({ s0: "#141a30", s1: "#2a2a48", s2: "#5a3a5a", s3: "#a25a5a", s4: "#e8945a", s5: "#ffd08a", su: "#fff4d0", w0: "#0e1424", w1: "#1e2a40", w2: "#3e4a62", w3: "#8a7a80", w4: "#f0c08a",
  b0: "#0c1018", b1: "#182030", b2: "#2a3448", b3: "#4a5468", m0: "#3a3a58", m1: "#6a5a70", m2: "#a07a80" });
function* tricYoungScene(seq, calm) {
  const W = 180, H = 320, light = backlight([.95, -.2], [.4, -.6, .5], { keyK: .45, amb: .04, rimK: 2.4, rough: .2 });
  const make = (pose, o) => triSculpt(1, pose, o, .96);
  const poses = calm ? { stand: [{ head: -.1 }] } : { walk: walkPoses({ head: .1 }), stand: [{ head: 0 }], tossL: [{ head: .25 }], tossR: [{ head: -.32, jaw: .4 }], up: [{ head: -.18 }] };
  const tri = yield* sculptSprite(make, poses, { w: 168, h: 126, o: [78, 122], mats: TRI4_MATS, light, seed: 8411, fps: 9 });
  const far = yield* rockLayer("far", W, H, [
    [[[-4, 178], [12, 170], [30, 172], [46, 160], [64, 166], [84, 158], [110, 168], [132, 164], [156, 172], [184, 168], [184, 196], [-4, 196]], { ramp: ["b1", "b2", "b3", "m1"], cell: 5, stretch: [1, 1.2], key: [.8, -.4, .4], value: .2, gain: .4, lip: "s4", lipW: 1, lipMin: .5, seed: 411 }]]);
  // conifer silhouettes on the far bank, and the near bank's black reeds
  const reeds = blank(W, H); [[-2, 330, 70, 21], [16, 334, 54, 23], [150, 336, 64, 25], [176, 330, 74, 27], [128, 344, 40, 29]].forEach(([x, y, sz, sd]) => paintFern(reeds, W, H, x, y, sz, ["ink", "ink", "b0", "b1"], sd)); yield;
  const K = calm ? keysOf([[0, 84, 276, "stand"]]) : keysOf([[0, -60, 282, "walk"], [2.6, 78, 276], [2.7, null, null, "stand"], [3.2, null, null, "tossL"], [3.55, null, null, "tossR"], [3.9, null, null, "tossL"], [4.2, null, null, "up"], [6.4, null, null, "stand"]]);
  const sc = {
    id: "tricRiver", w: W, h: H, period: 6, still: .3, seed: 8431, palette: { ...TRI_RIVER, ...TRI4_PAL, ink: "#0a0a12", tx: "#fff4dc" },
    layers: [
      { id: "sky", kind: "sky", stops: [[0, "s0"], [60, "s1"], [110, "s2"], [146, "s3"], [166, "s4"], [180, "s5"]] },
      { kind: "disc", x: 132, y: 172, r: 13, ramp: ["s5", "su"], texture: 0, light: [0, -1] },
      { kind: "glow", x: 132, y: 172, r: 140, squash: 1.2, tint: "su", amounts: [.15, .3, .45], into: ["s2", "s3", "s4", "s5", "m1", "m2"], only: ["sky", "clouds"], falloff: 1.3 },
      smokeOf(calm, "clouds", [0, 20, W, 140], { scale: [70, 14], ramp: ["s1", "s2", "m1", "s3"], rim: "s4", rimAt: .5, threshold: .5, profile: [0, .4, 1], light: [.4, 1], lit: .6, speed: [1, 0], seed: 441 }),
      far,
      smokeOf(calm, "bankMist", [0, 170, W, 34], { scale: [44, 7], ramp: ["m0", "m1", "m2"], threshold: .5, profile: [0, .5, 1], light: [.8, -1], lit: .6, speed: [2, 0], seed: 442 }),
      { id: "river", kind: "sea", area: [0, 194, W, 126], ramp: ["w0", "w1", "w2", "w3"], cycles: calm ? 0 : 2, streak: [20, 5], value: [.42, .3], chop: .6, glint: { x: 132, w0: 3, w1: 40, ramp: ["w3", "w4", "su"] } },
      { id: "tri", kind: "image", sprite: tri, keys: K, area: [0, 140, W, 130] },
      rimGlow(["tri"], 132, 172, "s5", ["t1", "t2", "t3", "f1", "f2", "h1", "h2"], [.35, .6], 170),
      { id: "shallows", kind: "sea", area: [0, 268, W, 52], ramp: ["w0", "w1", "w2", "w3"], cycles: calm ? 0 : 2, streak: [16, 4], value: [.4, .3], chop: .7, glint: { x: 132, w0: 14, w1: 44, ramp: ["w3", "w4", "su"] } },
      smokeOf(calm, "riverMist", [0, 250, W, 40], { scale: [40, 8], ramp: ["w2", "m0", "m1"], threshold: .58, profile: [0, .5, 1], light: [.8, -1], lit: .6, speed: [3, 0], seed: 443 }),
      { kind: "particles", area: [40, 240, 100, 36], count: calm ? 0 : 14, drift: [6, -14], wobble: 3, bob: 2, ramp: ["w3", "w4"], cycles: 2, spread: 2, seed: 444 },
      gridSprite("reeds", reeds, W, H),
    ],
  };
  const dur = 6800;
  return seqOf("tricYoung", "Your Triceratops Grows", { sc }, [{ scene: "sc", duration: dur, transition: { kind: "fade", duration: 800 }, camera: "still", key: calm ? 2000 : 3400, captions: [nameCaption("Your Triceratops Grows", [dur - 3000, dur], 296)] }]);
}
// The hatchling at dawn on the forest's edge: all head and belly, nub horns, a frill like a collar. It steps out of the
// ferns into the first light, stops, sniffs the air and calls; far behind it in the mist its mother's great shape walks on.
const TRI_DAWN = f({ s0: "#1a2038", s1: "#3a3a58", s2: "#7a5a6a", s3: "#c08470", s4: "#f0b880", su: "#fff2cc", m0: "#4a4a62", m1: "#7a6a7a", m2: "#b4948a", m3: "#e0c0a0",
  g0: "#0e140e", g1: "#1c2818", g2: "#34442a", g3: "#5a6a3a", b0: "#121418", b1: "#22262c", b2: "#3a3a40" });
const SIL_MATS = (names, ramp, rim) => f(Object.fromEntries(names.map((n) => [n, { ramp, rim }])));
function* tricBabyScene(seq, calm) {
  const W = 180, H = 320, light = backlight([-.95, -.3], [-.4, -.6, .55], { keyK: .55, amb: .07, rimK: 1.25, rough: .2 });
  const make = (pose, o) => triSculpt(0, pose, o, 1.05);
  const poses = calm ? { stand: [{ head: -.1 }] } : { walk: walkPoses({ head: .12 }), stand: [{ head: .05 }], sniff: [{ head: .3 }], call: [{ head: -.3, jaw: 1 }] };
  const baby = yield* sculptSprite(make, poses, { w: 140, h: 104, o: [56, 100], mats: TRI4_MATS, light, seed: 8412, fps: 8 });
  const mom = yield* sculptSprite((pose, o) => triSculpt(2, pose, o, .66), calm ? { stand: [{ head: .05 }] } : { walk: walkPoses({ head: .08 }) }, { w: 110, h: 76, o: [52, 72], mats: SIL_MATS(Object.keys(TRI4_MATS), ["b1", "b1", "b2", "m0"], "m1"), light: backlight([-.9, -.4], [-.4, -.6, .5], { keyK: .3, rough: .3 }), seed: 8413, fps: 5 });
  const hills = yield* rockLayer("hills", W, H, [
    [[[-4, 204], [24, 196], [52, 200], [80, 190], [110, 198], [140, 192], [184, 200], [184, 252], [-4, 252]], { ramp: ["m0", "m1", "m2"], cell: 6, stretch: [1.8, .6], key: [-.8, -.5, .4], value: .3, gain: .35, lip: "s4", lipW: 1, lipMin: .55, seed: 451 }]]);
  const trees = blank(W, H); [[-6, 300, 250, .02, 22], [16, 290, 190, -.03, 16], [168, 298, 240, -.02, 22], [186, 300, 200, .03, 18]].forEach(([x, y, h2, lean, cr], i) => paintTree(trees, W, H, [x, y, h2, lean, cr], { bark: ["ink", "b0", "b1"], leaf: i < 4 ? ["ink", "g0", "g1"] : ["m0", "m1", "m1"], key: [-.8, -.4, .4], seed: 460 + i, leafLip: i < 4 ? "g2" : "m2" })); yield;
  const ground = yield* rockLayer("ground", W, H, [
    [[[-4, 244], [30, 240], [70, 244], [110, 240], [150, 244], [184, 240], [184, 330], [-4, 330]], { ramp: ["ink", "g0", "g1", "g2", "g3"], cell: 6, stretch: [2, .5], key: [-.8, -.6, .3], value: .05, gain: .55, lip: "g2", lipW: 1, lipMin: .7, moss: "g3", mossK: .6, seed: 452, fade: [250, 320, .6] }]]);
  const ferns = blank(W, H); [[2, 328, 70, 1], [36, 334, 46, 5], [146, 334, 64, 9], [180, 326, 56, 13], [100, 346, 30, 17]].forEach(([x, y, sz, sd]) => paintFern(ferns, W, H, x, y, sz, ["ink", "ink", "g0", "g1"], sd)); yield;
  const K = calm ? keysOf([[0, 92, 276, "stand"]]) : keysOf([[0, 210, 278, "walk", { flip: true }], [2.8, 96, 276], [2.9, null, null, "stand", { flip: true }], [3.4, null, null, "sniff"], [4.1, null, null, "call"], [4.9, null, null, "stand"]]);
  const MK = calm ? keysOf([[0, 70, 218, "stand"]]) : keysOf([[0, 30, 218, "walk"], [7, 116, 217]]);
  const sc = {
    id: "tricDawn", w: W, h: H, period: 8, still: .3, seed: 8432, palette: { ...TRI_DAWN, ...TRI4_PAL, ink: "#080a0c", tx: "#fff4dc" },
    layers: [
      { id: "sky", kind: "sky", stops: [[0, "s0"], [70, "s1"], [130, "s2"], [176, "s3"], [200, "s4"]] },
      { kind: "disc", x: 40, y: 198, r: 15, ramp: ["s4", "su"], texture: 0, light: [0, -1] },
      { kind: "glow", x: 40, y: 198, r: 150, squash: 1.1, tint: "su", amounts: [.15, .3, .45], into: ["s1", "s2", "s3", "s4", "m1", "m2", "m3"], only: ["sky", "clouds", "hills"], falloff: 1.3 },
      smokeOf(calm, "clouds", [0, 30, W, 130], { scale: [64, 14], ramp: ["s1", "s2", "m1", "s3"], rim: "s4", rimAt: .5, threshold: .5, profile: [0, .4, 1], light: [-.4, 1], lit: .6, speed: [1, 0], seed: 451 }),
      hills,
      { id: "mom", kind: "image", sprite: mom, keys: MK, area: [0, 150, W, 70] },
      smokeOf(calm, "mistFar", [0, 206, W, 34], { scale: [46, 8], ramp: ["m1", "m2", "m3"], threshold: .5, profile: [0, .5, 1], light: [-.8, -1], lit: .6, speed: [1, 0], seed: 452 }),
      ground, gridSprite("trees", trees, W, H),
      { id: "baby", kind: "image", sprite: baby, keys: K, area: [0, 170, W, 112] },
      rimGlow(["baby"], 40, 198, "s4", ["t1", "t2", "t3", "f1", "f2", "h1"], [.2, .4], 150),
      smokeOf(calm, "mistNear", [0, 262, W, 40], { scale: [32, 8], ramp: ["m0", "m1", "m2"], threshold: .62, profile: [0, .5, 1], light: [-.8, -1], lit: .6, speed: [3, 0], seed: 453 }),
      gridSprite("ferns", ferns, W, H),
      { kind: "particles", area: [0, 160, W, 120], count: calm ? 0 : 16, drift: [6, -4], wobble: 5, bob: 3, ramp: ["s4", "su"], cycles: 1, spread: 1, seed: 454 },
    ],
  };
  const dur = 7000;
  return seqOf("tricBaby", "Your Triceratops", { sc }, [{ scene: "sc", duration: dur, transition: { kind: "fade", duration: 800 }, camera: "still", key: calm ? 2000 : 4300, captions: [nameCaption("Your Triceratops", [dur - 3000, dur], 296)] }]);
}
// The wild Triceratops: found footage from a trail camera in a fern valley at night, the world grey-green in its infrared
// flash, fading to black with distance. A herd plods past in the dark; one comes up to the lens, its great head filling the
// frame in its own colours, lit flat by the flash; it snorts, the picture jolts, it turns away. The camera's stamp.
const CAM4 = f({ ink: "#020402", g0: "#050c06", g1: "#0a180c", g2: "#142a16", g3: "#22442a", g4: "#3a6e3c", g5: "#62a05a", g6: "#a6dc90", tx: "#c8f4b0" });
function* triCamScene(seq, calm) {
  const W = 180, H = 320, flash = { key: [-.15, -.25, .95], keyK: .85, amb: .1, fill: .1, wrap: .35, gamma: 1.25, rim: [0, -1], rimK: .4, outline: "ink" };
  const herdMats = SIL_MATS(Object.keys(TRI4_MATS), ["g1", "g2", "g3", "g4"], "g5");
  const herd = yield* sculptSprite((pose, o) => triSculpt(2, pose, o, .5), calm ? { stand: [{}] } : { walk: walkPoses() }, { w: 84, h: 56, o: [40, 54], mats: herdMats, light: { ...flash, keyK: .6, rim: [.3, -1], rimK: 1.2 }, seed: 8414, fps: 5 });
  const nearPoses = calm ? { stand: [{ head: .1 }] } : { stand: [{ head: .1 }], sniff: [{ head: .24, jaw: .2 }], look: [{ head: -.04 }] };
  const near = yield* sculptSprite((pose, o) => triSculpt(2, pose, o, 1.8), nearPoses, { w: 220, h: 196, o: [40, 192], mats: TRI4_MATS, light: flash, seed: 8415, fps: 4 });
  const ground = yield* rockLayer("ground", W, H, [
    [[[-4, 196], [30, 186], [60, 194], [96, 180], [130, 190], [184, 182], [184, 232], [-4, 232]], { ramp: ["g0", "g1", "g2"], cell: 5, key: [0, -.8, .5], value: .15, gain: .45, lip: null, seed: 471 }],
    [[[-4, 230], [60, 226], [120, 232], [184, 226], [184, 330], [-4, 330]], { ramp: ["g1", "g2", "g3", "g4"], cell: 6, stretch: [2, .5], key: [0, -.8, .5], value: .2, gain: .55, lip: null, seed: 472, fade: [226, 330, -.6] }]]);
  const ferns = blank(W, H); [[-4, 330, 90, 3], [30, 338, 60, 7], [150, 336, 80, 11], [184, 326, 70, 15], [110, 344, 44, 19]].forEach(([x, y, sz, sd]) => paintFern(ferns, W, H, x, y, sz, ["g2", "g3", "g4", "g5"], sd)); yield;
  const trees = blank(W, H); [[14, 236, 210, .03, 18, 0], [168, 232, 230, -.02, 20, 1], [52, 200, 120, 0, 10, 2], [128, 196, 110, .02, 9, 3]].forEach(([x, y, h2, lean, cr, i]) => paintTree(trees, W, H, [x, y, h2, lean, cr], { bark: i < 2 ? ["g1", "g2", "g3"] : ["g0", "g1"], leaf: i < 2 ? ["g1", "g2", "g3", "g4"] : ["g0", "g1", "g2"], key: [0, -.4, .9], seed: 490 + i })); yield;
  // pass 5: the canopy hangs into the top of the frame, fronds and a bough close to the lens (painted as ferns, then hung)
  const hang = blank(W, H); [[-6, 326, 150, 23], [40, 322, 110, 29], [100, 330, 120, 31], [176, 324, 160, 37], [150, 330, 80, 41]].forEach(([x, y, sz, sd]) => paintFern(hang, W, H, x, y, sz, ["g1", "g2", "g3", "g4"], sd));
  const canopy = blank(W, H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) canopy[y * W + x] = hang[(H - 1 - y) * W + x];
  for (let x = 0; x < 120; x++) { const yb = 26 + x * .2 + Math.sin(x / 9) * 2, th = 7 - x * .04; for (let y = Math.floor(yb - th); y <= yb + th; y++) if (y >= 0) canopy[y * W + x] = y < yb - th * .4 ? "g3" : y > yb + th * .5 ? "g0" : "g1"; }
  yield;
  // the lens's dark corners
  const vig = blank(W, H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const u = (x + .5 - W / 2) / (W * .62), v = (y + .5 - H / 2) / (H * .6), d = u * u + v * v; if (d > 1 || (d > .9 && vnoise(x / 1.5, y / 1.5, 481) < (d - .9) * 10)) vig[y * W + x] = "ink"; } yield;
  const walker = (id, x0, x1, t0, t1, y) => ({ id, kind: "image", sprite: herd, keys: calm ? [{ t: 0, x: (x0 + x1) / 2, y, pose: "stand" }] : [{ t: 0, x: x0, y, pose: "walk" }, { t: t0, x: x0 }, { t: t1, x: x1 }], area: [0, 150, W, 100] });
  const nk = calm ? [{ t: 0, x: -12, y: 300, pose: "stand" }] : [{ t: 0, x: -240, y: 300, pose: "stand" }, { t: 3.4, x: -240, y: 300 }, { t: 4.6, x: -24, y: 298 }, { t: 4.9, pose: "sniff" }, { t: 5.3, pose: "look" }, { t: 5.6, pose: "sniff" }, { t: 5.7, x: -12, y: 302 }, { t: 6.1, pose: "stand" }, { t: 7.4, x: 240, y: 300 }];
  const fern = {
    id: "camFern4", w: W, h: H, period: 4, still: .3, seed: 9602, palette: { ...CAM4, ...TRI4_PAL, ink: "#020402" },
    layers: [
      { id: "sky", kind: "sky", stops: [[0, "g0"], [150, "g1"], [196, "g2"]] },
      smokeOf(calm, "fog", [0, 150, W, 60], { scale: [50, 10], ramp: ["g1", "g2", "g3"], threshold: .5, profile: [0, .5, 1], light: [0, -1], lit: .5, speed: [1, 0], seed: 473 }),
      ground, gridSprite("trees", trees, W, H),
      walker("far1", -60, 240, .3, 6.5, 214), walker("far2", -100, 230, 1.2, 7.8, 226),
      smokeOf(calm, "mist", [0, 214, W, 40], { scale: [36, 8], ramp: ["g2", "g3", "g4"], threshold: .56, profile: [0, .5, 1], light: [0, -1], lit: .5, speed: [2, 0], seed: 474 }),
      { id: "ferns", kind: "grass", line: [[-4, 262], [W + 4, 260]], depth: 50, count: 240, h: [6, 22], ramp: ["g2", "g3", "g4"], near: ["g1", "g2", "g3"], bias: 1.2, wind: { k: 2, wave: 60, amp: calm ? 0 : 2 }, seed: 475 },
      { id: "near", kind: "image", sprite: near, keys: nk, area: [0, 100, W, 220] },
      gridSprite("fernsNear", ferns, W, H),
      gridSprite("canopy", canopy, W, H),
      { kind: "particles", area: [0, 0, W, H], count: calm ? 0 : 60, drift: [0, 0], wobble: 1, ramp: ["g3", "g5"], cycles: 6, spread: 4, seed: 476 },
      gridSprite("vignette", vig, W, H),
    ],
  };
  const stamp = { text: "CAM 03   02:47", at: [0, 7000], x: 52, y: 12, style: "stamp" };
  const out = seqOf("triceratops", "The Triceratops", { fern }, [
    { scene: "fern", duration: 7600, transition: { kind: "fade", duration: 600 }, camera: calm ? "still" : { from: [0, 0], to: [0, 0], shake: 2, shakeAt: [5400, 5900] }, key: calm ? 3000 : 5000, captions: [stamp, nameCaption("The Triceratops", [5000, 7600], 296)] },
  ], { color: "tx", shadow: "ink" });
  out.captionStyles.stamp = { color: "tx", shadow: "ink", band: 0, track: 1 };
  return out;
}
// ------------------------------------------------------------------ the five dinosaurs, sculpted
// A leg on a sculpt rig: from `top` (hip or shoulder) through joints [dx, fraction of the height to the ground, radius] to a foot
// on the ground; a mass at the top ([rx, ry, rz, dx, dy, rot]) that melts into the flank, a foot ([rx, ry, rz]); swung by `s`
// (radians) with the foot lifted by `l`.
// One continuous tail (pass 5, Tim: no visible joints): a Catmull-Rom spline through the control points, swept densely in one
// sculpt group, its radius tapering smoothly from r0 at the root to r1 at the tip (`mats` [[from k, material], ...] for a
// tail whose tip darkens). Returns the samples, their unit tangents and radii, for ridges and the tip's tuft or fan.
function sweptTail(R, ctrl, r0, r1, mats, z0 = -2, z1 = -3, n = 30, sg = 1) {
  const C = [ctrl[0], ...ctrl, ctrl[ctrl.length - 1]], segs = ctrl.length - 1, pts = [], tan = [], rad = [];
  const cr = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  for (let i = 0; i <= n; i++) { const u = i / n * segs, j = Math.min(segs - 1, Math.floor(u)), t = u - j, P0 = C[j], P1 = C[j + 1], P2 = C[j + 2], P3 = C[j + 3];
    pts.push([cr(P0[0], P1[0], P2[0], P3[0], t), cr(P0[1], P1[1], P2[1], P3[1], t)]); const k = i / n; rad.push(typeof r0 === "function" ? r0(k) : r1 + (r0 - r1) * Math.pow(1 - k, 1.15)); }
  for (let i = 0; i <= n; i++) { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; tan.push([dx / l, dy / l]); }
  const matAt = (k) => { let m = mats[0][1]; for (const [from, mm] of mats) if (k >= from) m = mm; return m; };
  for (let i = 0; i < n; i++) { const k = (i + .5) / n; R.c(pts[i], pts[i + 1], rad[i], rad[i + 1], matAt(k), sg, z0 + (z1 - z0) * i / n, z0 + (z1 - z0) * (i + 1) / n); }
  return { pts, tan, rad, n };
}
function limb(R, top, J, rr, mass, foot, s, l, m, sg, z) {
  const Hh = -top[1], P = legPts(top, J.map(([dx, fy], i) => [dx, Hh * fy, rr[i + 1]]), s, l);
  if (mass) R.e([top[0] + mass[3], top[1] + mass[4], z], [mass[0], mass[1], mass[2]], m, mass[5], sg);
  R.tube(P.map((q, i) => [q[0], q[1], rr[i], z + 1]), m, sg);
  const f2 = P[P.length - 1]; if (foot) R.e([f2[0] + foot[3], -foot[1] * .9 - l * .3, z + 1], [foot[0], foot[1], foot[2]], m, 0, sg);
  return P;
}
// Points along a chain, for laying plates, studs or sail spines: [x, y] at fraction k.
const chainAt = (pts, k) => along(pts, Math.max(0, Math.min(1, k)));
const gait = (phase, walk, amp = .38, liftK = 4) => { const ph = phase * Math.PI * 2; return { sw: (p0) => Math.sin(ph + p0) * amp * walk, lf: (p0) => Math.max(0, Math.cos(ph + p0)) * liftK * walk, bob: Math.abs(Math.sin(ph)) * walk }; };

// The Wild Stegosaurus (stego-render): a blue hide over a darker back, a pale belly, two rows of tall kite plates in pale
// blue with darker hearts, a small low head, high hips, short forelegs, a spiked tail of four pale spikes.
const STEGO4_MATS = f({
  hide: { ramp: ["ink", "b0", "b1", "b2", "b3", "b4"], tex: "beast", texK: .4, bump: 2.2, rim: "rm" },
  belly: { ramp: ["ink", "b0", "b1", "b2", "b3", "bl"], tex: "beast", texK: .3, bump: 1.8, rim: "rm" },
  far: { ramp: ["ink", "ink", "b0", "b1", "b2"], tex: "beast", texK: .3, bump: 1.4, rim: "b2" },
  plate: { ramp: ["b1", "p0", "p1", "p2", "p3"], tex: "skin", texK: .5, vein: "b2", trans: .15, rim: "rm" },
  plateFar: { ramp: ["ink", "b0", "b1", "p0", "p1"], tex: "skin", texK: .4, vein: "b1", rim: "p1" },
  spike: { ramp: ["b1", "p1", "p2", "p3"], spec: .06, glint: "rm", rim: "rm" },
  eye: { ramp: ["ink", "ink", "ey"], spec: .2, glint: "rm" },
});
function stegoSculpt({ phase = 0, walk = 0, head = 0, tail = 0 } = {}, o = [0, 0], K = 1) {
  const R = sculptRig(o, K), g = gait(phase, walk, .34, 3.5), hipY = -40, shY = -27, hip = [-14, hipY], sh = [18, shY];
  const hindJ = [[3, .48], [-3, .86], [1, 1]], foreJ = [[1, .5], [1, .88], [2, 1]];
  limb(R, [hip[0] + 8, hipY + 6], hindJ, [8, 6.4, 4.6, 4.8], [11, 14, 10, -1, 4, -.15], [6.5, 2.6, 4.5, 2], g.sw(Math.PI), g.lf(Math.PI), "far", 2, -12);
  limb(R, [sh[0] + 6, shY + 6], foreJ, [6, 5, 4, 4.2], [8, 9, 8, 0, 3, .2], [5.5, 2.4, 4, 2], g.sw(0), g.lf(0), "far", 2, -12);
  // the tail first (it passes behind the hip), then the arched trunk
  // pass 5 (Tim: "his back looks broken"): ONE trunk swept along a smooth, symmetrical crescent from the neck over the high hip
  // down the tail, its girth swelling to the hips and tapering both ways, so the back is a single unbroken arc
  const by = g.bob * .8, prof = [[0, 7.5], [.14, 12], [.28, 15.5], [.42, 17], [.56, 12.5], [.74, 6], [1, 1.6]];
  const radAt = (k) => { for (let i = 1; i < prof.length; i++) if (k <= prof[i][0]) { const [k0, r0] = prof[i - 1], [k1, r1] = prof[i], t = (k - k0) / (k1 - k0), u = t * t * (3 - 2 * t); return r0 + (r1 - r0) * u; } return 1.6; };
  const TR = sweptTail(R, [[sh[0] + 8, shY + 2 + by], [sh[0] - 4, shY - 6 + by], [-2, -43 + by], [hip[0], hipY - 6 + by], [hip[0] - 22, hipY + 1 + tail * 2], [hip[0] - 44, hipY + 9 + tail * 4], [hip[0] - 64, hipY + 16 + tail * 6]], radAt, 0, [[0, "hide"]], 2, -3, 40);
  R.e([0, -26 + by, 7], [22, 7, 10], "belly", .2);
  const dorsal = TR.pts.map(([x, y], i) => { const [tx, ty] = TR.tan[i]; return [x - ty * TR.rad[i] * .92, y + tx * TR.rad[i] * .92]; });
  limb(R, [hip[0] + 2, hipY + 4], hindJ, [9, 7, 5, 5.2], [12, 15, 10, -1, 4, -.15], [7, 2.8, 5, 2], g.sw(0), g.lf(0), "hide", 1, 8);
  limb(R, [sh[0] + 1, shY + 5], foreJ, [6.5, 5.4, 4.4, 4.6], [8.5, 10, 9, 0, 3, .2], [6, 2.6, 4.5, 2], g.sw(Math.PI), g.lf(Math.PI), "hide", 1, 8);
  // the neck held low and the small head
  const nk = [sh[0] + 8, shY + 2], a = head, Hd = (x, y) => turn([nk[0] + x, nk[1] + y], nk, a);
  R.c([sh[0], shY], Hd(10, 4), 10, 6.5, "hide", 1, 4, 6); R.c(Hd(10, 4), Hd(20, 8), 6.5, 5, "hide", 1, 6, 7);
  const hc = Hd(25, 9); R.e([hc[0], hc[1], 8], [7, 4.6, 5], "hide", .2 + a, 3); const sn = Hd(31, 11); R.e([sn[0], sn[1], 8], [4.6, 3.2, 4], "hide", .3 + a, 3);
  const ey = Hd(25, 7.6); R.e([ey[0], ey[1], 13], [1.2, 1, 1], "eye", 0, 0);
  // the plates: two staggered rows along the spine, tallest over the hips, small at the neck and down the tail
  // the plates follow the arc in a regular progression: largest over the hips, smaller towards neck and tail, two rows alternating
  const spine = dorsal.slice(2, Math.round(dorsal.length * .84));
  for (const row of [0, 1]) for (let i = 0; i < 9; i++) {
    const k = (i + .25 + row * .5) / 9.5, [x, y] = chainAt(spine, k), hk = .42 / .84 - 2 / 40, sz = .32 + .88 * Math.exp(-(((k - hk) / .3) ** 2)), q = chainAt(spine, Math.min(1, k + .03)), ang = Math.atan2(q[1] - y, q[0] - x);
    const nx = Math.sin(ang), ny = -Math.cos(ang), tx = Math.cos(ang), ty = Math.sin(ang), hgt = 21 * sz + 4, wid = 7 * sz + 2, lean = -.2;
    const base0 = [x + tx * wid * .9, y + ty * wid * .9 + 2], base1 = [x - tx * wid * .9, y - ty * wid * .9 + 2], apex = [x - nx * hgt + tx * hgt * lean, y + ny * hgt * -1 + ty * hgt * lean], sideA = [x - nx * hgt * .45 + tx * wid * 1.1, y - ny * hgt * .45 + ty * wid * 1.1], sideB = [x - nx * hgt * .5 - tx * wid * 1.1, y - ny * hgt * .5 - ty * wid * 1.1];
    R.mem([base0, sideA, apex, sideB, base1], row ? 12 : -6, row ? "plate" : "plateFar", { veins: [[x, y, apex[0], apex[1]]], veinW: .8, tilt: [row ? .25 : .1, -.25] });
  }
  // the four tail spikes, swept back and up
  [[-50, 4, -.9], [-56, 9, -.6], [-52, 5, -2.2], [-58, 10, -2.5]].forEach(([dx, dy, ang], i) => { const b = [hip[0] + dx + 2, hipY + dy + tail * 5], t2 = [b[0] + Math.cos(ang) * 13, b[1] + Math.sin(ang) * 13]; R.c(b, t2, 2.4, .4, i < 2 ? "spike" : "plateFar", 0, i < 2 ? 4 : -4, i < 2 ? 4 : -4); });
  return R.P;
}
// The Spinosaurus (spino-render): orange hide speckled darker, a cream belly, a great sail of ribbed red-orange skin along the
// back, a long crocodile snout full of teeth, small clawed arms, heavy legs, a long tail.
const SPINO4_MATS = f({
  hide: { ramp: ["ink", "o0", "o1", "o2", "o3", "o4"], tex: "beast", texK: .45, bump: 2.2, rim: "rm" },
  belly: { ramp: ["ink", "o0", "o1", "o3", "cr", "cr"], tex: "beast", texK: .3, bump: 1.6, rim: "rm" },
  far: { ramp: ["ink", "ink", "o0", "o1", "o2"], tex: "beast", texK: .3, bump: 1.4, rim: "o2" },
  sail: { ramp: ["s0", "s1", "s2", "s3"], tex: "skin", texK: .4, trans: .12, vein: "s0", rim: "rm" },
  claw: { ramp: ["ink", "cl", "cr"], spec: .08, glint: "rm" },
  tooth: { ramp: ["cl", "cr", "cr"] },
  fish: { ramp: ["ink", "fi0", "fi1", "fi2"], spec: .1, glint: "rm", rim: "fi2" },
  eye: { ramp: ["ink", "ink", "ey"], spec: .2, glint: "rm" },
});
function spinoSculpt({ phase = 0, walk = 0, lunge = 0, jaw = 0, fish = 0 } = {}, o = [0, 0], K = 1) {
  const R = sculptRig(o, K), g = gait(phase, walk, .4, 4), hipY = -46, hip = [-8, hipY];
  const legJ = [[6, .45], [-6, .8], [3, 1]];
  limb(R, [hip[0] + 6, hipY + 6], legJ, [9, 6.5, 4.4, 4], [12, 15, 10, 2, 6, .2], [7, 2.6, 4.5, 3], g.sw(Math.PI), g.lf(Math.PI), "far", 2, -12);
  R.tube([[hip[0] - 6, hipY - 2, 11, 0], [hip[0] - 30, hipY + 2, 7.5, -2], [hip[0] - 54, hipY + 8, 4, -3], [hip[0] - 76, hipY + 14, 1.4, -4]], "hide");
  // the trunk leans forward, rising to the chest as it lunges
  const ch = [hip[0] + 26, hipY - 2 - lunge * 8], tilt = -.12 - lunge * .3;
  R.e([hip[0], hipY - 3, 0], [15, 14, 15], "hide", .1); R.e([(hip[0] + ch[0]) / 2, (hipY + ch[1]) / 2 + 1, 2], [20, 13, 15], "hide", tilt); R.e([ch[0], ch[1] + 2, 3], [11, 12, 13], "hide", tilt);
  R.e([(hip[0] + ch[0]) / 2 + 4, (hipY + ch[1]) / 2 + 9, 7], [16, 6, 10], "belly", tilt);
  // the sail: a ribbed fan along the back from the hips to the shoulders, tallest over the middle
  const s0 = [hip[0] - 12, hipY - 10], s1 = [ch[0] + 4, ch[1] - 9], spines = [], top = [];
  for (let i = 0; i <= 8; i++) { const k = i / 8, b = [lerp(s0[0], s1[0], k), lerp(s0[1], s1[1], k) - Math.sin(k * Math.PI) * 4], hgt = 12 + Math.sin(Math.pow(k, .8) * Math.PI) * 26; const t2 = [b[0] - 2 + k * 4, b[1] - hgt]; spines.push([b[0], b[1], t2[0], t2[1]]); top.push(t2); }
  R.mem([s0, ...top, s1], -2, "sail", { veins: spines, veinW: 1, tilt: [.15, -.1] });
  limb(R, [hip[0] + 2, hipY + 4], legJ, [10, 7, 4.8, 4.4], [13, 16, 10, 2, 6, .2], [7.5, 2.8, 5, 3], g.sw(0), g.lf(0), "hide", 1, 8);
  // the arms: small, clawed, held forward
  const arm = (z, m, dx) => { const a0 = [ch[0] + 2 + dx, ch[1] + 8], a1 = [a0[0] + 6 + lunge * 3, a0[1] + 7], a2 = [a1[0] + 5 + lunge * 2, a1[1] + 1 - lunge * 3]; R.tube([[a0[0], a0[1], 4, z], [a1[0], a1[1], 2.8, z], [a2[0], a2[1], 2.2, z]], m, m === "far" ? 2 : 1);
    [-1, 1].forEach((d) => R.c([a2[0], a2[1]], [a2[0] + 3, a2[1] + 2 + d], 1, .3, "claw", 0, z + 1, z + 1)); };
  arm(-6, "far", 3); arm(10, "hide", 0);
  // the neck curving up and the long snout; the jaw drops as it lunges
  const nb = [ch[0] + 6, ch[1] - 4], hd = [nb[0] + 14 + lunge * 4, nb[1] - 12 - lunge * 6];
  R.c(nb, hd, 9, 6.5, "hide", 1, 4, 6);
  const a = -lunge * .5, Hd = (x, y) => turn([hd[0] + x, hd[1] + y], hd, a);
  const sk = Hd(5, 0); R.e([sk[0], sk[1], 7], [9, 6, 7], "hide", a, 3);
  const sn0 = Hd(10, 1), sn1 = Hd(30, 3); R.c(sn0, sn1, 4.2, 2.6, "hide", 3, 8, 8); const nt = Hd(31, 3.6); R.e([nt[0], nt[1], 8], [3.4, 3, 3], "hide", 0, 3);
  const jw0 = Hd(6, 5), jw1 = turn(Hd(28, 6), jw0, jaw * .45); R.c(jw0, jw1, 3.6, 2.2, "hide", 3, 6, 6);
  for (let i = 0; i < 6; i++) { const k = .25 + i * .13, t0 = along([sn0, sn1], k), t1 = along([jw0, jw1], k); R.c([t0[0], t0[1] + 2.5], [t0[0], t0[1] + 4.5], .9, .2, "tooth", 0, 9, 9); if (jaw > .2) R.c([t1[0], t1[1] - 2], [t1[0], t1[1] - 4], .9, .2, "tooth", 0, 9, 9); }
  const ey = Hd(6, -2.5); R.e([ey[0], ey[1], 13], [1.4, 1.1, 1], "eye", 0, 0);
  if (fish) { const fm = along([jw0, jw1], .7), fA = [fm[0] - 6, fm[1] + 2], fB = [fm[0] + 8, fm[1] + 6]; R.e([(fA[0] + fB[0]) / 2, (fA[1] + fB[1]) / 2, 12], [9, 3.4, 3], "fish", Math.atan2(fB[1] - fA[1], fB[0] - fA[0]), 0); R.mem([[fB[0] + 2, fB[1]], [fB[0] + 8, fB[1] - 4], [fB[0] + 7, fB[1] + 5]], 12, "fish"); }
  return R.P;
}
// The Earth Apatosaurus (apato-render): a green sauropod, its back a mossy brown hump sprouting grass, a long neck held high
// to a small head with a green sprout on its crown, column legs, a long whip tail.
const APATO4_MATS = f({
  hide: { ramp: ["ink", "a0", "a1", "a2", "a3", "a4"], tex: "beast", texK: .4, bump: 2.2, rim: "rm" },
  far: { ramp: ["ink", "ink", "a0", "a1", "a2"], tex: "beast", texK: .3, bump: 1.4, rim: "a2" },
  belly: { ramp: ["ink", "a0", "a1", "a3", "a4"], tex: "beast", texK: .3, bump: 1.6, rim: "rm" },
  moss: { ramp: ["ink", "mo0", "mo1", "mo2", "mo3"], tex: "hide", texK: .9, bump: 1.6, rim: "gr2" },
  grass: { ramp: ["mo0", "gr0", "gr1", "gr2"], rim: "gr2" },
  eye: { ramp: ["ink", "ink", "ey"], spec: .2, glint: "rm" },
});
function apatoSculpt({ phase = 0, walk = 0, neck = 0, tail = 0 } = {}, o = [0, 0], K = 1) {
  const R = sculptRig(o, K), g = gait(phase, walk, .26, 3), hipY = -34, shY = -36, hip = [-24, hipY], sh = [24, shY];
  const J = [[1, .5], [0, .9], [1, 1]];
  limb(R, [hip[0] + 7, hipY + 6], J, [9, 7.5, 6.6, 7], [11, 13, 10, 0, 3, 0], [8, 3, 6, 1], g.sw(Math.PI), g.lf(Math.PI), "far", 2, -14);
  limb(R, [sh[0] + 7, shY + 6], J, [8.4, 7, 6.2, 6.6], [10, 12, 10, 0, 3, 0], [7.5, 3, 6, 1], g.sw(0), g.lf(0), "far", 2, -14);
  R.tube([[hip[0] - 8, hipY - 4, 11, 0], [hip[0] - 30, hipY - 2 + tail * 2, 7, -2], [hip[0] - 54, hipY + 6 + tail * 5, 3.6, -3], [hip[0] - 76, hipY + 14 + tail * 9, 1.6, -4], [hip[0] - 94, hipY + 20 + tail * 12, .6, -4]], "hide");
  const by = g.bob * .6;
  R.e([0, -46 + by, 0], [38, 18, 18], "hide", 0); R.e([hip[0], hipY - 8 + by, 2], [16, 16, 15], "hide", 0); R.e([sh[0], shY - 8 + by, 2], [15, 16, 15], "hide", 0); R.e([2, -32 + by, 8], [30, 7, 11], "belly", 0);
  // the moss hump and its tufts of grass
  R.e([-2, -58 + by, 6], [26, 7, 11], "moss", 0, 1); R.e([-16, -55 + by, 7], [12, 6, 10], "moss", .2, 1); R.e([12, -56 + by, 7], [12, 6, 10], "moss", -.2, 1);
  for (let i = 0; i < 13; i++) { const x = -26 + i * 4.3, y = -61 - Math.sin((i / 12) * Math.PI) * 4 + by, h2 = 3 + ((i * 7) % 5); R.c([x, y + 2], [x + ((i * 3) % 5) - 2, y - h2], .9, .3, "grass", 0, 14, 14); }
  limb(R, [hip[0] + 1, hipY + 4], J, [9.6, 8, 7, 7.4], [12, 14, 10, 0, 3, 0], [8.5, 3, 6, 1], g.sw(0), g.lf(0), "hide", 1, 10);
  limb(R, [sh[0] + 1, shY + 4], J, [9, 7.6, 6.6, 7], [11, 13, 10, 0, 3, 0], [8, 3, 6, 1], g.sw(Math.PI), g.lf(Math.PI), "hide", 1, 10);
  // the neck rising in a long curve to the small head; `neck` lifts it higher (0 grazing height, 1 reaching up)
  const n = [[sh[0] + 6, shY - 12], [sh[0] + 18, shY - 26 - neck * 6], [sh[0] + 26 - neck * 2, shY - 46 - neck * 12], [sh[0] + 30 - neck * 4, shY - 66 - neck * 16], [sh[0] + 32 - neck * 4, shY - 82 - neck * 20]];
  R.tube(n.map(([x, y], i) => [x, y, [11, 8, 6.2, 5, 4.2][i], [6, 7, 8, 8, 8][i]]), "hide");
  const hd = n[4], h1 = [hd[0] + 9, hd[1] + 1]; R.e([hd[0] + 4, hd[1] - 1, 9], [7, 4.4, 5], "hide", .15, 3); R.c([hd[0] + 6, hd[1]], h1, 3.6, 2.8, "hide", 3, 9, 9);
  R.e([hd[0] + 4, hd[1] - 2.5, 14], [1.2, 1, 1], "eye", 0, 0);
  R.c([hd[0] + 2, hd[1] - 4], [hd[0] + 1, hd[1] - 10], .9, .6, "grass", 0, 12, 12); R.e([hd[0] - 1, hd[1] - 11, 13], [3, 1.6, 1], "grass", -.5, 0); R.e([hd[0] + 4, hd[1] - 11, 13], [3, 1.6, 1], "grass", .5, 0);
  return R.P;
}
// The Pachydomus (pachy-render): a green biped with a pale belly, a long straight tail, small arms, and a great yellow dome
// banded dark and ringed with knobs.
const PACHY4_MATS = f({
  hide: { ramp: ["ink", "q0", "q1", "q2", "q3", "q4"], tex: "beast", texK: .4, bump: 2.1, rim: "rm" },
  belly: { ramp: ["ink", "q0", "q1", "q3", "qb", "qb"], tex: "beast", texK: .3, bump: 1.6, rim: "rm" },
  far: { ramp: ["ink", "ink", "q0", "q1", "q2"], tex: "beast", texK: .3, bump: 1.4, rim: "q2" },
  dome: { ramp: ["d0", "d1", "d2", "d3", "d4"], tex: "skin", texK: .3, spec: .06, glint: "rm", rim: "rm" },
  band: { ramp: ["ink", "d0", "d0"], rim: "d1" },
  knob: { ramp: ["q0", "q2", "d2", "d3"], rim: "rm" },
  claw: { ramp: ["ink", "d1", "d3"] },
  eye: { ramp: ["ink", "ink", "ey"], spec: .2, glint: "rm" },
});
function pachySculpt({ phase = 0, walk = 0, butt = 0, run = 0 } = {}, o = [0, 0], K = 1) {
  const R = sculptRig(o, K), g = gait(phase, walk, .55 * (1 + run * .4), 5 + run * 3), hipY = -38, hip = [-6, hipY], lean = butt * .35 + run * .15;
  const legJ = [[5, .44], [-6, .8], [3, 1]];
  limb(R, [hip[0] + 5, hipY + 5], legJ, [7.5, 5.4, 3.6, 3.4], [10, 13, 9, 2, 5, .2], [6, 2.4, 4, 3], g.sw(Math.PI), g.lf(Math.PI), "far", 2, -10);
  R.tube([[hip[0] - 6, hipY - 2, 9, 0], [hip[0] - 26, hipY - 2 + lean * 4, 5.6, -2], [hip[0] - 46, hipY + lean * 8, 2.6, -3], [hip[0] - 62, hipY + 2 + lean * 12, .8, -3]], "hide");
  const ch = turn([hip[0] + 22, hipY - 4], hip, lean);
  R.e([hip[0], hipY - 2, 0], [13, 12, 13], "hide", .1); R.e([(hip[0] + ch[0]) / 2, (hipY + ch[1]) / 2, 2], [17, 11, 13], "hide", -.1 + lean); R.e([ch[0], ch[1] + 2, 3], [9.5, 10, 11], "hide", lean);
  R.e([(hip[0] + ch[0]) / 2 + 3, (hipY + ch[1]) / 2 + 7, 7], [13, 5, 9], "belly", lean);
  limb(R, [hip[0] + 1, hipY + 4], legJ, [8, 6, 4, 3.6], [11, 14, 9, 2, 5, .2], [6.5, 2.6, 4.5, 3], g.sw(0), g.lf(0), "hide", 1, 8);
  const arm = (z, m) => { const a0 = [ch[0] + 3, ch[1] + 6], a1 = [a0[0] + 5, a0[1] + 6], a2 = [a1[0] + 4, a1[1] - 1]; R.tube([[a0[0], a0[1], 3, z], [a1[0], a1[1], 2.2, z], [a2[0], a2[1], 1.6, z]], m, m === "far" ? 2 : 1); R.c(a2, [a2[0] + 2.5, a2[1] + 1.5], .8, .2, "claw", 0, z, z); };
  arm(-6, "far"); arm(10, "hide");
  // the neck, bowed for the charge, and the domed head
  const nb = turn([ch[0] + 6, ch[1] - 4], ch, lean * .5), hd = turn([nb[0] + 10, nb[1] - 8 + butt * 6 + run * 3], nb, lean * .6);
  R.c(nb, hd, 7.5, 6, "hide", 1, 4, 6);
  const a = lean * .8, Hd = (x, y) => turn([hd[0] + x, hd[1] + y], hd, a);
  const sk = Hd(5, 2); R.e([sk[0], sk[1], 7], [7.5, 6, 7], "hide", a, 3); const sn = Hd(11, 5); R.e([sn[0], sn[1], 7], [4.6, 3.4, 5], "hide", a + .3, 3);
  const dm = Hd(4, -3); R.e([dm[0], dm[1], 6], [8.6, 7.4, 8], "dome", a - .25, 0);
  const bd = Hd(4, -3); R.e([bd[0], bd[1] + .8, 7.5], [8.8, 2, 7], "band", a - .25, 0);
  for (let i = 0; i < 6; i++) { const t = Math.PI * (.85 + i * .12), k = Hd(4 + Math.cos(t) * 9, -1 + Math.sin(t) * -7 * -1 + 2); R.e([k[0], k[1], 9], [1.4, 1.4, 1.2], "knob", 0, 0); }
  const ey = Hd(8, 2); R.e([ey[0], ey[1], 13], [1.2, 1, 1], "eye", 0, 0);
  return R.P;
}
// The Ancient Ankylosaurus (ankylo-render): a low broad tan beast under a carapace of grey-brown plates set with pale studs,
// a fringe of spikes along its flanks, pale horns at the back of its wide head, short stout legs, and a bony club on its tail.
// `curl` 1: drawn in on itself like a boulder, legs under, head tucked, tail wrapped round.
const ANKY4_MATS = f({
  hide: { ramp: ["ink", "k0", "k1", "k2", "k3"], tex: "beast", texK: .4, bump: 2, rim: "rm" },
  far: { ramp: ["ink", "ink", "k0", "k1", "k2"], tex: "beast", texK: .3, bump: 1.4, rim: "k2" },
  shell: { ramp: ["ink", "k0", "k1", "k2", "k3", "k4"], tex: "stone", texK: .8, bump: 2.6, rim: "rm" },
  stud: { ramp: ["k0", "k2", "k4", "bn"], spec: .06, glint: "rm", rim: "rm" },
  bone: { ramp: ["k1", "k3", "bn", "rm"], spec: .05, glint: "rm", rim: "rm" },
  eye: { ramp: ["ink", "ink", "ey"], spec: .2, glint: "rm" },
});
function ankySculpt({ phase = 0, walk = 0, curl = 0, swing = 0 } = {}, o = [0, 0], K = 1) {
  const R = sculptRig(o, K), g = gait(phase, walk, .3, 2.6), up = 1 - curl, hipY = -12 * up - 8, hip = [-16, hipY], sh = [16, hipY + 1];
  const J = [[1, .55], [1, 1]];
  if (up > .05) { limb(R, [hip[0] + 6, hipY + 4], J, [6, 5, 4.6], [8, 8, 8, 0, 2, 0], [5.6, 2.4, 4, 1], g.sw(Math.PI), g.lf(Math.PI), "far", 2, -14);
    limb(R, [sh[0] + 6, hipY + 4], J, [5.6, 4.6, 4.4], [7, 7, 7, 0, 2, 0], [5, 2.2, 4, 1], g.sw(0), g.lf(0), "far", 2, -14); }
  // the tail with its club: straight back, swung up by `swing`, or wrapped round the front when curled
  const tw = curl, sa = swing * .7;
  const tail = [[hip[0] - 10, hipY + 2], turn([hip[0] - 30, hipY + 4 + tw * 8], [hip[0] - 10, hipY + 2], sa), turn([hip[0] - 50 + tw * 22, hipY + 7 + tw * 14], [hip[0] - 10, hipY + 2], sa)];
  R.tube([[tail[0][0], tail[0][1], 8, -2], [tail[1][0], tail[1][1], 5, -3], [tail[2][0], tail[2][1], 3, curl ? 12 : -3]], "hide");
  R.e([tail[2][0] - 3, tail[2][1], curl ? 14 : -2], [7, 5.5, 5], "bone", 0, 1);
  // the trunk under its carapace
  R.e([0, hipY - 4, 0], [32, 11 + curl * 4, 16], "hide", 0);
  R.e([0, hipY - 10 - curl * 2, 6], [33, 11 + curl * 5, 13], "shell", 0, 1);
  for (let row = 0; row < 3; row++) for (let i = 0; i < 8 - row; i++) { const x = -28 + row * 4 + i * 8 + (vnoise(i, row, 7) - .5) * 4, y = hipY - 12 - row * 4.5 - curl * (3 + row * 2) + Math.abs(x) * .04 + (vnoise(i, row, 9) - .5) * 2; R.e([x, y, 14 + row * 2], [2.6 - row * .3, 2.2 - row * .3, 2], "stud", 0, 0); }
  for (let i = 0; i < 8; i++) { const x = -30 + i * 8.5, y = hipY - 2 + curl * 2, t2 = [x - 3, y + 5]; R.c([x, y], t2, 2.2, .3, "bone", 0, 15, 15); }
  if (up > .05) { limb(R, [hip[0] + 1, hipY + 2], J, [6.6, 5.4, 5], [9, 8, 8, 0, 2, 0], [6, 2.6, 4.5, 1], g.sw(0), g.lf(0), "hide", 1, 10);
    limb(R, [sh[0] + 1, hipY + 3], J, [6, 5, 4.8], [8, 7, 8, 0, 2, 0], [5.6, 2.4, 4.5, 1], g.sw(Math.PI), g.lf(Math.PI), "hide", 1, 10); }
  // the head: wide and low, horned at the back; tucked under the shell when curled
  const hd = [sh[0] + 20 - curl * 14, hipY + 2 + curl * 6], a = curl * .6;
  R.c([sh[0] + 8, hipY - 4], hd, 9, 7, "hide", 1, 6, 8);
  R.e([hd[0] + 3, hd[1], 9], [8, 6, 7], "hide", a, 3); R.e([hd[0] + 9, hd[1] + 2, 9], [4.5, 3.6, 5], "hide", a + .2, 3);
  R.c([hd[0], hd[1] - 4], [hd[0] - 6, hd[1] - 8], 2, .4, "bone", 0, 14, 14); R.c([hd[0] - 1, hd[1] + 2], [hd[0] - 7, hd[1] + 4], 1.8, .3, "bone", 0, 14, 14);
  R.e([hd[0] + 5, hd[1] - 1.5, 15], [1.1, .9, 1], "eye", 0, 0);
  return R.P;
}
SCULPT_DEBUG.apato = { palette: f({ ink: "#0a100c", a0: "#142a18", a1: "#24502a", a2: "#3a7a3a", a3: "#5aa84a", a4: "#8ad070", mo0: "#2a1c10", mo1: "#4a3218", mo2: "#6e4e26", mo3: "#94703a", gr0: "#2a5a1c", gr1: "#4a8a2a", gr2: "#8ac84a", rm: "#f0ffd0", ey: "#ffd24a" }),
  paint: (pose = {}) => paintBody(apatoSculpt(pose, [110, 150], 1.1), { w: 230, h: 160, mats: APATO4_MATS, light: backlight([.8, -.5], [.4, -.6, .6], { keyK: .7, amb: .08, rough: .2 }), seed: 8503 }) };
SCULPT_DEBUG.pachy = { palette: f({ ink: "#0a100c", q0: "#142a18", q1: "#24502a", q2: "#3e7e34", q3: "#62a84a", q4: "#96d070", qb: "#d8e8a8", d0: "#5a3a10", d1: "#a8781c", d2: "#e0b030", d3: "#f6d860", d4: "#fff0a8", rm: "#f0ffd0", ey: "#ffd24a" }),
  paint: (pose = {}) => paintBody(pachySculpt(pose, [110, 130], 1.5), { w: 230, h: 140, mats: PACHY4_MATS, light: backlight([.8, -.5], [.4, -.6, .6], { keyK: .7, amb: .08, rough: .2 }), seed: 8504 }) };
SCULPT_DEBUG.anky = { palette: f({ ink: "#100c0a", k0: "#2e2418", k1: "#5a4a34", k2: "#8a7656", k3: "#b4a07a", k4: "#d8c8a0", bn: "#eee4cc", rm: "#fff4dc", ey: "#ffd24a" }),
  paint: (pose = {}) => paintBody(ankySculpt(pose, [110, 100], 1.6), { w: 230, h: 110, mats: ANKY4_MATS, light: backlight([.8, -.5], [.4, -.6, .6], { keyK: .7, amb: .08, rough: .2 }), seed: 8505 }) };
SCULPT_DEBUG.stego = { palette: f({ ink: "#0a0c14", b0: "#121e3a", b1: "#1e3466", b2: "#2e54a0", b3: "#4a7ed0", b4: "#7ab0f0", bl: "#a8c8e8", p0: "#2a5aa8", p1: "#5a90d8", p2: "#9ac4f0", p3: "#d8ecff", rm: "#e0f4ff", ey: "#ffd24a" }),
  paint: (pose = {}) => paintBody(stegoSculpt(pose, [110, 120], 1.3), { w: 230, h: 130, mats: STEGO4_MATS, light: backlight([.8, -.5], [.4, -.6, .6], { keyK: .7, amb: .08, rough: .2 }), seed: 8501 }) };
SCULPT_DEBUG.spino = { palette: f({ ink: "#140a08", o0: "#3a160c", o1: "#7a3014", o2: "#c0561e", o3: "#e88a3a", o4: "#f8b868", cr: "#f6dcb0", s0: "#4a140c", s1: "#8a2818", s2: "#c84a24", s3: "#ee7a3a", cl: "#8a7a6a", fi0: "#2a3a4a", fi1: "#6a8aa0", fi2: "#c8e0ee", rm: "#fff0c8", ey: "#ffd24a" }),
  paint: (pose = {}) => paintBody(spinoSculpt(pose, [110, 130], 1.3), { w: 230, h: 140, mats: SPINO4_MATS, light: backlight([.8, -.5], [.4, -.6, .6], { keyK: .7, amb: .08, rough: .2 }), seed: 8502 }) };
// A forest's edge as one polygon: conifer tips and notches along the top (heights from noise), down to `bottom`.
function treeline(y, hgt, bottom, seed, step = 5, tall = []) {
  const pts = [[-4, bottom]];
  for (let x = -4, i = 0; x <= 188; x += step, i++) {
    const boost = tall.reduce((acc, [tx, tw, th]) => acc + Math.max(0, 1 - Math.abs(x - tx) / tw) * th, 0), h0 = hgt * (.35 + vnoise(x / 17, 1, seed) * .8) + boost, tip = h0 * (.75 + vnoise(i * 1.7, 2, seed) * .5);
    pts.push([x, y - h0 * .35 - vnoise(i, 3, seed) * 4]); pts.push([x + step * (.35 + vnoise(i, 4, seed) * .3), y - tip]);
  }
  pts.push([188, bottom]); return pts;
}
// A burst of droplets, sparks or grit (full scenes only): rings of dots thrown out from (x, y) at time t.
const burst = (x, y, t, inks, n = 5, R0 = 10) => Array.from({ length: n }, (_, i) => ({ shape: "circle", x: x + (i - n / 2) * 3, y: y - i % 2 * 2, r: 0, dots: 7 + i, stroke: inks[i % inks.length], keys: [{ t: 0, alpha: 0, r: 0 }, { t: t - .01, alpha: 0, r: 0 }, { t, alpha: 1, r: 1 }, { t: t + .55 + i * .04, alpha: 0, r: R0 + i * 2 }] }));
const sceneOf = (id, title, sc, dur, key, calm, extra = {}) => seqOf(id, title, { sc }, [{ scene: "sc", duration: dur, transition: { kind: "fade", duration: 800 }, camera: "still", key, ...extra, captions: [nameCaption(title, [dur - 3000, dur], 296)] }]);

// The Wild Stegosaurus: a misty river at blue dawn. It wades across against the pale water and the first light behind the far
// forest, its plates glowing where the light comes through them, and climbs out onto the gravel bar.
const STEGO_SCENE = f({ ink: "#060a12", b0: "#101c36", b1: "#1c3262", b2: "#2c509a", b3: "#4878c8", b4: "#76a8e8", bl: "#a4c4e4", p0: "#2858a4", p1: "#5a8ed4", p2: "#98c2ec", p3: "#d6ecff", rm: "#e4f6ff", ey: "#ffd24a",
  s0: "#0c1430", s1: "#1a2a50", s2: "#2e4876", s3: "#5a7aa4", s4: "#a4bcd4", s5: "#e8e4dc", su: "#fff6e4", w0: "#08101e", w1: "#142238", w2: "#2a4262", w3: "#6a88aa", w4: "#c4d8ea", f0: "#0a1220", f1: "#142036", f2: "#22324e", m0: "#3a5070", m1: "#6a84a2", m2: "#a8bcd0", tx: "#eef6ff" });
function* stegoScene(seq, calm) {
  const W = 180, H = 320, light = backlight([.3, -.95], [.2, -.7, .5], { keyK: .5, amb: .06, rimK: 2.2, rough: .2 });
  const st = yield* sculptSprite((pose, o) => stegoSculpt(pose, o, 1.25), calm ? { stand: [{ head: -.1 }] } : { walk: walkPoses({ tail: 0 }), stand: [{ head: -.05 }], lift: [{ head: -.3, tail: .4 }] }, { w: 236, h: 136, o: [126, 131], mats: STEGO4_MATS, light, seed: 8501, fps: 7 });
  const far = yield* rockLayer("far", W, H, [[[[-4, 196], [184, 196], [184, 214], [-4, 214]], { ramp: ["f0", "f1", "f2"], cell: 5, value: .2, gain: .3, seed: 501 }]]);
  const trees = yield* rockLayer("trees", W, H, [[treeline(204, 26, 214, 505, 5, [[10, 14, 30], [170, 16, 36]]), { ramp: ["f0", "f1", "f2"], cell: 3, stretch: [.5, 2.2], key: [.2, -.8, .4], value: .2, gain: .35, lip: "m0", lipW: 1, lipMin: .5, seed: 506 }]]);
  const bar = yield* rockLayer("bar", W, H, [[[[96, 266], [112, 256], [130, 250], [184, 246], [184, 270], [96, 270]], { ramp: ["ink", "f1", "f2", "m0", "m1"], cell: 4, stretch: [1.6, .7], key: [.2, -.9, .4], value: .1, gain: .6, lip: "m2", lipW: 1, lipMin: .4, seed: 502 }]]);
  const near = yield* rockLayer("near", W, H, [
    [[[-4, 290], [20, 284], [44, 292], [70, 300], [100, 306], [130, 300], [160, 292], [184, 286], [184, 330], [-4, 330]], { ramp: ["ink", "ink", "f0", "f1"], cell: 6, stretch: [1.5, .7], key: [.2, -.8, .5], value: 0, gain: .4, lip: "f2", lipW: 1, lipMin: .5, seed: 503 }],
    [[[-4, 200], [8, 214], [12, 240], [20, 266], [30, 290], [-4, 300]], { ramp: ["ink", "ink", "f0", "f1"], cell: 6, stretch: [.7, 1.5], key: [.6, -.6, .5], value: 0, gain: .4, lip: "f2", lipW: 1, lipMin: .5, seed: 504 }]]);
  const K = calm ? keysOf([[0, 100, 276, "stand"]]) : keysOf([[0, -90, 280, "walk"], [4.4, 90, 276], [5.6, 116, 262], [5.7, null, null, "stand"], [6.1, null, null, "lift"]]);
  const sc = { id: "stegoDawn", w: W, h: H, period: 8, still: .3, seed: 8510, palette: STEGO_SCENE,
    layers: [
      { id: "sky", kind: "sky", stops: [[0, "s0"], [60, "s1"], [120, "s2"], [160, "s3"], [186, "s4"], [198, "s5"]] },
      { kind: "glow", x: 110, y: 200, r: 150, squash: 1.4, tint: "su", amounts: [.12, .24, .36], into: ["s2", "s3", "s4", "s5", "m1", "m2"], only: ["sky", "clouds"], falloff: 1.3 },
      smokeOf(calm, "clouds", [0, 30, W, 130], { scale: [70, 14], ramp: ["s1", "s2", "s3", "m1"], rim: "s4", rimAt: .5, threshold: .5, profile: [0, .4, 1], light: [0, 1], lit: .6, speed: [1, 0], seed: 511 }),
      trees, far,
      smokeOf(calm, "bankMist", [0, 180, W, 40], { scale: [50, 8], ramp: ["m0", "m1", "m2"], threshold: .48, profile: [0, .5, 1], light: [0, -1], lit: .6, speed: [1, 0], seed: 512 }),
      { id: "river", kind: "sea", area: [0, 212, W, 108], ramp: ["w0", "w1", "w2", "w3"], cycles: calm ? 0 : 2, streak: [22, 4], value: [.42, .3], chop: .55, glint: { x: 110, w0: 6, w1: 50, ramp: ["w3", "w4", "su"] } },
      bar,
      { id: "stego", kind: "image", sprite: st, keys: K, area: [0, 150, W, 132] },
      rimGlow(["stego"], 110, 196, "su", ["b1", "b2", "b3", "p1", "p2", "p3"], [.3, .55], 170),
      { id: "shallows", kind: "sea", area: [0, 264, 110, 56], ramp: ["w0", "w1", "w2", "w3"], cycles: calm ? 0 : 2, streak: [16, 4], value: [.4, .3], chop: .7, glint: { x: 110, w0: 16, w1: 40, ramp: ["w3", "w4", "su"] } },
      smokeOf(calm, "riverMist", [0, 230, W, 54], { scale: [40, 9], ramp: ["m0", "m1", "m2"], threshold: .56, profile: [0, .5, 1], light: [0, -1], lit: .6, speed: [3, 0], seed: 513 }),
      near,
      { kind: "particles", area: [0, 160, W, 120], count: calm ? 0 : 12, drift: [4, -6], wobble: 4, bob: 2, ramp: ["m2", "w4"], cycles: 1, spread: 1, seed: 514 },
    ] };
  return sceneOf("wildStego", "The Wild Stegosaurus", sc, 8600, calm ? 2000 : 6400, calm);
}

// The Spinosaurus: a storm-dark river at night. Rain hisses on the water; only the sail shows, cutting toward the shoal; then
// it lunges up out of the river in a burst of spray, a fish in its jaws, lit by the last of the storm light.
const SPINO_SCENE = f({ ink: "#08060a", o0: "#2e140e", o1: "#6a2c16", o2: "#ac5020", o3: "#dc8238", o4: "#f4b060", cr: "#f0d4a8", s0: "#3a120c", s1: "#7a2416", s2: "#b84222", s3: "#e46e36", cl: "#8a7a6a", fi0: "#24323e", fi1: "#5e7e92", fi2: "#c0d8e6", rm: "#ffe4b4", ey: "#ffd24a",
  k0: "#0a0c14", k1: "#141a28", k2: "#222c40", k3: "#3a4a62", k4: "#6a7c94", w0: "#06080e", w1: "#0e1420", w2: "#1c2638", w3: "#3a4c66", w4: "#8aa0b8", r0: "#0c0c12", r1: "#1a1a22", r2: "#2c2c36", tx: "#f4ecdc" });
function* spinoScene(seq, calm) {
  const W = 180, H = 320, light = backlight([-.6, -.8], [-.3, -.7, .5], { keyK: .55, amb: .05, rimK: 2.2, rough: .2 });
  const poses = calm ? { lunge: [{ lunge: 1, jaw: .6, fish: 1 }] } : { swim: [{ lunge: 0 }], lunge: [{ lunge: 1, jaw: .8, fish: 1 }], hold: [{ lunge: .7, jaw: .5, fish: 1 }] };
  const sp = yield* sculptSprite((pose, o) => spinoSculpt(pose, o, 1.1), poses, { w: 200, h: 130, o: [104, 112], mats: SPINO4_MATS, light, seed: 8502, fps: 3 });
  const far = yield* rockLayer("far", W, H, [[[[-4, 200], [20, 190], [44, 194], [70, 180], [94, 188], [124, 176], [150, 186], [184, 180], [184, 214], [-4, 214]], { ramp: ["k1", "k2", "k3"], cell: 6, stretch: [1.4, .8], key: [-.4, -.7, .5], value: .2, gain: .45, lip: "k4", lipW: 1, lipMin: .55, seed: 521 }]]);
  const shoal = yield* rockLayer("shoal", W, H, [[[[96, 270], [110, 262], [132, 258], [160, 262], [184, 258], [184, 276], [96, 276]], { ramp: ["ink", "r1", "r2", "k3"], cell: 4, stretch: [1.8, .6], key: [-.3, -.9, .3], value: .1, gain: .5, lip: "k4", lipW: 1, lipMin: .5, seed: 522 }]]);
  const near = yield* rockLayer("near", W, H, [[[[-4, 296], [24, 290], [50, 298], [80, 308], [116, 310], [150, 302], [184, 294], [184, 330], [-4, 330]], { ramp: ["ink", "ink", "r0", "r1"], cell: 6, stretch: [1.4, .8], key: [-.4, -.8, .5], value: 0, gain: .4, lip: "r2", lipW: 1, lipMin: .55, seed: 523 }]]);
  const K = calm ? keysOf([[0, 88, 318, "lunge"]]) : keysOf([[0, -10, 358, "swim"], [3.6, 70, 356], [3.7, 80, 326, "lunge"], [4.1, 86, 318], [5.6, null, null, "hold"]]);
  const spray = calm ? [] : [...burst(110, 280, 3.72, ["w4", "w3"], 6, 16), ...burst(70, 282, 3.8, ["w4", "w3"], 4, 12)];
  const sc = { id: "spinoStorm", w: W, h: H, period: 6, still: .3, seed: 8520, palette: SPINO_SCENE,
    layers: [
      { id: "sky", kind: "sky", stops: [[0, "k0"], [80, "k1"], [150, "k2"], [196, "k3"]] },
      smokeOf(calm, "storm", [0, 0, W, 170], { scale: [60, 22], ramp: ["k0", "k1", "k2", "k3"], rim: "k4", rimAt: .55, threshold: .42, profile: [0, .4, 1.2], light: [-.3, -1], lit: .7, speed: [3, 0], warpSpeed: [-1, 1], seed: 524 }),
      { kind: "glow", x: 40, y: 150, r: 140, squash: 1.3, tint: "k4", amounts: [.12, .24], into: ["k1", "k2", "k3"], only: ["sky", "storm"], falloff: 1.4 },
      far,
      smokeOf(calm, "rainVeil", [0, 166, W, 48], { scale: [40, 14], ramp: ["k1", "k2", "k3"], threshold: .5, profile: [0, .5, 1], light: [-.3, -1], lit: .5, speed: [4, 0], seed: 525 }),
      { id: "river", kind: "sea", area: [0, 212, W, 108], ramp: ["w0", "w1", "w2", "w3"], cycles: calm ? 0 : 3, streak: [14, 3], value: [.4, .3], chop: .8, glint: { x: 40, w0: 4, w1: 30, ramp: ["w3", "w4"] } },
      shoal,
      { id: "spino", kind: "image", sprite: sp, keys: K, area: [0, 150, W, 134] },
      rimGlow(["spino"], 40, 150, "k4", ["o1", "o2", "o3", "s1", "s2"], [.3, .5], 180),
      { id: "surface", kind: "sea", area: [0, 282, W, 38], ramp: ["w0", "w1", "w2", "w3"], cycles: calm ? 0 : 3, streak: [12, 3], value: [.4, .3], chop: .8 },
      plane("spray", [40, 230, 120, 60], spray),
      near,
      { kind: "rain", area: [0, 0, W, H], count: calm ? 30 : 70, slope: .25, len: [4, 9], ramp: ["k3", "k4"], speed: calm ? 0 : 3, seed: 526 },
    ] };
  return sceneOf("spinoRex", "The Spinosaurus", sc, 8000, calm ? 2000 : 4600, calm, calm ? {} : { camera: { from: [0, 0], to: [0, 0], shake: 1.2, shakeAt: [3700, 4200] } });
}

// The Earth Apatosaurus: dawn in the fern forest. Rings run across a puddle in front with each far footfall; then, over the black
// canopy, against the rising sun, a long neck rises, the sprout on its crown catching the light.
const APATO_SCENE = f({ ink: "#08060a", a0: "#122416", a1: "#1e4224", a2: "#326a34", a3: "#4e9844", a4: "#80c46a", mo0: "#24180e", mo1: "#402c16", mo2: "#624624", mo3: "#8a6836", gr0: "#24501a", gr1: "#428028", gr2: "#86c448", rm: "#fff0c4", ey: "#ffd24a",
  s0: "#141430", s1: "#30264a", s2: "#6a3a58", s3: "#b45a5a", s4: "#ec9a5e", s5: "#ffd28a", su: "#fff4d4", c0: "#0c100c", c1: "#141c14", c2: "#22301e", m0: "#4a3a4a", m1: "#7a5a62", m2: "#b07c70", pw0: "#100e14", pw1: "#2a2230", pw2: "#7a5260", pw3: "#e8a070", tx: "#fff4e0" });
function* apatoScene(seq, calm) {
  const W = 180, H = 320, light = backlight([.2, -.95], [.1, -.6, .5], { keyK: .45, amb: .05, rimK: 2.4, rough: .2 });
  const poses = calm ? { up: [{ neck: 1 }] } : { walk: walkPoses({ neck: 0 }), up: [{ neck: 1 }] };
  const ap = yield* sculptSprite((pose, o) => apatoSculpt(pose, o, 1.25), poses, { w: 200, h: 220, o: [124, 214], mats: APATO4_MATS, light, seed: 8503, fps: 4 });
  const canopy = yield* rockLayer("canopy", W, H, [[treeline(222, 40, 262, 535, 6, [[8, 18, 50], [176, 20, 60]]), { ramp: ["ink", "c0", "c1", "c2"], cell: 4, stretch: [.6, 1.8], key: [.1, -.8, .4], value: .1, gain: .4, lip: "m0", lipW: 1, lipMin: .5, seed: 536 }]]);
  const ground = yield* rockLayer("ground", W, H, [[[[-4, 258], [60, 254], [120, 258], [184, 254], [184, 330], [-4, 330]], { ramp: ["ink", "c0", "c1", "c2"], cell: 6, stretch: [2, .5], key: [0, -.8, .4], value: .05, gain: .45, lip: null, seed: 531 }]]);
  const ferns = blank(W, H); [[-4, 330, 80, 41], [28, 336, 50, 43], [156, 334, 70, 45], [186, 328, 60, 47]].forEach(([x, y, sz, sd]) => paintFern(ferns, W, H, x, y, sz, ["ink", "ink", "c0", "c1"], sd)); yield;
  const pg = blank(W, H), pp = Array.from({ length: 24 }, (_, i) => [92 + Math.cos(i / 24 * Math.PI * 2) * (40 + vnoise(i, 1, 9) * 4), 292 + Math.sin(i / 24 * Math.PI * 2) * (7 + vnoise(i, 2, 9) * 2)]);
  paintBand(pg, W, H, pp, ["pw3", "pw2", "pw1", "pw0"], 284, 300, { grain: .3, tx: 8, ty: 1.5, seed: 537 }); const puddle = gridSprite("puddle", pg, W, H); yield;
  const steps = [.8, 2, 3.2, 4.4];
  const rings = calm ? [] : steps.flatMap((t, i) => [0, 1].map((k) => ({ shape: "circle", x: 92, y: 292, r: 0, stroke: k ? "pw2" : "pw3", keys: [{ t: 0, alpha: 0, r: 0 }, { t: t + k * .12, alpha: 1, r: 1 }, { t: t + k * .12 + 1.1, alpha: 0, r: 26 + k * 4 }], squash: .3 })));
  const K = calm ? keysOf([[0, 70, 268, "up"]]) : keysOf([[0, 30, 268, "walk"], [4.6, 64, 268], [4.7, null, null, "up"], [8.6, 72, 268]]);
  const sc = { id: "apatoDawn", w: W, h: H, period: 8, still: .3, seed: 8530, palette: APATO_SCENE,
    layers: [
      { id: "sky", kind: "sky", stops: [[0, "s0"], [50, "s1"], [100, "s2"], [140, "s3"], [180, "s4"], [210, "s5"]] },
      { kind: "disc", x: 104, y: 176, r: 30, ramp: ["s5", "su"], texture: 0, light: [0, -1] },
      { kind: "glow", x: 104, y: 176, r: 170, squash: 1.1, tint: "su", amounts: [.15, .3, .45], into: ["s1", "s2", "s3", "s4", "s5", "m1", "m2"], only: ["sky", "clouds"], falloff: 1.2 },
      smokeOf(calm, "clouds", [0, 20, W, 150], { scale: [70, 14], ramp: ["s1", "s2", "m1", "s3"], rim: "s4", rimAt: .5, threshold: .5, profile: [0, .4, 1], light: [.1, 1], lit: .6, speed: [2, 0], seed: 532 }),
      // pass 5: the treeline stands behind it, so its whole back rides clear above the forest instead of showing through gaps
      smokeOf(calm, "haze", [0, 196, W, 60], { scale: [46, 10], ramp: ["m0", "m1", "m2"], threshold: .52, profile: [0, .5, 1], light: [0, -1], lit: .6, speed: [1, 0], seed: 533 }),
      canopy,
      { id: "apato", kind: "image", sprite: ap, keys: K, area: [0, 40, W, 230] },
      rimGlow(["apato"], 104, 176, "s5", ["a1", "a2", "mo1", "mo2"], [.2, .4], 160),
      smokeOf(calm, "hazeNear", [0, 236, W, 30], { scale: [40, 8], ramp: ["m0", "m1", "m2"], threshold: .56, profile: [0, .5, 1], light: [0, -1], lit: .6, speed: [2, 0], seed: 538 }),
      ground,
      puddle,
      plane("rings", [50, 278, 84, 28], rings),
      gridSprite("ferns", ferns, W, H),
      { kind: "particles", area: [0, 120, W, 140], count: calm ? 0 : 14, drift: [4, -4], wobble: 4, bob: 3, ramp: ["s4", "su"], cycles: 1, spread: 1, seed: 534 },
    ] };
  return sceneOf("earthApato", "The Earth Apatosaurus", sc, 8600, calm ? 2000 : 6200, calm);
}

// The Pachydomus: two on a sunset ridge. They lower their domes and charge; the domes meet with a crack that shakes the frame and
// throws sparks of grit; one is thrown back over the crest, and the other stands alone against the sun, head high.
const PACHY_SCENE = f({ ink: "#0a0808", q0: "#14261a", q1: "#22462a", q2: "#3a7234", q3: "#5c9c48", q4: "#8ec66a", qb: "#d4e2a2", d0: "#56360e", d1: "#a2721a", d2: "#dcaa2e", d3: "#f2d25c", d4: "#fff0a4", rm: "#fff0c0", ey: "#ffd24a",
  s0: "#1a0e22", s1: "#3a1834", s2: "#7a2a3a", s3: "#c0483a", s4: "#ee8a3e", s5: "#ffc860", su: "#fff2c8", c0: "#22141e", c1: "#40202a", c2: "#6e3034", r0: "#140c0e", r1: "#24161a", r2: "#3a2224", r3: "#5a3028", tx: "#fff4e0" });
function* pachyScene(seq, calm) {
  const W = 180, H = 320, light = backlight([0, -1], [0, -.6, .5], { keyK: .45, amb: .05, rimK: 2.4, rough: .2 });
  const poses = calm ? { stand: [{}] } : { run: walkPoses({ run: 1, butt: .7 }), butt: [{ butt: 1 }], stand: [{}], fall: [{ butt: -.6 }] };
  const pa = yield* sculptSprite((pose, o) => pachySculpt(pose, o, 1.55), poses, { w: 202, h: 138, o: [110, 134], mats: PACHY4_MATS, light, seed: 8504, fps: 10 });
  const far = yield* rockLayer("far", W, H, [[[[-4, 214], [30, 206], [60, 210], [96, 198], [130, 206], [184, 200], [184, 236], [-4, 236]], { ramp: ["c0", "c1", "c2"], cell: 6, stretch: [1.8, .6], key: [0, -.8, .5], value: .25, gain: .4, lip: "s4", lipW: 1, lipMin: .5, seed: 541 }]]);
  const ridge = yield* rockLayer("ridge", W, H, [[[[-4, 250], [20, 240], [50, 232], [90, 228], [130, 232], [160, 240], [184, 248], [184, 330], [-4, 330]], { ramp: ["ink", "r0", "r1", "r2", "r3"], cell: 7, stretch: [1.6, .7], key: [0, -.8, .4], value: -.05, gain: .45, lip: "s5", lipW: 1, lipMin: .3, seed: 542, fade: [236, 320, .7] }]]);
  const A = calm ? keysOf([[0, 90, 230, "stand"]]) : keysOf([[0, -30, 238, "run"], [2.6, 34, 229], [2.7, null, null, "butt"], [3.4, null, null, "stand"], [3.8, 78, 229]]);
  const B = calm ? [{ t: 0, x: 200, y: 240, pose: "stand", flip: true, alpha: 0 }] : keysOf([[0, 230, 240, "run", { flip: true }], [2.6, 146, 229], [2.7, null, null, "butt"], [3.0, 156, 230, "fall"], [3.6, 170, 250, null, { alpha: 1 }], [4.2, 196, 270, null, { alpha: 0 }]]);
  const sc = { id: "pachyRidge", w: W, h: H, period: 8, still: .3, seed: 8540, palette: PACHY_SCENE,
    layers: [
      { id: "sky", kind: "sky", stops: [[0, "s0"], [70, "s1"], [130, "s2"], [180, "s3"], [208, "s4"], [226, "s5"]] },
      { kind: "disc", x: 92, y: 214, r: 30, ramp: ["s5", "su"], texture: 0, light: [0, -1] },
      { kind: "glow", x: 92, y: 214, r: 170, squash: 1.1, tint: "su", amounts: [.15, .3, .45], into: ["s1", "s2", "s3", "s4", "s5", "c1", "c2"], only: ["sky", "clouds"], falloff: 1.2 },
      smokeOf(calm, "clouds", [0, 10, W, 170], { scale: [64, 16], ramp: ["s1", "s2", "c2", "s3"], rim: "s5", rimAt: .5, threshold: .48, profile: [0, .4, 1.1], light: [0, 1], lit: .7, speed: [2, 0], seed: 543 }),
      far,
      smokeOf(calm, "haze", [0, 206, W, 40], { scale: [46, 8], ramp: ["c1", "c2", "s3"], threshold: .52, profile: [0, .5, 1], light: [0, -1], lit: .6, speed: [2, 0], seed: 544 }),
      ridge,
      { id: "grass", kind: "grass", line: [[-4, 248], [50, 232], [90, 228], [130, 232], [184, 247]], depth: 10, count: 160, h: [2, 7], ramp: ["r1", "r2", "r3"], near: ["ink", "r0", "r1"], bias: 1.4, wind: { k: 2, wave: 60, amp: calm ? 0 : 2 }, seed: 545 },
      { id: "pB", kind: "image", sprite: pa, keys: B, area: [0, 120, W, 160] },
      { id: "pA", kind: "image", sprite: pa, keys: A, area: [0, 120, W, 130] },
      rimGlow(["pA", "pB"], 92, 214, "s5", ["q1", "q2", "q3", "d1", "d2"], [.35, .6], 170),
      plane("crack", [60, 170, 80, 60], calm ? [] : burst(100, 206, 2.7, ["su", "s5", "d3"], 6, 14)),
      { kind: "particles", area: [0, 150, W, 120], count: calm ? 0 : 14, drift: [16, -4], wobble: 4, bob: 2, ramp: ["s4", "s5"], cycles: 1, spread: 2, seed: 546 },
    ] };
  return sceneOf("pachy", "The Pachydomus", sc, 7600, calm ? 2000 : 2700, calm, calm ? {} : { camera: { from: [0, 0], to: [0, 0], shake: 1.4, shakeAt: [2700, 3100] } });
}

// The Ancient Ankylosaurus: a gorge at dusk, a shaft of light falling through it. A boulder by the path stirs, rises and uncurls
// into the armoured beast; it swings its club and a standing rock bursts into grit.
const ANKY_SCENE = f({ ink: "#08070a", k0: "#2a2018", k1: "#544430", k2: "#847052", k3: "#b09a74", k4: "#d4c29a", bn: "#ece0c6", rm: "#fff0d0", ey: "#ffd24a",
  s0: "#141022", s1: "#2a1c34", s2: "#5a3040", s3: "#a0503e", s4: "#e08a4a", s5: "#ffc874", g0: "#100c10", g1: "#1e1820", g2: "#302630", g3: "#4a3a3e", g4: "#6e5248", g5: "#9a7056", m0: "#3a2a34", m1: "#6a4a4a", m2: "#a87262", tx: "#fff2e0" });
function* ankyScene(seq, calm) {
  const W = 180, H = 320, light = backlight([.7, -.7], [.4, -.7, .5], { keyK: .55, amb: .05, rimK: 2.2, rough: .2 });
  const poses = calm ? { stand: [{}] } : { curl: [{ curl: 1 }], half: [{ curl: .5 }], stand: [{}], swing: [{ swing: 1 }], back: [{ swing: -.4 }] };
  const an = yield* sculptSprite((pose, o) => ankySculpt(pose, o, 1.5), poses, { w: 214, h: 100, o: [124, 96], mats: ANKY4_MATS, light, seed: 8505, fps: 3 });
  const walls = yield* rockLayer("walls", W, H, [
    [[[-4, -24], [44, -24], [46, -4], [50, 40], [42, 90], [54, 140], [48, 190], [60, 230], [70, 262], [-4, 262]], { ramp: ["ink", "g0", "g1", "g2", "g3", "g4", "g5"], cell: 9, stretch: [.6, 1.6], slope: .2, key: [.7, -.4, .5], value: -.12, gain: .5, fade: [120, 262, .4], lip: "s4", lipW: 1, lipMin: .62, crack: .14, seed: 551, light: [{ x: 120, y: 140, r: 90, sx: .6, sy: 1.4, k: .25 }] }],
    [[[184, -24], [136, -24], [135, -4], [130, 50], [140, 100], [126, 150], [134, 200], [120, 240], [112, 262], [184, 262]], { ramp: ["ink", "g0", "g1", "g2", "g3"], cell: 9, stretch: [.6, 1.6], slope: -.2, key: [-.6, -.4, .5], value: -.1, gain: .4, lip: "g4", lipW: 1, lipMin: .5, crack: .14, seed: 552 }]]);
  const floor = yield* rockLayer("floor", W, H, [[[[-4, 250], [184, 246], [184, 330], [-4, 330]], { ramp: ["ink", "g0", "g1", "g2", "g3", "g4"], cell: 7, stretch: [2, .5], key: [.4, -.8, .4], value: .05, gain: .55, lip: null, seed: 553, light: [{ x: 96, y: 262, r: 60, sx: 1.6, sy: .5, k: .3 }], fade: [256, 330, .5] }]]);
  const pillar = gridImage((() => { const g = blank(40, 52); paintRock(g, 40, 52, [[6, 52], [4, 30], [10, 10], [20, 2], [30, 8], [36, 30], [34, 52]], { ramp: ["ink", "g1", "g2", "g3", "g4", "g5"], cell: 6, key: [-.5, -.6, .6], value: .05, gain: .7, lip: "s4", lipW: 1, lipMin: .4, seed: 554 }); return g; })(), 40, 52, 20, 52); yield;
  const near = yield* rockLayer("near", W, H, [[[[-4, 292], [30, 296], [60, 306], [100, 312], [140, 304], [184, 296], [184, 330], [-4, 330]], { ramp: ["ink", "ink", "g0"], cell: 6, key: [.4, -.8, .5], value: 0, gain: .35, lip: null, seed: 555 }]]);
  const K = calm ? keysOf([[0, 76, 270, "stand"]]) : keysOf([[0, 76, 272, "curl"], [1.6, null, null, "half"], [2.1, null, null, "stand"], [3.4, null, null, "back"], [3.9, null, null, "swing"], [4.6, null, null, "stand"]]);
  const PK = calm ? [{ t: 0, x: 10, y: 270, alpha: 0 }] : [{ t: 0, x: 10, y: 270, alpha: 1 }, { t: 3.94, alpha: 1 }, { t: 3.96, alpha: 0 }];
  const sc = { id: "ankyGorge", w: W, h: H, period: 8, still: .3, seed: 8550, palette: ANKY_SCENE,
    layers: [
      { id: "sky", kind: "sky", stops: [[0, "s0"], [60, "s1"], [130, "s2"], [190, "s3"], [230, "s4"]] },
      { kind: "glow", x: 92, y: 220, r: 140, squash: 1.4, tint: "s5", amounts: [.15, .3], into: ["s2", "s3", "s4", "m1", "m2"], only: ["sky", "clouds"], falloff: 1.3 },
      smokeOf(calm, "clouds", [40, 0, 100, 200], { scale: [40, 20], ramp: ["s1", "s2", "m1", "s3"], rim: "s4", rimAt: .5, threshold: .5, profile: [0, .4, 1], light: [0, 1], lit: .6, speed: [0, -1], seed: 556 }),
      walls,
      smokeOf(calm, "dustHaze", [0, 200, W, 60], { scale: [40, 10], ramp: ["m0", "m1", "m2"], threshold: .52, profile: [0, .5, 1], light: [.4, -1], lit: .6, speed: [1, 0], seed: 557 }),
      floor,
      { id: "pillar", kind: "image", sprite: pillar, keys: PK, area: [0, 210, 60, 70] },
      { id: "anky", kind: "image", sprite: an, keys: K, area: [0, 176, W, 104] },
      rimGlow(["anky", "pillar"], 120, 140, "s4", ["k1", "k2", "k3", "g2", "g3"], [.3, .5], 190),
      plane("grit", [0, 220, 80, 60], calm ? [] : burst(28, 250, 3.95, ["g4", "g5", "k3"], 7, 18)),
      smokeOf(calm, "dust", [0, 250, W, 40], { scale: [30, 8], ramp: ["g2", "g3", "m1"], threshold: .6, profile: [0, .5, 1], light: [.4, -1], lit: .5, speed: [2, 0], seed: 558 }),
      near,
      { kind: "particles", area: [60, 60, 70, 200], count: calm ? 0 : 20, drift: [2, 8], wobble: 3, bob: 2, ramp: ["s4", "s5"], cycles: 1, spread: 1, seed: 559 },
    ] };
  return sceneOf("ankylo", "The Ancient Ankylosaurus", sc, 7800, calm ? 2000 : 4800, calm, calm ? {} : { camera: { from: [0, 0], to: [0, 0], shake: 1, shakeAt: [3950, 4300] } });
}
// ------------------------------------------------------------------ the Sun Titan, sculpted
// As the game draws it (sun-titan-render.ts): a great tawny lion, its mane a ruff of living flame, its face blazing like the sun,
// a flame for the tuft of its tail. Built as a lion: deep chest and heavy shoulders, the waist drawn up, hard round haunches,
// thick forelegs on broad paws, the hind legs bent at the hock. The mane is three layers of flame tongues licking back from
// the face, deep red behind, orange, gold in front; `flick` shifts every tongue so the frames burn.
const SUN4_MATS = f({
  hide: { ramp: ["ink", "l0", "l1", "l2", "l3", "l4"], tex: "fur", texK: .5, bump: 1.4, rim: "fl3" },
  belly: { ramp: ["ink", "l0", "l1", "l3", "l4", "l4"], tex: "fur", texK: .4, bump: 1.2, rim: "fl3" },
  far: { ramp: ["ink", "ink", "l0", "l1", "l2"], tex: "fur", texK: .4, bump: 1, rim: "l2" },
  mane0: { ramp: ["fl0", "fl0", "fl1", "fl2"], tex: "fur", texK: .4, emit: .25, rim: "fl2" },
  mane1: { ramp: ["fl1", "fl2", "fl3", "fl4"], tex: "fur", texK: .4, emit: .35, rim: "fl4" },
  mane2: { ramp: ["fl2", "fl3", "fl4", "fc"], tex: "fur", texK: .3, emit: .5, rim: "fc" },
  face: { ramp: ["fl3", "fl4", "fl4", "fc"], emit: .7, tex: "soft", texK: .5, rim: "fc" },
  core: { ramp: ["fl4", "fc", "fc"], emit: 1, rim: "fc" },
  nose: { ramp: ["fl1", "fl2", "fl3"], emit: .2 },
  claw: { ramp: ["ink", "l2", "l4"] },
  eye: { ramp: ["fl1", "fl1", "ink"], emit: .1 },
});
function sunSculpt({ phase = 0, walk = 0, head = 0, jaw = 0, flick = 0, roar = 0 } = {}, o = [0, 0], K = 1) {
  const R = sculptRig(o, K), g = gait(phase, walk, .42, 4.5), hipY = -40, shY = -41, hip = [-21, hipY], sh = [19, shY];
  const foreJ = [[1.5, .5], [1.5, .9], [3, 1]], hindJ = [[4, .4], [-4.5, .76], [-1, 1]];
  limb(R, [sh[0] + 6, shY + 6], foreJ, [7, 5.4, 4.4, 4.6], [9, 12, 8, 0, 4, .1], [6, 2.8, 4.5, 2], g.sw(0), g.lf(0), "far", 2, -12);
  limb(R, [hip[0] + 6, hipY + 5], hindJ, [8, 5.2, 3.8, 4.2], [11, 14, 9, -1, 4, -.2], [6, 2.6, 4.5, 2], g.sw(Math.PI), g.lf(Math.PI), "far", 2, -12);
  // the tail: low from the croup, curving down and up to its flame
  const tb = [hip[0] - 10, hipY - 6], ST = sweptTail(R, [[tb[0] + 2, tb[1] - 1], [tb[0] - 9, tb[1] + 9], [tb[0] - 19, tb[1] + 10 - flick], [tb[0] - 25, tb[1] + 3 - flick * 2], [tb[0] - 27, tb[1] - 5 - flick * 3]], 3.8, 1.6, [[0, "hide"]], -2, -3, 24);
  // the flame tuft grows out of the tip along its line
  const stt = ST.tan[ST.n], tf = [ST.pts[ST.n][0] + stt[0] * 3, ST.pts[ST.n][1] + stt[1] * 3], fa = Math.atan2(stt[1], stt[0]) + Math.PI / 2;
  const sb = ST.pts[ST.n], ta2 = Math.atan2(stt[1], stt[0]); void tf; void fa;
  for (let i = 0; i < 5; i++) { const ang = ta2 + (i - 2) * .38 + Math.sin(i * 2.3) * .1 - flick * .2, L2 = 11 + (2 - Math.abs(i - 2)) * 3, m1 = [sb[0] + Math.cos(ang) * L2 * .45, sb[1] + Math.sin(ang) * L2 * .45], end = [sb[0] + Math.cos(ang + .25) * L2, sb[1] + Math.sin(ang + .25) * L2];
    R.c(sb, m1, ST.rad[ST.n], 3, i % 2 ? "mane0" : "mane1", 0, -1.5, -1); R.c(m1, end, 3, .3, i % 2 ? "mane0" : "mane1", 0, -1, -.5); }
  R.c(sb, [sb[0] + stt[0] * 7, sb[1] + stt[1] * 7], 2.2, .9, "face", 0, 0, 0);
  const by = g.bob * .7;
  R.e([hip[0], hipY - 5 + by, 0], [12, 11, 12], "hide", 0); R.e([0, -44 + by, 1], [24, 11.5, 12], "hide", 0); R.e([sh[0], shY - 5 + by, 2], [13.5, 13.5, 13], "hide", .1);
  R.e([sh[0] - 3, shY + 4 + by, 6], [12, 5.5, 10], "belly", .25);
  limb(R, [hip[0] + 1, hipY + 3], hindJ, [9, 5.8, 4.2, 4.6], [12, 15, 9, -1, 4, -.2], [6.5, 2.8, 5, 2], g.sw(0), g.lf(0), "hide", 1, 8);
  limb(R, [sh[0] + 1, shY + 5], foreJ, [7.6, 6, 4.8, 5], [10, 13, 9, 0, 4, .1], [6.5, 3, 5, 2], g.sw(Math.PI), g.lf(Math.PI), "hide", 1, 8);
  // the neck and the head, held high; `head` lifts it to roar
  const nk = [sh[0] + 6, shY - 12], a = head, Hd = (x, y) => turn([nk[0] + x, nk[1] + y], nk, a);
  R.c([sh[0] + 2, shY - 2], Hd(8, -6), 12, 9, "hide", 1, 4, 6);
  const hc = Hd(12, -8); const mz = Hd(20, -4), jw = turn(Hd(18, 1), Hd(12, -2), jaw * .5);
  // the mane: tongues of flame round the face, licking out then back and up, longest over the crown and nape
  const tongue = (ang, L, r0, z, m, i) => { const w = Math.sin(flick * 6.28 + i * 1.9) * .16, ox = Math.cos(ang + w), oy = Math.sin(ang + w), b = [hc[0] + ox * 6, hc[1] + oy * 6], up = .3 + roar * .05;
    const m1 = [b[0] + ox * L * .42 - L * .06, b[1] + oy * L * .42 - L * .06], m2 = [m1[0] + ox * L * .28 - L * .08, m1[1] + oy * L * .22 - L * up * .4 + Math.sin(i + flick * 6.28) * 1.5], t2 = [m2[0] + ox * L * .14 - L * .06, m2[1] - L * up * .6];
    R.c(b, m1, r0, r0 * .78, m, 0, z, z - 1); R.c(m1, m2, r0 * .78, r0 * .46, m, 0, z - 1, z - 2); R.c(m2, t2, r0 * .46, .3, m, 0, z - 2, z - 3); };
  const amp = 1 + roar * .3, reach = (ang) => 1 + Math.max(0, -Math.cos(ang)) * .45 + Math.max(0, -Math.sin(ang)) * .25;
  R.e([hc[0] - 5, hc[1] + 2, -6], [16 * amp, 17 * amp, 6], "mane0", a, 0); R.e([hc[0] - 2, hc[1] + 1, 0], [12.5 * amp, 13 * amp, 6], "mane1", a, 0); R.e([hc[0] - 4, hc[1] + 12, 2], [9, 9, 6], "mane1", a, 0);
  for (let i = 0; i < 16; i++) { const ang = i / 16 * Math.PI * 2 + a; tongue(ang, 15 * reach(ang) * amp + (i % 3) * 3, 7, -4, "mane0", i); }
  for (let i = 0; i < 13; i++) { const ang = (i + .5) / 13 * Math.PI * 2 + a; tongue(ang, 11 * reach(ang) * amp + (i % 2) * 3, 5.4, 2, "mane1", i + 20); }
  for (let i = 0; i < 10; i++) { const ang = Math.PI * .55 + i / 9 * Math.PI * 1.25 + a; tongue(ang, 7 * reach(ang) * amp + (i % 2) * 2, 3.6, 7, "mane2", i + 40); }
  // the face: no features, only blaze (Tim): a radiant core in a burning halo, the muzzle and jaw a lion's outline in the light
  R.e([hc[0] + 1, hc[1], 9], [11, 10.5, 6], "face", a, 3); R.e([mz[0], mz[1], 10], [6, 4.6, 5], "face", a + .2, 3); R.e([jw[0], jw[1], 9], [5, 3, 4], "face", a + .3 + jaw * .5, 3);
  R.e([hc[0] + 3, hc[1] + 1, 15], [7.5, 7.2, 4], "core", a, 0); R.e([hc[0] + 3.5, hc[1] + 1, 18], [4, 3.8, 2], "core", a, 0);
  return R.P;
}
SCULPT_DEBUG.sun = { palette: f({ ink: "#120808", l0: "#3a1c10", l1: "#6e3a18", l2: "#a8642a", l3: "#d6943e", l4: "#f2c070", fl0: "#5a1008", fl1: "#a8240c", fl2: "#e05a14", fl3: "#f89a2a", fl4: "#ffd25a", fc: "#fff6d0" }),
  paint: (pose = {}) => paintBody(sunSculpt(pose, [100, 130], 1.4), { w: 210, h: 140, mats: SUN4_MATS, light: backlight([-.6, -.7], [.6, -.5, .6], { keyK: .7, amb: .08, rough: .2 }), seed: 8601 }) };
// The Sun Titan: the desert in the last of the night. A dawn seems to come up behind the great dune, but the light is a head:
// the Titan climbs onto the crest, its flame mane lighting the sand and the sky round it, stands against the stars and roars,
// the mane flaring; sparks stream off it on the wind and sand smokes off the crests.
const SUN_SCENE = f({ ink: "#0a0608", l0: "#36180e", l1: "#6a3618", l2: "#a4602a", l3: "#d4923e", l4: "#f2c070", fl0: "#5a1008", fl1: "#a8240c", fl2: "#e05a14", fl3: "#f89a2a", fl4: "#ffd25a", fc: "#fff6d0", claw: "#2a1810",
  s0: "#06081a", s1: "#10143a", s2: "#221e4e", s3: "#4a2a5a", s4: "#8a3e50", s5: "#d0704a", st: "#e8e8ff", d0: "#0e0c1a", d1: "#1e1828", d2: "#342838", d3: "#5a3e42", d4: "#8e5a44", d5: "#c8844a", c0: "#14122a", c1: "#24203e", c2: "#3e2c4c", tx: "#fff4e0" });
function* sunTitanScene(seq, calm) {
  const W = 180, H = 320, light = { key: [.55, -.65, .5], keyK: .7, amb: .05, fill: .05, wrap: .3, gamma: 1.4, rim: [-.6, -.8], rimK: 1.6, outline: "ink", rough: .15 };
  const poses = calm ? { stand: [{ head: -.1, flick: 0 }, { head: -.1, flick: .5 }] }
    : { walk: WALK4.map((phase, i) => ({ phase, walk: 1, flick: i * .25 })), stand: [{ flick: 0 }, { flick: .33 }, { flick: .66 }], roar: [{ head: -.18, jaw: 1, roar: 1, flick: .2 }, { head: -.2, jaw: 1, roar: 1, flick: .7 }] };
  const ln = yield* sculptSprite((pose, o) => sunSculpt(pose, o, 1.3), poses, { w: 200, h: 160, o: [96, 154], mats: SUN4_MATS, light, seed: 8601, fps: 8 });
  const far = yield* rockLayer("farDunes", W, H, [[[[-4, 214], [30, 206], [70, 212], [110, 200], [150, 208], [184, 204], [184, 240], [-4, 240]], { ramp: ["d0", "d1", "d2", "d3"], cell: 9, stretch: [2.4, .5], key: [.2, -.8, .5], value: .2, gain: .35, lip: "d4", lipW: 1, lipMin: .55, seed: 601, upBias: .4, grain: .02, facetK: .05 }]]);
  const crest = yield* rockLayer("crest", W, H, [[[[-4, 262], [26, 250], [56, 238], [84, 232], [108, 233], [134, 240], [160, 250], [184, 258], [184, 330], [-4, 330]], { ramp: ["ink", "d0", "d1", "d2", "d3", "d4", "d5"], cell: 10, stretch: [2.6, .5], key: [.1, -.9, .4], value: .02, gain: .55, lip: "d5", lipW: 1, lipMin: .3, seed: 602, upBias: .4, grain: .03, facetK: .05, fade: [240, 330, .6], light: [{ x: 96, y: 236, r: 80, sx: 1.6, sy: .7, k: .45 }] }]]);
  const near = yield* rockLayer("near", W, H, [[[[-4, 300], [40, 292], [90, 300], [130, 308], [184, 300], [184, 330], [-4, 330]], { ramp: ["ink", "ink", "d0"], cell: 8, stretch: [2.4, .5], key: [.1, -.9, .4], value: 0, gain: .35, lip: "d1", lipW: 1, lipMin: .5, seed: 603 }]]);
  const K = calm ? keysOf([[0, 92, 236, "stand"]]) : keysOf([[0, 70, 300, "walk"], [3.2, 88, 236], [3.3, null, null, "stand"], [4.6, null, null, "roar"], [6.6, null, null, "stand"]]);
  const rise = calm ? {} : { rise: [.6, 3.4] };
  const sc = { id: "sunDunes", w: W, h: H, period: 8, still: .3, seed: 8610, palette: SUN_SCENE,
    layers: [
      { id: "sky", kind: "sky", stops: [[0, "s0"], [80, "s1"], [140, "s2"], [180, "s3"], [208, "s4"]] },
      { id: "stars", kind: "stars", area: [0, 0, W, 190], count: 120, ramp: ["s2", "s3", "st"], twinkle: calm ? 0 : 1, seed: 604 },
      { kind: "glow", x: 100, y: 196, r: 150, squash: 1.1, tint: "fl3", amounts: [.12, .24, .36, .48], into: ["s1", "s2", "s3", "s4", "c1", "c2", "d1", "d2", "d3"], only: ["sky", "clouds", "farDunes"], falloff: 1.4, ...rise },
      smokeOf(calm, "clouds", [0, 90, W, 90], { scale: [70, 12], ramp: ["c0", "c1", "c2", "s4"], rim: "s5", rimAt: .5, threshold: .52, profile: [0, .4, 1], light: [0, 1], lit: .6, speed: [1, 0], seed: 605 }),
      far,
      smokeOf(calm, "sandHaze", [0, 210, W, 40], { scale: [50, 8], ramp: ["d1", "d2", "d3"], threshold: .52, profile: [0, .5, 1], light: [0, -1], lit: .6, speed: [4, 0], seed: 606 }),
      { id: "titan", kind: "image", sprite: ln, keys: K, area: [0, 70, W, 170] },
      { kind: "glow", x: 128, y: 166, r: 84, squash: 1, tint: "fl3", amounts: [.2, .4, .6], into: ["l0", "l1", "l2", "l3", "l4", "fl0", "fl1", "fl2", "fl3", "fl4", "fc"], only: ["titan"], falloff: 1.1, ...rise },
      crest,
      { kind: "glow", x: 96, y: 238, r: 90, squash: 1.8, tint: "fl3", amounts: [.15, .3, .45], into: ["d1", "d2", "d3", "d4", "d5"], only: ["crest"], falloff: 1.2, ...rise },
      smokeOf(calm, "spindrift", [0, 226, W, 30], { scale: [26, 6], ramp: ["d3", "d4", "d5"], threshold: .6, profile: [0, .5, 1], light: [0, -1], lit: .5, speed: [6, 0], seed: 607 }),
      near,
      { kind: "particles", area: [30, 80, 150, 150], count: calm ? 0 : 36, drift: [30, -34], wobble: 4, bob: 2, ramp: ["fl2", "fl3", "fl4"], cycles: 2, spread: 2, seed: 608 },
    ] };
  return sceneOf("sunTitan", "The Sun Titan", sc, 8600, calm ? 2000 : 5400, calm);
}
// ------------------------------------------------------------------ Lumenlynx, sculpted
// As the game draws it (lumen-lynx-render.ts) and as Tim directs (pass 5, after a figure he sent for proportions and
// character): a white, lean and wiry lizard-cat, the shoulder hunched high over a deep chest, a tucked waist, long sinewy
// legs on digitigrade feet with long splayed clawed toes, a compact blunt head with a short rounded muzzle and small dark
// eyes. A cap of crystal quills on the crown runs pale violet to white at the brow, and from the nape a dense, shaggy ridge
// of deep indigo quills runs down the neck and back, thinning to serrations along the tail; the long tail dips low and curls
// up to a dark indigo frond of five blades. The hide is finely pebbled.
const LYNX4_MATS = f({
  hide: { ramp: ["ink", "w0", "w1", "w2", "w3", "w4"], tex: "scales", texK: .32, bump: 1.1, rim: "v4" },
  belly: { ramp: ["ink", "w0", "w1", "w2", "w3", "w4"], tex: "scales", texK: .35, bump: .8, rim: "v3" },
  far: { ramp: ["ink", "ink", "w0", "w1", "w2"], tex: "scales", texK: .3, bump: 1, rim: "w2" },
  tailInk: { ramp: ["ink", "q0", "q1", "q2", "q3", "v3"], tex: "scales", texK: .4, bump: .8, rim: "v4" },
  quill: { ramp: ["ink", "q0", "q1", "q2", "q3", "q4"], tex: "stone", texK: .5, spec: .06, glint: "v4", rim: "q3" },
  frond: { ramp: ["ink", "q0", "q1", "q2", "q3", "q4"], tex: "stone", texK: .3, rim: "v3" },
  quillFar: { ramp: ["ink", "ink", "q0", "q1", "q2"], tex: "stone", texK: .3, rim: "q3" },
  cap: { ramp: ["q0", "v0", "v1", "v2", "v3", "v4"], tex: "bark", texK: .3, spec: .1, glint: "w4", rim: "v4" },
  capLo: { ramp: ["v1", "v2", "v3", "v4", "w3", "w4"], tex: "bark", texK: .25, spec: .1, glint: "w4", rim: "w4" },
  tooth: { ramp: ["w2", "w4", "w4"] },
  mouth: { ramp: ["ink", "v0", "v0"] },
  claw: { ramp: ["ink", "q0", "w1", "w3"], spec: .1, glint: "w4" },
  eye: { ramp: ["ink", "ink", "ink", "q1"], spec: .6, glint: "v4" },
});
// deterministic jitter in [-1, 1]
const jit = (i, s = 0) => { const v = Math.sin(i * 12.9898 + s * 78.233) * 43758.5453; return (v - Math.floor(v)) * 2 - 1; };
// long splayed toes with claws from a foot at `p` (feet on y 0, facing right)
function lynxToes(R, p, m, sg, z, lift = 0) {
  const fy = Math.min(-.6, p[1]) - lift * .2;
  [[-.42, 5.6, -1.6], [-.1, 6.6, 0], [.22, 5.4, 1.6]].forEach(([a, L, dz]) => {
    const t = [p[0] + 1 + Math.cos(a) * L, fy + .4 + Math.sin(a) * L * .25 + .9];
    R.c([p[0] + .5, fy - .4], t, 1.25, .7, m, sg, z + 1 + dz, z + 1 + dz);
    R.c(t, [t[0] + 2, t[1] + .6], .65, .15, "claw", 0, z + 2 + dz, z + 2 + dz);
  });
}
function lynxSculpt({ phase = 0, walk = 0, head = 0, jaw = 0, crouch = 0, fan = 1 } = {}, o = [0, 0], K = 1) {
  // a stalking build: the shoulder blades ride high above a deep chest, the waist tucks, the haunch is lean, and the legs
  // are long, the hind digitigrade with a high hock and a tendon down the back of the shin
  const R = sculptRig(o, K), g = gait(phase, walk, .45, 5), cr = crouch * 5, by = g.bob * .5;
  const hip = [-26, -35 + cr * .5], sh = [20, -42 + cr], hipY = hip[1], shY = sh[1];
  const foreJ = [[-5, .4], [2, .84], [4, 1]], hindJ = [[9, .4], [-5, .76], [0, 1]];
  // far legs, a step darker and behind
  const fF = limb(R, [sh[0] + 6, shY + 9], foreJ, [4.4, 3, 2, 1.8], [5.5, 8.5, 6, 0, 2, .15], null, g.sw(0), g.lf(0), "far", 2, -12);
  const fH = limb(R, [hip[0] + 7, hipY + 5], hindJ, [5.6, 2.8, 1.8, 1.7], [7, 10, 6.5, 2, 3, -.3], null, g.sw(Math.PI), g.lf(Math.PI), "far", 2, -12);
  lynxToes(R, fF[fF.length - 1], "far", 2, -12); lynxToes(R, fH[fH.length - 1], "far", 2, -12);
  // the tail: low from the croup, dipping near the ground, curling up to the frond; the last spans darken to indigo
  const T = sweptTail(R, [[hip[0] - 6, hipY - 3], [hip[0] - 20, hipY + 9], [-56, -12], [-71, -12], [-80, -22], [-80, -35], [-76, -44]], 5.6, 1.7, [[0, "hide"], [.72, "tailInk"]], -2, -3, 36);
  // the serrations along its top edge (the side the curl turns toward), one continuous run shrinking to the tip
  for (let i = 2; i < T.n - 2; i += 2) { const k = i / T.n, [px, py] = T.pts[i], [tx, ty] = T.tan[i], nx = -ty, ny = tx, r = T.rad[i], L2 = 4.4 - k * 3;
    R.c([px + nx * r * .6, py + ny * r * .6], [px + nx * (r + L2) - tx * 1.8, py + ny * (r + L2) - ty * 1.8], 1.4 - k * .7, .2, "quill", 0, 2, 2); }
  // the frond: five dark indigo blades growing out of the already-indigo tip, starting at its width, fanned along its line
  const tip = T.pts[T.n], [ttx, tty] = T.tan[T.n], base = [tip[0] - ttx * 1.5, tip[1] - tty * 1.5], ta = Math.atan2(tty, ttx);
  for (let i = 0; i < 5; i++) { const ang = ta + (i - 2) * .48 * fan, L2 = 15 - Math.abs(i - 2) * 1.2, m1 = [base[0] + Math.cos(ang) * L2 * .55, base[1] + Math.sin(ang) * L2 * .55], end = [base[0] + Math.cos(ang) * L2, base[1] + Math.sin(ang) * L2];
    R.c(base, m1, T.rad[T.n] * .9, 3, "frond", 0, -1.5, -1 + i * .2); R.c(m1, end, 3, .5, "frond", 0, -1 + i * .2, -.5); }
  // the body: lean haunch, tucked waist, deep chest, a high hump of shoulder blades
  R.e([hip[0], hipY - 1 + by, 1], [10, 9, 8.5], "hide", -.1);
  R.c([hip[0] + 5, hipY - 2 + by], [sh[0] - 9, shY + 4 + by], 8.8, 11, "hide", 1, 2, 2);
  R.e([sh[0] - 3, shY + 6 + by, 2], [14, 13.5, 11], "hide", .1);
  R.e([sh[0] - 2, shY - 6 + by, 3], [11, 8.5, 9], "hide", -.25);
  R.e([sh[0] - 6, shY + 13 + by, 0], [10, 5.5, 9], "belly", .15);
  // near legs, long and sinewy, with a tendon down the back of the hind shin
  const nH = limb(R, [hip[0] + 2, hipY + 4], hindJ, [6.4, 3.2, 2, 1.9], [7.5, 10.5, 6.5, 2, 3, -.3], null, g.sw(0), g.lf(0), "hide", 1, 8);
  R.c([nH[2][0] - 1.8, nH[2][1] - .5], [nH[1][0] - 2.6, nH[1][1] + 3], .9, 1.1, "hide", 1, 11, 11);
  R.c([nH[1][0] + 1.5, nH[1][1] - 3], [nH[1][0] - .5, nH[1][1] + 4], 1.2, 1, "hide", 1, 12, 12);
  const nF = limb(R, [sh[0] + 1, shY + 8], foreJ, [5.6, 3.4, 2.2, 2], [6.5, 10, 7, 1, 2, .15], null, g.sw(Math.PI), g.lf(Math.PI), "hide", 1, 8);
  R.c([nF[1][0] - 1.6, nF[1][1] - 2], [nF[1][0] - 1, nF[1][1] + 5], 1.2, .9, "hide", 1, 12, 12);
  lynxToes(R, nH[nH.length - 1], "hide", 1, 8, g.lf(0)); lynxToes(R, nF[nF.length - 1], "hide", 1, 8, g.lf(Math.PI));
  // the neck, short and thick, and the compact blunt head
  const nk = [sh[0] + 9, shY - 1 + by + cr * .4], a = head, Hd = (x, y) => turn([nk[0] + x, nk[1] + y], nk, a);
  R.c([sh[0] + 2, shY + 1 + by], Hd(5, 0), 9, 6.8, "hide", 1, 4, 6);
  const sk = Hd(10, -2); R.e([sk[0], sk[1], 9], [7.4, 6.6, 7.5], "hide", a, 3);
  const ck = Hd(8, 2.5); R.e([ck[0], ck[1], 10], [5.2, 4.4, 6], "hide", a, 3);
  const mz = Hd(17.5, 1.6); R.e([mz[0], mz[1], 11], [5, 3.8, 5.5], "hide", a + .1, 3);
  const br = Hd(12.5, -4.4); R.e([br[0], br[1], 14], [3.2, 1.4, 2], "hide", a - .15, 3);
  const jw0 = Hd(9, 4), jw1 = turn(Hd(18, 4.6), jw0, jaw * .6); R.c(jw0, jw1, 3.2, 2.2, "hide", 3, 9, 9);
  if (jaw > .1) { R.c(Hd(10, 3.4), along([jw0, jw1], .85), 1.7, 1.3, "mouth", 0, 9, 9); [.6, .92].forEach((k) => { const t1 = along([Hd(10, 3), Hd(18.5, 3.4)], k); R.c([t1[0], t1[1]], [t1[0] + .3, t1[1] + 2.4], .8, .2, "tooth", 0, 12, 12); const b1 = along([jw0, jw1], k); R.c([b1[0], b1[1] - 1.5], [b1[0] + .3, b1[1] - 3.3], .7, .2, "tooth", 0, 11, 11); }); }
  const ey = Hd(13.5, -2.4); R.e([ey[0], ey[1], 19], [1.9, 1.3, 1], "eye", a - .2, 0);
  if (jaw <= .1) R.c(Hd(10.5, 3.8), Hd(19.5, 4), .55, .45, "mouth", 0, 16, 17);
  const ns = Hd(21.6, .2); R.e([ns[0], ns[1], 18], [.7, .6, .5], "mouth", 0, 0);
  // the crest ridge: dense, shaggy indigo quills from the nape over the shoulders and down the back to the croup, three rows
  const path = [Hd(3, -6), [sh[0] + 2, shY - 11 + by], [sh[0] - 12, shY - 11 + by], [-6, shY - 4 + by], [hip[0] + 4, hipY - 9 + by], [hip[0] - 6, hipY - 7]];
  for (const [row, n, z, mat, sl, da] of [[0, 28, 1, "quillFar", 1.2, -.2], [1, 30, 7, "quill", 1, 0], [2, 22, 13, "quill", .7, .45]]) {
    for (let i = 0; i < n; i++) { const k = (i + .5 * row) / n, b = along(path, k), bell = Math.exp(-((k - .26) ** 2) / .07), L2 = (4 + 15 * bell) * sl * (1 + jit(i, row) * .18), ang = -2.2 - k * .35 + da + jit(i, row + 7) * .4 + (k < .15 ? a * .6 : 0);
      const yb = b[1] + row * 1.6; R.c([b[0], yb], [b[0] + Math.cos(ang) * L2, yb + Math.sin(ang) * L2], 3 - k * 1.4, .3, mat, 0, z, z + 1); }
  }
  // the crown cap: quills violet at the back, paling to white at the brow
  for (let i = 0; i < 18; i++) { const k = i / 17, b = along([Hd(14, -5.6), Hd(8, -8.4), Hd(2, -7.4)], k), L2 = 5 + k * 6 + jit(i, 3) * 1.6, ang = -1.45 - k * 1.05 + a + jit(i, 4) * .22;
    R.c(b, [b[0] + Math.cos(ang) * L2, b[1] + Math.sin(ang) * L2], 1.7 - k * .2, .3, k < .45 ? "capLo" : "cap", 0, 15 - (i % 2) * 3, 15 - (i % 2) * 3); }
  return R.P;
}
SCULPT_DEBUG.hod = { palette: f({ ink: "#07060a", hd0: "#2e2822", hd1: "#4f453b", hd2: "#7d6f60", hd3: "#a89886", hb: "#6b4a2c", hbr: "#3c2a19", rv: "#c9b89a", te: "#e6ecf0", pl0: "#3a352f", pl1: "#6f665a", ey: "#ffd24a", su: "#fff0c0", sk4: "#e08a52", sk5: "#ffc070" }),
  paint: (pose = {}) => paintBody(hodSculpt(pose), { w: 180, h: 126, mats: HOD4_MATS, light: backlight([.9, -.4], [.5, -.55, .55], { keyK: .8, amb: .1, fill: .1, rimK: 2.2, rough: .15 }), seed: 8111 }) };
const LYNX_LIGHT = f({ key: [-.35, -.75, .55], keyK: .85, amb: .12, fill: .14, wrap: .35, gamma: 1.2, rim: [.2, -1], rimK: 2.2, outline: "ink", rough: .15 });
SCULPT_DEBUG.lynx = { palette: f({ ink: "#0a0814", w0: "#2a2444", w1: "#56507a", w2: "#9490ba", w3: "#d0d0ea", w4: "#f6f6ff", v0: "#2a0e4a", v1: "#5a24a0", v2: "#8a4ae0", v3: "#c08aff", v4: "#ecd4ff", q0: "#08081e", q1: "#111648", q2: "#1c2a7e", q3: "#283a9a", q4: "#4c60c4" }),
  paint: (pose = {}) => paintBody(lynxSculpt(pose, [126, 148], 1.3), { w: 196, h: 160, mats: LYNX4_MATS, light: LYNX_LIGHT, seed: 8701 }) };
// Lumenlynx: a starry ridge at night. Violet meteors streak down; one falls behind the ridge and the sky there blooms violet;
// out of the glow Lumenlynx climbs onto the crest, white and lit violet from behind, its crest and tail fan raised, and snarls.
const LYNX_SCENE = f({ ink: "#06050c", w0: "#262040", w1: "#524c78", w2: "#928eba", w3: "#d0d0ec", w4: "#f8f8ff", v0: "#2a0e4a", v1: "#5a24a0", v2: "#8a4ae0", v3: "#c08aff", v4: "#ecd4ff", q0: "#08081e", q1: "#111648", q2: "#1c2a7e", q3: "#283a9a", q4: "#4c60c4",
  s0: "#04040e", s1: "#0a0a20", s2: "#141434", s3: "#24204a", s4: "#3e2e66", st: "#eef0ff", r0: "#08070e", r1: "#120f1c", r2: "#1e1a2c", r3: "#2e2840", m0: "#1c1830", m1: "#2e2848", m2: "#4a3a6a", tx: "#f4eeff" });
function* lumenScene(seq, calm) {
  const W = 180, H = 320, light = LYNX_LIGHT;
  const poses = calm ? { stand: [{ head: -.05 }] } : { walk: walkPoses({ crouch: .6 }), stand: [{ head: -.05 }], snarl: [{ head: -.22, jaw: 1 }] };
  const lx = yield* sculptSprite((pose, o) => lynxSculpt(pose, o, 1.3), poses, { w: 196, h: 160, o: [126, 148], mats: LYNX4_MATS, light, seed: 8701, fps: 8 });
  const far = yield* rockLayer("far", W, H, [[[[-4, 226], [20, 214], [46, 220], [76, 204], [104, 212], [136, 198], [160, 208], [184, 202], [184, 250], [-4, 250]], { ramp: ["r1", "r2", "r3"], cell: 6, stretch: [1.4, .8], key: [-.3, -.8, .5], value: .2, gain: .4, lip: "m2", lipW: 1, lipMin: .55, seed: 701 }]]);
  const ridge = yield* rockLayer("ridge", W, H, [[[[-4, 270], [20, 262], [44, 254], [70, 248], [98, 244], [126, 246], [150, 252], [184, 262], [184, 330], [-4, 330]], { ramp: ["ink", "r0", "r1", "r2", "r3"], cell: 7, stretch: [1.4, .8], key: [-.3, -.8, .5], value: -.02, gain: .5, lip: "v2", lipW: 1, lipMin: .2, seed: 702, crack: .12, light: [{ x: 110, y: 236, r: 70, sx: 1.6, sy: .6, k: .25 }], fade: [250, 330, .6] }],
    // dark foreground boulders framing the bottom corners, their tops catching the violet glow
    [[[-4, 284], [14, 276], [30, 282], [44, 298], [52, 330], [-4, 330]], { ramp: ["ink", "ink", "r0", "r1", "r2"], cell: 6, stretch: [1.2, .9], key: [-.3, -.8, .5], value: -.1, gain: .5, lip: "v1", lipW: 1, lipMin: .3, seed: 707, crack: .1 }],
    [[[136, 330], [142, 304], [156, 290], [172, 286], [184, 292], [184, 330]], { ramp: ["ink", "ink", "r0", "r1", "r2"], cell: 6, stretch: [1.2, .9], key: [-.3, -.8, .5], value: -.1, gain: .5, lip: "v1", lipW: 1, lipMin: .3, seed: 708, crack: .1 }]]);
  const meteors = calm ? [] : [[30, 1.0, 150, -20], [120, 1.6, 40, -10], [90, 2.2, 110, 0], [160, 3.2, 60, 10]].flatMap(([x0, t, x1, y0]) => [{ shape: "poly", open: true, points: [[0, 0], [10, -14]], x: x0, y: y0, stroke: "v3", keys: [{ t: 0, alpha: 0 }, { t: t - .01, alpha: 0, x: x0, y: y0 }, { t, alpha: 1 }, { t: t + .7, x: x1, y: 236, alpha: 1 }, { t: t + .72, alpha: 0 }] },
    { shape: "poly", open: true, points: [[0, 0], [4, -6]], x: x0, y: y0, stroke: "v4", keys: [{ t: 0, alpha: 0 }, { t: t - .01, alpha: 0, x: x0, y: y0 }, { t, alpha: 1 }, { t: t + .7, x: x1, y: 236, alpha: 1 }, { t: t + .72, alpha: 0 }] }]);
  const K = calm ? keysOf([[0, 114, 248, "stand"]]) : keysOf([[0, 124, 304, "walk"], [3.0, 124, 304], [4.4, 114, 248], [4.5, null, null, "stand"], [5.4, null, null, "snarl"], [7.2, null, null, "stand"]]);
  const bloom = calm ? {} : { rise: [2.9, 3.6] };
  const sc = { id: "lumenRidge", w: W, h: H, period: 8, still: .3, seed: 8710, palette: LYNX_SCENE,
    layers: [
      { id: "sky", kind: "sky", stops: [[0, "s0"], [90, "s1"], [160, "s2"], [210, "s3"], [240, "s4"]] },
      { id: "stars", kind: "stars", area: [0, 0, W, 230], count: 180, ramp: ["s3", "w2", "st"], twinkle: calm ? 0 : 1, seed: 703 },
      // a violet and indigo aurora hung over the ridge, rippling (the Lumen sky the creature is named for)
      { kind: "aurora", bands: [
        { y: 46, tilt: -.12, amp: 5, wander: 6, height: 26, f1: 1 / 110, f2: 1 / 40, ramp: ["s2", "q1", "q2", "q3"], crown: ["s2", "v0", "v1"], crownAt: .5, base: .4, rays: .45, rayScale: .5, k1: 1, k2: 1 },
        { y: 96, tilt: .08, amp: 4, wander: 5, height: 34, f1: 1 / 140, f2: 1 / 34, ramp: ["s2", "v0", "v1", "v2", "v3"], crown: ["s2", "q1", "q2"], crownAt: .55, base: .5, rays: .5, rayScale: .4, k1: 2, k2: 1 },
      ] },
      smokeOf(calm, "clouds", [0, 120, W, 90], { scale: [70, 12], ramp: ["s1", "s2", "m1", "s3"], rim: "m2", rimAt: .5, threshold: .54, profile: [0, .4, 1], light: [0, 1], lit: .6, speed: [1, 0], seed: 704 }),
      plane("meteors", [0, 0, W, 240], meteors),
      { kind: "glow", x: 110, y: 246, r: 130, squash: 1.2, tint: "v2", amounts: [.15, .3, .45, .6], into: ["s1", "s2", "s3", "s4", "m0", "m1", "m2", "r1", "r2", "r3"], only: ["sky", "clouds", "far"], falloff: 1.3, ...bloom },
      far,
      smokeOf(calm, "mist", [0, 220, W, 44], { scale: [44, 9], ramp: ["m0", "m1", "m2"], threshold: .5, profile: [0, .5, 1], light: [0, -1], lit: .6, speed: [2, 0], seed: 705 }),
      { id: "lynx", kind: "image", sprite: lx, keys: K, area: [0, 100, W, 150] },
      rimGlow(["lynx"], 110, 262, "v3", ["w1", "w2", "w3", "w4", "v1", "v2", "v3"], [.3, .5], 90),
      ridge,
      { kind: "particles", area: [40, 160, 120, 100], count: calm ? 0 : 24, drift: [4, -20], wobble: 4, bob: 2, ramp: ["v2", "v3", "v4"], cycles: 1, spread: 2, seed: 706 },
    ] };
  return sceneOf("lumenLynx", "Lumenlynx", sc, 8900, calm ? 2000 : 6000, calm);
}
// ------------------------------------------------------------------ the Hodback, sculpted
// As the game draws it (forge-mounts-render.ts drawHodback): a squat grey-brown mason-beast, heavy as a rhino, on four short
// thick legs with dark hooves, a paler belly; its head runs forward into a flat steel trowel for a snout, a lamp-bead eye above;
// on its back the hod, a riveted brown turret box flaring at the top, strapped on, with a plated hatch ring and the mortar's
// barrel. Laid out on the old frame (origin [90, 70] in a 180 x 100 frame, K 1.55) so the scene's keys still fit.
const HOD4_MATS = f({
  hide: { ramp: ["ink", "hd0", "hd1", "hd2", "hd3"], tex: "beast", texK: .45, bump: 2.2, rim: "sk5" },
  belly: { ramp: ["ink", "hd0", "hd1", "hd2", "hd3", "rv"], tex: "beast", texK: .35, bump: 1.6, rim: "sk5" },
  far: { ramp: ["ink", "ink", "hd0", "hd1", "hd2"], tex: "beast", texK: .3, bump: 1.2, rim: "hd2" },
  hoof: { ramp: ["ink", "ink", "hbr", "hd0"], rim: "hd2" },
  box: { ramp: ["ink", "hbr", "hb", "hb", "hd3"], tex: "bark", texK: .5, rim: "sk5" },
  strap: { ramp: ["ink", "hbr", "hbr", "hb"], rim: "sk4" },
  steel: { ramp: ["ink", "pl0", "pl1", "rv", "te"], tex: "metal", spec: .06, glint: "su", rim: "sk5" },
  rivet: { ramp: ["hbr", "rv", "te"], spec: .2, glint: "su" },
  eye: { ramp: ["ey", "ey", "su"], emit: .9 },
});
function hodSculpt({ phase = 0, walk = 0, air = 0, turret = -.4 } = {}) {
  const R = sculptRig([90, 96], 1.55), g = gait(phase, walk, .3, 1.8), tuck = air * 3, hipY = -13 + tuck * .3, B = -4;
  const J = [[0, .55], [1, 1]];
  const leg = (x, m, z, p0, s0) => limb(R, [x, hipY], J, [5.8, 4.6, 4.4], [7, 7, 6, 0, -1, 0], [5.2, 1.8, 3.8, .5], g.sw(p0) + air * s0, g.lf(p0) + tuck, m, m === "far" ? 2 : 4, z);
  leg(-11, "far", -8, Math.PI, .4); leg(12, "far", -8, 0, -.4);
  // the trunk: a deep barrel, a hump of shoulder, a broad rump, a stub of tail
  R.c([-22, -16 + B], [-29, -11 + B], 3.6, 1.4, "hide", 1, -2, -3);
  R.e([0, -14 + B, 0], [22, 10.5, 12], "hide", 0); R.e([-14, -14 + B, 2], [11, 10.5, 11], "hide", .1); R.e([13, -16 + B, 2], [11, 11.5, 11], "hide", -.1); R.e([0, -6 + B, 7], [17, 4.6, 7], "belly", 0);
  // the head: a heavy wedge growing out of the shoulders, then the broad trowel blade
  R.c([18, -16 + B], [27, -13 + B], 8.5, 6.5, "hide", 1, 5, 7); R.e([29, -12 + B, 8], [7, 6, 6], "hide", .15, 3);
  R.c([33, -10 + B], [46, -6 + B], 1.4, 1, "steel", 0, 10, 10); R.mem([[33, -12.5 + B], [47, -9 + B], [50, -5 + B], [48, -3 + B], [33, -7 + B]], 11, "steel", { tilt: [0, -.6] });
  R.e([29, -16 + B, 13], [1.8, 1.8, 1], "eye", 0, 0);
  leg(-9, "hide", 8, 0, .4); leg(14, "hide", 8, Math.PI, -.4);
  // the hod: strap, box flaring upward, rivets, hatch ring and the barrel
  R.box([0, -20, 12], [2, 8, .8], "strap", 0, .4); R.box([0, -30, 4], [12.5, 5.4, 7], "box", 0, 1.4); R.box([0, -35.4, 4.5], [14.5, 1.6, 7], "box", 0, .8);
  [-10, -5, 0, 5, 10].forEach((x) => R.e([x, -34.8, 12.5], [.9, .9, .8], "rivet", 0, 0)); [-9, 9].forEach((x) => R.e([x, -27, 11.5], [.9, .9, .8], "rivet", 0, 0));
  R.e([0, -38.5, 4], [9, 2.4, 7], "steel", 0, 0); R.e([0, -40.4, 5], [6.4, 1.6, 5], "steel", 0, 0);
  const bx = Math.cos(turret), by2 = Math.sin(turret); R.c([3, -40], [3 + bx * 21, -40 + by2 * 21], 2.6, 2.3, "steel", 0, 8, 8); R.c([3 + bx * 20, -40 + by2 * 20], [3 + bx * 22, -40 + by2 * 22], 3, 3, "steel", 0, 8.5, 8.5);
  return R.P;
}
// ------------------------------------------------------------------ the Lynx Engine, sculpted
// As the game draws it (forge-mounts-render.ts lynxEngine): a lean clockwork cat of riveted brass over steel, a violet visor,
// ringed horn-prongs, a mane of white spikes, a white curled tail; assembled on the dais by the foundry's arms in four stages
// (the trunk; the legs; the head; the mane and tail). The trunk is cast brass, one sculpted piece with a deep chest and a
// tucked waist, steel plates bolted over its shoulder and hip; the legs are steel struts with brass joint caps and pistons.
const ENGINE4_MATS = f({
  brass: { ramp: ["ink", "br0", "br1", "br2", "br3", "sp"], tex: "metal", texK: .6, spec: .05, glint: "sp", rim: "fu3" },
  steel: { ramp: ["ink", "sl0", "sl1", "sl2", "sl3"], tex: "metal", texK: .6, spec: .05, glint: "si1", rim: "fu2" },
  plate: { ramp: ["ink", "sl0", "sl0", "sl1", "sl1"], tex: "metal", texK: .8, spec: .03, glint: "si1", rim: "fu2" },
  far: { ramp: ["ink", "sl0", "sl0", "sl1", "sl2"], tex: "metal", rim: "fu1" },
  joint: { ramp: ["ink", "br0", "br2", "br3"], spec: .1, glint: "sp", rim: "fu3" },
  white: { ramp: ["si0", "si0", "si1", "qw"], spec: .06, glint: "sp", rim: "fu3" },
  visor: { ramp: ["vi0", "vi1", "vi2"], emit: .6, spec: .2, glint: "sp" },
  rivet: { ramp: ["br1", "br3", "sp"], spec: .2, glint: "sp" },
});
function engineSculpt(stage) {
  const R = sculptRig([95, 116], 1.55), hipY = -24, shY = -25;
  const leg = (x, fwd, m, z, sg) => { const top = [x, hipY + 2], k1 = [x + fwd * 3, hipY + 10], k2 = [x - fwd * 1.5, -6], ft = [x + fwd * 2, -1];
    R.c(top, k1, 2.6, 2, m, 0, z, z); R.c(k1, k2, 2, 1.6, m, 0, z, z); R.c(k2, ft, 1.6, 1.4, m, 0, z, z); R.e([ft[0] + 1.5, -1, z], [3, 1.2, 1.6], m, 0, 0);
    [top, k1, k2].forEach((q, i) => R.e([q[0], q[1], z + 1.5], [2.6 - i * .4, 2.6 - i * .4, 1.4], m === "far" ? "far" : "joint", 0, 0));
    if (m !== "far") R.c([top[0] - fwd * 2, top[1] + 3], [k1[0] - fwd * 2.5, k1[1] + 4], .9, .9, "steel", 0, z + 2, z + 2); };
  if (stage >= 1) { leg(14, 1, "far", -8); leg(-18, -1, "far", -8); }
  // the cast trunk: chest, barrel, waist and haunch in one piece
  R.e([16, shY - 2, 0], [10, 8, 8], "brass", .1, 1); R.e([-2, shY - 1, 0], [22, 6.5, 8], "brass", 0, 1); R.e([-18, hipY - 2, 0], [9, 7.5, 8], "brass", -.1, 1);
  R.box([16, shY - 2, 7], [6.5, 5, 1], "plate", .08, 1.6); R.box([-17, hipY - 2, 7], [6.5, 5, 1], "plate", -.08, 1.6);
  [-24, -14, -4, 6, 16].forEach((x) => R.e([x, shY - 7.4, 8], [.9, .9, .8], "rivet", 0, 0)); [[12, -1], [20, -1], [-21, 1], [-13, 1]].forEach(([x, d]) => R.e([x, shY - 2 + d, 9], [.8, .8, .7], "rivet", 0, 0));
  R.c([-4, shY + 2], [6, shY + 2], 1.6, 1.6, "visor", 0, 9, 9);
  if (stage >= 1) { leg(10, 1, "steel", 10); leg(-22, -1, "steel", 10); }
  if (stage >= 2) { R.c([22, shY - 4], [30, shY - 11], 4.2, 3.2, "brass", 1, 4, 6); R.e([37, shY - 12, 7], [9, 5, 6], "brass", -.2, 3); R.c([41, shY - 10], [48, shY - 8.6], 2.6, 1.6, "brass", 3, 8, 8);
    R.c([36, shY - 14.6], [44, shY - 12.4], 1.5, 1.2, "visor", 0, 12, 12);
    [[31, -15, 30, -25], [35, -15, 38, -25]].forEach(([a0, b0, a1, b1], i) => { R.c([a0, shY + b0], [a1, shY + b1], 1.4, .4, "white", 0, i ? 10 : 4, i ? 10 : 4); R.e([(a0 * .6 + a1 * .4), shY + (b0 * .6 + b1 * .4), i ? 11 : 5], [1.6, .7, 1], "joint", 0, 0); }); }
  if (stage >= 3) { for (let i = 0; i < 6; i++) R.c([22 - i * 4.5, shY - 7], [19 - i * 4.5, shY - 14 + (i % 2) * 1.5], 1.6, .3, "white", 0, 4, 4);
    R.tube([[-26, hipY - 4, 2, -2], [-33, hipY - 11, 1.8, -3], [-35, hipY - 21, 1.6, -3], [-31, hipY - 27, 1.4, -3], [-27, hipY - 25, 1.2, -3]], "white", 0); }
  return R.P;
}
// The foundry arms move through their key poses smoothly: each arm's keys resampled to an even, eased cadence (capture-scene-art-4.ts
// paints one frame per key, at most 14), so the arms swing instead of jumping between a few poses.
function smoothArms(sc, n = 12) {
  const L = layerOf(sc, "arms"); if (!L) return sc;
  const shapes = L.shapes.slice();
  for (const k of [0, 1]) {
    const base = shapes[k * 5], s1 = shapes[k * 5 + 1], s2 = shapes[k * 5 + 2]; if (!s1?.keys?.length || s1.keys.length < 2) continue;
    const A = s1.keys, B = s2.keys, t0 = A[0].t, t1 = A[A.length - 1].t, l1 = Math.hypot(B[0].x - base.x, B[0].y - base.y) || 46;
    const at = (K, t, f2) => { if (t <= K[0].t) return f2(K[0]); for (let i = 1; i < K.length; i++) if (t <= K[i].t) { const u = (t - K[i - 1].t) / (K[i].t - K[i - 1].t || 1), e = u * u * (3 - 2 * u); return f2(K[i - 1]) + (f2(K[i]) - f2(K[i - 1])) * e; } return f2(K[K.length - 1]); };
    const k1 = [], k2 = [];
    for (let i = 0; i < n; i++) { const t = +(t0 + (t1 - t0) * i / (n - 1)).toFixed(3), a = at(A, t, (q) => q.rot), ab = at(B, t, (q) => q.rot); k1.push({ t, rot: a }); k2.push({ t, rot: ab, x: +(base.x + Math.cos(a) * l1).toFixed(2), y: +(base.y + Math.sin(a) * l1).toFixed(2) }); }
    shapes[k * 5 + 1] = { ...s1, keys: k1 }; shapes[k * 5 + 2] = { ...s2, keys: k2 }; shapes[k * 5 + 3] = { ...shapes[k * 5 + 3], keys: k2.map(({ t, x, y }) => ({ t, x, y })) };
  }
  return edit(sc, { replace: { arms: { ...L, shapes } } });
}
// Painted scenes: whole new builders (generators, stepped by the runner while play is calm) ...
export const CAPTURE_PAINTED = f({ crimsonTyrant: tyrantSequenceGen });
// ... and upgrades: generators that take the flat scene's sequence (its story, shots and captions, which Tim approved) and
// repaint it: rock as facets, soft volumes as smoke, the creature as a painted body.
export const CAPTURE_UPGRADES = f({ ...AUTO, earthApato: apatoScene, ankylo: ankyScene, sunTitan: sunTitanScene, pachy: pachyScene, doomChaser: doomUpgrade, lightningGiant: giantUpgrade, gnashmane: gnashUpgrade, questingBeast: questUpgrade, stalker: stalkerUpgrade, morphingBlob: blobUpgrade, greatOctopus: octoUpgrade, skyWhale: whaleUpgrade, tricBaby: tricBabyScene, tricYoung: tricYoungScene, tricBig: tricBigScene, triceratops: triCamScene, lumenLynx: lumenScene, hodback: hodUpgrade, lynxEngine: engineUpgrade, littleKeel: littleKeelStrider, lodestarKeel: lodestarKeelStrider, briarStag: stagUpgrade, wildStego: stegoScene, spinoRex: spinoScene, ashenMoth: mothUpgrade, kaiju: jokaUpgrade, mountainTurtle: turtleUpgrade, tremorWorm: tremorUpgrade, astralWorm: astralUpgrade });
// The helpers pass 2 (capture-scene-art-4.ts) paints with.
export { sculptRig, sweptTail, rig, edit, upgrade, autoScene, vecKeys, layerOf, smokeOf, still, BEAST_LIGHT, gridImage, paintTree, paintFern, littleKeelStrider };
