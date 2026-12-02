// The fifth socket waits for 1,000 sections out (Tim, 2026-11-30: "the FIFTH slot only becomes available once you've been past
// 1,000 sections out... That applies to armour as well. Four slots before 1,000 is fine"; glyphs.ts FIFTH_SOCKET). The test is the
// one refinement past the cap reads (items.ts refinementOpen: a town reached more than 1,000 sections out). Weapons and tools
// reach five sockets (relic 3, the smith's 1, an awakening's 1); armor gains a fifth once it holds four (relic 3, the smith's 1).
// Before the gate the fifth is shown locked and cannot be set; a glyph a save already holds there stays set and keeps working.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave, migrateSave } from '../src/types.ts';
import { FIFTH_SOCKET, SOCKET_MAX, socketCount, socketOpen, socketShown, socketsShown, normalizeSockets, socketGlyph, saveGlyphLayout, applyGlyphLayout, hostLoadout, armorGlyphBonus } from '../src/glyphs.ts';
import { REFINEMENT, refinementOpen, unlockRefinement, upgradeLimit, upgradeCost, itemCap } from '../src/items.ts';
import { addSocket } from '../src/smithy.ts';

const awake = { resonance: 'ember-choir', version: 1 };
const relic = (slot, name, property, extra = {}) => ({ id: `${slot}-5550001`, name, slot, power: 51, basePower: 45, upgradeRank: 6, property, tier: 'relic', affixes: [], ...extra });
function geared() {
  const s = freshSave(); s.seed = 'FIFTH';
  s.equipment.primary = normalizeSockets(relic('primary', 'Verge Cleaver', 'impact', { awakened: awake, extraSockets: 1 }));
  s.equipment.secondary = normalizeSockets(relic('secondary', 'Spark Coil', 'focus', { awakened: awake, extraSockets: 1 }));
  s.equipment.armor = normalizeSockets(relic('armor', 'Glassweave Coat', 'stamina', { extraSockets: 1 }));
  for (const q of ['ignite', 'echo', 'leech', 'chain', 'swift', 'heavy', 'still', 'tether', 'pierce']) s.glyphs[q] = 12;
  return s;
}
const far = (s) => { const r = unlockRefinement(s, 0, REFINEMENT.distance + 5, 'Far Town'); assert.ok(r?.unlocked); return s; };

test('the numbers: five at most; armor gains its fifth at four; the fifth is the one locked; the gate is refinement\'s', () => {
  assert.equal(SOCKET_MAX, 5); assert.deepEqual({ index: FIFTH_SOCKET.index, armorFrom: FIFTH_SOCKET.armorFrom }, { index: 4, armorFrom: 4 });
  assert.equal(socketCount({ slot: 'armor', tier: 'relic' }), 3, 'a relic coat: three, as before');
  assert.equal(socketCount({ slot: 'armor', tier: 'relic', extraSockets: 1 }), 5, 'with the smith\'s: four, and the fifth');
  assert.equal(socketCount({ slot: 'armor', tier: 'epic', extraSockets: 1 }), 3, 'an epic coat with the smith\'s: three');
  assert.equal(socketCount({ slot: 'primary', tier: 'relic', extraSockets: 1, awakened: awake }), 5);
  assert.equal(socketCount({ slot: 'primary', tier: 'relic', extraSockets: 1 }), 4, 'four before 1,000 is fine: nothing changes there');
  const s = freshSave(); for (let i = 0; i < 4; i++) assert.equal(socketOpen(s, i), true); assert.equal(socketOpen(s, 4), false);
  assert.equal(refinementOpen(s), false); far(s); assert.equal(refinementOpen(s), true); assert.equal(socketOpen(s, 4), true);
});

test('before 1,000 sections out the fifth is locked on a weapon, a tool and armor; the first four set as ever', () => {
  const s = geared();
  for (const [host, slot] of [['melee', 'primary'], ['tool', 'secondary'], ['armor', 'armor']]) {
    assert.equal(s.equipment[slot].glyphs.length, 5, `${slot}: five sockets shown`);
    for (let i = 0; i < 4; i++) assert.ok(socketGlyph(s, host, i, host === 'armor' ? 'swift' : 'ignite').ok, `${slot} socket ${i + 1}`);
    const before = s.glyphs.echo, r = socketGlyph(s, host, 4, 'echo');
    assert.equal(r.ok, false); assert.equal(r.locked, true); assert.equal(r.message, FIFTH_SOCKET.hint); assert.match(r.message, /1,000 sections/);
    assert.equal(s.equipment[slot].glyphs[4], null, `${slot}: the fifth stays empty`); assert.equal(s.glyphs.echo, before, 'no glyph spent');
  }
});

test('past 1,000 sections out the fifth opens on a weapon, a tool and armor, and counts', () => {
  const s = far(geared());
  for (const [host, slot] of [['melee', 'primary'], ['tool', 'secondary'], ['armor', 'armor']]) {
    const r = socketGlyph(s, host, 4, 'heavy'); assert.ok(r.ok, `${slot}: ${r.message}`); assert.equal(s.equipment[slot].glyphs[4], 'heavy');
  }
  assert.ok(hostLoadout(s, 'melee').glyphs.includes('heavy'));
  assert.ok(armorGlyphBonus(s).defense > 0, 'the armor\'s fifth gives its bonus');
});

test('a legacy save with a glyph already in the fifth keeps it, working, through load and layouts; nothing is deleted', () => {
  const s = geared(); s.equipment.primary.glyphs = ['ignite', 'echo', 'leech', 'chain', 'pierce']; s.equipment.armor.glyphs = ['still', 'still', 'still', 'still'];
  const total = (q) => Object.values(q.glyphs).reduce((n, v) => n + v, 0) + ['primary', 'secondary', 'armor'].reduce((n, k) => n + (q.equipment[k].glyphs || []).filter(Boolean).length, 0);
  const n0 = total(s), m = migrateSave(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(m.equipment.primary.glyphs, ['ignite', 'echo', 'leech', 'chain', 'pierce'], 'kept in place');
  assert.deepEqual(m.equipment.armor.glyphs, ['still', 'still', 'still', 'still', null], 'armor opens its (locked) fifth; its four kept');
  assert.equal(total(m), n0, 'no glyph lost or made'); assert.equal(refinementOpen(m), false);
  assert.ok(hostLoadout(m, 'melee').glyphs.includes('pierce'), 'the locked fifth still works');
  // a layout applied leaves the locked fifth where it is
  assert.ok(saveGlyphLayout(m, 'melee').ok); m.glyphLayouts.melee = ['echo', 'ignite', 'leech', 'chain', 'swift'];
  const r = applyGlyphLayout(m, 'melee'); assert.ok(r.ok); assert.deepEqual(m.equipment.primary.glyphs, ['echo', 'ignite', 'leech', 'chain', 'pierce']); assert.match(r.message, /fifth socket opens/);
  assert.equal(total(m), n0, 'still none lost');
  // it can be taken out (back to the pouch), but not set again until the gate
  assert.ok(socketGlyph(m, 'melee', 4, null).ok); assert.equal(m.equipment.primary.glyphs[4], null); assert.equal(socketGlyph(m, 'melee', 4, 'pierce').ok, false); assert.equal(total(m), n0);
  // idempotent
  const twice = migrateSave(JSON.parse(JSON.stringify(m))); assert.deepEqual(twice.equipment, m.equipment);
});

test('the smith\'s socket on a relic coat cuts its fourth and the fifth (locked); refinement to +20 still needs 1,000 sections out', () => {
  const s = freshSave(); s.farArray = { ...s.farArray, listeners: 5 }; s.materials = { ...s.materials, cinderIron: 50, lumenDust: 50 }; s.currency = 999;
  s.equipment.armor = normalizeSockets(relic('armor', 'Glassweave Coat', 'stamina')); assert.equal(s.equipment.armor.glyphs.length, 3);
  const k = addSocket(s, 'armor'); assert.ok(k.ok, k.message); assert.equal(s.equipment.armor.glyphs.length, 5); assert.match(k.message, /4 now\. A fifth waits/); assert.equal(socketsShown(s, s.equipment.armor), 4);
  const w = relic('primary', 'Verge Cleaver', 'impact', { upgradeRank: 0, power: 45 });
  assert.equal(upgradeLimit(w, s), itemCap(w, s), 'no refinement before 1,000');
  far(s); assert.equal(socketsShown(s, s.equipment.armor), 5); assert.equal(upgradeLimit(w, s), REFINEMENT.max); assert.equal(REFINEMENT.max, 20);
  const top = { ...w, upgradeRank: itemCap(w, s), power: 45 + itemCap(w, s) }; assert.equal(upgradeCost(top, s).kind, 'viscera');
});

test('the fifth is not shown until it opens (Tim: it clutters the window), then on its own row; a legacy glyph there is shown', async () => {
  const s = geared();
  for (const slot of ['primary', 'secondary', 'armor']) { const it = s.equipment[slot]; assert.equal(socketShown(s, it, 4), false, `${slot}: hidden`); assert.equal(socketsShown(s, it), 4); }
  s.equipment.primary.glyphs[4] = 'pierce'; assert.equal(socketShown(s, s.equipment.primary, 4), true, 'a legacy glyph there: shown, to be taken out'); assert.equal(socketsShown(s, s.equipment.primary), 5);
  far(s); for (const slot of ['secondary', 'armor']) assert.equal(socketsShown(s, s.equipment[slot]), 5, `${slot}: shown once open`);
  const { gearReadout } = await import('../src/game.ts'), t = geared();
  assert.equal(gearReadout(t, 'armor').find((q) => q.id === 'sockets').value, 4, 'the Pack counts four'); far(t); assert.equal(gearReadout(t, 'armor').find((q) => q.id === 'sockets').value, 5);
  const { readFileSync } = await import('node:fs'), main = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');
  assert.match(main, /if\(extra&&!socketShown\(save,item,i\)\)return/); assert.match(main, /\(extra\?fifth:ring\)\.append\(b\)/); assert.match(main, /arc-socket-row arc-fifth-row/);
});
