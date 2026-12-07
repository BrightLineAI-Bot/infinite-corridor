// Shared arena for the Nunchaku tests (tool-nunchaku.ts): a flat floor, the Iron Fists and the Nunchaku, foes that hold still.
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { nunchakuItem } from '../src/tool-nunchaku.ts';
import { normalizeSockets, socketGlyph } from '../src/glyphs.ts';
import { ensureLattice } from '../src/transit-lattice.ts';

export const DT = 1 / 60;
export function fists(power = 10, awakened = false) { return { id: 'primary-nun-fists', name: 'Iron Fists', slot: 'primary', power, property: 'brawler', tier: 'rare', affixes: [], ...(awakened ? { awakened: { resonance: 'wildfire', version: 1 } } : {}) }; }
export function arena({ withFists = true, level = 15, toolGlyphs = [] as string[], awakenedTool = false, foes = 1, foeAt = 1.2, hp = 1e9, primary = null as any } = {}) {
  const s: any = freshSave(); s.seed = 'NUNCHAKU-ARENA'; s.level = level;
  s.equipment.primary = primary || (withFists ? fists() : { id: 'primary-verge-cleaver', name: 'Verge Cleaver', slot: 'primary', power: 10, property: 'impact', tier: 'rare', affixes: [] });
  s.equipment.secondary = { ...nunchakuItem(s, false), power: 10, ...(awakenedTool ? { awakened: { resonance: 'wildfire', version: 1 } } : {}) };
  s.perception.aperture = 3255; s.farArray = { listeners: 1 }; ensureLattice(s); s.lattice.passives = [];
  if (toolGlyphs.length) { s.equipment.secondary = normalizeSockets(s.equipment.secondary); for (const [i, id] of toolGlyphs.entries()) { s.glyphs[id] = (s.glyphs[id] || 0) + 1; assert.equal(socketGlyph(s, 'tool', i, id).ok, true, `socket ${id}`); } }
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false })) };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', invulnerableUntil: 1e15 }); s.lastAim = { x: 1, y: 0 };
  g.enemies = Array.from({ length: foes }, (_, i) => Object.assign(createCombatant('ashling', 10 + foeAt, 10 + (i ? (i % 2 ? .3 : -.3) * Math.ceil(i / 2) : 0)), { id: `foe${i}`, hp, maxHp: hp, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [] }));
  return { s, g, clock: { t: 1000 } };
}
// One frame: `press` is 'attack' or 'tool' (consumed once), `held` the button(s) held.
export function frame(g: any, clock: any, press: string | null = null, held: string | null = null, pin = true) {
  let used = false; g.player.invulnerableUntil = clock.t + 1e6;
  if (pin) for (const e of g.enemies) e.speedMultiplier = 1e-6;
  g.update(DT, { state: { x: 0, y: 0 }, consume: (k: string) => k === press && !used && (used = true), held: (k: string) => k === held || (held === 'both' && (k === 'tool' || k === 'attack')) }, clock.t); clock.t += DT * 1000;
}
export const run = (g: any, clock: any, ms: number) => { const end = clock.t + ms; while (clock.t < end) frame(g, clock); };
export const lost = (g: any) => g.enemies.reduce((n: number, e: any) => n + (e.maxHp - e.hp), 0);
