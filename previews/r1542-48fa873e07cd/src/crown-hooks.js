// The Crown's creatures' hooks into the game (crown-breaker.ts, crown-hookwing.ts, crown-spawner.ts): game.ts calls only these, each one
// line. This module never imports game.ts: the game's own floor tests are handed in.
import { HOOKWING, HOOKWING_KIND } from "./crown-hookwing.js?v=r1542-48fa873e07cd";

const holderOf = (game, id) => { if (id == null) return null; for (const e of game.enemies || []) if (e.id === id && e.kind === HOOKWING_KIND) return e; return null; };

// The pack world's Crown entries (game.ts packWorld spreads them in). One object per game, its functions made once; the clock, the
// sanctuary and the map refreshed each frame (nothing allocated per frame). `floor(map, width, x, y)`: open, safe floor (no wall, no
// lethal or hazard ground) inside the area's bounds; `level(map, width, x, y)`: the floor's level there (a carry keeps to the level she
// was taken from). Both are module-level functions of the game's, handed in. A headless world without these: no Hookwing ever catches
// anyone, and children go unscaled.
export function crownWorld(game, now, sanctuary, map, width, floor, level = null) {
  const k = game._crownWorld || (game._crownWorld = {
    now: 0, sanctuary: null, map: null, width: 0, floorAt: null, levelAt: null, level: null,
    floor(x, y) { return !!k.map && !!k.floorAt?.(k.map, k.width, x, y); },
    lvl(x, y) { return k.map && k.levelAt ? k.levelAt(k.map, k.width, x, y) : null; },
    // safe floor for a child to step out onto, or for a Hookwing to carry the Wayfarer over (on the level she was taken from)
    crownSafe(x, y) { return k.floor(x, y); },
    hookSafe(x, y) { return k.floor(x, y) && (k.level == null || k.lvl(x, y) === k.level); },
    // every child is scaled to its region (the one helper)
    regionScale(c) { return game.scaleToRegion ? game.scaleToRegion(c) : c; },
    // a Hookwing takes her: never while she dodges, inside a sanctuary, already held, dead, or inside the grab-free time
    hookReady() { const p = game.player; return !(k.now < (Number(game.hookImmuneUntil) || 0)) && !(k.now < (p.heldUntil || 0)); },
    hookHold(e, seconds) {
      const p = game.player, t = k.now, S = k.sanctuary;
      if (!(p.hp > 0) || (game.dodgeGuarded ? game.dodgeGuarded(t) : t < (p.dodgeUntil || 0)) /* DODGE_GUARD (combat.ts): a plain dash is caught */ || t < (p.heldUntil || 0) || t < (Number(game.hookImmuneUntil) || 0) || (S && Math.hypot(p.x - S.x, p.y - S.y) < S.radius)) return false;
      p.heldUntil = t + seconds * 1000 + 100; p.heldBy = e.id; p.heldFirm = false; game.hookHold = e.id; k.level = k.lvl(p.x, p.y);
      game.cancelPendingMeleeContact?.("held"); game.clearAttackBuffer?.(); return true;
    },
    hookCarry(x, y) { if (!k.hookSafe(x, y)) return false; const p = game.player; p.x = x; p.y = y; return true; },
    hookRelease(e) { const p = game.player; if (p.heldBy === e.id) { p.heldUntil = 0; p.heldFirm = false; p.heldBy = null; } if (game.hookHold === e.id) game.hookHold = null; game.hookLift = 0; game.hookImmuneUntil = k.now + HOOKWING.hold.immune * 1000; k.level = null; },
  });
  k.now = now; k.sanctuary = sanctuary; k.map = map; k.width = width; k.floorAt = floor; k.levelAt = level; return k;
}
// Held by a Hookwing: no steering, no weapon (the attack press and its buffer are taken); each press of Attack, Dodge or Jump this frame
// counts toward breaking free (crown-hookwing.ts: HOOKWING.hold.presses). The tool, spells and potions are left alone: she can still
// shoot. A hold whose Hookwing is gone, dead or no longer holding is let go here (never a softlock). Called before the game's own hold
// handling (game.ts update); true while she is held. Also keeps game.hookLift, the height she is drawn at (game.ts jumpLift).
export function hookwingInput(game, input, now) {
  const p = game.player, id = game.hookHold;
  if (id == null) { // a hold resumed from a save (heldBy kept, the Hookwing's move not): let go at once
    game.hookLift = 0; if (p.heldBy != null && now < (p.heldUntil || 0)) { const h = holderOf(game, p.heldBy); if (h && !h.hookHolding) { p.heldUntil = 0; p.heldFirm = false; p.heldBy = null; } }
    return false; }
  const e = holderOf(game, id);
  if (!e || e.dead || !e.hookHolding || p.heldBy !== id || !(now < (p.heldUntil || 0)) || !(p.hp > 0)) {
    if (p.heldBy === id) { p.heldUntil = 0; p.heldFirm = false; p.heldBy = null; }
    game.hookHold = null; game.hookLift = 0; if (e) e.hookHolding = false; return false; }
  let n = 0; for (const action of ["attack", "dodge", "jump"]) if (input.consume?.(action)) n++;
  if (n) e.hookMash = (Number(e.hookMash) || 0) + n;
  game.clearAttackBuffer?.(); game.hookLift = HOOKWING.carry.lift * Math.min(1, (Number(e.hookHeld) || 0) / .25 + .2);
  return true;
}
// The game's area changes (or the world resets): any Hookwing hold is let go.
export function crownLetGo(game) { const p = game.player; if (game.hookHold != null && p && p.heldBy === game.hookHold) { p.heldUntil = 0; p.heldFirm = false; p.heldBy = null; } game.hookHold = null; game.hookLift = 0; }
// defeatEnemy: a Hookwing falls and lets go (without the drop's blow).
export function crownSlain(game, e) {
  if (e?.kind !== HOOKWING_KIND) return;
  const p = game.player; if (p && p.heldBy === e.id) { p.heldUntil = 0; p.heldFirm = false; p.heldBy = null; }
  if (game.hookHold === e.id) { game.hookHold = null; game.hookLift = 0; }
  e.hookHolding = false;
}
