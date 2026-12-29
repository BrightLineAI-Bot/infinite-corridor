// Lumenlynx's hooks into the game (lumen-lynx.ts holds the numbers, lumen-lynx-moves.ts the runtime). game.ts calls only these, each
// one line; this module never imports game.ts.
//   lynxDodge(game, now)   a dodge accepted (game.ts, beside belfryDodge): Starquill, its Echo, looses its quills every 3rd.
//   lynxEngaged(game)      for tests and the soundtrack: whether one is fighting her now, and how.
// Its fall needs no hook of its own: the bounty and its Echo are the pool's (one come into another fight pays nothing: lumen-lynx-join.ts).
// Runtime only: game._starquill (Starquill's count and the quills drawn: lumen-lynx-render.ts drawStarquill). Nothing allocated per frame.
import { STARQUILL, STARQUILL_ECHO_ID, isLynx } from "./lumen-lynx.js?v=r1523-cec14b3e4e87";
import { hasEcho } from "./echoes.js?v=r1523-cec14b3e4e87";
import { lynxDeathSweep } from "./lumen-lynx-moves.js?v=r1523-cec14b3e4e87";

export const liveLynx = (game) => { for (const e of game?.enemies || []) if (isLynx(e) && !e.dead && e.hp > 0) return e; return null; };

// ---------------------------------------------------------------- Starquill, its Echo
// Every `every`th dodge: the nearest foe within `reach` that can be struck (not dead, not ambient, not hidden) takes `share` of her
// weapon's hit, and every foe within `radius` of it with it, staggered `stagger` s (game.dodgeBurst, violet). Nothing without it set.
const QUILL_RGB = "190,140,255";
export function lynxDodge(game, now) {
  if (!hasEcho(game?.save, STARQUILL_ECHO_ID)) return false;
  const S = (game._starquill ||= { n: 0, fired: 0, t: 0, x0: 0, y0: 0, x1: 0, y1: 0, pop: { amount: 0, radius: 0, ember: false, stagger: 0, rgb: QUILL_RGB } });
  S.n++; if (S.n % STARQUILL.every) return false;
  const p = game.player; let best = null, bd = STARQUILL.reach;
  for (const e of game.enemies || []) { if (!e || e.dead || e.ambient || e.passiveBehavior || e.untargetable || e.hidden || e.kind === "npc" || !(e.hp > 0)) continue; const d = Math.hypot(e.x - p.x, e.y - p.y); if (d <= bd) { bd = d; best = e; } }
  if (!best) return false;
  const hit = typeof game.artPower === "function" ? Number(game.artPower(now)) || 0 : 0;
  S.pop.amount = Math.max(1, Math.round(hit * STARQUILL.share)); S.pop.radius = STARQUILL.radius; S.pop.stagger = STARQUILL.stagger; S.fired++;
  S.t = STARQUILL.show; S.x0 = p.x; S.y0 = p.y; S.x1 = best.x; S.y1 = best.y;
  if (typeof game.dodgeBurst === "function") game.dodgeBurst(best.x + .5, best.y + .45, 0, 0, now, S.pop); return true;
}
// Each frame (game.ts update, beside spinoInterloperTick): Starquill's quills fade; and a fallen Lumenlynx is swept once (its pack frame no
// longer runs once it is dead): its quills, meteors, afterimages, beams, marks and streak go at once (lumen-lynx-moves.ts lynxDeathSweep).
export function lynxTick(game, dt) { const S = game?._starquill; if (S && S.t > 0) S.t = Math.max(0, S.t - dt);
  for (const e of game?.enemies || []) if (e.dead && isLynx(e) && e.lnxFx && !e.lnxSwept) { lynxDeathSweep(e); e.lnxSwept = true; } }

// ---------------------------------------------------------------- for tests and the soundtrack
const ENGAGED = { engaged: false, lynx: null, move: null, hidden: false, hp: 1 };
export function lynxEngaged(game) {
  const e = liveLynx(game); ENGAGED.lynx = e; ENGAGED.engaged = !!(e && e.aggro && !e.retreating && !e.fleeTo); ENGAGED.move = e?.lnxMove || null; ENGAGED.hidden = (Number(e?.lnxHide) || 0) > .5;
  ENGAGED.hp = e && e.maxHp > 0 ? Math.max(0, e.hp / e.maxHp) : 1; return ENGAGED;
}
