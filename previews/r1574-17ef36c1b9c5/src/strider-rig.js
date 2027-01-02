// The Strider Rig (Tim, 2026-11-30). A small three-legged spider mech the Wayfarer rides: her upper body stays hers, and from the
// waist down she walks on three spindly legs. It is an item on the quick slots (A to D set to Item, chosen in Pack → Supplies,
// spell-slots.ts BUTTON_ITEMS) like the Infector Mite, but it is never spent: a press mounts it, the next press steps off.
//
// While riding:
// - Gatling: every attack (any accepted weapon press, swing, punch or shot: a new attack record, action-motion.ts
//   stampAttackVisual) fires a short burst from the hip gun along that attack's aim: `gatling.count` small bullets, `gatling.gap`
//   s apart, no more than one burst every `gatling.rate` s. Each bullet is a real shot with a real hitbox (`gatling.radius` past
//   the foe's body), flying `gatling.speed` tiles a second for `gatling.range` tiles; it stops on the first foe or a wall.
// - Rockets: while a foe is within `rockets.near` tiles the salvo clock runs; every `rockets.every` s it fires `rockets.count`
//   rockets at the nearest foes (the nearest again when fewer). Each flies `rockets.flight` s to the point the foe stood on when
//   it fired and bursts there for every foe within `rockets.radius` of that point. The telegraph is that circle and nothing
//   else (pink only where the blow lands).
// - Damage scales with the equipped weapon's stat (game.ts striderPower: `power.base` + the weapon's (or, with the tool out, the
//   tool's) stat bonus, x the melee glyphs' damage and armour attack damage); each bullet is `gatling.share` of it, each rocket
//   `rockets.share`. Tuned so the rig adds about 5% to a build's damage (tests/strider-rig.test.ts measures it).
// - Mobility: `climb` (1) height tier is stepped up without a jump (landscape.ts canStep, entity.stepUp), for every move,
//   dodges included, so a dodge along a slope of one tier a tile carries her up it; two tiers still stop her. Walking is
//   `speed` x as fast.
// - Burst dodge: every `dodge.burstEvery`th dodge while riding is `dodge.burstDistance` x as long (the same 260 ms at that
//   speed, through the same collision mover and lethal-ground rules as any dodge: no extra protection) with `dodge.burstIframes`
//   ms of i-frames, and a jet flame from the hips with a short smoke trail. The count is in the save (save.striderRig.dodges)
//   and clears when she steps off.
// - The robot and the power suit ride it too (the suit or the pod sits on the legs). It works in dungeons and in shallow water;
//   deep water (swimming, or the robot wading out of its depth), a boat, a beast mount or a sunken map puts her off it, and it
//   cannot be mounted there.
//
// Finding it (STRIDER_FIND): one wrecked rig per world in the open world, laid after generation as the very last object of its
// section (game.ts loadArea, after the plague-sower's cairn), on a section chosen from the seed by a versioned hash and recorded
// the first time: the first candidate not yet explored, so ground a journey has seen never changes. Taking it gives one rig and
// the recipe; Sela's forge then builds a spare from cinder iron (STRIDER_RECIPE), up to `cap` kept.
//
// Bounds: fixed pools per Game (gatling.pool bullets, rockets.pool rockets, dodge.puffs smoke puffs, one flame), made once and
// reused; target picks fill a fixed array; nothing is allocated per frame. Everything runs on the update's dt, so pause and
// background stop it exactly.
//
// Save (additive at schema 14, normalised by ensureStriderRig in freshSave and migrateSave): save.striderRig =
//   { v: 1, unlocked: bool (the recipe), riding: bool, dodges: 0..burstEvery-1, find: null | { v, i, rx, ry, state, x?, y? } },
// and save.consumables.striderRig (rigs kept). Exact resume: riding and the dodge count are durable; the salvo clock, the burst's
// cooldown and a burst dodge under way are playerRuntime.striderRig; shots in flight are runtime only (dropped on reload, as the
// Ki Blast's shot is).
import { homePass, registerFindObject } from "./relic-hunter.js?v=r1574-17ef36c1b9c5"; // re-homing's pass-on (2026-12-21)
import { activeSkill } from "./items.js?v=r1574-17ef36c1b9c5"; // Double Major (2026-12-12): either active-skill slot
import { hashSeed } from "./random.js?v=r1574-17ef36c1b9c5";

export const STRIDER_RIG = Object.freeze({
  v: 1, item: "striderRig", name: "Strider Rig",
  text: "A little three-legged walker you ride from the waist down. Press its slot to climb on or off. While you ride, a hip gatling fires a short burst with every attack and a rack of small rockets salvos at foes near you; it steps up one height without a jump, and every fifth dodge is a jet-boosted burst.",
  cap: 2, // rigs kept (the find gives one; Sela builds a spare)
  speed: 1.05, // walking pace while riding
  climb: 1, // height tiers stepped up without a jump
  // The rig's damage follows the build: it reads the Wayfarer's own damage rate (every point her blows, shots, spells and damage
  // over time take off foes, the rig's own excluded), averaged over `window` s. A burst is `gatling.share` of that rate for the
  // time since the last burst (at most `gatling.cover` s), a rocket `rockets.share` of it for the salvo's `every` s, split among
  // the shots. Before her damage has a rate (none dealt yet while riding) a shot is the floor: `floor` x (base + the equipped weapon's stat bonus, x melee glyph damage x armour
  // attack damage), game.ts striderPower, which scales with that stat.
  power: Object.freeze({ base: 8, window: 4, floor: .05 }),
  gatling: Object.freeze({ rate: .4, count: 3, gap: .05, share: .034, cover: 1, spread: .07, speed: 15, range: 6, radius: .16, pool: 12 }),
  rockets: Object.freeze({ every: 6, near: 7, count: 3, share: .022, radius: .8, flight: .7, arc: .9, pool: 6 }),
  // Plating (Tim, 2026-11-30: "works like the power armor and robot"): while riding, the rig takes `soak` of every blow to the
  // rider into its plating, which holds `share` x the rider's maximum health (save.striderRig.plate is its fill, 0..1, so it keeps
  // pace with her). At 0 the rig breaks: she is set down and it cannot be ridden until rebuilt from `rebuild` cinder iron (a press
  // of its slot in the field, or Sela's forge).
  // Like the robot (Tim, 2026-12-23: "it should function similarly to the robot... I should just be able to keep using it. And
  // it'll just keep running... if it needs repairing or rebuilt, it'll do the auto build thing"; vehicle-gates.ts MECH_POWER
  // replate/replateDelay, MECH.plateRegen): plating that gives out while she carries `rebuild` cinder iron spends it at once and
  // she STAYS ON; the rig re-forges over `reforge` s (save.striderRig.reforgeIn), and until then it soaks nothing. Only with too
  // little iron does it break and set her down, as before. Off the rig its plating regrows from empty to whole over `regrow` s.
  // A press on a broken rig rebuilds it and climbs on in one. Put off by the ground (deep water, a boat, a beast, a sunken map),
  // she climbs back on by herself once the ground allows (`resume`); only her own press, or a break, clears that. A death keeps
  // her on it (as a death keeps the robot up).
  plate: Object.freeze({ share: .5, soak: .22, rebuild: 4, reforge: 20, regrow: 20 }),
  // Wall climbing (Tim, 2026-11-30; final rules 2026-12-02): riding with Stegosaur's Grip (echoes.ts WALL_CLING) set, a JUMP into a
  // wall the cling could take grabs it, exactly as the Grip's own cling starts (walking or holding into a wall never does). The
  // same surfaces and exclusions: never a Great Castle's or sealed tower's tiles, nor a Pentagon but its outer faces and a
  // balcony's side, never higher than its cap. On the wall the stick is read as the screen shows it: up climbs `speed` levels a
  // second (where the ground has real levels), down climbs down, left and right move the rig along a wall ahead or behind at
  // `along` x the stick (a side wall runs up and down the screen: there up and down are the climb). It climbs at most `maxRise`
  // levels over the ground it set out from (the drone's lift: vehicle-gates.ts DRONE_LIFT.max) and tops out onto a ledge it
  // reaches (carried `topMs` ms onto it). `seconds` of climbing in all, counted until the rig stands on ground again. When it stops climbing (the stick let
  // go, pushed off a side wall, Jump, the seconds spent, a dodge or a blow, the rig put off, the wall gone) it never falls: it
  // SLIDES down the wall, easing (`slideEase` levels a second each second) up to `slide` levels a second, the stick moving it
  // along, and sets the rider down at the wall's foot with no fall damage. The robot and the power suit climb it too (game.ts
  // rigClimb*). It replaces the cling while riding. The stick is the screen's in both views: in Close View screen up is where the
  // camera looks, so a wall the camera faces is climbed by pushing toward it, and left and right run along it (2026-12-27). A Jump
  // within `jumpGrace` ms of the grab (a double jump's second press) keeps the hold; a later Jump lets go as before.
  // Tim, 2026-12-27 ("it should be like five seconds since we're doing a lot more traversal"): the climb is held by its `seconds`
  // alone; `maxRise` is no longer the drone's 5 levels but a far ceiling only (a Pentagon's cap still holds).
  // `topIn` (2026-12-28, the great tree's limbs are one or two tiles wide): over the top the rig is carried onto the ledge only until her
  // feet are `topIn` of a tile onto it, and stands there (game.ts rigTopLanded); before, a let-go stick kept the carry going to the
  // jump's end, across the limb and off its far side.
  // `withDrone` (Tim, 2026-12-28, the great tree with the drone up and the rig ridden): the drone flying beside her no longer stops the
  // climb. A Jump into a wall grabs it as without the drone; on the wall Jump lets go as before (never the drone's lift); off a wall a
  // second Jump in the air is the drone's lift, and a lift in flight never grabs a wall (game.ts rigClimbReady).
  wallClimb: Object.freeze({ withDrone: true, topIn: .45, jumpGrace: 350, seconds: 5, speed: 1.5, along: .55, maxRise: 64, slide: 3.5, slideEase: 14, into: .3, gripMs: 520, topMs: 220, std: .62, reach: .7, tilt: -.85, gait: 5 }), // the look: Standard View sets the feet on a side wall's face `std` x the rig's spread out from the hub, `reach` x its height apart up it (and reaches them that far up or down a wall ahead or behind); Close View tilts the rig `tilt` radians nose up the wall; the legs step `gait` radians a level climbed
  dodge: Object.freeze({ burstEvery: 5, burstDistance: 1.7, burstIframes: 480, flame: .42, puffs: 8, puffEvery: .035, puffLife: .45 }),
  // The look. Standard View: the saddle is `lift` tiles up and the rider sits `sink` below that (her waist on it, her shins
  // hanging below the hub), the legs reach `reach` out to a knee `knee` above the hub. Close View:
  // the rider's hips (and the robot's dome) sit `seat` tiles up on the saddle. The gait (both views): each leg lifts in turn, the
  // body bobs `bob` tiles at each plant, weighted by pace; standing, a slow `idle` shuffle (pace weight `idle.pace`, a cycle every
  // `idle.ms`); a dodge scurries (`dodge` ms a cycle). Climbing on, the rider settles: she starts `settle.drop` tiles high and
  // eases down onto the saddle over `settle.s` s. Reduced motion: no gait, no bob, no shuffle, no settle.
  // Standard View draws the rig's heights (its hub, saddle, knees and the robot's dome's seat) at `std` of those sizes, so the knees
  // come up to about the rider's chest (Tim, 2026-11-30: the legs were too big), and its spread across at `stdWide`, so the legs
  // still show either side of her; she still sits on the saddle (her waist `sink` below it). The robot and the power suit sit too
  // (Tim, 2026-12-02: they read as standing): the suit's waist is `seated.suit` up its figure, so it sinks that far onto the
  // saddle, drawn only down to it (renderer.ts clips it there), its thighs and knees forward over the saddle and its shins hanging
  // behind the hub (drawStriderSeatStd); the robot's capsule sits `seated.dome` down into the hub, a short seated hull `seated.domeH` tall (its standing hull is .78; Tim 2026-12-02: it towered over the small rig), its knee pods forward; their hub is a seat cup `seated.cup`
  // wide (x their size) round their base.
  // The burst dodge's look (`boost`, both views; Tim, 2026-11-30): the three legs gather toward the thrust and meet under the
  // hub, the rig lifted `lift` tiles on it, easing in over `in` s, held to `hold` s, easing out over `out` s (the flame's life,
  // dodge.flame, ends with it). Standard View: the feet meet `join` (x the rig's size) below the hub and `back` tiles behind it,
  // the knees drawn in to `knee` of their reach, and the jet fires from those joined feet. Close View: the front leg bends in
  // under the hub (`front`, radians about its hip) and the two back legs swing round behind (`yaw`) and trail out (`rear`), as
  // if the thrust swept them back; the rig turns toward the thrust (its rider keeps her own heading) and the jet fires from
  // the back of the hub between the trailing feet. Reduced motion: the gathered pose held still while the jet burns.
  view: Object.freeze({ lift: .32, sink: .17, reach: .7, knee: .46, seat: .78, closeScale: .92, std: .45, stdWide: .85, seated: Object.freeze({ suit: .34, dome: .03, cup: .3, depth: .09, shin: .09, domeH: .5, domeW: .27 }), bob: .035, idle: Object.freeze({ pace: .14, ms: 1400 }), dodge: 90, settle: Object.freeze({ s: .4, drop: .08 }),
    boost: Object.freeze({ in: .07, hold: .26, out: .16, lift: .12, join: .34, back: .2, depth: .3, knee: .45, front: 1.15, rear: .45, yaw: .7 }),
    // Ember Form while riding (Tim, 2026-11-30): the rig grows with her by Ember Form's own scale (`ember.base` + `ember.rank` x
    // its rank, the factor both views already grow her by: renderer.ts actor scale, close-view-player-presentation.ts
    // playerFormPresentation) and turns into a burly mech lower body that takes her legs: a hip shell round her waist and three
    // thick plated legs. The change runs over `s` s each way (eased); reduced motion swaps it at once. Standard View: the legs
    // `thick` x as heavy, the knees `knee` x, the shell `shell` [width, depth below the hub] x her size. Close View: the mech
    // (close-view-companion-models.ts striderMech) fades in over the rig as it grows, and she stands in it (her base `sink`
    // tiles: the shell takes her to the hips) rather than sitting on the saddle. Only the Wayfarer: the robot and the power suit
    // do not take Ember Form's look (both views draw them as they are), so their rig stays the plain one.
    ember: Object.freeze({ base: 1.25, rank: .05, s: .45, thick: 2.4, knee: 1.8, shell: Object.freeze([.27, .14]), sink: 0 }) }),
  colors: Object.freeze({ mech: Object.freeze({ plate: "#3d4248", plateHi: "#7a828b", dark: "#1d2024", glow: "#ff7a2a", hot: "#ffd08a", joint: "#b0602a" }), leg: "#5d6670", legDark: "#2f343a", legHi: "#a3abb4", piston: "#d8dee5", foot: "#9aa3ac", seat: "#5a3e2b", dome: "#9aa3ac", domeDark: "#4b525a", joint: "#c9a24a", hub: "#4b525a", cowl: "#5d6670", cowlHi: "#aab3bc", gun: "#23272c", bullet: "#ffe08a", rocket: "#d8dee5", trail: "#ffb05a", tele: "rgba(255,96,170,", flame: "#ffb347", flameHot: "#fff1b8", smoke: "rgba(150,150,150," }),
  say: Object.freeze({
    on: "You climb onto the Strider Rig.",
    off: "You step down from the Strider Rig.",
    none: "You have no Strider Rig.",
    deep: "Too deep for the rig's legs: you cannot ride it in deep water.",
    slipped: "The water is too deep for the rig: you slip off it.",
    boat: "The rig cannot ride aboard a boat.",
    mount: "Not while riding a beast.",
    sunk: "The rig cannot walk down here.",
    burst: "Burst dodge!",
    broke: "The rig's plating gives out: its legs fold and you are set down. Rebuild it from cinder iron (its slot, or Sela's forge).",
    broken: (n) => `The rig is broken. Rebuilding it takes ${n} cinder iron.`,
    rebuilt: (n) => `You rebuild the Strider Rig's plating (${n} cinder iron). Press again to climb on.`,
    rebuiltOn: (n) => `You rebuild the Strider Rig's plating (${n} cinder iron) and climb on.`,
    stripped: (n, s) => `The rig's plating breaks, but you stay on: it re-forges from ${n} cinder iron in ${s}s, and until then blows reach you.`,
    replated: "The rig's plating is re-forged.",
    back: "You climb back onto the Strider Rig.",
    stay: "You leave the Strider Rig off. Press again to climb on.",
  }),
});
export const STRIDER_FIND = Object.freeze({
  v: 1, key: "strider-rig-find:v1", // a new placement rule takes a new key, never a change to this one
  ring: Object.freeze({ min: 12, max: 24 }), // sections from Ember Refuge (|rx| + |ry|)
  tries: 64, scent: 2, away: 5, edge: 2,
  name: "A wrecked Strider Rig", opened: "A rig's bare chassis",
  drawn: 1.5,
});
export const STRIDER_RECIPE = Object.freeze({ cinderIron: 16, makes: 1 }); // Sela's forge, once a rig was found

const plain = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const num = (v, lo, hi, d = 0) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };
const whole = (v) => Math.max(0, Math.min(STRIDER_RIG.cap, Math.floor(Number(v) || 0)));
export const rigsKept = (save) => whole(save?.consumables?.[STRIDER_RIG.item]);

// ---------------------------------------------------------------- the save
function normalFind(f) {
  if (!plain(f) || !Number.isInteger(f.rx) || !Number.isInteger(f.ry) || !["waiting", "opened"].includes(f.state)) return null;
  const out = { ...f, v: STRIDER_FIND.v, i: Math.max(0, Math.floor(Number(f.i) || 0)) };
  if (!(Number.isFinite(out.x) && Number.isFinite(out.y))) { delete out.x; delete out.y; }
  return out;
}
export function ensureStriderRig(save) {
  if (!save || typeof save !== "object") return null;
  const raw = plain(save.striderRig) ? save.striderRig : {};
  save.striderRig = { ...raw, v: 1, unlocked: raw.unlocked === true, riding: raw.riding === true, plate: num(raw.plate, 0, 1, 1), broken: raw.broken === true, dodges: Math.floor(num(raw.dodges, 0, STRIDER_RIG.dodge.burstEvery - 1)), find: normalFind(raw.find) };
  if (plain(save.consumables) && STRIDER_RIG.item in save.consumables) save.consumables[STRIDER_RIG.item] = rigsKept(save);
  const R = save.striderRig; // 2026-12-23 (additive): the re-forge under way and the climb back on (STRIDER_RIG.plate)
  if (Object.hasOwn(R, "reforgeIn")) { const left = num(R.reforgeIn, 0, STRIDER_RIG.plate.reforge); if (left > 0 && !R.broken) R.reforgeIn = left; else delete R.reforgeIn; }
  if (Object.hasOwn(R, "resume")) { if (R.resume === true && !R.broken && !R.riding) R.resume = true; else delete R.resume; }
  if (R.reforgeIn > 0) R.plate = 0;
  if (save.striderRig.broken) save.striderRig.plate = 0;
  if (save.striderRig.riding && (!rigsKept(save) || save.striderRig.broken)) save.striderRig.riding = false;
  return save.striderRig;
}
const record = (save) => (plain(save?.striderRig) && save.striderRig.v === 1 ? save.striderRig : ensureStriderRig(save));
export const striderRiding = (save) => save?.striderRig?.riding === true;
export const striderRecipeOpen = (save) => record(save)?.unlocked === true;

// ---------------------------------------------------------------- the forge (Sela's)
export function forgeStriderRig(save) {
  const R = STRIDER_RECIPE, m = (save.materials ||= {}), iron = Math.max(0, Number(m.cinderIron) || 0), have = rigsKept(save);
  if (!striderRecipeOpen(save)) return { ok: false, message: "Find a wrecked Strider Rig first: its chassis teaches Sela the build." };
  if (have + R.makes > STRIDER_RIG.cap) return { ok: false, message: `You keep as many rigs as you can (${STRIDER_RIG.cap}).` };
  if (iron < R.cinderIron) return { ok: false, message: `A Strider Rig takes ${R.cinderIron} cinder iron (you have ${iron}).` };
  m.cinderIron = iron - R.cinderIron; (save.consumables ||= {})[STRIDER_RIG.item] = have + R.makes;
  return { ok: true, message: `Sela rivets a Strider Rig together (${have + R.makes} kept).` };
}

// ---------------------------------------------------------------- the find
export function striderFindCandidate(seed, i) {
  const h = hashSeed(`${seed}:${STRIDER_FIND.key}:${i}`), R = STRIDER_FIND.ring, d = R.min + (h % (R.max - R.min + 1)), t = (h >>> 8) % (4 * d), q = Math.floor(t / d), k = t % d;
  return q === 0 ? { rx: d - k, ry: k } : q === 1 ? { rx: -k, ry: d - k } : q === 2 ? { rx: k - d, ry: -k } : { rx: k, ry: k - d };
}
export function chooseStriderFind(save, from = 0) {
  const F = record(save); if (!F) return null;
  if (F.find && from <= F.find.i) return F.find;
  const explored = plain(save.explored) ? save.explored : {};
  for (let i = from; i < from + STRIDER_FIND.tries; i++) { const c = striderFindCandidate(save.seed, i); if (!explored[`${c.rx},${c.ry}`]) return (F.find = { v: STRIDER_FIND.v, i, rx: c.rx, ry: c.ry, state: "waiting" }); }
  return F.find = null;
}
const HAZARD = /water|lava|pit|chasm|canyon|void|Gate|wall|Wall|sea|Sea|shoal|marsh|ice/;
function openSpot(map, seed, rx, ry) {
  const w = map.width || Math.round(Math.sqrt(map.tiles.length)) || 32, h = Math.floor(map.tiles.length / w), entry = map.entry || { x: w / 2, y: h / 2 }, E = STRIDER_FIND.edge;
  const taken = new Set((map.objects || []).map((o) => `${Math.round(o.x)},${Math.round(o.y)}`)), open = [];
  for (const t of map.tiles) if (t && !t.blocked && !t.environment && !t.structure && !t.chasm && !t.elev && t.x >= E && t.y >= E && t.x < w - E && t.y < h - E && Math.hypot(t.x - entry.x, t.y - entry.y) >= STRIDER_FIND.away && !taken.has(`${t.x},${t.y}`) && !HAZARD.test(String(t.kind))) open.push(t);
  return open.length ? open[hashSeed(`${seed}:${STRIDER_FIND.key}-at:${rx},${ry}`) % open.length] : null;
}
export const striderWreckObject = (find) => ({ id: `strider-wreck:${find.rx},${find.ry}`, kind: "striderWreck", name: find.state === "opened" ? STRIDER_FIND.opened : STRIDER_FIND.name, x: find.x, y: find.y, state: find.state === "opened" ? "opened" : "closed", actions: find.state === "opened" ? [] : ["open"], actionLabels: { open: "Salvage the Strider Rig" } });
// The open world's wreck (game.ts loadArea, the very last object laid in a section). `firstSeen`: no atlas record of this section
// before this load. A waiting site that is a town, or has no open ground, passes to the next candidate.
export function layStriderFind(map, save, rx, ry, firstSeen) {
  if (!map?.tiles?.length) return null;
  const f = chooseStriderFind(save); if (!f || f.rx !== rx || f.ry !== ry || f.home?.in) return null; /* phase 2: one kept in a crossing is laid there (treasure-annex.ts) */
  if (!Number.isFinite(f.x)) {
    const at = firstSeen && !map.settlement ? openSpot(map, save.seed, rx, ry) : null;
    if (!at) { if (!homePass(save, f, "striderRig")) chooseStriderFind(save, f.i + 1); return null; } /* a re-homed site passes on round its new place (relic-hunter.ts RELIC_LEADS.rehome) */
    f.x = at.x; f.y = at.y;
  }
  if (map.objects?.some((o) => o.kind === "striderWreck")) return null;
  const o = striderWreckObject(f); (map.objects ||= []).push(o); return o;
}
export function striderScent(save, rx, ry) {
  const f = save?.striderRig?.find; if (!f || f.state !== "waiting") return null;
  const dx = f.rx - rx, dy = f.ry - ry; if ((!dx && !dy) || Math.max(Math.abs(dx), Math.abs(dy)) > STRIDER_FIND.scent) return null;
  const way = `${dy < 0 ? "north" : dy > 0 ? "south" : ""}${dx > 0 ? "east" : dx < 0 ? "west" : ""}`;
  return `Hot oil and gun-smoke on the wind, and a faint ticking of servos: something mechanical lies to the ${way}, no more than ${STRIDER_FIND.scent} sections off.`;
}
export function openStriderWreck(save, o) {
  const F = record(save), f = F?.find;
  if (o?.kind !== "striderWreck" || !f) return { ok: false, first: false, message: "Nothing here to salvage." };
  Object.assign(o, { state: "opened", actions: [], name: STRIDER_FIND.opened });
  if (f.state === "opened") return { ok: true, first: false, message: "Only the bare chassis is left." };
  f.state = "opened"; F.unlocked = true;
  const c = (save.consumables ||= {}), have = rigsKept(save); c[STRIDER_RIG.item] = Math.min(STRIDER_RIG.cap, have + 1);
  return { ok: true, first: true, message: `A wrecked Strider Rig: its legs still work. You take it (set it on a slot set to Item; press to climb on or off). Sela can build a spare from ${STRIDER_RECIPE.cinderIron} cinder iron.` };
}

// ---------------------------------------------------------------- riding
// Why the rig cannot be ridden here now (null: it can). game supplies swimming, aboard, mountRide and map.
export function striderBlocked(game) {
  if (game.swimming === true) return "deep";
  if (game.save?.boat?.aboard) return "boat";
  if (typeof game.mountRide === "function" && game.mountRide()) return "mount";
  if (game.map?.underwater) return "sunk";
  return null;
}
function stepOff(game, why = null, resume = false) {
  const R = record(game.save); if (!R) return;
  R.riding = false; R.dodges = 0; if (resume) R.resume = true; else delete R.resume; // `resume`: put off by the ground, she climbs back on when it allows
  const K = game.strider; if (K) { K.salvo = 0; K.queue = 0; K.burst = false; K.cool = 0; K.morph = 0; }
  if (game.player) { game.player.stepUp = 0; game.player.burstDodge = false; }
  if (why) game.message = why;
}
// One press of a slot set to Item with the rig chosen (game.ts useConsumable). { ok, message }.
export function toggleStrider(game) {
  const save = game.save, R = record(save);
  if (R.riding) { stepOff(game); return { ok: true, message: STRIDER_RIG.say.off }; }
  if (R.resume) { delete R.resume; return { ok: true, message: STRIDER_RIG.say.stay }; } // waiting to climb back on: the press says no more
  if (!(rigsKept(save) > 0)) return { ok: false, message: STRIDER_RIG.say.none };
  const why = striderBlocked(game);
  let said = STRIDER_RIG.say.on;
  if (R.broken) { const r = rebuildStriderRig(save); if (!r.ok || why) return { ok: r.ok, message: r.message }; said = STRIDER_RIG.say.rebuiltOn(STRIDER_RIG.plate.rebuild); } // a broken rig: the press rebuilds it (iron permitting) and climbs on (2026-12-23)
  if (why) return { ok: false, message: STRIDER_RIG.say[why] };
  mount(game);
  return { ok: true, message: said };
}
function mount(game) {
  const R = record(game.save); delete R.resume;
  R.riding = true; R.dodges = 0; const K = pool(game); K.salvo = 0; K.queue = 0; K.seen = game.player?.attackVisual || null; K.dps = 0; K.own = 0; K.stamp = (K.stamp + 1) % 1e9; K.since = STRIDER_RIG.gatling.cover; K.settle = STRIDER_RIG.view.settle.s;
}
// Plating: the share of a blow to the rider the rig takes (game.ts, after a frame's damage). { kept, broke }.
export const striderPlateCapacity = (save) => Math.max(1, (Number(save?.maxHp) || 100) * STRIDER_RIG.plate.share);
export function striderAbsorb(game, loss) {
  const R = record(game.save); if (!R?.riding || R.broken || !(loss > 0) || R.reforgeIn > 0) return { kept: loss, broke: false }; // re-forging: bare, blows reach her
  const cap = striderPlateCapacity(game.save), have = num(R.plate, 0, 1, 1) * cap, /* a record never normalised reads as whole, never NaN */ take = Math.min(have, loss * STRIDER_RIG.plate.soak);
  R.plate = Math.max(0, (have - take) / cap);
  if (R.plate <= 1e-9) {
    const P = STRIDER_RIG.plate, m = (game.save.materials ||= {}), iron = Math.max(0, Number(m.cinderIron) || 0); R.plate = 0;
    if (iron >= P.rebuild) { m.cinderIron = iron - P.rebuild; R.reforgeIn = P.reforge; game.message = STRIDER_RIG.say.stripped(P.rebuild, P.reforge); return { kept: loss - take, broke: false, stripped: true }; } // like the robot: she stays on
    R.broken = true; delete R.reforgeIn; stepOff(game, STRIDER_RIG.say.broke); return { kept: loss - take, broke: true };
  }
  return { kept: loss - take, broke: false };
}
// Rebuilding a broken (or worn) rig's plating to full from STRIDER_RIG.plate.rebuild cinder iron. { ok, message }.
export function rebuildStriderRig(save) {
  const R = record(save), need = STRIDER_RIG.plate.rebuild, m = (save.materials ||= {}), iron = Math.max(0, Number(m.cinderIron) || 0);
  if (!(rigsKept(save) > 0)) return { ok: false, message: STRIDER_RIG.say.none };
  if (!R.broken && R.plate >= 1) return { ok: false, message: "The rig's plating is whole." };
  if (iron < need) return { ok: false, message: STRIDER_RIG.say.broken(need) + ` You have ${iron}.` };
  m.cinderIron = iron - need; R.plate = 1; R.broken = false; delete R.reforgeIn; return { ok: true, message: STRIDER_RIG.say.rebuilt(need) };
}
export function dismountStrider(game, why = null) { if (striderRiding(game.save)) stepOff(game, why); }
// A dodge was accepted (game.ts, after combat.ts dodge). Returns true when it is a burst dodge.
export function striderDodge(game, now) {
  const R = record(game.save), p = game.player; if (!p) return false;
  p.burstDodge = false; if (!R?.riding) return false;
  const D = STRIDER_RIG.dodge; R.dodges = (Math.floor(num(R.dodges, 0, D.burstEvery - 1)) + 1) % D.burstEvery;
  if (R.dodges !== 0) return false;
  p.burstDodge = true; if (game.extendDodgeGuard) game.extendDodgeGuard(now + D.burstIframes, true); else p.invulnerableUntil = Math.max(Number(p.invulnerableUntil) || 0, now + D.burstIframes); // DODGE_GUARD: the burst (one dodge in five) is always guarded, and the recharge counts from its end
  const K = pool(game), F = K.flame; F.on = true; F.life = D.flame; F.dx = Number(p.dodgeX) || 0; F.dy = Number(p.dodgeY) || 1; K.puffAt = 0;
  return true;
}
// The dodge's speed scale this frame (1 off the rig or on an ordinary dodge).
export const striderDodgeScale = (p) => (p?.burstDodge === true ? STRIDER_RIG.dodge.burstDistance : 1);

// ---------------------------------------------------------------- the pools (runtime)
const freshShot = () => ({ on: false, x: 0, y: 0, dx: 1, dy: 0, left: 0, power: 0 });
const freshRocket = () => ({ on: false, sx: 0, sy: 0, tx: 0, ty: 0, t: 0, power: 0, burst: 0 });
export function createStriderPool() {
  const G = STRIDER_RIG.gatling, Rk = STRIDER_RIG.rockets, D = STRIDER_RIG.dodge;
  return { shots: Array.from({ length: G.pool }, freshShot), rockets: Array.from({ length: Rk.pool }, freshRocket), puffs: Array.from({ length: D.puffs }, () => ({ on: false, x: 0, y: 0, life: 0 })),
    flame: { on: false, life: 0, dx: 0, dy: 1 }, settle: 0, morph: 0, ember: 1, pick: new Array(Rk.count).fill(null), seen: null, dps: 0, own: 0, stamp: 1, since: 0, salvo: 0, queue: 0, gapLeft: 0, cool: 0, aimX: 1, aimY: 0, power: 0, puffAt: 0, map: null, burst: false, phase: 0, px: 0, py: 0, moving: false };
}
const pool = (game) => (game.strider ||= createStriderPool());
const foeOk = (game, e) => (typeof game.miteFoeOk === "function" ? game.miteFoeOk(e) : !!e && !e.dead && e.hp > 0);
const bodyR = (e) => Math.max(.28, Number(e?.bodyRadius) || .38);
const blocked = (game, x, y) => { const M = game.map, w = M?.width || 32, t = M?.tiles?.[Math.floor(y + .6) * w + Math.floor(x + .5)]; return !t || t.blocked === true; };
const statPower = (game) => Math.max(0, Number(typeof game.striderPower === "function" ? game.striderPower() : STRIDER_RIG.power.base) || 0);
// One bullet's blow for a burst covering `cover` s, and one rocket's.
export const striderBulletPower = (game, K, cover) => { const G = STRIDER_RIG.gatling; return K.dps > 1 ? K.dps * G.share * Math.min(G.cover, Math.max(0, cover)) / G.count : statPower(game) * STRIDER_RIG.power.floor; };
export const striderRocketPower = (game, K) => { const R = STRIDER_RIG.rockets; return K.dps > 1 ? K.dps * R.share * R.every / R.count : statPower(game) * STRIDER_RIG.power.floor; };
// Each foe's last-seen health for the damage rate, kept here (a WeakMap: nothing is written onto foes, so nothing reaches area
// snapshots or saves; a foe gone from the game is collected with its record).
const RATE_SEEN = new WeakMap();
// The Wayfarer's damage rate while riding: what foes lost since last frame, less the rig's own blows (K.own), averaged.
function trackRate(game, K, t) {
  let lost = 0; const st = K.stamp;
  for (const e of game.enemies || []) { if (!e || typeof e !== "object") continue; const hp = Math.max(0, Number(e.hp) || 0);
    let r = RATE_SEEN.get(e); if (!r) RATE_SEEN.set(e, r = { hp, stamp: st }); // one small record per foe, made once and reused; never on the foe itself
    else if (r.stamp === st) { const d = r.hp - hp; if (d > 0) lost += d; } else r.stamp = st;
    r.hp = hp; }
  lost = Math.max(0, lost - K.own); K.own = 0;
  if (t > 0) K.dps += (lost - K.dps * t) / STRIDER_RIG.power.window;
}
export const striderNoteOwn = (game, amount) => { const K = game?.strider; if (K && amount > 0) K.own += amount; };
function fireBullet(game, K, k) {
  const G = STRIDER_RIG.gatling, p = game.player; let s = null;
  for (const q of K.shots) if (!q.on) { s = q; break; }
  if (!s) { s = K.shots[0]; for (const q of K.shots) if (q.left < s.left) s = q; } // the oldest gives way
  const a = Math.atan2(K.aimY, K.aimX) + (k - (G.count - 1) / 2) * G.spread;
  s.on = true; s.dx = Math.cos(a); s.dy = Math.sin(a); s.x = p.x + s.dx * .3; s.y = p.y - .05 + s.dy * .3; s.left = G.range; s.power = K.power;
}
function fireSalvo(game, K) {
  const Rk = STRIDER_RIG.rockets, p = game.player, pick = K.pick; let n = 0;
  for (let k = 0; k < pick.length; k++) pick[k] = null;
  for (let k = 0; k < Rk.count; k++) { // the nearest foes not yet picked
    let best = null, bd = Infinity;
    for (const e of game.enemies || []) { if (!foeOk(game, e)) continue; const d = Math.hypot(e.x - p.x, e.y - p.y); if (d > Rk.near || d >= bd) continue; let dup = false; for (let j = 0; j < n; j++) if (pick[j] === e) dup = true; if (!dup) { bd = d; best = e; } }
    if (!best) break; pick[n++] = best;
  }
  if (!n) return 0;
  const P = striderRocketPower(game, K);
  for (let k = 0; k < Rk.count; k++) {
    const e = pick[k % n]; let r = null; for (const q of K.rockets) if (!q.on && !(q.burst > 0)) { r = q; break; } if (!r) break;
    r.on = true; r.burst = 0; r.sx = p.x; r.sy = p.y - .1; r.tx = e.x; r.ty = e.y; r.t = 0; r.power = P;
  }
  return Math.min(Rk.count, K.rockets.length);
}
const foeNear = (game, p) => { const near = STRIDER_RIG.rockets.near; for (const e of game.enemies || []) if (foeOk(game, e) && Math.hypot(e.x - p.x, e.y - p.y) <= near) return true; return false; };
// Every frame (game.ts update, after tickMites). Blows land through game.striderBlow(e, amount, now).
// Whether the rig needs its tick while she is off it (game.ts update): a re-forge, regrowth or a climb back on waiting.
export const striderTicks = (save) => { const R = save?.striderRig; return !!R && (R.riding === true || R.resume === true || R.reforgeIn > 0 || (!R.broken && R.plate < 1 && rigsKept(save) > 0)); };
// The plating's own clocks (STRIDER_RIG.plate): the re-forge, and regrowth off the rig. On the update's dt (pause stops them).
function tickPlate(game, R, t) {
  const P = STRIDER_RIG.plate;
  if (R.reforgeIn > 0) { R.reforgeIn = Math.max(0, R.reforgeIn - t); if (R.reforgeIn <= 0) { delete R.reforgeIn; R.plate = 1; if (R.riding) game.message = STRIDER_RIG.say.replated; } return; }
  if (!R.riding && !R.broken && R.plate < 1 && rigsKept(game.save) > 0) R.plate = Math.min(1, R.plate + t / P.regrow);
}
export function tickStrider(game, dt, now = 0) {
  const R = game.save?.striderRig, K = game.strider; if (!K && !striderTicks(game.save)) return;
  const S = pool(game), p = game.player, t = num(dt, 0, .25), G = STRIDER_RIG.gatling, Rk = STRIDER_RIG.rockets, D = STRIDER_RIG.dodge;
  if (R) tickPlate(game, R, t);
  if (R?.resume && !R.riding) { if (R.broken || !(rigsKept(game.save) > 0)) delete R.resume; else if (p && p.hp > 0 && !striderBlocked(game)) { mount(game); game.message = STRIDER_RIG.say.back; } } // put off by the ground: back on once it allows
  if (S.map !== game.map) { S.map = game.map; S.stamp = (S.stamp + 1) % 1e9; for (const q of S.shots) q.on = false; for (const q of S.rockets) { q.on = false; q.burst = 0; } for (const q of S.puffs) q.on = false; S.queue = 0; }
  const riding = R?.riding === true;
  if (riding) { const why = striderBlocked(game); if (why) stepOff(game, why === "deep" ? STRIDER_RIG.say.slipped : STRIDER_RIG.say[why], true); }
  const on = R?.riding === true && p && p.hp > 0;
  if (on) trackRate(game, S, t); else { S.dps = 0; S.own = 0; }
  if (p) p.stepUp = on ? STRIDER_RIG.climb : 0;
  // the gatling: a new attack record starts a burst
  const v = p?.attackVisual || null;
  if (v !== S.seen) { S.seen = v; if (on && v && v.profile !== "mirage" && S.cool <= 0) {
    const aim = v.aim || (typeof game.artAim === "function" ? game.artAim(null) : null) || game.save.lastAim || { x: 1, y: 0 }, l = Math.hypot(aim.x, aim.y) || 1;
    S.aimX = aim.x / l; S.aimY = aim.y / l; S.power = striderBulletPower(game, S, S.since); S.since = 0; S.queue = G.count; S.gapLeft = 0; S.cool = G.rate; } }
  S.settle = Math.max(0, (Number(S.settle) || 0) - t);
  // Ember Form's mech (STRIDER_RIG.view.ember): toward 1 while she rides in Ember Form, back to 0 after, over `s` s (reduced motion: at once)
  { const ember = on && emberRider(game), E = STRIDER_RIG.view.ember; if (ember) S.ember = emberScale(game.save); const to = ember ? 1 : 0;
    S.morph = game.presentation?.reduceMotion || game.presentation?.safeMode ? to : to > S.morph ? Math.min(to, S.morph + t / E.s) : Math.max(to, S.morph - t / E.s); }
  S.cool = Math.max(0, S.cool - t); S.since = Math.min(G.cover, S.since + t);
  if (S.queue > 0) { S.gapLeft -= t; while (S.queue > 0 && S.gapLeft <= 0) { fireBullet(game, S, G.count - S.queue); S.queue--; S.gapLeft += G.gap; } }
  // the rockets' clock runs while a foe is near
  if (on && foeNear(game, p)) { S.salvo += t; if (S.salvo >= Rk.every) { if (fireSalvo(game, S)) S.salvo -= Rk.every; else S.salvo = Rk.every; } }
  // bullets
  for (const s of S.shots) {
    if (!s.on) continue;
    const step = Math.min(s.left, G.speed * t), n = Math.max(1, Math.ceil(step / .2)), d = step / n;
    for (let i = 0; i < n && s.on; i++) {
      s.x += s.dx * d; s.y += s.dy * d; s.left -= d;
      if (blocked(game, s.x, s.y)) { s.on = false; break; }
      for (const e of game.enemies || []) { if (!foeOk(game, e)) continue; if (Math.hypot(e.x - s.x, e.y - s.y) <= bodyR(e) + G.radius) { s.on = false; if (typeof game.striderBlow === "function") game.striderBlow(e, s.power, now); break; } }
    }
    if (s.left <= 1e-6) s.on = false;
  }
  // rockets: fly to the marked point, burst on everything within the radius there (the telegraph's circle exactly)
  for (const r of S.rockets) {
    if (r.burst > 0) { r.burst = Math.max(0, r.burst - t); continue; }
    if (!r.on) continue;
    r.t += t / Rk.flight;
    if (r.t >= 1) { r.on = false; r.burst = .3; for (const e of game.enemies || []) if (foeOk(game, e) && striderInBlast(r, e)) game.striderBlow?.(e, r.power, now); }
  }
  // the burst dodge's jet and smoke
  const F = S.flame; if (F.on && (F.life -= t) <= 0) { F.on = false; if (p) p.burstDodge = p.burstDodge && now < (p.dodgeUntil || 0); }
  if (p && p.burstDodge && !(now < (p.dodgeUntil || 0))) p.burstDodge = false;
  const still = !!(game.presentation?.reduceMotion || game.presentation?.safeMode);
  for (const q of S.puffs) if (q.on && (q.life -= t) <= 0) q.on = false;
  if (F.on && !still && p) { S.puffAt -= t; if (S.puffAt <= 0) { S.puffAt = D.puffEvery; let q = null; for (const c of S.puffs) if (!c.on) { q = c; break; } if (q) { q.on = true; q.life = D.puffLife; q.x = p.x - F.dx * .35; q.y = p.y + .1 - F.dy * .35; } } }
  if (p) { S.moving = t > 0 ? Math.hypot(p.x - S.px, p.y - S.py) > 1e-4 : S.moving; S.px = p.x; S.py = p.y; if (Number.isFinite(p.walkPhase)) S.phase = p.walkPhase; } // the legs walk while she moves
}
// The rule a rocket's blast and its telegraph share: a foe whose middle is within `rockets.radius` of the landing point.
export const striderInBlast = (r, e) => Math.hypot(e.x - r.tx, e.y - r.ty) <= STRIDER_RIG.rockets.radius;
export function clearStrider(game) { const K = game?.strider; if (!K) return; for (const q of K.shots) q.on = false; for (const q of K.rockets) { q.on = false; q.burst = 0; } for (const q of K.puffs) q.on = false; K.flame.on = false; K.queue = 0; K.salvo = 0; K.cool = 0; K.morph = 0; if (game.player) game.player.burstDodge = false; }
// Exact resume: the clocks (shots in flight are dropped).
export function savedStrider(game) {
  const K = game?.strider, p = game?.player, now = Number(game?.lastUpdateNow) || 0; if (!K && !p?.burstDodge) return null;
  return { v: 1, salvo: K ? K.salvo : 0, cool: K ? K.cool : 0, dps: K ? K.dps : 0, since: K ? K.since : 0, burst: !!p?.burstDodge && now < (p.dodgeUntil || 0), flame: K?.flame?.on ? K.flame.life : 0, fdx: K?.flame?.dx || 0, fdy: K?.flame?.dy || 0, morph: K ? K.morph : 0, ember: K ? K.ember : 1 };
}
export function restoreStrider(game, r) {
  const K = pool(game); clearStrider(game); K.map = game.map; K.seen = game.player?.attackVisual || null;
  if (!plain(r) || r.v !== 1) return false;
  K.salvo = num(r.salvo, 0, STRIDER_RIG.rockets.every); K.cool = num(r.cool, 0, STRIDER_RIG.gatling.rate); K.dps = num(r.dps, 0, 1e12); K.since = num(r.since, 0, STRIDER_RIG.gatling.cover);
  if (game.player) game.player.burstDodge = r.burst === true && striderRiding(game.save);
  K.morph = striderRiding(game.save) ? num(r.morph, 0, 1) : 0; K.ember = num(r.ember, 1, 2, 1); // Ember Form's mech, mid-change as it was
  const fl = num(r.flame, 0, STRIDER_RIG.dodge.flame); if (fl > 0) { K.flame.on = true; K.flame.life = fl; K.flame.dx = num(r.fdx, -1, 1); K.flame.dy = num(r.fdy, -1, 1); }
  return true;
}

// ---------------------------------------------------------------- presentation
// Close View: the rig under the rider (close-view.ts), and the burst's jet as a lifted model.
export function striderJetPresentation(game) {
  const K = game?.strider, F = K?.flame, p = game?.player; if (!F?.on || !p) return null;
  const k = Math.max(0, Math.min(1, F.life / STRIDER_RIG.dodge.flame)), still = !!(game.presentation?.reduceMotion || game.presentation?.safeMode);
  return { kind: "striderJet", x: p.x + .5 - F.dx * .3, y: p.y + .75 - F.dy * .3, supportX: p.x + .5, supportY: p.y + .75, lift: STRIDER_RIG.view.seat * .85, yaw: Math.atan2(-F.dy, -F.dx), scale: still ? 1 : .7 + .5 * k, pose: "idle", alpha: still ? k : Math.min(1, k * 1.6) };
}
// The gait both views read: { phase (radians), pace (0..1), bob (tiles) } from the walk's own phase and pace, the clock (ms of
// logical time) and whether a dodge is under way. One record, reused (no allocation).
const GAIT = { phase: 0, pace: 0, bob: 0 };
export function striderGait(phase, pace, ms, dodging, still) {
  const V = STRIDER_RIG.view; let ph = Number(phase) || 0, w = Math.max(0, Math.min(1, Number(pace) || 0));
  if (still) { GAIT.phase = 0; GAIT.pace = 0; GAIT.bob = 0; return GAIT; }
  if (dodging) { ph += (Number(ms) || 0) / V.dodge; w = 1; } // the scurry
  else if (w < V.idle.pace) { ph += (Number(ms) || 0) / V.idle.ms * Math.PI * 2 * (1 - w / V.idle.pace); w = Math.max(w, V.idle.pace); } // the idle shuffle
  GAIT.phase = ph; GAIT.pace = w; GAIT.bob = V.bob * w * (1 - Math.cos(3 * ph)) / 2; return GAIT;
}
const PT = { x: 0, y: 0 };
// Standard View's gait from the game: the walk phase (p.walkPhase, 0..2 a stride) and whether she moves, the logical clock, a
// dodge under way, reduced motion. The same record as striderGait.
// The settle's extra height this frame (tiles; 0 when still or settled).
export const striderSettle = (game) => { const K = game?.strider, S = STRIDER_RIG.view.settle; if (!K || !(K.settle > 0) || game?.presentation?.reduceMotion || game?.presentation?.safeMode) return 0; const k = K.settle / S.s; return S.drop * k * k; };
export function striderStdGait(game, now) {
  const p = game?.player, still = !!(game?.presentation?.reduceMotion || game?.presentation?.safeMode);
  return striderGait((Number(p?.walkPhase) || 0) * Math.PI, game?.strider?.moving === true ? 1 : 0, now - (Number(game?.presentationPausedMs) || 0), now < (Number(p?.dodgeUntil) || 0), still);
}
// Ember Form (constellation.ts APERTURE_SKILLS['ember-form']) on the Wayfarer herself (not the robot or the power suit, which
// keep their own look in both views): the rig's mech, and her growth factor, the one both views grow her by.
const ease = (k) => { const t = Math.max(0, Math.min(1, k)); return t * t * (3 - 2 * t); };
const emberRider = (game) => { const a = activeSkill(game?.save, "ember-form"); return !!a && !(typeof game.mechUp === "function" ? game.mechUp() : game.save?.mech?.active === true); };
export const emberScale = (save) => { const E = STRIDER_RIG.view.ember; return E.base + E.rank * Math.max(1, Math.min(3, Math.floor(Number(activeSkill(save, "ember-form")?.rank ?? save?.magicSkills?.active?.rank) || 1))); };
// The mech's look this frame: `m` 0..1 (the change, eased) and `scale` (the rig's growth, 1 to Ember Form's factor with it).
// One record, reused (no allocation).
const MORPH = { m: 0, scale: 1 };
export function striderMorph(game) {
  const K = game?.strider, raw = striderRiding(game?.save) && K ? Math.max(0, Math.min(1, Number(K.morph) || 0)) : 0;
  MORPH.m = ease(raw); MORPH.scale = 1 + ((Number(K?.ember) || 1) - 1) * MORPH.m; return MORPH;
}
// On a wall (game.ts rigClimb*: a hold with `climb`): which way the wall is and a stepping gait from the height climbed. One record.
const CLIMB = { nx: 0, ny: 0, phase: 0, pace: 0, bob: 0 };
export function striderClimbLook(game) {
  const c = game?.wallCling; if (!c?.climb || !striderRiding(game.save)) return null;
  CLIMB.nx = c.nx; CLIMB.ny = c.ny; CLIMB.phase = (Number(c.z) || 0) * STRIDER_RIG.wallClimb.gait; CLIMB.pace = game.presentation?.reduceMotion || game.presentation?.safeMode ? 0 : .8; CLIMB.bob = 0; return CLIMB;
}
// The burst dodge's gather this frame (both views; STRIDER_RIG.view.boost): `g` 0..1 (eased in, held, eased out over the
// flame's life; 1 throughout under reduced motion), the thrust's heading (`dx`, `dy`, unit, along the dodge) and the rig's
// `lift` (tiles). It reads only the jet's clock (game.strider.flame, which pause stops and exact resume restores). One
// record, reused (no allocation).
const BOOST = { g: 0, dx: 1, dy: 0, lift: 0 };
export function striderBoost(game) {
  const F = game?.strider?.flame, B = STRIDER_RIG.view.boost; BOOST.g = 0; BOOST.lift = 0;
  if (!F?.on || !striderRiding(game.save)) return BOOST;
  const still = !!(game.presentation?.reduceMotion || game.presentation?.safeMode), e = STRIDER_RIG.dodge.flame - Math.max(0, Number(F.life) || 0), l = Math.hypot(F.dx, F.dy);
  BOOST.g = still ? 1 : e < B.hold ? ease(e / B.in) : 1 - ease((e - B.hold) / B.out);
  if (l > 1e-6) { BOOST.dx = F.dx / l; BOOST.dy = F.dy / l; } else { BOOST.dx = 0; BOOST.dy = 1; }
  BOOST.lift = B.lift * BOOST.g; return BOOST;
}
// Standard View: how far the rider is raised above where her feet would stand (tiles): the saddle's height at the rig's
// Standard View size less her waist's `sink`, with the gait's bob, the settle and the burst's lift (renderer.ts `seat`).
export const striderStdRaise = (game, now) => { const V = STRIDER_RIG.view, her = emberRider(game) ? emberScale(game.save) : 1, suit = (typeof game?.mechUp === "function" ? game.mechUp() : false) && game.save?.mech?.empowered === true; return V.lift * V.std * striderMorph(game).scale - (suit ? V.seated.suit : V.sink * her) + striderStdGait(game, now).bob + striderSettle(game) + striderBoost(game).lift; }; // Ember Form: she is `her` x as big (her waist higher on her) and the rig grows with her
// Standard View: the saddle's top in pixels for her feet's point `foot` (pixels) and a tile of `s0` pixels: the line a seated
// rider is drawn down to (renderer.ts clips the power suit there).
export const striderStdSaddleY = (game, foot, s0, now) => { const V = STRIDER_RIG.view; return foot - s0 * (V.lift * V.std * striderMorph(game).scale + striderStdGait(game, now).bob + striderBoost(game).lift) - s0 * V.std * .1; };
// Standard View: where the burst's jet fires from, the gathered feet (tiles from her feet's point, (p.x + .5, p.y + .82)),
// with the gather `b` from striderBoost. Written into one scratch point.
const JET_AT = { x: 0, y: 0 };
export function striderStdJetAt(b, bob = 0) {
  const V = STRIDER_RIG.view, B = V.boost, hub = V.lift * V.std + bob + b.lift, k = b.g;
  JET_AT.x = -b.dx * B.back * k; JET_AT.y = -hub + V.std * (V.lift * .35 + (B.join - V.lift * .35) * k) - b.dy * B.back * B.depth * k; // the back of the hub, down to the joined feet as they gather (behind her in depth, up or down the screen, only `depth` of that)
  return JET_AT;
}
const LEG_SEGS = 3, SHIN_SIDES = Object.freeze([-1, 1]);
// Standard View: the three machined legs, behind the rider. (cx, foot) is where her feet would stand, in pixels; `s` a tile in
// pixels; `gait` from striderStdGait. Each leg: a hip joint on the hub, a plated thigh up to a brass knee (a piston across it),
// a plated shin down and a tapered steel foot; lifted in turn and swung forward while lifted, set down and pushed back.
// `boost` (striderBoost; optional): the burst's gather, the feet drawn together under the hub (`boost.join` below it, `back`
// behind it along the thrust) and the knees in, the rig lifted. Everything of the rig is at `view.std` of its size (`s` x std).
// `morph` (striderMorph; optional): Ember Form's mech, the rig grown by `morph.scale` and its legs thickened by `m` (the heavy
// mech plating and its ember-lit joints past halfway).
// `climb` (striderClimbLook; optional): on a wall (STRIDER_RIG.wallClimb), the legs turned onto it: toward a wall to the side the
// whole leg set swings round the hub until the feet grip its face; toward a wall ahead or behind the feet reach up (or down) onto it.
export function drawStriderLegsStd(ctx, cx, foot0, s0, gait, facing, boost = null, morph = null, climb = null) {
  const V = STRIDER_RIG.view, B = V.boost, EM = V.ember, mm = morph?.m || 0, th = 1 + (EM.thick - 1) * mm, kn = 1 + (EM.knee - 1) * mm, heavy = mm > .5, C0 = STRIDER_RIG.colors, M = C0.mech, s = s0 * V.std * (morph?.scale || 1), sw = s0 * V.stdWide * (morph?.scale || 1) /* across: the legs' spread, wider than their height so they show beside her */, gk = boost?.g || 0, up0 = s0 * ((gait?.bob || 0) + (boost?.lift || 0)), foot = foot0, hubY = foot - s * V.lift - up0 - s * .02, side = facing === "left" ? -1 : facing === "right" ? 1 : 0, fwd = facing === "up" ? -1 : facing === "down" ? 1 : 0;
  const ph = gait?.phase || 0, w = (gait?.pace || 0) * (1 - gk), jx = cx - (boost?.dx || 0) * s0 * B.back * gk, jy = hubY + s * B.join - (boost?.dy || 0) * s0 * B.back * B.depth * gk;
  ctx.save(); ctx.lineCap = "round"; ctx.lineJoin = "round";
  const cnx = climb ? climb.nx || 0 : 0, cny = climb ? climb.ny || 0 : 0;
  if (!climb) { ctx.fillStyle = "#0000003a"; ctx.beginPath(); ctx.ellipse(cx, foot + s * .04, sw * .44 * (1 - .35 * gk), s * .11 * (1 - .35 * gk), 0, 0, 7); ctx.fill(); }
  for (let k = 0; k < LEG_SEGS; k++) {
    // k 0: the leg ahead (toward the facing), 1 and 2 behind to either side; seen from above and a little in front
    const ax = k === 0 ? side * .1 : k === 1 ? -.9 : .9, ay = k === 0 ? (fwd || .25) * .55 : -.18 - fwd * .2, phase = ph - k * 2.0944, up = Math.max(0, Math.sin(phase)) * w, slide = Math.cos(phase) * w * .09;
    const lift = up * s * .16, fx0 = cx + ax * sw * V.reach + (side * slide) * sw, fy0 = foot + ay * s * .2 + fwd * slide * s - lift + cny * s * STRIDER_RIG.wallClimb.reach; // on a wall ahead or behind: the feet up (or down) onto its face
    let hx = cx + ax * sw * .13, hy = hubY + ay * s * .05, kx0 = cx + ax * sw * V.reach * .7 + side * slide * sw * .5, ky0 = hubY - s * V.knee - lift * .4 + ay * s * .08, fxw = fx0, fyw = fy0;
    if (cnx) { const W = STRIDER_RIG.wallClimb; fxw = cx + cnx * sw * W.std; fyw = hubY - s * W.reach + k * s * W.reach * .75 - lift; kx0 = cx + cnx * sw * W.std * .45; ky0 = (hubY + fyw) / 2 - s * V.knee * .55; hx = cx + cnx * sw * .1; } // on a wall to the side: the three feet up its face, one above another, the knees bent out between
    // gathered: each foot to the meeting point (a hair apart, so three feet read), each knee drawn in and dropped toward the hub
    const fx = fxw + (jx + ax * sw * .04 - fxw) * gk, fy = fyw + (jy + ay * s * .02 - fyw) * gk;
    const kx = kx0 + (cx + ax * sw * V.reach * B.knee - (boost?.dx || 0) * s * .1 - kx0) * gk, ky = ky0 + (hubY - s * V.knee * B.knee - (boost?.dy || 0) * s * .1 - ky0) * gk;
    const depth = ay < 0 ? .82 : 1; ctx.globalAlpha = depth;
    const dark = heavy ? M.dark : C0.legDark, plate = heavy ? M.plate : C0.leg, hi = heavy ? M.plateHi : C0.legHi; // Ember Form's mech: heavier, darker plate
    // the thigh: a plate with a lit edge
    ctx.strokeStyle = dark; ctx.lineWidth = Math.max(2.5, sw * .085 * th); ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(kx, ky); ctx.stroke();
    ctx.strokeStyle = plate; ctx.lineWidth = Math.max(1.5, sw * .05 * th); ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(kx, ky); ctx.stroke();
    ctx.strokeStyle = hi; ctx.lineWidth = Math.max(1, sw * .016 * th); ctx.beginPath(); ctx.moveTo(hx + (kx - hx) * .2, hy + (ky - hy) * .2 - s * .015); ctx.lineTo(kx - (kx - hx) * .15, ky - (ky - hy) * .15 - s * .015); ctx.stroke();
    // the shin: tapering down, its plate seam, then the foot
    const sx = kx + (fx - kx) * .78, sy = ky + (fy - ky) * .78;
    const ka = sw * .035 * th, kb = sw * .02 * th, fw = sw * .022 * th;
    ctx.fillStyle = plate; ctx.beginPath(); ctx.moveTo(kx - ka, ky); ctx.lineTo(kx + ka, ky); ctx.lineTo(sx + kb, sy); ctx.lineTo(sx - kb, sy); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = heavy ? M.glow : C0.legDark; ctx.lineWidth = Math.max(1, sw * .012 * kn); ctx.beginPath(); ctx.moveTo(kx + (sx - kx) * .45 - ka * .85, ky + (sy - ky) * .45); ctx.lineTo(kx + (sx - kx) * .45 + ka * .85, ky + (sy - ky) * .45); ctx.stroke(); // the shin's seam (Ember: a glowing vent)
    ctx.fillStyle = heavy ? M.plateHi : C0.foot; ctx.beginPath(); ctx.moveTo(sx - fw, sy); ctx.lineTo(sx + fw, sy); ctx.lineTo(fx + fw * .9 * mm, fy + s * .02); ctx.lineTo(fx - fw * .9 * mm, fy + s * .02); ctx.closePath(); ctx.fill(); // the foot (the mech's: a broad hoof)
    // the piston across the knee, and the knee
    ctx.strokeStyle = C0.piston; ctx.lineWidth = Math.max(1, sw * .018 * th); ctx.beginPath(); ctx.moveTo(hx + (kx - hx) * .55, hy + (ky - hy) * .55 + s * .03); ctx.lineTo(kx + (sx - kx) * .35, ky + (sy - ky) * .35); ctx.stroke();
    ctx.fillStyle = heavy ? M.joint : C0.joint; ctx.beginPath(); ctx.arc(kx, ky, Math.max(1.5, sw * .038 * kn), 0, 7); ctx.fill(); ctx.fillStyle = heavy ? M.glow : C0.legDark; ctx.beginPath(); ctx.arc(kx, ky, Math.max(.8, sw * .014 * kn), 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1; ctx.restore();
}
// The hub and saddle over her lap (after the body), her knees forward over the saddle's front and her shins down (she sits), the
// hip gun and the rocket rack. `rider`: "wayfarer", "suit" (the power armor's plating on the knees) or "dome" (the robot: no lap).
// `morph` (striderMorph): Ember Form's mech. The rig grown with her (`morph.scale`), its hub bulked out, and a plated hip shell
// closing round her waist and legs from the hub down (it grows down over them as `m` rises), ember vents in it: her bottom
// half taken into the mech. `her`: her own size (Ember Form's factor while it holds).
export function drawStriderSeatStd(ctx, cx, foot, s0, facing, attacking, rider = "wayfarer", gait = null, boost = null, morph = null, her = 1) {
  const V = STRIDER_RIG.view, EM = V.ember, C = STRIDER_RIG.colors, M = C.mech, mm = morph?.m || 0, s = s0 * V.std * (morph?.scale || 1), sw = s0 * V.stdWide * (morph?.scale || 1), cy = foot - s * V.lift - s0 * ((gait?.bob || 0) + (boost?.lift || 0)), side = facing === "left" ? -1 : 1, fwd = facing === "up" ? -1 : facing === "down" ? 1 : 0, lat = facing === "left" ? -1 : facing === "right" ? 1 : 0;
  ctx.save();
  const bulk = 1 + .45 * mm;
  if ((rider === "suit" || rider === "dome") && fwd >= 0) { // the robot's and the suit's shins, hanging behind the hub (seated, not standing)
    const sh = rider === "suit" ? "#2c3036" : C.domeDark; ctx.fillStyle = sh;
    for (const k of SHIN_SIDES) { const x0 = cx + (lat ? -lat * s0 * .02 + k * s0 * .04 : k * s0 * .09) - s0 * .035; ctx.fillRect(x0, cy, s0 * .07, s0 * V.seated.shin); } // short and tucked under the seat, never down to the ground
  }
  const hw = Math.max(sw * .2, rider === "dome" ? s0 * V.seated.cup : rider === "suit" ? s0 * V.seated.cup * .8 : 0) * bulk; // a seat cup as wide as the robot or the suit sitting in it
  ctx.fillStyle = mm > .5 ? M.plate : C.hub; ctx.beginPath(); ctx.ellipse(cx, cy + s * .02, hw, s * .1 * bulk, 0, 0, 7); ctx.fill(); // the hub under the seat
  if (rider === "dome" || rider === "suit") { const dp = s0 * V.seated.depth; ctx.beginPath(); ctx.moveTo(cx - hw, cy - dp * .35); ctx.lineTo(cx + hw, cy - dp * .35); ctx.lineTo(cx + hw * .8, cy + dp * .65); ctx.ellipse(cx, cy + dp * .65, hw * .8, dp * .25, 0, 0, Math.PI); ctx.closePath(); ctx.fill(); } // the seat cup's bowl round the rider's base
  ctx.fillStyle = mm > .5 ? M.glow : C.joint; ctx.fillRect(cx - hw, cy - s * .01, hw * 2, s * .025 * bulk); // its brass ring (Ember: a glowing band)
  if (rider === "wayfarer" && mm > 0) { // Ember Form's mech: the hip shell round her lower half
    const r = s0 * her, hw = r * EM.shell[0], top = cy - r * .1, bot = top + (foot + r * EM.shell[1] - s0 * .1 - top) * mm;
    ctx.fillStyle = M.dark; ctx.beginPath(); ctx.moveTo(cx - hw, top); ctx.lineTo(cx + hw, top); ctx.lineTo(cx + hw * .82, bot); ctx.lineTo(cx - hw * .82, bot); ctx.closePath(); ctx.fill();
    ctx.fillStyle = M.plate; ctx.beginPath(); ctx.moveTo(cx - hw * .86, top + r * .03); ctx.lineTo(cx + hw * .86, top + r * .03); ctx.lineTo(cx + hw * .7, bot - r * .02); ctx.lineTo(cx - hw * .7, bot - r * .02); ctx.closePath(); ctx.fill();
    ctx.fillStyle = M.plateHi; ctx.fillRect(cx - hw * .86, top + r * .03, hw * 1.72, Math.max(1, r * .025)); // the shell's lit rim
    ctx.fillStyle = M.glow; for (let i = 1; i <= 2; i++) { const y = top + (bot - top) * i / 3; ctx.fillRect(cx - hw * .5, y, hw, Math.max(1, r * .02)); } // its ember vents
    if (lat) { ctx.fillStyle = M.plateHi; ctx.beginPath(); ctx.arc(cx + lat * hw * .6, top + (bot - top) * .3, r * .07 * mm, 0, 7); ctx.fill(); } // a knee guard toward the facing
  }
  if (rider === "dome") { // the robot's knee pods, forward over the saddle's front (it sits on the rig)
    ctx.fillStyle = C.dome; if (lat) { ctx.beginPath(); ctx.ellipse(cx + lat * s0 * .2, cy - s * .06 - s0 * .02, s0 * .07, s0 * .05, 0, 0, 7); ctx.fill(); ctx.fillStyle = C.domeDark; ctx.fillRect(lat > 0 ? cx : cx - s0 * .2, cy - s * .06 - s0 * .04, s0 * .2, s0 * .04); }
    else if (fwd > 0) for (const k of SHIN_SIDES) { ctx.beginPath(); ctx.ellipse(cx + k * s0 * .09, cy - s * .06, s0 * .06, s0 * .05, 0, 0, 7); ctx.fill(); }
  }
  if (rider !== "dome" && mm < 1) {
    ctx.fillStyle = C.seat; ctx.beginPath(); ctx.ellipse(cx, cy - s * .06, sw * .2, s * .07, 0, 0, 7); ctx.fill(); // the saddle
    const leg = rider === "suit" ? "#7d858e" : "#33322d", knee = rider === "suit" ? "#aab3bc" : "#4a473f", r = s0; // her lap is her own size, not the rig's
    if (lat) { // seen from the side: the thigh along the saddle toward the facing, the knee over its front edge
      ctx.fillStyle = leg; ctx.fillRect(lat > 0 ? cx - r * .04 : cx - r * .2, cy - s * .06 - r * .06, r * .24, r * .075);
      ctx.fillStyle = knee; ctx.beginPath(); ctx.arc(cx + lat * r * .2, cy - s * .06 - r * .025, r * .045, 0, 7); ctx.fill();
    } else if (fwd > 0) for (const k of [-1, 1]) { ctx.fillStyle = knee; ctx.beginPath(); ctx.arc(cx + k * r * .08, cy - s * .06 - r * .01, r * .05, 0, 7); ctx.fill(); } // from the front: both knees over the saddle
  }
  ctx.fillStyle = C.gun; const gx = cx + side * sw * .2, gy = cy + s * .02; ctx.fillRect(side > 0 ? gx : gx - sw * .2, gy - s * .03, sw * .2, s * .06);
  ctx.fillStyle = C.rocket; ctx.fillRect(cx - side * sw * .28 - sw * .05, cy - s * .1, sw * .1, s * .09); // the rocket rack
  if (attacking) { ctx.fillStyle = C.bullet; ctx.beginPath(); ctx.arc(gx + side * sw * .21, gy, s * .04, 0, 7); ctx.fill(); }
  ctx.restore();
}
// The rig's plating under it (Standard View, while riding and worn): a slate bar, as the robot's plating bar.
export function drawStriderPlateStd(ctx, cx, foot, s, plate) {
  const k = Math.max(0, Math.min(1, Number(plate) || 0)); if (k >= 1) return;
  const w = s * .6, h = Math.max(2, s * .06), x = cx - w / 2, y = foot + s * .2;
  ctx.save(); ctx.fillStyle = "#0b1218cc"; ctx.fillRect(x - 1, y - 1, w + 2, h + 2); ctx.fillStyle = k > .3 ? "#aab3bc" : "#e2574a"; ctx.fillRect(x, y, w * k, h); ctx.restore();
}
// The robot on the rig (Standard View): a short seated capsule hull (view.seated.domeH, Tim 2026-12-02) in the hub's cup, banded, one round lit eye toward the facing. (cx, base) is
// the hub's top in pixels.
export function drawStriderDomeStd(ctx, cx, foot, s0, facing, now = 0, still = false, gait = null, boost = null) {
  const V = STRIDER_RIG.view, C = STRIDER_RIG.colors, s = s0 /* the robot is its own size; it sits on the rig's (smaller) hub */, base = foot - s * V.std * V.lift - s * ((gait?.bob || 0) + (boost?.lift || 0)) + s * V.seated.dome /* sat down into the hub, not standing on it */, w = s * V.seated.domeW, h = s * V.seated.domeH /* its seated capsule: short, so it sits in the small rig's cup, not towering over it */, top = base - h, lat = facing === "left" ? -1 : facing === "right" ? 1 : 0;
  ctx.save();
  const g = ctx.createLinearGradient(cx - w, 0, cx + w, 0); g.addColorStop(0, C.domeDark); g.addColorStop(.45, C.dome); g.addColorStop(1, C.domeDark);
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(cx - w, base); ctx.lineTo(cx - w, top + w); ctx.arc(cx, top + w, w, Math.PI, 0); ctx.lineTo(cx + w, base); ctx.ellipse(cx, base, w, w * .3, 0, 0, Math.PI); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = C.domeDark; ctx.lineWidth = Math.max(1, s * .03); ctx.beginPath(); ctx.moveTo(cx - w, top + h * .74); ctx.lineTo(cx + w, top + h * .74); ctx.stroke(); // the band, below the eye
  ctx.fillStyle = C.domeDark; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(cx - w * .7, top + w * .7 + i * h * .1, Math.max(.8, s * .015), 0, 7); ctx.fill(); } // rivets
  if (facing !== "up") { const ex = cx + lat * w * .45, ey = top + w * .85, r = s * .085, glow = still ? .8 : .7 + .3 * Math.sin(now / 300);
    ctx.fillStyle = C.domeDark; ctx.beginPath(); ctx.arc(ex, ey, r * 1.35, 0, 7); ctx.fill(); ctx.fillStyle = `rgba(243,246,248,${glow})`; ctx.beginPath(); ctx.arc(ex, ey, r, 0, 7); ctx.fill(); ctx.fillStyle = "#1d5163"; ctx.beginPath(); ctx.arc(ex + lat * r * .2, ey, r * .45, 0, 7); ctx.fill(); }
  ctx.restore();
}
// Both views' effects (combat-visuals.ts; Close View lays them on its floor and stands the jet up): the telegraphs, rockets,
// bullets, the jet and its smoke.
// Standard View's jet fires from the rig (striderStdJetAt: the back of the hub, then the feet as they gather), never from
// the rider; Close View's lifted jet (striderJetPresentation) from the back of the hub.
export function drawStrider(ctx, game, toScreen, s, t, capture = null) {
  const K = game.strider; if (!K) return;
  const C = STRIDER_RIG.colors, Rk = STRIDER_RIG.rockets, still = !!(game.presentation?.reduceMotion || game.presentation?.safeMode);
  ctx.save(); try {
    for (const r of K.rockets) { // the honest telegraph: the circle the blast will strike, nothing more
      if (!r.on) continue; PT.x = r.tx + .5; PT.y = r.ty + .45; const [x, y] = toScreen(PT), R = Rk.radius * s;
      ctx.globalAlpha = 1; ctx.fillStyle = `${C.tele}${.14 + .16 * r.t})`; ctx.strokeStyle = `${C.tele}.85)`; ctx.lineWidth = Math.max(1.5, s * .04);
      ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.fill(); ctx.stroke();
    }
    for (const r of K.rockets) {
      if (r.burst > 0) { PT.x = r.tx + .5; PT.y = r.ty + .45; const [x, y] = toScreen(PT), k = r.burst / .3; ctx.globalAlpha = k; ctx.fillStyle = C.flame; ctx.beginPath(); ctx.arc(x, y, Rk.radius * s * (still ? 1 : 1.1 - .3 * k), 0, 7); ctx.fill(); continue; }
      if (!r.on) continue; const u = r.t, h = Math.sin(Math.PI * u) * Rk.arc;
      PT.x = r.sx + (r.tx - r.sx) * u + .5; PT.y = r.sy + (r.ty - r.sy) * u + .45 - (capture ? 0 : h); const [x, y] = toScreen(PT);
      ctx.globalAlpha = 1; ctx.fillStyle = C.trail; ctx.beginPath(); ctx.arc(x, y, s * .07, 0, 7); ctx.fill(); ctx.fillStyle = C.rocket; ctx.beginPath(); ctx.arc(x, y, s * .045, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1; ctx.strokeStyle = C.bullet; ctx.lineWidth = Math.max(1.5, s * .045); ctx.lineCap = "round"; ctx.beginPath();
    for (const q of K.shots) { if (!q.on) continue; PT.x = q.x + .5; PT.y = q.y + .45; const [x, y] = toScreen(PT); ctx.moveTo(x, y); ctx.lineTo(x - q.dx * s * .22, y - q.dy * s * .22); }
    ctx.stroke();
    for (const q of K.puffs) { if (!q.on) continue; PT.x = q.x + .5; PT.y = q.y + .5; const [x, y] = toScreen(PT), k = q.life / STRIDER_RIG.dodge.puffLife; ctx.fillStyle = `${C.smoke}${.45 * k})`; ctx.beginPath(); ctx.arc(x, y, s * (.16 - .08 * k), 0, 7); ctx.fill(); }
    const F = K.flame, p = game.player;
    if (F.on && p) {
      const captured = capture?.captureActor?.({ source: F, x: p.x + .5, y: p.y + .82, lift: 0, height: .8, draw: () => {}, sample: () => striderJetPresentation(game) });
      if (!captured) { const J = striderStdJetAt(striderBoost(game)); PT.x = p.x + .5 + J.x; PT.y = p.y + .82 + J.y; const [x, y] = toScreen(PT), k = Math.max(0, F.life / STRIDER_RIG.dodge.flame), L = s * (still ? .5 : .35 + .35 * k + .06 * Math.sin(t * 60));
        const bx = -F.dx, by = -F.dy, nx = -by, ny = bx; ctx.globalAlpha = still ? k : Math.min(1, k * 1.6);
        ctx.fillStyle = C.flame; ctx.beginPath(); ctx.moveTo(x + nx * s * .1, y + ny * s * .1); ctx.lineTo(x + bx * L, y + by * L); ctx.lineTo(x - nx * s * .1, y - ny * s * .1); ctx.closePath(); ctx.fill();
        ctx.fillStyle = C.flameHot; ctx.beginPath(); ctx.moveTo(x + nx * s * .05, y + ny * s * .05); ctx.lineTo(x + bx * L * .55, y + by * L * .55); ctx.lineTo(x - nx * s * .05, y - ny * s * .05); ctx.closePath(); ctx.fill(); }
    }
  } finally { ctx.restore(); }
}
// The wreck in the world: a tipped-over rig, three folded legs, a wisp of smoke while it waits.
export function drawStriderWreck(ctx, o, s, now = 0) {
  const C = STRIDER_RIG.colors, cx = (o.x + .5) * s, cy = (o.y + .62) * s, open = o.state === "opened";
  ctx.save(); ctx.translate(cx, cy); ctx.scale(STRIDER_FIND.drawn, STRIDER_FIND.drawn); ctx.translate(-cx, -cy);
  ctx.fillStyle = "#00000040"; ctx.beginPath(); ctx.ellipse(cx, cy + s * .14, s * .4, s * .1, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = C.leg; ctx.lineWidth = Math.max(2, s * .05); ctx.lineCap = "round"; ctx.beginPath();
  ctx.moveTo(cx, cy); ctx.lineTo(cx - s * .25, cy - s * .2); ctx.lineTo(cx - s * .4, cy + s * .12);
  ctx.moveTo(cx, cy); ctx.lineTo(cx + s * .22, cy - s * .16); ctx.lineTo(cx + s * .38, cy + s * .12);
  ctx.moveTo(cx, cy); ctx.lineTo(cx + s * .05, cy + s * .16); ctx.stroke();
  if (!open) { ctx.fillStyle = C.cowl; ctx.beginPath(); ctx.ellipse(cx, cy - s * .02, s * .22, s * .12, -.3, 0, 7); ctx.fill(); ctx.fillStyle = C.gun; ctx.fillRect(cx + s * .1, cy - s * .06, s * .18, s * .05);
    const k = (now / 900 + o.x) % 1; ctx.fillStyle = `rgba(150,150,150,${.4 * (1 - k)})`; ctx.beginPath(); ctx.arc(cx - s * .05, cy - s * (.2 + k * .35), s * (.06 + k * .08), 0, 7); ctx.fill(); }
  ctx.restore();
}
registerFindObject("striderRig", striderWreckObject); // phase 2: a treasure annex may keep it (relic-hunter.ts RELIC_LEADS.rehome.annexShare)
