// The Crown Sling (Tim, 2026-12-30): "slings should be on all the tree tops... unlock once you've defeated the Watcher, so it gives you
// an incentive... by the time you travel a thousand squares you have a decent amount of Divine Viscera, so you can just start
// hopping... it really opens up the game." A living bough on the crown of every great tree, bent back and bound with vine, with a
// cupped leaf at its tip. Before the Watcher has been felled (or the Wayfarer has ascended) it stands bound and will not loose.
//
// WHAT IT DOES
// - Aim: one of eight directions and a distance (100 to 500 sections), or Compass (toward what the compass points at, up to 500), or a
//   Region (a region type she has already walked, in a direction: the nearest section of that type found from the aim point outward,
//   then along the direction's cone; it pays for the real distance, at `regionCostScale` the rate).
// - Landing: another great tree's crown near the aim (candidates: sections that could hold a tree within `landing.treeRadius` of the
//   aim, nearest first; `greatTreeProbe` on at most `landing.probes`; the first that answers is built in an isolated copy of the save,
//   as the Fossilized Seed's crossing is, and must have an open crown). Else safe open ground near the aim: not sea, not lethal, and a
//   flood fill from it reaches the section's edge (on a sea region's island: at least `ground.minIsland` tiles). On a ground landing
//   the nearest great tree around it is named ("blown off course: the nearest crown answers ~N NE") and kept in the log; the
//   player's waypoint, compass and quests are never touched.
// - Cost: Divine Viscera, `costPer` a `perStep` sections. Spent only when the landing is verified in the live game, so nothing is
//   spent on a cancel, a refusal, a failure or a reload. No cooldown.
// - The flight (a pixel scene, crown-sling-scene.ts; a white fade under reduced motion, crown-sling-render.ts) plays after the
//   commit, with the game paused: she is already on the far crown.
//
// SAVE (additive at schema 14; ensureCrownSling from freshSave and migrateSave; unknown fields kept):
//   save.crownSling = { v: 1, launches, log: [{ from: [rx, ry], to: [rx, ry], aim, steps, cost, tree, region?, crown? }] (the last `log`) }.
// The plan is runtime only (game.crownSlingPlan). No generator change: the sling object is laid at load, after everything else.
import { watcherFellings } from "./stages.js?v=r1576-4ffd8866bdf4";
import { sectionRegion, DEEP_WATER, LETHAL_KINDS, reachableFrom, LANDSCAPE_VERSION } from "./landscape.js?v=r1576-4ffd8866bdf4";
import { worldBeastsHeld } from "./world-beasts.js?v=r1576-4ffd8866bdf4";
import { siteSections } from "./watcher-gate.js?v=r1576-4ffd8866bdf4";
import { ridingMount } from "./beast-mounts.js?v=r1576-4ffd8866bdf4";
import { aboard } from "./boats.js?v=r1576-4ffd8866bdf4";
import { striderRiding } from "./strider-rig.js?v=r1576-4ffd8866bdf4";
import { noteSlingLanding } from "./cleaving-rite.js?v=r1576-4ffd8866bdf4";
import { rendCallMoved } from "./rendhorn-call.js?v=r1576-4ffd8866bdf4"; // the Shatterstar's Rendhorn is slung with her (Tim, 2027-01-01)

const f = Object.freeze;
export const CROWN_SLING = f({
  kind: "crownSling", name: "Crown Sling", v: 1,
  steps: f([100, 200, 300, 400, 500]), perStep: 100, costPer: 1, regionCostScale: 2, compassMax: 500,
  dirs: f({ N: f([0, -1]), NE: f([1, -1]), E: f([1, 0]), SE: f([1, 1]), S: f([0, 1]), SW: f([-1, 1]), W: f([-1, 0]), NW: f([-1, -1]) }),
  grid: f(["NW", "N", "NE", "W", "compass", "E", "SW", "S", "SE"]),
  landing: f({ treeRadius: 16, probes: 5, loads: 1, graceMs: 2500 }),
  ground: f({ radius: 2, previews: 9, loads: 3, tiles: 40, minIsland: 6, foeClear: 8 }),
  mark: f({ radius: 24, probes: 12 }),
  region: f({ search: f({ near: 40, coneDeg: 30, far: 1500, step: 4, maxProbes: 60000 }), treeRadius: 16, previews: 24, landRadius: 6 }),
  keepOff: 6,
  guard: f({ foeRadius: 8, hurtMs: 5000 }),
  flight: f({ riseMs: 900, cloudMs: 1500, fallMs: 1000, fadeMs: 350 }),
  log: 8,
  unlock: f({ fellings: 1 }),
  labels: f({ sea: "Open sea", isles: "Isles", karst: "Karst jungle", wild: "Wilds", mountains: "Mountains", desert: "Desert", alien: "Strange growth",
    swamp: "Fenland", lakes: "Lake country", dream: "Dreamlands", ashfields: "Ashfields", glasslands: "Glasslands", emberlands: "Emberlands", forest: "Deepwood",
    frost: "Frostlands", lunar: "Moonlands", volcanic: "Firelands", fog: "Moors", jungle: "Jungle", biomech: "Carapace country", pillars: "Pillar country" }),
  seaTypes: f(["sea", "isles"]),
  text: f({
    locked: "The Crown Sling stirs but will not loose. It answers only one who has faced the Watcher.",
    open: "Crown Sling: choose where the wind takes you.",
    outside: "The Crown Sling looses only from a great tree's crown, out in the open world.",
    mounted: "Get down first: the sling takes the Wayfarer alone.",
    mech: "Fold the robot away first: the sling will not throw it.",
    boat: "You cannot loose the sling from aboard.",
    rite: "The Rite of Ascendancy holds you here: the sling will not loose.",
    displaced: "The Corridor has not found you since the displacement: the sling cannot either. Reach a physical Wayglass, or die, first.",
    mire: "Surface first.",
    glide: "Land on the crown first.",
    foe: "Something hunts you here: the sling needs a quiet crown.",
    hurt: "You are still reeling from a blow: wait a breath.",
    beast: "A great beast holds this ground: finish it or leave it before you loose.",
    viscera: (n, have) => `The sling asks ${n} Divine Viscera; you hold ${have}.`,
    compassNone: "The compass points nowhere out in the world: choose a heading.",
    compassHere: "The compass points here already.",
    regionNone: (name) => `No ${name} answers the wind that way, as far as the sling can reach. Nothing was spent.`,
    regionUnseen: "You have not walked that country yet.",
    nowhere: "The wind finds no safe ground there. Nothing was spent.",
    shifted: "The wind turned as you loosed: the sling holds. Nothing was spent.",
    landedTree: (dir, n, rx, ry) => `The bough cracks forward. Cloud, wind, leaves: you come down on another crown, ${dir} · ${n} (${rx}, ${ry}). The Crown Rest takes you.`,
    landedGround: (dir, n, rx, ry) => `The bough cracks forward. Cloud, wind, and no crown to catch you: you come down on open ground, ${dir} · ${n} (${rx}, ${ry}).`,
    blown: (n, dir) => `Blown off course: the nearest crown answers ~${n} ${dir}.`,
    noCrown: "Blown off course, and no crown answers near: you walk from here.",
  }),
});
const T = CROWN_SLING.text;
const int = Number.isInteger;

// ------------------------------------------------------------------------------------------------ save
export function ensureCrownSling(save) {
  const raw = save.crownSling && typeof save.crownSling === "object" && !Array.isArray(save.crownSling) ? save.crownSling : {};
  const log = (Array.isArray(raw.log) ? raw.log : []).filter((q) => q && typeof q === "object" && !Array.isArray(q)).slice(-CROWN_SLING.log);
  save.crownSling = { ...raw, v: CROWN_SLING.v, launches: Math.max(0, Math.floor(Number(raw.launches) || 0)), log };
  return save.crownSling;
}
export const crownSlingUnlocked = (save) => watcherFellings(save) >= CROWN_SLING.unlock.fellings || save?.watcher?.ascended === true;
const visceraHeld = (save) => Math.max(0, Math.floor(Number(save?.skylands?.viscera) || 0));

// ------------------------------------------------------------------------------------------------ hooks (game.ts installs them)
// game.ts imports this module; this module must not import game.ts (types.ts imports it for ensureCrownSling).
const H = { Game: null, greatTreeCandidate: null, greatTreeProbe: null, crownSpot: null, footprintOpen: null, terrainPreview: null };
export function installCrownSling(hooks) { Object.assign(H, hooks); }

// ------------------------------------------------------------------------------------------------ aim words and costs
export function compassWord(dx, dy) {
  if (!dx && !dy) return "here";
  const a = Math.atan2(dy, dx), k = ((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8; // 0 east, 2 south (y grows south)
  return ["E", "SE", "S", "SW", "W", "NW", "N", "NE"][k];
}
export const regionLabel = (type) => CROWN_SLING.labels[type] || String(type || "").replace(/^./, (c) => c.toUpperCase());
export const slingCost = (sections, region = false) => Math.max(1, Math.ceil(sections / CROWN_SLING.perStep)) * CROWN_SLING.costPer * (region ? CROWN_SLING.regionCostScale : 1);
function unit(dir) { const d = CROWN_SLING.dirs[dir]; if (!d) return null; const m = Math.hypot(d[0], d[1]); return [d[0] / m, d[1] / m]; }
// The section aimed at: `steps` sections along `dir` (a diagonal as far as a straight line, not 1.41 times it).
export function aimPoint(from, dir, steps) { const u = unit(dir); return u ? { rx: from.rx + Math.round(u[0] * steps), ry: from.ry + Math.round(u[1] * steps) } : null; }

// The region type of a section as she saw it (pinned landscape version) or would see it (the current version). Null on ground first
// seen before regions (landscape version below 5), as loadArea reads it.
export function regionTypeAt(save, rx, ry) {
  const seen = save?.atlas?.[`${rx},${ry}`], v = seen ? Number(seen.landscapeVersion) || 0 : LANDSCAPE_VERSION;
  return v >= 5 ? sectionRegion(save.seed, rx, ry, v).type : null;
}
// The region types she has walked: from save.explored (the record every explored section keeps), read once per explored count.
const seenMemo = { seed: null, n: -1, types: [] };
export function seenRegionTypes(save) {
  const keys = Object.keys(save?.explored || {}); if (seenMemo.seed === save?.seed && seenMemo.n === keys.length) return seenMemo.types;
  const out = new Set();
  for (const k of keys) { const [rx, ry] = k.split(",").map(Number); if (!int(rx) || !int(ry)) continue; const t = regionTypeAt(save, rx, ry); if (t) out.add(t); }
  const types = [...out].sort(); Object.assign(seenMemo, { seed: save?.seed, n: keys.length, types }); return types;
}

// ------------------------------------------------------------------------------------------------ guards
// Null when the sling may be loosed here now, else the refusal's words. Nothing is changed.
export function slingGuard(g, now = g?.lastUpdateNow || 0) {
  const s = g.save, p = g.player, G = CROWN_SLING.guard;
  if (g.area !== "overworld" || !g.map?.canopy?.top) return T.outside;
  if (s.session?.displacementJourney) return T.displaced;
  if (g.rite) return T.rite;
  if (ridingMount(s) || g.mountRide?.() || striderRiding(s)) return T.mounted;
  if (g.mechUp?.() || g.droneUp?.() || g.droneLift) return T.mech;
  if (aboard(s) || g.swimming) return T.boat;
  if (g.beastPass?.dive) return T.mire;
  if (g.glide || g.fall) return T.glide;
  if (Number.isFinite(g.slingHurtAt) && now - g.slingHurtAt < G.hurtMs) return T.hurt;
  for (const e of g.enemies || []) {
    if (!e || e.dead || e.friendly || !(e.hp > 0)) continue;
    if ((e.worldBeast || e.questingBeast) && (e.aggro || Number.isFinite(e.engagedAt))) return T.beast;
    if (e.aggro && Math.hypot(e.x - p.x, e.y - p.y) <= G.foeRadius) return T.foe;
  }
  return null;
}

// ------------------------------------------------------------------------------------------------ what a landing keeps off
// Sections within `keepOff` of a Watcher site or a held world beast, and the sections of hunts under way: built once a plan.
function keepOffTest(save) {
  const pts = [];
  const sites = save?.watcher?.sites || {};
  for (const [t, q] of Object.entries(sites)) { if (!q || typeof q !== "object") continue; if (t === "eye" && int(q.X) && int(q.Y)) { for (const c of siteSections("eye", q)) pts.push(c); } else if (int(q.rx) && int(q.ry)) pts.push({ rx: q.rx, ry: q.ry }); }
  const tg = save?.watcher?.target; if (tg && int(tg.rx) && int(tg.ry)) pts.push({ rx: tg.rx, ry: tg.ry });
  for (const b of worldBeastsHeld(save)) if (int(b.rx) && int(b.ry)) pts.push({ rx: b.rx, ry: b.ry });
  const hunts = new Set(); for (const h of Object.values(save?.viewport?.contracts || {})) { const q = h; if (q && ["accepted", "tracking", "target-located"].includes(q.status) && int(q.target?.rx) && int(q.target?.ry)) hunts.add(`${q.target.rx},${q.target.ry}`); }
  const K = CROWN_SLING.keepOff;
  return (rx, ry) => hunts.has(`${rx},${ry}`) || pts.some((q) => Math.max(Math.abs(q.rx - rx), Math.abs(q.ry - ry)) <= K);
}

// ------------------------------------------------------------------------------------------------ isolated checks
function isolated(g, rx, ry) {
  const copy = structuredClone(g.save);
  Object.assign(copy.session, { area: "overworld", rx, ry, x: 16, y: 16, activeDungeonId: null, activeDungeonLevelId: null });
  return new H.Game(copy, g.lastUpdateNow || 0);
}
// An open crown on this map (the Fossilized Seed's test): the crown spot, on a tile that is not blocked.
export function crownLanding(map) {
  if (!map?.canopy?.top || map.farDomain) return null; const spot = H.crownSpot(map); if (!spot) return null;
  return map.tiles[Math.round(spot.y + .2) * 32 + Math.round(spot.x)]?.blocked ? null : { x: spot.x, y: spot.y };
}
// Safe open ground on a map near (ax, ay): open footing, not water or lethal, and from it a flood fill reaches the edge (on a sea
// region's island: at least `minIsland` tiles), and at least `foeClear` tiles from every creature laid there. Tiles nearest the aim
// first, at most `ground.tiles` floods.
export function groundLanding(map, ax = 16, ay = 16, island = false, foes = null) {
  if (!map?.tiles?.length || map.farDomain || map.pentagon) return null; const W = 32, Hh = Math.floor(map.tiles.length / W), G = CROWN_SLING.ground;
  const ok = (t) => t && !t.blocked && !LETHAL_KINDS.has(t.kind) && !DEEP_WATER.includes(t.kind) && t.kind !== "shallowWater" && !(Number(t.elev) > 2);
  const list = [];
  for (const t of map.tiles) if (ok(t) && t.x > 0 && t.y > 0 && t.x < W - 1 && t.y < Hh - 1) list.push(t);
  list.sort((a, b) => ((a.x - ax) ** 2 + (a.y - ay) ** 2) - ((b.x - ax) ** 2 + (b.y - ay) ** 2) || a.y - b.y || a.x - b.x);
  let floods = 0;
  const live = (foes || []).filter((e) => e && !e.dead && !e.friendly && e.hp > 0), clear = (t) => live.every((e) => Math.hypot(e.x - t.x, e.y - t.y) >= G.foeClear);
  for (const t of list) {
    if (!clear(t) || !H.footprintOpen(map, W, t.x, t.y)) continue; if (++floods > G.tiles) break;
    const go = reachableFrom(map, W, Hh, { x: t.x, y: t.y }, true); let n = 0, edge = false;
    for (let i = 0; i < go.length; i++) if (go[i]) { n++; const x = i % W, y = (i - x) / W; if (x === 0 || y === 0 || x === W - 1 || y === Hh - 1) edge = true; }
    if (island ? n >= G.minIsland : edge) return { x: t.x, y: t.y };
  }
  return null;
}
// A quick look (terrain only, no visit) whether a section might hold ground to stand on.
function previewHasGround(save, rx, ry, island) {
  const m = H.terrainPreview(save, rx, ry); if (!m || m.farDomain) return false;
  return !!groundLanding(m, 16, 16, island);
}

// ------------------------------------------------------------------------------------------------ the search
function ring(c, R, skip) { // sections within Chebyshev R of c, nearest first (then north to south, west to east)
  const out = [];
  for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) { const rx = c.rx + dx, ry = c.ry + dy; if (!skip(rx, ry)) out.push({ rx, ry, d: dx * dx + dy * dy }); }
  return out.sort((a, b) => a.d - b.d || a.ry - b.ry || a.rx - b.rx);
}
// The nearest great tree's crown around c: candidates within R, at most `probes` greatTreeProbe calls, at most `loads` isolated builds.
function findCrown(g, c, R, probes, loads, skip, stats) {
  const save = g.save; let p = 0, l = 0;
  for (const q of ring(c, R, skip)) {
    if (!H.greatTreeCandidate(save, q.rx, q.ry)) continue;
    if (p++ >= probes) break; stats.probes++;
    if (!H.greatTreeProbe(save, q.rx, q.ry)) continue;
    if (loads == null) return { rx: q.rx, ry: q.ry }; // the mark: a probe is enough
    if (l++ >= loads) break; stats.loads++;
    const spot = crownLanding(isolated(g, q.rx, q.ry).map); if (spot) return { rx: q.rx, ry: q.ry, x: spot.x, y: spot.y };
  }
  return null;
}
function findGround(g, c, R, previews, loads, skip, island, stats) {
  let p = 0, l = 0;
  for (const q of ring(c, R, skip)) {
    if (p++ >= previews) break; stats.previews++;
    if (!previewHasGround(g.save, q.rx, q.ry, island)) continue;
    if (l++ >= loads) break; stats.loads++;
    const p2 = isolated(g, q.rx, q.ry), spot = groundLanding(p2.map, 16, 16, island, p2.enemies); if (spot) return { rx: q.rx, ry: q.ry, x: spot.x, y: spot.y };
  }
  return null;
}
// The nearest section of region `type`: within `near` of the aim (nearest the aim first), else along the direction's cone from the
// origin out to `far` sections, sampled every `step` sections (regions are 9 sections a cell), capped at `maxProbes` region reads.
export function findRegion(save, from, aim, dir, type, stats = { regionReads: 0 }) {
  const S = CROWN_SLING.region.search, here = (rx, ry) => { stats.regionReads++; return regionTypeAt(save, rx, ry) === type; };
  let best = null, bd = Infinity;
  for (let r = 0; r <= S.near && !best; r++) {
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue; const rx = aim.rx + dx, ry = aim.ry + dy, d = dx * dx + dy * dy;
      if ((rx === from.rx && ry === from.ry) || (rx === 0 && ry === 0)) continue;
      if (here(rx, ry) && (d < bd || (d === bd && (ry < best.ry || (ry === best.ry && rx < best.rx))))) { best = { rx, ry }; bd = d; }
    }
    if (best) { // a nearer one may lie a ring or two out (a corner is farther than an edge)
      const lim = Math.min(S.near, Math.ceil(r * Math.SQRT2));
      for (let rr = r + 1; rr <= lim; rr++) for (let dy = -rr; dy <= rr; dy++) for (let dx = -rr; dx <= rr; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== rr) continue; const d = dx * dx + dy * dy; if (d >= bd) continue; const rx = aim.rx + dx, ry = aim.ry + dy;
        if (here(rx, ry)) { best = { rx, ry }; bd = d; }
      }
    }
  }
  if (best) return { ...best, far: false };
  const u = unit(dir); if (!u) return null; const half = S.coneDeg * Math.PI / 180, a0 = Math.atan2(u[1], u[0]);
  for (let r = S.near; r <= S.far && stats.regionReads < S.maxProbes; r += S.step) {
    const n = Math.max(1, Math.ceil((2 * half * r) / S.step)); let hit = null, ha = Infinity;
    for (let k = 0; k <= n; k++) {
      const a = a0 - half + (2 * half * k) / n, rx = from.rx + Math.round(Math.cos(a) * r), ry = from.ry + Math.round(Math.sin(a) * r);
      if (here(rx, ry) && Math.abs(a - a0) < ha) { hit = { rx, ry }; ha = Math.abs(a - a0); }
    }
    if (hit) return { ...hit, far: true };
  }
  return null;
}

// ------------------------------------------------------------------------------------------------ the plan
// req: { mode: "dir" | "compass" | "region", dir, steps, target: { rx, ry } (compass), region (a type) }. Pure for the live game:
// nothing is discovered, spent or changed (isolated copies only). Returns { ok, message, plan? }.
export function planCrownSling(g, req) {
  const t0 = performance.now(), save = g.save, from = { rx: g.rx, ry: g.ry }, stats = { probes: 0, loads: 0, previews: 0, regionReads: 0, ms: 0 };
  const fail = (message) => ({ ok: false, message, stats });
  let aim, dirWord, sections, region = null, cost, wind = null;
  if (req?.mode === "compass") {
    const tg = req.target; if (!tg || !int(tg.rx) || !int(tg.ry)) return fail(T.compassNone);
    const dx = tg.rx - from.rx, dy = tg.ry - from.ry, d = Math.hypot(dx, dy); if (d < 1) return fail(T.compassHere);
    const go = Math.min(CROWN_SLING.compassMax, d); aim = d <= go ? { rx: tg.rx, ry: tg.ry } : { rx: from.rx + Math.round(dx / d * go), ry: from.ry + Math.round(dy / d * go) };
    dirWord = compassWord(dx, dy); sections = Math.round(go); cost = slingCost(go);
  } else {
    const dir = req?.dir, steps = Number(req?.steps); if (!CROWN_SLING.dirs[dir] || !CROWN_SLING.steps.includes(steps)) return fail(T.nowhere);
    aim = aimPoint(from, dir, steps); dirWord = dir; sections = steps; cost = slingCost(steps);
    if (req.mode === "region") {
      region = String(req.region || ""); if (!seenRegionTypes(save).includes(region)) return fail(T.regionUnseen);
      const found = findRegion(save, from, aim, dir, region, stats); if (!found) return fail(T.regionNone(regionLabel(region)));
      const d = Math.hypot(found.rx - from.rx, found.ry - from.ry); wind = aim;
      aim = { rx: found.rx, ry: found.ry }; dirWord = compassWord(found.rx - from.rx, found.ry - from.ry); sections = Math.round(d); cost = slingCost(d, true);
    }
  }
  const keep = keepOffTest(save), base = (rx, ry) => (rx === from.rx && ry === from.ry) || (rx === 0 && ry === 0) || keep(rx, ry);
  const inType = region ? (rx, ry) => regionTypeAt(save, rx, ry) === region : () => true, skip = (rx, ry) => base(rx, ry) || !inType(rx, ry);
  const L = CROWN_SLING.landing, R = CROWN_SLING.region, island = !!region && CROWN_SLING.seaTypes.includes(region);
  let land = findCrown(g, aim, region ? R.treeRadius : L.treeRadius, L.probes, L.loads, skip, stats), tree = !!land, mark = null;
  if (!land) land = region ? findGround(g, aim, R.landRadius, R.previews, CROWN_SLING.ground.loads, skip, island, stats)
    : findGround(g, aim, CROWN_SLING.ground.radius, CROWN_SLING.ground.previews, CROWN_SLING.ground.loads, skip, false, stats);
  if (!land) { stats.ms = performance.now() - t0; return fail(region && island ? T.regionNone(`land in the ${regionLabel(region)}`) : T.nowhere); }
  if (!tree) { // Tim (2026-12-30): "if you don't land on a tree, it'll just mark the next closest tree, so you know where to go"
    const M = CROWN_SLING.mark, c = findCrown(g, land, M.radius, M.probes, null, (rx, ry) => (rx === land.rx && ry === land.ry) || (rx === 0 && ry === 0), stats);
    if (c) mark = { rx: c.rx, ry: c.ry, d: Math.round(Math.hypot(c.rx - land.rx, c.ry - land.ry)), dir: compassWord(c.rx - land.rx, c.ry - land.ry) };
  }
  stats.ms = performance.now() - t0;
  const plan = { key: planKey(g, req), from, aim, rx: land.rx, ry: land.ry, x: land.x, y: land.y, tree, mark, cost, sections, dir: dirWord, region, regionOff: region ? Math.round(Math.hypot(aim.rx - wind.rx, aim.ry - wind.ry)) : 0, wind, mode: req.mode || "dir", steps: req.steps || null };
  return { ok: true, message: previewWords(plan, save), plan, stats };
}
export const planKey = (g, req) => JSON.stringify([g.save.seed, g.save.worldGeneration ?? 1, g.rx, g.ry, req?.mode || "dir", req?.dir || null, req?.steps || null, req?.target?.rx ?? null, req?.target?.ry ?? null, req?.region || null]);
export function previewWords(plan, save) {
  const have = visceraHeld(save), where = plan.tree ? "a great tree's crown answers" : "no crown answers: open ground";
  const reg = plan.region ? `${regionLabel(plan.region)} lies ~${plan.sections} ${plan.dir}${plan.regionOff ? ` (${plan.regionOff} sections from where the wind was aimed)` : ""}: ` : `${plan.dir} · ${plan.sections}: `;
  return `${reg}${where} at (${plan.rx}, ${plan.ry}). ${plan.cost} Divine Viscera (you hold ${have}).${!plan.tree ? plan.mark ? ` The nearest crown from there: ~${plan.mark.d} ${plan.mark.dir}.` : " No crown answers near it." : ""}`;
}

// ------------------------------------------------------------------------------------------------ acting on the sling
// Act at the sling: bound, it only says so; else a refusal, or the panel is asked for (main.ts openCrownSling).
export function crownSlingAct(g, o) {
  if (!crownSlingUnlocked(g.save)) return { ok: false, locked: true, message: (g.message = T.locked) };
  const no = slingGuard(g); if (no) return { ok: false, message: (g.message = no) };
  g.crownSlingRequested = o.id; return { ok: true, message: (g.message = T.open) };
}
export function crownSlingPreview(g, req) {
  if (!crownSlingUnlocked(g.save)) return { ok: false, message: T.locked };
  const no = slingGuard(g); if (no) return { ok: false, message: no };
  const r = planCrownSling(g, req); g.crownSlingPlan = r.ok ? r.plan : null; return r;
}
// Can the sling be loosed now with this aim, without building anything: unlocked, no guard, a read plan for this aim, enough viscera.
// main.ts asks this before it shows the flight, and commits (looseCrownSling) behind the flight's first frame.
export function crownSlingReady(g, req) {
  if (!crownSlingUnlocked(g.save)) return { ok: false, message: T.locked };
  const no = slingGuard(g); if (no) return { ok: false, message: no };
  const plan = g.crownSlingPlan; if (!plan || plan.key !== planKey(g, req)) return { ok: false, message: T.shifted };
  if (visceraHeld(g.save) < plan.cost) return { ok: false, message: T.viscera(plan.cost, visceraHeld(g.save)) };
  return { ok: true, plan };
}
// The commit: one synchronous step. The landing is built live and checked again; only then is anything spent.
export function looseCrownSling(g, req) {
  const save = g.save, fail = (m) => ({ ok: false, message: (g.message = m) });
  if (!crownSlingUnlocked(save)) return fail(T.locked);
  const no = slingGuard(g); if (no) return fail(no);
  let plan = g.crownSlingPlan; if (!plan || plan.key !== planKey(g, req)) { const r = planCrownSling(g, req); if (!r.ok) return fail(r.message); plan = r.plan; }
  if (visceraHeld(save) < plan.cost) return fail(T.viscera(plan.cost, visceraHeld(save)));
  const back = { rx: g.rx, ry: g.ry, x: g.player.x, y: g.player.y };
  g.snapshotArea();
  g.rx = plan.rx; g.ry = plan.ry; save.session.activeDungeonId = null; save.session.activeDungeonLevelId = null;
  g.loadArea("overworld", false);
  const spot = plan.tree ? crownLanding(g.map) : (H.footprintOpen(g.map, 32, plan.x, plan.y) && !LETHAL_KINDS.has(g.map.tiles[plan.y * 32 + plan.x]?.kind) ? { x: plan.x, y: plan.y } : null);
  if (!spot) { // revert: back to the crown she stood on; nothing spent
    g.snapshotArea(); g.rx = back.rx; g.ry = back.ry; g.loadArea("overworld", false); Object.assign(g.player, { x: back.x, y: back.y }); g.crownSlingPlan = null; g.sync(); return fail(T.shifted);
  }
  Object.assign(g.player, { x: spot.x, y: spot.y, sailVx: 0, sailVy: 0 });
  g.clearCarriedStates();
  Object.assign(g, { skyAir: null, skyLevel: 0, discAir: null, roofDeck: null, deckHop: false, glide: null, fall: null, glideHome: null, crownFoot: null, projectiles: [], effects: [], traversal: null, swimming: false });
  if (plan.tree) { g.lastCrownAt = g.lastUpdateNow || 0; const o = g.map.objects.find((q) => q.kind === "crownRest" && !q.keepRest); if (o) g.takeCrownRest(o); }
  else g.clearOfCreatures?.();
  // spend, and the record
  save.skylands.viscera = visceraHeld(save) - plan.cost;
  const S = ensureCrownSling(save); S.launches++;
  S.log.push({ from: [back.rx, back.ry], to: [g.rx, g.ry], aim: plan.dir, steps: plan.sections, cost: plan.cost, tree: plan.tree, ...(plan.region ? { region: plan.region } : {}), ...(!plan.tree && plan.mark ? { crown: [plan.mark.rx, plan.mark.ry] } : {}) }); S.log = S.log.slice(-CROWN_SLING.log);
  noteSlingLanding(save, g.rx, g.ry); // the Cleaving Rite (cleaving-rite.ts): every landing kept, so ground reached by sling alone can be cut later
  let cue = "";
  if (!plan.tree) {
    if (plan.mark) cue = T.blown(plan.mark.d, plan.mark.dir); // Tim (2026-12-30): never his waypoint, compass or quest; the crown goes in the log (an Atlas marker waits for the Atlas pages)
    else cue = T.noCrown;
  }
  const F = CROWN_SLING.flight, now = g.lastUpdateNow || 0;
  g.player.invulnerableUntil = Math.max(g.player.invulnerableUntil || 0, now + F.riseMs + F.cloudMs + F.fallMs); // she is in the air; the overlay pauses the game too
  g.slingGrace = CROWN_SLING.landing.graceMs; // and a breath more once the flight is over (game.ts updateFrame applies it)
  const rend = rendCallMoved(g, "fly"); // the Rendhorn, if he walks with her, flies with her and comes down beside her on the far crown (rendhorn-call.ts)
  g.slingFlight = { dir: plan.dir, sections: plan.sections, tree: plan.tree, region: plan.region, cue, rend };
  g.crownSlingPlan = null;
  g.message = `${plan.tree ? T.landedTree(plan.dir, plan.sections, g.rx, g.ry) : T.landedGround(plan.dir, plan.sections, g.rx, g.ry)}${cue ? ` ${cue}` : ""}`;
  g.sync();
  return { ok: true, message: g.message, to: { rx: g.rx, ry: g.ry }, tree: plan.tree, cost: plan.cost, mark: plan.mark, rend };
}

// ------------------------------------------------------------------------------------------------ the sling on the crown
// Laid at load (game.ts loadArea, last of all, so nothing else laid moves) on every great tree's crown that has a Crown Rest (not a
// keep's or an arcology's): a crown tile beside the Rest, not the door, not the wake spot, not another object's tile. Presentation and
// interaction only: no tile changes. Bound or loosable is read from the save each time, never stored on it.
export function layCrownSling(g, area) {
  const M = g.map; if (area !== "overworld" || !M?.canopy?.top || !M.tiles?.length) return null;
  if (M.objects.some((o) => o.kind === CROWN_SLING.kind)) return null;
  const rest = M.objects.find((o) => o.kind === "crownRest"); if (!rest || rest.keepRest) return null;
  const top = M.canopy.top, c = M.canopy, own = (t) => !(c.size > 0) || (t.x >= c.x0 && t.x < c.x0 + c.size && t.y >= c.y0 && t.y < c.y0 + c.size);
  const wake = H.crownSpot(M), taken = new Set(M.objects.map((o) => `${Math.round(o.x)},${Math.round(o.y)}`));
  if (wake) taken.add(`${Math.round(wake.x)},${Math.round(wake.y + .2)}`);
  const pick = M.tiles.filter((t) => t.kind === "canopyTrunk" && t.elev === top && own(t) && !t.blocked && !taken.has(`${t.x},${t.y}`))
    .sort((a, b) => (Math.hypot(a.x - rest.x, a.y - rest.y) - Math.hypot(b.x - rest.x, b.y - rest.y)) || a.y - b.y || a.x - b.x)[0];
  if (!pick) return null;
  const o = { id: `crown-sling-${g.rx}-${g.ry}`, kind: CROWN_SLING.kind, name: CROWN_SLING.name, x: pick.x, y: pick.y, deckLevel: top, state: "open", actions: ["sling"], actionLabels: { sling: "Use the Crown Sling" } };
  M.objects.push(o); return o;
}
