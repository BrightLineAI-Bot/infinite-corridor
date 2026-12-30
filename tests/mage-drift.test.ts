// Mage Master with Drift Field (Tim, 2026-12-27; mage-master.ts MAGE_MASTER.drift, mageDrift): with the Transit Lattice's Drift
// Field passive, a dodge brings the black mages along in formation, each keeping its offset from the Wayfarer as the dodge began.
// Tim, 2026-12-30 changed this (tests/drift-mages.test.ts): they now move with her walking too, hover over walls rather than
// stopping at them, and keep following after a dodge; the edits below are marked. Only their places change
// (casting, cooldowns, targets, lifetimes, shots in flight are as ever). Integration tests on a full Game, as mage-master.test.ts.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { ensureLattice } from '../src/transit-lattice.ts';
import { MAGE_MASTER, mageRelease, mageDrift, savedMageMaster, restoreMageMaster } from '../src/mage-master.ts';
import { FIELD_PASSIVES } from '../src/lattice-fields.ts';

const M = MAGE_MASTER, DT = .02, LATE = M.bands.full + .5;
const WITH = ['field:mage-master', 'field:transpose', 'field:drift-field'], WITHOUT = ['field:mage-master', 'field:transpose'];
function arena(passives = WITH, foes: any[] = [], walls: number[][] = []) {
  const s: any = freshSave(); s.seed = 'MAGE-DRIFT'; s.level = 15;
  s.equipment.primary = { id: 'primary-sb-test', name: 'Salvage Blade', slot: 'primary', power: 10, property: 'steady', tier: 'rare', affixes: [] };
  s.perception.aperture = 3255; s.farArray = { listeners: 1 }; ensureLattice(s); s.lattice.passives = passives; s.mageMeter.pips = 3;
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false })) };
  for (const [x, y] of walls) g.map.tiles[y * 32 + x].blocked = true;
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', invulnerableUntil: 1e15 }); s.lastAim = { x: 1, y: 0 };
  g.enemies = foes.map(([fx, fy]: any, i: number) => Object.assign(createCombatant('ashling', fx, fy), { id: `foe-${i}`, hp: 1e9, maxHp: 1e9, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [] }));
  return { s, g, clock: { t: 1000 } };
}
const IDLE = { state: { x: 0, y: 0 }, consume: () => false, held: () => false };
function frame(g: any, clock: any, input: any = IDLE) { g.player.invulnerableUntil = clock.t + 1e6; g.update(DT, input, clock.t); clock.t += DT * 1000; }
const idle = (g: any, clock: any, seconds: number) => { for (let i = 0; i < Math.round(seconds / DT); i++) frame(g, clock); };
const walk = (g: any, clock: any, x: number, y: number, seconds: number) => { const inp = { state: { x, y }, consume: () => false, held: () => false }; for (let i = 0; i < Math.round(seconds / DT); i++) frame(g, clock, inp); };
// One dodge toward (x, y), then frames until she has landed (and a little past).
function dodge(g: any, clock: any, x: number, y: number) { frame(g, clock, { state: { x, y }, consume: (k: string) => k === 'dodge', held: () => false }); idle(g, clock, .8); }
function summonAt(g: any, clock: any, x: number, y: number) { const at = { x: g.player.x, y: g.player.y }; Object.assign(g.player, { x, y }); g.save.mageMeter.pips = Math.max(1, g.save.mageMeter.pips); assert.equal(mageRelease(g, clock.t, LATE), true); Object.assign(g.player, at); return g.mageMaster.mages.filter((m: any) => m.on).sort((a: any, b: any) => b.seq - a.seq)[0]; }
const her = (g: any) => ({ x: g.player.x + .5, y: g.player.y + .45 });
const offset = (g: any, m: any) => { const p = her(g); return { x: m.x - p.x, y: m.y - p.y }; };
const near = (a: number, b: number, eps = .02) => Math.abs(a - b) <= eps;

test('the table: Drift Field\'s radius in MAGE_MASTER, and both texts', () => {
  assert.ok(Object.isFrozen(M.drift)); assert.equal(M.drift.radius, FIELD_PASSIVES['drift-field'].reach, 'the formation reaches as far as the field drags');
  assert.match(FIELD_PASSIVES['drift-field'].text, /With Mage Master, your mages move with you/); // Tim 2026-12-30: walking or dodging (was: a dodge brings your mages along)
});

// Tim 2026-12-30: walking no longer leaves them put; each keeps its offset (its formation slot from the summon) walking and dodging.
test('walking and dodging: each mage keeps its own offset from her (was: walking left them put)', () => {
  const { g, clock } = arena(); idle(g, clock, .1);
  const a = summonAt(g, clock, 8, 10), b = summonAt(g, clock, 10, 12); idle(g, clock, 1);
  const oa = offset(g, a), ob = offset(g, b);
  walk(g, clock, 1, 0, .6); idle(g, clock, .4); assert.ok(g.player.x > 10.5, 'she walked');
  for (const [m, o] of [[a, oa], [b, ob]] as any) { const now = offset(g, m); assert.ok(near(now.x, o.x) && near(now.y, o.y), 'walking: kept its offset'); }
  const start = { ...her(g) }; dodge(g, clock, 0, -1); idle(g, clock, .3); const end = her(g);
  assert.ok(Math.hypot(end.x - start.x, end.y - start.y) > 1, 'she dodged');
  for (const [m, o] of [[a, oa], [b, ob]] as any) { const now = offset(g, m); assert.ok(near(now.x, o.x) && near(now.y, o.y), `kept its offset (${now.x.toFixed(2)},${now.y.toFixed(2)} vs ${o.x.toFixed(2)},${o.y.toFixed(2)})`); }
  for (const m of g.mageMaster.mages) if (m.on) assert.equal(m.drift, true, 'still following once she has landed');
});

test('without Drift Field a dodge leaves the mages where they stand', () => {
  const { g, clock } = arena(WITHOUT); idle(g, clock, .1); const a = summonAt(g, clock, 8, 10); idle(g, clock, .1);
  const x = a.x, y = a.y; dodge(g, clock, 0, -1); assert.ok(g.player.y < 9.5, 'she dodged'); assert.deepEqual([a.x, a.y], [x, y]);
});

// Tim 2026-12-30: "pick the gentler option: keep following, and never get stuck" (was: it held its last good spot short of the wall).
test('a wall: the mage hovers over it and keeps following, never stuck', () => {
  const walls = [[11, 13], [12, 13], [13, 13], [14, 13]];
  const { g, clock } = arena(WITH, [], walls); idle(g, clock, .1); const m = summonAt(g, clock, 10, 13); m.ox = 0; m.oy = 3; idle(g, clock, .5); // 3 tiles below her
  assert.equal(g.mageFooting(10.5, 13.45), true); assert.equal(g.mageFooting(12.5, 13.45), false, 'the wall is no footing');
  frame(g, clock, { state: { x: 1, y: 0 }, consume: (k: string) => k === 'dodge', held: () => false }); idle(g, clock, .8);
  assert.ok(g.player.x > 11, 'she dodged past the wall\'s start'); const p = her(g);
  assert.ok(near(m.x, p.x) && near(m.y, p.y + 3), `it kept its place, over the wall (${m.x.toFixed(2)},${m.y.toFixed(2)})`);
  // lethal ground is no footing either (mageFooting stays for other callers)
  g.map.tiles[10 * 32 + 20].kind = 'lava'; assert.equal(g.mageFooting(20.5, 10.45), false);
});

test('a dodge changes nothing but their places: the shots, their rate, a shot in flight, the cast pose and the lifetimes', () => {
  const foes = [[14, 6], [6, 14]];
  function run(dodging: boolean) {
    const { g, clock } = arena(WITH, foes); idle(g, clock, .1); summonAt(g, clock, 10, 10); summonAt(g, clock, 11, 10);
    const stats = g.mageMaster.stats, from = stats.orbs; let dir = 1, midCast = 0, flying = 0, moved = 0;
    for (let i = 0; i < Math.round(8 / DT); i++) {
      if (dodging && i % 40 === 20) {
        const ms = g.mageMaster.mages.filter((m: any) => m.on), before = ms.map((m: any) => ({ cool: m.cool, cast: m.cast, left: m.left, age: m.age, seq: m.seq, y: m.y })), orbs = g.mageMaster.orbs.filter((o: any) => o.on), ox = orbs.map((o: any) => o.x);
        if (ms.some((m: any) => m.cast > 0)) midCast++;
        mageDrift(g, clock.t, clock.t); // the dodge's start, as game.ts calls it, then the dodge itself
        ms.forEach((m: any, j: number) => { assert.deepEqual({ cool: m.cool, cast: m.cast, left: m.left, age: m.age, seq: m.seq, y: m.y }, before[j], 'drift touches no timer'); });
        frame(g, clock, { state: { x: 0, y: dir }, consume: (k: string) => k === 'dodge', held: () => false }); dir = -dir;
        for (let k = 0; k < 20; k++, i++) frame(g, clock); if (ms.some((m: any, j: number) => m.on && Math.abs(m.y - before[j].y) > .5)) moved++; // she has landed
        orbs.forEach((o: any, j: number) => { if (o.on || o.x !== ox[j]) flying++; }); // a shot in flight flew on (or landed), never cancelled where it stood
        continue;
      }
      frame(g, clock);
    }
    return { orbs: stats.orbs - from, hits: stats.orbHits, midCast, flying, moved, mages: g.mageMaster.mages.filter((m: any) => m.on).length };
  }
  const still = run(false), moving = run(true);
  assert.ok(still.orbs > 10, `the mages fired (${still.orbs})`);
  assert.ok(Math.abs(moving.orbs - still.orbs) <= 2, `the same rate: ${moving.orbs} with dodges vs ${still.orbs} without`);
  assert.equal(moving.mages, still.mages, 'the same lifetimes');
  assert.ok(moving.moved >= 5, 'the dodges moved them');
  assert.ok(moving.midCast > 0, 'some dodges came mid-cast'); assert.ok(moving.flying > 0, 'shots in flight at a dodge flew on');
});

test('a mage past the drift radius takes its standard formation slot (2026-12-27); pause and resume keep it', () => {
  const { g, clock } = arena(); idle(g, clock, .1); const a = summonAt(g, clock, 10, 10); idle(g, clock, .1);
  Object.assign(a, { x: 10.5 + 9, y: 10.45, drift: false }); mageDrift(g, clock.t, clock.t + 200); // Tim 2026-12-30: a summon now takes its slot at once; drift false stands for a mage out before the field was set
  const F = M.drift.formation, slot = F.start + 0 * F.step;
  assert.ok(near(a.ox, Math.cos(slot) * F.ring, 1e-9) && near(a.oy, Math.sin(slot) * F.ring, 1e-9), `pulled into its formation slot (${a.ox}, ${a.oy})`);
  // a pause mid-dodge: no update time passes, so nothing moves; the next frames carry on
  const x = a.x; assert.equal(a.drift, true); assert.equal(a.x, x);
  frame(g, clock); assert.ok(near(a.x - her(g).x, Math.cos(slot) * F.ring) && near(a.y - her(g).y, Math.sin(slot) * F.ring), 'it takes its formation place');
  idle(g, clock, .3); assert.equal(a.drift, true); // Tim 2026-12-30: it keeps following (was: false once she landed)
  // a reload: the mages come back where they stood, nothing drifting
  mageDrift(g, clock.t, clock.t + 200); const rec = JSON.parse(JSON.stringify(savedMageMaster(g)));
  assert.ok(restoreMageMaster(g, rec)); for (const m of g.mageMaster.mages) if (m.on) assert.equal(m.drift, true); // Tim 2026-12-30: the saved offset (additive) resumes following (was: nothing drifting)
});

test('60 s of dodging with Drift Field: no NaN, the pools stay bounded', () => {
  const { g, clock } = arena(WITH, [[16, 10], [4, 10]]); idle(g, clock, .1);
  for (let i = 0; i < 4; i++) summonAt(g, clock, 8 + i, 10);
  const lens = [g.mageMaster.mages.length, g.mageMaster.orbs.length];
  for (let i = 0; i < Math.round(60 / DT); i++) {
    const dodgeNow = i % 25 === 0, dir = (i / 25) % 4 | 0, d = [[1, 0], [0, 1], [-1, 0], [0, -1]][dir];
    frame(g, clock, dodgeNow ? { state: { x: d[0], y: d[1] }, consume: (k: string) => k === 'dodge', held: () => false } : IDLE);
    if (i % 500 === 0) { g.save.mageMeter.pips = 3; summonAt(g, clock, g.player.x, g.player.y); }
    for (const m of g.mageMaster.mages) if (m.on) assert.ok(Number.isFinite(m.x) && Number.isFinite(m.y) && Number.isFinite(m.ox) && Number.isFinite(m.oy));
  }
  assert.deepEqual([g.mageMaster.mages.length, g.mageMaster.orbs.length], lens); assert.ok(g.mageMaster.mages.filter((m: any) => m.on).length <= M.mages.cap);
});

test('within the radius a mage keeps its own place; far ones close up in distinct slots', () => {
  const { g, clock } = arena(); idle(g, clock, .1); const a = summonAt(g, clock, 10, 10); idle(g, clock, .1);
  Object.assign(a, { x: 10.5 + 3, y: 10.45 + 1, drift: false }); mageDrift(g, clock.t, clock.t + 200); // Tim 2026-12-30: a summon now takes its slot at once; drift false stands for a mage out before the field was set assert.ok(near(a.ox, 3, .2) && near(a.oy, 1, .2), 'near: its own offset');
  const F = M.drift.formation, slots = [0, 1, 2].map((k) => F.start + k * F.step);
  assert.ok(new Set(slots.map((t) => `${Math.cos(t).toFixed(3)},${Math.sin(t).toFixed(3)}`)).size === 3, 'three distinct slots'); assert.ok(F.ring < M.drift.radius);
});
