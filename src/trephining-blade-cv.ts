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
// THE EFFECTS: curved blood slashes along the live swing (ember while Kindled Blood burns), crescents and their split, Heartstring's
// thread and snap, the Clotted Ward (clots orbiting inside a rose shell), Overflow's brimming shell, the Red Undertow's veins on the
// floor and the tendrils that burst up, Kindled Blood's flames and embers, Searing Bleed's drops, the Injector's bolts and
// ampoules, and flashes. The puddles are the ground pass's (renderer.ts drawBladeGround: Close View captures it into its floor).
// Reduced motion holds every orbit, flicker and rise still and uses fewer slots.
import { TREPHINING_BLADE as B } from './trephining-blade.ts';
import { swingIndicator } from './melee-swing.ts';

const f = Object.freeze;
const hexRgb = (h) => { const n = parseInt(String(h).slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
const L = B.look;
export const BLADE_CV = f({
  closeViewDy: .37, // actors stand at y + .82 in Close View, the rules' centre is y + .45 (as greatbow-view.ts)
  slots: 96, reduced: 56,
  budget: f({ full: 1500, balanced: 1000, low: 520 }),
  slash: f({ step: .14, z: .82, rise: f([.25, 1.45]), inner: .6, alpha: .95, trail: 22, keep: 1.9 }), // keep: radians of trail behind the blade
  crescent: f({ z: .78, scale: .9 }),
  ward: f({ radius: .62, z: .65, spin: 1.4, clots: 8 }),
  vein: f({ segs: 5, jitter: .22, tendrils: 5, height: .9 }),
  kindled: f({ flames: 7, embers: 6, radius: .42 }),
  colors: f({ blood: hexRgb(L.blood), wine: hexRgb(L.wine), garnet: hexRgb(L.garnet), deep: hexRgb(L.wineDeep), rose: hexRgb(L.rose), glow: hexRgb(L.roseGlow), ember: hexRgb(L.ember), hot: hexRgb(L.emberHot),
    steel: hexRgb(L.steel), dark: hexRgb(L.steelDark), bone: hexRgb(L.bone), glass: hexRgb(L.glass), wood: hexRgb('#6a4a36'), woodDark: hexRgb('#3b2a22') }),
});
const C = BLADE_CV.colors;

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
function segForm(col, r0 = BLADE_CV.slash.inner, r1 = .9) { const o = [], d = BLADE_CV.slash.step * .56, P = (a, r) => [Math.cos(a) * r, Math.sin(a) * r, 0]; twoSided(o, P(-d, r0), P(-d, r1), P(d, r1), P(d, r0), col); return o; } // 4: the trail's body, or (r0 .9) its bright rim at the blade's edge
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
function ampouleForm() { const o = []; box(o, -.1, .1, -.045, .045, -.045, .045, C.glass); box(o, .1, .14, -.03, .03, -.03, .03, C.steel); return o; } // 20
const FORMS = {
  seg: [segForm(C.blood), 0], segRim: [segForm(C.rose, .9, 1), 1], segEdge: [segForm(C.glow, BLADE_CV.slash.inner, 1), 1], segEmber: [segForm(C.ember), 1], segRimEmber: [segForm(C.hot, .9, 1), 1],
  crescent: [crescentForm(C.blood, C.glow), 1], crescentEmber: [crescentForm(C.ember, C.hot), 1],
  thread: [stripForm(C.glow, .012), 1], vein: [stripForm(C.wine, .045), 0], veinCore: [stripForm(C.blood, .02), 1],
  ring: [ringForm(C.rose), 1], ringBlood: [ringForm(C.blood, .7), 1], ringEmber: [ringForm(C.ember, .75), 1], shell: [ringForm(C.rose, .88), 1],
  clot: [clotForm(), 0], drop: [gemForm(C.blood, .03, .055), 0], ember: [gemForm(C.hot, .025, .04), 1],
  tendril: [tendrilForm(), 0], flame: [flameForm(), 1], bolt: [boltForm(), 0], ampoule: [ampouleForm(), 1],
};
export const BLADE_EFFECT_MODELS = f(Object.fromEntries(Object.entries(FORMS).map(([k, v]) => [k, Float32Array.from(v[0])])));
const GLOW = f(Object.fromEntries(Object.entries(FORMS).map(([k, v]) => [k, v[1]])));
export const bladeEffectTriangles = (kind) => (BLADE_EFFECT_MODELS[kind]?.length || 0) / 27;
export const BLADE_EFFECT_TRIANGLES = BLADE_CV.budget.full;
export const bladeEffectBudget = (tier) => BLADE_CV.budget[tier] ?? BLADE_CV.budget.low;
export const BLADE_EFFECT_SLOTS = f(Array.from({ length: BLADE_CV.slots }, () => ({ kind: 'seg', x: 0, y: 0, z: 0, yaw: 0, pitch: 0, scale: 1, sx: 1, sz: 1, alpha: 1 })));

// ---------------------------------------------------------------- the plan (read-only over game.blade, the live swing and the shots)
const PLAN = { n: 0, tri: 0, max: 0, budget: 0 }, SW = {};
const clamp = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, Number.isFinite(x) ? x : lo));
function put(kind, x, y, z) { const P = PLAN; if (P.n >= P.max || !Number.isFinite(x + y + z)) return null; const t = bladeEffectTriangles(kind); if (!t || P.tri + t > P.budget) return null;
  P.tri += t; const S = BLADE_EFFECT_SLOTS[P.n++]; S.kind = kind; S.x = x; S.y = y; S.z = z; S.yaw = 0; S.pitch = 0; S.scale = 1; S.sx = 1; S.sz = 1; S.alpha = 1; return S; }
// A line from (x0, y0, z0) to (x1, y1, z1) as one strip slot.
function line(kind, x0, y0, z0, x1, y1, z1, alpha = 1, width = 1) { const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, h = Math.hypot(dx, dy), d = Math.hypot(h, dz); if (!(d > 1e-3)) return null;
  const S = put(kind, x0, y0, z0); if (!S) return null; S.yaw = Math.atan2(dy, dx); S.pitch = Math.atan2(dz, h); S.sx = d; S.scale = width; S.sz = width; S.alpha = alpha; return S; }
// Fills the slots in priority order: the live slash, crescents, the Injector's shots, threads, the ward and Overflow, veins and
// tendrils, Kindled Blood's flames, bleeding, flashes. Returns how many were filled. Positions are the rules' (centres at y + .45).
export function bladeEffectPlan(game, reduce = false, tier = 'balanced', nowMs = NaN) {
  PLAN.n = 0; PLAN.tri = 0; PLAN.max = reduce ? BLADE_CV.reduced : BLADE_CV.slots; PLAN.budget = bladeEffectBudget(tier);
  const K = game?.blade, p = game?.player; if (!p) return 0;
  const now = Number.isFinite(nowMs) ? nowMs : Number(game.lastUpdateNow) || 0, t = now / 1000, cx = p.x + .5, cy = p.y + .45, hot = !!(K && K.kindled > 0), F = BLADE_CV;
  // the live slash: segments along the arc swept so far (from the cock to the blade), at chest height; the rise climbs as it goes
  const q = game.pendingMeleeContact?.weapon === 'trephining-blade' ? swingIndicator(game, now, SW) : null;
  if (q && (q.phase === 'active' || q.phase === 'follow')) {
    const end = q.phase === 'active' ? (q.trail ?? q.angle) : q.angle, dir = q.to >= q.from ? 1 : -1, start = Math.abs(end - q.from) > F.slash.keep ? end - dir * F.slash.keep : q.from, span = Math.abs(end - start), n = Math.min(F.slash.trail, Math.max(1, Math.ceil(span / F.slash.step)));
    const fade = q.phase === 'active' ? 1 : clamp(1 - (q.elapsedMs - (q.activeEnd || 0)) / 220), rise = q.step === 3, total = Math.abs(q.to - q.from) || 1;
    for (let i = 0; i < n && fade > 0; i++) { const u = (i + .5) / n, a = start + dir * span * u, w = Math.abs(a - q.from) / total; // w: how far along the whole cut this piece lies (the rise climbs with it)
      const z = rise ? F.slash.rise[0] + (F.slash.rise[1] - F.slash.rise[0]) * w : F.slash.z, al = F.slash.alpha * fade * (u < .3 ? .35 + 2 * u : 1); // solid but for its fading tail (a thin stipple over a bright floor read pale)
      const S = put(hot ? 'segEmber' : 'seg', cx, cy, z); if (!S) break; S.yaw = a; S.scale = q.tip; S.sx = q.tip; S.alpha = al; if (rise) S.pitch = -.22; // the rise's pieces lean into the climb
      const Rm = put(hot ? 'segRimEmber' : 'segRim', cx, cy, z + .005); if (Rm) { Rm.yaw = a; Rm.scale = q.tip; Rm.sx = q.tip; Rm.alpha = al; Rm.pitch = S.pitch; } }
    if (q.phase === 'active') { const w = Math.abs(end - q.from) / total, E = put('segEdge', cx, cy, (rise ? F.slash.rise[0] + (F.slash.rise[1] - F.slash.rise[0]) * w : F.slash.z) + .01); if (E) { E.yaw = end; E.scale = q.tip * 1.03; E.sx = q.tip * 1.03; } } }
  if (K) {
    for (const c of K.crescentPool) { if (!c.on) continue; const S = put(hot ? 'crescentEmber' : 'crescent', c.x, c.y, F.crescent.z); if (!S) break; S.yaw = Math.atan2(c.dy, c.dx); S.scale = F.crescent.scale; S.sx = F.crescent.scale; S.alpha = c.split ? .9 : 1;
      const D = put('drop', c.x - c.dx * .6, c.y - c.dy * .6, F.crescent.z - .15 - (reduce ? 0 : (c.age * 2) % .3)); if (D) D.alpha = .8; }
  }
  // the Injector's shots (the shared shot list): bolts and ampoules
  for (const s of game.projectiles || []) { if (!s.injector || s.dead) continue; const S = put(s.ampoule ? 'ampoule' : 'bolt', s.x, s.y, .72); if (!S) break; S.yaw = Math.atan2(s.dy || 0, s.dx || 1); if (s.ampoule && !reduce) S.pitch = (s.age || 0) * 9; S.scale = s.ampoule ? 1.2 : 1.3; S.sx = S.scale; S.sz = S.scale; }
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
  // Kindled Blood: flames licking round her feet and embers rising
  if (hot) { const KB = F.kindled, k = clamp(K.kindled / 1.5);
    for (let i = 0; i < KB.flames; i++) { const a = i * Math.PI * 2 / KB.flames + (reduce ? 0 : t * .8), S = put('flame', cx + Math.cos(a) * KB.radius, cy + Math.sin(a) * KB.radius, 0); if (!S) break; S.scale = 1.1; S.sx = 1.1; S.sz = (.38 + .14 * (i % 3)) * (reduce ? .9 : .8 + .25 * Math.abs(Math.sin(t * 11 + i * 2.1))) * k; S.yaw = a; S.alpha = .85 * k; }
    for (let i = 0; i < KB.embers; i++) { const ph = reduce ? i / KB.embers : (t * .9 + i / KB.embers) % 1, a = i * 1.7, S = put('ember', cx + Math.cos(a) * .35, cy + Math.sin(a) * .35, .3 + ph * 1.4); if (!S) break; S.alpha = (1 - ph) * k; } }
  // Searing Bleed: drops falling off the foe
  for (const b of K.bleeds) { if (!b.on || !b.foe) continue; for (let i = 0; i < 2; i++) { const ph = reduce ? .5 : (t * 1.3 + i * .5 + b.left) % 1, S = put('drop', b.foe.x + .5 + (i ? .14 : -.12), b.foe.y + .45, .95 - ph * .8); if (!S) break; S.alpha = .9 * (1 - ph * .5); } }
  // flashes: the ward setting, the undertow's pulse, Kindled Blood's ignition, a crescent's end, a snap, an ampoule breaking
  for (const fl of K.flashes) { if (!(fl.life > 0)) continue; const k = fl.life / fl.max, S = put(fl.kind === 'kindled' ? 'ringEmber' : fl.kind === 'ward' ? 'ring' : 'ringBlood', fl.x, fl.y, fl.kind === 'snap' ? .85 : .06); if (!S) break;
    S.scale = (fl.kind === 'snap' ? .45 : fl.kind === 'undertow' ? fl.r * .45 : fl.r) * (reduce ? 1 : 1.25 - .25 * k); S.sx = S.scale; S.alpha = .85 * k; if (fl.kind === 'snap') { S.pitch = Math.PI / 2; S.sz = S.scale; S.yaw = Math.atan2(fl.y - cy, fl.x - cx); } }
  return PLAN.n;
}
// One slot into Close View's model stream (MODEL_FLOATS 10: position, normal, rgb, alpha; +2 lit from within), as greatbow-view.ts.
export function writeBladeEffectSlot(out, offset, end, S) {
  const m = BLADE_EFFECT_MODELS[S.kind]; if (!m || !Number.isSafeInteger(offset) || offset < 0 || offset + m.length / 9 * 10 > Math.min(end, out.length)) return offset;
  if (!Number.isFinite(S.x + S.y + S.z + S.yaw + S.pitch + S.scale + S.sx + S.sz + S.alpha) || !(S.scale > 0) || !(S.sx > 0) || !(S.sz > 0)) return offset;
  const cy = Math.cos(S.yaw), sy = Math.sin(S.yaw), cp = Math.cos(S.pitch), sp = Math.sin(S.pitch), glow = GLOW[S.kind] ? 2 : 0, a = clamp(S.alpha);
  for (let i = 0; i < m.length; i += 9) {
    const lx = m[i] * S.sx, ly = m[i + 1] * S.scale, lz = m[i + 2] * S.sz, px = lx * cp - lz * sp, pz = lx * sp + lz * cp;
    out[offset++] = S.x + px * cy - ly * sy; out[offset++] = S.y + px * sy + ly * cy; out[offset++] = S.z + pz;
    const nx0 = m[i + 3] / S.sx, ny0 = m[i + 4] / S.scale, nz0 = m[i + 5] / S.sz, nx = nx0 * cp - nz0 * sp, nz = nx0 * sp + nz0 * cp, wx = nx * cy - ny0 * sy, wy = nx * sy + ny0 * cy, l = Math.hypot(wx, wy, nz) || 1;
    out[offset++] = wx / l; out[offset++] = wy / l; out[offset++] = nz / l; out[offset++] = m[i + 6]; out[offset++] = m[i + 7]; out[offset++] = m[i + 8]; out[offset++] = glow + a;
  }
  return offset;
}
