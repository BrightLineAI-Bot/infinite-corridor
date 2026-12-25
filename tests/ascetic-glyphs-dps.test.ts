// The charged Smite Pop and the Headdress glyphs, measured on Tim's build (2026-12-24): the Headdress with two Echo glyphs, the
// empowered robot, the Aether Orrery, Force Channel and Quickening under Double Major and Essence Walk running; Fire Burst cast as it
// is ready and the Orrery tapped. Wave mode fires the Wave at full; Smite mode rides the gauge (never pops), taps the Pop at full, or
// holds it to a full charge (1.6 s) at full. One boss-sized foe and a pack of five, at levels 30 and 60. A full charge should be
// worth its wind-up without dominating. (The report's longer table: a scratch harness on the same build, 60 s and 45 s windows.)
import test from 'node:test';
import assert from 'node:assert/strict';
import { asceticItem, asceticGauge, groundOn } from '../src/ascetic-headdress.ts';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { ensureLattice } from '../src/transit-lattice.ts';
import { ORRERY } from '../src/tool-forms.ts';

const DT = 1 / 30;
type Run = { lvl: number, pack: boolean, strat: 'wave' | 'ride' | 'tap' | 'full', glyphs?: (string | null)[], secs?: number };
function dps({ lvl, pack, strat, glyphs = ['echo', 'echo', null], secs = pack ? 32 : 40 }: Run) {
  const s: any = freshSave(); s.seed = 'TIM-BUILD'; s.level = lvl; s.stats = { Might: 4, Finesse: 4, Focus: Math.round(lvl * .9), Vigor: Math.round(lvl * .4), Resolve: 2 };
  s.equipment.primary = { ...asceticItem(s, 0), glyphs: [...glyphs] };
  s.equipment.secondary = { ...ORRERY.item, power: lvl + 2, basePower: lvl + 2, tier: 'relic', extraSockets: 1, glyphs: [] };
  s.perception.aperture = 3255; s.farArray = { listeners: 1 }; ensureLattice(s); s.lattice.extra = { passive: 4, echo: 0 }; s.asceticHeaddress = { v: 1, unlocked: true, finds: [] };
  s.lattice.passives = ['field:double-major', ...(strat === 'wave' ? [] : ['field:viscera-spikes'])];
  s.magicSkills.learned = { ...s.magicSkills.learned, 'force-channel': 3, quickening: 3 };
  s.mech = { built: true, active: true, mode: 'robot', empowered: true, plate: 999, fuel: 999 }; s.materials = { ...(s.materials || {}), cinderIron: 9999 };
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 40, height: 40, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1600 }, (_, i) => ({ x: i % 40, y: Math.floor(i / 40), kind: 'ash', blocked: false })) };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', hp: 1e9 }); s.lastAim = { x: 1, y: 0 }; s.equippedSpell = 'fire-burst';
  const spots = pack ? [[13, 10], [13.6, 10.9], [13.6, 9.1], [14.4, 10.4], [14.4, 9.6]] : [[13, 10]];
  g.enemies = spots.map(([x, y], i) => Object.assign(createCombatant('rootBrute', x, y), { id: `foe${i}`, hp: 1e12, maxHp: pack ? lvl * 120 : lvl * 1500, damage: 0, cooldown: 1e9, speed: 0, speedMultiplier: 1e-6, meleePatterns: [], aggro: true, unique: true }));
  g.projectiles = []; g.effects = [];
  let t = 1000, held = 0; const frames = Math.round(secs / DT);
  for (let i = 0; i < frames; i++) {
    const ms = s.magicSkills; ms.active = { id: 'force-channel', remaining: 99, rank: 3 }; ms.active2 = { id: 'quickening', remaining: 99, rank: 3 }; g.essenceUntil = t + 5000; // all three running
    g.player.hp = 1e9; g.player.invulnerableUntil = t + 1e6; try { g.castSpell('fire-burst'); } catch { /* */ }
    const full = asceticGauge(g) >= 1 && !groundOn(g); let atk = false, hold = false;
    if ((strat === 'wave' || strat === 'tap') && full) atk = true;
    if (strat === 'full') { if (held > 0) { held += DT; hold = held < 1.6; if (!hold) held = 0; } else if (full) { atk = true; hold = true; held = DT; } }
    const pressed: any = { tool: i % 2 === 0, attack: atk };
    g.update(DT, { state: { x: 0, y: 0 }, consume: (q: string) => { if (pressed[q]) { pressed[q] = false; return true; } return false; }, held: (q: string) => q === 'attack' && hold, reset() {} }, t); t += DT * 1000;
    for (const e of g.enemies) { e.x = spots[Number(e.id.slice(3))][0]; e.y = spots[Number(e.id.slice(3))][1]; e.dead = false; }
  }
  const lost = g.enemies.reduce((n: number, e: any) => n + (1e12 - e.hp), 0);
  assert.ok(Number.isFinite(lost) && lost > 0); return { dps: lost / secs, charged: g.ascetic?.charged || 0, pops: g.ascetic?.popDealt || 0 };
}
const pct = (a: number, b: number) => `${a >= b ? '+' : ''}${((a / b - 1) * 100).toFixed(1)}%`;

test('the DPS table (Tim\'s build, L30 and L60, one foe and a pack): Wave mode, riding, tap Pops, full charges; a full charge worth its wind-up, never dominating', (t) => {
  for (const lvl of [30, 60]) for (const pack of [false, true]) {
    const wave = dps({ lvl, pack, strat: 'wave' }).dps, ride = dps({ lvl, pack, strat: 'ride' }).dps, tap = dps({ lvl, pack, strat: 'tap' }).dps, F = dps({ lvl, pack, strat: 'full' }), full = F.dps;
    t.diagnostic(`L${lvl} ${pack ? 'pack' : 'one foe'}: Wave mode ${Math.round(wave)} | Smite mode: ride ${Math.round(ride)} (${pct(ride, wave)}), tap ${Math.round(tap)} (${pct(tap, ride)} on riding), full charge ${Math.round(full)} (${pct(full, tap)} on tapping)`);
    assert.ok(F.charged > 0, 'charged pops were made');
    assert.ok(full > tap * 1.005, `L${lvl} ${pack ? 'pack' : 'one foe'}: a full charge is worth its wind-up (${pct(full, tap)})`);
    assert.ok(full < tap * 1.12 && full < ride * 1.15, `L${lvl} ${pack ? 'pack' : 'one foe'}: never dominating (${pct(full, tap)} on tapping, ${pct(full, ride)} on riding)`);
  }
});

test('the DPS table: a few glyph loadouts in the Headdress\'s third socket, in Wave mode and in Smite mode (full charges), L60 one foe', (t) => {
  const wave0 = dps({ lvl: 60, pack: false, strat: 'wave' }).dps, smite0 = dps({ lvl: 60, pack: false, strat: 'full' }).dps;
  for (const gl of ['ignite', 'brimming', 'still']) {
    const w = dps({ lvl: 60, pack: false, strat: 'wave', glyphs: ['echo', 'echo', gl] }).dps, sm = dps({ lvl: 60, pack: false, strat: 'full', glyphs: ['echo', 'echo', gl] }).dps;
    t.diagnostic(`L60 one foe, Echo Echo ${gl}: Wave mode ${Math.round(w)} (${pct(w, wave0)}), Smite mode ${Math.round(sm)} (${pct(sm, smite0)})`);
    assert.ok(w >= wave0 * .98 && w <= wave0 * 1.12 && sm >= smite0 * .98 && sm <= smite0 * 1.12, `${gl}: modest (${pct(w, wave0)} / ${pct(sm, smite0)})`);
  }
});
