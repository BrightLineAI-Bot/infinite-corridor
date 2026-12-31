// Spells leave game.ts (part 3; Tim, 2026-12-05: a behaviour-identical split). The slot buttons and the Aperture skills: a slot
// pressed or cast (pressSlot, castSlot, castKey, pressUtility; spell-slots.ts holds what each slot holds) and a Tesseract's
// health cost per cast (castCost); an Aperture skill used (activateApertureSkill, activateApertureSkillEffect, skillCooldown;
// items.ts APERTURE_SKILLS holds their numbers); Rift Step's aim (aimRiftStep, armRiftAim, placeRiftAim, riftAimPreview,
// tickRiftAim, riftAimAhead; constellation.ts RIFT_AIM and RIFT_AIM_PLAY) and its button flash (riftFlashLeft); and Aerial
// Step's catch at a cast (aerialCast). Each function takes the Game first and calls every Game method through `game.` (tests
// and the Proving Ground replace some on the instance); game.ts keeps a one-line delegating method of the same name for each
// and re-exports AERIAL and RIFT_FLASH. This module never imports game.ts and holds no state: `riftAim`, `riftPress`,
// `riftAimMark`, `riftFlashAt`, `_riftArm`, `_riftTarget`, `_riftAhead`, `castAction`, `aerialCasts`, `fall` and `glide` stay
// on the Game. game.ts locals reach it as Game methods: armorBonus (armorGlyphBonus), tesseractHarm.
import { relicSpellDuration } from "./relic-armor.js?v=r1555-5360701f15ee"; // relic armour (2026-12-24)
import { mireUnder, mirePress, mireRecastOk } from "./beast-passive-run.js?v=r1555-5360701f15ee"; // Mire Walk (Tim, 2026-12-12)
import { ACTION_MOTION } from "./action-motion.js?v=r1555-5360701f15ee";
import { ALT_PASSIVES, makeRoomForSkill, RIFT_AIM, RIFT_AIM_PLAY, RIFT_AIM_SURFACE, aerialChargesNow, aerialStepBlocked, altChosen, riftAimResolve, riftStep, riftStepAimed, riftStepReady, skillDurationScale } from "./constellation.js?v=r1555-5360701f15ee";
import { APERTURE_SKILLS, skillRank } from "./items.js?v=r1555-5360701f15ee";
import { CASTABLES, SLOT_ACTIONS, availableCastables, pairingMods, slotLabel, slotTool, slotted, toggleLantern } from "./spell-slots.js?v=r1555-5360701f15ee";
import { closeViewAimYaw } from "./close-view.js?v=r1555-5360701f15ee";
import { SHADOW_CLONE, CLONE_SURFACE } from "./late-spells.js?v=r1555-5360701f15ee";
import { edgeArm } from "./hit-cast-passives.js?v=r1555-5360701f15ee";
import { skillGlyphMods } from "./glyphs.js?v=r1555-5360701f15ee";
import { tileLiftScale } from "./landscape.js?v=r1555-5360701f15ee";

export const RIFT_FLASH = .6; // release 519: seconds an instant Rift Step lights its button
// Aerial Step (moved from game.ts, where the fall code reads it): its two messages.
export const AERIAL = { capped: "No air left." /* game.ts AIR.noAir: the one line for the air budget (was "Aerial Step answers only twice before your feet touch ground.") */, caught: "Aerial Step catches you and holds you level." };

// At a cast: one more this airtime; in a fall, the fall stops where it is and counts afresh from there.
export function aerialCast(game) {
  game.chainInto?.("aerial"); // game.ts CHAIN
  const a = game.save.magicSkills.active; game.aerialCasts = (game.aerialCasts || 0) + 1;
  { const gl = game.glide; if (gl && game.area === "overworld" && game.fallApplies() && Number.isFinite(gl.z)) { game.glide = null; game.fall = { z: gl.z, vz: 0, from: gl.z, scale: tileLiftScale({ canopy: !!game.map?.canopy }), t: 0 }; } } // a great tree's freefall (or glide) is caught too: the held air takes over from it (glideHome stays: it ends when the feet touch ground)
  const f = game.fall && game.fallApplies() ? game.fall : null;
  if (f) { f.hold = f.z; f.vz = 0; f.from = f.z; f.t = 0; delete f.rollT; a.hold = f.z; } else a.hold = game.playerLevel(true); /* not a compass spire's height */
}
export function armRiftAim(game, now = game.lastUpdateNow || 0) {
  if (game.riftAimArmed()) { const P = game.riftAimPreview(now, true); game.riftAim = null; const ok = P?.ok ? riftStepAimed(game, now, P, P.air) : riftStep(game, now); if (ok) game.riftFlashAt = now; return ok; } // pressed again: the step to the reticle (RIFT_AIM_PLAY), else the plain step along the way you move
  if (!riftStepReady(game)) return false;
  const latched = !!game.aimCameraLive?.(); game.riftAim = { left: RIFT_AIM.window, action: null, held: false, drag: null, preview: null, due: 0, latched }; game.message = latched ? AIM_LATCH.rift : RIFT_AIM.armed; game.riftAimPreview(now, true); return false; // armed, not cast (AIM_LATCH: in Close View, the aim mode)
}
// The tap after arming: the point (the feet's point), its drawn height `z` for the ring, and an aimed height `air` (levels: a tap
// on the sky or a wall face in Close View, closeViewAimPick). True when it took the tap (armed). RIFT_AIM_PLAY: a point past
// the reach, or one the step cannot take, is met as far along its line as the step can go; the ring marks where it landed.
export function placeRiftAim(game, x, y, now = game.lastUpdateNow || 0, z = null, air = null, level = null) {
  if (!game.riftAimArmed()) return false;
  game.riftAim = null; game._riftTarget = { x, y, air: Number.isFinite(air) ? air : null, level: Number.isFinite(level) ? level : null }; // AIM_SURFACE: the surface tapped
  const ok = game.castCost(game.activateApertureSkill("rift-step")); game._riftTarget = null;
  const p = game.player, mx = ok ? p.x + .5 : x, my = ok ? p.y + .75 : y; // landed: the ring where the feet are now
  game.riftAimMark = { x: mx, y: my, z: ok ? null : Number.isFinite(z) ? z : null, ok: !!ok, life: RIFT_AIM.mark, max: RIFT_AIM.mark, lift: ok ? game.standardFeetLift?.() ?? null : null }; // lift: the standard view's ring at her drawn feet (AIM_SURFACE)
  return true;
}
// RIFT_AIM_PLAY: the reticle while the aim is armed: where a step would land now (`riftAim.preview`: the feet's point, its air
// height, ok), toward the drag from the held button (`riftAim.drag`: a world direction, its length the share of the reach) or
// else the way the Wayfarer moves or faces, at the full reach. Worked out again at most every previewEvery seconds (`force`: now).
export function riftAimPreview(game, now = game.lastUpdateNow || 0, force = false) {
  const A = game.riftAim; if (!A) return null;
  if (!force && A.preview && A.due > 0) return A.preview;
  A.due = RIFT_AIM_PLAY.previewEvery;
  const P = A.preview || (A.preview = { x: 0, y: 0, ok: false, air: null, cv: false, level: null, deck: null, lift: 0, missed: false, ax: 0, ay: 0, alift: 0, pin: false });
  // CLOSE_VIEW_AIM (Tim, 2026-12-22): in Close View the crosshair's ray is the aim, up and down included (a look at the sky or a
  // wall is a point in the air, a look at a roof or a ledge is that roof or ledge)
  const L = A.pin || (!A.drag ? game.aimCameraPoint?.(game.riftReach(), RIFT_AIM.levelTiles) : null); // RIFT_AIM.levelTiles: the reach along the aim, up into the sky; AIM_TAP: a tapped point holds the aim
  if (L) { const la = Number.isFinite(L.air) ? L.air : null; P.cv = true; P.pin = !!A.pin; return aimPreviewOf(game, P, L, riftAimResolve(game, L, now, la)); }
  P.pin = false;
  const p = game.player, d = A.drag || game.riftAimAhead(), m = Math.hypot(d.x, d.y) || 1, share = A.drag ? Math.min(1, m) : 1, reach = game.riftReach() * share;
  P.cv = false; return aimPreviewOf(game, P, standardAimTarget(game, p.x + .5 + d.x / m * reach, p.y + .75 + d.y / m * reach), now);
}
// AIM_SURFACE (constellation.ts RIFT_AIM_SURFACE): the standard view's aim is a point on the screen, so the reticle is set on the
// surface drawn there (game.ts standardAimPick: a deck, a bough or the ground, each at its drawn height). (x, y) is the flat point
// a drag or the way ahead names from her feet; it is read as drawn from her feet's drawn height. Close View and a test's riftAimView
// read the point itself. Returns the pick's reused record ({ x, y, level, deck, lift }).
export function standardAimTarget(game, x, y) {
  if (game.riftAimWanted?.() || typeof game.standardAimPick !== "function") { const o = game._aimFlat || (game._aimFlat = { x: 0, y: 0, level: null, deck: null, lift: 0 }); o.x = x; o.y = y; o.level = null; o.deck = null; o.lift = 0; return o; }
  return game.standardAimPick(x, y - game.standardFeetLift());
}
// The reticle record from a resolve (RIFT_AIM_PLAY): where the step lands (the surface's level, deck and drawn lift), whether it can,
// and the point aimed at when the step cannot go there (`missed`: drawn as a small red cross in the standard view). `c` may be a
// time (now) to resolve `at` here.
function aimPreviewOf(game, P, at, c) {
  if (typeof c === "number") c = riftAimResolve(game, at, c);
  P.ax = at.x; P.ay = at.y; P.alift = Number.isFinite(at.lift) ? at.lift : 0;
  if (c.ok) { P.x = c.point.x; P.y = c.point.y; P.ok = true; P.air = c.air; P.level = c.level; P.deck = c.deck ?? null; P.missed = !!c.missed; }
  else { P.x = at.x; P.y = at.y; P.ok = false; P.air = null; P.level = at.level ?? null; P.deck = at.deck ?? null; P.missed = false; }
  P.lift = game.surfaceDrawLift ? game.surfaceDrawLift(P.x, P.y, P.deck) : 0;
  return P;
}
// One frame of the armed aim (game.update): the drag from the held button steers the reticle; letting the button go after a
// drag takes the step to it (a let-go with no drag leaves the aim armed for a tap, as before). `basis`: the view's screen axes
// in world terms ({ rx, ry, ux, uy }: screen right and screen up), for the drag.
export function tickRiftAim(game, dt, input, now) {
  const A = game.riftAim; if (!A || !(A.left > 0)) return;
  A.due -= dt;
  if (A.latched) { if (!game.aimCameraLive?.()) { game.cancelAimModes("view"); return; } if (A.due <= 0) game.riftAimPreview(now, true); return; } // AIM_LATCH: the crosshair follows the camera and her moves; nothing else here
  if (A.action && A.held) {
    if (input?.held?.(A.action) === true) {
      const g = input.aimDrag?.(A.action); if (g && A.drag && Math.hypot(g.x, g.y) < RIFT_AIM_PLAY.dragDead) { A.drag = null; A.due = 0; } // dragged back to the button: no drag (the let-go keeps the aim for a tap)
      else if (g && Math.hypot(g.x, g.y) >= RIFT_AIM_PLAY.dragDead) { const w = game.aimDragWorld(g.x, g.y, RIFT_AIM_PLAY.dragPx); if (w) { if (!A.drag) A.drag = { x: 0, y: 0 }; if (Math.abs(A.drag.x - w.x) + Math.abs(A.drag.y - w.y) > .02) A.due = 0; A.drag.x = w.x; A.drag.y = w.y; } }
    } else { A.held = false; if (A.drag) { const P = game.riftAimPreview(now, true); if (P?.ok) { game.placeRiftAim(P.x, P.y, now, null, P.air, P.level); return; } A.drag = null; game.riftAimMark = { x: P?.x ?? 0, y: P?.y ?? 0, z: null, ok: false, life: RIFT_AIM.mark, max: RIFT_AIM.mark }; } } // nowhere that way: red, and the aim stays for a tap
  }
  if (A.due <= 0) game.riftAimPreview(now, true);
}
// The reticle's way with no drag: the way the Wayfarer moves; standing still, where Close View looks (closeViewAimYaw, so the
// reticle is in front of the camera), else the way they last moved or aimed (riftStep's own).
export function riftAimAhead(game) {
  const p = game.player; if (game.movingNow && p.lastMoveVector && Math.hypot(p.lastMoveVector.x, p.lastMoveVector.y) > .1) return p.lastMoveVector;
  if (game.riftAimWanted()) { const yaw = game.riftAimYaw ? Number(game.riftAimYaw()) : closeViewAimYaw(); if (Number.isFinite(yaw)) { const v = game._riftAhead || (game._riftAhead = { x: 0, y: 0 }); v.x = Math.cos(yaw); v.y = Math.sin(yaw); return v; } }
  return p.lastMoveVector || game.save.lastAim || { x: 0, y: 1 };
}
// Spell slots A and B (release 115): each button casts whatever its slot holds. Release 309: or builds, or uses the item.
// A slot button pressed (game.update). Rift Step answers on the press's end (Tim, 2026-11-13: one rule in both views): let go
// within RIFT_AIM.hold seconds and it is the plain step along the way you move; hold it that long and it arms the aim (the reach
// ring, then a tap on the world picks the point: placeRiftAim). A press already let go (a key tap inside one frame) steps at once.
// Everything else casts on the press, as before.
export function pressSlot(game, slot, action, input, now = game.lastUpdateNow || 0, moving = false) {
  const t = slotTool(game.save, slot);
  if (t?.item === "kiBlast" && input?.held?.(action) === true && game.kiChargePress?.(slot, action, now)) return false;
  if (t?.item === "hodMortar" && input?.held?.(action) === true && game.mortarChargePress?.(slot, action, now)) return false; // hod-mortar.ts: the Hod Mortar held packs its shell (let go: its tier, a tap the shell it always was) // ki-blast.ts: the Ki Blast item held charges (let go: its tier, a tap the blast it always was)
  const c = t ? null : slotted(game.save, slot);
  // AIM_LATCH (Tim, 2026-12-23): Rift Step's and Shadow Clone's aim mode in Close View. Its own button pressed again is the step or
  // the shadow sent to the crosshair; the other aim spell's button closes it first (and then does its own).
  const rift = c?.kind === "skill" && c.id === "rift-step", clone = c?.kind === "spell" && c.id === "shadow-clone";
  if (rift && game.riftAim?.latched || clone && game.cloneLook) { if (clone) return confirmCloneLatch(game, slot, now); return game.castSlot(slot, now, moving); }
  if (rift && game.cloneLook || clone && game.riftAim?.latched) game.cancelAimModes("other");
  if (clone && input?.held?.(action) === true && game.aimCameraLive?.() && !game.shadowCloneActive?.(now) && !game.cursed?.("spells")) { game.clonePress = { slot, action, held: 0 }; return false; } // held: the aim mode; let go first: the quick cast
  if (rift && input?.held?.(action) === true) { game.riftPress = { slot, action, held: 0 }; return false; }
  return game.castSlot(slot, now, moving);
}
// Rift Step held (RIFT_AIM.hold): arm the aim through the slot's own checks (castSlot: an empty slot, a curse).
export function aimRiftStep(game, now = game.lastUpdateNow || 0, slot = null) { game._riftArm = true; try { return slot ? game.castSlot(slot, now) : game.activateApertureSkill("rift-step"); } finally { game._riftArm = false; } }
// `moving`: Build pressed while the stick is pushed (the utility button always passed it; slot D keeps that).
export function castSlot(game, slot, now = game.lastUpdateNow || 0, moving = false) {
  const t = slotTool(game.save, slot);
  if (t?.tool === "lantern") { const r = toggleLantern(game.save); game.message = r.message; return true; } // the Lantern (spell-slots.ts LANTERN): light or shutter it
  if (t?.tool === "robot") return game.cycleFrame(now); // Tim, 2026-12-23: the Robot slot goes round robot, power suit, drone, unequipped (vehicle-gates.ts FRAME_CYCLE)
  if (t?.tool === "drone") return game.pressFrame(t.tool, now); // slot D (2026-11-15): the frame's forms, in any slot; Drone still calls the drone alone
  if (t) return t.tool === "build" ? game.pressBuild(moving) : game.useButtonItem(t.item, now);
  const c = slotted(game.save, slot);
  if (!c) { game.message = `Slot ${slotLabel(slot)} is empty — fill it in the Arcanum.`; return false; }
  const recast = mireRecastOk(game, c.kind === "skill" ? "" : c.id, now); // Mire Walk's recast below (beast-passive-run.ts): the Aegis, recovered or paid through Essence Walk
  if (mireUnder(game) && !recast) return mirePress(game, c.id, now); // Mire Walk (beast-passive-run.ts): under the ground the Aegis surfaces her; nothing else is cast
  if (c.kind !== "skill" && !recast && game.penned(now)) return false; // release 697 (Tim: "you should be able to use items" in a pen): only spells are refused there
  game.castAction = SLOT_ACTIONS[slot] || "spell"; try { return castNote(game, c, game.castCost(c.kind === "skill" ? game.activateApertureSkill(c.id) : game.castSpell(c.id)), now); } finally { game.castAction = null; } // release 417: the button a held Shadow Clone listens to
}
// A Tesseract's castHarm: health lost with each cast that answers (never below TESSERACTS.harmFloor). Returns the cast's result.
export function castCost(game, ok) { if (ok) game.tesseractHarm(game.armorBonus().castHarm); return ok; }
export function castKey(game, key) {
  const c = CASTABLES[key]; if (!c || !availableCastables(game.save).includes(key)) { game.message = "Not learned yet."; return false; }
  const recast = mireRecastOk(game, c.kind === "skill" ? "" : c.id); // Mire Walk's recast below
  if (mireUnder(game) && !recast) return mirePress(game, c.id); // Mire Walk
  if (c.kind !== "skill" && !recast && game.penned(game.lastUpdateNow || 0)) return false; // release 697
  return castNote(game, c, game.castCost(c.kind === "skill" ? game.activateApertureSkill(c.id) : game.castSpell(c.id)));
}
// The Skull Clamp (skull-clamp.ts): with the Ascetic's Headdress as her primary, a spell she casts from her own press is a ◆ note
// (one a cast; an Echo copy or an auto-cast never comes through here). Returns the cast's result unchanged.
function castNote(game, c, ok, now = game.lastUpdateNow || 0) { if (ok && c?.kind !== "skill" && typeof game.clampSpellNote === "function") game.clampSpellNote(now); return ok; }
// Release 874's fixed utility button is slot D (2026-11-15): it does what D holds, as A, B and C do theirs. Build and the
// Robot or Drone answer exactly as the utility button did (pressBuild with `moving`, pressFrame).
export function pressUtility(game, now = game.lastUpdateNow || 0, moving = false) { return game.castSlot("d", now, moving); }
// Release 519: an instant Rift Step (no glyphs riding after it) still lights its button for `RIFT_FLASH` s.
export function riftFlashLeft(game, now = game.lastUpdateNow || 0) { const t = (now - (game.riftFlashAt ?? -Infinity)) / 1000; return t >= 0 && t < RIFT_FLASH ? 1 - t / RIFT_FLASH : 0; }
export function activateApertureSkill(game, id = game.save.magicSkills?.selected) {
  const before={x:game.player.x,y:game.player.y,shots:game.projectiles.length,effects:game.effects.length};
  const result = game.activateApertureSkillEffect(id);
  if (result) { const now=game.lastUpdateNow||0;game.player.castUntil=now+ACTION_MOTION.castMs;game.cancelConsumeVisual('cast');game.cancelAttackPresentation(now);game.cancelFists(now);/* 2026-11-13: so does a cast */game.recordCastVisual(id,before,'activate');
    edgeArm(game, CASTABLES[`skill:${id}`]?.attr || null); } // Arcane Edge (Tim, 2026-11-19): a skill used arms it with its own element, and nothing else of the on-cast passives. Rift Step answers true only for a step taken (arming its aim returns false), so it arms once a step
  return result;
}
export function activateApertureSkillEffect(game, id=game.save.magicSkills?.selected) {if(game.cursed('spells'))return false;/* release 737: NO SPELLS (Aperture skills too) */if(id==='rift-step'){const now=game.lastUpdateNow||0,target=game._riftTarget;game._riftTarget=null;if(!target&&game._riftArm)return game.armRiftAim(now);/* RIFT_AIM.hold: a held button arms the aim, in either view */if(!target&&game.riftAim?.latched)return confirmRiftLatch(game,now);/* AIM_LATCH: the aim mode's second press steps to the crosshair, or stays (nothing spent) */if(!target&&game.riftAimArmed()){const P=game.riftAimPreview(now,true);game.riftAim=null;if(P?.ok){const ok=riftStepAimed(game,now,P,P.air);if(ok)game.riftFlashAt=now;return ok}}/* RIFT_AIM_PLAY: a tap while armed steps to the reticle */if(!target)game.riftAim=null;/* a tap steps (and drops an armed aim) */const ok=target?riftStepAimed(game,now,target,target.air):riftStep(game,now);/* RIFT_AIM_PLAY: the player's aim (any direction, into the air) */if(ok)game.riftFlashAt=now;return ok}/* release 519: a brief gold flash on the button */if(id==='aerial-step'&&aerialStepBlocked(game.save)){game.message=`Aerial Step is set to its secondary form, ${ALT_PASSIVES['aerial-step'].name} (Arcanum).`;return false}/* release 359 */if(id==='quickening'&&altChosen(game.save,'quickening')){game.message=`Quickening is set to its secondary form, ${ALT_PASSIVES.quickening.name} (Arcanum).`;return false}/* 2026-11-15: Quickened Stride, mirroring Long Quickening */const skill=APERTURE_SKILLS[id],rank=skillRank(game.save,id),state=game.save.magicSkills;if(!skill||!rank){game.message='That Aperture skill has not been learned.';return false}const aerial=id==='aerial-step',charges=aerial?aerialChargesNow(game.save):0;if(aerial&&((game.aerialCasts||0)>=skill.airCasts||(game.airLeft&&game.airLeft()<1))){game.message=AERIAL.capped;return false}/* AERIAL: twice at most between touches of the ground, and game.ts AIR: the air budget shared with the wall holds and Auger Leap */if(aerial?charges<1:(state.cooldowns[id]||0)>0){game.message=`${skill.name} recovers in ${Math.ceil(state.cooldowns[id])}s.`;return false}const gone=makeRoomForSkill(game.save,id);/* Double Major (constellation.ts): the other running skill moves to the older slot; a third gives way */state.active={id,rank,remaining:(skill.duration+Math.max(0,rank-1))*skillDurationScale(game.save,id)*(1+game.armorBonus().spellDuration)*relicSpellDuration(game.save)/* relic-armor.ts: the Timemaster's Garb */*skillGlyphMods(game.save,id).duration};state.active.duration=state.active.remaining;/* release 313: the button's buff bar */if(gone)game.skillEnded(gone,game.lastUpdateNow||0,state);/* Double Major (Tim, 2026-12-12: "it should explode"): the skill that gave way ends as if its time ran out, through the same ending (Cinder Heart's blast and the rest); never without Double Major (gone is null) */const cd=game.skillCooldown(id);if(aerial){state.aerialCharges=charges-1;if(!((state.cooldowns[id]||0)>0))state.cooldowns[id]=cd;/* a charge already coming back keeps its clock */game.aerialCast()}else state.cooldowns[id]=cd;if(aerial)state.lastSafe={x:game.player.x,y:game.player.y,area:game.area,areaId:game.areaId()};game.message=`${skill.name} answers for ${state.active.remaining}s.${gone?` ${APERTURE_SKILLS[gone]?.name||gone} gives way: two skills hold at most.`:''}`;game.sync();return true}
export function skillCooldown(game, id) {const skill=APERTURE_SKILLS[id];return skill.cooldown*(1-pairingMods(game.save).cooldown)*(1-game.armorBonus().spellCooldown)*skillGlyphMods(game.save,id).cooldown}

// AIM_LATCH (Tim, 2026-12-23: "When you hold the spell or skill button long enough, it opens a mode... The joystick moves the
// character around like normal. The only thing that changes is that there's a reticle on the screen. The reticle stays on the
// screen until you hit attack... once you press the spell or skill button again, you do the teleport"). Close View only (the
// standard view keeps RIFT_AIM / CLONE_AIM): a hold of RIFT_AIM.hold / CLONE_AIM.hold opens the mode and letting go keeps it; the
// stick and the camera work as ever; the crosshair (close-view.ts CLOSE_VIEW_AIM) is the aim; the button again confirms (costs
// and cooldowns only then; a red target stays, nothing spent); Attack closes it, as do a stun or hold, death, an area change, the
// pause menu, the view leaving Close View and the other aim spell's button. Dodge does not. No time limit. Runtime only.
export const AIM_LATCH = Object.freeze({ rift: "Rift Step: aim with the camera; press Rift Step to step to the crosshair (Attack to cancel).", clone: "Shadow Clone: aim with the camera; press Shadow Clone to send your shadow to the crosshair (Attack to cancel).",
  riftNowhere: "Rift Step cannot reach there.", cloneNowhere: "Your shadow cannot stand there.", cancelled: "Aim cancelled." });
export function aimLatched(game) { return !!(game.riftAim?.latched || game.cloneLook); }
export function cancelAimModes(game, why = "") { const was = aimLatched(game); if (game.riftAim?.latched) game.riftAim = null; game.cloneLook = null; game.clonePress = null; game.padAim = null; if (was && why === "attack") game.message = AIM_LATCH.cancelled; return was; }
// PAD_AIM (traversal round 4, 2026-12-24): a controller's hold-to-aim button (input.ts action "aim"; LT in the Traversal preset). The
// same aim mode as the slot button's hold (AIM_LATCH), opened on the press instead of after the hold: Close View aims the first slot
// of the preset, in A, B, C, D order (`order`: the save's slot keys), that holds Rift Step or Shadow Clone. Letting go is the slot's
// press again (the step to the reticle shown, or the shadow sent to the point shown; red stays open, nothing spent, and the next hold
// of the button takes it over); the Tool button (RT) while held is the same confirm. Let go within `tapMs` and the aim closes and
// the slot's own tap is made (the plain step along the way she moves, the quick shadow). Attack cancels and swings, Dodge does not,
// and every other close (a stun, a hold, death, a load, the pause, leaving Close View) is AIM_LATCH's own. In the standard view the
// press is the slot's tap. `game.padAim` { slot, kind, at } is runtime only (a reload drops it, as it drops the aim mode).
export const PAD_AIM = Object.freeze({ tapMs: 180, order: Object.freeze(["d", "a", "b", "c"]),
  rift: "Rift Step: aim with the camera; let go of [aim] to step to the crosshair, or press [tool] (Attack to cancel).",
  clone: "Shadow Clone: aim with the camera; let go of [aim] to send your shadow to the crosshair, or press [tool] (Attack to cancel).",
  none: "[aim] aims Rift Step or Shadow Clone: put one in a slot of this preset." });
// The slot the aim button aims: { slot, kind: "rift" | "clone" }, or null. Reads the slots only (one small record a press).
export function padAimSlot(game) {
  for (const q of PAD_AIM.order) { if (slotTool(game.save, q)) continue; const c = slotted(game.save, q);
    if (c?.kind === "skill" && c.id === "rift-step") return { slot: q, kind: "rift" }; if (c?.kind === "spell" && c.id === "shadow-clone") return { slot: q, kind: "clone" }; }
  return null;
}
const padAimOpen = (game, kind) => kind === "rift" ? !!game.riftAim?.latched : !!game.cloneLook;
// The aim button pressed (game.update, once a press).
export function padAimPress(game, now = game.lastUpdateNow || 0) {
  const at = padAimSlot(game); if (!at) { game.message = PAD_AIM.none; return false; }
  if (!game.aimCameraLive?.()) return game.castSlot(at.slot, now); // the standard view: the slot's own tap (the step along the way she moves)
  if (padAimOpen(game, at.kind)) { game.padAim = { slot: at.slot, kind: at.kind, at: -Infinity }; game.message = PAD_AIM[at.kind]; return false; } // already open (a red confirm, the slot's own hold): this hold takes it over
  if (aimLatched(game)) cancelAimModes(game, "other");
  game.riftPress = null; game.clonePress = null;
  if (at.kind === "rift") { aimRiftStep(game, now, at.slot); if (!game.riftAim?.latched) return false; } // refused (its cooldown, a curse): the slot's own message
  else { if (game.shadowCloneActive?.(now) || game.cursed?.("spells")) return game.castSlot(at.slot, now); openCloneLook(game, at.slot, now); } // a shadow out: the press steps into it, as the slot's does
  game.padAim = { slot: at.slot, kind: at.kind, at: now }; game.message = PAD_AIM[at.kind]; return false;
}
// The confirm (the button let go, or the Tool pressed while it is held): the slot's own press on the open aim.
export function padAimConfirm(game, now = game.lastUpdateNow || 0) {
  const A = game.padAim; if (!A || !padAimOpen(game, A.kind)) { game.padAim = null; return false; }
  const ok = A.kind === "clone" ? confirmCloneLatch(game, A.slot, now) : game.castSlot(A.slot, now);
  if (!aimLatched(game)) game.padAim = null; return ok;
}
// One frame (game.update): the aim closed some other way, or the slot no longer holds it, ends the hold; the button let go confirms.
export function tickPadAim(game, input, now = game.lastUpdateNow || 0) {
  const A = game.padAim; if (!A) return false;
  const c = slotTool(game.save, A.slot) ? null : slotted(game.save, A.slot), still = A.kind === "rift" ? c?.id === "rift-step" : c?.id === "shadow-clone";
  if (!padAimOpen(game, A.kind) || !still) { if (!still && aimLatched(game)) cancelAimModes(game, "other"); game.padAim = null; return false; }
  if (input?.held?.("aim") === true) return false;
  if (now - A.at < PAD_AIM.tapMs) { cancelAimModes(game, "tap"); return game.castSlot(A.slot, now); } // a tap: the slot's own tap
  const ok = padAimConfirm(game, now); game.padAim = null; return ok; // red: the aim stays open (nothing spent) for the next hold
}
// The latched step: to the crosshair's point, or nothing (red, the mode stays, nothing spent). Called through the slot's own cast.
function confirmRiftLatch(game, now) {
  const A = game.riftAim; if (!riftStepReady(game)) return false; // its message says when it is back; the mode stays
  const P = A?.preview || game.riftAimPreview(now, true); // MOVE_CAMERA (round 3): the reticle that was shown, not the crosshair read afresh (what you see is what you get)
  if (!P?.ok) { game.message = AIM_LATCH.riftNowhere; game.riftAimMark = { x: P?.x ?? 0, y: P?.y ?? 0, z: null, ok: false, life: RIFT_AIM.mark, max: RIFT_AIM.mark }; return false; }
  game.riftAim = null; const ok = riftStepAimed(game, now, P, P.air);
  if (!ok) { game.riftAim = A; return false; }
  game.riftFlashAt = now; const p = game.player; game.riftAimMark = { x: p.x + .5, y: p.y + .75, z: null, ok: true, life: RIFT_AIM.mark, max: RIFT_AIM.mark }; return true;
}
// Shadow Clone's aim mode: where the crosshair's ray meets the world within SHADOW_CLONE.distance (flat; a look into the sky is the
// ground under its point), and whether she could stand there. One record, refreshed at most every RIFT_AIM_PLAY.previewEvery.
export function cloneLookPreview(game, now = game.lastUpdateNow || 0, force = false) {
  const L = game.cloneLook; if (!L) return null; const P = L.preview;
  if (!force && L.due > 0) return P; L.due = RIFT_AIM_PLAY.previewEvery;
  const at = L.pin || game.aimCameraPoint?.(SHADOW_CLONE.distance), p = game.player; P.pin = !!L.pin; // AIM_TAP: a tapped point holds the aim
  if (!at) { P.ok = false; L.shown = false; return P; }
  P.x = at.x; P.y = at.y; L.shown = true; const ox = at.x - (p.x + .5), oy = at.y - (p.y + .75); P.ox = ox; P.oy = oy; P.level = Number.isFinite(at.air) ? null : Number.isFinite(at.level) ? at.level : null;
  P.ok = cloneSpotOk(game, ox, oy, P.level, now); P.ax = L.pin ? L.pin.ax ?? at.x : at.x; P.ay = L.pin ? L.pin.ay ?? at.y : at.y; P.missed = !!L.pin?.missed;
  return P;
}
// AIM_SURFACE: can the shadow stand `ox, oy` from her feet, on the surface at `level` when the aim names one (constellation.ts
// RIFT_AIM_SURFACE: that surface or nothing, never the ground under a deck), else on the ground there (game.canStand)?
function cloneSpotOk(game, ox, oy, level, now) {
  const p = game.player; if (!(Math.hypot(ox, oy) <= SHADOW_CLONE.distance + 1e-6)) return false;
  if (level == null || !game.blinkFooting) return !!game.glyphWorld(now).canStand(p.x + ox, p.y + oy);
  const T = RIFT_AIM_SURFACE.tol, from = Number(game.playerLevel?.(true)) || 0; if (level > from + CLONE_SURFACE.rise + T) return false; // late-spells.ts CLONE_SURFACE: no higher than her own rise
  const f = game.blinkFooting(p.x + ox, p.y + oy, level, T); return !!f && f.level >= level - T - 1e-6;
}
export function openCloneLook(game, slot, now = game.lastUpdateNow || 0) { game.cloneLook = { slot, due: 0, pin: null, preview: { x: 0, y: 0, ox: 0, oy: 0, ok: false, level: null, pin: false, ax: 0, ay: 0, missed: false } }; game.message = AIM_LATCH.clone; cloneLookPreview(game, now, true); }
export function tickCloneLook(game, dt, now) { const L = game.cloneLook; if (!L) return; if (!game.aimCameraLive?.()) { cancelAimModes(game, "view"); return; } L.due -= dt; if (L.due <= 0) cloneLookPreview(game, now, true); }
// The latched clone confirmed: cast through the slot (its cooldown and cost), standing at the crosshair's point; red stays.
function confirmCloneLatch(game, slot, now) {
  const L = game.cloneLook, p = game.player; let P = L?.preview;
  if (P && L.shown) { const ox = P.x - (p.x + .5), oy = P.y - (p.y + .75); P.ox = ox; P.oy = oy; P.ok = P.ok && cloneSpotOk(game, ox, oy, P.level ?? null, now); } // MOVE_CAMERA (round 3): the point that was shown, from where she stands now
  else P = cloneLookPreview(game, now, true);
  if (!P?.ok) { game.message = AIM_LATCH.cloneNowhere; return false; }
  game._cloneTarget = P; let ok = false; try { ok = game.castSlot(slot, now); } finally { game._cloneTarget = null; }
  if (ok) game.cloneLook = null; return ok; // a cooldown still running: its message, and the mode stays
}

// AIM_TAP (Tim, 2026-12-28, climbing a great tree on his phone: "I can't tap on something and aim. It always tries to make me move this
// white reticle into position, and it's not very reliable"): a tap on the world while Close View's aim mode is open (AIM_LATCH:
// riftAim.latched or cloneLook) aims where the finger is. `at` is the surface under the tap ({ x, y } the feet's point, its drawn `z`
// and `level`, close-view.ts closeViewTapPick; or the standard view's standardAimPick), or a point in the air (`air` levels).
// - A spot the spell can take exactly (within its reach, on the surface tapped) is taken at once: the step goes there, or the
//   shadow is set there (costs and cooldowns as the button's confirm).
// - Otherwise (past the reach, a wall, no footing, too high) nothing is spent: the aim is pinned to the nearest point along the line
//   from her feet that it can take (`back` tiles at a time; Rift Step's own walk-back, RIFT_AIM_PLAY; neither drops more than
//   RIFT_AIM_SURFACE.walkDrop under both her and the surface tapped), its reticle shown there with a
//   small red mark on the spot tapped and a message saying why; a tap on the pinned reticle (within `confirm` tiles) or the button
//   confirms it. With no such point the reticle is red at the tap and the message says why. A new tap re-aims.
// In Close View the pinned point holds the aim (the crosshair yields to it) until another tap, the confirm or a close; the camera
// looks round freely meanwhile. The standard view's armed taps (RIFT_AIM, CLONE_AIM) keep their rule (the tap takes the point,
// met at the reach). Runtime only (riftAim.pin, cloneLook.pin).
export const AIM_TAP = Object.freeze({ confirm: .7, back: .25,
  riftFar: "Rift Step reaches {reach} tiles: marked the farthest point that way. Tap it or press Rift Step to go.",
  riftBlocked: "Rift Step cannot stand there: marked the nearest spot it can. Tap it or press Rift Step to go.",
  riftNone: "Rift Step cannot reach there, nor anywhere on the way.",
  cloneFar: "Your shadow goes {reach} tiles at most: marked the farthest spot that way. Tap it or press Shadow Clone to send it.",
  cloneBlocked: "Your shadow cannot stand there: marked the nearest spot it can. Tap it or press Shadow Clone to send it.",
  cloneNone: "Your shadow cannot stand there, nor anywhere on the way." });
// Is an aim open that a world tap should go to (main.ts and the Proving Ground's worldtap)?
export function aimTapWanted(game) { return !!(game.riftAim?.latched || game.cloneLook); }
// The reach a tap's pick needs (the air point's distance), for the open aim.
export function aimTapReach(game) { return game.cloneLook ? SHADOW_CLONE.distance : game.riftReach(); }
const nearPin = (P, at) => !!P && P.ok && Math.hypot(at.x - P.x, at.y - P.y) <= AIM_TAP.confirm;
// The tap. True when it took it (always, while an aim is open).
export function aimTap(game, at, now = game.lastUpdateNow || 0) {
  if (!at || !Number.isFinite(at.x) || !Number.isFinite(at.y)) return false;
  if (game.cloneLook) return cloneAimTap(game, at, now);
  const A = game.riftAim; if (!A?.latched) return false;
  if (A.pin && nearPin(A.preview, at)) { riftConfirm(game, now); return true; } // the pinned reticle tapped: the confirm (confirmRiftLatch)
  if (!riftStepReady(game)) return true; // its message says when it is back; the aim stays
  const air = Number.isFinite(at.air) ? at.air : null, level = air == null && Number.isFinite(at.level) ? at.level : null;
  const c = riftAimResolve(game, { x: at.x, y: at.y, level }, now, air);
  if (c.ok && !c.missed && Math.hypot(c.point.x - at.x, c.point.y - at.y) < .05) { A.pin = { x: at.x, y: at.y, z: Number.isFinite(at.z) ? at.z : null, air, level }; A.due = 0; game.riftAimPreview(now, true); riftConfirm(game, now); return true; } // exactly there: go (the button's own confirm, its costs)
  A.pin = { x: at.x, y: at.y, z: Number.isFinite(at.z) ? at.z : null, air, level }; A.due = 0; const P = game.riftAimPreview(now, true); // pinned: the reticle at the nearest point it can take
  const far = Math.hypot(at.x - (game.player.x + .5), at.y - (game.player.y + .75)) > game.riftReach() + 1e-6;
  game.message = !P?.ok ? AIM_TAP.riftNone : (far ? AIM_TAP.riftFar : AIM_TAP.riftBlocked).replace("{reach}", String(game.riftReach()));
  if (!P?.ok) game.riftAimMark = { x: at.x, y: at.y, z: Number.isFinite(at.z) ? at.z : null, ok: false, life: RIFT_AIM.mark, max: RIFT_AIM.mark };
  return true;
}
// The aim's confirm through the slot holding Rift Step (A, B, C, D: its own cast, costs and passives), else the skill itself.
function riftConfirm(game, now) { for (const q of ["a", "b", "c", "d"]) { if (slotTool(game.save, q)) continue; const c = slotted(game.save, q); if (c?.kind === "skill" && c.id === "rift-step") return game.castSlot(q, now); } return game.castCost(game.activateApertureSkill("rift-step")); }
// Shadow Clone's tap: exactly there when she can stand there, else the nearest spot along the line (pinned).
function cloneAimTap(game, at, now) {
  const L = game.cloneLook, p = game.player, fx = p.x + .5, fy = p.y + .75;
  if (L.pin && nearPin(L.preview, at)) return confirmCloneLatch(game, L.slot, now) || true;
  const level = Number.isFinite(at.air) ? null : Number.isFinite(at.level) ? at.level : null, ox = at.x - fx, oy = at.y - fy, dist = Math.hypot(ox, oy);
  if (cloneSpotOk(game, ox, oy, level, now)) { L.pin = null; const P = L.preview; P.x = at.x; P.y = at.y; P.ox = ox; P.oy = oy; P.level = level; P.ok = true; P.pin = false; P.missed = false; L.shown = true; L.due = RIFT_AIM_PLAY.previewEvery;
    game._cloneTarget = P; let ok = false; try { ok = game.castSlot(L.slot, now); } finally { game._cloneTarget = null; } if (ok) game.cloneLook = null; return true; } // a cooldown still running: its message, and the mode stays
  // the nearest spot she can stand on along the line (from the reach, or the tap, back toward her feet)
  const D = SHADOW_CLONE.distance, from = Number(game.playerLevel?.(true)) || 0, floor = Math.min(from, level ?? from) - RIFT_AIM_SURFACE.walkDrop; let best = null; // as Rift Step's walk-back: never a spot far under both her and the surface tapped (the forest floor under a canopy)
  for (let d = Math.min(dist, D); d >= AIM_TAP.back * .5; d -= AIM_TAP.back) { const k = dist > 0 ? d / dist : 0, x = fx + ox * k, y = fy + oy * k;
    const f = game.blinkFooting ? game.blinkFooting(x - .5, y - .75, level ?? from, CLONE_SURFACE.rise) : null, lv = f ? f.level : null;
    if (lv != null && lv < floor - 1e-6) continue;
    if (cloneSpotOk(game, x - fx, y - fy, lv, now)) { best = { x, y, level: lv }; break; } }
  const far = dist > D + 1e-6;
  L.pin = best ? { x: best.x, y: best.y, z: null, air: null, level: best.level, ax: at.x, ay: at.y, missed: true } : { x: at.x, y: at.y, z: null, air: null, level, ax: at.x, ay: at.y, missed: false };
  L.due = 0; cloneLookPreview(game, now, true);
  game.message = !best ? AIM_TAP.cloneNone : (far ? AIM_TAP.cloneFar : AIM_TAP.cloneBlocked).replace("{reach}", String(D));
  return true;
}
