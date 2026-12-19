// The Relic Hunter's run and the relic leads, on the Game (relic-hunter.ts holds the data and rules). Each function takes the Game
// first, as quest-run.ts does; game.ts keeps a one-line hook for each: relicAreaLoaded at the end of loadArea, tickRelicHunter in
// the update loop, huntRelic for the "Let's hunt for it" card. Runtime lives on the Game (game.relicHunt: relic-hunter.ts
// relicHunterState, never saved; game.relicOffer: the card's offer); what must survive a reload is in save.relicHunt (the lock,
// perched, level and experience, the drought and the lead history).
import { recordRumour, liveRumours, rumourZone } from "./leads.js?v=r1334-a3eb03f03c88";
import { setCompassChoice, compassChoiceIs } from "./types.js?v=r1334-a3eb03f03c88";
import { ANNEX_TREASURE, treasuredItem } from "./treasure-annex.js?v=r1334-a3eb03f03c88";
import { nextFromPool, grantWorld } from "./world-finds.js?v=r1334-a3eb03f03c88";
import { ownedV0 } from "./progression.js?v=r1334-a3eb03f03c88";
import { whipItem } from "./drivers-whip.js?v=r1334-a3eb03f03c88";
import { minesItem } from "./plague-mines.js?v=r1334-a3eb03f03c88";
import { nunchakuItem } from "./tool-nunchaku.js?v=r1334-a3eb03f03c88";
import { gourdItem } from "./benders-gourd.js?v=r1334-a3eb03f03c88";
import { skyHammerItem } from "./sky-hammer.js?v=r1334-a3eb03f03c88";
import { stormWinderItem } from "./storm-winder.js?v=r1334-a3eb03f03c88";
import { asceticItem } from "./ascetic-headdress.js?v=r1334-a3eb03f03c88";
import { sentinelItem } from "./sentinel-rig.js?v=r1334-a3eb03f03c88";
import { zipItem } from "./zipcaster.js?v=r1334-a3eb03f03c88";
import { atlasItem } from "./atlas-stone.js?v=r1334-a3eb03f03c88";
import { cloudItem } from "./cloudfront.js?v=r1334-a3eb03f03c88";
import { greatbowItem } from "./greatbow-find.js?v=r1334-a3eb03f03c88";
import { compassItem } from "./architects-compass-find.js?v=r1334-a3eb03f03c88"; // the Architect's Compass (2026-12-12)
import { installRegionHooks, TRIANGULATION, REGION_WORDS, REGION_CACHE, regionRecord, regionFill, regionKill, regionEntered, regionLeadFire, regionMayTry, layRegionSites, openRegionCache, familyAt, notableFoe } from "./region-leads.js?v=r1334-a3eb03f03c88"; // Region Leads (2026-12-11)
import { apertureTier } from "./world.js?v=r1334-a3eb03f03c88";
import { mapWidth } from "./tool-kit.js?v=r1334-a3eb03f03c88";
import { RELIC_HUNTER, RELIC_LEADS, ensureRelicHunt, relicFindsTick, relicLeadDue, relicLeadTold, relicLeadPlace, relicHunterState, senseRelic, hunterGain, hunterLearn, hunterStats, huntLock, huntRelease, revalidateLock, lockFor, relicSide, bandWord, findRecord } from "./relic-hunter.js?v=r1334-a3eb03f03c88";

// The rewards a lead's cache may hold (region-leads.ts): handed over once, here, where the heavy modules are already loaded.
installRegionHooks({ ANNEX_TREASURE, treasuredItem, nextFromPool, grantWorld, ownedV0, copy: { driversWhip: whipItem, plagueMines: minesItem, nunchaku: nunchakuItem, bendersGourd: gourdItem, skyHammer: skyHammerItem, stormWinder: stormWinderItem, asceticHeaddress: asceticItem, sentinelRig: sentinelItem, zipcaster: zipItem, atlasStone: atlasItem, cloudfront: cloudItem, greatbow: greatbowItem, architectsCompass: compassItem } });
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
  S.tgtId = ""; S.jump = 0; S.jumpLen = 1; S.jumpH = 0; S.jumpN = 1; S.excited = false; return S;
}
const stillOf = (game) => !!(game.presentation?.reduceMotion || game.presentation?.safeMode);

// ---------------------------------------------------------------- an area loaded
// The lock is re-validated (an object's hunt ends when its area is left; a world find's while it waits where it was), the senses
// start over, and in the open world: finds opened are counted (the drought, the spider's waking), a live lead follows its find
// if it moved, and a lead due is told (one at a time, RELIC_LEADS.gap apart).
export function relicAreaLoaded(game, area) {
  const save = game.save; if (!save) return null; const R = rec(game), sp = R.spider, S = relicRuntime(game), key = game.areaStateId();
  if (sp.owned && revalidateLock(save, area, key)) game.message ||= RELIC_HUNTER.text.lost;
  S.map = null; S.target = null; S.timer = 0; game.relicOffer = null;
  S.mode = sp.perched ? "perch" : "lead"; S.hop = 0; stationReset(S); const p = game.player; if (p) { S.x = p.x; S.y = p.y; }
  const fresh = game._relicNew === true, first = game._relicFirstSeen === true; game._relicNew = false; game._relicFirstSeen = false;
  if (area === "dungeon") { relicEntered(game); return tryRegionLead(game); }
  if (area !== "overworld") return null;
  // Region Leads (Tim, 2026-12-11): the spider comes from Sela's first errand (quests.ts "relic-hunter"); the first relic opened
  // still wakes it, as before, on a journey that never ran the errand.
  if (relicFindsTick(save) === "joined") { sayOnArrival(game, S, RELIC_HUNTER.name.toUpperCase(), RELIC_HUNTER.text.joinedBanner); game.message = `${R.drought.hw > 1 ? RELIC_HUNTER.text.joinedLate : RELIC_HUNTER.text.joined} ${RELIC_HUNTER.text.holdHint}`; } // the old first-find wake: a fallback only
  if (fresh) relicExplore(game, "section", familyAt(save, game.rx, game.ry));
  layRegionSites(game.map, save, game.rx, game.ry, first); // a lead's cache, the section's last object, on ground first seen
  followLeads(game);
  const lead = relicLeadDue(save, game.rx, game.ry, apertureTier(save.perception?.aperture || 0), liveRumours(save).some((r) => r.kind === "relic"), game.reliquaryArea?.(area) || "", { drought: false }); // trackers first; the drought is the gauge's now
  if (!lead) return tryRegionLead(game);
  const { detail, ...kept } = lead; recordRumour(save, kept, "relic-hunter"); relicLeadTold(save, lead, save.playSeconds);
  sayOnArrival(game, S, RELIC_LEADS.banner, detail); game.message ||= lead.text; return lead;
}
// A live lead whose find moved on (a town stood there, or the section could not hold its cache) follows it, and so does a compass
// pinned on it; a pin on a lead that is spent is let go (it would point at nothing).
function followLeads(game) {
  const save = game.save, live = liveRumours(save).filter((r) => r.kind === "relic");
  for (const r of live) {
    const at = relicLeadPlace(save, r); if (!at || (at.rx === r.rx && at.ry === r.ry)) continue;
    const pinned = compassChoiceIs(save.guidance, { pin: { rx: r.rx, ry: r.ry, name: r.name } }), { rumour } = recordRumour(save, { ...r, rx: at.rx, ry: at.ry }, r.by || "relic-hunter", r.at);
    if (pinned) setCompassChoice(save, { pin: pinFor(save, rumour) });
  }
  const pin = save.guidance?.pin; if (pin?.name === RELIC_LEADS.name && !liveRumours(save).some((r) => r.kind === "relic" && r.rx === pin.rx && r.ry === pin.ry)) setCompassChoice(save, {});
}
const pinFor = (save, r) => { const zone = rumourZone(save, r); return { rx: r.rx, ry: r.ry, name: r.name || RELIC_LEADS.name, ...(zone ? { zone } : {}) }; };
const spiderLevel = (game) => Number(game.save?.relicHunt?.spider?.level) || 1;
const spiderOut = (game) => !!game.save?.relicHunt?.spider?.owned; // once owned, always out (Tim, 2026-12-11: not an item)
const levelSay = (game, up) => { if (up) say(game, `${RELIC_HUNTER.name.toUpperCase()} · LEVEL ${up}`, RELIC_HUNTER.text.level(up)); };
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
  if (liveRumours(save).some((r) => r.kind === "relic")) return null; // one relic lead at a time
  const at = game.questSection?.() || { rx: game.rx, ry: game.ry };
  const lead = regionLeadFire(save, at.rx, at.ry, { welcome, level: spiderLevel(game), here: familyAt(save, at.rx, at.ry) });
  if (!lead) return null;
  const { detail, card, banner, family: _f, ...kept } = lead, { rumour } = recordRumour(save, kept, "relic-hunter"); relicLeadTold(save, lead, save.playSeconds);
  const S = relicRuntime(game); sayOnArrival(game, S, banner, detail); game.message ||= lead.text;
  const pin = pinFor(save, rumour), g = save.guidance;
  if (!(g?.pin || g?.follow || g?.pick)) setCompassChoice(save, { pin }); // nothing chosen: the lead takes the compass by itself (Region Leads; Tim's one needle)
  else if (!compassChoiceIs(g, { pin })) game.relicOffer = { lead: true, lock: { id: `find:${lead.field}:${lead.t}`, src: "find", field: lead.field, ...(lead.t >= 0 ? { t: lead.t } : {}), rx: lead.rx, ry: lead.ry, name: REGION_CACHE.site, cls: "relic" }, pin, name: REGION_CACHE.site, another: false, title: banner, detail, text: card, button: REGION_WORDS.hunt, at: null };
  return lead;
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
  if (S.timer <= 0) { S.timer = RELIC_HUNTER.every; look(game, save, sp, S, p, fv, now); stationLook(S, p, st, still); }
  // Out while it has a target, and for `linger` seconds after losing one (a relic at the edge of its range does not flick it on
  // and off the pack); back on the pack, never wandering, when it has none.
  if (S.target) S.lost = 0; else if (S.lost < T.linger) S.lost += dt;
  const out = !!S.target || (S.mode === "lead" && S.lost < T.linger && Number.isFinite(S.tx));
  if (out !== (S.mode === "lead")) {
    S.mode = out ? "lead" : "perch"; S.hop = RELIC_HUNTER.walk.hop; sp.perched = !out;
    S.bear = NaN; S.rad = 0; S.head = NaN; S.jump = 0; if (!out) { S.glI = -1; S.glSlow = 0; S.excited = false; } // hopping down or up is its own gesture: no cue on top
  }
  if (!out) { S.x = p.x; S.y = p.y; S.moving = 0; return; }
  if (S.target) relicSide(fv.x, fv.y, S.tx - p.x, S.ty - p.y, st.dirs, S.side); // every frame: its words keep the target's side as she turns
  stationStep(S, p, dt, still);
}
// Turns angle `a` toward `b` (radians, the short way): eased at `rate` a second, never faster than `max` radians a second.
function easeAngle(a, b, rate, max, dt) {
  let d = b - a; d = Math.atan2(Math.sin(d), Math.cos(d)); let k = d * (1 - Math.exp(-rate * dt)); const m = max * dt;
  if (k > m) k = m; else if (k < -m) k = -m; const r = a + k; return Math.atan2(Math.sin(r), Math.cos(r));
}
// Every frame, leading: its station on the bearing from her to the target (S.tx, S.ty), moving with her; its facing toward the
// target, or toward the place it glances at. Allocates nothing.
function stationStep(S, p, dt, still) {
  const T = RELIC_HUNTER.station, G = T.glance, W = RELIC_HUNTER.walk, dx = S.tx - p.x, dy = S.ty - p.y, d = Math.hypot(dx, dy);
  if (!Number.isFinite(S.bear)) S.bear = d > 1e-6 ? Math.atan2(dy, dx) : 0; // hopping down: straight onto the bearing
  else if (d > T.hold) S.bear = easeAngle(S.bear, Math.atan2(dy, dx), T.turn, T.turnMax, dt);
  const want = Math.min(W.offset, d * T.share); S.rad += (want - S.rad) * (1 - Math.exp(-T.out * dt));
  const ox = S.x, oy = S.y; S.x = p.x + Math.cos(S.bear) * S.rad; S.y = p.y + Math.sin(S.bear) * S.rad;
  let gx = S.tx, gy = S.ty, slow = false;
  if (S.glI >= 0 && !still) {
    if (S.glPre > 0) S.glPre -= dt; // settled on its target first
    else { // its `hold` counts once it has turned to the place (slowly while it is still turning, so a glance always ends)
      const q = S.gl[S.glI], aim = Math.atan2(q.y - S.y, q.x - S.x), a = aim - S.head; gx = q.x; gy = q.y; slow = true;
      S.glT -= Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) <= G.arrive ? dt : dt * G.creep; if (S.glT <= 0) { S.glI++; S.glT = G.hold; if (S.glI >= S.glN) { S.glI = -1; S.glSlow = G.settle; gx = S.tx; gy = S.ty; } } }
  } else if (still) S.glI = -1;
  if (S.glSlow > 0) { S.glSlow -= dt; slow = true; }
  const fx = gx - S.x, fy = gy - S.y, goal = fx * fx + fy * fy > 1e-6 ? Math.atan2(fy, fx) : Number.isFinite(S.head) ? S.head : S.bear;
  S.head = !Number.isFinite(S.head) || still ? goal : easeAngle(S.head, goal, T.face, slow ? G.turn : T.faceMax, dt);
  const c = Math.cos(S.head); if (Math.abs(c) > .05) S.face = c < 0 ? -1 : 1; // the old left/right facing, for what still reads it
  const step = Math.hypot(S.x - ox, S.y - oy); S.moving = step > T.moving * dt ? 1 : 0; S.phase = (S.phase + step / W.stride) % 1e6;
  if (S.excited && !S.moving && !still) { S.moving = 1; S.phase = (S.phase + T.excite.tap * dt) % 1e6; } // the excited stance: its feet tap
  if (S.jump > 0) S.jump = Math.max(0, S.jump - dt);
}
// A cue's hop (RELIC_HUNTER.station.cue): `kind` change or near.
function stationCue(S, kind) { const C = RELIC_HUNTER.station.cue[kind]; S.jump = S.jumpLen = C.len; S.jumpH = C.height; S.jumpN = C.hops; }
// At each look: the cues (its target changed; she came near it) and the glances (the nearest other relics or sites in range, at
// most RELIC_HUNTER.station.glance.max, into S.gl). Reads the senses' pool; changes nothing they decide.
function stationLook(S, p, st, still) {
  const T = RELIC_HUNTER.station, G = T.glance, lead = S.mode === "lead", id = S.target ? S.target.id : "";
  let n = 0;
  if (S.target && !still) for (let i = 0; i < S.n; i++) {
    const e = S.pool[i]; if (!e.alive || e === S.target || e.id === id || e.cls === "treasure") continue;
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
function look(game, save, sp, S, p, fv, now) {
  const key = game.areaStateId(), st = hunterStats(sp.level);
  const r = senseRelic(S, save, game.map, game.area, key, game.rx, game.ry, p.x, p.y, fv.x, fv.y, mapWidth(game.map, game.area));
  for (const e of r.found) { // found by her while it was out: experience, and the hunt ends if it was this one
    const up = hunterGain(save, e.cls); S.glow = 1;
    if (sp.lock && sp.lock.id === e.id) { huntRelease(save); say(game, RELIC_HUNTER.text.found, `${e.name} · the Relic Hunter climbs back to your shoulder`); }
    if (up) say(game, `${RELIC_HUNTER.name.toUpperCase()} · LEVEL ${up}`, RELIC_HUNTER.text.level(up));
    if (game.relicOffer?.lock?.id === e.id) game.relicOffer = null;
  }
  if (sp.lock && !S.lockHit && (sp.lock.src === "object" ? sp.lock.area === key : game.area === "overworld")) { // its target is gone: taken, or no longer there
    const L = sp.lock, taken = L.src === "find" && findRecord(save, L.field, Number.isInteger(L.t) ? L.t : -1)?.state === "opened"; huntRelease(save);
    if (taken) say(game, RELIC_HUNTER.text.found, `${L.name} · the Relic Hunter climbs back to your shoulder`); else game.message ||= RELIC_HUNTER.text.lost;
  }
  if (S.target) { S.tx = S.target.x; S.ty = S.target.y; }
  if (game.relicOffer && game.relicOffer.at == null) game.relicOffer.at = now; // a lead's card made as an area loaded: its time starts at the first look
  if (game.relicOffer && now - game.relicOffer.at > RELIC_HUNTER.notice.gap * 2000) game.relicOffer = null;
  for (const e of r.entered) { // a relic or a unique site came into range: told, once, never more than one notice a few seconds
    if (sp.lock && sp.lock.id === e.id) continue;
    if (now - S.noticeAt < RELIC_HUNTER.notice.gap * 1000) { unsee(S, e.id); continue; } // too soon after the last: told at a later look
    S.glow = 1;
    relicSide(fv.x, fv.y, e.x - p.x, e.y - p.y, st.dirs, SIDE);
    const another = !!sp.lock, range = e.src === "find" ? Math.max(st.tiles, (st.sections + .5) * mapWidth(game.map, game.area)) : st.tiles, d = Math.hypot(e.x - p.x, e.y - p.y);
    const title = another ? RELIC_HUNTER.text.another : RELIC_HUNTER.text.inRange, detail = `${e.name} · ${SIDE.side.replace("-", " and ")} · ${bandWord(Math.max(0, Math.min(st.bands - 1, Math.floor((1 - Math.min(1, d / range)) * st.bands))), st.bands)}`;
    say(game, title, detail); game.message ||= `${title === RELIC_HUNTER.text.another ? "Another relic in range" : "Relic in range"}: ${detail}.`;
    game.relicOffer = { lock: lockFor(e, key), name: e.name, another, title, detail, button: another ? RELIC_HUNTER.text.switchTo : RELIC_HUNTER.text.hunt, at: now };
    S.noticeAt = now;
  }
}
const SIDE = { rel: 0, side: "ahead", ux: 0, uy: -1 };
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
