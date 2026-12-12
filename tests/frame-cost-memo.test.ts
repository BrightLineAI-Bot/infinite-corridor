// Frame cost (2026-12-11): armorGlyphBonus and ensureSlots are asked for many times a frame and now remember their answer.
// The remembered answer must equal a fresh one after every kind of change, in place or by replacement.
import test from 'node:test';
import assert from 'node:assert/strict';
import { armorGlyphBonus, armorGlyphBonusFresh, ARMOR_GLYPHS } from '../src/glyphs.ts';
import { TESSERACTS } from '../src/tesseracts.ts';
import { ensureSlots, setSlot, togglePreset, setPresetSlot, assignPresetItem, CASTABLES, RETIRED_SPELLS } from '../src/spell-slots.ts';
import { freshSave } from '../src/types.ts';

function rng(seed: number) { return () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 2 ** 32); }

test('armorGlyphBonus equals a fresh build after every glyph and Tesseract change, and hands out copies', () => {
  const rnd = rng(7), pick = (a: any[]) => a[Math.floor(rnd() * a.length)];
  const glyphIds = [...Object.keys(ARMOR_GLYPHS), 'gathered-breath', 'unknown', null], effects = Object.keys(TESSERACTS.effects), kinds = Object.keys(TESSERACTS.kinds);
  const save: any = { equipment: { armor: { glyphs: [] } }, tesseracts: { owned: [], slots: [null, null, null] } };
  for (let i = 0; i < 4000; i++) {
    const r = rnd(); save.tesseracts ||= { owned: [], slots: [null, null, null] }; const T = save.tesseracts;
    if (r < .2) save.equipment.armor.glyphs[Math.floor(rnd() * 3)] = pick(glyphIds); // in place
    else if (r < .25) save.equipment.armor.glyphs = save.equipment.armor.glyphs.slice(0, Math.floor(rnd() * 4));
    else if (r < .3) save.equipment.armor = { glyphs: [pick(glyphIds), pick(glyphIds), pick(glyphIds)] };
    else if (r < .4) T.owned.push({ uid: `u${i}`, kind: pick(kinds), lines: [{ k: pick(effects), v: rnd() * .1, bad: rnd() < .3 }] });
    else if (r < .5 && T.owned.length) T.slots[Math.floor(rnd() * 3)] = pick(T.owned).uid;
    else if (r < .6 && T.owned.length) { const g = pick(T.owned); if (rnd() < .5) g.lines.push({ k: pick(effects), v: rnd() * .1, bad: rnd() < .5 }); else if (g.lines.length) { const l = pick(g.lines); if (rnd() < .5) l.v = rnd() * .1; else l.bad = !l.bad; } } // a refine, in place
    else if (r < .63) T.slots = [null, null, null];
    else if (r < .65) save.tesseracts = undefined;
    const a = armorGlyphBonus(save), b = armorGlyphBonusFresh(save);
    assert.deepEqual(a, b); assert.deepEqual(Object.keys(a), Object.keys(b));
    a.move = 99; a.hp = -1; assert.deepEqual(armorGlyphBonus(save), b, 'a caller changing its copy changes nothing else');
  }
  assert.deepEqual(armorGlyphBonus(null), armorGlyphBonusFresh(null));
  assert.notEqual(armorGlyphBonus(save), armorGlyphBonus(save), 'a fresh object every call, as before');
});

test('ensureSlots skips only passes that would write equal values, through every slot and preset change', () => {
  const rnd = rng(11), pick = (a: any[]) => a[Math.floor(rnd() * a.length)];
  const keys = [...Object.keys(CASTABLES), 'build', 'item', 'lantern', 'robot', 'drone', null, 'junk'];
  const s: any = freshSave(); s.seed = 'slots';
  let skipped = 0;
  for (let i = 0; i < 4000; i++) {
    const ms = s.magicSkills || {}, r = rnd();
    if (r < .15 && ms.slots) ms.slots[pick(['a', 'b', 'c', 'd'])] = pick(keys);
    else if (r < .25 && ms.presets?.[0]) ms.presets[Math.floor(rnd() * 2)][pick(['a', 'b', 'c', 'd', 'item', 'utility', 'button'])] = pick([...keys, 'ironbarkTonic', 'oculus', 'frame']);
    else if (r < .28 && ms.presets?.[0]) delete ms.presets[Math.floor(rnd() * 2)][pick(['c', 'd', 'utility', 'build'])];
    else if (r < .3 && ms.presets?.[0]) ms.presets[Math.floor(rnd() * 2)].build = pick([{ walls: 1 }, 5, undefined]);
    else if (r < .33) ms.preset = pick([0, 1, 2, '1', undefined]);
    else if (r < .35) togglePreset(s);
    else if (r < .4) setSlot(s, pick(['a', 'b', 'c', 'd']), pick(keys));
    else if (r < .43) setPresetSlot(s, Math.floor(rnd() * 2), pick(['a', 'b', 'c', 'd']), pick(keys));
    else if (r < .45) assignPresetItem(s, Math.floor(rnd() * 2), 'ironbarkTonic');
    else if (r < .47 && ms.slots) ms.slots.extra = 1;
    else if (r < .49) ms.pairingsSeen = pick([null, [], { seen: true }, ms.pairingsSeen]);
    else if (r < .5) ms.cooldowns = pick([null, {}, ms.cooldowns]);
    else if (r < .51) (s.spellGlyphs ||= {})[pick(RETIRED_SPELLS)] = ['ignite'];
    else if (r < .52 && ms.presets) ms.presets = pick([ms.presets.slice(0, 1), [...ms.presets, { a: null }], null, [null, ms.presets[1]]]);
    else if (r < .53) s.mech = { mode: pick(['drone', 'robot']) };
    // the clone's magicSkills is a new object, so it always takes the plain pass: the reference answer
    const before = s.magicSkills?.slots, expect = structuredClone(s), want = ensureSlots(expect), got = ensureSlots(s);
    assert.deepEqual(s.magicSkills, expect.magicSkills); assert.deepEqual(got, want); assert.equal(got, s.magicSkills.slots);
    assert.equal(s.equippedSpell, expect.equippedSpell); assert.deepEqual(s.spellGlyphs, expect.spellGlyphs); assert.deepEqual(s.glyphs, expect.glyphs);
    if (got === before) skipped++;
  }
  assert.ok(skipped > 500, `the remembered pass was used (${skipped})`);
});

test('ensureSlots: a steady loadout keeps its objects; a fresh save still reaches the same fixed point', () => {
  const s: any = freshSave(); s.seed = 'steady';
  const first = ensureSlots(s); ensureSlots(s); const steady = ensureSlots(s), presets = s.magicSkills.presets;
  assert.deepEqual(steady, first); assert.equal(ensureSlots(s), steady, 'no new slots object a frame'); assert.equal(s.magicSkills.presets, presets, 'nor new presets');
  s.magicSkills.slots.a = 'spell:cinder-dart'; const next = ensureSlots(s); assert.notEqual(next, steady, 'a change runs the pass'); assert.equal(next.a, 'spell:cinder-dart');
  assert.equal(s.magicSkills.presets[s.magicSkills.preset].a, 'spell:cinder-dart', 'and the active preset follows, as before');
});
