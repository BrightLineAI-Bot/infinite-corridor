// Spells leave game.ts (part 3; Tim, 2026-12-05: a behaviour-identical split). The Shadow Clone's runtime (late-spells.ts holds
// its numbers and geometry): the cast and the swap into it (castShadowClone), the charge while its button is held
// (tickCloneCharge, steerCloneCharge), the tap that places it (placeShadowClone, cloneAimArmed, cloneAimPoint), its copy of a
// swing toward the locked target (cloneAimFrom, cloneSwing) and the Echo in its own sockets (cloneEchoesNow, cloneEchoShot; the
// queued "cloneStrike"/"cloneShot" glyph timers still fire from game.ts); and the spell-state queries the Lattice fields read
// (shadowCloneActive, ownSpellFx, spellRunning, inOwnField, spellbladeOn). Each function takes the Game first and calls every
// Game method through `game.` (tests and the Proving Ground replace some on the instance); game.ts keeps a one-line delegating
// method of the same name for each. This module never imports game.ts and holds no state: `shadowClone`, `cloneAim`,
// `cloneAimLeft`, `_cloneAimAt` and `glyphTimers` stay on the Game under the same names. game.ts locals reach it as Game
// methods: armorBonus (armorGlyphBonus), derivedStats (characterStats), attackHits (primaryAttackHits), alertFoe (alertEnemy).
import { SHADOW_CLONE, CLONE_AIM, chargeDistance, clampPlacement, cloneEchoes, cloneOffset, clonePosition } from "./late-spells.js?v=r1188-50ee4e7162f7";
import { FIELD, FIELD_PASSIVES, fieldOn } from "./lattice-fields.js?v=r1188-50ee4e7162f7";
import { SPELLS } from "./items.js?v=r1188-50ee4e7162f7";
import { echoEvent } from "./echoes.js?v=r1188-50ee4e7162f7";
import { imbueSpark } from "./brawler-spells.js?v=r1188-50ee4e7162f7";
import { mapWidth } from "./tool-kit.js?v=r1188-50ee4e7162f7";
import { pairingMods } from "./spell-slots.js?v=r1188-50ee4e7162f7";
import { unharmablePerson } from "./townsfolk.js?v=r1188-50ee4e7162f7";
import { wayfarerDamage } from "./combat.js?v=r1188-50ee4e7162f7";

export const CLONE_HIT = Object.freeze({ melee: true, clone: true }); // the Shadow Clone's swing (cloneSwing): a melee source (hit-cast-passives.ts isMeleeSource)

// Release 365 (late-spells.ts): the Shadow Clone. A press deploys it; a press while it lasts carries you to it.
export function shadowCloneActive(game, now = game.lastUpdateNow || 0) { return !!game.shadowClone && now < game.shadowClone.until; }
// Release 515 (lattice-fields.ts): your own spells in play, and the lingering ones (fields) you stand in.
export function ownSpellFx(game, lingering = false) { return (game.effects || []).filter((e) => e.glyphHost === "spell" && !e.hostile && !e.vortexPulse /* a Cripple Vortex pulse: the aura's blow, not a field (spell-cast.ts vortexPulse) */ && !(e.delay > 0) && e.life > 0 && (!lingering || (e.radius > 0 && ((SPELLS[e.glyphSpell]?.lifetime || 0) >= FIELD.minLife || String(e.id).endsWith("-vortex"))))); }
export function spellRunning(game, now = game.lastUpdateNow || 0) { return now < (game.aegisUntil || 0) || now < (game.boxingUntil || 0) || !!game.orbit || (game.shadowCloneActive(now) && !game.shadowClone.marginalia && !game.shadowClone.boxing) || game.ownSpellFx().length > 0; }
export function inOwnField(game) { const p = game.player, x = p.x + .5, y = p.y + .45; return game.ownSpellFx(true).some((e) => Math.hypot(e.x - x, e.y - y) <= e.radius); }
export function spellbladeOn(game, now = game.lastUpdateNow || 0) { return fieldOn(game.save, "spellblade") && game.spellRunning(now); }
export function castShadowClone(game, spell, cds, key, now = game.lastUpdateNow || 0) {
  if (game.shadowCloneActive(now) && !game.shadowClone.boxing) { // release 503: a Shadow Boxing echo is replaced, not stepped into
    if (game.shadowClone.charging) game.tickCloneCharge(false, now); // release 417
    const origin={x:game.player.x+.5,y:game.player.y+.45},sourceUntil=game.shadowClone.until,at = clonePosition(game.player, game.shadowClone), w = game.glyphWorld(now);
    if (!w.canStand(at.x, at.y)) { game.shadowClone.blockedUntil = now + SHADOW_CLONE.blockedFor * 1000; game.message = "Blocked: you cannot stand where your shadow is."; return false; }
    (game.glyphVisuals ||= []).push({ kind: "arc", x: game.player.x + .5, y: game.player.y + .45, tx: at.x + .5, ty: at.y + .45, color: "#7a5fc0", life: .3, max: .3 });
    game.player.x = at.x; game.player.y = at.y; game.player.invulnerableUntil = Math.max(game.player.invulnerableUntil || 0, now + 150);
    game.recordCastVisual(spell.id,{},'swap',{origin,target:{x:at.x+.5,y:at.y+.45},aim:{x:at.x+.5-origin.x,y:at.y+.45-origin.y},sourceUntil});
    game.shadowClone = null; game.cloneAim = false; game.message = "You step into your shadow."; game.sync(); return true;
  }
  if ((cds[key] || 0) > 0) { game.message = `${spell.name} recovers in ${Math.ceil(cds[key])}s.`; return false; }
  const o = cloneOffset(game.movingNow ? game.player.lastMoveVector : null, game.save.lastAim, SHADOW_CLONE.near); // release 417: right next to you
  game.shadowClone = { ox: o.x, oy: o.y, until: now + spell.lifetime * 1000 }; game.cloneAim = false;
  if (game.castAction) game.shadowClone.charging = { action: game.castAction, start: now, dir: { x: o.x / SHADOW_CLONE.near, y: o.y / SHADOW_CLONE.near } };
  cds[key] = spell.cooldown * game.glyphLoadout("spell", spell.id).mods.cooldown /* release 467 (Codex audit I002): Heavy and Swift count */ * (1 - pairingMods(game.save).cooldown) * (1 - game.armorBonus().spellCooldown);
  {const origin={x:game.player.x+.5,y:game.player.y+.45},at=clonePosition(game.player,game.shadowClone);game.recordCastVisual(spell.id,{},'create',{origin,target:{x:at.x+.5,y:at.y+.45},aim:{x:at.x+.5-origin.x,y:at.y+.45-origin.y},sourceUntil:game.shadowClone.until});}
  echoEvent(game, "spell", now);
  game.message = game.shadowClone.charging ? "Hold to send your shadow farther; let go to set it." : "Your shadow stands beside you. Cast again to step into it.";
  return true;
}
// Release 417: while the button that cast it is held, the shadow travels over the floor (behind you while you move, else on
// its way out); letting go settles the clone where the shadow is. `held` is whether that button is still down.
export function tickCloneCharge(game, held, now = game.lastUpdateNow || 0) {
  const c = game.shadowClone?.charging; if (!c) return;
  if (held) {
    if (game.movingNow && game.player.lastMoveVector && !c.aimed) { const v = game.player.lastMoveVector, m = Math.hypot(v.x, v.y) || 1; c.dir = { x: -v.x / m, y: -v.y / m }; } // aimed by a drag (CLONE_AIM): it goes where the drag points
    const d = Math.min(chargeDistance((now - c.start) / 1000), c.aimed ? Math.max(SHADOW_CLONE.near, c.cap) : Infinity); game.shadowClone.ox = c.dir.x * d; game.shadowClone.oy = c.dir.y * d;
    const v=game.player.castVisual;if(v?.spellKind==='shadow-clone'&&v.variant==='create'&&v.sourceUntil===game.shadowClone.until){const at=clonePosition(game.player,game.shadowClone),target={x:at.x+.5,y:at.y+.45},dx=target.x-v.origin.x,dy=target.y-v.origin.y,m=Math.hypot(dx,dy)||1;game.player.castVisual={...v,target,aim:{...v.aim,x:dx/m,y:dy/m}};}return;
  }
  {const v=game.player.castVisual;if(v?.spellKind==='shadow-clone'&&v.variant==='create'&&v.sourceUntil===game.shadowClone.until){const at=clonePosition(game.player,game.shadowClone),target={x:at.x+.5,y:at.y+.45},dx=target.x-v.origin.x,dy=target.y-v.origin.y,m=Math.hypot(dx,dy)||1;game.player.castVisual={...v,target,aim:{...v.aim,x:dx/m,y:dy/m}};}}
  delete game.shadowClone.charging; game.shadowClone.until += now - c.start; game.message = "Your shadow settles there. Cast again to step into it.";
  if (!c.aimed && (now - c.start) / 1000 >= CLONE_AIM.hold) { game.cloneAim = true; game.cloneAimLeft = CLONE_AIM.window; game.message = CLONE_AIM.armed; } // CLONE_AIM: a hold with no drag arms the tap, as Rift Step's does
}
// A tap while the clone waits to be set places it there (up to SHADOW_CLONE.placeRange away). True when it took the tap.
export function placeShadowClone(game, x, y, now = game.lastUpdateNow || 0) {
  if (!game.cloneAim || !game.shadowCloneActive(now)) { game.cloneAim = false; return false; }
  const o = clampPlacement(x - (game.player.x + .5), y - (game.player.y + .45));
  Object.assign(game.shadowClone, { ox: o.x, oy: o.y }); game.cloneAim = false; game.cloneAimLeft = 0; game.message = "Your shadow settles there.";
  return true;
}
// CLONE_AIM: is the clone's tap armed, and where is it (the reticle: the clone's feet and the reach of a placement; one object,
// reused)?
export function cloneAimArmed(game, now = game.lastUpdateNow || 0) { return !!game.cloneAim && game.shadowCloneActive(now) && !game.shadowClone.charging; }
export function cloneAimPoint(game) { const c = game.shadowClone; if (!c) return null; const P = game._cloneAimAt || (game._cloneAimAt = { x: 0, y: 0, range: SHADOW_CLONE.placeRange }); P.x = game.player.x + c.ox + .5; P.y = game.player.y + c.oy + .75; P.range = SHADOW_CLONE.placeRange; return P; }
// CLONE_AIM: while the button that cast the clone is held, a drag from it points where the shadow travels (any direction; its
// length, of CLONE_AIM.dragPx, is the share of the full distance it goes).
export function steerCloneCharge(game, input) {
  const c = game.shadowClone?.charging; if (!c) return; const g = input?.aimDrag?.(c.action); if (!g || Math.hypot(g.x, g.y) < CLONE_AIM.dragDead) return;
  const w = game.aimDragWorld(g.x, g.y, CLONE_AIM.dragPx); if (!w) return; const m = Math.hypot(w.x, w.y) || 1; c.dir = { x: w.x / m, y: w.y / m }; c.cap = Math.min(1, m) * SHADOW_CLONE.distance; c.aimed = true;
}
// Release 387: from the clone's place, the way to the locked target (null with none).
export function cloneAimFrom(game, at) {
  const e = game.lockedTarget(); if (!e || e.untargetable || e.hidden) return null;
  const dx = e.x + .5 - (at.x + .5), dy = e.y + .45 - (at.y + .45), m = Math.hypot(dx, dy) || 1; return { x: dx / m, y: dy / m };
}
// The clone's copy of a swing: the same blow from where it stands, at `share` of the damage (release 387: toward the
// locked target when there is one).
// Tim (2026-11-19): the clone's swing is a melee source (hit-cast-passives.ts isMeleeSource, CLONE_HIT): it gets what her own
// swing gets, at SHADOW_CLONE.share: Spellblade's damage, armor Volatile, Imbue Weapon's magic share, Ember Skin, Arcane Edge (a
// clone blow in the same attack rides the charge her blow took; alone it takes one), Pocket Time, Power Aegis, a Tesseract's
// melee heal. Reach: a copy of her swing (`profile`) already carries hers (Ember Form, Spellblade); the clone's own arc (`arc`:
// BRAWLER_ECHO.cloneArc, with the fists and the melee tools) is stretched here as a punch is.
export function cloneSwing(game, profile, dir, now, scale = 1, arc = false, bonusScale = 1, echoed = false) { // bonusScale: a primary swing's glyph damage on the weapon bonus (swingBonus); echoed: the Shadow Clone's own Echo of a swing (late-spells.ts cloneEchoes)
  if (!game.shadowCloneActive(now) || game.shadowClone.charging) return;
  const blade = game.spellbladeOn(now), SB = FIELD_PASSIVES.spellblade;
  if (arc) profile = { ...profile, range: (profile.range + (blade ? SB.reach : 0)) * (1 + game.derivedStats().skillReach) };
  const at = clonePosition(game.player, game.shadowClone), body = { ...game.player, x: at.x, y: at.y }; dir = game.cloneAimFrom(at) || dir;
  const hits = game.attackHits(body, game.enemies.filter((e) => !e.untargetable), game.map, mapWidth(game.map, game.area), profile, dir);
  const share = SHADOW_CLONE.share * scale, mult = (1 + game.armorBonus().attackDamage) * (blade ? 1 + SB.damage : 1) * game.emberScale() /* Ember Form's share (2026-11-29) */, imbue = Math.round(game.imbueBonus(now) * share);
  for (const e of hits) { if (unharmablePerson(e) || e.dead) continue; game.alertFoe(e); const before = Math.max(0, e.hp); e.hp -= wayfarerDamage(Math.max(1, Math.round((profile.damage + game.weaponBonus() * bonusScale) * mult * share)) + imbue); if (imbue > 0) imbueSpark(game, e.x + .5, e.y + .45, now); e.hitFlash = .18; if (e.hp <= 0 && !e.dead) { e.dead = true; game.defeatEnemy(e); } const dealt = Math.max(0, before - Math.max(0, e.hp)); game.landHit(e, dealt, now, CLONE_HIT); if (dealt > 0) game.tesseractHitHeal("melee", now, e); } // the clone's blow is hers: an on-hit Echo hit, and melee
  game.shadowClone.swingUntil = now + 240; game.shadowClone.swingDir = { x: dir.x, y: dir.y };
  if (!echoed) for (const c of game.cloneEchoesNow("melee") || []) (game.glyphTimers ||= []).push({ at: now + c.delay, kind: "cloneStrike", profile, dir: { x: dir.x, y: dir.y }, scale: scale * c.share, bonusScale }); // Echo in the Shadow Clone (late-spells.ts cloneEchoes): `profile` is already stretched
}
// Echo in the Shadow Clone's own sockets: [{ delay, share }] for a blow of `host` ("melee" a swing, "tool" a shot), or null (no
// Echo there, or no cast clone out: a Shadow Boxing echo and a Marginalia shadow take none).
export function cloneEchoesNow(game, host, now = game.lastUpdateNow || 0) { const c = game.shadowClone; return game.shadowCloneActive(now) && !c.charging && !c.boxing && !c.marginalia ? cloneEchoes(game.glyphLoadout("spell", "shadow-clone"), host) : null; }
// The clone's tool shot `shot` just fired: its Echo copies, queued (glyphTimers "cloneShot"; each fires from where the clone stands then).
export function cloneEchoShot(game, shot, now = game.lastUpdateNow || 0) { for (const c of game.cloneEchoesNow("tool", now) || []) (game.glyphTimers ||= []).push({ at: now + c.delay, kind: "cloneShot", shot: { ...shot, id: `${shot.id}-echo`, hits: {}, age: 0, damage: Math.max(1, Math.round(shot.damage * c.share)), echo: true } }); }
