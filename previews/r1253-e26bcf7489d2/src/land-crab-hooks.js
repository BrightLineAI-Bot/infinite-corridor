// The Land Crab's hooks into the game (Tim, 2026-12-10): game.ts calls only these, each one line. Everything else lives in land-crab.ts
// (its moves, pools, Captain Mushroom, the Mushroom Guys, the spawner and the save record). This module never imports game.ts.
import { CRAB_KIND, crabLandAt, clearCrabPools, clearCrabGuys, fishFlee, crabPools, noteCrabSlain } from "./land-crab.js?v=r1253-e26bcf7489d2";

const crabById = (game, id) => { if (id == null) return null; for (const e of game.enemies || []) if (e.id === id && e.kind === CRAB_KIND) return e; return null; };

// The pack world's crab entries (game.ts packWorld spreads them in). One object per game, its functions made once; `now`, the map and
// its width refreshed each frame. A headless world without them skips what they do.
export function crabWorld(game, now, map, width) {
  const k = game._crabWorld || (game._crabWorld = {
    now: 0, map: null, width: 32,
    // dry land under a creature standing at (x, y): never water, shallows or a bog (land-crab.ts crabLandAt)
    crabLand(x, y) { return crabLandAt(k.map, k.width, x, y); },
    // a landed spore: one pip on the shock meter (the Lightning Giant's, reused: the HUD's pips show it; it fades as the Giant's does).
    // Returns the pips now, 0 when it took none (a parry's ward, a fall, already down).
    sporePip() { const p = game.player, t = k.now; if (game.parryWard?.() || !(p.hp > 0) || t < (p.stunnedUntil || 0)) return 0; p.shockCount = (p.shockCount || 0) + 1; p.shockAt = t; return p.shockCount; },
    sporeReset() { game.player.shockCount = 0; },
  });
  k.now = now; k.map = map; k.width = width; return k;
}
// Held in a crab's claw (either grab): a dodge no longer slips it; each attack or dodge press this frame is taken and counted into the
// crab's `crabMash` (land-crab.ts crabGrabTick: each takes time off the hold, down to a floor). Called before the firm hold takes every
// other action (game.ts update). No on-screen text: the player just has to know it.
export function crabGrabInput(game, input, now) {
  const p = game.player; if (!p?.heldFirm || !(now < (p.heldUntil || 0))) return false;
  const e = crabById(game, p.heldBy); if (!e || e.dead || !e.crabHolding) return false;
  let n = 0; if (input.consume?.("attack")) n++; if (input.consume?.("dodge")) n++;
  if (n) e.crabMash = (Number(e.crabMash) || 0) + n; return true;
}
// The crab falls (game.ts defeatEnemy): whatever it held is let go, its hazards and Mushroom Guys go, Captain Mushroom flies off, and it
// is noted so its ground never lays it again (each pays once).
export function crabSlain(game, e) {
  const p = game.player;
  if (p && p.heldBy === e.id) { p.heldUntil = 0; p.heldFirm = false; }
  e.crabHolding = false; e.crabGrabLeft = 0; e.crabMash = 0; clearCrabPools(e); clearCrabGuys(e, game.enemies); fishFlee(e, null, crabPools(e)); e.untargetable = false;
  if (e.landCrab && typeof e.id === "string") noteCrabSlain(game.save, e.id);
}
