// The Rendhorn's capture scene (2026-12-31; docs/art-bible.md). It cannot be penned (it is no mount), so its scene plays on its fifth
// felling (capture-scenes.ts, a `fell` row). The brute is the game's own figure (rendhorn-render.ts REND_LOOK: its build, its horns, its
// wings, its goat legs, the slab of its greatsword), painted the way the game draws it (paintFigure, pass 3: tapering chains, one
// lofted trunk, one silhouette, each shape shaded as one; the sun's rim only on the outline that faces it).
//
// Pass 2 (Tim, 2026-12-31: "one dark, murky shot ... the figure is lost in red murk, the blade is unreadable, the lava cracks are simple
// lines"): a story in five shots on an ash plain at dusk, every one backlit by the low sun behind it (a gold and ember horizon) with a
// hot rim on its silhouette and the lava under it lighting its chest and forearms from below; the plain a crust of faceted plates split
// by molten fissures that glow (paintLava: the plates lit by their tilt and lipped by the fissure's light, foreshortened to the horizon).
//   plain   a wide shot: the ash plain to a black ridge under the dusk, smoke along the ridge, ash and embers rising; far out on the
//           plain it stands against the sun, wings furled, the greatsword planted at its side.
//   wings   closer, from low: it unfurls its wings, the membranes glowing through with the sun behind them.
//   drag    low on the plain: it comes on toward you, the greatsword dragged at its side, its point cutting a furrow that runs molten
//           back to the horizon behind it.
//   rend    it cuts the air: a rent opens beside it, and out of it comes a clawed hand wreathed in the blood-fire, at you.
//   hero    a three-quarter view from low: ember eyes and fangs, ridged horns, wings half spread and lit through, the greatsword
//           planted with the sun on its edge, the lava lighting it from below; its name.
// Three depth planes in each: the sky and ridge, the plain and the brute, near smoke and dark rocks. Smoke, ash and embers drift in
// layers; under Reduced Motion and Safe Mode (`calm`) every shot holds one still (wings spread, the furrow cut, the fist out), no shake.
// Bounded: the backdrops painted once and shared, each body painting within PAINT.maxArea and its own build step (a generator that
// yields after each painting); deterministic (constants and the engine's value noise only).
import { PAINT, bodyActor, paintMasses, blank, gridSprite } from "./capture-scene-paint.js?v=r1571-0d14eaace995";
import * as PAINTER from "./capture-scene-paint.js?v=r1571-0d14eaace995";
import { smokeOf } from "./capture-scene-art-3.js?v=r1571-0d14eaace995";
import { seqOf, nameCaption, showAt } from "./capture-scene-kit.js?v=r1571-0d14eaace995";
import { vnoise } from "./pixel-scene.js?v=r1571-0d14eaace995";
import { REND_NAME, REND_VIEW } from "./rendhorn.js?v=r1571-0d14eaace995";
import { REND_LOOK } from "./rendhorn-render.js?v=r1571-0d14eaace995";

const f = Object.freeze;
// This module's own per-pixel passes, in the painter's work count where the painter keeps one (the build budget).
const postWork = (n) => { const W = PAINTER["PAINT_WORK"]; if (W && W.by) W.by.post = (W.by.post || 0) + n; };
export const REND_SCENE_PALETTE = f({ // (48 colours at most: capture-scenes.test.ts)
  ink: "#070406", tx: "#f6ead8",
  // the dusk: indigo overhead, wine, ember, the gold of the sun on the horizon (the smoke drifts in the same wines)
  sk0: "#0d0816", sk1: "#1d0e26", sk2: "#36122c", sk3: "#5e1a26", sk4: "#9c3020", sk5: "#d8601e", sk6: "#f6a040",
  rg0: "#140c18", rg1: "#22142a", rg2: "#34203a", // the far ridge (cool, backlit)
  as0: "#110b0c", as1: "#1e1415", as2: "#2e201e", as3: "#433026", as4: "#5e402e", // the ash crust and the near rocks
  lv0: "#4a1006", lv1: "#9e260a", lv2: "#e4520e", lv3: "#ff9a2a", lv4: "#ffd890", // the molten fissures, the rim of the sun on it
  fu0: "#0e0809", fu1: "#1c1012", fu2: "#2e1a1a", fu3: "#462822", fu4: "#6a3c2c", // its fur
  sn1: "#40201c", sn2: "#623228", sn3: "#8e4c38", sn4: "#bc7458", // its bare skin
  hn1: "#7e6a4c", hn2: "#bba582", hn3: "#e4d6b6", // horn
  wg1: "#3e1212", wg2: "#6a1e18", wg3: "#a63a20", // membrane
  ir1: "#17181c", ir2: "#2a2c33", ir3: "#4a4d57", ir4: "#9aa0ae", // black iron, its bevel
  ey1: "#ffb347", rt1: "#c8102e", rt2: "#ff6a7a", bl0: "#5a0410", bl2: "#ff5a3a", // the eyes; the rent and the blood-fire
});
export const REND_SCENE = f({ w: 180, h: 320, title: REND_NAME,
  shots: f({ plain: 2400, wings: 1900, drag: 1900, rend: 2300, hero: 3000 }), // ms
  horizon: 176, // the plain's horizon (the sun sits on it)
  cut: 1.0, // the rend shot: when the blade cuts the air (s)
});

// ------------------------------------------------------------------ the brute (pass 3: painted the way the game's figure is drawn)
// Tim, 2026-12-31 (pass 2's review): "separate brown balls ... orange rims outlining every ball". The height-field painter shaded every
// ellipsoid as its own dome. paintFigure paints it as rendhorn-render.ts draws it: every limb ONE tapering chain (round cones whose
// bellies swell and taper into round joints), the trunk one lofted shape with the yoke and the neck, the head one skull; each shape
// shaded as one by its distance to its own edge (no dome on each mass): a broad flat body, a band of the lava's warm light along the
// edges that face down toward it, a band of shadow along the edges turned away; ONE ink silhouette round the whole figure (a hairline
// on the sun's side, heavier on its shadow side); the sun's rim only on the figure's own outline where it faces the sun. Horns ridged and
// graded root to tip; membranes lit through from behind, brightest where they are thinnest between the bones, veined.
// FIG: the lava's direction (screen, y down), the sun's (behind it, up and to the left); bands (pixels per K); the outline widths.
const MEMB = f({ dark: .14, glow: .5, reach: .34, edge: .24, fold: f([7, 16]), foldAmt: .14, vein: .011 }); // the membrane's light (pass 4)
const FIG = f({ key: f([.3, .95]), sun: f([-.5, -.87]), band: .085, minBand: 1.6, rim: 1.6, sil: 1.05, silShadow: 1.9, seam: .55 });
// Materials: a ramp (darkest to brightest), where the flat body sits on it (`base`), the rim's colour; horns: ridge spacing (pixels per
// K) and the tip darkened; a membrane; an emitter; the flame.
const FMAT = f({
  fur: f({ ramp: f(["ink", "fu0", "fu1", "fu2", "fu3", "fu4"]), base: .4, lit: .42, dark: .32, rim: "lv3" }),
  skin: f({ ramp: f(["fu0", "fu1", "sn1", "sn2", "sn3", "sn4"]), base: .46, lit: .44, dark: .3, rim: "lv3" }),
  horn: f({ ramp: f(["fu1", "as3", "hn1", "hn2", "hn3", "tx"]), base: .58, lit: .35, dark: .3, rim: "lv4", ridge: .05, tip: f(["fu1", "as3"]) }),
  hoof: f({ ramp: f(["ink", "as0", "as1", "as2", "as3"]), base: .3, lit: .4, dark: .25, rim: "lv3" }),
  bone: f({ ramp: f(["ink", "fu0", "fu1", "fu2", "fu3", "fu4"]), base: .38, lit: .4, dark: .25, rim: "lv3" }),
  iron: f({ ramp: f(["ink", "ir1", "ir1", "ir2", "ir3"]), base: .32, lit: .3, dark: .3, rim: "ir4" }),
  grip: f({ ramp: f(["ink", "fu1", "fu2", "as3"]), base: .4, lit: .3, dark: .3, rim: "as4" }),
  tooth: f({ ramp: f(["as3", "hn2", "hn3", "tx"]), base: .62, lit: .3, dark: .3, rim: "tx" }),
  wing: f({ ramp: f(["fu1", "wg1", "wg2", "wg3", "lv2", "lv3"]), membrane: true, rim: "lv3" }),
  flame: f({ ramp: f(["bl0", "rt1", "bl2", "lv3", "lv4"]), flame: true }),
});
// Signed distance to a part (negative inside) at (x, y), its outward normal into N, its param along a chain into N.t.
const N = { x: 0, y: 0, t: 0 };
// (the build budget, Tim 2026-12-31: each part's constants are worked out once, its first time asked, never per pixel: the same arithmetic
// in the same order, so every pixel is as before)
function prepPart(q) { if (q._p) return q;
  if (q.k === "cone") { q._ax = q.a[0]; q._ay = q.a[1]; q._dx = q.b[0] - q.a[0]; q._dy = q.b[1] - q.a[1]; q._L2 = q._dx * q._dx + q._dy * q._dy || 1e-6; q._t0 = q.t0 ?? 0; q._t1 = q.t1 ?? 1; }
  else if (q.k === "ell") { q._c = Math.cos(q.rot || 0); q._s = Math.sin(q.rot || 0); }
  else { const P = q.pts, n = P.length; q._px = new Float64Array(n); q._py = new Float64Array(n); for (let i = 0; i < n; i++) { q._px[i] = P[i][0]; q._py[i] = P[i][1]; } }
  q._p = true; return q; }
function sdPart(q, x, y) {
  if (!q._p) prepPart(q);
  if (q.k === "cone") { const ax = q._ax, ay = q._ay, dx = q._dx, dy = q._dy, L2 = q._L2; let t = ((x - ax) * dx + (y - ay) * dy) / L2; t = t < 0 ? 0 : t > 1 ? 1 : t;
    const cx = ax + dx * t, cy = ay + dy * t, ex = x - cx, ey = y - cy, dd = Math.sqrt(ex * ex + ey * ey), bl = q.belly ? 1 + (q.belly[0] - 1) * Math.exp(-(((t - q.belly[1]) / .32) ** 2)) : 1, r = (q.r[0] + (q.r[1] - q.r[0]) * t) * bl;
    N.x = dd > 1e-6 ? ex / dd : 0; N.y = dd > 1e-6 ? ey / dd : 0; N.t = q._t0 + (q._t1 - q._t0) * t; return dd - r; }
  if (q.k === "ell") { const c = q._c, s = q._s, lx = (x - q.c[0]) * c + (y - q.c[1]) * s, ly = -(x - q.c[0]) * s + (y - q.c[1]) * c, rx = q.r[0], ry = q.r[1], k = Math.sqrt((lx / rx) ** 2 + (ly / ry) ** 2);
    let gx = lx / (rx * rx), gy = ly / (ry * ry); const gl = Math.sqrt(gx * gx + gy * gy) || 1; gx /= gl; gy /= gl; N.x = gx * c - gy * s; N.y = gx * s + gy * c; N.t = 0; return (k - 1) * Math.min(rx, ry); }
  // a polygon: the nearest edge, the sign by crossings
  const PX_ = q._px, PY_ = q._py, n = PX_.length; let best = 1e9, inside = false, nx = 0, ny = 0;
  for (let i = 0, j = n - 1; i < n; j = i++) { const ax = PX_[j], ay = PY_[j], bx = PX_[i], by = PY_[i]; if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) inside = !inside;
    const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1e-6; let t = ((x - ax) * dx + (y - ay) * dy) / L2; t = t < 0 ? 0 : t > 1 ? 1 : t; const ex = x - (ax + dx * t), ey = y - (ay + dy * t), d2 = ex * ex + ey * ey;
    if (d2 < best) { best = d2; const l = Math.sqrt(d2) || 1; nx = ex / l; ny = ey / l; } }
  const d = Math.sqrt(best); N.x = inside ? -nx : nx; N.y = inside ? -ny : ny; N.t = 0; return inside ? -d : d;
}
function boxOf(q) { if (q.k === "cone") { const R = Math.max(q.r[0], q.r[1]) * (q.belly ? q.belly[0] : 1) + 1; return [Math.min(q.a[0], q.b[0]) - R, Math.min(q.a[1], q.b[1]) - R, Math.max(q.a[0], q.b[0]) + R, Math.max(q.a[1], q.b[1]) + R]; }
  if (q.k === "ell") { const R = Math.max(q.r[0], q.r[1]) + 1; return [q.c[0] - R, q.c[1] - R, q.c[0] + R, q.c[1] + R]; }
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of q.pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } return [x0 - 1, y0 - 1, x1 + 1, y1 + 1]; }
// Paint a figure: `groups` [{ m, z, parts, sil?: false, clip?: group index }] back to front, then `details` (lines and dots on top, each
// optionally clipped to a group's pixels). Returns a painted body (bodyActor's input). `K` scales the bands.
function paintFigure({ w, h, groups, details = [], K = 50, seed = 9340 }) {
  if (!(w > 0 && h > 0 && w <= PAINT.maxSide && h <= PAINT.maxSide && w * h <= PAINT.maxArea)) throw new Error("figure: bad size");
  const out = new Array(w * h).fill(null), D = new Float32Array(w * h).fill(99), own = new Int16Array(w * h).fill(-1), band = Math.max(FIG.minBand, K * FIG.band), [kx, ky] = FIG.key, [sx, sy] = FIG.sun;
  const order = groups.map((g, i) => i).sort((a, b) => groups[a].z - groups[b].z); let work = 0;
  for (const gi of order) { const g = groups[gi], M = FMAT[g.m], boxes = g.parts.map(boxOf); let X0 = 1e9, Y0 = 1e9, X1 = -1e9, Y1 = -1e9; for (const b of boxes) { X0 = Math.min(X0, b[0]); Y0 = Math.min(Y0, b[1]); X1 = Math.max(X1, b[2]); Y1 = Math.max(Y1, b[3]); }
    const R = M.ramp, n = R.length;
    for (let y = Math.max(0, Math.floor(Y0 - 2)); y <= Math.min(h - 1, Math.ceil(Y1 + 2)); y++) for (let x = Math.max(0, Math.floor(X0 - 2)); x <= Math.min(w - 1, Math.ceil(X1 + 2)); x++) {
      const px = x + .5, py = y + .5; let d = 1e9, nx = 0, ny = 0, t = 0, pm = null;
      for (let i = 0; i < g.parts.length; i++) { const b = boxes[i]; if (px < b[0] - 2 || px > b[2] + 2 || py < b[1] - 2 || py > b[3] + 2) continue; work++; const v = sdPart(g.parts[i], px, py); if (v < d) { d = v; nx = N.x; ny = N.y; t = N.t; pm = g.parts[i].m || null; } }
      const p = y * w + x; if (g.sil !== false && d < D[p]) D[p] = d; if (d >= 0) continue;
      if (g.clip !== undefined && own[p] !== g.clip) continue;
      const Mx = pm ? FMAT[pm] : M, Rx = Mx.ramp, nn = Rx.length, e = -d, bay = BAY[(y & 3) * 4 + (x & 3)], fk = nx * kx + ny * ky;
      let name;
      if (Mx.flame) { const v = Math.min(1, e / (band * 1.6)) + (vnoise(px / 3, py / 5, seed) - .5) * .3; name = Rx[Math.max(0, Math.min(nn - 1, Math.floor(v * (nn - 1) + .5 + (bay - .5) * FIG.seam)))]; }
      else if (Mx.membrane) { // lit through from behind: brightest where it is thinnest, far from the bones; its veins darker
        // pass 4 (Tim: "the near wing with membrane value and veins, not flat orange"): dark against the bones, lit through toward the middle
        // of each panel (eased, so the glow is a core, not a flood), its free edge thin and bright, slow folds, veins that scale with it
        const bd = g.boneDist ? g.boneDist(px, py) : e, nb = Math.min(1, bd / (K * MEMB.reach)); let v = MEMB.dark + MEMB.glow * nb * nb * (3 - 2 * nb) + MEMB.edge * Math.max(0, 1 - e / (band * .8)) + .1 * Math.max(0, fk) * Math.max(0, 1 - e / band) + (vnoise(px / MEMB.fold[0], py / MEMB.fold[1], seed + 3) - .5) * MEMB.foldAmt;
        if (g.veins && g.veins(px, py) < Math.max(.7, K * MEMB.vein)) v -= .2; name = Rx[Math.max(0, Math.min(nn - 1, Math.floor(v * (nn - 1) + .5 + (bay - .5) * FIG.seam)))]; }
      else { const edge = Math.max(0, 1 - e / band); let v = Mx.base + Mx.lit * Math.max(0, fk) * Math.sqrt(edge) - Mx.dark * Math.max(0, -fk) * edge;
        if (Mx.ridge) { v += (t - .35) * .25 * (t < .7 ? 1 : -2.4); const rr = (t * 100 / (Mx.ridge * 100)) % 1; if (rr < .28) v -= .14; } // graded root to tip, ringed with ridges
        let lv = Math.max(0, Math.min(nn - 1, Math.floor(v * (nn - 1) + .5 + (bay - .5) * FIG.seam))); name = Rx[lv];
        if (Mx.tip && t > .86) name = Mx.tip[t > .94 ? 0 : 1]; }
      out[p] = name; own[p] = gi; }
  }
  // the sun's rim on the outline that faces it, and the one silhouette: from the union's distance (its gradient the outward normal)
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const p = y * w + x, d = D[p]; if (d > FIG.silShadow) continue; work++;
    let gx = D[p + 1] - D[p - 1], gy = D[p + w] - D[p - w]; const gl = Math.sqrt(gx * gx + gy * gy) || 1; gx /= gl; gy /= gl; const fs = gx * sx + gy * sy;
    if (d < 0) { if (-d < FIG.rim && fs > .45 && own[p] >= 0 && !FMAT[groups[own[p]].m].flame) { const rim = (FMAT[groups[own[p]].m]).rim; if (rim && (-d < FIG.rim * .6 || BAY[(y & 3) * 4 + (x & 3)] < .5)) out[p] = rim; } continue; }
    if (out[p]) continue; if (d <= FIG.sil || fs < -.1) out[p] = "ink"; }
  // the details: lines and dots (eyes, fangs' shadow, the belly's lines, fur strands, the blade's edge), clipped where asked
  for (const q of details) { const r = q.w / 2, [x0, y0, x1, y1] = q.k === "dot" ? [q.c[0] - q.r, q.c[1] - q.r, q.c[0] + q.r, q.c[1] + q.r] : [Math.min(q.a[0], q.b[0]) - r, Math.min(q.a[1], q.b[1]) - r, Math.max(q.a[0], q.b[0]) + r, Math.max(q.a[1], q.b[1]) + r];
    for (let y = Math.max(0, Math.floor(y0)); y <= Math.min(h - 1, Math.ceil(y1)); y++) for (let x = Math.max(0, Math.floor(x0)); x <= Math.min(w - 1, Math.ceil(x1)); x++) { const p = y * w + x; work++;
      if (q.clip !== undefined && !(q.clip.includes ? q.clip.includes(own[p]) : own[p] === q.clip)) continue;
      const px = x + .5, py = y + .5; let d;
      if (q.k === "dot") d = Math.sqrt((px - q.c[0]) ** 2 + ((py - q.c[1]) / (q.sq || 1)) ** 2) - q.r; else { const dx = q.b[0] - q.a[0], dy = q.b[1] - q.a[1], L2 = dx * dx + dy * dy || 1e-6; let t = ((px - q.a[0]) * dx + (py - q.a[1]) * dy) / L2; t = t < 0 ? 0 : t > 1 ? 1 : t; d = Math.hypot(px - q.a[0] - dx * t, py - q.a[1] - dy * t) - r * (q.taper ? 1 - t * .8 : 1); }
      if (d < 0 && (q.a2 === undefined || BAY[(y & 3) * 4 + (x & 3)] < q.a2)) out[p] = q.name; } }
  postWork(work);
  const names = [], seen = new Map(), grid = new Int16Array(w * h).fill(-1);
  for (let p = 0; p < w * h; p++) { const nm = out[p]; if (!nm) continue; let i = seen.get(nm); if (i === undefined) { i = names.length; names.push(nm); seen.set(nm, i); } grid[p] = i; }
  return { w, h, grid, names };
}

// Pose keys (the body's frame, tiles, as rendhorn-render.ts swordPose): the sword hand and the blade's direction; the free fist.
const POSES = f({
  rest: f({ hand: f([.24, .62, .86]), dir: f([.28, .42, -.62]), free: f([.18, -.64, .86]) }),
  plant: f({ hand: f([.42, .5, 1.12]), dir: f([.08, .1, -1]), free: f([.22, -.62, .9]) }),
  drag: f({ hand: f([-.04, .7, .74]), dir: f([-.9, .26, -.36]), free: f([.26, -.64, .92]) }),
  trail: f({ hand: f([.02, .74, .74]), dir: f([-.6, .45, -.36]), free: f([.26, -.64, .92]) }), // dragged out wide at its side (the drag shot: the slab seen at its length)
  raise: f({ hand: f([.12, .86, 1.72]), dir: f([-.35, -.4, .85]), free: f([.3, -.6, 1.0]) }), // cocked back over its right shoulder, angled with the cut to come (it was straight up, cut off flat by the painting's top: a black slab like a hat)
  cut: f({ hand: f([.5, -.42, 1.34]), dir: f([.32, -.95, -.04]), free: f([-.2, -.6, 1.1]) }),
});
// The skull for the painting (the game's masses, the muzzle a little lower so the eyes show under the brow): cranium, brow, muzzle, jaw.
const SKULL = f([f([0, 0, .04, .13, .14, .12]), f([.1, 0, .085, .07, .15, .04]), f([.2, 0, -.055, .11, .085, .065]), f([.12, 0, -.11, .1, .11, .055])]);
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], len = (v) => Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]) || 1e-6;
const lerp3 = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
// Two-bone reach from a toward t (lengths l1, l2), the middle joint bent toward `bend`: [mid, end].
function reach(a, t, l1, l2, bend) {
  let d = sub(t, a), D = len(d); const max = (l1 + l2) * .999; if (D > max) { d = d.map((v) => v * max / D); D = max; }
  const u = d.map((v) => v / D), along = (l1 * l1 + D * D - l2 * l2) / (2 * D), up = Math.sqrt(Math.max(0, l1 * l1 - along * along)), dot = bend[0] * u[0] + bend[1] * u[1] + bend[2] * u[2];
  let p = [bend[0] - u[0] * dot, bend[1] - u[1] * dot, bend[2] - u[2] * dot]; const pl = len(p); p = p.map((v) => v / pl);
  return [[a[0] + u[0] * along + p[0] * up, a[1] + u[1] * along + p[1] * up, a[2] + u[2] * along + p[2] * up], [a[0] + d[0], a[1] + d[1], a[2] + d[2]]];
}
const segDist = (px, py, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1e-6; let t = ((px - a[0]) * dx + (py - a[1]) * dy) / L2; t = t < 0 ? 0 : t > 1 ? 1 : t; return Math.hypot(px - a[0] - dx * t, py - a[1] - dy * t); };
// A fist (pass 4: not a ball): the back of the hand, four knuckled fingers curled under it in a row across `a` (its forward heading), the
// thumb folded over them; `R` its size in pixels.
function fistParts(c, a, R) { const ca = Math.cos(a), sa = Math.sin(a), P = [{ k: "ell", c: [c[0] - ca * R * .15, c[1] - sa * R * .15], r: [R * .95, R * .8], rot: a }];
  for (let q = 0; q < 4; q++) { const o = (q - 1.5) * .48 * R; P.push({ k: "ell", c: [c[0] + ca * R * .55 - sa * o, c[1] + sa * R * .55 + ca * o], r: [R * .36, R * .27], rot: a }); }
  P.push({ k: "cone", a: [c[0] - sa * R * .7, c[1] + ca * R * .7], b: [c[0] + ca * R * .45 - sa * R * .3, c[1] + sa * R * .45 + ca * R * .3], r: [R * .3, R * .24] }); return P; }
// The brute as figure groups: `pose` (a POSES key), `wings` 0 furled .. 1 spread, `yaw` (0 facing you, + its front turned to your right),
// `K` pixels a tile, `o` its feet in the painting, `step` a stride, `flare` its eyes, `legs` false to leave them out.
function bruteFig({ pose = "rest", wings = 0, yaw = .3, K = 50, o = [90, 150], step = 0, crouch = 0, flare = 0, legs = true }) {
  const L = REND_LOOK, c = Math.cos(yaw), s = Math.sin(yaw), Q = POSES[pose], G = [], Dt = [];
  const pj = (q) => [o[0] + (-q[1] * c + q[0] * s) * K, o[1] - q[2] * K, (q[1] * s + q[0] * c)];
  const xy = (q) => { const p = pj(q); return [p[0], p[1]]; }, dep = (q) => pj(q)[2];
  const cone = (a, b, r0, r1, extra = {}) => ({ k: "cone", a: xy(a), b: xy(b), r: [r0 * K, r1 * K], ...extra });
  const wdt = (w, d) => Math.sqrt((w * c) ** 2 + (d * s) ** 2); // a level's half-width as seen
  const top = [L.top.f + crouch * .3, 0, L.top.z - crouch], pel = [L.pelvis.f, 0, L.pelvis.z - crouch];
  const head = [L.head.f + crouch * .38, 0, L.head.z - crouch * 1.08], neck = [L.neck.f + crouch * .3, 0, L.neck.z - crouch];
  const near = c >= 0 ? 1 : -1; // its right side is the near one while its front is toward you and turned right
  // the wings: membranes from the back between the finger bones, the bones over them (the game's points)
  for (const sd of [-1, 1]) { const W = L.wing, lp = (k) => { const a = W.folded[k], b = W.spread[k]; return [a[0] + (b[0] - a[0]) * wings, sd * (a[1] + (b[1] - a[1]) * wings), a[2] + (b[2] - a[2]) * wings - crouch]; };
    const root = [W.root[0], sd * W.root[1], W.root[2] - crouch], bod = [W.body[0], sd * W.body[1], W.body[2] - crouch], el = lp(0), wr = lp(1), T = [lp(2), lp(3), lp(4), lp(5)], z = dep([-.3, sd * .3, 1.5]) - .4;
    const P = [xy(root), xy(el), xy(wr)]; let prev = xy(T[0]); P.push(prev);
    for (let k = 1; k <= 4; k++) { const q = k < 4 ? xy(T[k]) : xy(bod), m = [(prev[0] + q[0]) / 2, (prev[1] + q[1]) / 2], hub = xy(wr); P.push([m[0] + (hub[0] - m[0]) * .22, m[1] + (hub[1] - m[1]) * .22], q); prev = q; } // the scallops
    const bones = [[xy(root), xy(el)], [xy(el), xy(wr)], ...T.map((t) => [xy(wr), xy(t)])], hub = xy(wr), tips = T.map(xy);
    G.push({ m: "wing", z, parts: [{ k: "poly", pts: P }], boneDist: (x, y) => { let b = 1e9; for (const [a, q] of bones) b = Math.min(b, segDist(x, y, a, q)); return b; },
      veins: ((V) => (x, y) => { let b = 1e9; for (let k = 0; k < 3; k++) b = Math.min(b, segDist(x, y, V[k][0], V[k][1])); return b; })([0, 1, 2].map((k) => { const a = tips[k], q = tips[k + 1], m = [(a[0] + q[0]) / 2 + (hub[0] - (a[0] + q[0]) / 2) * .12, (a[1] + q[1]) / 2 + (hub[1] - (a[1] + q[1]) / 2) * .12]; return [[hub[0] + (m[0] - hub[0]) * .25, hub[1] + (m[1] - hub[1]) * .25], m]; })) }); // its vein segments made once (the build budget)
    G.push({ m: "bone", z: z + .01, sil: false, parts: [cone(root, el, .05, .036), cone(el, wr, .036, .03), ...T.map((t) => cone(wr, t, .022, .006)), cone(wr, [wr[0] + .02, wr[1] + sd * .02, wr[2] + .12], .026, .004, { m: "tooth" })] }); }
  // the legs: the goat's (a heavy thigh, the knee forward, the reverse-bent hock, the cannon, the cloven hoof)
  if (legs) for (const sd of [-1, 1]) { const Lg = L.leg, hip = [L.hip.f, sd * L.hip.r, L.hip.z - crouch], fw = sd > 0 ? step : -step, toe = [fw + .14, sd * (L.hip.r + .05), 0], fet = [fw + .02, toe[1], .08];
    const [knee, hock] = reach(hip, [fet[0] - .1, fet[1], fet[2] + Lg.cannon * .94], Lg.thigh, Lg.shin, [1, 0, 0]), z = (dep(hip) + dep(knee)) / 2 + (sd === near ? .02 : -.02);
    G.push({ m: "fur", z, parts: [cone(hip, knee, Lg.w[0], Lg.w[1], { belly: [1.18, .35] }), cone(knee, hock, Lg.w[1], Lg.w[2], { belly: [1.3, .26] }), cone(hock, fet, Lg.w[2], Lg.w[3]),
      ...[-1, 1].map((t) => cone([fet[0], fet[1] + t * .022, .07], [toe[0], toe[1] + t * .032, .02], .038, .026, { m: "hoof" }))] });
    if (K > 40) for (let k = 0; k < 3; k++) { const a = lerp3(hip, knee, .25 + k * .22), b = [a[0] - .03, a[1], a[2] - .14]; Dt.push({ k: "line", a: xy([a[0] - .06, a[1], a[2]]), b: xy(b), w: Math.max(1, K * .022), name: "fu3", taper: true, clip: G.length - 1 }); } } // the fur combed down the thigh
  // the trunk: lofted through the game's levels (each the width it shows from here), the yoke, the neck rising out of it
  const lv = (tq, fo) => lerp3(pel, top, tq).map((v, i) => (i === 0 ? v + fo : v));
  const T = L.trunk, tp = [];
  for (let k = T.length - 1; k > 0; k--) { const a = T[k], b = T[k - 1]; tp.push(cone(lv(a[0], a[1]), lv(b[0], b[1]), wdt(a[2], a[3]), wdt(b[2], b[3]))); }
  tp.push({ k: "ell", c: xy([top[0] + L.yoke[0], 0, top[2] + L.yoke[1]]), r: [wdt(L.yoke[3], L.yoke[2]) * K, L.yoke[4] * K * 1.3] }, cone(neck, head, L.neckW[0], L.neckW[1]));
  const trunkI = G.length; G.push({ m: "fur", z: dep([0, 0, 1.3]), parts: tp });
  // the bare chest: the pectoral plates and the belly, shaded as their own planes inside the trunk (the lava lights their undersides)
  const chZ = lerp3(pel, top, .78), waZ = lerp3(pel, top, .4), front = s * 0 + c; // how far its front faces you
  if (front > .2) { const ch = [];
    for (const sd of [-1, 1]) ch.push({ k: "ell", c: xy([chZ[0] + .28, sd * .19, chZ[2] - .02]), r: [wdt(.18, .06) * K, .1 * K], rot: sd * -.12 * c });
    ch.push({ k: "ell", c: xy([waZ[0] + .2, 0, (chZ[2] + waZ[2]) / 2 - .06]), r: [wdt(.13, .05) * K, .24 * K] });
    G.push({ m: "skin", z: dep([0, 0, 1.3]) + .001, sil: false, clip: trunkI, parts: ch });
    const bI = G.length - 1;
    for (let r = 0; r < 3; r++) { const y = (chZ[2] + waZ[2]) / 2 + .1 - r * .11; Dt.push({ k: "line", a: xy([waZ[0] + .26, -.1, y]), b: xy([waZ[0] + .26, .1, y]), w: Math.max(1, K * .014), name: "sn1", clip: bI }); }
    Dt.push({ k: "line", a: xy([chZ[0] + .3, 0, chZ[2] + .04]), b: xy([waZ[0] + .26, 0, waZ[2] - .1]), w: Math.max(1, K * .014), name: "sn1", clip: bI }); }
  // the head: one skull; horns ridged and graded; the face (brow's shadow, ember eyes, nostrils, the snarl, fangs and tusks)
  const HS = L.headScale || 1, HK = L.hornScale || 1; // the game's head scale (rendhorn-render.ts REND_LOOK, pass 3): the same bigger face here
  const hz = dep(head) + .05, headI = G.length; G.push({ m: "fur", z: hz, parts: SKULL.map(([hf, hr, hh, ef, er, ez]) => ({ k: "ell", c: xy([head[0] + hf * HS, hr * HS, head[2] + hh * HS]), r: [wdt(er * HS, ef * HS) * K, ez * HS * K] })) });
  const H = L.horn; for (const sd of [-1, 1]) { const parts = []; for (let k = 0; k + 1 < H.length; k++) parts.push(cone([head[0] + H[k][0] * HK, sd * H[k][1] * HK, head[2] + H[k][2] * HK], [head[0] + H[k + 1][0] * HK, sd * H[k + 1][1] * HK, head[2] + H[k + 1][2] * HK], H[k][3] * HK, H[k + 1][3] * HK, { t0: k / (H.length - 1), t1: (k + 1) / (H.length - 1) }));
    G.push({ m: "horn", z: hz + (sd * s < 0 ? -.08 : .02) * 1 + (sd === near ? .01 : -.06), parts }); }
  const hp = (hf, hr, hh) => xy([head[0] + hf * HS, hr * HS, head[2] + hh * HS]);
  if (front > -.1) { Dt.push({ k: "line", a: hp(.15, -.12, .045), b: hp(.15, .12, .045), w: Math.max(1, K * .04 * HS), name: "ink", clip: headI }, // the brow's shadow over the eyes
      { k: "line", a: hp(.14, -.11, .085), b: hp(.14, .02, .09), w: Math.max(1, K * .016 * HS), name: "fu4", clip: headI }, { k: "line", a: hp(.17, 0, .04), b: hp(.27, 0, -.03), w: Math.max(1, K * .03 * HS), name: "sn2", clip: headI }, { k: "line", a: hp(.17, -.01, .04), b: hp(.26, -.012, -.02), w: Math.max(1, K * .012 * HS), name: "sn4", clip: headI }); // the brow's lit ridge; the muzzle's bare bridge, lit down its edge
    for (const sd of [-1, 1]) { if (sd * .5 * s + .85 * c < .1) continue; const e = hp(.18, sd * .082, .03), r = Math.max(.9, K * .02 * HS * (1 + flare * .3));
      Dt.push({ k: "dot", c: e, r: r * 2.2, sq: .55, name: "lv1", a2: .5 }, { k: "dot", c: e, r: r * 1.3, sq: .5, name: "ey1" }, { k: "dot", c: [e[0] - sd * .2, e[1]], r: Math.max(.5, r * .5), sq: .6, name: "lv4" }); }
    Dt.push({ k: "line", a: hp(.22, -.075, -.085), b: hp(.27, 0, -.095), w: Math.max(1, K * .018), name: "ink", clip: headI }, { k: "line", a: hp(.27, 0, -.095), b: hp(.22, .075, -.085), w: Math.max(1, K * .018), name: "ink", clip: headI });
    for (const sd of [-1, 1]) Dt.push({ k: "dot", c: hp(.29, sd * .03, -.03), r: Math.max(.6, K * .01), name: "ink", clip: headI });
    const teeth = []; for (const sd of [-1, 1]) { if (sd * .7 * s + .7 * c < -.1) continue; teeth.push(cone([head[0] + .22 * HS, sd * .055 * HS, head[2] - .085 * HS], [head[0] + .23 * HS, sd * .05 * HS, head[2] - .14 * HS], .012, .002), cone([head[0] + .17 * HS, sd * .09 * HS, head[2] - .11 * HS], [head[0] + .2 * HS, sd * .105 * HS, head[2] - .035 * HS], .013, .002)); }
    if (teeth.length) G.push({ m: "tooth", z: hz + .01, sil: false, parts: teeth }); }
  // the arms: the deltoid's cap, the upper arm, the heavy bare forearm, the fist; the right one on the sword
  let blade = null;
  for (const sd of [-1, 1]) { const sh = [L.shoulder.f + crouch * .3, sd * L.shoulder.r, L.shoulder.z - crouch], A = L.arm, tgt = sd > 0 ? Q.hand : Q.free;
    const [el, wr] = reach(sh, tgt, A.upper, A.fore, [-.5, sd * .8, -.25]), fist = lerp3(el, wr, 1 + A.fist * .9 / A.fore), z = (dep(sh) + dep(el) + dep(wr)) / 3 + .03;
    const bic = lerp3(sh, el, .5), fsw = lerp3(el, wr, .28), ex = xy(el), sx_ = xy(sh), wx_ = xy(wr), au = Math.atan2(ex[1] - sx_[1], ex[0] - sx_[0]), fu = Math.atan2(wx_[1] - ex[1], wx_[0] - ex[0]), ul = Math.hypot(ex[0] - sx_[0], ex[1] - sx_[1]), fl_ = Math.hypot(wx_[0] - ex[0], wx_[1] - ex[1]);
    G.push({ m: "skin", z, parts: [{ k: "ell", c: xy([sh[0], sd * (L.shoulder.r + .01), sh[2] + .03]), r: [wdt(.16, .15) * K, .15 * K], m: "fur" }, cone(sh, el, A.w[0] * .96, A.w[1] * .92, { belly: [1.12, .42] }), cone(el, wr, A.w[1] * .92, A.w[2] * .88, { belly: [1.3, .28] }),
      { k: "ell", c: xy(bic), r: [ul * .33, A.w[0] * K * 1.1], rot: au }, { k: "ell", c: xy(fsw), r: [fl_ * .3, A.w[1] * K * 1.42], rot: fu }, // the biceps' mass and the forearm's swell: muscle on the silhouette, not a tube
      ...fistParts(xy(fist), fu, A.fist * K)] });
    if (K > 40) { const gi = G.length - 1, nx = -Math.sin(au), ny = Math.cos(au), fnx = -Math.sin(fu), fny = Math.cos(fu), lw = Math.max(1, K * .012), sgn = nx * FIG.key[0] + ny * FIG.key[1] > 0 ? 1 : -1, bc = xy(bic), fc = xy(fsw), fx = xy(fist), r = A.w[0] * K;
      Dt.push({ k: "line", a: [bc[0] - Math.cos(au) * ul * .26 - nx * r * .35 * sgn, bc[1] - Math.sin(au) * ul * .26 - ny * r * .35 * sgn], b: [bc[0] + Math.cos(au) * ul * .3 - nx * r * .3 * sgn, bc[1] + Math.sin(au) * ul * .3 - ny * r * .3 * sgn], w: lw, name: "sn1", clip: gi, taper: true }, // biceps from triceps
        { k: "line", a: [bc[0] - Math.cos(au) * ul * .18 + nx * r * .45 * sgn, bc[1] - Math.sin(au) * ul * .18 + ny * r * .45 * sgn], b: [bc[0] + Math.cos(au) * ul * .16 + nx * r * .5 * sgn, bc[1] + Math.sin(au) * ul * .16 + ny * r * .5 * sgn], w: lw * 1.6, name: "sn4", clip: gi, taper: true }, // the biceps' lit crown
        { k: "dot", c: [ex[0] + nx * r * .3 * sgn, ex[1] + ny * r * .3 * sgn], r: lw * 1.6, sq: .5, name: "sn1", clip: gi }, // the elbow's crease
        { k: "line", a: [fc[0] - Math.cos(fu) * fl_ * .18 + fnx * r * .5 * sgn, fc[1] - Math.sin(fu) * fl_ * .18 + fny * r * .5 * sgn], b: [fc[0] + Math.cos(fu) * fl_ * .45 + fnx * r * .2 * sgn, fc[1] + Math.sin(fu) * fl_ * .45 + fny * r * .2 * sgn], w: lw * 1.4, name: "sn4", clip: gi, taper: true }, // the forearm's lit ridge
        { k: "line", a: [fc[0] - fnx * r * .2 * sgn, fc[1] - fny * r * .2 * sgn], b: [fc[0] + Math.cos(fu) * fl_ * .5 - fnx * r * .3 * sgn, fc[1] + Math.sin(fu) * fl_ * .5 - fny * r * .3 * sgn], w: lw, name: "sn1", clip: gi, taper: true }); // and the groove between its muscles
      for (let q = 0; q < 4; q++) { const a = fu + (q - 1.5) * .42; Dt.push({ k: "dot", c: [fx[0] + Math.cos(a) * A.fist * K * .8, fx[1] + Math.sin(a) * A.fist * K * .8], r: Math.max(.8, A.fist * K * .2), name: "sn4", clip: gi }); } } // the knuckles
    if (sd > 0) { const d = Q.dir, dl = len(d), u = d.map((v) => v / dl), tip = [fist[0] + u[0] * REND_VIEW.sword, fist[1] + u[1] * REND_VIEW.sword, Math.max(-.02, fist[2] + u[2] * REND_VIEW.sword)]; blade = { fist, tip, z: (dep(fist) + dep(tip)) / 2 + .02 }; } }
  // the greatsword: a black slab, a clipped point, the guard and the wrapped grip; its edge on the sun's side catching the light
  if (blade) { const a = xy(blade.fist), b = xy(blade.tip), dx = b[0] - a[0], dy = b[1] - a[1], Ls = Math.hypot(dx, dy) || 1, ux = dx / Ls, uy = dy / Ls, w = REND_VIEW.blade * K * .5, nx = -uy, ny = ux;
    const es = (nx * FIG.sun[0] + ny * FIG.sun[1]) > 0 ? 1 : -1, g0 = K * .14, at = (k, side) => [a[0] + ux * (g0 + (Ls - g0) * k) + nx * w * side * es, a[1] + uy * (g0 + (Ls - g0) * k) + ny * w * side * es];
    const slab = [at(0, -.85), at(.07, -.85), at(.09, -1), at(.95, -1), at(1, -.5), at(.83, 1), at(.09, 1), at(.07, .85), at(0, .85)];
    G.push({ m: "iron", z: blade.z, parts: [{ k: "poly", pts: slab }, { k: "cone", a: [a[0] + ux * K * .1 + nx * w * 1.6, a[1] + uy * K * .1 + ny * w * 1.6], b: [a[0] + ux * K * .1 - nx * w * 1.6, a[1] + uy * K * .1 - ny * w * 1.6], r: [K * .04, K * .04] }, { k: "cone", a: [a[0] - ux * K * .3, a[1] - uy * K * .3], b: [a[0] + ux * K * .08, a[1] + uy * K * .08], r: [K * .04, K * .04], m: "grip" }] });
    const bi = G.length - 1, ea = at(.09, .82), eb = at(.83, .82), ec = at(.98, -.45);
    Dt.push({ k: "line", a: at(.1, -.15), b: at(.66, -.18), w: Math.max(1, w * .18), name: "ink", clip: bi }, // the fuller
      { k: "line", a: ea, b: eb, w: Math.max(1, w * .3), name: "ir3", clip: bi }, { k: "line", a: ea, b: eb, w: Math.max(1, w * .14), name: "ir4", clip: bi }, { k: "line", a: at(.86, .7), b: ec, w: Math.max(1, w * .14), name: "ir4", clip: bi }, // the bevel and its hard light
      { k: "line", a: at(.3, .86), b: at(.55, .86), w: Math.max(1, w * .1), name: "tx", clip: bi }); // where the sun catches it
    if (K < 70) Dt.push({ k: "line", a: at(.1, .9), b: at(.83, .9), w: Math.max(1.1, w * .16), name: K < 40 ? "tx" : "ir4", clip: bi }, { k: "line", a: at(.86, .75), b: ec, w: Math.max(1.1, w * .16), name: "tx", clip: bi }); // pass 4 (Tim: "the blade's lit edge readable in wide shots"): the whole edge lit, at least a pixel
    // the fist round the grip, over the blade
    G.push({ m: "skin", z: pose === "raise" ? Math.max(blade.z + .01, hz + .03) : blade.z + .01, parts: fistParts(a, Math.atan2(uy, ux) - Math.PI / 2, L.arm.fist * K) }); } // raised, the fist on the grip is held clear in front of the head (the blade rising behind it)
  return { groups: G, details: Dt, tip: blade ? xy(blade.tip) : null };
}
// A clawed hand out of the rent, open and reaching at you, wreathed in the blood-fire: the palm, four fingers in two joints each ending
// in a hooked claw of horn, the thumb, tongues of flame behind and over it. Its wrist at (60, 146) in a 120 x 152 painting.
function handFig() {
  const G = [], Dt = [], o = [60, 96]; // (pass 4: a taller painting, so the wreath's tongues rise clear over the fingers)
  // pass 4 (Tim: "a flowing wreath of blood-flame"): tongues that sway as they rise (an S down each), wound round the forearm and the palm in
  // a wreath, the tallest behind, smaller ones licking over the wrist in front; each shaded by the flame ramp from its heart outward
  const tongue = (x, y, h, wd, lean, z) => { const pts = []; const n = 7; for (let k = 0; k <= n; k++) { const t = k / n, sw = Math.sin(t * Math.PI * 1.6 + lean) * wd * .55 * t, w = wd * (1 - t) ** .8; pts.push([x - w + sw + lean * h * .25 * t * t, y - h * t]); }
    for (let k = n; k >= 0; k--) { const t = k / n, sw = Math.sin(t * Math.PI * 1.6 + lean) * wd * .55 * t, w = wd * (1 - t) ** .8 * .9; pts.push([x + w + sw + lean * h * .25 * t * t, y - h * t]); } pts.push([x, y + wd * .5]);
    return { m: "flame", z, sil: false, parts: [{ k: "poly", pts }] }; };
  for (let k = 0; k < 9; k++) { const a = Math.PI * (1.08 + k * .105), r = 36, x = o[0] + Math.cos(a) * r * .95, y = o[1] + 30 + Math.sin(a) * r * .5, h = 34 + ((k * 5) % 4) * 7 + (k > 2 && k < 6 ? 12 : 0); G.push(tongue(x, y, h, 7.5 + (k % 3) * 2, (k - 4) * .22, -1)); } // the wreath behind it
  G.push({ m: "skin", z: 0, parts: [{ k: "cone", a: [o[0] + 4, o[1] + 50], b: [o[0], o[1] + 14], r: [14, 17], belly: [1.12, .45] }, { k: "ell", c: [o[0], o[1] + 6], r: [21, 17] }] }); // the wrist and the palm
  Dt.push({ k: "line", a: [o[0] - 6, o[1] + 46], b: [o[0] - 4, o[1] + 20], w: 2, name: "sn4", clip: 9, taper: true }, { k: "line", a: [o[0] + 10, o[1] + 44], b: [o[0] + 8, o[1] + 22], w: 1.4, name: "sn1", clip: 9, taper: true }); // the forearm's tendons
  const fingers = [[-20, -14, -30, -32], [-7, -20, -10, -44], [7, -20, 9, -44], [19, -13, 28, -32]];
  const claw = (t, ux, uy, side, size) => { // a hooked claw of horn: out along the finger, curling over toward the palm, its point turned down
    const parts = [], n = 4; let px = t[0], py = t[1]; for (let k = 0; k < n; k++) { const a = Math.atan2(uy, ux) + side * (k + 1) * .42, L = size * (1 - k * .16), qx = px + Math.cos(a) * L, qy = py + Math.sin(a) * L; parts.push({ k: "cone", a: [px, py], b: [qx, qy], r: [3.6 * (1 - k / n) + .3, 3.6 * (1 - (k + 1) / n) + .25], t0: .35 + k * .16, t1: .35 + (k + 1) * .16 }); px = qx; py = qy; }
    return { m: "horn", z: .2, sil: true, parts }; };
  for (const [bx, by, tx, ty] of fingers) { const a = [o[0] + bx * .8, o[1] + 2 + by * .4], m = [o[0] + (bx + tx) / 2, o[1] + (by + ty) / 2 - 2], t = [o[0] + tx, o[1] + ty], ux = t[0] - m[0], uy = t[1] - m[1], ul = Math.hypot(ux, uy) || 1;
    G.push({ m: "skin", z: .1, parts: [{ k: "cone", a, b: m, r: [5.4, 4.6] }, { k: "cone", a: m, b: t, r: [4.6, 3.6] }, { k: "ell", c: m, r: [5.2, 4.8] }] }, claw(t, ux / ul, uy / ul, bx < 0 ? -1 : 1, 5.6)); } // the fingers, a knuckle each
  G.push({ m: "skin", z: .15, parts: [{ k: "cone", a: [o[0] + 18, o[1] + 16], b: [o[0] + 32, o[1] + 2], r: [6, 4.6] }] }, claw([o[0] + 32, o[1] + 2], .6, -.8, 1, 4.6)); // the thumb and its claw
  for (let k = 0; k < 6; k++) { const x = o[0] - 30 + k * 12.5, y = o[1] + 32 + (k % 2) * 8; G.push(tongue(x, y, 16 + ((k * 3) % 4) * 6, 4.5 + (k % 2) * 1.5, (k - 2.5) * .3, .5)); } // the fire licking up over the wrist in front
  return { groups: G, details: Dt };
}
function* paintFrames(make, poses) { const fr = {}; for (const [name, list] of Object.entries(poses)) { fr[name] = []; for (const p of list) { fr[name].push(make(p)); yield; } } return fr; }
const brute = (o, w, h, seed = 9341) => { const F = bruteFig(o); return paintFigure({ w, h, groups: F.groups, details: F.details, K: o.K, seed }); };

// ------------------------------------------------------------------ the plain: faceted crust, molten fissures, foreshortened
// paintLava: the ground seen from a little above, `yh` its horizon; a jittered cell lattice laid on the ground plane (each cell a crust
// plate tilted its own way, lit by its tilt, darker and cooler toward the horizon's haze), the fissures between the plates molten (white
// gold at their hearts, orange, deep red at their lips) and widening into rivers where the noise says, the plates' edges lipped by the
// glow; a few cells sunk into pools. `cell` the plates' size: pixels across at the bottom row.
const LAVA = f({ crust: f(["ink", "as0", "as1", "as2", "as3", "as4"]), melt: f(["lv0", "lv1", "lv2", "lv3", "lv4", "tx"]), crack: .03, river: .12, lip: 2.2, pool: .025, haze: 46, seed: 9330,
  calmPx: 4, calmTop: 2, lipNear: .06, minRiver: 0 }); // pass 4: a fissure under calmPx pixels' worth (of `fp`) undithered and no hotter than melt[calmTop]; the crust's dither only where a pixel is under lipNear of a plate
const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + .5) / 16);
function paintLava(out, W, H, yh, y0, o = {}) {
  const cell = o.cell || 24, fy = o.fy || 2200, cx = o.cx ?? W / 2, Hc = (H - yh) / cell, S = o.seed || LAVA.seed, C = LAVA.crust, Mt = LAVA.melt, lx = -.5, ly = -.6; let n = 0;
  for (let y = Math.max(y0, Math.ceil(yh + 1)); y < H; y++) { const d = y + .5 - yh, gz = fy / d, haze = Math.max(0, 1 - d / LAVA.haze);
    for (let x = 0; x < W; x++) { const gx = (x + .5 - cx) * Hc / d; let b1 = 9, b2 = 9, ci = 0, cj = 0; const gi = Math.floor(gx), gj = Math.floor(gz);
      for (let j = gj - 1; j <= gj + 1; j++) for (let i = gi - 1; i <= gi + 1; i++) { const px = i + vnoise(i, j, S) * .9, pz = j + vnoise(i + 71, j, S) * .9, dd = (px - gx) ** 2 + (pz - gz) ** 2;
        if (dd < b1) { b2 = b1; b1 = dd; ci = i; cj = j; } else if (dd < b2) b2 = dd; }
      n += 9; const e = (Math.sqrt(b2) - Math.sqrt(b1)) * .5, wid0 = LAVA.crack + LAVA.river * Math.max(0, vnoise(gx * .25, gz * .25, S + 5) - .45) * 2.2, bay = BAY[(y & 3) * 4 + (x & 3)];
      const fp = Math.max(Hc / d, fy / (d * d)) * .5, wid = fp > wid0 ? (wid0 > LAVA.crack * 1.8 && wid0 * .5 > fp * LAVA.minRiver ? wid0 * .5 : 0) : wid0; // (pass 4: a river under minRiver pixels' worth is left out too: it only glittered) // far off, only the rivers show (a fissure thinner than a pixel would sparkle)
      const pool = fp < .3 && vnoise(ci + 7, cj + 3, S + 9) < LAVA.pool && b1 < .16; // (no pools too far off to be more than a speck)
      let name;
      // molten (dimmed into the haze far off), or a crust plate
      if (e < wid || pool) { const k = pool ? 1 - Math.sqrt(b1) / .4 : 1 - e / wid, v = (k * (.75 + .25 * (1 - haze)) + (vnoise(gx * 2, gz * 2, S + 3) - .5) * .25) * (1 - haze * .75), thin = !pool && wid < fp * LAVA.calmPx; // pass 4 (Tim: "calm the glittery mid-plain")
        name = Mt[Math.max(0, Math.min(thin ? (wid < fp ? LAVA.calmTop - 1 : LAVA.calmTop) : Mt.length - 1, Math.floor(v * (Mt.length - 1) + .5 + (thin ? 0 : (bay - .5) * .8))))]; }
      else { const tx = vnoise(ci + 13, cj, S) - .5, tz = vnoise(ci, cj + 29, S) - .5, lip = Math.max(0, 1 - (e - wid) / (wid * LAVA.lip));
        let v = .42 + (tx * lx + tz * ly) * 1.1 + (vnoise(gx * 3, gz * 3, S + 7) - .5) * .12 + lip * lip * .55; v = v * (1 - haze * .5) + haze * .3;
        const lv = Math.max(0, Math.min(C.length - 1, Math.floor(v * (C.length - 1) + .5 + (bay - .5) * .6))); name = lip > .7 && bay < lip - .55 && fp < LAVA.lipNear ? "lv1" : C[Math.max(0, Math.min(C.length - 1, fp < LAVA.lipNear ? lv : Math.floor(v * (C.length - 1) + .5)))]; }
      out[y * W + x] = name; } }
  postWork(n);
}
const W = REND_SCENE.w, H = REND_SCENE.h, YH = REND_SCENE.horizon;
// The sky, the sun's glow on the horizon behind where it stands (`sx`), the far ridge, smoke along it.
function skyLayers(calm, sx, yh = YH) {
  return [
    { id: "sky", kind: "sky", stops: [[0, "sk0"], [yh - 110, "sk1"], [yh - 62, "sk2"], [yh - 34, "sk3"], [yh - 16, "sk4"], [yh - 5, "sk5"], [yh, "sk6"]] },
    { kind: "glow", x: sx, y: yh, r: 120, squash: 2.4, tint: "lv4", amounts: [.12, .3, .55], into: ["sk2", "sk3", "sk4", "sk5", "sk6"], only: ["sky"], falloff: 1.4 },
    smokeOf(calm, "highSmoke", [0, yh - 120, W, 70], { scale: [60, 10], ramp: ["sk1", "sk2", "sk3"], threshold: .58, profile: [0, .5, 1], speed: [1, 0], seed: 9341, light: [0, 1], lit: .5 }),
  ];
}
const ridgePts = (yh) => [[-8, yh + 4], [-8, yh - 12], [14, yh - 20], [30, yh - 14], [48, yh - 26], [64, yh - 18], [80, yh - 8], [104, yh - 12], [122, yh - 28], [140, yh - 20], [158, yh - 30], [W + 8, yh - 16], [W + 8, yh + 4]];
function* ridge(yh, id) { const sc = { w: W, h: H, layers: [{ id, kind: "mass", points: ridgePts(yh), ramp: ["rg0", "rg1", "rg2", "rg2"], light: [-.4, -1], jag: 1.5, seed: 9312 }] };
  const p = yield* paintMasses(sc, { [id]: { ramp: ["rg0", "rg1", "rg2", "rg2"], cell: 7, stretch: [1.6, .7], key: [-.4, -.8, .4], value: .2, gain: .45, lip: "sk5", lipMin: .5 } }); return p.layers[0]; }
function* rocks(id, shapes) { const sc = { w: W, h: H, layers: [{ id, kind: "mass", shapes, ramp: ["ink", "as0", "as1", "as2", "as3"], light: [.3, -1], jag: 2, seed: 9318 }] };
  const p = yield* paintMasses(sc, { [id]: { ramp: ["ink", "as0", "as1", "as2", "as3"], cell: 9, stretch: [1.4, .8], key: [.3, -.8, .5], value: .08, gain: .6, lip: "lv2", lipMin: .55 } }); return p.layers[0]; }
const ashFall = (calm, area, count, seed) => ({ kind: "particles", area, count: calm ? 0 : count, drift: [5, -26], wobble: 6, bob: 2, ramp: ["sk3", "as4", "lv2", "lv3"], cycles: 1, spread: 2, seed });
const nearSmoke = (calm, id, y, h, seed) => smokeOf(calm, id, [0, y, W, h], { scale: [46, 12], ramp: ["as1", "as2", "as3", "as4"], threshold: .6, profile: [0, .5, 1], speed: [-1, 0], seed, light: [0, 1], lit: .6 });
const lavaGlow = (y, into) => ({ kind: "glow", x: W / 2, y, r: 130, squash: 1.5, tint: "lv2", amounts: [.06, .14], into, only: ["plain"], falloff: 1.3 });
const scene = (id, layers) => ({ id, w: W, h: H, period: 12, still: .3, seed: 9311, palette: REND_SCENE_PALETTE, layers });
const keysOf = (rows) => rows.map(([t, x, y, more]) => ({ t, ...(x == null ? {} : { x, y }), ...(more || {}) }));

// ------------------------------------------------------------------ the rent and the furrow
function rentShapes() {
  return [
    { shape: "poly", points: [[0, -50], [6, -34], [4, -26], [11, -12], [7, 2], [10, 14], [4, 26], [3, 38], [0, 48], [-3, 36], [-6, 24], [-4, 12], [-10, 0], [-7, -12], [-9, -24], [-4, -34]], fill: "bl0", stroke: "rt1" },
    { shape: "poly", points: [[0, -40], [3, -28], [6, -12], [4, 2], [6, 14], [2, 28], [0, 38], [-2, 26], [-4, 12], [-6, 0], [-4, -14], [-5, -26]], fill: "ink", stroke: "rt2" },
    { shape: "poly", open: true, points: [[0, -50], [1, -36], [-1, -22], [2, -8], [-1, 6], [2, 20], [0, 34], [0, 48]], stroke: "tx" },
  ];
}
// The furrow: the ground split behind the blade's point, run back to the horizon (it has dragged it all the way), molten; each piece
// near the camera shown as the point reaches it (`at`: the story time the point passes the piece's near end).
const FURROW = f({ from: f([2, 126]), to: f([30, 272]), n: 10, t0: .1, t1: 1.8 });
function furrowShapes(calm) { const F = FURROW, out = [];
  for (let i = 0; i < F.n; i++) { const k0 = i / F.n, k1 = (i + 1) / F.n, e0 = k0 * k0, e1 = k1 * k1, xa = F.from[0] + (F.to[0] - F.from[0]) * e0, ya = F.from[1] + (F.to[1] - F.from[1]) * e0, xb = F.from[0] + (F.to[0] - F.from[0]) * e1, yb = F.from[1] + (F.to[1] - F.from[1]) * e1;
    const at = F.t0 + (F.t1 - F.t0) * Math.max(0, (k1 - .55) / .45), ks = calm || k1 <= .55 ? undefined : showAt(at), wide = k1 > .5;
    out.push({ shape: "poly", open: true, points: [[xa + 1, ya], [xb + 1, yb]], stroke: "lv0", keys: ks }, { shape: "poly", open: true, points: [[xa, ya], [xb, yb]], stroke: k1 > .8 ? "lv4" : "lv3", keys: ks });
    if (wide) out.push({ shape: "poly", open: true, points: [[xa - 1, ya], [xb - 1, yb]], stroke: "lv2", keys: ks }, { shape: "poly", open: true, points: [[xa + 2, ya], [xb + 2, yb]], stroke: "lv1", keys: ks }); }
  return out; }
const plane = (id, area, shapes, extra = {}) => ({ id, kind: "vector", area, view: { x: 0, y: 0, scale: 1, squash: 1, up: 0 }, shapes, ...extra });

// ------------------------------------------------------------------ the sequence
export function* rendhornSequenceGen(calm) {
  const C = REND_SCENE, T = C.shots, s = (ms) => ms / 1000;
  // the shared backdrop: the plain (painted once), the ridge, the near rocks framing the bottom corners
  const plainGrid = blank(W, H); paintLava(plainGrid, W, H, YH, YH, { cell: 26 }); yield;
  const plainL = gridSprite("plain", plainGrid, W, H); const ridgeL = yield* ridge(YH, "ridge");
  const rockL = yield* rocks("rocks", [[[-8, 300], [10, 284], [26, 288], [40, 306], [46, H + 8], [-8, H + 8]], [[W + 8, 292], [W - 14, 280], [W - 34, 290], [W - 44, 308], [W - 50, H + 8], [W + 8, H + 8]]]);
  const back = (sx) => [...skyLayers(calm, sx), ridgeL, smokeOf(calm, "ridgeSmoke", [0, YH - 40, W, 46], { scale: [40, 9], ramp: ["sk1", "sk2", "sk3"], threshold: .55, profile: [0, .55, 1], speed: [1, 0], seed: 9313, light: [0, 1], lit: .4 }), plainL, lavaGlow(250, ["as1", "as2", "as3", "ink"])];
  const actor = (fr, anchor, fps = 2) => bodyActor((q) => q, fr, anchor, { idleFps: fps });

  // 1. the plain: far out on it, small against the sun, wings furled, the blade planted at its side
  const small = yield* paintFrames((p) => brute(p, 120, 100, 9342), { stand: [{ pose: "rest", wings: 0, yaw: .35, K: 32, o: [44, 94] }] });
  const plain = scene("rhPlain", [...back(74), { id: "beast", kind: "image", sprite: actor(small, [44, 94]), keys: calm ? [{ t: 0, x: 76, y: 212 }] : keysOf([[0, 76, 212, { scale: .94 }], [s(T.plain), 76, 213, { scale: 1 }]]), area: [0, 80, W, 170] },
    rockL, nearSmoke(calm, "plainSmoke", 262, 58, 9315), ashFall(calm, [0, 100, W, 210], 30, 9316)]);

  // 2. the wings: closer and from low, they unfurl, the sun through the membranes
  const wingP = (k) => ({ pose: "rest", wings: k, yaw: .22, K: 46, o: [116, 152] });
  const wf = yield* paintFrames((p) => brute(p, 232, 196, 9343), calm ? { w2: [wingP(1)] } : { w0: [wingP(0)], w1: [wingP(.5)], w2: [wingP(1)] });
  const wingsS = scene("rhWings", [...back(90), { id: "beast", kind: "image", sprite: actor(wf, [116, 152]), keys: calm ? [{ t: 0, x: 90, y: 300, pose: "w2" }] : keysOf([[0, 90, 302, { pose: "w0", scale: .97 }], [.55, null, null, { pose: "w1" }], [1.0, null, null, { pose: "w2" }], [s(T.wings), 90, 300, { scale: 1 }]]), area: [0, 60, W, 260] },
    rockL, nearSmoke(calm, "wingSmoke", 270, 50, 9317), ashFall(calm, [0, 60, W, 250], 34, 9319)]);

  // 3. the drag: low on the plain, it comes on toward you, the greatsword dragged at its side, its point cutting a furrow that runs molten
  // back to the horizon behind it
  const lowGrid = blank(W, H); paintLava(lowGrid, W, H, 118, 118, { cell: 44, fy: 3000, seed: 9331 }); yield;
  const lowPlain = gridSprite("plain", lowGrid, W, H), lowRidge = yield* ridge(118, "ridge");
  const dragP = (st) => ({ pose: "trail", wings: .1, yaw: -.3, K: 64, o: [150, 166], step: st }), probe = bruteFig(dragP(0)), tipA = probe.tip.map(Math.round);
  const dfr = yield* paintFrames((p) => brute(p, 240, 190, 9344), calm ? { walk: [dragP(0)] } : { walk: [dragP(.22), dragP(-.22)] });
  const F = FURROW, dragKeys = calm ? [{ t: 0, x: F.to[0], y: F.to[1] }] : keysOf([[0, F.from[0] + (F.to[0] - F.from[0]) * .3, F.from[1] + (F.to[1] - F.from[1]) * .3, { scale: .62 }], [F.t1, F.to[0], F.to[1], { scale: 1 }], [s(T.drag), F.to[0] + 1, F.to[1] + 2, { scale: 1.02 }]]);
  const drag = scene("rhDrag", [...skyLayers(calm, 110, 118), lowRidge, lowPlain, lavaGlow(240, ["as1", "as2", "as3", "ink"]),
    plane("furrow", [0, 118, W, 170], furrowShapes(calm)),
    { kind: "glow", x: 126, y: 230, r: 80, squash: .7, tint: "lv2", amounts: [.12, .24], into: ["as0", "as1", "as2", "as3", "ink"], only: ["plain"], falloff: 1.2 },
    { id: "beast", kind: "image", sprite: actor(dfr, tipA, 3), keys: dragKeys, area: [0, 40, W, 280] },
    nearSmoke(calm, "dragSmoke", 276, 44, 9325), ashFall(calm, [0, 120, W, 200], 30, 9326)]);

  // 4. the rend: it cuts the air, a rent opens beside it, and out of the rent comes a clawed hand wreathed in the blood-fire, at you
  const rendP = (pose) => ({ pose, wings: .7, yaw: .42, K: 46, o: [96, 200] }); // (a taller painting: the raised blade whole, point and all)
  const rf = yield* paintFrames((p) => brute(p, 200, 240, 9345), calm ? { cut: [rendP("cut")] } : { raise: [rendP("raise")], cut: [rendP("cut")] });
  const hand = (() => { const Hf = handFig(); return paintFigure({ w: 120, h: 152, groups: Hf.groups, details: Hf.details, K: 40, seed: 9346 }); })(); yield;
  const RX = 136, RY = 166, cut = C.cut;
  const rentKeys = calm ? [{ t: 0, x: RX, y: RY, scale: 1, alpha: 1 }] : [{ t: 0, x: RX, y: RY, scale: .05, alpha: 0 }, { t: cut - .01, alpha: 0 }, { t: cut, alpha: 1, scale: .1 }, { t: cut + .25, scale: 1 }, { t: 2.3, scale: 1.04 }];
  const handKeys = calm ? [{ t: 0, x: 118, y: 286, scale: 1 }] : keysOf([[0, RX, RY + 30, { scale: .3, alpha: 0 }], [cut + .3, RX, RY + 30, { alpha: 0 }], [cut + .36, RX, RY + 32, { scale: .34, alpha: 1 }], [s(T.rend), 118, 286, { scale: 1 }]]);
  const rend = scene("rhRend", [...back(60), { id: "beast", kind: "image", sprite: actor(rf, [96, 200]), keys: calm ? [{ t: 0, x: 62, y: 290, pose: "cut" }] : keysOf([[0, 62, 290, { pose: "raise" }], [cut - .12, null, null, { pose: "cut" }], [s(T.rend), 60, 291]]), area: [0, 40, W, 280] },
    plane("rent", [0, 60, W, 220], rentShapes(), { view: { x: RX, y: RY, scale: 1, squash: 1, up: 0 }, keys: rentKeys }),
    { kind: "glow", x: RX, y: RY, r: 70, squash: .8, tint: "rt1", amounts: [.12, .24], into: ["sk2", "sk3", "sk4", "fu2", "fu3", "rg1", "rg2", "sn2", "sn3", "ir2"], only: ["beast", "sky", "ridge"], falloff: 1.1, ...(calm ? {} : { rise: [cut, cut + .3] }) },
    { id: "hand", kind: "image", sprite: actor({ h: [hand] }, [60, 146], 2), keys: handKeys, area: [0, 60, W, 260] },
    { kind: "particles", area: [60, 150, 120, 150], count: calm ? 0 : 26, drift: [2, -34], wobble: 7, bob: 3, ramp: ["bl0", "rt1", "bl2", "lv3"], cycles: 1, spread: 2, seed: 9338, ...(calm ? {} : { rise: [cut + .4, cut + .9] }) }, // pass 4: the wreath's sparks, rising off the hand
    { kind: "glow", x: 120, y: 250, r: 64, squash: 1, tint: "bl2", amounts: [.12, .24], into: ["as1", "as2", "as3", "rk1", "rk2"].filter((n) => n in REND_SCENE_PALETTE), only: ["plain", "rocks"], falloff: 1.2, ...(calm ? {} : { rise: [cut + .4, s(T.rend)] }) },
    rockL, nearSmoke(calm, "rendSmoke", 276, 44, 9329), ashFall(calm, [0, 60, W, 250], 30, 9332)]);

  // 5. the hero: a three-quarter view from low, the dusk behind it: the face (ember eyes, fangs), the horns lit and ridged, the wings
  // half spread and lit through, the greatsword planted with the sun on its edge, the lava lighting it from below; its name
  const heroP = (flare) => ({ pose: "plant", wings: .45, yaw: .55, K: 92, o: [118, 224], flare }); // (pass 4: K 98 -> 92, room above the bigger head for its horns)
  const hf = yield* paintFrames((p) => brute(p, 240, 200, 9347), calm ? { h: [heroP(0)] } : { h: [heroP(0), heroP(1)] });
  const heroGrid = blank(W, H); paintLava(heroGrid, W, H, 238, 238, { cell: 30, seed: 9337 }); yield;
  const heroRidge = yield* ridge(238, "ridge"), heroRise = yield* rocks("rise", [[[-8, 282], [22, 270], [48, 276], [76, 266], [104, 272], [132, 262], [158, 270], [W + 8, 264], [W + 8, H + 8], [-8, H + 8]]]);
  const hero = scene("rhHero", [...skyLayers(calm, 96, 238), { kind: "glow", x: 100, y: 200, r: 110, squash: 1.2, tint: "sk6", amounts: [.12, .26, .4], into: ["sk0", "sk1", "sk2", "sk3", "sk4"], only: ["sky"], falloff: 1.5 }, heroRidge, gridSprite("plain", heroGrid, W, H), lavaGlow(300, ["as1", "as2", "as3", "ink"]),
    { id: "beast", kind: "image", sprite: actor(hf, [118, 224], .8), keys: calm ? [{ t: 0, x: 86, y: 300 }] : keysOf([[0, 86, 302], [s(T.hero), 86, 300]]), area: [0, 0, W, H] },
    heroRise, nearSmoke(calm, "heroSmoke", 262, 58, 9335), ashFall(calm, [0, 0, W, H], 36, 9336)]);

  return seqOf("rendhorn", C.title, { plain, wings: wingsS, drag, rend, hero }, [
    { scene: "plain", duration: T.plain, transition: { kind: "fade", duration: 800 }, camera: "still", key: 1600 },
    { scene: "wings", duration: T.wings, camera: "still", key: calm ? 900 : 1500 },
    { scene: "drag", duration: T.drag, camera: "still", key: calm ? 900 : 1700 },
    { scene: "rend", duration: T.rend, camera: "still", key: calm ? 1200 : 2100 },
    { scene: "hero", duration: T.hero, camera: "still", key: 2000, captions: [nameCaption(C.title, [1000, T.hero], 304)] },
  ]);
}

export const CAPTURE_RENDHORN = f({ rendhorn: rendhornSequenceGen });
