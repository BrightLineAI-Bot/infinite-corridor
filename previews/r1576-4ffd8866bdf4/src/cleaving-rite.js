// The Cleaving Rite (Tim, 2027-01-02): a Crown Sling thrown far can carry the Wayfarer out past where she is strong enough to be,
// and the farthest-reach beasts (the Questing Beast, the Rendhorn; and the Listener's and the Watcher's rings) follow her farthest
// step. "If you got there through the canopy sling, you can erase a section using divine viscera... you can do a cleaving ritual,
// and it'll just cut that off your map." Walked ground is never cut: "if you ran all the way out there... that's on you."
// Then: a cleave cuts up to a page's worth, centred on a sling landing, paid for in thirds ("20 divine viscera per 15 / 15 section...
// a full 45 / 45... you're going to be paying 60"; "you really shouldn't be doing that").
//
// WHERE: at the Shrine of Immersion in the Ember Refuge (interactions.ts adds the `cleave` action there; main.ts opens the panel).
//
// SLING-REACHED GROUND: save.explored's sections (four-connected) not joined to the Refuge's own ground ("0,0"), in a piece that
// holds an anchor: a Crown Sling landing (recorded here by crown-sling.ts looseCrownSling, and backfilled from save.crownSling.log),
// or a remnant (the piece of a cut island left outside a cleave, which keeps its right to be cleaved), or a Crown Rest: a lit
// great-tree Crown Rest (save.checkpoints, `crown`, not a keep's) within `restReach` sections of the piece. The last is for landings
// older than the sling log's last eight (Tim, 2027-01-02: older landings "should be cuttable too... within eight that's fine"): every
// crown landing takes the Crown Rest there, so a piece of ground cut off from home with a lit Crown Rest beside it is taken as slung
// to. A walked-to rest is on walked ground, which is never cut. This is the Atlas mural's
// own reading of a "hop" (atlas-mural.ts: read ground not joined to the Refuge's by walked pages), restricted to the sling: a piece
// reached any other way (a displacement, a fold, a crossing that came out far away) holds no anchor and is never cut. Walk the gap
// home and the piece joins the Refuge's ground: it is walked ground then, and is never cut.
//
// ONE CLEAVE: the block is one Atlas page wide (2 × `half` + 1 = 51 sections a side), centred on one anchor, whatever page grid it
// falls across, in `bands` bands of rows (north, middle, south; 17 rows each, the middle holding the landing). She cuts the middle,
// the middle and one side, or all three, at `bandCost` a band that holds something to cut (an empty band is skipped and free).
// Only sling-reached sections in the chosen bands go; never a protected section (the Refuge, home, a Listener town, a haven), never
// the chosen area while she stands in it, never walked ground.
//
// WHAT A CLEAVE CHANGES (only for the cut sections; nothing outside them):
//   save.explored[k]          removed. This is the source of farthest reach (quests.ts farthest: the Questing Beast and the
//                             Rendhorn through game.ts reachRing, listenerRing, watcherRing, the Boss Forge's reach text, the
//                             far quests' gates, bestiary-lore's deep reach), so each falls to what is left at once.
//   save.checkpoints[k]       removed: its Wayglass (or Crown Rest) goes dark, so Wayglass travel cannot undo the cut.
//   save.activeCheckpoint     moved to home's (or the Refuge's) Wayglass if it was cut, so a death never lands on cut ground.
//   save.waystoneWarp.lastWayglass, save.manualWaypoint, save.mapMarks, save.towerSight: cleared or dropped where they name a cut section.
//   save.crownSling.log       entries landing on a cut section are dropped (the Atlas's "Nearest crown" pin with them).
// WHAT IT KEEPS: save.atlas (each section's generator pins: a cut section regenerates exactly as first generated when entered
// again), save.session.areas (what was killed, opened and taken there stays so: no reward is earned twice), every one-time reward
// and find record, inventory, the Wayfarer's position, and every record keyed elsewhere.
//
// FIRST ENTRY: world-beasts.js?v=r1576-4ffd8866bdf4's fresh-ground claim, the Blood Bus's first-entry roll, the beast rotation's count and the steward's
// first-visit count read "never entered" (save.explored has no record). A cut section has been entered, so `firstEntry` answers false
// for it (the cut record's mask), and it is claimed and counted exactly as before the cut.
//
// SAVE (additive at schema 14; ensureCleavingRite in freshSave and migrateSave, after ensureCrownSling; unknown fields kept; absent
// until there is something to keep, so a fresh or an unslung journey is unchanged):
//   save.cleavingRite = { v: 1, cleaves, anchors: [{ rx, ry, kind: "landing" | "remnant" }] (at most `anchors`),
//                         cut: [{ at: [rx, ry], half, n, mask }] (at most `cuts`; mask: base64 bits of the block, row-major) }.
//                         bestiaryReach (the farthest reach before the latest cut, if it was more than what is left: bestiary-lore.ts
//                         bestiaryReach reads it, so a cut never takes lore back; Tim: "no cuts to the Bestiary") }.
// A cleave is one synchronous change to the save, idempotent: the same cleave again finds nothing to cut and spends nothing.
import { farthest } from "./quests.js?v=r1576-4ffd8866bdf4";

const f = Object.freeze;
export const CLEAVING_RITE = f({
  v: 1,
  half: 25,      // sections each way from the landing: one Atlas page wide (atlas-view.ts ATLAS_PAGES.size 51 = 2 × 25 + 1)
  bands: 3,      // the block's bands of rows, north to south (17 rows each); the middle one holds the landing
  bandCost: 20,  // Divine Viscera a band that holds something to cut (Tim, 2027-01-02: "twenty... you really shouldn't be doing that")
  // what she may choose, in bands (0 north, 1 middle, 2 south): the middle, the middle and one side, or the whole block
  options: f([f({ id: "middle", bands: f([1]) }), f({ id: "north", bands: f([0, 1]) }), f({ id: "south", bands: f([1, 2]) }), f({ id: "all", bands: f([0, 1, 2]) })]),
  restReach: 8,  // sections (either axis): a lit Crown Rest this near a piece cut off from home makes it sling ground
  anchors: 256,  // landings and remnants kept (the oldest go first)
  cuts: 64,      // cut records kept (the oldest go first)
  list: 24,      // landings shown, farthest first
  action: "cleave",
  text: f({
    name: "Cleaving Rite",
    manual: "The Cleaving Manual",
    nearest: "Nearest sling",
    nearestNone: "No Crown Sling is known yet: rest on a great tree's crown (its Crown Rest) and the Manual marks its sling.",
    nearestAt: (q) => `Nearest sling: the ${q.kind === "rest" ? "Crown Rest" : "crown marked after a sling landing"} ${q.dir} · ${q.d} (${q.rx}, ${q.ry})${q.kind === "rest" ? ", lit: Wayglass travel takes you there" : ", not yet reached"}.${q.bound ? " The sling is still bound: it answers only one who has faced the Watcher." : ""}`,
    label: "The Cleaving Manual · cut sling-reached ground from your map",
    intro: (cost, have) => `The basin can cut ground reached only by the Crown Sling from your map, around one landing at a time: a block a page wide (51 × 51 sections), in three bands of 17 rows, north, middle and south. Cut the middle, the middle and one side, or all three, at ${cost} Divine Viscera a band (a band with nothing to cut is free). Walked ground is never cut. What you found and earned there stays yours; the ground forgets you, your lit Wayglasses there go dark, and your farthest reach falls back to what is left. You hold ${have}.`,
    none: "Nothing on your map was reached by the Crown Sling alone: every step of it joins the Refuge's ground. The Rite has nothing to cut.",
    landing: (c) => `${KIND_WORD[c.kind] || "Landing"} ${c.dir} · ${c.dist} (${c.rx}, ${c.ry}) · farthest ring ${c.far}`,
    bands: (n) => `North ${n[0]} · middle ${n[1]} · south ${n[2]} section${n[0] + n[1] + n[2] === 1 ? "" : "s"} reached by sling`,
    option: (o) => `${({ middle: "The middle", north: "Middle and north", south: "Middle and south", all: "The whole block" })[o.id]} · ${o.n} section${o.n === 1 ? "" : "s"} · ${o.cost} Divine Viscera`,
    confirm: (c, o, from, to, have) => `This cuts ${o.n} section${o.n === 1 ? "" : "s"} reached by sling from your map (${o.id === "all" ? "the whole block" : o.id === "middle" ? "the middle band" : `the middle and ${o.id} bands`}) around the ${(KIND_WORD[c.kind] || "Landing").toLowerCase()} ${c.dir} · ${c.dist} (${c.rx}, ${c.ry}). Their lit Wayglasses go dark. Your farthest reach falls from ${from} to ${to}. It costs ${o.cost} Divine Viscera (you hold ${have}) and cannot be undone, except by going there again.`,
    go: (cost) => `Cleave · ${cost} Divine Viscera`,
    back: "Back",
    place: "The Cleaving Rite is kept only at the Shrine of Immersion in the Ember Refuge.",
    gone: "No ground reached by sling is left there. Nothing was spent.",
    here: "You stand within that ground: the Rite will not cut it from under you.",
    poor: (cost, have) => `The Rite asks for ${cost} Divine Viscera; you hold ${have}.`,
    done: (n, from, to, left) => `The water closes over ${n} section${n === 1 ? "" : "s"} of your map. Your farthest reach is ${to} (it was ${from}). ${left} Divine Viscera left.`,
  }),
});
const T = CLEAVING_RITE.text, KIND_WORD = f({ landing: "Landing", remnant: "Remnant", rest: "Crown Rest" });
const plain = (o) => !!o && typeof o === "object" && !Array.isArray(o);
const KEY = /^-?\d+,-?\d+$/;
const key = (rx, ry) => `${rx},${ry}`;
const parse = (k) => { const i = k.indexOf(","); return [Number(k.slice(0, i)), Number(k.slice(i + 1))]; };
const intIn = (v) => Number.isInteger(v) && Math.abs(v) <= 1e6;
const held = (v) => Math.max(0, Math.floor(Number(v) || 0));

// ------------------------------------------------------------------------------------------------ save
function normAnchor(a) {
  if (!plain(a) || !intIn(a.rx) || !intIn(a.ry)) return null;
  return { ...a, kind: a.kind === "remnant" ? "remnant" : a.kind === "rest" ? "rest" : "landing" };
}
function normCut(c) {
  if (!plain(c) || !Array.isArray(c.at) || !intIn(c.at[0]) || !intIn(c.at[1]) || typeof c.mask !== "string") return null;
  const half = Math.floor(Number(c.half)); if (!(half >= 0 && half <= 100)) return null;
  return { ...c, at: [c.at[0], c.at[1]], half, n: held(c.n) };
}
const logLandings = (save) => (Array.isArray(save?.crownSling?.log) ? save.crownSling.log : []).map((q) => (Array.isArray(q?.to) && intIn(q.to[0]) && intIn(q.to[1]) ? q.to : null)).filter(Boolean);
// Normalise save.cleavingRite; absent stays absent until a landing is known (a journey's Crown Sling log backfills its landings).
export function ensureCleavingRite(save, create = false) {
  if (!save || typeof save !== "object") return null;
  const had = plain(save.cleavingRite), landings = logLandings(save);
  if (!had && !create && !landings.length) return null;
  const raw = had ? save.cleavingRite : {}, C = CLEAVING_RITE, anchors = [], seen = new Set();
  for (const a of Array.isArray(raw.anchors) ? raw.anchors : []) { const q = normAnchor(a); if (!q || seen.has(key(q.rx, q.ry))) continue; seen.add(key(q.rx, q.ry)); anchors.push(q); }
  for (const [rx, ry] of landings) if (!seen.has(key(rx, ry))) { seen.add(key(rx, ry)); anchors.push({ rx, ry, kind: "landing" }); }
  const cut = (Array.isArray(raw.cut) ? raw.cut : []).map(normCut).filter(Boolean);
  save.cleavingRite = { ...raw, v: C.v, cleaves: held(raw.cleaves), anchors: anchors.slice(-C.anchors), cut: cut.slice(-C.cuts) };
  if ("bestiaryReach" in raw) { const b = Number(raw.bestiaryReach); if (Number.isFinite(b) && b > 0) save.cleavingRite.bestiaryReach = Math.min(1e7, b); else delete save.cleavingRite.bestiaryReach; }
  return save.cleavingRite;
}
// A Crown Sling landing (crown-sling.ts looseCrownSling, after the spend): the newest anchor.
export function noteSlingLanding(save, rx, ry) {
  if (!intIn(rx) || !intIn(ry)) return null;
  const R = ensureCleavingRite(save, true), k = key(rx, ry);
  R.anchors = R.anchors.filter((a) => key(a.rx, a.ry) !== k); R.anchors.push({ rx, ry, kind: "landing" }); R.anchors = R.anchors.slice(-CLEAVING_RITE.anchors);
  return R;
}

// ------------------------------------------------------------------------------------------------ the cut record's mask
const side = (half) => 2 * half + 1;
function maskOf(cells, cx, cy, half) { // cells: keys inside the block
  const S = side(half), bytes = new Uint8Array(Math.ceil(S * S / 8));
  for (const k of cells) { const [x, y] = parse(k), i = (y - cy + half) * S + (x - cx + half); bytes[i >> 3] |= 1 << (i & 7); }
  let s = ""; for (const b of bytes) s += String.fromCharCode(b); return btoa(s);
}
function maskHas(c, rx, ry) {
  const dx = rx - c.at[0], dy = ry - c.at[1]; if (Math.abs(dx) > c.half || Math.abs(dy) > c.half) return false;
  const i = (dy + c.half) * side(c.half) + (dx + c.half);
  let s; try { s = atob(c.mask); } catch { return false; }
  return (s.charCodeAt(i >> 3) & (1 << (i & 7))) !== 0;
}
// A section cut by a cleave and not entered since.
export function cleavedSection(save, rx, ry) {
  const cut = save?.cleavingRite?.cut; if (!Array.isArray(cut) || !cut.length || save.explored?.[key(rx, ry)]) return false;
  for (const c of cut) if (c && Array.isArray(c.at) && typeof c.mask === "string" && maskHas(c, rx, ry)) return true;
  return false;
}
// Never entered before (the first-entry rolls and counts): no explored record, and not cut by a cleave.
export const firstEntry = (save, rx, ry) => !save?.explored?.[key(rx, ry)] && !cleavedSection(save, rx, ry);

// ------------------------------------------------------------------------------------------------ reading the ground
// Sections a cleave never cuts: the Refuge, home, every Listener town and haven (save.hometowns).
export function protectedSection(save, k) {
  if (k === "0,0") return true; const H = save?.hometowns; if (!plain(H)) return false;
  if (H.home === k) return true;
  for (const list of [H.towns, H.havens]) if (Array.isArray(list) && list.some((t) => t && key(t.rx, t.ry) === k)) return true;
  return false;
}
function component(has, start, into) { // the four-connected piece of explored ground from `start`, added to `into`
  const stack = [start]; into.add(start);
  while (stack.length) { const [x, y] = parse(stack.pop()); for (const k of [key(x + 1, y), key(x - 1, y), key(x, y + 1), key(x, y - 1)]) if (!into.has(k) && has(k)) { into.add(k); stack.push(k); } }
  return into;
}
// { main: the Refuge's ground, sling: the sections reached by sling alone, anchors: the anchors on sling ground }. Pure.
export function slingGround(save) {
  const ex = plain(save?.explored) ? save.explored : {}, has = (k) => !!ex[k] && KEY.test(k);
  const main = new Set(); if (has("0,0")) component(has, "0,0", main);
  const sling = new Set(), anchors = [], seen = new Set();
  for (const a of Array.isArray(save?.cleavingRite?.anchors) ? save.cleavingRite.anchors : []) {
    const q = normAnchor(a); if (!q) continue; const k = key(q.rx, q.ry); if (seen.has(k) || !has(k) || main.has(k)) continue;
    seen.add(k); if (!sling.has(k)) component(has, k, sling); anchors.push(q);
  }
  // lit great-tree Crown Rests: a piece cut off from home within `restReach` of one (older landings than the log's)
  const cps = plain(save?.checkpoints) ? save.checkpoints : {}, R = CLEAVING_RITE.restReach;
  for (const k of Object.keys(cps).sort()) {
    const c = cps[k]; if (!plain(c) || c.crown !== true || c.name === "Keep Rest" || !intIn(c.rx) || !intIn(c.ry) || key(c.rx, c.ry) !== k) continue;
    let best = null, bd = Infinity;
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) { const q = key(c.rx + dx, c.ry + dy); if (!has(q) || main.has(q) || sling.has(q)) continue; const d = Math.hypot(dx, dy); if (d < bd) { bd = d; best = q; } }
    while (best) { // each unclaimed piece in reach, nearest first, anchored at its section nearest the rest
      component(has, best, sling); const [x, y] = parse(best); if (!seen.has(best)) { seen.add(best); anchors.push({ rx: x, ry: y, kind: "rest" }); }
      best = null; bd = Infinity;
      for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) { const q = key(c.rx + dx, c.ry + dy); if (!has(q) || main.has(q) || sling.has(q)) continue; const d = Math.hypot(dx, dy); if (d < bd) { bd = d; best = q; } }
    }
  }
  return { main, sling, anchors };
}
// The rows of band b (0 north .. bands-1 south) of the block round cy: [y0, y1].
export function bandRows(cy, b) { const C = CLEAVING_RITE, rows = side(C.half) / C.bands, y0 = cy - C.half + b * rows; return [y0, y0 + rows - 1]; }
// The sling-reached sections of each band round (cx, cy), protected ones left out: [[keys north], [middle], [south]].
function bandCells(save, sling, cx, cy) {
  const C = CLEAVING_RITE, out = [];
  for (let b = 0; b < C.bands; b++) { const [y0, y1] = bandRows(cy, b), list = [];
    for (let y = y0; y <= y1; y++) for (let x = cx - C.half; x <= cx + C.half; x++) { const k = key(x, y); if (sling.has(k) && !protectedSection(save, k)) list.push(k); }
    out.push(list); }
  return out;
}
// The compass word from the Refuge (y grows south): crown-sling.ts compassWord's reading.
export function compassWord(dx, dy) {
  if (!dx && !dy) return "here";
  const k = ((Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) % 8) + 8) % 8;
  return ["E", "SE", "S", "SW", "W", "NW", "N", "NE"][k];
}
// What each option around anchor c cuts: [{ id, bands (those with something to cut), n, cost, cells, here }], empty and repeated
// choices left out (a side band with nothing in it makes "middle and that side" the middle alone, at the middle's price).
function optionsFor(c, cells, here) {
  const C = CLEAVING_RITE, out = [], seen = new Set();
  for (const O of C.options) {
    const bands = O.bands.filter((b) => cells[b].length); if (!bands.length) continue;
    const sig = bands.join(); if (seen.has(sig)) continue; seen.add(sig);
    const list = bands.flatMap((b) => cells[b]), ys = bands.map((b) => bandRows(c.ry, b));
    const inside = !!here && Math.abs(here.rx - c.rx) <= C.half && ys.some(([a, z]) => here.ry >= a && here.ry <= z);
    out.push({ id: O.id, bands, n: list.length, cost: C.bandCost * bands.length, cells: list, here: inside });
  }
  return out;
}
// The landings to choose from: one per anchor on sling ground with something to cut, farthest first, each with its bands' counts
// and its options. `here`: { rx, ry } where she stands. Pure.
export function cleavingChoices(save, here = null, ground = slingGround(save)) {
  const out = [];
  for (const a of ground.anchors) {
    const cells = bandCells(save, ground.sling, a.rx, a.ry), all = cells.flat(); if (!all.length) continue;
    let far = 0; for (const k of all) { const [x, y] = parse(k); far = Math.max(far, Math.hypot(x, y)); }
    const c = { key: key(a.rx, a.ry), rx: a.rx, ry: a.ry, kind: a.kind, dir: compassWord(a.rx, a.ry), dist: Math.round(Math.hypot(a.rx, a.ry)), far: Math.floor(far), counts: cells.map((l) => l.length), n: all.length };
    c.options = optionsFor(c, cells, here); out.push(c);
  }
  out.sort((p, q) => q.far - p.far || q.dist - p.dist || p.rx - q.rx || p.ry - q.ry);
  return out.slice(0, CLEAVING_RITE.list);
}
// The farthest reach (floor of quests.ts farthest) with `cut` removed, without changing anything.
export function reachWithout(save, cut) {
  const drop = new Set(cut); let d = 0;
  for (const k of Object.keys(plain(save?.explored) ? save.explored : {})) { if (drop.has(k) || !save.explored[k]) continue; const i = k.indexOf(","); const h = Math.hypot(Number(k.slice(0, i)), Number(k.slice(i + 1))); if (h > d) d = h; }
  return Math.floor(d);
}
// The confirmation for option `id` round anchor `at` ("rx,ry"): { ok, choice, option, from, to, message } or a refusal. Pure.
export function cleavingPreview(save, at, id, here = null, have = 0) {
  const c = cleavingChoices(save, here).find((q) => q.key === at) || null, o = c?.options.find((q) => q.id === id) || null;
  if (!c || !o) return { ok: false, message: T.gone };
  if (o.here) return { ok: false, message: T.here, choice: c, option: o };
  const from = Math.floor(farthest(save)), to = reachWithout(save, o.cells);
  return { ok: true, choice: c, option: o, from, to, message: T.confirm(c, o, from, to, have) };
}

// ------------------------------------------------------------------------------------------------ the cleave
// `at`: the landing's key; `id`: the option ("middle", "north", "south", "all"); `here`: { rx, ry } where she stands; `viscera`:
// { have(), spend(n) }. Returns { ok, message, changed?, n?, cost?, from?, to? }. One synchronous change; nothing is touched on a refusal.
export function cleave(save, at, id, here, viscera) {
  const C = CLEAVING_RITE, have = held(viscera.have());
  const p = cleavingPreview(save, at, id, here, have); if (!p.ok) return { ok: false, message: p.message };
  const c = p.choice, o = p.option; if (have < o.cost) return { ok: false, message: T.poor(o.cost, have) };
  const cut = new Set(o.cells), before = slingGround(save);
  // the Bestiary keeps what she had reached (bestiary-lore.ts bestiaryReach); read before anything is cut
  const lore = Math.max(Number(save.cleavingRite?.bestiaryReach) || 0, farthest(save));
  // the map: explored, lit Wayglasses and Crown Rests, and what points at them
  for (const k of cut) delete save.explored[k];
  if (plain(save.checkpoints)) for (const k of cut) delete save.checkpoints[k];
  const inCut = (q) => plain(q) && Number.isInteger(q.rx) && Number.isInteger(q.ry) && cut.has(key(q.rx, q.ry));
  if (inCut(save.activeCheckpoint)) { const h = save.checkpoints?.[save.hometowns?.home] || save.checkpoints?.["0,0"]; save.activeCheckpoint = h ? { ...h } : { rx: 0, ry: 0, x: 16, y: 16, name: "Ember Refuge" }; }
  if (plain(save.waystoneWarp) && inCut(save.waystoneWarp.lastWayglass)) save.waystoneWarp.lastWayglass = null;
  if (inCut(save.manualWaypoint) && (save.manualWaypoint.area || "overworld") === "overworld") save.manualWaypoint = null;
  if (Array.isArray(save.mapMarks)) save.mapMarks = save.mapMarks.filter((m) => !inCut(m));
  if (plain(save.towerSight)) for (const k of cut) delete save.towerSight[k];
  if (Array.isArray(save.crownSling?.log)) save.crownSling.log = save.crownSling.log.filter((q) => !(Array.isArray(q?.to) && cut.has(key(q.to[0], q.to[1]))));
  // the record: the spend, the cut's mask, the anchors (those cut go; each piece of sling ground left without one gets a remnant)
  viscera.spend(o.cost);
  const R = ensureCleavingRite(save, true); R.cleaves++; R.bestiaryReach = lore;
  R.cut.push({ at: [c.rx, c.ry], half: C.half, n: cut.size, mask: maskOf(cut, c.rx, c.ry, C.half) }); R.cut = R.cut.slice(-C.cuts);
  R.anchors = R.anchors.filter((a) => !cut.has(key(a.rx, a.ry)));
  const ex = save.explored, left = new Set(), after = slingGround(save), has = (k) => !!ex[k] && KEY.test(k);
  for (const k of [...before.sling].sort()) { // a piece of the sling ground left without an anchor (landing, remnant or Crown Rest) gets a remnant
    if (cut.has(k) || left.has(k) || !has(k) || after.sling.has(k)) continue;
    const piece = component(has, k, new Set()); for (const q of piece) left.add(q);
    let best = null, bd = Infinity; for (const q of piece) { const [x, y] = parse(q), d = Math.hypot(x - c.rx, y - c.ry); if (d < bd || (d === bd && q < best)) { bd = d; best = q; } }
    const [rx, ry] = parse(best); R.anchors.push({ rx, ry, kind: "remnant" });
  }
  R.anchors = R.anchors.slice(-C.anchors);
  const to = Math.floor(farthest(save)); // (this also refreshes quests.js?v=r1576-4ffd8866bdf4's memo on the new count)
  return { ok: true, changed: true, n: cut.size, cost: o.cost, from: p.from, to, message: T.done(cut.size, p.from, to, held(viscera.have())) };
}

// ------------------------------------------------------------------------------------------------ the sling finder
// The nearest Crown Sling she knows of, from `from` ({ rx, ry }): the slings stand on every great tree's crown that has a Crown Rest
// (crown-sling.ts layCrownSling, not a keep's), laid at load and never stored, so the known ones are her lit Crown Rests
// (save.checkpoints, `crown`, not "Keep Rest": Wayglass travel reaches them) and the crowns the sling marked after a landing blown
// off course (save.crownSling.log[].crown: seen from afar, not reached). A tree she has never climbed is not known, and finding one
// would mean building sections, so it is not searched for. Returns { rx, ry, kind: "rest" | "crown", d, dir, bound } or null. Pure.
export function nearestSling(save, from = { rx: 0, ry: 0 }, bound = false) {
  const out = [], cps = plain(save?.checkpoints) ? save.checkpoints : {};
  for (const k of Object.keys(cps)) { const c = cps[k]; if (plain(c) && c.crown === true && c.name !== "Keep Rest" && intIn(c.rx) && intIn(c.ry)) out.push({ rx: c.rx, ry: c.ry, kind: "rest" }); }
  for (const q of Array.isArray(save?.crownSling?.log) ? save.crownSling.log : []) if (Array.isArray(q?.crown) && intIn(q.crown[0]) && intIn(q.crown[1])) out.push({ rx: q.crown[0], ry: q.crown[1], kind: "crown" });
  let best = null, bd = Infinity;
  for (const q of out) { const d = Math.hypot(q.rx - from.rx, q.ry - from.ry); if (d < bd || (d === bd && best && (q.kind === "rest" && best.kind !== "rest" || q.rx < best.rx || (q.rx === best.rx && q.ry < best.ry)))) { bd = d; best = q; } }
  return best ? { ...best, d: Math.round(bd), dir: compassWord(best.rx - from.rx, best.ry - from.ry), bound: !!bound } : null;
}
