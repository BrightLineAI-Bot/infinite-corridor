// The Greatbow (Tim, 2026-12-09: his design; docs/greatbow-design.md). A Might + Finesse primary: a heavy bow about the
// Wayfarer's own height, slung on the back at rest and drawn to fire. This module is the rules only, a leaf in the way
// moonbeam.ts is: no Game or items imports beyond the item's identity. Game supplies the hooks (greatbowPower, greatbowBlow,
// greatbowAim, greatbowTarget, greatbowOpen, greatbowEligible, greatbowEchoPlan, greatbowVisual, greatbowPredatorOn,
// greatbowChargeScale, greatbowCooldownScale, greatbowIgnite) and calls greatbowPress from primaryAttack and tickGreatbow every
// frame. greatbow-view.ts draws it; greatbow-find.ts is its shrine and forge.
//
// THE PRESS (Moon Phase's tiers and timings: grace, then light / medium / full seconds after it, all x Gathered Breath):
// - TAP (released before the light tier): a volley of `tap.arrows` quick arrows at once in a tight fan.
// - LIGHT: one fast arrow that puts HUNTER'S MARK on the foe it strikes.
// - MEDIUM: an arrow shot into the sky; `medium.up` s later a RAIN OF ARROWS falls round the target (the auto target, else
//   `medium.ahead` tiles along the aim) for `medium.life` s. Every foe in it is struck each `medium.tick`; a marked foe struck
//   also BLEEDS. The area rain leaves no fire.
// - FULL: three large arrows, all piercing. The primary flies straight and true, marks every foe it passes and stops at the
//   targeted foe it reaches; the two side arrows sweep out wide (`full.arc` tiles) on a smooth arc and curve back in to the target. A TRAIL of
//   falling arrows follows the primary over its first `trail.distance` tiles, one strike each `trail.every` tiles; whatever of
//   that distance the arrow did not fly (it stopped at a close target, or at a wall) falls where it stopped. So a near target
//   takes most of the rain, a far one leaves it on the ground between. Each trail strike leaves a FIRE patch (Tim, 2026-12-09):
//   every foe in a patch takes fire each `fire.tick`, marked or not, up to `fire.cap` ticks a patch, and is set burning (the
//   game's own burn, e.glyphBurn, as the Ignite glyph's). A marked foe struck by the trail also bleeds.
// - Holding fully drawn past `hold.overdraw` s looses the full charge by itself.
// AWAKENED: the side arrows no longer arc. They spiral round the primary `awakened.radius` tiles out and strike each foe they
// pass through every `awakened.tick` s, at most `awakened.cap` times a foe; where the primary stops they drill on for
// `awakened.drill` s.
// HUNTER'S MARK: `mark.seconds` long. A marked foe takes `mark.taken` more from every ranged blow, the bow's and any other's
// (tools and shots: hit-cast-passives.ts passiveHit reads greatbowMarkBonus; the bow applies it to its own arrows here).
// PREDATOR'S EYE (the Lattice passive, lattice-fields.ts TOOL_FORMS["predators-eye"]; only with the Greatbow): damaging a foe
// within `predator.radius` of a marked foe marks it too, for `predator.seconds`. A mark may spread once each
// `predator.cooldown` s and only `predator.generations` steps from the mark the bow laid; the marks are one fixed pool.
// ECHO: each Echo glyph in the weapon looses a copy of a tap volley or light arrow at its delay and share (no mark, no procs).
//
// Bounded: arrows, rain fields, trail strikes, fire patches, marks, bleeds, falling-arrow drops, queued copies and flashes are
// fixed pools made once (game.greatbow); hit ledgers are fixed arrays; nothing is allocated per frame. Saved: the record below
// (playerRuntime.greatbow): the hold, the arrows in flight, the rain, the trail strikes, the fire, the marks and the bleeds,
// resumed exactly in their area. Durable: save.greatbow (items.ts ensureGreatbow: the find and forge record only).
import { GREATBOW_ITEM } from './items.js?v=r1523-cec14b3e4e87';
import { relicStatusDamage, relicStatusDuration, RELIC_STATUS_STRETCH_MAX } from './relic-armor.js?v=r1523-cec14b3e4e87'; // the Timemaster's Garb: the mark and the bleed
import { ladderPerfect, perfectMul, perfectMessage } from './charge-ring.js?v=r1523-cec14b3e4e87'; // the shared perfect window (2026-12-16)

export const GREATBOW = Object.freeze({
  key: GREATBOW_ITEM.key, name: GREATBOW_ITEM.name, property: GREATBOW_ITEM.property, damageType: 'physical', passive: 'predators-eye', version: 1,
  // Seconds after the press (grace) and after the grace (tiers), before Gathered Breath; Moon Phase's own numbers.
  hold: Object.freeze({ grace: .12, light: .18, medium: .65, full: 1.3, overdraw: 1.5 }),
  draw: Object.freeze({ moveScale: .55 }), // movement while drawn past the light tier
  aim: Object.freeze({ range: 10, cone: 40 }), // the auto target: within `range` tiles, preferring `cone` degrees of the aim
  // Shares are multiples of one ordinary hit of the weapon (greatbowPower). Cadence: seconds before the next action.
  tap: Object.freeze({ cadence: .4, arrows: 3, spread: 6, share: .48, speed: 22, range: 9, radius: .3 }),
  light: Object.freeze({ cadence: .35, share: 1.3, speed: 30, range: 11, radius: .3 }),
  medium: Object.freeze({ cadence: .5, share: .32, up: .45, radius: 1.7, life: 3, tick: .25, ahead: 5, drops: 3, dropFall: .22 }),
  // The side arrows fly an eased sine arc (greatbowSidePoint): `arc` tiles out at the middle of the flight, but never more than
  // `arcNear` x the distance to the target (a close shot would otherwise loop round in a hairpin), at `sideSpeed` tiles a second
  // along the curve itself (so the flight takes about as long as the old quadratic's), stepped by true arc length.
  full: Object.freeze({ cadence: .7, share: 3, sideShare: 1.8, speed: 16, sideSpeed: 11, range: 10, radius: .45, sideRadius: .4, arc: 2.2, arcNear: .6,
    // Tim (2026-12-09): the trail's rain is 3 tiles wide (radius 1.5).
    trail: Object.freeze({ distance: 5, every: .5, fall: .3, radius: 1.5, share: .3, stagger: .07 }) }),
  // The trail's fire: a patch `radius` round each strike for `life` s, merged into a live patch within `merge` tiles (its life
  // renewed). Each `tick` s every foe in it takes `share` (one patch's tick a foe each `gap` s), at most `cap` ticks a patch,
  // and is set burning `burn` s at `burnShare` of a hit a second (the game's burn).
  // Tim (2026-12-09): the patches cover the trail's 3-tile footprint (radius 1.5); merging within 1.2 lays one each ~1.5 tiles
  // (4 along the 5-tile trail), well inside the pool. The shared `gap` keeps a foe to one fire tick each .45 s however they overlap.
  fire: Object.freeze({ radius: 1.5, life: 4, tick: .5, share: .12, cap: 8, merge: 1.2, burn: 1.5, burnShare: .1, gap: .45 }),
  rain: Object.freeze({ gap: .2 }), // a foe is struck by one rain (field or trail) at most once a `gap`
  mark: Object.freeze({ taken: .22, seconds: 8 }),
  bleed: Object.freeze({ seconds: 4, tick: .5, share: .1 }),
  predator: Object.freeze({ radius: 3, cooldown: .75, seconds: 5, generations: 2 }),
  awakened: Object.freeze({ radius: .55, spin: 12, hitRadius: .35, tick: .1, cap: 5, share: .45, drill: .5 }),
  echo: Object.freeze({ copies: 3 }),
  pools: Object.freeze({ arrows: 32, rains: 6, pulses: 16, fires: 10, marks: 24, bleeds: 24, drops: 32, queue: 8, flashes: 12, hits: 16, maxStep: .2, substeps: 16, steps: 64 }),
  body: Object.freeze({ standard: .38, floor: .28, maxPad: 5 }), // a foe's body past the standard widens contact (combat.ts enemyBodyRadius)
});
const M = GREATBOW, P = M.pools, EPS = 1e-8;
const finite = (v, fallback = 0) => Number.isFinite(v) ? v : fallback;
const clamp = (v, lo, hi, fallback = lo) => Math.max(lo, Math.min(hi, finite(v, fallback)));
const plain = (q) => q !== null && typeof q === 'object' && !Array.isArray(q);
const unitX = (x, y) => { const n = Math.hypot(x, y); return n > EPS ? x / n : 1; };
const unitY = (x, y) => { const n = Math.hypot(x, y); return n > EPS ? y / n : 0; };
const where = (g) => g.greatbowWhere?.() ?? `${g.area || ''}:${typeof g.areaId === 'function' ? g.areaId() : ''}:${g.map?.levelId || 'root'}`;
const equippedItem = (g) => { const q = g.save?.equipment?.primary; return !!q && (q.id === M.key || q.name === M.name || String(q.id || '').startsWith(`${M.key}-`)); };
const active = (g) => typeof g.greatbowEquipped === 'function' ? !!g.greatbowEquipped() : equippedItem(g) && g.save?.activeWeaponSlot !== 'secondary';
const awake = (g) => !!g.save?.equipment?.primary?.awakened;
const open = (g, x, y) => g.greatbowOpen?.(x, y) !== false;
const eligible = (g, e) => !!e && e.id != null && !e.dead && e.hp > 0 && !e.untargetable && !e.hidden && !e.illusion && !e.astralAllyOf && (g.greatbowEligible ? g.greatbowEligible(e) : !e.person && !e.townsfolk);
// A Mirror Shade's copy (`illusion`) is never a target (aim, the stop, marks, bleeds, Predator's Eye pass it over), but an arrow,
// rain, trail strike or fire that meets one breaks it in one hit, as any weapon does (Tim, 2026-12-20). The break is no hit: Game's
// breakIllusion fells it with no damage roll and blow() returns 0, so nothing is marked, ignited, spread or credited; a lone arrow
// stops in it, as in any body, and a piercing one flies on with its proc still owed to the first real foe.
const breakable = (g, e) => !!e && e.illusion === true && !e.dead && e.hp > 0 && !e.untargetable && !e.hidden && (g.illusionBreakable ? g.illusionBreakable(e) : true);
const strikable = (g, e) => eligible(g, e) || breakable(g, e);
function shatter(g, e) { if (!breakable(g, e)) return false; if (typeof g.breakIllusion === 'function') return g.breakIllusion(e) === true; e.hp = 0; e.dead = true; return true; }
const bodyPad = (e) => clamp(Math.max(M.body.floor, Number(e?.bodyRadius) || M.body.standard) - M.body.standard, 0, M.body.maxPad, 0);
const fx = (e) => e.x + .5, fy = (e) => e.y + .45;
// A small deterministic hash (no strings, no allocation): the rain's scatter.
const h32 = (n) => { let x = (n | 0) ^ 0x9e3779b9; x = Math.imul(x ^ (x >>> 16), 0x85ebca6b); x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35); return ((x ^ (x >>> 16)) >>> 0) / 4294967296; };

const freshArrow = () => ({ on: false, kind: 'tap', origin: 'direct', x: 0, y: 0, dx: 1, dy: 0, speed: 0, left: 0, radius: .3, share: 0, power: 0, proc: false, mark: false, pierce: false, stopId: '',
  tx: 0, ty: 0, sx: 0, sy: 0, w: 0, u: 0, len: 1, ox: 0, oy: 0, ang: 0, age: 0, trail: 0, acc: 0, drill: -1, gen: 0, hits: [], n: new Float64Array(P.hits), at: new Float64Array(P.hits) });
const freshRain = () => ({ on: false, x: 0, y: 0, r: 0, life: 0, tick: 0, power: 0, share: 0, origin: 'direct', wait: 0, k: 0 });
const freshPulse = () => ({ on: false, x: 0, y: 0, wait: 0, power: 0, share: 0, origin: 'direct', fire: true });
const freshFire = () => ({ on: false, x: 0, y: 0, r: 0, life: 0, max: 0, tick: 0, power: 0, hits: [], n: new Float64Array(P.hits) });
const freshMark = () => ({ on: false, id: '', left: 0, cd: 0, gen: 0, foe: null });
const freshBleed = () => ({ on: false, id: '', left: 0, tick: 0, amount: 0, foe: null });
const freshDrop = () => ({ on: false, x: 0, y: 0, t: 0, fall: .2, kind: 'rain' });
const freshQueue = () => ({ on: false, wait: 0, kind: 'tap', x: 0, y: 0, dx: 1, dy: 0, power: 0, share: 1, tx: 0, ty: 0 });
const freshFlash = () => ({ on: false, kind: 'hit', x: 0, y: 0, r: .5, life: 0, max: .25, dx: 1, dy: 0 });
const pool = (n, make) => Array.from({ length: n }, make);
export function greatbowState(g) {
  return g.greatbow ||= { v: 1, where: where(g), seq: 0, ready: 0, hold: null, buffer: null, releaseLatch: false, loose: null,
    arrows: pool(P.arrows, freshArrow), rains: pool(P.rains, freshRain), pulses: pool(P.pulses, freshPulse), fires: pool(P.fires, freshFire),
    marks: pool(P.marks, freshMark), bleeds: pool(P.bleeds, freshBleed), drops: pool(P.drops, freshDrop), queue: pool(P.queue, freshQueue), flashes: pool(P.flashes, freshFlash),
    lastRain: new WeakMap(), lastFire: new WeakMap(), extra: null };
}
function cleanArea(g, k) {
  k.where = where(g); k.hold = null; k.buffer = null; k.releaseLatch = true; k.loose = null;
  for (const list of [k.arrows, k.rains, k.pulses, k.fires, k.marks, k.bleeds, k.drops, k.queue, k.flashes]) for (const q of list) { q.on = false; if ('foe' in q) q.foe = null; }
}
// Death, an area change: everything the bow left in the world goes with it. Nothing durable lives in the runtime.
export function clearGreatbow(g) { if (g.greatbow) cleanArea(g, g.greatbow); }

// ---------------------------------------------------------------- marks and bleeds (fixed pools, keyed by foe id)
function foeById(g, id) { for (const e of g.enemies || []) if (String(e.id) === id) return e; return null; }
function markRecord(k, e) { if (!k || !e || e.id == null) return null; const id = String(e.id); for (const m of k.marks) if (m.on && m.id === id) return m; return null; }
export const greatbowMarked = (g, e) => { const m = markRecord(g?.greatbow, e); return !!m && m.left > 0; };
export function greatbowMarkLeft(g, e) { const m = markRecord(g?.greatbow, e); return m ? Math.max(0, m.left) : 0; }
// Lays (or renews) a mark. Never shortens one; a full pool gives up the mark with the least time left.
export function markFoe(g, e, seconds = M.mark.seconds, gen = 0) {
  if (!eligible(g, e)) return false; const k = greatbowState(g), id = String(e.id);
  let m = markRecord(k, e);
  if (!m) { m = k.marks.find((q) => !q.on) || null; if (!m) { m = k.marks[0]; for (const q of k.marks) if (q.left < m.left) m = q; } Object.assign(m, { on: true, id, left: 0, cd: 0, gen }); }
  m.left = Math.max(m.left, clamp(seconds * relicStatusDuration(g.save) /* the Timemaster's Garb: the full time x its stretch, never compounding */, 0, 60)); m.gen = Math.min(m.gen, gen); m.foe = e; return true;
}
function bleedFoe(g, e, amount) {
  if (!eligible(g, e) || !(amount > 0)) return; const k = greatbowState(g), id = String(e.id);
  let b = k.bleeds.find((q) => q.on && q.id === id) || null;
  if (!b) { b = k.bleeds.find((q) => !q.on) || null; if (!b) { b = k.bleeds[0]; for (const q of k.bleeds) if (q.left < b.left) b = q; } Object.assign(b, { on: true, id, left: 0, tick: 0, amount: 0 }); }
  b.left = M.bleed.seconds * relicStatusDuration(g.save); b.amount = Math.max(b.amount, amount); b.foe = e; // refreshed, never stacked
}
export const greatbowBleeding = (g, e) => { const k = g?.greatbow; if (!k || !e) return false; const id = String(e.id); return k.bleeds.some((q) => q.on && q.id === id && q.left > 0); };
// Predator's Eye: `e` was damaged; a marked foe within reach whose mark may spread now marks it.
export function greatbowSpread(g, e) {
  const k = g?.greatbow; if (!k || !eligible(g, e) || !g.greatbowPredatorOn?.() || greatbowMarked(g, e)) return false;
  const R = M.predator;
  for (const m of k.marks) {
    if (!m.on || !(m.left > 0) || m.cd > 0 || m.gen >= R.generations) continue;
    const s = m.foe && String(m.foe.id) === m.id && !m.foe.dead ? m.foe : foeById(g, m.id); if (!s || s === e) continue;
    if (Math.hypot(fx(s) - fx(e), fy(s) - fy(e)) > R.radius + bodyPad(e)) continue;
    if (markFoe(g, e, R.seconds, m.gen + 1)) { m.cd = R.cooldown; flash(k, 'mark', fx(e), fy(e), .5); return true; }
  }
  return false;
}
// Movement Mastery (movement-mastery.ts, Tim 2026-12-27: "the Hunter's Mark... that spreads, and the bleed from Rain of Arrows"): a
// dodge pop struck `e` for `amount`. A marked foe bleeds (the Rain's own bleed, `bleedShare` of the pop a tick, refreshed, never
// stacked); an unmarked one within `spread` tiles of a marked foe is marked for `seconds` (a spread mark: one step past its source).
// Returns "bleed", "mark" or "".
export function greatbowPopFeed(g, e, amount, spread, seconds, bleedShare) {
  const k = g?.greatbow; if (!k || !eligible(g, e) || !(amount > 0)) return '';
  if (greatbowMarked(g, e)) { bleedFoe(g, e, amount * bleedShare); return 'bleed'; }
  for (const m of k.marks) {
    if (!m.on || !(m.left > 0)) continue; const s = m.foe && String(m.foe.id) === m.id && !m.foe.dead ? m.foe : foeById(g, m.id); if (!s || s === e) continue;
    if (Math.hypot(fx(s) - fx(e), fy(s) - fy(e)) > spread + bodyPad(e)) continue;
    if (markFoe(g, e, seconds, m.gen + 1)) { flash(k, 'mark', fx(e), fy(e), .5); return 'mark'; }
  }
  return '';
}
// What a ranged blow from anything but the bow gains on a marked foe (hit-cast-passives.ts passiveHit): `src` is a shot or a
// tool's blow, never melee, a spell or a reflect. The bow's own arrows take it here, before their blow.
export function greatbowRangedSource(src) {
  if (!plain(src) || src.aegisReflected === true || src.melee === true || src.brawler === true || src.greatbow === true) return false;
  return src.ranged === true || src.glyphHost === 'tool' || (Number.isFinite(src.speed) && (src.glyphHost === 'melee' || src.glyphHost === 'tool') && !src.hostile) /* a weapon's or a tool's shot, never a spell's */;
}
export const greatbowMarkBonus = (g, e, src) => g?.greatbow && greatbowRangedSource(src) && greatbowMarked(g, e) ? M.mark.taken : 0;

// ---------------------------------------------------------------- blows
// kind: 'proc' (a direct arrow's first blow on a foe: glyphs and on-hit effects), 'hit' (a direct blow without procs),
// 'tick' (the spirals' repeat), 'rain' (a field's tick, a trail strike), 'fire', 'bleed'. Ranged kinds take the mark here.
function blow(g, power, e, share, now, kind, origin = 'direct', x = NaN, y = NaN) {
  if (e?.illusion) { shatter(g, e); return 0; } // a copy breaks; it earns nothing
  if (!eligible(g, e) || !(share > 0) || !(power > 0)) return 0;
  const ranged = kind !== 'fire' && kind !== 'bleed', amount = power * share * (ranged && greatbowMarked(g, e) ? 1 + M.mark.taken : 1);
  let actual;
  if (typeof g.greatbowBlow === 'function') actual = Math.max(0, finite(g.greatbowBlow(e, amount, now, { kind, origin, proc: kind === 'proc' && origin === 'direct', ranged, x: Number.isFinite(x) ? x : fx(e), y: Number.isFinite(y) ? y : fy(e) })));
  else { const before = e.hp; e.hp -= amount; actual = Math.max(0, before - Math.max(0, e.hp)); if (e.hp <= 0) e.dead = true; }
  if (actual > 0 && origin === 'direct') greatbowSpread(g, e);
  return actual;
}
function flash(k, kind, x, y, r = .5, dx = 1, dy = 0) {
  if (!Number.isFinite(x + y)) return; const q = k.flashes.find((q) => !q.on) || null; if (!q) return;
  q.on = true; q.kind = kind; q.x = x; q.y = y; q.r = r; q.max = kind === 'mark' ? .45 : .25; q.life = q.max; q.dx = dx; q.dy = dy;
}
function drop(k, x, y, fall, kind) { const q = k.drops.find((q) => !q.on) || null; if (!q) return; q.on = true; q.x = x; q.y = y; q.t = 0; q.fall = Math.max(.05, fall); q.kind = kind; }

// ---------------------------------------------------------------- aim and the target
const centreX = (g) => finite(g.player?.x) + .5, centreY = (g) => finite(g.player?.y) + .45;
// The foe the bow aims at: Game's choice (the lock) when it gives one, else the best within `aim.range`, preferring the aim.
export function greatbowTarget(g, dx, dy) {
  const t = g.greatbowTarget?.(M.aim.range, dx, dy); if (t !== undefined) return eligible(g, t) ? t : null;
  const cx = centreX(g), cy = centreY(g), cone = Math.cos(M.aim.cone * Math.PI / 180); let best = null, score = Infinity;
  for (const e of g.enemies || []) { if (!eligible(g, e)) continue; const ex = fx(e) - cx, ey = fy(e) - cy, d = Math.hypot(ex, ey); if (d > M.aim.range + bodyPad(e)) continue;
    const c = d > EPS ? (ex * dx + ey * dy) / d : 1, s = d * (c >= cone ? 1 : 3); if (s < score) { score = s; best = e; } }
  return best;
}
function aimOf(g, dir) {
  const raw = g.greatbowAim?.(dir) || dir, x = finite(raw?.x), y = finite(raw?.y);
  return Math.hypot(x, y) > EPS ? { x: unitX(x, y), y: unitY(x, y) } : { x: 1, y: 0 };
}

// ---------------------------------------------------------------- the side arrows' curve
// An eased sine arc from the bow (sx, sy) to the target (tx, ty): P(u) = S + (T - S) u + N w sin(pi u), N the chord's left
// normal, w the signed width. Smooth everywhere (its curvature is continuous), widest at the middle, leaving and arriving at an
// angle of atan(pi w / D) off the chord. Writes x, y and the unit tangent (dx, dy) into `out`; allocates nothing. The view
// samples the same curve for the arrow and its streak, so what is drawn is what strikes.
const SP = { x: 0, y: 0, dx: 1, dy: 0 };
export function greatbowSidePoint(a, u, out) {
  const ex = a.tx - a.sx, ey = a.ty - a.sy, D = Math.hypot(ex, ey), cx = D > EPS ? ex / D : 1, cy = D > EPS ? ey / D : 0, w = finite(a.w), t = clamp(u, 0, 1);
  const sn = Math.sin(Math.PI * t), cs = Math.cos(Math.PI * t) * Math.PI * w;
  out.x = a.sx + ex * t - cy * w * sn; out.y = a.sy + ey * t + cx * w * sn;
  const vx = cx * D - cy * cs, vy = cy * D + cx * cs, n = Math.hypot(vx, vy); out.dx = n > EPS ? vx / n : cx; out.dy = n > EPS ? vy / n : cy; return out;
}
const sideSpeedAt = (a, u) => Math.max(.05, Math.hypot(Math.hypot(a.tx - a.sx, a.ty - a.sy), Math.PI * finite(a.w) * Math.cos(Math.PI * u)));
function sideLength(D, w) { let L = 0; const N = 24; for (let i = 0; i < N; i++) L += Math.hypot(D, Math.PI * w * Math.cos(Math.PI * (i + .5) / N)) / N; return Math.max(.5, L); }
// A saved side arrow's width; a record from before the sine arc kept a quadratic control point (cx, cy), whose curve swung half
// its offset from the chord, so that offset is read back as the width.
function sideWidthOf(r) {
  const lim = M.full.arc * 1.5; if (Number.isFinite(r.w)) return clamp(r.w, -lim, lim);
  const sx = finite(r.sx, r.x), sy = finite(r.sy, r.y), tx = finite(r.tx, r.x), ty = finite(r.ty, r.y), D = Math.hypot(tx - sx, ty - sy); if (!(D > EPS) || !Number.isFinite(r.cx + r.cy)) return 0;
  return clamp(((r.cx - (sx + tx) / 2) * -(ty - sy) / D + (r.cy - (sy + ty) / 2) * (tx - sx) / D) / 2, -lim, lim);
}
// ---------------------------------------------------------------- launching
function arrow(k, kind, x, y, dx, dy, o) {
  const q = k.arrows.find((q) => !q.on) || null; if (!q) return null;
  q.on = true; q.kind = kind; q.origin = o.origin || 'direct'; q.x = x; q.y = y; q.dx = dx; q.dy = dy; q.speed = o.speed; q.left = o.range; q.radius = o.radius;
  q.share = o.share; q.power = o.power; q.proc = !!o.proc; q.mark = !!o.mark; q.pierce = !!o.pierce; q.stopId = o.stopId || ''; q.tx = finite(o.tx, x); q.ty = finite(o.ty, y);
  q.sx = x; q.sy = y; q.w = finite(o.w); q.u = 0; q.len = Math.max(.5, finite(o.len, 1)); q.ox = x; q.oy = y; q.ang = finite(o.ang); q.age = 0;
  q.trail = finite(o.trail); q.acc = 0; q.drill = -1; q.gen = 0; q.hits.length = 0; return q;
}
function volley(g, k, now, x, y, dx, dy, power, origin, scale = 1) {
  const T = M.tap; for (let i = 0; i < T.arrows; i++) {
    const a = Math.atan2(dy, dx) + (i - (T.arrows - 1) / 2) * T.spread * Math.PI / 180;
    arrow(k, 'tap', x, y, Math.cos(a), Math.sin(a), { origin, speed: T.speed, range: T.range, radius: T.radius, share: T.share * scale, power, proc: origin === 'direct' && i === (T.arrows - 1) / 2 });
  }
}
function lightShot(g, k, x, y, dx, dy, power, origin, scale = 1) {
  const L = M.light; arrow(k, 'light', x, y, dx, dy, { origin, speed: L.speed, range: L.range, radius: L.radius, share: L.share * scale, power, proc: origin === 'direct', mark: origin === 'direct' });
}
function echoes(g, k, kind, x, y, dx, dy, power) {
  const plan = g.greatbowEchoPlan?.(), copies = Array.isArray(plan) ? plan : plan?.copies; if (!Array.isArray(copies)) return;
  for (let i = 0; i < Math.min(copies.length, M.echo.copies); i++) { const c = copies[i], q = k.queue.find((q) => !q.on) || null; if (!q) return;
    Object.assign(q, { on: true, wait: clamp(c?.delay, 0, 5), kind, x, y, dx, dy, power, share: clamp(c?.share, 0, 1) }); }
}
function cadence(g, k, now, seconds) {
  k.ready = seconds * clamp(g.greatbowCooldownScale?.(), .1, 5, 1);
  if (g.player) g.player.attackReadyAt = now + k.ready * 1000;
}
function times(g) {
  const s = clamp(g.greatbowChargeScale?.(M.hold.full) ?? g.chargeQuicken?.(M.hold.full), .1, 1, 1);
  return { grace: M.hold.grace * s, light: M.hold.light * s, medium: M.hold.medium * s, full: M.hold.full * s, overdraw: M.hold.overdraw };
}
// The tier a hold of `elapsed` s would loose now (null: still inside the grace, a tap).
export function greatbowTier(elapsed, t) { const x = elapsed - t.grace; return x + EPS >= t.full ? 'full' : x + EPS >= t.medium ? 'medium' : x + EPS >= t.light ? 'light' : 'tap'; }
function loose(g, k, now, tier, dir, power) {
  const d = aimOf(g, dir), cx = centreX(g), cy = centreY(g), x = cx + d.x * .45, y = cy + d.y * .45;
  const t = greatbowTarget(g, d.x, d.y);
  // A tap or light shot flies along the aim, turned onto the target when there is one.
  let ax = d.x, ay = d.y; if (t) { ax = unitX(fx(t) - cx, fy(t) - cy); ay = unitY(fx(t) - cx, fy(t) - cy); }
  k.loose = { tier, at: now, dx: ax, dy: ay };
  if (tier === 'tap') { volley(g, k, now, x, y, ax, ay, power, 'direct'); echoes(g, k, 'tap', x, y, ax, ay, power); cadence(g, k, now, M.tap.cadence); g.greatbowVisual?.('volley', now, { x: ax, y: ay }, M.tap.cadence); return; }
  if (tier === 'light') { lightShot(g, k, x, y, ax, ay, power, 'direct'); echoes(g, k, 'light', x, y, ax, ay, power); cadence(g, k, now, M.light.cadence); g.greatbowVisual?.('light', now, { x: ax, y: ay }, M.light.cadence); return; }
  if (tier === 'medium') {
    const R = M.medium, tx = t ? fx(t) : cx + d.x * R.ahead, ty = t ? fy(t) : cy + d.y * R.ahead;
    arrow(k, 'sky', cx, cy, ax, ay, { speed: 0, range: 0, radius: 0, share: 0, power, tx, ty });
    cadence(g, k, now, R.cadence); g.greatbowVisual?.('sky', now, { x: ax, y: ay }, R.cadence); return;
  }
  // Full: the primary straight at the target (or along the aim), and two side arrows (awakened: two spirals round it).
  const F = M.full, dist = t ? Math.min(F.range, Math.hypot(fx(t) - cx, fy(t) - cy)) : F.range, tx = cx + ax * dist, ty = cy + ay * dist;
  arrow(k, 'great', x, y, ax, ay, { speed: F.speed, range: F.range, radius: F.radius, share: F.share, power, proc: true, mark: true, pierce: true, stopId: t ? String(t.id) : '', trail: F.trail.distance, tx, ty });
  if (awake(g)) for (let i = 0; i < 2; i++) arrow(k, 'spiral', x, y, ax, ay, { speed: F.speed, range: F.range, radius: M.awakened.hitRadius, share: M.awakened.share, power, pierce: true, stopId: t ? String(t.id) : '', ang: i * Math.PI, tx, ty });
  else for (const side of [1, -1]) {
    // An eased sine arc from the bow to the target, bowing out to either flank and closing in on the target.
    const D = Math.hypot(tx - x, ty - y), w = side * Math.min(F.arc, F.arcNear * D), len = sideLength(D, w), q = arrow(k, 'side', x, y, ax, ay, { speed: F.sideSpeed, range: len + 1, radius: F.sideRadius, share: F.sideShare, power, pierce: true, w, tx, ty, len });
    if (q) { greatbowSidePoint(q, 0, SP); q.dx = SP.dx; q.dy = SP.dy; }
  }
  cadence(g, k, now, F.cadence); g.greatbowVisual?.('full', now, { x: ax, y: ay }, F.cadence);
}

// ---------------------------------------------------------------- the press and the hold
const busy = (k) => k.ready > EPS || k.arrows.some((q) => q.on && q.kind === 'sky' && q.age < .05);
export function greatbowPress(g, now = 0, dir = null, actionName = null) {
  const k = greatbowState(g); if (k.where !== where(g)) cleanArea(g, k);
  if (!active(g) || !(g.player?.hp > 0) || k.hold || k.releaseLatch || g.greatbowBlocked?.(now)) return false;
  const d = dir && Number.isFinite(dir.x) && Number.isFinite(dir.y) && Math.hypot(dir.x, dir.y) > EPS ? { x: dir.x, y: dir.y } : null;
  if (busy(k)) { if (k.buffer) return false; k.buffer = { action: actionName || 'attack', elapsed: 0, released: !actionName, dir: d }; return true; }
  if (!actionName) { loose(g, k, now, 'tap', d, power(g, now)); return true; }
  begin(g, k, now, d, actionName, 0, false); return true;
}
const power = (g, now) => clamp(g.greatbowPower?.(now), 0, 1e9, 1);
function begin(g, k, now, dir, actionName, elapsed, released) {
  k.hold = { action: actionName || 'attack', elapsed: Math.max(0, elapsed), released: !!released, dir, times: times(g), power: power(g, now) };
  g.greatbowVisual?.('draw', now, dir || g.save?.lastAim || { x: 1, y: 0 }, k.hold.times.grace + k.hold.times.full + k.hold.times.overdraw);
}
function tickHold(g, k, dt, now, input) {
  const h = k.hold; if (!h) return;
  const held = !h.released && !!input?.held?.(h.action);
  if (held) h.elapsed += dt;
  const t = h.times, tier = greatbowTier(h.elapsed, t);
  if (held && h.elapsed - t.grace + EPS < t.full + t.overdraw) return;
  // Released (or overdrawn): loose the tier the hold reached. An overdraw looses the full charge and waits for a release.
  if (held) k.releaseLatch = true;
  const perfect = !held && tier === 'full' && greatbowPerfect(g, h); // a perfect release (charge-ring.ts): the full draw strikes harder; an overdraw never is
  k.hold = null; loose(g, k, now, tier, h.dir, h.power * perfectMul(perfect));
  if (perfect && g.message !== undefined) g.message = perfectMessage(M.name);
}
// The perfect window (charge-ring.ts): it opens with the full tier and lasts the shared width × this hold's quickening (its times
// against the table's) × Gathered Breath's wider window, never past the overdraw (where it looses itself).
export function greatbowPerfect(g, h) {
  const T = h?.times; if (!T) return false; const k = clamp(T.full / M.hold.full, .05, 1, 1), w = typeof g?.chargeWindow === 'function' ? g.chargeWindow() : 1;
  return ladderPerfect(h.elapsed - T.grace, T.full, T.full + T.overdraw, k, w);
}
function tickBuffer(g, k, dt, now, input) {
  const b = k.buffer; if (!b) return false;
  if (!b.released) { if (input?.held?.(b.action)) b.elapsed = Math.min(3600, b.elapsed + dt); else b.released = true; }
  if (busy(k) || k.hold) return false;
  k.buffer = null; if (!active(g) || g.greatbowBlocked?.(now)) return false;
  begin(g, k, now, b.dir, b.action, b.elapsed, b.released); return true;
}
// Movement while drawn past the light tier (game.ts update's speed): Monster Hunter's slowed aim walk.
export function greatbowMoveScale(g) { const h = g?.greatbow?.hold; return h && h.elapsed - h.times.grace >= h.times.light ? M.draw.moveScale : 1; }

// ---------------------------------------------------------------- the world: arrows, rain, trail, fire, marks, bleeds
function strikeAt(g, k, a, e, share, now, kind) {
  const actual = blow(g, a.power, e, share, now, kind, a.origin, a.x, a.y);
  if (actual > 0) { if (a.mark && a.origin === 'direct') markFoe(g, e); flash(k, 'hit', a.x, a.y, .35, a.dx, a.dy); }
  return actual;
}
function hitIndex(a, id) { for (let i = 0; i < a.hits.length; i++) if (a.hits[i] === id) return i; return -1; }
function pulse(k, x, y, wait, power, origin) {
  const q = k.pulses.find((q) => !q.on) || null; if (!q) return;
  q.on = true; q.x = x; q.y = y; q.wait = wait; q.power = power; q.share = M.full.trail.share; q.origin = origin; q.fire = true;
  drop(k, x, y, wait, 'trail');
}
function finish(g, k, a, now) {
  if (a.kind === 'great' && a.trail > EPS) { // the trail's unflown distance falls where the arrow stopped
    const T = M.full.trail, n = Math.ceil(a.trail / T.every - EPS);
    for (let i = 0; i < n; i++) pulse(k, a.x + (h32(k.seq * 31 + i) - .5) * .5, a.y + (h32(k.seq * 37 + i) - .5) * .5, T.fall + i * T.stagger, a.power, a.origin);
    a.trail = 0;
  }
  if (a.kind === 'spiral' && a.drill < 0 && a.stopped) { a.drill = M.awakened.drill; a.stopped = false; return; }
  flash(k, a.kind === 'great' ? 'stop' : 'hit', a.x, a.y, a.kind === 'great' ? .6 : .3, a.dx, a.dy); a.on = false;
}
function touch(g, k, a, now) {
  for (const e of g.enemies || []) {
    if (!a.on || !strikable(g, e)) continue; const pad = bodyPad(e), d = Math.hypot(fx(e) - a.x, fy(e) - a.y);
    if (d > a.radius + .3 + pad) continue;
    if (e.illusion) { shatter(g, e); if (a.kind !== 'spiral' && !a.pierce) { finish(g, k, a, now); return; } continue; } // a copy breaks, outside the hit list
    const id = String(e.id);
    if (a.kind === 'spiral') { // repeating contact: a tick rate and a cap a foe
      let i = hitIndex(a, id); if (i < 0) { if (a.hits.length >= P.hits) continue; i = a.hits.length; a.hits.push(id); a.n[i] = 0; a.at[i] = -1; }
      if (a.n[i] >= M.awakened.cap || (a.at[i] >= 0 && a.age - a.at[i] < M.awakened.tick - EPS)) continue;
      a.n[i]++; a.at[i] = a.age; strikeAt(g, k, a, e, a.share, now, 'tick'); continue;
    }
    if (hitIndex(a, id) >= 0) continue; if (a.hits.length >= P.hits) { finish(g, k, a, now); return; } a.hits.push(id);
    strikeAt(g, k, a, e, a.share, now, a.proc && a.hits.length === 1 ? 'proc' : 'hit');
    if (!a.pierce) { finish(g, k, a, now); return; }
  }
}
// The primary (and the spirals' centre) stops at its target once it reaches it.
function reached(g, a) { if (!a.stopId) return false; const e = foeById(g, a.stopId); if (!eligible(g, e)) return false; const cx = a.kind === 'spiral' ? a.ox : a.x, cy = a.kind === 'spiral' ? a.oy : a.y; return Math.hypot(fx(e) - cx, fy(e) - cy) <= M.full.radius + bodyPad(e); }
function stepArrow(g, k, a, dt, now) {
  a.age += dt;
  if (a.kind === 'sky') { if (a.age + EPS >= M.medium.up) { rain(g, k, a); a.on = false; } return; }
  if (a.kind === 'spiral' && a.drill >= 0) { // drilling where the primary stopped
    a.drill -= dt; a.ang += M.awakened.spin * dt; a.x = a.ox - a.dy * Math.cos(a.ang) * M.awakened.radius; a.y = a.oy + a.dx * Math.cos(a.ang) * M.awakened.radius; touch(g, k, a, now);
    if (a.drill <= 0) a.on = false; return;
  }
  let budget = Math.min(a.left, a.speed * dt);
  for (let s = 0; s < P.steps && budget > EPS && a.on; s++) {
    const step = Math.min(P.maxStep, budget); let nx, ny;
    if (a.kind === 'side') { // along the curve by arc length: u advances by step / the curve's speed there (a midpoint step)
      const s0 = sideSpeedAt(a, a.u), s1 = sideSpeedAt(a, Math.min(1, a.u + .5 * step / s0)); a.u = Math.min(1, a.u + step / s1);
      greatbowSidePoint(a, a.u, SP); nx = SP.x; ny = SP.y; a.dx = SP.dx; a.dy = SP.dy; // the heading is the curve's own tangent
    } else if (a.kind === 'spiral') {
      a.ox += a.dx * step; a.oy += a.dy * step; a.ang += M.awakened.spin * step / Math.max(1, a.speed);
      nx = a.ox - a.dy * Math.cos(a.ang) * M.awakened.radius; ny = a.oy + a.dx * Math.cos(a.ang) * M.awakened.radius;
    } else { nx = a.x + a.dx * step; ny = a.y + a.dy * step; }
    const wallX = a.kind === 'spiral' ? a.ox : nx, wallY = a.kind === 'spiral' ? a.oy : ny;
    if (!open(g, wallX, wallY)) { finish(g, k, a, now); return; }
    a.x = nx; a.y = ny; a.left -= step; budget -= step;
    if (a.kind === 'great' && a.trail > EPS) { // the trail: a strike each `every` tiles flown, while its distance lasts
      a.acc += step; const T = M.full.trail;
      while (a.acc + EPS >= T.every && a.trail > EPS) { a.acc -= T.every; a.trail = Math.max(0, a.trail - T.every); pulse(k, a.x, a.y, T.fall, a.power, a.origin); }
    }
    touch(g, k, a, now); if (!a.on) return;
    if ((a.kind === 'great' || a.kind === 'spiral') && reached(g, a)) { if (a.kind === 'spiral') { a.stopped = true; a.drill = -1; } finish(g, k, a, now); return; }
    if (a.kind === 'side' && a.u >= 1 - EPS) { finish(g, k, a, now); return; }
  }
  if (a.on && a.left <= EPS) finish(g, k, a, now);
}
function rain(g, k, a) {
  let q = k.rains.find((q) => !q.on) || null; if (!q) { q = k.rains[0]; for (const r of k.rains) if (r.life < q.life) q = r; } // the oldest gives way
  Object.assign(q, { on: true, x: a.tx, y: a.ty, r: M.medium.radius, life: M.medium.life * relicStatusDuration(g.save) /* the Timemaster's Garb: a ground field, once as it is laid */, tick: 0, power: a.power, share: M.medium.share, origin: a.origin, wait: 0, k: k.seq++ });
}
// One rain strike (a field's tick, a trail strike) on every foe within `r`: a foe is struck at most once each rain.gap
// whatever the overlaps; a marked foe struck bleeds.
function rainStrike(g, k, x, y, r, power, share, now, origin) {
  for (const e of g.enemies || []) {
    if (!strikable(g, e) || Math.hypot(fx(e) - x, fy(e) - y) > r + bodyPad(e)) continue;
    if (e.illusion) { blow(g, power, e, share, now, 'rain', origin, x, y); continue; } // breaks; no rain clock
    const last = k.lastRain.get(e); if (last !== undefined && now - last < M.rain.gap * 1000 - EPS) continue;
    const marked = greatbowMarked(g, e), actual = blow(g, power, e, share, now, 'rain', origin, x, y);
    if (actual > 0) { k.lastRain.set(e, now); if (marked) bleedFoe(g, e, power * M.bleed.share); }
  }
}
// `stretch` (relic-armor.ts relicStatusDuration: the Timemaster's Garb, 1 without it): a patch burns its life x stretch, once (a merge renews it to that).
function fire(k, x, y, power, stretch = 1) {
  const F = M.fire; for (const q of k.fires) if (q.on && Math.hypot(q.x - x, q.y - y) <= F.merge) { q.life = q.max; q.power = Math.max(q.power, power); return q; } // merged: renewed
  let q = k.fires.find((q) => !q.on) || null; if (!q) { q = k.fires[0]; for (const f of k.fires) if (f.life < q.life) q = f; }
  q.on = true; q.x = x; q.y = y; q.r = F.radius; q.life = q.max = F.life * stretch; q.tick = 0; q.power = power; q.hits.length = 0; return q;
}
function tickFire(g, k, q, dt, now) {
  const F = M.fire; q.life -= dt; if (q.life <= 0) { q.on = false; return; }
  q.tick += dt; if (q.tick + EPS < F.tick) return; q.tick -= F.tick;
  for (const e of g.enemies || []) {
    if (!strikable(g, e) || Math.hypot(fx(e) - q.x, fy(e) - q.y) > q.r + bodyPad(e)) continue;
    if (e.illusion) { blow(g, q.power, e, F.share, now, 'fire', 'direct', q.x, q.y); continue; } // breaks; takes no hit slot
    const id = String(e.id); let i = -1; for (let j = 0; j < q.hits.length; j++) if (q.hits[j] === id) { i = j; break; }
    if (i < 0) { if (q.hits.length >= P.hits) continue; i = q.hits.length; q.hits.push(id); q.n[i] = 0; }
    if (q.n[i] >= F.cap) continue;
    const last = k.lastFire.get(e); if (last !== undefined && now - last < F.gap * 1000 - EPS) continue;
    if (blow(g, q.power, e, F.share * relicStatusDamage(g.save) /* the Garb: a ground field's damage over time */, now, 'fire', 'direct', q.x, q.y) > 0) { q.n[i]++; k.lastFire.set(e, now); ignite(g, e, q.power * F.burnShare, now); }
  }
}
// The game's own burning (e.glyphBurn, glyphs.ts tickGlyphStatus): renewed, never shortened or weakened.
function ignite(g, e, dps, now) {
  if (typeof g.greatbowIgnite === 'function') { g.greatbowIgnite(e, dps, M.fire.burn, now); return; }
  const b = e.glyphBurn; e.glyphBurn = { until: Math.max(b?.until || 0, now + M.fire.burn * 1000), dps: Math.max(b?.dps || 0, Math.max(1, Math.round(dps))), tick: b?.tick || 0 };
}
export function tickGreatbow(g, dt, now = 0, input = null) {
  const k = g.greatbow; if (!k) return; if (k.where !== where(g)) cleanArea(g, k);
  if (!(g.player?.hp > 0)) { cleanArea(g, k); return; }
  const t = clamp(dt, 0, 1);
  if (!input?.held?.('attack')) k.releaseLatch = false;
  if ((!active(g) || g.greatbowBlocked?.(now)) && (k.hold || k.buffer)) { k.hold = null; k.buffer = null; k.releaseLatch = true; } // a dodge, a stun, a swap: the draw is let down, nothing loosed
  const steps = Math.max(1, Math.min(P.substeps, Math.ceil(t / .04))), step = t / steps;
  for (let i = 0; i < steps; i++) {
    const tNow = now - (t - step * (i + 1)) * 1000;
    k.ready = Math.max(0, k.ready - step);
    const admitted = tickBuffer(g, k, step, tNow, input); if (!admitted) tickHold(g, k, step, tNow, input);
    for (const q of k.queue) if (q.on) { q.wait -= step; if (q.wait > EPS) continue; q.on = false;
      if (q.kind === 'tap') volley(g, k, tNow, q.x, q.y, q.dx, q.dy, q.power, 'echo', q.share); else lightShot(g, k, q.x, q.y, q.dx, q.dy, q.power, 'echo', q.share); }
    for (const a of k.arrows) if (a.on) stepArrow(g, k, a, step, tNow);
    for (const q of k.pulses) if (q.on) { q.wait -= step; if (q.wait > EPS) continue; q.on = false;
      rainStrike(g, k, q.x, q.y, M.full.trail.radius, q.power, q.share, tNow, q.origin); if (q.fire) fire(k, q.x, q.y, q.power, relicStatusDuration(g.save)); flash(k, 'land', q.x, q.y, M.full.trail.radius); }
    for (const r of k.rains) if (r.on) { r.life -= step; r.tick += step;
      while (r.tick + EPS >= M.medium.tick && r.on) { r.tick -= M.medium.tick; rainStrike(g, k, r.x, r.y, r.r, r.power, r.share * relicStatusDamage(g.save) /* the Garb: a ground field's damage over time */, tNow, r.origin);
        for (let j = 0; j < M.medium.drops; j++) { const n = r.k * 977 + Math.round(r.life * 1000) + j * 131, a = h32(n) * Math.PI * 2, d = Math.sqrt(h32(n + 7)) * r.r; drop(k, r.x + Math.cos(a) * d, r.y + Math.sin(a) * d, M.medium.dropFall, 'rain'); } }
      if (r.life <= 0) r.on = false; }
    for (const q of k.fires) if (q.on) tickFire(g, k, q, step, tNow);
    for (const m of k.marks) if (m.on) { m.left -= step; m.cd = Math.max(0, m.cd - step); if (m.left <= 0) { m.on = false; m.foe = null; continue; }
      const e = m.foe && String(m.foe.id) === m.id ? m.foe : (m.foe = foeById(g, m.id)); if (!e || e.dead || !(e.hp > 0)) { m.on = false; m.foe = null; } }
    for (const b of k.bleeds) if (b.on) { b.left -= step; b.tick += step;
      const e = b.foe && String(b.foe.id) === b.id ? b.foe : (b.foe = foeById(g, b.id)); if (!e || e.dead || !(e.hp > 0)) { b.on = false; b.foe = null; continue; }
      while (b.tick + EPS >= M.bleed.tick && b.on) { b.tick -= M.bleed.tick; blow(g, 1, e, b.amount * relicStatusDamage(g.save) /* the Timemaster's Garb */, tNow, 'bleed', 'direct'); if (e.dead) b.on = false; }
      if (b.left <= 0) { b.on = false; b.foe = null; } }
    for (const q of k.drops) if (q.on) { q.t += step / q.fall; if (q.t >= 1) q.on = false; }
    for (const q of k.flashes) if (q.on) { q.life -= step; if (q.life <= 0) q.on = false; }
  }
}
// The HUD's line: the draw's tier while held, else how many foes are marked.
export function greatbowHud(g) {
  const k = g?.greatbow, h = k?.hold, t = h?.times;
  const charge = h ? clamp((h.elapsed - t.grace) / t.full, 0, 1) : 0, tier = h ? greatbowTier(h.elapsed, t) : null;
  let marked = 0; if (k) for (const m of k.marks) if (m.on && m.left > 0) marked++;
  return { holding: !!h, buffered: !!k?.buffer, charge, tier, marked, ready: k ? k.ready : 0 };
}

// ---------------------------------------------------------------- exact resume (playerRuntime.greatbow)
const r3 = (v) => Math.round(finite(v) * 1000) / 1000;
export function savedGreatbow(g) {
  const k = g.greatbow; if (!k) return null; if (k.opaque) return structuredClone(k.opaque);
  const arrows = [], rains = [], pulses = [], fires = [], marks = [], bleeds = [], queue = [];
  for (const a of k.arrows) if (a.on) arrows.push({ kind: a.kind, origin: a.origin, x: r3(a.x), y: r3(a.y), dx: r3(a.dx), dy: r3(a.dy), speed: r3(a.speed), left: r3(a.left), radius: r3(a.radius), share: r3(a.share), power: r3(a.power),
    proc: a.proc, mark: a.mark, pierce: a.pierce, stopId: a.stopId, tx: r3(a.tx), ty: r3(a.ty), sx: r3(a.sx), sy: r3(a.sy), w: r3(a.w), u: r3(a.u), len: r3(a.len), ox: r3(a.ox), oy: r3(a.oy), ang: r3(a.ang), age: r3(a.age),
    trail: r3(a.trail), acc: r3(a.acc), drill: r3(a.drill), stopped: a.stopped === true, hits: a.hits.slice(), n: Array.from(a.n.subarray(0, a.hits.length)), at: Array.from(a.at.subarray(0, a.hits.length)).map(r3) });
  for (const r of k.rains) if (r.on) rains.push({ x: r3(r.x), y: r3(r.y), r: r3(r.r), life: r3(r.life), tick: r3(r.tick), power: r3(r.power), share: r3(r.share), origin: r.origin, k: r.k });
  for (const q of k.pulses) if (q.on) pulses.push({ x: r3(q.x), y: r3(q.y), wait: r3(q.wait), power: r3(q.power), share: r3(q.share), origin: q.origin, fire: q.fire });
  for (const q of k.fires) if (q.on) fires.push({ x: r3(q.x), y: r3(q.y), r: r3(q.r), life: r3(q.life), max: r3(q.max), tick: r3(q.tick), power: r3(q.power), hits: q.hits.slice(), n: Array.from(q.n.subarray(0, q.hits.length)) });
  for (const m of k.marks) if (m.on) marks.push({ id: m.id, left: r3(m.left), cd: r3(m.cd), gen: m.gen });
  for (const b of k.bleeds) if (b.on) bleeds.push({ id: b.id, left: r3(b.left), tick: r3(b.tick), amount: r3(b.amount) });
  for (const q of k.queue) if (q.on) queue.push({ wait: r3(q.wait), kind: q.kind, x: r3(q.x), y: r3(q.y), dx: r3(q.dx), dy: r3(q.dy), power: r3(q.power), share: r3(q.share) });
  const h = k.hold ? { elapsed: r3(k.hold.elapsed), dir: k.hold.dir ? { x: r3(k.hold.dir.x), y: r3(k.hold.dir.y) } : null, times: { ...k.hold.times }, power: r3(k.hold.power) } : null;
  return { ...(k.extra || {}), v: 1, where: k.where, seq: k.seq, ready: r3(k.ready), hold: h, arrows, rains, pulses, fires, marks, bleeds, queue };
}
const KINDS = new Set(['tap', 'light', 'sky', 'great', 'side', 'spiral']), ORIGINS = new Set(['direct', 'echo']);
const strs = (list, n) => (Array.isArray(list) ? list : []).filter((s) => typeof s === 'string' && s.length <= 160).slice(0, n);
export function restoreGreatbow(g, raw) {
  if (!plain(raw) && !g.greatbow) return null;
  const k = greatbowState(g); cleanArea(g, k); k.opaque = null; k.extra = null; k.releaseLatch = false;
  if (plain(raw) && Number.isInteger(raw.v) && raw.v > 1) { k.opaque = structuredClone(raw); return k; } // a newer record kept as it is
  if (!plain(raw) || raw.v !== 1) return k;
  const known = new Set(['v', 'where', 'seq', 'ready', 'hold', 'arrows', 'rains', 'pulses', 'fires', 'marks', 'bleeds', 'queue']);
  k.extra = Object.fromEntries(Object.entries(raw).filter(([key]) => !known.has(key)));
  k.seq = Math.floor(clamp(raw.seq, 0, 1e9)); k.ready = clamp(raw.ready, 0, 5);
  if (raw.where !== where(g) || !(g.player?.hp > 0)) return k; // another area: nothing it left resumes
  const T = times(g);
  if (plain(raw.hold)) { const d = plain(raw.hold.dir) && Number.isFinite(raw.hold.dir.x + raw.hold.dir.y) ? { x: raw.hold.dir.x, y: raw.hold.dir.y } : null;
    // a held draw resumes as let go: the button is up after a reload, so it looses the tier it had reached (never more)
    k.hold = { action: 'attack', elapsed: clamp(raw.hold.elapsed, 0, T.grace + T.full + T.overdraw), released: true, dir: d, times: T, power: clamp(raw.hold.power, 0, 1e9, 1) }; }
  const num = (v, lo, hi, f = lo) => clamp(v, lo, hi, f);
  for (const [i, r] of (Array.isArray(raw.arrows) ? raw.arrows : []).slice(0, P.arrows).entries()) {
    if (!plain(r) || !KINDS.has(r.kind) || ![r.x, r.y, r.dx, r.dy].every(Number.isFinite)) continue; const a = k.arrows[i], hits = strs(r.hits, P.hits);
    Object.assign(a, { on: true, kind: r.kind, origin: ORIGINS.has(r.origin) ? r.origin : 'echo', x: r.x, y: r.y, dx: unitX(r.dx, r.dy), dy: unitY(r.dx, r.dy), speed: num(r.speed, 0, 40), left: num(r.left, 0, 40), radius: num(r.radius, 0, 2),
      share: num(r.share, 0, 10), power: num(r.power, 0, 1e9), proc: r.proc === true, mark: r.mark === true, pierce: r.pierce === true, stopId: typeof r.stopId === 'string' ? r.stopId.slice(0, 160) : '',
      tx: finite(r.tx, r.x), ty: finite(r.ty, r.y), sx: finite(r.sx, r.x), sy: finite(r.sy, r.y), w: sideWidthOf(r), u: num(r.u, 0, 1), len: num(r.len, .5, 80, 1), ox: finite(r.ox, r.x), oy: finite(r.oy, r.y),
      ang: finite(r.ang), age: num(r.age, 0, 30), trail: num(r.trail, 0, M.full.trail.distance), acc: num(r.acc, 0, M.full.trail.every), drill: num(r.drill, -1, M.awakened.drill, -1), stopped: r.stopped === true });
    a.hits.length = 0; for (const [j, id] of hits.entries()) { a.hits.push(id); a.n[j] = Math.floor(num(r.n?.[j], 0, M.awakened.cap)); a.at[j] = num(r.at?.[j], -1, 30, -1); }
  }
  for (const [i, r] of (Array.isArray(raw.rains) ? raw.rains : []).slice(0, P.rains).entries()) { if (!plain(r) || ![r.x, r.y].every(Number.isFinite)) continue;
    Object.assign(k.rains[i], { on: true, x: r.x, y: r.y, r: num(r.r, 0, M.medium.radius), life: num(r.life, 0, M.medium.life * RELIC_STATUS_STRETCH_MAX), tick: num(r.tick, 0, M.medium.tick), power: num(r.power, 0, 1e9), share: num(r.share, 0, 10), origin: ORIGINS.has(r.origin) ? r.origin : 'echo', k: Math.floor(num(r.k, 0, 1e9)) }); }
  for (const [i, r] of (Array.isArray(raw.pulses) ? raw.pulses : []).slice(0, P.pulses).entries()) { if (!plain(r) || ![r.x, r.y].every(Number.isFinite)) continue;
    Object.assign(k.pulses[i], { on: true, x: r.x, y: r.y, wait: num(r.wait, 0, 5), power: num(r.power, 0, 1e9), share: num(r.share, 0, 10), origin: ORIGINS.has(r.origin) ? r.origin : 'echo', fire: r.fire !== false }); }
  for (const [i, r] of (Array.isArray(raw.fires) ? raw.fires : []).slice(0, P.fires).entries()) { if (!plain(r) || ![r.x, r.y].every(Number.isFinite)) continue; const q = k.fires[i], hits = strs(r.hits, P.hits);
    Object.assign(q, { on: true, x: r.x, y: r.y, r: num(r.r, 0, M.fire.radius), life: num(r.life, 0, M.fire.life * RELIC_STATUS_STRETCH_MAX), max: num(r.max, 0, M.fire.life * RELIC_STATUS_STRETCH_MAX, M.fire.life), tick: num(r.tick, 0, M.fire.tick), power: num(r.power, 0, 1e9) });
    q.hits.length = 0; for (const [j, id] of hits.entries()) { q.hits.push(id); q.n[j] = Math.floor(num(r.n?.[j], 0, M.fire.cap)); } }
  for (const [i, r] of (Array.isArray(raw.marks) ? raw.marks : []).slice(0, P.marks).entries()) { if (!plain(r) || typeof r.id !== 'string' || r.id.length > 160) continue;
    Object.assign(k.marks[i], { on: true, id: r.id, left: num(r.left, 0, M.mark.seconds * RELIC_STATUS_STRETCH_MAX) /* a Garb-stretched mark keeps its time */, cd: num(r.cd, 0, M.predator.cooldown), gen: Math.floor(num(r.gen, 0, M.predator.generations)), foe: null }); }
  for (const [i, r] of (Array.isArray(raw.bleeds) ? raw.bleeds : []).slice(0, P.bleeds).entries()) { if (!plain(r) || typeof r.id !== 'string' || r.id.length > 160) continue;
    Object.assign(k.bleeds[i], { on: true, id: r.id, left: num(r.left, 0, M.bleed.seconds * RELIC_STATUS_STRETCH_MAX), tick: num(r.tick, 0, M.bleed.tick), amount: num(r.amount, 0, 1e9), foe: null }); }
  for (const [i, r] of (Array.isArray(raw.queue) ? raw.queue : []).slice(0, P.queue).entries()) { if (!plain(r) || ![r.x, r.y, r.dx, r.dy].every(Number.isFinite)) continue;
    Object.assign(k.queue[i], { on: true, wait: num(r.wait, 0, 5), kind: r.kind === 'light' ? 'light' : 'tap', x: r.x, y: r.y, dx: unitX(r.dx, r.dy), dy: unitY(r.dx, r.dy), power: num(r.power, 0, 1e9), share: num(r.share, 0, 10) }); }
  return k;
}
