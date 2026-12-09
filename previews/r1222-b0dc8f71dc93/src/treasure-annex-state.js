// Treasure annexes: the data table and the save record (treasure-annex.ts holds the rules). No imports, so the save's
// normalisation (types.ts freshSave, migrateSave) never pulls the rules' module graph in ahead of its time.
export const TREASURE_ANNEX = Object.freeze({
  version: 1,
  stream: 'treasure-annex:v1',
  // the roll per eligible crossing: base, plus step for each eligible crossing since the last annex that held none, at most cap
  rate: Object.freeze({ base: .05, step: .025, cap: .4 }),
  // the approaches: seeded by weight; `approach` is how many rows deep the approach is
  types: Object.freeze({ lamps: Object.freeze({ weight: 1, approach: 3 }), walkway: Object.freeze({ weight: 1, approach: 5 }), maze: Object.freeze({ weight: 1, approach: 5 }) }),
  half: 2, // the annex's inside is 2 * half + 1 wide; its walls one more on each side
  shrine: 4, // the shrine room's rows
  site: Object.freeze({ depthShare: .35 }), // the threshold lies at least this share of the crossing's deepest walk from the entry
  trigger: Object.freeze({ reach: 3 }), // the annex wakes when the Wayfarer comes within this many tiles (Chebyshev) of its threshold
  sill: Object.freeze({ reach: 2 }), // the crossing's own floor this near the threshold turns to worn shrine stone
  lamps: 3,
  styles: Object.freeze(['ember', 'verdigris', 'moonstone']),
  names: Object.freeze({ ember: 'Ember-kept shrine', verdigris: 'Verdigris shrine', moonstone: 'Moonstone shrine' }),
  messages: Object.freeze({
    wake: 'The wall gives, and something older shows through.',
    lit: (n, of) => `The lamp takes the flame (${n} of ${of}).`,
    gutter: 'The flames gutter. Begin again.',
    open: 'The last lamp catches. The gate lets go of its seal.',
    already: 'The lamp is already lit.',
    sealed: 'The gate holds. The lamps are not yet lit in their order.',
    claimed: 'The altar is bare. What it kept is yours.',
    full: 'Your pack is full: make room to take what the altar keeps.',
  }),
  journal: 'Shrines',
});
// Turning crossings (Tim, 2026-12-09: "there can also be dungeons that slowly turn into treasure annexes as you traverse them"): a
// rarer kind of annex crossing. Nothing announces it; it starts as an ordinary crossing and, as the Wayfarer goes deeper, the
// ground she has walked turns, a tile at a time, behind and around her, never ahead: first gold flecks in the floor and a warm
// light, then gilt seams in the walls, lit lanterns and the Watcher's sigil in the floor, then the paving all shrine gold; at the
// far end the shrine wakes behind its coffin door, as an annex does. Presentation and a progress count only: no tile's kind or
// walkability changes until the shrine wakes, and the treasure is the annex's, given once.
// `rate`: the flat roll per eligible crossing first generated from this version on (pinned `turningAnnex`; never with an annex).
// About half the rolls find room for the shrine that deep in, so as played about one crossing in 30 turns.
// `depthShare`: the shrine's threshold lies at least this share of the crossing's deepest walk in. `stages`: the shares of the
// threshold's walking depth at which each stage begins (flecks, seams, gold). A tile takes a stage once the Wayfarer's deepest
// reach (walking steps from the entry) has passed the stage's start plus its own `stagger` (0 to stagger steps, seeded per tile),
// and only once it lies behind her by at least `lag` (1 to 1 + lag steps): so a stage spreads over a few steps of walking, tile by
// tile, behind her. A tile that turns shimmers (`shimmer`: a fixed pool, `ms` long, looked for within `radius`; none under
// reduced motion). At most `lanterns` lanterns and `sigils` floor sigils, seeded on the way in (`lanternGap` apart at least).
export const TURNING = Object.freeze({
  version: 1, stream: 'turning-annex:v1', rate: 1 / 12, depthShare: .7,
  stages: Object.freeze([.18, .42, .66]), stagger: 8, lag: 3,
  shimmer: Object.freeze({ pool: 24, ms: 900, radius: 9 }),
  lanterns: 6, lanternGap: 5, sigils: 4, flecks: 3,
});
// The waking's bloom: drawn from a fixed pool at the threshold (`motes` and `rings`), `ms` long; under reduced motion one glow, `quietMs`.
export const BLOOM = Object.freeze({ ms: 1600, quietMs: 800, motes: 18, rings: 2, radius: 3.2 });
// A turning crossing's tile hash (0 to 1, two independent halves: `which` 0 or 1), seeded by the plan's salt. Pure integer arithmetic.
export function turningHash(i, salt, which = 0) { let h = Math.imul((i | 0) ^ (salt | 0), 0x9e3779b1); h ^= h >>> 15; h = Math.imul(h, which ? 0x85ebca6b : 0xc2b2ae35); h ^= h >>> 13; return (h >>> 0) / 4294967296; }
// The stage a turning crossing's floor tile shows (0 as generated, 1 flecks, 2 seams, 3 gold): `di` its walking steps from the
// entry (negative: not walked ground), `reach` the Wayfarer's deepest, `depth` the threshold's. Only behind her; staggered per tile.
export function turningLevel(di, i, reach, depth, salt) {
  if (!(di >= 0) || !(reach > 0) || !(depth > 0)) return 0;
  const T = TURNING; if (reach - di < 1 + Math.floor(turningHash(i, salt, 0) * (T.lag + 1))) return 0;
  const late = turningHash(i, salt, 1) * T.stagger; let level = 0;
  for (let k = 0; k < T.stages.length; k++) if (reach >= T.stages[k] * depth + late) level = k + 1;
  return level;
}
export const ANNEX_STAGES = Object.freeze(['sealed', 'woken', 'open', 'claimed']);
const plain = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
// ---------------------------------------------------------------- the save (schema 14, additive)
// save.treasureAnnexes = { v: 1, sites: { [crossingId]: { stage, lit, wokeAt, gave, reach } } }; unknown fields are kept. `reach`
// (turning crossings only): the deepest the Wayfarer has walked, in steps from the entry.
export function ensureTreasureAnnexes(save) {
  if (!save || typeof save !== 'object') return null;
  const r = plain(save.treasureAnnexes) ? save.treasureAnnexes : (save.treasureAnnexes = {});
  r.v = 1; if (!plain(r.sites)) r.sites = {};
  for (const [k, site] of Object.entries(r.sites)) {
    if (!plain(site)) { delete r.sites[k]; continue; }
    if (!ANNEX_STAGES.includes(site.stage)) site.stage = 'sealed';
    site.lit = Array.isArray(site.lit) ? site.lit.filter((q) => typeof q === 'string').slice(0, TREASURE_ANNEX.lamps) : [];
    if (site.wokeAt !== undefined && !Number.isFinite(Number(site.wokeAt))) delete site.wokeAt;
    if (site.reach !== undefined) { const n = Math.floor(Number(site.reach)); if (Number.isFinite(n) && n >= 0) site.reach = n; else delete site.reach; } // turning crossings: the deepest reach, in steps
  }
  return r;
}
export const annexSite = (save, id) => { const r = plain(save?.treasureAnnexes) && plain(save.treasureAnnexes.sites) ? save.treasureAnnexes : ensureTreasureAnnexes(save); return r ? (r.sites[id] ||= { stage: 'sealed', lit: [] }) : null; };

