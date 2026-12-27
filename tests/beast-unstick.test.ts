// Unstuck hunts and the rotation (Tim, 2026-12-26: "make sure all the bosses are in the rotation, and nothing's getting crowded out";
// then "bosses that you haven't fought in a while get a higher, boosted chance").
// 1. A hunt fought before its engagement window began (a death counted, wounds kept) used to hold its section for good: now a counted
//    death begins the window, and an older hunt found that way begins it when the save is normalised, so it goes home unseen once the
//    window runs out (an escape: nothing paid, its cooldownEscaped).
// 2. An unmet claim inside a dungeon, and an unmet Questing Beast, let their ground go after BEAST_WANDER.after / QB_WANDER.after
//    sections elsewhere, as an unmet overworld claim does (release 567).
// 3. The pool's pick weighs each free beast by the new sections since its last hunt ended (POOL version 2, POOL.rotation); version 1
//    rolls exactly as before.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave, migrateSave } from '../src/types.ts';
import { hashSeed } from '../src/random.ts';
import { APERTURE_THRESHOLDS } from '../src/world.ts';
import {
  WORLD_BEASTS, WORLD_BEAST_IDS, BEAST_ENGAGEMENT, BEAST_WANDER, POOL, ensureWorldBeasts, worldBeastFor, worldBeastsLost, worldBeastPlayerFell,
  worldBeastForDungeon, worldBeastSlain, foughtUnengaged, poolClaim, rotationBoost, ensureBeastRotation, beastRotationMet, beastRotationSection, poolVersion, isDinoRoamer,
} from '../src/world-beasts.ts';
import { QB_WANDER, QUESTING_BEAST, ensureQuestingBeast, questingBeastFor, questingBeastLost, questingBeastPlayerFell } from '../src/questing-beast.ts';
import { FAR_DOMAINS, farDomainCentre } from '../src/far-realms.ts';
import { Game, walkerCrossingMap } from '../src/game.ts';

const opened = (s, tier = 22) => { s.perception.aperture = APERTURE_THRESHOLDS[tier - 1] + 1; return s; };
const save = (seed = 'UNSTICK', play = 5000) => { const s = opened(freshSave()); s.seed = seed; s.playSeconds = play; ensureWorldBeasts(s); ensureQuestingBeast(s); return s; };
const visit = (s, rx, ry) => worldBeastFor(s, walkerCrossingMap(s, rx, ry), rx, ry);

test('1. a hunt with deaths but no window begins it on normalising, and goes home unseen once it runs out: nothing paid', () => {
  const s = save(); const marks = s.currency;
  s.worldBeasts.lightningGiant.active = { rx: 51, ry: 48, tries: 3 }; s.worldBeasts.lightningGiant.cycle = 1; s.worldBeasts.lightningGiant.escaped = 1;
  ensureWorldBeasts(s); assert.equal(s.worldBeasts.lightningGiant.active.engagedAt, 5000, 'the window begins at the play time it is found at');
  s.playSeconds += BEAST_ENGAGEMENT.seconds - 1; assert.deepEqual(worldBeastsLost(s, 'overworld', 62, -106), [], 'still inside its window');
  s.playSeconds += 2; assert.deepEqual(worldBeastsLost(s, 'overworld', 62, -106), ['lightningGiant'], 'then it goes, unseen');
  const q = s.worldBeasts.lightningGiant; assert.equal(q.active, null); assert.equal(q.escaped, 2); assert.equal(q.slain, 0); assert.equal(q.cycle, 2);
  assert.equal(q.cooldown, WORLD_BEASTS.lightningGiant.cooldownEscaped); assert.equal(s.currency, marks, 'an escape pays nothing');
  assert.deepEqual(worldBeastsLost(s, 'overworld', 62, -106), [], 'once');
});

test('1. wounds kept without a window begin it too; loaded where it holds, it is still there', () => {
  const s = save();
  s.worldBeasts.morphingBlob.active = { rx: -178, ry: -121, tries: 0, wounds: .7305, hpShare: .7305 }; ensureWorldBeasts(s);
  assert.equal(s.worldBeasts.morphingBlob.active.engagedAt, 5000); assert.equal(s.worldBeasts.morphingBlob.active.wounds, .7305, 'its wounds kept');
  s.playSeconds += BEAST_ENGAGEMENT.seconds + 1;
  assert.deepEqual(worldBeastsLost(s, 'overworld', -178, -121), [], 'its own section: it is found there, to retreat in sight');
  assert.deepEqual(worldBeastsLost(s, 'overworld', 0, 9), ['morphingBlob']);
  for (const a of [{ rx: 1, ry: 1, tries: 0, hpShare: 1 }, { rx: 1, ry: 1, tries: 0 }, { rx: 1, ry: 1, tries: 2, engagedAt: 7 }, { rx: 1, ry: 1, tries: 2, retreat: { home: { rx: 0, ry: 0 } } }, { rx: 1, ry: 1, tries: 2, astralJoined: true }])
    assert.equal(foughtUnengaged(a), false, JSON.stringify(a));
  assert.equal(foughtUnengaged({ rx: 1, ry: 1, tries: 0, hpShare: .5 }), true);
});

test('1. a counted death begins the window; a hunt already engaged keeps its start', () => {
  const s = save(); s.worldBeasts.tremorWorm.active = { rx: 20, ry: 6, tries: 0 };
  assert.match(worldBeastPlayerFell(s, 20, 6, ['tremorWorm']), /about 15 more minutes/); assert.equal(s.worldBeasts.tremorWorm.active.engagedAt, 5000);
  s.playSeconds = 5300; worldBeastPlayerFell(s, 20, 6, ['tremorWorm']); assert.equal(s.worldBeasts.tremorWorm.active.engagedAt, 5000, 'never restarted');
  assert.equal(s.worldBeasts.tremorWorm.active.tries, 2);
  const e = save(); e.worldBeasts.briarStag.active = { rx: 9, ry: 9, tries: 1, engagedAt: 4800 }; ensureWorldBeasts(e);
  assert.equal(e.worldBeasts.briarStag.active.engagedAt, 4800, 'an engaged hunt in progress is untouched');
  for (let i = 0; i < BEAST_WANDER.after + 4; i++) visit(e, 60 + i, -60);
  assert.deepEqual([e.worldBeasts.briarStag.active.rx, e.worldBeasts.briarStag.active.ry], [9, 9], 'and never wanders');
});

test('1. the Questing Beast: a stuck hunt begins its window, then leaves unseen; a counted death begins it', () => {
  const s = save(); s.questingBeast.active = { rx: -189, ry: -139, tries: 1, hpShare: 1, patience: 0 }; s.questingBeast.cycle = 17; ensureQuestingBeast(s);
  assert.equal(s.questingBeast.active.engagedAt, 5000);
  s.playSeconds += BEAST_ENGAGEMENT.seconds + 1; const marks = s.currency;
  assert.equal(questingBeastLost(s, 'overworld', -189, -139), false, 'its own section finds it there');
  assert.equal(questingBeastLost(s, 'overworld', 62, -106), true);
  assert.equal(s.questingBeast.active, null); assert.equal(s.questingBeast.cycle, 18); assert.equal(s.questingBeast.cooldown, QUESTING_BEAST.cooldownEscaped); assert.equal(s.currency, marks);
  const t = save(); t.questingBeast.active = { rx: 5, ry: 5, tries: 0 };
  assert.match(questingBeastPlayerFell(t, 5, 5, true), /about 15 more minutes/); assert.equal(t.questingBeast.active.engagedAt, 5000);
});

test('2. an unmet claim in a dungeon lets it go after BEAST_WANDER.after sections; loading its dungeon starts the count again', () => {
  const s = save(); const id = 'dungeon:UNSTICK:g1:-162:-100:dungeon-g1--162--100-50789';
  s.worldBeasts.psychicCrystal.active = { dungeon: id, tries: 0 }; s.worldBeasts.psychicCrystal.cycle = 9;
  for (let i = 0; i < BEAST_WANDER.after - 2; i++) visit(s, 60 + i, -60);
  const tiles = []; for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) tiles.push({ x, y, kind: x === 20 && y > 10 && y < 20 ? 'dungeonWater' : 'dungeonFloor', blocked: false });
  const haunt = worldBeastForDungeon(s, { tiles, width: 32, entry: { x: 4, y: 5 } }, id); assert.equal(haunt?.worldBeast, 'psychicCrystal', 'it is there in its dungeon');
  assert.equal(s.worldBeasts.psychicCrystal.active.away, undefined, 'the count starts again');
  for (let i = 0; i < BEAST_WANDER.after - 1; i++) visit(s, 60 + i, -61);
  assert.equal(s.worldBeasts.psychicCrystal.active?.dungeon, id, 'held until the count');
  visit(s, 90, -61); assert.notEqual(s.worldBeasts.psychicCrystal.active?.dungeon, id, 'then it lets its dungeon go');
  assert.equal(s.worldBeasts.psychicCrystal.cycle, 10, 'a new cycle, so a new roll'); assert.equal(s.worldBeasts.psychicCrystal.escaped, 0, 'a wander is no escape');
  const f = save(); f.worldBeasts.psychicCrystal.active = { dungeon: id, tries: 1, engagedAt: 5000 };
  for (let i = 0; i < BEAST_WANDER.after + 2; i++) visit(f, 60 + i, -60);
  assert.equal(f.worldBeasts.psychicCrystal.active?.dungeon, id, 'a fought one keeps it (its window ends it)');
});

test('2. an unmet Questing Beast wanders after QB_WANDER.after sections; returning resets the count; a fought one stays', () => {
  const s = save(); s.questingBeast.active = { rx: 40, ry: 40, tries: 0 }; s.questingBeast.cycle = 3; const map = walkerCrossingMap(s, 0, 0);
  for (let i = 0; i < QB_WANDER.after - 2; i++) questingBeastFor(s, map, 60 + i, -60);
  questingBeastFor(s, map, 40, 40); assert.equal(s.questingBeast.active.away, undefined, 'its own section resets the count');
  for (let i = 0; i < QB_WANDER.after - 1; i++) questingBeastFor(s, map, 60 + i, -61);
  assert.deepEqual([s.questingBeast.active.rx, s.questingBeast.active.ry], [40, 40]);
  questingBeastFor(s, map, 90, -61); assert.notEqual(s.questingBeast.active?.rx === 40 && s.questingBeast.active?.ry === 40, true, 'it lets its section go');
  assert.equal(s.questingBeast.cycle, 4); assert.equal(s.questingBeast.escaped, 0); assert.equal(s.questingBeast.cooldown, 0);
  const f = save(); f.questingBeast.active = { rx: 40, ry: 40, tries: 1 }; ensureQuestingBeast(f);
  for (let i = 0; i < QB_WANDER.after + 2; i++) questingBeastFor(f, map, 60 + i, -60);
  assert.deepEqual([f.questingBeast.active.rx, f.questingBeast.active.ry], [40, 40], 'a fought hunt waits for its window');
});

test('1. a beast coming home to its domain keeps its window', () => {
  const s = opened(freshSave()); s.seed = 'DOM724'; s.perception.aperture = 1e6; s.playSeconds = 600; const id = 'morphingBlob', c = farDomainCentre(s.seed, id);
  ensureWorldBeasts(s); s.worldBeasts[id].active = { rx: 50, ry: 60, tries: 2, engagedAt: 500 };
  const g = new Game(s, 0); g.rx = c.rx; g.ry = c.ry; g.loadArea('overworld');
  for (let t = 0; t < 120; t += 1 / 15) g.domainTick(1 / 15);
  assert.deepEqual([s.worldBeasts[id].active.rx, s.worldBeasts[id].active.ry], [c.rx, c.ry]); assert.equal(s.worldBeasts[id].active.engagedAt, 500, 'its window came home with it');
});

test('migration and exact resume keep the hunts\' windows and the rotation; unknown fields kept', () => {
  const s = freshSave(); s.seed = 'MIG'; s.playSeconds = 7000; s.explored = { '1,1': true, '1,2': true, '1,3': true };
  s.worldBeasts = { lightningGiant: { active: { rx: 51, ry: 48, tries: 3 }, cycle: 1, escaped: 1 }, morphingBlob: { slain: 4, cycle: 4 }, futureBeast: { x: 1 } };
  s.questingBeast = { active: { rx: -9, ry: 9, tries: 1 }, cycle: 2 }; delete s.beastRotation;
  const m = migrateSave(JSON.parse(JSON.stringify(s)));
  assert.equal(m.worldBeasts.lightningGiant.active.engagedAt, 7000); assert.equal(m.questingBeast.active.engagedAt, 7000); assert.deepEqual(m.worldBeasts.futureBeast, { x: 1 });
  const n = Object.keys(m.explored).length; assert.ok(n >= 3);
  assert.equal(m.beastRotation.v, POOL.version); assert.equal(m.beastRotation.sections, n, 'an older save counts from its explored sections');
  assert.equal(m.beastRotation.lastMet.morphingBlob, n, 'a beast already fought counts as met then'); assert.equal(m.beastRotation.lastMet.lightningGiant, n);
  assert.equal(m.beastRotation.lastMet.doomChaser, undefined, 'one never fought is unmet');
  m.playSeconds = 7500; m.beastRotation.future = 'kept'; m.beastRotation.lastMet.futureBeast = 2;
  const again = migrateSave(JSON.parse(JSON.stringify(m)));
  assert.deepEqual(again.beastRotation, m.beastRotation, 'stable through a second migration'); assert.equal(again.worldBeasts.lightningGiant.active.engagedAt, 7000, 'never restarted');
  const g = new Game(again, 0); const snap = JSON.parse(JSON.stringify(g.exportSnapshot(0))), back = new Game(migrateSave(snap), 0);
  assert.equal(back.save.worldBeasts.lightningGiant.active.engagedAt, 7000); assert.equal(back.save.questingBeast.active.engagedAt, 7000);
  assert.deepEqual(back.save.beastRotation.lastMet, g.save.beastRotation.lastMet); assert.equal(back.save.beastRotation.sections, g.save.beastRotation.sections);
  assert.deepEqual(freshSave().beastRotation, { v: POOL.version, sections: Object.keys(freshSave().explored).length, lastMet: {} });
});

test('3. the rotation boost rises with the new sections since a beast was met, and caps; never met is the most; met resets it', () => {
  const s = save(); const T = POOL.rotation, r = ensureBeastRotation(s);
  assert.equal(rotationBoost(s, 'tremorWorm'), T.unmetBoost, 'never met');
  beastRotationMet(s, 'tremorWorm'); assert.equal(rotationBoost(s, 'tremorWorm'), 1, 'just met');
  for (let i = 0; i < T.perSections / 2; i++) beastRotationSection(s); assert.equal(rotationBoost(s, 'tremorWorm'), 1.5);
  for (let i = 0; i < T.perSections / 2; i++) beastRotationSection(s); assert.equal(rotationBoost(s, 'tremorWorm'), 2);
  r.sections += 50 * T.perSections; assert.equal(rotationBoost(s, 'tremorWorm'), T.maxBoost, 'capped');
  worldBeastSlain(s, 'tremorWorm'); assert.equal(rotationBoost(s, 'tremorWorm'), 1, 'a kill is a meeting');
  s.worldBeasts.voidWalker.active = { rx: 3, ry: 3, tries: 1, engagedAt: 0 }; s.playSeconds = 1e5; worldBeastsLost(s, 'overworld', 50, 50);
  assert.equal(rotationBoost(s, 'voidWalker'), 1, 'an escape is a meeting too');
  assert.equal(rotationBoost(s, 'mountainTurtle', 1), 1, 'version 1: no boost');
});

test('3. version 1 claims are exactly as before; version 2 is deterministic and favours the beast long unmet', () => {
  const run = (v) => { const out = []; let n = 0;
    for (const seed of ['GOLD-A', 'GOLD-B']) for (const tier of [3, 8, 22]) for (const busy of [0, 1]) {
      const s = opened(freshSave(), tier); s.seed = seed; ensureWorldBeasts(s); s.worldBeasts.tremorWorm.cycle = 3; s.worldBeasts.voidWalker.cycle = 2;
      const free = (id) => !(busy && (id === 'mountainTurtle' || id === 'skyWhale' || id === 'astralWorm'));
      for (let y = -40; y < 40; y += 2) for (let x = -40; x < 1100; x += 7) { const id = poolClaim(s, x, y, free, undefined, v); if (id) { n++; out.push(`${x},${y}:${id}`); } }
    } return { n, digest: hashSeed(out.join('|')) }; };
  assert.deepEqual(run(1), { n: 10306, digest: 519457028 }, 'the claims of POOL version 1, recorded before version 2');
  assert.deepEqual(run(2), run(1), 'a fresh journey (every beast unmet, every boost equal) claims as version 1: the same rolls, the same pick');
  const s = save('ROTATE'); assert.equal(poolVersion(s), POOL.version /* 3 since the roam (2026-12-27): it keeps the rotation */); const r = ensureBeastRotation(s); r.sections = 10000;
  const tally = (v) => { const ids = []; for (let i = 0; i < 4000; i++) ids.push(poolClaim(s, 60 + (i % 300), -300 + Math.floor(i / 300), () => true, undefined, v)); return ids; };
  for (const id of WORLD_BEAST_IDS) r.lastMet[id] = 10000; delete r.lastMet.mountainTurtle; // every beast just met but the Turtle
  const c = {}; let claims = 0; for (let i = 0; i < 60000; i++) { const id = poolClaim(s, 60 + (i % 300), -300 + Math.floor(i / 300), () => true); if (id) { claims++; c[id] = (c[id] || 0) + 1; } }
  const share = (id) => (c[id] || 0) / claims, plain = ['tremorWorm', 'voidWalker', 'nanobotKnight', 'briarStag'].map(share).reduce((a, b) => a + b) / 4;
  assert.ok(share('mountainTurtle') > 2.3 * plain && share('mountainTurtle') < 3.7 * plain, `the long-unmet Turtle picked about three times as often (${share('mountainTurtle')} against ${plain})`);
  const v1 = tally(1), v2 = tally(2); assert.deepEqual(tally(2), v2, 'deterministic');
  assert.deepEqual(v1.map((id) => !!id), v2.map((id) => !!id), 'the same sections are claimed'); assert.notDeepEqual(v1, v2, 'only which beast differs');
});

test('3. the dinosaurs take no boost of their own (Tim, 2026-12-27): rarely met, they are still met as often as in version 1', () => {
  const s = save('DINO-SHARE'); const r = ensureBeastRotation(s); r.sections = 10000;
  for (const id of WORLD_BEAST_IDS) if (!isDinoRoamer(id)) r.lastMet[id] = 10000; // every other beast just met; every dinosaur never met
  const count = (v) => { let dino = 0, all = 0; for (let y = -900; y < 900; y += 3) for (let x = -900; x < 900; x += 3) { const id = poolClaim(s, x, y, () => true, undefined, v); if (id) { all++; if (isDinoRoamer(id)) dino++; } } return { dino, all }; };
  const a = count(1), b = count(2);
  assert.equal(a.all, b.all, 'the same sections are claimed');
  assert.ok(a.dino >= 30, `enough dinosaur picks to compare (${a.dino})`);
  assert.ok(b.dino > a.dino * .75 && b.dino < a.dino * 1.33, `dinosaurs about as often as version 1 (${b.dino} against ${a.dino}), not three times`);
  for (const id of WORLD_BEAST_IDS) if (isDinoRoamer(id)) assert.equal(rotationBoost(s, id), POOL.rotation.unmetBoost, 'their own boost is unchanged; the pick ignores it');
});
