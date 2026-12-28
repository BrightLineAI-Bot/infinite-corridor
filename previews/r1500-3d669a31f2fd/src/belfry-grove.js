// The Hollow Grove inside the fallen Wandering Belfry: the pure part (belfry-grove-state.ts holds the table and the save record,
// belfry-grove-hooks.ts runs it in the game).
//
// - The hulk: where a Belfry fallen at `at` rests (the turtle shell's own search, turtle-shell.ts placeTurtleShell, over its 5 x 3
//   footprint, on ground only: a hulk is never ringed with sand at sea) and how it is laid over a loaded section (applyBelfryHulk,
//   idempotent): its footprint blocked, decor under it cleared, the hulk (drawn: belfry-render.ts drawBelfry, kneeling and dark) and
//   its door (a crossing door: Act to enter tier 1).
// - The tiers: each is a Grove Ascent (grove-ascent.ts generateGroveAscent, its own proof that the way is walked on foot, no jump,
//   glide or tool) laid at the pin and passes BELFRY_GROVE.grove names, from the floor's id alone, then dressed: the way back (tier 1:
//   out to the world; later tiers: back to the tier before), the way on (planned on the goal, opened when the warden falls), the
//   confusion ghosts (haunts.ts gloomwisps, certain and more by tier), the guest beast on its tier and, on the last, the keeper in the
//   root hollow and the shrine's door beside it. Every point the player must reach (the warden, the guest, the way on, the shrine
//   door) is proved reachable from where she arrives on the grove's own surfaces; a layout that fails is laid again from the next
//   hashed attempt (bounded by `retries`).
// - The Heartwood Shrine: a small room of root and verdigris annex stone (treasure-annex-render.ts draws its tiles and altar).
// Deterministic: hashSeed only. Version-pinned: `v` (the grove's record) chooses everything here; v1 is this release's.
import { hashSeed } from "./random.js?v=r1500-3d669a31f2fd";
import { generateGroveAscent, groveSurfaces, groveReach, groveAscentRoute } from "./grove-ascent.js?v=r1500-3d669a31f2fd";
import { hauntSpawns } from "./haunts.js?v=r1500-3d669a31f2fd";
import { placeTurtleShell, shellCells } from "./turtle-shell.js?v=r1500-3d669a31f2fd";
import { deepSpecialRow } from "./the-deep.js?v=r1500-3d669a31f2fd";
import { BELFRY_GROVE, parseBelfryGroveId, groveFloorId, groveShrineId } from "./belfry-grove-state.js?v=r1500-3d669a31f2fd";
export * from "./belfry-grove-state.js?v=r1500-3d669a31f2fd";

const W = 32, I = (x, y) => y * W + x, frac = (s) => (hashSeed(s) % 100000) / 100000;
const H = (seed, v, base, k) => hashSeed(`${seed}:belfry-grove:v${v}:${base}:${k}`);

// ------------------------------------------------------------------------------------------------ the grove's plan (per kill)
// { dirs: [tier 1, 2, 3 "ascent" | "descent"], guest: { floor, row } | null } from the seed and base alone.
export function grovePlan(seed, base, v = BELFRY_GROVE.version) {
  const G = BELFRY_GROVE, dirs = G.plans[H(seed, v, base, "plan") % G.plans.length];
  let guest = null;
  if (frac(`${seed}:belfry-grove:v${v}:${base}:guest`) < G.guest.chance) {
    const rows = G.guest.rows, total = rows.reduce((n, r) => n + r.weight, 0); let k = H(seed, v, base, "guest-row") % total, row = rows[rows.length - 1].row;
    for (const r of rows) { if (k < r.weight) { row = r.row; break; } k -= r.weight; }
    guest = Object.freeze({ floor: G.guest.floors[H(seed, v, base, "guest-floor") % G.guest.floors.length], row });
  }
  return Object.freeze({ dirs, guest });
}

// ------------------------------------------------------------------------------------------------ a tier
// Reach on the grove's surfaces from where she arrives (grove-ascent.ts groveReach, with its route pass's own steps).
function reachFrom(map) { const S = groveSurfaces(map), G = map.groveAscent, a = S.at(G.start.x, G.start.y, G.start.level); if (a == null) return null; const seen = groveReach(map, [a], S, null, G.solve || null); return (x, y, level) => { const k = S.at(x, y, level); return k != null && !!seen[k]; }; }
const levelOf = (map, x, y) => Number(map.tiles[I(x, y)]?.elev) || 0;
const ground = (t) => !!t && !t.blocked && !t.canopy && !(Number(t.elev) > 0);
const takenAt = (map) => { const s = new Set(); for (const q of [...map.objects, ...map.enemySpawns]) if (Number.isFinite(q?.x) && Number.isFinite(q?.y)) s.add(I(Math.round(q.x), Math.round(q.y))); return s; };
// The open ground spots nearest the glade's middle: reachable, all eight neighbours open ground, clear of `away` by their gaps.
function groundSpot(map, reach, away, seed, key) {
  const c = W / 2, busy = takenAt(map), out = [];
  for (let y = 2; y < W - 2; y++) for (let x = 2; x < W - 2; x++) { const i = I(x, y); if (busy.has(i) || !ground(map.tiles[i]) || !reach(x, y, 0)) continue;
    let open = true; for (let dy = -1; dy <= 1 && open; dy++) for (let dx = -1; dx <= 1; dx++) if (!ground(map.tiles[I(x + dx, y + dy)])) { open = false; break; }
    if (!open || away.some((a) => a && Math.hypot(x - a.x, y - a.y) < a.gap)) continue;
    out.push({ x, y, d: Math.hypot(x - c, y - c) + (hashSeed(`${seed}:${key}:${x},${y}`) % 997) / 1e4 }); }
  out.sort((a, b) => a.d - b.d); return out[0] || null;
}
function dressTier(m, seed, id, P, plan, v) {
  const G = BELFRY_GROVE, n = P.floor, last = n >= G.floors, dir = plan.dirs[n - 1], up = dir === "ascent", A = m.groveAscent, reach = reachFrom(m); if (!reach) return null;
  const warden = m.enemySpawns.find((q) => q.groveWarden); if (!warden || !reach(warden.x, warden.y, up ? A.goal.level : 0)) return null; // the warden (in an ascent on the goal crown; in a descent in the root hollow)
  Object.assign(m, { id, name: `${G.text.name} · Tier ${n}`, identity: "a grove grown inside the fallen Wandering Belfry" });
  const B = { v, base: P.base, floor: n, of: G.floors, dir, lairFloor: G.lairFloor[n - 1], stair: null, shrineDoor: null, guest: null, keeper: null };
  // the way back: tier 1's grove exit lets out to the world (the Belfry's door); a later tier's is the way back to the tier before
  if (n > 1) { const ex = m.objects.find((o) => o.groveExit); if (!ex) return null; Object.assign(ex, { id: "grove-back", kind: "annexStair", name: `Back to tier ${n - 1}`, belfryGrove: true, groveWay: "back", toId: groveFloorId(P.base, n - 1), floor: n - 1, actions: ["enter"], actionLabels: { enter: `Back to tier ${n - 1}` } }); delete ex.groveExit; }
  // the way on: on the goal itself (the warden's crown in an ascent; the climb's foot in a descent), laid once the tier is cleared
  if (!last) { if (!reach(A.goal.x, A.goal.y, A.goal.level)) return null; B.stair = { x: A.goal.x, y: A.goal.y, level: A.goal.level }; }
  // the confusion ghosts, on the floor of the glade, clear of where she arrives
  const C = G.wisps.count[n - 1], count = C[0] + H(seed, v, id, "wisps") % (C[1] - C[0] + 1);
  m.enemySpawns.push(...hauntSpawns(m, W, seed, `${id}:wisps`, { place: G.wisps.place, count }, null, ground).map((q, k) => ({ ...q, id: `grove-wisp-${k}` })));
  // the guest beast, on its tier: on the ground near the middle, clear of the warden and (on the ground) of her arrival
  if (plan.guest && plan.guest.floor === n) { const row = deepSpecialRow(plan.guest.row);
    const at = row && groundSpot(m, reach, [{ x: warden.x, y: warden.y, gap: G.guest.gap }, A.start.level === 0 ? { x: A.start.x, y: A.start.y, gap: G.guest.clearOfStart } : null], seed, `${id}:guest`);
    if (!at) return null;
    m.enemySpawns.push({ id: "grove-guest", kind: row.beast, name: row.name, x: at.x, y: at.y, boss: true, deepLair: row.id, groveGuest: true, traits: [] });
    B.guest = row.id; m.deepLair = { id: row.id, beast: row.beast, x: at.x, y: at.y }; }
  // the last tier: the keeper in the root hollow (the warden's place), and the shrine's door beside it, on open ground
  if (last) { const row = deepSpecialRow(G.keeper.row); if (!row || up) return null;
    Object.assign(warden, { kind: row.beast, name: G.keeper.name, deepLair: row.id, groveKeeper: true }); B.keeper = row.id; m.deepLair = { id: row.id, beast: row.beast, x: warden.x, y: warden.y };
    let best = null; for (let r = 2; r <= 5 && !best; r++) for (let dy = -r; dy <= r && !best; dy++) for (let dx = -r; dx <= r; dx++) { if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue; const x = warden.x + dx, y = warden.y + dy;
      if (x < 2 || y < 2 || x > W - 3 || y > W - 3 || !ground(m.tiles[I(x, y)]) || takenAt(m).has(I(x, y)) || !reach(x, y, 0)) continue; best = { x, y, level: 0 }; break; }
    if (!best) return null; B.shrineDoor = best; }
  m.belfryGrove = B;
  return groveAscentRoute(m) ? m : null;
}
// A tier of a Hollow Grove (`${base}:f<n>`), from its id alone, at generation `v`; null if no attempt proved.
export function generateBelfryGroveFloor(seed, id, v = BELFRY_GROVE.version) {
  const P = parseBelfryGroveId(id); if (!P || P.shrine || P.annex || !(P.floor >= 1 && P.floor <= BELFRY_GROVE.floors)) return null;
  const G = BELFRY_GROVE, plan = grovePlan(seed, P.base, v), dir = plan.dirs[P.floor - 1], R = G.grove.routes[P.floor - 1];
  for (let k = 0; k <= G.grove.retries; k++) {
    const gid = k ? `${id}~${k}` : id, route = R[H(seed, v, gid, "route") % R.length];
    const m = generateGroveAscent(seed, gid, dir, G.grove.version, { look: G.grove.looks[P.floor - 1], route });
    const d = m && dressTier(m, seed, id, P, plan, v); if (d) return d;
  }
  return null;
}
// The way on (or the shrine's door) of a cleared tier, as an object (belfry-grove-hooks.ts lays it when the tier's guardians fall).
export function groveWayObject(map) {
  const B = map?.belfryGrove; if (!B || B.floor < 1) return null;
  if (B.stair) { const n = B.floor + 1, up = B.dir === "ascent"; return { id: "grove-on", kind: "annexStair", name: `Into tier ${n}`, belfryGrove: true, groveWay: "on", up, toId: groveFloorId(B.base, n), floor: n, x: B.stair.x, y: B.stair.y, atLevel: B.stair.level, state: "open", actions: ["enter"], actionLabels: { enter: `Into tier ${n}` } }; }
  if (B.shrineDoor) return { id: "grove-shrine-door", kind: "annexStair", name: BELFRY_GROVE.text.shrine, belfryGrove: true, groveWay: "shrine", toId: groveShrineId(B.base), floor: 0, x: B.shrineDoor.x, y: B.shrineDoor.y, state: "open", actions: ["enter"], actionLabels: { enter: "Enter the shrine" } };
  return null;
}

// The Unseen Crossing of a tier (`${base}:f<n>:aperture-annex`): a grove of its own (its warden, cache and way back as any Grove
// Ascent's; the game's annex rules take her back to the tier), with the tier's ghosts. null if no attempt proved.
export function generateBelfryGroveAnnex(seed, id, v = BELFRY_GROVE.version) {
  const P = parseBelfryGroveId(id); if (!P?.annex || P.shrine || !(P.floor >= 1)) return null;
  const G = BELFRY_GROVE, A = G.annex;
  for (let k = 0; k <= G.grove.retries; k++) {
    const gid = k ? `${id}~${k}` : id, m = generateGroveAscent(seed, gid, "ascent", G.grove.version, { look: A.look, route: A.routes[H(seed, v, gid, "route") % A.routes.length] }); if (!m) continue;
    const C = G.wisps.count[P.floor - 1], count = C[0] + H(seed, v, id, "wisps") % (C[1] - C[0] + 1);
    m.enemySpawns.push(...hauntSpawns(m, W, seed, `${id}:wisps`, { place: G.wisps.place, count }, null, ground).map((q, n) => ({ ...q, id: `grove-wisp-${n}` })));
    Object.assign(m, { id, name: A.name, identity: "a grove behind a crossing nobody else can see", belfryGrove: { v, base: P.base, floor: 0, tier: P.floor, annex: true } });
    return m;
  }
  return null;
}

// ------------------------------------------------------------------------------------------------ the Heartwood Shrine
// A small room behind the keeper's hollow: a root-grown approach under glowcaps, a coffin-arch, and the verdigris shrine with its
// lanterns, two statues and the altar on its dais. Its way back is where she arrives.
export function generateBelfryShrine(seed, id, v = BELFRY_GROVE.version) {
  const P = parseBelfryGroveId(id); if (!P?.shrine || P.annex) return null;
  const S = BELFRY_GROVE.shrine, Wd = S.w, Ht = S.h, mid = Wd >> 1, style = S.style, tiles = [];
  const root = (x, y) => ({ x, y, kind: "stranglerFig", blocked: true, landscape: "grove", elev: 0, detail: (x * 7 + y * 3) % 4 });
  for (let y = 0; y < Ht; y++) for (let x = 0; x < Wd; x++) tiles.push(root(x, y));
  const set = (x, y, kind, blocked = false, annex = false) => { tiles[y * Wd + x] = annex ? { x, y, kind, blocked, annex: style, detail: (x * 7 + y * 3) & 7 } : { x, y, kind, blocked, landscape: "grove", elev: 0, detail: (x * 5 + y * 11) % 4 }; };
  const room = { x0: mid - 4, x1: mid + 4, y0: 2, y1: 7 }, arch = room.y1 + 1;
  for (let y = arch + 1; y < Ht - 1; y++) for (let x = mid - 2; x <= mid + 2; x++) { const edge = x === mid - 2 || x === mid + 2, f = frac(`${seed}:${id}:shrine-floor:${x}:${y}`);
    set(x, y, edge && y < Ht - 3 && f < S.caps * 3 ? "glowcap" : f < .35 ? "rootFloor" : "fungusFloor", edge && y < Ht - 3 && f < S.caps * 3); }
  for (let y = room.y0; y <= room.y1; y++) { set(room.x0 - 1, y, "annexRelief", true, true); set(room.x1 + 1, y, "annexRelief", true, true); for (let x = room.x0; x <= room.x1; x++) set(x, y, "annexFloor", false, true); }
  for (let x = mid - 2; x <= mid + 2; x++) set(x, arch, x === mid ? "annexArch" : "annexWall", x !== mid, true);
  for (const [x, y] of [[room.x0, room.y1], [room.x1, room.y1], [room.x0, room.y0 + 1], [room.x1, room.y0 + 1]]) set(x, y, "annexLantern", true, true);
  for (const [x, y] of [[mid - 2, room.y0], [mid + 2, room.y0]]) set(x, y, "annexStatue", true, true);
  set(mid, room.y0 + 1, "annexDais", false, true);
  // roots grown in over the old floor's corners (growth everywhere): never on the way from the arch to the dais
  for (const [x, y] of [[room.x0, room.y0], [room.x1, room.y0], [room.x0 + 1, room.y0], [room.x1 - 1, room.y0]]) set(x, y, "rootKnot", true);
  const entry = { x: mid, y: Ht - 3 };
  const objects = [
    { id: "grove-shrine-back", kind: "annexStair", name: "Back to the root hollow", belfryGrove: true, groveWay: "back", toId: groveFloorId(P.base, BELFRY_GROVE.floors), floor: BELFRY_GROVE.floors, x: mid, y: Ht - 2, state: "open", actions: ["enter"], actionLabels: { enter: "Back to the root hollow" } },
    { id: "grove-altar", kind: "annexAltar", annex: style, name: BELFRY_GROVE.text.altar, x: mid, y: room.y0 + 1, state: "kept", actions: ["open"], actionLabels: { open: "Take what it keeps" }, belfryGrove: true, groveWay: "altar", landmark: true },
  ];
  return { id, seed, name: BELFRY_GROVE.text.shrine, recipe: "belfry-shrine", identity: "a shrine grown over by the heartwood", width: Wd, height: Ht, tiles, entry, objects, enemySpawns: [], arena: true,
    landscape: { version: 46, biome: "fog", name: BELFRY_GROVE.text.shrine }, skyMood: "night", belfryGrove: { v, base: P.base, floor: 0, shrine: true }, layoutVersion: 1, themePool: 0 };
}

// ------------------------------------------------------------------------------------------------ the hulk on the overworld
// Where a Belfry fallen at `at` rests (pure; the map is left as it was): { x, y } or null (the turtle shell's search, on ground only).
export function placeBelfryHulk(map, at, opts = {}) {
  const p = placeTurtleShell(map, at, { ...opts, seed: `${opts.seed || ""}:belfry-hulk` }); return p && !p.skirt ? { x: p.x, y: p.y } : null;
}
export const hulkCells = shellCells;
// Lay a recorded hulk over a loaded section (idempotent): the footprint blocked, decor under it cleared, the hulk and its door.
export function applyBelfryHulk(map, rec) {
  if (!map?.tiles || map.tiles.length !== 1024 || (map.objects || []).some((o) => o.id === rec.id)) return false;
  const T = map.tiles, cells = hulkCells(rec.x, rec.y), set = new Set(cells.map((p) => I(p.x, p.y)));
  const under = ((map._hulkUnder ||= {})[rec.id] = []); for (const p of cells) { const i = I(p.x, p.y); if (T[i]) under.push([i, T[i]]); }
  for (const p of cells) { const i = I(p.x, p.y), t = T[i]; if (t) T[i] = { ...t, blocked: true, seaIce: undefined, belfryHulk: rec.id }; }
  map.objects = (map.objects || []).filter((o) => !(o.decor && set.has(I(Math.round(o.x), Math.round(o.y)))));
  const front = { x: rec.x, y: rec.y + 1 }, T2 = BELFRY_GROVE.text;
  map.objects.push({ id: rec.id, kind: "belfryHulk", name: T2.hulk, x: rec.x, y: rec.y, bounds: { x: rec.x - 2, y: rec.y - 2, w: 5, h: 3 }, footprint: cells, state: "still", actions: [], landmark: true, lore: T2.lore });
  map.objects.push({ id: `${rec.id}-gate`, kind: "dungeon", buildingDoor: true, groveGate: true, dungeonId: groveFloorId(rec.base, 1), dungeonType: "grove", name: T2.gate, identity: "the door in the fallen Belfry's nave", x: front.x, y: front.y, state: "open", actions: ["enter"], landmark: true, lore: T2.lore });
  return true;
}
// A hulk fading while its section is loaded (the next Belfry fell here): its ground and objects as they were.
export function liftBelfryHulk(map, id) {
  const under = map?._hulkUnder?.[id]; if (!under) return false;
  for (const [i, t] of under) if (map.tiles[i]?.belfryHulk === id) map.tiles[i] = t;
  map.objects = (map.objects || []).filter((o) => o.id !== id && o.id !== `${id}-gate`); delete map._hulkUnder[id]; return true;
}
