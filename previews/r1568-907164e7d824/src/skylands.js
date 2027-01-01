// The Skylands (release 571; Tim, 2026-10-29: "since these are divine challenges... you should be able to... make the
// monster stronger... set the difficulty to be higher... and you get bigger rewards... if you complete any Skyland on base,
// it'll give you one of the items required to... increase the difficulty... each Skyland gives you... enough to do...
// another Skyland on that tier... if you do tier 2... you get 2 rewards... farm harder and harder challenges... it should be
// repeatable... I would love to be able to just spend a bunch of time doing like boss rush").
//
// A Sky Stair stands in some wild sections (one candidate per `macro`×`macro` block of sections, past `minDepth`, only in
// sections first seen from this release on). Climbing it starts a Skyland: a floating arena where three waves come in turn
// (a pack, then hardened elites, then a boss), every foe made stronger by the chosen Ascension tier (`hpPerTier`,
// `damagePerTier`). Ascension N costs N Ascension Sigils (tier 0 is free) and may be chosen up to one above the highest tier
// cleared. Clearing tier N gives back max(1, N) sigils (so tier 0 earns the first one, a tier repays itself, and the climb is
// farmed from the tiers below), marks (`marks` + `marksPerTier`·N) and N spheres. Any Sky Stair can be climbed again, as
// often as you like. save.skylands = { sigils, best, runs, clears } (additive at schema 14; normalised here and in types.ts).
// Pure rules: game.ts runs the waves and main.ts labels the tiers.
//
// Release 585 (Tim, 2026-10-30: "vertical... platforms... floating in the air. And you can jump... from platform to platform
// ... to get to the skyway... each one is just a jump... pretty easily... a bunch of platforms... distributed... and things can
// walk under them, and you can't really get to the top platform unless you complete all the... steps... if you don't make it.
// You might die"): in sections first seen from now on (skyVersion 2) the Sky Stair becomes a skyway ascent: five (four or three
// where five will not fit: `SKYWAY.platforms`) square sky platforms (`size` tiles), each one level higher than the last and a `gap` of open ground away, winding through
// the section. The first stands one level up, so a jump reaches it; from a platform a jump keeps its height over the gap
// (game.ts, skyAir) and lands on the next. Creatures walk the ground beneath and cannot climb. A jump that ends over a gap
// falls (from four levels, fatally). The skyway door stands on the top platform and opens only from there.
//
// Tim, 2026-11-30 (the Skylands and Divine Viscera): Divine Viscera is the only Skyland currency. Ascension Sigils are retired
// (ensureSkylands turns any a save holds into viscera, once); every climb is Ascension 0 and pays no sigils. An Ascension Dais
// stands at every stair's foot (SKY_DAIS): paid, it chooses the climb's mode and makes sure of a fight; unpaid, the climb rolls as
// before, the sky gate included. A cleared Skyland runs again one Ascension up at the dais by its way out (RERUN). Runs begun from
// now on are laid out as 3-5 linked islands (SKY_ISLES; arenas.ts generateSkyIslands), named `:v2` so older runs keep the arena.
import { hashSeed, byHash } from "./random.js?v=r1568-907164e7d824";
import { angelPlan, angelLeadSpawn, angelOpen, ANGEL_ROSTER } from "./sky-angels.js?v=r1568-907164e7d824"; // the Skylands' angels (Tim, 2026-12-26)

export const SKYLANDS = {
  version: 3, /* release 585: 2 = the stone skyway ascent; 587: 3 = floating discs */ macro: 8, chance: .65, minDepth: 14, maxTier: 20, hpPerTier: .6, damagePerTier: .25,
  marks: 120, marksPerTier: 120, waveGap: 1.6,
  waves: [
    { count: 5, kinds: ["rootBrute", "sparkWarden", "coilStalker", "ashenHound", "glassMite", "veilMoth"], traits: [] },
    { count: 3, kinds: ["hollowMarshal", "voidSentinel", "rootBrute", "sparkWarden"], traits: ["vital", "plated", "swift"] },
    { count: 1, boss: true, traits: ["vital"] },
  ],
};
const n0 = (v) => Math.max(0, Math.floor(Number(v) || 0));
export function validSkySummitRoute(q) {
  return q?.v === 1 && [q.from?.rx, q.from?.ry, q.to?.rx, q.to?.ry].every(Number.isSafeInteger)
    && (q.from.rx !== q.to.rx || q.from.ry !== q.to.ry) && Number.isFinite(q.x) && Number.isFinite(q.y)
    && q.x >= 0 && q.x < 32 && q.y >= 0 && q.y < 32 && typeof q.gateId === "string"
    && q.atlas?.skySummitVersion === 1 && Number.isInteger(q.atlas?.landscapeVersion);
}
export function ensureSkylands(save) {
  const q = save.skylands && typeof save.skylands === "object" && !Array.isArray(save.skylands) ? save.skylands : (save.skylands = {});
  Object.assign(q, { sigils: n0(q.sigils), best: Number.isInteger(q.best) && q.best >= 0 ? Math.min(SKYLANDS.maxTier, q.best) : -1, runs: n0(q.runs), clears: n0(q.clears) }); // in place: holders of it stay current
  if ("viscera" in q) q.viscera = n0(q.viscera); // release 682: Divine Viscera, and the pact made with them (both only once there are any)
  if ("pact" in q) { const p = normalPact(q.pact); if (p) q.pact = p; else delete q.pact; }
  // Viscera, the only Skyland currency (Tim, 2026-11-30): Ascension Sigils a save still holds become Divine Viscera at
  // VISCERA.fromSigils each, once. `sigilsConverted` records how many were turned and is never cleared, so nothing converts twice.
  if ("sigilsConverted" in q) q.sigilsConverted = n0(q.sigilsConverted);
  if (q.sigils > 0 && !("sigilsConverted" in q)) { q.viscera = n0(q.viscera) + q.sigils * VISCERA.fromSigils; q.sigilsConverted = q.sigils; q.sigils = 0; }
  if ("declared" in q) { const d = q.declared, ok = d && typeof d === "object" && SKY_DAIS.modes.includes(d.mode); if (ok) q.declared = { mode: d.mode, paid: n0(d.paid) }; else { if (d && typeof d === "object") q.viscera = n0(q.viscera) + n0(d.paid); delete q.declared; } } // the stair dais's choice, paid and waiting for the next climb
  const h = save.consequences?.dungeons?.[save.session?.activeDungeonId];
  if (h?.skySummitRoute?.v === 1 && !validSkySummitRoute(h.skySummitRoute)) h.skySummitRoute = null;
  return q;
}
export const SKYWAY = { version: 2, platforms: [5, 4, 3], size: 2, gap: 1, area: [4, 27], clear: 1, tries: 120 }; // the most platforms that fit
const SOFT_GROUND = (t) => t && !t.blocked && !t.structure && !t.environment && !t.buildingId && !t.slope && !(t.elev > 0) && !t.pit && !/ocean|lava|void|abyss|canyon|river|deep|toxicWater|lakeWater/i.test(String(t.kind)); // waymark guides' last pass: walkable ground a fall cannot hurt, bog and shallows included
const OPEN_GROUND = (t) => t && !t.blocked && !t.structure && !t.environment && !t.buildingId && !t.slope && !(t.elev > 0) && !/water|ocean|shallows|lava|void|abyss|canyon|river|mire|bog|pool/i.test(String(t.kind));
// Lays the ascent in `map` (32×32 tiles). Returns the top platform's door spot { x, y, elev } or null when no room was found.
export function buildSkyway(map, seed, rx, ry) {
  const S = SKYWAY, [lo, hi] = S.area, W = 32, at = (x, y) => map.tiles?.[y * W + x], step = S.size + S.gap, h = (k) => hashSeed(`${seed}:skyway:v1:${rx}:${ry}:${k}`);
  const ex = map.exits || {}, near = (c, v) => Number.isFinite(c) && Math.abs(v - c) <= 1; // the exit causeways, edge to centre
  const exitLine = (x, y) => (near(ex.north, x) && y <= 16) || (near(ex.south, x) && y >= 16) || (near(ex.west, y) && x <= 16) || (near(ex.east, y) && x >= 16);
  const free = (x, y) => x >= lo && y >= lo && x <= hi && y <= hi && OPEN_GROUND(at(x, y)) && !exitLine(x, y) && !(x >= 13 && x <= 19 && y >= 13 && y <= 19)
    && !(map.objects || []).some((o) => Math.hypot(o.x - x, o.y - y) < S.clear) && !(map.enemySpawns || []).some((o) => Math.hypot(o.x - x, o.y - y) < S.clear);
  const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  for (const count of S.platforms) for (let t = 0; t < S.tries; t++) {
    const key = count === S.platforms[0] ? `${t}` : `${count}:${t}`, turnKey = (k) => count === S.platforms[0] ? `turn${t}:${k}` : `turn${count}:${t}:${k}`;
    let px = lo + h(`x${key}`) % (hi - lo), py = lo + h(`y${key}`) % (hi - lo), dir = h(`d${key}`) % 4; const pads = [], gaps = [];
    for (let k = 0; k < count; k++) {
      if (k) { const turn = h(turnKey(k)) % 3; dir = (dir + (turn === 0 ? 0 : turn === 1 ? 1 : 3)) % 4; const [dx, dy] = DIRS[dir];
        for (let g = 1; g <= S.gap; g++) for (let i = 0; i < S.size; i++) gaps.push(dx ? [px + (dx > 0 ? S.size - 1 + g : -g), py + i] : [px + i, py + (dy > 0 ? S.size - 1 + g : -g)]);
        px += dx * step; py += dy * step; }
      pads.push([px, py]);
    }
    const tiles = pads.flatMap(([x, y], k) => Array.from({ length: S.size * S.size }, (_, i) => [x + i % S.size, y + Math.floor(i / S.size), k]));
    const keys = new Set(tiles.map(([x, y]) => `${x},${y}`)); if (keys.size !== tiles.length || gaps.some(([x, y]) => keys.has(`${x},${y}`))) continue; // a path that crosses itself
    if (!tiles.every(([x, y]) => free(x, y)) || !gaps.every(([x, y]) => free(x, y))) continue;
    for (const [x, y, k] of tiles) { const i = y * W + x, was = map.tiles[i]; map.tiles[i] = { ...was, kind: "skyPlatform", elev: k + 1, slope: false, blocked: false, skyPlatform: true, landscape: was.landscape || "sky" }; }
    map.landscape ||= { version: 1, biome: null, name: null }; map.skyway = { pads: pads.map(([x, y], k) => ({ x, y, elev: k + 1 })) };
    const [tx, ty] = pads[pads.length - 1]; return { x: tx, y: ty, elev: count };
  }
  return null;
}
// Release 587 (Tim: "the skyline platforms should be round discs that you can jump on that are floating in the air"; the raised
// stone platforms stay for sections pinned to skyVersion 2): from skyVersion 3 the ascent is a chain of `SKY_DISCS.count` round
// discs floating over open ground, each one level higher, `spacing` tiles apart centre to centre. The ground under them is left as
// it is, so creatures walk beneath. The discs are a layer of their own: game.ts keeps the Wayfarer's `skyLevel`; a jump that
// ends over a disc no more than one level above where it began lands on it, walking off a disc falls (four levels: fatal).
export const SKY_DISCS = { count: [5, 4, 3], radius: 1.15, spacing: 2.6, area: [4, 27], clear: 1, tries: 120, bob: .06,
  guided: { turns: [0, 1, 7], clearable: ["tree", "rock", "wayfindingCue"] } }; // waymark guides: a guided skyway host's full search (chain bends tried), and what may stand under a disc
// `guided` (waymark-guides.ts, a section hosting a guided skyway): the same random search first; failing that, every start tile
// (in a seeded order), direction and bend (`guided.turns`, one bend repeated along the chain) is tried, longest chain first, with
// trees, rocks and creatures' starting spots allowed under the discs (trees and rocks there are cleared). Bounded: one 32×32
// grid of free tiles, at most 3 passes × 3 lengths × 576 starts × 8 directions × 3 bends. Unguided: exactly as before.
export function buildSkyDiscs(map, seed, rx, ry, guided = false) {
  const D = SKY_DISCS, [lo, hi] = D.area, W = 32, at = (x, y) => map.tiles?.[y * W + x], h = (k) => hashSeed(`${seed}:sky-discs:v1:${rx}:${ry}:${k}`);
  const ex = map.exits || {}, near = (c, v) => Number.isFinite(c) && Math.abs(v - c) <= 1;
  const exitLine = (x, y) => (near(ex.north, x) && y <= 16) || (near(ex.south, x) && y >= 16) || (near(ex.west, y) && x <= 16) || (near(ex.east, y) && x >= 16);
  const free = (x, y) => x >= lo && y >= lo && x <= hi && y <= hi && OPEN_GROUND(at(x, y)) && !exitLine(x, y) && !(x >= 13 && x <= 19 && y >= 13 && y <= 19)
    && !(map.objects || []).some((o) => Math.hypot(o.x - x, o.y - y) < D.clear) && !(map.enemySpawns || []).some((o) => Math.hypot(o.x - x, o.y - y) < D.clear);
  const first = discSearch(map, D, D.tries, free, h, lo, hi); if (first || !guided) return first;
  const C = D.guided, soft = (o) => C.clearable.includes(o.kind), ok = new Uint8Array(W * W), hard = (map.objects || []).filter((o) => !soft(o));
  for (const [lanes, ground] of [[true, OPEN_GROUND], [false, OPEN_GROUND], [false, SOFT_GROUND]]) { // the exit lanes kept clear first; then, as the discs float and the ground beneath stays open, over them too; then over bog and shallows as well
  for (let y = lo; y <= hi; y++) for (let x = lo; x <= hi; x++) ok[y * W + x] = ground(at(x, y)) && !(lanes && exitLine(x, y)) && !(x >= 13 && x <= 19 && y >= 13 && y <= 19) && !hard.some((o) => Math.hypot(o.x - x, o.y - y) < D.clear) ? 1 : 0;
  const fits = (cx, cy) => { for (let y = Math.floor(cy - D.radius); y <= Math.floor(cy + D.radius); y++) for (let x = Math.floor(cx - D.radius); x <= Math.floor(cx + D.radius); x++) if (Math.hypot(x + .5 - cx, y + .5 - cy) <= D.radius + .2 && !(x >= 0 && y >= 0 && x < W && y < W && ok[y * W + x])) return false; return true; };
  const DIRS = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]], starts = [];
  for (let y = lo; y <= hi; y++) for (let x = lo; x <= hi; x++) if (ok[y * W + x]) starts.push([x, y]);
  starts.sort((a, b) => hashSeed(`${seed}:sky-discs:guide:v1:${rx}:${ry}:${a}`) - hashSeed(`${seed}:sky-discs:guide:v1:${rx}:${ry}:${b}`));
  for (const count of D.count) for (const [sx, sy] of starts) for (let d0 = 0; d0 < 8; d0++) for (const turn of C.turns) {
    let cx = sx + .5, cy = sy + .5, dir = d0, good = true; const discs = [];
    for (let k = 0; k < count && good; k++) { if (k) { dir = (dir + turn) % 8; const [dx, dy] = DIRS[dir], n = Math.hypot(dx, dy); cx += dx / n * D.spacing; cy += dy / n * D.spacing; } good = fits(cx, cy); discs.push({ x: cx, y: cy, r: D.radius, level: k + 1 }); }
    if (!good || discs.some((a, i) => discs.some((b, j) => j > i + 1 && Math.hypot(a.x - b.x, a.y - b.y) < D.spacing))) continue;
    map.skyDiscs = discs.map((q) => ({ ...q, x: Math.round(q.x * 100) / 100, y: Math.round(q.y * 100) / 100 }));
    map.objects = (map.objects || []).filter((o) => !(soft(o) && map.skyDiscs.some((q) => Math.hypot(o.x - q.x, o.y - q.y) <= q.r + D.clear)));
    return map.skyDiscs.at(-1);
  }
  }
  return null;
}
function discSearch(map, D, tries, free, h, lo, hi) {
  const under = (cx, cy) => { const out = []; for (let y = Math.floor(cy - D.radius); y <= Math.floor(cy + D.radius); y++) for (let x = Math.floor(cx - D.radius); x <= Math.floor(cx + D.radius); x++) if (Math.hypot(x + .5 - cx, y + .5 - cy) <= D.radius + .2) out.push([x, y]); return out; };
  const DIRS = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
  for (const count of D.count) for (let t = 0; t < tries; t++) {
    let cx = lo + 1.5 + h(`x${count}:${t}`) % (hi - lo - 2), cy = lo + 1.5 + h(`y${count}:${t}`) % (hi - lo - 2), dir = h(`d${count}:${t}`) % 8; const discs = [];
    for (let k = 0; k < count; k++) {
      if (k) { dir = (dir + [0, 1, 7, 2, 6][h(`turn${count}:${t}:${k}`) % 5]) % 8; const [dx, dy] = DIRS[dir], n = Math.hypot(dx, dy); cx += dx / n * D.spacing; cy += dy / n * D.spacing; }
      discs.push({ x: cx, y: cy, r: D.radius, level: k + 1 });
    }
    if (discs.some((a, i) => discs.some((b, j) => j > i + 1 && Math.hypot(a.x - b.x, a.y - b.y) < D.spacing))) continue; // the chain must not fold back on itself
    if (!discs.every((d) => under(d.x, d.y).every(([x, y]) => free(x, y)))) continue;
    map.skyDiscs = discs.map((d) => ({ ...d, x: Math.round(d.x * 100) / 100, y: Math.round(d.y * 100) / 100 }));
    return map.skyDiscs.at(-1);
  }
  return null;
}
// The disc under a foot point, at `level` (or the highest one of at most `maxLevel`).
export function discAt(map, fx, fy, { level = null, maxLevel = Infinity, below = Infinity } = {}) {
  let best = null; for (const d of map?.skyDiscs || []) if (Math.hypot(fx - d.x, fy - d.y) <= d.r && (level === null ? d.level <= maxLevel && d.level < below : d.level === level) && (!best || d.level > best.level)) best = d;
  return best;
}
// Release 672 (Tim, 2026-11-01: "I haven't seen any... skyways"): where Sky Stairs stand, by placement version, pinned per section
// in the Atlas (`skyPlace`, given to sections first seen from this release; sections seen before keep version 1). Version 1 is
// one candidate per 8×8 block past 14 sections out (about one section in a hundred); version 2 adds one per 6×6 block past 6 (its own
// hash) as well as every version 1 stair: about two and a half to three times as many, and nearer the start. The ascent itself (skyVersion) is unchanged.
export const SKY_PLACE = { version: 2, 1: { macro: 8, chance: .65, minDepth: 14, key: "skyland:v1" }, 2: { macro: 6, chance: .65, minDepth: 6, key: "skyland:v2", also: 1 } }; // version 2 keeps every version 1 stair (`also`)
// Is there a Sky Stair in this section? One candidate per macro block, kept with `chance`.
export function skylandSection(seed, rx, ry, place = 1) {
  const P = SKY_PLACE[place] || SKY_PLACE[1];
  if (P.also && skylandSection(seed, rx, ry, P.also)) return true;
  if (Math.abs(rx) + Math.abs(ry) < P.minDepth) return false;
  const M = P.macro, mx = Math.floor(rx / M), my = Math.floor(ry / M), h = hashSeed(`${seed}:${P.key}:${mx}:${my}`);
  if ((h % 1000) / 1000 >= P.chance) return false;
  return mx * M + ((h >>> 10) % M) === rx && my * M + ((h >>> 16) % M) === ry;
}
// The tiers a Sky Stair offers now. Since the sigils retired (Tim, 2026-11-30) every climb is Ascension 0: a harder run is bought
// inside, at the dais by the way out of a cleared Skyland (RERUN), one Ascension at a time, with Divine Viscera.
export function skylandTiers(save) { ensureSkylands(save); return [0]; }
export function skylandNextTier() { return null; }
export const skylandActions = () => ["ascend:0"];
export function skylandLabel(action, save) {
  if (/^offer:/.test(String(action))) return altarLabel(action, save); // release 682: the Ascension Dais
  if (action === "begin") return "Begin the Divine Challenge"; // release 686: the dais at the start
  if (/^declare:/.test(String(action)) || action === "withdraw") return stairDaisLabel(action, save); // the dais at the stair's foot
  if (action === "rerun") return null; // labelled by game.ts (rerunLabel), which knows the run
  const m = /^ascend:(\d+)$/.exec(String(action)); if (!m) return null; const t = Number(m[1]);
  if (t > 0) return `Ascension ${t} · raised inside now: clear a Skyland, then run it again at the dais by the way out`;
  const d = save?.skylands?.declared; return d ? `Climb the stair · ${SKY_MODES.names[d.mode]}, as declared` : "Climb the stair";
}
// Release 589 (Tim, 2026-10-30: "when you go into the skylands, you're not exactly sure what you're going to get"): each climb
// rolls one of four modes (`SKY_MODES.weights`), named in the run id (`:m<mode>:`; ids without one are 571 runs, kept as they were):
// - rush, the divine challenge: rounds of echoes of the world beasts you have slain ("you have to kill them first"), several at
//   once (`rushRounds`), each echo's health and damage shared out by how many stand together (`echoShare`), then made stronger by
//   the Ascension. Rounds short of slain beasts are filled with the Skylands' keepers. Clearing it brings you back down the stair.
// - cloud, a sky hold: waves of winged things on the cloud island; clearing it opens a cloud gate that drops you somewhere far
//   off on the map (`hop` sections away).
// - gauntlet: the cloud hold's first waves, then a divine challenge; its gate drops you far off or not (`gauntletHop`).
// - gate: no fight, a sky gate: you are dropped far off at once, and no sigils are spent.
// Rewards are completeSkyland's, as before. Echoes are not the beasts themselves: they carry `skyEcho` (no world-beast hunt,
// tries, cooldowns or drops; game.ts).
export const SKY_MODES = {
  version: 1, weights: [["rush", 35], ["cloud", 25], ["gauntlet", 25], ["gate", 15]],
  names: { rush: "Divine Challenge", cloud: "Cloud Hold", gauntlet: "Cloud Hold · Divine Challenge", gate: "Sky Gate", annexa: "Skylands Deep Annex · Skyway 1 of 3", annexb: "Skylands Deep Annex · Skyway 2 of 3", annexc: "Skylands Deep Annex · Divine Challenge, 3 of 3" }, // release 678: the annex's floors (never rolled; only its stair starts them)
  winged: ["veilMoth", "cinderWisp"],
  cloudWaves: [{ count: 6, traits: [] }, { count: 5, traits: ["swift"] }, { count: 3, traits: ["vital", "plated", "swift"] }],
  rushRounds: [1, 2, 3], gauntletCloud: 2, gauntletRounds: [2, 3],
  echoes: ["morphingBlob", "tremorWorm", "mountainTurtle", "nanobotKnight", "lightningGiant", "psychicCrystal"],
  keepers: ["hollowMarshal", "riftColossus", "voidSentinel"],
  echoShare: { hp: [1, .7, .55], damage: [1, .85, .75] },
  hop: [10, 30], gauntletHop: .5,
};
// Release 678 (Tim, 2026-11-01: "in the skylands or the skyways... you only stay in skyways until you get to... the end dungeon,
// which is... a different world or a different tree top... until you get to the divine challenge"; his answers: three in the
// chain, rare named stairs so they can be skipped, a death loses the chain): the Skylands Deep Annex. A Sky Stair on ground first
// seen from release 672 (placement 2) is an annex stair with `chance`, named so on the stair and the Atlas. Climbing it starts
// floor 1 (mode annexa), a skyway run of winged waves; clearing a floor turns its way down into the way up to the next, the same
// Ascension, no sigils spent again; each floor's foes are `scale` stronger again. Floor 3 (annexc) is the Divine Challenge, and its
// gate drops you onto the crown of a great tree you have never seen (game.ts treeCrownHop, unseen only), else far off as any sky
// gate. The Skyland's rewards (completeSkyland) come once, at the top. Runtime only, like any Skyland run (dying ends it).
// Release 682 (Tim, 2026-11-01: "we get divine viscera from completing the divine challenge... we can pay divine viscera to make the
// divine challenge more powerful... a pedestal... we'll consume divine viscera to make the fight more or less challenging... add more
// rounds... increase the strength of the monsters... spend more divine viscera to reroll the monsters in the pool"). Clearing a
// Divine Challenge (a rush, a gauntlet's, or the annex's last island) gives `earn` Divine Viscera, plus one for every level of might
// and every added round of the pact it was fought under. An Ascension Dais stands where a Divine Challenge was cleared and at the
// top of the annex's second skyway; there each offering consumes `cost` viscera and shapes the pact for the next Divine Challenge
// you enter: `might` (its foes `hp`/`damage` stronger per level), `round` (another round of `size` echoes at once), `reroll` (a new
// draw of which beasts' echoes come), `lighten` (one round fewer, never under one; it earns one viscera less). The pact is taken up
// by that challenge (history.skyPact) and kept in save.skylands.pact until then; both are additive at schema 14.
export const VISCERA = {
  name: "Divine Viscera", earn: 1, fromSigils: 1, /* Tim, 2026-11-30: each Ascension Sigil a save holds becomes this many viscera, once */
  offers: { might: { cost: 1, max: 5, hp: .25, damage: .12 }, round: { cost: 1, max: 3, size: 3 }, reroll: { cost: 1, max: 9 }, lighten: { cost: 1, max: 1 } },
  labels: { might: "Strengthen the challenge", round: "Add a round", reroll: "Reroll the echoes", lighten: "Lighten it by a round" },
};
export const VISCERA_OFFERS = Object.keys(VISCERA.offers);
function normalPact(p) { if (!p || typeof p !== "object") return null; const out = {}; for (const k of VISCERA_OFFERS) { const v = Math.min(VISCERA.offers[k].max, n0(p[k])); if (v) out[k] = v; } return Object.keys(out).length ? out : null; }
// Release 686 (Tim, 2026-11-01: "put the viscera altar at the start of the divine challenge too... call it the ascension dais"): the
// altar is now the Ascension Dais. Climb into a Divine Challenge holding viscera and one stands at its start: the first round waits
// while you offer, and what you offer there shapes this challenge; step off the dais (`DAIS.leave` tiles) or Begin and it comes.
// The dais where a challenge is cleared still shapes the next one.
export const DAIS = { name: "Ascension Dais", leave: 3.2 };
// Tim, 2026-11-30: "A dais at every Sky Stair, at its foot, before you climb", always shown, its costs and effects written on it.
// Paying viscera there chooses what the next climb holds (`costs`, per mode) and so makes sure of a fight; a climb with nothing
// declared rolls as before (SKY_MODES.weights), the no-fight sky gate included ("That's essential to the game"). The choice is
// kept in save.skylands.declared ({ mode, paid }; additive at schema 14) until the next Sky Stair is climbed, and can be taken back.
export const SKY_DAIS = {
  name: "Ascension Dais", modes: ["rush", "cloud", "gauntlet"], costs: { rush: 2, cloud: 1, gauntlet: 2 }, lore: "",
};
SKY_DAIS.lore = `Pale stone at the stair's foot, warm to the touch. Pay Divine Viscera here to choose what waits above, and a fight is sure: ${SKY_DAIS.modes.map((m) => `${SKY_MODES.names[m]} ${SKY_DAIS.costs[m]}`).join(", ")}. Climb without paying and the sky decides, and it may only throw you far off. Up there, clear the fight and pay again at the dais by the way out to run it again, harder and richer.`; // written from the table, so the stone says what it costs
export const declaredMode = (save) => { const d = save?.skylands?.declared; return d && SKY_DAIS.modes.includes(d.mode) ? d.mode : null; };
export function stairDaisActions(save) { return [...SKY_DAIS.modes.map((m) => `declare:${m}`), ...(declaredMode(save) ? ["withdraw"] : [])]; }
export function stairDaisLabel(action, save) {
  const have = visceraOf(save), d = save?.skylands?.declared;
  if (action === "withdraw") return d ? `Take back the choice (+${n0(d.paid)} viscera)` : null;
  const m = /^declare:([a-z]+)$/.exec(String(action)); if (!m || !SKY_DAIS.costs[m[1]]) return null; const k = m[1], c = SKY_DAIS.costs[k];
  return d?.mode === k ? `${SKY_MODES.names[k]} · chosen (paid ${n0(d.paid)})` : `Choose ${SKY_MODES.names[k]} · ${c} viscera (you hold ${have})`;
}
// Pay for the next climb's mode. A choice already made is refunded first. Returns { ok, message }.
export function declareSkyland(save, mode) {
  const s = ensureSkylands(save), c = SKY_DAIS.costs[mode]; if (!c) return { ok: false, message: "The dais does not answer that." };
  if (s.declared?.mode === mode) return { ok: false, message: `${SKY_MODES.names[mode]} is already chosen for your next climb.` };
  const back = n0(s.declared?.paid), have = n0(s.viscera) + back;
  if (have < c) return { ok: false, message: `Choosing a ${SKY_MODES.names[mode]} takes ${c} ${VISCERA.name}; you hold ${n0(s.viscera)}. Divine clears, canyon crater wrecks, the Rite of Ascendancy, seed realm hearts and turtle shell vaults give them.` };
  s.viscera = have - c; s.declared = { mode, paid: c };
  return { ok: true, message: `The viscera smoke away on the dais. Your next climb up a Sky Stair holds a ${SKY_MODES.names[mode]}, and a fight is sure. ${s.viscera} ${VISCERA.name} left.` };
}
export function withdrawDeclared(save) {
  const s = ensureSkylands(save), d = s.declared; if (!d) return { ok: false, message: "Nothing is chosen: the sky will decide." };
  s.viscera = n0(s.viscera) + n0(d.paid); delete s.declared;
  return { ok: true, message: `The dais gives back ${n0(d.paid)} ${VISCERA.name}. The sky will decide your next climb again.` };
}
// The declared mode is taken up by a climb (and leaves the save).
export function takeDeclared(save) { const m = declaredMode(save); if (m) delete save.skylands.declared; return m; }
// Tim, 2026-11-30: "Harder runs, paid in Viscera, inside a Skyland": once a Skyland's fight is cleared, the dais by its way out runs
// it again at the next Ascension (`cost[N - 1]` viscera for Ascension N), as often as you can pay, up to SKYLANDS.maxTier. Each
// Ascension makes every foe stronger (skylandScale), pays more marks and spheres (completeSkyland), fills the chest (SKY_ISLES.chest),
// adds islands (SKY_ISLES.tierRounds), and every clear pays more viscera (VISCERA_PAYOUT).
export const RERUN = { cost: [1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 5, 6, 6, 6, 7, 7] }; // what a clear pays: VISCERA_PAYOUT
export const rerunCost = (tier) => RERUN.cost[Math.max(1, n0(tier)) - 1] ?? RERUN.cost[RERUN.cost.length - 1];
// Tim, 2026-11-30: "Each Skyland becomes several linked floating islands (3-5)": runs named with `:v2` (from this release) are laid
// out as islands joined by cloud bridges (arenas.ts generateSkyIslands), each round fought on its own island; when an island falls
// quiet the next round waits on the next one, and the cloud lifts you there (game.ts hopToIsle). The last island keeps the chest
// and a way down. Echoes there drop loot (`echoLoot`). Runs named without `:v2` (begun before) keep the single arena.
export const SKY_ISLES = {
  version: 3, count: [3, 5], tierRounds: [3, 6], // the version new runs are named with: 2 the islands of 2026-11-30 (generateSkyIslands), 3 from 2026-12-26 (SKY_GRAND) // an extra round (and island) from Ascension 3, another from Ascension 6
  extra: { rush: 2, cloud: { count: 4, traits: ["plated", "swift"] } }, maxFoes: 9,
  layout: { cols: 3, rows: 2, cell: 14, pad: 1, rx: 5.3, ry: 4.6, bridge: 2, edge: .14, clear: 3, arrive: 5 },
  hop: { invulnerable: 900, gap: 1 }, // a breath on landing before the island's round comes
  chest: { items: 2, perTiers: 3, levelPerTier: 1, maxItems: 6 }, echoLoot: { items: 1, levelPerTier: 1 },
};
// Skylands v3 (Tim, 2026-12-26: "the Skylands need a total visual overhaul... plain and barren... just a flat area... more majestic,
// more beautiful, as regal as the divine challenge... keep the colour scheme, add gold, cream and ivory... the sky islands are too
// small, no winding paths"). Runs named `:v3` (begun from this release) are laid out by arenas.ts generateSkyIslesGrand instead:
// larger islands standing at several heights over a sea of cloud, each a rim of cloud round a marble terrace (and, on the last, a
// dais), joined by winding three-wide sky-paths that climb by stairs; colonnades, broken columns, winged statues, braziers,
// reflecting pools, arches at every path's mouth, cloud falls off the rims and shafts of light; the last island holds a set piece
// (`motifs`): a sanctum ringed by columns, an amphitheatre of cloud, or a great gate framing the way down. `looks` keep today's sky
// and cloud and add the gold, cream and ivory (one per run, hashed). Every walkable step is a level at most (stairs are slope
// tiles), so nothing on the islands can fall or be trapped (arenas.ts proves it on every map; a layout that fails is laid again,
// and after `attempts` the flat one, which always holds). `:v2` runs keep generateSkyIslands byte for byte.
export const SKY_GRAND = {
  version: 3,
  grid: { cols: 4, rows: 3, cell: 21, pad: 4 }, // at most 92 × 71, cropped to the islands and `crop` round them (a section is 32 × 32; v2's map was 44 × 30)
  crop: 6,
  jitter: 2, // each island's centre wanders this far (tiles) in its cell
  isle: { rx: [7, 8.4], ry: [5.8, 7], last: 1.16, edge: .16, cloud: .78, terrace: .56, dais: .34, shift: 1.2, lobe: [.45, .8], lobeSize: [.45, .7], square: .45, squareK: 1.12, court: .35, courtK: .5 }, // radii (tiles); the rim's ragged edge; where cloud gives way to marble, the terrace and the last island's dais (shares of the radius); lobe: a second lobe this share of the radius out, `lobeSize` its size; square: the share of terraces laid square (`squareK` its metric's stretch); court: the share with a sunken court (`courtK` of the terrace)
  levels: { start: 2, min: 1, max: 4, steps: [-1, 0, 1, 1, 1], last: 3 }, // island base levels over the cloud sea (0): a walk of `steps`, the last at least `last`
  path: { half: 1, bow: [.32, .62], wind: .5, flat: 2 }, // a sky-path: three wide, bowed this share of its length to one side (or, `wind` of them, an S: one way then the other), level for `flat` tiles at each end
  attempts: 8, // layouts tried before the flat one
  clear: 3, arrive: 5, minOpen: 16, // a round stands this far from the landing (the first island's from where you arrive); room to fight
  motifs: ["sanctum", "amphitheatre", "greatGate"],
  moods: ["day", "day", "day", "sunrise"], // Close View's sky mood (close-view-outdoor.ts OUTDOOR.moods), one per run: mostly today's blue and white, now and then a golden dawn
  decor: { max: 84, columns: [4, 7], columnGap: 3, broken: .38, statues: [1, 2], braziers: 2, pools: .55, falls: [1, 3], fallGap: 4, shafts: 1, keepOff: 2.2, ring: 6 },
  // the looks: today's sky and cloud, with the stone, the metal and an accent of their own (Standard View, Close View and the Atlas)
  looks: {
    aurum: { name: "Aurum", stone: "#efe6d2", stoneDark: "#cdbf9f", cream: "#f6ecd6", gold: "#d4af37", goldLight: "#f3d77a", goldDark: "#8f6d1c", accent: "#3f6fb5", cloud: "#f5f8fc", cloudShade: "#c9d6e6", sky: "#78a5d1", skyDeep: "#5b8bc0", tint: "#fff3d010", light: "#fff1c4" },
    dawn: { name: "Dawnrose", stone: "#f3e3cf", stoneDark: "#d2b79a", cream: "#fbeedd", gold: "#d9a26f", goldLight: "#f6cfa4", goldDark: "#8e5a36", accent: "#d9848f", cloud: "#fbf4f2", cloudShade: "#dccbd2", sky: "#86a8d2", skyDeep: "#6a8cc0", tint: "#ffd2b81a", light: "#ffe2c8" },
    pearl: { name: "Pearl", stone: "#eef0f0", stoneDark: "#c5cbcf", cream: "#f8f5ec", gold: "#e1c46f", goldLight: "#f7e6a8", goldDark: "#9a7f2e", accent: "#4fa9ad", cloud: "#f7fbff", cloudShade: "#cddbe8", sky: "#73a7d6", skyDeep: "#558cc4", tint: "#e2f6ff14", light: "#f4f8ff" },
    vesper: { name: "Vesper", stone: "#ece2d8", stoneDark: "#c7b6a6", cream: "#f5ebe0", gold: "#c99a2e", goldLight: "#ecc867", goldDark: "#7c5a14", accent: "#8a6cc0", cloud: "#f6f4fb", cloudShade: "#d0c9e0", sky: "#7f9fd0", skyDeep: "#6380bd", tint: "#e0d2ff18", light: "#fbe9c8" },
  },
  // tile kinds (landscape "skylands"): their Atlas colours are atlas-colors.js?v=r1568-907164e7d824's; each look tints them (`lookTiles` below)
  kinds: { rim: "skyCloud", stone: "skyMarble", inlay: "skyInlay", stair: "skyStair", path: "skyPath", pool: "skyPool" },
};
export const SKY_LOOK_IDS = Object.keys(SKY_GRAND.looks);
export const skyLookOf = (map) => SKY_GRAND.looks[map?.skyGrand?.look] || null;
// A look's colour for a tile kind (Close View's terrain and the Atlas read it; null: the kind's own Atlas colour).
export function skyLookTile(look, kind) {
  if (!look) return null;
  switch (kind) { case "skyCloud": return look.cloud; case "skyMarble": return look.stone; case "skyInlay": return look.cream; case "skyStair": return look.stoneDark; case "skyPath": return look.cream; case "skyPool": return look.accent; case "void": return look.sky; default: return null; }
}
// The angels' slot (another branch brings the creatures). `roster` entries: { kind, role: "winged" | "keeper", weight (whole
// number, at least 1), minTier, modes: ["rush" | "cloud" | "gauntlet"] }. On a `:v3` run (and only there) skylandPlan adds the
// kinds of every entry that fits the run (skyAngelKinds) to the matching rounds' `kinds`, `weight` times; empty, the plan is v2's
// exactly. The islands keep perches for them: map.skyGrand.perches (per island, the statues' feet and the set piece), which
// skyAngelPerch(map, island, n) hands out in turn. Nothing else needs to change for a new kind to come.
export const SKY_ANGELS = { version: 1, roster: [...ANGEL_ROSTER] }; // the Vane Lantern, the Mask Totem and the Threadwright (sky-angels.ts ANGEL_ROSTER, 2026-12-26)
export function skyAngelKinds(id, role) {
  const mode = skylandModeOf(id), tier = skylandTierOf(id), out = [];
  for (const a of SKY_ANGELS.roster) if (a && typeof a.kind === "string" && a.role === role && n0(a.minTier) <= tier && (!Array.isArray(a.modes) || a.modes.includes(mode))) for (let k = 0; k < Math.max(1, Math.floor(n0(a.weight) || 1)); k++) out.push(a.kind);
  return out;
}
export function skyAngelPerch(map, island, n = 0) { const P = map?.skyGrand?.perches?.[island]; return Array.isArray(P) && P.length ? P[n0(n) % P.length] : null; }
export const skyIslesOf = (id) => { const m = /:m[a-z]+:v(\d+):t\d+:r\d+$/.exec(String(id || "")); return m ? Number(m[1]) : 1; };
// The island round `r` of `R` is fought on, of `I` islands: one each, extra rounds on the last; a lighter run leaves a quiet island.
export const isleOfRound = (r, R, I) => r >= R - 1 ? I - 1 : Math.min(r, I - 1);
// How many islands run `id` has: its plan before any pact (so a pact never moves an island), within `count`.
export function skyIsleCount(id, save) { const [lo, hi] = SKY_ISLES.count; return Math.max(lo, Math.min(hi, skylandPlan(id, save).length)); }
// The id of the run `steps` Ascensions above `id` (a later run, at the same stair, of the same mode, on islands).
export function rerunId(id, runs, steps = 1) { const m = /^(skyland:.+:-?\d+,-?\d+):m([a-z]+)(?::v\d+)?:t(\d+):r\d+$/.exec(String(id || "")); return m ? `${m[1]}:m${m[2]}:v${SKY_ISLES.version}:t${Number(m[3]) + n0(steps)}:r${runs}` : null; }
// Tim, 2026-11-30: the rerun dais jumps several Ascensions at once; a jump costs the sum of the per-tier prices it passes
// (Ascension 0 to 3: rerunCost(1) + rerunCost(2) + rerunCost(3)).
export function rerunJumpCost(from, steps) { if (n0(steps) === 0) return rerunCost(n0(from)); /* +0 (Tim, 2026-11-30): the same Ascension again, at its own tier's price (Ascension 0: the first tier's) */ let c = 0; for (let t = n0(from) + 1; t <= n0(from) + Math.max(1, n0(steps)); t++) c += rerunCost(t); return c; }
// The jumps the dais in cleared run `id` offers now: every +K up to SKYLANDS.maxTier that the viscera held can pay.
export function rerunJumps(save, id) { if (!rerunnable(id)) return []; const t = skylandTierOf(id), have = visceraOf(save), out = []; for (let k = 0; t + k <= SKYLANDS.maxTier && rerunJumpCost(t, k) <= have; k++) out.push(k); return out; }
export const rerunActions = (save, id) => rerunJumps(save, id).map((k) => `rerun:${k}`);
// Whether the dais in cleared run `id` offers a harder run, and its price: { ok, tier, cost, message }.
export const rerunnable = (id) => { const m = skylandModeOf(id); return !!m && m !== "gate" && !SKY_ANNEX.floors.includes(m); };
export function rerunOffer(save, id, resolved = true, steps = 1) {
  const k = n0(steps), t = skylandTierOf(id) + k, cost = rerunJumpCost(skylandTierOf(id), k), have = visceraOf(save);
  if (!rerunnable(id)) return { ok: false, tier: t, cost, message: "This dais shapes the next Divine Challenge only." };
  if (!resolved) return { ok: false, tier: t, cost, message: "Clear this Skyland first." };
  if (t > SKYLANDS.maxTier) return { ok: false, tier: t, cost, message: `Ascension ${SKYLANDS.maxTier} is as high as the Skylands go.` };
  if (have < cost) return { ok: false, tier: t, cost, message: `Running it again at Ascension ${t} takes ${cost} ${VISCERA.name}; you hold ${have}.` };
  return { ok: true, tier: t, cost, message: "" };
}
export function rerunLabel(save, id, steps = 1) { const k = n0(steps), r = rerunOffer(save, id, true, k); if (k === 0) return `Run it again, same Ascension · Ascension ${r.tier} · costs ${r.cost}, a clear pays ${visceraPayout(skylandModeOf(id), r.tier)} (you hold ${visceraOf(save)})`; return r.tier > SKYLANDS.maxTier ? `Run it again · Ascension ${SKYLANDS.maxTier} is the height` : `Run it again, +${k} · Ascension ${r.tier} · costs ${r.cost}, a clear pays ${visceraPayout(skylandModeOf(id), r.tier)} (you hold ${visceraOf(save)})`; }
export const visceraOf = (save) => n0(save?.skylands?.viscera);
// Tim, 2026-11-30: the count in Supplies and in the Skylands, and a Journal entry, "Divine Viscera": where they come from and where
// they go (main.ts: Pack → Supplies, World → Map key, the HUD's line while in the Skylands).
export const VISCERA_GUIDE = {
  title: "Divine Viscera",
  sources: ["clearing any Skyland fight: more the higher its Ascension, and half again for a Divine Challenge (the Skylands are the place to farm them)", "the fallen wreck at the bottom of a canyon crater", "the bloom on the crown of a Rite of Ascendancy's tree", "the heart of a seed realm, when it falls", "the heart of a Mountain Turtle's shell vault"],
  sinks: ["the Ascension Dais at a Sky Stair's foot, to choose what the climb holds", "the dais by a cleared Skyland's way out, to run it again harder, or to shape your next Divine Challenge", "refining gear past its cap, beyond 1,000 sections out", "forge forms, at Sela's forge and every smith", "Tesseract refinement", "the Shrine of Immersion, in the Ember Refuge and every Listener town, to meet the Corridor at greater depths", "the Crown Sling on every great tree's crown, once the Watcher has been faced: a crown hundreds of sections off (one for every hundred; twice that to seek a country you have walked)"],
};
export const visceraGuide = (save) => `You hold ${visceraOf(save)}. Earned from ${VISCERA_GUIDE.sources.join("; ")}. Spent at ${VISCERA_GUIDE.sinks.join("; ")}.`;
export const pactOf = (save) => normalPact(save?.skylands?.pact) || {};
export const pactWords = (p) => [p.might ? `might ${p.might}` : "", p.round ? `+${p.round} round${p.round > 1 ? "s" : ""}` : "", p.lighten ? "a round fewer" : "", p.reroll ? `echoes redrawn ×${p.reroll}` : ""].filter(Boolean).join(", ") || "as it comes";
export const isDivineRun = (id) => ["rush", "gauntlet", "annexc"].includes(skylandModeOf(id));
// Tim, 2026-11-30: "the Skylands are THE place to farm Divine Viscera". Every cleared Skyland fight pays viscera that grows with
// its Ascension: floor((base + perAscension × N) × modeMult[mode]); a Divine Challenge (rush, gauntlet, the annex's last island)
// half again, plus its pact (+1 a level of might and a round added, -1 for a round lightened). A sky gate and the annex's first
// two skyways pay nothing (modes not listed). Paid once per run, at its clear (history.resolved). After a clear the choice is to
// push on (RERUN: pay to climb, each clear then pays more) or cash out (refines, forms, Tesseract refinement).
export const VISCERA_PAYOUT = { base: 2, perAscension: 1, modeMult: { rush: 1.5, gauntlet: 1.5, annexc: 1.5, cloud: 1 } };
const DIVINE_MODES = ["rush", "gauntlet", "annexc"];
export function visceraPayout(mode, tier = 0, p = {}) {
  const P = VISCERA_PAYOUT, m = P.modeMult[mode]; if (!m) return 0;
  const pact = DIVINE_MODES.includes(mode) ? n0(p?.might) + n0(p?.round) - (p?.lighten ? 1 : 0) : 0;
  return Math.max(1, Math.floor((P.base + P.perAscension * n0(tier)) * m) + pact);
}
export const visceraEarned = (p = {}, tier = 0, mode = "rush") => visceraPayout(mode, tier, p); // a Divine Challenge's pay (release 682), now on the payout curve
export const visceraScale = (p = {}) => ({ hp: 1 + VISCERA.offers.might.hp * n0(p.might), damage: 1 + VISCERA.offers.might.damage * n0(p.might) });
export const altarActions = () => VISCERA_OFFERS.map((k) => `offer:${k}`);
export function altarLabel(action, save) {
  const m = /^offer:([a-z]+)$/.exec(String(action)); if (!m || !VISCERA.offers[m[1]]) return null; const k = m[1], O = VISCERA.offers[k], p = pactOf(save), have = visceraOf(save);
  const full = n0(p[k]) >= O.max || (k === "lighten" && p.round) || (k === "round" && p.lighten);
  return `${VISCERA.labels[k]} · ${O.cost} viscera${full ? " (as far as it goes)" : ` (you hold ${have})`}`;
}
// Consume viscera for one offering. Returns { ok, message }.
export function offerViscera(save, kind) {
  const s = ensureSkylands(save), O = VISCERA.offers[kind]; if (!O) return { ok: false, message: "The altar does not answer that." };
  const p = pactOf(save), have = n0(s.viscera);
  if (n0(p[kind]) >= O.max || (kind === "lighten" && p.round) || (kind === "round" && p.lighten)) return { ok: false, message: `The pact will take no more of that. It stands: ${pactWords(p)}.` };
  if (have < O.cost) return { ok: false, message: `The altar asks for ${O.cost} ${VISCERA.name}; you hold ${have}. Clear a Divine Challenge to earn them.` };
  s.viscera = have - O.cost; p[kind] = n0(p[kind]) + 1; s.pact = normalPact(p);
  return { ok: true, message: `The viscera smoke away on the altar. Your next Divine Challenge: ${pactWords(s.pact)}. ${s.viscera} ${VISCERA.name} left. It pays back ${visceraEarned(s.pact)}.` };
}
// The pact the next Divine Challenge takes up (and clears from the save).
export function takePact(save) { const s = ensureSkylands(save), p = normalPact(s.pact) || {}; delete s.pact; return p; }
export const SKY_ANNEX = {
  version: 1, chance: .125, floors: ["annexa", "annexb", "annexc"], name: "Skylands Deep Annex",
  scale: { hp: [1, 1.3, 1.6], damage: [1, 1.15, 1.3] },
  traits: [[], ["swift"], []], // laid over the floor's cloud waves
  messages: {
    stair: "A Skylands Deep Annex: three skyways up, the last a Divine Challenge, and its gate lets you down on the crown of a great tree you have never found. Climb another stair to skip it.",
    next: "The way down has become a stair of cloud, up to the next island of the annex.",
    top: "The annex's last gate opens on cloud and lets you go, far from where you climbed.",
  },
};
export const skyAnnexStair = (seed, rx, ry, place = 1) => place >= 2 && (hashSeed(`${seed}:sky-annex:v1:${rx},${ry}`) % 1000) / 1000 < SKY_ANNEX.chance;
export const skyAnnexFloor = (id) => { const i = SKY_ANNEX.floors.indexOf(skylandModeOf(id)); return i + 1; }; // 0: not an annex run
export const skyAnnexNext = (id) => { const f = skyAnnexFloor(id); return f && f < SKY_ANNEX.floors.length ? String(id).replace(`:m${SKY_ANNEX.floors[f - 1]}:`, `:m${SKY_ANNEX.floors[f]}:`) : null; };
export function rollSkylandMode(seed, at, run) {
  const W = SKY_MODES.weights, total = W.reduce((n, [, w]) => n + w, 0); let r = hashSeed(`${seed}:skyland-mode:v1:${at.rx},${at.ry}:${run}`) % total;
  for (const [m, w] of W) { if (r < w) return m; r -= w; } return W[0][0];
}
export const skylandModeOf = (id) => { const m = /^skyland:.*:m([a-z]+)(?::v\d+)?:t\d+:r\d+$/.exec(String(id || "")); return m && SKY_MODES.names[m[1]] ? m[1] : null; }; // `:v2`: on islands (SKY_ISLES)
export const skylandHops = (id) => { const m = skylandModeOf(id); return m === "cloud" || m === "gate" || m === "annexc" || (m === "gauntlet" && (hashSeed(`${id}:hop`) % 1000) / 1000 < SKY_MODES.gauntletHop); };
// The world beasts that have fallen to you, in a fixed order.
export const slainBeasts = (save) => SKY_MODES.echoes.filter((k) => Number(save?.worldBeasts?.[k]?.slain) > 0);
// The rounds of run `id`: [{ count, kinds, traits, boss, echoes }]; for a 571 run, SKYLANDS.waves with its own keeper.
// The Skylands' angels (sky-angels.ts, Tim 2026-12-26): a `:v3` run gains its lead, the Crooked Orrery or the Carillon Strider (angelPlan); any other run's plan is exactly
// the plan it always had.
export const skylandPlan = (id, save, bossKind = "hollowMarshal", pact = null) => angelPlan(skylandPlanBase(id, save, bossKind, pact), id, save);
function skylandPlanBase(id, save, bossKind = "hollowMarshal", pact = null) { // release 682: `pact`, the Divine Viscera offered
  const mode = skylandModeOf(id), M = SKY_MODES, P = pact || {};
  if (!mode) return SKYLANDS.waves.map((w) => ({ count: w.count, kinds: w.boss ? [bossKind] : w.kinds, traits: w.traits, boss: !!w.boss }));
  const slain = slainBeasts(save), salt = P.reroll ? `:reroll${P.reroll}` : "", shaped = (sizes) => { const out = [...sizes, ...Array(n0(P.round)).fill(VISCERA.offers.round.size)]; return P.lighten && out.length > 1 ? out.slice(0, -1) : out; };
  const rush = (sizes0) => shaped(sizes0).map((n, i) => {
    const picks = slain.length ? Array.from({ length: Math.min(n, slain.length) }, (_, k) => slain[(hashSeed(`${id}:rush:${i}${salt}`) + k) % slain.length]) : [];
    return { count: n, kinds: M.keepers, traits: ["vital"], boss: true, echoes: picks };
  });
  const cloud = (k) => M.cloudWaves.slice(0, k).map((w) => ({ count: w.count, kinds: M.winged, traits: w.traits, boss: false }));
  const floor = SKY_ANNEX.floors.indexOf(mode); // release 678
  if (floor === 2) return rush(M.rushRounds);
  if (floor >= 0) return cloud(M.cloudWaves.length).map((w) => ({ ...w, traits: [...new Set([...w.traits, ...SKY_ANNEX.traits[floor]])] }));
  if (skyIslesOf(id) >= 2) { // Tim, 2026-11-30: a run on islands; a harder one (RERUN) has more of them (SKY_ISLES.tierRounds)
    const I = SKY_ISLES, more = I.tierRounds.filter((t) => skylandTierOf(id) >= t).length, before = (list, add) => [...list.slice(0, -1), ...Array(more).fill(add), list[list.length - 1]];
    const grand = skyIslesOf(id) >= SKY_GRAND.version, winged = grand ? [...M.winged, ...skyAngelKinds(id, "winged")] : M.winged, keepers = grand ? [...M.keepers, ...skyAngelKinds(id, "keeper")] : M.keepers; // v3: the angels' roster (SKY_ANGELS; empty, the same kinds)
    const T = skyWavesPinned(id, save) ? SKY_WAVES : M, cloudT = (k) => T.cloudWaves.slice(0, k).map((w) => ({ count: w.count, kinds: M.winged, traits: [...w.traits], boss: false })); // Tim, 2026-12-29: a run begun from then on takes SKY_WAVES' longer plan; any other keeps SKY_MODES'
    const cloudV2 = () => before(T.cloudWaves, I.extra.cloud).map((w) => ({ count: w.count, kinds: winged, traits: [...w.traits], boss: false }));
    const withKinds = (list) => grand ? list.map((w) => ({ ...w, kinds: w.boss ? keepers : winged })) : list;
    const plan = withKinds(mode === "rush" ? rush(before(T.rushRounds, I.extra.rush)) : mode === "cloud" ? cloudV2() : mode === "gauntlet" ? [...cloudT(T.gauntletCloud), ...rush(before(T.gauntletRounds, I.extra.rush))] : []);
    return plan.map((w) => w.count > I.maxFoes ? { ...w, count: I.maxFoes, ...(w.echoes ? { echoes: w.echoes.slice(0, I.maxFoes) } : {}) } : w);
  }
  return mode === "rush" ? rush(M.rushRounds) : mode === "cloud" ? cloud(M.cloudWaves.length) : mode === "gauntlet" ? [...cloud(M.gauntletCloud), ...rush(M.gauntletRounds)] : [];
}
// More waves (Tim, 2026-12-29: "For Skylands, maybe they hit harder and have more waves"): a run on islands begun from this release
// is stamped on its history (`skyWaves`, game.ts as the climb or the rerun begins: stampSkyWaves) and takes these rounds in place of
// SKY_MODES' own: a cloud hold of five waves (was three), a Divine Challenge of four rounds (was three), a gauntlet of five (was
// four). The Ascension's extra rounds (SKY_ISLES.tierRounds), the pact and the angels' lead lay over them as before, and no round
// passes SKY_ISLES.maxFoes. A run without the stamp (begun before, saved, exactly resumed; the annex's skyways; a release 571 arena)
// keeps the plan it was begun with, and the same seed always gives the same waves.
export const SKY_WAVES = Object.freeze({
  version: 1,
  cloudWaves: Object.freeze([{ count: 6, traits: [] }, { count: 5, traits: ["swift"] }, { count: 5, traits: ["plated"] }, { count: 4, traits: ["vital", "swift"] }, { count: 3, traits: ["vital", "plated", "swift"] }].map((w) => Object.freeze({ ...w, traits: Object.freeze(w.traits) }))),
  rushRounds: Object.freeze([1, 2, 2, 3]), gauntletCloud: 2, gauntletRounds: Object.freeze([2, 2, 3]),
});
export const skyWavesPinned = (id, save) => skyIslesOf(id) >= 2 && Number(save?.consequences?.dungeons?.[id]?.skyWaves) >= SKY_WAVES.version;
// Stamp a run's history as it begins (only a fresh run on islands: an annex skyway or a release 571 arena is left alone).
export function stampSkyWaves(history, id) { if (history && typeof history === "object" && !history.resolved && isSkyland(id) && skyIslesOf(id) >= 2) history.skyWaves = SKY_WAVES.version; return history; }
// Where a sky gate drops you: `hop` sections off in a direction of the run's own.
export function skylandHop(id, rx, ry) {
  const [lo, hi] = SKY_MODES.hop, h = hashSeed(`${id}:hop-to`), d = lo + h % (hi - lo + 1), a = ((h >>> 8) % 3600) / 3600 * Math.PI * 2;
  return { rx: rx + Math.round(Math.cos(a) * d), ry: ry + Math.round(Math.sin(a) * d) };
}
export const isSkyland = (id) => String(id || "").startsWith("skyland:");
export const skylandTierOf = (id) => { const m = /:t(\d+):r\d+$/.exec(String(id)); return m ? Number(m[1]) : 0; };
// Share the inexpensive canonical refusal before any summit destination work.
export function skylandAdmission(save, tier) {
  ensureSkylands(save); const t = n0(tier);
  if (t > 0) return { ok: false, message: `Every climb starts at Ascension 0 now. Clear a Skyland, then pay ${VISCERA.name} at the dais by its way out to run it again at Ascension ${t} and higher.` };
  return { ok: true, tier: t };
}
// Name the run. Returns { ok, id, tier, message }. (Release 571 spent Ascension Sigils here; they are retired: every climb is free.)
export function beginSkyland(save, at, tier, forceMode = null) { // release 631: `forceMode` (the canopy's cloud hold; the stair dais's choice)
  const admission = skylandAdmission(save, tier); if (!admission.ok) return admission;
  const s = save.skylands, t = admission.tier;
  s.runs++; const mode = SKY_MODES.names[forceMode] ? forceMode : rollSkylandMode(save.seed, at, s.runs), isles = SKY_ANNEX.floors.includes(mode) || mode === "gate" ? "" : `:v${SKY_ISLES.version}`; // 2026-11-30: new runs on islands (the annex keeps its three skyways)
  const id = `skyland:${save.seed}:${at.rx},${at.ry}:m${mode}${isles}:t${t}:r${s.runs}`; // release 589: a mode of its own
  if (mode === "gate") return { ok: true, id, tier: t, mode, gate: true, message: "The door opens on nothing but sky, and the sky takes you. You fall a long way, and land far off." };
  const echoes = slainBeasts(save), name = SKY_MODES.names[mode];
  if (mode === "annexa") return { ok: true, id, tier: t, mode, annex: true, message: `${SKY_ANNEX.name.toUpperCase()}${t ? `, Ascension ${t}` : ""}: the first of three skyways. Wings stir in the clouds.` }; // release 678
  const what = mode === "cloud" ? "Wings stir in the clouds." : echoes.length ? "Echoes of the beasts you have felled wait above." : "No beast you have felled answers yet; the keepers of the islands stand in for them.";
  return { ok: true, id, tier: t, mode, message: `${name}${t ? `, Ascension ${t}: everything here is stronger` : ""}. ${what}` };
}
// Release 688 (Tim, 2026-11-01: "the base level skyland should be a lower level... they should all be pretty basic... scales based
// on your character... starting [at] the level that your character is... every addition or modification increases the difficulty...
// over and above your character's current level"): every Skyland foe's health and damage are set from the Wayfarer's level and gear
// as they really stand (level, weapon, health, armour; no world-beast floors or Stage 1 hold) by its role, before anything else: the winged
// things of a cloud hold are light, the keepers sturdier, each echo a modest share of its beast (shared out further when several
// stand in one round, SKY_MODES.echoShare). The Ascension tier (skylandScale), the Divine Viscera pact's might and the annex's
// islands then multiply from there. No regional threat applies in the sky, so every round, the first included, is set the same way.
export const SKY_BASE = { // health: hits of the Wayfarer's weapon (+ per level); damage: a share of the Wayfarer's health, through armour
  winged: { hitsToKill: 4, hpPerLevel: 2, damageShare: .11 },
  keeper: { hitsToKill: 10, hpPerLevel: 5, damageShare: .16 },
  echo: { hitsToKill: 18, hpPerLevel: 8, damageShare: .18 },
}; // Tim, 2026-12-29 ("they hit harder"): blow shares were winged .08, keeper .12, echo .15; below about ring 100 these set the blow, above it SKY_BAILIFF's floor does
// A Skyland foe's base health and damage for `role`, from the Wayfarer (`stats` is game.ts characterStats).
export function skyVitals(role, save, stats = {}) {
  const B = SKY_BASE[role]; if (!B) return null;
  const level = Math.max(1, Number(save?.level) || 1), w = save?.equipment?.[save?.activeWeaponSlot], perHit = Math.max(4, (Number(w?.power) || 6) + (Number(stats.weaponBonus ?? stats.meleeBonus) || 0));
  const maxHp = Math.max(30, Number(save?.maxHp) || 60), guard = Math.max(0, Number(stats.damageReduction) || 0); // defence pack: characterStats (reductionCurve) already holds it below DAMAGE_REDUCTION.cap; no second clamp (an import of stages.ts here reorders module start-up)
  return { hp: Math.round(perHit * B.hitsToKill + B.hpPerLevel * level), damage: Math.max(2, Math.round(maxHp * B.damageShare / (1 - guard))) };
}
// The Foundry Bailiffs' floor (Tim, 2026-12-28: "they're super weak, they die immediately... each one of them needs to be at least
// as strong as one of the foundry bailiffs"): a fresh Skyland foe's health and blow are at least these shares of one Bailiff's
// (game.ts bailiffReference: the Stalker's base vitals × bruisers.ts BRUISER_POWER, at the ring tiers of the stair the run was climbed
// from), each angel's own SKY_ANGELS.vitals laid over the share; an echo's floor is not shared out among its round. The Ascension,
// the pact and the annex multiply from there. Blows stay below a Bailiff's (`damage` < 1): rounds stand up to nine at once
// (SKY_ISLES.maxFoes; cloud waves of six, five and three) where the Bailiffs come three and take turns.
// Tim, 2026-12-29 ("maybe they hit harder and have more waves"): every blow share raised (was winged .25, keeper .3, echo .35), held
// so a par build's biggest single blow stays near 70% of her health at ring 1000 (the angels' heaviest moves, by their own
// SKY_ANGELS.vitals, set that bound) and well under 40% early; the winged a little lighter (was 1.1) as runs on islands gained waves (SKY_WAVES).
export const SKY_BAILIFF = Object.freeze({
  winged: Object.freeze({ hp: 1.05, damage: .35 }),
  keeper: Object.freeze({ hp: 1.5, damage: .38 }),
  echo: Object.freeze({ hp: 1.25, damage: .47 }),
});
// The floor for `role` against reference `ref` ({ hp, damage }: one Bailiff), `mult` the kind's own ({ hp, damage }, SKY_ANGELS.vitals).
export function skyBailiffFloor(role, ref, mult = null) {
  const F = SKY_BAILIFF[role]; if (!F || !ref) return null;
  return { hp: Math.round(F.hp * (Number(mult?.hp) || 1) * (Number(ref.hp) || 0)), damage: Math.round(F.damage * (Number(mult?.damage) || 1) * (Number(ref.damage) || 0)) };
}
// The stair run `id` was climbed from ({ rx, ry }; null if the id names none).
export const skylandStairOf = (id) => { const m = /^skyland:.*:(-?\d+),(-?\d+):(?:m[a-z0-9]+(?::v\d+)?:)?t\d+:r\d+$/.exec(String(id || "")); return m ? { rx: Number(m[1]), ry: Number(m[2]) } : null; }; // (a release 571 run's id names no mode)
export const skyRoleOf = (spawn) => spawn?.skyEcho ? "echo" : spawn?.boss ? "keeper" : "winged";
export function skylandScale(tier) { return { hp: 1 + SKYLANDS.hpPerTier * tier, damage: 1 + SKYLANDS.damagePerTier * tier }; }
// The spawns of wave `wave` (0-based) of run `id`, around `centre` on `open` tiles; the last wave is `bossKind`.
// Release 589: from a plan (skylandPlan); `plan` left out is a 571 run's waves. Echoes stand apart from one another.
export function skylandWave(id, wave, open0, centre, bossKind, plan = null, avoid = null) { // `avoid`: the map's objects (an angel run keeps its foes off them)
  const W = (plan || skylandPlan(id, null, bossKind))[wave], open = W?.angel ? angelOpen(open0, avoid) : open0; if (!W || !open.length) return []; const isles = skyIslesOf(id) >= 2; // on islands an echo drops loot (SKY_ISLES.echoLoot)
  const near = open.filter((q) => Math.hypot(q.x - centre.x, q.y - centre.y) <= 6).sort(byHash((a) => `${id}:w${wave}:${a.x},${a.y}`));
  const pool = near.length >= W.count ? near : open, echoes = W.echoes || [];
  const spots = echoes.length > 1 ? (() => { const out = []; for (const q of [...pool, ...open]) if (out.length < W.count && out.every((o) => Math.hypot(o.x - q.x, o.y - q.y) >= 4)) out.push(q); while (out.length < W.count) out.push(pool[out.length % pool.length]); return out; })() : null;
  const lead = W.lead ? angelLeadSpawn(id, wave, W, open, centre) : null; // the Skylands' host: a pinned run's lead (sky-angels.ts)
  const out = Array.from({ length: W.count }, (_, i) => { const at = spots ? spots[i] : pool[i % pool.length], h = hashSeed(`${id}:w${wave}:kind:${i}`), echo = echoes[i];
    return { id: `${id}:w${wave}:${i}`, kind: echo || W.kinds[h % W.kinds.length], x: at.x, y: at.y, traits: echo ? [] : [...W.traits], skyWave: wave, dungeonRole: "skyland", ...(W.boss ? { boss: true } : {}), ...(echo ? { skyEcho: echo, skyEchoes: echoes.length, noRewards: true, ...(isles ? { skyLoot: SKY_ISLES.echoLoot.items } : {}) } : {}) }; });
  return lead ? [...out, lead] : out;
}
// Clearing tier N: marks and spheres (the sigils it once repaid are retired, 2026-11-30). Returns the rewards given.
export function completeSkyland(save, tier) {
  const s = ensureSkylands(save), t = n0(tier), marks = SKYLANDS.marks + SKYLANDS.marksPerTier * t;
  s.best = Math.max(s.best, t); s.clears++;
  save.currency = (Number(save.currency) || 0) + marks; save.materials ||= {};
  const spheres = { weaponSphere: Math.ceil(t / 2), armorSphere: Math.floor(t / 2) };
  for (const [k, v] of Object.entries(spheres)) if (v) save.materials[k] = (Number(save.materials[k]) || 0) + v;
  return { marks, ...spheres };
}

// Travel seeds (Tim, 2026-11-11: skyways and buoys "should work similarly... re-entering the gate can transfer you somewhere
// else... keep that chance, but add seeds that make it guaranteed"). Relatively rare items held in save.seedPouch (additive at
// schema 14; normalised by ensureSeeds from freshSave and migrateSave, unknown fields kept). A Fossilized Seed planted in the door
// on a great tree's crown is a sure way to the crown of another great tree (game.ts plantFossilSeed). An Opal Seed given to the
// Tide Bearer at the far end of a buoy's dive makes that dive's way up surface beside another buoy far off (game.ts
// tideBearerAction; the passage waits in the dive's history as `opalPassage` until used). Pumice and Crimson Seeds are carried
// only, for now: a later teleportation-shrine task spends them with consumeSeed. Without a seed every door keeps its old chance.
export const SEEDS = {
  kinds: ["fossilized", "opal", "pumice", "crimson"],
  fossilized: { name: "Fossilized Seed", color: "#b9a27c", glint: "#f1e3c2", text: "A seed turned to stone in some older age. Planted in the door on a great tree's crown, it opens a sure way to the crown of another great tree." },
  opal: { name: "Opal Seed", color: "#cfe6ee", glint: "#ffd9f2", text: "Milky and cool, and it shifts like water when turned. A Tide Bearer at the far end of a buoy's deep takes one, and the line then carries you up beside another buoy, far off." },
  pumice: { name: "Pumice Seed", color: "#9a948c", glint: "#e2ddd4", text: "Light as ash and full of small holes. The teleportation shrines are said to know what it is for." },
  crimson: { name: "Crimson Seed", color: "#b0303a", glint: "#ff9a8a", text: "Warm to the touch and red all through. The teleportation shrines are said to know what it is for." },
  // The bizarro world (Tim, 2026-11-15): rarer than any other seed. Kept out of `kinds` so the pouch only gains an `abyssal`
  // count once one is found (older saves and fresh pouches keep their exact shape); grantSeed, consumeSeed and seedCount take it.
  rare: ["abyssal"],
  abyssal: { name: "Abyssal Seed", color: "#2a1f3d", glint: "#7dffd8", text: "Heavy, and the wrong colour from every side you turn it. The teleportation shrines are said to know what it is for, though not gladly." },
};
// Every seed the pouch can hold: the common kinds, then the rare ones.
export const ALL_SEED_KINDS = Object.freeze([...SEEDS.kinds, ...SEEDS.rare]);
// Where seeds turn up (rolled by seed and place, so a place gives the same answer every time; a win is kept in worldFlags so it
// is given once). `overworld`: a seed lying in a section first seen from this release (pinned per Atlas section as
// `seedFindVersion`). `dungeon`: an opened crossing chest. `skyland`: a cleared Skyland. Conservative rates; tune here.
export const SEED_FINDS = {
  version: 1,
  overworld: { chance: .02, weights: [["opal", 3], ["fossilized", 2], ["pumice", 2], ["crimson", 2]] },
  dungeon: { chance: .05, weights: [["fossilized", 1]] },
  skyland: { chance: .2, weights: [["fossilized", 1]] },
};
// How far a seed's crossing reaches: sections off from where it was planted (`hop`, in a direction of its own), the sections
// searched round that spot (`radius`), and the most destinations built or previewed to verify one (`loads`). `near`: the
// second search, round the tree or buoy itself, when nothing answers far off.
export const SEED_TRAVEL = {
  fossilized: { hop: [8, 24], radius: 6, near: 16, loads: 6 },
  opal: { hop: [6, 18], radius: 6, loads: 10, near: 12 },
};
const SEED_KINDS = new Set(ALL_SEED_KINDS);
export function ensureSeeds(save) {
  const q = save.seedPouch && typeof save.seedPouch === "object" && !Array.isArray(save.seedPouch) ? save.seedPouch : (save.seedPouch = {});
  for (const k of SEEDS.kinds) q[k] = n0(q[k]);
  const u = q.used && typeof q.used === "object" && !Array.isArray(q.used) ? q.used : (q.used = {});
  for (const k of SEEDS.kinds) u[k] = n0(u[k]);
  for (const k of SEEDS.rare) { if (Object.hasOwn(q, k)) q[k] = n0(q[k]); if (Object.hasOwn(u, k)) u[k] = n0(u[k]); } // rare kinds: only once held
  return q;
}
export const seedCount = (save, kind) => SEED_KINDS.has(kind) ? n0(save?.seedPouch?.[kind]) : 0;
// Add `n` seeds of `kind`. Returns the new count (0 and nothing changed for an unknown kind).
export function grantSeed(save, kind, n = 1) { if (!SEED_KINDS.has(kind)) return 0; const q = ensureSeeds(save); q[kind] = n0(q[kind]) + n0(n); return q[kind]; }
// Spend one seed of `kind`. Returns true when one was held and is now gone (and counted in `used`), false otherwise.
export function consumeSeed(save, kind) {
  if (!SEED_KINDS.has(kind)) return false; const q = ensureSeeds(save); if (n0(q[kind]) < 1) return false;
  q[kind] -= 1; q.used[kind] = n0(q.used[kind]) + 1; return true;
}
// Which seed (if any) the find `source` at `key` holds. Pure: the same seed, source and key always answer the same.
export function seedFindRoll(seed, source, key) {
  const F = SEED_FINDS[source]; if (!F?.weights) return null;
  const h = hashSeed(`${seed}:seed-find:v${SEED_FINDS.version}:${source}:${key}`); if ((h % 10000) / 10000 >= F.chance) return null;
  const total = F.weights.reduce((n, [, w]) => n + w, 0); let r = hashSeed(`${seed}:seed-kind:v${SEED_FINDS.version}:${source}:${key}`) % total;
  for (const [k, w] of F.weights) { if (r < w) return k; r -= w; } return F.weights[0][0];
}
export const seedFindFlag = (source, key) => `seed-find:${source}:${key}`;
// Where a seed's crossing aims: `hop` sections off from (rx, ry), in a direction drawn from `key`.
export function seedHopTarget(key, rx, ry, [lo, hi]) {
  const h = hashSeed(`${key}:seed-hop`), d = lo + h % (hi - lo + 1), a = ((h >>> 8) % 3600) / 3600 * Math.PI * 2;
  return { rx: rx + Math.round(Math.cos(a) * d), ry: ry + Math.round(Math.sin(a) * d) };
}
// A Tide Bearer's passage as stored in the dive's history: version 1, a destination section and its buoy.
export const validOpalPassage = (q) => q?.v === 1 && [q.rx, q.ry].every(Number.isSafeInteger) && Number.isFinite(q.x) && Number.isFinite(q.y) && q.x >= 0 && q.x < 32 && q.y >= -1 && q.y < 32;
