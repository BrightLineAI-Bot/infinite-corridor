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
import { paintBody, paintRock, paintBand, gridSprite, bodyActor, blank } from "./capture-scene-paint.ts";
import { smokeOf, sculptRig } from "./capture-scene-art-3.ts";
import { seqOf, nameCaption } from "./capture-scene-kit.ts";
import { wayfarerSprite } from "./pixel-figures.ts";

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
  pl0: "#241228", pl1: "#371d3a", pl2: "#52294e", pl3: "#723b62",
  em0: "#6e2240", em1: "#e14f72", em2: "#ff9ab0",
  bn0: "#4e3c48", bn1: "#a58f9e", bn2: "#dccbd4", te: "#f2e8da",
  lv0: "#4a0c18", lv1: "#b62c1a", lv2: "#ff7e2a", lv3: "#ffdc84",
  st0: "#0d0c13", st1: "#17151f", st2: "#24212e", st3: "#353140", st4: "#4c4757", st5: "#6c6576",
  tc0: "#5e2c10", tc1: "#c0621e", tc2: "#ffae3c", tc3: "#fff0b4",
  gv0: "#14112a", gv1: "#241f46", gv2: "#3e3670", gv3: "#6a62a6",
  tr1: "#2a2230", tr3: "#5a4a58", am1: "#7a4a1c", am3: "#ffc860", am4: "#fff0b0", tx: "#f4e6ee",
});
export const REVENANT_SCENE = f({ shots: f({ gate: 2600, torch: 1500, through: 3300, loom: 3900 }), title: "The Gate Revenant" });
const REV_MATS = f({
  robe: { ramp: ["ink", "sh0", "sh1", "pl0", "pl1", "pl2"], tex: "bark", texK: .35, bump: 1.4, rim: "em1" },
  fold: { ramp: ["ink", "sh1", "pl0", "pl1", "pl2", "pl3"], tex: "bark", texK: .35, bump: 1.4, rim: "em1" },
  hemC: { ramp: ["ink", "sh0", "pl0", "em0", "em1"], tex: "bark", texK: .3, bump: 1, rim: "em2" },
  cloak: { ramp: ["ink", "sh1", "pl0", "pl1", "pl2"], tex: "soft", texK: .4, rim: "em1" },
  hood: { ramp: ["ink", "sh0", "sh1", "pl0", "pl1", "pl2"], tex: "bark", texK: .25, bump: 1, rim: "pl3" },
  trim: { ramp: ["em0", "em0", "em1"], emit: .35, rim: "em2" },
  void: { ramp: ["ink", "ink", "ink", "sh0"] },
  eye: { ramp: ["em0", "em1", "em1", "em2"], emit: .7 },
  bone: { ramp: ["sh2", "bn0", "bn1", "bn2"], tex: "soft", texK: .3, spec: .05, glint: "te", rim: "em2" },
  wing: { ramp: ["ink", "sh1", "pl0", "pl1", "pl2"], tex: "soft", texK: .3, vein: "em0", trans: .08, rim: "em1" },
  lip: { ramp: ["ink", "lv0", "lv0", "lv1"], tex: "soft", texK: .4, emit: .05, rim: "lv2" },
  throat: { ramp: ["ink", "lv0", "lv0", "lv1", "lv2", "lv3"], tex: "skin", texK: .6, bump: 1.2, emit: .12 },
  core: { ramp: ["lv1", "lv2", "lv3"], tex: "soft", texK: .5, emit: .55 },
  tooth: { ramp: ["bn0", "bn1", "bn2", "te"], spec: .1, glint: "te", rim: "lv3" },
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
  if (open > 0) for (const d of [-1, 1]) {
    const span = .5 + .55 * open, lift = .28 * open, root = [d * .13, -.72], tipT = [d * span, -.95 - lift], pts = [root, ...quad(root, [d * span * .7, -1.02 - lift], tipT, 5)], veins = [];
    for (let i = 1; i <= 4; i++) { const k = 1 - i / 4.4, a = [d * span * k + d * .03, -.6 - lift * k + (i % 2 ? .12 : .02)], b = [d * span * (k - .08), -.74 - lift * k * 1.1]; pts.push(a, b); veins.push([...pt(root), ...pt(b)]); }
    pts.push([d * .16, -.3]);
    P.push({ k: "mem", pts: pts.map(pt), z: -.3 * U, m: "wing", veins, veinW: Math.max(.9, U / 80), hub: pt(root), fold: .35, folds: 3 });
    chain([root, [d * span * .62, -1.0 - lift * .9], tipT], .028, .012, "cloak", -.25, -.25);
  }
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
  // the maw: the chest split open, lips of dark flesh, lava deep in the throat, a row of teeth along each lip, four great canines
  if (open > .05) {
    const m = Math.min(1, open), w = (.2 + .1 * m) * nar, h = .3 * m, cy = -.42, lipAt = (up, t) => cy + up * h * (.55 + .45 * Math.sin(Math.PI * t));
    ell([0, cy], [w + .05, h + .06, .06], "lip", .12); ell([0, cy + h * .08], [w * .9, h * .92, .05], "throat", .15); ell([0, cy + h * .28], [w * .32, h * .36, .03], "core", .19);
    for (const [up, n] of [[-1, 9], [1, 8]]) for (let i = 0; i < n; i++) { const t = (i + .5) / n, x = -w * .95 + 1.9 * w * t, lip = lipAt(up, t) * .92 + cy * .08, len = Math.min(h * .32, .06) * (.7 + .3 * ((i * 7) % 3) / 2); cap([x, lip], [x + (t - .5) * .02, lip - up * len], .012, .002, "tooth", .2, .21); }
    for (const [up, t, len] of [[-1, .2, .55], [-1, .8, .55], [1, .33, .28], [1, .67, .28]]) { const x = -w + 2 * w * t, lip = lipAt(up, t) * .95 + cy * .05, L = h * 1.6 * len + .03, bow = (t < .5 ? 1 : -1) * .035;
      chain([[x, lip], [x + bow * .4, lip - up * L * .55], [x + bow, lip - up * L]], .026, .004, "tooth", .22, .24, 0); }
  }
  return P;
}
const REV_LIGHT = f({ key: [.35, -.35, .8], keyK: .55, amb: .05, fill: .06, wrap: .25, gamma: 1.4, rim: [0, -1], rimK: 1.8, outline: "ink", edgeRim: false, rough: .04, line: 6 });
const paintRevenant = (pose, w, h, ox, oy, U, light = REV_LIGHT, seed = 6101) => paintBody(revenantParts(pose, ox, oy, U), { w, h, mats: REV_MATS, light, seed });

// The chamber: masonry walls, the gate the Wayfarer came in by (a pointed arch, its portcullis raised, the passage beyond dark
// with a far cold glimmer), wall torches either side, flagstones, dark pillars framing the near corners.
const GATE = f({ cx: 98, top: 112, base: 238, half: 34 });
function archPts(cx, top, base, half, n = 10) {
  const pts = [[cx - half, base]]; for (let i = 0; i <= n; i++) { const t = i / n, a = Math.PI * (1 - t); pts.push([cx + Math.cos(a) * half, top + 28 - Math.sin(a) * 28 - (1 - Math.abs(t - .5) * 2) * 10]); }
  pts.push([cx + half, base]); return pts;
}
function* chamberBackdrop() {
  const W = W0, H = H0, g = blank(W, H), { cx, top, base, half } = GATE;
  const block = { cell: 8, stretch: [1.9, .75], value: .02, gain: .55, grain: .03, dither: .25, crack: .16, ledge: 3, lipW: 1, lipMin: .45 };
  paintRock(g, W, H, [[-4, -4], [W + 4, -4], [W + 4, base + 2], [-4, base + 2]], { ...block, value: .12, gain: .75, ramp: ["ink", "st0", "st1", "st2", "st3", "st4"], key: [0, .3, .8], lip: "st4", seed: 6111 }); yield;
  // the passage beyond the gate: dark, a cold glimmer far down it
  const inner = archPts(cx, top, base, half - 6);
  paintBand(g, W, H, inner, ["ink", "sh0", "gv0", "gv1", "gv2"], top + 20, base, { tx: 8, ty: 4, grain: .2, seed: 6112 });
  for (let y = 180; y < 238; y++) for (let x = cx - 16; x <= cx + 16; x++) { const d = Math.abs(x - cx) / 16 + Math.abs(y - 214) / 28; if (d < 1 && g[y * W + x]) g[y * W + x] = d < .3 ? "gv3" : d < .6 ? "gv2" : g[y * W + x]; }
  yield;
  // the arch's voussoirs: a thick ring of big lit stones
  const outer = archPts(cx, top - 10, base, half + 8), ring = [...outer, ...inner.slice().reverse()];
  paintRock(g, W, H, ring, { cell: 5, stretch: [.9, 1.1], value: .02, gain: .7, grain: .03, dither: .25, crack: .2, ledge: 3, lipW: 1, lipMin: .4, ramp: ["ink", "st0", "st1", "st2", "st3", "st4"], key: [.3, -.2, .8], lip: "st5", seed: 6113 });
  // the portcullis raised into the arch's head: dark bars ending in spikes
  const inArch = (v) => v === "ink" || v === "sh0" || v === "gv0" || v === "gv1";
  for (let i = -3; i <= 3; i++) { const x = cx + i * 7, y1 = top + 30 - Math.abs(i) * 2; for (let y = top + 6; y < y1; y++) { if (!inArch(g[y * W + x])) continue; g[y * W + x] = "st1"; g[y * W + x + 1] = "st3"; } g[y1 * W + x] = "st4"; }
  for (let x = cx - 26; x <= cx + 26; x++) for (const y of [top + 14, top + 22]) if (inArch(g[y * W + x])) g[y * W + x] = "st2";
  yield;
  // flagstones toward us, lit at their lips
  paintRock(g, W, H, [[-4, base], [W + 4, base], [W + 4, H + 4], [-4, H + 4]], { cell: 11, stretch: [2.4, .55], value: .1, gain: .5, grain: .03, dither: .3, crack: .2, ledge: 2, lipW: 1, lipMin: .35, ramp: ["ink", "st0", "st1", "st2", "st3", "st4"], key: [0, -.8, .5], lip: "st4", seed: 6114 });
  // the torches' sconces on the wall beside the gate
  for (const x of [44, 152]) { for (let y = 152; y < 168; y++) { g[y * W + x] = "st0"; g[y * W + x + 1] = "st3"; } for (let i = -4; i <= 4; i++) { g[150 * W + x + i] = i < 0 ? "st2" : "st4"; g[151 * W + x + i] = "st1"; } }
  yield;
  const fg = blank(W, H);
  const dark = { cell: 10, stretch: [.7, 1.6], value: -.05, gain: .45, grain: .03, dither: .25, crack: .18, ledge: 4, lipW: 1, lipMin: .45, ramp: ["ink", "ink", "st0", "st1", "st2"] };
  paintRock(fg, W, H, [[-4, -4], [18, -4], [22, 60], [20, 160], [24, 250], [30, H + 4], [-4, H + 4]], { ...dark, key: [1, -.2, .5], lip: "tc0", seed: 6115 });
  paintRock(fg, W, H, [[W + 4, -4], [164, -4], [160, 80], [162, 180], [158, 270], [152, H + 4], [W + 4, H + 4]], { ...dark, key: [-1, -.2, .5], lip: "tc0", seed: 6116 });
  yield;
  return { wall: gridSprite("wall", g, W, H), fg: gridSprite("fg", fg, W, H) };
}
// A torch flame: three nested tongues that lean and flicker (keys), guttering to a stub over `gutter` [t0, t1].
function flame(x, y, k, calm, t0 = 0, gutter = null, lean = 0) {
  const tongue = (h, wd, fill, i) => ({ shape: "poly", points: [[-wd, 0], [-wd * .7, -h * .45], [-wd * .15, -h * .8], [0, -h], [wd * .3, -h * .7], [wd * .8, -h * .35], [wd, 0], [0, wd * .5]], x, y, fill, scale: k, rot: lean,
    keys: calm ? [] : [...Array.from({ length: 9 }, (_, j) => ({ t: t0 + j * .17, rot: lean + Math.sin(j * 2.1 + i) * .12, scale: k * (.88 + .14 * Math.sin(j * 1.7 + i * 2)) })),
      ...(gutter ? [{ t: gutter[0], rot: lean - .5, scale: k * .9 }, { t: gutter[1], rot: lean - .9, scale: k * .35 }] : [])] });
  return [tongue(12, 4.4, "tc1", 0), tongue(9, 3, "tc2", 1), tongue(5, 1.6, "tc3", 2)];
}
const STONE_INTO = ["st0", "st1", "st2", "st3", "st4", "st5", "tc0", "tc1", "tc2", "sh1", "sh2", "pl0", "pl1", "pl2", "pl3", "tr1", "tr3"];
function chamberScene(id, bd, calm, { wraith = null, gutter = false } = {}) {
  const W = W0, H = H0, torchK = gutter ? .55 : 1;
  const torch = (x) => ({ kind: "glow", x, y: 140, r: 70, squash: .9, tint: "tc2", amounts: [.12, .24, .38], into: STONE_INTO, falloff: 1.4, strength: torchK, ...(calm ? {} : { flicker: .12 }) });
  const wf = calm ? [{ t: 0, x: 128, y: 290, pose: "idle", face: gutter ? "right" : "left" }]
    : gutter ? [{ t: 0, x: 128, y: 290, pose: "idle", face: "left" }, { t: 1.4, x: 128, y: 290, pose: "idle", face: "right" }] : [{ t: 0, x: 146, y: 292, pose: "walk", face: "left" }, { t: 1.6, x: 128, y: 290, pose: "idle", face: "left" }];
  return { id, w: W, h: H, period: 8, still: .3, seed: 6120, palette: REV_PALETTE, layers: [
    bd.wall,
    smokeOf(calm, "gateHaze", [GATE.cx - 40, 150, 80, 92], { scale: [26, 12], ramp: ["sh0", "gv0", "gv1", "gv2"], threshold: gutter ? .44 : .56, profile: [0, .5, 1], light: [0, -1], lit: .5, speed: [0, gutter ? 3 : 1], warpSpeed: [1, -1], seed: 6121 }),
    ...(wraith ? wraith : []),
    torch(44), torch(152),
    { id: "flames", kind: "vector", area: [24, 120, 140, 40], view: { x: 0, y: 0, scale: 1, squash: 1, up: 0 }, shapes: [...flame(45, 150, gutter ? .7 : 1, calm, 0, gutter && !calm ? [1, 2.4] : null, gutter ? -.3 : 0), ...flame(153, 150, gutter ? .7 : 1, calm, .3, gutter && !calm ? [.8, 2.2] : null, gutter ? -.3 : 0)] },
    smokeOf(calm, "floorMist", [0, 238, W, 82], { scale: [44, 10], ramp: ["st1", "st2", "gv1", "st3"], threshold: gutter ? .46 : .54, profile: [0, .6, 1], light: [0, -1], lit: .5, speed: [gutter ? -4 : -2, 0], warpSpeed: [1, 1], seed: 6122 }),
    { id: "wayfarer", kind: "actor", sprite: wayfarerSprite(34), key: { "#": "ink", d: "tr1", r: "tr3", f: "am1", L: "am4", l: "am3" }, path: wf, reach: [100, 240, 170, 300] },
    { kind: "glow", follow: "wayfarer", r: 30, squash: 1.1, tint: "am3", amounts: [.14, .28], into: STONE_INTO, falloff: 1.5, ...(calm ? {} : { flicker: .08 }) },
    bd.fg,
    { kind: "particles", area: [20, 120, 150, 140], count: calm ? 0 : gutter ? 40 : 18, drift: gutter ? [-34, -18] : [6, -30], wobble: 4, bob: 1, ramp: ["tc0", "tc1", "tc2", "em1"], cycles: 1, spread: 2, seed: 6123 },
  ] };
}
// shot 2: a torch on the wall, close; the flame leans toward the gate and gutters, embers streaming past, smoke curling off it
function* torchScene(calm) {
  const W = W0, H = H0, g = blank(W, H);
  paintRock(g, W, H, [[-4, -4], [W + 4, -4], [W + 4, H + 4], [-4, H + 4]], { cell: 22, stretch: [1.9, .75], value: .02, gain: .55, grain: .03, dither: .25, crack: .12, ledge: 4, lipW: 2, lipMin: .45, ramp: ["ink", "st0", "st1", "st2", "st3", "st4"], key: [0, .3, .8], lip: "st4", seed: 6131 }); yield;
  // the iron sconce: a bracket and a cup, the torch's wrapped haft
  const S = sculptRig([60, 40]);
  S.c([-26, 30], [0, 8], 3.4, 2.6, "iron", 0); S.c([0, 8], [-4, 40], 2.6, 2.6, "iron", 0); S.e([0, 4, 2], [12, 5, 8], "iron", 0, 0); S.c([0, -6, 6], [4, 60, 4], 5, 4, "haft", 0); S.e([0, -10, 8], [8, 9, 7], "rag", 0, 0);
  const b = paintBody(S.P, { w: 120, h: 120, mats: { iron: { ramp: ["ink", "st0", "st2", "st4"], tex: "metal", spec: .08, glint: "tc3", rim: "tc2" }, haft: { ramp: ["ink", "tc0", "am1", "tc1"], tex: "bark", rim: "tc2" }, rag: { ramp: ["ink", "tc0", "tc1", "tc2"], tex: "fur", emit: .2, rim: "tc3" } },
    light: { key: [0, -1, .5], keyK: .9, amb: .05, fill: .04, wrap: .3, gamma: 1.3, rim: [0, -1], rimK: 1.4, outline: "ink", edgeRim: false, rough: .02 }, seed: 6132 });
  stamp(g, W, H, b, 36, 174); yield;
  const fl = (h, wd, fill, i, k) => ({ shape: "poly", points: [[-wd, 0], [-wd * .8, -h * .4], [-wd * .3, -h * .75], [0, -h], [wd * .35, -h * .65], [wd * .85, -h * .3], [wd, 0], [0, wd * .5]], x: 96, y: 206, fill, scale: k,
    keys: calm ? [] : [...Array.from({ length: 6 }, (_, j) => ({ t: j * .14, rot: Math.sin(j * 2.1 + i) * .1, scale: k * (.9 + .12 * Math.sin(j * 1.7 + i * 2)) })), { t: .8, rot: -.5, scale: k * .95 }, { t: 1.2, rot: -1.0, scale: k * .55 }, { t: 1.5, rot: -1.15, scale: k * .3 }] });
  return { id: "revTorch", w: W, h: H, period: 8, still: .3, seed: 6130, palette: REV_PALETTE, layers: [
    gridSprite("wall", g, W, H),
    { kind: "glow", x: 96, y: 180, r: 120, squash: .9, tint: "tc2", amounts: [.12, .24, .36, .5], into: STONE_INTO, falloff: 1.3, ...(calm ? {} : { flicker: .14, fall: [.9, 1.6] }) },
    smokeOf(calm, "fume", [30, 30, 120, 160], { scale: [20, 16], ramp: ["st0", "st1", "st2"], threshold: .62, profile: [0, .6, 1], column: [96, 60, 40], light: [0, -1], lit: .5, speed: [-3, -6], warpSpeed: [-1, 1], seed: 6133 }),
    { id: "flame", kind: "vector", area: [30, 120, 120, 100], view: { x: 0, y: 0, scale: 1, squash: 1, up: 0 }, shapes: [fl(46, 15, "tc1", 0, 1), fl(34, 10, "tc2", 1, 1), fl(18, 5, "tc3", 2, 1)] },
    { kind: "particles", area: [60, 120, 110, 120], count: calm ? 0 : 50, drift: [-70, -24], wobble: 5, bob: 2, ramp: ["tc0", "tc1", "tc2", "tc3"], cycles: 2, spread: 2, seed: 6134 },
  ] };
}
// shot 4: it looms, low; the cape flings open into wings and the chest splits into the lava-lit maw
function* loomScene(calm) {
  const W = W0, H = H0, g = blank(W, H);
  // the vault from below: the arch's dark mouth behind, the floor's edge low in the frame
  paintRock(g, W, H, [[-4, -4], [W + 4, -4], [W + 4, H + 4], [-4, H + 4]], { cell: 9, stretch: [1.9, .75], value: -.02, gain: .45, grain: .03, dither: .25, crack: .16, ledge: 3, lipW: 1, lipMin: .45, ramp: ["ink", "ink", "st0", "st1", "st2"], key: [0, .4, .8], lip: "st3", seed: 6141 }); yield;
  paintBand(g, W, H, archPts(90, 70, 330, 70, 12), ["ink", "sh0", "gv0", "gv1", "gv2"], 80, 300, { tx: 10, ty: 6, grain: .25, seed: 6142 });
  paintRock(g, W, H, [...archPts(90, 56, 330, 84, 12), ...archPts(90, 70, 330, 70, 12).reverse()], { cell: 8, stretch: [.9, .9], value: .1, gain: .55, grain: .03, dither: .25, crack: .2, ledge: 3, lipW: 1, lipMin: .4, ramp: ["ink", "st0", "st1", "st2", "st3", "st4"], key: [0, .4, .8], lip: "st4", seed: 6143 }); yield;
  paintRock(g, W, H, [[-4, 296], [60, 290], [120, 292], [W + 4, 298], [W + 4, H + 4], [-4, H + 4]], { cell: 12, stretch: [2.4, .5], value: .05, gain: .5, ramp: ["ink", "st0", "st1", "st2", "st3"], key: [0, -.8, .5], lip: "st3", lipW: 1, lipMin: .4, seed: 6144 }); yield;
  const U = 132, ox = 90, oy = 292, light = { ...REV_LIGHT, key: [0, .45, .9], keyK: .6, rimK: 2 };
  const poses = calm ? { maw: [{ hem: .2, open: 1 }] } : { drift: [{ hem: 0 }, { hem: .25 }, { hem: .5 }, { hem: .75 }], half: [{ hem: .1, open: .45 }], maw: [{ hem: .2, open: 1 }, { hem: .45, open: .94 }] };
  const spr = yield* poseSprite((p) => paintRevenant(p, W, 268, ox, 262, U, light, 6145), poses, [ox, 262], 3);
  const K = calm ? [{ t: 0, x: 90, y: 300, scale: 1, pose: "maw" }] : keysOf([[0, 90, 316, { scale: .84, pose: "drift", alpha: .7 }], [1.2, 90, 304, { scale: .95, alpha: .85 }], [1.25, null, null, { pose: "half", alpha: 1 }], [1.45, 90, 300, { scale: 1, pose: "maw" }], [3.9, 90, 298, { scale: 1.02 }]]);
  const LAVA_INTO = ["st0", "st1", "st2", "st3", "st4", "sh1", "sh2", "pl0", "pl1", "pl2", "pl3", "bn1", "bn2", "lv1", "lv2", "tc1", "tc2", "em0", "em1", "em2"];
  return { id: "revLoom", w: W, h: H, period: 8, still: .3, seed: 6140, palette: REV_PALETTE, layers: [
    gridSprite("vault", g, W, H),
    smokeOf(calm, "haze", [0, 60, W, 230], { scale: [40, 18], ramp: ["sh0", "gv0", "gv1", "st2"], threshold: .58, profile: [0, .5, 1], light: [0, -1], lit: .5, speed: [-2, 0], warpSpeed: [1, -1], seed: 6146 }),
    { id: "rev", kind: "image", sprite: spr, keys: K, area: [0, 0, W, H] },
    { kind: "glow", x: 90, y: 70, r: 150, squash: 1.2, tint: "gv3", amounts: [.12, .22], into: ["sh0", "sh1", "sh2", "pl0", "pl1", "pl2", "gv1", "gv2", "bn1", "bn2"], only: ["rev"], falloff: 1.6 },
    { kind: "glow", x: 90, y: 248, r: 150, squash: .9, tint: "lv2", amounts: [.1, .18, .26], into: LAVA_INTO, falloff: 1.4, ...(calm ? {} : { rise: [1.3, 1.9], pulse: .15, pulseK: 3 }) },
    smokeOf(calm, "floorMist", [0, 270, W, 50], { scale: [40, 9], ramp: ["st1", "st2", "gv1", "st3"], threshold: .5, profile: [0, .6, 1], light: [0, -1], lit: .5, speed: [-3, 0], warpSpeed: [1, 1], seed: 6147 }),
    { kind: "particles", area: [50, 170, 80, 80], count: calm ? 10 : 46, drift: [0, -90], wobble: 6, bob: 2, ramp: ["lv1", "lv2", "lv3", "em2"], cycles: 2, spread: 2, seed: 6148 },
    { kind: "particles", area: [0, 60, W, 220], count: calm ? 6 : 22, drift: [10, -30], wobble: 4, bob: 1, ramp: ["em0", "tc1", "em1"], cycles: 1, spread: 2, seed: 6149 },
  ] };
}
export function* gateRevenantSequenceGen(calm) {
  const bd = yield* chamberBackdrop(), T = REVENANT_SCENE.shots;
  const gate = chamberScene("revGate", bd, calm); yield;
  const torch = yield* torchScene(calm);
  // the wraith coming through the gate, small and half-there, drifting toward us without hurry
  const small = yield* poseSprite((p) => paintRevenant(p, 96, 92, 50, 86, 58, { ...REV_LIGHT, keyK: .4 }, 6150), calm ? { drift: [{ hem: .3 }] } : { drift: [{ hem: 0 }, { hem: .25 }, { hem: .5 }, { hem: .75 }] }, [50, 86], 3);
  const WK = calm ? [{ t: 0, x: GATE.cx, y: 262, scale: 1.15, alpha: .8 }] : keysOf([[0, GATE.cx, 232, { scale: .5, alpha: 0 }], [.6, GATE.cx, 233, { scale: .55, alpha: .55 }], [1.6, GATE.cx - 2, 246, { scale: .82, alpha: .75 }], [3.3, GATE.cx - 6, 270, { scale: 1.25, alpha: .8 }]]);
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

export const CAPTURE_PAINTED_6 = f({ gateRevenant: gateRevenantSequenceGen });
