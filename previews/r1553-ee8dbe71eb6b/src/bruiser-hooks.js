// The Foundry Bailiffs' hooks into the game (Tim, 2026-12-12): game.ts, renderer.ts and monster-pack.ts call only these, each one line.
// Everything else is bruisers.ts (data, save, spawner, power), bruiser-squad.ts (the squad), bruiser-moves.ts (the runtime) and
// bruiser-echo.ts (Closed Circuit). This module never imports game.ts.
import { BRUISER, CIRCUIT_ECHO_ID, CIRCUIT_ECHO, TRIO_NAME, isBruiser, isBruiserTurret, noteBruiserSlain, trioFallen, trioPaid, noteTrioPaid, trioOf } from "./bruisers.js?v=r1553-ee8dbe71eb6b";
import { boardOf } from "./bruiser-squad.js?v=r1553-ee8dbe71eb6b";
import { relayLift, relayEnd, endTurret, resetBruiserRuntime } from "./bruiser-moves.js?v=r1553-ee8dbe71eb6b";
import { circuitHit } from "./bruiser-echo.js?v=r1553-ee8dbe71eb6b";

const byId = (game, id) => { if (id == null) return null; for (const e of game.enemies || []) if (e.id === id && isBruiser(e)) return e; return null; };
// The pack world's entries (game.ts packWorld spreads them in): ground she may be swatted onto (open, no lethal hazard). One object
// per game, its function made once; the footing tests handed over each frame.
// `par`: a par build's toughness at her stat points (the Swat Relay's blows are shares of it: bruisers.ts BRUISER.relay).
export function bruiserWorld(game, open, hazard, par) {
  const k = game._bruWorld || (game._bruWorld = { open: null, hazard: null, par: null, bruSafe(x, y) { return (!k.open || k.open(x, y)) && !(k.hazard && k.hazard(x, y)); }, bruPar() { return k.par ? k.par() : 0; },
    cue(sound, x, y) { const q = (game.listenerCues ||= []); if (q.length >= 8) q.shift(); q.push({ sound, x: Number(x) || 0, y: Number(y) || 0 }); } }); // the empowered Bailiffs' sounds (game.ts listenerCue's queue, LISTENER_CUES_KEPT)
  k.open = open; k.hazard = hazard; k.par = par; return k;
}
// Held in a robot's grip (the Seize): each attack or dodge press this frame is taken and counted into its `bruMash`; swatted along the
// Swat Relay, presses are taken and do nothing (Tim: no mash-out from the swat). Called before the firm hold takes every other action
// (game.ts update). No on-screen prompt either way.
export function bruiserGrabInput(game, input, now) {
  const p = game.player; if (!p?.heldFirm || !(now < (p.heldUntil || 0))) return false;
  const e = byId(game, p.heldBy); if (!e || e.dead) return false;
  let n = 0; if (input.consume?.("attack")) n++; if (input.consume?.("dodge")) n++;
  if (n && e.bruHolding) e.bruMash = (Number(e.bruMash) || 0) + n; return true;
}
// The Wayfarer's lift (tiles) while a robot holds her up or swats her through the air (renderer.ts draws her that high).
export function bruiserHeldLift(g) {
  const p = g?.player; if (!p || p.heldBy == null || !Array.isArray(g.enemies)) return 0;
  const e = byId(g, p.heldBy); if (!e || e.dead) return 0;
  return Math.max(relayLift(e), e.bruHolding ? (Number(e.bruLift) || 0) * BRUISER.grab.held : 0); // held up in its raised hands
}
// A melee hit of the Wayfarer's landed (game.ts landHit, isMeleeSource): Closed Circuit, when set.
export const bruiserMeleeHit = (game, e, actual, now) => circuitHit(game, e, actual, now);
// A robot falls (game.ts defeatEnemy): its hold and the relay let go; it is noted, so its ground never lays it again. When it was the
// last of its trio, the sentry goes and the trio pays its Echo, once (save.bruisers.paid, save.echoes.owned). Returns the notice
// { id, name, title, detail, text } the game shows, or null.
export function bruiserSlain(game, e) {
  if (isBruiserTurret(e)) { endTurret(e); return null; }
  if (!isBruiser(e)) return null;
  const p = game.player; if (p && p.heldBy === e.id) { p.heldUntil = 0; p.heldFirm = false; }
  e.bruHolding = false; e.bruLift = 0; e.bruAir = 0;
  const b = boardOf(e); if (b?.relay && (b.relay.holder === e || b.relay.swatter === e || b.relay.catchers.includes(e))) relayEnd(b, { release: () => { if (p) { p.heldUntil = 0; p.heldFirm = false; } } }, "death");
  if (typeof e.id !== "string" || !e.bruTrio || e.noRewards || e.summonedBy) return null;
  noteBruiserSlain(game.save, e.id);
  const trio = e.bruTrio || trioOf(e.id); if (!trioFallen(game.save, trio)) return null;
  for (const q of game.enemies || []) if (isBruiserTurret(q) && q.bruTrio === trio) endTurret(q);
  if (trioPaid(game.save, trio)) return null; noteTrioPaid(game.save, trio);
  const owned = game.save?.echoes?.owned; if (!owned || owned[CIRCUIT_ECHO_ID]) return { id: CIRCUIT_ECHO_ID, name: CIRCUIT_ECHO.name, title: `${TRIO_NAME.toUpperCase()} FALL`, detail: BRUISER.text.trioFallen, text: BRUISER.text.trioFallen, old: true };
  owned[CIRCUIT_ECHO_ID] = true;
  const detail = `${CIRCUIT_ECHO.name} · ${TRIO_NAME.replace(/^The /, "the ")}'s Echo. Set it in Pack → Echoes (${CIRCUIT_ECHO.cost} notches).`;
  return { id: CIRCUIT_ECHO_ID, name: CIRCUIT_ECHO.name, title: "ECHO LEARNED", detail, text: `${TRIO_NAME} fell, the last of them, and left you ${CIRCUIT_ECHO.name}: ${CIRCUIT_ECHO.text}` };
}
// Exact resume (game.ts loadArea, with the saved area's foes): the sentry, made at run time, comes back as it was while one of its trio
// still stands in the area; its clock and its rounds carry on. At most one a trio.
export function bruiserRestore(game, saved, prepare = null) {
  const seen = new Set();
  for (const q of saved || []) {
    const key = q.bruEmpowered ? `${q.bruTrio}:${q.bruOwner}` : q.bruTrio; // an empowered Bailiff's own sentry (bruisers.ts BRUISER_EMPOWERED.turret: one each)
    if (!isBruiserTurret(q) || q.dead || !(q.hp > 0) || !(Number(q.bruLife) > 0) || seen.has(key) || (game.enemies || []).some((e) => e.id === q.id)) continue;
    if (!(game.enemies || []).some((e) => isBruiser(e) && !e.dead && e.bruTrio === q.bruTrio)) continue;
    const restored = { ...q, ai: { ...(q.ai || {}) } }; prepare?.(restored); resetBruiserRuntime(restored); game.enemies.push(restored); seen.add(key);
  }
}
