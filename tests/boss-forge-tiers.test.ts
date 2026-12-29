// The Boss Forge in two tiers (Tim, 2026-12-29: "high rank really starts at 250, 500 is a level up"): ring 250 opens the table
// (every cosmetic and trophy, the first rounds and coatings), ring 500 the build-changers (the Hod Mortar and its shells, the forged
// mounts, the heavier rounds and coatings). The boss-kill gates stay on top; each notice and Journal line comes once; a journey
// the old rule (one gate at ring 500) unlocked keeps every recipe; anything made stays made.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave, migrateSave } from '../src/types.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';
import { BOSS_FORGE, FORGE_RECIPES, ensureBossForge, bossForgeOpen, bossForgeTier, bossForgeReached, craftForge, forgeMissing, cardRecipes, recipeTier, recipeTierGate, recipeShown, materialInfo, forgeTableText, FORGE_TABLE } from '../src/boss-forge.ts';
import { BOSS_SKIN_RECIPES } from '../src/boss-skins.ts';
import { BOSS_HELMET_RECIPES } from '../src/boss-helmet-looks.ts';

const journey = () => { const s: any = freshSave(); s.seed = 'FORGE-TIERS'; return s; };
const at = (x: number, y: number) => { const s = journey(); s.explored[`${x},${y}`] = true; ensureBossForge(s); return s; };
const TIER2 = ['hod-mortar', 'hod-shells', 'hodback', 'little-keel', 'ballast-rounds', 'sunglass-rounds', 'rime-rounds', 'leafcut-rounds', 'void-rounds', 'sinew-wrap', 'ember-coating',
  'lightspike-rounds', 'conduit-rounds', 'rot-coating', 'lynx-engine']; // (2026-12-29: the new world beasts' build-changers and the Lynx Engine, added deliberately)
const TIER1_NAMED = ['snare-rounds', 'peal-rounds', 'crease-rounds', 'sinew-barbs', 'silk-coating', 'meltwater-coating'];
// every material and every boss's kills, so only the tier gate stands in the way
function rich(s: any) {
  s.codex.kills ||= {};
  for (const id of Object.keys(FORGE_RECIPES)) { const R: any = FORGE_RECIPES[id]; for (const [k, n] of Object.entries(R.cost)) s.materials[k] = Math.max(s.materials[k] || 0, (n as number) * 4);
    const b = materialInfo(R.material)?.boss; if (b) s.codex.kills[b] = 9; }
  for (const R of [...Object.values(BOSS_SKIN_RECIPES), ...Object.values(BOSS_HELMET_RECIPES)] as any[]) for (const [k, n] of Object.entries(R)) if (typeof n === 'number') s.materials[k] = Math.max(s.materials[k] || 0, n * 4);
  s.materials.cinderIron = 5000; s.materials.lumenDust = 5000; s.materials.stone = 5000; s.materials.wood = 5000; return s;
}

test('the tiers are data; every forge recipe names its tier, and the split is the one Tim confirmed', () => {
  assert.deepEqual(BOSS_FORGE.tiers.map((T: any) => [T.ring, T.key]), [[250, 'unlocked'], [500, 'deep']]);
  assert.ok(Object.isFrozen(BOSS_FORGE.tiers) && BOSS_FORGE.tiers.every((T: any) => Object.isFrozen(T)));
  for (const [id, R] of Object.entries(FORGE_RECIPES) as any[]) assert.ok(R.tier === 1 || R.tier === 2, `${id} tagged`);
  const two = Object.keys(FORGE_RECIPES).filter((id) => FORGE_RECIPES[id].tier === 2).sort(); assert.deepEqual(two, [...TIER2].sort());
  for (const id of TIER1_NAMED) assert.equal(recipeTier(id), 1, id);
  for (const id of Object.keys(FORGE_RECIPES)) { const R: any = FORGE_RECIPES[id]; if (R.group === 'trophy' || R.group === 'cosmetic') assert.equal(R.tier, 1, `${id}: all trophies and cosmetics at 250`); }
  for (const id of [...Object.keys(BOSS_SKIN_RECIPES), ...Object.keys(BOSS_HELMET_RECIPES)]) assert.equal(recipeTier(id), 1, `${id}: the existing boss cosmetics at 250`);
});

test('ring 250 opens the table; tier-2 recipes stay locked, greyed "Opens past ring 500", until past ring 500', () => {
  const s = rich(at(200, 100)); // ring 223
  assert.equal(bossForgeOpen(s), false); assert.equal(bossForgeTier(s), 0); assert.equal(craftForge(s, 'snare-rounds').ok, false);
  assert.equal(bossForgeReached(s, 250, 0), null, 'ring 250 itself is not past it');
  const n = bossForgeReached(s, 251, 0); assert.ok(n); assert.match(n.detail, /ring 250/); assert.doesNotMatch(n.detail, /deeper/);
  assert.equal(bossForgeOpen(s), true); assert.equal(s.bossForge.deep, false); assert.equal(bossForgeTier(s), 1);
  for (const id of TIER2) {
    if (!recipeShown(id)) continue;
    assert.equal(recipeTierGate(s, id), 'Opens past ring 500', id); assert.equal(forgeMissing(s, id)[0], 'ring 500 passed', id);
    const r = craftForge(s, id); assert.equal(r.ok, false, id); assert.match(r.message, /Opens past ring 500/);
  }
  const mats = JSON.stringify(s.materials);
  for (const id of TIER1_NAMED) { const r = craftForge(s, id); assert.equal(r.ok, true, `${id}: ${r.message}`); }
  assert.equal(craftForge(s, 'trophy:foldSeal').ok, true); assert.notEqual(JSON.stringify(s.materials), mats);
  // the cards: tier-2 rows listed, greyed (tierGate), tier-1 rows open
  const keystone = cardRecipes(s, 'mortarKeystone'), mortar = keystone.find((r: any) => r.id === 'hod-mortar'), hodback = keystone.find((r: any) => r.id === 'hodback');
  assert.ok(mortar && hodback, 'listed, not hidden'); assert.equal(mortar.tierGate, 'Opens past ring 500'); assert.equal(hodback.tierGate, 'Opens past ring 500');
  assert.equal(keystone.find((r: any) => r.id === 'trophy:keystoneCharm')?.tierGate, '', 'a trophy is open at 250');
  const silk = cardRecipes(s, 'kiteSilk'); assert.ok(silk.some((r: any) => r.id === 'snare-rounds' && r.tierGate === ''));
  // past ring 500: the deeper recipes open, with their own notice
  assert.equal(bossForgeReached(s, 500, 0), null, 'ring 500 itself is not past it');
  const d = bossForgeReached(s, 0, -501); assert.ok(d); assert.match(d.detail, /ring 500/); assert.equal(s.bossForge.deep, true); assert.equal(bossForgeTier(s), 2);
  for (const id of TIER2) { if (!recipeShown(id)) continue; assert.equal(recipeTierGate(s, id), '', id); assert.ok(!forgeMissing(s, id).includes('ring 500 passed'), id); }
  assert.equal(craftForge(s, 'hod-mortar').ok, true); assert.equal(craftForge(s, 'hod-shells').ok, true);
  for (const id of ['ballast-rounds', 'rime-rounds', 'sinew-wrap', 'ember-coating', 'hodback']) if (recipeShown(id)) assert.equal(craftForge(s, id).ok, true, id);
});

test('the notices and Journal lines fire once each; one step past both rings opens both', () => {
  const s = journey(); const notes = [];
  for (let x = 240; x <= 620; x += 5) { const n = bossForgeReached(s, x, 0); if (n) notes.push(n.detail); }
  assert.equal(notes.length, 2); assert.match(notes[0], /ring 250/); assert.match(notes[1], /ring 500/);
  const J = (id: string) => s.narrative.journal.filter((j: any) => j.recordId === id).length;
  assert.equal(J('boss-forge-unlocked'), 1); assert.equal(J('boss-forge-deep'), 1);
  ensureBossForge(s); const back: any = migrateSave(JSON.parse(JSON.stringify(s))); assert.equal(back.narrative.journal.filter((j: any) => j.recordId === 'boss-forge-deep').length, 1, 'never a second line');
  assert.equal(bossForgeReached(back, 900, 0), null);
  const jump = journey(); const n = bossForgeReached(jump, 700, 0); assert.ok(n); assert.match(n.detail, /ring 250.*ring 500/s); assert.equal(bossForgeTier(jump), 2);
  assert.equal(bossForgeReached(jump, 800, 0), null, 'once');
  // on load: past 250 only gives tier 1 and its line; past 500 both
  const a: any = journey(); delete a.bossForge; a.explored['300,0'] = true; const m: any = migrateSave(a);
  assert.deepEqual([m.bossForge.unlocked, m.bossForge.deep], [true, false]); assert.ok(!m.narrative.journal.some((j: any) => j.recordId === 'boss-forge-deep'));
  const b: any = journey(); delete b.bossForge; b.explored['0,600'] = true; const mb: any = migrateSave(b);
  assert.deepEqual([mb.bossForge.unlocked, mb.bossForge.deep], [true, true]); assert.ok(mb.narrative.journal.some((j: any) => j.recordId === 'boss-forge-deep'));
});

test('an old save unlocked by the 500 rule keeps every recipe (deep derived from the old flag); anything made stays made', () => {
  // the old record: { v, unlocked, made, trophies, worn, mortar? } with no `deep`; reach only past 250 is enough to prove the flag counts
  const old: any = journey(); old.explored['300,0'] = true; old.bossForge = { v: 1, unlocked: true, made: { 'hod-mortar': 1, 'ballast-rounds': 2 }, trophies: { foldSeal: true }, worn: 'foldSeal', mortar: true, later: { x: 1 } };
  old.narrative.journal.push({ recordId: 'boss-forge-unlocked', instanceKey: 'record:boss-forge-unlocked', title: 'The Boss Forge', text: 'old', provenance: 'original' });
  const m: any = migrateSave(JSON.parse(JSON.stringify(old)));
  assert.equal(m.bossForge.unlocked, true); assert.equal(m.bossForge.deep, true); assert.equal(bossForgeTier(m), 2);
  assert.deepEqual(m.bossForge.made, { 'hod-mortar': 1, 'ballast-rounds': 2 }); assert.equal(m.bossForge.mortar, true); assert.equal(m.bossForge.worn, 'foldSeal'); assert.deepEqual(m.bossForge.later, { x: 1 }, 'unknown fields kept');
  assert.equal(m.narrative.journal.filter((j: any) => j.recordId === 'boss-forge-unlocked').length, 1, 'the old line kept, no second');
  assert.equal(m.narrative.journal.filter((j: any) => j.recordId === 'boss-forge-deep').length, 1);
  const round: any = deserializeSave(serializeSave(m)); assert.equal(round.bossForge.deep, true);
  assert.equal(migrateSave(JSON.parse(JSON.stringify(round))).narrative.journal.filter((j: any) => j.recordId === 'boss-forge-deep').length, 1);
  // a new-rule journey that is open at tier 1 only is never given tier 2 by the derivation
  const now: any = at(300, 0); assert.equal(now.bossForge.deep, false); assert.equal(migrateSave(JSON.parse(JSON.stringify(now))).bossForge.deep, false);
  // made at tier 2, then (somehow) without it: what was made stays (ownership is the record, never the tier)
  const kept: any = rich(at(0, 600)); assert.equal(craftForge(kept, 'hod-mortar').ok, true); assert.equal(craftForge(kept, 'trophy:rimBand').ok, true);
  kept.bossForge.deep = false; ensureBossForge(kept); assert.equal(kept.bossForge.mortar, true); assert.equal(kept.bossForge.trophies.rimBand, true);
  assert.equal(craftForge(kept, 'hod-mortar').ok, false); assert.match(craftForge(kept, 'hod-mortar').message, /already yours/);
  // junk is never deep
  const junk: any = journey(); junk.bossForge = { unlocked: 'true', deep: true }; ensureBossForge(junk); assert.equal(junk.bossForge.deep, false);
});

test('the boss-kill gates still apply on top of the rings', () => {
  const s = rich(at(0, 600)); assert.equal(bossForgeTier(s), 2);
  for (const id of ['snare-rounds', 'trophy:foldSeal', 'hod-mortar', 'hodback', 'little-keel', 'ballast-rounds']) {
    if (!recipeShown(id)) continue; const R: any = FORGE_RECIPES[id], b = materialInfo(R.material).boss;
    s.codex.kills[b] = R.kills - 1; const miss = forgeMissing(s, id); assert.ok(miss.some((w: string) => /kill/.test(w)), `${id}: ${miss}`);
    assert.equal(craftForge(s, id).ok, false, id); s.codex.kills[b] = 9;
  }
  // before 500, a tier-2 recipe short of kills names both
  const t1 = rich(at(300, 0)); const R: any = FORGE_RECIPES['hod-mortar']; t1.codex.kills[materialInfo(R.material).boss] = 0;
  const miss = forgeMissing(t1, 'hod-mortar'); assert.equal(miss[0], 'ring 500 passed'); assert.ok(miss.some((w: string) => /kill/.test(w)));
});

test('the cold anvil at the Refuge names ring 250', () => {
  const s = at(100, 0); assert.match(forgeTableText(s), /ring 250/); assert.doesNotMatch(forgeTableText(s), /ring 500/);
  assert.equal(forgeTableText(at(300, 0)), FORGE_TABLE.lit);
});
