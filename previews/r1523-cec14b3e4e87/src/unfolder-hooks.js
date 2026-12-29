// The Unfolder's hooks into the game (unfolder.ts holds the numbers, unfolder-moves.ts the runtime). game.ts calls only these, each one
// line; this module never imports game.ts.
//   unfolderBounce(game, now)              a melee swing (game.ts primaryAttack): into the closed cube it rings off, staggering her.
//   unfolderTick(game, dt, now)            each frame after she moves: the Crown's cage holds her inside its standing walls (at most
//                                          4 temporary blockers), and Fold's faces count down and stamp.
//   unfolderRiftStep(game, from, to, now)  a Rift Step taken (game.ts riftStepMine): Fold leaves a face where it began.
//   unfolderSlain(game, e, first)          its fall (game.ts defeatEnemy): the Net Fragment, on the first kill only (`first`: the pool's
//                                          first spoils, saved). The bounty, Sigil and its Echo, Fold, are the pool's own.
//   unfolderEngaged(game)                  for the soundtrack director and tests: whether one is fighting her now, and how.
// Runtime only: game._fold (Fold's faces, a fixed list made once a game; a new area drops them). Nothing allocated per frame.
import { UNFOLDER, UNFOLDER_SPOILS, FOLD, FOLD_ECHO_ID, isUnfolder } from "./unfolder.js?v=r1523-cec14b3e4e87";
import { unfolderClosed } from "./unfolder-moves.js?v=r1523-cec14b3e4e87";
import { hasEcho } from "./echoes.js?v=r1523-cec14b3e4e87";

const hyp = (x, y) => Math.sqrt(x * x + y * y);
const liveUnfolder = (game) => { for (const e of game?.enemies || []) if (isUnfolder(e) && !e.dead && e.hp > 0) return e; return null; };
const FACING = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };

// ---------------------------------------------------------------- melee into the closed cube
// Within `reach` of its body, facing it (or with no aim to say otherwise): the blow rings off; she is staggered `stunMs` and pushed back
// `push` tiles (over ground she can stand on: game.moveGrounded), at most once every `every` ms. Returns true when it bounced.
export function unfolderBounce(game, now) {
  const e = liveUnfolder(game), p = game?.player; if (!e || !p || !unfolderClosed(e) || e.retreating || !(p.hp > 0)) return false;
  const B = UNFOLDER.bounce, dx = e.x - p.x, dy = e.y - p.y, d = hyp(dx, dy); if (d - (Number(e.bodyRadius) || UNFOLDER.radius) > B.reach) return false;
  const aim = game.save?.lastAim, f = aim && Number.isFinite(aim.x) && Number.isFinite(aim.y) && (aim.x || aim.y) ? [aim.x, aim.y] : FACING[p.facing] || null;
  if (f && d > .3 && (f[0] * dx + f[1] * dy) / (d * (hyp(f[0], f[1]) || 1)) < -.2) return false; // swinging away from it
  if (now < (Number(e.unfBounceAt) || 0)) return false; e.unfBounceAt = now + B.every; e.unfClang = now;
  p.stunnedUntil = Math.max(Number(p.stunnedUntil) || 0, now + B.stunMs); if (!(Number(p.stunnedAt) > now - B.stunMs)) p.stunnedAt = now;
  const m = d || 1; if (typeof game.moveGrounded === "function") game.moveGrounded(p, -dx / m * B.push, -dy / m * B.push);
  (game.glyphVisuals ||= []).push({ kind: "burst", x: p.x + .5 + dx / m * .6, y: p.y + .45 + dy / m * .6, radius: .55, life: .25, max: .25 });
  game.message = UNFOLDER.text.bounce; return true;
}

// ---------------------------------------------------------------- the Crown's cage
// While its walls stand and she was caged as they landed, she stays inside every unbroken side (the walls are blockers for her alone;
// creatures and shots pass, as they would over a low face). `margin`: her body's half width.
const CAGE_MARGIN = .3;
function holdInCage(game) {
  const e = liveUnfolder(game), p = game?.player; if (!e || !p || e.unfMove !== "unfCrown") return false; const d = e.unfRun?.d, Fx = e.unfFx; if (!d?.caged || !Fx) return false;
  let any = false; const h = UNFOLDER.crown.half - CAGE_MARGIN, cx = d.tx, cy = d.ty;
  for (const W of Fx.walls) { if (!W.on || W.broken) continue; any = true;
    if (W.side === 0 && p.y < cy - h) p.y = cy - h; else if (W.side === 1 && p.x > cx + h) p.x = cx + h; else if (W.side === 2 && p.y > cy + h) p.y = cy + h; else if (W.side === 3 && p.x < cx - h) p.x = cx - h; }
  return any;
}
// Whether a point lies outside the cage's standing walls from inside (for tests and the art: which sides still stand).
export function cageWalls(e) { return e?.unfFx?.walls || null; }

// ---------------------------------------------------------------- Fold, its Echo
export function foldState(game) {
  let S = game._fold; if (!S || S.faces?.length !== FOLD.pool) S = game._fold = { map: null, faces: Array.from({ length: FOLD.pool }, () => ({ on: false, x: 0, y: 0, t: 0, dmg: 0, struck: false, fade: 0 })), laid: 0, stamped: 0 };
  if (S.map !== (game.map || null)) { S.map = game.map || null; for (const q of S.faces) q.on = false; }
  return S;
}
// A Rift Step taken from `from` to `to` (top-left positions, as p.x / p.y): a face where it began, stamping `delay` s later for `share`
// of her weapon's hit (game.artPower). Nothing without Fold set.
export function unfolderRiftStep(game, from, to, now) {
  if (!from || !hasEcho(game?.save, FOLD_ECHO_ID)) return false; const x = Number(from.x) + .5, y = Number(from.y) + .45; if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
  const S = foldState(game); let q = null, old = null; for (const f of S.faces) { if (!f.on) { q = f; break; } if (!old || f.t > old.t) old = f; } q ||= old;
  const hit = typeof game.artPower === "function" ? Number(game.artPower(now)) || 0 : 0;
  q.on = true; q.x = x; q.y = y; q.t = 0; q.struck = false; q.fade = 0; q.dmg = Math.max(1, Math.round(hit * FOLD.share)); S.laid++; return true;
}
function tickFold(game, dt, now) {
  const S = game._fold; if (!S) return; if (S.map !== (game.map || null)) { foldState(game); return; }
  for (const q of S.faces) { if (!q.on) continue; q.t += dt;
    if (!q.struck && q.t >= FOLD.delay) { q.struck = true; S.stamped++; const world = typeof game.glyphWorld === "function" ? game.glyphWorld(now) : null;
      if (world) for (const f of game.enemies || []) { if (f.dead || f.untargetable || f.ambient || f.friendly || f.astralAllyOf) continue; const r = FOLD.half + Math.max(FOLD.pad, (Number(f.bodyRadius) || .38) * .6);
        if (Math.abs(f.x + .5 - q.x) <= r && Math.abs(f.y + .45 - q.y) <= r) { world.damage(f, q.dmg); if (f.hp <= 0 && !f.dead) { f.dead = true; game.defeatEnemy?.(f); } } }
      (game.glyphVisuals ||= []).push({ kind: "burst", x: q.x, y: q.y, radius: FOLD.half + .3, life: .3, max: .3 }); }
    if (q.struck) { q.fade += dt; if (q.fade >= .45) q.on = false; } }
}
export const foldFaces = (game) => game?._fold?.faces || null;

export function unfolderTick(game, dt, now) { if (!(dt > 0)) return; holdInCage(game); tickFold(game, dt, now); }

// ---------------------------------------------------------------- its fall
export function unfolderSlain(game, e, first) {
  if (!isUnfolder(e) || !first || e.noRewards || e.summonedBy || e.unfPaid) return null; e.unfPaid = true;
  const m = (game.save.materials ||= {}), k = UNFOLDER_SPOILS.material; m[k] = (Number(m[k]) || 0) + UNFOLDER_SPOILS.count;
  return { title: "THE UNFOLDER LIES OPEN", detail: UNFOLDER_SPOILS.text };
}

// ---------------------------------------------------------------- for the soundtrack director and tests
const ENGAGED = { engaged: false, unfolder: null, move: null, closed: true, hyper: false, hp: 1 };
export function unfolderEngaged(game) {
  const e = liveUnfolder(game); ENGAGED.unfolder = e; ENGAGED.engaged = !!(e && e.aggro && !e.retreating && !e.fleeTo); ENGAGED.move = e?.unfMove || null; ENGAGED.closed = !!e?.unfClosed;
  ENGAGED.hyper = !!e?.unfRun?.hyper; ENGAGED.hp = e && e.maxHp > 0 ? Math.max(0, e.hp / e.maxHp) : 1; return ENGAGED;
}
