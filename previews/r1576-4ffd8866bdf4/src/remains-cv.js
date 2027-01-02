// The remains in Close View (remains.ts holds the rules; remains-view.ts the Standard View). The heaps, marks and burst scorches are
// the ground pass's (remains-view.ts drawRemainsGround; Close View captures it into its floor as decals); what stands or flies is here
// as small models: bone LANCES, KICKED heaps tumbling through the air (a Grave Bomb with its gold cords), the bones a burst, a rising
// or a crack throws up, and the gold ring of a merge. Bake-once meshes, a fixed pool of effect slots filled each frame in priority
// order under a per-tier triangle budget (as rampart-staff-cv.ts does), and the writer into Close View's model stream. The Charnel
// Censer's own effects (charnel-censer-cv.ts) add theirs to the same pool after these (remainsCvPut). Nothing here allocates per frame.
// Reduced motion holds every spin still and uses fewer slots.
import { REMAINS as R, REMAINS_KINDS as KIND } from './remains.js?v=r1576-4ffd8866bdf4';

const f = Object.freeze;
const hexRgb = (h) => { const n = parseInt(String(h).slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
export const REMAINS_CV = f({
  closeViewDy: .37, // actors stand at y + .82 in Close View, the rules' centre is y + .45 (as rampart-staff-cv.ts)
  slots: 80, reduced: 44,
  budget: f({ full: 1500, balanced: 1000, low: 420 }), // the low tier keeps the chain and thurible (planned first) and what fits after
  // The Flesh Giant's own allowance (corpse-golem-view.ts golemPlan through remainsCvPutGolem): slots and triangles of their own, so
  // the remains never crowd him out and he never crowds them (his body is one summon model's 256 at most; Wraith form and his wisps fit after).
  golem: f({ full: 600, balanced: 540, low: 500, slots: 48 }),
});

// ---------------------------------------------------------------- mesh helpers (9 floats a vertex: position, normal, rgb)
function tri(o, a, b, c, col) { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz); if (!(l > 1e-12)) return; nx /= l; ny /= l; nz /= l;
  for (const p of [a, b, c]) o.push(p[0], p[1], p[2], nx, ny, nz, col[0], col[1], col[2]); }
const quad = (o, a, b, c, d, col) => { tri(o, a, b, c, col); tri(o, a, c, d, col); };
const twoSided = (o, a, b, c, d, col) => { quad(o, a, b, c, d, col); quad(o, a, d, c, b, col); };
// A prism along +x from x0 to x1, `r` across, `n` sides (bone shafts, lance shafts).
function rod(o, x0, x1, r, n, col, y = 0, z = 0) { for (let i = 0; i < n; i++) { const a0 = i * 2 * Math.PI / n, a1 = (i + 1) * 2 * Math.PI / n, P = (x, a) => [x, y + Math.cos(a) * r, z + Math.sin(a) * r];
  quad(o, P(x0, a0), P(x1, a0), P(x1, a1), P(x0, a1), col); } }
function gem(o, cx, cy, cz, w, h, col) { const P = [[cx + w, cy, cz], [cx, cy + w, cz], [cx - w, cy, cz], [cx, cy - w, cz]], top = [cx, cy, cz + h], bot = [cx, cy, cz - h]; for (let i = 0; i < 4; i++) { tri(o, P[i], P[(i + 1) % 4], top, col); tri(o, P[(i + 1) % 4], P[i], bot, col); } } // 8
function ringForm(col, inner = .86, z = 0) { const o = [], N = 18; for (let i = 0; i < N; i++) { const a0 = i * Math.PI * 2 / N, a1 = (i + 1) * Math.PI * 2 / N, P = (a, r) => [Math.cos(a) * r, Math.sin(a) * r, z];
  tri(o, P(a0, inner), P(a0, 1), P(a1, 1), col); tri(o, P(a0, inner), P(a1, 1), P(a1, inner), col); } return o; } // 36
// One bone lance (+x forward): a shaft, a split knuckle at the back, a long tapered point.
function lanceForm(bone, shade) { const o = []; rod(o, -.22, .14, .035, 4, bone); gem(o, -.24, 0, 0, .06, .05, shade);
  const t = [.34, 0, 0], q = [[.14, .045, 0], [.14, 0, .045], [.14, -.045, 0], [.14, 0, -.045]]; for (let i = 0; i < 4; i++) tri(o, q[i], q[(i + 1) % 4], t, bone); return o; } // 8 + 8 + 4 = 20
// A knot of bones (a kicked heap): three crossed shafts with knobbed ends and a skull-like lump.
function knotForm(bone, shade) { const o = []; for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3, c = Math.cos(a), s = Math.sin(a), b = []; rod(b, -.2, .2, .03, 4, i % 2 ? shade : bone);
    for (let k = 0; k < b.length; k += 9) { const x = b[k], y = b[k + 1], nx = b[k + 3], ny = b[k + 4]; b[k] = x * c - y * s; b[k + 1] = x * s + y * c; b[k + 3] = nx * c - ny * s; b[k + 4] = nx * s + ny * c; } o.push(...b);
    gem(o, Math.cos(a) * .21, Math.sin(a) * .21, 0, .05, .04, bone); gem(o, -Math.cos(a) * .21, -Math.sin(a) * .21, 0, .05, .04, bone); }
  gem(o, .02, 0, .07, .1, .09, bone); return o; } // 3 × (8 + 16) + 8 = 80
// A heap in Close View (over its floor decal): three bones crossed in a low pile and a skull, cranium and jaw (40).
function heapForm(bone, shade, skull = true) { const o = []; const B = [[-.16, .12, 0, .7], [-.14, .14, .03, -.5], [-.12, .1, .06, 2.3]];
  for (const [x0, x1, z, a] of B) { const b = []; rod(b, x0, x1, .022, 4, shade, 0, z + .025); const c = Math.cos(a), s = Math.sin(a); for (let k = 0; k < b.length; k += 9) { const x = b[k], y = b[k + 1], nx = b[k + 3], ny = b[k + 4]; b[k] = x * c - y * s; b[k + 1] = x * s + y * c; b[k + 3] = nx * c - ny * s; b[k + 4] = nx * s + ny * c; } o.push(...b); }
  if (skull) { gem(o, .03, -.02, .1, .075, .07, bone); gem(o, .07, -.02, .045, .045, .03, shade); } return o; }
// A husk: a spine and a cage of three ribs (20).
function huskForm(bone, shade) { const o = []; rod(o, -.15, .15, .018, 4, shade, 0, .03); for (let i = 0; i < 3; i++) { const x = -.08 + i * .08; for (const sd of [-1, 1]) { tri(o, [x, 0, .03], [x + .02, sd * .1, .07], [x - .02, sd * .12, .02], bone); tri(o, [x, 0, .03], [x - .02, sd * .12, .02], [x + .02, sd * .1, .07], bone); } } return o; }
// A skeletal hand clawing up (+z), palm and four bent fingers (32).
function handForm(bone, shade) { const o = []; gem(o, 0, 0, .05, .045, .05, shade);
  for (let i = 0; i < 4; i++) { const y = -.045 + i * .03, P = [[0, y, .09], [.02, y, .16], [.05, y * 1.1, .2]]; for (let k = 0; k < 2; k++) { const a = P[k], b = P[k + 1]; tri(o, [a[0] - .008, a[1], a[2]], [b[0] - .006, b[1], b[2]], [b[0] + .006, b[1] + .008, b[2]], bone); tri(o, [b[0] + .006, b[1] + .008, b[2]], [a[0] + .008, a[1] + .008, a[2]], [a[0] - .008, a[1], a[2]], bone); tri(o, [a[0] - .008, a[1], a[2]], [b[0] + .006, b[1] + .008, b[2]], [b[0] - .006, b[1], b[2]], shade); } } return o; }
// A lance's trail: a tapered ribbon behind it (+x forward), both faces, lit (4).
function trailForm(col) { const o = []; twoSided(o, [0, -.03, 0], [0, .03, 0], [-1, .005, 0], [-1, -.005, 0], col); return o; }
function shardForm(col) { const o = []; tri(o, [0, -.03, 0], [0, .03, 0], [.12, 0, .02], col); tri(o, [0, .03, 0], [0, -.03, 0], [.12, 0, .02], col); return o; } // 2
let MODELS = null, GLOWS = null;
function bake() {
  const L = R.look, bone = hexRgb(L.bone), shade = hexRgb(L.boneShade), gold = hexRgb(L.gold), lit = hexRgb(L.goldLit), husk = hexRgb(L.husk);
  const FORMS = { lance: [lanceForm(bone, shade), 1], knot: [knotForm(bone, shade), 0], husk: [knotForm(husk, shade), 0], bombKnot: [knotForm(bone, gold), 1], cord: [ringForm(lit, .8), 1],
    heap: [heapForm(bone, shade), 0], husk3: [huskForm(husk, shade), 0], hand: [handForm(bone, shade), 0], trail: [trailForm(lit), 1], ash: [(() => { const o = []; gem(o, 0, 0, 0, .1, .07, hexRgb(L.ash)); return o; })(), 0],
    shard: [shardForm(bone), 1], ring: [ringForm(lit, .86), 1], ringBone: [ringForm(shade, .84), 0], ember: [(() => { const o = []; gem(o, 0, 0, 0, .05, .06, lit); return o; })(), 1] };
  MODELS = f(Object.fromEntries(Object.entries(FORMS).map(([k, v]) => [k, Float32Array.from(v[0])]))); GLOWS = f(Object.fromEntries(Object.entries(FORMS).map(([k, v]) => [k, v[1]])));
}
export const remainsEffectModels = () => { if (!MODELS) bake(); return MODELS; };
export const remainsEffectTriangles = (kind) => (remainsEffectModels()[kind]?.length || 0) / 27;
export const REMAINS_EFFECT_TRIANGLES = REMAINS_CV.budget.full;
export const remainsEffectBudget = (tier) => REMAINS_CV.budget[tier] ?? REMAINS_CV.budget.low;
export const golemEffectBudget = (tier) => REMAINS_CV.golem[tier] ?? REMAINS_CV.golem.low;
export const GOLEM_EFFECT_TRIANGLES = REMAINS_CV.golem.full;
export const REMAINS_EFFECT_SLOTS = f(Array.from({ length: REMAINS_CV.slots + REMAINS_CV.golem.slots }, () => ({ kind: 'shard', x: .5, y: .5, z: .5, yaw: .5, pitch: .5, scale: .5, sx: .5, sz: .5, alpha: .5 }))); // made with fractions so the fields hold doubles in place (no box a write)
// Extra forms other modules bake into this pool (charnel-censer-cv.ts: its smoke and haze), registered once at their load.
const EXTRA = {}; let EXTRA_NEW = false; // a form registered since the last bake (so a frame's begin never walks EXTRA)
export function registerRemainsForm(kind, list, glow = 0) { EXTRA[kind] = [list, glow]; EXTRA_NEW = true; if (MODELS) { MODELS = f({ ...MODELS, [kind]: Float32Array.from(list) }); GLOWS = f({ ...GLOWS, [kind]: glow }); } }
const bakeExtra = () => { if (!MODELS) bake(); if (!EXTRA_NEW) return; EXTRA_NEW = false; let more = false; for (const k in EXTRA) if (!MODELS[k]) more = true; if (more) { const m = { ...MODELS }, g = { ...GLOWS }; for (const k in EXTRA) { m[k] = Float32Array.from(EXTRA[k][0]); g[k] = EXTRA[k][1]; } MODELS = f(m); GLOWS = f(g); } };

// ---------------------------------------------------------------- the plan (each frame: what to draw, in priority order)
const PLAN = { n: 0, tri: 0, max: 0, budget: 0, rn: 0, gn: 0, gtri: 0, gbudget: 0 };
function putSlot(kind, x, y, z, yaw, scale, sx, sz, alpha, pitch) { const S = REMAINS_EFFECT_SLOTS[PLAN.n++]; S.kind = kind; S.x = x; S.y = y; S.z = z; S.yaw = yaw; S.pitch = pitch; S.scale = scale; S.sx = sx; S.sz = sz; S.alpha = alpha; }
export function remainsCvPut(kind, x, y, z, yaw, scale, sx, sz, alpha, pitch = 0) {
  if (PLAN.rn >= PLAN.max) return false; const t = remainsEffectTriangles(kind); if (!(t > 0) || PLAN.tri + t > PLAN.budget) return false;
  putSlot(kind, x, y, z, yaw, scale, sx, sz, alpha, pitch); PLAN.rn++; PLAN.tri += t; return true;
}
// The Flesh Giant's parts (corpse-golem-view.ts), on his own slots and triangles (REMAINS_CV.golem).
export function remainsCvPutGolem(kind, x, y, z, yaw, scale, sx, sz, alpha, pitch = 0) {
  if (PLAN.gn >= REMAINS_CV.golem.slots) return false; const t = remainsEffectTriangles(kind); if (!(t > 0) || PLAN.gtri + t > PLAN.gbudget) return false;
  putSlot(kind, x, y, z, yaw, scale, sx, sz, alpha, pitch); PLAN.gn++; PLAN.gtri += t; return true;
}
export const golemCvTriangles = () => PLAN.gtri;
// The same as a slot to fill (no number passes through a call, so none is boxed): the slot, its kind set, or null (no room).
export function remainsCvGolemSlot(kind) {
  if (PLAN.gn >= REMAINS_CV.golem.slots) return null; const t = remainsEffectTriangles(kind); if (!(t > 0) || PLAN.gtri + t > PLAN.gbudget) return null;
  const S = REMAINS_EFFECT_SLOTS[PLAN.n++]; S.kind = kind; PLAN.gn++; PLAN.gtri += t; return S;
}
export const remainsCvCount = () => PLAN.n;
// Starts the frame's plan (what is put first is never dropped for what comes after).
export function remainsCvBegin(reduce = false, tier = 'balanced') { bakeExtra(); PLAN.n = 0; PLAN.tri = 0; PLAN.rn = 0; PLAN.gn = 0; PLAN.gtri = 0; PLAN.max = reduce ? REMAINS_CV.reduced : REMAINS_CV.slots; PLAN.budget = remainsEffectBudget(tier); PLAN.gbudget = golemEffectBudget(tier); }
// Fills the frame's plan with the remains (rules' coordinates: x, y the tile plane, z up from the floor), after a fresh start unless
// `begin` is false (charnel-censer-cv.ts plans the chain first); returns how many slots the plan holds.
export function remainsEffectPlan(game, reduce = false, tier = 'balanced', nowMs = NaN, begin = true) {
  if (begin) remainsCvBegin(reduce, tier);
  const K = game?.remains; if (!K) return PLAN.n; const now = Number.isFinite(nowMs) ? nowMs : Number(game.lastUpdateNow) || 0, t = now / 1000;
  for (const q of K.kicked) { if (!q.on) continue; const bomb = q.kind === KIND.bomb, sz = bomb ? 1.1 + .12 * q.weight : 1, spin = reduce ? 0 : q.spin;
    remainsCvPut(bomb ? 'bombKnot' : q.kind === KIND.husk ? 'husk' : 'knot', q.x, q.y, .3, spin, sz, sz, sz, 1, reduce ? 0 : q.spin * .7);
    if (bomb) remainsCvPut('cord', q.x, q.y, .3, 0, .36 * sz, .36 * sz, 1, .85); }
  for (const L of K.lances) { if (!L.on) continue; const a = Math.atan2(L.dy, L.dx), tilt = L.z > .05 ? -.25 : 0; remainsCvPut('lance', L.x, L.y, .35 + L.z, a, 1.4, 1.4, 1.4, 1, tilt); remainsCvPut('trail', L.x, L.y, .35 + L.z, a, 1.2, .5 + .4 * Math.min(1, L.age * 3), 1, .7, tilt); }
  for (const q of K.flashes) { if (!(q.life > 0)) continue; const u = 1 - q.life / q.max, k = reduce ? .7 : u;
    if (q.kind === 'merge') { remainsCvPut('ring', q.x, q.y, .25 + .3 * k, 0, q.r * (.4 + .6 * k), q.r * (.4 + .6 * k), 1, 1 - u); continue; }
    if (q.kind !== 'burst' && q.kind !== 'bomb' && q.kind !== 'rise' && q.kind !== 'crack' && q.kind !== 'kick') continue;
    const m = q.kind === 'bomb' ? 12 : q.kind === 'kick' ? 3 : q.kind === 'crack' ? 5 : 8, up = q.kind === 'rise' ? 1.1 : .8;
    for (let i = 0; i < (reduce ? Math.ceil(m / 2) : m); i++) { const a = i * 2.399 + q.x, d = q.r * .7 * k, h = up * Math.sin(Math.min(1, u * 1.4) * Math.PI) * (.6 + .4 * ((i * 7) % 5) / 5);
      remainsCvPut('shard', q.x + Math.cos(a) * d, q.y + Math.sin(a) * d, .1 + h, a + (reduce ? 0 : t * 3), 1.4, 1.4, 1.4, 1 - u); }
    if (q.kind === 'bomb' || q.kind === 'burst') { remainsCvPut(q.kind === 'bomb' ? 'ring' : 'ringBone', q.x, q.y, .06, 0, q.r * (.3 + .7 * k), q.r * (.3 + .7 * k), 1, .9 * (1 - u));
      for (let i = 0; i < (reduce ? 2 : q.kind === 'bomb' ? 6 : 4); i++) { const a = i * 2.1 + q.y, d = q.r * (.2 + .5 * k), s = (1.2 + .8 * k) * (q.kind === 'bomb' ? 1.6 : 1); remainsCvPut('ash', q.x + Math.cos(a) * d, q.y + Math.sin(a) * d, .1 + .5 * k, a, s, s, s * .8, .75 * (1 - u)); } } // the ash blast
  }
  // Grave Marks: in the last of their wait, two bony hands claw up out of the sigil (the sigil is the ground pass's)
  for (const m of K.marks) { if (!m.on) continue; const u = 1 - m.left / m.max; if (u < .45) continue; const k = (u - .45) / .55, z = -.18 + .24 * k, sway = reduce ? 0 : Math.sin(t * 9 + m.seed) * .15;
    remainsCvPut('hand', m.x - .1, m.y, z, m.seed + sway, 1.3, 1.3, 1.3, 1, -.2 + sway); remainsCvPut('hand', m.x + .12, m.y + .05, z - .03, m.seed + 2.6 - sway, 1.2, 1.2, 1.2, 1, .2 - sway); }
  // the heaps standing on their decals: bones and a skull (a husk a ribcage); a Grave Bomb a mass of bone that swells with its weight and pulses
  for (const h of K.heaps) { if (!h.on) continue; const fade = Math.max(0, Math.min(1, (R.heap.life - h.age) / R.heap.fade)), grow = Math.min(1, .35 + h.age / .2 * .65); // it settles in (no pop)
    if (h.kind === KIND.bomb) { const w = Math.max(1, h.weight), sz = .8 + .22 * w, pulse = reduce ? 1 : 1 + .06 * w * (.5 + .5 * Math.sin(t * (4 + w) + h.seed));
      remainsCvPut('bombKnot', h.x, h.y + .2, .12 * sz, h.seed, sz * pulse * grow, sz * pulse * grow, sz * .8 * pulse * grow, fade); remainsCvPut('cord', h.x, h.y + .2, .1, t * (reduce ? 0 : .6), .3 * sz * pulse, .3 * sz * pulse, 1, fade); }
    else remainsCvPut(h.kind === KIND.husk ? 'husk3' : 'heap', h.x, h.y + .2, 0, h.seed, 1.6 * grow, 1.6 * grow, 1.6 * grow, fade); }
  return PLAN.n;
}
const clamp = (x) => Math.max(0, Math.min(1, x));
export function writeRemainsEffectSlot(out, offset, end, S) {
  const m = remainsEffectModels()[S.kind], GLOW = GLOWS; if (!m || !Number.isSafeInteger(offset) || offset < 0 || offset + m.length / 9 * 10 > Math.min(end, out.length)) return offset;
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
