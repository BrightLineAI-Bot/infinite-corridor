// The King Cobra's hooks into the game (Tim, 2026-12-05): game.ts calls only these, each one line. Everything else lives in king-cobra.ts
// (its moves, pools, body, venom, hypnosis and the Echo's numbers). This module never imports game.ts: the game hands itself in.
import { MONSTER_PACK } from "./monster-pack.js?v=r1480-e10ec81f5025";
import { hasEcho } from "./echoes.js?v=r1480-e10ec81f5025";
import { SWEEP_FREEZE } from "./great-sweep.js?v=r1480-e10ec81f5025";
import { COBRA, COBRA_KIND, COBRA_ECHO, doseCobraVenom, tickCobraVenom, clearCobraVenom, ensureCobraState, startHypno, tickHypno, hypnoStep, clearCobraPools, cobraBodyAt, cobraEchoRoll, echoHusks, echoHuskAt } from "./king-cobra.js?v=r1480-e10ec81f5025";

let UNIQUE = null; // the pack's unique kinds (never changed), gathered once: never eaten
const uniqueKinds = () => (UNIQUE ||= new Set(Object.values(MONSTER_PACK).filter((d) => d.unique).map((d) => d.id)));
const inSanctuary = (p, s) => !!s && Math.hypot(p.x - s.x, p.y - s.y) < s.radius;
const cobraById = (game, id) => { if (id == null) return null; for (const e of game.enemies || []) if (e.id === id && e.kind === COBRA_KIND) return e; return null; };

// The pack world's Cobra entries (game.ts packWorld spreads them in). One object per game, its functions made once; `now` and the
// settlement's sanctuary refreshed each frame. The Cobra's module calls them; a headless world without them skips what they do.
export function cobraWorld(game, now, sanctuary) {
  const k = game._cobraWorld || (game._cobraWorld = {
    now: 0, sanctuary: null,
    cobraUnique: uniqueKinds(),
    // a Venom Bite landed: the dose (never through a parried blow, never in a settlement). True when the venom newly began.
    cobraVenom() { const p = game.player; if (game.parryWard?.() || !(p.hp > 0) || inSanctuary(p, k.sanctuary)) return false; const fresh = doseCobraVenom(game.save); return fresh; },
    // the gaze met: no dodge, no ward, no settlement, never while held. True when it took hold.
    cobraHypno(e, seconds) { const p = game.player, t = k.now; if (!(p.hp > 0) || (game.dodgeGuarded ? game.dodgeGuarded(t) : t < (p.dodgeUntil || 0)) /* DODGE_GUARD (combat.ts): a plain dash meets the gaze */ || game.parryWard?.() || inSanctuary(p, k.sanctuary) || t < (p.heldUntil || 0)) return false; game.cobraHypno = startHypno(game.cobraHypno, e.id, seconds); return true; },
    cobraSwallowed() { ensureCobraState(game.save).swallowed++; },
    cobraAte() { ensureCobraState(game.save).eaten++; }, // a creature it swallowed pays nothing (its fall carries noRewards); only counted
    cobraHypnotised() { return !!(game.cobraHypno && game.cobraHypno.left > 0); },
    // a shed husk locks her legs: no movement or actions for `seconds` (the knockdown's clock), shown as frozen
    cobraFreeze(seconds) { const p = game.player, t = k.now; if (!(seconds > 0) || !(p.hp > 0)) return; if (!(t < (p.stunnedUntil || 0))) p.stunnedAt = t; p.stunnedUntil = Math.max(p.stunnedUntil || 0, t + seconds * 1000); p.cobraFrozenUntil = Math.max(p.cobraFrozenUntil || 0, t + seconds * 1000); game.cancelPendingMeleeContact?.("knockdown"); },
  });
  k.now = now; k.sanctuary = sanctuary; return k;
}
// The hypnotised walk (game.ts update, before the held check, so a hold still wins). Attack and dodge are taken (each press shortens the
// spell), and so is every other action but a potion; the stick is hers no longer: she walks to the Cobra. Returns the stick to use
// ({ x, y }, written into one reused object) or null when she is her own.
const STEP = { x: 0, y: 0 };
export function cobraHypnoInput(game, input, dt) {
  const h = game.cobraHypno; if (!h || !(h.left > 0)) return null;
  const p = game.player, e = cobraById(game, h.by);
  if (!e || e.dead || !(p.hp > 0)) { game.cobraHypno = null; return null; }
  let presses = 0; if (input.consume?.("attack")) presses++; if (input.consume?.("dodge")) presses++;
  for (const a of ["tool", "spell", "spell2", "spell3", "utility", "jump", "build", "interact"]) input.consume?.(a);
  game.clearAttackBuffer?.();
  if (!(tickHypno(h, dt, presses) > 0)) { game.cobraHypno = null; game.message = COBRA.text.hypnoEnd; return null; }
  return hypnoStep(p.x, p.y, e.x, e.y, STEP);
}
// Held by a Cobra's grab (the Swallow, the Coil): a dodge no longer slips it (Tim, 2026-12-05: "mash out, not dodge out"). Each attack or
// dodge press this frame is taken and counted into the Cobra's `cobraMash` (king-cobra.ts grabTick: each takes time off the hold, down to
// a floor). Called before the firm hold takes every other action (game.ts update). No on-screen text: the player just has to know it.
export function cobraGrabInput(game, input, now) {
  const p = game.player; if (!p?.heldFirm || !(now < (p.heldUntil || 0))) return false;
  const e = cobraById(game, p.heldBy); if (!e || e.dead || !(e.cobraInside || e.cobraCoilAt)) return false;
  let n = 0; if (input.consume?.("attack")) n++; if (input.consume?.("dodge")) n++;
  if (n) e.cobraMash = (Number(e.cobraMash) || 0) + n; return true;
}
// Whether the Wayfarer is inside a Cobra just now (the renderer draws no Wayfarer then).
export function cobraHidesPlayer(game) {
  const p = game?.player, id = p?.heldBy; if (id == null || !(Number(game.lastUpdateNow || 0) < (p.heldUntil || 0))) return false;
  const e = cobraById(game, id); return !!(e && e.cobraInside && !e.dead);
}
// Every frame (beside the other statuses): the venom's ticks. Returns the health taken (the Echo's guard leaves it alone).
export function cobraVenomTick(game, dt) {
  const p = game.player; game._cobraVenomFrame = 0; if (!(Number(game.save?.kingCobra?.venom?.left) > 0)) return 0;
  const v = tickCobraVenom(game.save, dt, Number(game.save.maxHp) || p.maxHp || 100, p.hp);
  if (v.damage > 0 && p.hp > 0) { p.hp -= v.damage; game._cobraVenomFrame = v.damage; }
  if (v.gone && p.hp > 0) game.message = COBRA.text.venomGone;
  return v.damage;
}
// The Shed Husk (its Echo), at the end of the frame's damage (after the plating, the hull and the Ink Shield; before the Aegis): health
// lost this frame to anything but a fall or the venom's own ticks is given back now and then, and a husk falls where she stands.
export function cobraEchoGuard(game, hpStart, now, fell) {
  const p = game.player; if (fell || !(p.hp < hpStart) || !hasEcho(game.save, COBRA_KIND)) return false;
  const lost = hpStart - p.hp - (Number(game._cobraVenomFrame) || 0); if (!(lost > 0) || now < (p.echoHuskReadyAt || 0)) return false;
  game.cobraEchoN = (Number(game.cobraEchoN) || 0) + 1; if (!cobraEchoRoll(game.save.seed, game.cobraEchoN)) return false;
  p.hp = Math.min(hpStart, p.hp + lost); p.echoHuskReadyAt = now + COBRA_ECHO.cooldown * 1000; echoHuskAt(game, p.x, p.y);
  (game.glyphVisuals ||= []).push({ kind: "burst", x: p.x + .5, y: p.y + .45, radius: .8, life: .3, max: .3 }); return true;
}
// Every frame: the Echo's husks age, and a foe that touches one gains a freeze touch (the Great Sweep's freeze meter: game.sweepFreezeHit).
export function cobraEchoTick(game, dt, now) {
  const L = game.cobraHusks; if (!Array.isArray(L)) return; let live = 0;
  for (const q of L) { if (!q.on) continue; q.t += dt; if (q.t >= q.life) { q.on = false; continue; } live++;
    for (const e of game.enemies || []) { if (e.dead || e.playerAlly || e.astralCompanionOf || e.mount || e.passiveBehavior || e.ambient) continue;
      if (Math.hypot(e.x - q.x, e.y - q.y) > q.r + (Number(e.bodyRadius) || .38)) continue;
      if (now - (Number(e.cobraHuskAt) || -1e12) < COBRA_ECHO.retouch * 1000) continue; e.cobraHuskAt = now; game.sweepFreezeHit?.(e, SWEEP_FREEZE.touch.blade); } }
  if (!live && L.length) for (const q of L) q.on = false;
}
export const cobraEchoHusks = (game) => echoHusks(game);
// The Wayfarer's fall (game.ts, beside the bleed and the root venom): the venom and the gaze end with it.
export function cobraPlayerFell(game) { clearCobraVenom(game.save); game.cobraHypno = null; }
// defeatEnemy: its death. A swallowed Wayfarer comes out where the bulge was, a coiled one is let go; its spell on her ends; its hazards go.
export function cobraSlain(game, e) {
  const p = game.player;
  if (p && p.heldBy === e.id) { if (e.cobraInside) { const at = cobraBodyAt(e, .12 + .84 * (Number(e.cobraGulp) || 0), { x: 0, y: 0 }); p.x = at.x; p.y = at.y; } p.heldUntil = 0; p.heldFirm = false; }
  if (game.cobraHypno && game.cobraHypno.by === e.id) game.cobraHypno = null;
  e.cobraInside = false; e.cobraCoilAt = null; e.cobraBulge = 0; clearCobraPools(e); e.untargetable = false;
}
