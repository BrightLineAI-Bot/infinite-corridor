// The Greatbow's rules (greatbow.ts) on a bare arena: the press and its tiers, Hunter's Mark, the rain and its bleeding, the
// full draw's great arrows, trail and side arrows, the awakened spirals, Predator's Eye and the pools' bounds.
import test from 'node:test';
import assert from 'node:assert/strict';
import { GREATBOW as M, greatbowState, greatbowPress, tickGreatbow, greatbowMarked, greatbowMarkBonus, greatbowRangedSource, greatbowBleeding,
  greatbowSpread, markFoe, greatbowTier, greatbowHud, clearGreatbow, greatbowMoveScale } from '../src/greatbow.ts';

function arena(o: any = {}) {
  const g: any = { save: { equipment: { primary: { id: M.key, name: M.name, awakened: o.awake ? { resonance: 'wildfire', version: 1 } : null } }, activeWeaponSlot: 'primary' },
    player: { x: 0, y: -.45, hp: 100 }, enemies: [], area: 'test', map: { levelId: 'root' }, time: 1000, hits: [], visuals: [], wall: Infinity, predator: !!o.predator,
    greatbowPower: () => 100, greatbowCooldownScale: () => 1, greatbowChargeScale: () => 1, greatbowAim: (d: any) => d || { x: 1, y: 0 },
    greatbowOpen(x: number) { return x < this.wall; }, greatbowPredatorOn() { return this.predator; },
    greatbowBlow(e: any, n: number, now: number, c: any) { const a = Math.min(e.hp, n); e.hp -= a; this.hits.push({ id: e.id, n: a, ...c }); return a; },
    greatbowVisual(move: string) { this.visuals.push(move); }, areaId: () => 'one' };
  return g;
}
function foe(g: any, x: number, y = 0, extra: any = {}) { const e = { id: `e${g.enemies.length}`, x: x - .5, y: y - .45, hp: 1e6, ...extra }; g.enemies.push(e); return e; }
const step = (g: any, s: number, held = false, dt = 1 / 60) => { for (let t = 0; t < s - 1e-9; t += dt) { g.time += dt * 1000; tickGreatbow(g, dt, g.time, { held: (k: string) => held && k === 'attack' }); } };
const hold = (g: any, s: number) => { assert.equal(greatbowPress(g, g.time, { x: 1, y: 0 }, 'attack'), true); step(g, s, true); step(g, 1 / 60, false); };
const T = M.hold, LIGHT = T.grace + T.light + .03, MEDIUM = T.grace + T.medium + .03, FULL = T.grace + T.full + .03;
const dealt = (g: any, id?: string, kind?: string) => g.hits.filter((h: any) => (!id || h.id === id) && (!kind || h.kind === kind)).reduce((n: number, h: any) => n + h.n, 0);

test('tiers follow Moon Phase: grace, then light, medium and full after it', () => {
  const t = { grace: .12, light: .18, medium: .65, full: 1.3 };
  assert.equal(greatbowTier(.1, t), 'tap'); assert.equal(greatbowTier(.31, t), 'light'); assert.equal(greatbowTier(.8, t), 'medium'); assert.equal(greatbowTier(1.43, t), 'full');
  assert.deepEqual([M.hold.grace, M.hold.light, M.hold.medium, M.hold.full], [.12, .18, .65, 1.3]);
});
test('a tap looses a volley of three arrows in a tight fan; only the centre arrow carries procs', () => {
  const g = arena(); const e = foe(g, 4); greatbowPress(g, g.time, { x: 1, y: 0 }, 'attack'); step(g, .05, true); step(g, 1 / 60);
  assert.equal(g.visuals.at(-1), 'volley'); assert.equal(g.greatbow.arrows.filter((a: any) => a.on && a.kind === 'tap').length, M.tap.arrows);
  step(g, .6); const hits = g.hits.filter((h: any) => h.id === e.id); assert.ok(hits.length >= 1 && hits.length <= 3); assert.equal(hits.filter((h: any) => h.proc).length, 1);
  assert.equal(greatbowMarked(g, e), false, 'a volley lays no mark');
});
test('the light shot is one fast arrow that marks; the mark adds its bonus to the bow and to other ranged blows only', () => {
  const g = arena(); const e = foe(g, 5); hold(g, LIGHT); assert.equal(g.visuals.at(-1), 'light'); step(g, .5);
  assert.equal(greatbowMarked(g, e), true); assert.ok(M.mark.taken >= .2 && M.mark.taken <= .25);
  const first = g.hits.find((h: any) => h.id === e.id); assert.ok(Math.abs(first.n - 100 * M.light.share) < 1e-6, 'the marking arrow itself lands before the mark');
  g.hits.length = 0; step(g, M.light.cadence); greatbowPress(g, g.time, { x: 1, y: 0 }); step(g, .6);
  for (const h of g.hits) assert.ok(Math.abs(h.n - 100 * M.tap.share * (1 + M.mark.taken)) < 1e-6, 'a marked foe takes the bow\'s volley x (1 + taken)');
  // other sources (hit-cast-passives.ts passiveHit): a tool's blow and a shot gain it; melee, spells, reflects and the bow's own do not
  assert.equal(greatbowMarkBonus(g, e, { glyphHost: 'tool' }), M.mark.taken); assert.equal(greatbowMarkBonus(g, e, { speed: 9, glyphHost: 'melee' }), M.mark.taken);
  assert.equal(greatbowMarkBonus(g, e, { melee: true, glyphHost: 'melee' }), 0); assert.equal(greatbowMarkBonus(g, e, { speed: 9, glyphHost: 'spell' }), 0);
  assert.equal(greatbowMarkBonus(g, e, { aegisReflected: true, glyphHost: 'tool' }), 0); assert.equal(greatbowMarkBonus(g, e, { greatbow: true, ranged: true }), 0);
  assert.equal(greatbowRangedSource('melee'), false); assert.equal(greatbowMarkBonus(g, foe(g, 9, 3), { glyphHost: 'tool' }), 0, 'an unmarked foe gains nothing');
  step(g, M.mark.seconds + .1); assert.equal(greatbowMarked(g, e), false, 'the mark runs out');
});
test('medium: a sky arrow, then a rain round the target for its life; the rain makes marked foes bleed and leaves no fire', () => {
  const g = arena(); const a = foe(g, 5), b = foe(g, 5.6, .5); markFoe(g, a); hold(g, MEDIUM); assert.equal(g.visuals.at(-1), 'sky');
  assert.equal(g.greatbow.arrows.filter((q: any) => q.on && q.kind === 'sky').length, 1); assert.equal(g.greatbow.rains.filter((r: any) => r.on).length, 0);
  step(g, M.medium.up + .02); const r = g.greatbow.rains.find((q: any) => q.on); assert.ok(r); assert.ok(Math.hypot(r.x - 5, r.y) < 1e-6, 'it falls on the target');
  step(g, M.medium.life + .2); assert.equal(g.greatbow.rains.filter((q: any) => q.on).length, 0);
  const ticks = g.hits.filter((h: any) => h.kind === 'rain' && h.id === b.id).length; assert.ok(ticks >= M.medium.life / M.medium.tick - 1 && ticks <= M.medium.life / M.medium.tick + 1);
  assert.ok(dealt(g, a.id, 'rain') > dealt(g, b.id, 'rain') * (1 + M.mark.taken) - 1e-6, 'the marked foe takes the mark on the rain');
  assert.ok(dealt(g, a.id, 'bleed') > 0, 'the marked foe bleeds'); assert.equal(dealt(g, b.id, 'bleed'), 0, 'an unmarked foe does not');
  assert.equal(g.greatbow.fires.filter((q: any) => q.on).length, 0); assert.equal(dealt(g, undefined, 'fire'), 0, 'the area rain leaves no fire');
  const far = arena(); hold(far, MEDIUM); step(far, M.medium.up + .02); const q = far.greatbow.rains.find((x: any) => x.on); assert.ok(Math.abs(q.x - (.5 + M.medium.ahead)) < 1e-6, 'no target: it falls ahead along the aim');
});
test('full: the great arrow pierces and marks every foe in its line, stops at the target; the side arrows arc out and close on it', () => {
  const g = arena(); const near = foe(g, 2.5), mid = foe(g, 4.5), t = foe(g, 7), past = foe(g, 9); g.greatbowTarget = () => t;
  hold(g, FULL); assert.equal(g.visuals.at(-1), 'full'); const k = g.greatbow;
  assert.equal(k.arrows.filter((a: any) => a.on && a.kind === 'great').length, 1); assert.equal(k.arrows.filter((a: any) => a.on && a.kind === 'side').length, 2);
  let wide = 0; for (let i = 0; i < 60; i++) { step(g, 1 / 60); for (const a of k.arrows) if (a.on && a.kind === 'side') wide = Math.max(wide, Math.abs(a.y)); }
  assert.ok(wide > M.full.arc * .7, `the side arrows swing wide (${wide.toFixed(2)})`);
  step(g, 1.5);
  for (const e of [near, mid, t]) assert.equal(greatbowMarked(g, e), true, `${e.id} marked`);
  assert.equal(greatbowMarked(g, past), false, 'it stopped at the target'); assert.equal(dealt(g, past.id, 'hit') + dealt(g, past.id, 'proc'), 0);
  assert.ok(g.hits.filter((h: any) => h.id === t.id && (h.kind === 'hit' || h.kind === 'proc')).length >= 3, 'the target takes the great arrow and both side arrows');
});
test('the trail: near target, most of its rain falls on the target; far target, it falls on the ground between', () => {
  const pulses = (dist: number) => { const g = arena(); const t = foe(g, dist); g.greatbowTarget = () => t; hold(g, FULL); const at: number[] = [];
    for (let i = 0; i < 120; i++) { for (const q of g.greatbow.pulses) if (q.on && !q._seen) { q._seen = true; at.push(q.x); } step(g, 1 / 60); } return { at, t: dist }; };
  const near = pulses(2), far = pulses(9.5), n = Math.round(M.full.trail.distance / M.full.trail.every);
  assert.equal(near.at.length, n); assert.equal(far.at.length, n, 'the same trail either way');
  const onNear = near.at.filter((x) => Math.abs(x - near.t) < M.full.trail.radius + .3).length, onFar = far.at.filter((x) => Math.abs(x - far.t) < M.full.trail.radius + .3).length;
  assert.ok(onNear > n / 2, `near: ${onNear}/${n} fall on the target`); assert.equal(onFar, 0, 'far: the trail is spent on the ground between');
  assert.ok(Math.max(...far.at) <= .5 + .45 + M.full.trail.distance + .1);
});
test('fire: each trail strike leaves a patch; fire ticks hit marked and unmarked foes, set them burning, capped and bounded', () => {
  const g = arena(); const t = foe(g, 2.2), other = foe(g, 1.6, .3); g.greatbowTarget = () => t; hold(g, FULL); step(g, .8);
  const k = g.greatbow, live = k.fires.filter((q: any) => q.on); assert.ok(live.length >= 1, 'patches where the trail landed'); assert.ok(live.length <= M.pools.fires);
  for (const q of live) assert.ok(q.x > .5 && q.x < 3.5 && Math.abs(q.y) < 1, 'where the trail landed');
  step(g, M.fire.life + .5); assert.ok(dealt(g, other.id, 'fire') > 0, 'an unmarked foe in a patch burns'); assert.ok(dealt(g, t.id, 'fire') > 0);
  assert.ok((t as any).glyphBurn && (t as any).glyphBurn.dps >= 1, 'the game\'s own burning (e.glyphBurn)');
  const perFoe = g.hits.filter((h: any) => h.kind === 'fire' && h.id === other.id).length; assert.ok(perFoe <= M.fire.cap * Math.max(1, live.length), 'per-target cap per patch');
  const gaps = g.hits.filter((h: any) => h.kind === 'fire' && h.id === other.id).length; assert.ok(gaps <= Math.ceil((M.fire.life + 1) / M.fire.gap) + 1, 'one fire tick a foe per gap');
  assert.equal(k.fires.filter((q: any) => q.on).length, 0, 'patches burn out');
  assert.ok(dealt(g, t.id, 'bleed') > 0, 'the marked target struck by the trail bleeds');
});
test('the fire pool is fixed: merging near patches, the weakest replaced', () => {
  const g = arena(); const k = greatbowState(g);
  for (let i = 0; i < 40; i++) { const t = foe(g, 2 + (i % 8) * 1.1, Math.floor(i / 8) * 1.3); g.greatbowTarget = () => t; hold(g, FULL); step(g, M.full.cadence + .1); assert.ok(k.fires.length === M.pools.fires); }
  assert.ok(k.fires.filter((q: any) => q.on).length <= M.pools.fires); for (const q of k.fires) if (q.on) for (const p of k.fires) if (p !== q && p.on) assert.ok(Math.hypot(p.x - q.x, p.y - q.y) > M.fire.merge - 1e-6, 'near patches merged');
});
test('awakened: the side arrows spiral round the great arrow, hit on a tick rate with a per-target cap, and drill the target', () => {
  const g = arena({ awake: true }); const a = foe(g, 3), t = foe(g, 6); g.greatbowTarget = () => t; hold(g, FULL); const k = g.greatbow;
  assert.equal(k.arrows.filter((q: any) => q.on && q.kind === 'spiral').length, 2); assert.equal(k.arrows.filter((q: any) => q.on && q.kind === 'side').length, 0);
  let off = 0; for (let i = 0; i < 30; i++) { step(g, 1 / 60); for (const q of k.arrows) if (q.on && q.kind === 'spiral') off = Math.max(off, Math.hypot(q.x - q.ox, q.y - q.oy)); }
  assert.ok(off <= M.awakened.radius + 1e-6 && off > M.awakened.radius * .3, 'they turn round the line');
  step(g, 2); const ticks = (id: string) => g.hits.filter((h: any) => h.id === id && h.kind === 'tick').length;
  assert.ok(ticks(t.id) >= 2, 'the drill keeps striking the target'); assert.ok(ticks(t.id) <= 2 * M.awakened.cap && ticks(a.id) <= 2 * M.awakened.cap, 'never past the cap a foe');
  assert.equal(k.arrows.filter((q: any) => q.on).length, 0, 'all spent');
});
test('Predator\'s Eye spreads the mark to a foe hurt beside a marked one, bounded by radius, cooldown and steps', () => {
  const g = arena({ predator: true }); const a = foe(g, 4), b = foe(g, 4.5, 1), c = foe(g, 5, 2), d = foe(g, 5.5, 3), far = foe(g, 4, 9);
  markFoe(g, a); assert.equal(greatbowSpread(g, b), true); assert.equal(greatbowMarked(g, b), true);
  assert.equal(greatbowSpread(g, far), false, 'out of reach');
  assert.equal(greatbowSpread(g, c), true, 'b spreads (a is cooling down)'); assert.equal(greatbowSpread(g, d), false, `only ${M.predator.generations} steps from the arrow's mark`);
  const e = foe(g, 4.2, -.8); assert.equal(greatbowSpread(g, e), false, 'a and b are both cooling'); step(g, M.predator.cooldown + .02); assert.equal(greatbowSpread(g, e), true);
  const off = arena(); const x = foe(off, 4), y = foe(off, 4.5); markFoe(off, x); assert.equal(greatbowSpread(off, y), false, 'needs the passive');
  const pool = arena({ predator: true }); for (let i = 0; i < 60; i++) { const q = foe(pool, i % 10, Math.floor(i / 10)); markFoe(pool, q); } assert.equal(pool.greatbow.marks.length, M.pools.marks);
  assert.equal(pool.greatbow.marks.filter((m: any) => m.on).length, M.pools.marks);
});
test('holding fully drawn past the overdraw looses by itself; a dodge lets the draw down; moving slows while drawn', () => {
  const g = arena(); foe(g, 5); greatbowPress(g, g.time, { x: 1, y: 0 }, 'attack'); step(g, T.grace + T.light + .05, true);
  assert.equal(greatbowMoveScale(g), M.draw.moveScale); assert.equal(greatbowHud(g).holding, true);
  step(g, T.full + T.overdraw, true); assert.equal(g.visuals.at(-1), 'full'); assert.equal(g.greatbow.hold, null); assert.equal(greatbowMoveScale(g), 1);
  const before = g.visuals.length; step(g, 1, true); assert.equal(g.visuals.length, before, 'no second loose while still held');
  const d = arena(); greatbowPress(d, d.time, { x: 1, y: 0 }, 'attack'); step(d, .5, true); d.greatbowBlocked = () => true; step(d, .1, true); d.greatbowBlocked = () => false; step(d, .1);
  assert.equal(d.greatbow.hold, null); assert.ok(!d.visuals.includes('light') && !d.visuals.includes('medium'));
});
test('pools stay fixed and no NaN creeps in over a minute of mashing every tier with the cooldown wiped', () => {
  const g = arena({ awake: true, predator: true }); for (let i = 0; i < 12; i++) foe(g, 2 + (i % 6), (i % 3) - 1);
  const lens = () => ['arrows', 'rains', 'pulses', 'fires', 'marks', 'bleeds', 'drops', 'queue', 'flashes'].map((k) => g.greatbow[k].length);
  greatbowState(g); const sizes = lens(); g.greatbowEchoPlan = () => [{ delay: .25, share: .6 }, { delay: .5, share: .4 }];
  const tiers = [0, LIGHT, MEDIUM, FULL];
  for (let s = 0; s < 60; s += .5) { g.greatbow.ready = 0; const el = tiers[Math.floor(s * 2) % 4]; greatbowPress(g, g.time, { x: 1, y: (s % 3) - 1 }, 'attack'); step(g, Math.max(1 / 60, el), true, 1 / 30); step(g, .5 - Math.max(1 / 60, el) % .5, false, 1 / 30); }
  assert.deepEqual(lens(), sizes);
  for (const e of g.enemies) assert.ok(Number.isFinite(e.hp)); for (const h of g.hits) assert.ok(Number.isFinite(h.n) && h.n >= 0);
  for (const a of g.greatbow.arrows) for (const v of [a.x, a.y, a.ox, a.oy, a.left]) assert.ok(Number.isFinite(v));
  for (const a of g.greatbow.arrows) assert.ok(a.hits.length <= M.pools.hits); for (const q of g.greatbow.fires) assert.ok(q.hits.length <= M.pools.hits);
  clearGreatbow(g); assert.equal(['arrows', 'rains', 'pulses', 'fires', 'marks', 'bleeds'].some((k) => g.greatbow[k].some((q: any) => q.on)), false);
});
test('a bleed ticks on a marked foe for its time, refreshed not stacked', () => {
  const g = arena(); const e = foe(g, 4); markFoe(g, e); hold(g, MEDIUM); step(g, M.medium.up + .3);
  assert.equal(greatbowBleeding(g, e), true); assert.equal(g.greatbow.bleeds.filter((b: any) => b.on && b.id === e.id).length, 1);
  step(g, M.medium.life + M.bleed.seconds + .3); assert.equal(greatbowBleeding(g, e), false);
});
