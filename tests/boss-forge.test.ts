// The Boss Forge, phase 1 (Tim, 2026-12-28: "the boss forge... only becomes available... more than 500 squares out from the ember
// refuge"): the ring-250 unlock (2026-12-29; was ring 500), the cards' recipes (the cosmetics through their own crafters), five attribute trophies read through
// characterStats, and the Snare and Peal special rounds with their spend order and effects.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, characterStats, statRank } from '../src/game.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';
import { createCombatant } from '../src/combat.ts';
import { validActions, applyInteraction } from '../src/interactions.ts';
import { ownsSkin } from '../src/cosmetics.ts';
import { BOSS_FORGE, BOSS_TROPHIES, TROPHY_IDS, TROPHY_MAX_ADD, FORGE_RECIPES, ensureBossForge, bossForgeOpen, bossForgeReached, craftForge, forgeMissing, cardRecipes, forgeCardMaterials, recipeShown, wearTrophy, trophyStats, applyRoundStatus } from '../src/boss-forge.ts';
import { ROUNDS, ROUND_KINDS, spendRound, roundsLabel, setLoadedRound, loadedRound, ensureRounds, roundDamage } from '../src/tool-forms.ts';
import { RANGED_WEAPONS } from '../src/items.ts';

const journey = () => { const s: any = freshSave(); s.seed = 'BOSS-FORGE'; return s; };
const opened = () => { const s = journey(); s.explored['400,320'] = true; ensureBossForge(s); return s; };
const sela = () => ({ id: 'keeper-sela', kind: 'npc', name: 'Sela Rook', x: 16, y: 18, actions: ['speak', 'upgrade', 'attune', 'attack', 'standDown'] });

test('the gate: past ring 250 from the Ember Refuge (2026-12-29; was 500), by farthest reach, never by holding a material', () => {
  assert.deepEqual(BOSS_FORGE.tiers.map((T: any) => T.ring), [250, 500]);
  const s = journey(); assert.equal(bossForgeOpen(s), false); assert.deepEqual({ ...s.bossForge }, { v: 1, unlocked: false, deep: false, made: {}, trophies: {}, worn: null });
  s.materials.kiteSilk = 9; s.materials.belfryStone = 9; ensureBossForge(s); assert.equal(bossForgeOpen(s), false, 'a material held does not open it');
  assert.equal(bossForgeReached(s, 150, 150), null, 'ring 212');
  assert.equal(bossForgeReached(s, 250, 0), null, 'ring 250 itself is not past it');
  assert.equal(validActions(sela(), s).includes('bossforge'), false, 'Sela has no Boss Forge action before');
  assert.equal(craftForge(s, 'snare-rounds').ok, false, 'nothing is made before');
  const n = bossForgeReached(s, 200, 160); assert.ok(n && /BOSS FORGE/.test(n.title) && /ring 250/.test(n.detail), 'ring 256: a notice');
  assert.equal(bossForgeOpen(s), true);
  assert.equal(s.narrative.journal.filter((j: any) => j.recordId === 'boss-forge-unlocked').length, 1, 'one Journal line');
  assert.equal(bossForgeReached(s, 300, 0), null, 'only once');
  const acts = validActions(sela(), s); assert.ok(acts.includes('bossforge')); assert.equal(acts[acts.indexOf('upgrade') + 1], 'bossforge');
  assert.equal(applyInteraction(sela(), 'bossforge', s, 'overworld:0,0').transition, 'bossforge');
});

test('an old journey already past ring 250 unlocks on load, with its Journal line', () => {
  const old: any = JSON.parse(JSON.stringify(journey())); delete old.bossForge; old.explored['-190,-170'] = true; // ring 255
  const m: any = migrateSave(old); assert.equal(m.bossForge.unlocked, true); assert.equal(m.bossForge.deep, false);
  assert.ok(m.narrative.journal.some((j: any) => j.recordId === 'boss-forge-unlocked'));
  const near: any = JSON.parse(JSON.stringify(journey())); delete near.bossForge; near.explored['175,175'] = true; // ring 247
  assert.equal((migrateSave(near) as any).bossForge.unlocked, false);
  const again: any = migrateSave(JSON.parse(JSON.stringify(m))); assert.equal(again.narrative.journal.filter((j: any) => j.recordId === 'boss-forge-unlocked').length, 1);
});

test('a craft spends exactly its needs; the cards show only recipes of materials in the game', () => {
  const s = opened(); s.codex.kills = { kitefather: 3, belfry: 1 };
  s.materials.kiteSilk = 1; s.materials.cinderIron = 6; s.rounds.loaded = 0;
  assert.deepEqual(forgeMissing(s, 'snare-rounds'), []);
  const r = craftForge(s, 'snare-rounds'); assert.equal(r.ok, true, r.message);
  assert.equal(s.materials.kiteSilk, 0); assert.equal(s.materials.cinderIron, 0);
  assert.equal(s.rounds.special.snare, 25); assert.equal(s.rounds.load, 'snare', 'the first batch is loaded'); assert.equal(s.bossForge.made['snare-rounds'], 1);
  assert.equal(craftForge(s, 'snare-rounds').ok, false, 'now short'); assert.equal(s.rounds.special.snare, 25);
  // a trophy, once
  Object.assign(s.materials, { kiteSilk: 4, wood: 10, lumenDust: 4 });
  assert.equal(craftForge(s, 'trophy:spinnersSpool').ok, true); assert.deepEqual([s.materials.kiteSilk, s.materials.wood, s.materials.lumenDust], [0, 0, 0]);
  Object.assign(s.materials, { kiteSilk: 4, wood: 10, lumenDust: 4 });
  assert.equal(craftForge(s, 'trophy:spinnersSpool').ok, false, 'a trophy is made once'); assert.equal(s.materials.kiteSilk, 4);
  // a cosmetic through its own crafter
  Object.assign(s.materials, { belfryStone: 5, cinderIron: 8, lumenDust: 10 });
  const c = craftForge(s, 'seraph:armour'); assert.equal(c.ok, true, c.message); assert.equal(ownsSkin(s, 'seraph:armour'), true);
  assert.deepEqual([s.materials.belfryStone, s.materials.cinderIron, s.materials.lumenDust], [0, 0, 0]);
  // cards
  assert.ok(forgeCardMaterials(s).includes('kiteSilk') && forgeCardMaterials(s).includes('belfryStone'), 'felled bosses have cards');
  const belfry = cardRecipes(s, 'belfryStone').map((q) => q.id);
  for (const id of ['seraph:armour', 'belfry-cowl:head', 'peal-rounds', 'trophy:tollStone']) assert.ok(belfry.includes(id), id);
  for (const id of Object.keys(FORGE_RECIPES)) if (FORGE_RECIPES[id].later) assert.equal(recipeShown(id), false, `${id} is hidden`);
  for (const m of ['mortarKeystone', 'lodeIron']) assert.ok(Object.values(FORGE_RECIPES).some((q: any) => q.material === m && q.group === 'mount' && !q.later), `${m}: its phase 3 mount listed`); // phase 3 (2026-12-29) makes the mounts: tests/boss-forge-3.test.ts
});

test('the kill gate refuses and spends nothing', () => {
  const s = opened(); s.codex.kills = { kitefather: 2 }; Object.assign(s.materials, { kiteSilk: 9, wood: 20, lumenDust: 9 });
  const before = { ...s.materials }, r = craftForge(s, 'trophy:spinnersSpool');
  assert.equal(r.ok, false); assert.match(r.message, /1 more Kitefather kill/); assert.deepEqual(s.materials, before); assert.equal(s.bossForge.trophies.spinnersSpool, undefined);
  s.codex.kills.kitefather = 3; assert.equal(craftForge(s, 'trophy:spinnersSpool').ok, true);
});

test('a worn trophy raises the attribute in characterStats; save.stats is never written; one at a time', () => {
  const s = opened(); s.stats.Vigor = 4; const stats = JSON.stringify(s.stats), base = characterStats(s);
  for (const id of TROPHY_IDS) { assert.ok(BOSS_TROPHIES[id].add <= TROPHY_MAX_ADD); s.bossForge.trophies[id] = true; }
  assert.equal(wearTrophy(s, 'rimBand').ok, true);
  const up = characterStats(s); assert.equal(up.maxHp - base.maxHp, 16, '+2 Vigor = +16 health'); assert.equal(JSON.stringify(s.stats), stats);
  assert.equal(trophyStats(s), trophyStats(s), 'one reused object'); assert.equal(trophyStats(s).Vigor, 6);
  wearTrophy(s, 'keystoneCharm'); assert.equal(trophyStats(s).Vigor, 4, 'one worn at a time'); assert.equal(statRank(s, 'Might'), 3);
  assert.ok(characterStats(s).meleeBonus > base.meleeBonus); assert.equal(JSON.stringify(s.stats), stats);
  wearTrophy(s, null); assert.equal(trophyStats(s), s.stats, 'none worn: save.stats itself'); assert.deepEqual(characterStats(s), base);
  const t = journey(); assert.equal(wearTrophy(t, 'rimBand').ok, false, 'not owned');
});

test('the spend order: the loaded special kind, then empowered, then the belt, then cinder iron', () => {
  const s = journey(); s.rounds.loaded = 1; s.rounds.empowered = 1; s.materials.cinderIron = 2; s.rounds.special = { snare: 2, peal: 3 };
  assert.equal(loadedRound(s), null, 'nothing loaded yet'); assert.equal(setLoadedRound(s, 'snare').ok, true);
  assert.deepEqual([1, 2, 3, 4, 5, 6].map(() => spendRound(s, 0)), ['snare', 'snare', 'empowered', 'ordinary', 'ordinary', null]);
  assert.equal(s.rounds.special.peal, 3, 'an unloaded kind is kept'); assert.equal(s.materials.cinderIron, 0);
  assert.equal(roundDamage('snare'), 1); assert.equal(roundDamage('peal'), 1);
  for (const k of Object.keys(ROUND_KINDS)) assert.ok(roundDamage(k) <= 1.15);
  setLoadedRound(s, 'peal'); assert.match(String(roundsLabel(s, RANGED_WEAPONS['Spark Coil'] || { name: 'Spark Coil' })), /^◎3$/);
});

test('Snare: every hit slows; the third within 3 s roots, once per 4 s a foe; a boss is only slowed', () => {
  const S = ROUND_KINDS.snare.snare, e: any = { id: 'a', hp: 100 }, shot = (seq: number) => ({ round: 'snare', roundSeq: seq, dx: 1, dy: 0 });
  assert.equal(applyRoundStatus(e, shot(1), 1000, null), 'slow'); assert.equal(e.glyphSlow.factor, S.slow.factor); assert.equal(e.glyphSlow.until, 1000 + S.slow.ms);
  assert.equal(applyRoundStatus(e, shot(1), 1050, null), 'slow', 'a pellet of the same round counts once');
  assert.equal(applyRoundStatus(e, shot(2), 1200, null), 'slow');
  assert.equal(applyRoundStatus(e, shot(3), 1400, null), 'root'); assert.equal(e.glyphSlow.factor, S.root.factor); assert.equal(e.glyphSlow.until, 1400 + S.root.ms);
  let roots = 0; for (let t = 1500, q = 4; t < 1400 + S.root.cooldownMs; t += 200, q++) if (applyRoundStatus(e, shot(q), t, null) === 'root') roots++;
  assert.equal(roots, 0, 'no second root inside the cooldown');
  const t0 = 1400 + S.root.cooldownMs; applyRoundStatus(e, shot(100), t0, null); applyRoundStatus(e, shot(101), t0 + 100, null);
  assert.equal(applyRoundStatus(e, shot(102), t0 + 200, null), 'root', 'roots again after 4 s');
  const f: any = { id: 'f', hp: 100 }; applyRoundStatus(f, shot(1), 0, null); applyRoundStatus(f, shot(2), 3500, null);
  assert.equal(applyRoundStatus(f, shot(3), 3600, null), 'slow', 'three hits must fall within 3 s');
  for (const [b, cls] of [[{ id: 'b', boss: true }, 'boss'], [{ id: 'w', worldBeast: 'x' }, null], [{ id: 'r' }, 'revenant']] as any) {
    for (let i = 0; i < 12; i++) assert.equal(applyRoundStatus(b, shot(i), i * 100, cls), 'slow', 'a boss is never rooted');
    assert.equal(b.glyphSlow.factor, S.slow.factor);
  }
});

test('Peal: a stagger on ordinary foes (capped); a boss is only knocked back, at most once each cooldown', () => {
  const P = ROUND_KINDS.peal.peal, e: any = { id: 'a', hitStun: .18 }, shot = { round: 'peal', roundSeq: 1, dx: 3, dy: 4 };
  assert.equal(applyRoundStatus(e, shot, 0, null), 'stagger'); assert.ok(Math.abs(e.hitStun - (.18 + P.stagger.s)) < 1e-9);
  for (let i = 0; i < 9; i++) applyRoundStatus(e, shot, i, 'elite'); assert.equal(e.hitStun, P.stagger.cap);
  const b: any = { id: 'b', boss: true, hitStun: 0 }, pushes: number[][] = [], nudge = (_q: any, dx: number, dy: number) => pushes.push([dx, dy]);
  assert.equal(applyRoundStatus(b, shot, 1000, 'boss', nudge), 'knock'); assert.equal(b.hitStun, 0, 'never staggered');
  assert.ok(Math.abs(pushes[0][0] - .6 * P.knock.boss) < 1e-9 && Math.abs(pushes[0][1] - .8 * P.knock.boss) < 1e-9);
  assert.equal(applyRoundStatus(b, shot, 1000 + P.knock.cooldownMs - 1, 'boss', nudge), ''); assert.equal(pushes.length, 1);
  assert.equal(applyRoundStatus(b, shot, 1000 + P.knock.cooldownMs, 'boss', nudge), 'knock');
});

test('in play: a shot fired on a loaded Snare round is tagged, and landing it slows the foe', () => {
  const s = opened(); s.rounds.special = { snare: 3 }; s.rounds.load = 'snare'; s.materials.cinderIron = 0; s.rounds.loaded = 0;
  s.equipment.secondary = { id: 'secondary-needle-caster', name: 'Needle Caster', slot: 'secondary', tier: 'relic', power: 10 };
  const g: any = new Game(s, 0); g.enemies = []; g.projectiles = []; g.effects = []; s.lastAim = { x: 1, y: 0 }; g.player.attackReadyAt = 0;
  assert.equal(g.fireSecondary(5000, { x: 1, y: 0 }), true); assert.equal(s.rounds.special.snare, 2);
  const p = g.projectiles.find((q: any) => q.round === 'snare'); assert.ok(p, 'tagged'); assert.ok(Number.isFinite(p.roundSeq));
  const e: any = Object.assign(createCombatant('rootBrute', 14, 10), { id: 'dummy', hp: 500, maxHp: 500 });
  g.enemies = [e]; g.landHit(e, 5, 5100, p); assert.ok(e.glyphSlow && e.glyphSlow.factor === ROUND_KINDS.snare.snare.slow.factor);
  assert.match(String(roundsLabel(s, { name: 'Needle Caster' })), /^≈2$/);
});

test('exact resume: the loaded round, its counts and the worn trophy come back; unknown fields are kept', () => {
  const s = opened(); s.rounds.special = { snare: 7, peal: 4, future: 2 }; s.rounds.load = 'peal'; s.rounds.extra = 'keep';
  s.bossForge.trophies.foldSeal = true; s.bossForge.worn = 'foldSeal'; s.bossForge.later = { x: 1 }; s.bossForge.made = { 'peal-rounds': 2, weird: 'x' };
  const g: any = new Game(s, 0), back: any = new Game(deserializeSave(serializeSave(g.exportSnapshot(100))), 900000).save;
  assert.equal(back.rounds.load, 'peal'); assert.deepEqual(back.rounds.special, { snare: 7, peal: 4, future: 2 }); assert.equal(back.rounds.extra, 'keep');
  assert.equal(back.bossForge.worn, 'foldSeal'); assert.equal(back.bossForge.unlocked, true); assert.deepEqual(back.bossForge.later, { x: 1 }); assert.deepEqual(back.bossForge.made, { 'peal-rounds': 2 });
  assert.equal(trophyStats(back).Focus, (Number(back.stats.Focus) || 1) + 2);
  // damaged records made sound
  const d: any = journey(); d.bossForge = { worn: 'rimBand', trophies: { rimBand: 'yes', nope: true }, unlocked: 'true' }; d.rounds = { special: [], load: 5, empowered: 1, loaded: 3 };
  ensureBossForge(d); ensureRounds(d); assert.equal(d.bossForge.worn, null); assert.deepEqual(d.bossForge.trophies, {}); assert.equal(d.bossForge.unlocked, false);
  assert.deepEqual(d.rounds.special, {}); assert.equal(d.rounds.load, null); assert.equal(spendRound(d, 0), 'empowered');
  assert.deepEqual(freshSave().rounds, { v: 1, empowered: 0, loaded: ROUNDS.belt }, 'a new journey writes no special rounds');
});
