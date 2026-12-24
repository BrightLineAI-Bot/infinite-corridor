// Tim, 2026-12-24: "I took off the Moon Phase and I still have the Guiding Moonlight... little moon blades around me."
// Guiding Moonlight is the Transit Lattice passive `field:rephrase` that works only with the Moon Phase. Its banked daggers
// (save.moonbeam.daggers) circle overhead, drawn by moonbeamEffectPlan in both views. Once the Moon Phase comes off, by any
// path, Guiding Moonlight ends at once: no circling daggers, and no thrown daggers, swords or returning copies left in flight.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/game.ts';
import { migrateSave } from '../src/types.ts';
import { moonbeamItem } from '../src/moonbeam-find.ts';
import { moonbeamEffectPlan, MOONBEAM_EFFECT_SLOTS } from '../src/moonbeam-view.ts';
import { equipInventoryItem, salvageInventoryItem } from '../src/game.ts';
import { swapPreset, ensurePresetGear } from '../src/build-presets.ts';
import { arena, run, frame } from './gourd-helpers.ts';

const blade = () => ({ id: 'salvage-blade', name: 'Salvage Blade', slot: 'primary', power: 10, tier: 'common', property: 'steady', glyphs: [] });

function room() {
  const r = arena({ foeAt: 1.3, hp: 1e6, passives: ['rephrase'] });
  r.s.equipment.primary = { ...moonbeamItem(r.s), awakened: { resonance: 'wildfire', version: 1 } };
  r.g.player.attackReadyAt = 0;
  return r;
}
// Moon Phase effects drawn this frame, by kind (the same plan both views draw from).
function drawn(g: any) {
  if (!g.moonbeam) return { all: 0, dagger: 0 };
  const n = moonbeamEffectPlan(g, false, 'full'); let dagger = 0;
  for (let i = 0; i < n; i++) if (MOONBEAM_EFFECT_SLOTS[i].kind === 'dagger') dagger++;
  return { all: n, dagger };
}
const WOVEN = ['rephrase', 'dagger', 'sword'];
// Guiding Moonlight's own effects still live: thrown daggers, falling swords, returning copies.
const woven = (g: any) => !!g.moonbeam && (g.moonbeam.shots.some((q: any) => q.on && WOVEN.includes(q.origin))
  || g.moonbeam.queue.some((q: any) => q.on && q.origin === 'rephrase' && (q.what === 'copy' || q.what === 'burst')));
// Two banked daggers circling; the third rapier hit lands and throws Guiding Moonlight's three daggers, still in flight.
function armed() {
  const r = room(); const { g, s, clock } = r;
  assert.equal(g.moonbeamRephraseOn(), true);
  s.moonbeam.daggers = 2; frame(g, clock);
  assert.ok(drawn(g).dagger >= 2, 'banked daggers circle while the Moon Phase and Guiding Moonlight are on');
  g.moonbeam.tapHits = 2; g.primaryAttack(clock.t, { x: 1, y: 0 });
  for (let i = 0; i < 60 && !woven(g); i++) frame(g, clock);
  assert.ok(woven(g), 'the volley is in flight');
  s.moonbeam.daggers = 2; // the volley spent the bank; set it again so the circling daggers are there to clear
  return r;
}
function cleared(g: any, clock: any, how: string) {
  frame(g, clock);
  assert.equal(g.moonbeamEquipped(), false, how);
  assert.equal(drawn(g).dagger, 0, `${how}: no moon blades circle or fly`);
  assert.equal(woven(g), false, `${how}: no Guiding Moonlight effect is left in flight`);
  const hp = g.enemies[0].hp; run(g, clock, 3000);
  assert.equal(g.enemies[0].hp, hp, `${how}: nothing of Guiding Moonlight lands afterwards`);
  assert.equal(drawn(g).dagger, 0, `${how}: and nothing respawns`);
}

test('equipping another primary from the Pack clears the moon blades at once', () => {
  const { g, s, clock } = armed();
  s.inventory.push(blade()); assert.equal(equipInventoryItem(s, s.inventory.length - 1), true);
  cleared(g, clock, 'Pack equip');
  assert.equal(s.moonbeam.daggers, 2, 'the banked count is a kept resource, like the gauge');
});

test('an empty primary slot clears them too', () => {
  const { g, s, clock } = armed(); s.inventory.push(s.equipment.primary); s.equipment.primary = null;
  cleared(g, clock, 'taken off');
});

test('a preset swap (the hold-Dodge swap runs the same swapPreset) clears them', () => {
  const { g, s, clock } = armed(); ensurePresetGear(s);
  s.magicSkills.presets[1] ||= {}; s.presetGear[1].primary = blade();
  swapPreset(s); assert.equal(s.equipment.primary.id, 'salvage-blade');
  cleared(g, clock, 'preset swap');
  swapPreset(s); frame(g, clock);
  assert.equal(g.moonbeamEquipped(), true);
  assert.ok(drawn(g).dagger >= 2, 'swapping back to the Moon Phase shows its banked daggers again');
});

test('salvaging the Moon Phase after taking it off leaves nothing behind', () => {
  const { g, s, clock } = armed();
  s.inventory.push(blade()); equipInventoryItem(s, s.inventory.length - 1);
  const i = s.inventory.findIndex((q: any) => q?.id === 'primary-moonbeam'); assert.ok(i >= 0);
  assert.ok(salvageInventoryItem(s, i));
  cleared(g, clock, 'salvage');
});

test('removing Guiding Moonlight from the Lattice hides the banked daggers', () => {
  const { g, s, clock } = armed(); run(g, clock, 3000); assert.ok(drawn(g).dagger >= 2);
  s.lattice.passives = []; frame(g, clock); assert.equal(g.moonbeamRephraseOn(), false); assert.equal(drawn(g).dagger, 0);
});

test('a reload or area load with another primary restores no moon blades', () => {
  const { g, clock } = armed();
  // Saved mid-flight with the Moon Phase in hand, then loaded with another primary (a preset or Pack change before the load).
  const copy: any = structuredClone(g.exportSnapshot(clock.t));
  assert.ok(copy.session.playerRuntime.moonbeam?.v === 1);
  copy.inventory.push(copy.equipment.primary); copy.equipment.primary = blade();
  const r: any = new Game(migrateSave(structuredClone(copy)), clock.t);
  Object.assign(r.player, { x: 10, y: 10 });
  assert.equal(r.moonbeamEquipped(), false);
  assert.equal(drawn(r).dagger, 0, 'no circling daggers after the load');
  assert.equal(woven(r), false, 'no Guiding Moonlight effect is restored');
  assert.equal(r.save.moonbeam.daggers, 2, 'the banked count survives the load');
  // A load with the Moon Phase still in hand keeps them, as before.
  const kept: any = new Game(migrateSave(structuredClone(g.exportSnapshot(clock.t))), clock.t);
  assert.equal(kept.moonbeamEquipped(), true); assert.ok(drawn(kept).dagger >= 2);
});
