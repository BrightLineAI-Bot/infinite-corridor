// Auto-salvage (Tim, 2026-12-26: "an auto salvage thing that will just salvage all the gear, except the ones you quick-click...
// I just want better versions of [what I wear]... auto salvage everything that isn't a relic weapon... like a table"). Keep marks,
// the rules (game.ts autoSalvageWhy), the table (smithy.ts AUTO_SALVAGE), Salvage now, the pickup, the save record, exact resume.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, storeInventoryItem, salvageInventoryItems, salvageInventoryItem, packVictim, EQUIPMENT_CAPACITY, keepMarked, toggleKeepMark, autoSalvageOn, autoSalvageWhy, autoSalvageRow, autoSalvagePlan, autoSalvageNow, autoSalvageText, autoSalvageUpgrade, isRelicPiece, spareGearPlan } from '../src/game.ts';
import { AUTO_SALVAGE, AUTO_SALVAGE_ROWS, ensureAutoSalvage, setAutoSalvage, autoSalvageRowVerdict, SMITHY, setSalvageYield } from '../src/smithy.ts';
import { isValidItem, generateItem } from '../src/items.ts';
import { SLING } from '../src/sling.ts';

const clone = (o) => JSON.parse(JSON.stringify(o));
const piece = (id, name, slot, property, over: any = {}) => ({ id, name, slot, property, tier: 'common', power: 10, basePower: 10, upgradeRank: 0, affixes: [], ...over });
const blade = (id, over = {}) => piece(id, 'Salvage Blade', 'primary', 'steady', over);
const pike = (id, over = {}) => piece(id, 'Cinder Pike', 'primary', 'reach', over);
const spindle = (id, over = {}) => piece(id, 'Lumen Spindle', 'secondary', 'focus', over);
const mantle = (id, over = {}) => piece(id, 'Kiln Mantle', 'armor', 'guard', over);
const compass = (id, over = {}) => piece(id, 'Quiet Compass', 'charm', 'discovery', over);
const headdress = (id, rank, over = {}) => piece(id, "Ascetic's Headdress", 'primary', 'ascetic', { tier: 'relic', basePower: 40, upgradeRank: rank, power: 40 + rank, ...over });
const greatbow = (id, over = {}) => piece(id, 'Greatbow', 'primary', 'greatbow', { tier: 'rare', ...over });
const ids = (s) => s.inventory.map((q) => q.id);
// 2027-01-01 (build-presets.ts presetUpgradeFor): a slot with nothing worn takes any drop as an upgrade, so every slot wears a strong
// piece of its own kind (no rule here is about it); a test that means a slot's wear sets it.
const worn = () => Object.fromEntries(['primary', 'secondary', 'armor', 'charm'].map((k) => [k, piece(`worn-${k}`, `Worn ${k}`, k, `worn-${k}`, { power: 1e6, basePower: 1e6 })]));
const bare = () => { const s: any = freshSave(); s.seed = 'AUTO'; s.inventory = []; s.equipment = worn(); s.sling = []; s.presetGear = [{ primary: null, secondary: null }, { primary: null, secondary: null }]; s.materials.cinderIron = 0; s.materials.lumenDust = 0; s.glyphDust = 0; return s; };
const on = (s, over: any = {}) => { setAutoSalvage(s, 'on', true); for (const [k, v] of Object.entries(over)) setAutoSalvage(s, k, v); return s; };

test('the save record: off by default, relics and upgrades on, additive at schema 14, normalised, unknown fields kept', () => {
  const s: any = freshSave();
  assert.deepEqual(s.autoSalvage, { v: 1, on: false, relics: true, upgrades: true, rows: {} });
  assert.equal(autoSalvageOn(s), false); assert.equal(s.version, 14);
  const old: any = clone(s); delete old.autoSalvage; assert.deepEqual(migrateSave(old).autoSalvage, { v: 1, on: false, relics: true, upgrades: true, rows: {} }, 'a journey from before gets the default');
  const odd: any = { ...clone(s), autoSalvage: { v: 'x', on: 'yes', relics: 0, upgrades: false, rows: { armor: 'keep', charm: 'burn', 'future-row': 'later' }, note: 7 } };
  assert.deepEqual(migrateSave(odd).autoSalvage, { v: 1, on: false, relics: true, upgrades: false, rows: { armor: 'keep', 'future-row': 'later' }, note: 7 }, 'only true turns it on; only false turns a keep rule off; a bad row value goes, an unknown row stays');
  const later: any = { ...clone(s), autoSalvage: { v: 9, on: true, something: 1 } };
  const m: any = migrateSave(later); assert.deepEqual(m.autoSalvage, { v: 9, on: true, something: 1 }, 'a later version is kept as it is'); assert.equal(autoSalvageOn(m), false, 'and is not run here');
  assert.equal(setAutoSalvage(m, 'on', false), false, 'nor written');
  const sound = s.autoSalvage; assert.equal(ensureAutoSalvage(s), sound, 'a sound record is not replaced');
  assert.equal(setAutoSalvage(s, 'armor', 'maybe'), false); assert.equal(setAutoSalvage(s, 'nope', 'keep'), false);
});

test('the table: weapons and tools by kind, armour and charms one row each; every named kind is real gear', () => {
  assert.deepEqual(AUTO_SALVAGE.groups.map((g) => g.slot), ['primary', 'secondary', 'armor', 'charm']);
  for (const g of AUTO_SALVAGE.groups) assert.equal(g.rows.filter((r) => r.other).length, 1, `${g.label} has one row for everything else`);
  for (const r of AUTO_SALVAGE_ROWS) for (const name of r.names) {
    const props = { 'Salvage Blade': 'steady', 'Cinder Pike': 'reach', 'Verge Cleaver': 'impact', 'Iron Fists': 'brawler', 'Fourfold Daggers': 'paired', 'Quandrix Staff': 'arcane', 'Lumen Spindle': 'focus', 'Needle Caster': 'quick', Blunderbuss: 'quick', 'Rift Bombard': 'blast', 'Spark Coil': 'focus', Carbine: 'focus', Hammerfall: 'brawler', 'Great Sweep': 'brawler' };
    if (name === 'Blunderbuss') continue; // a Needle Caster renamed at its rank, never rolled under this name
    assert.ok(isValidItem({ name, property: props[name], slot: r.slot, power: 5, tier: 'common' }), `${name} is a real ${r.slot}`);
  }
  assert.equal(autoSalvageRow(blade('a')).id, 'salvage-blade');
  assert.equal(autoSalvageRow(piece('b', 'Blunderbuss', 'secondary', 'quick')).id, 'needle-caster');
  assert.equal(autoSalvageRow(piece('c', 'Something New', 'primary', 'new')).id, 'weapon-other');
  assert.equal(autoSalvageRow(mantle('d')).id, 'armor'); assert.equal(autoSalvageRow(compass('e')).id, 'charm');
  assert.equal(autoSalvageRowVerdict(freshSave(), 'armor'), 'salvage', 'rows salvage by default (the master switch is off)');
});

test('off by default: pickups into an open and a full pack are exactly those of a save without the record', () => {
  const build = (keepField) => { const s: any = bare(); if (!keepField) delete s.autoSalvage; for (let i = 0; i < EQUIPMENT_CAPACITY; i++) s.inventory.push(generateItem(`AUTO:fill:${i}`, 20 + (i % 7))); return s; };
  const a: any = build(true), b: any = build(false), out = [[], []];
  for (let n = 0; n < 40; n++) { const q = generateItem(`AUTO:drop:${n}`, 18 + (n % 9)); out[0].push(storeInventoryItem(a, clone(q))); out[1].push(storeInventoryItem(b, clone(q))); }
  assert.deepEqual(clone(out[0]), clone(out[1])); assert.deepEqual(a.inventory, b.inventory); assert.deepEqual(a.materials, b.materials); assert.equal(a.glyphDust, b.glyphDust);
  assert.ok(out[0].every((r: any) => !r.auto && !r.slung && !r.over), 'no auto-salvage, no sling, no overflow');
  assert.equal(a.inventory.length, EQUIPMENT_CAPACITY);
});

test('keep marks: one toggle; never salvaged automatically, in bulk or by the full pack; a spare copy marked is kept too', () => {
  const s: any = bare(); s.inventory = [blade('a'), blade('b'), pike('c')];
  const r = toggleKeepMark(s, 0); assert.equal(r.ok, true); assert.equal(r.kept, true); assert.equal(keepMarked(s.inventory[0]), true); assert.equal(s.inventory[0].keep, true);
  assert.equal(toggleKeepMark(s, 1).kept, true); assert.equal(toggleKeepMark(s, 1).kept, false, 'a second tap unmarks'); assert.equal('keep' in s.inventory[1], false);
  assert.equal(toggleKeepMark(s, 9).ok, false);
  on(s); assert.deepEqual(autoSalvagePlan(s), [1, 2], 'every rule says salvage but the mark');
  const bulk = salvageInventoryItems(s, [...s.inventory]); assert.equal(bulk.count, 2); assert.deepEqual(ids(s), ['a'], 'Select all and salvage passes the marked piece');
  const f: any = bare(); f.inventory = Array.from({ length: EQUIPMENT_CAPACITY }, (_, i) => blade(`k${i}`, { keep: true, power: 30 }));
  f.inventory[7] = blade('plain', { power: 50 });
  assert.equal(packVictim(f), 7, 'the full pack takes the one unmarked piece, however strong');
  const strong: any = storeInventoryItem(f, blade('drop', { power: 60 })); assert.equal(strong.salvaged.id, 'plain', 'a stronger drop takes its place');
  f.inventory = Array.from({ length: EQUIPMENT_CAPACITY }, (_, i) => blade(`k${i}`, { keep: true, power: 30 }));
  const low: any = storeInventoryItem(f, blade('low', { power: 1 })); assert.equal(low.stored, false, 'a drop below a marked pack is salvaged itself'); assert.equal(f.inventory.length, EQUIPMENT_CAPACITY);
  const bought: any = storeInventoryItem(f, blade('bought', { power: 1 }), true); assert.equal(bought.over, true, 'a purchase into an all-marked pack: nothing marked is salvaged'); assert.equal(f.inventory.length, EQUIPMENT_CAPACITY + 1);
  assert.ok(f.inventory.slice(0, EQUIPMENT_CAPACITY).every(keepMarked));
  const d: any = bare(); d.equipment.primary = blade('worn', { power: 50 }); d.inventory = [blade('dup', { keep: true }), blade('dup2')];
  assert.deepEqual(spareGearPlan(d).map((i) => d.inventory[i].id), ['dup2'], 'the spare rule never salvages a marked copy');
});

test('equipped, preset and sling gear: never in reach; a preset-tagged pack piece is kept', () => {
  const s: any = on(bare()); s.equipment.primary = blade('worn', { power: 5 }); s.presetGear[1].primary = pike('held', { power: 5 }); s.sling = [blade('slung', { power: 1 })];
  s.magicSkills.presets[0].build = { glyphs: {}, alt: {}, lattice: { passives: [], echoes: [] }, gear: { primary: 'tag-7' } };
  s.inventory = [blade('tagged', { tag: 'tag-7', power: 1 }), blade('loose', { power: 1 })];
  assert.equal(autoSalvageWhy(s, s.inventory[0]), 'preset'); assert.equal(autoSalvageWhy(s, s.inventory[1]), null);
  const before = clone({ e: s.equipment, p: s.presetGear, sl: s.sling }), r = autoSalvageNow(s);
  assert.equal(r.count, 1); assert.deepEqual(ids(s), ['tagged']); assert.deepEqual(clone({ e: s.equipment, p: s.presetGear, sl: s.sling }), before, 'worn, held and slung gear untouched');
});

test('relic protection: relic weapons, tools and armour kept while the toggle is on, judged by the table when off', () => {
  const s: any = on(bare());
  const moon = piece('m', 'Moon Phase', 'primary', 'moonbeam', { tier: 'relic' }), bow = greatbow('g'), plate = piece('p', 'Adamant Plate', 'armor', 'adamant', { relicArmor: 'adamantPlate' }), hd = headdress('h', 0);
  for (const q of [moon, bow, plate, hd]) { assert.equal(isRelicPiece(q), true, q.name); assert.equal(autoSalvageWhy(s, q), 'relic', q.name); }
  assert.equal(isRelicPiece(blade('b', { tier: 'relic' })), false, 'a relic-tier Salvage Blade is ordinary loot, not a relic weapon');
  const stored: any = storeInventoryItem(s, clone(bow)); assert.equal(stored.stored, true); assert.deepEqual(ids(s), ['g']);
  setAutoSalvage(s, 'relics', false); assert.equal(autoSalvageWhy(s, bow), null, 'relics off: the Greatbow is an Other weapon, salvaged');
  setAutoSalvage(s, 'weapon-other', 'keep'); assert.equal(autoSalvageWhy(s, bow), 'row');
});

test('upgrades of what you wear: by power alone, against the same name or kind, or above everything worn in the slot', () => {
  const s: any = on(bare(), { relics: false });
  s.equipment.primary = headdress('worn', 168);
  assert.equal(autoSalvageWhy(s, headdress('h150', 150)), null, 'a +150 Headdress against a worn +168 is salvaged');
  assert.equal(autoSalvageWhy(s, headdress('h168', 168)), null, 'an equal one is no upgrade');
  assert.equal(autoSalvageWhy(s, headdress('h170', 170)), 'upgrade');
  s.equipment.primary = headdress('worn', 150);
  const r: any = storeInventoryItem(s, headdress('h168', 168)); assert.equal(r.stored, true, 'a +168 Headdress over a worn +150 is kept'); assert.deepEqual(ids(s), ['h168']);
  const low: any = storeInventoryItem(s, headdress('h140', 140)); assert.equal(low.stored, false); assert.equal(low.auto.length, 1, 'a lower rank is auto-salvaged');
  // 2026-12-29 (Tim: "power is the only thing that matters"): at equal power a higher +rank or tier is no upgrade
  s.equipment.primary = blade('wb', { power: 30, upgradeRank: 2, tier: 'rare' });
  assert.equal(autoSalvageWhy(s, blade('r3', { power: 30, upgradeRank: 3, tier: 'common' })), null, 'equal power, higher rank: no upgrade');
  assert.equal(autoSalvageWhy(s, blade('ep', { power: 30, upgradeRank: 2, tier: 'epic' })), null, 'equal power, higher tier: no upgrade');
  assert.equal(autoSalvageWhy(s, blade('up', { power: 31, tier: 'common' })), 'upgrade', 'more power is an upgrade, whatever its tier');
  assert.equal(autoSalvageWhy(s, blade('lo', { power: 29, upgradeRank: 9, tier: 'relic' })), null, 'power comes first');
  assert.equal(autoSalvageWhy(s, pike('pk', { power: 29 })), null, 'another weapon kind below the worn power is no upgrade');
  assert.equal(autoSalvageWhy(s, pike('pk', { power: 99 })), 'upgrade', 'another weapon kind above everything worn in the slot is an upgrade of the slot');
  s.presetGear[1].primary = pike('held', { power: 40 });
  assert.equal(autoSalvageWhy(s, pike('pk', { power: 41 })), 'upgrade', 'a preset-held piece counts as worn');
  assert.equal(autoSalvageUpgrade(mantle('m', { power: 99 }), [mantle('x', { property: 'stamina', name: 'Glassweave Coat' })]), false);
  setAutoSalvage(s, 'upgrades', false); assert.equal(autoSalvageWhy(s, pike('pk', { power: 41 })), null, 'the toggle off: no upgrade is kept');
});

test('the table: "salvage every weapon that isn’t a relic", and a row set to Keep', () => {
  const s: any = on(bare(), { upgrades: false, armor: 'keep' });
  const drops = [blade('b'), pike('p'), greatbow('g'), spindle('s'), mantle('m'), compass('c')];
  for (const q of drops) storeInventoryItem(s, clone(q));
  assert.deepEqual(ids(s), ['g', 'm'], 'the relic weapon and the armour (its row: Keep) stay; the rest are salvaged on pickup');
  setAutoSalvage(s, 'salvage-blade', 'keep'); storeInventoryItem(s, blade('b2')); storeInventoryItem(s, pike('p2'));
  assert.deepEqual(ids(s), ['g', 'm', 'b2'], 'Salvage Blades kept, Cinder Pikes salvaged');
});

test('Salvage now: the plan, the yield and one line', () => {
  const s: any = on(bare(), { upgrades: false }); s.equipment.secondary = spindle('worn');
  s.inventory = [blade('b', { tier: 'epic' }), greatbow('g'), mantle('m', { tier: 'rare', keep: true }), compass('c', { tier: 'relic' }), pike('p')];
  assert.deepEqual(autoSalvagePlan(s), [0, 3, 4]);
  const want = SMITHY.salvage.iron.epic + SMITHY.salvage.iron.relic + SMITHY.salvage.iron.common, r = autoSalvageNow(s);
  assert.equal(r.count, 3); assert.equal(r.iron, want); assert.equal(s.materials.cinderIron, want); assert.deepEqual(ids(s), ['g', 'm']);
  assert.equal(autoSalvageText(s, r), `Auto-salvaged 3 items: +${want} cinder iron`);
  assert.equal(autoSalvageText(s, { count: 1, iron: 2, lumenDust: 0 }), 'Auto-salvaged 1 item: +2 cinder iron');
  assert.equal(autoSalvageNow(s).count, 0, 'nothing left to take');
  const off: any = bare(); off.inventory = [blade('x')]; assert.equal(autoSalvagePlan(off).length, 1, 'Salvage now reads the rules whether or not pickups are auto-salvaged');
});

test('never salvaged: smith’s work, one-offs, the Orrery, brawler gear held nowhere else, non-gear entries, purchases', () => {
  const s: any = on(bare(), { upgrades: false });
  const special = [blade('r', { refined: true }), blade('a', { awakened: { resonance: 'x', version: 1 } }), blade('w', { masterwork: true }), blade('x', { extraSockets: 1 }), blade('f', { reforged: 2 }),
    piece('o', 'Aether Orrery', 'secondary', 'orrery'), piece('i', 'Iron Fists', 'primary', 'brawler')];
  for (const q of special) assert.equal(autoSalvageWhy(s, q), 'special', q.id);
  assert.equal(autoSalvageWhy(s, blade('z', { extraSockets: 0, masterwork: false })), null, 'a zero or false field is no work');
  assert.equal(autoSalvageWhy(s, { id: 'q', name: 'Quest Token', slot: 'quest' }), 'gear'); assert.equal(autoSalvageWhy(s, null), 'gear');
  const fist: any = storeInventoryItem(s, piece('i1', 'Iron Fists', 'primary', 'brawler')); assert.equal(fist.stored, true, 'the first Iron Fists is kept');
  s.inventory.push(piece('i2', 'Iron Fists', 'primary', 'brawler', { power: 5 }));
  assert.deepEqual(autoSalvagePlan(s).map((i) => s.inventory[i].id), ['i2'], 'Salvage now keeps the best copy of a brawler kind held nowhere else');
  const again: any = storeInventoryItem(s, piece('i3', 'Iron Fists', 'primary', 'brawler')); assert.equal(again.stored, false, 'a further copy is ordinary loot');
  const bought: any = storeInventoryItem(s, blade('shop'), true); assert.equal(bought.stored, true, 'a purchase is never auto-salvaged');
  s.inventory.push({ id: 'odd', name: 'Quest Token', slot: 'quest' }); assert.ok(!autoSalvagePlan(s).some((i) => s.inventory[i].id === 'odd'));
});

test('yields: the hand’s salvage, glyphs back, glyph dust, the rank-and-file share, lumen dust', () => {
  const s: any = on(bare(), { upgrades: false }); s.glyphs ||= {}; const before = s.glyphs.ember || 0;
  const q = blade('g', { tier: 'relic', glyphs: ['ember', null] }), r: any = storeInventoryItem(s, q);
  assert.equal(r.iron, SMITHY.salvage.iron.relic, 'a relic-tier piece pays its tier’s salvage in full'); assert.equal(s.glyphs.ember, before + 1); assert.ok(s.glyphDust > 0);
  const share: any = storeInventoryItem(s, blade('h', { tier: 'relic' }), false, .5); assert.equal(share.iron, Math.max(1, Math.floor(SMITHY.salvage.iron.relic * .5)), 'a rank-and-file drop pays its share, as the spare rule pays');
  const l: any = on(bare(), { upgrades: false }); setSalvageYield(l, 'lumenDust'); l.salvageYield.carry = .9;
  const lr: any = storeInventoryItem(l, blade('l', { tier: 'common' })); assert.equal(lr.iron, 0); assert.equal(lr.lumenDust, 1); assert.equal(l.materials.lumenDust, 1);
});

test('a full pack: a piece the rules no longer keep makes room first; a kept drop takes a lower duplicate’s place; the sling is never filled', () => {
  const s: any = on(bare()); s.inventory = Array.from({ length: EQUIPMENT_CAPACITY }, (_, i) => blade(`k${i}`, { keep: true, power: 50, tier: 'epic' }));
  s.inventory[11] = mantle('loose', { power: 90, tier: 'relic' });
  const r: any = storeInventoryItem(s, greatbow('g')); assert.equal(r.salvaged.id, 'loose', 'the unkept piece goes, not the relic'); assert.equal(r.auto.length, 1); assert.equal(ids(s).at(-1), 'g');
  // 2026-12-29 (Tim: "my sling shouldn't fill up with pieces of gear unless I put them in there"): the sling is never filled.
  const t: any = on(bare()); t.inventory = Array.from({ length: EQUIPMENT_CAPACITY }, (_, i) => blade(`e${i}`, { power: 50, tier: 'epic', glyphs: [] }));
  setAutoSalvage(t, 'salvage-blade', 'keep'); setAutoSalvage(t, 'cinder-pike', 'keep');
  const best: any = storeInventoryItem(t, pike('pk', { tier: 'common', power: 1 })); assert.equal(best.stored, true, 'the only Cinder Pike is the best of its kind: kept'); assert.equal(best.salvaged.id, 'e0', 'a lower duplicate blade makes room'); assert.equal(best.slung, undefined);
  const dup: any = storeInventoryItem(t, pike('pk2', { tier: 'common', power: 0 })); assert.equal(dup.stored, false, 'a weaker second pike, the least kept, is salvaged'); assert.equal(t.inventory.length, EQUIPMENT_CAPACITY);
  assert.deepEqual(t.sling, [], 'the sling holds only what she puts there'); assert.ok(SLING.size > 0);
});

test('pickups through the game: one coalesced line, no per-item spam', () => {
  const s: any = bare(); s.equipment = freshSave().equipment; on(s, { upgrades: false, relics: false }); s.level = 12;
  const g: any = new Game(s, 0); g.glyphNotice = null; g.message = ''; const n0 = g.save.inventory.length, iron0 = g.save.materials.cinderIron;
  for (let i = 0; i < 4; i++) g.obtainDrop(`auto-test:${i}`);
  const gone = 4 - (g.save.inventory.length - n0); assert.ok(gone >= 3, 'the drops are salvaged (a first brawler piece would be kept)');
  assert.equal(g.glyphNotice, `Auto-salvaged ${gone} items: +${g.save.materials.cinderIron - iron0 - 4 /* DROP_IRON with each drop */} cinder iron`, 'one line for all of them');
});

test('exact resume: settings and marks survive a snapshot and reload, and the next drop is judged the same', () => {
  const s: any = on(bare(), { upgrades: false, 'cinder-pike': 'keep' }); s.equipment = freshSave().equipment; s.inventory = [blade('a', { keep: true }), pike('p')];
  const g: any = new Game(migrateSave(clone(s)), 0) /* a journey as loaded */, live = clone(g.save), snap = clone(g.exportSnapshot(1000)), back: any = migrateSave(clone(snap));
  assert.deepEqual(back.autoSalvage, snap.autoSalvage); assert.equal(back.inventory[0].keep, true); assert.deepEqual(back.inventory.map((q) => q.keep === true), [true, false]);
  const r: any = new Game(back, 1000), y = clone(r.save);
  assert.deepEqual(y.autoSalvage, live.autoSalvage); assert.deepEqual(y.inventory, live.inventory);
  const drops = [generateItem('AUTO:resume', 14), pike('p2'), blade('b2')];
  for (const drop of drops) assert.deepEqual(clone(storeInventoryItem(live, clone(drop))), clone(storeInventoryItem(y, clone(drop))));
  assert.deepEqual(live.inventory, y.inventory); assert.deepEqual(live.materials, y.materials);
});

test('the Pack: a keep toggle on each card, the settings panel with its table and Salvage now, touch-sized', () => {
  const src = readFileSync(new URL('../src/menu-pack.ts', import.meta.url), 'utf8'), css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
  assert.match(src, /toggleKeepMark\(save, i\)/); assert.match(src, /k \? "★" : "☆"/); assert.match(src, /badge\.textContent = "★ Kept"/); assert.match(src, /aria-pressed/);
  assert.match(src, /autoSalvagePanel\(save,/); assert.match(src, /Salvage now \(/); assert.match(src, /Tap again to salvage/, 'a second tap confirms'); assert.match(src, /salvageBtn\.disabled = k;/);
  assert.match(src, /filter\(\(q\) => q && !keepMarked\(q\)\)/, 'Select all skips kept pieces');
  for (const sel of ['.inventory-card > button.keep-mark', '.auto-salvage > summary', '.auto-salvage-row > button', '.auto-salvage-now']) assert.match(css, new RegExp(`${sel.replace(/[.*+?^${}()|[\]\\>]/g, '\\$&')}[^}]*min-height: 44px`), sel);
});

test('the town smith refuses a kept piece too', async () => {
  const { salvageItem } = await import('../src/smithy.ts');
  const s: any = bare(); s.farArray = { ...(s.farArray || {}), listeners: 3 }; s.inventory = [blade('k', { keep: true }), blade('p')];
  const r: any = salvageItem(s, 0); assert.equal(r.ok, false); assert.match(r.message, /marked Keep/); assert.equal(s.inventory.length, 2);
  assert.equal(salvageItem(s, 1).ok, true); assert.deepEqual(ids(s), ['k']);
});
