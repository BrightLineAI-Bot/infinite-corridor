// Capture scenes, pass 3 (Tim, 2026-12-31; docs/art-bible.md): the Kitefather, "the lighthouse spider", an angler that lures
// ships with its light and nets them. It cannot be penned (it is no mount: beast-mounts.ts mountIdFor never names it), so its
// scene plays on its fifth felling (capture-scenes.ts, a `fell` row at table version 3).
//
// Tim's story, six shots under the moon:
//   1 the bay     from far off: a cove with one way in, a channel between two great rocks, the moon behind; a lighthouse up in
//                 the right-hand corner sweeping its beam; a carrier sails slowly in toward the light. All calm.
//   2 the deck    on the flight deck a deckhand walks along the rail looking out at the bay; the ship shudders (the camera
//                 shakes) and stops dead; she braces.
//   3 the bow     she goes to the bow: out of the dark above, a web as big as the channel comes down over the bow and holds it.
//   4, 5 the lines  she looks left: a cable of silk as thick as a mast runs up off the port bow; she looks right: another.
//   6 the reveal  the camera tilts up the two lines, past legs planted on the rocks like pillars, to the "lighthouse": a banded
//                 tower on the back of a spider, its lamp blazing, its visor lifted on eight red eyes and two fangs. It ends on
//                 the mouth, and its name.
// The Kitefather as the game draws it (kite-render.ts KITE_ART): a tower banded cream and rust red, an iron gallery, warm glass
// and a dark lens, a red domed cap, on a low dark carapace; eight spindly three-jointed legs with pale knees; a stone visor that
// lifts on a dark red head with eight red eyes and two pale fangs.
//
// Light plan: the moon behind the channel is the cool backlight (rims, the glint road on the water); the lamp is the warm key
// (its beam sweeps the sky in the full version; its glow lights the tower, the rocks it stands on and the web). Water is
// streaks with flecks (the engine's sea); sea mist drifts in every shot; spray rises off the rocks.
// Calm (Reduced Motion, Safe Mode): no shake, the beam held still, nothing drifting; each shot's keyframe its best still.
// Bounded like the rest: every painting at most PAINT.maxArea pixels, painted once while play is calm (a generator, yielding
// between paintings); scenes within the capture caps (16 layers, 48 colours, 110000 pixels). Deterministic: constants and
// value noise only.
import { paintBody, paintRock, paintBand, gridSprite, bodyActor, blank } from "./capture-scene-paint.js?v=r1573-a97b8b318b36";
import { smokeOf } from "./capture-scene-art-3.js?v=r1573-a97b8b318b36";
import { seqOf, nameCaption } from "./capture-scene-kit.js?v=r1573-a97b8b318b36";
import { vnoise } from "./pixel-scene.js?v=r1573-a97b8b318b36";

const f = Object.freeze;

// One palette for the whole scene: night blues hue-shifted toward violet in shadow, the moon's pale steel, the lamp's amber
// to cream, the tower's rust red and cream, the spider's chitin and eyes, the carrier's greys, the silk.
export const KITE_SCENE_PALETTE = f({
  ink: "#05060c",
  sk0: "#090c1c", sk1: "#111830", sk2: "#1a2544", sk3: "#28375a", sk4: "#3b4e72", sk5: "#5a6e92",
  mn0: "#8d9ab8", mn1: "#c2cce0", mn2: "#eef3fa",
  se0: "#050a16", se1: "#0b1527", se2: "#13223a", se3: "#1f344e", se4: "#324c67",
  fl0: "#7593b2", fl1: "#cde0ef",
  rk0: "#0a0c15", rk1: "#141926", rk2: "#1f2638", rk3: "#30384c", rk4: "#475066", rk5: "#6b7084",
  lm0: "#6a4622", lm1: "#bf863a", lm2: "#f2c66a", lm3: "#fff3c8",
  rd0: "#3e1614", rd1: "#842c24", rd2: "#c24e3c",
  cr0: "#8a7d6c", cr1: "#d6c9ad",
  ch0: "#120e0e", ch1: "#221a19", ch2: "#382d29", ch3: "#5c4b43",
  ey0: "#4a0a08", ey1: "#b81e14", ey2: "#ff5a3a",
  hl0: "#0d111b", hl1: "#182030", hl2: "#283244", hl3: "#3e4a5e", hl4: "#64728a",
  wb0: "#384560", wb1: "#8c9bb8",
  rl: "#e2342a",
});
export const KITE_SCENE = f({
  w: 180, h: 320, shake: 4, // the shaken shots are painted this much larger on each side, so the camera has room to shake
  shots: f({ bay: 2400, deck: 2000, bow: 1700, left: 850, right: 850, reveal: 3900 }), // ms
  title: "The Kitefather",
});
const W0 = KITE_SCENE.w, H0 = KITE_SCENE.h, SH = KITE_SCENE.shake;

// ------------------------------------------------------------------ helpers
// A painted body into a grid of palette names at (ox, oy).
function stamp(out, W, H, b, ox = 0, oy = 0) {
  for (let j = 0; j < b.h; j++) for (let i = 0; i < b.w; i++) {
    const v = b.grid[j * b.w + i]; if (v < 0) continue; const x = ox + i, y = oy + j; if (x < 0 || y < 0 || x >= W || y >= H) continue; out[y * W + x] = b.names[v];
  }
}
// A grid mirrored left to right (a pair of sides painted once).
function mirror(grid, W, H) { const o = blank(W, H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) o[y * W + x] = grid[y * W + W - 1 - x]; return o; }
// Painted bodies as an image layer's sprite: poses of pre-painted frames, anchored.
const spriteOf = (poses, anchor, fps = 4) => bodyActor((b) => b, poses, anchor, { idleFps: fps });
// Parts with an offset (a part list in scene coordinates painted into a window of it).
function partsAt(P, dx, dy) {
  return P.map((q) => q.k === "cap" ? { ...q, a: [q.a[0] + dx, q.a[1] + dy, q.a[2]], b: [q.b[0] + dx, q.b[1] + dy, q.b[2]] }
    : q.k === "ell" || q.k === "box" ? { ...q, c: [q.c[0] + dx, q.c[1] + dy, q.c[2]] }
    : q.k === "cyl" ? { ...q, c: [q.c[0] + dx, q.c[1] + dy, q.c[2] + dy] }
    : { ...q, pts: q.pts.map(([x, y]) => [x + dx, y + dy]) });
}
// Parts scaled by k about the origin.
function scaleBy(P, k) {
  const v = (a) => a.map((x) => x * k);
  return P.map((q) => q.k === "cap" ? { ...q, a: v(q.a), b: v(q.b), r: v(q.r) } : q.k === "ell" ? { ...q, c: v(q.c), r: v(q.r) } : q.k === "box" ? { ...q, c: v(q.c), s: v(q.s), bev: (q.bev ?? 1.6) * k }
    : q.k === "cyl" ? { ...q, c: v(q.c), r: q.r * k, z: (q.z || 0) * k } : { ...q, pts: q.pts.map(v), z: q.z * k });
}
// A tapered chain of capsules through points [x, y, z?].
function chain(P, pts, r0, r1, m) {
  for (let i = 0; i < pts.length - 1; i++) { const k0 = i / (pts.length - 1), k1 = (i + 1) / (pts.length - 1), a = pts[i], b = pts[i + 1];
    P.push({ k: "cap", a: [a[0], a[1], a[2] ?? 0], b: [b[0], b[1], b[2] ?? 0], r: [r0 + (r1 - r0) * k0, r0 + (r1 - r0) * k1], m }); }
}
const still = (calm, v) => (calm ? 0 : v);
// Parts in scene coordinates painted into the window (x0, y0, w, h) of a scene grid (a painting stays inside PAINT's caps).
function paintInto(out, W, H, parts, opts, [x0, y0, w, h]) { stamp(out, W, H, paintBody(partsAt(parts, -x0, -y0), { ...opts, w, h }), x0, y0); }
// A sweeping beam from the lamp: a wide dim cone and a bright core, turned by `rot` keys (held under calm).
function beamLayer(id, x, y, area, len, rots, calm, wide = 13) {
  const keys = calm ? [] : rots.map(([t, rot]) => ({ t, rot }));
  const r0 = rots[calm ? rots.length - 1 : 0][1];
  return { id, kind: "vector", area, view: { x, y, scale: 1, squash: 1, up: 0 }, shapes: [
    { shape: "poly", points: [[0, -1], [len, -wide], [len, wide], [0, 1]], fill: "lm0", alpha: .4, rot: r0, keys },
    { shape: "poly", points: [[0, -.6], [len, -wide * .5], [len, wide * .5], [0, .6]], fill: "lm1", alpha: .38, rot: r0, keys },
    { shape: "poly", points: [[0, -.3], [len * .7, -wide * .15], [len * .7, wide * .15], [0, .3]], fill: "lm2", alpha: .45, rot: r0, keys },
  ] };
}

// ------------------------------------------------------------------ the Kitefather's parts (scene coordinates)
// Materials, from kite-render.ts KITE_ART: cream and rust bands, iron, warm glass, the dark lens, chitin, pale knees, the
// stone visor, the dark red head, red eyes, pale fangs.
const KITE_MATS = f({
  cream: { ramp: ["ch1", "cr0", "cr0", "cr1", "lm3"], tex: "soft", texK: .6, rim: "mn1" },
  red: { ramp: ["ink", "rd0", "rd1", "rd2", "lm2"], tex: "soft", texK: .6, rim: "mn0" },
  iron: { ramp: ["ink", "hl0", "hl1", "hl3"], tex: "metal", spec: .05, glint: "lm2", rim: "lm1" },
  glass: { ramp: ["lm1", "lm2", "lm3"], emit: .9 },
  lens: { ramp: ["ink", "ch0", "lm0"], spec: .2, glint: "lm3" },
  chitin: { ramp: ["ink", "ch0", "ch1", "ch2", "ch3"], tex: "hide", texK: 1, rim: "lm1" },
  ridge: { ramp: ["ink", "ch1", "ch2", "ch3", "cr0"], tex: "hide", texK: .6, spec: .05, glint: "lm2", rim: "lm1" },
  leg: { ramp: ["ink", "ch0", "ch1", "ch2", "ch3"], tex: "metal", texK: .6, rim: "lm1" },
  legMini: { ramp: ["ink", "rk0", "rk1"] },
  legFar: { ramp: ["ink", "ch0", "ch1", "ch2"], tex: "metal", texK: .6, rim: "mn0" },
  knee: { ramp: ["ink", "ch1", "ch2", "ch3", "cr0"], tex: "soft", rim: "lm2" },
  stone: { ramp: ["ink", "hl0", "hl1", "hl3", "cr0"], tex: "stone", texK: 1.2, rim: "lm1" },
  head: { ramp: ["ink", "ch0", "rd0", "rd1", "ch3"], tex: "fur", texK: 1.2, rim: "lm1" },
  eye: { ramp: ["ey0", "ey1", "ey1", "ey2"], emit: .45, spec: .05, glint: "lm3" },
  fang: { ramp: ["ch1", "ch3", "cr0", "cr1"], spec: .05, glint: "mn2", rim: "mn1" },
  maw: { ramp: ["ink", "ink", "ey0", "ey1"], emit: .05 },
});
// The tower: lit by the moon from the left and its own lamp; the body under it dark, seen from below, edged by the lamp above.
const TOWER_LIGHT = f({ key: [-.6, -.3, .7], keyK: .8, amb: .06, fill: .12, wrap: .3, gamma: 1.3, rim: [.6, -.6], rimK: 1.8, outline: "ink", rough: 0, line: 6, edgeRim: false });
const KITE_LIGHT = f({ key: [.15, -.55, .8], keyK: .5, amb: .03, fill: .02, wrap: .15, gamma: 1.5, rim: [0, -1], rimK: 1.5, outline: "ink", rough: .25, line: 8, edgeRim: false });
// The Kitefather seen from below, the lamp at (cx, ly): the tower (kiteTower: tower, gallery and lantern) and the body
// (kiteBody: carapace with its leg bases, the visor lifted on the face; eyes, chelicerae, fangs and maw; pedipalps). Its legs
// are kiteLegs (they run far down the frame).
function kiteTower(cx, ly) {
  const P = [], c = (a, b, r, m) => P.push({ k: "cap", a, b, r, m }), e = (q, r, m, rot = 0) => P.push({ k: "ell", c: q, r, m, rot });
  const bands = 6, y0 = ly + 15, y1 = ly + 92;
  for (let i = 0; i < bands; i++) { const a = y0 + (y1 - y0) * i / bands, b = y0 + (y1 - y0) * (i + 1) / bands, r = 14.5 + i * 1.7;
    P.push({ k: "cyl", c: [cx, a, b + .5], r, z: 0, m: i % 2 ? "red" : "cream" }); }
  e([cx - 4, ly + 40, 15], [1.8, 2.8, 1.6], "glass"); e([cx + 3, ly + 66, 18], [1.8, 2.8, 1.6], "glass"); // lit windows up the tower
  P.push({ k: "box", c: [cx, ly + 13, 4], s: [20, 2.6, 12], m: "iron", bev: 1.2 });
  for (const dx of [-18, -12, -6, 0, 6, 12, 18]) c([cx + dx, ly + 9, 14], [cx + dx, ly + 13, 14], [.7, .7], "iron");
  P.push({ k: "box", c: [cx, ly + 9, 6], s: [20, .7, 10], m: "iron", bev: .4 });
  P.push({ k: "cyl", c: [cx, ly - 11, ly + 11], r: 13, z: 0, m: "glass" });
  for (const dx of [-10, -5, 0, 5, 10]) c([cx + dx, ly - 10, 13], [cx + dx, ly + 10, 13], [.8, .8], "iron");
  e([cx, ly, 15], [4.4, 4.4, 2], "lens");
  e([cx, ly - 15, 0], [15, 8, 13], "red");
  c([cx, ly - 21, 6], [cx, ly - 31, 6], [1.3, .5], "iron");
  return P;
}
function kiteBody(cx, ly) {
  const P = [], c = (a, b, r, m) => P.push({ k: "cap", a, b, r, m }), e = (q, r, m, rot = 0) => P.push({ k: "ell", c: q, r, m, rot });
  // the carapace, low and broad, a ridge across its front; the leg bases (coxae) round it
  // pass 5: not a flat disc. The shell's rim, studded with pale knobs and short spines, overhangs a domed underside whose
  // plates radiate from the sternum in ridges; the whole mass bulges down toward us under the tower
  e([cx, ly + 100, 2], [57, 22, 16], "chitin");
  for (let i = 0; i <= 18; i++) { const a = Math.PI * (.02 + .96 * i / 18), ex = cx - Math.cos(a) * 56, ey = ly + 100 + Math.sin(a) * 21;
    e([ex, ey, 12], [2.6, 2.2, 2], i % 2 ? "knee" : "chitin");
    if (i % 3 === 1) c([ex, ey + 1, 12], [ex - Math.cos(a) * 3.5, ey + Math.sin(a) * 5 + 2, 12], [1.4, .3], "leg"); }
  e([cx, ly + 112, 12], [44, 19, 16], "chitin");
  for (let i = 0; i < 9; i++) { const a = Math.PI * (.12 + .76 * i / 8); c([cx - Math.cos(a) * 10, ly + 114 + Math.sin(a) * 5, 26], [cx - Math.cos(a) * 40, ly + 114 + Math.sin(a) * 15, 20], [2.2, 1.4], "ridge"); }
  e([cx, ly + 116, 22], [16, 9, 8], "chitin");
  for (const s of [-1, 1]) for (const [hx, hy] of [[30, -10], [44, -4], [48, 6], [34, 14]]) c([cx + s * 14, ly + 110, 14], [cx + s * hx, ly + 104 + hy, 10], [7, 5.6], "chitin");
  // the visor, lifted; its hinges; the face under it
  P.push({ k: "box", c: [cx, ly + 101, 28], s: [24, 5.5, 3], m: "stone", bev: 2.2 });
  for (const s of [-1, 1]) e([cx + s * 25, ly + 103, 30], [2.6, 2.6, 2.4], "iron");
  e([cx, ly + 134, 20], [29, 23, 19], "head");
  // eight eyes: four across, two above, one either side
  for (const [dx, dy, r] of [[-16, -6, 4.2], [-6, -4, 5.4], [6, -4, 5.4], [16, -6, 4.2], [-9, -15, 2.4], [9, -15, 2.4], [-24, 1, 2.6], [24, 1, 2.6]]) e([cx + dx, ly + 134 + dy, 38], [r, r, r * .8], "eye");
  // the chelicerae and the fangs, curving in; the maw between them, dark and red inside
  e([cx, ly + 160, 24], [9, 9, 5], "maw");
  for (const s of [-1, 1]) {
    e([cx + s * 12, ly + 156, 30], [10, 13, 10], "head", s * .25);
    chain(P, [[cx + s * 15, ly + 162, 36], [cx + s * 16, ly + 176, 38], [cx + s * 11, ly + 189, 39], [cx + s * 5, ly + 194, 40]], 3.6, .6, "fang");
    chain(P, [[cx + s * 30, ly + 144, 20], [cx + s * 42, ly + 160, 22], [cx + s * 40, ly + 178, 26], [cx + s * 34, ly + 188, 28]], 3.6, 2.2, "leg");
    e([cx + s * 42, ly + 160, 24], [3, 3, 3], "knee");
  }
  return P;
}
// Its eight legs from below: thighs up and out to high knees, long shins down out of the frame to the rocks, bristled.
// `near` the pairs in front of the body (else the far, back pair).
function kiteLegs(cx, ly, near) {
  const P = [], hip = ly + 104, m = near ? "leg" : "legFar";
  // per side: [hip dx, hip dy, knee dx, knee dy, foot dx, foot dy]
  const L = [[-30, -10, -66, -88, -96, -150], [-44, -4, -84, -46, -96, 200], [-48, 6, -86, 40, -92, 330], [-34, 14, -62, 112, -78, 440]];
  for (const s of [-1, 1]) L.forEach(([hx, hy, kx, ky, fx, fy], i) => {
    if ((i === 0) === near) return;
    const hp = [cx - s * hx, hip + hy], k = [cx - s * kx, hip + ky], ft = [cx - s * fx, hip + fy], j = [(k[0] * 2 + ft[0]) / 3, (k[1] * 2 + ft[1]) / 3];
    chain(P, [[hp[0], hp[1], 8], [(hp[0] + k[0]) / 2, (hp[1] + k[1]) / 2, 7], [k[0], k[1], 4]], 5.6, 3.6, m);
    P.push({ k: "ell", c: [k[0], k[1], 6], r: [4.6, 4.6, 4], m: "knee" });
    chain(P, [[k[0], k[1], 4], [j[0], j[1], 3]], 3.8, 2.8, m);
    P.push({ k: "ell", c: [j[0], j[1], 5], r: [3.2, 3.2, 3], m: "knee" });
    chain(P, [[j[0], j[1], 3], [ft[0], ft[1], 2]], 2.8, 1.4, m);
    // bristles along the shin, swept toward the foot
    const dx = ft[0] - k[0], dy = ft[1] - k[1], L2 = Math.hypot(dx, dy), ux = dx / L2, uy = dy / L2;
    for (let d = 10; d < L2 - 8; d += 9) { const r = 3.6 - 2.2 * d / L2, px = k[0] + ux * d, py = k[1] + uy * d, sd = (d / 9) % 2 ? 1 : -1;
      P.push({ k: "cap", a: [px - uy * r * sd, py + ux * r * sd, 4], b: [px - uy * (r + 3) * sd + ux * 3, py + ux * (r + 3) * sd + uy * 3, 4], r: [.6, .4], m }); }
  });
  return P;
}

// ------------------------------------------------------------------ the carrier (profile, bow to the right)
const SHIP_MATS = f({
  hull: { ramp: ["ink", "hl0", "hl1", "hl2", "hl3", "hl4"], tex: "metal", texK: .7, rim: "mn0", spec: .02, glint: "mn1" },
  deck: { ramp: ["ink", "hl0", "hl1", "hl2"], tex: "metal", rim: "mn0" },
  dark: { ramp: ["ink", "ink", "hl0"] },
  boot: { ramp: ["ink", "rd0", "rd1"], rim: "mn0" },
  isle: { ramp: ["ink", "hl0", "hl1", "hl2", "hl3"], tex: "plate", rim: "mn1" },
  win: { ramp: ["lm1", "lm2", "lm3"], emit: .9 },
  red: { ramp: ["rd1", "rl", "lm3"], emit: .9 },
  white: { ramp: ["mn1", "mn2"], emit: .9 },
  foam: { ramp: ["se4", "fl0", "fl1"], emit: .3 },
});
const SHIP_LIGHT = f({ key: [.7, -.45, .55], keyK: .75, amb: .05, fill: .1, wrap: .3, gamma: 1.3, rim: [-.4, -1], rimK: 2, outline: "ink", rough: 0, line: 3 });
// The carrier, `k` pixels a unit (about 100 units long), its waterline at y = 0 of the painting's own origin (ox, oy).
function carrierParts(k, ox, oy) {
  const P = [], X = (x) => ox + x * k, Y = (y) => oy + y * k, box = (x, y, z, sx, sy, sz, m, bev = 1) => P.push({ k: "box", c: [X(x), Y(y), z * k], s: [sx * k, sy * k, sz * k], m, bev: bev * k });
  const mem = (pts, z, m, tilt) => P.push({ k: "mem", pts: pts.map(([x, y]) => [X(x), Y(y)]), z: z * k, m, tilt });
  // the hull's side: the upper strakes leaning out toward the deck (catching the light), the lower turning under (in shade)
  mem([[4, -11], [90, -11], [92, -6], [6, -6]], 7, "hull", [0, -.35]);
  mem([[6, -6], [92, -6], [88, 0], [9, 0]], 7, "hull", [0, .45]);
  mem([[88, -11], [102, -12.5], [96, -6], [90, 0], [86, 0], [90, -6]], 7.5, "hull", [.55, -.2]); // the raked, flared bow
  mem([[-1, -12], [6, -11], [7, -3], [2, -5]], 7, "hull", [-.4, .1]); // the stern overhang
  box(48, -.7, .5, 40, .8, 7, "boot", .4); // the red boot topping at the water
  // the flight deck overhanging the hull, the angled deck's sponson bulging out midships, the hangar's elevator openings
  box(50, -11.8, 1, 52, 1.1, 8, "deck", .6);
  box(36, -9.8, 2.5, 15, 1.4, 8, "hull", .8);
  box(24, -7.6, 1, 4.5, 2.2, 7.4, "dark", .3); box(56, -7.6, 1, 4, 2.2, 7.4, "dark", .3);
  // a row of lit scuttles and the boat deck's lights
  for (let i = 0; i < 18; i++) if (i % 4 !== 1) box(10 + i * 4.6, -4.2, 7.6, .45, .35, .2, "win", .1);
  for (let i = 0; i < 9; i++) box(9 + i * 10, -10.6, 9, .4, .3, .2, i % 3 ? "win" : "red", .1);
  // the island: aft of midships on the far side, three tiers of windows, the mast and its radar
  box(66, -17, -2, 7, 5, 3, "isle", .8); box(66.5, -24, -2, 5.6, 2.2, 3, "isle", .6); box(67, -28, -2, 4.4, 1.8, 3, "isle", .5);
  for (let i = 0; i < 6; i++) box(61.5 + i * 1.9, -24.2, 1.2, .5, .5, .2, "win", .1);
  for (let i = 0; i < 4; i++) box(64.4 + i * 1.8, -28.3, 1.2, .5, .45, .2, "win", .1);
  box(63, -18, 1.2, .5, .5, .2, "win", .1); box(69, -15.5, 1.2, .5, .5, .2, "win", .1);
  P.push({ k: "cap", a: [X(67), Y(-29.8), 0], b: [X(67.4), Y(-40), 0], r: [.6 * k, .3 * k], m: "isle" });
  P.push({ k: "cap", a: [X(64), Y(-35), 0], b: [X(70.5), Y(-35.4), 0], r: [.35 * k, .35 * k], m: "isle" });
  box(67.2, -32, 0, 2.2, .9, 1, "isle", .3);
  P.push({ k: "ell", c: [X(67.4), Y(-40.4), .5 * k], r: [.6 * k, .6 * k, .6 * k], m: "red" });
  // aircraft parked along the deck (low dark shapes, tails up, wings folded)
  for (const x of [12, 19, 26, 33, 80, 87]) { box(x, -13.4, 4, 2.8, .55, 1, "dark", .2); P.push({ k: "cap", a: [X(x - 2), Y(-13.6), 5 * k], b: [X(x - 2.4), Y(-15.6), 5 * k], r: [.45 * k, .3 * k], m: "isle" }); }
  // running lights: red to port (this side), white at the stern
  box(95, -11.6, 9, .6, .6, .2, "red", .1); box(1, -11.8, 9, .5, .5, .2, "white", .1);
  // foam at the bow and a short wake at the stern
  box(99, .4, 7, 5, .55, 1, "foam", .3); box(93, .3, 7, 3, .4, 1, "foam", .3); box(-3, .4, 7, 7, .5, 1, "foam", .3);
  return P;
}
// The carrier and its broken reflection in the water below it (dark streaks, a few lit flecks).
function paintCarrier(k, w, h, ox, oy) {
  const b = paintBody(carrierParts(k, ox, oy), { w, h, mats: SHIP_MATS, light: SHIP_LIGHT, seed: 5301 });
  const names = b.names.slice(), idx = (nm) => { let i = names.indexOf(nm); if (i < 0) { names.push(nm); i = names.length - 1; } return i; };
  const g = Int16Array.from(b.grid), dark = idx("se0"), mid = idx("se1"), fl = idx("fl0");
  for (let y = oy + 1; y < h; y++) { const d = y - oy; for (let x = 0; x < w; x++) { const src = (oy - d * 1.2) | 0; if (src < 0) continue; const v = b.grid[src * w + x]; if (v < 0) continue;
    const n = vnoise(x / 7, y * 1.3, 5307); if (n < .35 + d * .04) continue; g[y * w + x] = b.names[v] === "win" || ["lm1", "lm2", "lm3"].includes(b.names[v]) ? fl : n > .7 ? mid : dark; } }
  return { w, h, grid: g, names };
}
// ------------------------------------------------------------------ the deckhand
// A deckhand in a hooded foul-weather coat, painted side on (walking right, two frames; braced, lurching back) or from behind
// (walking up the deck, two frames; standing; looking up). Backlit: dark, with a lit rim.
const CREW_MATS = f({
  coat: { ramp: ["ink", "hl0", "hl1", "hl2"], tex: "soft", rim: "mn1" },
  hood: { ramp: ["ink", "hl0", "hl1"], rim: "mn1" },
  skin: { ramp: ["ch1", "ch2", "ch3", "cr0"], rim: "mn2" },
  boot: { ramp: ["ink", "ch0"], rim: "mn0" },
  stripe: { ramp: ["hl1", "lm0", "lm1"], emit: .1 }, // the coat's reflective band
  scarf: { ramp: ["ink", "rd0", "rd1", "rd2"], tex: "fur", texK: .5, rim: "mn1" },
  belt: { ramp: ["ink", "ink", "ch1", "ch2"], spec: .1, glint: "mn1" },
});
const CREW_LIGHT = f({ key: [.6, -.5, .4], keyK: .45, amb: .03, fill: .05, wrap: .15, gamma: 1.5, rim: [-.6, -.8], rimK: 2.4, outline: "ink", rough: .15, line: 3 });
// side on, facing right; `ph` the stride (-1..1), `lean` forward (radians-ish), `arm` out (0..1); 30 px tall, feet at y 38
function crewSide({ ph = 0, lean = 0, arm = 0 }, k = 1) {
  const P = [], o = [13 * k, 38 * k], X = (x, y) => o[0] + (x - y * lean) * k, Y = (y) => o[1] + y * k;
  const c = (a, b, r, m) => P.push({ k: "cap", a: [X(a[0], a[1]), Y(a[1]), a[2] * k], b: [X(b[0], b[1]), Y(b[1]), b[2] * k], r: r.map((v) => v * k), m });
  const e = (q, r, m) => P.push({ k: "ell", c: [X(q[0], q[1]), Y(q[1]), q[2] * k], r: r.map((v) => v * k), m });
  // legs
  c([0, -15, 0], [ph * 4, -7, 0], [2.2, 1.9], "coat"); c([ph * 4, -7, 0], [ph * 5.5, -1, 0], [1.8, 1.6], "coat"); e([ph * 5.5 + 1.2, -.8, 1], [2.2, 1, 1.4], "boot");
  c([0, -15, -2], [-ph * 4, -7, -2], [2.2, 1.9], "hood"); c([-ph * 4, -7, -2], [-ph * 5.5, -1, -2], [1.8, 1.6], "hood"); e([-ph * 5.5 + 1.2, -.8, -1], [2.2, 1, 1.4], "boot");
  // the coat
  c([0, -27, 1], [0, -15, 1], [4.2, 4.6], "coat"); P.push({ k: "box", c: [X(0, -18.5), Y(-18.5), 3.5 * k], s: [4.3 * k, .7 * k, 1.5 * k], m: "stripe", bev: .3 * k });
  // arms: swinging, or the near one thrown out
  c([.5, -26, 3], [-ph * 3 + arm * 6, -20 - arm * 6, 3], [1.6, 1.4], "coat"); c([-ph * 3 + arm * 6, -20 - arm * 6, 3], [-ph * 4 + arm * 10, -15 - arm * 9, 3], [1.4, 1.2], "coat");
  e([-ph * 4 + arm * 10, -14.5 - arm * 9, 3], [1.1, 1.1, 1], "skin");
  c([-.5, -26, -2], [ph * 3, -20, -2], [1.6, 1.4], "hood"); c([ph * 3, -20, -2], [ph * 4, -15, -2], [1.4, 1.2], "hood");
  // the head in its hood, the face turned to the bay (toward us a little)
  e([.6, -31, 1], [3.3, 3.5, 3], "hood"); e([2.4, -30.6, 3], [1.5, 2, 1.2], "skin");
  // pass 5: the coat's hem flaring at the knee, a belt with a buckle, the collar turned up, the brow and nose catching
  // the light, gloves, and a scarf streaming back in the wind (her one warm colour against the night)
  e([-.3, -14.6, 1.5], [4.9, 1.8, 4.2], "coat"); P.push({ k: "box", c: [X(0, -21), Y(-21), 3.6 * k], s: [4.5 * k, .55 * k, 1.4 * k], m: "belt", bev: .2 * k });
  e([1.4, -21, 5], [.7, .6, .5], "stripe"); e([.2, -27.4, 3], [3.4, 1.6, 3], "hood");
  c([3.3, -31.8, 4], [3.9, -30.4, 4], [.5, .4], "skin"); c([2.4, -32.8, 4.4], [3.6, -32.6, 4.4], [.45, .35], "hood");
  e([-ph * 4 + arm * 10, -14.5 - arm * 9, 3.5], [1.25, 1.25, 1.1], "boot");
  c([-.5, -27.6, 3], [-4.5, -28.4 - arm * 2, 2], [1.5, 1.1], "scarf"); c([-4.5, -28.4 - arm * 2, 2], [-8, -27 - arm * 3 + ph, 2], [1.1, .6], "scarf");
  return P;
}
// from behind, walking up the frame; `ph` stride, `look` 0 ahead .. 1 head tilted right back, looking up; feet at y 38
function crewBack({ ph = 0, look = 0 }, k = 1) {
  const P = [], o = [12 * k, 38 * k], X = (x) => o[0] + x * k, Y = (y) => o[1] + y * k;
  const c = (a, b, r, m) => P.push({ k: "cap", a: [X(a[0]), Y(a[1]), a[2] * k], b: [X(b[0]), Y(b[1]), b[2] * k], r: r.map((v) => v * k), m });
  const e = (q, r, m) => P.push({ k: "ell", c: [X(q[0]), Y(q[1]), q[2] * k], r: r.map((v) => v * k), m });
  for (const s of [-1, 1]) { const lift = s * ph; c([s * 2, -15, 0], [s * 2.4, -7 - Math.max(0, lift) * 2, 0], [2.3, 2], "coat"); c([s * 2.4, -7 - Math.max(0, lift) * 2, 0], [s * 2.6, -1 - Math.max(0, lift) * 2.5, 0], [1.9, 1.7], "coat"); e([s * 2.6, -.6 - Math.max(0, lift) * 2.5, 0], [1.8, 1.1, 1.4], "boot"); }
  c([0, -27, 0], [0, -15, 0], [5, 5.4], "coat"); P.push({ k: "box", c: [X(0), Y(-18.5), 5 * k], s: [5.2 * k, .7 * k, 1 * k], m: "stripe", bev: .3 * k });
  for (const s of [-1, 1]) { c([s * 4.4, -26, 0], [s * 5.6, -19 + s * ph, 0], [1.7, 1.5], "coat"); c([s * 5.6, -19 + s * ph, 0], [s * 5.9, -14 + s * ph, 0], [1.5, 1.3], "coat"); }
  e([0, -31.5 + look * .8, 0], [3.6, 3.6 - look * .4, 3.4], "hood");
  return P;
}
const paintCrew = (P, w = 26, h = 40, light = CREW_LIGHT) => paintBody(P, { w, h, mats: CREW_MATS, light, seed: 5311 });
// Head and shoulders from behind, big, over the shoulder: the hood turned `turn` (-1 looking left .. 1 looking right).
function crewBust(turn) {
  const P = [], cx = 60, e = (q, r, m, rot = 0) => P.push({ k: "ell", c: q, r, m, rot }), c = (a, b, r, m) => P.push({ k: "cap", a, b, r, m });
  // the shoulders of a heavy coat, sloping; a turned-up collar; creases across the back
  e([cx, 128, 0], [56, 26, 22], "coat"); e([cx - turn * 4, 104, 8], [36, 18, 18], "coat");
  c([cx - 34, 108, 6], [cx - 56, 140, 6], [14, 18], "coat"); c([cx + 34, 108, 6], [cx + 56, 140, 6], [14, 18], "coat");
  c([cx - 20, 92, 20], [cx + 20, 92, 20], [6, 6], "coat");
  for (const [x0, y0, x1, y1] of [[-28, 118, -6, 126], [8, 124, 30, 116], [-18, 134, 14, 136]]) c([cx + x0, y0, 22], [cx + x1, y1, 22], [1.4, 1.4], "hood");
  // the hood, turned: its peak, its edge, and past it the line of her cheek and nose catching the light
  e([cx + turn * 6, 66, 10], [17, 20, 16], "hood"); e([cx + turn * 3, 50, 12], [11, 8, 10], "hood");
  c([cx + turn * 17, 52, 16], [cx + turn * 20, 84, 18], [3, 4], "hood");
  // her face in profile past the hood's edge: brow, nose, lips, chin
  e([cx + turn * 21, 70, 14], [5, 10, 6], "skin"); c([cx + turn * 24, 62, 14], [cx + turn * 26, 64, 14], [1.6, 1.4], "skin");
  c([cx + turn * 25, 66, 15], [cx + turn * 30, 72, 15], [2, 1.2], "skin"); e([cx + turn * 26, 77, 15], [2.2, 1.6, 2], "skin"); e([cx + turn * 23, 82, 15], [3, 2.4, 3], "skin");
  P.push({ k: "box", c: [cx - turn * 32, 112, 22], s: [6, 1.2, 1], m: "stripe", bev: .4 });
  return P;
}
// ------------------------------------------------------------------ shot 1: the bay from far off
const BAY = f({ sea: 174, moon: [92, 96, 15], lamp: [154, 46], ship: f({ x0: 24, x1: 44, y: 240 }) });
function* bayScene(calm) {
  const w = W0, h = H0, { sea, lamp } = BAY, far = blank(w, h), near = blank(w, h);
  // the headlands: two great rocks with the channel between, backlit by the moon (lit lips toward the gap)
  const L = [[-4, 40], [10, 34], [24, 42], [34, 56], [44, 70], [52, 92], [60, 118], [66, 142], [72, 160], [76, sea + 1], [-4, sea + 1]];
  const R = [[184, 58], [170, 62], [160, 76], [146, 78], [138, 88], [130, 112], [122, 136], [114, 156], [108, sea + 1], [184, sea + 1]];
  const rock = { cell: 8, stretch: [.8, 1.4], value: .02, gain: .7, grain: .04, dither: .3, lipW: 1, lipMin: .4, crack: .12, ledge: 4 };
  paintRock(far, w, h, L, { ...rock, ramp: ["ink", "rk0", "rk1", "rk2", "rk3", "rk4"], key: [.7, -.4, .4], slope: .3, lip: "mn0", seed: 5321 });
  paintRock(far, w, h, R, { ...rock, ramp: ["ink", "rk0", "rk1", "rk2", "rk3", "rk4", "rk5"], key: [-.5, -.6, .4], slope: -.3, lip: "lm1", seed: 5322,
    light: [{ x: lamp[0], y: lamp[1] + 14, r: 40, sx: 1, sy: .7, k: .35 }] });
  yield;
  // the lighthouse on the right-hand rock: the Kitefather, its legs dark on the dark rock (you would not see them unless you knew)
  paintInto(far, w, h, partsAt(scaleBy(kiteMini(), 1.5), lamp[0] - 45, lamp[1] - 18), { mats: KITE_MATS, light: { ...TOWER_LIGHT, outline: "ink" }, seed: 5323 }, [lamp[0] - 45, lamp[1] - 30, 90, 110]);
  yield;
  // the near shore we watch from: black rock in the corners, wet lips catching the moon
  const shore = { cell: 7, stretch: [1.3, .9], value: 0, gain: .45, grain: .05, dither: .3, lip: "fl0", lipW: 1, lipMin: .3, crack: .12, ledge: 3 };
  paintRock(near, w, h, [[-4, 262], [10, 258], [22, 266], [34, 280], [44, 298], [52, 312], [58, h + 4], [-4, h + 4]], { ...shore, ramp: ["ink", "rk0", "rk1", "rk2", "rk3"], key: [.5, -.6, .5], seed: 5324 });
  paintRock(near, w, h, [[184, 284], [166, 288], [152, 298], [140, 310], [134, h + 4], [184, h + 4]], { ...shore, ramp: ["ink", "rk0", "rk1", "rk2"], key: [-.4, -.6, .5], seed: 5325 });
  yield;
  const ship = paintCarrier(1, 108, 54, 3, 44);
  yield;
  const { x0, x1, y } = BAY.ship, dur = KITE_SCENE.shots.bay / 1000;
  const scene = {
    id: "kiteBay", w, h, period: 8, still: .3, seed: 5331, palette: KITE_SCENE_PALETTE,
    layers: [
      { id: "sky", kind: "sky", stops: [[0, "sk0"], [50, "sk1"], [100, "sk2"], [140, "sk3"], [164, "sk4"], [176, "sk5"]] },
      { id: "stars", kind: "stars", area: [0, 0, w, 120], count: 70, ramp: ["sk3", "sk5", "mn1", "mn2"], twinkle: calm ? 0 : .4, dim: 2.2, seed: 11 },
      { id: "moon", kind: "disc", x: BAY.moon[0], y: BAY.moon[1], r: BAY.moon[2], ramp: ["mn0", "mn1", "mn2"], light: [.3, -.6], texture: .2 },
      { kind: "glow", x: BAY.moon[0], y: BAY.moon[1], r: 52, tint: "mn0", amounts: [.12, .22, .34], into: ["sk1", "sk2", "sk3", "sk4", "sk5", "mn0"], only: ["sky"], falloff: 1.5 },
      smokeOf(calm, "clouds", [0, 20, w, 110], { scale: [52, 16], ramp: ["sk1", "sk2", "sk3", "sk4"], rim: "mn0", rimAt: .45, threshold: .56, profile: [0, .45, 1], light: [-.1, 1], lit: .6, speed: [1, 0], warpSpeed: [-1, 1], seed: 5332 }),
      gridSprite("far", far, w, h),
      { kind: "glow", x: lamp[0], y: lamp[1], r: 30, tint: "lm2", amounts: [.18, .34, .5], into: ["sk2", "sk3", "sk4", "rk2", "rk3", "rk4", "rk5", "lm1", "lm2", "cr1", "rd2"], only: ["sky", "far", "clouds"], falloff: 1.7, ...(calm ? {} : { flicker: .08 }) },
      beamLayer("beam", lamp[0], lamp[1], [0, 0, w, sea + 30], 190, [[0, 3.6], [dur * .55, 3.15], [dur, 2.75]], calm, 16),
      { id: "sea", kind: "sea", area: [0, sea, w, h - sea], ramp: ["se0", "se1", "se2", "se3", "se4"], cycles: calm ? 0 : 2, streak: [22, 5], value: [.45, .28], chop: .7, glint: { x: BAY.moon[0], w0: 3, w1: 30, ramp: ["se4", "fl0", "fl1"] } },
      { kind: "glow", x: 126, y: sea + 8, r: 30, squash: 3, tint: "lm1", amounts: [.15, .3], into: ["se1", "se2", "se3", "se4", "fl0", "lm1", "lm2"], only: ["sea"], falloff: 1.4 },
      smokeOf(calm, "mistFar", [0, sea - 18, w, 36], { scale: [40, 8], ramp: ["sk3", "sk4", "sk5"], threshold: .56, profile: [0, .5, 1], light: [0, -1], lit: .5, speed: [2, 0], warpSpeed: [-1, 0], seed: 5333 }),
      { id: "ship", kind: "image", sprite: spriteOf({ idle: [ship] }, [3, 44]), keys: [{ t: 0, x: x0, y }, { t: calm ? 0 : dur, x: calm ? x1 - 6 : x1, y }], area: [0, y - 46, w, 58] },
      { kind: "glow", x: 170, y: 200, r: 110, squash: 1, tint: "lm1", amounts: [.12, .22], into: ["hl1", "hl2", "hl3", "hl4", "lm1", "mn0"], only: ["ship"], falloff: 1.4 },
      smokeOf(calm, "mistNear", [0, 244, w, 52], { scale: [36, 9], ramp: ["se2", "se3", "sk3"], threshold: .6, profile: [0, .5, 1], light: [0, -1], lit: .5, speed: [3, 0], warpSpeed: [-1, 1], seed: 5334 }),
      gridSprite("near", near, w, h),
      { kind: "particles", area: [0, 262, w, 50], count: calm ? 12 : 40, drift: [8, -26], wobble: 3, bob: 1, ramp: ["se4", "fl0", "fl1"], cycles: 2, spread: 2, seed: 5335 },
    ],
  };
  return scene;
}
// The Kitefather tiny on its rock (in a 60x60 window, lamp at (30, 12)): tower, lamp, and spindly legs down the rock.
function kiteMini() {
  const P = [], cx = 30, ly = 12, c = (a, b, r, m) => P.push({ k: "cap", a, b, r, m });
  for (let i = 0; i < 4; i++) P.push({ k: "cyl", c: [cx, ly + 4 + i * 4.5, ly + 8.6 + i * 4.5], r: 3.6 + i * .4, z: 0, m: i % 2 ? "red" : "cream" });
  P.push({ k: "box", c: [cx, ly + 3.4, 3], s: [5, .8, 3], m: "iron", bev: .4 });
  P.push({ k: "cyl", c: [cx, ly - 2.5, ly + 3], r: 3.2, z: 0, m: "glass" });
  P.push({ k: "ell", c: [cx, ly - 4, 0], r: [3.8, 2.2, 3], m: "red" });
  P.push({ k: "ell", c: [cx, ly + 23, 2], r: [8, 3, 3], m: "chitin" });
  for (const s of [-1, 1]) for (const [kx, ky, fx, fy] of [[7, 8, 12, 36], [10, 13, 16, 40], [11, 19, 18, 44], [9, 25, 14, 46]]) {
    c([cx + s * 5, ly + 23, 2], [cx + s * kx, ly + ky, 2], [.7, .55], "legMini"); c([cx + s * kx, ly + ky, 2], [cx + s * fx, ly + fy, 2], [.55, .45], "legMini"); }
  return P;
}

// ------------------------------------------------------------------ shot 2: the deck
const DECK = f({ rail: 214, moon: [40, 58, 13], lamp: [118, 152] });
function* deckScene(calm) {
  const w = W0 + SH * 2, h = H0 + SH * 2, { rail, lamp } = DECK, back = blank(w, h), front = blank(w, h);
  // the far rocks and the channel low on the horizon, the lighthouse on the right-hand one
  paintRock(back, w, h, [[-4, 176], [16, 168], [34, 172], [52, 180], [64, 188], [-4, 190]], { ramp: ["sk2", "sk3", "sk4"], cell: 5, value: .1, gain: .5, lip: "sk5", lipW: 1, seed: 5341 });
  paintRock(back, w, h, [[96, 190], [110, 178], [126, 168], [140, 162], [156, 164], [172, 158], [w + 4, 162], [w + 4, 190]], { ramp: ["sk2", "sk3", "sk4"], cell: 5, value: .1, gain: .5, lip: "lm1", lipW: 1, seed: 5342 });
  paintInto(back, w, h, partsAt(kiteMini().filter((q) => q.m !== "legMini" && q.m !== "chitin"), lamp[0] - 30, lamp[1] - 12), { mats: KITE_MATS, light: { ...TOWER_LIGHT, outline: null }, seed: 5343 }, [lamp[0] - 30, lamp[1] - 24, 60, 64]);
  yield;
  // the deck: non-skid plate, its edge lit, painted lines, tie-down rows; the catwalk rail and its stanchions
  paintBand(front, w, h, [[-4, rail + 6], [w + 4, rail + 6], [w + 4, h + 4], [-4, h + 4]], ["hl2", "hl1", "hl1", "hl0", "hl0", "ink"], rail + 6, h, { tx: 14, ty: 2, grain: .25, seed: 5344 });
  for (let x = 0; x < w; x++) { front[(rail + 6) * w + x] = "hl4"; front[(rail + 7) * w + x] = "hl3"; }
  for (const [yy, dash] of [[rail + 20, 9], [rail + 52, 14]]) for (let x = 0; x < w; x++) if ((x % (dash * 2)) < dash) { front[yy * w + x] = "cr0"; if (yy > rail + 30) front[(yy + 1) * w + x] = "cr0"; }
  for (let i = 0; i < 12; i++) for (const yy of [rail + 34, rail + 76]) { const x = 8 + i * 16 + (yy > rail + 50 ? 6 : 0), p = yy * w + x; if (x < w) { front[p] = "ink"; front[p + 1] = "hl3"; } }
  for (let x = 0; x < w; x++) { front[(rail - 8) * w + x] = "hl3"; front[(rail - 3) * w + x] = "hl2"; }
  for (let x = 4; x < w; x += 15) for (let y = rail - 9; y <= rail + 5; y++) front[y * w + x] = y < rail - 7 ? "mn0" : "hl1";
  for (let x = 0; x < w; x += 2) for (let y = rail - 7; y < rail - 3; y++) if (((x + y) & 3) === 0) front[y * w + x] = "hl1"; // the safety net's mesh
  yield;
  // the island: a wall of grey steel at the right, plated and riveted, its lit edge toward the lamp, tiers of windows
  paintIsland(front, w, h, w - 46, 18);
  yield;
  const K = 2.1, crew = (o) => paintCrew(crewSide(o, K), 58, 84, { ...CREW_LIGHT, key: [-.7, -.4, .5], keyK: .75, amb: .06, fill: .1, rimK: 1.6 });
  const frames = { walk: [crew({ ph: .8 }), crew({ ph: -.8 })], brace: [crew({ ph: .9, lean: -.12, arm: .9 })] };
  yield;
  const dur = KITE_SCENE.shots.deck / 1000, hit = 1.05, fy = rail + 46;
  const crewKeys = calm ? [{ t: 0, x: 78, y: fy, pose: "walk" }] : [{ t: 0, x: 40, y: fy, pose: "walk" }, { t: hit, x: 82, y: fy, pose: "walk" }, { t: hit + .02, pose: "brace" }, { t: hit + .35, x: 78, y: fy }, { t: dur, x: 78, y: fy, pose: "brace" }];
  const scene = {
    id: "kiteDeck", w, h, period: 8, still: .3, seed: 5351, palette: KITE_SCENE_PALETTE,
    layers: [
      { id: "sky", kind: "sky", stops: [[0, "sk0"], [60, "sk1"], [110, "sk2"], [150, "sk3"], [176, "sk4"], [188, "sk5"]] },
      { id: "stars", kind: "stars", area: [0, 0, w, 130], count: 60, ramp: ["sk3", "sk5", "mn1", "mn2"], twinkle: calm ? 0 : .4, dim: 2.2, seed: 13 },
      { id: "moon", kind: "disc", x: DECK.moon[0], y: DECK.moon[1], r: DECK.moon[2], ramp: ["mn0", "mn1", "mn2"], light: [.4, -.5], texture: .2 },
      { kind: "glow", x: DECK.moon[0], y: DECK.moon[1], r: 44, tint: "mn0", amounts: [.12, .22, .34], into: ["sk1", "sk2", "sk3", "sk4", "sk5", "mn0"], only: ["sky"], falloff: 1.5 },
      smokeOf(calm, "clouds", [0, 30, w, 110], { scale: [52, 15], ramp: ["sk1", "sk2", "sk3", "sk4"], rim: "mn0", rimAt: .45, threshold: .57, profile: [0, .45, 1], light: [-.3, 1], lit: .6, speed: [1, 0], warpSpeed: [-1, 1], seed: 5352 }),
      gridSprite("back", back, w, h),
      { kind: "glow", x: lamp[0], y: lamp[1], r: 22, tint: "lm2", amounts: [.18, .34, .5], into: ["sk2", "sk3", "sk4", "sk5", "lm1", "lm2", "cr1"], only: ["sky", "back", "clouds"], falloff: 1.7 },
      beamLayer("beam", lamp[0], lamp[1], [0, 0, w, rail], 170, [[0, 3.0], [dur, 2.5]], calm, 12),
      { id: "sea", kind: "sea", area: [0, 189, w, rail - 189], ramp: ["se0", "se1", "se2", "se3", "se4"], cycles: calm ? 0 : 2, streak: [22, 6], value: [.42, .3], chop: .7, glint: { x: DECK.moon[0], w0: 4, w1: 16, ramp: ["se4", "fl0", "fl1"] } },
      smokeOf(calm, "seaMist", [0, 180, w, 34], { scale: [40, 8], ramp: ["sk3", "sk4", "sk5"], threshold: .57, profile: [0, .5, 1], light: [0, -1], lit: .5, speed: [2, 0], warpSpeed: [-1, 0], seed: 5353 }),
      gridSprite("front", front, w, h),
      { id: "crew", kind: "image", sprite: spriteOf(frames, [27, 80], 4), keys: crewKeys, area: [0, rail - 60, w - 46, 130] },
      { kind: "glow", x: 60, y: rail + 10, r: 70, squash: 2.2, tint: "mn0", amounts: [.12, .24], into: ["hl1", "hl2", "hl3", "hl4", "mn0", "mn1"], only: ["front"], falloff: 1.4 },
      smokeOf(calm, "spray", [0, rail + 8, w, 40], { scale: [34, 8], ramp: ["hl2", "hl3", "se4"], threshold: .62, profile: [0, .5, 1], light: [0, -1], lit: .5, speed: [3, 0], warpSpeed: [-1, 1], seed: 5354 }),
      { kind: "particles", area: [0, rail - 30, w, 40], count: calm ? 10 : 34, drift: [14, -18], wobble: 3, bob: 1, ramp: ["se4", "fl0", "fl1"], cycles: 2, spread: 2, seed: 5355 },
    ],
  };
  return scene;
}

// The carrier's island, hand-laid in a grid: a stepped tower of steel plates from (x0, y0) to the foot of the frame, its left
// edge lit warm by the lamp across the water, plate seams and rivets, rows of lit windows and the bridge's band, the mast.
function paintIsland(out, W, H, x0, y0) {
  const ramp = ["ink", "hl0", "hl1", "hl2", "hl3"], put = (x, y, c) => { if (x >= 0 && y >= 0 && x < W && y < H) out[y * W + x] = c; };
  const left = (y) => x0 + (y < y0 + 34 ? 12 : y < y0 + 70 ? 6 : 0);
  for (let y = y0; y < H; y++) { const L = left(y), plate = (y - y0) % 16;
    for (let x = L; x < W; x++) { const u = (x - L) / (W - L), b = vnoise(x / 3, y / 3, 5347) * .25 + ((x * 7 + y * 13) % 4) / 16;
      let v = .78 - u * .7 + b - (y > H - 60 ? (y - H + 60) / 120 : 0); if (plate === 0) v -= .45; else if (plate === 1) v += .2; if ((x - L) % 13 === 0) v -= .3;
      let c = ramp[Math.max(0, Math.min(4, Math.floor(v * 4.6)))]; if (x - L < 1 && y > y0 + 2) c = "lm1"; else if (x - L < 2) c = "hl4"; if (plate === 3 && (x - L) % 6 === 3) c = "hl3";
      put(x, y, c); }
    if (y === y0 + 34 || y === y0 + 70) for (let x = L; x < W; x++) put(x, y - 1, "mn0"); }
  // windows: the bridge's long band, then rows of small panes down the tower (a few dark)
  for (let x = x0 + 14; x < W - 2; x++) { put(x, y0 + 42, "lm1"); put(x, y0 + 43, (x % 5) ? "lm2" : "ink"); put(x, y0 + 44, (x % 5) ? "lm1" : "ink"); put(x, y0 + 41, "ink"); put(x, y0 + 45, "ink"); }
  for (const yy of [y0 + 14, y0 + 24, y0 + 84, y0 + 100, y0 + 116, y0 + 148]) for (let i = 0; i < 5; i++) { const x = left(yy) + 6 + i * 8; if ((i * 7 + yy) % 5 === 1) continue; put(x, yy, "lm2"); put(x + 1, yy, "lm1"); put(x, yy + 1, "lm0"); put(x + 1, yy + 1, "lm0"); }
  // the mast, its yard, the beacon
  for (let y = y0 - 26; y < y0; y++) put(x0 + 24, y, y < y0 - 20 ? "hl3" : "hl2");
  for (let x = x0 + 16; x < x0 + 33; x++) put(x, y0 - 18, "hl2");
  put(x0 + 24, y0 - 27, "rl"); put(x0 + 23, y0 - 27, "rd1"); put(x0 + 25, y0 - 27, "rd1");
  // a ladder down the lit face
  for (let y = y0 + 72; y < H - 40; y++) { put(x0 + 3, y, "hl3"); put(x0 + 6, y, "hl3"); if (y % 4 === 0) { put(x0 + 4, y, "hl2"); put(x0 + 5, y, "hl2"); } }
}

// ------------------------------------------------------------------ shot 3: the bow, and the web coming down
const BOW = f({ moon: [100, 40, 12], deck: 238, hub: [94, -30] });
function* bowScene(calm) {
  const w = W0 + SH * 2, h = H0 + SH * 2, { deck } = BOW, back = blank(w, h), front = blank(w, h);
  // the channel's two rocks, close now and towering, rimmed by the moon and warmed from above by the lamp
  const wall = { cell: 10, stretch: [.6, 1.6], value: .02, gain: .72, grain: .04, dither: .3, lipW: 1, lipMin: .4, crack: .14, ledge: 4, upBias: .2 };
  paintRock(back, w, h, [[-4, -4], [30, -4], [40, 30], [50, 70], [58, 112], [62, 150], [70, 186], [74, 216], [-4, 216]], { ...wall, ramp: ["ink", "rk0", "rk1", "rk2", "rk3", "rk4"], key: [.6, -.5, .4], slope: .25, lip: "mn0", seed: 5361 });
  paintRock(back, w, h, [[w + 4, -4], [160, -4], [150, 34], [140, 74], [132, 118], [128, 156], [120, 190], [116, 216], [w + 4, 216]], { ...wall, ramp: ["ink", "rk0", "rk1", "rk2", "rk3", "rk4", "rk5"], key: [-.5, -.7, .4], slope: -.25, lip: "lm1", seed: 5362,
    light: [{ x: 150, y: 0, r: 120, sx: .8, sy: 1.4, k: .25 }] });
  yield;
  // the flight deck's bow coming to its point, the centre line running to it, the edge lights
  const bowPoly = [[-4, h + 4], [-4, 282], [40, 258], [76, 244], [97, deck], [118, 244], [154, 258], [w + 4, 282], [w + 4, h + 4]];
  paintBand(front, w, h, bowPoly, ["hl2", "hl1", "hl1", "hl0", "ink"], deck, h, { tx: 14, ty: 2, grain: .25, seed: 5363 });
  for (let i = 0; i < bowPoly.length - 1; i++) { const [ax, ay] = bowPoly[i], [bx, by] = bowPoly[i + 1]; if (ay > h || by > h || ax < -2 || bx > w + 2) continue; const n = Math.ceil(Math.abs(bx - ax)); for (let s = 0; s <= n; s++) { const x = Math.round(ax + (bx - ax) * s / n), y = Math.round(ay + (by - ay) * s / n); if (x >= 0 && x < w && y >= 0 && y < h) { front[y * w + x] = "hl4"; if (y + 1 < h) front[(y + 1) * w + x] = "hl3"; } } }
  for (let y = deck + 6; y < h; y += 1) { const k = (y - deck) / (h - deck), x = Math.round(97 + (y - deck) * .02); if (((y - deck) % Math.round(8 + k * 14)) < 4 + k * 8) { front[y * w + x] = "cr0"; if (k > .3) front[y * w + x + 1] = "cr0"; } }
  for (const [x, y] of [[40, 258], [60, 250], [76, 244], [118, 244], [134, 250], [154, 258]]) front[(y - 1) * w + x] = "lm2";
  yield;
  const frames = { walk: [paintCrew(crewBack({ ph: 1 })), paintCrew(crewBack({ ph: -1 }))], stand: [paintCrew(crewBack({ ph: 0 }))] };
  yield;
  const dur = KITE_SCENE.shots.bow / 1000, fall = [.25, .85];
  const web = webShapes(BOW.hub, deck, w);
  const scene = {
    id: "kiteBow", w, h, period: 8, still: .3, seed: 5371, palette: KITE_SCENE_PALETTE,
    layers: [
      { id: "sky", kind: "sky", stops: [[0, "sk1"], [80, "sk2"], [150, "sk3"], [200, "sk4"], [216, "sk5"]] },
      { id: "stars", kind: "stars", area: [40, 0, 110, 160], count: 40, ramp: ["sk3", "sk5", "mn1", "mn2"], twinkle: calm ? 0 : .4, dim: 2.2, seed: 17 },
      { id: "moon", kind: "disc", x: BOW.moon[0], y: BOW.moon[1], r: BOW.moon[2], ramp: ["mn0", "mn1", "mn2"], light: [.2, -.7], texture: .2 },
      { kind: "glow", x: BOW.moon[0], y: BOW.moon[1], r: 40, tint: "mn0", amounts: [.12, .22, .34], into: ["sk1", "sk2", "sk3", "sk4", "sk5", "mn0"], only: ["sky"], falloff: 1.5 },
      { id: "sea", kind: "sea", area: [0, 196, w, h - 196], ramp: ["se0", "se1", "se2", "se3", "se4"], cycles: calm ? 0 : 2, streak: [20, 6], value: [.4, .3], chop: .7, glint: { x: BOW.moon[0], w0: 3, w1: 10, ramp: ["se4", "fl0", "fl1"] } },
      gridSprite("rocks", back, w, h),
      smokeOf(calm, "mistFar", [0, 150, w, 70], { scale: [40, 10], ramp: ["sk3", "sk4", "sk5"], threshold: .56, profile: [0, .5, 1], light: [0, -1], lit: .5, speed: [2, 0], warpSpeed: [-1, 1], seed: 5372 }),
      { kind: "glow", x: 120, y: -20, r: 150, squash: .9, tint: "lm1", amounts: [.12, .22], into: ["rk1", "rk2", "rk3", "rk4", "rk5", "lm1", "sk3", "sk4"], only: ["rocks"], falloff: 1.6 },
      { id: "web", kind: "vector", area: [0, 0, w, deck + 30], view: { x: 0, y: calm ? 0 : -300, scale: 1, squash: 1, up: 0 }, keys: calm ? [] : [{ t: fall[0], y: -300 }, { t: fall[1], y: 0 }], shapes: web },
      gridSprite("bow", front, w, h),
      { id: "crew", kind: "image", sprite: spriteOf(frames, [12, 38], 4), keys: calm ? [{ t: 0, x: 97, y: 300, pose: "stand" }] : [{ t: 0, x: 97, y: 334, pose: "walk" }, { t: 1.0, x: 97, y: 302, pose: "walk" }, { t: 1.02, pose: "stand" }, { t: dur, x: 97, y: 302 }], area: [60, 250, 80, 90] },
      smokeOf(calm, "spray", [0, deck - 14, w, 40], { scale: [36, 8], ramp: ["sk3", "sk4", "se4"], threshold: .6, profile: [0, .5, 1], light: [0, -1], lit: .5, speed: [2, 0], warpSpeed: [-1, 1], seed: 5373 }),
      { kind: "particles", area: [20, 200, w - 40, 60], count: calm ? 10 : 30, drift: [6, -24], wobble: 3, bob: 1, ramp: ["se4", "fl0", "fl1"], cycles: 2, spread: 2, seed: 5374 },
    ],
  };
  return scene;
}
// The web: radial strands from a hub high over the channel out to the rocks and down over the bow, and a spiral laid across
// them; drawn in the frame's coordinates (the layer's view slides it down from the dark above).
function webShapes([hx, hy], deck, w) {
  // pass 5: hand-spun, not ruled. Spokes at uneven angles, each sagging its own way; the spiral laid as one wandering thread
  // whose chords sag under their own weight and dew, its turns unevenly spaced, a few torn and hanging loose
  const S = [], spokes = [], j = (i, s2 = 0) => { const v = Math.sin(i * 12.9898 + s2 * 78.233) * 43758.5453; return (v - Math.floor(v)) * 2 - 1; };
  for (let i = 0; i < 14; i++) { const a = Math.PI * (.07 + .86 * (i + j(i, 1) * .32) / 13), L = 340 + j(i, 2) * 40, ex = hx - Math.cos(a) * L * 1.1, ey = hy + Math.sin(a) * L; spokes.push([a, ex, ey]);
    const pts = [], bend = (6 + Math.abs(j(i, 3)) * 12) * (j(i, 4) > 0 ? 1 : -1); for (let k = 0; k <= 8; k++) { const t = k / 8, sag = Math.sin(Math.PI * t) * bend + Math.sin(t * 11 + i) * 1.2; pts.push([+(hx + (ex - hx) * t + Math.sin(a) * sag).toFixed(1), +(hy + (ey - hy) * t + Math.cos(a) * sag * .4 + Math.sin(Math.PI * t) * 10).toFixed(1)]); }
    const main = i % 4 === 1 || i === 7; S.push({ shape: "poly", points: pts, open: true, stroke: main ? "mn1" : "wb1", alpha: main ? .95 : .55 + Math.abs(j(i, 5)) * .25 });
    if (main) S.push({ shape: "poly", points: pts.map(([x, y]) => [x + 1, y]), open: true, stroke: "wb0", alpha: .8 }); }
  // the spiral: one thread winding outward, each chord between neighbouring spokes sagging; some spans torn away
  for (let r = 0; r < 10; r++) { let seg = []; const base = 34 + r * 27 + r * r * 1.4;
    spokes.forEach(([a], i) => { const rad = base + j(r * 20 + i, 6) * 7 + i * 1.6, p = [hx - Math.cos(a) * rad * 1.1, hy + Math.sin(a) * rad];
      if (seg.length) { const q = seg[seg.length - 1], sg = 3 + Math.abs(j(r * 20 + i, 7)) * 5 + r * .4; seg.push([+((q[0] + p[0]) / 2).toFixed(1), +((q[1] + p[1]) / 2 + sg).toFixed(1)]); }
      seg.push([+p[0].toFixed(1), +p[1].toFixed(1)]);
      const torn = j(r * 20 + i, 8) > .78 && r > 1;
      if (torn || i === spokes.length - 1) { if (seg.length > 2) S.push({ shape: "poly", points: seg, open: true, stroke: r % 3 ? "wb1" : "wb0", alpha: r < 3 ? .5 : .72 });
        if (torn) { const hl = 12 + Math.abs(j(r, i)) * 26; S.push({ shape: "poly", points: [p.map((v) => +v.toFixed(1)), [+(p[0] + 3).toFixed(1), +(p[1] + hl * .6).toFixed(1)], [+(p[0] + 1).toFixed(1), +(p[1] + hl).toFixed(1)]], open: true, stroke: "wb1", alpha: .6 }); }
        seg = [[+p[0].toFixed(1), +p[1].toFixed(1)]]; } }); }
  // the strands the bow has pushed into: drawn tight from its point up into the web
  for (const dx of [-30, -14, 0, 14, 30]) S.push({ shape: "poly", points: [[97 + dx * .2, deck + 1], [97 + dx * 1.6 + j(dx, 9) * 4, deck - 90], [97 + dx * 2.6, deck - 200]], open: true, stroke: "mn1", alpha: .85 });
  // dew-lit knots where the threads cross, more of them low where the spray reaches
  for (let k = 0; k < 16; k++) { const [a] = spokes[(k * 5) % spokes.length], rad = 60 + ((k * 37) % 220); S.push({ shape: "circle", r: k % 3 ? .6 : .9, x: +(hx - Math.cos(a) * rad * 1.1).toFixed(1), y: +(hy + Math.sin(a) * rad).toFixed(1), fill: "mn2" }); }
  return S;
}

// ------------------------------------------------------------------ shots 4 and 5: the lines, left and right
const LINES = f({ w: 300, hcab: [[14, 334], [128, -6]] });
const SILK_MATS = f({
  silk: { ramp: ["ink", "wb0", "wb0", "wb1", "mn1"], tex: "bark", texK: 1.4, spec: .06, glint: "mn2", rim: "mn2" },
  silkB: { ramp: ["ink", "ink", "wb0", "wb0", "wb1"], tex: "bark", texK: 1, rim: "mn1" },
  dew: { ramp: ["wb1", "mn1", "mn2"], spec: .3, glint: "mn2", emit: .3 },
  rail: { ramp: ["ink", "hl0", "hl1", "hl2", "hl3"], tex: "metal", rim: "mn0" },
});
const SILK_LIGHT = f({ key: [.2, -.8, .5], keyK: .8, amb: .04, fill: .08, wrap: .3, gamma: 1.3, rim: [0, -1], rimK: 1.6, outline: "ink", rough: .05, line: 4 });
// one cable of twisted silk from (ax, ay) to (bx, by), thick at the near end and bowed sideways by `bow`; strands wound round
// it, beads of dew, loose threads trailing off it and tufts of torn web snagged on it (`seed` varies them, so no two match)
function cableParts(ax, ay, bx, by, r0, r1, bow = 0, seed = 0) {
  const P = [], n = 12, dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy), nx = -dy / L, ny = dx / L;
  const at = (k) => { const b = Math.sin(Math.PI * k) * bow + Math.sin(k * 9 + seed) * 1.2; return [ax + dx * k + nx * b, ay + dy * k + ny * b]; };
  const rad = (k) => (r0 + (r1 - r0) * k) * (1 + .1 * Math.sin(k * 23 + seed * 2));
  for (let i = 0; i < n; i++) { const k0 = i / n, k1 = (i + 1) / n, a = at(k0), b = at(k1); P.push({ k: "cap", a: [a[0], a[1], 0], b: [b[0], b[1], 0], r: [rad(k0), rad(k1)], m: "silk" }); }
  for (let i = 1; i < 26; i++) { const k = i / 26, r = rad(k), [cx, cy] = at(k), tw = .5 + .25 * Math.sin(i * 1.7 + seed);
    P.push({ k: "cap", a: [cx + nx * r * .9, cy + ny * r * .9 - r * tw, r * .7], b: [cx - nx * r * .9, cy - ny * r * .9 + r * tw, r * .7], r: [.6, .6].map((v) => v + r * .1), m: i % 2 ? "silk" : "silkB" });
    if ((i + seed) % 5 === 2) P.push({ k: "ell", c: [cx + nx * r * .3, cy + ny * r * .3 + r * .9, r], r: [1 + r * .1, 1.2 + r * .12, 1], m: "dew" });
    // a loose thread hanging off the cable, swaying in a slight arc, a bead of dew at its end
    if ((i * 7 + seed) % 6 === 0) { const hl = 10 + ((i * 13 + seed * 5) % 22), sx = cx - nx * r, sy = cy + r * .6;
      P.push({ k: "cap", a: [sx, sy, 1], b: [sx + 2, sy + hl * .55, 1], r: [.7, .5], m: "silk" }, { k: "cap", a: [sx + 2, sy + hl * .55, 1], b: [sx + 1, sy + hl, 1], r: [.5, .4], m: "silk" }, { k: "ell", c: [sx + 1, sy + hl + .6, 1.5], r: [.9, 1.1, .8], m: "dew" }); }
    // a tuft of torn web: a few short splayed threads
    if ((i * 5 + seed) % 9 === 4) for (let t = 0; t < 4; t++) { const a2 = -1.9 + t * .55 + Math.sin(i + t) * .2, tl = r + 4 + t * 1.5; P.push({ k: "cap", a: [cx, cy, r * .8], b: [cx + Math.cos(a2) * tl * (nx > 0 ? 1 : -1), cy + Math.sin(a2) * tl * .8 + 3, r * .6], r: [.5, .35], m: "silk" }); }
  }
  return P;
}
// one of its legs planted on the rock: a thigh from off the top of the frame to a high knee, the long shin bristled down to
// the foot, pale knee joints (scene coordinates)
function plantedLeg(hp, k, ft, m) {
  const P = [], j = [(k[0] * 2 + ft[0]) / 3, (k[1] * 2 + ft[1]) / 3];
  chain(P, [[hp[0], hp[1], 8], [(hp[0] + k[0]) / 2, (hp[1] + k[1]) / 2, 7], [k[0], k[1], 4]], 7.5, 5, m);
  P.push({ k: "ell", c: [k[0], k[1], 7], r: [6, 6, 5], m: "knee" });
  chain(P, [[k[0], k[1], 4], [j[0], j[1], 3]], 5, 3.8, m);
  P.push({ k: "ell", c: [j[0], j[1], 6], r: [4.2, 4.2, 3.6], m: "knee" });
  chain(P, [[j[0], j[1], 3], [ft[0], ft[1], 2]], 3.8, 2, m);
  const dx = ft[0] - k[0], dy = ft[1] - k[1], L2 = Math.hypot(dx, dy), ux = dx / L2, uy = dy / L2;
  for (let d = 8; d < L2 - 6; d += 7) { const r = 4.8 - 2.8 * d / L2, px = k[0] + ux * d, py = k[1] + uy * d, sd = Math.round(d / 7) % 2 ? 1 : -1;
    P.push({ k: "cap", a: [px - uy * r * sd, py + ux * r * sd, 4], b: [px - uy * (r + 4) * sd + ux * 4, py + ux * (r + 4) * sd + uy * 4, 4], r: [.8, .4], m }); }
  return P;
}
function* linesScene(calm) {
  const w = LINES.w, h = H0 + SH * 2, back = blank(w, h), front = blank(w, h);
  // the rock walls far either side, rimmed; the dark between
  const wall = { cell: 10, stretch: [.6, 1.6], value: .02, gain: .65, grain: .04, dither: .3, lipW: 1, lipMin: .4, crack: .14, ledge: 4 };
  paintRock(back, w, h, [[-4, -4], [56, -4], [66, 60], [74, 130], [80, 210], [84, 250], [-4, 250]], { ...wall, ramp: ["ink", "rk0", "rk1", "rk2", "rk3"], key: [.6, -.5, .4], slope: .2, lip: "mn0", seed: 5381 });
  paintRock(back, w, h, [[w + 4, -4], [244, -4], [234, 60], [226, 130], [220, 210], [216, 250], [w + 4, 250]], { ...wall, ramp: ["ink", "rk0", "rk1", "rk2", "rk3", "rk4"], key: [-.6, -.5, .4], slope: -.2, lip: "lm1", seed: 5382 });
  yield;
  // the two cables, from the bow's rails up into the dark, meeting high above her
  // its legs planted on the walls, the shins running down out of the dark onto the rock, rimmed by the lamp above
  const kopt = { mats: KITE_MATS, light: { ...TOWER_LIGHT, key: [0, -.7, .6], rim: [0, -1], rimK: 2.2 }, seed: 5386 };
  paintInto(back, w, h, plantedLeg([214, -40], [142, 26], [44, 128], "leg"), kopt, [30, 0, 160, 170]); yield;
  paintInto(back, w, h, plantedLeg([90, -40], [160, 34], [262, 140], "leg"), kopt, [110, 0, 170, 170]); yield;
  // the two cables, from the bow's rails up into the dark, meeting high above her; each its own twist and sag
  const [[ax, ay], [bx, by]] = LINES.hcab, sopt = { mats: SILK_MATS, light: SILK_LIGHT, seed: 5383 };
  const cabL = cableParts(ax, ay, bx, by, 9.5, 3, 7, 1), cabR = cableParts(w - ax, ay, w - bx, by, 8.5, 3.2, -10, 4);
  paintInto(front, w, h, cabL, sopt, [0, 0, 150, 170]); yield;
  paintInto(front, w, h, cabL, sopt, [0, 166, 150, h - 166]); yield;
  paintInto(front, w, h, cabR, { ...sopt, seed: 5387 }, [150, 0, 150, 170]); yield;
  paintInto(front, w, h, cabR, { ...sopt, seed: 5387 }, [150, 166, 150, h - 166]); yield;
  // the bow's rail along the bottom, where the cables are made fast
  paintInto(front, w, h, [{ k: "cap", a: [-4, 300, 0], b: [w + 4, 300, 0], r: [2.2, 2.2], m: "rail" }, ...Array.from({ length: 11 }, (_, i) => ({ k: "cap", a: [8 + i * 28, 300, 0], b: [8 + i * 28, h + 4, 0], r: [1.6, 1.6], m: "rail" }))],
    { ...sopt, seed: 5384 }, [0, 292, w, h - 292]);
  yield;
  const bust = (turn) => paintBody(crewBust(turn), { w: 120, h: 140, mats: CREW_MATS, light: { ...CREW_LIGHT, key: [turn * .5, -.7, .4], rim: [turn * .6, -.8], rimK: 2.2, edgeRim: false }, seed: 5385 });
  const frames = { lookL: [bust(-1)], lookR: [bust(1)] };
  yield;
  // two scenes cut from the wide painting, one a side (each the frame and its shake margin wide: half the repaint of one wide scene)
  const sw = W0 + SH * 2, cut = (grid, x0) => { const o = blank(sw, h); for (let y = 0; y < h; y++) for (let x = 0; x < sw; x++) o[y * sw + x] = grid[y * w + x0 + x]; return o; };
  const web = webShapes([150, -60], 330, w).filter((q) => q.shape === "poly").slice(0, 22).map((q, i) => ({ ...q, alpha: (q.alpha || 1) * (i % 3 ? .5 : .8), stroke: i % 3 ? "wb0" : "wb1" }));
  const side = (x0, pose, id) => ({
    id, w: sw, h, period: 8, still: .3, seed: 5391, palette: KITE_SCENE_PALETTE,
    layers: [
      { id: "sky", kind: "sky", stops: [[0, "sk0"], [120, "sk1"], [200, "sk2"], [250, "sk3"]] },
      { id: "stars", kind: "stars", area: [0, 0, sw, 160], count: 26, ramp: ["sk3", "sk5", "mn1"], twinkle: calm ? 0 : .4, dim: 2.2, seed: 19 + x0 },
      smokeOf(calm, "cloud", [0, 70, sw, 60], { scale: [60, 14], ramp: ["sk1", "sk2", "sk3", "sk4"], rim: "sk5", rimAt: .6, threshold: .55, profile: [0, .45, 1], light: [0, -1], lit: .55, speed: [-3, 0], warpSpeed: [1, -1], seed: 5395 + x0 }),
      { id: "web", kind: "vector", area: [0, 0, sw, 280], view: { x: -x0, y: 0, scale: 1, squash: 1, up: 0 }, shapes: web },
      { id: "sea", kind: "sea", area: [0, 236, sw, h - 236], ramp: ["se0", "se1", "se2", "se3", "se4"], cycles: calm ? 0 : 2, streak: [24, 6], value: [.35, .3], chop: .7 },
      gridSprite("rocks", cut(back, x0), sw, h),
      { kind: "glow", x: 150 - x0, y: -30, r: 170, squash: .8, tint: "lm1", amounts: [.1, .2], into: ["rk1", "rk2", "rk3", "rk4", "lm1", "sk2", "sk3"], only: ["rocks"], falloff: 1.6 },
      smokeOf(calm, "mist", [0, 170, sw, 90], { scale: [48, 12], ramp: ["sk2", "sk3", "sk4"], threshold: .56, profile: [0, .5, 1], light: [0, -1], lit: .5, speed: [2, 0], warpSpeed: [-1, 1], seed: 5392 + x0 }),
      gridSprite("lines", cut(front, x0), sw, h),
      { kind: "glow", x: 150 - x0, y: 0, r: 200, squash: .7, tint: "lm2", amounts: [.12, .24], into: ["wb0", "wb1", "mn1", "mn2", "lm2", "lm3"], only: ["lines"], falloff: 1.5 },
      { id: "crew", kind: "image", sprite: spriteOf(frames, [60, 140]), keys: [{ t: 0, x: 150 - x0, y: h + 2, pose }], area: [0, 180, sw, h - 180] },
      smokeOf(calm, "spray", [0, 250, sw, 60], { scale: [40, 10], ramp: ["sk3", "sk4", "se4"], threshold: .62, profile: [0, .5, 1], light: [0, -1], lit: .5, speed: [3, 0], warpSpeed: [-1, 1], seed: 5393 + x0 }),
      { kind: "particles", area: [0, 120, sw, 160], count: calm ? 8 : 24, drift: [10, -30], wobble: 4, bob: 1, ramp: ["sk4", "wb1", "mn1"], cycles: 2, spread: 2, seed: 5394 + x0 },
    ],
  });
  return { left: side(0, "lookL", "kiteLinesLeft"), right: side(w - sw, "lookR", "kiteLinesRight") };
}

// ------------------------------------------------------------------ shot 6: the reveal, tilting up the lines to its mouth
const REVEAL = f({ h: 580, cx: 90, lamp: 46, moon: [44, 60, 20] });
function* revealScene(calm) {
  const w = W0, h = REVEAL.h, { cx, lamp } = REVEAL, top = blank(w, h), legsFar = blank(w, h), low = blank(w, h);
  // the legs: the far pair (behind the body) and the near (in front), painted in two windows of the tall frame
  for (const [near, out] of [[false, legsFar], [true, top]]) for (const oy of [0, 240]) {
    paintInto(out, w, h, kiteLegs(cx, lamp, near), { mats: KITE_MATS, light: KITE_LIGHT, seed: 5401 + oy }, [0, oy, w, 240]); yield;
  }
  // the body: tower, lamp, carapace, the face with its eyes and fangs (the tower moonlit, the body dark under it)
  const tw = blank(w, h); paintInto(tw, w, h, kiteTower(cx, lamp), { mats: KITE_MATS, light: TOWER_LIGHT, seed: 5402 }, [0, 0, w, 170]);
  for (let p = 0; p < w * 170; p++) if (tw[p]) top[p] = tw[p];
  yield;
  const bd = blank(w, h); paintInto(bd, w, h, kiteBody(cx, lamp), { mats: KITE_MATS, light: { ...KITE_LIGHT, key: [.25, .45, .85], keyK: .7, amb: .05, gamma: 1.3 }, seed: 5403 }, [0, 100, w, 160]);
  for (let p = 0; p < w * h; p++) if (bd[p]) top[p] = bd[p];
  yield;
  // below: the rocks it stands on either side, its feet planted on them; the bow far down with her on it, looking up
  const wall = { cell: 9, stretch: [.6, 1.6], value: .02, gain: .65, grain: .04, dither: .3, lipW: 1, lipMin: .4, crack: .14, ledge: 4 };
  paintRock(low, w, h, [[-4, 330], [14, 340], [26, 380], [34, 440], [38, 500], [44, h + 4], [-4, h + 4]], { ...wall, ramp: ["ink", "rk0", "rk1", "rk2", "rk3"], key: [.6, -.5, .4], slope: .2, lip: "mn0", seed: 5404 });
  paintRock(low, w, h, [[w + 4, 340], [164, 350], [154, 396], [146, 450], [142, 510], [138, h + 4], [w + 4, h + 4]], { ...wall, ramp: ["ink", "rk0", "rk1", "rk2", "rk3", "rk4"], key: [-.6, -.5, .4], slope: -.2, lip: "lm1", seed: 5405 });
  // the two cables from the bow up to the mouth
  const ca = cableParts(30, h + 6, cx - 4, lamp + 196, 6, 1.4), cb = cableParts(150, h + 6, cx + 4, lamp + 196, 6, 1.4);
  for (const oy of [200, 380]) { const b = paintBody(partsAt([...ca, ...cb], 0, -oy), { w, h: 200, mats: SILK_MATS, light: SILK_LIGHT, seed: 5406 + oy }); stamp(low, w, h, b, 0, oy); yield; }
  const bow = [[-4, h + 4], [40, 556], [90, 546], [140, 556], [w + 4, h + 4]];
  paintBand(low, w, h, bow, ["hl2", "hl1", "hl0", "ink"], 546, h, { tx: 10, ty: 2, grain: .2, seed: 5408 });
  const tiny = paintCrew(crewBack({ look: 1 }), 26, 40); stamp(low, w, h, tiny, 90 - 12, 560 - 38);
  yield;
  const dur = KITE_SCENE.shots.reveal / 1000;
  const scene = {
    id: "kiteReveal", w, h, period: 8, still: .3, seed: 5411, palette: KITE_SCENE_PALETTE,
    layers: [
      { id: "sky", kind: "sky", stops: [[0, "sk0"], [160, "sk1"], [320, "sk2"], [460, "sk3"], [560, "sk4"]] },
      { id: "stars", kind: "stars", area: [0, 0, w, 300], count: 70, ramp: ["sk3", "sk5", "mn1", "mn2"], twinkle: calm ? 0 : .4, dim: 2.2, seed: 23 },
      { id: "moon", kind: "disc", x: REVEAL.moon[0], y: REVEAL.moon[1], r: REVEAL.moon[2], ramp: ["mn0", "mn1", "mn2"], light: [.5, -.4], texture: .2 },
      { kind: "glow", x: REVEAL.moon[0], y: REVEAL.moon[1], r: 60, tint: "mn0", amounts: [.14, .26, .38], into: ["sk0", "sk1", "sk2", "sk3", "sk4", "sk5", "mn0"], only: ["sky"], falloff: 1.5 },
      smokeOf(calm, "clouds", [0, 90, w, 120], { scale: [52, 16], ramp: ["sk1", "sk2", "sk3"], rim: "mn0", rimAt: .45, threshold: .58, profile: [0, .45, 1], light: [-.4, -1], lit: .6, speed: [1, 0], warpSpeed: [-1, 1], seed: 5412 }),
      beamLayer("beam", cx, lamp, [0, 0, w, 140], 170, [[0, -.25], [dur, .35]], calm, 12),
      gridSprite("legsFar", legsFar, w, h),
      { kind: "glow", x: cx, y: lamp, r: 46, tint: "lm2", amounts: [.18, .32, .48], into: ["sk0", "sk1", "sk2", "sk3", "sk4", "mn0", "lm1", "lm2", "lm3"], only: ["sky", "clouds", "legsFar"], falloff: 1.6, ...(calm ? {} : { flicker: .06 }) },
      smokeOf(calm, "mistLow", [0, 330, w, 200], { scale: [44, 14], ramp: ["sk2", "sk3", "sk4"], threshold: .58, profile: [0, .5, 1], light: [0, -1], lit: .5, speed: [2, 0], warpSpeed: [-1, 1], seed: 5413 }),
      gridSprite("low", low, w, h),
      gridSprite("kite", top, w, h),
      { kind: "glow", x: cx, y: lamp + 128, r: 36, squash: 1.3, tint: "ey1", amounts: [.18, .32, .46], into: ["ch1", "ch2", "ch3", "rd0", "rd1", "ey0", "ey1", "cr0", "cr1"], only: ["kite"], falloff: 1.5, ...(calm ? {} : { pulse: .25, pulseK: 2 }) },
      { kind: "glow", x: cx, y: lamp + 10, r: 70, squash: .9, tint: "lm2", amounts: [.14, .26], into: ["ch1", "ch2", "ch3", "cr0", "cr1", "rd1", "rd2", "lm2", "lm3", "hl1", "hl3"], only: ["kite", "legsFar"], falloff: 1.6 },
      ...(calm ? [] : [{ id: "venom", kind: "vector", area: [cx - 20, lamp + 190, 40, 110], view: { x: 0, y: 0, scale: 1, squash: 1, up: 0 }, shapes: [-1, 1].map((s, i) => {
        const x = cx + s * 5, y0 = lamp + 196, t0 = 2.5 + i * .55;
        return { shape: "poly", points: [[0, -2], [1, 0], [0, 2], [-1, 0]], x, y: y0, fill: "fl1", stroke: "fl0", alpha: 0, keys: [{ t: t0, y: y0, alpha: 0 }, { t: t0 + .05, alpha: 1 }, { t: t0 + .6, y: y0 + 4, alpha: 1 }, { t: t0 + 1.1, y: y0 + 90, alpha: 1 }, { t: t0 + 1.12, alpha: 0 }] };
      }) }]),
      smokeOf(calm, "mistHigh", [0, 210, w, 110], { scale: [40, 10], ramp: ["sk2", "sk3", "sk4"], threshold: .63, profile: [0, .5, 1], light: [0, -1], lit: .5, speed: [-2, 0], warpSpeed: [1, 1], seed: 5414 }),
      { kind: "particles", area: [0, 180, w, 380], count: calm ? 14 : 44, drift: [6, -40], wobble: 4, bob: 1, ramp: ["sk4", "wb1", "mn1"], cycles: 2, spread: 2, seed: 5415 },
    ],
  };
  return scene;
}

// ------------------------------------------------------------------ the sequence
export function* kitefatherSequenceGen(calm) {
  const bay = yield* bayScene(calm), deck = yield* deckScene(calm), bow = yield* bowScene(calm), { left, right } = yield* linesScene(calm), reveal = yield* revealScene(calm);
  const T = KITE_SCENE.shots, mid = [SH, SH], shake = (at, amp = 1.5) => (calm ? {} : { shake: amp, shakeAt: at });
  return seqOf("kitefather", KITE_SCENE.title, { bay, deck, bow, left, right, reveal }, [
    { scene: "bay", duration: T.bay, transition: { kind: "fade", duration: 700 }, key: calm ? 1400 : 1500 },
    { scene: "deck", duration: T.deck, key: calm ? 600 : 800, camera: { from: mid, to: mid, ...shake([1050, 1550], 2) } },
    { scene: "bow", duration: T.bow, key: calm ? 1200 : 1400, camera: { from: mid, to: mid, ...shake([600, 950], 1.5) } },
    { scene: "left", duration: T.left, key: 500, camera: { from: [0, SH], to: [SH * 2, SH] } },
    { scene: "right", duration: T.right, key: 500, camera: { from: [SH * 2, SH], to: [0, SH] } },
    { scene: "reveal", duration: T.reveal, key: calm ? 3000 : 3300, camera: { from: [0, REVEAL.h - H0], to: [0, 0], at: [0, 2500], ease: "inout" }, captions: [nameCaption(KITE_SCENE.title, [2300, T.reveal])] },
  ], { color: "lm3", shadow: "ink" });
}
// The capture-scene registry's entry (capture-scene-art.ts merges it): a whole painted builder, a generator.
export const CAPTURE_PAINTED_5 = f({ kitefather: kitefatherSequenceGen });
