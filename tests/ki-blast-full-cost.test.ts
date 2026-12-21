// The Ki Blast's full charge costs 2 (Tim, 2026-12-21, "yes"): ki-blast.ts KI_BLAST_ITEM.charge.tiers.full.cost. Held to full with
// only 1 carried, it falls back to the medium tier (three woven blasts) and spends that tier's 1, saying why: never a beam for free.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { KI_BLAST_ITEM, kiBlastsCarried, fireKiTier } from '../src/ki-blast.ts';
import { assignPresetItem, setSlot, ensureSlots } from '../src/spell-slots.ts';

const C = KI_BLAST_ITEM.charge, DT = .02;
function arena(count: number) {
  const s: any = freshSave(); s.seed = 'KI-FULL'; s.level = 20; s.stats = { Might: 21, Finesse: 1, Focus: 1, Vigor: 1, Resolve: 1 };
  s.equipment.primary = { id: 'primary-iron-fists', name: 'Iron Fists', slot: 'primary', power: 10, tier: 'rare', affixes: [] };
  s.kiBlast = { v: 1, unlocked: true, granted: true }; s.consumables.kiBlast = count;
  ensureSlots(s); setSlot(s, 'a', 'item'); assignPresetItem(s, s.magicSkills.preset || 0, 'kiBlast');
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 40, height: 30, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1200 }, (_, i) => ({ x: i % 40, y: Math.floor(i / 40), kind: 'ash', blocked: false })) };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', invulnerableUntil: 1e15 }); s.lastAim = { x: 1, y: 0 }; g.enemies = [];
  return { s, g };
}
function holdFull(g: any) {
  const I: any = { pressed: true, down: true, state: { x: 0, y: 0 }, consume: (a: string) => a === 'spell' && I.pressed ? (I.pressed = false, true) : false, held: (a: string) => a === 'spell' && I.down, reset: () => {} };
  let t = 1000; const n = Math.round((C.grace + C.full + .1) / DT); for (let i = 0; i <= n; i++) { if (i === n) I.down = false; g.update(DT, I, t); t += DT * 1000; }
  return t - DT * 1000; // the release frame
}
const beams = (g: any) => g.kiCharge.beams.filter((b: any) => b.on).length, weaves = (g: any) => g.kiCharge.blasts.filter((b: any) => b.on && b.kind === 'weave').length;

test('the table: the full charge costs 2, falling back to medium; the short and medium tiers stay at 1', () => {
  assert.equal(C.tiers.full.cost, 2); assert.equal(C.tiers.full.fallback, 'medium'); assert.equal(C.tiers.short.cost, 1); assert.equal(C.tiers.medium.cost, 1);
});

test('held to full with 2 or more carried: the Ki Beam, 2 spent', () => {
  for (const count of [2, 5]) { const { s, g } = arena(count); holdFull(g); assert.equal(beams(g), 1); assert.equal(weaves(g), 0); assert.equal(kiBlastsCarried(s), count - 2); assert.match(g.message, /Ki Beam/); }
});

test('held to full with only 1 carried: the medium tier fires instead and spends 1, with a clear message; never a free beam', () => {
  const { s, g } = arena(1); const at = holdFull(g);
  assert.equal(beams(g), 0, 'no beam'); assert.equal(weaves(g), C.tiers.medium.count, 'the medium tier\'s woven blasts'); assert.equal(kiBlastsCarried(s), 0);
  assert.match(g.message, /A Ki Beam takes 2 Ki Blasts: Woven Ki Blasts! \(0 left\)/);
  assert.ok(Math.abs(g.kiBlastReadyAt - at - C.tiers.medium.cooldown * 1000) < 1, `the medium tier's cooldown (${g.kiBlastReadyAt - at})`);
  // direct: with none left it is refused as ever
  const r = fireKiTier(g, 1e7, 'full'); assert.equal(r.ok, false); assert.equal(r.message, KI_BLAST_ITEM.say.none);
});
