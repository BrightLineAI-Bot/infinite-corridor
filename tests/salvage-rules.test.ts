// Salvage rules (Tim, 2026-12-29: "my sling shouldn't fill up with pieces of gear unless I put them in there... only the gear I'm
// wearing for upgrades of the gear I'm wearing... power is the only thing that matters to me... if I get a piece of gear that's
// higher power than other pieces of gear in the pack, then it should not be salvaged... it shouldn't auto salvage new unique
// pieces of gear... an orange indicator... I'm never getting any Moon Phases"). The sling is never filled by a pickup; worn-gear
// mode keeps every higher-power upgrade; a full pack never takes the best piece of a kind and salvages lower duplicates; the first
// copy of a unique is kept and shown new until seen or equipped (smithy.ts UNIQUE_FINDS); Moon Phase copies drop once its shrine
// is found, at the rate the relic-drop table gives. All from fresh saves.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { freshSave, migrateSave } from '../src/types.ts';
import { storeInventoryItem, autoSalvageWhy, autoSalvageNow, equipInventoryItem, keepMarked, packBestOfKind, packKind, EQUIPMENT_CAPACITY } from '../src/game.ts';
import { setAutoSalvage, UNIQUE_FINDS, uniqueIdOf, uniqueKey, isFirstFind, noteUniqueFinds, clearUniqueFresh } from '../src/smithy.ts';
import { SLING, toSling } from '../src/sling.ts';
import { generateItem, isMoonbeam } from '../src/items.ts';
import { moonbeamItem } from '../src/moonbeam-find.ts';
import { RELIC_DROPS, relicDropPool, rollRelicDrop } from '../src/relic-drops.ts';
import { RELIC_DROP_MAKERS } from '../src/relic-drops-run.ts';

const clone = (o) => JSON.parse(JSON.stringify(o));
const piece = (id, name, slot, property, over: any = {}) => ({ id, name, slot, property, tier: 'common', power: 10, basePower: 10, upgradeRank: 0, affixes: [], ...over });
const KINDS = { primary: ['Cinder Pike', 'reach'], secondary: ['Rift Bombard', 'blast'], armor: ['Kiln Mantle', 'guard'], charm: ['Quiet Compass', 'discovery'] };
const OTHER = { primary: ['Verge Cleaver', 'impact'], secondary: ['Needle Caster', 'quick'], armor: ['Glassweave Coat', 'stamina'], charm: null };
const of = (slot, id, power, over: any = {}, kinds = KINDS) => { const [name, property] = kinds[slot]; return piece(id, name, slot, property, { power, basePower: power, ...over }); };
const SLOTS = ['primary', 'secondary', 'armor', 'charm'];
const bare = () => { const s: any = freshSave(); s.seed = 'SALVAGE-RULES'; s.inventory = []; s.equipment = { primary: null, secondary: null, armor: null, charm: null }; s.sling = []; s.presetGear = [{ primary: null, secondary: null }, { primary: null, secondary: null }]; s.materials.cinderIron = 0; s.materials.lumenDust = 0; s.glyphDust = 0; return s; };
// "Only the gear I'm wearing": on, relic keeping off, upgrades on, every row at Salvage (the default).
const wornOnly = (s) => { for (const [k, v] of Object.entries({ on: true, relics: false, upgrades: true })) setAutoSalvage(s, k, v); return s; };
const wearing = (s, power = 50) => { for (const slot of SLOTS) s.equipment[slot] = of(slot, `worn-${slot}`, power); return s; };

test('the sling is never filled by a pickup: a full pack of kept pieces, hundreds of drops, every setting', () => {
  for (const relics of [true, false]) for (const rows of ['keep', 'salvage']) {
    const s: any = wearing(bare(), 5); setAutoSalvage(s, 'on', true); setAutoSalvage(s, 'relics', relics);
    for (const id of ['armor', 'charm', 'weapon-other', 'tool-other', 'cinder-pike', 'rift-bombard']) setAutoSalvage(s, id, rows);
    s.inventory = Array.from({ length: EQUIPMENT_CAPACITY }, (_, i) => of(SLOTS[i % 4], `k${i}`, 30 + (i % 9), { tier: 'epic' }));
    for (let n = 0; n < 300; n++) { const r: any = storeInventoryItem(s, generateItem(`SALVAGE-RULES:drop:${n}`, 20 + (n % 30))); assert.equal(r.slung, undefined); }
    assert.deepEqual(s.sling, [], `nothing went to the sling (relics ${relics}, rows ${rows})`);
    assert.ok(s.inventory.length <= EQUIPMENT_CAPACITY + 1, 'and the pack stayed at its size');
  }
  const t: any = bare(); t.inventory = [of('primary', 'mine', 5)]; assert.equal(toSling(t, 0).ok, true, 'putting a piece in by hand still works'); assert.equal(t.sling.length, 1); assert.ok(SLING.size >= 1);
  const src = readFileSync(new URL('../src/game.ts', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /sling\.push\(/, 'no rule in game.ts pushes into the sling');
});

test('worn-gear mode keeps every higher-power upgrade: weapons, tools, armour, charms; same kind, another kind, relic tier', () => {
  const s: any = wearing(wornOnly(bare()), 50);
  for (const slot of SLOTS) {
    assert.equal(autoSalvageWhy(s, of(slot, `same-${slot}`, 51)), 'upgrade', `a stronger ${slot} of the worn kind`);
    assert.equal(autoSalvageWhy(s, of(slot, `eq-${slot}`, 50, { upgradeRank: 9, tier: 'relic' })), null, `an equal-power ${slot}: power alone decides`);
    assert.equal(autoSalvageWhy(s, of(slot, `lo-${slot}`, 49, { tier: 'relic' })), null, `a weaker ${slot} goes, whatever its tier`);
    assert.equal(autoSalvageWhy(s, of(slot, `rt-${slot}`, 64, { tier: 'relic', upgradeRank: 8, basePower: 56 })), 'upgrade', `a relic-tier ${slot} above the worn power`);
    if (OTHER[slot]) { assert.equal(autoSalvageWhy(s, of(slot, `oth-${slot}`, 60, {}, OTHER)), 'upgrade', `another ${slot} kind above everything worn in the slot`); assert.equal(autoSalvageWhy(s, of(slot, `oth-lo-${slot}`, 45, {}, OTHER)), null); }
    for (const r of [storeInventoryItem(s, of(slot, `kept-${slot}`, 55))]) assert.equal(r.stored, true, `the ${slot} upgrade is in the pack`);
  }
  // awakened and forged pieces (a smith's work) are never auto-salvaged, below the worn power too
  for (const over of [{ awakened: { resonance: 'ember-choir', version: 1 } }, { masterwork: true }, { reforged: 2 }, { extraSockets: 1 }]) assert.equal(autoSalvageWhy(s, of('armor', 'worked', 20, over)), 'special');
  // a preset-held piece counts as worn (2027-01-01, build-presets.ts presetUpgradeFor): an upgrade for EITHER preset is kept
  s.presetGear[1].primary = of('primary', 'held', 70); assert.equal(autoSalvageWhy(s, of('primary', 'p65', 65, {}, OTHER)), 'upgrade', 'above the worn 50, though below preset 2\'s 70'); assert.equal(autoSalvageWhy(s, of('primary', 'p71', 71, {}, OTHER)), 'upgrade');
  s.presetGear[1].primary = of('primary', 'held', 30); assert.equal(autoSalvageWhy(s, of('primary', 'p40', 40, {}, OTHER)), 'upgrade', 'below the worn 50, above preset 2\'s 30'); assert.equal(autoSalvageWhy(s, of('primary', 'p25', 25, {}, OTHER)), null, 'below both');
  s.presetGear[1].primary = null;
  // Salvage now keeps them all
  const before = s.inventory.length, r = autoSalvageNow(s); assert.equal(r.count, 0); assert.equal(s.inventory.length, before);
});

test('worn-gear mode with a full pack: the new best is never salvaged; a lower duplicate makes room; awakened pieces stay', () => {
  for (const slot of SLOTS) {
    const s: any = wearing(wornOnly(bare()), 50);
    s.inventory = Array.from({ length: EQUIPMENT_CAPACITY }, (_, i) => of(SLOTS[i % 4], `u${i}`, 55 + (i % 3), { tier: 'epic' })); // upgrades, all kept by the rule
    s.inventory[SLOTS.indexOf(slot)] = of(slot, 'awake', 51, { awakened: { resonance: 'x', version: 1 } });
    const best: any = storeInventoryItem(s, of(slot, 'best', 58, { tier: 'common' }));
    assert.equal(best.stored, true, `${slot}: the strongest of its kind is kept`); assert.ok(s.inventory.some((q) => q.id === 'best'));
    assert.ok(best.salvaged && best.salvaged.slot === slot && best.salvaged.power < 58 && best.salvaged.id !== 'awake', `${slot}: a lower duplicate went, never the awakened piece`);
    const low: any = storeInventoryItem(s, of(slot, 'low', 52, { tier: 'common' }));
    assert.equal(low.stored, false, `${slot}: an upgrade below the kept copies is the lower duplicate and is salvaged`);
    assert.ok(s.inventory.some((q) => q.id === 'awake'), 'the awakened piece is never taken for room');
    assert.deepEqual(s.sling, []);
  }
});

test('a full pack never salvages the best piece of a kind, with auto-salvage on or off; lower duplicates go', () => {
  for (const on of [false, true]) {
    const s: any = bare(); if (on) setAutoSalvage(s, 'on', true), setAutoSalvage(s, 'armor', 'keep');
    s.keepDuplicateGear = true; // the full pack's own rule alone (spare gear is tests/spare-gear.test.ts)
    s.inventory = Array.from({ length: EQUIPMENT_CAPACITY }, (_, i) => of('armor', `m${i}`, 40, { tier: 'relic' }));
    const best: any = storeInventoryItem(s, of('armor', 'new-best', 41, { tier: 'common' }));
    assert.equal(best.stored, true, `a common with more power than every Kiln Mantle is kept (auto ${on})`); assert.equal(best.salvaged.id, 'm0', 'the oldest of the equal relics went');
    const dup: any = storeInventoryItem(s, of('armor', 'dup', 39, { tier: 'relic' }));
    assert.equal(dup.stored, false, 'a lower-power duplicate drop is salvaged');
    const again: any = storeInventoryItem(s, of('armor', 'newer-best', 45, { tier: 'rare' }));
    assert.equal(again.stored, true); assert.notEqual(again.salvaged.id, 'newer-best'); assert.ok(s.inventory.some((q) => q.id === 'new-best') || again.salvaged.id === 'new-best', 'the old best may go once a stronger copy came');
    assert.equal(s.inventory.length, EQUIPMENT_CAPACITY);
  }
  // the best is the strongest held: a pack piece weaker than the worn piece of its kind is a lower duplicate
  const t: any = bare(); t.equipment.armor = of('armor', 'worn', 90);
  t.inventory = [of('armor', 'a', 40), of('armor', 'b', 60), of('charm', 'c', 1)];
  assert.deepEqual([...packBestOfKind(t, 3, (i) => t.inventory[i])].sort(), [2], 'only the lone charm is a best piece; the worn 90 outdoes both mantles');
  t.equipment.armor = null; assert.deepEqual([...packBestOfKind(t, 3, (i) => t.inventory[i])].sort(), [1, 2]);
  assert.equal(packKind(of('secondary', 'n', 1, {}, OTHER)), packKind(piece('b', 'Blunderbuss', 'secondary', 'quick')), 'a Needle Caster and its Blunderbuss are one kind');
  assert.equal(packKind(moonbeamItem(t)), packKind({ ...moonbeamItem(t), name: 'Moonbeam' }), 'the Moon Phase under any name');
  // a pack full of older refined copies (refined before drops were recorded: treated as a smith's work) keeps its size: a stronger
  // drop is kept and the least-kept lower copy makes room, as the full pack's fallback always did
  const v: any = bare(); setAutoSalvage(v, 'on', true); setAutoSalvage(v, 'armor', 'keep');
  v.inventory = Array.from({ length: EQUIPMENT_CAPACITY }, (_, i) => of('armor', `r${i}`, 40 + (i % 5), { tier: 'relic', refined: true }));
  for (let n = 0; n < 40; n++) { const r: any = storeInventoryItem(v, of('armor', `d${n}`, 50 + n, { tier: 'relic' })); assert.equal(r.stored, true, 'each new best is kept'); assert.equal(r.over, undefined); }
  assert.equal(v.inventory.length, EQUIPMENT_CAPACITY, 'the pack never grows past its size');
  // every piece kept: the pack holds one more rather than salvage a best piece
  const u: any = bare(); u.inventory = SLOTS.flatMap((slot) => [of(slot, `${slot}-a`, 10, { keep: true })]);
  while (u.inventory.length < EQUIPMENT_CAPACITY) u.inventory.push(of('charm', `k${u.inventory.length}`, 5, { keep: true }));
  const over: any = storeInventoryItem(u, of('armor', 'stronger', 20, {}, OTHER)); assert.equal(over.over, true); assert.equal(u.inventory.length, EQUIPMENT_CAPACITY + 1);
});

test('a first-find unique is kept and marked new; the mark clears when seen or equipped; a later copy is no first find', () => {
  const s: any = wornOnly(wearing(bare(), 500)); assert.deepEqual(s.uniqueFinds, { v: UNIQUE_FINDS.version, found: [], fresh: [] }, 'a new journey has found nothing');
  const moon = moonbeamItem(s); assert.equal(uniqueIdOf(moon), 'moonbeam'); assert.equal(uniqueIdOf(of('armor', 'x', 1)), null, 'a rolled piece is no unique, whatever its tier');
  assert.equal(autoSalvageWhy(s, moon), null, 'worn-gear mode would salvage it: far below the worn power, relics not kept');
  const r: any = storeInventoryItem(s, moon); assert.equal(r.stored, true); assert.equal(r.first, true); assert.equal(keepMarked(moon), true, 'marked Keep');
  assert.deepEqual(s.uniqueFinds.found, ['moonbeam']); assert.deepEqual(noteUniqueFinds(s), [uniqueKey(moon)], 'shown new');
  assert.equal(autoSalvageNow(s).count, 0, 'Salvage now leaves it');
  const second: any = storeInventoryItem(s, { ...moonbeamItem(s), id: 'moonbeam-drop-2' }); assert.equal(second.first, undefined); assert.equal(second.stored, false, 'a second, weaker copy is judged as any drop');
  // seen: the Pack's Gear tab shows it once and clears it
  assert.equal(clearUniqueFresh(s, noteUniqueFinds(s)), true); assert.deepEqual(noteUniqueFinds(s), []); assert.equal(keepMarked(s.inventory.find((q) => isMoonbeam(q))), true, 'still kept after it is seen');
  // equipped: the mark clears too
  const t: any = bare(), bow = piece('greatbow', 'Greatbow', 'primary', 'heft', { tier: 'rare' });
  t.inventory = Array.from({ length: EQUIPMENT_CAPACITY }, (_, i) => of('primary', `p${i}`, 10)); // a full pack
  const fb: any = storeInventoryItem(t, bow); assert.equal(fb.first, true); assert.ok(t.inventory.includes(bow), 'a first find is kept in a full pack');
  assert.deepEqual(noteUniqueFinds(t), ['greatbow']); assert.equal(equipInventoryItem(t, t.inventory.indexOf(bow)), true); assert.deepEqual(t.uniqueFinds.fresh, [], 'equipped: no longer new');
  // a find put straight into the pack (a shrine's copy) is noted when the Pack opens; a drop of a relic found in the world is never the first
  const u: any = bare(); u.atlasStone = { unlocked: true }; const shrine = piece('atlas-stone', 'Atlas Stone', 'primary', 'atlas', { tier: 'rare' }); u.inventory.push(shrine);
  assert.deepEqual(noteUniqueFinds(u), ['atlas-stone']); assert.equal(keepMarked(shrine), true);
  u.greatbow = { unlocked: true }; assert.equal(isFirstFind(u, bow, true), false, 'the Greatbow was found at its shrine: a dropped copy is not the first');
  // the Pack draws an orange NEW beside the name
  const src = readFileSync(new URL('../src/menu-pack.ts', import.meta.url), 'utf8'), css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
  assert.match(src, /uniqueFresh\?\.has\(uniqueKey\(item\)\)\) newMark\(title, true, null, "unique-new"\)/); assert.match(src, /noteUniqueFinds\(save\)/);
  assert.match(css, /\.new-dot\.unique-new \{[^}]*background: #ff8a1f/); assert.match(css, /\.new-dot\.unique-new::after \{ content: "NEW"; \}/);
});

test('old saves do not light up: every unique held or found in the world is already found; the record is additive at schema 14', () => {
  const s: any = bare(); s.inventory = [piece('gb', 'Greatbow', 'primary', 'heft', { tier: 'relic' }), of('armor', 'a', 5)]; s.sling = [moonbeamItem(s)];
  s.zipcaster = { unlocked: true }; delete s.uniqueFinds;
  const m: any = migrateSave(clone(s)); assert.equal(m.version, 14);
  assert.deepEqual(new Set(m.uniqueFinds.found), new Set(['greatbow', 'moonbeam', 'zipcaster'])); assert.deepEqual(m.uniqueFinds.fresh, []);
  assert.deepEqual(noteUniqueFinds(m), [], 'nothing is new'); assert.equal(keepMarked(m.inventory[0]), false, 'and nothing is marked Keep');
  const zip: any = storeInventoryItem(m, piece('zip-drop-1', 'Zipcaster', 'secondary', 'rockets', { tier: 'relic' })); assert.equal(zip.first, undefined);
  const kept: any = { ...clone(m), uniqueFinds: { v: 1, found: ['greatbow', 7, 'greatbow'], fresh: ['x'], note: 'mine' } };
  assert.deepEqual(migrateSave(kept).uniqueFinds, { v: 1, found: ['greatbow'], fresh: ['x'], note: 'mine' }, 'normalised, unknown fields kept');
  const later: any = { ...clone(m), uniqueFinds: { v: 9, other: true } }; const l: any = migrateSave(later);
  assert.deepEqual(l.uniqueFinds, { v: 9, other: true }, 'a later version is kept'); assert.equal(isFirstFind(l, moonbeamItem(l)), false, 'and notes nothing');
  const round: any = migrateSave(clone(m)); assert.deepEqual(round.uniqueFinds, m.uniqueFinds, 'exact resume');
});

test('Moon Phase copies drop only once its shrine is found; then about one relic drop in pool-size is a Moon Phase, kept as an upgrade', () => {
  const kills = (s, n, cls = 'boss') => { const out = []; for (let i = 0; i < n; i++) { const d = rollRelicDrop(s, { cls, ring: 200, floor: 0, key: `moon-test:${i}` }, RELIC_DROP_MAKERS); if (d) out.push(d); } return out; };
  const gift: any = bare(); gift.level = 43; for (const f of ['greatbow', 'skyHammer', 'asceticHeaddress', 'sentinelRig', 'zipcaster', 'atlasStone', 'apothecaryCoat']) (gift[f] ||= {}).unlocked = true;
  gift.sling = [{ ...moonbeamItem(gift), id: 'moonbeam-gift', keep: true }]; // the gift: held, never found (its shrine not reached)
  assert.equal(relicDropPool(gift, RELIC_DROP_MAKERS).includes('moonbeam'), false, 'the gift is not a find: no Moon Phase in the pool');
  const none = kills(gift, 4000); assert.ok(none.length > 200); assert.equal(none.filter((d) => isMoonbeam(d.item)).length, 0, 'never a Moon Phase');
  const found: any = clone(gift); found.moonbeam = { ...found.moonbeam, unlocked: true };
  const pool = relicDropPool(found, RELIC_DROP_MAKERS); assert.ok(pool.includes('moonbeam'));
  const drops = kills(found, 8000), moons = drops.filter((d) => isMoonbeam(d.item));
  const perKill = moons.length / 8000, expect = RELIC_DROPS.chance.boss / pool.length;
  assert.ok(Math.abs(perKill - expect) < expect * .35, `about ${expect.toFixed(4)} a boss kill (${moons.length} in 8000)`);
  // a Moon Phase drop above the worn one is kept in worn-gear mode, never slung
  const s: any = wornOnly(bare()); s.level = 43; s.moonbeam = { ...s.moonbeam, unlocked: true }; s.uniqueFinds.found.push('moonbeam');
  s.equipment.primary = { ...moonbeamItem(s), id: 'moonbeam-gift', upgradeRank: 10, power: 30 };
  const up = moons.find((d) => d.item.power > 30) || moons[0]; assert.ok(up.item.power > 30, 'the copies come at her level’s power');
  const r: any = storeInventoryItem(s, clone(up.item)); assert.equal(r.stored, true); assert.deepEqual(s.sling, []);
});
