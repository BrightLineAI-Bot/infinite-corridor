// Creatures under a great tree's canopy deck (live report on landscape 40: on a canopy deck 40 levels up, a Strata Eel on the ground
// under it took the Wayfarer from 174 health to 104 in about 18 seconds). Decks already count in Game.playerLevel, so ground creatures
// were far below (game.ts VERTICAL_SEPARATION); the eel was not: a wall-phaser (monster-pack.ts MOVEMENT_MODES.phase) is `flying`, and
// fliesHigh exempted it. VERTICAL_SEPARATION.groundMoves: a phaser swims through stone and walls, it does not climb the air, so far
// below is far below for it too (its blows, its notice and her blows at it), while a ledge or roof (under `levels`) is as before.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game, VERTICAL_SEPARATION, ELEVATION_REACH, farBelow, reachesHigh, fliesHigh, bodyBlowReaches, pickMeleeTarget } from '../src/game.ts';
import { roofDeckById, roofDeckAt } from '../src/roof-decks.ts';
import { elevationAt } from '../src/landscape.ts';
import { wonderAt } from '../src/wonders.ts';

const W = 32, HZ = 30, still = { state: { x: 0, y: 0 }, consume: () => false, held: () => false };
const SPOT = { x: 8, y: 19.75 }, DECK = 'canopy-deck-78-18-6'; // the report's spot: seed CLIMB18, section 78,18, the deck at 40
const load = (seed: string, rx: number, ry: number) => { const s: any = freshSave(); s.seed = seed; const g: any = new Game(s, 0); g.rx = rx; g.ry = ry; g.loadArea('overworld', false); return g; };
const foe = (g: any, kind: string, at: any, extra = {}) => { const e = g.createEnemyFromSpawn({ id: `t-${kind}-${g.enemies.length}`, kind, x: at.x, y: at.y }); Object.assign(e, extra); g.enemies.push(e); return e; };
// Frames with the Wayfarer held at `spot` (and on `deck`, if given); health topped up so every blow that lands is counted.
function hold(g: any, spot: any, frames: number, deck: any = null) {
  let t = 1000, lost = 0; const by = new Set<string>(); const B = 1e4;
  const pack = g.packHurt.bind(g); g.packHurt = (src: any, a: any, o: any, n: any) => { const r = pack(src, a, o, n); if (r) by.add(`${src?.kind}/${o?.source}`); return r; };
  for (let i = 0; i < frames; i++) { Object.assign(g.player, spot); if (deck) g.setRoofDeck(deck); g.player.maxHp = g.save.maxHp = B; g.player.hp = B; g.player.invulnerableUntil = 0; g.update(1 / HZ, still, t += 1000 / HZ); lost += Math.max(0, B - g.player.hp); }
  return { lost, by: [...by] };
}
const lifted = <T>(fn: () => T): T => { const keep = VERTICAL_SEPARATION.groundMoves; VERTICAL_SEPARATION.groundMoves = Object.freeze([]) as any; try { return fn(); } finally { VERTICAL_SEPARATION.groundMoves = keep; } };
const report = () => { const g = load('CLIMB18', 78, 18); g.enemies = g.enemies.filter((e: any) => !e.canopyActor); /* landscape 44 (TREES_V28): the tree's own creatures live on its decks; this report is about the ground's (great-tree-life.test.ts has the canopy's) */ const deck = roofDeckById(g.map, DECK) && roofDeckById(g.map, DECK).level === 40 ? roofDeckById(g.map, DECK) : roofDeckAt(g.map, SPOT.x + .5, SPOT.y + .75, 40); return { g, deck }; }; // landscape 41 (TREES_V25) numbers the decks of the same tree anew: the deck over the spot at 40

test('the table: wall-phasers fly for a ledge, not for a great tree; lifted ones and real fliers still reach', () => {
  assert.deepEqual([...VERTICAL_SEPARATION.groundMoves], ['phase']); assert.ok(ELEVATION_REACH.flyingMoves.includes('phase'), 'a ledge\'s body blows: unchanged');
  const eel = { kind: 'strataEel', movement: 'phase', flying: true };
  assert.equal(fliesHigh(eel), true); assert.equal(reachesHigh(eel), false);
  assert.equal(reachesHigh({ ...eel, aloft: true }), true, 'lifted into the air, it is up there');
  assert.equal(reachesHigh({ kind: 'veilMoth' }), true); assert.equal(reachesHigh({ kind: 'x', movement: 'fly', flying: true }), true); assert.equal(reachesHigh({ kind: 'ashling' }), false);
  const { g, deck } = report(); assert.ok(deck?.canopy, 'the report\'s canopy deck'); assert.equal(deck.level, 40);
  const ground = elevationAt(g.map, W, SPOT.x, SPOT.y); assert.ok(40 - ground >= VERTICAL_SEPARATION.levels, `the ground under it is far below (${ground})`);
  assert.equal(farBelow(g.map, W, { ...eel, x: SPOT.x, y: SPOT.y }, 40), true, 'a phaser under the deck is far below');
  assert.equal(farBelow(g.map, W, { ...eel, x: SPOT.x, y: SPOT.y }, ground + VERTICAL_SEPARATION.levels - 1), false, 'under `levels` (a roof, a ledge): not separate');
  assert.equal(bodyBlowReaches(g.map, W, eel, { x: 0, y: 0 }, 0, ELEVATION_REACH.levels + 2), true, 'and a phaser\'s blow still carries up a ledge (ELEVATION_REACH)');
});

test('the report: on the canopy deck, with the section\'s creatures left as they are, nothing on the ground under it hurts her (it did before)', () => {
  const before = lifted(() => { const { g, deck } = report(); return hold(g, SPOT, 1800, deck); });
  assert.ok(before.lost > 0 && before.by.some((s) => s.startsWith('strataEel/')), `control (the old rule): the Strata Eel reaches the deck (${before.lost}: ${before.by})`);
  const { g, deck } = report(); assert.ok(g.enemies.length >= 5, `the section's creatures (${g.enemies.length})`);
  const r = hold(g, SPOT, 1800, deck);
  assert.equal(g.standingDeck()?.level, 40, 'she stayed on the deck'); assert.equal(r.lost, 0, `nothing landed (${r.by})`);
  const eel = g.enemies.find((e: any) => e.kind === 'strataEel'); assert.ok(eel); assert.equal(eel.farBelow, true); assert.ok(!eel.aggro, 'the eel lost interest, as any ground creature does');
  // and from the deck, no swing picks it either (a blow does not carry down 40 levels)
  Object.assign(eel, { x: SPOT.x + .6, y: SPOT.y, dead: false, hp: 1e6, maxHp: 1e6 }); g.markFarBelow();
  assert.equal(pickMeleeTarget(g.player, [eel], g.map, W, 3, 3, null, g.playerLevel()), null, 'her swing does not reach it'); assert.equal(g.bodyReach(eel), false);
});

test('on the ground under the deck, the eel reaches her as before', () => {
  const { g } = report(); g.enemies = []; g.map.enemySpawns = []; g.setRoofDeck(null);
  const ground = elevationAt(g.map, W, SPOT.x, SPOT.y); foe(g, 'strataEel', { x: SPOT.x + 1.2, y: SPOT.y }, { aggro: true });
  const r = hold(g, SPOT, 900); assert.equal(g.standingDeck(), null); assert.ok(Math.abs(g.playerLevel() - ground) < VERTICAL_SEPARATION.levels);
  assert.ok(r.lost > 0, `it bites (${r.lost}: ${r.by})`);
});

test('at her height: a flier from the ground still reaches the deck, and an eel lifted into the air is up there with her', () => {
  const { g, deck } = report(); g.enemies = []; g.map.enemySpawns = [];
  const moth = foe(g, 'veilMoth', { x: SPOT.x + 1.2, y: SPOT.y }, { aggro: true }); const r = hold(g, SPOT, 900, deck);
  assert.notEqual(moth.farBelow, true, 'a flier is never far below'); assert.ok(r.lost > 0, `the moth reaches the canopy deck (${r.lost})`);
  assert.equal(farBelow(g.map, W, { kind: 'strataEel', movement: 'phase', flying: true, aloft: true, x: SPOT.x, y: SPOT.y }, 40), false);
});

test('off the great trees nothing changes: an eel on open ground fights exactly as under the old rule', () => {
  let at: any = null; for (let y = 10; y < 40 && !at; y++) for (let x = 10; x < 40 && !at; x++) if (!wonderAt('CLIMB18', x, y, 'tree')) { const g = load('CLIMB18', x, y); if (g.map.landscape && !g.map.canopyDecks?.length && !g.map.canopy) at = { x, y }; }
  assert.ok(at, 'a section with landscape and no great tree');
  const run = () => { const g = load('CLIMB18', at.x, at.y); g.enemies = []; g.map.enemySpawns = []; const p = { x: g.player.x, y: g.player.y };
    const e = foe(g, 'strataEel', { x: p.x + 1.2, y: p.y }, { aggro: true }); const r = hold(g, p, 900); return { lost: r.lost, x: e.x, y: e.y, hp: g.player.hp, far: e.farBelow === true }; };
  const now = run(), old = lifted(run);
  assert.ok(now.lost > 0, `it bites on open ground (${now.lost})`); assert.deepEqual(now, old, 'frame for frame the same as before');
});
