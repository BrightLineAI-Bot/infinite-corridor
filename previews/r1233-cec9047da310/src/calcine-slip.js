// The Calcine's outer quests, slice 2: Quest 2, the Slip Pits (docs/machine-homeworld-story.md, Act I). Offered at the Saggars by
// Dorcas or Wick once the Tithe Road is done: an open clay quarry out on the reach, its terraces stepping down to meres of thin white
// slip that hold nothing up (a step into one is a death, as deep water is), stirred by the Levigator, a dredging engine whose four
// sluices are its weak points. The engine's fall leaves the slip grey and records the first of the three ways into Sinter's living
// districts, the culvert (save.calcine.ways.culvert; it opens nothing yet).
//
// Pure data and the quarry's ground (imports only random.ts and machine-homeworld.ts). The save, the place's choice, the compass and
// the Journal's lead are calcine.js?v=r1233-cec9047da310's; the game's hooks are calcine-run.js?v=r1233-cec9047da310's; the drawings calcine-render.js?v=r1233-cec9047da310's.
import { hashSeed } from "./random.js?v=r1233-cec9047da310";
import { MACHINE_HOMEWORLD } from "./machine-homeworld.js?v=r1233-cec9047da310";

export const SLIP_PITS = {
  layout: 1, // the quarry's layout version (save.calcine.pitsLayout pins it per journey)
  // the quarry's section: on the outer ring, this far from the centre (within CALCINE.site.keep), clear of the Seam Wall, nearest the
  // chain's bearing turned by `turn` radians (so it lies away from the Tithe Road), on ground not yet seen where there is any
  site: { min: 5, max: 11, turn: 2.2 },
  // the Levigator (monster-pack.ts levigator): its share of the region's health (1: about a Land Crab's at the Calcine's distance); a
  // broken sluice takes `sluiceShare` of its health (never its last point) and stops it for `stagger` seconds
  // the Slip Drag (monster-pack.ts slipDrag reads these): it hauls `pull` tiles a second for `active` seconds within `reach`, and stops
  // at a mere's brink (the meres stay deadly; only a step of the Wayfarer's own goes in). Tim 2026-12-11: "the pull can be softer" (was 2.1)
  levigator: { hp: 1.3, sluiceShare: .15, stagger: 1.6, drag: { pull: 1.4, active: 1.7, reach: 8 } },
  text: {
    offerDorcas: "Dorcas turns a cup in her hands, unfired, her thumbprints still in the rim. \"Everything in Sinter is cast from white slip, run thin as milk in the pits out on the reach. There's an engine there keeps it stirred so it never settles. Spoil it, and what they cast next comes out grey. Wick knows the way. Out by the sluice.\"",
    offerWick: "\"The Slip Pits,\" Wick says. \"Out on the reach. An engine sits in the middle and stirs the white, day and night. Don't step on the white. It looks like you could stand on it. You can't. Out by the sluice, and follow your compass.\"",
    begun: "The Slip Pits: a clay quarry on the reach, where the white slip Sinter is cast from is kept stirred. Foul it.",
    arrive: "Terraces of raw clay step down to meres of milk-white slip. In the middle an engine of paddles and pipes turns the slip over and over, and four sluices feed it.",
    sluice: "The sluice cracks, and the slip behind it slumps grey and goes still. The engine shudders.",
    lastSluice: "The last sluice breaks. The engine's paddles turn in grey mud and pull at nothing.",
    sluiceDone: "A broken sluice, grey to the lip.",
    sluiceIdle: "A sluice of white porcelain, slip pouring through it into the mere below.",
    down: "The Levigator grinds to a stop with its paddles half out of the slip. The meres go grey from the edges in, like milk left out.",
    done: "The Slip Pits run grey. Whatever Sinter casts next will be cast thin. Under the Gate Quarter the culvert that carried the spent slip away runs empty now.",
    dorcasOpen: "\"Mind the white in the pits. It takes a footprint and keeps the rest of you.\"",
    wickOpen: "\"The sluices feed the engine. Break them and it starves.\"",
    dorcasAfter: "\"You've a road into Sinter now. Amos worked the kilns in the old quarter, where the houses are. If they kept anything of him, it'll be there.\"",
    wickAfter: "\"The culvert under the Gate Quarter's dry now. Nobody watches a dry channel.\"",
    death: "The white slip closes over the Wayfarer without a ripple.",
  },
  names: { quest: "The Slip Pits", levigator: "The Levigator", sluice: "Slip sluice", outlet: "The sluice" },
};
export const SLIP_STEPS = ["pits", "levigator", "done"];
export const SLIP_IDS = { levigator: "calcine:levigator", sluice: (i) => `calcine:slip-sluice:${i}` };
export const SLIP_SLUICE_IDS = [0, 1, 2, 3].map((i) => SLIP_IDS.sluice(i));

// ---------------------------------------------------------------- the quarry's ground (layout 1)
// Inside `region` (x0 = y0, x1 = y1; the band outside it, the section's borders and lanes, is the ground as generated): an apron of
// raw clay round the edge, a rim two tiles deep standing two levels high with a ramp one level high in the middle of each side, a
// bench one level high, and the floor at the bottom, where four meres of white slip (`slipMere`, lethal) sit in the corners round a
// cross of clay (`slipClay`) wide enough to fight on. The Levigator's berth is the cross's middle; a sluice stands on the bench's
// edge over each mere. Every climb is one level (a ramp, then the bench), every way down a drop, so no tile is a trap. Symmetric, so
// it needs no turning. Laid over the ground as generated (where no journey has walked: calcine.ts chooses unseen ground).
export const SLIP_PITS_LAYOUT = {
  1: {
    region: [4, 27], rim: 2, bench: 3, ramp: [14, 17], levels: { rim: 2, ramp: 1, bench: 1, floor: 0 },
    meres: [[10, 10, 13, 13], [18, 10, 21, 13], [10, 18, 13, 21], [18, 18, 21, 21]],
    berth: { x: 15, y: 15 },
    sluices: [{ x: 11, y: 9 }, { x: 20, y: 9 }, { x: 11, y: 22 }, { x: 20, y: 22 }],
  },
};
export const HOMEWORLD_PITS_KINDS = { clay: "slipClay", mere: "slipMere" };

// The generation step (game.ts sectionTerrainSteps): present only on the quarry's own section of a chain that has been offered it.
export function slipPitsStep(save, rx, ry) {
  const c = save?.calcine, p = c?.pits; if (!c?.begun || !p || p.rx !== rx || p.ry !== ry) return null;
  return { slipPits: { layout: c.pitsLayout || SLIP_PITS.layout } };
}
const inside = (L, x, y) => x >= L.region[0] && x <= L.region[1] && y >= L.region[0] && y <= L.region[1];
export const inSlipPits = (map, x, y) => { const S = map?.slipPits, L = S && (SLIP_PITS_LAYOUT[S.layout] || SLIP_PITS_LAYOUT[1]); return !!L && inside(L, Math.floor(x + .5), Math.floor(y + .5)); };
// The canonical kind and level of a tile inside the region.
function quarryTile(L, x, y) {
  const [a, b] = L.region, d = Math.min(x - a, b - x, y - a, b - y), V = L.levels;
  if (d === 0) return ["slipClay", V.floor];
  if (d <= L.rim) { const along = x - a === d || b - x === d ? y : x; return ["slipClay", along >= L.ramp[0] && along <= L.ramp[1] ? V.ramp : V.rim]; }
  if (d <= L.rim + L.bench) return ["slipClay", V.bench];
  for (const [x0, y0, x1, y1] of L.meres) if (x >= x0 && x <= x1 && y >= y0 && y <= y1) {
    // a mere's outer corner (the one farthest from the berth, toward the bench) is clay: the meres read rounded
    if (x === (L.berth.x > x1 ? x0 : x1) && y === (L.berth.y > y1 ? y0 : y1)) return ["slipClay", V.floor];
    return ["slipMere", V.floor];
  }
  return ["slipClay", V.floor];
}
// Shared by the Calcine's laid places (the Slip Pits, the Pattern Store): before a square `region` [a, b] is laid over generated
// ground, every form whose footprint or dais reaches into it is taken down whole (its anchor too: no half-drawn dome), flattened to
// plate; after, a lane from each of the section's exits is cleared straight in to the region's edge (`upTo`), level and open.
export function clearFormsInto(map, region) {
  const T = map.tiles, K = MACHINE_HOMEWORLD, at = (x, y) => T[y * 32 + x];
  const plate = (t) => { for (const k of Object.keys(t)) if (k !== "x" && k !== "y" && k !== "detail") delete t[k]; Object.assign(t, { kind: "porcelainPlate", landscape: K.id, elev: 0, blocked: false }); };
  for (const a of T) {
    if (!a.mhForm || !Number.isFinite(a.mhCx)) continue; const reach = (a.mhR || 0) + (a.mhLv || 0) + .75;
    const x0 = Math.max(0, Math.floor(a.mhCx - reach)), x1 = Math.min(31, Math.ceil(a.mhCx + reach)), y0 = Math.max(0, Math.floor(a.mhCy - reach)), y1 = Math.min(31, Math.ceil(a.mhCy + reach));
    if (x1 < region[0] - 1 || x0 > region[1] + 1 || y1 < region[0] - 1 || y0 > region[1] + 1) continue;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const t = at(x, y); if ((t.mhPart === "form" || t.mhPart === "dais") && Math.hypot(x + .5 - a.mhCx, y + .5 - a.mhCy) <= reach) plate(t); }
    plate(a);
  }
}
export function clearLanes(map, upTo, kind) {
  const T = map.tiles, K = MACHINE_HOMEWORLD, at = (x, y) => T[y * 32 + x], ex = map.exits || {};
  for (const side of ["north", "south", "west", "east"]) { const k = ex[side]; if (!Number.isInteger(k) || k < 1 || k > 30) continue;
    for (let d = 1; d < upTo; d++) { const x = side === "west" ? d : side === "east" ? 31 - d : k, y = side === "north" ? d : side === "south" ? 31 - d : k, t = at(x, y);
      if (t.blocked || (t.elev || 0) !== 0 || t.mhPart) { for (const q of Object.keys(t)) if (q !== "x" && q !== "y" && q !== "detail") delete t[q]; Object.assign(t, { kind, landscape: K.id, elev: 0, blocked: false }); } } }
}
// Lay the quarry over a section's generated map (in place). A form whose footprint or dais reaches into the region is taken down
// whole (its anchor too: no half-drawn dome); a lane from each of the section's exits is cleared to the apron; objects and spawns
// inside the region go. Returns map.slipPits.
export function applySlipPits(map, seed, rx, ry, step) {
  const L = SLIP_PITS_LAYOUT[step?.layout] || SLIP_PITS_LAYOUT[1], T = map.tiles, K = MACHINE_HOMEWORLD, at = (x, y) => T[y * 32 + x];
  clearFormsInto(map, L.region);
  for (let y = L.region[0]; y <= L.region[1]; y++) for (let x = L.region[0]; x <= L.region[1]; x++) {
    const t = at(x, y), [kind, elev] = quarryTile(L, x, y), detail = hashSeed(`${seed}:slip-pits:${rx},${ry}:${x},${y}`) % 997;
    for (const k of Object.keys(t)) if (k !== "x" && k !== "y") delete t[k];
    Object.assign(t, { kind, landscape: K.id, elev, detail, blocked: false });
  }
  clearLanes(map, L.region[0], "slipClay");
  const keep = (o) => !(Number.isFinite(o?.x) && Number.isFinite(o?.y) && inside(L, Math.floor(o.x), Math.floor(o.y)));
  map.objects = (map.objects || []).filter(keep); map.enemySpawns = (map.enemySpawns || []).filter(keep);
  map.slipPits = { v: 1, layout: step?.layout || 1, region: [...L.region], berth: { ...L.berth }, sluices: L.sluices.map((q) => ({ ...q })), meres: L.meres.map((m) => [...m]) };
  return map.slipPits;
}
