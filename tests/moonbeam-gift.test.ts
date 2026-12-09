// The one-time Moon Phase gift (Tim, 2026-12-09: "give everyone in the game a free Moon Phase"): items.ts MOONBEAM_GIFT and
// ensureMoonPhaseGift, moonbeam-find.ts giftMoonPhase, Game.giftMoonPhase (called by main.ts startGame only).
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, EQUIPMENT_CAPACITY } from '../src/game.ts';
import { MOONBEAM_GIFT, MOONBEAM_ITEM, ensureMoonPhaseGift, isMoonbeam, primaryProfile, PRIMARY_PROFILES, weaponKey } from '../src/items.ts';
import { giftMoonPhase, holdsMoonPhase, moonbeamItem, moonbeamShrineObject, openMoonbeamShrine, moonbeamRecipeOpen } from '../src/moonbeam-find.ts';
import { validateJourney, splitSnapshot, assembleSave } from '../src/persistence.ts';
import { createShelterFixture } from '../src/proving-ground-fixtures.ts';
import { createLabFixture } from '../src/proving-ground-labs.ts';
import { createJourneyFixture, PROVING_GROUND_HANDOFF } from '../src/proving-ground-handoff.ts';

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v));
const moons = (s: any) => [...Object.values(s.equipment || {}), ...(s.inventory || [])].filter((q: any) => isMoonbeam(q));
const giftLines = (s: any) => s.narrative.journal.filter((j: any) => j.recordId === MOONBEAM_GIFT.journal);
// A production start, as main.ts startGame does it: the Game, then its one-time gift.
const start = (s: any, now = 0) => { const g: any = new Game(s, now); const r = g.giftMoonPhase(); return { g, r }; };

// A journey from before Moon Phase existed (r1209 and earlier): no moonbeam record and no gift record.
function preMoonPhase() { const s: any = freshSave(); s.seed = 'GIFT-OLD'; s.level = 7; delete s.moonbeam; delete s.moonPhaseGift; s.futureTopLevel = { kept: [1, 2] }; return clone(s); }
// A journey as r1213 wrote it: a moonbeam record with its shrine waiting, and no gift record.
function r1213() { const s: any = freshSave(); s.seed = 'GIFT-1213'; s.level = 12; delete s.moonPhaseGift; s.moonbeam = { v: 1, gauge: 40, uses: 0, daggers: 1, unlocked: false, forged: 0, find: { v: 1, i: 2, rx: 33, ry: 4, x: 9, y: 12, state: 'waiting' }, future: 'kept' }; return clone(s); }

test('the gift record is normalised in freshSave and migrateSave: 0 until settled, any settled value kept as it is', () => {
  assert.equal(freshSave().moonPhaseGift, 0);
  assert.equal(migrateSave(preMoonPhase()).moonPhaseGift, 0);
  assert.equal(migrateSave(r1213()).moonPhaseGift, 0);
  for (const bad of [null, false, '', 0, undefined]) { const s: any = freshSave(); s.moonPhaseGift = bad; assert.equal(migrateSave(clone(s)).moonPhaseGift, 0, String(bad)); }
  for (const kept of ['given', 'owned', 'future-v2', true, 2, { v: 3, note: 'later build' }]) { const s: any = freshSave(); s.moonPhaseGift = kept; assert.deepEqual(migrateSave(clone(s)).moonPhaseGift, kept, JSON.stringify(kept)); }
  const s: any = { moonPhaseGift: 'given' }; assert.equal(ensureMoonPhaseGift(s), 'given'); assert.equal(ensureMoonPhaseGift(null), 0);
  assert.deepEqual(MOONBEAM_GIFT, { flag: 'moonPhaseGift', id: 'primary-moonbeam-gift', journal: 'moonbeam-gift', title: 'Moon Phase', message: 'A gift: Moon Phase has been added to your pack.' });
});

test('a pre-Moon Phase journey and an r1213 journey each receive exactly one ordinary Moon Phase on their next start', () => {
  for (const make of [preMoonPhase, r1213]) {
    const raw = make(), s: any = migrateSave(raw), g: any = new Game(s, 0); // the constructor's own grants (milestone gear) come first
    const weapon = clone(s.equipment.primary), slot = s.activeWeaponSlot, packBefore = clone(s.inventory), moonbeamBefore = clone(s.moonbeam);
    const r = g.giftMoonPhase();
    assert.equal(r.given, true); assert.equal(s.moonPhaseGift, 'given');
    const got = moons(s); assert.equal(got.length, 1, make.name);
    const w: any = got[0];
    assert.deepEqual(s.inventory.slice(0, -1), packBefore, 'the pack keeps everything it had'); assert.equal(s.inventory.at(-1), w, 'the gift is in the pack');
    assert.deepEqual(s.equipment.primary, weapon, 'not equipped; the weapon in hand is unchanged'); assert.equal(s.activeWeaponSlot, slot);
    assert.equal(w.id, MOONBEAM_GIFT.id); assert.equal(w.name, MOONBEAM_ITEM.name); assert.equal(w.slot, 'primary'); assert.equal(w.property, 'lunar');
    assert.equal('awakened' in w, false, 'never awakened'); assert.equal(w.upgradeRank, 0); assert.equal(w.tier, 'rare');
    const found = moonbeamItem(s, false); assert.equal(w.power, found.power, 'the level a shrine find has'); assert.equal(w.basePower, found.basePower);
    assert.equal(primaryProfile(w), PRIMARY_PROFILES[MOONBEAM_ITEM.key]); assert.equal(weaponKey(w), 'moonbeam');
    assert.deepEqual(s.moonbeam, moonbeamBefore, 'the shrine find and recipe are left as they were');
    assert.equal(g.message, MOONBEAM_GIFT.message); assert.ok(String(g.glyphNotice).startsWith(MOONBEAM_GIFT.message), 'shown again after the first frame, ahead of any queued line');
    if (s.level > 1) assert.equal(g.glyphNotice, `${MOONBEAM_GIFT.message} Every triad is now written in your codex (Glyphs).`, 'the codex gift line queued by the constructor follows it');
    assert.equal(giftLines(s).length, 1); assert.equal(giftLines(s)[0].text, MOONBEAM_GIFT.message);
    if (make === preMoonPhase) assert.deepEqual(s.futureTopLevel, { kept: [1, 2] }, 'unknown top-level fields survive');
    if (make === r1213) assert.equal(s.moonbeam.future, 'kept');
  }
  const legacy: any = migrateSave({ version: 9, seed: 'GIFT-V9', level: 3 }); assert.equal(legacy.moonPhaseGift, 0);
  start(legacy); assert.equal(moons(legacy).length, 1); assert.equal(legacy.moonPhaseGift, 'given');
});

test('never twice: reload, re-migration, export and import, the save split and repeated calls give nothing more', () => {
  const s: any = migrateSave(r1213()); const { g } = start(s, 1000);
  assert.equal(giftMoonPhase(s), null); assert.equal(g.giftMoonPhase(), null); assert.equal(moons(s).length, 1);
  const snap = g.exportSnapshot(2000); assert.equal(snap.moonPhaseGift, 'given');
  const again: any = migrateSave(migrateSave(clone(snap))); assert.equal(again.moonPhaseGift, 'given');
  const reloaded = start(again, 3000); assert.equal(reloaded.r, null); assert.equal(moons(again).length, 1); assert.equal(reloaded.g.glyphNotice === MOONBEAM_GIFT.message, false); assert.equal(giftLines(again).length, 1);
  // (A reload inside the line's display time shows it again, as exact resume restores any on-screen line: session.message.)
  const exported = JSON.stringify({ format: 'infinite-corridor-journey', formatVersion: 1, slot: 1, exportedAt: 0, save: snap });
  const valid = validateJourney(JSON.parse(exported).save); assert.equal(valid.health, 'healthy');
  const imported: any = valid.save; assert.equal(start(imported, 4000).r, null); assert.equal(moons(imported).length, 1);
  const { main, puts } = splitSnapshot(clone(snap)); const back: any = migrateSave(clone(assembleSave(main, new Map(puts))));
  assert.equal(back.moonPhaseGift, 'given'); assert.equal(start(back, 5000).r, null); assert.equal(moons(back).length, 1);
  // A gift that was given and then sold or salvaged is not given again.
  imported.inventory = imported.inventory.filter((q: any) => !isMoonbeam(q)); assert.equal(start(migrateSave(clone(imported))).r, null);
});

test('a new journey receives it at its first start', () => {
  const s: any = freshSave(); s.seed = 'GIFT-NEW'; s.name = 'New';
  assert.equal(s.moonPhaseGift, 0); assert.equal(moons(s).length, 1 - 1);
  const { g, r } = start(s);
  assert.equal(r.given, true); assert.equal(s.moonPhaseGift, 'given'); assert.equal(s.inventory.length, 1); assert.equal(isMoonbeam(s.inventory[0]), true);
  assert.equal(s.equipment.primary.name, 'Salvage Blade', 'the starting blade stays in hand'); assert.equal(g.moonbeamEquipped(), false);
  assert.equal(s.inventory[0].power, 3, 'a level-1 journey gets the level-1 find power'); assert.equal('awakened' in s.inventory[0], false);
});

test('a journey that already holds a Moon Phase is only marked: no copy, no message, nothing changed', () => {
  const awakened = { ...moonbeamItem({ level: 20 }, false), power: 40, upgradeRank: 8, awakened: { resonance: 'wildfire', version: 1 } };
  const places: Record<string, (s: any) => void> = {
    equipped: (s) => { s.equipment.primary = clone(awakened); },
    pack: (s) => { s.inventory.push({ ...moonbeamItem(s, true), id: 'primary-moonbeam-forged-1' }); },
    preset: (s) => { s.presetGear = [{ primary: clone(awakened) }]; },
    sling: (s) => { s.sling = [clone(awakened)]; },
    legacyName: (s) => { s.inventory.push({ id: 'primary-moonbeam', name: 'Moonbeam', slot: 'primary', power: 9, property: 'lunar', tier: 'rare', affixes: [] }); },
  };
  for (const [where, put] of Object.entries(places)) {
    const raw: any = r1213(); put(raw); const s: any = migrateSave(clone(raw)); assert.equal(holdsMoonPhase(s), true, where);
    const g: any = new Game(s, 0), before = clone({ equipment: s.equipment, inventory: s.inventory, presetGear: s.presetGear, sling: s.sling });
    const r = g.giftMoonPhase();
    assert.deepEqual(r, { given: false, item: null, message: null }, where); assert.equal(s.moonPhaseGift, 'owned', where);
    assert.deepEqual(clone({ equipment: s.equipment, inventory: s.inventory, presetGear: s.presetGear, sling: s.sling }), before, `${where}: nothing added or changed (an awakened one stays awakened)`);
    assert.notEqual(g.message, MOONBEAM_GIFT.message); assert.equal(giftLines(s).length, 0);
    assert.equal(start(migrateSave(clone(g.exportSnapshot(1)))).r, null, `${where}: settled for good`);
  }
  // Opened the shrine but salvaged the weapon: holds none, so the gift is given.
  const salvaged: any = r1213(); salvaged.moonbeam.unlocked = true; salvaged.moonbeam.find.state = 'opened';
  const s: any = migrateSave(salvaged); assert.equal(start(s).r.given, true); assert.equal(moons(s).length, 1); assert.equal(s.moonbeam.unlocked, true);
  // Other primaries and non-primaries named alike are not a Moon Phase.
  assert.equal(holdsMoonPhase({ equipment: { primary: { name: 'Verge Cleaver', slot: 'primary' } }, inventory: [{ name: 'Moon Phase', slot: 'charm' }] }), false);
});

test('a full pack still takes the gift: nothing is salvaged for room and the record is written with it', () => {
  const raw: any = r1213();
  raw.inventory = Array.from({ length: EQUIPMENT_CAPACITY }, (_, i) => ({ id: `kiln-${i}`, name: 'Kiln Mantle', slot: 'armor', power: 1 + (i % 5), basePower: 1 + (i % 5), upgradeRank: 0, property: 'guard', tier: 'common', affixes: [] }));
  const s: any = migrateSave(raw), pack = clone(s.inventory), iron = s.materials.cinderIron, dust = s.glyphDust;
  const { r } = start(s);
  assert.equal(r.given, true); assert.equal(s.moonPhaseGift, 'given');
  assert.equal(s.inventory.length, EQUIPMENT_CAPACITY + 1); assert.deepEqual(s.inventory.slice(0, EQUIPMENT_CAPACITY), pack, 'every piece kept');
  assert.equal(isMoonbeam(s.inventory.at(-1)), true); assert.equal(s.materials.cinderIron, iron); assert.equal(s.glyphDust, dust, 'no salvage happened');
  const back: any = migrateSave(clone(s)); assert.equal(back.inventory.length, EQUIPMENT_CAPACITY + 1, 'the over-full pack survives a reload');
});

test('the shrine is still found afterwards: it gives its own copy, unlocks forging, and the gift is not repeated', () => {
  const s: any = migrateSave(r1213()); start(s);
  const object = moonbeamShrineObject(s.moonbeam.find); const stored: any[] = [];
  const opened = openMoonbeamShrine(s, object, (item: any) => { stored.push(item); s.inventory.push(item); return true; });
  assert.equal(opened.ok, true); assert.equal(opened.first, true); assert.equal(stored[0].id, MOONBEAM_ITEM.key, 'the shrine copy keeps its own id');
  assert.equal(moonbeamRecipeOpen(s), true); assert.equal(moons(s).length, 2); assert.equal(s.moonPhaseGift, 'given');
  assert.equal(start(migrateSave(clone(s))).r, null);
});

test('Proving Ground saves never receive the gift or its line, and production saves are not touched', () => {
  const shelter = createShelterFixture('timber', 0);
  assert.equal(shelter.save.moonPhaseGift, 0); assert.equal(moons(shelter.save).length, 0); assert.notEqual(shelter.game.message, MOONBEAM_GIFT.message); assert.equal(giftLines(shelter.save).length, 0);
  const lab = createLabFixture({ lab: 'shelters', now: 0 });
  assert.equal(lab.save.moonPhaseGift, 0); assert.equal(moons(lab.save).length, 0); assert.notEqual(lab.game.message, MOONBEAM_GIFT.message);
  // The handoff: a scratch copy of a production journey that has not had its gift yet.
  const production: any = migrateSave(r1213()), frozen = JSON.stringify(production);
  const fixture: any = createJourneyFixture({ format: PROVING_GROUND_HANDOFF.format, createdAt: Date.now(), save: production }, 0);
  assert.equal(fixture.save.moonPhaseGift, 0); assert.equal(moons(fixture.save).length, 0); assert.notEqual(fixture.game.message, MOONBEAM_GIFT.message); assert.notEqual(fixture.game.glyphNotice, MOONBEAM_GIFT.message); assert.equal(giftLines(fixture.save).length, 0);
  assert.equal(JSON.stringify(production), frozen, 'the production journey is unchanged by the laboratory');
});

test('exact resume is intact: the gift touches only the pack, its record and the Journal', () => {
  const s: any = migrateSave(r1213()); s.session.x = 11.25; s.session.y = 7.5; s.session.playerRuntime.hp = 33;
  const g: any = new Game(s, 1000), before: any = clone(g.exportSnapshot(1500));
  g.giftMoonPhase(); const after: any = clone(g.exportSnapshot(1500));
  // session.message is the line on screen (exact resume shows it again) and savedAt the wall clock; nothing else may move.
  const strip = (q: any) => { const { inventory, moonPhaseGift, narrative, updatedAt, session, ...rest } = q; const { message, savedAt, ...live } = session; return { ...rest, session: live }; };
  assert.deepEqual(strip(after), strip(before), 'session, position, runtime and every other field are as they were');
  assert.equal(after.session.message, MOONBEAM_GIFT.message);
  assert.equal(after.inventory.length, before.inventory.length + 1); assert.equal(after.narrative.journal.length, before.narrative.journal.length + 1);
  const resumed: any = new Game(migrateSave(clone(after)), 9000); assert.equal(resumed.giftMoonPhase(), null);
  const again: any = clone(resumed.exportSnapshot(9500));
  assert.deepEqual([again.session.area, again.session.rx, again.session.ry, again.session.x, again.session.y, again.session.playerRuntime.hp], [after.session.area, after.session.rx, after.session.ry, after.session.x, after.session.y, after.session.playerRuntime.hp]);
  assert.deepEqual(moons(again), moons(after), 'the gifted Moon Phase resumes exactly'); assert.equal(again.inventory.length, after.inventory.length); assert.equal(again.moonPhaseGift, 'given');
});
