// Shared arena for the Bender's Gourd tests (benders-gourd.ts): a flat floor, the gourd in hand, foes that hold still.
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { gourdItem } from '../src/benders-gourd.ts';
import { normalizeSockets, socketGlyph } from '../src/glyphs.ts';
import { ensureLattice } from '../src/transit-lattice.ts';

export const DT = 1 / 60;
export function gourd(s: any, awakened = false, tier = 'rare') { return { ...gourdItem(s, false), power: 10, tier, ...(awakened ? { awakened: { resonance: 'wildfire', version: 1 } } : {}) }; }
export function arena({ level = 15, glyphs = [] as string[], awakened = false, tier = 'rare', foes = 1, foeAt = 2.5, hp = 1e9, kind = 'ashling', passives = [] as string[] } = {}) {
  const s: any = freshSave(); s.seed = 'GOURD-ARENA'; s.level = level;
  s.equipment.primary = gourd(s, awakened, tier); s.activeWeaponSlot = 'primary';
  s.perception.aperture = 3255; s.farArray = { listeners: 1 }; ensureLattice(s); s.lattice.passives = passives.map((id) => `field:${id}`);
  if (glyphs.length) { s.equipment.primary = normalizeSockets(s.equipment.primary); for (const [i, id] of glyphs.entries()) { s.glyphs[id] = (s.glyphs[id] || 0) + 1; assert.equal(socketGlyph(s, 'melee', i, id).ok, true, `socket ${id}`); } }
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false })) };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', invulnerableUntil: 1e15 }); s.lastAim = { x: 1, y: 0 };
  g.enemies = Array.from({ length: foes }, (_, i) => foe(kind, 10 + foeAt, 10 + (i ? (i % 2 ? .6 : -.6) * Math.ceil(i / 2) : 0), `foe${i}`, hp));
  return { s, g, clock: { t: 1000 } };
}
export function foe(kind: string, x: number, y: number, id: string, hp = 1e9) {
  return Object.assign(createCombatant(kind, x, y), { id, hp, maxHp: hp, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [] });
}
// One frame at `dt`: `press` is consumed once, `held` the button held; `drag` the aim drag in pixels while held.
export function frame(g: any, clock: any, press: string | null = null, held: string | null = null, { pin = true, dt = DT, drag = null as any, move = null as any } = {}) {
  let used = false; g.player.invulnerableUntil = clock.t + 1e6;
  if (pin) for (const e of g.enemies) e.speedMultiplier = 1e-6;
  g.update(dt, { state: move || { x: 0, y: 0 }, consume: (k: string) => k === press && !used && (used = true), held: (k: string) => k === held, aimDrag: (k: string) => (k === held ? drag : null) }, clock.t); clock.t += dt * 1000;
}
export const run = (g: any, clock: any, ms: number, held: string | null = null, o: any = {}) => { const end = clock.t + ms; while (clock.t < end - 1e-6) frame(g, clock, null, held, o); };
// A press then a hold of `ms`, then a release frame.
export function hold(g: any, clock: any, ms: number, o: any = {}) { frame(g, clock, 'attack', 'attack', o); run(g, clock, ms, 'attack', o); frame(g, clock, null, null, o); }
export const lost = (g: any) => g.enemies.reduce((n: number, e: any) => n + (e.maxHp - e.hp), 0);
