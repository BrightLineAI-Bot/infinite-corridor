// Tesseract refinement (Tim, 2026-11-30: "Not levelling the Tesseracts. I mean refining them by rerolling specific attributes, so
// they get stronger, paid in Divine Viscera"). The Wayfarer picks one line of a Tesseract glyph they carry and has its value rolled
// again inside its own effect's range, keeping the better (below: refineRange), for Divine Viscera (save.skylands.viscera). At Sela's Sphere Forge, at any
// town smith, and at a Pentagon's Transit dais once its free reroll is spent (game.ts pentagonDais).
//
// The price (TESSERACT_REFINE) rises with each refinement of the same glyph: `base` + `step` for every refinement it has had, at
// most `cap`. The count is kept on the glyph (`refines`, additive at schema 14, normalised by tesseracts.ts ensureTesseracts).
// Each cut is a hash of the seed, the glyph, its refinement count and the line (`stream`): a reload from before a refinement gives
// the same line for the same choice, so reloading never fishes for a better roll; the next roll on a glyph moves only when a
// refinement is paid for.
import { hashSeed } from "./random.js?v=r1257-fd86d9a96368";
import { TESSERACTS, ensureTesseracts, tesseractLine } from "./tesseracts.js?v=r1257-fd86d9a96368";

export const TESSERACT_REFINE = Object.freeze({ base: 3, step: 1, cap: 10, stream: "tesseract-refine:v1" });

// How many times glyph `g` has been refined (a clean whole number).
export const refinesOf = (g) => Math.max(0, Math.floor(Number(g?.refines) || 0));
// What the next refinement of glyph `g` costs, in Divine Viscera.
export const refinePrice = (g) => Math.min(TESSERACT_REFINE.cap, TESSERACT_REFINE.base + TESSERACT_REFINE.step * refinesOf(g));
export const visceraNow = (save) => Math.max(0, Math.floor(Number(save?.skylands?.viscera) || 0));
// Tim (2026-11-30, his answers: "refining them by rerolling specific attributes so they get stronger"; a refinement never makes a
// line weaker, and a swap such as move speed to attack speed reads wrong). A refinement keeps the line's effect and whether it is a
// bonus or a cost, and rolls only its value, evenly inside that effect's range (`refineRange`): a bonus in its `good` range, a cost
// in the range it was cut from (`bad3`, `bad` or a top tier's `curse`, whichever holds it). The better of the two is kept: for a
// bonus the higher, for a cost the smaller. A line already at its best (a bonus at or past the top of its range, a cost at or under
// the bottom of its own) cannot be refined: the refinement is refused and nothing is paid.
export function refineRange(l) {
  const E = TESSERACTS.effects[l?.k], v = Math.abs(Number(l?.v) || 0); if (!E) return null;
  if (!l.bad) return E.good ? { lo: E.good[0], hi: E.good[1], best: E.good[1], bonus: true } : null;
  const pools = [E.bad3, E.bad, E.curse].filter(Boolean); if (!pools.length) return null;
  const home = pools.find(([lo, hi]) => v >= lo - 1e-9 && v <= hi + 1e-9) || pools.filter(([lo]) => lo <= v).sort((p, q) => q[0] - p[0])[0] || pools[0];
  return { lo: home[0], hi: Math.max(home[1], v), best: home[0], bonus: false };
}
export function atBest(l) { const R = refineRange(l), v = Math.abs(Number(l?.v) || 0); return !R || (R.bonus ? v >= R.best - 1e-9 : v <= R.best + 1e-9); }
// The value glyph `g`'s next refinement of line `i` rolls (pure: the seed and the source decide it).
export function refineRoll(seed, source, l) { const R = refineRange(l); if (!R) return null; const u = (hashSeed(`${seed}:${source}`) % 10000) / 10000; return Math.round((R.lo + (R.hi - R.lo) * u) * 1000) / 1000; }
// The price in words (the dais, the Forge and the smiths say it).
export const REFINE_WORDS = `a line can be refined for Divine Viscera: ${TESSERACT_REFINE.base}, and ${TESSERACT_REFINE.step} more for each refinement that glyph has had, never more than ${TESSERACT_REFINE.cap}.`;
// The reroll source of glyph `g`'s next refinement of line `i` (pure).
export const refineSource = (g, i) => `${TESSERACT_REFINE.stream}:${g?.uid}:${refinesOf(g)}:${i}`;

// What the refine screens show for each glyph carried: its lines as they read now, the price of its next refinement and the
// Divine Viscera held. Set glyphs first, then the newest; `list` at most.
export function refineView(save, list = 12) {
  ensureTesseracts(save); const T = save.tesseracts, set = T.slots.filter(Boolean), held = visceraNow(save);
  const glyphs = [...T.owned].sort((a, b) => (set.includes(b.uid) ? 1 : 0) - (set.includes(a.uid) ? 1 : 0) || Number(String(b.uid).slice(1)) - Number(String(a.uid).slice(1))).slice(0, list);
  return { held, glyphs: glyphs.map((g) => ({ uid: g.uid, name: g.name, set: set.includes(g.uid), refines: refinesOf(g), price: refinePrice(g), afford: held >= refinePrice(g), lines: g.lines.map((l, i) => ({ i, text: tesseractLine(l), bad: !!l.bad, best: atBest(l) })) })) };
}

// Refine line `i` of the glyph `uid`. Returns { ok, message, before, after, cost, held, refines } (before/after: the line's text).
export function refineTesseract(save, uid, i) {
  ensureTesseracts(save); const g = save.tesseracts.owned.find((q) => q.uid === uid), n = Math.floor(Number(i));
  if (!g) return { ok: false, message: "You do not carry that Tesseract glyph." };
  if (!Number.isInteger(n) || !g.lines?.[n]) return { ok: false, message: "That glyph has no such line." };
  const cost = refinePrice(g), have = visceraNow(save);
  if (have < cost) return { ok: false, cost, held: have, message: `Refining a line of ${g.name} takes ${cost} Divine Viscera (you hold ${have}).` };
  const was = g.lines[n], before = tesseractLine(was);
  if (atBest(was)) return { ok: false, atBest: true, cost, held: have, message: `${before} on ${g.name} is at its best: refining it cannot raise it.` };
  const v = refineRoll(save.seed, refineSource(g, n), was), cur = Math.abs(Number(was.v) || 0), improved = was.bad ? v < cur : v > cur, rolled = tesseractLine({ ...was, v });
  if (improved) g.lines[n] = { ...was, v }; g.refines = refinesOf(g) + 1; save.skylands.viscera = have - cost;
  const after = tesseractLine(g.lines[n]), left = `${cost} Divine Viscera; ${visceraNow(save)} left`;
  return { ok: true, improved, cost, held: visceraNow(save), refines: g.refines, before, after, rolled,
    message: improved ? `${g.name} refined: ${before} improved to ${after} (${left}).` : `${g.name}: ${before} held (rolled ${rolled}) (${left}).` };
}
