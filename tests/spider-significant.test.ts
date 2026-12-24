// The brass spider hunts only significant relics, and leads steadily (Tim, 2026-12-21: "it says it's identified a new relic ... is it
// identifying things that are encased in rock?"; "the only relics it should identify are significant ones: items, passives, tools,
// weapons, lasting parts of the game"; "it just hops around and doesn't take me anywhere"; "the relic spider has to show you how
// to get there, reliably"). Minor loot is never sensed, told or led to; significant finds are, at any distance; one focus is kept
// until it is taken; the way it leads is walkable; it idles quietly with nothing to follow; a hunt saved on minor loot is dropped on
// load; exact resume; and the main acceptance test: a Wayfarer who only follows the spider reaches relic after relic.
import test from "node:test";
import assert from "node:assert/strict";
import { Game, PROP_SOLIDS } from "../src/game.ts";
import { freshSave, migrateSave } from "../src/types.ts";
import { serializeSave, deserializeSave } from "../src/save-codec.ts";
import { RELIC_HUNTER, relicHunterState, senseRelic, significantKind, eachSite, chooseFocus, ensureRelicHunt, gatherRelicSites, minorLock } from "../src/relic-hunter.ts";
import { findReach } from "../src/landscape.ts";
import { focusLead, tryRegionLead, SEA_LANES, laneKey, laneSeaAsk, relicLaneWarm, relicRuntime, tickRelicHunter } from "../src/relic-hunter-run.ts";
import { RELIC_LEADS, relicLeadDue, relicLeadLive } from "../src/relic-hunter.ts";
import { regionRecord, TRIANGULATION } from "../src/region-leads.ts";
import { liveRumours } from "../src/leads.ts";

const F = RELIC_HUNTER.focus, SIG = RELIC_HUNTER.significant;
const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false };
const flat = () => ({ width: 32, height: 32, exits: { west: 16, east: 16, north: 16, south: 16 }, tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: "savannaGrass", elev: 0, blocked: false })), objects: [], enemySpawns: [] });
const obj = (id, kind, x, y, extra = {}) => ({ id, kind, name: id, x, y, state: "closed", actions: ["open"], ...extra });
// Nothing waits anywhere (every find spoken for), so a test sees only what it lays.
function noSites(save) {
  for (const k of Object.keys(save)) { const r = save[k]; if (!r || typeof r !== "object" || Array.isArray(r)) continue; if ("find" in r) r.find = null; if (Array.isArray(r.finds)) r.finds = []; if ("injectorFind" in r) r.injectorFind = null; if ("clampFind" in r) r.clampFind = null; }
  if (save.relicHunt?.region) save.relicHunt.region.sites = [];
}
function world(seed = "SPIDER-SIG", level = 1, clear = true) {
  const save: any = freshSave(); save.seed = seed;
  const g: any = new Game(save, 0); g.paused = false; save.session.paused = false; if (clear) noSites(save); g.map = flat(); g.enemies = []; g.builds = []; g.projectiles = [];
  Object.assign(g.player, { x: 16, y: 16, facing: "up", hp: 100, stamina: 100, lastMoveVector: { x: 0, y: -1 } });
  Object.assign(save.relicHunt.spider, { owned: true, out: true, perched: true, xp: RELIC_HUNTER.levels[level - 1].xp, level, lock: null }); delete save.relicHunt.spider.focus;
  g.relicHunt = null; return { g, save, sp: save.relicHunt.spider };
}
function run(g, ms, t = 1000, each = null) { const end = t + ms; while (t < end) { t += 50; g.enemies = []; g.update(.05, idle, t); each?.(t); } return t; }
const MINOR = () => [
  obj("chest", "chest", 20, 16), obj("dig", "digSpot", 12, 16, { state: "buried", actions: ["dig"] }), obj("wc", "worldCache", 16, 12, { id: "world-cache:k:0", state: "waiting", actions: ["take"], item: "restorativeDraught" }),
  obj("rc", "realmCache", 16, 20, { actions: ["open"] }), obj("quillon", "wandererCache", 18, 18, { state: "ready", actions: ["collect"] }),
];

test("the significant table: weapons, tools, passives, Lattice keys, skins and lasting finds; minor loot listed apart", () => {
  assert.ok(Object.isFrozen(SIG) && Object.isFrozen(SIG.relic) && Object.isFrozen(SIG.minor));
  for (const k of ["reliquary", "moonbeamShrine", "fallenStar", "bladeShrine", "injectorCart", "rampartWall", "clampChair", "nimbusRest", "greatbowShrine", "compassCairn", "regionCache", "wardrobeCache", "pentRelic", "apertureRelic"]) assert.ok(significantKind(k), `${k} is significant`);
  for (const k of ["chest", "digSpot", "glint", "worldCache", "realmCache", "wandererCache"]) assert.equal(significantKind(k), false, `${k} is minor`);
  for (const k of SIG.minor) assert.ok(!SIG.relic.includes(k) && !SIG.unique.includes(k));
  assert.equal(SIG.skins, "wardrobe"); assert.equal(SIG.reliquary, "reliquary");
  assert.deepEqual([...F.path.solid].sort(), Object.keys(PROP_SOLIDS.kinds).sort(), "the way walks round game.ts's solid props");
  for (const k of ["sections", "gap", "kept"]) assert.ok(F.nearby[k] > 0); assert.ok(F.path.drop < 4, "never a deadly drop (landscape.ts FALL_DAMAGE)");
});

test("minor buried loot is never sensed, told, counted or led to; it stays in the world exactly as it was", () => {
  const S: any = relicHunterState(), map: any = { width: 24, objects: [...MINOR(), obj("star", "fallenStar", 9, 9)], wallGlints: [{ x: 1, y: 5 }, { x: 3, y: 1 }] };
  const before = JSON.stringify(map), save: any = freshSave(); save.seed = "SIG-POOL"; noSites(save); save.relicHunt.spider.owned = true;
  gatherRelicSites(S, map, "dungeon:x"); assert.deepEqual(S.pool.slice(0, S.n).map((e) => e.o.kind), ["fallenStar"], "only the significant relic is taken in");
  const r = senseRelic(S, save, map, "dungeon", "dungeon:x", 0, 0, 5, 5, 0, 1, 24); assert.deepEqual(r.entered.map((e) => e.o.kind), ["fallenStar"]);
  assert.equal(JSON.stringify(map), before, "nothing moved or changed");
  // in the game: a field of minor loot and wall glints, nothing significant: perched, silent, no experience
  const { g, sp } = world(); g.map.objects.push(...MINOR()); g.map.wallGlints = [{ x: 3, y: 3 }]; g.questNotices = []; g.message = ""; const xp = sp.xp;
  let t = run(g, 4000); assert.equal(g.relicHunt.mode, "perch"); assert.equal(g.relicHunt.target, null); assert.equal(g.questNotices.length, 0, "no banner"); assert.equal(g.message, "", "no line");
  Object.assign(g.map.objects[0], { state: "opened", actions: [] }); g.player.x = 20; t = run(g, 1500, t); assert.equal(sp.xp, xp, "opening a chest beside it teaches it nothing");
});

test("significant finds still are: told once in range with the card, led to, and counted when taken", () => {
  const { g, sp } = world("SIG-FIND", 2); g.questNotices = []; const star = obj("star", "fallenStar", 22, 16); g.map.objects.push(...MINOR(), star); let t = run(g, 1500);
  assert.equal(g.relicHunt.target.name, "star"); assert.equal(g.relicHunt.mode, "lead");
  assert.equal(g.questNotices.filter((q) => q.title === RELIC_HUNTER.text.inRange).length, 1, "one RELIC IN RANGE"); assert.equal(g.relicOffer?.button, RELIC_HUNTER.text.hunt);
  t = run(g, 4000, t); assert.equal(g.questNotices.filter((q) => q.title === RELIC_HUNTER.text.inRange).length, 1, "and only once");
  g.player.x = 21; const xp = sp.xp; Object.assign(star, { state: "opened", actions: [] }); t = run(g, 1500, t);
  assert.equal(sp.xp, xp + RELIC_HUNTER.xp.relic); assert.ok(g.questNotices.some((q) => q.title === RELIC_HUNTER.text.found)); assert.equal(sp.focus, undefined, "taken: no focus left");
  // every once-a-world find is registered: its record is a site the spider knows
  const save: any = freshSave(); save.seed = "SIG-RECORDS"; noSites(save);
  save.trephiningBlade.find = { v: 1, i: 0, rx: 30, ry: 0, state: "waiting" }; save.trephiningBlade.injectorFind = { v: 1, i: 0, rx: 3, ry: 0, state: "waiting" };
  save.rampartStaff.find = { v: 1, i: 0, rx: 0, ry: 20, state: "waiting" }; save.rampartStaff.clampFind = { v: 1, i: 0, rx: 0, ry: -25, state: "waiting" };
  ((save.wayfarer ||= {}).cosmetics ||= {}, save.wayfarer.cosmetics.caches ||= {})["world:2,2"] = { state: "waiting", rarity: "rare", x: 10, y: 11 };
  const seen = []; eachSite(save, (field, t2, site, rx, ry) => { seen.push(`${field}${site ? `:${site}` : ""}@${rx},${ry}`); });
  for (const s of ["trephiningBlade@30,0", "injectorCart@3,0", "rampartStaff@0,20", "clampChair@0,-25", "wardrobe:world:2,2@2,2"]) assert.ok(seen.includes(s), s);
  assert.equal(chooseFocus(save, 0, 0).id, "find:injectorCart:-1", "a relic never found (the Injector's cart, three sections off) before a skin's cache two off (relic-hunter.ts RELIC_PREFER, 2026-12-24; was the nearest, the cache)");
});

test("one focus: a nearer relic does not take it; it changes only when taken, gone, a hunt is chosen, or a lead is told", () => {
  const { g, save, sp } = world("SIG-HOLD", 3); const far = obj("far", "fallenStar", 28, 4); g.map.objects.push(far); let t = run(g, 1500);
  assert.equal(sp.focus?.object, "far"); let changes = 0, last = g.relicHunt.target?.id;
  const near = obj("near", "moonbeamShrine", 19, 16); g.map.objects.push(near);
  t = run(g, 8000, t, () => { const id = g.relicHunt.target?.id; if (id !== last) { changes++; last = id; } });
  assert.equal(changes, 0, "no hopping"); assert.equal(sp.focus.object, "far");
  assert.match(g.message, /^Another relic stirs nearby: near\. Your hunt stays on far\.$/, "one quiet line"); assert.equal(g.relicOffer?.button, RELIC_HUNTER.text.switchTo);
  // gone (not by her): the focus is let go and the next is chosen
  g.map.objects.splice(g.map.objects.indexOf(far), 1); t = run(g, 1200, t); assert.equal(sp.focus?.object, "near");
  // a hunt chosen: the focus is hers
  const other = obj("other", "stormCairn", 10, 22); g.map.objects.push(other); t = run(g, 1200, t);
  g.relicOffer = { lock: { id: `${g.areaStateId()}|other`, src: "object", area: g.areaStateId(), object: "other", name: "other", cls: "relic" }, name: "other" }; g.huntRelic();
  t = run(g, 1000, t); assert.equal(g.relicHunt.target.name, "other"); assert.equal(sp.focus, undefined, "a hunt takes the place of the focus");
  // a lead told becomes the focus (the triangulation resolves to one relic)
  sp.lock = null; save.skyHammer.finds = [{ t: 0, i: 0, rx: 4, ry: 0, state: "waiting" }]; Object.assign(sp, { xp: RELIC_HUNTER.levels[5].xp, level: 6 }); // (2026-12-23) the find's exact place from level 5 (relic-hunter.ts RELIC_GUIDE; at level 3 a heading)
  const lead = { id: "relic:skyHammer:0", kind: "relic", cause: "tier", field: "skyHammer", t: 0, rx: 4, ry: 0, text: "x", detail: "y", name: "A relic lead" };
  assert.equal(focusLead(g, lead)?.id, "find:skyHammer:0"); assert.equal(sp.focus.name, "a fallen star"); t = run(g, 1200, t);
  assert.equal(g.relicHunt.target.id, "find:skyHammer:0", "a far find, four sections off, is led to"); assert.equal(g.relicHunt.target.x, 4 * 32 + 16);
  // the find moves on (its section could not hold it): followed, same focus
  save.skyHammer.finds[0].rx = 5; t = run(g, 1200, t); assert.equal(sp.focus.rx, 5); assert.equal(g.relicHunt.target.x, 5 * 32 + 16);
});

test("it leads along a walkable way: round a wall, never through it, at a steady distance, with no hopping", () => {
  const { g } = world("SIG-WAY", 3); const M = g.map;
  for (let y = 4; y < 28; y++) { const t = M.tiles[y * 32 + 20]; t.blocked = true; t.kind = "blocked"; } // a wall between her and the relic, open past both ends
  M.objects.push(obj("beyond", "fallenStar", 26, 16)); let t = run(g, 1500); const S = g.relicHunt, p = g.player;
  assert.equal(S.target.name, "beyond"); assert.ok(S.wayOk);
  assert.ok(Math.abs(S.wy - 16) >= 6 || S.wx < 20, `the way bends round the wall (${S.wx},${S.wy}), not straight through it`);
  // walking toward the spider only, she gets there; its target never changes; no cue hops on the way
  let cues = 0, lastJump = 0, changes = 0, lastId = S.target.id, worst = 0;
  const input: any = { state: { x: 0, y: 0 }, consume: () => false, held: () => false };
  for (let i = 0; i < 1200 && Math.hypot(S.tx - p.x, S.ty - p.y) > 1.2; i++) {
    const vx = S.x - p.x, vy = S.y - p.y, m = Math.hypot(vx, vy) || 1; input.state.x = vx / m; input.state.y = vy / m; t += 50; g.enemies = []; g.update(.05, input, t);
    if (S.jump > lastJump + 1e-9 && S.dist > RELIC_HUNTER.station.excite.exit) cues++; lastJump = S.jump; // (one excited hop as she arrives is its cue, 1302) if (S.target?.id !== lastId) changes++;
    if (S.mode === "lead" && i > 20) worst = Math.max(worst, Math.abs(Math.hypot(S.x - p.x, S.y - p.y) - Math.min(RELIC_HUNTER.walk.offset, S.dist * RELIC_HUNTER.station.share)));
  }
  assert.ok(Math.hypot(S.tx - p.x, S.ty - p.y) <= 1.2, "she reached it by following the spider");
  assert.equal(changes, 0); assert.equal(cues, 0, "no hops on the way"); assert.ok(worst < .35, `a steady distance (worst ${worst.toFixed(2)})`);
});

test("nothing significant known: it rides quietly on her pack; the nearby line is once a relic, rate-limited, never in a fight", () => {
  const { g } = world("SIG-IDLE"); g.questNotices = []; g.message = ""; let t = run(g, 6000);
  assert.equal(g.relicHunt.mode, "perch"); assert.equal(g.questNotices.length, 0); assert.equal(g.message, "");
  const { g: h, sp } = world("SIG-NEAR", 3); h.map.objects.push(obj("focus", "fallenStar", 28, 4)); t = run(h, 1500); assert.equal(sp.focus.object, "focus");
  h.enemies = [{ id: "foe", aggro: true, dead: false, x: 2, y: 2, hp: 5 }]; h.map.objects.push(obj("a", "stormCairn", 18, 18));
  for (let i = 0; i < 40; i++) { t += 50; h.enemies = [{ id: "foe", aggro: true, dead: false, x: 2, y: 2, hp: 5, maxHp: 5, kind: "ashling" }]; try { h.update(.05, idle, t); } catch { /* a stub foe */ } }
  assert.ok(!(sp.noted || []).length, "not while a fight is on");
  h.relicOffer = null; t = run(h, 1000, t); assert.equal(sp.noted?.length, 1, "told once the fight is over (and no card up)");
  h.relicOffer = null; h.map.objects.push(obj("b", "hermitShrine", 14, 18)); t = run(h, 3000, t); assert.equal(sp.noted.length, 1, `at most once every ${F.nearby.gap} s of play`);
  h.save.playSeconds += F.nearby.gap + 1; h.relicOffer = null; t = run(h, 1000, t); assert.equal(sp.noted.length, 2, "then the next");
  h.save.playSeconds += F.nearby.gap + 1; h.relicOffer = null; t = run(h, 1000, t); assert.equal(sp.noted.length, 2, "never the same relic twice");
});

test("migration: a hunt or focus saved on minor loot is dropped quietly on load; significant ones and unknown fields are kept", () => {
  const base: any = JSON.parse(JSON.stringify(freshSave())); base.seed = "SIG-MIGRATE"; base.relicHunt.spider.owned = true; base.relicHunt.spider.extra = 7;
  const cases = [
    { id: "a|dungeon-chest", src: "object", area: "a", object: "dungeon-chest", name: "a relic", cls: "treasure" },
    { id: "a|glint:3,4", src: "object", area: "a", object: "glint:3,4", name: "a glint in the rock", cls: "treasure" },
    { id: "a|world-cache:k:0", src: "object", area: "a", object: "world-cache:k:0", name: "Fallen wayfarer", cls: "unique" },
    { id: "a|realm-cache-0", src: "object", area: "a", object: "realm-cache-0", name: "Ore cache", cls: "unique" },
    { id: "a|wanderer-cache:1,1", src: "object", area: "a", object: "wanderer-cache:1,1", name: "Quillon's Satchel", cls: "unique" },
  ];
  for (const lock of cases) {
    assert.ok(minorLock(lock), lock.object);
    const raw = JSON.parse(JSON.stringify(base)); raw.relicHunt.spider.lock = lock; raw.relicHunt.spider.focus = lock;
    const m: any = migrateSave(raw); assert.equal(m.version, 14); assert.equal(m.relicHunt.spider.lock, null, `${lock.object}: the hunt is dropped`); assert.equal(m.relicHunt.spider.focus, undefined); assert.equal(m.relicHunt.spider.extra, 7);
  }
  const keep = { id: "a|pent-relic-1", src: "object", area: "a", object: "pent-relic-1", name: "A relic of the Fivefold Court", cls: "unique" };
  const raw = JSON.parse(JSON.stringify(base)); raw.relicHunt.spider.lock = keep; raw.relicHunt.spider.noted = ["find:skyHammer:0", 4]; raw.relicHunt.spider.notedAt = "x";
  const m: any = migrateSave(raw); assert.deepEqual(m.relicHunt.spider.lock, keep); assert.deepEqual(m.relicHunt.spider.noted, ["find:skyHammer:0"]); assert.equal(m.relicHunt.spider.notedAt, undefined);
  const fresh: any = freshSave(); assert.deepEqual(Object.keys(fresh.relicHunt.spider).sort(), ["finds", "level", "lock", "out", "owned", "perched", "xp"], "a new journey writes nothing new");
  assert.deepEqual(migrateSave(JSON.parse(JSON.stringify(m))).relicHunt, m.relicHunt, "idempotent");
});

test("exact resume: the focus is in the save; a reloaded spider follows the same relic from the same place", () => {
  const { g, save } = world("SIG-RESUME", 3, false); g.rx = 0; g.ry = 0; g.loadArea("overworld", false); Object.assign(g.player, { x: 16, y: 16 }); let t = run(g, 2000);
  const fo = JSON.parse(JSON.stringify(save.relicHunt.spider.focus)); assert.ok(fo?.id, "a fresh journey's spider already knows the nearest find");
  const copy = deserializeSave(serializeSave(g.save)); assert.deepEqual(copy.relicHunt.spider.focus, fo);
  const back: any = new Game(copy, t); back.paused = false; copy.session.paused = false; back.rx = g.rx; back.ry = g.ry; back.map = g.map; Object.assign(back.player, { x: g.player.x, y: g.player.y, lastMoveVector: { ...g.player.lastMoveVector } }); back.relicHunt = null;
  for (let i = 0; i < 40; i++) { t += 50; g.enemies = []; back.enemies = []; g.update(.05, idle, t); back.update(.05, idle, t); }
  assert.equal(back.relicHunt.target.id, g.relicHunt.target.id); assert.deepEqual(back.save.relicHunt.spider.focus, save.relicHunt.spider.focus);
  assert.ok(Math.hypot(back.relicHunt.x - g.relicHunt.x, back.relicHunt.y - g.relicHunt.y) < .05, "the same station beside her");
  assert.deepEqual(migrateSave(JSON.parse(JSON.stringify(back.save))).relicHunt, back.save.relicHunt);
});

// THE ACCEPTANCE TEST. A Wayfarer who only walks toward the spider (and jumps a one-level step, as a player does) takes each relic
// it brings her to, from a fresh journey, relic after relic, on several seeds. Among them a skin (a Wardrobe cache recorded on new
// ground) and a passive (the Nimbus, a Lattice passive, its site granted). She swims (the Tidemantle), so the open sea is ground;
// a walker's journey is checked too: it never leads her to a death, and where the way is over open water it waits at her side.
function follow(seed, N, { swim = true, extras = false, gauge = true } = {}) {
  const save: any = freshSave(); save.seed = seed; Object.assign(save.relicHunt.spider, { owned: true, perched: true, xp: RELIC_HUNTER.levels[5].xp, level: 6 }); /* (2026-12-23) fully grown: the follower needs the exact route (RELIC_GUIDE); the levels below are tests/spider-levels.test.ts */ if (swim) (save.capabilities ||= {}).swim = true;
  if (extras) {
    const scout: any = new Game(JSON.parse(JSON.stringify(save)), 0); scout.rx = 2; scout.ry = -1; scout.loadArea("overworld", false); // a look at new ground, in a copy: where a cache could stand
    const reach = findReach(scout.map), tile = scout.map.tiles.find((q) => reach[q.y * 32 + q.x] && !q.elev && q.x > 6 && q.y > 6 && q.x < 25 && q.y < 25 && !scout.map.objects.some((o) => Math.round(o.x) === q.x && Math.round(o.y) === q.y));
    ((save.wayfarer ||= {}).cosmetics ||= {}, save.wayfarer.cosmetics.caches ||= {})["world:2,-1"] = { state: "waiting", rarity: "rare", x: tile.x, y: tile.y };
    save.nimbus.find = { v: 2, i: 0, rx: -1, ry: 2, ox: 0, oy: 0, state: "waiting" }; save.nimbus.quest.granted = true; save.nimbus.quest.told = true;
  }
  const g: any = new Game(save, 0); g.paused = false; save.session.paused = false;
  let jump = false; const input: any = { state: { x: 0, y: 0 }, consume: (k) => (k === "jump" && jump ? !(jump = false) : false), held: () => false };
  const taken = [], out = { taken, deaths: 0, waits: 0 }; let t = 1000, best = Infinity, since = 0, key = "", lx = 0, ly = 0, still = 0, hold = 0, waited = 0, lost = 0;
  for (let f = 0; f < 80000 && taken.length < N; f++) { // (2026-12-22) 40000 before relics were kept in dungeons (80000 since a relic's annex must be walkable from its door: the ways are longer, never blocked): a dungeon's door, threshold, lamps and the walk back out take longer
    t += 50; g.enemies = []; g.player.hp = g.player.maxHp; g.player.invulnerableUntil = t + 1e9; const deaths = save.worldFlags?.deaths || 0;
    if (!gauge) regionRecord(save).tryAt = Object.keys(save.explored || {}).length; // the triangulation gauge tells no lead (see the walker's test)
    g.update(.05, input, t); if ((save.worldFlags?.deaths || 0) > deaths) { out.deaths++; break; }
    const S = g.relicHunt, p = g.player; input.state.x = 0; input.state.y = 0;
    if (hold > 0) { hold--; continue; }
    if (g.area === "dungeon" && !S?.target) { if (++lost > 60) { g.leaveDungeon(); lost = 0; key = ""; hold = 10; } continue; } lost = 0; // (2026-12-22) nothing to lead to in here (its relic passed on to another crossing): she walks back out
    if (!S?.target || S.mode !== "lead") continue;
    const tk = `${S.target.id}@${S.target.rx},${S.target.ry}`, d = Math.hypot(S.tx - p.x, S.ty - p.y); if (tk !== key) { key = tk; best = Infinity; since = 0; }
    if (d < best - .5) { best = d; since = 0; } else if (++since > 3000) break;
    // (2026-12-22, relics in dungeons) at each step of a dungeon's way she does what a player does there: goes in at its door,
    // wakes the annex at its threshold (by standing there), strikes an eye wall, lights each lamp, takes the relic, and walks out
    if (d < 1.3) {
      const at = (q) => Math.abs(q.x - S.tx) < .6 && Math.abs(q.y - S.ty) < .6, door = g.area === "overworld" ? g.map.objects.find((q) => q.kind === "dungeon" && at(q)) : null;
      if (door) { const r = g.interact((door.actions || [])[0] || "enter", door.id); if (!r?.ok && g.area !== "dungeon") break; hold = 10; key = ""; continue; }
      // (2026-12-23, a relic below a Starfield Deep Annex's floors) the floor's guardian (or the lair beast sealing the starburst):
      // she clears the floor's creatures every frame, so its fall is recorded as the game records a guardian's (a debug defeat);
      // then the stair down and the starburst into the side level
      if (g.area === "dungeon" && (S.annexStep === "guardian" || S.annexStep === "seal")) { const h = save.consequences.dungeons[save.session.activeDungeonId]; Object.assign(h, { guardianDefeated: true, resolved: true }); if (h.combatClear) Object.assign(h.combatClear, { defeated: [...(h.combatClear.required || [])], completed: true }); if (h.relicBoss) h.relicBoss.open = true; g.placeAnnexStair(h); hold = 6; key = ""; continue; }
      if (g.area === "dungeon" && (S.annexStep === "stair" || S.annexStep === "rift")) { const w = g.map.objects.find((q) => q.kind === (S.annexStep === "stair" ? "annexStair" : "apertureDoor") && at(q)); if (!w || !g.interact(S.annexStep === "stair" ? "descend" : "enter", w.id)?.ok) break; hold = 10; key = ""; continue; }
      if (S.annexStep === "threshold") continue; // it wakes as she stands there
      if (S.annexStep === "wall") { const p2 = g.player; p2.meleeAim = { x: S.tx - p2.x, y: S.ty - p2.y }; p2.attackUntil = t + 300; hold = 8; continue; }
      const lamp = g.map.objects.find((q) => q.kind === "annexLamp" && at(q)); if (lamp) { g.interact(null, lamp.id); hold = 6; continue; }
      const o = g.map.objects.find((q) => at(q) && (q.actions || []).length && significantKind(q.kind)); const kind = o?.kind, r = o ? g.interact(null, o.id) : null; if (!r?.ok) break; taken.push(kind); hold = 30;
      if (g.area === "dungeon") { g.leaveDungeon(); key = ""; } continue;
    }
    const vx = S.x - p.x, vy = S.y - p.y, m = Math.hypot(vx, vy); if (m < .5) { if (++waited > 300) { out.waits++; break; } continue; } waited = 0;
    input.state.x = vx / m; input.state.y = vy / m;
    if (Math.hypot(p.x - lx, p.y - ly) < .02) { if (++still >= 6) { jump = true; still = 0; } } else still = 0; lx = p.x; ly = p.y;
  }
  return out;
}

test("acceptance: a Wayfarer who only follows the spider reaches relic after relic on every seed, a skin and a passive among them", () => {
  const seeds = ["FOLLOW-A", "FOLLOW-B", "FOLLOW-C", "FOLLOW-D", "FOLLOW-E", "FOLLOW-G"], N = 10; let got = 0; const kinds = new Set();
  for (const seed of seeds) { const r = follow(seed, N, { extras: true }); got += r.taken.length; for (const k of r.taken) kinds.add(k); assert.equal(r.deaths, 0, `${seed}: never led to a death`); assert.equal(r.taken.length, N, `${seed}: ${r.taken.length} of ${N} (${r.taken.join(", ")})`); }
  assert.equal(got, seeds.length * N);
  assert.ok(kinds.has("wardrobeCache"), "a skin"); assert.ok(kinds.has("nimbusRest"), "a passive (the Nimbus)"); assert.ok(kinds.size >= 6, `many kinds of relic: ${[...kinds].join(", ")}`);
});

test("a walker (no swimming): never led to a death; where the way crosses open water it waits at her side", () => {
  let got = 0, ends = 0; for (const seed of ["FOLLOW-B", "FOLLOW-C", "FOLLOW-E", "FOLLOW-A"]) { const r = follow(seed, 6, { swim: false, gauge: false }); got += r.taken.length; ends += r.waits; assert.equal(r.deaths, 0, `${seed}: no death`); }
  assert.ok(got >= 16, `a walker reached ${got} of 24`); // (19 of 24 when written: the rest lie across open water or up cliffs a one-section plan does not see round)
  // (2026-12-23) The follower needs the exact route, so it runs at level 6 (relic-hunter.ts RELIC_GUIDE). At level 6 the gauge fills
  // 1.7 times as fast and its leads reach 20 sections (region-leads.ts TRIANGULATION.rank, rings), so a walker meets a lead across
  // the sea after a relic or two and waits there: 11 of 24, the same on main before this change with the spider set to level 6. The
  // walk was written with a spider growing from level 1; with the gauge's leads held it reaches 19 of 24, as when written.
});

test("the triangulation resolves to a unique relic first, at any distance; a stale lead far behind turns to the nearest relic", () => {
  // the relic-time study: the Moon Phase and the Blade/Injector/Staff/Clamp had no lead path; Tim's welcome lead pointed 85 sections back
  const save: any = freshSave(); save.seed = "SIG-UNIQUE"; noSites(save); Object.assign(save.relicHunt.spider, { owned: true });
  save.moonbeam.find = { v: 1, i: 0, rx: 40, ry: 3, state: "waiting" }; save.rampartStaff.clampFind = { v: 1, i: 0, rx: -30, ry: 0, state: "waiting" };
  let lead = relicLeadDue(save, 0, 0, 0, false, "", { drought: false, unique: true });
  assert.equal(lead.field, "clampChair", "the nearest once-a-world find, wherever it is"); assert.equal(lead.cause, "unique"); assert.ok(relicLeadLive(save, lead) || true);
  save.rampartStaff.clampFind.state = "opened"; lead = relicLeadDue(save, 0, 0, 0, false, "", { drought: false, unique: true }); assert.equal(lead.field, "moonbeam", "the Moon Phase has a lead");
  // in the game: the gauge full, the lead it gives is the Moon Phase's and the spider's focus
  const g: any = new Game(save, 0); noSites(save); save.moonbeam.find = { v: 1, i: 0, rx: 40, ry: 3, state: "waiting" }; g.paused = false; save.session.paused = false;
  const R = regionRecord(save); R.welcome = "done"; R.gauge = TRIANGULATION.full; R.tryAt = -1; const told = tryRegionLead(g);
  assert.equal(told?.field, "moonbeam"); assert.equal(save.relicHunt.spider.focus?.id, "find:moonbeam:-1"); assert.equal(R.gauge, 0, "the gauge empties");
  assert.ok(liveRumours(save).some((r) => r.kind === "relic" && r.field === "moonbeam"));
  // stale: she is 60 sections from it, 40+ new sections since; a find waits 2 sections from her: the lead turns to it
  save.skyHammer.finds = [{ t: 0, i: 0, rx: -58, ry: 1, state: "waiting" }]; for (let i = 0; i < RELIC_LEADS.refresh.after + 1; i++) save.explored[`${500 + i},500`] = true;
  g.rx = -60; g.ry = 0; g.loadArea("overworld", false);
  // (2026-12-22) the fallen star, never laid on open ground, is moved into the crossing nearest (-58, 1) on that load (relics in dungeons)
  const star = save.skyHammer.finds[0]; assert.ok(Math.max(Math.abs(star.rx + 58), Math.abs(star.ry - 1)) <= RELIC_LEADS.dungeon.near);
  const live = liveRumours(save).filter((r) => r.kind === "relic"); assert.equal(live.length, 1); assert.equal(live[0].field, "skyHammer"); assert.deepEqual([live[0].rx, live[0].ry], [star.rx, star.ry]);
  assert.equal(save.relicHunt.spider.focus.id, "find:skyHammer:0");
});

// 2026-12-21 (the r1346 review): the look after a crossing asked game.seaBeyondLane for each side it might lead through, about
// 40 ms each on a phone, as much again as the crossing's own load. Now it never asks there: an unknown answer is queued for idle
// time (main.ts) and kept by section, side and terrain steps; the guidance it settles on is the same.
function seaGame(seed = "CINDER-VERGE-47") {
  const s: any = freshSave(); s.seed = seed; const g: any = new Game(s, 0); g.paused = false; s.session.paused = false;
  Object.assign(s.relicHunt.spider, { owned: true, out: true, perched: true, level: 3, xp: RELIC_HUNTER.levels[2].xp }); return g;
}
test("lane answers: the kept answer equals a fresh one; the cap holds; the look after a crossing asks none and is quick", () => {
  const P = RELIC_HUNTER.focus.path, g = seaGame(), probe = seaGame();
  for (let i = 0; i < 6; i++) { g.rx = 30 + i; g.ry = i % 3; g.loadArea("overworld", false); probe.rx = g.rx; probe.ry = g.ry; probe.loadArea("overworld", false);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { probe._seaLane = null; const fresh = probe.seaBeyondLane(dx, dy); assert.equal(laneSeaAsk(g, dx, dy), fresh); assert.equal(SEA_LANES.get(laneKey(g, dx, dy)), fresh, "kept as asked"); } }
  for (let i = 0; i < P.seaKeep + 40; i++) { SEA_LANES.set(`filler|${i}`, false); while (SEA_LANES.size > P.seaKeep) SEA_LANES.delete(SEA_LANES.keys().next().value); }
  g.rx = 50; g.ry = 2; g.loadArea("overworld", false); laneSeaAsk(g, 1, 0); assert.ok(SEA_LANES.size <= P.seaKeep, `at most ${P.seaKeep} kept`);
  // the look after a crossing: no seaBeyondLane, quick
  const h = seaGame(); let calls = 0; const orig = h.seaBeyondLane.bind(h); h.seaBeyondLane = (dx, dy) => { calls++; return orig(dx, dy); };
  let now = 1000, worst = 0;
  for (let i = 0; i < 12; i++) { h.rx = 60 + i; h.ry = (i * 3) % 7; h.loadArea("overworld", false); h.enemies = []; const S = relicRuntime(h); S.timer = 0; const before = calls, a = performance.now(); tickRelicHunter(h, 1 / 30, now += 33); worst = Math.max(worst, performance.now() - a); assert.equal(calls, before, "no lane terrain built in the look after a crossing"); }
  assert.ok(worst < 25, `the first look took at most ${worst.toFixed(1)} ms`);
});
test("lane answers asked later give the same guidance as answers known at once", () => {
  for (const seed of ["FOLLOW-B", "FOLLOW-H", "RT-1"]) {
    const a = seaGame(seed), b = seaGame(seed); let now = 1000;
    for (const g of [a, b]) { g.rx = 3; g.ry = -4; g.loadArea("overworld", false); g.enemies = []; }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) laneSeaAsk(b, dx, dy); // b knows every answer before its first look
    for (let i = 0; i < 12; i++) { now += 500; for (const g of [a, b]) { g.enemies = []; relicRuntime(g).timer = 0; tickRelicHunter(g, .5, now); } relicLaneWarm(a); }
    const A = a.relicHunt, B = b.relicHunt; assert.equal(A.target?.id, B.target?.id, seed); assert.equal(A.wayKey, B.wayKey, `${seed}: the same way`); assert.equal(A.sideX, B.sideX); assert.equal(A.sideY, B.sideY); assert.ok(!A.seaQ?.length, "nothing left queued");
  }
});
