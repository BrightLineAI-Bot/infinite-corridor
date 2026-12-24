// Supply recipes and the potion ladder (2026-12-24, Tim): Ironbark Tonics, Lumen Phials and Clearroot Ampoules crafted from
// materials once 100 sections out, made on the spot when used with none carried; Potion 30 → High Potion 120 → Max Potion half
// → Elixir full (draughts and lumen dust, 300 sections out), every tier brewed by the Potion button as it drinks.
import test from 'node:test';
import assert from 'node:assert/strict';
import { POTIONS, POTION_IDS, SUPPLY_RECIPES, potionHeal, craftPotion, setPotionChoice, potionChoice, potionsReady, potionToDrink, potionKnown,
  craftSupply, supplyCraftable, suppliesReady, supplyRecipeOpen, potionBrewOpen, ringReached } from '../src/potions.ts';
import { Game, actionReadiness } from '../src/game.ts';
import { freshSave, migrateSave } from '../src/types.ts';
import { ensureEliteState, applyPoison } from '../src/elites.ts';
import { PROGRESSION_ROWS } from '../src/progression.ts';

const at = (s: any, ring: number) => { s.explored = { '0,0': true, [`${ring},0`]: true }; return s; };
const fresh = (ring = 0) => at(freshSave() as any, ring);
const game = (s: any) => { const g: any = new Game(s, 0); g.rx = 2; g.ry = 2; g.loadArea('overworld'); g.enemies = []; return g; };

test('the ladder: Potion 30 and High Potion 120 flat, Max Potion a pure half, Elixir full', () => {
  assert.deepEqual(POTION_IDS, ['restorativeDraught', 'highPotion', 'maxPotion', 'elixir']);
  assert.equal(potionHeal('restorativeDraught', 2000), 30);
  assert.equal(potionHeal('highPotion', 2000), 120);
  assert.equal(potionHeal('maxPotion', 2000), 1000);
  assert.equal(potionHeal('maxPotion', 160), 80, 'a pure half (Tim, 2026-12-24): under 240 health it heals less than a High Potion, on purpose');
  assert.equal(potionHeal('elixir', 2000), 2000);
  assert.equal(potionHeal('elixir', 60), 60);
  for (const id of POTION_IDS) for (const hp of [0, 60, 914, 2000, 1e6]) assert.ok(Number.isFinite(potionHeal(id, hp)));
});

test('the Elixir is locked until 300 sections out, then brewed from 8 draughts and 3 lumen dust', () => {
  const s = fresh(299); s.consumables.restorativeDraught = 20; s.materials.lumenDust = 10;
  assert.equal(ringReached(s), 299); assert.equal(potionBrewOpen(s, 'elixir'), false);
  assert.equal(craftPotion(s, 'elixir').ok, false); assert.equal(s.consumables.restorativeDraught, 20);
  assert.equal(setPotionChoice(s, 'elixir').ok, false); assert.equal(potionChoice(s), 'restorativeDraught');
  assert.equal(potionKnown(s, 'elixir'), false);
  const t = fresh(300); t.consumables.restorativeDraught = 20; t.materials.lumenDust = 4;
  assert.equal(craftPotion(t, 'elixir').ok, true);
  assert.equal(t.consumables.restorativeDraught, 12); assert.equal(t.materials.lumenDust, 1); assert.equal(t.consumables.elixir, 1);
  assert.equal(potionKnown(t, 'elixir'), true);
  const r = craftPotion(t, 'elixir'); assert.equal(r.ok, false, 'too little lumen dust'); assert.match(r.message, /lumen dust/);
  assert.equal(t.consumables.restorativeDraught, 12);
  // the lower tiers brew from the start, as before
  const u = fresh(0); u.consumables.restorativeDraught = 8;
  assert.equal(craftPotion(u, 'highPotion').ok, true); assert.equal(craftPotion(u, 'maxPotion').ok, true); assert.equal(u.consumables.restorativeDraught, 0);
});

test('the Potion button brews an Elixir as it drinks: full health, draughts and dust spent', () => {
  const s = fresh(320); s.level = 30; s.consumables.restorativeDraught = 17; s.materials.lumenDust = 5;
  const g = game(s); const max = s.maxHp;
  assert.equal(setPotionChoice(s, 'elixir').ok, true);
  assert.equal(potionsReady(s), 1, 'dust for one'); assert.equal(potionToDrink(s), 'elixir');
  assert.equal(actionReadiness(g).potion.tier, 'elixir');
  g.player.hp = max; assert.equal(g.drinkPotion(1000), false); assert.equal(s.materials.lumenDust, 5, 'nothing brewed at full health');
  g.player.hp = 1; assert.equal(g.drinkPotion(1000), true); assert.equal(g.player.hp, max);
  assert.equal(s.consumables.restorativeDraught, 9); assert.equal(s.materials.lumenDust, 2); assert.equal(s.consumables.elixir || 0, 0);
  assert.equal(potionToDrink(s), 'restorativeDraught', 'no dust left: plain draughts'); assert.equal(actionReadiness(g).potion.tier, 'restorativeDraught');
  g.player.hp = 1; g.drinkPotion(1100); assert.equal(g.player.hp, 31);
});

test('supply recipes: locked before 100 sections, then crafted from materials, refused without them', () => {
  for (const id of Object.keys(SUPPLY_RECIPES)) {
    const s = fresh(99); s.materials = { wood: 20, cinderIron: 20, stone: 20, lumenDust: 20 }; s.consumables[id] = 0;
    assert.equal(supplyRecipeOpen(s, id), false); assert.equal(craftSupply(s, id).ok, false); assert.equal(supplyCraftable(s, id), 0);
    assert.equal(s.materials.cinderIron, 20);
    const t = fresh(100); t.materials = { wood: 20, cinderIron: 20, stone: 20, lumenDust: 20 }; t.consumables[id] = 0;
    assert.equal(craftSupply(t, id).ok, true, id); assert.equal(t.consumables[id], 1);
    for (const [k, n] of Object.entries(SUPPLY_RECIPES[id].needs)) assert.equal(t.materials[k], 20 - (n as number), `${id} spends ${k}`);
    const u = fresh(150); u.materials = { wood: 0, cinderIron: 0, stone: 0, lumenDust: 0 }; u.consumables[id] = 0;
    const r = craftSupply(u, id); assert.equal(r.ok, false); assert.match(r.message, /needs/); assert.equal(u.consumables[id], 0);
    assert.equal(suppliesReady(u, id), 0);
  }
  const s = fresh(100); s.materials = { wood: 99, cinderIron: 13, stone: 99, lumenDust: 0 }; s.consumables.ironbarkTonic = 2;
  assert.equal(supplyCraftable(s, 'ironbarkTonic'), 3); assert.equal(suppliesReady(s, 'ironbarkTonic'), 5);
  for (const R of Object.values(SUPPLY_RECIPES)) { const n = Object.values(R.needs).reduce((a: number, b: any) => a + b, 0); assert.ok(n >= 9 && n <= 12, `${R.name}: about ten materials (${n})`); }
  s.consumables.ironbarkTonic = 98; assert.equal(supplyCraftable(s, 'ironbarkTonic'), 1, 'within the carry cap');
  s.consumables.ironbarkTonic = 99; assert.equal(craftSupply(s, 'ironbarkTonic').ok, false);
});

test('a supply used with none carried is made on the spot; an ampoule only when there is poison', () => {
  const s = fresh(120); s.materials = { wood: 20, cinderIron: 20, stone: 5, lumenDust: 5 }; s.consumables.ironbarkTonic = 0; s.consumables.lumenPhial = 0; s.consumables.clearrootAmpoule = 0;
  const g = game(s);
  assert.equal(g.useButtonItem('ironbarkTonic', 1000), true); assert.equal(g.guardRemaining, 45); assert.equal(s.consumables.ironbarkTonic, 0);
  assert.deepEqual([s.materials.wood, s.materials.cinderIron, s.materials.stone], [16, 16, 3]);
  assert.equal(g.useConsumable('lumenPhial', 1100), true); assert.equal(g.magicBuffRemaining, 45); assert.deepEqual([s.materials.wood, s.materials.cinderIron, s.materials.lumenDust], [12, 12, 3]);
  assert.equal(g.useConsumable('clearrootAmpoule', 1200), false, 'no poison'); assert.equal(s.materials.cinderIron, 12, 'nothing made');
  applyPoison(ensureEliteState(s).status, 8, 2);
  assert.equal(g.useConsumable('clearrootAmpoule', 1300), true); assert.equal(ensureEliteState(s).status.poison, 0);
  assert.deepEqual([s.materials.wood, s.materials.cinderIron, s.materials.stone, s.materials.lumenDust, s.consumables.clearrootAmpoule], [8, 9, 1, 2, 0]);
  // locked: none carried means none, as before
  const t = fresh(10); t.materials = { wood: 20, cinderIron: 20, stone: 5, lumenDust: 5 }; t.consumables.ironbarkTonic = 0;
  const h = game(t); assert.equal(h.useButtonItem('ironbarkTonic', 1000), false); assert.equal(t.materials.cinderIron, 20);
  // a carried one is spent before any is made
  const u = fresh(120); u.materials = { wood: 20, cinderIron: 20, stone: 5, lumenDust: 5 }; u.consumables.ironbarkTonic = 1;
  const k = game(u); assert.equal(k.useConsumable('ironbarkTonic', 1000), true); assert.equal(u.consumables.ironbarkTonic, 0); assert.equal(u.materials.cinderIron, 20);
});

test('saves: Max Potions, Elixirs and the chosen tier survive a reload; an unknown choice reads as the plain Potion', () => {
  const s = fresh(310); s.consumables.maxPotion = 4; s.consumables.elixir = 2; setPotionChoice(s, 'elixir'); s.futureField = { keep: 1 };
  const m: any = migrateSave(JSON.parse(JSON.stringify(s)));
  assert.equal(m.version, 14); assert.equal(m.consumables.maxPotion, 4); assert.equal(m.consumables.elixir, 2); assert.equal(m.potionChoice, 'elixir');
  assert.deepEqual(m.futureField, { keep: 1 });
  const old: any = migrateSave(JSON.parse(JSON.stringify({ ...freshSave(), potionChoice: 'maxPotion', consumables: { restorativeDraught: 1, maxPotion: 3 } })));
  assert.equal(potionChoice(old), 'maxPotion'); assert.equal(old.consumables.maxPotion, 3);
  assert.equal(potionChoice({ potionChoice: 'ancientPotion' }), 'restorativeDraught');
  // a carried Elixir can be chosen and drunk below its ring
  const low = fresh(5); low.consumables.elixir = 1; assert.equal(setPotionChoice(low, 'elixir').ok, true); assert.equal(potionToDrink(low), 'elixir');
  assert.ok(PROGRESSION_ROWS.some((r: any) => r.id === 'potion:elixir'), 'the compendium lists the Elixir');
});

test('ringReached follows new ground as it is explored', () => {
  const s: any = fresh(50); assert.equal(ringReached(s), 50);
  s.explored['0,120'] = true; assert.equal(ringReached(s), 120);
  assert.equal(ringReached({}), 0); assert.equal(ringReached(null), 0);
  assert.equal(POTIONS.elixir.ring > SUPPLY_RECIPES.ironbarkTonic.ring, true);
});
