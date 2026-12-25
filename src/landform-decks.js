// Land decks: walked platforms of stone, plank and liana over the ground, laid by the landscape (traversal rework, round 5;
// Tim, 2026-12-24: "new 3D places in the world"). They are the great tree's canopy-deck machinery (map.canopyDecks: decks of
// { id, level, tier?, cells }, cells tile indexes; roof-decks.ts reads them as decks of kind "canopy") with a `kind` of their own,
// so a section keeps its ground walkable under them:
// - `span`: a liana bridge strung between two karst towers at height (KARST_V46), the floor under it walked as before;
// - `catwalk`: a railed plank and rope catwalk from one of the karst's mobility towers to the tower beside it, high over the floor;
// - `ledge`: a narrow shelf of rock on a karst tower's face (the rest points of a Grip climb: cling 3, a ledge, cling 3) or on one
//   of the Great Ranges' sheer three-level faces (a one-hold climb, and a way along the face);
// - `arch`: a natural rock arch over each pass of the Great Ranges at crest level, so a ridge is walked end to end while the pass
//   is still walked underneath.
// The shared deck rules apply to every kind: the footing, the fall from a deck (FALL, `fall.canopy`), the step down a level that
// settles at once, a deck too high beside one stood on is a wall, tiers stacked over a tile, the ground's hazards far below
// (game.ts onCanopyLayer), a glide passing under, exact resume (playerRuntime.roofDeck) and the canopy graph's creature paths
// (canopy-life.ts canopyGraph). The tree's own rules stay the tree's (roof-decks.ts `tree`): the glider's launch from its decks
// (game.ts lastCrownAt), its dressing in Close View, its mend from the crown (trees.ts mendCanopyLayer), its features and folk.
// Land decks are drawn at the ground's own scale (a level is LIFT_PER_LEVEL in the standard view and OUTDOOR.terrain.level in
// Close View), never the tree's taller one.
//
// Placement rules every kind keeps (checked as it is laid, and by tests/landforms-decks.test.ts):
// - `clear` levels or more between a deck and the ground under it, so nobody walking the ground under it is lifted onto it (a
//   deck is walked onto from ground or a deck within a level beside it: game.ts settleRoofDeck);
// - two decks over one tile `stack` levels apart at least; no two cells of one tier side by side two levels or more apart;
// - never over a structure, a building or the section's border; never hidden in the standard view behind ground drawn in front
//   of it (`coverOk`: a tile south of it in its column whose drawn top stands over the deck's);
// - every cell reached from the plaza by the documented verbs (walking and jumping a level, the Grip's two holds of
//   WALL_CLING: `grip` levels over the footing, the Strider Rig's climb), and from every cell a way back to the plaza without a
//   fall of FALL_LETHAL levels (landDeckReach both ways); a deck that fails goes whole.
// Generation only; nothing here runs per frame. Budgets: at most `cap.cells` cells and `cap.decks` decks a section.
import { hashSeed } from "./random.js?v=r1434-b03616cb9c80";
import { LETHAL_KINDS, sideWalled as wallBetween, FALL_LETHAL } from "./landscape.js?v=r1434-b03616cb9c80"; // (read at call time only: landscape.ts imports this module)

export const LANDFORM_DECKS = Object.freeze({
  version: 1, since: 46, // landscape version 46 (landscape.ts LANDSCAPE_VERSION)
  kinds: Object.freeze(["span", "catwalk", "ledge", "arch"]),
  clear: 2, // levels at least between a deck and the ground under it
  stack: 3, // levels at least between two decks over one tile
  grip: 3, // levels the Grip's chain of two holds climbs over the footing it began from (WALL_CLING.maxRise)
  rig: 5, // the Strider Rig's climb with the Grip (STRIDER_RIG.wallClimb.maxRise)
  cap: Object.freeze({ cells: 360, decks: 40 }),
  cap47: Object.freeze({ cells: 360, decks: 56 }), // landscape 47: room for the catwalks (the cells' cap unchanged)
  karst: Object.freeze({
    span: Object.freeze({ rail: .5 }), // KARST_V33.bridge's spans, laid as decks (the same choice of towers, gaps and rails)
    ledge: Object.freeze({ every: 3, from: 3, below: 2, minRun: 2, maxRun: 6, perTower: 14, max: 120 }), // levels every `every` from `from`, the highest `below` under the summit; runs of 2 to 6 cells
    catwalk: Object.freeze({ gap: Object.freeze([2, 7]), minLevel: 6, max: 2, rail: 1 }), // from a mobility tower's step to the facing step of the tower beside it (a level a step along it at most), railed
    ledgeCatwalk: Object.freeze({ gap: Object.freeze([2, 9]), max: 6, perPair: 2, rail: .5 }), // landscape 47 (KARST_V47): from a ledge on a tower's east face across to a ledge at its level on the west face of the tower beside it
    catwalk47: Object.freeze({ max: 4, minLevel: 5, rail: .55 }), // landscape 47 (KARST_V47): between any two towers a span does not join, `max` a section, `rail` of them railed (the rest open: a fall off the side)
    life: Object.freeze({ count: Object.freeze([0, 1, 2, 3]), from: Object.freeze([0, 12, 30, 60]), spacing: 4, kinds: Object.freeze(["nestGlider", "boughProwler", "podSpitter"]), minLevel: 5 }), // by the section's deck cells
  }),
  ranges: Object.freeze({
    arch: Object.freeze({ levels: Object.freeze([5, 4, 3]), reach: 9, max: 4, minRun: 2 }), // tried highest first; `reach` tiles along the ridge either side of the pass
    arch47: Object.freeze({ levels: Object.freeze([6, 5, 4, 3, 2]), reach: 12, maxRun: 12, max: 5, shift: Object.freeze([0, -1, 1, -2, 2]), rail: .4 }), // landscape 47 (RANGES_V47): more levels, a longer reach, the crest line and the lines beside it; a straight arch railed on `rail` of them
    ledge: Object.freeze({ drop: 3, below: 1, minRun: 2, maxRun: 6, max: 6 }), // over the foot of a `drop`-level face, `below` under its top
  }),
  // the standard view's drawing (renderer.ts drawLandDeckRow)
  std: Object.freeze({ depth: .22, rim: .06, ledge: Object.freeze(["#8d8a7c", "#9b978a", "#837f72"]), arch: Object.freeze(["#9a8f7e", "#a89c89", "#8e8473"]), span: Object.freeze(["#7c5a34", "#8a6640", "#6f5030"]),
    catwalk: Object.freeze(["#94744c", "#a0805a", "#87683f"]), under: "#2e2a24", edge: "#d9c99a", rope: "#c8a86a", liana: "#3f6a2c", post: "#4a3620", shadow: "rgba(10,12,8,.28)" }),
  // landscape 47's polish (renderer.ts paintLandDeckTop, drawLandDeckRow; close-view-outdoor.ts landDeckSolids): every land deck's look,
  // in both views (drawing only: nothing here changes a deck). `cache`: the standard view's top textures kept at most (kind, variant, size).
  look: Object.freeze({ on: true, cache: 48,
    stone: Object.freeze({ hi: "#c9c2ae", lo: "#6d675a", speck: "#5a554a", fleck: "#e4dcc6", crack: "rgba(40,36,30,.55)", lichen: Object.freeze(["#c9a24a", "#d8d3b0", "#9fb07a"]), face: "#6a6252", band: "rgba(30,26,20,.35)", lip: "rgba(236,228,200,.85)" }),
    moss: Object.freeze({ ledge: .5, arch: .35, dark: "#3e5e2a", lit: "#6f9a44" }),
    liana: Object.freeze({ gap: "#2a2416", dark: "#3c2c18", mid: "#6a5330", wrap: "#5f8a3a", leaf: Object.freeze(["#4f8a34", "#3d7028", "#6aa246"]) }),
    plank: Object.freeze({ stringer: "#4a341c", edge: "#5a3f22", worn: "#b39468", grain: "rgba(50,32,16,.35)", peg: "#2e2012", cap: "#7a5a34", mossy: .18, tones: Object.freeze(["#8f6d44", "#9c7a4e", "#82623b", "#a6845a"]) }),
    rope: Object.freeze({ shade: "rgba(30,20,10,.45)" }),
    view: Object.freeze({ archSeg: 3, moss: Object.freeze([.3, .44, .22]), plank: Object.freeze([.55, .43, .29]), sag: .1 }) }),
  // Close View's slabs (close-view-outdoor.ts landDeckSolids): thickness, the rail's height, vertices a section at most by tier
  view: Object.freeze({ slab: Object.freeze({ ledge: .5, arch: .7, span: .16, catwalk: .14 }), rail: .55, post: .05, sag: .12, maxVerts: Object.freeze({ low: 9000, balanced: 14000, full: 20000 }) }),
});
const K = LANDFORM_DECKS;
const W = 32, N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
export const landDeckKind = (d) => !!d && typeof d.kind === "string" && d.kind !== "canopy"; // a land deck (anything not the great tree's)
export const treeDeck = (d) => !!d && !landDeckKind(d);
// The blocked ground a land deck may stand over: water and lethal ground low under it (a river, a canyon's floor, a pool, lava), never a
// wall or a standing stone. The Wayfarer on a deck over one is on the deck (game.ts footprintOpen's land-deck footing).
const UNDER_OK = new Set(["jungleRiver", "cenoteWater", "canalWater", "alpineLake", "river", "canyon", "lava", "abyss", "dungeonWater", "deepWater", "ocean", "oasisPool"]); // oasisPool: landscape 47, a great canyon's bridge over an erg's pool
export const deckOverOk = (t) => !!t && (UNDER_OK.has(t.kind) || LETHAL_KINDS.has(t.kind)) && !(Number(t.elev) > 0);
export const landDecksOf = (map) => (Array.isArray(map?.canopyDecks) ? map.canopyDecks.filter(landDeckKind) : []);

// The standard view's cover (the rule every generator keeps): a deck cell at `level` over tile (x, y) is hidden when a tile south of it
// in its column has a drawn top over the deck's (its rows k south, LIFT_PER_LEVEL a level: elev > level + (k - 1) / lift). Pure.
export function coverOk(tiles, x, y, level, lift = .34) {
  for (let k = 1; y + k < W && (k - 1) * 1 <= (40 - level) * lift + 1; k++) { const e = Number(tiles[(y + k) * W + x]?.elev) || 0; if (e > level + (k - 1) / lift + 1e-9) return false; }
  return true;
}
// One deck record (map.canopyDecks), its cells in walk order; `axis` for a span or catwalk ("x" or "y"), `rail` when railed.
export function landDeck(rx, ry, kind, n, level, cells, extra = {}) { return { id: `land-deck-${rx}-${ry}-${kind}-${n}`, kind, level, cells: cells.slice(), ...extra }; }

// A run of cells whose levels change along it (a span strung between two towers of different heights) as one deck a level: each part
// `${kind}-${n}-${part}`, all of `extra` (its axis, rail and group) on each. Pure.
export function landDeckRuns(rx, ry, kind, n, cells, levels, extra = {}) { const out = []; let a = 0;
  for (let k = 1; k <= cells.length; k++) if (k === cells.length || levels[k] !== levels[a]) { out.push({ id: `land-deck-${rx}-${ry}-${kind}-${n}-${out.length}`, kind, level: levels[a], cells: cells.slice(a, k), ...extra }); a = k; }
  return out; }
// ---------------------------------------------------------------- reach over ground and decks, by the real rules
// The ground's rule (the generators' own: a jump climbs a level, nothing blocked or lethal, thin walls on new ground; a drop of less than
// `lethal` levels), and the decks' (game.ts settleRoofDeck): a step onto a tile takes the highest deck there at or under one level over
// the footing when it is within a level (onto it from ground or a deck beside); from a deck, a tile with a deck lower than a level under it
// is a fall to that deck; with none within reach, its ground: within a level a walk, more than a level up a wall, lower a fall. A railed
// span or catwalk is left only along its axis. Verbs: `grip` (a wall beside the footing: the deck over her own tile or the one behind her,
// or the wall's top, up to `grip` levels higher), `rig` (the same to `rig` levels). Nodes: ground tiles 0..1023, deck cells 1024 + n.
// Returns { ground: Uint8Array(1024), cell: Uint8Array(cells), cells, index } ({ fwd } reach from `start`, or with `back` the nodes from
// which `start` is reached). Bounded: one pass over at most 1,024 + cap.cells nodes, a few neighbours each. Pure.
export function landDeckGraph(map, decks = landDecksOf(map)) {
  const tile = [], level = [], deck = [], byTile = new Map();
  decks.forEach((d, n) => { for (const i of d.cells || []) { if (!Number.isInteger(i) || i < 0 || i >= 1024) continue; const c = tile.length; tile.push(i); level.push(Number(d.level)); deck.push(n); if (!byTile.has(i)) byTile.set(i, []); byTile.get(i).push(c); } });
  for (const L of byTile.values()) L.sort((a, b) => level[a] - level[b]);
  return { decks, tile, level, deck, byTile, n: tile.length };
}
export function landDeckReach(map, opts = {}) {
  const { grip = false, rig = false, leap = false, walls = false, start = { x: 16, y: 16 }, back = false, lethal = FALL_LETHAL, G = landDeckGraph(map, opts.decks), lethalKinds = LETHAL_KINDS, sideWalled = wallBetween } = opts;
  const T = map.tiles, N = 1024 + G.n, seen = new Uint8Array(N), q = [];
  const walk = (t) => !!t && !t.blocked && !lethalKinds.has(t.kind), elev = (i) => Number(T[i]?.elev) || 0;
  const climb = grip || rig ? (rig ? K.rig : K.grip) : 0;
  const lvl = (u) => (u < 1024 ? elev(u) : G.level[u - 1024]), tileOf = (u) => (u < 1024 ? u : G.tile[u - 1024]);
  const railed = (u, dx, dy) => { if (u < 1024) return false; const d = G.decks[G.deck[u - 1024]]; return !!d.rail && (d.axis === "y" ? dx !== 0 : dy !== 0); };
  // the moves out of node u: calls f(v) for each node reached by one walk, step, fall or climb
  const moves = (u, f) => { const i = tileOf(u), x = i % W, y = (i - x) / W, A = lvl(u), onDeck = u >= 1024;
    for (const [dx, dy] of N4) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= W || Y >= W) continue; const j = Y * W + X; if (railed(u, dx, dy)) continue;
      // a deck there in reach: the highest at or under a level over her
      const L = G.byTile.get(j); let best = -1; if (L) for (const c of L) if (G.level[c] <= A + 1 + 1e-9) best = c;
      if (best >= 0) { const Lb = G.level[best], d = G.decks[G.deck[best]], cross = !!d.rail && (d.axis === "y" ? dx !== 0 : dy !== 0);
        if (Lb >= A - 1 - 1e-9) { if (!cross && (onDeck || !T[j]?.blocked)) f(1024 + best); continue; } // walked onto it (never across a rail; from the ground, never over blocked ground)
        if (onDeck) { if (A - Lb < lethal && !cross) f(1024 + best); continue; } } // a lower deck from a deck: a fall to it
      else if (onDeck && L) continue; // from a deck, a tile whose decks all stand over her reach is a wall (game.ts settleRoofDeck)
      const t = T[j]; if (!walk(t)) continue; if (!onDeck && walls && sideWalled && sideWalled(T[i], t, dx, dy)) continue; const E = elev(j);
      if (E > A + 1 + 1e-9) continue; // a wall (the climbs below)
      if (A - E >= lethal) continue; // a lethal drop is no way
      f(j); }
    if (leap) for (const [dx, dy] of N4) for (let r = 2; r <= 3; r++) { const X = x + dx * r, Y = y + dy * r; if (X < 0 || Y < 0 || X >= W || Y >= W) break; const j = Y * W + X, L = G.byTile.get(j); let best = -1; // a running jump straight over one or two tiles (generous, as landscape.ts karstOrdinaryReach), onto a level at most one up
      if (L) for (const c of L) if (G.level[c] <= A + 1 + 1e-9) best = c; if (best >= 0 && A - G.level[best] < lethal) f(1024 + best); else if (best < 0 && walk(T[j]) && elev(j) <= A + 1 + 1e-9 && A - elev(j) < lethal) f(j); }
    if (climb) for (const [dx, dy] of N4) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= W || Y >= W) continue; const j = Y * W + X, t = T[j];
      if (!t || t.slope || lethalKinds.has(t.kind) || elev(j) < Math.floor(A + 1e-9) + 2) continue; // a wall to hold: two levels or more over her (game.ts clingSurface)
      if (!t.blocked && elev(j) <= A + climb + 1e-9) f(j); // up onto its top
      for (const k of [i, (X - 2 * dx >= 0 && X - 2 * dx < W && Y - 2 * dy >= 0 && Y - 2 * dy < W) ? (Y - 2 * dy) * W + (X - 2 * dx) : -1]) { if (k < 0) continue; const L = G.byTile.get(k); if (L) for (const c of L) if (G.level[c] > A + 1e-9 && G.level[c] <= A + climb + 1e-9) f(1024 + c); } } }; // a deck in her column, or behind her
  const s0 = start.y * W + start.x; seen[s0] = 1; q.push(s0);
  if (!back) { for (let k = 0; k < q.length; k++) moves(q[k], (v) => { if (!seen[v]) { seen[v] = 1; q.push(v); } }); }
  else { // the nodes from which start is reached: the reverse of every move (built once: at most a few thousand edges)
    const into = Array.from({ length: N }, () => []); for (let u = 0; u < N; u++) { if (u < 1024 && !walk(T[u])) continue; moves(u, (v) => { into[v].push(u); }); }
    for (let k = 0; k < q.length; k++) for (const u of into[q[k]]) if (!seen[u]) { seen[u] = 1; q.push(u); } }
  return { ground: seen.subarray(0, 1024), cell: seen.subarray(1024), G };
}
// Both ways at once: the deck cells (as a Uint8Array over G's cells) reached from the plaza and leading back to it, with the verbs given.
export function landDeckBoth(map, opts = {}) { const G = landDeckGraph(map, opts.decks), a = landDeckReach(map, { ...opts, G }), b = landDeckReach(map, { ...opts, G, back: true, grip: false, rig: false }); const cell = new Uint8Array(G.n); for (let c = 0; c < G.n; c++) cell[c] = a.cell[c] && b.cell[c] ? 1 : 0; return { cell, G, fwd: a, back: b }; }

// ---------------------------------------------------------------- the rules a deck must keep where it is laid
// `others`: the decks already laid (a tile's decks `stack` apart). `id` the deck being checked. True when every cell keeps them.
export function landDeckFits(map, deck, others = []) {
  const T = map.tiles, set = new Map(); for (const d of others) for (const i of d.cells) { if (!set.has(i)) set.set(i, []); set.get(i).push([d.level, d.tier || 0]); }
  const mine = new Map(); deck.cells.forEach((i) => mine.set(i, deck.level));
  for (const i of deck.cells) { const x = i % W, y = (i - x) / W, t = T[i]; if (!t || x < 1 || y < 1 || x > 30 || y > 30 || (t.blocked && !deckOverOk(t)) || t.structure || t.buildingId || t.canopy) return false; // over open ground, or low water and lethal ground (a deck stood on is the footing: game.ts footprintOpen)
    if ((Number(t.elev) || 0) > deck.level - K.clear + 1e-9) return false; // headroom over the ground
    if (t.blocked && N4.some(([dx, dy]) => { const X = x + dx, Y = y + dy, n = T[Y * W + X]; return X >= 0 && Y >= 0 && X < W && Y < W && !mine.has(Y * W + X) && !!n && !n.blocked && !LETHAL_KINDS.has(n.kind) && Math.abs((Number(n.elev) || 0) - deck.level) <= 1; })) return false; // walked onto from ground only over open ground (on the ground the footing is the ground's: game.ts footprintOpen)
    for (const [L] of set.get(i) || []) if (Math.abs(L - deck.level) < K.stack) return false; // stacked decks apart
    if (!coverOk(T, x, y, deck.level)) return false; }
  return true;
}
// Tiers: each deck takes the lowest tier on which no deck already shares one of its tiles and no cell beside one of its cells stands two
// levels or more from it (stacked tiles keep distinct tiers, and no tier has two cells side by side two levels apart: the canopy layer's
// own rule; canopyGraph keys its nodes by tier). Pure but for the decks' `tier`.
export function assignLandTiers(decks, base = []) { const used = new Map(); const put = (d, t) => { for (const i of d.cells) { if (!used.has(i)) used.set(i, new Map()); used.get(i).set(t, Number(d.level)); } };
  for (const d of base) put(d, d.tier || 0);
  const clash = (d, t) => d.cells.some((i) => { if (used.get(i)?.has(t)) return true; const x = i % W; for (const [dx, dy] of N4) { if (x + dx < 0 || x + dx >= W) continue; const L = used.get(i + dy * W + dx)?.get(t); if (L != null && Math.abs(L - Number(d.level)) >= 2) return true; } return false; });
  for (const d of decks) { let t = 0; while (clash(d, t)) t++; if (t) d.tier = t; else delete d.tier; put(d, t); }
  return decks; }
// Keep only the decks whose every cell is reached both ways (a deck that fails goes whole), then again until none goes (a span left
// without its other end). `opts` as landDeckReach. Returns the decks kept.
export function keepReachedDecks(map, decks, opts = {}) {
  let kept = decks.slice();
  for (let round = 0; round < 6 && kept.length; round++) { const B = landDeckBoth(map, { ...opts, decks: kept }), ok = kept.map(() => true);
    for (let c = 0; c < B.G.n; c++) if (!B.cell[c]) ok[B.G.deck[c]] = false;
    const bad = new Set(kept.filter((d, n) => !ok[n] && d.group).map((d) => d.group)); kept.forEach((d, n) => { if (d.group && bad.has(d.group)) ok[n] = false; }); // a span's parts go together
    const next = kept.filter((_, n) => ok[n]); if (next.length === kept.length) break; kept = next; }
  return kept;
}
// After every generation step (game.ts loadArea, through trees.ts mendCanopyLayer): a land deck with a cell over a tile something later
// laid there (a castle's wall, a building, a tree's wood) or with its headroom gone goes whole, as a canopy cell does. Returns the decks kept.
// Then, as where they were laid, only decks reached both ways are kept (a later pass, a trail or a ford, may have changed the ground round them).
export function mendLandDecks(map, decks) { const T = map.tiles;
  const firm = decks.filter((d) => Array.isArray(d.cells) && d.cells.length && d.cells.every((i) => { const t = T[i]; return t && !(t.blocked && !deckOverOk(t)) && !t.structure && !t.buildingId && t.kind !== "canopyTrunk" && (Number(t.elev) || 0) <= Number(d.level) - K.clear + 1e-9; }));
  const bad = new Set(decks.filter((d) => !firm.includes(d) && d.group).map((d) => d.group)), kept = firm.filter((d) => !(d.group && bad.has(d.group))); // a span's parts go together
  return kept.length ? keepReachedDecks(map, kept, { grip: true, walls: true }) : kept; }

// ---------------------------------------------------------------- creatures up on the land decks (canopy-life.js?v=r1434-b03616cb9c80's own)
// By the section's deck cells (`life.from` thresholds, `life.count`), each a canopy creature (map.canopyLife: game.ts canopyActors makes
// them, canopyGraph moves them) on a deck cell `minLevel` up or more, `spacing` apart, its four neighbours on the layer (a body fits),
// in a hashed order. `land: true`: drawn at the ground's scale. Pure.
export function layLandDeckLife(map, seed, rx, ry, decks) {
  const L = K.karst.life, h = (k) => hashSeed(`${seed}:land-decks:v1:${rx}:${ry}:life:${k}`), n = decks.reduce((k, d) => k + d.cells.length, 0);
  let want = 0; for (let k = 0; k < L.from.length; k++) if (n >= L.from[k]) want = L.count[k]; if (!want) return [];
  const at = new Map(); for (const d of decks) for (const i of d.cells) at.set(`${d.tier || 0}:${i}`, d.level);
  const spots = []; for (const d of decks) { if (d.level < L.minLevel) continue; for (const i of d.cells) { const x = i % W, y = (i - x) / W; let nb = 0; for (const [dx, dy] of N4) { const v = at.get(`${d.tier || 0}:${(y + dy) * W + x + dx}`); if (v != null && Math.abs(v - d.level) <= 1) nb++; } if (nb >= 2) spots.push({ x, y, level: d.level, tier: d.tier || 0, k: h(`${d.id}:${i}`) % 99991 }); } }
  spots.sort((a, b) => a.k - b.k || a.y - b.y || a.x - b.x); const out = [];
  for (const s of spots) { if (out.length >= want) break; if (out.some((o) => Math.hypot(o.x - s.x, o.y - s.y) < L.spacing)) continue; const kind = L.kinds[h(`kind:${out.length}`) % L.kinds.length];
    out.push({ id: `land-life-${rx}-${ry}-${out.length}`, kind, x: s.x, y: s.y, deckLevel: s.level, deckTier: s.tier, land: true }); }
  return out;
}
