// Spells leave game.ts (part 1; Tim, 2026-12-05: a behaviour-identical split). The cast pipeline: a spell pressed (castSpell
// with its cast presentation, recordCastVisual), the dispatch and the generic placed spell (castSpellEffect), the spells with
// their own cast (Fire Burst, the Cripple kit's Cripple Vortex and Kneecapper, Orbit Volley, the brawler spells), the stamina a
// cast pays (payCast) and the multipliers every spell takes (spellMul, spellCooldownFor), Essence Walk's stamina casts
// (essencePrice, essenceLocked, essenceCostFor, followUpPress, essenceCast) and the slot buttons' draining fill (spellBuffLeft).
// Each function takes the Game first and calls every Game method through `game.` (tests and the Proving Ground replace some on
// the instance); game.ts keeps a one-line delegating method of the same name for each. This module never imports game.ts and
// holds no state: the runtime stays on the Game under the same names (`orbit`, `crippleVortex`, `imbueUntil`, `essenceUntil`,
// `aegisUntil`, `boxingUntil`, `_essencePaying`, `_essencePower`, ...).
import { relicSpellScale, relicSpellDuration } from "./relic-armor.js?v=r1545-cdf5071aa66e"; // relic armour (2026-12-24): the Spellshaper's Vestments, spells only
import { mireWalkDive, mireUnder, mirePress, mireRecastOk } from "./beast-passive-run.js?v=r1545-cdf5071aa66e"; // Mire Walk (Tim, 2026-12-12; the recast below, 2026-12-30)
import { ACTION_MOTION, stampCastVisual } from "./action-motion.js?v=r1545-cdf5071aa66e";
import { AIM_MARK, AUTO_AIM, echoShotTimers, mapWidth, projectileDirection } from "./tool-kit.js?v=r1545-cdf5071aa66e";
import { FORESTROKE, forestrokeCost, forestrokeBypass } from "./brawler-spells.js?v=r1545-cdf5071aa66e"; // Forestroke (2026-12-26)
import { MOONBEAM, moonbeamForestrokeReady, moonbeamForestroke } from "./moonbeam.js?v=r1545-cdf5071aa66e"; // Forestroke fills the Moon Phase gauge (2026-12-28)
import { AWAKENED_ARTS, awakenedFor, artLack, fireWeaponArt } from "./weapon-arts.js?v=r1545-cdf5071aa66e";
import { mageForestroke } from "./mage-master.js?v=r1545-cdf5071aa66e"; // Forestroke summons Mage Master's mages too (2026-12-27)
import { awakenedPrimed, awakenedSwing } from "./awakened-arts.js?v=r1545-cdf5071aa66e";
import { RAMPART_STAFF, rampartState, fireKeynote } from "./rampart-staff.js?v=r1545-cdf5071aa66e";
import { TREPHINING_BLADE, bladeState, fireHeartstring } from "./trephining-blade.js?v=r1545-cdf5071aa66e";
import { BENDERS_GOURD, gourdState, throwFist } from "./benders-gourd.js?v=r1545-cdf5071aa66e";
import { ARCHITECTS_COMPASS, compassState, isCompassItem, compassFireReady, compassFire, compassGrindable, compassGrind } from "./architects-compass.js?v=r1545-cdf5071aa66e";
import { isBendersGourd, isTrephiningBlade, isRampartStaff } from "./items.js?v=r1545-cdf5071aa66e";
import { BRAWLER, BRAWLER_ECHO, ESSENCE_WALK, HEAVENLY_PACT, pactCost, pactShare, IMBUE, essenceCastScale, essenceExempt, essenceLockout, essenceSpellCost } from "./brawler-spells.js?v=r1545-cdf5071aa66e";
import { ASCETIC, isAscetic } from "./ascetic-headdress.js?v=r1545-cdf5071aa66e"; // Imbue Weapon with the Headdress: its message (2026-12-24)
import { CRIPPLE } from "./cripple.js?v=r1545-cdf5071aa66e";
import { CRIPPLE_VORTEX, KNEECAPPER, inVortex, kneecapFlight, vortexBlow, vortexEvery, vortexFoeCut, vortexHeal } from "./cripple-spells.js?v=r1545-cdf5071aa66e";
import { FIRE_BURST } from "./tool-forms.js?v=r1545-cdf5071aa66e";
import { ORBIT, orbitCharge, orbitLaunch, orbitPerfect } from "./orbit-volley.js?v=r1545-cdf5071aa66e";
import { POWER_AEGIS, RAPID_RELOAD, chargedRelease, echoingRecast, powerAegisOn, recastBurst, settleCastWind } from "./hit-cast-passives.js?v=r1545-cdf5071aa66e";
import { SHADOW_CLONE, cloneOffset } from "./late-spells.js?v=r1545-cdf5071aa66e";
import { SPELLS, skillRank, spellOpen } from "./items.js?v=r1545-cdf5071aa66e";
import { awakenedSpellCast } from "./awakened-arts.js?v=r1545-cdf5071aa66e";
import { echoEvent } from "./echoes.js?v=r1545-cdf5071aa66e";
import { echoPlan } from "./glyphs.js?v=r1545-cdf5071aa66e";
import { exploring } from "./journey-start.js?v=r1545-cdf5071aa66e";
import { enemyBodyRadius, wayfarerDamage } from "./combat.js?v=r1545-cdf5071aa66e";
import { pairingMods } from "./spell-slots.js?v=r1545-cdf5071aa66e";
import { staggerClass } from "./monster-pack.js?v=r1545-cdf5071aa66e";

// The cast gesture each spell and Aperture skill plays (action-motion.ts stampCastVisual; game.ts re-exports it).
export const CAST_GESTURES=Object.freeze({
  'cinder-dart':'focus-forward','ember-ring':'outward-ring','grave-sun':'raised-orb','shadow-clone':'dusk-split','gravity-well':'compression','stillpoint':'time-ward',
  aegis:'crossed-ward','shadow-boxing':'fighting-stance','fire-burst':'fan-release','imbue-weapon':'weapon-imbue','essence-walk':'flow-forward','heavenly-pact':'fighting-stance','forestroke':'power-draw','orbit-volley':'orbit-gather','cripple-vortex':'outward-ring','kneecapper':'focus-forward',
  'ember-form':'form-rise',quickening:'acceleration','veil-guard':'body-ward','force-channel':'power-draw','aerial-step':'traversal-brace','rift-step':'rift-fold',
});

export function castSpell(game, spellId = null) {
  const id=spellId&&SPELLS[spellId]?spellId:(game.save.equippedSpell||'ember-ring'),priorVisual=game.player.castVisual,before={effects:game.effects.length,shots:game.projectiles.length,clone:!!game.shadowCloneActive(game.lastUpdateNow||0),orbit:!!game.orbit&&!game.orbit.flight,x:game.player.x,y:game.player.y};
  const result = game.castSpellEffect(spellId);
  if (result && SPELLS[id]?.primer) { if(game.player.castVisual===priorVisual)game.recordCastVisual(id,before);awakenedSpellCast(game,game.lastUpdateNow||0); return result; } // Forestroke: its released moves keep their own poses and cadence (no cast lock, nothing cancelled); its cast gesture is recorded as any spell's
  if (result) { const now=game.lastUpdateNow||0;game.player.castUntil=now+ACTION_MOTION.castMs;game.cancelConsumeVisual('cast');game.cancelAttackPresentation(now);game.cancelFists(now);/* 2026-11-13: so does a cast */if(game.player.castVisual===priorVisual)game.recordCastVisual(id,before);awakenedSpellCast(game,now);/* awakened-arts.ts: Transpose's seal pulses */ echoingRecast(game,before.effects,before.shots,now);/* Echoing Cast: every 4th cast repeats */ }
  return result;
}
export function recordCastVisual(game, spellKind,before={},variant='cast',accepted=null){
  const p=game.player;let origin=accepted?.origin||{x:(before.x??p.x)+.5,y:(before.y??p.y)+.45},target=accepted?.target||null,aim=accepted?.aim||null;
  const shot=game.projectiles[before.shots],fx=game.effects[before.effects];
  if(!target){if(shot)target={x:shot.x,y:shot.y};else if(fx)target={x:fx.x,y:fx.y};else if(spellKind==='orbit-volley'&&before.orbit&&game.orbit?.flight){origin={x:game.orbit.flight.x,y:game.orbit.flight.y};target={x:game.orbit.flight.tx,y:game.orbit.flight.ty};}else if(spellKind==='rift-step')target={x:p.x+.5,y:p.y+.45};}
  if(!aim){if(shot&&Math.hypot(shot.dx||0,shot.dy||0)>.001)aim={x:shot.dx,y:shot.dy};else if(target&&Math.hypot(target.x-origin.x,target.y-origin.y)>.001)aim={x:target.x-origin.x,y:target.y-origin.y};else aim=projectileDirection(game.save.lastAim?.x||0,game.save.lastAim?.y||0,p.facing);}
  if(spellKind==='shadow-clone'&&variant==='cast')variant=before.clone?'swap':'create';else if(spellKind==='orbit-volley')variant=before.orbit?'launch':'gather';
  let profile=CAST_GESTURES[spellKind]||'neutral-cast';if(spellKind==='shadow-clone'&&variant==='swap')profile='dusk-swap';if(spellKind==='orbit-volley'&&variant==='launch')profile='orbit-launch';
  return stampCastVisual(p,{spellKind,variant,profile,aim,origin,...(target?{target}:{}),...(accepted?.sourceId?{sourceId:accepted.sourceId}:{}),...(Number.isFinite(accepted?.sourceUntil)?{sourceUntil:accepted.sourceUntil}:{})});
}
export function castSpellEffect(game, spellId = null) {
  if (game.cursed("spells")) return false; // release 737: NO SPELLS
  if (mireUnder(game) && !mireRecastOk(game, spellId || game.save.equippedSpell)) return mirePress(game, spellId || game.save.equippedSpell); // Mire Walk: under the ground nothing is cast; the Aegis surfaces her, unless it has recovered or Essence Walk pays for it (the recast: castBrawler, mireWalkDive)
  if(!spellId&&game.save.magicSkills?.selected&&skillRank(game.save,game.save.magicSkills.selected)>0)return game.activateApertureSkill(game.save.magicSkills.selected);
  if (spellId && SPELLS[spellId]) game.save.equippedSpell = spellId; // the readied spell is the glyph host
  const spell = SPELLS[game.save.equippedSpell] || SPELLS["ember-ring"], cds = (game.save.magicSkills ||= {}).cooldowns ||= {}, key = `spell:${spell.id}`, remaining = spellId ? cds[key] || 0 : game.spellCooldownRemaining; // slots use per-spell cooldowns; the legacy call keeps its single one
  if (exploring(game.save) && !spellOpen(game.save, spell.id)) { game.message = `${spell.name} is not yours yet.`; return false; } // progression Phase 3: Exploration's level gates (Classic never reaches this)
  if (spell.primer) return game.castForestroke(spell, cds, key, remaining); // Forestroke (2026-12-26): its own cooldown bypass (Essence Walk, Heavenly Pact)
  if (remaining > 0 && game.essenceCostFor(spell.id) != null && !game.followUpPress(spell)) return game.essenceCast(spell, cds, key, spellId, remaining); // Essence Walk (2026-11-05)
  if (remaining > 0 && game.essenceLocked(spell.id) && (game.lastUpdateNow || 0) < (game.essenceUntil || 0)) { game.message = `${spell.name} is locked: your stamina ran out. It recovers in ${Math.ceil(remaining)}s.`; return false; }
  if (spell.id === "shadow-clone") return game.castShadowClone(spell, cds, key); // release 365
  if (spell.brawler) return game.castBrawler(spell, cds, key); // release 483
  if (spell.id === "orbit-volley") return game.castOrbitVolley(spell, cds, key); // release 487
  if (spell.id === "fire-burst") return game.castFireBurst(spell, cds, key); // release 547
  if (spell.vortex) return game.castCrippleVortex(spell, cds, key); // the Cripple kit (cripple-spells.ts)
  if (spell.kneecap) return game.castKneecapper(spell, cds, key);
  if (remaining > 0) {
    game.message = `${spell.name} recovers in ${Math.ceil(remaining)}s.`;
    return false;
  }
  let x = game.player.x + 0.5,
    y = game.player.y + 0.45;
  // Release 347: spells land on a locked target. Release 479 (Tim: "the spells... just get cast in some random direction, they
  // should just get cast at whatever enemy... I'm targeting... either it's auto target or... the enemy that I have... tab
  // targeted"): a tap left over from earlier no longer sends a spell off to where it was. Release 481 (Tim: "first lock then
  // enemy then tap"): a target you locked first; then auto target, the foe nearest you (and ahead) within
  // AUTO_AIM.spellScale × the spell's range; then a spot you tapped just now (while its reticle shows). With none of them,
  // the spell lands where you stand, as before.
  { const now = game.lastUpdateNow || 0, t = game.reachLock(); let foe = t && !t.untargetable && !t.hidden ? t : null;
    if (game.reticle && !(game.reticle.life > 0)) game.save.pendingAim = null; // the tap's reticle has faded: the aim is stale
    if (!foe) foe = game.meleeTargetWithin(spell.maxRange * AUTO_AIM.spellScale)?.e || null;
    if (foe) { game.save.pendingAim = { x: foe.x + .5, y: foe.y + .45 }; game.aimMark = { id: foe.id, until: now + AIM_MARK.ms }; } }
  if (game.save.pendingAim) {
    const dx = game.save.pendingAim.x - x,
      dy = game.save.pendingAim.y - y,
      m = Math.hypot(dx, dy),
      scale = m > spell.maxRange ? spell.maxRange / m : 1;
    x += dx * scale;
    y += dy * scale;
    game.save.pendingAim = null;
  }
  const glyphs = game.glyphLoadout("spell", spell.id), cast = {
    id: `spell-${(game.save.effectCounter = (game.save.effectCounter || 0) + 1)}`,
    kind: spell.id,
    x,
    y,
    life: spell.lifetime * relicSpellDuration(game.save), // relic-armor.ts: the Timemaster's Garb
    radius: spell.radius * glyphs.mods.radius,
    pulse: spell.pulse,
    dot: spell.lifetime > spell.pulse * 2, // a lingering field (it pulses three times or more; a bolt like Cinder Dart's two is not): the Garb's damage-over-time share (game.ts updateEffects' damage)
    untilPulse: 0,
    damage: Math.max(1, Math.round(game.spellPower(spell) * glyphs.mods.damage * (1 + pairingMods(game.save).spellDamage) * (1 + game.armorBonus().spellDamage) * relicSpellScale(game.save))), // release 335: armor Ignite scales the whole spell
    pulseIndex: 0,
    hits: {},
    glyphHost: "spell",
    glyphSpell: spell.id,
  };
  game.effects.push(cast);
  const plan = echoPlan(glyphs);
  if (plan) game.effects.push({ ...cast, id: cast.id + "-echo", hits: {}, delay: cast.life, damage: Math.max(1, Math.round(cast.damage * plan.share)), echo: true });
  const cooldown = spell.cooldown * glyphs.mods.cooldown * (1 - pairingMods(game.save).cooldown) * (1 - game.armorBonus().spellCooldown);
  cds[key] = cooldown; if (!spellId) game.spellCooldownRemaining = cooldown;
  echoEvent(game, "spell", game.lastUpdateNow || 0, { at: cast }); // Glyph Mine (Tim, 2026-12-12): its sigil where the spell lands (cast.x, cast.y)
  game.message = `${spell.name} answers.`;
  return true;
}
// Echo on a spell that throws shots (Fire Burst, Kneecapper; spell fixes, Tim 2026-12-05: "make Echo work as on the other
// spells"): as a placed spell's Echo recasts it once it has ended (castSpellEffect: `delay` its lifetime, at echoPlan's share),
// each shot from `from` on is thrown again (tool-kit.ts echoShotTimers, from where she stands, the same way) once it has flown
// its course: its own life plus the plan's delay, at the plan's share (50%, 75% with two Echo glyphs, all of it with
// Afterimage). A Kneecapper copy lays its Cripple at that share of the strength. One copy a shot (a spell's plan has one).
export function echoSpellShots(game, glyphs, from, now) {
  const plan = echoPlan(glyphs); if (!plan) return 0; const list = game.projectiles, end = list.length; let n = 0;
  for (let i = Math.max(0, from); i < end; i++) { const q = list[i], lead = Math.max(0, Number(q.life) || 0) * 1000;
    for (const c of plan.copies) { const at = { ...plan, copies: [{ delay: lead + c.delay, share: c.share }] };
      echoShotTimers(game, q, at, now, q.kneecap ? { kneecap: { ...q.kneecap, power: q.kneecap.power * c.share } } : undefined); n++; } }
  return n;
}
// Release 547 (tool-forms.ts FIRE_BURST): a fan of cinder shells toward the lock, else the nearest foe in reach, else the way
// you face; each bursts (the projectile detonation) where it lands or on the first foe it meets.
export function castFireBurst(game, spell, cds, key, now = game.lastUpdateNow || 0) {
  if ((cds[key] || 0) > 0) { game.message = `${spell.name} recovers in ${Math.ceil(cds[key])}s.`; return false; }
  const p = game.player, cx = p.x + .5, cy = p.y + .45, t = game.reachLock(), foe = t && !t.untargetable && !t.hidden ? t : game.meleeTargetWithin(spell.maxRange * AUTO_AIM.spellScale)?.e || null;
  const d = foe ? projectileDirection(foe.x + .5 - cx, foe.y + .45 - cy, p.facing) : projectileDirection(game.save.lastAim?.x || 0, game.save.lastAim?.y || 0, p.facing), glyphs = game.glyphLoadout("spell", spell.id), F = FIRE_BURST;
  if (foe) game.aimMark = { id: foe.id, until: now + AIM_MARK.ms };
  const damage = Math.max(1, Math.round(game.spellPower(spell) * glyphs.mods.damage * (1 + pairingMods(game.save).spellDamage) * (1 + game.armorBonus().spellDamage) * relicSpellScale(game.save)));
  let centerShell=null;
  for (let i = 0; i < F.count; i++) { const a = (F.count > 1 ? i / (F.count - 1) - .5 : 0) * F.spread, c = Math.cos(a), sn = Math.sin(a);
    game.projectiles.push({ id: `fire-burst-${(game.save.effectCounter = (game.save.effectCounter || 0) + 1)}`, x: cx + d.x * .3, y: cy + d.y * .3, dx: d.x * c - d.y * sn, dy: d.x * sn + d.y * c, speed: F.speed, life: F.reach * glyphs.mods.range / F.speed, damage, damageType: "magic", path: "grenade", age: 0, hits: {}, blastRadius: spell.radius * glyphs.mods.radius, glyphHost: "spell", glyphSpell: spell.id, fireBomb: true }); }
  centerShell=game.projectiles[game.projectiles.length-Math.ceil(F.count/2)];
  echoSpellShots(game, glyphs, game.projectiles.length - F.count, now); // Echo (spell fixes, 2026-12-05): the fan again once it has landed
  cds[key] = spell.cooldown * glyphs.mods.cooldown * (1 - pairingMods(game.save).cooldown) * (1 - game.armorBonus().spellCooldown);
  game.recordCastVisual(spell.id,{},'cast',{origin:{x:centerShell.x,y:centerShell.y},target:{x:centerShell.x,y:centerShell.y},aim:d,sourceId:centerShell.id});
  echoEvent(game, "spell", now); game.message = `${spell.name}!`;
  return true;
}
// The Cripple kit's spells (cripple-spells.ts). `payCast`: a spell's stamina (SPELLS[id].stamina), checked and spent only once
// the cast will go (never negative; under Essence Walk the walk's own price must be left over too). `spellMul`: the glyph,
// Pairing and armor multipliers every spell takes.
export function payCast(game, spell) {
  const p = game.player, cost = Math.max(0, Math.round(Number(spell?.stamina) || 0)), need = cost + Math.max(0, Number(game._essencePaying) || 0);
  if (!((p.stamina || 0) >= need)) { game.message = `${spell.name} needs ${cost} stamina (you have ${Math.floor(p.stamina || 0)}).`; return false; }
  p.stamina = Math.max(0, (p.stamina || 0) - cost); return true;
}
export function spellMul(game, spell) { return game.glyphLoadout("spell", spell.id).mods.damage * (1 + pairingMods(game.save).spellDamage) * (1 + game.armorBonus().spellDamage) * relicSpellScale(game.save); }
// Cripple Vortex: the aura (game.crippleVortex, saved as playerRuntime.crippleVortex). A recast while it runs renews it.
export function castCrippleVortex(game, spell, cds, key, now = game.lastUpdateNow || 0) {
  if ((cds[key] || 0) > 0) { game.message = `${spell.name} recovers in ${Math.ceil(cds[key])}s.`; return false; }
  if (!game.payCast(spell)) return false;
  const V = CRIPPLE_VORTEX, was = game.crippleVortex, radius = V.radius * game.glyphLoadout("spell", spell.id).mods.radius;
  // Swift (spell fixes, 2026-12-05: it was a pure loss here, the aura's cooldown already shorter than its life): the spell's
  // cooldown multipliers run its clocks instead, as they run every other spell's: the pulses come `every` s apart, and the
  // stacks they lay are as much stronger as the pulses are quicker (a foe's Cripple ticks on its own clock, so the strength
  // stands in for it). Heavy, the Pairing and armor scale them the same way (Heavy slows them).
  const every = vortexEvery(spell.cooldown > 0 ? game.spellCooldownFor(spell) / spell.cooldown : 1), tempo = V.trickle.every / every;
  game.crippleVortex = { v: V.v, left: V.duration, dur: V.duration, trickle: was ? Math.min(was.trickle, every) : 0 /* the first pulse at once */, power: Math.min(V.maxPower, game.spellPower(spell, "stamina") * game.spellMul(spell) * V.perStack * tempo), radius, every, healSec: was?.healSec, healGiven: was?.healGiven || 0 };
  cds[key] = game.spellCooldownFor(spell); echoEvent(game, "spell", now);
  game.message = was ? "The vortex turns on, renewed." : "A vortex of rot turns round you.";
  return true;
}
// The share a foe's blow loses to the aura (0 without it, or for a foe outside it).
export function vortexCut(game, e) { const r = game.crippleVortex; if (!r || !e || e.isPlayer || !(r.left > 0)) return 0; const p = game.player; return inVortex(e, p.x + .5, p.y + .45, r.radius || CRIPPLE_VORTEX.radius) ? vortexFoeCut(e, staggerClass(e)) : 0; }
// Per frame, after the Cripple ticks (tickGlyphs): the trickle's pulses, the leech, the clock. Nothing allocated but a pulse.
export function tickCrippleVortex(game, dt, now) {
  const r = game.crippleVortex; if (!r) return; const V = CRIPPLE_VORTEX, p = game.player;
  if (!(p.hp > 0) || !(r.left > 0)) { game.crippleVortex = null; return; }
  const cx = p.x + .5, cy = p.y + .45, R = r.radius || V.radius, every = r.every > 0 ? r.every : V.trickle.every; r.trickle -= dt; const lay = r.trickle <= 0; if (lay) r.trickle += every; if (r.trickle <= 0) r.trickle = every;
  let dealt = 0;
  for (const e of game.enemies) { if (e.dead || e.isPlayer || e.farBelow || !inVortex(e, cx, cy, R)) continue;
    dealt += Number(e._crippleDealt) || 0; }
  if (lay) vortexPulse(game, r, cx, cy, R);
  const heal = Math.min(vortexHeal(r, dealt, game.save.maxHp || 60, now), Math.max(0, (game.save.maxHp || 60) - p.hp)); if (heal > 0) p.hp += heal;
  r.left -= dt; if (!(r.left > 0)) { game.crippleVortex = null; game.message = "The vortex unwinds."; }
}
// One pulse of the aura (spell fixes, 2026-12-05): a spell blow like any other (game.effects, glyphHost "spell", so updateEffects
// lands it and every on-hit glyph rides on it) whose hit lays the trickle's stacks (game.ts, `cripple`: at most `foes` foes, as
// the trickle always did). Echo: a second pulse `echoGap` s later at echoPlan's share, laying stacks of that share's strength.
// `vortexPulse`: drawn by drawCrippleSpells, and never counted as a lingering field or a spell running (game.ts ownSpellFx).
export function vortexPulse(game, r, x, y, radius) {
  const T = CRIPPLE_VORTEX.trickle, pulse = { id: `spell-${(game.save.effectCounter = (game.save.effectCounter || 0) + 1)}`, kind: "cripple-vortex", vortexPulse: true, x, y, life: T.life, radius, pulse: 99, untilPulse: 0, damage: Math.max(1, Math.round(vortexBlow(r.power, r.every))), pulseIndex: 0, hits: {}, glyphHost: "spell", glyphSpell: "cripple-vortex", cripple: { stacks: T.stacks, power: r.power, foes: T.foes, laid: 0 } };
  game.effects.push(pulse);
  const plan = echoPlan(game.glyphLoadout("spell", "cripple-vortex"));
  if (plan) for (let i = 0; i < plan.copies.length; i++) { const c = plan.copies[i]; game.effects.push({ ...pulse, id: `${pulse.id}-echo${i ? i + 1 : ""}`, hits: {}, delay: T.echoGap * (i + 1) + c.delay / 1000, damage: Math.max(1, Math.round(pulse.damage * c.share)), echo: true, cripple: { ...pulse.cripple, power: r.power * c.share, laid: 0 } }); }
  return pulse;
}
// Kneecapper: one lobbed ball (path "grenade", `lob`: it flies over foes) bursting where it lands; the burst lays the stacks.
export function castKneecapper(game, spell, cds, key, now = game.lastUpdateNow || 0) {
  if ((cds[key] || 0) > 0) { game.message = `${spell.name} recovers in ${Math.ceil(cds[key])}s.`; return false; }
  const K = KNEECAPPER, p = game.player, cx = p.x + .5, cy = p.y + .45, glyphs = game.glyphLoadout("spell", spell.id), reach = K.reach * glyphs.mods.range, t = game.reachLock();
  const foe = t && !t.untargetable && !t.hidden ? t : game.meleeTargetWithin(spell.maxRange * AUTO_AIM.spellScale)?.e || null;
  const d = foe ? projectileDirection(foe.x + .5 - cx, foe.y + .45 - cy, p.facing) : projectileDirection(game.save.lastAim?.x || 0, game.save.lastAim?.y || 0, p.facing);
  const dist = foe ? Math.min(reach, Math.hypot(foe.x + .5 - cx, foe.y + .45 - cy)) : reach, flight = kneecapFlight(dist);
  if (!game.payCast(spell)) return false;
  if (foe) game.aimMark = { id: foe.id, until: now + AIM_MARK.ms };
  const power = game.spellPower(spell, "stamina") * game.spellMul(spell);
  game.projectiles.push({ id: `kneecapper-${(game.save.effectCounter = (game.save.effectCounter || 0) + 1)}`, x: cx, y: cy, dx: d.x, dy: d.y, speed: dist / flight, life: flight, lobSpan: flight, damage: Math.max(1, Math.round(power)), damageType: "magic", path: "grenade", lob: true, age: 0, hits: {}, blastRadius: K.radius * glyphs.mods.radius, glyphHost: "spell", glyphSpell: spell.id, kneecap: { stacks: K.stacks, power: Math.min(CRIPPLE.maxPower, power * K.perStack) } });
  echoSpellShots(game, glyphs, game.projectiles.length - 1, now); // Echo (spell fixes, 2026-12-05): the ball again once it has burst
  const land = { x: cx + d.x * dist, y: cy + d.y * dist }; // where the lobbed ball comes down (Glyph Mine's sigil goes there)
  cds[key] = game.spellCooldownFor(spell); echoEvent(game, "spell", now, { at: land }); game.message = `${spell.name}!`;
  return true;
}
// Release 487 (orbit-volley.ts): the first press gathers the orbs, the second launches them; left alone they go by
// themselves when the window closes. `game.orbit` is runtime only: { start, where, flight? }.
export function castOrbitVolley(game, spell, cds, key, now = game.lastUpdateNow || 0) {
  const o = game.orbit;
  if (o && !o.flight) return game.launchOrbit(false, now);
  if (o?.flight) { game.message = "The volley is still in flight."; return false; }
  if ((cds[key] || 0) > 0) { game.message = `${spell.name} recovers in ${Math.ceil(cds[key])}s.`; return false; }
  game.orbit = { start: now, where: `${game.area}:${game.areaId()}` }; echoEvent(game, "spell", now);
  game.message = "Orbs gather round you. Press again to launch them: launch while they glow gold for a perfect volley.";
  return true;
}
export function launchOrbit(game, timedOut = false, now = game.lastUpdateNow || 0) {
  const o = game.orbit, spell = SPELLS["orbit-volley"]; if (!o || o.flight) return false;
  const held = (now - o.start) / 1000, L = orbitLaunch(held, timedOut), glyphs = game.glyphLoadout("spell", spell.id), p = game.player, cx = p.x + .5, cy = p.y + .45, cds = game.save.magicSkills.cooldowns;
  const power = game.spellPower(spell) * (o.essence ? essenceCastScale() : 1) /* Essence Walk: orbs gathered for stamina launch stronger */ * glyphs.mods.damage * (1 + pairingMods(game.save).spellDamage) * (1 + game.armorBonus().spellDamage) * relicSpellScale(game.save);
  const t = game.reachLock(), foe = t && !t.untargetable && !t.hidden ? t : game.meleeTargetWithin(ORBIT.reach)?.e, d = foe ? projectileDirection(foe.x - p.x, foe.y - p.y, p.facing) : projectileDirection(game.save.lastAim?.x || 0, game.save.lastAim?.y || 0, p.facing);
  const at = foe ? { x: foe.x + .5, y: foe.y + .45 } : { x: cx + d.x * ORBIT.reach, y: cy + d.y * ORBIT.reach };
  if (foe) game.aimMark = { id: foe.id, until: now + AIM_MARK.ms };
  o.flight = { x: cx, y: cy, tx: at.x, ty: at.y, radius: L.radius * glyphs.mods.radius /* Pierce (spell fixes, 2026-12-05): +30% radius, as on every spell */, grow: glyphs.mods.radius, perfect: L.perfect, damage: Math.max(1, Math.round(power * L.share)), rr: !timedOut && (orbitPerfect(held) || orbitCharge(held) >= RAPID_RELOAD.orbitFill) ? chargedRelease(game) : 0 }; // Rapid Reload: a charged launch
  if (!o.essence) cds["spell:orbit-volley"] = spell.cooldown * glyphs.mods.cooldown * (1 - pairingMods(game.save).cooldown) * (1 - game.armorBonus().spellCooldown); // Essence Walk: orbs gathered for stamina leave the cooldown running as it was
  game.message = timedOut ? "The orbs go on their own." : L.perfect ? "A perfect volley!" : "The volley flies.";
  return true;
}
export function tickOrbit(game, dt, now = game.lastUpdateNow || 0) {
  const o = game.orbit; if (!o) return;
  if (o.where !== `${game.area}:${game.areaId()}`) { game.orbit = null; return; } // a new area: the orbs scatter
  if (!o.flight) { if ((now - o.start) / 1000 >= ORBIT.window) game.launchOrbit(true, now); return; }
  const f = o.flight, w = mapWidth(game.map, game.area), blocked = (x, y) => { const tile = game.map.tiles[Math.floor(y) * w + Math.floor(x)]; return !tile || tile.blocked; };
  const near = () => game.enemies.find((e) => !e.dead && !e.untargetable && !e.hidden && Math.hypot(e.x + .5 - f.x, e.y + .45 - f.y) <= .6 + Math.max(0, enemyBodyRadius(e) - .38));
  const dist = Math.hypot(f.tx - f.x, f.ty - f.y), stepLen = ORBIT.speed * dt;
  if (!near() && dist > stepLen) { const nx = f.x + (f.tx - f.x) / dist * stepLen, ny = f.y + (f.ty - f.y) / dist * stepLen; if (!blocked(nx, ny)) { f.x = nx; f.y = ny; if (!near()) return; } }
  else if (!near()) { f.x = f.tx; f.y = f.ty; }
  const burst = { id: `spell-${(game.save.effectCounter = (game.save.effectCounter || 0) + 1)}`, kind: "orbit-volley", x: f.x, y: f.y, life: .3, radius: f.radius, pulse: 99, untilPulse: 0, damage: f.damage, pulseIndex: 0, hits: {}, glyphHost: "spell", glyphSpell: "orbit-volley", rr: f.rr || 0 };
  game.effects.push(burst); if (o.recast) game.effects.push(recastBurst(burst)); // Echoing Cast
  { const plan = echoPlan(game.glyphLoadout("spell", "orbit-volley")); if (plan) game.effects.push({ ...burst, id: burst.id + "-echo", hits: {}, delay: .2, damage: Math.max(1, Math.round(burst.damage * plan.share)), echo: true }); } // release 503: Echo bursts the ball again
  if (f.perfect) { const V = ORBIT.vortex; game.effects.push({ ...burst, id: burst.id + "-vortex", kind: "gravity-well", radius: V.radius * (Number(f.grow) > 0 ? f.grow : 1) /* Pierce */, life: V.life, pulse: V.pulse, untilPulse: V.pulse, damage: Math.max(1, Math.round(f.damage * V.share)), hits: {} }); }
  game.orbit = null;
}
export function castBrawler(game, spell, cds, key, now = game.lastUpdateNow || 0) {
  if ((cds[key] || 0) > 0) { game.message = `${spell.name} recovers in ${Math.ceil(cds[key])}s.`; return false; }
  const B = BRAWLER[spell.id], p = game.player, cx = p.x + .5, cy = p.y + .45;
  cds[key] = spell.cooldown * game.glyphLoadout("spell", spell.id).mods.cooldown * (1 - pairingMods(game.save).cooldown) * (1 - game.armorBonus().spellCooldown);
  if (spell.essence) { game.essenceUntil = now + ESSENCE_WALK.seconds * 1000 * relicSpellDuration(game.save); echoEvent(game, "spell", now); game.message = "Essence Walk: your spells need not wait; recovering ones cost stamina."; return true; } // Essence Walk (2026-11-05): a recast refreshes the window, never stacks
  if (spell.pact) { game.pactUntil = now + HEAVENLY_PACT.seconds * 1000 * relicSpellDuration(game.save); echoEvent(game, "spell", now); game.message = `Heavenly Pact: each swing costs ${pactCost(game.save.maxStamina, game.pactClass())} stamina and strikes ${+pactShare(game.save.maxStamina, game.pactClass()).toFixed(1)}× a hit more.`; return true; } // Heavenly Pact (2026-12-24): a recast refreshes the window, never stacks
  if (spell.id === "imbue-weapon") { game.imbueUntil = now + IMBUE.seconds * 1000 * relicSpellDuration(game.save); echoEvent(game, "spell", now); const n = wayfarerDamage(game.imbueBonus(now)); game.message = n > 0 ? `Imbue Weapon: your melee hits carry ${n} magic damage.` : "Imbue Weapon: with no Focus put in, your weapon carries no magic."; { const h = wayfarerDamage(game.imbueBonus(now) * ASCETIC.imbue.share); if (h > 0 && isAscetic(game.save.equipment?.primary)) game.message = `Imbued (Headdress): all your attacks carry ${h} magic damage.`; } return true; } // Imbue Weapon (2026-11-04)
  if (spell.id === "aegis") { const below = mireUnder(game); if (mireWalkDive(game, now)) { if (!below) echoEvent(game, "spell", now); return true; } } // Mire Walk (beast-passive-run.ts): set, the Aegis sends her under the ground instead (its cooldown as above); cast again below, it renews the dive and is no new cast for the on-cast passives (no Casting Wind stamina back, Tim 2026-12-30: no refund)
  if (spell.id === "aegis") { game.aegisUntil = now + B.ms * relicSpellDuration(game.save); game.aegisPerfectUntil = powerAegisOn(game.save) ? now + Math.min(B.ms, POWER_AEGIS.windowMs) : 0; game.aegisPaid = 0; echoEvent(game, "spell", now); game.message = "Aegis: every blow is turned aside."; return true; } // release 485; Power Aegis opens its perfect window (hit-cast-passives.ts POWER_AEGIS)
  if (spell.id === "shadow-boxing") { game.boxingUntil = now + B.seconds * 1000 * relicSpellDuration(game.save); echoEvent(game, "spell", now); game.message = "Shadow Boxing: your swings follow your foe."; if (echoPlan(game.glyphLoadout("spell", spell.id)) && !game.shadowCloneActive(now)) { const o = cloneOffset(null, game.save.lastAim, SHADOW_CLONE.near); game.shadowClone = { ox: o.x, oy: o.y, until: now + BRAWLER_ECHO.echoClone * 1000, boxing: true }; game.message += " An echo of you boxes beside you."; } return true; } // release 485; 503: Echo spawns a short melee clone
  return false;
}
// Release 517 (Tim: "shadow Boxing... The spell button doesn't show the duration... similar to every other spell"): how
// much of a cast spell's effect is left, 0..1, for the button's draining fill (as Aperture skills show theirs).
export function spellBuffLeft(game, id, now = game.lastUpdateNow || 0) {
  const S = SPELLS[id]; if (!S) return 0;
  const left = (until, ms) => until > now && ms > 0 ? Math.min(1, (until - now) / ms) : 0;
  if (id === "shadow-boxing") return left(game.boxingUntil || 0, BRAWLER["shadow-boxing"].seconds * 1000 * relicSpellDuration(game.save));
  if (id === "aegis") return left(game.aegisUntil || 0, BRAWLER.aegis.ms * relicSpellDuration(game.save));
  if (id === "imbue-weapon") return left(game.imbueUntil || 0, IMBUE.seconds * 1000 * relicSpellDuration(game.save));
  if (id === "essence-walk") return left(game.essenceUntil || 0, ESSENCE_WALK.seconds * 1000 * relicSpellDuration(game.save));
  if (id === "heavenly-pact") return left(game.pactUntil || 0, HEAVENLY_PACT.seconds * 1000 * relicSpellDuration(game.save));
  if (id === "cripple-vortex") { const r = game.crippleVortex; return r && r.left > 0 && r.dur > 0 ? Math.min(1, r.left / r.dur) : 0; } // cripple-spells.ts
  if (id === "shadow-clone") return game.shadowCloneActive(now) && !game.shadowClone.marginalia && !game.shadowClone.boxing ? left(game.shadowClone.until, S.lifetime * 1000 * relicSpellDuration(game.save)) : 0;
  if (id === "orbit-volley" && game.orbit) return game.orbit.flight ? 1 : Math.max(0, 1 - (now - game.orbit.start) / 1000 / ORBIT.window); // release 519: the gathering window, then the flight
  const fx = game.ownSpellFx().filter((e) => e.glyphSpell === id && !e.echo && !String(e.id).endsWith("-vortex")); // release 519: every spell, quick ones too
  return fx.length && S.lifetime > 0 ? Math.min(1, Math.max(...fx.map((e) => e.life)) / (S.lifetime * relicSpellDuration(game.save))) : 0;
}
// A spell's cooldown in seconds as it would start now: its glyphs, the Pairing and the armor/meal/page reductions (each capped).
export function spellCooldownFor(game, spell) { const n = (Number(spell?.cooldown) || 0) * game.glyphLoadout("spell", spell.id).mods.cooldown * (1 - pairingMods(game.save).cooldown) * (1 - game.armorBonus().spellCooldown); return Number.isFinite(n) ? Math.max(0, n) : 0; }
// Essence Walk (brawler-spells.ts ESSENCE_WALK): the stamina spell `id` costs while it recovers, or null when Essence Walk is
// not running, does not apply to it (ESSENCE_WALK.exempt), or the spell is locked out (an Aegis spent down to empty).
export function essencePrice(game, id) { const sp = SPELLS[id]; if (sp?.primer) { const R = forestrokeMoves(game); return forestrokeCost(game.save.maxStamina, R.swings, R.moves) * (FORESTROKE.bypass.states.essenceUntil || 1); } /* Forestroke: its own doubled cost, in place of Essence Walk's price */ return sp ? essenceSpellCost(id, game.spellCooldownFor(sp)) : null; }
export function essenceLocked(game, id, now = game.lastUpdateNow || 0) { return essenceLockout(id) && id === "aegis" && now < (game.aegisLockUntil || 0) && (game.save.magicSkills?.cooldowns?.[`spell:${id}`] || 0) > 0; }
export function essenceCostFor(game, id, now = game.lastUpdateNow || 0) { return SPELLS[id] && now < (game.essenceUntil || 0) && !essenceExempt(id) && !game.essenceLocked(id, now) ? game.essencePrice(id) : null; }
// A press that does not need the spell to have recovered (stepping into your Shadow Clone; launching gathered orbs, or
// pressing while they fly): Essence Walk leaves it alone and it costs nothing.
export function followUpPress(game, spell, now = game.lastUpdateNow || 0) { return (spell.id === "shadow-clone" && game.shadowCloneActive(now) && !game.shadowClone.boxing) || (spell.id === "orbit-volley" && !!game.orbit); }
// Casts a recovering spell for stamina under Essence Walk: the spell's own cast runs as if it were ready, then its cooldown
// goes back to what was left of it (the cast neither starts nor shortens it), and the stamina is spent only if it cast.
export function essenceCast(game, spell, cds, key, spellId, remaining, now = game.lastUpdateNow || 0) {
  const cost = game.essencePrice(spell.id), p = game.player;
  if (!((p.stamina || 0) >= cost)) { game.message = `Essence Walk: ${spell.name} needs ${cost} stamina (you have ${Math.floor(p.stamina || 0)}).`; return false; }
  const legacy = game.spellCooldownRemaining; cds[key] = 0; if (!spellId) game.spellCooldownRemaining = 0;
  let ok = false;
  game._essencePaying = cost; // Casting Wind: a cast paid in stamina gives back at most half of it
  game._essencePower = essenceCastScale(); // ESSENCE_WALK.staminaCastPower: this one cast is stronger (game.ts spellPower)
  try { ok = !!game.castSpell(spellId ? spell.id : null); }
  finally { cds[key] = remaining; game.spellCooldownRemaining = legacy; game._essencePaying = 0; game._essencePower = 0; }
  if (!ok) { settleCastWind(game, false); return false; }
  if (spell.id === "orbit-volley" && game.orbit && !game.orbit.flight) game.orbit.essence = true; // its launch leaves the cooldown alone, and takes the stamina cast's power (launchOrbit)
  p.stamina = Math.max(0, p.stamina - cost); settleCastWind(game, true);
  if (spell.id === "aegis") game.aegisPaid = mireUnder(game) ? 0 : cost; // Power Aegis: a perfect parry gives back POWER_AEGIS.staminaShare of it (a Mire Walk recast below raises no Aegis: nothing to give back)
  game.message = `${game.message} (Essence Walk: ${cost} stamina.)`;
  // ESSENCE_WALK.lockout: spent down too far for another, it is locked for its whole cooldown, Essence Walk or not.
  if (essenceLockout(spell.id) && spell.id === "aegis" && p.stamina < cost) { const full = game.spellCooldownFor(spell); cds[key] = Math.max(cds[key] || 0, full); game.aegisLockUntil = now + full * 1000; game.message += ` Your stamina is spent: ${spell.name} is locked for ${Math.ceil(full)}s.`; }
  return true;
}

// ---------------------------------------------------------------- Forestroke (brawler-spells.ts FORESTROKE; Tim, 2026-12-26)
// Every move of the build in hand that arming swings would release, which of them can go now, and the swings each would still
// have needed from its counter (the art: the presses it lacks, 0 when armed; an every-third count: the swings to its releasing
// swing, that one included). `fire`: each that can go is released now, in order (the art, the awakened move, the weapons' own
// counts), with its own effects and visuals, and its counter left as its own release leaves it. A move that cannot go (no foe in
// reach for a move that needs one, no standing blocks, a release that fizzles) is skipped and not counted. One fixed record,
// rewritten in place (the HUD reads it every frame): { moves: moves that could go, swings: their swings, fired: moves released }.
const MOVES = { moves: 0, swings: 0, fired: 0, note: "" }; // note: Mage Master's line from its summoning (mageForestroke), for the cast's message
const toNext = (n, every) => every - (Math.max(0, Math.floor(Number(n) || 0)) % every); // swings to the one that releases, itself included
// The foe a swing would strike now: the lock within reach, else the nearest within reach (auto aim's), else none.
function swingFoe(game) {
  const R = FORESTROKE.reach, p = game.player, t = typeof game.reachLock === "function" ? game.reachLock() : null;
  if (t && !t.dead && !t.untargetable && !t.hidden && Number(t.hp) > 0 && Math.hypot(t.x - p.x, t.y - p.y) <= R + Math.max(0, enemyBodyRadius(t) - .38)) return t;
  return typeof game.meleeTargetWithin === "function" ? game.meleeTargetWithin(R)?.e || null : null;
}
export function forestrokeMoves(game, fire = false, now = game.lastUpdateNow || 0) {
  const R = MOVES; R.moves = 0; R.swings = 0; R.fired = 0; R.note = "";
  const save = game.save, item = save?.equipment?.primary, awake = !!item?.awakened;
  const go = (swings, act) => { if (!fire) { R.moves++; R.swings += swings; return; } if (act()) { R.moves++; R.swings += swings; R.fired++; } };
  // 1. the held art or ladder, released at FORESTROKE.held s past the grace (an armed tap-and-let-go: the presses arm it, the hold is the charge)
  //    With Mage Master's ladder, its summoning follows (mage-master.ts mageForestroke: a mage for a pip, as a full charge makes it);
  //    the seal and the Mage buff have gone either way, so a summoning that comes to nothing does not undo the move.
  { const lack = artLack(game, now); if (lack != null) go(lack, () => { if (!fireWeaponArt(game, now, FORESTROKE.held)) return false; const was = game.message; if (mageForestroke(game, now) && game.message !== was) R.note = game.message; return true; }); }
  // 2. the awakened every-third move (game.awakenSwings): Fissure, Returning blades, Lance, Spell runes, Cripple clones, the Starfall wave
  const aw = awake ? awakenedFor(save) : null, A = aw ? AWAKENED_ARTS.moves[aw] : null;
  if (A && !A.everyChop && aw !== "roundhouse" /* the fists' kick is the fourth step of their combo, not a count */) {
    const foe = swingFoe(game), needsFoe = aw === "spell-runes" /* a rune is laid on a foe struck */;
    if (!needsFoe || foe) go(toNext(game.awakenSwings, AWAKENED_ARTS.every), () => {
      const d = game.artAim(null), hit = aw === "starfall-wave" && typeof game.hammerMagicPower === "function" ? game.hammerMagicPower() : Math.max(0, Number(game.artPower(now)) || 0);
      if (!awakenedSwing(game, now, d, hit, foe ? [foe] : null)) return false;
      const n = Math.max(0, Math.floor(Number(game.awakenSwings) || 0)); game.awakenSwings = n + toNext(n, AWAKENED_ARTS.every); awakenedPrimed(game); return true; // the count as its releasing swing leaves it
    });
  }
  // 3. the weapons' own counts
  if (awake && isRampartStaff(item)) { const K = rampartState(game); go(toNext(K.slams, RAMPART_STAFF.keynote.every), () => { fireKeynote(game, now); awakenedPrimed(game); return true; }); }
  if (awake && isTrephiningBlade(item)) { const K = bladeState(game), foe = swingFoe(game); if (foe) go(toNext(K.slashes, TREPHINING_BLADE.awakened.every), () => { if (!fireHeartstring(game, now, foe, Math.max(0, Number(game.artPower(now)) || 0))) return false; awakenedPrimed(game); return true; }); }
  if (awake && isBendersGourd(item)) { const K = gourdState(game), e = BENDERS_GOURD.crash.every; go(toNext(K.taps, e), () => {
    const t = Math.max(0, Math.floor(Number(K.taps) || 0)); K.taps = t + (e - 1 - (t % e)); const d = game.artAim(null); throwFist(game, now, d.x, d.y); awakenedPrimed(game); return true; }); } // the crash is its fist: the count's next tap
  if (isCompassItem(item)) {
    const k = compassState(game), C = ARCHITECTS_COMPASS;
    if (compassFireReady(game, now)) go(k.armed ? 0 : Math.max(0, C.arm.presses - (Number(k.presses) || 0)), () => { if (!compassFire(game, now)) return false; awakenedPrimed(game); return true; }); // the full band, which only arming opens
    if (awake && compassGrindable(game) > 0) go(toNext(k.taps, C.awakened.every), () => compassGrind(game) > 0);
  }
  // 4. the Moon Phase's gauge (moonbeam.ts MOONBEAM.forestroke; Tim, 2026-12-28): in its rapier form, short of full, one move of
  //    its `swings` swings that adds its share of the gauge. The great form has no gauge to fill: skipped, as a move that cannot go.
  //    Full on an awakened Moon Phase, its line says the full charge now takes the great form (the transform needs the awakening).
  if (moonbeamForestrokeReady(game)) go(MOONBEAM.forestroke.swings, () => { if (!(moonbeamForestroke(game) > 0)) return false;
    const v = Math.floor(Number(save.moonbeam?.gauge) || 0); R.note ||= v >= MOONBEAM.gauge.max && awake ? MOONBEAM.messages.forestrokeFull : MOONBEAM.messages.forestroke.replace("{n}", String(v)); return true; });
  return R;
}
// The stamina a Forestroke would cost now (0: nothing to fire).
export function forestrokeCostNow(game) { const R = forestrokeMoves(game); return forestrokeCost(game.save.maxStamina, R.swings, R.moves); }
// The cast (castSpellEffect): refused while recovering unless a cooldown-bypass state is open (then for its multiple of the cost,
// the cooldown left as it was); not cast with nothing that can fire; refused short of the stamina the moves that can go would
// cost. Otherwise it fires them and pays for those that went (a release that fizzles is not paid for).
export function castForestroke(game, spell, cds, key, remaining = cds[key] || 0, now = game.lastUpdateNow || 0) {
  const p = game.player, dry = forestrokeMoves(game, false, now), canGo = dry.moves, swings = dry.swings;
  if (!canGo) { game.message = FORESTROKE.messages.none; return false; }
  const recovering = remaining > 0, k = recovering ? forestrokeBypass(game, now) : 1;
  if (recovering && !k) { game.message = `${spell.name} recovers in ${Math.ceil(remaining)}s.`; return false; }
  const most = forestrokeCost(game.save.maxStamina, swings, canGo) * k;
  if (!((p.stamina || 0) >= most)) { game.message = `${spell.name} needs ${most} stamina (you have ${Math.floor(p.stamina || 0)}).`; return false; }
  const done = forestrokeMoves(game, true, now), n = done.fired;
  if (!n) { game.message = FORESTROKE.messages.none; return false; } // every release fizzled: nothing paid, no cooldown
  const cost = forestrokeCost(game.save.maxStamina, done.swings, n) * k; p.stamina = Math.max(0, (p.stamina || 0) - cost);
  if (!recovering) cds[key] = game.spellCooldownFor(spell); // a bypass cast leaves the cooldown as it was
  echoEvent(game, "spell", now);
  game.message = `${spell.name}: ${n} move${n === 1 ? "" : "s"} released for ${cost} stamina.${recovering ? ` (${k}x while recovering.)` : ""}${done.note ? ` ${done.note}` : ""}`;
  return true;
}
