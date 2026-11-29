// The Ki Blast item (Tim, 2026-11-29): Ki Blast is a counted item now, fired from a slot set to Item; its blast is a Might-scaled
// melee blow every melee buff raises; more are forged from lumen dust; whoever earned the fists' Lattice art has it. ki-blast.ts.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { KI_BLAST_ITEM, ensureKiBlast, grantKiBlast, forgeKiBlast, kiBlastsCarried } from '../src/ki-blast.ts';
import { BUTTON_ITEMS, assignPresetItem, setSlot, ensureSlots } from '../src/spell-slots.ts';
import { ensureLattice } from '../src/transit-lattice.ts';
import { isMeleeSource } from '../src/hit-cast-passives.ts';
import { mightMastery } from '../src/brawler-spells.ts';
import { ROW_BY_ID } from '../src/progression.ts';

const K = KI_BLAST_ITEM, DT = .02;
function arena({ Might = 21, Finesse = 1, Focus = 1, count = 5, primary = { id: 'primary-iron-fists', name: 'Iron Fists', slot: 'primary', power: 10, tier: 'rare', affixes: [] } as any } = {}) {
  const s: any = freshSave(); s.seed = 'KI-ITEM'; s.level = 20; s.stats = { Might, Finesse, Focus, Vigor: 1, Resolve: 1 }; s.equipment.primary = primary;
  s.kiBlast = { v: 1, unlocked: true, granted: true }; s.consumables.kiBlast = count;
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 30, height: 30, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 900 }, (_, i) => ({ x: i % 30, y: Math.floor(i / 30), kind: 'ash', blocked: false })) };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', invulnerableUntil: 1e15 }); s.lastAim = { x: 1, y: 0 };
  g.enemies = [Object.assign(createCombatant('rootBrute', 13, 10), { id: 'foe', hp: 1e8, maxHp: 1e8, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [] })];
  return { s, g, clock: { t: 1000 } };
}
const calm = { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset: () => {} };
const run = (g: any, clock: any, n: number) => { for (let i = 0; i < n; i++) { g.update(DT, calm, clock.t); clock.t += DT * 1000; } };
const blast = (o: any = {}) => { const { g, clock } = arena(o); run(g, clock, 1); assert.equal(g.useConsumable('kiBlast', clock.t), true); run(g, clock, 60); return 1e8 - g.enemies[0].hp; };

test('the table and the save: data numbers, additive at schema 14, normalised in freshSave and migrateSave, unknown fields kept', () => {
  assert.equal(K.item, 'kiBlast'); assert.deepEqual({ ...K.cost }, { lumenDust: 2 }); assert.ok(K.cooldown > 0 && K.share > 0 && K.grant === 5);
  const f: any = freshSave(); assert.deepEqual(f.kiBlast, { v: 1, unlocked: false, granted: false }); assert.equal(f.version, 14);
  const m: any = migrateSave({ ...freshSave(), kiBlast: { unlocked: true, granted: true, later: 7 }, consumables: { kiBlast: 3.7 } }); assert.equal(m.kiBlast.unlocked, true); assert.equal(m.kiBlast.later, 7); assert.equal(m.consumables.kiBlast, 3);
  assert.equal(ensureKiBlast({ kiBlast: 'junk' } as any).kiBlast.unlocked, false);
});

test('a press fires one Ki Blast and spends one; a press inside the cooldown or with none spends nothing', () => {
  const { s, g, clock } = arena({ count: 2 }); run(g, clock, 1);
  assert.equal(g.useConsumable('kiBlast', clock.t), true); assert.equal(kiBlastsCarried(s), 1); assert.ok(g.weaponArts.shots.some((x: any) => x.on && x.kind === 'ki'));
  assert.equal(g.useConsumable('kiBlast', clock.t + 100), false); assert.equal(kiBlastsCarried(s), 1, 'the cooldown');
  run(g, clock, Math.ceil(K.cooldown / DT) + 2); assert.ok(g.enemies[0].hp < 1e8, 'it bursts on the foe');
  assert.equal(g.useConsumable('kiBlast', clock.t), true); assert.equal(kiBlastsCarried(s), 0); run(g, clock, 80);
  assert.equal(g.useConsumable('kiBlast', clock.t), false);
});

test('a melee blow: more Might raises it (Might Mastery too), Focus and Finesse do not; the melee buffs raise it; it is a melee source', () => {
  const base = blast({ Might: 21 }), more = blast({ Might: 61 }), fin = blast({ Might: 21, Finesse: 61 }), foc = blast({ Might: 21, Focus: 61 });
  assert.ok(more > base * 1.5, `Might ${base} -> ${more}`); assert.equal(fin, base, 'Finesse'); assert.equal(foc, base, 'Focus');
  { const { g } = arena({ Might: 61 }), a = arena({ Might: 1 }).g; assert.ok(g.kiBlastPower(0) / a.kiBlastPower(0) > mightMastery(g.save), 'the Mastery rides on the Might bonus'); }
  // whatever is in hand: a Focus weapon fires the same Might blast
  assert.equal(blast({ Might: 21, primary: { id: 'salvage-blade', name: 'Salvage Blade', slot: 'primary', power: 10, tier: 'rare', affixes: [] } }), base);
  { const { g, clock } = arena(), p0 = g.kiBlastPower(clock.t); g.save.magicSkills.learned = { 'ember-form': 3 }; g.save.magicSkills.active = { id: 'ember-form', remaining: 5, rank: 3 }; assert.ok(g.kiBlastPower(clock.t) > p0 * 1.05, 'Ember Form');
    g.save.magicSkills.active = null; g.boxingUntil = clock.t + 5000; assert.ok(g.kiBlastPower(clock.t) > p0, 'Shadow Boxing'); }
  { const { g, clock } = arena(); let melee = 0; const lh = g.landHit.bind(g); g.landHit = (e: any, n: number, now: number, src: any) => { if (isMeleeSource(src)) melee++; return lh(e, n, now, src); };
    run(g, clock, 1); g.useConsumable('kiBlast', clock.t); run(g, clock, 60); assert.ok(melee >= 1, 'landHit as a melee source'); }
});

test('forged from lumen dust only, once unlocked; the cap', () => {
  const s: any = freshSave(); s.materials.lumenDust = 5; s.materials.cinderIron = 0;
  assert.equal(forgeKiBlast(s).ok, false, 'locked'); s.kiBlast.unlocked = true;
  assert.equal(forgeKiBlast(s).ok, true); assert.equal(s.materials.lumenDust, 3); assert.equal(kiBlastsCarried(s), 1);
  assert.equal(forgeKiBlast(s).ok, true); assert.equal(forgeKiBlast(s).ok, false, 'out of dust'); assert.equal(s.materials.lumenDust, 1); assert.equal(s.materials.cinderIron, 0);
  s.materials.lumenDust = 999; s.consumables.kiBlast = K.cap; assert.equal(forgeKiBlast(s).ok, false, 'the cap');
});

test('earning the art unlocks it with a starting stack, once; a journey that already had the art is given it on load', () => {
  assert.ok(ROW_BY_ID['field:ki-blast'], 'the art keeps its progression row');
  { const s: any = freshSave(); assert.equal(grantKiBlast(s, false), 0); assert.equal(grantKiBlast(s, true), K.grant); assert.equal(grantKiBlast(s, true), 0, 'once'); assert.equal(kiBlastsCarried(s), K.grant); assert.equal(s.kiBlast.unlocked, true); }
  // an old save with the Lattice open (Classic: every tool form owned) and the art set: the first load gives the item
  const old: any = freshSave(); old.seed = 'OLD'; old.perception.aperture = 39652; old.farArray = { listeners: 5, gate: 4 }; ensureLattice(old); old.lattice.passives = ['field:ki-blast']; delete old.kiBlast;
  const m = migrateSave(structuredClone(old)); const g: any = new Game(m, 0); assert.equal(g.save.kiBlast.unlocked, true); assert.equal(kiBlastsCarried(g.save), K.grant);
  const again: any = new Game(migrateSave(structuredClone(g.save)), 0); assert.equal(kiBlastsCarried(again.save), K.grant, 'not given twice');
  // a journey without the Lattice: nothing
  const none: any = new Game(freshSave(), 0); assert.equal(none.save.kiBlast.unlocked, false); assert.equal(kiBlastsCarried(none.save), 0);
});

test('it goes on a preset\'s Item slot like the other button items', () => {
  assert.ok(BUTTON_ITEMS.includes('kiBlast'));
  const s: any = freshSave(); ensureSlots(s); setSlot(s, 'a', 'item'); const r = assignPresetItem(s, s.magicSkills.preset || 0, 'kiBlast'); assert.equal(r.ok, true); assert.equal(s.magicSkills.presets[s.magicSkills.preset || 0].item, 'kiBlast');
});
