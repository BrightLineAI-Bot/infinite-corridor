// The Skylands' host, as the player meets it (Tim, 2026-12-26: not direct takes on real religious figures; strange, original beings,
// only loosely inspired). Every player-facing word about the five (names, epithets, lore, Bestiary tiers and nature, the moves' names
// and descriptions, the round's banner) names no deity, angel order or sacred figure, and describes no elephant-like titan or lotus seat.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MONSTER_PACK } from '../src/monster-pack.ts';
import { BESTIARY_LORE, bestiaryNature } from '../src/bestiary-lore.ts';
import { SKY_ANGELS, ANGEL_ATTACKS, SKY_HOST_KINDS } from '../src/sky-angels.ts';

const BANNED = /seraph|cherub|ophan|throne|angel|\bdevas?\b|deity|\bgods?\b|goddess|divine|holy|heaven|sacred|halo|lotus|offering|votary|herald|elephant|trunk|tusk|ganesh|krishna|shiva|vishnu|kali|durga|brahma|lakshmi|hanuman|indra|airavata|buddha/i;
const NAMES = { sixfoldHerald: 'Vane Lantern', fourfacedWarden: 'Mask Totem', vigilWheel: 'Crooked Orrery', lotusVotary: 'Threadwright', cloudbearer: 'Carillon Strider' };

test('the five carry their new names', () => {
  assert.deepEqual(Object.keys(NAMES).sort(), [...SKY_HOST_KINDS].sort());
  for (const [k, name] of Object.entries(NAMES)) assert.equal(MONSTER_PACK[k].name, name);
});

test('nothing the player reads about the host names or depicts a religious figure', () => {
  const words: [string, string][] = [];
  for (const k of SKY_HOST_KINDS) { const d = MONSTER_PACK[k]; words.push([`${k}.name`, d.name], [`${k}.epithet`, d.epithet], [`${k}.lore`, d.lore]);
    words.push([`${k}.nature`, bestiaryNature(k) || '']);
    for (const tier of ['met', 'deeper', 'deepest']) if (BESTIARY_LORE[k]?.[tier]) words.push([`${k}.bestiary.${tier}`, BESTIARY_LORE[k][tier]]);
    for (const id of [...d.attacks, ...d.bossAttacks]) { const a = ANGEL_ATTACKS[id]; if (a) words.push([`${id}.name`, a.name], [`${id}.text`, a.text]); } }
  for (const [k, v] of Object.entries(SKY_ANGELS.text)) words.push([`banner.${k}`, v as string]);
  assert.ok(words.length > 40, 'every line read');
  for (const [where, text] of words) assert.ok(!BANNED.test(text), `${where}: "${text}"`);
});
