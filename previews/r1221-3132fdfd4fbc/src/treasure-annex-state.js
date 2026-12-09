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
// The waking's bloom: drawn from a fixed pool at the threshold (`motes` and `rings`), `ms` long; under reduced motion one glow, `quietMs`.
export const BLOOM = Object.freeze({ ms: 1600, quietMs: 800, motes: 18, rings: 2, radius: 3.2 });
export const ANNEX_STAGES = Object.freeze(['sealed', 'woken', 'open', 'claimed']);
const plain = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
// ---------------------------------------------------------------- the save (schema 14, additive)
// save.treasureAnnexes = { v: 1, sites: { [crossingId]: { stage, lit, wokeAt, gave } } }; unknown fields are kept.
export function ensureTreasureAnnexes(save) {
  if (!save || typeof save !== 'object') return null;
  const r = plain(save.treasureAnnexes) ? save.treasureAnnexes : (save.treasureAnnexes = {});
  r.v = 1; if (!plain(r.sites)) r.sites = {};
  for (const [k, site] of Object.entries(r.sites)) {
    if (!plain(site)) { delete r.sites[k]; continue; }
    if (!ANNEX_STAGES.includes(site.stage)) site.stage = 'sealed';
    site.lit = Array.isArray(site.lit) ? site.lit.filter((q) => typeof q === 'string').slice(0, TREASURE_ANNEX.lamps) : [];
    if (site.wokeAt !== undefined && !Number.isFinite(Number(site.wokeAt))) delete site.wokeAt;
  }
  return r;
}
export const annexSite = (save, id) => { const r = plain(save?.treasureAnnexes) && plain(save.treasureAnnexes.sites) ? save.treasureAnnexes : ensureTreasureAnnexes(save); return r ? (r.sites[id] ||= { stage: 'sealed', lit: [] }) : null; };

