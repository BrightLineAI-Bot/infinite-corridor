// The Bonewild (Tim, 2026-12-25: "a new type of dungeon that just has dinosaurs in it... an open field, or a forest or jungle, or a
// cave, or a lava field... lots of dinosaurs; the dinosaurs are the primary monsters, so they can be weaker versions of them. And there
// can be a couple of world-boss-level dinosaurs in there... most of the dinosaurs you encounter will be in their skeleton forms... good
// and bad Triceratops... different areas with different dinosaur packs... the Spinosaurus could come in and try to start eating a bunch
// of Pachys... open regions, a dinosaur world, prehistoric hunts, lava spires... It'll still have the guardian, entry and exit, the cache
// and so on... no other creatures other than dinosaurs, though the lemurs can show up, and the fleshy Mire Croc, but not the Augerjaw.
// The Foundry Bailiffs can show up in these too, and the other ones that can show up in any dungeon... You can use Close View in this one").
//
// A rare crossing, rolled once when an ordinary crossing is first generated from this version on (`dinoWilds` on its history: the
// version, 0 for none; a crossing generated before has no pin and never becomes one). It is not a new engine: the map is an open
// stretch of the world's own ground (40 by 40, landscape tiles, both views draw them as a section's), split into a few AREAS by
// ridges (the biome's walls) with passes between them; each area holds its own PACK of dinosaurs, weaker than the roaming beasts
// (DINO_WILDS.roles.pack); one area is the GUARDIAN's (a world-beast-strength dinosaur, the crossing's gateWarden, its cache beside it),
// and now and then a ROAMER of nearly that strength walks one of the others. Most dinosaurs that have a skeleton form wear it
// (`dinoBones`: the Spinosaurus's and the Pachydomus's own fossil forms, the Ancient Ankylosaurus's and the Triceratops's bone forms).
// No robot forms: a Pachydomus here never plates itself. The hunt (a Spinosaurus among Pachydomi) is the dino duel's own (dino-duel.ts).
// Besides dinosaurs only the lemurs, the Loamwake (mireCroc, never the Augerjaw) and the Foundry Bailiffs are laid (`extras`), and the
// world beasts that come to any crossing (the Psychic Crystal by deep water, a Void Walker's retreat) still may (game.ts loadArea).
// The route is proved on foot (dinoWildsRoute: four-way steps on open, non-lethal ground; no jump, no tool, no mount): the exit, the
// guardian, the cache and every pack are reached from the entry, or the map is not laid.
// Pure and deterministic on (seed, id, version). Bounded: one layout, a fixed number of breadth-first passes over 1,600 tiles.
import { hashSeed } from "./random.js?v=r1446-95427bcfad6b";
import { sectionRegion } from "./landscape.js?v=r1446-95427bcfad6b";

const f = (o) => { for (const v of Object.values(o)) if (v && typeof v === "object" && !Object.isFrozen(v)) f(v); return Object.freeze(o); };

export const DINO_WILDS = f({
  version: 1,
  regionsVersion: 46, // the world regions read for the biome's lean (landscape.ts sectionRegion at this version), pinned so it never moves
  rate: 1 / 20, // of the ordinary crossings first generated from this version on (none a Grove Ascent or another special crossing)
  minRing: 6, // never nearer the hometown than this many sections (the roaming dinosaurs' own minDepth: world-beasts.ts)
  size: 40,
  // the biomes: their ground, their walls (the ridges between areas and the border), their scattered blocks, their wadeable pools,
  // their lethal ground (lava, deep water: never on the route), the sky both views draw, and the regions that lean to them
  biomes: {
    plain: { name: "Bonewild Plain", weight: 1, ground: { kind: "savannaGrass", landscape: "savanna" }, alt: { kind: "alpineGrass", share: .18 }, bones: { kind: "ossuary", share: .05 },
      wall: { kind: "crag" }, block: { kind: "acacia", landscape: "savanna", share: .06 }, pool: { kind: "wateringHole", landscape: "savanna", share: .05 }, lethal: null,
      sky: { biome: "savanna", mood: "day" }, lean: ["savanna", "wild", "desert", "terraces", "glasslands", "heartland", "lakes"],
      text: "Grass to the knee, and bones in it: a whole plain of them, and some of them walking." },
    jungle: { name: "Bonewild Tangle", weight: 1, ground: { kind: "jungleFloor", landscape: "jungle" }, alt: { kind: "forestFloor", share: .2 }, bones: { kind: "ossuary", share: .03 },
      wall: { kind: "buttressRoot", landscape: "jungle" }, block: { kind: "buttressRoot", landscape: "jungle", share: .04 }, pool: { kind: "jungleMire", landscape: "jungle", share: .06 }, lethal: { kind: "dungeonWater", share: .03 },
      trees: { share: .07, forms: ["canopy", "canopy", "spindle", "shrub"] },
      sky: { biome: "karst", mood: "day" }, lean: ["jungle", "forest", "amber", "fungal", "swamp", "fog", "isles"],
      text: "Fern and cycad over your head, and something heavy breathing in it." },
    cave: { name: "Bonewild Cavern", weight: 1, ground: { kind: "chasmLedge" }, alt: { kind: "riverStone", share: .15 }, bones: { kind: "ossuary", share: .12 },
      wall: { kind: "chasmWall" }, block: { kind: "geodeCluster", share: .04 }, pool: null, lethal: { kind: "dungeonWater", share: .035 },
      glow: { kind: "glowcap", share: .02 },
      sky: { biome: "fungal", mood: "night" }, lean: ["mountains", "crystal", "frost", "salt", "pillars", "lunar", "alien", "ranges", "glacier"],
      text: "A cavern the size of a valley, its floor all old bone. The bones are not all lying still." },
    lava: { name: "Bonewild Cinders", weight: 1, ground: { kind: "ashSlope" }, alt: { kind: "basalt", share: .2 }, bones: { kind: "ossuary", share: .04 },
      wall: { kind: "volcanicRim" }, block: { kind: "obsidianShard", landscape: "obsidian", share: .07 /* the lava spires */ }, pool: null, lethal: { kind: "lava", share: .07 },
      sky: { biome: "volcanic", mood: "sunset" }, lean: ["volcanic", "ashfields", "emberlands", "obsidian", "magma", "reckoning"],
      text: "Ash underfoot, lava between black spires, and the old bones of the field getting up to meet you." },
  },
  leanShare: .6, // of the crossings in a leaning region, the share that take that region's biome (the rest draw from every biome by weight)
  // the plan: `areas` [lo, hi] pack areas between the entry's and the guardian's, each a cell round its centre (nearest centre wins),
  // a ridge `ridge` tiles thick where two cells meet, a pass `pass` tiles across in it on each link (the chain, and `loops` extra links)
  plan: { areas: [3, 4], ridge: 1.15, pass: 1.7, loops: 1, edge: 3, jitter: .16, clear: 3.2, carve: 1 },
  // the packs, by biome weight: each member a kind, a count [lo, hi] and the share of it laid in bones (kinds with a bone form only)
  packs: [
    { id: "domes", members: [{ kind: "pachy", n: [2, 3], bones: .75 }], weights: { plain: 2, jungle: 2, cave: 3, lava: 2 } },
    { id: "hunt", hunt: true, members: [{ kind: "spinoRex", n: [1, 1], bones: .6 }, { kind: "pachy", n: [2, 2], bones: .6 }], weights: { plain: 2, jungle: 2, cave: 1, lava: 2 } },
    { id: "herdGood", members: [{ kind: "triceratops", n: [2, 3], bones: .5, disposition: "good" }], weights: { plain: 3, jungle: 2, cave: 1, lava: 1 } },
    { id: "herdBad", members: [{ kind: "triceratops", n: [2, 3], bones: .75, disposition: "bad" }], weights: { plain: 2, jungle: 2, cave: 2, lava: 2 } },
    { id: "clubs", members: [{ kind: "ankylo", n: [1, 2], bones: .75 }], weights: { plain: 1, jungle: 1, cave: 3, lava: 3 } },
    { id: "plates", members: [{ kind: "wildStego", n: [1, 1], bones: 0 }, { kind: "pachy", n: [1, 1], bones: .75 }], weights: { plain: 1, jungle: 2, cave: 1, lava: 1 } },
    { id: "garden", members: [{ kind: "earthApato", n: [1, 1], bones: 0 }, { kind: "triceratops", n: [1, 2], bones: .5, disposition: "good" }], weights: { plain: 1, jungle: 3, cave: 0, lava: 0 } },
  ],
  // the guardian (one: world-beast strength, its cache beside it) and the roamer (now and then a second, nearly as strong), by biome
  guardian: { kinds: { plain: ["spinoRex", "ankylo", "wildStego", "pachy"], jungle: ["spinoRex", "earthApato", "wildStego"], cave: ["pachy", "ankylo", "spinoRex"], lava: ["spinoRex", "ankylo", "pachy"] }, bones: .6 },
  roamer: { chance: .45, kinds: ["spinoRex", "ankylo", "pachy", "wildStego"], bones: .6 },
  // the kinds that have a skeleton form here, and what it is; every other kind is laid in flesh
  bones: { spinoRex: "fossil", pachy: "fossil", ankylo: "bones", triceratops: "bones" },
  // strength (Tim, 2026-12-25: "they're in packs so they don't have to be super strong... I don't like tuning to health. Tune it to stats,
  // just how many stat points you have... If we're going to tune it, just 30 percent"): a share of the full dinosaur, which is the
  // roaming beast's own vitals (world-beasts.ts beastProfileVitals: Beast Torment's average build at her stat-point total, stages.ts
  // statPointTotal and beastThreatReference; never her health, guard, weapon or level), and the beasts' own regional ramp from ring 100
  // (game.ts regionalScale). A pack dinosaur is 30% of it, health and blow; the roamer its old .75 / .85; the guardian the whole.
  roles: { pack: { hp: .3, damage: .3 }, roamer: { hp: .75, damage: .85 }, guardian: { hp: 1, damage: 1 } },
  // the Triceratops has no roaming beast: its own profile (the shape of a world beast's row)
  trikeProfile: { hitsToKill: 40, hpPerLevel: 18, damageShare: .16, speed: 1, attackGap: .3, staggerResistance: .8 },
  // The herders (Tim, 2026-12-25: "the Gate Revenants are like dino wranglers. They herd the dinosaurs... The dinosaurs are their food
  // source, or something important to their economy or civilization"): the Gate Revenant comes to a Bonewild far more often than to any
  // other crossing (`perThousand`, pinned as the history's gatePredatorSpawnThreshold and read on the Revenant's own roll, against 24 in
  // a crossing first generated today), and stands with a pack as its herder; more come by `more` (each per thousand of those before
  // it), never more than `max` (the horde's own HORDE.active: each hunts from anywhere once roused) nor one a pack. Then (Tim: "The
  // Revenants can be pretty aggressive. They can direct the dinosaurs to use group tactics and swarm tactics... They're here to fight
  // me and keep me away from their dinosaurs"): a herder rouses at `sight` tiles (or wounded, or on the dungeon's hunting clock), never
  // stalking, and sends its herd at her; while it lives its pack fights as a squad (`dinoHerded`: enemy-behaviour.ts family `herd`,
  // squad-tactics.ts role flank: the pincer, tokens, taking turns, closing in), bone and flesh alike; dinosaurs never fight it (nor it
  // them). If it falls its pack loses that (game.ts defeatEnemy: `dinoHerded` cleared) and breaks loose, each fighting on alone.
  herders: { perThousand: 750, more: [600, 400], max: 3, gap: [1.6, 2.8], sight: 11 },
  // the creatures besides dinosaurs (one group at most a crossing), by biome weight
  extras: { none: { plain: 5, jungle: 4, cave: 6, lava: 6 }, lemurs: { plain: 3, jungle: 4, cave: 1, lava: 0 }, croc: { plain: 2, jungle: 3, cave: 1, lava: 0 }, bailiffs: { plain: 1, jungle: 1, cave: 1, lava: 1 },
    lemurN: [3, 4], crocKind: "mireCroc",
    // the Bailiffs and the Loamwake here are dungeon creatures (`dungeonKin`, as crossing variety version 2 lays the Bailiffs and the
    // Augerjaw: game.ts createEnemyFromSpawn, croc-burrow.ts tuneCrossingCroc and its look-ahead before a dive), never overworld
    // strength: the Bailiffs take crossing variety's own `bailiffs` vitals; the Loamwake these, the Augerjaw's a little lighter
    kin: { bailiffs: "bailiffs", loamwake: { vitals: { hp: 380, damage: 16 } } } },
  // phones: at most this many creatures awake at once here (game.ts activeDungeonEnemies), and at most `maxSpawns` laid
  activeCap: 6, maxSpawns: 16,
  spread: { pack: [1.6, 3.4], apart: 2.4 },
  // Close View's skinned bodies here (close-view.ts admitBeasts: elsewhere BEAST_SLOT.maxBeasts, 2), by tier
  closeView: { beasts: { full: 3, balanced: 3, low: 2 } },
  names: { spinoRex: ["Spinosaurus", "Bone Spinosaurus"], pachy: ["Pachydomus", "Bone Pachydomus"], ankylo: ["Ankylosaurus", "Bone Ankylosaurus"], triceratops: ["Triceratops", "Bone Triceratops"],
    wildStego: ["Stegosaurus", "Stegosaurus"], earthApato: ["Apatosaurus", "Apatosaurus"] },
  text: { herders: "Tall shapes walk among the herds, turning them: Gate Revenants, keeping their beasts.", herdLoose: "Its herder fallen, the herd breaks loose!",
    herderLore: "In the Bonewild the Gate Revenants keep herds. They walk among the dinosaurs and turn them, and the beasts go where they are turned. What the herds are for, no one has seen.",
    name: "The Bonewild", guardian: "Bonewild Tyrant", exit: "Back to the world", cache: "Tyrant's cache", lore: "An open country under the corridor, older than anything that walks it. Most of what walks it is bones." },
});

const W = DINO_WILDS.size, N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]], idx = (x, y) => y * W + x;
const frac = (s) => (hashSeed(s) % 100000) / 100000;
const LETHAL = new Set(["lava", "dungeonWater"]);
export const isDinoWildsMap = (map) => !!map?.dinoWilds;
export const DINO_BONE_KINDS = Object.freeze(Object.keys(DINO_WILDS.bones));
export const DINO_WILD_KINDS = Object.freeze([...new Set(DINO_WILDS.packs.flatMap((p) => p.members.map((m) => m.kind)).concat(Object.values(DINO_WILDS.guardian.kinds).flat(), DINO_WILDS.roamer.kinds))]);

// The crossing's section from its id (dungeon:<seed>:g<n>:<rx>:<ry>:<object>), or null.
export function wildsSectionOf(id) { const m = String(id || "").match(/^dungeon:[^:]*:g\d+:(-?\d+):(-?\d+):/); return m ? { rx: Number(m[1]), ry: Number(m[2]) } : null; }
export function wildsRing(id) { const s = wildsSectionOf(id); return s ? Math.abs(s.rx) + Math.abs(s.ry) : 0; }
// Is this crossing a Bonewild, and which biome? Pure on the seed and the id. Returns the biome's id, or null.
export function dinoWildsRoll(seed, id) {
  const D = DINO_WILDS, s = wildsSectionOf(id); if (!s || Math.abs(s.rx) + Math.abs(s.ry) < D.minRing) return null;
  if (frac(`${seed}:dino-wilds:v${D.version}:${id}`) >= D.rate) return null;
  let region = null; try { region = sectionRegion(seed, s.rx, s.ry, D.regionsVersion)?.type || null; } catch { region = null; }
  const leaning = Object.keys(D.biomes).find((b) => D.biomes[b].lean.includes(region));
  if (leaning && frac(`${seed}:dino-wilds:lean:v${D.version}:${id}`) < D.leanShare) return leaning;
  return weighted(Object.keys(D.biomes).map((b) => [b, D.biomes[b].weight]), `${seed}:dino-wilds:biome:v${D.version}:${id}`);
}
function weighted(rows, key) { const total = rows.reduce((a, [, w]) => a + Math.max(0, w), 0); if (!(total > 0)) return null; let r = frac(key) * total; for (const [k, w] of rows) { if (w <= 0) continue; r -= w; if (r < 0) return k; } return rows.filter(([, w]) => w > 0).at(-1)[0]; }

// ---------------------------------------------------------------- the route (the solver)
// Open ground: not blocked, not lethal. Four-way steps (the map is flat: no level to climb). From `from` (tile indices), a Uint8Array.
export const wildsOpen = (t) => !!t && !t.blocked && !LETHAL.has(t.kind);
export function wildsReach(map, from) {
  const T = map.tiles, n = T.length, w = Number(map.width) || W, seen = new Uint8Array(n), q = [];
  for (const i of from) if (i >= 0 && i < n && wildsOpen(T[i]) && !seen[i]) { seen[i] = 1; q.push(i); }
  for (let h = 0; h < q.length; h++) { const i = q[h], x = i % w, y = (i - x) / w;
    for (const [dx, dy] of N4) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= w || ny >= w) continue; const j = ny * w + nx; if (!seen[j] && wildsOpen(T[j])) { seen[j] = 1; q.push(j); } } }
  return seen;
}
// Everything that matters reached from the entry on foot: the exit, the guardian, the cache, every creature laid and every object.
export function dinoWildsRoute(map) {
  if (!map?.dinoWilds || !map.entry) return false; const w = Number(map.width) || W, seen = wildsReach(map, [idx(map.entry.x, map.entry.y)]);
  const ok = (q) => seen[Math.round(q.y) * w + Math.round(q.x)] === 1;
  return ok(map.entry) && (map.objects || []).every((o) => o.kind === "tree" || ok(o)) && (map.enemySpawns || []).every(ok); // a tree stands on its own blocked tile (scenery)
}

// ---------------------------------------------------------------- the generator
function floorTile(B, x, y, seed, id) {
  const r = frac(`${seed}:${id}:wilds-floor:${x}:${y}`), g = B.ground, alt = B.alt, bones = B.bones;
  const kind = bones && r < bones.share ? bones.kind : alt && r < (bones?.share || 0) + alt.share ? alt.kind : g.kind;
  return { x, y, kind, blocked: false, elev: 0, detail: (x * 5 + y * 11) % 4, ...(kind === g.kind && g.landscape ? { landscape: g.landscape } : {}) };
}
const wallTile = (B, x, y) => ({ x, y, kind: B.wall.kind, blocked: true, elev: 0, detail: (x * 7 + y * 3) % 4, ...(B.wall.landscape ? { landscape: B.wall.landscape } : {}) });
// The plan's centres: the entry's on a hashed side, the guardian's across from it, the pack areas spread between (jittered).
function centres(seed, id, n) {
  const P = DINO_WILDS.plan, side = hashSeed(`${seed}:${id}:wilds-side`) % 4, lo = P.edge + 2, hi = W - 1 - P.edge - 2, mid = (W - 1) / 2;
  const at = (u, v) => { const j = (k) => (frac(`${seed}:${id}:wilds-jit:${k}:${u.toFixed(2)}:${v.toFixed(2)}`) - .5) * 2 * P.jitter * (hi - lo); let x = lo + u * (hi - lo) + j("x"), y = lo + v * (hi - lo) + j("y"); [x, y] = side === 0 ? [x, y] : side === 1 ? [W - 1 - y, x] : side === 2 ? [W - 1 - x, W - 1 - y] : [y, W - 1 - x]; return { x: Math.round(Math.max(lo, Math.min(hi, x))), y: Math.round(Math.max(lo, Math.min(hi, y))) }; };
  void mid;
  const entry = at(.5, 0), boss = at(.5, 1), packs = [];
  // the pack areas: a zigzag between the two (left, right, left...), so the way winds across the country
  for (let k = 0; k < n; k++) { const v = (k + 1) / (n + 1), u = k % 2 ? .82 : .18; packs.push(at(u, v)); }
  return [entry, ...packs, boss];
}
export function generateDinoWilds(seed, id, biome = "plain", version = DINO_WILDS.version) {
  const D = DINO_WILDS, B = D.biomes[biome] || D.biomes.plain, P = D.plan, key = `${seed}:${id}:wilds:v${version}`;
  const nPacks = P.areas[0] + hashSeed(`${key}:areas`) % (P.areas[1] - P.areas[0] + 1), C = centres(seed, id, nPacks), last = C.length - 1;
  const tiles = []; for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) tiles.push(x === 0 || y === 0 || x === W - 1 || y === W - 1 ? wallTile(B, x, y) : floorTile(B, x, y, seed, id));
  const cell = new Int8Array(W * W), near2 = new Float32Array(W * W);
  // near2: the distance to the bisector between the nearest centre and the second nearest ((b² - a²) / 2|AB|), so a ridge keeps its width
  for (let i = 0; i < W * W; i++) { const x = i % W, y = (i - x) / W; let a = Infinity, b = Infinity, k = 0, k2 = 0; C.forEach((c, j) => { const d = Math.hypot(c.x - x, c.y - y); if (d < a) { b = a; k2 = k; a = d; k = j; } else if (d < b) { b = d; k2 = j; } }); cell[i] = k; near2[i] = (b * b - a * a) / (2 * (Math.hypot(C[k].x - C[k2].x, C[k].y - C[k2].y) || 1)); }
  // the ridges between areas (the biome's wall), then the passes on the links: the chain, and `loops` extra links between non-neighbours
  for (let i = 0; i < W * W; i++) if (near2[i] < P.ridge && tiles[i].blocked === false) Object.assign(tiles[i], wallTile(B, i % W, (i - i % W) / W));
  const links = []; for (let k = 0; k < last; k++) links.push([k, k + 1]);
  for (let l = 0; l < P.loops; l++) { const a = 1 + hashSeed(`${key}:loop:${l}`) % Math.max(1, last - 2), b = Math.min(last, a + 2); if (b > a + 1) links.push([a, b]); }
  const carve = (cx, cy, r) => { for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) { if (x < 1 || y < 1 || x > W - 2 || y > W - 2 || Math.hypot(x - cx, y - cy) > r) continue; const t = tiles[idx(x, y)]; if (t.blocked || LETHAL.has(t.kind)) Object.assign(tiles[idx(x, y)], floorTile(B, x, y, seed, id), { pass: true }); else t.pass = true; } };
  for (const [a, b] of links) { // the pass: on the boundary nearest the link's midpoint, carved along the link through the ridge
    const A = C[a], Bc = C[b]; let best = -1, bd = Infinity; for (let i = 0; i < W * W; i++) { if (!(near2[i] < P.ridge) || !(cell[i] === a || cell[i] === b)) continue; const x = i % W, y = (i - x) / W, d = Math.hypot(x - (A.x + Bc.x) / 2, y - (A.y + Bc.y) / 2); if (d < bd) { bd = d; best = i; } }
    if (best < 0) continue; const bx = best % W, by = (best - bx) / W, dx = Bc.x - A.x, dy = Bc.y - A.y, l = Math.hypot(dx, dy) || 1;
    for (let s = -P.ridge * 3; s <= P.ridge * 3; s += .5) carve(bx + dx / l * s, by + dy / l * s, P.pass); }
  // the country inside each area: scattered blocks (and trees), wadeable pools and lethal ground, never near a centre or in a pass
  const clearOf = (x, y) => C.every((c) => Math.hypot(c.x - x, c.y - y) > P.clear);
  const objects = [];
  for (let i = 0; i < W * W; i++) { const t = tiles[i], x = i % W, y = (i - x) / W; if (t.blocked || t.pass || !clearOf(x, y)) continue;
    const r = frac(`${key}:dress:${x}:${y}`), L = B.lethal, K = B.block, Pl = B.pool, Tr = B.trees, G = B.glow; let at = 0;
    if (L && r < (at += L.share)) { if (lethalPatch(seed, id, x, y)) Object.assign(t, { kind: L.kind, landscape: undefined }); continue; }
    if (K && r < (at += K.share)) { Object.assign(t, { kind: K.kind, blocked: true, ...(K.landscape ? { landscape: K.landscape } : {}) }); continue; }
    if (Pl && r < (at += Pl.share)) { Object.assign(t, { kind: Pl.kind, ...(Pl.landscape ? { landscape: Pl.landscape } : {}) }); continue; }
    if (G && r < (at += G.share)) { Object.assign(t, { kind: G.kind, blocked: true }); continue; }
    if (Tr && r < (at += Tr.share)) { const form = Tr.forms[hashSeed(`${key}:tree:${x}:${y}`) % Tr.forms.length]; t.blocked = true; t.treeBase = true; objects.push({ id: `wilds-tree-${x}-${y}`, kind: "tree", x, y, state: "standing", actions: [], environmental: true, forest: true, jungle: true, vegetationForm: form, scale: form === "canopy" ? 1.3 : form === "shrub" ? .8 : 1.1 }); } }
  for (const t of tiles) if (t.landscape === undefined) delete t.landscape;
  // lethal ground grows into small pools round its seeds (one more ring where a second hash agrees), never into a pass or a clearing
  for (let i = 0; i < W * W; i++) { const t = tiles[i]; if (!LETHAL.has(t.kind) || t.grown) continue; const x = i % W, y = (i - x) / W;
    for (const [dx, dy] of N4) { const n = tiles[idx(x + dx, y + dy)]; if (!n || n.blocked || n.pass || LETHAL.has(n.kind) || !clearOf(x + dx, y + dy) || x + dx < 2 || y + dy < 2 || x + dx > W - 3 || y + dy > W - 3) continue; if (frac(`${key}:grow:${x + dx}:${y + dy}`) < .55) Object.assign(n, { kind: t.kind, grown: true }); delete n.landscape; } }
  for (const t of tiles) delete t.grown;
  // every centre joined to the entry: a straight run carved from an unreached centre to the nearest reached tile (bounded: one per centre)
  for (let k = 1; k < C.length; k++) { const seen = wildsReach({ tiles, width: W }, [idx(C[0].x, C[0].y)]); if (seen[idx(C[k].x, C[k].y)] && wildsOpen(tiles[idx(C[k].x, C[k].y)])) continue;
    let best = -1, bd = Infinity; for (let i = 0; i < W * W; i++) if (seen[i]) { const d = Math.hypot(i % W - C[k].x, Math.floor(i / W) - C[k].y); if (d < bd) { bd = d; best = i; } }
    if (best < 0) continue; const bx = best % W, by = Math.floor(best / W), l = Math.max(1, Math.ceil(bd * 2)); for (let s = 0; s <= l; s++) carve(C[k].x + (bx - C[k].x) * s / l, C[k].y + (by - C[k].y) * s / l, P.carve); }
  for (const [x, y] of C.map((c) => [c.x, c.y])) carve(x, y, P.clear - .6); // each area's own clearing
  // ground no one can reach is filled in (nothing is ever laid where the entry cannot walk)
  { const seen = wildsReach({ tiles, width: W }, [idx(C[0].x, C[0].y)]); for (let i = 0; i < W * W; i++) { const t = tiles[i]; if (!seen[i] && !t.blocked && !LETHAL.has(t.kind)) Object.assign(t, wallTile(B, i % W, (i - i % W) / W)); } }
  for (const t of tiles) { delete t.pass; if (!t.landscape) t.landscape = "wilds"; } // every tile is the world's own ground (both views paint it as a section's: landscape-render.ts PAINT)
  // objects left on a filled tile go (a tree's own blocked tile is never filled: it was blocked already)
  const map = { id, seed, name: B.name, recipe: "dino-wilds", identity: "an open country of old bones", danger: "beasts", width: W, height: W, tiles, objects, enemySpawns: [], exits: {},
    entry: { x: C[0].x, y: C[0].y }, landscape: { version: 46, biome: B.sky.biome, name: B.name }, skyMood: B.sky.mood, activeEnemyCap: D.activeCap,
    dinoWilds: { version, biome, areas: C.map((c, k) => ({ x: c.x, y: c.y, role: k === 0 ? "entry" : k === last ? "guardian" : "pack" })), ring: wildsRing(id) } };
  const reach = wildsReach(map, [idx(C[0].x, C[0].y)]), busy = [];
  const free = (x, y, gap = 1.4) => x >= 2 && y >= 2 && x <= W - 3 && y <= W - 3 && reach[idx(x, y)] && N4.every(([dx, dy]) => wildsOpen(tiles[idx(x + dx, y + dy)])) && busy.every((q) => Math.hypot(q.x - x, q.y - y) >= gap);
  const spot = (cx, cy, k, [r0, r1], gap) => { for (let n = 0; n < 48; n++) { const a = frac(`${key}:spot:${k}:a:${n}`) * Math.PI * 2, r = r0 + (r1 - r0) * frac(`${key}:spot:${k}:r:${n}`), x = Math.round(cx + Math.cos(a) * r), y = Math.round(cy + Math.sin(a) * r); if (free(x, y, gap)) { busy.push({ x, y }); return { x, y }; } }
    for (let r = 0; r < 8; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const x = cx + dx, y = cy + dy; if (free(x, y, gap)) { busy.push({ x, y }); return { x, y }; } } return null; };
  // the way out, a step from the entry
  const exit = spot(C[0].x, C[0].y, "exit", [1, 1.5], 1) || { x: C[0].x, y: C[0].y };
  objects.push({ id: "wilds-exit", kind: "exit", name: D.text.exit, x: exit.x, y: exit.y, state: "open", actions: ["exit"], wildsExit: true });
  busy.push({ x: C[0].x, y: C[0].y });
  const bone = (kind, share, salt) => !!D.bones[kind] && frac(`${key}:bones:${salt}`) < share;
  const spawns = map.enemySpawns, add = (q) => { if (spawns.length < D.maxSpawns) spawns.push(q); };
  const dino = (kind, at, role, n, extra = {}) => ({ id: `${id}:wilds:${n}`, kind, x: at.x, y: at.y, dinoWild: role, ...extra,
    ...(kind === "spinoRex" ? { spinoRoom: true } : kind === "wildStego" ? { stegoRoom: true } : kind === "earthApato" ? { apatoRoom: true } : kind === "pachy" ? { pachyRoom: true } : {}) });
  // the guardian, in the far area, its cache beside it
  { const kinds = D.guardian.kinds[biome] || D.guardian.kinds.plain, kind = kinds[hashSeed(`${key}:guardian`) % kinds.length], at = spot(C[last].x, C[last].y, "guardian", [0, 1], 1) || C[last];
    add(dino(kind, at, "guardian", "guardian", { boss: true, dungeonRole: "gateWarden", dinoGuardian: true, name: D.text.guardian, ...(bone(kind, D.guardian.bones, "guardian") ? { dinoBones: true } : {}) }));
    const c = spot(at.x, at.y, "cache", [2, 3], 1.2); if (c) objects.push({ id: "wilds-cache", kind: "chest", name: D.text.cache, x: c.x, y: c.y, state: "closed", actions: ["open"], wildsCache: true }); }
  // the packs, one an area
  const rows = D.packs.map((p) => [p.id, p.weights[biome] || 0]);
  for (let k = 1; k < last; k++) { const row = D.packs.find((p) => p.id === weighted(rows, `${key}:pack:${k}`)); let m = 0;
    const herd = `${id}:wilds-herd:${k}`;
    for (const M of row.members) { const count = M.n[0] + hashSeed(`${key}:pack:${k}:${M.kind}`) % (M.n[1] - M.n[0] + 1);
      for (let j = 0; j < count; j++) { const at = spot(C[k].x, C[k].y, `pack:${k}:${m}`, D.spread.pack, D.spread.apart); if (!at) continue;
        add(dino(M.kind, at, "pack", `${k}:${m}`, { dinoPack: row.id, dinoArea: k, ...(row.hunt ? { dinoHunt: k } : {}), ...(bone(M.kind, M.bones, `${k}:${m}`) ? { dinoBones: true } : {}),
          ...(M.kind === "triceratops" ? { triceratopsDisposition: M.disposition || "bad", triceratopsHerd: herd } : {}) })); m++; } } }
  // the roamer: now and then a second dinosaur of nearly the guardian's strength, in one of the pack areas
  if (frac(`${key}:roamer`) < D.roamer.chance && last > 1) { const k = 1 + hashSeed(`${key}:roamer-area`) % (last - 1), kind = D.roamer.kinds[hashSeed(`${key}:roamer-kind`) % D.roamer.kinds.length], at = spot(C[k].x, C[k].y, "roamer", [2.5, 4.5], D.spread.apart);
    if (at) add(dino(kind, at, "roamer", "roamer", { dinoRoamer: true, ...(bone(kind, D.roamer.bones, "roamer") ? { dinoBones: true } : {}) })); }
  // the creatures besides dinosaurs: at most one group
  const X = D.extras, extra = weighted(["none", "lemurs", "croc", "bailiffs"].map((e) => [e, X[e][biome] || 0]), `${key}:extra`);
  if (extra !== "none" && last > 1) { const k = 1 + hashSeed(`${key}:extra-area`) % (last - 1), c = C[k], tag = `${id}:wilds-${extra}`;
    if (extra === "lemurs") { const n = X.lemurN[0] + hashSeed(`${key}:lemur-n`) % (X.lemurN[1] - X.lemurN[0] + 1), got = []; for (let i = 0; i < n; i++) { const at = spot(c.x, c.y, `lemur:${i}`, [3.5, 6], 1.2); if (at) got.push(at); }
      if (got.length >= 3) got.forEach((at, i) => { const h = hashSeed(`${key}:lemur:${i}`); add({ id: `${tag}:${i}`, kind: "lemur", x: at.x, y: at.y, lemurTroupe: tag, lemurN: got.length, lemurIndex: i, lemurLook: h % 3, lemurSize: Math.round((.92 + .16 * ((h >>> 4) % 100) / 99) * 100) / 100, lemurRings: 6 + (h >>> 11) % 3, lemurSnow: false, lemurMountain: false, lemurPerch: null, lemurHome: { x: c.x, y: c.y } }); }); }
    else if (extra === "croc") { const at = spot(c.x, c.y, "croc", [3.5, 6], D.spread.apart); if (at) add({ id: `${tag}:0`, kind: X.crocKind, x: at.x, y: at.y, croc: true, boss: false, dungeonKin: "loamwake" }); }
    else if (extra === "bailiffs") { const kinds = ["bruiserScreen", "bruiserSkull", "bruiserCone"], got = kinds.map((_, i) => spot(c.x, c.y, `bailiff:${i}`, [3, 5.5], 1.8)); if (got.every(Boolean)) kinds.forEach((kind, i) => add({ id: `${tag}:${i}`, kind, x: got[i].x, y: got[i].y, bruiser: true, bruTrio: tag, boss: false, dungeonKin: X.kin.bailiffs })); } }
  map.dinoWilds.extra = extra;
  if (!dinoWildsRoute(map)) return null; // never laid without a proved way (the caller lays an ordinary crossing instead)
  return map;
}
function lethalPatch(seed, id, x, y) { return frac(`${seed}:${id}:wilds-lethal:${x >> 2}:${y >> 2}`) < .5; }

// ---------------------------------------------------------------- the herders
// The Gate Revenants a Bonewild holds as herders, laid at load (game.ts loadArea) on the Revenant's own roll (`gate-predator:v1`, the
// same stream as every crossing's) against the history's pinned `threshold`, a second on its own stream: each beside a pack area's
// centre (hashed order), on open ground the entry reaches. Pure on (map, seed, id, threshold).
export function wildsHerders(map, seed, id, threshold) {
  const H = DINO_WILDS.herders, W = Number(map?.width) || DINO_WILDS.size; if (!map?.dinoWilds || !map.entry) return [];
  let n = hashSeed(`${seed}:gate-predator:v1:${id}`) % 1000 < (Number(threshold) || 0) ? 1 : 0; for (let k = 0; n === k + 1 && k < H.more.length; k++) if (hashSeed(`${seed}:wilds-herder:v1:${k}:${id}`) % 1000 < H.more[k]) n++; n = Math.min(n, H.max); if (!n) return [];
  const areas = map.dinoWilds.areas.map((a, k) => ({ ...a, k })).filter((a) => a.role === "pack").sort((a, b) => hashSeed(`${seed}:${id}:herd-area:${a.k}`) - hashSeed(`${seed}:${id}:herd-area:${b.k}`));
  const seen = wildsReach(map, [map.entry.y * W + map.entry.x]), busy = [...(map.enemySpawns || []), ...(map.objects || [])], out = [];
  for (const a of areas) { if (out.length >= n) break;
    for (let t = 0; t < 40; t++) { const ang = frac(`${seed}:${id}:herder:${a.k}:a:${t}`) * Math.PI * 2, r = H.gap[0] + (H.gap[1] - H.gap[0]) * frac(`${seed}:${id}:herder:${a.k}:r:${t}`), x = Math.round(a.x + Math.cos(ang) * r), y = Math.round(a.y + Math.sin(ang) * r);
      if (x < 2 || y < 2 || x > W - 3 || y > W - 3 || !seen[y * W + x] || busy.some((q) => Math.hypot(q.x - x, q.y - y) < 1.2)) continue;
      const q = { id: `${id}:wilds-herder:${a.k}`, kind: "gateRevenant", x, y, gatePredator: true, dinoHerder: a.k }; out.push(q); busy.push(q); break; } }
  return out;
}

// ---------------------------------------------------------------- the creatures' strength
// The share of the roaming beast's vitals (stat-point based: beastProfileVitals) a creature laid here takes: its role's (DINO_WILDS.roles).
export function dinoWildShare(role) { const R = DINO_WILDS.roles[role] || DINO_WILDS.roles.pack; return { hp: R.hp, damage: R.damage, speed: 1 }; }
// The display name of a creature laid here.
export function dinoWildName(kind, bones, role) { const N = DINO_WILDS.names[kind]; const base = N ? N[bones ? 1 : 0] : kind; return role === "guardian" ? DINO_WILDS.text.guardian : role === "roamer" ? `Great ${base}` : base; }
