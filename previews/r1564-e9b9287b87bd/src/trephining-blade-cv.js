// The Trephining Blade's and the Injector's Close View (trephining-blade.ts holds the rules; trephining-blade-view.ts the Standard
// View). Bake-once meshes for the held gear and the effects, a fixed pool of effect slots filled each frame in priority order under
// a per-tier triangle budget (as greatbow-view.ts and architects-compass-view.ts do), and the writer into Close View's model
// stream. Nothing here allocates per frame.
//
// THE BLADE (held gear, recipe space: grip at (.17, -.25, .79), +Z up the blade): a broad, slightly curved single-edged blade of
// wine-dark steel with a serrated edge, a pale honed line and a fuller that glows rose; at its root a trephine crown, a short
// hollow drum ringed with teeth, standing proud of the guard like the head of a bone drill; a bone grip bound in wine cord and a
// garnet pommel. 96 triangles at most (held gear's share).
// THE INJECTOR: a compact repeating hand crossbow: a walnut stock and bone grip, short recurved blackened limbs and a pale string,
// a bolt in the groove, and a box magazine of three garnet ampoules over the stock.
// THE EFFECTS: thin tapered blood streaks behind the blade's tip through each cut (pale at the head, deep wine at the tail, blood
// flicked off as it ends) (ember while Kindled Blood burns), crescents and their split, Heartstring's
// thread and snap, the Clotted Ward (clots orbiting inside a rose shell), Overflow's brimming shell, the Red Undertow's veins on the
// floor and the tendrils that burst up, Kindled Blood's flames and embers, Searing Bleed's drops, the Injector's bolts and
// ampoules, and flashes. The puddles are the ground pass's (renderer.ts drawBladeGround: Close View captures it into its floor).
// Reduced motion holds every orbit, flicker and rise still and uses fewer slots.
import { TREPHINING_BLADE as B, inPuddle } from './trephining-blade.js?v=r1564-e9b9287b87bd';
import { swingIndicator } from './melee-swing.js?v=r1564-e9b9287b87bd';
import { bloodFlameCharges } from './bloodstorm.js?v=r1564-e9b9287b87bd'; // the Bloodstorm's blood-flame charges (1541): the coated blade's cut runs ember-hot, embers off her hand

const f = Object.freeze;
const hexRgb = (h) => { const n = parseInt(String(h).slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
const L = B.look;
export const BLADE_CV = f({
  closeViewDy: .37, // actors stand at y + .82 in Close View, the rules' centre is y + .45 (as greatbow-view.ts)
  slots: 96, reduced: 56,
  budget: f({ full: 1500, balanced: 1000, low: 520 }),
  // the slash streak (2026-12-18: thin tapered streaks that follow the blade's tip, close-view-hero.ts bladeCutPose): `tip` the tip's
  // distance out from her (tiles) and `z` its height through a cut, `hand` and `handZ` the grip's; the rise climbs `rise` (tip height,
  // low to high) and draws in by `riseBow` at its ends; `width` the streak's depth down the blade at its head (a share of the blade),
  // tapering to nothing at its tail; `keep` radians of streak behind the tip, `step` radians a piece, at most `trail` pieces;
  // `fadeMs` its life once the cut ends; `edge` the share of the streak (from its head) drawn bright pale, `rim` the share with a
  // pale outer rim. `drops`: blood flicked off the tip as each cut ends (`n` drops, `speed` tiles/s, `lift` up, `gravity`, `life` s).
  streak: f({ tip: 1.29, z: 1.04, hand: .29, handZ: f([1.0, .87, 1.22]), rise: f([.15, 2.04]), riseBow: .46, width: .3, keep: 1.25, step: .1, trail: 18,
    alpha: .9, tail: .3, fadeMs: 130, edge: .22, rim: .55, rimWidth: .045,
    drops: f({ n: 6, speed: 2.6, lift: 1.2, gravity: 6, life: .42, scale: 1.4, spread: .9 }) }),
  crescent: f({ z: .78, scale: .9 }),
  ward: f({ radius: .62, z: .65, spin: 1.4, clots: 8 }),
  vein: f({ segs: 5, jitter: .22, tendrils: 5, height: .9 }),
  kindled: f({ flames: 7, embers: 6, radius: .42 }),
  colors: f({ pale: f([1, .86, .88]), blood: hexRgb(L.blood), wine: hexRgb(L.wine), garnet: hexRgb(L.garnet), deep: hexRgb(L.wineDeep), rose: hexRgb(L.rose), glow: hexRgb(L.roseGlow), ember: hexRgb(L.ember), hot: hexRgb(L.emberHot),
    steel: hexRgb(L.steel), dark: hexRgb(L.steelDark), bone: hexRgb(L.bone), glass: hexRgb(L.glass), wood: hexRgb('#6a4a36'), woodDark: hexRgb('#3b2a22') }),
});
const C = BLADE_CV.colors;
// The Injector's Close View (2026-12-18 polish): its shots in flight (`shot`), the burst (`burst`), puddles under foes (`pulse`),
// Frenzy round her (`frenzy`) and Overflow's drink (`drink`). Presentation only.
export const INJ_CV = f({
  shot: f({ z: .72, bolt: 1.3, ampoule: 1.35, tumble: 11, wobble: 7, drips: 2, dripGap: .22, dripFall: .3, trail: .95 }),
  burst: f({ shards: 6, shardSpeed: 2.2, splash: 5, foeZ: .62, wallZ: .45, floorZ: .06, rise: 1.1, gravity: 4.5 }),
  pulse: f({ rate: 5, z: .04, scale: .5, max: 6 }),
  frenzy: f({ z: .78, radius: .38, spin: 2.6 }),

  drink: f({ drops: 5, z: .55, arc: .55 }),
});

// ---------------------------------------------------------------- mesh helpers (9 floats a vertex: position, normal, rgb)
function tri(o, a, b, c, col) { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz); if (!(l > 1e-12)) return; nx /= l; ny /= l; nz /= l;
  for (const p of [a, b, c]) o.push(p[0], p[1], p[2], nx, ny, nz, col[0], col[1], col[2]); }
const quad = (o, a, b, c, d, col) => { tri(o, a, b, c, col); tri(o, a, c, d, col); };
const twoSided = (o, a, b, c, d, col) => { quad(o, a, b, c, d, col); quad(o, a, d, c, b, col); };
const mesh = (list) => ({ mesh: Float32Array.from(list), px: 0, py: 0, pz: 0, swing: 0 });
const box = (o, x0, x1, y0, y1, z0, z1, col) => { quad(o, [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], col); quad(o, [x1, y1, z0], [x0, y1, z0], [x0, y1, z1], [x1, y1, z1], col);
  quad(o, [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], col); quad(o, [x0, y1, z0], [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], col); quad(o, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], col); }; // 10 (no bottom)

// ---------------------------------------------------------------- the held gear
export const BLADE_MESH = f({ base: .9, tip: 1.95, width: .105, thick: .016, bend: .07, crown: f({ z0: .82, z1: .93, r: .062, teeth: 8 }), grip: f([.58, .8]), gripR: .021 });
function bladeParts() {
  const X = .17, Y = -.25, M = BLADE_MESH, steel = [], edge = [], crown = [], hilt = [], glow = [];
  const N = 5, st = (i) => { const u = i / N, z = M.base + (M.tip - M.base) * u, w = M.width * (1 - .62 * u * u), b = -M.bend * u * u; return { z, w, b, t: M.thick * (1 - .5 * u) }; };
  // the blade: a wedge section (thick spine at -y, thin edge at +y), curving back toward the spine (30 + 2 at the point)
  for (let i = 0; i < N; i++) { const a = st(i), c = st(i + 1);
    const A = [[X + a.t, Y + a.b - a.w * .4, a.z], [X - a.t, Y + a.b - a.w * .4, a.z], [X, Y + a.b + a.w, a.z]], D = [[X + c.t, Y + c.b - c.w * .4, c.z], [X - c.t, Y + c.b - c.w * .4, c.z], [X, Y + c.b + c.w, c.z]];
    quad(steel, A[0], D[0], D[2], A[2], C.garnet); quad(steel, A[2], D[2], D[1], A[1], C.garnet); quad(steel, A[1], D[1], D[0], A[0], C.dark); }
  { const a = st(N), P = [X, Y + a.b + .01, M.tip + .07]; tri(steel, [X + a.t, Y + a.b - a.w * .4, a.z], [X, Y + a.b + a.w, a.z], P, C.garnet); tri(steel, [X, Y + a.b + a.w, a.z], [X - a.t, Y + a.b - a.w * .4, a.z], P, C.garnet); }
  // the serrated edge: six pale teeth standing off the edge line (12)
  for (let i = 0; i < 6; i++) { const u0 = .08 + i * .13, u1 = u0 + .1, um = (u0 + u1) / 2, za = M.base + (M.tip - M.base) * u0, zb = M.base + (M.tip - M.base) * u1, zm = M.base + (M.tip - M.base) * um;
    const ya = Y - M.bend * u0 * u0 + M.width * (1 - .62 * u0 * u0), yb = Y - M.bend * u1 * u1 + M.width * (1 - .62 * u1 * u1), ym = Y - M.bend * um * um + M.width * (1 - .62 * um * um) + .028;
    tri(edge, [X, ya, za], [X, yb, zb], [X, ym, zm], C.rose); tri(edge, [X, yb, zb], [X, ya, za], [X, ym, zm], C.rose); }
  // the fuller, lit rose (6)
  for (let i = 0; i < 3; i++) { const a = st(i + .3), c = st(i + 1.1); quad(glow, [X + a.t + .002, Y + a.b, a.z], [X + c.t + .002, Y + c.b, c.z], [X + c.t + .002, Y + c.b + c.w * .3, c.z], [X + a.t + .002, Y + a.b + a.w * .3, a.z], C.glow); }
  // the trephine crown: a short hollow drum (8 quads, outside only) and a ring of teeth on its rim (8): 24
  { const K = M.crown, n = K.teeth; for (let i = 0; i < n; i++) { const q0 = i * Math.PI * 2 / n, q1 = (i + 1) * Math.PI * 2 / n, P = (q, r, z) => [X + Math.cos(q) * r, Y + Math.sin(q) * r, z];
    quad(crown, P(q0, K.r, K.z0), P(q1, K.r, K.z0), P(q1, K.r, K.z1), P(q0, K.r, K.z1), i % 2 ? C.steel : C.dark);
    tri(crown, P(q0, K.r, K.z1), P(q1, K.r, K.z1), P((q0 + q1) / 2, K.r * .96, K.z1 + .045), C.steel); } }
  // the bone grip bound in wine (8) and the garnet pommel (4)
  { const R = M.gripR, ring = (z, t) => [0, 1, 2, 3].map((i) => [X + Math.cos(i * Math.PI / 2 + t) * R, Y + Math.sin(i * Math.PI / 2 + t) * R, z]), g0 = ring(M.grip[0], 0), g1 = ring(M.grip[1], .45);
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; quad(hilt, g0[i], g0[j], g1[j], g1[i], i % 2 ? C.bone : C.wine); }
    const top = [X, Y, M.grip[0] - .055]; for (let i = 0; i < 4; i++) tri(hilt, g0[(i + 1) % 4], g0[i], top, C.garnet); }
  return f([mesh(steel), mesh(edge), mesh(crown), mesh(hilt), mesh(glow)]);
}
export const BLADE_HERO_GEAR = bladeParts();
// The Injector in recipe space (grip at (.17, -.25, .79); the groove runs along +Z, the way her tools point): 80 triangles.
function injectorParts() {
  const X = .17, Y = -.25, Z = .79, wood = [], steel = [], glass = [], bone = [];
  box(wood, X - .022, X + .022, Y - .028, Y + .028, Z - .02, Z + .3, C.wood); // the stock and its groove
  box(bone, X - .02, X + .02, Y - .1, Y - .028, Z - .02, Z + .05, C.bone); // the grip below it
  // the recurved limbs: two bent bars out either side near the front (2 × 2 segments × 4 sides = 16)
  for (const s of [1, -1]) { const p0 = [X, Y + s * .03, Z + .26], p1 = [X, Y + s * .14, Z + .22], p2 = [X, Y + s * .2, Z + .25];
    for (const [a, b] of [[p0, p1], [p1, p2]]) { const w = .012; quad(steel, [a[0] - w, a[1], a[2] - w], [b[0] - w, b[1], b[2] - w], [b[0] + w, b[1], b[2] - w], [a[0] + w, a[1], a[2] - w], C.dark);
      quad(steel, [a[0] - w, a[1], a[2] + w], [a[0] + w, a[1], a[2] + w], [b[0] + w, b[1], b[2] + w], [b[0] - w, b[1], b[2] + w], C.dark); } }
  // the string (a thin two-sided strip, 4) and the bolt in the groove (4)
  twoSided(steel, [X + .03, Y + .2, Z + .25], [X + .03, Y - .2, Z + .25], [X + .03, Y - .002, Z + .1], [X + .03, Y + .002, Z + .1], C.rose);
  twoSided(steel, [X + .03, Y - .006, Z + .1], [X + .03, Y + .006, Z + .1], [X + .03, Y + .006, Z + .36], [X + .03, Y - .006, Z + .36], C.steel);
  // the magazine over the stock (10) and three garnet ampoules standing in it (3 × 10 = 30)
  box(wood, X + .024, X + .05, Y - .03, Y + .03, Z + .02, Z + .2, C.woodDark);
  for (let i = 0; i < 3; i++) box(glass, X + .05, X + .085, Y - .012, Y + .012, Z + .035 + i * .055, Z + .075 + i * .055, C.glass);
  return f([mesh(wood), mesh(bone), mesh(steel), mesh(glass)]);
}
export const INJECTOR_HERO_GEAR = injectorParts();
export const gearTriangles = (parts) => { let n = 0; for (const p of parts) n += p.mesh.length / 27; return n; };

// ---------------------------------------------------------------- effect forms (local: +x forward, +z up; unit tiles)
function streakForm() { const o = []; twoSided(o, [0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], [1, 1, 1]); return o; } // 4: a placeholder; a streak slot is drawn from its own corners (S.q) and colour (S.rgb)
// A crescent standing upright across its flight (+x forward): an arc through the width (y) and height (z), bowed forward at its
// middle, thick at the middle and fine at its horns, with a bright core line. Two-sided.
function crescentForm(col, core) { const o = [], N = 8, A = 1.15, P = (a, r) => [.32 * Math.cos(a) * r - .2, Math.sin(a) * r, .62 * Math.cos(a) * r - .45];
  for (let i = 0; i < N; i++) { const a0 = -A + 2 * A * i / N, a1 = -A + 2 * A * (i + 1) / N, w0 = .38 * Math.sin(Math.PI * i / N) + .05, w1 = .38 * Math.sin(Math.PI * (i + 1) / N) + .05;
    twoSided(o, P(a0, 1 - w0), P(a0, 1), P(a1, 1), P(a1, 1 - w1), i === 0 || i === N - 1 ? core : col); tri(o, P(a0, 1 - w0 * .45), P(a0, 1 - w0 * .55), P(a1, 1 - w1 * .5), core); tri(o, P(a1, 1 - w1 * .5), P(a0, 1 - w0 * .55), P(a0, 1 - w0 * .45), core); }
  return o; } // 48
function stripForm(col, w = .02) { const o = []; twoSided(o, [0, -w, 0], [1, -w, 0], [1, w, 0], [0, w, 0], col); twoSided(o, [0, 0, -w], [0, 0, w], [1, 0, w], [1, 0, -w], col); return o; } // 8
function ringForm(col, inner = .82) { const o = [], N = 16; for (let i = 0; i < N; i++) { const a0 = i * Math.PI * 2 / N, a1 = (i + 1) * Math.PI * 2 / N, P = (a, r) => [Math.cos(a) * r, Math.sin(a) * r, 0];
  tri(o, P(a0, inner), P(a0, 1), P(a1, 1), col); tri(o, P(a0, inner), P(a1, 1), P(a1, inner), col); } return o; } // 32
function gemForm(col, w = .08, h = .1) { const o = [], P = [[w, 0, 0], [0, w, 0], [-w, 0, 0], [0, -w, 0]], top = [0, 0, h], bot = [0, 0, -h]; for (let i = 0; i < 4; i++) { tri(o, P[i], P[(i + 1) % 4], top, col); tri(o, P[(i + 1) % 4], P[i], bot, col); } return o; } // 8
function clotForm() { const o = [], P = [[.09, 0, 0], [.03, .08, .02], [-.07, .05, -.01], [-.06, -.06, .02], [.04, -.08, -.02]], top = [0, 0, .07], bot = [0, 0, -.06]; for (let i = 0; i < 5; i++) { tri(o, P[i], P[(i + 1) % 5], top, C.deep); tri(o, P[(i + 1) % 5], P[i], bot, C.garnet); } return o; } // 10
function tendrilForm() { const o = [], segs = 3; for (let i = 0; i < segs; i++) { const z0 = i / segs, z1 = (i + 1) / segs, b0 = .18 * z0 * z0, b1 = .18 * z1 * z1, w0 = .07 * (1 - z0) + .01, w1 = .07 * (1 - z1) + .01;
  const R = (z, b, w) => [[b - w, -w, z], [b + w, -w, z], [b + w, w, z], [b - w, w, z]], A = R(z0, b0, w0), D = R(z1, b1, w1); for (let j = 0; j < 4; j++) quad(o, A[j], A[(j + 1) % 4], D[(j + 1) % 4], D[j], i === segs - 1 ? C.blood : C.wine); } return o; } // 24
function flameForm() { const o = []; for (const [u, v] of [[1, 0], [0, 1]]) { const p = [-u * .1, -v * .1, 0], q = [u * .1, v * .1, 0], t = [0, 0, 1]; tri(o, p, q, t, C.ember); tri(o, q, p, t, C.ember); const p2 = [-u * .05, -v * .05, 0], q2 = [u * .05, v * .05, 0], t2 = [0, 0, .7]; tri(o, p2, q2, t2, C.hot); tri(o, q2, p2, t2, C.hot); } return o; } // 8
function boltForm() { const o = [], s = .012; box(o, -.3, .2, -s, s, -s, s, C.woodDark); const hb = [[.2, .035, 0], [.2, 0, .035], [.2, -.035, 0], [.2, 0, -.035]], tip = [.33, 0, 0]; for (let j = 0; j < 4; j++) tri(o, hb[j], hb[(j + 1) % 4], tip, C.steel);
  twoSided(o, [-.3, 0, 0], [-.18, 0, 0], [-.22, .05, 0], [-.31, .05, 0], C.rose); twoSided(o, [-.3, 0, 0], [-.18, 0, 0], [-.22, -.05, 0], [-.31, -.05, 0], C.rose); return o; } // 22
function shardForm() { const o = []; tri(o, [-.05, -.02, 0], [.06, 0, .01], [-.04, .025, -.01], C.glow); tri(o, [-.04, .025, -.01], [.06, 0, .01], [-.05, -.02, 0], C.glass); return o; } // 2: a sliver of glass, two-sided
function ampouleForm() { const o = []; box(o, -.08, .08, -.045, .045, -.045, .045, C.blood); box(o, -.11, -.08, -.04, .04, -.04, .04, C.glass); box(o, .08, .1, -.04, .04, -.04, .04, C.glass); box(o, .1, .14, -.028, .028, -.028, .028, C.steel); return o; } // 40: garnet glass, pale glass shoulders, a steel cap
const FORMS = {
  streak: [streakForm(), 1], streakDim: [streakForm(), 0], // drawn from each slot's own corners and colour (writeBladeEffectSlot)
  crescent: [crescentForm(C.blood, C.glow), 1], crescentEmber: [crescentForm(C.ember, C.hot), 1],
  thread: [stripForm(C.glow, .012), 1], vein: [stripForm(C.wine, .045), 0], veinCore: [stripForm(C.blood, .02), 1],
  ring: [ringForm(C.rose), 1], ringBlood: [ringForm(C.blood, .7), 1], ringEmber: [ringForm(C.ember, .75), 1], shell: [ringForm(C.rose, .88), 1],
  clot: [clotForm(), 0], drop: [gemForm(C.blood, .03, .055), 0], ember: [gemForm(C.hot, .025, .04), 1],
  tendril: [tendrilForm(), 0], flame: [flameForm(), 1], bolt: [boltForm(), 0], ampoule: [ampouleForm(), 1], boltTrail: [stripForm(C.pale, .008), 1], shard: [shardForm(), 1], mote: [gemForm(C.blood, .035, .05), 1],
};
export const BLADE_EFFECT_MODELS = f(Object.fromEntries(Object.entries(FORMS).map(([k, v]) => [k, Float32Array.from(v[0])])));
const GLOW = f(Object.fromEntries(Object.entries(FORMS).map(([k, v]) => [k, v[1]])));
export const bladeEffectTriangles = (kind) => (BLADE_EFFECT_MODELS[kind]?.length || 0) / 27;
export const BLADE_EFFECT_TRIANGLES = BLADE_CV.budget.full;
export const bladeEffectBudget = (tier) => BLADE_CV.budget[tier] ?? BLADE_CV.budget.low;
export const BLADE_EFFECT_SLOTS = f(Array.from({ length: BLADE_CV.slots }, () => ({ kind: 'drop', x: 0, y: 0, z: 0, yaw: 0, pitch: 0, scale: 1, sx: 1, sz: 1, alpha: 1, q: new Float32Array(12), rgb: new Float32Array(3) }))); // q: a streak's four corners from (x, y, z)

// ---------------------------------------------------------------- the hero's cut (close-view-hero.ts bladeCutPose)
// The live swing as the hero's cut: returns the blade's angle from her drawn facing `yaw` (radians), the angle the slash streak's
// leading edge is drawn at (so the tip runs along it), and writes `bladeCommit` (0 at the carry, 1 through the cut: raised over the
// wind-up, lowered over the recovery) and `bladeAlong` (0..1 through the cut) on `out`. NaN when no Blade swing is live.
const HS = {};
export function bladeHeroSwing(game, now, yaw, out) {
  const q = game?.pendingMeleeContact?.weapon === 'trephining-blade' ? swingIndicator(game, now, HS) : null; if (!q || !Number.isFinite(yaw)) return NaN;
  out.bladeCommit = clamp(q.weight); // melee-swing.ts sampleSwing: raised over the wind-up, 1 through the cut, lowered over the recovery
  const a = q.phase === 'active' && Number.isFinite(q.trail) ? q.trail : q.angle; let rel = a - yaw; rel = Math.atan2(Math.sin(rel), Math.cos(rel));
  out.bladeAlong = clamp((a - q.from) / ((q.to - q.from) || 1));
  return rel;
}

// ---------------------------------------------------------------- the plan (read-only over game.blade, the live swing and the shots)
const PLAN = { n: 0, tri: 0, max: 0, budget: 0 }, SW = {};
const clamp = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, Number.isFinite(x) ? x : lo));
function put(kind, x, y, z) { const P = PLAN; if (P.n >= P.max || !Number.isFinite(x + y + z)) return null; const t = bladeEffectTriangles(kind); if (!t || P.tri + t > P.budget) return null;
  P.tri += t; const S = BLADE_EFFECT_SLOTS[P.n++]; S.kind = kind; S.x = x; S.y = y; S.z = z; S.yaw = 0; S.pitch = 0; S.scale = 1; S.sx = 1; S.sz = 1; S.alpha = 1; return S; }
// A line from (x0, y0, z0) to (x1, y1, z1) as one strip slot.
function line(kind, x0, y0, z0, x1, y1, z1, alpha = 1, width = 1) { const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, h = Math.hypot(dx, dy), d = Math.hypot(h, dz); if (!(d > 1e-3)) return null;
  const S = put(kind, x0, y0, z0); if (!S) return null; S.yaw = Math.atan2(dy, dx); S.pitch = Math.atan2(dz, h); S.sx = d; S.scale = width; S.sz = width; S.alpha = alpha; return S; }
// The blade's tip through a cut (w 0..1 through it): its distance out from her and its height; the rise climbs from low to high.
const streakTipR = (w, rise) => BLADE_CV.streak.tip - (rise ? BLADE_CV.streak.riseBow * (2 * w - 1) ** 2 : 0);
const streakTipZ = (w, rise) => (rise ? BLADE_CV.streak.rise[0] + (BLADE_CV.streak.rise[1] - BLADE_CV.streak.rise[0]) * w : BLADE_CV.streak.z);
// A streak piece's corners (from the slot's origin): the tip at angles a0 and a1, and points `w0`, `w1` of the way down the blade
// toward her hand; `out` > 1 lifts it just proud of the tip (the rim).
function streakCorners(S, cx, cy, a0, a1, w0, w1, from, total, rise, out) { const ST = BLADE_CV.streak, Q = S.q;
  for (let k = 0; k < 2; k++) { const a = k ? a1 : a0, wd = k ? w1 : w0, w = clamp((a - from) / total), r = streakTipR(w, rise) * out, z = streakTipZ(w, rise), hz = rise ? ST.handZ[1] + (ST.handZ[2] - ST.handZ[1]) * w : ST.handZ[0];
    const c = Math.cos(a), s = Math.sin(a), ri = r + (ST.hand - r) * wd, zi = z + (hz - z) * wd, o = k ? 6 : 0;
    Q[o] = c * r; Q[o + 1] = s * r; Q[o + 2] = z; Q[o + 3] = c * ri; Q[o + 4] = s * ri; Q[o + 5] = zi; } }
// An ampoule's burst (INJ_CV.burst): glass shards flung out and falling, a crown of blood drops, the splash spreading on the
// ground; on a foe or a wall a ring of spray stands up where it broke. Reduced motion: the spread ring and two drops, still.
function burstSlots(fl, reduce, cx, cy) {
  const I = INJ_CV.burst, k = fl.life / fl.max, u = 1 - k, tau = u * fl.max, z0 = fl.z || I.floorZ, up = z0 > .2;
  const G = put('ringBlood', fl.x, fl.y, .05); if (G) { G.scale = fl.r * (reduce ? .8 : .35 + .75 * Math.min(1, u * 2.2)); G.sx = G.scale; G.alpha = .9 * k; }
  if (up) { const V = put('ringBlood', fl.x, fl.y, z0); if (V) { V.pitch = Math.PI / 2; V.yaw = Math.atan2(fl.y - cy, fl.x - cx); V.scale = (reduce ? .4 : .2 + .45 * Math.min(1, u * 3)) * fl.r; V.sx = V.scale; V.sz = V.scale; V.alpha = .85 * k; } }
  if (reduce) { for (let i = 0; i < 2; i++) { const D = put('drop', fl.x + (i ? .2 : -.2), fl.y, Math.max(.05, z0 * .5)); if (D) { D.alpha = k; D.scale = 1.4; D.sx = 1.4; D.sz = 1.4; } } return; }
  for (let i = 0; i < I.shards; i++) { const a = i * Math.PI * 2 / I.shards + .4 + i * .3, v = I.shardSpeed * (.6 + .4 * ((i * .618) % 1)), z = Math.max(.02, z0 + I.rise * tau - I.gravity * tau * tau);
    const S = put('shard', fl.x + Math.cos(a) * v * tau * .55 - (fl.dx || 0) * .25 * tau, fl.y + Math.sin(a) * v * tau * .55 - (fl.dy || 0) * .25 * tau, z); if (!S) break; S.yaw = a; S.pitch = tau * 14 + i; S.scale = 1.5; S.sx = 1.5; S.sz = 1.5; S.alpha = Math.min(1, k * 2.5); }
  for (let i = 0; i < I.splash; i++) { const a = i * Math.PI * 2 / I.splash + .2, v = .9 + .3 * ((i * .37) % 1), z = Math.max(.03, z0 + 1.7 * tau - 5.5 * tau * tau);
    const D = put('drop', fl.x + Math.cos(a) * v * tau, fl.y + Math.sin(a) * v * tau, z); if (!D) break; D.scale = 1.8; D.sx = 1.8; D.sz = 2.2; D.alpha = Math.min(1, k * 2); }
}
// Overflow's drink (INJ_CV.drink): the blood of a foe slain in a puddle flows up in a short arc into her shield.
function drinkSlots(fl, reduce, cx, cy) {
  const I = INJ_CV.drink, k = fl.life / fl.max, u = 1 - k;
  for (let d = 0; d < I.drops; d++) { const w = reduce ? (d + 1) / (I.drops + 1) : clamp(u * 1.5 - d * .12); if (!(w > 0) || w >= 1) continue;
    const x = fl.x + (cx - fl.x) * w, y = fl.y + (cy - fl.y) * w, z = (fl.z || .3) + (I.z + .45 - (fl.z || .3)) * w + Math.sin(Math.PI * w) * I.arc;
    const D = put(d % 2 ? 'mote' : 'drop', x, y, z); if (!D) break; D.scale = 1.6; D.sx = 1.6; D.sz = 1.6; D.alpha = Math.min(1, k * 2); }
  if (u > .6) { const R = put('shell', cx, cy, .8); if (R) { R.scale = .5 + .15 * (u - .6); R.sx = R.scale; R.alpha = (1 - u) * 2; } }
}
// Fills the slots in priority order: the live slash, crescents, the Injector's shots, threads, the ward and Overflow, veins and
// tendrils, Kindled Blood's flames, bleeding, flashes. Returns how many were filled. Positions are the rules' (centres at y + .45).
export function bladeEffectPlan(game, reduce = false, tier = 'balanced', nowMs = NaN) {
  PLAN.n = 0; PLAN.tri = 0; PLAN.max = reduce ? BLADE_CV.reduced : BLADE_CV.slots; PLAN.budget = bladeEffectBudget(tier);
  const K = game?.blade, p = game?.player; if (!p) return 0;
  const now = Number.isFinite(nowMs) ? nowMs : Number(game.lastUpdateNow) || 0, t = now / 1000, cx = p.x + .5, cy = p.y + .45, coat = bloodFlameCharges(game), hot = !!(K && K.kindled > 0) || coat > 0, F = BLADE_CV;
  // the live slash: a thin streak behind the blade's tip, from its tail (deep wine, nothing wide) to its head (pale, the blade's
  // depth), where the tip is through the cut (the rise climbing from low to high); it fades within `fadeMs` of the cut's end, and the
  // blood flicks off the tip as it does
  const q = game.pendingMeleeContact?.weapon === 'trephining-blade' ? swingIndicator(game, now, SW) : null;
  if (q) {
    const ST = F.streak, rise = q.step === 3, total = q.to - q.from || 1, dir = total >= 0 ? 1 : -1, since = q.elapsedMs - (q.activeEnd || 0);
    const life = q.phase === 'active' ? 1 : q.phase === 'follow' || q.phase === 'recover' || q.phase === 'done' ? clamp(1 - since / ST.fadeMs) : 0;
    if (life > 0) {
      const head = q.phase === 'active' ? (q.trail ?? q.angle) : q.to, tail = dir * (head - q.from) > ST.keep ? head - dir * ST.keep : q.from, span = Math.abs(head - tail), n = Math.min(ST.trail, Math.max(1, Math.ceil(span / ST.step)));
      const rgbHead = hot ? C.hot : C.pale, rgbBody = hot ? C.ember : C.blood, rgbTail = hot ? C.garnet : C.deep;
      for (let i = 0; i < n; i++) { const u0 = i / n, u1 = (i + 1) / n, a0 = tail + dir * span * u0, a1 = tail + dir * span * u1;
        const w0 = ST.width * u0 ** .85, w1 = ST.width * (i === n - 1 ? u1 * .55 : u1) ** .85, um = (u0 + u1) / 2; // tapered: nothing at the tail, pointed at the head
        const S = put(um > 1 - ST.edge ? 'streak' : 'streakDim', cx, cy, 0); if (!S) break;
        streakCorners(S, cx, cy, a0, a1, w0, w1, q.from, total, rise, 1);
        const col = um > 1 - ST.edge ? rgbHead : um > .4 ? rgbBody : rgbTail; S.rgb[0] = col[0]; S.rgb[1] = col[1]; S.rgb[2] = col[2]; S.alpha = life * (um < ST.tail ? ST.alpha * (.35 + .65 * um / ST.tail) : 1); // solid but for its tail (a thin stipple reads pale on a bright floor)
        if (um > 1 - ST.rim) { const Rm = put('streak', cx, cy, 0); if (Rm) { streakCorners(Rm, cx, cy, a0, a1, ST.rimWidth, ST.rimWidth, q.from, total, rise, 1.012); Rm.rgb[0] = C.glow[0]; Rm.rgb[1] = C.glow[1]; Rm.rgb[2] = C.glow[2]; Rm.alpha = life * (um > 1 - ST.rim * .5 ? 1 : ST.alpha); } } }
    }
    // the blood flicked off the tip as the cut ends: drops thrown on along the cut, falling
    const D = ST.drops, te = since / 1000;
    if (!reduce && q.phase !== 'active' && q.phase !== 'windup' && q.phase !== 'hold' && te >= 0 && te < D.life) {
      const ar = q.to, w = 1, r = streakTipR(w, rise), z = streakTipZ(w, rise), tx = -Math.sin(ar) * dir, ty = Math.cos(ar) * dir;
      for (let k = 0; k < D.n; k++) { const v = D.speed * (.45 + .55 * ((k * .618) % 1)), spread = (k - (D.n - 1) / 2) / D.n * D.spread * 2, ox = Math.cos(ar) * spread * te, oy = Math.sin(ar) * spread * te;
        const S = put('drop', cx + Math.cos(ar) * r + tx * v * te + ox, cy + Math.sin(ar) * r + ty * v * te + oy, z + D.lift * te * (.3 + .7 * ((k * .37) % 1)) - D.gravity * te * te); if (!S) break;
        S.scale = D.scale * (1 - .4 * k / D.n); S.sx = S.scale; S.sz = S.scale * 1.4; S.alpha = clamp(1.6 * (1 - te / D.life)); } // solid until late in their fall
    }
  }
  if (K) {
    for (const c of K.crescentPool) { if (!c.on) continue; const S = put(hot ? 'crescentEmber' : 'crescent', c.x, c.y, F.crescent.z); if (!S) break; S.yaw = Math.atan2(c.dy, c.dx); S.scale = F.crescent.scale; S.sx = F.crescent.scale; S.alpha = c.split ? .9 : 1;
      const D = put('drop', c.x - c.dx * .6, c.y - c.dy * .6, F.crescent.z - .15 - (reduce ? 0 : (c.age * 2) % .3)); if (D) D.alpha = .8; }
  }
  // the Injector's shots (the shared shot list): bolts and ampoules
  // (2026-12-18 polish, INJ_CV.shot): a bolt draws a thin pale trail behind it; an ampoule tumbles end over end, wobbling, and
  // sheds garnet drips that fall away behind it. Reduced motion: no tumble, no drips.
  for (const s of game.projectiles || []) { if (!s.injector || s.dead) continue; const I = INJ_CV.shot, m = Math.hypot(s.dx || 0, s.dy || 0) || 1, ux = (s.dx || 0) / m, uy = (s.dy || 1e-9) / m, age = Number(s.age) || 0;
    const S = put(s.ampoule ? 'ampoule' : 'bolt', s.x, s.y, I.z); if (!S) break; S.yaw = Math.atan2(uy, ux); S.scale = s.ampoule ? I.ampoule : I.bolt; S.sx = S.scale; S.sz = S.scale;
    if (s.ampoule) { if (!reduce) { S.pitch = age * I.tumble; S.yaw += Math.sin(age * I.wobble) * .35; }
      if (!reduce) for (let d = 0; d < I.drips; d++) { const back = (d + 1) * I.dripGap, fall = ((age * 2.2 + d * .37) % 1) * I.dripFall, D = put('drop', s.x - ux * back, s.y - uy * back, I.z - fall); if (!D) break; D.alpha = .9 - d * .25; D.scale = 1.2; D.sx = 1.2; D.sz = 1.5; } }
    else { const len = Math.min(I.trail, age * 14), T = line('boltTrail', s.x - ux * (len + .3), s.y - uy * (len + .3), I.z, s.x - ux * .3, s.y - uy * .3, I.z, .75, 1); if (T) T.alpha = .7; } }
  if (!K) return PLAN.n;
  // Heartstring: a fine thread from her heart to its foe, tightening
  for (const th of K.threads) { if (!th.on || !th.foe) continue; const k = 1 - clamp(th.left / B.awakened.delay), ex = th.foe.x + .5, ey = th.foe.y + .45, mz = 1.15 + .35 * (1 - k);
    line('thread', cx, cy, 1.0, (cx + ex) / 2, (cy + ey) / 2, mz, .5 + .5 * k); line('thread', (cx + ex) / 2, (cy + ey) / 2, mz, ex, ey, .85, .5 + .5 * k);
    const R = put('ringBlood', ex, ey, .85); if (R) { R.pitch = Math.PI / 2; R.yaw = Math.atan2(ey - cy, ex - cx); R.scale = .18 + .12 * k; R.sx = R.scale; R.sz = R.scale; } }
  // the Clotted Ward: a rose shell round her and clots orbiting inside it
  if (K.ward.left > 0 && K.ward.absorb > 0) { const W = F.ward, k = clamp(K.ward.left / .5), full = clamp(K.ward.absorb / Math.max(1, (game.save?.maxHp || 60) * B.ward.cost * B.ward.absorb)), n = Math.max(2, Math.round(W.clots * (.4 + .6 * full)));
    const G = put('ringBlood', cx, cy, .04); if (G) { G.scale = W.radius * 1.1; G.sx = G.scale; G.alpha = .55 * k; }
    for (const z of [.35, .95]) { const R = put('shell', cx, cy, z); if (R) { R.scale = W.radius * (z > .5 ? .9 : 1); R.sx = R.scale; R.alpha = .38 * k; } }
    for (let i = 0; i < n; i++) { const a = i * Math.PI * 2 / W.clots + (reduce ? 0 : t * W.spin), S = put('clot', cx + Math.cos(a) * W.radius * .85, cy + Math.sin(a) * W.radius * .85, W.z + .18 * Math.sin(a * 2 + (reduce ? 0 : t))); if (!S) break; S.yaw = a * 2; S.scale = 1.3; S.sx = 1.3; S.sz = 1.3; S.alpha = k; } }
  // Overflow: a pale shell brimming over her
  if (K.overflow.ward > 0) { const k = clamp(K.overflow.ward / Math.max(1, (game.save?.maxHp || 60) * B.injector.overflow.cap));
    for (const z of [.6, 1.2]) { const R = put('shell', cx, cy, z); if (R) { R.scale = z > 1 ? .38 : .52; R.sx = R.scale; R.alpha = .35 + .45 * k; } }
    if (!reduce) for (let i = 0; i < 3; i++) { const a = t * 1.3 + i * 2.1, D = put('drop', cx + Math.cos(a) * .45, cy + Math.sin(a) * .45, .6 + .6 * ((t * .5 + i / 3) % 1)); if (D) { D.scale = 1.4; D.sx = 1.4; D.sz = 1.4; } } }
  // the Red Undertow: veins along the floor from her to each foe, then tendrils bursting up under it
  for (const v of K.veins) { if (!v.on) continue; const V = F.vein, rise = v.erupted ? 1 : clamp(v.t / Math.max(.05, B.undertow.rise)); let x0 = cx, y0 = cy;
    for (let i = 1; i <= V.segs; i++) { const u = i / V.segs * rise, j = Math.sin(v.seed + i * 1.9) * V.jitter * (1 - Math.abs(u - .5)), dx = v.x - cx, dy = v.y - cy, L2 = Math.hypot(dx, dy) || 1, x = cx + dx * u - dy / L2 * j, y = cy + dy * u + dx / L2 * j;
      line('vein', x0, y0, .03, x, y, .03, .95, 1); line('veinCore', x0, y0, .045, x, y, .045, .9, 1); x0 = x; y0 = y; }
    if (v.erupted) { const k = v.ticks === 0 ? 1 - clamp(v.t / .3) * .4 : .55, h = V.height * k;
      for (let i = 0; i < V.tendrils; i++) { const a = v.seed + i * Math.PI * 2 / V.tendrils, r = .22, S = put('tendril', v.x + Math.cos(a) * r, v.y + Math.sin(a) * r, 0); if (!S) break; S.yaw = a; S.sz = h * (.8 + .3 * (i % 2)) * (reduce ? 1 : 1 + .06 * Math.sin(t * 9 + i)); S.scale = 1.2; S.sx = 1.6; }
      const R = put('ringBlood', v.x, v.y, .05); if (R) { R.scale = .45; R.sx = .45; R.alpha = .7 * k; } } }
  // the Bloodstorm's coating: embers off her blade hand, two a banked charge
  if (coat > 0) for (let i = 0; i < coat * 2; i++) { const ph = reduce ? (i + .5) / (coat * 2) : (t * 1.2 + i / (coat * 2)) % 1, S = put('ember', cx + .28 + Math.sin(i * 2.3) * .08, cy + .1 + Math.cos(i * 1.7) * .08, .55 + ph * .7); if (!S) break; S.alpha = 1 - ph; }
  // Kindled Blood: flames licking round her feet and embers rising
  if (hot && K && K.kindled > 0) { const KB = F.kindled, k = clamp(K.kindled / 1.5);
    for (let i = 0; i < KB.flames; i++) { const a = i * Math.PI * 2 / KB.flames + (reduce ? 0 : t * .8), S = put('flame', cx + Math.cos(a) * KB.radius, cy + Math.sin(a) * KB.radius, 0); if (!S) break; S.scale = 1.1; S.sx = 1.1; S.sz = (.38 + .14 * (i % 3)) * (reduce ? .9 : .8 + .25 * Math.abs(Math.sin(t * 11 + i * 2.1))) * k; S.yaw = a; S.alpha = .85 * k; }
    for (let i = 0; i < KB.embers; i++) { const ph = reduce ? i / KB.embers : (t * .9 + i / KB.embers) % 1, a = i * 1.7, S = put('ember', cx + Math.cos(a) * .35, cy + Math.sin(a) * .35, .3 + ph * 1.4); if (!S) break; S.alpha = (1 - ph) * k; } }
  // Searing Bleed: drops falling off the foe
  for (const b of K.bleeds) { if (!b.on || !b.foe) continue; for (let i = 0; i < 2; i++) { const ph = reduce ? .5 : (t * 1.3 + i * .5 + b.left) % 1, S = put('drop', b.foe.x + .5 + (i ? .14 : -.12), b.foe.y + .45, .95 - ph * .8); if (!S) break; S.alpha = .9 * (1 - ph * .5); } }
  // flashes: the ward setting, the undertow's pulse, Kindled Blood's ignition, a crescent's end, a snap, an ampoule breaking
  // the Injector (2026-12-18 polish): a foe standing in a puddle pulses (it bleeds the harder there); Frenzy's stacks circle her
  { const P = INJ_CV.pulse; let n = 0; for (const e of game.enemies || []) { if (n >= P.max) break; if (!e || e.dead || !inPuddle(game, e)) continue; n++;
      const R = put('ringBlood', e.x + .5, e.y + .45, P.z); if (!R) break; const w = reduce ? .5 : .5 + .5 * Math.sin(t * P.rate + e.x * 3.1); R.scale = P.scale * (1 + .25 * w); R.sx = R.scale; R.alpha = .45 + .4 * w; } }
  { const Fz = INJ_CV.frenzy, n = Math.max(0, Math.min(B.injector.frenzy.stacks, Number(K.frenzy?.stacks) || 0));
    for (let i = 0; i < n; i++) { const a = i * Math.PI * 2 / B.injector.frenzy.stacks + (reduce ? 0 : t * Fz.spin), M = put('mote', cx + Math.cos(a) * Fz.radius, cy + Math.sin(a) * Fz.radius, Fz.z + (reduce ? 0 : .05 * Math.sin(t * 6 + i))); if (!M) break; M.scale = 1.5; M.sx = 1.5; M.sz = 1.5; M.alpha = K.frenzy.left > 0 ? 1 : .6; } }
  for (const fl of K.flashes) { if (!(fl.life > 0)) continue; if (fl.kind === 'ampoule') { burstSlots(fl, reduce, cx, cy); continue; } if (fl.kind === 'drink') { drinkSlots(fl, reduce, cx, cy); continue; }
    const k = fl.life / fl.max, S = put(fl.kind === 'kindled' ? 'ringEmber' : fl.kind === 'ward' ? 'ring' : 'ringBlood', fl.x, fl.y, fl.kind === 'snap' ? .85 : .06); if (!S) break;
    S.scale = (fl.kind === 'snap' ? .45 : fl.kind === 'undertow' ? fl.r * .45 : fl.r) * (reduce ? 1 : 1.25 - .25 * k); S.sx = S.scale; S.alpha = .85 * k; if (fl.kind === 'snap') { S.pitch = Math.PI / 2; S.sz = S.scale; S.yaw = Math.atan2(fl.y - cy, fl.x - cx); } }
  return PLAN.n;
}
const STREAK_ORDER = f([f([0, 2, 3]), f([0, 3, 1]), f([0, 3, 2]), f([0, 1, 3])]); // corner indices (tip0 0, inner0 1, tip1 2, inner1 3): front, then back
// One slot into Close View's model stream (MODEL_FLOATS 10: position, normal, rgb, alpha; +2 lit from within), as greatbow-view.ts.
export function writeBladeEffectSlot(out, offset, end, S) {
  const m = BLADE_EFFECT_MODELS[S.kind]; if (!m || !Number.isSafeInteger(offset) || offset < 0 || offset + m.length / 9 * 10 > Math.min(end, out.length)) return offset;
  if (!Number.isFinite(S.x + S.y + S.z + S.yaw + S.pitch + S.scale + S.sx + S.sz + S.alpha) || !(S.scale > 0) || !(S.sx > 0) || !(S.sz > 0)) return offset;
  if (S.kind === 'streak' || S.kind === 'streakDim') { // two-sided quad from the slot's own corners: tip0, inner0, tip1, inner1
    const Q = S.q, glow = GLOW[S.kind] ? 2 : 0, a = clamp(S.alpha); for (let i = 0; i < 12; i++) if (!Number.isFinite(Q[i])) return offset;
    const ux = Q[6] - Q[0], uy = Q[7] - Q[1], uz = Q[8] - Q[2], vx = Q[3] - Q[0], vy = Q[4] - Q[1], vz = Q[5] - Q[2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    for (let side = 0; side < 2; side++) for (let t = 0; t < 2; t++) { const idx = STREAK_ORDER[side * 2 + t], sg = side ? -1 : 1;
      for (let v = 0; v < 3; v++) { const c = idx[v] * 3; out[offset++] = S.x + Q[c]; out[offset++] = S.y + Q[c + 1]; out[offset++] = S.z + Q[c + 2]; out[offset++] = nx * sg; out[offset++] = ny * sg; out[offset++] = nz * sg; out[offset++] = S.rgb[0]; out[offset++] = S.rgb[1]; out[offset++] = S.rgb[2]; out[offset++] = glow + a; } }
    return offset; }
  const cy = Math.cos(S.yaw), sy = Math.sin(S.yaw), cp = Math.cos(S.pitch), sp = Math.sin(S.pitch), glow = GLOW[S.kind] ? 2 : 0, a = clamp(S.alpha);
  for (let i = 0; i < m.length; i += 9) {
    const lx = m[i] * S.sx, ly = m[i + 1] * S.scale, lz = m[i + 2] * S.sz, px = lx * cp - lz * sp, pz = lx * sp + lz * cp;
    out[offset++] = S.x + px * cy - ly * sy; out[offset++] = S.y + px * sy + ly * cy; out[offset++] = S.z + pz;
    const nx0 = m[i + 3] / S.sx, ny0 = m[i + 4] / S.scale, nz0 = m[i + 5] / S.sz, nx = nx0 * cp - nz0 * sp, nz = nx0 * sp + nz0 * cp, wx = nx * cy - ny0 * sy, wy = nx * sy + ny0 * cy, l = Math.hypot(wx, wy, nz) || 1;
    out[offset++] = wx / l; out[offset++] = wy / l; out[offset++] = nz / l; out[offset++] = m[i + 6]; out[offset++] = m[i + 7]; out[offset++] = m[i + 8]; out[offset++] = glow + a;
  }
  return offset;
}
