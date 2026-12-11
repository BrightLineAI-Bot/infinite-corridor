// The Calcine's outer quests, slice 3: Quest 3, the Pattern Store (docs/machine-homeworld-story.md, Act I). Offered at the Saggars by
// Dorcas or Wick when no other outer quest is open (after the Slip Pits): a walled store out on the reach, its aisles racked with
// plaster moulds for every creature the city remakes, kept by the Mould-Keeper, a long-armed warden who presses wet-clay copies of
// the Wayfarer mid-fight (at most `copies`; each crumbles at the first blow). With the Keeper down the warden's mould can be taken;
// carried back to the Saggars, Dorcas fires a likeness from it at her hearth (save.calcine.likeness; worn, it changes nothing yet:
// the patrols' zones are phase 2's). The seam: one rack holds a mould in the Wayfarer's shape, and nothing has ever set in it.
//
// Pure data and the store's ground (imports only random.ts, machine-homeworld.ts and calcine-slip.js?v=r1242-a632c6ccd7b6's clearing helpers). The save,
// the place, the compass and the Journal's lead are calcine.js?v=r1242-a632c6ccd7b6's; the game's hooks calcine-run.js?v=r1242-a632c6ccd7b6's; the drawings calcine-render.js?v=r1242-a632c6ccd7b6's.
import { hashSeed } from "./random.js?v=r1242-a632c6ccd7b6";
import { MACHINE_HOMEWORLD } from "./machine-homeworld.js?v=r1242-a632c6ccd7b6";
import { clearFormsInto, clearLanes } from "./calcine-slip.js?v=r1242-a632c6ccd7b6";

export const PATTERN_STORE = {
  layout: 1, // the store's layout version (save.calcine.storeLayout pins it per journey)
  // the store's section: on the outer ring this far from the centre (within CALCINE.site.keep), clear of the Seam Wall, nearest the
  // chain's bearing turned by `turn` radians (away from the Tithe Road and the Slip Pits), on ground not yet seen where there is any
  site: { min: 5, max: 11, turn: -2.2 },
  // the Mould-Keeper (monster-pack.ts mouldKeeper): its share of the region's health; its copies (monster-pack.ts clayCopy): at most
  // `copies` standing at once, each with 1 health and this share of the Keeper's damage
  keeper: { hp: 1.2, copies: 3, copyDamage: .3, copyHp: 1 },
  text: {
    offerDorcas: "Dorcas presses her thumb into a lump of clay and looks at the print. \"They keep a mould of everything they remake, out in a store on the reach. Bring me one of a warden's, and I'll fire you a face they'll take for one of their own. Wick knows the store.\"",
    offerWick: "\"There's a store out on the reach,\" Wick says. \"Moulds, racks and racks of them. A warden's mould is in there. Dorcas could fire you a face from it. There's a keeper. It makes copies.\"",
    begun: "The Pattern Store: a walled store on the reach, racked with the moulds the city remakes things from. Take a warden's mould for Dorcas.",
    arrive: "Rack after rack of plaster moulds, every one a creature turned inside out, pale and dry. Something tall walks the middle aisle with wet clay on its hands.",
    keeperFirst: "The Mould-Keeper's long hands are on the warden's mould. Not while it stands.",
    taken: "The warden's mould lifts off its peg, heavy and cold, the inside of a face that belongs to nobody. Take it to Dorcas.",
    takenAlready: "An empty peg where the warden's mould hung.",
    down: "The Mould-Keeper folds down among its racks. The copies slump into wet heaps on the floor and lie still.",
    empty: "One mould on the rack is the shape of a traveller in a cloak, the clasp at the throat, the hood up. The plaster inside is smooth and dry. Nothing has ever set in it.",
    home: "Dorcas turns the mould over in her hands and says nothing for a while. Then she fills it, and sets it in the fire, and you wait together. What comes out is a face of white porcelain and a mantle to go with it. \"There,\" she says. \"Fire passes over a saggar. Let it pass over you.\"",
    done: "The Likeness: a porcelain mask and mantle Dorcas fired from a warden's mould. In Sinter, they might take you for one of their own.",
    dorcasOpen: "\"A warden's mould. Not a beast's. They hang near the middle, where the keeper walks.\"",
    wickOpen: "\"The copies go to bits if you so much as touch them. The keeper doesn't.\"",
    wickHome: "\"Dorcas has the fire up. Give her the mould.\"",
    wickAfter: "\"It's a good face. Nobody's. That's the best kind in there.\"",
  },
  names: { quest: "The Pattern Store", keeper: "The Mould-Keeper", warden: "The warden's mould", empty: "An empty mould", outlet: "The sluice", dorcas: "Dorcas Pyne", sluice: "The slag sluice" },
};
export const STORE_STEPS = ["store", "keeper", "take", "home", "done"];
export const STORE_IDS = { keeper: "calcine:mould-keeper", warden: "calcine:warden-mould", empty: "calcine:empty-mould" };

// ---------------------------------------------------------------- the store's ground (layout 1)
// Inside `region` (the band outside it is the ground as generated): an apron of plate round the edge, then the store's wall (the
// homeworld's own seamed wall, one tile thick, too high to climb) with a doorway three tiles wide in the middle of its north and its
// south side, and inside a court of porcelain racked with moulds (`mouldRack`: single blocked tiles the views draw as plaster
// moulds on pegs) in rows with aisles between, an open middle (the Keeper's floor) and a clear aisle from door to door. Symmetric,
// so it needs no turning.
export const PATTERN_STORE_LAYOUT = {
  1: {
    region: [3, 28], wall: 4, doors: [15, 17], // the wall's ring sits `wall` in; its doorways span x doors[0]..doors[1] on the north and south
    racks: [[6, 7, 12, 7], [19, 7, 25, 7], [6, 10, 12, 10], [19, 10, 25, 10], [6, 21, 12, 21], [19, 21, 25, 21], [6, 24, 12, 24], [19, 24, 25, 24], [6, 13, 6, 18], [25, 13, 25, 18]],
    keeper: { x: 15, y: 15 }, warden: { x: 21, y: 16 }, empty: { x: 9, y: 23 },
  },
};

// The generation step (game.ts sectionTerrainSteps, walkerTerrainSteps): present only on the store's own section once offered.
export function patternStoreStep(save, rx, ry) {
  const c = save?.calcine, p = c?.store; if (!c?.begun || !p || p.rx !== rx || p.ry !== ry) return null;
  return { patternStore: { layout: c.storeLayout || PATTERN_STORE.layout } };
}
const inside = (L, x, y) => x >= L.region[0] && x <= L.region[1] && y >= L.region[0] && y <= L.region[1];
export const inPatternStore = (map, x, y) => { const S = map?.patternStore, L = S && (PATTERN_STORE_LAYOUT[S.layout] || PATTERN_STORE_LAYOUT[1]); return !!L && inside(L, Math.floor(x + .5), Math.floor(y + .5)); };
function storeTile(L, x, y) {
  const a = L.wall, b = 31 - L.wall;
  if (x < a || x > b || y < a || y > b) return "porcelainPlate"; // the apron
  if (x === a || x === b || y === a || y === b) return (y === a || y === b) && x >= L.doors[0] && x <= L.doors[1] ? "porcelainCourt" : "sutureWall";
  for (const [x0, y0, x1, y1] of L.racks) if (x >= x0 && x <= x1 && y >= y0 && y <= y1) return "mouldRack";
  return "porcelainCourt";
}
// Lay the store over a section's generated map (in place). Returns map.patternStore.
export function applyPatternStore(map, seed, rx, ry, step) {
  const L = PATTERN_STORE_LAYOUT[step?.layout] || PATTERN_STORE_LAYOUT[1], T = map.tiles, K = MACHINE_HOMEWORLD, at = (x, y) => T[y * 32 + x];
  clearFormsInto(map, L.region);
  for (let y = L.region[0]; y <= L.region[1]; y++) for (let x = L.region[0]; x <= L.region[1]; x++) {
    const t = at(x, y), kind = storeTile(L, x, y), detail = hashSeed(`${seed}:pattern-store:${rx},${ry}:${x},${y}`) % 997, wall = kind === "sutureWall";
    for (const k of Object.keys(t)) if (k !== "x" && k !== "y") delete t[k];
    Object.assign(t, { kind, landscape: K.id, elev: wall ? K.wall.levels : 0, detail, blocked: wall || kind === "mouldRack" });
    if (wall) t.mhPart = "wall";
    if (kind === "mouldRack") { t.mhPlant = true; t.mhPart = "plant"; }
  }
  clearLanes(map, L.region[0], "porcelainPlate");
  const keep = (o) => !(Number.isFinite(o?.x) && Number.isFinite(o?.y) && inside(L, Math.floor(o.x), Math.floor(o.y)));
  map.objects = (map.objects || []).filter(keep); map.enemySpawns = (map.enemySpawns || []).filter(keep);
  map.patternStore = { v: 1, layout: step?.layout || 1, region: [...L.region], keeper: { ...L.keeper }, warden: { ...L.warden }, empty: { ...L.empty } };
  return map.patternStore;
}
