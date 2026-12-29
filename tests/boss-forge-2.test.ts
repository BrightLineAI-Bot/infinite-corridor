// The Boss Forge, phase 2 (2026-12-28): the blade coatings, the seven remaining special rounds, the Hod Mortar, the Sunglass
// weapon skins, the remaining trophies, the forge table at the Ember Refuge, the boss materials' sources, and the save.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, characterStats } from '../src/game.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';
import { createCombatant } from '../src/combat.ts';
import { validActions, applyInteraction } from '../src/interactions.ts';
import { generateRegion } from '../src/world.ts';
import { cosmetic, ownsSkin, wornSkin, skinsForType, COSMETIC_TYPES, COSMETIC_FORGED, COSMETICS, forgedSkin } from '../src/cosmetics.ts';
import { CLOSE_VIEW_SKIN_PALETTES, CLOSE_VIEW_SKIN_EMISSIVE, triangleCount } from '../src/close-view-skins.ts';
import { heroGearParts } from '../src/close-view-models.ts';
import { wardrobeSkinRows } from '../src/wardrobe.ts';
import { BUTTON_ITEMS } from '../src/spell-slots.ts';
import { soakFoe, soaked } from '../src/cloudfront.ts';
import { behaviourGate } from '../src/enemy-behaviour.ts';
import { BOSS_MATERIALS, bossMaterialDrop } from '../src/boss-skins.ts';
import { HELMET_MATERIALS, BOSS_HELMET_RECIPES } from '../src/boss-helmet-looks.ts';
import { helmetMaterialDrop } from '../src/boss-helmets.ts';
import { BOSS_TROPHIES, TROPHY_IDS, TROPHY_MAX_ADD, FORGE_RECIPES, COATINGS, COATING_IDS, FORGE_TABLE, ensureBossForge, craftForge, forgeMissing, cardRecipes, recipeShown, wearTrophy, trophyStats, applyRoundStatus, applyCoat, bladeCoat, arcTarget, layForgeTable, sunglassShown, forgeTableText } from '../src/boss-forge.ts';
import { ROUND_KINDS, ROUND_KIND_IDS, ROUND_DAMAGE_MAX, roundDamage, tagRound, spendRound, setLoadedRound } from '../src/tool-forms.ts';
import { HOD_MORTAR, fireHodMortar, tickHodMortar, mortarShells, mortarLanding, liveMortar } from '../src/hod-mortar.ts';

const journey = (seed = 'BOSS-FORGE-2') => { const s: any = freshSave(); s.seed = seed; return s; };
const opened = () => { const s = journey(); s.explored['400,320'] = true; ensureBossForge(s); return s; };
const foe = (x = 10, y = 10, extra = {}) => Object.assign(createCombatant('rootBrute', x, y), { id: `f${x},${y}`, hp: 500, maxHp: 500 }, extra);
const rich = (s: any) => { Object.assign(s.materials, { cinderIron: 999, lumenDust: 999, wood: 999, stone: 999 }); for (const k of [...Object.keys(BOSS_MATERIALS), ...Object.keys(HELMET_MATERIALS)]) s.materials[k] = 99; s.codex.kills = Object.fromEntries([...Object.values(BOSS_MATERIALS).map((m: any) => m.boss), ...Object.values(HELMET_MATERIALS).map((m: any) => m.beast)].map((b) => [b, 9])); return s; };

// ------------------------------------------------------------------------------------------------ the recipes
test('phase 2 recipes are shown and made (phase 3, 2026-12-29: the mounts are shown too, so none is later)', () => {
  for (const id of Object.keys(FORGE_RECIPES)) assert.equal(recipeShown(id), !FORGE_RECIPES[id].later, id);
  assert.deepEqual(Object.keys(FORGE_RECIPES).filter((id) => FORGE_RECIPES[id].later), []);
  for (const k of ['crease', 'sinew', 'ballast', 'sunglass', 'rime', 'leafcut', 'void']) assert.ok(Object.values(FORGE_RECIPES).some((R: any) => R.kind === k && !R.later), k);
  const s = rich(opened());
  for (const [id, kind] of [['crease-rounds', 'crease'], ['sinew-barbs', 'sinew'], ['ballast-rounds', 'ballast'], ['sunglass-rounds', 'sunglass'], ['rime-rounds', 'rime'], ['leafcut-rounds', 'leafcut'], ['void-rounds', 'void']]) {
    const mat = FORGE_RECIPES[id].material, before = s.materials[mat], r = craftForge(s, id); assert.equal(r.ok, true, `${id}: ${r.message}`);
    assert.equal(s.rounds.special[kind], 25); assert.equal(s.materials[mat], before - 1);
  }
  assert.equal(s.rounds.load, 'crease', 'the first batch made is loaded');
  // the kill gate
  const t = rich(opened()); t.codex.kills.wallwright = 2; assert.match(forgeMissing(t, 'hod-mortar').join(), /1 more Wallwright kill/); assert.equal(craftForge(t, 'hod-mortar').ok, false);
});

// ------------------------------------------------------------------------------------------------ the rounds
test('every special round deals at most ×1.15; Ballast its ×1.15 and Crease its pierce, laid when fired', () => {
  for (const k of ROUND_KIND_IDS) assert.ok(roundDamage(k) <= ROUND_DAMAGE_MAX && ROUND_DAMAGE_MAX <= 1.15, k);
  assert.equal(roundDamage('ballast'), 1.15); assert.ok(roundDamage('empowered') > ROUND_DAMAGE_MAX);
  const b = tagRound({ damage: 100, pierce: 0 }, 'ballast'); assert.equal(b.damage, 115); assert.equal(b.pierce, 0);
  const c = tagRound({ damage: 100, pierce: 1 }, 'crease'); assert.equal(c.damage, 100); assert.equal(c.pierce, 2);
  const orb: any = tagRound({}, 'ballast'); assert.equal(orb.damage, undefined, 'the Orrery multiplies its own power'); assert.equal(orb.round, 'ballast');
  const s = journey(); s.rounds.special = { void: 2 }; setLoadedRound(s, 'void'); assert.deepEqual([spendRound(s, 0), spendRound(s, 0)], ['void', 'void']);
});

test('Sinew Barbs crippled; Sunglass burns 2 s; Leafcut arcs 30% to the nearest other foe; Void Fractures and pierces a braced guard', () => {
  const hits: any[] = [], world = { cripple: (e: any, n: number) => hits.push(['cripple', e.id, n]), strike: (q: any, n: number, from: any) => hits.push(['strike', q.id, n, from.id]), enemies: [] as any[] };
  const e: any = foe(10, 10); assert.equal(applyRoundStatus(e, { round: 'sinew' }, 1000, null, world, 40), 'cripple'); assert.deepEqual(hits.pop(), ['cripple', e.id, 1]);
  assert.equal(applyRoundStatus(e, { round: 'sunglass' }, 1000, null, world, 40), 'burn'); assert.deepEqual([e.glyphBurn.until, e.glyphBurn.dps], [3000, 10]);
  applyRoundStatus(e, { round: 'sunglass' }, 1500, null, world, 8); assert.deepEqual([e.glyphBurn.until, e.glyphBurn.dps], [3500, 10], 'a weaker hit refreshes, never lowers');
  const near: any = foe(12, 10), far: any = foe(15, 10), dead: any = foe(10, 11, { dead: true }); world.enemies = [e, far, near, dead];
  assert.equal(arcTarget(e, world.enemies, 3), near); assert.equal(applyRoundStatus(e, { round: 'leafcut' }, 1000, null, world, 50), 'arc'); assert.deepEqual(hits.pop(), ['strike', near.id, 15, e.id]);
  world.enemies = [e, far]; assert.equal(applyRoundStatus(e, { round: 'leafcut' }, 1000, null, world, 50), '', 'none within 3 tiles'); assert.equal(hits.length, 0);
  // Void (Tim, 2026-12-29): a braced creature's guard (enemy-behaviour.ts readBlows) turns 30% where it turned 50% (was 35%)
  const guard = (pierce: boolean) => { const q: any = { x: 5, y: 5, hp: 80, maxHp: 100 }; if (pierce) assert.equal(applyRoundStatus(q, { round: 'void' }, 0, null, world, 20), 'fracture');
    behaviourGate(q, { hp: 100, guard: 1, sx: 1, sy: 0, arrive: 0 }, { guard: { reduce: .5 }, tokensOnly: true }, { px: 8, py: 5, dt: .016 }, () => {}); return q; };
  assert.equal(guard(false).hp, 90); const v = guard(true); assert.ok(Math.abs(v.hp - 86) < 1e-9, String(v.hp)); assert.equal(v.guardPierce, 0, 'read once');
});

test('Ballast knocks ordinary foes (once per cooldown), never a boss; Rime slows, freezes a Soaked foe once per 4 s, a boss only slowed', () => {
  const pushes: number[][] = [], world = { nudge: (_q: any, dx: number, dy: number) => pushes.push([dx, dy]) }, B = ROUND_KINDS.ballast.ballast.knock;
  const e: any = foe(), shot = { round: 'ballast', dx: 0, dy: 2 };
  assert.equal(applyRoundStatus(e, shot, 1000, null, world), 'knock'); assert.deepEqual(pushes[0], [0, B.tiles]);
  assert.equal(applyRoundStatus(e, shot, 1000 + B.cooldownMs - 1, null, world), ''); assert.equal(applyRoundStatus(e, shot, 1000 + B.cooldownMs, 'elite', world), 'knock');
  assert.equal(applyRoundStatus(foe(3, 3, { boss: true }), shot, 5000, 'boss', world), ''); assert.equal(pushes.length, 2, 'a boss is never pushed');
  const R = ROUND_KINDS.rime.rime, r: any = foe(); assert.equal(applyRoundStatus(r, { round: 'rime' }, 0, null, world), 'slow'); assert.equal(r.glyphSlow.factor, R.slow.factor);
  soakFoe(r, 100, 3); assert.ok(soaked(r, 200));
  assert.equal(applyRoundStatus(r, { round: 'rime' }, 200, null, world), 'freeze'); assert.equal(r.glyphSlow.factor, R.freeze.factor); assert.equal(r.glyphSlow.until, 200 + R.freeze.ms); assert.ok(r.hitStun >= R.freeze.ms / 1000);
  let freezes = 0; for (let t = 300; t < 200 + R.freeze.cooldownMs; t += 250) { soakFoe(r, t, 3); if (applyRoundStatus(r, { round: 'rime' }, t, null, world) === 'freeze') freezes++; }
  assert.equal(freezes, 0, 'no second freeze inside the cooldown'); soakFoe(r, 4300, 3); assert.equal(applyRoundStatus(r, { round: 'rime' }, 4300, null, world), 'freeze');
  const boss: any = foe(4, 4, { worldBeast: 'x' }); soakFoe(boss, 0, 3); for (let i = 0; i < 10; i++) assert.equal(applyRoundStatus(boss, { round: 'rime' }, i * 500, 'boss', world), 'slow');
  assert.equal(boss.glyphSlow.factor, R.slow.factor, 'a boss is only slowed');
});

test('in play: a Ballast shot hits ×1.15 and a Leafcut hit arcs through the game to the nearest foe', () => {
  const s = opened(); s.materials.cinderIron = 0; s.rounds.loaded = 0;
  s.equipment.secondary = { id: 'secondary-needle-caster', name: 'Needle Caster', slot: 'secondary', tier: 'relic', power: 10 };
  const fire = (kind: string) => { s.rounds.special = { [kind]: 3 }; s.rounds.load = kind; const g: any = new Game(s, 0); g.enemies = []; g.projectiles = []; g.effects = []; s.lastAim = { x: 1, y: 0 }; g.player.attackReadyAt = 0; assert.equal(g.fireSecondary(5000, { x: 1, y: 0 }), true); return [g, g.projectiles.find((q: any) => q.round === kind)]; };
  const [, plain] = fire('void'), [, heavy] = fire('ballast'); assert.ok(heavy && plain); assert.ok(Math.abs(heavy.damage - Math.max(1, Math.round(plain.damage * 1.15))) <= 1, `${heavy.damage} vs ${plain.damage}`);
  const [g, leaf] = fire('leafcut'); const a: any = foe(14, 10), b: any = foe(16, 10); g.enemies = [a, b];
  g.landHit(a, 40, 5100, leaf); assert.equal(b.hp, 500 - Math.max(1, Math.round(12 / .9 * .9)), 'the arc lands on its neighbour'); assert.equal(a.hp, 500, 'the struck foe is not struck again');
});

// ------------------------------------------------------------------------------------------------ the coatings
test('each coating lays its effect on her own melee hits, spends one hit each, and one at a time', () => {
  const s = rich(opened()), calls: any[] = [], world = { cripple: (e: any, n: number, melee: boolean) => calls.push([n, melee]) };
  assert.equal(bladeCoat(s), null); assert.equal(applyCoat(s, foe(), 30, 0, null, world), null, 'no coating: nothing');
  assert.equal(craftForge(s, 'silk-coating').ok, true); assert.deepEqual(s.bossForge.coat, { kind: 'silk', hits: 40 });
  const e: any = foe(); assert.equal(applyCoat(s, e, 30, 1000, null, world).did, 'encumber'); assert.equal(e.glyphSlow.factor, COATINGS.silk.slow.factor); assert.equal(s.bossForge.coat.hits, 39);
  const r = craftForge(s, 'sinew-wrap'); assert.match(r.message, /takes the Silk Coating's place/); assert.deepEqual(s.bossForge.coat, { kind: 'sinew', hits: 40 });
  assert.equal(applyCoat(s, foe(), 30, 0, null, world).did, 'cripple'); assert.deepEqual(calls.pop(), [1, true], 'the weapon\'s strength');
  craftForge(s, 'meltwater-coating'); const m: any = foe(); applyCoat(s, m, 30, 1000, null, world); assert.ok(soaked(m, 3999) && !soaked(m, 4001), 'Soaked 3 s');
  craftForge(s, 'ember-coating'); const f: any = foe(); applyCoat(s, f, 40, 1000, null, world); assert.deepEqual([f.glyphBurn.until, f.glyphBurn.dps], [3000, 10], 'burning 2 s');
  for (const id of COATING_IDS) assert.ok(COATINGS[id].hits > 0 && Object.values(FORGE_RECIPES).some((R: any) => R.coat === id), id);
  // the last hit takes it off
  s.bossForge.coat.hits = 1; const last = applyCoat(s, foe(), 10, 0, null, world); assert.equal(last.worn, 'Ember Coating'); assert.equal(s.bossForge.coat, null); assert.equal(bladeCoat(s), null);
});

test('in play: a melee hit spends the coating; a tool shot, a spell or the mortar never does', () => {
  const s = rich(opened()); craftForge(s, 'silk-coating'); const g: any = new Game(s, 0), e: any = foe(12, 10); g.enemies = [e];
  g.landHit(e, 20, 1000, 'melee'); assert.equal(s.bossForge.coat.hits, 39); assert.ok(e.glyphSlow);
  g.landHit(e, 20, 1000, { melee: true, rr: 0 }); assert.equal(s.bossForge.coat.hits, 38);
  g.landHit(e, 20, 1000, { glyphHost: 'tool', damage: 5 }); g.landHit(e, 20, 1000, { glyphHost: 'spell' }); g.landHit(e, 20, 1000, { hodMortar: true, ranged: true }); g.landHit(e, 20, 1000, null);
  assert.equal(s.bossForge.coat.hits, 38);
  s.bossForge.coat.hits = 1; g.landHit(e, 20, 1000, 'melee'); assert.equal(s.bossForge.coat, null); assert.match(g.message, /Silk Coating has worn off/);
});

// ------------------------------------------------------------------------------------------------ the trophies
test('the remaining trophies: at most +2 in all, read through characterStats, save.stats never written', () => {
  for (const id of TROPHY_IDS) { const T = BOSS_TROPHIES[id]; const sum = Object.values(T.adds).reduce((a: number, b: any) => a + b, 0); assert.ok(sum <= TROPHY_MAX_ADD && T.add === sum, id); }
  for (const id of ['hourLens', 'lodestonePendant', 'cornerCharm', 'hailheartLocket', 'giltBookmark', 'ribbonCharm']) assert.ok(BOSS_TROPHIES[id], id);
  const s = rich(opened()); s.stats.Finesse = 3; s.stats.Vigor = 2; const stats = JSON.stringify(s.stats), base = characterStats(s);
  for (const id of ['hourLens', 'lodestonePendant', 'cornerCharm', 'hailheartLocket', 'giltBookmark', 'ribbonCharm']) { const r = craftForge(s, `trophy:${id}`); assert.equal(r.ok, true, r.message); }
  assert.equal(craftForge(s, 'trophy:cornerCharm').ok, false, 'once');
  wearTrophy(s, 'cornerCharm'); assert.equal(trophyStats(s).Finesse, 4); assert.equal(trophyStats(s).Vigor, 3); assert.equal(trophyStats(s).Might, s.stats.Might);
  assert.equal(characterStats(s).maxHp - base.maxHp, 8, '+1 Vigor'); assert.equal(JSON.stringify(s.stats), stats);
  wearTrophy(s, 'giltBookmark'); assert.equal(trophyStats(s).Focus, 2); assert.equal(trophyStats(s).Resolve, 2); assert.equal(trophyStats(s).Finesse, 3);
  wearTrophy(s, 'ribbonCharm'); assert.equal(trophyStats(s).Might, 3); assert.equal(trophyStats(s), trophyStats(s), 'one reused object');
  const cards = cardRecipes(s, 'crownRibbon').map((r) => r.id); assert.ok(cards.includes('trophy:ribbonCharm')); assert.ok(cardRecipes(s, 'ashScale').some((r) => r.id === 'ember-coating'));
  assert.ok(cardRecipes(s, 'voidGlass').some((r) => r.id === 'void-rounds'));
});

// ------------------------------------------------------------------------------------------------ the Hod Mortar
const mortarGame = (shells = 3) => {
  const s = rich(opened()); assert.equal(craftForge(s, 'hod-mortar').ok, true); s.consumables.hodMortar = shells;
  const g: any = new Game(s, 0); g.enemies = []; g.projectiles = []; g.effects = []; s.lastAim = { x: 1, y: 0 }; return g;
};
test('the Hod Mortar: made once (K3 Wallwright), shells packed after it, a preset item', () => {
  const s = rich(opened()); assert.equal(craftForge(s, 'hod-shells').ok, false, 'no shells before the mortar'); assert.match(forgeMissing(s, 'hod-shells').join(), /Hod Mortar made first/);
  const before = { ...s.materials }; assert.equal(craftForge(s, 'hod-mortar').ok, true); assert.equal(s.bossForge.mortar, true); assert.equal(mortarShells(s), 5);
  assert.equal(s.materials.mortarKeystone, before.mortarKeystone - 6); assert.equal(s.materials.cinderIron, before.cinderIron - 12);
  assert.equal(craftForge(s, 'hod-mortar').ok, false, 'made once');
  assert.equal(craftForge(s, 'hod-shells').ok, true); assert.equal(mortarShells(s), 10); assert.equal(s.materials.cinderIron, before.cinderIron - 12 - 15);
  s.consumables.hodMortar = 97; assert.equal(craftForge(s, 'hod-shells').ok, false, 'never past the cap');
  assert.ok(BUTTON_ITEMS.includes(HOD_MORTAR.item));
  const t = journey(); const g: any = new Game(t, 0); assert.equal(fireHodMortar(g, 0).ok, false, 'not built: refused');
});

test('a shell lands on the marked spot (the foe in the cone), bursts on all near, spends one; the cooldown refuses and spends nothing', () => {
  const g = mortarGame(3), p = g.player, a: any = foe(Math.round(p.x) + 4, Math.round(p.y)), b: any = foe(Math.round(p.x) + 5, Math.round(p.y)), far: any = foe(Math.round(p.x) + 4, Math.round(p.y) + 6);
  for (const q of [a, b, far]) { q.x = p.x + (q === a ? 4 : q === b ? 5 : 4); q.y = p.y + (q === far ? 6 : 0); } g.enemies = [a, b, far];
  const at = mortarLanding(g, p.x + .5, p.y + .45, 1, 0, { x: 0, y: 0 }); assert.ok(Math.abs(at.x - (a.x + .5)) < 1e-9 && Math.abs(at.y - (a.y + .45)) < 1e-9, 'the nearest foe in the cone');
  const r = fireHodMortar(g, 1000); assert.equal(r.ok, true, r.message); assert.equal(mortarShells(g.save), 2);
  assert.equal(fireHodMortar(g, 1500).ok, false); assert.equal(mortarShells(g.save), 2, 'refused: nothing spent');
  const S = g.hodMortar.shells.find((q: any) => q.on); assert.ok(S && Math.abs(S.tx - (a.x + .5)) < 1e-6, 'the landing is marked from the start');
  let t = 1000; for (let i = 0; i < 120 && liveMortar(g) && g.hodMortar.shells.some((q: any) => q.on); i++) { t += 16; tickHodMortar(g, .016, t); }
  assert.ok(a.hp < 500 && b.hp < 500, 'both in the blast'); assert.equal(far.hp, 500, 'outside the blast');
  assert.ok(g.hodMortarPower() > HOD_MORTAR.base); assert.ok(fireHodMortar(g, 1000 + HOD_MORTAR.cooldown * 1000).ok);
});

test('the Hod Mortar fired every frame for 60 s with its cooldown wiped: pools bounded, nothing NaN', () => {
  const g = mortarGame(99), p = g.player; const foes = Array.from({ length: 6 }, (_, i) => { const q: any = foe(0, 0); q.x = p.x + 2 + i; q.y = p.y; q.hp = q.maxHp = 1e9; return q; }); g.enemies = foes;
  let t = 0, fired = 0; for (let i = 0; i < 60 * 60; i++) { t += 1000 / 60; g.hodMortarReadyAt = 0; g.save.consumables.hodMortar = 99; if (fireHodMortar(g, t).ok) fired++; tickHodMortar(g, 1 / 60, t);
    assert.ok(g.hodMortar.shells.length === HOD_MORTAR.pools.shells && g.hodMortar.booms.length === HOD_MORTAR.pools.booms); }
  assert.ok(fired > 100, String(fired)); assert.ok(fired < 60 * 60, "never more shells in the air than the pool"); for (const q of foes) assert.ok(Number.isFinite(q.hp), String(q.hp)); assert.ok(foes[0].hp < 1e9 && foes[1].hp < 1e9, 'the marked foe and its neighbour struck'); assert.equal(foes[5].hp, 1e9, 'never past the blast');
  for (const S of g.hodMortar.shells) for (const k of ['x', 'y', 'z', 't', 'power']) assert.ok(Number.isFinite(S[k]), k);
  assert.ok(liveMortar(g) <= HOD_MORTAR.pools.shells + HOD_MORTAR.pools.booms);
});

// ------------------------------------------------------------------------------------------------ Sunglass weapon skins
test('Sunglass: one for each weapon and tool type, palette only, made at the forge (3 glass + 4 dust, K1), worn at once, hidden in the Wardrobe until made', () => {
  assert.equal(COSMETIC_FORGED.length, COSMETIC_TYPES.length);
  for (const c of COSMETIC_FORGED) { assert.equal(cosmetic(c.id), c); assert.ok(forgedSkin(c.id)); assert.equal(c.close.palette, 'sunglass'); assert.equal(c.close.shape, null); assert.ok(!COSMETICS.includes(c), 'never in a cache'); assert.ok(skinsForType(c.type).includes(c)); assert.equal(c.id, `sunglass:${c.type}`); }
  const P = CLOSE_VIEW_SKIN_PALETTES.sunglass; assert.ok(P && CLOSE_VIEW_SKIN_EMISSIVE.includes(P.light), 'its light an existing emissive colour');
  for (const [type, profile] of [['salvage-blade', 'salvage-blade'], ['cinder-pike', 'cinder-pike'], ['quandrix-staff', 'quandrix-staff'], ['spark-coil', 'spark-coil'], ['carbine', 'carbine'], ['blunderbuss', 'blunderbuss']]) {
    const base = heroGearParts(profile), skinned = heroGearParts(profile, `sunglass:${type}`); assert.ok(triangleCount(skinned) <= 96 && triangleCount(skinned) >= triangleCount(base), `${type}: ${triangleCount(skinned)}`);
    for (const q of skinned) for (let i = 0; i < q.mesh.length; i++) assert.ok(Number.isFinite(q.mesh[i])); }
  const s = rich(opened()); s.codex.kills.gnomon = 0; const shown = sunglassShown(s); assert.ok(shown.length >= 1 && shown.length <= 2, String(shown));
  const id = shown[0], type = cosmetic(id).type; assert.ok(cardRecipes(s, 'gnomonGlass').some((r) => r.id === id));
  const rowsBefore = wardrobeSkinRows(s).find((r) => r.type === type).skins.map((q: any) => q.id); assert.ok(!rowsBefore.includes(id), 'not offered at the Wardrobe before it is made');
  assert.match(forgeMissing(s, id).join(), /1 more Gnomon kill/); s.codex.kills.gnomon = 1;
  const glass = s.materials.gnomonGlass, r = craftForge(s, id); assert.equal(r.ok, true, r.message); assert.ok(ownsSkin(s, id)); assert.equal(wornSkin(s, type), id); assert.equal(s.materials.gnomonGlass, glass - 3);
  assert.ok(wardrobeSkinRows(s).find((r) => r.type === type).skins.some((q: any) => q.id === id && q.owned)); assert.equal(craftForge(s, id).ok, false, 'once');
});

// ------------------------------------------------------------------------------------------------ the forge table
test('the forge table: laid beside Sela on load, never generated; a cold anvil before ring 250 (2026-12-29; was 500), the Boss Forge after; the Refuge digest unchanged', () => {
  // the generated Refuge is byte-identical (the pinned digest of origin/main, release 1503)
  const digest = (seed: string) => createHash('sha256').update(JSON.stringify(generateRegion(seed, 0, 0, 1))).digest('hex').slice(0, 16);
  assert.equal(digest('CINDER-VERGE-47'), '577a2d6a0f2a5a8f'); assert.equal(digest('BOSS-FORGE'), 'f32c24bd864cd8ee');
  assert.ok(!generateRegion('BOSS-FORGE', 0, 0, 1).objects.some((o: any) => o.kind === FORGE_TABLE.kind));
  // every other object at the loaded Refuge stands exactly where it stood (the pinned load digest of origin/main)
  const town = (seed: string) => { const s = journey(seed); const g: any = new Game(s, 0); const objs = g.map.objects.filter((o: any) => o.kind !== FORGE_TABLE.kind); return [g, createHash('sha256').update(JSON.stringify({ objs, tiles: g.map.tiles })).digest('hex').slice(0, 16)]; };
  const [g, d1] = town('CINDER-VERGE-47'), [, d2] = town('BOSS-FORGE'); assert.equal(d1, '5f9b3a1a46b8fe2d'); assert.equal(d2, '225411505e41a966');
  const tables = g.map.objects.filter((o: any) => o.kind === FORGE_TABLE.kind); assert.equal(tables.length, 1);
  const T = tables[0], sela = g.map.objects.find((o: any) => o.id === 'keeper-sela'); assert.ok(Math.hypot(T.x - sela.x, T.y - sela.y) <= FORGE_TABLE.besideSela);
  assert.equal(layForgeTable(g.map, 0, 0), null, 'once'); assert.equal(layForgeTable({ tiles: [{}], objects: [] }, 1, 0), null, 'only the Refuge');
  const s = g.save; assert.deepEqual(validActions(T, s), ['inspect']); assert.match(applyInteraction(T, 'inspect', s).message, /cold anvil.*ring 250.*sections out/);
  assert.equal(applyInteraction(T, 'bossforge', s).ok, false, 'no forge before the unlock');
  s.explored['400,320'] = true; ensureBossForge(s); assert.deepEqual(validActions(T, s), ['bossforge', 'inspect']);
  const r = applyInteraction(T, 'bossforge', s); assert.equal(r.ok, true); assert.equal(r.transition, 'bossforge'); assert.equal(forgeTableText(s), FORGE_TABLE.lit);
  // reloaded: one table, not two
  const back: any = new Game(deserializeSave(serializeSave(g.exportSnapshot(100))), 900000); assert.equal(back.map.objects.filter((o: any) => o.kind === FORGE_TABLE.kind).length, 1);
});

// ------------------------------------------------------------------------------------------------ material sources
test('every boss material a recipe names drops from its boss on defeat', () => {
  const kinds: Record<string, string> = { unfolder: 'unfolder', belfry: 'belfry', hoopwarden: 'hoopwarden', wallwright: 'wallwright', kitefather: 'kitefather', gnomon: 'gnomon', lodestarKeel: 'lodestarKeel', errata: 'errata', stormwheel: 'stormwheel', sidelong: 'sidelong', gnashmane: 'gnashmane', kaiju: 'kaiju', lumenLynx: 'lumenLynx', stalker: 'stalker', questingBeast: 'questingBeast' }; // (2026-12-29: the new beasts', the Stalker's and the Questing Beast's, added deliberately)
  const named = new Set(Object.values(FORGE_RECIPES).map((R: any) => R.material)); for (const T of Object.values(BOSS_TROPHIES) as any[]) named.add(T.material);
  for (const [k, M] of Object.entries(BOSS_MATERIALS) as any) { if (!named.has(k) && !Object.values(FORGE_RECIPES).some((R: any) => R.cost?.[k])) continue;
    const s = journey(); const e: any = { kind: kinds[M.boss], [M.boss]: true, hp: 0 };
    const drop = bossMaterialDrop(s, e, false); assert.ok(drop && drop.material === k && s.materials[k] >= 1, `${k} from ${M.boss}: ${e.kind}`); }
  for (const [k, M] of Object.entries(HELMET_MATERIALS) as any) { assert.ok(named.has(k), `${k} has a forge recipe`);
    const s = journey(), e: any = M.beast === 'hitchcrown' ? { kind: 'hitchcrown', hitchcrown: true } : { worldBeast: M.beast }; const drop = helmetMaterialDrop(s, e); assert.ok(drop && s.materials[k] === 1, k); }
  for (const k of named) assert.ok(BOSS_MATERIALS[k] || HELMET_MATERIALS[k], `${k} is a material in the game`);
  assert.ok(Object.keys(BOSS_HELMET_RECIPES).length);
});

// ------------------------------------------------------------------------------------------------ the save
test('save: the coating, the mortar, its shells and every round kind come back on exact resume; damaged records made sound; a new journey writes none', () => {
  const s = rich(opened()); craftForge(s, 'meltwater-coating'); s.bossForge.coat.hits = 17; s.bossForge.coat.extra = 'keep'; craftForge(s, 'hod-mortar'); s.consumables.hodMortar = 12;
  s.rounds.special = { rime: 9, leafcut: 4 }; s.rounds.load = 'rime'; s.bossForge.trophies.cornerCharm = true; s.bossForge.worn = 'cornerCharm';
  const g: any = new Game(s, 0), back: any = new Game(deserializeSave(serializeSave(g.exportSnapshot(100))), 900000).save;
  assert.deepEqual(back.bossForge.coat, { kind: 'meltwater', hits: 17, extra: 'keep' }); assert.equal(back.bossForge.mortar, true); assert.equal(back.consumables.hodMortar, 12);
  assert.deepEqual(back.rounds.special, { rime: 9, leafcut: 4 }); assert.equal(back.rounds.load, 'rime'); assert.equal(back.bossForge.worn, 'cornerCharm');
  const d: any = journey(); d.bossForge = { coat: { kind: 'tar', hits: 9 }, mortar: 'yes' }; d.consumables.hodMortar = 1e9; ensureBossForge(d);
  assert.equal(d.bossForge.coat, null); assert.equal(d.bossForge.mortar, false); assert.equal(d.consumables.hodMortar, HOD_MORTAR.cap);
  const e: any = journey(); e.bossForge = { coat: { kind: 'silk', hits: 5000 } }; ensureBossForge(e); assert.equal(e.bossForge.coat.hits, COATINGS.silk.hits, 'clamped to a coating\'s hits');
  const m: any = migrateSave(JSON.parse(JSON.stringify(e))); assert.deepEqual(m.bossForge.coat, { kind: 'silk', hits: 40 });
  const f: any = freshSave(); assert.equal('coat' in f.bossForge, false); assert.equal('mortar' in f.bossForge, false); assert.equal(f.consumables.hodMortar, undefined);
});
