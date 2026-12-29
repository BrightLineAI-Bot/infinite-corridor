// Beastmaster keeps any caught kind (Tim, 2026-12-29: "Beastmaster can work on all the mounts... you have to catch the monster three
// times before Beastmaster lets it stick, and its research has to be fully ranked"). Gate: the passive set, save.mounts.caught[kind] at
// BEASTMASTER.keep.catches, the kind's Bestiary research at RESEARCH.max. Kept, it is a kept mount (no clock, no section count, never let
// go, outside the stable's three) and Beastmaster brings it back; unset, it rides on its clock again with its catches kept.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';
import { BEASTMASTER, MOUNT_RIDE, MOUNT_NEVER, stableMount, startRide, ridingMount, keptMount, caughtKept, beastmasterProgress, beastmasterProgressText, beastmasterOffered, releaseMount, tickRide, noteRideSection, mountLifeText, neverCaught, mountIdFor } from '../src/beast-mounts.ts';
import { RESEARCH } from '../src/bestiary-lore.ts';
import { FIELD_PASSIVES } from '../src/lattice-fields.ts';
import { ensureLattice } from '../src/transit-lattice.ts';

const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false };
const flat = () => ({ width: 32, height: 32, exits: { west: 16, east: 16, north: 16, south: 16 }, tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'savannaGrass', elev: 0, blocked: false })), objects: [] as any[], enemySpawns: [] });
function journey({ set = true, kills = 99 } = {}) {
  const s: any = freshSave(); s.seed = 'BM-KEEP'; s.level = 40; s.maxHp = 1400; s.hp = 1400; s.perception.aperture = 3255; s.farArray = { listeners: 1 }; ensureLattice(s);
  if (set) s.lattice.passives = [BEASTMASTER.key];
  s.codex = { ...(s.codex || {}), kills: { ...(s.codex?.kills || {}), briarStag: kills } };
  return s;
}
function catches(s: any, n: number, beast = 'briarStag') { let r: any = null; for (let i = 0; i < n; i++) r = stableMount(s, beast); return r; }

test('the gate is data: three catches (ten for the Questing Beast, which can never be caught), research at its max rank', () => {
  assert.equal(BEASTMASTER.keep.catches, 3); assert.equal(BEASTMASTER.keep.research, 'max'); assert.equal(BEASTMASTER.keep.catchesBy.questingBeast, 10);
  assert.ok(MOUNT_NEVER.includes('questingBeast') && neverCaught({ questingBeast: true }) && mountIdFor({ questingBeast: true }) === null, 'the Questing Beast stays uncatchable');
  assert.equal(beastmasterProgress(journey(), 'questingBeast'), null, 'not a mount at all');
  assert.match(FIELD_PASSIVES.beastmaster.text, /caught its kind 3 times and its research is fully ranked/);
});

test('below the gate it stays timed: two catches, or research short of the max, or Beastmaster unset', () => {
  new Game(freshSave(), 0); // the game's gates (game.ts setMountGates) are in
  const two = journey(); catches(two, 2); assert.equal(caughtKept(two, 'briarStag'), false); assert.match(beastmasterProgressText(two, 'briarStag'), /2\/3 catches · research 4\/4/);
  const m = two.mounts.stable[1]; assert.equal(keptMount(m, two), false); startRide(two, m.id); const left = m.left; tickRide(two, 10); assert.equal(m.left, left - 10, 'its clock runs');
  const shy = journey({ kills: 2 }); catches(shy, 3); assert.equal(caughtKept(shy, 'briarStag'), false, 'research short'); assert.ok(beastmasterProgress(shy, 'briarStag').rank < RESEARCH.max);
  const off = journey({ set: false }); catches(off, 3); assert.equal(caughtKept(off, 'briarStag'), false, 'not set'); assert.equal(beastmasterProgress(off, 'briarStag').earned, true);
  assert.equal(beastmasterOffered(off), true, 'earned: Beastmaster is offered for it');
});

test('the third catch with research full and Beastmaster set: hers for good, the message says so, no clock, never let go, never pushed out', () => {
  const s = journey(); const g: any = new Game(s, 0); g.map = flat(); g.enemies = []; g.area = 'overworld';
  catches(s, 2); const third = stableMount(s, 'briarStag'); assert.equal(third.bonded, true, 'this catch made it hers'); assert.equal(caughtKept(s, 'briarStag'), true);
  const kept = s.mounts.stable.filter((m: any) => m.beast === 'briarStag'); assert.equal(kept.length, 2, 'no second copy past the keep (the two caught earlier, the stable of three)');
  for (const m of kept) assert.equal(keptMount(m, s), true);
  const m = kept[0]; assert.equal(releaseMount(s, m.id), null, 'never let go'); assert.equal(mountLifeText(m, s), 'yours for good (Beastmaster)');
  startRide(s, m.id); const left = m.left; assert.equal(tickRide(s, 1e6), null); assert.equal(m.left, left, 'no clock');
  for (let i = 0; i < MOUNT_RIDE.sections + 2; i++) assert.equal(noteRideSection(s, `${i},9`), null); assert.equal(ridingMount(s).id, m.id, 'no section count');
  for (let i = 0; i < MOUNT_RIDE.cap + 2; i++) stableMount(s, 'stalker'); assert.equal(s.mounts.stable.filter((q: any) => q.beast === 'briarStag').length, 2, 'catches never push it out');
  assert.equal(s.mounts.stable.filter((q: any) => q.beast === 'stalker').length, MOUNT_RIDE.cap, 'the three still hold for the rest');
  assert.match(beastmasterProgressText(s, 'briarStag'), /3\/3 catches · research 4\/4 · kept/);
  // the catch itself, in the game: the message on the bonding catch
  const h = journey(); const gh: any = new Game(h, 0); gh.map = flat(); gh.area = 'overworld'; catches(h, 2);
  const beast: any = { id: 'stag-x', kind: 'briarStag', worldBeast: 'briarStag', hp: 10, maxHp: 1000, x: 5, y: 5 }; gh.enemies = [beast];
  const msg = gh.catchBeast(beast, 'briarStag'); assert.match(msg, /The Briar Stag is yours for good\./); assert.equal(h.mounts.caught.briarStag, 3);
});

test('kept, Beastmaster keeps it as the Triceratops: never thrown off, back after a forced dismount, waits when she climbs down', () => {
  const s = journey(); const g: any = new Game(s, 0); g.map = flat(); g.enemies = []; g.builds = []; g.projectiles = []; g.area = 'overworld'; g.tickWorldBeasts = () => {};
  catches(s, 3); const m = s.mounts.stable.find((q: any) => q.beast === 'briarStag'); Object.assign(g.player, { x: 10, y: 10, hp: s.maxHp, maxHp: s.maxHp });
  startRide(s, m.id); g._mountHp = g.player.hp; let t = 1000; const step = (n = 1) => { for (let i = 0; i < n; i++) g.update(.05, idle, (t += 50)); };
  step(); assert.equal(s.mounts.beastmaster?.with, m.id);
  g.player.hp = s.maxHp * (1 - MOUNT_RIDE.knockoff - .1); step(); assert.equal(ridingMount(s)?.id, m.id, 'not thrown off');
  let blocked = true; const real = g.mountBlock.bind(g); g.mountBlock = (q: any) => (blocked ? 'Land first.' : real(q)); step(); assert.equal(ridingMount(s), null);
  blocked = false; step(Math.ceil(BEASTMASTER.returnSeconds / .05) + 2); assert.equal(ridingMount(s)?.id, m.id, 'it came back');
  g.actMount(); assert.equal(ridingMount(s), null); step(60); assert.equal(ridingMount(s), null, 'it waits');
});

test('catch counts and a kept caught mount survive a reload exactly; a ride on it resumes', () => {
  const s = journey(); const g: any = new Game(s, 0); g.map = flat(); g.area = 'overworld'; catches(s, 3); const m = s.mounts.stable.find((q: any) => q.beast === 'briarStag'); startRide(s, m.id);
  s.mounts.caught.briarStag = 4;
  const back = deserializeSave(serializeSave(s)); assert.equal(back.version, 14); assert.equal(back.mounts.caught.briarStag, 4); assert.equal(back.mounts.riding, m.id);
  const q = back.mounts.stable.find((o: any) => o.id === m.id); assert.equal(q.left, m.left); assert.deepEqual(q.seen, m.seen); assert.equal(keptMount(q, back), true);
  const junk = JSON.parse(JSON.stringify(s)); junk.mounts.caught.briarStag = '7.9'; junk.mounts.caught.stalker = -3; const n = migrateSave(junk);
  assert.equal(n.mounts.caught.briarStag, 7); assert.equal(n.mounts.caught.stalker, 0, 'normalised');
});

test('unsetting Beastmaster: it rides on its clock again with its catches kept; nothing is lost or broken, and setting it again keeps it again', () => {
  const s = journey(); new Game(s, 0); catches(s, 3); for (let i = 0; i < 3; i++) stableMount(s, 'stalker');
  const stags = s.mounts.stable.filter((q: any) => q.beast === 'briarStag'), m = stags[0]; assert.equal(keptMount(m, s), true);
  s.lattice.passives = []; assert.equal(keptMount(m, s), false, 'timed again'); assert.equal(s.mounts.caught.briarStag, 3, 'its catches kept');
  const back = migrateSave(JSON.parse(JSON.stringify(s))); assert.equal(back.mounts.stable.filter((q: any) => q.beast === 'briarStag').length, stags.length, 'no earned mount trimmed away while unset');
  startRide(s, m.id); const left = m.left; tickRide(s, 5); assert.equal(m.left, left - 5, 'its clock runs on from where it stood');
  s.lattice.passives = [BEASTMASTER.key]; assert.equal(keptMount(m, s), true, 'set again: kept again'); tickRide(s, 5); assert.equal(m.left, left - 5);
});
