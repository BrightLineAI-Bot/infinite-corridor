// The Driver's Whip, Cripple clones and Breach the Multiverse (Tim's Cripple kit, step 3, 2026-11-29). Built on step 1's
// Cripple API (cripple.ts; game.ts crippleFoe / crippleStacksOf): this module holds the numbers, the find, the forge recipe,
// the clones' fixed pool, Breach's blasts and the drawings; game.ts, weapon-arts.ts and awakened-arts.ts call it.
//
// THE WHIP (DRIVERS_WHIP): a long-range primary that scales with Finesse (stamina), as the Cinder Pike and the Fourfold
// Daggers do (items.ts WEAPON_SCALING). A press is one lash (the plain press, PRIMARY_PRESS: no weighted wind-up, the reach is
// its weight): an S swept from the hand `profile.range` tiles along the aim, slim at the hand and wide at the tip, that lingers
// `lash.linger` s and strikes each foe that enters it once (DRIVERS_WHIP.lash; castLash, tickWhipLashes). Three lashes make a combo (forehand, backhand, then the overhead
// crack); each step lands `share` of a hit and lays `stacks` Cripple stacks of the whip's own strength (`cripple` of a
// Finesse source's, so the stacks and the lash together keep parity, below). A press more than `window` s after the last
// starts the combo again. Found once per world (DRIVERS_WHIP_FIND); after that it is forged at Sela's forge (WHIP_RECIPE).
//
// AWAKENED (CRIPPLE_CLONE): every third accepted lash (weapon-arts.ts AWAKENED_ARTS.every, the awakened move
// "cripple-clones") calls a Cripple clone: a short-lived spectral copy of the Wayfarer, violet and green, that glides to the
// foe nearest it and lashes it every `every` s. A lash deals `share` of the hit the clone was called with, times
// (1 + `perStack` × the foe's Cripple stacks), times Ember Form's own boost while Ember Form holds (`ember`, by rank), and
// lays `stacks` stacks. At most `cap` at once (a fourth replaces the oldest), and never past `summons` friendly summons in
// all (the Shadow Clone, live Infector Mites and these): the clones count against that budget and against Close View's
// actor cap (each is one captured actor). Runtime only, never saved: a reload, a new area or a death clears them, as the
// Shadow Clone is cleared.
//
// BREACH THE MULTIVERSE (BREACH): a Transit Lattice art (weapon-arts.ts WEAPON_ARTS.arts.breach; armed by three lashes, held,
// let go in the ring's gold window like every weapon art). Released, every crippled foe within `reach` tiles of the Wayfarer
// explodes (at most `maxBlasts`, nearest first): its blast strikes it for (`base` + `perStack` × its stacks) of the release's
// power and every other foe within `radius` of it for `splash` of that. Then `spend` of its stacks are spent and the rest stay
// (half, rounded up: a Breach cashes out the Cripple built up, so it is never a free second payout of all of it, yet the next
// Breach does not start from nothing; clearing them all left a steady fight at four stacks a Breach, and the art below the plain
// lash). Nothing crippled in reach: the charge is kept and nothing is spent. It works only with the whip in hand (weapon-arts.ts artFor).
//
// Save (additive at schema 14; ensureDriversWhip, called by types.ts freshSave and migrateSave): save.driversWhip =
//   { v: 1, unlocked: bool (the forge recipe), forged: whole number, find: null | { v, i, rx, ry, state: "waiting" | "opened", x?, y? } }
// The whip itself is an ordinary item (name and property below). Unknown fields are kept.
//
// Bounds: the clones, their lash flashes and Breach's blasts are fixed pools made once per Game and reused; Breach's sources are
// read into a fixed scratch list. The whip's lingering lashes (game.whipLashes) are a fixed pool of `lash.pool`, each with its
// samples in preallocated typed arrays and at most `lash.maxHits` foes; the Shadow Clone's (game.cloneLashes) a second fixed pool
// of `lash.clonePool`, ended too when the clone goes; runtime only, never saved: a reload, a new area or a death clears them (exact resume drops a lash still lingering, as it drops a flying shot's flash). Nothing is allocated per frame; everything runs on the update's dt (pause and background stop it).
import { homePass, registerFindObject } from "./relic-hunter.js?v=r1569-316910f9d19b"; // re-homing's pass-on (2026-12-21)
import { hashSeed } from "./random.js?v=r1569-316910f9d19b";
import { FIND_PLACE, reachableFindTile, settleFindSpot } from "./landscape.js?v=r1569-316910f9d19b"; // where a find may stand (reachable ground)
import { crippleStacks, clearCripple } from "./cripple.js?v=r1569-316910f9d19b";
import { shakeQuiet } from "./spino-rex.js?v=r1569-316910f9d19b"; // the screen shake's quiet rule (Screen shake off, Reduce motion, Safe mode)

export const DRIVERS_WHIP = Object.freeze({
  name: "Driver's Whip", key: "primary-drivers-whip", property: "lash",
  text: "A long lash of braided black hide with a green-lit cracker. Each lash lays Cripple; the third of a combo cracks overhead and lays more.",
  // items.ts PRIMARY_PROFILES["primary-drivers-whip"]: `range` tiles of reach, `damage` the base of a hit; the lash itself strikes
  // with its S (`lash`, below); `arc` is the narrow line other copies of a swing still read (the Shadow Clone's).
  profile: Object.freeze({ shape: "lash", range: 3.3, arc: 20, damage: 6 }),
  // The combo: each lash's share of a hit, its Cripple stacks, the drawn lash's bend (presentation: +1 curls to the aim's right),
  // and its S (DRIVERS_WHIP.lash): `curl` the S's sway either side of the aim line (tiles; + bellies first to the aim's right, so
  // the backhand mirrors the forehand), `tip` the S's full width at its far end (tiles). The crack is nearly straight, widest at the tip.
  steps: Object.freeze([
    Object.freeze({ name: "forehand", share: .84, stacks: 1, bend: 1, curl: .45, tip: .8 }),
    Object.freeze({ name: "backhand", share: .84, stacks: 1, bend: -1, curl: -.45, tip: .8 }),
    Object.freeze({ name: "crack", share: 1.12, stacks: 2, bend: 0, curl: .12, tip: 1 }),
  ]), // ×0.8 in the Cripple kit balance pass (Tim, 2026-11-29; was .75/.75/1): the kit led a Might build ~1.3x on one foe early;
  // ×1.4 in the weapon boosts (Tim, 2026-12-05; was .6/.6/.8): the whip sat at .53-.95 of the median weapon form
  // A lash's hit (Tim, 2026-11-30: "an S that lingers for about a second, wider at the far end, slimmer near the Wayfarer"): the
  // S runs from the hand `profile.range` tiles along the aim (its reach grows with the reach bonuses, as before), its centre line
  // `samples` points (one full sine of `curl`), its width from `widthNear` at the hand to the step's `tip`. A foe whose body
  // overlaps it is struck; it is cut square at the reach and where it meets a wall. It lingers `linger` s: each foe that enters
  // it then takes the lash's hit once (at most `maxHits` foes a lash). `pool` live at once (three lashes and their glyph echoes at
  // the fastest press; a further one replaces the oldest). Drawn: the hide unfurls over `unfurl` s (under reduced motion too, since 2026-12-02),
  // the area's band at `band` alpha, both fading over the linger.
  // `clonePool`: the Shadow Clone's own lashes (spell-clone.ts cloneSwing; game.cloneLashes), a pool of their own so they never
  // push the Wayfarer's out of hers nor steer her hand (lashOut); a further one replaces the oldest (its crack long fired).
  lash: Object.freeze({ widthNear: .3, linger: 1, samples: 13, pool: 6, clonePool: 4, maxHits: 24, unfurl: .1, band: .24 }),
  window: 1.1, // seconds: a press later than this after the last begins the combo again
  cripple: .5, // the strength of its stacks, as a share of a Finesse source's (cripple.ts crippleStrength of the weapon bonus)
  stun: Object.freeze({ ordinary: .14, boss: .06 }), recoil: .12, // a light stagger a lash (the stagger governor still applies)
  item: Object.freeze({ tier: "epic", above: 2 }), // the found whip: tier, and its power `above` the Wayfarer's level
  forged: Object.freeze({ tier: "rare", above: 0 }), // a forged copy
  look: Object.freeze({ sleeve: "#2e322d", hide: "#2a1c22", hideHi: "#5b3a4a", grip: "#6b4a2e", band: "#c6a46f", cracker: "#9dff8a", crack: "#e9ffd0", glow: "#a6ec5c",
    crackLife: .2, coil: .34 }), // Standard View: the crack's flash (s) and the coil's size (tiles)
  // The crack at the tip (Tim, 2026-12-06: "a crack-like explosion at the end of the whip ... when you attack, it's definitely a
  // crack explosion at the end"; then "if you space it correctly and hit an enemy with the crack, they should take the hit and the
  // crack"; then "about 20% extra damage"). Once per lash (Echo copies too: each is a lash of its own, its hit already scaled by
  // the copy's share), when the hide is fully out (`lash.unfurl` s after the press): every foe whose body is within `radius` tiles
  // of the S's tip (where it ends, walls cut) takes `share` of the lash's hit (its `base`, before the glyphs, as the S's own hit),
  // whether or not the S struck it: a foe the S struck there takes both (the sweet spot); one nearer the hand only the S; one by
  // the tip the S missed only the crack. At most `maxFoes` a crack; `stun` (s) a light stagger (a quarter on bosses and elites,
  // game.ts artBlow; an Echo copy's crack none, and no on-hit Echoes). Drawn (both views): a white flash and a ring out to
  // `radius` over `flash` s with `sparks` sparks thrown off (reduced motion: the flash alone, `stillFlash` s, no sparks or ring);
  // a sweet-spot hit brightens it (`sweet`, the ring and flash scale) and pops "CRACK" over the tip for `pop` s.
  // A sweet-spot crack of her own original lash gives the view a small shake (Tim, 2026-12-06; 2026-12-07: never an Echo copy's
  // nor the Shadow Clone's): the game's existing screen shake
  // (game.spinoShake, renderer.ts shakeOffset), `shake` its power (at most `shake` × 9 px: under 2 px, below the Sky Crash slam's
  // .22) for `shakeMs` ms, never weaker than one already running, and none with Options → Screen shake off, Reduce motion or
  // Safe mode (spino-rex.ts shakeQuiet).
  crack: Object.freeze({ radius: .9, share: .2, maxFoes: 6, stun: .1, bossStun: .25, flash: .26, stillFlash: .12, sparks: 6, sweet: 1.5, pop: .5, shake: .18, shakeMs: 110 }), // bossStun: the stun's share on a boss or elite (artBlow's quarter; the Shadow Clone's crack reads it)
});
// One find per world (the Infector hive's pattern, infector-mite.ts MITE_FIND, farther out and on its own key): a Driver's
// post in the open world, laid after generation as the very last object of its section (game.ts loadArea, after the hive), in
// a section chosen from the seed among those not yet explored when it is first chosen, so no ground a journey has seen changes.
export const DRIVERS_WHIP_FIND = Object.freeze({
  v: 1, key: "drivers-whip-find:v1", // a new placement rule takes a new key, never a change to this one
  ring: Object.freeze({ min: 22, max: 34 }), // sections from Ember Refuge (|rx| + |ry|): farther than the hive (10-18)
  tries: 64,
  scent: 1, // within this many sections (either way) of a waiting post, entering a section tells of it (the hive tells from 2)
  away: 5, edge: 2,
  name: "A Driver's post", opened: "A Driver's post, bare",
  drawn: 1.5,
});
// Sela's forge, once the post is found: a new whip from cinder iron and lumen dust (a forged copy is a rare piece at the
// Wayfarer's level; strengthen and awaken it as any weapon).
export const WHIP_RECIPE = Object.freeze({ cinderIron: 12, lumenDust: 6 });

export const CRIPPLE_CLONE = Object.freeze({
  cap: 3, // the most at once; a fourth replaces the oldest
  summons: 8, // the most friendly summons in all (the Shadow Clone, live Infector Mites, Cripple clones); none is called past it
  life: 6, fade: .8, // seconds each lasts; the last `fade` it fades and no longer lashes
  every: 1.1, // seconds between a clone's lashes
  share: .085, // a lash's share of the hit it was called with
  perStack: .1, maxStacks: 10, // × (1 + perStack × min(stacks, maxStacks)) of the foe it lashes
  ember: Object.freeze({ base: .25, perRank: .05 }), // while Ember Form holds: × (1 + base + perRank × its rank)
  stacks: 1, // Cripple stacks each lash lays (the whip's strength)
  reach: 3, // a clone lashes a foe this near (tiles, plus its body)
  hunt: 7, // it hunts foes this near the Wayfarer
  speed: 5, // tiles a second it glides
  ring: 1.1, // with nothing to hunt it keeps its own place this far round the Wayfarer
  stun: .08,
  up: Object.freeze({ life: 2 }), // awakened with Breach selected too: each lasts this much longer (it tells between fights: in a steady fight the fourth replaces the oldest first)
  flash: .28, // a lash's drawn life (presentation only; .18 before the whip's visual passes, too short to read the S)
  colors: Object.freeze({ robe: "#2b1838", edge: "#9dff8a", eye: "#e9ffd0", lash: "#a6ec5c", deep: "#4b1d73" }),
});
export const BREACH = Object.freeze({
  name: "Breach the Multiverse",
  share: 1, // the art's own weight on the charge's share (weapon-arts.ts WEAPON_ARTS.arts.breach)
  reach: 6, // crippled foes this near the Wayfarer explode
  maxBlasts: 8, // at most this many a release, nearest first
  radius: 1.6, // each blast strikes every foe this near its centre
  base: .5, perStack: .165, // ×1.5 in the Cripple kit balance pass (Tim, 2026-11-29; was .33/.11): it lifts the kit after awakening only; its source takes (base + perStack × stacks) of the release's power
  splash: .25, // every other foe in the blast takes this share of that
  spend: .5, // the share of each source's stacks a blast spends (rounded up; the rest stay as they were)
  stun: .3, knock: .3, poseMs: 520,
  life: .55, // a blast's drawn life
  colors: Object.freeze({ rift: "#9dff8a", core: "#f2ffe0", deep: "#4b1d73", shard: "#c58cff" }),
  messages: Object.freeze({ none: "Breach: nothing crippled near you; the charge is kept." }),
});

const plain = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const num = (v, lo, hi, d = 0) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };
export const isDriversWhip = (item) => !!item && (item.id === DRIVERS_WHIP.key || item.name === DRIVERS_WHIP.name);
// The lash step for combo position `n` (1..3).
export const whipStep = (n) => DRIVERS_WHIP.steps[Math.max(1, Math.min(DRIVERS_WHIP.steps.length, Math.trunc(Number(n)) || 1)) - 1];
// The combo position after a press at `now` (ms), given the last {step, at}.
export function nextWhipStep(prev, now) {
  const at = Number(prev?.at), step = Math.trunc(Number(prev?.step)) || 0;
  return Number.isFinite(at) && step >= 1 && now - at <= DRIVERS_WHIP.window * 1000 ? step % DRIVERS_WHIP.steps.length + 1 : 1;
}

// ---------------------------------------------------------------- the save
function normalFind(f) {
  if (!plain(f) || !Number.isInteger(f.rx) || !Number.isInteger(f.ry) || !["waiting", "opened"].includes(f.state)) return null;
  const out = { ...f, v: DRIVERS_WHIP_FIND.v, i: Math.max(0, Math.floor(Number(f.i) || 0)) };
  if (!(Number.isFinite(out.x) && Number.isFinite(out.y))) { delete out.x; delete out.y; }
  return out;
}
export function ensureDriversWhip(save) {
  if (!save || typeof save !== "object") return null;
  const raw = plain(save.driversWhip) ? save.driversWhip : {};
  save.driversWhip = { ...raw, v: 1, unlocked: raw.unlocked === true, forged: Math.max(0, Math.min(1e6, Math.floor(Number(raw.forged) || 0))), find: normalFind(raw.find) };
  return save.driversWhip;
}
const record = (save) => (plain(save?.driversWhip) && save.driversWhip.v === 1 ? save.driversWhip : ensureDriversWhip(save));
export const whipRecipeOpen = (save) => record(save)?.unlocked === true;

// The item: the found whip, or a forged copy (`forged` true). Its power from the Wayfarer's level.
export function whipItem(save, forged = false) {
  const T = forged ? DRIVERS_WHIP.forged : DRIVERS_WHIP.item, level = Math.max(1, Math.floor(Number(save?.level) || 1)), power = level + T.above, n = forged ? record(save).forged : 0;
  return { id: forged ? `${DRIVERS_WHIP.key}-forged-${n}` : DRIVERS_WHIP.key, name: DRIVERS_WHIP.name, slot: "primary", power, basePower: power, upgradeRank: 0, property: DRIVERS_WHIP.property, tier: T.tier, affixes: [] };
}
// Sela's forge (Pack → Forge). `store(item)` puts the item in the pack (game.ts storeInventoryItem); false refuses (full).
export function forgeDriversWhip(save, store) {
  const R = WHIP_RECIPE, m = (save.materials ||= {}), iron = Math.max(0, Number(m.cinderIron) || 0), dust = Math.max(0, Number(m.lumenDust) || 0);
  if (!whipRecipeOpen(save)) return { ok: false, message: "Find a Driver's post first: its whip teaches Sela the braid." };
  if (iron < R.cinderIron || dust < R.lumenDust) return { ok: false, message: `A Driver's Whip takes ${R.cinderIron} cinder iron and ${R.lumenDust} lumen dust (you have ${iron} and ${dust}).` };
  const F = record(save); F.forged += 1; const item = whipItem(save, true);
  if (typeof store === "function" && store(item) === false) { F.forged -= 1; return { ok: false, message: "Your pack is full." }; }
  m.cinderIron = iron - R.cinderIron; m.lumenDust = dust - R.lumenDust;
  return { ok: true, item, message: `Sela braids a new Driver's Whip (${R.cinderIron} cinder iron, ${R.lumenDust} lumen dust). It is in your pack.` };
}

// ---------------------------------------------------------------- the find
// The i-th candidate section: a ring from DRIVERS_WHIP_FIND.ring and a place round it, both from the seed. Pure.
export function whipFindCandidate(seed, i) {
  const h = hashSeed(`${seed}:${DRIVERS_WHIP_FIND.key}:${i}`), R = DRIVERS_WHIP_FIND.ring, d = R.min + (h % (R.max - R.min + 1)), t = (h >>> 8) % (4 * d), q = Math.floor(t / d), k = t % d;
  return q === 0 ? { rx: d - k, ry: k } : q === 1 ? { rx: -k, ry: d - k } : q === 2 ? { rx: k - d, ry: -k } : { rx: k, ry: k - d };
}
// Records the post's section the first time (the first candidate from `from` not yet explored). Returns the record or null.
export function chooseWhipFind(save, from = 0) {
  const F = record(save); if (!F) return null;
  if (F.find && from <= F.find.i) return F.find;
  const explored = plain(save.explored) ? save.explored : {};
  for (let i = from; i < from + DRIVERS_WHIP_FIND.tries; i++) { const c = whipFindCandidate(save.seed, i); if (!explored[`${c.rx},${c.ry}`]) return (F.find = { v: DRIVERS_WHIP_FIND.v, i, rx: c.rx, ry: c.ry, state: "waiting" }); }
  return F.find = null;
}
const HAZARD = /water|lava|pit|chasm|canyon|void|Gate|wall|Wall|sea|Sea|shoal|marsh|ice/;
function openTiles(map) { // the tiles the find's own rule allows, in map order
  const w = map.width || Math.round(Math.sqrt(map.tiles.length)) || 32, h = Math.floor(map.tiles.length / w), entry = map.entry || { x: w / 2, y: h / 2 }, E = DRIVERS_WHIP_FIND.edge;
  const taken = new Set((map.objects || []).map((o) => `${Math.round(o.x)},${Math.round(o.y)}`)), open = [];
  for (const t of map.tiles) if (t && !t.blocked && !t.environment && !t.structure && !t.chasm && !t.elev && t.x >= E && t.y >= E && t.x < w - E && t.y < h - E && Math.hypot(t.x - entry.x, t.y - entry.y) >= DRIVERS_WHIP_FIND.away && !taken.has(`${t.x},${t.y}`) && !HAZARD.test(String(t.kind))) open.push(t);
  return open;
}
// The find's tile (FIND_PLACE.v 2: reachable; landscape.ts reachableFindTile keeps the hash's own tile when it is).
function openSpot(map, seed, rx, ry) { return reachableFindTile(map, openTiles(map), hashSeed(`${seed}:${DRIVERS_WHIP_FIND.key}-at:${rx},${ry}`)); }
export const whipPostObject = (find) => ({ id: `drivers-post:${find.rx},${find.ry}`, kind: "driversPost", name: find.state === "opened" ? DRIVERS_WHIP_FIND.opened : DRIVERS_WHIP_FIND.name, x: find.x, y: find.y, state: find.state === "opened" ? "opened" : "closed", actions: find.state === "opened" ? [] : ["open"], actionLabels: { open: "Take the whip from the post" } });
// The open world's post (game.ts loadArea, the very last object laid in a section: after the Infector hive). `firstSeen`: no
// atlas record of this section before this load. Returns the laid object or null. A waiting site that turns out to be a town,
// or to have no open ground, passes to the next candidate (this section, now explored, is passed over).
export function layWhipFind(map, save, rx, ry, firstSeen) {
  if (!map?.tiles?.length) return null;
  const f = chooseWhipFind(save); if (!f || f.rx !== rx || f.ry !== ry || f.home?.in) return null; /* phase 2: one kept in a crossing is laid there (treasure-annex.ts) */
  if (!Number.isFinite(f.x)) {
    const at = firstSeen && !map.settlement ? openSpot(map, save.seed, rx, ry) : null;
    if (!at) { if (!homePass(save, f, "driversWhip")) chooseWhipFind(save, f.i + 1); return null; } /* a re-homed site passes on round its new place (relic-hunter.ts RELIC_LEADS.rehome) */
    f.x = at.x; f.y = at.y; f.place = FIND_PLACE.v;
  } else if (!(f.place >= FIND_PLACE.v)) settleFindSpot(map, f, openTiles(map)); // laid before FIND_PLACE.v 2: a waiting find in a walled pocket moves once to reachable ground
  if (map.objects?.some((o) => o.kind === "driversPost")) return null;
  const o = whipPostObject(f); (map.objects ||= []).push(o); return o;
}
// A line when a waiting post lies within DRIVERS_WHIP_FIND.scent sections of (rx, ry) but not in it; else null.
export function whipScent(save, rx, ry) {
  const f = save?.driversWhip?.find; if (!f || f.state !== "waiting") return null;
  const dx = f.rx - rx, dy = f.ry - ry; if ((!dx && !dy) || Math.max(Math.abs(dx), Math.abs(dy)) > DRIVERS_WHIP_FIND.scent) return null;
  const way = `${dy < 0 ? "north" : dy > 0 ? "south" : ""}${dx > 0 ? "east" : dx < 0 ? "west" : ""}`;
  return `A crack like a whip on the wind, and a sickly green flicker: something waits to the ${way}, a section off.`;
}
// Taking the whip. `store(item)` puts it in the pack (false: full, and the post keeps it). { ok, first, item?, message }.
export function openWhipPost(save, o, store) {
  const F = record(save), f = F?.find;
  if (o?.kind !== "driversPost" || !f) return { ok: false, first: false, message: "Nothing here to take." };
  if (f.state === "opened") { Object.assign(o, { state: "opened", actions: [], name: DRIVERS_WHIP_FIND.opened }); return { ok: true, first: false, message: "The post is bare now." }; }
  const item = whipItem(save, false);
  if (typeof store === "function" && store(item) === false) return { ok: false, first: false, message: "Your pack is full: make room to take the whip." };
  Object.assign(o, { state: "opened", actions: [], name: DRIVERS_WHIP_FIND.opened });
  f.state = "opened"; F.unlocked = true;
  return { ok: true, first: true, item, message: `A Driver's post: the ${DRIVERS_WHIP.name} hangs coiled on it, its cracker still lit. It is in your pack. Sela can braid more now: ${WHIP_RECIPE.cinderIron} cinder iron and ${WHIP_RECIPE.lumenDust} lumen dust at her forge.` };
}

// ---------------------------------------------------------------- the clones and Breach (runtime, game.crippleClones)
const freshClone = () => ({ on: false, seq: 0, x: 0, y: 0, left: 0, life: 1, power: 0, cripple: 0, cd: 0, dx: 1, dy: 0, target: null, slot: 0, swing: 0, moving: false });
const freshLash = () => ({ life: 0, x0: 0, y0: 0, x1: 0, y1: 0 });
const freshBlast = () => ({ life: 0, x: 0, y: 0, r: 0, n: 0, ox: 0, oy: 0 }); // (ox, oy): where she stood (its drawn thread)
export function createClonePool(where = "") {
  return { where, seq: 0, clones: Array.from({ length: CRIPPLE_CLONE.cap }, freshClone), lashes: Array.from({ length: CRIPPLE_CLONE.cap * 2 }, freshLash),
    blasts: Array.from({ length: BREACH.maxBlasts }, freshBlast), sources: Array.from({ length: BREACH.maxBlasts }, () => ({ e: null, n: 0, d: 0 })) };
}
// Spends BREACH.spend of a blasted foe's `n` stacks (rounded up): the rest stay. All of them: the record is cleared.
function spendStacks(e, n) {
  const r = e?.cripple, left = n - Math.ceil(n * BREACH.spend); if (!r) return;
  if (!(left > 0)) clearCripple(e); else r.n = Math.min(r.n, left);
}
const pool = (game) => (game.crippleClones ||= createClonePool(typeof game.orreryWhere === "function" ? game.orreryWhere() : ""));
export const clonesLive = (game) => { let n = 0; for (const c of game?.crippleClones?.clones || []) if (c.on) n++; return n; };
export function clearCrippleClones(game) {
  const K = game?.crippleClones; if (!K) return;
  for (const c of K.clones) { c.on = false; c.target = null; } for (const l of K.lashes) l.life = 0; for (const b of K.blasts) b.life = 0;
}
// Friendly summons out now (the clones' budget): the Shadow Clone, live Infector Mites, the Cripple clones and the Flesh Giant.
export function friendlySummons(game, now = game?.lastUpdateNow || 0) {
  let n = clonesLive(game); for (const m of game?.mites?.mites || []) if (m.on) n++;
  if (typeof game?.shadowCloneActive === "function" && game.shadowCloneActive(now)) n++;
  if (game?.corpseGolem?.on) n++; // the Flesh Giant (corpse-golem.ts, the Charnel Censer's Charnel Colossus): one summon
  return n;
}
// Ember Form's running record in either active slot (Double Major, 2026-12-12; as items.js?v=r1569-316910f9d19b's helper, restated: items.ts imports this module).
const emberRec = (save) => { const m = save?.magicSkills, a = m?.active, b = m?.active2; return a?.id === "ember-form" && Number(a.remaining) > 0 ? a : b?.id === "ember-form" && Number(b.remaining) > 0 ? b : null; };
const emberOn = (save) => !!emberRec(save);
// Ember Form's boost on a clone's lash (1 when it does not hold).
export function cloneEmberScale(save) {
  if (!emberOn(save)) return 1;
  const rank = Math.max(1, Math.min(3, Math.floor(Number(emberRec(save).rank) || Number(save.magicSkills?.learned?.["ember-form"]) || 1)));
  return 1 + CRIPPLE_CLONE.ember.base + CRIPPLE_CLONE.ember.perRank * rank;
}
// One lash's damage: `power` (the hit the clone was called with) on a foe carrying `stacks`, with Ember Form's `ember` scale.
export const cloneLashAmount = (power, stacks, ember = 1) => Math.max(0, Number(power) || 0) * CRIPPLE_CLONE.share * (1 + CRIPPLE_CLONE.perStack * Math.min(CRIPPLE_CLONE.maxStacks, Math.max(0, Math.floor(Number(stacks) || 0)))) * Math.max(1, Number(ember) || 1);
// Breach: the share of the release's power the blast's source takes for `stacks`.
export const breachShare = (stacks) => BREACH.base + BREACH.perStack * Math.max(0, Math.floor(Number(stacks) || 0));

const stand = (game, x, y) => (typeof game.miteCanStand === "function" ? game.miteCanStand(x, y) : true);
const foeOk = (game, e) => (typeof game.miteFoeOk === "function" ? game.miteFoeOk(e) : !!e && !e.dead && e.hp > 0);
const bodyR = (e) => Math.max(.28, Number(e?.bodyRadius) || .38);
// Calls a clone (awakened-arts.ts, the third lash of an awakened whip). `power`: the hit (before the Wayfarer's damage scale);
// `crip`: the whip's Cripple strength; `up`: Breach selected too. False: refused (the summons budget is full).
export function spawnCrippleClone(game, now, power, crip, up = false, d = null) {
  const K = pool(game), C = CRIPPLE_CLONE; let slot = null, oldest = null;
  for (const c of K.clones) { if (!c.on) { slot = c; break; } if (!oldest || c.left < oldest.left) oldest = c; }
  if (!slot) slot = oldest; // at the cap: the oldest gives way
  else if (friendlySummons(game, now) >= C.summons) return false;
  const p = game.player, ax = Number(d?.x) || (p.facing === "left" ? -1 : p.facing === "right" ? 1 : 0), ay = Number(d?.y) || (p.facing === "up" ? -1 : p.facing === "down" ? 1 : 0);
  K.seq = (K.seq + 1) % 1e9; const side = K.seq % 2 ? 1 : -1, a = Math.atan2(ay, ax) + side * 1.9; // beside and a little behind, alternating sides
  let x = p.x + Math.cos(a) * .9, y = p.y + Math.sin(a) * .9; if (!stand(game, x, y)) { x = p.x; y = p.y; }
  const life = C.life + (up ? C.up.life : 0);
  Object.assign(slot, freshClone(), { on: true, seq: K.seq, x, y, left: life, life, power: Math.max(0, Number(power) || 0), cripple: Math.max(0, Number(crip) || 0), cd: C.every * .35, dx: ax || 1, dy: ay, slot: K.seq % C.cap });
  return true;
}
function nearestFoe(game, c, p) {
  let best = null, bd = Infinity;
  for (const e of game.enemies || []) { if (!foeOk(game, e) || Math.hypot(e.x - p.x, e.y - p.y) > CRIPPLE_CLONE.hunt) continue; const d = Math.hypot(e.x - c.x, e.y - c.y); if (d < bd) { bd = d; best = e; } }
  return best;
}
function glide(game, c, gx, gy, dist) {
  const dx = gx - c.x, dy = gy - c.y, d = Math.hypot(dx, dy); if (!(d > 1e-6) || !(dist > 0)) { c.moving = false; return; }
  const k = Math.min(dist, d) / d, nx = c.x + dx * k, ny = c.y + dy * k; c.moving = true;
  if (stand(game, nx, ny)) { c.x = nx; c.y = ny; } else if (stand(game, nx, c.y)) c.x = nx; else if (stand(game, c.x, ny)) c.y = ny; else c.moving = false;
}
function lashFlash(K, x0, y0, x1, y1) { let f = K.lashes[0]; for (const q of K.lashes) { if (q.life <= 0) { f = q; break; } if (q.life < f.life) f = q; } f.life = CRIPPLE_CLONE.flash; f.x0 = x0; f.y0 = y0; f.x1 = x1; f.y1 = y1; }
// Every frame (game.ts update, beside tickAwakenedArts). A lash lands through game.cloneLash(c, e, now).
export function tickCrippleClones(game, dt, now = 0) {
  const K = game.crippleClones; if (!K) return;
  const t = num(dt, 0, .25), where = typeof game.orreryWhere === "function" ? game.orreryWhere() : "";
  if (K.where !== where) { clearCrippleClones(game); K.where = where; return; }
  for (const l of K.lashes) if (l.life > 0) l.life = Math.max(0, l.life - t);
  for (const b of K.blasts) if (b.life > 0) b.life = Math.max(0, b.life - t);
  const p = game.player, C = CRIPPLE_CLONE; if (!(p?.hp > 0)) { clearCrippleClones(game); return; }
  for (const c of K.clones) {
    if (!c.on) continue;
    c.left -= t; c.swing = Math.max(0, c.swing - t); if (!(c.left > 0)) { c.on = false; c.target = null; continue; }
    if (Math.hypot(c.x - p.x, c.y - p.y) > C.hunt * 2) { c.x = p.x; c.y = p.y; } // left far behind (a blink, a long dash): set beside her again
    c.cd = Math.max(0, c.cd - t);
    const fading = c.left <= C.fade, e = fading ? null : nearestFoe(game, c, p);
    c.target = e ? e.id : null;
    if (!e) { const a = c.slot * Math.PI * 2 / C.cap + Math.PI * .5, gx = p.x + Math.cos(a) * C.ring, gy = p.y + Math.sin(a) * C.ring; glide(game, c, gx, gy, C.speed * t); continue; }
    const gap = Math.hypot(e.x - c.x, e.y - c.y) - bodyR(e);
    c.dx = e.x - c.x; c.dy = e.y - c.y; { const m = Math.hypot(c.dx, c.dy) || 1; c.dx /= m; c.dy /= m; }
    if (gap > C.reach * .8) { glide(game, c, e.x - c.dx * C.reach * .7, e.y - c.dy * C.reach * .7, C.speed * t); if (gap > C.reach) continue; } else c.moving = false;
    if (c.cd <= 0) { c.cd = C.every; c.swing = C.flash; lashFlash(K, c.x + .5, c.y + .45, e.x + .5, e.y + .45); if (typeof game.cloneLash === "function") game.cloneLash(c, e, now); }
  }
}
// Breach the Multiverse (weapon-arts.ts release). `power`: the release's power (the charge's share and the art's weight in).
// Returns the blasts made (0: nothing crippled in reach; the caller keeps the charge). Blows land through game.artBlow.
export function breachRelease(game, now, power) {
  const K = pool(game), B = BREACH, p = game.player, cx = p.x + .5, cy = p.y + .45, S = K.sources; let n = 0;
  for (const s of S) { s.e = null; s.n = 0; s.d = 0; }
  for (const e of game.enemies || []) {
    const k = crippleStacks(e); if (!(k > 0) || !foeOk(game, e)) continue;
    const d = Math.hypot(e.x + .5 - cx, e.y + .45 - cy); if (d > B.reach + bodyR(e)) continue;
    if (n < S.length) { S[n].e = e; S[n].n = k; S[n].d = d; n++; continue; }
    let far = 0; for (let i = 1; i < S.length; i++) if (S[i].d > S[far].d) far = i; // full: the nearest are kept
    if (d < S[far].d) { S[far].e = e; S[far].n = k; S[far].d = d; }
  }
  if (!n) return 0;
  for (let i = 0; i < n; i++) { // every source's blast; the stacks are read before any blow lands
    const s = S[i], x = s.e.x + .5, y = s.e.y + .45, amount = Math.max(0, Number(power) || 0) * breachShare(s.n);
    for (const e of game.enemies || []) { if (e.dead || (e !== s.e && !foeOk(game, e))) continue; if (Math.hypot(e.x + .5 - x, e.y + .45 - y) > B.radius + Math.max(0, bodyR(e) - .38)) continue; game.artBlow(e, e === s.e ? amount : amount * B.splash, now, B.stun, x, y, B.knock); }
    const f = K.blasts[i]; f.life = B.life; f.x = x; f.y = y; f.r = B.radius; f.n = s.n; f.ox = cx; f.oy = cy;
  }
  for (let i = 0; i < n; i++) spendStacks(S[i].e, S[i].n);
  for (const s of S) s.e = null; // no reference kept past the release
  return n;
}

// ---------------------------------------------------------------- the lash's lingering S (runtime, game.whipLashes)
const freshS = () => ({ on: false, seq: 0, age: 0, step: 1, curl: 0, tip: 0, range: 0, ox: 0, oy: 0, dx: 1, dy: 0, n: 0, cut: false,
  xs: new Float64Array(DRIVERS_WHIP.lash.samples), ys: new Float64Array(DRIVERS_WHIP.lash.samples), ws: new Float64Array(DRIVERS_WHIP.lash.samples),
  hits: new Array(DRIVERS_WHIP.lash.maxHits).fill(null), nh: 0, hit: null,
  cracked: false, crackAge: 0, tx: 0, ty: 0, cn: 0, sweet: 0 }); // the crack at the tip (DRIVERS_WHIP.crack): fired, when, where, how many it struck and how many of those the S struck too
export function createLashPool(open = null, size = DRIVERS_WHIP.lash.pool) { return { seq: 0, open, lashes: Array.from({ length: size }, freshS) }; }
const lashOpen = (game) => (typeof game.whipOpen === "function" ? (x, y) => game.whipOpen(x, y) : null);
const lashPool = (game) => (game.whipLashes ||= createLashPool(lashOpen(game)));
// The Shadow Clone's lashes (Tim, 2026-12-07): a pool of their own (DRIVERS_WHIP.lash.clonePool), made once per Game, runtime only
// as hers (never saved: exact resume, a new area, a death or the clone's end clears them).
const cloneLashPool = (game) => (game.cloneLashes ||= createLashPool(lashOpen(game), DRIVERS_WHIP.lash.clonePool));
// The S of combo step `step` into lash record `L`: from (ox, oy) along (dx, dy), `range` tiles. `open(x, y)` false: a wall; the
// S stops at the last open point before it (checked every quarter tile). Pure on `L`; nothing allocated.
export function traceLash(L, ox, oy, dx, dy, range, step, open = null) {
  const S = DRIVERS_WHIP.lash, q = whipStep(step), m = Math.hypot(Number(dx) || 0, Number(dy) || 0), ux = m > 0 ? dx / m : 1, uy = m > 0 ? dy / m : 0, nx = -uy, ny = ux, N = L.xs.length, R = Math.max(0, Number(range) || 0);
  L.step = DRIVERS_WHIP.steps.indexOf(q) + 1; L.curl = q.curl; L.tip = q.tip; L.range = R; L.ox = ox; L.oy = oy; L.dx = ux; L.dy = uy; L.cut = false;
  L.xs[0] = ox; L.ys[0] = oy; L.ws[0] = S.widthNear; L.n = 1; let px = ox, py = oy;
  for (let i = 1; i < N; i++) {
    const t = i / (N - 1), off = q.curl * Math.sin(2 * Math.PI * t), x = ox + ux * R * t + nx * off, y = oy + uy * R * t + ny * off, w = S.widthNear + (q.tip - S.widthNear) * t;
    if (open) {
      const k = Math.max(1, Math.ceil(Math.hypot(x - px, y - py) * 4)); let stop = 0;
      for (let j = 1; j <= k; j++) if (!open(px + (x - px) * j / k, py + (y - py) * j / k)) { stop = j; break; }
      if (stop) { const f = (stop - 1) / k; if (f > 0) { const w0 = L.ws[L.n - 1]; L.xs[L.n] = px + (x - px) * f; L.ys[L.n] = py + (y - py) * f; L.ws[L.n] = w0 + (w - w0) * f; L.n++; } L.cut = true; break; }
    }
    L.xs[L.n] = x; L.ys[L.n] = y; L.ws[L.n] = w; L.n++; px = x; py = y;
  }
  return L;
}
// Whether a body of radius `r` at (x, y) overlaps lash `L`'s S: within half the S's width there (plus its radius) of the centre
// line, not past the reach (cut square there, as the old line was: `range` + the body beyond a standard one), and with open
// ground between it and the S (a wall between them shields it). Pure; nothing allocated.
export function lashTouches(L, x, y, r = .38, open = null) {
  if (!L || L.n < 2) return false;
  const pad = Math.max(0, r - .38); if ((x - L.ox) * L.dx + (y - L.oy) * L.dy > L.range + pad) return false;
  let best = Infinity, bx = 0, by = 0, bd = 0;
  for (let i = 1; i < L.n; i++) {
    const ax = L.xs[i - 1], ay = L.ys[i - 1], vx = L.xs[i] - ax, vy = L.ys[i] - ay, l2 = vx * vx + vy * vy, u = l2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * vx + (y - ay) * vy) / l2)) : 0;
    const cx = ax + vx * u, cy = ay + vy * u, d = Math.hypot(x - cx, y - cy), margin = d - ((L.ws[i - 1] + (L.ws[i] - L.ws[i - 1]) * u) / 2 + r);
    if (margin < best) { best = margin; bx = cx; by = cy; bd = d; }
  }
  if (best > 0) return false;
  if (open) { const k = Math.ceil(bd * 4); for (let j = 1; j < k; j++) if (!open(bx + (x - bx) * j / k, by + (y - by) * j / k)) return false; }
  return true;
}
const lashHas = (L, e) => { for (let i = 0; i < L.nh; i++) if (L.hits[i] === e) return true; return false; };
function endLash(L) { L.on = false; L.hit = null; for (let i = 0; i < L.nh; i++) L.hits[i] = null; L.nh = 0; L.cracked = false; L.crackAge = 0; L.cn = 0; L.sweet = 0; }
// A lash (game.ts primaryAttack): its S into the pool (a free record, else the oldest's), walls cut. The caller sets `hit` (the
// swing's record for game.meleeHitFoe) once its damage is known.
export function castLash(game, ox, oy, dx, dy, range, step, clone = false) {
  const K = clone ? cloneLashPool(game) : lashPool(game); let f = null, old = null;
  for (const L of K.lashes) { if (!L.on) { f = L; break; } if (!old || L.age > old.age) old = L; }
  f ||= old; endLash(f); traceLash(f, ox, oy, dx, dy, range, step, K.open);
  K.seq = (K.seq + 1) % 1e9; f.seq = K.seq; f.on = true; f.age = 0; return f;
}
// The foes a lash strikes on its first frame (each marked, so the linger never strikes it again). Allocates the result only, as
// primaryAttackHits does.
export function lashFirstHits(game, L, enemies, open = game.whipLashes?.open || null) {
  const out = [];
  for (const e of enemies || []) { if (L.nh >= L.hits.length) break; if (typeof game.whipLashFoe === "function" && !game.whipLashFoe(e)) continue; if (!lashTouches(L, e.x + .5, e.y + .45, bodyR(e), open)) continue; L.hits[L.nh++] = e; out.push(e); }
  return out;
}
// Every frame (game.ts update): each live lash ages; while it lingers, each foe that enters it takes its hit once (game.meleeHitFoe;
// the Shadow Clone's, game.cloneLashFoe). The clone's lashes end with the clone (gone, stepped into, or its time out).
export function tickWhipLashes(game, dt, now = 0) {
  if (!game.whipLashes && !game.cloneLashes) return;
  if (!(game.player?.hp > 0)) { clearWhipLashes(game); return; }
  const C = game.cloneLashes; if (C && typeof game.shadowCloneActive === "function" && !game.shadowCloneActive(now)) for (const L of C.lashes) if (L.on) endLash(L);
  const t = num(dt, 0, .25); let struck = tickPool(game, game.whipLashes, t, now);
  if (tickPool(game, C, t, now)) struck = true;
  if (struck && typeof game.reconcileConsequences === "function") game.reconcileConsequences();
}
function tickPool(game, K, t, now) {
  if (!K) return false; const S = DRIVERS_WHIP.lash; let struck = false;
  for (const L of K.lashes) {
    if (!L.on) continue; L.age += t; if (!(L.age < S.linger)) { endLash(L); continue; }
    if (!L.cracked && L.hit && L.age >= S.unfurl - 1e-9) { whipCrack(game, L, now, K.open); struck = struck || L.cn > 0; } // the crack, once the hide is out
    if (!L.hit || L.nh >= L.hits.length) continue;
    for (const e of game.enemies || []) {
      if (lashHas(L, e) || !game.whipLashFoe(e) || !lashTouches(L, e.x + .5, e.y + .45, bodyR(e), K.open)) continue;
      L.hits[L.nh++] = e; if (L.hit.clone) game.cloneLashFoe(e, L.hit, now); else game.meleeHitFoe(e, L.hit, now); struck = true; if (L.nh >= L.hits.length) break;
    }
  }
  return struck;
}
// The crack at lash `L`'s tip (DRIVERS_WHIP.crack), once: each foe within `radius` (plus its body beyond a standard one) of the
// tip, with open ground between, takes `share` of the lash's hit through game.whipCrackBlow (game.ts: as a weapon art's blow;
// an Echo copy's as an Echo's; the Shadow Clone's through game.cloneCrackBlow), whether or not the S struck it (the S's foes
// there: the sweet spot, counted in `sweet`). At most `maxFoes`. Who may be struck: game.whipCrackFoe (no person, friend, summon
// or ally; not far above or below). Only her own original lash's sweet spot shakes the view (never an Echo copy's or the clone's).
// Nothing allocated.
export function whipCrack(game, L, now = 0, open = game.whipLashes?.open || null) {
  if (!L || !L.on || L.cracked || L.n < 1) return 0;
  const C = DRIVERS_WHIP.crack, H = L.hit, tx = L.xs[L.n - 1], ty = L.ys[L.n - 1];
  L.cracked = true; L.crackAge = L.age; L.tx = tx; L.ty = ty; L.cn = 0; L.sweet = 0;
  const amount = Math.max(0, Number(H?.base) || 0) * C.share; if (!(amount > 0)) return 0;
  for (const e of game.enemies || []) {
    if (L.cn >= C.maxFoes) break;
    if (!e || e.dead || (typeof game.whipCrackFoe === "function" ? !game.whipCrackFoe(e) : !foeOk(game, e))) continue;
    const ex = e.x + .5, ey = e.y + .45, d = Math.hypot(ex - tx, ey - ty); if (d > C.radius + Math.max(0, bodyR(e) - .38)) continue;
    if (open) { const k = Math.ceil(d * 4); let wall = false; for (let j = 1; j < k; j++) if (!open(tx + (ex - tx) * j / k, ty + (ey - ty) * j / k)) { wall = true; break; } if (wall) continue; }
    const sweet = lashHas(L, e); L.cn++; if (sweet) L.sweet++;
    if (H.clone) { if (typeof game.cloneCrackBlow === "function") game.cloneCrackBlow(e, amount, now, tx, ty, !!H.isEcho); }
    else if (typeof game.whipCrackBlow === "function") game.whipCrackBlow(e, amount, now, tx, ty, !!H.isEcho);
  }
  if (L.sweet > 0 && !H.isEcho && !H.clone) crackShake(game, now);
  return L.cn;
}
// The sweet spot's small shake (DRIVERS_WHIP.crack `shake`, `shakeMs`): the game's existing screen shake, written in place (as
// sky-hammer.ts slamShake), never weaker than one already running; nothing when the view keeps still (spino-rex.ts shakeQuiet:
// Screen shake off, Reduce motion or Safe mode). Presentation only.
function crackShake(game, now) {
  const C = DRIVERS_WHIP.crack; if (shakeQuiet(game.presentation)) return;
  const q = game.spinoShake, was = q && now < q.until ? Number(q.power) || 0 : 0; if (was >= C.shake) return;
  const o = q && typeof q === "object" ? q : (game.spinoShake = { at: 0, until: 0, power: 0 });
  o.at = now; o.until = now + C.shakeMs; o.power = C.shake;
}
export function clearWhipLashes(game) { const K = game?.whipLashes, C = game?.cloneLashes; if (K) for (const L of K.lashes) endLash(L); if (C) for (const L of C.lashes) endLash(L); }
export const lashesLive = (game) => { let n = 0; for (const L of game?.whipLashes?.lashes || []) if (L.on) n++; return n; };
export const cloneLashesLive = (game) => { let n = 0; for (const L of game?.cloneLashes?.lashes || []) if (L.on) n++; return n; };

// ---------------------------------------------------------------- presentation
const PT = { x: 0, y: 0 };
const cloneAlpha = (c) => Math.max(0, Math.min(1, c.left / CRIPPLE_CLONE.fade, (c.life - c.left) / .25));
// Close View (close-view.ts captureActor): the clone as the green-lit wraith (close-view-models.ts crippleWraith).
export function clonePresentation(c) {
  if (!c?.on || !Number.isFinite(c.x) || !Number.isFinite(c.y)) return null;
  return { kind: "crippleWraith", x: c.x + .5, y: c.y + .82, yaw: Math.atan2(c.dy, c.dx), shadow: true, alpha: .72 * cloneAlpha(c), pose: c.swing > 0 ? "attack" : undefined, amount: c.swing > 0 ? 1 - c.swing / CRIPPLE_CLONE.flash : 0 };
}
// A clone seen from above at (x, y) pixels; `u` a tile in pixels. `swing` (1 at the lash's start, 0 at its end) and (dx, dy),
// the way it lashes: it leans in and its whip arm comes over from behind its shoulder down the line (still: held on the line).
export function drawCloneBody(ctx, x, y, u, alpha, t, still, swing = 0, dx = 1, dy = 0) {
  const C = CRIPPLE_CLONE.colors, bob = still ? 0 : Math.sin(t * 5) * u * .03, k = swing > 0 ? 1 - swing : 1, lean = swing > 0 && !still ? Math.sin(Math.PI * k) * u * .08 : 0, lx = dx * lean, ly = dy * lean;
  ctx.save(); ctx.globalAlpha = alpha;
  ctx.fillStyle = C.deep + "55"; ctx.beginPath(); ctx.ellipse(x, y + u * .36, u * .3, u * .1, 0, 0, 7); ctx.fill();
  ctx.fillStyle = C.robe; ctx.beginPath(); ctx.moveTo(x - u * .24, y + u * .32 + bob); ctx.quadraticCurveTo(x - u * .28 + lx, y - u * .1 + ly, x - u * .12 + lx, y - u * .2 + ly); ctx.lineTo(x + u * .12 + lx, y - u * .2 + ly); ctx.quadraticCurveTo(x + u * .28 + lx, y - u * .1 + ly, x + u * .24, y + u * .32 + bob); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = C.edge; ctx.lineWidth = Math.max(1, u * .03); ctx.stroke();
  ctx.fillStyle = C.robe; ctx.beginPath(); ctx.arc(x + lx, y - u * .32 + ly, u * .15, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = C.eye; ctx.fillRect(x + lx - u * .07, y + ly - u * .34, u * .04, u * .03); ctx.fillRect(x + lx + u * .03, y + ly - u * .34, u * .04, u * .03);
  if (swing > 0) { // the whip arm: cocked back over the shoulder, then down the line toward its foe
    const sx0 = x + lx + (dx >= 0 ? u * .16 : -u * .16), sy0 = y + ly - u * .18, a = Math.atan2(dy, dx), turn = still ? 0 : (1 - Math.min(1, k / .45)) * 2.2 * (dx >= 0 ? -1 : 1), hx = sx0 + Math.cos(a + turn) * u * .3, hy = sy0 + Math.sin(a + turn) * u * .3 - (still ? 0 : (1 - Math.min(1, k / .45)) * u * .15);
    ctx.strokeStyle = C.edge; ctx.lineWidth = Math.max(3, u * .11); ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(sx0, sy0); ctx.lineTo(hx, hy); ctx.stroke(); // its lit edge, then the sleeve
    ctx.strokeStyle = C.robe; ctx.lineWidth = Math.max(2, u * .07); ctx.beginPath(); ctx.moveTo(sx0, sy0); ctx.lineTo(hx, hy); ctx.stroke();
    ctx.strokeStyle = C.eye; ctx.lineWidth = Math.max(1.5, u * .05); ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + Math.cos(a + turn) * u * .16, hy + Math.sin(a + turn) * u * .16); ctx.stroke(); }
  ctx.restore();
}
// A clone's lash from (x0, y0) to (x1, y1) pixels, `k` 0..1 through its flash: a small S unfurling to its foe over the first
// `unfurl` of the flash (still: whole), thick at the hand and thin at the tip, a crack burst at the tip once it is out.
const CLONE_LASH = Object.freeze({ unfurl: .4, curl: .2, segs: 8 });
function drawCloneLash(ctx, x0, y0, x1, y1, k, s, alpha, still) {
  const C = CRIPPLE_CLONE.colors, Q = CLONE_LASH, vx = x1 - x0, vy = y1 - y0, nx = -vy * Q.curl, ny = vx * Q.curl, out = still ? 1 : Math.min(1, k / Q.unfurl), N = Q.segs;
  let px = x0, py = y0;
  for (let i = 1; i <= N; i++) { const u = i / N; if (u > out + 1e-6 && i > 1) break; const uu = Math.min(u, out), w = Math.sin(2 * Math.PI * uu), x = x0 + vx * uu + nx * w, y = y0 + vy * uu + ny * w;
    ctx.globalAlpha = alpha; ctx.strokeStyle = C.lash; ctx.lineWidth = Math.max(2, s * (.1 - .065 * uu)); ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(x, y); ctx.stroke(); px = x; py = y; }
  if (out >= 1) { const c = still ? 0 : Math.min(1, (k - Q.unfurl) / (1 - Q.unfurl)), r = s * (.1 + .16 * c); ctx.globalAlpha = alpha * (1 - c * .7); ctx.strokeStyle = C.eye; ctx.lineWidth = Math.max(1, s * .03); ctx.beginPath(); for (let i = 0; i < 5; i++) { const a = i * Math.PI * .4 + .2; ctx.moveTo(px + Math.cos(a) * r * .3, py + Math.sin(a) * r * .3); ctx.lineTo(px + Math.cos(a) * r, py + Math.sin(a) * r); } ctx.stroke(); }
  ctx.globalAlpha = alpha; ctx.fillStyle = C.eye; ctx.beginPath(); ctx.arc(px, py, Math.max(2, s * .05), 0, 7); ctx.fill();
}
// The lash's motion, presentation only (2026-11-30, the whip's visual passes): seconds of a lash record's age, the clock its S
// strikes on, so the hand, the hide and the S never drift apart. The press strikes at once, so the throw runs with the unfurl:
// the hand comes through from its cock as the hide rolls out (`lash.unfurl`), the cracker snaps at the tip (`look.crackLife`),
// the hand follows through, then the hide is drawn back to the hand over `back` while the S it struck (the area, its band and a
// lit scar down its centre line) lingers and fades. `taper`: the hide's width (tiles) from the hand to the tip, by quarters.
// `std`: Standard View's hand per step: the grip's turn from the aim (radians; + toward the step's first belly) at the cock and
// at the end of the follow-through, the hand's reach toward the aim at the crack and its lift (tiles; the crack is overhead).
// `loop`: the rolling loop's glow at the unfurling front (tiles). `scar`: the lit centre line's alpha. Close View's floor draws
// the hide as its shadow (`shadow` alpha) while the lifted lash is out (`lifted` s); the shadow and the S share the samples.
export const WHIP_MOTION = Object.freeze({
  follow: .22, back: Object.freeze([.3, .44]), taper: Object.freeze([.085, .062, .042, .026]), loop: .14, scar: .55, shadow: .38, lifted: .24,
  std: Object.freeze([
    Object.freeze({ cock: -2.4, follow: 1.1, reach: .3, lift: .06 }), // forehand: from behind the whip hand, across
    Object.freeze({ cock: 2.4, follow: -1.1, reach: .3, lift: .06 }), // backhand: from across the body, back out
    Object.freeze({ cock: 0, follow: 0, reach: .34, lift: .5 }), // the overhead crack: from high over the shoulder, straight down the aim
  ]),
  coil: Object.freeze({ sway: .08, swing: .22 }), // the coil at the hip as she walks: its bob (tiles) and the tail's swing (radians); still under reduced motion
  // Close View (240 ms, the press's record: `at` its shares). The lifted lash (lashPresentation) is the rolling loop while it
  // unfurls (`frames`: up to each share of the record, the share `u` of it laid out), then the whole S. `hand`: the whip hand's
  // place in the lifted lash's frame (tiles; +x the aim, +y the aim's right, +z up) at the crack, `cock` where it starts each
  // step: the lash's root follows it. close-view-hero.ts whipLashPose throws the arm through the same marks.
  close: Object.freeze({
    frames: Object.freeze([Object.freeze({ to: .17, u: .28 }), Object.freeze({ to: .42, u: .66 })]),
    at: Object.freeze({ cock: .05, crack: .42, follow: .66 }),
    hand: Object.freeze([.34, -.2, .92]),
    cock: Object.freeze([Object.freeze([-.12, -.42, 1.06]), Object.freeze([.05, .22, 1.02]), Object.freeze([-.06, -.12, 1.5])]),
  }),
});
const smooth = (k) => { const t = Math.max(0, Math.min(1, k)); return t * t * (3 - 2 * t); };
// How far out the hide is (`out`: 0 at the hand, 1 the whole S) at `age`, and how much of it is still out (`keep`: it is drawn
// back after the crack). Written into one scratch record (read it at once; no allocation).
const SPAN = { out: 0, keep: 1 };
export function lashHideSpan(age, still = false) {
  const S = DRIVERS_WHIP.lash, B = WHIP_MOTION.back; SPAN.out = still ? 1 : Math.min(1, Math.max(0, age) / S.unfurl); SPAN.keep = 1 - smooth((age - B[0]) / (B[1] - B[0]));
  return SPAN;
}
// One lash's S on the floor (main.js?v=r1569-316910f9d19b's combat overlay, both views: Close View draws it on its floor), from its record: the band
// is the area it strikes (the same samples and widths lashTouches reads) with a lit scar down its centre line, the hide runs
// along that line, tapering from the hand to the tip, unfurling over `lash.unfurl` s with a glowing loop at its front, the
// cracker's snap at the tip, then the hide drawn back to the hand (WHIP_MOTION) while the band and the scar linger and fade.
// `still` (reduced motion): the hide unfurls and is drawn back as ever (Tim, 2026-12-02), without the loop's glow or the snap. `floor` (Close View): the hide is the
// lifted lash's shadow while that is out, then the scar alone.
function drawSLash(ctx, L, sx, sy, s, age, still, floor = false) {
  const S = DRIVERS_WHIP.lash, Lk = DRIVERS_WHIP.look, M = WHIP_MOTION, n = L.n; if (n < 2) return;
  const k = Math.max(0, Math.min(1, age / S.linger)), fade = 1 - k * k * (3 - 2 * k), span = lashHideSpan(age), out = span.out; // reduced motion unfurls and draws back the hide too (2026-12-02); its loop glow and snap stay out
  ctx.save(); ctx.lineCap = "round"; ctx.lineJoin = "round";
  ctx.beginPath(); // the band: one side out, the other back (each point's normal from its neighbours)
  for (let side = 1, pass = 0; pass < 2; pass++, side = -1) for (let c = 0; c < n; c++) {
    const i = pass ? n - 1 - c : c, a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), vx = L.xs[b] - L.xs[a], vy = L.ys[b] - L.ys[a], m = Math.hypot(vx, vy) || 1, h = L.ws[i] / 2 * side;
    const X = sx(L.xs[i] - vy / m * h), Y = sy(L.ys[i] + vx / m * h); if (!pass && !c) ctx.moveTo(X, Y); else ctx.lineTo(X, Y);
  }
  ctx.closePath(); ctx.globalAlpha = S.band * fade * (floor ? 1.25 : 1); ctx.fillStyle = Lk.glow; ctx.fill(); ctx.globalAlpha = (floor ? .8 : .5) * fade; ctx.strokeStyle = Lk.glow; ctx.lineWidth = Math.max(1, s * (floor ? .035 : .02)); ctx.stroke();
  // the scar: the S's centre line, lit, lingering with the band (it is what still reads once the hide is drawn back)
  ctx.globalAlpha = M.scar * fade * (floor ? 1.3 : 1); ctx.strokeStyle = Lk.crack; ctx.lineWidth = Math.max(1, s * .022);
  ctx.beginPath(); ctx.moveTo(sx(L.xs[0]), sy(L.ys[0])); for (let i = 1; i < n; i++) ctx.lineTo(sx(L.xs[i]), sy(L.ys[i])); ctx.stroke();
  const keep = floor ? 1 : span.keep, end = (n - 1) * out * keep, last = Math.floor(end), f = end - last, tx = last < n - 1 ? L.xs[last] + (L.xs[last + 1] - L.xs[last]) * f : L.xs[n - 1], ty = last < n - 1 ? L.ys[last] + (L.ys[last + 1] - L.ys[last]) * f : L.ys[n - 1];
  // the hide, from the hand to `end` (drawn back after the crack: its tip runs home along the S). Close View: its shadow.
  const shown = floor ? (still ? 0 : 1 - smooth((age - M.lifted * .7) / (M.lifted * .3))) : 1;
  if (shown > 0 && end > 1e-6) {
    const T = M.taper, segs = T.length;
    for (let pass = floor ? 1 : 0; pass < 2; pass++) for (let q = 0; q < segs; q++) { // a glow under the braid, then the braid tapering by quarters
      const a0 = Math.max(floor ? 0 : 1, (n - 1) * q / segs), a1 = Math.min(end, (n - 1) * (q + 1) / segs); if (!(a1 > a0)) continue; // Standard View: from the first sample out (the hand's own stretch is drawn from the grip, drawDriversWhipStd)
      ctx.globalAlpha = (floor ? M.shadow : pass ? .95 : .3) * fade * shown; ctx.strokeStyle = floor ? "#000000" : pass ? Lk.hide : Lk.glow; ctx.lineWidth = Math.max(pass ? 1.5 : 3, s * (pass ? T[q] : T[q] * 2.2));
      ctx.beginPath(); for (let j = 0, i0 = Math.floor(a0), i1 = Math.ceil(a1); i0 + j <= i1; j++) { const u = Math.max(a0, Math.min(a1, i0 + j)), i = Math.min(n - 2, Math.floor(u)), r = u - i, X = sx(L.xs[i] + (L.xs[i + 1] - L.xs[i]) * r), Y = sy(L.ys[i] + (L.ys[i + 1] - L.ys[i]) * r); if (!j) ctx.moveTo(X, Y); else ctx.lineTo(X, Y); }
      ctx.stroke();
    }
    if (!floor) { ctx.globalAlpha = .7 * fade * shown; ctx.strokeStyle = Lk.hideHi; ctx.lineWidth = Math.max(1, s * .018); // its highlight, the near half only
      ctx.beginPath(); ctx.moveTo(sx(L.xs[1]), sy(L.ys[1])); for (let i = 2; i <= Math.min(last, (n - 1) >> 1); i++) ctx.lineTo(sx(L.xs[i]), sy(L.ys[i])); ctx.stroke(); }
  } else if (!floor) { ctx.globalAlpha = 0; ctx.strokeStyle = Lk.hide; ctx.beginPath(); ctx.moveTo(sx(L.xs[0]), sy(L.ys[0])); ctx.lineTo(sx(L.xs[0]), sy(L.ys[0])); ctx.stroke(); } // nothing out: an empty stroke at the hand
  const X1 = sx(tx), Y1 = sy(ty);
  if (!still && out < 1) { const r = s * M.loop; ctx.globalAlpha = .55 * fade; ctx.fillStyle = Lk.glow; ctx.beginPath(); ctx.arc(X1, Y1, r, 0, 7); ctx.fill(); ctx.globalAlpha = .9; ctx.fillStyle = Lk.crack; ctx.beginPath(); ctx.arc(X1, Y1, r * .35, 0, 7); ctx.fill(); } // the rolling loop at the unfurling front
  const snap = !still && out >= 1 && age < S.unfurl + Lk.crackLife;
  if (snap) { const c = (age - S.unfurl) / Lk.crackLife, r = s * (.16 + .26 * c), ux = L.dx, uy = L.dy; // the crack: a burst of rays, a ring and a crescent thrown on past the tip
    ctx.globalAlpha = fade * (1 - c * .6); ctx.strokeStyle = Lk.crack; ctx.lineWidth = Math.max(1.5, s * .04); ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + .3; ctx.moveTo(X1 + Math.cos(a) * r * .35, Y1 + Math.sin(a) * r * .35); ctx.lineTo(X1 + Math.cos(a) * r, Y1 + Math.sin(a) * r); } ctx.stroke();
    ctx.globalAlpha = .7 * fade * (1 - c); ctx.lineWidth = Math.max(1, s * .025); ctx.beginPath(); ctx.arc(X1, Y1, r * 1.25, 0, 7); ctx.stroke();
    const ha = Math.atan2(sy(L.oy + uy) - sy(L.oy), sx(L.ox + ux) - sx(L.ox)), cx = X1 + Math.cos(ha) * r * .9, cy = Y1 + Math.sin(ha) * r * .9;
    ctx.strokeStyle = Lk.glow; ctx.lineWidth = Math.max(1.5, s * .035); ctx.beginPath(); ctx.arc(cx, cy, r * .8, ha - .9, ha + .9); ctx.stroke(); }
  if (L.cracked) drawCrackBurst(ctx, L, sx, sy, s, age - L.crackAge, still);
  if (out >= 1 && keep > .02 && shown > 0) { ctx.globalAlpha = fade; ctx.fillStyle = Lk.cracker; ctx.beginPath(); ctx.arc(X1, Y1, Math.max(2, s * .055), 0, 7); ctx.fill(); } // the cracker, at the hide's end
  ctx.restore();
}
// The crack's burst at a lash's tip, `a` s after it cracked (DRIVERS_WHIP.crack): a white flash, a ring thrown out to the crack's
// radius and `sparks` sparks flying off (their angles from the lash's seq, so nothing is stored or allocated); a sweet-spot hit
// (L.sweet) brighter and wider, with a "CRACK" popping over the tip. `still` (reduced motion): the brief flash alone.
const POP = { s: -1, font: "" }; // the pop's font, made again only when the tile size changes
const popFont = (s) => { if (POP.s !== s) { POP.s = s; POP.font = `bold ${Math.max(8, Math.round(s * .4))}px sans-serif`; } return POP.font; };
function drawCrackBurst(ctx, L, sx, sy, s, a, still) {
  const C = DRIVERS_WHIP.crack, Lk = DRIVERS_WHIP.look, X = sx(L.tx), Y = sy(L.ty), sw = L.sweet > 0 ? C.sweet : 1;
  if (still) { if (a < 0 || a >= C.stillFlash) return; ctx.globalAlpha = .85 * (1 - a / C.stillFlash); ctx.fillStyle = Lk.crack; ctx.beginPath(); ctx.arc(X, Y, s * C.radius * .3 * sw, 0, 7); ctx.fill(); ctx.globalAlpha = 1; return; }
  if (a >= 0 && a < C.flash) {
    const c = a / C.flash, R = s * C.radius * sw;
    ctx.globalAlpha = (1 - c) * (L.sweet ? 1 : .85); ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(X, Y, R * (.22 + .18 * c), 0, 7); ctx.fill(); // the flash
    ctx.globalAlpha = .9 * (1 - c); ctx.strokeStyle = L.sweet ? Lk.crack : Lk.glow; ctx.lineWidth = Math.max(1.5, s * (L.sweet ? .07 : .045) * (1 - c * .5)); ctx.beginPath(); ctx.arc(X, Y, R * (.35 + .65 * c), 0, 7); ctx.stroke(); // the ring, out to the radius
    ctx.globalAlpha = 1 - c; ctx.strokeStyle = Lk.crack; ctx.lineWidth = Math.max(1, s * .03); ctx.beginPath(); // the sparks
    for (let i = 0; i < C.sparks; i++) { const ang = (L.seq * 2.399 + i * 2 * Math.PI / C.sparks + (i & 1) * .35) % (2 * Math.PI), r0 = R * (.2 + .7 * c), r1 = r0 + R * (.18 + .1 * (i % 3)); ctx.moveTo(X + Math.cos(ang) * r0, Y + Math.sin(ang) * r0); ctx.lineTo(X + Math.cos(ang) * r1, Y + Math.sin(ang) * r1); }
    ctx.stroke();
  }
  if (L.sweet && a >= 0 && a < C.pop && typeof ctx.fillText === "function") { const c = a / C.pop; // the sweet spot's pop
    ctx.globalAlpha = 1 - c * c; ctx.fillStyle = Lk.crack; ctx.strokeStyle = "#1a0f14"; ctx.lineWidth = Math.max(2, s * .06); ctx.textAlign = "center"; ctx.font = popFont(s);
    const py = Y - s * (.45 + .35 * c); if (typeof ctx.strokeText === "function") ctx.strokeText("CRACK", X, py); ctx.fillText("CRACK", X, py); }
  ctx.globalAlpha = 1;
}
// Every live lash (main.js?v=r1569-316910f9d19b's combat overlay; `sx`, `sy` tiles to pixels, `s` a tile in pixels). One pass over the fixed pool.
export function drawWhipLashes(ctx, game, sx, sy, s, floor = false) {
  const K = game?.whipLashes, C = game?.cloneLashes; if (!K && !C) return;
  const still = !!(game.presentation?.reduceMotion || game.presentation?.safeMode);
  if (K) for (const L of K.lashes) if (L.on) drawSLash(ctx, L, sx, sy, s, L.age, still, floor);
  if (C) for (const L of C.lashes) if (L.on) drawSLash(ctx, L, sx, sy, s, L.age, still, floor); // the Shadow Clone's, from where it stood
}
// The newest live lash while its hide is out (before it is drawn back: WHIP_MOTION.back), else null: Standard View's hand
// follows it (drawDriversWhipStd). One pass over the fixed pool.
export function lashOut(game) {
  let best = null; for (const L of game?.whipLashes?.lashes || []) if (L.on && L.age < WHIP_MOTION.back[1] && (!best || L.age < best.age)) best = L;
  return best;
}
// A lash's S for a strike geometry `q` (x, y, dx, dy, range; `step`, else the step `bend` names) on open ground, `k` 0..1 through
// its linger: the drawing without a live record (previews, tests). The game draws its live lashes with drawWhipLashes.
const PREVIEW = freshS();
export function drawLashCrack(ctx, q, sx, sy, s, k, bend = 0, still = false) {
  const step = Number(q?.step) || (bend > 0 ? 1 : bend < 0 ? 2 : 3);
  traceLash(PREVIEW, Number(q?.x) || 0, Number(q?.y) || 0, Number(q?.dx) || 0, Number(q?.dy) || 0, Number(q?.range) || 0, step);
  drawSLash(ctx, PREVIEW, sx, sy, s, Math.max(0, Math.min(1, Number(k) || 0)) * DRIVERS_WHIP.lash.linger, still);
}
// The whip in hand (Standard View, renderer.ts, after the body). (x, y): the Wayfarer's centre in pixels. At rest the lash hangs
// in a loose coil at the hip, bobbing and its tail swinging with her stride (`walk`, her walk phase; still under reduced motion).
// While a lash's hide is out (`L`, lashOut: its record, so the hand runs on the S's own clock) the hand throws: from the step's
// cock (WHIP_MOTION.std) through the aim as the hide unfurls, on into the follow-through, home as the hide is drawn back, the
// hide running from the grip to the S (reduced motion too, since 2026-12-02). `lashing` with no record (a preview, an Echo's copy):
// the grip along `aim` (the strike geometry, or an aim) alone. `charge` (0..1, Breach the Multiverse held): the whip raised and
// circling over her head, a loop that widens as the charge fills. No allocation.
function stdGrip(ctx, hx, hy, gx, gy, s) { // the wrapped grip along (gx, gy) from the hand, its brass band and knob
  const K = DRIVERS_WHIP.look; ctx.strokeStyle = K.grip; ctx.lineWidth = Math.max(3, s * .085); ctx.beginPath(); ctx.moveTo(hx - gx * s * .08, hy - gy * s * .08); ctx.lineTo(hx + gx * s * .14, hy + gy * s * .14); ctx.stroke();
  ctx.fillStyle = K.band; ctx.fillRect(hx + gx * s * .12 - s * .03, hy + gy * s * .12 - s * .03, s * .06, s * .06); ctx.fillRect(hx - gx * s * .08 - s * .025, hy - gy * s * .08 - s * .025, s * .05, s * .05);
}
export function drawDriversWhipStd(ctx, x, y, s, facing, lashing, aim, L = null, still = false, walk = 0, charge = 0, t = 0) {
  const K = DRIVERS_WHIP.look, M = WHIP_MOTION, side = facing === "left" ? -1 : 1; let hx = x + side * s * .26, hy = y - s * .02;
  ctx.save(); ctx.lineCap = "round"; ctx.lineJoin = "round";
  if (charge > 0) { // Breach held: the arm up, the lash circling overhead
    const c = Math.min(1, charge), cx = x + side * s * .05, cy = y - s * (.95 + .1 * c), R = s * (.28 + .22 * c), a0 = still ? 0 : t * 9;
    hx = x + side * s * .2; hy = y - s * .55; stdGrip(ctx, hx, hy, side * .25, -1, s);
    ctx.globalAlpha = .35 + .4 * c; ctx.strokeStyle = K.glow; ctx.lineWidth = Math.max(3, s * .1); ctx.beginPath(); ctx.ellipse(cx, cy, R, R * .38, 0, a0, a0 + Math.PI * 1.6); ctx.stroke();
    ctx.globalAlpha = 1; ctx.strokeStyle = K.hide; ctx.lineWidth = Math.max(2, s * .045); ctx.beginPath(); ctx.moveTo(hx + side * .25 * s * .14, hy - s * .14); ctx.quadraticCurveTo(cx + Math.cos(a0) * R, cy + Math.sin(a0) * R * .38 + s * .1, cx + Math.cos(a0) * R, cy + Math.sin(a0) * R * .38); ctx.ellipse(cx, cy, R, R * .38, 0, a0, a0 + Math.PI * 1.6); ctx.stroke();
    const ta = a0 + Math.PI * 1.6; ctx.fillStyle = K.cracker; ctx.beginPath(); ctx.arc(cx + Math.cos(ta) * R, cy + Math.sin(ta) * R * .38, Math.max(2, s * .05), 0, 7); ctx.fill();
    ctx.restore(); return;
  }
  if (L && L.n >= 2) { // a lash out: the throw, on the S's own clock
    const T = M.std[Math.max(1, Math.min(3, L.step || 1)) - 1], ux = L.dx, uy = L.dy, nx = -uy, ny = ux, age = L.age, S = DRIVERS_WHIP.lash;
    // reduced motion keeps the whole throw too (Tim, 2026-12-02: as Close View's arm and lifted lash); only the flashes are left out
    const go = smooth(age / S.unfurl), fol = smooth((age - S.unfurl) / (M.follow - S.unfurl)), home = smooth((age - M.back[0]) / (M.back[1] - M.back[0]));
    const turn = (T.cock * (1 - go) + T.follow * fol) * (1 - home), c = Math.cos(turn), sn = Math.sin(turn), gx = ux * c + nx * sn, gy = uy * c + ny * sn;
    hx += ux * s * T.reach * go * (1 - home); hy += uy * s * T.reach * go * (1 - home) - s * T.lift * (1 - go);
    ctx.strokeStyle = K.sleeve; ctx.lineWidth = Math.max(3, s * .1); ctx.beginPath(); ctx.moveTo(x + side * s * .14, y - s * .14); ctx.lineTo(hx, hy); ctx.stroke(); // the whip arm, shoulder to hand
    const span = lashHideSpan(age), keep = span.keep, ex = hx + gx * s * .14, ey = hy + gy * s * .14;
    if (keep > .02) { // the hide from the grip down to the S (its first samples), bending with the throw
      const j = 1, tx = L.xs[j] * s, ty = L.ys[j] * s, bx = ex + gx * s * .22, by = ey + gy * s * .22;
      ctx.strokeStyle = K.hide; ctx.lineWidth = Math.max(2.5, s * M.taper[0]); ctx.globalAlpha = 1; ctx.beginPath(); ctx.moveTo(ex, ey); ctx.quadraticCurveTo(bx, by, tx, ty); ctx.stroke(); ctx.globalAlpha = 1;
    } else { // drawn back: the last of it swings in under the hand
      ctx.strokeStyle = K.hide; ctx.lineWidth = Math.max(2, s * .05); ctx.beginPath(); ctx.moveTo(ex, ey); ctx.quadraticCurveTo(ex + gx * s * .2, ey + s * .2, hx + side * s * .05, hy + s * .32); ctx.stroke();
    }
    stdGrip(ctx, hx, hy, gx, gy, s); ctx.restore(); return;
  }
  const ax = lashing && aim ? Number(aim.dx ?? aim.x) || side : side * .3, ay = lashing && aim ? Number(aim.dy ?? aim.y) || 0 : 1, m = Math.hypot(ax, ay) || 1; // `aim`: the strike geometry (dx, dy) or an aim (x, y)
  stdGrip(ctx, hx, hy, ax / m, ay / m, s);
  if (!lashing) { const C = M.coil, ph = still ? 0 : Number(walk) || 0, bob = Math.sin(ph * Math.PI) * s * C.sway, sw = Math.sin(ph * Math.PI * .5) * C.swing; // the coil at the hip: two loops and a trailing tail with its cracker
    const cx = hx + side * s * .05, cy = hy + s * .26 + Math.abs(bob), r = s * K.coil * .5, tx = cx - side * r * .6 + Math.sin(sw) * r * 1.4, ty = cy + r * 1.5 - Math.abs(Math.sin(sw)) * r * .3;
    ctx.strokeStyle = K.hide; ctx.lineWidth = Math.max(2, s * .05);
    ctx.beginPath(); ctx.moveTo(hx + ax / m * s * .14, hy + ay / m * s * .14); ctx.quadraticCurveTo(cx + side * r, cy - r, cx, cy - r * .2); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(cx, cy, r, r * .55, sw * .2, 0, 7); ctx.stroke(); ctx.beginPath(); ctx.ellipse(cx + side * r * .15, cy + r * .12, r * .8, r * .42, sw * .3, 0, 7); ctx.stroke();
    ctx.strokeStyle = K.hideHi; ctx.lineWidth = Math.max(1, s * .02); ctx.beginPath(); ctx.ellipse(cx, cy, r, r * .55, sw * .2, Math.PI, 2 * Math.PI); ctx.stroke();
    ctx.strokeStyle = K.hide; ctx.lineWidth = Math.max(1.5, s * .035); ctx.beginPath(); ctx.moveTo(cx - side * r, cy + r * .2); ctx.quadraticCurveTo(cx - side * r * 1.3, cy + r * 1.1, tx, ty); ctx.stroke();
    ctx.fillStyle = K.cracker; ctx.beginPath(); ctx.arc(tx, ty, Math.max(1.5, s * .03), 0, 7); ctx.fill(); }
  ctx.restore();
}
// The Driver's post in the world: an iron-shod post, the whip coiled on its hook, a green flicker over it while it waits.
export function drawWhipPost(ctx, o, s, now = 0) {
  const L = DRIVERS_WHIP.look, cx = (o.x + .5) * s, cy = (o.y + .7) * s, open = o.state === "opened", pulse = open ? 0 : .5 + .5 * Math.sin(now / 420 + o.y);
  ctx.save(); ctx.translate(cx, cy); ctx.scale(DRIVERS_WHIP_FIND.drawn, DRIVERS_WHIP_FIND.drawn); ctx.translate(-cx, -cy);
  if (!open) { const g = ctx.createRadialGradient(cx, cy - s * .4, 0, cx, cy - s * .4, s * .75); g.addColorStop(0, `rgba(157,255,138,${.18 + .14 * pulse})`); g.addColorStop(1, "rgba(75,29,115,0)"); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy - s * .4, s * .75, 0, 7); ctx.fill(); }
  ctx.fillStyle = "#00000044"; ctx.beginPath(); ctx.ellipse(cx, cy + s * .05, s * .26, s * .08, 0, 0, 7); ctx.fill();
  ctx.fillStyle = "#3b2a1e"; ctx.fillRect(cx - s * .06, cy - s * .78, s * .12, s * .8); // the post
  ctx.fillStyle = "#6e7378"; ctx.fillRect(cx - s * .075, cy - s * .08, s * .15, s * .07); ctx.fillRect(cx - s * .075, cy - s * .8, s * .15, s * .06); // its iron bands
  ctx.strokeStyle = "#8d918f"; ctx.lineWidth = Math.max(1.5, s * .03); ctx.beginPath(); ctx.moveTo(cx + s * .06, cy - s * .62); ctx.quadraticCurveTo(cx + s * .2, cy - s * .64, cx + s * .2, cy - s * .52); ctx.stroke(); // the hook
  if (!open) { ctx.strokeStyle = L.hide; ctx.lineWidth = Math.max(2, s * .045); ctx.beginPath(); ctx.ellipse(cx + s * .19, cy - s * .38, s * .12, s * .15, 0, 0, 7); ctx.stroke(); ctx.beginPath(); ctx.ellipse(cx + s * .2, cy - s * .34, s * .09, s * .13, 0, 0, 7); ctx.stroke();
    ctx.strokeStyle = L.grip; ctx.lineWidth = Math.max(2.5, s * .06); ctx.beginPath(); ctx.moveTo(cx + s * .18, cy - s * .55); ctx.lineTo(cx + s * .22, cy - s * .36); ctx.stroke();
    ctx.strokeStyle = L.hide; ctx.lineWidth = Math.max(1.5, s * .03); ctx.beginPath(); ctx.moveTo(cx + s * .27, cy - s * .26); ctx.quadraticCurveTo(cx + s * .34, cy - s * .1, cx + s * .26, cy); ctx.stroke();
    ctx.fillStyle = L.cracker; ctx.beginPath(); ctx.arc(cx + s * .26, cy, Math.max(1.5, s * .035), 0, 7); ctx.fill(); }
  ctx.restore();
}
// The clones, their lashes and Breach's blasts (Standard View; Close View's floor and cards through `capture`). One pass over
// the fixed pools; no allocation beyond Close View's capture closures (as the mites). While Breach is held (its charge, game.
// weaponArts.hold), each crippled foe in its reach wears a small rift that opens as the charge fills (at most BREACH.maxBlasts):
// the foes the release will blow. A blast: a tear opens at the foe, a thread of rift light runs to it from where she stood, the
// ring throws out and the shards fall; still (reduced motion): the ring, the tear and the cracks without the swell.
const CLONE_DASH = [3, 4], NO_DASH = []; // made once (no per-frame allocation)
const BREACH_VIEW = Object.freeze({ mark: .34, tether: .35, tear: .55, wave: 1.45 });
export function drawCrippleClones(ctx, game, toScreen, s, t, capture = null) {
  const still = !!(game.presentation?.reduceMotion || game.presentation?.safeMode), low = game.presentation?.effectiveQuality === "low", C = CRIPPLE_CLONE.colors, B = BREACH.colors, V = BREACH_VIEW;
  const H = game.weaponArts?.hold, p = game.player;
  const ext = typeof game.extinctionLadder === "function" && !!game.extinctionLadder(); // Extinction (extinction.ts): the whip's charge is its ladder; Breach is its full band
  if (H?.on && p && (ext ? game.extinction?.band === "full" : game.weaponArts.art === "breach")) { // the charge: the foes it will blow, marked
    const fill = Math.max(.1, Math.min(1, (Number(H.held) || 0) / 1.2)); let n = 0; ctx.save(); ctx.lineCap = "round";
    for (const e of game.enemies || []) { if (n >= BREACH.maxBlasts) break; const k = crippleStacks(e); if (!(k > 0) || !foeOk(game, e) || Math.hypot(e.x - p.x, e.y - p.y) > BREACH.reach + bodyR(e)) continue; n++;
      PT.x = e.x + .5; PT.y = e.y + .45; const [x, y] = toScreen(PT), pulse = still ? 1 : .8 + .2 * Math.sin(t * 9 + n), R = s * V.mark * (.6 + .4 * fill) * pulse;
      ctx.globalAlpha = .3 * fill; ctx.fillStyle = B.deep; ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.fill();
      ctx.globalAlpha = .85; ctx.strokeStyle = B.rift; ctx.lineWidth = Math.max(1.5, s * .04); ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.stroke();
      ctx.strokeStyle = B.core; ctx.lineWidth = Math.max(1, s * .03); ctx.beginPath(); ctx.moveTo(x, y - R * .8 * fill); ctx.quadraticCurveTo(x + R * .25 * fill, y, x, y + R * .8 * fill); ctx.quadraticCurveTo(x - R * .25 * fill, y, x, y - R * .8 * fill); ctx.stroke(); } // the tear, opening
    ctx.restore();
  }
  const K = game.crippleClones; if (!K) return;
  ctx.save(); try {
    ctx.lineCap = "round";
    for (const b of K.blasts) { if (!(b.life > 0)) continue; PT.x = b.x; PT.y = b.y; const [x, y] = toScreen(PT), k = b.life / BREACH.life, age = 1 - k, R = b.r * s * (still ? 1 : 1.2 - .35 * k);
      if (age < V.tether && Number.isFinite(b.ox)) { PT.x = b.ox; PT.y = b.oy; const [ox, oy] = toScreen(PT), q = 1 - age / V.tether; ctx.globalAlpha = .9 * q; ctx.strokeStyle = B.rift; ctx.lineWidth = Math.max(2, s * .07 * q); ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo((ox + x) / 2 + (y - oy) * .08, (oy + y) / 2 - (x - ox) * .08); ctx.lineTo(x, y); ctx.stroke(); ctx.strokeStyle = B.core; ctx.lineWidth = Math.max(1, s * .025 * q); ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo((ox + x) / 2 + (y - oy) * .08, (oy + y) / 2 - (x - ox) * .08); ctx.lineTo(x, y); ctx.stroke(); } // the thread of rift light from her
      ctx.globalAlpha = .35 * k; ctx.fillStyle = B.deep; ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.fill();
      ctx.globalAlpha = .85 * k; ctx.strokeStyle = B.rift; ctx.lineWidth = Math.max(2, s * .08 * k); ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.stroke();
      if (!still && !low) { ctx.globalAlpha = .45 * k; ctx.lineWidth = Math.max(1, s * .03); ctx.beginPath(); ctx.arc(x, y, R * (1 + (V.wave - 1) * age), 0, 7); ctx.stroke(); } // the wave thrown out
      { const o = age < V.tear ? Math.sin(Math.PI * age / V.tear) : 0, h = R * .55, w = R * .2 * (still ? .6 : o); if (w > .5) { ctx.globalAlpha = .95 * k; ctx.fillStyle = B.deep; ctx.beginPath(); ctx.moveTo(x, y - h); ctx.quadraticCurveTo(x + w, y, x, y + h); ctx.quadraticCurveTo(x - w, y, x, y - h); ctx.fill(); ctx.strokeStyle = B.core; ctx.lineWidth = Math.max(1, s * .035); ctx.stroke(); } } // the tear in the world at its heart
      ctx.globalAlpha = .85 * k; ctx.strokeStyle = B.core; ctx.lineWidth = Math.max(1.5, s * .04); ctx.beginPath(); for (let i = 0; i < 7; i++) { const a = i * Math.PI * 2 / 7 + b.n * .37, r0 = R * .3, r1 = R * (.55 + .35 * ((i * 3 + b.n) % 4) / 4); ctx.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0); ctx.lineTo(x + Math.cos(a + .25) * r1 * .7, y + Math.sin(a + .25) * r1 * .7); ctx.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1); } ctx.stroke(); // the rift's cracks
      if (!low) { ctx.fillStyle = B.shard; for (let i = 0; i < 6; i++) { const a = i * 1.05 + b.n, h = (still ? .3 : age) * s * .8; ctx.fillRect(x + Math.cos(a) * R * .6 - s * .03, y + Math.sin(a) * R * .6 - h - s * .03, s * .06, s * .06); } } }
    for (const l of K.lashes) { if (!(l.life > 0)) continue; PT.x = l.x0; PT.y = l.y0; const [x0, y0] = toScreen(PT); PT.x = l.x1; PT.y = l.y1; const [x1, y1] = toScreen(PT), k = l.life / CRIPPLE_CLONE.flash;
      drawCloneLash(ctx, x0, y0 - s * .2, x1, y1, 1 - k, s, Math.min(1, 1.6 * k), still); }
    ctx.globalAlpha = 1;
    for (const c of K.clones) {
      if (!c.on) continue;
      PT.x = c.x + .5; PT.y = c.y + .45; const [x, y] = toScreen(PT), al = cloneAlpha(c), sw = c.swing > 0 ? c.swing / CRIPPLE_CLONE.flash : 0;
      const captured = capture?.captureActor?.({ source: c, x: c.x + .5, y: c.y + .82, height: 1.8, draw: (g, unit) => drawCloneBody(g, (c.x + .5) * unit, (c.y + .45) * unit, unit, .7 * al, t, still, sw, c.dx, c.dy), sample: () => clonePresentation(c) });
      if (captured) { ctx.globalAlpha = .4 * al; ctx.fillStyle = C.edge; ctx.beginPath(); ctx.ellipse(x, y + s * .36, s * .3, s * .1, 0, 0, 7); ctx.fill(); ctx.globalAlpha = 1; continue; } // Close View: the model, and its glow on the floor
      drawCloneBody(ctx, x, y, s, .72 * al, t, still, sw, c.dx, c.dy);
      if (!low) { ctx.globalAlpha = .5 * al; ctx.strokeStyle = C.edge; ctx.lineWidth = 1.5; ctx.setLineDash(CLONE_DASH); ctx.beginPath(); ctx.arc(x, y, s * .45, 0, 7); ctx.stroke(); ctx.setLineDash(NO_DASH); ctx.globalAlpha = 1; }
    }
  } finally { ctx.restore(); }
}
// Close View's lifted lash (close-view-companion-models.ts whipLash, whipLashFore, whipLashBack) while a lash is out: the whip
// from the hand out along the aim, `range` long: while it unfurls the rolling loop (WHIP_MOTION.close.frames, its own models),
// then its step's S (the crack nearly straight), fading through the strike; reduced motion rolls it out the same way, so it
// stays on the hand while the arm keeps its swing (close-view-hero.ts whipLashPose). The S it strikes
// lingers on the floor (drawWhipLashes; Close View draws the hide there as this lash's shadow). Null when no lash is out.
export function lashPresentation(game, now) {
  const p = game?.player, q = p?.meleeStrike; if (!q || q.shape !== "lash" || !(now < (p.meleeUntil || 0))) return null;
  const k = 1 - Math.max(0, (p.meleeUntil - now) / 240), F = WHIP_MOTION.close.frames;
  const step = q.step === 1 || q.step === 2 ? q.step : 3, frame = k < F[0].to ? 0 : k < F[1].to ? 1 : 2, kind = LIFTED[step - 1][frame];
  // Close View stands her model at (x + .5, y + .82) while the S runs from (x + .5, y + .45): the lash runs from her hand to the
  // S's tip, so it is turned and stretched onto that tip (a few degrees), never moved off her hand.
  const x = p.x + .5, y = p.y + .82, ox = Number.isFinite(q.x) ? q.x : x, oy = Number.isFinite(q.y) ? q.y : p.y + .45, tx = ox + q.dx * q.range - x, ty = oy + q.dy * q.range - y, d = Math.hypot(tx, ty);
  return { kind, x, y, yaw: d > 1e-6 ? Math.atan2(ty, tx) : Math.atan2(q.dy, q.dx), scale: Math.max(.4, (d > 1e-6 ? d : q.range) / DRIVERS_WHIP.profile.range), alpha: k < .8 ? 1 : Math.max(0, 1 - (k - .8) / .2), pose: "idle", lift: 0 };
}
// The lifted lash's models by step (forehand, backhand, crack) and frame (the loop at its two shares, then the whole S).
const LIFTED = Object.freeze([Object.freeze(["whipLashFore0", "whipLashFore1", "whipLashFore"]), Object.freeze(["whipLashBack0", "whipLashBack1", "whipLashBack"]), Object.freeze(["whipLash0", "whipLash1", "whipLash"])]);
registerFindObject("driversWhip", whipPostObject); // phase 2: a treasure annex may keep it (relic-hunter.ts RELIC_LEADS.rehome.annexShare)
