// The Bender's Gourd's balance (Tim, 2026-12-08: the approved spec). Measured on the real Game as tests/focus-damage.test.ts
// measures the staff: a Wayfarer at level 15 with every point in Focus, the same relic gear on both weapons, 30 fps.
// - Taps: the gourd's fists deal 1.0-1.05 of the Quandrix Staff's taps against a held world beast.
// - The vortex on a single foe (the hold from the press to the clap, its fist, ticks and clap) deals at most .85 of the gourd's taps
//   over the same time: the vortex is for packs (pulling and Soaking), never a single-target upgrade.
// The table is printed; every share lives in benders-gourd.ts BENDERS_GOURD.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game, regionalScale, characterStats } from '../src/game.ts';
import { regionalThreat, APERTURE_THRESHOLDS } from '../src/world.ts';
import { normalizeItemUpgrade } from '../src/items.ts';
import { normalizeSockets } from '../src/glyphs.ts';
import { createCombatant } from '../src/combat.ts';
import { BENDERS_GOURD } from '../src/benders-gourd.ts';

const DT = 1 / 30;
const weapon = (name: string, property: string) => normalizeItemUpgrade(normalizeSockets({ id: `primary-${name.length}0915`, name, slot: 'primary', power: 30, basePower: 24, upgradeRank: 6, property, tier: 'relic', affixes: [{ id: 'attack', value: 3 }] }));
const STAFF = () => weapon('Quandrix Staff', 'arcane'), GOURD = () => weapon("Bender's Gourd", 'tide');
// `script(i)` -> { tap, held } for frame i. `pack`: five ordinary foes instead of the held world beast.
function measure(primary: any, secs: number, script: (i: number) => { tap: boolean; held: boolean }, pack = false, setup: (g: any) => void = () => {}) {
  const s: any = freshSave(); s.seed = 'GOURD-BALANCE'; s.level = 15; s.stats.Focus = 15; s.weaponLevel = 6; s.perception.aperture = APERTURE_THRESHOLDS[16];
  s.maxHp = characterStats(s).maxHp; s.hp = s.maxHp; s.equipment.primary = primary; s.activeWeaponSlot = 'primary';
  const g: any = new Game(s, 0); g.rx = 40; g.ry = 0; g.loadArea('overworld'); g.setPaused(false, 0); g.enemies = []; g.projectiles = [];
  for (const t of g.map.tiles) if (Math.abs(t.x - 16) < 9 && Math.abs(t.y - 15) < 6) Object.assign(t, { blocked: false, kind: 'grass', structure: null, environment: null, elev: 0 });
  const p = g.player, big = 1e12, at: [number, number][] = [];
  if (pack) for (let i = 0; i < 5; i++) { const e = Object.assign(createCombatant('ashling', 17.4 + (i % 2) * .5, 14 + i * .5), { id: `pack${i}`, hp: big, maxHp: big, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [] }); g.enemies.push(e); at.push([e.x, e.y]); }
  else { const e = g.createEnemyFromSpawn({ id: 'world-beast:spinoRex:0', kind: 'spinoRex', x: 17.2, y: 15, boss: true, worldBeast: 'spinoRex', traits: [] }, 'overworld'); regionalScale(e, regionalThreat(40, 0)); e.hp = e.maxHp = big; e.aggro = true; g.enemies.push(e); at.push([e.x, e.y]); }
  setup(g); let now = 1000; const frames = Math.round(secs / DT);
  for (let i = 0; i < frames; i++) {
    let { tap, held } = script(i);
    g.enemies.forEach((e: any, k: number) => { e.sweepFreeze = { build: 0, left: 30, hold: 30, guard: 0, tier: 0, idle: 0, calm: 0, fill: 0 }; e.x = at[k][0]; e.y = at[k][1]; });
    g.update(DT, { state: { x: 0, y: 0 }, consume: (k: string) => (k === 'attack' && tap ? !(tap = false) : false), held: (k: string) => k === 'attack' && held, aimDrag: () => null }, now += DT * 1000);
    p.x = 15; p.y = 15; p.hp = s.maxHp; s.lastAim = { x: 1, y: 0 }; p.facing = 'right';
  }
  return g.enemies.reduce((n: number, e: any) => n + (big - e.hp), 0) / secs;
}
const taps = (i: number) => ({ tap: i % 3 === 0, held: false });
// The vortex, held from the press into the clap's perfect band and let go, then left alone until its cooldown is over.
const C = BENDERS_GOURD.clap, holdS = BENDERS_GOURD.hold.grace + BENDERS_GOURD.tiers.full + (C.perfect[0] + C.perfect[1]) / 2 + DT;
const vortexOnce = (i: number) => ({ tap: i === 0, held: i * DT < holdS });
// The Tide Fist at the top of its band, again and again (the vortex on cooldown caps the charge there).
const tideLoop = (cycle: number) => (i: number) => { const k = i % cycle; return { tap: k === 0, held: k * DT < cycle * DT - 2 * DT }; };

test('the gourd\'s balance against the Quandrix Staff at level 15 (a printed table)', () => {
  const staffTaps = measure(STAFF(), 6, taps), gourdTaps = measure(GOURD(), 6, taps);
  const staffPack = measure(STAFF(), 6, taps, true), gourdPack = measure(GOURD(), 6, taps, true);
  const window = holdS + .1, vortex = measure(GOURD(), window, vortexOnce), vortexPack = measure(GOURD(), window, vortexOnce, true);
  const T = BENDERS_GOURD.tiers, tideCycle = Math.round((BENDERS_GOURD.hold.grace + T.full - .02) / DT) + 2;
  const tide = measure(GOURD(), 6, tideLoop(tideCycle), false, (g) => { g.gourdVortexReadyAt = 1e12; }); // the vortex on cooldown: every hold is a Tide Fist at the band's top
  const rows = [
    ['Quandrix Staff taps, world beast', staffTaps, 1], ["Bender's Gourd taps, world beast", gourdTaps, gourdTaps / staffTaps],
    ['Quandrix Staff taps, pack of five', staffPack, 1], ["Bender's Gourd taps, pack of five", gourdPack, gourdPack / staffPack],
    ['Gourd vortex (press to perfect clap), single foe', vortex, vortex / gourdTaps], ['Gourd vortex, pack of five', vortexPack, vortexPack / gourdTaps],
    ['Gourd held Tide Fists (band top, again and again), single foe', tide, tide / gourdTaps],
  ];
  console.log(`\n${'measure'.padEnd(56)} ${'dmg/s'.padStart(10)}  ratio\n${rows.map(([n, v, r]) => `${String(n).padEnd(56)} ${Number(v).toFixed(1).padStart(10)}  ${Number(r).toFixed(3)}`).join('\n')}`);
  for (const [, v] of rows) assert.ok(Number.isFinite(v as number) && (v as number) > 0, `every row lands: ${rows.join(' | ')}`);
  const tapRatio = gourdTaps / staffTaps;
  assert.ok(tapRatio >= 1.0 && tapRatio <= 1.05, `gourd taps are 1.0-1.05 of the staff's taps (${tapRatio.toFixed(3)})`);
  assert.ok(vortex / gourdTaps <= .85, `the vortex on a single foe is at most .85 of the gourd's taps (${(vortex / gourdTaps).toFixed(3)})`);
  assert.ok(tide / gourdTaps <= 1, `held Tide Fists never beat the taps on a single foe (${(tide / gourdTaps).toFixed(3)})`);
});
