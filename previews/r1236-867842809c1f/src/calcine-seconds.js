// The Calcine's outer quests, slice 5: Quest 5, the Seconds (docs/machine-homeworld-story.md, Act I). Offered at the Saggars by Dorcas
// or Wick once the Tithe Road is done (the outer quests come in any order; several may be open): a walled vault out on the reach,
// shelved like a reliquary with flawed ware. When the city fires one of the Unfinished and it comes out wrong, the part that fired
// true is broken off and kept here: seconds. Three of them belong to Wick's people. The vault is kept by the Finisher, a lieutenant
// who finishes half-made thralls in the middle of a fight: its brush glazes one, and a glazed thrall stands up harder (more health,
// a heavier blow). Break the half-made ones before the glaze takes. Take the three seconds, bring the Finisher down, and carry the
// seconds back to Wick at the Saggars: the Unfinished become allies (save.calcine.allies: recorded; in Sinter they will open the
// underways and in the Mitre hold a floor, both phase 2's).
//
// The story names a crossing (a dungeon) for it; built, it is a walled vault on one overworld section, as the other outer quests
// are, so it is laid by the section's own generation step and pinned with its layout.
//
// Pure data and the vault's ground (imports only random.ts, machine-homeworld.ts and calcine-slip.js?v=r1236-867842809c1f's clearing helpers). The save,
// the place, the compass and the Journal's lead are calcine.js?v=r1236-867842809c1f's; the game's hooks calcine-run.js?v=r1236-867842809c1f's; the drawings calcine-render.js?v=r1236-867842809c1f's.
import { hashSeed } from "./random.js?v=r1236-867842809c1f";
import { MACHINE_HOMEWORLD } from "./machine-homeworld.js?v=r1236-867842809c1f";
import { clearFormsInto, clearLanes } from "./calcine-slip.js?v=r1236-867842809c1f";

export const THE_SECONDS = {
  layout: 1, // the vault's layout version (save.calcine.secondsLayout pins it per journey)
  // the vault's section: on the outer ring this far from the centre (within CALCINE.site.keep), clear of the Seam Wall, nearest the
  // chain's bearing turned by `turn` radians (away from the chain's other places), on ground not yet seen where there is any
  site: { min: 5, max: 11, turn: 1.1 },
  // the Finisher (monster-pack.ts finisher): its share of the region's health. Its half-made thralls (monster-pack.ts halfThrall):
  // `halves` laid with it (never more), each with `halfHp` of the Finisher's health and `halfDamage` of its damage; glazed (its
  // Finish move), a thrall's health and damage are multiplied by `glazeHp` and `glazeDamage` and it is healed to full.
  finisher: { hp: 1.2, halves: 4, halfHp: .06, halfDamage: .35, glazeHp: 3, glazeDamage: 1.5 },
  text: {
    offerDorcas: "Dorcas nods toward Wick without looking up from the wheel. \"Ask him what they kept of his people. Not the half they threw out. The half that fired true. They've a vault for it out on the reach, shelved like crockery.\"",
    offerWick: "Wick turns his white hand over. \"When they fire one of us and it comes out wrong, they break off what came out right and keep it. Seconds, they call them. There's a vault on the reach. I'd like them back. A finisher keeps it.\"",
    begun: "The Seconds: a vault on the reach where the city keeps what fired true of the Unfinished. Bring the seconds back to Wick.",
    arrive: "Shelf on shelf of flawed ware, cups and hands and faces, each with one good part kept in white cloth. Half-made thralls stand among the shelves, waiting to be finished. Something in a glazer's apron moves between them with a brush.",
    seconds: [
      "A child's hand of porcelain, every finger whole. It fired true. You wrap it and take it.",
      "Half a face, the left half, smooth and kind. The label on its cloth is in a hand you cannot read. You take it.",
      "A small lamp of the kind the runners carry, its glass unbroken. You take it.",
    ],
    secondDone: "That shelf is empty now.",
    glazed: "The Finisher draws its brush down a half-made thrall and the glaze takes. It straightens, white and hard.",
    down: "The Finisher sets down its brush and does not pick it up again. The half-made thralls stop where they stand, and the glaze on them crazes over.",
    allTaken: "You have all three seconds. The Finisher still walks the vault.",
    home: "Wick takes the seconds one at a time and lays them on the cloth by the hearth: the hand, the half face, the lamp. He doesn't say anything for a while. Then: \"The ones who come back for these will know where the doors are. The underways. We'll hold them open for you.\"",
    record: "The Seconds: what fired true of the Unfinished, back in the Saggars. In Sinter they will open the underways for you, and in the Mitre hold a floor.",
    dorcasOpen: "\"Break the ones it hasn't glazed yet. Once the glaze takes, they don't break easy.\"",
    wickOpen: "\"It finishes them while you fight it. Don't let it. A half-made thrall goes to bits. A finished one doesn't.\"",
    dorcasHome: "\"Those are Wick's. Give them to him, not me.\"",
    dorcasAfter: "\"Wick sat up all night with them. I didn't ask. Some things you leave a person room for.\"",
    wickAfter: "\"The lamp was my sister's. She isn't here. But it is.\"",
  },
  names: { quest: "The Seconds", finisher: "The Finisher", half: "Half-made thrall", seconds: ["A child's hand", "Half a face", "A runner's lamp"], outlet: "The sluice", wick: "Wick", sluice: "The slag sluice" },
};
export const SECONDS_STEPS = ["vault", "finisher", "home", "done"];
export const SECONDS_IDS = { finisher: "calcine:finisher", half: (i) => `calcine:half-thrall:${i}`, second: (i) => `calcine:second:${i}` };
export const SECONDS_ITEM_IDS = [0, 1, 2].map(SECONDS_IDS.second);

// ---------------------------------------------------------------- the vault's ground (layout 1)
// Inside `region` (the band outside it is the ground as generated): an apron of plate round the edge, then the vault's wall (the
// homeworld's own seamed wall, one tile thick, too high to climb) with one doorway three tiles wide in the middle of its south side,
// and inside a court of porcelain lined with shelves of flawed ware (`secondsShelf`: single blocked tiles the views draw as shelves of
// cups, hands and faces), an open middle (the Finisher's floor), the three seconds on their shelves' ends and the half-made thralls.
export const SECONDS_LAYOUT = {
  1: {
    region: [3, 28], wall: 4, door: [15, 17], // the wall's ring sits `wall` in; its doorway spans x door[0]..door[1] on the south
    shelves: [[6, 6, 13, 6], [18, 6, 25, 6], [6, 9, 6, 14], [25, 9, 25, 14], [6, 17, 6, 22], [25, 17, 25, 22], [9, 10, 12, 10], [19, 10, 22, 10], [9, 21, 12, 21], [19, 21, 22, 21]],
    finisher: { x: 15, y: 13 },
    seconds: [{ x: 7, y: 7 }, { x: 24, y: 7 }, { x: 16, y: 5 }],
    halves: [{ x: 11, y: 15 }, { x: 20, y: 15 }, { x: 12, y: 19 }, { x: 19, y: 19 }],
  },
};

// The generation step (game.ts sectionTerrainSteps, walkerTerrainSteps): present only on the vault's own section once offered.
export function secondsVaultStep(save, rx, ry) {
  const c = save?.calcine, p = c?.seconds; if (!c?.begun || !p || p.rx !== rx || p.ry !== ry) return null;
  return { secondsVault: { layout: c.secondsLayout || THE_SECONDS.layout } };
}
const inside = (L, x, y) => x >= L.region[0] && x <= L.region[1] && y >= L.region[0] && y <= L.region[1];
export const inSecondsVault = (map, x, y) => { const S = map?.secondsVault, L = S && (SECONDS_LAYOUT[S.layout] || SECONDS_LAYOUT[1]); return !!L && inside(L, Math.floor(x + .5), Math.floor(y + .5)); };
function vaultTile(L, x, y) {
  const a = L.wall, b = 31 - L.wall;
  if (x < a || x > b || y < a || y > b) return "porcelainPlate"; // the apron
  if (x === a || x === b || y === a || y === b) return y === b && x >= L.door[0] && x <= L.door[1] ? "porcelainCourt" : "sutureWall";
  for (const [x0, y0, x1, y1] of L.shelves) if (x >= x0 && x <= x1 && y >= y0 && y <= y1) return "secondsShelf";
  return "porcelainCourt";
}
// Lay the vault over a section's generated map (in place). Returns map.secondsVault.
export function applySecondsVault(map, seed, rx, ry, step) {
  const L = SECONDS_LAYOUT[step?.layout] || SECONDS_LAYOUT[1], T = map.tiles, K = MACHINE_HOMEWORLD, at = (x, y) => T[y * 32 + x];
  clearFormsInto(map, L.region);
  for (let y = L.region[0]; y <= L.region[1]; y++) for (let x = L.region[0]; x <= L.region[1]; x++) {
    const t = at(x, y), kind = vaultTile(L, x, y), detail = hashSeed(`${seed}:seconds-vault:${rx},${ry}:${x},${y}`) % 997, wall = kind === "sutureWall";
    for (const k of Object.keys(t)) if (k !== "x" && k !== "y") delete t[k];
    Object.assign(t, { kind, landscape: K.id, elev: wall ? K.wall.levels : 0, detail, blocked: wall || kind === "secondsShelf" });
    if (wall) t.mhPart = "wall";
    if (kind === "secondsShelf") { t.mhPlant = true; t.mhPart = "plant"; }
  }
  clearLanes(map, L.region[0], "porcelainPlate");
  const keep = (o) => !(Number.isFinite(o?.x) && Number.isFinite(o?.y) && inside(L, Math.floor(o.x), Math.floor(o.y)));
  map.objects = (map.objects || []).filter(keep); map.enemySpawns = (map.enemySpawns || []).filter(keep);
  map.secondsVault = { v: 1, layout: step?.layout || 1, region: [...L.region], finisher: { ...L.finisher }, seconds: L.seconds.map((q) => ({ ...q })), halves: L.halves.map((q) => ({ ...q })) };
  return map.secondsVault;
}
