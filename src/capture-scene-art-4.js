// Capture scenes, pass 2 (Tim, 2026-12-31; docs/art-bible.md): the creatures that were still flat vectors, painted with
// the painter (capture-scene-paint.ts) as lit, textured volumes faithful to their Standard View models, in the backlit,
// misted staging of capture-scene-art-3.ts. Each is an upgrade of the flat scene of the same id (capture-scene-art-2.ts):
// its story, shots and captions stay; its rock is faceted, its mist wisps, and its creature is painted.
//
// Bounded like the rest: every painting at most PAINT.maxArea pixels, a creature at most PAINT.maxFrames frames, each
// painted once while play is calm (a generator, yielding between paintings). Deterministic: constants and value noise.
import { paintBody, bodyActor, backlight, paintRock, paintBand, gridSprite, blank, stampBody, gridBody, paintPlanks } from "./capture-scene-paint.js?v=r1566-f859519555ee";
import { nameCaption, seqOf } from "./capture-scene-kit.js?v=r1566-f859519555ee";
import { sculptRig, sweptTail, rig, edit, upgrade, autoScene, vecKeys, layerOf, smokeOf, littleKeelStrider, CAPTURE_UPGRADES as UPGRADES_3 } from "./capture-scene-art-3.js?v=r1566-f859519555ee";
import { vnoise } from "./pixel-scene.js?v=r1566-f859519555ee";

const f = Object.freeze;
const TAU = Math.PI * 2;

// A part kit in a creature's own units, scaled by K about `origin` (frame pixels): caps, ellipsoids, boxes, chains and
// flat faces (membranes with a tilt: a facet of a crystal, the side of a cube).
function kit(origin, K) {
  const R = rig(origin), s3 = (p) => [p[0] * K, p[1] * K, (p[2] ?? 0) * K], P = R.P;
  return { P,
    c: (a, b, r, m) => R.c(s3(a), s3(b), r.map((v) => v * K), m),
    e: (q, r, m, rot = 0) => R.e(s3(q), r.map((v) => v * K), m, rot),
    chain: (pts, r0, r1, m, z0 = 0, z1 = z0) => R.chain(pts.map(([x, y]) => [x * K, y * K]), r0 * K, r1 * K, m, z0 * K, z1 * K),
    box: (q, sz, m, rot = 0, bev = 1.2) => P.push({ k: "box", c: [q[0] * K + origin[0], q[1] * K + origin[1], (q[2] ?? 0) * K], s: sz.map((v) => v * K), m, rot, bev: bev * K }),
    face: (pts, z, m, tilt, extra = {}) => R.mem(pts.map(([x, y]) => [x * K, y * K]), z * K, m, { tilt, ...extra, ...(extra.veins ? { veins: extra.veins.map((v) => v.map((u) => u * K)) } : {}), ...(extra.hub ? { hub: extra.hub.map((u) => u * K) } : {}) }),
  };
}
// A painted creature as an image layer standing where the flat vector layer stood (its view and keys), poses keyed.
const imageFor = (L, sprite, S0, poseKeys, extra = {}) => ({ id: L.id, kind: "image", sprite, keys: vecKeys(L, S0, poseKeys), area: L.area, ...extra });
function* paintPoses(poses, paint) {
  const fr = {};
  for (const [name, list] of Object.entries(poses)) { fr[name] = []; for (const p of list) { fr[name].push(paint(p)); yield; } }
  return fr;
}

// ------------------------------------------------------------------ the Machine Queen (pass 4, Tim 2026-12-31: a new story)
// An old town at dusk. We hide in an alley, looking out through a doorway; a troop of her machine thralls (machine-thralls.ts,
// drawn by machine-queen-render.ts: six-legged crawlers under domed porcelain shells, hunched long-armed hunters with plated backs
// and long eyeless heads, upright brutes with great pauldrons, all white plate on red sinew with glowing red seams) floods the
// street. The ground shakes; we pull back into the dark shack and the door swings shut. Silence. The sliver of light at the door's
// edge jumps with each heavy footstep. The footsteps stop; the roof is torn away, and she leans over us: bone-white porcelain over
// blood-red sinew, a broad ribcage, great pauldrons, a crest of white spikes before a red halo, the moon behind her.
const MQ_PAL = f({
  ink: "#050307", sk0: "#0a0814", sk1: "#1c1024", sk2: "#3a1426", sk3: "#6e1e26", sk4: "#b03a26", sk5: "#ff7a3a",
  cl0: "#140c16", cl1: "#2a1420", cl2: "#4a1e28", cl3: "#7e3430",
  st0: "#120c12", st1: "#22161c", st2: "#382228", st3: "#563632", st4: "#84563e",
  tm0: "#0c0808", tm1: "#1c1210", tm2: "#342016", tm3: "#5a3820",
  wn0: "#5a2410", wn1: "#c8702a", wn2: "#ffd27a",
  po0: "#5a5250", po1: "#a8a09a", po2: "#e4dcd2", qp3: "#fffaf4",
  sn0: "#2a0c10", sn1: "#5a0d14", sn2: "#b3121f", qr3: "#e8343a", qe: "#ff6a4a",
  in0: "#070506", in1: "#110b0c", in2: "#1c1414",
  mn0: "#5a6280", mn1: "#b8bcd0", mn2: "#f4f4ff", tx: "#fff0ec", nt0: "#05070f", nt1: "#0e1426", nt2: "#1c2440", nt3: "#34324e",
});
const MQ = f({ W: 188, H: 328, street: 236, door: [28, 50, 160, 298], times: { street: 3800, close: 1600, dark: 2600, roof: 3600 }, steps: [1.0, 1.65, 2.25] });
const THRALL_MATS = f({
  sinew: { ramp: ["ink", "sn0", "sn1", "sn2", "qr3"], tex: "gore", texK: .6, rim: "sk5" },
  bone: { ramp: ["po0", "po0", "po1", "po2", "qp3"], tex: "plate", texK: .4, spec: .06, glint: "qp3", rim: "sk5" },
  seam: { ramp: ["sn2", "qr3", "qe"], emit: .85 },
});
// A thrall's parts at foot point o (scene units), facing right, running at phase ph (0..1).
function thrallParts(cls, o, ph, K = 1) {
  const B = kit(o, K), { c, e, box } = B, a = ph * TAU;
  if (cls === "small") { // the crawler: six legs, a domed shell of plates, a blunt wedge head with one crest spine
    for (let i = 0; i < 3; i++) for (const s of [0, 1]) { const q = a + i * 2.1 + s * Math.PI, z = s ? 3 : -3, px = -5 + i * 5, lift = Math.max(0, Math.sin(q)) * 2;
      c([px, -6, z], [px + 3, -9, z], [1.4, 1.2], "sinew"); c([px + 3, -9, z], [px + 5 + Math.cos(q) * 2.4, -lift, z], [1.2, .7], "sinew"); e([px + 3, -9, z + .5], [1.3, 1.3, 1.1], "bone"); }
    e([0, -6.5, 0], [9, 4.2, 5], "sinew");
    for (let i = 0; i < 4; i++) e([-6 + i * 4, -8, 1], [2.8, 2.8, 3], "bone");
    c([-7, -7, 4.2], [6, -7.5, 4.2], [.4, .4], "seam");
    e([10, -6.5, 1], [4, 2.2, 2.6], "bone", .1); c([8.5, -8, 0], [6, -14, 0], [.8, .2], "bone");
    return B.P;
  }
  if (cls === "large") { // the brute: thick legs, a trapezoid of red muscle, great pauldrons, hammer fists, a small eyeless dome
    for (const s of [0, 1]) { const q = a + s * Math.PI, z = s ? 4 : -4, fx = Math.sin(q) * 7, lift = Math.max(0, Math.cos(q)) * 4;
      c([0, -24, z], [3 + fx * .4, -12 - lift * .5, z], [4.2, 3.6], "sinew"); c([3 + fx * .4, -12 - lift * .5, z], [fx, -2 - lift, z], [3.4, 2.6], "sinew"); e([fx + 2, -1.5 - lift, z + 1], [4.4, 1.8, 3], "bone"); }
    e([4, -36, 0], [12, 14, 8], "sinew", -.15);
    for (let i = 0; i < 4; i++) box([5, -28 - i * 5, 7], [7 - i * .5, 1, 1], "bone", -.1, .5);
    c([5, -24, 8.4], [8, -46, 8.4], [.6, .6], "seam");
    for (const s of [0, 1]) { const q = a + s * Math.PI + Math.PI, z = s ? 8 : -6, sw = Math.sin(q) * 6;
      c([4, -44, z], [10 + sw * .5, -32, z], [3.4, 3], "sinew"); c([10 + sw * .5, -32, z], [14 + sw, -22, z], [3, 2.6], "sinew"); e([14 + sw, -21, z + 1], [3.6, 3.6, 3.4], "bone"); }
    for (const s of [-1, 1]) { e([4 + s * 9, -46, s * 4 + 4], [8, 5.5, 6], "bone", s * .3); e([4 + s * 8, -50, s * 4 + 3], [6, 4, 5], "bone", s * .3); }
    e([10, -50, 6], [4.4, 5, 4.4], "bone"); c([10, -55, 10], [12, -46, 10], [.5, .5], "seam");
    return B.P;
  }
  // the hunter: digitigrade legs, a hunched plated back, long arms raking forward, a long eyeless wedge of a head
  for (const s of [0, 1]) { const q = a + s * Math.PI, z = s ? 3 : -3, fx = Math.sin(q) * 7, lift = Math.max(0, Math.cos(q)) * 4;
    c([0, -20, z], [5 + fx * .4, -12 - lift * .4, z], [3.6, 2.7], "sinew"); c([5 + fx * .4, -12 - lift * .4, z], [fx - 1, -4 - lift, z], [2.5, 1.8], "sinew");
    e([5 + fx * .4, -12 - lift * .4, z + 1], [2.4, 2.2, 2], "bone"); c([fx - 1, -4 - lift, z], [fx + 4, -lift, z], [1.6, 1], "bone"); }
  e([6, -27, 0], [12.5, 8.4, 7.5], "sinew", -.45); e([0, -23, 1], [7, 6.5, 6], "sinew", 0);
  for (let i = 0; i < 5; i++) { const k = i / 4; e([-2 + k * 15, -29 - Math.sin(k * Math.PI) * 4 - k * 5, 4], [3.6, 3.2, 3], "bone", -.4); }
  c([-1, -25, 6.4], [13, -33, 6.4], [.45, .45], "seam");
  for (const s of [0, 1]) { const q = a + s * Math.PI + Math.PI, z = s ? 6 : -4, sw = Math.sin(q) * 5;
    c([13, -32, z], [19 + sw * .4, -24, z], [2.6, 2.1], "sinew"); c([19 + sw * .4, -24, z], [25 + sw, -16, z], [2.1, 1.6], "sinew"); box([22 + sw * .7, -20, z + 2], [1.2, 4, 1], "bone", -.7, .5);
    for (let j = -1; j <= 1; j++) c([25 + sw, -16, z], [31 + sw, -13 + j * 2, z], [.9, .2], "bone"); }
  e([24, -36, 2], [8, 3.2, 3.6], "bone", .22); c([21, -35, 5.4], [29, -34, 5.4], [.4, .35], "seam");
  for (let i = 0; i < 3; i++) c([19, -38, 1], [14 - i * 3, -45 - i, 0], [1, .2], "bone");
  return B.P;
}
// The troops: thralls strung along a run, each its own stride; `frames` of the run cycle.
const MQ_TROOPS = f({
  pack: { w: 200, h: 60, foot: 56, list: [["medium", 14, 0], ["small", 40, .3], ["medium", 62, .55], ["small", 92, .8], ["medium", 112, .2], ["small", 140, .5], ["medium", 162, .7]] },
  brutes: { w: 190, h: 70, foot: 66, list: [["large", 22, 0], ["medium", 62, .4], ["small", 92, .15], ["large", 128, .6], ["medium", 168, .9]] },
});
function* mqTroop(kind, calm, light, K = 1) {
  const T = MQ_TROOPS[kind], n = calm ? 1 : 3, frames = [], w = Math.ceil(T.w * K), h = Math.ceil(T.h * K), foot = Math.round(T.foot * K);
  for (let k = 0; k < n; k++) { const P = []; for (const [cls, x, ph] of T.list) P.push(...thrallParts(cls, [x * K, foot], ph + k / n, K));
    frames.push(paintBody(P, { w, h, mats: THRALL_MATS, light, seed: 4410 })); yield; }
  return bodyActor((b) => b, { run: frames }, [0, foot], { idleFps: 10 });
}
const HOUSE_MATS = f({
  wall: { ramp: ["ink", "st0", "st1", "st2", "st3"], tex: "stone", texK: 1.2, rim: "sk4" },
  plaster: { ramp: ["ink", "st1", "st2", "st3", "st4"], tex: "stone", texK: .9, rim: "sk5" },
  beam: { ramp: ["ink", "tm0", "tm1", "tm2"], tex: "bark", rim: "sk4" },
  roof: { ramp: ["ink", "st0", "cl1", "cl2", "st3"], tex: "plate", texK: 1.4, rim: "sk5" },
  lit: { ramp: ["wn0", "wn1", "wn2"], emit: .7 },
  dark: { ramp: ["ink", "in0", "in1"] },
});
// The houses across the street: timber-framed, leaning, gabled; a few windows still lit, most dark or broken.
function houseParts() {
  const B = kit([0, 0], 1), { e, box, face } = B, foot = 166;
  const H = [[14, 26, 70, -6, "gable"], [52, 18, 92, 0, "eave"], [88, 20, 60, -4, "gable"], [124, 22, 84, 2, "eave"], [168, 26, 72, -2, "gable"]]; // [x, half width, height, z, roof]
  H.forEach(([x, hw, ht, z, roof], i) => {
    const top = foot - ht, mat = i % 2 ? "plaster" : "wall";
    box([x, foot - ht / 2, z], [hw, ht / 2, 5], mat, 0, 1.4);
    // the jetty: an upper storey overhanging on its beam
    box([x, top + ht * .3, z + 3], [hw + 2, ht * .3, 4], mat, 0, 1.2); box([x, top + ht * .6, z + 7.4], [hw + 3, 1.2, 1], "beam", 0, .5);
    for (let k = -1; k <= 1; k++) box([x + k * hw * .8, top + ht * .3, z + 7.2], [1, ht * .3, .8], "beam", 0, .4);
    box([x, top + ht * .02, z + 7.4], [hw + 2, .9, .6], "beam", 0, .3); box([x + hw * .35, top + ht * .3, z + 7.4], [hw * .3, .7, .5], "beam", .7, .3);
    if (roof === "gable") face([[x - hw - 4, top + 1], [x, top - hw * .9], [x + hw + 4, top + 1]], z + 6, "roof", [0, -.35]);
    else face([[x - hw - 3, top + 2], [x - hw + 4, top - 14], [x + hw - 4, top - 14], [x + hw + 3, top + 2]], z + 6, "roof", [0, -.75]);
    box([x + hw * .5, top - (roof === "gable" ? hw * .5 : 16), z + 2], [2.6, 6, 2.6], "wall", 0, .8);
    // pass 5: the half-timbering. Braces cross each storey's panels, a sill beam and a mid rail run under the windows, the
    // corner posts stand proud, and the ground floor has a heavy lintel and a stone plinth
    for (const [y0, y1, zz] of [[top + ht * .02, top + ht * .58, z + 7.4], [top + ht * .62, foot - 2, z + 5.4]]) {
      const yc = (y0 + y1) / 2, hh = (y1 - y0) / 2, ww = hw * .42;
      for (const sx of [-1, 1]) { const cxp = x + sx * hw * .5; B.c([cxp - ww * .9, y1 - 1, zz], [cxp + ww * .9, y0 + 1, zz], [.55, .55], "beam"); if ((i + (y0 > top + ht * .5 ? 1 : 0)) % 2) B.c([cxp - ww * .9, y0 + 1, zz], [cxp + ww * .9, y1 - 1, zz], [.55, .55], "beam"); }
      box([x, yc, zz - .2], [.9, hh, .6], "beam", 0, .3);
      for (const sx of [-1, 1]) box([x + sx * (hw + (zz > z + 6 ? 2 : 0)), yc, zz + .4], [1.2, hh, .9], "beam", 0, .4); }
    box([x, foot - 2, z + 6], [hw + 1, 2, 1.4], "wall", 0, .6);
    // windows: lit (amber) or dark, each in a frame with a sill and a mullion cross; one shutter hanging askew
    [[-.45, .2], [.45, .2], [-.45, .7], [.45, .7]].forEach(([u, v], k) => { const lit = (i * 3 + k) % 5 === 1 || (i * 3 + k) % 7 === 3, wx = x + u * hw * 1.05, wy = top + v * ht;
      box([wx, wy, z + 8.4], [3.4, 4.4, .5], "beam", 0, .3); box([wx, wy, z + 8.8], [2.6, 3.6, .6], lit ? "lit" : "dark", 0, .4);
      box([wx, wy, z + 9.6], [2.6, .35, .3], "beam", 0, .1); box([wx, wy, z + 9.6], [.35, 3.6, .3], "beam", 0, .1); box([wx, wy + 4.6, z + 9.4], [4, .7, 1.2], "beam", 0, .3);
      if ((i + k) % 6 === 2) box([wx + 5, wy + 1, z + 9.6], [1.6, 4, .5], "beam", .25, .3); });
    box([x - hw * .2, foot - 7, z + 6], [4, 7, 1], "dark", 0, .5); box([x - hw * .2, foot - 14.6, z + 7.4], [5.4, 1, 1], "beam", 0, .4);
    // the roof's ridge and eave boards, its tiles in courses
    box([x, top + 1.6, z + 9], [hw + 4, .8, .6], "beam", 0, .3);
  });
  return B.P;
}
function* mqStreet(calm) {
  const { W, H, street } = MQ, g = blank(W, H);
  // the far spire and roofs, pale in the dusk haze
  paintBand(g, W, H, [[0, 196], [20, 184], [34, 190], [60, 176], [70, 100], [74, 76], [78, 100], [88, 176], [110, 186], [140, 172], [188, 186], [188, 240], [0, 240]], ["cl1", "cl2", "cl2", "cl1"], 80, 240, { grain: .1 });
  yield;
  const lightH = backlight([0, -1], [.3, -.2, .8], { keyK: .55, amb: .1, fill: .12, rough: .15, line: 3 });
  stampBody(g, W, H, paintBody(houseParts(), { w: W, h: 170, mats: HOUSE_MATS, light: lightH, seed: 4420 }), 0, street - 166); yield;
  // the cobbles, catching the window light
  paintRock(g, W, H, [[0, street - 2], [W, street - 2], [W, 300], [0, 300]], { ramp: ["ink", "st0", "st1", "st2", "st3"], cell: 4, stretch: [1.9, .6], key: [.2, -.8, .5], value: .05, gain: .55, seed: 4421, crack: .16,
    light: [{ x: 60, y: street + 6, r: 40, sx: 1.5, sy: .5, k: .3 }, { x: 140, y: street + 10, r: 34, sx: 1.6, sy: .5, k: .25 }] });
  yield;
  // the doorway we hide behind: a stone wall, the timber jambs and lintel lit at their inner edges by the street
  const n = blank(W, H), [dx0, dy0, dx1, dy1] = MQ.door, wall = { ramp: ["ink", "in0", "in1", "in2", "st1"], cell: 9, stretch: [1.2, .8], key: [.4, -.3, .6], value: 0, gain: .35, crack: .2 };
  paintRock(n, W, H, [[-4, -4], [W + 4, -4], [W + 4, H + 4], [-4, H + 4], [-4, -4], [dx0, dy0], [dx0, dy1], [dx1, dy1], [dx1, dy0], [dx0, dy0]], { ...wall, seed: 4422,
    light: [{ x: (dx0 + dx1) / 2, y: dy1, r: 60, sx: 1.4, sy: .5, k: .25 }] });
  paintPlanks(n, W, H, [[dx0 - 8, dy0 - 10], [dx0, dy0 - 10], [dx0, dy1 + 2], [dx0 - 8, dy1 + 2]], ["ink", "tm0", "tm1", "tm2"], { pw: 4, value: .25, seed: 4423, rim: "sk4", rimDir: [1, 0] });
  paintPlanks(n, W, H, [[dx1, dy0 - 10], [dx1 + 8, dy0 - 10], [dx1 + 8, dy1 + 2], [dx1, dy1 + 2]], ["ink", "tm0", "tm1", "tm2"], { pw: 4, value: .2, seed: 4424, rim: "wn1", rimDir: [-1, 0] });
  paintPlanks(n, W, H, [[dx0 - 12, dy0 - 10], [dx1 + 12, dy0 - 10], [dx1 + 12, dy0], [dx0 - 12, dy0]], ["ink", "tm0", "tm1", "tm2"], { pw: 3, across: true, value: .25, seed: 4425, rim: "sk3", rimDir: [0, 1] });
  paintRock(n, W, H, [[dx0 - 10, dy1], [dx1 + 10, dy1], [dx1 + 14, H + 4], [dx0 - 14, H + 4]], { ramp: ["ink", "in0", "in1", "in2", "st1", "st2"], cell: 6, stretch: [1.6, .6], key: [0, -.9, .4], value: 0, gain: .5, seed: 4426, lip: "sk4", lipW: 1, lipMin: .2 });
  // a broken cask in the alley's dark corner
  paintPlanks(n, W, H, [[8, 262], [30, 258], [34, 300], [6, 304]], ["ink", "tm0", "tm1"], { pw: 5, value: .2, seed: 4427, rim: "tm2", rimDir: [1, 0] });
  yield;
  return { back: gridSprite("town", g, W, H), near: gridSprite("doorway", n, W, H) };
}
// The shack's inside: plank walls in the dark, the doorway small and far now; the door (painted at four swings), its sliver.
const DOOR_MATS = f({ board: { ramp: ["ink", "in1", "tm0", "tm1", "tm2"], tex: "bark", texK: 1.2, rim: "wn1" }, strap: { ramp: ["ink", "in1", "st1", "po0"], tex: "metal", rim: "wn1" } });
const MQ_SHACK = f({ door: [74, 118, 114, 250], swings: [1.35, .95, .55, .2, 0] }); // the opening; the door's swing angles (radians) through its close
function doorParts(th) {
  const [x0, y0, x1, y1] = MQ_SHACK.door, cy = (y0 + y1) / 2, hh = (y1 - y0) / 2, s = 1 + .55 * Math.sin(th), vx = 94, ex = vx + (x0 + (x1 - x0) * Math.cos(th) - vx) * s;
  const B = rig([0, 0]), q = [[x0, y0], [ex, cy - hh * s], [ex, cy + hh * s], [x0, y1]];
  if (Math.abs(ex - x0) < 1.5) { B.c([x0, y0, 4], [x0, y1, 4], [1.2, 1.2], "board"); return B.P; }
  B.mem(q, 4, "board", { tilt: [th > .1 ? -.5 : 0, 0] });
  for (const k of [.22, .78]) { const ya = y0 + (y1 - y0) * k, yb = cy + (k - .5) * 2 * hh * s; B.c([x0 + 1, ya, 6], [ex - 1, yb, 6], [1, 1], "strap"); }
  return B.P;
}
function* mqShack(calm) {
  const { W, H } = MQ, [x0, y0, x1, y1] = MQ_SHACK.door, g = blank(W, H);
  // the street seen through the far doorway: the red dusk, the houses' black shapes, a lit window, the cobbles
  paintBand(g, W, H, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], ["sk2", "sk3", "sk4", "sk5"], y0, y0 + 80, { grain: .08 });
  paintBand(g, W, H, [[x0, 166], [82, 150], [90, 158], [98, 140], [108, 150], [x1, 146], [x1, 226], [x0, 226]], ["st0", "st1", "st1"], 150, 226, { grain: .2 });
  for (const [wx, wy] of [[86, 176], [104, 170]]) for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) g[(wy + j) * W + wx + i] = j < 1 ? "wn1" : "wn2";
  paintRock(g, W, H, [[x0, 224], [x1, 224], [x1, y1], [x0, y1]], { ramp: ["st0", "st1", "st2", "st3"], cell: 3, stretch: [1.8, .6], key: [0, -.8, .5], value: .1, gain: .5, seed: 4431 });
  yield;
  // the walls: rough boards, the floor of packed earth, all but black
  const lightIn = [{ x: 94, y: 250, r: 70, sx: 1.6, sy: .7, k: .16 }];
  paintPlanks(g, W, H, [[-4, -4], [W + 4, -4], [W + 4, 262], [-4, 262], [-4, -4], [x0, y0], [x0, y1], [x1, y1], [x1, y0], [x0, y0]], ["ink", "in0", "in1", "in2", "tm0", "tm1"], { pw: 9, value: .18, gain: .3, seed: 4432, light: lightIn, knots: true });
  paintPlanks(g, W, H, [[0, 0], [W, 0], [W, 16], [0, 22]], ["ink", "in0", "in1", "tm0"], { pw: 5, across: true, value: .2, seed: 4433 });
  paintPlanks(g, W, H, [[0, 22], [W, 16], [W, 24], [0, 30]], ["ink", "in0", "tm0", "tm1"], { pw: 9, value: .25, seed: 4434 });
  paintRock(g, W, H, [[-4, 250], [W + 4, 250], [W + 4, H + 4], [-4, H + 4]], { ramp: ["ink", "in0", "in1", "in2", "tm0"], cell: 7, stretch: [2, .5], key: [0, -.8, .5], value: 0, gain: .35, seed: 4435, light: [{ x: 94, y: 262, r: 50, sx: 1.6, sy: .5, k: .3 }] });
  // the timber frame of the far door, lit at its inside edge; a table and a fallen stool in the dark
  paintPlanks(g, W, H, [[x0 - 5, y0 - 5], [x0, y0 - 5], [x0, y1], [x0 - 5, y1]], ["ink", "in1", "tm0", "tm1"], { pw: 5, seed: 4436, rim: "wn0", rimDir: [1, 0] });
  paintPlanks(g, W, H, [[x1, y0 - 5], [x1 + 5, y0 - 5], [x1 + 5, y1], [x1, y1]], ["ink", "in1", "tm0", "tm1"], { pw: 5, seed: 4437, rim: "wn0", rimDir: [-1, 0] });
  paintPlanks(g, W, H, [[x0 - 5, y0 - 6], [x1 + 5, y0 - 6], [x1 + 5, y0], [x0 - 5, y0]], ["ink", "in1", "tm0", "tm1"], { pw: 3, across: true, seed: 4438 });
  paintPlanks(g, W, H, [[132, 238], [178, 234], [178, 240], [132, 244]], ["ink", "in0", "in1", "tm0"], { pw: 3, across: true, seed: 4439 });
  for (const [a, b] of [[136, 244], [172, 240]]) paintPlanks(g, W, H, [[a, b], [a + 3, b], [a + 3, 286], [a, 286]], ["ink", "in0", "in1"], { pw: 3, seed: 4440 });
  paintPlanks(g, W, H, [[20, 270], [44, 276], [42, 282], [18, 276]], ["ink", "in0", "in1", "tm0"], { pw: 3, across: true, seed: 4441 });
  yield;
  const light = { key: [.2, .1, .6], keyK: .35, amb: .04, fill: 0, wrap: .2, gamma: 1.4, rim: [1, 0], rimK: 1.4, outline: "ink" };
  const swings = calm ? [0] : MQ_SHACK.swings, poses = {};
  swings.forEach((th, i) => { poses[`d${i}`] = [paintBody(doorParts(th), { w: 130, h: 240, mats: DOOR_MATS, light, seed: 4442 })]; });
  yield;
  return { back: gridSprite("shack", g, W, H), door: bodyActor((b) => b, poses, [0, 0]) };
}
// The roof seen from below (rafters and boards, moonlight in the cracks) with her talons hooked over its torn edge.
const QUEEN4_MATS = f({
  sinew: { ramp: ["ink", "sn0", "sn1", "sn2", "qr3"], tex: "gore", texK: .7, rim: "mn1", spec: .02, glint: "qe" },
  cord: { ramp: ["ink", "sn0", "sn1", "sn2"], tex: "bark", texK: .8, rim: "mn1" },
  bone: { ramp: ["ink", "po0", "po1", "po2", "qp3"], tex: "plate", texK: .45, spec: .05, glint: "qp3", rim: "mn2" },
  spike: { ramp: ["po0", "po1", "po2", "qp3"], spec: .08, glint: "qp3", rim: "mn2" },
  halo: { ramp: ["sn2", "qr3", "qe", "qe"], emit: .7, rim: "qe" },
  seam: { ramp: ["sn2", "qr3", "qe"], emit: .9 },
  eye: { ramp: ["qe", "qe", "qp3"], emit: .95 },
});
function queen4Parts(reach = 0) {
  const B = kit([90, 262], 1.3), { c, e, box, chain } = B;
  // the tail behind her, curling up on the right, barbed with white spines
  const tail = [[26, -20], [52, -52], [62, -96], [56, -130], [42, -150], [30, -154]];
  chain(tail, 6, 2, "sinew", -18, -20);
  tail.slice(1).forEach(([x, y], i) => c([x, y, -16], [x + 8 - i, y - 4 - i * .5, -18], [2, .3], "spike"));
  // the body: a broad chest (two pectoral masses under the collar) narrowing to the waist, a ribcage of curved porcelain bars over
  // red sinew, the red seam down the sternum
  e([0, -40, 0], [16, 24, 13], "sinew"); e([0, -64, 4], [20, 20, 15], "sinew"); e([0, -100, 2], [34, 10, 15], "sinew");
  for (const d of [-1, 1]) e([d * 13, -88, 8], [16, 14, 14], "sinew", d * .2);
  // pass 5: ribs, not a lantern. Each rib leaves the sternum, arcs out and sweeps DOWN round the flank, tapering, the upper
  // ones long and the lower ones shorter and steeper (the last two floating); sinew shows dark between them; the sternum is a
  // tapering blade
  for (let i = 0; i < 6; i++) { const y = -94 + i * 8.5, wd = 26 - i * 1.2 - (i > 3 ? (i - 3) * 2.5 : 0), dr = 10 + i * 2.4, th = 2.5 - i * .15;
    for (const d of [-1, 1]) { const p0 = [d * (i > 3 ? 7 : 3.4), y, 22], p1 = [d * wd * .45, y - 1, 22.5], p2 = [d * wd * .85, y + dr * .45, 19], p3 = [d * (wd + 1), y + dr, 13];
      c(p0, p1, [th, th * .9], "bone"); c(p1, p2, [th * .9, th * .75], "bone"); c(p2, p3, [th * .75, th * .4], "bone"); } }
  box([0, -76, 23], [3.2, 17, 2], "bone", 0, 1.4); c([0, -59, 23.5], [0, -50, 23], [2.4, .6], "bone");
  for (const d of [-1, 1]) e([d * 8, -54, 16], [6, 9, 8], "sinew", d * .2);
  c([0, -46, 25.6], [0, -100, 25.6], [.7, .7], "seam");
  // the pauldrons: three lames of porcelain each side, overlapping down the shoulder, spiked along the top
  for (const d of [-1, 1]) { for (let k = 0; k < 3; k++) box([d * (34 + k * 3), -104 + k * 7, 10 - k], [12 - k, 3.4, 6], "bone", d * (.35 + k * .12), 1.6);
    e([d * 30, -106, 6], [12, 8, 9], "bone", d * .25);
    for (let k = 0; k < 3; k++) c([d * (26 + k * 7), -110 + k * 3, 8], [d * (34 + k * 11), -128 + k * 5, 4], [2.4, .3], "spike"); }
  c([0, -104, 4], [0, -126, 14], [8, 6.5], "cord"); for (const d of [-1, 1]) c([d * 5, -102, 7], [d * 2.6, -128, 15], [2.2, 1.8], "cord");
  // the halo behind her head, the crest of spikes fanned before it, the porcelain skull bowed toward us
  const hy = -142 + reach * 3, hz = 18 + reach * 4;
  for (let i = 0; i < 40; i++) { const a = i / 40 * TAU; e([Math.cos(a) * 26, hy - 8 + Math.sin(a) * 26, -6], [1.7, 1.7, 1.4], "halo"); }
  for (let i = 0; i < 11; i++) { const a = -1.3 + i * .26, L = 26 + (i % 2) * 12 + (i === 5 ? 8 : 0); c([Math.sin(a) * 4, hy - 8, -2], [Math.sin(a) * L, hy - 8 - Math.cos(a) * L, -4], [2.2, .3], "spike"); }
  e([0, hy, hz], [10, 14, 11], "bone"); e([0, hy + 8, hz + 6], [7.4, 9, 6], "bone"); e([0, hy + 16, hz + 8], [5.4, 4, 4.6], "bone");
  for (const d of [-1, 1]) c([d * 8, hy - 2, hz + 4], [d * 6, hy + 12, hz + 7], [1.6, 1], "bone");
  c([0, hy - 12, hz + 10], [0, hy + 14, hz + 12.6], [1, .8], "seam");
  for (const d of [-1, 1]) e([d * 3.8, hy + 6, hz + 12.2], [1.7, .9, .8], "eye");
  // the right arm raised high (it tore the roof away); the left reaching down for us, white blades on the forearms, talons spread
  c([36, -98, 8], [62, -140, 4], [6.6, 5.4], "sinew"); c([62, -140, 4], [70, -196, 0], [5.4, 4.4], "sinew"); e([62, -140, 6], [5.4, 5.4, 4.6], "bone");
  box([67, -168, 6], [2.6, 16, 2], "bone", .14, 1);
  const el = [-46 - reach * 8, -66 - reach * 4, 30 + reach * 4], wr = [-24 - reach * 10, -60 - reach * 16, 52 + reach * 10];
  c([-36, -98, 8], el, [6.6, 5.4], "sinew"); c(el, wr, [5.4, 4.4], "sinew"); e([el[0], el[1], el[2] + 2], [5.4, 5.4, 4.6], "bone");
  box([(el[0] + wr[0]) / 2 - 3, (el[1] + wr[1]) / 2, (el[2] + wr[2]) / 2 + 4], [2.6, 13, 2], "bone", -.9, 1);
  // the hand reaching for us: a broad palm, five jointed fingers splayed toward the camera, each sinew to a porcelain knuckle
  // then a long white talon, the nearest the largest (it fills the low foreground as it comes)
  e([wr[0], wr[1] + 3, wr[2] + 2], [11, 8.5, 7], "sinew"); e([wr[0] - 1, wr[1], wr[2] + 6], [7, 4, 4], "bone", -.2);
  for (let k = 0; k < 5; k++) { const a0 = -1.05 + k * .5, bx = wr[0] + Math.sin(a0) * 8, by = wr[1] + 6 + Math.cos(a0) * 4, zz = wr[2] + 5 + k * .5, L1 = 9 + (k === 2 ? 2 : 0), L2 = 15 + (k === 2 ? 4 : 0) - Math.abs(k - 2);
    const kn = [bx + Math.sin(a0) * L1, by + Math.cos(a0) * L1, zz + 6], tp = [kn[0] + Math.sin(a0 + .25) * L2, kn[1] + Math.cos(a0 + .25) * L2, zz + 16];
    c([bx, by, zz], kn, [2.8, 2.2], "sinew"); e(kn, [2.6, 2.6, 2.4], "bone"); c(kn, tp, [2.3, .3], "spike"); }
  return B.P;
}
function roofGrid(W, H, talons) {
  const g = blank(W, H), edge = [[-4, -4], [W + 4, -4], [W + 4, 292], [160, 284], [128, 292], [100, 282], [70, 292], [44, 284], [14, 292], [-4, 286]];
  paintPlanks(g, W, H, edge, ["ink", "in0", "in1", "tm0", "tm1"], { pw: 7, across: true, value: .22, gain: .35, seed: 4450, knots: true, rim: "mn0", rimDir: [0, 1] });
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const p = y * W + x; if (g[p] === "ink" && vnoise(x / 4, y / 1.2, 4451) > .8 && g[p + 1]) g[p] = vnoise(x / 9, y, 4452) > .5 ? "mn0" : "sk2"; }
  for (const [a, b] of [[20, 0], [92, 0], [150, 0]]) paintPlanks(g, W, H, [[a, b], [a + 12, b], [a + 40, 300], [a + 28, 300]], ["ink", "tm0", "tm1", "tm2"], { pw: 12, value: .25, seed: 4453 + a });
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!inside(edge, x + .5, y + .5)) g[y * W + x] = null;
  stampBody(g, W, H, talons, 112, 252);
  return g;
}
function inside(pts, x, y) { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi || 1e-9) + xi) c = !c; } return c; }
function talonParts() {
  const B = rig([0, 0]);
  for (let k = 0; k < 4; k++) { const x = 18 + k * 9; B.c([x, 14 + k, 2], [x + 2, 30 + (k % 2) * 3, 4], [3, 2.2], "sinew"); B.c([x + 2, 30 + (k % 2) * 3, 4], [x + 6, 40 + k, 6], [2, .3], "spike"); }
  return B.P;
}
function* mqRoof(calm) {
  const { W, H } = MQ, g = blank(W, H);
  // the shack's walls round the frame, seen from below, their tops torn ragged where the roof was
  const wall = (pts, seed, rim) => paintPlanks(g, W, H, pts, ["ink", "in0", "in1", "in2", "tm0"], { pw: 8, value: .2, seed, rim, rimDir: [0, -1], knots: true });
  wall([[-4, H + 4], [-4, 180], [8, 174], [14, 188], [24, 184], [30, 206], [36, 222], [38, H + 4]], 4460, "mn1");
  wall([[W + 4, H + 4], [W + 4, 196], [178, 204], [170, 198], [162, 214], [154, 236], [150, H + 4]], 4461, "mn1");
  wall([[-4, H + 4], [-4, 292], [30, 288], [48, 294], [70, 286], [92, 296], [118, 288], [140, 294], [166, 286], [W + 4, 290], [W + 4, H + 4]], 4462, "sk4");
  yield;
  const light = backlight([.3, -1], [-.2, .35, .8], { keyK: .5, amb: .05, fill: .04, rimK: 2.2, rough: .2, line: 4 });
  const fr = yield* paintPoses(calm ? { reach: [1] } : { loom: [0], reach: [1] }, (r) => paintBody(queen4Parts(r), { w: 180, h: 216, mats: QUEEN4_MATS, light, seed: 4463 }));
  const talons = paintBody(talonParts(), { w: 70, h: 46, mats: QUEEN4_MATS, light, seed: 4464 }); yield;
  const roof = gridBody(roofGrid(W, 300, talons), W, 300); yield;
  return { walls: gridSprite("walls", g, W, H), queen: bodyActor((b) => b, fr, [90, 214]), roof: bodyActor((b) => b, { idle: [roof] }, [0, 0]) };
}
// The scenes and the shots.
function* queenStory(seq, calm) {
  const { W, H, street, door, steps } = MQ, still = calm ? 0 : 1;
  const lightT = backlight([0, -1], [.6, -.3, .6], { keyK: .5, amb: .06, fill: .08, rimK: 2.2, rough: .1, line: 3 });
  const packFar = yield* mqTroop("pack", calm, lightT, 1.05), brutes = yield* mqTroop("brutes", calm, lightT, 1.45), pack = yield* mqTroop("pack", calm, lightT, 1.6);
  const town = yield* mqStreet(calm), shack = yield* mqShack(calm), roof = yield* mqRoof(calm);
  const area = [door[0], door[1], door[2] - door[0], door[3] - door[1]];
  const run = (spr, y, scale, passes) => ({ kind: "image", sprite: spr, area, fps: calm ? 1 : 10,
    keys: calm ? [{ t: 0, x: passes[0][2] ?? 0, y, scale }] : passes.flatMap(([a, b], k) => [{ t: a - .02, x: -320, y, scale, alpha: 0 }, { t: a, alpha: 1 }, { t: b, x: 250, alpha: 1 }, { t: b + .01, alpha: k === passes.length - 1 ? 1 : 0 }]) });
  const streetSc = { id: "mqStreet", w: W, h: H, period: 8, still: .3, seed: 4470, palette: MQ_PAL, layers: [
    { id: "sky", kind: "sky", stops: [[0, "sk0"], [40, "sk1"], [100, "sk2"], [150, "sk3"], [190, "sk4"], [222, "sk5"]] },
    smokeOf(calm, "clouds", [0, 50, W, 110], { scale: [56, 14], ramp: ["sk1", "cl1", "cl2", "cl3"], threshold: .54, profile: [0, .4, 1], light: [0, 1], lit: .6, speed: [-2, 0], seed: 4471 }),
    { kind: "glow", x: 94, y: 226, r: 120, squash: 2.4, tint: "sk5", amounts: [.15, .3], into: ["sk2", "sk3", "sk4", "sk5", "cl1", "cl2", "cl3"], only: ["sky", "clouds"], falloff: 1.4 },
    town.back,
    { id: "far", ...run(packFar, street + 14, 1, [[0.9, 2.4, -40], [2.5, 3.9]]) },
    smokeOf(calm, "mist", [36, street - 18, 116, 34], { scale: [40, 9], ramp: ["st1", "cl2", "cl3"], threshold: .56, profile: [0, .5, 1], light: [0, -1], lit: .6, speed: [3, 0], seed: 4472 }),
    { id: "mid", ...run(brutes, street + 36, 1, [[1.4, 2.9, 20], [3.0, 4.4]]) },
    { id: "near", ...run(pack, street + 62, 1, [[1.9, 3.2, -90], [3.3, 4.6]]) },
    smokeOf(calm, "dust", [36, street + 30, 116, 32], { scale: [30, 8], ramp: ["st2", "st3", "cl3"], threshold: .6, profile: [0, .5, 1], light: [0, -1], lit: .5, speed: [6, 0], seed: 4473 }),
    town.near,
    { kind: "particles", area: [36, 70, 116, 160], count: calm ? 0 : 24, drift: [16, -40], wobble: 3, ramp: ["sk4", "sk5", "wn2"], cycles: 2, spread: 2, seed: 4474 },
  ] };
  // the shack: the door's swing, the light from the street dying as it shuts, the sliver at its edge jumping with each step
  const sw = MQ_SHACK.swings, t0 = .55, tShut = t0 + (sw.length - 1) * .12, dk = calm ? [{ t: 0, x: 0, y: 0, pose: `d${0}` }] : [{ t: 0, x: 0, y: 0, pose: "d0" }, ...sw.slice(1).map((_, i) => ({ t: t0 + (i + 1) * .12, pose: `d${i + 1}` }))];
  const S2 = MQ.times.close / 1000, jolt = (k) => (calm ? [] : steps.flatMap((s, i) => [{ t: S2 + s - .01, ...k(0) }, { t: S2 + s, ...k(i + 1) }, { t: S2 + s + .14, ...k(0) }]));
  const doorKeys = [...dk, ...jolt((i) => ({ y: i ? 1 + (i > 2 ? 1 : 0) : 0 }))].sort((a, b) => a.t - b.t);
  const crackX = MQ_SHACK.door[2] - 1, crack = (pts, x, y, fill) => ({ shape: "poly", points: pts, x, y, fill, alpha: 0, keys: [{ t: 0, alpha: 0 }, { t: tShut, alpha: 0 }, { t: tShut + .05, alpha: 1 }, ...jolt((i) => ({ x: x + (i ? (i % 2 ? 1 : -1) : 0), alpha: i ? .6 : 1 }))].sort((a, b) => a.t - b.t) });
  const dust = calm ? [] : steps.flatMap((s, i) => [0, 1, 2, 3].map((j) => { const x = 104 + ((i * 7 + j * 11) % 24), y0 = 30 + j * 6; return { shape: "poly", points: [[0, 0], [1, 0], [1, 1], [0, 1]], x, y: y0, fill: j % 2 ? "tm1" : "in2", alpha: 0, keys: [{ t: 0, alpha: 0 }, { t: S2 + s, alpha: 0, y: y0 }, { t: S2 + s + .1, alpha: .9 }, { t: S2 + s + 1.1, y: y0 + 150 + j * 20, alpha: 0 }] }; }));
  const shackSc = { id: "mqShack", w: W, h: H, period: 8, still: .3, seed: 4480, palette: MQ_PAL, layers: [
    shack.back,
    { kind: "glow", x: 94, y: 236, r: 80, squash: 1.6, tint: "wn1", amounts: [.12, .24], into: ["in0", "in1", "in2", "tm0", "tm1", "tm2", "wn0"], only: ["shack"], falloff: 1.2, ...(calm ? { fall: [0, .01] } : { fall: [t0 + .1, tShut + .1] }) },
    { id: "door", kind: "image", sprite: shack.door, area: [40, 100, 100, 170], fps: 1, keys: calm ? [{ t: 0, x: 0, y: 0, pose: `d0` }] : doorKeys },
    { id: "crack", kind: "vector", area: [70, 110, 80, 210], view: { x: 0, y: 0, scale: 1, squash: 1, up: 0 }, shapes: [
      crack([[0, 0], [1, 0], [1, 131], [0, 131]], crackX, MQ_SHACK.door[1] + 1, "wn2"), crack([[0, 0], [1, 0], [1, 40], [0, 40]], crackX, MQ_SHACK.door[1] + 46, "wn1"),
      crack([[0, 0], [3, 0], [28, 46], [16, 46]], crackX - 1, MQ_SHACK.door[3], "wn0"), crack([[-36, 0], [0, 0], [0, 1], [-36, 1]], crackX, MQ_SHACK.door[3] - 1, "wn0"), ...dust] },
    smokeOf(calm, "murk", [0, 230, W, 50], { scale: [40, 10], ramp: ["in0", "in1", "in2"], threshold: .6, profile: [0, .5, 1], light: [0, -1], lit: .4, speed: [1, 0], seed: 4481 }),
  ] };
  // the roof torn away: the moon, the clouds running, and her
  const R4 = 1.0;
  const debris = calm ? [] : Array.from({ length: 22 }, (_, i) => { const x = 10 + (i * 37) % 170, y = 120 + (i * 23) % 60, up = i % 3 !== 0, dx = ((i * 13) % 9 - 4) * 10, dy = up ? -160 - (i % 5) * 30 : 200 + (i % 4) * 30;
    return { shape: "poly", points: i % 2 ? [[-4, -1], [4, 0], [3, 2], [-3, 1]] : [[-2, -3], [2, -2], [1, 3], [-2, 2]], x, y, fill: i % 2 ? "tm1" : "tm2", stroke: "ink", alpha: 0,
      keys: [{ t: 0, alpha: 0 }, { t: .5, alpha: 0, x, y, rot: 0 }, { t: .55, alpha: 1 }, { t: R4 + (i % 4) * .15, x: x + dx, y: y + dy, rot: i * 1.3, alpha: up ? .2 : 1 }] }; });
  const roofSc = { id: "mqRoof", w: W, h: H, period: 8, still: .3, seed: 4490, palette: MQ_PAL, layers: [
    { id: "sky", kind: "sky", stops: [[0, "nt0"], [80, "nt1"], [170, "nt2"], [250, "nt3"], [320, "sk2"]] },
    { id: "stars", kind: "stars", area: [0, 0, W, 180], count: 70, ramp: ["nt2", "mn0", "mn1", "mn2"], twinkle: calm ? 0 : .4, seed: 4491 },
    { id: "moon", kind: "disc", x: 128, y: 92, r: 30, ramp: ["mn0", "mn1", "mn1", "mn2"], light: [.4, -.6] },
    { kind: "glow", x: 128, y: 92, r: 90, squash: 1, tint: "mn1", amounts: [.1, .2, .3], into: ["nt0", "nt1", "nt2", "nt3", "cl1", "cl2", "mn0"], only: ["sky", "clouds"], falloff: 1.5 },
    smokeOf(calm, "clouds", [0, 30, W, 150], { scale: [60, 16], ramp: ["nt1", "nt2", "nt3", "mn0"], threshold: .58, profile: [0, .4, 1], light: [.3, -1], lit: .7, speed: [-3, 0], seed: 4492 }),
    { id: "queen", kind: "image", sprite: roof.queen, area: [0, 20, W, 300], fps: 1, keys: calm ? [{ t: 0, x: 94, y: 300, pose: "reach" }] : [{ t: 0, x: 94, y: 308, pose: "loom" }, { t: R4, x: 94, y: 302 }, { t: 2.2, x: 94, y: 300, pose: "reach" }] },
    { kind: "glow", x: 96, y: 238, r: 26, squash: 1.6, tint: "qe", amounts: [.15, .3], into: ["po0", "po1", "po2", "sn1", "sn2", "qr3", "qe"], only: ["queen"], falloff: 1.2, ...(calm ? {} : { pulse: .3, pulseK: 2 }) },
    smokeOf(calm, "dust", [0, 272, W, 40], { scale: [36, 10], ramp: ["in2", "tm1", "cl2", "mn0"], threshold: .62, profile: [0, .4, 1], light: [.3, -1], lit: .6, speed: [-2, -4], seed: 4493 }),
    roof.walls,
    { id: "roof", kind: "image", sprite: roof.roof, area: [0, 0, W, 300], fps: 1, keys: calm ? [{ t: 0, x: 0, y: 0, alpha: 0 }] : [{ t: 0, x: 0, y: 0, alpha: 1 }, { t: .45, x: 0, y: 2 }, { t: .5, x: 4, y: -6 }, { t: R4, x: 120, y: -300, alpha: 1 }, { t: R4 + .01, alpha: 0 }] },
    { id: "debris", kind: "vector", area: [0, 0, W, H], view: { x: 0, y: 0, scale: 1, squash: 1, up: 0 }, shapes: debris },
    { kind: "particles", area: [10, 100, 170, 180], count: calm ? 0 : 30, drift: [-10, -50], wobble: 3, ramp: ["tm1", "mn0", "mn1"], cycles: 1, spread: 2, seed: 4494 },
  ] };
  const T = MQ.times, cam = (sh) => (calm ? "still" : { from: [4, 4], to: [4, 4], ...sh }), title = seq.title;
  return seqOf("machineQueen", title, { street: streetSc, shack: shackSc, roof: roofSc }, [
    { scene: "street", duration: T.street, transition: { kind: "fade", duration: 900 }, camera: cam({ shake: 1.5, shakeAt: [2900, 3800] }), key: calm ? 2400 : 2400 },
    { scene: "shack", duration: T.close, transition: { kind: "dissolve", duration: 300 }, camera: cam({ shake: 2, shakeAt: [0, 900] }), key: 1400 },
    { scene: "shack", duration: T.dark, sceneAt: T.close, camera: cam({}), key: 1100 },
    { scene: "roof", duration: T.roof, camera: cam({ shake: 2, shakeAt: [450, 1100] }), key: calm ? 1000 : 2800, captions: [nameCaption(title, [1600, T.roof], 300)] },
  ]);
}

// ------------------------------------------------------------------ the King Cobra (pass 4, Tim 2026-12-31: redone)
// As the game draws it (king-cobra.ts): a very long ash-grey snake scattered with black blotches, a blunt pale head, green eyes; here
// in its king's state, the hood spread. Tall grass at dusk among fallen temple stones, a great low sun: something long moves under the
// grass. Then it rears, huge against the sun, its hood spread and lit through at the edges, sways, and strikes.
const KC_PAL = f({
  ink: "#060406", sk0: "#100a10", sk1: "#2a1418", sk2: "#5a2420", sk3: "#a24e28", sk4: "#e89a4c", sk5: "#ffd890",
  sn0: "#f08a40", sn1: "#ffc070", sn2: "#fff2c8",
  gr0: "#0c0806", gr1: "#24180c", gr2: "#4a3214", gr3: "#8a5e24", gr4: "#c8903a",
  rk0: "#120a0c", rk1: "#261818", rk2: "#442a24", rk3: "#704632",
  cb0: "#141216", cb1: "#343236", cb2: "#5e5a58", cb3: "#8c8882", cb4: "#c4c0b4", cb5: "#ece8dc",
  sp: "#060608", ey: "#7aff6a", mw: "#3a0e10", mp0: "#8a3a3c", mp1: "#d88a84", mp2: "#f4c4b4", eg: "#1a3a1e", tx: "#fff4e0",
});
const KC_MATS = f({
  scale: { ramp: ["ink", "cb0", "cb1", "cb2", "cb3"], tex: "scales", texK: 1.1, rim: "sk5" },
  hood: { ramp: ["ink", "cb0", "cb1", "cb1", "cb2", "cb3"], tex: "scales", texK: 1.3, trans: .45, vein: "ink", rim: "sn1" },
  belly: { ramp: ["cb1", "cb2", "cb3", "cb4", "cb5"], tex: "plate", texK: 1.4, rim: "sk5" },
  plate: { ramp: ["ink", "cb1", "cb2", "cb3", "cb4"], tex: "soft", texK: .4, spec: .04, glint: "cb5", rim: "sk5" },
  rib: { ramp: ["ink", "cb0", "cb0", "cb1", "cb2"], tex: "scales", texK: .6, rim: "sk3" },
  scute: { ramp: ["cb0", "cb1", "cb2", "cb3", "cb4"], tex: "plate", texK: 1, rim: "sk5" },
  head: { ramp: ["ink", "cb1", "cb2", "cb3", "cb4"], tex: "scales", texK: 1.1, rim: "sk5" },
  spot: { ramp: ["ink", "sp", "sp", "cb0"], tex: "scales" },
  crown: { ramp: ["ink", "cb0", "cb1", "cb2", "cb3"], tex: "scales", texK: .8, rim: "sk4" },
  eye: { ramp: ["sp", "sp", "eg"], spec: .08 },
  eyeHi: { ramp: ["cb5", "cb5"], emit: 1 },
  maw: { ramp: ["ink", "ink", "sp", "sp"] },
  tongue: { ramp: ["ink", "ink", "sp", "mw"], spec: .3, glint: "sk3" },
  fang: { ramp: ["cb3", "cb4", "cb5"], spec: .2, glint: "cb5" },
});
function cobra4Parts(sway = 0, gape = 0, tongue = 0, flick = 0) {
  // pass 5 (Tim: "needs lots of help", "made of jointed segments"): a real king cobra. Heavy coils on the ground and out of
  // them ONE body, swept along a dense smooth spline in one sculpt group (sweptTail): no joints or kinks, thick at the base
  // and tapering up the S to the neck, pale scutes up its front; the hood a ribbed membrane stretched from the neck, widest
  // at the shoulders, its ribs shaded and its rim lit through by the sun; a narrow flat wedge of a head under heavy brow
  // scales, small dark glossy eyes, the mouth shut until the strike. In-game colours: ash grey, dark blotches, a pale belly.
  const B = kit([75, 286], 2.2), { c, e, face } = B, sx = sway * 5, lean = gape * 6, S = sculptRig([75, 286], 2.2);
  const prof = (k) => k < .55 ? 7.6 - k * .6 : 7.3 - (k - .55) / .45 * 2.7;
  const H = [sx, -80 + lean];
  const body = sweptTail(S, [[-30, 3], [-36, -2], [-24, -8], [0, -9], [24, -6], [30, 0], [16, 6], [-8, 5], [-4, -2], [4, -20], [-4 + sx * .3, -40], [2 + sx * .6, -56], [sx * .9, -70], [H[0], H[1] - 4]], prof, 0, [[0, "scale"]], -7, 5, 60);
  // dark blotches scattered over the coils
  [[-28, -2], [-6, -8], [22, -4], [10, 5], [-14, 4]].forEach(([x, y]) => e([x, y, 2], [3.2, 2, 1.6], "spot"));
  // the belly scutes up the front of the rising body: broad pale plates on its surface
  for (let i = 0; i < body.n; i++) { const k = i / body.n; if (k < .62) continue; const [px, py] = body.pts[i], r = body.rad[i], z = -7 + 12 * k + r * .78;
    S.c([px - r * .55, py], [px + r * .55, py], 1.5, 1.5, "scute", 0, z, z); }
  // the hood: two ribbed halves of membrane stretched from the neck, tilted in a shallow dish toward us, widest at the shoulders
  const side = [[3, -97], [6.5, -95], [11, -90], [16, -83], [20.5, -75], [23.5, -67], [23.5, -59], [20, -52], [14, -46.5], [8, -43.5], [4, -42]];
  for (const d of [-1, 1]) { const half = [[H[0], H[1] - 18], ...side.map(([x, y]) => [H[0] + d * x, y + 80 + H[1]]), [H[0], H[1] + 36]];
    const ribs = side.slice(1, -1).map(([x, y]) => [H[0] + d * 2, H[1] + 6, H[0] + d * (x - 2), y + 80 + H[1] + .5]);
    face(half, 2, "hood", [d * .35, -.12], { veins: ribs, veinW: .5 });
    side.slice(2, -3).forEach(([x, y], i) => c([H[0] + d * 4, H[1] + 2 + i * 1.4, 3], [H[0] + d * (x - 4), y + 80 + H[1], 3], [.55, .3], "rib")); }
  // the throat: pale, crossed by one dark band; scutes up under the head
  e([H[0], H[1] + 8, 5], [8, 13, 3], "belly"); c([H[0] - 7, H[1] + 10, 7.4], [H[0] + 7, H[1] + 10, 7.4], [1.6, 1.6], "spot");
  for (let i = 0; i < 5; i++) c([H[0] - 5 + i * .3, H[1] + 16 - i * 4, 7], [H[0] + 5 - i * .3, H[1] + 16 - i * 4, 7], [.9, .9], "belly");
  // the head: a narrow flat wedge, broad only at the jaw hinge; brow scales hooding small cold eyes; nostrils at the tip
  const hx = H[0], hy = H[1] - 14 + gape * 6, hz = 7 + gape * 6;
  c([hx, H[1] - 4, 5], [hx, hy + 4, hz], [4.6, 4.8], "scale");
  e([hx, hy, hz], [6.4, 4.8, 2.4], "head"); for (const d of [-1, 1]) e([hx + d * 3.8, hy + 1.6, hz - .4], [2.8, 4.4, 2.2], "head", d * .2);
  e([hx, hy + 5.4, hz + .5], [4.2, 4, 2.4], "head"); e([hx, hy + 9, hz + 1], [2.8, 2.4, 2.2], "head");
  // crown scales in the head's own dark grey (no pale specks on the head that read as teeth); heavy brows over the eyes
  for (const d of [-1, 1]) { e([hx + d * 1.8, hy - 2.6, hz + 2], [2, 2.6, .8], "crown", d * .1); e([hx + d * 4, hy - .9, hz + 2.6], [2.4, 1.1, 1], "head", d * -.4); e([hx + d * 1.2, hy + 10, hz + 3.2], [.45, .4, .4], "spot"); }
  e([hx, hy + 2.4, hz + 2.4], [1.8, 2.4, .7], "crown");
  // the forked tongue (Tim): thin, dark, two tines, slithering out between the jaws toward us; `tongue` 0..1 how far, `flick`
  // which way the tines whip
  const tongueOut = (y0, z0) => { if (!(tongue > 0)) return; const L = 5 + tongue * 5, fx = flick * 1.2, mid = [hx + fx * .5, y0 + L, z0 + 2 + L * .4];
    c([hx, y0, z0], mid, [.75, .6], "tongue"); for (const d of [-1, 1]) c(mid, [mid[0] + d * (1.8 + tongue * .7) + fx, mid[1] + 3.4 + d * flick * .8, mid[2] + 1], [.6, .3], "tongue"); };
  if (gape > 0) { // the strike (Tim): the head lunges at us, the jaws only slightly parted - no gaping cavity - the two long fangs and a
    // row of small teeth bared and pointed at the viewer, the forked tongue slithering out between them
    c([hx - 3.6, hy + 4, hz], [hx, hy + 12.4 + gape * 1.2, hz + 2.4], [2, 1.5], "head"); c([hx + 3.6, hy + 4, hz], [hx, hy + 12.4 + gape * 1.2, hz + 2.4], [2, 1.5], "head");
    e([hx, hy + 10.8 + gape * .6, hz + 5.2], [3.6, .7 + gape * .4, .3], "maw");
    for (let i = 0; i < 4; i++) { const tx = hx + (i < 2 ? -1 : 1) * (1.2 + (i % 2) * .9); c([tx, hy + 10, hz + 5.6], [tx, hy + 11.6, hz + 6.2], [.45, .15], "fang"); }
    for (const d of [-1, 1]) c([hx + d * 2.3, hy + 8.4, hz + 5], [hx + d * 1.7, hy + 13.4 + gape * .8, hz + 9.5], [.8, .15], "fang");
    tongueOut(hy + 11.2, hz + 6); }
  else { c([hx - 3.4, hy + 7.4, hz + 2.4], [hx + 3.4, hy + 7.4, hz + 2.4], [.35, .35], "spot"); tongueOut(hy + 9.6, hz + 3.6); }
  // the eyes: small, dark and glossy, set under the brows on the sides of the head, each with one sharp highlight
  for (const d of [-1, 1]) { e([hx + d * 4.3, hy + .8, hz + 2.4], [1.2, 1, .8], "eye", d * -.3); e([hx + d * 4.0, hy + .4, hz + 3.4], [.4, .4, .2], "eyeHi", 0); }
  return [...S.P, ...B.P];
}
function cobraGlideParts(ph) {
  const B = kit([100, 30], 1), pts = Array.from({ length: 9 }, (_, i) => [-92 + i * 23, Math.sin(i * .9 + ph * TAU) * 7]);
  B.chain(pts, 6, 4, "scale", 0, 0); pts.forEach(([x, y], i) => { if (i % 2) B.e([x, y - 2, 5], [3, 2, 1.2], "spot"); });
  B.e([96, Math.sin(8 * .9 + ph * TAU) * 7, 2], [7, 5, 5], "head");
  return B.P;
}
function* cobraStory(seq, calm) {
  const W = 188, H = 328, gy = 250, g = blank(W, H);
  // the far plain and a ruined temple's stones, the near fallen blocks
  paintBand(g, W, H, [[0, 232], [30, 226], [60, 230], [100, 224], [140, 230], [180, 226], [180, 260], [0, 260]], ["sk2", "sk3", "gr2", "gr1"], 224, 260, { grain: .12 });
  const st = { ramp: ["ink", "rk0", "rk1", "rk2", "rk3", "sk3"], cell: 6, stretch: [1, 1.1], key: [.4, -.3, .6], value: 0, gain: .55, lip: "sk4", lipW: 1, lipMin: .3, crack: .16 };
  paintRock(g, W, H, [[6, gy + 6], [8, 176], [16, 170], [22, 182], [28, 174], [32, gy + 6]], { ...st, seed: 4510 });
  paintRock(g, W, H, [[0, 168], [40, 162], [40, 172], [0, 178]], { ...st, seed: 4511 });
  paintRock(g, W, H, [[146, gy + 6], [148, 206], [158, 198], [170, 204], [174, gy + 6]], { ...st, seed: 4512 });
  paintRock(g, W, H, [[-4, gy - 2], [W + 4, gy - 4], [W + 4, H + 4], [-4, H + 4]], { ramp: ["ink", "gr0", "gr1", "gr2"], cell: 5, stretch: [2, .6], key: [0, -.8, .5], value: 0, gain: .45, seed: 4515 });
  yield;
  const n = blank(W, H);
  paintRock(n, W, H, [[-4, 302], [30, 292], [52, 300], [52, H + 4], [-4, H + 4]], { ...st, seed: 4513 });
  paintRock(n, W, H, [[132, H + 4], [136, 296], [160, 288], [184, 294], [184, H + 4]], { ...st, seed: 4514 });
  yield;
  const light = backlight([0, -1], [.2, -.4, .7], { keyK: .5, rimK: 2.6, rough: .2, line: 4 });
  const poses = calm ? { strike: [[0, 1, .8, 0]] } : { sway: [[-1, 0], [1, 0]], flick: [[0, 0, .7, -1], [0, 0, .9, 1]], strike: [[0, 1, .8, -1], [0, 1, 1, 1]] }, fr = {};
  for (const [nm, list] of Object.entries(poses)) { fr[nm] = []; for (const [sw, ga, tg = 0, fl = 0] of list) { fr[nm].push(paintBody(cobra4Parts(sw, ga, tg, fl), { w: 150, h: 290, mats: KC_MATS, light, seed: 4520 })); yield; } }
  const spr = bodyActor((b) => b, fr, [75, 286]);
  const gl = { glide: [] }; for (let k = 0; k < (calm ? 1 : 3); k++) { gl.glide.push(paintBody(cobraGlideParts(k / 3), { w: 210, h: 44, mats: KC_MATS, light, seed: 4521 })); yield; }
  const glide = bodyActor((b) => b, gl, [100, 30]), T1 = 3.6;
  const cobraKeys = calm ? [{ t: 0, x: 92, y: gy + 40, pose: "strike" }] : [{ t: 0, x: 92, y: gy + 230, pose: "sway" }, { t: T1 + .2, y: gy + 230 }, { t: T1 + 1.5, y: gy + 42 }, { t: T1 + 2.3, pose: "flick" }, { t: T1 + 2.8, pose: "sway" }, { t: T1 + 3.0, pose: "flick" }, { t: T1 + 3.4, pose: "sway" }, { t: T1 + 3.6, y: gy + 40 }, { t: T1 + 3.7, pose: "strike", y: gy + 52 }, { t: T1 + 3.85, y: gy + 46 }];
  const sc = { id: "kcGrass", w: 188, h: 328, period: 8, still: .3, seed: 4530, palette: KC_PAL, layers: [
    { id: "sky", kind: "sky", stops: [[0, "sk0"], [70, "sk1"], [130, "sk2"], [180, "sk3"], [210, "sk4"], [230, "sk5"]] },
    { id: "sun", kind: "disc", x: 96, y: 196, r: 46, ramp: ["sk4", "sn0", "sn1", "sn2"], light: [0, -1], texture: .05 },
    { kind: "glow", x: 96, y: 196, r: 130, squash: 1, tint: "sn1", amounts: [.12, .24, .36], into: ["sk1", "sk2", "sk3", "sk4", "sk5", "sn0"], only: ["sky"], falloff: 1.6 },
    smokeOf(calm, "dusk", [0, 60, 188, 140], { scale: [70, 12], ramp: ["sk1", "sk2", "sk3", "sk4"], threshold: .56, profile: [0, .4, 1], light: [0, 1], lit: .6, speed: [-2, 0], seed: 4531 }),
    gridSprite("temple", g, 188, 328),
    smokeOf(calm, "haze", [0, 222, 188, 40], { scale: [44, 9], ramp: ["sk3", "sk4", "sk5"], threshold: .56, profile: [0, .5, 1], light: [0, -1], lit: .6, speed: [2, 0], seed: 4532 }),
    { id: "glide", kind: "image", sprite: glide, area: [0, 230, 188, 50], fps: calm ? 1 : 6, keys: calm ? [{ t: 0, x: 80, y: gy + 16, alpha: 0 }] : [{ t: 0, x: -120, y: gy + 24 }, { t: 3.4, x: 140, alpha: 1 }, { t: 3.45, alpha: 0 }] },
    { id: "grassA", kind: "grass", line: [[-4, gy + 6], [192, gy + 4]], depth: 20, count: 300, h: [8, 22], ramp: ["gr0", "gr1", "gr2", "gr3"], near: ["ink", "gr0", "gr1"], bias: 1.2, wind: { k: 2, wave: 60, amp: calm ? 0 : 2 }, seed: 4533 },
    { id: "cobra", kind: "image", sprite: spr, area: [0, 0, 188, 300], fps: calm ? 1 : .8, keys: cobraKeys },
    { id: "grassB", kind: "grass", line: [[-4, gy + 34], [192, gy + 32]], depth: 40, count: 420, h: [14, 40], ramp: ["ink", "gr0", "gr1", "gr2"], near: ["ink", "gr0", "gr1"], bias: 1, wind: { k: 2, wave: 70, amp: calm ? 0 : 3 }, seed: 4534 },
    gridSprite("stones", n, 188, 328),
    { kind: "particles", area: [0, 120, 188, 160], count: calm ? 0 : 26, drift: [12, -14], wobble: 3, ramp: ["sk4", "sk5", "sn2"], cycles: 1, spread: 2, seed: 4535 },
  ] };
  const title = seq.title, cam = (sh) => (calm ? "still" : { from: [4, 4], to: [4, 4], ...sh });
  return seqOf("kingCobra", title, { grass: sc }, [
    { scene: "grass", duration: T1 * 1000, transition: { kind: "fade", duration: 900 }, camera: cam({}), key: 2200 },
    { scene: "grass", duration: 5600, sceneAt: T1 * 1000, camera: cam({ shake: 1.5, shakeAt: [3650, 4100] }), key: calm ? 2000 : 3000, captions: [nameCaption(title, [2600, 5600], 300)] },
  ]);
}

// ------------------------------------------------------------------ the Mimic Eye (pass 4, Tim 2026-12-31: redone)
// As the game draws it (mimic-eye render): a great chameleon, vivid green with darker bands down its flanks and a pale lateral stripe,
// a high crested casque, a curled tail, zygodactyl feet gripping, a great turret eye. An old king of the canopy: in a night jungle's
// mist it lies along a mossy bough in the colours of the bark and leaves, all but unseen. One turret eye swivels, and close it turns
// to look at us; then the colour floods back into it, green and banded, and it rises on the bough.
const ME_PAL = f({
  ink: "#040806", sk0: "#060c0a", sk1: "#0e1a14", sk2: "#1e2e22", sk3: "#3e4a30", sk4: "#8a8a4a", sk5: "#d8d08a",
  lf0: "#030805", lf1: "#0a160e", lf2: "#162818", lf3: "#284224",
  br0: "#0e0a07", br1: "#22180f", br2: "#3a2c1a", br3: "#5a4628", mo: "#4a5a2a",
  mg0: "#06180c", mg1: "#0e3a1a", mg2: "#1c6a2a", mg3: "#34a03a", mg4: "#6ad25a", mg5: "#b8f08a", ml: "#e0f8c8", pu: "#140804", ey: "#d8e070", tx: "#f0f8e8",
});
const ME_VIVID = f({
  hide: { ramp: ["ink", "mg0", "mg1", "mg2", "mg3", "mg4"], tex: "stripescale", texK: 1.5, rim: "mg5" },
  band: { ramp: ["ink", "mg0", "mg0", "mg1", "mg2", "mg3"], tex: "scales" },
  line: { ramp: ["mg3", "mg4", "mg5", "ml"] },
  foot: { ramp: ["ink", "mg0", "mg1", "mg2", "mg3"], tex: "scales", rim: "mg4" },
  eye: { ramp: ["mg0", "mg1", "mg2", "mg3", "mg4"], tex: "scales", texK: 1.3, rim: "mg5" },
  iris: { ramp: ["mg3", "ey", "ey"], emit: .3 },
  pupil: { ramp: ["ink", "pu", "ink"], spec: .25, glint: "ml" },
});
const ME_HID = f({ ...ME_VIVID,
  hide: { ramp: ["ink", "br0", "br1", "lf2", "br2", "lf3"], tex: "stripescale", texK: 1.5, rim: "sk3" },
  band: { ramp: ["ink", "br0", "lf1", "br1", "lf2"], tex: "scales" },
  line: { ramp: ["br1", "br2", "mo", "sk3"] },
  foot: { ramp: ["ink", "br0", "br1", "br2"], tex: "scales", rim: "sk3" },
  eye: { ramp: ["br0", "br1", "lf2", "br2", "lf3"], tex: "scales", texK: 1.3, rim: "sk3" },
});
function mimic4Parts(look = 0, rise = 0) {
  // pass 5 (Tim: "needs lots of help"): a real chameleon, slow, alien and regal. A body flattened side to side and leaf-shaped,
  // swept as one smooth form (sweptTail), a serrated crest along the spine, its bands in the hide's colour, a pale side stripe;
  // the prehensile tail curled in a tight spiral; a raised helmet casque; the cone turret eye with a slit pupil that swivels;
  // thin angled limbs whose pincer feet grip the bough with the toes split in two bundles.
  const B = kit([92, 120], 2), { c, e } = B, S = sculptRig([92, 120], 2), ry = -rise * 3;
  const foot = (sh, el, wr, z, m) => { c([sh[0], sh[1], z], [el[0], el[1], z + 1], [2.2, 1.6], m); c([el[0], el[1], z + 1], [wr[0], wr[1], z], [1.6, 1.2], m);
    for (const [dx, dz] of [[4.2, 1], [-4.2, -1]]) { c([wr[0], wr[1], z], [wr[0] + dx * .7, wr[1] + 2.4, z + dz], [1.2, 1], m); c([wr[0] + dx * .7, wr[1] + 2.4, z + dz], [wr[0] + dx, wr[1] + 4.6, z + dz * 1.4], [1, .5], m); } };
  // the far legs, behind
  foot([-12, -12 + ry], [-17, -6], [-13, -1], -6, "foot"); foot([15, -14 + ry], [19, -7], [17, -1], -6, "foot");
  // the tail, rolled in a tight spiral below the bough
  sweptTail(S, [[-18, -15 + ry], [-28, -13 + ry * .5], [-35, -7], [-37, 1], [-33, 7], [-27, 7.5], [-24.5, 3.5], [-26.5, 0], [-30, .8], [-30.5, 4], [-28.4, 5]], 4.6, .9, [[0, "hide"]], -2, 1, 40);
  // the body: one smooth swept trunk deepest at mid-back, a keel of belly under it and a high ridge over it (leaf-shaped)
  const prof = (k) => 4.6 + Math.sin(Math.PI * Math.min(1, k * 1.05)) * 6.4;
  const T = sweptTail(S, [[-20, -15 + ry], [-10, -19 + ry], [2, -21 + ry], [14, -20 + ry], [22, -20 + ry * 1.2]], prof, 0, [[0, "hide"]], 0, 1, 24);
  S.e([0, -28.5 + ry, 1], [17, 4.2, 3.2], "hide", .02); S.e([1, -12 + ry, 1], [15, 3.2, 3.4], "hide", 0);
  // the pale lateral stripe, flush along the flank
  for (let i = 2; i < T.n - 2; i++) { const [px, py] = T.pts[i]; S.c([px, py + 1.5], [T.pts[i + 1][0], T.pts[i + 1][1] + 1.5], .75, .75, "line", 0, T.rad[i] * .92 + .5, T.rad[i + 1] * .92 + .5); }
  // the dark bands down the flanks, laid ON the curved surface (each a short arc of segments), so they colour it without bulging
  for (const k of [.2, .38, .56, .74]) { const i = Math.round(k * T.n), [px, py] = T.pts[i], r = T.rad[i], arc = [-1.1, -.55, 0, .55, 1.1].map((t) => [px + t * .8, py - Math.sin(t) * r, Math.cos(t) * r + .1]);
    for (let j = 0; j < 4; j++) S.c([arc[j][0], arc[j][1]], [arc[j + 1][0], arc[j + 1][1]], 2, 2, "band", 0, arc[j][2] - .9, arc[j + 1][2] - .9); }
  // the serrated crest along the spine: small regular teeth leaning back
  for (let i = 0; i < 17; i++) { const x = -19 + i * 2.5, y = -32 - Math.sin((i / 16) * Math.PI) * 1.6 + ry + (i < 2 ? 3 : 0), h = 1.6 + Math.sin((i / 16) * Math.PI) * 1.2; c([x, y + .8, 1], [x - .9, y - h, 1], [.85, .15], "hide"); }
  // the head: a raised helmet casque swept up and back, the skull, a blunt snout, the mouth line
  const hy = -20 + ry * 1.3;
  c([25, hy - 4, 1], [20, hy - 17, 0], [5.6, 1.4], "hide"); c([26, hy - 6, 3.6], [21.5, hy - 16, 2.4], [1.4, .5], "line");
  e([29, hy, 2], [9.5, 7.2, 5.8], "hide", -.1); e([38, hy + 3.6, 3], [5.6, 3.8, 4.2], "hide", .15); c([30, hy + 5.4, 6], [42, hy + 4.4, 5.6], [.5, .4], "band");
  // the turret eye: a cone of fine scales, its slit pupil swivelling
  const a = .4 + look * 2.2; e([32, hy - 1.4, 8], [5.6, 5.4, 4], "eye"); e([32, hy - 1.4, 11], [3.8, 3.6, 2.2], "eye");
  const ex = 32 + Math.cos(a) * 1.8, ey = hy - 1.4 + Math.sin(a) * 1.6; e([ex, ey, 13.4], [1.7, 1.7, .8], "iris"); e([ex, ey, 14.2], [.5, 1.5, .4], "pupil");
  // the near legs, elbows and knees angled out, the pincer feet closed round the bough
  foot([-12, -12 + ry], [-18, -5], [-14, -1], 9, "foot"); foot([15, -14 + ry], [20, -6], [18, -1], 9, "foot");
  return [...S.P, ...B.P];
}
// The turret eye, close: a cone of fine scales round a slit of iris, turning.
function mimicEyeParts(look) {
  const B = kit([90, 110], 1), { e, c } = B;
  e([0, 10, -20], [110, 90, 30], "hide");
  for (let k = 0; k < 28; k++) { const a = k / 28 * TAU, r = 70 + (k % 3) * 9; e([Math.cos(a) * r, Math.sin(a) * r * .9 + 6, 4 - (k % 3) * 3], [5 + (k % 2) * 2, 5, 4], "band"); }
  e([0, 0, 10], [62, 60, 46], "eye");
  for (let k = 0; k < 4; k++) e([0, 0, 40 + k * 4], [46 - k * 10, 44 - k * 10, 14], "eye");
  const dx = -26 + look * 26, dy = 8 - look * 8;
  e([dx * .6, dy * .6, 70], [15, 15, 6], "iris"); e([dx * .66, dy * .66, 75], [5, 9, 3], "pupil");
  return B.P;
}
function* mimicStory(seq, calm) {
  const W = 180, H = 320, g = blank(W, H);
  // the deep canopy: trunks in the mist, hanging vines; the great bough the Mimic lies along
  const tr = { ramp: ["ink", "lf0", "lf1", "br1", "lf2"], cell: 7, stretch: [.5, 2], key: [.3, -.4, .6], value: 0, gain: .45, lip: "sk3", lipW: 1, lipMin: .4, moss: "mo", mossK: .6 };
  for (const [x, w2, s0] of [[16, 10, 1], [70, 7, 2], [150, 12, 3]]) paintRock(g, W, H, [[x - w2, -4], [x + w2, -4], [x + w2 + 4, H + 4], [x - w2 - 4, H + 4]], { ...tr, seed: 4600 + s0 });
  for (let i = 0; i < 14; i++) { const x = 6 + (i * 53) % 170, len = 60 + (i * 37) % 140; for (let y = 0; y < len; y++) { const xx = Math.round(x + Math.sin(y / 18 + i) * 3); if (xx >= 0 && xx < W) g[y * W + xx] = y > len - 6 ? "lf3" : "lf1"; } }
  yield;
  const lt = backlight([0, -1], [-.3, -.6, .6], { keyK: .55, amb: .05, rimK: 2, rough: .15, line: 4 });
  const BM = f({ bark: { ramp: ["ink", "br0", "br1", "br2", "br3"], tex: "bark", texK: 1.2, rim: "sk4" }, moss: { ramp: ["ink", "lf1", "lf2", "lf3", "mo"], tex: "fur", rim: "sk4" } });
  const bough = rig([0, 0]); bough.chain([[-10, 236], [40, 214], [90, 200], [140, 196], [190, 186]], 14, 9, "bark", 0, 0);
  for (let k = 0; k < 9; k++) bough.e([k * 22, 200 - k * 2 - (k < 3 ? (3 - k) * 10 : 0), 10], [10, 4, 4], "moss");
  stampBody(g, W, H, paintBody(bough.P, { w: 180, h: 260, mats: BM, light: lt, seed: 4604 }), 0, 0); yield;
  const n = blank(W, H);
  const leaf = (cx, cy, r, a, seed) => { const B = rig([cx, cy]); for (let k = 0; k < 6; k++) { const q = a + (k - 2.5) * .45; B.mem([[0, 0], [Math.cos(q - .14) * r * .6, Math.sin(q - .14) * r * .6], [Math.cos(q) * r, Math.sin(q) * r], [Math.cos(q + .14) * r * .6, Math.sin(q + .14) * r * .6]], k, "moss", { tilt: [Math.cos(q) * .4, Math.sin(q) * .4] }); } return B.P; };
  stampBody(n, W, H, paintBody([...leaf(10, 100, 60, -1.2, 1), ...leaf(170, 90, 56, -2, 2)], { w: 180, h: 120, mats: BM, light: { ...lt, rimK: 1.2 }, seed: 4605 }), 0, 200);
  stampBody(n, W, H, paintBody([...leaf(-4, 30, 50, .7, 3), ...leaf(184, 60, 44, 2.4, 4)], { w: 180, h: 120, mats: BM, light: { ...lt, rimK: 1.2 }, seed: 4606 }), 0, 0);
  yield;
  const light = backlight([.1, -1], [-.4, -.5, .7], { keyK: .65, amb: .06, fill: .1, rimK: 2.2, rough: .12, line: 4 });
  const hid = { hid: [paintBody(mimic4Parts(0, 0), { w: 184, h: 140, mats: ME_HID, light, seed: 4610 })], look: [paintBody(mimic4Parts(1, 0), { w: 184, h: 140, mats: ME_HID, light, seed: 4610 })] }; yield;
  const viv = { vivid: [paintBody(mimic4Parts(1, 1), { w: 184, h: 140, mats: ME_VIVID, light, seed: 4610 })] }; yield;
  const eyes = {}; for (const lk of calm ? [1] : [0, 1]) { eyes[`e${lk}`] = [paintBody(mimicEyeParts(lk), { w: 180, h: 220, mats: ME_VIVID, light: { ...light, rimK: 1.6, rough: .03 }, seed: 4611 })]; yield; }
  const hidSpr = bodyActor((b) => b, calm ? { look: hid.look } : hid, [92, 120]), vivSpr = bodyActor((b) => b, viv, [92, 120]), eyeSpr = bodyActor((b) => b, eyes, [90, 110]);
  const CX = 88, CY = 204, T1 = 3.8, T2 = 2.0;
  const plane = (id, area, shapes) => ({ id, kind: "vector", area, view: { x: 0, y: 0, scale: 1, squash: 1, up: 0 }, shapes });
  const canopy = { id: "meCanopy", w: W, h: H, period: 8, still: .3, seed: 4620, palette: ME_PAL, layers: [
    { id: "sky", kind: "sky", stops: [[0, "sk0"], [100, "sk1"], [190, "sk2"], [260, "sk3"], [320, "sk2"]] },
    { kind: "glow", x: 120, y: 90, r: 120, squash: .6, tint: "sk4", amounts: [.1, .2], into: ["sk0", "sk1", "sk2", "sk3", "sk4", "lf1", "lf2"], only: ["sky"], falloff: 1.4 },
    smokeOf(calm, "mistFar", [0, 60, W, 160], { scale: [50, 20], ramp: ["sk1", "sk2", "sk3"], threshold: .5, profile: [0, .4, 1], light: [.3, -1], lit: .6, speed: [2, 0], seed: 4621 }),
    gridSprite("wood", g, W, H),
    { id: "hid", kind: "image", sprite: hidSpr, area: [0, 60, W, 200], fps: 1, keys: calm ? [{ t: 0, x: CX, y: CY, pose: "look", alpha: 0 }] : [{ t: 0, x: CX, y: CY, pose: "hid", alpha: 1 }, { t: 2.6, pose: "look" }, { t: T1 + T2 + .5, alpha: 1 }, { t: T1 + T2 + 1.6, alpha: 0 }] },
    { id: "vivid", kind: "image", sprite: vivSpr, area: [0, 60, W, 200], fps: 1, keys: calm ? [{ t: 0, x: CX, y: CY, alpha: 1 }] : [{ t: 0, x: CX, y: CY, alpha: 0 }, { t: T1 + T2 + .5, alpha: 0 }, { t: T1 + T2 + 1.6, alpha: 1 }] },
    smokeOf(calm, "mistNear", [0, 200, W, 70], { scale: [40, 12], ramp: ["sk2", "sk3", "sk4"], threshold: .58, profile: [0, .5, 1], light: [0, -1], lit: .6, speed: [3, 0], seed: 4622 }),
    gridSprite("leaves", n, W, H),
    { kind: "particles", area: [0, 40, W, 240], count: calm ? 0 : 24, drift: [6, 20], wobble: 4, ramp: ["sk3", "mg4", "sk5"], cycles: 1, spread: 2, seed: 4623 },
  ] };
  const close = { id: "meEye", w: W, h: H, period: 8, still: .3, seed: 4630, palette: ME_PAL, layers: [
    { id: "sky", kind: "sky", stops: [[0, "sk0"], [160, "sk1"], [320, "sk2"]] },
    { id: "eye", kind: "image", sprite: eyeSpr, area: [0, 0, W, H], fps: 1, keys: calm ? [{ t: 0, x: 90, y: 160, pose: "e1" }] : [{ t: 0, x: 90, y: 164, pose: "e0" }, { t: .9, pose: "e1" }, { t: 2, y: 160 }] },
    smokeOf(calm, "mist", [0, 220, W, 100], { scale: [40, 14], ramp: ["sk1", "sk2", "sk3"], threshold: .58, profile: [0, .5, 1], light: [0, -1], lit: .5, speed: [3, 0], seed: 4631 }),
  ] };
  const title = seq.title;
  return seqOf("mimicEye", title, { canopy, close }, [
    { scene: "canopy", duration: T1 * 1000, transition: { kind: "fade", duration: 900 }, key: 3000 },
    { scene: "close", duration: T2 * 1000, key: 1400 },
    { scene: "canopy", duration: 4000, sceneAt: (T1 + T2) * 1000, key: calm ? 1000 : 2400, captions: [nameCaption(title, [1600, 4000], 300)] },
  ]);
}

// ------------------------------------------------------------------ the Unfolder (pass 4, Tim 2026-12-31: redone)
// As the game draws it (unfolder-render.ts): a floating cube of pale stone, gold along every edge, each face cut with a square in a
// diamond. A salt flat at night under a sky of stars; the cube hangs over a low dais, its seams breathing gold. Its lid lifts away
// and hangs above it; its four sides fall open, hinged on their lower edges, until it lies unfolded in a cross; the light at its
// heart stands up out of it in a column, and the engravings on its open faces burn gold.
const UF_PAL = f({
  ink: "#040408", sk0: "#04050c", sk1: "#0a0e1e", sk2: "#151c38", sk3: "#283458", sk4: "#4a5a84", st: "#d8e0ff",
  gr0: "#09090e", gr1: "#16151c", gr2: "#2a2830", gr3: "#4a4652",
  ps0: "#24201c", ps1: "#46403a", ps2: "#766e60", ps3: "#aaa08c", ps4: "#ddd4bc", ps5: "#fffaf0",
  gd0: "#5a3a10", gd1: "#a8781e", gd2: "#f0c040", gd3: "#fff0a0", tx: "#fff8e8",
});
const UF_MATS = f({
  stone: { ramp: ["ink", "ps0", "ps1", "ps2", "ps3", "ps4"], tex: "stone", texK: .8, vein: "ps0", rim: "sk4" },
  inner: { ramp: ["ps1", "ps2", "ps3", "gd1", "ps4"], tex: "stone", texK: .6, vein: "gd2", emit: .25 },
  gold: { ramp: ["gd0", "gd1", "gd2", "gd3"], emit: .45, spec: .1, glint: "ps5" },
  core: { ramp: ["gd2", "gd3", "ps5"], emit: .95 },
});
const UF = f({ S: 34, yaw: .62, pitch: .42, stages: [[0, 0], [.35, 0], [1, 0], [1, .3], [1, .62], [1, 1]] }); // [lid, sides] at each painted stage
// Rotate p about the axis through a with direction d (unit) by t radians.
function rotAbout(p, a, d, t) {
  const v = [p[0] - a[0], p[1] - a[1], p[2] - a[2]], c = Math.cos(t), s = Math.sin(t), k = d[0] * v[0] + d[1] * v[1] + d[2] * v[2];
  const x = [d[1] * v[2] - d[2] * v[1], d[2] * v[0] - d[0] * v[2], d[0] * v[1] - d[1] * v[0]];
  return [0, 1, 2].map((i) => a[i] + v[i] * c + x[i] * s + d[i] * k * (1 - c));
}
function unfParts(lid, sides, O = [100, 120]) {
  const { S, yaw, pitch } = UF, cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  const view = ([X, Y, Z]) => { const x1 = X * cy + Z * sy, z1 = -X * sy + Z * cy; return [x1, Y * cp - z1 * sp, z1 * cp + Y * sp]; };
  const scr = (p) => { const [x, y, z] = view(p); return [O[0] + x * S, O[1] - y * S, z * S]; };
  const P = [], fall = sides * Math.PI / 2, lift = lid * 2.2;
  const faces = [ // corners (counter-clockwise from outside), outward normal, hinge [point, axis] and angle
    { c: [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], n: [0, 0, 1], h: [[0, -1, 1], [1, 0, 0]], t: fall },
    { c: [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]], n: [1, 0, 0], h: [[1, -1, 0], [0, 0, -1]], t: fall },
    { c: [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]], n: [0, 0, -1], h: [[0, -1, -1], [-1, 0, 0]], t: fall },
    { c: [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]], n: [-1, 0, 0], h: [[-1, -1, 0], [0, 0, 1]], t: fall },
    { c: [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]], n: [0, 1, 0], lid: true },
    { c: [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]], n: [0, -1, 0] },
  ];
  // the heart of it, once it opens
  if (lid > .2) { const [x, y, z] = scr([0, -.2 + lid * .3, 0]); P.push({ k: "ell", c: [x, y, z], r: [S * .46, S * .46, S * .46], m: "core" }); }
  for (const F of faces) {
    let C = F.c.map((p) => p.slice()), n = F.n.slice();
    if (F.lid) { C = C.map(([x, y, z]) => rotAbout([x, y + lift, z], [0, 1 + lift, 0], [0, 1, 0], lid * .5)); }
    else if (F.h && F.t) { C = C.map((p) => rotAbout(p, F.h[0], F.h[1], F.t)); n = rotAbout(n, [0, 0, 0], F.h[1], F.t); }
    const vn = view(n), out = vn[2] >= 0, pts = C.map(scr), z = pts.reduce((q, p) => q + p[2], 0) / 4 + (out ? 0 : -1);
    if (!out && !(F.h && sides > .05) && !(F.n[1] < 0 && lid > .2)) continue; // a closed face seen from behind is hidden; an opening side shows its inside
    const L = (u, v) => { const a = C[0], b = C[1], c = C[2], d = C[3], f = (i) => (a[i] * (1 - u) * (1 - v) + b[i] * u * (1 - v) + c[i] * u * v + d[i] * (1 - u) * v); return scr([f(0), f(1), f(2)]); };
    const seg = (u0, v0, u1, v1) => { const a = L(u0, v0), b = L(u1, v1); return [a[0], a[1], b[0], b[1]]; };
    const veins = [];
    for (const r of [.12, .88]) veins.push(seg(.12, r, .88, r), seg(r, .12, r, .88));
    veins.push(seg(.5, .2, .8, .5), seg(.8, .5, .5, .8), seg(.5, .8, .2, .5), seg(.2, .5, .5, .2));
    for (const r of [.38, .62]) veins.push(seg(.38, r, .62, r), seg(r, .38, r, .62));
    const sx = (vn[0] || 0) * (out ? 1 : -1), syy = -(vn[1] || 0) * (out ? 1 : -1);
    P.push({ k: "mem", pts: pts.map(([x, y]) => [x, y]), z, m: out ? "stone" : "inner", tilt: [sx * 1.3, syy * 1.3], veins, veinW: .7 });
    for (let i = 0; i < 4; i++) { const a = pts[i], b = pts[(i + 1) % 4]; P.push({ k: "cap", a: [a[0], a[1], z + 1.2], b: [b[0], b[1], z + 1.2], r: [1.1, 1.1], m: "gold" }); }
  }
  return P;
}
function* unfStory(seq, calm) {
  // pass 5: painted taller and a little wider than the frame, so the camera can move: it starts low and to the right on the
  // stone it hovers over, then tilts up and drifts in with the lid as the cube unfolds
  const W = 196, H = 380, gy = 250, g = blank(W, H);
  paintBand(g, W, H, [[0, 236], [20, 230], [34, 220], [46, 222], [52, 232], [100, 234], [126, 222], [140, 214], [156, 216], [166, 228], [180, 230], [W + 4, 232], [W + 4, gy], [0, gy]], ["sk2", "sk3", "gr2", "gr1"], 214, gy, { grain: .12 });
  paintRock(g, W, H, [[-4, gy - 2], [W + 4, gy - 2], [W + 4, H + 4], [-4, H + 4]], { ramp: ["ink", "gr0", "gr1", "gr2", "gr3"], cell: 7, stretch: [2.4, .5], key: [0, -.9, .4], value: 0, gain: .5, seed: 4710, light: [{ x: 90, y: 272, r: 80, sx: 1.6, sy: .5, k: .35 }] });
  paintRock(g, W, H, [[46, 286], [56, 270], [124, 270], [134, 286], [124, 296], [56, 296]], { ramp: ["ink", "ps0", "ps1", "ps2", "ps3"], cell: 6, stretch: [1.4, .7], key: [0, -.8, .5], value: 0, gain: .55, seed: 4711, lip: "gd1", lipW: 1, lipMin: .3 });
  // dark foreground stones framing the low start of the tilt
  paintRock(g, W, H, [[-4, 340], [20, 326], [44, 334], [60, 352], [66, H + 4], [-4, H + 4]], { ramp: ["ink", "ink", "gr0", "gr1", "gr2"], cell: 6, stretch: [1.4, .8], key: [0, -.9, .4], value: -.05, gain: .5, seed: 4712, lip: "gd1", lipW: 1, lipMin: .4 });
  paintRock(g, W, H, [[W + 4, 330], [176, 322], [152, 334], [138, 356], [132, H + 4], [W + 4, H + 4]], { ramp: ["ink", "ink", "gr0", "gr1", "gr2"], cell: 6, stretch: [1.4, .8], key: [0, -.9, .4], value: -.05, gain: .5, seed: 4713, lip: "gd1", lipW: 1, lipMin: .4 });
  yield;
  const light = { key: [.15, -.6, .75], keyK: .75, amb: .22, fill: .12, wrap: .35, gamma: 1.1, rim: [0, -1], rimK: 1, outline: "ink", line: 3 };
  const stages = calm ? [UF.stages[UF.stages.length - 1]] : UF.stages, fr = {};
  for (let i = 0; i < stages.length; i++) { fr[`u${i}`] = [paintBody(unfParts(...stages[i], [110, 120]), { w: 220, h: 220, mats: UF_MATS, light, seed: 4720 })]; yield; }
  const spr = bodyActor((b) => b, fr, [110, 120]), T = [0, 3.2, 4.0, 4.6, 5.1, 5.6];
  const keys = calm ? [{ t: 0, x: 90, y: 200, pose: `u0` }] : [{ t: 0, x: 90, y: 196, pose: "u0" }, { t: 1.5, y: 200 }, { t: 3, y: 196 }, ...T.slice(1).map((t, i) => ({ t, pose: `u${i + 1}` })), { t: 6.2, y: 208 }];
  const sc = { id: "ufFlat", w: W, h: H, period: 8, still: .3, seed: 4730, palette: UF_PAL, layers: [
    { id: "sky", kind: "sky", stops: [[0, "sk0"], [90, "sk1"], [170, "sk2"], [220, "sk3"], [240, "sk4"]] },
    { id: "stars", kind: "stars", area: [0, 0, W, 220], count: 120, ramp: ["sk2", "sk4", "st"], twinkle: calm ? 0 : .5, seed: 4731 },
    smokeOf(calm, "clouds", [0, 90, W, 90], { scale: [70, 12], ramp: ["sk1", "sk2", "sk3"], threshold: .58, profile: [0, .4, 1], light: [0, -1], lit: .5, speed: [-2, 0], seed: 4732 }),
    gridSprite("flat", g, W, H),
    { kind: "glow", x: 90, y: 180, r: 70, squash: .4, tint: "gd2", amounts: [.15, .3, .45], into: ["sk1", "sk2", "sk3", "sk4", "gd1", "gd2", "gd3"], only: ["sky", "clouds"], falloff: 1, ...(calm ? {} : { rise: [4.2, 6.2] }) },
    { kind: "glow", x: 90, y: 282, r: 70, squash: 2.2, tint: "gd2", amounts: [.15, .3], into: ["gr0", "gr1", "gr2", "gr3", "ps1", "ps2", "ps3", "gd1", "gd2"], only: ["flat"], falloff: 1.2, ...(calm ? {} : { rise: [3.6, 5.6] }) },
    smokeOf(calm, "mist", [0, 236, W, 50], { scale: [44, 9], ramp: ["sk2", "sk3", "gr3"], threshold: .56, profile: [0, .5, 1], light: [0, -1], lit: .6, speed: [3, 0], seed: 4733 }),
    { id: "cube", kind: "image", sprite: spr, area: [0, 40, W, 240], fps: 1, keys },
    { kind: "particles", area: [50, 100, 80, 160], count: calm ? 0 : 36, drift: [0, -70], wobble: 3, ramp: ["gd1", "gd2", "gd3"], cycles: 1, spread: 2, seed: 4734 },
  ] };
  const title = seq.title;
  return seqOf("unfolder", title, { flat: sc }, [{ scene: "flat", duration: 9400, transition: { kind: "fade", duration: 900 }, key: calm ? 2000 : 7000, camera: calm ? { from: [8, 30], to: [8, 30] } : { from: [16, 60], to: [8, 10], at: [1200, 6800], ease: "inout" }, captions: [nameCaption(title, [6400, 9400], 300)] }]);
}

// ------------------------------------------------------------------ the Wandering Belfry
// As the game draws it (belfry.ts): a square slate nave with two tiers of lit windows and a door-mouth, an open belfry
// cage hung with one bronze bell, a steep slate spire, four legs of stacked masonry. It walks out of the ruin in the fog.
const BELF_COLS = f({ bf4: "#4a4258", wn2: "#fff0c0", bz3: "#ffe0a0" });
const BELF_MATS = f({
  slate: { ramp: ["ink", "bf0", "bf1", "bf2", "bf3", "bf4"], tex: "plate", texK: .6, rim: "sk4" },
  stone: { ramp: ["ink", "bf1", "bf2", "bf3", "bf4"], tex: "stone", rim: "sk4" },
  roof: { ramp: ["ink", "bf0", "bf1", "bf2", "bf3"], tex: "plate", rim: "sk4" },
  win: { ramp: ["wn", "wn", "wn2"], emit: .9 },
  dark: { ramp: ["ink", "ink", "bf0"] },
  bronze: { ramp: ["bz0", "bz0", "bz1", "bz2", "bz3"], tex: "metal", spec: .12, glint: "wn2", rim: "bz3" },
});
function belfryParts(step = 0, swing = 0) {
  const B = kit([60, 226], 1.5), { c, e, box, face } = B;
  const leg = (x, sw, z) => { let px = x, py = -30; for (let k = 0; k < 3; k++) { const a = sw * (k + 1) * .5, nx = px - Math.sin(a) * 10, ny = py + Math.cos(a) * 10; box([(px + nx) / 2, (py + ny) / 2, z], [5 - k * .4, 5, 4], "stone", a, 1.4); px = nx; py = ny; } box([px, py, z + 1], [6.5, 1.6, 4.5], "stone", 0, 1); };
  leg(-14, step * .18, -8); leg(10, -step * .18, -8);
  // the nave
  box([0, -57, 0], [20, 27, 12], "slate", 0, 2.2);
  // four windows, two of them broken (Tim): a dark hole with only a jagged shard of light left in its frame
  [[-8, -71, 0], [8, -71, 1], [-8, -53, 1], [8, -53, 0]].forEach(([x, y, broken]) => { box([x, y, 13], [4.2, 5.4, 1], "dark", 0, .6);
    if (broken) { box([x - 1.6, y + 2.6, 13.6], [1.2, 1.8, .8], "win", .5, .3); box([x + 1.8, y - 2.4, 13.6], [.9, 1.4, .8], "win", -.4, .3); }
    else { box([x, y + .4, 13.6], [3, 4.4, .8], "win", 0, .4); e([x, y - 4.6, 13.6], [3, 1.6, .8], "win"); } });
  box([0, -36, 13], [6, 6, 1], "dark", 0, .5); e([0, -42, 13], [6, 3, 1], "dark");
  // the belfry cage and its bell
  box([0, -98, -2], [17, 14, 10], "slate", 0, 2); box([0, -98, 9], [12, 11, 1], "dark", 0, .6);
  for (const x of [-12, 12]) box([x, -98, 10], [2.4, 13, 2], "slate", 0, .8);
  void swing; // the bell hangs unseen in the dark of its cage (Tim: it need not show); the bats roost there

  // the spire: a steep slate pyramid, its lit face and its shadow face
  face([[-19, -112], [0, -150], [0, -112]], 6, "roof", [-.9, -.35]); face([[0, -112], [0, -150], [19, -112]], 6, "roof", [.9, -.35]);
  c([0, -150, 6], [0, -160, 6], [.6, .3], "bronze");
  leg(-10, -step * .18, 14); leg(14, step * .18, 14);
  return B.P;
}
// A flock of bats bursting out of the bell-tower roost as it starts to walk (Tim), wheeling up and away over the ruin:
// [delay, dx, dy] per bat. Each a small dark wing-shape flapping (its height keyed) along its flight. Calm: a few hang
// still against the sky.
const BELFRY_BATS = f([[0, -60, -100], [.15, 50, -110], [.3, -30, -120], [.4, 70, -80], [.55, -80, -60], [.7, 20, -130], [.85, -50, -140], [1, 90, -120]]);
function belfryBats(calm) {
  const bat = [[-5.4, -2], [-2.6, 0], [0, -1.2], [2.6, 0], [5.4, -2], [2.2, 1.8], [0, .8], [-2.2, 1.8]];
  if (calm) return BELFRY_BATS.slice(0, 4).map(([, dx, dy]) => ({ shape: "poly", points: bat, x: 108 + dx * .5, y: 110 + dy * .5, fill: "ink" }));
  return BELFRY_BATS.map(([d, dx, dy], i) => { const t0 = 3.4 + d, x0 = 96 + (t0 - 2.6) / 6.4 * 40 + 6, y0 = 116, K = [{ t: 0, x: x0, y: y0, alpha: 0 }, { t: t0, x: x0, y: y0, alpha: 0 }];
    for (let k = 1; k <= 10; k++) { const u = k / 10, w = Math.sin(u * 3 + i) * 10; K.push({ t: +(t0 + u * 2.6).toFixed(3), x: +(x0 + dx * u + w).toFixed(1), y: +(y0 + dy * u * (1.4 - u * .4)).toFixed(1), alpha: 1, scale: k % 2 ? .55 : 1.1 }); }
    return { shape: "poly", points: bat, x: x0, y: y0, fill: "ink", keys: K }; });
}
function* belfryUpgrade(seq, calm) {
  const light = backlight([-.6, -.8], [-.6, -.5, .6], { keyK: .55, rough: .2, line: 4 });
  const poses = calm ? { walk: [[0, .3]] } : { walk: [[0, -.4], [1, -.1], [0, .4], [-1, .1]] };
  const fr = yield* paintPoses(poses, ([st, sw]) => paintBody(belfryParts(st, sw), { w: 120, h: 248, mats: BELF_MATS, light, seed: 4801 }));
  const spr = bodyActor((q) => q, fr, [60, 226]);
  return yield* upgrade(seq, { ruin: function* (sc) {
    const s2 = yield* autoScene({ ...sc, palette: { ...sc.palette, ...BELF_COLS } }, calm);
    return edit(s2, { replace: { belfry: imageFor(layerOf(sc, "belfry"), spr, 1.5, [{ t: 0, pose: "walk" }], { fps: calm ? 1 : 1.6 }) },
      after: { belfry: [{ id: "bats", kind: "vector", area: [0, 0, 180, 200], view: { x: 0, y: 0, scale: 1, squash: 1, up: 0 }, shapes: belfryBats(calm) }] } });
  } });
}

// ------------------------------------------------------------------ the Gnomon
// As the game draws it (gnomon.ts): a colossal leaning blade of black stone with a gold edge, standing in a ring of
// twelve hour stones, each cut with a glowing glyph; a small captive sun circles it.
const GNOM_COLS = f({ ob3: "#4a4a5c", hs3: "#c8c0a8", gl: "#ffd27a" });
const GNOM_MATS = f({
  blade: { ramp: ["ink", "ob0", "ob1", "ob2", "ob3"], tex: "stone", texK: .5, spec: .03, glint: "su1", rim: "su0" },
  edge: { ramp: ["su0", "su0", "su1"], emit: .8 },
  stone: { ramp: ["ink", "hs0", "hs1", "hs2", "hs3"], tex: "stone", rim: "sk4" },
  glyph: { ramp: ["su0", "gl", "gl"], emit: .85 },
});
function obeliskParts() {
  const B = kit([30, 200], 1), { face, c } = B;
  // the blade: its sunward face and its shadow face meeting on a ridge, the gold edge down its lit side
  face([[-12, 0], [-10, -112], [-2, -184], [-1, 0]], 4, "blade", [-1.1, -.15]);
  face([[-1, 0], [-2, -184], [6, -112], [10, 0]], 4, "blade", [.9, -.1]);
  for (let k = 0; k < 6; k++) c([-12 + k * .33, -k * 18.6, 6], [-12 + (k + 1) * .33, -(k + 1) * 18.6, 6], [.6, .6], "edge");
  c([-10, -112, 6], [-2, -184, 6], [.6, .5], "edge");
  for (let k = 0; k < 7; k++) c([-6, -20 - k * 13, 6], [-3.5, -20 - k * 13, 6], [.45, .45], "edge");
  return B.P;
}
function stonesParts(front) {
  const B = kit([90, 70], 1), { box, e } = B;
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, y = Math.sin(a) * 54 * 1.4 * .38; if ((y > 0) !== front) continue; const x = Math.cos(a) * 54 * 1.4;
    box([x, y - 6, y], [4, 6.5, 3], "stone", 0, 1.3); e([x, y - 7, y + 3.6], [1.3, 2, .6], "glyph"); }
  return B.P;
}
const GNOMON_METEORS = f([[1.4, 30, 30, 9], [4.1, 96, 18, 12], [6.9, 50, 56, 8]]); // [t, x, y, tail length]
function* gnomonUpgrade(seq, calm) {
  const light = backlight([-.8, -.4], [-.7, -.4, .5], { keyK: .6, amb: .05, rough: 0, line: 6 });
  const ob = paintBody(obeliskParts(), { w: 46, h: 206, mats: GNOM_MATS, light, seed: 4901 }); yield;
  const back = paintBody(stonesParts(false), { w: 180, h: 100, mats: GNOM_MATS, light, seed: 4902 }); yield;
  const front = paintBody(stonesParts(true), { w: 180, h: 100, mats: GNOM_MATS, light, seed: 4903 }); yield;
  const sp = (b, a) => bodyActor((q) => q, { idle: [b] }, a);
  return yield* upgrade(seq, { plain: function* (sc) {
    const s2 = yield* autoScene({ ...sc, palette: { ...sc.palette, ...GNOM_COLS } }, calm, { haze: { area: [0, 190, 180, 40], ramp: ["sk2", "sk3", "pl2"], after: "plain" } });
    const D = layerOf(sc, "dial"), dial = { ...D, shapes: D.shapes.filter((q) => q.shape !== "box") };
    // shooting stars streaking by now and then (Tim), over the drifting cloud; none when calm
    const meteors = calm ? [] : GNOMON_METEORS.map(([t, x, y, len]) => ({ shape: "poly", open: true, points: [[0, 0], [-len, -len * .45]], x, y, stroke: "su1",
      keys: [{ t: 0, alpha: 0, x, y }, { t: t - .01, alpha: 0, x, y }, { t, alpha: 1, x, y }, { t: t + .45, alpha: .8, x: x + 46, y: y + 21 }, { t: t + .55, alpha: 0, x: x + 52, y: y + 24 }] }));
    s2.layers.splice(1, 0, { id: "meteors", kind: "vector", area: [0, 0, 180, 150], view: { x: 0, y: 0, scale: 1, squash: 1, up: 0 }, shapes: meteors });
    return edit(s2, { replace: { dial: [dial, { id: "stonesB", kind: "image", sprite: sp(back, [90, 70]), keys: [{ t: 0, x: 90, y: 262 }], area: [0, 200, 180, 80] }],
      obelisk: [{ id: "obelisk", kind: "image", sprite: sp(ob, [30, 200]), keys: [{ t: 0, x: 90, y: 262 }], area: [50, 60, 60, 210] }, { id: "stonesF", kind: "image", sprite: sp(front, [90, 70]), keys: [{ t: 0, x: 90, y: 262 }], area: [0, 240, 180, 60] }] } });
  } });
}

// Two paintings of one size laid together (the first over the second): one creature lit two ways (a ring lit from
// its own heart: its upper arc rimmed from below, its lower arc from above).
function overlay(a, b) {
  const names = [...a.names], idx = new Map(names.map((n, i) => [n, i])), grid = Int16Array.from(a.grid);
  for (let p = 0; p < grid.length; p++) if (grid[p] < 0 && b.grid[p] >= 0) { const nm = b.names[b.grid[p]]; let k = idx.get(nm); if (k === undefined) { k = names.length; names.push(nm); idx.set(nm, k); } grid[p] = k; }
  return { w: a.w, h: a.h, grid, names };
}
const still1 = (b, a) => bodyActor((q) => q, { idle: [b] }, a);

// ------------------------------------------------------------------ the Errata
// As the game draws it (errata.ts): a storm of loose pages, cream and parchment, round a hidden true page that burns
// gold. The pages settle into a face (an oval brow, two eye holes, a mouth); here that face is painted: every page a lit,
// curling leaf, the true page lighting them from beneath, then the storm takes them again.
const ERR_COLS = f({ pg3: "#fff8e8", gd0: "#7a4a14" });
const ERR_MATS = f({
  page: { ramp: ["ink", "pg0", "pg0", "pg1", "pg2", "pg3"], tex: "bark", texK: .4, rim: "gd2" },
  pageDark: { ramp: ["ink", "ink", "pg0", "pg1", "pg2"], tex: "bark", texK: .4, rim: "gd" },
  truth: { ramp: ["gd0", "gd", "gd2", "pg3"], emit: .7, spec: .1, glint: "pg3" },
});
function errataFaceParts(slots, cx, cy) {
  const B = kit([0, 0], 1), P = B.P;
  slots.forEach(([x, y, rot], i) => { const lift = (i % 3) * 2, tx = Math.sin(i * 1.7) * .5, ty = Math.cos(i * 2.3) * .5 - .3;
    const c = Math.cos(rot), sn = Math.sin(rot), q = [[-4.4, -5.4], [4.4, -5.4], [4.4, 5.4], [-4.4, 5.4]].map(([u, v]) => [x + u * c - v * sn, y + u * sn + v * c]);
    B.face(q, 2 + lift, i % 4 ? "page" : "pageDark", [tx, ty], { veins: [[q[0][0] + 1.4 * c, q[0][1] + 1.4 * sn + 2, q[1][0] - 1.4 * c, q[1][1] - 1.4 * sn + 2]], veinW: .4 }); });
  P.push({ k: "box", c: [cx, cy + 22, 12], s: [5.4, 7.4, 1], m: "truth", bev: 1 });
  return P;
}
function* errataUpgrade(seq, calm) {
  return yield* upgrade(seq, { library: function* (sc) {
    const s2 = yield* autoScene({ ...sc, palette: { ...sc.palette, ...ERR_COLS } }, calm, { haze: { area: [40, 240, 100, 44], ramp: ["bg1", "bg2", "sh2"], after: "floor" } });
    const L = layerOf(sc, "pages"), cx = 90, cy = 150, pages = L.shapes.slice(0, -1);
    const slots = pages.map((q) => { const k = q.keys.find((k) => Math.abs(k.t - 3.8) < 1e-6) || q.keys[0]; return [k.x, k.y, k.rot || 0]; });
    const light = { key: [0, .7, .7], keyK: .85, amb: .05, fill: .05, wrap: .3, gamma: 1.4, rim: [0, 1], rimK: 1.2, outline: "ink" };
    const face = paintBody(errataFaceParts(slots, cx, cy), { w: 180, h: 220, mats: ERR_MATS, light, seed: 5101 }); yield;
    const hide = calm ? [{ t: 0, alpha: 0 }] : null;
    const vec = { ...L, shapes: L.shapes.map((q, i) => i === L.shapes.length - 1 ? { ...q, keys: calm ? [{ t: 0, alpha: 0 }] : [{ t: 0, alpha: 0 }, { t: 5.6, alpha: 0 }, { t: 5.62, alpha: 1 }, { t: 6.6, alpha: 1 }] }
      : { ...q, keys: hide || [...q.keys.filter((k) => k.t < 3.86 || k.t > 5.64).map((k) => ({ alpha: 1, ...k })), { t: 3.86, alpha: 1 }, { t: 3.88, alpha: 0 }, { t: 5.62, alpha: 0 }, { t: 5.64, alpha: 1 }].sort((a, b) => a.t - b.t) }) };
    const FK = calm ? [{ t: 0, x: 0, y: 0, alpha: 1 }] : [{ t: 0, x: 0, y: 0, alpha: 0 }, { t: 3.86, alpha: 0 }, { t: 3.88, alpha: 1 }, { t: 5.62, alpha: 1 }, { t: 5.64, alpha: 0 }];
    return edit(s2, { replace: { pages: [vec, { id: "face", kind: "image", sprite: still1(face, [0, 0]), keys: FK, area: [30, 60, 120, 170] }] },
      after: { shelves: [smokeOf(calm, "dust", [36, 40, 108, 220], { scale: [30, 40], ramp: ["bg1", "bg2", "sh2"], threshold: .62, edge: .06, light: [.3, -1], lit: .5, value: .2, speed: [1, -2], seed: 511 })] } });
  } });
}

// ------------------------------------------------------------------ the Stormwheel
// As the game draws it (stormwheel.ts): a slowly turning ring of black storm cloud flecked with ice, round a calm eye where
// the Hailheart floats: a frost orb with a six-armed star of ice in it, six hailstones circling. The ring is painted as
// billowing cloud lit from the heart (its upper arc from below, its lower arc from above), turning a frame at a time.
const STORM_COLS = f({ cl4: "#8a96b0" });
const STORM_MATS = f({
  cloud: { ramp: ["ink", "cl0", "cl1", "cl2", "cl3", "cl4"], tex: "soft", texK: 1.4, rim: "ic2" },
  ice: { ramp: ["ic0", "ic1", "ic2", "ic3"], emit: .4, spec: .2, glint: "tx" },
  orb: { ramp: ["ic0", "ic1", "ic2", "ic3"], emit: .5, spec: .12, glint: "tx", rim: "ic3" },
  star: { ramp: ["ic2", "ic3", "tx"], emit: .9 },
});
function stormRingParts(spin, upper) {
  const K = 1.1, O = [110, 100], P = [];
  for (let i = 0; i < 30; i++) { const a = i / 30 * TAU + spin, r = 64 + (i % 3) * 6 - (i % 2) * 8, sy = Math.sin(a); if ((sy < 0) !== upper) continue;
    const x = Math.cos(a) * r, y = sy * r * .75 - 20, R = 9 + (i % 4) * 2.5, z = sy * 40;
    // each puff a billow of three to five masses
    for (let k = 0; k < 4; k++) { const ox = Math.cos(i * 2.1 + k * 1.9) * R * .6, oy = Math.sin(i * 1.3 + k * 2.4) * R * .4, rr = R * (.55 + ((i + k) % 3) * .12);
      P.push({ k: "ell", c: [O[0] + (x + ox) * K, O[1] + (y + oy) * K, (z + k) * K], r: [rr * K * 1.15, rr * K * .9, rr * K], m: "cloud", rot: 0 }); }
    if (i % 2) P.push({ k: "ell", c: [O[0] + x * K, O[1] + (y - R * .5) * K, (z + R) * K], r: [1.8, 1.8, 1.4], m: "ice", rot: 0 });
  }
  return P;
}
function stormHeartParts(turn) {
  const B = kit([30, 30], 1.1), { e, c } = B;
  e([0, 0, 0], [12, 12, 11], "orb");
  for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + turn, x = Math.cos(a) * 9, y = Math.sin(a) * 9; c([0, 0, 12], [x, y, 12], [1.1, .4], "star"); c([x * .6, y * .6, 12.5], [x * .6 + Math.cos(a + 1) * 2.4, y * .6 + Math.sin(a + 1) * 2.4, 12.5], [.6, .3], "star"); c([x * .6, y * .6, 12.5], [x * .6 + Math.cos(a - 1) * 2.4, y * .6 + Math.sin(a - 1) * 2.4, 12.5], [.6, .3], "star"); }
  e([0, 0, 13], [3, 3, 2], "star");
  return B.P;
}
function* stormUpgrade(seq, calm) {
  const lo = { key: [0, -.5, .6], keyK: .6, amb: .04, fill: .1, wrap: .3, gamma: 1.4, rimK: 1.6, outline: "ink", rough: .35, line: 5 };
  const N = calm ? 1 : 4, ring = { turn: [] };
  for (let k = 0; k < N; k++) { const sp = k / N * TAU / 30;
    const up = paintBody(stormRingParts(sp, true), { w: 220, h: 200, mats: STORM_MATS, light: { ...lo, key: [0, .4, .6], rim: [0, 1] }, seed: 5201 }); yield;
    const dn = paintBody(stormRingParts(sp, false), { w: 220, h: 200, mats: STORM_MATS, light: { ...lo, rim: [0, -1] }, seed: 5202 }); yield;
    ring.turn.push(overlay(dn, up)); }
  const heart = { idle: [] }; for (let k = 0; k < (calm ? 1 : 3); k++) { heart.idle.push(paintBody(stormHeartParts(k / 3 * TAU / 6), { w: 60, h: 60, mats: STORM_MATS, light: { ...lo, rim: [0, -1], rough: 0 }, seed: 5203 })); yield; }
  return yield* upgrade(seq, { peaks: function* (sc) {
    const s2 = yield* autoScene({ ...sc, palette: { ...sc.palette, ...STORM_COLS } }, calm, { haze: { area: [0, 220, 180, 50], ramp: ["sk1", "sk2", "pk1"], after: "peaks" } });
    const L = layerOf(sc, "wheel"), hail = L.shapes.filter((q) => q.shape === "ball" && q.z === 16);
    return edit(s2, { replace: { wheel: [{ id: "ring", kind: "image", sprite: bodyActor((q) => q, ring, [110, 100]), fps: calm ? 1 : N / 3, keys: [{ t: 0, x: 90, y: 150 }], area: [0, 30, 180, 220] },
      { id: "heart", kind: "image", sprite: bodyActor((q) => q, heart, [30, 30]), fps: calm ? 1 : 2, keys: [{ t: 0, x: 90, y: 150 - 18 * 1.1 }], area: [50, 90, 80, 80] },
      { ...L, id: "hail", area: [40, 80, 100, 100], shapes: hail }] },
      after: { peaks: [smokeOf(calm, "cloudFoot", [0, 150, 180, 90], { scale: [44, 16], ramp: ["sk1", "cl0", "cl1", "cl2"], threshold: .56, profile: [0, .4, 1], light: [0, -1], lit: .5, speed: [3, 0], seed: 521 })] } });
  } });
}

// ------------------------------------------------------------------ the Sidelong (pass 4, Tim 2026-12-31: redone)
// As the game draws it (sidelong-render.ts): a thin, tall body of wet bark folded over like a wading bird asleep, one long wading leg
// and one tucked up, a hunched back ridged with pale bone plates and hung with lichen, a long eyeless head hanging, six arms of five
// jointed segments with long three-fingered hands folded like a mantis's at its sides; seen at the edge of your sight. A drowned
// marsh at dusk in fog: something stands at the corner of the frame, faint, wavering. We turn to look, and it is there, whole and
// towering over the water, and its six arms open.
const SD_PAL = f({
  ink: "#040506", sk0: "#090b0e", sk1: "#141a1e", sk2: "#26302f", sk3: "#46524a", sk4: "#82927a", sk5: "#d4d8ae",
  cl0: "#0e1214", cl1: "#1a2224", cl2: "#2c3836",
  wt0: "#080c0e", wt1: "#162022", wt2: "#344440", wt3: "#80927a",
  sl0: "#141310", sl1: "#2a2822", sl2: "#4a463c", sl3: "#6e695c", sl4: "#948e7c",
  bn0: "#6e6858", bn1: "#bdb6a0", bn2: "#ece6d2", mo0: "#34401f", mo1: "#83945c", rim: "#eef3ff", tx: "#f4f4e8",
});
const SD_MATS = f({
  bark: { ramp: ["ink", "sl0", "sl1", "sl2", "sl3", "sl4"], tex: "bark", texK: 1, rim: "sk5" },
  limb: { ramp: ["ink", "sl0", "sl1", "sl2", "sl3"], tex: "bark", texK: .8, rim: "sk5" },
  joint: { ramp: ["sl1", "sl2", "bn0", "bn1"], spec: .04, glint: "bn2", rim: "rim" },
  plate: { ramp: ["sl1", "bn0", "bn1", "bn2"], tex: "plate", spec: .04, glint: "rim", rim: "rim" },
  claw: { ramp: ["bn0", "bn1", "bn2"], spec: .08, glint: "rim", rim: "rim" },
  moss: { ramp: ["ink", "mo0", "mo1"], tex: "fur" },
});
// Its arm: five segments from the shoulder s, the joints at the given offsets, a long three-fingered hand at the end.
function sdArm(B, s, joints, z, w = 2.4) {
  const pts = [s, ...joints.map(([u, v]) => [s[0] + u, s[1] + v])];
  for (let k = 0; k < pts.length - 1; k++) { B.c([...pts[k], z], [...pts[k + 1], z], [w - k * .3, w - k * .3 - .2], "limb"); B.e([...pts[k + 1], z + 1], [w - k * .25, w - k * .25, 1.8], "joint"); }
  const t = pts[pts.length - 1], p = pts[pts.length - 2], dx = t[0] - p[0], dy = t[1] - p[1], L = Math.hypot(dx, dy) || 1;
  for (const a of [-.35, 0, .35]) { const ca = Math.cos(a), sa = Math.sin(a), ux = (dx * ca - dy * sa) / L, uy = (dx * sa + dy * ca) / L; B.c([...t, z + 1], [t[0] + ux * 16, t[1] + uy * 16, z + 1], [1.1, .25], "claw"); }
}
const SD_ARMS = f({ // [shoulder, folded joints, open joints], near-side arms first (z +), then the far side
  fold: [[[-14, 16], [-4, 34], [-16, 52], [-8, 70], [-14, 84]], [[12, 14], [2, 32], [14, 50], [6, 68], [12, 80]], [[-6, 22], [-14, 40], [-4, 56], [-10, 72], [-6, 86]]],
  open: [[[-26, -26], [-54, -14], [-70, 14], [-80, 40], [-84, 62]], [[28, -30], [56, -24], [72, 2], [80, 30], [86, 52]], [[-30, -6], [-60, 4], [-76, 30], [-82, 56], [-80, 76]]],
});
function sidelongParts(open = 0) {
  const B = kit([86, 262], 1), { c, e, chain } = B, arms = open ? SD_ARMS.open : SD_ARMS.fold, sh = [[18, -226], [30, -232], [24, -214]];
  arms.forEach((J, i) => sdArm(B, [sh[i][0] - 4, sh[i][1] + 2], J.map(([u, v]) => [u * (open ? 1 : .9), v]), -10, 2.2));
  // the wading leg, long and jointed down into the water; the other tucked up under the body
  c([-4, -168, 0], [-12, -90, 0], [3.6, 2.8], "limb"); c([-12, -90, 0], [-6, -6, 0], [2.8, 2], "limb"); e([-12, -90, 2], [3.6, 3.6, 2.6], "joint");
  for (const a of [-.6, 0, .6]) c([-6, -6, 1], [-6 + Math.sin(a) * 12, -1, 2], [1.2, .4], "claw");
  c([6, -168, 4], [26, -142, 4], [3.4, 2.8], "limb"); c([26, -142, 4], [10, -124, 4], [2.8, 2.2], "limb"); e([26, -142, 6], [3.4, 3.4, 2.6], "joint");
  // the folded body: a hunched spine curling up and over, ridged with bone plates, lichen hanging from its belly
  const spine = [[0, -168], [-8, -186], [0, -204], [16, -216], [36, -220], [52, -214], [60, -204]];
  chain(spine, 10, 6, "bark", 0, 2);
  spine.slice(1, -1).forEach(([x, y], i) => { e([x - 3 + i, y - 9 + i * .6, 8], [5, 3.6, 3], "plate", .3 + i * .25); });
  [[-12, -182], [-14, -200], [-6, -214], [14, -236], [30, -238]].forEach(([x, y], i) => c([x + 6, y + 8, 6], [x + 5 + (i % 2), y + 26 + (i % 3) * 6, 6], [1.1, .3], "moss"));
  // the long eyeless head hanging from the end of its neck
  chain([[60, -204], [68, -192], [70, -176]], 5, 4, "bark", 2, 4); e([71, -160, 5], [6, 16, 6], "bark", -.08); e([72, -147, 8], [3.2, 5, 3.2], "joint"); c([69, -172, 10], [71, -152, 10], [.8, .6], "plate");
  arms.forEach((J, i) => sdArm(B, sh[i], J, 10 + i, 2.5));
  return B.P;
}
function* sideStory(seq, calm) {
  const W = 290, H = 328, wl = 248, g = blank(W, H);
  // the far treeline, the drowned dead trees, the water's edge
  paintBand(g, W, H, [[0, 236], [16, 226], [30, 232], [52, 218], [70, 230], [96, 222], [120, 230], [150, 214], [176, 226], [210, 220], [240, 230], [268, 216], [W, 226], [W, wl], [0, wl]], ["cl1", "cl2", "sk3", "cl2"], 214, wl, { grain: .2 });
  yield;
  const TREES = [[30, 120, -6], [96, 150, 5], [150, 190, -3], [270, 160, 4]], lt = backlight([0, -1], [-.3, -.4, .6], { keyK: .35, rough: .3, line: 3 });
  const tb = (x0, top, lean) => { const B = kit([30, 230], 1), { c, chain } = B, hg = 230 - top, at = (k) => [lean * k * 1.4, -hg * k];
    chain([at(0), at(.3), at(.65), at(1)], 5, 1.4, "bark", 0, 0);
    for (let k = 0; k < 4; k++) { const q = .4 + k * .15, [bx, by] = at(q), d = k % 2 ? 1 : -1, l = 16 - k * 2; c([bx, by, 1], [bx + d * l, by - l * .8, 1], [2 - k * .2, .4], "limb"); c([bx + d * l, by - l * .8, 1], [bx + d * (l + 6), by - l * .8 - 9, 1], [.8, .3], "limb"); } return B.P; };
  for (const [x, top, lean] of TREES) { stampBody(g, W, H, paintBody(tb(x, top, lean), { w: 60, h: 234, mats: SD_MATS, light: lt, seed: 5300 + x }), x - 30, wl - 230); yield; }
  const n = blank(W, H);
  for (let i = 0; i < 90; i++) { const x = Math.floor(vnoise(i * 1.7, 3.1, 5311) * W * 1.2 - W * .1), h = 14 + Math.floor(vnoise(i * 2.3, 7.7, 5312) * 40), lean = (vnoise(i * 3.1, 1.3, 5313) - .5) * .8; for (let y = 0; y < h; y++) { const xx = Math.round(x + y * lean); if (xx >= 0 && xx < W) n[(H - 1 - y) * W + xx] = y > h - 4 ? "sk4" : y > h * .6 ? "mo0" : "ink"; } }
  paintRock(n, W, H, [[-4, 318], [40, 306], [80, 312], [130, 316], [180, 308], [230, 314], [W + 4, 306], [W + 4, H + 4], [-4, H + 4]], { ramp: ["ink", "sl0", "mo0", "sl1"], cell: 6, stretch: [1.8, .6], key: [0, -.8, .5], value: 0, gain: .4, seed: 5310, lip: "mo1", lipW: 1, lipMin: .3 });
  yield;
  const light = backlight([.2, -1], [-.4, -.3, .7], { keyK: .45, amb: .05, rimK: 2.2, rough: .25, line: 4 });
  const fr = yield* paintPoses(calm ? { open: [1] } : { fold: [0], open: [1] }, (o) => paintBody(sidelongParts(o), { w: 180, h: 268, mats: SD_MATS, light, seed: 5320 }));
  const spr = bodyActor((b) => b, fr, [86, 262]), SX = 214;
  const T1 = 4400;
  const keys = calm ? [{ t: 0, x: SX, y: wl + 18, pose: "open" }] : [{ t: 0, x: 168, y: wl + 18, pose: "fold", alpha: .35 }, { t: 2, alpha: .5 }, { t: 3.2, alpha: .3 }, { t: 4.4, x: 168, alpha: .35 }, { t: 4.45, x: SX, alpha: .6 }, { t: 5.2, alpha: 1 }, { t: 6.4, pose: "open" }, { t: 8, y: wl + 16 }];
  const sc = { id: "sdMarsh", w: W, h: H, period: 8, still: .3, seed: 5330, palette: SD_PAL, layers: [
    { id: "sky", kind: "sky", stops: [[0, "sk0"], [70, "sk1"], [140, "sk2"], [190, "sk3"], [222, "sk4"], [240, "sk5"]] },
    smokeOf(calm, "clouds", [0, 40, W, 130], { scale: [70, 16], ramp: ["sk1", "cl1", "cl2", "sk3"], threshold: .55, profile: [0, .4, 1], light: [0, 1], lit: .6, speed: [-2, 0], seed: 5331 }),
    gridSprite("trees", g, W, H),
    { id: "water", kind: "sea", area: [0, wl, W, 70], ramp: ["wt0", "wt1", "wt2", "wt3"], cycles: calm ? 0 : 1, streak: [24, 4], value: [.55, .2], chop: .4 },
    smokeOf(calm, "fogFar", [0, 200, W, 60], { scale: [60, 10], ramp: ["sk2", "sk3", "sk4"], threshold: .52, profile: [0, .5, 1], light: [0, -1], lit: .6, speed: [3, 0], seed: 5332 }),
    { id: "sidelong", kind: "image", sprite: spr, area: [100, 0, 190, 300], fps: 1, keys },
    smokeOf(calm, "fogNear", [0, 250, W, 60], { scale: [50, 10], ramp: ["cl2", "sk3", "sk4"], threshold: .56, profile: [0, .5, 1], light: [0, -1], lit: .6, speed: [5, 0], seed: 5333 }),
    gridSprite("reeds", n, W, H),
    { kind: "particles", area: [0, 120, W, 160], count: calm ? 0 : 24, drift: [10, -6], wobble: 3, ramp: ["sk3", "sk4", "sk5"], cycles: 1, spread: 2, seed: 5334 },
  ] };
  const title = seq.title;
  return seqOf("sidelong", title, { marsh: sc }, [
    { scene: "marsh", duration: T1, transition: { kind: "fade", duration: 900 }, camera: calm ? { from: [0, 4], to: [0, 4] } : { from: [0, 4], to: [14, 4] }, key: 3000 },
    { scene: "marsh", duration: 5400, sceneAt: T1, camera: calm ? { from: [110, 4], to: [110, 4] } : { from: [14, 4], to: [110, 4], at: [0, 1600], ease: "out" }, key: calm ? 2000 : 3400, captions: [nameCaption(title, [2400, 5400], 300)] },
  ]);
}

// ------------------------------------------------------------------ the Nanobot Knight (pass 4, Tim 2026-12-31: redone)
// As the game draws it (nanobot-knight in monster-render.ts): a knight of black plate, a tall helm with a red visor slit, red seams
// at its breast and belt, a long black sword with a red edge, a cloud of black nanobots about it. A ruined field under a storm at
// sunset: the swarm streams in from the dark and builds him, greaves to helm, the low sun hot on his edges; close on the helm, the
// visor slit kindles red; then he stands, sword planted, the swarm trailing from his shoulders like a cloak.
const KN_PAL = f({
  ink: "#040406", sk0: "#0a0608", sk1: "#1e0e12", sk2: "#3e1618", sk3: "#7a2418", sk4: "#c8501e", sk5: "#ffb060",
  cl0: "#120a0e", cl1: "#24141a", cl2: "#3e2024", cl3: "#6a3428",
  rk0: "#0c0a0e", rk1: "#1a161c", rk2: "#2c2630", rk3: "#4a3e44", gr0: "#1a1410", gr1: "#3a2a1a", gr2: "#6a4a26",
  ar0: "#060608", ar1: "#121216", ar2: "#22222a", ar3: "#3a3a46", ar4: "#5e5e6e", ar5: "#8a8a9a",
  rd0: "#3a0608", rd: "#b3121f", rd2: "#ff3a3a", rd3: "#ff9a7a", tx: "#fff0ec",
});
const KN4_MATS = f({
  plate: { ramp: ["ink", "ar0", "ar1", "ar2", "ar3", "ar4"], tex: "metal", texK: .6, rim: "sk5" },
  dark: { ramp: ["ink", "ar0", "ar1", "ar2"], tex: "metal", rim: "sk4" },
  steel: { ramp: ["ar1", "ar2", "ar3", "ar4", "ar5"], spec: .05, glint: "sk5", rim: "sk5" },
  blade: { ramp: ["ink", "ar0", "ar1", "ar2", "ar3"], spec: .03, glint: "rd3", rim: "sk4" },
  edge: { ramp: ["rd0", "rd", "rd2"], emit: .75 },
  seam: { ramp: ["rd0", "rd", "rd2", "rd2", "rd3"], emit: .6 },
  slit: { ramp: ["ink", "ar0", "rd0"] },
  visor: { ramp: ["rd", "rd2", "rd2"], emit: .4 },
  swarm: { ramp: ["ink", "ar0", "ar1", "ar2"], tex: "scales", texK: 2, rim: "rd" },
});
// The knight at stage 0..5 (greaves, body, arms, sword, helm, the visor alight); feet at the origin, units ~1 px at K 1.
function knight4Parts(stage, o = [75, 236], K = 2) {
  const B = kit(o, K), { c, e, box, face } = B;
  if (stage >= 3) { // the swarm behind him, a ragged cloak of black nanobots from his shoulders to the ground
    face([[-14, -72], [14, -72], [24, -40], [30, -6], [20, -2], [12, -8], [4, -2], [-6, -6], [-16, -2], [-26, -8], [-22, -40]], -10, "swarm", [0, .2]); }
  // pass 5: legs of shaped plate, not boxes: pointed sabatons, greaves swelling at the calf with a ridge down the shin, a fluted
  // knee cop, cuisses tapering into the hip
  for (const d of [-1, 1]) { e([d * 7.5, -1.8, 3], [4.6, 1.8, 4.6], "dark"); c([d * 7.5, -1.8, 5], [d * 8, -1.4, 9], [1.4, .6], "dark");
    c([d * 7, -3.5, 1], [d * 7, -11, 1.5], [2.9, 3.9], "plate"); c([d * 7, -11, 1.5], [d * 7, -17, 2], [3.9, 3.3], "plate"); c([d * 7, -4, 5], [d * 7, -16, 5.4], [.6, .6], "steel");
    e([d * 7, -19.5, 4], [4, 3.2, 3.4], "steel"); c([d * 5.4, -20, 7], [d * 8.6, -20, 7], [.5, .5], "dark"); e([d * 9.8, -19.5, 3], [1.8, 2.6, 1.6], "plate");
    c([d * 7, -22.5, 0], [d * 7.4, -37, 0], [4, 4.8], "plate"); c([d * 7, -24, 4.2], [d * 7.3, -35, 4.6], [.5, .5], "steel"); }
  if (stage < 1) return B.P;
  for (let k = 0; k < 3; k++) box([0, -36 - k * 3.4, 3 - k * .5], [12.5 - k * .6, 2.2, 5], "plate", 0, 1);
  box([0, -46, 6.4], [11.5, .7, .4], "seam", 0, .3);
  // pass 5: a sculpted cuirass, not a box: a rounded breastplate with a raised keel down its centre, two swelling pectoral
  // plates lit on their curve, a gorget lip at the neck and a plackart over the belly
  e([0, -62, 3], [12.5, 11.5, 7.5], "plate"); for (const d of [-1, 1]) e([d * 5.4, -64.5, 6], [6.2, 6.4, 5.2], "plate", d * .15);
  c([0, -72, 10.6], [0, -53, 10.4], [1.4, 1.6], "plate"); e([0, -52.5, 6], [10.5, 3.6, 6], "plate"); c([-9, -73, 6], [9, -73, 6], [1.2, 1.2], "steel");
  for (const d of [-1, 1]) c([d * 11, -68, 6], [d * 9, -56, 7], [.5, .5], "steel"); box([0, -61, 8.4], [1.2, 11, .6], "steel", 0, .4); c([-1.6, -49, 10.4], [-1.6, -70, 10.4], [.45, .45], "seam"); c([1.6, -49, 10.4], [1.6, -70, 10.4], [.45, .45], "seam");
  e([0, -75, 2], [7.5, 4, 6], "dark");
  if (stage < 2) return B.P;
  for (const d of [-1, 1]) { box([d * 15, -72, 3], [8, 4.4, 6], "plate", d * .32, 2.4); box([d * 16.5, -76, 2], [5, 2, 4], "steel", d * .3, .8); for (let k = 0; k < 3; k++) box([d * (17 + k), -67 + k * 3.4, 5 + k], [6.5 - k, 1.8, 4], "plate", d * (.36 + k * .12), 1);
    c([d * 17.5, -66, 3], [d * 15, -55, 5], [3.8, 3.4], "plate"); e([d * 15, -55, 6], [3.6, 3.2, 3.2], "steel"); c([d * 15, -55, 6], [d * 4.4, -49, 11], [3.4, 3], "plate"); e([d * 3.4, -49, 12], [3.6, 3.2, 3.2], "dark"); }
  if (stage < 3) return B.P;
  e([0, -53, 13], [2.2, 2.2, 2], "steel"); c([0, -51, 13], [0, -45, 13], [1.2, 1.2], "dark"); box([0, -43, 13], [10, 1.3, 1.6], "steel", 0, .6);
  face([[-2.6, -42], [2.6, -42], [1.6, -3], [0, 0], [-1.6, -3]], 12, "blade", [0, 0]);
  c([-2.4, -41, 13.4], [-1.4, -3, 13.4], [.35, .3], "edge"); c([2.4, -41, 13.4], [1.4, -3, 13.4], [.35, .3], "edge");
  if (stage < 4) return B.P;
  box([0, -84, 2], [6.8, 8.4, 6.2], "plate", 0, 2.4); e([0, -92, 2], [6.8, 4.4, 6.2], "plate"); c([0, -97, 4], [0, -77, 9], [1, .8], "plate"); c([0, -95, 2], [.8, -105, 0], [1.4, .2], "steel");
  box([0, -88.5, 8.2], [6.6, 1.2, .6], "steel", 0, .4); box([0, -85.6, 8.2], [4.8, .55, .4], stage >= 5 ? "visor" : "slit", 0, .2);
  for (let k = 0; k < 3; k++) box([2.4 + k * 1.3, -80, 8], [.3, 1.6, .3], "slit", 0, .2);
  for (const d of [-1, 1]) for (let k = 0; k < 4; k++) e([d * 5.6, -90 + k * 4, 8.2], [.5, .5, .4], "steel");
  return B.P;
}
function* knightStory(seq, calm) {
  const W = 180, H = 320, gy = 266, g = blank(W, H);
  // the ruins: far broken walls in the haze, near shattered pillars, the field of dead grass
  paintBand(g, W, H, [[0, 226], [14, 214], [20, 196], [26, 214], [40, 210], [52, 186], [58, 206], [96, 214], [130, 202], [136, 180], [142, 204], [168, 210], [180, 200], [180, 250], [0, 250]], ["cl1", "cl2", "cl2", "cl1"], 180, 250, { grain: .1 });
  yield;
  const pil = { ramp: ["ink", "rk0", "rk1", "rk2", "rk3", "cl3"], cell: 6, stretch: [.7, 1.5], key: [.2, -.4, .6], value: 0, gain: .55, lip: "sk4", lipW: 1, lipMin: .3, crack: .14 };
  paintRock(g, W, H, [[2, gy + 4], [4, 150], [10, 140], [16, 152], [24, 146], [26, gy + 4]], { ...pil, seed: 5410 });
  paintRock(g, W, H, [[150, gy + 4], [152, 176], [160, 168], [166, 180], [172, 172], [176, gy + 4]], { ...pil, seed: 5411 });
  paintRock(g, W, H, [[28, gy + 2], [34, 250], [52, 246], [58, gy + 2]], { ...pil, seed: 5412 });
  paintRock(g, W, H, [[-4, gy - 4], [60, gy - 6], [120, gy - 4], [W + 4, gy - 6], [W + 4, H + 4], [-4, H + 4]], { ramp: ["ink", "rk0", "gr0", "gr1", "rk2", "gr2"], cell: 5, stretch: [2, .6], key: [0, -.8, .5], value: 0, gain: .5, seed: 5413, lip: "sk4", lipW: 1, lipMin: .4,
    light: [{ x: 90, y: gy, r: 70, sx: 1.8, sy: .5, k: .25 }] });
  yield;
  const n = blank(W, H);
  paintRock(n, W, H, [[-4, 296], [30, 290], [60, 300], [100, 304], [150, 296], [W + 4, 300], [W + 4, H + 4], [-4, H + 4]], { ramp: ["ink", "rk0", "rk1", "gr0"], cell: 6, stretch: [1.6, .7], key: [0, -.8, .5], value: 0, gain: .4, seed: 5414, lip: "sk3", lipW: 1, lipMin: .3 });
  for (let i = 0; i < 26; i++) { const x = (i * 37) % 180, h = 10 + (i * 13) % 16; for (let y = 0; y < h; y++) { const xx = Math.round(x + y * ((i % 3) - 1) * .3); if (xx >= 0 && xx < W) n[(300 - y) * W + xx] = y > h - 3 ? "sk3" : "gr0"; } }
  yield;
  const light = backlight([.15, -1], [-.5, -.3, .7], { keyK: .5, amb: .05, fill: .06, rimK: 2.4, rough: .08, line: 3 });
  const stages = calm ? [5] : [0, 1, 2, 3, 4, 5], fr = {};
  for (const st of stages) { fr[`s${st}`] = [paintBody(knight4Parts(st), { w: 150, h: 242, mats: KN4_MATS, light, seed: 5420 })]; yield; }
  const spr = bodyActor((b) => b, fr, [75, 236]);
  // the helm, close: the same parts at seven times the size, the visor dark and then alight
  const hl = { ...light, rimK: 2.6, rough: .04 }, hfr = {};
  for (const st of calm ? [5] : [4, 5]) { hfr[`h${st}`] = [paintBody(knight4Parts(st, [90, 650], 6.2), { w: 180, h: 214, mats: KN4_MATS, light: hl, seed: 5421 })]; yield; }
  const helmSpr = bodyActor((b) => b, hfr, [0, 0]);
  // the swarm: nanobot specks streaming in from the dark to where each piece of him forms
  const X = 90, specks = calm ? [] : Array.from({ length: 64 }, (_, i) => { const side = i % 2 ? 1 : -1, sx = X + side * (60 + (i * 17) % 50), sy = 80 + (i * 29) % 170, tx = X + ((i * 7) % 30 - 15), ty = gy - 6 - ((i * 11) % 160), t0 = .3 + (i % 16) * .16, t1 = t0 + 1 + (i % 5) * .15;
    return { shape: "poly", points: i % 4 ? [[0, 0], [1, 0], [1, 1], [0, 1]] : [[0, 0], [2, 0], [2, 2], [0, 2]], x: sx, y: sy, fill: i % 9 === 0 ? "rd2" : i % 3 ? "ar2" : "ar0", alpha: 0,
      keys: [{ t: 0, alpha: 0 }, { t: t0, alpha: 1, x: sx, y: sy }, { t: (t0 + t1) / 2, x: (sx + tx) / 2 + side * 14, y: (sy + ty) / 2 - 20 }, { t: t1, x: tx, y: ty, alpha: 1 }, { t: t1 + .1, alpha: 0 }] }; });
  const STAGE_T = [1.2, 1.9, 2.6, 3.2, 3.9, 4.6];
  const kKeys = calm ? [{ t: 0, x: X, y: gy + 2, pose: "s5" }] : [{ t: 0, x: X, y: gy + 2, pose: "s0", alpha: 0 }, { t: 1.0, alpha: 0 }, { t: 1.5, alpha: 1 }, ...STAGE_T.slice(1).map((t, i) => ({ t, pose: `s${i + 1}` }))];
  const plane = (id, area, shapes) => ({ id, kind: "vector", area, view: { x: 0, y: 0, scale: 1, squash: 1, up: 0 }, shapes });
  const field = { id: "knField", w: W, h: H, period: 8, still: .3, seed: 5430, palette: KN_PAL, layers: [
    { id: "sky", kind: "sky", stops: [[0, "sk0"], [70, "sk1"], [140, "sk2"], [190, "sk3"], [224, "sk4"], [244, "sk5"]] },
    smokeOf(calm, "storm", [0, 0, W, 170], { scale: [64, 22], ramp: ["sk0", "cl0", "cl1", "cl2", "cl3"], threshold: .48, profile: [0, .4, 1], light: [0, 1], lit: .7, speed: [-3, 0], seed: 5431 }),
    { kind: "glow", x: 90, y: 236, r: 110, squash: 2.4, tint: "sk5", amounts: [.15, .3, .45], into: ["sk2", "sk3", "sk4", "sk5", "cl1", "cl2", "cl3"], only: ["sky", "storm"], falloff: 1.3 },
    gridSprite("ruins", g, W, H),
    smokeOf(calm, "mist", [0, 226, W, 40], { scale: [44, 9], ramp: ["cl2", "cl3", "sk3"], threshold: .55, profile: [0, .5, 1], light: [0, -1], lit: .6, speed: [3, 0], seed: 5432 }),
    smokeOf(calm, "cloak", [40, 120, 110, 150], { scale: [18, 22], ramp: ["ink", "ar0", "ar1"], threshold: .62, edge: .04, column: [96, 30, 10], profile: [0, .5, 1], light: [0, -1], lit: .3, speed: [3, -3], warpSpeed: [1, -1], seed: 5433 }),
    { id: "knight", kind: "image", sprite: spr, area: [10, 20, 160, 252], fps: 1, keys: kKeys },
    { kind: "glow", x: X, y: 70, r: 14, squash: 1, tint: "rd2", amounts: [.2, .4], into: ["ar1", "ar2", "ar3", "ar4", "rd", "rd2"], only: ["knight"], ...(calm ? {} : { rise: [4.6, 5.0] }), falloff: 1 },
    plane("swarm", [0, 40, W, 240], specks),
    gridSprite("near", n, W, H),
    { kind: "particles", area: [20, 60, 140, 200], count: calm ? 0 : 30, drift: [-14, -30], wobble: 3, ramp: ["ar1", "ar2", "rd"], cycles: 1, spread: 2, seed: 5434 },
  ] };
  const helm = { id: "knHelm", w: W, h: H, period: 8, still: .3, seed: 5440, palette: KN_PAL, layers: [
    { id: "sky", kind: "sky", stops: [[0, "sk0"], [120, "sk1"], [240, "sk2"], [320, "sk3"]] },
    smokeOf(calm, "storm", [0, 0, W, H], { scale: [50, 30], ramp: ["sk0", "cl0", "cl1", "cl2"], threshold: .5, profile: [0, .4, 1], light: [0, 1], lit: .6, speed: [-4, 0], seed: 5441 }),
    { id: "helm", kind: "image", sprite: helmSpr, area: [0, 0, W, H], fps: 1, keys: calm ? [{ t: 0, x: 0, y: 100, pose: "h5" }] : [{ t: 0, x: 0, y: 104, pose: "h4" }, { t: .7, pose: "h5" }, { t: 1.8, y: 100 }] },
    { kind: "glow", x: 90, y: 170, r: 60, squash: 3, tint: "rd2", amounts: [.15, .3], into: ["ar1", "ar2", "ar3", "ar4", "rd", "rd2", "rd3"], only: ["helm"], ...(calm ? {} : { rise: [.7, 1.1] }), falloff: 1.1 },
    smokeOf(calm, "bots", [0, 200, W, 120], { scale: [16, 16], ramp: ["ink", "ar0", "ar1"], threshold: .64, edge: .04, profile: [0, .4, 1], light: [0, -1], lit: .3, speed: [4, -2], seed: 5442 }),
  ] };
  const title = seq.title;
  return seqOf("nanobotKnight", title, { field, helm }, [
    { scene: "field", duration: 5200, transition: { kind: "fade", duration: 900 }, key: calm ? 1000 : 4400 },
    { scene: "helm", duration: 1800, key: 1400 },
    { scene: "field", duration: 3000, sceneAt: 5200, key: 1500, captions: [nameCaption(title, [700, 3000], 300)] },
  ]);
}

// ------------------------------------------------------------------ the Psychic Crystal
// As the game draws it (psychic-crystal render): a long blue-violet crystal with a white-hot core, two small shards at its
// sides, in a pale halo. Painted as cut facets, each turned to the light; its psychic echoes split from it.
const CRY_MATS = f({
  facet: { ramp: ["cr0", "cr0", "cr1", "cr2", "cr3", "cr4"], emit: .12, spec: .06, glint: "cr4", rim: "cr3" },
  shard: { ramp: ["cr0", "cr1", "cr2", "cr3"], emit: .1, spec: .1, glint: "cr4", rim: "cr3" },
  core: { ramp: ["cr3", "cr4", "cr4"], emit: .95 },
});
function crystalParts() {
  const B = kit([40, 64], 1.5), { face, e } = B;
  const gem = (pts, C, m, z) => { for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length], mx = (a[0] + b[0] + C[0]) / 3 - C[0], my = (a[1] + b[1] + C[1]) / 3 - C[1], l = Math.hypot(mx, my) || 1;
    face([a, b, C], z, m, [mx / l * 1.3, my / l * .9]); } };
  gem([[-14, -2], [-22, 6], [-14, 12], [-12, 4]], [-15.5, 5], "shard", 0); gem([[14, -2], [12, 4], [14, 12], [22, 6]], [15.5, 5], "shard", 0);
  gem([[0, -30], [12, -6], [8, 24], [0, 32], [-8, 24], [-12, -6]], [-1, -2], "facet", 4);
  e([0, 2, 6], [3, 5, 2], "core");
  return B.P;
}
function* crystalUpgrade(seq, calm) {
  const light = { key: [-.5, -.6, .6], keyK: .8, amb: .06, fill: .1, wrap: .2, gamma: 1.2, rim: [0, -1], rimK: 1.2, outline: "ink" };
  const gem = paintBody(crystalParts(), { w: 80, h: 120, mats: CRY_MATS, light, seed: 5501 }); yield;
  const spr = still1(gem, [40, 64]);
  return yield* upgrade(seq, { cave: function* (sc) {
    const s2 = yield* autoScene(sc, calm, { haze: { area: [0, 240, 180, 50], ramp: ["bg1", "bg2", "rk2"], after: "cave" } });
    const G = layerOf(sc, "ghosts"), C = layerOf(sc, "crystal"), g1 = G.shapes[0].keys || [], g2 = G.shapes[6]?.keys || [], bob = C.shapes[0].keys || [];
    const gk = (kk) => kk.length ? kk.map((k) => ({ t: k.t, ...(k.x != null ? { x: k.x } : {}), ...(k.alpha != null ? { alpha: k.alpha * .9 } : {}), y: 160 })) : [{ t: 0, x: 90, y: 160, alpha: 0 }];
    return edit(s2, { replace: {
      ghosts: [{ id: "ghostA", kind: "image", sprite: spr, keys: gk(g1), area: [10, 96, 110, 128] }, { id: "ghostB", kind: "image", sprite: spr, keys: gk(g2), area: [60, 96, 110, 128] }],
      crystal: { id: "crystal", kind: "image", sprite: spr, keys: bob.length ? bob.map((k) => ({ t: k.t, x: 90, y: k.y ?? 160 })) : [{ t: 0, x: 90, y: 160 }], area: [50, 96, 80, 128] } },
      after: { cave: [smokeOf(calm, "psi", [30, 200, 120, 50], { scale: [36, 12], ramp: ["bg1", "bg2", "cr0"], threshold: .6, edge: .06, light: [0, -1], lit: .5, value: .2, speed: [0, -2], warpSpeed: [1, -1], seed: 551 })] } });
  } });
}

// ------------------------------------------------------------------ the Void Walker (pass 4, Tim 2026-12-31)
// A horizontal stasis pod in a dark vault: a glass top with the Walker lying inside, hulking in its violet-black robe (as the game
// draws it, void-walker in monster-render.ts), boots up, gauntlets folded on its chest; a console of dials and blinking lights
// along the front below the glass; the head end sealed in a heavy metal cap, thick cables and conduit climbing out of it into the
// dark, vapour wisping from its seals. The camera pushes slowly from the feet to the cap, where violet leaks from the seam.
const VW_PAL = f({
  ink: "#040408", bg0: "#07070e", bg1: "#0e0e1a", bg2: "#181a2a", bg3: "#262a3e",
  mt0: "#0b0c14", mt1: "#181b26", mt2: "#2a2f3e", mt3: "#454c60", mt4: "#767f96", mt5: "#b4bccc",
  gl0: "#0e2a38", gl1: "#1a5a70", gl2: "#4ab8d0", gl3: "#bdf4ff",
  vi0: "#24103a", vi1: "#4e2680", vi2: "#8c52d6", vi3: "#d4acff",
  bd0: "#0c0816", bd1: "#191028", bd2: "#2a1c42", bd3: "#3e2c5c",
  am: "#ffb040", rl: "#ff4a4a", gn: "#5aff8a", tx: "#f4f0ff",
});
const VW = f({ W: 180, H: 600, x: 84, head: 124 }); // the pod runs down the frame: its cap at the top, the Walker's feet at the bottom
const VW_MATS = f({
  robe: { ramp: ["ink", "bd0", "bd1", "bd2", "bd3", "vi1"], tex: "fur", texK: .5, rim: "gl2" },
  fold: { ramp: ["ink", "bd0", "bd1", "bd2", "bd3"], tex: "fur", rim: "vi1" },
  boot: { ramp: ["ink", "mt0", "mt1", "mt2", "mt3", "mt4"], tex: "metal", spec: 0, glint: "gl3", rim: "mt4" },
  trim: { ramp: ["vi0", "vi1", "vi2", "vi3"], emit: .55 },
  void: { ramp: ["vi1", "vi2", "vi3"], emit: .9 },
  steel: { ramp: ["ink", "mt0", "mt1", "mt2", "mt3", "mt4"], tex: "metal", texK: .8, spec: .012, glint: "mt5", rim: "gl2" },
  capPlate: { ramp: ["ink", "mt0", "mt1", "mt2", "mt3"], tex: "stone", texK: .9, spec: .004, glint: "mt4", rim: "gl2" },
  bright: { ramp: ["mt2", "mt3", "mt4", "mt5"], spec: .03, glint: "gl3", rim: "gl3" },
  panel: { ramp: ["ink", "mt0", "mt1", "mt2"], tex: "metal" },
  bed: { ramp: ["ink", "gl0", "gl0", "gl1"], tex: "plate", texK: 1.2 },
  cable: { ramp: ["ink", "mt0", "mt1", "mt2"], tex: "plate", texK: 1.4, rim: "gl1" },
  dial: { ramp: ["gl0", "gl1", "gl2"], emit: .5, spec: .1, glint: "gl3" },
});
// The Walker lying on its back seen from above: head (under the cap) at y 0, feet at y 390; x 0 its middle; z up out of the bed.
function vwBodyParts(o) {
  const B = kit(o, 1), { c, e, box } = B;
  // the hood running into the cap, violet leaking from under it; the great shoulders, the chest, the belly, the hips, one
  // continuous robed mass
  e([0, 16, 11], [18, 22, 12], "robe"); e([0, 6, 19], [9, 7, 4], "void");
  B.c([0, 48, 4], [0, 92, 4], [31, 29], "robe"); B.c([0, 92, 4], [0, 140, 4], [29, 25], "robe"); B.c([0, 140, 4], [0, 186, 3], [25, 27], "robe"); B.c([0, 186, 3], [0, 250, 2], [27, 23], "robe");
  for (const d of [-1, 1]) { e([d * 28, 52, 16], [10, 12, 9], "fold", d * .3); c([d * 28, 56, 15], [d * 27, 106, 17], [8, 7], "robe"); }
  // the forearms crossed on its chest, the steel gauntlets with their violet cuffs
  for (const d of [-1, 1]) { c([d * 27, 108, 19], [-d * 6, 96 - d * 4, 24], [6.6, 6], "robe"); c([d * 13, 102 - d * 2, 25], [d * 11, 103 - d * 2, 25], [6.4, 6.4], "trim");
    e([-d * 9, 94 - d * 4, 27], [6.6, 7.8, 5], "boot"); for (let k = 0; k < 3; k++) c([-d * (6 + k * 3), 88 - d * 4, 30], [-d * (5 + k * 3), 82 - d * 4, 30], [1.2, 1], "boot"); }
  for (let k = 0; k < 5; k++) c([-18 + k * 9, 124, 25], [-16 + k * 8, 150, 25], [.9, .7], "fold");
  box([0, 152, 26.4], [21, 2.4, 1.4], "steel", 0, .6); box([0, 152, 28], [3.4, 3.4, 1], "trim", 0, .4);
  for (const d of [-1, 1]) c([d * 11, 236, 10], [d * 10, 352, 10], [10.5, 9], "robe");
  for (let k = 0; k < 6; k++) c([-20 + k * 8, 166, 24], [-22 + k * 9, 254, 21], [.9, .7], "fold");
  c([0, 160, 25.4], [0, 262, 22.6], [.7, .7], "trim"); c([-24, 262, 14], [24, 262, 14], [.8, .8], "trim");
  // pass 5: drapery. Long folds run down the robe from the shoulders and the belt, each a raised ridge meandering a little, so
  // the troughs between them fall into shadow; folds bunch under the crossed arms and pool over the legs; the hem breaks over
  // the boots
  const surf = (x, y) => { const R2 = y < 250 ? (y < 140 ? 29 : 26) : 11; return Math.sqrt(Math.max(0, R2 * R2 - x * x)); };
  for (let k = 0; k < 9; k++) { const x0 = -24 + k * 6, y0 = 56 + (k % 3) * 10, y1 = 236 + (k % 2) * 10, n = 7, pts = []; for (let i = 0; i <= n; i++) { const y = y0 + (y1 - y0) * i / n; pts.push([x0 * (1 - .12 * i / n) + Math.sin(i * 1.3 + k * 2.1) * 2, y]); }
    for (let i = 0; i < n; i++) { const [xa, ya] = pts[i], [xb, yb] = pts[i + 1], env = (t) => Math.sin(Math.PI * Math.min(1, Math.max(0, t))) ** .6, ra = .4 + 2.6 * env(i / n), rb = .4 + 2.6 * env((i + 1) / n); if (ya > 100 && ya < 140 && Math.abs(xa) < 18) continue;
      c([xa, ya, 4 + surf(xa, ya) - ra * .5], [xb, yb, 4 + surf(xb, yb) - rb * .5], [ra, rb], k % 2 ? "robe" : "fold"); } }
  for (let k = 0; k < 2; k++) { const y = 126 + k * 9; c([-20, y, 4 + surf(20, y) - 1.4], [0, y + 4 + k, 31 - 1.4], [2, 2.4], "fold"); c([0, y + 4 + k, 31 - 1.4], [20, y, 4 + surf(20, y) - 1.4], [2.4, 2], "fold"); }
  for (const d of [-1, 1]) for (const [dx, y0, y1] of [[-5, 246, 330], [1, 262, 348], [6, 250, 320]]) { const x = d * 11 + dx; c([x, y0, 4 + surf(dx, 300) - .6], [x + d * 1.5, (y0 + y1) / 2, 4 + surf(dx * .9, 300) - 1.2], [.5, 2], "fold"); c([x + d * 1.5, (y0 + y1) / 2, 4 + surf(dx * .9, 300) - 1.2], [x + d, y1, 4 + surf(dx, 300) - .6], [2, .5], "fold"); }
  for (const d of [-1, 1]) { e([d * 11, 364, 13], [9, 13, 10], "boot"); e([d * 12, 380, 18], [7.5, 8, 9], "boot"); c([d * 12, 374, 26], [d * 12, 386, 26], [1.6, 1], "bright"); }
  return B.P;
}
// The pod round it: the padded bed, the rails, the console of dials along its right side.
function vwPodParts(o) {
  const B = kit(o, 1), { e, box } = B;
  box([0, 210, -4], [44, 226, 3], "bed", 0, 2);
  for (const d of [-1, 1]) { box([d * 49, 210, 8], [5.5, 230, 7], "steel", 0, 2); box([d * 49, 210, 15.4], [2, 226, 1], "bright", 0, .6); }
  box([0, 442, 8], [54, 6, 7], "steel", 0, 2); box([0, 442, 15.4], [50, 2, 1], "bright", 0, .6);
  box([65, 212, 4], [9, 224, 4], "panel", 0, 1.4);
  for (let k = 0; k < 11; k++) { const y = 20 + k * 40; e([65, y, 9], [4.6, 4.6, 1.6], "dial"); box([65, y + 10, 8.4], [5, 1.4, .5], "steel", 0, .3); }
  for (const y of [-2, 140, 290, 438]) for (const d of [-1, 1]) e([d * 49, y, 16], [2.4, 2.4, 2], "bright");
  return B.P;
}
// The cap sealed over the head end, banded and bolted, cables and conduit climbing out of it to the top of the frame.
function vwCapParts(o) {
  const B = kit(o, 1), { c, e, box, chain } = B;
  for (const [x0, z, r, pts] of [[-20, 6, 7, [[-40, -60], [-64, -100], [-70, -150]]], [-6, 10, 8.5, [[-6, -70], [6, -110], [0, -150]]], [10, 8, 6, [[22, -60], [44, -96], [52, -150]]], [26, 4, 5, [[48, -40], [80, -60], [100, -70]]]])
    chain([[x0, -20], ...pts], r, r * .9, "cable", z, z - 2);
  box([-46, -60, 2], [4, 70, 4], "steel", 0, 1); for (let k = 0; k < 4; k++) box([-46, -110 + k * 30, 5], [6, 2, 5], "bright", 0, .6);
  e([0, 14, 26], [50, 40, 26], "capPlate");
  // pass 5: the cap is plated, not one sheen: overlapping riveted plates, vent slots and a seam weld break up the dome
  for (let k = 0; k < 6; k++) { const a = -2.6 + k * .9, px = Math.cos(a) * 30, py = 14 + Math.sin(a) * 24; box([px, py, 40 - Math.hypot(px, py - 14) * .25], [10, 7, 3], "steel", a + 1.57, 1.6);
    for (const t of [-1, 1]) e([px + Math.cos(a + 1.57) * 7 * t, py + Math.sin(a + 1.57) * 7 * t, 43 - Math.hypot(px, py - 14) * .25], [1, 1, .8], "bright"); }
  for (let k = 0; k < 5; k++) box([-20 + k * 4, 40, 34], [1, 4, 1.4], "panel", 0, .3);
  c([-44, 14, 30], [44, 14, 30], [1.2, 1.2], "panel");
  for (const dy of [-18, 4, 26]) box([0, 14 + dy, 46 - Math.abs(dy - 4) * .35], [44 - Math.abs(dy - 4) * .6, 2.6, 4], "bright", 0, 1);
  for (let k = 0; k < 10; k++) { const a = k / 10 * TAU; e([Math.cos(a) * 38, 14 + Math.sin(a) * 30, 40], [2, 2, 1.6], "bright"); }
  box([0, 54, 18], [52, 4, 10], "bright", 0, 1.4);
  box([12, 6, 50], [9, 7, 2], "panel", 0, 1); e([8, 6, 52.4], [2, 2, 1], "void"); e([16, 6, 52.4], [1.4, 1.4, 1], "dial");
  return B.P;
}
// Paint parts taller than one painting in bands (each within PAINT's limits) and stamp them into a grid; `make(origin)` builds
// the parts for a band's origin.
function* paintTall(out, W, H, make, w, h, ox, oy, o) {
  const band = Math.min(320, Math.floor(220 * 220 / w));
  for (let y0 = 0; y0 < h; y0 += band) { const bh = Math.min(band, h - y0); stampBody(out, W, H, paintBody(make([w / 2, -y0]), { ...o, w, h: bh }), ox, oy + y0); yield; }
}
function* voidStory(seq, calm) {
  const { W, H, x, head } = VW, g = blank(W, H);
  // the vault floor: deck plates and grating, pipes along it, a cold pool of light round the pod
  const lit = [{ x, y: 330, r: 220, sx: .7, sy: 1.4, k: .25 }];
  paintPlanks(g, W, H, [[0, 0], [W, 0], [W, H], [0, H]], ["ink", "bg0", "bg1", "bg2", "bg3"], { pw: 30, value: .2, gain: .35, seed: 5610, light: lit });
  for (let y = 0; y < H; y += 40) for (let xx = 0; xx < W; xx++) if (g[y * W + xx]) g[y * W + xx] = "ink";
  for (const px of [8, 16, 166]) paintPlanks(g, W, H, [[px, 0], [px + 5, 0], [px + 5, H], [px, H]], ["ink", "mt0", "mt1", "mt2"], { pw: 5, value: .35, seed: 5611 + px, rim: "gl1", rimDir: [-1, 0] });
  yield;
  const lightB = { key: [-.55, -.45, .7], keyK: 1, amb: .02, fill: .1, wrap: .1, gamma: 1.6, rim: [0, -1], rimK: 1.2, outline: "ink", rough: .05, line: 5 };
  const podG = blank(W, H); yield* paintTall(podG, W, H, (q) => vwPodParts(q), 150, 470, x - 75, head - 14, { mats: VW_MATS, light: lightB, seed: 5621 });
  const bodyG = blank(W, H); yield* paintTall(bodyG, W, H, (q) => vwBodyParts(q), 80, 400, x - 40, head, { mats: VW_MATS, light: lightB, seed: 5620 });
  const capG = blank(W, H); stampBody(capG, W, H, paintBody(vwCapParts([90, 170]), { w: 180, h: 240, mats: VW_MATS, light: lightB, seed: 5622 }), x - 90, head - 170); yield;
  // the glass: its lit rim and long streaks of reflection; the console's blinking lights
  const [gx0, gx1, gy0, gy1] = [x - 43, x + 43, head + 50, head + 430];
  const glass = [{ shape: "poly", points: [[gx0, gy0], [gx0, gy1], [gx1, gy1], [gx1, gy0]], open: true, stroke: "gl2" },
    ...[[gy0 + 30, 40], [gy0 + 150, 26], [gy0 + 250, 50]].map(([y, l]) => ({ shape: "poly", points: [[gx0 + 4, y], [gx0 + 12, y], [gx1 - 4, y + l], [gx1 - 12, y + l]], fill: "gl1", alpha: .45 }))];
  const LCOL = ["am", "gn", "rl", "gn", "am"], lights = Array.from({ length: 22 }, (_, i) => { const y = head + 26 + i * 20, on = (k) => ((i * 5 + k * 3) % 7) > 2;
    return { shape: "poly", points: [[0, 0], [1, 0], [1, 2], [0, 2]], x: x + 72, y, fill: LCOL[i % 5], keys: calm ? [{ t: 0, alpha: 1 }] : Array.from({ length: 20 }, (_, k) => [{ t: k * .5 + (i % 3) * .13, alpha: on(k) ? 1 : 0 }, { t: k * .5 + (i % 3) * .13 + .02, alpha: on(k) ? 1 : 0 }]).flat() }; });
  const plane = (id, area, shapes) => ({ id, kind: "vector", area, view: { x: 0, y: 0, scale: 1, squash: 1, up: 0 }, shapes });
  const sc = { id: "vwVault", w: W, h: H, period: 8, still: .3, seed: 5630, palette: VW_PAL, layers: [
    gridSprite("vault", g, W, H),
    gridSprite("pod", podG, W, H),
    gridSprite("body", bodyG, W, H),
    { kind: "glow", x, y: head + 230, r: 240, squash: .3, tint: "gl2", amounts: [.08, .16], into: ["bd0", "bd1", "bd2", "bd3", "vi1", "mt1", "mt2", "mt3", "gl0", "gl1", "gl2"], only: ["body", "pod"], falloff: 1.1 },
    plane("glass", [gx0 - 1, gy0 - 1, 88, 382], glass),
    plane("lights", [x + 70, head + 20, 6, 450], lights),
    gridSprite("cap", capG, W, H),
    { kind: "glow", x, y: head + 52, r: 40, squash: 1.6, tint: "vi2", amounts: [.15, .3], into: ["mt1", "mt2", "mt3", "bd2", "bd3", "vi1", "vi2", "gl1"], only: ["cap", "body", "pod"], falloff: 1.2, ...(calm ? {} : { pulse: .3, pulseK: 1 }) },
    smokeOf(calm, "vapour", [10, 10, W - 20, head + 70], { scale: [26, 22], ramp: ["mt1", "mt2", "gl1", "gl2"], threshold: .66, edge: .06, profile: [0, .5, 1], light: [-.3, -1], lit: .6, speed: [3, -4], warpSpeed: [1, -2], seed: 5633 }),
    { kind: "particles", area: [20, 0, 140, H], count: calm ? 0 : 30, drift: [6, -30], wobble: 2, ramp: ["gl1", "gl2", "gl3"], cycles: 1, spread: 2, seed: 5635 },
  ] };
  const T = 9600, title = seq.title;
  return seqOf("voidWalker", title, { vault: sc }, [{ scene: "vault", duration: T, transition: { kind: "fade", duration: 1000 }, camera: calm ? { from: [0, 110], to: [0, 110] } : { from: [0, 280], to: [0, 0], at: [500, 8400] }, key: calm ? 2000 : 6400, captions: [nameCaption(title, [6600, T], 300)] }]);
}

// ------------------------------------------------------------------ the Little Keel's fireworks, painted
// Each shell blooms, trails and fades as painted frames (pass 2; Tim: "painterly bursts", not rings of dots): a hot core
// and a soft halo, then streaks flung out from the centre, each bright at its head and dimming down its trail, drooping
// as they fall, the last embers guttering out. Two image layers take the shells in turn (warm and cool), keyed on the
// story clock; under reduced motion two of them hang as still, soft glows.
const KEEL_SHELLS = f([[44, 70, 1.2, 22], [136, 56, 2.0, 26], [90, 40, 2.9, 22], [52, 104, 3.7, 18], [128, 96, 4.4, 22], [86, 64, 5.2, 30], [40, 50, 6.1, 20]]); // [x, y, t, radius]
const SHELL_RAMPS = f({ warm: ["pn", "jt0", "fw0", "fw1", "jt1"], cool: ["st0", "ld0", "fw2", "fw3", "st2"] });
const SHELL_STAGES = f([.08, .28, .55, .8, 1]); // the frames' ages through a shell's life
const SHELL = f({ w: 84, h: 92, cx: 42, cy: 40, sparks: 30, r: 30, life: 1.3 });
function shellFrame(age, ramp, seed) {
  const { w, h, cx, cy, sparks, r } = SHELL, grid = new Int16Array(w * h).fill(-1), names = ramp.slice(), put = (x, y, lv) => { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= w || y >= h || lv < 0) return; const p = y * w + x; if (grid[p] < lv) grid[p] = Math.min(4, lv); };
  const fade = age < .3 ? 0 : (age - .3) / .7, R = r * (1 - Math.pow(1 - Math.min(1, age * 1.6), 2)), drop = age * age * 16;
  // the halo: a soft dithered bloom round the centre while the shell is young
  if (age < .6) { const hr = R * .9 + 4; for (let y = -hr; y <= hr; y++) for (let x = -hr; x <= hr; x++) { const d = Math.hypot(x, y) / hr; if (d > 1) continue; const k = (1 - d) * (1 - age / .6) * .9, bx = ((x + cx) & 3) + ((y + cy) & 3) * 4; if (k > [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5][bx] / 16 + .1) put(cx + x, cy + y, 0); } }
  for (let i = 0; i < sparks; i++) {
    const a = i / sparks * Math.PI * 2 + (vnoise(i, 1.5, seed) - .5) * .3, sp = .7 + vnoise(i, 3.5, seed) * .45, L = Math.max(2, R * sp * (.55 - fade * .25));
    const hx = cx + Math.cos(a) * R * sp, hy = cy + Math.sin(a) * R * sp + drop * sp;
    // the trail, from the head back toward the centre, dimming; it curves down as the spark falls
    const n = Math.ceil(L * 1.4);
    for (let k = 0; k <= n; k++) { const u = k / n, x = hx - Math.cos(a) * L * u, y = hy - Math.sin(a) * L * u - drop * sp * u * .6; const lv = Math.round(4 - fade * 2.2 - u * 3.2 - (vnoise(i, k * .7, seed + 3) > .8 ? 1 : 0)); if (age > .9 && (k + i) % 2) continue; put(x, y, lv); }
    put(hx, hy, Math.round(4 - fade * 1.6)); if (age < .5) { put(hx + 1, hy, 3); put(hx, hy + 1, 3); }
  }
  if (age < .3) for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) if (Math.abs(x) + Math.abs(y) <= 2) put(cx + x, cy + y, 4 - (Math.abs(x) + Math.abs(y) > 1 ? 1 : 0));
  return { w, h, grid, names };
}
function* keelFireworks(seq, calm) {
  const q = yield* littleKeelStrider(seq, calm);
  const spr = {};
  for (const [tone, ramp] of Object.entries(SHELL_RAMPS)) { const fr = {}; for (let k = 0; k < SHELL_STAGES.length; k++) { if (calm && k !== 2) continue; fr[`b${k}`] = [shellFrame(SHELL_STAGES[k], ramp, tone === "warm" ? 71 : 73)]; yield; } spr[tone] = bodyActor((x) => x, fr, [SHELL.cx, SHELL.cy]); }
  const lane = (odd) => { if (calm) { const [x, y] = odd ? [128, 70] : [52, 60]; return [{ t: 0, x, y, alpha: .55, pose: "b2" }]; }
    const K = [{ t: 0, x: 0, y: 0, alpha: 0, pose: "b0" }];
    KEEL_SHELLS.forEach(([x, y, t], i) => { if ((i % 2 === 1) !== odd) return; K.push({ t: t - .002, alpha: 0 }, { t, x, y, alpha: 1, pose: "b0" });
      SHELL_STAGES.slice(1).forEach((age, k) => K.push({ t: +(t + SHELL_STAGES[k] * SHELL.life + .08).toFixed(3), pose: `b${k + 1}` }));
      K.push({ t: +(t + SHELL.life - .05).toFixed(3), alpha: 1 }, { t: +(t + SHELL.life + .25).toFixed(3), alpha: 0 }); });
    return K.sort((a, b) => a.t - b.t); };
  const scenes = { ...q.scenes }, sc = scenes.night, L = layerOf(sc, "bursts");
  const rockets = { ...L, shapes: (L.shapes || []).filter((s) => !s.dots) };
  scenes.night = edit(sc, { replace: { bursts: [rockets, { id: "shellsA", kind: "image", sprite: spr.warm, fps: 1, keys: lane(false), area: [0, 0, 180, 170] }, { id: "shellsB", kind: "image", sprite: spr.cool, fps: 1, keys: lane(true), area: [0, 0, 180, 170] }] } });
  return { ...q, scenes };
}

// ------------------------------------------------------------------ the Lynx Engine's foundry arms, painted
// The two brass robot arms that build the Engine (pass 2: no flat bars): a riveted pedestal, a steel shoulder, a heavy
// brass upper arm and forearm as lit cylinders with their pistons, a welding head glowing at the tip. Each key pose of
// the flat arms is painted once; the arm snaps from pose to pose like the machine it is.
const ARM_MATS = f({
  brass: { ramp: ["ink", "ra0", "br1", "ra1", "ra2", "br3"], tex: "metal", texK: .7, spec: .05, glint: "sp", rim: "fu2" },
  steel: { ramp: ["ink", "sl0", "sl1", "sl2", "sl3", "si1"], tex: "metal", spec: .1, glint: "sp", rim: "fu2" },
  piston: { ramp: ["sl1", "si0", "si1", "qw"], spec: .2, glint: "qw" },
  torch: { ramp: ["fu2", "fu3", "sp"], emit: .9 },
});
function armParts([a, b], O, l1 = 46, l2 = 40) {
  const P = [], c = (p, q, r, m) => P.push({ k: "cap", a: [p[0] + O[0], p[1] + O[1], p[2] ?? 0], b: [q[0] + O[0], q[1] + O[1], q[2] ?? 0], r, m }), e = (q, r, m) => P.push({ k: "ell", c: [q[0] + O[0], q[1] + O[1], q[2] ?? 0], r, m, rot: 0 });
  P.push({ k: "box", c: [O[0], O[1] + 4, -2], s: [10, 5, 6], m: "steel", rot: 0, bev: 2 });
  const el = [Math.cos(a) * l1, Math.sin(a) * l1], tp = [el[0] + Math.cos(a + b) * l2, el[1] + Math.sin(a + b) * l2];
  c([0, 0, 2], [el[0], el[1], 2], [4.2, 3.4], "brass"); c([Math.cos(a) * 8 + 3, Math.sin(a) * 8 + 3, 7], [Math.cos(a) * 34 + 2, Math.sin(a) * 34 + 2, 7], [1.2, 1.2], "piston");
  c([el[0], el[1], 4], [tp[0], tp[1], 4], [3.2, 2.4], "brass");
  e([0, 0, 6], [5, 5, 4], "steel"); e([el[0], el[1], 7], [3.8, 3.8, 3], "steel");
  const dx = Math.cos(a + b), dy = Math.sin(a + b); c([tp[0], tp[1], 6], [tp[0] + dx * 6, tp[1] + dy * 6, 6], [2.4, 1.2], "steel"); e([tp[0] + dx * 7, tp[1] + dy * 7, 8], [1.6, 1.6, 1.2], "torch");
  return P;
}
function* engineUpgrade2(seq, calm, base) {
  const out = yield* base(seq, calm), scenes = { ...out.scenes }, sc = scenes.foundry; if (!sc) return out;
  const L = layerOf(sc, "arms"), shapes = L.shapes;
  // read each arm's key poses back from its flat segments (shoulder rot, then the forearm's rot less the shoulder's)
  const armOf = (k) => { const s1 = shapes[k * 5 + 1], s2 = shapes[k * 5 + 2], base0 = shapes[k * 5], k1 = s1.keys?.length ? s1.keys : [{ t: 0, rot: s1.rot ?? 0 }], k2 = s2.keys?.length ? s2.keys : [{ t: 0, rot: s2.rot ?? 0 }];
    return { x: base0.x, y: base0.y, poses: k1.map((q, i) => [q.t, q.rot, (k2[i]?.rot ?? 0) - q.rot]) }; };
  const light = backlight([0, -1], [.1, .2, .8], { keyK: .6, rough: .1, line: 4 }), layers = [];
  for (const [k, O] of [[0, [14, 100]], [1, [96, 100]]]) {
    const A = armOf(k), fr = {};
    for (let i = 0; i < A.poses.length && i < 14; i++) { fr[`p${i}`] = [paintBody(armParts(A.poses[i].slice(1), O), { w: 110, h: 130, mats: ARM_MATS, light, seed: 5701 + k })]; yield; }
    const K = A.poses.slice(0, 14).map(([t], i) => ({ t: Math.max(0, t - .08), pose: `p${i}` })); K[0] = { ...K[0], t: 0, x: A.x, y: A.y };
    layers.push({ id: `arm${k}`, kind: "image", sprite: bodyActor((x) => x, fr, O), keys: K, area: k ? [60, 120, 120, 140] : [0, 120, 120, 140] });
  }
  const rest = { ...L, shapes: shapes.slice(10) };
  scenes.foundry = edit(sc, { replace: { arms: [...layers, rest] } });
  return { ...out, scenes };
}

// ------------------------------------------------------------------ the Hodback's wall, painted
// The three blocks it lays (pass 2: no flat grey rectangles): dressed stone, lit along their tops by the low sun, their
// joints dark; the wall rises a block at a time as the flat one did.
const WALL_MATS = f({ stone: { ramp: ["ink", "st0", "st0", "st1", "st1"], tex: "stone", texK: 1.2, rim: "sk5" }, mortar: { ramp: ["ink", "st0", "st0"], tex: "stone" } });
function wallParts(n) {
  const P = [];
  for (let k = 0; k < n; k++) { const x = 9 + k * 13; P.push({ k: "box", c: [x, 14, 0], s: [6.4, 11.6, 4], m: "stone", rot: (k - 1) * .015, bev: 1.6 });
    [7, 15].forEach((y) => P.push({ k: "box", c: [x, y + 2, 4.2], s: [5.8, .5, .4], m: "mortar", rot: 0, bev: .2 })); }
  return P;
}
function* hodWall(seq, calm) {
  const out = yield* UPGRADES_3.hodback(seq, calm), scenes = { ...out.scenes };
  const light = backlight([.6, -.8], [.5, -.6, .5], { keyK: .6, rough: .2, line: 4 }), fr = {};
  for (let n = 0; n <= 3; n++) { if (calm && n < 3) continue; fr[`w${n}`] = [paintBody(wallParts(n), { w: 44, h: 28, mats: WALL_MATS, light, seed: 5801 })]; yield; }
  const spr = bodyActor((x) => x, fr, [2, 26]);
  for (const [name, sc] of Object.entries(scenes)) { const L = layerOf(sc, "wall"); if (!L) continue;
    const sh = L.shapes, on = (q) => (q.keys || []).find((k) => k.scale > 0)?.t ?? 0;
    const K = calm ? [{ t: 0, x: 107, y: 364, pose: "w3" }] : [{ t: 0, x: 107, y: 364, pose: "w0" }, ...sh.map((q, k) => ({ t: on(q), pose: `w${k + 1}` }))];
    scenes[name] = edit(sc, { replace: { wall: { id: "wall", kind: "image", sprite: spr, keys: K, area: L.area } } }); }
  return { ...out, scenes };
}

// ------------------------------------------------------------------ pass 3: every shot breathes
// The art bible's living motion: mist, smoke and cloud always drifting, in layers at different speeds. Scenes that had
// only one low haze get a second, higher layer: clouds crossing the sky, steam in a hall, mist under a canopy.
// [scene, after layer, area, ramp, { scale, threshold, speed }]
const FINISH = f({
  gnomon: [["plain", "sky", [0, 40, 180, 110], ["sk1", "sk2", "sk3", "sk4"], { scale: [60, 12], threshold: .6, speed: [2, 0] }]],
  lodestarKeel: [["valley", "sky", [0, 44, 180, 64], ["sk1", "sk2", "sk3"], { scale: [60, 12], threshold: .58, speed: [1, 0] }]],
  ankylo: [["gorge", "walls", [0, 60, 180, 120], ["sk1", "sk2", "sk3"], { scale: [50, 18], threshold: .6, speed: [1, 0] }]],
  sunTitan: [["dunes", "stars", [0, 64, 180, 44], ["sk1", "sk2", "sk3"], { scale: [70, 12], threshold: .6, speed: [2, 0] }]],
  earthApato: [["dawn", "glow", [0, 30, 180, 100], ["sk1", "sk2", "sk3", "sk4"], { scale: [60, 14], threshold: .58, speed: [2, 0] }]],
  pachy: [["ridge", "glow", [0, 40, 180, 100], ["sk1", "sk2", "sk3", "sk4"], { scale: [60, 14], threshold: .58, speed: [2, 0] }]],
  gnashmane: [["wood", "back", [0, 100, 180, 90], ["sk1", "sk2", "mi"], { scale: [44, 14], threshold: .58, speed: [2, 0] }], ["gullet", "gums", [0, 130, 180, 110], ["mo0", "mo1", "gm0"], { scale: [30, 20], threshold: .62, speed: [0, -4] }]],
  stalker: [["wood", "farTrees", [0, 80, 200, 110], ["sk1", "sk2", "mi"], { scale: [50, 16], threshold: .58, speed: [1, 0] }]],
  littleKeel: [["night", "stars", [0, 20, 180, 90], ["sk1", "sk2", "sk3"], { scale: [64, 12], threshold: .6, speed: [2, 0] }]],
  triceratops: [["fern", "far2", [0, 150, 180, 80], ["g2", "g3", "g4"], { scale: [44, 12], threshold: .6, speed: [2, 0] }]],
});
// One art director's palette: the outliers pulled into the set's dusk-and-backlight language.
const FINISH_PALETTE = f({
  earthApato: { dawn: { sk0: "#0c1428", sk1: "#1e2a4a", sk2: "#4a3a5a", sk3: "#a0604a", sk4: "#e8a060", pu0: "#1a1e34", pu1: "#4a3c58", pu2: "#b07a5a", sl: "#f0c080" } },
});
const finish = (id, make) => function* (seq, calm) {
  const out = yield* make(seq, calm), scenes = { ...out.scenes };
  for (const [name, pal] of Object.entries(FINISH_PALETTE[id] || {})) if (scenes[name]) scenes[name] = { ...scenes[name], palette: { ...scenes[name].palette, ...pal } };
  (FINISH[id] || []).forEach(([name, after, area, ramp, o], k) => { const sc = scenes[name], at = sc ? sc.layers.findIndex((L) => (L.id || L.kind) === after) : -1; if (at < 0) return;
    const layers = sc.layers.slice(); layers.splice(at + 1, 0, smokeOf(calm, `breath${k}`, area, { ramp, profile: [0, .5, 1], light: [0, -1], lit: .5, seed: 600 + k, fps: 8, ...o })); scenes[name] = { ...sc, layers }; });
  return { ...out, scenes };
};
const PASS2 = { machineQueen: queenStory, kingCobra: cobraStory, mimicEye: mimicStory, unfolder: unfStory, belfry: belfryUpgrade, gnomon: gnomonUpgrade, errata: errataUpgrade, stormwheel: stormUpgrade, sidelong: sideStory, nanobotKnight: knightStory, psychicCrystal: crystalUpgrade, voidWalker: voidStory, littleKeel: keelFireworks, hodback: hodWall, lynxEngine: (seq, calm) => engineUpgrade2(seq, calm, UPGRADES_3.lynxEngine) };
export const CAPTURE_UPGRADES_4 = f(Object.fromEntries([...new Set([...Object.keys(PASS2), ...Object.keys(FINISH), ...Object.keys(FINISH_PALETTE)])].map((id) => { const make = PASS2[id] || UPGRADES_3[id]; return [id, FINISH[id] || FINISH_PALETTE[id] ? finish(id, make) : make]; })));
