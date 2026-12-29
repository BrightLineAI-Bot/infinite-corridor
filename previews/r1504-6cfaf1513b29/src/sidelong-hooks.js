// The Sidelong's hooks into the game (sidelong.ts holds the numbers, sidelong-moves.ts the runtime). game.ts calls only these, each one
// line; this module never imports game.ts.
//   sidelongTick(game, dt, now)        each frame: her look (save.lastAim, which the stick, the aim, the lock and Close View's steering
//                                      write) handed to the creature for its seen test; its presence felt from the sections beside its
//                                      own (the hunt hook: the Stalker's warning grown into "Something is beside you"); and Corner of the
//                                      Eye, its Echo (the unaware foes' taken share).
//   sidelongSwing(game, now)           a melee swing (game.ts primaryAttack, beside unfolderBounce): within reach of an arm lying out it
//                                      strikes the Sidelong for `taken.arm` of her weapon's hit; within reach of the false image, it bursts.
//   sidelongGrabInput(game, input, now) held by its Two-Handed Grasp: each attack or dodge pressed is taken and counted toward tearing free.
//   sidelongEngaged(game)              for the soundtrack director and tests: whether one is fighting her now, and how.
// Its fall needs no hook of its own: the bounty, Sigil and its Echo are the pool's, its Sidelong Sinew boss-skins.ts bossMaterialDrop's.
// Runtime only: game._sdlFelt (the section its presence was last felt from), game._sdlSwingAt (her last swing that struck an arm).
// Nothing allocated per frame.
import { SIDELONG, SIDELONG_ID, CORNER_EYE, CORNER_EYE_ECHO_ID, isSidelong } from "./sidelong.js?v=r1504-6cfaf1513b29";
import { sidelongArmNear, sidelongFakeBurst, sidelongFakeOn, sidelongRunOf } from "./sidelong-moves.js?v=r1504-6cfaf1513b29";
import { hasEcho } from "./echoes.js?v=r1504-6cfaf1513b29";
import { wayfarerDamage } from "./combat.js?v=r1504-6cfaf1513b29";

const hyp = (x, y) => Math.sqrt(x * x + y * y);
export const liveSidelong = (game) => { for (const e of game?.enemies || []) if (isSidelong(e) && !e.dead && e.hp > 0) return e; return null; };

// ---------------------------------------------------------------- a swing at an arm or the false image
export function sidelongSwing(game, now) {
  const e = liveSidelong(game), p = game?.player; if (!e || !p || e.retreating || e.fleeTo || !(p.hp > 0)) return 0;
  if (now < (Number(p.attackReadyAt) || 0)) return 0; // only a swing the weapon is ready for (a press inside its cadence strikes nothing)
  const say = (t) => { game.message = t; }; let struck = 0;
  if (sidelongFakeOn(e) && hyp((Number(e.sdlFakeX) || 0) - p.x, (Number(e.sdlFakeY) || 0) - p.y) <= SIDELONG.struck.reach) { if (sidelongFakeBurst(e, say)) struck++; }
  if (now - (Number(game._sdlSwingAt) || -1e9) < SIDELONG.struck.gap * 1000) return struck;
  if (sidelongArmNear(e, p.x, p.y) >= 0) {
    const hit = typeof game.artPower === "function" ? Number(game.artPower(now)) || 0 : 0, n = wayfarerDamage(hit * SIDELONG.taken.arm);
    if (n > 0) { game._sdlSwingAt = now; e.hp -= n; e.hitFlash = .18; struck++; if (e.hp <= 0 && !e.dead) { e.dead = true; game.defeatEnemy?.(e); } }
  }
  return struck;
}

// ---------------------------------------------------------------- the Two-Handed Grasp
export function sidelongGrabInput(game, input, now) {
  const p = game?.player; if (!p?.heldFirm || !(now < (p.heldUntil || 0))) return false;
  const e = liveSidelong(game); if (!e || p.heldBy !== e.id || !e.sdlHolding) return false;
  let n = 0; if (input.consume?.("attack")) n++; if (input.consume?.("dodge")) n++;
  if (n) e.sdlMash = (Number(e.sdlMash) || 0) + n; return true;
}

// ---------------------------------------------------------------- each frame
// Its presence is felt from the sections beside its own, once a section entered (the Stalker's warning, grown).
export const SIDELONG_FELT = Object.freeze({ text: "Something is beside you. When you turn, there is nothing there.", reach: 1 });
function tickHunt(game, e) {
  const a = game.save?.worldBeasts?.[SIDELONG_ID]?.active; if (game.area !== "overworld" || !a || e) return;
  const F = (game._sdlFelt ||= { rx: NaN, ry: NaN }); if (F.rx === game.rx && F.ry === game.ry) return; F.rx = game.rx; F.ry = game.ry;
  if (!a.retreat && !a.dungeon && Math.max(Math.abs(a.rx - game.rx), Math.abs(a.ry - game.ry)) === SIDELONG_FELT.reach) game.message = SIDELONG_FELT.text;
}
// Her look onto the creature (sidelong-moves.ts lookOf reads it): save.lastAim, a unit vector.
function tickLook(game, e) {
  if (!e) return; const a = game.save?.lastAim, x = Number(a?.x), y = Number(a?.y);
  if (Number.isFinite(x) && Number.isFinite(y) && x * x + y * y > 1e-6) { e.sdlLookX = x; e.sdlLookY = y; }
}
// ---------------------------------------------------------------- Corner of the Eye, its Echo
// Every foe that has not noticed her (not yet roused) takes `1 + bonus` of her blows (the taken share the melee path and vulnScale read,
// e.whaleTaken, which only Thunderbelly sets of its own); the first blow rouses it (game.ts alertEnemy, before the blow lands), so the
// share is spent with it: the next frame puts it back. Creatures with a share of their own (Thunderbelly) are left alone.
const OWN_SHARE = new Set(["skyWhale"]);
export function cornerEyeTick(game) {
  const on = hasEcho(game?.save, CORNER_EYE_ECHO_ID), k = 1 + CORNER_EYE.bonus;
  for (const e of game?.enemies || []) {
    if (e.cornerEye) { if (!on || e.aggro || e.dead) { e.cornerEye = false; if (e.whaleTaken === k) e.whaleTaken = undefined; } continue; }
    if (!on || e.aggro || e.dead || e.ambient || e.passiveBehavior || OWN_SHARE.has(e.kind) || e.whaleTaken != null) continue;
    e.cornerEye = true; e.whaleTaken = k;
  }
}
export function sidelongTick(game, dt, now) {
  if (!(dt > 0) || !game?.save) return; const e = liveSidelong(game);
  tickLook(game, e); tickHunt(game, e); cornerEyeTick(game);
}

// ---------------------------------------------------------------- for the soundtrack director and tests
const ENGAGED = { engaged: false, sidelong: null, move: null, two: false, seen: false, caught: 0, dark: false, hp: 1 };
export function sidelongEngaged(game) {
  const e = liveSidelong(game); ENGAGED.sidelong = e; ENGAGED.engaged = !!(e && e.aggro && !e.retreating && !e.fleeTo); ENGAGED.move = e?.sdlMove || null; ENGAGED.two = !!e?.sdlRun?.two;
  ENGAGED.seen = !!e?.sdlSeen; ENGAGED.caught = Number(e?.sdlCaught) || 0; ENGAGED.dark = !!(e && sidelongRunOf(e).dark > 0); ENGAGED.hp = e && e.maxHp > 0 ? Math.max(0, e.hp / e.maxHp) : 1; return ENGAGED;
}
