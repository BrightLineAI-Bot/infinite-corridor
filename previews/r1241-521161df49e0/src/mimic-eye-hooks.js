// The Mimic Eye's hooks into the game (Tim, 2026-12-06): game.ts calls only these, each one line. Everything else lives in mimic-eye.ts
// (its moves, pools, forms, copies, upheaval and the Echo's numbers). This module never imports game.ts: the game hands itself in.
import { MONSTER_PACK } from "./monster-pack.js?v=r1241-521161df49e0";
import { hasEcho } from "./echoes.js?v=r1241-521161df49e0";
import { rangedWeapon } from "./items.js?v=r1241-521161df49e0";
import { isMeleeSource } from "./hit-cast-passives.js?v=r1241-521161df49e0";
import { MIMIC_KIND, MIMIC_ECHO, ensureMimicEyeState, mimicBlowKind, mimicLearn, mimicEchoRoll, otherPresetTool, clearMimicPools, leaveForm } from "./mimic-eye.js?v=r1241-521161df49e0";

const mimicById = (game, id) => { if (id == null) return null; for (const e of game.enemies || []) if (e.id === id && e.kind === MIMIC_KIND) return e; return null; };

// The pack world's Mimic Eye entries (game.ts packWorld spreads them in). One object per game, its functions made once.
export function mimicWorld(game) {
  return game._mimicWorld || (game._mimicWorld = {
    mimicPack: MONSTER_PACK,
    mimicShifted() { ensureMimicEyeState(game.save).shifted++; },
  });
}
// game.ts landHit: a blow of the Wayfarer's landed on a Mimic Eye; it learns that kind of blow (melee, a tool's shot, a spell).
export function mimicLandHit(game, e, src) {
  if (!e || e.kind !== MIMIC_KIND || e.dead) return false;
  const kind = mimicBlowKind(src, isMeleeSource); if (!kind) return false;
  const F = e.mimicFx, before = F ? F.learned : 0;
  e._mimicTaught = true; // its own frame counts this blow as taught (mimic-eye.ts learnCheck)
  const say = { say: (t) => { game.message = t; } }, q = mimicLearn(e, kind, src, say);
  if (q && e.mimicFx && e.mimicFx.learned > before) ensureMimicEyeState(game.save).copied++;
  return !!q;
}
// Held by a Mimic Eye's grab: a dodge no longer slips it (Tim's rule: mash out, not dodge out). Each attack or dodge press this frame is
// taken and counted into its `mimicMash` (mimic-eye.ts mimicGrabTick: each takes time off the hold, down to a floor). Called before the
// firm hold takes every other action (game.ts update). No on-screen text: the player just has to know it.
export function mimicGrabInput(game, input, now) {
  const p = game.player; if (!p?.heldFirm || !(now < (p.heldUntil || 0))) return false;
  const e = mimicById(game, p.heldBy); if (!e || e.dead || !e.mimicHolding) return false;
  let n = 0; if (input.consume?.("attack")) n++; if (input.consume?.("dodge")) n++;
  if (n) e.mimicMash = (Number(e.mimicMash) || 0) + n; return true;
}
// Its Echo, Mimicry (game.ts, after a tool use was accepted): now and then the tool of the other preset fires too, toward the same aim.
// Returns the shot pushed, or null (no Echo, on cooldown, the roll missed, no other preset tool, the shot cap reached).
export function mimicEchoTool(game, now, aim) {
  const save = game.save, p = game.player; if (!hasEcho(save, MIMIC_KIND) || !p || !(p.hp > 0)) return null;
  if (now < (p.echoMimicReadyAt || 0)) return null;
  const item = otherPresetTool(save), weapon = item ? rangedWeapon(item) : null; if (!weapon) return null;
  game.mimicEchoN = (Number(game.mimicEchoN) || 0) + 1; if (!mimicEchoRoll(save.seed, game.mimicEchoN)) return null;
  const L = game.projectiles; if (!Array.isArray(L) || L.length >= (game.area === "dungeon" ? 32 : 64)) return null;
  const d = aim && Number.isFinite(aim.x) && Number.isFinite(aim.y) && (aim.x || aim.y) ? aim : (save.lastAim || { x: 0, y: 1 }), m = Math.hypot(d.x, d.y) || 1;
  const own = weapon.speed > 0 && MIMIC_ECHO.paths.includes(weapon.path || "straight"), B = MIMIC_ECHO.bolt, magic = weapon.damageType === "magic";
  let bonus = 0; try { bonus = Number(game.toolBonus?.(magic ? "magic" : "melee", game.derivedStats?.())) || 0; } catch { bonus = 0; }
  const base = (Number(weapon.damage) || 1) + bonus, might = Number(game.toolMight?.()) || 1;
  const shot = {
    id: `mimic-echo-${game.mimicEchoN}-${now}`, x: p.x + .5 + d.x / m * .35, y: p.y + .45 + d.y / m * .35, dx: d.x / m, dy: d.y / m,
    speed: own ? weapon.speed : B.speed, life: own ? weapon.lifetime : B.life, damage: Math.max(1, Math.round(might * base * (weapon.share ?? 1) * MIMIC_ECHO.share)),
    damageType: weapon.damageType || "physical", path: own ? (weapon.path || "straight") : "straight", age: 0, turnAfter: own ? (weapon.turnAfter || weapon.lifetime / 2) : B.life,
    returning: false, hits: {}, blastRadius: own ? (weapon.radius || 0) : 0, glyphHost: null, pierce: 0, mimicEcho: true,
  };
  L.push(shot); p.echoMimicReadyAt = now + MIMIC_ECHO.cooldown * 1000; ensureMimicEyeState(save).mimicry++;
  (game.glyphVisuals ||= []).push({ kind: "burst", x: shot.x, y: shot.y, radius: .5, life: .25, max: .25 });
  return shot;
}
// defeatEnemy: its death. A held Wayfarer is let go; its form, copies and hazards go.
export function mimicSlain(game, e) {
  const p = game.player; if (p && p.heldBy === e.id) { p.heldUntil = 0; p.heldFirm = false; }
  if (e.mimicForm) leaveForm(e, null, true); clearMimicPools(e); e.mimicHolding = false; e.mimicCloak = 0; e.mimicCloakTo = 0; e.untargetable = false;
}
