// Auto-salvage follow-up (Tim, 2026-12-27: "keep gear that I'm wearing... it should salvage everything, but keep upgraded
// versions of [my armour, my charm, my weapon and my tool]... for relics, if I get relic armour or something, it can salvage it,
// but it should let me know when I get it"). Relic drops that arrive refined are judged as any drop (smithy.ts
// AUTO_SALVAGE.dropRank), a relic auto-salvaged on arrival gets its own banner saying whether it can be forged
// (AUTO_SALVAGE.relicNotice), and drops never open a forge recipe (only a world find does). All from fresh saves.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game, storeInventoryItem, autoSalvageWhy, autoSalvageUpgrade, autoRelicNotice, autoRelicTail, autoRelicQuiet, noteDropRank, refinedAtDrop, isRelicPiece } from '../src/game.ts';
import { AUTO_SALVAGE, setAutoSalvage } from '../src/smithy.ts';
import { RELIC_TRADE } from '../src/relic-trade.ts';
import { RELIC_ARMOR_IDS } from '../src/relic-armor.ts';
import { relicArmorItem } from '../src/relic-armor-find.ts';
import { RELIC_DROPS, RELIC_DROP_FIELDS, relicDropDetail } from '../src/relic-drops.ts';
import { RELIC_DROP_MAKERS, relicDropOnKill } from '../src/relic-drops-run.ts';
import { FOUND_LOOT } from '../src/items.ts';
import { moonbeamRecipeOpen } from '../src/moonbeam-find.ts';
import { greatbowRecipeOpen } from '../src/greatbow-find.ts';
import { whipRecipeOpen } from '../src/drivers-whip.ts';
import { minesRecipeOpen } from '../src/plague-mines.ts';
import { nunchakuRecipeOpen } from '../src/tool-nunchaku.ts';
import { gourdRecipeOpen } from '../src/benders-gourd.ts';
import { compassRecipeOpen } from '../src/architects-compass-find.ts';
import { bladeRecipeOpen } from '../src/trephining-blade-find.ts';
import { injectorRecipeOpen } from '../src/injector-find.ts';
import { rampartRecipeOpen } from '../src/rampart-staff-find.ts';
import { clampRecipeOpen } from '../src/skull-clamp-find.ts';

const piece = (id, name, slot, property, over: any = {}) => ({ id, name, slot, property, tier: 'common', power: 10, basePower: 10, upgradeRank: 0, affixes: [], ...over });
const headdress = (id, rank, over: any = {}) => piece(id, "Ascetic's Headdress", 'primary', 'ascetic', { tier: 'relic', basePower: 40, upgradeRank: rank, power: 40 + rank, ...over });
const skyCrash = (id, rank, over: any = {}) => piece(id, 'Sky Crash', 'primary', 'star', { tier: 'epic', basePower: 45, upgradeRank: rank, power: 45 + rank, ...over });
const bare = () => { const s: any = freshSave(); s.seed = 'AUTO-RELIC'; s.inventory = []; s.equipment = { primary: null, secondary: null, armor: null, charm: null }; s.sling = []; s.presetGear = [{ primary: null, secondary: null }, { primary: null, secondary: null }]; s.materials.cinderIron = 0; s.materials.lumenDust = 0; s.glyphDust = 0; return s; };
// Tim's own settings shape (not his save): on, relics off, upgrades on, armour salvaged, other tools kept.
const timLike = (s) => { for (const [k, v] of Object.entries({ on: true, relics: false, upgrades: true, armor: 'salvage', 'tool-other': 'keep' })) setAutoSalvage(s, k, v); return s; };

test('a relic drop that arrived refined is judged as any drop; one raised by hand since, or from before, stays kept', () => {
  const s: any = timLike(bare()); s.equipment.primary = headdress('worn', 20); // 2026-12-29: worn above the drop's power (a stronger primary is an upgrade of the slot)
  const drop = noteDropRank(skyCrash('sc', 14, { refined: true }));
  assert.equal(drop[AUTO_SALVAGE.dropRank], 14, 'the rank it arrived at is recorded');
  assert.equal(refinedAtDrop(drop), true);
  assert.equal(autoSalvageWhy(s, drop), null, 'a refined Sky Crash drop that is no upgrade of the worn Headdress is salvaged');
  (s.skyHammer ||= {}).unlocked = true; // 2026-12-29: a relic drops only once found, so this copy is not a first find (smithy.ts UNIQUE_FINDS)
  const r: any = storeInventoryItem(s, drop); assert.equal(r.stored, false); assert.equal(r.auto.length, 1);
  assert.equal(autoSalvageWhy(s, { ...drop, upgradeRank: 15, power: 60 }), 'special', 'raised past its drop rank by hand: Divine Viscera in it, kept');
  assert.equal(autoSalvageWhy(s, skyCrash('old', 14, { refined: true })), 'special', 'a refined piece with no drop record (from before) stays kept');
  assert.equal(autoSalvageWhy(s, noteDropRank(headdress('up', 22, { refined: true }))), 'upgrade', 'a refined Headdress drop above the worn one is an upgrade');
  assert.equal(autoSalvageWhy(s, noteDropRank(headdress('lo', 12, { refined: true }))), null, 'and a lower one goes');
  const plain = noteDropRank(skyCrash('p', 4)); assert.equal(plain[AUTO_SALVAGE.dropRank], undefined, 'only a refined drop is marked');
  const again = noteDropRank({ ...drop, upgradeRank: 15 }); assert.equal(again[AUTO_SALVAGE.dropRank], 14, 'an existing record is never moved');
});

test('Tim-shaped settings: everything not worn-upgrade is salvaged, except the Other tools row he set to Keep', () => {
  const s: any = timLike(bare());
  s.equipment.primary = headdress('w1', 16); s.equipment.secondary = piece('w2', 'Aether Orrery', 'secondary', 'orrery', { tier: 'relic', power: 43 });
  s.equipment.armor = piece('w3', 'Glassweave Coat', 'armor', 'stamina', { tier: 'relic', power: 54 }); s.equipment.charm = piece('w4', 'Quiet Compass', 'charm', 'discovery', { tier: 'relic', power: 53 });
  assert.equal(autoSalvageWhy(s, piece('a', 'Kiln Mantle', 'armor', 'guard', { power: 50 })), null, 'a weaker armour of another kind is not a version of the worn coat');
  assert.equal(autoSalvageWhy(s, piece('a2', 'Kiln Mantle', 'armor', 'guard', { power: 90 })), 'upgrade', '2026-12-29 (power alone): an armour above the worn coat’s power is an upgrade of the slot');
  assert.equal(autoSalvageWhy(s, piece('b', 'Glassweave Coat', 'armor', 'stamina', { power: 60 })), 'upgrade', 'a stronger Glassweave Coat is kept');
  assert.equal(autoSalvageWhy(s, piece('c', 'Quiet Compass', 'charm', 'discovery', { power: 60 })), 'upgrade', 'a stronger Quiet Compass is kept');
  assert.equal(autoSalvageWhy(s, piece('d', 'Quiet Compass', 'charm', 'discovery', { power: 50 })), null, 'a weaker one goes');
  assert.equal(autoSalvageWhy(s, piece('e', 'Lumen Spindle', 'secondary', 'focus', { power: 10 })), null, 'a listed tool row at Salvage goes');
  assert.equal(autoSalvageWhy(s, piece('f', 'Zipcaster', 'secondary', 'rockets', { tier: 'relic', power: 41 })), 'row', 'a tool no row names falls in Other tools, which he set to Keep');
  assert.equal(autoSalvageWhy(s, relicArmorItem(s, RELIC_ARMOR_IDS[0])), null, 'relic armour goes with relics off');
  assert.equal(autoSalvageUpgrade(piece('g', 'Kiln Mantle', 'armor', 'guard', { power: 90 }), [s.equipment.armor]), false);
});

test('the relic banner: says it was salvaged and whether its forge recipe is open', () => {
  const s: any = bare(); const N = AUTO_SALVAGE.relicNotice;
  for (const id of N.forge) assert.ok(RELIC_TRADE.relics.some((r) => r.id === id), `${id} is a relic`);
  const opens = { moonbeam: moonbeamRecipeOpen, greatbow: greatbowRecipeOpen, driversWhip: whipRecipeOpen, plagueMines: minesRecipeOpen, nunchaku: nunchakuRecipeOpen, bendersGourd: gourdRecipeOpen, architectsCompass: compassRecipeOpen, trephiningBlade: bladeRecipeOpen, injector: injectorRecipeOpen, rampartStaff: rampartRecipeOpen, skullClamp: clampRecipeOpen };
  assert.deepEqual([...N.forge].sort(), Object.keys(opens).sort(), 'the forge list is exactly the relics with a forge recipe');
  for (const id of N.forge) { const r = RELIC_TRADE.relics.find((x) => x.id === id); const t: any = bare(); assert.equal(opens[id](t), false); (t[r.field] ||= {})[r.flag] = true; assert.equal(opens[id](t), true, `${id}: its recipe opens with the find's own flag`); }
  const bow = piece('gb', 'Greatbow', 'primary', 'heft', { tier: 'relic', upgradeRank: 12 });
  assert.equal(autoRelicTail(s, bow), N.shut);
  (s.greatbow ||= {}).unlocked = true;
  assert.deepEqual(autoRelicNotice(s, bow), { title: 'RELIC SALVAGED', detail: 'Greatbow +12 · relic · auto-salvaged · its forge recipe is open: forge a new one at the Forge', kind: 'discovery relic' });
  assert.equal(autoRelicNotice(s, skyCrash('sc', 9)).detail, `Sky Crash +9 · epic · ${N.none}`, 'a relic with no forge recipe says how to keep the next one');
  assert.match(N.none, /Keep relic weapons and relic armour/, 'naming the toggle as the Pack shows it');
  assert.equal(autoRelicTail(s, relicArmorItem(s, RELIC_ARMOR_IDS[0])), N.none, 'relic armour has no forge recipe');
  s.moonbeam = { ...(s.moonbeam || {}), unlocked: true };
  assert.equal(autoRelicTail(s, piece('mp', 'Moon Phase', 'primary', 'lunar')), N.open);
  assert.equal(autoRelicNotice(s, piece('x', 'Salvage Blade', 'primary', 'steady')), null, 'not a relic: no banner');
  assert.equal(relicDropDetail(bow, false), 'Greatbow +12 · relic · a spare: salvaged', 'the spare wording is unchanged');
});

test('a relic drop from a kill: kept says "in your Pack"; auto-salvaged says so on the quiet line, with no banner (RELIC_NOTICE)', () => {
  const run = (relics) => {
    const s: any = bare(); s.level = 30; for (const f of RELIC_DROP_FIELDS) (s[f] ||= {}).unlocked = true;
    setAutoSalvage(s, 'on', true); setAutoSalvage(s, 'relics', relics); setAutoSalvage(s, 'upgrades', false);
    const g: any = new Game(s, 0); g.questNotices = []; g.glyphNotice = null; let hit = null; // the journey's own first lines cleared
    for (const slot of ['primary', 'secondary', 'armor', 'charm']) s.equipment[slot] = piece(`weak-${slot}`, `Weak ${slot}`, slot, 'steady', { power: 0, basePower: 0 }); // 2027-01-01: an empty slot is no upgrade; every drop beats these
    for (let i = 0; i < 600 && !hit; i++) { const e: any = { id: `auto-relic-boss-${i}`, kind: 'rootBrute', boss: true, threatRing: 150, hp: 0, maxHp: 1, dead: true, x: 1, y: 1 };
      hit = relicDropOnKill(g, e, (item) => { const r = storeInventoryItem(s, noteDropRank(item), false); if (r?.auto?.length) g.noteAuto(r.auto); return r; }); s.dropCounter++; } // as defeatEnemy's store
    assert.ok(hit, 'a boss drops within a few hundred kills'); return { s, g, hit };
  };
  const kept = run(true); assert.equal(kept.hit.stored, true); assert.equal(kept.g.questNotices.at(-1).title, RELIC_DROPS.banner); assert.match(kept.g.questNotices.at(-1).detail, /in your Pack/);
  // 2026-12-31 (RELIC_NOTICE): a drop auto-salvage takes never raises a banner; noteAuto's quiet line names it and its forge recipe
  const gone = run(false), line = gone.g.glyphNotice || gone.g.message;
  assert.equal(gone.hit.stored, false); assert.equal(gone.g.questNotices.length, 0, 'no banner for a salvaged drop');
  assert.match(line, new RegExp(`^Auto-salvaged ${gone.hit.item.name} \\+\\d+: `)); assert.ok(line.endsWith(autoRelicQuiet(gone.s, gone.hit.item)));
});

test('a found relic from an ordinary drop (FOUND_LOOT), auto-salvaged, is named on the quiet line; nothing raises a banner (RELIC_NOTICE)', () => {
  const s: any = bare(); s.level = 30; s.equipment = freshSave().equipment; s.skyHammer = { ...(s.skyHammer || {}), unlocked: true };
  setAutoSalvage(s, 'on', true); setAutoSalvage(s, 'relics', false); setAutoSalvage(s, 'upgrades', false);
  const g: any = new Game(s, 0); g.questNotices = []; let found = 0, plain = 0;
  for (let i = 0; i < 1500 && !found; i++) { const inv = s.inventory.length; g.glyphNotice = null; g.autoTally = null; g.obtainDrop(`found-relic:${i}`);
    const line = g.glyphNotice || ''; if (line.startsWith(`Auto-salvaged ${FOUND_LOOT['sky-hammer'].name} +`)) { found++; assert.ok(line.endsWith(AUTO_SALVAGE.relicNotice.quiet.none), 'its forge words'); assert.equal(s.inventory.length, inv, 'it was salvaged'); }
    else plain++; }
  assert.equal(g.questNotices.length, 0, 'no banner, relic or plain');
  assert.ok(found >= 1, 'a found Sky Crash drops as ordinary loot within the run'); assert.ok(plain > 0, 'and ordinary pieces were salvaged without a banner');
});

test('a drop never opens a forge recipe: relics drop only once found, and only the find sets the flag', () => {
  const s: any = bare(); s.level = 30; setAutoSalvage(s, 'on', true); setAutoSalvage(s, 'relics', false);
  const g: any = new Game(s, 0); g.questNotices = []; let any = null;
  for (let i = 0; i < 400; i++) { const e: any = { id: `nofind-${i}`, kind: 'rootBrute', boss: true, threatRing: 150, hp: 0, maxHp: 1, dead: true, x: 1, y: 1 }; any ||= relicDropOnKill(g, e, (item) => storeInventoryItem(s, item, false)); s.dropCounter++; }
  assert.equal(any, null, 'nothing found: no relic drops at all');
  assert.ok(Object.keys(RELIC_DROP_MAKERS).every((f) => s[f]?.unlocked !== true), 'and no find flag was set');
  assert.ok(isRelicPiece(skyCrash('x', 1)));
});
