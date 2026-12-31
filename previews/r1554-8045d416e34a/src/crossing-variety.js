// Crossing variety (Tim, 2026-12-24, after the crossing variety report): three fixes for ordinary crossings, on new histories only.
// A crossing first generated from this version on is pinned `crossingVariety` (game.ts generatePinnedDungeon) with its
// `roster`; a history generated before has neither and is laid out, painted and peopled exactly as it was.
//
// 1. The monster roster is drawn on its own stream (`roster`), no longer from the tile recipe (an id hash), so the floor's look no
//    longer tells you the fight. Six rosters of creatures that already live in crossings, by depth (`from`: the Aperture tier the
//    crossing was found at) and leaned on by the crossing's environment (`themeLean`) and its section's region (`regionLean`).
//    Themes weight the draw; they never fix it.
// 2. Masonry: each unthemed recipe (hollow, cistern, kiln) has three palettes (`masonry`), in the standard view (renderer.ts
//    MASONRY_PAL, built once) and in Close View (close-view.ts CLOSE_VIEW_MASONRY, built once). Palette 0 is today's.
// 3. Plans: where the entry, the guardian and the chest sit (`plans`). Today's corner-to-corner is one of five.
// Version 2 (Tim, 2026-12-25: "The Foundry Bailiffs can also appear in dungeons... they can just be dungeon creatures. And the
// Augerjaw"): a crossing first generated from version 2 on may also hold one notable fight (`kin`): the Foundry Bailiffs (all
// three, their squad and sentry) or the Augerjaw, rolled once on this stream and pinned `kin` on its history. A version 1 crossing
// never rolls it; its plan, masonry and roster are version 2's too (the same rolls on the same stream).
// Version 3 (Tim, 2026-12-27: the Hitchcrown, the third boss of his catalogue): a crossing first generated from version 3 on may also
// hold the Hitchcrown with its hosts (`kin` "hitchcrown"), from ring HITCH.ring. Its slice of the same roll comes after the Bailiffs' and
// the Augerjaw's, so their draws are version 2's exactly; a version 2 crossing never rolls it (nor does a version 1).
// Everything here is pure and keyed by seed and id; balance and colours are data.
import { hashSeed } from "./random.js?v=r1554-8045d416e34a";
import { HITCH, HITCH_KIN, hitchKinGroup, hitchPlaceKinds } from "./hitchcrown.js?v=r1554-8045d416e34a";

const f = (o) => { for (const v of Object.values(o)) if (v && typeof v === "object" && !Object.isFrozen(v)) f(v); return Object.freeze(o); };

export const CROSSING_VARIETY = f({
  version: 3, stream: "crossing-variety:v1", // (the stream keeps its name: version 2 rolls the plan, masonry and roster as 1 did)
  // Rosters: `base` is what a crossing without the monster pack draws, `pack` what the pack adds (arenas.ts populateDungeonEncounters).
  // hollow, cistern and kiln are today's three (arenas.ts ECOLOGIES + monster-pack.ts PACK_ECOLOGY_ADDITIONS), word for word.
  rosters: {
    hollow: { name: "Hollow folk", from: 0, weight: 1,
      base: [["ashling", "hunter"], ["veilMoth", "ambusher"], ["coilStalker", "skirmisher"], ["rootBrute", "blocker"]],
      pack: [["graveLantern", "keeper"], ["riftLynx", "hunter"], ["mirrorShade", "ambusher"], ["weepingSaint", "ambusher"], ["gnawingMaw", "keeper"]] },
    cistern: { name: "Cistern dwellers", from: 0, weight: 1,
      base: [["rootBrute", "blocker"], ["coilStalker", "hunter"], ["veilMoth", "ambusher"], ["ashling", "keeper"]],
      pack: [["strataEel", "hunter"], ["veilSpinner", "ambusher"], ["sunderjaw", "blocker"], ["amalgam", "blocker"], ["pallidCrawler", "hunter"]] },
    kiln: { name: "Kiln wardens", from: 0, weight: 1,
      base: [["glassMite", "ambusher"], ["sparkWarden", "ranged"], ["cinderWisp", "ranged"], ["ashenHound", "hunter"]],
      pack: [["siegeBeetle", "ranged"], ["cinderSeraph", "ranged"], ["thunderhorn", "blocker"], ["amalgam", "blocker"]] },
    // the dead and what keeps them: lanterns, saints, the choir, wraiths
    ossuary: { name: "Ossuary keepers", from: 2, weight: 1,
      base: [["ashling", "keeper"], ["veilMoth", "ambusher"], ["coilStalker", "hunter"], ["rootBrute", "blocker"]],
      pack: [["graveLantern", "keeper"], ["hangedChoir", "ranged"], ["weepingSaint", "ambusher"], ["lumenWraith", "ranged"], ["pallidCrawler", "hunter"]] },
    // the deep earth: things that swim in stone and walk out of it
    delve: { name: "Delvers", from: 3, weight: 1,
      base: [["coilStalker", "hunter"], ["rootBrute", "blocker"], ["voidSentinel", "ranged"], ["glassMite", "ambusher"]],
      pack: [["strataEel", "hunter"], ["sunderjaw", "blocker"], ["veilSpinner", "ambusher"], ["lumenWraith", "ranged"], ["pallidCrawler", "hunter"]] },
    // the heavy ones: rams, batteries and hounds
    warband: { name: "Warband", from: 6, weight: 1,
      base: [["ashenHound", "hunter"], ["sparkWarden", "ranged"], ["rootBrute", "blocker"], ["cinderWisp", "ranged"]],
      pack: [["thunderhorn", "blocker"], ["siegeBeetle", "ranged"], ["riftLynx", "hunter"], ["mirrorShade", "keeper"], ["gnawingMaw", "keeper"]] },
  },
  // An environment's rosters weigh `themeLean.factor` times as much (underlands.ts UNDER_THEMES; `starfield`: a Starfield chasm).
  themeLean: { factor: 3, by: {
    chasm: ["delve"], lavaBog: ["kiln", "warband"], river: ["cistern", "delve"], frozen: ["ossuary", "hollow"], boneCrypt: ["ossuary"],
    fungal: ["cistern"], starHive: ["delve"], geode: ["delve"], mosaic: ["ossuary", "hollow"], rootwood: ["cistern", "hollow"],
    brass: ["kiln", "warband"], poisonCrypt: ["cistern"], dream: ["ossuary"], starfield: ["delve", "hollow"] } },
  // The door's section's region (landscape.ts sectionRegion) leans the draw `regionLean.factor` times.
  regionLean: { factor: 2, by: {
    frost: ["ossuary"], desert: ["kiln", "warband"], volcanic: ["kiln"], ashfields: ["kiln"], emberlands: ["kiln", "warband"], glasslands: ["hollow"],
    swamp: ["cistern"], lakes: ["cistern"], sea: ["cistern", "delve"], isles: ["cistern"], jungle: ["cistern"], fungal: ["cistern"],
    mountains: ["delve", "warband"], crystal: ["delve"], alien: ["delve"], lunar: ["delve"], salt: ["delve"], pillars: ["warband"], biomech: ["warband"],
    dream: ["ossuary"], fog: ["ossuary", "hollow"], forest: ["hollow"], wild: ["hollow"] } },
  // Masonry palettes for the unthemed recipes; index 0 is today's look. `floor`/`wall`: the two tones a tile alternates between;
  // `accent`: the line work drawn over them (renderer.ts tileBase); `cv`: Close View's stone (0..255).
  masonry: {
    hollow: [
      { name: "Slate", floor: ["#46575a", "#53666a"], wall: ["#101619", "#20292d"], accent: { wallPanel: "#05090b55", wallLine: "#82979b55", wallGlint: "#9fb2b238", floorLine: "#94a9aa28", floorPit: "#0c111244" },
        cv: { wall: [78, 92, 96], mortar: [16, 20, 22], floor: [70, 87, 90], joint: [18, 22, 24], ceiling: [44, 54, 58], glow: [150, 190, 230] } },
      { name: "Sandstone", floor: ["#6a5e4a", "#76684f"], wall: ["#1e1912", "#2f271d"], accent: { wallPanel: "#0b080555", wallLine: "#b8a07a55", wallGlint: "#d8c09838", floorLine: "#d0b88f30", floorPit: "#14100a44" },
        cv: { wall: [118, 102, 78], mortar: [28, 22, 15], floor: [106, 94, 74], joint: [30, 24, 16], ceiling: [64, 55, 42], glow: [255, 200, 130] } },
      { name: "Dusk slate", floor: ["#4c4658", "#574f66"], wall: ["#120f18", "#221d2c"], accent: { wallPanel: "#06040955", wallLine: "#9a8cb855", wallGlint: "#b8a8d838", floorLine: "#a898c42c", floorPit: "#0e0b1244" },
        cv: { wall: [88, 80, 106], mortar: [18, 15, 22], floor: [76, 70, 88], joint: [18, 16, 22], ceiling: [46, 40, 58], glow: [190, 160, 255] } },
    ],
    cistern: [
      { name: "Mossed stone", floor: ["#344b47", "#405b54"], wall: ["#25352f", "#3f5549"], accent: { wallLine: "#18231f99", wallMoss: "#6f988052", wallRing: "#79aaa466", floorLine: "#8ab8aa42", floorPool: "#18363255", floorRipple: "#a1c8bd44" },
        cv: { wall: [64, 88, 78], mortar: [14, 20, 18], floor: [52, 75, 71], joint: [14, 20, 18], ceiling: [38, 52, 46], glow: [140, 220, 190] } },
      { name: "Old brick", floor: ["#4a3a34", "#56443c"], wall: ["#2e1f1a", "#4a3128"], accent: { wallLine: "#170e0b99", wallMoss: "#9a705a52", wallRing: "#c09a7a66", floorLine: "#c8a08a42", floorPool: "#24343a55", floorRipple: "#8ab4c044" },
        cv: { wall: [108, 72, 58], mortar: [28, 16, 12], floor: [76, 60, 52], joint: [24, 16, 12], ceiling: [58, 40, 34], glow: [130, 200, 220] } },
      { name: "Limestone", floor: ["#5a5e58", "#666a62"], wall: ["#33362f", "#4c5046"], accent: { wallLine: "#1b1d1899", wallMoss: "#8f9a7a52", wallRing: "#c4cab066", floorLine: "#c8ccb842", floorPool: "#2a3a3a55", floorRipple: "#b8c8c444" },
        cv: { wall: [114, 118, 106], mortar: [28, 30, 26], floor: [92, 96, 88], joint: [26, 28, 24], ceiling: [66, 68, 62], glow: [200, 230, 210] } },
    ],
    kiln: [
      { name: "Fired brick", floor: ["#594039", "#6b4b40"], wall: ["#36231f", "#5d352a"], accent: { wallLine: "#1a0d0bba", wallGlow: "#d8713b42", wallEmber: "#e47a4833", floorLine: "#241411aa", floorStud: "#c26a3c55", floorCrack: "#dc7a4544" },
        cv: { wall: [112, 62, 48], mortar: [26, 13, 11], floor: [89, 64, 57], joint: [30, 16, 12], ceiling: [62, 38, 32], glow: [255, 140, 80] } },
      { name: "Blue glaze", floor: ["#34404e", "#3c4a5a"], wall: ["#1a212c", "#2c3848"], accent: { wallLine: "#0a0e14ba", wallGlow: "#6aa8d842", wallEmber: "#8ac8f033", floorLine: "#10161eaa", floorStud: "#5a9ac255", floorCrack: "#7ab8dc44" },
        cv: { wall: [60, 78, 104], mortar: [10, 14, 20], floor: [52, 64, 78], joint: [12, 16, 22], ceiling: [34, 44, 58], glow: [120, 190, 255] } },
      { name: "Basalt and gilt", floor: ["#3a3632", "#45403a"], wall: ["#161412", "#2a2622"], accent: { wallLine: "#050404ba", wallGlow: "#d8b04a42", wallEmber: "#f0c86033", floorLine: "#0e0c0aaa", floorStud: "#c2a03c55", floorCrack: "#dcb84a44" },
        cv: { wall: [66, 62, 58], mortar: [8, 7, 6], floor: [58, 54, 50], joint: [10, 9, 8], ceiling: [36, 33, 30], glow: [255, 200, 90] } },
    ],
  },
  // Plans: where the entry, the guardian and the chest sit (underlands.ts generateExpeditionDungeon). `corner` is today's (entry in a
  // corner, the guardian in the opposite one, the chest beside it). `middle`: the guardian at the map's heart. `edge`: the entry at
  // an edge's middle, the guardian straight across. `sideVault`: the guardian at the middle of a far side, the chest in a small vault
  // of its own off the other far side. `wings`: the entry at an edge's middle, the guardian in one far corner, the chest in the other.
  plans: { corner: 4, middle: 2, edge: 2, sideVault: 2, wings: 2 },
  vault: { radius: 1, chestDepth: 0 },
  wing: { radius: 2 },
  // Version 2: the notable fight a crossing may hold (crossingKin, pinned `kin`; game.ts generatePinnedDungeon lays it). `from`: the
  // variety version that rolls it; each kind's `tier` the least Aperture tier the crossing was found at (the Bailiffs the Stalker's,
  // stalker.ts STALKER.unlockTier, as on the overworld), `perThousand` its share of the crossings that may hold it (a small crossing with
  // no room for it holds none, for good: measured over 1,500 fresh crossings: about one in thirteen from tier 3 holds one, one in
  // twenty-three at tier 2). They come as dungeon creatures: `vitals` are their base health and blow, which the crossing's own
  // scaling then takes as it takes every creature there (game.ts createEnemyFromSpawn: its dungeon threat, a taste's cut, the
  // dungeon boost, the Deep Annex's floors, the regional ramp; regionalScale's ordinary threat), never the Stalker's or a Warden's
  // power. Each Bailiff's `hp` is about a crossing guardian's (a Hollow Marshal's 85 x the gate warden's 1.35) and its sentry a share
  // of it (bruisers.ts BRUISER_POWER.turret); the Augerjaw holds about three guardians' worth alone.
  kin: {
    from: 2,
    kinds: {
      bailiffs: { name: "The Foundry Bailiffs", tier: 3, perThousand: 70, vitals: { hp: 150, damage: 14 } },
      augerjaw: { name: "The Augerjaw", tier: 2, perThousand: 65, vitals: { hp: 420, damage: 17 } },
      // version 3: the Hitchcrown (hitchcrown.ts) and its hosts, from ring `ring` (the door's section's ring), at any Aperture tier; its own
      // health about two guardians' (its hosts are the crossing's own creatures, scaled as they are)
      hitchcrown: { name: "The Hitchcrown", tier: 0, from: 3, ring: HITCH.ring, perThousand: 60, vitals: { hp: 600, damage: 15 } },
    },
    // Where it stands: floor the entry reaches on foot (no lethal ground, never a doorway, bridge, gate or water), at least
    // `fromEntry` tiles from the way in, `fromGuardian` from the guardian, `clearOf` from every object (the exit, the chest, stairs,
    // doors, a trap) and `apart` from every other creature, with at least `space` of the 9 tiles round each body open. The Bailiffs stand in a triangle
    // `spread` round a centre, all on one level; the Augerjaw on ground it may burrow (croc-burrow.ts crocGround: soft or rock), all of
    // the 9 tiles round it, with at least `burrowRoom` such tiles joined to it.
    place: { fromEntry: 8, fromGuardian: 6, clearOf: 2.25, apart: 1.5, space: 6, spread: 1.7, burrowRoom: 90 },
  },
});

const u01 = (seed, id, k) => (hashSeed(`${seed}:${CROSSING_VARIETY.stream}:${k}:${id}`) % 100000) / 100000;
function weighted(entries, u) { let total = 0; for (const [, w] of entries) total += w; let a = u * total; for (const [k, w] of entries) { if (a < w) return k; a -= w; } return entries[entries.length - 1][0]; }

// The roster a crossing draws (pinned on its history at first generation). `tier`: the Aperture tier it was found at; `theme`: its
// environment (or "starfield"); `region`: its door's region type. Never reads the recipe.
export function crossingRoster(seed, id, { tier = 0, theme = null, region = null } = {}) {
  const V = CROSSING_VARIETY, T = V.themeLean.by[theme] || null, R = V.regionLean.by[region] || null, entries = [];
  for (const [k, r] of Object.entries(V.rosters)) { if ((Number(tier) || 0) < r.from) continue; entries.push([k, r.weight * (T?.includes(k) ? V.themeLean.factor : 1) * (R?.includes(k) ? V.regionLean.factor : 1)]); }
  return weighted(entries, u01(seed, id, "roster"));
}
// The encounter list for a roster key (arenas.ts populateDungeonEncounters), or null for an unknown key.
export function rosterEcology(key, packed) { const r = CROSSING_VARIETY.rosters[key]; return r ? (packed ? [...r.base, ...r.pack] : r.base) : null; }
// The notable fight a crossing of version `variety` found at Aperture tier `tier` holds ("bailiffs" | "augerjaw"), or 0. One roll
// on the variety stream (`kin`), so the plan, masonry and roster draws are untouched.
// `ring`: the ring of the crossing's door (version 3's Hitchcrown is held below HITCH.ring; unknown counts as 0).
export function crossingKin(seed, id, tier = 0, variety = CROSSING_VARIETY.version, ring = 0) {
  const K = CROSSING_VARIETY.kin; if (!(Number(variety) >= K.from)) return 0;
  let a = u01(seed, id, "kin") * 1000;
  for (const [k, r] of Object.entries(K.kinds)) { if (r.from && !(Number(variety) >= r.from)) break; if (a < r.perThousand) return (Number(tier) || 0) >= r.tier && !((Number(ring) || 0) < (r.ring || 0)) ? k : 0; a -= r.perThousand; } // (each kind its own slice of the roll, held below its tier and ring; a later version's slices come after)
  return 0;
}
const KIN_NEAR = [[1, 0], [-1, 0], [0, 1], [0, -1]];
// The spawns of crossing `id`'s notable fight `kin` on `map` (its tiles as laid, the guardian and objects in place), or [].
// `walk`: the floor the entry reaches on foot (arenas.ts footFlood, 1 = reached); `ground(t)`: a tile's burrow class (croc-burrow.ts
// crocGround). Deterministic: the spots are taken in an order hashed from the seed and id. The ids are stable (each robot's and the
// beast's), so a fallen one is never laid again (game.ts generatePinnedDungeon checks save.bruisers / save.crocs).
export function crossingKinSpawns(kin, map, seed, id, walk, ground = null) {
  const K = CROSSING_VARIETY.kin, P = K.place; if (!K.kinds[kin] || !map?.tiles?.length || !walk) return [];
  const w = map.width, h = map.height || Math.floor(map.tiles.length / w), T = map.tiles, entry = map.entry || { x: 0, y: 0 };
  const guards = (map.enemySpawns || []).filter((q) => q.boss || ["gateWarden", "objectiveGuardian", "wingMiniboss", "finalBoss"].includes(q.dungeonRole)), fin = (q) => Number.isFinite(q?.x) && Number.isFinite(q?.y), things = (map.objects || []).filter(fin), others = (map.enemySpawns || []).filter(fin);
  const floor = (x, y) => { if (x < 1 || y < 1 || x >= w - 1 || y >= h - 1) return null; const t = T[y * w + x]; return t && !t.blocked && !t.environment && !t.doorway && !t.hazard && !t.chasm && !t.pit && !t.water && walk[y * w + x] === 1 && !["bridge", "sealedGate", "dungeonWater", "canyon"].includes(t.kind) ? t : null; };
  const roomy = (x, y) => { let n = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (floor(x + dx, y + dy)) n++; return n >= P.space; };
  const clear = (x, y) => Math.hypot(x - entry.x, y - entry.y) >= P.fromEntry && guards.every((q) => Math.hypot(x - q.x, y - q.y) >= P.fromGuardian) && things.every((q) => Math.hypot(x - q.x, y - q.y) >= P.clearOf) && others.every((q) => Math.hypot(x - q.x, y - q.y) >= P.apart);
  const key = `${seed}:${CROSSING_VARIETY.stream}:kin:${kin}:${id}`, order = [];
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) if (floor(x, y)) order.push([hashSeed(`${key}:${x}:${y}`), x, y]);
  order.sort((a, b) => a[0] - b[0] || a[2] - b[2] || a[1] - b[1]);
  if (kin === "hitchcrown") { // the crown at a centre, its hosts round it, all on one level, of the crossing's own roster's kinds
    const ring = (cx, cy, c) => (x, y) => { const t = floor(x, y); return !!t && (Number(t.elev) || 0) === (Number(c.elev) || 0) && roomy(x, y) && clear(x, y); };
    for (const [, cx, cy] of order) { const c = floor(cx, cy); if (!roomy(cx, cy) || !clear(cx, cy)) continue;
      const key0 = `${seed}:hitchcrown:${map.building ? 'keep' : 'crossing'}:v${K.kinds.hitchcrown.from}:${id}`, group = hitchKinGroup(key0, cx, cy, map.encounterRoster ? (rosterEcology(map.encounterRoster, false) || []).map(([k]) => k) : hitchPlaceKinds(map.enemySpawns), ring(cx, cy, c), key0);
      if (group.length >= 1 + HITCH_KIN.hosts) return group.map((q) => ({ ...q, boss: false, dungeonKin: kin })); }
    return [];
  }
  if (kin === "bailiffs") {
    const turn = (hashSeed(`${key}:turn`) % 628) / 100, corners = [0, 1, 2].map((i) => [Math.cos(turn + i * 2.0944) * P.spread, Math.sin(turn + i * 2.0944) * P.spread]);
    for (const [, cx, cy] of order) {
      const c = floor(cx, cy), pts = corners.map(([dx, dy]) => [Math.round(cx + dx), Math.round(cy + dy)]);
      if (pts.every(([x, y]) => { const t = floor(x, y); return t && (Number(t.elev) || 0) === (Number(c.elev) || 0) && roomy(x, y) && clear(x, y); }) && new Set(pts.map(([x, y]) => `${x},${y}`)).size === 3) {
        const trio = `${seed}:foundry-bailiffs:crossing:v${K.from}:${id}`;
        return ["bruiserScreen", "bruiserSkull", "bruiserCone"].map((kind, i) => ({ id: `${trio}:${i}`, kind, x: pts[i][0], y: pts[i][1], bruiser: true, bruTrio: trio, boss: false, dungeonKin: kin }));
      }
    }
    return [];
  }
  // the Augerjaw: ground it may burrow, enough of it joined to where it stands
  const soft = (x, y) => { const t = floor(x, y); if (!t) return false; const g = ground ? ground(t) : "soft"; return g === "soft" || g === "rock"; };
  const region = new Int32Array(w * h).fill(-1), sizes = [], stack = [];
  for (const [, sx, sy] of order) { const i0 = sy * w + sx; if (region[i0] >= 0 || !soft(sx, sy)) continue; const r = sizes.length; let n = 0; region[i0] = r; stack.push(i0);
    while (stack.length) { const j = stack.pop(), x = j % w, y = (j - x) / w; n++; for (const [dx, dy] of KIN_NEAR) { const nx = x + dx, ny = y + dy, k = ny * w + nx; if (region[k] >= 0 || !soft(nx, ny)) continue; region[k] = r; stack.push(k); } }
    sizes.push(n); }
  for (const [, x, y] of order) {
    if (!soft(x, y) || !(sizes[region[y * w + x]] >= P.burrowRoom) || !roomy(x, y) || !clear(x, y)) continue;
    let fine = true; const e0 = Number(floor(x, y).elev) || 0; for (let dy = -1; dy <= 1 && fine; dy++) for (let dx = -1; dx <= 1 && fine; dx++) fine = soft(x + dx, y + dy) && (Number(floor(x + dx, y + dy).elev) || 0) === e0; // ground it burrows all round it, one level
    if (fine) return [{ id: `${seed}:iron-croc:crossing:v${K.from}:${id}:0`, kind: "ironCroc", x, y, croc: true, boss: false, dungeonKin: kin }];
  }
  return [];
}
export function crossingPlan(seed, id) { return weighted(Object.entries(CROSSING_VARIETY.plans), u01(seed, id, "plan")); }
export function crossingMasonry(seed, id) { return Math.floor(u01(seed, id, "masonry") * 3) % 3; }
// The plan's points on a w×h crossing: entry, guardian and, for `wings` and `sideVault`, the chest's own room. `pick` (0..3) turns
// the plan; `side` (0/1) chooses between the plan's two far places. Every point is at least 4 tiles inside the edge.
export function planPoints(plan, w, h, pick, side) {
  const C = [[4, h - 5], [w - 5, h - 5], [w - 5, 4], [4, 4]], E = [[w >> 1, h - 5], [w - 5, h >> 1], [w >> 1, 4], [4, h >> 1]], P = ([x, y]) => ({ x, y }), k = pick & 3;
  if (plan === "middle") return { start: P(C[k]), goal: { x: w >> 1, y: h >> 1 } };
  if (plan === "edge") return { start: P(E[k]), goal: P(E[(k + 2) % 4]) };
  if (plan === "wings") { const a = C[(k + 2) % 4], b = C[(k + 3) % 4]; return { start: P(E[k]), goal: P(side ? b : a), chestRoom: P(side ? a : b) }; }
  if (plan === "sideVault") { const a = E[(k + 1) % 4], b = E[(k + 2) % 4]; return { start: P(C[k]), goal: P(side ? b : a), chestRoom: P(side ? a : b) }; }
  return { start: P(C[k]), goal: P(C[(k + 2) % 4]) };
}
