// Deep annexes (release 675). Tim, 2026-11-01: ordinary crossings stay one or two floors deep, but "deep annexes" are a rare,
// named dungeon type ("so they can be skipped"), mostly Skylands and Starfield variants. "Starfield... the third level [is] a
// different biome... [and its exit] teleports [you] to a random place in the world."
//
// The Starfield Deep Annex: a Starfield crossing never entered before may be one (`chance`, hashed from the seed and its id). Its entrance
// says so before you go in. Each of its `floors` is a crossing of its own (ids `${base}:annex2`, `${base}:annex3`), so clearing,
// rewards and the return work as in any crossing: the first two are Starfield floors (the starfield carved through them), the
// third is another country entirely (`third`, one hashed environment). Each floor's guardian, once felled, opens the Annex
// Stair down beside the floor's Cleared Return (leave there and the annex waits); each floor is harder (`scale`). The third
// floor's return does not lead back: it lets you out at a random place in the world, `exit.near`–`exit.far` sections from
// where you went in (open sea refused, unexplored ground preferred).
// Save: additive at schema 14 (`history.deepAnnex` on each floor's dungeon history: { version, floor, base }).
import { hashSeed } from "./random.js?v=r1452-5d1ae7421eba";

export const DEEP_ANNEX = {
  version: 1,
  chance: .25, // of the Starfield crossings never entered before (CHASM.chance: .1 on ground first seen from Starfield placement 2, about 2.5% of crossings; .2 on ground seen before, about 5%)
  floors: 3,
  name: "Starfield Deep Annex",
  scale: { hp: [1, 1.3, 1.6], damage: [1, 1.15, 1.3] }, // per floor
  third: ["lavaBog", "frozen", "fungal", "geode", "rootwood", "boneCrypt", "river"], // the third floor's environment
  exit: { near: 10, far: 24, tries: 48 },
  messages: {
    entrance: "A Starfield Deep Annex opens here: three floors down through the stars, each harder than the last, and its far door lets you out somewhere else in the world.",
    enter: "STARFIELD DEEP ANNEX", enterDetail: "floor 1 of 3 · fell each floor's guardian to open the stair down",
    stair: "The Annex Stair opens where the guardian fell: down to floor",
    out: "The annex's far door lets you out somewhere else entirely",
  },
};

const FLOOR = /:annex([23])$/;
export const annexFloorOf = (id) => { const m = String(id || "").match(FLOOR); return m ? Number(m[1]) : 1; };
export const annexBaseOf = (id) => String(id || "").replace(FLOOR, "");
export const annexFloorId = (base, floor) => floor <= 1 ? base : `${base}:annex${floor}`;
// An ordinary overworld crossing (not the Refuge's own, a canopy door, a deep dungeon or an annex floor).
export const annexEligible = (id) => /^dungeon:[^:]+:g\d+:-?\d+:-?\d+:[^:]+$/.test(String(id || "")) && !/:canopy$/.test(id);
export const annexRoll = (seed, id) => (hashSeed(`${seed}:deep-annex:v1:${id}`) % 10000) / 10000 < DEEP_ANNEX.chance;

// The record a crossing never generated before takes: the first floor of an annex, a deeper floor, or false. `starfield`:
// whether the crossing rolls a Starfield (game.ts chasmRoll); only those may be annexes.
export function annexRecord(seed, id, starfield = true) {
  const floor = annexFloorOf(id);
  if (floor > 1) return { version: DEEP_ANNEX.version, floor, base: annexBaseOf(id) };
  return starfield && annexEligible(id) && annexRoll(seed, id) ? { version: DEEP_ANNEX.version, floor: 1, base: id } : false;
}
export const annexThird = (seed, base) => DEEP_ANNEX.third[hashSeed(`${seed}:deep-annex-third:v1:${base}`) % DEEP_ANNEX.third.length];
export const annexScale = (floor) => ({ hp: DEEP_ANNEX.scale.hp[floor - 1] || 1, damage: DEEP_ANNEX.scale.damage[floor - 1] || 1 });

// Where the third floor lets you out: a section `near`–`far` from (rx, ry), never open sea (`sea(rx, ry)`), unexplored first.
export function annexExit(seed, base, from, explored, sea) {
  const E = DEEP_ANNEX.exit; let fallback = null;
  for (let i = 0; i < E.tries; i++) {
    const h = hashSeed(`${seed}:deep-annex-exit:v1:${base}:${i}`), a = (h % 6283) / 1000, r = E.near + (h >>> 13) % (E.far - E.near + 1);
    const rx = Math.round((from?.rx || 0) + Math.cos(a) * r), ry = Math.round((from?.ry || 0) + Math.sin(a) * r);
    if (sea && sea(rx, ry)) continue;
    const spot = { rx, ry, x: 16, y: 16 };
    if (!explored?.[`${rx},${ry}`]) return spot; fallback ||= spot;
  }
  return fallback || { rx: (from?.rx || 0) + E.near, ry: from?.ry || 0, x: 16, y: 16 };
}

// The Wending Deep (Tim, 2026-12-26, from a Starfield Deep Annex he called "peak... the perfect dungeon": three floors, each very
// different, annexes off them, relays on more than one floor, teleport daises, a coffin that carries you to another dungeon and a
// way out at the bottom; "a boss battle at the end... maybe a treasure room"; and, above all, "variation... maybe not all floors
// get an annex"). A rare crossing kind built from the same parts, rolled with weights that favour that journey without forcing it.
// It is a three-floor annex like the Starfield Deep Annex (the same floor ids, stair, scaling and records: `history.deepAnnex`
// with `kind: "wending"`), but:
//  - an ordinary crossing first generated from this version on rolls it (`rate` of the eligible, from Aperture tier `minTier`),
//    after the Grove Ascent and the Bonewild, never a Deep Annex, Poison Crypt, Sleeper's Hall, the Watcher's crypt or a crossing
//    kept for a relic; pinned `wending` (the version) only when it rolls, so every other history is untouched (one generated before,
//    or already pinned by crossing variety, is never rolled);
//  - `starfield` of them are Starfield versions (stars through floor 1, and through floors 2 and 3 at `starfieldFloors`), whose
//    bottom floor's Cleared Return lets you out at a random place as the Deep Annex's does; the rest come back to the mouth;
//  - each floor is another recipe (the three recipes in a hashed order), floors 2 and 3 take a size by `sizes` (Watcher's daises
//    stand on the large ones, as in any crossing) and a theme by `themes`; the bottom floor's guardian is a lair beast of the
//    Deep (`boss.rows`), tuned as the Deep's lairs are, on a floor of its own theme when it has one;
//  - each floor rolls its own treasure annex (`annex`, the bottom floor's the treasure room by the boss), walkable from the way in;
//  - one Watcher's coffin (`coffin.chance`) stands on one floor (`coffin.floors` weights) on ground walked to from the floor's way
//    in, and folds the Wayfarer into a crossing elsewhere in the world as the Watcher's tombs above ground do (one fold);
//  - the way in of floors 2 and 3 is a stair up to the floor above (`up`), so she walks the floors up and down freely.
// Save: additive at schema 14 (`wending`, and on each floor's record `kind`; `wendingBoss` on the bottom floor).
export const WENDING = Object.freeze({
  version: 1,
  stream: "wending-deep:v1",
  rate: 40, // per thousand eligible crossings (1 in 25)
  minTier: 3, // ladder tier (dungeon-ladder.ts): where large crossings and daises open up
  name: "Wending Deep",
  starfield: .55, // share of Starfield versions
  starfieldFloors: Object.freeze([1, .75, .2]), // in a Starfield version, each floor's chance of the stars
  plainStarfield: Object.freeze([0, .25, 0]), // in the others
  recipes: Object.freeze(["hollow", "cistern", "kiln"]),
  sizes: Object.freeze([null, Object.freeze({ compact: 1, standard: 2, extended: 2 }), Object.freeze({ compact: 0, standard: 1, extended: 2 })]), // floor 1 keeps its own
  themes: Object.freeze({ share: Object.freeze([0, .55, 1]), ids: Object.freeze(["lavaBog", "frozen", "fungal", "geode", "rootwood", "boneCrypt", "river", "starHive", "mosaic", "brass"]) }),
  annex: Object.freeze([.9, .9, .95]), // each floor's chance of a treasure annex (it must also fit and be walkable)
  // Relays (relay-network.ts; RELAY_ANNEX is the rule, these are this kind's rates): a floor whose section's cell holds none still holds
  // one `floor` per thousand of the time (its own hashed draw), and a floor's Unseen Crossing annex holds a second `annex` per thousand
  // (RELAY_ANNEX.perThousand elsewhere) when the floor holds its own.
  relay: Object.freeze({ floor: 600, annex: 500, stream: "relay-node:wending:v1" }),
  coffin: Object.freeze({ chance: .93, floors: Object.freeze([1, 1, 1]), fromEntry: 6, clear: 2, open: 6 }),
  boss: Object.freeze({ rows: Object.freeze(["tremorWorm", "voidWalker", "psychicCrystal", "ashenMoth", "astralWorm", "mountainTurtle", "briarStag", "wildStego", "spinoRex"]),
    themes: Object.freeze({ tremorWorm: "lavaBog", voidWalker: "geode", psychicCrystal: "river", ashenMoth: "lavaBog", astralWorm: "starHive", mountainTurtle: "frozen", briarStag: "rootwood", wildStego: "rootwood", spinoRex: "fungal" }) }),
  messages: Object.freeze({
    entrance: "A Wending Deep opens here: three floors, each its own country, with side rooms off them, a guardian of the Deep at the bottom, and stairs both ways between them.",
    enter: "WENDING DEEP", last: "the last floor · a guardian of the Deep keeps it",
    up: "Stair up", upTo: "You climb the stair to floor", fold: "The coffin's lid lifts on the Watcher's sigil. The deep folds, and you are somewhere else in the world.",
    folding: "The sigil is still while another fold holds you.",
  }),
});
const wend = (seed, base, key) => hashSeed(`${seed}:${WENDING.stream}:${key}:${base}`);
const unit = (seed, base, key) => (wend(seed, base, key) % 10000) / 10000;
const weighted = (table, u) => { const e = Object.entries(table).filter(([, n]) => n > 0), all = e.reduce((s, [, n]) => s + n, 0); let a = u * all; for (const [k, n] of e) { if ((a -= n) < 0) return k; } return e[e.length - 1][0]; };
// Does this crossing roll a Wending Deep? Pure on the seed, the id and the tier (the caller checks it is eligible).
export const wendingRoll = (seed, id, tier) => tier >= WENDING.minTier && wend(seed, id, "roll") % 1000 < WENDING.rate;
// Its whole plan, pure on the seed, the base id, floor 1's own recipe and whether floor 1 holds the stars (`stars`: a crossing that
// rolled a Starfield of its own is always a Starfield version; one that did not takes `starfield`): the same plan every load.
export function wendingPlan(seed, base, firstRecipe, stars = false) {
  const W = WENDING, star = !!stars || unit(seed, base, "starfield") < W.starfield, rest = W.recipes.filter((r) => r !== firstRecipe), swap = wend(seed, base, "recipes") & 1;
  const recipes = [firstRecipe, ...(swap ? [rest[1], rest[0]] : rest)];
  const starfield = [1, 2, 3].map((f) => f === 1 ? star : unit(seed, base, `star:${f}`) < (star ? W.starfieldFloors : W.plainStarfield)[f - 1]);
  const boss = W.boss.rows[wend(seed, base, "boss") % W.boss.rows.length];
  const themes = [null, null, null];
  for (const f of [2, 3]) { if (f === 3 && !starfield[2] && W.boss.themes[boss]) { themes[2] = W.boss.themes[boss]; continue; }
    if (unit(seed, base, `theme:${f}`) >= W.themes.share[f - 1]) continue; const ids = W.themes.ids.filter((t) => t !== themes[f - 2]); themes[f - 1] = ids[wend(seed, base, `theme-id:${f}`) % ids.length]; }
  if (themes[1] && themes[1] === themes[2]) themes[1] = null; // every floor its own country
  const sizes = [null, ...[2, 3].map((f) => weighted(W.sizes[f - 1], unit(seed, base, `size:${f}`)))];
  const annex = [1, 2, 3].map((f) => unit(seed, base, `annex:${f}`) < W.annex[f - 1]);
  const coffin = unit(seed, base, "coffin") < W.coffin.chance ? Number(weighted({ 1: W.coffin.floors[0], 2: W.coffin.floors[1], 3: W.coffin.floors[2] }, unit(seed, base, "coffin-floor"))) : 0;
  return Object.freeze({ starfield: star, recipes, floorStars: starfield, themes, sizes, annex, coffin, boss });
}
export const wendingCoffinId = (base) => `watcher-tomb-wending-${hashSeed(String(base)) % 100000}`;
