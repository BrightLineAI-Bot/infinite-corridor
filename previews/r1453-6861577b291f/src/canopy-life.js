// Life up in the canopy (Tim, 2026-12-23: "we basically had like trees, tree people, or some creatures up there? That's fine... a
// flourishing environment"; round 5 of six great-tree reworks). From tree version 28 (trees.ts TREES_V28, landscape 44) a great
// tree's canopy holds a few creatures of its own and, on the bigger crowns and groves, a small settlement of the Bowerkin, a quiet
// people who live on the decks and do not go down.
//
// - The graph (`canopyGraph`): the canopy layer's cells (map.canopyDecks: each cell a tile at its deck's level, tier by tier; a tile
//   may hold more than one deck) as nodes, joined by `walk` edges (an edge neighbour within `move.step` levels, as she walks),
//   `leap` edges (a straight jump of two or three tiles over a gap, within `leap.levels`: the Bough Prowler's) and `swoop` edges
//   (one to three tiles away and two to four levels up or down, tier to tier: the Nest Glider's). Built once a map (cached by the
//   decks' identity), its search buffers allocated with it; a route is one breadth-first pass over at most `path.maxNodes` nodes.
// - Who lives up there (`layCanopyLife`, pure on the laid layer, hashed from the seed and section): `foes` by the tree's size, one
//   more for each joined companion crown, at most `foes.max` a section; each kind takes the spot it is suited to (a prowler a limb,
//   by a cache it guards; a glider by its nest, else the upper tier; a spitter a vista it holds), spaced apart, off the features and
//   the folk's deck, and clear of the crown where she climbs out. `folk` on a crown of `folk.size` or more, or a grove: two to four
//   on a flat deck, one of them a trader on a bigger settlement.
// - The game (game.ts) makes the foes ordinary pack creatures (monster-pack.ts canopyKin), scaled to the region as every creature
//   is, standing on their deck (`deckLevel`, `deckTier`); it moves them only along this graph (canopyStep, the hops), so they never
//   step off a deck; knocked off one, they fall. The folk are map objects (villagers and a trader) that idle about their deck.
import { hashSeed } from "./random.js?v=r1453-6861577b291f";

export const CANOPY_LIFE = Object.freeze({
  version: 1,
  // creatures by the tree's size (trees.ts canopyTreeSize), one more a joined companion crown, at most `max` (the section's cap);
  // `spacing` tiles apart, `featureGap` from a feature, `crownGap` from the crown's wood where she climbs out
  foes: Object.freeze({ size: Object.freeze([0, 6, 12, 20]), count: Object.freeze([1, 2, 3, 4]), perCompanion: 1, max: 5, spacing: 4, featureGap: 2, crownGap: 3, guard: 3 }),
  kinds: Object.freeze({ prowler: "boughProwler", glider: "nestGlider", spitter: "podSpitter" }),
  // what each kind's movement may use (CANOPY_EDGE bits): walk 1, leap 2, swoop 4
  masks: Object.freeze({ boughProwler: 3, nestGlider: 7, podSpitter: 1 }),
  // the Bowerkin: on a crown of `size` or more (or any grove), `count` [base, max]: one more for a grove and for an upper tier; a
  // trader among them from `traderFrom`; `spread` tiles apart, within `near` of the first; no creature within `clear` of them
  folk: Object.freeze({ size: 10, count: Object.freeze([2, 4]), traderFrom: 3, spread: 2, near: 6, clear: 6,
    wander: Object.freeze({ radius: 2.5, speed: .55, pause: Object.freeze([2.5, 6.5]), watch: 3.2 }) }),
  move: Object.freeze({ step: 1, foot: .2, // walked: a level at most; the body kept `foot` tiles inside the deck's edge
    leap: Object.freeze({ reach: 3, levels: 2, time: .52, arc: .95 }), swoop: Object.freeze({ reach: 3, levels: 4, time: .8, arc: 1.5 }),
    land: 3, // a lunge or dive lands on a deck within this many levels of the one it left (else it stays put)
    space: .62, // great trees, round 6: no closer than this to her or another canopy creature on a deck within a level (game.ts canopySpace: no stacking on her spot on a narrow limb)
    patrol: Object.freeze({ radius: 5, pause: Object.freeze([1.2, 3.4]), speed: .32 }) }),
  path: Object.freeze({ perFrame: 3, retry: .35, maxNodes: 1200 }), // routes searched a frame at most (all canopy actors), each actor's retry
  fall: Object.freeze({ time: .7, words: "falls from the bough." }), // knocked off a deck: the drop (landscape.ts fallDamage by its levels)
});
export const CANOPY_EDGE = Object.freeze({ walk: 1, leap: 2, swoop: 4 });

// ---------------------------------------------------------------- the Bowerkin (original; quiet, as the narrative bible asks)
export const CANOPY_FOLK = Object.freeze({
  people: "Bowerkin",
  names: Object.freeze(["Mirren", "Teasel", "Oakhem", "Linnet", "Corran", "Sedge", "Halloway", "Alder", "Fennick", "Tansy", "Wrenna", "Brisk", "Yarrow", "Hollin"]),
  roles: Object.freeze(["Bough-keeper", "Nest-tender", "Rope-walker", "Bark-reader", "Rain-warden", "Leaf-mender"]),
  trader: Object.freeze({ role: "Bowerkin trader", line: "Seed-oil, cord, a little iron that came up the ropes. Barter if you like; we have no use for marks up here, but you do." }),
  lines: Object.freeze([
    "We do not go down. The ground holds too tightly. Up here it lets you go a little.",
    "The shrines were carved before us. We only keep the moss from them.",
    "Walk soft on the thin boughs. They remember every weight.",
    "From the top crown you can see where the land stops being sure it is land.",
    "The gliders nest above us. We leave their eggs, and they leave our children.",
    "Things climb up from below, sometimes. They never stay long. The height does not want them.",
    "My mother said the tree was here before the road. The road says nothing.",
    "You came up the trunk? Few do. Most who try are read by the fall.",
    "The rain pools are the tree's own water. Drink. It will not mind.",
    "We have no word for down. We say 'away'.",
    "When the wind is right the whole crown hums. We sleep through it now.",
    "Something carved a crown over roots, everywhere up here. We never asked what it meant. It is better not to be told.",
  ]),
});

// ---------------------------------------------------------------- the graph
const W = 32, CELLS = W * W, EIGHT = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]], FOUR = EIGHT.slice(0, 4);
const GRAPHS = new WeakMap(); // map -> graph (rebuilt when map.canopyDecks is replaced)
export const canopyTileXY = (i) => [i % W, Math.floor(i / W)];
// The graph of a map's canopy layer, or null (no layer). Pure apart from the cache.
export function canopyGraph(map) {
  const D = map?.canopyDecks; if (!Array.isArray(D) || !D.length) return null;
  const known = GRAPHS.get(map); if (known && known.decks === D) return known;
  const keys = [], lv = [];
  const seen = new Map(); for (const d of D) { const t = Number(d?.tier) || 0, L = Number(d?.level); if (!Number.isFinite(L) || !Array.isArray(d.cells)) continue; for (const i of d.cells) { if (!Number.isInteger(i) || i < 0 || i >= CELLS) continue; const k = t * CELLS + i; if (seen.has(k)) continue; seen.set(k, keys.length); keys.push(k); lv.push(L); } }
  const n = keys.length; if (!n) return null;
  const tile = new Int16Array(n), level = new Int16Array(n), tier = new Int8Array(n), head = new Int16Array(CELLS).fill(-1), next = new Int16Array(n).fill(-1);
  for (let a = 0; a < n; a++) { tile[a] = keys[a] % CELLS; tier[a] = Math.floor(keys[a] / CELLS); level[a] = lv[a]; next[a] = head[tile[a]]; head[tile[a]] = a; }
  const wood = new Int16Array(CELLS).fill(-1000); // the top of wood standing on a tile (a trunk or a crown's wood), for sight and the leaps
  for (let i = 0; i < CELLS; i++) { const t = map.tiles?.[i]; if (t && (t.kind === "canopyTrunk" || t.blocked && t.canopy)) wood[i] = Number(t.elev) || 0; }
  const nearest = (i, L, reach) => { let best = -1, bd = Infinity; for (let b = head[i]; b >= 0; b = next[b]) { const d = Math.abs(level[b] - L); if (d <= reach && d < bd) { bd = d; best = b; } } return best; };
  const L2 = CANOPY_LIFE.move.leap, S = CANOPY_LIFE.move.swoop, adj = [];
  for (let a = 0; a < n; a++) {
    const out = []; const [x, y] = canopyTileXY(tile[a]), La = level[a], walked = new Set();
    for (const [dx, dy] of FOUR) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= W || Y >= W) continue; const b = nearest(Y * W + X, La, CANOPY_LIFE.move.step); if (b >= 0) { out.push(b, CANOPY_EDGE.walk); walked.add(b); } }
    for (const [dx, dy] of EIGHT) for (let r = 1; r <= Math.max(L2.reach, S.reach); r++) { const X = x + dx * r, Y = y + dy * r; if (X < 0 || Y < 0 || X >= W || Y >= W) break;
      let blocked = false; for (let k = 1; k < r; k++) { const j = (y + dy * k) * W + x + dx * k; if (wood[j] > La - 2) { blocked = true; break; } } if (blocked) break; // wood in the way
      for (let b = head[Y * W + X]; b >= 0; b = next[b]) { if (walked.has(b)) continue; const dl = level[b] - La, ad = Math.abs(dl);
        if (r >= 2 && r <= L2.reach && ad <= L2.levels) { let gap = true; for (let k = 1; k < r; k++) { if (nearest((y + dy * k) * W + x + dx * k, La + dl * k / r, 1) >= 0) { gap = false; break; } } if (gap) out.push(b, CANOPY_EDGE.leap); } // over a gap: a leap
        if (r <= S.reach && ad >= 2 && ad <= S.levels) out.push(b, CANOPY_EDGE.swoop); } } // tier to tier: a swoop
    adj.push(out);
  }
  const start = new Int32Array(n + 1); for (let a = 0; a < n; a++) start[a + 1] = start[a] + adj[a].length / 2;
  const to = new Int16Array(start[n]), via = new Int8Array(start[n]); for (let a = 0; a < n; a++) for (let k = 0; k < adj[a].length; k += 2) { to[start[a] + k / 2] = adj[a][k]; via[start[a] + k / 2] = adj[a][k + 1]; }
  const comp = new Int16Array(n).fill(-1), queue = new Int16Array(n), prev = new Int16Array(n), prevVia = new Int8Array(n), mark = new Int32Array(n);
  let comps = 0; for (let a = 0; a < n; a++) { if (comp[a] >= 0) continue; let qh = 0, qt = 0; queue[qt++] = a; comp[a] = comps; while (qh < qt) { const u = queue[qh++]; for (let e = start[u]; e < start[u + 1]; e++) if (comp[to[e]] < 0) { comp[to[e]] = comps; queue[qt++] = to[e]; } } comps++; }
  const G = { decks: D, n, tile, level, tier, head, next, wood, start, to, via, comp, comps, queue, prev, prevVia, mark, stamp: 0, searches: 0, expanded: 0 };
  GRAPHS.set(map, G); return G;
}
// The node under an actor at (x, y) (its feet: x + .5, y + .75), the one nearest `level` within `reach` levels, or -1.
export function canopyNodeAt(G, x, y, level, reach = CANOPY_LIFE.move.step) {
  if (!G || !Number.isFinite(x) || !Number.isFinite(y)) return -1; const tx = Math.floor(x + .5), ty = Math.floor(y + .75); if (tx < 0 || ty < 0 || tx >= W || ty >= W) return -1;
  let best = -1, bd = Infinity; for (let b = G.head[ty * W + tx]; b >= 0; b = G.next[b]) { const d = Math.abs(G.level[b] - level); if (d <= reach && d < bd) { bd = d; best = b; } } return best;
}
// The node an actor may stand on at (x, y): its feet over a cell within `reach` of `level`, and its body kept `move.foot` inside the
// layer's edge (each of four points round the feet over a cell within a level of it). -1: not there.
export function canopyFootOk(G, x, y, level, reach = CANOPY_LIFE.move.step) {
  const c = canopyNodeAt(G, x, y, level, reach); if (c < 0) return -1; const r = CANOPY_LIFE.move.foot, L = G.level[c];
  if (canopyNodeAt(G, x + r, y, L, 1) < 0 || canopyNodeAt(G, x - r, y, L, 1) < 0 || canopyNodeAt(G, x, y + r, L, 1) < 0 || canopyNodeAt(G, x, y - r, L, 1) < 0) return -1;
  return c;
}
// Where an actor stands on node b (its feet at the cell's middle).
export function canopyNodeX(G, b) { return G.tile[b] % W; }
export function canopyNodeY(G, b) { return Math.floor(G.tile[b] / W) - .25; }
// The first step from node `from` toward node `goal` over the edges in `mask` (CANOPY_EDGE bits): { node, via } in `out`, or false.
// One breadth-first pass, at most CANOPY_LIFE.path.maxNodes nodes; no allocation (the graph's buffers).
export function canopyRoute(G, from, goal, mask, out) {
  if (!G || from < 0 || goal < 0 || from === goal || G.comp[from] !== G.comp[goal]) return false;
  const st = ++G.stamp, { start, to, via, queue, prev, prevVia, mark } = G, cap = CANOPY_LIFE.path.maxNodes; let qh = 0, qt = 0, found = false; G.searches++;
  queue[qt++] = from; mark[from] = st; prev[from] = -1;
  while (qh < qt && qh < cap) { const u = queue[qh++]; G.expanded++; if (u === goal) { found = true; break; }
    for (let e = start[u]; e < start[u + 1]; e++) { if (!(via[e] & mask)) continue; const v = to[e]; if (mark[v] === st) continue; mark[v] = st; prev[v] = u; prevVia[v] = via[e]; queue[qt++] = v; } }
  if (!found) return false;
  let v = goal; while (prev[v] !== from && prev[v] >= 0) v = prev[v];
  out.node = v; out.via = prevVia[v]; return true;
}
// Nodes within `radius` tiles of node c on c's piece of the layer, the k-th of them in a hashed order (`key`): a patrol's next stop.
export function canopyNodeNear(G, c, radius, key) {
  if (!G || c < 0) return -1; const [cx, cy] = canopyTileXY(G.tile[c]), h = hashSeed(key); let pick = -1, best = Infinity;
  for (let ty = Math.max(0, Math.floor(cy - radius)); ty <= Math.min(W - 1, Math.ceil(cy + radius)); ty++) for (let tx = Math.max(0, Math.floor(cx - radius)); tx <= Math.min(W - 1, Math.ceil(cx + radius)); tx++) {
    if (Math.hypot(tx - cx, ty - cy) > radius) continue; for (let b = G.head[ty * W + tx]; b >= 0; b = G.next[b]) { if (b === c || G.comp[b] !== G.comp[c]) continue; const score = ((Math.imul(h ^ (b + 1), 2654435761) >>> 0) % 9973); if (score < best) { best = score; pick = b; } } }
  return pick;
}
// Sight across the layer: no wood standing more than a level over the lower of the two between them.
export function canopySight(G, ax, ay, al, bx, by, bl) {
  if (!G) return true; const low = Math.min(al, bl), steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) * 3));
  for (let k = 1; k < steps; k++) { const x = ax + (bx - ax) * k / steps, y = ay + (by - ay) * k / steps, tx = Math.floor(x + .5), ty = Math.floor(y + .75); if (tx < 0 || ty < 0 || tx >= W || ty >= W) continue; if (G.wood[ty * W + tx] > low + 1) return false; }
  return true;
}

// ---------------------------------------------------------------- who lives up there (generation, trees.ts TREES_V28)
// Pure on the layer as laid (map.canopyDecks, map.canopyPaths, the features in map.objects); hashed from the seed and section.
// Writes map.canopyLife (the creatures' spawns: { id, kind, x, y, deckLevel, deckTier, guards? }) and appends the folk to
// map.objects; returns { foes, folk }.
export function layCanopyLife(map, seed, rx, ry, { size = 0, companions = 0, tiers = 0, grove = false, safe = false } = {}) { // safe: TREES_V29, no hostile creature on a tree that holds the Bowerkin
  const G = canopyGraph(map); if (!G) return { foes: [], folk: [] };
  const C = CANOPY_LIFE, F = C.foes, P = C.folk, h = (k) => hashSeed(`${seed}:canopy-life:v28:${rx}:${ry}:${k}`), xy = canopyTileXY;
  const sizes = new Array(G.comps).fill(0); for (let a = 0; a < G.n; a++) sizes[G.comp[a]]++; const main = sizes.indexOf(Math.max(...sizes));
  const limb = new Set(), vista = new Set(), flatSkip = new Set();
  for (const p of map.canopyPaths || []) { const t = Number(p.tier) || 0; for (const i of p.cells || []) { const k = t * CELLS + i; if (p.kind === "vista") vista.add(k); else if (["limb", "fork", "loop", "rejoin", "bridge", "stair"].includes(p.kind)) limb.add(k); if (p.kind !== "crown" && p.kind !== "shared" && p.kind !== "floor") flatSkip.add(k); } }
  const feats = (map.objects || []).filter((o) => o.canopyFeature), keyOf = (a) => G.tier[a] * CELLS + G.tile[a], dist = (a, b) => { const [ax, ay] = xy(G.tile[a]), [bx, by] = xy(G.tile[b]); return Math.hypot(ax - bx, ay - by); };
  const featAt = (a) => { const [x, y] = xy(G.tile[a]); let d = Infinity; for (const o of feats) d = Math.min(d, Math.hypot(o.x - x, o.y - y)); return d; };
  const top = Number(map.canopy?.top) || 0, crownWood = []; for (let i = 0; i < CELLS; i++) { const t = map.tiles?.[i]; if (t?.kind === "canopyTrunk" && (Number(t.elev) || 0) >= top - 1) crownWood.push(xy(i)); }
  const fromCrown = (a) => { const [x, y] = xy(G.tile[a]); let d = Infinity; for (const [X, Y] of crownWood) d = Math.min(d, Math.hypot(X - x, Y - y)); return d; };
  const trunkBeside = (a) => { const [x, y] = xy(G.tile[a]); return FOUR.some(([dx, dy]) => map.tiles?.[(y + dy) * W + x + dx]?.kind === "canopyTrunk"); };
  const flat = (a) => { const [x, y] = xy(G.tile[a]); return FOUR.every(([dx, dy]) => { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= W || Y >= W) return false; for (let b = G.head[Y * W + X]; b >= 0; b = G.next[b]) if (G.tier[b] === G.tier[a] && G.level[b] === G.level[a]) return true; return false; }); };
  const ok = (a) => G.comp[a] === main && canopyFootOk(G, canopyNodeX(G, a), Math.floor(G.tile[a] / W), G.level[a]) === a;
  const order = (list, key) => list.map((a) => [a, h(`${key}:${keyOf(a)}`)]).sort((p, q) => p[1] - q[1] || p[0] - q[0]).map((p) => p[0]);
  // the Bowerkin first: their deck is theirs
  const folkCount = size >= P.size || grove ? Math.min(P.count[1], P.count[0] + (grove ? 1 : 0) + (tiers ? 1 : 0)) : 0, folk = [], folkNodes = [];
  if (folkCount) { const spots = []; for (let a = 0; a < G.n; a++) if (ok(a) && flat(a) && !flatSkip.has(keyOf(a)) && !trunkBeside(a) && featAt(a) >= 1.5) spots.push(a);
    for (const a of order(spots, "folk")) { if (folkNodes.length >= folkCount) break; if (folkNodes.length && dist(a, folkNodes[0]) > P.near) continue; if (folkNodes.some((b) => dist(a, b) < P.spread)) continue; folkNodes.push(a); }
    if (folkNodes.length < 2) folkNodes.length = 0; }
  const names = order(CANOPY_FOLK.names.map((_, i) => i), "names").map((i) => CANOPY_FOLK.names[i]);
  folkNodes.forEach((a, k) => { const [x, y] = xy(G.tile[a]), trader = k === 0 && folkNodes.length >= P.traderFrom, name = names[k % names.length];
    folk.push({ id: `canopy-folk-${rx}-${ry}-${k}`, kind: trader ? "shelterMerchant" : "villager", canopyFolk: true, name: trader ? `${name} the Trader` : name,
      role: trader ? CANOPY_FOLK.trader.role : CANOPY_FOLK.roles[h(`role:${k}`) % CANOPY_FOLK.roles.length], line: trader ? CANOPY_FOLK.trader.line : CANOPY_FOLK.lines[h(`line:${k}`) % CANOPY_FOLK.lines.length],
      x, y, state: "calm", actions: trader ? ["speak", "trade"] : ["speak"], deckLevel: G.level[a], deckTier: G.tier[a], folkHome: { x, y } }); });
  // the creatures
  let count = 0; for (let k = 0; k < F.size.length; k++) if (size >= F.size[k]) count = F.count[k]; count = Math.min(F.max, count + F.perCompanion * companions);
  if (safe && folk.length) count = 0; // TREES_V29 (Tim, 2026-12-24: "the tree canopies with the towns can feel safe"): the Bowerkin's tree is theirs alone
  const nest = feats.find((o) => o.canopyFeature === "nest"), cache = feats.find((o) => o.canopyFeature === "cache"), maxTier = Math.max(...Array.from(G.tier));
  const free = (a) => ok(a) && featAt(a) >= F.featureGap && fromCrown(a) >= F.crownGap && folkNodes.every((b) => dist(a, b) >= P.clear);
  const near = (o) => (a) => Math.hypot(G.tile[a] % W - o.x, Math.floor(G.tile[a] / W) - o.y) <= F.guard;
  const all = []; for (let a = 0; a < G.n; a++) if (free(a)) all.push(a);
  const kindsHere = []; if ([...limb].length) kindsHere.push("prowler"); if (nest || maxTier > 0) kindsHere.push("glider"); if (vista.size) kindsHere.push("spitter"); if (!kindsHere.length) kindsHere.push("prowler");
  const kinds = order(kindsHere.map((_, i) => i), "kinds").map((i) => kindsHere[i]), foes = [], taken = [];
  const pick = (list, key) => { for (const a of order(list, key)) if (taken.every((b) => dist(a, b) >= F.spacing)) return a; return -1; };
  for (let k = 0; k < count && all.length; k++) {
    const kind = kinds[k % kinds.length]; let a = -1, guards = null;
    if (kind === "glider") { if (nest && k < kinds.length) { a = pick(all.filter(near(nest)), `glider:${k}`); if (a >= 0) guards = nest.id; } if (a < 0) a = pick(all.filter((b) => G.tier[b] === maxTier), `glider:top:${k}`); }
    else if (kind === "spitter") a = pick(all.filter((b) => vista.has(keyOf(b))), `spitter:${k}`);
    else { if (cache && k < kinds.length) { a = pick(all.filter(near(cache)), `prowler:cache:${k}`); if (a >= 0) guards = cache.id; } if (a < 0) a = pick(all.filter((b) => limb.has(keyOf(b))), `prowler:${k}`); }
    if (a < 0) a = pick(all, `any:${k}`); if (a < 0) break;
    const [x, y] = xy(G.tile[a]); taken.push(a);
    foes.push({ id: `canopy-life-${rx}-${ry}-${k}`, kind: C.kinds[kind], x, y, deckLevel: G.level[a], deckTier: G.tier[a], ...(guards ? { guards } : {}) });
  }
  map.canopyLife = foes; if (folk.length) map.objects = [...(map.objects || []), ...folk];
  return { foes, folk };
}
// After a mend (trees.ts mendCanopyLayer): the spawns whose cell is no longer on the layer at its level go with it.
export function mendCanopyLife(map) {
  if (!Array.isArray(map?.canopyLife) || !map.canopyLife.length) return false; const at = new Set(); for (const d of map.canopyDecks || []) for (const i of d.cells || []) at.add(`${Number(d.tier) || 0}:${i}:${d.level}`);
  const before = map.canopyLife.length; map.canopyLife = map.canopyLife.filter((q) => at.has(`${q.deckTier || 0}:${Math.floor(q.y) * W + Math.floor(q.x)}:${q.deckLevel}`)); return map.canopyLife.length !== before;
}
