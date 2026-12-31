// The Greatbow's presentation (greatbow.ts holds the rules; docs/greatbow-design.md). Presentation only: bake-once meshes,
// a fixed pool of effect slots, the Standard View's canvas drawing and the hero's draw clock. Nothing here allocates per frame.
//
// THE BOW: an original heavy war-bow about the Wayfarer's own height: two thick, flat limbs of dark laminated wood bound in
// iron at the grip and capped in iron horn at the tips, a leather-wrapped grip, a thick pale string. Close View draws it in
// the bow hand (close-view-player-presentation.ts CLOSE_VIEW_HELD_GEAR.greatbow): braced (`greatbow`) at rest, and drawn
// (`greatbow-drawn`, the string pulled back into a V to the nock) while a draw is held. close-view-hero.ts greatbowPose holds
// it low at her side at rest, raises it upright on the aim and brings the other hand back to the string as she draws.
// EFFECTS (Close View and Standard View alike): arrows in flight (the volley, the marking arrow, the great arrows, the spirals),
// the sky arrow rising, the rain's falling arrows and its ring on the ground, the trail's arrows, its fire patches with their
// flames, Hunter's Mark (a red-gold diamond over the foe and a ring at its feet), bleeding (dark drops) and hit flashes.
// Reduced motion keeps every form, still: no flicker, no spin, the diamond does not bob.
import { GREATBOW, greatbowSidePoint } from './greatbow.js?v=r1549-bc419893ea2f';
import { part, block } from './close-view-mesh.js?v=r1549-bc419893ea2f';
import { BLOODSTORM, bloodWater } from './bloodstorm.js?v=r1549-bc419893ea2f'; // the Bloodstorm (1541): the trail's fire in larger gouts (presentation only)

export const GREATBOW_LOOK = Object.freeze({
  wood: 0x3d2a1c, woodLight: 0x5c4129, iron: 0x6d6f70, horn: 0x2a2522, grip: 0x7a5236, string: 0xd9ceb2,
  shaft: 0x8c6b45, head: 0xc4c9cd, fletch: 0xa23a28, great: 0xe8b25c, ember: 0xff7a26, flame: 0xffc14a, scorch: 0x4a1d0e, mark: 0xff5a36, markCore: 0xffe08a, blood: 0x8a1414,
  // Hero gear (recipe units: grip at (.17, -.25, .79), the bow's long axis +Z through it; .82 recipe to source).
  bow: Object.freeze({ half: 1.02, brace: .26, drawnBend: .38, drawnHalf: .96, nock: .9, limb: Object.freeze([.050, .088]), tip: Object.freeze([.022, .036]) }),
  // The hero's draw: the bow is fully drawn `drawSec` s into the hold (a heavy, quick pull), the string snaps back over
  // `snapSec` s after a loose.
  pose: Object.freeze({ drawSec: .3, snapSec: .22 }),
  // The hero's arms (close-view-hero.ts greatbowPose; source space from the bow shoulder, in arm reaches: side out, up, forward;
  // the grip frame's yaw in and pitch up, radians). rest: the bow carried low and slanted at her side; aim: the bow arm out on
  // the aim, the bow upright (a slight cant); hand: the draw hand's grip frame at the string; turn: the chest turned side-on
  // to the aim at full draw; lean: back a little into it.
  arms: Object.freeze({ rest: Object.freeze([.18, -.82, .22, .15, -.55]), aim: Object.freeze([-.04, .05, .97, 0, 1.42]), hand: Object.freeze([1.25, -.2]), turn: .55, lean: -.06 }),
  // Effects: slots, tier triangle budgets and the forms' sizes (tiles).
  fx: Object.freeze({ slots: 48, reduced: 24, budget: Object.freeze({ full: 960, balanced: 640, low: 320 }), z: .85, great: 1.7, side: 1.45, light: 1.15, // side: a shorter rigid shaft, so it does not span the bend as a chord
    drop: Object.freeze({ top: 2.6, scale: .8 }), sky: Object.freeze({ rise: 7, scale: 1.1 }), mark: Object.freeze({ z: 1.55, bob: .06, spin: 2.2, ring: .55 }),
    fire: Object.freeze({ flicker: 9, tongues: 5, scorch: .3 }),
    // Streaks behind arrows ([length, width, alpha]): the primary's long, the side arrows' short and faint (three at once at the loose),
    // the light arrow's thin. landAlpha: the ring where a falling arrow lands, faint so a trail does not stack into a tube.
    streak: Object.freeze({ great: Object.freeze([1.6, 1.2, .8]), side: Object.freeze([.9, .7, .45]), light: Object.freeze([1, .7, .55]) }),
    // The side arrows' streak bends with their curve: `segs` short pieces of `seg` tiles, each laid back along the same arc and
    // turned to its tangent there, thinning and fading toward the tail.
    sideStreak: Object.freeze({ segs: 3, seg: .4, fade: .3 }), landAlpha: .4, bleed: Object.freeze({ drops: 2, fall: .7 }) }),
  closeViewDy: .37, // Close View stands actors at (x + .5, y + .82); the rules' centre is (x + .5, y + .45)
});
const L = GREATBOW_LOOK, B = L.bow;
const rgb = (h) => [(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255];
const clamp = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, Number.isFinite(x) ? x : lo));
const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };

// ---------------------------------------------------------------- bake-once meshes (9 floats a vertex: position, normal, rgb)
function tri(out, a, b, c, col) { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz); if (!(l > 1e-12)) return; nx /= l; ny /= l; nz /= l;
  const k = rgb(col); for (const p of [a, b, c]) out.push(p[0], p[1], p[2], nx, ny, nz, k[0], k[1], k[2]); }
// A loft of rings (each `sides` points) along a path; rings[i] are [x,y,z] arrays. Outward wound when the rings turn
// anticlockwise about the path's direction.
function loft(out, rings, col) { for (let i = 1; i < rings.length; i++) { const a = rings[i - 1], b = rings[i], n = a.length; for (let j = 0; j < n; j++) { const k = (j + 1) % n; tri(out, a[j], a[k], b[k], col); tri(out, a[j], b[k], b[j], col); } } }
// A flattened 4-sided section at centre c, across u (half-width w) and v (half-thickness t): a diamond-ish box, cheap and solid.
const ring4 = (c, u, v, w, t) => [[c[0] + u[0] * w, c[1] + u[1] * w, c[2] + u[2] * w], [c[0] + v[0] * t, c[1] + v[1] * t, c[2] + v[2] * t], [c[0] - u[0] * w, c[1] - u[1] * w, c[2] - u[2] * w], [c[0] - v[0] * t, c[1] - v[1] * t, c[2] - v[2] * t]];
const mesh = (list) => ({ mesh: Float32Array.from(list), px: 0, py: 0, pz: 0, swing: 0 });

// The bow in recipe space. `bend`: how far the tips sit behind the grip toward the string (-x), `half`: the limb's length.
// The limbs: dark wood from the grip, the last station capped in horn; the grip: a leather wrap bound in iron at each end; the
// string: tip to tip (braced) or tip to the nock to tip (drawn). 92 triangles drawn, 86 braced (inside the 96 of held gear).
function bowParts(bend, half, nock) {
  const X = .17, Y = -.25, Z = .79, U = [0, 1, 0], V = [1, 0, 0], wood = [], iron = [], grip = [], str = [];
  const at = (s) => { const t = Math.abs(s); return [X - bend * t * t * (1 + .25 * t), Y, Z + Math.sign(s) * half * t]; }; // the limb's curve
  for (const side of [1, -1]) { const st = [.12, .38, .64, .86, 1], rings = [];
    for (const s of st) { const c = at(side * s), w = B.limb[1] + (B.tip[1] - B.limb[1]) * s, t = B.limb[0] + (B.tip[0] - B.limb[0]) * s; rings.push(ring4(c, U, V, w, t)); }
    if (side < 0) rings.reverse(); loft(wood, rings.slice(0, 4), L.wood); loft(iron, rings.slice(3), L.horn); }
  { const a = at(.12), b = at(-.12), r = (c, w) => ring4(c, U, V, w, w * .8); loft(grip, [r(b, .07), r([X, Y, Z], .064), r(a, .07)], L.grip); }
  { const top = at(1), bot = at(-1), w = .012; // the string: a thin three-sided cord
    const seg = (p, q) => { const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l = Math.hypot(...d), t = d.map((x) => x / l), u = Math.abs(t[1]) < .9 ? [0, 1, 0] : [1, 0, 0];
      const n = [u[0] - t[0] * (u[0] * t[0] + u[1] * t[1] + u[2] * t[2]), u[1] - t[1] * (u[0] * t[0] + u[1] * t[1] + u[2] * t[2]), u[2] - t[2] * (u[0] * t[0] + u[1] * t[1] + u[2] * t[2])], nl = Math.hypot(...n), nn = n.map((x) => x / nl);
      const bb = [t[1] * nn[2] - t[2] * nn[1], t[2] * nn[0] - t[0] * nn[2], t[0] * nn[1] - t[1] * nn[0]];
      const r = (c) => [0, 1, 2].map((i) => { const a = i * Math.PI * 2 / 3; return [c[0] + (Math.cos(a) * nn[0] + Math.sin(a) * bb[0]) * w, c[1] + (Math.cos(a) * nn[1] + Math.sin(a) * bb[1]) * w, c[2] + (Math.cos(a) * nn[2] + Math.sin(a) * bb[2]) * w]; });
      loft(str, [r(p), r(q)], L.string); };
    if (nock > 0) { const n = [X - nock, Y, Z]; seg(top, n); seg(n, bot); } else seg(top, bot); }
  return Object.freeze([mesh(wood), mesh(iron), mesh(grip), mesh(str)]);
}
export const GREATBOW_HERO_GEAR = bowParts(B.brace, B.half, 0), GREATBOW_DRAWN_GEAR = bowParts(B.drawnBend, B.drawnHalf, B.nock);
export const greatbowGearTriangles = (parts) => parts.reduce((n, p) => n + p.mesh.length / 27, 0);
// The nock's place behind the grip at full draw, in source units of the hero frame (recipe x .82 x the held scale).
export const GREATBOW_NOCK_RECIPE = B.nock;

// The shrine (a prop: greatbow-find.ts): a weathered stone rack with the bow laid across it. Its own small model.
export const GREATBOW_SHRINE_MODEL = (() => {
  const parts = [block(0, 0, .10, .32, .22, .10, 0x3b3530), block(-.2, 0, .38, .06, .06, .24, 0x4a423a), block(.2, 0, .38, .06, .06, .24, 0x4a423a)];
  for (const p of GREATBOW_HERO_GEAR) { const m = p.mesh.slice(); for (let i = 0; i < m.length; i += 9) { const x = m[i] - .17, y = m[i + 1] + .25, z = m[i + 2] - .79; // laid flat across the rack
    m[i] = z * .42; m[i + 1] = y * .42; m[i + 2] = .66 - x * .42; const nx = m[i + 3], nz = m[i + 5]; m[i + 3] = nz; m[i + 5] = -nx; } parts.push({ mesh: m, px: 0, pz: 0, swing: 0 }); }
  return Object.freeze(parts);
})();

// ---------------------------------------------------------------- effect forms (local: +x forward, +z up; unit tiles)
// glow 1: lit from within (LIT_ALPHA), 0: a solid lit by the scene.
function arrowForm(len = 1) { const o = [], s = .014, a = -.55 * len, b = .36 * len, h = .5 * len; // shaft, head, fletching: 20 triangles
  loft(o, [ring4([a, 0, 0], [0, 1, 0], [0, 0, 1], s, s), ring4([b, 0, 0], [0, 1, 0], [0, 0, 1], s, s)], L.shaft);
  const hb = ring4([b, 0, 0], [0, 1, 0], [0, 0, 1], .045, .02), tip = [h, 0, 0]; for (let j = 0; j < 4; j++) tri(o, hb[j], hb[(j + 1) % 4], tip, L.head);
  for (const [u, v] of [[[0, 1, 0], [0, 0, 1]], [[0, 0, 1], [0, 1, 0]]]) { const f0 = [a + .02, 0, 0], f1 = [a + .2 * len, 0, 0], q = (p, k) => [p[0] - .03, p[1] + u[1] * k, p[2] + u[2] * k];
    for (const k of [.06, -.06]) { tri(o, f0, f1, q(f0, k), L.fletch); tri(o, f0, q(f0, k), f1, L.fletch); } }
  return o; }
function streakForm() { const o = [], N = 4; for (const [u, v] of [[[0, 1, 0], 1], [[0, 0, 1], 1]]) for (let i = 0; i < N; i++) { const x0 = -i / N, x1 = -(i + 1) / N, w0 = .07 * (1 - i / N), w1 = .07 * (1 - (i + 1) / N);
  const p = (x, w) => [x, u[1] * w, u[2] * w], q = (x, w) => [x, -u[1] * w, -u[2] * w]; tri(o, p(x0, w0), q(x0, w0), q(x1, w1), L.great); tri(o, p(x0, w0), q(x1, w1), p(x1, w1), L.great); tri(o, p(x0, w0), q(x1, w1), q(x0, w0), L.great); tri(o, p(x0, w0), p(x1, w1), q(x1, w1), L.great); } return o; } // 32
function ringForm(col, inner = .82) { const o = [], N = 16; for (let i = 0; i < N; i++) { const a0 = i * Math.PI * 2 / N, a1 = (i + 1) * Math.PI * 2 / N, p = (a, r) => [Math.cos(a) * r, Math.sin(a) * r, 0];
  tri(o, p(a0, inner), p(a0, 1), p(a1, 1), col); tri(o, p(a0, inner), p(a1, 1), p(a1, inner), col); } return o; } // 32
function flameForm() { const o = [], n = L.fx.fire.tongues; for (let i = 0; i < n; i++) { const a = i * 2.4, r = i ? .25 + .2 * ((i * 37) % 7) / 7 : 0, x = Math.cos(a) * r, y = Math.sin(a) * r, h = i ? .32 + .12 * ((i * 13) % 5) / 5 : .55, w = i ? .1 : .15;
  for (const [u, v] of [[1, 0], [0, 1]]) { const p = [x - u * w, y - v * w, 0], q = [x + u * w, y + v * w, 0], t = [x, y, h]; tri(o, p, q, t, i ? L.ember : L.flame); tri(o, q, p, t, i ? L.ember : L.flame); } }
  return o; } // 20
// The patch's ground: a faint, unlit scorch under the flames, so the tongues read and the floor shows through.
function scorchForm() { const o = [], N = 8; for (let i = 0; i < N; i++) { const a0 = i * Math.PI * 2 / N, a1 = (i + 1) * Math.PI * 2 / N; tri(o, [0, 0, .01], [Math.cos(a0) * .8, Math.sin(a0) * .8, .01], [Math.cos(a1) * .8, Math.sin(a1) * .8, .01], L.scorch); } return o; } // 8
function gemForm(col, w = .1, h = .14) { const o = [], P = [[w, 0, 0], [0, w, 0], [-w, 0, 0], [0, -w, 0]], top = [0, 0, h], bot = [0, 0, -h]; for (let i = 0; i < 4; i++) { tri(o, P[i], P[(i + 1) % 4], top, col); tri(o, P[(i + 1) % 4], P[i], bot, col); } return o; } // 8
const FORMS = { arrow: [arrowForm(), 0], streak: [streakForm(), 1], ring: [ringForm(L.great), 1], markRing: [ringForm(L.mark, .7), 1], fire: [flameForm(), 1], scorch: [scorchForm(), 0], mark: [gemForm(L.mark, .11, .17), 1], markCore: [gemForm(L.markCore, .05, .08), 1], blood: [gemForm(L.blood, .035, .06), 0] };
export const GREATBOW_EFFECT_MODELS = Object.freeze(Object.fromEntries(Object.entries(FORMS).map(([k, v]) => [k, Float32Array.from(v[0])])));
const GLOW = Object.freeze(Object.fromEntries(Object.entries(FORMS).map(([k, v]) => [k, v[1]])));
export const greatbowEffectTriangles = (kind) => (GREATBOW_EFFECT_MODELS[kind]?.length || 0) / 27;
export const GREATBOW_EFFECT_TRIANGLES = L.fx.budget.full;
export const greatbowEffectBudget = (tier) => L.fx.budget[tier] ?? L.fx.budget.low;
// Each slot: kind, place, yaw (about z), pitch (nose up, about its own side axis), scale, sx (along), sz (up), alpha.
export const GREATBOW_EFFECT_SLOTS = Object.freeze(Array.from({ length: L.fx.slots }, () => ({ kind: 'arrow', x: 0, y: 0, z: 0, yaw: 0, pitch: 0, scale: 1, sx: 1, sz: 1, alpha: 1, ground: false })));

// ---------------------------------------------------------------- the plan (read-only over game.greatbow)
const PLAN = { n: 0, tri: 0, max: 0, budget: 0 }, CP = { x: 0, y: 0, dx: 1, dy: 0 };
// Standard View's flame tongues over a patch: [x, y] in patch radii (drawn back rows first) and height share.
const STD_TONGUES = Object.freeze([[-.35, -.55, .7], [.4, -.5, .8], [-.75, -.05, .6], [.75, 0, .65], [-.3, .45, .85], [.35, .5, .7], [0, 0, .9]].map(Object.freeze));
function put(kind, x, y, z) { const P = PLAN; if (P.n >= P.max || !Number.isFinite(x + y + z)) return null; const t = greatbowEffectTriangles(kind); if (!t || P.tri + t > P.budget) return null;
  P.tri += t; const S = GREATBOW_EFFECT_SLOTS[P.n++]; S.kind = kind; S.x = x; S.y = y; S.z = z; S.yaw = 0; S.pitch = 0; S.scale = 1; S.sx = 1; S.sz = 1; S.alpha = 1; S.ground = false; return S; }
const foeOf = (g, id) => { for (const e of g.enemies || []) if (String(e.id) === id) return e; return null; };
// Fills the slots in priority order (marks first, so a crowded frame never loses who is marked; then fire, arrows in flight,
// the rain's rings and falling arrows, bleeding, flashes). Returns how many were filled.
export function greatbowEffectPlan(game, reduce = false, tier = 'balanced', nowMs = NaN) {
  const K = game?.greatbow; PLAN.n = 0; PLAN.tri = 0; if (!K) return 0; PLAN.max = reduce ? L.fx.reduced : L.fx.slots; PLAN.budget = greatbowEffectBudget(tier);
  const F = L.fx, now = (Number.isFinite(nowMs) ? nowMs : Number(game.lastUpdateNow) || 0) / 1000, M = GREATBOW;
  if (Array.isArray(K.marks)) for (const m of K.marks) { if (!m?.on || !(m.left > 0)) continue; const e = m.foe && String(m.foe.id) === m.id ? m.foe : foeOf(game, m.id); if (!e || e.dead) continue;
    const x = e.x + .5, y = e.y + .45, fade = clamp(m.left / .6), bob = reduce ? 0 : Math.sin(now * 3 + x) * F.mark.bob, top = F.mark.z + Math.min(1.2, Math.max(0, (Number(e.bodyRadius) || .38) - .38) * 1.5);
    const D = put('mark', x, y, top + bob); if (D) { D.yaw = reduce ? .6 : now * F.mark.spin; D.alpha = .95 * fade; }
    const C = put('markCore', x, y, top + bob); if (C) { C.yaw = D?.yaw || 0; C.alpha = fade; }
    const R = put('markRing', x, y, .03); if (R) { R.scale = F.mark.ring + Math.max(0, (Number(e.bodyRadius) || .38) - .38); R.alpha = .7 * fade; R.ground = true; } }
  const gout = bloodWater(game) ? BLOODSTORM.bow : null; // the Bloodstorm: taller, wider flames; the patch's rules are untouched
  if (Array.isArray(K.fires)) for (const q of K.fires) { if (!q?.on) continue; const life = clamp(q.life / (q.max || M.fire.life)), G = put('scorch', q.x, q.y, .005); if (G) { G.scale = q.r * .85; G.sx = G.scale; G.yaw = q.x * 1.3; G.alpha = F.fire.scorch * life; G.ground = true; }
    const S = put('fire', q.x, q.y, 0); if (!S) break;
    S.scale = q.r * (.7 + .3 * life); S.sx = S.scale; S.sz = (reduce ? .9 : .75 + .3 * Math.abs(Math.sin(now * F.fire.flicker + q.x * 3.1 + q.y * 1.7))) * (.5 + .5 * life); S.yaw = q.x * 2.3 + q.y; S.alpha = .55 + .45 * life; S.ground = true;
    if (gout) { S.scale *= gout.spread; S.sx = S.scale; S.sz *= gout.gout; } }
  if (Array.isArray(K.arrows)) for (const a of K.arrows) { if (!a?.on || !Number.isFinite(a.x + a.y)) continue; const yaw = Math.atan2(a.dy || 0, a.dx || 1);
    if (a.kind === 'sky') { const S = put('arrow', a.x, a.y, F.z + F.sky.rise * a.age * a.age / Math.max(.05, M.medium.up)); if (S) { S.pitch = Math.PI / 2 - .12; S.yaw = yaw; S.scale = F.sky.scale; S.sx = F.sky.scale; S.alpha = clamp(1 - a.age / M.medium.up * .4); } continue; }
    const great = a.kind === 'great' || a.kind === 'side' || a.kind === 'spiral', size = a.kind === 'side' ? F.side : great ? F.great : a.kind === 'light' ? F.light : 1, z = F.z + (a.kind === 'spiral' ? Math.sin(a.ang || 0) * M.awakened.radius * .8 : 0);
    const S = put('arrow', a.x, a.y, z); if (!S) break; S.yaw = yaw; S.scale = size; S.sx = size; S.alpha = a.origin === 'echo' ? .55 : 1;
    if (a.kind === 'side' && Number.isFinite(a.u)) { const Q = F.sideStreak, k = F.streak.side, D = Math.hypot((a.tx ?? a.x) - (a.sx ?? a.x), (a.ty ?? a.y) - (a.sy ?? a.y)); let u = a.u;
      for (let i = 0; i < Q.segs; i++) { const back = (i ? Q.seg : .4 * size), sp = Math.max(.05, Math.hypot(D, Math.PI * (Number(a.w) || 0) * Math.cos(Math.PI * u))); u = Math.max(0, u - back / sp); if (!(u > 0) && i) break;
        greatbowSidePoint(a, u, CP); const T = put('streak', CP.x, CP.y, z); if (!T) break; const f = 1 - i * Q.fade; T.yaw = Math.atan2(CP.dy, CP.dx); T.sx = Q.seg * 1.15; T.scale = k[1] * f; T.alpha = k[2] * f; }
      continue; }
    if (great || a.kind === 'light') { const T = put('streak', a.x - Math.cos(yaw) * .4 * size, a.y - Math.sin(yaw) * .4 * size, z); if (T) { const k = a.kind === 'great' ? F.streak.great : great ? F.streak.side : F.streak.light; T.yaw = yaw; T.sx = k[0]; T.scale = k[1]; T.alpha = k[2]; } } }
  if (Array.isArray(K.rains)) for (const r of K.rains) { if (!r?.on) continue; const S = put('ring', r.x, r.y, .03); if (!S) break; S.scale = r.r; S.alpha = .45 * clamp(r.life / .5); S.ground = true; }
  if (Array.isArray(K.drops)) for (const q of K.drops) { if (!q?.on) continue; const k = clamp(q.t), S = put('arrow', q.x, q.y, .25 + (F.drop.top - .25) * (1 - k * k)); if (!S) break; S.pitch = -Math.PI / 2 + .15; S.yaw = q.x * 1.7 + q.y; S.scale = F.drop.scale; S.sx = F.drop.scale; S.alpha = q.kind === 'trail' ? 1 : .85; }
  if (Array.isArray(K.bleeds)) for (const b of K.bleeds) { if (!b?.on || !(b.left > 0)) continue; const e = b.foe && String(b.foe.id) === b.id ? b.foe : foeOf(game, b.id); if (!e || e.dead) continue;
    for (let i = 0; i < F.bleed.drops; i++) { const ph = reduce ? .5 : (now * 1.3 + i * .5 + e.x * .37) % 1, S = put('blood', e.x + .5 + (i ? .14 : -.12), e.y + .45 + (i ? -.06 : .08), .9 - ph * F.bleed.fall); if (!S) break; S.alpha = .9 * (1 - ph * .5); } }
  if (Array.isArray(K.flashes)) for (const f of K.flashes) { if (!f?.on) continue; const t = 1 - clamp(f.life / (f.max || .25)), S = put('ring', f.x, f.y, f.kind === 'land' ? .04 : f.kind === 'mark' ? .9 : .6); if (!S) break;
    S.scale = (f.kind === 'land' ? f.r : f.kind === 'stop' ? .6 : .3) * (.4 + .8 * t); S.alpha = (1 - t) * (f.kind === 'mark' ? 1 : f.kind === 'land' ? F.landAlpha : .8); S.ground = f.kind === 'land'; }
  return PLAN.n;
}
// One slot into Close View's model stream (MODEL_FLOATS 10: position, normal, rgb, alpha; +2 lit from within).
export function writeGreatbowEffectSlot(out, offset, end, S) {
  const m = GREATBOW_EFFECT_MODELS[S.kind]; if (!m || !Number.isSafeInteger(offset) || offset < 0 || offset + m.length / 9 * 10 > Math.min(end, out.length)) return offset;
  if (!Number.isFinite(S.x + S.y + S.z + S.yaw + S.pitch + S.scale + S.sx + S.sz + S.alpha) || !(S.scale > 0) || !(S.sx > 0) || !(S.sz > 0)) return offset;
  const cy = Math.cos(S.yaw), sy = Math.sin(S.yaw), cp = Math.cos(S.pitch), sp = Math.sin(S.pitch), glow = GLOW[S.kind] ? 2 : 0, a = clamp(S.alpha);
  for (let i = 0; i < m.length; i += 9) {
    const lx = m[i] * S.sx, ly = m[i + 1] * S.scale, lz = m[i + 2] * S.sz, px = lx * cp - lz * sp, pz = lx * sp + lz * cp; // pitch about local y, then yaw
    out[offset++] = S.x + px * cy - ly * sy; out[offset++] = S.y + px * sy + ly * cy; out[offset++] = S.z + pz;
    const nx0 = m[i + 3] / S.sx, ny0 = m[i + 4] / S.scale, nz0 = m[i + 5] / S.sz, nx = nx0 * cp - nz0 * sp, nz = nx0 * sp + nz0 * cp, wx = nx * cy - ny0 * sy, wy = nx * sy + ny0 * cy, l = Math.hypot(wx, wy, nz) || 1;
    out[offset++] = wx / l; out[offset++] = wy / l; out[offset++] = nz / l; out[offset++] = m[i + 6]; out[offset++] = m[i + 7]; out[offset++] = m[i + 8]; out[offset++] = glow + a;
  }
  return offset;
}
// The arrow on the string while she draws (Close View): from the draw hand forward through the bow hand. Written after the hero
// from the two real sockets (world space), so it sits in her hands whatever the pose.
export const GREATBOW_NOCK_TRIANGLES = greatbowEffectTriangles('arrow');
const NOCK = { kind: 'arrow', x: 0, y: 0, z: 0, yaw: 0, pitch: 0, scale: 1.25, sx: 1.25, sz: 1.25, alpha: 1 };
export function writeGreatbowNock(out, offset, end, drawSocket, bowSocket, draw) {
  if (!(draw > .5) || !drawSocket || !bowSocket || drawSocket.length !== 16 || bowSocket.length !== 16) return offset;
  const ax = drawSocket[12], ay = drawSocket[13], az = drawSocket[14], bx = bowSocket[12], by = bowSocket[13], bz = bowSocket[14], dx = bx - ax, dy = by - ay, dz = bz - az, h = Math.hypot(dx, dy), d = Math.hypot(h, dz);
  if (!Number.isFinite(d) || d < .05 || d > 3) return offset; const len = d + .35, k = len / .91; // the arrow's length is .91 of its form
  NOCK.yaw = Math.atan2(dy, dx); NOCK.pitch = Math.atan2(dz, h); NOCK.sx = k; NOCK.scale = 1; NOCK.sz = 1;
  const c = .55 * k - .02; NOCK.x = ax + Math.cos(NOCK.yaw) * Math.cos(NOCK.pitch) * c; NOCK.y = ay + Math.sin(NOCK.yaw) * Math.cos(NOCK.pitch) * c; NOCK.z = az + Math.sin(NOCK.pitch) * c; // the nock at the draw hand
  return writeGreatbowEffectSlot(out, offset, end, NOCK);
}

// ---------------------------------------------------------------- the hero's draw (both views)
// How far drawn (0..1) and the string's snap after a loose (1 just loosed .. 0): from the rules' hold and the last loose.
const DRAW = { draw: 0, snap: 0, drawn: false };
export function greatbowDrawState(game, nowMs = NaN, out = DRAW) {
  const k = game?.greatbow, h = k?.hold, now = Number.isFinite(nowMs) ? nowMs : Number(game?.lastUpdateNow) || 0;
  out.draw = h ? smooth(clamp((Number(h.elapsed) || 0) / L.pose.drawSec)) : 0; out.drawn = out.draw > .5;
  const lo = k?.loose; out.snap = lo && Number.isFinite(lo.at) && now >= lo.at ? clamp(1 - (now - lo.at) / (L.pose.snapSec * 1000)) : 0;
  return out;
}
// Close View's held profile for the bow: braced, or drawn while a draw is held.
export function greatbowHeldProfile(game, nowMs = NaN) { return greatbowDrawState(game, nowMs).drawn ? 'greatbow-drawn' : 'greatbow'; }

// ---------------------------------------------------------------- Standard View (canvas)
const PT = { x: 0, y: 0 };
// The bow in the bow hand: upright on the aim while drawn (the string pulled back to the nock with the arrow on it), carried
// slanted across the back at rest. cx, cy: the body's centre in screen pixels; s the tile's size.
export function drawGreatbowHeld(ctx, cx, cy, s, facing, game = null, now = NaN) {
  const D = greatbowDrawState(game, now), v = game?.player?.attackVisual, aimV = v?.weaponKind === 'greatbow' && v.aim ? v.aim : game?.save?.lastAim || { x: facing === 'left' ? -1 : 1, y: 0 };
  const active = D.draw > 0 || D.snap > 0, aim = Math.atan2(aimV.y || 0, aimV.x || 1);
  ctx.save(); try {
    if (!active) { // slung: slanted across her back, string outward
      const side = facing === 'left' ? 1 : -1; ctx.translate(cx + side * s * .08, cy - s * .05); ctx.rotate(side * .55); bowShape(ctx, s * .58, 0, 0); return; }
    ctx.translate(cx + Math.cos(aim) * s * .32, cy + Math.sin(aim) * s * .22 - s * .05); ctx.rotate(aim);
    const pull = D.draw * s * .3; bowShape(ctx, s * .58, pull, D.snap);
    if (D.draw > .5) { ctx.strokeStyle = '#8c6b45'; ctx.lineWidth = Math.max(1, s * .022); ctx.beginPath(); ctx.moveTo(-pull, 0); ctx.lineTo(s * .34, 0); ctx.stroke(); ctx.fillStyle = '#c4c9cd'; ctx.beginPath(); ctx.moveTo(s * .34, -s * .035); ctx.lineTo(s * .44, 0); ctx.lineTo(s * .34, s * .035); ctx.fill(); }
  } finally { ctx.restore(); }
}
// The bow's side view along +x (the aim): limbs in a heavy arc, iron tips, the string (pulled back `pull` px; `snap` wobbles it).
function bowShape(ctx, half, pull, snap) {
  const bend = half * .32 + pull * .35; ctx.lineCap = 'round';
  ctx.strokeStyle = '#2a1d14'; ctx.lineWidth = Math.max(2, half * .16); ctx.beginPath(); ctx.moveTo(-bend, -half); ctx.quadraticCurveTo(bend * .9, 0, -bend, half); ctx.stroke();
  ctx.strokeStyle = '#5c4129'; ctx.lineWidth = Math.max(1, half * .09); ctx.beginPath(); ctx.moveTo(-bend, -half); ctx.quadraticCurveTo(bend * .9, 0, -bend, half); ctx.stroke();
  ctx.fillStyle = '#6d6f70'; for (const y of [-half, half]) { ctx.beginPath(); ctx.arc(-bend, y, Math.max(1.5, half * .07), 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = '#7a5236'; ctx.fillRect(bend * .45 - half * .06, -half * .12, half * .12, half * .24);
  const wob = snap > 0 ? Math.sin(snap * 18) * snap * half * .08 : 0; ctx.strokeStyle = '#d9ceb2'; ctx.lineWidth = Math.max(1, half * .03);
  ctx.beginPath(); ctx.moveTo(-bend, -half); ctx.lineTo(-bend - pull + wob, 0); ctx.lineTo(-bend, half); ctx.stroke();
}
// The bow's effects on the canvas, shaped as in Close View (arrows, falling arrows, the rain's ring, fire, marks, bleeding).
export function drawGreatbowEffects(ctx, game, toScreen, s, capture = null) {
  if (capture || !game?.greatbow) return; const reduce = !!(game.presentation?.reduceMotion || game.presentation?.safeMode), n = greatbowEffectPlan(game, reduce, game.presentation?.quality || 'balanced');
  ctx.save(); try { for (let i = 0; i < n; i++) { const q = GREATBOW_EFFECT_SLOTS[i]; PT.x = q.x; PT.y = q.y; const a = toScreen(PT); if (!a) continue;
    ctx.save(); ctx.translate(a[0], a[1] - q.z * s * .5); ctx.globalAlpha = clamp(q.alpha); ctx.lineCap = 'round'; ctx.beginPath();
    if (q.kind === 'arrow') { const down = Math.abs(q.pitch) > .8; if (down) { const L2 = s * .4 * q.sx; ctx.strokeStyle = '#8c6b45'; ctx.lineWidth = Math.max(1, s * .02 * q.scale); ctx.moveTo(0, -L2 * (q.pitch > 0 ? -1 : 1)); ctx.lineTo(0, 0); ctx.stroke(); }
      else { ctx.rotate(q.yaw); const L2 = s * .55 * q.sx; ctx.strokeStyle = '#8c6b45'; ctx.lineWidth = Math.max(1, s * .022 * q.scale); ctx.moveTo(-L2, 0); ctx.lineTo(L2 * .65, 0); ctx.stroke(); ctx.fillStyle = '#c4c9cd'; ctx.beginPath(); ctx.moveTo(L2 * .6, -s * .04 * q.scale); ctx.lineTo(L2 * .92, 0); ctx.lineTo(L2 * .6, s * .04 * q.scale); ctx.fill(); ctx.fillStyle = '#a23a28'; ctx.fillRect(-L2, -s * .035 * q.scale, s * .14 * q.scale, s * .07 * q.scale); } }
    else if (q.kind === 'streak') { ctx.rotate(q.yaw); const L2 = s * q.sx * .9, w = s * .06 * q.scale; ctx.fillStyle = '#e8b25c'; ctx.moveTo(0, -w); ctx.lineTo(-L2, 0); ctx.lineTo(0, w); ctx.closePath(); ctx.fill(); }
    else if (q.kind === 'ring' || q.kind === 'markRing') { const r = s * q.scale; ctx.strokeStyle = q.kind === 'ring' ? '#e8b25c' : '#ff5a36'; ctx.lineWidth = Math.max(1, s * .03); ctx.ellipse(0, 0, r, r * .55, 0, 0, Math.PI * 2); ctx.stroke(); }
    else if (q.kind === 'scorch') { const r = s * q.scale * .8; ctx.fillStyle = '#4a1d0e'; ctx.ellipse(0, 0, r, r * .5, 0, 0, Math.PI * 2); ctx.fill(); }
    else if (q.kind === 'fire') { const r = s * q.scale, h = s * .55 * q.sz, wd = s * .14 * Math.min(1.4, q.scale); ctx.fillStyle = '#ff7a26'; // tongues spread over the patch (back rows first)
      for (const [ox, oy, k] of STD_TONGUES) { const x = ox * r, y = oy * r * .5, hh = h * k; ctx.beginPath(); ctx.moveTo(x - wd, y); ctx.quadraticCurveTo(x, y - hh * .5, x, y - hh); ctx.quadraticCurveTo(x, y - hh * .5, x + wd, y); ctx.fill(); }
      ctx.fillStyle = '#ffc14a'; ctx.beginPath(); ctx.moveTo(-wd, 0); ctx.quadraticCurveTo(0, -h * .4, 0, -h * .75); ctx.quadraticCurveTo(0, -h * .4, wd, 0); ctx.fill(); }
    else if (q.kind === 'mark') { const w = s * .12, h = s * .17; ctx.fillStyle = '#ff5a36'; ctx.moveTo(0, -h); ctx.lineTo(w, 0); ctx.lineTo(0, h); ctx.lineTo(-w, 0); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#ffe08a'; ctx.lineWidth = Math.max(1, s * .02); ctx.stroke(); }
    else if (q.kind === 'markCore') { ctx.fillStyle = '#ffe08a'; ctx.arc(0, 0, s * .035, 0, Math.PI * 2); ctx.fill(); }
    else if (q.kind === 'blood') { ctx.fillStyle = '#8a1414'; ctx.arc(0, 0, s * .035, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore(); } } finally { ctx.restore(); }
}
export function drawGreatbowIcon(ctx, cx, cy, size) { ctx.save(); try { ctx.translate(cx, cy); ctx.rotate(-.6); bowShape(ctx, size * .42, 0, 0); ctx.strokeStyle = '#8c6b45'; ctx.lineWidth = Math.max(1, size * .03); ctx.beginPath(); ctx.moveTo(-size * .3, 0); ctx.lineTo(size * .32, 0); ctx.stroke(); ctx.fillStyle = '#c4c9cd'; ctx.beginPath(); ctx.moveTo(size * .3, -size * .05); ctx.lineTo(size * .42, 0); ctx.lineTo(size * .3, size * .05); ctx.fill(); ctx.fillStyle = '#a23a28'; ctx.fillRect(-size * .32, -size * .045, size * .1, size * .09); } finally { ctx.restore(); } }
export function drawGreatbowShrine(ctx, o, s) { const x = (o.x + .5) * s, y = (o.y + .65) * s; ctx.save(); try { ctx.fillStyle = '#3b3530'; ctx.beginPath(); ctx.ellipse(x, y, s * .4, s * .17, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#4a423a'; ctx.fillRect(x - s * .3, y - s * .42, s * .08, s * .4); ctx.fillRect(x + s * .22, y - s * .42, s * .08, s * .4);
  if (o.state !== 'opened') drawGreatbowIcon(ctx, x, y - s * .5, s * .9); } finally { ctx.restore(); } }
