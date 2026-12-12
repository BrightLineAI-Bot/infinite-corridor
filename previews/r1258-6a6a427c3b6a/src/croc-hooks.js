// The crocodiles' hooks into the game (Tim, 2026-12-11): game.ts calls only these, each one line. Everything else lives in
// croc-burrow.ts (the shared burrow), mire-croc.ts (the Loamwake) and iron-croc.ts (the Augerjaw). This module never imports game.ts.
import { isCroc, crocBurrowAt, crocStepOk, crocStruck, crocWindowExtra, clearCrocPools, noteCrocSlain, CROC_KINDS } from "./croc-burrow.js?v=r1258-6a6a427c3b6a";
import "./mire-croc.js?v=r1258-6a6a427c3b6a"; import "./iron-croc.js?v=r1258-6a6a427c3b6a"; // (each registers its kind with the burrow)

const crocById = (game, id) => { if (id == null) return null; for (const e of game.enemies || []) if (e.id === id && isCroc(e)) return e; return null; };

// The pack world's crocodile entries (game.ts packWorld spreads them in). One object per game, its functions made once; the map and its
// width refreshed each frame. A headless world without them lets it swim anywhere.
export function crocWorld(game, map, width) {
  const k = game._crocWorld || (game._crocWorld = {
    map: null, width: 32,
    // whether a crocodile `e` may be under the ground at (x, y): ground its kind may swim (croc-burrow.ts CROC_GROUND), or its own mud
    crocBurrow(e, x, y) { return crocBurrowAt(k.map, k.width, x, y, e.kind, e.crocFx); },
  });
  k.map = map; k.width = width; return k;
}
// The game's step test (game.ts move): under the ground only onto ground it may swim.
export const crocMayStep = (e, map, width, x, y) => crocStepOk(e, map, width, x, y);
// Held in a crocodile's jaws (either grab): each attack or dodge press this frame is taken and counted into its `crocMash` (croc-burrow.ts
// crocGrabTick). Called before the firm hold takes every other action (game.ts update). No on-screen prompt.
export function crocGrabInput(game, input, now) {
  const p = game.player; if (!p?.heldFirm || !(now < (p.heldUntil || 0))) return false;
  const e = crocById(game, p.heldBy); if (!e || e.dead || !e.crocHolding) return false;
  let n = 0; if (input.consume?.("attack")) n++; if (input.consume?.("dodge")) n++;
  if (n) e.crocMash = (Number(e.crocMash) || 0) + n; return true;
}
// A blow lands on a crocodile (game.ts landHit, after its damage): the strike is reported (a charged release when `src.rr` > 0: a weapon
// art, a charged punch, the Moon Phase, the Carbine's beam...), and in its damage window (the Loamwake on its back, the Augerjaw
// stalled) the blow takes its extra. A blow that fells it is the game's to finish (defeatEnemy).
export function crocLandHit(game, e, actual, src) {
  if (!isCroc(e) || e.dead) return 0;
  const charged = !!(src && typeof src === "object" && Number(src.rr) > 0), p = game.player;
  const extra = crocWindowExtra(e, actual); if (extra > 0) e.hp = Math.max(0, e.hp - extra);
  crocStruck(e, charged, p?.x, p?.y);
  if (e.hp <= 0 && !e.dead) { e.dead = true; game.defeatEnemy?.(e); }
  return extra;
}
// A crocodile falls (game.ts defeatEnemy, a duel's loser): whatever it held is let go, its hazards go, and it is noted so its ground
// never lays it again (each pays once).
export function crocSlain(game, e) {
  if (!isCroc(e)) return;
  const p = game.player; if (p && p.heldBy === e.id) { p.heldUntil = 0; p.heldFirm = false; }
  e.crocHolding = false; e.crocGrabLeft = 0; e.crocMash = 0; e.crocAir = 0; e.crocDisguise = ""; clearCrocPools(e); e.untargetable = false;
  if (e.croc && typeof e.id === "string") noteCrocSlain(game.save, e.id);
}
export { CROC_KINDS };
