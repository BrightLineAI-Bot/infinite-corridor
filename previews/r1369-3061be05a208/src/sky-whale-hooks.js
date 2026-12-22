// Thunderbelly's hooks into the game (Tim, 2026-12-18): game.ts, renderer.ts and monster-pack.ts call only these (and the art), each one
// line. Everything else is sky-whale.ts (data, power, pairings, salvage, its Echo's numbers), sky-whale-moves.ts (the runtime) and
// sky-whale-echo.ts (Payload Bay). This module never imports game.ts.
//
// The pairings with the Aeromantle (great-octopus.ts, octopus-hooks.ts), wired here (2026-12-19):
//   skySeaTune(game, c)                as each is made: its hunt's pairing (one table for both: sky-whale.ts SKY_SEA_PAIRING).
//   skySeaTick(game, now, ref)         each frame: the hatch's release on a `released` whale hunt, the Signal Flare's answer on a `calledIn`
//                                      octopus hunt, the rival on a `rivals` hunt of either, and the rivals' duel (see skySeaTick).
//   openHatchRelease(game, onRelease)  the bay opens and, at the release beat, onRelease(whale, { x, y, z }) is called once (the octopus
//                                      slithers out). Returns { x, y, z, at } (the release point and the ms it falls due), or null.
//   answerCall(game, x, y, allyId)     a whale flies in overhead toward (x, y) and joins the fight as `allyId`'s ally (never striking it).
//                                      The section's own whale answers if one is here; else a guest whale is made at the edge farthest
//                                      from her (not the pool's hunt: it pays its own salvage and Echo, once, by its id).
//   the rival view (sky-whale-moves.ts): skyWhaleRivalView, takeRivalHit, setWhaleRival, whaleBusyWithRival.
//   skyWhaleEngaged(game)              for the soundtrack director: whether a whale is fighting her now, and how.
import { SKY_WHALE, SKY_WHALE_KIND, SKY_WHALE_ID, SKY_WHALE_SALVAGE, SKY_SEA, skySeaPairing, isSkyWhale } from "./sky-whale.js?v=r1369-3061be05a208";
import { OCTO, isOctopus, octoPaid, noteOctoPaid } from "./great-octopus.js?v=r1369-3061be05a208";
import { octoBeamOf } from "./octopus-moves.js?v=r1369-3061be05a208";
import { spawnFromHatch, installOctopusAllyHook, takeRivalHit as octoTakeRivalHit, setRivalBusy, octoRivalBlow } from "./octopus-hooks.js?v=r1369-3061be05a208";
import { whaleRunOf, startHatch, startCall, skyWhaleRivalView, takeRivalHit, setWhaleRival, whaleBusyWithRival } from "./sky-whale-moves.js?v=r1369-3061be05a208";
import { payloadCast, payloadHit, payloadTick } from "./sky-whale-echo.js?v=r1369-3061be05a208";

export { skyWhaleRivalView, takeRivalHit, setWhaleRival, whaleBusyWithRival };
const liveWhale = (game) => { for (const e of game?.enemies || []) if (isSkyWhale(e) && !e.dead && e.hp > 0) return e; return null; };
// The pack world's entries (game.ts packWorld spreads them in). One object per game, its functions made once; `par` handed over each frame.
// whalePar: a par build's toughness at her stat points (every blow's cap: sky-whale.ts SKY_WHALE_POWER.caps); whaleRamp(e): Beast Torment's
// tier at its ring (the cap climbs with it, as every beast's blows do); whaleSize: the section's
// width; whaleRelease: the hatch's release callback (openHatchRelease sets it; null until the wiring step supplies one).
export function skyWhaleWorld(game, par, ramp = null) {
  const k = game._whaleWorld || (game._whaleWorld = { par: null, ramp: null, whaleSize: SKY_WHALE.fly.size, whalePar() { return k.par ? k.par() : 0; }, whaleRamp(e) { return k.ramp ? k.ramp(e) : 1; }, whaleHitRival(e, q, amount) { return skySeaHit(game, e, q, amount); }, whaleRelease(e, point) { const f = game._whaleRelease; if (typeof f === "function") f(e, point); } });
  k.par = par; k.ramp = ramp; return k;
}
// Its fall (game.ts defeatEnemy): the salvage of its bay, once per kill (a hunt pays once: the world-beast bounty, its first-kill Sigil
// and its Echo, Payload Bay, are the pool's own: game.ts and echoes.ts echoDrop). Returns the notice { title, detail } or null.
export function skyWhaleSlain(game, e) {
  if (!isSkyWhale(e) || e.noRewards || e.summonedBy || e.whaleSalvaged) return null; e.whaleSalvaged = true;
  if (e.whaleGuest) { if (typeof e.id !== "string" || octoPaid(game.save, e.id)) return null; noteOctoPaid(game.save, e.id); } // a guest pays once by its id, across reloads
  const Sv = SKY_WHALE_SALVAGE, m = (game.save.materials ||= {}); for (let i = 0; i < Sv.finds; i++) game.obtainDrop?.(Sv.source);
  m.cinderIron = (Number(m.cinderIron) || 0) + Sv.cinderIron; m.lumenDust = (Number(m.lumenDust) || 0) + Sv.lumenDust;
  return { title: "THUNDERBELLY FALLS", detail: `its bay's salvage: ${Sv.finds} finds, ${Sv.cinderIron} cinder iron, ${Sv.lumenDust} lumen dust` };
}
// A melee blow can reach it only when it is low (game.ts bodyReach, pickMeleeTarget). True when it is out of reach.
export const skyWhaleOutOfReach = (e) => !!e?.skyHigh && isSkyWhale(e);
// Payload Bay's three calls (game.ts): a cast, a hit, a frame.
export function skyWhaleCast(game, now, power) { return payloadCast(game, now, power); }
export function skyWhaleLandHit(game, e, actual, now, src) { return payloadHit(game, e, actual, now, src); }
export function skyWhaleTick(game, dt, now) { payloadTick(game, dt, now); }
// The hatch's release (not wired: the octopus's step supplies `onRelease`).
export function openHatchRelease(game, onRelease = null) {
  const e = liveWhale(game); if (!e) return null; if (typeof onRelease === "function") game._whaleRelease = onRelease;
  return startHatch(e, { now: Number(game.lastUpdateNow) || 0, say: (t) => { game.message = t; } });
}
// A call answered (not wired: the octopus's step calls it). Returns the whale, or null.
export function answerCall(game, x, y, allyId = null, opts = {}) {
  let e = liveWhale(game);
  if (!e && typeof game?.createEnemyFromSpawn === "function") {
    const p = game.player || { x: 16, y: 16 }, n = SKY_WHALE.fly.size - 1 - SKY_WHALE.fly.inset, sx = p.x < 16 ? n : SKY_WHALE.fly.inset, sy = p.y < 16 ? n : SKY_WHALE.fly.inset; // the corner farthest from her
    const id = typeof opts.id === "string" && opts.id ? opts.id : `sky-whale-call:${game.rx},${game.ry}`, spawn = { id, kind: SKY_WHALE_KIND, x: sx, y: sy, boss: true, worldBeast: SKY_WHALE_ID, traits: [] };
    e = game.createEnemyFromSpawn(spawn, "overworld"); if (!e) return null; // tuned as the whale is (its world-beast row's rules), then made a guest: not the pool's hunt
    e.worldBeast = null; e.whaleGuest = true; e.whalePairing = "alone"; game.enemies.push(e);
  }
  if (!e) return null; startCall(e, x, y, allyId); if (!opts.quiet) game.message = SKY_WHALE.text.called; return e;
}
// For the soundtrack director (the whale's theme, to come): whether a whale is fighting her now. `engaged`: a live whale here, roused
// and not retreating; `state` its flight ("cruise", "low", "sag", "climb", "hatch", "arrive") and `move` its move or null; `high` out
// of melee's reach; `bomb` true from the Great Bomb's tell to its cloud (a cue for a swell). Read only; no allocation (one scratch record).
const ENGAGED = { engaged: false, whale: null, state: "", move: null, high: false, bomb: false, hp: 1 };
export function skyWhaleEngaged(game) {
  const e = liveWhale(game); ENGAGED.whale = e; ENGAGED.engaged = !!(e && e.aggro && !e.retreating && !e.fleeTo); ENGAGED.state = e?.whaleState || ""; ENGAGED.move = e?.whaleMove || null; ENGAGED.high = !!e?.skyHigh;
  let cloud = false; if (e?.whaleFx) for (const q of e.whaleFx.clouds) if (q.on && q.big) cloud = true;
  ENGAGED.bomb = !!e && (e.whaleMove === "whaleGreatBomb" || cloud); ENGAGED.hp = e && e.maxHp > 0 ? Math.max(0, e.hp / e.maxHp) : 1; return ENGAGED;
}

// ---------------------------------------------------------------- the pairings, wired (2026-12-19: the sky-and-sea release)
// As each is made (game.ts createEnemyFromSpawn): a pool hunt's pairing, once (its side and spawn id: the same hunt is always the same
// pairing, across reloads). Guests (a hatch-born, a called or a rival one) are always met as they come: "alone".
export function skySeaTune(game, c) {
  if (isSkyWhale(c) && !c.whaleGuest) c.whalePairing = skySeaPairing(game?.save?.seed, c.id, "whale");
  return c;
}
const pairedIds = (e) => ({ hatch: `${e.id}:hatch`, rival: `${e.id}:rival`, call: `${e.id}:call` });
const liveById = (game, id) => { for (const q of game?.enemies || []) if (q.id === id && !q.dead && q.hp > 0) return q; return null; };
const liveOcto = (game, pred = null) => { for (const q of game?.enemies || []) if (isOctopus(q) && !q.dead && q.hp > 0 && (!pred || pred(q))) return q; return null; };
// Each frame (game.ts update, overworld only). `ref()`: the Stalker's base vitals (the Aeromantle's tuning). Rules:
//   released  a whale hunt rolled `released`, engaged `releaseAfter` s: its bay opens and at the beat the Aeromantle slithers out
//             (octopus-hooks.ts spawnFromHatch) as its ally, id `<whale>:hatch`. Never again once that one has fallen (its pay-once id);
//             after a reload, while it lives on, the whale opens its bay again and it comes back.
//   calledIn  the octopus hunt's Signal Flare (octopus-moves.ts, its own rule: below its health line, once a fight) calls the whale:
//             answerCall makes a guest whale `<octopus>:call` (or the section's own whale answers) as its ally. A call whose whale has
//             fallen is never answered again.
//   rivals    a hunt of either rolled `rivals`, engaged `rivalAfter` s: the other arrives (a guest, `<hunt>:rival`) and they fight each
//             other: the whale's moves aim at the octopus (setWhaleRival), the octopus drifts to the whale and lashes it with its rival
//             kit every `every` s (octoRivalBlow). Each blow between them goes through the other's takeRivalHit, which never takes it
//             below its floor (the whale's 10%, the octopus's 30%): the kill is always hers.
//   her part  while they fight each other, neither goes for her (the octopus holds off: skySeaCalm); she can step in, and a stray blast
//             still hurts her. The one she hurts (more than `slack` health it lost that no rival dealt) turns on her; the other fights on.
//   allies    an ally never strikes its partner: the whale's blasts reach only her and its rival, the octopus keeps apart and strikes her.
//   rewards   each pays its own, once: a pool hunt the pool's bounty, Sigil and Echo; a hatch-born or rival octopus its spoils by id
//             (octoSlain); a guest whale its bay's salvage by id (skyWhaleSlain); each Echo is certain on its first fall, owned once.
export function skySeaTick(game, now, ref) {
  if (!game || game.area !== "overworld" || !Array.isArray(game.enemies)) return;
  if (!game.octoCallAlly) installOctopusAllyHook(game, (o) => answerFlare(game, o));
  const save = game.save, dt = Math.max(0, Math.min(.1, (now - (Number(game._skySeaAt) || now)) / 1000)); game._skySeaAt = now;
  for (let i = 0; i < game.enemies.length; i++) { const e = game.enemies[i]; if (e.dead || !(e.hp > 0) || !e.aggro) continue;
    if (isSkyWhale(e) && !e.whaleGuest) { const fight = Number(whaleRunOf(e).fight) || 0, ids = pairedIds(e);
      if (e.whalePairing === "released" && fight >= SKY_SEA.releaseAfter && !e.whaleHatchOpen && !octoPaid(save, ids.hatch) && !liveById(game, ids.hatch)) {
        e.whaleHatchOpen = true; openHatchRelease(game, (w0, at) => { const o = spawnFromHatch(game, at.x, at.y, at.z, { allyOf: w0.id, id: ids.hatch, ref: ref?.() }); if (o) { o.octoPairing = "alone"; game.message = SKY_SEA.text.released; } }); }
      if (e.whalePairing === "rivals" && fight >= SKY_SEA.rivalAfter && !e.skySeaRivalCame && !octoPaid(save, ids.rival) && !liveById(game, ids.rival)) { e.skySeaRivalCame = true; bringOctoRival(game, e, ids.rival, ref); } }
    if (isOctopus(e) && !e.octoAllyOf && !e.skySeaGuest && e.octoPairing === "rivals" && !e.skySeaRivalCame && (Number(e.octoClock) || 0) >= SKY_SEA.rivalAfter) { const id = pairedIds(e).rival;
      e.skySeaRivalCame = true; if (!octoPaid(save, id) && !liveById(game, id)) { const w = answerCall(game, e.x, e.y, null, { id, quiet: true }); if (w) { setWhaleRival(w, e); setRivalBusy(e, w.id); e.skySeaRival = w.id; w.skySeaRival = e.id; game.message = SKY_SEA.text.rivalWhale; } } } }
  rivalsDuel(game, dt);
}
// The Signal Flare's answer (installOctopusAllyHook): the whale comes as the octopus's ally, unless the whale that came to this call has fallen.
function answerFlare(game, o) {
  const id = pairedIds(o).call; if (octoPaid(game.save, id)) { game.message = SKY_SEA.text.unanswered; return null; }
  const w = answerCall(game, o.x, o.y, o.id, { id }); if (w) w.whalePairing = "alone"; return w;
}
// A rival octopus for a whale's `rivals` hunt: it drops in on the wind `rivalFar` tiles from the whale, toward the section's middle.
function bringOctoRival(game, w, id, ref) {
  const n = SKY_WHALE.fly.size, cx = n / 2, cy = n / 2, dx = cx - w.x, dy = cy - w.y, m = Math.hypot(dx, dy) || 1, k = SKY_SEA.rivalFar;
  const x = Math.max(2, Math.min(n - 3, w.x + dx / m * k)), y = Math.max(2, Math.min(n - 3, w.y + dy / m * k));
  const o = spawnFromHatch(game, x, y, 5, { id, ref: ref?.() }); if (!o) return null;
  Object.assign(o, { skySeaGuest: true, octoPairing: "alone", skySeaRival: w.id }); setRivalBusy(o, w.id); setWhaleRival(w, o); w.skySeaRival = o.id; game.message = SKY_SEA.text.rivalOcto; return o;
}
// A blow between the two (the whale's blasts at its rival, the octopus's lashes): through the struck one's own takeRivalHit (its floor).
export function skySeaHit(game, from, q, amount) {
  if (!q || q.dead || !(amount > 0)) return 0;
  if (from && (from.whaleAllyOf === q.id || q.octoAllyOf === from.id || q.whaleAllyOf === from.id || from.octoAllyOf === q.id)) return 0; // allies never
  if (isOctopus(q)) return octoTakeRivalHit(q, amount);
  if (isSkyWhale(q)) return takeRivalHit(q, amount);
  return 0; // only the two of them duel here
}
// The duel each frame: who has turned on her; the octopus drifts to the whale and lashes it.
function rivalsDuel(game, dt) {
  for (const e of game.enemies) { if (e.dead || !(e.hp > 0) || !e.skySeaRival) continue; const other = liveById(game, e.skySeaRival);
    if (!other) { e.skySeaRival = null; if (isSkyWhale(e)) setWhaleRival(e, null); else setRivalBusy(e, null); continue; }
    if (turnedOnHer(e)) { game.message = SKY_SEA.text.turn; e.skySeaRival = null; e.skySeaProvoked = true; e.aggro = true; if (isSkyWhale(e)) setWhaleRival(e, null); else setRivalBusy(e, null); continue; }
    if (!isOctopus(e) || e.octoEntry) continue;
    const ax = other.x - e.x, ay = other.y - e.y, d = Math.hypot(ax, ay); // drift toward it, to `keep` tiles off
    if (d > SKY_SEA.keep) { const step = Math.min(d - SKY_SEA.keep, SKY_SEA.approach * dt); e.x += ax / d * step; e.y += ay / d * step; }
    e.skySeaLash = (Number(e.skySeaLash) || 0) + dt; if (e.skySeaLash < SKY_SEA.every) continue; e.skySeaLash = 0;
    const blow = octoRivalBlow(e, { x: other.x, y: other.y, alt: Number(other.whaleAlt) || 0 }, null); if (!blow) continue;
    if (skySeaHit(game, e, other, blow.damage) > 0) { e.skySeaLashes = (Number(e.skySeaLashes) || 0) + 1; if (e.skySeaLashes === 1) game.message = SKY_SEA.text.lash;
      // seen: its laser arm's beam flashes up at the whale and fades (its own beam, its own art: octopus-render.ts)
      const B = octoBeamOf(e); B.on = true; B.kind = "fade"; B.t = -SKY_SEA.lashShow; B.a = Math.atan2(ay, ax); B.len = Math.hypot(d, Number(other.whaleAlt) || 0); B.width = OCTO.laser.lashWidth; e.octoBeamA = B.a; } }
}
// She has hurt it: more health gone since last seen than its rival dealt it (each one's own rival tally).
function turnedOnHer(e) {
  const rival = isOctopus(e) ? Number(e.octoRivalTaken) || 0 : Number(e.whaleRivalTaken) || 0, seen = e.skySeaSeen || (e.skySeaSeen = { hp: e.hp, rival });
  const lost = seen.hp - e.hp, byRival = rival - seen.rival; seen.hp = e.hp; seen.rival = rival; return lost > byRival + SKY_SEA.slack;
}
// While the two fight each other, an unprovoked octopus holds off her (monster-pack.ts reads this before it rouses): true to hold off.
export const skySeaCalm = (e) => !!e?.skySeaRival && !e.skySeaProvoked;
