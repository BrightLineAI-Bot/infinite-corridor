// The Watcher's arc, step 6: the Tools (docs/narrative-bible.md section 9, "The four thresholds"; Tim, 2026-12-08).
//
// The Tools are the last membrane: out past the crease (the Slash, watcher-slash.ts) the ground goes thin. At the tools site
// (watcher-gate.ts sites.tools, the last site before the eye) a mere of thin water lies, pale and very still, with an islet in it and
// a standing stone on the islet cut with the sigil's tools. Thin water holds up nothing that swims (the Tidemantle and the robot's
// wading fail in it; a step into it drowns), but a skiff floats on it. Once the Slash is passed (the thresholds come in order), any
// one of three ways passes the Tools, and passing writes save.watcher.ways.tools, one line under The Watcher, the beat `tools` and
// that way's scene (The Tools); then the compass leads to the eye itself (the target):
//   dig     the thin ground on the mere's shore, dug with the shovel (one use, crafted as any dig is): a hand's depth down it is no
//           longer earth.
//   skiff   the skiff poled over the thin water to the islet, and the stone there touched.
//   annex   the Unseen Crossing (the Aperture annex, world.ts perceptionOverlay) of any crossing within `annex.near` sections of
//           the tools site, entered.
// The ways without ✦ are found by exploring alone; no ward tells any of them.
//
// The tools site is settled once, as the slash site is (watcher-slash.ts pinSectionSite), and its mere is laid on the section's first
// sight from then on, pinned on the Atlas (`lidSite: "tools"`, `lidVersion` = `mere.version`), after everything else in the section
// (world coherence included), and only where it keeps every land exit joined as it was and its shore is walked to: a section seen
// before, or one first seen before the site was settled, keeps every tile it had.
//
// Save (additive, schema 14; ensureWatcher keeps unknown fields): watcher.ways.tools, watcher.sites.tools.v (+ `from` when moved).
// Pure rules: no DOM, nothing per frame (thinWaterAt is called by the game only on a frame that steps into deep water on the mere's
// own section, and allocates nothing).
import { hashSeed } from "./random.js?v=r1298-64efa27ed464";
import { LETHAL_KINDS } from "./landscape.js?v=r1298-64efa27ed464";
import { ensureWatcher, watcherBeat, WATCHER_ARC } from "./watcher-arc.js?v=r1298-64efa27ed464";
import { pinSectionSite, slashPassed } from "./watcher-slash.js?v=r1298-64efa27ed464";

const f = Object.freeze;
export const WATCHER_TOOLS = f({
  ways: f(["dig", "skiff", "annex"]),
  site: f({ version: 1, relocate: 12 }),
  // the mere: an oval `rx` by `ry` tiles of thin water (the smaller size tried where the larger will not lie), its centre at least
  // `edge` tiles in from the section's edges, an islet of radius `islet` in its middle; the thin ground `shore` tiles off the water
  mere: f({ version: 1, sizes: f([f([5.5, 4.5]), f([4.5, 3.5])]), edge: 7, islet: 1.3, kind: "lakeWater", landscape: "lake" }),
  annex: f({ near: 4 }),
  text: f({
    beat: "At the last thin place you went through, and on the far side nothing was kept: no fire, no warden, no wall. Nobody keeps anything that close.",
    way: f({
      dig: "The spade went in a hand's depth, then into something that was not earth: dry and close, leaf pressed on leaf like a shut book. You dug down through it until cold light came up through the hole.",
      skiff: "The water would hold up nothing that swam. It held the skiff, just, and you poled across to the islet. In the stone there the sigil's tools are cut, worn smooth by hands.",
      annex: "The unseen crossing opened on a room so clear it hurt to stand in, and through its far wall, faint as breath on glass, the line ran on to the eye.",
    }),
    notice: "THE TOOLS",
    arrive: "A mere lies here, pale and very still. Nothing moves on it, not even the wind.",
    thin: "Thin ground",
    thinLore: "The ground here gives underfoot like a held breath.",
    dig: "Dig into the thin ground",
    notYet: "The ground gives underfoot like a held breath, and gives no further. Behind you the way is still folded shut.",
    stone: "A stone on the islet",
    stoneLore: "A standing stone, the sigil's tools cut deep in it and worn smooth by hands.",
    stoneQuiet: "The sigil's tools are cut in the stone, worn smooth by hands. Nothing more, from here.",
    drown: "The pale water takes the Wayfarer without a sound. It holds up nothing that swims.",
    again: "The thin place lies quiet. You have been through it.",
  }),
});
const T = WATCHER_TOOLS.text, M = WATCHER_TOOLS.mere, WAYS = new Set(WATCHER_TOOLS.ways);
export const isToolsWay = (w) => typeof w === "string" && WAYS.has(w);
const int = Number.isInteger;
const writeLine = (save, recordId, text) => { const journal = (save.narrative.journal ||= []); if (journal.some((j) => j?.recordId === recordId)) return false; journal.push({ recordId, instanceKey: `record:${recordId}`, title: WATCHER_ARC.heading, text, provenance: "original" }); return true; };
export const TOOLS_WAY_ID = "watcher-way:tools";

// ------------------------------------------------------------------------------------------------ state (read only)
const begun = (save) => save?.watcher?.begun === true;
export const toolsPassed = (save) => begun(save) && isToolsWay(save.watcher.ways?.tools);
export const toolsOpen = (save) => slashPassed(save) && !toolsPassed(save);
export const toolsWayTaken = (save) => (toolsPassed(save) ? save.watcher.ways.tools : null);
// The tools site, once settled (pinned `v`), else null.
export function toolsSite(save) { const s = begun(save) ? save.watcher.sites?.tools : null; return s && int(s.rx) && int(s.ry) && Number(s.v) >= 1 ? { rx: s.rx, ry: s.ry } : null; }
// Is (rx, ry), a section first seen now, the tools site (its mere laid)?
export function toolsSiteAt(save, rx, ry) { const s = toolsSite(save); return !!s && s.rx === rx && s.ry === ry; }
export const pinToolsSite = (save, explored, ok) => pinSectionSite(save, "tools", WATCHER_TOOLS.site.version, WATCHER_TOOLS.site.relocate, explored, ok);

// ------------------------------------------------------------------------------------------------ passing the Tools
export function passWatcherTools(save, way) {
  if (!save?.narrative || !isToolsWay(way) || !toolsOpen(save)) return false;
  const w = ensureWatcher(save); w.ways = { ...(w.ways && typeof w.ways === "object" && !Array.isArray(w.ways) ? w.ways : {}), tools: way };
  writeLine(save, TOOLS_WAY_ID, T.way[way]);
  watcherBeat(save, "tools");
  return true;
}
// A way met: { first, message }. Before the Slash is passed it passes nothing (`early` is what it says then).
export function toolsWayMessage(save, way, early) {
  const first = passWatcherTools(save, way);
  return { first, message: first ? T.way[way] : toolsPassed(save) ? T.again : early };
}
// The Unseen Crossing entered from crossing `parentId` (`dungeon:...:g<n>:<rx>:<ry>:<id>`): does it pass the Tools (within `near`
// sections of the tools site)? Returns the way's { first, message } or null when it is no way through.
const SECTION_OF = /^dungeon:.*:g\d+:(-?\d+):(-?\d+):[^:]+$/;
export function toolsAnnexWay(save, parentId) {
  const s = toolsSite(save); if (!s || !toolsOpen(save) || typeof parentId !== "string") return null;
  const m = SECTION_OF.exec(parentId); if (!m) return null;
  if (Math.max(Math.abs(Number(m[1]) - s.rx), Math.abs(Number(m[2]) - s.ry)) > WATCHER_TOOLS.annex.near) return null;
  return toolsWayMessage(save, "annex", null);
}

// ------------------------------------------------------------------------------------------------ the mere
const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const W = 32;
const unsafe = (t) => !t || t.blocked || LETHAL_KINDS.has(t.kind) || !!t.hazard || !!t.pit;
// Ground the mere may cover: natural land, not built on, nothing standing on it but trees, rocks and marks (cleared). The water may
// cover rough ground (a boulder, a crag: blocked before, blocked after); the islet only open ground.
const CLEARABLE = new Set(["tree", "rock", "wayfindingCue"]);
const natural = (t) => !!t && !t.structure && !t.buildingId && !t.greatBuilding && !t.causeway && !t.environment && !t.settlement && !t.chasm && !t.sigil && !t.tallTower && !t.keep && !t.door && !t.doorway && !t.thinWater && !LETHAL_KINDS.has(t.kind) && !/water|shallows|seaIce|lakeIce|dock|bridge/i.test(String(t.kind || ""));
const open = (t) => natural(t) && !t.blocked && !t.pit && !t.hazard;
// The section's land exits (tile indices; the open ones).
function landExits(map) { const ex = map.exits || {}, out = []; for (const [x, y] of [[ex.north, 0], [ex.south, W - 1], [0, ex.west], [W - 1, ex.east]]) if (int(x) && int(y) && !unsafe(map.tiles[y * W + x])) out.push(y * W + x); return out; }
// Tiles walked to from `starts` (one level a step, nothing lethal), as a byte per tile. `wet` marks tiles counted as water.
function reach(map, wet, starts) {
  const seen = new Uint8Array(W * W), q = [], open = (i) => !wet[i] && !unsafe(map.tiles[i]);
  for (const i of starts) if (open(i) && !seen[i]) { seen[i] = 1; q.push(i); }
  for (let k = 0; k < q.length; k++) { const i = q[k], x = i % W, y = (i - x) / W; for (const [dx, dy] of N4) { const nx = x + dx, ny = y + dy, j = ny * W + nx; if (nx < 0 || ny < 0 || nx >= W || ny >= W || seen[j] || !open(j) || Math.abs((Number(map.tiles[j].elev) || 0) - (Number(map.tiles[i].elev) || 0)) > 1) continue; seen[j] = 1; q.push(j); } }
  return seen;
}
// Which land exits walk to which (each exit's flood, the exits it reaches): the section's joins, as a string to compare.
function exitsJoined(map, wet, exits) { return exits.map((i) => { const seen = reach(map, wet, [i]); return exits.map((j) => (seen[j] ? 1 : 0)).join(""); }).join(","); }
const inOval = (x, y, cx, cy, a, b) => ((x - cx) / a) ** 2 + ((y - cy) / b) ** 2 <= 1;
// The cells a mere centred on (cx, cy) would cover, or null where its ground will not take it (tiles only).
function ovalCells(map, cx, cy, a, b) {
  const cells = []; for (let y = Math.floor(cy - b); y <= Math.ceil(cy + b); y++) for (let x = Math.floor(cx - a); x <= Math.ceil(cx + a); x++) {
    if (!inOval(x, y, cx, cy, a, b)) continue; const i = y * W + x, dry = Math.hypot(x - cx, y - cy) <= M.islet;
    if (!(dry ? open : natural)(map.tiles[i])) return null; cells.push(i);
  }
  return cells;
}
// May a mere lie in this section's terrain at all (game.ts settles the tools site where it may: sectionTerrain's map, before what
// stands on it)? Bounded: the centres the edge allows, the larger size only.
export function mereFits(map) {
  if (!map?.tiles || map.tiles.length !== W * W) return false; const [a, b] = M.sizes[0];
  for (let cy = M.edge; cy < W - M.edge; cy++) for (let cx = M.edge; cx < W - M.edge; cx++) if (ovalCells(map, cx, cy, a, b)) return true;
  return false;
}
// Lay the mere in a section first seen as the tools site (and on every visit after, by its pin). Deterministic for the map as
// generated up to here and the section. Returns map.toolsMere ({ version, cx, cy, a, b }, or { version, failed } where no spot
// keeps the section whole: the thin ground is still laid, on the reached tile nearest the middle).
export function layToolsMere(map, seed, rx, ry) {
  if (!map?.tiles || map.tiles.length !== W * W || map.toolsMere) return map?.toolsMere || null;
  const objectsAt = new Map(); for (const o of map.objects || []) { const k = Math.round(o.y) * W + Math.round(o.x); objectsAt.set(k, (objectsAt.get(k) || 0) + (CLEARABLE.has(o.kind) ? 0 : 1)); }
  const none = new Uint8Array(W * W), exits = landExits(map), before = reach(map, none, exits), joined = exitsJoined(map, none, exits);
  const centres = []; for (let cy = M.edge; cy < W - M.edge; cy++) for (let cx = M.edge; cx < W - M.edge; cx++) centres.push({ cx, cy, k: hashSeed(`${seed}:watcher-tools:v${M.version}:${rx}:${ry}:${cx},${cy}`) % 1000, d: (cx - 15.5) ** 2 + (cy - 15.5) ** 2 });
  centres.sort((p, q) => p.d - q.d || p.k - q.k);
  for (const [a, b] of M.sizes) for (const { cx, cy } of centres) {
    const cells = ovalCells(map, cx, cy, a, b); if (!cells) continue;
    let ok = true; // nothing that may not be cleared stands on it or beside it
    for (let y = Math.floor(cy - b - 1); y <= Math.ceil(cy + b + 1) && ok; y++) for (let x = Math.floor(cx - a - 1); x <= Math.ceil(cx + a + 1); x++) if (inOval(x, y, cx, cy, a + 1, b + 1) && objectsAt.get(y * W + x)) { ok = false; break; }
    if (!ok) continue;
    const wet = new Uint8Array(W * W); for (const i of cells) { const x = i % W, y = (i - x) / W; if (Math.hypot(x - cx, y - cy) > M.islet) wet[i] = 1; }
    if (exitsJoined(map, wet, exits) !== joined) continue; // the mere never cuts the land exits apart
    const after = reach(map, wet, exits);
    const shore = []; for (const i of cells) if (wet[i]) { const x = i % W, y = (i - x) / W; for (const [dx, dy] of N4) { const j = (y + dy) * W + x + dx; if (!wet[j] && after[j] && !inOval(x + dx, y + dy, cx, cy, M.islet, M.islet) && !objectsAt.has(j)) shore.push(j); } }
    if (!shore.length) continue;
    // Laid: the water at the centre's level, the islet at it too; what stood on it (trees, rocks, marks) and any creature there gone.
    const E = Number(map.tiles[cy * W + cx].elev) || 0;
    for (const i of cells) { const t = map.tiles[i]; map.tiles[i] = wet[i] ? { ...t, kind: M.kind, blocked: true, elev: E, slope: false, landscape: M.landscape, thinWater: true } : { ...t, blocked: false, elev: E, slope: false, toolsIslet: true }; }
    const gone = (o) => inOval(Math.round(o.x), Math.round(o.y), cx, cy, a + 1, b + 1);
    map.objects = (map.objects || []).filter((o) => !gone(o)); map.enemySpawns = (map.enemySpawns || []).filter((e) => !gone(e));
    const dig = [...new Set(shore)].sort((p, q) => (hashSeed(`${seed}:watcher-tools-thin:v${M.version}:${rx}:${ry}:${p}`) % 997) - (hashSeed(`${seed}:watcher-tools-thin:v${M.version}:${rx}:${ry}:${q}`) % 997) || p - q)[0];
    map.objects.push(thinObject(dig % W, (dig - (dig % W)) / W), { id: "watcher-tools-stone", kind: "toolsStone", name: T.stone, x: cx, y: cy, state: "quiet", actions: ["touch"], lore: T.stoneLore });
    return (map.toolsMere = { version: M.version, cx, cy, a, b });
  }
  let best = -1, bd = Infinity; for (let i = 0; i < W * W; i++) { if (!before[i] || objectsAt.has(i)) continue; const x = i % W, y = (i - x) / W, d = (x - 15.5) ** 2 + (y - 15.5) ** 2; if (d < bd) { bd = d; best = i; } }
  if (best >= 0) (map.objects ||= []).push(thinObject(best % W, (best - (best % W)) / W));
  return (map.toolsMere = { version: M.version, failed: true });
}
const thinObject = (x, y) => ({ id: "watcher-tools-thin", kind: "toolsThin", name: T.thin, x, y, state: "quiet", actions: ["dig"], actionLabels: { dig: T.dig }, lore: T.thinLore });
// Does the Wayfarer's footprint at (x, y) touch thin water? (game.ts: only on the mere's section, only for a step into deep water.)
export function thinWaterAt(map, x, y) {
  const x0 = Math.floor(x + .24), x1 = Math.floor(x + .76 - 1e-6), y0 = Math.floor(y + .5), y1 = Math.floor(y + .88 - 1e-6);
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (tx >= 0 && ty >= 0 && tx < W && ty < W && map.tiles[ty * W + tx]?.thinWater) return true;
  return false;
}
