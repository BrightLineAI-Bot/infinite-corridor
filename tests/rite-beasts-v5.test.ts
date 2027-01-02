// The Rite of Ascendancy's beast list, version 5 (Tim, 2026-12-29: "All those creatures can be summoned in the Rites of Ascendancy. I
// don't know why Gnashmane would be left out. The only beast that can't be summoned probably is the Questing Beast"; then: "We can leave
// out the Gnomon, the Crimson Tyrant, the Doom Chaser, the Psychic Crystal and the Void Walker"). A rite begun now carries `bv` 5 and
// reads RITE_ASCENT.beast.not; one begun before (no `bv`, saved mid-way) keeps the v4 list, `notV4`, and picks exactly as it did.
// Every newly allowed beast is called as a rite beast here, headless: it comes at the rite's strength, fights, survives a reload,
// falls the game's way, pays once, closes the rite and leaves nothing behind (the death sweep).
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game, characterStats } from '../src/game.ts';
import { snapshotSave, splitSnapshot, assembleSave, validateJourney } from '../src/persistence.ts';
import { RITE_ASCENT, saplingHere, riteBeastPick, riteBeastNot, riteBeastScale } from '../src/ascendancy.ts';
import { hashSeed } from '../src/random.ts';
import { WORLD_BEASTS, WORLD_BEAST_IDS, tuneWorldBeast } from '../src/world-beasts.ts';
import { foeFxLive, DEATH_SWEEP } from '../src/monster-pack.ts';

const B = RITE_ASCENT.beast, SEED = 'RITE1', DT = 1 / 30;
const V4_NOT = ['wildStego', 'spinoRex', 'earthApato', 'pachy', 'ankylo', 'machineQueen', 'kingCobra', 'sunTitan', 'mimicEye', 'skyWhale', 'greatOctopus', 'unfolder', 'belfry', 'gnomon', 'lodestarKeel', 'errata', 'stormwheel', 'astralWorm', 'voidWalker', 'crimsonTyrant', 'gnashmane'];
const V5_NOT = ['gnomon', 'crimsonTyrant', 'doomChaser', 'psychicCrystal', 'voidWalker'];
// The v4 pick, verbatim as it stood before version 5 (ascendancy.ts at release 1527).
function v4Pick(seed, key, n, tiers) {
  for (const ids of tiers || []) { const list = (ids || []).filter((id) => !V4_NOT.includes(id)); if (list.length) return list[hashSeed(`${seed}:rite-beast:v4:${key}:${n}`) % list.length]; }
  return null;
}
const daisNear = (x0: number, y0: number) => { for (let r = 0; r < 40; r++) for (let dx = -r; dx <= r; dx++) for (const dy of [r - Math.abs(dx), -(r - Math.abs(dx))]) { const x = x0 + dx, y = y0 + dy; if (!saplingHere(SEED, x, y)) continue; const s: any = freshSave(); s.seed = SEED; const g: any = new Game(s, 0); g.rx = x; g.ry = y; g.loadArea('overworld', false); if (g.map.objects.some((o: any) => o.kind === 'saplingDais')) return [x, y]; } return null; };
const NEAR = daisNear(50, 0);
const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset() {} };
const swing = { state: { x: 0, y: 0 }, consume: (k: string) => k === 'attack', held: () => false, reset() {} };
function roundTrip(g: any, now: number) {
  const { main, puts } = splitSnapshot(snapshotSave(g.exportSnapshot(now)));
  const v = validateJourney(assembleSave(structuredClone(main), new Map(structuredClone(puts)))); assert.equal(v.health, 'healthy', v.error); return v.save;
}
// A rite at NEAR, the section's own foes taken away, begun and fed as fast as it goes (each frame every rite creature falls).
function fedRite(bv: number | null = B.version) {
  const s: any = freshSave(); s.seed = SEED; s.statPoints = 60; s.perception.aperture = 39652; const g: any = new Game(s, 0);
  if (bv !== B.version) { const fresh = g.ritePaceFresh.bind(g); g.ritePaceFresh = () => { const r = fresh(); if (bv == null) delete r.bv; else r.bv = bv; return r; }; }
  g.rx = NEAR[0]; g.ry = NEAR[1]; g.loadArea('overworld', false); g.paused = false; s.session.paused = false; g.enemies = [];
  const o = g.map.objects.find((q: any) => q.kind === 'saplingDais'), p = g.player; p.x = o.x; p.y = o.y + 1;
  let now = 1000; g.lastUpdateNow = now; assert.ok(g.interact('begin', o.id).ok);
  for (let t = 0; t < RITE_ASCENT.duration - 30 && g.rite && !g.rite.fed; t += .1) { now = 1000 + t * 1000; for (const e of g.enemies.filter((q: any) => q.riteFoe && !q.dead)) { e.hp = 0; e.dead = true; g.defeatEnemy(e); } p.hp = s.maxHp; g.lastUpdateNow = now; g.riteTick(.1, now); }
  assert.ok(g.rite?.fed, 'fed'); for (const e of g.enemies.filter((q: any) => q.riteFoe && !q.dead)) { e.hp = 0; e.dead = true; g.defeatEnemy(e); }
  return { g, s, o, now };
}

test('the table: v5 calls every world beast but five; the Questing Beast is no world beast and never in the pick; a rite reads the list it began under', () => {
  assert.equal(B.version, 5); assert.equal(RITE_ASCENT.version, 4, 'the ascent itself is unchanged (v4)'); assert.ok(Object.isFrozen(B.not) && Object.isFrozen(B.notV4));
  assert.deepEqual([...B.not].sort(), [...V5_NOT].sort()); assert.deepEqual([...B.notV4], V4_NOT, 'the v4 list, as it was');
  for (const id of B.not) assert.ok(WORLD_BEASTS[id], `${id} is a world beast`);
  assert.ok(!WORLD_BEAST_IDS.includes('questingBeast') && !WORLD_BEASTS.questingBeast, 'the Questing Beast is never among them');
  for (const id of ['gnashmane', 'lumenLynx', 'kaiju', 'wildStego', 'skyWhale', 'greatOctopus', 'unfolder', 'belfry', 'lodestarKeel', 'errata', 'stormwheel', 'astralWorm', 'sunTitan', 'machineQueen']) assert.ok(!B.not.includes(id), `${id} answers a v5 rite`);
  assert.equal(riteBeastNot({ bv: 5 }), B.not); assert.equal(riteBeastNot({}), B.notV4); assert.equal(riteBeastNot(null), B.notV4); assert.equal(riteBeastNot({ bv: 'x' }), B.notV4);
});

test('a rite begun before version 5 picks exactly as it did (a verbatim copy of the v4 pick over 3,000 rolls)', () => {
  const sets = [WORLD_BEAST_IDS, WORLD_BEAST_IDS.slice(10), ['wildStego', 'briarStag'], ['gnashmane'], V4_NOT, []];
  for (let i = 0; i < 500; i++) { const key = `${i % 37},${(i * 7) % 23}`, n = i % 4, tiers = [sets[i % sets.length], sets[(i + 1) % sets.length], WORLD_BEAST_IDS];
    assert.equal(riteBeastPick(SEED, key, n, tiers, B.notV4), v4Pick(SEED, key, n, tiers)); assert.equal(riteBeastPick(`S${i}`, key, n, [sets[i % sets.length]], riteBeastNot({})), v4Pick(`S${i}`, key, n, [sets[i % sets.length]]));
    for (const tier of sets) assert.equal(riteBeastPick('V', key, n, [tier], B.notV4), v4Pick('V', key, n, [tier])); }
  // v5: the same hash over its own list
  const ids = WORLD_BEAST_IDS.filter((id) => !B.not.includes(id)), seen = new Set(); for (let n = 0; n < 400; n++) seen.add(riteBeastPick(SEED, `${n},0`, 1, [WORLD_BEAST_IDS]));
  for (const id of seen) assert.ok(ids.includes(id)); assert.ok(seen.size >= ids.length - 2, `the pick spreads (${seen.size} of ${ids.length})`);
});

test('the list is kept on the rite: a v5 rite saved mid-way keeps bv 5; a rite saved before it (no bv) keeps the v4 list through a reload and calls none of it', () => {
  const r = fedRite(); assert.equal(r.g.rite.bv, B.current /* a rite begun now: list version 6 since the Elderthorn (2027-01-01); it reads `not` as v5 did */);
  const back: any = new Game(structuredClone(roundTrip(r.g, r.now)), 5e6); assert.equal(back.rite.bv, B.current, 'kept through a reload');
  const old = fedRite(null); assert.ok(!(old.g.rite.bv >= B.version), 'a rite begun before carries no bv');
  const kept: any = new Game(structuredClone(roundTrip(old.g, old.now)), 5e6); assert.ok(kept.rite && !(kept.rite.bv >= B.version), 'and a reload never gives it one');
  assert.equal(riteBeastNot(kept.rite), B.notV4);
  // its choice is the v4 one: never a beast the v4 list kept out, even when only those could come
  const seen = new Set(); for (let n = 0; n < 40; n++) { kept.save.ascendancy[kept.rite.key].tries = n; const id = kept.riteBeastChoice(kept.rite); if (id) seen.add(id); }
  for (const id of seen) assert.ok(!V4_NOT.includes(id), `${id}`);
  const fresh: any = new Game(structuredClone(roundTrip(r.g, r.now)), 5e6), seen5 = new Set(); for (let n = 0; n < 40; n++) { fresh.save.ascendancy[fresh.rite.key].tries = n; const id = fresh.riteBeastChoice(fresh.rite); if (id) seen5.add(id); }
  for (const id of seen5) assert.ok(!B.not.includes(id), `${id}`); assert.ok([...seen5].some((id) => V4_NOT.includes(id)), `a v5 rite calls the newly allowed (${[...seen5].join(', ')})`);
});

// Each beast v5 lets in (and the three newest, Gnashmane, Lumenlynx and the Joka).
const NEW = WORLD_BEAST_IDS.filter((id) => !B.not.includes(id) && (V4_NOT.includes(id) || ['lumenLynx', 'kaiju', 'sidelong'].includes(id)));
test(`every newly allowed beast answers a rite: it comes at the rite's strength, fights, survives a reload, falls, pays once, closes the rite, and nothing lingers (${NEW.length})`, () => {
  assert.ok(NEW.length >= 18, `${NEW.length}`);
  for (const id of NEW) {
    const { g, s, o } = fedRite(); let now = g.rite.until + 1; g.riteBeastChoice = () => id; g.lastUpdateNow = now; g.riteTick(.1, now);
    const R = g.rite.beast; assert.ok(R && R.id === id, `${id}: it comes`); const e = g.enemies.find((q: any) => q.id === R.eid);
    assert.ok(e && e.worldBeast === id && e.riteFoe && e.riteBeast === id && e.boss && e.kind === WORLD_BEASTS[id].kind, `${id}: a rite beast`);
    // at the rite's strength: a world beast here x riteBeastScale (as rite-ascent's own beast)
    const twin = g.createEnemyFromSpawn({ id: 'twin', kind: WORLD_BEASTS[id].kind, x: e.x, y: e.y, boss: true, traits: [] }, 'overworld'); tuneWorldBeast(twin, s, id, characterStats(s)); g.scaleToRegion(twin); const k = riteBeastScale(R.s);
    assert.equal(e.maxHp, Math.max(1, Math.round(twin.maxHp * k.hp)), `${id}: health`); assert.equal(e.damage, Math.max(1, Math.round(twin.damage * k.damage)), `${id}: blow`);
    // it fights (she stands by the ashes, swinging, too tough to fall: only its own blows count)
    const p = g.player; p.x = o.x; p.y = o.y + 1; s.stats.Vigor += 5e6; const MX = s.maxHp = p.maxHp = characterStats(s).maxHp; p.hp = MX;
    const own = new Set(), ph = g.packHurt.bind(g); let after = false, dead = false; g.packHurt = (src: any, a: any, o2: any, n: any) => { if (dead) after = true; else own.add(o2?.source); /* it is alone here: every blow is its own */ return ph(src, a, o2, n); };
    for (let i = 0; i < 30 * 30 && !e.dead && g.rite && !(own.size > 0 && i > 30 * 6); i++) { now += 1000 * DT; p.hp = MX; p.invulnerableUntil = 0; p.stunnedUntil = 0; const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy) || 1; s.lastAim = { x: dx / d, y: dy / d }; g.update(DT, swing, now); }
    assert.ok(own.size > 0, `${id}: it fights (no blow of its own landed)`); assert.ok(g.rite && !e.dead, `${id}: the rite stands while it fights`);
    // a reload mid-fight: the rite, its beast and its wounds
    e.hp = Math.round(e.maxHp * .7); const back: any = new Game(structuredClone(roundTrip(g, now)), now + 50), q = back.enemies.find((x: any) => x.id === R.eid);
    assert.ok(back.rite?.beast?.id === id && back.rite.bv === B.current /* (2027-01-01) */ && q && !q.dead && q.hp === e.hp && q.maxHp === e.maxHp && q.worldBeast === id, `${id}: kept across a reload`);
    // it falls the game's way: pays once, the rite closes, its pools are swept, no blow lands after, nothing stands
    const slain = s.worldBeasts[id].slain, marks = s.currency; e.hp = 0; e.dead = true; dead = true; g.defeatEnemy(e);
    assert.equal(s.worldBeasts[id].slain, slain + 1, `${id}: counted once`); assert.ok(s.currency > marks, `${id}: its bounty`);
    for (let i = 0; i < 30 * (DEATH_SWEEP.settle + 1); i++) { now += 1000 * DT; p.hp = MX; p.invulnerableUntil = 0; g.update(DT, idle, now); }
    assert.equal(g.rite, null, `${id}: the rite is over`); assert.equal(foeFxLive(e), 0, `${id}: its pools swept`); assert.ok(!after, `${id}: no blow after its fall`);
    assert.deepEqual(g.enemies.filter((x: any) => !x.dead && x.hp > 0).map((x: any) => x.id), [], `${id}: nothing stands`);
    assert.equal(s.worldBeasts[id].slain, slain + 1, `${id}: paid once`); g.defeatEnemy(e); assert.equal(s.worldBeasts[id].slain, slain + 1, `${id}: a second fall pays nothing`);
  }
});
