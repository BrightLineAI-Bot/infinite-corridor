// Capture scenes, batch 1 of the named foes (Tim, 2026-12-31: "the creatures that are Gate Revenant level and above... get their
// own cutscene"; docs/art-bible.md, its lessons and build checklist). None of these can be penned, so each plays on its felling
// (capture-scenes.ts, `fell` rows at table version 4): the Gate Revenant, the Hollow Marshal, the Rift Colossus, a Fracture
// Warden, the Mire Heart and the Gloomvast. Each is the game's own model (renderer.ts drawGateRevenant and actor(), the Close
// View's hollowMarshal, monster-render.ts drawGloomvast and the pack's thunderhorn, the Morphing Blob's body) painted as one
// lit, shaded body in a big, dark, misty place, with its own light plan:
//   Gate Revenant  a dungeon chamber; the gate the Wayfarer came in by, dark and open behind her. The torches gutter, embers
//                  drift, and the hooded wraith comes through the gate, half there, without hurry; it looms, its cape flings
//                  back into bat wings and its chest splits into one fanged maw with lava in the throat. Torchlight is the key
//                  in the chamber; the gate's cold the rim; the lava the key at the end.
// Calm (Reduced Motion, Safe Mode): no shake, no flash, nothing drifting; each shot's keyframe is its best still. Bounded like
// the rest: every painting inside PAINT's caps, painted once while play is calm (generators yield between paintings), scenes
// inside the capture caps (16 layers, 48 colours, 110000 pixels). Deterministic: constants and value noise only.
import { paintBody, paintRock, paintBand, paintAshlar, gridSprite, gridBody, bodyActor, blank, PAINT_WORK } from "./capture-scene-paint.js?v=r1573-a97b8b318b36";
const postWork = (n) => { PAINT_WORK.by.post = (PAINT_WORK.by.post || 0) + n; }; // this module's own per-pixel passes, in the painter's work count
import { smokeOf, sculptRig, sweptTail, scaleParts } from "./capture-scene-art-3.js?v=r1573-a97b8b318b36";
import { seqOf, nameCaption } from "./capture-scene-kit.js?v=r1573-a97b8b318b36";
import { wayfarerSprite } from "./pixel-figures.js?v=r1573-a97b8b318b36";

const f = Object.freeze, W0 = 180, H0 = 320;
// A painted body into a palette-name grid at (ox, oy) (only where it has pixels).
function stamp(out, W, H, b, ox = 0, oy = 0) {
  for (let j = 0; j < b.h; j++) for (let i = 0; i < b.w; i++) { const v = b.grid[j * b.w + i]; if (v < 0) continue; const x = ox + i, y = oy + j; if (x >= 0 && y >= 0 && x < W && y < H) out[y * W + x] = b.names[v]; }
}
// Pose frames of a creature as an image layer's sprite, anchored: poses { name: [pose, ...] } painted by make(pose).
function* poseSprite(make, poses, anchor, fps = 4) {
  const fr = {}; for (const [name, list] of Object.entries(poses)) { fr[name] = []; for (const pose of list) { fr[name].push(make(pose)); yield; } }
  return bodyActor((q) => q, fr, anchor, { idleFps: fps });
}
const keysOf = (rows) => rows.map(([t, x, y, more]) => ({ t, ...(x == null ? {} : { x, y }), ...(more || {}) }));
const rimGlow = (only, x, y, tint, into, amounts = [.3, .55], r = 200, extra = {}) => ({ kind: "glow", x, y, r, squash: 1, tint, amounts, into, only, edgeOnly: true, rim: 2, falloff: .5, ...extra });
const quad = (a, c, b, n = 6) => Array.from({ length: n }, (_, i) => { const t = (i + 1) / n, u = 1 - t; return [u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]]; });

// ================================================================== the Gate Revenant
// renderer.ts drawGateRevenant: a floating hooded wraith, plum cloak (#311b34) over a near-black shade (#100d15), rose-ember
// edging (#e14f72); a ragged five-point drifting hem, four trailing tatters, pauldrons, three pale talon strokes, bone horns swept
// back over the hood, a black face with two slit eyes; half in the dark while it stalks. In the barrage the cape flings back into
// bat wings, the body narrows, and the chest splits into one gaping mouth, a row of small teeth on each lip and four great
// canines, the upper pair reaching past the lower lip, lava glowing in the throat.
export const REV_PALETTE = f({
  ink: "#060409", sh0: "#0c0911", sh1: "#151019", sh2: "#201825",
  pl0: "#1e1020", pl1: "#311b34", pl2: "#4a2846", pl3: "#6a3a5c",
  em0: "#6e2240", em1: "#e14f72", em2: "#ff9ab0",
  bn0: "#4e3c40", bn1: "#a8908a", bn2: "#e0ccc0", te: "#fff2e0",
  lv0: "#3a0a10", lv1: "#a0241a", lv2: "#f0661e", lv3: "#ffd27a",
  st0: "#08090d", st1: "#111319", st2: "#1b1e26", st3: "#282c36", st4: "#3a3e4a", st5: "#565a66",
  ws0: "#1c120e", ws1: "#3a2216", ws2: "#5e361c", ws3: "#8c5224", ws4: "#c07a34",
  er0: "#2c0c0e", er1: "#5e1a14", er2: "#9e3a1a",
  tc0: "#5e2c10", tc1: "#c0621e", tc2: "#ffae3c", tc3: "#fff0b4",
  gv0: "#0b1220", gv1: "#15223a", gv2: "#283e60", gv3: "#56749e",
  tr1: "#2a2230", tr3: "#5a4a58", am1: "#7a4a1c", am3: "#ffc860", am4: "#fff0b0", tx: "#f4e6ee",
});
export const REVENANT_SCENE = f({ shots: f({ gate: 2600, torch: 1500, through: 3300, loom: 3900 }), title: "The Gate Revenant" });
const REV_MATS = f({
  robe: { ramp: ["ink", "sh0", "sh1", "pl0", "pl1", "pl2"], tex: "bark", texK: .25, bump: 1.2, rim: "em1", dither: .2 },
  fold: { ramp: ["ink", "sh1", "pl0", "pl1", "pl2", "pl3"], tex: "bark", texK: .25, bump: 1.2, rim: "em1", dither: .2 },
  hemC: { ramp: ["ink", "sh0", "pl0", "em0", "em1"], tex: "bark", texK: .25, bump: 1, rim: "em2", dither: .2 },
  cloak: { ramp: ["ink", "sh1", "pl0", "pl1", "pl2"], tex: "soft", texK: .3, rim: "em1", dither: .2 },
  hood: { ramp: ["ink", "sh0", "sh1", "pl0", "pl1", "pl2"], tex: "bark", texK: .2, bump: 1, rim: "pl3", dither: .2 },
  trim: { ramp: ["em0", "em0", "em1"], emit: .35, rim: "em2" },
  void: { ramp: ["ink", "ink", "ink", "sh0"] },
  eye: { ramp: ["em0", "em1", "em1", "em2"], emit: .7 },
  bone: { ramp: ["sh2", "bn0", "bn1", "bn2"], tex: "soft", texK: .2, spec: .05, glint: "te", rim: "em2", dither: .2 },
  wing: { ramp: ["ink", "ink", "sh0", "sh1", "pl0", "pl1"], tex: "soft", texK: .2, vein: "pl1", trans: .1, dither: .15 },
  lip: { ramp: ["ink", "er0", "er0", "er1", "er2"], tex: "soft", texK: .3, rim: "lv2", dither: .2 },
  throat0: { ramp: ["lv0", "er1", "lv1"], emit: .4, dither: .6 },
  throat1: { ramp: ["lv1", "er2", "lv2"], emit: .55, dither: .6 },
  throat2: { ramp: ["lv2", "tc2", "lv3"], emit: .7, dither: .6 },
  core: { ramp: ["lv3", "tc3", "te"], emit: .85, dither: .4 },
  ridge: { ramp: ["lv0", "er0", "er1"], emit: .1, dither: .2 },
  tooth: { ramp: ["er1", "bn0", "bn1", "bn2", "te"], spec: .08, glint: "te", rim: "lv3", dither: .15 },
});
// The wraith's parts in the game's units (y up from the hem is negative; a unit is U pixels), at origin (ox, oy) = the hem's
// middle. pose: { hem: drift phase 0..1, open: 0..1 (wings and maw) }.
function revenantParts({ hem = 0, open = 0 }, ox, oy, U) {
  const P = [], X = (x) => ox + x * U, Y = (y) => oy + y * U, pt = ([x, y]) => [X(x), Y(y)];
  const ph = hem * Math.PI * 2, sway = Math.sin(ph) * .05, nar = 1 - .25 * open;
  const cap = (a, b, r0, r1, m, z0 = 0, z1 = z0, sg = 0) => P.push({ k: "cap", a: [X(a[0]), Y(a[1]), z0 * U], b: [X(b[0]), Y(b[1]), z1 * U], r: [r0 * U, r1 * U], m, ...(sg ? { sg, blend: .06 * U } : {}) });
  const ell = (c, r, m, z = 0, rot = 0, sg = 0) => P.push({ k: "ell", c: [X(c[0]), Y(c[1]), z * U], r: r.map((v) => v * U), m, rot, ...(sg ? { sg, blend: .06 * U } : {}) });
  const chain = (pts, r0, r1, m, z0, z1, sg = 0) => { for (let i = 0; i + 1 < pts.length; i++) { const k0 = i / (pts.length - 1), k1 = (i + 1) / (pts.length - 1); cap(pts[i], pts[i + 1], r0 + (r1 - r0) * k0, r0 + (r1 - r0) * k1, m, z0 + (z1 - z0) * k0, z0 + (z1 - z0) * k1, sg); } };
  // the cape flung back into bat wings: fingers each side, the membrane scalloped between them
  const w0 = P.length;
  if (open > 0) for (const d of [-1, 1]) {
    const span = .5 + .55 * open, lift = .28 * open, root = [d * .13, -.72], tipT = [d * span, -.95 - lift], pts = [root, ...quad(root, [d * span * .7, -1.02 - lift], tipT, 5)], veins = [];
    for (let i = 1; i <= 4; i++) { const k = 1 - i / 4.4, a = [d * span * k + d * .03, -.6 - lift * k + (i % 2 ? .12 : .02)], b = [d * span * (k - .08), -.74 - lift * k * 1.1]; pts.push(a, b); veins.push([...pt(root), ...pt(b)]); }
    pts.push([d * .16, -.3]);
    P.push({ k: "mem", pts: pts.map(pt), z: -.3 * U, m: "wing", veins, veinW: Math.max(.9, U / 80), hub: pt(root), fold: .35, folds: 3 });
    chain([root, [d * span * .62, -1.0 - lift * .9], tipT], .028, .012, "cloak", -.25, -.25);
  }
  for (let i = w0; i < P.length; i++) P[i].wing = 1;
  // trailing tatters behind, streaming off the robe
  for (let i = 0; i < 4; i++) { const y0 = -.55 + i * .13, w = Math.sin(ph * 1.1 + i * 1.3) * .07; chain([[-.24, y0], [-.46, y0 + .06 + w], [-.66 + w * .5, y0 + .17 + w]], .04, .01, i % 2 ? "robe" : "hemC", -.22, -.26); }
  // ONE robe: a sculpted bell from the shoulders to a ragged hem of drifting points, vertical folds raised in it, the lighter
  // inner fold down its front, sleeves grown from the shoulders, and the hood over it
  const R = 1;
  ell([0, -.6], [.25 * nar, .17, .15], "robe", 0, 0, R); ell([0, -.4], [.29 * nar, .22, .17], "robe", 0, 0, R); ell([sway * .3, -.2], [.35 * nar, .2, .17], "robe", 0, 0, R);
  for (let i = 0; i < 6; i++) { const x = (-.31 + i * .124) * nar + sway * .4, w = Math.sin(ph + i * 1.9) * .025, len = (i % 2 ? .1 : .16) + (i === 2 || i === 3 ? .04 : 0); cap([x, -.16], [x + sway * .4 + w, -.16 + len], .07, .012, "hemC", .02, .01, R); }
  if (open < .3) ell([0, -.36], [.09, .3, .2], "fold", .02, 0, R);
  for (const s of [-1, 1]) cap([0, -.73], [s * .28 * nar, -.63], .09, .075, "robe", 0, 0, R);
  cap([.27 * nar, -.62], [.33, -.44], .075, .06, "robe", .04, .08, R); // the sleeve the talons come out of
  for (const s of [-1, 1]) ell([s * .26 * nar, -.66], [.14, .05, .1], "cloak", .1, s * -.35);
  chain([[-.17, -.86], [-.42, -.93], [-.54, -1.14]], .055, .012, "bone", -.12, -.16);
  chain([[.04, -.99], [-.04, -1.13], [-.18, -1.26]], .05, .01, "bone", -.12, -.16);
  // the hood: a deep peaked cowl, its opening a black void with two slit eyes, ember on its rim
  ell([.01, -.83], [.18, .16, .15], "hood", .04, 0, 2); cap([.0, -.88], [.05, -1.04], .13, .03, "hood", .02, -.02, 2); cap([0, -.8], [0, -.7], .17, .2, "hood", .04, .02, 2);
  ell([.035, -.8], [.095, .1, .05], "void", .17);
  chain([[-.08, -.71], [-.07, -.86], [.04, -.92], [.13, -.85], [.14, -.71]], .011, .011, "trim", .19, .19);
  for (const d of [-.035, .075]) cap([d - .028, -.806], [d + .028, -.82], .012, .008, "eye", .24, .24);
  // three pale talons out of the sleeve
  for (const t of [-.04, .02, .08]) chain([[.33, -.44 + t * .5], [.42, -.4 + t * 1.2], [.5, -.35 + t * 1.6]], .018, .005, "bone", .14, .16);
  // the maw: the chest split open, lips of dark flesh, a throat of lava sinking away from us (rings deeper and hotter toward
  // its core, ribbed), a row of small sharp teeth along each lip, four great canines curving in, the upper pair past the lip
  if (open > .05) {
    const m = Math.min(1, open), w = (.2 + .1 * m) * nar, h = .28 * m, cy = -.38, lipAt = (up, t) => cy + up * h * (.55 + .45 * Math.sin(Math.PI * t));
    ell([0, cy + .01], [w + .045, h + .035, .06], "lip", .12); ell([0, cy + h * .04], [w * .92, h * .94, .01], "throat0", .176);
    ell([0, cy + h * .1], [w * .66, h * .66, .01], "throat1", .184); ell([0, cy + h * .16], [w * .38, h * .4, .01], "throat2", .19); ell([0, cy + h * .2], [w * .14, h * .16, .01], "core", .196);
    for (let i = 0; i < 3; i++) { const k = .5 + i * .2; chain(Array.from({ length: 6 }, (_, j) => { const a = Math.PI + .55 + j * (Math.PI - 1.1) / 5; return [Math.cos(a) * w * k, cy + h * (.2 - i * .02) + Math.sin(a) * h * k * .85]; }), .008, .006, "ridge", .2, .2); }
    for (const [up, n] of [[-1, 11], [1, 10]]) for (let i = 0; i < n; i++) { const t = (i + .5) / n, x = -w * .95 + 1.9 * w * t, lip = lipAt(up, t) * .93 + cy * .07, vr = ((i * 7 + (up > 0 ? 3 : 0)) % 5) / 4, len = Math.min(h * .36, .075) * (.55 + .5 * vr), lean = (.5 - t) * .03;
      chain([[x, lip], [x + lean * .4, lip - up * len * .55], [x + lean, lip - up * len]], .012, .0015, "tooth", .21, .215); }
    for (const [up, t, len] of [[-1, .18, .62], [-1, .82, .62], [1, .3, .34], [1, .7, .34]]) { const x = -w + 2 * w * t, lip = lipAt(up, t) * .95 + cy * .05, L = h * 1.6 * len + .03, bow = (t < .5 ? 1 : -1) * .045;
      chain([[x, lip], [x + bow * .25, lip - up * L * .4], [x + bow * .7, lip - up * L * .78], [x + bow, lip - up * L]], .027, .002, "tooth", .22, .24, 0); }
  }
  return P;
}
const REV_LIGHT = f({ key: [.35, -.35, .8], keyK: .55, amb: .05, fill: .06, wrap: .25, gamma: 1.4, rim: [0, -1], rimK: 1.8, outline: "ink", edgeRim: false, rough: .04, line: 6 });
// The wings painted apart, their top and outer edges given the game's rose edging (a rim where the gate's light catches the
// membrane); the body over them; then the maw's own light baked in round it (robe, hood, bone and wing toward ember), so the
// lava lights the wraith that carries it.
const EMBER_OF = f({ sh1: "er0", sh2: "er1", pl0: "er0", pl1: "er1", pl2: "er2", pl3: "er2" });
const B4R = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
function paintRevenant(pose, w, h, ox, oy, U, light = REV_LIGHT, seed = 6101) {
  const P = revenantParts(pose, ox, oy, U), wings = P.filter((q) => q.wing);
  if (!wings.length) return paintBody(P, { w, h, mats: REV_MATS, light, seed });
  const b = paintBody(wings, { w, h, mats: REV_MATS, light, seed }), g = b.grid, at = (nm) => { let i = b.names.indexOf(nm); if (i < 0) { i = b.names.length; b.names.push(nm); } return i; };
  const e1 = at("em1"), e0 = at("em0"), rim = [];
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const p = y * w + x; if (g[p] < 0) continue; const out = x < ox ? -1 : 1;
    if (g[p - w] < 0 || g[p + out] < 0) rim.push(p, e1); else if (g[p + w] < 0) rim.push(p, e0); }
  for (let i = 0; i < rim.length; i += 2) g[rim[i]] = rim[i + 1];
  overlay(b, paintBody(P.filter((q) => !q.wing), { w, h, mats: REV_MATS, light, seed }));
  const open = Math.min(1, pose.open || 0); if (open < .3) return b;
  const mx = ox, my = oy - .38 * U, R = .52 * U * open, map = b.names.map((nm) => EMBER_OF[nm] ? at(EMBER_OF[nm]) : -1);
  for (let y = Math.max(0, Math.floor(my - R * .05)); y < Math.min(h, my + R); y++) for (let x = Math.max(0, Math.floor(mx - R)); x < Math.min(w, mx + R); x++) {
    const p = y * w + x, v = g[p]; if (v < 0 || map[v] < 0) continue; const d = Math.hypot(x - mx, (y - my) * 1.15) / R;
    if (d < .62 || (d < .86 && B4R[(y & 3) * 4 + (x & 3)] < 8 * (1 - (d - .62) / .24))) g[p] = map[v]; }
  return b;
}

// The chamber: masonry walls, the gate the Wayfarer came in by (a pointed arch, its portcullis raised, the passage beyond dark
// with a far cold glimmer), wall torches either side, flagstones, dark pillars framing the near corners.
const GATE = f({ cx: 98, top: 112, base: 238, half: 34 });
function archPts(cx, top, base, half, n = 10) {
  const pts = [[cx - half, base]]; for (let i = 0; i <= n; i++) { const t = i / n, a = Math.PI * (1 - t); pts.push([cx + Math.cos(a) * half, top + 28 - Math.sin(a) * 28 - (1 - Math.abs(t - .5) * 2) * 10]); }
  pts.push([cx + half, base]); return pts;
}
const STONE = ["st0", "st1", "st2", "st3", "st4"], WARM = ["ws0", "ws1", "ws2", "ws3", "ws4"];
// An arch of cut stone: jambs in courses below the springing, voussoirs on the radii above it.
function archStones(g, W, H, cx, top, base, half, thick, o = {}) {
  const outer = archPts(cx, top - thick, base, half + thick, 12), inner = archPts(cx, top, base, half, 12), ring = [...outer, ...inner.slice().reverse()], spring = top + 28;
  const RP = o.ramp || STONE;
  paintAshlar(g, W, H, ring, RP, { bh: o.bh || 9, bw: thick + 2, value: .42, gain: .26, seed: (o.seed || 1) + 1, ...o });
  const outs = o.warm && o.warm.outs, t = blank(W, H), ts = outs ? outs.map(() => blank(W, H)) : null;
  paintAshlar(t, W, H, ring, RP, { radial: [cx, spring + 6], n: o.n || 9, rows: [0, half - 2, half + thick + 40], value: .46, gain: .26, seed: o.seed || 1, ...o, ...(ts ? { warm: { ...o.warm, outs: ts } } : {}), bh: undefined });
  for (let y = 0; y < Math.min(H, spring); y++) for (let x = 0; x < W; x++) { const p = y * W + x; if (t[p]) g[p] = t[p]; if (ts) for (let i = 0; i < ts.length; i++) if (ts[i][p]) outs[i][p] = ts[i][p]; }
  return inner;
}
// Torchlight that follows its flame (Tim, batch 1: "when the lights gutter and go out... that light splashed on the wall
// behind the torch needs to go out"). Every warm thing a torch lights is drawn from the flame's own level on the story clock:
// the warm stones it paints on the wall, the arch and the floor are painted again at each of `stages` (a pool of k times the
// full one) and kept, apart from the cold wall, as a light layer whose pose steps down as the flame does and is gone when it
// is out; the glow's strength is the level itself (pixel-scene glow `level`), and the flame's size and lean follow it.
const TORCH_GUT = f({ stages: f([1, .72, .48, .26]), cuts: f([.86, .6, .37, .08]), steps: 8, dip: .58, edge: f([.6, .2]) });
const TORCH_AT = f([44, 152]), TORCH_REACH = f([f([0, 96, 110, 300]), f([88, 96, 179, 300])]); // each torch's pools, padded by a stone
// A flame's level: `from` held until t0, then guttering (every other step dipping) down to `to` at t1 (0: out).
function gutterTrack(from, t0, t1, to = 0) {
  const n = TORCH_GUT.steps, pts = [[0, from], [t0, from]];
  for (let i = 1; i < n; i++) { const k = i / n, lv = (from + (to - from) * k) * (i % 2 ? TORCH_GUT.dip : 1); pts.push([+(t0 + (t1 - t0) * k).toFixed(3), +lv.toFixed(3)]); }
  pts.push([t1, to]); return pts;
}
const lvOf = (track, t) => { if (t <= track[0][0]) return track[0][1]; for (let i = 1; i < track.length; i++) if (t <= track[i][0]) { const [a, u] = track[i - 1], [b, v] = track[i]; return b > a ? u + (v - u) * (t - a) / (b - a) : v; } return track[track.length - 1][1]; };
// A warm pool at stage s (1 full, 0 none): it shrinks toward the flame as well as dimming, so the last stones to go dark are
// the ones nearest it.
const poolAt = (L, s) => (s > 0 ? { ...L, r: L.r * (.4 + .6 * s), k: L.k * (.5 + .5 * s) } : { ...L, k: 0 });
const stageOf = (lv) => TORCH_GUT.cuts.findIndex((c) => lv >= c);
const SCH = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
// The pixels each grid changes from `base`, as one image sprite with a pose per grid (s0, s1, ...), cropped to where any differ.
// `box` [x0, y0, x1, y1]: where the light can reach (the rest is searched for nothing).
function stageSprite(base, grids, W, H, box = [0, 0, W - 1, H - 1]) {
  postWork(grids.length * (box[2] - box[0] + 1) * (box[3] - box[1] + 1));
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (const g of grids) for (let y = box[1]; y <= box[3]; y++) for (let x = box[0]; x <= box[2]; x++) { const p = y * W + x; if (g[p] && g[p] !== base[p]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
  const key = {}, rev = new Map(), poses = {}, ch = (nm) => { let c = rev.get(nm); if (!c) { c = SCH[rev.size]; rev.set(nm, c); key[c] = nm; } return c; };
  grids.forEach((g, i) => { const rows = []; for (let y = y0; y <= y1; y++) { let r = ""; for (let x = x0; x <= x1; x++) { const p = y * W + x, v = g[p]; r += v && v !== base[p] ? ch(v) : "."; } rows.push(r); } poses["s" + i] = [rows]; });
  return { sprite: { anchor: [0, 0], poses, key, idleFps: 1 }, x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}
// That sprite as a layer whose pose follows a level track (gone below the last cut).
function stageLayer(id, o, track) {
  const keys = track.map(([t, lv]) => { const s = stageOf(lv); return s < 0 ? { t, x: o.x, y: o.y, alpha: 0 } : { t, x: o.x, y: o.y, alpha: 1, pose: "s" + s }; });
  return { id, kind: "image", sprite: o.sprite, keys, area: [o.x, o.y, o.w, o.h], fps: 0 };
}
// The chamber's wall, gate and floor into each of `grids`, the torches' pools at levels ks[i] = [kL, kR] (0: cold), the
// stones' noise worked out once for all of them (paintAshlar warm.sets).
function* chamberWall(grids, ks) {
  const W = W0, H = H0, { cx, top, base, half } = GATE, rest = grids.slice(1);
  const wallPools = (k) => TORCH_AT.map((x, i) => poolAt({ x, y: 146, r: 34, k: 1 }, k[i])), floorPools = (k) => TORCH_AT.map((x, i) => poolAt({ x, y: 250, r: 40, k: .7, sy: .6 }, k[i]));
  const warmOf = (pf) => ({ ramp: WARM, pools: pf(ks[0]), sets: ks.slice(1).map(pf), outs: rest });
  paintAshlar(grids[0], W, H, [[-4, -4], [W + 4, -4], [W + 4, base + 2], [-4, base + 2]], STONE, { bh: 12, bw: 25, value: .2, gain: .22, seed: 6111, light: [{ x: 98, y: 200, r: 120, k: .12 }, { x: 98, y: -60, r: 170, k: -.16 }], warm: warmOf(wallPools) }); yield;
  // the passage beyond the gate: dark, a cold glimmer far down it
  const t = blank(W, H), inner = archPts(cx, top, base, half - 6);
  paintBand(t, W, H, inner, ["ink", "sh0", "gv0", "gv1", "gv2"], top + 20, base, { tx: 8, ty: 4, grain: .12, dither: .4, seed: 6112 });
  for (let y = 190; y < 238; y++) for (let x = cx - 22; x <= cx + 22; x++) { const d = Math.hypot((x - cx) / 22, (y - 232) / 30), b4 = ((x & 3) * 4 + (y & 3) * 7) % 16 / 16 * .12; if (d < 1 && t[y * W + x]) t[y * W + x] = d + b4 < .4 ? "gv3" : d + b4 < .75 ? "gv2" : t[y * W + x]; }
  for (const g of grids) for (let p = 0; p < W * H; p++) if (t[p]) g[p] = t[p];
  yield;
  archStones(grids[0], W, H, cx, top, base, half - 6, 12, { seed: 6113, warm: warmOf(wallPools) });
  // the portcullis raised into the arch's head: dark bars ending in spikes
  const inArch = (v) => v === "ink" || v === "sh0" || v === "gv0" || v === "gv1";
  for (const g of grids) {
    for (let i = -3; i <= 3; i++) { const x = cx + i * 7, y1 = top + 30 - Math.abs(i) * 2; for (let y = top + 6; y < y1; y++) { if (!inArch(g[y * W + x])) continue; g[y * W + x] = "st1"; g[y * W + x + 1] = "st3"; } g[y1 * W + x] = "st4"; }
    for (let x = cx - 26; x <= cx + 26; x++) for (const y of [top + 14, top + 22]) if (inArch(g[y * W + x])) g[y * W + x] = "st2";
  }
  yield;
  // flagstones toward us, courses widening, lit at their arrises; the torchlight on the floor under each torch
  paintAshlar(grids[0], W, H, [[-4, base], [W + 4, base], [W + 4, H + 4], [-4, H + 4]], STONE, { rows: [base, base + 4, base + 9, base + 16, base + 25, base + 37, base + 52, base + 72, base + 100], bw: 34, value: .2, gain: .26, seed: 6114, arris: 1,
    light: [{ x: 98, y: 248, r: 50, k: .12 }], warm: warmOf(floorPools) });
  // the torches' sconces on the wall beside the gate
  for (const g of grids) for (const x of TORCH_AT) { for (let y = 152; y < 168; y++) { g[y * W + x] = "st0"; g[y * W + x + 1] = "st3"; } for (let i = -4; i <= 4; i++) { g[150 * W + x + i] = i < 0 ? "st2" : "st4"; g[151 * W + x + i] = "st1"; } }
  yield;
}
function* chamberBackdrop() {
  const W = W0, H = H0, St = TORCH_GUT.stages, ks = [[0, 0], ...St.map((s) => [s, 0]), ...St.map((s) => [0, s])], grids = ks.map(() => blank(W, H));
  yield* chamberWall(grids, ks);
  const g = grids[0], n = St.length, ov = [stageSprite(g, grids.slice(1, 1 + n), W, H, TORCH_REACH[0]), stageSprite(g, grids.slice(1 + n), W, H, TORCH_REACH[1])];
  yield;
  // dark pillars of cut stone framing the near corners; the torchlight catching their inner edge is a light of its own
  const fg = blank(W, H), DARK = ["ink", "ink", "st0", "st1", "st2"], EDGE = [19, 160];
  for (const [pts, ex] of [[[[-4, -4], [20, -4], [20, H + 4], [-4, H + 4]], 20], [[[W + 4, -4], [160, -4], [160, H + 4], [W + 4, H + 4]], 160]]) {
    paintAshlar(fg, W, H, pts, DARK, { bh: 14, bw: 30, value: .35, gain: .3, seed: 6115 + ex });
    const x = ex === 20 ? 19 : 160; for (let y = 0; y < H; y++) fg[y * W + x] = y % 14 === 13 ? "ink" : "st0";
  }
  // the edge light: a pose for each pair of edge states (0 lit, 1 dim, 2 dark)
  const edgePoses = {};
  for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) { const rows = []; for (let y = 0; y < H; y++) { let r = ""; for (let x = EDGE[0]; x <= EDGE[1]; x++) { const st = x === EDGE[0] ? a : x === EDGE[1] ? b : 2; r += st < 2 && y % 14 !== 13 ? (st ? "d" : "l") : "."; } rows.push(r); } edgePoses[`e${a}${b}`] = [rows]; }
  yield;
  return { wall: gridSprite("wall", g, W, H), fg: gridSprite("fg", fg, W, H), ov, edge: { sprite: { anchor: [0, 0], poses: edgePoses, key: { l: "tc0", d: "ws1" }, idleFps: 1 }, x: EDGE[0], y: 0, w: EDGE[1] - EDGE[0] + 1, h: H } };
}
// The pillar-edge light's keys from both torches' tracks.
function edgeKeys(o, tL, tR) {
  const ts = [...new Set([...tL, ...tR].map((p) => p[0]))].sort((a, b) => a - b), st = (lv) => lv >= TORCH_GUT.edge[0] ? 0 : lv >= TORCH_GUT.edge[1] ? 1 : 2;
  return ts.map((t) => ({ t, x: o.x, y: o.y, pose: `e${st(lvOf(tL, t))}${st(lvOf(tR, t))}` }));
}
// A torch flame: three nested tongues that lean and flicker (keys); with a level track, they shrink and lean as it gutters,
// and go out at 0.
// (`track` as [t0, t1] is the older stub gutter the Gloomvast's lamp keeps.)
function flame(x, y, k, calm, t0 = 0, track = null, lean = 0, inks = ["tc1", "tc2", "tc3"]) {
  if (track && typeof track[0] === "number") { const gutter = track;
    const tongue = (h, wd, fill, i) => ({ shape: "poly", points: [[-wd, 0], [-wd * .7, -h * .45], [-wd * .15, -h * .8], [0, -h], [wd * .3, -h * .7], [wd * .8, -h * .35], [wd, 0], [0, wd * .5]], x, y, fill, scale: k, rot: lean,
      keys: calm ? [] : [...Array.from({ length: 9 }, (_, j) => ({ t: t0 + j * .17, rot: lean + Math.sin(j * 2.1 + i) * .12, scale: k * (.88 + .14 * Math.sin(j * 1.7 + i * 2)) })),
        { t: gutter[0], rot: lean - .5, scale: k * .9 }, { t: gutter[1], rot: lean - .9, scale: k * .35 }] });
    return [tongue(12, 4.4, inks[0], 0), tongue(9, 3, inks[1], 1), tongue(5, 1.6, inks[2], 2)]; }
  const g0 = track && track.length > 1 ? track[1][0] : 1e9, sz = (lv) => .25 + .75 * lv, lv0 = track ? track[0][1] : 1;
  const tongue = (h, wd, fill, i) => ({ shape: "poly", points: [[-wd, 0], [-wd * .7, -h * .45], [-wd * .15, -h * .8], [0, -h], [wd * .3, -h * .7], [wd * .8, -h * .35], [wd, 0], [0, wd * .5]], x, y, fill, scale: k * sz(lv0), rot: lean,
    keys: calm ? [] : [...Array.from({ length: 9 }, (_, j) => ({ t: t0 + j * .17, rot: lean + Math.sin(j * 2.1 + i) * .12, scale: k * sz(lv0) * (.88 + .14 * Math.sin(j * 1.7 + i * 2)) })).filter((q) => q.t < g0),
      ...(track ? track.slice(1).map(([t, lv], j) => ({ t, rot: lean - (1 - lv) * .8 + Math.sin(j * 2.3 + i) * .1, scale: k * sz(lv) * (.9 + .1 * Math.sin(j * 1.9 + i * 2)), alpha: lv > 0 ? 1 : 0 })) : [])] });
  return [tongue(12, 4.4, inks[0], 0), tongue(9, 3, inks[1], 1), tongue(5, 1.6, inks[2], 2)];
}
// The levels of shot 3's torches: already low when it opens, guttering out one after the other while the wraith comes on.
const THROUGH_GUT = f({ from: .5, L: f([.45, 1.75]), R: f([.3, 1.5]), calm: .3 });
const STONE_INTO = ["st0", "st1", "st2", "st3", "st4", "st5", "ws0", "ws1", "ws2", "ws3", "ws4", "tc0", "tc1", "tc2", "tr1", "tr3"];
function chamberScene(id, bd, calm, { wraith = null, gutter = false } = {}) {
  const W = W0, H = H0, G = THROUGH_GUT;
  // each torch's level: steady and full in the wide shot; in shot 3 guttering out (a still low stub when calm)
  const tracks = !gutter ? [[[0, 1]], [[0, 1]]] : calm ? [[[0, G.calm]], [[0, G.calm]]] : [gutterTrack(G.from, ...G.L), gutterTrack(G.from, ...G.R)];
  const torch = (x, tr) => ({ kind: "glow", x, y: 146, r: 40, squash: .9, tint: "tc2", amounts: [.1, .2, .3], into: STONE_INTO, falloff: 1.4, dither: .4, ...(tr.length > 1 ? { level: tr } : { strength: tr[0][1] }), ...(calm ? {} : { flicker: gutter ? .3 : .12 }) });
  const wf = calm ? [{ t: 0, x: 128, y: 290, pose: "idle", face: gutter ? "right" : "left" }]
    : gutter ? [{ t: 0, x: 128, y: 290, pose: "idle", face: "left" }, { t: 1.4, x: 128, y: 290, pose: "idle", face: "right" }] : [{ t: 0, x: 146, y: 292, pose: "walk", face: "left" }, { t: 1.6, x: 128, y: 290, pose: "idle", face: "left" }];
  return { id, w: W, h: H, period: 8, still: .3, seed: 6120, palette: REV_PALETTE, layers: [
    bd.wall,
    stageLayer("warmL", bd.ov[0], tracks[0]), stageLayer("warmR", bd.ov[1], tracks[1]),
    smokeOf(calm, "gateHaze", [GATE.cx - 40, 150, 80, 92], { scale: [26, 12], ramp: ["sh0", "gv0", "gv1", "gv2"], dither: .12, threshold: gutter ? .44 : .56, profile: [0, .5, 1], light: [0, -1], lit: .5, speed: [0, gutter ? 3 : 1], warpSpeed: [1, -1], seed: 6121 }),
    ...(wraith ? wraith : []),
    torch(44, tracks[0]), torch(152, tracks[1]),
    { id: "flames", kind: "vector", area: [24, 120, 140, 40], view: { x: 0, y: 0, scale: 1, squash: 1, up: 0 }, shapes: [...flame(45, 150, 1, calm, 0, gutter ? tracks[0] : null, gutter ? -.3 : 0), ...flame(153, 150, 1, calm, .3, gutter ? tracks[1] : null, gutter ? -.3 : 0)] },
    smokeOf(calm, "floorMist", [0, 238, W, 82], { scale: [44, 10], ramp: ["st1", "st2", "gv1", "st3"], threshold: gutter ? .46 : .54, profile: [0, .6, 1], light: [0, -1], lit: .5, speed: [gutter ? -4 : -2, 0], warpSpeed: [1, 1], seed: 6122 }),
    { id: "wayfarer", kind: "actor", sprite: wayfarerSprite(34), key: { "#": "ink", d: "tr1", r: "tr3", f: "am1", L: "am4", l: "am3" }, path: wf, reach: [100, 240, 170, 300] },
    { kind: "glow", follow: "wayfarer", r: 30, squash: 1.1, tint: "am3", amounts: [.14, .28], into: STONE_INTO, falloff: 1.5, ...(calm ? {} : { flicker: .08 }) },
    bd.fg,
    { id: "edgeLight", kind: "image", sprite: bd.edge.sprite, keys: edgeKeys(bd.edge, tracks[0], tracks[1]), area: [bd.edge.x, bd.edge.y, bd.edge.w, bd.edge.h], fps: 0 },
    { kind: "particles", area: [20, 120, 150, 140], count: calm ? 0 : gutter ? 40 : 18, drift: gutter ? [-34, -18] : [6, -30], wobble: 4, bob: 1, ramp: ["tc0", "tc1", "tc2", "em1"], cycles: 1, spread: 2, seed: 6123 },
  ] };
}
// shot 2: a torch on the wall, close; the flame leans toward the gate and gutters, embers streaming past, smoke curling off it
function* torchScene(calm) {
  const W = W0, H = H0;
  // the wall close: big dressed blocks, warm round the flame (painted again at each of the flame's stages), cooling to the dark
  const cold = blank(W, H), warm = TORCH_GUT.stages.map(() => blank(W, H)), pool = (k) => [poolAt({ x: 96, y: 160, r: 120, k: .62 }, k)];
  paintAshlar(cold, W, H, [[-4, -4], [W + 4, -4], [W + 4, H + 4], [-4, H + 4]], STONE, { bh: 24, bw: 48, value: .16, gain: .2, seed: 6131, arris: 2, light: [{ x: 96, y: 190, r: 150, k: .12 }], warm: { ramp: WARM, pools: pool(0), sets: TORCH_GUT.stages.map(pool), outs: warm } }); yield;
  const ov = stageSprite(cold, warm, W, H);
  // the torch: an iron wall plate with rivets, a ring bracket holding the haft, a turned ash haft bound with leather and two
  // iron bands, the head a pitch-soaked rag wound round it, glowing in its folds
  const S = sculptRig([50, 4], 1.8), TM = {
    plate: { ramp: ["ink", "st0", "st1", "st2", "st3"], tex: "metal", texK: .3, spec: .05, glint: "tc3", rim: "tc2", dither: .15 },
    iron: { ramp: ["ink", "st0", "st2", "st3", "st4"], tex: "metal", texK: .3, spec: .1, glint: "tc3", rim: "tc2", dither: .15 },
    haft: { ramp: ["ink", "ws0", "ws1", "ws2", "ws3", "ws4"], tex: "bark", texK: .5, bump: .6, rim: "tc2", dither: .15 },
    wrap: { ramp: ["ink", "er0", "ws0", "ws1", "ws2"], tex: "wrinkle", texK: .5, bump: .8, rim: "tc1", dither: .15 },
    rag: { ramp: ["ink", "st0", "ws0", "ws1", "er1"], tex: "fur", texK: .5, bump: 1, rim: "tc2", dither: .15 },
    coal: { ramp: ["er1", "tc1", "tc2"], emit: .6, dither: .3 },
  };
  S.box([0, 92, -6], [10, 22, 2], "plate", 0, 1.4, { sg: 0 }); for (const y of [74, 110]) S.e([0, y, -3], [1.6, 1.6, 1.2], "iron", 0, 0);
  S.c([0, 18], [-.6, 140], 4.6, 3.8, "haft", 0, 2, 2); // the haft, slightly tapering
  for (const [y, r] of [[52, 5.4], [88, 5.2]]) S.e([0, y, 2], [r + .8, 2, r], "iron", 0, 0);
  S.e([0, 70, 4], [8, 3, 6], "iron", 0, 0); S.c([-7, 70], [7, 70], 1.6, 1.6, "iron", 0, 6, 6);
  for (let i = 0; i < 7; i++) { const y = 98 + i * 4.5; S.c([-4.6, y], [4.4, y + 3], 1.5, 1.5, "wrap", 0, 5, 5); }
  S.e([0, 12, 3], [8.5, 13, 8], "rag", 0, 0); S.e([0, 2, 3], [7, 7, 7], "rag", 0, 0);
  for (let i = 0; i < 4; i++) { const y = 4 + i * 5.5; S.c([-8 + i * .4, y], [8 - i * .5, y + 2.5], 1.1, 1.1, "rag", 0, 9, 9); }
  for (const [x, y] of [[-3, 6], [3, 10], [-1, 16], [4, 2], [-5, 13]]) S.e([x, y, 10.5], [1.4, 1, .6], "coal", 0, 0);
  // the torch lit by its own flame at each stage: the key and rim fall with it, the coals in the rag cool
  const COAL = [["er1", "tc1", "tc2"], ["er1", "tc1", "tc1"], ["er0", "er1", "tc1"], ["er0", "er0", "er1"]];
  const tl = (s, i) => ({ key: [0, -1, .45], keyK: .85 * s + .1, amb: .04, fill: .03, wrap: .35, gamma: 1.2, rim: [0, -1], rimK: 1.4 * s, outline: "ink", edgeRim: false, rough: 0, _i: i });
  const stages = calm ? [1] : TORCH_GUT.stages;
  const body = yield* poseSprite((L) => paintBody(S.P, { w: 100, h: H - 150, mats: L._i < 2 ? { ...TM, coal: { ...TM.coal, ramp: COAL[L._i] } } : Object.fromEntries(Object.entries({ ...TM, coal: { ...TM.coal, ramp: COAL[L._i] } }).map(([n, m]) => [n, { ...m, spec: 0, glint: undefined, rim: m.rim && "tc0" }])), light: L._i ? L : { ...L, keyK: .95 }, seed: 6132 }), Object.fromEntries(stages.map((s, i) => ["s" + i, [tl(s, i)]])), [0, 0], 1);
  // the flame's level: full, then guttering low as the shot ends (it goes out in the next)
  const track = calm ? [[0, 1]] : gutterTrack(1, .8, 1.5, .3), g0 = calm ? 1e9 : track[1][0];
  const fl = (h, wd, fill, i, k) => ({ shape: "poly", points: [[-wd, 0], [-wd * .8, -h * .4], [-wd * .3, -h * .75], [0, -h], [wd * .35, -h * .65], [wd * .85, -h * .3], [wd, 0], [0, wd * .5]], x: 96, y: 164, fill, scale: k,
    keys: calm ? [] : [...Array.from({ length: 6 }, (_, j) => ({ t: j * .14, rot: Math.sin(j * 2.1 + i) * .1, scale: k * (.9 + .12 * Math.sin(j * 1.7 + i * 2)) })).filter((q) => q.t < g0),
      ...track.slice(1).map(([t, lv], j) => ({ t, rot: -(1 - lv) * 1.5 + Math.sin(j * 2.3 + i) * .08, scale: k * (.2 + .8 * lv) * (.92 + .08 * Math.sin(j * 1.9 + i * 2)) }))] });
  const bodyKeys = track.map(([t, lv]) => { const s = stageOf(lv); return { t, x: 46, y: 150, pose: "s" + (s < 0 ? stages.length - 1 : s) }; });
  return { id: "revTorch", w: W, h: H, period: 8, still: .3, seed: 6130, palette: REV_PALETTE, layers: [
    gridSprite("wall", cold, W, H),
    stageLayer("warm", ov, track),
    { id: "torch", kind: "image", sprite: body, keys: bodyKeys, area: [46, 150, 100, H - 150], fps: 0 },
    { kind: "glow", x: 96, y: 150, r: 96, squash: .9, tint: "tc2", amounts: [.1, .2, .3], into: STONE_INTO, falloff: 1.5, dither: .4, ...(calm ? {} : { flicker: .14, level: track }) },
    smokeOf(calm, "fume", [40, 10, 110, 130], { scale: [20, 16], ramp: ["st1", "ws0", "ws1"], dither: .15, threshold: .66, profile: [0, .6, 1], column: [96, 40, 26], light: [0, -1], lit: .5, speed: [-3, -6], warpSpeed: [-1, 1], seed: 6133 }),
    { id: "flame", kind: "vector", area: [20, 60, 140, 120], view: { x: 0, y: 0, scale: 1, squash: 1, up: 0 }, shapes: [fl(46, 15, "tc1", 0, 1.3), fl(34, 10, "tc2", 1, 1.3), fl(18, 5, "tc3", 2, 1.3)] },
    { kind: "particles", area: [60, 70, 110, 110], count: calm ? 0 : 50, drift: [-70, -24], wobble: 5, bob: 2, ramp: ["tc0", "tc1", "tc2", "tc3"], cycles: 2, spread: 2, seed: 6134 },
  ] };
}
// The maw's light on the arch and the floor: dark while the wraith drifts in, rising as the chest splits (keys at 1.25-1.45 s).
const MAW_LIGHT = f([[0, 0], [1.25, 0], [1.35, .4], [1.45, .65], [1.6, .5], [1.8, .9], [2.1, 1]]);
// shot 4: it looms, low; the cape flings open into wings and the chest splits into the lava-lit maw
function* loomScene(calm) {
  const W = W0, H = H0;
  // the vault from below: cut-stone walls, the gate's great arch behind it, the passage beyond lit cold so the wings stand dark
  // against it, the flagstones low in the frame warmed by the maw: only once it opens, its light rising stone by stone
  // (painted at each stage like the torches' pools)
  const St = calm ? [1] : TORCH_GUT.stages, g = blank(W, H), grids = St.map(() => blank(W, H)), warmOf = (pf) => ({ ramp: WARM, pools: pf(0), sets: St.map(pf), outs: grids });
  paintAshlar(g, W, H, [[-4, -4], [W + 4, -4], [W + 4, H + 4], [-4, H + 4]], STONE, { bh: 13, bw: 24, value: .12, gain: .2, seed: 6141, light: [{ x: 90, y: -40, r: 150, k: -.1 }] }); yield;
  paintBand(g, W, H, archPts(90, 70, 330, 70, 12), ["ink", "gv0", "gv1", "gv2", "gv3"], 60, 300, { tx: 10, ty: 6, grain: .1, dither: .45, seed: 6142 });
  for (const q of grids) for (let p = 0; p < W * H; p++) q[p] = g[p];
  archStones(g, W, H, 90, 70, 330, 70, 15, { seed: 6143, n: 8, bh: 13, value: .36, warm: warmOf((s) => [poolAt({ x: 90, y: 300, r: 120, k: .9, sy: .7 }, s)]) }); yield;
  paintAshlar(g, W, H, [[-4, 294], [W + 4, 294], [W + 4, H + 4], [-4, H + 4]], STONE, { rows: [294, 299, 306, 315, 326], bw: 30, value: .26, gain: .2, seed: 6144, warm: warmOf((s) => [poolAt({ x: 90, y: 300, r: 70, k: 1, sy: .5 }, s)]) }); yield;
  const emberLight = stageSprite(g, grids, W, H, [0, 180, W - 1, H - 1]), emberTrack = calm ? [[0, 1]] : MAW_LIGHT.map((p) => [...p]);
  const U = 132, ox = 90, oy = 292, light = { ...REV_LIGHT, key: [0, .45, .9], keyK: .6, rimK: 2 };
  const poses = calm ? { maw: [{ hem: .2, open: 1 }] } : { drift: [{ hem: 0 }, { hem: .33 }, { hem: .67 }], half: [{ hem: .1, open: .45 }], maw: [{ hem: .2, open: 1 }, { hem: .45, open: .94 }] };
  const spr = yield* poseSprite((p) => paintRevenant(p, W, 190, ox, 184, U, light, 6145), poses, [ox, 184], 3);
  const K = calm ? [{ t: 0, x: 90, y: 300, scale: 1, pose: "maw" }] : keysOf([[0, 90, 316, { scale: .84, pose: "drift", alpha: .8 }], [.5, null, null, { alpha: 1 }], [1.2, 90, 304, { scale: .95 }], [1.25, null, null, { pose: "half" }], [1.45, 90, 300, { scale: 1, pose: "maw" }], [3.9, 90, 298, { scale: 1.02 }]]);
  return { id: "revLoom", w: W, h: H, period: 8, still: .3, seed: 6140, palette: REV_PALETTE, layers: [
    gridSprite("vault", g, W, H),
    stageLayer("ember", emberLight, emberTrack),
    smokeOf(calm, "haze", [0, 150, W, 140], { scale: [40, 18], ramp: ["gv0", "gv1", "gv2", "gv3"], dither: .15, threshold: .6, profile: [0, .5, 1], light: [0, -1], lit: .5, speed: [-2, 0], warpSpeed: [1, -1], seed: 6146 }),
    { id: "rev", kind: "image", sprite: spr, keys: K, area: [0, 0, W, H] },
    { kind: "glow", x: 90, y: 252, r: 18, squash: .9, tint: "lv3", amounts: [.1, .2], into: ["lv1", "lv2", "er1", "er2", "tc1", "tc2"], only: ["rev"], falloff: 1.3, dither: .4, ...(calm ? {} : { rise: [1.3, 1.9], pulse: .12, pulseK: 3 }) },
    smokeOf(calm, "floorMist", [0, 280, W, 40], { scale: [40, 9], ramp: ["st1", "st2", "ws1", "st3"], dither: .15, threshold: .52, profile: [0, .6, 1], light: [0, -1], lit: .5, speed: [-3, 0], warpSpeed: [1, 1], seed: 6147 }),
    { kind: "particles", area: [50, 170, 80, 80], count: calm ? 10 : 46, drift: [0, -90], wobble: 6, bob: 2, ramp: ["lv1", "lv2", "lv3", "tc3"], cycles: 2, spread: 2, seed: 6148 },
    { kind: "particles", area: [0, 60, W, 220], count: calm ? 6 : 18, drift: [10, -30], wobble: 4, bob: 1, ramp: ["er1", "tc1", "lv2"], cycles: 1, spread: 2, seed: 6149 },
  ] };
}
export function* gateRevenantSequenceGen(calm) {
  const bd = yield* chamberBackdrop(), T = REVENANT_SCENE.shots;
  const gate = chamberScene("revGate", bd, calm); yield;
  const torch = yield* torchScene(calm);
  // the wraith coming through the gate, small and half-there, drifting toward us without hurry
  const small = yield* poseSprite((p) => paintRevenant(p, 96, 92, 50, 86, 58, { ...REV_LIGHT, keyK: .4 }, 6150), calm ? { drift: [{ hem: .3 }] } : { drift: [{ hem: 0 }, { hem: .25 }, { hem: .5 }, { hem: .75 }] }, [50, 86], 3);
  const WK = calm ? [{ t: 0, x: GATE.cx, y: 262, scale: 1.15, alpha: .8 }] : keysOf([[0, GATE.cx, 232, { scale: .5, alpha: 0 }], [.6, GATE.cx, 233, { scale: .55, alpha: .6 }], [1.6, GATE.cx - 2, 246, { scale: .82, alpha: .9 }], [2.4, null, null, { alpha: 1 }], [3.3, GATE.cx - 6, 270, { scale: 1.25 }]]);
  const wraith = [{ id: "wraith", kind: "image", sprite: small, keys: WK, area: [0, 100, W0, 200] }, { kind: "glow", x: GATE.cx, y: 214, r: 60, squash: 1, tint: "gv3", amounts: [.15, .3], into: ["sh0", "sh1", "sh2", "pl0", "pl1", "pl2", "gv1", "gv2", "bn1"], only: ["wraith"], falloff: 1.4 }];
  const through = chamberScene("revThrough", bd, calm, { wraith, gutter: true });
  const loom = yield* loomScene(calm);
  return seqOf("gateRevenant", REVENANT_SCENE.title, { gate, torch, through, loom }, [
    { scene: "gate", duration: T.gate, transition: { kind: "fade", duration: 700 }, key: calm ? 1800 : 2000 },
    { scene: "torch", duration: T.torch, key: calm ? 500 : 700 },
    { scene: "through", duration: T.through, key: calm ? 2500 : 2900 },
    { scene: "loom", duration: T.loom, key: calm ? 2600 : 2900, ...(calm ? {} : { camera: { from: [0, 0], to: [0, 0], shake: 1.2, shakeAt: [1300, 1700] } }), captions: [nameCaption(REVENANT_SCENE.title, [1900, T.loom], 300)] },
  ], { color: "tx", shadow: "ink" });
}

// ================================================================== the Hollow Marshal
// renderer.ts actor() and the Close View's hollowMarshal: a squat, broad sentry in wine-red armour (#78434a over #332429), a
// crested helm with a brass visor frame round a dark slit and two brass crest tines, a brass gorget, iron tassets, a cape,
// armoured legs bent at the knee, and a brass halberd (#b99b68) carried at guard: the shaft up and forward from the fist, a leaf
// blade and a back axe. "A guardian of a crossing that no longer leads anywhere. It keeps its post all the same."
export const MARSHAL_PALETTE = f({
  ink: "#05060b", sk0: "#080c1a", sk1: "#0f1628", sk2: "#17223a", sk3: "#24334f", sk4: "#36486a", sk5: "#536888",
  mn0: "#8c98b4", mn1: "#c4cede", mn2: "#eef2f8",
  rk0: "#0b0d15", rk1: "#151a26", rk2: "#212838", rk3: "#323a4c", rk4: "#4a5266", rk5: "#6c7286",
  fg0: "#1c2538", fg1: "#2c3850", fg2: "#46546e", fg3: "#6a7890",
  ar0: "#1c1216", ar1: "#332429", ar2: "#55313a", ar3: "#78434a", ar4: "#a2606a",
  br0: "#4a3a20", br1: "#86703f", br2: "#b99b68", br3: "#e8d2a0",
  ir0: "#16181e", ir1: "#2c3038", ir2: "#4a505c", ir3: "#7a8290",
  fi0: "#7a2c0e", fi1: "#d0661e", fi2: "#ffb040", fi3: "#fff0b8", tx: "#f0ecf4",
});
export const MARSHAL_SCENE = f({ shots: f({ post: 3600, guard: 4600 }), title: "The Hollow Marshal" });
const MARSHAL_MATS = f({
  plate: { ramp: ["ink", "ar0", "ar1", "ar2", "ar3", "ar4"], tex: "metal", texK: .15, rim: "mn0", rimDither: false, dither: .12 },
  plateD: { ramp: ["ink", "ink", "ar0", "ar1", "ar2", "ar3"], tex: "metal", texK: .15, rim: "mn0", rimDither: false, dither: .12 },
  mail: { ramp: ["ink", "ir0", "ir1", "ir2", "ir3"], tex: "scales", texK: .6, rim: "mn0", rimDither: false, dither: .12 },
  cape: { ramp: ["ink", "ink", "ink", "ar0", "ar1"], tex: "soft", texK: .3, rim: "mn0", rimDither: false, dither: .12 },
  brass: { ramp: ["ink", "br0", "br1", "br2", "br3"], tex: "metal", texK: .2, spec: .06, glint: "fi3", rim: "br3", dither: .12 },
  iron: { ramp: ["ink", "ir0", "ir1", "ir2", "ir3"], tex: "metal", texK: .2, rim: "mn0", rimDither: false, dither: .12 },
  slit: { ramp: ["ink", "ink", "ar0"] },
  eye: { ramp: ["fi1", "fi2", "fi3"], emit: .8 },
  blade: { ramp: ["ink", "br0", "br1", "br2", "br3"], spec: .02, glint: "fi3", rim: "br3", dither: .1 },
});
// Its parts at the feet's middle (o), K pixels a unit (about 170 units to the crest's tines): a weathered warden-knight in
// wine-red plate over dark mail, standing its guard. One figure: mail body and limbs one sculpt, the plates laid over it so their
// edges read (breastplate with a ridge, faulds and tassets, layered pauldrons edged in brass, couters, cuisses, poleyns, greaves,
// sabatons), a brass gorget, the crested helm with its brass visor frame round the dark slit and two brass crest tines, a cape
// from the shoulders to the ground, and the halberd planted at its side (a leaf blade, a back axe, a hook), levelled by `lev`.
function marshalParts({ lev = 0, cape = 0, head = 0 }, o, K) {
  const R = sculptRig(o, K), sw = Math.sin(cape * Math.PI * 2) * 3, hx = head * 2.5;
  // the cape behind, from the shoulders to the ground, stirring, its hem ragged
  R.mem([[-20, -118], [-30, -100], [-34 + sw, -60], [-36 + sw, -16], [-31 + sw, -4], [-25 + sw, -8], [-19, -2], [-12, -7], [0, -4], [12, -8], [19, -3], [27 + sw * .6, -6], [32 + sw * .6, -40], [30, -100], [20, -118]], -16, "cape", { hub: [0, -120], fold: .5, folds: 7, foldPhase: cape * 2 });
  // legs: mail under, plate over (cuisse, poleyn, greave, sabaton); planted a little apart, the knees just bent
  for (const [s, z, m] of [[-1, -4, "plateD"], [1, 4, "plate"]]) {
    const hip = [s * 10, -72], kn = [s * 13, -40], an = [s * 14, -8];
    R.tube([[hip[0], hip[1], 7.5, z], [kn[0], kn[1], 4.6, z + 3], [an[0], an[1], 3.2, z]], "mail", 1);
    R.c([hip[0], hip[1] + 2], [kn[0], kn[1] - 4], 8, 5.4, m, 0, z + 3, z + 6);
    R.c([kn[0], kn[1] + 4], [an[0], an[1] - 2], 5.2, 3.4, m, 0, z + 6, z + 3); R.c([kn[0], kn[1] + 8], [kn[0] + s * .5, kn[1] + 16], 5.6, 4.6, m, 0, z + 7, z + 6);
    R.e([kn[0] + s * .5, kn[1], z + 9], [5.4, 5, 4], m, 0, 0); R.e([kn[0] + s * 3.6, kn[1] + 1, z + 7], [2.6, 3.6, 2], m, s * .4, 0);
    R.e([an[0] + 2, -3, z + 4], [7.5, 3.4, 6], "iron", 0, 0); R.c([an[0] + 2, -4, z + 9], [an[0] + 7, -2, z + 10], 2.4, 1.2, "iron", 0);
  }
  // the trunk: mail under a breastplate with its ridge, faulds, two tassets over the thighs, a belt
  R.e([0, -84, 0], [16, 12, 12], "mail", 0, 1); R.e([0, -104, 0], [21, 16, 14], "mail", 0, 1);
  R.e([0, -103, 4], [19, 16, 13], "plate", 0, 0); R.c([0, -117, 17], [0, -90, 16], 1.3, 1.3, "plate", 0);
  for (let i = 0; i < 3; i++) R.e([0, -88 + i * 5.5, 5 - i], [18 - i, 3.6, 12], i % 2 ? "plateD" : "plate", 0, 0);
  R.c([-16, -91, 12], [16, -91, 12], 1.6, 1.6, "brass", 0);
  for (const s of [-1, 1]) { R.e([s * 11, -68, 9], [8.6, 9.5, 3.5], s < 0 ? "plateD" : "plate", s * .12, 0); R.c([s * 11 - 7, -60, 12], [s * 11 + 7, -60, 12], .8, .8, "brass", 0); }
  // the gorget, brass, round the neck
  R.e([0, -121, 2], [11, 4.6, 10], "brass", 0, 0);
  // pauldrons: three lames each, edged in brass, the near (halberd) one forward
  for (const [s, z] of [[-1, -2], [1, 4]]) for (let i = 0; i < 3; i++) { const c = [s * (22 + i * 2), -114 + i * 6.5, z + 6 - i], r = [13 - i * 1.5, 8 - i, 11 - i];
    R.e(c, r, s < 0 ? "plateD" : "plate", s * .35, 0); R.c([c[0] - r[0] * .8, c[1] + r[1] * .6, c[2] + r[2] * .6], [c[0] + r[0] * .8, c[1] + r[1] * .7, c[2] + r[2] * .6], .8, .8, "brass", 0); }
  // the free arm hanging, mail with a couter and vambrace, a gauntlet; the halberd arm bent to the fist on the shaft
  R.tube([[-26, -106, 6.5, -4], [-31, -84, 5.4, -3], [-29, -64, 4.6, 0]], "mail", 1);
  R.c([-26, -104], [-30, -88], 6.4, 5.2, "plateD", 0, -1, 1); R.e([-31, -84, 3], [5, 5, 4], "plateD", 0, 0); R.c([-31, -80], [-29, -66], 5, 4.6, "plateD", 0, 2, 3);
  R.e([-28, -60, 3], [5, 6, 5], "iron", 0, 0);
  const fist = [33, -78];
  R.tube([[26, -106, 6.5, 8], [35, -90, 5.4, 12], [fist[0], fist[1] + 3, 4.6, 16]], "mail", 1);
  R.c([27, -104], [34, -92], 6.4, 5.2, "plate", 0, 9, 13); R.e([35, -90, 16], [5, 5, 4], "plate", 0, 0); R.e([fist[0], fist[1], 19], [5.4, 5.6, 5], "iron", 0, 0);
  // the helm: a rounded skull, the face plate forward of it, the brass frame round the slit, a crest ridge, two crest tines
  R.e([hx, -134, 0], [12, 13.5, 12], "plateD", 0, 0); R.e([hx + .5, -130, 5], [10.5, 10.5, 9], "plate", 0, 0);
  R.c([hx, -147, 2], [hx, -131, 12], 2.2, 1.6, "plate", 0);
  R.box([hx + .5, -132, 13], [6.4, 2, 1], "brass", 0, .5); R.box([hx + .5, -132, 14.2], [5, .8, .6], "slit", 0, .2);
  for (const s of [-1, 1]) { const b = [hx + s * 6, -141]; R.c([b[0], b[1], 2], [b[0] + s * 3, b[1] - 12, 0], 2.6, 1.6, "brass", 0); R.c([b[0] + s * 3, b[1] - 12, 0], [b[0] + s * 2, b[1] - 24, -2], 1.6, .3, "brass", 0); }
  // the halberd: a long iron shaft through the fist, at guard upright and planted; levelled, swung down toward the viewer
  // (levelled, it points across the body and toward the viewer: foreshortened along its length)
  const a = -Math.PI / 2 + .06 - lev * 2.15, fs = 1 - .36 * lev, dx = Math.cos(a) * fs, dy = Math.sin(a) * fs, at = (k, n = 0) => [fist[0] + dx * k - Math.sin(a) * n, fist[1] + dy * k + Math.cos(a) * n];
  const z = 20 + lev * 14;
  R.c([...at(-76), z - 2], [...at(116), z], 1.7, 1.5, "iron", 0);
  R.c([...at(92), z + 1], [...at(98), z + 1], 2.4, 2.4, "brass", 0); R.c([...at(-76), z - 2], [...at(-70), z - 2], 2, 2, "brass", 0);
  R.mem([at(114, -3.4), at(126, -4), at(146), at(126, 4), at(114, 3.4)], z + 1, "blade", { veins: [[...at(116), ...at(142)]], veinW: .7 });
  R.mem([at(98, 1.5), at(116, 1.5), at(122, 17), at(108, 20), at(96, 15)], z + 1, "blade", { veins: [[...at(100, 2), ...at(114, 17)]], veinW: .6 });
  R.mem([at(102, -1.5), at(108, -1.5), at(106, -12), at(103, -8)], z + 1, "blade");
  return R.P;
}
const MARSHAL_LIGHT = f({ key: [.6, .1, .8], keyK: .5, amb: .03, fill: .06, wrap: .25, gamma: 1.4, rim: [-.35, -1], rimK: 1.15, outline: "ink", edgeRim: false, rough: 0, line: 3 });
const FIRE_INTO = ["rk1", "rk2", "rk3", "rk4", "ar1", "ar2", "ar3", "ar4", "br1", "br2", "br3", "ir1", "ir2", "ir3", "fi1", "fi2", "fg1", "fg2"];
function* marshalPost(calm) {
  const W = W0, H = H0, g = blank(W, H);
  // far cliffs across the chasm, pale with distance; the causeway running out over the fog and ending in the air
  paintRock(g, W, H, [[-4, 150], [30, 132], [56, 140], [80, 120], [118, 134], [150, 116], [W + 4, 128], [W + 4, 214], [-4, 214]], { cell: 15, stretch: [1.3, 1], value: .26, gain: .3, facetK: .05, grain: .02, dither: .12, crack: .04, slope: .35, ramp: ["sk2", "sk3", "sk4", "sk5"], key: [-.5, -.6, .5], lip: "mn0", lipW: 1, lipMin: .5, seed: 6211 }); yield;
  const cw = [[-4, 300], [-4, 262], [40, 236], [74, 214], [98, 202], [110, 200], [116, 206], [112, 212], [104, 214], [92, 230], [70, 254], [40, 292], [30, 330]];
  paintRock(g, W, H, cw, { cell: 6, stretch: [2.2, .55], value: .1, gain: .6, grain: .03, dither: .3, crack: .2, ledge: 2, lipW: 1, lipMin: .3, ramp: ["ink", "rk0", "rk1", "rk2", "rk3", "rk4"], key: [.5, -.7, .5], lip: "mn0", seed: 6212 }); yield;
  // the broken arches under it, and the near cliff edge we stand on
  paintRock(g, W, H, [[-4, 270], [20, 262], [28, 330], [-4, 330]], { cell: 7, stretch: [.7, 1.6], value: -.05, gain: .4, ramp: ["ink", "rk0", "rk1", "rk2"], key: [.6, -.4, .5], lip: "rk3", lipW: 1, lipMin: .5, seed: 6213 });
  const fg = blank(W, H);
  paintRock(fg, W, H, [[110, H + 4], [124, 296], [150, 284], [176, 290], [W + 4, 282], [W + 4, H + 4]], { cell: 9, stretch: [1.2, 1], value: -.08, gain: .4, ramp: ["ink", "ink", "rk0", "rk1", "rk2"], key: [-.6, -.6, .4], lip: "rk3", lipW: 1, lipMin: .5, seed: 6214 }); yield;
  // the Marshal at the causeway's broken end, small, its brazier beside it
  const m = paintBody(marshalParts({ cape: .2 }, [20, 58], .34), { w: 50, h: 64, mats: MARSHAL_MATS, light: { ...MARSHAL_LIGHT, keyK: .4, rimK: 2.2 }, seed: 6215 }); stamp(g, W, H, m, 102 - 20, 203 - 58);
  for (let y = 196; y < 203; y++) { g[y * W + 116] = "ir1"; g[y * W + 117] = "ir2"; } for (let i = -2; i <= 2; i++) g[196 * W + 116 + i] = "ir2";
  yield;
  const sc = { id: "marshalPost", w: W, h: H, period: 8, still: .3, seed: 6210, palette: MARSHAL_PALETTE, layers: [
    { id: "sky", kind: "sky", stops: [[0, "sk0"], [60, "sk1"], [110, "sk2"], [150, "sk3"], [190, "sk4"]] },
    { id: "stars", kind: "stars", area: [0, 0, W, 110], count: 50, ramp: ["sk3", "sk5", "mn1"], twinkle: calm ? 0 : .4, dim: 2.2, seed: 6216 },
    { id: "moon", kind: "disc", x: 120, y: 150, r: 26, ramp: ["mn0", "mn1", "mn2"], light: [-.3, -.6], texture: .2 },
    { kind: "glow", x: 120, y: 150, r: 54, tint: "mn0", amounts: [.12, .24, .36], into: ["sk1", "sk2", "sk3", "sk4", "sk5", "mn0"], only: ["sky"], falloff: 1.4, dither: .4 },
    smokeOf(calm, "cloud", [0, 90, W, 90], { scale: [50, 14], ramp: ["sk1", "sk2", "sk3"], rim: "mn0", rimAt: .45, threshold: .58, profile: [0, .5, 1], light: [0, 1], lit: .6, speed: [1, 0], seed: 6217 }),
    gridSprite("land", g, W, H),
    smokeOf(calm, "chasm", [0, 200, W, 120], { scale: [46, 12], ramp: ["fg0", "fg1", "fg2", "fg3"], threshold: .44, profile: [0, .6, 1], light: [0, -1], lit: .6, speed: [-2, 0], warpSpeed: [1, 1], seed: 6218 }),
    { kind: "glow", x: 116, y: 194, r: 30, squash: 1, tint: "fi2", amounts: [.15, .3, .45], into: FIRE_INTO, falloff: 1.4, ...(calm ? {} : { flicker: .15 }) },
    { id: "fire", kind: "vector", area: [108, 180, 18, 18], view: { x: 0, y: 0, scale: 1, squash: 1, up: 0 }, shapes: flame(116, 196, .5, calm, 0, null, 0, ["fi1", "fi2", "fi3"]) },
    smokeOf(calm, "mistNear", [0, 250, W, 70], { scale: [40, 10], ramp: ["fg0", "fg1", "fg2"], threshold: .56, profile: [0, .5, 1], light: [0, -1], lit: .5, speed: [-3, 0], warpSpeed: [1, -1], seed: 6219 }),
    gridSprite("near", fg, W, H),
    { kind: "particles", area: [100, 170, 40, 30], count: calm ? 0 : 10, drift: [6, -26], wobble: 2, bob: 1, ramp: ["fi0", "fi1", "fi2"], cycles: 1, spread: 2, seed: 6220 },
  ] };
  return sc;
}
function* marshalGuard(calm) {
  const W = W0, H = H0, g = blank(W, H);
  // low on the causeway: its worn paving running at us, its broken end past the Marshal, fog boiling up out of the chasm
  paintRock(g, W, H, [[-4, 262], [60, 250], [130, 252], [W + 4, 258], [W + 4, H + 4], [-4, H + 4]], { cell: 12, stretch: [2.2, .55], value: .08, gain: .6, grain: .03, dither: .3, crack: .2, ledge: 2, lipW: 1, lipMin: .3, ramp: ["ink", "rk0", "rk1", "rk2", "rk3", "rk4"], key: [.6, -.7, .5], lip: "mn0", seed: 6231 }); yield;
  const o = [84, 262], K = 1.08;
  const poses = calm ? { lev: [{ lev: 1, cape: .3, head: 1 }] } : { guard: [{ cape: 0 }, { cape: .33 }, { cape: .66 }], turn: [{ cape: .2, head: 1 }], lower: [{ lev: .5, cape: .3, head: 1 }], lev: [{ lev: 1, cape: .4, head: 1 }] };
  const spr = yield* poseSprite((p) => paintBody(marshalParts(p, o, K), { w: W, h: 268, mats: MARSHAL_MATS, light: MARSHAL_LIGHT, seed: 6232 }), poses, [o[0], o[1]], 3);
  const MK = calm ? [{ t: 0, x: 84, y: 282, pose: "lev" }] : keysOf([[0, 84, 284, { pose: "guard" }], [1.8, null, null, { pose: "turn" }], [2.4, null, null, { pose: "lower" }], [2.65, null, null, { pose: "lev" }], [4.6, 84, 282]]);
  const sc = { id: "marshalGuard", w: W, h: H, period: 8, still: .3, seed: 6230, palette: MARSHAL_PALETTE, layers: [
    { id: "sky", kind: "sky", stops: [[0, "sk0"], [80, "sk1"], [150, "sk2"], [210, "sk3"], [250, "sk4"]] },
    { id: "moon", kind: "disc", x: 90, y: 104, r: 34, ramp: ["mn0", "mn1", "mn2"], light: [-.3, -.6], texture: .2 },
    { kind: "glow", x: 90, y: 104, r: 110, tint: "mn0", amounts: [.12, .24, .36], into: ["sk1", "sk2", "sk3", "sk4", "sk5", "mn0"], only: ["sky"], falloff: 1.4 },
    smokeOf(calm, "cloud", [0, 120, W, 110], { scale: [50, 16], ramp: ["sk1", "sk2", "sk3"], rim: "mn0", rimAt: .45, threshold: .56, profile: [0, .5, 1], light: [-.4, 1], lit: .6, speed: [1, 0], seed: 6233 }),
    smokeOf(calm, "chasm", [0, 200, W, 70], { scale: [40, 12], ramp: ["fg0", "fg1", "fg2", "fg3"], threshold: .46, profile: [0, .6, 1], light: [0, -1], lit: .6, speed: [-2, 0], warpSpeed: [1, 1], seed: 6234 }),
    gridSprite("road", g, W, H),
    { id: "marshal", kind: "image", sprite: spr, keys: MK, area: [0, 0, W, H] },
    { kind: "glow", x: 160, y: 250, r: 80, squash: 1, tint: "fi2", amounts: [.1, .2, .3], into: FIRE_INTO, falloff: 1.5, dither: .4, ...(calm ? {} : { flicker: .12 }) },
    smokeOf(calm, "mist", [0, 268, W, 52], { scale: [40, 10], ramp: ["fg0", "fg1", "fg2"], dither: .15, threshold: .56, profile: [0, .5, 1], light: [0, -1], lit: .5, speed: [-3, 0], warpSpeed: [1, -1], seed: 6235 }),
    { kind: "particles", area: [100, 160, 80, 110], count: calm ? 0 : 18, drift: [-14, -36], wobble: 3, bob: 1, ramp: ["fi0", "fi1", "fi2"], cycles: 1, spread: 2, seed: 6236 },
  ] };
  return sc;
}
export function* hollowMarshalSequenceGen(calm) {
  const post = yield* marshalPost(calm), guard = yield* marshalGuard(calm), T = MARSHAL_SCENE.shots;
  return seqOf("hollowMarshal", MARSHAL_SCENE.title, { post, guard }, [
    { scene: "post", duration: T.post, transition: { kind: "fade", duration: 700 }, key: calm ? 2400 : 2600 },
    { scene: "guard", duration: T.guard, key: calm ? 3400 : 3600, captions: [nameCaption(MARSHAL_SCENE.title, [2200, T.guard], 300)] },
  ], { color: "tx", shadow: "ink" });
}

// ================================================================== the Rift Colossus
// renderer.ts actor(): a maroon block body (#713841 over #2b2022), one huge raised right arm, a smaller off arm, a small dark
// head (#22191a) with a copper eye (#c18352). "Something too large for any one room, gathered into a body because a body was the
// only shape the room could hold." / "Where it fell the floor is level." Painted as one fused mass of rift-stone, the seams where
// it was gathered glowing faintly copper, filling a hall too small for it.
export const COLOSSUS_PALETTE = f({
  ink: "#050407", h0: "#0b0a10", h1: "#14121b", h2: "#1f1c28", h3: "#2e2a38", h4: "#433e4e", h5: "#5e5868",
  w0: "#2a3450", w1: "#4a5a7e", w2: "#8a9cbc", w3: "#d6e2f0",
  r0: "#160e11", r1: "#2b2022", r2: "#4a2a31", r3: "#713841", r4: "#9a5658", r5: "#c07a6e",
  hd0: "#100b0c", hd1: "#22191a", hd2: "#3a2a2a",
  c0: "#6a3a1e", c1: "#c18352", c2: "#f2c48a", c3: "#fff0d0",
  d0: "#3a3440", d1: "#6a6270", d2: "#9a92a0", tx: "#f2ece8",
});
export const COLOSSUS_SCENE = f({ dur: 7800, title: "The Rift Colossus" });
// Refinement (2026-12-31): one massive stone giant in big hewn planes (the painter's `facet`), not cobbles; the rim only on the
// edges that face the window, and quieter.
const COLOSSUS_MATS = f({
  hide: { ramp: ["ink", "r0", "r1", "r2", "r3", "r4"], tex: "soft", texK: .2, facet: 28, facetTilt: .12, rim: "w1", rimDither: false, dither: .1 },
  far: { ramp: ["ink", "ink", "r0", "r1", "r2", "r3"], tex: "soft", texK: .2, facet: 24, facetTilt: .12, rim: "w0", rimDither: false, dither: .1 },
  plate: { ramp: ["ink", "r1", "r2", "r3", "r4", "r5"], tex: "soft", texK: .2, facet: 32, facetTilt: .12, rim: "w1", rimDither: false, dither: .1 },
  head: { ramp: ["ink", "hd0", "hd1", "hd2"], tex: "soft", texK: .2, facet: 12, facetTilt: .1, rim: "w0", rimDither: false, dither: .1 },
  seam: { ramp: ["c0", "c1", "c2"], emit: .6, dither: .2 },
  eye: { ramp: ["c1", "c2", "c3"], emit: 1, spec: .3, glint: "c3" },
});
// arm: 0 low, 1 raised high, 2 brought down to the floor. Feet on y 0, about 250 units to the shoulders' crown.
function colossusParts({ arm = 0 }, o, K) {
  const R = sculptRig(o, K), lerp = (a, b, k) => a + (b - a) * k;
  const up = arm <= 1 ? arm : 0, slam = arm > 1 ? 1 : 0, lean = slam * 8;
  // pillar legs, short and massive, planted wide; feet like fallen blocks
  for (const [s, m, z] of [[-1, "far", -10], [1, "hide", 10]]) { R.tube([[s * 26, -92, 24, z], [s * 32, -48, 20, z + 4], [s * 34, -14, 17, z]], m, 1); R.e([s * 36 + 4, -9, z + 6], [23, 10, 20], m, 0, 1); }
  // the off arm, smaller, hanging forward, its hand half-closed
  R.tube([[-48 + lean, -196, 20, -8], [-64 + lean, -150, 15, -6], [-60 + lean, -108, 12, -2]], "far", 1); R.e([-60 + lean, -96, 0], [13, 14, 12], "far", .2, 1);
  // one mass: hips, a waist, the chest a great wedge widening to the shoulders, a ridge of stone the head sinks into
  R.e([0, -104, 0], [36, 24, 26], "hide", 0, 1); R.e([2, -130, 2], [38, 24, 26], "hide", 0, 1);
  R.e([4 + lean * .5, -168, 4], [60, 40, 34], "plate", 0, 1); R.e([8 + lean, -200, 0], [68, 24, 32], "plate", 0, 1);
  R.e([-38 + lean, -196, 4], [26, 22, 24], "plate", -.3, 1);
  // the head, small and dark, sunk forward between the shoulders; one copper eye
  R.e([-6 + lean, -214, 22], [15, 13, 15], "head", 0, 2); R.e([-4 + lean, -207, 30], [12, 7, 10], "head", 0, 2);
  R.e([-1 + lean, -215, 36], [3.4, 2.4, 3], "eye", 0, 0);
  // the great right arm: a shoulder boulder, the upper arm, the forearm, a fist like a fallen block
  const sh = [62 + lean, -196], el = slam ? [104, -122] : [lerp(98, 112, up), lerp(-128, -236, up)], fi = slam ? [98, -26] : [lerp(88, 98, up), lerp(-62, -244, up)];
  R.e([sh[0], sh[1], 12], [36, 32, 30], "plate", 0, 1);
  R.tube([[sh[0] + 6, sh[1] + 8, 30, 18], [el[0], el[1], 25, 22], [fi[0], fi[1], 23, 26]], "hide", 1);
  R.e([fi[0], fi[1] + (up > .5 ? -8 : 8), 30], [30, 27, 26], "plate", up * .3, 1);
  return R.P;
}
function* colossusScene(calm) {
  const W = W0, H = H0, g = blank(W, H), D = COLOSSUS_SCENE.dur / 1000;
  // the hall: a tall window of cold light behind, pillars receding, a ribbed vault close overhead, a flagged floor
  paintRock(g, W, H, [[-4, -4], [W + 4, -4], [W + 4, 284], [-4, 284]], { cell: 8, stretch: [1.8, .8], value: .05, gain: .5, grain: .03, dither: .25, crack: .16, ledge: 3, lipW: 1, lipMin: .45, ramp: ["ink", "h0", "h1", "h2", "h3"], key: [0, .3, .8], lip: "h4", seed: 6311 }); yield;
  const win = [[58, 280], [58, 120], [64, 92], [76, 74], [90, 66], [104, 74], [116, 92], [122, 120], [122, 280]];
  paintBand(g, W, H, win, ["w3", "w2", "w1", "w0"], 70, 280, { tx: 6, ty: 10, grain: .15, seed: 6312 });
  for (let x = 58; x <= 122; x++) for (const y of [140, 200, 250]) if (g[y * W + x] && g[y * W + x][0] === "w") g[y * W + x] = "h1";
  for (const x of [74, 90, 106]) for (let y = 70; y < 280; y++) if (g[y * W + x] && g[y * W + x][0] === "w") g[y * W + x] = "h1";
  yield;
  for (const [x0, x1, s] of [[-4, 30, 1], [150, W + 4, -1]]) paintRock(g, W, H, [[x0, -4], [x1, -4], [x1, 300], [x0, 300]], { cell: 9, stretch: [.6, 1.8], value: -.04, gain: .45, ramp: ["ink", "ink", "h0", "h1", "h2"], key: [s, -.2, .5], lip: "h3", lipW: 1, lipMin: .5, seed: 6313 + x0 });
  paintRock(g, W, H, [[-4, 276], [W + 4, 276], [W + 4, H + 4], [-4, H + 4]], { cell: 12, stretch: [2.4, .5], value: .08, gain: .55, ramp: ["ink", "h0", "h1", "h2", "h3", "h4"], key: [0, -.7, .5], lip: "w1", lipW: 1, lipMin: .4, seed: 6315 }); yield;
  const o = [72, 266], K = .82, light = { key: [-.5, -.45, .7], keyK: .6, amb: .02, fill: .04, wrap: .15, gamma: 1.7, rim: [-.1, -1], rimK: 1.3, outline: "ink", edgeRim: false, rough: 0, line: 9 };
  const poses = calm ? { slam: [{ arm: 2 }] } : { low: [{ arm: 0 }], rise: [{ arm: .5 }], high: [{ arm: 1 }], slam: [{ arm: 2 }] };
  const spr = yield* poseSprite((p) => paintBody(colossusParts(p, o, K), { w: W, h: 268, mats: COLOSSUS_MATS, light, seed: 6316 }), poses, o, 2);
  const CK = calm ? [{ t: 0, x: 72, y: 296, pose: "slam" }] : keysOf([[0, 72, 298, { pose: "low" }], [2.2, null, null, { pose: "rise" }], [2.8, null, null, { pose: "high" }], [4.0, null, null, { pose: "slam" }], [4.0, 72, 298], [4.2, 72, 296]]);
  const sc = { id: "colossusHall", w: W, h: H, period: 8, still: .3, seed: 6310, palette: COLOSSUS_PALETTE, layers: [
    gridSprite("hall", g, W, H),
    smokeOf(calm, "haze", [40, 60, 100, 220], { scale: [30, 20], ramp: ["w0", "w1", "w2"], threshold: .56, profile: [0, .5, 1], light: [0, -1], lit: .5, speed: [0, 2], warpSpeed: [1, -1], seed: 6317 }),
    { id: "colossus", kind: "image", sprite: spr, keys: CK, area: [0, 0, W, H] },
    { kind: "glow", x: 70, y: 82, r: 22, squash: 1, tint: "c1", only: ["colossus"], amounts: [.15, .3, .45], into: ["r1", "r2", "r3", "r4", "hd1", "hd2", "c0", "c1", "c2", "h1", "h2"], falloff: 1.4, ...(calm ? {} : { rise: [1.0, 1.8] }) },
    smokeOf(calm, "floorDust", [0, 250, W, 70], { scale: [40, 10], ramp: ["h1", "h2", "d0", "d1"], threshold: .54, profile: [0, .6, 1], light: [0, -1], lit: .5, speed: [-2, 0], warpSpeed: [1, 1], seed: 6318 }),
    { kind: "particles", area: [10, 0, 160, 120], count: calm ? 12 : 40, drift: [2, 120], wobble: 2, bob: 1, ramp: ["d0", "d1", "d2"], cycles: 1, spread: 2, seed: 6319 },
    ...(calm ? [] : [{ id: "impact", kind: "vector", area: [0, 220, W, 100], view: { x: 0, y: 0, scale: 1, squash: 1, up: 0 }, shapes: Array.from({ length: 6 }, (_, i) => ({ shape: "circle", x: 140 + (i - 3) * 4, y: 300 - i % 2 * 3, r: 0, dots: 9 + i, stroke: ["d1", "d2", "c1"][i % 3], keys: [{ t: 0, alpha: 0, r: 0 }, { t: 3.99, alpha: 0, r: 0 }, { t: 4.0, alpha: 1, r: 2 }, { t: 4.7 + i * .05, alpha: 0, r: 22 + i * 4 }] })) }]),
  ] };
  return seqOf("riftColossus", COLOSSUS_SCENE.title, { sc }, [{ scene: "sc", duration: COLOSSUS_SCENE.dur, transition: { kind: "fade", duration: 800 }, key: calm ? 5200 : 5600,
    ...(calm ? {} : { camera: { from: [0, 0], to: [0, 0], shake: 2, shakeAt: [4000, 4600] } }), captions: [nameCaption(COLOSSUS_SCENE.title, [D * 1000 - 3000, D * 1000], 300)] }], { color: "tx", shadow: "ink" });
}
export const riftColossusSequenceGen = colossusScene;

// ================================================================== a Fracture Warden (the thunderhorn's body)
// game.ts tickFractureWarden: "The fracture tears wide open. A Fracture Warden steps through": a creature of the area's sort
// grown huge (fractured.ts FRACTURE_WARDEN.bodies). Painted as the thunderhorn (monster-render.ts, "The Battering Ram"): a
// shaggy brown beast (#6d5a4c over #251d18) with dark stripes down its back, a heavy head held low, great curled horns
// (#fff1c2 shading to #5c4a2e), a gold eye and a gold thunder mark on the brow (#ffd25a) that blazes as it winds up.
export const WARDEN_PALETTE = f({
  ink: "#060508", s0: "#120c1c", s1: "#26163a", s2: "#4a2448", s3: "#7c3a4a", s4: "#c0604a", s5: "#f0a060",
  m0: "#1e1626", m1: "#34223a", m2: "#523448", m3: "#7a4a52",
  g0: "#0c0a0e", g1: "#1a1418", g2: "#2c2224", g3: "#423230", g4: "#5e4838",
  fu0: "#1a1410", fu1: "#251d18", fu2: "#3e3128", fu3: "#6d5a4c", fu4: "#9a8470",
  hn0: "#3a2c1c", hn1: "#5c4a2e", hn2: "#a8936a", hn3: "#e8d8a8", hn4: "#fff1c2",
  gd0: "#8a5a14", gd1: "#ffd25a", gd2: "#fff4c0",
  rf0: "#5a3a8a", rf1: "#a070e0", rf2: "#e0c8ff", rf3: "#ffffff", tx: "#f6eef0",
});
export const WARDEN_SCENE = f({ dur: 8400, title: "The Fracture Warden" });
const WARDEN_MATS = f({
  fur: { ramp: ["ink", "fu0", "fu1", "fu2", "fu3", "fu4"], tex: "fur", texK: .18, facet: 5, facetTilt: .3, rim: "rf2", rimDither: false, dither: .12 },
  furFar: { ramp: ["ink", "ink", "fu0", "fu1", "fu2", "fu3"], tex: "fur", texK: .18, facet: 5, facetTilt: .3, rim: "rf1", rimDither: false, dither: .12 },
  stripe: { ramp: ["ink", "ink", "fu0", "fu1", "fu2"], tex: "soft", texK: .2, facet: 6, facetTilt: .35, rim: "rf1", rimDither: false, dither: .12 },
  horn: { ramp: ["hn0", "hn1", "hn2", "hn3", "hn4"], tex: "wrinkle", texK: .5, rim: "rf2", dither: .2 },
  hornFar: { ramp: ["ink", "hn0", "hn1", "hn2", "hn3"], tex: "wrinkle", texK: .6, rim: "rf1", dither: .2 },
  hoof: { ramp: ["ink", "g1", "g2", "g3"], rim: "rf1" },
  eye: { ramp: ["gd0", "gd1", "gd2"], emit: .9, spec: .3, glint: "gd2" },
  mark: { ramp: ["gd0", "gd1", "gd2"], emit: .7 },
});
// phase/walk: the gait; low: 0 head up, 1 horns lowered at the viewer.
function thunderhornParts({ phase = 0, walk = 0, low = 0 }, o, K) {
  const R = sculptRig(o, K), ph = phase * Math.PI * 2, sw = (p0) => Math.sin(ph + p0) * .32 * walk, lf = (p0) => Math.max(0, Math.cos(ph + p0)) * 5 * walk, bob = Math.abs(Math.sin(ph)) * 1.5 * walk;
  const leg = (top, J, rr, m, z, s, l) => { const pts = [top, ...J.map(([dx, dy]) => { const c = Math.cos(s), sn = Math.sin(s), x = dx * c - dy * sn, y = dx * sn + dy * c; return [top[0] + x, top[1] + y]; })]; pts[pts.length - 1][1] -= l; pts[pts.length - 2][1] -= l * .6;
    R.tube(pts.map((q, i) => [q[0], q[1], rr[i], z]), m, 1); const fo = pts[pts.length - 1]; R.e([fo[0] + 2, fo[1] + 1, z + 1], [5, 3, 4], "hoof", 0, 0); };
  // far legs, then the body, then the near legs: lean legs tapering to narrow fetlocks and hooves
  leg([30, -50 - bob], [[4, 22], [2, 46]], [9, 5, 3.6], "furFar", -10, sw(Math.PI), lf(Math.PI));
  leg([-38, -54 - bob], [[8, 20], [-2, 34], [0, 52]], [11, 6, 4, 3.6], "furFar", -10, sw(0), lf(0));
  // one shaggy mass: haunch, barrel, a high hump over the shoulders, a deep chest, the short tail
  R.e([-38, -62 - bob, 0], [26, 24, 22], "fur", 0, 1); R.e([-4, -64 - bob, 2], [34, 26, 24], "fur", 0, 1); R.e([28, -70 - bob, 4], [30, 30, 26], "fur", 0, 1);
  R.e([20, -92 - bob, 2], [26, 14, 20], "fur", -.15, 1); R.e([40, -50 - bob, 8], [20, 20, 20], "fur", 0, 1);
  R.tube([[-62, -70 - bob, 5, -2], [-70, -52 - bob, 2, -3]], "fur", 1);
  for (let i = 0; i < 7; i++) { const x = -44 + i * 11; R.c([x, -84 - bob + Math.abs(x - 14) * .1, 18], [x - 4, -70 - bob, 22], 2, 1.2, "stripe", 0); }
  // the neck down to the heavy head, a shaggy beard under it
  const hx = 76 + low * 8, hy = -56 - bob + low * 5;
  R.tube([[44, -66 - bob, 20, 8], [hx - 8, hy - 2, 14, 10]], "fur", 1);
  R.e([hx, hy, 10], [16, 13, 13], "fur", .3 * low, 1); R.e([hx + 12, hy + 8 + low * 2, 12], [10, 9, 10], "fur", .4, 1);
  R.e([hx - 6, hy + 10, 8], [12, 8, 10], "fur", .3, 1);
  // great curled horns: from the brow back, round, and forward to a point beside the eye (far one darker)
  const curl = (dx, z, mat) => sweptTail(R, [[hx - 2 + dx, hy - 10], [hx - 16 + dx, hy - 30], [hx - 38 + dx, hy - 28], [hx - 42 + dx, hy - 4], [hx - 28 + dx, hy + 12], [hx - 8 + dx, hy + 8], [hx + 6 + dx, hy - 4]], 10, 2, [[0, mat]], z, z + 2, 22, 3 + (mat === "horn" ? 0 : 1));
  curl(6, -2, "hornFar"); curl(0, 18, "horn");
  R.e([hx + 6, hy - 2, 22], [2.4, 1.8, 2], "eye", 0, 0);
  R.c([hx - 2, hy - 14, 22], [hx + 4, hy - 9, 23], 1.1, 1, "mark", 0); R.c([hx + 4, hy - 9, 23], [hx - 1, hy - 5, 23], 1.1, 1, "mark", 0);
  leg([40, -48 - bob], [[4, 22], [2, 46]], [10, 5.4, 4], "fur", 12, sw(0), lf(0));
  leg([-34, -52 - bob], [[8, 20], [-2, 34], [0, 50]], [12, 6.4, 4.4, 4], "fur", 12, sw(Math.PI), lf(Math.PI));
  return R.P;
}
function* wardenScene(calm) {
  const W = W0, H = H0, g = blank(W, H), D = WARDEN_SCENE.dur / 1000;
  // a shattered plain at dusk: far mesas, broken ground in slabs with shards lifting off it
  paintRock(g, W, H, [[-4, 196], [24, 180], [40, 186], [64, 170], [90, 176], [116, 164], [150, 178], [W + 4, 170], [W + 4, 214], [-4, 214]], { cell: 7, stretch: [1.6, .8], value: .3, gain: .4, ramp: ["m0", "m1", "m2", "m3"], key: [-.6, -.6, .5], lip: "s4", lipW: 1, lipMin: .5, seed: 6411 }); yield;
  paintRock(g, W, H, [[-4, 212], [40, 206], [90, 210], [140, 204], [W + 4, 210], [W + 4, H + 4], [-4, H + 4]], { cell: 10, stretch: [2.2, .6], value: .1, gain: .55, grain: .03, dither: .3, crack: .22, ledge: 3, lipW: 1, lipMin: .35, ramp: ["ink", "g0", "g1", "g2", "g3", "g4"], key: [-.5, -.7, .5], lip: "s4", seed: 6412 }); yield;
  for (const [x, y, r, s] of [[22, 150, 6, 1], [150, 132, 8, 2], [124, 170, 4, 3], [40, 118, 4, 4], [168, 196, 5, 5], [8, 230, 7, 6]]) paintRock(g, W, H, [[x - r, y], [x - r * .4, y - r * .8], [x + r, y - r * .3], [x + r * .6, y + r * .6], [x - r * .5, y + r * .7]], { cell: 3, value: .2, gain: .6, ramp: ["ink", "g1", "g2", "g3", "g4"], key: [-.5, -.7, .5], lip: "s5", lipW: 1, lipMin: .3, seed: 6413 + s });
  const fg = blank(W, H);
  paintRock(fg, W, H, [[-4, 280], [30, 270], [60, 284], [70, H + 4], [-4, H + 4]], { cell: 9, value: -.05, gain: .45, ramp: ["ink", "ink", "g0", "g1", "g2"], key: [.4, -.6, .5], lip: "rf0", lipW: 1, lipMin: .5, seed: 6419 });
  paintRock(fg, W, H, [[W + 4, 262], [150, 270], [128, 292], [120, H + 4], [W + 4, H + 4]], { cell: 9, value: -.05, gain: .45, ramp: ["ink", "ink", "g0", "g1", "g2"], key: [-.4, -.6, .5], lip: "rf0", lipW: 1, lipMin: .5, seed: 6420 }); yield;
  const o = [100, 136], K = .95, light = { key: [-.5, -.3, .8], keyK: .38, amb: .03, fill: .06, wrap: .25, gamma: 1.4, rim: [.6, -.8], rimK: 2.2, outline: "ink", edgeRim: false, rough: .03, line: 7 };
  const poses = calm ? { low: [{ low: 1 }] } : { walk: [0, .25, .5, .75].map((phase) => ({ phase, walk: 1 })), stand: [{}], low: [{ low: 1 }] };
  const spr = yield* poseSprite((p) => paintBody(thunderhornParts(p, o, K), { w: 200, h: 150, mats: WARDEN_MATS, light, seed: 6414 }), poses, o, 6);
  const BK = calm ? [{ t: 0, x: 104, y: 258, pose: "low", flip: true, scale: 1 }] : keysOf([[0, 96, 216, { pose: "walk", flip: true, alpha: 0, scale: .62 }], [1.5, 96, 216, { alpha: 0 }], [2.3, 98, 226, { alpha: 1, scale: .72 }], [4.6, 104, 256, { scale: .98 }], [4.62, null, null, { pose: "stand" }], [5.2, null, null, { pose: "low" }], [8.4, 104, 258, { scale: 1 }]]);
  // the tear: a ragged opening torn in the air, white-hot at its heart, violet toward its torn lips, a dark rim of broken air
  // round it and cracks running out from it; it opens from a split to its full height
  const TW = 70, TH2 = 176, tc = [35, 88], tearGrid = () => { const g2 = blank(TW, TH2), pts = [];
    for (let i = 0; i < 44; i++) { const a = i / 44 * Math.PI * 2, j = 1 + (ihm(i, 71) - .5) * .7 + (i % 5 === 0 ? .35 : 0), rx = 24 * j, ry = 74 * (.85 + .15 * j);
      pts.push([tc[0] + Math.cos(a) * rx * (.6 + .4 * Math.abs(Math.cos(a))), tc[1] + Math.sin(a) * ry]); }
    const inside = (x, y) => { let c = false; for (let i = 0, k = pts.length - 1; i < pts.length; k = i++) { const [xi, yi] = pts[i], [xk, yk] = pts[k]; if ((yi > y) !== (yk > y) && x < (xk - xi) * (y - yi) / (yk - yi) + xi) c = !c; } return c; };
    for (let y = 0; y < TH2; y++) for (let x = 0; x < TW; x++) { if (!inside(x + .5, y + .5)) continue; const d = Math.hypot((x - tc[0]) / 17, (y - tc[1]) / 68) + (ihm(x * 7 + y, 73) - .5) * .08;
      g2[y * TW + x] = d < .28 ? "rf3" : d < .5 ? "rf2" : d < .86 ? "rf1" : "rf0"; }
    const lip = []; for (let y = 1; y < TH2 - 1; y++) for (let x = 1; x < TW - 1; x++) { const p = y * TW + x; if (g2[p]) continue; if (g2[p - 1] || g2[p + 1] || g2[p - TW] || g2[p + TW]) lip.push(p); }
    for (const p of lip) g2[p] = "ink";
    for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2 + .4, y0 = tc[1] + Math.sin(a) * 60, x0 = tc[0] + Math.cos(a) * 10; let x = x0, y = y0;
      for (let k = 0; k < 9 + (i % 3) * 3; k++) { x += Math.cos(a) * 1.4 + (ihm(k, i + 80) - .5) * 1.2; y += Math.sin(a) * 1.4; const ix = Math.round(x), iy = Math.round(y); if (ix >= 0 && iy >= 0 && ix < TW && iy < TH2 && !g2[iy * TW + ix]) g2[iy * TW + ix] = k < 4 ? "rf1" : "rf0"; } }
    return gridBody(g2, TW, TH2); };
  const tearSpr = yield* poseSprite(() => tearGrid(), { open: [0] }, tc, 1);
  const TK = calm ? [{ t: 0, x: 96, y: 134, pose: "open", scale: 1, alpha: 1 }] : keysOf([[0, 96, 134, { pose: "open", scale: .12, alpha: 0 }], [.5, null, null, { alpha: 1, scale: .2 }], [1.6, null, null, { scale: 1 }], [5.5, null, null, { scale: 1.05 }], [7, null, null, { scale: .94 }]]);
  const sc = { id: "wardenTear", w: W, h: H, period: 8, still: .3, seed: 6410, palette: WARDEN_PALETTE, layers: [
    { id: "sky", kind: "sky", stops: [[0, "s0"], [60, "s1"], [110, "s2"], [150, "s3"], [178, "s4"], [196, "s5"]] },
    smokeOf(calm, "cloud", [0, 70, W, 90], { scale: [56, 14], ramp: ["s1", "s2", "s3"], rim: "s5", rimAt: .5, threshold: .54, profile: [0, .45, 1], light: [-.5, 1], lit: .6, speed: [1, 0], seed: 6415 }),
    gridSprite("plain", g, W, H),
    { kind: "glow", x: 96, y: 168, r: 70, squash: .8, tint: "rf1", amounts: [.12, .24, .36], into: ["m1", "m2", "m3", "g1", "g2", "g3", "g4", "s2", "s3", "rf0", "rf1"], falloff: 1.4, dither: .45, ...(calm ? {} : { rise: [.4, 1.8] }) },
    { id: "tear", kind: "image", sprite: tearSpr, keys: TK, area: [50, 36, 92, 196] },
    smokeOf(calm, "haze", [0, 196, W, 40], { scale: [40, 8], ramp: ["m1", "m2", "s3"], threshold: .55, profile: [0, .5, 1], light: [0, -1], lit: .5, speed: [2, 0], seed: 6416 }),
    { id: "beast", kind: "image", sprite: spr, keys: BK, area: [0, 100, W, 200] },
    rimGlow(["beast"], 96, 150, "rf2", ["fu1", "fu2", "fu3", "fu4", "hn1", "hn2", "hn3", "rf1"], [.18, .32], 70),
    smokeOf(calm, "dust", [0, 230, W, 90], { scale: [40, 10], ramp: ["g1", "g2", "m2", "g3"], threshold: .54, profile: [0, .6, 1], light: [0, -1], lit: .5, speed: [-3, 0], warpSpeed: [1, 1], seed: 6417 }),
    gridSprite("near", fg, W, H),
    { kind: "particles", area: [60, 80, 70, 150], count: calm ? 10 : 40, drift: [0, -50], wobble: 5, bob: 2, ramp: ["rf0", "rf1", "rf2"], cycles: 2, spread: 2, seed: 6418 },
  ] };
  return seqOf("fractureWarden", WARDEN_SCENE.title, { sc }, [{ scene: "sc", duration: WARDEN_SCENE.dur, transition: { kind: "fade", duration: 800 }, key: calm ? 6000 : 6400,
    ...(calm ? {} : { camera: { from: [0, 0], to: [0, 0], shake: 1, shakeAt: [5200, 5600] } }), captions: [nameCaption(WARDEN_SCENE.title, [D * 1000 - 3000, D * 1000], 300)] }], { color: "tx", shadow: "ink" });
}
export const fractureWardenSequenceGen = wardenScene;

// ================================================================== the Mire Heart
// underlands.ts MIRE_CRYPT: the Poison Crypt's guardian is the Morphing Blob (its body, at half its strength), lying in a sunken
// green mire; seeplings crawl out of the seep pools toward it and each one that reaches it swells it. "The floor sinks into a
// green mire. Something in its pools is all one thing, and it is gathering itself." Painted as the Morphing Blob's scene paints
// the Blob (the same greens, the translucent slime with bubbles held in it, eyes swelling up on stalks), in its own place: a
// drowned crypt, arches and pillars standing in the mire, the seep pools glowing.
export const MIRE_PALETTE = f({
  ink: "#030605", gn0: "#06201a", gn1: "#0c3a22", gn2: "#1c6128", gn3: "#46982a", gn4: "#9ed238", gn5: "#e4f472", ew0: "#c4e6a0", ew1: "#f6ffe0", pu: "#020403",
  cr0: "#060a0a", cr1: "#0c1414", cr2: "#152020", cr3: "#20302a", cr4: "#304438", cr5: "#4a5e4c",
  mw0: "#030c09", mw1: "#081a12", mw2: "#0f2c1c", tx: "#e4f8d8",
  bo0: "#3e6a3a", bo1: "#7ea86a", bo2: "#bcd89a",
});
export const MIRE_SCENE = f({ dur: 10400, title: "The Mire Heart" });
// Refinement (2026-12-31: "still blobby"): a gathered mass of ooze rising out of the mire and leaning over it, lobed and
// overhanging, its body half-clear (paler toward its silhouette, the painter's `fres`), pseudopods reaching out into the mire,
// slit-eyed stalks turned on you.
// Batch 1 notes (Tim: "it's fine, it's a little blob", keep working on it, your own take; a thing that splits): the mire heaves
// and the ooze gathers itself; a lobe of it bulges, pinches and tears free, and the torn lobe is a smaller one of it, slit-eyed,
// that rises out of the mire beside it; then the other side; then each young one splits again, until the parent looms over a
// brood in the water before it. Through its clear body you see what it has taken in: a skull, a ribcage, a long bone, and its
// own dark heart beating among them. Its gloss is broad wet highlights lying along each lobe toward the light, a hot core in
// each, not pale dots.
const MIRE_MATS = f({
  ooze: { ramp: ["ink", "gn0", "gn1", "gn2", "gn3", "gn4"], tex: "skin", texK: .15, fres: .3, spec: 0, glint: "gn5", rim: "gn4", rimDither: false, dither: .12 },
  slime: { ramp: ["ink", "mw1", "gn0", "gn1", "gn2", "gn3"], tex: "skin", texK: .15, fres: .35, spec: 0, glint: "gn4", rim: "gn3", rimDither: false, dither: .12 },
  strand: { ramp: ["mw0", "gn0", "gn1"], dither: .1 },
  bubble: { ramp: ["gn0", "gn1", "gn2", "gn3"], emit: .1, spec: .08, glint: "gn4", dither: .1 },
  eye: { ramp: ["gn2", "gn4", "gn5", "gn5"], emit: .35, spec: .14, glint: "ew1", rim: "ew0", dither: .1 },
  pupil: { ramp: ["pu", "pu", "ink"] },
});
const ihm = (i, s) => ((Math.imul(i + 3, 2246822519) ^ Math.imul(s + 11, 3266489917)) >>> 0) % 1000 / 1000;
// rise 0..1: the mass heaving up out of the mire; eyes 0..1: the stalks swelling up; wob: a heave phase; tear [left, right]:
// 0 a lobe as it is, 1 bulging out and pinched at its neck, 2 torn away (a stump left).
function mireHeartParts({ rise = 1, eyes = 1, wob = 0, tear = [0, 0], stalks = 4, sunk = 3, fine = true }, o) {
  const P = [], X = (x) => o[0] + x, Y = (y) => o[1] + y, w = Math.sin(wob * Math.PI * 2);
  const e = (c, r, m, z = 0, sg = 0, rot = 0) => P.push({ k: "ell", c: [X(c[0]), Y(c[1]), z], r, m, rot, ...(sg ? { sg, blend: 6 } : {}) });
  const c = (a, b, r, m, za = 0, zb = za, sg = 0) => P.push({ k: "cap", a: [X(a[0]), Y(a[1]), za], b: [X(b[0]), Y(b[1]), zb], r, m, ...(sg ? { sg, blend: 6 } : {}) });
  const H = 112 * rise, k = .55 + .45 * rise;
  // ONE mass: a spreading foot in the mire, a heaving column leaning over toward us, a crest still rising, lobes sagging off it
  e([0, -4], [84, 12, 14], "slime", 0, 1);
  const gl = () => { P[P.length - 1].gl = 1; }; // the lobes whose wet gloss is laid along them (mireInside)
  e([-4 + w * 2, -H * .34], [54 * k, H * .36 + 4, 30], "slime", 4, 1); gl(); e([4 - w * 2, -H * .66], [40 * k, H * .26 + 3, 26], "ooze", 8, 1); gl();
  e([12 - w * 3, -H * .9], [24 * k, H * .16 + 3, 20], "ooze", 10, 1, -.35); gl(); c([16 - w * 3, -H * .98], [24 - w * 4, -H * 1.08], [8 * k + 2, 2], "ooze", 12, 10, 1);
  e([-22, -H * .6], [28 * k, H * .15 + 3, 18], "ooze", 22, 1, .2); gl(); // the overhang leaning at us
  // the side lobes: whole, bulging out on a pinched neck (not blended in, so the pinch shows), or torn away to a stump
  for (const [d, t] of [[-1, tear[0]], [1, tear[1]]]) {
    const lx = d * 48, ly = -H * (d < 0 ? .2 : .18), rx = d < 0 ? 28 : 30, rot = d < 0 ? .3 : -.25;
    if (t === 0) { e([lx, ly], [rx, H * .2 + 4, d < 0 ? 18 : 16], "slime", 2, 1, rot); gl(); }
    else if (t === 1) { c([d * 30, ly], [d * 52, ly + 2], [9, 4], "slime", 4, 6, 1); e([d * 64, ly + 4], [26, H * .19 + 4, 18], "ooze", 8, 0, rot * 1.6); gl(); }
    else { e([d * 38, ly * .6], [14, H * .1 + 3, 12], "slime", 2, 1, rot); c([d * 46, ly * .4], [d * 54, ly * .1], [3, 1.4], "ooze", 10, 8, 1); }
  }
  // pseudopods reaching out into the mire
  for (const [a, b, r] of [[[-56, -10], [-84, -1], [9, 4]], [[54, -8], [86, 0], [8, 3.5]], [[-20, -6], [-34, 6], [7, 3]]]) c(a, b, r, "slime", 10, 6, 1);
  // drips off the overhang and the lobes
  if (fine) for (const [x, y, len] of [[-38, -H * .52, 14], [-10, -H * .5, 9], [34, -H * .3, 12], [8, -H * .74, 7]]) if (len < H) c([x, y], [x + 1, y + len], [3.2, 1], "ooze", 26, 26, 1);
  // strands and a few bubbles held inside it
  if (fine) for (let i = 0; i < 4; i++) { const x0 = -36 + i * 22, y0 = -H * (.12 + ihm(i, 1) * .4), x1 = x0 + (ihm(i, 2) - .5) * 30, y1 = y0 - 10 - ihm(i, 3) * 20; if (-y1 < H - 4) c([x0, y0], [x1, y1], [.8, .5], "strand", 33, 33); }
  if (fine) for (let i = 0; i < 3; i++) { const x = -40 + ihm(i, 4) * 80, y = -H * (.1 + ihm(i, 5) * .55), r = 1.6 + ihm(i, 6) * 1.6; if (-y < H - 4) e([x, y], [r, r * .9, r], "bubble", 33 + r); }
  // sunk eyes under heavy lobes, slit-pupilled
  for (const [x, y, r] of [[-26, -.42, 4.6], [20, -.34, 4], [-50, -.16, 3.4]].slice(0, sunk)) if (-y * H < H - 4 && !(x < -40 && tear[0])) { e([x, y * H], [r, r * .8, r], "eye", 31); e([x + .4, y * H], [r * .18, r * .72, r * .3], "pupil", 31 + r * .9); }
  // the stalks: swelling up off the crest and curving over toward the viewer, a slit-pupilled eye at each tip
  if (eyes > 0) for (const [x, base, hgt, bend, kk] of [[-18, -H * .78, 40, -10, .95], [10, -H * .96, 48, 6, 1.1], [34, -H * .6, 34, 12, .85], [-40, -H * .44, 28, -14, .8]].slice(0, stalks)) {
    const hh = hgt * eyes, r = 7.6 * kk * (.4 + .6 * eyes), mid = [x + bend * .3 + w * 2, base - hh * .55], tip = [x + bend + w * 2, base - hh];
    c([x, base], mid, [5.2 * kk, 3.4 * kk], "ooze", 16, 20); c(mid, tip, [3.4 * kk, 2.8 * kk], "ooze", 20, 26);
    e(tip, [r, r * .86, r], "eye", 26); e([tip[0] + .5, tip[1] + .3], [r * .17, r * .74, r * .3], "pupil", 26 + r * .9);
  }
  return P;
}
// What it holds, seen through its clear body (a pass over the painted body, in the parent's units about its base; sz its
// scale): its dark heart (beat 0..1 swelling it) with veins running out of it, and what it has swallowed, pale bone dulled
// green by the ooze over it. Only the body's own greens are touched, so its gloss and eyes lie over all of it.
const MIRE_INSIDE = f({
  heart: f({ c: f([2, -.52]), r: f([15, 17]), core: .6, veins: 5 }),
  skull: f({ c: f([-8, -.24]), k: 1.2 }), ribs: f({ c: f([26, -.62]), n: 3 }), bone: f([f([-46, -.1]), f([-30, -.22])]),
  dark: f({ gn5: "gn4", gn4: "gn3", gn3: "gn2", gn2: "gn1", gn1: "gn0", gn0: "mw1", mw1: "mw0", mw0: "ink", ink: "ink" }),
  boneOf: f({ ink: "gn0", mw0: "gn0", mw1: "gn0", gn0: "gn1", gn1: "bo0", gn2: "bo0", gn3: "bo1", gn4: "bo2" }),
  lite: f({ ink: "mw1", mw0: "mw1", mw1: "gn0", gn0: "gn1", gn1: "gn2", gn2: "gn3", gn3: "gn4", gn4: "gn4" }),
  // the gloss: a band laid along each lobe on the side toward the key light (angle in the lobe's frame), `band` px in from its
  // edge, its hot core narrower
  gloss: f({ at: -2.2, spread: .62, coreSpread: .34, band: f([1.6, 5.5]), core: f([2.6, 4.2]) }),
});
function mireInside(b, o, rise, sz = 1, beat = 0, bones = true, P = []) {
  if (rise < .55) return b;
  const H = 112 * rise, I = MIRE_INSIDE, at = (nm) => { let i = b.names.indexOf(nm); if (i < 0) { i = b.names.length; b.names.push(nm); } return i; };
  const DK = b.names.map((nm) => (I.dark[nm] ? at(I.dark[nm]) : -1)), BN = b.names.map((nm) => (I.boneOf[nm] ? at(I.boneOf[nm]) : -1)), DK2 = DK.map((v) => (v < 0 ? -1 : DK[v] ?? -1)), LT = b.names.map((nm) => (I.lite[nm] ? at(I.lite[nm]) : -1));
  const seg = (u, v, a, c) => { const dx = c[0] - a[0], dy = c[1] - a[1], L = dx * dx + dy * dy, t = Math.max(0, Math.min(1, ((u - a[0]) * dx + (v - a[1]) * dy) / (L || 1))); return Math.hypot(u - a[0] - dx * t, v - a[1] - dy * t); };
  const hc = [I.heart.c[0], I.heart.c[1] * H], hr = I.heart.r.map((r) => r * (1 + .1 * beat)), sk = [I.skull.c[0], I.skull.c[1] * H], rb = [I.ribs.c[0], I.ribs.c[1] * H];
  const b0 = [I.bone[0][0], I.bone[0][1] * H], b1 = [I.bone[1][0], I.bone[1][1] * H];
  const ribs = Array.from({ length: I.ribs.n }, (_, i) => { const y0 = rb[1] - 9 + i * 8; return [[rb[0] - 2, y0], ...quad([rb[0] - 2, y0], [rb[0] + 16, y0 - 3], [rb[0] + 13, y0 + 11], 5)]; });
  // what each point is: 2 deep dark, 1 dark, 3 bone, 0 nothing; and whether it lies on that shape's edge (dithered there)
  const kind = (u, v) => {
    const ha = Math.atan2(v - hc[1], u - hc[0]), hd = Math.hypot((u - hc[0]) / hr[0], (v - hc[1]) / hr[1]) / (1 + .14 * Math.sin(3 * ha + 1) + .08 * Math.sin(5 * ha + beat * 2));
    if (hd < I.heart.core) return [2, false]; if (hd < 1) return [1, hd > .9]; if (hd < 1.3) return [4, true]; // a paler halo, the light scattered round it
    for (let i = 0; i < I.heart.veins; i++) { const a = -2.4 + i * 1.1, len = 14 + (i % 2) * 6, e = [hc[0] + Math.cos(a) * (hr[0] + len), hc[1] + Math.sin(a) * (hr[1] + len) * .8 + (i - 2) * 2]; if (seg(u, v, hc, e) < .7 + .5 * (1 - Math.hypot(u - hc[0], v - hc[1]) / (hr[0] + len))) return [1, false]; }
    if (!bones) return [0, false];
    // a skull turned a little away, tilted: the cranium and the jaw, the sockets dark in it
    const K = I.skull.k, su = (u - sk[0]) / K, sv = (v - sk[1]) / K, ru = su * .94 - sv * .34, rv = su * .34 + sv * .94;
    const cr = Math.hypot(ru / 8.5, (rv + 2) / 7.5), jw = Math.hypot((ru - 1.5) / 5.5, (rv - 5) / 3);
    if (cr < 1 || jw < 1) { for (const [sx, sr] of [[-3.6, 2.1], [2.4, 1.7]]) if (Math.hypot((ru - sx) / sr, (rv + .3) / 1.9) < 1) return [2, false]; return [3, cr > .7 && jw > .55]; }
    // ribs, half a cage, curving down and in, no spine showing
    if (u > rb[0] - 4 && u < rb[0] + 18 && v > rb[1] - 14 && v < rb[1] + 16) for (const p of ribs) for (let i = 0; i + 1 < p.length; i++) if (seg(u, v, p[i], p[i + 1]) < 1.1) return [3, false];
    // a long bone, knobbed at both ends
    if (seg(u, v, b0, b1) < 1.4 || Math.hypot(u - b0[0], v - b0[1]) < 2.6 || Math.hypot(u - b1[0], v - b1[1]) < 2.6) return [3, seg(u, v, b0, b1) > 1];
    return [0, false];
  };
  const g = b.grid, w = b.w; postWork(b.w * b.h * 3);
  for (let y = 0; y < b.h; y++) for (let x = 0; x < w; x++) {
    const p = y * w + x, v0 = g[p]; if (v0 < 0 || DK[v0] < 0) continue;
    const nm = b.names[v0]; if (nm === "gn5" || nm === "ew0" || nm === "ew1" || nm === "pu") continue;
    const [kd, edge] = kind((x - o[0]) / sz, (y - o[1]) / sz); if (!kd) continue;
    if (edge && B4R[(y & 3) * 4 + (x & 3)] < (kd === 4 ? 11 : 8)) continue;
    const to = kd === 2 ? DK2[v0] : kd === 1 ? DK[v0] : kd === 4 ? LT[v0] : BN[v0]; if (to >= 0) g[p] = to;
  }
  // the gloss: on the frontmost glossed lobe under each pixel, a band along its lit side
  const G = I.gloss, lobes = P.filter((q) => q.gl).map((q) => ({ cx: q.c[0], cy: q.c[1], rx: q.r[0], ry: q.r[1], front: q.c[2] + q.r[2], co: Math.cos(q.rot || 0), si: Math.sin(q.rot || 0) })).sort((p, q) => q.front - p.front);
  const g4 = at("gn4"), g5 = at("gn5"), dA = (a) => { let d = a - G.at; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return Math.abs(d); };
  if (lobes.length) for (let y = 0; y < b.h; y++) for (let x = 0; x < w; x++) {
    const p = y * w + x, v0 = g[p]; if (v0 < 0 || DK[v0] < 0) continue; const nm = b.names[v0]; if (nm === "ew0" || nm === "ew1" || nm === "pu" || nm.startsWith("bo")) continue;
    for (const L of lobes) { const dx = x + .5 - L.cx, dy = y + .5 - L.cy, eu = (dx * L.co + dy * L.si) / L.rx, ev = (-dx * L.si + dy * L.co) / L.ry, rho = Math.hypot(eu, ev); if (rho >= 1) continue;
      const inset = (1 - rho) * Math.min(L.rx, L.ry), da = dA(Math.atan2(ev, eu));
      if (inset > G.core[0] && inset < G.core[1] && da < G.coreSpread) g[p] = g5; else if (inset > G.band[0] && inset < G.band[1] && da < G.spread && (da < G.spread * .7 || B4R[(y & 3) * 4 + (x & 3)] < 8)) g[p] = g4;
      break; }
  }
  // the gloss's hot core: a highlight pixel inside a highlight takes the brightest
  const hi = b.names.indexOf("gn5"); if (hi >= 0) { const core = at("ew1"), mark = [];
    for (let y = 1; y < b.h - 1; y++) for (let x = 1; x < w - 1; x++) { const p = y * w + x; if (g[p] === hi && g[p - 1] === hi && g[p + 1] === hi && g[p - w] === hi && g[p + w] === hi) mark.push(p); }
    for (const p of mark) g[p] = core; }
  return b;
}
// A young one: the parent's own body, smaller (its eyes kept larger, as a young thing's are), and its own lobe to tear.
function broodParts(p, sz, o) {
  return mireHeartParts(p, [0, 0]).map((q) => { const s = q.m === "eye" || q.m === "pupil" ? sz * 1.6 : sz, v = (a) => a && [o[0] + a[0] * sz, o[1] + a[1] * sz, (a[2] ?? 0) * sz];
    return { ...q, ...(q.a ? { a: v(q.a), b: v(q.b), r: q.r.map((r) => r * sz) } : {}), ...(q.c ? { c: v(q.c), r: q.r.map((r) => r * s) } : {}), ...(q.blend ? { blend: q.blend * sz } : {}) }; });
}
const CRYPT = ["cr0", "cr1", "cr2", "cr3", "cr4"];
// the story (seconds): it heaves up; a lobe tears off each side in turn, and each young one splits again; it looms.
const MIRE_STORY = f({ broodA: .42, broodB: .26, tearR: f([3.3, 3.8]), tearL: f([4.6, 5.1]), splitA: f([6.0, 6.4]), splitB: f([6.6, 7.0]), loom: f([7.6, 9.4]) });
function* mireScene(calm) {
  const W = W0, H = H0, g = blank(W, H), D = MIRE_SCENE.dur / 1000, surf = 236, S = MIRE_STORY;
  // the drowned crypt in cut stone: a low vault, an arch receding, the green light of the pools on the stone
  const glowPools = { ramp: ["mw0", "mw1", "gn0", "gn1", "gn2"], pools: [{ x: 90, y: 236, r: 90, k: .6, sy: .7 }] };
  paintAshlar(g, W, H, [[-4, -4], [W + 4, -4], [W + 4, surf + 8], [-4, surf + 8]], CRYPT, { bh: 11, bw: 22, value: .2, gain: .22, seed: 6511, light: [{ x: 90, y: -40, r: 160, k: -.12 }], warm: glowPools }); yield;
  const inner0 = archPts(90, 110, surf + 8, 40, 12);
  paintBand(g, W, H, inner0, ["ink", "mw0", "mw1", "mw2"], 110, surf, { tx: 8, ty: 5, grain: .12, dither: .4, seed: 6512 });
  archStones(g, W, H, 90, 110, surf + 8, 40, 10, { ramp: CRYPT, seed: 6513, n: 8, bh: 10, warm: glowPools }); yield;
  // the mire: dark water whose surface runs in an uneven line, ripples ringing out from the heart, seep pools glowing with
  // dark lips, scum drifting
  const shore = Array.from({ length: 19 }, (_, i) => { const x = -4 + i * 10.5; return [x, surf - 2 + Math.sin(i * 1.3) * 2 + (ihm(i, 21) - .5) * 4]; });
  paintBand(g, W, H, [...shore, [W + 4, H + 4], [-4, H + 4]], ["mw2", "mw1", "mw1", "mw0", "mw0", "ink"], surf - 4, H, { tx: 16, ty: 2, grain: .22, dither: .35, seed: 6515 });
  for (const [rx, ry, nm] of [[60, 7, "gn1"], [80, 11, "mw2"], [102, 15, "gn0"]]) for (let a = 0; a < 360; a += 1.2) { const t = a * Math.PI / 180, x = Math.round(90 + Math.cos(t) * rx), y = Math.round(244 + Math.sin(t) * ry); if (Math.sin(t) > 0 && x >= 0 && x < W && y < H && ihm(a | 0, rx) > .25) g[y * W + x] = nm; }
  for (const [px, py, rx, ry, sd] of [[22, 266, 17, 4.5, 1], [158, 258, 14, 3.6, 2], [40, 298, 22, 5.5, 3], [140, 302, 24, 5.5, 4], [100, 284, 10, 2.6, 5]]) for (let y = Math.floor(py - ry - 1); y <= py + ry + 1; y++) for (let x = Math.floor(px - rx - 2); x <= px + rx + 2; x++) {
    if (x < 0 || x >= W || y >= H) continue; const wob = 1 + (ihm(Math.round(Math.atan2(y - py, x - px) * 3) + 9, sd) - .5) * .35, d = (((x - px) / rx) ** 2 + ((y - py) / ry) ** 2) / wob;
    if (d < 1) g[y * W + x] = d < .2 ? "gn5" : d < .45 ? "gn4" : d < .75 ? "gn3" : "gn2"; else if (d < 1.35) g[y * W + x] = "ink"; }
  for (const [x0, y0, len] of [[8, 252, 14], [124, 270, 18], [64, 310, 12], [150, 288, 10]]) for (let i = 0; i < len; i++) { const x = x0 + i, y = y0 + Math.round(Math.sin(i * .7) * .8); if (x < W && y < H) g[y * W + x] = i % 3 ? "gn1" : "gn2"; }
  const fg = blank(W, H);
  paintAshlar(fg, W, H, [[-4, -4], [16, -4], [16, H + 4], [-4, H + 4]], ["ink", "ink", "cr0", "cr1"], { bh: 14, bw: 30, value: .35, gain: .3, seed: 6516 });
  paintAshlar(fg, W, H, [[W + 4, -4], [166, -4], [166, H + 4], [W + 4, H + 4]], ["ink", "ink", "cr0", "cr1"], { bh: 14, bw: 30, value: .35, gain: .3, seed: 6517 });
  for (let y = 0; y < H; y++) { fg[y * W + 15] = y % 14 === 13 ? "ink" : "gn1"; fg[y * W + 166] = y % 14 === 13 ? "ink" : "gn1"; } yield;
  const light = { key: [-.45, -.55, .7], keyK: .62, amb: .03, fill: .03, wrap: .2, gamma: 1.5, rim: [.3, -1], rimK: 1.3, outline: "ink", edgeRim: false, rough: 0, line: 6 };
  // the parent
  const ho = [96, 136], T2 = [2, 2];
  const poses = calm ? { loom: [{ rise: 1, eyes: 1, wob: .2, tear: T2, beat: .5 }] } : {
    low: [{ rise: .25, eyes: 0 }], mid: [{ rise: .6, eyes: 0, wob: .3 }], swell: [{ rise: 1, eyes: .5, wob: .25 }], heart: [{ rise: 1, eyes: 1, wob: 0, beat: .5 }],
    bulgeR: [{ rise: 1, eyes: 1, wob: .15, tear: [0, 1], beat: 1 }], tornR: [{ rise: 1, eyes: 1, wob: .3, tear: [0, 2], beat: .5 }],
    bulgeL: [{ rise: 1, eyes: 1, wob: .45, tear: [1, 2], beat: 1 }], loom: [{ rise: 1, eyes: 1, wob: .1, tear: T2 }, { rise: 1, eyes: 1, wob: .6, tear: T2, beat: 1 }] };
  const heart = yield* poseSprite((p) => { const P = mireHeartParts(p, ho); return mireInside(paintBody(P, { w: 192, h: 140, mats: MIRE_MATS, light, seed: 6518 }), ho, p.rise, 1, p.beat || 0, true, P); }, poses, ho, 2);
  const HK = calm ? [{ t: 0, x: 90, y: 248, scale: 1.04, pose: "loom" }] : keysOf([[0, 90, 262, { pose: "low" }], [1.2, 90, 254, { pose: "mid" }], [2.0, 90, 248, { pose: "swell" }], [2.5, null, null, { pose: "heart" }],
    [S.tearR[0], null, null, { pose: "bulgeR" }], [S.tearR[1], null, null, { pose: "tornR" }], [S.tearL[0], null, null, { pose: "bulgeL" }], [S.tearL[1], null, null, { pose: "loom" }], [S.loom[0], 90, 248, { scale: 1 }], [S.loom[1], 90, 252, { scale: 1.06 }]]);
  // the young: the parent's body smaller; each bulges on its inner side and tears again
  const bo = [44, 64], ga = S.broodA, gb = S.broodB;
  const young = yield* poseSprite((p) => { const P = broodParts({ ...p, stalks: 2, sunk: 2, fine: false }, ga, bo); return mireInside(paintBody(P, { w: 88, h: 70, mats: MIRE_MATS, light, seed: 6531 }), bo, 1, ga, p.beat || 0, false, P); },
    calm ? { torn: [{ wob: .4, tear: [2, 0] }] } : { idle: [{ wob: 0 }, { wob: .5, beat: 1 }], bulge: [{ wob: .2, tear: [1, 0], beat: 1 }], torn: [{ wob: .4, tear: [2, 0] }, { wob: .9, tear: [2, 0], beat: 1 }] }, bo, 3);
  const go = [30, 44];
  const least = yield* poseSprite((p) => { const P = broodParts({ ...p, stalks: 1, sunk: 1, fine: false }, gb, go); return mireInside(paintBody(P, { w: 60, h: 48, mats: MIRE_MATS, light, seed: 6532 }), go, 1, gb, p.beat || 0, false, P); }, calm ? { idle: [{ wob: .3 }] } : { idle: [{ wob: 0 }, { wob: .5, beat: 1 }] }, go, 3);
  // where each comes away from, and where it rises: [tear t0, t1], from [x, y], to [x, y], flipped
  const lobeOff = 48 * ga;
  const kids = [
    { sp: young, tear: S.tearR, from: [90 + 64, 238], to: [146, 274], flip: false, split: S.splitA },
    { sp: young, tear: S.tearL, from: [90 - 64, 240], to: [36, 278], flip: true, split: S.splitB },
    { sp: least, tear: S.splitA, from: [146 - lobeOff - 6, 266], to: [114, 298], flip: false },
    { sp: least, tear: S.splitB, from: [36 + lobeOff + 6, 270], to: [64, 301], flip: true },
  ];
  const kidKeys = (q, i) => {
    if (calm) return [{ t: 0, x: q.to[0], y: q.to[1], pose: i < 2 ? "torn" : "idle", flip: q.flip }];
    const [t0, t1] = q.tear, idle = "idle";
    return keysOf([[0, q.from[0], q.from[1], { pose: idle, flip: q.flip, alpha: 0 }], [t1 - .02, null, null, { alpha: 0 }], [t1, q.from[0], q.from[1], { alpha: 1 }],
      [t1 + 1.1, q.to[0], q.to[1]], ...(q.split ? [[q.split[0], null, null, { pose: "bulge" }], [q.split[1], null, null, { pose: "torn" }]] : []), [D, q.to[0], q.to[1] + 1]]);
  };
  const sc = { id: "mireCrypt", w: W, h: H, period: 8, still: .3, seed: 6510, palette: MIRE_PALETTE, layers: [
    gridSprite("crypt", g, W, H),
    smokeOf(calm, "vapour", [0, 150, W, 100], { scale: [34, 14], ramp: ["mw1", "gn0", "mw2", "gn1"], dither: .15, threshold: .56, profile: [0, .7, 1], light: [0, 1], lit: .6, speed: [1, -1], warpSpeed: [1, -1], seed: 6520 }),
    { id: "heart", kind: "image", sprite: heart, keys: HK, area: [0, 96, W, surf + 14 - 96] },
    ...kids.map((q, i) => ({ id: "brood" + i, kind: "image", sprite: q.sp, keys: kidKeys(q, i), area: [0, 190, W, H - 190] })),
    smokeOf(calm, "mist", [0, 236, W, 84], { scale: [40, 9], ramp: ["mw1", "mw2", "gn0", "gn1"], dither: .15, threshold: .58, profile: [0, .6, 1], light: [0, -1], lit: .5, speed: [-2, 0], warpSpeed: [1, 1], seed: 6521 }),
    gridSprite("near", fg, W, H),
    { kind: "particles", area: [20, 200, 140, 90], count: calm ? 8 : 26, drift: [0, -30], wobble: 3, bob: 1, ramp: ["gn2", "gn3", "gn4"], cycles: 2, spread: 2, seed: 6522 },
  ] };
  return seqOf("mireHeart", MIRE_SCENE.title, { sc }, [{ scene: "sc", duration: MIRE_SCENE.dur, transition: { kind: "fade", duration: 800 }, key: calm ? 8600 : 9000, captions: [nameCaption(MIRE_SCENE.title, [D * 1000 - 3000, D * 1000], 300)] }], { color: "tx", shadow: "ink" });
}
export const mireHeartSequenceGen = mireScene;

// ================================================================== the Gloomvast
// monster-render.ts drawGloomvast and the Close View's gloomvast: the Gloomgorge grown grand: a fat, half-present ghost, dark at
// the heart (#1c3a7c) and pale at the rim (#5a8ad8 to #9fdcff), a ragged smoke fringe and long tendrils below; two slanted eye
// slits and a wide grin of pale teeth lit from deep in the throat (#f2fbff); hooked talons; a mantle of two veils sweeping up off
// its shoulders, ribbed with filaments of cold light; a corona of small lights over its head; a heart of light showing through.
// "It is larger than the room it fills, and not wholly in it." / "When it closes its hands the light goes out, and cold blue
// lights come up in the dark, each of them a little of it."
export const GLOOM_PALETTE = f({
  ink: "#03040a", k0: "#070a16", k1: "#0d1424", k2: "#151e34", k3: "#202c46", k4: "#2e3c58",
  d0: "#0e1a3e", d1: "#1c3a7c", d2: "#2c56a4", d3: "#5a8ad8", d4: "#9fdcff", d5: "#f2fbff",
  v0: "#0a1330", v1: "#132650", lp0: "#5a3410", lp1: "#b8701e", lp2: "#ffc052", lp3: "#fff2c0", tx: "#eef6ff",
});
export const GLOOM_SCENE = f({ dur: 8800, title: "The Gloomvast" });
// Refinement (Tim's review via the lead, 2026-12-31: "cartoonish"): a half-present mass, dark at the heart and pale toward its
// silhouette all round (the painter's `fres`), clean planes and little dither; smoke-soft tendrils; a face of two slanted slits
// of cold light over a wide maw of irregular teeth lit from deep in the throat (painted as its own layer, lit from the throat).
const GLOOM_MATS = f({
  body: { ramp: ["ink", "k0", "v0", "d0", "v1", "d1", "d2", "d3"], tex: "soft", texK: .2, fres: .95, dither: .12 },
  smoke: { ramp: ["k0", "k1", "v0", "d0", "v1", "d1", "d2"], tex: "soft", texK: .25, fres: .9, dither: .12 },
  veil: { ramp: ["v0", "d0", "v1", "d1", "d2", "d3"], tex: "soft", texK: .2, vein: "d1", trans: .3, rim: "d3", dither: .12 },
  spine: { ramp: ["k0", "v0", "d0", "v1", "d1", "d2"], fres: .8, rim: "d3", dither: .1 },
  talon: { ramp: ["k0", "v0", "d0", "d1", "d2"], fres: .5, spec: .05, glint: "d4", dither: .1 },
  talonTip: { ramp: ["d1", "d2", "d3", "d4"], spec: .05, glint: "d5", dither: .1 },
  heart: { ramp: ["v1", "d1", "d2"], emit: .6, dither: 0 },
  heartCore: { ramp: ["d3", "d4"], emit: .8, dither: 0 },
  node: { ramp: ["d4", "d5"], emit: 1 },
});
const FACE_MATS = f({
  socket: { ramp: ["ink", "ink", "k0", "v0"], dither: .1 },
  eye: { ramp: ["d3", "d4", "d5", "d5"], emit: .95, dither: 0 },
  maw: { ramp: ["ink", "ink", "k0", "v0"], dither: .1 },
  throat0: { ramp: ["k0", "v0", "d0"], emit: .3, dither: .5 },
  throat1: { ramp: ["d0", "d1", "d2"], emit: .45, dither: .6 },
  throat2: { ramp: ["d2", "d3", "d4"], emit: .6, dither: .6 },
  toothR: { ramp: ["d0", "d1", "d2", "d3"], emit: .2, dither: .08 },
  tooth: { ramp: ["d2", "d3", "d4", "d5"], emit: .35, spec: .06, glint: "d5", dither: .08 },
});
const ih = (i, s) => ((Math.imul(i + 1, 2654435761) ^ Math.imul(s + 7, 40503)) >>> 0) % 1000 / 1000;
// Lay painting b over a (same size): the face over the body.
function overlay(a, b) {
  const idx = b.names.map((nm) => { let i = a.names.indexOf(nm); if (i < 0) { i = a.names.length; a.names.push(nm); } return i; });
  for (let p = 0; p < b.grid.length; p++) if (b.grid[p] >= 0) a.grid[p] = idx[b.grid[p]];
  return a;
}
// open 0..1: the veils spreading and the maw opening; sway: a drift phase.
function gloomParts({ open = 1, sway = 0 }, o) {
  const P = [], X = (x) => o[0] + x, Y = (y) => o[1] + y, s = Math.sin(sway * Math.PI * 2), c2 = Math.cos(sway * Math.PI * 2);
  const e = (c, r, m, z = 0, sg = 0, rot = 0, blend = 8) => P.push({ k: "ell", c: [X(c[0]), Y(c[1]), z], r, m, rot, ...(sg ? { sg, blend } : {}) });
  const c = (a, b, r, m, za = 0, zb = za, sg = 0, blend = 8) => P.push({ k: "cap", a: [X(a[0]), Y(a[1]), za], b: [X(b[0]), Y(b[1]), zb], r, m, ...(sg ? { sg, blend } : {}) });
  const chain = (pts, r0, r1, m, z0, z1, sg, blend = 4) => { for (let i = 0; i + 1 < pts.length; i++) { const k0 = i / (pts.length - 1), k1 = (i + 1) / (pts.length - 1); c(pts[i], pts[i + 1], [r0 + (r1 - r0) * k0, r0 + (r1 - r0) * k1], m, z0 + (z1 - z0) * k0, z0 + (z1 - z0) * k1, sg, blend); } };
  // the mantle: two veils sweeping up off the shoulders, ragged at their edge, ribbed with filaments of cold light ending in
  // small lights
  for (const d of [-1, 1]) {
    const hub = [d * 34, -40], tip = [d * (74 + 6 * open), -134 - 18 * open + s * 3], low = [d * 74, 30], pts = [hub, ...quad(hub, [d * 50, -118], tip, 6)], veins = [];
    for (let i = 1; i <= 7; i++) { const k = i / 7, bulge = Math.sin(k * Math.PI) * 16, ex = tip[0] + (low[0] - tip[0]) * k + d * bulge, ey = tip[1] + (low[1] - tip[1]) * k;
      pts.push([ex - d * 3, ey - 5], [ex + d * (2 + ih(i, d + 3) * 3), ey]);
      let px = hub[0], py = hub[1]; for (let q = 1; q <= 4; q++) { const t = q / 4, bx = hub[0] + (ex - hub[0]) * t - d * Math.sin(t * Math.PI) * 7, by = hub[1] + (ey - hub[1]) * t - Math.sin(t * Math.PI) * 6; veins.push([X(px), Y(py), X(bx), Y(by)]); px = bx; py = by; }
      e([ex, ey], [1.4, 1.4, 1.4], "node", -6); }
    pts.push([d * 44, 18]);
    P.push({ k: "mem", pts: pts.map(([x, y]) => [X(x), Y(y)]), z: -30, m: "veil", veins, veinW: .8, hub: [X(hub[0]), Y(hub[1])], fold: .22, folds: 5 });
  }
  // ONE mass: a fat dome over broad shoulders, a brow over the face, thinning at the waist into smoke
  e([0, -10], [56, 46, 40], "body", 0, 1); e([0, -42], [50, 24, 34], "body", 4, 1); e([0, -36], [32, 9, 12], "body", 30, 1);
  e([0, 20], [42, 20, 28], "smoke", 0, 1); e([-22, 30], [18, 14, 18], "smoke", 0, 1); e([20, 32], [20, 13, 18], "smoke", 0, 1);
  // arms tapering out of the shoulders, held out and down, into long hooked talons
  for (const d of [-1, 1]) {
    const sh = [d * 44, -20], el = [d * 60, 0 + s * 2], wr = [d * 56, 22 + s * 2];
    c(sh, el, [11, 7], "body", 6, 10, 1); c(el, wr, [7, 4.5], "body", 10, 14, 1);
    c(wr, [wr[0] + d * 3, wr[1] + 6], [5.5, 5.5], "body", 14, 15, 1);
    for (let i = 0; i < 3; i++) { const sp = (i - 1) * 5, base = [wr[0] + d * (3 + sp * .3) + sp, wr[1] + 8], L = 16 + (i === 1 ? 5 : 0);
      chain([base, [base[0] + d * 3 + sp * .4, base[1] + L * .5], [base[0] + d * 1 + sp * .6, base[1] + L * .9]], 3, 1.3, "talon", 18, 20, 0);
      chain([[base[0] + d * 1 + sp * .6, base[1] + L * .9], [base[0] - d * 4 + sp * .5, base[1] + L * 1.05]], 1.3, .25, "talonTip", 20, 21, 0); }
  }
  // soft spines along the crown, swept back
  for (let i = 0; i < 9; i++) { const a = Math.PI * (1.18 + i * .08), r0 = [Math.cos(a) * 46, -42 + Math.sin(a) * 22], L = 7 + ih(i, 5) * 6;
    c(r0, [r0[0] + Math.cos(a) * L * .7, r0[1] + Math.sin(a) * L - 2], [3.4, .4], "spine", -2, -4); }
  // the smoke fringe and long tendrils trailing below, waving (soft, tapering, curling at their ends)
  for (let i = 0; i < 8; i++) { const x = -42 + i * 12 + (ih(i, 9) - .5) * 6, len = 40 + ih(i, 11) * 34, ph = i * 1.7 + sway * Math.PI * 2, w = 5 + ih(i, 13) * 4;
    const pts = Array.from({ length: 6 }, (_, k) => { const t = k / 5; return [x + Math.sin(ph + t * 3) * w * t + (x * .25) * t, 30 + len * t]; });
    const n0 = P.length; chain(pts, 6 + ih(i, 2) * 2, 1, "smoke", 0, -4, 2, 5); for (let k = n0; k < P.length; k++) P[k].trail = 1; }
  // the heart of light showing through
  e([0, 22], [2, 2.4, 2], "heartCore", 34);
  void c2;
  return P;
}
// The face, painted apart and lit from the throat: two slanted slits of cold light in deep sockets; a wide maw, its throat
// lit from deep down, its teeth irregular needles and fangs, the lower set lit from below.
function gloomFace({ open = 1 }, o) {
  const P = [], X = (x) => o[0] + x, Y = (y) => o[1] + y;
  const e = (c, r, m, z = 0, rot = 0) => P.push({ k: "ell", c: [X(c[0]), Y(c[1]), z], r, m, rot });
  const c = (a, b, r, m, za = 0, zb = za) => P.push({ k: "cap", a: [X(a[0]), Y(a[1]), za], b: [X(b[0]), Y(b[1]), zb], r, m });
  for (const d of [-1, 1]) {
    e([d * 19, -38], [15, 5.5, 4], "socket", 40, d * -.42);
    const a = [d * 7, -33], m = [d * 17, -38.5], b = [d * 31, -45];
    c(a, m, [.5, 1.9], "eye", 46, 46); c(m, b, [1.9, .35], "eye", 46, 46);
  }
  // the maw: a wide lens, its corners running out into creases, the lower jaw dropped
  const gw = 36 + 5 * open, up = (k) => -22 - 3 * Math.sin(Math.PI * k) + 2 * Math.sin(Math.PI * k * 3) * .4, lo = (k) => -22 + (5 + 17 * open) * Math.sin(Math.PI * k) ** .65;
  const N = 16, poly = [];
  for (let i = 0; i <= N; i++) { const k = i / N; poly.push([-gw + 2 * gw * k, up(k) - (i % N ? ih(i, 61) * 1.6 : 0)]); }
  for (let i = N; i >= 0; i--) { const k = i / N; poly.push([-gw + 2 * gw * k, lo(k) + (i % N ? ih(i, 62) * 1.6 : 0)]); }
  P.push({ k: "mem", pts: poly.map(([x, y]) => [X(x), Y(y)]), z: 40, m: "maw" });
  for (const d of [-1, 1]) c([d * gw, -22], [d * (gw + 9), -18], [1, .3], "maw", 41, 41);
  const mid = (lo(.5) + up(.5)) / 2;
  const gh = lo(.5) - up(.5);
  e([0, mid + gh * .05], [gw * .74, gh * .4, 2], "throat0", 41); e([0, mid + gh * .06], [gw * .44, gh * .24, 2], "throat1", 42); e([0, mid + gh * .06], [gw * .17, gh * .09, 2], "throat2", 43);
  // teeth: an irregular set along each jaw, needles between longer fangs, each leaning in toward the throat
  for (const [row, n, s] of [[-1, 19, 1], [1, 17, 2]]) for (let i = 0; i < n; i++) {
    const k = (i + .3 + ih(i, s) * .4) / n, x = -gw * .97 + 1.94 * gw * k, gum = row < 0 ? up(k) - .5 : lo(k) + .5, gap = lo(k) - up(k); if (gap < 3) continue;
    const fang = ih(i, s + 20) > .78, L = Math.min(gap * (fang ? .8 : .48), (fang ? 13 : 7) * (.6 + ih(i, s + 30) * .5)), lean = (.5 - k) * 3 + (ih(i, s + 40) - .5) * 2;
    const tip = [x + lean, gum - row * L], midp = [x + lean * .2, gum - row * L * .35];
    c([x, gum], midp, [fang ? 1.7 : 1.15, fang ? 1.2 : .8], "toothR", 46, 47); c(midp, tip, [fang ? 1.2 : .8, .2], "tooth", 47, 48);
  }
  return P;
}
const GLOOM_LIGHT = f({ key: [0, .4, .9], keyK: .1, amb: .03, fill: .02, wrap: .2, gamma: 1.5, rim: [0, -1], rimK: 1.2, outline: "ink", edgeRim: false, rough: 0, line: 8 });
const FACE_LIGHT = f({ key: [0, -.7, .7], keyK: .5, amb: .1, fill: 0, wrap: .2, gamma: 1.3, rim: [0, 1], rimK: 0, outline: null, edgeRim: false, rough: 0, line: 99 });
// The tendrils painted apart and thinned away toward their ends (ordered dither: smoke going to nothing), the body over them,
// the face over that.
const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const GLOOM_K = 1.3; // painted larger than the room it fills
const scaleAt = (P, k, o) => scaleParts(P, k).map((q) => { const v = (a) => a && [a[0] + o[0], a[1] + o[1], a[2]]; return { ...q, ...(q.a ? { a: v(q.a), b: v(q.b) } : {}), ...(q.c ? { c: v(q.c) } : {}),
  ...(q.pts ? { pts: q.pts.map(([x, y]) => [x + o[0], y + o[1]]), veins: q.veins.map(([a, b, c, d]) => [a + o[0], b + o[1], c + o[0], d + o[1]]), hub: q.hub && [q.hub[0] + o[0], q.hub[1] + o[1]] } : {}) }; });
function paintGloom(p, o, W, H) {
  const parts = scaleAt(gloomParts(p, [0, 0]), GLOOM_K, o), tr = paintBody(parts.filter((q) => q.trail), { w: W, h: H, mats: GLOOM_MATS, light: { ...GLOOM_LIGHT, outline: null }, seed: 6614 });
  const y0 = o[1] + 58 * GLOOM_K, y1 = o[1] + 108 * GLOOM_K;
  for (let y = y0; y < H; y++) { const t = Math.min(1, (y - y0) / (y1 - y0)) * 16; for (let x = 0; x < W; x++) if (B4[(y & 3) * 4 + (x & 3)] < t) tr.grid[y * W + x] = -1; }
  overlay(tr, paintBody(parts.filter((q) => !q.trail), { w: W, h: H, mats: GLOOM_MATS, light: GLOOM_LIGHT, seed: 6614 }));
  return overlay(tr, paintBody(scaleAt(gloomFace(p, [0, 0]), GLOOM_K, o), { w: W, h: H, mats: FACE_MATS, light: FACE_LIGHT, seed: 6624 }));
}
function* gloomScene(calm) {
  const W = W0, H = H0, D = GLOOM_SCENE.dur / 1000, g = blank(W, H);
  // the room below the last room: a stone vault, a plinth with one lamp on it
  paintRock(g, W, H, [[-4, -4], [W + 4, -4], [W + 4, 262], [-4, 262]], { cell: 12, stretch: [1.9, .7], value: .06, gain: .32, grain: .02, dither: .1, crack: .22, facetK: .06, ledge: 3, lipW: 1, lipMin: .45, ramp: ["ink", "k0", "k1", "k2", "k3"], key: [0, .5, .8], lip: "k3", seed: 6611 }); yield;
  paintRock(g, W, H, [[-4, 258], [W + 4, 258], [W + 4, H + 4], [-4, H + 4]], { cell: 13, stretch: [2.4, .5], value: .06, gain: .55, dither: .15, ramp: ["ink", "k0", "k1", "k2", "k3", "k4"], key: [0, -.8, .5], lip: "k4", lipW: 1, lipMin: .4, seed: 6612 });
  paintRock(g, W, H, [[76, 300], [78, 274], [102, 274], [104, 300]], { cell: 5, value: .1, gain: .6, ramp: ["ink", "k1", "k2", "k3", "k4"], key: [0, -.6, .6], lip: "lp1", lipW: 1, lipMin: .3, seed: 6613 });
  for (let y = 266; y < 274; y++) for (let x = 87; x <= 93; x++) g[y * W + x] = y < 268 ? "k3" : (x === 87 || x === 93) ? "k2" : "lp1"; yield;
  const o = [90, 150], poses = calm ? { open: [{ open: 1, sway: .2 }] } : { shut: [{ open: .25, sway: 0 }], open: [{ open: 1, sway: 0 }, { open: 1, sway: .5 }] };
  const spr = yield* poseSprite((p) => paintGloom(p, o, W, 268), poses, o, 1.2);
  const GK = calm ? [{ t: 0, x: 90, y: 150, pose: "open", alpha: 1 }] : keysOf([[0, 90, 166, { pose: "shut", alpha: 0 }], [4.2, 90, 164, { alpha: 0 }], [5.0, 90, 160, { alpha: .45 }], [5.6, null, null, { pose: "open", alpha: .8 }], [6.3, 90, 153, { alpha: 1 }], [8.8, 90, 150]]);
  // the cold lights come up in the dark one by one, then gather into its corona as it comes
  const corona = Array.from({ length: 13 }, (_, i) => { const a = Math.PI * (1.1 + i * .067), ax = 90 + Math.cos(a) * 72, ay = 74 + Math.sin(a) * 30, sx = 14 + (i * 67) % 152, sy = 40 + (i * 41) % 170, t0 = 2.7 + (i * 7 % 13) * .11;
    return { shape: "ball", r: i % 4 ? 1.3 : 2, x: calm ? ax : sx, y: calm ? ay : sy, ramp: ["d3", "d4", "d5"], alpha: calm ? 1 : 0, keys: calm ? [] : [{ t: 0, alpha: 0 }, { t: t0, alpha: 0 }, { t: t0 + .4, alpha: 1, x: sx, y: sy }, { t: 5.2 + i * .04, x: sx, y: sy }, { t: 6.4 + i * .04, x: ax, y: ay - 4 }, { t: 8.8, x: ax, y: ay - 6 }] }; });
  const sc = { id: "gloomRoom", w: W, h: H, period: 8, still: .3, seed: 6610, palette: GLOOM_PALETTE, layers: [
    gridSprite("room", g, W, H),
    { kind: "glow", x: 90, y: 266, r: 80, squash: 1.1, tint: "lp2", amounts: [.14, .28, .42], into: ["k1", "k2", "k3", "k4", "lp1", "lp2"], only: ["room"], falloff: 1.3, ...(calm ? { strength: 0 } : { fall: [2.0, 2.4] }) },
    { kind: "glow", x: 90, y: 150, r: 74, squash: .8, tint: "d3", amounts: [.08, .16, .24], into: ["k1", "k2", "k3", "k4", "d0", "d1", "d2"], only: ["room"], falloff: 1.2, dither: .5, ...(calm ? {} : { rise: [4.6, 6.4] }) },
    smokeOf(calm, "gloom", [0, 40, W, 150], { scale: [44, 20], ramp: ["k0", "k1", "v0", "k2"], threshold: .58, dither: .12, profile: [0, .5, 1], light: [0, -1], lit: .5, speed: [-1, 1], warpSpeed: [1, -1], seed: 6615 }),
    { id: "flame", kind: "vector", area: [80, 250, 20, 20], view: { x: 0, y: 0, scale: 1, squash: 1, up: 0 }, shapes: flame(90, 266, .6, calm, 0, calm ? null : [1.9, 2.3], 0, ["lp1", "lp2", "lp3"]).map((q) => calm ? { ...q, alpha: 0 } : { ...q, keys: [...q.keys, { t: 2.3, alpha: 1 }, { t: 2.35, alpha: 0 }] }) },
    { id: "gloomvast", kind: "image", sprite: spr, keys: GK, area: [0, 0, W, H] },
    { kind: "glow", x: 90, y: 179, r: 22, squash: 1.1, tint: "d3", amounts: [.12, .24, .36], into: ["k0", "v0", "d0", "v1", "d1", "d2"], only: ["gloomvast"], falloff: 1.2 },
    ...[-1, 1].map((d) => ({ kind: "glow", x: 90 + d * 25, y: 102, r: 10, squash: .6, tint: "d4", amounts: [.12], into: ["k0", "v0", "d0", "v1", "d1", "d2", "d3"], only: ["gloomvast"], falloff: 1.3 })),
    { id: "corona", kind: "vector", area: [0, 0, W, 240], view: { x: 0, y: 0, scale: 1, squash: 1, up: 0 }, shapes: corona },
    smokeOf(calm, "fringe", [10, 190, 160, 80], { scale: [26, 12], ramp: ["k0", "v0", "d0", "d1"], threshold: .56, dither: .12, profile: [0, .4, 1], light: [0, -1], lit: .5, speed: [0, -3], warpSpeed: [1, -1], seed: 6618 }),
    smokeOf(calm, "floorMist", [0, 262, W, 58], { scale: [40, 10], ramp: ["k1", "k2", "v0", "k3"], threshold: .56, profile: [0, .6, 1], light: [0, -1], lit: .5, speed: [-2, 0], warpSpeed: [1, 1], seed: 6616 }),
    { kind: "particles", area: [10, 200, 160, 70], count: calm ? 6 : 16, drift: [0, -24], wobble: 4, bob: 2, ramp: ["d1", "d2", "d3"], cycles: 1, spread: 2, seed: 6617 },
  ] };
  return seqOf("gloomvast", GLOOM_SCENE.title, { sc }, [{ scene: "sc", duration: GLOOM_SCENE.dur, transition: { kind: "fade", duration: 800 }, key: calm ? 6800 : 7400, captions: [nameCaption(GLOOM_SCENE.title, [D * 1000 - 3000, D * 1000], 300)] }], { color: "tx", shadow: "ink" });
}
export const gloomvastSequenceGen = gloomScene;

export const CAPTURE_PAINTED_6 = f({ gateRevenant: gateRevenantSequenceGen, hollowMarshal: hollowMarshalSequenceGen, riftColossus: riftColossusSequenceGen, fractureWarden: fractureWardenSequenceGen, mireHeart: mireHeartSequenceGen, gloomvast: gloomvastSequenceGen });
