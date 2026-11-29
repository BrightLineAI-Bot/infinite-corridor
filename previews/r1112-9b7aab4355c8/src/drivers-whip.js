// The Driver's Whip, Cripple clones and Breach the Multiverse (Tim's Cripple kit, step 3, 2026-11-29). Built on step 1's
// Cripple API (cripple.ts; game.ts crippleFoe / crippleStacksOf): this module holds the numbers, the find, the forge recipe,
// the clones' fixed pool, Breach's blasts and the drawings; game.ts, weapon-arts.ts and awakened-arts.ts call it.
//
// THE WHIP (DRIVERS_WHIP): a long-range primary that scales with Finesse (stamina), as the Cinder Pike and the Fourfold
// Daggers do (items.ts WEAPON_SCALING). A press is one lash (the plain press, PRIMARY_PRESS: no weighted wind-up, the reach is
// its weight): a narrow line `profile.range` tiles long. Three lashes make a combo (forehand, backhand, then the overhead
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
// read into a fixed scratch list. Nothing is allocated per frame; everything runs on the update's dt (pause and background stop it).
import { hashSeed } from "./random.js?v=r1112-9b7aab4355c8";
import { crippleStacks, clearCripple } from "./cripple.js?v=r1112-9b7aab4355c8";

export const DRIVERS_WHIP = Object.freeze({
  name: "Driver's Whip", key: "primary-drivers-whip", property: "lash",
  text: "A long lash of braided black hide with a green-lit cracker. Each lash lays Cripple; the third of a combo cracks overhead and lays more.",
  // items.ts PRIMARY_PROFILES["primary-drivers-whip"]: a narrow line (arc°) out to `range` tiles, `damage` the base of a hit.
  profile: Object.freeze({ shape: "lash", range: 3.3, arc: 20, damage: 6 }),
  // The combo: each lash's share of a hit, its Cripple stacks, and the drawn lash's bend (presentation: +1 curls to the aim's right).
  steps: Object.freeze([
    Object.freeze({ name: "forehand", share: .6, stacks: 1, bend: 1 }),
    Object.freeze({ name: "backhand", share: .6, stacks: 1, bend: -1 }),
    Object.freeze({ name: "crack", share: .8, stacks: 2, bend: 0 }),
  ]), // ×0.8 in the Cripple kit balance pass (Tim, 2026-11-29; was .75/.75/1): the kit led a Might build ~1.3x on one foe early
  window: 1.1, // seconds: a press later than this after the last begins the combo again
  cripple: .5, // the strength of its stacks, as a share of a Finesse source's (cripple.ts crippleStrength of the weapon bonus)
  stun: Object.freeze({ ordinary: .14, boss: .06 }), recoil: .12, // a light stagger a lash (the stagger governor still applies)
  item: Object.freeze({ tier: "epic", above: 2 }), // the found whip: tier, and its power `above` the Wayfarer's level
  forged: Object.freeze({ tier: "rare", above: 0 }), // a forged copy
  look: Object.freeze({ hide: "#2a1c22", hideHi: "#5b3a4a", grip: "#6b4a2e", band: "#c6a46f", cracker: "#9dff8a", crack: "#e9ffd0", glow: "#a6ec5c",
    crackLife: .2, coil: .34 }), // Standard View: the crack's flash (s) and the coil's size (tiles)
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
  flash: .18, // a lash's drawn life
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
function openSpot(map, seed, rx, ry) {
  const w = map.width || Math.round(Math.sqrt(map.tiles.length)) || 32, h = Math.floor(map.tiles.length / w), entry = map.entry || { x: w / 2, y: h / 2 }, E = DRIVERS_WHIP_FIND.edge;
  const taken = new Set((map.objects || []).map((o) => `${Math.round(o.x)},${Math.round(o.y)}`)), open = [];
  for (const t of map.tiles) if (t && !t.blocked && !t.environment && !t.structure && !t.chasm && !t.elev && t.x >= E && t.y >= E && t.x < w - E && t.y < h - E && Math.hypot(t.x - entry.x, t.y - entry.y) >= DRIVERS_WHIP_FIND.away && !taken.has(`${t.x},${t.y}`) && !HAZARD.test(String(t.kind))) open.push(t);
  return open.length ? open[hashSeed(`${seed}:${DRIVERS_WHIP_FIND.key}-at:${rx},${ry}`) % open.length] : null;
}
export const whipPostObject = (find) => ({ id: `drivers-post:${find.rx},${find.ry}`, kind: "driversPost", name: find.state === "opened" ? DRIVERS_WHIP_FIND.opened : DRIVERS_WHIP_FIND.name, x: find.x, y: find.y, state: find.state === "opened" ? "opened" : "closed", actions: find.state === "opened" ? [] : ["open"], actionLabels: { open: "Take the whip from the post" } });
// The open world's post (game.ts loadArea, the very last object laid in a section: after the Infector hive). `firstSeen`: no
// atlas record of this section before this load. Returns the laid object or null. A waiting site that turns out to be a town,
// or to have no open ground, passes to the next candidate (this section, now explored, is passed over).
export function layWhipFind(map, save, rx, ry, firstSeen) {
  if (!map?.tiles?.length) return null;
  const f = chooseWhipFind(save); if (!f || f.rx !== rx || f.ry !== ry) return null;
  if (!Number.isFinite(f.x)) {
    const at = firstSeen && !map.settlement ? openSpot(map, save.seed, rx, ry) : null;
    if (!at) { chooseWhipFind(save, f.i + 1); return null; }
    f.x = at.x; f.y = at.y;
  }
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
const freshBlast = () => ({ life: 0, x: 0, y: 0, r: 0, n: 0 });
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
// Friendly summons out now (the clones' budget): the Shadow Clone, live Infector Mites and the Cripple clones.
export function friendlySummons(game, now = game?.lastUpdateNow || 0) {
  let n = clonesLive(game); for (const m of game?.mites?.mites || []) if (m.on) n++;
  if (typeof game?.shadowCloneActive === "function" && game.shadowCloneActive(now)) n++;
  return n;
}
const emberOn = (save) => save?.magicSkills?.active?.id === "ember-form" && Number(save.magicSkills.active.remaining) > 0;
// Ember Form's boost on a clone's lash (1 when it does not hold).
export function cloneEmberScale(save) {
  if (!emberOn(save)) return 1;
  const rank = Math.max(1, Math.min(3, Math.floor(Number(save.magicSkills.active.rank) || Number(save.magicSkills?.learned?.["ember-form"]) || 1)));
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
    const f = K.blasts[i]; f.life = B.life; f.x = x; f.y = y; f.r = B.radius; f.n = s.n;
  }
  for (let i = 0; i < n; i++) spendStacks(S[i].e, S[i].n);
  for (const s of S) s.e = null; // no reference kept past the release
  return n;
}

// ---------------------------------------------------------------- presentation
const PT = { x: 0, y: 0 };
const cloneAlpha = (c) => Math.max(0, Math.min(1, c.left / CRIPPLE_CLONE.fade, (c.life - c.left) / .25));
// Close View (close-view.ts captureActor): the clone as the green-lit wraith (close-view-models.ts crippleWraith).
export function clonePresentation(c) {
  if (!c?.on || !Number.isFinite(c.x) || !Number.isFinite(c.y)) return null;
  return { kind: "crippleWraith", x: c.x + .5, y: c.y + .82, yaw: Math.atan2(c.dy, c.dx), shadow: true, alpha: .72 * cloneAlpha(c), pose: c.swing > 0 ? "attack" : undefined, amount: c.swing > 0 ? 1 - c.swing / CRIPPLE_CLONE.flash : 0 };
}
// A clone seen from above at (x, y) pixels; `u` a tile in pixels.
export function drawCloneBody(ctx, x, y, u, alpha, t, still) {
  const C = CRIPPLE_CLONE.colors, bob = still ? 0 : Math.sin(t * 5) * u * .03;
  ctx.save(); ctx.globalAlpha = alpha;
  ctx.fillStyle = C.deep + "55"; ctx.beginPath(); ctx.ellipse(x, y + u * .36, u * .3, u * .1, 0, 0, 7); ctx.fill();
  ctx.fillStyle = C.robe; ctx.beginPath(); ctx.moveTo(x - u * .24, y + u * .32 + bob); ctx.quadraticCurveTo(x - u * .28, y - u * .1, x - u * .12, y - u * .2); ctx.lineTo(x + u * .12, y - u * .2); ctx.quadraticCurveTo(x + u * .28, y - u * .1, x + u * .24, y + u * .32 + bob); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = C.edge; ctx.lineWidth = Math.max(1, u * .03); ctx.stroke();
  ctx.fillStyle = C.robe; ctx.beginPath(); ctx.arc(x, y - u * .32, u * .15, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = C.eye; ctx.fillRect(x - u * .07, y - u * .34, u * .04, u * .03); ctx.fillRect(x + u * .03, y - u * .34, u * .04, u * .03);
  ctx.restore();
}
function lashPath(ctx, x0, y0, x1, y1, bend) { const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, nx = -(y1 - y0), ny = x1 - x0; ctx.moveTo(x0, y0); ctx.quadraticCurveTo(mx + nx * bend, my + ny * bend, x1, y1); }
// The whip's crack on the floor (main.js?v=r1112-9b7aab4355c8's melee overlay, both views): the lash out along the aim, curling to the step's side,
// a bright snap at the tip. `q`: the strike geometry (x, y, dx, dy, range); `k` 0..1 the strike's progress; `bend` the step's.
export function drawLashCrack(ctx, q, sx, sy, s, k, bend = 0) {
  const L = DRIVERS_WHIP.look, out = Math.min(1, k * 2.2), fade = k < .45 ? 1 : Math.max(0, 1 - (k - .45) / .55), x0 = sx(q.x), y0 = sy(q.y), R = q.range * s * out;
  const x1 = x0 + q.dx * R, y1 = y0 + q.dy * R, curl = (bend || 0) * .22 * (1 - out * .6);
  ctx.save(); ctx.lineCap = "round";
  ctx.globalAlpha = .35 * fade; ctx.strokeStyle = L.glow; ctx.lineWidth = Math.max(4, s * .16); ctx.beginPath(); lashPath(ctx, x0, y0, x1, y1, curl); ctx.stroke();
  ctx.globalAlpha = .95 * fade; ctx.strokeStyle = L.hide; ctx.lineWidth = Math.max(2, s * .07); ctx.beginPath(); lashPath(ctx, x0, y0, x1, y1, curl); ctx.stroke();
  ctx.strokeStyle = L.hideHi; ctx.lineWidth = Math.max(1, s * .025); ctx.beginPath(); lashPath(ctx, x0, y0, x1, y1, curl); ctx.stroke();
  if (out >= 1) { const r = s * .22 * fade; ctx.globalAlpha = fade; ctx.strokeStyle = L.crack; ctx.lineWidth = Math.max(1.5, s * .04); ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + .3; ctx.moveTo(x1 + Math.cos(a) * r * .3, y1 + Math.sin(a) * r * .3); ctx.lineTo(x1 + Math.cos(a) * r, y1 + Math.sin(a) * r); } ctx.stroke();
    ctx.fillStyle = L.cracker; ctx.beginPath(); ctx.arc(x1, y1, Math.max(2, s * .06), 0, 7); ctx.fill(); }
  ctx.restore();
}
// The whip in hand (Standard View, renderer.ts, after the body): a short wrapped grip, and at rest the lash in a loose coil at
// the hip; while a lash is out (`lashing`) only the grip, the lash drawn by drawLashCrack. (x, y): the Wayfarer's centre in pixels.
export function drawDriversWhipStd(ctx, x, y, s, facing, lashing, aim) {
  const L = DRIVERS_WHIP.look, side = facing === "left" ? -1 : 1, hx = x + side * s * .26, hy = y - s * .02;
  ctx.save(); ctx.lineCap = "round";
  const ax = lashing && aim ? Number(aim.dx ?? aim.x) || side : side * .3, ay = lashing && aim ? Number(aim.dy ?? aim.y) || 0 : 1, m = Math.hypot(ax, ay) || 1; // `aim`: the strike geometry (dx, dy) or an aim (x, y)
  ctx.strokeStyle = L.grip; ctx.lineWidth = Math.max(3, s * .085); ctx.beginPath(); ctx.moveTo(hx - ax / m * s * .08, hy - ay / m * s * .08); ctx.lineTo(hx + ax / m * s * .14, hy + ay / m * s * .14); ctx.stroke();
  ctx.fillStyle = L.band; ctx.fillRect(hx + ax / m * s * .12 - s * .03, hy + ay / m * s * .12 - s * .03, s * .06, s * .06);
  if (!lashing) { const cx = hx + side * s * .05, cy = hy + s * .26, r = s * L.coil * .5; // the coil at the hip: two loops and a trailing tail with its cracker
    ctx.strokeStyle = L.hide; ctx.lineWidth = Math.max(2, s * .05);
    ctx.beginPath(); ctx.moveTo(hx + ax / m * s * .14, hy + ay / m * s * .14); ctx.quadraticCurveTo(cx + side * r, cy - r, cx, cy - r * .2); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(cx, cy, r, r * .55, 0, 0, 7); ctx.stroke(); ctx.beginPath(); ctx.ellipse(cx + side * r * .15, cy + r * .12, r * .8, r * .42, 0, 0, 7); ctx.stroke();
    ctx.strokeStyle = L.hideHi; ctx.lineWidth = Math.max(1, s * .02); ctx.beginPath(); ctx.ellipse(cx, cy, r, r * .55, 0, Math.PI, 2 * Math.PI); ctx.stroke();
    ctx.strokeStyle = L.hide; ctx.lineWidth = Math.max(1.5, s * .035); ctx.beginPath(); ctx.moveTo(cx - side * r, cy + r * .2); ctx.quadraticCurveTo(cx - side * r * 1.3, cy + r * 1.1, cx - side * r * .6, cy + r * 1.5); ctx.stroke();
    ctx.fillStyle = L.cracker; ctx.beginPath(); ctx.arc(cx - side * r * .6, cy + r * 1.5, Math.max(1.5, s * .03), 0, 7); ctx.fill(); }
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
// the fixed pools; no allocation beyond Close View's capture closures (as the mites).
export function drawCrippleClones(ctx, game, toScreen, s, t, capture = null) {
  const K = game.crippleClones; if (!K) return;
  const still = !!(game.presentation?.reduceMotion || game.presentation?.safeMode), low = game.presentation?.effectiveQuality === "low", C = CRIPPLE_CLONE.colors, B = BREACH.colors;
  ctx.save(); try {
    ctx.lineCap = "round";
    for (const b of K.blasts) { if (!(b.life > 0)) continue; PT.x = b.x; PT.y = b.y; const [x, y] = toScreen(PT), k = b.life / BREACH.life, R = b.r * s * (still ? 1 : 1.2 - .35 * k);
      ctx.globalAlpha = .35 * k; ctx.fillStyle = B.deep; ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.fill();
      ctx.globalAlpha = .85 * k; ctx.strokeStyle = B.rift; ctx.lineWidth = Math.max(2, s * .08 * k); ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.stroke();
      ctx.strokeStyle = B.core; ctx.lineWidth = Math.max(1.5, s * .04); ctx.beginPath(); for (let i = 0; i < 7; i++) { const a = i * Math.PI * 2 / 7 + b.n * .37, r0 = R * .12, r1 = R * (.55 + .35 * ((i * 3 + b.n) % 4) / 4); ctx.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0); ctx.lineTo(x + Math.cos(a + .25) * r1 * .6, y + Math.sin(a + .25) * r1 * .6); ctx.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1); } ctx.stroke(); // the rift's cracks
      if (!low) { ctx.fillStyle = B.shard; for (let i = 0; i < 6; i++) { const a = i * 1.05 + b.n, h = (1 - k) * s * .8; ctx.fillRect(x + Math.cos(a) * R * .6 - s * .03, y + Math.sin(a) * R * .6 - h - s * .03, s * .06, s * .06); } } }
    for (const l of K.lashes) { if (!(l.life > 0)) continue; PT.x = l.x0; PT.y = l.y0; const [x0, y0] = toScreen(PT); PT.x = l.x1; PT.y = l.y1; const [x1, y1] = toScreen(PT), k = l.life / CRIPPLE_CLONE.flash;
      ctx.globalAlpha = .9 * k; ctx.strokeStyle = C.lash; ctx.lineWidth = Math.max(2, s * .06); ctx.beginPath(); lashPath(ctx, x0, y0 - s * .2, x1, y1, .18); ctx.stroke();
      ctx.fillStyle = C.eye; ctx.beginPath(); ctx.arc(x1, y1, Math.max(2, s * .07 * k), 0, 7); ctx.fill(); }
    ctx.globalAlpha = 1;
    for (const c of K.clones) {
      if (!c.on) continue;
      PT.x = c.x + .5; PT.y = c.y + .45; const [x, y] = toScreen(PT), al = cloneAlpha(c);
      const captured = capture?.captureActor?.({ source: c, x: c.x + .5, y: c.y + .82, height: 1.8, draw: (g, unit) => drawCloneBody(g, (c.x + .5) * unit, (c.y + .45) * unit, unit, .7 * al, t, still), sample: () => clonePresentation(c) });
      if (captured) { ctx.globalAlpha = .4 * al; ctx.fillStyle = C.edge; ctx.beginPath(); ctx.ellipse(x, y + s * .36, s * .3, s * .1, 0, 0, 7); ctx.fill(); ctx.globalAlpha = 1; continue; } // Close View: the model, and its glow on the floor
      drawCloneBody(ctx, x, y, s, .72 * al, t, still);
      if (!low) { ctx.globalAlpha = .5 * al; ctx.strokeStyle = C.edge; ctx.lineWidth = 1.5; ctx.setLineDash([3, 4]); ctx.beginPath(); ctx.arc(x, y, s * .45, 0, 7); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1; }
    }
  } finally { ctx.restore(); }
}
// Close View's lifted lash (close-view-companion-models.ts whipLash) while a lash is out: the whip from the hand out along the
// aim, `range` long, fading through the strike. Null when no lash is out.
export function lashPresentation(game, now) {
  const p = game?.player, q = p?.meleeStrike; if (!q || q.shape !== "lash" || !(now < (p.meleeUntil || 0))) return null;
  const k = 1 - Math.max(0, (p.meleeUntil - now) / 240);
  return { kind: "whipLash", x: p.x + .5, y: p.y + .82, yaw: Math.atan2(q.dy, q.dx), scale: Math.max(.4, q.range / 3.2) * Math.min(1, .35 + k * 1.6), alpha: k < .6 ? 1 : Math.max(0, 1 - (k - .6) / .4), pose: "idle", lift: 0 };
}
