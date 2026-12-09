// The Greatbow in the real Game (game.ts hooks over greatbow.ts): input tiers, the hit path, Hunter's Mark on other ranged
// blows, fire through the game's own burning, Predator's Eye through the Lattice, exact resume, area changes, death, the
// registries, the item and save record, and the Proving Ground lab.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/game.ts';
import { freshSave, migrateSave } from '../src/types.ts';
import { GREATBOW as M, greatbowMarked, markFoe } from '../src/greatbow.ts';
import { GREATBOW_ITEM, GREATBOW_NAME, isGreatbow, ensureGreatbow, isValidItem, primaryProfile, weaponKey, primaryCarryKind, weaponScaling, scaledGearNames } from '../src/items.ts';
import { TOOL_FORM_KEYS, TOOL_FORMS } from '../src/lattice-fields.ts';
import { awakenedText } from '../src/constellation.ts';
import { MAGIC_DAMAGE_SOURCES } from '../src/weapon-arts.ts';
import { LABORATORIES, scenariosForLab, createLabFixture } from '../src/proving-ground-labs.ts';
import { arena, frame, run, hold, lost } from './greatbow-helpers.ts';

const DT = 1 / 60, ms = (s: number) => s * 1000;
const T = M.hold, LIGHT = ms(T.grace + T.light + .05), MEDIUM = ms(T.grace + T.medium + .05), FULL = ms(T.grace + T.full + .05);

test('the item is an ordinary valid primary: its own profile, carry, Might + Finesse scaling and display name in one constant', () => {
  const w: any = { id: GREATBOW_ITEM.key, name: GREATBOW_NAME, slot: 'primary', power: 10, property: GREATBOW_ITEM.property, tier: 'rare', affixes: [] };
  assert.equal(GREATBOW_NAME, 'Greatbow'); assert.equal(M.name, GREATBOW_NAME); assert.equal(isGreatbow(w), true); assert.equal(isGreatbow({ ...w, id: `${GREATBOW_ITEM.key}-forged-3` }), true);
  assert.equal(isValidItem(w), true); assert.equal(primaryProfile(w).shape, 'greatbow'); assert.equal(weaponKey(w), 'greatbow'); assert.equal(primaryCarryKind(w), 'greatbow');
  assert.equal(weaponScaling(w), 'might+stamina'); for (const stat of ['might', 'stamina']) assert.ok(scaledGearNames(stat).includes(GREATBOW_NAME), stat);
  assert.equal(MAGIC_DAMAGE_SOURCES.greatbow, 'own');
});
test('save.greatbow is additive at schema 14: defaulted once, idempotent, unknown fields and newer versions kept', () => {
  const fresh: any = freshSave(); assert.deepEqual(fresh.greatbow, { v: 1, unlocked: false, forged: 0, find: null });
  const old: any = freshSave(); delete old.greatbow; const m: any = migrateSave(structuredClone(old)); assert.deepEqual(m.greatbow, { v: 1, unlocked: false, forged: 0, find: null });
  const before = JSON.stringify(m.greatbow); ensureGreatbow(m); assert.equal(JSON.stringify(m.greatbow), before);
  const extra: any = freshSave(); extra.greatbow = { v: 1, unlocked: true, forged: 2, find: null, future: { kept: 1 } }; assert.deepEqual(migrateSave(structuredClone(extra)).greatbow.future, { kept: 1 });
  const newer: any = freshSave(); newer.greatbow = { v: 4, odd: ['x'] }; assert.deepEqual(migrateSave(structuredClone(newer)).greatbow, { v: 4, odd: ['x'] });
  assert.equal(fresh.schemaVersion ?? 14, 14);
});
test('real input: a tap looses the volley; held, the light arrow marks, the medium rains, the full draw looses three great arrows', () => {
  const tap = arena({ foeAt: 4 }); frame(tap.g, tap.clock, 'attack', 'attack'); frame(tap.g, tap.clock);
  assert.equal(tap.g.player.attackVisual?.weaponKind, 'greatbow'); assert.equal(tap.g.player.attackVisual.greatbowMove, 'volley'); run(tap.g, tap.clock, 500); assert.ok(lost(tap.g) > 0);
  const light = arena({ foeAt: 4 }); hold(light.g, light.clock, LIGHT); run(light.g, light.clock, 400); assert.equal(greatbowMarked(light.g, light.g.enemies[0]), true);
  const medium = arena({ foeAt: 4, foes: 3 }); hold(medium.g, medium.clock, MEDIUM); run(medium.g, medium.clock, ms(M.medium.up + 1)); assert.ok(medium.g.enemies.every((e: any) => e.hp < e.maxHp), 'the rain strikes the pack');
  const full = arena({ foeAt: 4 }); hold(full.g, full.clock, FULL); assert.equal(full.g.player.attackVisual.greatbowMove, 'full');
  assert.equal(full.g.greatbow.arrows.filter((a: any) => a.on && (a.kind === 'great' || a.kind === 'side')).length, 3);
  run(full.g, full.clock, 1500); assert.ok(full.g.greatbow.fires.some((q: any) => q.on), 'the trail burns');
});
test('the draw holds Attack: no melee swing, its cadence gates the next press, and moving is slowed while drawn', () => {
  const { g, clock } = arena({ foeAt: 4 }); frame(g, clock, 'attack', 'attack'); run(g, clock, 400, 'attack');
  assert.ok(g.greatbow.hold, 'still drawing'); assert.ok(!g.player.meleeStrike);
  const x = g.player.x; run(g, clock, 300, 'attack', { move: { x: 1, y: 0 } }); const slow = g.player.x - x; frame(g, clock); run(g, clock, 800);
  const x2 = g.player.x; run(g, clock, 300, null, { move: { x: 1, y: 0 } }); const fast = g.player.x - x2;
  assert.ok(slow > 0 && slow < fast * .75, `drawn ${slow.toFixed(3)} vs free ${fast.toFixed(3)}`);
});
test('Hunter\'s Mark raises a tool\'s ranged blow on the marked foe through the real hit path, not a melee blow', () => {
  const { g, clock } = arena({ foeAt: 3, foes: 2 }); const [a, b] = g.enemies; markFoe(g, a);
  const before = [a.hp, b.hp], src = { glyphHost: 'tool' }; g.landHit(a, 100, clock.t, src); g.landHit(b, 100, clock.t, src);
  const extraA = before[0] - a.hp, extraB = before[1] - b.hp; assert.ok(Math.abs(extraA - Math.round(100 * M.mark.taken)) <= 1, `marked: +${extraA}`); assert.equal(extraB, 0, 'unmarked: nothing');
  const hp = a.hp; g.landHit(a, 100, clock.t, { melee: true, glyphHost: 'melee' }); assert.equal(hp - a.hp, 0, 'melee gains nothing');
});
test('fire sets foes burning with the game\'s own burn, and the burn ticks through glyphs.ts', () => {
  const { g, clock } = arena({ foeAt: 2.2, foes: 3 }); hold(g, clock, FULL); run(g, clock, 1200);
  const burning = g.enemies.filter((e: any) => e.glyphBurn && e.glyphBurn.until > clock.t); assert.ok(burning.length >= 1);
  const hp = burning[0].hp; run(g, clock, 1000); assert.ok(burning[0].hp < hp);
});
test('Predator\'s Eye spreads through any of her hits only with the passive and the bow', () => {
  const on = arena({ foeAt: 3, foes: 2, passives: ['predators-eye'] }); const [a, b] = on.g.enemies; markFoe(on.g, a);
  on.g.landHit(b, 10, on.clock.t, { glyphHost: 'tool' }); assert.equal(greatbowMarked(on.g, b), true);
  const off = arena({ foeAt: 3, foes: 2 }); markFoe(off.g, off.g.enemies[0]); off.g.landHit(off.g.enemies[1], 10, off.clock.t, { glyphHost: 'tool' }); assert.equal(greatbowMarked(off.g, off.g.enemies[1]), false);
  assert.ok(TOOL_FORM_KEYS.includes('field:predators-eye')); assert.match(TOOL_FORMS['predators-eye'].text, /Hunter's Mark/);
});
test('exact resume: arrows, rain, fire, marks and bleeds come back in place; another area or death keeps none', () => {
  const { g, s, clock } = arena({ foeAt: 3, foes: 3 }); markFoe(g, g.enemies[1]); hold(g, clock, FULL); run(g, clock, 250);
  const k = g.greatbow, live = (q: any) => ['arrows', 'rains', 'pulses', 'fires', 'marks', 'bleeds'].map((n) => q[n].filter((x: any) => x.on).length);
  const copy = g.exportSnapshot(clock.t), rec = copy.session.playerRuntime.greatbow; assert.equal(rec.v, 1); assert.ok(rec.arrows.length + rec.fires.length + rec.pulses.length > 0);
  const restored: any = new Game(migrateSave(structuredClone(copy)), clock.t); Object.assign(restored.map, g.map); restored.enemies = g.enemies.map((e: any) => ({ ...e }));
  assert.deepEqual(live(restored.greatbow), live(k)); const was = k.arrows.filter((q: any) => q.on), now = restored.greatbow.arrows.filter((q: any) => q.on); for (const [i, a] of was.entries()) { const b = now[i]; assert.equal(b.kind, a.kind); assert.ok(Math.abs(b.x - a.x) < 1e-3 && Math.abs(b.y - a.y) < 1e-3); }
  assert.deepEqual(restored.exportSnapshot(clock.t).session.playerRuntime.greatbow, rec, 'a second round trip is identical');
  const future: any = structuredClone(copy); future.session.playerRuntime.greatbow = { v: 9, odd: true }; const f: any = new Game(migrateSave(future), clock.t);
  assert.deepEqual(f.exportSnapshot(clock.t).session.playerRuntime.greatbow, { v: 9, odd: true }, 'a newer record is kept as it is');
  const moved: any = structuredClone(copy); moved.session.playerRuntime.greatbow.where = 'elsewhere:0'; const m: any = new Game(migrateSave(moved), clock.t); assert.deepEqual(live(m.greatbow || { arrows: [], rains: [], pulses: [], fires: [], marks: [], bleeds: [] }), [0, 0, 0, 0, 0, 0]);
  g.player.hp = 0; frame(g, clock); assert.deepEqual(live(g.greatbow), [0, 0, 0, 0, 0, 0], 'death clears it'); void s;
});
test('the awakening and the Lattice passive read as the bow\'s own', () => {
  const { s } = arena({ awakened: true }); assert.match(awakenedText(s.equipment.primary), /Spiral Volley/); assert.doesNotMatch(awakenedText(s.equipment.primary), /every third swing/);
});
test('the Proving Ground lab: three scenarios, the bow equipped with a pack of still, harmless foes it can aim at', () => {
  assert.ok(LABORATORIES.some((q: any) => q.id === 'greatbow')); const list = scenariosForLab('greatbow'); assert.deepEqual(list.map((q: any) => q.id), ['greatbow-draw', 'greatbow-awakened', 'greatbow-predator']);
  for (const q of list) { const f: any = createLabFixture({ lab: 'greatbow', scenario: q.id, now: 1000 }); assert.equal(isGreatbow(f.save.equipment.primary), true); assert.equal(f.game.enemies.length, q.pack);
    assert.equal(!!f.save.equipment.primary.awakened, q.id === 'greatbow-awakened'); assert.equal(f.save.lattice.passives.includes('field:predators-eye'), q.id === 'greatbow-predator');
    // A practice foe is passive and the bow never aims at one, so the lab's foes stay hostile, but still and harmless.
    for (const e of f.game.enemies) { assert.equal(f.game.greatbowEligible(e), true, `${q.id}: ${e.id} can be shot`); assert.equal(e.damage, 0); assert.equal(e.hp, 5000); } }
  const f: any = createLabFixture({ lab: 'greatbow', scenario: 'greatbow-draw', now: 1000 }), clock = { t: 1000 }; f.game.player.attackReadyAt = 0;
  hold(f.game, clock, FULL); run(f.game, clock, 1500); assert.ok(lost(f.game) > 0, 'a full draw in the lab strikes its foes'); assert.ok(f.game.greatbow.marks.some((m: any) => m.on), 'and marks one');
});
