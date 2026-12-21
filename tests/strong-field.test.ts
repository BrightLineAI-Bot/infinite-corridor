// Strong field monsters, and the Foundry Bailiffs kept out of the waves (Tim, 2026-12-21: "keep the Bailiffs out of the fractured
// frenzies packs... they're stronger monsters"; "double the health of each Bailiff"; the Augerjaw, the crocodile and the crab "are
// coming in as swarms... there can be a couple of them in a room... they should be stronger... like the Omens").
// The swarms were Fractured and Frenzied copies: a pack, wave, Warden call, Rite wave or guardian add took the kind of a lesser world
// beast or a Bailiff from the creatures present and made untuned look-alikes. Now named one-of creatures (monster-pack.ts
// neverInPacks) are never copied; the lesser beasts take STRONG_FIELD over their Margin Warden power; a Bailiff holds two thirds of
// the Stalker's health (its Sentry unchanged); a creature saved under the older numbers comes back at today's, its wounds kept.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game, characterStats, stalkerBaseVitals } from '../src/game.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';
import { createCombatant } from '../src/combat.ts';
import { MONSTER_PACK, PACK_KINDS, STRONG_FIELD, strongFieldKind, strongFieldTune, neverInPacks, tuneGatePredator } from '../src/monster-pack.ts';
import { FRACTURED, densityPacks } from '../src/fractured.ts';
import { BRUISER_POWER, BRUISER_KINDS, TURRET_KIND, tuneBruiser, tuneTurret } from '../src/bruisers.ts';
import { MIRE_KIND, IRON_KIND, LESSER_BEASTS, tuneCroc } from '../src/croc-burrow.ts';
import { MIRE_CROCS, mireCrocSpawns } from '../src/mire-croc.ts';
import { IRON_CROCS, ironCrocSpawns } from '../src/iron-croc.ts';
import { LAND_CRABS, landCrabSpawns } from '../src/land-crab.ts';
import { RULES as MARGIN_RULES } from '../src/marginalia.ts';
import { RARE } from '../src/fractured.ts';
import { SHAMAN } from '../src/affixes.ts';

const flat = (kind = 'grass') => ({ tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: (i / 32) | 0, kind, elev: 0 })), objects: [], enemySpawns: [] });
const restore = (g, now = 5000) => { const r: any = new Game(deserializeSave(serializeSave(g.exportSnapshot(now))), now + 500); r.rx = g.rx; r.ry = g.ry; r.loadArea('overworld', false); return r; };

test('the table: the lesser world beasts are the strong field monsters; named one-ofs are never copied into packs', () => {
  assert.deepEqual([...STRONG_FIELD.kinds], ['landCrab', MIRE_KIND, IRON_KIND]); assert.deepEqual([...STRONG_FIELD.kinds], [...LESSER_BEASTS]);
  for (const k of STRONG_FIELD.kinds) { const P = MONSTER_PACK[k]; assert.ok(P && P.unique && P.prototypeOnly, k); assert.ok(strongFieldKind(k) && neverInPacks(k), k); }
  for (const k of [...BRUISER_KINDS, TURRET_KIND, 'greatOctopus', 'skyWhale', 'mushroomGuy', 'npc']) assert.ok(neverInPacks(k), `${k}: never in a pack`);
  for (const k of PACK_KINDS) if (!MONSTER_PACK[k].prototypeOnly) assert.ok(!neverInPacks(k), `${k}: an ordinary creature is still copied`);
  for (const k of FRACTURED.fallback) assert.ok(!neverInPacks(k));
  assert.ok(STRONG_FIELD.perSection === 2, 'alone or a pair, never more');
  assert.ok(STRONG_FIELD.hp > 1 && STRONG_FIELD.hp <= 2, 'tougher, not a world beast'); assert.ok(STRONG_FIELD.damage > 1 && STRONG_FIELD.damage <= 1.25, 'harder hitting, never far past its kit');
  assert.ok(STRONG_FIELD.xp >= RARE.xp && STRONG_FIELD.drops >= RARE.drops, 'worth at least a rare'); assert.equal(STRONG_FIELD.scale, 1);
  const c: any = strongFieldTune({ kind: IRON_KIND, maxHp: 1000, hp: 1000, damage: 100 }); assert.deepEqual([c.maxHp, c.hp, c.damage, c.baseDamage, c.strongField, c.strongVitals], [1500, 1500, 110, 110, true, STRONG_FIELD.version]);
  const o: any = { kind: 'ashling', maxHp: 10, hp: 10, damage: 2 }; assert.deepEqual(strongFieldTune(o), { kind: 'ashling', maxHp: 10, hp: 10, damage: 2 }, 'an ordinary creature is untouched');
});

test('natural spawns: a lesser beast comes alone or as a pair (never more), one family a section; the spawners are unchanged (version 1)', () => {
  assert.equal(MIRE_CROCS.version, 1); assert.equal(IRON_CROCS.version, 1); assert.equal(LAND_CRABS.version, 1);
  const m = flat(); let seen = 0, pairs = 0;
  for (let i = 0; i < 3000; i++) { const rx = 10 + (i % 60), ry = -30 + Math.floor(i / 60);
    for (const lay of [landCrabSpawns, mireCrocSpawns, ironCrocSpawns]) { const L = lay(m, 'SF', rx, ry, 1); if (!L.length) continue; seen++; if (L.length === 2) pairs++; assert.ok(L.length <= STRONG_FIELD.perSection); assert.equal(new Set(L.map((q) => q.kind)).size, 1); } }
  assert.ok(seen > 100 && pairs > 0 && pairs < seen / 2, `${seen} sections, ${pairs} pairs: pairs are the rarer`);
  // one family a section: a section already holding a lesser beast gets no other
  for (const lay of [mireCrocSpawns, ironCrocSpawns]) for (let i = 0; i < 400; i++) assert.deepEqual(lay({ ...flat(), enemySpawns: [{ kind: 'landCrab', x: 3, y: 3 }] }, 'SF', 10 + i, 7, 1), []);
});

test('Fractured density packs: never a copy of a Bailiff or a lesser beast; an area without one lays exactly the packs it always did', () => {
  const mode = FRACTURED.modes.frenzied, open = (x, y) => x > 0 && y > 0 && x < 31 && y < 31, copyable = (k) => !neverInPacks(k);
  const mixed = [{ kind: IRON_KIND, x: 10, y: 10, croc: true }, { kind: 'bruiserSkull', x: 14, y: 12, bruiser: true }, { kind: 'bruiserCone', x: 15, y: 13 }, { kind: 'ashenHound', x: 20, y: 20 }];
  for (let a = 0; a < 40; a++) { const out = densityPacks('SF', `area-${a}`, mode, mixed, [], open, 8, copyable); assert.ok(out.length > 0); assert.ok(out.every((q) => q.kind === 'ashenHound' || q.kind === 'ashling' || q.kind === 'veilMoth' || !neverInPacks(q.kind)), out.map((q) => q.kind).join()); assert.ok(!out.some((q) => neverInPacks(q.kind))); }
  const only = [{ kind: 'landCrab', x: 10, y: 10 }, { kind: MIRE_KIND, x: 20, y: 20 }];
  for (let a = 0; a < 20; a++) for (const q of densityPacks('SF', `crab-${a}`, mode, only, [], open, 2, copyable)) assert.ok(FRACTURED.fallback.includes(q.kind) || (q.fracShaman && q.kind === SHAMAN.kind), `only lesser beasts here: the fallback kinds (${q.kind})`);
  const plain = [{ kind: 'ashenHound', x: 10, y: 10 }, { kind: 'rootBrute', x: 20, y: 18 }, { kind: 'glassMite', x: 6, y: 25 }];
  for (let a = 0; a < 40; a++) assert.deepEqual(densityPacks('SF', `plain-${a}`, mode, plain, [], open, 6, copyable), densityPacks('SF', `plain-${a}`, mode, plain, [], open, 6), 'byte-identical without one');
});

// A section with a crocodile, played Frenzied.
function crocFrenzy(kind = IRON_KIND, seed = 'CROC-0', at = [8, -9]) {
  const s: any = freshSave(); s.seed = seed; s.maxHp = 1e7; s.fractured = 'frenzied'; const g: any = new Game(s, 0); g.rx = at[0]; g.ry = at[1]; g.loadArea('overworld', false);
  return { g, s, e: g.enemies.find((q) => q.kind === kind && q.croc) };
}
test('in the game (Frenzied): the crocodile stands alone; no pack, wave or legacy copy makes more of it', () => {
  const { g, e } = crocFrenzy(); assert.ok(e, 'a crocodile on CROC-0'); assert.ok(g.fracturedHere(), 'Frenzied here');
  assert.ok(g.enemies.some((q) => q.fractured), 'the area has its packs'); assert.ok(!g.enemies.some((q) => q.fractured && neverInPacks(q.kind)), 'none of them a crocodile');
  assert.ok(g.enemies.filter((q) => LESSER_BEASTS.includes(q.kind)).length <= STRONG_FIELD.perSection);
  // a journey saved before this change may hold a Fractured copy of it: it seeds no wave
  g.enemies.push({ ...createCombatant(IRON_KIND, e.x + 2, e.y, false, []), id: 'legacy-copy', fractured: true });
  let t = (FRACTURED.grace + .1) * 1000; g.tickFractured(0); for (let k = 0; k < 8; k++) g.tickFractured(t += (FRACTURED.modes.frenzied.press + .5) * 1000);
  const waves = g.enemies.filter((q) => q.fracReinforcement); assert.ok(waves.length > 0, 'the waves come'); assert.ok(!waves.some((q) => neverInPacks(q.kind)), waves.map((q) => q.kind).join());
  // a guardian's adds likewise
  const before = g.enemies.length; g.spawnKitAdds({ id: 'kit-test', x: e.x, y: e.y }, 4, t); assert.ok(!g.enemies.slice(before).some((q) => neverInPacks(q.kind)));
});

function trioFrenzy(seed = 'BRU-0') {
  for (let i = 0; i < 400; i++) { const at = [12 + (i % 20), -(i / 20 | 0)], s: any = freshSave(); s.seed = seed; s.perception.aperture = 400; s.maxHp = 1e7; s.fractured = 'frenzied';
    const g: any = new Game(s, 0); g.rx = at[0]; g.ry = at[1]; g.loadArea('overworld', false); const es = g.enemies.filter((q) => q.bruiser); if (es.length === 3) return { g, s, es, at }; }
  return null;
}
test('in the game (Frenzied): the Foundry Bailiffs are never copied into packs or waves; each holds two thirds of the Stalker\'s health; its Sentry is as it was', () => {
  const T = trioFrenzy(); assert.ok(T, 'a trio somewhere near'); const { g, s, es } = T;
  assert.ok(!g.enemies.some((q) => q.fractured && (BRUISER_KINDS.includes(q.kind) || q.kind === TURRET_KIND)), 'no Bailiff in a pack');
  let t = (FRACTURED.grace + .1) * 1000; g.tickFractured(0); for (let k = 0; k < 6; k++) g.tickFractured(t += (FRACTURED.modes.frenzied.press + .5) * 1000);
  assert.ok(!g.enemies.some((q) => q.fracReinforcement && neverInPacks(q.kind)));
  const ref = stalkerBaseVitals(s, characterStats(s)); assert.equal(BRUISER_POWER.hpShare, 2 / 3); assert.equal(BRUISER_POWER.damageShare, 1, 'blows unchanged');
  for (const e of es) { assert.ok(Math.abs(e.maxHp - Math.round(ref.hp * 2 / 3)) <= 1, `${e.kind}: ${e.maxHp}`); assert.equal(e.bruVitals, BRUISER_POWER.vitals); }
  // the Sentry: .312 of its owner now (×2 owner), .624 of the old owner, the same .208 of the Stalker either way
  const owner: any = tuneBruiser(createCombatant('bruiserScreen', 0, 0, false, []), ref), sentry: any = tuneTurret(createCombatant(TURRET_KIND, 0, 0, false, []), owner);
  const oldOwner = Math.round(ref.hp / 3), oldSentry = Math.round(oldOwner * .624);
  assert.ok(Math.abs(sentry.maxHp - oldSentry) <= 2, `the Sentry ${sentry.maxHp} against ${oldSentry} before`); assert.ok(Math.abs(sentry.maxHp / ref.hp - .208) < .001);
  assert.equal(sentry.damage, Math.round(owner.damage * BRUISER_POWER.turret.damageShare), 'its blow unchanged (the owner\'s blow is)');
});

test('the lesser beasts in the game: a Margin Warden\'s power × STRONG_FIELD; tens of rares, below the Stalker and the Bailiffs', () => {
  for (const [kind, seed, at] of [[IRON_KIND, 'CROC-0', [8, -9]], [MIRE_KIND, 'CROC-0', [28, -3]]] as const) {
    const s: any = freshSave(); s.seed = seed; s.maxHp = 1e7; s.level = 20; s.stats = { ...(s.stats || {}), Might: 60, Vigor: 30 }; // a Wayfarer who would meet one (they are tuned to her)
    const g: any = new Game(s, 0); g.rx = at[0]; g.ry = at[1]; g.loadArea('overworld', false);
    const e = g.enemies.find((q) => q.kind === kind && q.croc); assert.ok(e, kind); assert.ok(e.strongField && e.strongVitals === STRONG_FIELD.version);
    const base: any = tuneCroc(createCombatant(kind, 0, 0, false, []), tuneGatePredator(Object.assign(createCombatant('gateRevenant', 0, 0, false, []), { gatePredator: true }), s, characterStats(s)), MARGIN_RULES.warden.revenantShare);
    const fresh = g.scaleToRegion(g.createEnemyFromSpawn({ id: 'probe', kind, x: e.x, y: e.y, croc: true, traits: [] }, 'overworld'));
    assert.ok(Math.abs(fresh.maxHp / g.scaleToRegion({ ...base, threatRing: undefined }).maxHp - STRONG_FIELD.hp) < .01, 'its health ×STRONG_FIELD.hp');
    const rare = g.scaleToRegion(g.createEnemyFromSpawn({ id: 'rare', kind: 'rootBrute', x: e.x, y: e.y, traits: [], fractured: true, fracRank: 'rare' }, 'overworld'));
    const ref = stalkerBaseVitals(s, characterStats(s)), bailiff = g.scaleToRegion(g.createEnemyFromSpawn({ id: 'b', kind: 'bruiserSkull', x: e.x, y: e.y, traits: [], bruiser: true, bruTrio: 't' }, 'overworld'));
    assert.ok(fresh.maxHp > rare.maxHp * 5, `${kind}: ${fresh.maxHp} against a rare's ${rare.maxHp}`); assert.ok(fresh.maxHp < ref.hp, 'below the Stalker'); assert.ok(fresh.maxHp < bailiff.maxHp, 'below a Bailiff');
  }
});

test('on load: a crocodile or a Bailiff saved under the older numbers comes back at today\'s, its wounds kept; a second load leaves it be', () => {
  { const { g, e } = crocFrenzy(); const want = e.maxHp; // saved before: Margin Warden power only, 40% left, mid-fight
    e.maxHp = Math.round(want / STRONG_FIELD.hp); e.hp = Math.round(e.maxHp * .4); e.damage = Math.round(e.damage / STRONG_FIELD.damage); delete e.strongVitals; delete e.strongField; e.aggro = true;
    const r = restore(g), b = r.enemies.find((q) => q.id === e.id); assert.ok(b);
    assert.ok(Math.abs(b.maxHp - want) <= 1, `${b.maxHp} against ${want}`); assert.ok(Math.abs(b.hp / b.maxHp - .4) < .01, 'its wounds kept as a share'); assert.equal(b.strongVitals, STRONG_FIELD.version); assert.ok(!b.dead);
    const r2 = restore(r, 7000), b2 = r2.enemies.find((q) => q.id === e.id); assert.deepEqual([b2.maxHp, b2.hp, b2.damage], [b.maxHp, b.hp, b.damage], 'idempotent');
    let t = 8000; for (let i = 0; i < 30; i++) { t += 1000 / 30; r2.update(1 / 30, { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset() {} }, t); } assert.ok(b2.hp > 0 && b2.maxHp === b.maxHp, 'it fights on'); }
  { const T = trioFrenzy(); const { g, es } = T, e = es[1], want = e.maxHp;
    e.maxHp = Math.round(want / 2); e.hp = Math.round(e.maxHp * .25); delete e.bruVitals; es[2].hp = 0; es[2].dead = true; es[2].rewarded = true; delete es[2].bruVitals;
    const r = restore(g), b = r.enemies.find((q) => q.id === e.id), d = r.enemies.find((q) => q.id === es[2].id);
    assert.ok(Math.abs(b.maxHp - want) <= 1, `${b.maxHp} against ${want}`); assert.ok(Math.abs(b.hp / b.maxHp - .25) < .01); assert.equal(b.bruVitals, BRUISER_POWER.vitals); assert.equal(b.damage, es[0].damage, 'its blow unchanged');
    assert.ok(!d || d.dead, 'a fallen Bailiff stays fallen');
    const r2 = restore(r, 7000), b2 = r2.enemies.find((q) => q.id === e.id); assert.deepEqual([b2.maxHp, b2.hp], [b.maxHp, b.hp], 'idempotent');
    const fine = r2.enemies.find((q) => q.id === es[0].id); assert.equal(fine.maxHp, es[0].maxHp, 'one saved at today\'s numbers is left as it was'); }
});

test('rewards: a strong field monster gives STRONG_FIELD.xp × a creature\'s experience and STRONG_FIELD.drops more items', () => {
  const kill = (strong) => { const { g, e } = crocFrenzy(); if (!strong) delete e.strongField; let drops = 0, xp = null; const od = g.obtainDrop.bind(g); g.obtainDrop = (...a) => { drops++; return od(...a); };
    g.hatchlingFeed = (n) => { xp ??= n; }; /* handed the kill's experience (defeatEnemy) */ e.hp = 0; e.dead = true; g.defeatEnemy(e); return { xp, drops }; };
  const a = kill(true), b = kill(false);
  assert.ok(b.xp > 0 && Math.abs(a.xp - b.xp * STRONG_FIELD.xp) <= STRONG_FIELD.xp /* the plain kill's rounding, ×xp */, `${a.xp} against ${b.xp}`); assert.equal(a.drops - b.drops, STRONG_FIELD.drops);
});
