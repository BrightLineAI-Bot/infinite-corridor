// The Aeromantle's hooks into the game (Tim, 2026-12-18): game.ts and renderer.ts call only these, each one line. Everything else is
// great-octopus.ts (data, power, pairings, save), octopus-moves.ts (the runtime) and octopus-rig.ts (the body both views draw). This
// module never imports game.ts.
//
// The interfaces a later duel or alliance with the sky-whale wires to (exposed, not wired: the whale is built separately):
//   spawnFromHatch(game, x, y, altitude, opts)  the whale opens its bomb bay: an octopus slithers out over the hatch and drops into the fight
//   installOctopusAllyHook(game, fn)            the game's answer to the Signal Flare (fn(octopus) calls the whale in); unset, it never flares
//   octoRivalView(e)                            { x, y, alt, medium, busy, alive } for the other side of a duel
//   takeRivalHit(e, amount)                     a rival's blow (never below 30% of its health: the kill is the Wayfarer's)
//   setRivalBusy(e, id) / octoBusyWithRival(e)  the busy-with-rival flag
//   octoRivalBlow(e, view, w)                   the blow from its rival kit (the laser tentacle first) that reaches a rival there
//   octoPairingFor(seed, spawnId, side)         the rare pairing a hunt rolled (great-octopus.ts OCTO_PAIRING)
// and for the soundtrack director (its theme comes later): octoEngagement(game).
import { OCTO, OCTO_KIND, OCTO_NAME, OCTO_SPOILS, isOctopus, noteOctoPaid, octoPaid, octoPairingFor, tuneOctopus } from "./great-octopus.ts";
import { octoGrabTick, resetOctoRuntime } from "./octopus-moves.ts";
import { OCTO_HELD_U } from "./octopus-rig.ts";
export { octoRivalView, takeRivalHit, setRivalBusy, octoBusyWithRival, octoRivalBlow, OCTO_RIVAL_KIT, OCTO_RIVAL } from "./octopus-moves.ts";
export { octoPairingFor, OCTO_PAIRING } from "./great-octopus.ts";

const byId = (game, id) => { if (id == null) return null; for (const e of game.enemies || []) if (e.id === id && isOctopus(e)) return e; return null; };
// The pack world's entries (game.ts packWorld spreads them in): one object per game, its functions made once; the game's own helpers
// handed over each frame. `par`: a par build's toughness at her stat points (the cap on each blow: octopus-moves.ts OCTO_CAP); `aboard`:
// she is in her skiff; `hull(n)`: a blow to the hull alone (boats.ts hullStrike, through the game); `ink(s)`: she is blinded s seconds
// (the Stormkraken's darkness, game.inkUntil); `callAlly`: the Signal Flare's answer (installOctopusAllyHook), or none.
export function octoWorld(game, par, aboard, hull, now) {
  const k = game._octoWorld || (game._octoWorld = { par: null, aboard: null, hull: null, now: 0,
    octoPar() { return k.par ? k.par() : 0; }, octoAboard() { return !!k.aboard?.(); }, octoHull(n) { k.hull?.(n); },
    octoInk(seconds) { game.inkUntil = Math.max(Number(game.inkUntil) || 0, k.now + seconds * 1000); }, octoCallAlly: null });
  k.par = par; k.aboard = aboard; k.hull = hull; k.now = now; k.octoCallAlly = typeof game.octoCallAlly === "function" ? game.octoCallAlly : null; return k;
}
// The Signal Flare's answer: `fn(octopus)` (the game's sky-whale, when it is built). Null clears it.
export function installOctopusAllyHook(game, fn) { game.octoCallAlly = typeof fn === "function" ? fn : null; return !!game.octoCallAlly; }
// Held in its arm (the Eightfold Embrace): each attack or dodge press this frame is taken and counted into its `octoMash`. No on-screen
// prompt. Called before the firm hold takes every other action (game.ts update).
export function octoGrabInput(game, input, now) {
  const p = game.player; if (!p?.heldFirm || !(now < (p.heldUntil || 0))) return false;
  const e = byId(game, p.heldBy); if (!e || e.dead) return false;
  let n = 0; if (input.consume?.("attack")) n++; if (input.consume?.("dodge")) n++;
  if (n && e.octoHolding) e.octoMash = (Number(e.octoMash) || 0) + n; return true;
}
// The Wayfarer's lift (tiles) while its arm holds her up (renderer.ts draws her that high).
export function octoHeldLift(g) {
  const p = g?.player; if (!p || p.heldBy == null || !Array.isArray(g.enemies)) return 0;
  const e = byId(g, p.heldBy); if (!e || e.dead || !e.octoHolding) return 0;
  return (Number(e.octoLift) || 0) * OCTO.grab.held + (Number(e.octoAlt) || 0);
}
// Tuning as it is made (game.ts, after the world beasts' own tuneWorldBeast): the Bailiffs' class from the Stalker's vitals; its hunt's
// pairing (octoPairingFor). `ref` { hp, damage }: game.ts stalkerBaseVitals.
export function octoTune(game, c, ref) { tuneOctopus(c, ref); c.octoPairing = octoPairingFor(game.save?.seed, c.id, "octopus"); return c; }
// It falls (game.ts defeatEnemy): its hold lets go; its spoils (OCTO_SPOILS), once per hunt id (save.greatOctopus.paid). The world beasts'
// bounty and the Echo (Eight Minds: certain on its first fall, echoes.ts) are paid by the game's world-beast path. Returns the spoils or null.
export function octoSlain(game, e) {
  if (!isOctopus(e)) return null;
  const p = game.player; if (p && p.heldBy === e.id) { p.heldUntil = 0; p.heldFirm = false; } e.octoHolding = false; e.octoLift = 0;
  if (typeof e.id !== "string" || e.noRewards || e.summonedBy || octoPaid(game.save, e.id)) return null;
  noteOctoPaid(game.save, e.id); const m = game.save.materials || (game.save.materials = {});
  for (const [k, n] of Object.entries(OCTO_SPOILS)) m[k] = (Number(m[k]) || 0) + n;
  return { ...OCTO_SPOILS };
}
// The sky-whale's bomb bay (Tim, 2026-12-18: "the darigible will like release the octopus from his hatch... the octopus will pop out...
// slither out"): an octopus made at (x, y), `altitude` tiles up under the open hatch; it slithers out (untargetable) and drops onto a
// marked circle, then fights. `opts.allyOf`: the whale's id (the octopus keeps `OCTO.apart` from it and never strikes it: its blows land
// on the Wayfarer only); `opts.id`: a stable id (the whale's hunt and a count), so its spoils pay once. Uses the game's own maker
// (createEnemyFromSpawn) and the Stalker's vitals (`ref`). Returns the octopus, or null where it cannot be (no game, a bad point).
export function spawnFromHatch(game, x, y, altitude = OCTO.media.sky.alt + 1, opts = {}) {
  if (!game?.createEnemyFromSpawn || ![x, y].every(Number.isFinite)) return null;
  const id = typeof opts.id === "string" && opts.id ? opts.id : `octo-hatch:${opts.allyOf || "free"}:${Math.round(x * 10)}:${Math.round(y * 10)}`;
  if ((game.enemies || []).some((q) => q.id === id && !q.dead)) return null;
  const c = game.createEnemyFromSpawn({ id, kind: OCTO_KIND, x, y, boss: false, traits: [] }, game.area || "overworld");
  if (!c) return null;
  if (opts.ref) octoTune(game, c, opts.ref);
  Object.assign(c, { octopus: true, octoAllyOf: opts.allyOf || null, octoEntry: { t: 0, alt: Math.max(1, Number(altitude) || 0), marked: false }, octoAir: true, octoAlt: Math.max(1, Number(altitude) || 0), octoMedium: "sky", flying: true, untargetable: true, aggro: true, packName: OCTO_NAME });
  (game.enemies ||= []).push(c); game.message = OCTO.text.hatch; return c;
}
// Exact resume: a hatch entry under way lands at once; nothing else is made at run time (the world beasts' own path brings it back).
export function octoRestore(e) { if (isOctopus(e)) resetOctoRuntime(e); return e; }
// For the soundtrack director (its theme comes later): the octopus engaged with her in this area, its medium and the share of health
// it has left; null when none. Reads only fields the runtime writes (e.octoEngaged, e.octoMedium). One object, reused.
const ENGAGED = { id: "", medium: "land", health: 1, aloft: false, called: false };
export function octoEngagement(game) {
  for (const e of game?.enemies || []) { if (!isOctopus(e) || e.dead || !e.octoEngaged) continue;
    ENGAGED.id = e.id; ENGAGED.medium = e.octoMedium || "land"; ENGAGED.health = (Number(e.maxHp) || 0) > 0 ? Math.max(0, Math.min(1, e.hp / e.maxHp)) : 1; ENGAGED.aloft = !!e.octoAir; ENGAGED.called = !!e.octoFlared; return ENGAGED; }
  return null;
}
// For tests and tools: the hold's tick (mash-out only).
export { octoGrabTick, OCTO_HELD_U };
