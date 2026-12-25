// The Grove Ascent (Tim, 2026-12-24: "a crossing dungeon type... like a great tree, a condensed great tree. You have to go from the
// base to the top, and sometimes from the top to the base, with a winding series of branches. It's like a grove... the only dungeon
// you can play in Close View so far"). A rare crossing, rolled once when an ordinary crossing in tree country is first generated
// (`groveAscent` on its history: the version, 0 for none; a crossing generated before has no pin and never becomes one).
//
// It is not a new engine: the map is a closed glade of moss and roots (32 by 32, a section's size, walled by root wood), and on it
// the great tree package (trees.ts growTrees, at the Rite's tree version 29) grows a grove: a climbed tree wound round its trunk,
// companion trunks whose crowns join it in one canopy (shared decks and bridges), the limb network with its forks, loops, vistas and
// landings, upper tiers, features (caches, nests, rain pools, shrines) and the canopy's own creatures. Everything that holds on a
// great tree holds here (game.ts treeArea): the decks, the tiers, the footing of release 1420, the falls (FALL, `fall.canopy`,
// FALL_LETHAL: lethal from five levels) and, on an ascent, the glider.
// - Ascent (most): she starts at the roots by the climb's foot and the warden waits on the crown, where the tree's door was.
// - Descent (`descentShare`): she starts on the crown and the warden waits in the root hollow by the climb's foot. The glider does
//   not open in a descent (GROVE_ASCENT.text.noGlide), so the way down is the climb; the vine down from a vista is not laid there.
// The warden is the crossing's guardian (boss, gateWarden): its fall clears the crossing and pays once (dungeon-completion.ts), and
// the cleared return opens where it fell. The route is proved by groveAscentRoute (walked a level at a time, deck and wood alike,
// no jump, no glide, no tool); a map whose goal it cannot reach is laid again from the next attempt.
// Bounded: at most `attempts` tree layouts once per crossing generation; nothing per frame.
import { hashSeed } from "./random.js?v=r1430-774d1b36be1e";
import { growTrees, mendCanopyLayer } from "./trees.js?v=r1430-774d1b36be1e";
import { reachableFromPlaza, trappedTiles, sectionRegion } from "./landscape.js?v=r1430-774d1b36be1e";
import { roofDeckIndex } from "./roof-decks.js?v=r1430-774d1b36be1e";

export const GROVE_ASCENT = Object.freeze({
  version: 1,
  regionsVersion: 46, // the world regions read for the roll (landscape.ts regionAt at this version), pinned so the roll never moves
  // of the ordinary crossings first generated from this version on, in sections of these regions (hashed per crossing); none elsewhere
  rate: Object.freeze({ jungle: 1 / 16, forest: 1 / 20, amber: 1 / 20 }),
  descentShare: .3, // of the Grove Ascents, the share laid as a descent (hashed per crossing)
  size: 32,
  treeVersion: 29, // trees.ts: the Rite's tree at version 29 (broad, layer, limb network, tiers, grove, features, life)
  attempts: 16, // tree layouts tried, each from its own hashed site; the first with `minCompanions` joined trunks and a proved route wins, else the best proved one
  minCompanions: 2, // joined companion trunks wanted (with the climbed tree: three trunks or more)
  clearing: 2, // tiles round the glade's middle kept open (the trees stand round it)
  floor: Object.freeze({ moss: "fungusFloor", roots: "rootFloor", wall: "stranglerFig", knot: "rootKnot", cap: "glowcap", lamp: "groveLantern" }), // the wall: a cage of roots (the Karst Jungle's strangler fig), drawn as roots, not a ridge
  // The lantern rest (Tim, 2026-12-25: "the groves can have a midsection safe point"): one along the way, about halfway: in an ascent
  // the first crown at or past `rest.ascent` of the route (else the first bough past half), in a descent the first bough past
  // `rest.descent` (a mid tier). Reached (within `reach` tiles, at its height), it is lit; a death after that wakes her there.
  rest: Object.freeze({ ascent: .4, descent: .5, reach: .9, levels: .6 }),
  dress: Object.freeze({ roots: .3, caps: .05, knots: .03, lanterns: 8, lanternGap: 4 }), // shares of the free floor; lanterns on posts (blocked tiles)
  rootFoes: Object.freeze({ kinds: Object.freeze(["rootBrute", "coilStalker", "veilMoth"]) /* the verdant ruins' own (adventures.ts) that walk a crossing */, count: Object.freeze([2, 4]), gap: 4, clearOfStart: 6 }),
  warden: Object.freeze({ kind: "rootBrute", name: "Grove Warden" }),
  // the look: denser, interior-lit gloom than a great tree in the open (Close View: close-view-outdoor.ts OUTDOOR's own tables, no new
  // sky: a night mood, so the carried light is at its strongest, over a fen's murky sky)
  look: Object.freeze({ mood: "night", sky: "fog" }),
  goalCache: true, // a chest beside the warden (the game's own loot, once)
  text: Object.freeze({
    name: "Grove Ascent", descentName: "Grove Descent",
    enterUp: "A grove of great trunks, close and dark, lit by fungus and old lanterns. The way out is at the top: climb.",
    enterDown: "You stand in the crown of a grove of great trunks. The way out is down among the roots. The air here will not hold a wing.",
    restName: "Grove lantern", restLit: "The lantern holds your place.", restWoke: "You wake by the grove lantern. The climb is still yours.",
    noGlide: "The grove's air won't hold a wing.",
    lore: "Trunks crowd together over a floor of moss and roots. Somebody hung lanterns here, long ago, all the way up.",
  }),
});

const W = 32, N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]], idx = (x, y) => y * W + x;
const frac = (s) => (hashSeed(s) % 100000) / 100000;
export const isGroveAscentMap = (map) => !!map?.groveAscent;
export const groveDescent = (map) => map?.groveAscent?.dir === "descent";

// The crossing's section from its id (dungeon:<seed>:g<n>:<rx>:<ry>:<object>), or null.
export function groveSectionOf(id) { const m = String(id || "").match(/^dungeon:[^:]*:g\d+:(-?\d+):(-?\d+):/); return m ? { rx: Number(m[1]), ry: Number(m[2]) } : null; }
export function groveRegion(seed, id) { const s = groveSectionOf(id); return s ? sectionRegion(seed, s.rx, s.ry, GROVE_ASCENT.regionsVersion).type : null; }
// Is this crossing a Grove Ascent? Pure on the seed and the id. Returns its direction, or null.
export function groveAscentRoll(seed, id) {
  const G = GROVE_ASCENT, rate = G.rate[groveRegion(seed, id)] || 0; if (!(rate > 0)) return null;
  if (frac(`${seed}:grove-ascent:v${G.version}:${id}`) >= rate) return null;
  return frac(`${seed}:grove-ascent:dir:v${G.version}:${id}`) < G.descentShare ? "descent" : "ascent";
}

// ---------------------------------------------------------------- the route (the solver)
// Surfaces: every open tile at its height (wood or ground), and every canopy deck cell at its deck's level (tier by tier). A step
// goes to an edge neighbour within one level up or down (the climb's and the layer's own rule; a jump is never needed). Lethal
// ground is never stood on. Returns { reached: Uint8Array per node, nodes, at(x, y, level) } over nodes tile×(1+tiers).
export function groveSurfaces(map) {
  const T = map.tiles, X = roofDeckIndex(map), byKey = new Map(), nodes = [];
  const add = (i, level, deck) => { const k = `${i}:${level}`; if (byKey.has(k)) return; byKey.set(k, nodes.length); nodes.push({ i, level, deck }); };
  for (let i = 0; i < W * W; i++) { const t = T[i]; if (t && !t.blocked) add(i, Number(t.elev) || 0, null); }
  for (const d of X.decks) if (d.canopy) for (const i of d.cells) add(i, d.level, d.id);
  return { nodes, byKey, at: (x, y, level) => byKey.get(`${idx(x, y)}:${level}`) };
}
export function groveReach(map, from, S = groveSurfaces(map), prev = null) {
  const seen = new Uint8Array(S.nodes.length), q = []; for (const k of from) if (k != null && !seen[k]) { seen[k] = 1; q.push(k); if (prev) prev[k] = -1; }
  const levelsAt = new Map(); for (let k = 0; k < S.nodes.length; k++) { const n = S.nodes[k]; let L = levelsAt.get(n.i); if (!L) levelsAt.set(n.i, L = []); L.push(k); }
  for (let h = 0; h < q.length; h++) { const n = S.nodes[q[h]], x = n.i % W, y = Math.floor(n.i / W);
    for (const [dx, dy] of N4) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= W) continue;
      for (const k of levelsAt.get(idx(nx, ny)) || []) if (!seen[k] && Math.abs(S.nodes[k].level - n.level) <= 1) { seen[k] = 1; q.push(k); if (prev) prev[k] = q[h]; } } }
  return seen;
}
// Is the goal reached from the start on foot? (the generator's gate, and the tests' solver)
export function groveAscentRoute(map) {
  const G = map?.groveAscent; if (!G) return false; const S = groveSurfaces(map), a = S.at(G.start.x, G.start.y, G.start.level), b = S.at(G.goal.x, G.goal.y, G.goal.level);
  if (a == null || b == null) return false; return !!groveReach(map, [a], S)[b];
}

// The shortest such way from the start to the goal, as [{ x, y, level, deck }] (tests and the lab), or null.
export function groveRoutePath(map) {
  const G = map?.groveAscent; if (!G) return null; const S = groveSurfaces(map), a = S.at(G.start.x, G.start.y, G.start.level), b = S.at(G.goal.x, G.goal.y, G.goal.level); if (a == null || b == null) return null;
  const prev = new Int32Array(S.nodes.length).fill(-2), seen = groveReach(map, [a], S, prev); if (!seen[b]) return null;
  const out = []; for (let k = b; k >= 0; k = prev[k]) { const n = S.nodes[k]; out.unshift({ x: n.i % W, y: Math.floor(n.i / W), level: n.level, deck: n.deck }); } return out;
}
// ---------------------------------------------------------------- the generator
function glade(seed, id) {
  const F = GROVE_ASCENT.floor, tiles = [];
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const edge = x === 0 || y === 0 || x === W - 1 || y === W - 1;
    tiles.push(edge ? { x, y, kind: F.wall, blocked: true, landscape: "grove", elev: 0, detail: (x * 7 + y * 3) % 4 } : { x, y, kind: frac(`${seed}:${id}:grove-floor:${x}:${y}`) < GROVE_ASCENT.dress.roots ? F.roots : F.moss, blocked: false, landscape: "grove", elev: 0, detail: (x * 5 + y * 11) % 4 }); }
  return tiles;
}
function layAttempt(seed, id, k) {
  const G = GROVE_ASCENT, c = Math.floor(W / 2), r = G.clearing, map = { tiles: glade(seed, id), objects: [], enemySpawns: [], exits: {}, landscape: { version: 46, biome: G.look.sky, name: G.text.name }, skyMood: G.look.mood };
  const rx = 4096 + (hashSeed(`${seed}:${id}:grove-site:${k}`) % 60000), ry = -(4096 + (hashSeed(`${seed}:${id}:grove-site-y:${k}`) % 60000)); // the tree package's site: its own, never a real section's
  const ground = (x, y) => { const t = x >= 1 && y >= 1 && x <= 30 && y <= 30 && map.tiles[idx(x, y)]; return !!t && !t.blocked && !t.slope && !(t.elev > 0) && !t.canopy && !(Math.abs(x - c) <= r && Math.abs(y - c) <= r); };
  const tree = growTrees(map, seed, rx, ry, { ground, reachable: (m) => reachableFromPlaza(m, { x: c, y: c }), trapped: (m) => trappedTiles(m, W, W, { x: c, y: c }), version: 14, region: "rite", force: true, broad: true, layer: true, net: true, tiered: true, grove: true, features: true, life: true, safe: false });
  return tree ? { map, rx, ry, companions: (map.canopy.trees || []).filter((t) => t.grove).length } : null;
}
// The foot of the climb: an open ground tile beside the lowest wood of the climbed tree (elev 1), reached from the glade's middle.
function climbFoot(map) {
  const c = Math.floor(W / 2), seen = reachableFromPlaza(map, { x: c, y: c }); let best = null;
  for (let i = 0; i < W * W; i++) { const t = map.tiles[i]; if (!t?.canopy || t.blocked || Number(t.elev) !== 1) continue; const x = i % W, y = Math.floor(i / W);
    for (const [dx, dy] of N4) { const j = idx(x + dx, y + dy), g = map.tiles[j]; if (g && !g.blocked && !g.canopy && !(g.elev > 0) && seen[j] && (!best || j < best.j)) best = { j, x: x + dx, y: y + dy, wood: { x, y } }; } }
  return best;
}
// The crown farthest along the way from the climb's foot: of every trunk's crown tiles (the climbed tree's and each joined companion's),
// the one the most steps away on foot (so the way runs the climb, then the bridges and decks across the grove), and a crown tile of
// the same trunk beside it. Ties go to the lower tile index.
function farCrown(map, foot) {
  const S = groveSurfaces(map), from = S.at(foot.x, foot.y, 0), dist = new Int32Array(S.nodes.length).fill(-1); if (from == null) return null;
  const prev = new Int32Array(S.nodes.length).fill(-2), seen = groveReach(map, [from], S, prev);
  const depth = (k) => { if (dist[k] >= 0) return dist[k]; let n = 0, j = k; const walk = []; while (j >= 0 && dist[j] < 0) { walk.push(j); j = prev[j]; } let base = j >= 0 ? dist[j] : -1; for (let w = walk.length - 1; w >= 0; w--) dist[walk[w]] = ++base; return dist[k]; };
  let best = null;
  for (const tr of map.canopy.trees || []) { const crown = []; for (let j = 0; j < tr.size; j++) for (let i = 0; i < tr.size; i++) { const x = tr.x0 + i, y = tr.y0 + j, t = map.tiles[idx(x, y)]; if (t?.kind === "canopyTrunk" && Number(t.elev) === Number(tr.top)) crown.push({ x, y }); }
    for (const q of crown) { const k = S.at(q.x, q.y, Number(tr.top)); if (k == null || !seen[k]) continue; const d = depth(k), i = idx(q.x, q.y);
      if (!best || d > best.d || (d === best.d && i < best.i)) best = { d, i, x: q.x, y: q.y, level: Number(tr.top), crown, companion: !!tr.grove }; } }
  if (!best) return null;
  const stand = best.crown.filter((q) => q.x !== best.x || q.y !== best.y).sort((a, b) => (Math.abs(a.x - best.x) + Math.abs(a.y - best.y)) - (Math.abs(b.x - best.x) + Math.abs(b.y - best.y)) || a.y - b.y || a.x - b.x)[0] || best;
  return { mid: { x: best.x, y: best.y }, stand: { x: stand.x, y: stand.y }, top: best.level, steps: best.d, companion: best.companion };
}
function dressGlade(map, seed, id, keep) {
  const G = GROVE_ASCENT, F = G.floor, D = G.dress, busy = new Set(keep);
  for (const o of map.objects) busy.add(idx(Math.round(o.x), Math.round(o.y)));
  for (const d of map.canopyDecks || []) for (const i of d.cells || []) busy.add(i); // never a blocked tile under a deck: loadArea's mend (trees.ts mendCanopyLayer) takes a deck cell off one
  const near = (i, set, d) => { const x = i % W, y = Math.floor(i / W); for (const j of set) if (Math.abs(j % W - x) <= d && Math.abs(Math.floor(j / W) - y) <= d) return true; return false; };
  // glowing caps and root knots on free floor that walls nothing off (checked against the middle's reach)
  const c = Math.floor(W / 2), before = reachableFromPlaza(map, { x: c, y: c });
  for (let i = 0; i < W * W; i++) { const t = map.tiles[i]; if (!t || t.blocked || t.canopy || t.elev > 0 || busy.has(i) || near(i, keep, 1)) continue; const x = i % W, y = Math.floor(i / W);
    const f = frac(`${seed}:${id}:grove-dress:${x}:${y}`), kind = f < D.caps ? F.cap : f < D.caps + D.knots ? F.knot : null; if (!kind) continue;
    const was = { ...t }; Object.assign(t, { kind, blocked: true }); const now = reachableFromPlaza(map, { x: c, y: c }); let cut = false; for (let j = 0; j < W * W; j++) if (before[j] && !now[j] && !map.tiles[j].blocked) { cut = true; break; }
    if (cut) { for (const k2 of Object.keys(t)) delete t[k2]; Object.assign(t, was); } }
  // old lanterns on posts (`groveLantern`, a blocked tile on moss, drawn lit in both views), `lanternGap` apart, walling nothing off
  const lit = []; for (let k = 0; k < 400 && lit.length < D.lanterns; k++) { const i = hashSeed(`${seed}:${id}:grove-lantern:${k}`) % (W * W), t = map.tiles[i]; if (!t || t.blocked || t.canopy || t.elev > 0 || busy.has(i) || near(i, keep, 1) || near(i, lit, D.lanternGap)) continue;
    const was = { ...t }; Object.assign(t, { kind: F.lamp, blocked: true }); const now = reachableFromPlaza(map, { x: c, y: c }); let cut = false; for (let j = 0; j < W * W; j++) if (before[j] && !now[j] && !map.tiles[j].blocked) { cut = true; break; }
    if (cut) { for (const k2 of Object.keys(t)) delete t[k2]; Object.assign(t, was); continue; } lit.push(i); busy.add(i); }
}
export function generateGroveAscent(seed, id, dir = "ascent", version = GROVE_ASCENT.version) {
  const G = GROVE_ASCENT; let pick = null, k = 0;
  for (; k < G.attempts; k++) { const a = layAttempt(seed, id, k); if (!a) continue; const foot = climbFoot(a.map); if (!foot) continue; a.foot = foot;
    if (!pick || a.companions > pick.companions) pick = a; if (a.companions >= G.minCompanions) break; }
  if (!pick) return null;
  // a layout whose way is not proved on the layer as the game keeps it is passed over for the next attempt (bounded by `attempts`)
  const laid = layGrove(seed, id, dir, version, pick); if (laid) return laid;
  for (k++; k < G.attempts; k++) { const a = layAttempt(seed, id, k); if (!a) continue; const foot = climbFoot(a.map); if (!foot) continue; a.foot = foot; const m = layGrove(seed, id, dir, version, a); if (m) return m; }
  return null;
}
function layGrove(seed, id, dir, version, pick) {
  const G = GROVE_ASCENT;
  mendCanopyLayer(pick.map); // the layer exactly as loadArea mends it (game.ts), so the way proved is the way played
  const { map, foot } = pick, cr = farCrown(map, foot); if (!cr) return null;
  dressGlade(map, seed, id, [idx(foot.x, foot.y), idx(cr.mid.x, cr.mid.y), idx(cr.stand.x, cr.stand.y), idx(W / 2, W / 2)]); // before anything of either way is laid: a descent is the same grove
  map.objects = map.objects.filter((o) => o.kind !== "canopyGate" && !o.canopyFolk && o.kind !== "villager" && o.canopyFeature !== "lookout" && !(dir === "descent" && o.canopyFeature === "vine")); // no door out of the crown, no Bowerkin, no vine down in a descent
  const up = dir !== "descent", start = up ? { x: foot.x, y: foot.y, level: 0 } : { x: cr.stand.x, y: cr.stand.y, level: cr.top }, goal = up ? { x: cr.mid.x, y: cr.mid.y, level: cr.top } : { x: foot.x, y: foot.y, level: 0 };
  // descent: the warden's hollow is the climb's foot; she arrives on the crown. Ascent: she arrives at the foot, the warden on the crown.
  const wardenAt = up ? goal : (() => { const c = Math.floor(W / 2); return { x: c, y: c, level: 0 }; })();
  Object.assign(map, { id, seed, name: up ? G.text.name : G.text.descentName, recipe: "grove-ascent", identity: "a grove of great trunks", danger: "heights", width: W, height: W,
    entry: { x: start.x, y: start.y }, groveAscent: { version, dir: up ? "ascent" : "descent", start, goal, rx: pick.rx, ry: pick.ry, companions: pick.companions, steps: cr.steps, far: cr.companion } });
  // the way out stands a step from where she arrives (never on her: it is drawn as a doorway), on a tile at her height
  const exitAt = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]].map(([dx, dy]) => ({ x: start.x + dx, y: start.y + dy })).find((q) => { const t = map.tiles[idx(q.x, q.y)]; return t && !t.blocked && (Number(t.elev) || 0) === start.level && (up ? !t.canopy : true) && !(q.x === goal.x && q.y === goal.y) && !map.objects.some((o) => Math.round(o.x) === q.x && Math.round(o.y) === q.y); }) || start;
  map.objects.push({ id: "grove-exit", kind: "exit", name: up ? "Back down to the world" : "Back out of the crown", x: exitAt.x, y: exitAt.y, state: "open", actions: ["exit"], groveExit: true }); // drawn as a hollow under a root arch (renderer.ts, close-view-outdoor.ts)
  if (G.goalCache) { const spot = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => ({ x: wardenAt.x + dx, y: wardenAt.y + dy })).find((q) => { const t = map.tiles[idx(q.x, q.y)]; return t && !t.blocked && (Number(t.elev) || 0) === wardenAt.level && !map.objects.some((o) => Math.round(o.x) === q.x && Math.round(o.y) === q.y); }); if (spot) map.objects.push({ id: "grove-warden-cache", kind: "chest", name: "Warden's cache", x: spot.x, y: spot.y, state: "closed", actions: ["open"], groveCache: true }); }
  map.enemySpawns = [{ id: "grove-warden", kind: G.warden.kind, name: G.warden.name, x: wardenAt.x, y: wardenAt.y, boss: true, dungeonRole: "gateWarden", groveWarden: true }];
  // root foes on the floor, away from the start and the warden
  const F = G.rootFoes, n = F.count[0] + hashSeed(`${seed}:${id}:grove-foes`) % (F.count[1] - F.count[0] + 1), placed = [];
  for (let k = 0; k < 300 && placed.length < n; k++) { const i = hashSeed(`${seed}:${id}:grove-foe:${k}`) % (W * W), t = map.tiles[i], x = i % W, y = Math.floor(i / W); if (!t || t.blocked || t.canopy || t.elev > 0) continue;
    if (up && Math.hypot(x - start.x, y - start.y) < F.clearOfStart) continue; if (placed.some((q) => Math.hypot(q.x - x, q.y - y) < F.gap) || Math.hypot(x - wardenAt.x, y - wardenAt.y) < F.gap) continue;
    placed.push({ id: `grove-foe-${placed.length}`, kind: F.kinds[hashSeed(`${seed}:${id}:grove-foe-kind:${k}`) % F.kinds.length], x, y }); }
  map.enemySpawns.push(...placed);
  mendCanopyLayer(map); // again, as loadArea will (nothing blocked lies under a deck, so it is the same layer)
  if (!groveAscentRoute(map)) return null; // never laid without a proved way (the caller lays an ordinary crossing instead)
  // the lantern rest, on a tile of wood along the route (never a deck cell: it stands at the wood's own height), never the start or goal
  { const path = groveRoutePath(map), R = G.rest, from = Math.floor(path.length * (up ? R.ascent : R.descent)), wood = (q) => !q.deck && map.tiles[idx(q.x, q.y)]?.canopy && !(q.x === start.x && q.y === start.y) && !(q.x === goal.x && q.y === goal.y) && !map.objects.some((o) => Math.round(o.x) === q.x && Math.round(o.y) === q.y);
    const crownTop = new Set((map.canopy.trees || []).map((t) => Number(t.top))), crown = (q) => map.tiles[idx(q.x, q.y)]?.kind === "canopyTrunk" && crownTop.has(q.level);
    const at = (up ? path.slice(from).find((q) => wood(q) && crown(q)) : null) || path.slice(Math.floor(path.length / 2)).find(wood) || path.slice(from).find(wood);
    if (at) map.objects.push({ id: "grove-rest", kind: "groveRest", name: G.text.restName, x: at.x, y: at.y, atLevel: at.level, state: "dark", actions: [], groveRest: true }); }
  return map;
}
