// Cripple damage (Tim's Cripple kit, 2026-11-29): a damage type of its own, a stacking damage over time on foes, the
// necromancy-flavoured sibling of a burn or a poison. Each stack deals `perStack` damage every `tick` seconds; more stacks deal
// more. Stacks build to a cap by the foe's class; every application refreshes the duration of all of them, and when the
// duration runs out every stack falls at once. The Wayfarer is never crippled (`player` false): only foes carry it.
//
// The record lives on the foe (e.cripple = { v, n, left, t, power, cls, owed }), so it is saved with the area's foes and comes
// back on exact resume as any other foe field does (game.ts snapshotArea / the restore merge). Everything counts down by the
// update's dt, so a pause or a background stops it exactly. One small object per crippled foe, reused while it lives; nothing
// is allocated per frame, and a foe's stacks never pass its cap.
//
// The API (game.ts wires it: crippleFoe, the tick in tickGlyphs, the numbers in trackDamageNumbers, the icon in renderer.ts
// drawGlyphStatus). Later sources (the Driver's Whip, its Cripple clones, Breach the Multiverse, the Plague Mines' gas) call
// game.crippleFoe(e, n, power) and read crippleStacks(e); they never touch the record.
//   crippleStrength(bonus)          damage per stack per tick from the source's Finesse bonus (game.ts scaledBonus "stamina")
//   applyCripple(e, n, power, cls)  adds n stacks (to the cap of cls), refreshes the duration, keeps the stronger strength
//   crippleStacks(e)                stacks the foe carries now (0 when none)
//   tickCripple(e, dt, scale)       runs the clock; returns the whole damage due this frame (the caller lands it)
//   clearCripple(e)                 drops every stack
// This module imports nothing, so anything can import it.

export const CRIPPLE = Object.freeze({
  v: 1,
  name: "Cripple",
  tick: .5, // seconds between ticks
  // Damage per stack per tick: `base` + `finesse` × the source's Finesse bonus (the bonus a Finesse tool adds to each hit).
  perStack: Object.freeze({ base: .8, finesse: .06 }),
  duration: 5, // seconds; every application refreshes it for all the stacks; at 0 they all fall
  // By the foe's class (monster-pack.ts staggerClass: bosses, world beasts, guardians and Revenants are "boss"; elites "elite").
  stacks: Object.freeze({ ordinary: 10, elite: 8, boss: 10 }), // the most stacks a foe carries (Tim 2026-11-29: full strength on bosses; elites a little less)
  share: Object.freeze({ ordinary: 1, elite: .85, boss: 1 }), // the share of each tick that lands
  player: false, // the Wayfarer cannot be crippled (only foes, for now)
  maxPower: 1e4, // a bound on a saved strength
  // The look: its own colours, numbers and status icon (renderer.ts drawGlyphStatus, drawDamageNumbers).
  colors: Object.freeze({ glow: "#a6ec5c", deep: "#4b1d73", mid: "#7b3bb0", number: "#b9f56e", stroke: "#2c0c45" }),
});

const num = (v, lo, hi, d = 0) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };
// "ordinary", "elite" or "boss" from a staggerClass reading (a Revenant counts as a boss).
export const crippleTier = (cls) => (cls === "elite" ? "elite" : cls === "boss" || cls === "revenant" ? "boss" : "ordinary");
export const crippleCap = (cls) => CRIPPLE.stacks[crippleTier(cls)];
export const crippleStrength = (bonus) => Math.max(0, CRIPPLE.perStack.base + CRIPPLE.perStack.finesse * Math.max(0, Number(bonus) || 0));
// Whether `e` can carry Cripple at all: a live foe, never the Wayfarer.
export const crippleCanTake = (e) => !!e && !e.dead && !(Number(e.hp) <= 0) && (CRIPPLE.player || !e.isPlayer);

// A saved or odd record made sound (null when it holds nothing). Kept fields: v, n, left, t, power, cls, owed.
export function normalizeCripple(r) {
  if (!r || typeof r !== "object") return null;
  const cls = crippleTier(r.cls), n = Math.floor(num(r.n, 0, CRIPPLE.stacks[cls])), left = num(r.left, 0, CRIPPLE.duration);
  if (!(n > 0) || !(left > 0)) return null;
  r.v = CRIPPLE.v; r.cls = cls; r.n = n; r.left = left; r.t = num(r.t, 0, CRIPPLE.tick, CRIPPLE.tick); r.power = num(r.power, 0, CRIPPLE.maxPower); r.owed = num(r.owed, 0, 1);
  return r;
}
export function crippleStacks(e) { const r = e?.cripple; return r && r.left > 0 && r.n > 0 ? Math.floor(r.n) : 0; }
export function clearCripple(e) { if (e && e.cripple) { delete e.cripple; e._crippleDealt = 0; } }

// Adds `n` stacks of strength `power` to `e` (of staggerClass `cls`). Returns the stacks it carries after (0: it cannot take any).
export function applyCripple(e, n = 1, power = 0, cls = null) {
  if (!crippleCanTake(e)) return 0;
  const add = Math.floor(num(n, 0, 99)); if (!(add > 0)) return crippleStacks(e);
  const tier = crippleTier(cls), cap = CRIPPLE.stacks[tier], p = num(power, 0, CRIPPLE.maxPower);
  let r = e.cripple && typeof e.cripple === "object" ? normalizeCripple(e.cripple) : null;
  if (!r) r = e.cripple = { v: CRIPPLE.v, n: 0, left: 0, t: CRIPPLE.tick, power: 0, cls: tier, owed: 0 }; // the first stack waits a full tick
  r.cls = tier; r.n = Math.min(cap, r.n + add); r.left = CRIPPLE.duration; r.power = Math.max(r.power, p);
  return r.n;
}
// Runs `e`'s Cripple by dt seconds. `scale`: the caller's multiple on each tick (the Wayfarer's damage scale, a foe's own
// vulnerability). Returns the whole damage due now (0 most frames); fractions carry to the next tick. Ends the record when the
// duration runs out.
export function tickCripple(e, dt, scale = 1) {
  const r = e?.cripple; if (!r) return 0;
  if (e.dead || !(r.n > 0) || !(r.left > 0) || !Number.isFinite(r.left) || !Number.isFinite(r.t)) { clearCripple(e); return 0; }
  const step = num(dt, 0, 1);
  r.t -= step; let due = 0, guard = 0;
  while (r.t <= 0 && guard++ < 4) { r.t += CRIPPLE.tick; due += r.n * r.power * CRIPPLE.share[crippleTier(r.cls)] * num(scale, 0, 100, 1); }
  if (r.t <= 0) r.t = CRIPPLE.tick;
  r.left -= step;
  let whole = 0;
  if (due > 0) { r.owed = (Number(r.owed) || 0) + due; whole = Math.floor(r.owed); r.owed -= whole; }
  if (!(r.left > 0)) clearCripple(e);
  return whole;
}
// Cripple damage per second on a foe carrying `n` stacks of strength `power` (class `cls`), before the caller's scale.
export const crippleDps = (n, power, cls = null) => Math.min(Math.max(0, Math.floor(Number(n) || 0)), crippleCap(cls)) * Math.max(0, Number(power) || 0) * CRIPPLE.share[crippleTier(cls)] / CRIPPLE.tick;
