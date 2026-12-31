// The Relic Hunter's run and the relic leads, on the Game (relic-hunter.ts holds the data and rules). Each function takes the Game
// first, as quest-run.ts does; game.ts keeps a one-line hook for each: relicAreaLoaded at the end of loadArea, tickRelicHunter in
// the update loop, huntRelic for the "Let's hunt for it" card. Runtime lives on the Game (game.relicHunt: relic-hunter.ts
// relicHunterState, never saved; game.relicOffer: the card's offer); what must survive a reload is in save.relicHunt (the lock,
// perched, level and experience, the drought and the lead history).
import { recordRumour, liveRumours, rumourZone } from "./leads.js?v=r1563-88c45a92c294";
import { ensureLeads } from "./journey-start.js?v=r1563-88c45a92c294";
import { setCompassChoice, compassChoiceIs } from "./types.js?v=r1563-88c45a92c294";
import { ANNEX_TREASURE, treasuredItem, annexEligible } from "./treasure-annex.js?v=r1563-88c45a92c294";
import { nextFromPool, grantWorld } from "./world-finds.js?v=r1563-88c45a92c294";
import { ownedV0 } from "./progression.js?v=r1563-88c45a92c294";
import { whipItem } from "./drivers-whip.js?v=r1563-88c45a92c294";
import { minesItem } from "./plague-mines.js?v=r1563-88c45a92c294";
import { nunchakuItem } from "./tool-nunchaku.js?v=r1563-88c45a92c294";
import { gourdItem } from "./benders-gourd.js?v=r1563-88c45a92c294";
import { skyHammerItem } from "./sky-hammer.js?v=r1563-88c45a92c294";
import { stormWinderItem } from "./storm-winder.js?v=r1563-88c45a92c294";
import { asceticItem } from "./ascetic-headdress.js?v=r1563-88c45a92c294";
import { sentinelItem } from "./sentinel-rig.js?v=r1563-88c45a92c294";
import { zipItem } from "./zipcaster.js?v=r1563-88c45a92c294";
import { atlasItem } from "./atlas-stone.js?v=r1563-88c45a92c294";
import { cloudItem } from "./cloudfront.js?v=r1563-88c45a92c294";
import { greatbowItem } from "./greatbow-find.js?v=r1563-88c45a92c294";
import { compassItem } from "./architects-compass-find.js?v=r1563-88c45a92c294"; // the Architect's Compass (2026-12-12)
import { huntFieldFound, huntFieldRelic, RELIC_TRADE, relicFlagSet } from "./relic-trade.js?v=r1563-88c45a92c294"; // (2026-12-24) the picker: never-found first, found ones by name
import { dungeonPass } from "./region-leads.js?v=r1563-88c45a92c294"; // (2026-12-22) relics in dungeons
import { castleQuarterMay } from "./castles.js?v=r1563-88c45a92c294";
import { installRegionHooks, TRIANGULATION, REGION_WORDS, REGION_CACHE, regionRecord, regionFill, regionKill, regionEntered, regionLeadFire, regionMayTry, layRegionSites, openRegionCache, familyAt, notableFoe, familyOrder, rehomeFind, rehomeChoice, laySkinHunts, nextSkinHunt, skinWaiting, skinsLeft } from "./region-leads.js?v=r1563-88c45a92c294";
import { COSMETICS, ownsSkin } from "./cosmetics.js?v=r1563-88c45a92c294"; // Region Leads (2026-12-11)
import { apertureTier, crossingRolled, CROSSING_ROLLS, dungeonId } from "./world.js?v=r1563-88c45a92c294";
import { rng, hashSeed } from "./random.js?v=r1563-88c45a92c294";
import { mapWidth } from "./tool-kit.js?v=r1563-88c45a92c294";
import { RELIC_HUNTER, RELIC_LEADS, installRehome, ensureRelicHunt, takeGiftSay, relicFindsTick, relicLeadDue, relicLeadTold, relicLeadPlace, relicHunterState, senseRelic, hunterGain, hunterLearn, hunterStats, huntLock, huntRelease, revalidateLock, lockFor, relicSide, bandWord, findRecord, setFocus, wayWords, siteName, rehomeOn, laidFind, annexHome, deepHome, homePass, crossingUntouched, eachSite, chooseFocus, RELIC_UNREACH, markUnreachable, RELIC_WORDS, relicStep, stepWords, RELIC_GUIDE, guideFor, guideWords, guideText, guideDetail, guideWay, GUIDE_WAY_TEXT, leadFocusId, guideZone, RELIC_HUNT, leadHidden, unfoundOnly, repeatField, repeatLock } from "./relic-hunter.js?v=r1563-88c45a92c294"; // (2026-12-27) LEAD_VIEW: the leads view
import { nimbusRumour } from "./nimbus-find.js?v=r1563-88c45a92c294"; // a re-homed Nimbus's lead follows it (rehomeLive, followLeads)
import { LETHAL_KINDS, DEEP_WATER, sideWalled, wallSidesOf, fallDamage } from "./landscape.js?v=r1563-88c45a92c294";
import { canSwim } from "./water-traversal.js?v=r1563-88c45a92c294";
import { aboard } from "./boats.js?v=r1563-88c45a92c294";
import { PENTAGON, pentagonPlan, regionAt, pentagonLinkKey, pentagonCentre, pentagonAt } from "./pentagon.js?v=r1563-88c45a92c294"; // a Pentagon's relics (RELIC_LEADS.pent)
import { PAIR_LEADS } from "./injector-find.js?v=r1563-88c45a92c294"; import { MIND_LEADS } from "./skull-clamp-find.js?v=r1563-88c45a92c294"; // the pair leads' own words (followLeads)

// The rewards a lead's cache may hold (region-leads.ts): handed over once, here, where the heavy modules are already loaded.
// (2026-12-22, RELIC_LEADS.dungeon.never) a section a Pentagon's footprint covers never keeps a relic for its crossing (the hash
// alone, no section built). Labyrinths, castles, archaeology sites, dream halls and deep dungeons are never `allow`ed kinds:
// crossingAt reads only the plain dungeon entrance's roll, and treasure-annex.ts annexEligible refuses the rest.
const hardPlace = (save, rx, ry) => { const c = pentagonCentre(rx, ry); return (!!c && pentagonAt(save?.seed, c.cx, c.cy, () => true)) || !!castleQuarterMay(save?.seed, rx, ry); }; // a Pentagon's footprint, or a castle's quarter (its roll alone: a corner it may take is passed over)
installRegionHooks({ hard: hardPlace, crossing: crossingAt, skinsLeft: (save) => COSMETICS.some((c) => !ownsSkin(save, c.id)), ANNEX_TREASURE, treasuredItem, nextFromPool, grantWorld, ownedV0, copy: { driversWhip: whipItem, plagueMines: minesItem, nunchaku: nunchakuItem, bendersGourd: gourdItem, skyHammer: skyHammerItem, stormWinder: stormWinderItem, asceticHeaddress: asceticItem, sentinelRig: sentinelItem, zipcaster: zipItem, atlasStone: atlasItem, cloudfront: cloudItem, greatbow: greatbowItem, architectsCompass: compassItem } });
// Phase 2 (annexes): the ordinary crossing a section holds, from the hashes world.ts addDungeonLandmark lays it by (its roll, its spot,
// its door's id; no section built): { id, door } or null. A door not there after all (the section's ground had no spot for it) is
// found when the section loads, and the relic it was to keep passes on (annexDoorCheck).
function crossingAt(save, rx, ry) {
  const seed = save?.seed, gen = Number(save?.worldGeneration) || 1; if (!crossingRolled(seed, rx, ry, gen)) return null;
  const C = CROSSING_ROLLS[0], r = rng(`${seed}:${C.key}:g${gen}:${rx}:${ry}`); if (r() >= C.chance) return null; r();
  const door = `dungeon-g${gen}-${rx}-${ry}-${Math.floor(r() * 1e6)}`, id = dungeonId(seed, gen, rx, ry, door);
  return annexEligible(id, null) ? { id, door } : null;
}
const rec = (game) => (game.save?.relicHunt?.spider ? game.save.relicHunt : ensureRelicHunt(game.save));
const say = (game, title, detail) => { (game.questNotices ||= []).push({ title, detail, kind: "discovery" }); };
// A banner told while the journey is still opening (the Game made, no frame played yet) waits RELIC_LEADS.startDelay seconds of
// play: the arrival's own banners (the region, CROSSING REACHED) are shown straight away and would cover it.
const sayOnArrival = (game, S, title, detail) => { if (S.played) say(game, title, detail); else if (S.held.length < RELIC_LEADS.heldMax) S.held.push({ title, detail }); };
const facingOf = (p) => { const v = p?.lastMoveVector; if (v && Math.hypot(v.x, v.y) > .01) return v; return p?.facing === "up" ? UP : p?.facing === "left" ? LEFT : p?.facing === "right" ? RIGHT : DOWN; };
const UP = Object.freeze({ x: 0, y: -1 }), DOWN = Object.freeze({ x: 0, y: 1 }), LEFT = Object.freeze({ x: -1, y: 0 }), RIGHT = Object.freeze({ x: 1, y: 0 });
export const relicRuntime = (game) => (game.relicHunt ||= Object.assign(relicHunterState(), { wake: 0, played: false, held: [], heldIn: RELIC_LEADS.startDelay }));
// The station's runtime (RELIC_HUNTER.station; never saved: a resumed spider takes its station again from her place and its
// target within a second). bear: its bearing round her (radians, NaN until it leads); rad: its distance from her; head: its facing;
// lost: seconds since its target was lost; gl: the glances' places (fixed, RELIC_HUNTER.station.glance.max), glN how many, glI
// the one looked at (-1: none), glT, glPre, glSlow its timers, glAt when the last began (clock), glPrev the others counted at the
// last look; tgtId the target's id at the last look; jump, jumpLen, jumpH, jumpN a cue's hop; excited her nearness; clock its seconds.
export function stationReset(S) {
  if (!Array.isArray(S.gl)) { S.gl = []; for (let i = 0; i < RELIC_HUNTER.station.glance.max; i++) S.gl.push({ x: 0, y: 0, d: 0 }); S.glAt = -1e9; S.clock = 0; }
  S.bear = NaN; S.rad = 0; S.head = NaN; S.lost = RELIC_HUNTER.station.linger; S.glN = 0; S.glI = -1; S.glT = 0; S.glPre = 0; S.glSlow = 0; S.glPrev = 0;
  S.tgtId = ""; S.jump = 0; S.jumpLen = 1; S.jumpH = 0; S.jumpN = 1; S.excited = false;
  S.wayKey = ""; S.wayMap = null; S.wayOk = false; S.wayTile = -1; S.wx = NaN; S.wy = NaN; return S;
}
// A crossing made while it is out: its target and way are looked at again (the next look), its place round her kept.
export function stationCarry(S) {
  S.wayKey = ""; S.wayMap = null; S.wayOk = false; S.wayTile = -1; S.wx = NaN; S.wy = NaN; S.refKey = ""; S.glI = -1; S.glSlow = 0; S.lost = 0; S.excited = false; S.jump = 0; return S;
}
const stillOf = (game) => !!(game.presentation?.reduceMotion || game.presentation?.safeMode);

// ---------------------------------------------------------------- an area loaded
// The lock is re-validated (an object's hunt ends when its area is left; a world find's while it waits where it was), the senses
// start over, and in the open world: finds opened are counted (the drought, the spider's waking), a live lead follows its find
// if it moved, and a lead due is told (one at a time, RELIC_LEADS.gap apart).
export function relicAreaLoaded(game, area) {
  { const say = takeGiftSay(game.save); if (say) game.message = say; } // SPIDER_GIFTS: told once, on the first area after the gift
  const save = game.save; if (!save) return null; const R = rec(game), sp = R.spider, S = relicRuntime(game), key = game.areaStateId();
  if (sp.owned && revalidateLock(save, area, key)) game.message ||= RELIC_HUNTER.text.lost;
  S.map = null; S.timer = 0; game.relicOffer = null; const p = game.player;
  // (2026-12-21, steady spider) out already, it keeps its station across the crossing (its bearing and distance round her, carried
  // to her new place); only its way is planned again. Otherwise it starts on her shoulder, or out at her feet, as before.
  if (S.mode === "lead" && !sp.perched && Number.isFinite(S.bear) && Array.isArray(S.gl)) { stationCarry(S); if (p) { S.x = p.x + Math.cos(S.bear) * S.rad; S.y = p.y + Math.sin(S.bear) * S.rad; } }
  else { S.target = null; S.mode = sp.perched ? "perch" : "lead"; S.hop = 0; stationReset(S); if (p) { S.x = p.x; S.y = p.y; } }
  const fresh = game._relicNew === true, first = game._relicFirstSeen === true; game._relicNew = false; game._relicFirstSeen = false;
  if (area === "dungeon") { game.relicRift?.(); /* (2026-12-23) a Deep Annex relic's starburst asks no Aperture (game.ts relicRift; on a resume too) */ relicEntered(game); pentTickAll(save); return tryRegionLead(game); }
  if (area !== "overworld") return null;
  // Region Leads (Tim, 2026-12-11): the spider comes from Sela's first errand (quests.ts "relic-hunter"); the first relic opened
  // still wakes it, as before, on a journey that never ran the errand.
  if (relicFindsTick(save) === "joined") { sayOnArrival(game, S, RELIC_HUNTER.name.toUpperCase(), RELIC_HUNTER.text.joinedBanner); game.message = `${R.drought.hw > 1 ? RELIC_HUNTER.text.joinedLate : RELIC_HUNTER.text.joined} ${RELIC_HUNTER.text.holdHint}`; } // the old first-find wake: a fallback only
  if (fresh) relicExplore(game, "section", familyAt(save, game.rx, game.ry));
  annexDoorCheck(game);
  layRegionSites(game.map, save, game.rx, game.ry, first); laySkinHunts(game.map, save, game.rx, game.ry, first); // and a hunted Wardrobe cache (RELIC_LEADS.skins) // a lead's cache, the section's last object, on ground first seen
  pentTickAll(save); layPentLeads(game); // a Pentagon's relics: a hall now complete is spent; a Pentagon seen within reach with relics unread gets its record
  dungeonPass(save, game.rx, game.ry); // (2026-12-22) a relic still waiting on open ground, never laid, moves into the crossing nearest its place
  followLeads(game); refreshLead(game); if (rehomeLive(game)) followLeads(game); // a stale lead turns first to a relic already near her; else its find, never laid, comes to her
  const tier = apertureTier(save.perception?.aperture || 0), reach = rehomeOn(save) ? RELIC_LEADS.rehome.reach : 0, ask = () => relicLeadDue(save, game.rx, game.ry, tier, liveRumours(save).some((r) => r.kind === "relic"), game.reliquaryArea?.(area) || "", { drought: false, reach }); // trackers first; the drought is the gauge's now
  let lead = ask();
  if (lead && reach && lead.cause === "tier" && Math.max(Math.abs(lead.rx - game.rx), Math.abs(lead.ry - game.ry)) > reach && rehomeFind(save, lead.field, lead.t, game.rx, game.ry)?.moved) lead = ask(); // a tier find far behind, never laid: it comes to new ground round her
  if (!lead) return tryRegionLead(game);
  const { detail, ...kept } = lead; recordRumour(save, kept, "relic-hunter"); relicLeadTold(save, lead, save.playSeconds); focusLead(game, lead);
  if (!leadHidden(save, lead)) { sayOnArrival(game, S, RELIC_LEADS.banner, detail); game.message ||= lead.text; } return lead; // LEAD_VIEW "unfound": a found kind's lead stands, unsaid
}
// Phase 2: a relic kept for a crossing of this section whose door is not on the loaded map (or whose crossing was entered before
// its annex was planned) passes on round the same place (region-leads.ts rehomePass); its lead and focus follow (followLeads).
// Every annex-kept record, a tier's or a hunted skin cache's too (2026-12-21 review: a skin cache whose door was missing waited
// forever and held the picker's next-skin row).
function annexDoorCheck(game) {
  const save = game.save, objs = game.map?.objects || [];
  eachSite(save, (field, t, site, rx, ry) => {
    if (site || rx !== game.rx || ry !== game.ry) return; const q = findRecord(save, field, t), id = annexHome(q); if (!id || laidFind(q)) return;
    const d = deepHome(q), kept = d ? crossingUntouched(save, id) && (crossingUntouched(save, d.base) || save.consequences?.dungeons?.[d.base]?.deepAnnex?.floor === 1) : crossingUntouched(save, id); // (2026-12-23) a Deep Annex relic: its side level not entered yet, its crossing untouched or a Deep Annex
    if (!objs.some((o) => o?.id === q.home.door && o.kind === "dungeon") || !kept) homePass(save, q, field, t);
  });
}
// A live lead whose find moved on (a town stood there, or the section could not hold its cache) follows it, and so does a compass
// pinned on it; a pin on a lead that is spent is let go (it would point at nothing).
// A pair's lead (injector-find.ts "bladePair", skull-clamp-find.ts "mindPair") names its partner find by its own words (`field`):
// the record it points at, so it follows a partner re-homed since (2026-12-21 review).
const WAY_TEXT = GUIDE_WAY_TEXT; // (2026-12-23) every level's words for a way (relic-hunter.ts RELIC_GUIDE)
const PAIR_RECORDS = Object.freeze({ bladePair: Object.freeze({ injector: "injectorCart", blade: "trephiningBlade" }), mindPair: Object.freeze({ clamp: "clampChair", staff: "rampartStaff" }) });
function pairLeadPlace(save, r) {
  const field = PAIR_RECORDS[r?.kind]?.[r.field], q = field ? findRecord(save, field, -1) : null;
  return q?.state === "waiting" && Number.isInteger(q.rx) && Number.isInteger(q.ry) ? { rx: q.rx, ry: q.ry } : null;
}
// A pair lead's words for its partner's place now, from where she stands (the module's own line), or null.
const PAIR_WORDS = Object.freeze({ bladePair: PAIR_LEADS, mindPair: MIND_LEADS });
function pairWords(r, at, game) {
  const P = PAIR_WORDS[r.kind]?.[r.field]; if (typeof P?.line !== "function") return null;
  const dx = at.rx - game.rx, dy = at.ry - game.ry; return P.line(wayWords(dx, dy), Math.max(Math.abs(dx), Math.abs(dy)));
}
// (2026-12-22) the Nimbus's lead too: a Nimbus re-homed (rehomeLive, a pick) takes its lead, its words and a pin with it.
const nimbusPlace = (save) => { const q = findRecord(save, "nimbus", -1); return q?.state === "waiting" && Number.isInteger(q.rx) && Number.isInteger(q.ry) ? { rx: q.rx, ry: q.ry } : null; };
function followLeads(game) {
  const save = game.save, live = liveRumours(save).filter((r) => r.kind === "relic" || r.kind === "nimbus" || Object.hasOwn(PAIR_RECORDS, r.kind));
  for (const r of live) {
    const at = r.kind === "relic" ? relicLeadPlace(save, r) : r.kind === "nimbus" ? nimbusPlace(save) : pairLeadPlace(save, r); if (!at || (at.rx === r.rx && at.ry === r.ry)) continue;
    const words = r.kind === "relic" ? null : r.kind === "nimbus" ? nimbusRumour(save, game.rx, game.ry, !!r.spider)?.text || null : pairWords(r, at, game); // (2026-12-21, follow-up) a pair's lead tells the way and distance to where its partner lies now
    const pinned = compassChoiceIs(save.guidance, { pin: { rx: r.rx, ry: r.ry, name: r.name } }), { rumour } = recordRumour(save, { ...r, rx: at.rx, ry: at.ry, ...(words ? { text: words } : {}) }, r.by || "relic-hunter", r.at);
    if (pinned) setCompassChoice(save, { pin: pinFor(save, rumour) });
  }
  const pin = save.guidance?.pin; if (pin?.name === RELIC_LEADS.name && !liveRumours(save).some((r) => r.kind === "relic" && r.rx === pin.rx && r.ry === pin.ry)) setCompassChoice(save, {});
  // (2026-12-22, Tim: "the relic spider is pointing to something like 27 sections out") a lead's words keep the way and distance
  // from where it was told; they are brought up to date from where she stands now, so the Journal never says "27 sections" at 4
  for (const r of liveRumours(save)) {
    if (r.kind !== "relic" || typeof r.text !== "string" || !WAY_TEXT.test(r.text)) continue; const q = r.cause === "reliquary" ? null : findRecord(save, r.field, Number.isInteger(r.t) ? r.t : -1);
    const at = q ? { rx: q.rx, ry: q.ry } : { rx: r.rx, ry: r.ry }, now = guideWords(save, leadFocusId(r), at.rx, at.ry, game.rx, game.ry); // (2026-12-23) as the spider at its level can tell it
    let text = r.text.replace(WAY_TEXT, now); if (q && annexHome(q) && !text.includes(RELIC_WORDS.within)) text = text.replace(/\.$/, ` (${RELIC_WORDS.within}).`);
    if (text !== r.text) { const L = save.leads?.rumours?.find((x) => x?.id === r.id); if (L) L.text = text; }
  }
  relicPinSync(game);
}
// (2026-12-23) A compass pinned on the relic lead keeps the Atlas mark of the spider's level (RELIC_GUIDE, relic-hunter.ts guideZone):
// the mark narrows as it grows, and the compass aims where the spider aims (the mark's middle), never at a seeded zone of its own.
export function relicPinSync(game) {
  const save = game.save, pin = save?.guidance?.pin; if (!pin || pin.name !== RELIC_LEADS.name) return false;
  const r = liveRumours(save).find((q) => q.kind === "relic" && q.rx === pin.rx && q.ry === pin.ry); if (!r) return false;
  const next = huntPin(save, r); if (JSON.stringify(next.zone || null) === JSON.stringify(pin.zone || null)) return false; setCompassChoice(save, { pin: next }); return true;
}
// The compass pin on a relic lead she hunts: its section, and the spider's own mark at its level (even level 1's wide one).
const huntPin = (save, r) => { const zone = guideZone(save, leadFocusId(r), r.rx, r.ry, true); return { rx: r.rx, ry: r.ry, name: RELIC_LEADS.name, ...(zone ? { zone } : {}) }; };
const compassOnHunt = (save, r) => { const pin = save.guidance?.pin; return !!r && !save.guidance?.follow && !save.guidance?.pick && !!pin && pin.rx === r.rx && pin.ry === r.ry && pin.name === RELIC_LEADS.name; };
const mapOn = (save) => !!guideFor(save).map; // the level marks the relic lead on the Atlas (a compass pin may follow it)
// A lead told is the spider's focus (RELIC_HUNTER.focus), unless she locked a hunt: a find's lead names its record (field, tier),
// a reliquary's its site.
export function focusLead(game, lead, pick = false) {
  const save = game.save; if (!lead || save?.relicHunt?.spider?.lock) return null;
  const was = save.relicHunt.spider.focus; if (!pick && (was?.by === "pick" || was?.by === "series")) return null; // (2026-12-22) a lead told later never takes a pick or a series's next step away: it waits its turn
  const L = lead.cause === "reliquary" ? { id: `${RELIC_HUNTER.significant.reliquary}:${lead.site}`, src: "find", field: RELIC_HUNTER.significant.reliquary, site: lead.site, rx: lead.rx ?? 0, ry: lead.ry ?? 0, name: "a reliquary", cls: "relic" }
    : { id: `find:${lead.field}:${Number.isInteger(lead.t) ? lead.t : -1}`, src: "find", field: lead.field, ...(Number.isInteger(lead.t) && lead.t >= 0 ? { t: lead.t } : {}), rx: lead.rx, ry: lead.ry, name: siteName(lead.field) || RELIC_LEADS.name, cls: "relic" };
  const fo = setFocus(save, { ...L, by: "lead" }); const S = relicRuntime(game); S.timer = 0; S.turnSaid = fo ? fo.id : S.turnSaid; return fo; // the lead's own banner tells it
}
// (2026-12-22, Tim: "if I go into Relic hunts and say hunt this relic, the spider should just start pointing to that relic"; then
// "the compass and the spider can be on two separate things... the spider is for relics") The relic the spider must be on now,
// lock-shaped with `by`, or null (then it keeps its own focus): her pick in Relic hunts (the live relic lead she chose: nothing but
// another pick or its finding ends it); else the live relic lead. Read from the leads and their records alone, never from the
// compass, so the two never fight. Asked at each look (never per frame); allocates a lock only when one is named.
function leadLock(save, r) {
  if (r.kind === "relic" && r.cause === "reliquary") { const s = save?.feats?.reliquary?.sites?.[r.site]; return s?.state === "waiting" && Number.isInteger(r.rx) ? { id: `${RELIC_HUNTER.significant.reliquary}:${r.site}`, src: "find", field: RELIC_HUNTER.significant.reliquary, site: r.site, rx: r.rx, ry: r.ry, name: "a reliquary", cls: "relic" } : null; }
  const field = r.kind === "relic" ? r.field : r.kind === "nimbus" ? "nimbus" : PAIR_RECORDS[r.kind]?.[r.field], t = r.kind === "relic" && Number.isInteger(r.t) ? r.t : -1;
  const q = typeof field === "string" ? findRecord(save, field, t) : null; if (q?.state !== "waiting" || !Number.isInteger(q.rx) || !Number.isInteger(q.ry)) return null;
  const name = siteName(field) || RELIC_LEADS.name; return { id: `find:${field}:${t}`, src: "find", field, ...(t >= 0 ? { t } : {}), rx: q.rx, ry: q.ry, name: annexHome(q) ? `${name} ${RELIC_WORDS.within}` : name, cls: "relic" }; // (2026-12-22) "a hermit's shrine in a dungeon"
}
export function liveFocus(game) {
  const save = game.save, live = liveRumours(save);
  for (const r of live) if (r.kind === "relic" && r.cause === "pick" && !leadHidden(save, r)) { const L = leadLock(save, r); if (L) return { ...L, by: "pick" }; }
  for (const r of live) if (r.kind === "relic" && !leadHidden(save, r)) { const L = leadLock(save, r); if (L) return { ...L, by: "lead" }; } // LEAD_VIEW: a hidden lead names no focus
  return null;
}
const pickOn = (save) => save?.relicHunt?.spider?.focus?.by === "pick";
// A live relic lead gone stale (RELIC_LEADS.refresh): `far` sections or more from her, told `after` new sections ago or more,
// and a relic she can take now `gain` sections nearer: the lead (the same rumour) is turned to that one, with a line; the focus
// and a compass pinned on it follow. Its old site stays a relic the spider knows.
const REFRESH_SKIP = Object.freeze([...RELIC_LEADS.unique.skip, RELIC_HUNTER.significant.skins, RELIC_HUNTER.significant.reliquary]);
function refreshLead(game) {
  const save = game.save, F = RELIC_LEADS.refresh, sp = save?.relicHunt?.spider; if (!sp?.owned || sp.lock) return null;
  const n = Object.keys(save.explored || {}).length; if (n - (Number(save.relicHunt.leads?.at) || 0) < F.after) return null;
  const r = liveRumours(save).find((q) => q.kind === "relic" && Number.isInteger(q.rx)); if (!r || r.cause === "pick") return null; // her own pick is never turned (2026-12-21)
  const dOld = Math.max(Math.abs(r.rx - game.rx), Math.abs(r.ry - game.ry)); if (dOld < F.far) return null;
  const c = chooseFocus(save, game.rx, game.ry, 16, 16, 32, null, null, "", true, REFRESH_SKIP); if (!c) return null; // a find a lead can name (not the Nimbus or a cache, which have their own; not a skin or a reliquary)
  const d = Math.max(Math.abs(c.rx - game.rx), Math.abs(c.ry - game.ry)); if (dOld - d < F.gain) return null;
  const way = wayWords(c.rx - game.rx, c.ry - game.ry), pinned = compassChoiceIs(save.guidance, { pin: { rx: r.rx, ry: r.ry, name: r.name } });
  const next = { ...r, cause: "refresh", field: c.field, rx: c.rx, ry: c.ry, text: guideText(save, RELIC_WORDS.retarget(c.name, way, d), c.id, c.rx, c.ry, game.rx, game.ry) }; if (Number.isInteger(c.t)) next.t = c.t; else delete next.t;
  const { rumour } = recordRumour(save, next, r.by || "relic-hunter", r.at); save.relicHunt.leads.at = n;
  const fo = sp.focus; if (fo && (fo.field === r.field && (fo.t ?? -1) === (Number.isInteger(r.t) ? r.t : -1))) setFocus(save, { ...c, by: "lead" }); // the focus follows only if it was on the old trail
  if (pinned) setCompassChoice(save, { pin: pinFor(save, rumour) });
  if (!leadHidden(save, rumour)) game.message ||= next.text; const S = relicRuntime(game); S.turnSaid = c.id; return rumour;
}
const pinFor = (save, r) => { const zone = rumourZone(save, r); return { rx: r.rx, ry: r.ry, name: r.name || RELIC_LEADS.name, ...(zone ? { zone } : {}) }; };
const spiderLevel = (game) => Number(game.save?.relicHunt?.spider?.level) || 1;
const spiderOut = (game) => !!game.save?.relicHunt?.spider?.owned; // once owned, always out (Tim, 2026-12-11: not an item)
const levelSay = (game, up) => { if (up) { say(game, `${RELIC_HUNTER.name.toUpperCase()} · LEVEL ${up}`, RELIC_HUNTER.text.level(up)); relicPinSync(game); } };
// Exploring fills the gauge and teaches the spider (`kind`: section, entry or clear), while it is out.
export function relicExplore(game, kind, family = null) {
  if (!spiderOut(game)) return 0; const save = game.save;
  const n = regionFill(save, kind, family, spiderLevel(game)); levelSay(game, hunterLearn(save, kind)); return n;
}
// A crossing or structure entered for the first time (its id, once; its history's first visit).
function relicEntered(game) {
  const save = game.save, id = save?.session?.activeDungeonId; if (!spiderOut(game) || typeof id !== "string") return 0;
  const h = save.consequences?.dungeons?.[id]; if (h && (Number(h.visits) || 0) > 1) return 0;
  if (!regionEntered(save, id)) return 0; const at = game.questSection?.() || { rx: game.rx, ry: game.ry };
  return relicExplore(game, "entry", familyAt(save, at.rx, at.ry));
}
// A crossing cleared for the first time (game.ts, where its payoff is claimed once).
export function relicCleared(game) { const at = game.questSection?.() || { rx: game.rx, ry: game.ry }; const n = relicExplore(game, "clear", familyAt(game.save, at.rx, at.ry)); tryRegionLead(game); return n; }
// A foe felled: the gauge only, and only a notable one (region-leads.ts notableFoe; diminishing per area). Kills never teach
// the spider (Tim's rule).
export function relicKill(game, e) {
  if (!spiderOut(game) || !notableFoe(e)) return 0; const save = game.save, at = game.questSection?.() || { rx: game.rx, ry: game.ry };
  const n = regionKill(save, game.areaStateId(), familyAt(save, at.rx, at.ry), spiderLevel(game), e);
  if (n > 0) tryRegionLead(game); return n;
}
// A region lead, when the gauge is full (or a journey's one welcome lead is pending) and no relic lead stands. Cheap when not due.
export function tryRegionLead(game) {
  const save = game.save, R = save?.relicHunt?.spider?.owned ? regionRecord(save) : null; if (!R) return null;
  const welcome = R.welcome !== "done" && game.area === "overworld" && Object.keys(save.explored || {}).length >= TRIANGULATION.welcomeMin;
  if (R.welcome !== "done" && !welcome && Object.keys(save.explored || {}).length < TRIANGULATION.welcomeMin) R.welcome = "done"; // a journey just begun: nothing to welcome
  if ((!welcome && R.gauge < TRIANGULATION.full) || !regionMayTry(save)) return null;
  if (liveRumours(save).some((r) => r.kind === "relic")) { // one relic lead at a time: a full gauge is banked for the picker (RELIC_LEADS.pick)
    const RH = save.relicHunt.rehome; if (!welcome && rehomeOn(save) && RH.charges < RELIC_LEADS.pick.charges) { RH.charges += 1; R.gauge = 0; } return null;
  }
  const at = game.questSection?.() || { rx: game.rx, ry: game.ry };
  // 2026-12-21: the triangulation resolves to a unique relic first (RELIC_LEADS.unique): the nearest once-a-world find still
  // waiting; region caches only once none waits. The gauge empties as for a region lead. With re-homing (RELIC_LEADS.rehome) only
  // one within `reach`: else one never laid, of the family she has explored most, comes to new ground round her, or a region
  // cache is laid; never a lead 170 sections home.
  const reach = rehomeOn(save) ? RELIC_LEADS.rehome.reach : 0;
  let one = reach && !welcome ? skinLead(save, at) : null; // RELIC_LEADS.skins.share of the leads name a Wardrobe cache, while a skin is unowned
  if (!one) one = relicLeadDue(save, at.rx, at.ry, 0, false, "", { drought: false, unique: true, reach });
  if (!one && reach) { const c = rehomeChoice(save, familyOrder(save, familyAt(save, at.rx, at.ry))); if (c && rehomeFind(save, c.field, -1, at.rx, at.ry)) one = relicLeadDue(save, at.rx, at.ry, 0, false, "", { drought: false, unique: true, reach }); }
  if (one) {
    R.gauge = 0; R.tryAt = -1; if (welcome) { R.welcome = "done"; one.cause = "welcome"; }
    const { detail, ...kept } = one, { rumour } = recordRumour(save, kept, "relic-hunter"); relicLeadTold(save, one, save.playSeconds); focusLead(game, one);
    const S = relicRuntime(game); if (!leadHidden(save, rumour)) { sayOnArrival(game, S, REGION_WORDS.banner, detail); game.message ||= one.text; }
    const pin = pinFor(save, rumour), g = save.guidance; if (mapOn(save) && !(g?.pin || g?.follow || g?.pick)) setCompassChoice(save, { pin }); // (2026-12-23) not at a level that marks nothing
    return one;
  }
  const lead = regionLeadFire(save, at.rx, at.ry, { welcome, level: spiderLevel(game), here: familyAt(save, at.rx, at.ry) });
  if (!lead) return null;
  const { detail, card, banner, family: _f, ...kept } = lead, { rumour } = recordRumour(save, kept, "relic-hunter"); relicLeadTold(save, lead, save.playSeconds);
  focusLead(game, lead); // the triangulation resolves to one relic: the lead is the focus from now on (a hunt she chose stays hers)
  const S = relicRuntime(game); sayOnArrival(game, S, banner, detail); game.message ||= lead.text;
  const pin = pinFor(save, rumour), g = save.guidance;
  const marks = mapOn(save); // (2026-12-23) a level that marks nothing on the Atlas: no pin, and its card only locks the hunt
  if (marks && !(g?.pin || g?.follow || g?.pick)) setCompassChoice(save, { pin }); // nothing chosen: the lead takes the compass by itself (Region Leads; Tim's one needle)
  else if (!marks || !compassChoiceIs(g, { pin })) game.relicOffer = { lead: true, lock: { id: `find:${lead.field}:${lead.t}`, src: "find", field: lead.field, ...(lead.t >= 0 ? { t: lead.t } : {}), rx: lead.rx, ry: lead.ry, name: REGION_CACHE.site, cls: "relic" }, pin: marks ? pin : null, name: REGION_CACHE.site, another: false, title: banner, detail, text: card, button: REGION_WORDS.hunt, at: null };
  return lead;
}

// A live relic lead (an old journey's, or one she walked far from) whose find lies `stale` or more sections from her, told `after`
// or more new sections ago, and was never laid: the find is re-homed round her (RELIC_LEADS.rehome), and followLeads moves the
// lead, its focus and a compass pinned on it with it. A find already laid stays where it is.
function rehomeLive(game) {
  const save = game.save, H = RELIC_LEADS.rehome; if (!rehomeOn(save) || !save.relicHunt?.spider?.owned) return null;
  const n = Object.keys(save.explored || {}).length; if (n - (Number(save.relicHunt.leads?.at) || 0) < H.after) return null;
  for (const r of liveRumours(save)) {
    // (2026-12-22) the Nimbus's own lead too (rumour kind "nimbus"): it was never re-homed, so a Nimbus told 90 sections back held
    // the spider there (Tim's journey); laid already, it stays where it lies, as every find does
    const field = r.kind === "nimbus" ? "nimbus" : r.field, t = r.kind === "relic" && Number.isInteger(r.t) ? r.t : -1;
    if ((r.kind !== "relic" && r.kind !== "nimbus") || r.cause === "reliquary" || r.cause === "pick" || typeof field !== "string" || !Number.isInteger(r.rx)) continue;
    if (Math.max(Math.abs(r.rx - game.rx), Math.abs(r.ry - game.ry)) < H.stale) continue;
    const q = findRecord(save, field, t); if (!q || laidFind(q)) continue;
    const m = rehomeFind(save, field, t, game.rx, game.ry); if (!m?.moved) continue;
    const fo = save.relicHunt.spider.focus; if (fo?.field === field && (fo.t ?? -1) === t && fo.by !== "pick") setFocus(save, { ...fo, rx: q.rx, ry: q.ry, by: fo.by === "series" ? "series" : "lead" });
    save.relicHunt.leads.at = n; const way = wayWords(q.rx - game.rx, q.ry - game.ry), d = Math.max(Math.abs(q.rx - game.rx), Math.abs(q.ry - game.ry));
    if (!(unfoundOnly(save) && r.kind === "relic" && repeatField(save, field))) game.message ||= guideText(save, RELIC_WORDS.rehomed(siteName(field) || "the relic", way, d), `find:${field}:${t}`, q.rx, q.ry, game.rx, game.ry); return q;
  }
  return null;
}

// A gauge's lead to a hunted Wardrobe cache (RELIC_LEADS.skins.share of them, seeded by the leads told): the nearest waiting
// within reach, else the next one made round her. The lead, or null.
function skinLead(save, at) {
  if (!skinsLeft(save) || (hashSeed(`${save.seed}:${SKINS.key}:lead:${Number(save.relicHunt.leads?.told) || 0}`) % 1000) >= SKINS.share * 1000) return null;
  let q = skinWaiting(save, at.rx, at.ry); if (q && Math.max(Math.abs(q.rx - at.rx), Math.abs(q.ry - at.ry)) > RELIC_LEADS.rehome.reach) q = null;
  q ||= nextSkinHunt(save, at.rx, at.ry); if (!q) return null;
  const site = siteWords(q, SKINS.site), way = wayWords(q.rx - at.rx, q.ry - at.ry), d = Math.max(Math.abs(q.rx - at.rx), Math.abs(q.ry - at.ry));
  const fid = `find:${SKINS.field}:${q.t}`;
  return { id: `relic:skin:${q.t}`, kind: "relic", cause: "skin", field: SKINS.field, t: q.t, rx: q.rx, ry: q.ry, name: RELIC_LEADS.name, text: guideText(save, RELIC_WORDS.skin(site, way, d), fid, q.rx, q.ry, at.rx, at.ry), detail: guideDetail(save, site, fid, q.rx, q.ry, at.rx, at.ry) };
}
// ---------------------------------------------------------------- the picker (Journal → Quests → Relic hunts; RELIC_LEADS.pick)
// What she can choose to hunt: every record-backed significant relic still waiting (the once-a-world finds, this tier's tiered finds
// and any older one within reach, a lead's cache, a reliquary won and left), by its site's words (never the item's name), nearest
// first. `ready`: a banked charge or a full gauge. At most `max` rows. Read only.
const SKINS = RELIC_LEADS.skins, SKIN_NEXT = "skin:next";
const siteWords = (q, site) => (annexHome(q) ? `${site} ${RELIC_WORDS.within}` : site);
export function relicPickList(game, max = 40) {
  const save = game?.save, sp = save?.relicHunt?.spider; if (!sp?.owned) return null;
  const R = regionRecord(save), RH = save.relicHunt.rehome || {}, charges = Number(RH.charges) || 0, gauge = Math.round(((R?.gauge || 0) / TRIANGULATION.full) * 100);
  const tier = apertureTier(save.perception?.aperture || 0), reach = RELIC_LEADS.rehome.reach, here = game.questSection?.() || { rx: game.rx, ry: game.ry }, rows = [], fo = sp.lock || sp.focus, hide = unfoundOnly(save); let hidden = 0;
  eachSite(save, (field, t, site, rx, ry, x, y, name, cls) => {
    if (field === RELIC_HUNTER.significant.skins) return; // a skin's cache is the spider's to sense, not a hunt to choose
    const d = Math.max(Math.abs(rx - here.rx), Math.abs(ry - here.ry)); // (2026-12-24) a tiered relic keeps one waiting copy (sky-hammer.ts TIER_KEEP): that copy is listed at any tier and distance
    const id = site ? `${field}:${site}` : `find:${field}:${t}`;
    // (2026-12-21, follow-up) a relic already laid on ground she has seen, beyond reach: it stays where it lies; the row says so (information only)
    const q = site ? null : findRecord(save, field, t), far = !!q && laidFind(q) && d > reach;
    const st = site ? null : relicStep(save, field, t), step = st ? st.text || stepWords(st.n, st.of) : ""; // (2026-12-22) a relic reached in steps: where its line stands
    const where = guideWords(save, id, rx, ry, here.rx, here.ry); // (2026-12-23) what the spider can tell at its level: "north, far off"
    // (2026-12-24, Tim: "once you have unlocked or found it, then they can start taking off the smoke and mirrors") a relic kind she
    // has found is named ("Atlas Stone — a titan's plinth, Infinite tier 18"); one never found keeps its site's words alone, marked new
    const got = huntFieldFound(save, field), rel = got ? huntFieldRelic(field) : null, isNew = got === false;
    if (hide && got === true) { hidden++; return; } // (2026-12-27) LEAD_VIEW "unfound": an upgrade copy of a relic found is not listed (it still waits)
    const named = field === REGION_CACHE.field ? REGION_CACHE.site : rel ? `${rel.name} — ${name}` : name, label = t >= 0 && field !== REGION_CACHE.field && field !== SKINS.field && field !== PENT.field ? `${named}, Infinite tier ${t}` : named;
    rows.push({ id, field, t, site, rx, ry, name: label, cls, d, group: got === false ? 0 : got === null ? 1 : 2, ...(isNew ? { isNew: true } : {}), way: where === RELIC_GUIDE.close || where === "in this section" ? "" : where.split(", ")[0], where, hunting: fo?.id === id, ...(step ? { step } : {}), ...(far ? { far: true, warn: RELIC_WORDS.farRow(d) } : {}) });
  });
  // (2026-12-24, Tim: "group, the highest tier first") relics never found first, then the other finds (caches, reliquaries), then
  // upgrades of relics found; the highest tier first within each, then the nearest
  rows.sort((a, b) => a.group - b.group || b.t - a.t || a.d - b.d || (a.id < b.id ? -1 : 1));
  // a skin to hunt while any is unowned (RELIC_LEADS.skins): the next hunted cache, made when it is chosen
  if (!rows.some((r) => r.field === SKINS.field) && skinsLeft(save)) rows.push({ id: SKIN_NEXT, field: SKINS.field, t: -1, site: "", rx: here.rx, ry: here.ry, name: SKINS.site, cls: "unique", d: -1, way: "", hunting: false, next: true });
  return { ready: charges > 0 || (R?.gauge || 0) >= TRIANGULATION.full, charges, gauge, rows: rows.slice(0, max), hidden };
}
// THE RELIC CATALOGUE (Journal → Quests → Relic hunts; Tim, 2026-12-24: "it shouldn't tell you what it is or what you're looking for
// before you found it"): the relic weapons and tools she has found, each by name with its one line (relic-trade.ts RELIC_TRADE.relics),
// and whether an upgrade copy waits (its site's words, its Infinite tier and its way as the spider can tell it), or none does; then how many remain undiscovered,
// never named. Read only.
export function relicCatalogue(game) {
  const save = game?.save; if (!save) return null;
  const here = game.questSection?.() || { rx: game.rx, ry: game.ry }, found = [], hide = unfoundOnly(save);
  for (const r of RELIC_TRADE.relics) {
    if (!relicFlagSet(save, r.id)) continue;
    if (hide) { found.push({ id: r.id, name: r.name, blurb: r.blurb, wait: null, waitHidden: true }); continue; } // LEAD_VIEW "unfound": its upgrade copy is not told
    let wait = null; eachSite(save, (field, t, site, rx, ry, x, y, name) => { if (field !== r.hunt || site) return; if (!wait || t > wait.t) wait = { t, name, rx, ry, where: guideWords(save, `find:${field}:${t}`, rx, ry, here.rx, here.ry) }; });
    found.push({ id: r.id, name: r.name, blurb: r.blurb, wait });
  }
  return { found, undiscovered: RELIC_TRADE.relics.length - found.length, total: RELIC_TRADE.relics.length };
}
// Chooses the relic `id` (a row of relicPickList) as the hunt: spends a banked charge (else a full gauge), re-homes it round her when
// it is far and was never laid (RELIC_LEADS.rehome), makes it the live relic lead (its Atlas area, the compass when nothing else
// holds it or a relic lead held it; a quest the compass follows keeps it) and the spider's focus. Returns { ok, message }.
export function pickRelicHunt(game, id) {
  const save = game?.save, list = relicPickList(game, 1e4); if (!list) return { ok: false, message: "The Relic Hunter is not with you." };
  const row = list.rows.find((q) => q.id === id); if (!row) return { ok: false, message: "That relic is no longer waiting." };
  if (row.hunting) { // the hunt she is on already: nothing spent (2026-12-21 review); (2026-12-23) Hunt again brings the compass back to it
    const r = liveRumours(save).find((q) => q.kind === "relic" && leadFocusId(q) === row.id); if (!r || compassOnHunt(save, r)) return { ok: false, message: RELIC_WORDS.pickSame };
    setCompassChoice(save, { pin: huntPin(save, r) }); return { ok: true, message: (game.message = RELIC_HUNT.restored), lead: r, restored: true };
  }
  if (!list.ready) return { ok: false, message: RELIC_WORDS.pickWait(list.gauge) };
  const RH = save.relicHunt.rehome, R = regionRecord(save), byCharge = RH.charges > 0, gaugeWas = R.gauge; if (byCharge) RH.charges -= 1; else R.gauge = 0;
  const here = game.questSection?.() || { rx: game.rx, ry: game.ry }; let rx = row.rx, ry = row.ry;
  if (row.next) { const q = nextSkinHunt(save, here.rx, here.ry); if (!q) { if (byCharge) RH.charges += 1; else R.gauge = gaugeWas; return { ok: false, message: "No ground round you can hold a Wardrobe cache now." }; } Object.assign(row, { t: q.t, rx: q.rx, ry: q.ry, name: siteWords(q, SKINS.site) }); rx = q.rx; ry = q.ry; }
  let moved = false; if (!row.next && !row.site && row.field !== REGION_CACHE.field) { const m = rehomeFind(save, row.field, row.t, here.rx, here.ry); if (m) { rx = m.q.rx; ry = m.q.ry; moved = m.moved; } }
  const L = ensureLeads(save), old = liveRumours(save).filter((r) => r.kind === "relic"), oldIds = new Set(old.map((r) => r.id));
  L.rumours = L.rumours.filter((r) => !oldIds.has(r.id)); // one relic lead at a time: hers replaces the one that stood
  const way = wayWords(rx - here.rx, ry - here.ry), d = Math.max(Math.abs(rx - here.rx), Math.abs(ry - here.ry)), site = row.step ? `${row.name} (${row.step})` : row.name; // (2026-12-22) a relic reached in steps starts at its step
  const fid = row.field === RELIC_HUNTER.significant.reliquary ? `${row.field}:${row.site}` : `find:${row.field}:${row.t}`, text = guideText(save, RELIC_WORDS.picked(site, way, d), fid, rx, ry, here.rx, here.ry), said = guideDetail(save, site, fid, rx, ry, here.rx, here.ry); // (2026-12-23) at its level
  const lead = row.field === RELIC_HUNTER.significant.reliquary
    ? { id: `relic:reliquary:${row.site}`, kind: "relic", cause: "reliquary", site: row.site, rx, ry, name: RELIC_LEADS.name, text, detail: said }
    : { id: `relic:pick:${row.field}:${row.t}`, kind: "relic", cause: "pick", field: row.field, ...(row.t >= 0 ? { t: row.t } : {}), rx, ry, name: RELIC_LEADS.name, text, detail: said };
  const { detail, ...kept } = lead, { rumour } = recordRumour(save, kept, "relic-hunter"); relicLeadTold(save, lead, save.playSeconds);
  huntRelease(save); focusLead(game, lead, true); if (save.relicHunt.spider.focus) save.relicHunt.spider.focus.by = "pick";
  // (2026-12-23, Tim: "if you go into relic hunts and it says hunt... the compass should point to that") Hunt is one action: the
  // spider's focus and the compass both, whatever the compass held (a quest may take it back later; Hunt on this row restores it).
  // Releases 1371 to 1383 left a quest's compass where it was, so the compass and the spider pointed at different things.
  setCompassChoice(save, { pin: huntPin(save, rumour) });
  game.relicOffer = null; const S = relicRuntime(game); S.timer = 0;
  if (moved) followLeads(game); // a pair's lead to the find just re-homed follows it now
  return { ok: true, message: (game.message = row.far ? `${lead.text} ${RELIC_WORDS.farPick(row.d)}` : lead.text), lead: rumour, ...(row.far ? { far: true } : {}) };
}
// (2026-12-27, relic-hunter.ts LEAD_VIEW) Whether a compass pin is on a relic lead the view hides now: the compass then points as if
// nothing were pinned (main.ts navigationTargets), and the pin itself is kept, so "All" brings the needle back. Read only.
export function relicPinHidden(save, pin) {
  if (!pin || pin.name !== RELIC_LEADS.name || !unfoundOnly(save)) return false;
  for (const r of liveRumours(save)) if (r.kind === "relic" && r.rx === pin.rx && r.ry === pin.ry) return leadHidden(save, r);
  return false;
}
// (2026-12-23) What the spider follows now, for the "Now hunting" card and the chat: { on, id, name, step, where, why, whyKey,
// compass, compassOn } (RELIC_HUNT words). `where`: its way at the spider's level from her section (relic-hunter.ts guideWords), or
// "in this dungeon" inside the crossing that keeps it. Read only; built when the page or the chat asks.
export function relicHuntNow(game) {
  const save = game?.save, sp = save?.relicHunt?.spider; if (!sp?.owned) return null;
  const H = RELIC_HUNT, L0 = sp.lock || sp.focus, L = unfoundOnly(save) && repeatLock(save, L0) ? null : L0, g = save.guidance || {}, live = liveRumours(save).find((r) => r.kind === "relic" && L && leadFocusId(r) === L.id) || null;
  const compassOn = !!live && compassOnHunt(save, live), others = liveRumours(save).filter((r) => (r.kind === "relic" || r.kind === "nimbus") && r !== live && typeof r.text === "string" && !leadHidden(save, r)).map((r) => `${RELIC_HUNT.other}: ${r.text}`); // a lead that is not the hunt: words only
  const pinOff = !g.follow && relicPinHidden(save, g.pin); // LEAD_VIEW: the compass passes a hidden lead's pin over
  const compass = compassOn ? H.compass(H.compassRelic) : g.follow ? H.compass(g.follow.name || H.compassQuest) : pinOff ? H.compassNone : g.pin ? H.compass(g.pin.name === RELIC_LEADS.name ? RELIC_LEADS.name.toLowerCase() : g.pin.name || "a place on the Atlas") : g.pick ? H.compass(H.compassPick) : H.compassNone;
  if (!L) return { on: false, text: H.none, compass, compassOn: false, others };
  const whyKey = sp.lock ? "lock" : L.by === "pick" ? "pick" : L.by === "series" ? "series" : L.by === "lead" ? "lead" : "auto", here = game.questSection?.() || { rx: game.rx, ry: game.ry };
  const q = L.src === "find" ? findRecord(save, L.field, Number.isInteger(L.t) ? L.t : -1) : null, home = q ? annexHome(q) : null, key = game.areaStateId?.() || "";
  const where = L.src !== "find" ? "in this place" : home && game.area === "dungeon" && (key === home || key.startsWith(`${home}:`)) ? H.inDungeon : guideWords(save, L.id, L.rx, L.ry, here.rx, here.ry);
  return { on: true, id: L.id, name: L.name, step: L.step || "", where, why: H.why[whyKey], whyKey, compass, compassOn, others };
}
// (2026-12-23) The chat's own memory for the hunt (hunter-chat.ts, before the rules layer; no key, no network): "what are you
// hunting?" answers from relicHuntNow; "hunt <a relic>" takes the Relic hunts row whose site words best match (or the nearest, for
// "the nearest") through the same Hunt as the page (pickRelicHunt: its charges and the compass). { text, intent } or null.
export function relicTalk(game, text) {
  const t = String(text ?? "").trim().replace(/\s+/g, " "), A = RELIC_HUNT.ask, W = RELIC_HUNT.said; if (!t || !game?.save?.relicHunt?.spider?.owned) return null;
  if (A.what.test(t)) { const n = relicHuntNow(game); return { intent: "hunting", text: n?.on ? W.what(`${n.name}${n.step ? ` (${n.step})` : ""}`, n.where, n.why) : W.none }; }
  const m = A.hunt.exec(t); if (!m) return null;
  const P = relicPickList(game, 1e4); if (!P) return null; const rows = P.rows.filter((r) => !r.next), want = m[2].toLowerCase(), hunt = /^hunt/i.test(m[1]);
  let row = null;
  if (A.nearest.test(want)) row = rows[0] || null;
  else { let best = 0; const words = (s) => s.toLowerCase().replace(/[^a-z' -]/g, " ").split(/[\s-]+/).map((w) => w.replace(/'s$/, "")).filter((w) => w.length >= W.min);
    const asked = new Set(words(want)); for (const r of rows) { const k = words(`${r.name} ${r.field}`).filter((w) => asked.has(w)).length; if (k > best) { best = k; row = r; } } }
  if (!row) return hunt ? { intent: "hunt", text: W.unknown } : null;
  const res = pickRelicHunt(game, row.id); return { intent: "hunt", text: res.message, ok: !!res.ok, id: row.id };
}

// ---------------------------------------------------------------- every frame (a look every RELIC_HUNTER.every s)
export function tickRelicHunter(game, dt, now) {
  const save = game.save, R = save?.relicHunt, sp = R?.spider, S = relicRuntime(game); if (!sp || !(dt > 0)) return;
  if (!S.played) { S.heldIn -= dt; if (S.heldIn <= 0 || !S.held.length) { S.played = true; for (const h of S.held) say(game, h.title, h.detail); S.held.length = 0; } }
  if (!sp.owned) { S.wake -= dt; if (S.wake <= 0) { S.wake = 2; if (relicFindsTick(save) === "joined") { say(game, RELIC_HUNTER.name.toUpperCase(), RELIC_HUNTER.text.joinedBanner); game.message = `${RELIC_HUNTER.text.joined} ${RELIC_HUNTER.text.holdHint}`; } } return; }
  if (!game.map) { S.mode = "perch"; return; }
  if (!Array.isArray(S.gl)) stationReset(S);
  const p = game.player, fv = facingOf(p), st = hunterStats(sp.level), still = stillOf(game), T = RELIC_HUNTER.station;
  S.glow = Math.max(0, (S.glow || 0) - dt); S.hop = Math.max(0, (S.hop || 0) - dt); S.timer -= dt; S.clock += dt;
  if (S.deedBeat > 0) S.deedBeat = Math.max(0, S.deedBeat - dt); // Hidden Deeds: the uncovering's short beat (hidden-deeds-run.ts)
  if (S.timer <= 0) { S.timer = RELIC_HUNTER.every; if (S.seaQ?.length && S.clock - (S.seaAt || 0) >= P.seaWait) relicLaneWarm(game); look(game, save, sp, S, p, fv, now); stationLook(S, p, st, still); } // a queued lane answer, when idle time has not come (never in the look right after a crossing)
  // Out while it has a target, and for `linger` seconds after losing one (a relic at the edge of its range does not flick it on
  // and off the pack); back on the pack, never wandering, when it has none.
  if (S.target) S.lost = 0; else if (S.lost < T.linger) S.lost += dt;
  // (2026-12-21, steady spider) in a crossing its hunt cannot be followed into, it stands by at her side instead of climbing back
  // (and hopping down again on the way out): only while it was out and a hunt or focus still stands.
  const hold = !S.target && S.mode === "lead" && game.area !== "overworld" && !!(sp.lock || sp.focus) && Number.isFinite(S.bear);
  const out = !!S.target || hold || (S.mode === "lead" && S.lost < T.linger && Number.isFinite(S.tx));
  if (out !== (S.mode === "lead")) {
    S.mode = out ? "lead" : "perch"; S.hop = RELIC_HUNTER.walk.hop; sp.perched = !out;
    S.bear = NaN; S.rad = 0; S.head = NaN; S.jump = 0; if (!out) { S.glI = -1; S.glSlow = 0; S.excited = false; } // hopping down or up is its own gesture: no cue on top
  }
  if (!out) { S.x = p.x; S.y = p.y; S.moving = 0; return; }
  if (hold) { standBy(S, p, dt); safeStation(S, p, game.map, mapWidth(game.map, game.area), game); return; }
  if (S.laneSoft > 0) S.laneSoft = Math.max(0, S.laneSoft - dt);
  if (S.target) relicSide(fv.x, fv.y, S.tx - p.x, S.ty - p.y, st.dirs, S.side); // every frame: its words keep the target's side as she turns
  wayStep(S, p, game.map, mapWidth(game.map, game.area), game); // where along the way it stands: a walkable step ahead of her (no allocation)
  stationStep(S, p, dt, still);
  safeStation(S, p, game.map, mapWidth(game.map, game.area), game);
}
// (2026-12-24, FOLLOW-C at 16,-14: with no way known the spider stood at her side on the bearing to its target, over the open sea
// at a section's edge, and a walker who went to it drowned) Its station never stands on ground she cannot stand on (deep water she
// cannot swim, lava, a canyon, a chasm, a pit, the void: landscape.ts LETHAL_KINDS, as the way field reads them) or off the section's tiles,
// and never where walking straight to it would take her over such ground or off a ledge into a fall (FOLLOW-A at -7,-17: beside her
// on a castle court five levels above a bridge, walking to it was a fatal fall): it comes in along its bearing toward her (half, then
// a quarter of the way), else stands at her feet. No allocation.
const SAFE_STEPS = Object.freeze([1, .5, .25, 0]);
const deadlyTile = (t) => !t || t.chasm || t.pit || (LETHAL_KINDS.has(t.kind) && !(WAY.water && WATER.has(t.kind)));
// Whether the straight walk from her feet (x0, y0) to the station's (x1, y1) stays on the section's tiles (`edge`; else a step past
// the edge is a lane it leads her out by), never on deadly ground
// and never down a lethal drop (landscape.ts fallDamage). A wall on it is no danger. No allocation.
function stationSafeAt(map, W, x0, y0, x1, y1, edge = false) {
  const tiles = map?.tiles; if (!tiles?.length) return true;
  const H = Math.floor(tiles.length / W), n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 4)); let prev = null;
  for (let k = 0; k <= n; k++) {
    const u = k / n, tx = Math.floor(x0 + (x1 - x0) * u), ty = Math.floor(y0 + (y1 - y0) * u); if (tx < 0 || ty < 0 || tx >= W || ty >= H) return !edge; // past the edge: a lane it leads her out by (the crossing's own rules judge the far side); with no way, never
    const t = tiles[ty * W + tx]; if (deadlyTile(t)) return false;
    if (prev && prev !== t) { const d = (Number(prev.elev) || 0) - (Number(t.elev) || 0); if (-d > 1) return true; /* a rise she cannot step up: a wall she stops at, no danger */ if (fallDamage(d, 1) === Infinity) return false; } prev = t;
  }
  return true;
}
function safeStation(S, p, map, W, game) {
  WAY.water = canSwim(game.save) || aboard(game.save); // the way field's own rule for water, as of now
  const fx = p.x + FEET_X, fy = p.y + FEET_Y;
  if (!map?.tiles?.length || !Number.isFinite(S.x) || !Number.isFinite(S.y) || stationSafeAt(map, W, fx, fy, S.x + FEET_X, S.y + FEET_Y, !!S.noWay)) return;
  const r = Math.hypot(S.x - p.x, S.y - p.y), wx = Number.isFinite(S.wx) ? S.wx - p.x : NaN, wy = Number.isFinite(S.wy) ? S.wy - p.y : NaN, wd = Math.hypot(wx, wy);
  if (!S.noWay && wd > 1e-6) for (const k of SAFE_STEPS) { if (!k) break; const q = Math.min(r, wd) * k, x = p.x + wx / wd * q, y = p.y + wy / wd * q; if (stationSafeAt(map, W, fx, fy, x + FEET_X, y + FEET_Y, false)) { S.x = x; S.y = y; S.bear = Math.atan2(wy, wx); return; } } // with a way: onto the straight line to its way point (one she can walk straight to), never past it
  const ox = S.x - p.x, oy = S.y - p.y;
  for (const k of SAFE_STEPS) { const x = p.x + ox * k, y = p.y + oy * k; if (k === 0 || stationSafeAt(map, W, fx, fy, x + FEET_X, y + FEET_Y, !!S.noWay)) { S.x = x; S.y = y; S.rad *= k; return; } }
}

// ---------------------------------------------------------------- the way (RELIC_HUNTER.focus.path)
// A distance field over the loaded area toward its goal: the target's tile when the target is in this area, else the exit lanes on
// the sides of this section facing the target's section (an open-world crossing is made only at a lane). Made at a look when the
// goal changes (the area, the target, or its section), into typed arrays made once (RELIC_HUNTER.focus.path.cells); a step counts
// when it may be walked: open, not lethal ground, a climb of at most one level, no thin wall between (the movement rule of
// landscape.ts). Every frame, wayStep follows the field `ahead` tiles from her tile, only when her tile changed. An area too big
// for the field, or her tile cut off from the goal, leaves the way on the straight bearing to the target.
const P = RELIC_HUNTER.focus.path;
// Deep water is ground too while she swims (the Tidemantle) or sails (WAY.water, set as the field is made).
const WAY = { water: false };
const WATER = new Set(DEEP_WATER);
const passable = (t) => !!t && !t.chasm && !t.pit && (WAY.water && WATER.has(t.kind) ? true : !t.blocked && !LETHAL_KINDS.has(t.kind));
const climb = (a, b) => { const d = (Number(b.elev) || 0) - (Number(a.elev) || 0); return d <= 1 && -d <= P.drop; }; // a step from a onto b: a jump up one level, a drop that does her little harm
// Her feet: the footprint's middle and half its size (game.ts footprintOpen: x+.24..x+.76, y+.5..y+.88).
// Her tile is (round(x), round(y + ROW)), the tile the mover judges her footing and climbs by (the relic-time study's walk bot,
// within 10% of the real walk); a tile (x, y) is reached standing at (x, y - ROW). FEET: a tile's middle from her place, and
// HALF the footprint's half size (game.ts footprintOpen: x+.24..x+.76, y+.5..y+.88).
// (2026-12-24) ROW .25 (was .3): round(y + .25) is floor(y + .75), the tile the game stands her on (landscape.ts tileUnder,
// elevationAt); at .3 a Wayfarer a fifth of a tile into a tile's top row was read one row on, so below a cliff the spider took her
// for on top of it and led her into its face (FOLLOW-E at -5,21; FOLLOW-B's castle stair at 15,16).
const ROW = .25, FEET_X = .5, FEET_Y = .8, HALF_X = .26, HALF_Y = .19;
// A tile a solid prop stands on (game.ts PROP_SOLIDS' kinds; a test keeps the two lists alike), the goal's own excepted.
const SOLID_KINDS = new Set(P.solid);
// ---------------------------------------------------------------- open sea beyond a lane, off the crossing's frame
// (RELIC_HUNTER.focus.path.seaKeep, seaPending, seaWait). SEA_LANES: answers by key, insertion order kept for the LRU.
export const SEA_LANES = new Map();
// The key of game.seaBeyondLane(dx, dy)'s answer from here: everything it reads (the seed, the generation, the section beyond,
// the side, its terrain steps and its void scars); "" when it answers false without looking (not the open world, swimming, the
// robot, gliding: asked straight).
export function laneKey(game, dx, dy) {
  if (game.area !== "overworld" || canSwim(game.save) || game.mechUp?.() || game.glide) return "";
  const save = game.save, rx = game.rx + dx, ry = game.ry + dy, row = save.voidScars?.areas?.[`overworld:${rx}:${ry}:g${save.worldGeneration}`];
  return `${save.seed}|${save.worldGeneration}|${rx},${ry}|${dx},${dy}|${JSON.stringify(game.sectionTerrainSteps(rx, ry))}|${row ? JSON.stringify(row) : ""}`;
}
// Asks it, and keeps the answer (the oldest let go past `seaKeep`). Returns the answer.
export function laneSeaAsk(game, dx, dy) {
  const key = laneKey(game, dx, dy), v = !!game.seaBeyondLane?.(dx, dy); if (!key) return v;
  SEA_LANES.delete(key); SEA_LANES.set(key, v); while (SEA_LANES.size > P.seaKeep) SEA_LANES.delete(SEA_LANES.keys().next().value);
  return v;
}
// The answer if it is known (refreshed as the newest); else false for now, queued for idle time (S.seaQ, at most `seaPending`).
function laneSea(game, S, dx, dy) {
  const key = laneKey(game, dx, dy); if (!key) return !!game.seaBeyondLane?.(dx, dy);
  if (SEA_LANES.has(key)) { const v = SEA_LANES.get(key); SEA_LANES.delete(key); SEA_LANES.set(key, v); return v; }
  const Q = (S.seaQ ||= []); if (!Q.some((q) => q.rx === game.rx && q.ry === game.ry && q.dx === dx && q.dy === dy) && Q.length < P.seaPending) { Q.push({ rx: game.rx, ry: game.ry, dx, dy }); if (Q.length === 1) S.seaAt = S.clock || 0; }
  return false;
}
// One queued answer asked (main.ts in idle time; or a look once `seaWait` has passed). Queued sides of a section she has left are
// dropped. When an answer comes, the way is decided again at the next look. Returns true when nothing is left queued.
export function relicLaneWarm(game) {
  const S = game.relicHunt, Q = S?.seaQ; if (!Q?.length) return true;
  while (Q.length && (Q[0].rx !== game.rx || Q[0].ry !== game.ry)) Q.shift();
  const q = Q.shift(); if (q) { laneSeaAsk(game, q.dx, q.dy); S.refKey = ""; S.wayKey = ""; S.seaAt = S.clock || 0; S.laneSoft = RELIC_HUNTER.station.laneSoft; } // its bearing eases to the new way (no snap, no hop)
  return !Q.length;
}
function wayField(S, map, W, game) {
  const T = map?.tiles, n = T?.length || 0, H = n ? Math.floor(n / W) : 0, tg = S.target;
  S.shut = false; S.open = game.area === "overworld";
  if (!tg || !n || n > P.cells || W * H !== n) { S.wayOk = false; S.wayKey = ""; return; }
  WAY.water = canSwim(game.save) || aboard(game.save);
  const here = !(tg.src === "find") || (tg.rx === game.rx && tg.ry === game.ry), dsx = here ? 0 : Math.sign(tg.rx - game.rx), dsy = here ? 0 : Math.sign(tg.ry - game.ry);
  // The sides it leads toward: those facing the target's section (both, on a diagonal within 2:1). A side whose crossing the game
  // refuses (open sea beyond a walker's lane, a sealed capital) or that steps into a section found to be a dead end toward this
  // target is skipped; then the best remaining side by its heading toward the target, the perpendicular ones before the way
  // back. A section with neither side toward the target open is remembered as a dead end (at most P.dead, runtime only), so a
  // cove or a peninsula is walked out of, not paced. Decided once per section and target.
  let useX = false, useY = false, sx = 0, sy = 0;
  if (!here) {
    const rk = `${tg.id}|${tg.rx},${tg.ry}|${game.rx},${game.ry}`;
    if (S.refKey !== rk) {
      S.refKey = rk; const vx = tg.rx - game.rx, vy = tg.ry - game.ry, ax = Math.abs(vx), ay = Math.abs(vy);
      const shut = (dx, dy) => { if (deadAt(S, game.rx + dx, game.ry + dy, tg.id) || !laneStand(map, W, H, dx, dy)) return true; try { return !!(laneSea(game, S, dx, dy) || game.capitalSealed?.(game.rx + dx, game.ry + dy)); } catch { return false; } };
      const wx = dsx !== 0 && ax * 2 >= ay && !shut(dsx, 0), wy = dsy !== 0 && ay * 2 >= ax && !shut(0, dsy);
      S.sideX = wx ? dsx : 0; S.sideY = wy ? dsy : 0;
      if (!wx && !wy) {
        markDead(S, game.rx, game.ry, tg.id); let best = -Infinity;
        for (let k = 0; k < 4; k++) { const dx = k === 0 ? 1 : k === 1 ? -1 : 0, dy = k === 2 ? 1 : k === 3 ? -1 : 0, score = dx * vx + dy * vy; if (score > best && !shut(dx, dy)) { best = score; S.sideX = dx; S.sideY = dy; } }
      }
    }
    sx = S.sideX; sy = S.sideY; useX = sx !== 0; useY = sy !== 0;
    if (!useX && !useY) { S.wayOk = false; S.wayKey = ""; S.shut = true; return; } // shut in on every side (open sea all round a walker): it waits at her side, facing the target
  }
  const key = `${here ? `t:${Math.round(tg.x)},${Math.round(tg.y)}` : `s:${useX ? sx : 0},${useY ? sy : 0}`}${WAY.water ? "~" : ""}`;
  if (S.wayMap === map && S.wayKey === key) return;
  S.wayMap = map; S.wayKey = key; S.wayTile = -1;
  if (!S.wayAll) { S.wayAll = new Int32Array(P.cells); S.wayQ = new Int32Array(P.cells); S.wayS = new Uint8Array(P.cells); }
  const D = S.wayAll, Q = S.wayQ, M = S.wayS; D.fill(-1, 0, n); M.fill(0, 0, n); let qh = 0, qt = 0; S.wayD = D;
  if (S.banMap !== map) { S.banMap = map; S.banN = 0; } for (let k = 0; k < (S.banN || 0); k++) if (S.ban[k] < n) M[S.ban[k]] = 1; // steps the mover refused her (banStep)
  const O = map.objects; if (Array.isArray(O)) for (let k = 0; k < O.length; k++) { const o = O[k]; if (!o || !SOLID_KINDS.has(o.kind) || (o.kind === "cache" && o.state === "hidden")) continue; const x = Math.round(Number(o.x)), y = Math.round(Number(o.y)); if (x >= 0 && y >= 0 && x < W && y < H) M[y * W + x] = 1; }
  const seed = (x, y, lane = false) => { if (x < 0 || y < 0 || x >= W || y >= H) return; const i = y * W + x; if (D[i] >= 0 || (lane && (M[i] || !passable(T[i])))) return; D[i] = 0; Q[qt++] = i; }; // (2026-12-22) a lane's tile she cannot stand on (the sea at a lane's end, a wall) is never a goal: a walker was led onto it and drowned
  if (here) seed(Math.round(tg.x), Math.round(tg.y));
  else {
    const E = map.exits || null, L = P.lane;
    if (E) for (let k = -L; k <= L; k++) {
      if (useX) { if (sx > 0) seed(W - 1, E.east + k, true); else seed(0, E.west + k, true); }
      if (useY) { if (sy > 0) seed(E.south + k, H - 1, true); else seed(E.north + k, 0, true); }
    } else { // no lanes kept on this map (a town's ground): game.ts crosses anywhere along the edge
      if (useX) for (let y = 0; y < H; y++) seed(sx > 0 ? W - 1 : 0, y, true);
      if (useY) for (let x = 0; x < W; x++) seed(x, sy > 0 ? H - 1 : 0, true);
    }
    if (!qt) { S.wayOk = false; return; }
  }
  // (2026-12-23, Tim: "it's just pointing me to a whole bunch of different directions") toward a diagonal target both sides' lanes
  // are goals, and one field over both led her to whichever lane was nearer from the tile she stood on: crossing the line between
  // the two (walking the diagonal the compass shows), the spider swung a quarter turn and back. Each side gets its own field, and
  // the way keeps to one side (laneCommit) until the other is `laneHold` steps shorter or this one cannot be walked to.
  const both = !here && useX && useY, lk = both ? `${tg.id}|${game.rx},${game.ry}|${sx},${sy}` : "";
  if (S.laneFor !== lk) { S.laneFor = lk; S.laneSide = 0; }
  if (both) {
    if (!S.wayDX) { S.wayDX = new Int32Array(P.cells); S.wayDY = new Int32Array(P.cells); S.waySeed = new Int32Array(P.cells); }
    const G = S.waySeed, ng = qt; for (let k = 0; k < ng; k++) G[k] = Q[k]; // the goals of both sides
    for (let side = 1; side <= 2; side++) {
      const F = side === 1 ? S.wayDX : S.wayDY; F.fill(-1, 0, n); let ft = 0;
      for (let k = 0; k < ng; k++) { const i = G[k], x = i % W, y = (i - x) / W; if (side === 1 ? x === (sx > 0 ? W - 1 : 0) : y === (sy > 0 ? H - 1 : 0)) { F[i] = 0; Q[ft++] = i; } } // (a corner tile is a goal of both)
      flood(F, Q, T, M, W, H, 0, ft);
    }
    for (let i = 0; i < n; i++) { const a = S.wayDX[i], b = S.wayDY[i]; D[i] = a < 0 ? b : b < 0 ? a : Math.min(a, b); } // both sides at once: the field the rest reads until a side is kept
  } else flood(D, Q, T, M, W, H, qh, qt);
  S.wayOk = true; S.wayW = W; S.wayH = H; S.wayD = both && S.laneSide ? (S.laneSide === 1 ? S.wayDX : S.wayDY) : D;
  if (!here && !S.pocketTried) pocket(S, map, W, H, game, tg);
}
// (2026-12-24, STEADY-4 on an islet in the deep ocean) Whether any lane tile of the side (dx, dy) is ground she can stand on (the
// tiles wayField's `seed` takes as goals). A side with none is shut at once: before, it was a goal with no tiles, the field was
// left unbuilt (wayOk false under a side's key, wayW unset) and kept until the lane's sea answer came, and a side shut by a wall
// rather than the sea (no answer ever shuts it) held the way there for good. No allocation.
function laneStand(map, W, H, dx, dy) {
  const T = map.tiles, E = map.exits || null, ok = (x, y) => x >= 0 && y >= 0 && x < W && y < H && passable(T[y * W + x]);
  if (E) { for (let k = -P.lane; k <= P.lane; k++) if (dx ? ok(dx > 0 ? W - 1 : 0, (dx > 0 ? E.east : E.west) + k) : ok((dy > 0 ? E.south : E.north) + k, dy > 0 ? H - 1 : 0)) return true; return false; }
  for (let k = 0; k < (dx ? H : W); k++) if (dx ? ok(dx > 0 ? W - 1 : 0, k) : ok(k, dy > 0 ? H - 1 : 0)) return true; // no lanes kept: anywhere along the edge
  return false;
}
// The distance field's flood (reverse: a step from j onto i counts when she may make it), from the goals already in Q[qh..qt).
// Returns the queue's end. No allocation.
function flood(D, Q, T, M, W, H, qh, qt) {
  while (qh < qt) {
    const i = Q[qh++], x = i % W, y = (i - x) / W, a = T[i], d = D[i] + 1;
    for (let k = 0; k < 4; k++) {
      const dx = k === 0 ? 1 : k === 1 ? -1 : 0, dy = k === 2 ? 1 : k === 3 ? -1 : 0, nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const j = ny * W + nx, b = T[j]; if (D[j] >= 0 || M[j] || !passable(b) || !climb(b, a) || sideWalled(b, a, -dx, -dy)) continue;
      D[j] = d; Q[qt++] = j;
    }
  }
  return qt;
}
// (2026-12-23) Toward a diagonal target: the side whose lanes the way leads to from her tile `i` (S.laneSide 1: the east or west
// lanes, 2: the north or south ones). The nearer is kept at first; it changes only when the other is RELIC_HUNTER.focus.path
// `laneHold` steps shorter, or this side cannot be walked to from here. Off both fields, both are read (the way back to either).
function laneCommit(S, i) {
  if (!S.laneFor || !S.wayDX) return;
  const X = S.wayDX[i], Y = S.wayDY[i], cur = S.laneSide; let next = cur;
  if (X < 0 && Y < 0) { S.wayD = S.wayAll; return; }
  if (!cur) next = X < 0 ? 2 : Y < 0 ? 1 : X <= Y ? 1 : 2;
  else { const c = cur === 1 ? X : Y, o = cur === 1 ? Y : X; if (o >= 0 && (c < 0 || o + P.laneHold < c)) next = 3 - cur; }
  S.laneSide = next; S.wayD = next === 1 ? S.wayDX : S.wayDY;
}
// She stands where the lanes toward the target cannot be walked to (a pocket of the section cut off by a cliff, a river, a wall):
// this section is a dead end toward it, and the way is the best side she CAN walk out by (a flood from her tile, made once),
// so she is never left facing a cliff. None at all: it waits at her side (S.shut).
function pocket(S, map, W, H, game, tg) {
  const p = game.player, D = S.wayAll, T = map.tiles, M = S.wayS; if (!p) return; // (2026-12-23) either side's field
  const x0 = Math.round(p.x), y0 = Math.round(p.y + ROW); if (x0 < 0 || y0 < 0 || x0 >= W || y0 >= H) return;
  const R = P.rejoin; for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) { const x = x0 + dx, y = y0 + dy; if (x >= 0 && y >= 0 && x < W && y < H && D[y * W + x] >= 0) return; } // on the field, or near it
  if (!S.wayR) S.wayR = new Uint8Array(P.cells);
  const F = S.wayR, Q = S.wayQ; F.fill(0, 0, W * H); let qh = 0, qt = 0; F[y0 * W + x0] = 1; Q[qt++] = y0 * W + x0;
  while (qh < qt) { const i = Q[qh++], x = i % W, y = (i - x) / W, a = T[i];
    for (let k = 0; k < 4; k++) { const dx = k === 0 ? 1 : k === 1 ? -1 : 0, dy = k === 2 ? 1 : k === 3 ? -1 : 0, nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const j = ny * W + nx, b = T[j]; if (F[j] || M[j] || !passable(b) || !climb(a, b) || sideWalled(a, b, dx, dy)) continue; F[j] = 1; Q[qt++] = j; } }
  markDead(S, game.rx, game.ry, tg.id);
  const E = map.exits || null, L = P.lane, vx = tg.rx - game.rx, vy = tg.ry - game.ry;
  const out = (dx, dy) => { if (E) { for (let k = -L; k <= L; k++) { const x = dx > 0 ? W - 1 : dx < 0 ? 0 : (dy > 0 ? E.south : E.north) + k, y = dy > 0 ? H - 1 : dy < 0 ? 0 : (dx > 0 ? E.east : E.west) + k; if (x >= 0 && y >= 0 && x < W && y < H && F[y * W + x]) return true; } return false; }
    for (let k = 0; k < (dx ? H : W); k++) { const x = dx > 0 ? W - 1 : dx < 0 ? 0 : k, y = dy > 0 ? H - 1 : dy < 0 ? 0 : k; if (F[y * W + x]) return true; } return false; };
  let best = -Infinity, bx = 0, by = 0;
  for (let k = 0; k < 4; k++) { const dx = k === 0 ? 1 : k === 1 ? -1 : 0, dy = k === 2 ? 1 : k === 3 ? -1 : 0, score = dx * vx + dy * vy; if (score <= best || deadAt(S, game.rx + dx, game.ry + dy, tg.id) || !out(dx, dy)) continue; let refused = false; try { refused = !!(laneSea(game, S, dx, dy) || game.capitalSealed?.(game.rx + dx, game.ry + dy)); } catch { /* none */ } if (!refused) { best = score; bx = dx; by = dy; } }
  S.pocketTried = true;
  if (!bx && !by) { S.wayOk = false; S.wayKey = ""; S.shut = true; S.pocketTried = false; return; }
  S.sideX = bx; S.sideY = by; S.wayKey = ""; wayField(S, map, W, game); S.pocketTried = false;
}
// Whether she can walk straight from (x0, y0) to (x1, y1): every tile along it (sampled each third of a tile) in the field (so
// reachable), passable, and each step between them level or down (a drop the field allows). No allocation.
// The dead ends toward a target (runtime: S.dead, a fixed ring of P.dead sections; a new target forgets them).
function markDead(S, rx, ry, id) {
  if (S.deadFor !== id) { S.deadFor = id; S.deadN = 0; S.deadI = 0; }
  if (!S.dead) { S.dead = new Int32Array(P.dead * 2); S.deadN = 0; S.deadI = 0; }
  if (deadAt(S, rx, ry, id)) return; S.dead[S.deadI * 2] = rx; S.dead[S.deadI * 2 + 1] = ry; S.deadI = (S.deadI + 1) % P.dead; if (S.deadN < P.dead) S.deadN++;
}
function deadAt(S, rx, ry, id) { if (!S.dead || S.deadFor !== id) return false; for (let i = 0; i < S.deadN; i++) if (S.dead[i * 2] === rx && S.dead[i * 2 + 1] === ry) return true; return false; }
// (2026-12-24, FOLLOW-A at -7,-17: off the field on a castle's court five levels above a bridge, the nearest field tile was the
// bridge below, and walking to it was a fatal fall) Whether she can walk straight from her feet (x0, y0) to tile (x1, y1): each tile
// off deadly ground and each step one the mover takes (up one, down at most P.drop: never a fall that hurts; a wall she slides along is
// no danger): the straight line her
// feet would walk from where they stand (the samples' footprint, as lineClear), not the tiles' own path. No allocation.
function rejoinStep(T, W, H, x0, y0, x1, y1) {
  const ex = x1 + .5, ey = y1 + .5, n = Math.ceil(Math.hypot(ex - x0, ey - y0) * 3); let prev = -1, own = -1;
  for (let k = 0; k <= n; k++) {
    const u = n ? k / n : 0, fx = x0 + (ex - x0) * u, fy = y0 + (ey - y0) * u;
    const ci = Math.floor(fy) * W + Math.floor(fx), top = Number(T[ci]?.elev) || 0; if (k === 0) own = ci;
    for (let c = 0; c < 4; c++) { const x = Math.floor(fx + (c & 1 ? HALF_X : -HALF_X)), y = Math.floor(fy + (c & 2 ? HALF_Y : -HALF_Y)); if (x < 0 || y < 0 || x >= W || y >= H) return false; const t = T[y * W + x]; if (!t || t.chasm || t.pit || (LETHAL_KINDS.has(t.kind) && !(WAY.water && WATER.has(t.kind))) || (own !== ci && fallDamage(top - (Number(t.elev) || 0), 1) === Infinity)) return false; } // a wall it slides along is no danger
    const i = Math.floor(fy) * W + Math.floor(fx); if (i !== prev) { if (prev >= 0 && !climb(T[prev], T[i])) return false; prev = i; }
  }
  return true;
}
// Whether a tile has deadly or open ground beside it (8 neighbours).
function edgy(T, i, W, H) {
  const x = i % W, y = (i - x) / W;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = x + dx, ny = y + dy; if ((dx || dy) && nx >= 0 && ny >= 0 && nx < W && ny < H) { const t = T[ny * W + nx]; if (t && (t.chasm || t.pit || LETHAL_KINDS.has(t.kind))) return true; } }
  return false;
}
// (x0, y0) her feet, (x1, y1) a tile; the samples' footprint (HALF either side) must stand on such tiles too, and each step
// between them is level or down (a climb is taken step by step along the field, never on a straight pull).
function lineClear(S, T, x0, y0, x1, y1) {
  const W = S.wayW, H = S.wayH, D = S.wayD, ex = x1 + .5, ey = y1 + .5, n = Math.ceil(Math.hypot(ex - x0, ey - y0) * 3); let prev = -1, own = -1;
  for (let k = 0; k <= n; k++) {
    const u = n ? k / n : 0, fx = x0 + (ex - x0) * u, fy = y0 + (ey - y0) * u, ci = Math.floor(fy) * W + Math.floor(fx), top = Number(T[ci]?.elev) || 0; if (k === 0) own = ci;
    for (let c = 0; c < 4; c++) {
      const x = Math.floor(fx + (c & 1 ? HALF_X : -HALF_X)), y = Math.floor(fy + (c & 2 ? HALF_Y : -HALF_Y)); if (x < 0 || y < 0 || x >= W || y >= H) return false;
      const i = y * W + x; if (D[i] < 0 || S.wayS[i] || !passable(T[i]) || wallSidesOf(T[i]).length) return false; // thin walls: the field's own way round
      if (own !== ci && fallDamage(top - (Number(T[i].elev) || 0), 1) === Infinity) return false; // (2026-12-24, FOLLOW-A at -7,-17) her footprint over a lethal ledge's corner (landscape.ts fallDamage) once she has left her own tile: the samples' middles missed the drop she fell by
    }
    const i = Math.floor(fy) * W + Math.floor(fx); if (i !== prev) { if (prev >= 0 && (!climb(T[prev], T[i]) || (Number(T[i].elev) || 0) > (Number(T[prev].elev) || 0))) return false; prev = i; }
  }
  return true;
}
// The way point (S.wx, S.wy): the target itself when she can walk straight to it (or is near it, or there is no field); else the
// farthest tile of the field's path from her tile, up to `ahead` steps on, that she can walk straight to. Runs when her tile
// changes; reuses S.wayPath (made once).
function wayStep(S, p, map, W, game = null) {
  const tg = S.target; if (!tg) return;
  const dt = Math.hypot(S.tx - p.x, S.ty - p.y);
  if (!S.wayOk || S.wayMap !== map || dt <= RELIC_HUNTER.focus.near) { S.wx = S.tx; S.wy = S.ty; S.wayTile = -1; S.tight = false; S.noWay = !!S.shut || (S.open && dt > RELIC_HUNTER.focus.near && (S.wayMap !== map || !S.wayOk)); return; } // in the open world it never walks her by the bare bearing (deep water, a drop): it waits for its way
  const x0 = Math.round(p.x), y0 = Math.round(p.y + ROW); if (x0 < 0 || y0 < 0 || x0 >= S.wayW || y0 >= S.wayH) { S.wx = S.tx; S.wy = S.ty; S.tight = false; S.noWay = false; return; }
  const i0 = y0 * S.wayW + x0; if (i0 === S.wayTile) return; S.wayTile = i0; S.noWay = false; laneCommit(S, i0); // (2026-12-23) one side's lanes, kept
  const D = S.wayD, T = map.tiles;
  if (D[i0] < 0) { // off the field (cut off by a wall, a ledge, shallows): back to the nearest tile of it within `rejoin`, never across deadly ground
    S.tight = true; let bj = -1, bd = Infinity; const R = P.rejoin;
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) { const x = x0 + dx, y = y0 + dy; if (x < 0 || y < 0 || x >= S.wayW || y >= S.wayH) continue; const j = y * S.wayW + x, q = dx * dx + dy * dy; if (D[j] >= 0 && q < bd && rejoinStep(T, S.wayW, S.wayH, p.x + FEET_X, p.y + FEET_Y, x, y)) { bd = q; bj = j; } }
    if (bj >= 0) { const x = bj % S.wayW; S.wx = x; S.wy = (bj - x) / S.wayW - ROW; } else { S.wx = S.tx; S.wy = S.ty; S.tight = false; S.noWay = true; } // nothing near: it waits at her side, facing the target
    return;
  }
  const fx = p.x + FEET_X, fy = p.y + FEET_Y;
  S.tight = edgy(T, i0, S.wayW, S.wayH); // beside deadly ground (a bridge, a ledge over a canyon): its bearing does not ease
  if (S.wayKey.startsWith("t:") && lineClear(S, T, fx, fy, Math.round(S.tx), Math.round(S.ty))) { S.wx = S.tx; S.wy = S.ty; return; }
  if (!S.wayPath) S.wayPath = new Int32Array(P.ahead + 1);
  let i = i0, m = 0; S.wayPath[m++] = i;
  for (let s = 0; s < P.ahead && D[i] > 0; s++) {
    const x = i % S.wayW, y = (i - x) / S.wayW; let next = -1;
    for (let k = 0; k < 4; k++) {
      const dx = k === 0 ? 1 : k === 1 ? -1 : 0, dy = k === 2 ? 1 : k === 3 ? -1 : 0, nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= S.wayW || ny >= S.wayH) continue;
      const j = ny * S.wayW + nx; if (D[j] === D[i] - 1 && climb(T[i], T[j]) && !sideWalled(T[i], T[j], dx, dy)) { next = j; break; }
    }
    if (next < 0) break; i = next; S.wayPath[m++] = i;
  }
  if (m === 1) { // at the goal: the target itself, or a lane's middle across the edge
    const E = map.exits; S.wx = S.tx; S.wy = S.ty;
    if (!S.wayKey.startsWith("t:") && E) { if (y0 === 0) { S.wx = E.north; S.wy = -2; } else if (y0 === S.wayH - 1) { S.wx = E.south; S.wy = S.wayH + 1; } else if (x0 === 0) { S.wx = -2; S.wy = E.west; } else if (x0 === S.wayW - 1) { S.wx = S.wayW + 1; S.wy = E.east; } }
    return;
  }
  let k = m - 1; while (k > 1) { const j = S.wayPath[k], x = j % S.wayW; if (lineClear(S, T, fx, fy, x, (j - x) / S.wayW)) break; k--; }
  if (S.wayShort > 0) k = Math.max(1, k - S.wayShort); // (2026-12-21) she has not left her tile for a while: a nearer step of the way (a straight pull the mover refuses)
  const j = S.wayPath[k], x = j % S.wayW; S.wx = x; S.wy = (j - x) / S.wayW - ROW;
  if (S.wayShort > 0 && k === 1 && (S.wayD[j] > 0 || S.wayKey.startsWith("t:"))) { if (x !== x0) S.wy = p.y; else S.wx = p.x; S.wayNext = j; } // stuck one step from it: straight along the step's axis (a climb taken square on)
  const toLane = D[j] === 0 && !S.wayKey.startsWith("t:") ? Math.hypot(S.wx - p.x, S.wy - p.y) : Infinity; if (toLane <= P.laneAsk && laneRefused(S, game, x, (j - x) / S.wayW)) return; // (2026-12-22) over the sea: decided again before she reaches the coast
  if (toLane <= P.laneNear) { const ty = (j - x) / S.wayW; S.wx += (x === 0 ? -2 : x === S.wayW - 1 ? 2 : 0); S.wy += (ty === 0 ? -2 : ty === S.wayH - 1 ? 2 : 0); } // a lane: on through it, once she is at it (2026-12-22: pushed on from afar, the line she walked was not the one checked, and clipped a canyon's corner beside the lane)
}
// (2026-12-22) At a lane, before it leads her through: the open sea beyond it, asked now if no answer came yet (the crossing would
// build that ground at once anyway, game.ts sectionTerrain keeps it). Over the sea: the side is decided again, and it does not
// lead her on (1348 let an unanswered side count as open, and a walker followed it into deep water).
function laneRefused(S, game, x, y) {
  if (!game) return false; const dx = x === 0 ? -1 : x === S.wayW - 1 ? 1 : 0, dy = dx ? 0 : y === 0 ? -1 : y === S.wayH - 1 ? 1 : 0; if (!dx && !dy) return false;
  const key = laneKey(game, dx, dy); if (!key) return false; const sea = SEA_LANES.has(key) ? SEA_LANES.get(key) : laneSeaAsk(game, dx, dy);
  if (sea) { S.refKey = ""; S.wayKey = ""; S.wayTile = -1; } return sea;
}
// Turns angle `a` toward `b` (radians, the short way): eased at `rate` a second, never faster than `max` radians a second.
function easeAngle(a, b, rate, max, dt) {
  let d = b - a; d = Math.atan2(Math.sin(d), Math.cos(d)); let k = d * (1 - Math.exp(-rate * dt)); const m = max * dt;
  if (k > m) k = m; else if (k < -m) k = -m; const r = a + k; return Math.atan2(Math.sin(r), Math.cos(r));
}
// Every frame, leading: its station on the bearing from her to the target (S.tx, S.ty), moving with her; its facing toward the
// target, or toward the place it glances at. Allocates nothing.
function stationStep(S, p, dt, still) {
  const T = RELIC_HUNTER.station, G = T.glance, W = RELIC_HUNTER.walk, wx = Number.isFinite(S.wx) ? S.wx : S.tx, wy = Number.isFinite(S.wy) ? S.wy : S.ty, dx = wx - p.x, dy = wy - p.y, d = Math.hypot(S.tx - p.x, S.ty - p.y);
  if (!Number.isFinite(S.bear)) S.bear = d > 1e-6 ? Math.atan2(dy, dx) : 0; // hopping down: straight onto the bearing
  else if (S.tight) S.bear = Math.atan2(dy, dx); // beside deadly ground: straight onto the way (2026-12-22: also just after a lane's answer came; eased then, it swung out over the sea at a coast's lane and a walker following it drowned)
  else if (d > T.hold) S.bear = easeAngle(S.bear, Math.atan2(dy, dx), T.turn, T.turnMax, dt);
  const want = S.noWay ? Math.min(T.wait, d * T.share) : Math.min(W.offset, d * T.share); S.rad += (want - S.rad) * (1 - Math.exp(-T.out * dt)); // no walkable way known: close at her side (it never leads her off safe ground)
  const ox = S.x, oy = S.y; S.x = p.x + Math.cos(S.bear) * S.rad; S.y = p.y + Math.sin(S.bear) * S.rad;
  let gx = wx, gy = wy, slow = false; // it faces the way it leads her (the target itself once on the straight)
  if (S.glI >= 0 && !still) {
    if (S.glPre > 0) S.glPre -= dt; // settled on its target first
    else { // its `hold` counts once it has turned to the place (slowly while it is still turning, so a glance always ends)
      const q = S.gl[S.glI], aim = Math.atan2(q.y - S.y, q.x - S.x), a = aim - S.head; gx = q.x; gy = q.y; slow = true;
      S.glT -= Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) <= G.arrive ? dt : dt * G.creep; if (S.glT <= 0) { S.glI++; S.glT = G.hold; if (S.glI >= S.glN) { S.glI = -1; S.glSlow = G.settle; gx = wx; gy = wy; } } }
  } else if (still) S.glI = -1;
  if (S.glSlow > 0) { S.glSlow -= dt; slow = true; }
  const fx = gx - S.x, fy = gy - S.y, goal = fx * fx + fy * fy > 1e-6 ? Math.atan2(fy, fx) : Number.isFinite(S.head) ? S.head : S.bear;
  S.head = !Number.isFinite(S.head) || still ? goal : easeAngle(S.head, goal, T.face, slow ? G.turn : T.faceMax, dt);
  const c = Math.cos(S.head); if (Math.abs(c) > .05) S.face = c < 0 ? -1 : 1; // the old left/right facing, for what still reads it
  const step = Math.hypot(S.x - ox, S.y - oy); S.moving = step > T.moving * dt ? 1 : 0; S.phase = (S.phase + step / W.stride) % 1e6;
  if (S.excited && !S.moving && !still) { S.moving = 1; S.phase = (S.phase + T.excite.tap * dt) % 1e6; } // the excited stance: its feet tap
  if (S.jump > 0) S.jump = Math.max(0, S.jump - dt);
}
// Standing by (a crossing its hunt does not reach): close at her side on the bearing it held, facing along it. Allocates nothing.
function standBy(S, p, dt) {
  const T = RELIC_HUNTER.station, ox = S.x, oy = S.y; S.rad += (T.wait - S.rad) * (1 - Math.exp(-T.out * dt));
  S.x = p.x + Math.cos(S.bear) * S.rad; S.y = p.y + Math.sin(S.bear) * S.rad;
  S.head = Number.isFinite(S.head) ? easeAngle(S.head, S.bear, T.face, T.faceMax, dt) : S.bear; const c = Math.cos(S.head); if (Math.abs(c) > .05) S.face = c < 0 ? -1 : 1;
  const step = Math.hypot(S.x - ox, S.y - oy); S.moving = step > T.moving * dt ? 1 : 0; S.phase = (S.phase + step / RELIC_HUNTER.walk.stride) % 1e6; S.glI = -1; S.excited = false;
}
// A step of the way she stood stuck before for `stuck` looks (the mover refused it: a ledge, a corner the field took for open): it
// is left out of this map's fields from now on (a fixed ring of `bans`), so the way goes round it.
function banStep(S, j) { if (S.banMap !== S.wayMap) { S.banMap = S.wayMap; S.banN = 0; } if (!S.ban) { S.ban = new Int32Array(P.bans); S.banN = 0; S.banI = 0; } S.ban[S.banI] = j; S.banI = (S.banI + 1) % P.bans; if (S.banN < P.bans) S.banN++; S.wayNext = -1; }
// A cue's hop (RELIC_HUNTER.station.cue): `kind` change or near.
function stationCue(S, kind) { const C = RELIC_HUNTER.station.cue[kind]; S.jump = S.jumpLen = C.len; S.jumpH = C.height; S.jumpN = C.hops; }
// At each look: the cues (its target changed; she came near it) and the glances (the nearest other relics or sites in range, at
// most RELIC_HUNTER.station.glance.max, into S.gl). Reads the senses' pool; changes nothing they decide.
function stationLook(S, p, st, still) {
  const T = RELIC_HUNTER.station, G = T.glance, lead = S.mode === "lead", id = S.target ? S.target.id : "";
  let n = 0;
  if (S.target && !still) for (let i = 0; i < S.n; i++) {
    const e = S.pool[i]; if (!e.alive || e.hide || e === S.target || e.id === id || e.cls === "treasure") continue;
    const d = Math.hypot(e.x - p.x, e.y - p.y); if (!(d <= st.tiles)) continue;
    let k = Math.min(n, G.max - 1); if (n >= G.max && d >= S.gl[k].d) continue; // the nearest few, kept in order
    while (k > 0 && S.gl[k - 1].d > d) { const a = S.gl[k], b = S.gl[k - 1]; a.x = b.x; a.y = b.y; a.d = b.d; k--; }
    const q = S.gl[k]; q.x = e.x; q.y = e.y; q.d = d; if (n < G.max) n++;
  }
  const changed = id !== S.tgtId;
  if (changed && lead && S.tgtId && id && !still) stationCue(S, "change");
  S.tgtId = id;
  if (S.target) {
    if (!S.excited && S.dist <= T.excite.tiles) { S.excited = true; if (lead && !still && !changed) stationCue(S, "near"); }
    else if (S.excited && S.dist > T.excite.exit) S.excited = false;
  } else S.excited = false;
  const since = S.clock - S.glAt;
  if (still || n === 0) S.glI = -1;
  else if (S.glI < 0 && ((n > S.glPrev && since >= G.fresh) || (changed && since >= G.again))) { S.glN = n; S.glI = 0; S.glT = G.hold; S.glPre = G.delay; S.glAt = S.clock; }
  if (S.glI >= 0 && n < S.glN) S.glN = n; if (S.glI >= S.glN) S.glI = -1;
  S.glPrev = n;
}
// The places a new focus is looked for first (RELIC_HUNTER.focus; relic-hunter.ts chooseFocus): her compass pin, then the live
// leads of a relic, the Nimbus and the two pairs, nearest first. Made only when a focus is chosen (never per frame).
const LEAD_KINDS = new Set(["relic", "nimbus", "bladePair", "mindPair"]);
function preferPlaces(game) {
  const save = game.save, out = [], pin = save.guidance?.pin; if (pin && Number.isInteger(pin.rx) && Number.isInteger(pin.ry)) out.push({ rx: pin.rx, ry: pin.ry });
  const leads = liveRumours(save).filter((r) => LEAD_KINDS.has(r.kind) && Number.isInteger(r.rx) && Number.isInteger(r.ry));
  leads.sort((a, b) => Math.max(Math.abs(a.rx - game.rx), Math.abs(a.ry - game.ry)) - Math.max(Math.abs(b.rx - game.rx), Math.abs(b.ry - game.ry)));
  for (const r of leads) out.push({ rx: r.rx, ry: r.ry }); return out;
}
// (2026-12-22) Her movement points along the way it shows (within about 60 degrees): only then is a look on the same tile "stuck
// on the way". Walking her own way into a wall (toward a lead the compass shows, say) no longer shortens and turns its way round her.
function pushingOnWay(S, p) {
  const v = p?.lastMoveVector, wx = Number.isFinite(S.wx) ? S.wx : S.tx, wy = Number.isFinite(S.wy) ? S.wy : S.ty; if (!v || !Number.isFinite(wx) || !Number.isFinite(wy)) return false;
  const dx = wx - p.x, dy = wy - p.y; if (Math.hypot(dx, dy) < 1) return true; // (2026-12-22) a step under her feet she cannot make: any push counts, so the step is banned and the way goes round
  const m = Math.hypot(dx, dy) * Math.hypot(v.x, v.y); return m > 1e-6 && (dx * v.x + dy * v.y) / m >= .5;
}
// (2026-12-22) the next tier's find, far and never laid: re-homed round her (RELIC_LEADS.rehome, as every far find), the focus following.
function tierHome(game, save, fo) {
  if (!fo || !RELIC_HUNTER.series.tiers.includes(fo.field) || !Number.isInteger(fo.t) || !rehomeOn(save)) return;
  if (Math.max(Math.abs(fo.rx - game.rx), Math.abs(fo.ry - game.ry)) <= RELIC_LEADS.rehome.reach) return;
  const m = rehomeFind(save, fo.field, fo.t, game.rx, game.ry); if (m?.moved) { fo.rx = m.q.rx; fo.ry = m.q.ry; }
}
// (2026-12-22, Tim: "first step, next step, third step") a step of a line taken: the compass moves on to the next step with the
// spider (its partner's lead, else its section), when the compass was on the step just done, on a relic lead, or on nothing.
function seriesCompass(game, save, done, fo) {
  if (!fo || !done || !mapOn(save)) return; const g = save.guidance, pin = g?.pin;
  if (g?.follow || g?.pick || (pin && !(pin.rx === done.rx && pin.ry === done.ry) && pin.name !== RELIC_LEADS.name)) return;
  const lead = liveRumours(save).find((r) => Object.hasOwn(PAIR_RECORDS, r.kind) && r.rx === fo.rx && r.ry === fo.ry);
  setCompassChoice(save, { pin: lead ? pinFor(save, lead) : { rx: fo.rx, ry: fo.ry, name: fo.name } });
}
// A fight is on (no quiet line over it): a foe that has her in its sights.
const fighting = (game) => { const E = game.enemies; if (Array.isArray(E)) for (let i = 0; i < E.length; i++) { const e = E[i]; if (e && e.aggro && !e.dead) return true; } return false; };
// Whether her compass is pinned on the focus's section (a place she chose to follow): RELIC_UNREACH never passes such a relic over.
const pinnedOn = (save, fo) => { const q = save?.guidance?.pin; return !!q && q.rx === fo.rx && q.ry === fo.ry; };
// RELIC_UNREACH's candidates: the id of the target it may pass over, or "". Its focus in the open world, when it took that itself
// (not her pick, not a relic her compass is pinned on); and (2026-12-24, FOLLOW-A in a Starfield cistern at 11,22: the entry's
// floor island ringed by the drop, its only ways a raft and the cistern's pool, the way field's ground neither) inside a crossing,
// the area's own relic it holds where its focus cannot be followed (relic-hunter.ts senseRelic's S.localId; no hunt locked): it
// stood at her side facing a Wardrobe cache across the drop for good. Read at a look only.
function ownTarget(game, save, sp, S) {
  const fo = sp.focus, tid = S.target?.id;
  if (fo && fo.by !== "pick" && fo.src === "find" && !pinnedOn(save, fo) && game.area === "overworld" && tid === fo.id) return fo.id;
  return !sp.lock && game.area !== "overworld" && S.localId && tid === S.localId ? S.localId : "";
}
// Passes `id` over (RELIC_UNREACH.keep seconds): a focus is let go, an area's own relic is no longer held; the next look chooses again.
function passOver(sp, S, id) { markUnreachable(S, id); if (sp.focus?.id === id) delete sp.focus; if (S.localId === id) S.localId = ""; S.timer = 0; }
function look(game, save, sp, S, p, fv, now) {
  const key = game.areaStateId(), st = hunterStats(sp.level), W = mapWidth(game.map, game.area);
  // RELIC_UNREACH: a relic it took itself (not a hunt she chose) with no walkable way for a while is passed over; the next look chooses again
  { const id = ownTarget(game, save, sp, S), dt = RELIC_HUNTER.every; if (id) { if (S.noWayFor === undefined || S.noWayId !== id) { S.noWayFor = 0; S.noWayId = id; } S.noWayFor = S.noWay ? S.noWayFor + dt : Math.max(0, S.noWayFor - dt * RELIC_UNREACH.ease); } else S.noWayFor = 0; // a way that comes and goes as its lanes are asked does not start it again
    if (id && S.noWayFor >= RELIC_UNREACH.after) { passOver(sp, S, id); S.noWayFor = 0; } }
  { const ti = Math.round(p.y + ROW) * 4096 + Math.round(p.x); if (ti === S.lookTile && S.mode === "lead" && now - (Number(game.resolveMovedAt) || -1e9) < RELIC_HUNTER.every * 1200 && pushingOnWay(S, p)) { S.lookSame = (S.lookSame || 0) + 1; if (S.lookSame >= 2) { S.wayShort = Math.min(P.ahead, S.lookSame - 1); S.wayTile = -1; } if (S.lookSame % P.stuck === 0 && S.wayNext >= 0) { banStep(S, S.wayNext); S.wayKey = ""; } const id = S.lookSame >= RELIC_UNREACH.stuck ? ownTarget(game, save, sp, S) : ""; if (id) { passOver(sp, S, id); S.lookSame = 0; S.wayShort = 0; S.wayTile = -1; } } else { S.lookTile = ti; S.lookSame = 0; if (S.wayShort) { S.wayShort = 0; S.wayTile = -1; } } } // a way she pushes on and does not move along (her own movement input, game.ts resolveMovedAt) is shortened, a step a look; standing still by choice changes nothing
  S.tier = apertureTier(save.perception?.aperture || 0); // (RELIC_HUNTER.series.tiers) how far a tier find's line may go on now
  const r = senseRelic(S, save, game.map, game.area, key, game.rx, game.ry, p.x, p.y, fv.x, fv.y, W, (S.prefer ||= () => preferPlaces(game)), (S.live ||= () => liveFocus(game)));
  if (r.series) { tierHome(game, save, sp.focus); seriesCompass(game, save, r.taken, sp.focus); } // a step of a line done: a far next tier comes near her; the compass moves on with it when nothing else holds it
  if (r.tierWait) game.message = RELIC_HUNTER.series.tierWait(siteName(r.tierWait.field) || "these relics", r.tierWait.t);
  for (const e of r.found) { // found by her while it was out: experience, and the hunt ends if it was this one
    const up = hunterGain(save, e.cls); S.glow = 1;
    if (sp.lock && sp.lock.id === e.id) { huntRelease(save); say(game, RELIC_HUNTER.text.found, `${e.name} · the Relic Hunter climbs back to your shoulder`); }
    if (up) say(game, `${RELIC_HUNTER.name.toUpperCase()} · LEVEL ${up}`, RELIC_HUNTER.text.level(up));
    if (game.relicOffer?.lock?.id === e.id) game.relicOffer = null;
  }
  if (sp.lock && !S.lockHit && (sp.lock.src === "object" ? sp.lock.area === key : game.area === "overworld")) { // its target is gone: taken, or no longer there
    const L = sp.lock, taken = L.src === "find" && (findRecord(save, L.field, Number.isInteger(L.t) ? L.t : -1)?.state === "opened"); huntRelease(save);
    if (taken) say(game, RELIC_HUNTER.text.found, `${L.name} · the Relic Hunter climbs back to your shoulder`); else game.message ||= RELIC_HUNTER.text.lost;
  }
  if (r.taken) say(game, RELIC_HUNTER.text.found, r.taken.name); // its focus taken: the next is chosen at once (the turn's line below)
  if (S.target && S.annexWall) eyeHint(game, save, sp, S, p, now);
  if (S.target && S.headOnly) { S.tx = S.target.x; S.ty = S.target.y; S.wayOk = false; S.wayKey = ""; S.shut = false; S.open = false; } // (2026-12-23) a heading only (RELIC_GUIDE): no walked way
  else if (S.target) { S.tx = S.target.x; S.ty = S.target.y; wayField(S, game.map, W, game); if ((S.shut || (S.deadFor === S.target.id && S.deadN >= P.deadSay)) && S.shutSaid !== S.target.id && !WAY.water) { S.shutSaid = S.target.id; game.message = RELIC_HUNTER.focus.water(S.target.name); } } // shut in, or many dead ends round it: across water, most likely
  if (game.relicOffer && game.relicOffer.at == null) game.relicOffer.at = now; // a lead's card made as an area loaded: its time starts at the first look
  if (game.relicOffer && now - game.relicOffer.at > RELIC_HUNTER.notice.gap * 2000) game.relicOffer = null;
  // a new focus out of range: one line where it turns (never a banner; once a relic); in range, the banner below tells it
  const fo = sp.focus;
  guideLine(game, S, fo);
  if (r.turned && fo && S.turnSaid !== fo.id && !r.entered.length) {
    S.turnSaid = fo.id; const now = guideWords(save, fo.id, fo.rx, fo.ry, game.rx, game.ry), name = fo.step ? `${fo.name} (${fo.step})` : fo.name; // (2026-12-23) its way as it can tell it at its level
    if (r.series) game.message = RELIC_HUNTER.series.on(fo.name, fo.step || RELIC_HUNTER.series.words(2, RELIC_HUNTER.series.of));
    else { const q = fo.field ? findRecord(save, fo.field, Number.isInteger(fo.t) ? fo.t : -1) : null, unlaid = !!q && game.area === "overworld" && !annexHome(q) && !laidFind(q) && guideFor(save).lead === "door"; game.message ||= (unlaid ? RELIC_HUNTER.focus.unlaid : RELIC_HUNTER.focus.turn)(name, now); } // (2026-12-22) not laid yet: it leads to the section, and says so
  } else if (r.stepped && fo?.step) game.message ||= RELIC_HUNTER.series.on(fo.name, fo.step); // (2026-12-22) the next step of its route
  for (const e of r.entered) { // its target came into range: told, once
    if (now - S.noticeAt < RELIC_HUNTER.notice.gap * 1000) { unsee(S, e.id); continue; } // too soon after the last: told at a later look
    S.glow = 1; S.turnSaid = e.id;
    relicSide(fv.x, fv.y, e.x - p.x, e.y - p.y, st.dirs, SIDE);
    const range = e.src === "find" ? Math.max(st.tiles, (st.sections + .5) * W) : st.tiles, d = Math.hypot(e.x - p.x, e.y - p.y);
    const detail = `${e.name} · ${SIDE.side.replace("-", " and ")} · ${bandWord(Math.max(0, Math.min(st.bands - 1, Math.floor((1 - Math.min(1, d / range)) * st.bands))), st.bands)}`;
    say(game, RELIC_HUNTER.text.inRange, detail); game.message ||= `Relic in range: ${detail}.`; S.noticeAt = now;
    if (!sp.lock || sp.lock.id !== e.id) game.relicOffer = { lock: lockFor(e, key), name: e.name, another: false, title: RELIC_HUNTER.text.inRange, detail, button: RELIC_HUNTER.text.hunt, at: now }; // "Let's hunt for it": her own choice, kept in the save
  }
  nearbyLine(game, save, sp, S, now);
}
// Another relic she could take, near, while it follows its focus (RELIC_HUNTER.focus.nearby): one quiet line and the card to hunt
// it instead; never switched by itself. Once a relic (spider.noted), at most once every `gap` seconds of play (spider.notedAt),
// never while a fight is on or a card is already up.
function nearbyLine(game, save, sp, S, now) {
  const e = S.near, N = RELIC_HUNTER.focus.nearby, focus = sp.lock || sp.focus; if (!e || !S.target || !focus || game.relicOffer || fighting(game) || focus.by === "pick") return; // (2026-12-22) her pick is never offered away
  const t = Number(save.playSeconds) || 0; if (Number.isFinite(sp.notedAt) && t - sp.notedAt < N.gap) return;
  // an object of this section that a record places is noted (and hunted) as that record's site, so it is told once either way
  let id = e.id, lock = null;
  if (e.src === "object" && game.area === "overworld") eachSite(save, (field, t, site, rx, ry, x, y, name, cls) => { if (rx === game.rx && ry === game.ry && x === e.x && y === e.y) { id = site ? `${field}:${site}` : `find:${field}:${t}`; lock = { id, src: "find", field, ...(t >= 0 ? { t } : {}), ...(site ? { site } : {}), rx, ry, name, cls }; return true; } });
  if (Array.isArray(sp.noted) && sp.noted.includes(id)) return;
  if ((sp.lock || sp.focus)?.id === id) return;
  (sp.noted ||= []).push(id); if (sp.noted.length > N.kept) sp.noted.splice(0, sp.noted.length - N.kept); sp.notedAt = t;
  const way = e.src === "find" ? guideWay(guideFor(save).dirs, e.rx - game.rx, e.ry - game.ry) : "", hint = `${e.name}${way && way !== "here" ? `, ${way}` : ""}`;
  game.message = RELIC_HUNTER.focus.nearbyText(hint, focus.name); S.glow = 1;
  game.relicOffer = { lock: lock || lockFor(e, game.areaStateId()), name: e.name, another: true, title: RELIC_HUNTER.text.another, detail: hint, button: RELIC_HUNTER.text.switchTo, at: now, quiet: true };
}
// (2026-12-21, follow-up) her hunt's annex lies behind an eye wall, and she has come to it: one line in the spider's voice, once a
// wall (spider.walls, bounded), throttled (RELIC_HUNTER.eyeHint.gap seconds of play, S.eyeAt), never over a fight.
function eyeHint(game, save, sp, S, p, now) {
  const E = RELIC_HUNTER.eyeHint, id = S.annexWall; if (!id || Math.hypot(S.target.x - p.x, S.target.y - p.y) > E.near || fighting(game)) return false;
  if (Array.isArray(sp.walls) && sp.walls.includes(id)) return false;
  const t = Number(save.playSeconds) || 0; if (Number.isFinite(S.eyeAt) && t - S.eyeAt < E.gap) return false;
  (sp.walls ||= []).push(id.slice(0, RELIC_HUNTER.focus.idText)); if (sp.walls.length > E.kept) sp.walls.splice(0, sp.walls.length - E.kept); S.eyeAt = t;
  game.message = E.text; S.glow = 1; return true;
}
const SIDE = { rel: 0, side: "ahead", ux: 0, uy: -1 };
// (2026-12-23) Where its level withholds the way (relic-hunter.ts RELIC_GUIDE: she stands in its area, in its section, in its
// dungeon, on another floor, in the marked stretch) or gives the floor and way inside: one line, once a place and relic (runtime).
function guideLine(game, S, fo) {
  const k = S.guideLine; if (!k || !fo) return; const key = `${k}|${fo.id}|${k === "area" || k === "section" || k === "sectionOpen" ? "" : game.areaStateId()}`; if (S.guideSaid === key) return;
  const W = RELIC_GUIDE.words; S.guideSaid = key; S.glow = 1;
  game.message = k === "area" ? W.area(Math.round(S.guideR)) : k === "floor" ? W.floor(S.guideWay) : k === "deepFloor" ? W.deepFloor(S.guideFloor, S.guideWay) : W[k];
}
const unsee = (S, id) => { for (const list of [S.seen, S.seenFinds]) { const i = list.indexOf(id); if (i >= 0) list.splice(i, 1); } };

// ---------------------------------------------------------------- "Let's hunt for it"
// Locks the hunt on the offer (the card's button). Returns { ok, message }.
export function huntRelic(game) {
  const o = game.relicOffer;
  if (o?.follow) { setCompassChoice(game.save, { follow: o.follow }); game.relicOffer = null; return { ok: true, message: (game.message = `The compass turns to ${o.detail || "it"}.`) }; } // Hidden Deeds (hidden-deeds-run.ts): a quest a deed opened, offered for the compass
  if (!o?.lock || !game.save?.relicHunt?.spider?.owned) return { ok: false, message: "Nothing to hunt." };
  if (o.pin) setCompassChoice(game.save, { pin: o.pin }); // a region lead's card: the player's own choice, so the compass follows it (Tim's one needle)
  const l = huntLock(game.save, o.lock); game.relicOffer = null; if (!l) return { ok: false, message: "Nothing to hunt." };
  const S = relicRuntime(game); S.timer = 0; // look again at once
  return { ok: true, message: (game.message = RELIC_HUNTER.text.hunting(l.name)) };
}

// ---------------------------------------------------------------- a lead's cache opened (game.ts interact)
// The spider's own look sees the cache turn empty beside her (experience, the hunt's end), as for every relic-class find.
export function openRegionCacheHere(game, o) {
  const r = openRegionCache(game.save, o, (item) => game.storeFoundGear(item));
  game.message = r.message; if (r.first) followLeads(game); // the lead is spent: a compass pinned on it is let go
  return r;
}

// ---------------------------------------------------------------- a Pentagon's relics (RELIC_LEADS.pent; 2026-12-21, follow-up)
// One record a Pentagon she has seen within `reach` that still has unread relics (save.relicHunt.pent, additive). The spider leads
// to its door; in its courts, to a door into the rings on the way to a chamber with a relic unread; in a chamber, nothing while
// that floor still has one (she finds it herself; the spider's own sense of the area's relics is as before), else the stairs, a
// door or an opened link end on the way to the nearest such floor. Spent when the hall's count is complete. Everything is read
// from the Pentagon's plan (pentagon.ts pentagonPlan, pure and memoised) and its base floor's history; nothing is generated.
const PENT = RELIC_LEADS.pent;
const pentHistory = (save, base) => save?.consequences?.dungeons?.[`${base}:f1`] || null;
const chamberOf = (base, n) => `${base}:f${n + 1}`;
// The relics of the hall (their indices, pentagon.ts: one in seven chambers; a sealed chamber's own from version 5), and which
// chamber holds each. Memoised by base (a few plans).
const PENT_RELICS = new Map();
function hallRelics(plan) {
  let m = PENT_RELICS.get(plan.base); if (m) return m; m = new Map();
  for (const q of plan.nodes) { if (q.relic !== undefined) m.set(q.relic, q.id); if (q.kind === "sealed" && q.sealedVault !== undefined && plan.V >= 5) m.set(PENTAGON.relics.length + q.sealedVault, q.id); }
  if (PENT_RELICS.size >= 8) PENT_RELICS.clear(); PENT_RELICS.set(plan.base, m); return m;
}
const unreadIn = (save, q, plan) => { const H = pentHistory(save, q.base), read = new Set(H?.pentRelics || []), gone = new Set(q.gone || []), out = new Set(); for (const [k, id] of hallRelics(plan)) if (!read.has(k) && !gone.has(k)) out.add(id); return out; };
// Spends a record whose hall is complete. True when it was spent now.
function pentTick(save, q, plan = pentagonPlan(save.seed, q.cx, q.cy, q.V)) { if (q.state !== "waiting" || plan.base !== q.base || unreadIn(save, q, plan).size) return false; q.state = "opened"; return true; }
export function pentTickAll(save) { const R = save?.relicHunt?.pent; if (!Array.isArray(R?.finds)) return 0; let n = 0; for (const q of R.finds) if (q.state === "waiting" && pentTick(save, q)) n++; return n; }
// The way from `from` (a chamber's id, or a place: land, c0..c4, central) to the nearest chamber with a relic unread, over the
// plan's doors (fallen, sigil, secret and shortcut doors cost more: open ways first; an opened link end as an open door). The first
// step { to, edge? world? }, or null. Small: a Pentagon has a few dozen chambers and places; runs at a look, never per frame.
function pentRoute(save, plan, q, from, want) {
  if (!want.size) return null; const H = pentHistory(save, q.base), opened = new Set(H?.labOpen || []), adj = new Map();
  const link = (a, b, w, via) => { (adj.get(a) || adj.set(a, []).get(a)).push({ to: b, w, via }); (adj.get(b) || adj.set(b, []).get(b)).push({ to: a, w, via }); };
  for (const e of plan.edges) if (!e.cut) link(e.a, e.b, e.sigil || e.shortcut || e.secret ? 4 : 1, { edge: e });
  for (const w of plan.world) if (!w.balcony) link(w.node, w.place, w.exterior && !opened.has(w.exterior) ? 4 : 1, { world: w });
  for (const L of plan.links || []) if (opened.has(pentagonLinkKey(L.id))) link(L.near, L.deep, 1, { link: L });
  const dist = new Map([[from, 0]]), first = new Map(), done = new Set();
  for (;;) { let v = null, bd = Infinity; for (const [k, d] of dist) if (!done.has(k) && d < bd) { bd = d; v = k; } if (v === null) return null; done.add(v);
    if (want.has(v) && v !== from) return first.get(v);
    for (const n of adj.get(v) || []) { const d = bd + n.w; if (d < (dist.get(n.to) ?? Infinity)) { dist.set(n.to, d); first.set(n.to, v === from ? { to: n.to, ...n.via } : first.get(v)); } } }
}
// The hook relic-hunter.ts findTarget asks (installRehome `pent`): { rx, ry, x, y } (a section and its tile), or null: in a chamber,
// nothing to point at (a relic unread on this floor, or no way on); in the open world, the record's own door.
function pentStep(save, map, area, q, rx, ry, px, py) {
  const plan = pentagonPlan(save.seed, q.cx, q.cy, q.V); if (plan.base !== q.base) return null;
  if (pentTick(save, q, plan)) return null; // complete now: the next look sees it spent
  let want = unreadIn(save, q, plan);
  if (area === "overworld") {
    if (map?.pentagon?.base !== q.base) return null; // outside it: the record's door
    const gx = (rx - q.cx + 1) * 32 + Math.floor(px), gy = (ry - q.cy + 1) * 32 + Math.floor(py + .3), R = regionAt(gx, gy), place = R.kind === "court" ? `c${R.face}` : R.kind === "central" ? "central" : "land";
    if (place === "land") return null;
    const st = pentRoute(save, plan, q, place, want), w = st?.world; if (!w?.out) return null; // a court's door into the rings on the way
    return { rx: q.cx - 1 + Math.floor(w.out.gx / 32), ry: q.cy - 1 + Math.floor(w.out.gy / 32), x: ((w.out.gx % 32) + 32) % 32, y: ((w.out.gy % 32) + 32) % 32 };
  }
  const B = map?.building; if (!B?.pentagon || B.base !== q.base || !Number.isInteger(B.node) || B.node < 0) return null; const node = plan.nodes[B.node]; if (!node) return null;
  if (want.has(node.id)) { // a relic of this floor unread: she finds it herself; one its chamber had no room to lay is let go
    const objs = map.objects || [], lost = []; for (const [k, id] of hallRelics(plan)) if (id === node.id && !(pentHistory(save, q.base)?.pentRelics || []).includes(k) && !(q.gone || []).includes(k) && !objs.some((o) => o.kind === "pentRelic" && o.relic === k)) lost.push(k);
    if (!lost.length) return null; q.gone = [...(q.gone || []), ...lost]; if (pentTick(save, q, plan)) return null; want = unreadIn(save, q, plan); if (want.has(node.id)) return null;
  }
  const st = pentRoute(save, plan, q, node.id, want); if (!st) return null;
  let o = null; const objs = map.objects || [];
  if (st.world) o = objs.find((p) => p.kind === "exit" && p.id === `building-exit-${st.world.key}`);
  else if (st.link) o = objs.find((p) => p.kind === "pentShortcut" && p.link === st.link.id);
  else { const to = chamberOf(q.base, plan.nodes.find((n) => n.id === st.to)?.n ?? -1); o = objs.find((p) => p.kind === "buildingStair" && p.toId === to && !p.counterpartId); }
  return o && Number.isFinite(o.x) ? { rx, ry, x: o.x, y: o.y } : null;
}
installRehome({ pent: pentStep });
// A record for each Pentagon she has seen (a section of it explored) within `reach` that has a relic unread and no record yet; at
// most `max` waiting. Its door: the land gate or open side door nearest her now (kept on the record, so a reload leads the same way).
// Bounded: the Pentagon grid's centres within reach (PENTAGON.every apart), each a hash first.
// Centres found to hold no Pentagon (or one already complete), this session: never tested again (runtime only, bounded).
const PENT_NO = new Set(), pentNo = (k) => { if (PENT_NO.size >= 256) PENT_NO.clear(); PENT_NO.add(k); };
export function layPentLeads(game) {
  const save = game.save; if (!save?.relicHunt?.spider?.owned || game.area !== "overworld" || typeof game.pentagonHere !== "function") return 0;
  const E = PENTAGON.every, cx0 = Math.round(game.rx / E) * E, cy0 = Math.round(game.ry / E) * E, k = Math.ceil(PENT.reach / E); let made = 0, asked = 0;
  const R = save.relicHunt.pent, have = Array.isArray(R?.finds) ? R.finds : [], waitingN = have.filter((q) => q.state === "waiting").length;
  if (waitingN >= PENT.max) return 0;
  for (let j = -k; j <= k; j++) for (let i = -k; i <= k; i++) {
    const cx = cx0 + i * E, cy = cy0 + j * E; if (Math.max(Math.abs(cx - game.rx), Math.abs(cy - game.ry)) > PENT.reach || have.some((q) => q.cx === cx && q.cy === cy)) continue;
    if ((hashSeed(`${save.seed}:pentagon:v1:${cx}:${cy}`) % 1000) / 1000 >= PENTAGON.chance) continue;
    let seen = false; for (let dy = -1; dy <= 1 && !seen; dy++) for (let dx = -1; dx <= 1; dx++) if (save.explored?.[`${cx + dx},${cy + dy}`]) { seen = true; break; }
    const ck = `${save.seed}|${cx},${cy}`; if (!seen || PENT_NO.has(ck)) continue; if (++asked > PENT.hard) return made; // at most `hard` Pentagon tests a load (each a few ms the first time)
    if (!game.pentagonHere(cx, cy)) { pentNo(ck); continue; }
    const V = game.pentagonVersion(cx, cy), plan = pentagonPlan(save.seed, cx, cy, V), rec = { t: 0, cx, cy, V, base: plan.base, state: "waiting" };
    if (!unreadIn(save, rec, plan).size) { pentNo(ck); continue; }
    let best = null, bd = Infinity; for (const w of plan.world) if (w.place === "land" && !w.toGate && !w.balcony && !w.exterior && w.out) { const rx = cx - 1 + Math.floor(w.out.gx / 32), ry = cy - 1 + Math.floor(w.out.gy / 32), d = Math.max(Math.abs(rx - game.rx), Math.abs(ry - game.ry)); if (d < bd) { bd = d; best = { key: w.key, rx, ry, x: ((w.out.gx % 32) + 32) % 32, y: ((w.out.gy % 32) + 32) % 32 }; } } // the plan's own order breaks a tie
    if (!best) continue;
    const P = (save.relicHunt.pent ||= { v: PENT.v, n: 0, finds: [] }); P.finds ||= []; rec.t = Math.max(Number(P.n) || 0, ...P.finds.map((q) => q.t + 1)); P.n = rec.t + 1;
    Object.assign(rec, { door: best.key, rx: best.rx, ry: best.ry, x: best.x, y: best.y }); P.finds.push(rec); made++;
    if (waitingN + made >= PENT.max) return made;
  }
  return made;
}
