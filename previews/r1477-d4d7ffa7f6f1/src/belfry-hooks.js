// The Wandering Belfry's hooks into the game (belfry.ts holds the numbers, belfry-moves.ts the runtime). game.ts calls only these, each
// one line; this module never imports game.ts.
//   belfryGrabInput(game, input, now)  in the Bell Chamber: each attack or dodge pressed is taken and counted toward breaking out.
//   belfryTick(game, dt, now)          each frame: her jump (a high blow reaches the yoke), the parts kept on its hunt record (so a
//                                      reload or a pursuit keeps every break), and its toll heard from a neighbouring section.
//   belfryDodge(game, now)             a dodge accepted (game.ts, beside echoEvent "dodge"): Vesper, its Echo, rings every 4th.
//   belfrySlain(game, e, first)        its fall (game.ts defeatEnemy): a Belfry Stone for each leg broken, on the first kill only.
//   belfryEngaged(game)                for the soundtrack director and tests: whether one is fighting her now, and how.
// Runtime only: game._vesper (Vesper's count), game._belfryHeard (the section its toll was last heard from). Nothing allocated per frame.
import { BELFRY, BELFRY_ID, BELFRY_PARTS, BELFRY_SPOILS, VESPER, VESPER_ECHO_ID, isBelfry } from "./belfry.js?v=r1477-d4d7ffa7f6f1";
import { partState, restoreParts, brokenCount } from "./part-break.js?v=r1477-d4d7ffa7f6f1";
import { hasEcho } from "./echoes.js?v=r1477-d4d7ffa7f6f1";

const liveBelfry = (game) => { for (const e of game?.enemies || []) if (isBelfry(e) && !e.dead && e.hp > 0) return e; return null; };

// ---------------------------------------------------------------- the Bell Chamber
export function belfryGrabInput(game, input, now) {
  const p = game?.player; if (!p?.heldFirm || !(now < (p.heldUntil || 0))) return false;
  const e = liveBelfry(game); if (!e || p.heldBy !== e.id || !e.belHolding) return false;
  let n = 0; if (input.consume?.("attack")) n++; if (input.consume?.("dodge")) n++;
  if (n) e.belMash = (Number(e.belMash) || 0) + n; return true;
}

// ---------------------------------------------------------------- each frame
// Its toll is heard from the sections beside its own: once a section entered, a line (the hunt hook: "A bell is ringing where there is
// no tower"). Its parts live on its hunt (save.worldBeasts.belfry.active.parts, additive: unknown fields are kept), written when they
// change, read back by a Belfry loaded without them (a pursuit, a section left and come back to).
function sameParts(a, b) { if (!a || !Array.isArray(a.dealt) || a.mask !== b.mask || a.dealt.length !== b.dealt.length) return false; for (let i = 0; i < b.dealt.length; i++) if (a.dealt[i] !== b.dealt[i]) return false; return true; }
export const BELFRY_HEARD = Object.freeze({ text: "A bell is ringing where there is no tower.", reach: 1 });
export function belfryTick(game, dt, now) {
  if (!(dt > 0) || !game?.save) return;
  const q = game.save.worldBeasts?.[BELFRY_ID], a = q?.active, e = liveBelfry(game);
  if (e) { e.belHerAir = now < (Number(game.jumpUntil) || 0);
    if (a && e.worldBeast === BELFRY_ID) { if (!e.belPartsKept) { e.belPartsKept = true; if (a.parts) restoreParts(e, BELFRY_PARTS, a.parts); } /* once, when it is loaded: its breaks come back */ else if (e.parts && !sameParts(a.parts, e.parts)) a.parts = partState(e); } }
  if (game.area !== "overworld" || !a || e) return;
  const H = (game._belfryHeard ||= { rx: NaN, ry: NaN }); if (H.rx === game.rx && H.ry === game.ry) return; H.rx = game.rx; H.ry = game.ry;
  if (!a.retreat && Math.max(Math.abs(a.rx - game.rx), Math.abs(a.ry - game.ry)) === BELFRY_HEARD.reach) game.message = BELFRY_HEARD.text;
}

// ---------------------------------------------------------------- Vesper, its Echo
// Every `every`th dodge rings a small bell ring at her feet: `share` of her weapon's hit (game.artPower) on every foe within `radius`,
// staggering them `stagger` s (game.dodgeBurst: every damage-taken multiple a foe has; bosses are not staggered). Nothing without it set.
export function belfryDodge(game, now) {
  if (!hasEcho(game?.save, VESPER_ECHO_ID)) return false; const S = (game._vesper ||= { n: 0, rung: 0, pop: { amount: 0, radius: 0, ember: false, stagger: 0 } });
  S.n++; if (S.n % VESPER.every) return false; const p = game.player, hit = typeof game.artPower === "function" ? Number(game.artPower(now)) || 0 : 0;
  S.pop.amount = Math.max(1, Math.round(hit * VESPER.share)); S.pop.radius = VESPER.radius; S.pop.stagger = VESPER.stagger; S.rung++;
  if (typeof game.dodgeBurst === "function") game.dodgeBurst(p.x + .5, p.y + .45, 0, 0, now, S.pop); return true;
}

// ---------------------------------------------------------------- its fall
export function belfrySlain(game, e, first) {
  if (!isBelfry(e)) return null; const p = game.player; if (p && p.heldBy === e.id) { p.heldUntil = 0; p.heldFirm = false; } e.belHolding = false;
  if (!first || e.noRewards || e.summonedBy || e.belPaid) return null; e.belPaid = true;
  const legs = brokenCount(e, BELFRY_PARTS, "leg"), n = legs * BELFRY_SPOILS.perLeg; if (!(n > 0)) return null;
  const m = (game.save.materials ||= {}), k = BELFRY_SPOILS.material; m[k] = (Number(m[k]) || 0) + n;
  return { title: "THE BELFRY FALLS SILENT", detail: BELFRY_SPOILS.text(n), count: n };
}

// ---------------------------------------------------------------- for the soundtrack director and tests
const ENGAGED = { engaged: false, belfry: null, move: null, kneel: false, broken: 0, hp: 1 };
export function belfryEngaged(game) {
  const e = liveBelfry(game); ENGAGED.belfry = e; ENGAGED.engaged = !!(e && e.aggro && !e.retreating && !e.fleeTo); ENGAGED.move = e?.belMove || null; ENGAGED.kneel = !!e?.belRun?.kneel;
  ENGAGED.broken = Number(e?.parts?.mask) || 0; ENGAGED.hp = e && e.maxHp > 0 ? Math.max(0, e.hp / e.maxHp) : 1; return ENGAGED;
}
export const BELFRY_RADIUS = BELFRY.radius;
