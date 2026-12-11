// The Calcine's outer quests, slice 4: Quest 4, the Signal Pylons (docs/machine-homeworld-story.md, Act I). Offered at the Saggars by
// Dorcas or Wick once the Tithe Road is done (the outer quests come in any order; several may be open): a yard out on the reach where
// three lamp-pylons stand, each a lattice tower climbed by a switchback of one-level rungs (a jump each) to a crown with a great lens
// on it that throws the city's light out over the Calcine. Turn all three lenses away from the city. The third and tallest is kept by
// the Linesman, a long-limbed maintenance machine that hauls itself up onto the crown after the Wayfarer and fights there; its cutter
// shears the crown where the Wayfarer stands. With it down and the third lens turned, the line that runs from that crown to Sinter's
// walls is the Wayfarer's (save.calcine.ways.roofs: recorded; Sinter itself is phase 2's).
//
// Falling is the threat, as on any tower (landscape.ts fallDamage: two levels hurt, four kill). Every rung is a jump up from the one
// before and a short drop back down, so a pylon is climbed and left on foot; the glider makes a safe way down from a crown.
//
// Pure data and the yard's ground (imports only random.ts, machine-homeworld.ts and calcine-slip.js?v=r1254-fc5c09429746's clearing helpers). The save,
// the place, the compass and the Journal's lead are calcine.js?v=r1254-fc5c09429746's; the game's hooks calcine-run.js?v=r1254-fc5c09429746's; the drawings calcine-render.js?v=r1254-fc5c09429746's.
import { hashSeed } from "./random.js?v=r1254-fc5c09429746";
import { MACHINE_HOMEWORLD } from "./machine-homeworld.js?v=r1254-fc5c09429746";
import { clearFormsInto, clearLanes } from "./calcine-slip.js?v=r1254-fc5c09429746";

export const SIGNAL_PYLONS = {
  layout: 1, // the yard's layout version (save.calcine.pylonsLayout pins it per journey)
  // the yard's section: on the outer ring this far from the centre (within CALCINE.site.keep), clear of the Seam Wall, nearest the
  // chain's bearing turned by `turn` radians (away from the chain's other places), on ground not yet seen where there is any
  site: { min: 6, max: 11, turn: 2.2 },
  // the Linesman (monster-pack.ts linesman): its share of the region's health. `lift`: one level's drawn height (landscape.ts
  // LIFT_PER_LEVEL, kept equal by a test) for the lenses drawn on their crowns.
  linesman: { hp: 1.3 },
  lift: .34,
  text: {
    offerDorcas: "Dorcas looks out through a gap in the stacks, toward the reach. \"See those lights out there, three of them, turning? Lamps on pylons. They keep the whole Calcine lit for her. Turn them round and she'd be looking at nothing. There's a line runs from the tall one right to the city wall.\"",
    offerWick: "\"Three lamp-pylons out on the reach,\" Wick says. \"Climb them and turn the lenses. A linesman keeps the tall one. It climbs as well as you do, and it doesn't fall.\"",
    begun: "The Signal Pylons: three lamp-pylons on the reach throw the city's light over the Calcine. Climb them and turn their lenses away.",
    arrive: "Three lattice towers stand in the yard, one taller than the others, each with a great lens on its crown that turns the city's white light out across the reach. Rungs climb them in switchbacks, a jump at a time.",
    lens: "The lens is heavy and turns slowly in its yoke, grinding. Its light swings off the reach and out over empty ground.",
    lensDone: "This lens already looks away from the city.",
    lensBelow: "The lens is up on the crown. Climb to it.",
    lensHeld: "The Linesman's cable is wound round the lens yoke. Not while it stands.",
    linesman: "Something long-limbed hauls itself up over the far edge of the crown after you, hand over hand, a cutter folded at its wrist.",
    down: "The Linesman's grip opens. It folds over the crown's edge and is gone, and the yoke's cable hangs slack.",
    two: "Two lenses turned. The tall pylon's light still looks toward the city.",
    done: "The last lens grinds round. The city's light leaves the reach, and in the dark that is left you can see the line: a cable from the tall pylon's crown all the way to Sinter's wall, a way in over the roofs.",
    record: "The Signal Pylons: the three lenses turned from the city. A line runs from the tall pylon's crown to Sinter's walls: a way in over the roofs.",
    dorcasOpen: "\"The lenses turn by hand if you put your back into it. Mind the drop. That's what gets people, not the climb.\"",
    wickOpen: "\"Go up the rungs a jump at a time. Don't look at the city from the top. It notices.\"",
    dorcasAfter: "\"The Calcine's dark tonight. First time I've seen the stars over it. Amos used to say you could count them from the kiln yard.\"",
    wickAfter: "\"The line from the tall pylon runs right over the Gate Quarter's roofs. Nobody watches a roof.\"",
  },
  names: { quest: "The Signal Pylons", linesman: "The Linesman", lens: "A signal lens", lenses: ["The east lens", "The west lens", "The tall pylon's lens"], line: "The line to Sinter", outlet: "The sluice" },
};
export const PYLON_STEPS = ["pylons", "climb", "done"];
export const PYLON_IDS = { linesman: "calcine:linesman", lens: (i) => `calcine:lens:${i}`, line: "calcine:line" };
export const PYLON_LENS_IDS = [0, 1, 2].map(PYLON_IDS.lens);

// ---------------------------------------------------------------- the yard's ground (layout 1)
// Inside `region` (the band outside it is the ground as generated): a plated yard and three pylons, each `w` by `d` tiles at (x, y):
// its south rows a switchback of rungs (`silverRung`: walkable lattice decking), from a level-1 rung at the south-west corner east
// along the south row, back west along the next and so on, each rung level with the one before or a level up (the rise spread
// evenly), the last a level under the crown; its north `crown` rows the crown (`silverCrown`), flat at `top`. Rows climb from the
// south, so no rung hides behind a taller one in front of it. The third pylon is the Linesman's. Symmetric enough to need no turning.
export const SIGNAL_PYLONS_LAYOUT = {
  1: {
    region: [3, 28],
    pylons: [
      { x: 5, y: 6, w: 5, d: 5, crown: 2, top: 5 },
      { x: 22, y: 6, w: 5, d: 5, crown: 2, top: 6 },
      { x: 13, y: 17, w: 6, d: 6, crown: 3, top: 8 },
    ],
  },
};
// One pylon's climb: its rungs in order, [{ x, y, elev }], the crown's tiles, the crown tile the climb arrives on, the lens's spot
// (the crown's north corner farthest from the arrival) and, on the tall pylon, the Linesman's (the crown's middle, a row in). Pure.
export function pylonPlan(P) {
  const rows = P.d - P.crown, rungs = [];
  for (let r = 0; r < rows; r++) { const y = P.y + P.d - 1 - r, east = r % 2 === 0; for (let k = 0; k < P.w; k++) rungs.push({ x: east ? P.x + k : P.x + P.w - 1 - k, y }); }
  const n = rungs.length; rungs.forEach((q, k) => { q.elev = 1 + Math.floor(k * (P.top - 2) / Math.max(1, n - 1)); });
  const crown = []; for (let y = P.y; y < P.y + P.crown; y++) for (let x = P.x; x < P.x + P.w; x++) crown.push({ x, y });
  const last = rungs[n - 1], arrive = { x: last.x, y: P.y + P.crown - 1 }, lens = { x: last.x === P.x ? P.x + P.w - 1 : P.x, y: P.y };
  return { rungs, crown, arrive, lens, keeper: { x: P.x + (P.w >> 1), y: P.y + 1 }, top: P.top };
}

// The generation step (game.ts sectionTerrainSteps, walkerTerrainSteps): present only on the yard's own section once offered.
export function signalPylonsStep(save, rx, ry) {
  const c = save?.calcine, p = c?.pylons; if (!c?.begun || !p || p.rx !== rx || p.ry !== ry) return null;
  return { signalPylons: { layout: c.pylonsLayout || SIGNAL_PYLONS.layout } };
}
const inside = (L, x, y) => x >= L.region[0] && x <= L.region[1] && y >= L.region[0] && y <= L.region[1];
export const inSignalPylons = (map, x, y) => { const S = map?.signalPylons, L = S && (SIGNAL_PYLONS_LAYOUT[S.layout] || SIGNAL_PYLONS_LAYOUT[1]); return !!L && inside(L, Math.floor(x + .5), Math.floor(y + .5)); };
// Which pylon (0..2) a tile belongs to, or -1.
export function pylonAt(L, x, y) { for (let i = 0; i < L.pylons.length; i++) { const P = L.pylons[i]; if (x >= P.x && x < P.x + P.w && y >= P.y && y < P.y + P.d) return i; } return -1; }
// Whether (x, y) (a position, as the Wayfarer's) is on pylon `i`'s crown.
export function onCrown(map, i, x, y) {
  const S = map?.signalPylons, P = S?.pylons?.[i]; if (!P) return false; const tx = Math.floor(x + .5), ty = Math.floor(y + .75);
  return tx >= P.x && tx < P.x + P.w && ty >= P.y && ty < P.y + P.crown;
}
// Lay the yard over a section's generated map (in place). Returns map.signalPylons.
export function applySignalPylons(map, seed, rx, ry, step) {
  const L = SIGNAL_PYLONS_LAYOUT[step?.layout] || SIGNAL_PYLONS_LAYOUT[1], T = map.tiles, K = MACHINE_HOMEWORLD, at = (x, y) => T[y * 32 + x];
  clearFormsInto(map, L.region);
  for (let y = L.region[0]; y <= L.region[1]; y++) for (let x = L.region[0]; x <= L.region[1]; x++) {
    const t = at(x, y), detail = hashSeed(`${seed}:signal-pylons:${rx},${ry}:${x},${y}`) % 997;
    for (const k of Object.keys(t)) if (k !== "x" && k !== "y") delete t[k];
    Object.assign(t, { kind: "porcelainPlate", landscape: K.id, elev: 0, detail, blocked: false });
  }
  const plans = L.pylons.map((P) => pylonPlan(P));
  plans.forEach((pl) => { for (const q of pl.rungs) Object.assign(at(q.x, q.y), { kind: "silverRung", elev: q.elev }); for (const q of pl.crown) Object.assign(at(q.x, q.y), { kind: "silverCrown", elev: pl.top }); });
  clearLanes(map, L.region[0], "porcelainPlate");
  const keep = (o) => !(Number.isFinite(o?.x) && Number.isFinite(o?.y) && inside(L, Math.floor(o.x), Math.floor(o.y)));
  map.objects = (map.objects || []).filter(keep); map.enemySpawns = (map.enemySpawns || []).filter(keep);
  map.signalPylons = { v: 1, layout: step?.layout || 1, region: [...L.region],
    pylons: L.pylons.map((P, i) => ({ ...P, lens: { ...plans[i].lens }, arrive: { ...plans[i].arrive }, foot: { x: plans[i].rungs[0].x, y: plans[i].rungs[0].y + 1 }, keeper: { ...plans[i].keeper } })) };
  return map.signalPylons;
}
