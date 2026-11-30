// Tesseract refinement (Tim, 2026-11-30: "Not levelling the Tesseracts. I mean refining them by rerolling specific attributes, so
// they get stronger, paid in Divine Viscera"). The Wayfarer picks one line of a Tesseract glyph they carry and has it cut again,
// by the rules that cut the glyph (tesseracts.ts rerollTesseractLine: its grade or tier, its class's pools, its cost count kept
// inside its range, never an effect it already holds), for Divine Viscera (save.skylands.viscera). At Sela's Sphere Forge, at any
// town smith, and at a Pentagon's Transit dais once its free reroll is spent (game.ts pentagonDais).
//
// The price (TESSERACT_REFINE) rises with each refinement of the same glyph: `base` + `step` for every refinement it has had, at
// most `cap`. The count is kept on the glyph (`refines`, additive at schema 14, normalised by tesseracts.ts ensureTesseracts).
// Each cut is a hash of the seed, the glyph, its refinement count and the line (`stream`): a reload from before a refinement gives
// the same line for the same choice, so reloading never fishes for a better roll; the next roll on a glyph moves only when a
// refinement is paid for.
import { TESSERACTS, ensureTesseracts, rerollTesseractLine, tesseractLine } from "./tesseracts.ts";

export const TESSERACT_REFINE = Object.freeze({ base: 3, step: 1, cap: 10, stream: "tesseract-refine:v1" });

// How many times glyph `g` has been refined (a clean whole number).
export const refinesOf = (g) => Math.max(0, Math.floor(Number(g?.refines) || 0));
// What the next refinement of glyph `g` costs, in Divine Viscera.
export const refinePrice = (g) => Math.min(TESSERACT_REFINE.cap, TESSERACT_REFINE.base + TESSERACT_REFINE.step * refinesOf(g));
export const visceraNow = (save) => Math.max(0, Math.floor(Number(save?.skylands?.viscera) || 0));
// Tim (2026-11-30, his answer): a refinement never makes a line weaker. The cut is rolled as above; if it is not stronger than the
// line it would replace, the line holds (the price is paid and the count still rises, so the next roll is a new one). Lines are
// compared by normalised strength, since a cut may change a line's effect or turn a cost into a bonus: any bonus is stronger
// than any cost; between bonuses the larger share of its effect's top bonus (`good[1]`) is stronger; between costs the smaller
// share of its effect's top cost (its curse's top where it has one, else its cost's) is stronger.
export function lineStrength(l) {
  const E = TESSERACTS.effects[l?.k], v = Math.abs(Number(l?.v) || 0); if (!E) return -Infinity;
  if (!l.bad) { const top = E.good?.[1] || v || 1; return 1 + v / top; }
  const top = E.curse?.[1] || E.bad?.[1] || E.bad3?.[1] || v || 1; return -v / top;
}
// The price in words (the dais, the Forge and the smiths say it).
export const REFINE_WORDS = `a line can be refined for Divine Viscera: ${TESSERACT_REFINE.base}, and ${TESSERACT_REFINE.step} more for each refinement that glyph has had, never more than ${TESSERACT_REFINE.cap}.`;
// The reroll source of glyph `g`'s next refinement of line `i` (pure).
export const refineSource = (g, i) => `${TESSERACT_REFINE.stream}:${g?.uid}:${refinesOf(g)}:${i}`;

// What the refine screens show for each glyph carried: its lines as they read now, the price of its next refinement and the
// Divine Viscera held. Set glyphs first, then the newest; `list` at most.
export function refineView(save, list = 12) {
  ensureTesseracts(save); const T = save.tesseracts, set = T.slots.filter(Boolean), held = visceraNow(save);
  const glyphs = [...T.owned].sort((a, b) => (set.includes(b.uid) ? 1 : 0) - (set.includes(a.uid) ? 1 : 0) || Number(String(b.uid).slice(1)) - Number(String(a.uid).slice(1))).slice(0, list);
  return { held, glyphs: glyphs.map((g) => ({ uid: g.uid, name: g.name, set: set.includes(g.uid), refines: refinesOf(g), price: refinePrice(g), afford: held >= refinePrice(g), lines: g.lines.map((l, i) => ({ i, text: tesseractLine(l), bad: !!l.bad })) })) };
}

// Refine line `i` of the glyph `uid`. Returns { ok, message, before, after, cost, held, refines } (before/after: the line's text).
export function refineTesseract(save, uid, i) {
  ensureTesseracts(save); const g = save.tesseracts.owned.find((q) => q.uid === uid), n = Math.floor(Number(i));
  if (!g) return { ok: false, message: "You do not carry that Tesseract glyph." };
  if (!Number.isInteger(n) || !g.lines?.[n]) return { ok: false, message: "That glyph has no such line." };
  const cost = refinePrice(g), have = visceraNow(save);
  if (have < cost) return { ok: false, cost, held: have, message: `Refining a line of ${g.name} takes ${cost} Divine Viscera (you hold ${have}).` };
  const line = rerollTesseractLine(save.seed, refineSource(g, n), g, n);
  if (!line) return { ok: false, cost, held: have, message: `That line of ${g.name} cannot be cut any other way.` };
  const before = tesseractLine(g.lines[n]), rolled = tesseractLine(line), improved = lineStrength(line) > lineStrength(g.lines[n]);
  if (improved) g.lines[n] = line; g.refines = refinesOf(g) + 1; save.skylands.viscera = have - cost;
  const after = tesseractLine(g.lines[n]), left = `${cost} Divine Viscera; ${visceraNow(save)} left`;
  return { ok: true, improved, cost, held: visceraNow(save), refines: g.refines, before, after, rolled,
    message: improved ? `${g.name} refined: ${before} improved to ${after} (${left}).` : `${g.name}: ${before} held (rolled ${rolled}) (${left}).` };
}
