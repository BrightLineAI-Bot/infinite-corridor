// The Elderthorn's capture scene (2027-01-01; docs/art-bible.md). It cannot be penned (it is no mount), so its scene plays on its fifth
// felling (capture-scenes.ts, a `fell` row). The tree is the game's own figure (elderthorn-render.ts ELDER_LOOK: the lofted trunk, the
// root-legs and their root-toes, the long knotted arms and root-fingers, the crown's living and dead limbs from the same table, the split
// heartwood and the eye-knots), painted by the scenes' painter (capture-scene-paint.ts paintBody: one sculpted body, lit per pixel, the
// bark's texture, a hot rim on the edges that face the sun, the outline on the shadow side only).
//
// Pass 2 (Tim, 2027-01-01: "blocky, ball leaves and a small head"; the bar is the Gate Revenant's and the Doom Chaser's): two shots in an
// ancient forest at dusk, the low sun behind the far trees throwing god-rays down through the mist.
//   woods  the forest from low: pale far trunks fading into the mist, the rays between them, dark near trunks framing the frame, ferns
//          at its foot. Among the trees something rises: the Elderthorn straightens up out of the undergrowth, its crown lifting into
//          the rays, and its heartwood wakes, the light spilling into the mist round it.
//   hero   close and from below: its chest and crown fill the frame, the split heartwood glowing, the hollow eye-knots alight under the
//          brow, the sun's rim along its bark and limbs, moss hanging; sap-light spores rising; its name.
// Three depth planes in each (the far woods and the rays, the beast and the mist, the near trunks and ferns); mist drifts in layers,
// leaves fall, motes turn in the rays. Under Reduced Motion and Safe Mode (`calm`) each shot holds one still (it stands awake), no shake.
// Bounded: the backdrops painted once and shared, each body within PAINT.maxArea and its own build step (a generator that yields after
// each painting); deterministic (constants and the engine's value noise only).
import { paintBody, bodyActor, backlight, blank, gridSprite } from "./capture-scene-paint.js?v=r1576-4ffd8866bdf4";
import * as PAINTER from "./capture-scene-paint.js?v=r1576-4ffd8866bdf4";
import { smokeOf } from "./capture-scene-art-3.js?v=r1576-4ffd8866bdf4";
import { seqOf, nameCaption } from "./capture-scene-kit.js?v=r1576-4ffd8866bdf4";
import { vnoise } from "./pixel-scene.js?v=r1576-4ffd8866bdf4";
import { ELDER_NAME } from "./elderthorn.js?v=r1576-4ffd8866bdf4";
import { ELDER_LOOK } from "./elderthorn-render.js?v=r1576-4ffd8866bdf4";

const f = Object.freeze;
const postWork = (n) => { const W = PAINTER["PAINT_WORK"]; if (W && W.by) W.by.post = (W.by.post || 0) + n; }; // this module's own per-pixel passes, in the build budget
export const ELDER_SCENE_PALETTE = f({ // (48 colours at most: capture-scenes.test.ts)
  ink: "#06050a", tx: "#f2ecd8",
  sk0: "#0c0c1c", sk1: "#1c1830", sk2: "#34243a", sk3: "#5c3440", sk4: "#9a5a3c", sk5: "#d8924a", sk6: "#f4c878", // the dusk: indigo overhead to the sun's gold
  fw0: "#1a2030", fw1: "#28303c", fw2: "#3c4448", fw3: "#5a5a5a", // the far woods in the mist (paler, cooler)
  md0: "#0e1118", md1: "#1a1e26", // the middle trees
  gr0: "#0a0c0e", gr1: "#141a16", gr2: "#222a1e", gr3: "#36402a", // the forest floor and the ferns
  mi0: "#6a6068", mi1: "#a48a7c", ry0: "#b88a64", ry1: "#ecbc7c", // mist, the rays
  b0: "#130e16", b1: "#241b22", b2: "#3e2e28", b3: "#5e4532", b4: "#86643f", b5: "#b68c5a", // its bark: violet shadow to warm lit
  dd0: "#2a2830", dd1: "#4e4a4e", dd2: "#7e7a76", // its dead wood
  lf0: "#142216", lf1: "#243c22", lf2: "#3e6230", lf3: "#6a8e3e", // its leaves
  ms0: "#3c4a2c", ms1: "#7e9a52", // moss
  sp0: "#c86a1e", sp1: "#ffc868", sp2: "#d0f070", sp3: "#fff4cc", // sap-light
  fg: "#c9a36a", // shelf fungus
});
export const ELDER_SCENE = f({ w: 180, h: 320, ground: 252, sun: f([36, 168]), ray: f([-40, 20]), shots: f({ woods: 4800, hero: 4400 }), rise: f([.3, 2.6]), wake: 2.9, title: ELDER_NAME });
const W = ELDER_SCENE.w, H = ELDER_SCENE.h, GY = ELDER_SCENE.ground;
const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + .5) / 16);
const pick = (ramp, v, x, y, d = .7) => ramp[Math.max(0, Math.min(ramp.length - 1, Math.floor(v * (ramp.length - 1) + .5 + (BAY[(y & 3) * 4 + (x & 3)] - .5) * d)))];

// ------------------------------------------------------------------ the figure (ELDER_LOOK's body, projected and sculpted)
const MATS = f({
  bark: f({ ramp: f(["ink", "b0", "b1", "b2", "b3", "b4", "b5"]), tex: "bark", texK: .9, rim: "ry1" }),
  dead: f({ ramp: f(["ink", "dd0", "dd1", "dd2", "fw3"]), tex: "bark", texK: .7, rim: "ry1" }),
  leaf: f({ ramp: f(["ink", "lf0", "lf1", "lf2", "lf3"]), tex: "fur", texK: .6, rim: "sk6" }),
  moss: f({ ramp: f(["lf0", "ms0", "ms1"]), rim: "sk6" }),
  hollow: f({ ramp: f(["ink", "b0", "b1"]), dither: 0 }),
  sap: f({ ramp: f(["sp0", "sp0", "sp1", "sp1", "sp2", "sp3"]), emit: .35, dither: .4 }),
  glowEye: f({ ramp: f(["sp0", "sp1", "sp3"]), emit: .9 }),
});
// The body in its own space (f forward, r right, z up, tiles), posed: `crouch` 0..1 (hunched down into the undergrowth), `wake` 0..1
// (the heartwood's and eyes' light); projected at K pixels a tile from `o` (its foot point), turned by `yaw`, the depth's tilt `tilt`.
function elderParts({ K, o, yaw = 1.25, tilt = .16, crouch = 0, wake = 1, crownK = 1 }) {
  const L = ELDER_LOOK, cf = Math.cos(yaw), sf = Math.sin(yaw), parts = [], masses = [], E_ = { bark: null, sf, cf };
  const P = (ff, r, z) => [o[0] + (cf * ff - sf * r) * K, o[1] + ((sf * ff + cf * r) * tilt - z) * K, (sf * ff + cf * r) * K];
  const sink = crouch * 1.1, lean = .34 + crouch * .5, zs = (z) => z - sink * Math.min(1, z / 3), fo = (z) => lean * z * z / 14;
  const cap = (a, b, r0, r1, m, sg) => parts.push({ k: "cap", a, b, r: [r0 * K, r1 * K], m, ...(sg ? { sg } : {}) });
  // the trunk: an ellipsoid per level and between levels (one sculpted mass), the gnarl offsetting it
  const T = L.trunk;
  const TC = [], TR = [];
  for (let k = 0; k < T.length; k++) { const q = T[k], g = (L.gnarl[k][0] + L.gnarl[k][1]) * .5; TC.push(P(q[3] + fo(q[0]), g, zs(q[0]))); TR.push(Math.sqrt((q[2] * cf) ** 2 + (q[1] * sf) ** 2)); }
  for (let k = 0; k < T.length - 1; k++) cap(TC[k], TC[k + 1], TR[k], TR[k + 1], "bark", "body");
  const lvl = (z) => { for (let k = 0; k < T.length - 1; k++) if (z <= T[k + 1][0]) { const a = (z - T[k][0]) / (T[k + 1][0] - T[k][0]); return [T[k][1] + (T[k + 1][1] - T[k][1]) * a, T[k][2] + (T[k + 1][2] - T[k][2]) * a, T[k][3] + (T[k + 1][3] - T[k][3]) * a]; } const q = T[T.length - 1]; return [q[1], q[2], q[3]]; };
  const bark = (z, th, ins = 1) => { const [w, d, ff] = lvl(z), c = P(ff + fo(z), 0, zs(z)), q = P(ff + fo(z) + d * ins * Math.cos(th), w * ins * Math.sin(th), zs(z)), hw = Math.sqrt((d * cf) ** 2 + (w * sf) ** 2) * K, u = (q[0] - c[0]) / (hw || 1); return [q[0], q[1], c[2] + hw * Math.sqrt(Math.max(0, 1 - u * u)) * ins]; };
  E_.bark = bark;
  // the root-legs and their root-toes
  for (let sd = -1; sd <= 1; sd += 2) { const Lg = L.leg, hip = P(fo(L.hip.z) * .4, sd * L.hip.r, zs(L.hip.z)), knee = P(Lg.knee[0] + lean * .05, sd * Lg.knee[1], zs(Lg.knee[2]) * (1 - crouch * .3)), ank = P(Lg.ankle[0], sd * Lg.ankle[1], Lg.ankle[2]);
    cap(hip, knee, Lg.w[0], Lg.w[1], "bark", "body"); cap(knee, ank, Lg.w[1], Lg.w[2], "bark", "body");
    for (const q of L.toes) { const a = q[0], df = Math.cos(a), dr = sd * Math.sin(a), l = q[1], m1 = P(Lg.ankle[0] + df * l * .5, sd * Lg.ankle[1] + dr * l * .5, .1), tp = P(Lg.ankle[0] + df * l, sd * Lg.ankle[1] + dr * l, -.03);
      cap(ank, m1, q[2] * 1.1, q[2] * .7, "bark"); cap(m1, tp, q[2] * .7, q[2] * .22, "bark"); } }
  // the arms: the shoulder's burl, the elbow's knot, the wrist; the root-fingers down to the ground
  for (let sd = -1; sd <= 1; sd += 2) { const Ar = L.arm, sz = L.shoulder.z, [, , sff] = lvl(sz), sh = P(sff + fo(sz), sd * L.shoulder.r, zs(sz)), el = P(Ar.elbow[0] + lean * .4, sd * Ar.elbow[1], zs(Ar.elbow[2])), wf = Ar.wrist[0] + lean * .5, wr = sd * Ar.wrist[1], wz = Math.max(.5, zs(Ar.wrist[2])), wrp = P(wf, wr, wz);
    cap(sh, el, Ar.w[0] * 1.1, Ar.w[1] * Ar.burl, "bark", "body"); cap(el, wrp, Ar.w[1] * Ar.burl, Ar.w[2], "bark", "body"); parts.push({ k: "ell", c: el, r: [Ar.w[1] * 1.5 * K, Ar.w[1] * 1.3 * K, Ar.w[1] * K], m: "bark", sg: "body" });
    for (const q of L.fingers) { const a = sd * .45 + q[0], df = Math.cos(a), dr = Math.sin(a), l = q[1], k1 = P(wf + df * l * .34, wr + dr * l * .34, Math.max(.06, wz - l * .62)), tp = P(wf + df * l * .72, wr + dr * l * .72, Math.max(0, wz - l * 1.5));
      cap(wrp, k1, q[2] * 1.2, q[2] * .85, "bark"); cap(k1, tp, q[2] * .85, q[2] * .3, "bark"); } }
  // the crown: each limb a tapering chain from the table (rising, forking, the dead crooked), the living carrying leaf masses, moss hung on
  // the dead
  const step = (p0, l, az, el) => [p0[0] + l * Math.cos(el) * Math.cos(az), p0[1] + l * Math.cos(el) * Math.sin(az), p0[2] + l * Math.sin(el)];
  for (let b = 0; b < L.crown.length; b++) { const q = L.crown[b], kind = q[5], dead = kind > 0, m = dead ? "dead" : "bark", w0 = q[6], sg = q[2] >= 0 ? 1 : -1, len = q[4] * 1.1 * crownK, el = q[3] + .16 - crouch * .2, az = q[2], bend = dead ? .34 : .2;
    const [w, d, ff] = lvl(q[1]); let cur = [ff + fo(q[1]) + d * .62 * Math.cos(q[0]), w * .62 * Math.sin(q[0]), zs(q[1])]; const J = [cur];
    for (let s = 1; s <= 3; s++) { const crook = dead ? (s % 2 ? .32 : -.28) * sg : .08 * s * sg; cur = step(cur, len * (s === 1 ? .38 : s === 2 ? .34 : .28), az + crook, el - bend * (s - 1)); J.push(cur); }
    const Wd = [w0, w0 * .7, w0 * .44, w0 * .16], S = (p) => P(p[0], p[1], p[2]);
    for (let s = 0; s < 3; s++) cap(S(J[s]), S(J[s + 1]), Wd[s], Wd[s + 1], m);
    const fa = az + (b % 2 ? .9 : -.9), f1 = step(J[2], len * .3, fa, el - .2), f2 = step(f1, len * .22, fa + .22 * sg, el - (dead ? .65 : .35)), t1 = step(J[3], len * .16, az + .95 * sg, el - .55), t2 = step(t1, len * .12, az + .45 * sg, el - (dead ? 1.1 : .3));
    cap(S(J[2]), S(f1), w0 * .3, w0 * .2, m); cap(S(f1), S(f2), w0 * .2, w0 * .08, m); cap(S(J[3]), S(t1), w0 * .12, w0 * .07, m); cap(S(t1), S(t2), w0 * .07, w0 * .04, m);
    if (!dead) for (const [tip, R] of [[J[3], L.leafR[0]], [f2, L.leafR[1]]]) { const c = S(tip); masses.push([c[0], c[1] + .05 * K, R * 1.25 * K, c[2] > 0 ? 1 : 0, b]); }
    if (kind === 2) for (let mm = 0; mm < 6; mm++) { const a = S(J[1 + (mm % 2)]), bx = a[0] + ((mm * 7) % 5 - 2) * .06 * K, len2 = (.3 + (mm * 3 % 4) * .1) * K; cap([bx, a[1], a[2] + 2], [bx + (mm % 2 ? 2 : -1), a[1] + len2, a[2] + 2], .035, .012, "moss"); } }
  // the split heartwood and the eye-knots, on its front (a dark hollow, the sap-light inside; the light scales with `wake`)
  const H = L.heart, hc = bark(H.z, 0, 1.02);
  parts.push({ k: "ell", c: [hc[0], hc[1], hc[2] + 2], r: [H.ang * .9 * K, H.h * 1.25 * K, 3], m: "hollow" });
  if (wake > 0) { parts.push({ k: "ell", c: [hc[0], hc[1] + 1, hc[2] + 5], r: [H.ang * .62 * K * (.6 + .4 * wake), H.h * 1.0 * K, 5], m: "sap" }); }
  for (let sd = -1; sd <= 1; sd += 2) { const e = bark(L.face.z, sd * L.face.ang, 1.02), r = L.face.r * K; parts.push({ k: "ell", c: [e[0], e[1], e[2] + 3], r: [r * 1.3, r * .8, 3], m: "hollow" });
    if (wake > 0) parts.push({ k: "ell", c: [e[0], e[1] + r * .1, e[2] + 5], r: [r * .55 * wake + .6, r * .35 * wake + .5, 2], m: "glowEye" }); }
  { const bl = bark(L.face.z + .16, -L.face.ang * 1.6, 1.03), br = bark(L.face.z + .16, L.face.ang * 1.6, 1.03), bm = bark(L.face.z + .1, 0, 1.05); cap(bl, bm, .09, .11, "bark", "body"); cap(bm, br, .11, .09, "bark", "body"); } // the brow
  return { parts, masses, bark: E_.bark, cf, sf, K };
}
const LIGHT = backlight([-.55, -.85], [.3, -.35, .75], { keyK: .5, amb: .07, fill: .1, rimK: 2.2, rough: .08, line: 3, edgeRim: false });
// A leaf mass: one ragged blob of small lit facets (the light catching the clumps' tops, a lighter lip where the sun grazes), its shadow
// side outlined; the back masses under the body, the front ones over it.
const LEAF = f({ ramp: f(["ink", "lf0", "lf1", "lf2", "lf3"]), cell: 4, key: f([-.5, -.75, .45]), value: .1, gain: .85, grain: .12, lip: "lf3", lipMin: .55, lipW: 1, ledge: 3 });
function leafMass(out, w, h, [cx, cy, r, , b]) { const pts = []; for (let k = 0; k < 20; k++) { const a = k / 20 * Math.PI * 2, rr = r * (.8 + .14 * Math.sin(k * 2.7 + b) + .06 * Math.sin(k * 5.1 + b * 3)); pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * .64 + (Math.sin(a) > .4 ? r * .12 * Math.sin(k * 1.9) : 0)]); }
  PAINTER.paintRock(out, w, h, pts, { ...LEAF, seed: 7170 + b }); }
// The bark's spiral ridges over the painted trunk (elderthorn-render.js?v=r1576-4ffd8866bdf4's: a dark groove and a lit lip on its sunward side), where they
// face you and only on bark; knots as dark eyes with a lit lip.
const BARK_SET = new Set(["b1", "b2", "b3", "b4", "b5"]);
function plot(out, w, h, x, y, name) { const px = Math.round(x), py = Math.round(y); if (px < 0 || py < 0 || px >= w || py >= h) return; const p = py * w + px; if (BARK_SET.has(out[p]) || out[p] === "b0") out[p] = name; }
function barkLines(out, w, h, E) { const L = ELDER_LOOK, n = L.ridges + 4, z0 = L.trunk[1][0], z1 = L.trunk[L.trunk.length - 2][0], cf = E.cf, sf = E.sf; let cnt = 0;
  for (let r = 0; r < n; r++) { const th0 = r * Math.PI * 2 / n + (r % 3) * .21; let prev = null;
    for (let i = 0; i <= 40; i++) { const z = z0 + (z1 - z0) * i / 40, th = th0 + L.twist * z + L.wob * Math.sin(z * 2.3 + r * 1.7), facing = sf * Math.cos(th) + cf * Math.sin(th), q = E.bark(z, th, 1);
      if (facing > .12 && prev) { const steps = Math.max(1, Math.ceil(Math.abs(q[0] - prev[0]) + Math.abs(q[1] - prev[1]))); const lit = Math.sin(th) * -sf + Math.cos(th) * cf < -.1; // its sunward side
        for (let k = 0; k <= steps; k++) { const x = prev[0] + (q[0] - prev[0]) * k / steps, y = prev[1] + (q[1] - prev[1]) * k / steps; plot(out, w, h, x, y, facing > .5 ? "b0" : "ink"); if ((i + r) % 5 && facing > .3) plot(out, w, h, x - 1, y, lit ? "b5" : "b3"); cnt++; } }
      prev = facing > .12 ? q : null; } }
  for (const q of L.knots) { const c = E.bark(q[1], q[0], 1), fc = sf * Math.cos(q[0]) + cf * Math.sin(q[0]); if (fc < .3) continue; const rx = q[2] * E.K * .9, ry = q[2] * E.K * 1.3;
    for (let y = -ry - 1; y <= ry + 1; y++) for (let x = -rx - 1; x <= rx + 1; x++) { const d = (x / rx) ** 2 + (y / ry) ** 2; if (d < 1) plot(out, w, h, c[0] + x, c[1] + y, d < .45 ? "ink" : "b0"); else if (d < 1.5 && x + y < 0) plot(out, w, h, c[0] + x, c[1] + y, "b4"); } }
  postWork(cnt * 4 + 2000); }
function paintElder(o, w, h, seed) { const E = elderParts(o), out = blank(w, h);
  for (const m of E.masses) if (!m[3]) leafMass(out, w, h, m);
  PAINTER.stampBody(out, w, h, paintBody(E.parts, { w, h, mats: MATS, light: LIGHT, seed }), 0, 0);
  barkLines(out, w, h, E);
  for (const m of E.masses) if (m[3]) leafMass(out, w, h, m);
  // the leaves' outline on their shadow side (right and below, away from the sun)
  const lf = new Set(LEAF.ramp); for (let y = 0; y < h - 1; y++) for (let x = 0; x < w - 1; x++) { const p = y * w + x; if (lf.has(out[p]) && (!out[p + 1] || !out[p + w])) out[p] = "ink"; }
  postWork(w * h); return PAINTER.gridBody(out, w, h); }

// ------------------------------------------------------------------ the forest
// The backdrop, painted once: the dusk sky with the sun low behind the far trees (`sun`), pale far trunks and their canopy fading into
// the mist, the middle trees darker, the god-rays fanning down from the sun through the gaps, the floor to `gy`.
const FAR = f([f([8, 3]), f([22, 4]), f([34, 2]), f([52, 5]), f([66, 3]), f([84, 4]), f([98, 2]), f([118, 5]), f([132, 3]), f([150, 4]), f([166, 3]), f([176, 2])]); // [x, half-width]
const MID = f([f([14, 7]), f([58, 5]), f([128, 8]), f([168, 6])]);
function paintForest(out, gy, o = {}) { const [sx, sy] = o.sun || ELDER_SCENE.sun, [rx0, ry0] = o.ray || ELDER_SCENE.ray, S = o.seed || 7150, sky = ["sk0", "sk1", "sk2", "sk3", "sk4", "sk5", "sk6"], far = ["fw0", "fw1", "fw2", "fw3"], mid = ["ink", "md0", "md1", "fw0"], gnd = ["gr0", "gr1", "gr2", "gr3"], ox = o.ox || 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const p = y * W + x, dx = x - sx, dy = y - sy, dist = Math.sqrt(dx * dx + dy * dy);
    // the god-rays: bands fanning from the sun, broken by the canopy, strongest in the mist
    const rdx = x - rx0, rdy = y - ry0, ang = Math.atan2(rdy, rdx), rd = Math.sqrt(rdx * rdx + rdy * rdy), ray = Math.max(0, vnoise(ang * 11 + 3, .5, S) - .46) * 2.6 * Math.max(0, 1 - rd / 360) * Math.min(1, Math.max(0, (y - 40) / 80));
    let v = y / gy, name;
    if (y >= gy) { const g = (y - gy) / (H - gy); v = .62 - g * .5 + (vnoise(x / 7, y / 3, S + 4) - .5) * .25 + ray * .35; name = pick(gnd, v, x, y); out[p] = name; continue; }
    // the sky (and the sun's glow), the far canopy over it
    let sv = .08 + Math.pow(y / gy, 1.6) * .6 + Math.max(0, 1 - dist / 90) * .5 + ray * .25; name = pick(sky, sv, x, y);
    const cn = vnoise(x / 22 + ox * .05, y / 12, S + 2) * .75 + vnoise(x / 5, y / 5, S + 8) * .25, canopy = cn > .3 + Math.pow(y / 150, 2) * .55;
    if (canopy) name = pick(["ink", "md0", "fw0", "fw1"], .35 + (vnoise(x / 3, y / 3, S + 3) - .5) * .3 - (cn - .5) * .6, x, y, .4);
    // the far trunks (pale in the mist toward the floor), the middle trees (dark, the sun on their inner edges)
    for (const [tx0, hw] of FAR) { const tx = tx0 + ox * .3 + vnoise(y / 30, tx0, S + 5) * 3 - 1.5, wd = hw * (1 + (y / gy) * .4); if (Math.abs(x - tx) <= wd) { const mist = Math.max(0, (y - 120) / (gy - 120)); name = pick(far, .25 + mist * .45 + ray * .4 - (x > tx ? .1 : 0), x, y); } }
    for (const [tx0, hw] of MID) { const tx = tx0 + ox * .6 + vnoise(y / 24, tx0 + 9, S + 6) * 5 - 2.5, wd = hw * (1 + Math.pow(y / gy, 3) * 1.2); if (Math.abs(x - tx) <= wd) { const e = (x - tx) / wd, lit = (tx > sx ? -e : e) > .72; name = lit ? pick(["md1", "sk4", "sk5"], .3 + ray, x, y) : pick(mid, .3 + (vnoise(x / 2, y / 9, S + 7) - .5) * .5, x, y); } }
    // the rays laid over the air (the mist between the trees lit)
    if (ray > .18 && name !== "ink") { const rv = (ray - .18) * 1.3 * (name.startsWith("md") ? .4 : 1); if (rv > .4) name = BAY[(y & 3) * 4 + (x & 3)] < rv - .3 ? "ry1" : "ry0"; else if (BAY[(y & 3) * 4 + (x & 3)] < rv) name = "ry0"; }
    out[p] = name; }
  postWork(W * H * 6);
}
// The near plane, painted once: huge dark trunks framing the sides (the rays' warm rim on their inner edges, the bark's streaks), roots
// over the floor, ferns along the bottom (fronds of leaflets curving up and over), `gy` the floor.
const NEAR = f([f([-8, 24, 1]), f([W + 6, 20, -1])]);
function paintNear(out, gy, o = {}) { const S = o.seed || 7160, bark = ["ink", "b0", "b1", "b2"], fern = ["ink", "gr1", "gr2", "gr3"], n = o.trunks === false ? [] : NEAR;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const p = y * W + x;
    for (const [tx0, hw, sd] of n) { const tx = tx0 + vnoise(y / 40, tx0, S) * 10 - 5, wd = hw * (1 + Math.max(0, (y - gy + 40) / 60) * .6); const e = (x - tx) / wd; if (Math.abs(e) > 1) continue;
      const inner = e * sd, v = .22 + (vnoise(x / 1.6, y / 8, S + 1) - .5) * .35 + (inner > .7 ? .25 : 0), rim = inner > .9 && vnoise(x / 2, y / 6, S + 3) > .45 && y > 60; out[p] = rim ? "sk4" : pick(bark, v, x, y); } }
  // ferns: fronds from clumps along the floor, each a curve of leaflets
  for (let c = 0; c < 9; c++) { const bx = 6 + c * 21 + vnoise(c, 1, S + 2) * 10, by = H - 6 - (c % 3) * 10, fr = 5 + (c % 3);
    for (let k = 0; k < fr; k++) { const a = -Math.PI / 2 + (k - (fr - 1) / 2) * .42, len = 28 + (k % 3) * 8 + (c % 2) * 6;
      for (let t = 0; t <= 1; t += .04) { const bend = t * t * .9 * Math.sign(Math.cos(a) || 1), ax = bx + Math.cos(a + bend) * len * t, ay = by + Math.sin(a + bend) * len * t + t * t * 10, lw = (1 - t) * 3 + .6;
        for (let s = -1; s <= 1; s += 2) { const lx = ax + Math.cos(a + bend + s * 1.3) * lw * 2, ly = ay + Math.sin(a + bend + s * 1.3) * lw * 2;
          for (let q = 0; q <= 1; q += .34) { const px = Math.round(ax + (lx - ax) * q), py = Math.round(ay + (ly - ay) * q); if (px >= 0 && px < W && py >= 0 && py < H) out[py * W + px] = pick(fern, .3 + (1 - q) * .1 + (s < 0 ? .35 : 0) * (1 - t * .5), px, py, .5); } }
        const px = Math.round(ax), py = Math.round(ay); if (px >= 0 && px < W && py >= 0 && py < H) out[py * W + px] = "ink"; } } }
  postWork(W * H * 2);
}

// ------------------------------------------------------------------ the shots
const scene = (id, layers) => ({ id, w: W, h: H, period: 10, still: .35, seed: 7140, palette: ELDER_SCENE_PALETTE, layers });
const mist = (calm, id, y, h, seed, ramp = ["fw2", "mi0", "mi1"], speed = [1, 0]) => smokeOf(calm, id, [0, y, W, h], { scale: [44, 11], ramp, threshold: .55, profile: [0, .55, 1], speed, seed, light: [-.4, -1], lit: .6 });
const leaves = (calm, area, count, seed) => ({ kind: "particles", area, count: calm ? 0 : count, drift: [-8, 30], wobble: 7, bob: 3, ramp: ["lf1", "lf2", "lf3", "sk5"], cycles: 1, spread: 2, seed });
const motes = (calm, area, count, seed) => ({ kind: "particles", area, count: calm ? 0 : count, drift: [4, -6], wobble: 4, bob: 2, ramp: ["ry0", "ry1", "sk6"], cycles: 1, spread: 1, seed });
export function* elderthornSequenceGen(calm) {
  const C = ELDER_SCENE, T = C.shots, s = (ms) => ms / 1000, R = C.rise;
  const back = blank(W, H); paintForest(back, GY); yield; const backL = gridSprite("forest", back, W, H);
  const near = blank(W, H); paintNear(near, GY); yield; const nearL = gridSprite("near", near, W, H);
  const act = (fr, anchor, fps = 1) => bodyActor((q) => q, fr, anchor, { idleFps: fps });

  // 1. the woods: among the trees it rises out of the undergrowth, its crown lifting into the rays; its heartwood wakes
  const wP = (crouch, wake) => ({ K: 28, o: [100, 204], crouch, wake });
  const wfr = {}; for (const [nm, p] of Object.entries(calm ? { up: wP(0, 1) } : { low: wP(.85, 0), mid: wP(.4, 0), up: wP(0, 0), wake: wP(0, 1) })) { wfr[nm] = [paintElder(p, 200, 210, 7141)]; yield; }
  const rise = calm ? [{ t: 0, x: 92, y: GY + 4, pose: "up" }] : [{ t: 0, x: 92, y: GY + 40, pose: "low" }, { t: R[0], x: 92, y: GY + 40 }, { t: (R[0] + R[1]) / 2, y: GY + 18, pose: "mid" }, { t: R[1], x: 92, y: GY + 4, pose: "up" }, { t: C.wake, pose: "wake" }, { t: s(T.woods), x: 92, y: GY + 4 }];
  const woods = scene("elderWoods", [backL, mist(calm, "farMist", 150, 90, 7142),
    { id: "beast", kind: "image", sprite: act(wfr, [100, 204]), keys: rise, area: [0, 0, W, GY + 4] },
    { kind: "glow", x: 92, y: GY - 98, r: 70, squash: 1.2, tint: "sp1", amounts: [.12, .24], into: ["mi0", "mi1", "fw2", "fw3", "gr2", "gr3"], only: ["lowMist"], falloff: 1.2, ...(calm ? {} : { rise: [C.wake, C.wake + .8] }) },
    mist(calm, "lowMist", GY - 30, 56, 7143, ["gr2", "fw2", "mi0", "mi1"], [-2, 0]), nearL, leaves(calm, [0, 40, W, 240], 22, 7144), motes(calm, [0, 100, W, 150], 26, 7145)]);

  // 2. the hero: close and from below, the chest and crown filling the frame, the heartwood and the eye-knots alight
  const hP = (wake) => ({ K: 46, o: [84, 318], yaw: 1.05, tilt: .1, wake, crouch: .12 });
  const hfr = {}; for (const [nm, p] of Object.entries(calm ? { h: hP(1) } : { dim: hP(.6), h: hP(1) })) { hfr[nm] = [paintElder(p, 180, 268, 7146)]; yield; }
  const hnear = blank(W, H); paintNear(hnear, 300, { trunks: false, seed: 7161 }); yield;
  const hero = scene("elderHero", [backL, // (the same forest, painted once: the build budget) mist(calm, "farMist", 170, 90, 7147),
    { id: "beast", kind: "image", sprite: act(hfr, [84, 318], .8), keys: calm ? [{ t: 0, x: 92, y: 362, pose: "h" }] : [{ t: 0, x: 92, y: 368, pose: "dim" }, { t: .9, pose: "h" }, { t: s(T.hero), x: 92, y: 362 }], area: [0, 0, W, H] },
    { kind: "glow", x: 96, y: 238, r: 54, squash: 1.4, tint: "sp0", amounts: [.12, .24], into: ["ink", "b0", "b1", "b2", "b3", "b4", "b5", "sp0", "sp1", "sp2", "sp3", "mi0", "mi1", "ms0", "ms1", "lf1", "lf2", "dd1", "dd2", "gr2", "fw2"], only: ["beast", "nearMist"], falloff: 1.3 },
    mist(calm, "nearMist", 284, 40, 7148, ["gr2", "fw2", "mi0", "mi1"], [-3, 0]), gridSprite("ferns", hnear, W, H),
    { kind: "particles", area: [40, 120, 110, 150], count: calm ? 0 : 24, drift: [0, -22], wobble: 5, bob: 2, ramp: ["sp0", "sp1", "sp3"], cycles: 1, spread: 2, seed: 7149 }, motes(calm, [0, 0, W, 200], 20, 7152)]);

  return seqOf("elderthorn", C.title, { woods, hero }, [
    { scene: "woods", duration: T.woods, transition: { kind: "fade", duration: 900 }, camera: "still", key: calm ? 1500 : 3600 },
    { scene: "hero", duration: T.hero, camera: "still", key: 2200, captions: [nameCaption(C.title, [1200, T.hero], 300)] },
  ]);
}
export const CAPTURE_ELDERTHORN = f({ elderthorn: elderthornSequenceGen });
