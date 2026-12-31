// The Carbine (tool-forms.ts CARBINE): the Spark Coil's upgraded form (items.ts CARBINE_RANK), a charged beam carbine; with the
// Shadow Clone's beam (CLONE_CARBINE) and the Continuous Assault lattice passive (CONTINUOUS_ASSAULT). Moved out of game.ts
// unchanged: every function takes the Game first and calls the Game's own methods through `game.` (tests and the Proving Ground
// replace some of them on the instance). The runtime stays on the Game (`game.carbine`, `game._cloneGlow`): no state here.
// game.ts keeps a method of the same name for each function (the hooks its rules call, and the names tests and renderers use).
import { KILL_SHOT, killShotFill, killShotHeld } from "./tool-forms.js?v=r1549-bc419893ea2f"; // the Kill Shot: the tier past the full charge
import { staggerClass, worldBossPaced } from "./monster-pack.js?v=r1549-bc419893ea2f";
import { wayfarerDamage } from "./combat.js?v=r1549-bc419893ea2f";
import { BOSS_KIT } from "./boss-kit.js?v=r1549-bc419893ea2f"; import { HOOP } from "./hoopwarden.js?v=r1549-bc419893ea2f"; import { WALL } from "./wallwright.js?v=r1549-bc419893ea2f"; import { HITCH } from "./hitchcrown.js?v=r1549-bc419893ea2f"; import { CALCINE, CALCINE_IDS } from "./calcine.js?v=r1549-bc419893ea2f"; import { GLOOM_FINALE } from "./haunts.js?v=r1549-bc419893ea2f"; import { STALKER } from "./stalker.js?v=r1549-bc419893ea2f"; import { ensureFarArray, summonThresholds } from "./far-array.js?v=r1549-bc419893ea2f"; // the phase gates a Kill Shot never skips (killShotGate)
import { CARBINE, CLONE_CARBINE, CONTINUOUS_ASSAULT, ROUNDS, toolRange, sharedShotCount, canFireRound, roundIronCost, spendRound, roundDamage, tagRound, carbineBase, carbineShare, carbinePierce, carbineRounds, carbineAffordedHold, carbineCharged, carbineFill, assaultCharged, cloneCarbineBoost, cloneCarbineRatio } from "./tool-forms.js?v=r1549-bc419893ea2f";
import { rangedWeapon } from "./items.js?v=r1549-bc419893ea2f";
import { ACTION_MOTION, stampAttackVisual, attackVisualDeadline, normalizeAttackVisual } from "./action-motion.js?v=r1549-bc419893ea2f";
import { FIELD_PASSIVES, fieldOn } from "./lattice-fields.js?v=r1549-bc419893ea2f";
import { chargedRelease } from "./hit-cast-passives.js?v=r1549-bc419893ea2f"; // Rapid Reload
import { echoEvent } from "./echoes.js?v=r1549-bc419893ea2f";
import { echoPlan } from "./glyphs.js?v=r1549-bc419893ea2f";
import { SHADOW_CLONE, clonePosition } from "./late-spells.js?v=r1549-bc419893ea2f";
import { unharmablePerson } from "./townsfolk.js?v=r1549-bc419893ea2f"; // Tim (2026-11-20): no non-hostile person can be harmed
import { autoAimable, projectileDirection, awakenedFan, echoShotTimers, nextEffectId } from "./tool-kit.js?v=r1549-bc419893ea2f";

// Runtime only, never saved: { charge: { held, action, dir } | null, traces: fixed slots of the afterglow (a trace also holds
// a charged beam's pending Continuous Assault volley), lances: Continuous Assault's fixed pool of strike effects }.
export function carbineState(game) {
  return (game.carbine ||= { charge: null, pending: { on: false, action: "", aim: false, x: 0, y: 0 }, traces: Array.from({ length: CARBINE.trace.max }, () => ({ shot: null, x0: 0, y0: 0, x1: 0, y1: 0, k: 0, life: 0, where: "", assault: 0 })),
    lances: Array.from({ length: CONTINUOUS_ASSAULT.maxLive }, () => ({ id: "", kind: "assault-lance", x: 0, y: 0, life: 0, radius: 0, pulse: 99, untilPulse: 0, damage: 0, pulseIndex: 0, hits: {}, delay: 0, glyphHost: null, damageType: "physical", track: "" })),
    kill: killShotRecord() });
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
  K.charge = { held: 0, long: 0 /* KILL_SHOT: real seconds held, past the full charge too */, action, dir: { x: d.x, y: d.y }, clone: game.cloneCarbineEligible(now) ? 0 : null /* CLONE_CARBINE: the clone charges with her */ }; game.carbinePose(now, d); return true;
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
  tickKillShot(game, dt); // the Kill Shot's beam, scorch, flash and impacts fade (fixed records)
  const c = K.charge; if (!c) { if (K.kill) K.kill.sight.on = false; return; }
  if (!game.carbineOn() || !(game.player.hp > 0) || now < (game.player.stunnedUntil || 0)) { K.charge = null; if (K.kill) K.kill.sight.on = false; return; } // put away, fallen or knocked down: the charge is lost
  { const aim = game.lockedDirection() || game.save.lastAim, m = aim ? Math.hypot(aim.x, aim.y) : 0; if (m > 1e-3) { c.dir.x = aim.x / m; c.dir.y = aim.y / m; } } // the muzzle follows the lock, else the aim
  if (!game.cloneCarbineEligible(now)) c.clone = null; // CLONE_CARBINE: the clone ended (or was stepped into): its charge is gone
  if (held) { c.long = Math.min((Number(c.long) || 0) + dt, KILL_SHOT.hold + 1); killShotSight(game, c, dt, now); /* KILL_SHOT: the sight past the full charge */ const was = c.held; c.held = Math.min(c.held + (c.held < C.charge.grace ? dt : dt / game.chargeQuicken(C.charge.full - C.charge.grace)), C.charge.full + C.charge.grace); /* Gathered Breath: past the grace */ if (game.cloneCarbineEligible(now)) c.clone = Math.min(c.held, (c.clone ?? 0) + (c.held - was)); /* the clone charges with her, from when it stood out */ if (attackVisualDeadline(game.player, normalizeAttackVisual(game.player.attackVisual)) - now < C.charge.restampMs) game.carbinePose(now, c.dir); return; } // past full adds nothing: the cap
  K.charge = null; const X = K.kill, kill = !!X && X.sight.on && killShotHeld(c.long) && killShotReady(game, now); if (X) X.sight.on = false;
  if (kill) { killShotFire(game, now, X.sight.dx, X.sight.dy); return; } // KILL_SHOT: held past `hold` while ready, along the sight
  const auto = game.lockedDirection() || game.rangedAimWithin(C.range * (1 + game.derivedStats().attackReach), true); // VERTICAL_SEPARATION: the Carbine takes aim far below
  game.carbineFire(now, auto ? projectileDirection(auto.x, auto.y, game.player.facing) : { x: c.dir.x, y: c.dir.y }, c.held, c.clone);
}

// ================================================================ the Kill Shot (tool-forms.ts KILL_SHOT)
// Its runtime, never saved (only its cooldown, game.killShotReadyAt, is a saved game clock): the sight while charging, the beam in
// flight and its afterglow, the scorch, the screen flash and a fixed ring of impact bursts. One record per game, made once.
export function killShotRecord() {
  return { where: "", flash: 0, struck: 0,
    sight: { on: false, k: 0, next: 0, x0: 0, y0: 0, x1: 0, y1: 0, dx: 1, dy: 0, foe: "" },
    beam: { shot: null, life: 0, scorch: 0, x0: 0, y0: 0, x1: 0, y1: 0 },
    hits: Array.from({ length: KILL_SHOT.maxTargets }, () => ({ x: 0, y: 0, life: 0, boss: false })), hitAt: 0 };
}
export function killShotState(game) { const K = game.carbineState(); return (K.kill ||= killShotRecord()); }
export const killShotReady = (game, now = game.lastUpdateNow || 0) => game.carbineOn() && now >= (Number(game.killShotReadyAt) || 0);
export const killShotLeft = (game, now = game.lastUpdateNow || 0) => Math.max(0, ((Number(game.killShotReadyAt) || 0) - now) / 1000); // s
// Which rule a foe takes: "beast" (world beasts), "boss" (every other boss, mid-boss, revenant and arena boss), "foe" (the rest:
// ordinary foes and elites, killed outright).
export function killShotClass(e) {
  if (!e) return "foe"; if (e.worldBeast || worldBossPaced(e)) return "beast";
  const c = staggerClass(e); if (c === "boss" || c === "revenant") return "boss";
  for (const f of KILL_SHOT.bossFlags) if (e[f]) return "boss";
  return "foe";
}
// The highest health share at which a phase of `e` is still to run (its next one; -1 when none is left). Every boss whose fight
// changes at a health threshold is listed here: its adds (boss-kit.ts), the Hoopwarden's split, the Wallwright's second phase,
// the Hitchcrown's decree, the Tithe Wagon's crane, the Gloomvast's Darks, the Stalker's swarms and the Listener's calls and walls.
export function killShotGate(game, e) {
  let g = -1; const up = (x) => { if (Number.isFinite(x) && x > g) g = x; };
  if (e.kitRole && BOSS_KIT[e.kitRole]?.adds) { const at = BOSS_KIT[e.kitRole].adds.at, n = Number(e.kitCalls) || 0; if (n < at.length) up(at[n]); }
  if (e.hoopwarden && !e.hoopHalf && !e.hoopSplit) up(HOOP.split.at);
  if (e.wallwright && e.wallPhase !== 2) up(WALL.phase.at);
  if (e.hitchcrown && !e.hitchDecree) up(HITCH.decree.at);
  if (e.id === CALCINE_IDS.wagon && !e.craneBroken) up(CALCINE.wagon.craneBreak);
  if (e.kind === "gloomvast") { const A = GLOOM_FINALE.darkness.at, n = Number(e.gloomDarks) || 0; if (n < A.length) up(A[n]); else if (e.gloomDark) up(A[A.length - 1]); }
  if (e.stalker) { const A = STALKER.swarm.at, c = e.stalkCalled; for (let i = 0; i < A.length; i++) if (!c?.[i]) { up(A[i]); break; } }
  if (e.farArrayBoss === "listener" && game?.save) { const f = ensureFarArray(game.save), marks = summonThresholds(f.activeRun?.gate || f.gate), n = Number(e.summoned) || 0; if (n < marks.length) up(marks[n]); if (e.listenerForm === "both" && e.listenerPhase === "open") up(.5); }
  return g;
}
// The health a Kill Shot takes from `e` (the projectile pipeline's damage, applied as it is: game.ts updateProjectiles). Ordinary
// foes and elites: all of it. A boss: its chunk (`share` of its maximum + `beam` × the full-charge beam, at the Wayfarer's scale),
// never lethal, stopping at its next phase's threshold; with every phase run, executed at or under `execute`. A boss already past
// a threshold whose phase has not run yet takes only the beam (never below 1).
export function killShotDamage(game, shot, e) {
  const hp = Math.max(0, Number(e?.hp) || 0); if (!(hp > 0)) return 0;
  const cls = killShotClass(e); if (cls === "foe") return Math.ceil(hp) + 1;
  const R = cls === "beast" ? KILL_SHOT.beast : KILL_SHOT.boss, max = Math.max(hp, Number(e.maxHp) || 0), beam = wayfarerDamage((Number(shot?.killBeam) || 0) * R.beam), chunk = Math.round(max * R.share) + beam;
  const gate = killShotGate(game, e);
  if (gate < 0) return hp <= max * R.execute + 1e-9 ? Math.ceil(hp) + 1 : Math.max(0, Math.min(chunk, Math.floor(hp - 1)));
  const at = Math.max(1, Math.floor(max * gate));
  if (shot) shot.killGated = true;
  return hp > at ? Math.max(0, Math.min(chunk, Math.floor(hp - at))) : Math.max(0, Math.min(beam, Math.floor(hp - 1)));
}
// The muzzle's point for a charge aimed (dx, dy).
const muzzleX = (game, dx) => game.player.x + .5 + dx * .35, muzzleY = (game, dy) => game.player.y + .45 + dy * .35;
// The sight while the Kill Shot charges (held past KILL_SHOT.sight with it ready): every `sightEvery` s it takes its foe (her lock,
// else the nearest foe she can see within `range`) and runs to it, or along her aim to the first wall. No allocation.
export function killShotSight(game, c, dt, now) {
  const X = killShotState(game), S = X.sight, K = KILL_SHOT;
  if (!(c.long >= K.sight) || !killShotReady(game, now)) { S.on = false; return; }
  if (!S.on) { S.on = true; S.next = 0; game.message = K.messages.sight; }
  S.k = killShotFill(c.long); S.next -= dt; if (S.next > 0) { S.x0 = muzzleX(game, S.dx); S.y0 = muzzleY(game, S.dy); return; }
  S.next = K.sightEvery;
  const P = game.player, px = P.x + .5, py = P.y + .45, live = (e) => !!e && autoAimable(e) && !e.hidden && !e.untargetable && !unharmablePerson(e);
  let foe = game.lockedTarget(); if (!(live(foe) && Math.hypot(foe.x + .5 - px, foe.y + .45 - py) <= K.range && game.sightFrom(foe, P, true))) foe = null;
  if (!foe) { let bd = K.range; for (const e of game.enemies) { if (!live(e) || e.farBelow && !game.reachesBelow?.()) continue; const d = Math.hypot(e.x + .5 - px, e.y + .45 - py); if (d <= bd && game.sightFrom(e, P, true)) { bd = d; foe = e; } } }
  let dx = c.dir.x, dy = c.dir.y; if (foe) { const ex = foe.x + .5 - px, ey = foe.y + .45 - py, m = Math.hypot(ex, ey); if (m > 1e-6) { dx = ex / m; dy = ey / m; } }
  const m = Math.hypot(dx, dy) || 1; S.dx = dx / m; S.dy = dy / m; S.foe = foe ? foe.id : ""; c.dir.x = S.dx; c.dir.y = S.dy;
  S.x0 = muzzleX(game, S.dx); S.y0 = muzzleY(game, S.dy);
  const reach = foe ? Math.min(K.range, Math.hypot(foe.x + .5 - S.x0, foe.y + .45 - S.y0)) : game.shotReach(S.x0, S.y0, S.dx, S.dy, K.range);
  S.x1 = S.x0 + S.dx * reach; S.y1 = S.y0 + S.dy * reach;
}
// Fires the Kill Shot along (dx, dy): one beam (a projectile the pipeline flies, so walls, shields, raised ground and every foe
// rule apply), its cooldown, the Carbine's recovery and the drawn records. Costs no rounds.
export function killShotFire(game, now, dx, dy) {
  const C = CARBINE, K = KILL_SHOT, weapon = rangedWeapon(game.save.equipment.secondary); if (!weapon?.carbine) return false;
  const m = Math.hypot(dx, dy); if (!(m > 1e-6)) { dx = game.save.lastAim?.x || 1; dy = game.save.lastAim?.y || 0; } else { dx /= m; dy /= m; }
  const glyphs = game.glyphLoadout("tool"), derived = game.derivedStats(), ag = game.armorBonus();
  const beam = carbineBase(game.toolBonus(C.channel, derived), ag.spellDamage, game.magicBuffRemaining > 0) * glyphs.mods.damage * C.charge.max; // a full charge's beam, before the Wayfarer's scale
  const ox = muzzleX(game, dx), oy = muzzleY(game, dy), d = { x: dx, y: dy };
  const shot = { id: `shot-${game.save.dropCounter}-${now}-kill`, x: ox, y: oy, bx: ox, by: oy, dx, dy, speed: K.speed, life: K.range / K.speed + .25, legRange: K.range /* it ends at its range to the tile (tool-forms.ts TOOL_RANGE legs) */, damage: Math.max(1, Math.round(beam)), killBeam: beam,
    damageType: weapon.damageType, path: "straight", age: 0, hits: {}, blastRadius: 0, glyphHost: null, pierce: K.maxTargets - 1, grow: K.width,
    carbine: true, charge: 1, carbineCharged: true /* a full charge's terrain rules (RANGED_OCCLUSION, VERTICAL_SEPARATION) */, killShot: true, minor: true /* no frenzy blow, no on-hit extras (game.ts hit hook) */ };
  game.projectiles.push(shot);
  const X = killShotState(game), B = X.beam; X.where = game.orreryWhere(); X.flash = K.look.flash; X.struck = 0;
  B.shot = shot; B.life = K.look.beam; B.scorch = K.look.scorch; B.x0 = ox; B.y0 = oy; B.x1 = ox; B.y1 = oy;
  game.killShotReadyAt = now + K.cooldown * 1000;
  game.player.attackReadyAt = now + C.cadence * 1000 * glyphs.mods.cooldown * (1 - ag.attackSpeed);
  game.save.lastAim = d; game.carbinePose(now, d); game.message = K.messages.fire;
  return true;
}
// The pipeline's hit hook for a Kill Shot: an impact burst where it struck, and the message for an execute or a held gate.
export function killShotHit(game, shot, e, actual) {
  const X = killShotState(game), H = X.hits[X.hitAt % X.hits.length]; X.hitAt = (X.hitAt + 1) % X.hits.length; X.struck++;
  H.x = e.x + .5; H.y = e.y + .45; H.life = KILL_SHOT.look.impact; H.boss = killShotClass(e) !== "foe";
  if (H.boss && e.dead) game.message = KILL_SHOT.messages.execute; else if (H.boss && shot.killGated) game.message = KILL_SHOT.messages.gate;
  shot.killGated = false; void actual;
}
// A frame of the drawn records: the beam follows its shot while it flies, then fades; the scorch, flash and bursts fade. A new
// floor or area ends them.
export function tickKillShot(game, dt) {
  const X = game.carbine?.kill; if (!X) return; const B = X.beam;
  if (B.life > 0 || B.scorch > 0 || X.flash > 0) { if (X.where !== game.orreryWhere()) { B.shot = null; B.life = 0; B.scorch = 0; X.flash = 0; for (const H of X.hits) H.life = 0; return; } }
  if (B.shot) { if (!B.shot.dead && game.projectiles.includes(B.shot)) { B.x1 = B.shot.x; B.y1 = B.shot.y; } else { B.x1 = B.shot.x; B.y1 = B.shot.y; B.shot = null; } } // where it ended: a wall, its range or its last foe
  else B.life = Math.max(0, B.life - dt);
  B.scorch = Math.max(0, B.scorch - dt); X.flash = Math.max(0, X.flash - dt);
  for (const H of X.hits) if (H.life > 0) H.life = Math.max(0, H.life - dt);
}
