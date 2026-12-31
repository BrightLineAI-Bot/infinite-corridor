// The Charnel Censer in Close View (charnel-censer.ts holds the rules; charnel-censer-view.ts the Standard View; the motion and the
// chain are charnel-censer-rig.ts). The hand holds only the grip (CENSER_HERO_GEAR, close-view-models.ts HERO_GEAR['charnel-censer']);
// the chain and the thurible are small models on the rope's nodes, planned first in the remains' slot pool (remains-cv.ts) so a tier's
// budget never drops them: they swing, whip, orbit and hang with the rope, from her real grip. Then the smoke (each puff a lit core in
// a dimmer shell, swelling, curling and fading along the arc it was shed on), the Incense haze on smoked foes (as many wisps, as thick,
// as the stacks it holds), and Requiem's embers circling her. The Sexton's Lychgate is a world model (LYCHGATE_MODEL). Nothing here
// allocates per frame. Reduced motion holds every turn still and sheds fewer wisps.
//
// THE THURIBLE (original; triangles in CENSER_MODEL_TRIANGLES, reported by the tests): a pierced brass bowl of eight facets in two
// bands, the lower band's facets cut through so the embers inside glow out of them; a bone-white inlay rib down each of four facets; a
// domed lid of eight facets in two rings, its upper ring perforated (the holes lit from within) under a brass finial; a three-strap
// cradle from the bowl's rim to the ring the chain meets; a small foot. Two models share one place: the body (unlit) and its glow (the
// holes and the coals, lit), so the holes burn while the brass takes the light.
import { CHARNEL_CENSER as C } from './charnel-censer.js?v=r1553-cb112292b3d7';
import { registerRemainsForm, remainsCvPut, remainsCvBegin } from './remains-cv.js?v=r1553-cb112292b3d7';
import { censerEnd, CENSER_RIG } from './charnel-censer-rig.js?v=r1553-cb112292b3d7';

const f = Object.freeze;
const hex = (h) => parseInt(h.slice(1), 16), rgb = (h) => { const n = hex(h); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
function tri(o, a, b, c, col) { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz); if (!(l > 1e-12)) return; nx /= l; ny /= l; nz /= l;
  for (const p of [a, b, c]) o.push(p[0], p[1], p[2], nx, ny, nz, col[0], col[1], col[2]); }
const quad = (o, a, b, c, d, col) => { tri(o, a, b, c, col); tri(o, a, c, d, col); };
const twoSided = (o, a, b, c, d, col) => { quad(o, a, b, c, d, col); quad(o, a, d, c, b, col); };
const mesh = (list) => ({ mesh: Float32Array.from(list), px: 0, py: 0, pz: 0, swing: 0 });
const box = (o, x0, x1, y0, y1, z0, z1, k) => { quad(o, [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], k); quad(o, [x1, y1, z0], [x0, y1, z0], [x0, y1, z1], [x1, y1, z1], k);
  quad(o, [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], k); quad(o, [x0, y1, z0], [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], k); quad(o, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], k); }; // 10 (no bottom)
// An upright band of `n` facets round (cx, cy) from z0 to z1, radius r0 at the bottom and r1 at the top; `pick(i)` chooses a facet's
// colour, or null to leave it out (a hole).
function band(o, cx, cy, z0, z1, r0, r1, n, pick, phase = 0) { for (let i = 0; i < n; i++) { const col = pick(i); if (!col) continue; const a0 = phase + i * 2 * Math.PI / n, a1 = phase + (i + 1) * 2 * Math.PI / n, P = (a, r, z) => [cx + Math.cos(a) * r, cy + Math.sin(a) * r, z];
  quad(o, P(a0, r0, z0), P(a1, r0, z0), P(a1, r1, z1), P(a0, r1, z1), col); } }
const COL = (() => { const L = C.look; return { brass: rgb(L.brass), lit: rgb(L.brassLit), dark: rgb('#4a3318'), bone: rgb(L.bone), shade: rgb(L.boneShade), ember: rgb(L.ember), coal: rgb('#ff7a1a'), chain: rgb(L.chain), chainLit: rgb('#a8916a') }; })();

// ---------------------------------------------------------------- the held grip (recipe space: grip at (.17, -.25, .79), along +Z)
function gripParts() { const X = .17, Y = -.25, g = [], c = [];
  band(g, X, Y, .6, .86, .026, .022, 4, (i) => (i % 2 ? COL.bone : COL.shade), Math.PI / 4); // the bone grip (8)
  band(c, X, Y, .86, .9, .03, .02, 4, () => COL.brass, Math.PI / 4); band(c, X, Y, .56, .6, .02, .03, 4, () => COL.brass, Math.PI / 4); // brass collars (16)
  return f([mesh(g), mesh(c)]); } // 24
export const CENSER_HERO_GEAR = gripParts();

// ---------------------------------------------------------------- the thurible and the chain (effect forms; local +z up, the chain's ring at +z)
const T = f({ r: .13, zb: -.1, zm: -.02, zr: .04, zl: .12, zt: .17, ring: .25 });
function thuribleBody() { const o = [];
  band(o, 0, 0, T.zb, T.zm, T.r * .55, T.r, 8, (i) => (i % 2 ? COL.dark : null)); // the lower band: every other facet cut through (the glow form fills them)
  band(o, 0, 0, T.zm, T.zr, T.r, T.r * .96, 8, (i) => (i % 2 ? COL.brass : COL.lit)); // the upper band: brass (16)
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 8, c = Math.cos(a), s = Math.sin(a), n = [-s * .016, c * .016, 0], r0 = T.r * 1.01, r1 = T.r * .99;
    quad(o, [c * r0 - n[0], s * r0 - n[1], T.zm - .02], [c * r0 + n[0], s * r0 + n[1], T.zm - .02], [c * r1 + n[0], s * r1 + n[1], T.zr], [c * r1 - n[0], s * r1 - n[1], T.zr], COL.bone); } // bone inlay ribs (8)
  band(o, 0, 0, T.zr, T.zl, T.r * .96, T.r * .62, 8, (i) => (i % 2 ? COL.lit : COL.brass)); // the lid's lower ring (16)
  band(o, 0, 0, T.zl, T.zt, T.r * .62, T.r * .18, 8, (i) => (i % 2 ? COL.brass : null)); // its upper ring, perforated (8)
  { const P = [[.025, 0, T.zt], [0, .025, T.zt], [-.025, 0, T.zt], [0, -.025, T.zt]], top = [0, 0, T.zt + .05]; for (let i = 0; i < 4; i++) tri(o, P[i], P[(i + 1) % 4], top, COL.lit); } // the finial (4)
  for (let i = 0; i < 3; i++) { const a = i * 2 * Math.PI / 3, c = Math.cos(a), s = Math.sin(a), w = [-s * .01, c * .01, 0], b0 = [c * T.r * .98, s * T.r * .98, T.zr], b1 = [c * .012, s * .012, T.ring];
    twoSided(o, [b0[0] - w[0], b0[1] - w[1], b0[2]], [b0[0] + w[0], b0[1] + w[1], b0[2]], [b1[0] + w[0], b1[1] + w[1], b1[2]], [b1[0] - w[0], b1[1] - w[1], b1[2]], COL.chain); } // the cradle's straps (12)
  box(o, -.018, .018, -.018, .018, T.ring - .01, T.ring + .02, COL.chainLit); // the ring the chain meets (10)
  band(o, 0, 0, T.zb - .03, T.zb, T.r * .35, T.r * .55, 6, () => COL.dark); // the foot (12)
  return o; }
function thuribleGlow() { const o = [];
  band(o, 0, 0, T.zb + .004, T.zm - .004, T.r * .52, T.r * .96, 8, (i) => (i % 2 ? null : COL.ember)); // the embers through the cut facets (8)
  band(o, 0, 0, T.zl + .003, T.zt - .003, T.r * .58, T.r * .2, 8, (i) => (i % 2 ? null : COL.coal)); // the lid's perforations, lit from within (8)
  band(o, 0, 0, T.zr - .002, T.zr - .001, T.r * .9, T.r * .3, 8, () => COL.coal); // the coals' face (16)
  return o; }
// One link (+x along, length 1): an oblong ring, two-sided (8).
function linkForm(col) { const o = [], w = .16; twoSided(o, [0, -w, 0], [1, -w, 0], [1, -w * .5, 0], [0, -w * .5, 0], col); twoSided(o, [0, w * .5, 0], [1, w * .5, 0], [1, w, 0], [0, w, 0], col); return o; }
function blobForm(col, w = 1, h = .7) { const o = [], N = 6, P = (a, r, z) => [Math.cos(a) * r, Math.sin(a) * r, z];
  for (let i = 0; i < N; i++) { const a0 = i * Math.PI * 2 / N, a1 = (i + 1) * Math.PI * 2 / N; tri(o, P(a0, w, 0), P(a1, w, 0), [0, 0, h], col); tri(o, P(a1, w, 0), P(a0, w, 0), [0, 0, -h * .5], col); } return o; } // 12
const BODY = thuribleBody(), GLOW = thuribleGlow();
export const CENSER_MODEL_TRIANGLES = f({ body: BODY.length / 27, glow: GLOW.length / 27, link: linkForm(COL.chain).length / 27, grip: CENSER_HERO_GEAR.reduce((n, m) => n + m.mesh.length / 27, 0) });
registerRemainsForm('thurible', BODY, 0); registerRemainsForm('thuribleGlow', GLOW, 1); registerRemainsForm('link', linkForm(COL.chain), 0); registerRemainsForm('linkLit', linkForm(COL.chainLit), 0);
registerRemainsForm('puff', blobForm(rgb('#c4baa0')), 0); registerRemainsForm('puffCore', blobForm(rgb('#e9dfc6'), .7, .6), 1); registerRemainsForm('puffGold', blobForm(rgb('#d6b66e')), 1); // the views' smoke colours (CHARNEL_CENSER.look)
registerRemainsForm('haze', blobForm(rgb('#cdbe96'), 1, .5), 0); registerRemainsForm('ember', blobForm(rgb(C.look.ember), 1, 1), 1);

// ---------------------------------------------------------------- the Sexton's Lychgate (+x across the gate, +z up; tile units)
export const LYCHGATE_MODEL = (() => { const a = [], b = [], c = [], col = (h) => rgb(h);
  box(a, -.38, .38, -.16, .16, 0, .1, col('#6e6a62')); // the bier-stone
  box(a, -.46, -.36, -.2, -.1, 0, .9, col('#5d5144')); box(a, .36, .46, -.2, -.1, 0, .9, col('#5d5144')); box(a, -.46, -.36, .1, .2, 0, .9, col('#5d5144')); box(a, .36, .46, .1, .2, 0, .9, col('#5d5144')); // four timber posts
  box(b, -.5, .5, -.22, .22, .88, .94, col('#4a4036')); // the tie-beam frame
  const roof = col('#2f2a26'), roof2 = col('#3a332e'); quad(b, [-.6, -.34, .92], [.6, -.34, .92], [.6, 0, 1.3], [-.6, 0, 1.3], roof); quad(b, [.6, .34, .92], [-.6, .34, .92], [-.6, 0, 1.3], [.6, 0, 1.3], roof2); // the pitched roof
  tri(b, [-.6, -.34, .92], [-.6, 0, 1.3], [-.6, .34, .92], roof2); tri(b, [.6, .34, .92], [.6, 0, 1.3], [.6, -.34, .92], roof2); // its gables
  box(c, -.008, .008, -.008, .008, .58, .88, COL.chain); for (let i = 0; i < BODY.length; i += 9) c.push(BODY[i] * 1.1, BODY[i + 1] * 1.1, BODY[i + 2] * 1.1 + .5, BODY[i + 3], BODY[i + 4], BODY[i + 5], BODY[i + 6], BODY[i + 7], BODY[i + 8]); // the Censer on its chain
  return f([mesh(a), mesh(b), mesh(c)]); })();
// The gate once its Censer is taken: the same without the third part.
export const LYCHGATE_EMPTY_MODEL = f(LYCHGATE_MODEL.slice(0, 2));

// ---------------------------------------------------------------- the plan
const END = { x: .5, y: .5, z: .5, dx: .5, dy: .5, dz: .5 }, TS = 1.3; // TS: the thurible's size in Close View (it reads at a distance)
// The chain and the thurible on the rope's nodes; starts the frame's plan (remains-cv.ts) so nothing after can crowd them out.
export function censerChainPlan(game, reduce = false, tier = 'balanced', nowMs = NaN) {
  remainsCvBegin(reduce, tier); const R = game?.censerRig; if (!R?.init || !game.censerEquipped?.()) return 0; void nowMs;
  const P = R.p, N = CENSER_RIG.nodes, per = 2; let n = 0;
  for (let i = 0; i < N - 1; i++) { const a = i * 3, b = a + 3, dx = P[b] - P[a], dy = P[b + 1] - P[a + 1], dz = P[b + 2] - P[a + 2], h = Math.sqrt(dx * dx + dy * dy), len = Math.sqrt(dx * dx + dy * dy + dz * dz); if (!(len > 1e-4)) continue;
    const yaw = Math.atan2(dy, dx), pitch = Math.atan2(dz, h), L = len / per;
    for (let k = 0; k < per; k++) { const u = k / per; if (remainsCvPut((i + k) % 2 ? 'linkLit' : 'link', P[a] + dx * u, P[a + 1] + dy * u, P[a + 2] + dz * u, yaw, .08, L * 1.15, (i + k) % 2 ? .1 : .08, 1, pitch)) n++; } }
  const e = censerEnd(game, END); if (e) { const h = Math.sqrt(e.dx * e.dx + e.dy * e.dy), l = Math.sqrt(h * h + e.dz * e.dz) || 1, tilt = Math.atan2(h, -e.dz), yaw = Math.atan2(e.dy, e.dx);
    const x = e.x + e.dx / l * T.ring * TS, y = e.y + e.dy / l * T.ring * TS, z = e.z + e.dz / l * T.ring * TS; // its ring on the rope's end, the bowl hanging on along the last link
    if (remainsCvPut('thurible', x, y, z, yaw, TS, TS, TS, 1, tilt)) n++; if (remainsCvPut('thuribleGlow', x, y, z, yaw, TS, TS, TS, 1, tilt)) n++; }
  return n;
}
// The smoke, the Incense haze and Requiem's embers, appended to the frame's plan (after the remains).
export function censerEffectPlan(game, reduce = false, nowMs = NaN) {
  const K = game?.censer; if (!K) return 0; const now = Number.isFinite(nowMs) ? nowMs : Number(game.lastUpdateNow) || 0, t = now / 1000; let n = 0;
  const R = game.remains; let busy = 0; if (R) { for (const q of R.lances) if (q.on) busy++; for (const q of R.flashes) if (q.life > 0) busy++; } const calm = busy < 6; // much in the air: the smoke thins so the blows read
  for (const q of K.puffs) { if (!(q.life > 0)) continue; const u = 1 - q.life / q.max; if (u > (calm ? .7 : .35) || (!q.gold && u > (calm ? .5 : .2))) continue; const shrink = Math.sqrt(Math.max(0, 1 - u / .7)), r = q.r * (q.gold ? .38 : .26) * (1 + u * .5) * shrink; // a close camera: near-opaque puffs that shrink away (the dither turns thin alpha to grain)
    if (remainsCvPut(q.gold ? 'puffGold' : 'puff', q.x, q.y, .5 + q.z, q.spin * u, r, r, r * .8, .82)) n++;
    if (u < .4 && remainsCvPut('puffCore', q.x, q.y, .52 + q.z, 0, r * .55, r * .55, r * .5, .9)) n++; } // a lit core in its first part
  for (const q of K.incense) { if (!q.on || !q.foe || q.foe.dead || !(q.left > 0)) continue; const e = q.foe, k = q.stacks / C.incense.max, x = e.x + .5, y = e.y + .45, fade = Math.min(1, q.left / .6);
    const wisps = reduce || !calm ? 1 : Math.min(3, q.stacks); // the haze thickens with the stacks: one wisp a stack (the count, read at a glance)
    for (let i = 0; i < wisps; i++) { const a = (reduce ? 0 : t * .9) + i * 2.1 + e.x, r = .07 + .04 * k; const life = reduce ? .4 : ((t * .5 + i * .3) % 1), rr = r * fade * (1 - life * .6); if (remainsCvPut('haze', x + Math.cos(a) * .34, y + Math.sin(a) * .34, .45 + .2 * i + life * .3, 0, rr, rr, rr, .55 + .3 * k)) n++; } } // a wisp rises and shrinks (opaque enough to read through the dither)
  for (const q of K.flashes) { if (!(q.life > 0) || q.kind !== 'hit') continue; const u = 1 - q.life / q.max; for (let i = 0; i < (reduce ? 2 : 4); i++) { const a = q.a + i * Math.PI / 2; if (remainsCvPut('ember', q.x + Math.cos(a) * .12 * (1 + u * 2), q.y + Math.sin(a) * .12 * (1 + u * 2), .5 + u * .2, 0, .03, .03, .03, 1 - u)) n++; } } // the impact: sparks off the struck foe
  if (K.requiem > 0 && game.player) { const p = game.player, cx = p.x + .5, cy = p.y + .45, fade = Math.min(1, K.requiem / 1.5); // Requiem: embers circling her
    for (let i = 0; i < (reduce ? 3 : 6); i++) { const a = (reduce ? 0 : t * 1.6) + i * Math.PI / 3, rise = reduce ? .4 : (t * .6 + i / 6) % 1; if (remainsCvPut('ember', cx + Math.cos(a) * .55, cy + Math.sin(a) * .55, .2 + rise * 1.1, 0, .035, .035, .035, fade * (1 - rise * .6))) n++; } }
  return n;
}
