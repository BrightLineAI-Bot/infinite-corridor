// The Machine Queen's hooks into the game (Tim, 2026-12-04): game.ts calls only these, each one line. Everything else lives in
// machine-queen.ts (her moves and the armour corrosion) and machine-thralls.ts (the thralls, the changes, the spawner, the escalation).
// The game's own helpers are handed over once (installQueenHooks, from game.ts), so this module never imports game.ts.
import { createCombatant } from "./combat.js?v=r1250-ac5597a0914d";
import { resetPackRuntime, MONSTER_PACK } from "./monster-pack.js?v=r1250-ac5597a0914d";
import { QUEEN, QUEEN_KIND, inQueenPool, tickCorrosion, corrosionStacks, corrosionArmorCut, corrosionTaken, ensureQueenState, clearQueenPools } from "./machine-queen.js?v=r1250-ac5597a0914d";
import { THRALL, tickThrall, tickQueenSection, resetThrallRuntime } from "./machine-thralls.js?v=r1250-ac5597a0914d";

let G = null, UNIQUE = null; // UNIQUE: the pack's unique kinds (never changed), gathered once // { ensureAI, markArrival, awardExperience, enemyDefeatNotice, footprintOpen, echoEvent, onConstellationKill }
export function installQueenHooks(kit) { G = kit; }
const ONE = Object.freeze({ armor: 1, taken: 1 });
// game.ts damageTakenScale: the share of the gear's damage reduction kept, and the extra damage taken (exactly 1 and 1 with no stacks).
export function queenDamageLayers(save) {
  if (!(corrosionStacks(save) >= 1)) return ONE;
  return { armor: 1 - corrosionArmorCut(save), taken: 1 + corrosionTaken(save) };
}
// The roaming world beast; else the Crown's own Queen (crown-finale-run.ts: her acid corrodes as anywhere; tickQueenSection still finds
// no world beast there, so no thrall is changed and her spawner never runs).
function queenOf(game) { if (game.area !== "overworld") return null; let arena = null; for (const e of game.enemies || []) { if (e.kind !== QUEEN_KIND) continue; if (e.worldBeast) return e; if (e.crownQueen && !arena) arena = e; } return arena; }
// Every frame: the corrosion (anywhere: it ebbs after you leave), then her section's changes and spawner.
export function queenSectionTick(game, dt) {
  if (!(dt > 0)) return;
  const q = queenOf(game), p = game.player, save = game.save;
  const inPool = !!(q && !q.dead && p && inQueenPool(q, p.x, p.y));
  if (inPool || corrosionStacks(save) > 0) { const r = tickCorrosion(save, inPool, dt); if (r === 1) game.message = QUEEN.text.corrode; else if (r === -1 && !game.message) game.message = QUEEN.text.cleaned; }
  if (!q) return;
  const key = `${game.rx},${game.ry}`, h = game._queenHost && game._queenHost.key === key ? game._queenHost : (game._queenHost = { key, seen: new Set(), seenReady: false, enemies: null, player: null, dt: 0, save, open: null, spawn: null, say: null });
  h.uniqueKinds ||= (UNIQUE ||= new Set(Object.values(MONSTER_PACK).filter((d) => d.unique).map((d) => d.id)));
  h.enemies = game.enemies; h.player = p; h.dt = dt; h.save = save;
  h.open ||= (x, y) => !!G?.footprintOpen?.(game.map, 32, x, y);
  h.spawn ||= (kind, x, y, id) => { const c = createCombatant(kind, x, y, false, []); c.id = id; c.aggro = true; game.scaleToRegion?.(c); G?.ensureAI?.(c); G?.markArrival?.(c); game.enemies.push(c); ensureQueenState(save).reinforcements++; return c; };
  h.say ||= (text) => { game.message = text; };
  const begun = tickQueenSection(h);
  if (begun > 0) ensureQueenState(save).thralls += begun;
}
// The enemy loop: a thrall's own frame (true: it is changing or in its class move, so its brain is skipped this frame).
export const queenFoeFrame = (e, w) => tickThrall(e, w);
// defeatEnemy: a reinforcement thrall's reward (THRALL.reward): a mark and a quarter of an ordinary kill's experience, whatever its tier.
export function queenReward(game, e) {
  const R = THRALL.reward, save = game.save; e.rewarded = true; save.currency = (Number(save.currency) || 0) + R.marks;
  const xp = Math.max(1, Math.round(10 * Math.max(1, Number(e.xpMultiplier) || 1) * R.xp)), oldHp = save.maxHp, oldSt = save.maxStamina, levels = G?.awardExperience?.(save, xp); game.hatchlingFeed?.(xp);
  if (levels) { game.player.hp = Math.min(save.maxHp, game.player.hp + save.maxHp - oldHp); game.player.stamina = Math.min(save.maxStamina, game.player.stamina + save.maxStamina - oldSt); game.player.maxStamina = save.maxStamina; }
  if (G?.enemyDefeatNotice) game.defeatNotice = G.enemyDefeatNotice(e, game.area);
  G?.echoEvent?.(game, "kill", game.lastUpdateNow || 0, { enemy: e }); G?.onConstellationKill?.(game);
  return xp;
}
// loadArea: her reinforcements come back as they were (bounded by the spawner's cap), and no thrall's class move resumes mid-way.
export function queenRestore(game, saved) {
  let n = 0; for (const e of game.enemies) if (e.thrallReinforce && !e.dead) n++;
  for (const s of saved || []) { if (!s?.thrallReinforce || s.dead || n >= THRALL.spawner.cap || game.enemies.some((e) => e.id === s.id)) continue;
    const r = { ...s, ai: { ...(s.ai || {}) } }; G?.ensureAI?.(r); resetPackRuntime(r); game.enemies.push(r); n++; }
  for (const e of game.enemies) if (e.thrall) resetThrallRuntime(e);
}
// defeatEnemy: her death. She lets go of the Wayfarer, her hazards go with her; nothing new changes (tickQueenSection sees her dead).
export function queenSlain(game, e) { const p = game.player; if (p && p.heldBy === e.id) { p.heldUntil = 0; p.heldFirm = false; } clearQueenPools(e); e.queenHide = 0; e.queenAir = 0; e.untargetable = false; }
