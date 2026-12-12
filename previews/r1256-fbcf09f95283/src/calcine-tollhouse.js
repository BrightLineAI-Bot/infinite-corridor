// The Calcine's outer quests, slice 5: Quest 6, the Tollhouse (docs/machine-homeworld-story.md, Act I). Offered at the Saggars by
// Dorcas or Wick once the Tithe Road is done (the outer quests come in any order; several may be open): a keep astride the Kiln Road,
// two towers with signal fires on their tops and a gateway between them under three portcullises. The Tollwarden, a heavy shielded
// warden, holds the gateway and the gate pass: it bashes with its shield, lobs signal fire, and lets the portcullises down in turn
// (each a telegraphed drop across the gateway where a gate hangs). The towers' tops are the gate's second level, two levels up by
// steps on their outer faces: the Tollwarden cannot follow (creatures never change level outdoors), and its shield and its gates
// reach only its own level, but its fire reaches the walls. With it down, take the pass from its post: the way in at the gate (the
// Kiln Pass) is recorded (save.calcine.ways.gate; it opens nothing yet, Sinter is phase 2's).
//
// The story names a keep (keeps.ts) for it; built, it is a gatehouse laid on one overworld section, as the other outer quests are.
// The portcullises never change the ground: a drop is a telegraph and a blow, so the gatehouse is the same on every visit.
//
// Pure data and the gatehouse's ground (imports only random.ts, machine-homeworld.ts and calcine-slip.js?v=r1256-fbcf09f95283's clearing helpers). The save,
// the place, the compass and the Journal's lead are calcine.js?v=r1256-fbcf09f95283's; the game's hooks calcine-run.js?v=r1256-fbcf09f95283's; the drawings calcine-render.js?v=r1256-fbcf09f95283's.
import { hashSeed } from "./random.js?v=r1256-fbcf09f95283";
import { MACHINE_HOMEWORLD } from "./machine-homeworld.js?v=r1256-fbcf09f95283";
import { clearFormsInto, clearLanes } from "./calcine-slip.js?v=r1256-fbcf09f95283";

export const TOLLHOUSE = {
  layout: 1, // the gatehouse's layout version (save.calcine.tollLayout pins it per journey)
  // the gatehouse's section: on the outer ring this far from the centre (within CALCINE.site.keep), clear of the Seam Wall, nearest
  // the chain's bearing turned by `turn` radians (away from the chain's other places), on ground not yet seen where there is any
  site: { min: 5, max: 11, turn: -1.1 },
  // the Tollwarden (monster-pack.ts tollwarden): its share of the region's health; a portcullis's drop reaches `gateRadius` tiles
  // round the gate's middle. `lift`: one level's drawn height (landscape.ts LIFT_PER_LEVEL) for the signal fires on the towers.
  warden: { hp: 1.3, gateRadius: 2.1 },
  lift: .34,
  text: {
    offerDorcas: "\"The Kiln Road goes in at the Kiln Pass, and there's a toll on it,\" Dorcas says. \"Nobody pays it. It's for the carts. But there's a pass kept at the tollhouse, and a pass is a pass. Bring it here.\"",
    offerWick: "\"There's a tollhouse on the Kiln Road with fires on top,\" Wick says. \"The tollwarden holds the pass. It's slow, and it carries a shield, and it drops the gates on you. Go up on the towers.\"",
    begun: "The Tollhouse: a keep astride the Kiln Road, signal fires on its towers. Take the gate pass from the toll.",
    arrive: "The Kiln Road runs straight through the tollhouse between two towers, under three portcullises. Fires burn on the towers' tops. In the gateway a heavy warden turns its shield toward you and does not move aside.",
    passHeld: "The pass hangs at the Tollwarden's post. Not while it stands.",
    down: "The Tollwarden goes down on one knee behind its shield and stays there. The portcullis chains run slack.",
    taken: "A tablet of fired clay, red-sealed, still warm from the post. Carts go into Sinter on it. So could you.",
    takenAlready: "The post is empty.",
    record: "The Tollhouse: the gate pass taken from the Kiln Road's toll. A way in at the Kiln Pass.",
    fire: "The signal fire burns white and steady, watching the road.",
    fireOut: "The signal fire has burned down to a red glow.",
    dorcasOpen: "\"Mind the gates. They come down where the chains say, and they don't come up quick.\"",
    wickOpen: "\"Go up the steps on the outside of the towers. It can't follow you up. It throws its fire up, though.\"",
    dorcasAfter: "\"A pass. Well. They'll let you through the outer gate with that. Further, if they take you for one of theirs.\"",
    wickAfter: "\"Carts go in through the Kiln Pass all day. Nobody looks at a cart.\"",
  },
  names: { quest: "The Tollhouse", warden: "The Tollwarden", pass: "The gate pass", fire: "A signal fire", outlet: "The sluice" },
};
export const TOLL_STEPS = ["toll", "warden", "pass", "done"];
export const TOLL_IDS = { warden: "calcine:tollwarden", pass: "calcine:gate-pass", fire: (i) => `calcine:signal-fire:${i}` };

// ---------------------------------------------------------------- the gatehouse's ground (layout 1)
// Inside `region` (the band outside it is the ground as generated): a plated yard with the Kiln Road running north to south through
// it, and across its middle the keep: two towers (`porcelainCourt` decks at `top`, the gate's upper level) from `towers` to the
// gateway, a yard's width in from the region's edges (so the yard goes round them), and the gateway between them (the road, level ground), where three portcullises hang at `gates` (rows). Each tower has
// a step (`silverRung`, a level up) in the middle of its north and its south face, so a tower is climbed and left a level at a time;
// anywhere else its edge is a drop that hurts. Symmetric, so it needs no turning.
export const TOLLHOUSE_LAYOUT = {
  1: {
    region: [3, 28], keep: [12, 19], towers: [5, 26], gateway: [14, 17], top: 2, // keep: rows y0..y1; towers: their outer columns; gateway: columns x0..x1; top: the towers' level
    steps: [{ x: 8, y: 11 }, { x: 8, y: 20 }, { x: 23, y: 11 }, { x: 23, y: 20 }],
    gates: [12, 16, 19], // the portcullises' rows (each across the gateway)
    warden: { x: 15, y: 14 }, post: { x: 16, y: 17 },
    fires: [{ x: 8, y: 15 }, { x: 23, y: 15 }],
  },
};
// The portcullises' middles (world positions, as the Tollwarden's drop aims at them).
export const tollGates = (L) => L.gates.map((y) => ({ x: (L.gateway[0] + L.gateway[1]) / 2, y }));

// The generation step (game.ts sectionTerrainSteps, walkerTerrainSteps): present only on the gatehouse's own section once offered.
export function tollhouseStep(save, rx, ry) {
  const c = save?.calcine, p = c?.toll; if (!c?.begun || !p || p.rx !== rx || p.ry !== ry) return null;
  return { tollhouse: { layout: c.tollLayout || TOLLHOUSE.layout } };
}
const inside = (L, x, y) => x >= L.region[0] && x <= L.region[1] && y >= L.region[0] && y <= L.region[1];
export const inTollhouse = (map, x, y) => { const S = map?.tollhouse, L = S && (TOLLHOUSE_LAYOUT[S.layout] || TOLLHOUSE_LAYOUT[1]); return !!L && inside(L, Math.floor(x + .5), Math.floor(y + .5)); };
// Lay the gatehouse over a section's generated map (in place). Returns map.tollhouse.
export function applyTollhouse(map, seed, rx, ry, step) {
  const L = TOLLHOUSE_LAYOUT[step?.layout] || TOLLHOUSE_LAYOUT[1], T = map.tiles, K = MACHINE_HOMEWORLD, at = (x, y) => T[y * 32 + x];
  clearFormsInto(map, L.region);
  for (let y = L.region[0]; y <= L.region[1]; y++) for (let x = L.region[0]; x <= L.region[1]; x++) {
    const t = at(x, y), tower = y >= L.keep[0] && y <= L.keep[1] && ((x >= L.towers[0] && x < L.gateway[0]) || (x > L.gateway[1] && x <= L.towers[1])), road = x >= L.gateway[0] && x <= L.gateway[1];
    const detail = hashSeed(`${seed}:tollhouse:${rx},${ry}:${x},${y}`) % 997;
    for (const k of Object.keys(t)) if (k !== "x" && k !== "y") delete t[k];
    Object.assign(t, { kind: tower || road ? "porcelainCourt" : "porcelainPlate", landscape: K.id, elev: tower ? L.top : 0, detail, blocked: false });
  }
  for (const q of L.steps) Object.assign(at(q.x, q.y), { kind: "silverRung", elev: L.top - 1 });
  clearLanes(map, L.region[0], "porcelainPlate");
  const keep = (o) => !(Number.isFinite(o?.x) && Number.isFinite(o?.y) && inside(L, Math.floor(o.x), Math.floor(o.y)));
  map.objects = (map.objects || []).filter(keep); map.enemySpawns = (map.enemySpawns || []).filter(keep);
  map.tollhouse = { v: 1, layout: step?.layout || 1, region: [...L.region], keep: [...L.keep], gateway: [...L.gateway], top: L.top, gates: tollGates(L), warden: { ...L.warden }, post: { ...L.post }, fires: L.fires.map((q) => ({ ...q })), steps: L.steps.map((q) => ({ ...q })) };
  return map.tollhouse;
}
