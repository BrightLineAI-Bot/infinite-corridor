// The Rampart Staff's Close View effects (rampart-staff.ts holds the rules; rampart-staff-view.ts the Standard View; the held staff
// is hero gear, close-view-models.ts heroRampartStaff). Bake-once meshes, a fixed pool of effect slots filled each frame in priority
// order under a per-tier triangle budget (as trephining-blade-cv.ts does), and the writer into Close View's model stream. Nothing
// here allocates per frame.
//
// THE PSIONIC SHIELD: a faint bubble of pale-cyan facets round her (a ring of upright panels with a cap of facets above), brighter
// as it is fuller and flaring where a blow lands; broken, its shards fly outward and a dim, cracked ring stands at her feet with its
// cooldown. BALLAST: amber marks round her feet. THE ARTS: the Ironwood Guard's pale arc in front of her while the Riposte window
// is open, the Riposte's star, Groundswell's and Stonewake's expanding amber rings, the Keynote's pale ring. The cracks and the
// fissures are the ground pass's (rampart-staff-view.ts drawRampartGround; Close View captures it into its floor).
// Reduced motion holds every turn and pulse still and uses fewer slots.
import { RAMPART_STAFF as R, riposteOpen } from './rampart-staff.ts';
import { swingIndicator } from './melee-swing.ts';

const f = Object.freeze;
const hexRgb = (h) => { const n = parseInt(String(h).slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
// The colours are the rules' own (RAMPART_STAFF.look), read on first use: close-view-models.ts imports this module while the rules'
// module may still be loading (an import cycle through items.ts), so nothing at the top level reads them.
const COLORS = { psi: [0, 0, 0], deep: [0, 0, 0], glow: [0, 0, 0], ballast: [0, 0, 0], ballastDeep: [0, 0, 0] };
export const RAMPART_CV = f({
  closeViewDy: .37, // actors stand at y + .82 in Close View, the rules' centre is y + .45 (as trephining-blade-cv.ts)
  slots: 40, reduced: 24,
  budget: f({ full: 900, balanced: 640, low: 360 }),
  bubble: f({ radius: .56, z: .72, height: .9, panels: 10, spin: .25 }),
  colors: COLORS,
});
const C = COLORS;

// ---------------------------------------------------------------- mesh helpers (9 floats a vertex: position, normal, rgb)
function tri(o, a, b, c, col) { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz); if (!(l > 1e-12)) return; nx /= l; ny /= l; nz /= l;
  for (const p of [a, b, c]) o.push(p[0], p[1], p[2], nx, ny, nz, col[0], col[1], col[2]); }
const quad = (o, a, b, c, d, col) => { tri(o, a, b, c, col); tri(o, a, c, d, col); };
const twoSided = (o, a, b, c, d, col) => { quad(o, a, b, c, d, col); quad(o, a, d, c, b, col); };

// ---------------------------------------------------------------- effect forms (local: +x forward, +z up; unit tiles)
// One facet of the bubble's wall, drawn as its frame: the outline of an upright panel on the unit circle, from angle 0 to 2π/n, from
// z -.5 to .5, leaning in at its top, in thin two-sided strips (a lattice of light, not a wall: she stays visible inside it).
function panelForm(col, n) { const o = [], a = 2 * Math.PI / n * .92, w = .028, P = (q, z, r) => [Math.cos(q) * r, Math.sin(q) * r, z];
  const A = P(0, -.5, 1), B = P(a, -.5, 1), C2 = P(a, .5, .78), D = P(0, .5, .78), strip = (p0, p1, up) => { const u = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]], d = up ? [0, 0, w] : [-p0[0] * w, -p0[1] * w, 0];
    twoSided(o, p0, p1, [p1[0] + d[0], p1[1] + d[1], p1[2] + d[2]], [p0[0] + d[0], p0[1] + d[1], p0[2] + d[2]], col); void u; };
  strip(A, B, true); strip(D, C2, true); strip(A, D, false); return o; } // 12: its bottom, top and one side (the next facet draws the other)
// The cap's facet: from the wall's top toward the crown.
function capForm(col, n) { const o = [], a = 2 * Math.PI / n * .92, w = .028, P = (q, z, r) => [Math.cos(q) * r, Math.sin(q) * r, z];
  const p0 = P(0, .5, .78), top = [0, 0, .74]; twoSided(o, p0, top, [top[0], top[1], top[2] + w], [p0[0], p0[1], p0[2] + w], col); void a; return o; } // 4: a rib from the wall's top to the crown
function ringForm(col, inner = .84) { const o = [], N = 20; for (let i = 0; i < N; i++) { const a0 = i * Math.PI * 2 / N, a1 = (i + 1) * Math.PI * 2 / N, P = (a, r) => [Math.cos(a) * r, Math.sin(a) * r, 0];
  tri(o, P(a0, inner), P(a0, 1), P(a1, 1), col); tri(o, P(a0, inner), P(a1, 1), P(a1, inner), col); } return o; } // 40
function arcForm(col, half = .85, inner = .86) { const o = [], N = 8; for (let i = 0; i < N; i++) { const a0 = -half + 2 * half * i / N, a1 = -half + 2 * half * (i + 1) / N, P = (a, r, z) => [Math.cos(a) * r, Math.sin(a) * r, z];
  twoSided(o, P(a0, 1, 0), P(a1, 1, 0), P(a1, 1, .12), P(a0, 1, .12), col); } void inner; return o; } // 32: a narrow upright band of light in front
function shardForm(col) { const o = []; tri(o, [0, -.05, 0], [0, .05, 0], [.14, 0, .03], col); tri(o, [0, .05, 0], [0, -.05, 0], [.14, 0, .03], col); return o; } // 2
function gemForm(col, w = .035, h = .05) { const o = [], P = [[w, 0, 0], [0, w, 0], [-w, 0, 0], [0, -w, 0]], top = [0, 0, h], bot = [0, 0, -h]; for (let i = 0; i < 4; i++) { tri(o, P[i], P[(i + 1) % 4], top, col); tri(o, P[(i + 1) % 4], P[i], bot, col); } return o; } // 8
function starForm(col) { const o = []; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, c = Math.cos(a), s = Math.sin(a); twoSided(o, [c * .2, s * .2, -.02], [c * 1, s * 1, 0], [c * 1, s * 1, .02], [c * .2, s * .2, .04], col); } return o; } // 32
const N = RAMPART_CV.bubble.panels;
let MODELS = null, GLOWS = null;
function bake() {
  const L = R.look; Object.assign(COLORS, { psi: hexRgb(L.psi), deep: hexRgb(L.psiDeep), glow: hexRgb(L.psiGlow), ballast: hexRgb(L.ballast), ballastDeep: hexRgb(L.ballastDeep) });
  const FORMS = {
  panel: [panelForm(C.psi, N), 1], panelLit: [panelForm(C.glow, N), 1], cap: [capForm(C.psi, N), 1],
  ring: [ringForm(C.ballast), 1], ringPale: [ringForm(C.glow, .88), 1], ringDim: [ringForm(C.deep, .9), 0],
  arc: [arcForm(C.glow), 1], shard: [shardForm(C.psi), 1], mark: [gemForm(C.ballast), 1], markDim: [gemForm(C.ballastDeep), 0], star: [starForm(C.glow), 1],
};
  MODELS = f(Object.fromEntries(Object.entries(FORMS).map(([k, v]) => [k, Float32Array.from(v[0])]))); GLOWS = f(Object.fromEntries(Object.entries(FORMS).map(([k, v]) => [k, v[1]])));
}
// The baked effect meshes (made once, on first use).
export const rampartEffectModels = () => { if (!MODELS) bake(); return MODELS; };
export const rampartEffectTriangles = (kind) => (rampartEffectModels()[kind]?.length || 0) / 27;
export const RAMPART_EFFECT_TRIANGLES = RAMPART_CV.budget.full;
export const rampartEffectBudget = (tier) => RAMPART_CV.budget[tier] ?? RAMPART_CV.budget.low;
export const RAMPART_EFFECT_SLOTS = f(Array.from({ length: RAMPART_CV.slots }, () => ({ kind: 'mark', x: 0, y: 0, z: 0, yaw: 0, pitch: 0, scale: 1, sx: 1, sz: 1, alpha: 1 })));

// ---------------------------------------------------------------- the plan (each frame: what to draw, in priority order)
const PLAN = { n: 0, tri: 0, max: 0, budget: 0 };
function put(kind, x, y, z, yaw, scale, sx, sz, alpha) {
  if (PLAN.n >= PLAN.max) return false; const t = rampartEffectTriangles(kind); if (PLAN.tri + t > PLAN.budget) return false;
  const S = RAMPART_EFFECT_SLOTS[PLAN.n++]; S.kind = kind; S.x = x; S.y = y; S.z = z; S.yaw = yaw; S.pitch = 0; S.scale = scale; S.sx = sx; S.sz = sz; S.alpha = alpha; PLAN.tri += t; return true;
}
// Fills RAMPART_EFFECT_SLOTS (rules' coordinates: x, y the tile plane, z up from the floor); returns how many.
export function rampartEffectPlan(game, reduce = false, tier = 'balanced', nowMs = NaN) {
  PLAN.n = 0; PLAN.tri = 0; PLAN.max = reduce ? RAMPART_CV.reduced : RAMPART_CV.slots; PLAN.budget = rampartEffectBudget(tier);
  const K = game?.rampart, p = game?.player; if (!K || !p) return 0;
  const now = Number.isFinite(nowMs) ? nowMs : Number(game.lastUpdateNow) || 0, t = now / 1000, cx = p.x + .5, cy = p.y + .45, B = RAMPART_CV.bubble, S = K.shield;
  // the Riposte window's arc in front of her
  if (riposteOpen(game)) { const a = Math.atan2(game.save?.lastAim?.y || 0, game.save?.lastAim?.x || 1); put('arc', cx, cy, .45, a, .78, .78, .9, .75); }
  // flashes: the Riposte's star, the arts' rings, the break's shards
  for (const q of K.flashes) { if (!(q.life > 0)) continue; const u = 1 - q.life / q.max, k = reduce ? 1 : u;
    if (q.kind === 'riposte') put('star', q.x, q.y, .8, reduce ? 0 : u * 1.5, q.r * (.6 + .6 * k), q.r * (.6 + .6 * k), 1, 1 - u);
    else if (q.kind === 'break') { for (let i = 0; i < (reduce ? 4 : 8); i++) { const a = i * 2.39, d = B.radius * (1 + 1.4 * k); put('shard', q.x + Math.cos(a) * d, q.y + Math.sin(a) * d, B.z + (1 - u) * .5 - u * .4, a, 1.4, 1.4, 1.4, 1 - u); } }
    else if (q.kind === 'restore' || q.kind === 'guard') put('ringPale', q.x, q.y, .05, 0, q.r * (1.2 - .4 * k), q.r * (1.2 - .4 * k), 1, .8 * (1 - u));
    else put(q.kind === 'keynote' ? 'ringPale' : 'ring', q.x, q.y, .04, 0, q.r * (.35 + .65 * k), q.r * (.35 + .65 * k), 1, .9 * (1 - u));
  }
  // the bubble: panels round her (brighter the fuller and where struck), its cap; broken, a dim ring at her feet
  if (S && S.max > 0) {
    if (S.broken > 0) put('ringDim', cx, cy, .03, 0, B.radius * 1.05, B.radius * 1.05, 1, .6);
    else if (S.hp > .01) { const frac = Math.max(0, Math.min(1, S.hp / S.max)), struck = Math.max(0, Math.min(1, S.flash / .25)), spin = reduce ? 0 : t * B.spin;
      for (let i = 0; i < N; i++) { const a = spin + i * 2 * Math.PI / N, sh = reduce ? .7 : .55 + .45 * Math.sin(t * 2.2 + i * 1.3), al = (.12 + .3 * frac) * sh * (1 + 1.5 * struck);
        put(i % 3 === 0 || struck > .3 ? 'panelLit' : 'panel', cx, cy, B.z, a, B.radius, B.radius, B.height, Math.min(.85, al * (.85 + 1.2 * struck))); } // faint at rest, flaring when struck
      if (tier !== 'low') for (let i = 0; i < N; i++) { const a = spin + i * 2 * Math.PI / N; put('cap', cx, cy, B.z, a, B.radius, B.radius, B.height, (.08 + .18 * frac) * (1 + struck)); } }
  }
  // Ballast: marks round her feet, one lit for each tenth
  if (K.ballast > .5) { const n = 10, lit = Math.round(K.ballast / (K.ballast > R.ballast.max ? R.tenet.max : R.ballast.max) * n);
    for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + i * 2 * Math.PI / n; put(i < lit ? 'mark' : 'markDim', cx + Math.cos(a) * .82, cy + Math.sin(a) * .82, .06, 0, 1.4, 1.4, 1.4, i < lit ? .95 : .4); } }
  return PLAN.n;
}
const clamp = (x) => Math.max(0, Math.min(1, x));
export function writeRampartEffectSlot(out, offset, end, S) {
  const m = rampartEffectModels()[S.kind], GLOW = GLOWS; if (!m || !Number.isSafeInteger(offset) || offset < 0 || offset + m.length / 9 * 10 > Math.min(end, out.length)) return offset;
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
// The fallen watch-wall in Close View (+x along the wall, +z up; tile units): the standing stub of wall, three tumbled blocks, the
// broken watch-post, and the staff across the rubble (a prop: rampart-staff-find.ts). Wood and stone.
const hex = (h) => parseInt(h.slice(1), 16), rgbOf = (h) => [(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255];
const mesh = (list) => ({ mesh: Float32Array.from(list), px: 0, py: 0, pz: 0, swing: 0 });
export const RAMPART_WALL_MODEL = (() => { const a = [], b = [], c = [], col = (h) => rgbOf(hex(h));
  const box = (o, x0, x1, y0, y1, z0, z1, k) => { quad(o, [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], k); quad(o, [x1, y1, z0], [x0, y1, z0], [x0, y1, z1], [x1, y1, z1], k);
    quad(o, [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], k); quad(o, [x0, y1, z0], [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], k); quad(o, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], k); };
  box(a, -.5, -.1, -.12, .12, 0, .48, col('#6f6a62')); box(a, -.5, -.3, -.12, .12, .48, .62, col('#5b5650')); // the standing stub, its broken top
  box(b, -.04, .24, -.3, -.08, 0, .16, col('#57524b')); box(b, .22, .44, .06, .26, 0, .14, col('#4c4842')); box(b, .02, .2, .14, .3, 0, .1, col('#5b5650')); // the tumbled blocks
  box(c, -.08, -.02, -.04, .02, .48, .98, col('#3a2b1d')); box(c, -.12, .0, -.05, .03, .96, 1.0, col('#2a1f15')); // the broken watch-post
  box(c, -.45, .45, .3, .34, .12, .16, col('#5a3d26')); box(c, -.49, -.45, .29, .35, .11, .17, col('#7c838b')); box(c, .45, .49, .29, .35, .11, .17, col('#7c838b')); box(c, -.06, .06, .29, .35, .11, .17, col('#b9a27a')); // the staff across the rubble
  return f([mesh(a), mesh(b), mesh(c)]); })();

// The live staff move as the hero's two-handed pose (close-view-hero.ts staffPose): writes `staffMode` (the chain's spin, twist or
// slam from the live swing; else an art's groundswell or stonewake from the stamped record), `staffAlong` (0..1 through it) and
// `staffCommit` (0 at the carry, 1 through the move) on `out`. Returns whether a move is live.
const STAFF_STEPS = Object.freeze(['spin', 'twist', 'slam']), SI = {};
export function staffHeroSwing(game, now, out, record = null, amount = 0) {
  const q = game?.pendingMeleeContact?.weapon === 'rampart-staff' ? swingIndicator(game, now, SI) : null;
  if (q) { out.staffMode = STAFF_STEPS[(q.step || 1) - 1] || 'spin'; out.staffCommit = Math.max(0, Math.min(1, q.weight));
    const a = q.phase === 'active' && Number.isFinite(q.trail) ? q.trail : q.angle; out.staffAlong = q.phase === 'windup' || q.phase === 'hold' ? 0 : Math.max(0, Math.min(1, (a - q.from) / ((q.to - q.from) || 1))); return true; }
  const art = record?.weaponKind === 'rampart-staff' ? record.rampartArt : '';
  if (art === 'groundswell' || art === 'stonewake') { const u = Math.max(0, Math.min(1, Number(amount) || 0)); out.staffMode = art; out.staffAlong = u; out.staffCommit = Math.min(1, u / .12, (1 - u) / .2); return true; }
  out.staffMode = ''; out.staffAlong = 0; out.staffCommit = 0; return false;
}
