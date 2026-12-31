// Painted capture scenes (Tim, 2026-12-31; docs/art-bible.md): the creature is a lit, textured volume painted by
// capture-scene-paint.ts and faithful to its Standard View model; the near world is painted faceted rock; the soft
// volumes (ash, smoke, mist, cloud) drift and wisp on the engine's `smoke` layers. These builders replace the flat
// ones of the same id in capture-scene-art.ts and capture-scene-art-2.ts.
import { paintBody, paintRock, paintBand, gridSprite, bodyActor, blank, paintMasses } from "./capture-scene-paint.ts";
import { nameCaption, seqOf } from "./capture-scene-kit.ts";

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
// ridge and the cliff; the clouds wisping. In the deep: the Doom Chaser's head, black-violet (its Standard View hide), lit
// only by its own eyes as they open: horns swept back, brow ridges, a long snout coming toward the dark's edge.
const DOOM_HEAD_MATS = f({
  hide: { ramp: ["ink", "cv0", "cv1", "cv2", "rk1", "rk2"], tex: "scale", rim: "ey1" },
  horn: { ramp: ["ink", "cv0", "cv2", "rk3"], spec: .03, glint: "ey3", rim: "ey1" },
  tooth: { ramp: ["rk2", "rk4", "ds1"], spec: .1, glint: "ey4" },
});
function doomHeadParts() {
  const P = [], cap = (a, b, r, m) => P.push({ k: "cap", a, b, r, m }), ell = (c, r, m, rot = 0) => P.push({ k: "ell", c, r, m, rot });
  // seen from the front, a little from below: the skull, the brow over each eye, the long snout toward us, the jaw
  ell([60, 40, 0], [40, 22, 16], "hide"); ell([60, 62, 10], [20, 22, 22], "hide"); ell([60, 82, 24], [14, 10, 12], "hide");
  ell([36, 34, 14], [14, 6, 8], "hide", .35); ell([84, 34, 14], [14, 6, 8], "hide", -.35);
  ell([60, 92, 6], [22, 9, 10], "hide");
  [44, 52, 68, 76].forEach((x) => cap([x, 88, 26], [x, 95, 26], [1.6, .3], "tooth"));
  // horns, swept back and out, and a crown of spines
  cap([30, 26, 6], [8, 6, -4], [6, 1], "horn"); cap([90, 26, 6], [112, 6, -4], [6, 1], "horn");
  cap([40, 20, 4], [30, 2, -6], [3.5, .6], "horn"); cap([80, 20, 4], [90, 2, -6], [3.5, .6], "horn");
  [48, 60, 72].forEach((x) => cap([x, 22, 10], [x, 10, 4], [2.2, .3], "horn"));
  return P;
}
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
      const head = bodyActor((b) => b, { idle: [paintBody(doomHeadParts(), { w: 120, h: 104, mats: DOOM_HEAD_MATS, light: { key: [0, .3, .9], keyK: .5, amb: .02, fill: .02, wrap: .3, gamma: 1.6, rim: [0, 1], rimK: 1.1, outline: "ink" }, seed: 7111 })] }, [60, 40]);
      const s2 = edit(sc, {
        before: { back: [] },
        after: {
          back: [{ id: "head", kind: "actor", sprite: head, path: [{ t: 0, x: 90, y: 200, pose: "idle", face: "right" }], reach: [20, 150, 140, 110] },
            { id: "mist", kind: "smoke", area: [0, 220, sc.w, 100], scale: [36, 12], ramp: ["cv0", "cv1", "cv2", "rk1"], threshold: .55, edge: .05, dither: .3, profile: [0, .5, 1], light: [0, -1], lit: .5, value: .25, warp: 7, speed: [still(calm, 1), 0], warpSpeed: [still(calm, -1), still(calm, 1)], seed: 29 }],
        },
      });
      // the eyes' light now falls on the head and the mist too
      s2.layers = s2.layers.map((L) => L.kind === "glow" && L.only && L.only.includes("back") ? { ...L, only: [...L.only, "head", "mist"], into: [...new Set([...L.into, "rk1", "rk2", "rk3", "rk4"])] } : L);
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
// A grid as an image layer's sprite (one pose), anchored at (ax, ay) of the grid.
function gridImage(grid, W, H, ax, ay) { const g = gridSprite("x", grid, W, H); return { poses: { idle: [g.rows] }, key: g.key, anchor: [ax, ay] }; }

// ------------------------------------------------------------------ the Lightning Giant, repainted
// As the game draws it (lightning-giant-render.ts): a towering armoured giant in dark steel plate, a crest of blue arcs
// on its helm, the visor slit lit blue, one shoulder a torn stump, and the Tesla mace raised high (a steel haft, a copper
// head in a coil that holds the bolt). Lit by its own coil from above and rimmed blue by the lightning behind.
const GIANT_MATS = f({
  steel: { ramp: ["ar0", "ar0", "ar1", "ar2", "st0", "st1", "st2"], tex: "metal", spec: .012, glint: "bo2", rim: "bo1" },
  dark: { ramp: ["ar0", "ar0", "ar1", "ar2", "st0"], tex: "metal", rim: "bo0" },
  copper: { ramp: ["cu0", "cu1", "cu2"], spec: .08, glint: "bo2", rim: "bo1" },
  coil: { ramp: ["cg0", "cg1", "bo1"], emit: .45 },
  visor: { ramp: ["cg1", "bo2", "bo2"], emit: .95 },
});
function giantParts() {
  const P = [], o = [90, 4], c = (a, b, r, m) => P.push({ k: "cap", a: [a[0] - o[0], a[1] - o[1], a[2] ?? 0], b: [b[0] - o[0], b[1] - o[1], b[2] ?? 0], r, m }), e = (q, r, m, rot = 0) => P.push({ k: "ell", c: [q[0] - o[0], q[1] - o[1], q[2] ?? 0], r, m, rot });
  // legs: greaves and sabatons, the far one darker
  c([162, 166, -6], [168, 200, -6], [11, 9], "dark"); c([168, 200, -6], [170, 230, -6], [9, 8], "dark"); e([172, 234, -4], [11, 4, 6], "dark");
  c([140, 166, 4], [134, 200, 6], [12, 10], "steel"); c([134, 200, 6], [132, 230, 8], [10, 8], "steel"); e([130, 234, 10], [12, 4, 6], "steel");
  e([136, 200, 12], [7, 5, 4], "steel");
  // hips and the plated torso, broad at the chest
  c([134, 166, 2], [166, 166, 2], [10, 10], "dark"); c([138, 150, 6], [162, 150, 6], [12, 12], "steel"); c([130, 128, 8], [170, 128, 8], [16, 15], "steel");
  [139, 157].forEach((y) => c([132, y, 16], [168, y, 16], [1.6, 1.6], "dark"));
  // the torn stump of the left shoulder, and the right pauldron
  e([118, 120, 6], [12, 11, 10], "steel"); c([114, 126, 6], [106, 132, 8], [7, 4], "dark");
  e([180, 112, 8], [14, 12, 12], "steel");
  // the raised right arm and the mace: haft, copper head, its coil
  c([184, 116, 10], [194, 90, 12], [10, 8], "steel"); c([194, 90, 12], [184, 64, 14], [8, 7], "steel"); e([183, 64, 16], [8, 7, 7], "dark");
  c([182, 66, 18], [178, 32, 18], [2.6, 2.2], "steel"); e([178, 26, 20], [7.5, 7.5, 7], "copper");
  // the helm: a heavy bucket, the visor slit, the crest of blue arcs
  e([150, 102, 12], [11, 12, 10], "steel"); c([142, 102, 22], [158, 102, 22], [1.4, 1.4], "visor");
  [[140, 92, 132, 76], [146, 90, 144, 72], [152, 90, 156, 70], [158, 92, 166, 78]].forEach(([x0, y0, x1, y1]) => c([x0, y0, 14], [x1, y1, 12], [2.2, .5], "coil"));
  return P;
}
function* giantUpgrade(seq, calm) {
  return yield* upgrade(seq, {
    storm: function* (sc) {
      const giant = paintBody(giantParts(), { w: 120, h: 238, mats: GIANT_MATS, light: { key: [.45, -.8, .35], keyK: .6, amb: .02, fill: .03, wrap: .15, gamma: 1.6, rim: [.7, -.7], rimK: 1.6, outline: "ink" }, seed: 7311 });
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
  maw: { ramp: ["mo0", "mo1", "gm0", "gm1"], tex: "soft" },
  tooth: { ramp: ["bn1", "bn3", "th"], spec: .1, glint: "th" },
  eye: { ramp: ["ey0", "ey1", "ey1"], emit: .9, spec: .2, glint: "th" },
});
function gnashParts(jaw) {
  const P = [], o = [104, 72], c = (a, b, r, m) => P.push({ k: "cap", a: [a[0] + o[0], a[1] + o[1], a[2] ?? 0], b: [b[0] + o[0], b[1] + o[1], b[2] ?? 0], r, m }), e = (q, r, m, rot = 0) => P.push({ k: "ell", c: [q[0] + o[0], q[1] + o[1], q[2] ?? 0], r, m, rot });
  // the body and the ruff of quills behind the skull
  e([44, 2, -20], [30, 26, 14], "mane");
  for (let i = 0; i < 34; i++) { const a = -2.3 + i / 33 * 4.6, L = 34 + ((i * 7) % 5) * 7 + (i % 2) * 6, r0 = 14; c([16 + Math.cos(a) * r0, -6 + Math.sin(a) * r0, -4 + (i % 4) * 3], [16 + Math.cos(a + .12) * L, -6 + Math.sin(a + .12) * L, -10], [5.5 - (i % 2), .6], "mane"); }
  // the mouth's inside, seen as the jaw drops
  const ja = -jaw * .6, jx = Math.cos(ja), jy = Math.sin(ja), J = (x, y) => [x * jx - y * jy, x * jy + y * jx];
  if (jaw > .05) e([-40, 6 + jaw * 12, -4], [42, 4 + jaw * 11, 4], "maw", -ja * .5);
  // the lower jaw (hinged at 0, 0), its teeth pointing up
  const jb = J(-84, 9); c([4, 5, 2], [jb[0], jb[1], 2], [8, 4.2], "bone");
  [-78, -68, -58, -48, -38, -28, -18].forEach((x, i) => { const b = J(x, 4), t = J(x + (i % 2 ? -1 : 1), 4 - (i % 2 ? 8 : 5)); c([b[0], b[1], 6], [t[0], t[1], 6], [1.6, .3], "tooth"); });
  // the skull and the long upper snout, its teeth pointing down
  e([6, -10, 6], [18, 14, 12], "bone"); c([-4, -8, 8], [-92, -2, 6], [10.5, 5.2], "bone");
  [-80, -64, -48, -32, -16].forEach((x) => e([x, -10 - (x + 90) * .03, 13], [4, 2, 2], "bone"));
  [-86, -76, -66, -56, -46, -36, -26, -16].forEach((x, i) => c([x, 2, 10], [x + (i % 2 ? 1 : -1), 2 + (i % 2 ? 6 : 9), 10], [1.7, .3], "tooth"));
  e([-93, -4, 10], [3, 2, 2], "maw");
  c([-8, -20, 14], [12, -22, 12], [3, 2], "bone"); e([4, -14, 18], [3.6, 2, 2], "eye");
  return P;
}
const GNASH_LIGHT = f({ key: [-.35, -.6, .6], keyK: .62, amb: .03, fill: .06, wrap: .25, gamma: 1.45, rim: [.8, -.2], rimK: 1.4, outline: "ink" });
function* gnashUpgrade(seq, calm) {
  const B = [[-1, 2.55, 2.9, .72, 74, 200], [1, 3.05, 3.45, 1.02, 108, 198], [-1, 3.6, 4.0, 1.5, 70, 196], [-1, 4.15, 4.6, 4.4, 262, 136]], OUT = { at: 2.3, scale: .42, x: 92, y: 202 };
  const frames = { closed: [], half: [], open: [] };
  for (const [n, j] of [["closed", 0], ["half", .5], ["open", 1]]) { frames[n].push(paintBody(gnashParts(j), { w: 200, h: 140, mats: GNASH_MATS, light: GNASH_LIGHT, seed: 7411 })); yield; }
  const sprite = bodyActor((b) => b, frames, [104, 72]);
  // its path: out of the trees, then each bite nearer, its jaw half, wide, half, shut; mirrored for the right-hand bites
  const keysOf = () => {
    if (calm) return [{ t: 0, x: 112, y: 190, scale: 1.25, pose: "open", flip: false }];
    const K = [{ t: 0, x: OUT.x, y: OUT.y, scale: OUT.scale, alpha: 0, pose: "closed", flip: false }, { t: OUT.at - .01, alpha: 0 }, { t: OUT.at, alpha: 1 }];
    B.forEach(([side, a, b, k, x, y]) => { const fl = side > 0;
      K.push({ t: a, x, y, scale: k * .82, pose: "half", flip: fl }, { t: a + (b - a) * .3, pose: "open" }, { t: a + (b - a) * .7, pose: "half" }, { t: b, x, y, scale: k, pose: "closed" }); });
    return K;
  };
  return yield* upgrade(seq, {
    wood: function* (sc) {
      const head = { id: "maw", kind: "image", sprite, keys: keysOf(), area: [0, 0, sc.w, sc.h] };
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
        replace: { maw: head, mawR: null, back: gridSprite("back", trees, sc.w, sc.h), front: [gridSprite("front", nearStill, sc.w, sc.h), ...near] },
        after: { ground: [{ id: "mist", kind: "smoke", area: [0, 190, sc.w, 90], scale: [40, 12], ramp: ["sk2", "sk3", "mi", "sk4"], threshold: .52, edge: .05, dither: .3, profile: [0, .5, 1], light: [0, -1], lit: .5, value: .25, warp: 8, speed: [still(calm, 1), 0], warpSpeed: [still(calm, -1), still(calm, 1)], seed: 66 }] },
      });
      s2.layers = s2.layers.filter((L) => !(L.kind === "mist"));
      s2.layers = s2.layers.map((L) => L.kind === "glow" && L.only && L.only.includes("maw") ? { ...L, only: ["maw"], into: [...new Set([...L.into, "th", "ey1"])] } : L);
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
  hide: { ramp: ["ink", "qb0", "qb1", "qb2", "qb3", "qb4"], tex: "scale", rim: "cl4" },
  wing: { ramp: ["ink", "qb0", "cl0", "cl1", "cl2", "cl3"], tex: "soft", trans: .28, vein: "qb0", rim: "cl4" },
  bone: { ramp: ["qb1", "sp0", "sp1"], spec: .04, glint: "ey1", rim: "ha" },
  eye: { ramp: ["ey0", "ey0", "ey1"], emit: .95, spec: .3, glint: "ey1" },
});
function questParts(flap) {
  const P = [], o = [113, 72], c = (a, b, r, m) => P.push({ k: "cap", a: [a[0] + o[0], a[1] + o[1], a[2] ?? 0], b: [b[0] + o[0], b[1] + o[1], b[2] ?? 0], r, m }), e = (q, r, m, rot = 0) => P.push({ k: "ell", c: [q[0] + o[0], q[1] + o[1], q[2] ?? 0], r, m, rot });
  for (const d of [-1, 1]) {
    const a = flap * d, rot = ([x, y]) => [d * 12 + (x - d * 12) * Math.cos(a) - (y + 20) * Math.sin(a), -20 + (x - d * 12) * Math.sin(a) + (y + 20) * Math.cos(a)];
    const R = [d * 12, -20], E = rot([d * 40, -52]), W = rot([d * 70, -44]), T = [rot([d * 98, -16]), rot([d * 96, 14]), rot([d * 82, 38]), rot([d * 60, 48])];
    const sc = (A, B, k) => { const m = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], dx = B[0] - A[0], dy = B[1] - A[1], l = Math.hypot(dx, dy) || 1; return [m[0] - dy / l * k * d, m[1] + dx / l * k * d]; };
    P.push({ k: "mem", pts: [R, E, W, T[0], sc(T[0], T[1], -6), T[1], sc(T[1], T[2], -6), T[2], sc(T[2], T[3], -6), T[3], [d * 22, 10]].map(([x, y]) => [x + o[0], y + o[1]]), z: -8, m: "wing", veins: T.map((t) => [W[0] + o[0], W[1] + o[1], t[0] + o[0], t[1] + o[1]]), tilt: [d * .25, .1], hub: [W[0] + o[0], W[1] + o[1]], fold: .5, folds: 3 });
    c([R[0], R[1], -4], [E[0], E[1], -4], [4.5, 3], "hide"); c([E[0], E[1], -4], [W[0], W[1], -4], [3, 2.2], "hide"); T.forEach((t) => c([W[0], W[1], -4], [t[0], t[1], -5], [1.8, .5], "hide"));
    c([W[0], W[1], -3], [W[0] + d * 3, W[1] - 7, -3], [1.6, .3], "bone");
  }
  // the tail, the legs, the body
  c([0, 30, -2], [6, 54, -2], [7, 5], "hide"); c([6, 54, -2], [-4, 76, -2], [5, 3], "hide"); c([-4, 76, -2], [4, 92, -2], [3, .6], "bone");
  for (const d of [-1, 1]) { c([d * 12, 20, 2], [d * 18, 40, 4], [8.5, 6], "hide"); c([d * 18, 40, 4], [d * 14, 58, 4], [6, 4], "hide"); [-3, 0, 3].forEach((k) => c([d * 14 + k, 58, 6], [d * 14 + k * 1.6, 64, 6], [1.4, .3], "bone")); }
  e([0, 0, 0], [20, 32, 14], "hide"); e([0, -12, 10], [13, 13, 8], "hide"); [-4, 4, 12].forEach((y) => e([0, y, 12], [10, 2.2, 3], "hide"));
  // shoulders, arms and claws
  for (const d of [-1, 1]) { e([d * 22, -20, 6], [11, 10, 9], "hide"); c([d * 22, -16, 8], [d * 30, -2, 10], [7.5, 5.5], "hide"); c([d * 30, -2, 10], [d * 28, 14, 12], [5.5, 4], "hide");
    [-4, 0, 4].forEach((k) => c([d * 28 + k, 14, 14], [d * 28 + k * 1.6, 24, 14], [1.6, .3], "bone"));
    [0, 6].forEach((k) => c([d * (16 + k), -26, 10], [d * (24 + k * 1.5), -36 - k * .6, 8], [2.4, .3], "bone")); }
  // the head: horns swept out and up, ember eyes
  e([0, -40, 10], [13, 14, 12], "hide"); e([0, -30, 18], [8, 6, 6], "hide");
  for (const d of [-1, 1]) { c([d * 8, -46, 12], [d * 16, -56, 10], [4, 3], "bone"); c([d * 16, -56, 10], [d * 28, -58, 8], [3, 1.8], "bone"); c([d * 28, -58, 8], [d * 33, -51, 6], [1.8, .3], "bone"); e([d * 6, -39, 21], [3, 1.6, 1.4], "eye"); }
  return P;
}
function* questUpgrade(seq, calm) {
  const frames = { idle: [] };
  for (const fl of calm ? [0] : [-.14, 0, .14, 0]) { frames.idle.push(paintBody(scaleParts(questParts(fl), 1.2).map((q) => q), { w: 220, h: 200, mats: QUEST_MATS, light: { key: [0, -.3, .6], keyK: .5, amb: .03, fill: .05, wrap: .2, gamma: 1.5, rim: [0, -1], rimK: 1.5, outline: "ink" }, seed: 7611 })); yield; }
  const sprite = bodyActor((b) => b, frames, [Math.round(113 * 1.2), Math.round(72 * 1.2)], { idleFps: 3 });
  return yield* upgrade(seq, {
    halo: function* (sc) {
      const k = 1 / 1.2, desc = calm ? [{ t: 0, x: 90, y: 150, scale: 1.1 * k }] : [{ t: 0, x: 90, y: 112, scale: .35 * k }, { t: 1, y: 114, scale: .38 * k }, { t: 8, y: 176, scale: 1.35 * k }];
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

// ------------------------------------------------------------------ the Morphing Blob: the pool, the eyes painted
const BLOB_MATS = f({
  ooze: { ramp: ["gn0", "gn1", "gn2", "gn3", "gn4", "gn5"], tex: "skin", spec: .05, glint: "gn5", rim: "gn5" },
  eye: { ramp: ["ew0", "ew0", "ew1", "ew1"], spec: .12, glint: "tx" },
  pupil: { ramp: ["pu", "pu", "ink"], spec: .05, glint: "ew1" },
});
function* blobUpgrade(seq, calm) {
  const EYES = [[66, 222, 30, 3.0, .8], [96, 226, 44, 3.4, 1], [124, 222, 26, 3.8, .7]], K = 1.9, eyes = [];
  for (const [ex, ey, hgt, t0, k] of EYES) {
    const R = rig([24, 8 + hgt * K]), H = hgt * K, r = 7 * k * K;
    R.e([0, 0, 0], [10 * k * K, 4 * k * K, 4], "ooze"); R.chain([[0, 0], [2, -H * .5], [0, -H + r * .6]], 9 * k * K * .5, 5 * k * K * .5, "ooze", 2, 4);
    R.e([0, -H, 8], [r, r, r], "eye"); R.e([0, -H + 1, 8 + r * .9], [r * .45, r * .5, r * .3], "pupil");
    const b = paintBody(R.P, { w: 48, h: Math.ceil(16 + H + r), mats: BLOB_MATS, light: { key: [-.4, -.5, .7], keyK: .8, amb: .08, fill: .1, wrap: .3, gamma: 1.2, rim: [0, 1], rimK: 1, outline: "ink" }, seed: 8011 });
    const sx = 94 + (ex - 94) * K, sy = 226 + (ey - 226) * K + 8;
    const keysE = calm ? [{ t: 0, x: sx, y: sy, scale: 1 }] : [{ t: 0, x: sx, y: sy, scale: .05, alpha: 0 }, { t: t0 - .01, alpha: 0 }, { t: t0, alpha: 1, scale: .1 }, { t: t0 + .5, scale: .4 }, { t: t0 + 1.4, scale: 1 },
      ...Array.from({ length: 6 }, (_, i) => ({ t: +(t0 + 1.4 + (i + 1) * .9).toFixed(2), x: sx + (i % 2 ? 1.5 : -1.5) * K }))];
    eyes.push({ id: `eye${eyes.length}`, kind: "image", sprite: bodyActor((q) => q, { idle: [b] }, [24, 8 + Math.round(H)]), keys: keysE, area: [0, 40, 180, 220] }); yield;
  }
  return yield* upgrade(seq, {
    pool: function* (sc) {
      const blob = sc.layers.find((L) => L.id === "blob");
      const bubbles = { ...blob, shapes: blob.shapes.filter((q) => q.shape === "circle" && q.stroke === "gn4") };
      const s2 = edit(sc, { replace: { blob: [bubbles, ...eyes] }, after: { pool: [smokeOf(calm, "vapour", [20, 150, 150, 80], { scale: [26, 14], ramp: ["gn0", "gn1", "gn2", "gn3"], threshold: .48, profile: [0, .7, 1], column: [94, 70, 60], light: [0, 1], lit: .6, speed: [0, -1], warpSpeed: [1, -1] })] } });
      s2.layers = s2.layers.map((L) => L.kind === "glow" && L.only && L.only.includes("blob") ? { ...L, only: ["eye0", "eye1", "eye2"], into: [...new Set([...L.into, "gn5", "ew1"])] } : L);
      return yield* paintMasses(s2, {
        walls: { ramp: ["ink", "rk0", "rk1", "rk2", "rk3", "rim"], cell: 9, stretch: [.6, 1.6], key: [0, .5, .6], value: 0, gain: .6, lip: "rim", lipMin: .5, moss: "gn1", mossK: .55, light: [{ x: 94, y: 236, r: 120, sx: 1, sy: .8, k: .4 }] },
        bank: { ramp: ["ink", "rk0", "rk1", "rk2", "rk3"], cell: 6, stretch: [1.8, .6], key: [0, -.9, .3], value: .05, gain: .55, lip: "rim", lipMin: .5, moss: "gn2", mossK: .5 },
        pool: { ramp: ["gn0", "gn0", "gn1", "gn2", "gn3", "gn4"], cell: 4, stretch: [2.2, .5], key: [0, -.8, .4], value: 0, gain: .55, lip: "gn4", lipMin: .55, crack: .14 },
      });
    },
  });
}

// ------------------------------------------------------------------ the Aeromantle: the octopus painted
const OCTO_MATS = f({
  skin: { ramp: ["ink", "oc0", "oc1", "oc2", "oc3", "rim"], tex: "skin", spec: .03, glint: "si", rim: "rim" },
  light: { ramp: ["st", "lp", "lp"], emit: .8 },
  eye: { ramp: ["ob", "ob", "si"], spec: .15, glint: "tx" },
  pupil: { ramp: ["ink", "ink"] },
});
function octoParts(fly, fill = 1) {
  const R = rig([100, 80]), K = 1.5;
  for (let i = 0; i < 8; i++) { const side = i < 4 ? -1 : 1, k = i % 4, base = [side * (4 + k * 3), 2];
    const splay = [base, [side * (14 + k * 6), 6], [side * (26 + k * 8), 4 + k], [side * (34 + k * 10), -2 + k * 2]], trail = [base, [side * (4 + k * 2), 14], [side * (2 + k * 3), 26 + k * 2], [side * (6 + k * 4), 36 + k * 3]];
    const pts = (fly ? trail : splay).map(([x, y]) => [x * K, y * K]); R.chain(pts, (5 - k * .5) * K, 1.2 * K, "skin", k % 2 ? -4 : 2, -2); }
  const m = fill;
  R.e([0, -24 * K * m, 4], [20 * K * m, 25 * K * m, 18 * K], "skin"); R.e([0, -6 * K, 10], [16 * K, 8 * K, 10], "skin");
  [[-12, -18], [-6, -28], [8, -22], [12, -12], [0, -36], [-2, -12]].forEach(([x, y]) => R.e([x * K * m, y * K * m, 18 * K], [1.6, 1.6, 1], "light"));
  for (const d of [-1, 1]) { R.e([d * 9 * K, -6 * K, 18], [3.2 * K, 2.2 * K, 3], "eye"); R.e([d * 9 * K, -6 * K, 20], [1.2 * K, 1.5 * K, 1], "pupil"); }
  R.c([16 * K, -6 * K, 12], [27 * K, -9 * K, 12], [2.4 * K, 1.6 * K], "skin");
  return R.P;
}
function* octoUpgrade(seq, calm) {
  const frames = { sit: [], fly: [] };
  frames.sit.push(paintBody(octoParts(false, calm ? 1.1 : 1), { w: 210, h: 150, mats: OCTO_MATS, light: { key: [.4, -.5, .7], keyK: .8, amb: .06, fill: .08, wrap: .3, gamma: 1.3, rim: [.7, .5], rimK: 1.2, outline: "ink" }, seed: 7811 })); yield;
  if (!calm) { frames.fly.push(paintBody(octoParts(true, 1.12), { w: 210, h: 150, mats: OCTO_MATS, light: { key: [.4, -.5, .7], keyK: .8, amb: .06, fill: .08, wrap: .3, gamma: 1.3, rim: [.7, .5], rimK: 1.2, outline: "ink" }, seed: 7811 })); yield; }
  const sprite = bodyActor((q) => q, calm ? { sit: frames.sit } : frames, [100, 80]);
  return yield* upgrade(seq, {
    prairie: function* (sc) {
      const sit = 384, k = 1 / 1.5, rise = calm ? [{ t: 0, x: 88, y: sit, scale: 1 }] : [{ t: 0, x: 88, y: sit, scale: 1, pose: "sit" }, { t: 3.6, x: 88, y: sit, scale: 1 }, { t: 4.2, pose: "fly" }, { t: 5.2, x: 98, y: 300, scale: 1.25 * k }, { t: 9.4, x: 148, y: 110, scale: .6 * k }];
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
        high: cl("high", [0, 24, sc.w, 80], [70, 14], ["cl0", "cl1", "cl2"], .52, 1, 91, [0, .5, 1]),
        back: cl("back", [0, 186, sc.w, 96], [46, 24], ["cl0", "cl1", "cl2", "cl3"], .46, 1, 92, [0, .35, 1]),
        front: cl("front", [0, 156, sc.w, 56], [36, 12], ["cl1", "cl2", "cl3"], .58, 2, 93, [0, .5, 1]),
        sea: cl("sea", [0, 258, sc.w, 62], [34, 12], ["cl0", "cl1", "cl2", "cl3"], .3, 1, 94, [0, .25, 1.4]),
      } });
    },
  });
}

// Painted scenes: whole new builders (generators, stepped by the runner while play is calm) ...
export const CAPTURE_PAINTED = f({ crimsonTyrant: tyrantSequenceGen });
// ... and upgrades: generators that take the flat scene's sequence (its story, shots and captions, which Tim approved) and
// repaint it: rock as facets, soft volumes as smoke, the creature as a painted body.
export const CAPTURE_UPGRADES = f({ doomChaser: doomUpgrade, lightningGiant: giantUpgrade, gnashmane: gnashUpgrade, questingBeast: questUpgrade, stalker: stalkerUpgrade, morphingBlob: blobUpgrade, greatOctopus: octoUpgrade, skyWhale: whaleUpgrade });
