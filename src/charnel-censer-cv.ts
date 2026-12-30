// The Charnel Censer in Close View (charnel-censer.ts holds the rules; charnel-censer-view.ts the Standard View). The held censer is
// hero gear (CENSER_HERO_GEAR, close-view-models.ts HERO_GEAR['charnel-censer']): a bone grip in her hand, the chain and the thurible
// at its end, swung through every move of the chain by her arm; the Sexton's Lychgate is a world model (LYCHGATE_MODEL). The smoke the
// thurible trails and the Incense haze on smoked foes are small models added to the remains' pool of effect slots (remains-cv.ts
// remainsCvPut) after the remains' own, under the same per-tier budget. Nothing here allocates per frame.
import { CHARNEL_CENSER as C, thuribleAt } from './charnel-censer.ts';
import { registerRemainsForm, remainsCvPut } from './remains-cv.ts';
import { swingIndicator } from './melee-swing.ts';

const f = Object.freeze;
const hex = (h) => parseInt(h.slice(1), 16), rgb = (h) => { const n = hex(h); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
function tri(o, a, b, c, col) { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz); if (!(l > 1e-12)) return; nx /= l; ny /= l; nz /= l;
  for (const p of [a, b, c]) o.push(p[0], p[1], p[2], nx, ny, nz, col[0], col[1], col[2]); }
const quad = (o, a, b, c, d, col) => { tri(o, a, b, c, col); tri(o, a, c, d, col); };
const mesh = (list) => ({ mesh: Float32Array.from(list), px: 0, py: 0, pz: 0, swing: 0 });
const box = (o, x0, x1, y0, y1, z0, z1, k) => { quad(o, [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], k); quad(o, [x1, y1, z0], [x0, y1, z0], [x0, y1, z1], [x1, y1, z1], k);
  quad(o, [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], k); quad(o, [x0, y1, z0], [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], k); quad(o, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], k); }; // 10 (no bottom)
// An upright ring of `n` quads round (cx, cy) from z0 to z1, radius r0 at the bottom and r1 at the top.
function band(o, cx, cy, z0, z1, r0, r1, n, col, col2 = col) { for (let i = 0; i < n; i++) { const a0 = i * 2 * Math.PI / n, a1 = (i + 1) * 2 * Math.PI / n, P = (a, r, z) => [cx + Math.cos(a) * r, cy + Math.sin(a) * r, z];
  quad(o, P(a0, r0, z0), P(a1, r0, z0), P(a1, r1, z1), P(a0, r1, z1), i % 2 ? col2 : col); } }

// ---------------------------------------------------------------- the held censer (recipe space: grip at (.17, -.25, .79), along +Z)
export const CENSER_MESH = f({ grip: f([.6, .86]), gripR: .024, chain: f([.86, 1.36]), links: 5, bowl: f({ z: 1.5, r: .13 }), lid: .1 });
function censerParts() {
  const X = .17, Y = -.25, M = CENSER_MESH, bone = rgb(C.look.bone), shade = rgb(C.look.boneShade), brass = rgb(C.look.brass), lit = rgb(C.look.brassLit), dark = rgb('#2a2016'), ember = rgb(C.look.ember), chainC = rgb(C.look.chain);
  const grip = [], links = [], bowl = [], cage = [], coals = [];
  band(grip, X, Y, M.grip[0], M.grip[1], M.gripR, M.gripR * .85, 4, bone, shade); // the bone grip (8)
  band(links, X, Y, M.chain[0], M.chain[1], .012, .012, 4, chainC); // the chain (8)
  const B = M.bowl, z0 = B.z - B.r, zr = B.z;
  band(bowl, X, Y, z0, z0 + B.r * .5, B.r * .45, B.r * .9, 6, brass, lit); band(bowl, X, Y, z0 + B.r * .5, zr, B.r * .9, B.r, 6, lit, brass); // the brass bowl (24)
  band(coals, X, Y, zr - .005, zr + .005, B.r * .7, B.r * .2, 6, ember); // the coals glowing in it (12)
  for (let i = 0; i < 5; i++) { const a = i * 2 * Math.PI / 5, c = Math.cos(a), s = Math.sin(a), b0 = [X + c * B.r * .95, Y + s * B.r * .95, zr], b1 = [X + c * B.r * .55, Y + s * B.r * .55, zr + B.r * .9], top = [X, Y, zr + B.r * 1.25], n = [-s * .012, c * .012, 0];
    quad(cage, b0, [b0[0] + n[0], b0[1] + n[1], b0[2]], [b1[0] + n[0], b1[1] + n[1], b1[2]], b1, bone); tri(cage, b1, [b1[0] + n[0], b1[1] + n[1], b1[2]], top, shade); } // the cage of bone ribs (15)
  void dark;
  return f([mesh(grip), mesh(links), mesh(bowl), mesh(cage), mesh(coals)]); // 8 + 8 + 24 + 15 + 12 = 67
}
export const CENSER_HERO_GEAR = censerParts();

// ---------------------------------------------------------------- the Sexton's Lychgate (+x across the gate, +z up; tile units)
export const LYCHGATE_MODEL = (() => { const a = [], b = [], c = [], col = (h) => rgb(h);
  box(a, -.38, .38, -.16, .16, 0, .1, col('#6e6a62')); // the bier-stone
  box(a, -.46, -.36, -.2, -.1, 0, .9, col('#5d5144')); box(a, .36, .46, -.2, -.1, 0, .9, col('#5d5144')); box(a, -.46, -.36, .1, .2, 0, .9, col('#5d5144')); box(a, .36, .46, .1, .2, 0, .9, col('#5d5144')); // four timber posts
  box(b, -.5, .5, -.22, .22, .88, .94, col('#4a4036')); // the tie-beam frame
  const roof = col('#2f2a26'), roof2 = col('#3a332e'); quad(b, [-.6, -.34, .92], [.6, -.34, .92], [.6, 0, 1.3], [-.6, 0, 1.3], roof); quad(b, [.6, .34, .92], [-.6, .34, .92], [-.6, 0, 1.3], [.6, 0, 1.3], roof2); // the pitched roof
  tri(b, [-.6, -.34, .92], [-.6, 0, 1.3], [-.6, .34, .92], roof2); tri(b, [.6, .34, .92], [.6, 0, 1.3], [.6, -.34, .92], roof2); // its gables
  box(c, -.008, .008, -.008, .008, .58, .88, col(C.look.chain)); box(c, -.09, .09, -.09, .09, .44, .58, col(C.look.brass)); box(c, -.06, .06, -.06, .06, .58, .62, col(C.look.bone)); // the Censer on its chain
  return f([mesh(a), mesh(b), mesh(c)]); })();
// The gate once its Censer is taken: the same without the third part.
export const LYCHGATE_EMPTY_MODEL = f(LYCHGATE_MODEL.slice(0, 2));

// ---------------------------------------------------------------- effects (added to the remains' slot pool)
function blobForm(col, w = 1, h = .7) { const o = [], N = 6, P = (a, r, z) => [Math.cos(a) * r, Math.sin(a) * r, z];
  for (let i = 0; i < N; i++) { const a0 = i * Math.PI * 2 / N, a1 = (i + 1) * Math.PI * 2 / N; tri(o, P(a0, w, 0), P(a1, w, 0), [0, 0, h], col); tri(o, P(a1, w, 0), P(a0, w, 0), [0, 0, -h * .5], col); } return o; } // 12
let registered = false;
function register() { if (registered) return; registered = true;
  registerRemainsForm('puff', blobForm(rgb('#c4baa0')), 0); registerRemainsForm('puffGold', blobForm(rgb('#d6b66e')), 1); registerRemainsForm('haze', blobForm(rgb('#cdbe96'), 1, .5), 0); registerRemainsForm('pip', blobForm(rgb(C.look.brassLit), 1, 1), 1); }
register();
const AT = { x: 0, y: 0, z: 0, a: 0, swinging: false }, SI = {};
// The censer's smoke and the Incense haze, appended to the frame's remains plan (call after remains-cv.ts remainsEffectPlan).
export function censerEffectPlan(game, reduce = false, nowMs = NaN) {
  const K = game?.censer; if (!K) return 0; const now = Number.isFinite(nowMs) ? nowMs : Number(game.lastUpdateNow) || 0, t = now / 1000; let n = 0;
  for (const q of K.puffs) { if (!(q.life > 0)) continue; const u = 1 - q.life / q.max, r = q.r * (1 + u * .8); const k = r * .55; if (remainsCvPut(q.gold ? 'puffGold' : 'puff', q.x, q.y, .5 + q.z, 0, k, k, k, .45 * (1 - u))) n++; } // smaller than the Standard View's: a close camera
  for (const q of K.incense) { if (!q.on || !q.foe || q.foe.dead || !(q.left > 0)) continue; const e = q.foe, k = q.stacks / C.incense.max, x = e.x + .5, y = e.y + .45;
    for (let i = 0; i < (reduce ? 1 : 3); i++) { const a = (reduce ? 0 : t * .9) + i * 2.1 + e.x, r = .13 + .04 * k; if (remainsCvPut('haze', x + Math.cos(a) * .35, y + Math.sin(a) * .35, .5 + .25 * i + (reduce ? 0 : ((t * .5 + i * .3) % 1) * .3), 0, r, r, r, .3 + .25 * k)) n++; }
    for (let i = 0; i < q.stacks; i++) if (remainsCvPut('pip', x + (i - (q.stacks - 1) / 2) * .12, y, 1.55, 0, .035, .035, .035, 1)) n++; }
  // the thurible's ember while it swings (the gear swings with her arm; this is its glow)
  if (game.pendingMeleeContact?.v === 3 && game.pendingMeleeContact.weapon === C.weapon) { const q = swingIndicator(game, now, SI); if (q && q.phase === 'active') { const at = thuribleAt(game, now, AT, q); if (remainsCvPut('puffGold', at.x, at.y, at.z + .4, 0, .12, .12, .12, .7)) n++; } }
  return n;
}
// The live chain as the hero's arm (close-view-hero.ts bladeCutPose, as trephining-blade-cv.ts bladeHeroSwing): the swing's angle
// relative to her `yaw` (NaN when no censer swing is up); writes bladeCommit and bladeAlong on `out`.
const HS = {};
export function censerHeroSwing(game, now, yaw, out) {
  const q = game?.pendingMeleeContact?.weapon === C.weapon ? swingIndicator(game, now, HS) : null; if (!q || !Number.isFinite(yaw)) return NaN;
  out.bladeCommit = Math.max(0, Math.min(1, q.weight));
  const a = q.phase === 'active' && Number.isFinite(q.trail) ? q.trail : q.angle; let rel = a - yaw; rel = Math.atan2(Math.sin(rel), Math.cos(rel));
  out.bladeAlong = Math.max(0, Math.min(1, (a - q.from) / ((q.to - q.from) || 1)));
  return rel;
}
