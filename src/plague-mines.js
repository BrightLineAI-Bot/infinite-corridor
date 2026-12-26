// Plague Mines (Tim's Cripple kit, step 4, 2026-11-29): a tool that scales with Finesse (stamina), as the Needle Caster does
// (items.ts TOOL_SCALING). Built on step 1's Cripple API (cripple.ts; game.ts crippleFoe): this module holds the numbers, the
// find, the forge recipe, the mines' fixed pools, their rules and their drawings; game.ts calls it (fireSecondary → minesPress,
// update → tickPlagueMines, the blows through game.mineBlow) and hit-cast-passives.ts reads the gas's damage-taken mark.
//
// LAYING (PLAGUE_MINES): a tool press tosses one mine a short way ahead along the aim (`toss` tiles; at the Wayfarer's feet when
// that is not open ground), on the tool's own cooldown. At most `max` out at once: laying a fifth bursts the oldest
// (a full burst: its nova, its gas and, awakened, its spikes; Tim, 2026-11-29: first in, first burst, so laying as fast as the
// cooldown allows cycles a stream of bursts).
// A mine arms after `arm` s and lasts `life` s (then it fizzles). A press with no mines out lays at once; with mines out, the
// press begins a hold: let go before `hold` s and it lays one, hold it to `hold` s and every mine out detonates at once (the
// held press lays nothing, and needs no cooldown). The Attack button with the tool in hand (no held button) always lays.
// LANDING (PLAGUE_MINES.landing): a pressed mine strikes the foes about its spot as it lands, a plain tool hit (no Cripple).
// STEPPED ON: an armed mine explodes when a foe comes within `trigger` tiles of it (plus the foe's body).
//
// THE EXPLOSION: a nova (`nova`: every foe within `radius` takes `share` of the mine's power and `stacks` Cripple stacks), then a
// lingering gas cloud (PLAGUE_GAS) on the spot. Every `tick` s the cloud deals `share` of the power and `stacks` stacks to every
// foe inside, and while a foe stands in gas (and `linger` s after it leaves) it takes `taken` more damage of every kind: a
// damage-taken multiplier read wherever Tempo's is (hit-cast-passives.ts vulnScale for damage over time, procs and bites; passiveHit
// for hits). It is one mark, never a stack: in one cloud or four, a foe takes `taken` more, and it takes one cloud's tick a tick
// (overlapping clouds do not stack their damage either). At most `cap` clouds (a new one replaces the oldest).
// AWAKENED (PLAGUE_SPIKES): each explosion also shoots `count` bone spikes, along the aim and at right angles to it. Each flies
// `range` tiles, pierces up to `pierce` foes (each once), strikes each for `share` of the power and lays `stacks` stacks; a wall
// stops it. At most `cap` in flight (a new one replaces the oldest).
//
// The mine's power is fixed when it is laid: (PLAGUE_MINES.damage + the tool's Finesse bonus) × `power` × the tool glyphs' damage × armour's
// attack damage (game.ts minesPower), and its Cripple strength PLAGUE_GAS.cripple of a Finesse source's (game.ts minesCripple).
// Finding it (PLAGUE_MINES_FIND): one plague-sower's cairn a world, laid after generation as the very last object of its section
// (game.ts loadArea, after the Driver's post), on ground not yet explored; then Sela's forge makes more (MINES_RECIPE).
//
// Save (additive at schema 14; ensurePlagueMines, called by types.ts freshSave and migrateSave): save.plagueMines =
//   { v: 1, unlocked: bool (the forge recipe), forged: whole number, find: null | { v, i, rx, ry, state: "waiting" | "opened", x?, y? } }.
// Exact resume (playerRuntime.plagueMines, savedPlagueMines / restorePlagueMines): the mines out and the gas clouds, in the area
// they were laid, with their time, arming, power and strength; a hold under way is let go; the spikes and nova flashes (under a
// second) are cleared, as the Shadow Clone's swing is. Another area, a death or a reload elsewhere clears them all. An Echo
// turret (PLAGUE_MINES.turret) saves on its mine (additive: `tur`, `aim`, `cd`, `ch`, `li`; a mine saved without them is none);
// its shots in flight and impact flashes are cleared as the spikes are, and its target is chosen again.
//
// Bounds: fixed pools made once per Game and reused (`max` mines, `cap` clouds, `max` nova flashes, `cap` spikes, each spike's
// hit list `pierce` long, turret.cap shots, turret.pops flashes); a foe's gas mark is one small hidden record, reused. Nothing is allocated per frame; every clock runs on
// the update's dt (pause and background stop it exactly). Low quality draws fewer puffs; reduced motion keeps them still.
import { homePass, registerFindObject } from "./relic-hunter.js?v=r1454-901da6b8ce25"; // re-homing's pass-on (2026-12-21)
import { hashSeed } from "./random.js?v=r1454-901da6b8ce25";
import { FIND_PLACE, reachableFindTile, settleFindSpot } from "./landscape.js?v=r1454-901da6b8ce25"; // where a find may stand (reachable ground)
import { crippleStrength } from "./cripple.js?v=r1454-901da6b8ce25";
import { relicStatusDamage, relicStatusDuration, RELIC_STATUS_STRETCH_MAX } from "./relic-armor.js?v=r1454-901da6b8ce25"; // the Timemaster's Garb: the gas mark and cloud linger longer, the cloud hits harder

export const PLAGUE_MINES = Object.freeze({
  name: "Plague Mines", key: "secondary-plague-mines", property: "plague",
  text: "A satchel of squat clay-and-bone pods, each sealed over a sickly green rot. Tap to toss one down; lay a fifth and the oldest bursts; hold to burst every one you have laid. A foe that steps on one bursts it too: a blast, then a cloud of crippling gas.",
  damage: 9, // the base of a mine's power (RANGED_WEAPONS["secondary-plague-mines"].damage)
  power: 1.4, // game.ts minesPower's multiple (tool balance pass, 2026-12-04: 1 -> 1.4; 80 a second to one foe at level 15, the field's lowest). Modest, as it lifts the Echo turrets' shots too (their shares are of this power)
  cooldown: .9, // seconds between laid mines (× the tool's cooldown scale). .6 until the kit parity pass (2026-11-29): the mines keep their own
  // clock (as Hammerfall does), so beside a primary they add their whole damage; at .6 they added about 1.4x what Hammerfall or the Rift
  // Bombard adds beside the Verge Cleaver; at .9 about 1.05-1.15x (tests/cripple-kit-parity.test.ts)
  max: 4, // mines out at once; a fifth bursts the oldest (first in, first burst: its full burst) and takes its place
  toss: 1, // tiles ahead along the aim
  arm: .3, // seconds before a laid mine can be stepped on
  trigger: .5, // tiles from a foe's edge (its body over .38) that set it off
  life: 60, // seconds a mine waits, then fizzles
  hold: .4, // seconds held that detonate every mine out
  nova: Object.freeze({ share: 1, radius: 1.5, stacks: 2, stun: .16 }),
  // THE LANDING HIT (Tim, 2026-12-04): a pressed mine strikes as it lands (it is tossed down at once, so as it is laid): every
  // foe within `radius` tiles of its spot (plus the foe's body over .38, as the nova) takes `share` of its power as one plain tool
  // hit (game.ts mineBlow: tool glyphs, procs and on-hit effects), with no Cripple, no gas and no stun. Only the press lays one
  // (minesPress, the hold let go early, the Attack button); a mine restored on exact resume has landed already and never strikes
  // again, and the landing never sets the mine off (it still arms after `arm` s and bursts as before).
  landing: Object.freeze({ share: .45, radius: 1 }),
  item: Object.freeze({ tier: "epic", above: 2 }), // the found satchel: tier, and its power `above` the Wayfarer's level
  forged: Object.freeze({ tier: "rare", above: 0 }), // a forged one
  look: Object.freeze({ clay: "#6b5a44", clayHi: "#8f7a5c", bone: "#d8ccb0", seam: "#2d1a3f", glow: "#9dff8a", violet: "#7b3bb0", deep: "#4b1d73", gas: "#86c95a", gasDeep: "#5a2b80", spike: "#e6dcc2",
    novaLife: .45, drawn: 1.25, head: 1.3, shotLift: .22 }), // head: the Echo turret's head, a share over the pod's size; shotLift: Close View lifts the turret's shots and charge this far (tiles) off the floor // the nova's drawn life (s); Standard View draws a mine `drawn` times its size, to read at phone size
  view: Object.freeze({ scale: 1.15 }), // Close View's model scale (close-view-companion-models.ts plagueMine)
  messages: Object.freeze({ burst: (n) => `${n === 1 ? "The mine bursts" : `${n} mines burst`} into plague.`, none: "No mines are out to burst." }),
  // ECHO TURRETS (Tim, 2026-12-04: "If you have Echo glyphs, the mines act as turrets. You place them down and they act as
  // turrets."). The Echo glyphs in the tool when a mine is laid (at most `echoes`; a third adds nothing) make it a turret too:
  // it keeps every rule above and, once armed, shoots at a foe within `range` tiles (to the foe's edge, line of sight clear).
  // 1 Echo (`single`): a slow plague shot every `every` s, for `share` of the mine's power.
  // 2 Echo (`heavy` + `light`): it charges a heavy shot for `charge` s (`share`, a splash of `splashShare` within `splash` tiles,
  // `stacks` Cripple stacks), and while it charges it fires `count` light shots (`share` each), evenly spaced through the charge.
  // A shot is a tool hit (game.ts mineBlow: tool glyphs, glyph procs, on-hit Echoes and Shock through landHit), never echoed
  // again. Aim: the target you tapped when it is in range, else the foe auto aim is on (its mark, else the foe nearest you within
  // `focusReach`), else the nearest foe in range. At most `cap` shots fly at once (a new one replaces the oldest) and `pops`
  // impact flashes show; the turret goes with its mine.
  turret: Object.freeze({
    echoes: 2, range: 4.5, focusReach: 9, retarget: .2, turn: 12, // rad/s the head swivels (drawn; a shot is always loosed straight at its foe)
    single: Object.freeze({ every: 1.1, share: .32, speed: 7 }),
    heavy: Object.freeze({ charge: 1.8, share: .6, speed: 6, splash: .8, splashShare: .5, stacks: 1, stun: .1 }),
    light: Object.freeze({ count: 3, share: .17, speed: 11 }),
    // ON BURST (Tim, 2026-12-04: a turret mine that bursts should "shoot like the cannon at least once", so it does good damage
    // to bosses too): when a turret mine (Echo level >= `min`) explodes (stepped on, the hold's burst, first in first burst; never
    // the fizzle, a new area or death), it first looses `shots` heavy cannon shots (the 2-Echo heavy shot: its speed, splash,
    // Cripple stacks and stun) for `share` of its power at its target (the turret's own order), from the mine. No target, no shot.
    // `shots` by the mine's Echo level ([none, 1 Echo, 2 Echo]; Tim, 2026-12-04: a two-Echo mine fires two): the second leaves
    // `stagger` tiles behind the first along the same line, at the same foe, so it lands a beat later rather than on top of it
    // (both strike: a shot is spent only by the foe it hits). Every mine's burst fits the shot pool (max × the most shots <= cap).
    burst: Object.freeze({ min: 1, shots: Object.freeze([0, 1, 2]), share: .6, stagger: .35 }),
    width: .28, // tiles from its line that a shot strikes (plus the foe's body over .38)
    flight: 5.5, // tiles a shot flies at most
    home: 5, // rad/s a shot bends toward the foe it was loosed at (so a walking foe is not simply missed)
    cap: 16, pops: 8, popLife: .45, flash: .12, // shots in flight, impact flashes, their life (s), the muzzle flash (s)
  }),
});
export const PLAGUE_GAS = Object.freeze({
  cap: 4, // clouds at once; a new one replaces the oldest
  life: 4, // seconds a cloud lingers
  radius: 1.4, // tiles
  tick: .5, // seconds between its ticks
  share: .18, // a tick's share of the mine's power
  stacks: 1, // Cripple stacks a tick lays
  cripple: .5, // its stacks' strength, as a share of a Finesse source's (cripple.ts crippleStrength of the tool bonus)
  taken: .15, // foes in the gas take this much more damage of every kind (one mark, never a stack)
  linger: .6, // seconds the mark outlasts a foe's last moment in the gas
  puffs: Object.freeze({ low: 4, balanced: 7, full: 9 }), // drawn puffs a cloud, by quality
});
export const PLAGUE_SPIKES = Object.freeze({
  count: 4, // spikes an awakened explosion shoots: along the aim, behind and to both sides
  cap: 16, // in flight at once (four explosions' worth); a new one replaces the oldest
  speed: 9, range: 4.5, // tiles a second, tiles flown
  width: .42, // tiles from its line that it strikes (plus the foe's body over .38)
  pierce: 6, // foes it strikes on its way (each once)
  share: .3, stacks: 2, stun: .08,
});
// One find per world (the Driver's post's pattern, drivers-whip.ts DRIVERS_WHIP_FIND, on its own key): a plague-sower's cairn in
// the open world, laid after generation as the very last object of its section (after the post), in a section chosen from the
// seed among those not yet explored when it is first chosen, so no ground a journey has seen changes.
export const PLAGUE_MINES_FIND = Object.freeze({
  v: 1, key: "plague-mines-find:v1", // a new placement rule takes a new key, never a change to this one
  ring: Object.freeze({ min: 16, max: 28 }), // sections from Ember Refuge (|rx| + |ry|): past the hive (10-18), short of most posts (22-34)
  tries: 64,
  scent: 1, // within this many sections (either way) of a waiting cairn, entering a section tells of it
  away: 5, edge: 2,
  name: "A plague-sower's cairn", opened: "A plague-sower's cairn, emptied",
  drawn: 1.5,
});
// Sela's forge, once the cairn is found: a new satchel from cinder iron and lumen dust (a rare piece at the Wayfarer's level).
export const MINES_RECIPE = Object.freeze({ cinderIron: 10, lumenDust: 8 });

const plain = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const num = (v, lo, hi, d = 0) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };
export const isPlagueMines = (item) => !!item && (item.id === PLAGUE_MINES.key || item.name === PLAGUE_MINES.name);

// ---------------------------------------------------------------- the save
function normalFind(f) {
  if (!plain(f) || !Number.isInteger(f.rx) || !Number.isInteger(f.ry) || !["waiting", "opened"].includes(f.state)) return null;
  const out = { ...f, v: PLAGUE_MINES_FIND.v, i: Math.max(0, Math.floor(Number(f.i) || 0)) };
  if (!(Number.isFinite(out.x) && Number.isFinite(out.y))) { delete out.x; delete out.y; }
  return out;
}
export function ensurePlagueMines(save) {
  if (!save || typeof save !== "object") return null;
  const raw = plain(save.plagueMines) ? save.plagueMines : {};
  save.plagueMines = { ...raw, v: 1, unlocked: raw.unlocked === true, forged: Math.max(0, Math.min(1e6, Math.floor(Number(raw.forged) || 0))), find: normalFind(raw.find) };
  return save.plagueMines;
}
const record = (save) => (plain(save?.plagueMines) && save.plagueMines.v === 1 ? save.plagueMines : ensurePlagueMines(save));
export const minesRecipeOpen = (save) => record(save)?.unlocked === true;

// The item: the found satchel, or a forged one (`forged` true). Its power from the Wayfarer's level.
export function minesItem(save, forged = false) {
  const T = forged ? PLAGUE_MINES.forged : PLAGUE_MINES.item, level = Math.max(1, Math.floor(Number(save?.level) || 1)), power = level + T.above, n = forged ? record(save).forged : 0;
  return { id: forged ? `${PLAGUE_MINES.key}-forged-${n}` : PLAGUE_MINES.key, name: PLAGUE_MINES.name, slot: "secondary", power, basePower: power, upgradeRank: 0, property: PLAGUE_MINES.property, tier: T.tier, affixes: [] };
}
// Sela's forge (Pack → Forge). `store(item)` puts the item in the pack (game.ts storeInventoryItem); false refuses (full).
export function forgePlagueMines(save, store) {
  const R = MINES_RECIPE, m = (save.materials ||= {}), iron = Math.max(0, Number(m.cinderIron) || 0), dust = Math.max(0, Number(m.lumenDust) || 0);
  if (!minesRecipeOpen(save)) return { ok: false, message: "Find a plague-sower's cairn first: its satchel teaches Sela the pods." };
  if (iron < R.cinderIron || dust < R.lumenDust) return { ok: false, message: `Plague Mines take ${R.cinderIron} cinder iron and ${R.lumenDust} lumen dust (you have ${iron} and ${dust}).` };
  const F = record(save); F.forged += 1; const item = minesItem(save, true);
  if (typeof store === "function" && store(item) === false) { F.forged -= 1; return { ok: false, message: "Your pack is full." }; }
  m.cinderIron = iron - R.cinderIron; m.lumenDust = dust - R.lumenDust;
  return { ok: true, item, message: `Sela fires a new satchel of Plague Mines (${R.cinderIron} cinder iron, ${R.lumenDust} lumen dust). It is in your pack.` };
}

// ---------------------------------------------------------------- the find
// The i-th candidate section: a ring from PLAGUE_MINES_FIND.ring and a place round it, both from the seed. Pure.
export function minesFindCandidate(seed, i) {
  const h = hashSeed(`${seed}:${PLAGUE_MINES_FIND.key}:${i}`), R = PLAGUE_MINES_FIND.ring, d = R.min + (h % (R.max - R.min + 1)), t = (h >>> 8) % (4 * d), q = Math.floor(t / d), k = t % d;
  return q === 0 ? { rx: d - k, ry: k } : q === 1 ? { rx: -k, ry: d - k } : q === 2 ? { rx: k - d, ry: -k } : { rx: k, ry: k - d };
}
// Records the cairn's section the first time (the first candidate from `from` not yet explored). Returns the record or null.
export function chooseMinesFind(save, from = 0) {
  const F = record(save); if (!F) return null;
  if (F.find && from <= F.find.i) return F.find;
  const explored = plain(save.explored) ? save.explored : {};
  for (let i = from; i < from + PLAGUE_MINES_FIND.tries; i++) { const c = minesFindCandidate(save.seed, i); if (!explored[`${c.rx},${c.ry}`]) return (F.find = { v: PLAGUE_MINES_FIND.v, i, rx: c.rx, ry: c.ry, state: "waiting" }); }
  return F.find = null;
}
const HAZARD = /water|lava|pit|chasm|canyon|void|Gate|wall|Wall|sea|Sea|shoal|marsh|ice/;
function openTiles(map) { // the tiles the find's own rule allows, in map order
  const w = map.width || Math.round(Math.sqrt(map.tiles.length)) || 32, h = Math.floor(map.tiles.length / w), entry = map.entry || { x: w / 2, y: h / 2 }, E = PLAGUE_MINES_FIND.edge;
  const taken = new Set((map.objects || []).map((o) => `${Math.round(o.x)},${Math.round(o.y)}`)), open = [];
  for (const t of map.tiles) if (t && !t.blocked && !t.environment && !t.structure && !t.chasm && !t.elev && t.x >= E && t.y >= E && t.x < w - E && t.y < h - E && Math.hypot(t.x - entry.x, t.y - entry.y) >= PLAGUE_MINES_FIND.away && !taken.has(`${t.x},${t.y}`) && !HAZARD.test(String(t.kind))) open.push(t);
  return open;
}
// The find's tile (FIND_PLACE.v 2: reachable; landscape.ts reachableFindTile keeps the hash's own tile when it is).
function openSpot(map, seed, rx, ry) { return reachableFindTile(map, openTiles(map), hashSeed(`${seed}:${PLAGUE_MINES_FIND.key}-at:${rx},${ry}`)); }
export const minesCairnObject = (find) => ({ id: `plague-cairn:${find.rx},${find.ry}`, kind: "plagueCairn", name: find.state === "opened" ? PLAGUE_MINES_FIND.opened : PLAGUE_MINES_FIND.name, x: find.x, y: find.y, state: find.state === "opened" ? "opened" : "closed", actions: find.state === "opened" ? [] : ["open"], actionLabels: { open: "Take the satchel from the cairn" } });
// The open world's cairn (game.ts loadArea, the very last object laid in a section: after the Driver's post). `firstSeen`: no
// atlas record of this section before this load. Returns the laid object or null. A waiting site that turns out to be a town,
// or to have no open ground, passes to the next candidate (this section, now explored, is passed over).
export function layMinesFind(map, save, rx, ry, firstSeen) {
  if (!map?.tiles?.length) return null;
  const f = chooseMinesFind(save); if (!f || f.rx !== rx || f.ry !== ry || f.home?.in) return null; /* phase 2: one kept in a crossing is laid there (treasure-annex.ts) */
  if (!Number.isFinite(f.x)) {
    const at = firstSeen && !map.settlement ? openSpot(map, save.seed, rx, ry) : null;
    if (!at) { if (!homePass(save, f, "plagueMines")) chooseMinesFind(save, f.i + 1); return null; } /* a re-homed site passes on round its new place (relic-hunter.ts RELIC_LEADS.rehome) */
    f.x = at.x; f.y = at.y; f.place = FIND_PLACE.v;
  } else if (!(f.place >= FIND_PLACE.v)) settleFindSpot(map, f, openTiles(map)); // laid before FIND_PLACE.v 2: a waiting find in a walled pocket moves once to reachable ground
  if (map.objects?.some((o) => o.kind === "plagueCairn")) return null;
  const o = minesCairnObject(f); (map.objects ||= []).push(o); return o;
}
// A line when a waiting cairn lies within PLAGUE_MINES_FIND.scent sections of (rx, ry) but not in it; else null.
export function minesScent(save, rx, ry) {
  const f = save?.plagueMines?.find; if (!f || f.state !== "waiting") return null;
  const dx = f.rx - rx, dy = f.ry - ry; if ((!dx && !dy) || Math.max(Math.abs(dx), Math.abs(dy)) > PLAGUE_MINES_FIND.scent) return null;
  const way = `${dy < 0 ? "north" : dy > 0 ? "south" : ""}${dx > 0 ? "east" : dx < 0 ? "west" : ""}`;
  return `A sweet rot on the wind, and a green haze low over the ground: something waits to the ${way}, a section off.`;
}
// Taking the satchel. `store(item)` puts it in the pack (false: full, and the cairn keeps it). { ok, first, item?, message }.
export function openMinesCairn(save, o, store) {
  const F = record(save), f = F?.find;
  if (o?.kind !== "plagueCairn" || !f) return { ok: false, first: false, message: "Nothing here to take." };
  if (f.state === "opened") { Object.assign(o, { state: "opened", actions: [], name: PLAGUE_MINES_FIND.opened }); return { ok: true, first: false, message: "The cairn is empty now." }; }
  const item = minesItem(save, false);
  if (typeof store === "function" && store(item) === false) return { ok: false, first: false, message: "Your pack is full: make room to take the satchel." };
  Object.assign(o, { state: "opened", actions: [], name: PLAGUE_MINES_FIND.opened });
  f.state = "opened"; F.unlocked = true;
  return { ok: true, first: true, item, message: `A plague-sower's cairn: under the stones, a satchel of ${PLAGUE_MINES.name}, the pods still warm with rot. It is in your pack. Sela can fire more now: ${MINES_RECIPE.cinderIron} cinder iron and ${MINES_RECIPE.lumenDust} lumen dust at her forge.` };
}

// ---------------------------------------------------------------- the gas mark (read by hit-cast-passives.ts)
// One hidden record a foe (never saved): `until` the mark's end (ms), `at` the last gas tick it took (ms).
const PLAGUED = Symbol("plagueGas");
function markOf(e) {
  let r = e[PLAGUED];
  if (!r) { r = { until: -Infinity, at: -Infinity }; Object.defineProperty(e, PLAGUED, { value: r, writable: true, configurable: true, enumerable: false }); }
  return r;
}
export const plagued = (e, now) => { const r = e?.[PLAGUED]; return !!r && r.until > now; };
// The damage-taken multiple of the gas on `e` now: 1 + PLAGUE_GAS.taken while marked, else 1. Never more.
export const gasTakenScale = (e, now) => (plagued(e, now) ? 1 + PLAGUE_GAS.taken : 1);
// Seconds the gas mark on `e` has left (0 when none): `linger` while it stands in gas, then running down (hit-cast-passives.ts FOE_MARKS).
export const plagueLeft = (e, now) => { const r = e?.[PLAGUED]; return r && r.until > now ? (r.until - now) / 1000 : 0; };

// ---------------------------------------------------------------- the pools (runtime, game.plagueMines)
// A mine's turret (PLAGUE_MINES.turret): `tur` its Echo level (0 none), `aim` the head's angle (rad), `cd` the slow shot's wait,
// `ch` the heavy charge (s), `li` light shots fired this charge; runtime only: `foe` its target, `rt` the retarget wait, `fl` the
// muzzle flash, `glowView` Close View's capture spec for its charge (made the first time it is drawn, then reused).
const freshMine = () => ({ on: false, seq: 0, x: 0, y: 0, arm: 0, left: 0, power: 0, crip: 0, awake: false, dx: 1, dy: 0, tur: 0, aim: 0, cd: 0, ch: 0, li: 0, foe: null, rt: 0, fl: 0, glowView: null });
const freshShot = () => ({ on: false, seq: 0, x: 0, y: 0, dx: 1, dy: 0, left: 0, heavy: false, light: false, power: 0, crip: 0, foe: null, view: null });
const freshPop = () => ({ life: 0, x: 0, y: 0, heavy: false, seq: 0 });
const freshGas = () => ({ on: false, seq: 0, x: 0, y: 0, left: 0, max: 0, tick: 0, power: 0, crip: 0 });
const freshNova = () => ({ life: 0, x: 0, y: 0, r: 0 });
const freshSpike = () => ({ on: false, seq: 0, x: 0, y: 0, dx: 1, dy: 0, left: 0, power: 0, crip: 0, hits: new Array(PLAGUE_SPIKES.pierce).fill(null), n: 0 });
export function createMinePools(where = "") {
  return { where, seq: 0, mines: Array.from({ length: PLAGUE_MINES.max }, freshMine), gas: Array.from({ length: PLAGUE_GAS.cap }, freshGas),
    novas: Array.from({ length: PLAGUE_MINES.max }, freshNova), spikes: Array.from({ length: PLAGUE_SPIKES.cap }, freshSpike), hold: { on: false, held: 0, action: "tool" },
    shots: Array.from({ length: PLAGUE_MINES.turret.cap }, freshShot), pops: Array.from({ length: PLAGUE_MINES.turret.pops }, freshPop) };
}
const whereOf = (game) => (typeof game.orreryWhere === "function" ? game.orreryWhere() : "");
const pools = (game) => (game.plagueMines ||= createMinePools(whereOf(game)));
export const minesOut = (game) => { let n = 0; for (const m of game?.plagueMines?.mines || []) if (m.on) n++; return n; };
export const gasLive = (game) => { let n = 0; for (const g of game?.plagueMines?.gas || []) if (g.on) n++; return n; };
export const spikesLive = (game) => { let n = 0; for (const q of game?.plagueMines?.spikes || []) if (q.on) n++; return n; };
export const turretShotsLive = (game) => { let n = 0; for (const q of game?.plagueMines?.shots || []) if (q.on) n++; return n; };
export const turretsOut = (game) => { let n = 0; for (const m of game?.plagueMines?.mines || []) if (m.on && m.tur > 0) n++; return n; };
export function clearPlagueMines(game) {
  const K = game?.plagueMines; if (!K) return;
  for (const m of K.mines) m.on = false; for (const g of K.gas) g.on = false; for (const f of K.novas) f.life = 0;
  for (const q of K.spikes) { q.on = false; q.n = 0; q.hits.fill(null); } K.hold.on = false; K.hold.held = 0;
  for (const m of K.mines) m.foe = null; for (const q of K.shots || []) { q.on = false; q.foe = null; } for (const f of K.pops || []) f.life = 0;
}
// The tool button's count on the HUD ("2/4"; null with another tool).
export const minesLabel = (game) => (isPlagueMines(game?.save?.equipment?.secondary) ? `${minesOut(game)}/${PLAGUE_MINES.max}` : null);

const stand = (game, x, y) => (typeof game.miteCanStand === "function" ? game.miteCanStand(x - .5, y - .45) : true); // (x, y): a centre; miteCanStand takes a top-left
const foeOk = (game, e) => (typeof game.miteFoeOk === "function" ? game.miteFoeOk(e) : !!e && !e.dead && e.hp > 0);
const pad = (e) => Math.max(0, (Math.max(.28, Number(e?.bodyRadius) || .38)) - .38);
const unit = (x, y, fx = 1, fy = 0) => { const m = Math.hypot(x, y); return m > 1e-6 ? (DIR.x = x / m, DIR.y = y / m, DIR) : (DIR.x = fx, DIR.y = fy, DIR); };
const DIR = { x: 1, y: 0 };
function oldest(list, alive) { let o = list[0]; for (const q of list) { if (!alive(q)) return q; if (q.seq < o.seq) o = q; } return o; }

// Lays one mine (the press's toss). `dir` the aim; `power`, `crip`: the mine's power and Cripple strength. Returns the mine.
// `tur`: the Echo glyphs in the tool (PLAGUE_MINES.turret.echoes at most): the mine is a turret too.
export function layMine(game, now, dir, power, crip, awake = false, tur = 0) {
  const K = pools(game), P = PLAGUE_MINES, p = game.player, d = unit(Number(dir?.x) || 0, Number(dir?.y) || 0, p.facing === "left" ? -1 : p.facing === "right" ? 1 : 0, p.facing === "up" ? -1 : p.facing === "down" ? 1 : 0);
  const cx = p.x + .5, cy = p.y + .45, dx = d.x, dy = d.y; let x = cx + dx * P.toss, y = cy + dy * P.toss; if (!stand(game, x, y)) { x = cx; y = cy; }
  const m = oldest(K.mines, (q) => q.on); if (m.on) explodeMine(game, m, now); // all `max` out: the oldest bursts (first in, first burst)
  K.seq = (K.seq + 1) % 1e9;
  Object.assign(m, { on: true, seq: K.seq, x, y, arm: P.arm, left: P.life, power: Math.max(0, Number(power) || 0), crip: Math.max(0, Number(crip) || 0), awake: !!awake, dx, dy,
    tur: Math.max(0, Math.min(P.turret.echoes, Math.floor(Number(tur) || 0))), aim: Math.atan2(dy, dx), cd: P.turret.single.every * .5, ch: 0, li: 0, foe: null, rt: 0, fl: 0 });
  K.where = whereOf(game);
  return m;
}
// Every foe in the circle (cx, cy, r) takes `amount` (a full hit) and `stacks` stacks.
function burst(game, cx, cy, r, amount, crip, stacks, stun, now) {
  for (const e of game.enemies || []) {
    if (!foeOk(game, e)) continue; if (Math.hypot(e.x + .5 - cx, e.y + .45 - cy) > r + pad(e)) continue;
    if (typeof game.mineBlow === "function") game.mineBlow(e, amount, now, true, stun);
    if (!e.dead && typeof game.crippleFoe === "function") game.crippleFoe(e, stacks, crip);
  }
}
// A mine explodes: its nova, its gas, and (awakened) its spikes. The mine is gone.
export function explodeMine(game, m, now) {
  const K = pools(game), P = PLAGUE_MINES, G = PLAGUE_GAS; if (!m?.on) return false;
  if (m.tur >= P.turret.burst.min) burstShot(game, K, m, now); // a turret mine fires its cannon as it bursts
  m.on = false; m.foe = null; // its turret goes with it

  burst(game, m.x, m.y, P.nova.radius, m.power * P.nova.share, m.crip, P.nova.stacks, P.nova.stun, now);
  const f = K.novas.reduce((a, q) => (q.life < a.life ? q : a)); f.life = P.look.novaLife; f.x = m.x; f.y = m.y; f.r = P.nova.radius;
  const g = oldest(K.gas, (q) => q.on); K.seq = (K.seq + 1) % 1e9;
  const life = G.life * relicStatusDuration(game.save); // the Timemaster's Garb (relic-armor.ts): the cloud lingers its life x the stretch, once, as it is laid
  Object.assign(g, { on: true, seq: K.seq, x: m.x, y: m.y, left: life, max: life, tick: G.tick * .5, power: m.power, crip: m.crip });
  if (m.awake) { const S = PLAGUE_SPIKES; for (let i = 0; i < S.count; i++) { const a = i * Math.PI * 2 / S.count, c = Math.cos(a), sn = Math.sin(a), q = oldest(K.spikes, (o) => o.on); K.seq = (K.seq + 1) % 1e9;
    q.on = true; q.seq = K.seq; q.x = m.x; q.y = m.y; q.dx = m.dx * c - m.dy * sn; q.dy = m.dx * sn + m.dy * c; q.left = S.range / S.speed; q.power = m.power; q.crip = m.crip; q.n = 0; q.hits.fill(null); } }
  return true;
}
// Every mine out explodes (the held press). Returns how many.
export function detonateAll(game, now) { const K = game.plagueMines; if (!K) return 0; let n = 0; for (const m of K.mines) if (m.on && explodeMine(game, m, now)) n++; return n; }

// The press (game.ts fireSecondary with Plague Mines in hand). `action`: the button that is held (null: a lay only). True: taken.
export function minesPress(game, now, dir, action = null) {
  const K = pools(game), P = PLAGUE_MINES;
  if (K.where !== whereOf(game)) { clearPlagueMines(game); K.where = whereOf(game); }
  if (action && minesOut(game) > 0) { if (K.hold.on) return false; K.hold.on = true; K.hold.held = 0; K.hold.action = action; game._mineAim = { x: Number(dir?.x) || 0, y: Number(dir?.y) || 0 }; return true; }
  return lay(game, now, dir);
}
// The Echo glyphs in the tool (game.ts glyphLoadout), at most PLAGUE_MINES.turret.echoes: a laid mine's turret level.
export const minesEchoes = (game) => Math.min(PLAGUE_MINES.turret.echoes, typeof game?.glyphLoadout === "function" ? game.glyphLoadout("tool").count("echo") : 0);
function lay(game, now, dir) {
  const P = PLAGUE_MINES; if (now < (game.toolReadyAt || 0)) return false;
  const d = unit(Number(dir?.x ?? game.save?.lastAim?.x) || 0, Number(dir?.y ?? game.save?.lastAim?.y) || 0, 1, 0), aim = { x: d.x, y: d.y };
  game.toolReadyAt = now + P.cooldown * 1000 * (typeof game.toolCooldownScale === "function" ? game.toolCooldownScale() : 1);
  const m = layMine(game, now, aim, typeof game.minesPower === "function" ? game.minesPower() : P.damage, typeof game.minesCripple === "function" ? game.minesCripple() : 0, !!game.save?.equipment?.secondary?.awakened, minesEchoes(game));
  landMine(game, m, now);
  if (game.save) game.save.lastAim = aim;
  if (typeof game.minesTossed === "function") game.minesTossed(now, aim);
  return true;
}

// The landing hit (PLAGUE_MINES.landing): every foe about the mine's spot takes one plain tool hit (no Cripple). Returns how many.
export function landMine(game, m, now) {
  const L = PLAGUE_MINES.landing; if (!m?.on || !(L.share > 0) || typeof game.mineBlow !== "function") return 0; let n = 0;
  for (const e of game.enemies || []) {
    if (!foeOk(game, e) || Math.hypot(e.x + .5 - m.x, e.y + .45 - m.y) > L.radius + pad(e)) continue;
    game.mineBlow(e, m.power * L.share, now, true, 0); n++;
  }
  return n;
}
// Every frame (game.ts update). `held`: the hold's button is down.
export function tickPlagueMines(game, dt, now, held = false) {
  const K = game.plagueMines; if (!K) return;
  const t = num(dt, 0, .25), where = whereOf(game);
  if (K.where !== where) { clearPlagueMines(game); K.where = where; return; }
  if (!(game.player?.hp > 0)) { clearPlagueMines(game); return; }
  const P = PLAGUE_MINES, G = PLAGUE_GAS, S = PLAGUE_SPIKES;
  if (K.hold.on) {
    if (!isPlagueMines(game.save?.equipment?.secondary)) K.hold.on = false;
    else if (held) { K.hold.held += t; if (K.hold.held >= P.hold) { K.hold.on = false; const n = detonateAll(game, now); game.message = n ? P.messages.burst(n) : P.messages.none; } }
    else { K.hold.on = false; lay(game, now, game._mineAim); }
  }
  for (const f of K.novas) if (f.life > 0) f.life = Math.max(0, f.life - t);
  for (const f of K.pops) if (f.life > 0) f.life = Math.max(0, f.life - t);
  let aimed = false;
  for (const m of K.mines) {
    if (!m.on) continue;
    m.left -= t; if (!(m.left > 0)) { m.on = false; m.foe = null; continue; }
    if (m.arm > 0) { m.arm = Math.max(0, m.arm - t); if (m.arm > 0) continue; }
    for (const e of game.enemies || []) { if (!foeOk(game, e)) continue; if (Math.hypot(e.x + .5 - m.x, e.y + .45 - m.y) <= P.trigger + pad(e) + .38) { explodeMine(game, m, now); break; } }
    if (m.on && m.tur > 0) { if (!aimed) { aimed = true; playerAim(game, now); } tickTurret(game, K, m, t, now); }
  }
  AIM.lock = null; AIM.focus = null; // never kept past the frame (nor from one Game to another)
  for (const g of K.gas) {
    if (!g.on) continue;
    g.left -= t; g.tick -= t; const ticking = g.tick <= 0; if (ticking) g.tick += G.tick * Math.max(1, Math.ceil(-g.tick / G.tick + 1e-9)); // one tick however long the frame
    for (const e of game.enemies || []) {
      if (!foeOk(game, e) || Math.hypot(e.x + .5 - g.x, e.y + .45 - g.y) > G.radius + pad(e)) continue;
      const r = markOf(e); r.until = Math.max(r.until, now + G.linger * 1000 * relicStatusDuration(game.save)); // the Timemaster's Garb (relic-armor.ts)
      if (!ticking || now - r.at < G.tick * 1000 * .9) continue; r.at = now; // one cloud's tick a tick
      if (typeof game.mineBlow === "function") game.mineBlow(e, g.power * G.share * relicStatusDamage(game.save) /* the Timemaster's Garb: a damage over time */, now, false, 0);
      if (!e.dead && typeof game.crippleFoe === "function") game.crippleFoe(e, G.stacks, g.crip);
    }
    if (!(g.left > 0)) g.on = false;
  }
  for (const q of K.spikes) {
    if (!q.on) continue;
    const step = Math.min(q.left, t) * S.speed, x0 = q.x, y0 = q.y, x1 = x0 + q.dx * step, y1 = y0 + q.dy * step; q.left -= t;
    for (const e of game.enemies || []) {
      if (q.n >= S.pierce) break; if (!foeOk(game, e)) continue; let seen = false; for (let i = 0; i < q.n; i++) if (q.hits[i] === e.id) { seen = true; break; } if (seen) continue;
      if (segDist(e.x + .5, e.y + .45, x0, y0, x1, y1) > S.width + pad(e)) continue;
      q.hits[q.n++] = e.id;
      if (typeof game.mineBlow === "function") game.mineBlow(e, q.power * S.share, now, true, S.stun);
      if (!e.dead && typeof game.crippleFoe === "function") game.crippleFoe(e, S.stacks, q.crip);
    }
    q.x = x1; q.y = y1;
    if (!(q.left > 0) || q.n >= S.pierce || !stand(game, x1, y1)) { q.on = false; q.n = 0; q.hits.fill(null); }
  }
  if (K.shots) tickTurretShots(game, K, t, now);
}

// ---------------------------------------------------------------- the Echo turrets (PLAGUE_MINES.turret)
// Whom the Wayfarer aims at this frame, worked out once a frame when any turret stands: `lock` the tapped target, `focus` the
// foe auto aim is on (its fresh mark, else the foe nearest the Wayfarer within `focusReach`). One reused record, never saved.
const AIM = { lock: null, focus: null };
function playerAim(game, now) {
  const Tu = PLAGUE_MINES.turret, p = game.player; AIM.lock = null; AIM.focus = null;
  const l = typeof game.lockedTarget === "function" ? game.lockedTarget() : null; if (l && foeOk(game, l)) AIM.lock = l;
  const mk = game.aimMark; if (mk && now < (Number(mk.until) || 0)) for (const e of game.enemies || []) if (e.id === mk.id) { if (foeOk(game, e)) AIM.focus = e; break; }
  if (!AIM.focus && p) { let bd = Tu.focusReach; for (const e of game.enemies || []) { if (!foeOk(game, e)) continue; const d = Math.hypot(e.x - p.x, e.y - p.y) - pad(e); if (d <= bd) { bd = d; AIM.focus = e; } } }
}
// A foe a turret at `m` can shoot: alive, within range (to its edge) and in clear sight (sampled every half tile).
function inReach(game, m, e) {
  if (!e || !foeOk(game, e)) return false; const ex = e.x + .5, ey = e.y + .45, d = Math.hypot(ex - m.x, ey - m.y); if (d - pad(e) > PLAGUE_MINES.turret.range) return false;
  const n = Math.floor(d * 2); for (let i = 1; i < n; i++) { const k = i / n; if (!stand(game, m.x + (ex - m.x) * k, m.y + (ey - m.y) * k)) return false; }
  return true;
}
// The turret's target: the tapped target in range, else auto aim's foe in range, else the nearest in range. Null: none.
export function turretTarget(game, m) {
  if (inReach(game, m, AIM.lock)) return AIM.lock; if (inReach(game, m, AIM.focus)) return AIM.focus;
  let best = null, bd = Infinity;
  for (const e of game.enemies || []) { if (!foeOk(game, e)) continue; const d = Math.hypot(e.x + .5 - m.x, e.y + .45 - m.y) - pad(e); if (d < bd && d <= PLAGUE_MINES.turret.range && inReach(game, m, e)) { bd = d; best = e; } }
  return best;
}
function tickTurret(game, K, m, t, now) {
  const Tu = PLAGUE_MINES.turret; if (m.fl > 0) m.fl = Math.max(0, m.fl - t);
  m.rt -= t; if (m.rt <= 0 || (m.foe && !inReach(game, m, m.foe))) { m.rt = Tu.retarget; m.foe = turretTarget(game, m); }
  const e = m.foe;
  if (e) { const want = Math.atan2(e.y + .45 - m.y, e.x + .5 - m.x); let d = want - m.aim; d -= Math.round(d / (Math.PI * 2)) * Math.PI * 2; const step = Tu.turn * t; m.aim += Math.abs(d) <= step ? d : Math.sign(d) * step; m.aim -= Math.round(m.aim / (Math.PI * 2)) * Math.PI * 2; }
  if (m.tur === 1) { m.cd = Math.max(0, m.cd - t); if (e && m.cd <= 0) { m.cd = Tu.single.every; fireTurret(K, m, e, false); } return; }
  const H = Tu.heavy, Li = Tu.light; m.ch = Math.min(H.charge, m.ch + t);
  if (e && m.li < Li.count && m.ch >= (m.li + 1) * H.charge / (Li.count + 1)) { m.li++; fireTurret(K, m, e, false, true); } // one light shot a frame at most
  else if (e && m.ch >= H.charge) { m.ch = 0; m.li = 0; fireTurret(K, m, e, true); }
}
// Loose one shot from the turret at `m` toward `e` (from the pool: a new one replaces the oldest). `light`: a 2-Echo light shot;
// `share`: its share of the mine's power when not its kind's own (the burst's cannon shot).
// `back`: tiles behind the muzzle it leaves from (the burst's second cannon shot).
function fireTurret(K, m, e, heavy, light = false, share = -1, back = 0) {
  const Tu = PLAGUE_MINES.turret, d = unit(e.x + .5 - m.x, e.y + .45 - m.y, Math.cos(m.aim), Math.sin(m.aim)), dx = d.x, dy = d.y, q = oldest(K.shots, (o) => o.on);
  const kind = heavy ? Tu.heavy : light ? Tu.light : Tu.single; K.seq = (K.seq + 1) % 1e9;
  q.on = true; q.seq = K.seq; q.x = m.x + dx * (.2 - back); q.y = m.y + dy * (.2 - back); q.dx = dx; q.dy = dy; q.left = Tu.flight / kind.speed; q.heavy = !!heavy; q.light = !heavy && !!light; q.power = m.power * (share >= 0 ? share : kind.share); q.crip = m.crip; q.foe = e;
  m.aim = Math.atan2(dy, dx); m.fl = Tu.flash;
}
// A turret mine bursting (PLAGUE_MINES.turret.burst): its Echo level's `shots` heavy shots at its target (one behind another), chosen now in the turret's order. The
// Wayfarer's aim is worked out for this call and the frame's record put back as it was (a burst can come from a press, the
// hold, or a foe stepping on the mine part way through tickPlagueMines), so nothing is kept past the frame.
// The cannon shots a mine of Echo level `tur` fires as it bursts (PLAGUE_MINES.turret.burst.shots; a level past the table takes its last).
export const burstShots = (tur) => { const S = PLAGUE_MINES.turret.burst.shots, t = Math.max(0, Math.floor(Number(tur) || 0)); return t < PLAGUE_MINES.turret.burst.min ? 0 : S[Math.min(t, S.length - 1)] || 0; };
function burstShot(game, K, m, now) {
  const B = PLAGUE_MINES.turret.burst, lock = AIM.lock, focus = AIM.focus;
  playerAim(game, now); const e = turretTarget(game, m); AIM.lock = lock; AIM.focus = focus;
  const n = burstShots(m.tur); if (e) for (let i = 0; i < n; i++) fireTurret(K, m, e, true, false, B.share, i * B.stagger);
}
function pop(K, x, y, heavy) { let f = K.pops[0]; for (const q of K.pops) if (q.life < f.life) f = q; f.life = PLAGUE_MINES.turret.popLife; f.x = x; f.y = y; f.heavy = heavy; K.seq = (K.seq + 1) % 1e9; f.seq = K.seq; }
function tickTurretShots(game, K, t, now) {
  const Tu = PLAGUE_MINES.turret, H = Tu.heavy;
  for (const q of K.shots) {
    if (!q.on) continue;
    const f = q.foe; if (f && foeOk(game, f)) { const want = Math.atan2(f.y + .45 - q.y, f.x + .5 - q.x), now0 = Math.atan2(q.dy, q.dx); let d = want - now0; d -= Math.round(d / (Math.PI * 2)) * Math.PI * 2; const a = now0 + Math.max(-Tu.home * t, Math.min(Tu.home * t, d)); q.dx = Math.cos(a); q.dy = Math.sin(a); } else q.foe = null; // it bends toward its foe
    const step = Math.min(q.left, t) * shotSpeed(q), x0 = q.x, y0 = q.y, x1 = x0 + q.dx * step, y1 = y0 + q.dy * step; q.left -= t;
    let hit = null, ht = Infinity;
    for (const e of game.enemies || []) { if (!foeOk(game, e)) continue; const ex = e.x + .5, ey = e.y + .45; if (segDist(ex, ey, x0, y0, x1, y1) > Tu.width + pad(e) + .1) continue; const along = (ex - x0) * q.dx + (ey - y0) * q.dy; if (along < ht) { ht = along; hit = e; } }
    if (hit) {
      const hx = hit.x + .5, hy = hit.y + .45; q.on = false; q.foe = null; pop(K, hx, hy, q.heavy);
      if (typeof game.mineBlow === "function") game.mineBlow(hit, q.power, now, true, q.heavy ? H.stun : 0);
      if (q.heavy) {
        if (!hit.dead && typeof game.crippleFoe === "function") game.crippleFoe(hit, H.stacks, q.crip);
        for (const e of game.enemies || []) { if (e === hit || !foeOk(game, e) || Math.hypot(e.x + .5 - hx, e.y + .45 - hy) > H.splash + pad(e)) continue; if (typeof game.mineBlow === "function") game.mineBlow(e, q.power * H.splashShare, now, true, 0); }
      }
      continue;
    }
    q.x = x1; q.y = y1;
    if (!(q.left > 0) || !stand(game, x1, y1)) { q.on = false; q.foe = null; if (q.heavy) pop(K, x1, y1, true); }
  }
}
// A shot's speed (tiles a second): heavy, light (2 Echo) or the single slow shot (1 Echo).
function shotSpeed(q) { const Tu = PLAGUE_MINES.turret; return q.heavy ? Tu.heavy.speed : q.light ? Tu.light.speed : Tu.single.speed; }

function segDist(px, py, ax, ay, bx, by) { const vx = bx - ax, vy = by - ay, L = vx * vx + vy * vy, k = L > 1e-9 ? Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / L)) : 0; return Math.hypot(px - ax - vx * k, py - ay - vy * k); }

// ---------------------------------------------------------------- exact resume (playerRuntime.plagueMines)
export function savedPlagueMines(game) {
  const K = game?.plagueMines; if (!K) return null;
  const mines = [], gas = [];
  for (const m of K.mines) if (m.on) mines.push({ seq: m.seq, x: m.x, y: m.y, arm: m.arm, left: m.left, power: m.power, crip: m.crip, awake: m.awake, dx: m.dx, dy: m.dy, ...(m.tur > 0 ? { tur: m.tur, aim: m.aim, cd: m.cd, ch: m.ch, li: m.li } : {}) }); // the Echo turret (additive): its level, head and clocks
  for (const g of K.gas) if (g.on) gas.push({ seq: g.seq, x: g.x, y: g.y, left: g.left, tick: g.tick, power: g.power, crip: g.crip });
  return mines.length || gas.length ? { v: 1, where: K.where, seq: K.seq, mines, gas } : null;
}
export function restorePlagueMines(game, r) {
  if (!plain(r) && !game.plagueMines) return 0;
  const K = pools(game); clearPlagueMines(game); K.where = whereOf(game);
  if (!plain(r) || r.v !== 1 || r.where !== K.where || !(game.player?.hp > 0)) return 0;
  const fin = (q) => plain(q) && Number.isFinite(q.x) && Number.isFinite(q.y); let n = 0, i = 0;
  K.seq = Math.floor(num(r.seq, 0, 1e9));
  for (const q of Array.isArray(r.mines) ? r.mines : []) { if (i >= K.mines.length || !fin(q)) continue; const left = num(q.left, 0, PLAGUE_MINES.life); if (!(left > 0)) continue;
    Object.assign(K.mines[i++], { on: true, seq: Math.floor(num(q.seq, 0, 1e9)), x: q.x, y: q.y, arm: num(q.arm, 0, PLAGUE_MINES.arm), left, power: num(q.power, 0, 1e6), crip: num(q.crip, 0, 1e4), awake: q.awake === true, dx: num(q.dx, -1, 1, 1), dy: num(q.dy, -1, 1),
      tur: Math.floor(num(q.tur, 0, PLAGUE_MINES.turret.echoes)), aim: num(q.aim, -Math.PI, Math.PI), cd: num(q.cd, 0, PLAGUE_MINES.turret.single.every), ch: num(q.ch, 0, PLAGUE_MINES.turret.heavy.charge), li: Math.floor(num(q.li, 0, PLAGUE_MINES.turret.light.count)), foe: null, rt: 0, fl: 0 }); n++; } // a mine saved before the turrets: none
  i = 0;
  for (const q of Array.isArray(r.gas) ? r.gas : []) { if (i >= K.gas.length || !fin(q)) continue; const left = num(q.left, 0, PLAGUE_GAS.life * RELIC_STATUS_STRETCH_MAX); if (!(left > 0)) continue; // a Garb-stretched cloud keeps its time
    Object.assign(K.gas[i++], { on: true, seq: Math.floor(num(q.seq, 0, 1e9)), x: q.x, y: q.y, left, max: Math.max(PLAGUE_GAS.life, left), tick: num(q.tick, 0, PLAGUE_GAS.tick), power: num(q.power, 0, 1e6), crip: num(q.crip, 0, 1e4) }); n++; }
  return n;
}

// ---------------------------------------------------------------- presentation
const PT = { x: 0, y: 0 };
const mineAlpha = (m) => Math.max(0, Math.min(1, m.left / .6));
// Close View (close-view.ts captureActor): the mine as a squat pod (close-view-companion-models.ts plagueMine).
export function minePresentation(m, t = 0) {
  if (!m?.on || !Number.isFinite(m.x) || !Number.isFinite(m.y)) return null;
  return { kind: m.tur > 0 ? "plagueTurret" : "plagueMine", x: m.x, y: m.y, supportX: m.x, supportY: m.y, lift: 0, yaw: m.tur > 0 ? m.aim : Math.atan2(m.dy, m.dx) + m.seq * .9, scale: PLAGUE_MINES.view.scale, pose: "idle", alpha: mineAlpha(m) }; // an Echo turret: its barrel (+X) toward its target
}
// How far the turret's next shot has come (0..1): the heavy charge with 2 Echo, the slow shot's wait with 1; 0 with none.
export const turretCharge = (m) => (!m?.on || !(m.tur > 0) ? 0 : m.tur >= 2 ? Math.max(0, Math.min(1, m.ch / PLAGUE_MINES.turret.heavy.charge)) : Math.max(0, Math.min(1, 1 - m.cd / PLAGUE_MINES.turret.single.every)));
// The turret's head over a mine drawn at (x, y) pixels (`u` a tile; Standard View): a swivel dome, a bone barrel along `aim`
// (seen from above, so its depth is squashed as the pod is), the bore lit by the charge (`k`), a flash as a shot leaves (`fl`).
export function drawTurretHead(ctx, x, y, u, aim, tur, k, fl, alpha = 1, still = false, low = false, t = 0) {
  const L = PLAGUE_MINES.look; u *= L.drawn * L.head; const c = Math.cos(aim), sn = Math.sin(aim) * .7, hx = x, hy = y - u * .07, bl = u * .3, bx = hx + c * bl, by = hy + sn * bl;
  const pulse = still ? .5 : .5 + .5 * Math.sin(t * 9), heavy = tur >= 2, glow = heavy ? k : k * .6;
  ctx.save(); ctx.globalAlpha = alpha; ctx.lineCap = "round";
  if (heavy) { ctx.globalAlpha = alpha * .35; ctx.strokeStyle = L.seam; ctx.lineWidth = Math.max(2, u * .05); ctx.beginPath(); ctx.ellipse(hx, y, u * .27, u * .17, 0, 0, 7); ctx.stroke(); // the charge ring's track round the pod, then the charge
    ctx.globalAlpha = alpha * (k >= 1 ? .75 + .25 * pulse : .9); ctx.strokeStyle = L.glow; ctx.lineWidth = Math.max(1.5, u * .035); ctx.beginPath(); ctx.ellipse(hx, y, u * .27, u * .17, 0, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(.001, k)); ctx.stroke(); ctx.globalAlpha = alpha; }
  ctx.strokeStyle = "#140a1e"; ctx.lineWidth = Math.max(3, u * .11); ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(bx, by); ctx.stroke(); // the barrel's dark outline
  ctx.strokeStyle = L.bone; ctx.lineWidth = Math.max(2, u * .065); ctx.beginPath(); ctx.moveTo(hx + c * u * .04, hy + sn * u * .04); ctx.lineTo(bx, by); ctx.stroke(); // the bone barrel
  ctx.strokeStyle = L.seam; ctx.lineWidth = Math.max(1, u * .025); const mx = hx + c * u * .17, my = hy + sn * u * .17, pw = u * .045; ctx.beginPath(); ctx.moveTo(mx - sn * pw, my + c * pw); ctx.lineTo(mx + sn * pw, my - c * pw); ctx.stroke(); // a seam band round it
  ctx.fillStyle = "#140a1e"; ctx.beginPath(); ctx.ellipse(hx, hy, u * .115, u * .085, 0, 0, 7); ctx.fill(); // the swivel dome
  ctx.fillStyle = L.seam; ctx.beginPath(); ctx.ellipse(hx, hy, u * .095, u * .07, 0, 0, 7); ctx.fill();
  ctx.fillStyle = L.violet; ctx.beginPath(); ctx.ellipse(hx - u * .025, hy - u * .025, u * .045, u * .025, 0, 0, 7); ctx.fill(); // the dome's sheen
  if (glow > .05) { ctx.globalAlpha = alpha * (low ? .4 : .3 + .35 * glow + (heavy && k >= 1 ? .2 * pulse : 0)); ctx.fillStyle = L.glow; ctx.beginPath(); ctx.arc(bx, by, u * (.06 + (heavy ? .11 : .04) * glow), 0, 7); ctx.fill(); } // the charge gathering at the mouth
  ctx.globalAlpha = alpha; ctx.fillStyle = "#140a1e"; ctx.beginPath(); ctx.arc(bx, by, u * .045, 0, 7); ctx.fill();
  ctx.globalAlpha = alpha * (.6 + .4 * glow); ctx.fillStyle = L.glow; ctx.beginPath(); ctx.arc(bx, by, u * (.03 + (heavy ? .035 : .012) * glow), 0, 7); ctx.fill(); // the lit bore
  if (fl > 0) { const f = fl / PLAGUE_MINES.turret.flash; ctx.globalAlpha = alpha * f; ctx.fillStyle = "#e9ffd8"; ctx.beginPath(); ctx.arc(bx + c * u * .05, by + sn * u * .05, u * (.06 + .06 * f), 0, 7); ctx.fill(); }
  ctx.restore();
}
// One turret shot at (x, y) pixels flying (dx, dy): a light shot a small bright green droplet; the slow 1-Echo shot a larger green
// one ringed in violet; the heavy shot a big dark-violet glob with a green heart and halo. Each trails a short streak behind.
// `card`: Close View's standing card, drawn without the trail (a streak on a card reads as a smear across the floor).
export function drawTurretShot(ctx, x, y, dx, dy, u, heavy, light, still = false, low = false, t = 0, seq = 0, card = false) {
  const L = PLAGUE_MINES.look, r = u * (heavy ? .17 : light ? .075 : .11), tr = u * (heavy ? .6 : light ? .45 : .5), w = still ? 1 : 1 + .12 * Math.sin(t * 24 + seq), sy = dy * .7;
  ctx.save(); ctx.lineCap = "round";
  if (!card) { ctx.globalAlpha = heavy ? .55 : .45; ctx.strokeStyle = heavy ? L.violet : L.glow; ctx.lineWidth = r * 1.4; ctx.beginPath(); ctx.moveTo(x - dx * tr, y - sy * tr); ctx.lineTo(x, y); ctx.stroke(); } // the trail
  ctx.globalAlpha = heavy ? (low ? .35 : .45) : low ? .2 : .3; ctx.fillStyle = L.glow; ctx.beginPath(); ctx.arc(x, y, r * (heavy ? 1.9 : 1.7) * w, 0, 7); ctx.fill(); // the halo
  ctx.globalAlpha = 1; ctx.fillStyle = "#140a1e"; ctx.beginPath(); ctx.arc(x, y, r * 1.15, 0, 7); ctx.fill(); // its dark rim, to read on any floor
  ctx.fillStyle = heavy ? L.deep : light ? L.glow : L.violet; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  if (!light) { ctx.fillStyle = L.glow; ctx.beginPath(); ctx.arc(x, y, r * (heavy ? .6 : .58), 0, 7); ctx.fill(); }
  ctx.fillStyle = "#f2ffe8"; ctx.beginPath(); ctx.arc(x - r * .3, y - r * .3, r * .28, 0, 7); ctx.fill(); // its glint
  ctx.restore();
}
// Where a shot lands (Standard View and Close View's floor): a light shot a small splash; a heavy one a burst the size of its splash.
function drawTurretPop(ctx, x, y, u, f, still) {
  const L = PLAGUE_MINES.look, Tu = PLAGUE_MINES.turret, k = f.life / Tu.popLife, R = f.heavy ? Tu.heavy.splash * u * (still ? 1 : 1.05 - .5 * k) : u * (still ? .3 : .4 - .2 * k);
  ctx.globalAlpha = (f.heavy ? .45 : .5) * k; ctx.fillStyle = f.heavy ? L.gasDeep : L.glow; ctx.beginPath(); ctx.ellipse(x, y, R, R * .62, 0, 0, 7); ctx.fill();
  if (f.heavy) { ctx.globalAlpha = .55 * k; ctx.fillStyle = L.glow; ctx.beginPath(); ctx.ellipse(x, y, R * .5, R * .31, 0, 0, 7); ctx.fill(); }
  ctx.globalAlpha = .9 * k; ctx.strokeStyle = f.heavy ? L.violet : L.gas; ctx.lineWidth = Math.max(1.5, u * (f.heavy ? .07 : .04) * k); ctx.beginPath(); ctx.ellipse(x, y, R, R * .62, 0, 0, 7); ctx.stroke();
  if (f.heavy) { ctx.fillStyle = L.deep; for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + f.seq, rr = R * (.55 + .3 * (1 - k)); ctx.beginPath(); ctx.arc(x + Math.cos(a) * rr, y + Math.sin(a) * rr * .62, u * .05 * k + 1, 0, 7); ctx.fill(); } } // droplets thrown out
}
// Close View's capture specs, one a pooled record (made the first time it is drawn, then reused): the turret's charge and flash
// and each shot stand up off the floor as cards (sample: null) at PLAGUE_MINES.look.shotLift.
const DRAW = { t: 0, still: false, low: false };
function shotView(q) {
  return { source: q, x: 0, y: 0, lift: PLAGUE_MINES.look.shotLift, height: .4, sample: () => null,
    draw: (c, unit) => drawTurretShot(c, q.x * unit, q.y * unit, q.dx, q.dy, unit * .8, q.heavy, q.light, DRAW.still, DRAW.low, DRAW.t, q.seq, true) };
}
function glowView(m) {
  return { source: m, x: 0, y: 0, lift: PLAGUE_MINES.look.shotLift, height: .4, sample: () => null, draw: (c, unit) => drawTurretGlow(c, m, unit) };
}
// The charge and the muzzle flash at the barrel's mouth (Close View's card; the 3D barrel itself is the model).
function drawTurretGlow(c, m, unit) {
  const L = PLAGUE_MINES.look, k = turretCharge(m), heavy = m.tur >= 2, a = m.aim, bx = (m.x + Math.cos(a) * .3) * unit, by = (m.y + Math.sin(a) * .3) * unit, pulse = DRAW.still ? 0 : .5 + .5 * Math.sin(DRAW.t * 9), glow = heavy ? k : k * .6;
  c.save(); c.globalAlpha = .25 + .35 * glow + (heavy && k >= 1 ? .15 * pulse : 0); c.fillStyle = L.glow; c.beginPath(); c.arc(bx, by, unit * (.05 + (heavy ? .11 : .04) * glow), 0, 7); c.fill();
  c.globalAlpha = .6 + .4 * glow; c.beginPath(); c.arc(bx, by, unit * (.025 + (heavy ? .035 : .012) * glow), 0, 7); c.fill();
  if (m.fl > 0) { const f = m.fl / PLAGUE_MINES.turret.flash; c.globalAlpha = f; c.fillStyle = "#e9ffd8"; c.beginPath(); c.arc(bx, by, unit * (.06 + .06 * f), 0, 7); c.fill(); }
  c.restore();
}
// A mine seen from above at (x, y) pixels; `u` a tile in pixels; `armed` lights it; `still` for reduced motion; `low` drops the glow.
export function drawMineBody(ctx, x, y, u, t, armed = true, alpha = 1, still = false, low = false, seed = 0) {
  const L = PLAGUE_MINES.look; u *= L.drawn; const pulse = still ? .6 : .5 + .5 * Math.sin(t * 6 + seed);
  ctx.save(); ctx.globalAlpha = alpha;
  if (!low && armed) { ctx.fillStyle = L.glow + "33"; ctx.beginPath(); ctx.arc(x, y, u * (.26 + .04 * pulse), 0, 7); ctx.fill(); }
  ctx.fillStyle = "#0000003a"; ctx.beginPath(); ctx.ellipse(x, y + u * .07, u * .2, u * .07, 0, 0, 7); ctx.fill();
  ctx.fillStyle = L.clay; ctx.strokeStyle = L.seam; ctx.lineWidth = Math.max(1, u * .025);
  ctx.beginPath(); ctx.ellipse(x, y, u * .17, u * .11, 0, 0, 7); ctx.fill(); ctx.stroke(); // the squat pod
  ctx.fillStyle = L.clayHi; ctx.beginPath(); ctx.ellipse(x - u * .04, y - u * .035, u * .08, u * .035, 0, 0, 7); ctx.fill();
  ctx.fillStyle = L.bone; for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .4 + seed; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * u * .15, y + Math.sin(a) * u * .1); ctx.lineTo(x + Math.cos(a) * u * .23, y + Math.sin(a) * u * .15); ctx.lineTo(x + Math.cos(a + .25) * u * .15, y + Math.sin(a + .25) * u * .1); ctx.closePath(); ctx.fill(); } // bone barbs
  ctx.fillStyle = armed ? L.glow : L.violet; ctx.globalAlpha = alpha * (armed ? .6 + .4 * pulse : .7);
  ctx.beginPath(); ctx.arc(x, y - u * .02, u * .045, 0, 7); ctx.fill(); // the sickly eye on top
  ctx.restore();
}
// The satchel in hand (Standard View, renderer.ts, after the body, with the tool in hand): a pod hanging at the hip.
export function drawMinePodStd(ctx, x, y, s, facing = "down", t = 0) {
  const side = facing === "left" ? -1 : 1; drawMineBody(ctx, x + side * s * .3, y + s * .08, s * .62, t, true, 1, true, true, 1);
  const L = PLAGUE_MINES.look; ctx.save(); ctx.strokeStyle = L.seam; ctx.lineWidth = Math.max(1, s * .025); ctx.beginPath(); ctx.moveTo(x + side * s * .3, y + s * .02); ctx.lineTo(x + side * s * .22, y - s * .12); ctx.stroke(); ctx.restore(); // its cord to the hand
}
// The cairn in the world: a low ring of stones round a dark pit, pods half buried in it, a green haze over it while it waits.
export function drawMinesCairn(ctx, o, s, now = 0) {
  const L = PLAGUE_MINES.look, cx = (o.x + .5) * s, cy = (o.y + .62) * s, open = o.state === "opened", pulse = open ? 0 : .5 + .5 * Math.sin(now / 460 + o.x);
  ctx.save(); ctx.translate(cx, cy); ctx.scale(PLAGUE_MINES_FIND.drawn, PLAGUE_MINES_FIND.drawn); ctx.translate(-cx, -cy);
  if (!open) { const g = ctx.createRadialGradient(cx, cy - s * .1, 0, cx, cy - s * .1, s * .8); g.addColorStop(0, `rgba(157,255,138,${.18 + .14 * pulse})`); g.addColorStop(1, "rgba(75,29,115,0)"); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy - s * .1, s * .8, 0, 7); ctx.fill(); }
  ctx.fillStyle = "#00000044"; ctx.beginPath(); ctx.ellipse(cx, cy + s * .12, s * .4, s * .11, 0, 0, 7); ctx.fill();
  ctx.fillStyle = "#1d1520"; ctx.beginPath(); ctx.ellipse(cx, cy, s * .26, s * .12, 0, 0, 7); ctx.fill(); // the pit
  for (let i = 0; i < 7; i++) { const a = i * Math.PI * 2 / 7 + .3, r = s * (.06 + (i % 3) * .015); ctx.fillStyle = i % 2 ? "#6e6a62" : "#8a857a"; ctx.beginPath(); ctx.ellipse(cx + Math.cos(a) * s * .32, cy + Math.sin(a) * s * .15, r * 1.3, r, 0, 0, 7); ctx.fill(); } // the ring of stones
  if (!open) { drawMineBody(ctx, cx - s * .08, cy + s * .01, s * .7, now / 1000, true, 1, false, true, 0); drawMineBody(ctx, cx + s * .1, cy - s * .02, s * .6, now / 1000, true, 1, false, true, 2);
    ctx.globalAlpha = .45 + .2 * pulse; ctx.fillStyle = L.gas; for (let i = 0; i < 3; i++) { const a = now / (700 + i * 150) + i * 2; ctx.beginPath(); ctx.arc(cx + Math.cos(a) * s * .12, cy - s * (.18 + .08 * i), s * (.07 + .02 * i), 0, 7); ctx.fill(); } ctx.globalAlpha = 1; }
  ctx.restore();
}
// The mines, their novas, the gas and the spikes (Standard View; Close View's floor and cards through `capture`). One pass over
// the fixed pools; no allocation beyond Close View's capture closures (as the mites).
export function drawPlagueMines(ctx, game, toScreen, s, t, capture = null) {
  const K = game.plagueMines; if (!K) return;
  const still = !!(game.presentation?.reduceMotion || game.presentation?.safeMode), q0 = game.presentation?.effectiveQuality, low = q0 === "low", L = PLAGUE_MINES.look, G = PLAGUE_GAS;
  const puffs = G.puffs[q0 === "low" ? "low" : q0 === "balanced" ? "balanced" : "full"];
  ctx.save(); try {
    for (const g of K.gas) { if (!g.on) continue; PT.x = g.x; PT.y = g.y; const [x, y] = toScreen(PT), k = Math.min(1, g.left / .8, ((g.max || G.life) - g.left) / .3 + .3), R = G.radius * s;
      ctx.globalAlpha = .22 * k; ctx.fillStyle = L.gasDeep; ctx.beginPath(); ctx.ellipse(x, y, R, R * .62, 0, 0, 7); ctx.fill();
      for (let i = 0; i < puffs; i++) { const a = i * 2.39996 + g.seq + (still ? 0 : t * (.35 + (i % 3) * .1)), rr = R * (.25 + .55 * ((i * 7 + g.seq) % 10) / 10), pr = R * (.28 + .06 * (i % 3));
        ctx.globalAlpha = (i % 2 ? .2 : .26) * k; ctx.fillStyle = i % 3 === 0 ? L.violet : L.gas; ctx.beginPath(); ctx.ellipse(x + Math.cos(a) * rr, y + Math.sin(a) * rr * .6 - (still ? 0 : Math.sin(t * 1.3 + i) * s * .05), pr, pr * .7, 0, 0, 7); ctx.fill(); }
      if (!low) { ctx.globalAlpha = .4 * k; ctx.strokeStyle = L.glow; ctx.lineWidth = Math.max(1, s * .025); ctx.setLineDash([s * .12, s * .16]); ctx.beginPath(); ctx.ellipse(x, y, R * .96, R * .6, 0, 0, 7); ctx.stroke(); ctx.setLineDash([]); } }
    for (const f of K.novas) { if (!(f.life > 0)) continue; PT.x = f.x; PT.y = f.y; const [x, y] = toScreen(PT), k = f.life / L.novaLife, R = f.r * s * (still ? 1 : 1.1 - .55 * k);
      ctx.globalAlpha = .45 * k; ctx.fillStyle = L.glow; ctx.beginPath(); ctx.ellipse(x, y, R, R * .62, 0, 0, 7); ctx.fill();
      ctx.globalAlpha = .9 * k; ctx.strokeStyle = L.bone; ctx.lineWidth = Math.max(2, s * .08 * k); ctx.beginPath(); ctx.ellipse(x, y, R, R * .62, 0, 0, 7); ctx.stroke();
      ctx.strokeStyle = L.violet; ctx.lineWidth = Math.max(1.5, s * .04); ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + .2; ctx.moveTo(x + Math.cos(a) * R * .2, y + Math.sin(a) * R * .12); ctx.lineTo(x + Math.cos(a) * R * .85, y + Math.sin(a) * R * .53); } ctx.stroke(); }
    ctx.lineCap = "round";
    for (const q of K.spikes) { if (!q.on) continue; PT.x = q.x; PT.y = q.y; const [x, y] = toScreen(PT), len = s * .55, bx = x - q.dx * len, by = y - q.dy * len;
      ctx.globalAlpha = .35; ctx.strokeStyle = L.glow; ctx.lineWidth = Math.max(3, s * .12); ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(x, y); ctx.stroke();
      ctx.globalAlpha = 1; ctx.fillStyle = L.spike; ctx.beginPath(); ctx.moveTo(x + q.dx * s * .12, y + q.dy * s * .12); ctx.lineTo(bx - q.dy * s * .07, by + q.dx * s * .07); ctx.lineTo(bx + q.dy * s * .07, by - q.dx * s * .07); ctx.closePath(); ctx.fill(); }
    ctx.globalAlpha = 1;
    DRAW.t = t; DRAW.still = still; DRAW.low = low;
    for (const f of K.pops || []) { if (!(f.life > 0)) continue; PT.x = f.x; PT.y = f.y; const [x, y] = toScreen(PT); drawTurretPop(ctx, x, y, s, f, still); } // the Echo turrets' shots landing, on the floor
    ctx.globalAlpha = 1;
    for (const m of K.mines) {
      if (!m.on) continue;
      PT.x = m.x; PT.y = m.y; const [x, y] = toScreen(PT), al = mineAlpha(m), armed = !(m.arm > 0);
      const captured = capture?.captureActor?.({ source: m, x: m.x, y: m.y, lift: 0, height: .3, draw: (c, unit) => drawMineBody(c, m.x * unit, m.y * unit, unit, t, armed, al, still, low, m.seq), sample: () => minePresentation(m, t) });
      if (captured) { if (!low && armed) { ctx.globalAlpha = (.3 + (still ? .1 : .1 * Math.sin(t * 6 + m.seq))) * al; ctx.fillStyle = L.glow; ctx.beginPath(); ctx.ellipse(x, y, s * .28, s * .12, 0, 0, 7); ctx.fill(); ctx.globalAlpha = 1; } // Close View: the model, and its glow on the floor
        if (m.tur > 0 && armed) { const v = (m.glowView ||= glowView(m)); v.x = m.x; v.y = m.y; capture.captureActor(v); // the turret's charge and flash, a card at its barrel
          if (m.tur >= 2) { ctx.globalAlpha = .8 * al; ctx.strokeStyle = L.glow; ctx.lineWidth = Math.max(1.5, s * .04); ctx.beginPath(); ctx.ellipse(x, y, s * .36, s * .2, 0, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * turretCharge(m)); ctx.stroke(); ctx.globalAlpha = 1; } } // the charge ring on the floor
        continue; }
      drawMineBody(ctx, x, y, s, t, armed, al, still, low, m.seq);
      if (m.tur > 0) drawTurretHead(ctx, x, y, s, m.aim, m.tur, armed ? turretCharge(m) : 0, m.fl, al, still, low, t);
    }
    for (const q of K.shots || []) { if (!q.on) continue; // the Echo turrets' shots (Close View: cards lifted off the floor)
      if (capture?.captureActor) { const v = (q.view ||= shotView(q)); v.x = q.x; v.y = q.y; PT.x = q.x; PT.y = q.y; const [x, y] = toScreen(PT); ctx.globalAlpha = .3; ctx.fillStyle = L.deep; ctx.beginPath(); ctx.ellipse(x, y, s * (q.heavy ? .14 : .08), s * (q.heavy ? .06 : .035), 0, 0, 7); ctx.fill(); ctx.globalAlpha = 1; if (capture.captureActor(v)) continue; } // its shadow under it
      PT.x = q.x; PT.y = q.y; const [x, y] = toScreen(PT); drawTurretShot(ctx, x, y - s * .18, q.dx, q.dy, s, q.heavy, q.light, still, low, t, q.seq); }
  } finally { ctx.restore(); }
}
registerFindObject("plagueMines", minesCairnObject); // phase 2: a treasure annex may keep it (relic-hunter.ts RELIC_LEADS.rehome.annexShare)
