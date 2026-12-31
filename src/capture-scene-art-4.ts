// Capture scenes, pass 2 (Tim, 2026-12-31; docs/art-bible.md): the creatures that were still flat vectors, painted with
// the painter (capture-scene-paint.ts) as lit, textured volumes faithful to their Standard View models, in the backlit,
// misted staging of capture-scene-art-3.ts. Each is an upgrade of the flat scene of the same id (capture-scene-art-2.ts):
// its story, shots and captions stay; its rock is faceted, its mist wisps, and its creature is painted.
//
// Bounded like the rest: every painting at most PAINT.maxArea pixels, a creature at most PAINT.maxFrames frames, each
// painted once while play is calm (a generator, yielding between paintings). Deterministic: constants and value noise.
import { paintBody, bodyActor, backlight } from "./capture-scene-paint.ts";
import { rig, edit, upgrade, autoScene, vecKeys, layerOf, smokeOf, littleKeelStrider, CAPTURE_UPGRADES as UPGRADES_3 } from "./capture-scene-art-3.ts";
import { vnoise } from "./pixel-scene.ts";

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

// ------------------------------------------------------------------ the Machine Queen
// As the game draws her (machine-queen render): a tall, thin, bone-white and blood-red automaton; a narrow porcelain skull
// crowned with a fan of white spikes before a red halo, a ribcage of white bars over red sinew, long red limbs ending in
// white claws, a segmented red tail barbed with white spines. Backlit by the red furnace of her hall.
const QUEEN_COLS = f({ qp3: "#fffaf4", qr3: "#e8343a", qe: "#ff6a4a" });
const QUEEN_MATS = f({
  sinew: { ramp: ["ink", "sn0", "sn1", "sn2", "qr3"], tex: "gore", texK: .7, rim: "rd2", spec: .02, glint: "qe" },
  bone: { ramp: ["mt1", "po0", "po1", "po2", "qp3"], tex: "plate", texK: .5, spec: .05, glint: "qp3", rim: "rd2" },
  spike: { ramp: ["po0", "po1", "po2", "qp3"], spec: .08, glint: "qp3", rim: "rd2" },
  halo: { ramp: ["sn2", "qr3", "rd2", "qe"], emit: .6, rim: "qe" },
  eye: { ramp: ["qe", "qe", "qp3"], emit: .95 },
});
function queenParts(lift = 0) {
  const B = kit([60, 218], 1.45), { c, e, box, chain } = B;
  // the tail, behind: down and out to the left, barbed with white spines
  const tail = [[-4, -50], [-14, -42], [-22, -30], [-26, -16], [-22, -4], [-14, 0]];
  chain(tail, 2.8, 1, "sinew", -6, -10);
  tail.slice(1).forEach(([x, y], i) => c([x, y, -4], [x - 4 + i, y - 5, -6], [1.1, .2], "spike"));
  // the legs: long, red, white knee plates
  for (const d of [-1, 1]) { const z = d * 2; c([d * 5, -50, z], [d * 6, -26, z], [3.4, 2.6], "sinew"); c([d * 6, -26, z], [d * 8, -1, z], [2.6, 1.8], "sinew");
    box([d * 6, -30, z + 3], [2.6, 5, 1.4], "bone", d * .06, .8); e([d * 9, -1, z + 1], [3.6, 1.4, 2], "bone"); }
  e([0, -50, 0], [9, 5.5, 5], "sinew");
  // the torso: sinew, the white ribcage bars over it, the spine-plates at the waist
  e([0, -72, 0], [9.5, 22, 7], "sinew");
  for (let i = 0; i < 5; i++) box([0, -58 - i * 8, 6], [9 - Math.abs(i - 2.5) * .5, 1.9, 1.6], "bone", 0, .9);
  // the arms, raised a little as she wakes: red bone, white claws
  for (const d of [-1, 1]) { const el = [d * 20, -72 - lift * 6], wr = [d * 22, -48 - lift * 10];
    e([d * 10, -91, 2], [4, 3.6, 3], "sinew"); c([d * 10, -91, 2], [el[0], el[1], 3], [2.4, 2], "sinew"); c([el[0], el[1], 3], [wr[0], wr[1], 4], [2, 1.6], "sinew");
    for (let j = 0; j < 3; j++) c([wr[0], wr[1], 5], [wr[0] + d * (2 + j * 2), wr[1] + 8 - j, 5], [1, .2], "spike"); }
  // the neck, the halo behind the skull, the crest of spikes, the skull
  c([0, -95, 1], [0, -104, 1], [2.6, 2.2], "sinew");
  for (let i = 0; i < 30; i++) { const a = i / 30 * TAU; e([Math.cos(a) * 10, -114 + Math.sin(a) * 10, -6], [1.5, 1.5, 1.2], "halo"); }
  [-1.05, -.75, -.45, -.15, .15, .45, .75, 1.05].forEach((a, i) => { const L = 17 + (i % 2) * 7 + lift * 2; c([Math.sin(a) * 3, -116, -1], [Math.sin(a) * L, -116 - Math.cos(a) * L, -3], [1.7, .2], "spike"); });
  e([0, -110, 3], [5.6, 11, 5], "bone"); e([0, -102, 5], [3.6, 4, 3.6], "bone");
  e([-2.2, -109, 7.4], [.9, 1.6, .6], "eye"); e([2.2, -109, 7.4], [.9, 1.6, .6], "eye");
  return B.P;
}
function* queenUpgrade(seq, calm) {
  const light = backlight([0, -1], [-.3, -.5, .7], { keyK: .62, amb: .05, fill: .08, rough: .2, line: 4 });
  const fr = yield* paintPoses(calm ? { stand: [0] } : { stand: [0], wake: [1] }, (lift) => paintBody(queenParts(lift), { w: 120, h: 224, mats: QUEEN_MATS, light, seed: 4401 }));
  const spr = bodyActor((q) => q, fr, [60, 218]);
  return yield* upgrade(seq, { hall: function* (sc) {
    const s2 = yield* autoScene({ ...sc, palette: { ...sc.palette, ...QUEEN_COLS } }, calm, { haze: { area: [0, 236, 180, 40], ramp: ["bg1", "bg2", "bg3"], after: "floor" } });
    return edit(s2, { replace: { queen: imageFor(layerOf(sc, "queen"), spr, 1.45, calm ? [{ t: 0, pose: "wake" in fr ? "wake" : "stand" }] : [{ t: 0, pose: "stand" }, { t: 3.6, pose: "wake" }]) } });
  } });
}

// ------------------------------------------------------------------ the King Cobra
// As the game draws it (king-cobra.ts): a very long ash-grey snake scattered with black blotches, a broad hood with a pale
// scaled face, a blunt pale head, green eyes. It rears out of the dusk grass against the low sun, hood spread, and strikes.
const COBRA_COLS = f({ cb4: "#e4e0d2", fg: "#f4f2ea", mw: "#3a0e10" });
const COBRA_MATS = f({
  scale: { ramp: ["ink", "cb0", "cb1", "cb2", "cb3"], tex: "scales", rim: "su" },
  hood: { ramp: ["ink", "cb0", "cb0", "cb1", "cb2", "cb3"], tex: "scales", texK: 1.2, trans: .2, vein: "ink", rim: "su" },
  brow: { ramp: ["ink", "cb1", "cb2", "cb3"], tex: "scales", rim: "su" },
  belly: { ramp: ["cb0", "cb1", "cb2", "cb3", "cb4"], tex: "plate", texK: 1.6, rim: "su" },
  spot: { ramp: ["ink", "sp", "sp", "cb0"], tex: "scales" },
  eye: { ramp: ["sp", "ey", "ey"], emit: .7, spec: .12, glint: "fg" },
  maw: { ramp: ["ink", "mw", "sk2"], tex: "soft" },
  fang: { ramp: ["cb3", "cb4", "fg"], spec: .2, glint: "fg" },
});
function cobraParts(gape = 0) {
  const B = kit([55, 210], 2), { c, e, chain, face } = B;
  chain([[2, 24], [0, 8], [-6, -10], [-4, -26], [2, -42], [0, -58]], 7.6, 5.4, "scale", 0, 2);
  [[-5, -6], [0, -22], [-2, -40]].forEach(([x, y]) => e([x + 2, y, 5.6], [2.4, 1.8, 1.2], "spot"));
  // the hood: a spread membrane on its ribs, the low sun glowing through it at the edges, its pale scaled face, dark
  // blotches scattered over it
  const side = [[6, -91], [14, -89], [20, -84], [23.5, -77], [23.5, -70], [21, -65], [15, -60.5], [7, -57.5]], hood = [...side, ...side.slice().reverse().map(([x, y]) => [-x, y])];
  const ribs = side.slice(1, -1).flatMap(([x, y]) => [[0, -66, x - 1.5, y + .5], [0, -66, -x + 1.5, y + .5]]);
  face(hood, 2, "hood", [0, -.15], { veins: ribs, veinW: .7 });
  e([0, -74, 4], [9, 12.5, 3], "belly");
  [[-15, -80], [15, -79], [-13, -69], [12, -86], [-12, -86], [14, -70]].forEach(([x, y]) => e([x, y, 2.6], [2, 1.5, 1], "spot"));
  // the head: blunt, heavy-browed, the snout forward; the jaw drops as it strikes
  c([0, -84, 4], [0, -90, 6], [5, 5.5], "scale");
  e([0, -94, 6], [7, 6.6, 6], "scale"); e([0, -88, 8], [4.6, 3.6, 4.4], "scale");
  for (const d of [-1, 1]) { c([d * 5.6, -97.5, 9], [d * 2, -96.5, 11], [1.3, 1], "brow"); }
  if (gape > 0) { e([0, -84 + gape * 3, 11], [4.4, 2.6 + gape * 2, 2], "maw"); for (const d of [-1, 1]) c([d * 2.6, -86, 13], [d * 2.4, -81 + gape * 1.5, 13], [.8, .2], "fang"); e([0, -79 + gape * 5, 9], [4.6, 2.2, 3], "scale"); }
  e([-3.9, -95, 10.6], [1.2, .8, .6], "eye"); e([3.9, -95, 10.6], [1.2, .8, .6], "eye");
  return B.P;
}
function* cobraUpgrade(seq, calm) {
  const light = backlight([0, -1], [.2, -.6, .6], { keyK: .55, rimK: 2.4, rough: .2, line: 4 });
  const fr = yield* paintPoses(calm ? { up: [0] } : { up: [0], strike: [1] }, (g) => paintBody(cobraParts(g), { w: 110, h: 250, mats: COBRA_MATS, light, seed: 4501 }));
  const spr = bodyActor((q) => q, fr, [55, 210]);
  return yield* upgrade(seq, { grass: function* (sc) {
    const s2 = yield* autoScene({ ...sc, palette: { ...sc.palette, ...COBRA_COLS } }, calm, { haze: { area: [0, 222, 180, 40], ramp: ["sk2", "sk3", "sk4"], after: "far" } });
    return edit(s2, { replace: { cobra: imageFor(layerOf(sc, "cobra"), spr, 2, calm ? [{ t: 0, pose: "up" }] : [{ t: 0, pose: "up" }, { t: 5.9, pose: "strike" }]) },
      after: { grassB: [smokeOf(calm, "dusk", [0, 200, 180, 70], { scale: [44, 9], ramp: ["sk2", "sk3", "sk4"], threshold: .56, profile: [0, .5, 1], light: [0, -1], lit: .6, speed: [2, 0], seed: 451 })] } });
  } });
}

// ------------------------------------------------------------------ the Mimic Eye
// As the game draws it (mimic-eye render): a vivid green chameleon, darker green bands down its flanks, a pale lateral
// stripe, a high crested casque, a curled tail, a great turret eye; it fades out of the dusk canopy where it hid.
const MIMIC_COLS = f({ sk2: "#1a261a", sk3: "#3e3e28", sk4: "#9a6a36", mg0: "#06180c", mg1: "#0e3a1a", mg2: "#1c6a2a", mg3: "#34a03a", mg4: "#6ad25a", mg5: "#b8f08a", ml: "#d8f4c0" });
const MIMIC_MATS = f({
  hide: { ramp: ["ink", "mg0", "mg1", "mg2", "mg3", "mg4"], tex: "stripescale", rim: "mg5" },
  band: { ramp: ["ink", "mg0", "mg0", "mg1", "mg2", "mg3"], tex: "scales" },
  line: { ramp: ["mg2", "mg3", "mg4", "mg5"] },
  foot: { ramp: ["ink", "mg0", "mg1", "mg2", "mg3"], tex: "scales", rim: "mg4" },
  eye: { ramp: ["mg1", "mg2", "mg3", "mg4", "mg5"], tex: "scales", spec: .08, glint: "ml", rim: "mg5" },
  pupil: { ramp: ["ink", "pu", "ink"], spec: .3, glint: "ml" },
});
function mimicParts(look = 0) {
  const B = kit([80, 84], 1.9), { c, e, chain } = B;
  // the curled tail, behind: a spiral
  const sp = Array.from({ length: 12 }, (_, i) => { const a = i / 11 * 4.6, r = 9 - i * .62; return [-26 - Math.sin(a) * r * .9 - i * .6, -8 + Math.cos(a) * r * .9 - 4]; });
  chain([[-20, -14], ...sp], 4.6, .9, "hide", -2, 2);
  // the far legs
  c([-14, -8, -6], [-17, 2, -6], [2.2, 1.6], "foot"); c([16, -10, -6], [13, 2, -6], [2.2, 1.6], "foot");
  // the body: high-backed, flattened side to side; dark bands down the flank, the pale lateral stripe
  e([0, -16, 0], [24, 12, 9], "hide"); e([-6, -24, 2], [14, 7, 7], "hide"); e([10, -22, 1], [12, 9, 8], "hide");
  for (let i = 0; i < 5; i++) { const x = -17 + i * 8.5; c([x, -26 + Math.abs(x) * .06, 6.4], [x + 2, -9, 6.8], [2.4, 2.2], "band"); }
  chain([[-20, -13], [-6, -12], [8, -13], [20, -16]], .8, .6, "line", 8.6, 8.6);
  // the spine crest
  for (let i = 0; i < 8; i++) e([-16 + i * 4.2, -29 - Math.sin(i / 7 * Math.PI) * 2, 1], [1.4, 1.8, 1], "hide");
  // the head and casque
  e([28, -20, 4], [11, 8, 7], "hide", -.15); e([36, -16, 5], [7, 4.6, 5], "hide", .15);
  c([24, -26, 2], [30, -36, 1], [5, 1.4], "hide");
  chain([[34, -12], [40, -13]], .7, .5, "line", 9, 9);
  // the turret eye
  e([31, -22, 10], [5, 4.8, 4.4], "eye");
  const a = .4 + look * 2.4; e([31 + Math.cos(a) * 2.2, -22 + Math.sin(a) * 2, 14], [1.4, 1.4, 1], "pupil");
  // the near legs, gripping
  c([-12, -8, 9], [-16, 0, 10], [2.6, 1.8], "foot"); e([-16, 1, 11], [3, 1.4, 1.4], "foot");
  c([18, -10, 9], [20, 0, 10], [2.6, 1.8], "foot"); e([20, 1, 11], [3, 1.4, 1.4], "foot");
  return B.P;
}
function* mimicUpgrade(seq, calm) {
  const light = backlight([.5, -.8], [.5, -.5, .6], { keyK: .6, amb: .05, fill: .1, rough: .2, line: 4 });
  const fr = yield* paintPoses(calm ? { look: [1] } : { rest: [0], look: [1] }, (lk) => paintBody(mimicParts(lk), { w: 170, h: 96, mats: MIMIC_MATS, light, seed: 4601 }));
  const spr = bodyActor((q) => q, fr, [80, 84]);
  return yield* upgrade(seq, { branch: function* (sc) {
    const s2 = yield* autoScene({ ...sc, palette: { ...sc.palette, ...MIMIC_COLS } }, calm, { haze: { area: [0, 150, 180, 60], ramp: ["sk1", "sk2", "sk3"], after: "back" } });
    const L = layerOf(sc, "mimic");
    return edit(s2, { replace: { mimic: imageFor(L, spr, 1.9, calm ? [{ t: 0, pose: "look" }] : [{ t: 0, pose: "rest", alpha: 0 }, { t: 1.6, alpha: 0 }, { t: 3.4, alpha: 1 }, { t: 3.6, pose: "look" }]) },
      after: { front: [smokeOf(calm, "canopyMist", [0, 210, 180, 70], { scale: [40, 12], ramp: ["lf1", "lf2", "sk2"], threshold: .58, profile: [0, .5, 1], light: [.4, -1], lit: .5, speed: [2, 0], seed: 461 })] } });
  } });
}

// ------------------------------------------------------------------ the Unfolder
// As the game draws it (unfolder.ts): a floating cube of pale stone, gold seams along every edge, each face cut with a
// square-in-a-diamond engraving. Painted turning (frames of a quarter turn), light leaking along its seams.
const UNF_COLS = f({ gd0: "#8a5a1a", ps4: "#fffaf0" });
const UNF_MATS = f({
  stone: { ramp: ["ink", "ps0", "ps1", "ps2", "ps3", "ps4"], tex: "stone", texK: .7, vein: "ps0" },
  gold: { ramp: ["gd0", "gd", "gd2", "gd2"], emit: .5, spec: .1, glint: "ps4" },
});
// A cube of side F turned θ about its vertical axis, seen as the game's tilted plane sees it (squash `sq`, a unit of
// height a unit up), its base centre at the origin: its visible faces as tilted membranes, its edges in gold.
function unfParts(theta, F = 18, sq = .42, K = 2.2, O = [55, 92]) {
  const B = kit(O, K), P = B.P, h = F / 2, cs = Math.sqrt(1 - sq * sq);
  const pr = (X, Y, Z) => [X, Y * sq - Z, Y * cs + Z * sq];
  const rot = (u, v) => [u * Math.cos(theta) - v * Math.sin(theta), u * Math.sin(theta) + v * Math.cos(theta)];
  const V = (u, v, Z) => { const [X, Y] = rot(u, v); return pr(X, Y, Z); };
  // a world normal in the view (x right, y down, z toward the viewer)
  const view = (nx, ny, nz) => [nx, ny * sq - nz * cs, ny * cs + nz * sq];
  const faces = [];
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2, nu = Math.cos(a), nv = Math.sin(a), [nX, nY] = rot(nu, nv), n = view(nX, nY, 0);
    if (n[2] <= .02) continue; const tu = -nv, tv = nu;
    faces.push({ n, corner: (s, t) => V(nu * h + tu * s * h, nv * h + tv * s * h, h - t * h) }); }
  faces.push({ n: view(0, 0, 1), corner: (s, t) => V(s * h, t * h, F) });
  const px = (A, dz) => [A[0] * K + O[0], A[1] * K + O[1], A[2] * K + dz];
  for (const fc of faces) {
    const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([s, t]) => fc.corner(s, t)), tilt = [Math.max(-3, Math.min(3, fc.n[0] / fc.n[2])), Math.max(-3, Math.min(3, fc.n[1] / fc.n[2]))];
    const zc = Math.max(...q.map((p) => p[2]));
    // the engraving (a square in a diamond) cut into the face as its veins
    const veins = [], dia = [[0, -.72], [.72, 0], [0, .72], [-.72, 0]], sqr = [[-.36, -.36], [.36, -.36], [.36, .36], [-.36, .36]];
    for (const pts of [dia, sqr]) for (let i = 0; i < 4; i++) { const A = fc.corner(...pts[i]), Bq = fc.corner(...pts[(i + 1) % 4]); veins.push([A[0], A[1], Bq[0], Bq[1]]); }
    B.face(q.map(([x, y]) => [x, y]), zc, "stone", tilt, { veins, veinW: .8 });
    for (let i = 0; i < 4; i++) P.push({ k: "cap", a: px(q[i], 2), b: px(q[(i + 1) % 4], 2), r: [1.4, 1.4], m: "gold" });
  }
  return P;
}
function* unfUpgrade(seq, calm) {
  const light = backlight([0, -1], [-.5, -.7, .5], { keyK: .75, amb: .06, fill: .12, rough: 0, outline: null, line: 30 });
  const N = calm ? 1 : 9, frames = { spin: [] };
  for (let i = 0; i < N; i++) { frames.spin.push(paintBody(unfParts(.35 + i / N * Math.PI / 2), { w: 110, h: 110, mats: UNF_MATS, light, seed: 4701 })); yield; }
  const spr = bodyActor((q) => q, frames, [55, 92]);
  return yield* upgrade(seq, { wilds: function* (sc) {
    const s2 = yield* autoScene({ ...sc, palette: { ...sc.palette, ...UNF_COLS } }, calm, { haze: { area: [0, 214, 180, 40], ramp: ["sk2", "sk3", "mo2"], after: "spires" } });
    const L = layerOf(sc, "cube"), Z = (z) => +(262 - z * 1.6 + 8).toFixed(1);
    const K = calm ? [{ t: 0, x: 90, y: Z(8), alpha: 0 }] : [{ t: 0, x: 90, y: Z(40), alpha: 1 }, { t: 3, y: Z(34) }, { t: 3.58, y: Z(8), alpha: 1 }, { t: 3.62, alpha: 0 }, { t: 6.18, alpha: 0 }, { t: 6.22, alpha: 1, y: Z(8) }, { t: 7.2, y: Z(40) }, { t: 9, y: Z(42) }];
    const vec = { ...L, shapes: L.shapes.filter((q) => q.shape !== "box") };
    return edit(s2, { replace: { cube: [vec, { id: "cubeP", kind: "image", sprite: spr, fps: 3, keys: K, area: [30, 120, 120, 150] }] },
      after: { ground: [smokeOf(calm, "moss", [0, 232, 180, 50], { scale: [36, 9], ramp: ["mo1", "mo2", "mo3"], threshold: .6, profile: [0, .5, 1], light: [0, -1], lit: .5, speed: [2, 0], seed: 471 })] } });
  } });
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

// ------------------------------------------------------------------ the Sidelong
// As the game draws it (sidelong.ts): a thin, tall body folded over like a wading bird asleep, grey as wet bark, a
// blind bulb of a head, six long jointed arms; no eyes. Seen at dusk over the marsh, its arms raised.
const SIDE_COLS = f({ sl4: "#f0ecd4", sm: "#4a5a2a" });
const SIDE_MATS = f({
  bark: { ramp: ["ink", "sl0", "sl0", "sl1", "sl2", "sl3"], tex: "bark", texK: .9, rim: "sk4" },
  limb: { ramp: ["ink", "sl0", "sl1", "sl2", "sl3"], tex: "bark", texK: .7, rim: "sk4" },
  knob: { ramp: ["sl1", "sl2", "sl3", "sl4"], spec: .1, glint: "sl4", rim: "sk4" },
  moss: { ramp: ["ink", "rd1", "sm"], tex: "fur" },
});
const SIDE_ARMS = f([[-6, -112, [[0, 0], [-16, -12], [-30, -2], [-44, -18], [-52, -40]]], [10, -116, [[0, 0], [16, -14], [30, -4], [44, -20], [50, -44]]], [-6, -100, [[0, 0], [-20, 4], [-34, -10], [-48, 2], [-60, -12]]],
  [8, -102, [[0, 0], [20, 2], [36, -10], [50, 0], [62, -16]]], [-4, -90, [[0, 0], [-14, 10], [-28, 4], [-38, 18]]], [6, -92, [[0, 0], [14, 12], [28, 6], [40, 20]]]]);
function sideParts(sway = 0) {
  const B = kit([80, 216], 1.25), { c, e, chain } = B;
  const arm = ([x, y, segs], i, z) => { const a = sway * (i % 2 ? 1 : -1) * .06, ca = Math.cos(a), sa = Math.sin(a), pts = segs.map(([u, v]) => [x + u * ca - v * sa, y + u * sa + v * ca]);
    for (let k = 0; k < pts.length - 1; k++) { c([...pts[k], z], [...pts[k + 1], z], [1.9 - k * .25, 1.7 - k * .25], "limb"); e([...pts[k + 1], z + 1], [2 - k * .2, 2 - k * .2, 1.6], "knob"); }
    const tip = pts[pts.length - 1], pr = pts[pts.length - 2]; c([...tip, z], [tip[0] + (tip[0] - pr[0]) * .4, tip[1] + (tip[1] - pr[1]) * .4, z], [1, .2], "knob");
    c([pts[1][0], pts[1][1], z - 1], [pts[1][0] + 1, pts[1][1] + 9, z - 1], [.6, .2], "moss"); };
  SIDE_ARMS.forEach((A, i) => { if (i % 2) arm(A, i, -8); });
  // the stilt legs
  c([-4, 0, 0], [-2, -40, 0], [2.6, 2.2], "bark"); c([-2, -40, 0], [-6, -80, 0], [2.2, 1.8], "bark"); e([-2, -40, 2], [2.6, 2.6, 2], "knob");
  c([4, 0, 4], [6, -40, 4], [2.6, 2.2], "bark"); c([6, -40, 4], [4, -80, 4], [2.2, 1.8], "bark"); e([6, -40, 6], [2.6, 2.6, 2], "knob");
  // the folded body, ridged, hung with moss; the blind head bowed over
  chain([[0, -80], [-6, -96], [-6, -112], [2, -126], [14, -132]], 9, 6, "bark", 0, 2);
  [-120, -110, -100, -90].forEach((y, k) => c([-12, y + 4, 8], [10, y + 2, 8], [.9, .9], "limb"));
  [[-2, -126], [4, -116], [6, -106], [6, -96], [4, -86]].forEach(([x, y]) => e([x + 6, y, 8], [1.6, 1.6, 1.4], "knob"));
  [[-10, -98], [-8, -110], [-12, -88]].forEach(([x, y]) => c([x, y, 6], [x - 1, y + 12, 6], [1, .3], "moss"));
  e([22, -136, 4], [9, 8, 7], "bark"); e([20, -139, 7], [5, 4, 4], "knob");
  SIDE_ARMS.forEach((A, i) => { if (!(i % 2)) arm(A, i, 10); });
  return B.P;
}
function sideArmParts() {
  const B = kit([150, 30], 1), { c, e } = B, pts = [[0, 0], [30, -16], [60, -4], [90, -22], [120, -6]].map(([x, y]) => [x - 120, y]);
  for (let k = 0; k < pts.length - 1; k++) { c([...pts[k], 0], [...pts[k + 1], 0], [3 - k * .3, 2.7 - k * .3], "limb"); e([...pts[k + 1], 1], [3.2 - k * .3, 3.2 - k * .3, 2.4], "knob"); }
  c([0, -6, 0], [8, -10, 0], [1.6, .3], "knob"); c([0, -6, 0], [7, -1, 0], [1.4, .3], "knob");
  return B.P;
}
function* sideUpgrade(seq, calm) {
  const light = backlight([0, -1], [-.3, -.6, .5], { keyK: .5, rough: .25, line: 4 });
  const fr = yield* paintPoses(calm ? { stand: [0] } : { stand: [-1, 1] }, (sw) => paintBody(sideParts(sw), { w: 170, h: 230, mats: SIDE_MATS, light, seed: 5301 }));
  const armB = paintBody(sideArmParts(), { w: 160, h: 50, mats: SIDE_MATS, light, seed: 5302 }); yield;
  return yield* upgrade(seq, { marsh: function* (sc) {
    const s2 = yield* autoScene({ ...sc, palette: { ...sc.palette, ...SIDE_COLS } }, calm);
    const L = layerOf(sc, "thing"), A = layerOf(sc, "arm"), ak = A.shapes[0].keys || [];
    const stand = calm ? [{ t: 0, pose: "stand" }] : [{ t: 0, pose: "stand", alpha: 0 }, { t: 5.89, alpha: 0 }, { t: 5.9, alpha: 1 }];
    return edit(s2, { replace: {
      thing: imageFor(L, bodyActor((q) => q, fr, [80, 216]), 1.25, stand, { fps: calm ? 1 : .5 }),
      arm: { id: "arm", kind: "image", sprite: still1(armB, [150, 30]), keys: ak.length ? ak.map((k) => ({ ...k })) : [{ t: 0, alpha: 0 }], area: A.area } } });
  } });
}

// ------------------------------------------------------------------ the Nanobot Knight
// As the game draws it (nanobot-knight render): a knight of black plate, a tall helm with a red visor slit, red seams at
// its breast and belt, a long black sword with a red edge. Painted assembling: legs, body, arms, sword, then the helm
// and the red light coming on, as the swarm of nanobots builds it.
const KN_COLS = f({ ar4: "#8a8a9a", rd3: "#ff6a5a" });
const KN_MATS = f({
  plate: { ramp: ["ink", "ar0", "ar1", "ar2", "ar3", "ar4"], tex: "metal", texK: .7, spec: .05, glint: "rd2", rim: "ar4" },
  dark: { ramp: ["ink", "ar0", "ar0", "ar1", "ar2"], tex: "metal", rim: "rdk" },
  blade: { ramp: ["ink", "ar0", "ar1", "ar2", "ar3"], spec: .05, glint: "rd2" },
  edge: { ramp: ["rdk", "rd", "rd3"], emit: .7 },
  seam: { ramp: ["rdk", "rd", "rd3"], emit: .8 },
  steel: { ramp: ["ar1", "ar3", "sw", "ar4"], spec: .1, glint: "rd2" },
});
function knightParts(stage) {
  const B = kit([70, 140], 1.35), { c, e, box, face } = B;
  // the legs (greaves, knees, sabatons)
  for (const d of [-1, 1]) { box([d * 7, -30, 0], [4.4, 10, 4], "plate", d * -.04, 1.2); box([d * 7.5, -10, 1], [4.2, 9.5, 4], "plate", 0, 1.2); e([d * 7.3, -21, 4], [3.6, 3, 3], "steel"); box([d * 8.5, -1, 3], [5.4, 1.6, 4], "dark", 0, .8); }
  if (stage < 1) return B.P;
  // the body: breastplate, fauld, belt with its red seam, the red line down the breast
  box([0, -46, 0], [12, 6, 7], "dark", 0, 1.4); box([0, -62, 2], [14, 12, 8], "plate", 0, 2.4); box([0, -76, 0], [15, 5, 7], "plate", 0, 1.6);
  box([0, -43.5, 7.6], [11, .8, .5], "seam", 0, .3); box([0, -61, 10.4], [.8, 14, .5], "seam", 0, .3);
  if (stage < 2) return B.P;
  // the arms: pauldrons, vambraces, gauntlets; the right hand on the sword
  for (const d of [-1, 1]) { e([d * 16, -76, 4], [6, 5, 5], "plate"); box([d * 19, -64, 3], [3.6, 8, 3.4], "plate", d * -.25, 1); box([d * 22.5, -50, 4], [3.4, 7, 3.2], "plate", d * -.1, 1); e([d * 24, -43, 6], [3.6, 3.4, 3], "dark"); }
  if (stage < 3) return B.P;
  // the sword, point up in its right hand: cross-guard, the black blade and its red edge
  box([26, -44, 9], [8, 1.4, 1.4], "steel", 0, .6); c([26, -41, 9], [26, -36, 9], [1.2, 1.2], "dark");
  face([[24, -46], [28, -46], [29.5, -108], [26, -116], [22.5, -108]], 9, "blade", [.2, 0]);
  c([27.4, -48, 10.4], [28.4, -106, 10.4], [.38, .32], "edge");
  if (stage < 4) return B.P;
  // the helm: a tall barrel with a ridge, the red visor slit
  box([0, -89, 2], [8.5, 8, 7], "plate", 0, 2.2); face([[-8, -96], [0, -104], [8, -96]], 7, "plate", [0, -.8]); c([0, -82, 9.6], [0, -102, 9.6], [.8, .6], "plate");
  box([0, -91, 9.4], [6, .9, .4], "seam", 0, .3);
  return B.P;
}
function* knightUpgrade(seq, calm) {
  const light = backlight([.3, -1], [-.5, -.5, .6], { keyK: .9, amb: .06, fill: .12, gamma: 1.3, rough: .1, line: 4 });
  const stages = calm ? [4] : [0, 1, 2, 3, 4];
  const fr = {}; for (const st of stages) { fr[`s${st}`] = [paintBody(knightParts(st), { w: 140, h: 166, mats: KN_MATS, light, seed: 5401 })]; yield; }
  const spr = bodyActor((q) => q, fr, [70, 140]);
  return yield* upgrade(seq, { field: function* (sc) {
    const s2 = yield* autoScene({ ...sc, palette: { ...sc.palette, ...KN_COLS } }, calm, { haze: { area: [0, 236, 180, 40], ramp: ["sk1", "sk2", "mi"], after: "ruins" } });
    const K = calm ? [{ t: 0, pose: "s4" }] : [{ t: 0, pose: "s0", alpha: 0 }, { t: 2.6, alpha: 0 }, { t: 3.1, alpha: 1 }, { t: 3.2, pose: "s1" }, { t: 3.6, pose: "s2" }, { t: 4.2, pose: "s3" }, { t: 4.8, pose: "s4" }];
    return edit(s2, { replace: { knight: imageFor(layerOf(sc, "knight"), spr, 1.35, K) } });
  } });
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

// ------------------------------------------------------------------ the Void Walker
// As the game draws it (void-walker render): a hulking figure robed in violet-black, its head a dark cube with a void
// swirling in its face. It lies asleep in its stasis pod, the violet of the void leaking from under its hood.
const VOID_MATS = f({
  robe: { ramp: ["ink", "bd0", "bd1", "vi0", "bd2", "vp"], tex: "bark", texK: .8, rim: "gl2" },
  boot: { ramp: ["ink", "mt0", "mt1", "mt2"], tex: "metal", rim: "gl2" },
  trim: { ramp: ["vi0", "vi1", "vi2", "vi3"], emit: .5 },
  cube: { ramp: ["ink", "bd0", "bd1", "bd2"], tex: "plate", rim: "vi2" },
  void: { ramp: ["vi0", "vi1", "vi2", "vi3"], emit: .6, tex: "skin", texK: 1.5 },
});
function voidParts() {
  const B = kit([10, 40], 1), { c, e, box } = B;
  // boots at the foot of the pod, the long robed legs, the hands folded on the chest, the cube head under its hood
  for (const z of [-4, 6]) { box([18, -6, z], [6, 8, 4], "boot", 0, 1.4); c([24, -8, z], [110, -12, z], [8, 10], "robe"); }
  e([150, -14, 0], [54, 16, 14], "robe"); e([120, -20, 6], [20, 8, 9], "robe");
  c([132, -14, 12], [176, -16, 12], [3.4, 3.4], "robe"); e([170, -18, 15], [5, 3.4, 3], "boot"); c([132, -15, 15], [178, -17, 15], [.6, .6], "trim");
  for (let k = 0; k < 6; k++) c([60 + k * 20, -18 - (k % 2), 10], [70 + k * 20, -14, 12], [.7, .5], "robe");
  box([212, -12, 2], [12, 12, 10], "cube", 0, 2); box([214, -12, 12.4], [8, 8, .6], "void", 0, .6);
  return B.P;
}
function* voidUpgrade(seq, calm) {
  const light = backlight([0, -1], [.2, -.8, .5], { keyK: 1, amb: .1, fill: .2, rough: .1, line: 4 });
  const body = paintBody(voidParts(), { w: 240, h: 56, mats: VOID_MATS, light, seed: 5601 }); yield;
  return yield* upgrade(seq, { pod: function* (sc) {
    const s2 = yield* autoScene(sc, calm, { keep: ["body", "cap", "base", "cables"] });
    return edit(s2, { replace: { body: { id: "body", kind: "image", sprite: still1(body, [10, 40]), keys: [{ t: 0, x: 40, y: 186 + 4 }], area: [20, 140, 280, 60] } },
      after: { floor: [smokeOf(calm, "coolant", [0, 236, 320, 50], { scale: [40, 9], ramp: ["bg1", "bg2", "vp"], threshold: .58, profile: [0, .5, 1], light: [0, -1], lit: .5, speed: [3, 0], seed: 561 })] } });
  } });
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
  sidelong: [["marsh", "sky", [0, 76, 300, 64], ["sk1", "sk2", "sk3"], { scale: [70, 14], threshold: .58, speed: [2, 0] }]],
  gnomon: [["plain", "sky", [0, 40, 180, 110], ["sk1", "sk2", "sk3", "sk4"], { scale: [60, 12], threshold: .6, speed: [2, 0] }]],
  lodestarKeel: [["valley", "sky", [0, 44, 180, 64], ["sk1", "sk2", "sk3"], { scale: [60, 12], threshold: .58, speed: [1, 0] }]],
  ankylo: [["gorge", "walls", [0, 60, 180, 120], ["sk1", "sk2", "sk3"], { scale: [50, 18], threshold: .6, speed: [1, 0] }]],
  machineQueen: [["hall", "arch", [40, 60, 100, 130], ["bg1", "bg2", "bg3"], { scale: [30, 40], threshold: .6, speed: [0, -3] }]],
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
const PASS2 = { machineQueen: queenUpgrade, kingCobra: cobraUpgrade, mimicEye: mimicUpgrade, unfolder: unfUpgrade, belfry: belfryUpgrade, gnomon: gnomonUpgrade, errata: errataUpgrade, stormwheel: stormUpgrade, sidelong: sideUpgrade, nanobotKnight: knightUpgrade, psychicCrystal: crystalUpgrade, voidWalker: voidUpgrade, littleKeel: keelFireworks, hodback: hodWall, lynxEngine: (seq, calm) => engineUpgrade2(seq, calm, UPGRADES_3.lynxEngine) };
export const CAPTURE_UPGRADES_4 = f(Object.fromEntries([...new Set([...Object.keys(PASS2), ...Object.keys(FINISH), ...Object.keys(FINISH_PALETTE)])].map((id) => { const make = PASS2[id] || UPGRADES_3[id]; return [id, FINISH[id] || FINISH_PALETTE[id] ? finish(id, make) : make]; })));
