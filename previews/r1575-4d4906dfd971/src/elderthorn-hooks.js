// The Elderthorn's hooks into the game (elderthorn.ts holds the numbers, elderthorn-moves.ts the runtime). game.ts calls only these, each
// one line; this module never imports game.ts.
//   elderthornSwing(game, now)      a melee swing (game.ts primaryAttack, beside stormwheelSwing): within reach of a spring fruit it breaks
//                                   it, so the Elderthorn cannot eat it to heal.
//   elderthornTick(game, dt, now)   each frame after she moves: its standing roots (a stopped tangle, the shut cage) are barriers to her
//                                   movement; she is put back out of them (over ground she can stand on: game.moveGrounded).
// Its fall needs no hook of its own: the bounty and Sigil are the pool's. Runtime only; nothing allocated per frame.
import { isElderthorn, ELDER_TEXT, ELDER_SEASONS } from "./elderthorn.js?v=r1575-4d4906dfd971";
import { elderBarrier, elderFruitStruck } from "./elderthorn-moves.js?v=r1575-4d4906dfd971";

const liveElder = (game) => { for (const e of game?.enemies || []) if (isElderthorn(e) && !e.dead && e.hp > 0 && e.etFx) return e; return null; };

export function elderthornSwing(game, now) {
  const e = liveElder(game), p = game?.player; if (!e || !p || !(p.hp > 0)) return false;
  if (!elderFruitStruck(e, p.x, p.y, ELDER_SEASONS.spring.reach)) return false;
  game.message = ELDER_TEXT.broke; return true;
}

const OUT = { x: 0, y: 0, n: 0 };
export function elderthornTick(game, dt, now) {
  const e = liveElder(game), p = game?.player; if (!e || !p || !(p.hp > 0)) return 0;
  const B = elderBarrier(e, p.x, p.y, .3, OUT); if (!B.n) return 0;
  const dx = B.x - p.x, dy = B.y - p.y; if (typeof game.moveGrounded === "function") { if (!game.moveGrounded(p, dx, dy)) { game.moveGrounded(p, dx, 0); game.moveGrounded(p, 0, dy); } } else { p.x = B.x; p.y = B.y; }
  return B.n;
}
