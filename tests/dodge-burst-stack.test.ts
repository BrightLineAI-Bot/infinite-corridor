// The combined dodge burst (Tim, 2026-12-22: "whatever tools and skills and passives give you a dodge burst, or increase it,
// should all stack... if you really want really powerful dodge bursts... that should be super powerful"). game.ts DODGE_BURST
// and Game.dodgeBurstPlan / fireDodgeBurst: every source gathered once a dodge into ONE burst, each source's rider kept, the
// burst at most once each DODGE_BURST.gap s; the radius grows with the weapon's reach (Tim: "it should just be increased with...
// the range or radius of your weapon"); the Aperture board's Ember Stride node and Thunder Step keystone build into it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, DODGE_BURST } from '../src/game.ts';
import { createCombatant, wayfarerDamage } from '../src/combat.ts';
import { APERTURE_BOARD, buyKeystone, buyRanks, boardBonus, boardBurst, toggleKeystone, onBoardDodge, tickApertureBoard, nodeRank } from '../src/aperture-board.ts';
import { learnRank, learnMod, chooseCap, toggleAlt, afterimageBurst, ALT_PASSIVES } from '../src/constellation.ts';
import { EMBER_WAKE } from '../src/marginalia.ts';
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
const plan = (cfg: any) => ({ ...arena(cfg).g.dodgeBurstPlan(0) });
const LADDER = [
  {},
  { ember: true },
  { ember: true, afterimage: true },
  { ember: true, afterimage: true, echoes: ['landCrab'], keys: ['afterimage'] },
  { ember: true, afterimage: true, echoes: ['landCrab', 'tremorWorm', 'voidWalker'], keys: ['afterimage', 'thunder'], ranks: { wake: 60 }, armor: ['volatile', 'chain'] },
];

test('each burst source fires a burst alone, at its own numbers', () => {
  assert.equal(plan({}).amount, 0, 'no source, no burst');
  const ember = plan({ ember: true }), after = plan({ afterimage: true }), thunder = plan({ keys: ['thunder'] });
  for (const [name, p] of [['Ember Wake', ember], ['Afterimage', after], ['Thunder Step', thunder]] as [string, any][]) { assert.equal(p.makers, 1, name); assert.ok(p.amount > 0 && p.radius > 0, name); }
  assert.ok(Math.abs(ember.radius - EMBER_WAKE.radius) < 1e-9, 'Ember Wake alone: its own radius (the Salvage Blade is the reach reference)');
  assert.ok(Math.abs(after.radius - ALT_PASSIVES.slipstream.radius) < 1e-9);
  assert.ok(thunder.increase === APERTURE_BOARD.keystones.thunder.damage && thunder.stagger === APERTURE_BOARD.keystones.thunder.stagger);
  assert.equal(afterimageBurst(freshSave()), null, 'Afterimage needs Quickening and its Slipstream alt');
  // Ember Wake alone deals exactly what the release 481 single burst dealt
  const { g } = arena({ ember: true }), single = g.dodgeBurst(0, 0, EMBER_WAKE.radius, EMBER_WAKE.base + EMBER_WAKE.perLevel * 30, 0);
  assert.equal(g.dodgeBurstPlan(0).amount, single, 'one source: the same burst as before');
});

test('each booster makes a burst stronger or wider; nothing alone', () => {
  const base = plan({ ember: true });
  const boosted: [string, any][] = [
    ['Electroshock', { echoes: ['landCrab'] }], ['a dodge Echo', { echoes: ['tremorWorm'] }], ['Lingering Self', { keys: ['afterimage'] }],
    ['Ember Stride', { ranks: { wake: 10 } }], ['Volatile armor', { armor: ['volatile'] }], ['a long weapon', { primary: 'primary-cinder-pike' }],
  ];
  for (const [name, extra] of boosted) {
    const p = plan({ ember: true, ...extra });
    assert.ok(p.amount > base.amount || p.radius > base.radius, `${name}: ${base.amount}/${base.radius} -> ${p.amount}/${p.radius}`);
    assert.equal(plan(extra).amount, 0, `${name} alone throws no burst`);
  }
  assert.ok(Math.abs(plan({ ember: true, echoes: ['landCrab'] }).increase - ELECTROSHOCK.burst) < 1e-9);
  assert.ok(Math.abs(plan({ ember: true, ranks: { wake: 10 } }).increase - 10 * APERTURE_BOARD.nodes.wake.per) < 1e-9, 'Ember Stride: per a rank');
  // the weapon's reach only ever widens: Iron Fists are shorter than the Salvage Blade and keep its radius
  assert.ok(Math.abs(plan({ ember: true, primary: 'primary-iron-fists' }).radius - base.radius) < 1e-9);
});

test('stacking grows monotonically: 0, 1, 2, 4 and every source; the radius never past its cap', () => {
  const ps = LADDER.map(plan);
  for (let i = 1; i < ps.length; i++) { assert.ok(ps[i].amount > ps[i - 1].amount, `step ${i}: ${ps[i - 1].amount} -> ${ps[i].amount}`); assert.ok(ps[i].radius >= ps[i - 1].radius - 1e-9, `radius ${i}`); }
  assert.ok(ps[2].amount > ps[1].amount * 1.5, 'a second source is clearly stronger');
  assert.ok(ps[4].amount > ps[1].amount * 5, `a full build is much stronger: ${ps[1].amount} -> ${ps[4].amount}`);
  for (const p of ps) assert.ok(p.radius <= DODGE_BURST.maxRadius + 1e-9 && Number.isFinite(p.amount));
});

test('one combined burst a dodge, where it began, for the plan\'s damage', () => {
  const { g } = arena({ afterimage: true, keys: ['thunder'] }), e = g.enemies[0], hp = e.hp, want = g.dodgeBurstPlan(1000).amount;
  g.glyphVisuals = []; let pressed = false;
  g.update(1 / 30, { ...idle, consume: (k: string) => k === 'dodge' && !pressed ? (pressed = true) : false }, 1000);
  assert.ok(pressed);
  assert.equal(g.glyphVisuals.filter((v: any) => v.kind === 'burst').length, 1, 'two makers, one burst');
  assert.equal(hp - e.hp, wayfarerDamage(want), 'struck once, for the combined amount');
});

test('riders: Ember Wake burns, Thunder Step staggers (not a boss), Chain erupts again, Electroshock lays its trail, Lingering Self adds the burst', () => {
  const ember = arena({ ember: true }); ember.g.fireDodgeBurst(0); assert.ok(ember.g.enemies[0].glyphBurn?.dps > 0, 'embers');
  const t = arena({ keys: ['thunder'] }, [[11, 10], [10, 11]]); t.g.enemies[1].boss = true; t.g.fireDodgeBurst(0);
  assert.ok(t.g.enemies[0].hitStun >= APERTURE_BOARD.keystones.thunder.stagger, 'staggered'); assert.ok(!(t.g.enemies[1].hitStun >= APERTURE_BOARD.keystones.thunder.stagger), 'a boss is not');
  const c = arena({ ember: true, armor: ['chain'] }, [[11, 10], [12.4, 10]]); c.g.fireDodgeBurst(0); assert.ok(c.g.enemies[1].hp < 1e7, 'the chain reaches past the first burst');
  const e = arena({ ember: true, echoes: ['landCrab'] }); let pressed = false;
  e.g.update(1 / 30, { ...idle, consume: (k: string) => k === 'dodge' && !pressed ? (pressed = true) : false }, 1000);
  assert.ok(e.g.beastPass?.patches.some((q: any) => q.on), 'the discharge trail');
  // Lingering Self: the afterimage's strike adds its wave share of the dodge's burst
  const strike = (cfg: any) => { const { g } = arena(cfg, [[10.5, 10]]), e0 = g.enemies[0]; g.fireDodgeBurst(1000); onBoardDodge(g, 1000); const hp = e0.hp; g.player.x = 20; tickApertureBoard(g, 1000 + APERTURE_BOARD.keystones.afterimage.delay * 1000); return hp - e0.hp; };
  assert.ok(strike({ keys: ['afterimage', 'thunder'] }) > strike({ keys: ['afterimage'] }), 'the afterimage carries the burst');
});

test('at most one burst each DODGE_BURST.gap seconds', () => {
  const { g } = arena({ ember: true });
  assert.ok(g.fireDodgeBurst(1000) > 0); assert.equal(g.fireDodgeBurst(1000 + DODGE_BURST.gap * 500), 0, 'too soon');
  assert.ok(g.fireDodgeBurst(1000 + DODGE_BURST.gap * 1000) > 0, 'again after the gap');
});

test('60 s of dodging every frame with every source: bounded, no NaN', () => {
  const { s, g } = arena(LADDER[4], [[11, 10], [11, 11], [9, 10], [10, 9], [12, 12], [8, 8]]);
  let bursts = 0, peakFx = 0, peakPatch = 0; const dt = 1 / 30;
  for (let f = 0; f < 60 * 30; f++) {
    const now = 1000 + f * dt * 1000; g.player.stamina = 999; g.player.hp = s.maxHp; s.magicSkills.active = { id: 'quickening', rank: 5, remaining: 60 };
    const was = g._dodgeBurstAt; let used = false;
    g.update(dt, { state: { x: f % 2 ? 1 : -1, y: 0 }, consume: (k: string) => k === 'dodge' && !used ? (used = true) : false, held: () => false, reset() {} }, now);
    if (g._dodgeBurstAt !== was) bursts++;
    for (const e of g.enemies) { if (e.dead) { e.dead = false; e.hp = 1e7; } assert.ok(Number.isFinite(e.hp), 'no NaN'); }
    g.player.x = 10; g.player.y = 10;
    peakFx = Math.max(peakFx, (g.glyphVisuals || []).length); peakPatch = Math.max(peakPatch, (g.echoPatches || []).length);
  }
  assert.ok(bursts > 0 && bursts <= Math.ceil(60 / DODGE_BURST.gap) + 1, `bursts ${bursts}`);
  assert.ok(peakFx < 400, `visuals ${peakFx}`); assert.ok(peakPatch < 400, `patches ${peakPatch}`);
  assert.ok((g.beastPass?.patches.length || 0) <= ELECTROSHOCK.max);
});

test('the Aperture board: Ember Stride, Thunder Step and its price; off means nothing', () => {
  const { s } = arena({ keys: ['thunder'], ranks: { wake: 5 } });
  assert.equal(nodeRank(s, 'wake'), 5);
  const kb = boardBurst(s); assert.ok(Math.abs(kb.damage - (5 * APERTURE_BOARD.nodes.wake.per + APERTURE_BOARD.keystones.thunder.damage)) < 1e-9);
  const bb = boardBonus(s); assert.equal(bb.attackDamage, APERTURE_BOARD.keystones.thunder.attackDamage); assert.equal(bb.dodgeCost, APERTURE_BOARD.keystones.thunder.dodgeCost);
  const plain = arena().s; assert.ok(dodgeCost(s) > dodgeCost(plain), 'dodges cost more');
  toggleKeystone(s, 'thunder'); const off = boardBurst(s); assert.equal(off.base, 0); assert.equal(boardBonus(s).attackDamage, 0, 'off: no price');
  assert.ok(APERTURE_BOARD.keystones.thunder.text && APERTURE_BOARD.keystones.thunder.trade);
  // saves: additive; a round trip keeps the node and the keystone, and the same burst
  const a = arena({ ember: true, keys: ['thunder'], ranks: { wake: 7 } }), m: any = migrateSave(JSON.parse(JSON.stringify(a.s)));
  assert.equal(m.apertureBoard.ranks.wake, 7); assert.equal(m.apertureBoard.keystones.thunder, true);
  const g2: any = new Game(m, 0); g2.area = 'dungeon'; Object.assign(g2.player, { x: 10, y: 10 }); m.session.marginRun = { dungeon: g2.areaId(), perks: ['emberWake'], secondWind: false, offer: null };
  assert.equal(g2.dodgeBurstPlan(0).amount, a.g.dodgeBurstPlan(0).amount, 'exact resume: the same burst');
});

test('wired: one burst call on a dodge, the Arcanum readout, the tables', () => {
  const game = read('../src/game.ts'), cons = read('../src/constellation.ts');
  assert.equal((game.match(/this\.fireDodgeBurst\(now\)/g) || []).length, 1, 'one call, in the dodge handler');
  assert.doesNotMatch(game, /runHas\(this\.save, this\.areaId\(\), "emberWake"\)\) this\.dodgeBurst/, 'Ember Wake no longer throws its own');
  assert.doesNotMatch(cons, /game\.dodgeBurst\(/, 'nor Afterimage');
  assert.match(read('../src/menu-arcanum.ts'), /'Dodge burst'/);
  assert.ok(Object.isFrozen(DODGE_BURST) && DODGE_BURST.gap > 0 && DODGE_BURST.maxRadius > 0);
});
