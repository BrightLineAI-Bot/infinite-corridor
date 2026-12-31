// Painted capture scenes (Tim, 2026-12-31; docs/art-bible.md): the creature is a lit, textured volume painted by
// capture-scene-paint.ts and faithful to its Standard View model; the near world is painted faceted rock; the soft
// volumes (ash, smoke, mist, cloud) drift and wisp on the engine's `smoke` layers. These builders replace the flat
// ones of the same id in capture-scene-art.ts and capture-scene-art-2.ts.
import { paintBody, paintRock, paintBand, gridSprite, bodyActor, blank } from "./capture-scene-paint.ts";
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
// The painted builders as generators (stepped by the runner while play is calm) and as plain builders (run to the end).
export const CAPTURE_SEQUENCE_STEPS_3 = f({ crimsonTyrant: tyrantSequenceGen });
const runAll = (gen) => (calm) => { const it = gen(calm); let r = it.next(); while (!r.done) r = it.next(); return r.value; };
export const CAPTURE_SEQUENCE_BUILDERS_3 = f(Object.fromEntries(Object.entries(CAPTURE_SEQUENCE_STEPS_3).map(([k, g]) => [k, runAll(g)])));
