// Sinter, the Machine Queen's capital (docs/machine-homeworld-story.md Act II; Machine Homeworld phase 3a). Pure: the city's data,
// which district each capital section belongs to, where the three ways in (the gate, the culvert, the roofs) cross into it, and the
// city's ground (applySinter), laid over a capital section only once the journey holds a way in.
//
// The capital's footprint (machine-homeworld.ts capitalFootprint) splits by distance from its centre and by angle from the chain's
// bearing (calcine.ts: toward the Tithe Road, so the Gate Quarter faces the Calcine): the Great Kiln at the heart (shut until the
// Mitre Seal: the next slice), three inner districts and three outer ones. The Saggars' section stays as it was (walled).
//
// A district section is a grid of blocks (house roofs a level or two up, climbed by a silver rung) cut by byways, and the highways
// from each side's lane to a small plaza in the middle. Its sides toward anything that is not a walkable district (the Seam Wall's
// inner face, the Great Kiln, the Saggars' vaults) are walled two tiles deep. Its patrols walk round blocks on fixed loops
// (`map.sinter.patrols`). Nothing here is stated: the streets are white, the roofs silver, and the red runs down the highways.
import { hashSeed } from "./random.js?v=r1236-867842809c1f";
import { MACHINE_HOMEWORLD, homeworldCentre, homeworldDistance, homeworldZone, wallSides } from "./machine-homeworld.js?v=r1236-867842809c1f";

export const SINTER = {
  layout: 1, // the city's layout version (save.calcine.sinter.layout pins it per journey)
  rings: { kiln: 1.6, inner: 3.4 }, // a section's middle this far from the centre: under `kiln` the Great Kiln; under `inner` the inner districts
  // By angle from the chain's bearing: [-60°, 60°), [60°, 180°], (-180°, -60°).
  sectors: { outer: ["gate", "throwing", "market"], inner: ["blank", "kept", "assay"] },
  walkable: ["gate", "throwing", "market", "kept", "blank", "assay"], // the order the underways run in
  // Each district's streets: highway half-width `road`; block sides `block` [min, max]; byways `alley` wide; a cell is a block `fill` of
  // the time; roofs `roof` levels up (1: no rung needed); up to `bridges` roof bridges over byways; `patrols` loops (at most 8 actors a
  // section with the checkpoint's posts); `watch`: the patrols' near circle, sight and half-cone (degrees) before the Likeness.
  districts: {
    gate: { name: "The Gate Quarter", road: 2, block: [4, 6], alley: 2, fill: .8, roof: 2, bridges: 2, patrols: 4, watch: { near: 2, sight: 7, cone: 42 } },
    throwing: { name: "The Throwing Streets", road: 1, block: [3, 5], alley: 1, fill: .9, roof: 2, bridges: 3, patrols: 3, watch: { near: 1.6, sight: 5.5, cone: 40 } },
    market: { name: "The Glaze Market", road: 1, block: [4, 6], alley: 2, fill: .75, roof: 2, bridges: 1, patrols: 3, plaza: [9, 22], stalls: .6, watch: { near: 2, sight: 7, cone: 44 } },
    kept: { name: "The Kept Streets", road: 1, block: [3, 4], alley: 1, fill: .95, roof: 1, bridges: 0, patrols: 3, watch: { near: 1.8, sight: 6, cone: 40 } },
    blank: { name: "The Blank Row", road: 1, block: [4, 6], alley: 2, fill: .8, roof: 2, bridges: 2, patrols: 2, figures: 9, watch: { near: 1.8, sight: 6.5, cone: 40 } },
    assay: { name: "The Assay", road: 1, block: [5, 7], alley: 2, fill: .85, roof: 2, bridges: 2, patrols: 4, watch: { near: 1.8, sight: 7, cone: 30 } },
  },
  wall: 2, // the walled sides' depth
  mitre: { form: "bishop", r: 1.7, h: 9.5 }, // the White Mitre on the skyline over a side that faces the Great Kiln
  // The three ways in. Each crosses into a Gate Quarter section on the city's rim: the gate and the culvert from a Seam Wall section
  // outside it (nearest the chain's bearing turned by `turn`), the roofs from the Signal Pylons' tall crown down the line.
  ways: { gate: { turn: 0 }, culvert: { turn: -.7 }, roofs: { turn: .7 } },
  patrol: "lamplighter", // the patrols' kind (the Saggars' yard's lamps: calcine.ts CALCINE.sneak)
  // The gate's checkpoint: `posts` stationary watchers `inset` tiles in from the gate and `apart` to either side, facing each other
  // across the way in. While the Likeness is worn they let the Wayfarer by (docs/machine-homeworld-story.md Quest 6's reward); without
  // it the pass opens only the outer gate, and the way on past them is the Wayfarer's to find.
  checkpoint: { posts: 2, inset: 5, apart: 3, watch: { near: 2.2, sight: 7, cone: 50 } },
  // A district's alarm: raised a level (to `max`) when a patrol spots the Wayfarer; while any roused watcher still sees them (within
  // `sight`, on its own level or below, a clear line) it holds; after each `ebb` s unseen it falls a level. While it is up, reinforcements
  // rise out of the ground one every `every` s, `dist` tiles from the Wayfarer, up to `reinforce[level]` alive (times `fouled` once the
  // slip runs grey: the Slip Pits; never over machine-thralls.ts THRALL.spawner.cap). Before the Signal Pylons are done every
  // district's bells ring together; after, only the district's own. `check`: seconds between the watch's checks (staggered per watcher).
  alarm: { max: 3, ebb: 12, sight: 7, reinforce: [0, 2, 4, 6], fouled: .5, every: 5, dist: [6, 10], check: .2, kinds: ["ashenHound", "coilStalker", "ashling", "glassMite"] },
  figures: { slot: 90 }, // the Blank Row: the figure that moves has moved again after this many seconds of play
  text: {
    sealedKiln: "The heat off the Great Kiln stands like a wall. Nothing goes in that way without the Mitre's seal.",
    sealedVaults: "The cooling vaults close the street. The Saggars are behind them, and their only door is the sluice.",
    sealedRim: "The Seam Wall's inner face, white and seamless. The way out is the way you came in.",
    gateOut: "The Kiln Pass: a gate in the Seam Wall where the road runs in under a white arch. The pass Dorcas will want you to carry opens it.",
    gateShut: "The Kiln Pass is shut. A gate pass from the tollhouse on the Kiln Road would open it.",
    culvertOut: "A culvert mouth at the wall's foot, its channel grey with spent slip. It runs in under the Gate Quarter.",
    culvertShut: "A culvert at the wall's foot, running white and fast. Nothing could walk it while the Slip Pits feed it.",
    gateIn: "The pass is looked at, turned over, given back. The arch lets you in under the wall, into the Gate Quarter.",
    gateInMasked: "The checkpoint's lamps pass over the Likeness and away. You walk in under the arch as one of the city's own.",
    culvertIn: "You go in along the culvert, ankle-deep in grey slip, and come up through a grate into a Gate Quarter byway.",
    roofsIn: "You go hand over hand down the line in the dark and drop onto a silver roof above the Gate Quarter.",
    first: "Sinter. White streets under white roofs, and red running down the middle of every highway like a vein. Somewhere in here is the old quarter, where the houses are.",
    out: "Back out the way you came, into the Calcine.",
    roofsOut: "You climb the line back up to the tall crown, out over the Seam Wall.",
    spotted: "A lamp swings round and stops on you. Bells begin, somewhere close.",
    spottedCity: "A lamp finds you. Bells begin all over the city, one after another.",
    calm: "The bells stop, one by one. The streets go back to walking their beats.",
    underway: "A low door in a wall, marked with a thumbprint in old glaze. The Unfinished keep these ways open between the districts.",
    underwayShut: "A low door in a wall, bricked from the other side.",
    underwayGo: "You go down through the Unfinished's underway, along a passage of old saggars, and come up in another district.",
    figure: "A faceless figure in a muted green cloak, a bronze clasp at the throat. It does not move.",
    figureMoved: "A faceless figure in a muted green cloak, a bronze clasp at the throat. It was not standing here before.",
    quiet: "Wick looks you up and down. \"Nobody rang a bell for you. You walk like one of us now.\"",
    dorcasIn: "Dorcas doesn't look up from the clay. \"You've been in. I can smell the glaze on you. Find the old quarter. The houses with the low roofs.\"",
    record: "Into Sinter",
  },
  names: { city: "Sinter", gate: "The Kiln Pass", culvert: "The culvert", roofs: "The line to Sinter", underway: "An underway door", figure: "A figure in green", kept: "The Kept Streets", out: "The way out" },
};
export const SINTER_DISTRICTS = Object.keys(SINTER.districts);
const TAU = Math.PI * 2, wrap = (a) => ((a % TAU) + TAU * 1.5) % TAU - Math.PI;
const isCell = (p, rx, ry) => !!p && p.rx === rx && p.ry === ry;
const bearingOf = (seed, rx, ry) => { const c = homeworldCentre(seed); return Math.atan2(ry - c.ry, rx - c.rx); };
// A section's district: "gate" .. "assay", "kiln" (the Great Kiln), "saggars", or null (not the capital). Pure.
export function sinterDistrict(seed, bearing, rx, ry, saggars = null) {
  if (homeworldZone(seed, rx, ry) !== "capital") return null;
  if (isCell(saggars, rx, ry)) return "saggars";
  const d = homeworldDistance(seed, rx + .5, ry + .5), R = SINTER.rings; if (d < R.kiln) return "kiln";
  const a = wrap(bearingOf(seed, rx, ry) - (Number(bearing) || 0)), k = a >= -Math.PI / 3 && a < Math.PI / 3 ? 0 : a >= Math.PI / 3 ? 1 : 2;
  return SINTER.sectors[d < R.inner ? "inner" : "outer"][k];
}
export const walkableDistrict = (d) => SINTER.walkable.includes(d);
const SIDES = [["north", 0, -1], ["south", 0, 1], ["west", -1, 0], ["east", 1, 0]];
export const OPPOSITE = { north: "south", south: "north", west: "east", east: "west" };
// Which sides of a district section lead on into another walkable district (the rest are walled). Pure.
export function sinterOpenSides(seed, bearing, rx, ry, saggars = null) {
  const out = {}; for (const [side, dx, dy] of SIDES) out[side] = walkableDistrict(sinterDistrict(seed, bearing, rx + dx, ry + dy, saggars)); return out;
}

// ---------------------------------------------------------------- the ways in (pure; chosen once, then pinned)
const angleGap = (a, b) => Math.abs(wrap(a - b));
// One way's crossing: { outer: { rx, ry } (the Seam Wall section, or for the roofs the Signal Pylons' section), inner: { rx, ry } (the
// Gate Quarter section it lands in), side (the inner section's side the way comes in by) }. `taken`: sections already used (the
// sluice's wall section, the other ways' sections). Null when nothing fits.
export function chooseSinterEntry(seed, bearing, way, { taken = [], saggars = null, pylons = null } = {}) {
  const W = SINTER.ways[way]; if (!W) return null; const c = homeworldCentre(seed), R = Math.ceil(MACHINE_HOMEWORLD.place.capital) + 2;
  const a = (Number(bearing) || 0) + W.turn, used = (p) => taken.some((q) => isCell(q, p.rx, p.ry)), gq = (x, y) => sinterDistrict(seed, bearing, x, y, saggars) === "gate";
  const rim = [];
  for (let y = c.ry - R; y <= c.ry + R; y++) for (let x = c.rx - R; x <= c.rx + R; x++) {
    if (!gq(x, y)) continue;
    for (const [side, dx, dy] of SIDES) { const ox = x + dx, oy = y + dy, w = wallSides(seed, ox, oy); if (!w || !w[OPPOSITE[side]]) continue; rim.push({ inner: { rx: x, ry: y }, outer: { rx: ox, ry: oy }, side }); break; }
  }
  const h = (p) => hashSeed(`${seed}:sinter:entry:${way}:${p.inner.rx},${p.inner.ry}`) % 9973;
  rim.sort((p, q) => (angleGap(bearingOf(seed, p.inner.rx, p.inner.ry), a) - angleGap(bearingOf(seed, q.inner.rx, q.inner.ry), a)) || h(p) - h(q));
  const pick = rim.find((p) => !used(p.inner) && (way === "roofs" || !used(p.outer))) || null; if (!pick) return null;
  return way === "roofs" ? (pylons ? { outer: { rx: pylons.rx, ry: pylons.ry }, inner: pick.inner, side: pick.side } : null) : pick;
}
// The section each district's underway door stands in (the Unfinished's shortcut doors), by the seed. Pure.
export function underwaySection(seed, bearing, district, saggars = null) {
  const c = homeworldCentre(seed), R = Math.ceil(MACHINE_HOMEWORLD.place.capital) + 1; let best = null, bh = Infinity;
  for (let y = c.ry - R; y <= c.ry + R; y++) for (let x = c.rx - R; x <= c.rx + R; x++) {
    if (sinterDistrict(seed, bearing, x, y, saggars) !== district) continue; const h = hashSeed(`${seed}:sinter:underway:${district}:${x},${y}`) % 99991; if (h < bh) { bh = h; best = { rx: x, ry: y }; }
  }
  return best;
}

// ---------------------------------------------------------------- the ground
// The generation step (game.ts sectionTerrainSteps and walkerTerrainSteps): present only on a walkable district's section, once the
// journey holds a way in, and never on capital ground a journey saw before the homeworld (pinned old ground stays as it was).
export function sinterStep(save, rx, ry) {
  const c = save?.calcine, s = c?.sinter; if (!c?.begun || !s?.layout || !(c.ways?.gate || c.ways?.culvert || c.ways?.roofs)) return null;
  if (!walkableDistrict(sinterDistrict(save.seed, c.bearing, rx, ry, c.saggars))) return null;
  const a = save.atlas?.[`${rx},${ry}`]; if (a && (a.landscapeVersion || 0) < MACHINE_HOMEWORLD.version) return null;
  return { sinter: { layout: s.layout, bearing: c.bearing, saggars: c.saggars ? { rx: c.saggars.rx, ry: c.saggars.ry } : null } };
}
const W = 32, idx = (x, y) => y * W + x, N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
// Reached by the movement rules (a step a level up at most, a drop of a level at most) from `from`, over walkable tiles. Bounded: one
// pass of the section.
function reach(kind, elev, from) {
  const go = new Uint8Array(1024), q = new Int16Array(1024); let n = 0; if (!walk(kind[from])) return go; go[from] = 1; q[n++] = from;
  for (let h = 0; h < n; h++) { const i = q[h], x = i % W, y = (i - x) / W;
    for (const [dx, dy] of N4) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= W) continue; const j = idx(nx, ny); if (go[j] || !walk(kind[j]) || Math.abs(elev[j] - elev[i]) > 1) continue; go[j] = 1; q[n++] = j; } }
  return go;
}
const BLOCKED = new Set(["sutureWall"]), walk = (k) => !!k && !BLOCKED.has(k);
const ROOF = { 2: "silverPlate", 1: "porcelainTerrace" };
// Lay a district over a capital section's generated map (in place). Every tile is laid afresh; objects and spawns are cleared (the
// patrols, ways, doors and figures are laid at load: sinter-run.ts). Returns map.sinter.
export function applySinter(map, seed, rx, ry, step) {
  const bearing = step?.bearing, saggars = step?.saggars || null, district = sinterDistrict(seed, bearing, rx, ry, saggars), D = SINTER.districts[district];
  if (!D) return null;
  const R = (k) => hashSeed(`${seed}:sinter:${step?.layout || 1}:${rx},${ry}:${k}`), roofKind = ROOF[D.roof] || ROOF[2];
  const kind = new Array(1024).fill("porcelainPlate"), elev = new Uint8Array(1024), open = sinterOpenSides(seed, bearing, rx, ry, saggars);
  // blocks: a grid of cells cut by byways
  const segs = (axis) => { const out = []; let pos = 2, i = 0; while (pos <= 28) { const len = D.block[0] + R(`${axis}${i++}`) % (D.block[1] - D.block[0] + 1), end = Math.min(29, pos + len - 1); if (end - pos >= 1) out.push([pos, end]); pos = end + 1 + D.alley; } return out; };
  const xs = segs("x"), ys = segs("y"), P = D.plaza;
  for (let j = 0; j < ys.length; j++) for (let i = 0; i < xs.length; i++) {
    const [x0, x1] = xs[i], [y0, y1] = ys[j];
    if (P && x1 >= P[0] && x0 <= P[1] && y1 >= P[0] && y0 <= P[1]) continue; // the market's square stays open
    if (R(`cell${i},${j}`) % 1000 >= D.fill * 1000) continue;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { kind[idx(x, y)] = roofKind; elev[idx(x, y)] = D.roof; }
  }
  if (P) for (let y = P[0] + 1; y < P[1]; y += 3) for (let x = P[0] + 1; x < P[1] - 1; x += 4) if (R(`stall${x},${y}`) % 1000 < D.stalls * 1000) for (const dx of [0, 1]) { kind[idx(x + dx, y)] = ROOF[1]; elev[idx(x + dx, y)] = 1; } // stalls under awnings
  // the highways: from each open side's lane to the middle, red down the middle
  const ex = map.exits || {}, h = D.road, road = (x, y) => { if (x < 0 || y < 0 || x >= W || y >= W) return; kind[idx(x, y)] = "porcelainCourt"; elev[idx(x, y)] = 0; };
  for (let y = 16 - h - 1; y <= 16 + h + 1; y++) for (let x = 16 - h - 1; x <= 16 + h + 1; x++) road(x, y); // the plaza
  for (const [side] of SIDES) {
    if (!open[side]) continue; const k = Number.isInteger(ex[side]) ? ex[side] : 16;
    if (side === "north" || side === "south") { const [a, b] = side === "north" ? [0, 16] : [16, 31]; for (let y = a; y <= b; y++) for (let x = k - h; x <= k + h; x++) road(x, y); for (let x = Math.min(k, 16) - h; x <= Math.max(k, 16) + h; x++) for (let y = 16 - h; y <= 16 + h; y++) road(x, y); for (let y = a; y <= b; y++) kind[idx(k, y)] = "sinewVein"; }
    else { const [a, b] = side === "west" ? [0, 16] : [16, 31]; for (let x = a; x <= b; x++) for (let y = k - h; y <= k + h; y++) road(x, y); for (let y = Math.min(k, 16) - h; y <= Math.max(k, 16) + h; y++) for (let x = 16 - h; x <= 16 + h; x++) road(x, y); for (let x = a; x <= b; x++) kind[idx(x, k)] = "sinewVein"; }
  }
  // the walled sides
  const Wd = SINTER.wall, walled = (x, y) => (!open.north && y < Wd) || (!open.south && y > 31 - Wd) || (!open.west && x < Wd) || (!open.east && x > 31 - Wd);
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) if (walled(x, y)) { kind[idx(x, y)] = "sutureWall"; elev[idx(x, y)] = MACHINE_HOMEWORLD.wall.levels; }
  // the roofs: each run of roof a rung up from the street (one more on a long run); a run too small to stand on is street again
  const comps = () => { const id = new Int16Array(1024).fill(-1), list = []; for (let s = 0; s < 1024; s++) { if (kind[s] !== roofKind || elev[s] !== D.roof || id[s] >= 0) continue; const tiles = [s]; id[s] = list.length;
      for (let hd = 0; hd < tiles.length; hd++) { const i = tiles[hd], x = i % W, y = (i - x) / W; for (const [dx, dy] of N4) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= W) continue; const j = idx(nx, ny); if (id[j] < 0 && kind[j] === roofKind && elev[j] === D.roof) { id[j] = list.length; tiles.push(j); } } }
      list.push(tiles); } return { id, list }; };
  const street = (j) => walk(kind[j]) && elev[j] === 0;
  const nbr = (i, f) => { const x = i % W, y = (i - x) / W; let n = 0; for (const [dx, dy] of N4) { const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < W && ny < W && f(idx(nx, ny))) n++; } return n; };
  { const { list } = comps();
    list.forEach((tiles, ci) => {
      if (tiles.length < 4) { for (const i of tiles) { kind[i] = "porcelainPlate"; elev[i] = 0; } return; }
      if (D.roof < 2) return;
      const own = new Set(tiles), cand = tiles.filter((i) => nbr(i, street) > 0 && nbr(i, (j) => own.has(j)) > 0).sort((p, q) => (R(`rung${ci}:${p}`) % 997) - (R(`rung${ci}:${q}`) % 997));
      const rungs = []; for (const i of cand) { if (rungs.length >= (tiles.length > 30 ? 2 : 1)) break; if (rungs.some((r) => Math.hypot(r % W - i % W, ((r - r % W) - (i - i % W)) / W) < 4)) continue; rungs.push(i); }
      for (const i of rungs) { kind[i] = "silverRung"; elev[i] = 1; }
    }); }
  const all = () => { let n = 0; for (let i = 0; i < 1024; i++) if (walk(kind[i])) n++; return n; };
  const anchor = () => { for (let i = 0; i < 1024; i++) if (street(i)) return i; return -1; };
  const whole = () => { const a = anchor(); if (a < 0) return false; const go = reach(kind, elev, a); let n = 0; for (let i = 0; i < 1024; i++) if (go[i]) n++; return n === all(); };
  // roof bridges over byways, kept only where every street still joins up
  if (D.roof >= 2 && D.bridges > 0) {
    const { id } = comps(), cand = [];
    for (let y = 1; y < 31; y++) for (let x = 1; x < 31; x++) { const i = idx(x, y); if (kind[i] !== "porcelainPlate" || elev[i]) continue;
      const pair = (a, b) => id[a] >= 0 && id[b] >= 0 && id[a] !== id[b]; if (pair(idx(x - 1, y), idx(x + 1, y)) || pair(idx(x, y - 1), idx(x, y + 1))) cand.push(i); }
    cand.sort((p, q) => (R(`bridge${p}`) % 997) - (R(`bridge${q}`) % 997));
    let made = 0; for (const i of cand.slice(0, 12)) { if (made >= D.bridges) break; kind[i] = roofKind; elev[i] = D.roof; if (whole()) made++; else { kind[i] = "porcelainPlate"; elev[i] = 0; } }
  }
  // anything walkable cut off (a run with no rung) becomes street again
  { const a = anchor(), go = a >= 0 ? reach(kind, elev, a) : new Uint8Array(1024); for (let i = 0; i < 1024; i++) if (walk(kind[i]) && !go[i] && elev[i] > 0) { kind[i] = "porcelainPlate"; elev[i] = 0; } }
  // the patrols' loops: round a block on the street, corner to corner
  const loops = [];
  { const { list } = comps(), boxes = list.map((tiles, ci) => { let x0 = 99, y0 = 99, x1 = -1, y1 = -1; for (const i of tiles) { const x = i % W, y = (i - x) / W; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return { x0: x0 - 1, y0: y0 - 1, x1: x1 + 1, y1: y1 + 1, h: R(`loop${ci}`) % 997 }; });
    if (P) boxes.push({ x0: P[0], y0: P[0], x1: P[1], y1: P[1], h: -1 });
    const ring = (b) => { if (b.x0 < 1 || b.y0 < 1 || b.x1 > 30 || b.y1 > 30) return false; for (let x = b.x0; x <= b.x1; x++) if (!street(idx(x, b.y0)) || !street(idx(x, b.y1))) return false; for (let y = b.y0; y <= b.y1; y++) if (!street(idx(b.x0, y)) || !street(idx(b.x1, y))) return false; return true; };
    boxes.sort((p, q) => p.h - q.h);
    for (const b of boxes) { if (loops.length >= D.patrols) break; if (!ring(b)) continue; loops.push([{ x: b.x0, y: b.y0 }, { x: b.x1, y: b.y0 }, { x: b.x1, y: b.y1 }, { x: b.x0, y: b.y1 }]); }
    if (!loops.length) loops.push([{ x: 16 - h - 1, y: 16 - h - 1 }, { x: 16 + h + 1, y: 16 - h - 1 }, { x: 16 + h + 1, y: 16 + h + 1 }, { x: 16 - h - 1, y: 16 + h + 1 }]); // round the plaza
  }
  // the Blank Row's figures: on the street against the houses, along the highways
  const figures = [];
  if (D.figures) { const cand = []; for (let y = 2; y < 30; y++) for (let x = 2; x < 30; x++) { const i = idx(x, y); if (kind[i] === "porcelainCourt" && nbr(i, (j) => elev[j] > 0 && walk(kind[j])) > 0) cand.push(i); }
    cand.sort((p, q) => (R(`fig${p}`) % 997) - (R(`fig${q}`) % 997));
    for (const i of cand) { if (figures.length >= D.figures) break; const x = i % W, y = (i - x) / W; if (figures.some((f) => Math.hypot(f.x - x, f.y - y) < 3)) continue; figures.push({ x, y }); } }
  // write the tiles
  const T = map.tiles, K = MACHINE_HOMEWORLD; let sky = false;
  const kilnSide = SIDES.find(([side, dx, dy]) => !open[side] && sinterDistrict(seed, bearing, rx + dx, ry + dy, saggars) === "kiln")?.[0] || null;
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const i = idx(x, y), t = T[i], k = kind[i], detail = hashSeed(`${seed}:sinter:${rx},${ry}:${x},${y}`) % 997;
    for (const key of Object.keys(t)) if (key !== "x" && key !== "y") delete t[key];
    Object.assign(t, { kind: k, landscape: K.id, elev: elev[i], detail, blocked: k === "sutureWall" });
    if (k === "sutureWall") t.mhPart = "wall";
    if (!sky && kilnSide && k === "sutureWall" && ((kilnSide === "north" && y === 0 && x === 16) || (kilnSide === "south" && y === 31 && x === 16) || (kilnSide === "west" && x === 0 && y === 16) || (kilnSide === "east" && x === 31 && y === 16))) { t.mhSky = { side: kilnSide, form: SINTER.mitre.form, r: SINTER.mitre.r, h: SINTER.mitre.h, seed: hashSeed(`${seed}:sinter:mitre`) % 9973 }; sky = true; }
  }
  map.objects = []; map.enemySpawns = []; map.watcherPlaced = true; // no Watcher's shrine ruin is laid over the streets (watcher.ts)
  map.sinter = { v: 1, layout: step?.layout || 1, district, roof: D.roof, open, patrols: loops, figures };
  return map.sinter;
}
