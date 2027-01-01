// Upgrades for either preset (Tim, 2027-01-01: "what I'm wearing is both... the auto salvage rules would just apply to both
// presets"): one comparison (build-presets.ts presetUpgradeFor) decides auto-salvage's "Keep upgrades" and the relic banners.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game, storeInventoryItem, noteDropRank, autoSalvageWhy } from '../src/game.ts';
import { presetSlotPiece, presetUpgradeFor, PRESET_GEAR_SLOTS } from '../src/build-presets.ts';
import { RELIC_DROPS, RELIC_TIER_DROPS, RELIC_DROP_FIELDS, RELIC_NOTICE, relicUpgradeTail } from '../src/relic-drops.ts';
import { relicDropOnKill, relicTierDropOnKill } from '../src/relic-drops-run.ts';
import { setAutoSalvage } from '../src/smithy.ts';
import { generateItem } from '../src/items.ts';

const SLOTS = ['primary', 'secondary', 'armor', 'charm'];
const piece = (slot: string, power: number, id = `p-${slot}-${power}`) => ({ id, name: `Test ${slot}`, slot, property: 'steady', tier: 'common', power, basePower: Math.min(power, 10), upgradeRank: 0, affixes: [] });
const bare = () => { const s: any = freshSave(); s.seed = 'RELIC-PRESETS'; s.level = 30; s.inventory = []; s.sling = []; s.keepDuplicateGear = true;
  s.equipment = { primary: null, secondary: null, armor: null, charm: null }; s.presetGear = [{ primary: null, secondary: null }, { primary: null, secondary: null }]; return s; };
// "Only what's better": auto-salvage on, relic keeping off, upgrades kept, every row at Salvage (the default).
const betterOnly = (s: any) => { setAutoSalvage(s, 'on', true); setAutoSalvage(s, 'relics', false); setAutoSalvage(s, 'upgrades', true); return s; };
const storeOf = (g: any) => (item: any) => { const r = storeInventoryItem(g.save, noteDropRank(item), false); if (r?.auto?.length) g.noteAuto(r.auto); return r; };

test('each preset\'s piece: the one in use has what is equipped; the other its held weapon or tool, else shares; armour and charms shared', () => {
  const s = bare(); for (const k of SLOTS) s.equipment[k] = piece(k, 50);
  s.presetGear[1].primary = piece('primary', 20, 'held-w');
  assert.equal(presetSlotPiece(s, 0, 'primary'), s.equipment.primary);
  assert.equal(presetSlotPiece(s, 1, 'primary').id, 'held-w', 'preset 2 holds its own weapon');
  assert.equal(presetSlotPiece(s, 1, 'secondary'), s.equipment.secondary, 'an empty held slot shares the worn tool');
  s.presetGear[1].armor = piece('armor', 1); assert.equal(presetSlotPiece(s, 1, 'armor'), s.equipment.armor, 'armour never swaps (release 553)');
  assert.deepEqual(PRESET_GEAR_SLOTS, ['primary', 'secondary']);
  // preset 2 in use: the equipped pieces are its; preset 1's held ones are read for it
  s.magicSkills.preset = 1; s.presetGear[1].primary = null; s.presetGear[0].secondary = piece('secondary', 5, 'held-t');
  assert.equal(presetSlotPiece(s, 1, 'secondary'), s.equipment.secondary); assert.equal(presetSlotPiece(s, 0, 'secondary').id, 'held-t');
  assert.deepEqual(presetUpgradeFor(s, piece('secondary', 30)), { preset: 0, active: false, slot: 'secondary' });
  assert.equal(relicUpgradeTail({ preset: 0, active: false, slot: 'secondary' }), RELIC_NOTICE.presetTail(1, 'tool'));
});

test('no preset set up: an empty held slot shares the worn piece, so it never makes a drop an upgrade; an empty WORN slot takes any drop', () => {
  const s = bare(); for (const k of SLOTS) assert.deepEqual(presetUpgradeFor(s, piece(k, 0)), { preset: 0, active: true, slot: k, empty: true }, `${k}: nothing worn`);
  assert.equal(relicUpgradeTail(presetUpgradeFor(s, piece('charm', 1))), RELIC_NOTICE.emptyTail('charm'));
  for (const k of SLOTS) s.equipment[k] = piece(k, 50);
  for (const k of SLOTS) { assert.equal(presetUpgradeFor(s, piece(k, 50)), null, `${k}: preset 2 unset shares the worn 50`); assert.equal(presetUpgradeFor(s, piece(k, 51))?.active, true); }
  // preset 2 in use with nothing equipped in a slot preset 1 holds: still an empty worn slot
  s.magicSkills.preset = 1; s.presetGear[0].primary = piece('primary', 1e6, 'p1-held'); s.equipment.primary = null;
  assert.equal(presetUpgradeFor(s, piece('primary', 3))?.empty, true);
});

// The kill's named relic, for one slot: kills until a drop of that slot lands.
function namedDrop(s: any, slot: string, tag: string) {
  for (const f of RELIC_DROP_FIELDS) (s[f] ||= {}).unlocked = true;
  const g: any = new Game(s, 0); g.questNotices = []; g.glyphNotice = null;
  betterOnly(s); s.inventory = []; return { g, kill: () => {
    for (let i = 0; i < 6000; i++) { const before = g.questNotices.length, inv = s.inventory.length;
      const h = relicDropOnKill(g, { id: `${tag}-${i}`, kind: 'rootBrute', boss: true, threatRing: 150, hp: 0, maxHp: 1, dead: true, x: 1, y: 1 }, storeOf(g)); s.dropCounter++;
      if (h && h.item.slot === slot) return { h, banner: g.questNotices.slice(before), kept: s.inventory.length > inv }; }
    return null; } };
}
const wearAfter = (s: any, worn: number, held: Record<string, number>) => { for (const k of SLOTS) s.equipment[k] = piece(k, worn); for (const [k, v] of Object.entries(held)) s.presetGear[1][k] = piece(k, v, `held-${k}`); };

test('an upgrade for preset 2 only: kept, with the banner naming preset 2\'s weapon; tools too', () => {
  for (const [slot, word] of [['primary', 'weapon'], ['secondary', 'tool']]) {
    const s = bare(), { g, kill } = namedDrop(s, slot, `p2-${slot}`); wearAfter(s, 1e6, { [slot]: 0 });
    const r = kill(); assert.ok(r, `a ${slot} relic drops`);
    assert.equal(r.h.stored, true); assert.ok(r.kept, 'kept by auto-salvage\'s Keep upgrades');
    assert.deepEqual(r.h.upgradeFor, { preset: 1, active: false, slot });
    assert.equal(r.banner.length, 1); assert.equal(r.banner[0].title, RELIC_DROPS.banner);
    assert.ok(r.banner[0].detail.endsWith(`· ${RELIC_NOTICE.presetTail(2, word)}`), r.banner[0].detail);
    assert.equal(g.save, s);
  }
});

test('better for neither preset: salvaged quietly, no banner', () => {
  const s = bare(), { g, kill } = namedDrop(s, 'primary', 'none'); wearAfter(s, 1e6, { primary: 1e6, secondary: 1e6 });
  const r = kill(); assert.ok(r); assert.equal(r.h.stored, false); assert.equal(r.banner.length, 0);
  assert.equal(g.questNotices.length, 0, 'no banner for any slot'); assert.match(g.glyphNotice || g.message, /^Auto-salvaged /);
});

// The banner and auto-salvage agree: relic-tier gear through relicTierDropOnKill (a world beast always drops one), every slot,
// either preset in use, the worn and held pieces below, above or absent.
test('a table: the banner fires exactly when auto-salvage keeps the drop, and exactly when either preset\'s piece is beaten', () => {
  const bases: Record<string, any> = {};
  for (let i = 0; Object.keys(bases).length < 4; i++) { const q: any = generateItem(`RP-BASE:${i}`, 30, null); if (!bases[q.slot] && !['orrery', 'brawler'].includes(q.property)) bases[q.slot] = q; }
  const POW = { none: null, low: 0, high: 1e6 } as const; let cases = 0, kept = 0;
  for (const slot of SLOTS) for (const active of [0, 1]) for (const worn of Object.keys(POW)) for (const held of Object.keys(POW)) {
    const s = betterOnly(bare()); s.magicSkills.preset = active; s.dropCounter = cases;
    const other = 1 - active; if (POW[worn] !== null) s.equipment[slot] = piece(slot, POW[worn]);
    if (POW[held] !== null && PRESET_GEAR_SLOTS.includes(slot)) s.presetGear[other][slot] = piece(slot, POW[held], 'held');
    const game: any = { save: s, area: 'overworld', rx: 200, ry: 0, map: null, areaId: () => 'rp', questNotices: [], dropItem: () => structuredClone(bases[slot]), noteAuto() {}, noteSpare() {}, noteRelicQuiet() {} };
    const h: any = relicTierDropOnKill(game, { id: `rp-${cases}`, kind: 'rootBrute', boss: true, worldBeast: 'dragon', threatRing: 200 }, (item) => storeInventoryItem(s, noteDropRank(item), false));
    assert.ok(h, 'a world beast always drops one');
    const banner = game.questNotices.some((n: any) => n.title === RELIC_TIER_DROPS.banner), up = presetUpgradeFor(s, h.item);
    const otherPiece = PRESET_GEAR_SLOTS.includes(slot) && POW[held] !== null ? POW[held] : POW[worn]; // an empty held slot shares the worn piece
    const expect = POW[worn] === null || POW[worn] === 0 || otherPiece === 0; // nothing worn takes any drop; else a low piece in either preset is beaten
    const label = `${slot} preset ${active + 1} in use · worn ${worn} · held ${held}`;
    assert.equal(!!up, expect, label);
    assert.equal(banner, h.stored, `${label}: banner ⇔ kept`); assert.equal(banner, !!up, `${label}: banner ⇔ presetUpgradeFor`);
    assert.equal(autoSalvageWhy(s, { ...h.item, id: 'again' }) === 'upgrade', !!up, `${label}: the same verdict again`);
    if (banner) { kept++; assert.ok(game.questNotices.at(-1).detail.endsWith(relicUpgradeTail(up))); }
    cases++;
  }
  assert.equal(cases, 4 * 2 * 3 * 3); assert.ok(kept > 0 && kept < cases);
});
