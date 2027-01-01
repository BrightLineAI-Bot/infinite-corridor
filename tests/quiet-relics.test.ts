// Quiet relic notices (Tim, 2026-12-31: relic drops and salvage "too noisy"): a banner only for a kept drop that beats what is
// worn in its slot; every other drop, and every auto-salvaged relic, is one merged quiet line on the HUD's message line.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { freshSave } from '../src/types.ts';
import { Game, storeInventoryItem, noteDropRank, autoSalvageText, relicNoticed } from '../src/game.ts';
import { RELIC_DROPS, RELIC_TIER_DROPS, RELIC_DROP_FIELDS, RELIC_NOTICE, relicUpgradeForPresets, relicUpgradeTail } from '../src/relic-drops.ts';
import { relicDropOnKill, relicTierDropOnKill } from '../src/relic-drops-run.ts';
import { AUTO_SALVAGE, setAutoSalvage } from '../src/smithy.ts';

const base = (seed: string) => { const s: any = freshSave(); s.seed = seed; s.level = 30; for (const f of RELIC_DROP_FIELDS) (s[f] ||= {}).unlocked = true; s.inventory = []; s.keepDuplicateGear = true; return s; };
const strong = (slot: string) => ({ id: `worn-${slot}`, name: `Worn ${slot}`, slot, tier: 'relic', power: 1e6, basePower: 10, upgradeRank: 0, affixes: [] }); // a well-upgraded piece: a strong roll measures its base power (RELIC_POWER v3)
const wearStrong = (s: any) => { for (const k of ['primary', 'secondary', 'armor', 'charm']) s.equipment[k] = strong(k); return s; };
const boss = (i: number, tag = 'q') => ({ id: `${tag}-boss-${i}`, kind: 'rootBrute', boss: true, threatRing: 150, hp: 0, maxHp: 1, dead: true, x: 1, y: 1 });
const beast = (i: number, tag = 't') => ({ id: `${tag}-beast-${i}`, kind: 'rootBrute', boss: true, worldBeast: 'dragon', threatRing: 200, hp: 0, maxHp: 1, dead: true, x: 1, y: 1 });
const gameOf = (s: any) => { const g: any = new Game(s, 0); g.questNotices = []; g.glyphNotice = null; g.message = ''; return g; };
// The store defeatEnemy hands the drops (game.ts): storeInventoryItem, auto-salvage's merged line.
const storeOf = (g: any) => (item: any) => { const r = storeInventoryItem(g.save, noteDropRank(item), false); if (r?.auto?.length) g.noteAuto(r.auto); return r; };
const line = (g: any) => g.glyphNotice || g.message;

test('the table: numbers and words live in RELIC_NOTICE', () => {
  assert.ok(Number.isFinite(RELIC_NOTICE.coalesceMs) && RELIC_NOTICE.coalesceMs > 0);
  assert.equal(typeof RELIC_NOTICE.upgradeTail, 'string');
  assert.equal(RELIC_NOTICE.one('X +1'), 'Relic drop: X +1');
  assert.equal(RELIC_NOTICE.many(3, 'X +1'), 'Relic drops ×3 · latest X +1');
  for (const k of ['open', 'shut', 'none']) assert.equal(typeof AUTO_SALVAGE.relicNotice.quiet[k], 'string');
});

test('better than worn (2027-01-01: either preset): power over the slot\'s piece; a slot with nothing worn takes any drop', () => {
  const s: any = freshSave(); s.equipment = { primary: null, secondary: null, armor: null, charm: null };
  const q = { name: 'Drop', slot: 'primary', power: 50 };
  assert.deepEqual(relicUpgradeForPresets(s, q), { preset: 0, active: true, slot: 'primary', empty: true }, 'nothing worn: an upgrade');
  assert.equal(relicUpgradeTail(relicUpgradeForPresets(s, q)), RELIC_NOTICE.emptyTail('weapon'));
  s.equipment.primary = { name: 'Worn', slot: 'primary', power: 50 }; assert.equal(relicUpgradeForPresets(s, q), null, 'equal power is no upgrade');
  s.equipment.primary.power = 49; assert.deepEqual(relicUpgradeForPresets(s, q), { preset: 0, active: true, slot: 'primary' });
  s.equipment.primary.power = 80; assert.equal(relicUpgradeForPresets(s, q), null);
  assert.equal(relicUpgradeForPresets(s, null), null); assert.equal(relicUpgradeForPresets(s, { name: 'x' }), null);
});

test('a relic drop no better than worn: no banner, one quiet line, merged with the next while it is shown', () => {
  const s = base('QUIET-KEPT'), g = gameOf(s); wearStrong(s); let hits = 0, last: any = null; // worn after the Game is made (its load normalises gear)
  for (let i = 0; i < 3000 && hits < 3; i++) { const h = relicDropOnKill(g, boss(i), storeOf(g)); s.dropCounter++; if (h) { hits++; last = h; assert.equal(h.stored, true); assert.equal(h.upgrade, false); } }
  assert.equal(hits, 3, 'three drops within the run');
  assert.equal(g.questNotices.length, 0, 'no banner');
  assert.equal(line(g), RELIC_NOTICE.many(3, last.detail));
});

test('a kept upgrade over what is worn raises the brass banner, saying so', () => {
  const s = base('LOUD'); const g = gameOf(s); s.equipment = { primary: null, secondary: null, armor: null, charm: null }; let hit: any = null;
  for (let i = 0; i < 3000 && !hit; i++) { hit = relicDropOnKill(g, boss(i, 'l'), storeOf(g)); s.dropCounter++; }
  assert.ok(hit?.upgrade); assert.equal(g.questNotices.length, 1);
  const n = g.questNotices[0]; assert.equal(n.title, RELIC_DROPS.banner); assert.equal(n.kind, 'discovery relic');
  assert.ok(n.detail.startsWith(hit.detail)); assert.match(n.detail, new RegExp(`· (${RELIC_NOTICE.emptyTail('(weapon|tool|armour|charm)')})$`), 'nothing worn: it fills the slot');
});

test('auto-salvage on: a drop it takes never raises a banner, even an upgrade; its relics are counted on its one merged line', () => {
  const s = base('AUTO'); setAutoSalvage(s, 'on', true); setAutoSalvage(s, 'relics', false); setAutoSalvage(s, 'upgrades', false);
  const g = gameOf(s); s.equipment = { primary: null, secondary: null, armor: null, charm: null }; let hits = 0; // every drop would be an upgrade
  for (let i = 0; i < 4000 && hits < 3; i++) { const h = relicDropOnKill(g, boss(i, 'a'), storeOf(g)); s.dropCounter++; if (h) { hits++; assert.equal(h.stored, false); } }
  assert.equal(hits, 3); assert.equal(g.questNotices.length, 0, 'no banner for a salvaged drop');
  assert.equal(g.autoTally.count, 3); assert.equal(g.autoTally.relics, 3);
  assert.match(line(g), /^Auto-salvaged 3 items, 3 relics: \+\d+ /);
});

test('relic-tier gear: a banner only for an upgrade; otherwise the quiet line', () => {
  const s = base('TIER-QUIET'), g = gameOf(s); wearStrong(s); let h: any = null;
  for (let i = 0; i < 20 && !h; i++) { h = relicTierDropOnKill(g, beast(i), storeOf(g)); s.dropCounter++; }
  assert.ok(h); assert.equal(h.upgrade, false);
  assert.equal(g.questNotices.filter((q: any) => q.title === RELIC_TIER_DROPS.banner).length, 0);
  assert.equal(line(g), RELIC_NOTICE.one(h.detail));
  const s2 = base('TIER-LOUD'); const g2 = gameOf(s2); s2.equipment = { primary: null, secondary: null, armor: null, charm: null }; let h2: any = null;
  for (let i = 0; i < 20 && !h2; i++) { h2 = relicTierDropOnKill(g2, beast(i), storeOf(g2)); s2.dropCounter++; }
  assert.ok(h2.upgrade); assert.equal(g2.questNotices.at(-1).title, RELIC_TIER_DROPS.banner); assert.ok(g2.questNotices.at(-1).detail.endsWith(relicUpgradeTail(h2.upgradeFor)), 'nothing worn: it fills the slot'); assert.equal(h2.upgradeFor.empty, true);
});

test('the coalescing window: a line older than coalesceMs, or no longer shown, starts afresh', () => {
  const s = base('WINDOW'), g = gameOf(s); g.lastUpdateNow = 1000;
  g.noteRelicQuiet('A +1'); g.noteRelicQuiet('B +2'); assert.equal(line(g), RELIC_NOTICE.many(2, 'B +2'));
  g.lastUpdateNow = 1000 + RELIC_NOTICE.coalesceMs + 1; g.noteRelicQuiet('C +3'); assert.equal(line(g), RELIC_NOTICE.one('C +3'), 'past the window');
  g.message = line(g); g.glyphNotice = null; g.noteRelicQuiet('D +4'); assert.equal(line(g), RELIC_NOTICE.many(2, 'D +4'), 'shown on the message line, still merging');
  g.message = 'A Wardrobe cache nearby.'; g.glyphNotice = null; g.noteRelicQuiet('E +5'); assert.equal(line(g), RELIC_NOTICE.one('E +5'), 'another line replaced it');
  const t0 = { count: 1, iron: 2, lumenDust: 0, text: '' };
  g.glyphNotice = null; g.message = ''; g.autoTally = null; g.lastUpdateNow = 5000;
  g.noteAuto([{ item: { name: 'Plain', slot: 'armor', tier: 'common' }, iron: 2, lumenDust: 0 }]); g.noteAuto([{ item: { name: 'Plain', slot: 'armor', tier: 'common' }, iron: 2, lumenDust: 0 }]);
  assert.equal(line(g), autoSalvageText(s, { ...t0, count: 2, iron: 4 }));
  g.lastUpdateNow = 5000 + RELIC_NOTICE.coalesceMs + 1; g.noteAuto([{ item: { name: 'Plain', slot: 'armor', tier: 'common' }, iron: 2, lumenDust: 0 }]);
  assert.equal(line(g), autoSalvageText(s, t0), 'auto-salvage keeps the same window');
});

test('the auto-salvage line: plain counts as before; relics counted; one relic alone named with its forge words', () => {
  const s: any = freshSave();
  assert.equal(autoSalvageText(s, { count: 3, iron: 6, lumenDust: 0 }), 'Auto-salvaged 3 items: +6 cinder iron');
  assert.equal(autoSalvageText(s, { count: 3, iron: 6, lumenDust: 0, relics: 2 }), 'Auto-salvaged 3 items, 2 relics: +6 cinder iron');
  const tierPiece = { name: 'Verge Cleaver', slot: 'primary', tier: 'relic', upgradeRank: 7 };
  assert.equal(relicNoticed(tierPiece), true); assert.equal(relicNoticed({ name: 'x', tier: 'rare' }), false);
  assert.equal(autoSalvageText(s, { count: 1, iron: 2, lumenDust: 0, relics: 1, relic: tierPiece }), 'Auto-salvaged Verge Cleaver +7: +2 cinder iron · relic');
});

test('the drops raise no RELIC SALVAGED banner any more (obtainDrop and relicDropOnKill)', () => {
  const run = readFileSync(new URL('../src/relic-drops-run.ts', import.meta.url), 'utf8'), game = readFileSync(new URL('../src/game.ts', import.meta.url), 'utf8');
  assert.ok(!run.includes('relicNotice.title'), 'relic-drops-run never titles a banner RELIC SALVAGED');
  assert.equal((game.match(/this\.noteAutoRelic\(/g) || []).length, 0, 'no drop calls noteAutoRelic');
});
