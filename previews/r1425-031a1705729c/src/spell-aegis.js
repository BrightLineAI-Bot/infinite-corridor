// Spells leave game.ts (part 2; Tim, 2026-12-05: a behaviour-identical split). Power Aegis's runtime (hit-cast-passives.ts
// POWER_AEGIS holds its numbers): a blow, shot or bolt parried in the live window (parryBlow, aegisGrab, parryWard,
// packBoltSpent), sent back (shotOwner, reflectTarget, reflectDamage, turnShot, aegisReflect, reflectBlow) and the perfect parry
// itself (perfectParry); and the brawler spells' runtime (brawler-spells.ts holds their numbers): Shadow Boxing's step to its
// foe (shadowBoxStep), Imbue Weapon's magic damage on each melee hit (imbueBonus), where a brawler spell goes (brawlerAim) and
// its effect (brawlerEffect). Each function takes the Game first and calls every Game method through `game.` (tests and the
// Proving Ground replace some on the instance); game.ts keeps a one-line delegating method of the same name for each. This
// module never imports game.ts and holds no state: the per-frame parry state stays on the Game under the same names
// (`_parryHit`, `_parryBack`, `_parryFoe`, `_parryShot`, `_parryBolt`, `_parryCarried`, `_reflectFoe`, `_reflecting`,
// `aegisUntil`, `aegisPerfectUntil`, `powerAegisUntil`, `imbueUntil`, ...), reset by game.ts update as before.
import { relicSpellScale, relicSpellDuration } from "./relic-armor.js?v=r1425-031a1705729c"; // relic armour (2026-12-24): spells only
import { AIM_MARK, projectileDirection } from "./tool-kit.js?v=r1425-031a1705729c";
import { BRAWLER, imbueAmount, markShadowTrail } from "./brawler-spells.js?v=r1425-031a1705729c";
import { POWER_AEGIS, powerAegisOn } from "./hit-cast-passives.js?v=r1425-031a1705729c";
import { ATTACK_MODULES, staggerClass } from "./monster-pack.js?v=r1425-031a1705729c";
import { unharmablePerson } from "./townsfolk.js?v=r1425-031a1705729c";
import { moonbeamCounterOpen } from "./moonbeam.js?v=r1425-031a1705729c";
import { riposteOpen } from "./rampart-staff.js?v=r1425-031a1705729c"; // the Rampart Staff's Riposte (2026-12-18): a perfect guard without the reflect
import { gourdPerfectOpen } from "./benders-gourd.js?v=r1425-031a1705729c"; // the Bender's Gourd's ward: a perfect parry without the reflect (2026-12-08)

// Power Aegis (parryBlow): how a blow reached the Wayfarer. A creature's own blow (the parry may stagger it), and a pack
// creature's blow (that, and it may be one of its moving bolts, sent back as a shot). game.ts imports both for its damage paths.
export const PARRY_STRIKE = 1, PARRY_PACK = 3;
// Tim, 2026-11-19: "reflected damage can count as your own hit". The `src` a direct reflect (reflectBlow) hands landHit: a hit of
// the Wayfarer's, but not melee, not a tool shot and no charged release (hit-cast-passives.ts passiveHit reads `aegisReflected`).
const REFLECT_HIT = Object.freeze({ aegisReflected: true });

export function shadowBoxStep(game, reach, now = game.lastUpdateNow || 0) {
  const B = BRAWLER["shadow-boxing"], p = game.player, w = game.glyphWorld(now), t = game.reachLock(), foe = t && !t.untargetable && !t.hidden ? t : game.meleeTargetWithin(reach + B.stick)?.e;
  if (!foe) return false;
  const gap = () => Math.hypot(foe.x - p.x, foe.y - p.y), stop = Math.max(.8, reach * .7);
  if (gap() <= reach * .9 || gap() > reach + B.stick + 1) return false;
  const x0 = p.x, y0 = p.y; // presentation only: the carry's after-images (markShadowTrail) start here
  for (let i = 0; i < 40 && gap() > stop; i++) { const d = projectileDirection(foe.x - p.x, foe.y - p.y, p.facing), nx = p.x + d.x * .25, ny = p.y + d.y * .25; if (!w.canStand(nx, ny) || !game.moveGuardedCombatStep(nx, ny)) break; }
  p.meleeAim = projectileDirection(foe.x - p.x, foe.y - p.y, p.facing); game.aimMark = { id: foe.id, until: now + AIM_MARK.ms };
  markShadowTrail(game, x0, y0, now); // the Great Sweep's carry, the fists' later steps and the airborne carries: drawn crossing (writes no gameplay state)
  return true;
}
// Imbue Weapon (brawler-spells.ts IMBUE): the magic damage each melee hit adds while it runs, else 0. Focus alone (with the
// magic bonus once Focus is in), the Imbue spell's own glyph damage mod and the spell-damage multipliers (armor glyphs,
// meals, pages, the empowered robot); no melee multiplier touches it.
export function imbueBonus(game, now = game.lastUpdateNow || 0) {
  if (!(now < (game.imbueUntil || 0))) return 0;
  const n = imbueAmount(game.save.stats?.Focus, game.derivedStats().magicBonus) * game.glyphLoadout("spell", "imbue-weapon").mods.damage * (1 + game.armorBonus().spellDamage) * relicSpellScale(game.save);
  return Number.isFinite(n) && n > 0 ? n : 0;
}
// Where a brawler spell goes: the swing's own aim (the lock, else auto aim within `reach`, else the way you face). Returns
// { d: unit direction, foe }.
export function brawlerAim(game, reach) {
  const t = game.reachLock(), locked = t && !t.untargetable && !t.hidden ? t : null, pick = locked ? null : game.meleeTargetWithin(reach), foe = locked || pick?.e || null;
  const d = foe ? projectileDirection(foe.x - game.player.x, foe.y - game.player.y, game.player.facing) : projectileDirection(game.save.lastAim?.x || 0, game.save.lastAim?.y || 0, game.player.facing);
  if (foe) game.aimMark = { id: foe.id, until: (game.lastUpdateNow || 0) + AIM_MARK.ms };
  return { d, foe };
}
export function brawlerEffect(game, spell, x, y, damage, extra = {}) {
  const fx = { id: `spell-${(game.save.effectCounter = (game.save.effectCounter || 0) + 1)}`, kind: spell.id, brawler: true, x, y, life: spell.lifetime * relicSpellDuration(game.save) /* relic-armor.ts: the Timemaster's Garb */, radius: spell.radius, pulse: spell.pulse, dot: spell.lifetime > spell.pulse * 2 /* a lingering field (three pulses or more): the Garb's damage-over-time share */, untilPulse: 0, damage: Math.max(1, Math.round(damage)), pulseIndex: 0, hits: {}, glyphHost: "spell", glyphSpell: spell.id, ...extra };
  game.effects.push(fx); return fx;
}
// Power Aegis (hit-cast-passives.ts POWER_AEGIS): every damage path a foe's blow, shot or blast reports here once its damage
// is taken (the Aegis turns it aside at the end of the frame). `foe`: the creature behind it (null: none known); `carried`: the
// damage the blow carried; `shot`: the game projectile that struck (turned round here, in place), else null; `attack`: the
// move's id where the path knows it; `how`: PARRY_STRIKE (a creature's own blow: the parry may stagger it), PARRY_PACK (that,
// and it may be one of its moving bolts), 0 (a shot or a blast: no stagger). Returns whether the blow is parried: inside the
// live window and never a command grab (aegisGrab). The first parried blow of a frame is the one that goes back; the window
// closes at the end of that frame (one parry a cast). Allocates nothing; reflected damage never parries (`_reflecting`).
export function parryBlow(game, foe, now = game.lastUpdateNow || 0, carried = 0, shot = null, attack = null, how = 0) {
  if (foe && typeof foe === "object" && foe.kind === "gateRevenant" && now < (game.aegisUntil || 0)) foe.aegisTurned = true; // progression Phase 8: Power Aegis's quest (a Revenant's blow turned)
  if (game._reflecting) return false;
  const body = foe && typeof foe === "object" ? foe : null;
  if (!(now < (game.aegisPerfectUntil || 0)) || !(now < (game.aegisUntil || 0))) { // not the Aegis's window: the Bender's Gourd's ward may parry it (no reflect)
    const moonSource = body || (shot ? game.shotOwner(shot) : null);
    if (moonbeamCounterOpen(game, now, true) && !game.aegisGrab(moonSource, attack, now)) { game._parryHit = true; game._moonbeamParry = true; if (moonSource && !game._parryFoe) game._parryFoe = moonSource; return true; }
    if (riposteOpen(game) && !game.aegisGrab(body, attack, now)) { game._parryHit = true; game._rampartParry = true; if (body && how & PARRY_STRIKE && !game._parryFoe) game._parryFoe = body; return true; } // rampart-staff.ts: the Ironwood Guard's Riposte window (a parried shot is swallowed, never turned)
    if (!gourdPerfectOpen(game, now) || game.aegisGrab(body, attack, now)) return false;
    game._parryHit = true; game._gourdParry = true;
    if (body && how & PARRY_STRIKE && !game._parryFoe) game._parryFoe = body; // the stagger (benders-gourd.ts gourdPerfectParry)
    return true; // a parried shot is swallowed: it is spent as it struck, never turned
  }
  if (game.aegisGrab(body, attack, now)) return false; // a command grab goes through; the Aegis blocks its damage as always
  game._parryHit = true;
  if (body && how & PARRY_STRIKE && !game._parryFoe) game._parryFoe = body; // the stagger (perfectParry)
  if (game._parryBack) return true; // only the first goes back
  game._parryBack = true; game._reflectFoe = body; game._parryCarried = Math.max(0, Number(carried) || 0);
  game._parryShot = !!shot && game.turnShot(shot, now);
  game._parryBolt = !shot && (how & PARRY_PACK) === PARRY_PACK && game.packBoltSpent();
  return true;
}
// Command grabs are never parried (POWER_AEGIS.grabs, any ATTACK_MODULES move tagged "grab", the Stalker's ape arm, the sea's
// biting draggers, and any blow from the creature holding the Wayfarer).
export function aegisGrab(game, foe, attack, now) {
  const P = POWER_AEGIS, id = attack || foe?.pack?.attack || null, p = game.player;
  if (id && (P.grabs.includes(id) || !!ATTACK_MODULES[id]?.tags?.includes("grab"))) return true;
  if (!foe) return false;
  if (foe.stalkAct && P.stalkerGrabs.includes(foe.stalkAct.kind)) return true;
  if (foe.seaKind && P.seaGrabs.includes(foe.seaKind)) return true;
  return foe.id != null && p.heldBy === foe.id && now < (p.heldUntil || 0);
}
// A parried blow's riders (burn, poison, bleed, confusion, slow, stun, curses, the frenzy) are not laid (packWorld reads this).
export function parryWard(game) { return game._parryHit === true; }
// A creature's moving bolt (an orb, a dart, debris) that struck this frame: spent (life 0) and still beside the Wayfarer.
export function packBoltSpent(game) {
  const p = game.player;
  for (const f of game.packEffects || []) if (!(f.life > 0) && (Number(f.vx) || Number(f.vy)) && Math.hypot(f.x - p.x, f.y - p.y) <= 2) return true;
  return false;
}
// Who loosed a game projectile: its owner mark, else the creature whose id begins its own.
export function shotOwner(game, q) {
  const id = q?.visualOwnerId || q?.ownerId; if (id) { for (const e of game.enemies) if (e.id === id) return e; return null; }
  const s = typeof q?.id === "string" ? q.id : "";
  let best = null; for (const e of game.enemies) { const k = typeof e.id === "string" ? e.id.length : 0; if (k && s.length > k && s.charCodeAt(k) === 58 && s.startsWith(e.id) && (!best || k > best.id.length)) best = e; }
  return best;
}
// Where a reflect goes: `foe` while it can be struck, else the nearest foe that can within POWER_AEGIS.seek tiles of (x, y).
export function reflectTarget(game, foe, x, y) {
  const ok = (e) => e && !e.dead && e.hp > 0 && !unharmablePerson(e) && !e.untargetable && !e.illusion && !e.astralAllyOf;
  if (ok(foe) && game.enemies.includes(foe)) return foe;
  let best = null, bd = POWER_AEGIS.seek;
  for (const e of game.enemies) { if (!ok(e) || e.ambient || e.passiveBehavior) continue; /* never a creature at peace */ const d = Math.hypot(e.x + .5 - x, e.y + .45 - y); if (d <= bd) { bd = d; best = e; } }
  return best;
}
// A reflect's damage on `e`: a boss-class foe (staggerClass "boss": bosses, world beasts, room beasts) takes at most bossCap of
// its maximum health from one.
export function reflectDamage(game, e, n) { const P = POWER_AEGIS; n = Number(n) || 0; return staggerClass(e) === "boss" ? Math.min(n, Math.max(1, Math.round((Number(e.maxHp) || 0) * P.bossCap))) : n; }
// A parried game projectile turns round where it struck: friendly, gold, faster, homing on whoever loosed it (else the nearest
// foe), carrying POWER_AEGIS.reflect of its damage. It is the Wayfarer's own shot (Tim, 2026-11-19: "reflected damage can count
// as your own hit"): the projectile hit path gives it the frenzy blow, on-hit Echoes and passives and kill credit as any of hers,
// but no glyphs (no tool, spell or weapon loosed it), no charged release, and its damage is the reflect's alone (`aegisReflected`).
export function turnShot(game, q, now) {
  const P = POWER_AEGIS, to = game.reflectTarget(game.shotOwner(q), q.x, q.y);
  let dx = -(Number(q.dx) || 0), dy = -(Number(q.dy) || 0); if (to) { dx = to.x + .5 - q.x; dy = to.y + .45 - q.y; }
  const m = Math.hypot(dx, dy) || 1;
  Object.assign(q, { dead: false, impact: null, hostile: false, aegisReflected: true, aegisAt: now, minor: false, glyphHost: null, rr: 0, echo: false, shard: false, dx: dx / m, dy: dy / m, speed: (Number(q.speed) || 4) * P.shotSpeed, life: P.shotLife, age: 0,
    damage: Math.max(1, Math.round((Number(q.damage) || 1) * P.reflect)), pierce: 0, path: "straight", homingTurnRate: 0, splitAfter: null, jumpable: false, seekId: to ? to.id : null, seekTurn: P.shotTurn });
  if (q.hits && typeof q.hits === "object") { for (const k in q.hits) delete q.hits[k]; } else q.hits = {};
  return true;
}
// The parried blow goes back (end of the frame, once every creature has moved): a shot already turned; a creature's bolt is
// sent back from the Wayfarer as a shot; anything else lands on its maker (reflectBlow).
export function aegisReflect(game, now) {
  const P = POWER_AEGIS, n = game._parryCarried * P.reflect;
  if (game._parryShot || !(n > 0)) return 0;
  if (game._parryBolt) { const p = game.player, cap = game.area === "dungeon" ? 32 : 64, x = p.x + .5, y = p.y + .45, to = game.reflectTarget(game._reflectFoe, x, y);
    if (to && game.projectiles.length < cap) { const dx = to.x + .5 - x, dy = to.y + .45 - y, m = Math.hypot(dx, dy) || 1;
      game.projectiles.push({ id: `aegis-bolt-${Math.round(now)}`, x: x + dx / m * .5, y: y + dy / m * .5, dx: dx / m, dy: dy / m, speed: P.boltSpeed, life: P.shotLife, age: 0, damage: Math.max(1, Math.round(n)), hostile: false, aegisReflected: true, aegisAt: now, path: "straight", hits: {}, seekId: to.id, seekTurn: P.shotTurn });
      return n; } }
  return game.reflectBlow(game._reflectFoe, n, now);
}
// Direct reflected damage on the creature that made the blow, with a gold flash on it (brawler-spells.ts drawPowerAegis). It is
// the Wayfarer's own hit (landHit with REFLECT_HIT: on-hit Echoes and passives, the frenzy blow, kill credit); `_reflecting` holds
// throughout, so nothing it sets off parries.
export function reflectBlow(game, foe, n, now = game.lastUpdateNow || 0) {
  if (!foe || foe.dead || !(foe.hp > 0) || unharmablePerson(foe) || foe.untargetable || foe.illusion || foe.astralAllyOf || !game.enemies.includes(foe)) return 0;
  const d = Math.max(1, Math.round(game.reflectDamage(foe, n))), before = foe.hp;
  game._reflecting = true;
  try {
    foe.hp -= d; foe.hitFlash = .18; foe.aggro = true; foe.hitStun = Math.max(Number(foe.hitStun) || 0, staggerClass(foe) ? .1 : .18); // as a shot's hit; the stagger governor bounds it
    const actual = Math.max(0, before - Math.max(0, foe.hp));
    game.astralPlayerHit(foe, actual);
    if (foe.hp <= 0 && !foe.dead) { foe.dead = true; game.defeatEnemy(foe); } // kill credit, as a shot's (updateProjectiles onDefeat)
    game.frenzyBlow(foe); game.landHit(foe, actual, now, REFLECT_HIT); // the Wayfarer's own hit (Tim, 2026-11-19), in the order a shot's lands
  } finally { game._reflecting = false; }
  game.reflectFlashAt = now; game.reflectFlashX = foe.x; game.reflectFlashY = foe.y;
  return d;
}
// A perfect parry: the window closes (one a cast), the Aegis is ready again, part of an Essence Walk price comes back, the
// empowerment starts, a foe that struck from within `reach` tiles staggers (bosses, world beasts and elites `bossShare`), and the
// parried blow goes back (aegisReflect).
export function perfectParry(game, now = game.lastUpdateNow || 0, foe = null) {
  const P = POWER_AEGIS, p = game.player;
  game.aegisPerfectUntil = 0;
  if (!powerAegisOn(game.save)) return false;
  const cds = (game.save.magicSkills ||= {}).cooldowns ||= {}; cds["spell:aegis"] = 0; game.aegisLockUntil = 0;
  if (game.aegisPaid > 0 && p.hp > 0) p.stamina = Math.min(Number(game.save.maxStamina) || Number(p.stamina) || 0, (Number(p.stamina) || 0) + game.aegisPaid * P.staminaShare);
  game.aegisPaid = 0;
  game.powerAegisUntil = now + P.buffMs; game.parryFlashAt = now; game.parryCue = true; // main.ts plays the cue (NOTICE_SOUNDS.parry)
  let staggered = false;
  if (foe && !foe.dead && !unharmablePerson(foe) && !foe.staggerImmune && !foe.untargetable && game.enemies.includes(foe) && Math.hypot(foe.x - p.x, foe.y - p.y) <= P.reach) {
    foe.hitStun = Math.max(Number(foe.hitStun) || 0, staggerClass(foe) ? P.stun * P.bossShare : P.stun); foe.hitFlash = Math.max(Number(foe.hitFlash) || 0, .18); staggered = true; // the stagger governor (monster-pack.ts) still bounds it
  }
  game.hitStopConnect(now, "parry", staggered ? [foe] : []); // hitstop-actors.ts: the Wayfarer and the foe she parried pause
  const back = game.aegisReflect(now) > 0 || game._parryShot;
  game.message = `Perfect! The Aegis parries${back ? " and sends it back" : ""}${staggered ? "; your foe reels" : ""}. Power Aegis: ${P.buffMs / 1000} s.`;
  return true;
}
