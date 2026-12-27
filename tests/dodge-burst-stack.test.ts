// Dodge pops (Tim, 2026-12-22: "whatever tools and skills and passives give you a dodge burst, or increase it, should all
// stack... that should be super powerful"; 2026-12-23: "I like the multiple pops, multiple rapid pops... one large bubble that
// eventually explodes is not how I want it built"). game.ts DODGE_BURST, Game.dodgePopScale / fireDodgePops / tickDodgePops,
// echoes.ts UPHEAVAL / VOID_ECHO: every source keeps its own pops, each grown by one shared stacking bonus; no global gap; the
// pending pops are capped; the radius grows with the weapon's reach; the Aperture board's Ember Stride and Thunder Step.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, DODGE_BURST } from '../src/game.ts';
import { createCombatant, wayfarerDamage } from '../src/combat.ts';
import { APERTURE_BOARD, buyKeystone, buyRanks, boardBonus, boardBurst, toggleKeystone, onBoardDodge, tickApertureBoard, nodeRank } from '../src/aperture-board.ts';
import { learnRank, learnMod, chooseCap, toggleAlt, afterimageBurst, ALT_PASSIVES } from '../src/constellation.ts';
import { EMBER_WAKE } from '../src/marginalia.ts';
import { UPHEAVAL, VOID_ECHO, echoDamage } from '../src/echoes.ts';
import { ELECTROSHOCK } from '../src/beast-passives.ts';
import { dodgeCost } from '../src/game.ts';

const read = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8');
const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset() {} };

// A late character (the board open, every branch learned) in a flat dungeon. cfg: ember, afterimage, keys, ranks, echoes, armor, primary.
function arena(cfg: any = {}, foes: number[][] = [[11, 10]]) {
  let s: any = freshSave(); s.seed = 'BURST-STACK'; s.perception.aperture = 50093; s.level = 30; s.currency = 0;
  for (const b of ['form', 'motion', 'veil', 'force', 'rift']) { while (learnRank(s, b).ok); learnMod(s, b); }
  s = migrateSave(s);
  if (cfg.afterimage) { chooseCap(s, 'motion', 'slipstream'); assert.ok(toggleAlt(s, 'slipstream').ok); s.magicSkills.active = { id: 'quickening', rank: 5, remaining: 60 }; }
  for (const k of cfg.keys || []) assert.ok(buyKeystone(s, k).ok, k);
  for (const [id, n] of Object.entries(cfg.ranks || {})) assert.ok(buyRanks(s, id, n as number).ok, id);
  for (const id of cfg.echoes || []) { s.echoes.owned[id] = true; if (!s.echoes.equipped.includes(id)) s.echoes.equipped.push(id); }
  if (cfg.armor) s.equipment.armor = { id: 'a', slot: 'armor', name: 'Coat', tier: 'relic', power: 1, glyphs: cfg.armor };
  if (cfg.primary) s.equipment.primary = { id: cfg.primary, slot: 'primary', name: cfg.primary, tier: 'common', power: 1, glyphs: [] };
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false })) };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', hp: s.maxHp, stamina: 999 }); s.lastAim = { x: 1, y: 0 };
  if (cfg.ember) s.session.marginRun = { dungeon: g.areaId(), perks: ['emberWake'], secondWind: false, offer: null };
  g.enemies = foes.map(([x, y], i) => Object.assign(createCombatant('rootBrute', x, y), { id: `foe-${i}`, hp: 1e7, maxHp: 1e7, damage: 0, cooldown: 99, speed: 0 }));
  return { s, g };
}
const pops = (cfg: any) => ({ ...arena(cfg).g.dodgePopScale(0) });
// one dodge pressed through the real handler at `now` (stamina refilled)
function dodgeAt(g: any, now: number, dir = 1) { let used = false; g.player.stamina = 999; g.update(1 / 30, { ...idle, state: { x: dir, y: 0 }, consume: (k: string) => k === 'dodge' && !used ? (used = true) : false }, now); return used; }
const perDodge = (p: any) => p.emberPop + p.afterPop + p.thunderPop * p.thunderTargets + p.wormPop + p.riftPop;
const LADDER = [
  {},
  { ember: true },
  { ember: true, echoes: ['tremorWorm'] },
  { ember: true, afterimage: true, echoes: ['tremorWorm', 'landCrab'], keys: ['afterimage'] },
  { ember: true, afterimage: true, echoes: ['tremorWorm', 'voidWalker', 'landCrab', 'stalker'], keys: ['afterimage', 'thunder'], ranks: { wake: 60 }, armor: ['volatile', 'chain'] },
];

test('each source throws its own pop; one source alone deals exactly what it did live', () => {
  const none = pops({}); assert.equal(perDodge(none), 0, 'no source, no pop');
  const ember = pops({ ember: true }), after = pops({ afterimage: true }), thunder = pops({ keys: ['thunder'] }), worm = pops({ echoes: ['tremorWorm'] }), rift = pops({ echoes: ['voidWalker'] });
  assert.ok(ember.emberPop > 0 && after.afterPop > 0 && thunder.thunderPop > 0 && worm.wormPop > 0 && rift.riftPop > 0);
  for (const p of [ember, after, worm, rift]) assert.equal(p.popSources, 1);
  const { g } = arena({ ember: true }); assert.equal(ember.emberPop, g.dodgeBurst(0, 0, EMBER_WAKE.radius, EMBER_WAKE.base + EMBER_WAKE.perLevel * 30, 0), 'Ember Wake alone: the release 481 burst');
  assert.ok(Math.abs(ember.emberRadius - EMBER_WAKE.radius) < 1e-9, 'its own radius (the Salvage Blade is the reach reference)');
  assert.equal(worm.wormPop, Math.round(echoDamage(arena().s) * UPHEAVAL.damage), 'Worm\'s Upheaval alone: its live puddle');
  assert.ok(Math.abs(worm.wormRadius - UPHEAVAL.radius) < 1e-9 && Math.abs(rift.riftRadius - VOID_ECHO.radius) < 1e-9);
  assert.equal(afterimageBurst(freshSave()), null, 'Afterimage needs Quickening and its Slipstream alt');
});

test('two sources on one dodge: two separate pops, never one merged burst', () => {
  const { g } = arena({ ember: true, afterimage: true }), e = g.enemies[0], hp = e.hp, P = { ...g.dodgePopScale(1000) };
  g.glyphVisuals = []; assert.ok(dodgeAt(g, 1000));
  assert.equal(g.glyphVisuals.filter((v: any) => v.kind === 'burst').length, 2, 'Ember Wake\'s pop and Afterimage\'s pop');
  assert.equal(hp - e.hp, wayfarerDamage(P.emberPop) + wayfarerDamage(P.afterPop), 'struck by each, each with the shared bonus');
  assert.ok(P.emberPop < perDodge(P), 'no pop carries the other\'s damage');
});

test('rapid dodges lay rapid pops under different foes, each popping on its own', () => {
  const { s, g } = arena({ echoes: ['tremorWorm'] }, [[12, 10], [10, 12], [8, 10]]);
  for (let k = 0; k < 3; k++) assert.ok(dodgeAt(g, 1000 + k * 100, k % 2 ? 1 : -1));
  const laid = (g.echoPatches || []).filter((q: any) => q.upheaval);
  assert.equal(laid.length, 3, 'one puddle a dodge'); assert.equal(new Set(laid.map((q: any) => q.foe)).size, 3, 'under three different foes');
  const want = g.dodgePopScale(1000).wormPop; assert.ok(laid.every((q: any) => q.detonate === want), 'each its own pop, with the shared bonus');
  for (let t = 1300; t <= 2400; t += 33) { g.player.stamina = 999; g.update(1 / 30, idle, t); }
  assert.ok(g.enemies.every((e: any) => e.hp < 1e7), 'every foe popped'); assert.equal((g.echoPatches || []).filter((q: any) => q.upheaval).length, 0);
  assert.ok(s.echoes.equipped.includes('tremorWorm'));
});

test('every booster grows every pop; nothing alone', () => {
  const base = pops({ ember: true, echoes: ['tremorWorm'] });
  const boosted: [string, any][] = [
    ['Electroshock', { echoes: ['tremorWorm', 'landCrab'] }], ['a dodge Echo', { echoes: ['tremorWorm', 'thunderhorn'] }], ['Lingering Self', { echoes: ['tremorWorm'], keys: ['afterimage'] }],
    ['Ember Stride', { echoes: ['tremorWorm'], ranks: { wake: 10 } }], ['Thunder Step', { echoes: ['tremorWorm'], keys: ['thunder'] }], ['another pop source', { echoes: ['tremorWorm'], afterimage: true }],
  ];
  for (const [name, extra] of boosted) {
    const p = pops({ ember: true, ...extra });
    assert.ok(p.emberPop > base.emberPop && p.wormPop > base.wormPop, `${name}: ${base.emberPop}/${base.wormPop} -> ${p.emberPop}/${p.wormPop}`);
  }
  for (const extra of [{ echoes: ['landCrab'] }, { echoes: ['stalker'] }, { ranks: { wake: 10 } }, { keys: ['afterimage'] }]) assert.equal(perDodge(pops(extra)), 0, 'a booster alone pops nothing');
  assert.ok(Math.abs(pops({ ember: true, echoes: ['landCrab'] }).increase - ELECTROSHOCK.burst) < 1e-9);
  assert.ok(Math.abs(pops({ ember: true, ranks: { wake: 10 } }).increase - 10 * APERTURE_BOARD.nodes.wake.per) < 1e-9, 'Ember Stride: per a rank');
  // the weapon's reach widens every pop, and only ever widens
  assert.ok(pops({ ember: true, echoes: ['tremorWorm'], primary: 'primary-cinder-pike' }).wormRadius > base.wormRadius);
  assert.ok(Math.abs(pops({ ember: true, primary: 'primary-iron-fists' }).emberRadius - pops({ ember: true }).emberRadius) < 1e-9);
});

test('stacking grows monotonically: 0, 1, 2, 4 and every source; every radius under its cap', () => {
  const ps = LADDER.map(pops);
  for (let i = 1; i < ps.length; i++) assert.ok(perDodge(ps[i]) > perDodge(ps[i - 1]), `step ${i}: ${perDodge(ps[i - 1])} -> ${perDodge(ps[i])}`);
  for (let i = 2; i < ps.length; i++) assert.ok(ps[i].emberPop >= ps[i - 1].emberPop, 'each pop only grows');
  assert.ok(ps[4].emberPop > ps[1].emberPop * 3, `a full build's pops are much stronger: ${ps[1].emberPop} -> ${ps[4].emberPop}`);
  for (const p of ps) for (const r of [p.emberRadius, p.afterRadius, p.thunderRadius, p.wormRadius, p.riftRadius]) assert.ok(r <= DODGE_BURST.maxRadius + 1e-9);
});

test('no global gap: dodges a frame apart both pop', () => {
  const { g } = arena({ ember: true }), e = g.enemies[0], hp = e.hp, one = wayfarerDamage(g.dodgePopScale(0).emberPop);
  assert.equal(g.fireDodgePops(1000), 1); assert.equal(g.fireDodgePops(1001), 1); assert.equal(hp - e.hp, one * 2);
  assert.equal(DODGE_BURST.gap, undefined, 'no gap in the table');
});

test('Thunder Step: marks different foes, pops after its delay, staggers (not a boss); its pool is capped', () => {
  const K = APERTURE_BOARD.keystones.thunder, { g } = arena({ keys: ['thunder'] }, [[12, 10], [10, 12], [8, 10]]); g.enemies[1].boss = true;
  assert.equal(g.fireDodgePops(1000), K.targets);
  const marked = g._thunderPops.filter((q: any) => q.on); assert.equal(new Set(marked.map((q: any) => q.foe)).size, K.targets, 'different foes');
  g.tickDodgePops(1000 + K.delay * 500); assert.ok(g.enemies.every((e: any) => e.hp === 1e7), 'not yet');
  g.tickDodgePops(1000 + (K.delay + K.step * K.targets) * 1000); const hit = g.enemies.filter((e: any) => e.hp < 1e7);
  assert.equal(hit.length, K.targets, 'each mark popped'); for (const e of hit) if (!e.boss) assert.ok(e.hitStun >= K.stagger, 'staggered'); else assert.ok(!(e.hitStun >= K.stagger), 'a boss is not');
  // a crowd and a storm of dodges: never past the pool
  const many = arena({ keys: ['thunder'] }, Array.from({ length: 30 }, (_, i) => [8 + (i % 6), 8 + Math.floor(i / 6)]));
  for (let k = 0; k < 40; k++) many.g.fireDodgePops(1000 + k);
  assert.equal(many.g._thunderPops.length, DODGE_BURST.thunderPool); assert.ok(many.g._thunderPops.filter((q: any) => q.on).length <= DODGE_BURST.thunderPool);
});

test('pops that kill fire the on-death passives as any blow', () => {
  const { s, g } = arena({ ember: true, echoes: ['crimsonTyrant'] }, [[11.5, 10], [13.5, 10]]);
  g.enemies[0].hp = 1; g.fireDodgePops(1000);
  assert.ok(g.enemies[0].dead, 'the pop killed it'); assert.ok(g.enemies[1].hp < 1e7, 'Tyrant\'s Heart burst from the kill reached the foe beyond the pop');
  assert.ok(s.echoes.equipped.includes('crimsonTyrant'));
});

test('Lingering Self: its afterimage strike grows with the shared bonus', () => {
  const strike = (cfg: any) => { const { g } = arena(cfg, [[10.5, 10]]), e0 = g.enemies[0]; onBoardDodge(g, 1000); const hp = e0.hp; g.player.x = 20; tickApertureBoard(g, 1000 + APERTURE_BOARD.keystones.afterimage.delay * 1000); return hp - e0.hp; };
  assert.ok(strike({ keys: ['afterimage', 'thunder'] }) > strike({ keys: ['afterimage'] }));
});

test('60 s of dodging every frame with every source: bounded, no NaN, no growth', () => {
  const { s, g } = arena(LADDER[4], [[11, 10], [11, 11], [9, 10], [10, 9], [12, 12], [8, 8], [13, 10], [10, 13]]);
  let peakFx = 0, peakPatch = 0, late = 0; const dt = 1 / 30;
  for (let f = 0; f < 60 * 30; f++) {
    const now = 1000 + f * dt * 1000; g.player.hp = s.maxHp; s.magicSkills.active = { id: 'quickening', rank: 5, remaining: 60 };
    dodgeAt(g, now, f % 2 ? 1 : -1);
    for (const e of g.enemies) { if (e.dead) { e.dead = false; e.hp = 1e7; } assert.ok(Number.isFinite(e.hp), 'no NaN'); }
    g.player.x = 10; g.player.y = 10;
    const fx = (g.glyphVisuals || []).length, pa = (g.echoPatches || []).length; peakFx = Math.max(peakFx, fx); peakPatch = Math.max(peakPatch, pa); if (f === 30 * 30) late = pa;
  }
  assert.ok(peakFx < 600, `visuals ${peakFx}`); assert.ok(peakPatch < 400, `patches ${peakPatch}`);
  assert.ok((g.echoPatches || []).length <= late + UPHEAVAL.max, 'no growth over the second half');
  assert.ok((g.echoPatches || []).filter((q: any) => q.upheaval).length <= UPHEAVAL.max, 'the puddle cap holds');
  assert.equal(g._thunderPops.length, DODGE_BURST.thunderPool); assert.ok((g.beastPass?.patches.length || 0) <= ELECTROSHOCK.max);
});

test('the Aperture board: Ember Stride, Thunder Step and its price; off means nothing; saves round-trip', () => {
  const { s } = arena({ keys: ['thunder'], ranks: { wake: 5 } });
  assert.equal(nodeRank(s, 'wake'), 5);
  const kb = boardBurst(s); assert.ok(Math.abs(kb.damage - (5 * APERTURE_BOARD.nodes.wake.per + APERTURE_BOARD.keystones.thunder.damage)) < 1e-9);
  const bb = boardBonus(s); assert.equal(bb.attackDamage, APERTURE_BOARD.keystones.thunder.attackDamage); assert.equal(bb.dodgeCost, APERTURE_BOARD.keystones.thunder.dodgeCost);
  const plain = arena().s; assert.ok(dodgeCost(s) > dodgeCost(plain), 'dodges cost more');
  toggleKeystone(s, 'thunder'); assert.equal(boardBurst(s).base, 0); assert.equal(boardBonus(s).attackDamage, 0, 'off: no price');
  const a = arena({ ember: true, keys: ['thunder'], ranks: { wake: 7 } }), m: any = migrateSave(JSON.parse(JSON.stringify(a.s)));
  assert.equal(m.apertureBoard.ranks.wake, 7); assert.equal(m.apertureBoard.keystones.thunder, true);
  const g2: any = new Game(m, 0); g2.area = 'dungeon'; Object.assign(g2.player, { x: 10, y: 10 }); m.session.marginRun = { dungeon: g2.areaId(), perks: ['emberWake'], secondWind: false, offer: null };
  assert.deepEqual({ ...g2.dodgePopScale(0) }, { ...a.g.dodgePopScale(0) }, 'exact resume: the same pops');
});

test('wired: one pop call on a dodge, the tick, the Arcanum readout, the tables', () => {
  const game = read('../src/game.ts'), cons = read('../src/constellation.ts'), echoes = read('../src/echoes.ts');
  assert.equal((game.match(/this\.fireDodgePops\(now\)/g) || []).length, 2, 'two calls: the dodge handler and God Hand\'s phantom dodge (movement-mastery.ts, 2026-12-27)');
  assert.equal((game.match(/this\.tickDodgePops\(now\)/g) || []).length, 1);
  assert.doesNotMatch(game, /runHas\(this\.save, this\.areaId\(\), "emberWake"\)\) this\.dodgeBurst/); assert.doesNotMatch(cons, /game\.dodgeBurst\(/);
  assert.match(echoes, /dodgePopScale\?\.\(now\)/);
  assert.match(read('../src/menu-arcanum.ts'), /'Dodge pops'/);
  assert.ok(Object.isFrozen(DODGE_BURST) && DODGE_BURST.thunderPool > 0 && DODGE_BURST.maxRadius > 0 && UPHEAVAL.max > 0);
});
