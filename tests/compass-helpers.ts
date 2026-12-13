// Shared arena for the Architect's Compass tests (architects-compass.ts): the gourd's flat floor and still foes, the Compass in hand.
import { compassItem } from '../src/architects-compass-find.ts';
import { arena as floor, frame, run, foe, DT } from './gourd-helpers.ts';
export { frame, run, foe, DT };
export function compass(s: any, awakened = false, tier = 'rare') { return { ...compassItem(s, false), power: 10, tier, ...(awakened ? { awakened: { resonance: 'wildfire', version: 1 } } : {}) }; }
export function arena(o: any = {}) {
  const r: any = floor(o); r.s.equipment.primary = compass(r.s, !!o.awakened, o.tier || 'rare'); r.g.player.attackReadyAt = 0;
  return r;
}
// A press then a hold of `ms`, then a release frame.
export function hold(g: any, clock: any, ms: number, o: any = {}) { frame(g, clock, 'attack', 'attack', o); run(g, clock, ms, 'attack', o); frame(g, clock, null, null, o); }
// A tap: a press released on the next frame, then the cadence waited out.
export function tap(g: any, clock: any, wait = 500) { frame(g, clock, 'attack', 'attack'); frame(g, clock); run(g, clock, wait); }
export const lost = (g: any) => g.enemies.reduce((n: number, e: any) => n + (e.maxHp - e.hp), 0);
