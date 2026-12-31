// The Rendhorn's capture scene (2026-12-31; docs/art-bible.md). It cannot be penned (it is no mount), so its scene plays on its fifth
// felling (capture-scenes.ts, a `fell` row). The brute is the game's own figure (rendhorn-render.ts REND_LOOK: its build, its horns, its
// wings, its goat legs, the slab of its greatsword), painted as one sculpted body (capture-scene-paint.ts sculpt groups).
//
// Pass 2 (Tim, 2026-12-31: "one dark, murky shot ... the figure is lost in red murk, the blade is unreadable, the lava cracks are simple
// lines"): a story in five shots on an ash plain at dusk, every one backlit by the low sun behind it (a gold and ember horizon) with a
// hot rim on its silhouette and the lava under it lighting its chest and forearms from below; the plain a crust of faceted plates split
// by molten fissures that glow (paintLava: the plates lit by their tilt and lipped by the fissure's light, foreshortened to the horizon).
//   plain   a wide shot: the ash plain to a black ridge under the dusk, smoke along the ridge, ash and embers rising; far out on the
//           plain it stands against the sun, wings furled, the greatsword planted at its side.
//   wings   closer, from low: it unfurls its wings, the membranes glowing through with the sun behind them.
//   drag    down at the ground: the greatsword dragged through the ash, its point cutting a furrow that runs molten behind it, sparks.
//   rend    it cuts the air: a rent opens beside it, and out of it comes its own fist, burning, at you.
//   hero    close, from below: head and horns against the sky, ember eyes, the blade over its shoulder; its name.
// Three depth planes in each: the sky and ridge, the plain and the brute, near smoke and dark rocks. Smoke, ash and embers drift in
// layers; under Reduced Motion and Safe Mode (`calm`) every shot holds one still (wings spread, the furrow cut, the fist out), no shake.
// Bounded: the backdrops painted once and shared, each body painting within PAINT.maxArea and its own build step (a generator that
// yields after each painting); deterministic (constants and the engine's value noise only).
import { paintBody, backlight, bodyActor, paintMasses, blank, gridSprite } from "./capture-scene-paint.ts";
import * as PAINTER from "./capture-scene-paint.ts";
import { smokeOf } from "./capture-scene-art-3.ts";
import { seqOf, nameCaption, showAt } from "./capture-scene-kit.ts";
import { vnoise } from "./pixel-scene.ts";
import { REND_NAME, REND_VIEW } from "./rendhorn.ts";
import { REND_LOOK } from "./rendhorn-render.ts";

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

// ------------------------------------------------------------------ the brute (the game's figure: REND_LOOK, posed and painted)
const MATS = f({
  fur: { ramp: ["ink", "fu0", "fu1", "fu2", "fu3", "fu4"], tex: "fur", texK: .28, rim: "lv3" },
  skin: { ramp: ["ink", "fu1", "sn1", "sn2", "sn3", "sn4"], tex: "skin", texK: .22, rim: "lv3" },
  horn: { ramp: ["as3", "hn1", "hn2", "hn3", "tx"], spec: .06, glint: "tx", rim: "lv4" },
  wing: { ramp: ["ink", "fu1", "wg1", "wg1", "wg2", "wg3"], tex: "soft", trans: .3, vein: "fu1", rim: "lv3" },
  bone: { ramp: ["ink", "fu1", "fu2", "fu3"], rim: "lv3" },
  hoof: { ramp: ["ink", "as1", "as2", "as3"], spec: .05, glint: "as4" },
  iron: { ramp: ["ink", "ink", "ink", "ir1", "ir1", "ir2"], tex: "metal", texK: .25, rim: "lv3" }, // no specular: its flat faces the camera (a glint would whiten the whole slab)
  edge: { ramp: ["ir3", "ir4", "tx"], emit: .55, spec: .2, glint: "tx" },
  grip: { ramp: ["ink", "fu2", "as4"] },
  eye: { ramp: ["lv1", "ey1", "ey1", "lv4"], emit: .7, spec: .3, glint: "lv4" },
  tooth: { ramp: ["hn1", "hn2", "hn3", "tx"], spec: .1, glint: "tx" },
  fire: { ramp: ["bl0", "rt1", "rt1", "bl2", "lv4"], emit: .5 },
});
// The light plan: the sun low behind it (a hot rim on its upper and sun-side edges), the lava's light from below and in front (its key,
// warm, on the chest's underside, the forearms, the blade's flat), a little cool fill from the dusk overhead. No ragged edge.
const LIGHT = backlight([-.45, -1], [.25, .45, .85], { keyK: .62, amb: .05, fill: .06, rimK: 1.25, edgeRim: false, rough: 0, gamma: 1.3 });
// Pose keys (the body's frame, tiles, as rendhorn-render.ts swordPose): the sword hand and the blade's direction; the free fist.
const POSES = f({
  rest: f({ hand: f([.24, .62, .86]), dir: f([.28, .42, -.62]), free: f([.18, -.64, .86]) }),
  drag: f({ hand: f([-.02, .72, .76]), dir: f([-.88, .3, -.36]), free: f([.22, -.66, .9]) }),
  raise: f({ hand: f([.02, .16, 2.2]), dir: f([-.35, .05, .94]), free: f([.3, -.6, 1.0]) }),
  cut: f({ hand: f([.5, -.42, 1.34]), dir: f([.32, -.95, -.04]), free: f([-.2, -.6, 1.1]) }),
  shoulder: f({ hand: f([.3, .36, 1.42]), dir: f([-.5, .26, .83]), free: f([.36, -.5, 1.12]) }),
});
// The skull for the painting (the game's masses, the muzzle set lower so the eyes show under the brow): cranium, brow, muzzle, jaw.
const SKULL = f([f([0, 0, .04, .13, .14, .12]), f([.1, 0, .09, .07, .15, .04]), f([.2, 0, -.06, .11, .085, .07]), f([.12, 0, -.11, .1, .11, .055])]);
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], len = (v) => Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]) || 1e-6;
// Two-bone reach from a toward t (lengths l1, l2), the middle joint bent toward `bend`: [mid, end].
function reach(a, t, l1, l2, bend) {
  let d = sub(t, a), D = len(d); const max = (l1 + l2) * .999; if (D > max) { d = d.map((v) => v * max / D); D = max; }
  const u = d.map((v) => v / D), along = (l1 * l1 + D * D - l2 * l2) / (2 * D), up = Math.sqrt(Math.max(0, l1 * l1 - along * along)), dot = bend[0] * u[0] + bend[1] * u[1] + bend[2] * u[2];
  let p = [bend[0] - u[0] * dot, bend[1] - u[1] * dot, bend[2] - u[2] * dot]; const pl = len(p); p = p.map((v) => v / pl);
  return [[a[0] + u[0] * along + p[0] * up, a[1] + u[1] * along + p[1] * up, a[2] + u[2] * along + p[2] * up], [a[0] + d[0], a[1] + d[1], a[2] + d[2]]];
}
// The brute's parts: `pose` (a POSES key), `wings` 0 furled .. 1 spread, `yaw` (0 facing you, + its front turned to your right), `K`
// pixels a tile, `o` its feet in the painting, `legs` false for a shot that never shows them, `step` a stride (the near hoof forward).
function bruteParts({ pose = "rest", wings = 0, yaw = .3, K = 50, o = [90, 150], legs = true, step = 0, crouch = 0, flare = 0, arms = true }) {
  const L = REND_LOOK, P = [], c = Math.cos(yaw), s = Math.sin(yaw), Q = POSES[pose], bl = K * .07;
  const pj = (q) => [o[0] + (-q[1] * c + q[0] * s) * K, o[1] - q[2] * K, (q[1] * s + q[0] * c) * K];
  const cap = (a, b, r0, r1, m, sg = 1, x = {}) => P.push({ k: "cap", a: pj(a), b: pj(b), r: [r0 * K, r1 * K], m, sg, blend: bl, ...x });
  const capN = (a, b, r0, r1, m) => P.push({ k: "cap", a: pj(a), b: pj(b), r: [r0 * K, r1 * K], m });
  const ell = (q, ef, er, eu, m, sg = 1, x = {}) => P.push({ k: "ell", c: pj(q), r: [Math.sqrt((er * c) ** 2 + (ef * s) ** 2) * K, eu * K, Math.sqrt((er * s) ** 2 + (ef * c) ** 2) * K], m, sg, blend: bl, ...x });
  const top = [L.top.f + crouch * .3, 0, L.top.z - crouch], pel = [L.pelvis.f, 0, L.pelvis.z - crouch], lerp3 = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  // the trunk: lofted through the game's levels, the yoke over the shoulders, the bare chest's plates and the belly on its front
  const ch = lerp3(pel, top, .74), wa = lerp3(pel, top, .36), bb = K * .12;
  ell([ch[0] + .03, 0, ch[2]], .3, .47, .3, "fur", 1, { blend: bb }); // the ribcage under the chest and the lats
  ell([wa[0], 0, wa[2]], .21, .27, .24, "fur", 1, { blend: bb }); // the waist
  ell([pel[0], 0, pel[2] + .04], .22, .29, .16, "fur", 1, { blend: bb }); // the hips
  ell([top[0] + L.yoke[0], 0, top[2] + L.yoke[1]], L.yoke[2], L.yoke[3], L.yoke[4] * 1.3, "fur", 1, { blend: bb }); // the yoke
  for (const sd of [-1, 1]) ell([ch[0] + .22, sd * .19, ch[2] + .05], .09, .2, .12, "skin", 1, { blend: K * .05 }); // the pectoral plates
  ell([wa[0] + .16, 0, (ch[2] + wa[2]) / 2 - .04], .08, .15, .3, "skin", 1, { blend: K * .06 }); // the belly
  // the neck into the head, held forward; the skull's masses (cranium, brow, muzzle, jaw), the eyes, fangs and tusks
  const head = [L.head.f + crouch * .38, 0, L.head.z - crouch * 1.08], neck = [L.neck.f + crouch * .3, 0, L.neck.z - crouch];
  cap(neck, head, L.neckW[0], L.neckW[1], "fur");
  for (const [hf, hr, hz, ef, er, ez] of SKULL) ell([head[0] + hf, hr, head[2] + hz], ef, er, ez, "fur", 2, { blend: K * .03 });
  for (const sd of [-1, 1]) { const e = [head[0] + .175, sd * .085, head[2] + .028]; if (sd * .5 * s + .85 * c > .15) ell(e, .02, L.eyeR * (1.25 + flare * .3), L.eyeR * .5, "eye", 0); // only an eye turned toward you
    capN([head[0] + .2, sd * .055, head[2] - .07], [head[0] + .22, sd * .052, head[2] - .135], .014, .003, "tooth");
    capN([head[0] + .16, sd * .085, head[2] - .1], [head[0] + .19, sd * .1, head[2] - .02], .016, .004, "tooth");
    // the horns: one swept tube each through the game's points (its own sculpt group, so it is smooth from root to tip)
    const H = L.horn; for (let k = 0; k + 1 < H.length; k++) cap([head[0] + H[k][0], sd * H[k][1], head[2] + H[k][2]], [head[0] + H[k + 1][0], sd * H[k + 1][1], head[2] + H[k + 1][2]], H[k][3], H[k + 1][3], "horn", sd < 0 ? 3 : 4, { blend: K * .02 }); }
  // the arms: the deltoid's cap, a furred upper arm over the biceps, the heavy bare forearm, the fist; the right one on the sword
  for (const sd of [-1, 1]) { const sh = [L.shoulder.f + crouch * .3, sd * L.shoulder.r, L.shoulder.z - crouch], A = L.arm, tgt = sd > 0 ? Q.hand : Q.free;
    const [el, wr] = reach(sh, [tgt[0], sd > 0 ? tgt[1] : tgt[1], tgt[2]], A.upper, A.fore, [-.5, sd * .8, -.25]), mid = lerp3(el, wr, .3), fist = lerp3(el, wr, 1 + A.fist * .9 / A.fore);
    ell([sh[0], sd * (L.shoulder.r + .01), sh[2] + .03], .15, .15, .13, "fur", 1, { blend: K * .1 });
    cap(sh, el, A.w[0], A.w[1], "skin"); cap(el, mid, A.w[1], A.w[1] * 1.35, "skin"); cap(mid, wr, A.w[1] * 1.35, A.w[2], "skin"); ell(fist, A.fist, A.fist, A.fist * .92, "skin");
    if (sd > 0) { const d = Q.dir, dl = len(d), u = d.map((v) => v / dl), tip = [fist[0] + u[0] * REND_VIEW.sword, fist[1] + u[1] * REND_VIEW.sword, Math.max(0, fist[2] + u[2] * REND_VIEW.sword)];
      const a = pj(fist), b = pj(tip), ang = Math.atan2(b[1] - a[1], b[0] - a[0]), Ls = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = Math.cos(ang), uy = Math.sin(ang), w = REND_VIEW.blade * K * .5, z = (a[2] + b[2]) / 2 + 2;
      // the greatsword: the grip back through the fist, a bar of a guard, the slab with its bright bevel along the cutting edge
      P.push({ k: "cap", a: [a[0] - ux * K * .28, a[1] - uy * K * .28, a[2]], b: [a[0] + ux * K * .08, a[1] + uy * K * .08, a[2]], r: [K * .04, K * .04], m: "grip" });
      P.push({ k: "box", c: [a[0] + ux * K * .12, a[1] + uy * K * .12, a[2] + 1], s: [K * .035, w * 1.5, K * .05], rot: ang, bev: 1, m: "iron" });
      const bx = a[0] + ux * (K * .14 + Ls / 2), by = a[1] + uy * (K * .14 + Ls / 2);
      P.push({ k: "box", c: [bx, by, z], s: [Ls / 2 - K * .07, w, K * .05], rot: ang, bev: Math.max(1, K * .02), m: "iron" });
      P.push({ k: "box", c: [bx - uy * w * .82, by + ux * w * .82, z + 1], s: [Ls / 2 - K * .09, Math.max(.8, w * .16), K * .04], rot: ang, bev: .5, m: "edge" }); } }
  // the legs: the goat's (a heavy thigh, the knee forward, the reverse-bent hock, the cannon, the cloven hoof)
  if (legs) for (const sd of [-1, 1]) { const Lg = L.leg, hip = [L.hip.f, sd * L.hip.r, L.hip.z - crouch], fw = sd > 0 ? step : -step * .4, toe = [fw + .14, sd * (L.hip.r + .05), 0], fet = [fw + .02, toe[1], .08];
    const [knee, hock] = reach(hip, [fet[0] - .1, fet[1], fet[2] + Lg.cannon * .94], Lg.thigh, Lg.shin, [1, 0, 0]), gas = lerp3(knee, hock, .3);
    cap(hip, knee, Lg.w[0], Lg.w[1], "fur"); cap(knee, gas, Lg.w[1], Lg.w[1] * 1.35, "fur"); cap(gas, hock, Lg.w[1] * 1.35, Lg.w[2], "fur"); cap(hock, fet, Lg.w[2], Lg.w[3], "fur");
    for (const t of [-1, 1]) capN([fet[0], fet[1] + t * .025, .06], [toe[0], toe[1] + t * .035, .02], .04, .028, "hoof"); }
  // the wings: membranes from the back between the finger bones, half-furled .. spread (the game's points), the bones over them
  for (const sd of [-1, 1]) { const W = L.wing, lp = (k) => { const a = W.folded[k], b = W.spread[k]; return [a[0] + (b[0] - a[0]) * wings, sd * (a[1] + (b[1] - a[1]) * wings), a[2] + (b[2] - a[2]) * wings - crouch]; };
    const root = [W.root[0], sd * W.root[1], W.root[2] - crouch], bod = [W.body[0], sd * W.body[1], W.body[2] - crouch], el = lp(0), wr = lp(1), T = [lp(2), lp(3), lp(4), lp(5)];
    const zw = pj([-.3, sd * .3, 1.5])[2] - K * .25, xy = (q) => { const p = pj(q); return [p[0], p[1]]; }, hub = xy(wr);
    P.push({ k: "mem", pts: [xy(root), xy(el), hub, ...T.map(xy), xy(bod)], z: zw, m: "wing", veins: T.map((t) => [hub[0], hub[1], ...xy(t)]), tilt: [-sd * .2, .1], hub, fold: .3 + (1 - wings) * .6, folds: 3 });
    capN(root, el, .05, .036, "bone"); capN(el, wr, .036, .028, "bone"); for (const t of T) capN(wr, t, .022, .007, "bone");
    capN(wr, [wr[0] + .02, wr[1] + sd * .02, wr[2] + .1], .025, .004, "tooth"); }
  return P;
}
function* paintFrames(make, poses) { const fr = {}; for (const [name, list] of Object.entries(poses)) { fr[name] = []; for (const p of list) { fr[name].push(make(p)); yield; } } return fr; }
const brute = (o, w, h, seed = 9321, light = LIGHT, mats = MATS) => paintBody(bruteParts(o), { w, h, mats, light, seed });
// The close shot's materials: the body a step darker (a silhouette with form in it), its lit details unchanged.
const HERO_MATS = f({ ...MATS, fur: { ...MATS.fur, ramp: ["ink", "ink", "ink", "fu0", "fu1", "fu2"], rim: "sk4" }, skin: { ...MATS.skin, ramp: ["ink", "ink", "fu1", "fu1", "sn1", "sn2"], rim: "sk4" }, horn: { ...MATS.horn, ramp: ["as3", "hn1", "hn1", "hn2", "hn3"], spec: .02 }, wing: { ...MATS.wing, ramp: ["ink", "fu1", "fu1", "wg1", "wg2"], trans: .25 } });
// The close shot: against the sun, mostly silhouette: little key, the rim on every edge toward the sky, the eyes and the blade's edge lit.
const HERO_LIGHT = backlight([0, -1], [.2, .4, .9], { keyK: .32, amb: .03, fill: .04, rimK: .7, edgeRim: false, rough: 0, gamma: 1.4 });

// ------------------------------------------------------------------ the plain: faceted crust, molten fissures, foreshortened
// paintLava: the ground seen from a little above, `yh` its horizon; a jittered cell lattice laid on the ground plane (each cell a crust
// plate tilted its own way, lit by its tilt, darker and cooler toward the horizon's haze), the fissures between the plates molten (white
// gold at their hearts, orange, deep red at their lips) and widening into rivers where the noise says, the plates' edges lipped by the
// glow; a few cells sunk into pools. `cell` the plates' size: pixels across at the bottom row.
const LAVA = f({ crust: f(["ink", "as0", "as1", "as2", "as3", "as4"]), melt: f(["lv0", "lv1", "lv2", "lv3", "lv4", "tx"]), crack: .03, river: .12, lip: 2.2, pool: .025, haze: 46, seed: 9330 });
const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + .5) / 16);
function paintLava(out, W, H, yh, y0, o = {}) {
  const cell = o.cell || 24, fy = o.fy || 2200, cx = o.cx ?? W / 2, Hc = (H - yh) / cell, S = o.seed || LAVA.seed, C = LAVA.crust, Mt = LAVA.melt, lx = -.5, ly = -.6; let n = 0;
  for (let y = Math.max(y0, Math.ceil(yh + 1)); y < H; y++) { const d = y + .5 - yh, gz = fy / d, haze = Math.max(0, 1 - d / LAVA.haze);
    for (let x = 0; x < W; x++) { const gx = (x + .5 - cx) * Hc / d; let b1 = 9, b2 = 9, ci = 0, cj = 0; const gi = Math.floor(gx), gj = Math.floor(gz);
      for (let j = gj - 1; j <= gj + 1; j++) for (let i = gi - 1; i <= gi + 1; i++) { const px = i + vnoise(i, j, S) * .9, pz = j + vnoise(i + 71, j, S) * .9, dd = (px - gx) ** 2 + (pz - gz) ** 2;
        if (dd < b1) { b2 = b1; b1 = dd; ci = i; cj = j; } else if (dd < b2) b2 = dd; }
      n += 9; const e = (Math.sqrt(b2) - Math.sqrt(b1)) * .5, wid0 = LAVA.crack + LAVA.river * Math.max(0, vnoise(gx * .25, gz * .25, S + 5) - .45) * 2.2, bay = BAY[(y & 3) * 4 + (x & 3)];
      const fp = Math.max(Hc / d, fy / (d * d)) * .5, wid = fp > wid0 ? (wid0 > LAVA.crack * 1.8 ? wid0 * .5 : 0) : wid0; // far off, only the rivers show (a fissure thinner than a pixel would sparkle)
      const pool = fp < .3 && vnoise(ci + 7, cj + 3, S + 9) < LAVA.pool && b1 < .16; // (no pools too far off to be more than a speck)
      let name;
      // molten (dimmed into the haze far off), or a crust plate
      if (e < wid || pool) { const k = pool ? 1 - Math.sqrt(b1) / .4 : 1 - e / wid, v = (k * (.75 + .25 * (1 - haze)) + (vnoise(gx * 2, gz * 2, S + 3) - .5) * .25) * (1 - haze * .75); name = Mt[Math.max(0, Math.min(Mt.length - 1, Math.floor(v * (Mt.length - 1) + .5 + (bay - .5) * .8)))]; }
      else { const tx = vnoise(ci + 13, cj, S) - .5, tz = vnoise(ci, cj + 29, S) - .5, lip = Math.max(0, 1 - (e - wid) / (wid * LAVA.lip));
        let v = .42 + (tx * lx + tz * ly) * 1.1 + (vnoise(gx * 3, gz * 3, S + 7) - .5) * .12 + lip * lip * .55; v = v * (1 - haze * .5) + haze * .3;
        const lv = Math.max(0, Math.min(C.length - 1, Math.floor(v * (C.length - 1) + .5 + (bay - .5) * .6))); name = lip > .7 && bay < lip - .55 ? "lv1" : C[lv]; }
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
const rimOn = (only, x, y, into) => ({ kind: "glow", x, y, r: 70, squash: 1, tint: "lv3", amounts: [.18, .36], into, only, edgeOnly: true, rim: 2, falloff: .6 });
const BODY_INTO = ["fu2", "fu3", "fu4", "wg2", "wg3", "hn2"];

// ------------------------------------------------------------------ the rent and the furrow
function rentShapes() {
  return [
    { shape: "poly", points: [[0, -50], [6, -34], [4, -26], [11, -12], [7, 2], [10, 14], [4, 26], [3, 38], [0, 48], [-3, 36], [-6, 24], [-4, 12], [-10, 0], [-7, -12], [-9, -24], [-4, -34]], fill: "bl0", stroke: "rt1" },
    { shape: "poly", points: [[0, -40], [3, -28], [6, -12], [4, 2], [6, 14], [2, 28], [0, 38], [-2, 26], [-4, 12], [-6, 0], [-4, -14], [-5, -26]], fill: "ink", stroke: "rt2" },
    { shape: "poly", open: true, points: [[0, -50], [1, -36], [-1, -22], [2, -8], [-1, 6], [2, 20], [0, 34], [0, 48]], stroke: "tx" },
  ];
}
// The furrow: the ground split behind the blade's point as it passes (each piece shown when the point reaches it), molten.
const FURROW = f({ y: 244, from: 176, to: 20, n: 10, t0: .15, t1: 1.6 });
function furrowShapes(calm) { const F = FURROW, out = [];
  for (let i = 0; i < F.n; i++) { const xa = F.from - (F.from - F.to) * i / F.n, xb = F.from - (F.from - F.to) * (i + 1) / F.n, ya = F.y + Math.sin(i * 1.7) * 1.5, yb = F.y + Math.sin((i + 1) * 1.7) * 1.5, at = F.t0 + (F.t1 - F.t0) * (i + 1) / F.n, ks = calm ? undefined : showAt(at);
    out.push({ shape: "poly", open: true, points: [[xa, ya + 2], [xb, yb + 2]], stroke: "lv0", keys: ks }, { shape: "poly", open: true, points: [[xa, ya + 1], [xb, yb + 1]], stroke: "lv2", keys: ks }, { shape: "poly", open: true, points: [[xa, ya], [xb, yb]], stroke: i > F.n - 3 ? "tx" : "lv4", keys: ks }, { shape: "poly", open: true, points: [[xa, ya - 1], [xb, yb - 1]], stroke: "lv1", keys: ks }); }
  return out; }
const plane = (id, area, shapes, extra = {}) => ({ id, kind: "vector", area, view: { x: 0, y: 0, scale: 1, squash: 1, up: 0 }, shapes, ...extra });

// ------------------------------------------------------------------ the sequence
export function* rendhornSequenceGen(calm) {
  const C = REND_SCENE, T = C.shots, s = (ms) => ms / 1000;
  // the shared backdrop: the plain (painted once), the ridge, the near rocks framing the bottom corners
  const plainGrid = blank(W, H); paintLava(plainGrid, W, H, YH, YH, { cell: 26 }); yield;
  const plainL = gridSprite("plain", plainGrid, W, H); const ridgeL = yield* ridge(YH, "ridge");
  const rockL = yield* rocks("rocks", [[[-8, 300], [10, 284], [26, 288], [40, 306], [46, H + 8], [-8, H + 8]], [[W + 8, 292], [W - 14, 280], [W - 34, 290], [W - 44, 308], [W - 50, H + 8], [W + 8, H + 8]]]);
  const back = (sx) => [...skyLayers(calm, sx), ridgeL, smokeOf(calm, "ridgeSmoke", [0, YH - 40, W, 46], { scale: [40, 9], ramp: ["sk1", "sk2", "sk3"], threshold: .55, profile: [0, .55, 1], speed: [1, 0], seed: 9313, light: [0, 1], lit: .4 }), plainL, lavaGlow(250, ["as1", "as2", "as3", "ink", "as1", "as2"])];

  // 1. the plain: far out on it, small against the sun, wings furled, the blade planted at its side
  const small = yield* paintFrames((p) => brute(p, 120, 96, 9322), { stand: [{ pose: "rest", wings: 0, yaw: .35, K: 30, o: [46, 90] }] });
  const plain = scene("rhPlain", [...back(70), { id: "beast", kind: "image", sprite: bodyActor((q) => q, small, [46, 90]), keys: calm ? [{ t: 0, x: 74, y: 208 }] : keysOf([[0, 74, 208, { scale: .94 }], [s(T.plain), 74, 209, { scale: 1 }]]), area: [0, 80, W, 160] },
    rockL, nearSmoke(calm, "plainSmoke", 262, 58, 9315), ashFall(calm, [0, 100, W, 210], 30, 9316)]);

  // 2. the wings: closer and from low, they unfurl, the sun through the membranes
  const wingP = (k) => ({ pose: "rest", wings: k, yaw: .18, K: 46, o: [116, 152] });
  const wf = yield* paintFrames((p) => brute(p, 232, 196, 9323), calm ? { w2: [wingP(1)] } : { w0: [wingP(0)], w1: [wingP(.5)], w2: [wingP(1)] });
  const wingsS = scene("rhWings", [...back(92), { id: "beast", kind: "image", sprite: bodyActor((q) => q, wf, [116, 152]), keys: calm ? [{ t: 0, x: 90, y: 300, pose: "w2" }] : keysOf([[0, 90, 302, { pose: "w0", scale: .97 }], [.55, null, null, { pose: "w1" }], [1.0, null, null, { pose: "w2" }], [s(T.wings), 90, 300, { scale: 1 }]]), area: [0, 60, W, 260] }, rockL, nearSmoke(calm, "wingSmoke", 270, 50, 9317), ashFall(calm, [0, 60, W, 250], 34, 9319)]);

  // 3. the drag: down at the ground, the blade's point through the ash and the furrow molten behind it
  const lowGrid = blank(W, H); paintLava(lowGrid, W, H, 118, 118, { cell: 60, fy: 3600, seed: 9331 }); yield;
  const lowPlain = gridSprite("plain", lowGrid, W, H), lowRidge = yield* ridge(118, "ridge");
  const blade = paintBody(bladeParts(), { w: 220, h: 104, mats: MATS, light: LIGHT, seed: 9324 }); yield;
  const bladeKeys = calm ? [{ t: 0, x: FURROW.to, y: FURROW.y }] : Array.from({ length: 9 }, (_, i) => { const k = i / 8; return { t: FURROW.t0 + (FURROW.t1 - FURROW.t0) * k - .1 + (i === 0 ? -.05 : 0), x: 250 - (250 - FURROW.to) * k, y: FURROW.y }; });
  const sparks = calm ? [] : Array.from({ length: 6 }, (_, i) => ({ shape: "circle", r: .6, fill: i % 2 ? "lv4" : "lv3", keys: Array.from({ length: 9 }, (_, j) => { const k = j / 8, ph = (j + i * 3) % 4; return { t: FURROW.t0 + (FURROW.t1 - FURROW.t0) * k - .1, x: 250 - (250 - FURROW.to) * k + 3 + i * 2, y: FURROW.y - 3 - ph * 3 - i, alpha: j === 8 ? 0 : 1 }; }) }));
  const drag = scene("rhDrag", [...skyLayers(calm, 120, 118), lowRidge, lowPlain, lavaGlow(240, ["as1", "as2", "as3", "ink"]),
    plane("furrow", [0, FURROW.y - 6, W, 14], furrowShapes(calm)),
    { kind: "glow", x: 90, y: FURROW.y, r: 90, squash: 4, tint: "lv2", amounts: [.12, .26], into: ["as0", "as1", "as2", "as3", "ink"], only: ["plain"], falloff: 1.2, ...(calm ? {} : { rise: [FURROW.t0, FURROW.t1] }) },
    { id: "blade", kind: "image", sprite: bodyActor((q) => q, { b: [blade] }, [6, 96]), keys: bladeKeys, area: [0, 120, W, 200] },
    plane("sparks", [0, 120, W, 200], sparks), nearSmoke(calm, "dragSmoke", 268, 52, 9325), ashFall(calm, [0, 120, W, 200], 26, 9326)]);

  // 4. the rend: it cuts the air, a rent opens beside it, and out of the rent its burning fist comes at you
  const rendP = (pose) => ({ pose, wings: .7, yaw: .42, K: 46, o: [80, 150] });
  const rf = yield* paintFrames((p) => brute(p, 200, 200, 9327), calm ? { cut: [rendP("cut")] } : { raise: [rendP("raise")], cut: [rendP("cut")] });
  const fist = paintBody(fistParts(), { w: 96, h: 112, mats: MATS, light: LIGHT, seed: 9328 }); yield;
  const RX = 134, RY = 168, cut = C.cut;
  const rentKeys = calm ? [{ t: 0, x: RX, y: RY, scale: 1, alpha: 1 }] : [{ t: 0, x: RX, y: RY, scale: .05, alpha: 0 }, { t: cut - .01, alpha: 0 }, { t: cut, alpha: 1, scale: .1 }, { t: cut + .25, scale: 1 }, { t: 2.3, scale: 1.04 }];
  const fistKeys = calm ? [{ t: 0, x: 120, y: 262, scale: 1 }] : keysOf([[0, RX, RY + 24, { scale: .3, alpha: 0 }], [cut + .3, RX, RY + 24, { alpha: 0 }], [cut + .36, RX, RY + 26, { scale: .36, alpha: 1 }], [s(T.rend), 120, 262, { scale: 1 }]]);
  const rend = scene("rhRend", [...back(60), { id: "beast", kind: "image", sprite: bodyActor((q) => q, rf, [80, 150]), keys: calm ? [{ t: 0, x: 62, y: 290, pose: "cut" }] : keysOf([[0, 62, 290, { pose: "raise" }], [cut - .12, null, null, { pose: "cut" }], [s(T.rend), 60, 291]]), area: [0, 40, W, 280] },
    plane("rent", [0, 60, W, 220], rentShapes(), { view: { x: RX, y: RY, scale: 1, squash: 1, up: 0 }, keys: rentKeys }),
    { kind: "glow", x: RX, y: RY, r: 70, squash: .8, tint: "rt1", amounts: [.12, .24], into: ["sk2", "sk3", "sk4", "fu2", "fu3", "rg1", "rg2", "sn2", "sn3", "ir2"], only: ["beast", "sky", "ridge"], falloff: 1.1, ...(calm ? {} : { rise: [cut, cut + .3] }) },
    { id: "fist", kind: "image", sprite: bodyActor((q) => q, { f: [fist] }, [48, 60]), keys: fistKeys, area: [0, 60, W, 260] },
    { kind: "glow", x: 120, y: 240, r: 60, squash: 1, tint: "bl2", amounts: [.12, .22], into: ["as1", "as2", "as3", "sk2", "sk3", "as1", "as2"], only: ["plain", "rocks"], falloff: 1.2, ...(calm ? {} : { rise: [cut + .4, s(T.rend)] }) },
    rockL, nearSmoke(calm, "rendSmoke", 272, 48, 9329), ashFall(calm, [0, 60, W, 250], 30, 9332)]);

  // 5. the hero: close and from below, head and horns against the sky, the blade over its shoulder; its name
  const heroP = (flare) => ({ pose: "shoulder", wings: .45, yaw: .2, K: 130, o: [100, 380], legs: false, flare });
  const hf = yield* paintFrames((p) => brute(p, 200, 240, 9333, HERO_LIGHT, HERO_MATS), calm ? { h: [heroP(0)] } : { h: [heroP(0), heroP(1)] });
  const heroRise = yield* rocks("rise", [[[-8, 226], [20, 214], [44, 220], [70, 208], [96, 214], [124, 204], [150, 214], [W + 8, 206], [W + 8, H + 8], [-8, H + 8]]]);
  const heroRidge = yield* ridge(236, "ridge"), heroGrid = blank(W, H); paintLava(heroGrid, W, H, 236, 236, { cell: 22, seed: 9337 }); yield;
  const hero = scene("rhHero", [...skyLayers(calm, 90, 236), { kind: "glow", x: 110, y: 170, r: 110, squash: 1, tint: "sk6", amounts: [.14, .3, .45], into: ["sk0", "sk1", "sk2", "sk3", "sk4"], only: ["sky"], falloff: 1.5 }, heroRidge, smokeOf(calm, "heroFar", [0, 180, W, 60], { scale: [40, 9], ramp: ["sk1", "sk2", "sk3"], threshold: .55, profile: [0, .55, 1], speed: [1, 0], seed: 9334, light: [0, 1], lit: .4 }),
    gridSprite("plain", heroGrid, W, H), lavaGlow(300, ["as1", "as2", "as3", "ink"]),
    { id: "beast", kind: "image", sprite: bodyActor((q) => q, hf, [100, 380], { idleFps: .8 }), keys: calm ? [{ t: 0, x: 90, y: 360 }] : keysOf([[0, 90, 364], [s(T.hero), 90, 360]]), area: [0, 0, W, H] }, heroRise, nearSmoke(calm, "heroSmoke", 220, 100, 9335), ashFall(calm, [0, 0, W, H], 36, 9336)]);

  return seqOf("rendhorn", C.title, { plain, wings: wingsS, drag, rend, hero }, [
    { scene: "plain", duration: T.plain, transition: { kind: "fade", duration: 800 }, camera: "still", key: 1600 },
    { scene: "wings", duration: T.wings, camera: "still", key: calm ? 900 : 1500 },
    { scene: "drag", duration: T.drag, camera: "still", key: calm ? 900 : 1100 },
    { scene: "rend", duration: T.rend, camera: "still", key: calm ? 1200 : 2000 },
    { scene: "hero", duration: T.hero, camera: "still", key: 2000, captions: [nameCaption(C.title, [1000, T.hero], 300)] },
  ]);
}
// The greatsword dragged: the forearm and fist reaching in from above right, the slab angled down to its point on the ground (the point
// at (6, 96) in its painting), its bevel catching the sun along the cutting edge.
function bladeParts() {
  const P = [], tip = [6, 96], fist = [196, 16], ang = Math.atan2(fist[1] - tip[1], fist[0] - tip[0]), ux = Math.cos(ang), uy = Math.sin(ang), Ls = Math.hypot(fist[0] - tip[0], fist[1] - tip[1]) - 22, w = 13;
  const cx = tip[0] + ux * Ls / 2, cy = tip[1] + uy * Ls / 2;
  P.push({ k: "box", c: [cx, cy, 4], s: [Ls / 2, w, 3], rot: ang, bev: 2, m: "iron" });
  P.push({ k: "box", c: [cx + uy * w * .8, cy - ux * w * .8, 6], s: [Ls / 2 - 3, 2.2, 3], rot: ang, bev: .6, m: "edge" }); // the bevel's bright line (its lower, cutting edge)
  P.push({ k: "box", c: [tip[0] + ux * (Ls + 3), tip[1] + uy * (Ls + 3), 6], s: [3, w * 1.6, 4], rot: ang, bev: 1, m: "iron" }); // the guard
  P.push({ k: "cap", a: [tip[0] + ux * (Ls + 5), tip[1] + uy * (Ls + 5), 6], b: [fist[0] + ux * 14, fist[1] + uy * 14, 6], r: [3.2, 3.2], m: "grip" });
  P.push({ k: "cap", a: [228, -24, 2], b: [fist[0] + 4, fist[1] - 3, 8], r: [15, 11], m: "skin", sg: 1, blend: 3 }); // the forearm
  P.push({ k: "ell", c: [fist[0], fist[1], 10], r: [12, 11, 10], m: "skin", sg: 1, blend: 3 }); // the fist round the grip
  for (let k = 0; k < 4; k++) P.push({ k: "ell", c: [fist[0] - 9 + k * 1.5, fist[1] - 6 + k * 4.4, 16], r: [3.6, 2.6, 3], m: "skin" }); // its knuckles
  return P;
}
// The fist out of the rent: the forearm coming at you out of the dark, the knuckles forward, the blood-fire licking up off it.
function fistParts() {
  const P = [], o = [48, 60];
  P.push({ k: "cap", a: [o[0] + 22, o[1] - 34, -30], b: [o[0] + 4, o[1] - 4, 6], r: [13, 17], m: "skin", sg: 1, blend: 3 });
  P.push({ k: "ell", c: [o[0], o[1] + 4, 12], r: [21, 19, 16], m: "skin", sg: 1, blend: 3 });
  for (let k = 0; k < 4; k++) { const x = o[0] - 14 + k * 9.2, y = o[1] - 2 - Math.abs(k - 1.5) * 1.6; // the knuckles toward you, each finger folded down under its knuckle
    P.push({ k: "ell", c: [x, y, 22], r: [4.6, 4, 5], m: "skin" }); P.push({ k: "cap", a: [x, y + 3, 24], b: [x + .5, y + 13, 23], r: [4, 3.6], m: "skin" }); }
  P.push({ k: "cap", a: [o[0] + 20, o[1] + 6, 18], b: [o[0] - 6, o[1] + 17, 27], r: [5, 4], m: "skin" }); // the thumb across them
  for (let k = 0; k < 6; k++) { const a = -Math.PI / 2 + (k - 2.5) * .42, x = o[0] + Math.cos(a + Math.PI / 2) * 16 * (k % 2 ? .6 : 1), h = 26 + (k % 3) * 9; // the blood-fire
    P.push({ k: "cap", a: [x, o[1] - 6, 4], b: [x + Math.cos(a) * h * .5, o[1] - 6 + Math.sin(a) * h, 2], r: [5.5, .6], m: "fire" }); }
  return P;
}
export const CAPTURE_RENDHORN = f({ rendhorn: rendhornSequenceGen });
