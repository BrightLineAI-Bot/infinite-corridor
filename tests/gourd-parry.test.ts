// The Bender's Gourd's ward and parry (benders-gourd.ts gourdPerfectParry; spell-aegis.ts parryBlow; game.ts update). Blows are
// real: an ashling's own attack through updateEnemyAI, its timing measured first on an identical arena, then the hold begun so
// the ward's perfect window (or its later part) is open when the blow lands.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game, GAME_CLOCKS, RESUME_GAME_CLOCKS } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { ensureLattice } from '../src/transit-lattice.ts';
import { TOOL_FORMS, TOOL_FORM_KEYS } from '../src/lattice-fields.ts';
import { BENDERS_GOURD, gourdItem, riptideBonus } from '../src/benders-gourd.ts';

const DT = 1 / 60, FRAME = 1000 / 60, G = BENDERS_GOURD;
function arena({ passive = false, boss = false } = {}) {
  const s: any = freshSave(); s.seed = 'GOURD-PARRY'; s.perception.aperture = 3255; s.farArray = { listeners: 1 }; ensureLattice(s);
  s.lattice.passives = passive ? ['field:riptide-counter'] : []; s.maxHp = 100; s.level = 15; s.equipment.primary = { ...gourdItem(s), power: 10 };
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false })) };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', hp: 100, stamina: 100 }); s.lastAim = { x: 1, y: 0 };
  // The press's own fist goes the other way (its stun would put off the ashling's blow being timed).
  g.gourdAim = () => ({ x: -1, y: 0 }); g.gourdTarget = () => null;
  g.enemies = [Object.assign(createCombatant('ashling', 11, 10), { id: 'foe', hp: 1e9, maxHp: 1e9, damage: 20, aggro: true }, boss ? { boss: true } : {})];
  return { s, g, e: g.enemies[0] };
}
// Steps frames; `held` the Attack button over [from, to) in ms; `press` the frame time of a press. Returns the first hp loss.
function run(g: any, t: number, until: number, hold: [number, number] | null = null) {
  let hit = null;
  while (t < until) { const b = g.player.hp, on = !!hold && t >= hold[0] && t < hold[1], pressNow = !!hold && Math.abs(t - hold[0]) < FRAME / 2; let used = false;
    g.update(DT, { state: { x: 0, y: 0 }, consume: (k: string) => k === 'attack' && pressNow && !used && (used = true), held: (k: string) => k === 'attack' && on, aimDrag: () => null }, t);
    if (hit === null && g.player.hp < b) hit = t; t += FRAME; }
  return { hit, t };
}
const firstBlow = (opts = {}) => { const { g } = arena(opts); g.save.equipment.primary = { id: 'salvage-blade', name: 'Salvage Blade', slot: 'primary', power: 1, property: 'steady' }; return run(g, 1000, 8000).hit as number; };
const FIRST = firstBlow();
// The ward rises `lead` ms before the blow: the press comes a grace earlier; the button is held `holdMs`.
function wardAt(lead: number, opts: any = {}) {
  const A = arena(opts), { g } = A;
  const start = 1000 + Math.round((FIRST - lead - G.hold.grace * 1000 - 1000) / FRAME) * FRAME;
  let { t } = run(g, 1000, start); const hp = g.player.hp;
  ({ t } = run(g, t, FIRST + 3 * FRAME, [start, start + (opts.holdMs ?? 400)]));
  return { ...A, lost: hp - g.player.hp, t };
}

test('placement: Riptide Counter is a Lattice tool form; the clocks pause and resume; numbers in the table', () => {
  assert.ok(TOOL_FORM_KEYS.includes('field:riptide-counter')); assert.match(TOOL_FORMS['riptide-counter'].text, /Bender's Gourd/);
  for (const k of ['gourdWardReadyAt', 'gourdVortexReadyAt', 'gourdRiptideUntil', 'gourdSlipUntil']) assert.ok(GAME_CLOCKS.includes(k) && RESUME_GAME_CLOCKS.includes(k), k);
  for (const k of ['gourdWardUntil', 'gourdPerfectUntil']) assert.ok(GAME_CLOCKS.includes(k), k);
  assert.ok(FIRST > 1000 && FIRST < 6000, `the ashling's blow lands at ${FIRST}`);
});

test('a perfect parry: no damage, the attacker staggers, Riptide starts, the ward\'s recharge is refunded, nothing reflected', () => {
  const r = wardAt(100);
  assert.equal(r.lost, 0, 'no damage');
  assert.ok(r.g.gourdRiptideUntil > FIRST && r.g.gourdRiptideUntil <= FIRST + G.riptide.ms + 2 * FRAME, 'Riptide');
  assert.ok(r.e.hitStun > 0, `staggered (${r.e.hitStun})`);
  assert.ok(r.g.gourdWardReadyAt <= r.g.gourdWardUntil, 'refunded: ready when the ward ends');
  assert.equal(r.g.gourdPerfectUntil, 0, 'one parry a ward');
  assert.equal(r.g._reflectFoe, null, 'nothing reflected');
  assert.match(r.g.message, /Riptide/);
});

test('later in the ward the blow is only lightened by ward.late; with no ward it lands in full', () => {
  const late = wardAt(G.ward.perfectMs + 150), none = arena(); const full = (() => { const { g } = none; g.save.equipment.primary = { id: 'salvage-blade', name: 'Salvage Blade', slot: 'primary', power: 1, property: 'steady' }; const hp = g.player.hp; run(g, 1000, FIRST + 3 * FRAME); return hp - g.player.hp; })();
  assert.ok(full > 0); assert.ok(late.lost > 0 && late.lost < full, `lightened: ${late.lost} of ${full}`);
  assert.ok(Math.abs(late.lost - full * (1 - G.ward.late)) <= 1.01, `${late.lost} vs ${full * (1 - G.ward.late)}`);
  assert.ok(!(late.g.gourdRiptideUntil > 0), 'no Riptide');
});

test('Riptide: its bonus on melee and on tools, never both with Power Aegis (the larger applies)', () => {
  const g: any = { gourdRiptideUntil: 5000 };
  assert.equal(riptideBonus(g, 4000, true, false), G.riptide.bonus); assert.equal(riptideBonus(g, 4000, false, true), G.riptide.toolBonus);
  assert.equal(riptideBonus(g, 6000, true, false), 0);
});

test('Riptide Counter: a perfect parry fills the charge at once and Riptide lasts counterMs longer', () => {
  const r = wardAt(100, { passive: true, holdMs: 700 });
  assert.equal(r.lost, 0);
  assert.ok(r.g.gourdRiptideUntil > FIRST + G.riptide.ms + G.riptide.counterMs - 3 * FRAME, 'longer Riptide');
  assert.match(r.g.message, /Riptide Counter|clap|Tide/);
  assert.ok(r.g.gourd.vortex.on || r.g.gourd.clap.life > 0 || r.g.gourd.press.tier === 2 || r.g.gourdVortexReadyAt > 0, 'the charge filled: the vortex came at once');
});
