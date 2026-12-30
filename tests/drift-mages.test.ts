// Mage Master's black mages under Drift Field (Tim, 2026-12-30: "That rule for the Drift Field orbs should not be in place... The
// mages shouldn't disappear. They should become fixed points around you. As you move, they move too; as you dodge, they move with
// you... They only pop in if they're a farther distance away", and "you can hold the charge while dodge bursting around").
// mage-master.ts MAGE_MASTER.drift (follow, snap), driftFollow; weapon-arts.ts through game.artDodgeHold (mageDriftHold).
// Integration tests on a full Game, as mage-drift.test.ts.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { ensureLattice } from '../src/transit-lattice.ts';
import { MAGE_MASTER, mageRelease, savedMageMaster, restoreMageMaster, mageDriftHold } from '../src/mage-master.ts';
import { WEAPON_ARTS } from '../src/weapon-arts.ts';

const M = MAGE_MASTER, D = M.drift, DT = .02, LATE = M.bands.full + .5, G = WEAPON_ARTS.hold.grace;
const WITH = ['field:mage-master', 'field:transpose', 'field:drift-field'], WITHOUT = ['field:mage-master', 'field:transpose'];
const WEAPONS: any = {
  blade: () => ({ id: 'primary-sb-test', name: 'Salvage Blade', slot: 'primary', power: 10, property: 'steady', tier: 'rare', affixes: [] }),
  cleaver: () => ({ id: 'primary-verge-cleaver', name: 'Verge Cleaver', slot: 'primary', power: 10, property: 'impact', tier: 'rare', affixes: [] }),
};
function arena(passives = WITH, foes: any[] = [], walls: number[][] = [], weapon = 'blade') {
  const s: any = freshSave(); s.seed = 'DRIFT-MAGES'; s.level = 15; s.equipment.primary = WEAPONS[weapon]();
  s.perception.aperture = 3255; s.farArray = { listeners: 1 }; ensureLattice(s); s.lattice.passives = passives; s.mageMeter.pips = 3;
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false })) };
  for (const [x, y] of walls) g.map.tiles[y * 32 + x].blocked = true;
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', invulnerableUntil: 1e15 }); s.lastAim = { x: 1, y: 0 };
  g.enemies = foes.map(([fx, fy]: any, i: number) => Object.assign(createCombatant('ashling', fx, fy), { id: `foe-${i}`, hp: 1e9, maxHp: 1e9, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [] }));
  return { s, g, clock: { t: 1000 } };
}
const input = (x = 0, y = 0, dodge = false, held = false) => { let d = dodge; return { state: { x, y }, consume: (k: string) => (k === 'dodge' && d ? (d = false, true) : false), held: (k: string) => held && k === 'attack' }; };
function frame(g: any, clock: any, inp: any = input()) { g.player.invulnerableUntil = clock.t + 1e6; g.update(DT, inp, clock.t); clock.t += DT * 1000; }
const idle = (g: any, clock: any, seconds: number, held = false) => { for (let i = 0; i < Math.round(seconds / DT); i++) frame(g, clock, input(0, 0, false, held)); };
const walk = (g: any, clock: any, x: number, y: number, seconds: number, each?: () => void) => { for (let i = 0; i < Math.round(seconds / DT); i++) { frame(g, clock, input(x, y)); each?.(); } };
// One dodge toward (x, y), then `after` s of frames (still holding Attack if `held`).
function dodge(g: any, clock: any, x: number, y: number, after = .6, held = false, each?: () => void) { frame(g, clock, input(x, y, true, held)); each?.(); for (let i = 0; i < Math.round(after / DT); i++) { frame(g, clock, input(0, 0, false, held)); each?.(); } }
function summonHere(g: any, clock: any) { g.save.mageMeter.pips = Math.max(1, g.save.mageMeter.pips); assert.equal(mageRelease(g, clock.t, LATE), true); return g.mageMaster.mages.filter((m: any) => m.on).sort((a: any, b: any) => b.seq - a.seq)[0]; }
const her = (g: any) => ({ x: g.player.x + .5, y: g.player.y + .45 });
const gap = (g: any, m: any) => { const p = her(g); return Math.hypot(p.x + m.ox - m.x, p.y + m.oy - m.y); };
const live = (g: any) => g.mageMaster.mages.filter((m: any) => m.on);
const popFlashes = (g: any) => g.mageMaster.flashes.filter((q: any) => q.life > 0 && (q.kind === 'vanish' || q.kind === 'summon')).length;
// Arm the Salvage Blade's art (three landed presses), as mage-master.test.ts does.
function arm(g: any, clock: any) { const at = { x: g.player.x, y: g.player.y }; for (let i = 0; i < WEAPON_ARTS.arm.presses; i++) { g.primaryAttack(clock.t, { x: 1, y: 0 }); idle(g, clock, .8); } Object.assign(g.player, at); }

test('the table: follow speed and snap distance live in MAGE_MASTER.drift', () => {
  assert.ok(Object.isFrozen(D)); assert.equal(D.field, 'field:drift-field'); assert.equal(D.snap, D.radius, 'a mage snaps only past the drift radius (6)');
  assert.ok(D.follow > 0 && D.snapFlash > 0); assert.ok(D.formation.ring < D.radius); assert.ok(D.summon < M.pylon.radius && D.summon < D.formation.ring);
});

test('with Drift Field the mages keep their offsets while she walks and dodges, and none turns off or flashes', () => {
  const { g, clock } = arena(); idle(g, clock, .1);
  for (let i = 0; i < 3; i++) summonHere(g, clock);
  idle(g, clock, 1); // the summon flashes fade; each has glided out to its slot
  const ms = live(g); assert.equal(ms.length, 3);
  const F = D.formation; ms.forEach((m: any) => { const a = F.start + m.i * F.step; assert.ok(Math.abs(m.ox - Math.cos(a) * D.summon) < 1e-9 && Math.abs(m.oy - Math.sin(a) * D.summon) < 1e-9, 'its formation slot, close round her'); assert.ok(gap(g, m) < .02, 'settled in it'); });
  assert.equal(new Set(ms.map((m: any) => `${m.ox.toFixed(3)},${m.oy.toFixed(3)}`)).size, 3, 'three distinct places');
  const offs = ms.map((m: any) => [m.ox, m.oy]), snaps = g.mageMaster.stats.snaps; let worst = 0, flashes = 0, off = 0;
  const watch = () => { for (const m of ms) { worst = Math.max(worst, gap(g, m)); if (!m.on) off++; } flashes += popFlashes(g); };
  const start = her(g); walk(g, clock, 1, 0, 1.5, watch); assert.ok(her(g).x - start.x > 2, 'she walked');
  assert.ok(worst < .6, `walking: they keep up (${worst.toFixed(2)} at most)`); idle(g, clock, .4); for (const m of ms) assert.ok(gap(g, m) < .02, 'walked: back on their offsets');
  const s2 = her(g); for (const [x, y] of [[0, -1], [-1, 0], [0, 1], [1, 0]]) dodge(g, clock, x, y, .6, false, watch);
  assert.ok(Math.hypot(her(g).x - s2.x, her(g).y - s2.y) < 20); assert.ok(worst < 2, `dodging: a fast follow, never left behind (${worst.toFixed(2)})`);
  for (const m of ms) assert.ok(gap(g, m) < .05, `landed: on its offset (${gap(g, m).toFixed(3)})`);
  ms.forEach((m: any, j: number) => assert.deepEqual([m.ox, m.oy], offs[j], 'the offset is fixed'));
  assert.equal(off, 0, 'no mage turned off'); assert.equal(flashes, 0, 'no vanish or pop flash on a normal move'); assert.equal(g.mageMaster.stats.snaps, snaps, 'no snap');
});

test('orbs and great orbs in flight survive a dodge and land', () => {
  const { g, clock } = arena(WITH, [[16, 10]]); idle(g, clock, .1); summonHere(g, clock); summonHere(g, clock); idle(g, clock, 1);
  const S = g.mageMaster.stats; let dodged = 0;
  for (let i = 0; i < 300; i++) { if (g.mageMaster.orbs.some((o: any) => o.on) && i % 30 === 0) { dodge(g, clock, 0, i % 60 ? 1 : -1, .02); dodged++; } else frame(g, clock); }
  idle(g, clock, 2); assert.ok(dodged >= 5, 'dodges with orbs in flight'); assert.ok(S.orbs > 10);
  const flying = g.mageMaster.orbs.filter((o: any) => o.on).length; assert.equal(S.orbHits + flying, S.orbs, `every orb landed or is still flying (${S.orbHits} + ${flying} of ${S.orbs})`);
  // the medium band's great orbs, launched and then a dodge at once
  const b0 = S.bigs, w0 = S.waveHits; assert.equal(mageRelease(g, clock.t, (M.bands.small + M.bands.full) / 2), true);
  assert.equal(S.bigs - b0, 2, 'each mage lobbed a great orb'); dodge(g, clock, 0, 1, 2);
  assert.equal(S.waveHits - w0, 2, 'both landed and their rings struck');
});

test('a mage snaps (with its flashes) only past the snap distance', () => {
  const { g, clock } = arena(); idle(g, clock, .1); const m = summonHere(g, clock); idle(g, clock, 1);
  const S = g.mageMaster.stats, n0 = S.snaps;
  g.player.x += D.snap - 1; frame(g, clock); assert.equal(S.snaps, n0, 'within the snap distance: it glides'); assert.ok(gap(g, m) > 1, 'still on its way'); assert.equal(popFlashes(g), 0);
  idle(g, clock, .5); assert.ok(gap(g, m) < .02, 'caught up');
  g.player.x += D.snap + 3; frame(g, clock); assert.equal(S.snaps, n0 + 1, 'past it: one snap'); assert.ok(gap(g, m) < 1e-9, 'straight to its place'); assert.ok(popFlashes(g) >= 2, 'the vanish and the pop');
});

test('walls: a mage hovers over a wall and keeps following; its orbs fly free of it', () => {
  const walls: number[][] = []; for (let y = 4; y < 20; y++) walls.push([12, y]);
  const { g, clock } = arena(WITH, [[17, 10]], walls); idle(g, clock, .1); const m = summonHere(g, clock); idle(g, clock, 1);
  m.ox = 2; m.oy = 0; idle(g, clock, .5); // her offset puts it in the wall column (x 12)
  assert.equal(g.mageFooting(m.x, m.y), false, 'over the wall'); assert.ok(gap(g, m) < .02, 'never stuck');
  const S = g.mageMaster.stats, o0 = S.orbs, h0 = S.orbHits; idle(g, clock, 3);
  assert.ok(S.orbs - o0 >= 3, 'it kept casting'); assert.ok(S.orbHits - h0 >= S.orbs - o0 - 1, `its orbs left the wall and landed (${S.orbHits - h0} of ${S.orbs - o0})`);
  walk(g, clock, 0, 1, 1); idle(g, clock, .3); assert.ok(gap(g, m) < .02, 'and follows on');
});

test('the charge is held through dodges with Drift Field; touch damage lands on a boss she stands on; release fires the great orbs', () => {
  const { g, clock } = arena(WITH, [[11, 10]]); idle(g, clock, .1); for (let i = 0; i < 3; i++) summonHere(g, clock); idle(g, clock, 1);
  assert.equal(mageDriftHold(g.save), true);
  arm(g, clock); assert.equal(g.weaponArts.armed, true);
  const S = g.mageMaster.stats, t0 = S.touches, b0 = S.bigs;
  g.primaryAttack(clock.t, { x: 1, y: 0 }); idle(g, clock, G + M.bands.small + .35, true); assert.equal(g.mageMaster.charging, true, 'charging (the medium band)');
  assert.ok(S.touches > t0, 'their touch strikes the boss she stands by');
  let glowLow = 1; const each = () => { if (!g.weaponArts.hold.on) glowLow = -1; for (const m of live(g)) glowLow = Math.min(glowLow, m.glow); };
  dodge(g, clock, 0, 1, .25, true, each); dodge(g, clock, 0, -1, .25, true, each); assert.equal(g.weaponArts.hold.on, true, 'two dodges: still held');
  assert.ok(glowLow > .5, `the mages kept their charge glow (${glowLow.toFixed(2)})`); assert.equal(g.mageMaster.charging, true);
  const t1 = S.touches; idle(g, clock, .35, true); assert.ok(S.touches > t1, 'back by the boss after the dodges, their touch strikes it again'); assert.ok(S.touches > t0);
  assert.ok(g.weaponArts.hold.held < M.bands.full, 'still in the medium band');
  frame(g, clock, input(0, 0, false, false)); // let go
  assert.equal(S.bigs - b0, 3, 'each mage lobbed its great orb'); assert.equal(g.weaponArts.hold.on, false);
});

test('without Drift Field a dodge still cancels the charge, and the mages stand where summoned', () => {
  const { g, clock } = arena(WITHOUT, [[13, 10]]); idle(g, clock, .1); const m = summonHere(g, clock); idle(g, clock, .5);
  assert.equal(mageDriftHold(g.save), false); assert.equal(m.drift, false);
  const x = m.x, y = m.y; walk(g, clock, 0, 1, .5); dodge(g, clock, 1, 0); assert.deepEqual([m.x, m.y], [x, y], 'unmoved');
  arm(g, clock); g.primaryAttack(clock.t, { x: 1, y: 0 }); idle(g, clock, G + M.bands.small + .1, true); assert.equal(g.weaponArts.hold.on, true);
  const b0 = g.mageMaster.stats.bigs; dodge(g, clock, 0, 1, .25, true); assert.equal(g.weaponArts.hold.on, false, 'the dodge cancelled it');
  frame(g, clock); assert.equal(g.mageMaster.stats.bigs, b0, 'letting go fires nothing');
});

test('another weapon\'s art still cancels on a dodge, even with Mage Master and Drift Field held', () => {
  const { g, clock } = arena([...WITH, 'field:lava-slash'], [[11.2, 10]], [], 'cleaver'); // the Cleaver's Lava Slash, as arts-balance.test.ts idle(g, clock, .1); assert.equal(mageDriftHold(g.save), false);
  arm(g, clock); assert.equal(g.weaponArts.armed, true, 'the Cleaver\'s art armed');
  g.primaryAttack(clock.t, { x: 1, y: 0 }); idle(g, clock, G + .3, true); assert.equal(g.weaponArts.hold.on, true, 'held');
  dodge(g, clock, 0, 1, .25, true); assert.equal(g.weaponArts.hold.on, false, 'the dodge cancelled it');
});

test('save round trip: the mages and their offsets come back, following; an old record without offsets takes them afresh', () => {
  const { g, clock } = arena(); idle(g, clock, .1); summonHere(g, clock); summonHere(g, clock); idle(g, clock, 1);
  walk(g, clock, 1, 0, .2); // mid-glide
  const rec = JSON.parse(JSON.stringify(savedMageMaster(g))); assert.equal(rec.mages.length, 2); for (const q of rec.mages) assert.ok(Number.isFinite(q.ox) && Number.isFinite(q.oy), 'additive: the offset');
  const before = live(g).map((m: any) => [m.ox, m.oy].map((v) => Math.round(v * 1000) / 1000));
  const b = arena(); b.g.player.x = g.player.x; b.g.player.y = g.player.y; assert.ok(restoreMageMaster(b.g, rec));
  assert.deepEqual(live(b.g).map((m: any) => [m.ox, m.oy]), before, 'the same offsets'); for (const m of live(b.g)) assert.equal(m.drift, true);
  idle(b.g, b.clock, .5); for (const m of live(b.g)) assert.ok(gap(b.g, m) < .02, 'following');
  const old = JSON.parse(JSON.stringify(rec)); for (const q of old.mages) { delete q.ox; delete q.oy; }
  const c = arena(); c.g.player.x = g.player.x; c.g.player.y = g.player.y; assert.ok(restoreMageMaster(c.g, old)); for (const m of live(c.g)) assert.equal(m.drift, false);
  frame(c.g, c.clock); for (const m of live(c.g)) assert.equal(m.drift, true, 'adopted on the first frame'); assert.equal(c.g.mageMaster.stats.snaps, 0, 'near: no snap');
});

test('the seal: mages moving with her are empowered while inside the seal, and not once she leaves it', () => {
  const { g, clock } = arena(WITH, [[20, 20]]); idle(g, clock, .1); for (let i = 0; i < 3; i++) summonHere(g, clock); idle(g, clock, 1);
  assert.equal(mageRelease(g, clock.t, .1), true); assert.equal(g.weaponArts.seal.on, true, 'the small band set the seal (Transpose)');
  idle(g, clock, .2); assert.equal(g.mageMaster.empowered, 3, 'all three inside it');
  walk(g, clock, -1, 0, 2.5); idle(g, clock, .3); assert.equal(g.weaponArts.seal.on, true);
  assert.equal(g.mageMaster.empowered, 0, 'she walked them out of it');
  walk(g, clock, 1, 0, 2.5); idle(g, clock, .3); if (g.weaponArts.seal.on) assert.equal(g.mageMaster.empowered, 3, 'back in it');
});

test('60 s of every cast with cooldowns wiped, dodging and walking with Drift Field: no NaN, pools bounded', () => {
  const { g, clock } = arena(WITH, [[16, 10], [4, 10], [10, 16]]); idle(g, clock, .1);
  const K = () => g.mageMaster; summonHere(g, clock); const lens = [K().mages.length, K().orbs.length, K().bigs.length, K().waves.length, K().echoes.length, K().flashes.length];
  for (let i = 0; i < Math.round(60 / DT); i++) {
    const d = [[1, 0], [0, 1], [-1, 0], [0, -1]][(i / 20 | 0) % 4];
    if (i % 10 === 0) { g.save.mageMeter.pips = 3; mageRelease(g, clock.t, [.2, 1.2, LATE][(i / 10) % 3]); for (const m of K().mages) m.cool = 0; }
    if (i % 300 === 0) g.player.x = 4 + (i / 300 % 3) * 9; // a teleport now and then
    frame(g, clock, input(d[0], d[1], i % 20 === 0, false));
    for (const m of K().mages) if (m.on) assert.ok(Number.isFinite(m.x) && Number.isFinite(m.y) && Number.isFinite(m.ox) && Number.isFinite(m.oy));
  }
  assert.deepEqual([K().mages.length, K().orbs.length, K().bigs.length, K().waves.length, K().echoes.length, K().flashes.length], lens); assert.ok(K().stats.snaps > 0, 'the teleports snapped');
});
