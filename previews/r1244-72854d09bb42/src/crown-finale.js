// The Crown, the top of the White Mitre (docs/machine-homeworld-story.md, the Crown and Act IV; Machine Homeworld phase 4b). Pure: the
// data, the save's record (ensureCrown, called by mitre.ts ensureMitre), the floor's ground (crownGround, called by mitre.ts applyMitre),
// the fight's phases, and the chain kept as a book for the Reciter's Tome. crown-finale-run.ts lays it and runs it.
//
// The Crown is the Mitre's sixth floor, through the round door at the head of the Crown Stair once both required generals are down: a
// round floor of porcelain inlaid with a red rose, a low parapet, and past it nothing but cloud. The Lens stands on a plinth at its
// middle, the throne at its north edge. Four gates stand in the parapet and open in turn (crown-spawner.ts wallGate, one group); in the
// second phase two distributors rise and make Breakers (crown-breaker.ts), and Hookwings come in off the cloud (crown-hookwing.ts); in
// the third the Queen is Unfired: faster, and she takes more from every blow, and the Breakers standing enrage. The Queen fought here is
// the Crown's own (never the roaming world beast, which goes on roaming exactly as before, here or anywhere).
//
// After her fall: the throne empty, the Lens dark, and behind it a kiln-hand's stool, a firing book and Amos. Nothing is stated: he does
// not know the Wayfarer; the book is written in; Dorcas leaves the Saggars and goes up to sit with him. Sinter lets go of its watch, and
// the Saggars' folk light a Wayglass in the Glaze Market, which can be made home (hometowns.ts havens).
import { hashSeed } from "./random.js?v=r1244-72854d09bb42";

export const CROWN = {
  v: 1,
  // The ground (layout 1): a round floor of radius `r` round `c` (porcelainCourt), a rose of `petals` petals of reach `rose` inlaid in
  // red (sinewVein, within `band` of the curve), one ring at `ring`; the parapet and the air past it are blocked (drawn: the parapet out
  // to `parapet`, then cloud). The Lens's plinth is the one blocked tile inside.
  ground: { c: { x: 16, y: 16 }, r: 13.2, parapet: 14.3, petals: 6, rose: 10.4, band: .42, ring: 5.6 },
  // Where things stand (tiles). `gates`: in the parapet's inner edge, each facing the middle; `distributors`: in the floor;
  // `hooks`: where a Hookwing comes in off the cloud; `stills`: where two Breakers are left standing after her fall.
  points: {
    down: { x: 16, y: 29 }, lens: { x: 16, y: 16 }, throne: { x: 16, y: 4 }, queen: { x: 16, y: 9 },
    amos: { x: 16, y: 14 }, book: { x: 17, y: 14 }, dorcas: { x: 15, y: 14 },
    gates: [{ x: 25, y: 7 }, { x: 25, y: 25 }, { x: 7, y: 25 }, { x: 7, y: 7 }],
    distributors: [{ x: 9, y: 16 }, { x: 23, y: 16 }],
    hooks: [{ x: 4, y: 16 }, { x: 28, y: 16 }, { x: 16, y: 5 }],
    stills: [{ x: 10, y: 19 }, { x: 22, y: 19 }],
    arrive: { door: { x: 16, y: 27 } },
  },
  // The fight (first drafts). `hp`: the Queen's share of the region-scaled body (the generals' are 1.8 to 2.4). Phases by her health:
  // the second at `two` of it, the third (Unfired) at `three`. Gates: the first rise `first` s in, staggered by `stagger`. Distributors:
  // `cap` Breakers each (so two at most in all). Hookwings: `cap` at once, the first `first` s into the second phase, then one every
  // `every` s while under the cap. Gates: `thralls` alive at once over all four. Unfired: her speed times `speed`, every blow on her times `taken` (machine-queen.ts queenEtchScale).
  // `damage`: her blows, times the region-scaled body's (Tim, 2026-12-11: the Crown fight "a little bit less" damaging). The Crown's own
  // Queen only (crown-finale-run.ts placeCrown, once per body: `crownTempered`); the roaming Queen and every other creature are untouched.
  queen: { hp: 3, damage: .8, notice: 30 },
  phases: { two: .65, three: .3 },
  gates: { first: 3, stagger: 2, thralls: 8 }, // `thralls`: the gates' thralls alive at once, all four together
  distributors: { cap: 1, first: 2, stagger: 3 },
  hookwings: { cap: 2, first: 4, every: 13 },
  unfired: { speed: 1.25, taken: 1.25 },
  // The Queen's boon (Act IV): one of three, each about a Listener boon's worth (far-array.ts BOONS, the same keys; crownBoonAdd sums it
  // into game.ts characterStats). Her borrowed things, left on the empty throne after her fall; the two not taken go to dust. Once.
  boons: {
    "warm-brick": { name: "A Warm Brick", text: "+12 maximum health.", hp: 12, what: "the firebrick" },
    "kiln-apron": { name: "A Kiln-Hand's Apron", text: "+3% damage resistance.", guard: .03, what: "the apron" },
    "fire-rake": { name: "A Fire Rake", text: "+3 melee damage.", melee: 3, what: "the rake" },
  },
  // The Queen's Lens (Act IV), a key item, taken from its plinth after her fall. Held up under open sky it turns to one bearing, by the
  // seed (`key`); the Watcher's arc (docs/narrative-bible.md section 9), when it is built, lays the eye on this same bearing. It is never a
  // required way and never a ward. `ways`: the eight words, east first, clockwise (north is up, -y).
  lens: { key: "watcher:eye:v1:bearing", ways: ["east", "south-east", "south", "south-west", "west", "north-west", "north", "north-east"] },
  children: 12, // children of the gates and distributors kept over a reload, at most (crown-spawner.ts CROWN_SPAWNER.actorCap)
  text: {
    floor: "The Crown: a round white floor under open sky, a red rose inlaid in it, and past a low parapet nothing but cloud. A throne at the far edge. A lens on a plinth in the middle, looking at you.",
    meet: "She is on the throne, and then she is not: she stands, unfolding, taller than anything in the Mitre. When she speaks it is in an old woman's voice, borrowed. \"Sit down, love. You're letting the heat out.\"",
    two: "Two red jewels rise out of the rose, chiming. Off the cloud, something with long hooks comes banking in.",
    three: "Her plates go white-hot at the seams. She is Unfired now: quicker, and every blow goes deeper into her.",
    fall: "The Machine Queen folds slowly to her knees on the rose, white as bone. The gates close. The jewels sink. The Breakers and the Hookwings stand where they are. Then her plates crack away and drift out over the parapet, all one way, and the red mist goes with them.",
    after: "The throne is empty. The Lens has gone dark, and the clouds below have opened: far down, very small, the world.",
    gathered: "She gathered again, somewhere. She has no throne to come back to.",
    gateDown: "The gate's frame cracks across and it stays shut.",
    distDown: "The distributor breaks and sinks into the floor in pieces.",
    walls: "The parapet is low, and past it there is only cloud. The way back is the door you came up through.",
    throne: "A high white seat, cold now. Nothing about it says anyone sat in it.",
    throneLeft: "A high white seat, cold now. On it she has left three things side by side, the way a child lays out what it has found: a firebrick that has not cooled, a kiln-hand's leather apron scorched stiff with old slip, and an iron rake for drawing a fire, its handle worn pale where hands went.",
    boonTaken: (what) => `You take ${what}. When you look back at the seat, the other two have gone to white dust.`,
    lensTake: "You lift the Lens off its plinth. It is lighter than it looks, and cold, and it has stopped trying to read you.",
    lensGone: "The plinth is bare. A paler ring on it shows where the Lens stood.",
    lensItem: "The Queen's Lens: a round of white crystal cut like an open eye.",
    lensSky: (way) => `You hold the Lens up to the open sky. It turns in your fingers, slowly, until it faces the ${way}, and there it stays. Whatever it sees that way, it keeps to itself.`,
    lensRoof: "You hold the Lens up. Under a roof it is only a round of cold crystal, and your own eye looking back.",
    lensLive: "The Lens: a round of white crystal on a plinth, cut like an open eye. It is looking at you, and you can feel it trying to read you.",
    lensDark: "The Lens is dark, an eye with nothing behind it. Through it, upside down, the clouds and a scrap of the world.",
    still: "A Breaker, standing where it stopped, its cleaver lowered. The red slit of its face has gone out.",
    amos: "Behind the Lens an old man sits on a kiln-hand's stool, feeding a fire that went out long ago. He is porcelain to the knees, and the porcelain is old. He looks up at you kindly, the way you look at a stranger. \"Mind the draught,\" he says. \"She's nearly at heat.\"",
    amosAgain: "Amos turns a cold brick in the firebox, gently, so as not to wake the fire.",
    amosSat: "Amos and Dorcas sit side by side at the dead firebox. Neither of them looks up.",
    book: "The firing book lies open on a brick: page after page in a careful, square hand. \"Fired today: four. Kept: four.\" The last page has a line ruled for today and nothing written on it. There is a stub of pencil in the gutter.",
    write: "You write on the ruled line, in your own hand: \"Fired today: none.\" Amos watches, and nods, as if that is about right.",
    bookAgain: "The firing book. The last line is yours: \"Fired today: none.\"",
    wheel: "Dorcas's wheel stands still under a cloth. Her apron hangs from the peg. The clay on the bench has been covered and wetted, the way you leave it when you mean to be a while.",
    wickGone: "Wick keeps his eyes on the wheel. \"She went up this morning. Took the good cushion off the bench. Said the stool would be too low for him by now.\"",
    dorcas: "Dorcas sits on an upturned saggar beside him, close enough that their shoulders touch, her hands in her lap. She does not look round. \"He doesn't know me,\" she says. \"That's all right. I know him.\"",
    ending: "She did not bring him home. She sat with him, and the heat stayed in.",
    city: "Sinter is quiet in a new way. The masks have fallen off the Gallery's wall. In the streets the thralls have stopped, and one by one their plates loosen and they walk out of the gates, slowly, each a different way.",
    wayglass: "In the Glaze Market the Saggars' folk have come up out of the backwater with lamps. They have set a Wayglass among the stalls, and somebody has hung a glazed cup on it.",
    record: { crown: "The Crown", fall: "The Machine Queen", throne: "The throne", lens: "The Queen's Lens", amos: "Amos", book: "The firing book", gone: "The Saggars", ending: "Amos and Dorcas", city: "Sinter", gathered: "The Machine Queen" },
    lead: {
      fight: "The Crown: the Machine Queen on her own ground. The gates in the parapet open in turn; break them and they stay shut. Below two-thirds of her health, distributors and Hookwings; below a third, she is Unfired.",
      amos: "The Crown is quiet. Behind the dark Lens, someone is sitting by a cold firebox.",
      book: "Amos's firing book lies open behind the Lens, a line ruled for today.",
      saggars: "Somebody at the Saggars ought to know about the firing book.",
      dorcas: "Dorcas has gone up to the Crown.",
      done: "Amos and Dorcas sit together at the top of the Mitre. Sinter has let go.",
    },
  },
  names: { crown: "The Crown", throne: "The throne", lens: "The Lens", lensItem: "The Queen's Lens", amos: "Amos", book: "The firing book", dorcas: "Dorcas", still: "A still Breaker", wheel: "Dorcas's wheel", gate: "A wall gate", distributor: "A distributor", queen: "The Machine Queen", hookwing: "A Hookwing", wayglass: "The Glaze Market Wayglass", city: "Sinter", book2: "The White Mitre" },
};
export const CROWN_IDS = { queen: "mitre:queen", gate: (i) => `mitre:crown:gate:${i}`, distributor: (i) => `mitre:crown:dist:${i}`, hook: (n) => `mitre:crown:hook:${n}`,
  throne: "mitre:crown:throne", lens: "mitre:crown:lens", amos: "mitre:crown:amos", book: "mitre:crown:book", dorcas: "mitre:crown:dorcas", still: (i) => `mitre:crown:still:${i}`, wheel: "calcine:wheel", wayglass: "sinter:wayglass" };
export const CROWN_GATE_IDS = CROWN.points.gates.map((_, i) => CROWN_IDS.gate(i));
export const CROWN_DIST_IDS = CROWN.points.distributors.map((_, i) => CROWN_IDS.distributor(i));
// The Crown's things (objects marked `calcine`; calcine-run.ts calcineAct and renderer.ts take exactly these kinds). The wheel stands in
// the Saggars once Dorcas has gone up.
export const CROWN_KINDS = new Set(["crownThrone", "crownLens", "crownAmos", "crownBook", "crownDorcas", "crownStill", "crownWheel"]);

// ---------------------------------------------------------------- the save (additive at schema 14, under save.calcine.mitre)
// mitre.crown = { v, phase (1..3: the fight's phase, never back), broken (gate and distributor ids destroyed), met (her first words
// said), felled (the Queen fallen here: once, never laid again), amos (spoken to), book (written in), gone (Dorcas has left the Saggars),
// ending (sat with them: the chain's end), told: { gone (Wick's word), city (Sinter's change seen), wayglass }, boon (the Queen's boon
// taken, a CROWN.boons id, or null), lens (the Queen's Lens held), sky (the Lens once held up under open sky) }; boon and lens only once
// she has fallen, each once. Only once the Crown
// Stair is reached (mitre.stair); every later step needs the one before. Junk normalised; unknown fields kept.
const flag = (o, k) => o?.[k] === true;
export function ensureCrown(m) {
  const k = m.crown && typeof m.crown === "object" && !Array.isArray(m.crown) ? m.crown : (m.crown = {});
  const open = m.stair === true;
  k.v = CROWN.v;
  k.felled = open && k.felled === true;
  k.phase = k.felled ? 3 : open && Number.isInteger(k.phase) && k.phase >= 1 && k.phase <= 3 ? k.phase : 1;
  const ids = new Set([...CROWN_GATE_IDS, ...CROWN_DIST_IDS]);
  k.broken = open && Array.isArray(k.broken) ? [...new Set(k.broken.filter((id) => ids.has(id)))] : [];
  k.met = open && (k.met === true || k.felled);
  k.amos = k.felled && k.amos === true;
  k.book = k.amos && k.book === true;
  k.gone = k.book && k.gone === true;
  k.ending = k.gone && k.ending === true;
  k.boon = k.felled && typeof k.boon === "string" && Object.hasOwn(CROWN.boons, k.boon) ? k.boon : null;
  k.lens = k.felled && k.lens === true;
  k.sky = k.lens && k.sky === true;
  const told = k.told && typeof k.told === "object" && !Array.isArray(k.told) ? k.told : (k.told = {});
  told.gone = k.gone && flag(told, "gone"); told.city = k.felled && flag(told, "city"); told.wayglass = k.felled && flag(told, "wayglass");
  return k;
}
export const crownOf = (save) => save?.calcine?.mitre?.crown || null;
// After her fall Sinter lets go (sinter-run.ts placeSinter and sinterTick read this).
export const sinterFreed = (save) => save?.calcine?.mitre?.entered === true && save.calcine.mitre.crown?.felled === true;
// The Queen's boon, summed into Far Gate boon totals `t` (game.ts characterStats); `t` unchanged without one. Pure.
export function crownBoonAdd(t, save) {
  const k = crownOf(save), b = k?.felled === true && typeof k.boon === "string" && Object.hasOwn(CROWN.boons, k.boon) ? CROWN.boons[k.boon] : null;
  if (b) for (const key of Object.keys(t)) t[key] += Number(b[key]) || 0;
  return t;
}
// The Queen's Lens: held (the key item), and the one bearing it turns to (radians, by the seed) in eight words. Pure.
export const lensHeld = (save) => crownOf(save)?.felled === true && crownOf(save)?.lens === true;
export const lensBearing = (seed) => (hashSeed(`${seed}:${CROWN.lens.key}`) % 100003) / 100003 * Math.PI * 2;
export function lensWay(seed) { const W = CROWN.lens.ways, n = W.length, i = Math.round(lensBearing(seed) / (Math.PI * 2 / n)); return W[((i % n) + n) % n]; }
// What holding it up shows: under open sky (true) it turns to its bearing; under a roof, nothing. Pure.
export const lensReading = (save, sky) => (sky ? CROWN.text.lensSky(lensWay(save.seed)) : CROWN.text.lensRoof);
// The fight's phase for the Queen's health share (1..3); the save's phase never goes back.
export function crownPhaseFor(share, was = 1) { const P = CROWN.phases, now = share <= P.three ? 3 : share <= P.two ? 2 : 1; return Math.max(was | 0 || 1, now); }

// ---------------------------------------------------------------- the ground (mitre.ts applyMitre, floor "crown")
// Writes the Crown's tile kinds into `kind` (1024, row-major, prefilled by the caller) and returns the floor's own record.
export function crownGround(kind, G = CROWN.ground, P = CROWN.points) {
  const W = 32;
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const dx = x - G.c.x, dy = y - G.c.y, d = Math.hypot(dx, dy); if (d > G.r) { kind[y * W + x] = "porcelainBlock"; continue; }
    const a = Math.atan2(dy, dx), curve = G.rose * Math.abs(Math.cos(G.petals / 2 * a));
    kind[y * W + x] = Math.abs(d - curve) <= G.band * Math.max(1, d / 4) || Math.abs(d - G.ring) <= G.band ? "sinewVein" : "porcelainCourt";
  }
  kind[P.lens.y * W + P.lens.x] = "porcelainBlock"; // the Lens's plinth
  return { c: { ...G.c }, r: G.r, parapet: G.parapet, petals: G.petals, rose: G.rose, gates: P.gates.map((g) => ({ ...g })), throne: { ...P.throne }, lens: { ...P.lens } };
}

// ---------------------------------------------------------------- the Reciter's Tome (main.ts): the chain kept as a book
// Once the chain has ended (Amos and Dorcas), the Journal's Calcine entries in order, at most `max`; else null.
export function crownTomeBook(save, max = 80) {
  if (!crownOf(save)?.ending) return null;
  const lines = []; for (const j of save.narrative?.journal || []) { if (lines.length >= max) break; if (typeof j?.recordId === "string" && j.recordId.startsWith("calcine:") && j.text) lines.push(String(j.text)); }
  return { title: CROWN.names.book2, lines, ending: CROWN.text.ending };
}
// A Hookwing's way in off the cloud (one of `points.hooks`, by its count). Pure.
export const crownHookPoint = (seed, n) => CROWN.points.hooks[hashSeed(`${seed}:crown:hook:${n}`) % CROWN.points.hooks.length];
export const crownFace = (p, G = CROWN.ground) => { const dx = G.c.x - p.x, dy = G.c.y - p.y, m = Math.hypot(dx, dy) || 1; return { x: +(dx / m).toFixed(3), y: +(dy / m).toFixed(3) }; };
