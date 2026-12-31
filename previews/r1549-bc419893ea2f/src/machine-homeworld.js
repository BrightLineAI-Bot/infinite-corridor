// The Machine Homeworld (landscape version 35; Tim, 2026-12-10: "a machine queen city... a machine city far out, past a thousand,
// that's the home world of the Machine Queen... everything silver, metallic or white, and red... different plants, biomechanical...
// stepped and domed... shaped like the top of the bishop in chess, with that cleft in the top... windows not traditional square ones
// but long, oblong or organic shapes... white is the foundation, red is the connective tissue... spires, domed roofs... not every
// building must be enterable; some are just seen"). Phase 1: the region itself, as overworld ground.
//
// One great round country, `place.radius` sections across from its centre, whose centre lies `place.min` to `place.min + place.span`
// sections out (straight-line, past the far realms' start) at a bearing the seed sets, kept clear of the far civilisations' countries
// and the far domains' arenas (`place.avoid` sections of margin; tried `place.tries` bearings). Its land is this module's region type
// (`id`), from landscape version `version` only: ground first seen at an older version keeps its old land (the atlas pins it).
//
// Inside it lies the outer ring (zone "reach") and, round its centre, the capital's footprint: every section whose middle lies within
// `place.capital` sections of the centre. Phase 1 reserves the footprint and does not build it: the capital's sections are not entered
// (game.ts refuses the crossing, `text.sealed`), and the outer-ring sections beside them raise the Seam Wall along that edge
// (landscape.ts applyHomeworld), crowned by the capital's skyline, with a shut portal where the lane meets it.
//
// Pure data and geometry (imports only random.ts and far-realms.ts), so landscape.ts, atlas-colors.ts, landscape-render.ts,
// close-view-outdoor.ts and game.ts can all read it. Balance, colours and counts live in the tables below.
import { hashSeed } from "./random.js?v=r1549-bc419893ea2f";
import { FAR_REALMS, FAR_CIVS, FAR_DOMAINS, farCivCentre, farDomainCentre } from "./far-realms.js?v=r1549-bc419893ea2f";

export const MACHINE_HOMEWORLD = {
  version: 35, // the landscape version that first lays it
  id: "homeworld", // its region type (landscape.ts regionAt)
  name: "the Calcine", // the region's name (regionName; the story's name, docs/machine-homeworld-story.md)
  capitalName: "Sinter", // the capital (reserved for phase 3)
  citadelName: "the White Mitre", // the Queen's citadel inside the capital (phase 3+; named here so the record carries it)
  place: { min: 1320, span: 140, radius: 24, capital: 5.5, avoid: 6, tries: 24 },
  // the floor: plates of porcelain, patches of silver plating, a network of red sinew veins, sensor moss, and smooth avenues
  floor: { silver: { scale: 4.2, above: .66 }, vein: { scale: 6.5, width: .034 }, moss: { scale: 3.1, above: .73 } },
  // the lattice of plots the buildings and groves stand on: `cell` tiles a side (a section holds whole plots), a great plot is 2x2
  cell: 8, great: .3,
  // each plot's role, by weight; a great plot is a dome or a bishop dome
  roles: { dome: .2, bishop: .15, spire: .15, stepped: .12, grove: .2, open: .18 },
  // forms: footprint radius (tiles), height of the body above its base (tiles), the dais's steps (levels, each one tile wide), the
  // chance of a dais; `drum`: share of the height in the walled drum under a dome; `cleft`: the bishop dome's wedge (radians)
  forms: {
    dome: { r: [1.25, 1.8], h: [2.1, 3], dais: [1, 2], daisChance: .55, drum: .42 },
    bishop: { r: [1.3, 1.85], h: [2.8, 3.8], dais: [1, 2], daisChance: .5, drum: .3, cleft: .62 },
    spire: { r: [.7, 1], h: [3.8, 5.6], dais: [1, 1], daisChance: .35, drum: 0 },
    stepped: { r: [1.5, 2.05], h: [2.2, 3], dais: [1, 2], daisChance: .7, tiers: 3 },
    great: { r: [2, 2.5], h: [3.8, 5], dais: [1, 2], daisChance: .6, drum: .38, cleft: .58 },
  },
  jitter: .9, // how far a plot's form may stand off its middle (tiles)
  gap: 1, // open tiles kept between two forms' daises
  // the biomechanical flora: single blocked tiles with every neighbour open; `density` of open floor in a grove, `scatter` elsewhere
  flora: { kinds: [["sinewStalk", .44], ["silverFrond", .32], ["sensorBloom", .24]], density: .28, scatter: .035, max: 26 },
  // the Seam Wall round the capital: `depth` tiles deep along a shared edge, `levels` high; a skyline form every `every` tiles behind it
  wall: { depth: 3, levels: 5, every: 5, skyline: { r: [.8, 1.3], h: [4.5, 7.5], forms: ["spire", "bishop", "spire", "dome"] } },
  repairs: 30, // forms tried per section at most (each checked to cut nothing off)
  // creatures: the ordinary creatures of the Calcine are the Queen's machine thralls (machine-thralls.ts), already changed
  creatures: { thrallShare: 1 },
  weather: "motes",
  text: {
    arrive: "The ground turns to white plates, seamed with red that pulses faintly, and silver motes hang in the air. Spires and domes stand on every rise. This is the Machine Queen's own world: the Calcine.",
    sealed: "The Seam Wall rises sheer and seamless here; the portal is shut. Beyond it stands the Queen's city, Sinter, and it does not open to you. Not yet.",
    banner: "Machine homeworld",
  },
  // Version 36 (Tim 2026-12-10: "here and there they can be normal towns, they're like refugees... pretty rare though, more rare than
  // in other places"): a section of the Calcine keeps the world's ordinary hamlet roll only `keep` of the time (by its own hash), so
  // its towns are about a third as common as anywhere else (measured over three seeds: 2.7% of its sections against 8.7% round it and 8.9% near the Refuge; 14% at version 35); those that stand are refugees' (their label and their folk's talk).
  // pre-review r1226: a Pentagon or castle within `keepNear` sections of ground this journey saw before version 35 keeps standing in
  // the homeworld (the Pentagon hunts' farthest offer, pentagon.ts PENTAGON_FINDING.hunts.far), so old waysigns stay true
  keepNear: 44,
  hamlets: { version: 36, keep: .15, label: "Refugee",
    lines: ["We came in ahead of the white plates. Every season they reach a little further.", "The thralls walk past us mostly. Mostly.",
      "Don't drink from the red seams. Don't sleep beside them either.", "There was a village where the Wall stands now. We carried what we could.",
      "The silver motes get in everything. You stop noticing, which is worse.", "Somebody has to keep a fire lit out here that isn't hers."] },
};

// The palette (the Machine Queen's own: machine-queen-render.ts QUEEN_LOOK): porcelain white is the foundation, crimson the connective
// tissue; silver and black accents; a little blue in the sensors.
export const HOMEWORLD_LOOK = {
  plate: "#f1ece6", plateShade: "#d9d1c8", plateDeep: "#b3a79b", glaze: "#fbf8f4",
  sinew: "#8e1020", sinewLit: "#c21a2e", sinewDark: "#4c0710", seam: "#ff3b4e", seamHot: "#ffd0d4",
  silver: "#c9ced6", silverDark: "#8d949f", silverLit: "#eef1f5", black: "#17151a", blackLit: "#34303a",
  blue: "#3aa8ff", blueLit: "#a8e2ff", window: "#fff1ec", windowGlow: "#ffc8c8", shadow: "#2a141655",
  mote: "#e6ebf2", haze: "#b81c2e",
};

// The tile kinds. No kind here may contain "sea", "pit", "hole", "void", "abyss", "lava", "magma", "cinder", "ember", "water", "pool",
// "river", "gate", "sky" or "star": the Close View and the renderer read those as hazards or open air.
export const HOMEWORLD_WALKABLE = ["porcelainPlate", "silverPlate", "sinewVein", "porcelainCourt", "porcelainTerrace", "sensorMoss", "clinkerYard", "slipClay", "silverRung", "silverCrown"]; // clinkerYard: the Saggars' yard (calcine.ts); slipClay: the Slip Pits' raw clay (calcine-slip.ts); silverRung, silverCrown: the Signal Pylons' rungs and crowns (calcine-pylons.ts)
export const HOMEWORLD_LETHAL = ["slipMere"]; // the Slip Pits' meres of white slip (calcine-slip.ts): open ground that holds nothing up (landscape.ts LETHAL_KINDS)
export const HOMEWORLD_FORMS = ["porcelainDome", "bishopDome", "porcelainSpire", "steppedHall"]; // a building's footprint (blocked)
export const HOMEWORLD_FLORA = ["sinewStalk", "silverFrond", "sensorBloom"]; // a plant (blocked, one tile)
export const HOMEWORLD_BLOCKED = [...HOMEWORLD_FORMS, ...HOMEWORLD_FLORA, "sutureWall", "suturePortal", "porcelainBlock", "saggarStack", "mouldRack", "secondsShelf"]; // mouldRack: a rack of moulds in the Pattern Store (calcine-store.ts), drawn as a plant is; porcelainBlock: the old ground's ruins and section borders, recast; saggarStack: a stack of discarded saggars in the Saggars (calcine.ts), drawn as a plant is
export const FORM_KIND = { dome: "porcelainDome", bishop: "bishopDome", spire: "porcelainSpire", stepped: "steppedHall" };
// The Atlas colour of each kind (the two ends of its painted gradient, averaged; atlas-colors.ts).
export const HOMEWORLD_ATLAS = { porcelainPlate: "#e7e1dc", silverPlate: "#b9bec7", sinewVein: "#c9867f", porcelainCourt: "#f2eee9", porcelainTerrace: "#e2dbd4", sensorMoss: "#c9c4c8",
  porcelainDome: "#ece6e1", bishopDome: "#e9e2dc", porcelainSpire: "#dcd7d6", steppedHall: "#e4ddd6", sinewStalk: "#d1aaa6", silverFrond: "#a9afb9", sensorBloom: "#3d4a63",
  sutureWall: "#e0d6cf", suturePortal: "#9a2a34", porcelainBlock: "#d6cdc7", clinkerYard: "#6e6560", saggarStack: "#a8825e", slipClay: "#c4b8a8", slipMere: "#f4f2ec", mouldRack: "#cfc6b8", secondsShelf: "#d8cfc0", silverRung: "#5c5f66", silverCrown: "#c9ced6" };
export const HOMEWORLD_REGION_ATLAS = "#e6c8cc"; // the region's own colour (landscape.ts REGION_GROUNDS)

// ---------------------------------------------------------------- where it lies
const centres = new Map();
const frac = (seed, k) => (hashSeed(`${seed}:machine-homeworld:v1:${k}`) % 100003) / 100003;
// The centre (section units, integers) and size; the first of `tries` bearings clear of every far civilisation and domain. Pure.
export function homeworldCentre(seed) {
  const key = String(seed); let c = centres.get(key); if (c) return c;
  const P = MACHINE_HOMEWORLD.place; let best = null;
  for (let k = 0; k < P.tries; k++) {
    const a = frac(seed, `bearing:${k}`) * Math.PI * 2, d = P.min + frac(seed, `distance:${k}`) * P.span, rx = Math.round(Math.cos(a) * d), ry = Math.round(Math.sin(a) * d);
    let clear = Infinity;
    for (const id of Object.keys(FAR_CIVS)) { if (FAR_CIVS[id].late) continue; /* 2026-12-28: a civilisation or domain added after this placement was pinned never moves it */ const q = farCivCentre(seed, id); clear = Math.min(clear, Math.hypot(rx - q.rx, ry - q.ry) - q.radius - P.radius); }
    for (const id of Object.keys(FAR_DOMAINS)) { if (FAR_DOMAINS[id].late) continue; const q = farDomainCentre(seed, id); clear = Math.min(clear, Math.hypot(rx - q.rx, ry - q.ry) - P.radius); }
    if (!best || clear > best.clear) best = { rx, ry, clear, tries: k + 1 };
    if (clear >= P.avoid) break;
  }
  c = { rx: best.rx, ry: best.ry, radius: P.radius, capital: P.capital, clear: best.clear }; if (centres.size >= 64) centres.clear(); centres.set(key, c); return c;
}
// How far a point (section units, a section's middle at rx + .5) lies from the centre's middle, in sections.
export function homeworldDistance(seed, sx, sy) { const c = homeworldCentre(seed); return Math.hypot(sx - c.rx - .5, sy - c.ry - .5); }
// Whether a point (section units) lies in the Machine Homeworld (its region, from version 35).
export const inHomeworld = (seed, sx, sy) => homeworldDistance(seed, sx, sy) <= MACHINE_HOMEWORLD.place.radius;
// Version 36: whether a section's ordinary hamlet roll stands (settlements.ts hamletSection) on ground laid at landscape version
// `version`: always outside the homeworld (by its middle) and on older ground; inside it from version 36, `hamlets.keep` of the time.
export function homeworldHamletKept(seed, rx, ry, version) { const H = MACHINE_HOMEWORLD.hamlets;
  if (!(version >= H.version) || !inHomeworld(seed, rx + .5, ry + .5)) return true; return (hashSeed(`${seed}:mh:hamlet:v${H.version}:${rx}:${ry}`) % 10007) / 10007 < H.keep; }
// A whole section's zone, by its middle: "capital" (reserved, not entered), "reach" (the outer ring), or null.
export function homeworldZone(seed, rx, ry) {
  const d = homeworldDistance(seed, rx + .5, ry + .5), P = MACHINE_HOMEWORLD.place;
  return d <= P.capital ? "capital" : d <= P.radius ? "reach" : null;
}
export const isCapitalSection = (seed, rx, ry) => homeworldZone(seed, rx, ry) === "capital";
// Sealed: a capital section, unless this journey already saw it with an older landscape version (pinned ground stays as it was).
// The crossing refusal (game.ts capitalSealed) and the waymarks (world.ts wayfindingTargets: none ever points into it) read it.
export function capitalSealed(save, seed, rx, ry) { if (!isCapitalSection(seed, rx, ry)) return false; const a = save?.atlas?.[`${rx},${ry}`]; return !(a && (a.landscapeVersion || 0) < MACHINE_HOMEWORLD.version); }
// Old ground beside the capital (pre-review r1226): the sides of an outer-ring section whose capital neighbour is NOT sealed (that
// journey saw it before version 35). The Seam Wall is not raised along them (landscape.ts applyHomeworld), so a Wayfarer crossing
// out of that old ground never lands in the wall, and the two sections agree about their open edge. Null when there are none.
export function unsealedSides(save, seed, rx, ry) { if (!save?.atlas || homeworldZone(seed, rx, ry) !== "reach") return null; let out = null;
  for (const [side, dx, dy] of [["north", 0, -1], ["south", 0, 1], ["west", -1, 0], ["east", 1, 0]]) if (isCapitalSection(seed, rx + dx, ry + dy) && !capitalSealed(save, seed, rx + dx, ry + dy)) (out ||= {})[side] = true;
  return out; }
// Old ground near the homeworld (pre-review r1226): the sections this journey saw before version 35 within `keepNear` sections of the
// homeworld's edge (per save, kept while its atlas is the same object). A Pentagon or castle near any of them keeps standing in the
// homeworld (game.ts homeworldGround), so a waysign, a sigil read or a hunt from that old ground never points at nothing.
const oldNear = new WeakMap();
export function oldGroundNear(save, seed, rx, ry, reach = MACHINE_HOMEWORLD.keepNear) {
  const atlas = save?.atlas; if (!atlas) return false; let list = oldNear.get(atlas);
  if (!list) { const c = homeworldCentre(seed), R = MACHINE_HOMEWORLD.place.radius + MACHINE_HOMEWORLD.keepNear + 3; list = [];
    for (const [k, a] of Object.entries(atlas)) { if (!a || (a.landscapeVersion || 0) >= MACHINE_HOMEWORLD.version) continue; const [x, y] = k.split(",").map(Number); if (Math.hypot(x - c.rx, y - c.ry) <= R) list.push([x, y]); }
    oldNear.set(atlas, list); }
  return list.some(([x, y]) => Math.hypot(x - rx, y - ry) <= reach); }
// The capital's reserved footprint: its sections, in rows (bounded: about pi * capital^2, under a hundred). Pure.
export function capitalFootprint(seed) {
  const c = homeworldCentre(seed), R = Math.ceil(MACHINE_HOMEWORLD.place.capital) + 1, out = [];
  for (let y = c.ry - R; y <= c.ry + R; y++) for (let x = c.rx - R; x <= c.rx + R; x++) if (isCapitalSection(seed, x, y)) out.push({ rx: x, ry: y });
  return out;
}
// The sides of an outer-ring section that face the capital (the Seam Wall stands along each), and its corners that touch only a capital
// section diagonally (the wall turns there). Pure; neighbours agree, since both read the same geometry.
export function wallSides(seed, rx, ry) {
  if (homeworldZone(seed, rx, ry) !== "reach") return null;
  const cap = (x, y) => isCapitalSection(seed, x, y), sides = { north: cap(rx, ry - 1), south: cap(rx, ry + 1), west: cap(rx - 1, ry), east: cap(rx + 1, ry) };
  const corners = { nw: !sides.north && !sides.west && cap(rx - 1, ry - 1), ne: !sides.north && !sides.east && cap(rx + 1, ry - 1), sw: !sides.south && !sides.west && cap(rx - 1, ry + 1), se: !sides.south && !sides.east && cap(rx + 1, ry + 1) };
  return Object.values(sides).some(Boolean) || Object.values(corners).some(Boolean) ? { ...sides, corners } : null;
}
// The record a section of the Machine Homeworld carries (map.homeworld; later phases read the capital from it).
export function homeworldRecord(seed, rx, ry) {
  const c = homeworldCentre(seed), zone = homeworldZone(seed, rx, ry);
  return { v: 1, zone: zone || "fringe", capital: { rx: c.rx, ry: c.ry, radius: MACHINE_HOMEWORLD.place.capital, name: MACHINE_HOMEWORLD.capitalName, citadel: MACHINE_HOMEWORLD.citadelName }, centre: { rx: c.rx, ry: c.ry, radius: c.radius } };
}
// Sanity for tests: every far civilisation and domain lies outside it, and it lies past the far realms' start.
export const homeworldInner = (seed) => Math.hypot(homeworldCentre(seed).rx, homeworldCentre(seed).ry) - MACHINE_HOMEWORLD.place.radius;
export const HOMEWORLD_PAST = FAR_REALMS.start;

// ---------------------------------------------------------------- its creatures
// Whether a section's creature should stand there as one of the Queen's machine thralls (the share is hashed per creature).
export function homeworldThrallRoll(seed, rx, ry, id) { return (hashSeed(`${seed}:machine-homeworld:thrall:${rx}:${ry}:${id}`) % 1000) / 1000 < MACHINE_HOMEWORLD.creatures.thrallShare; }
