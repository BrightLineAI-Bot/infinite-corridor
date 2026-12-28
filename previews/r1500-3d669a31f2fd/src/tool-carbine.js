// The Carbine (tool-forms.ts CARBINE): the Spark Coil's upgraded form (items.ts CARBINE_RANK), a charged beam carbine; with the
// Shadow Clone's beam (CLONE_CARBINE) and the Continuous Assault lattice passive (CONTINUOUS_ASSAULT). Moved out of game.ts
// unchanged: every function takes the Game first and calls the Game's own methods through `game.` (tests and the Proving Ground
// replace some of them on the instance). The runtime stays on the Game (`game.carbine`, `game._cloneGlow`): no state here.
// game.ts keeps a method of the same name for each function (the hooks its rules call, and the names tests and renderers use).
import { CARBINE, CLONE_CARBINE, CONTINUOUS_ASSAULT, ROUNDS, toolRange, sharedShotCount, canFireRound, roundIronCost, spendRound, roundDamage, tagRound, carbineBase, carbineShare, carbinePierce, carbineRounds, carbineAffordedHold, carbineCharged, carbineFill, assaultCharged, cloneCarbineBoost, cloneCarbineRatio } from "./tool-forms.js?v=r1500-3d669a31f2fd";
import { rangedWeapon } from "./items.js?v=r1500-3d669a31f2fd";
import { ACTION_MOTION, stampAttackVisual, attackVisualDeadline, normalizeAttackVisual } from "./action-motion.js?v=r1500-3d669a31f2fd";
import { FIELD_PASSIVES, fieldOn } from "./lattice-fields.js?v=r1500-3d669a31f2fd";
import { chargedRelease } from "./hit-cast-passives.js?v=r1500-3d669a31f2fd"; // Rapid Reload
import { echoEvent } from "./echoes.js?v=r1500-3d669a31f2fd";
import { echoPlan } from "./glyphs.js?v=r1500-3d669a31f2fd";
import { SHADOW_CLONE, clonePosition } from "./late-spells.js?v=r1500-3d669a31f2fd";
import { unharmablePerson } from "./townsfolk.js?v=r1500-3d669a31f2fd"; // Tim (2026-11-20): no non-hostile person can be harmed
import { autoAimable, projectileDirection, awakenedFan, echoShotTimers, nextEffectId } from "./tool-kit.js?v=r1500-3d669a31f2fd";

// Runtime only, never saved: { charge: { held, action, dir } | null, traces: fixed slots of the afterglow (a trace also holds
// a charged beam's pending Continuous Assault volley), lances: Continuous Assault's fixed pool of strike effects }.
export function carbineState(game) {
  return (game.carbine ||= { charge: null, pending: { on: false, action: "", aim: false, x: 0, y: 0 }, traces: Array.from({ length: CARBINE.trace.max }, () => ({ shot: null, x0: 0, y0: 0, x1: 0, y1: 0, k: 0, life: 0, where: "", assault: 0 })),
    lances: Array.from({ length: CONTINUOUS_ASSAULT.maxLive }, () => ({ id: "", kind: "assault-lance", x: 0, y: 0, life: 0, radius: 0, pulse: 99, untilPulse: 0, damage: 0, pulseIndex: 0, hits: {}, delay: 0, glyphHost: null, damageType: "physical", track: "" })) });
}
// The Carbine raised (the simple-tool emitter visual with the carbine appearance), held `poseMs` so a charge restamps rarely.
export function carbinePose(game, now, d) {
  const v = stampAttackVisual(game.player, "emitter", CARBINE.poseMs, d); game.player.attackUntil = now + ACTION_MOTION.toolMs;
  if (!v) return; v.toolAppearance = { v: 1, kind: "carbine" }; game.player.actionVisualUntil = now + CARBINE.poseMs;
}
export function carbineAim(game, direction) { return game.shotAim(direction); } // AIM_RESOLVE: the lock, a fresh tap, then the given way
// A press: with a held button (`action`), the charge starts and the beam fires on release (tickCarbine); without one (auto
// attack), a tap beam fires at once. Refused while the last beam recovers, with no room for a shot, or with no round to fire.
// Reliable holds (Tim, 2026-11-25: "I can't just hit the button and hold it, then hit it and hold it"): a held press (with a
// button) that lands while the last beam recovers (`cadence`) is no longer dropped. It waits (`pending`, one fixed record) and
// its charge starts the moment the Carbine is ready if the button is still held; let go before then, it fires nothing (as a
// tap in the recovery always has). tickCarbine turns it into the charge through this same press, with every check.
export function carbinePress(game, now, direction, action = null) {
  const K = game.carbineState(); if (K.charge) return false;
  if (!(game.player.hp > 0)) return false;
  if (now < (game.player.attackReadyAt || 0)) { if (!action || !K.pending) return false; const q = K.pending, m = direction ? Math.hypot(direction.x, direction.y) : 0; q.on = true; q.action = action; q.aim = m > 1e-6; q.x = q.aim ? direction.x / m : 0; q.y = q.aim ? direction.y / m : 0; return false; }
  if (K.pending) K.pending.on = false;
  if (sharedShotCount(game.projectiles) >= (game.area === "dungeon" ? 32 : 64)) return false;
  const echoes = game.glyphLoadout("tool").count("echo"); if (!canFireRound(game.save, echoes)) { game.message = `${ROUNDS.messages.empty} (${roundIronCost(echoes)} a round).`; return false; }
  const d = game.carbineAim(direction); game.save.lastAim = d; game.player.meleeUntil = 0; game.player.meleeStrike = null;
  if (!action) return game.carbineFire(now, d, 0);
  K.charge = { held: 0, action, dir: { x: d.x, y: d.y }, clone: game.cloneCarbineEligible(now) ? 0 : null /* CLONE_CARBINE: the clone charges with her */ }; game.carbinePose(now, d); return true;
}
// The beam after a hold of `held` s (0: a tap). Takes its rounds, then fires as full a beam as they paid for. Its damage is
// carbineBase (CARBINE.base + CARBINE.bonus × toolBonus: items.ts TOOL_SCALING.carbine, Finesse; × armor's spell damage) × the tool's glyph damage × the charge.
// `cloneHeld`: the seconds the Shadow Clone charged with her (CLONE_CARBINE; null: it did not), a tap's 0 by default.
export function carbineFire(game, now, d, held, cloneHeld = held) {
  const C = CARBINE, weapon = rangedWeapon(game.save.equipment.secondary), glyphs = game.glyphLoadout("tool"), echoes = glyphs.count("echo"); if (!weapon?.carbine) return false;
  const want = carbineRounds(held), round = game.takeRound(echoes); if (!round) return false;
  let paid = 1; while (paid < want && spendRound(game.save, echoes)) paid++;
  if (paid < want) { held = carbineAffordedHold(held, paid); game.message = paid > 1 ? `Rounds ran short: a part charge (${paid} of ${want}).` : "Rounds ran short: the charge fires as a single beam."; }
  const cloneOut = game.cloneCarbineEligible(now), cloneCharge = cloneOut ? Math.min(Number(held) || 0, Number(cloneHeld) || 0) : null, boost = cloneCarbineBoost(cloneCharge); // CLONE_CARBINE: charging together strengthens both beams
  const derived = game.derivedStats(), reach = 1 + derived.attackReach, k = carbineFill(held), ag = game.armorBonus();
  const base = carbineBase(game.toolBonus(C.channel, derived), ag.spellDamage, game.magicBuffRemaining > 0), ox = game.player.x + .5 + d.x * .35, oy = game.player.y + .45 + d.y * .35;
  const shot = { id: `shot-${game.save.dropCounter}-${now}-carbine`, x: ox, y: oy, bx: ox, by: oy, dx: d.x, dy: d.y, speed: C.speed, life: toolRange("carbine") / C.speed /* 2026-11-14 (tool-forms.ts TOOL_RANGE): unlimited, to a wall, a foe or the map's edge (was C.range × reach) */, damage: Math.max(1, Math.round(Math.round(base) * glyphs.mods.damage * carbineShare(held) * boost)), damageType: weapon.damageType, path: "straight", age: 0, hits: {}, blastRadius: 0, glyphHost: "tool", pierce: carbinePierce(held) /* every foe in its line (CARBINE.pierce) */, carbine: true, charge: k, carbineCharged: carbineCharged(held) /* RANGED_OCCLUSION.pierce: a charged beam passes raised ground */ };
  if (round === "empowered") { shot.damage = Math.max(1, Math.round(shot.damage * roundDamage(round))); shot.empowered = true; } else tagRound(shot, round); // the Boss Forge's special rounds
  if (fieldOn(game.save, "charged-air") && game.spellRunning(now)) { const A = FIELD_PASSIVES["charged-air"]; shot.damage = Math.max(1, Math.round(shot.damage * (1 + A.damage))); shot.scale = A.scale; shot.grow = A.grow; } // release 515: Charged Air
  if (carbineCharged(held)) shot.rr = chargedRelease(game); // Rapid Reload: a charged beam (its fan and clone copies are the same release)
  game.projectiles.push(shot); const trace = game.carbineTrace(shot, k);
  game.player.attackReadyAt = now + C.cadence * 1000 * glyphs.mods.cooldown * (1 - ag.attackSpeed);
  game.carbinePose(now, d);
  if (cloneOut) game.cloneCarbineFire(shot, d, held, cloneCharge, glyphs.mods.pierce); // the clone's own beam (release 365; CLONE_CARBINE)
  const plan = echoPlan(glyphs); echoEvent(game, "shot", now, { shot });
  if (game.save.equipment.secondary?.awakened) awakenedFan(game.projectiles, shot); // awakened tool: a three-beam fan
  if (plan) echoShotTimers(game, shot, plan, now); // Echo glyphs: copies of the beam
  // Continuous Assault: set on this beam alone, after its copies were made, so only it calls a volley.
  if (fieldOn(game.save, CONTINUOUS_ASSAULT.key) && assaultCharged(held)) { shot.assault = true; trace.assault = shot.damage; }
  if (paid === want && carbineCharged(held)) game.message = k >= 1 ? C.messages.full : C.messages.release;
  return true;
}
// CLONE_CARBINE: the Shadow Clone can charge and fire with her (standing out: not while placed, not the Shadow Boxing echo).
export function cloneCarbineEligible(game, now = game.lastUpdateNow || 0) { return game.shadowCloneActive(now) && !game.shadowClone.charging && !game.shadowClone.boxing; }
// The clone's beam beside hers: from where it stands, of its own charge (`cloneHeld` s), at SHADOW_CLONE.share. Rides on her
// rounds; carries no glyph procs and calls no Continuous Assault volley (her beam's flag is set after its copies).
export function cloneCarbineFire(game, shot, d, held, cloneHeld, _glyphPierce) { // `_glyphPierce`: unused since every beam pierces all (CARBINE.pierce)
  const at = clonePosition(game.player, game.shadowClone), cd = game.cloneCarbineAim(at, d, shot), sx = at.x + .5 + cd.x * .35, sy = at.y + .45 + cd.y * .35;
  const q = { ...shot, id: `${shot.id}-shadow`, x: sx, y: sy, bx: sx, by: sy, dx: cd.x, dy: cd.y, hits: {}, damage: Math.max(1, Math.round(shot.damage * SHADOW_CLONE.share * cloneCarbineRatio(held, cloneHeld))), glyphHost: null, shadow: true,
    pierce: carbinePierce(cloneHeld), charge: carbineFill(cloneHeld), carbineCharged: carbineCharged(cloneHeld), launchAt: [at.x, at.y] /* Close View occlusion: from the clone's own ground (shotOccluded) */ };
  game.projectiles.push(q); return q;
}
// Where the clone's beam goes (CLONE_CARBINE): at her foe (the lock, else the foe her beam is aimed down) when the clone can see
// it; else the nearest foe the clone can see within CLONE_CARBINE.cone of her aim and the Carbine's reach; else along her aim.
export function cloneCarbineAim(game, at, d, shot) {
  const lock = game.lockedTarget(), live = (e) => !!e && autoAimable(e);
  const foe = live(lock) && !lock.hidden ? lock : game.shotSightFoe(shot);
  if (foe && game.sightFrom(foe, at, true)) return projectileDirection(foe.x - at.x, foe.y - at.y, game.player.facing);
  const reach = CARBINE.range * (1 + game.derivedStats().attackReach); let best = null, bd = Infinity;
  for (const e of game.enemies) { if (!live(e)) continue; const ex = e.x - at.x, ey = e.y - at.y, m = Math.hypot(ex, ey); if (!(m > 1e-6) || m > reach || m >= bd || (ex * d.x + ey * d.y) / m < CLONE_CARBINE.cone || !game.sightFrom(e, at, true)) continue; best = e; bd = m; }
  return best ? projectileDirection(best.x - at.x, best.y - at.y, game.player.facing) : { x: d.x, y: d.y };
}
// The clone's charge glow for drawing (tool-forms.ts drawCarbine, close-view.ts): its muzzle (x, y), its centre (cx, cy), its aim
// (ax, ay) and fill k; null when it is not charging. One scratch object, no allocation.
export function cloneCarbineGlow(game, now = game.lastUpdateNow || 0) {
  const c = game.carbine?.charge; if (!c || c.clone == null || !carbineCharged(c.clone) || !game.cloneCarbineEligible(now)) return null;
  const G = (game._cloneGlow ||= { x: 0, y: 0, cx: 0, cy: 0, ax: 0, ay: 0, k: 0 }), P = game.player, sc = game.shadowClone;
  G.cx = P.x + (Number(sc.ox) || 0) + .5; G.cy = P.y + (Number(sc.oy) || 0) + .45; G.ax = c.dir.x; G.ay = c.dir.y;
  const e = game.lockedTarget(); if (e && !e.untargetable && !e.hidden) { const dx = e.x + .5 - G.cx, dy = e.y + .45 - G.cy, m = Math.hypot(dx, dy); if (m > 1e-6) { G.ax = dx / m; G.ay = dy / m; } }
  G.x = G.cx + G.ax * CLONE_CARBINE.muzzle; G.y = G.cy + G.ay * CLONE_CARBINE.muzzle; G.k = carbineFill(c.clone); return G;
}
// The afterglow follows a beam while it flies and fades once it ends (fixed slots: a free one, else the oldest is reused).
export function carbineTrace(game, shot, k) {
  const T = game.carbineState().traces; let slot = T[0]; for (const q of T) { if (q.life <= 0) { slot = q; break; } if (q.life < slot.life) slot = q; }
  slot.shot = shot; slot.x0 = shot.bx; slot.y0 = shot.by; slot.x1 = shot.x; slot.y1 = shot.y; slot.k = k; slot.life = CARBINE.trace.life; slot.where = game.orreryWhere(); slot.assault = 0;
  return slot;
}
// Continuous Assault: the nearest foe a laser may take, within CONTINUOUS_ASSAULT.seek of (x, y). No allocation.
export function assaultFoe(game, x, y) {
  let best = null, bd = CONTINUOUS_ASSAULT.seek;
  for (const e of game.enemies) { if (e.dead || e.untargetable || unharmablePerson(e) || e.ambient || e.passiveBehavior || !(e.hp > 0)) continue; const d = Math.hypot(e.x + .5 - x, e.y + .45 - y); if (d <= bd) { bd = d; best = e; } }
  return best;
}
// A charged beam struck its first foe (the projectile hit hook): the volley comes down on it.
export function assaultHit(game, shot, e) {
  const T = game.carbine?.traces; if (!T || !shot?.assault || e?.kind === "npc") return 0;
  for (const q of T) if (q.shot === shot && q.assault > 0) { const damage = q.assault; q.assault = 0; shot.assault = false; return game.assaultVolley(e.x + .5, e.y + .45, e, damage); }
  return 0;
}
// Calls up to CONTINUOUS_ASSAULT.count lasers on `foe` (or the foe nearest (x, y), else that point) from the fixed pool:
// Hammerfall's pattern, an effect with a delay and then one blow (updateEffects). A pool slot is free once it has left the
// effects list; at most `maxLive` lasers are ever live. Returns how many came.
export function assaultVolley(game, x, y, foe, damage) {
  const A = CONTINUOUS_ASSAULT, K = game.carbineState(); foe ||= game.assaultFoe(x, y); if (foe) { x = foe.x + .5; y = foe.y + .45; }
  if (!Number.isFinite(x) || !Number.isFinite(y) || !(damage > 0)) return 0;
  let live = 0; for (const fx of game.effects) if (fx.kind === "assault-lance" && fx.life > 0) live++;
  let n = 0;
  for (const L of K.lances) {
    if (n >= A.count || live >= A.maxLive) break;
    if (game.effects.includes(L)) continue;
    for (const key in L.hits) delete L.hits[key];
    L.id = nextEffectId(game.save, "lance"); L.x = x; L.y = y; L.delay = A.lead + A.gap * n; L.life = A.life; L.radius = A.radius;
    L.pulse = 99; L.untilPulse = 0; L.pulseIndex = 0; L.damage = Math.max(1, Math.round(damage * A.share)); L.track = foe ? foe.id : "";
    game.effects.push(L); n++; live++;
  }
  return n;
}
// A frame: the charge grows while its button is held and fires on release; the afterglow follows its beam, then fades; a beam
// that ended without striking calls its volley where it ended; and every waiting laser tracks its foe.
export function tickCarbine(game, dt, now, held) {
  const K = game.carbine, C = CARBINE; if (!K) return;
  let where = null; for (const q of K.traces) { if (q.life <= 0) continue; where ??= game.orreryWhere(); if (q.where !== where) { q.life = 0; q.shot = null; q.assault = 0; continue; } if (q.shot && !q.shot.dead && game.projectiles.includes(q.shot)) { q.x1 = q.shot.x; q.y1 = q.shot.y; } else { q.shot = null; q.life = Math.max(0, q.life - dt); if (q.assault > 0) { const damage = q.assault; q.assault = 0; game.assaultVolley(q.x1, q.y1, null, damage); } } }
  { const A = CONTINUOUS_ASSAULT; for (const L of game.effects) { if (L.kind !== "assault-lance" || !(L.delay > 0) || !L.track) continue; // tracking (no allocation)
    let foe = null; for (const e of game.enemies) if (e.id === L.track) { foe = e; break; }
    if (!foe || foe.dead || !(foe.hp > 0)) { foe = game.assaultFoe(L.x, L.y); L.track = foe ? foe.id : ""; if (!foe) continue; }
    const dx = foe.x + .5 - L.x, dy = foe.y + .45 - L.y, m = Math.hypot(dx, dy), step = A.track * dt; if (m <= step) { L.x = foe.x + .5; L.y = foe.y + .45; } else if (m > 0) { L.x += dx / m * step; L.y += dy / m * step; } } }
  const q = K.pending; if (q?.on) { // a held press waiting out the recovery (carbinePress)
    if (!held || !game.carbineOn() || !(game.player.hp > 0) || now < (game.player.stunnedUntil || 0)) q.on = false;
    else if (now >= (game.player.attackReadyAt || 0)) { q.on = false; const d = q.aim ? { x: q.x, y: q.y } : null; if (game.carbinePress(now, d, q.action)) game.cancelConsumeVisual('tool'); }
  }
  const c = K.charge; if (!c) return;
  if (!game.carbineOn() || !(game.player.hp > 0) || now < (game.player.stunnedUntil || 0)) { K.charge = null; return; } // put away, fallen or knocked down: the charge is lost
  { const aim = game.lockedDirection() || game.save.lastAim, m = aim ? Math.hypot(aim.x, aim.y) : 0; if (m > 1e-3) { c.dir.x = aim.x / m; c.dir.y = aim.y / m; } } // the muzzle follows the lock, else the aim
  if (!game.cloneCarbineEligible(now)) c.clone = null; // CLONE_CARBINE: the clone ended (or was stepped into): its charge is gone
  if (held) { const was = c.held; c.held = Math.min(c.held + (c.held < C.charge.grace ? dt : dt / game.chargeQuicken(C.charge.full - C.charge.grace)), C.charge.full + C.charge.grace); /* Gathered Breath: past the grace */ if (game.cloneCarbineEligible(now)) c.clone = Math.min(c.held, (c.clone ?? 0) + (c.held - was)); /* the clone charges with her, from when it stood out */ if (attackVisualDeadline(game.player, normalizeAttackVisual(game.player.attackVisual)) - now < C.charge.restampMs) game.carbinePose(now, c.dir); return; } // past full adds nothing: the cap
  K.charge = null; const auto = game.lockedDirection() || game.rangedAimWithin(C.range * (1 + game.derivedStats().attackReach), true); // VERTICAL_SEPARATION: the Carbine takes aim far below
  game.carbineFire(now, auto ? projectileDirection(auto.x, auto.y, game.player.facing) : { x: c.dir.x, y: c.dir.y }, c.held, c.clone);
}
