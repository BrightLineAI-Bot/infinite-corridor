// Shared arena for the Greatbow tests (greatbow.ts): the gourd's flat floor and still foes, the Greatbow in hand.
import { greatbowItem } from '../src/greatbow-find.ts';
import { arena as floor, frame, run, foe, DT } from './gourd-helpers.ts';
export { frame, run, foe, DT };
export function bow(s: any, awakened = false, tier = 'rare') { return { ...greatbowItem(s, false), power: 10, tier, ...(awakened ? { awakened: { resonance: 'wildfire', version: 1 } } : {}) }; }
export function arena(o: any = {}) {
  const r: any = floor(o), old = r.s.equipment.primary; r.s.equipment.primary = { ...bow(r.s, !!o.awakened, o.tier || 'rare'), ...(old.sockets ? { sockets: old.sockets } : {}) }; r.g.player.attackReadyAt = 0; // glyphs socketed on the floor's weapon carry over
  return r;
}
// A press then a hold of `ms`, then a release frame.
export function hold(g: any, clock: any, ms: number, o: any = {}) { frame(g, clock, 'attack', 'attack', o); run(g, clock, ms, 'attack', o); frame(g, clock, null, null, o); }
export const lost = (g: any) => g.enemies.reduce((n: number, e: any) => n + (e.maxHp - e.hp), 0);
