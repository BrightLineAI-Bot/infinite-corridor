// Bramble Wake as a dodge pop (Tim, 2026-12-27: "make it a dodge pop", then "put it back... but it should scale with the other dodge pop stuff"): echoes.ts BRAMBLE_WAKE, game.ts
// DODGE_BURST.echoPops / dodgePopScale `bramblePop`.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, DODGE_BURST } from '../src/game.ts';
import { createCombatant, wayfarerDamage } from '../src/combat.ts';
import { APERTURE_BOARD, buyKeystone, buyRanks, boardBonus, boardBurst, toggleKeystone, onBoardDodge, tickApertureBoard, nodeRank } from '../src/aperture-board.ts';
import { learnRank, learnMod, chooseCap, toggleAlt, afterimageBurst, ALT_PASSIVES } from '../src/constellation.ts';
import { EMBER_WAKE } from '../src/marginalia.ts';
import { UPHEAVAL, VOID_ECHO, BRAMBLE_WAKE, echoDamage, echoEvent, tickEchoes } from '../src/echoes.ts';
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

test('Bramble Wake is a dodge pop source, no longer a booster', () => {
  assert.ok(DODGE_BURST.echoPops.includes('briarStag')); assert.ok(!DODGE_BURST.boosters.includes('briarStag'));
  const off = pops({}), on = pops({ echoes: ['briarStag'] });
  assert.equal(off.bramblePop, 0); assert.ok(on.bramble); assert.ok(on.bramblePop > 0); assert.ok(on.brambleRadius >= BRAMBLE_WAKE.radius);
  assert.equal(on.popSources, off.popSources + 1);
});

test('its pop is the old root grown by every dodge-pop bonus', () => {
  const { s } = arena({ echoes: ['briarStag'] }), base = pops({ echoes: ['briarStag'] });
  assert.equal(base.bramblePop, Math.max(1, Math.round(echoDamage(s) * BRAMBLE_WAKE.share * base.damage)), 'the Echo base share times the shared bonus');
  const boosted = pops({ echoes: ['briarStag'], keys: ['afterimage'] });
  assert.ok(boosted.bramblePop > base.bramblePop, 'Lingering Self grows it');
  const stacked = pops({ echoes: ['briarStag', 'tremorWorm'] });
  assert.ok(stacked.bramblePop > base.bramblePop, 'a second pop source stacks onto it');
});

test('a dodge bursts it under the nearest foe within range, and still lays the slowing brambles', () => {
  const { g } = arena({ echoes: ['briarStag'] }, [[12, 10]]), foe = g.enemies[0], before = foe.hp;
  echoEvent(g, 'dodge', 1000);
  assert.ok(foe.hp < before, 'the pop struck');
  assert.ok((g.echoPatches || []).some((q: any) => q.kind === 'bramble' && q.slow === BRAMBLE_WAKE.slow));
  const far = arena({ echoes: ['briarStag'] }, [[20, 10]]).g, hp = far.enemies[0].hp; echoEvent(far, 'dodge', 1000); assert.equal(far.enemies[0].hp, hp, 'out of range: no pop');
});

test('tighter (2026-12-27): at most three thickets, each a bramble (not a web); each withering snares the nearest foe, no damage', () => {
  const { g } = arena({ echoes: ['briarStag'] }, [[12, 10]]), foe = g.enemies[0];
  const real = g.glyphWorld.bind(g), dealt: number[] = []; g.glyphWorld = (now: number) => { const w = real(now); return { ...w, arc: w.arc, damage: (e: any, n: number) => { dealt.push(n); w.damage(e, n); } }; };
  for (let i = 0; i < 3; i++) echoEvent(g, 'dodge', 1000 + i * 50);
  assert.equal(g.echoPatches.filter((q: any) => q.kind === 'bramble').length, 3); assert.ok(!g.echoPatches.some((q: any) => q.kind === 'web'), 'no web');
  foe.glyphSlow = null; echoEvent(g, 'dodge', 1200); assert.equal(g.echoPatches.filter((q: any) => q.kind === 'bramble').length, BRAMBLE_WAKE.maxPatches, 'a fourth withers the oldest');
  assert.equal(foe.glyphSlow?.factor, BRAMBLE_WAKE.snare, 'the withered one snared'); assert.equal(foe.brambleSnaredUntil, 1200 + BRAMBLE_WAKE.snareMs); assert.ok(g.glyphVisuals.some((v: any) => v.kind === 'brambleRoot'));
  const hp = foe.hp; dealt.length = 0; for (let t = 1300; t <= 1300 + BRAMBLE_WAKE.slowMs + 100; t += 50) tickEchoes(g, .05, t, { x: 0, y: 0 });
  assert.equal(dealt.length, 0, 'the withering roots deal no damage (the one dodge pop does)'); assert.equal(foe.hp, hp); assert.equal(g.echoPatches.filter((q: any) => q.kind === 'bramble').length, 0);
  const far = arena({ echoes: ['briarStag'] }, [[20, 10]]).g; echoEvent(far, 'dodge', 1000); far.enemies[0].glyphSlow = null;
  for (let t = 1000; t <= 1000 + BRAMBLE_WAKE.slowMs + 100; t += 50) tickEchoes(far, .05, t, { x: 0, y: 0 }); assert.ok(!far.enemies[0].brambleSnaredUntil, 'out of reach: no snare');
});
