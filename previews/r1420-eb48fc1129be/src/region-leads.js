// Region Leads, phase 1 (Tim, 2026-12-11). The Relic Hunter drives relic hunting by itself: no quest menu, no objectives. Pure
// data and rules over the save; relic-hunter-run.ts runs them on the Game, relic-hunter-render.ts draws the cache.
//
// REGION FAMILIES (REGION_FAMILIES): the world's region types and biomes fall into eight families (desert, peaks, water, frost,
// forest, fire, fen, strange). The heartland round Ember Refuge, plain wild ground and civilised land belong to none. familyOf
// reads a section at the landscape version its atlas entry pins (familyAt), memoised.
//
// THE TRIANGULATION GAUGE (TRIANGULATION): every new section explored, every crossing or structure first entered, every first
// clear and every kill fills the gauge a little (scaled by the spider's level), and adds the same to a per-family weight from
// where it happened (older weight decays as new weight comes in). New ground counts for more: a section counts once, an entry
// once per id, a clear once; kills fall off per area. When the gauge is full and no relic lead stands, a lead fires in the
// family weighted most that still has an eligible site, and the gauge empties. It supersedes the old drought lead; tracker
// leads (relic-hunter.ts relicLeadDue) keep their priority. Kills fill the gauge only: they never teach the spider (Tim's rule).
//
// THE PICK: hash(seed, "region-relic:v1", family, n) over the family's catalogue (REGION_CATALOGUE), skipping what is owned or
// already told or granted. A thematic one-a-world or one-a-tier find still waiting nearby is pointed at where it already lies
// (never moved, never told twice). Otherwise a new relic cache (a "regionCache" record, registered with relic-hunter.ts so the
// spider senses it and the lead plumbing follows it) holds, in order: a relic-tier copy of a thematic item already held
// (treasure-annex.ts treasuredItem), an unheld loot form (H.ANNEX_TREASURE.forms), the next Reliquary passive (nextFromPool), or
// a relic of any form.
//
// THE SITE: the first section in seeded outward rings (TRIANGULATION.rings, widened by level) round where the lead fires that is
// unexplored and unseen, of the family at the current LANDSCAPE_VERSION, and may host (no town, hamlet, open-sea heart or
// far-domain heart: waymark-guides.ts guideHostable; no Listener town; no other waiting find). Its tile is chosen on first sight,
// as the section's last object (FIND_PLACE reachable ground); a section that cannot host passes it to the next candidate. No
// site within the cap: no lead. Ground already seen never changes. Treasure annexes are never a lead target.
//
// SAVE: save.relicHunt.region (additive at schema 14; ensureRegionLeads in freshSave and migrateSave; unknown fields kept):
//   { v: 1, gauge, weights: { family: weight }, n (leads fired), seen (the highest lead told), sites: [site], told: [keys],
//     kills: { area: count }, entered: [ids], welcome: "pending" | "done", tryAt }
//   site { t (its lead number), family, rx, ry, i (candidate index), ox, oy, cap, state "waiting" | "opened" | "gone", pick, x?, y?, place? }
import { RELIC_ARMOR_IDS } from "./relic-armor.js?v=r1420-eb48fc1129be"; // relic armour (2026-12-24)
import { hashSeed } from "./random.js?v=r1420-eb48fc1129be";
import { sectionRegion, biomeFor, regionName, REGIONS, LANDSCAPE_VERSION, FIND_PLACE, reachableFindTile, openSeaGlance } from "./landscape.js?v=r1420-eb48fc1129be";
import { guideHostable } from "./waymark-guides.js?v=r1420-eb48fc1129be";
import { townAt } from "./hometowns.js?v=r1420-eb48fc1129be";
import { registerRelicSource, findRecord, wayWords, hunterLevel, RELIC_LEADS, RELIC_RECORDS, installRehome, rehomeOn, laidFind, eachSite, findObjectFor, annexHome, deepHome, deepOn, crossingUntouched, registerFindObject, keptSkinHunt } from "./relic-hunter.js?v=r1420-eb48fc1129be";

const f = Object.freeze;
const plain = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const whole = (v, d = 0) => { const n = Number(v); return Number.isFinite(n) && n >= 0 ? Math.floor(n) : d; };
const num = (v, d = 0) => { const n = Number(v); return Number.isFinite(n) && n >= 0 ? n : d; };
const int = (v) => Number.isInteger(v);
const cheb = (dx, dy) => Math.max(Math.abs(dx), Math.abs(dy));

// ---------------------------------------------------------------- data
// The families. `regions`: region types (landscape.ts REGIONS.types and the versioned region grounds); `biomes`: biomeFor's
// biomes, read where the region says nothing (wild ground) and, for open water, before the region.
export const REGION_FAMILIES = f({
  desert: f({ name: "the deserts", regions: f(["desert", "oasis", "savanna", "salt", "pillars", "strata"]), biomes: f(["desert"]) }),
  peaks: f({ name: "the peaks", regions: f(["mountains", "ranges", "fells"]), biomes: f(["mountains"]) }),
  water: f({ name: "the waters", regions: f(["sea", "isles", "lakes", "reef", "terraces"]), biomes: f(["sea", "isles", "lake", "coast"]) }),
  frost: f({ name: "the frost", regions: f(["frost", "glacier", "floes"]), biomes: f([]) }),
  forest: f({ name: "the forests", regions: f(["forest", "jungle", "karst", "amber", "petrified", "fungal"]), biomes: f([]) }),
  fire: f({ name: "the firelands", regions: f(["volcanic", "magma", "ashfields", "emberlands", "obsidian"]), biomes: f([]) }),
  fen: f({ name: "the fens", regions: f(["swamp", "fog"]), biomes: f(["swamp", "blight"]) }),
  strange: f({ name: "the strange lands", regions: f(["alien", "crystal", "glasslands", "biomech", "marrow", "lunar", "regolith", "reckoning", "dream"]), biomes: f(["alien"]) }),
});
export const FAMILY_IDS = f(Object.keys(REGION_FAMILIES));
// Ground that belongs to no family: civilised land (the Lantern Wards, the Calcine, an overland castle). Plain wild ground falls
// to its biome, and has no family when the biome has none.
export const FAMILY_NONE = f({ regions: f(["wild", "wards", "homeworld"]), biomes: f(["castle"]), water: f(["sea", "isles", "lake", "coast"]) });
const REGION_TO = new Map(), BIOME_TO = new Map();
for (const id of FAMILY_IDS) { for (const r of REGION_FAMILIES[id].regions) REGION_TO.set(r, id); for (const b of REGION_FAMILIES[id].biomes) BIOME_TO.set(b, id); }

// Every number of the gauge, the pick and the site.
export const TRIANGULATION = f({
  v: 1,
  full: 100, // the gauge
  // a new section, a first entry, a first clear; and the notable foes (Tim, 2026-12-11: ordinary creatures and Corridor breaches
  // fill nothing): a major threat (any foe the game announces as MAJOR THREAT: e.boss), a guardian or warden, a world beast or boss
  fill: f({ section: 4, entry: 8, clear: 20, threat: 10, guardian: 12, beast: 25 }),
  killDecay: .8, // each further notable kill in the same area counts this much of the last (so one spot cannot be farmed)
  killAreas: 24, // areas whose kill counts are kept
  enteredMax: 256, // crossing and structure ids remembered as entered (their histories also count visits)
  rank: f([1, 1.1, 1.2, 1.35, 1.5, 1.7]), // gauge fill by the spider's level (1 to 6)
  weightDecay: .99, // every gauge point filled multiplies the older family weights by this
  weightFloor: .05, // weights below this are dropped
  rings: f({ min: 6, max: f([12, 14, 16, 17, 18, 20]) }), // sections (Chebyshev) round where a lead fires; the far edge by level
  zone: f([3, 3, 2, 2, 1, 1]), // the Atlas area's difficulty by level (leads.ts RUMOUR_ZONE.radius: 4, 3 or 2 sections)
  retry: 5, // new sections between two searches that found nothing (a full gauge waits for a site)
  welcomeMin: 12, // explored sections a journey needs for its one welcome lead on update
  memo: 16384, // family lookups remembered (cleared when full)
  told: 256, picks: 256, sitesMax: 12, // bounded lists
  key: "region-relic:v1", ringKey: "region-site:v1", spotKey: "region-cache-at:v1",
});
// Each family's catalogue: the thematic world finds (the save field of each; relic-hunter.ts RELIC_RECORDS plus the Greatbow's
// shrine, registered below). `copy`: how to make the item a relic-tier copy is cut from, once the original is held.
export const REGION_CATALOGUE = f({
  water: f(["bendersGourd", "stormWinder"]),
  peaks: f(["cloudfront", "asceticHeaddress", "atlasStone", "architectsCompass"]), // the Architect's Compass's cairn (2026-12-12)
  desert: f(["driversWhip", "zipcaster"]),
  fen: f(["plagueMines"]),
  forest: f(["greatbow", "infectorMite"]),
  fire: f(["skyHammer"]),
  strange: f(["striderRig", "sentinelRig"]),
  frost: f(["nunchaku"]),
});
// The rewards' helpers (treasure-annex.ts, world-finds.ts, progression.ts and each find's item maker) are handed over once by
// relic-hunter-run.ts (installRegionHooks), so this module stays light for types.ts to import (no import cycle at load).
const H = { crossing: null, deep: null, skinsLeft: () => false, ANNEX_TREASURE: { forms: [] }, treasuredItem: null, nextFromPool: () => null, grantWorld: () => null, ownedV0: () => false, copy: {} };
export function installRegionHooks(h) { Object.assign(H, h); }
const COPY = new Proxy({}, { get: (_, k) => H.copy[k] });
export const REGION_CACHE = f({
  kind: "regionCache", field: "regionCache", site: "a relic cache",
  name: "Brass-bound cache", opened: "Brass-bound cache (empty)", open: "Open the cache",
});
export const REGION_WORDS = f({
  banner: "THE RELIC HUNTER HAS A LEAD",
  title: "The Relic Hunter has a lead",
  detail: (region, way) => `something of ${region} · head ${way}`,
  text: (region, way) => `The Relic Hunter's lens turns and holds: something of ${region} waits, ${way}.`,
  welcome: (region, way) => `The Relic Hunter stirs on your shoulder and turns its lens ${way}: something of ${region} waits there.`,
  hunt: "Let's hunt for it",
  card: (region, way) => `The Relic Hunter has a lead: something of ${region}, ${way}.`,
  dust: (n) => `The cache held only lumen dust (${n}).`,
  consolation: 3,
});

// The Greatbow's shrine joins the finds the spider senses and leads can point at (no placement changes), and the caches.
registerRelicSource({ kind: "greatbowShrine", cls: "relic", field: "greatbow", site: "a hunter's shrine" });
registerRelicSource({ kind: "compassCairn", cls: "relic", field: "architectsCompass", site: "an architect's cairn" }); // the Architect's Compass (2026-12-12)
registerRelicSource({ kind: REGION_CACHE.kind, cls: "relic", field: REGION_CACHE.field, tiered: true, site: REGION_CACHE.site, get: (save) => (plain(save?.relicHunt?.region) ? save.relicHunt.region : null), key: "sites", noLead: true });

// ---------------------------------------------------------------- families
const memo = new Map();
// The family of a section laid at landscape version `lv`, or null. Memoised (a few region and noise lookups each).
export function familyOf(seed, rx, ry, lv = LANDSCAPE_VERSION) {
  const key = `${seed}|${lv}|${rx},${ry}`; if (memo.has(key)) return memo.get(key);
  let fam = null;
  if (!(Math.hypot(rx + .5, ry + .5) < REGIONS.heartland)) {
    const biome = biomeFor(seed, rx, ry, lv), region = lv >= 4 ? sectionRegion(seed, rx, ry, lv).type : "wild";
    const civilised = biome === "castle" || (region !== "wild" && FAMILY_NONE.regions.includes(region));
    if (civilised) fam = null;
    else if (region === "wild" || FAMILY_NONE.water.includes(biome)) fam = BIOME_TO.get(biome) || null; // wild ground by its biome; open water reads as water whatever region it lies in
    else fam = REGION_TO.get(region) || BIOME_TO.get(biome) || null;
  }
  if (memo.size >= TRIANGULATION.memo) memo.clear(); memo.set(key, fam); return fam;
}
// The landscape version a section is (or will be) laid at: its atlas pin, or the current version for ground not yet seen.
export const sectionVersion = (save, rx, ry) => { const a = save?.atlas?.[`${rx},${ry}`]; return a ? (Number(a.landscapeVersion) || 0) : LANDSCAPE_VERSION; };
export const familyAt = (save, rx, ry) => familyOf(save?.seed, rx, ry, sectionVersion(save, rx, ry));
export const familyMemoSize = () => memo.size;
// The region's name, for a lead's words.
export function regionWords(save, rx, ry) {
  const lv = sectionVersion(save, rx, ry);
  if (lv >= 4 && !(Math.hypot(rx + .5, ry + .5) < REGIONS.heartland)) return regionName(save?.seed, sectionRegion(save?.seed, rx, ry, lv));
  const fam = familyOf(save?.seed, rx, ry, lv); return fam ? REGION_FAMILIES[fam].name : "the wilds";
}

// ---------------------------------------------------------------- the save
export function ensureRegionLeads(save, from = undefined, fresh = false) {
  if (!plain(save?.relicHunt)) return null;
  const had = plain(save.relicHunt.region) && !(from !== undefined && !plain(from?.relicHunt?.region)), raw = had ? save.relicHunt.region : {};
  const weights = {}; if (plain(raw.weights)) for (const k of FAMILY_IDS) { const w = num(raw.weights[k]); if (w > 0) weights[k] = w; }
  const kills = {}; if (plain(raw.kills)) for (const [k, v] of Object.entries(raw.kills).slice(-TRIANGULATION.killAreas)) if (typeof k === "string" && k.length <= 240) kills[k] = whole(v);
  const sites = (Array.isArray(raw.sites) ? raw.sites : []).filter((q) => plain(q) && int(q.t) && int(q.rx) && int(q.ry) && FAMILY_IDS.includes(q.family)).map((q) => ({ ...q, state: ["waiting", "opened", "gone"].includes(q.state) ? q.state : "gone" }));
  const strings = (list, max) => (Array.isArray(list) ? list : []).filter((q) => typeof q === "string" && q.length <= 240).slice(-max);
  save.relicHunt.region = { ...raw, v: TRIANGULATION.v, gauge: Math.min(TRIANGULATION.full, num(raw.gauge)), weights, n: whole(raw.n), seen: whole(raw.seen), sites: keepSites(sites), told: strings(raw.told, TRIANGULATION.told), picks: strings(raw.picks, TRIANGULATION.picks), kills, entered: strings(raw.entered, TRIANGULATION.enteredMax), welcome: fresh ? "done" : raw.welcome === "done" ? "done" : "pending", tryAt: int(raw.tryAt) ? raw.tryAt : -1 };
  return save.relicHunt.region;
}
// Waiting sites are always kept; the rest only the last few.
function keepSites(list) { const done = list.filter((q) => q.state !== "waiting"); const drop = new Set(done.slice(0, Math.max(0, list.length - TRIANGULATION.sitesMax))); return list.filter((q) => !drop.has(q)); }
export const regionRecord = (save) => (plain(save?.relicHunt?.region) && save.relicHunt.region.v === TRIANGULATION.v && Array.isArray(save.relicHunt.region.sites) ? save.relicHunt.region : ensureRegionLeads(save));
const exploredCount = (save) => Object.keys(plain(save?.explored) ? save.explored : {}).length;

// ---------------------------------------------------------------- filling the gauge
// `kind`: section, entry, clear, kill, boss or beast; `family`: where it happened (null: the gauge only). `level`: the spider's.
// Returns the amount added.
export function regionFill(save, kind, family = null, level = 1, scale = 1) {
  const R = regionRecord(save); if (!R) return 0; const T = TRIANGULATION;
  const amount = (T.fill[kind] || 0) * (T.rank[Math.max(0, Math.min(T.rank.length - 1, (level | 0) - 1))] || 1) * Math.max(0, scale);
  if (!(amount > 0)) return 0;
  R.gauge = Math.min(T.full, R.gauge + amount);
  if (family && REGION_FAMILIES[family]) {
    const k = Math.pow(T.weightDecay, amount);
    for (const id of Object.keys(R.weights)) { R.weights[id] *= k; if (R.weights[id] < T.weightFloor) delete R.weights[id]; }
    R.weights[family] = (R.weights[family] || 0) + amount;
  }
  return amount;
}
// Foe `e` felled in `area`: a notable one (notableFoe) fills the gauge, diminishing per area; any other adds nothing and is not
// counted. Returns the amount added. Never gives the spider experience.
export function regionKill(save, area, family, level = 1, e = null) {
  const kind = notableFoe(e); if (!kind) return 0;
  const R = regionRecord(save); if (!R) return 0; const key = String(area || "").slice(0, 240), n = R.kills[key] || 0;
  delete R.kills[key]; R.kills[key] = n + 1; const keys = Object.keys(R.kills); if (keys.length > TRIANGULATION.killAreas) delete R.kills[keys[0]];
  return regionFill(save, kind, family, level, Math.pow(TRIANGULATION.killDecay, n));
}
// Which notable foe `e` is for the gauge (TRIANGULATION.fill), or null: ordinary creatures fill nothing. Corridor breaches never
// count (their foes and wardens carry apertureEncounter; they come all the time), nor summons, illusions, passing beasts or
// anything that pays no rewards. Then a world beast or boss; a guardian or warden (a crossing's gate warden and the other
// dungeon roles that end or guard one, a pack guardian, a Margin or Fracture Warden, the Hollow Marshal, Rift Colossus and Gate
// Revenant, a building's, Pentagon's, Far Array's or domain's boss); and any other foe the game calls a MAJOR THREAT (main.ts
// shows that banner for e.boss: every rift boss, and whatever is tagged so later, counts with no change here).
export const NOTABLE_ROLES = f(["gateWarden", "objectiveGuardian", "wingMiniboss", "finalBoss"]);
export const NOTABLE_KINDS = f(["hollowMarshal", "riftColossus", "gateRevenant"]);
export function notableFoe(e) {
  if (!e || e.apertureEncounter || e.summonedBy || e.illusion || e.astralCompanionOf || e.passingBeast || e.noRewards || e.ally) return null;
  if (e.worldBeast || e.worldBoss || e.questingBeast) return "beast";
  if (e.marginWarden || e.fracWarden || e.packGuardian || e.buildingGuardian || e.pentBoss || e.farArrayBoss || e.domainBoss || NOTABLE_ROLES.includes(e.dungeonRole) || NOTABLE_KINDS.includes(e.kind)) return "guardian";
  if (e.boss) return "threat";
  return null;
}
// A crossing or structure entered: true the first time for its id (the gauge fills; the caller teaches the spider).
export function regionEntered(save, id) {
  const R = regionRecord(save); if (!R || typeof id !== "string" || !id || R.entered.includes(id)) return false;
  R.entered.push(id.slice(0, 240)); if (R.entered.length > TRIANGULATION.enteredMax) R.entered.shift(); return true;
}
export const regionFull = (save) => (regionRecord(save)?.gauge || 0) >= TRIANGULATION.full;
// The families to try, weighted most first (then the family here).
export function familyOrder(save, here = null) {
  const R = regionRecord(save), out = Object.keys(R?.weights || {}).filter((k) => R.weights[k] > 0).sort((a, b) => R.weights[b] - R.weights[a] || (a < b ? -1 : 1));
  if (here && !out.includes(here)) out.push(here); return out;
}

// ---------------------------------------------------------------- the pick
const waitingRec = (q) => q?.state === "waiting" && int(q.rx) && int(q.ry);
const held = (save, field) => { const rec = save?.[field]; if (!plain(rec)) return false; if (Array.isArray(rec.finds)) return rec.finds.some((q) => q?.state === "opened"); return rec.find?.state === "opened" || rec.unlocked === true; };
// The nearest waiting record of a thematic find within `cap` of (ox, oy): { field, t, q }, or null.
function waitingFind(save, field, ox, oy, cap) {
  const rec = save?.[field]; if (!plain(rec)) return null; let best = null, bd = Infinity;
  const look = (q, t) => { if (!waitingRec(q)) return; const d = cheb(q.rx - ox, q.ry - oy); if (d > cap || d >= bd) return; bd = d; best = { field, t, q }; };
  if (Array.isArray(rec.finds)) { for (const q of rec.finds) if (plain(q)) look(q, int(q.t) ? q.t : 0); } else if (plain(rec.find) && (field !== "moonbeam" || rec.v === 1)) look(rec.find, -1);
  return best && findRecord(save, field, best.t) === best.q ? best : null; // only a record the lead plumbing can follow
}
// What a lead in `family` would be: { kind: "find", field, t, q } (an existing find, pointed at where it lies), or a cache's
// content { kind: "copy", field } | { kind: "form", key } | { kind: "passive", id } | { kind: "relic", key }. Deterministic.
const pickHash = (save, family, n) => hashSeed(`${save?.seed}:${TRIANGULATION.key}:${family}:${n}`);
function findPick(save, family, n, ox, oy, cap) {
  const told = new Set(regionRecord(save).told), finds = [];
  for (const field of REGION_CATALOGUE[family] || []) { const w = waitingFind(save, field, ox, oy, cap); if (w && !told.has(`find:${field}:${w.t}`)) finds.push(w); }
  if (!finds.length) return null; const w = finds[pickHash(save, family, n) % finds.length]; return { kind: "find", field: w.field, t: w.t, q: w.q };
}
export function regionPick(save, family, n, ox = 0, oy = 0, cap = TRIANGULATION.rings.max[0]) {
  const R = regionRecord(save), list = REGION_CATALOGUE[family] || [], h = pickHash(save, family, n), picks = new Set(R.picks);
  const found = findPick(save, family, n, ox, oy, cap); if (found) return found;
  const copies = list.filter((field) => COPY[field] && held(save, field) && !picks.has(`copy:${field}`));
  if (copies.length) return { kind: "copy", field: copies[h % copies.length] };
  const forms = H.ANNEX_TREASURE.forms.filter((q) => !H.ownedV0(save, `gear:${q.key}`) && !picks.has(`form:${q.key}`));
  if (forms.length) return { kind: "form", key: forms[h % forms.length].key };
  const passive = H.nextFromPool(save); if (passive && !picks.has(`passive:${passive}`)) return { kind: "passive", id: passive };
  return { kind: "relic", key: H.ANNEX_TREASURE.forms[h % H.ANNEX_TREASURE.forms.length].key };
}
const pickKey = (p) => p.kind === "find" ? `find:${p.field}:${p.t}` : p.kind === "copy" ? `copy:${p.field}` : p.kind === "form" ? `form:${p.key}` : p.kind === "passive" ? `passive:${p.id}` : null;

// ---------------------------------------------------------------- land reach (RELIC_LEADS.rehome.land; 2026-12-21, follow-up)
// Whether she can walk from (ox, oy) to (rx, ry) over land: a best-first walk over sections, 4-way, within `box` sections of her,
// through every section whose middle is not open sea (landscape.ts openSeaGlance, one sample a section, the island test far-array.ts
// counts land by; a section seen before open sea existed, with no `seaVersion` on its atlas entry, is land, as game.ts reads it).
// Bounded: at most `budget` sections opened a question; a walk that runs out of budget counts as reachable (a preference only:
// it never refuses a site). The answer is the same whatever was asked before (the sea answers kept per place only save work).
const LAND_KEEP = 4, lands = new Map();
export function landReach(save, ox, oy, box = RELIC_LEADS.rehome.land.box) {
  const seed = save?.seed, key = `${seed}|${ox},${oy}|${box}`, kept = lands.get(key); if (kept) return kept;
  const N = 2 * box + 1, out = { seed, ox, oy, box, N, sea: new Uint8Array(N * N), atlas: save?.atlas || {}, mark: new Uint32Array(N * N), stamp: 0 };
  if (lands.size >= LAND_KEEP) lands.delete(lands.keys().next().value); lands.set(key, out); return out;
}
function seaAt(L, i) {
  const v = L.sea[i]; if (v) return v === 2; const x = i % L.N, y = (i - x) / L.N, rx = L.ox - L.box + x, ry = L.oy - L.box + y, a = L.atlas[`${rx},${ry}`];
  const s = (!a || !!a.seaVersion) && openSeaGlance(L.seed, rx, ry); L.sea[i] = s ? 2 : 1; return s;
}
export function landHas(L, rx, ry) {
  const N = L.N, tx = rx - L.ox + L.box, ty = ry - L.oy + L.box; if (tx < 0 || ty < 0 || tx >= N || ty >= N) return true;
  const goal = ty * N + tx, c0 = L.box * N + L.box; if (goal === c0) return true; if (seaAt(L, goal)) return false;
  const stamp = ++L.stamp, M = L.mark, budget = RELIC_LEADS.rehome.land.budget, h = (i) => { const x = i % N, y = (i - x) / N; return Math.abs(x - tx) + Math.abs(y - ty); };
  const open = [c0]; M[c0] = stamp; let opened = 0;
  while (open.length) {
    let b = 0; for (let k = 1; k < open.length; k++) if (h(open[k]) < h(open[b])) b = k; const i = open[b]; open[b] = open[open.length - 1]; open.pop();
    if (i === goal) return true; if (++opened > budget) return true;
    const x = i % N, y = (i - x) / N;
    for (let k = 0; k < 4; k++) { const nx = x + (k === 0 ? 1 : k === 1 ? -1 : 0), ny = y + (k === 2 ? 1 : k === 3 ? -1 : 0); if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue; const j = ny * N + nx; if (M[j] === stamp) continue; M[j] = stamp; if (!seaAt(L, j)) open.push(j); }
  }
  return false;
}
// The land preference for a new placement round (ox, oy): null while she owns a boat (an island is as near), else her land reach.
export const landFor = (save, ox, oy) => (save?.boat?.owned === true ? null : landReach(save, ox, oy));

// ---------------------------------------------------------------- the site
// The k-th section of the Chebyshev ring of radius d round (0, 0), k in [0, 8d).
function ringAt(d, k) { const s = 2 * d, side = Math.floor(k / s), j = k % s; return side === 0 ? [-d + j, -d] : side === 1 ? [d, -d + j] : side === 2 ? [d - j, d] : [-d, d - j]; }
// The candidate with global index i (rings from TRIANGULATION.rings.min outward, each from a seeded start), or null past the cap.
function candidate(seed, n, ox, oy, i, cap) {
  let k = i; for (let d = TRIANGULATION.rings.min; d <= cap; d++) { const m = 8 * d; if (k < m) { const s = hashSeed(`${seed}:${TRIANGULATION.ringKey}:${n}:${d}`) % m, [x, y] = ringAt(d, (k + s) % m); return { rx: ox + x, ry: oy + y }; } k -= m; }
  return null;
}
const candidates = (cap) => { let c = 0; for (let d = TRIANGULATION.rings.min; d <= cap; d++) c += 8 * d; return c; };
// Whether a section may hold a new cache now (cheap tests first).
function hostable(save, rx, ry, family) {
  const key = `${rx},${ry}`; if (save?.explored?.[key] || save?.atlas?.[key]) return false;
  if (familyOf(save?.seed, rx, ry, LANDSCAPE_VERSION) !== family) return false;
  if (townAt(save, rx, ry) || anyFindAt(save, rx, ry)) return false;
  return guideHostable(save?.seed, "shrine", rx, ry);
}
function anyFindAt(save, rx, ry) {
  for (const R of RELIC_RECORDS) { const rec = save?.[R.field]; if (!plain(rec)) continue; const list = Array.isArray(rec.finds) ? rec.finds : [rec.find]; for (const q of list) if (waitingRec(q) && q.rx === rx && q.ry === ry) return true; }
  if (waitingRec(save?.greatbow?.find) && save.greatbow.find.rx === rx && save.greatbow.find.ry === ry) return true;
  if (waitingRec(save?.architectsCompass?.find) && save.architectsCompass.find.rx === rx && save.architectsCompass.find.ry === ry) return true;
  for (const k of [...RELIC_ARMOR_IDS, "goldenNeedle"]) { const q = save?.[k]?.find; if (waitingRec(q) && q.rx === rx && q.ry === ry) return true; } // relic armour's sites (relic-armor-find.ts)
  return (regionRecord(save)?.sites || []).some((q) => q.state === "waiting" && q.rx === rx && q.ry === ry);
}
// The first candidate from index `from` for each family wanted (one pass over the rings), stopping early once `families[0]` (the
// first choice) is found, or with `any`, once any is. Returns Map family -> { rx, ry, i }. Cost: the region lookup per candidate
// (cheap); the biome (the costly part of familyOf) only where the region could be a family wanted.
export function regionSites(save, families, n, ox, oy, cap, from = 0, any = false, land = null) {
  const want = new Set(families), out = new Map(), total = candidates(cap), water = want.has("water"), seed = save?.seed, top = families[0];
  // (RELIC_LEADS.rehome.land) a site she cannot walk to is swapped for one of its own ring (as far from her) she can, if any
  const dry = (c, fam) => { if (!land || landHas(land, c.rx, c.ry)) return c; let k = c.i, d = TRIANGULATION.rings.min; while (k >= 8 * d) { k -= 8 * d; d++; } const start = c.i - k;
    for (let j = 1; j < 8 * d; j++) { const i = start + (k + j) % (8 * d); if (i < from) continue; const q = candidate(seed, n, ox, oy, i, cap); if (!q || !landHas(land, q.rx, q.ry) || save?.explored?.[`${q.rx},${q.ry}`] || save?.atlas?.[`${q.rx},${q.ry}`]) continue; if (familyOf(seed, q.rx, q.ry, LANDSCAPE_VERSION) === fam && hostable(save, q.rx, q.ry, fam)) return { rx: q.rx, ry: q.ry, i }; }
    return c; };
  for (let i = from; i < total && out.size < want.size; i++) {
    const c = candidate(seed, n, ox, oy, i, cap); if (!c) break; const key = `${c.rx},${c.ry}`; if (save?.explored?.[key] || save?.atlas?.[key]) continue;
    if (!water && !memo.has(`${seed}|${LANDSCAPE_VERSION}|${key}`)) { const t = sectionRegion(seed, c.rx, c.ry, LANDSCAPE_VERSION).type; if (t !== "wild" && !want.has(REGION_TO.get(t))) continue; } // no family wanted can be here
    const fam = familyOf(seed, c.rx, c.ry, LANDSCAPE_VERSION); if (!fam || !want.has(fam) || out.has(fam)) continue;
    if (hostable(save, c.rx, c.ry, fam)) { out.set(fam, dry({ rx: c.rx, ry: c.ry, i }, fam)); if (any || fam === top) break; }
  }
  return out;
}
export const ringCap = (level) => { const M = TRIANGULATION.rings.max; return M[Math.max(0, Math.min(M.length - 1, (level | 0) - 1))]; };
export const zoneDifficulty = (level) => { const Z = TRIANGULATION.zone; return Z[Math.max(0, Math.min(Z.length - 1, (level | 0) - 1))]; };

// ---------------------------------------------------------------- a lead
// The lead due now at (ox, oy), or null: the gauge full (or `welcome`), and a family with something to point at. On success the
// lead is fired: the gauge empties, the lead's number rises and is kept as told, the pick is reserved, a cache site is recorded.
// Returns { id, kind: "relic", cause, field, t, rx, ry, zd, family, name, text, detail, banner }.
export function regionLeadFire(save, ox, oy, { welcome = false, level = 1, here = null } = {}) {
  const R = regionRecord(save); if (!R) return null;
  if (!welcome && R.gauge < TRIANGULATION.full) return null;
  const n = R.n + 1, cap = ringCap(level), land = landFor(save, ox, oy), order = welcome ? [...new Set([here, ...familyOrder(save)].filter(Boolean))] : familyOrder(save, here);
  const fams = order.length ? order : (welcome ? [...FAMILY_IDS] : []);
  let chosen = null, pick = null, site = null;
  // an existing thematic find within reach, in the first family that has one
  for (const fam of fams) { const p = findPick(save, fam, n, ox, oy, cap); if (p) { chosen = fam; pick = p; break; } }
  if (!chosen) {
    let sites = regionSites(save, fams, n, ox, oy, cap, 0, welcome && !order.length, land);
    if (welcome && !sites.size && order.length) sites = regionSites(save, FAMILY_IDS, n, ox, oy, cap, 0, true, land); // a welcome lead takes the nearest family that has ground
    const list = welcome && !order.some((q) => sites.has(q)) ? [...sites.entries()].sort((a, b) => a[1].i - b[1].i).map((q) => q[0]) : fams;
    for (const fam of list) if (sites.has(fam)) { chosen = fam; site = sites.get(fam); pick = regionPick(save, fam, n, ox, oy, cap); break; }
  }
  if (!chosen) { R.tryAt = exploredCount(save); return null; }
  const key = pickKey(pick); if (key) R.picks = [...R.picks, key].slice(-TRIANGULATION.picks);
  let at, field, t;
  if (pick.kind === "find") { at = { rx: pick.q.rx, ry: pick.q.ry }; field = pick.field; t = pick.t; R.told = [...R.told, `find:${field}:${t}`].slice(-TRIANGULATION.told); }
  else { const { q: _q, ...content } = pick; R.sites = keepSites([...R.sites, { t: n, family: chosen, rx: site.rx, ry: site.ry, i: site.i, ox, oy, cap, state: "waiting", pick: content, ...(land ? { land: RELIC_LEADS.rehome.land.v } : {}) }]); at = { rx: site.rx, ry: site.ry }; field = REGION_CACHE.field; t = n; }
  R.n = n; R.seen = Math.max(R.seen, n); R.gauge = 0; R.tryAt = -1; if (welcome) R.welcome = "done";
  const region = regionWords(save, at.rx, at.ry), way = wayWords(at.rx - ox, at.ry - oy);
  return { id: `relic:region:${n}`, kind: "relic", cause: welcome ? "welcome" : "region", field, t, rx: at.rx, ry: at.ry, zd: zoneDifficulty(level), family: chosen, name: RELIC_LEADS.name,
    text: welcome ? REGION_WORDS.welcome(region, way) : REGION_WORDS.text(region, way), detail: REGION_WORDS.detail(region, way), card: REGION_WORDS.card(region, way), banner: REGION_WORDS.banner };
}
// Whether a full gauge (or a pending welcome) may search again now (a search that found nothing waits TRIANGULATION.retry sections).
export function regionMayTry(save) { const R = regionRecord(save); return !!R && (R.tryAt < 0 || exploredCount(save) - R.tryAt >= TRIANGULATION.retry); }

// ---------------------------------------------------------------- laying a cache (game.ts loadArea, via relic-hunter-run.ts)
const HAZARD = /water|lava|pit|chasm|canyon|void|Gate|wall|Wall|sea|Sea|shoal|marsh|ice/;
const EDGE = 2, AWAY = 5;
function openTiles(map) {
  const width = map.width || Math.round(Math.sqrt(map.tiles.length)) || 32, height = Math.floor(map.tiles.length / width), entry = map.entry || { x: width / 2, y: height / 2 };
  const taken = new Set((map.objects || []).map((o) => `${Math.round(o.x)},${Math.round(o.y)}`)), spots = [];
  for (const tile of map.tiles) if (tile && !tile.blocked && !tile.environment && !tile.structure && !tile.chasm && !tile.elev && tile.x >= EDGE && tile.y >= EDGE && tile.x < width - EDGE && tile.y < height - EDGE && Math.hypot(tile.x - entry.x, tile.y - entry.y) >= AWAY && !taken.has(`${tile.x},${tile.y}`) && !HAZARD.test(String(tile.kind))) spots.push(tile);
  return spots;
}
export const regionCacheObject = (s) => ({ id: `region-cache:${s.t}`, kind: REGION_CACHE.kind, name: s.state === "opened" ? REGION_CACHE.opened : REGION_CACHE.name, x: s.x, y: s.y, t: s.t, family: s.family,
  state: s.state === "opened" ? "opened" : "closed", actions: s.state === "opened" ? [] : ["open"], actionLabels: { open: REGION_CACHE.open } });
// Passes a site that cannot be laid to its next candidate (the same rings, from the next index); none left: the site is gone and
// the gauge is full again. Returns the site.
export function regionSiteNext(save, s) {
  const R = regionRecord(save); const next = regionSites(save, [s.family], s.t, s.ox, s.oy, s.cap, s.i + 1, false, s.land >= 1 ? landReach(save, s.ox, s.oy) : null).get(s.family);
  if (next) { s.rx = next.rx; s.ry = next.ry; s.i = next.i; } else { s.state = "gone"; R.gauge = TRIANGULATION.full; R.tryAt = -1; }
  return s;
}
// Lays the caches of section (rx, ry) as its last objects. `firstSeen`: the section had no atlas entry before this load (a cache
// is only ever placed on ground seen for the first time). Returns the objects laid.
export function layRegionSites(map, save, rx, ry, firstSeen) {
  const R = regionRecord(save); if (!R || !map?.tiles?.length) return [];
  const out = [];
  for (const s of R.sites) {
    if (s.rx !== rx || s.ry !== ry || s.state === "gone") continue;
    if (!Number.isFinite(s.x)) {
      if (s.state !== "waiting") continue;
      const at = firstSeen && !map.settlement && !map.hamlet ? reachableFindTile(map, openTiles(map), hashSeed(`${save.seed}:${TRIANGULATION.spotKey}:${s.t}:${rx},${ry}`)) : null;
      if (!at) { regionSiteNext(save, s); continue; }
      s.x = at.x; s.y = at.y; s.place = FIND_PLACE.v;
    }
    if ((map.objects || []).some((o) => o.kind === REGION_CACHE.kind && o.t === s.t)) continue;
    const o = regionCacheObject(s); (map.objects ||= []).push(o); out.push(o);
  }
  return out;
}

// ---------------------------------------------------------------- opening one
// The cache's item (made when it is opened, at the Wayfarer's level, the same for the same lead).
export function regionCacheItem(save, s) {
  const base = `region:${s.t}`, p = s.pick || {};
  let form = null;
  if (p.kind === "copy" && COPY[p.field]) { const it = COPY[p.field](save); form = { key: p.field, name: it.name, property: it.property, slot: it.slot }; }
  else if (p.kind === "form" || p.kind === "relic") form = H.ANNEX_TREASURE.forms.find((q) => q.key === p.key) || null;
  if (!form) return null;
  if (typeof H.treasuredItem !== "function") return null; const item = H.treasuredItem(save, base, form);
  return { ...item, id: `region-${form.key}-${hashSeed(`${save?.seed}:${base}`).toString(36)}`, treasured: "region" };
}
// Opens a cache object. Returns { ok, first, message, notice?, item?, site? }. The site is marked opened in the same step as the grant.
export function openRegionCache(save, o, store) {
  const R = regionRecord(save), s = R?.sites.find((q) => q.t === o?.t && o?.kind === REGION_CACHE.kind);
  if (!s || o.id !== `region-cache:${s.t}` || o.x !== s.x || o.y !== s.y) return { ok: false, first: false, message: "Nothing here to open." };
  if (s.state === "opened") { Object.assign(o, { state: "opened", actions: [], name: REGION_CACHE.opened }); return { ok: true, first: false, message: "The cache is empty." }; }
  if (s.state !== "waiting") return { ok: false, first: false, message: "Nothing here to open." };
  let message, notice = null, item = null;
  if (s.pick?.kind === "passive") {
    let id = s.pick.id; notice = H.grantWorld(save, id, "R", "regionCache");
    if (!notice) { id = H.nextFromPool(save); notice = id ? H.grantWorld(save, id, "R", "regionCache") : null; } // already earned another way: the next one
    if (notice) { s.gave = { kind: "passive", id }; message = notice.text || "Something of the Corridor settles into you from the cache."; }
    else { save.materials ||= {}; save.materials.lumenDust = (Number(save.materials.lumenDust) || 0) + REGION_WORDS.consolation; message = REGION_WORDS.dust(REGION_WORDS.consolation); s.gave = { kind: "dust" }; }
  } else {
    item = regionCacheItem(save, s);
    if (!item) { save.materials ||= {}; save.materials.lumenDust = (Number(save.materials.lumenDust) || 0) + REGION_WORDS.consolation; message = REGION_WORDS.dust(REGION_WORDS.consolation); s.gave = { kind: "dust" }; }
    else { if (typeof store === "function" && store(item) === false) return { ok: false, first: false, message: "Your pack is full: make room to take what the cache holds." }; s.gave = { kind: s.pick.kind, id: item.id, name: item.name }; message = `${item.name}, relic-grade, is in your pack.`; }
  }
  s.state = "opened"; Object.assign(o, { state: "opened", actions: [], name: REGION_CACHE.opened });
  return { ok: true, first: true, message, notice, item, site: s };
}

// ---------------------------------------------------------------- re-homing (RELIC_LEADS.rehome; Tim, 2026-12-21)
// "You shouldn't be forced to go back to section one." A find a lead or a hunt names, still waiting and never laid, more than
// `reach` sections from her, is moved (the same record, in place) to new ground round her, of its own family where it has one.
// Nothing seen changes: only a record whose section was never seen with it moves, onto a section not yet explored or seen.
const FIELD_FAMILY = new Map(); for (const fam of FAMILY_IDS) for (const field of REGION_CATALOGUE[fam]) FIELD_FAMILY.set(field, fam);
export const fieldFamily = (field) => FIELD_FAMILY.get(field) || null;
const homeTotal = (B) => { let c = 0; for (let d = B.min; d <= B.max; d++) c += 8 * d; return c; };
// The candidate with index i of band `b` round (ox, oy) for find `field` (tier t): ring by ring from a seeded first ring of the band
// (so a find lands anywhere across the band, not always on its inner edge), wrapping to the band's inner rings; each ring from a
// seeded start.
export function homeCandidate(seed, field, t, ox, oy, b, i) {
  const B = RELIC_LEADS.rehome.bands[b], span = B.max - B.min + 1, first = hashSeed(`${seed}:${RELIC_LEADS.rehome.key}:ring:${field}:${t}:${ox},${oy}:${b}`) % span; let k = i;
  for (let j = 0; j < span; j++) { const d = B.min + ((first + j) % span), m = 8 * d; if (k < m) { const st = hashSeed(`${seed}:${RELIC_LEADS.rehome.key}:${field}:${t}:${ox},${oy}:${b}:${d}`) % m, [x, y] = ringAt(d, (k + st) % m); return { rx: ox + x, ry: oy + y }; } k -= m; }
  return null;
}
// The sections holding a waiting relic other than `self` (one pass over the records, once per search).
function takenSections(save, self) {
  const out = new Set(); eachSite(save, (field, t, site, rx, ry) => { if (!(self && rx === self.rx && ry === self.ry && field === self.field)) out.add(`${rx},${ry}`); });
  for (const q of regionRecord(save)?.sites || []) if (q.state === "waiting") out.add(`${q.rx},${q.ry}`);
  return out;
}
// The first section from candidate `from` that may hold find `field` (strict: of its family, when it has one). Returns
// { rx, ry, i, relaxed } or null. Bounded: at most `scan` candidates strictly, then the band again with any family.
// (RELIC_LEADS.rehome.land) `land`: a site she cannot walk to is swapped for one of its own ring (as far from her) she can.
function ringOf(seed, field, t, ox, oy, b, i) { const B = RELIC_LEADS.rehome.bands[b], span = B.max - B.min + 1, first = hashSeed(`${seed}:${RELIC_LEADS.rehome.key}:ring:${field}:${t}:${ox},${oy}:${b}`) % span; let k = i; for (let j = 0; j < span; j++) { const m = 8 * (B.min + ((first + j) % span)); if (k < m) return { start: i - k, m, k }; k -= m; } return null; }
function landSwap(save, field, t, ox, oy, b, r, land, ok) {
  if (!r || !land || landHas(land, r.rx, r.ry)) return r; const g = ringOf(save?.seed, field, t, ox, oy, b, r.i); if (!g) return r;
  for (let j = 1; j < g.m; j++) { const i = g.start + (g.k + j) % g.m, c = homeCandidate(save?.seed, field, t, ox, oy, b, i); if (c && landHas(land, c.rx, c.ry)) { const x = ok(c); if (x) return { ...r, ...x, rx: c.rx, ry: c.ry, i }; } }
  return r;
}
export function homeSite(save, field, t, ox, oy, b, from = 0, relaxed = false, land = null) {
  const H = RELIC_LEADS.rehome, seed = save?.seed, fam = fieldFamily(field), total = homeTotal(H.bands[b]);
  const taken = takenSections(save, { field, rx: NaN, ry: NaN }), pair = H.pairs[field], partner = pair ? findRecord(save, pair[0], -1) : null;
  const fits = (c, strict) => {
    const key = `${c.rx},${c.ry}`; if (save?.explored?.[key] || save?.atlas?.[key] || taken.has(key)) return false;
    if (partner && Number.isInteger(partner.rx) && Math.max(Math.abs(c.rx - partner.rx), Math.abs(c.ry - partner.ry)) < pair[1]) return false;
    if (strict && fam) {
      if (fam !== "water" && !memo.has(`${seed}|${LANDSCAPE_VERSION}|${key}`)) { const ty = sectionRegion(seed, c.rx, c.ry, LANDSCAPE_VERSION).type; if (ty !== "wild" && REGION_TO.get(ty) !== fam) return false; }
      if (familyOf(seed, c.rx, c.ry, LANDSCAPE_VERSION) !== fam) return false;
    } else if (Math.hypot(c.rx + .5, c.ry + .5) < REGIONS.heartland) return false;
    return !townAt(save, c.rx, c.ry) && guideHostable(seed, "shrine", c.rx, c.ry);
  };
  if (!relaxed && fam) { const end = Math.min(total, from + H.scan); for (let i = from; i < end; i++) { const c = homeCandidate(seed, field, t, ox, oy, b, i); if (c && fits(c, true)) return landSwap(save, field, t, ox, oy, b, { rx: c.rx, ry: c.ry, i, relaxed: false }, land, (q) => (fits(q, true) ? {} : null)); } from = 0; }
  for (let i = from; i < total; i++) { const c = homeCandidate(seed, field, t, ox, oy, b, i); if (c && fits(c, false)) return landSwap(save, field, t, ox, oy, b, { rx: c.rx, ry: c.ry, i, relaxed: true }, land, (q) => (fits(q, false) ? {} : null)); }
  return null;
}
// Re-homes find `field` (tier `t`, -1 one a world) round (ox, oy). Null when it may not move (not waiting, already laid, re-homing
// off); { q, moved: false } when it lies within `reach` (kept where the world laid it); { q, moved: true } when moved. The band is
// seeded by the journey's count of moves, so a reload repeats it.
// Phase 2: the first candidate from `from` whose section holds an ordinary crossing nobody has entered (H.crossing, installed by
// relic-hunter-run.ts from world.ts: its id and door object), no other relic's annex, outside the heartland, no town there, and
// not within a pair's `apart` of its partner. { rx, ry, i, in, door } or null. Ground seen is fine: only the crossing's inside,
// never generated, changes.
// (2026-12-21) The land preference is not applied here: an annex's crossing is kept as the world's crossing rolls chose it (its
// door and annex plan are its own; a swap would trade a crossing that keeps the relic for one that may not).
// The test a candidate crossing section must pass for find `field` (shared by homeCrossing and dungeonNear): a function of a
// candidate { rx, ry } that answers { in, door } or null. (2026-12-22) Never a section a hard place stands on (H.hard: a
// Pentagon's footprint; RELIC_LEADS.dungeon.never).
// (2026-12-23, RELIC_LEADS.deep) `deep`: also ask whether the crossing is a Starfield Deep Annex that can keep the relic below its
// floors (H.deep: game.ts deepRelicPlan); such a candidate answers { in: the side level, door, deep: { v, base, floor, boss? } }.
function crossingTest(save, field, deep = false) {
  const used = new Set(), pair = RELIC_LEADS.rehome.pairs[field], partner = pair ? findRecord(save, pair[0], -1) : null;
  eachSite(save, (f, tt, site) => { if (site) return; const q = findRecord(save, f, tt); const id = annexHome(q); if (id) used.add(id); const d = deepHome(q); if (d) used.add(d.base); });
  return (c) => { if (Math.hypot(c.rx + .5, c.ry + .5) < REGIONS.heartland || townAt(save, c.rx, c.ry)) return null;
    if (partner && Number.isInteger(partner.rx) && Math.max(Math.abs(c.rx - partner.rx), Math.abs(c.ry - partner.ry)) < pair[1]) return null;
    if (typeof H.hard === "function" && H.hard(save, c.rx, c.ry)) return null;
    const x = H.crossing(save, c.rx, c.ry); if (!x || used.has(x.id) || !crossingUntouched(save, x.id)) return null;
    const d0 = deep && typeof H.deep === "function" ? H.deep(save, x.id) : null, d = d0 && crossingUntouched(save, d0.annex) ? d0 : null; // its side level never entered either
    return d ? { in: d.annex, door: x.door, deep: { v: RELIC_LEADS.deep.v, base: x.id, floor: d.floor, ...(d.boss ? { boss: d.boss } : {}) } } : { in: x.id, door: x.door }; };
}
// Whether placement prefers a Deep Annex (rehome `v` 3: every journey from 2026-12-23 on load) and the hook is installed.
// (Tim, 2026-12-23: "not all relics and dungeons have to be this way... I like the variability") only a seeded share of placements
// (RELIC_LEADS.deep.share, per find and the place it is placed round) looks for a Deep Annex at all; the rest keep 1379's plain crossing.
const deepWanted = (save, field, t, ox, oy) => deepOn(save) && typeof H.deep === "function" && (hashSeed(`${save?.seed}:relic-deep:v1:${field}:${t}:${ox},${oy}`) % 1000) < RELIC_LEADS.deep.share * 1000;
// (2026-12-22) The ordinary crossing nearest (ox, oy) that may keep find `field`: its own section first, then ring by ring out to
// RELIC_LEADS.dungeon.near, each ring from a seeded start (so the same journey always finds the same one). Candidate i on.
// { rx, ry, i, in, door } or null.
// `land` (landFor: her walk from where she stands, null while she owns a boat): a crossing she can walk to first, then any, so a
// walker is never sent over the sea for a relic that lay on her side of it (the 1360 land preference).
// (2026-12-23, RELIC_LEADS.deep) Past the first crossing found, the search goes on `deep.rings` rings more (never past `near`) for
// a Deep Annex that can keep it (the same walk rule), and takes that one; else the first crossing, exactly as before.
export function dungeonNear(save, field, t, ox, oy, from = 0, land = null) {
  if (typeof H.crossing !== "function") return null; const deep = deepWanted(save, field, t, ox, oy), ok = crossingTest(save, field, deep), N = RELIC_LEADS.dungeon.near;
  for (const walk of land ? [true, false] : [false]) { let i = 0, first = null, stop = N;
    for (let d = 0; d <= stop; d++) {
      const m = d ? 8 * d : 1, st = d ? hashSeed(`${save?.seed}:${RELIC_LEADS.rehome.key}:dungeon:${field}:${t}:${ox},${oy}:${d}`) % m : 0;
      for (let k = 0; k < m; k++, i++) { if (i < from) continue; const [x, y] = d ? ringAt(d, (k + st) % m) : [0, 0], c = { rx: ox + x, ry: oy + y }, z = ok(c); if (!z || (walk && !landHas(land, c.rx, c.ry))) continue;
        if (!deep || z.deep) return { ...c, i, ...z }; if (!first) { first = { ...c, i, ...z }; stop = Math.min(N, d + RELIC_LEADS.deep.rings); } }
    }
    if (first) return first;
  }
  return null;
}
// Whether placement keeps relics in dungeons (rehome `v` 2 on the save: every journey from 2026-12-22 on load).
export const dungeonOn = (save) => Number(save?.relicHunt?.rehome?.v) >= RELIC_LEADS.dungeon.v;
export function homeCrossing(save, field, t, ox, oy, b, from = 0) {
  if (typeof H.crossing !== "function") return null;
  const deep = deepWanted(save, field, t, ox, oy), total = homeTotal(RELIC_LEADS.rehome.bands[b]), ok = crossingTest(save, field, deep); let first = null, end = total;
  for (let i = from; i < end; i++) {
    const c = homeCandidate(save?.seed, field, t, ox, oy, b, i); const x = c && ok(c); if (!x) continue;
    if (!deep || x.deep) return { rx: c.rx, ry: c.ry, i, ...x }; // (2026-12-23) a Deep Annex within `deep.scan` candidates past the first crossing, in the same band
    if (!first) { first = { rx: c.rx, ry: c.ry, i, ...x }; end = Math.min(total, i + 1 + RELIC_LEADS.deep.scan); }
  }
  return first;
}
export function rehomeFind(save, field, t, ox, oy) {
  const H = RELIC_LEADS.rehome, q = findRecord(save, field, t), RH = save?.relicHunt?.rehome;
  if (!rehomeOn(save) || !plain(RH) || !plain(q) || q.state !== "waiting" || !int(q.rx) || !int(q.ry) || laidFind(q)) return null;
  if (cheb(q.rx - ox, q.ry - oy) <= H.reach) return { q, moved: false };
  const n = whole(RH.n), far = (hashSeed(`${save.seed}:${H.key}:band:${field}:${t}:${n}`) % 1000) < H.farShare * 1000;
  let b = far ? 1 : 0, site = null; const land = landFor(save, ox, oy); // (RELIC_LEADS.rehome.land) a new placement prefers ground she can walk to
  if (findObjectFor(field) && (dungeonOn(save) || (hashSeed(`${save.seed}:${H.key}:annex:${field}:${n}`) % 1000) < H.annexShare * 1000)) site = homeCrossing(save, field, t, ox, oy, b) || (b === 1 ? homeCrossing(save, field, t, ox, oy, (b = 0)) : null); // phase 2: a treasure annex's prize
  if (!site) site = homeSite(save, field, t, ox, oy, b, 0, false, land);
  if (!site && b === 1) { b = 0; site = homeSite(save, field, t, ox, oy, b, 0, false, land); }
  if (!site) return null;
  const from = plain(q.home?.from) ? q.home.from : { rx: q.rx, ry: q.ry, i: whole(q.i) };
  q.home = { v: H.v, ox, oy, b, i: site.i, ...(site.relaxed ? { relaxed: true } : {}), ...(site.in ? { in: site.in, door: site.door, ...(site.deep ? { deep: site.deep } : {}) } : {}), ...(land ? { land: H.land.v } : {}), n, from }; q.rx = site.rx; q.ry = site.ry; delete q.place;
  RH.n = n + 1; return { q, moved: true };
}
// A re-homed find whose section could not host it: its next candidate round the same place. False (home dropped) when none is
// left; the find's own pass-on then takes it.
export function rehomePass(save, f, field, t = -1) {
  const h = f?.home; if (!plain(h) || !int(h.ox) || !int(h.oy)) return false;
  const land = h.land >= 1 ? landReach(save, h.ox, h.oy) : null; // placed with the land preference: its pass-ons keep it (a record placed before has none)
  if (typeof h.in === "string") { // phase 2: a crossing that cannot keep it (no annex could be planned, or its door is not there) passes it to the next crossing round the same place, else to open ground
    const next = h.near === true ? dungeonNear(save, field, t, h.ox, h.oy, whole(h.i) + 1) : homeCrossing(save, field, t, h.ox, h.oy, h.b === 1 ? 1 : 0, whole(h.i) + 1); // (2026-12-22) moved in near its own place: the next crossing nearest it
    if (next) { f.rx = next.rx; f.ry = next.ry; h.i = next.i; h.in = next.in; h.door = next.door; if (next.deep) h.deep = next.deep; else delete h.deep; delete f.x; delete f.y; delete f.place; return true; }
    delete h.in; delete h.door; delete h.deep; h.i = -1;
  }
  const b = h.b === 1 ? 1 : 0, site = homeSite(save, field, t, h.ox, h.oy, b, Number.isInteger(h.i) && h.i >= 0 ? h.i + 1 : 0, h.relaxed === true, land);
  if (!site) { delete f.home; return false; }
  f.rx = site.rx; f.ry = site.ry; h.i = site.i; if (site.relaxed) h.relaxed = true; delete f.x; delete f.y; delete f.place; return true;
}
// (2026-12-22, relics in dungeons) Records still waiting that were never laid and lie on open ground move into the crossing nearest
// their own place (dungeonNear), nearest her first, at most RELIC_LEADS.dungeon.perLoad an overworld load; one that no crossing
// near it can keep is passed over this session (`tried`, runtime, bounded). A laid record, one in a crossing already, and the
// fields in `keep` never move; the record keeps its state, so its one-time reward is given once. Returns the records moved.
const TRIED = new Set();
export function dungeonPass(save, rx, ry) {
  if (!dungeonOn(save) || save?.relicHunt?.spider?.owned !== true || typeof H.crossing !== "function") return []; /* (2026-12-22 review) only while the relic hunt is on: a journey without the spider finds each relic where the world laid it, as before */ const D = RELIC_LEADS.dungeon, list = [], boat = save?.boat?.owned === true;
  eachSite(save, (field, t, site, qrx, qry) => { if (site || D.keep.includes(field) || !findObjectFor(field)) return; const q = findRecord(save, field, t); if (!q || laidFind(q) || annexHome(q) || q.state !== "waiting") return;
    const k = `${save.seed}|${field}:${t}`, d = cheb(qrx - rx, qry - ry); if (d <= D.within && !TRIED.has(k)) list.push({ field, t, q, d, k }); });
  list.sort((a, b) => a.d - b.d || (a.field < b.field ? -1 : a.field > b.field ? 1 : a.t - b.t)); const out = [];
  for (const e of list.slice(0, D.perLoad)) {
    const { q, field, t } = e, c = dungeonNear(save, field, t, q.rx, q.ry, 0, boat ? null : landReach(save, q.rx, q.ry, D.near + 1)); /* (2026-12-22) a crossing on the same ground as its own place first: a relic a walker could reach stays one she can */ if (!c) { if (TRIED.size >= 512) TRIED.clear(); TRIED.add(e.k); continue; }
    const from = plain(q.home?.from) ? q.home.from : { rx: q.rx, ry: q.ry, i: whole(q.i) };
    q.home = { v: RELIC_LEADS.rehome.v, ox: q.rx, oy: q.ry, b: 0, i: c.i, near: true, in: c.in, door: c.door, ...(c.deep ? { deep: c.deep } : {}), n: whole(save.relicHunt.rehome.n), from }; q.rx = c.rx; q.ry = c.ry; delete q.place;
    out.push({ field, t, q });
  }
  return out;
}
installRehome({ move: rehomeFind, pass: rehomePass });
// The once-a-world find to re-home for a gauge's lead when none waits within reach: one never laid, its family weighted most first
// (`families`, familyOrder), then seeded among the rest. Returns { field } or null.
export function rehomeChoice(save, families = []) {
  const skip = RELIC_LEADS.unique.skip, cands = [];
  eachSite(save, (field, t, site) => { if (site || t >= 0 || skip.includes(field)) return; const q = findRecord(save, field, -1); if (q?.state === "waiting" && !laidFind(q)) cands.push(field); });
  if (!cands.length) return null;
  for (const fam of families) { const hit = cands.filter((c) => fieldFamily(c) === fam); if (hit.length) return { field: hit[hashSeed(`${save.seed}:${RELIC_LEADS.rehome.key}:pick:${whole(save.relicHunt?.rehome?.n)}`) % hit.length] }; }
  return { field: cands[hashSeed(`${save.seed}:${RELIC_LEADS.rehome.key}:pick:${whole(save.relicHunt?.rehome?.n)}`) % cands.length] };
}

// ---------------------------------------------------------------- hunted skins (RELIC_LEADS.skins; Tim, 2026-12-21)
// A Wardrobe cache the spider can hunt, made on demand round her (the re-homing bands, `annexShare` of them in a crossing's
// annex), registered as a relic source so the spider senses it, the picker lists it, a lead follows it and the pass-on moves it.
const SK = RELIC_LEADS.skins;
registerRelicSource({ field: SK.field, tiered: true, site: SK.site, get: (save) => (plain(save?.relicHunt?.skins) ? save.relicHunt.skins : null), key: "finds", noLead: true });
export const skinHunts = (save) => (Array.isArray(save?.relicHunt?.skins?.finds) ? save.relicHunt.skins.finds : []);
export const skinsLeft = (save) => H.skinsLeft(save) === true;
// The waiting hunted cache nearest (ox, oy), or null.
export function skinWaiting(save, ox, oy) { let best = null, bd = Infinity; for (const q of skinHunts(save)) if (q.state === "waiting") { const d = cheb(q.rx - ox, q.ry - oy); if (d < bd) { bd = d; best = q; } } return best; }
// Makes the next hunted cache round (ox, oy) while a skin is unowned: deterministic from the seed and the count made. The record, or null.
export function nextSkinHunt(save, ox, oy) {
  const R = save?.relicHunt?.skins; if (!plain(R) || !skinsLeft(save) || !rehomeOn(save)) return null; const t = whole(R.n), Hh = RELIC_LEADS.rehome;
  let b = (hashSeed(`${save.seed}:${SK.key}:band:${t}`) % 1000) < Hh.farShare * 1000 ? 1 : 0, site = null; const land = landFor(save, ox, oy);
  if (dungeonOn(save) || (hashSeed(`${save.seed}:${SK.key}:annex:${t}`) % 1000) < Hh.annexShare * 1000) site = homeCrossing(save, SK.field, t, ox, oy, b) || (b === 1 ? homeCrossing(save, SK.field, t, ox, oy, (b = 0)) : null);
  if (!site) site = homeSite(save, SK.field, t, ox, oy, b, 0, false, land); if (!site && b === 1) site = homeSite(save, SK.field, t, ox, oy, (b = 0), 0, false, land); if (!site) return null;
  const q = { t, rx: site.rx, ry: site.ry, state: "waiting", rarity: SK.rarity, home: { v: Hh.v, ox, oy, b, i: site.i, ...(site.relaxed ? { relaxed: true } : {}), ...(site.in ? { in: site.in, door: site.door, ...(site.deep ? { deep: site.deep } : {}) } : {}), ...(land ? { land: Hh.land.v } : {}), n: t, from: { rx: ox, ry: oy, i: 0 } } };
  R.finds.push(q); R.n = t + 1;
  if (R.finds.length > SK.max) { const k = R.finds.findIndex((p) => p.state === "opened" && !keptSkinHunt(p)); if (k >= 0) R.finds.splice(k, 1); } // an annex's opened cache is never dropped (relic-hunter.ts trimSkinHunts)
  return q;
}
// A hunted cache opened (game.ts, after cosmetics.ts openWardrobeCache gave its skin): its record is spent with it.
export function skinHuntOpened(save, site) { const m = /^hunt:(\d+)$/.exec(String(site || "")); if (!m) return null; const q = skinHunts(save).find((p) => p.t === Number(m[1])); if (q) q.state = "opened"; return q || null; }
export const skinHuntObject = (q) => ({ id: `wardrobe-cache:hunt:${q.t}`, kind: "wardrobeCache", site: `hunt:${q.t}`, rarity: q.rarity || SK.rarity, name: q.state === "opened" ? "A Wardrobe cache, opened" : "A Wardrobe cache", x: q.x, y: q.y, state: q.state === "opened" ? "opened" : "closed", actions: q.state === "opened" ? [] : ["open"] });
registerFindObject(SK.field, skinHuntObject);
// Lays the hunted caches of the open-world section (rx, ry) (relic-hunter-run.ts, as it loads): a tile chosen on ground seen for
// the first time; a section that cannot hold one passes it on round the same place. Returns the objects laid.
export function laySkinHunts(map, save, rx, ry, firstSeen) {
  const out = []; if (!map?.tiles?.length) return out;
  for (const q of skinHunts(save)) {
    if (q.state !== "waiting" || q.rx !== rx || q.ry !== ry || annexHome(q)) continue;
    if (!Number.isFinite(q.x)) {
      const at = firstSeen && !map.settlement && !map.hamlet ? reachableFindTile(map, openTiles(map), hashSeed(`${save.seed}:${SK.key}:at:${q.t}:${rx},${ry}`)) : null;
      if (!at) { rehomePass(save, q, SK.field, q.t); continue; }
      q.x = at.x; q.y = at.y; q.place = FIND_PLACE.v;
    }
    const o = skinHuntObject(q); if ((map.objects || []).some((p) => p.id === o.id)) continue; (map.objects ||= []).push(o); out.push(o);
  }
  return out;
}

// ---------------------------------------------------------------- the menu
export function regionStatus(save) {
  const R = regionRecord(save); if (!R) return null;
  return { gauge: Math.round((R.gauge / TRIANGULATION.full) * 100), n: R.n, level: hunterLevel(Number(save?.relicHunt?.spider?.xp) || 0), weights: { ...R.weights } };
}
