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
import { hashSeed } from "./random.js?v=r1560-e58aa9d5a50b";
import { DEEP_ANNEX, annexFloorId } from "./deep-annex.js?v=r1560-e58aa9d5a50b";
import { huntFieldFound } from "./relic-trade.js?v=r1560-e58aa9d5a50b"; // (2026-12-24) never-found relics first (RELIC_PREFER) // (2026-12-23) a relic below the floors of a Starfield Deep Annex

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
  // 2026-12-21 (the relic-time study): the gauge's lead resolves to a unique relic first. `unique`: a full triangulation gauge
  // points at the nearest once-a-world find still waiting, at any distance (every weapon and tool the world laid once: the Moon
  // Phase, the Greatbow, the Compass, the Blade, the Injector, the Rampart Staff, the Skull Clamp and the seven others), before
  // any region cache; `skip` the records whose own leads tell them. Tracker leads (a deed done) no longer wait for `gap`.
  // `refresh`: a live lead `far` or more sections from her, told `after` or more new sections ago, is turned to the nearest relic
  // she can take now when that one is at least `gain` sections nearer (Tim's welcome lead pointed 85 sections back and held the
  // gauge full for good).
  unique: f({ skip: f(["regionCache", "nimbus"]) }),
  refresh: f({ far: 24, after: 15, gain: 8 }),
  // RE-HOMING (Tim, 2026-12-21: "you shouldn't be forced to go back to section one"). A relic a lead or a hunt would send her to,
  // still waiting and never laid (no tile chosen: its section was never seen with it), that lies more than `reach` sections
  // (Chebyshev) from her is moved, as the same record (its state and its one-time reward untouched; never a second site), to new
  // ground round her: seeded rings of band 0 (`bands[0]`, most of the time) or band 1 (`bands[1]`, a share `farShare`), the first
  // unexplored, unseen section with no town, no other waiting relic and room for a shrine, of the find's own region family
  // (region-leads.ts REGION_CATALOGUE) where it has one (else any family), and never within a pair's `apart` (`pairs`) of its
  // partner. One within `reach` stays where the world laid it (the traditional place). Its record keeps `home` { v, ox, oy, b, i,
  // relaxed?, n, from } so a section that cannot host it passes it to its next candidate round the same place (never back toward
  // the Refuge), and a reload gives the same site. `scan`: candidates looked at for the family before any family will do. `stale`:
  // a live lead whose find lies this far from her, told `after` new sections ago, is re-homed round her (old journeys' leads that
  // point home). save.relicHunt.rehome { v, n (moves made), charges (leads banked) } is set by ensureRelicHunt: every journey opts in
  // once, finds already laid stay exactly where they are.
  // `annexShare` (phase 2, Tim, 2026-12-21: "use the treasure annexes... we made them for a reason"): the share of re-homed
  // once-a-world finds that go into a crossing nobody has entered, as the prize of a treasure annex forced on its first
  // generation (game.ts generatePinnedDungeon); the rest go to open ground. Only finds whose module registers its object
  // (registerFindObject) may; tiered finds stay in the open.
  // `land` (2026-12-21, follow-up): a new open-ground placement (re-homing, a hunted skin, a region cache; never an annex's crossing) made while she owns no boat prefers,
  // within the same ring (so never farther from her than before), a section she can walk to from hers over land (no open-sea
  // section between: landscape.ts openSeaGlance). Kept on the record (`home.land` / a site's `land`) so its pass-ons do the same;
  // a record placed before has no flag and passes on exactly as it did. Nothing is ever refused for it: no ring left, it takes
  // the first candidate as before. `box`: the sections (Chebyshev) round her its walk looks at; `budget`: sections a walk may open (past it: reachable).
  // Tiered finds (2026-12-21, follow-up) may be kept in an annex too (each tier module registers its object maker).
  // DUNGEONS (2026-12-22, Tim: "they should always be in dungeons... not in labyrinths or archaeologies or Pentagons... those places
  // are too hard to get to"): from rehome `v` 2 every relic placed (re-homed, picked, a tier line's next find, a hunted skin) is kept
  // in an ordinary crossing (`allow`: the world's plain dungeon entrances), as its treasure annex's prize; never in the kinds in
  // `never`. A record still waiting that was never laid on open ground moves into the crossing nearest its own place (`near`
  // sections, ring by ring from its own section): every such record within `within` sections of her at each overworld load (`perLoad`
  // only bounds it). Which records move depends on where she stands alone, so a journey resumed in a section matches one played on. `keep`: the fields with no object a
  // dungeon can hold (the Nimbus's resting cloud, a lead's cache, a Pentagon's own relics, a reliquary): they stay where they are.
  dungeon: f({ v: 2, near: 8, within: 40, perLoad: 320, allow: f(["dungeon-entrance:v1", "starfield-deep-annex"]),
    never: f(["labyrinth", "archaeology", "pentagon", "castle", "dream", "deep-v1", "deep-v2", "canopy", "mire", "horde"]),
    keep: f(["nimbus", "regionCache", "pentHall", "reliquary"]) }),
  // DEEP ANNEXES (2026-12-23, Tim: "a dungeon with maybe 3 levels. Each level has a little annex... In this annex there's a treasure
  // cache and a reliquary. I could have missed this reliquary if I hadn't gone through that secondary annex. That's peak."). From
  // rehome `v` 3 a relic placed into a crossing prefers a Starfield Deep Annex (deep-annex.ts: three floors, each floor's guardian
  // opening the stair down and the floor's Unseen Crossing, the blue starburst, to its side level `${floor}:aperture-annex`): the
  // relic is the prize of a treasure annex forced in the side level of a deeper floor (`floors`, tried in a seeded order; the first
  // whose side level, generated on scratch, holds a walkable annex plan: game.ts deepRelicPlan). A deep annex is taken only within
  // `rings` rings (dungeonNear) or `scan` candidates (homeCrossing) past the first plain crossing the search would have taken, and
  // never past the search's own bounds (`near`, the bands): no relic lies outside today's distance limits. Else the plain crossing,
  // as before. `boss` (a share `share` of deep relics, seeded per crossing): on the relic's floor (2 or 3, as any deep relic's) its guardian is a lair beast
  // of the Deep (the-deep.ts DEEP_SPECIALS; `rows` the lairs that need no floor of their own), tuned as the Deep's lairs are, by
  // the region and the Wayfarer; its fall (the floor's own guardian record) opens the starburst. `memo`: probes kept (bounded).
  // `share`: the seeded share of placements that look for one at all (Tim, 2026-12-23: "not all relics and dungeons have to be
  // this way... I like the variability"); the rest take the plain crossing exactly as before.
  deep: f({ v: 3, share: .3, floors: f([2, 3]), rings: 8, scan: 160, memo: 256,
    boss: f({ share: .25, chasmReach: 10, rows: f(["tremorWorm", "voidWalker", "psychicCrystal", "ashenMoth", "astralWorm", "mountainTurtle", "briarStag", "wildStego", "spinoRex"]) }) }),
  rehome: f({ v: 3, land: f({ v: 1, box: 40, budget: 400 }), annexShare: .35, reach: 40, bands: f([f({ min: 6, max: 16 }), f({ min: 16, max: 40 })]), farShare: .3, scan: 1600, stale: 60, after: 15,
    key: "relic-rehome:v1", pairs: f({ injectorCart: f(["trephiningBlade", 12]), trephiningBlade: f(["injectorCart", 12]), clampChair: f(["rampartStaff", 12]), rampartStaff: f(["clampChair", 12]) }) }),
  // THE PICKER (Journal → Quests → Relic hunts): a full gauge while a lead stands is banked as a charge (at most `charges`); one
  // charge, or a full gauge, lets her choose the relic the spider hunts next (it becomes the live lead and its focus).
  pick: f({ charges: 3 }),
  // SKINS (Tim, 2026-12-21: "we still need to have a reliable way to find them"): a hunted Wardrobe cache, kept in
  // save.relicHunt.skins { v, n (caches made), finds: [{ t, rx, ry, state, rarity, home?, x?, y? }] } (at most `max`, opened ones
  // dropped first), placed round her as a re-homed relic is (the same bands, `annexShare` of them in a crossing's annex). While any
  // skin is unowned and none waits, the picker offers the next one; `share` of the gauge's leads name one. Each opens to one skin
  // she does not own (cosmetics.ts cacheSkin, its site `hunt:<t>`), once.
  // PENTAGONS (2026-12-21, follow-up; Tim: exploring one is part of the point): a record per seen Pentagon centre within `reach`
  // sections that still has unread relics, save.relicHunt.pent { v, n, finds: [{ t, cx, cy, V, base, door, rx, ry, x, y, state,
  // gone? }] }. The spider leads to its door (the land door nearest her when the record was made); inside it never points at a
  // relic (her own nearby sense finds those as before): on a floor with none left unread it nudges toward the stairs, a door or an
  // opened link end on the way to the nearest floor that still has one. Spent ("opened") when every relic of the hall is read
  // (`gone`: a relic its chamber had no room to lay, found so when that chamber loads). At most `max` waiting; at most `hard` Pentagons tested on one area load.
  pent: f({ v: 1, field: "pentHall", site: "a Pentagon's relics", reach: 40, max: 8, hard: 4 }),
  skins: f({ v: 1, share: .2, max: 32, field: "skinCache", site: "a wardrobe cache", rarity: "rare", key: "skin-hunt:v1" }),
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
  xp: f({ relic: 30, unique: 12, treasure: 4, section: 1, entry: 4, clear: 12 }), // a find of each class made while it is out; and (Region Leads, 2026-12-11) a new section explored, a crossing or structure first entered, a first clear. Never a kill (Tim's rule). (treasure: kept for old callers; since 2026-12-21 nothing of that class is sensed, so none is earned.)
  found: 3, // a sensed site that turns found (or is gone) within this many tiles of the Wayfarer counts as hers
  // SIGNIFICANT RELICS ONLY (Tim, 2026-12-21: "the only relics it should identify are significant ones: items, passives, tools,
  // weapons, lasting parts of the game. Not shiny bits like marks or potions trapped in a wall"). What it senses, tells, counts as
  // a relic found and walks her to, by class: `relic` the world finds that give a unique weapon, tool, passive or Lattice key
  // (and a reliquary, whose pool is passives and Lattice keys; a lead's brass-bound cache); `unique` the lasting finds of a place
  // (a Pentagon's relic, a thread's relic, a story's relic, a Deep Lattice relic's permanent stat point, a Wardrobe cache's
  // look). `minor` is ordinary loot it ignores (never sensed, told, counted or led to; it stays in the world exactly as it was,
  // with its own shine to dig or open): chests, disturbed earth, the dig glints in a wall (map.wallGlints), the world caches of
  // marks, potions and seeds, a realm's cache, Quillon's satchel. `minorIds`: the object id prefixes of those, which a hunt saved
  // before this rule (its lock) is recognised by and dropped on load. A kind registered later (registerRelicSource) joins only as
  // relic or unique; a minor kind can never be registered.
  significant: f({
    v: 1,
    relic: f(["reliquary", "miteHive", "driversPost", "plagueCairn", "striderWreck", "nunchakuRack", "gourdShrine", "moonbeamShrine", "fallenStar", "stormCairn", "hermitShrine", "sentinelHarness", "zipCache", "titanPlinth", "stormBell",
      "bladeShrine", "injectorCart", "rampartWall", "clampChair", "lychgate" /* the Charnel Censer (charnel-censer-find.ts) */]),
    unique: f(["pentRelic", "threadRelic", "storyRelic", "apertureRelic", "wardrobeCache"]),
    minor: f(["chest", "digSpot", "glint", "worldCache", "realmCache", "wandererCache"]),
    minorIds: f(["glint:", "world-cache:", "realm-cache-", "wanderer-cache:"]),
    // A skin found in the world (a Wardrobe cache recorded on an open-world section: cosmetics.ts save.wayfarer.cosmetics.caches)
    // and a reliquary won and left (save.feats.reliquary.sites) are significant too, followed from their records like a find.
    skins: "wardrobe", reliquary: "reliquary",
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
  // (2026-12-21) wait: its distance from her when no walkable way to the target is known (open sea all round a walker): close
  // at her side, facing the target, so it never leads her off safe ground.
  // (2026-12-21) laneSoft: seconds after a deferred lane answer comes (relic-hunter-run.ts relicLaneWarm) in which its bearing only
  // eases to the new way, never snaps onto it.
  station: f({ laneSoft: 1.5, turn: 4, turnMax: 3.5, out: 6, share: .6, hold: .5, face: 7, faceMax: 6, linger: 1, moving: .25, wait: .3,
    glance: f({ max: 3, delay: .8, hold: 1.2, turn: 1.6, arrive: .14, creep: .25, settle: 1.2, again: 20, fresh: 6 }),
    cue: f({ change: f({ hops: 1, len: .4, height: .14 }), near: f({ hops: 2, len: .5, height: .1 }), next: .6 }),
    excite: f({ tiles: 2.5, exit: 3.5, tap: 3 }) }),
  notice: f({ gap: 4, seen: 96 }), // seconds between two notices; ids told remembered this session, across areas (no notice twice; 2026-12-21: was 24, per area)
  // ONE FOCUS (Tim, 2026-12-21: "it just hops around and doesn't take me anywhere"; "you should still be focusing on whatever
  // relic, one at a time"; "the spider has to show you how to get there, reliably"). It follows one significant relic, its focus,
  // kept in the save (spider.focus) until that relic is taken or stops waiting (a find that moves on is followed to its new
  // section). Nothing switches it but the player (a hunt: "Let's hunt for it" / "Hunt this one instead") and a lead told (the
  // triangulation gauge's, or a tracker's: the lead IS the focus from then on). Chosen, when it has none: the hunt she locked;
  // else the site her compass is pinned on; else the nearest live lead's; else the nearest relic it knows of that she can take
  // now (any waiting find record at any distance, a skin's or a reliquary's site), by section then tile. Its range (the level's
  // tiles and sections) decides only what it TELLS, never where it leads.
  //   nearby    another relic she can take within `sections` sections (Chebyshev) of hers, not the focus: one quiet line (the
  //             message line, never a banner, never while a fight is on), at most once a relic (`kept` ids remembered) and at
  //             most once every `gap` seconds of play, with the card to hunt it instead
  //   path      it walks her along a walkable way (relic-hunter-run.ts): a distance field over the loaded area's tiles toward
  //             the target's tile, or toward the exit lanes on the sides of its section facing the target's, made at a look when
  //             its goal changes (areas of at most `cells` tiles; a bigger one uses the bearing), followed up to `ahead` tiles on to the farthest she can walk straight to
  //             (`drop`: the most levels a step of it drops, so it never leads her off a deadly height; landscape.ts FALL_DAMAGE)
  //             (`solid`: the kinds of game.ts PROP_SOLIDS, whose tiles it walks round)
  //             (`dead`: the sections remembered as dead ends toward the target, so a cove is walked out of, not paced; `deadSay` of them round one target and it says the way lies over water, once)
  //             (`rejoin`: off the field, it leads her back to the nearest tile of it within this many tiles)
  //             (`laneHold`, 2026-12-23: toward a diagonal target it keeps to one side's lanes, the nearer at first, until the other side's are this many steps nearer or its own cannot be walked to)
  //             (2026-12-21, no stutter after a crossing: whether a lane's crossing lands on open sea (game.ts seaBeyondLane builds
  //             the next section's terrain, about 40 ms on a phone) is never asked in the look that follows a crossing. An answer
  //             not yet known counts as open for now and is queued (at most `seaPending`); main.ts asks them in idle time, one a
  //             slice, and a look asks one itself once `seaWait` seconds have passed with none answered (a headless game). Answers
  //             are kept by section, side and terrain steps, `seaKeep` at most, the oldest let go first. The terrain built is the
  //             crossing's own, kept by game.ts, so a crossing there later copies it.)
  //   lane      tiles either side of an exit lane seeded as the goal (game.ts crosses within 1.45 of it)
  //   near      within this many tiles of the target it points straight at it
  // `reach` (2026-12-21, steady spider): the sections round her within which it chooses a focus nothing named; past it, with no
  // lead, pin or hunt, it rides on her shoulder.
  // (2026-12-21, follow-up) eyeHint: her hunt's annex is behind an eye wall and the way has reached it: one line, once a wall
  // (`kept` walls remembered in spider.walls), at most once every `gap` seconds of play, within `near` tiles of it.
  eyeHint: f({ near: 3, gap: 20, kept: 32, text: "The Relic Hunter taps the stone and goes still: an eye is carved into this wall. Strike it, and the wall will answer." }),
  focus: f({ reach: 40, nearby: f({ sections: 3, gap: 180, kept: 64 }), path: f({ cells: 4096, ahead: 10, lane: 1, drop: 2, dead: 32, deadSay: 6, rejoin: 4, seaKeep: 256, seaPending: 4, seaWait: 1.5, solid: f(["watcherTomb", "shrine", "checkpoint", "ruinMarker", "chest", "cache"]), stuck: 6, bans: 8, laneNear: 1.5, laneAsk: 6, laneHold: 12 }), near: 1.5, idText: 120, // (2026-12-21) path.stuck: looks she pushes on one tile before the step it leads onto is left out of the way (at most path.bans a map)
    turn: (name, now) => `The Relic Hunter fixes on ${name}: ${now}.`, // (2026-12-23) `now`: its way at its level (relic-hunter.ts guideWords: "east, about 4 sections off", "in this section")
    nearbyText: (hint, focus) => `Another relic stirs nearby: ${hint}. Your hunt stays on ${focus}.`,
    water: (name) => `The Relic Hunter looks out over open water: the way to ${name} lies across the sea. A skiff or a swim will carry you.`,
    // (2026-12-22, Tim: "I don't know what it's pointing to") its focus is not laid on the ground yet: it leads to the section, and says so
    unlaid: (name, now) => `The Relic Hunter fixes on ${name}: ${now}. It will find the spot once you see that ground.` }),
  // (2026-12-22, Tim: "first step, next step, third step") a relic reached through steps. `chain`: taking the find on the left leads
  // straight on to the find on the right (its partner's record), the next step of the same line; `of` its steps. `annex`: the steps
  // of a treasure annex's route (relic-hunter.ts annexStep: the crossing's door, the eye wall or threshold, the lamps in order from
  // `lamp`, the dais last). `pent`: a Pentagon's door, then its floors (no total: the floors are found as she goes). `words`: how
  // a step is spoken of (the picker's row, the lead, the compass); `on`: the line when the spider moves on to the next step.
  series: f({ v: 1,
    chain: f({ injectorCart: "trephiningBlade", trephiningBlade: "injectorCart", clampChair: "rampartStaff", rampartStaff: "clampChair" }), of: 2,
    // (2026-12-22, Tim: "if you get one tier in a series, you go on automatically to the next") the tier finds: taking tier t's
    // find leads straight on to tier t + 1's of the same kind, once her Aperture has reached that tier (`tierWait` until then)
    tiers: f(["skyHammer", "stormWinder", "asceticHeaddress", "sentinelRig", "zipcaster", "atlasStone", "cloudfront"]),
    tierWords: (t) => `Infinite tier ${t}`,
    tierWait: (site, t) => `The Relic Hunter's lens finds no more of ${site} yet: the next waits at Infinite tier ${t}, past your Aperture now.`,
    annex: f({ door: 1, wall: 2, threshold: 2, lamp: 3 }), pent: f({ door: 1, floors: 2 }), text: 60,
    // (2026-12-23) a relic in a Starfield Deep Annex's side level (RELIC_LEADS.deep): the door (step 1), each floor above its own
    // (the guardian, then the stair down: step 1 + floor), the relic's floor's guardian (`seal` when a lair beast keeps it), the
    // floor's starburst (the Unseen Crossing), then the annex's own steps inside the side level. `names` say a step; `floor` the floor.
    deep: f({ names: f({ stair: "the stair down", guardian: "its guardian", seal: "sealed by a guardian", rift: "the starburst" }), floor: (n, of) => `floor ${n} of ${of}` }),
    words: (s, of) => (of > 0 ? `step ${s} of ${of}` : `step ${s}`),
    on: (name, step) => `The Relic Hunter moves on: ${name}, ${step}.` }),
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
    level: (n) => `The Relic Hunter reaches level ${n}: ${guideOf(n).up}`, // (2026-12-23) what it can do now (RELIC_GUIDE)
  }),
});
const CLASS_OF = (() => { const m = new Map(); for (const cls of ["relic", "unique"]) for (const k of RELIC_HUNTER.significant[cls]) m.set(k, cls); return m; })();
const MINOR = new Set(RELIC_HUNTER.significant.minor);
export const relicClass = (kind) => CLASS_OF.get(kind) || null;
// Whether an object kind is a significant relic the spider senses (RELIC_HUNTER.significant). Minor loot never is.
export const significantKind = (kind) => CLASS_OF.has(kind) && !MINOR.has(kind);
// The hook for later finds (the treasure annexes' shrines, branch claude/treasure-annex, or any new world find): a module registers
// its object kind (what the spider senses in an area, by class) and, when its find keeps a save record the way the world finds do
// ({ find } or { finds: [{ t }] } with rx, ry and state), that record (what relic leads and cross-section sensing read). Call
// it once at module load; registering the same kind or field again changes nothing. At most RELIC_HOOK.max records.
export const RELIC_HOOK = f({ max: 32 }); // 2026-12-24: 16 → 32 for the nine relic armour pieces (relic-armor-find.ts), one record each
const EXTRA_RECORDS = [];
// Region Leads (2026-12-11): `get` reads a record kept somewhere other than save[field] (its list under `key`, default "finds"),
// and `noLead` keeps it out of the tracker and drought leads (its own leads are told by region-leads.ts).
// 2026-12-21: `from` and `one`: a one-a-world find kept in another record's field (the Injector's cart: save.trephiningBlade.
// injectorFind), registered under its own `field` name. Only significant classes (relic, unique) register; a minor kind
// (RELIC_HUNTER.significant.minor) never does.
export function registerRelicSource({ kind = "", cls = "relic", field = "", tiered = false, site = "a relic site", get = null, key = "", noLead = false, from = "", one = "" } = {}) {
  if (kind && RANK_OF(cls) && !CLASS_OF.has(kind) && !MINOR.has(kind)) CLASS_OF.set(kind, cls);
  if (field && !recordsAll().some((r) => r.field === field) && EXTRA_RECORDS.length < RELIC_HOOK.max) EXTRA_RECORDS.push(f({ field, tiered: !!tiered, site: String(site), ...(typeof get === "function" ? { get } : {}), ...(key ? { key: String(key) } : {}), ...(noLead ? { noLead: true } : {}), ...(from ? { from: String(from) } : {}), ...(one ? { one: String(one) } : {}) }));
}
const recOf = (save, R) => (R.get ? R.get(save) : save?.[R.from || R.field]);
const listOf = (rec, R) => rec?.[R.key || "finds"];
const oneOf = (rec, R) => rec?.[R.one || "find"];
const RANK_OF = (cls) => cls === "relic" || cls === "unique";
const recordsAll = () => EXTRA_RECORDS.length ? [...RELIC_RECORDS, ...EXTRA_RECORDS] : RELIC_RECORDS;
const RANK = f({ relic: 0, unique: 1, treasure: 2 });
// The once-a-world finds whose records were not registered before 2026-12-21 (the coverage audit): the Trephining Blade's
// reliquary, the Injector's cart, the Rampart Staff's watch-wall and the Skull Clamp's chair. Their own pair leads tell them
// (leads.ts), so no tracker lead points at them.
registerRelicSource({ field: "trephiningBlade", site: "a bloodletter's reliquary", noLead: true });
registerRelicSource({ field: "injectorCart", from: "trephiningBlade", one: "injectorFind", site: "an overturned infirmary cart", noLead: true });
registerRelicSource({ field: "rampartStaff", site: "a fallen watch-wall", noLead: true });
registerRelicSource({ field: "charnelCenser", site: "a sexton's lychgate", noLead: true }); // the Charnel Censer (2026-12-30)
registerRelicSource({ field: RELIC_LEADS.pent.field, tiered: true, site: RELIC_LEADS.pent.site, get: (save) => (plain(save?.relicHunt?.pent) ? save.relicHunt.pent : null), key: "finds", noLead: true }); // a Pentagon's relics (RELIC_LEADS.pent)
registerRelicSource({ field: "clampChair", from: "rampartStaff", one: "clampFind", site: "a trepanner's chair", noLead: true });

// Re-homing's hooks (RELIC_LEADS.rehome): region-leads.ts installs `move` (re-home a find round a place) and `pass` (a re-homed
// find whose section cannot host it goes to its next candidate round the same place), so the find modules reach them through
// this light module. `homePass` is what every find's layer calls before its own pass-on toward the Refuge's rings.
const HOME = { move: null, pass: null, pent: null, footing: null }; // `footing` (game.ts deepFooting): where she can stand nearest a Deep Annex floor's guardian // `pent` (relic-hunter-run.ts pentStep): the way inside and round a Pentagon
export function installRehome(h) { Object.assign(HOME, h); }
export const rehomeOn = (save) => Number(save?.relicHunt?.rehome?.v) >= 1;
export const laidFind = (q) => Number.isFinite(q?.x) && Number.isFinite(q?.y);
export function homePass(save, f, field, t = -1) { return !!(plain(f?.home) && typeof HOME.pass === "function" && HOME.pass(save, f, field, t) === true); }
// Re-homes find `field` (tier `t`, -1 one a world) round (ox, oy): { q, moved } (moved false: it stays, within reach) or null.
export function rehomeRelic(save, field, t, ox, oy) { return typeof HOME.move === "function" ? HOME.move(save, field, t, ox, oy) : null; }
// Phase 2 (annexes): each once-a-world find's module registers how its object is made from its record (the same object it lays in
// the open world), so a treasure annex's dais can hold it; the game's own interact opens it, once, from the record.
const FIND_OBJECTS = new Map();
export function registerFindObject(field, make) { if (typeof field === "string" && typeof make === "function" && !FIND_OBJECTS.has(field)) FIND_OBJECTS.set(field, make); }
export const findObjectFor = (field) => FIND_OBJECTS.get(field) || null;
// Whether a crossing was never entered nor generated (a crossing seen from outside keeps only a `discovered` history): only such a
// one may keep a relic (its inside is generated, and the annex planned, on its first entry).
export function crossingUntouched(save, id) {
  const h = save?.consequences?.dungeons?.[id];
  return !save?.session?.areas?.[id] && (!plain(h) || (!(Number(h.visits) > 0) && h.generatorVersion === undefined && h.treasureAnnex === undefined && h.turningAnnex === undefined));
}
// A record kept inside a crossing (its `home.in`, a crossing id), or null.
export const annexHome = (q) => (plain(q?.home) && typeof q.home.in === "string" && q.home.in ? q.home.in : null);
// The waiting record whose annex is this crossing: { field, t, q } or null. Bounded by the records.
export function annexRelicFor(save, id) {
  let hit = null; eachFind(save, (R, q, t) => { if (!waiting(q) || annexHome(q) !== id || !FIND_OBJECTS.has(R.field)) return; hit = { field: R.field, t: R.tiered ? t : -1, q }; return true; }); return hit;
}
// (2026-12-23, RELIC_LEADS.deep) A record kept below the floors of a Starfield Deep Annex: its `home.deep` { v, base, floor, boss? }
// (`home.in` is the side level whose annex keeps it, `home.door` the base crossing's door), or null.
export const deepHome = (q) => (plain(q?.home?.deep) && typeof q.home.deep.base === "string" && int(q.home.deep.floor) ? q.home.deep : null);
export const deepOn = (save) => Number(save?.relicHunt?.rehome?.v) >= RELIC_LEADS.deep.v;
// The waiting record kept below Deep Annex floor `floorId` (that floor holds its starburst), or below base crossing `base` when
// `base` is true: { field, t, q, d } or null. Bounded by the records.
export function deepRelicFor(save, id, base = false) {
  let hit = null; eachFind(save, (R, q, t) => { const d = deepHome(q); if (!d || !waiting(q) || (base ? d.base !== id : annexFloorId(d.base, d.floor) !== id)) return; hit = { field: R.field, t: R.tiered ? t : -1, q, d }; return true; }); return hit;
}
// Whether a crossing's floor is cleared (its guardian's fall, as the game records it): the starburst and the stair open on it.
const floorOpen = (save, id) => { const h = save?.consequences?.dungeons?.[id]; return !!(h && (h.resolved || h.guardianDefeated || h.combatClear?.completed || h.relicBoss?.open)); };
const guardOf = (map) => (map?.enemySpawns || []).find((e) => e?.dungeonRole === "gateWarden") || null;
// The way down a Deep Annex to the side level that keeps the relic: on a floor above its own, the stair down (the floor's guardian
// until it falls); on its own floor, its guardian (`seal` when a lair beast keeps the starburst), then the starburst. { x, y, step,
// n, floor, sealed? } or null (not one of its floors, or nothing there to walk to).
function deepStep(save, map, q, d) {
  const id = String(map?.id || ""), N = d.floor, A = SERIES.annex; let f = 0; for (let k = 1; k <= N; k++) if (annexFloorId(d.base, k) === id) f = k; if (!f) return null;
  const g0 = guardOf(map), objs = map?.objects || [], g = g0 && typeof HOME.footing === "function" ? HOME.footing(map, g0.x, g0.y) || g0 : g0; // (2026-12-23) a tile she can walk to, nearest the guardian
  if (f < N) { const st = objs.find((o) => o?.kind === "annexStair"); if (st) return { x: st.x, y: st.y, step: "stair", n: A.door + f, floor: f }; return g && !floorOpen(save, id) ? { x: g.x, y: g.y, step: "guardian", n: A.door + f, floor: f } : null; }
  if (floorOpen(save, id)) { const r = objs.find((o) => o?.kind === "apertureDoor"); return r ? { x: r.x, y: r.y, step: "rift", n: A.door + N + 1, floor: N } : null; }
  return g ? { x: g.x, y: g.y, step: d.boss ? "seal" : "guardian", n: A.door + N, floor: N, ...(d.boss ? { sealed: true } : {}) } : null;
}
// Where the spider walks her inside a relic's annex crossing (map.treasureAnnex, save.treasureAnnexes): the threshold (or the eye
// wall) while it sleeps, then each lamp not yet lit, in its order, then the relic on the dais. { x, y, step } or null.
export function annexStep(save, map, q) {
  const plan = map?.treasureAnnex, d = deepHome(q); if (!plan || plan.id !== annexHome(q)) return d ? deepStep(save, map, q, d) : null;
  const site = save?.treasureAnnexes?.sites?.[plan.id], stage = site?.stage || "sealed";
  const A = RELIC_HUNTER.series.annex, k = d ? d.floor + 1 : 0, of = A.lamp + (plan.lamps?.length || 0) + k; // (2026-12-22) its place in the route: `n` of `of` (the door outside is step 1); (2026-12-23) a Deep Annex's floors and starburst come first (`k`)
  const fl = d ? { floor: d.floor } : null;
  if (stage === "sealed") return plan.entry === "eye" ? { x: plan.door.x, y: plan.door.y, step: "wall", n: A.wall + k, of, ...fl } : { x: plan.threshold.x, y: plan.threshold.y, step: "threshold", n: A.threshold + k, of, ...fl };
  if (stage === "woken" && plan.lamps?.length) { const lit = new Set(site.lit || []); let best = null; for (const l of plan.lamps) if (!lit.has(l.id) && (!best || l.order < best.order)) best = l; if (best) return { x: best.x, y: best.y, step: "lamp", n: A.lamp + k + plan.lamps.filter((l) => l.order < best.order).length, of, ...fl }; }
  return { x: Number.isFinite(q.x) ? q.x : plan.altar.x, y: Number.isFinite(q.y) ? q.y : plan.altar.y, step: "altar", n: of, of, ...fl };
}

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
// The site fields a focus or lock may name besides the find records: a skin's Wardrobe cache and a reliquary won (`site` their key).
const SITE_FIELDS = f([RELIC_HUNTER.significant.skins, RELIC_HUNTER.significant.reliquary]);
// 2026-12-21: a hunt (or focus) on minor loot, saved before the spider ignored it (a chest, disturbed earth, a glint, a cache of
// marks or potions), is dropped: its class was treasure, or its object's id is a minor one's (RELIC_HUNTER.significant.minorIds).
export const minorLock = (l) => plain(l) && (l.cls === "treasure" || MINOR.has(l.kind) || (l.src === "object" && RELIC_HUNTER.significant.minorIds.some((p) => String(l.object || "").startsWith(p) || String(l.id || "").includes(`|${p}`))));
function normalLock(l) {
  if (!plain(l) || typeof l.id !== "string" || !l.id || l.id.length > 200 || !["object", "find"].includes(l.src) || minorLock(l)) return null;
  const out = { ...l, name: String(l.name || "a relic").slice(0, RELIC_SAVE.lockText), cls: RANK[l.cls] !== undefined ? l.cls : "relic" };
  if (l.src === "find") {
    if (typeof l.field !== "string" || !int(l.rx) || !int(l.ry)) return null;
    if (SITE_FIELDS.includes(l.field)) { if (typeof l.site !== "string" || !l.site || l.site.length > 200) return null; }
    else if (!recordsAll().some((r) => r.field === l.field)) return null;
    if (l.t !== undefined && !int(l.t)) return null;
  }
  else if (typeof l.area !== "string" || typeof l.object !== "string") return null;
  return out;
}
const idList = (v, max) => (Array.isArray(v) ? v.filter((q) => typeof q === "string" && q && q.length <= RELIC_HUNTER.focus.idText) : []).slice(-max);
// `from` (migrateSave's raw save): when it held no record, the fresh one merged in is not the journey's own.
// One-time spider gifts (Tim, 2026-12-23: "Top it up to level 6"). Each id is applied once per journey, on the first load that
// sees it: a journey whose spider is already owned then has its experience raised to at least `xp` (and is told once, `say`); a
// journey without the spider just records the id, so a gift never lands later. Additive at schema 14 (relicHunt.gifts, relicHunt.giftSay).
export const SPIDER_GIFTS = Object.freeze([
  Object.freeze({ id: "level6:1386", xp: 900, say: "The Relic Hunter has watched you long enough: it knows the way to a relic's very spot now (level 6)." }),
]);
export function takeGiftSay(save) { const R = save?.relicHunt; const t = R?.giftSay; if (t) delete R.giftSay; return t || ""; }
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
  // 2026-12-21 (additive): `focus` its one relic (a lock's shape; absent until chosen), `noted` the relics its nearby line told
  // (ids), `notedAt` play seconds of the last. Written only once there is something to keep.
  const sp = save.relicHunt.spider;
  { const R = save.relicHunt, given = Array.isArray(raw.gifts) ? raw.gifts.filter((g) => typeof g === "string" && g.length <= 40) : []; let say = typeof raw.giftSay === "string" ? raw.giftSay : "";
    for (const G of SPIDER_GIFTS) if (!given.includes(G.id)) { given.push(G.id); if (sp.owned && sp.xp < G.xp) { sp.xp = G.xp; sp.level = hunterLevel(G.xp); say = G.say; } }
    R.gifts = given; if (say) R.giftSay = say; else delete R.giftSay; }
  if (s.focus !== undefined) { const fo = normalLock(s.focus); if (fo) sp.focus = fo; else delete sp.focus; }
  if (s.noted !== undefined) { const n = idList(s.noted, RELIC_HUNTER.focus.nearby.kept); if (n.length) sp.noted = n; else delete sp.noted; }
  if (s.notedAt !== undefined) { const t = Number(s.notedAt); if (Number.isFinite(t) && t >= 0) sp.notedAt = t; else delete sp.notedAt; }
  // re-homing and the picker's charges (RELIC_LEADS.rehome, .pick): every journey opts in once (additive; unknown fields kept)
  const rh = plain(raw.rehome) ? raw.rehome : {};
  save.relicHunt.rehome = { ...rh, v: RELIC_LEADS.rehome.v, n: whole(rh.n), charges: Math.min(RELIC_LEADS.pick.charges, whole(rh.charges)) };
  // hunted skin caches (RELIC_LEADS.skins): every journey gets the source once; junk rows dropped, unknown fields kept
  const sk = plain(raw.skins) ? raw.skins : {}, K = RELIC_LEADS.skins;
  let finds = (Array.isArray(sk.finds) ? sk.finds : []).filter((q) => plain(q) && int(q.t) && q.t >= 0 && int(q.rx) && int(q.ry) && (q.state === "waiting" || q.state === "opened")).map((q) => ({ ...q }));
  finds = trimSkinHunts(finds, K.max);
  save.relicHunt.skins = { ...sk, v: K.v, n: Math.max(whole(sk.n), ...finds.map((q) => q.t + 1)), finds };
  // (2026-12-21, follow-up; additive, written only once there is something to keep) a Pentagon's relics, and the eye walls told
  if (plain(raw.pent)) { const pf = (Array.isArray(raw.pent.finds) ? raw.pent.finds : []).filter((q) => plain(q) && int(q.t) && q.t >= 0 && int(q.cx) && int(q.cy) && int(q.rx) && int(q.ry) && typeof q.base === "string" && (q.state === "waiting" || q.state === "opened")).map((q) => ({ ...q, ...(Array.isArray(q.gone) ? { gone: q.gone.filter(int).slice(0, 16) } : {}) }));
    save.relicHunt.pent = { ...raw.pent, v: RELIC_LEADS.pent.v, n: Math.max(whole(raw.pent.n), ...pf.map((q) => q.t + 1)), finds: keepPent(pf) }; }
  if (s.walls !== undefined) { const w = idList(s.walls, RELIC_HUNTER.eyeHint.kept); if (w.length) sp.walls = w; else delete sp.walls; }
  // (2026-12-27) the leads view (LEAD_VIEW; additive, written only once chosen): an unknown mode reads as "all", unknown fields kept
  if (raw.view !== undefined) { if (plain(raw.view)) save.relicHunt.view = { ...raw.view, leads: raw.view.leads === "unfound" ? "unfound" : "all" }; else delete save.relicHunt.view; }
  return save.relicHunt;
}
// A Pentagon's records kept: every waiting one, and the last `max` spent ones (a spent hall makes no new record: nothing unread).
const keepPent = (list) => { const done = list.filter((q) => q.state !== "waiting"), drop = new Set(done.slice(0, Math.max(0, done.length - RELIC_LEADS.pent.max))); return drop.size ? list.filter((q) => !drop.has(q)) : list; };
// Trims hunted skin caches past `max` (RELIC_LEADS.skins.max): the oldest opened first, then the oldest waiting. An opened cache an
// annex kept (its `home.in`) is never dropped: its annex's history names it (annexRelic), and without it the dais would fall back
// to an altar that pays (2026-12-21 review). Those are few (one a skin at most), so the list stays bounded.
export const keptSkinHunt = (q) => q?.state === "opened" && !!annexHome(q);
export function trimSkinHunts(finds, max) {
  if (finds.length <= max) return finds; let over = finds.length - max; const drop = new Set();
  for (const q of finds) { if (!over) break; if (q.state === "opened" && !keptSkinHunt(q)) { drop.add(q); over--; } }
  for (const q of finds) { if (!over) break; if (!drop.has(q) && !keptSkinHunt(q)) { drop.add(q); over--; } }
  return drop.size ? finds.filter((q) => !drop.has(q)) : finds;
}
const record = (save) => (plain(save?.relicHunt) && save.relicHunt.v === RELIC_SAVE.v && plain(save.relicHunt.spider) && plain(save.relicHunt.drought) && plain(save.relicHunt.leads) ? save.relicHunt : ensureRelicHunt(save));

// ---------------------------------------------------------------- the world finds (read only)
// Calls fn(rec, find, t) for every find record in the save (t: the tier, or -1 for a one-a-world find). No allocation per call
// beyond what fn does; bounded by the records (7 single, 7 × 40 tiers at most).
function eachFind(save, fn) {
  for (let i = 0; i < RELIC_RECORDS.length + EXTRA_RECORDS.length; i++) {
    const R = i < RELIC_RECORDS.length ? RELIC_RECORDS[i] : EXTRA_RECORDS[i - RELIC_RECORDS.length], rec = recOf(save, R); if (!plain(rec)) continue;
    if (R.tiered) { const list = listOf(rec, R); if (Array.isArray(list)) for (const q of list) if (plain(q) && fn(R, q, int(q.t) ? q.t : 0) === true) return; }
    else if (plain(oneOf(rec, R)) && (R.field !== "moonbeam" || rec.v === 1) && fn(R, oneOf(rec, R), -1) === true) return;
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
  if (!R.tiered) return plain(oneOf(rec, R)) && (field !== "moonbeam" || rec.v === 1) ? oneOf(rec, R) : null;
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
  unique: (site, way, d) => `The Relic Hunter's lens settles: ${site}, ${way}, about ${secs(d)} off. Something that is in the world once waits there.`,
  within: "in a dungeon", // (2026-12-22, Tim's words: "they should always be in dungeons")
  now: (way, d) => (d > 0 ? `${way}, about ${secs(d)} off` : "in this section"), // a live lead's way, as it stands now (relic-hunter-run.ts followLeads)
  skin: (site, way, d) => `The Relic Hunter's lens catches a glint of lacquer and dyed cloth: ${site}, ${way}, about ${secs(d)} off.`, // phase 2: a relic kept as a treasure annex's prize
  rehomed: (site, way, d) => `The Relic Hunter's lens wavers and settles somewhere new: ${site}, ${way}, about ${secs(d)} off.`,
  picked: (site, way, d) => d > 0 ? `The Relic Hunter takes up the hunt: ${site}, ${way}, about ${secs(d)} off.` : `The Relic Hunter takes up the hunt: ${site}, in this section.`,
  pickSame: "The Relic Hunter is already on that trail.",
  pickWait: (gauge) => `The Relic Hunter needs a full triangulation to take up a new hunt (${gauge}%).`,
  retarget: (site, way, d) => `The Relic Hunter turns from the old trail: ${site} is nearer, ${way}, about ${secs(d)} off.`,
  // the picker (2026-12-21, follow-up): a relic already laid on ground she has seen, beyond `reach`: it stays where it lies
  farRow: (d) => `already lies where the world laid it, about ${secs(d)} away`,
  farPick: (d) => `It already lies where the world laid it, about ${secs(d)} away: the Relic Hunter cannot draw it nearer.`,
  detail: (site, way, d) => d > 0 ? `${site} · ${way} · about ${secs(d)}` : site,
});

// ---------------------------------------------------------------- guidance by level (RELIC_GUIDE)
// (Tim, 2026-12-23) "When you first get the relic spider, it should just point you in the direction: the heading, and the range or
// distance. As you level it up, it gives you a location on the map: a range, larger at first, then smaller. Before full max level,
// it tells you when you're in the section that has the dungeon, and then you have to find the dungeon yourself... As you level up,
// it directs you to the dungeon. Before max level, once you're in the dungeon it tells you which floor and the general direction,
// or marks a larger area on the map in the dungeon where you might find it... When you fully level it up, it takes you directly to
// the exact spot." One row a level (RELIC_HUNTER.levels: the same six):
//   lead     how it leads in the open world: "heading" (it stands on a heading toward the middle of its area, `dirs` ways, and
//            never walks her a way; once she is inside the area it says so and climbs back to her shoulder), "section" (a heading
//            toward the relic's own section; standing in that section it says so, and leads no further), "door" (it walks her a
//            way to the relic's section and, there, to the crossing's door or the relic itself: releases 1346 to 1379)
//   dirs     the ways its heading and its words tell (4: north, east, south, west; 8; 16)
//   far      how it tells the distance: "band" (RELIC_GUIDE.bands), "sections" (about N sections)
//   area     the radius, in sections, of the area it knows the relic lies in (its middle a seeded step off the relic: `off`)
//   map      whether that area is marked on the Atlas (the relic lead's zone, leads.ts rumourZone)
//   inside   in the crossing that keeps the relic: "none" (it says the relic is in this dungeon, nothing more), "area" (it says
//            the floor and the general way, and marks `room` tiles round a seeded middle on the dungeon map), "exact" (its
//            route: the threshold or eye wall, the lamps in order, the dais; relic-hunter.ts annexStep)
//   up, can  the level-up line (what it can do now) and the Relic hunts card's line
// The marks are seeded by the journey, the relic and the level (`key`), so they never move while she hunts; the relic is always
// inside them (a step of at most `off` of the radius). Nothing here is saved.
export const RELIC_GUIDE = f({
  v: 1,
  levels: f([
    f({ lead: "heading", dirs: 4, far: "band", area: 6, map: false, inside: "none",
      up: "it points the way and says roughly how far.", can: "It points the way (north, east, south or west) and says roughly how far; it marks nothing on the map." }),
    f({ lead: "heading", dirs: 8, far: "band", area: 4, map: true, inside: "none",
      up: "it now marks a wide stretch of the Atlas where the relic lies, and points among eight ways.", can: "It points among eight ways and marks a wide stretch of the Atlas, about 4 sections round, where the relic lies." }),
    f({ lead: "heading", dirs: 16, far: "sections", area: 2, map: true, inside: "none",
      up: "it now marks a narrower stretch of the Atlas, says how many sections off, and points truer.", can: "It points within a few degrees, says how many sections off, and marks a narrower stretch of the Atlas, about 2 sections round." }),
    f({ lead: "section", dirs: 16, far: "sections", area: 1.5, map: true, inside: "none",
      up: "it now knows the relic's own section, and tells you when you stand in it.", can: "It points to the relic's own section and tells you when you stand in it; the dungeon there is yours to find." }),
    f({ lead: "door", dirs: 8, far: "sections", area: .5, map: true, inside: "area", room: 6,
      up: "it now walks you to the dungeon's door, and inside tells you the floor and marks where the relic lies.", can: "It walks you to the dungeon's door; inside, it tells you the floor and the way, and marks the stretch on your map where the relic lies." }),
    f({ lead: "door", dirs: 8, far: "sections", area: .5, map: true, inside: "exact",
      up: "it is fully grown: it takes you to the exact spot, door, threshold, lamps and dais.", can: "Fully grown: it walks you to the exact spot, through the dungeon's door, threshold and lamps to the dais." }),
  ]),
  off: .7, // the share of a mark's radius its middle may lie off the relic
  bands: f([f({ max: 2, word: "near" }), f({ max: 12, word: "a few sections off" }), f({ max: Infinity, word: "far off" })]), // sections (Chebyshev) to the area's middle
  heads: f({
    4: f(["east", "south", "west", "north"]),
    8: WAYS,
    16: f(["east", "east-south-east", "south-east", "south-south-east", "south", "south-south-west", "south-west", "west-south-west", "west", "west-north-west", "north-west", "north-north-west", "north", "north-north-east", "north-east", "east-north-east"]),
  }),
  close: "close by", // a heading level at the area's own middle section
  key: "relic-guide:v1",
  words: f({
    area: (r) => `The Relic Hunter turns a slow circle at your feet: the relic lies somewhere round here${r >= 1 ? `, within about ${r} section${r === 1 ? "" : "s"}` : ""}. Search the land.`,
    section: "The Relic Hunter goes still: the relic is in this section. Find the dungeon.",
    sectionOpen: "The Relic Hunter goes still: the relic is in this section. Search the ground.",
    dungeon: "The Relic Hunter taps the stone: the relic is somewhere in this dungeon.",
    floor: (way) => `The Relic Hunter sets its legs: the relic is on this floor, to the ${way}. It marks the stretch on your map.`,
    floorOther: "The Relic Hunter tugs back the way you came: the relic lies on this dungeon's first floor.",
    deepFloor: (floor, way) => `The Relic Hunter leans to the ${way}: the relic lies below, off floor ${floor} of this dungeon. That way leads on.`, // (2026-12-23) a Starfield Deep Annex's floors, before the exact route
    room: "The Relic Hunter slows: the relic is close, somewhere in the stretch it marked. Find the way in.",
  }),
});
// The guide row of a level (1 to 6), and of the spider in a save.
export const guideOf = (level) => RELIC_GUIDE.levels[Math.max(0, Math.min(RELIC_GUIDE.levels.length - 1, (Math.floor(Number(level)) || 1) - 1))];
export const guideFor = (save) => guideOf(save?.relicHunt?.spider?.level);
export const guideExact = (G) => G.inside === "exact";
// The heading word of an offset (y grows southward), at `dirs` ways.
export function guideWay(dirs, dx, dy) {
  if (dirs === 8) return wayWords(dx, dy); if (!dx && !dy) return "here";
  const H = RELIC_GUIDE.heads[dirs] || RELIC_GUIDE.heads[8], n = H.length, k = ((Math.round(Math.atan2(dy, dx) / ((2 * Math.PI) / n)) % n) + n) % n; return H[k];
}
// The angle of that heading (radians), snapped to `dirs` ways.
const snapAngle = (dirs, dx, dy) => { const s = (2 * Math.PI) / Math.max(1, dirs); return Math.round(Math.atan2(dy, dx) / s) * s; };
// The way and distance at a level (`d` sections, Chebyshev): "east, about 4 sections off" (L3 to L6, the words releases before 1384
// used), "north, a few sections off" (L1, L2), and at the area's own middle "in this section" (L4 on) or "close by".
export function guideNow(G, dx, dy) {
  const d = cheb(dx, dy); if (!(d > 0)) return G.lead === "heading" ? RELIC_GUIDE.close : "in this section"; // (an object of this area: no section offset)
  const way = guideWay(G.dirs, dx, dy); if (G.far !== "band") return RELIC_WORDS.now(way, d);
  return `${way}, ${RELIC_GUIDE.bands.find((b) => d <= b.max).word}`;
}
// The words a lead's text carries for its way (every level's form), for rewriting them as she moves or the spider grows.
const HEAD_ALL = [...new Set([...RELIC_GUIDE.heads[16], ...WAYS])].sort((a, b) => b.length - a.length).join("|");
export const GUIDE_WAY_TEXT = new RegExp(`\\b(?:${HEAD_ALL}), (?:about \\d+ sections? off|${RELIC_GUIDE.bands.map((b) => b.word).join("|")})|\\bin this section|\\b${RELIC_GUIDE.close}`);
// Where it aims for a relic `id` whose record lies in section (qrx, qry), at a level: { rx, ry, r } (sections; the area's middle
// section and radius). The middle is a seeded step off the relic of at most `off` of the radius (Euclidean, as the Atlas draws a
// zone: atlas-view.ts zoneSections), so the relic's own section is always inside. Same answer for the same journey, relic and level.
export function guideArea(save, id, qrx, qry, G, level = 0, out = { rx: 0, ry: 0, r: 0 }) {
  const r = Math.max(.5, Number(G.area) || 0), m = r * RELIC_GUIDE.off, n = Math.floor(m), lv = level || RELIC_GUIDE.levels.indexOf(G) + 1; out.r = r; out.rx = qrx; out.ry = qry; if (n < 1) return out;
  let count = 0;
  for (let y = -n; y <= n; y++) for (let x = -n; x <= n; x++) if (x * x + y * y <= m * m) count++;
  let k = hashSeed(`${save?.seed}:${RELIC_GUIDE.key}:${id}:${lv}`) % Math.max(1, count);
  for (let y = -n; y <= n; y++) for (let x = -n; x <= n; x++) if (x * x + y * y <= m * m && k-- === 0) { out.rx = qrx + x; out.ry = qry + y; return out; }
  return out;
}
// The relic lead's Atlas zone at the spider's level (leads.ts rumourZone): null when the level marks nothing, else { rx, ry, r, site }.
// `id`: the relic's focus id (find:<field>:<t>, or reliquary:<site>).
// `chosen` (a hunt she chose in Relic hunts, which the compass follows): a level that marks nothing still gives its own wide area.
export function guideZone(save, id, qrx, qry, chosen = false) {
  const G = guideFor(save); if (!G.map && !chosen) return null; const a = guideArea(save, id, qrx, qry, G); return { rx: a.rx, ry: a.ry, r: a.r, site: true };
}
// The focus id a relic lead names (as relic-hunter-run.ts leadLock makes it).
export const leadFocusId = (r) => (r?.cause === "reliquary" ? `${RELIC_HUNTER.significant.reliquary}:${r.site}` : `find:${r?.field}:${Number.isInteger(r?.t) ? r.t : -1}`);
// The way and distance to a relic, as the spider at its level can tell it, from her section (rx, ry): "north, a few sections off".
export function guideWords(save, id, qrx, qry, rx, ry) {
  const G = guideFor(save); if (G.lead === "door") return RELIC_WORDS.now(wayWords(qrx - rx, qry - ry), cheb(qrx - rx, qry - ry));
  const a = G.lead === "section" ? { rx: qrx, ry: qry } : guideArea(save, id, qrx, qry, G); return guideNow(G, a.rx - rx, a.ry - ry);
}
// A text with a way in it ("..., east, about 7 sections off.") told as the spider at its level can tell it.
export const guideText = (save, text, id, qrx, qry, rx, ry) => (typeof text === "string" ? text.replace(GUIDE_WAY_TEXT, guideWords(save, id, qrx, qry, rx, ry)) : text);
// A lead's short detail ("a driver's post · east · about 7 sections") at the spider's level.
export function guideDetail(save, site, id, qrx, qry, rx, ry) {
  const G = guideFor(save); if (G.lead === "door") return RELIC_WORDS.detail(site, wayWords(qrx - rx, qry - ry), cheb(qrx - rx, qry - ry));
  const now = guideWords(save, id, qrx, qry, rx, ry); return now === RELIC_GUIDE.close || now === "in this section" ? `${site} · ${now}` : `${site} · ${now.replace(", ", " · ")}`;
}
// ---------------------------------------------------------------- the hunt in one place (RELIC_HUNT)
// (Tim, 2026-12-23) "The spider, the hunt and the compass point at different things... I don't know what I'm actively hunting." Journal
// → Quests → Relic hunts opens on one card: what the spider follows now, its step, its way at the spider's level and why; the
// compass's choice in one line under it. Each relic row has one button, Hunt: the spider's focus and the compass both (a quest may
// take the compass back later; Hunt on the hunted row brings it back, free). "Talk to the spider" opens the long-running chat, whose
// own memory understands "what are you hunting?" and "hunt <a relic>" (relic-hunter-run.ts relicTalk), offline and without a key.
export const RELIC_HUNT = f({
  title: "Now hunting",
  none: "The spider is hunting nothing now. Choose a relic below, or explore: a full gauge gives it a lead.",
  why: f({ pick: "you chose it", lead: "the nearest lead", series: "the next step of its line", auto: "the spider's own sense", lock: "you chose it" }),
  whyLine: (why) => `Why: ${why}.`,
  compass: (what) => `Compass: following ${what}`,
  compassRelic: "the hunt",
  compassNone: "Compass: free (nothing chosen)",
  compassPick: "an objective on the Atlas",
  compassQuest: "a quest",
  hunt: "Hunt", hunting: "Hunting", back: "Hunting · compass back",
  restored: "The compass turns back to the hunt.",
  talk: "Talk to the spider",
  talkNote: "It answers from its own memory, offline and free: ask \"what are you hunting?\" or \"hunt the hermit's shrine\". For anything else it can consult the star charts (a key in Options → Brass spider, and a connection).",
  inDungeon: "in this dungeon",
  other: "Also told", // a live lead that is not the hunt (its row's Hunt takes it up)
  // the chat's own memory (hunter-chat.ts: before the rules layer)
  ask: f({
    what: /\b(?:what|which)\b[^?]*\b(?:hunt(?:ing)?|follow(?:ing)?|track(?:ing)?|after|chasing|pointing)\b|^(?:where are you (?:taking|leading) me)/i,
    hunt: /^(?:please\s+)?(?:let'?s\s+)?(hunt(?:\s+for)?|track|seek|chase|go after|lead me to|take me to)\s+(.+?)[.!?]*$/i, // a verb other than "hunt" with no relic matched goes on to the rules layer
    nearest: /\b(?:nearest|closest|next)\b/i,
  }),
  said: f({
    what: (name, where, why) => `I am hunting ${name}: ${where}. ${why.charAt(0).toUpperCase()}${why.slice(1)}.`,
    none: "I am hunting nothing just now. Name a relic and I will take it up, or explore and I will find a lead.",
    unknown: "I know of no relic like that waiting for us. Ask me what I am hunting, or name one from Relic hunts.",
    min: 4, // a word of a row's name this long or longer counts toward a match
  }),
});
// The stretch of a crossing's floor it marks at "area" (tiles): a seeded middle off the relic's tile (x, y), at most `off` of
// `room` from it, kept on the map (W × H). Into `out`; the relic's tile always lies within `r` of the middle.
export function guideRoom(save, id, x, y, W, H, G, out = { x: 0, y: 0, r: 0 }) {
  const r = Number(G.room) || 0, m = r * RELIC_GUIDE.off, n = Math.floor(m), lv = RELIC_GUIDE.levels.indexOf(G) + 1; out.r = r; out.x = x; out.y = y; let count = 0;
  for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) if (i * i + j * j <= m * m) count++;
  let k = hashSeed(`${save?.seed}:${RELIC_GUIDE.key}:room:${id}:${lv}`) % Math.max(1, count);
  for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) if (i * i + j * j <= m * m && k-- === 0) { out.x = Math.max(0, Math.min(W - 1, x + i)); out.y = Math.max(0, Math.min(H - 1, y + j)); return out; }
  return out;
}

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
// `reach` (re-homing, RELIC_LEADS.rehome): the unique lead names only a find within that many sections (null otherwise: the caller
// re-homes one, or the gauge lays a region cache), and a tracker passes over a find farther than that which was already laid
// (one never laid it may name: the caller re-homes it round her).
export function relicLeadDue(save, rx, ry, tier = 0, live = false, here = "", { drought = true, unique = false, reach = 0 } = {}) {
  const R = record(save); if (!R || live) return null;
  const n = exploredCount(save), gapped = n - R.leads.at < RELIC_LEADS.gap; // 2026-12-21: only the drought waits for the gap
  let best = null, bd = Infinity;
  if (unique) { // the gauge's lead: the nearest once-a-world find still waiting, at any distance (RELIC_LEADS.unique)
    eachFind(save, (Rr, q) => { if (Rr.tiered || RELIC_LEADS.unique.skip.includes(Rr.field) || !waiting(q)) return; const d = cheb(q.rx - rx, q.ry - ry), k = preferKey(save, Rr.field) + d; if (k < bd) { bd = k; best = { cause: "unique", R: Rr, q, t: -1, d }; } }); // RELIC_PREFER: a relic never found first
    if (!best || (reach > 0 && best.d > reach)) return null;
    const { R: Rr, q, d } = best, way = wayWords(q.rx - rx, q.ry - ry), site = annexHome(q) ? `${Rr.site} ${RELIC_WORDS.within}` : Rr.site;
    const fid = `find:${Rr.field}:-1`; // (2026-12-23) its way told as the spider at its level can tell it (RELIC_GUIDE)
    return { id: `relic:${Rr.field}:w`, kind: "relic", cause: "unique", field: Rr.field, text: guideText(save, RELIC_WORDS.unique(site, way, d), fid, q.rx, q.ry, rx, ry), detail: guideDetail(save, site, fid, q.rx, q.ry, rx, ry), rx: q.rx, ry: q.ry, name: RELIC_LEADS.name };
  }
  // tracker (a): an Infinite tier passed whose own finds still wait (the lowest tier first, then the nearest)
  eachFind(save, (Rr, q, t) => {
    if (!Rr.tiered || Rr.noLead || !waiting(q)) return;
    // (2026-12-24, sky-hammer.ts TIER_KEEP) one waiting copy a relic: the kept copy stands for the tiers it replaced, so a copy retired
    // `tierBehind` tiers ago makes it a tracker's target
    if (t > tier - RELIC_LEADS.tierBehind && !(listOf(recOf(save, Rr), Rr) || []).some((o) => o?.state === "retired" && o.by === t && int(o.t) && o.t <= tier - RELIC_LEADS.tierBehind)) return;
    const d = cheb(q.rx - rx, q.ry - ry); if (reach > 0 && d > reach && laidFind(q)) return; const key = t * 1e4 + preferKey(save, Rr.field) + d; if (key < bd) { bd = key; best = { cause: "tier", R: Rr, q, t, d }; }
  });
  // tracker (b): a reliquary won and left unopened in another place
  if (!best) { const sites = save?.feats?.reliquary?.sites; if (plain(sites)) for (const k of Object.keys(sites).sort()) { const r = sites[k]; if (r?.state !== "waiting" || r.area === here) continue; const at = areaSection(r.area), d = at ? cheb(at.rx - rx, at.ry - ry) : 0; if (d < bd) { bd = d; best = { cause: "reliquary", site: k, at, d }; } } }
  // drought: the nearest world find still waiting within the radius
  if (!best && drought && !gapped && n - R.drought.mark >= RELIC_LEADS.drought) eachFind(save, (Rr, q, t) => {
    if (Rr.noLead || !waiting(q)) return; const d = cheb(q.rx - rx, q.ry - ry); if (d > RELIC_LEADS.radius) return;
    const key = preferKey(save, Rr.field, 1e3) + d * 1e3 + (Rr.tiered ? t : 0); if (key < bd) { bd = key; best = { cause: "drought", R: Rr, q, t, d }; }
  });
  if (!best) return null;
  if (best.cause === "reliquary") {
    const way = best.at ? wayWords(best.at.rx - rx, best.at.ry - ry) : "", d = best.at ? best.d : 0;
    const fid = `${RELIC_HUNTER.significant.reliquary}:${best.site}`, gt = (t) => (best.at ? guideText(save, t, fid, best.at.rx, best.at.ry, rx, ry) : t);
    return { id: `relic:reliquary:${best.site}`, kind: "relic", cause: "reliquary", site: best.site, text: gt(RELIC_WORDS.reliquary(way, d)), detail: best.at && d > 0 ? guideDetail(save, "a reliquary", fid, best.at.rx, best.at.ry, rx, ry) : RELIC_WORDS.detail("a reliquary", way, d), ...(best.at ? { rx: best.at.rx, ry: best.at.ry } : {}), name: RELIC_LEADS.name };
  }
  const { R: Rr, q, t, d } = best, way = wayWords(q.rx - rx, q.ry - ry), site = annexHome(q) ? `${Rr.site} ${RELIC_WORDS.within}` : Rr.site; // (2026-12-21) a tier's find kept in a crossing says so
  const fid = `find:${Rr.field}:${Rr.tiered ? t : -1}`;
  return { id: `relic:${Rr.field}:${Rr.tiered ? t : "w"}`, kind: "relic", cause: best.cause, field: Rr.field, ...(Rr.tiered ? { t } : {}), text: guideText(save, best.cause === "tier" ? RELIC_WORDS.tier(site, way, d) : RELIC_WORDS.drought(site, way, d), fid, q.rx, q.ry, rx, ry), detail: guideDetail(save, site, fid, q.rx, q.ry, rx, ry), rx: q.rx, ry: q.ry, name: RELIC_LEADS.name };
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
  const pool = []; for (let i = 0; i < RELIC_HUNTER.cap + 2; i++) pool.push({ id: "", src: "", o: null, cls: "", x: 0, y: 0, field: "", t: -1, site: "", rx: 0, ry: 0, name: "", alive: false, near: false });
  return { pool, n: 0, seenFinds: [], map: null, objLen: -1, glints: null, area: "", timer: 0, target: null, seen: [], seenArea: "", noticeAt: -1e9, side: { rel: 0, side: "ahead", ux: 0, uy: -1 }, band: 0, strength: 0,
    mode: "perch", x: 0, y: 0, hop: 0, phase: 0, glow: 0, face: 1, moving: 0, offer: null, localId: "", near: null, nearD: 0 };
}
export const objectHolds = (o) => !!o && Array.isArray(o.actions) && o.actions.some((a) => RELIC_HUNTER.verbs.includes(a)) && !RELIC_HUNTER.done.includes(o.state);
function put(S, src, id, o, cls, x, y, name) { if (S.n >= RELIC_HUNTER.cap) return null; const e = S.pool[S.n++]; e.id = id; e.src = src; e.o = o; e.cls = cls; e.x = x; e.y = y; e.name = name; e.field = ""; e.t = -1; e.site = ""; e.rx = 0; e.ry = 0; e.alive = true; e.near = false; e.hide = false; return e; }
// Refills the pool from the loaded area: its significant relics (RELIC_HUNTER.significant), relic class first, then unique. Minor
// loot (chests, disturbed earth, a wall's dig glints, caches of marks and potions) is never taken in. `areaKey`: the area's state
// id (object ids are only unique within it). Returns how many.
export function gatherRelicSites(S, map, areaKey) {
  S.n = 0; S.map = map; S.objLen = map?.objects?.length ?? -1; S.glints = map?.wallGlints || null; S.area = areaKey;
  const objs = Array.isArray(map?.objects) ? map.objects : [];
  for (let pass = 0; pass < 2; pass++) for (const o of objs) {
    const cls = significantKind(o?.kind) ? CLASS_OF.get(o.kind) : null; if (!cls || RANK[cls] !== pass || !objectHolds(o) || !Number.isFinite(o.x) || !Number.isFinite(o.y)) continue;
    if (!put(S, "object", `${areaKey}|${o.id}`, o, cls, o.x, o.y, o.name || "a relic")) return S.n;
  }
  return S.n;
}
// Whether a pooled entry still holds something.
function entryAlive(S, e, map) {
  if (e.src === "object") return objectHolds(e.o) && (map?.objects?.length === S.objLen ? true : map.objects.includes(e.o));
  return false;
}

// ---------------------------------------------------------------- the focus: one relic, kept (RELIC_HUNTER.focus)
// The site a focus (or a find lock) names: its record while it waits, else null. A skin's cache is save.wayfarer.cosmetics.caches
// [site] (an open-world one, "world:rx,ry"); a reliquary is save.feats.reliquary.sites[site]; anything else a find record.
const SIG = RELIC_HUNTER.significant;
function siteRecord(save, L) {
  if (L?.src !== "find") return null;
  if (L.field === SIG.skins) { const r = save?.wayfarer?.cosmetics?.caches?.[L.site]; return plain(r) && r.state === "waiting" ? r : null; }
  if (L.field === SIG.reliquary) { const r = save?.feats?.reliquary?.sites?.[L.site]; return plain(r) && r.state === "waiting" ? r : null; }
  const q = findRecord(save, L.field, int(L.t) ? L.t : -1); return waiting(q) ? q : null;
}
// Whether a focus's relic was taken (opened, not moved on or gone).
function siteTaken(save, L) {
  if (L?.src !== "find") return false;
  if (L.field === SIG.skins) return save?.wayfarer?.cosmetics?.caches?.[L.site]?.state === "opened";
  if (L.field === SIG.reliquary) return save?.feats?.reliquary?.sites?.[L.site]?.state === "opened";
  return findRecord(save, L.field, int(L.t) ? L.t : -1)?.state === "opened";
}
const SKIN_SITE = /^world:(-?\d+),(-?\d+)$/;
// Calls fn(field, t, site, rx, ry, x, y, name, cls) for every significant relic she can take now that a record places: each find
// waiting, each skin's open-world cache waiting, each reliquary won and left. Bounded by the records. fn returning true stops it.
export function eachSite(save, fn) {
  let stop = false;
  eachFind(save, (R, q, t) => { if (!waiting(q)) return; const inside = !!annexHome(q); if (fn(R.field, R.tiered ? t : -1, "", q.rx, q.ry, !inside && Number.isFinite(q.x) ? q.x : NaN, !inside && Number.isFinite(q.y) ? q.y : NaN, inside ? `${R.site} ${RELIC_WORDS.within}` : R.site, "relic") === true) return (stop = true); });
  if (stop) return;
  const caches = save?.wayfarer?.cosmetics?.caches; if (plain(caches)) for (const k in caches) { const r = caches[k], m = r?.state === "waiting" ? SKIN_SITE.exec(k) : null; if (m && fn(SIG.skins, -1, k, Number(m[1]), Number(m[2]), Number.isFinite(r.x) ? r.x : NaN, Number.isFinite(r.y) ? r.y : NaN, "a Wardrobe cache", "unique") === true) return; }
  const sites = save?.feats?.reliquary?.sites; if (plain(sites)) for (const k in sites) { const r = sites[k]; if (r?.state !== "waiting") continue; const at = areaSection(r.area); if (at && fn(SIG.reliquary, -1, k, at.rx, at.ry, NaN, NaN, "a reliquary", "relic") === true) return; }
}
const siteId = (field, t, site) => (site ? `${field}:${site}` : `find:${field}:${t}`);
const siteLock = (field, t, site, rx, ry, name, cls) => ({ id: siteId(field, t, site), src: "find", field, ...(t >= 0 ? { t } : {}), ...(site ? { site } : {}), rx, ry, name: String(name).slice(0, RELIC_SAVE.lockText), cls });
// Its distance key from her (section, then tile), for the choice. (x, y) NaN: the section's middle.
const placeKey = (rx, ry, x, y, crx, cry, px, py, W) => cheb(rx - crx, ry - cry) * 1e6 + Math.hypot((rx - crx) * W + (Number.isFinite(x) ? x : W / 2) - px, (ry - cry) * W + (Number.isFinite(y) ? y : W / 2) - py);
// Chooses the focus when it has none: the first of `prefer` (places { rx, ry }: her compass pin, then the live leads nearest
// first) where a relic waits, else the nearest relic waiting anywhere: a record's site, or (in the open world, `S` the senses
// with the loaded area's pool, `areaKey` its id) a significant object of this section that no record places. Returns a
// lock-shaped record (never saved here) or null. Not in the open world, sites are ranked by section alone.
// `reach` (sections, 0: any): the nearest relic waiting anywhere is taken only within it (RELIC_HUNTER.focus.reach), so a Wayfarer
// far out is not led back toward the Refuge by a relic nothing named; a place in `prefer` (a pin, a lead) is always taken.
export function chooseFocus(save, crx, cry, px = 16, py = 16, W = 32, prefer = null, S = null, areaKey = "", open = true, skip = null, reach = 0, blocked = null) {
  if (Array.isArray(prefer)) for (const p of prefer) {
    let got = null; eachSite(save, (field, t, site, rx, ry, x, y, name, cls) => { if (rx === p.rx && ry === p.ry && !(blocked && blocked(siteId(field, t, site)))) { got = siteLock(field, t, site, rx, ry, name, cls); return true; } });
    if (got) return got;
  }
  let best = null, bk = Infinity;
  eachSite(save, (field, t, site, rx, ry, x, y, name, cls) => { if (skip?.includes(field) || (reach > 0 && cheb(rx - crx, ry - cry) > reach) || (blocked && blocked(siteId(field, t, site)))) return; const k = preferKey(save, field, open ? 1e6 : 1) + (open ? placeKey(rx, ry, x, y, crx, cry, px, py, W) : cheb(rx - crx, ry - cry)); if (k < bk) { bk = k; best = siteLock(field, t, site, rx, ry, name, cls); } });
  if (open && S) for (let i = 0; i < S.n; i++) { const e = S.pool[i]; if (!e.alive || e.hide) continue; const k = Math.hypot(e.x - px, e.y - py); if (k < bk) { bk = k; best = lockFor(e, areaKey); } } // a site's own object stands where its record says: the record (found first) is kept
  return best;
}
// RELIC_PREFER (Tim, 2026-12-24: "I want to get the rest of my weapons... that's actually what I'm interested in"): a relic kind never
// found outranks a copy of one already found (an upgrade) within `slack` sections a rank; sites that are no relic kind (caches,
// skins, reliquaries) sit between. The spider's own choice (chooseFocus), the gauge's unique lead, the tracker and the drought read it
// (and relic-hunter-run.ts relicPickList orders the Hunt list by it).
// `slack`: each rank is worth this many sections of distance, so a never-found relic is taken over a found one's copy up to that
// much farther away (not across the whole world: a far one is the gauge's and the picker's to name).
// RELIC_UNREACH (2026-12-24, Tim: "it's just pointing me to a whole bunch of different directions"; the acceptance walk FOLLOW-B at
// 15,16 waited for good below a castle's stair to the Injector's cart): a focus the spider took itself (`by` "auto", "lead" or "series":
// anything but a hunt she chose, and not a relic her compass is pinned on; a lead itself stays in the Journal) that it has found no walkable way to for `after` seconds in the open world is passed over for `keep` seconds, and the
// next relic in RELIC_PREFER's order is taken; at most `most` are remembered (the oldest forgotten first), so a re-pick looks past a
// handful at most. Runtime only (S.unreach: id → the clock it is forgotten at): a reload tries again. (2026-12-24) Inside a crossing
// the same holds for the area's own relic it holds where its focus cannot be followed (senseRelic's S.localId, no hunt locked).
// A hunt she chose, a lead's
// The spider keeps pointing the way to a hunt she chose, as before.
export const RELIC_UNREACH = f({ version: 1, after: 1.5, ease: .25, stuck: 12, keep: 900, most: 8 }); // `ease`: a second with a way takes back a quarter second
export const unreachable = (S, id) => !!S?.unreach && Number(S.unreach[id]) > (Number(S.clock) || 0);
export function markUnreachable(S, id) {
  const U = (S.unreach ||= {}), now = Number(S.clock) || 0, ids = Object.keys(U);
  for (const k of ids) if (!(U[k] > now)) delete U[k];
  const left = Object.keys(U); if (left.length >= RELIC_UNREACH.most) delete U[left.sort((a, b) => U[a] - U[b])[0]];
  U[id] = now + RELIC_UNREACH.keep;
}
export const RELIC_PREFER = f({ version: 1, rank: f({ never: 0, other: 1, found: 2 }), slack: 4 });
export function preferKey(save, field, unit = 1) { const got = huntFieldFound(save, field), P = RELIC_PREFER; return (got === null ? P.rank.other : got ? P.rank.found : P.rank.never) * P.slack * unit; }
// THE LEADS VIEW (Tim, 2026-12-27: "so many of them are just an upgraded version of a weapon I already have... a toggle, a view
// thing"). "all" (the default) shows every relic lead as before; "unfound" hides the repeats: a lead, a hunt row, a spider target or
// a compass pin whose relic kind this journey has already found (relic-trade.ts huntFieldFound true: its `unlocked` flag), so it
// could only give an upgrade copy. Kinds never found, and sites that are no relic kind (a region cache, a skin's Wardrobe cache, a
// reliquary, a Pentagon's relics: huntFieldFound null), always show. A pure view: nothing is generated, told, banked, re-homed or
// dropped differently; only what is shown, said and pointed at. Turning it back to "all" shows everything that stood.
// `kinds`: the object kinds of the tiered finds' sites (the only finds a found kind can lay again), so the spider can pass over a
// laid copy in the area it stands in. Saved as save.relicHunt.view { leads } (additive at schema 14; absent means "all").
export const LEAD_VIEW = f({ v: 1, modes: f(["all", "unfound"]), def: "all",
  label: "Relic leads", names: f({ all: "All", unfound: "Unfound only" }),
  note: "Unfound only hides leads and hunts for relics you have already found (their upgrade copies). They still wait; switch back to All to see them.",
  hidden: (n) => `${n} upgrade hunt${n === 1 ? "" : "s"} hidden (Unfound only).`, catalogue: "Upgrade copies hidden (Unfound only).",
  kinds: f({ fallenStar: "skyHammer", stormCairn: "stormWinder", hermitShrine: "asceticHeaddress", sentinelHarness: "sentinelRig", zipCache: "zipcaster", titanPlinth: "atlasStone", stormBell: "cloudfront" }) });
export const leadView = (save) => (save?.relicHunt?.view?.leads === "unfound" ? "unfound" : "all");
export const unfoundOnly = (save) => leadView(save) === "unfound";
// Sets the view ("all" or "unfound"); returns the view now. Writes only save.relicHunt.view.
export function setLeadView(save, mode) {
  const R = record(save); if (!R) return "all"; const m = LEAD_VIEW.modes.includes(mode) ? mode : LEAD_VIEW.def;
  R.view = { ...(plain(R.view) ? R.view : {}), leads: m }; return m;
}
// Whether a relic field is a kind this journey has found (its leads can only give an upgrade copy).
export const repeatField = (save, field) => typeof field === "string" && !!field && huntFieldFound(save, field) === true;
// Whether a rumour is a relic lead for a found kind (a reliquary's lead names no kind).
export const repeatLead = (save, r) => r?.kind === "relic" && r.cause !== "reliquary" && repeatField(save, r.field);
// Whether the view hides this rumour now.
export const leadHidden = (save, r) => unfoundOnly(save) && repeatLead(save, r);
// Whether a lock-shaped record (a focus, a hunt, a live lead's lock), a site id ("find:<field>:<t>") or a pooled area object names a
// found kind's copy.
const SITE_FIELD = /^find:([^:]+):/;
export const repeatSiteId = (save, id) => { const m = SITE_FIELD.exec(String(id || "")); return !!m && repeatField(save, m[1]); };
export function repeatLock(save, L) {
  if (!plain(L)) return false;
  if (L.src === "object") return Object.hasOwn(LEAD_VIEW.kinds, L.kind) && repeatField(save, LEAD_VIEW.kinds[L.kind]);
  return L.field !== SIG.reliquary && L.field !== SIG.skins && repeatField(save, L.field);
}
// The pooled area objects of a found kind's copy are hidden from the spider while the view is "unfound" (no allocation).
function repeatHide(S, save) {
  for (let i = 0; i < S.n; i++) { const e = S.pool[i], k = e.o?.kind; if (e.src === "object" && k && Object.hasOwn(LEAD_VIEW.kinds, k) && repeatField(save, LEAD_VIEW.kinds[k])) e.hide = true; }
}
// Sets the focus (a lead told, a hunt chosen): `L` lock-shaped. Returns the focus kept, or null.
export function setFocus(save, L) { const s = record(save)?.spider; if (!s) return null; const fo = normalLock(L); if (fo) s.focus = fo; else delete s.focus; return fo; }
// How a record's find is spoken of (RELIC_RECORDS' and registered sites), or null.
export const siteName = (field) => recordsAll().find((r) => r.field === field)?.site || null;
export const focusOf = (save) => record(save)?.spider?.focus || null;

// One look. `game`-free: the caller passes the save, the map, the area kind and key, the Wayfarer's section and place, her
// facing and the level's stats, and `prefer` (the places a new focus is looked for first: chooseFocus). Its target: the hunt she
// locked; else its focus (kept until taken, followed when it moves on; chosen when it has none); else, in an area the focus
// cannot be followed in (a crossing, a Pentagon's halls), the nearest significant relic of the area, held until taken.
// Fills S.target, S.side, S.band, S.strength, S.dist, and S.near / S.nearD (the nearest other relic she could take within the
// nearby rule's reach, for the quiet line; null when none). Returns { found: [entries found by her since the last look],
// entered: [the target newly in range: told once], taken: the focus or find lock whose relic was just taken (or null), turned:
// the focus just chosen (or null) }; the two lists are reused.
const R0 = { found: null, entered: null, taken: null, turned: null, series: false, stepped: false, tierWait: null };
const SERIES = RELIC_HUNTER.series;
// (2026-12-22, Tim: "not in labyrinths or archaeologies or Pentagons... too hard to figure out") the spider never takes up a
// Pentagon's own relics by itself; they stay in the picker for her to choose
const AUTO_SKIP = Object.freeze([RELIC_LEADS.pent.field]);
// (2026-12-22) The next step of a line once `L` (a focus whose relic was just taken) is done: its partner's record while it waits
// (RELIC_HUNTER.series.chain), as a lock-shaped record, or null.
// A tier find (RELIC_HUNTER.series.tiers) goes on to the next tier's find of its kind: { wait, field, t } when that tier is past
// `tier` (her Aperture tier now), so the focus is left free.
function seriesNext(save, L, tier = -1) {
  if (SERIES.tiers.includes(L?.field) && int(L.t) && L.t >= 0) {
    if (unfoundOnly(save) && repeatField(save, L.field)) return null; // LEAD_VIEW "unfound": the next tier's copy is an upgrade, not followed
    const t = L.t + 1; if (int(tier) && tier >= 0 && t > tier) return { wait: true, field: L.field, t };
    const q = findRecord(save, L.field, t); return waiting(q) ? siteLock(L.field, t, "", q.rx, q.ry, siteName(L.field) || "a relic", "relic") : null;
  }
  const nf = Object.hasOwn(SERIES.chain, L?.field) ? SERIES.chain[L.field] : null, q = nf ? findRecord(save, nf, -1) : null;
  return waiting(q) ? siteLock(nf, -1, "", q.rx, q.ry, siteName(nf) || "a relic", "relic") : null;
}
// A relic's place in its line, read from the save alone (the picker's row): { n, of } or null. A partner of a chain: 2 once the
// other is taken; a relic kept in a treasure annex: the door until the annex wakes, then its lamps (no total known outside).
function annexPart(save, q) {
  const id = annexHome(q), G = guideFor(save); if (!id || G.inside === "none") return null; const site = save?.treasureAnnexes?.sites?.[id], d = deepHome(q); // (2026-12-23) the steps the spider can tell at its level: none below the door, the door alone before the exact route
  if (d) return guideExact(G) ? deepPart(save, q, d, site) : { n: SERIES.annex.door, of: 0, text: SERIES.words(SERIES.annex.door, 0) }; // a Deep Annex relic: its floors and side level at the exact route only
  const n = site?.stage === "woken" && guideExact(G) ? SERIES.annex.lamp + (Array.isArray(site.lit) ? site.lit.length : 0) : SERIES.annex.door; return { n, of: 0, text: SERIES.words(n, 0) }; // (the row's name says "in a dungeon")
}
// (2026-12-23) A Deep Annex relic's step from the save alone: the first floor not yet cleared on the way down (its stair), the
// relic's floor (its guardian, `sealed` for a lair beast's), its starburst, then the annex's own steps. { n, of: 0, floor, step, text }.
function deepPart(save, q, d, site) {
  const A = SERIES.annex, D = SERIES.deep, N = d.floor, k = N + 1, H = save?.consequences?.dungeons || {}, words = (n, f, step) => ({ n, of: 0, floor: f, step, ...(step === "seal" ? { sealed: true } : {}), text: [SERIES.words(n, 0), D.floor(f, DEEP_ANNEX.floors), step === "seal" ? D.names.seal : ""].filter(Boolean).join(" · ") });
  if (site?.stage === "woken") return words(A.lamp + k + (Array.isArray(site.lit) ? site.lit.length : 0), N, "lamp");
  if (H[q.home.in] || site) return words(A.threshold + k, N, "threshold");
  if (!H[d.base]?.generatorVersion && !H[d.base]?.visits) return { n: A.door, of: 0, text: SERIES.words(A.door, 0) };
  for (let f = 1; f < N; f++) if (!floorOpen(save, annexFloorId(d.base, f))) return words(A.door + f, f, "stair");
  return floorOpen(save, annexFloorId(d.base, N)) ? words(A.door + N + 1, N, "rift") : words(A.door + N, N, d.boss ? "seal" : "guardian");
}
export function relicStep(save, field, t = -1) {
  if (SERIES.tiers.includes(field) && int(t) && t >= 0) { const a = annexPart(save, findRecord(save, field, t)); return { n: 0, of: 0, text: a ? `${SERIES.tierWords(t)} · ${a.text}` : SERIES.tierWords(t) }; } // a tier find: its tier (and its annex's step)
  if (Object.hasOwn(SERIES.chain, field)) { const o = findRecord(save, SERIES.chain[field], -1); return { n: o?.state === "opened" ? 2 : 1, of: SERIES.of }; }
  return annexPart(save, findRecord(save, field, t));
}
export const stepWords = (n, of) => (n > 0 ? SERIES.words(n, of) : "");
const tierFocus = (L) => SERIES.tiers.includes(L?.field) && int(L.t) && L.t >= 0;
// `live` (a function, or its answer): the relic the compass and the live leads name now (relic-hunter-run.ts liveFocus: a pick
// first, then the compass pin's lead, then the live relic lead), lock-shaped with `by`, or null. (2026-12-22, Tim: a pick in
// Relic hunts is the authority) it replaces any other focus at once, and a pick also lets go a hunt locked on another relic.
export function senseRelic(S, save, map, area, areaKey, rx, ry, px, py, fx, fy, W = 32, prefer = null, live = null) {
  const sp = record(save).spider, st = hunterStats(sp.level), found = (S.foundList ||= []), entered = (S.enteredList ||= []); found.length = 0; entered.length = 0;
  R0.found = found; R0.entered = entered; R0.taken = null; R0.turned = null; R0.series = false; R0.stepped = false; R0.tierWait = null; S.stepN = 0; S.stepOf = 0; S.stepIn = false;
  const G = guideOf(sp.level); S.guide = G; S.headOnly = false; S.guideLine = ""; S.guideHeld = false; S.guideR = 0; S.guideWay = ""; if (S.roomMark) S.roomMark.on = false; // (2026-12-23) its guidance at its level (RELIC_GUIDE)
  if (S.map !== map || S.area !== areaKey || S.objLen !== (map?.objects?.length ?? -1)) {
    // a changed list: what was held near her and is gone now was found by her
    if (S.map === map && S.area === areaKey) for (let i = 0; i < S.n; i++) { const e = S.pool[i]; if (e.alive && !entryAlive(S, e, map) && Math.hypot(e.x - px, e.y - py) <= RELIC_HUNTER.found) found.push(snap(e)); }
    gatherRelicSites(S, map, areaKey);
  } else for (let i = 0; i < S.n; i++) { const e = S.pool[i]; if (!e.alive) continue; if (!entryAlive(S, e, map)) { e.alive = false; if (Math.hypot(e.x - px, e.y - py) <= RELIC_HUNTER.found) found.push(snap(e)); } }
  const hr = unfoundOnly(save); // (2026-12-27) LEAD_VIEW "unfound": a found kind's copy is not pointed at, chosen, offered or told
  guideHide(S, save, sp, G, area, rx, ry); if (hr) repeatHide(S, save); // (2026-12-23) below the exact route, the relic's own object is not pointed at, glanced at or offered
  S.seenArea = areaKey; // (2026-12-21) the told list is kept for the session across areas (its ids carry their area), so re-entering one does not tell its relics again
  const poolBy = (id) => { for (let i = 0; i < S.n; i++) { const e = S.pool[i]; if (e.alive && e.id === id) return e; } return null; };
  // the hunt she locked (a pick of another relic lets it go)
  const A1 = typeof live === "function" ? live() : live, A0 = hr && repeatLock(save, A1) ? null : A1, A = A0 && A0.by !== "pick" && unreachable(S, A0.id) && !(save?.guidance?.pin && save.guidance.pin.rx === A0.rx && save.guidance.pin.ry === A0.ry) ? null : A0; if (sp.lock && A?.by === "pick" && sp.lock.id !== A.id) sp.lock = null; // RELIC_UNREACH: a lead's relic with no way, passed over a while (a pick never is)
  const lock = sp.lock; let target = null; S.annexStep = ""; S.annexWall = ""; S.annexFloor = 0; S.annexSealed = false;
  if (lock && !(hr && repeatLock(save, lock))) { // a hunt she locked on a found kind's copy is held, quiet, while the view hides it
    if (lock.src === "object") { if (lock.area === areaKey) target = poolBy(lock.id); }
    else { const q = siteRecord(save, lock); if (q && lock.rx === siteRx(lock, q) && lock.ry === siteRy(lock, q)) target = findTarget(S, save, map, area, lock, q, rx, ry, W, px, py, G); }
  }
  S.lockHit = !!target || S.guideHeld; // (2026-12-23) a level that withholds the way (she stands in its area or section) still holds the hunt
  // its focus: kept while its relic waits (a find that moved on is followed), chosen when it has none
  if (!lock) {
    let fo = sp.focus || null; if (hr && fo && repeatLock(save, fo)) { delete sp.focus; fo = null; } // LEAD_VIEW: chosen again (a lead's focus comes back with "all")
    if (fo && fo.src === "find") {
      const q = siteRecord(save, fo);
      if (!q) { const done = siteTaken(save, fo), next = done ? seriesNext(save, fo, S.tier) : null; if (done) R0.taken = fo; // (2026-12-22) a step done: straight on to the next step of its line
        if (next?.wait) R0.tierWait = next; // the next tier is not hers yet: the focus is left free, with a line
        if (next && !next.wait) { fo = sp.focus = normalLock({ ...next, by: "series" }); R0.turned = fo; R0.series = true; } else { delete sp.focus; fo = null; } }
      else if (siteRx(fo, q) !== fo.rx || siteRy(fo, q) !== fo.ry) { fo = sp.focus = { ...fo, rx: siteRx(fo, q), ry: siteRy(fo, q) }; }
    } else if (fo && fo.src === "object" && (fo.area !== areaKey || !poolBy(fo.id))) { if (fo.area === areaKey && found.some((q) => q.id === fo.id)) R0.taken = fo; delete sp.focus; fo = null; } // an object's focus holds in its own area while it holds something
    // (2026-12-22, Tim: "I don't know what it's pointing to") the relic the compass and the live leads name is the focus: a focus
    // left on another trail (a lead's, saved long ago, that a refreshed or re-homed lead no longer names) is replaced at once
    if (A && !R0.series && A.id !== fo?.id && !(fo?.by === "series" && A.by !== "pick")) { fo = sp.focus = normalLock(A); R0.turned = fo; } // a series goes on to its next step; only a pick overrides it
    else if (A && fo && A.id === fo.id && A.by === "pick" && fo.by !== "pick") fo.by = "pick";
    if (A && fo && A.id === fo.id && A.name && A.name !== fo.name) fo.name = A.name; // (2026-12-22) moved into a dungeon: "... in a dungeon"
    // (2026-12-21, steady spider) a focus nothing named (chosen as the nearest: `by` "auto", or a focus saved before `by`) that is
    // now beyond RELIC_HUNTER.focus.reach of her is let go, unless a pin or a live lead names its place; a pick's stays.
    // (2026-12-22) so is a lead's whose lead is gone (no pin and no live lead names its place any more)
    if (fo && fo.src === "find" && fo.by !== "pick" && fo.by !== "series" && !(A && A.id === fo.id) && cheb(fo.rx - rx, fo.ry - ry) > RELIC_HUNTER.focus.reach) { // a series's next step is kept wherever it lies
      const P = typeof prefer === "function" ? prefer() : prefer;
      if (Array.isArray(P) && P.some((p) => p.rx === fo.rx && p.ry === fo.ry)) { if (fo.by !== "lead" && fo.by !== "series") fo = sp.focus = { ...fo, by: "lead" }; } else { delete sp.focus; fo = null; }
    }
    if (!fo) { const c = chooseFocus(save, rx, ry, px, py, W, typeof prefer === "function" ? prefer() : prefer, S, areaKey, area === "overworld", AUTO_SKIP, RELIC_HUNTER.focus.reach, (id) => unreachable(S, id) || (hr && repeatSiteId(save, id))); if (c) { fo = sp.focus = normalLock({ ...c, by: "auto" }); R0.turned = fo; } } // RELIC_UNREACH: one it found no way to is passed over a while
    if (fo) {
      if (fo.src === "find") { const q = siteRecord(save, fo); if (q) target = findTarget(S, save, map, area, fo, q, rx, ry, W, px, py, G); }
      else if (fo.src === "object" && fo.area === areaKey) target = poolBy(fo.id);
    }
  }
  // here: the area's own relic where the focus cannot be followed
  if (target || S.guideHeld) S.localId = "";
  else if (area !== "overworld" && S.n) {
    let held = S.localId ? poolBy(S.localId) : null; if (held?.hide || (held && unreachable(S, held.id))) held = null; // RELIC_UNREACH (2026-12-24): one it found no way to is passed over a while
    if (!held) { let bd = Infinity; for (let i = 0; i < S.n; i++) { const e = S.pool[i]; if (!e.alive || e.hide || unreachable(S, e.id)) continue; const d = Math.hypot(e.x - px, e.y - py); if (d < bd) { bd = d; held = e; } } }
    S.localId = held ? held.id : ""; target = held;
  } else S.localId = "";
  // told once: the target newly in range (the level's tiles in an area, its sections across the open world)
  const range = target?.src === "find" ? Math.max(st.tiles, (st.sections + .5) * W) : st.tiles;
  if (target) { const d = Math.hypot(target.x - px, target.y - py), list = target.src === "find" ? S.seenFinds : S.seen; if (d <= range && !list.includes(target.id)) { list.push(target.id); if (list.length > RELIC_HUNTER.notice.seen) list.shift(); entered.push(target); } }
  // the nearest other relic she could take, for the quiet nearby line (relic-hunter-run.ts tells it, or not)
  S.near = null; S.nearD = Infinity; const N = RELIC_HUNTER.focus.nearby, noted = Array.isArray(sp.noted) ? sp.noted : null; // (one told before is passed over)
  for (let i = 0; i < S.n; i++) { const e = S.pool[i]; if (!e.alive || e.hide || e === target || noted?.includes(e.id)) continue; if (target && Math.abs(e.x - target.x) + Math.abs(e.y - target.y) < 1) continue; const d = Math.hypot(e.x - px, e.y - py); if (d <= st.tiles && d < S.nearD) { S.near = e; S.nearD = d; } }
  if (area === "overworld" && !S.near) {
    const tid = target ? target.id : "", e = S.pool[RELIC_HUNTER.cap + 1]; let bk = Infinity, hit = false;
    eachSite(save, (field, t, site, qrx, qry, x, y, name, cls) => {
      if (cheb(qrx - rx, qry - ry) > N.sections || (hr && !site && repeatField(save, field)) || siteId(field, t, site) === tid || noted?.includes(siteId(field, t, site))) return; const k = placeKey(qrx, qry, x, y, rx, ry, px, py, W); if (k >= bk) return; bk = k; hit = true;
      e.src = "find"; e.o = null; e.cls = cls; e.field = field; e.t = t; e.site = site; e.rx = qrx; e.ry = qry; e.name = name; e.alive = true; e.near = false; e.id = siteId(field, t, site);
      e.x = (qrx - rx) * W + (Number.isFinite(x) ? x : W / 2); e.y = (qry - ry) * W + (Number.isFinite(y) ? y : W / 2);
    });
    if (hit) { S.near = e; S.nearD = Math.hypot(e.x - px, e.y - py); }
  }
  // (2026-12-22) its step in its line: an annex's or a Pentagon's (findTarget), else a chain's; kept on the focus for the compass
  let cw = ""; if (target?.src === "find" && Object.hasOwn(SERIES.chain, target.field)) { const o = findRecord(save, SERIES.chain[target.field], -1); cw = SERIES.words(o?.state === "opened" ? 2 : 1, SERIES.of); } // a chain's step, beside its annex's route (2026-12-22)
  { const fo = sp.focus, sw = S.stepN ? `${S.stepIn ? `${RELIC_WORDS.within}, ` : ""}${stepWords(S.stepN, S.stepOf)}${S.annexFloor ? ` · ${SERIES.deep.floor(S.annexFloor, DEEP_ANNEX.floors)}` : ""}${S.annexSealed ? ` · ${SERIES.deep.names.seal}` : ""}` : "" /* (2026-12-22) "in a dungeon, step 1" */, tw = target?.src === "find" && tierFocus(target) ? SERIES.tierWords(target.t) : "", words = [tw, cw, sw].filter(Boolean).join(" · ").slice(0, SERIES.text); if (fo && target && fo.id === target.id && words !== (fo.step || "")) { R0.stepped = !!(words && fo.step) && !R0.turned; if (words) fo.step = words; else delete fo.step; } }
  S.target = target; const d = target ? Math.hypot(target.x - px, target.y - py) : 0;
  if (target) { relicSide(fx, fy, target.x - px, target.y - py, st.dirs, S.side); S.band = relicBand(d, range, st.bands); S.strength = Math.max(0, Math.min(1, 1 - d / Math.max(1, range))); S.dist = d; }
  else { S.band = 0; S.strength = 0; S.dist = 0; }
  return R0;
}
// A site's section now (a skin's cache and a reliquary keep theirs in their key; a find in its record).
const siteRx = (L, q) => (L.field === SIG.skins || L.field === SIG.reliquary ? L.rx : q.rx);
const siteRy = (L, q) => (L.field === SIG.skins || L.field === SIG.reliquary ? L.ry : q.ry);
// The entry for a site (a focus or a find lock) in its section, kept in one of the slots past the pool's area entries (`slot` 0:
// the target, 1: the nearby one); rewritten at every look, and anything kept longer is copied out (snap, lockFor).
function siteEntry(S, slot, L, q, rx, ry, W) {
  const e = S.pool[RELIC_HUNTER.cap + slot], skin = L.field === SIG.skins, rel = L.field === SIG.reliquary, qrx = siteRx(L, q), qry = siteRy(L, q);
  e.src = "find"; e.o = q; e.cls = L.cls || "relic"; e.field = L.field; e.t = int(L.t) ? L.t : -1; e.site = L.site || ""; e.rx = qrx; e.ry = qry; e.name = L.name; e.alive = true; e.near = false;
  const x = rel ? NaN : q.x, y = rel ? NaN : q.y; e.x = (qrx - rx) * W + (Number.isFinite(x) ? x : W / 2); e.y = (qry - ry) * W + (Number.isFinite(y) ? y : W / 2);
  e.id = L.id || siteId(L.field, e.t, e.site); if (skin) e.cls = "unique"; return e;
}
// A record's target here: in the open world its site (a relic kept in a crossing: that crossing's door, when this section holds it;
// else the section's middle); inside the crossing that keeps it, the annex's next step (annexStep); anywhere else none.
function findTarget(S, save, map, area, L, q, rx, ry, W, px = 0, py = 0, G = null) {
  const inside = annexHome(q);
  if (G && area === "overworld" && G.lead !== "door") return headTarget(S, save, L, q, rx, ry, W, px, py, G, inside); // (2026-12-23) a heading, or the section
  if (G && area !== "overworld" && !guideExact(G)) { // (2026-12-23) inside, before the exact route
    if (L.field === RELIC_LEADS.pent.field) { if (G.inside === "none") { S.guideHeld = !!(typeof HOME.pent === "function" && HOME.pent(save, map, area, q, rx, ry, px, py)); return null; } }
    else {
      const dh = deepHome(q), keeps = (id) => !!id && (S.area === id || S.area.startsWith(`${id}:`)); // (2026-12-23) a Deep Annex relic: every floor and side level of its crossing is "this dungeon"
      if (!(dh ? keeps(dh.base) : keeps(inside))) return null; // not the crossing that keeps it
      S.guideHeld = true; if (G.inside === "none") { S.guideLine = "dungeon"; return null; }
      const plan = map?.treasureAnnex; if (!plan || plan.id !== inside || !Array.isArray(map.tiles)) {
        if (dh) { const st = deepStep(save, map, q, dh); if (!st) { S.guideLine = "dungeon"; return null; } // (2026-12-23) a floor above the relic's side level: the floor it lies below and the way to its stair or starburst (no exact spot)
          const dx = st.x - px, dy = st.y - py; S.guideLine = "deepFloor"; S.guideFloor = dh.floor; S.guideWay = guideWay(G.dirs, dx, dy); return headPoint(S, siteEntry(S, 0, L, q, rx, ry, W), G.dirs, px, py, dx, dy, rx, ry, true); }
        S.guideLine = "floorOther"; return null; } // the annex lies on the crossing's first floor
      const R = guideRoom(save, L.id || siteId(L.field, int(L.t) ? L.t : -1, L.site || ""), Number.isFinite(q.x) ? q.x : plan.altar.x, Number.isFinite(q.y) ? q.y : plan.altar.y, W, Math.floor(map.tiles.length / W), G, (S.roomMark ||= { x: 0, y: 0, r: 0, on: false, area: "" }));
      R.on = true; R.area = S.area; const dx = R.x - px, dy = R.y - py;
      if (Math.hypot(dx, dy) <= R.r) { S.guideLine = "room"; return null; }
      S.guideLine = "floor"; S.guideWay = guideWay(G.dirs, dx, dy); return headPoint(S, siteEntry(S, 0, L, q, rx, ry, W), G.dirs, px, py, dx, dy, rx, ry, true);
    }
  }
  if (L.field === RELIC_LEADS.pent.field && typeof HOME.pent === "function") { // a Pentagon's relics: its door; in its courts and chambers, the way on (or nothing: she finds a floor's relics herself)
    const st = HOME.pent(save, map, area, q, rx, ry, px, py);
    if (area !== "overworld" && !st) return null; S.stepN = area === "overworld" && map?.pentagon?.base !== q.base ? SERIES.pent.door : SERIES.pent.floors; S.stepOf = 0;
    const e = siteEntry(S, 0, L, q, rx, ry, W); if (st) { e.x = (st.rx - rx) * W + st.x; e.y = (st.ry - ry) * W + st.y; } return e;
  }
  if (area === "overworld") {
    const e = siteEntry(S, 0, L, q, rx, ry, W); if (!inside) return e; S.stepN = SERIES.annex.door; S.stepOf = 0; S.stepIn = true;
    const door = siteRx(L, q) === rx && siteRy(L, q) === ry && Array.isArray(map?.objects) ? map.objects.find((o) => o.id === q.home.door) : null;
    e.x = (e.rx - rx) * W + (door ? door.x : W / 2); e.y = (e.ry - ry) * W + (door ? door.y : W / 2); return e;
  }
  const step = inside ? annexStep(save, map, q) : null; if (!step) return null;
  S.annexStep = step.step; S.stepN = step.n || 0; S.stepOf = step.of || 0; S.stepIn = true; S.annexFloor = step.floor || 0; S.annexSealed = step.sealed === true; S.annexWall = step.step === "wall" ? `${map.treasureAnnex.id}` : ""; // (2026-12-21) the eye wall's hint (relic-hunter-run.ts eyeHint)
  const e = siteEntry(S, 0, L, q, rx, ry, W); e.x = step.x; e.y = step.y; e.rx = rx; e.ry = ry; return e;
}
// (2026-12-23) In the open world below the door (RELIC_GUIDE `lead` heading or section): a heading toward the middle of the area it
// knows (the relic's own section at "section"), snapped to its `dirs`, never a walked way (S.headOnly). Standing in that area (or
// section) it withholds the way: S.guideLine says so once, and the hunt holds (S.guideHeld).
function headTarget(S, save, L, q, rx, ry, W, px, py, G, inside) {
  const qrx = siteRx(L, q), qry = siteRy(L, q); S.guideHeld = true; let cx = qrx, cy = qry, r = 0;
  if (G.lead === "heading") { const a = guideArea(save, L.id || siteId(L.field, int(L.t) ? L.t : -1, L.site || ""), qrx, qry, G, 0, (S.areaOut ||= { rx: 0, ry: 0, r: 0 })); cx = a.rx; cy = a.ry; r = a.r; }
  const dx = (cx + .5 - (rx + px / W)) * W, dy = (cy + .5 - (ry + py / W)) * W;
  if (G.lead === "section" ? qrx === rx && qry === ry : Math.hypot(dx, dy) <= r * W) { S.guideLine = G.lead === "section" ? (inside ? "section" : "sectionOpen") : "area"; S.guideR = r; return null; }
  return headPoint(S, siteEntry(S, 0, L, q, rx, ry, W), G.dirs, px, py, dx, dy, rx, ry);
}
// The target entry moved onto the heading from her: as far as the true point, along the snapped way.
function headPoint(S, e, dirs, px, py, dx, dy, rx, ry, inArea = false) {
  const a = snapAngle(dirs, dx, dy), d = Math.hypot(dx, dy); e.x = px + Math.cos(a) * d; e.y = py + Math.sin(a) * d; if (inArea) { e.rx = rx; e.ry = ry; } S.headOnly = true; return e;
}
// Marks the pool's entry for the focus's own object (the relic laid in her section, or on its annex's dais) hidden while the level
// does not lead to the exact spot: the area's fallback, the nearby line, the glances and a new focus pass over it.
function guideHide(S, save, sp, G, area, rx, ry) {
  for (let i = 0; i < S.n; i++) S.pool[i].hide = false;
  const L = sp.lock || sp.focus; if (!L || L.src !== "find" || guideExact(G) || (area === "overworld" && G.lead === "door")) return;
  const q = siteRecord(save, L); if (!q || !Number.isFinite(q.x) || !Number.isFinite(q.y)) return; const inside = annexHome(q);
  if (area === "overworld" ? inside || siteRx(L, q) !== rx || siteRy(L, q) !== ry : !inside || !(S.area === inside || S.area.startsWith(`${inside}:`))) return;
  for (let i = 0; i < S.n; i++) { const e = S.pool[i]; if (Math.abs(e.x - q.x) < 1 && Math.abs(e.y - q.y) < 1) e.hide = true; }
}
const snap = (e) => ({ id: e.id, src: e.src, cls: e.cls, name: e.name, x: e.x, y: e.y, field: e.field, t: e.t });
// The lock for an entry (what the save keeps).
export function lockFor(e, areaKey) {
  if (!e) return null;
  if (e.src === "find") return { id: e.id, src: "find", field: e.field, ...(e.t >= 0 ? { t: e.t } : {}), ...(e.site ? { site: e.site } : {}), rx: e.rx, ry: e.ry, name: String(e.name).slice(0, RELIC_SAVE.lockText), cls: e.cls === "unique" ? "unique" : "relic" };
  return { id: e.id, src: "object", area: areaKey, object: String(e.o?.id || ""), ...(e.o?.kind ? { kind: String(e.o.kind) } : {}), name: String(e.name).slice(0, RELIC_SAVE.lockText), cls: e.cls };
}
// Locks the hunt (`lock`: lockFor's record, as an offer carries it). Returns the lock kept, or null.
export function huntLock(save, lock) { const s = record(save).spider; s.lock = normalLock(lock); if (s.lock) delete s.focus; /* a hunt chosen is the focus: a new one is chosen when it ends */ return s.lock; }
export function huntRelease(save) { const s = record(save)?.spider; if (s) s.lock = null; }
// Re-validates the lock as an area loads (`areaKey`, `area`): an object's lock holds only in its own area (leaving it ends the
// hunt); a world find's holds while that find waits where it was. Returns true when the lock was let go.
export function revalidateLock(save, area, areaKey) {
  const s = record(save)?.spider, l = s?.lock; if (!l) return false;
  let ok = true;
  if (l.src === "object") ok = l.area === areaKey;
  else { const q = siteRecord(save, l); ok = !!q && siteRx(l, q) === l.rx && siteRy(l, q) === l.ry; }
  if (!ok) s.lock = null; return !ok;
}
// A seeded wobble for the walking legs (so two spiders in two journeys do not step alike). Pure.
export const legSeed = (seed) => (hashSeed(`${seed}:relic-hunter:legs`) % 1000) / 1000;
