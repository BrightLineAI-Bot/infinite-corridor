// Cosmetic gates (Tim, 2026-12-27: "the new monsters, their headdresses can be available whenever, but the older monsters, if we're
// making new cosmetics and headdresses... those will be available after a thousand squares"). A cosmetic may carry `gate` (a key of
// COSMETIC_GATES); cosmeticGateOpen(save, gate) says whether this journey has opened it. No gate (undefined) is always open, so every
// existing cosmetic keeps the availability it had. Cosmetics themed on the NEW bosses (the Unfolder, the Belfry, the Hoopwarden, the
// Hitchcrown, the Hinge Pair) carry none; NEW cosmetics themed on OLDER monsters carry 'far1000'.
//
// far1000: the Wayfarer has reached a town at least `ring` sections from the Ember Refuge. Read from what the save already keeps,
// nothing new is stored: save.explored (every overworld section she has stood in, "rx,ry", never forgotten) holds a section at
// least `ring` sections away in a straight line (the reading potions.ts ringReached and quests.ts use) that is a town: a hamlet's
// section (settlements.ts hamletSection, pure from the seed) or one of the old towns (settlements.ts oldTownAt). Memoised per save
// and re-read only when the number of explored sections changes; once open it stays open (explored ground is never forgotten).
// Pure: no DOM, no GL.
import { hamletSection, oldTownAt } from './settlements.js?v=r1576-4ffd8866bdf4';

export const COSMETIC_GATES = Object.freeze({
  far1000: Object.freeze({ ring: 1000, label: 'Reach a town 1000 sections from the Ember Refuge.' }),
});
const MEMO = new WeakMap();
function farTownReached(save, ring) {
  const ex = save?.explored && typeof save.explored === 'object' ? save.explored : null; if (!ex) return false;
  let n = 0; for (const _ in ex) n++;
  let byRing = MEMO.get(save); if (!byRing || byRing.ex !== ex) { byRing = { ex, at: new Map() }; MEMO.set(save, byRing); }
  const m = byRing.at.get(ring); if (m && (m.open || m.n === n)) return m.open;
  let open = false;
  for (const k in ex) { const i = k.indexOf(','); if (i < 0) continue; const rx = Number(k.slice(0, i)), ry = Number(k.slice(i + 1));
    if (!Number.isFinite(rx) || !Number.isFinite(ry) || Math.hypot(rx, ry) < ring) continue;
    if (hamletSection(save.seed, rx, ry) || oldTownAt(save.seed, rx, ry)) { open = true; break; } }
  byRing.at.set(ring, { n, open }); return open;
}
// Whether `gate` is open on this journey: true for no gate; false for an unknown one (a gate this build does not know stays shut).
export function cosmeticGateOpen(save, gate) {
  if (gate === undefined || gate === null || gate === '') return true;
  const G = Object.hasOwn(COSMETIC_GATES, gate) ? COSMETIC_GATES[gate] : null; if (!G) return false;
  return farTownReached(save, G.ring);
}
export const cosmeticGateLabel = (gate) => (gate && Object.hasOwn(COSMETIC_GATES, gate) ? COSMETIC_GATES[gate].label : '');
