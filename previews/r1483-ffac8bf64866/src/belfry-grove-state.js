// The Hollow Grove inside the fallen Wandering Belfry: its data table and its save record (belfry-grove.ts lays the floors,
// belfry-grove-hooks.ts runs it in the game). No imports, so the save's normalisation (types.ts freshSave, migrateSave) never pulls
// the generators' module graph in ahead of its time.
//
// Tim, 2026-12-27: "When it dies, you can enter it ... like the turtle. And in this one, instead of a labyrinth, it's a hollow grove
// ... a tree dungeon with three layers ... ascending or descending, it doesn't matter ... all the annexes ... lead to trees, to growth
// ... a higher incidence of those ghosts [that] make you confused ... a chance that there's another boss: the Ashen Moth, the Void
// Walker, the Astral Worm or the Psychic Crystal ... [a] boss at the end of the dungeon ... [it] will open a treasure annex, so you
// can walk through and go and get the Divine Viscera."
//
// A Belfry slain on the overworld from this release on leaves its hulk where it fell (a save record, laid over the generated section
// at runtime, as the Mountain Turtle's shell). Through the door-mouth in its nave is the Hollow Grove: three tiers, each a grove of
// great trunks (grove-ascent.ts, the Grove Ascent's own generator and proof), entered by the way the tier before let out. Each tier's
// warden opens the way on; the last tier's keeper, a lair beast of the Deep, opens the Heartwood Shrine (a treasure annex of its
// own, verdigris and root), whose altar pays Divine Viscera once per Belfry kill.

const fz = Object.freeze;
export const BELFRY_GROVE = fz({
  version: 1, // the generation a grove recorded now is laid with (its record's `v`, its floors' history `belfryGrove`)
  beast: "belfry", // the world beast whose fall leaves it (world-beasts.ts WORLD_BEASTS.belfry)
  prefix: "belfry-grove",
  keep: 1, remember: 6, // one hulk stands at a time, until the next Belfry falls (as the turtle's shell); faded ones remembered for their message
  floors: 3,
  // how its tiers run, one plan hashed per grove; the last tier always goes down, to its keeper in the root hollow (on the ground)
  plans: fz([fz(["ascent", "ascent", "descent"]), fz(["descent", "ascent", "descent"]), fz(["ascent", "descent", "descent"])]),
  // the Grove Ascent pin each tier is laid at (grove-ascent.ts GROVE_ASCENT.version 2) and its passes: a look per tier (GROVE_PASSES.look:
  // 5 Mistwood, 2 Foxfire, 4 Ember Hollows) and the route grammars a tier rolls from (GROVE_PASSES.route: 2 Braid, 3 Hub, 4 Relay)
  grove: fz({ version: 2, looks: fz([5, 2, 4]), routes: fz([fz([2, 3]), fz([3, 4]), fz([2, 3])]), retries: 4 }),
  // deeper is harder (Tim's direction: Nioh-style depth): every foe of a tier but a lair beast, by tier
  scale: fz({ hp: fz([1.15, 1.4, 1.7]), damage: fz([1.1, 1.25, 1.4]) }),
  lairFloor: fz([4, 8, 12]), // a lair beast's tuning floor by tier (the-deep.ts DEEP_SPECIALS.lair, lairScale)
  // the confusion ghosts (haunts.ts gloomwisps): a certain haunt on every tier, more by tier (a keep's is a .7 chance of 3 to 5)
  wisps: fz({ count: fz([fz([4, 5]), fz([5, 6]), fz([6, 7])]), place: "interior" }),
  // a world boss come in from outside: `chance` of groves hold one, on one tier of `floors` (hashed), a lair beast of the Deep
  // (the-deep.ts DEEP_SPECIALS rows), drawn by `weight`; it waits on the ground near the glade's middle, `gap` from the warden
  guest: fz({ chance: .5, floors: fz([1, 2]), gap: 4, clearOfStart: 6,
    rows: fz([fz({ row: "ashenMoth", weight: 1 }), fz({ row: "voidWalker", weight: 1 }), fz({ row: "astralWorm", weight: 1 }), fz({ row: "psychicCrystal", weight: 1 })]) }),
  // an Unseen Crossing opened inside a tier (world.ts perceptionOverlay's apertureDoor) leads to more growth: a grove of its own
  // (a Grove Ascent with its warden and cache, the look and routes here), haunted as the tier it opened from
  annex: fz({ look: 2, routes: fz([2, 3]), name: "The Unseen Grove" }),
  keeper: fz({ row: "briarStag", name: "Heartwood Keeper" }), // the last tier's warden: the Briar Stag's kin (DEEP_SPECIALS row), in the root hollow
  // the Heartwood Shrine (the treasure annex the keeper's fall opens): its size, treasure-annex style (treasure-annex-render.ts ANNEX_PAINT)
  // and what its altar pays (save.skylands.viscera, as the turtle shell's vault: TURTLE_SHELL.vault.viscera is 3)
  shrine: fz({ w: 15, h: 17, style: "verdigris", viscera: 5, caps: .14 }),
  // the hulk on the overworld: the Belfry kneeling for good, dark, the bell down; footprint as the turtle's shell (turtle-shell.ts)
  hulk: fz({ belKneel: 1, belKneelLeg: 0, belLoose: 1, belFlailA: 2.2, belFlailR: 1.9, belDoor: 1, belGlow: 0, vines: 14, vine: "#4f7a3a", leaf: "#7fae58", cap: "#9ff0cf" }),
  text: fz({
    name: "The Hollow Grove", gate: "The Belfry's door", hulk: "The Fallen Belfry", shrine: "The Heartwood Shrine", altar: "The heartwood altar",
    rest: "The Wandering Belfry settles where it fell and does not rise. Through the door in its nave, where the dark should be, there is green: a grove has grown inside it.",
    none: "The Wandering Belfry crumbles where it fell. There is nowhere here for it to rest.",
    fade: "The fallen Belfry that lay here is gone, worn back into the land, and the grove inside it with it.",
    lore: "The Wandering Belfry, fallen. Its windows are dark and its bell lies in the grass, and green light comes out of its door.",
    enter: "Inside the tower there is no tower: great trunks crowd up into a dark that has no roof, three groves deep.",
    tier: (n, of, up) => `Tier ${n} of ${of} · ${up ? "the way on is at the top: climb" : "the way on is down among the roots"}`,
    stair: (n, up) => `The way into tier ${n} opens where the warden fell${up ? ", up in the crown" : ", among the roots"}.`,
    back: (n) => `You go back to tier ${n} of the Hollow Grove.`,
    on: (n, of) => `You go on into tier ${n} of ${of} of the Hollow Grove.`,
    guest: (name) => `Something else has come in here from outside: ${name}.`,
    open: "The keeper falls, and the roots behind the hollow draw apart: a shrine, green and lit, that was never on any map.",
    shrineIn: "The Heartwood Shrine: roots grown into an old floor, and on the altar something that beats.",
    paid: (n) => `On the heartwood altar: ${n} Divine Viscera.`,
    bare: "The heartwood altar is bare. What it kept is yours.",
  }),
});

// ------------------------------------------------------------------------------------------------ ids
// A grove's base (one per kill) and its places: `${base}:f1` .. `:f3`, and its shrine `${base}:shrine`.
export const groveBase = (seed, cycle, rx, ry) => `${BELFRY_GROVE.prefix}:${seed}~${cycle}:${rx}:${ry}`;
export const groveFloorId = (base, n) => `${base}:f${n}`;
export const groveShrineId = (base) => `${base}:shrine`;
export const groveHulkId = (cycle) => `belfry-hulk-${cycle}`;
const ID = /^belfry-grove:(.+)~(-?\d+):(-?\d+):(-?\d+):(f([1-9])|shrine)(:aperture-annex)?$/;
export const isBelfryGroveId = (id) => ID.test(String(id || ""));
export function parseBelfryGroveId(id) {
  const m = String(id || "").match(ID); if (!m) return null;
  return { base: `${BELFRY_GROVE.prefix}:${m[1]}~${m[2]}:${m[3]}:${m[4]}`, seed: m[1], cycle: Number(m[2]), rx: Number(m[3]), ry: Number(m[4]), floor: m[6] ? Number(m[6]) : 0, shrine: m[5] === "shrine", annex: !!m[7] };
}

// ------------------------------------------------------------------------------------------------ the save record
const whole = (v) => Number.isInteger(v);
function cleanGrove(r) {
  if (!r || typeof r !== "object") return null;
  if (!whole(r.cycle) || !whole(r.rx) || !whole(r.ry) || !whole(r.x) || !whole(r.y) || typeof r.base !== "string" || !r.base) return null;
  return { ...r, id: typeof r.id === "string" && r.id ? r.id : groveHulkId(r.cycle), v: whole(r.v) && r.v >= 1 ? r.v : 1, paid: Number(r.paid) > 0 ? Number(r.paid) : 0 };
}
// Normalised in freshSave and migrateSave (types.ts): additive at schema 14, unknown fields kept. Past kills have no record.
export function ensureBelfryGroves(save) {
  const prev = save.belfryGroves && typeof save.belfryGroves === "object" && !Array.isArray(save.belfryGroves) ? save.belfryGroves : {};
  const list = (Array.isArray(prev.list) ? prev.list : []).map(cleanGrove).filter(Boolean);
  const faded = (Array.isArray(prev.faded) ? prev.faded : []).filter((f) => f && whole(f.rx) && whole(f.ry)).map((f) => ({ ...f }));
  save.belfryGroves = { ...prev, version: BELFRY_GROVE.version, list, faded };
  return save.belfryGroves;
}
export const grovesAt = (save, rx, ry) => (save.belfryGroves?.list || []).filter((r) => r.rx === rx && r.ry === ry);
export const groveRecord = (save, base) => (save.belfryGroves?.list || []).find((r) => r.base === base) || null;
// Record a new grove; the oldest past `keep` fade (returned), their floors' histories and snapshots dropped (never entered again).
export function addGrove(save, rec) {
  const S = ensureBelfryGroves(save); if (S.list.some((r) => r.id === rec.id)) return [];
  S.list.push(rec); const gone = [];
  while (S.list.length > BELFRY_GROVE.keep) { const old = S.list.shift(); gone.push(old); S.faded.push({ id: old.id, rx: old.rx, ry: old.ry, base: old.base }); }
  while (S.faded.length > BELFRY_GROVE.remember) S.faded.shift();
  for (const old of gone) dropGrove(save, old.base);
  return gone;
}
export function dropGrove(save, base) {
  const pre = `${base}:`, D = save.consequences?.dungeons || {}, A = save.session?.areas || {};
  for (const k of Object.keys(D)) if (k.startsWith(pre)) delete D[k];
  for (const k of Object.keys(A)) if (k.startsWith(pre)) delete A[k];
}
// The faded hulks of this section: removed from the record, so their message is told once.
export function takeFadedGroves(save, rx, ry) {
  const S = save.belfryGroves; if (!S?.faded?.length) return [];
  const here = S.faded.filter((f) => f.rx === rx && f.ry === ry); if (here.length) S.faded = S.faded.filter((f) => !here.includes(f));
  return here;
}
