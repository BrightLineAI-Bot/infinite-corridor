// Thunderbelly's hooks into the game (Tim, 2026-12-18): game.ts, renderer.ts and monster-pack.ts call only these (and the art), each one
// line. Everything else is sky-whale.ts (data, power, pairings, salvage, its Echo's numbers), sky-whale-moves.ts (the runtime) and
// sky-whale-echo.ts (Payload Bay). This module never imports game.ts.
//
// The hooks for a later wiring step (the octopus, built separately; nothing here creates one):
//   openHatchRelease(game, onRelease)  the bay opens and, at the release beat, onRelease(whale, { x, y, z }) is called once (the octopus
//                                      slithers out). Returns { x, y, z, at } (the release point and the ms it falls due), or null.
//   answerCall(game, x, y, allyId)     a whale flies in overhead toward (x, y) and joins the fight as `allyId`'s ally (never striking it).
//                                      The section's own whale answers if one is here; else one is made at the edge farthest from her.
//   the rival view (sky-whale-moves.ts): skyWhaleRivalView, takeRivalHit, setWhaleRival, whaleBusyWithRival; the pairing rolls
//                                      (sky-whale.ts whalePairingRoll, whaleCallRoll).
//   skyWhaleEngaged(game)              for the soundtrack director: whether a whale is fighting her now, and how.
import { SKY_WHALE, SKY_WHALE_KIND, SKY_WHALE_ID, SKY_WHALE_SALVAGE, isSkyWhale } from "./sky-whale.ts";
import { startHatch, startCall, skyWhaleRivalView, takeRivalHit, setWhaleRival, whaleBusyWithRival } from "./sky-whale-moves.ts";
import { payloadCast, payloadHit, payloadTick } from "./sky-whale-echo.ts";

export { skyWhaleRivalView, takeRivalHit, setWhaleRival, whaleBusyWithRival };
const liveWhale = (game) => { for (const e of game?.enemies || []) if (isSkyWhale(e) && !e.dead && e.hp > 0) return e; return null; };
// The pack world's entries (game.ts packWorld spreads them in). One object per game, its functions made once; `par` handed over each frame.
// whalePar: a par build's toughness at her stat points (every blow's cap: sky-whale.ts SKY_WHALE_POWER.caps); whaleRamp(e): Beast Torment's
// tier at its ring (the cap climbs with it, as every beast's blows do); whaleSize: the section's
// width; whaleRelease: the hatch's release callback (openHatchRelease sets it; null until the wiring step supplies one).
export function skyWhaleWorld(game, par, ramp = null) {
  const k = game._whaleWorld || (game._whaleWorld = { par: null, ramp: null, whaleSize: SKY_WHALE.fly.size, whalePar() { return k.par ? k.par() : 0; }, whaleRamp(e) { return k.ramp ? k.ramp(e) : 1; }, whaleRelease(e, point) { const f = game._whaleRelease; if (typeof f === "function") f(e, point); } });
  k.par = par; k.ramp = ramp; return k;
}
// Its fall (game.ts defeatEnemy): the salvage of its bay, once per kill (a hunt pays once: the world-beast bounty, its first-kill Sigil
// and its Echo, Payload Bay, are the pool's own: game.ts and echoes.ts echoDrop). Returns the notice { title, detail } or null.
export function skyWhaleSlain(game, e) {
  if (!isSkyWhale(e) || e.noRewards || e.summonedBy || e.whaleSalvaged) return null; e.whaleSalvaged = true;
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
export function answerCall(game, x, y, allyId = null) {
  let e = liveWhale(game);
  if (!e && typeof game?.createEnemyFromSpawn === "function") {
    const p = game.player || { x: 16, y: 16 }, n = SKY_WHALE.fly.size - 1 - SKY_WHALE.fly.inset, sx = p.x < 16 ? n : SKY_WHALE.fly.inset, sy = p.y < 16 ? n : SKY_WHALE.fly.inset; // the corner farthest from her
    const spawn = { id: `sky-whale-call:${game.rx},${game.ry}:${Math.floor(Number(game.save?.playSeconds) || 0)}`, kind: SKY_WHALE_KIND, x: sx, y: sy, boss: true, worldBeast: SKY_WHALE_ID, whaleGuest: true, traits: [] };
    e = game.createEnemyFromSpawn(spawn, "overworld"); if (!e) return null; e.whaleGuest = true; game.enemies.push(e);
  }
  if (!e) return null; startCall(e, x, y, allyId); game.message = SKY_WHALE.text.called; return e;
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
