// The White Mitre, the Machine Queen's citadel (docs/machine-homeworld-story.md Act III; Machine Homeworld phase 4a). Pure: the data,
// the save's record (ensureMitre, called by calcine.ts ensureCalcine), the generation step and the floors' ground (applyMitre), and
// where the compass points inside.
//
// The Mitre stands on the capital's centre section (sinter.ts isMitreSection), which no journey could enter before: "it has no stair on
// the outside". Once the bridge's top is reached (save.calcine.sinter.bridge) the Mitre Seal opens a red join at its foot and the section
// is laid as one of the Mitre's floors, whichever the journey stands on (`save.calcine.mitre.floor`), at the layout version pinned the
// first time it is entered (`mitre.layout`). Every floor is a whole section, walled on every side (no edge leads anywhere); stairs, the
// window and the Unfinished's lift move between them. A floor's state (its foes, their health, its things) is kept apart from the others'
// (game.ts areaStateId: the floor joins the section's id), so leaving a fight and coming back finds it as it was.
//
// The floors (MITRE.floors): the Foot Hall (in from the bridge's top); the Kiln Court, where the Glazier fires (required); the Hall of
// Likenesses, where the Concord stands five-fold (required); out of the Hall's window the Sinew Span, hung between two spires, where the
// Ligature keeps a loose leaf of the firing book (optional); the Crown Stair, its door shut from above; and through it (phase 4b) the
// Crown, the Queen's arena (crown-finale.ts).
// Nothing here is stated: the floors are white and warm, the joins red, and every figure in the Hall is looking at the same place.
import { hashSeed } from "./random.js?v=r1247-03fae80a6655";
import { MACHINE_HOMEWORLD, homeworldCentre } from "./machine-homeworld.js?v=r1247-03fae80a6655";
import { isMitreSection, bridgeSection } from "./sinter.js?v=r1247-03fae80a6655";
import { CROWN, crownGround, ensureCrown } from "./crown-finale.js?v=r1247-03fae80a6655"; // phase 4b: the Crown (crown-finale.ts)

export const MITRE = {
  v: 1,
  layout: 1, // the floors' layout version (save.calcine.mitre.layout pins it per journey)
  floors: ["foot", "court", "hall", "span", "stair", "crown"], // phase 4b added "crown" (crown-finale.ts), through the Crown Stair's door
  // Each floor's points (layout 1, tiles): where its stairs, lift, window and door stand, and where the Wayfarer arrives by each way.
  points: {
    foot: { out: { x: 16, y: 27 }, up: { x: 16, y: 5 }, lift: { x: 24, y: 24 }, arrive: { out: { x: 16, y: 25 }, up: { x: 16, y: 7 }, lift: { x: 23, y: 23 } } },
    court: { down: { x: 16, y: 27 }, up: { x: 16, y: 5 }, lift: { x: 12, y: 26 }, glazier: { x: 16, y: 13 }, distributor: { x: 9, y: 20 }, arrive: { down: { x: 16, y: 25 }, up: { x: 16, y: 7 }, lift: { x: 13, y: 25 } } },
    hall: { down: { x: 4, y: 16 }, up: { x: 27, y: 16 }, lift: { x: 5, y: 20 }, window: { x: 16, y: 9 }, concord: { x: 18, y: 16 }, arrive: { down: { x: 6, y: 16 }, up: { x: 25, y: 16 }, lift: { x: 6, y: 19 }, window: { x: 16, y: 11 } } },
    span: { window: { x: 16, y: 28 }, leaf: { x: 16, y: 3 }, ligature: { x: 16, y: 8 }, anchors: [{ x: 14, y: 11 }, { x: 18, y: 11 }], arrive: { window: { x: 16, y: 26 } } },
    stair: { down: { x: 16, y: 25 }, door: { x: 16, y: 11 }, lift: { x: 20, y: 24 }, looks: [{ x: 10, y: 15 }, { x: 22, y: 15 }], arrive: { down: { x: 16, y: 23 }, lift: { x: 19, y: 23 }, door: { x: 16, y: 13 } } },
    crown: CROWN.points, // phase 4b (crown-finale.ts)
  },
  // The ground of each floor (layout 1). foot: a hall `hall` [x0, y0, x1, y1] with pillars at `pillars`; court: a round court of radius
  // `r` round `c`, `kilns` bottle kilns (2x2 housings) at `ring` tiles out every 60 degrees from `kilnAt` degrees, a channel from each
  // into `inner` tiles of the middle; hall: a gallery `hall`, plinths every `every` tiles along rows `rows` from `from` to `to` (the
  // window's column left open), the blank figure on one of the south plinths (by the seed); span: a walkway `span` [x0, x1] from `y0`
  // to `y1` in segments `segments` (each [y0, y1]), a landing `landing` and a shoulder `shoulder` (each [x0, y0, x1, y1]); stair: a
  // round landing of radius `r` round `c`.
  ground: {
    foot: { hall: [5, 4, 26, 28], pillars: [[9, 9], [9, 14], [9, 19], [22, 9], [22, 14], [22, 19]] },
    court: { c: { x: 16, y: 16 }, r: 11.4, kilns: 6, ring: 9.4, kilnAt: 0, inner: 2.2 },
    hall: { hall: [3, 9, 28, 22], rows: [10, 21], from: 5, to: 26, every: 3 },
    span: { span: [14, 18], y0: 7, y1: 25, segments: [[22, 25], [18, 21], [14, 17], [10, 13], [7, 9]], landing: [11, 26, 21, 29], shoulder: [10, 2, 22, 6] },
    stair: { c: { x: 16, y: 18 }, r: 7.4 },
    crown: CROWN.ground, // phase 4b (crown-finale.ts crownGround)
  },
  // The generals (docs/machine-homeworld-story.md Act III; numbers first drafts). `hp`: a share of the region-scaled body (about two-thirds
  // of a world beast's health at the Mitre's distance). Their moves: mitre-generals.ts (MITRE_GENERALS holds every other number).
  generals: {
    glazier: { kind: "glazier", hp: 2.2, required: true },
    concord: { kind: "concord", hp: 2.4, required: true },
    ligature: { kind: "ligature", hp: 1.8, required: false },
  },
  required: ["glazier", "concord"],
  notice: 9, // a general wakes once the Wayfarer comes within this many tiles of it (or strikes it)
  text: {
    enter: "The seal goes into a hollow at the foot of the wall, and a red join opens between two white plates. Inside, the White Mitre is hollow and very still, and warm, like a kiln banked overnight.",
    footShut: "The White Mitre's foot. Its white wall goes up past seeing. Low in it there is a hollow the shape of a seal.",
    footIn: "Through the red join, into the Mitre's foot.",
    out: "Back out through the join, onto the bridge's top. The heat is under you again.",
    floor: {
      foot: "The Foot Hall: white pillars going up into the dark, a red vein down the floor between them. A stair at the far end, turning up.",
      court: "The Kiln Court: a round court ringed by bottle kilns, every mouth toward the middle. Channels run in from each across the floor, glazed red.",
      hall: "The Hall of Likenesses: a long gallery of plinths, a figure on each. All of them are looking at the same place.",
      span: "Outside the window a white bridge hangs on red cables between two spires, high over Sinter. The wind takes the breath out of you.",
      stair: "The stair goes up and up inside the Mitre's point. At its head a round white door, shut from above. The air through it is warm and smells of fired clay.",
      crown: CROWN.text.floor,
    },
    walls: "The Mitre's white walls hold on every side. The only ways on are its stairs, its window and the lift.",
    upShut: "The stair up is shut by a white leaf of porcelain. It will not open while the one below it stands.",
    up: "You climb the stair. It turns, and turns, and comes out higher.",
    down: "You go back down the stair.",
    windowOut: "You climb out through the window onto the span. The wind leans on you.",
    windowIn: "Back in through the window, out of the wind.",
    lift: "The Unfinished's lift: a cage of old saggar-iron on a red cable. A thumbprint in glaze on its gate. Wick's people hold it.",
    liftGo: "The cage drops, or rises, a long way, and stops.",
    liftNone: "The cage waits. There is nowhere higher it has taken you yet.",
    liftRest: "You sit on the cage's iron bench a while. Someone has left a flask of water and a heel of bread in a cloth, and a note in Wick's big letters: FOR THE WAY UP.",
    doorOpen: "You put your hand to the round door, and before you push it is opened from above. White light comes down the stair, and wind, and the smell of a kiln drawing.",
    crownIn: "Up through the round door, into the wind.",
    statue: "A figure on a plinth, white and finished, looking past you at the same place as all the rest.",
    statueEmpty: "An empty plinth. Whatever stood here has stepped down.",
    blank: "A figure in a muted green cloak, a bronze clasp at its throat. It has no face. The plinth's label has been left blank.",
    kiln: "A bottle kiln, its mouth toward the court. It is still hot.",
    door: "A round white door at the stair's head, shut from above. It is warm to the hand, the way a kiln door is. Something is up there.",
    doorFirst: "The Crown Stair: at the head of it a round white door, shut from above. It is warm to the hand. Above it, very faint, someone is humming.",
    look: "Through a long seed-shaped window: cloud, white and level, as far as you can see, and through a gap in it, very small, the city.",
    leaf: "A loose leaf from a firing book, pinned against the stone by the wind. The hand is careful and square: \"Fired today: four. Kept: four. The stool is too low for me now.\"",
    leafHeld: "Something white flutters out on the shoulder, pinned by the wind. The cables between you and it are not yours to cross yet.",
    leafTaken: "Bare stone where the leaf was.",
    glazierMeet: "A figure in thick glaze-armour turns from the kilns, a long ladle in both hands like a halberd. \"Hold still,\" it says. \"It only crazes if you move.\"",
    glazierDown: "The Glazier's ladle rings on the floor. Its glost coat crazes all over, fine as frost, and it kneels into it. The stair up stands open.",
    concordMeet: "Five figures step down from five plinths, the same face on each. One of them has a red seam down it. \"We were one man,\" they say, all together. \"We keep better as five.\"",
    concordDown: "The five stop together, mid-step. One by one they sit down on the empty plinths, and the red seam goes out. The stair up stands open.",
    ligatureMeet: "Something hangs in the red cables between the spires, many-limbed, turning slowly. It makes no sound but one, like a rope taking weight.",
    ligatureLow: "The last anchor parts and the Ligature drops onto the span, cables trailing behind it.",
    ligatureDown: "The last cable lets go with a sound like a rope dropped on a deck. The Ligature falls away into the white below. Out on the shoulder, something white flutters against the stone.",
    distributorSink: "The distributor in the court's floor sinks, chiming once, and does not rise again.",
    wickMitre: "Wick turns his lamp down. \"You went in at the foot. There's no door there.\" He looks at the seal in your hand. \"There is for that, I suppose.\"",
    dorcasLeaf: "Dorcas holds the leaf a long while. \"That's his hand. He always made his fours like that.\" She folds it into her apron and goes back to the clay.",
    dorcasStair: "\"The top of it.\" Dorcas sets the wheel turning and does not look up. \"Whatever's up there, he's with it. Go when you're ready. Not before.\"",
    record: { enter: "The White Mitre", glazier: "The Glazier", concord: "The Concord", ligature: "The Ligature", leaf: "A leaf of the firing book", stair: "The Crown Stair" },
  },
  names: { mitre: "The White Mitre", foot: "The Foot Hall", court: "The Kiln Court", hall: "The Hall of Likenesses", span: "The Sinew Span", stair: "The Crown Stair", crown: "The Crown", out: "The red join", up: "The stair up", down: "The stair down", window: "A window", windowIn: "The window", lift: "The Unfinished's lift", statue: "A figure on a plinth", blank: "A figure in green", kiln: "A bottle kiln", door: "The Crown's door", look: "A seed-pod window", leaf: "A loose leaf", glazier: "The Glazier", concord: "The Concord", ligature: "The Ligature", anchor: "A cable anchor" },
};
export const MITRE_IDS = { out: "mitre:out", up: "mitre:up", down: "mitre:down", window: "mitre:window", lift: "mitre:lift", statue: (i) => `mitre:statue:${i}`, kiln: (i) => `mitre:kiln:${i}`, door: "mitre:door", look: (i) => `mitre:look:${i}`, leaf: "mitre:leaf",
  glazier: "mitre:glazier", distributor: "mitre:distributor", concord: (i) => `mitre:concord:${i}`, ligature: "mitre:ligature", anchor: (i) => `mitre:anchor:${i}` };
// The Mitre's things (objects marked `calcine`; calcine-run.ts calcineAct and renderer.ts take exactly these kinds).
export const MITRE_KINDS = new Set(["mitreOut", "mitreStair", "mitreWindow", "mitreLift", "mitreStatue", "mitreBlank", "mitreKiln", "mitreDoor", "mitreLook", "mitreLeaf"]);
export const isMitreFoe = (e) => typeof e?.id === "string" && e.id.startsWith("mitre:");

// ---------------------------------------------------------------- the save (additive at schema 14)
// save.calcine.mitre = { v, layout (pinned when first entered), entered, floor (the floor the journey stands on: MITRE.floors), reached
// (floors stood on), generals: { glazier, concord, ligature } (each felled once, never again), met: { glazier, concord, ligature } (their
// first words said), low (the Ligature brought down onto the span), leaf (the firing book's loose leaf taken), stair (the Crown Stair
// reached), told: { wick, leaf, stair } }. Only once the bridge's top is reached; junk normalised, unknown fields kept.
const flag = (o, k) => o?.[k] === true;
export function ensureMitre(c) {
  const m = c.mitre && typeof c.mitre === "object" && !Array.isArray(c.mitre) ? c.mitre : (c.mitre = {});
  const open = !!c.begun && c.sinter?.bridge === true;
  m.v = MITRE.v;
  m.entered = open && m.entered === true;
  m.layout = m.entered ? (Number.isInteger(m.layout) && m.layout >= 1 ? m.layout : MITRE.layout) : null;
  m.floor = m.entered && MITRE.floors.includes(m.floor) ? m.floor : m.entered ? "foot" : null;
  const r = Array.isArray(m.reached) ? m.reached : []; m.reached = m.entered ? MITRE.floors.filter((f) => r.includes(f) || f === "foot" || f === m.floor) : [];
  const g = m.generals && typeof m.generals === "object" && !Array.isArray(m.generals) ? m.generals : (m.generals = {});
  const met = m.met && typeof m.met === "object" && !Array.isArray(m.met) ? m.met : (m.met = {});
  for (const k of Object.keys(MITRE.generals)) { g[k] = m.entered && g[k] === true; met[k] = m.entered && (met[k] === true || g[k]); }
  m.low = m.entered && (m.low === true || g.ligature);
  m.leaf = m.entered && g.ligature && m.leaf === true;
  m.stair = m.entered && MITRE.required.every((k) => g[k]) && m.stair === true;
  if (m.entered && (m.floor === "stair" || m.reached.includes("stair")) && !MITRE.required.every((k) => g[k])) { if (m.floor === "stair") m.floor = "hall"; m.reached = m.reached.filter((f) => f !== "stair"); } // the stair only past both generals
  if (m.stair && !m.reached.includes("stair")) m.reached.push("stair");
  if (!m.stair) { if (m.floor === "crown") m.floor = "hall"; m.reached = m.reached.filter((f) => f !== "crown"); } // phase 4b: the Crown only past the Crown Stair
  const told = m.told && typeof m.told === "object" && !Array.isArray(m.told) ? m.told : (m.told = {});
  told.wick = m.entered && flag(told, "wick"); told.leaf = m.leaf && flag(told, "leaf"); told.stair = m.stair && flag(told, "stair");
  ensureCrown(m); // phase 4b: the Crown's record (crown-finale.ts)
  return m;
}
export const mitreOf = (save) => save?.calcine?.mitre || null;
export const mitreFloor = (save) => { const m = mitreOf(save); return m?.entered ? m.floor : null; };
export const requiredDown = (m) => !!m && MITRE.required.every((k) => m.generals?.[k] === true);

// ---------------------------------------------------------------- the ground
// The generation step (game.ts sectionTerrainSteps and walkerTerrainSteps): present only on the Mitre's own section, once the journey
// has gone in at its foot, and never on ground a journey saw before the homeworld. Every other section's steps are as they were.
export function mitreStep(save, rx, ry) {
  const c = save?.calcine, m = c?.mitre; if (!c?.begun || !m?.entered || !m.layout || !MITRE.floors.includes(m.floor) || !isMitreSection(save.seed, rx, ry)) return null;
  const a = save.atlas?.[`${rx},${ry}`]; if (a && (a.landscapeVersion || 0) < MACHINE_HOMEWORLD.version) return null;
  return { mitre: { layout: m.layout, floor: m.floor } };
}
const W = 32, idx = (x, y) => y * W + x, N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const BLOCKED = new Set(["sutureWall", "porcelainBlock"]), walk = (k) => !!k && !BLOCKED.has(k);
// Reached over walkable tiles from `from` (one level everywhere in the Mitre). Bounded: one pass of the floor.
export function mitreReach(kind, from) {
  const go = new Uint8Array(1024), q = new Int16Array(1024); let n = 0; if (!walk(kind[from])) return go; go[from] = 1; q[n++] = from;
  for (let h = 0; h < n; h++) { const i = q[h], x = i % W, y = (i - x) / W; for (const [dx, dy] of N4) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= W) continue; const j = idx(nx, ny); if (go[j] || !walk(kind[j])) continue; go[j] = 1; q[n++] = j; } }
  return go;
}
// The court's bottle kilns and their channels (layout 1): [{ x, y (the housing's top-left), cx, cy (its middle), channel: { x0, y0, x1, y1 } }].
export function courtKilns(G = MITRE.ground.court) {
  const out = []; for (let i = 0; i < G.kilns; i++) { const a = (G.kilnAt + i * 360 / G.kilns) * Math.PI / 180, cx = G.c.x + Math.cos(a) * G.ring, cy = G.c.y + Math.sin(a) * G.ring, x = Math.round(cx - .5), y = Math.round(cy - .5);
    const ux = Math.cos(a), uy = Math.sin(a), from = G.ring - 1.4; out.push({ x, y, cx: x + .5, cy: y + .5, channel: { x0: +(G.c.x + ux * from).toFixed(2), y0: +(G.c.y + uy * from).toFixed(2), x1: +(G.c.x + ux * G.inner).toFixed(2), y1: +(G.c.y + uy * G.inner).toFixed(2) } }); }
  return out;
}
// The hall's plinths (layout 1): [{ x, y }] along both rows, the window's column left open on the north row.
export function hallPlinths(G = MITRE.ground.hall, P = MITRE.points.hall) {
  const out = []; for (const y of G.rows) for (let x = G.from; x <= G.to; x += G.every) { if (y === G.rows[0] && Math.abs(x - P.window.x) <= 1) continue; out.push({ x, y }); } return out;
}
// Which plinth holds the blank figure in green (one of the south row's, by the seed).
export function blankPlinth(seed, G = MITRE.ground.hall) { const P = hallPlinths(G).filter((p) => p.y === G.rows[1]); return P.length ? hashSeed(`${seed}:mitre:blank`) % P.length + hallPlinths(G).length - P.length : -1; }
// Lay one of the Mitre's floors over the Mitre's section (in place). Every tile is laid afresh; objects and spawns are cleared (the
// stairs, generals and things are laid at load: mitre-run.ts). Returns map.mitre.
export function applyMitre(map, seed, rx, ry, step) {
  const floor = MITRE.floors.includes(step?.floor) ? step.floor : "foot", layout = step?.layout || MITRE.layout, G = MITRE.ground[floor];
  const kind = new Array(1024).fill("sutureWall"), set = (x, y, k) => { if (x >= 0 && y >= 0 && x < W && y < W) kind[idx(x, y)] = k; }, rect = (r, k) => { for (let y = r[1]; y <= r[3]; y++) for (let x = r[0]; x <= r[2]; x++) set(x, y, k); };
  const M = { v: 1, layout, floor, air: [] };
  if (floor === "foot") { rect(G.hall, "porcelainCourt"); for (let y = G.hall[1]; y <= G.hall[3]; y++) set(16, y, "sinewVein"); for (const [x, y] of G.pillars) set(x, y, "porcelainBlock"); }
  else if (floor === "court") {
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) if (Math.hypot(x - G.c.x, y - G.c.y) <= G.r) set(x, y, "porcelainCourt");
    const K = courtKilns(G); M.kilns = K.map((k) => ({ x: k.x, y: k.y })); M.channels = K.map((k) => ({ ...k.channel }));
    for (const ch of M.channels) { const n = Math.ceil(Math.hypot(ch.x1 - ch.x0, ch.y1 - ch.y0) * 2); for (let i = 0; i <= n; i++) set(Math.round(ch.x0 + (ch.x1 - ch.x0) * i / n), Math.round(ch.y0 + (ch.y1 - ch.y0) * i / n), "sinewVein"); }
    for (const k of K) for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) set(k.x + dx, k.y + dy, "porcelainBlock");
  }
  else if (floor === "hall") { rect(G.hall, "porcelainCourt"); for (let x = G.hall[0]; x <= G.hall[2]; x++) set(x, 16, "sinewVein"); M.plinths = hallPlinths(G); for (const p of M.plinths) set(p.x, p.y, "porcelainBlock"); M.blank = blankPlinth(seed, G); }
  else if (floor === "span") {
    for (let i = 0; i < 1024; i++) kind[i] = "porcelainBlock"; // the air round the span (drawn as the drop to the city: mitre-render.ts)
    rect(G.landing, "porcelainCourt"); rect(G.shoulder, "porcelainCourt"); rect([G.span[0], G.y0, G.span[1], G.y1], "silverPlate");
    for (let y = G.y0; y <= G.y1; y++) { set(G.span[0], y, "sinewVein"); set(G.span[1], y, "sinewVein"); }
    M.segments = G.segments.map((s) => [s[0], s[1]]); M.span = [G.span[0], G.span[1]];
    for (let y = 0; y < W; y++) for (let x = 0; x < W;) { if (walk(kind[idx(x, y)])) { x++; continue; } let e = x; while (e + 1 < W && !walk(kind[idx(e + 1, y)])) e++; M.air.push([x, y, e, y]); x = e + 1; } // the air in runs a row (bounded: at most 3 a row)
  }
  else if (floor === "stair") { for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) if (Math.hypot(x - G.c.x, y - G.c.y) <= G.r) set(x, y, "porcelainCourt"); for (let y = G.c.y + 1; y <= G.c.y + 6; y++) set(G.c.x, y, "sinewVein"); }
  else M.crown = crownGround(kind); // phase 4b: the Crown (crown-finale.ts): the rose floor, the parapet, the cloud
  const T = map.tiles, K = MACHINE_HOMEWORLD;
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const i = idx(x, y), t = T[i], k = kind[i], detail = hashSeed(`${seed}:mitre:${layout}:${floor}:${x},${y}`) % 997;
    for (const key of Object.keys(t)) if (key !== "x" && key !== "y") delete t[key];
    Object.assign(t, { kind: k, landscape: K.id, elev: k === "sutureWall" ? K.wall.levels : 0, detail, blocked: BLOCKED.has(k) });
    if (k === "sutureWall") t.mhPart = "wall";
  }
  map.objects = []; map.enemySpawns = []; map.watcherPlaced = true; map.exits = {};
  map.mitre = M;
  return M;
}
// The bridge's section and its top (where the Wayfarer comes back out): the Great Kiln section toward the chain's bearing. Pure.
export const mitreBridge = (seed, bearing) => bridgeSection(seed, bearing);

// ---------------------------------------------------------------- the compass inside (calcine.ts sinterTarget)
// Inside the Mitre, the next thing on the floor the journey stands on: the stair up, a general still standing, the leaf, the window back,
// the Crown's door. { area, rx, ry, x, y, kind, name } (navigationTargets' guidance shape), or null when not inside.
export function mitreTarget(save) {
  const c = save?.calcine, m = c?.mitre; if (!m?.entered) return null; const h = homeworldCentre(save.seed), P = MITRE.points, N = MITRE.names, g = m.generals;
  const at = (s, name) => ({ area: "overworld", rx: h.rx, ry: h.ry, x: s.x, y: s.y, kind: "guidance", name });
  const k0 = m.crown; if (k0?.book && !k0.gone && m.floor !== "crown") return m.floor === "foot" ? at(P.foot.out, N.out) : m.floor === "span" ? at(P.span.window, N.windowIn) : at(P[m.floor].down, N.down); // phase 4b: down and out, toward the Saggars
  if (m.floor === "foot") return at(P.foot.up, N.up);
  if (m.floor === "court") return g.glazier ? at(P.court.up, N.up) : at(P.court.glazier, N.glazier);
  if (m.floor === "hall") return g.concord ? at(P.hall.up, N.up) : at(P.hall.concord, N.concord);
  if (m.floor === "span") return !g.ligature ? at(P.span.ligature, N.ligature) : !m.leaf ? at(P.span.leaf, N.leaf) : at(P.span.window, N.windowIn);
  const k = m.crown, CN = CROWN.names, CP = CROWN.points;
  if (m.floor === "crown") return !k?.felled ? at(CP.queen, CN.queen) : !k.amos ? at(CP.amos, CN.amos) : !k.book ? at(CP.book, CN.book) : k.gone && !k.ending ? at(CP.dorcas, CN.dorcas) : at(CP.down, N.down); // phase 4b
  return at(P.stair.door, N.door);
}
// The Lead's line for the Mitre (calcine.ts sinterLead), or null before it is entered.
export function mitreLeadLine(save) {
  const m = save?.calcine?.mitre; if (!m?.entered) return null; const g = m.generals, k = m.crown, CL = CROWN.text.lead;
  if (k?.felled) return k.ending ? CL.done : k.gone ? CL.dorcas : k.book ? CL.saggars : k.amos ? CL.book : CL.amos; // phase 4b: after her fall
  if (m.floor === "crown") return CL.fight;
  if (!g.glazier) return "Inside the White Mitre. The Glazier holds the Kiln Court above the Foot Hall: its glaze hardens into walls, and the walls burst. Its glost coat breaks under heavy blows.";
  if (!g.concord) return `The Kiln Court is quiet. The Concord stands in the Hall of Likenesses: five figures, one red seam. Strike the seamed one; the others take only a share.${g.ligature ? "" : " Out of the Hall's window, something hangs in the cables of the Sinew Span."}`;
  if (!m.stair) return "The Hall is quiet. The stair at its far end goes on up toward the Crown.";
  return `The Crown Stair: a round white door, shut from above. Whatever is up there is the next thing.${g.ligature ? (m.leaf ? "" : " Out on the span's shoulder, a loose leaf is still pinned by the wind.") : " Out of the Hall's window, the Ligature still hangs in the cables of the Sinew Span."}`;
}
