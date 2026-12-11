// The Relic Hunter's run and the relic leads, on the Game (relic-hunter.ts holds the data and rules). Each function takes the Game
// first, as quest-run.ts does; game.ts keeps a one-line hook for each: relicAreaLoaded at the end of loadArea, tickRelicHunter in
// the update loop, huntRelic for the "Let's hunt for it" card. Runtime lives on the Game (game.relicHunt: relic-hunter.ts
// relicHunterState, never saved; game.relicOffer: the card's offer); what must survive a reload is in save.relicHunt (the lock,
// perched, level and experience, the drought and the lead history).
import { recordRumour, liveRumours } from "./leads.js?v=r1237-6dac4f85d64d";
import { apertureTier } from "./world.js?v=r1237-6dac4f85d64d";
import { mapWidth } from "./tool-kit.js?v=r1237-6dac4f85d64d";
import { RELIC_HUNTER, RELIC_LEADS, ensureRelicHunt, relicFindsTick, relicLeadDue, relicLeadTold, relicLeadPlace, relicHunterState, senseRelic, hunterGain, hunterStats, huntLock, huntRelease, revalidateLock, lockFor, relicSide, bandWord, findRecord } from "./relic-hunter.js?v=r1237-6dac4f85d64d";

const rec = (game) => (game.save?.relicHunt?.spider ? game.save.relicHunt : ensureRelicHunt(game.save));
const say = (game, title, detail) => { (game.questNotices ||= []).push({ title, detail, kind: "discovery" }); };
// A banner told while the journey is still opening (the Game made, no frame played yet) waits RELIC_LEADS.startDelay seconds of
// play: the arrival's own banners (the region, CROSSING REACHED) are shown straight away and would cover it.
const sayOnArrival = (game, S, title, detail) => { if (S.played) say(game, title, detail); else if (S.held.length < RELIC_LEADS.heldMax) S.held.push({ title, detail }); };
const facingOf = (p) => { const v = p?.lastMoveVector; if (v && Math.hypot(v.x, v.y) > .01) return v; return p?.facing === "up" ? UP : p?.facing === "left" ? LEFT : p?.facing === "right" ? RIGHT : DOWN; };
const UP = Object.freeze({ x: 0, y: -1 }), DOWN = Object.freeze({ x: 0, y: 1 }), LEFT = Object.freeze({ x: -1, y: 0 }), RIGHT = Object.freeze({ x: 1, y: 0 });
export const relicRuntime = (game) => (game.relicHunt ||= Object.assign(relicHunterState(), { wake: 0, played: false, held: [], heldIn: RELIC_LEADS.startDelay }));

// ---------------------------------------------------------------- an area loaded
// The lock is re-validated (an object's hunt ends when its area is left; a world find's while it waits where it was), the senses
// start over, and in the open world: finds opened are counted (the drought, the spider's waking), a live lead follows its find
// if it moved, and a lead due is told (one at a time, RELIC_LEADS.gap apart).
export function relicAreaLoaded(game, area) {
  const save = game.save; if (!save) return null; const R = rec(game), sp = R.spider, S = relicRuntime(game), key = game.areaStateId();
  if (sp.owned && revalidateLock(save, area, key)) game.message ||= RELIC_HUNTER.text.lost;
  S.map = null; S.target = null; S.timer = 0; game.relicOffer = null;
  S.mode = sp.perched ? "perch" : "lead"; S.hop = 0; const p = game.player; if (p) { S.x = p.x; S.y = p.y; }
  if (area !== "overworld") return null;
  if (relicFindsTick(save) === "joined") { sayOnArrival(game, S, RELIC_HUNTER.name.toUpperCase(), "a clockwork spider rides on your shoulder · Pack → Supplies"); game.message = R.drought.hw > 1 ? RELIC_HUNTER.text.joinedLate : RELIC_HUNTER.text.joined; }
  const live = liveRumours(save).filter((r) => r.kind === "relic");
  for (const r of live) { const at = relicLeadPlace(save, r); if (at && (at.rx !== r.rx || at.ry !== r.ry)) recordRumour(save, { ...r, rx: at.rx, ry: at.ry }, r.by || "relic-hunter", r.at); } // its find moved on (a town stood there): the lead follows it
  const lead = relicLeadDue(save, game.rx, game.ry, apertureTier(save.perception?.aperture || 0), live.length > 0, game.reliquaryArea?.(area) || "");
  if (!lead) return null;
  const { detail, ...kept } = lead; recordRumour(save, kept, "relic-hunter"); relicLeadTold(save, lead, save.playSeconds);
  sayOnArrival(game, S, RELIC_LEADS.banner, detail); game.message ||= lead.text; return lead;
}

// ---------------------------------------------------------------- every frame (a look every RELIC_HUNTER.every s)
export function tickRelicHunter(game, dt, now) {
  const save = game.save, R = save?.relicHunt, sp = R?.spider, S = relicRuntime(game); if (!sp || !(dt > 0)) return;
  if (!S.played) { S.heldIn -= dt; if (S.heldIn <= 0 || !S.held.length) { S.played = true; for (const h of S.held) say(game, h.title, h.detail); S.held.length = 0; } }
  if (!sp.owned) { S.wake -= dt; if (S.wake <= 0) { S.wake = 2; if (relicFindsTick(save) === "joined") { say(game, RELIC_HUNTER.name.toUpperCase(), "a clockwork spider rides on your shoulder · Pack → Supplies"); game.message = RELIC_HUNTER.text.joined; } } return; }
  if (!sp.out || !game.map) { S.mode = "perch"; return; }
  const p = game.player, fv = facingOf(p), st = hunterStats(sp.level);
  S.glow = Math.max(0, (S.glow || 0) - dt); S.hop = Math.max(0, (S.hop || 0) - dt); S.timer -= dt;
  if (S.timer <= 0) { S.timer = RELIC_HUNTER.every; look(game, save, sp, S, p, fv, now); }
  const lead = !!S.target;
  if (lead !== (S.mode === "lead")) { S.mode = lead ? "lead" : "perch"; S.hop = RELIC_HUNTER.walk.hop; sp.perched = !lead; }
  if (!lead) { S.x = p.x; S.y = p.y; S.moving = 0; return; }
  relicSide(fv.x, fv.y, S.tx - p.x, S.ty - p.y, st.dirs, S.side); // every frame: it stays on the target's side as she turns
  const W = RELIC_HUNTER.walk, tx = p.x + S.side.ux * W.offset, ty = p.y + S.side.uy * W.offset, dx = tx - S.x, dy = ty - S.y, d = Math.hypot(dx, dy);
  if (Math.abs(S.tx - S.x) > .05) S.face = S.tx < S.x ? -1 : 1; // its eye toward the target
  if (!(d <= W.far)) { S.x = tx; S.y = ty; S.moving = 0; return; }
  if (d < .04) { S.moving = 0; return; }
  const step = Math.min(d, (d > 1.2 ? W.catchup : W.speed) * dt); S.x += dx / d * step; S.y += dy / d * step; S.moving = 1;
  S.phase = (S.phase + step / W.stride) % 1e6;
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
  const o = game.relicOffer; if (!o?.lock || !game.save?.relicHunt?.spider?.owned) return { ok: false, message: "Nothing to hunt." };
  const l = huntLock(game.save, o.lock); game.relicOffer = null; if (!l) return { ok: false, message: "Nothing to hunt." };
  const S = relicRuntime(game); S.timer = 0; // look again at once
  return { ok: true, message: (game.message = RELIC_HUNTER.text.hunting(l.name)) };
}
// Sends it to rest in the pack, or brings it out (the Pack's Supplies row). Returns { ok, message }.
export function toggleRelicHunter(game) {
  const sp = rec(game).spider; if (!sp.owned) return { ok: false, message: "No Relic Hunter yet." };
  sp.out = !sp.out; if (!sp.out) { sp.perched = true; huntRelease(game.save); game.relicOffer = null; }
  const S = relicRuntime(game); S.target = null; S.mode = "perch"; S.timer = 0;
  return { ok: true, message: (game.message = sp.out ? "The Relic Hunter climbs back onto your shoulder." : "The Relic Hunter folds its legs and sleeps in your pack.") };
}
