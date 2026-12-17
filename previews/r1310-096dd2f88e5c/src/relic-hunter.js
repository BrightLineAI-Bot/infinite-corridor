// Relic leads and the Relic Hunter (Tim, 2026-12-09). Pure data and rules over the save and the loaded map; game.ts runs them
// (relicAreaLoaded, tickRelicHunter), leads.ts keeps a relic lead as a rumour (kind "relic": the Journal's Leads, the compass
// menu, the Atlas area), main.ts shows the "Let's hunt for it" card and the Pack row, relic-hunter-render.ts draws the spider.
//
// Tim's overriding priority is exploration and randomness: this is gentle guidance, never a quest list. Nothing here generates
// or places anything. Every target is a placement the game already made deterministically and still holds unfound right now:
//   - the world finds (one a world: the Infector hive, the Driver's post, the plague-sower's cairn, the Strider Rig's wreck, the
//     Nunchaku's rack, the Bender's Gourd's shrine, the Moon Phase shrine; one a tier: the fallen stars, storm cairns, hermit
//     shrines, Sentinel harnesses, Zipcaster caches, titan plinths, storm bells), read from their own save records;
//   - the objects of the loaded area (a reliquary, a world find laid here, a Pentagon relic, a thread relic, a cache, a chest,
//     disturbed earth) and the dig glints of a dungeon wall (map.wallGlints).
//
// RELIC LEADS (the mercy rule for gear, beside world-routes.ts PITY, which is the mercy rule for abilities). Two causes:
//   drought  RELIC_LEADS.drought new sections explored since the last relic-class find (a world find or a reliquary opened):
//            the nearest world find still waiting, within RELIC_LEADS.radius sections.
//   tracker  a deed done whose relic is not yet taken: an Infinite tier passed RELIC_LEADS.tierBehind tiers ago whose own finds
//            still wait, or a reliquary laid (its encounter won) and left unopened somewhere else.
// One relic lead stands at a time, and at least RELIC_LEADS.gap new sections pass between two of them. A lead is a rumour (it
// shows in the Journal's Leads, the compass menu can follow it, and followed, the Atlas draws its area) and a short banner,
// "RELIC LEAD IDENTIFIED". It lives until its find is taken (relicLeadLive).
//
// THE RELIC HUNTER: a small clockwork spider, a companion beside the hatchling (it takes no mount or stable slot: it rides on the
// Wayfarer and coexists with any companion). It wakes the first time a relic-class find is opened (relicFoundCount >= 1; a
// journey that had already opened one gets it on its next overworld section), or from Sela's errand (quests.ts "relic-hunter").
// It is not an item (Tim, 2026-12-11): it takes no slot of any kind and is never put away; once owned it is always out:
//   resting  no target in range: it rides on the Wayfarer's shoulder;
//   leading  a target within range: it hops down and holds a station beside her on the bearing to its target, facing it
//            (RELIC_HUNTER.station; 2026-12-16). It walks her there. Its words tell the side relative to where she faces
//            (relicSide): left, right, ahead or behind at level 1, finer at higher levels.
//   choosing a relic or unique site coming into range is told ("RELIC IN RANGE") with "Let's hunt for it": a hunt locks it, and it
//            keeps that target even when another comes into range ("ANOTHER RELIC IN RANGE", with "Hunt this one instead").
// It levels by use: every relic or site found while it is out gives experience (RELIC_HUNTER.xp); its levels (RELIC_HUNTER.levels)
// widen its range and narrow its pointer (more directions, more distance bands).
import { hashSeed } from "./random.js?v=r1310-096dd2f88e5c";

const f = Object.freeze;
const plain = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const whole = (v, d = 0) => { const n = Number(v); return Number.isFinite(n) && n >= 0 ? Math.floor(n) : d; };
const int = (v) => Number.isInteger(v);

// ---------------------------------------------------------------- data
// The world finds a relic lead or the spider may point at: the save field, whether it keeps one find a tier, and how a lead
// speaks of it (never the item's name: a lead is a hint, not a pin).
export const RELIC_RECORDS = f([
  f({ field: "infectorMite", site: "a buzzing hive" }),
  f({ field: "driversWhip", site: "a driver's post" }),
  f({ field: "plagueMines", site: "a sower's cairn" }),
  f({ field: "striderRig", site: "a mechanical wreck" }),
  f({ field: "nunchaku", site: "a weapon rack" }),
  f({ field: "bendersGourd", site: "a water shrine" }),
  f({ field: "moonbeam", site: "a moonlit shrine" }),
  f({ field: "skyHammer", tiered: true, site: "a fallen star" }),
  f({ field: "stormWinder", tiered: true, site: "a storm cairn" }),
  f({ field: "asceticHeaddress", tiered: true, site: "a hermit's shrine" }),
  f({ field: "sentinelRig", tiered: true, site: "an abandoned harness" }),
  f({ field: "zipcaster", tiered: true, site: "a rocket cache" }),
  f({ field: "atlasStone", tiered: true, site: "a titan's plinth" }),
  f({ field: "cloudfront", tiered: true, site: "a storm bell" }),
]);
export const RELIC_LEADS = f({
  version: 1,
  drought: 60, // new sections explored with no relic-class find opened: one lead (PITY waits 200 for an ability)
  gap: 30, // at least this many new sections between two relic leads, whatever their cause (the rate limit)
  tierBehind: 2, // a tier find still waiting this many Infinite tiers after its own: a tracker lead
  radius: 48, // the drought lead's search, in sections (Chebyshev) round the Wayfarer
  historyMax: 12, // leads kept in save.relicHunt.leads.history
  zone: 2, // the rumour zone's difficulty (leads.ts RUMOUR_ZONE.radius: 3 sections)
  startDelay: 4, // seconds of play before a banner told as a journey opens shows (the arrival's own banners would cover it)
  heldMax: 4, // banners held for that moment, at most
  title: "Relic lead identified",
  banner: "RELIC LEAD IDENTIFIED",
  name: "A relic lead",
});
// The spider. `levels`: experience needed (cumulative), its range in tiles within the area and in sections across the open world
// (0: its own section only), how many directions its pointer tells (4: left, right, ahead, behind; 8 adds the diagonals; 16 is
// close to the true bearing) and how many distance bands it tells. Tuned so level 2 comes with the first few finds and the last
// level after about thirty relics (or many more chests and digs).
export const RELIC_HUNTER = f({
  version: 1,
  name: "Relic Hunter",
  every: .5, // seconds between looks (never every frame)
  cap: 40, // candidates kept from one area (the nearest first are never dropped: the list is the area's, capped by kind order)
  glints: 12, // dig glints considered of one area
  levels: f([
    f({ xp: 0, tiles: 12, sections: 0, dirs: 4, bands: 2 }),
    f({ xp: 60, tiles: 16, sections: 1, dirs: 4, bands: 2 }),
    f({ xp: 160, tiles: 20, sections: 1, dirs: 8, bands: 3 }),
    f({ xp: 320, tiles: 24, sections: 2, dirs: 8, bands: 3 }),
    f({ xp: 560, tiles: 28, sections: 3, dirs: 16, bands: 4 }),
    f({ xp: 900, tiles: 32, sections: 4, dirs: 16, bands: 4 }),
  ]),
  xp: f({ relic: 30, unique: 12, treasure: 4, section: 1, entry: 4, clear: 12 }), // a find of each class made while it is out; and (Region Leads, 2026-12-11) a new section explored, a crossing or structure first entered, a first clear. Never a kill (Tim's rule).
  found: 3, // a sensed site that turns found (or is gone) within this many tiles of the Wayfarer counts as hers
  // What it senses in an area, by class. relic and unique are told when they come into range; treasure it only leads to.
  kinds: f({
    relic: f(["reliquary", "miteHive", "driversPost", "plagueCairn", "striderWreck", "nunchakuRack", "gourdShrine", "moonbeamShrine", "fallenStar", "stormCairn", "hermitShrine", "sentinelHarness", "zipCache", "titanPlinth", "stormBell"]),
    unique: f(["pentRelic", "threadRelic", "storyRelic", "apertureRelic", "worldCache", "wandererCache", "wardrobeCache", "realmCache"]),
    treasure: f(["chest", "digSpot"]),
  }),
  verbs: f(["open", "collect", "dig", "read", "take"]), // an object still holding something offers one of these
  done: f(["opened", "used", "dug", "read", "collected", "claimed", "taken", "empty"]),
  walk: f({ offset: 1.15, hop: .35, stride: .55 }), // tiles from her, hop seconds (pack to floor), tiles a step (2026-12-16: its free walk's speed, catch-up and far are retired: it holds a station)
  // Its station (Tim, 2026-12-16: "he keeps floating around my character ... he's supposed to maintain himself in the direction of
  // whatever relic he's hunting or is nearest"). Leading, it stands `walk.offset` from her on the true bearing to its target and
  // moves with her; only that bearing round her and its distance out ease (relic-hunter-run.ts stationStep). Presentation only:
  // what it senses, its target, its side and bands, are the rules above, unchanged.
  //   turn, turnMax   the bearing round her eases at `turn` a second, never faster than `turnMax` radians a second (a new
  //                   target walks round her, never through her)
  //   out             its distance from her eases at this a second (hopping down it walks out from her feet)
  //   share, hold     near the target it stands at most `share` of her distance to it (never past it); within `hold` tiles of
  //                   it the bearing is held (she stands on it)
  //   face, faceMax   its facing eases toward the target at `face` a second, at most `faceMax` radians a second
  //   linger          seconds it holds its station after the target is lost before it climbs back (no flicker at range's edge)
  //   moving          tiles a second under which its legs stand still
  //   glance          several relics or sites in range: after `delay` seconds settled it turns, at most `turn` radians a
  //                   second, to each of the `max` nearest others and holds `hold` seconds once within `arrive` radians of it
  //                   (its hold runs at `creep` of the clock while it is still turning), then back to its target, slowly for `settle`
  //                   seconds. Again when its target changes, after `again` seconds, or when a new one comes into range,
  //                   after `fresh` seconds. Off under Reduced Motion.
  //   cue             a short hop when its target changes (`change`), and an excited one as she comes within `excite.tiles`
  //                   (`near`): `hops` hops in `len` seconds, the first `height` tiles high, the next `next` of it
  //   excite          she is within `tiles` of the target (out again past `exit`): an excited stance, its feet tapping `tap`
  //                   steps a second. No hop and no tapping under Reduced Motion.
  station: f({ turn: 4, turnMax: 3.5, out: 6, share: .6, hold: .5, face: 7, faceMax: 6, linger: 1, moving: .25,
    glance: f({ max: 3, delay: .8, hold: 1.2, turn: 1.6, arrive: .14, creep: .25, settle: 1.2, again: 20, fresh: 6 }),
    cue: f({ change: f({ hops: 1, len: .4, height: .14 }), near: f({ hops: 2, len: .5, height: .1 }), next: .6 }),
    excite: f({ tiles: 2.5, exit: 3.5, tap: 3 }) }),
  notice: f({ gap: 4, seen: 24 }), // seconds between two notices; ids remembered per area (no notice twice)
  bandWords: f({ 2: f(["far", "near"]), 3: f(["far", "near", "close"]), 4: f(["far", "near", "close", "very close"]) }),
  text: f({
    joined: "Something ticks in the housing: a small brass spider unfolds, climbs your arm and settles on your shoulder. The Relic Hunter rides with you now; it hops down when it senses a relic.",
    joinedLate: "The little brass spider that crept into your pack with your first relic wakes and climbs onto your shoulder. The Relic Hunter rides with you now; it hops down when it senses a relic.",
    // Hold Pack to talk (Tim, 2026-12-12): the one-time hint, told only where the spider joins (owned once, never again), on the
    // joined line and on its banner (relic-hunter-run.ts, quest-run.ts).
    holdHint: "Hold Pack to talk to the spider.",
    joinedBanner: "a clockwork spider rides on your shoulder · Journal → Quests → Relic hunts · hold Pack to talk",
    inRange: "RELIC IN RANGE",
    another: "ANOTHER RELIC IN RANGE",
    hunt: "Let's hunt for it",
    switchTo: "Hunt this one instead",
    hunting: (name) => `The Relic Hunter is hunting ${name}.`,
    found: "RELIC FOUND",
    lost: "The Relic Hunter loses the trail and climbs back to your shoulder.",
    level: (n) => `The Relic Hunter reaches level ${n}: it senses farther and points truer.`,
  }),
});
const CLASS_OF = (() => { const m = new Map(); for (const [cls, list] of Object.entries(RELIC_HUNTER.kinds)) for (const k of list) m.set(k, cls); return m; })();
export const relicClass = (kind) => CLASS_OF.get(kind) || null;
// The hook for later finds (the treasure annexes' shrines, branch claude/treasure-annex, or any new world find): a module registers
// its object kind (what the spider senses in an area, by class) and, when its find keeps a save record the way the world finds do
// ({ find } or { finds: [{ t }] } with rx, ry and state), that record (what relic leads and cross-section sensing read). Call
// it once at module load; registering the same kind or field again changes nothing. At most RELIC_HOOK.max records.
export const RELIC_HOOK = f({ max: 16 });
const EXTRA_RECORDS = [];
// Region Leads (2026-12-11): `get` reads a record kept somewhere other than save[field] (its list under `key`, default "finds"),
// and `noLead` keeps it out of the tracker and drought leads (its own leads are told by region-leads.ts).
export function registerRelicSource({ kind = "", cls = "relic", field = "", tiered = false, site = "a relic site", get = null, key = "", noLead = false } = {}) {
  if (kind && RANK_OF(cls) && !CLASS_OF.has(kind)) CLASS_OF.set(kind, cls);
  if (field && !recordsAll().some((r) => r.field === field) && EXTRA_RECORDS.length < RELIC_HOOK.max) EXTRA_RECORDS.push(f({ field, tiered: !!tiered, site: String(site), ...(typeof get === "function" ? { get } : {}), ...(key ? { key: String(key) } : {}), ...(noLead ? { noLead: true } : {}) }));
}
const recOf = (save, R) => (R.get ? R.get(save) : save?.[R.field]);
const listOf = (rec, R) => rec?.[R.key || "finds"];
const RANK_OF = (cls) => cls === "relic" || cls === "unique" || cls === "treasure";
const recordsAll = () => EXTRA_RECORDS.length ? [...RELIC_RECORDS, ...EXTRA_RECORDS] : RELIC_RECORDS;
const RANK = f({ relic: 0, unique: 1, treasure: 2 });

// ---------------------------------------------------------------- the save: save.relicHunt (additive at schema 14)
//   v        1
//   drought  { hw: the most relic-class finds ever counted opened, mark: explored sections when that count last rose }
//   leads    { at: explored sections at the last relic lead, told: leads told, history: [{ id, cause, field?, t?, site?, rx?, ry?,
//              sections, seconds }] (at most RELIC_LEADS.historyMax) }
//   spider   { owned, out (with you, not resting in the pack), level, xp, finds, perched, lock: null or { id, src: "object" |
//              "find", area?, object?, field?, t?, rx?, ry?, name, cls } }
// Unknown fields are kept. A journey that had no record starts its counts from where it stands (no lead on its first load).
export const RELIC_SAVE = f({ v: 1, lockText: 80 });
const exploredCount = (save) => Object.keys(plain(save?.explored) ? save.explored : {}).length;
function normalLock(l) {
  if (!plain(l) || typeof l.id !== "string" || !l.id || l.id.length > 200 || !["object", "find"].includes(l.src)) return null;
  const out = { ...l, name: String(l.name || "a relic").slice(0, RELIC_SAVE.lockText), cls: RANK[l.cls] !== undefined ? l.cls : "relic" };
  if (l.src === "find") { if (typeof l.field !== "string" || !recordsAll().some((r) => r.field === l.field) || !int(l.rx) || !int(l.ry)) return null; if (l.t !== undefined && !int(l.t)) return null; }
  else if (typeof l.area !== "string" || typeof l.object !== "string") return null;
  return out;
}
// `from` (migrateSave's raw save): when it held no record, the fresh one merged in is not the journey's own.
export function ensureRelicHunt(save, from = undefined) {
  if (!save || typeof save !== "object") return null;
  const had = plain(save.relicHunt) && !(from !== undefined && !plain(from?.relicHunt)), raw = had ? save.relicHunt : {}, here = exploredCount(save);
  const d = plain(raw.drought) ? raw.drought : {}, l = plain(raw.leads) ? raw.leads : {}, s = plain(raw.spider) ? raw.spider : {};
  const history = (Array.isArray(l.history) ? l.history : []).filter((q) => plain(q) && typeof q.id === "string" && q.id.length <= 120).slice(-RELIC_LEADS.historyMax).map((q) => ({ ...q }));
  const xp = whole(s.xp);
  save.relicHunt = { ...raw, v: RELIC_SAVE.v,
    drought: { ...d, hw: whole(d.hw, had ? 0 : relicFoundCount(save)), mark: whole(d.mark, had ? 0 : here) },
    leads: { ...l, at: whole(l.at, had ? 0 : here), told: whole(l.told), history },
    spider: { ...s, owned: s.owned === true, out: true /* Tim, 2026-12-11: not an item; once owned it is always out, like the Oculus (an old `out: false` comes out) */, xp, level: hunterLevel(xp), finds: whole(s.finds), perched: s.perched !== false, lock: normalLock(s.lock) } };
  return save.relicHunt;
}
const record = (save) => (plain(save?.relicHunt) && save.relicHunt.v === RELIC_SAVE.v && plain(save.relicHunt.spider) && plain(save.relicHunt.drought) && plain(save.relicHunt.leads) ? save.relicHunt : ensureRelicHunt(save));

// ---------------------------------------------------------------- the world finds (read only)
// Calls fn(rec, find, t) for every find record in the save (t: the tier, or -1 for a one-a-world find). No allocation per call
// beyond what fn does; bounded by the records (7 single, 7 × 40 tiers at most).
function eachFind(save, fn) {
  for (let i = 0; i < RELIC_RECORDS.length + EXTRA_RECORDS.length; i++) {
    const R = i < RELIC_RECORDS.length ? RELIC_RECORDS[i] : EXTRA_RECORDS[i - RELIC_RECORDS.length], rec = recOf(save, R); if (!plain(rec)) continue;
    if (R.tiered) { const list = listOf(rec, R); if (Array.isArray(list)) for (const q of list) if (plain(q) && fn(R, q, int(q.t) ? q.t : 0) === true) return; }
    else if (plain(rec.find) && (R.field !== "moonbeam" || rec.v === 1) && fn(R, rec.find, -1) === true) return;
  }
}
const waiting = (q) => q?.state === "waiting" && int(q.rx) && int(q.ry);
// Relic-class finds ever opened: world finds and reliquaries (the drought's count, and the spider's waking).
export function relicFoundCount(save) {
  let n = 0; eachFind(save, (R, q) => { if (q.state === "opened") n++; });
  const sites = save?.feats?.reliquary?.sites; if (plain(sites)) for (const k in sites) if (sites[k]?.state === "opened") n++;
  return n;
}
// Menus phase 3 (the Quests page's Relic hunts): how many of the world's relic kinds (RELIC_RECORDS) have been found at least once,
// of how many. Read only; bounded by the records.
export function relicKindsFound(save) {
  let found = 0;
  for (const R of RELIC_RECORDS) { const rec = recOf(save, R); if (!plain(rec)) continue;
    if (R.tiered) { const list = listOf(rec, R); if (Array.isArray(list) && list.some((q) => plain(q) && q.state === "opened")) found++; }
    else if (plain(rec.find) && (R.field !== "moonbeam" || rec.v === 1) && rec.find.state === "opened") found++; }
  return { found, total: RELIC_RECORDS.length };
}
// A world find's record by field and tier (-1: one a world).
export function findRecord(save, field, t = -1) {
  const R = recordsAll().find((q) => q.field === field), rec = R && recOf(save, R); if (!plain(rec)) return null;
  if (!R.tiered) return plain(rec.find) && (field !== "moonbeam" || rec.v === 1) ? rec.find : null;
  const list = listOf(rec, R); if (!Array.isArray(list)) return null; for (const q of list) if (plain(q) && q.t === t) return q; return null;
}

// ---------------------------------------------------------------- words
const WAYS = f(["east", "south-east", "south", "south-west", "west", "north-west", "north", "north-east"]);
// The compass way from a section offset (y grows southward, as everywhere in the game).
export function wayWords(dx, dy) { if (!dx && !dy) return "here"; const a = Math.atan2(dy, dx), k = ((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8; return WAYS[k]; }
const cheb = (dx, dy) => Math.max(Math.abs(dx), Math.abs(dy));
const secs = (d) => `${d} section${d === 1 ? "" : "s"}`;
export const RELIC_WORDS = f({
  drought: (site, way, d) => `It has been a long while since you found a relic. Something answers: ${site}, ${way}, about ${secs(d)} off.`,
  tier: (site, way, d) => `You have climbed past the tier that laid ${site} for you, and it still waits ${way}, about ${secs(d)} off.`,
  reliquary: (way, d) => d > 0 ? `A reliquary you won still waits unopened, ${way}, about ${secs(d)} off.` : "A reliquary you won still waits unopened where you left it.",
  detail: (site, way, d) => d > 0 ? `${site} · ${way} · about ${secs(d)}` : site,
});

// ---------------------------------------------------------------- relic leads
// The section of a reliquary's area key (game.ts reliquaryArea: "overworld:rx,ry", or a dungeon's id with its section in it), or null.
export function areaSection(area) {
  const s = String(area || ""), o = /^overworld:(-?\d+),(-?\d+)$/.exec(s); if (o) return { rx: Number(o[1]), ry: Number(o[2]) };
  let m = null, q; const re = /:g\d+:(-?\d+):(-?\d+)(?=:|$)/g; while ((q = re.exec(s))) m = q;
  if (m) return { rx: Number(m[1]), ry: Number(m[2]) };
  return /^dungeon:[^:]*:g\d+$/.test(s) ? { rx: 0, ry: 0 } : null; // the Refuge's own crossing
}
// Wakes the spider (Sela's errand, quests.ts "relic-hunter"): owned, out and on the shoulder. True when it woke now.
export function wakeRelicHunter(save) {
  const R = plain(save?.relicHunt?.spider) ? save.relicHunt : ensureRelicHunt(save); if (!R?.spider || R.spider.owned) return false;
  R.spider.owned = true; R.spider.out = true; R.spider.perched = true; return true;
}
// Counts a rise in finds opened (the drought starts again) and wakes the spider on the first. Returns "joined" when it woke now.
export function relicFindsTick(save) {
  const R = record(save); if (!R) return null; const n = relicFoundCount(save);
  if (n > R.drought.hw) { R.drought.hw = n; R.drought.mark = exploredCount(save); }
  if (!R.spider.owned && R.drought.hw >= 1) { R.spider.owned = true; R.spider.out = true; R.spider.perched = true; return "joined"; }
  return null;
}
export const relicDrySince = (save) => Math.max(0, exploredCount(save) - (Number(save?.relicHunt?.drought?.mark) || 0));
// The lead due now at (rx, ry) with the Aperture tier `tier`, or null. `live`: whether a relic lead already stands (leads.ts).
// Tracker leads first (a deed done), then the drought. Pure apart from what it returns: relicLeadTold records it.
// Region Leads (2026-12-11): the drought is superseded by the triangulation gauge (region-leads.ts); the game asks with
// { drought: false }, so only the tracker leads are told from here. Records registered `noLead` are never a tracker or drought target.
export function relicLeadDue(save, rx, ry, tier = 0, live = false, here = "", { drought = true } = {}) {
  const R = record(save); if (!R || live) return null;
  const n = exploredCount(save); if (n - R.leads.at < RELIC_LEADS.gap) return null;
  let best = null, bd = Infinity;
  // tracker (a): an Infinite tier passed whose own finds still wait (the lowest tier first, then the nearest)
  eachFind(save, (Rr, q, t) => {
    if (!Rr.tiered || Rr.noLead || !waiting(q) || t > tier - RELIC_LEADS.tierBehind) return;
    const d = cheb(q.rx - rx, q.ry - ry), key = t * 1e4 + d; if (key < bd) { bd = key; best = { cause: "tier", R: Rr, q, t, d }; }
  });
  // tracker (b): a reliquary won and left unopened in another place
  if (!best) { const sites = save?.feats?.reliquary?.sites; if (plain(sites)) for (const k of Object.keys(sites).sort()) { const r = sites[k]; if (r?.state !== "waiting" || r.area === here) continue; const at = areaSection(r.area), d = at ? cheb(at.rx - rx, at.ry - ry) : 0; if (d < bd) { bd = d; best = { cause: "reliquary", site: k, at, d }; } } }
  // drought: the nearest world find still waiting within the radius
  if (!best && drought && n - R.drought.mark >= RELIC_LEADS.drought) eachFind(save, (Rr, q, t) => {
    if (Rr.noLead || !waiting(q)) return; const d = cheb(q.rx - rx, q.ry - ry); if (d > RELIC_LEADS.radius) return;
    const key = d * 1e3 + (Rr.tiered ? t : 0); if (key < bd) { bd = key; best = { cause: "drought", R: Rr, q, t, d }; }
  });
  if (!best) return null;
  if (best.cause === "reliquary") {
    const way = best.at ? wayWords(best.at.rx - rx, best.at.ry - ry) : "", d = best.at ? best.d : 0;
    return { id: `relic:reliquary:${best.site}`, kind: "relic", cause: "reliquary", site: best.site, text: RELIC_WORDS.reliquary(way, d), detail: RELIC_WORDS.detail("a reliquary", way, d), ...(best.at ? { rx: best.at.rx, ry: best.at.ry } : {}), name: RELIC_LEADS.name };
  }
  const { R: Rr, q, t, d } = best, way = wayWords(q.rx - rx, q.ry - ry);
  return { id: `relic:${Rr.field}:${Rr.tiered ? t : "w"}`, kind: "relic", cause: best.cause, field: Rr.field, ...(Rr.tiered ? { t } : {}), text: best.cause === "tier" ? RELIC_WORDS.tier(Rr.site, way, d) : RELIC_WORDS.drought(Rr.site, way, d), detail: RELIC_WORDS.detail(Rr.site, way, d), rx: q.rx, ry: q.ry, name: RELIC_LEADS.name };
}
// Notes a lead told (the rate limit, the drought starting again, the history). Returns the history entry.
export function relicLeadTold(save, lead, seconds = 0) {
  const R = record(save), n = exploredCount(save); R.leads.at = n; R.leads.told += 1; if (lead.cause === "drought") R.drought.mark = n;
  const h = { id: lead.id, cause: lead.cause, ...(lead.field ? { field: lead.field } : {}), ...(int(lead.t) ? { t: lead.t } : {}), ...(lead.site ? { site: lead.site } : {}), ...(int(lead.rx) ? { rx: lead.rx, ry: lead.ry } : {}), sections: n, seconds: Math.floor(Math.max(0, Number(seconds) || 0)) };
  R.leads.history = [...R.leads.history, h].slice(-RELIC_LEADS.historyMax); return h;
}
// Whether a relic lead still points at something to take: its find still waiting, or its reliquary unopened.
export function relicLeadLive(save, r) {
  if (r?.kind !== "relic") return false;
  if (r.cause === "reliquary") return save?.feats?.reliquary?.sites?.[r.site]?.state === "waiting";
  const q = findRecord(save, r.field, int(r.t) ? r.t : -1); return waiting(q);
}
// Where a live lead's find stands now (a find whose section turned out a town moves to its next candidate): { rx, ry } or null.
export function relicLeadPlace(save, r) {
  if (r?.kind !== "relic" || r.cause === "reliquary") return null;
  const q = findRecord(save, r.field, int(r.t) ? r.t : -1); return waiting(q) ? { rx: q.rx, ry: q.ry } : null;
}

// ---------------------------------------------------------------- the spider: levels, sides, bands
export function hunterLevel(xp) { const L = RELIC_HUNTER.levels; let i = 0; while (i + 1 < L.length && xp >= L[i + 1].xp) i++; return i + 1; }
export const hunterStats = (level) => RELIC_HUNTER.levels[Math.max(0, Math.min(RELIC_HUNTER.levels.length - 1, (Math.floor(Number(level)) || 1) - 1))];
export function hunterProgress(save) { const s = record(save)?.spider, L = RELIC_HUNTER.levels, lv = s ? s.level : 1, next = L[lv] || null; return { level: lv, xp: s?.xp || 0, next: next ? next.xp : null, max: !next, stats: hunterStats(lv) }; }
// Experience for a find of class `cls` while it is out. Returns the new level when it rose, else 0.
export function hunterGain(save, cls) {
  const s = record(save)?.spider; if (!s?.owned) return 0; const before = s.level;
  s.xp = Math.min(1e7, s.xp + (RELIC_HUNTER.xp[cls] || 0)); s.finds += 1; s.level = hunterLevel(s.xp);
  return s.level > before ? s.level : 0;
}
// Experience for exploring (Region Leads, 2026-12-11): `kind` section, entry or clear (RELIC_HUNTER.xp), while it is out. Kills
// teach it nothing (Tim's rule: they only fill the gauge). Returns the new level when it rose, else 0.
export function hunterLearn(save, kind) {
  if (kind === "relic" || kind === "unique" || kind === "treasure") return 0; // finds go through hunterGain
  const s = record(save)?.spider, xp = RELIC_HUNTER.xp[kind] || 0; if (!s?.owned || !(xp > 0)) return 0; const before = s.level;
  s.xp = Math.min(1e7, s.xp + xp); s.level = hunterLevel(s.xp); return s.level > before ? s.level : 0;
}
// The side of the target relative to where the Wayfarer faces, snapped to the level's `dirs`. (fx, fy): her facing (any length;
// y grows downward on screen); (dx, dy): the target from her. `out` (reused): { rel (radians, + to her right), side ("ahead",
// "right", "behind", "left", or a pair such as "ahead-left"), ux, uy (the unit world direction it stands in) }.
const SIDE8 = f(["ahead", "ahead-right", "right", "behind-right", "behind", "behind-left", "left", "ahead-left"]);
export function relicSide(fx, fy, dx, dy, dirs = 4, out = { rel: 0, side: "ahead", ux: 0, uy: -1 }) {
  let m = Math.hypot(fx, fy); if (!(m > 1e-6)) { fx = 0; fy = 1; m = 1; } fx /= m; fy /= m;
  const face = Math.atan2(fy, fx), want = Math.atan2(dy, dx); let rel = want - face; rel = Math.atan2(Math.sin(rel), Math.cos(rel));
  const step = (2 * Math.PI) / Math.max(1, dirs), k = Math.round(rel / step); rel = k * step;
  const a = face + rel; out.rel = rel; out.ux = Math.cos(a); out.uy = Math.sin(a);
  const i8 = ((Math.round(rel / (Math.PI / 4)) % 8) + 8) % 8; out.side = SIDE8[i8]; return out;
}
// The distance band (0 far ... bands-1 closest) of `d` tiles within `range`, and its word.
export function relicBand(d, range, bands = 2) { const n = Math.max(1, bands), k = Math.max(0, Math.min(n - 1, Math.floor((1 - Math.min(1, d / Math.max(1, range))) * n))); return k; }
export const bandWord = (k, bands) => (RELIC_HUNTER.bandWords[bands] || RELIC_HUNTER.bandWords[2])[Math.max(0, Math.min(bands - 1, k))];

// ---------------------------------------------------------------- the spider's senses (bounded, allocation-free per look)
// The candidates of one area: a fixed pool of entries reused for the life of the game (state.pool), filled by gatherRelicSites
// when the area or its object list changes, and looked at every RELIC_HUNTER.every seconds by senseRelic.
//   entry { id, src: "object" | "glint" | "find", o (the object, the glint), cls, x, y, field, t, rx, ry, name, alive, near }
export function relicHunterState() {
  const pool = []; for (let i = 0; i < RELIC_HUNTER.cap + 2; i++) pool.push({ id: "", src: "", o: null, cls: "", x: 0, y: 0, field: "", t: -1, rx: 0, ry: 0, name: "", alive: false, near: false });
  return { pool, n: 0, seenFinds: [], map: null, objLen: -1, glints: null, area: "", timer: 0, target: null, seen: [], seenArea: "", noticeAt: -1e9, side: { rel: 0, side: "ahead", ux: 0, uy: -1 }, band: 0, strength: 0,
    mode: "perch", x: 0, y: 0, hop: 0, phase: 0, glow: 0, face: 1, moving: 0, offer: null };
}
export const objectHolds = (o) => !!o && Array.isArray(o.actions) && o.actions.some((a) => RELIC_HUNTER.verbs.includes(a)) && !RELIC_HUNTER.done.includes(o.state);
function put(S, src, id, o, cls, x, y, name) { if (S.n >= RELIC_HUNTER.cap) return null; const e = S.pool[S.n++]; e.id = id; e.src = src; e.o = o; e.cls = cls; e.x = x; e.y = y; e.name = name; e.field = ""; e.t = -1; e.rx = 0; e.ry = 0; e.alive = true; e.near = false; return e; }
// Refills the pool from the loaded area: relic and unique objects first, then treasure, then the dig glints. `areaKey`: the
// area's state id (object ids are only unique within it). Returns how many.
export function gatherRelicSites(S, map, areaKey) {
  S.n = 0; S.map = map; S.objLen = map?.objects?.length ?? -1; S.glints = map?.wallGlints || null; S.area = areaKey;
  const objs = Array.isArray(map?.objects) ? map.objects : [];
  for (let pass = 0; pass < 3; pass++) for (const o of objs) {
    const cls = CLASS_OF.get(o?.kind); if (!cls || RANK[cls] !== pass || !objectHolds(o) || !Number.isFinite(o.x) || !Number.isFinite(o.y)) continue;
    if (!put(S, "object", `${areaKey}|${o.id}`, o, cls, o.x, o.y, o.name || "a relic")) return S.n;
  }
  if (Array.isArray(S.glints)) { let k = 0; for (const g of S.glints) { if (k++ >= RELIC_HUNTER.glints) break; if (!put(S, "glint", `${areaKey}|glint:${g.x},${g.y}`, g, "treasure", g.x, g.y, "a glint in the rock")) break; } }
  return S.n;
}
// Whether a pooled entry still holds something.
function entryAlive(S, e, map) {
  if (e.src === "object") return objectHolds(e.o) && (map?.objects?.length === S.objLen ? true : map.objects.includes(e.o));
  if (e.src === "glint") return Array.isArray(map?.wallGlints) && map.wallGlints.includes(e.o);
  return false;
}
// One look. `game`-free: the caller passes the save, the map, the area kind and key, the Wayfarer's section and place, her
// facing and the level's stats. Picks the target (the locked one while it lives, else the best in range), and fills S.target,
// S.side, S.band and S.strength. Returns { found: [entries found by her since the last look], entered: [entries newly in range
// that are told] }; the two lists are S.foundList and S.enteredList (reused).
export function senseRelic(S, save, map, area, areaKey, rx, ry, px, py, fx, fy, W = 32) {
  const sp = record(save).spider, st = hunterStats(sp.level), found = (S.foundList ||= []), entered = (S.enteredList ||= []); found.length = 0; entered.length = 0;
  if (S.map !== map || S.area !== areaKey || S.objLen !== (map?.objects?.length ?? -1) || S.glints !== (map?.wallGlints || null)) {
    // a changed list: what was held near her and is gone now was found by her
    if (S.map === map && S.area === areaKey) for (let i = 0; i < S.n; i++) { const e = S.pool[i]; if (e.alive && !entryAlive(S, e, map) && Math.hypot(e.x - px, e.y - py) <= RELIC_HUNTER.found) found.push(snap(e)); }
    gatherRelicSites(S, map, areaKey);
  } else for (let i = 0; i < S.n; i++) { const e = S.pool[i]; if (!e.alive) continue; if (!entryAlive(S, e, map)) { e.alive = false; if (Math.hypot(e.x - px, e.y - py) <= RELIC_HUNTER.found) found.push(snap(e)); } }
  if (S.seenArea !== areaKey) { S.seen.length = 0; S.seenArea = areaKey; }
  // the locked target first
  const lock = sp.lock; let target = null, td = Infinity;
  if (lock) {
    if (lock.src === "object") { if (lock.area === areaKey) for (let i = 0; i < S.n; i++) { const e = S.pool[i]; if (e.alive && e.id === lock.id) { target = e; td = Math.hypot(e.x - px, e.y - py); break; } } }
    else if (area === "overworld") { const q = findRecord(save, lock.field, int(lock.t) ? lock.t : -1); if (waiting(q) && q.rx === lock.rx && q.ry === lock.ry) target = findEntry(S, 0, lock.field, int(lock.t) ? lock.t : -1, lock.name, q, rx, ry, W, lock.id), td = Math.hypot(target.x - px, target.y - py); }
  }
  // what is in range (the area's own, then the world finds of nearby sections)
  let best = null, bk = Infinity;
  for (let i = 0; i < S.n; i++) {
    const e = S.pool[i]; if (!e.alive) continue; const d = Math.hypot(e.x - px, e.y - py), inRange = d <= st.tiles;
    if (inRange && e.cls !== "treasure" && !S.seen.includes(e.id)) { S.seen.push(e.id); if (S.seen.length > RELIC_HUNTER.notice.seen) S.seen.shift(); entered.push(e); }
    if (!inRange) continue; const k = RANK[e.cls] * 1e4 + d; if (k < bk) { bk = k; best = e; }
  }
  if (area === "overworld" && st.sections > 0) {
    let fq = null, fR = null, ft = -1, fk = Infinity;
    eachFind(save, (R, q, t) => { if (!waiting(q) || (q.rx === rx && q.ry === ry)) return; const ds = cheb(q.rx - rx, q.ry - ry); if (ds > st.sections) return; const k = ds * 100 + (t < 0 ? 0 : t); if (k < fk) { fk = k; fq = q; fR = R; ft = t; } });
    if (fq) { const e = findEntry(S, 1, fR.field, ft, fR.site, fq, rx, ry, W); if (!S.seenFinds.includes(e.id)) { S.seenFinds.push(e.id); if (S.seenFinds.length > RELIC_HUNTER.notice.seen) S.seenFinds.shift(); entered.push(e); } if (!best || best.cls !== "relic") best = e; }
  }
  S.lockHit = !!target; S.target = target || best; const d = S.target ? (S.target === target ? td : Math.hypot(S.target.x - px, S.target.y - py)) : 0;
  const range = S.target?.src === "find" ? Math.max(st.tiles, (st.sections + .5) * W) : st.tiles;
  if (S.target) { relicSide(fx, fy, S.target.x - px, S.target.y - py, st.dirs, S.side); S.band = relicBand(d, range, st.bands); S.strength = Math.max(0, Math.min(1, 1 - d / Math.max(1, range))); S.dist = d; }
  else { S.band = 0; S.strength = 0; S.dist = 0; }
  return { found, entered };
}
// The entry for a world find in another section, kept in one of the two slots past the pool's area entries (`slot` 0: the
// locked find, 1: the nearest in range); each is rewritten at every look, and anything kept longer is copied out (snap, lockFor).
function findEntry(S, slot, field, t, name, q, rx, ry, W, id = null) {
  const e = S.pool[RELIC_HUNTER.cap + slot]; e.src = "find"; e.o = q; e.cls = "relic"; e.field = field; e.t = t; e.rx = q.rx; e.ry = q.ry; e.name = name; e.alive = true; e.near = false;
  e.x = (q.rx - rx) * W + (Number.isFinite(q.x) ? q.x : W / 2); e.y = (q.ry - ry) * W + (Number.isFinite(q.y) ? q.y : W / 2);
  e.id = id || `find:${field}:${t}`; return e;
}
const snap = (e) => ({ id: e.id, src: e.src, cls: e.cls, name: e.name, x: e.x, y: e.y, field: e.field, t: e.t });
// The lock for an entry (what the save keeps).
export function lockFor(e, areaKey) {
  if (!e) return null;
  if (e.src === "find") return { id: e.id, src: "find", field: e.field, ...(e.t >= 0 ? { t: e.t } : {}), rx: e.rx, ry: e.ry, name: String(e.name).slice(0, RELIC_SAVE.lockText), cls: "relic" };
  return { id: e.id, src: "object", area: areaKey, object: e.src === "glint" ? `glint:${e.x},${e.y}` : String(e.o?.id || ""), name: String(e.name).slice(0, RELIC_SAVE.lockText), cls: e.cls };
}
// Locks the hunt (`lock`: lockFor's record, as an offer carries it). Returns the lock kept, or null.
export function huntLock(save, lock) { const s = record(save).spider; s.lock = normalLock(lock); return s.lock; }
export function huntRelease(save) { const s = record(save)?.spider; if (s) s.lock = null; }
// Re-validates the lock as an area loads (`areaKey`, `area`): an object's lock holds only in its own area (leaving it ends the
// hunt); a world find's holds while that find waits where it was. Returns true when the lock was let go.
export function revalidateLock(save, area, areaKey) {
  const s = record(save)?.spider, l = s?.lock; if (!l) return false;
  let ok = true;
  if (l.src === "object") ok = l.area === areaKey;
  else { const q = findRecord(save, l.field, int(l.t) ? l.t : -1); ok = waiting(q) && q.rx === l.rx && q.ry === l.ry; }
  if (!ok) s.lock = null; return !ok;
}
// A seeded wobble for the walking legs (so two spiders in two journeys do not step alike). Pure.
export const legSeed = (seed) => (hashSeed(`${seed}:relic-hunter:legs`) % 1000) / 1000;
