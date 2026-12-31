// The Rendhorn's hooks into the game (rendhorn.ts holds the numbers, rendhorn-moves.ts the runtime). game.ts calls only these, each one line;
// this module never imports game.ts.
//   rendhornGrabInput(game, input, now)  held by the hand out of the rent (the Rend): each attack or dodge pressed is taken and counted
//                                        toward breaking free (REND.rend.mash a press, a hard mash). No prompt (Tim's standing rule: she
//                                        simply mashes).
//   rendhornEngaged(game)                for tests and the soundtrack: whether one is fighting her now, and how.
// Its fall needs no hook of its own: the bounty and the Sigil are the world beasts'.
import { isRendhorn } from "./rendhorn.ts";

export const liveRendhorn = (game) => { for (const e of game?.enemies || []) if (isRendhorn(e) && !e.dead && e.hp > 0) return e; return null; };
function holder(game, id) { for (const e of game?.enemies || []) if (isRendhorn(e) && e.id === id && !e.dead && e.rhRun?.hold?.on) return e; return null; }

export function rendhornGrabInput(game, input, now) {
  const p = game?.player; if (!p?.heldFirm || !(now < (p.heldUntil || 0))) return false;
  const e = holder(game, p.heldBy); if (!e) return false;
  let n = 0; if (input.consume?.("attack")) n++; if (input.consume?.("dodge")) n++;
  if (n) e.rhMash = (Number(e.rhMash) || 0) + n; return true;
}

const ENGAGED = { engaged: false, rendhorn: null, move: null, holding: false, hp: 1 };
export function rendhornEngaged(game) {
  const e = liveRendhorn(game); ENGAGED.rendhorn = e; ENGAGED.engaged = !!(e && e.aggro && !e.retreating && !e.fleeTo); ENGAGED.move = e?.rhMove || null; ENGAGED.holding = !!e?.rhHolding;
  ENGAGED.hp = e && e.maxHp > 0 ? Math.max(0, e.hp / e.maxHp) : 1; return ENGAGED;
}
