// Spells leave game.ts (part 3; Tim, 2026-12-05: a behaviour-identical split). The Shadow Clone's runtime (late-spells.ts holds
// its numbers and geometry): the cast and the swap into it (castShadowClone), the charge while its button is held
// (tickCloneCharge, steerCloneCharge), the tap that places it (placeShadowClone, cloneAimArmed, cloneAimPoint), its copy of a
// swing toward the locked target (cloneAimFrom, cloneSwing; with the Driver's Whip a lash and its crack: cloneLashFoe,
// cloneCrackBlow) and the Echo in its own sockets (cloneEchoesNow, cloneEchoShot; the
// queued "cloneStrike"/"cloneShot" glyph timers still fire from game.ts); and the spell-state queries the Lattice fields read
// (shadowCloneActive, ownSpellFx, spellRunning, inOwnField, spellbladeOn; Aura Shards' ownAura, auraLive, auraRadius). Each function takes the Game first and calls every
// Game method through `game.` (tests and the Proving Ground replace some on the instance); game.ts keeps a one-line delegating
// method of the same name for each. This module never imports game.ts and holds no state: `shadowClone`, `cloneAim`,
// `cloneAimLeft`, `_cloneAimAt` and `glyphTimers` stay on the Game under the same names. game.ts locals reach it as Game
// methods: armorBonus (armorGlyphBonus), derivedStats (characterStats), attackHits (primaryAttackHits), alertFoe (alertEnemy).
import { relicSpellDuration } from "./relic-armor.js?v=r1452-5d1ae7421eba"; // relic armour (2026-12-24)
import { SHADOW_CLONE, CLONE_SURFACE, CLONE_AIM, chargeDistance, clampPlacement, cloneEchoes, cloneOffset, clonePosition } from "./late-spells.js?v=r1452-5d1ae7421eba";
import { FIELD, FIELD_PASSIVES, AURA_SHARDS, fieldOn } from "./lattice-fields.js?v=r1452-5d1ae7421eba";
import { SPELLS } from "./items.js?v=r1452-5d1ae7421eba";
import { echoEvent } from "./echoes.js?v=r1452-5d1ae7421eba";
import { imbueSpark } from "./brawler-spells.js?v=r1452-5d1ae7421eba";
import { mapWidth } from "./tool-kit.js?v=r1452-5d1ae7421eba";
import { pairingMods } from "./spell-slots.js?v=r1452-5d1ae7421eba";
import { unharmablePerson } from "./townsfolk.js?v=r1452-5d1ae7421eba";
import { wayfarerDamage } from "./combat.js?v=r1452-5d1ae7421eba";
import { DRIVERS_WHIP, isDriversWhip, castLash, lashFirstHits } from "./drivers-whip.js?v=r1452-5d1ae7421eba";
import { RIFT_AIM_SURFACE } from "./constellation.js?v=r1452-5d1ae7421eba";

export const CLONE_HIT = Object.freeze({ melee: true, clone: true }); // the Shadow Clone's swing (cloneSwing): a melee source (hit-cast-passives.ts isMeleeSource)

// Release 365 (late-spells.ts): the Shadow Clone. A press deploys it; a press while it lasts carries you to it.
export function shadowCloneActive(game, now = game.lastUpdateNow || 0) { return !!game.shadowClone && now < game.shadowClone.until; }
// Release 515 (lattice-fields.ts): your own spells in play, and the lingering ones (fields) you stand in.
// Phone performance audit (2026-12-12): one test per effect (ownFx), so spellRunning and inOwnField walk the list without building
// one (they run every frame with Wellspring or Sanctum held, and on every shot with Charged Air); ownSpellFx still returns the list.
function ownFx(e, lingering) { return e.glyphHost === "spell" && !e.hostile && !e.vortexPulse /* a Cripple Vortex pulse: the aura's blow, not a field (spell-cast.ts vortexPulse) */ && !(e.delay > 0) && e.life > 0 && (!lingering || (e.radius > 0 && ((SPELLS[e.glyphSpell]?.lifetime || 0) >= FIELD.minLife || String(e.id).endsWith("-vortex")))); }
export function ownSpellFx(game, lingering = false) { return (game.effects || []).filter((e) => ownFx(e, lingering)); }
export function spellRunning(game, now = game.lastUpdateNow || 0) { return now < (game.aegisUntil || 0) || now < (game.boxingUntil || 0) || !!game.orbit || (game.shadowCloneActive(now) && !game.shadowClone.marginalia && !game.shadowClone.boxing) || ownAura(game, now) !== null /* Aura Shards: an aura counts */ || anyOwnFx(game); }
export function inOwnField(game) { if (ownAura(game) !== null) return true; /* Aura Shards: an aura is a field centred on her */ const p = game.player, x = p.x + .5, y = p.y + .45, L = game.effects; if (!L) return false; for (let i = 0; i < L.length; i++) { const e = L[i]; if (ownFx(e, true) && Math.hypot(e.x - x, e.y - y) <= e.radius) return true; } return false; }
// Is any of her own spells in play (ownSpellFx().length > 0, without the list)?
function anyOwnFx(game) { const L = game.effects; if (!L) return false; for (let i = 0; i < L.length; i++) if (ownFx(L[i], false)) return true; return false; }
// Aura Shards (lattice-fields.ts AURA_SHARDS; Tim, 2026-12-12): with `field:aura-shards` held, the first aura of hers still lasting
// (its spell id), else null; always null without the passive. An aura counts as one of her own lingering spell fields, centred on
// her (inOwnField: she is always inside it) and as a spell running (spellRunning). Drift Field reads ownSpellFx(true), placed
// fields only: an aura already goes with her. Allocates nothing (a fixed id list, read in order).
const AURA_IDS = Object.freeze(Object.keys(AURA_SHARDS.auras));
export function auraLive(game, id, now = game.lastUpdateNow || 0) { const A = AURA_SHARDS.auras[id]; if (!A) return false; const v = game[A.clock]; return A.record ? !!v && v.left > 0 : now < (Number(v) || 0); }
export function ownAura(game, now = game.lastUpdateNow || 0) { if (!fieldOn(game.save, AURA_SHARDS.id)) return null; for (let i = 0; i < AURA_IDS.length; i++) if (auraLive(game, AURA_IDS[i], now)) return AURA_IDS[i]; return null; }
// The aura `id`'s field radius now (tiles round her centre): a record's own (Cripple Vortex, grown by Pierce), else the table's.
export function auraRadius(game, id) { const A = AURA_SHARDS.auras[id]; if (!A) return 0; const r = A.record ? Number(game[A.clock]?.radius) : 0; return r > 0 ? r : A.radius; }
export function spellbladeOn(game, now = game.lastUpdateNow || 0) { return fieldOn(game.save, "spellblade") && game.spellRunning(now); }
export function castShadowClone(game, spell, cds, key, now = game.lastUpdateNow || 0) {
  if (game.shadowCloneActive(now) && !game.shadowClone.boxing) { // release 503: a Shadow Boxing echo is replaced, not stepped into
    if (game.shadowClone.charging) game.tickCloneCharge(false, now); // release 417
    const origin={x:game.player.x+.5,y:game.player.y+.45},sourceUntil=game.shadowClone.until,at = clonePosition(game.player, game.shadowClone), w = game.glyphWorld(now);
    const F = cloneFooting(game, at), from = cloneFrom(game); // AIM_SURFACE: on a map with decks (or a shadow set on a surface) she arrives on the surface the shadow stands on
    if (F === false || (F === null && !w.canStand(at.x, at.y))) { game.shadowClone.blockedUntil = now + SHADOW_CLONE.blockedFor * 1000; game.message = F === false && game.shadowClone.dz > CLONE_SURFACE.rise + RIFT_AIM_SURFACE.tol ? CLONE_SURFACE.high : "Blocked: you cannot stand where your shadow is."; return false; }
    (game.glyphVisuals ||= []).push({ kind: "arc", x: game.player.x + .5, y: game.player.y + .45, tx: at.x + .5, ty: at.y + .45, color: "#7a5fc0", life: .3, max: .3 });
    game.player.x = at.x; game.player.y = at.y; game.player.invulnerableUntil = Math.max(game.player.invulnerableUntil || 0, now + 150);
    if (F && game.landBlink) game.landBlink(F, from, now); // stands on it (a deck too), or falls from where she was by the ordinary rule, as Rift Step does
    game.recordCastVisual(spell.id,{},'swap',{origin,target:{x:at.x+.5,y:at.y+.45},aim:{x:at.x+.5-origin.x,y:at.y+.45-origin.y},sourceUntil});
    game.shadowClone = null; game.cloneAim = false; game.message = "You step into your shadow."; game.sync(); return true;
  }
  if ((cds[key] || 0) > 0) { game.message = `${spell.name} recovers in ${Math.ceil(cds[key])}s.`; return false; }
  const o = cloneOffset(game.movingNow ? game.player.lastMoveVector : null, game.save.lastAim, SHADOW_CLONE.near); // release 417: right next to you
  game.shadowClone = { ox: o.x, oy: o.y, until: now + spell.lifetime * 1000 * relicSpellDuration(game.save) /* relic-armor.ts: the Timemaster's Garb */ }; game.cloneAim = false;
  const aimed = game._cloneTarget; if (aimed) { game.shadowClone.ox = aimed.ox; game.shadowClone.oy = aimed.oy; setCloneLevel(game, aimed.level); } // AIM_LATCH: the aim mode's confirm sets it at the crosshair (no charge); AIM_SURFACE: on the surface under it
  if (game.castAction && !aimed) game.shadowClone.charging = { action: game.castAction, start: now, dir: { x: o.x / SHADOW_CLONE.near, y: o.y / SHADOW_CLONE.near } };
  cds[key] = spell.cooldown * game.glyphLoadout("spell", spell.id).mods.cooldown /* release 467 (Codex audit I002): Heavy and Swift count */ * (1 - pairingMods(game.save).cooldown) * (1 - game.armorBonus().spellCooldown);
  {const origin={x:game.player.x+.5,y:game.player.y+.45},at=clonePosition(game.player,game.shadowClone);game.recordCastVisual(spell.id,{},'create',{origin,target:{x:at.x+.5,y:at.y+.45},aim:{x:at.x+.5-origin.x,y:at.y+.45-origin.y},sourceUntil:game.shadowClone.until});}
  echoEvent(game, "spell", now);
  game.message = game.shadowClone.charging ? "Hold to send your shadow farther; let go to set it." : aimed ? "Your shadow stands at the crosshair. Cast again to step into it." : "Your shadow stands beside you. Cast again to step into it.";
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
export function placeShadowClone(game, x, y, now = game.lastUpdateNow || 0, level = null) {
  if (!game.cloneAim || !game.shadowCloneActive(now)) { game.cloneAim = false; return false; }
  const named = level != null && Number.isFinite(Number(level)), feet = named ? .75 : .45, dx = x - (game.player.x + .5), dy = y - (game.player.y + feet), o = clampPlacement(dx, dy); // AIM_SURFACE: a named surface's point is the feet's own (its feet land on the reticle)
  Object.assign(game.shadowClone, { ox: o.x, oy: o.y }); game.cloneAim = false; game.cloneAimLeft = 0; game.message = "Your shadow settles there.";
  setCloneLevel(game, named && Math.hypot(o.x - dx, o.y - dy) < 1e-6 ? level : null); // the surface tapped (not when the tap was past the range: then the surface under it)
  return true;
}
// AIM_SURFACE (constellation.ts RIFT_AIM_SURFACE; Tim, 2026-12-25): the shadow stands on a surface, not only a point. `dz` (levels, on
// game.shadowClone, additive, in the exact-resume snapshot with the clone) is that surface's height over where she stood when it was set; the shadow keeps
// its offset from her (late-spells.ts clonePosition), and its height with it. Set from a named surface (a tap in the standard view on
// the deck or bough drawn there, Close View's crosshair on one); none named, the highest surface under her own height.
function cloneFrom(game) { const v = Number(game.playerLevel?.(true)); return Number.isFinite(v) ? v : 0; }
function setCloneLevel(game, level) { const c = game.shadowClone; if (!c) return; if (level != null && Number.isFinite(Number(level))) c.dz = Number(level) - cloneFrom(game); else delete c.dz; }
// The footing the swap stands on at the clone's place `at` (a position): { level, deck }; false when the surface it stands on is not
// there to stand on; null where the old rule holds (no decks on the map and no height set: the ground under it, game.canStand).
export function cloneFooting(game, at) {
  const c = game.shadowClone, named = c && Number.isFinite(c.dz); if (!named && !game.decksApply?.()) return null; if (!game.blinkFooting) return null;
  const T = RIFT_AIM_SURFACE.tol, want = cloneFrom(game) + (named ? c.dz : 0); if (named && c.dz > CLONE_SURFACE.rise + T) return false; const f = game.blinkFooting(at.x, at.y, want, named ? T : CLONE_SURFACE.rise); // none named: the highest surface there within her rise
  return f && (!named || f.level >= want - T - 1e-6) ? f : false;
}
// CLONE_AIM: is the clone's tap armed, and where is it (the reticle: the clone's feet and the reach of a placement; one object,
// reused)?
export function cloneAimArmed(game, now = game.lastUpdateNow || 0) { return !!game.cloneAim && game.shadowCloneActive(now) && !game.shadowClone.charging; }
export function cloneAimPoint(game) { const c = game.shadowClone; if (!c) return null; const P = game._cloneAimAt || (game._cloneAimAt = { x: 0, y: 0, range: SHADOW_CLONE.placeRange, lift: NaN, ok: true }); P.x = game.player.x + c.ox + .5; P.y = game.player.y + c.oy + .75; P.range = SHADOW_CLONE.placeRange;
  const F = cloneFooting(game, { x: P.x - .5, y: P.y - .75 }); P.ok = F !== false; P.lift = NaN;
  if (game.surfaceDrawLift) { const want = Number.isFinite(c.dz) ? cloneFrom(game) + c.dz : null, d = F ? F.deck : want != null ? game.deckAtLevel?.(P.x, P.y, want) : null; if (F || want != null) P.lift = game.surfaceDrawLift(P.x, P.y, d?.id ?? null); }
  return P; } // AIM_SURFACE: drawn on the surface it stands on (or, red, on the one it was set on)
// CLONE_AIM: while the button that cast the clone is held, a drag from it points where the shadow travels (any direction; its
// length, of CLONE_AIM.dragPx, is the share of the full distance it goes).
// In Close View a hold of Shadow Clone opens the aim mode instead (spell-skills.ts AIM_LATCH, 2026-12-23), and the button's drag
// steers nothing there.
export function steerCloneCharge(game, input, now = game.lastUpdateNow || 0) {
  const c = game.shadowClone?.charging; if (!c) return;
  if (game.aimCameraLive?.()) return; // AIM_LATCH (2026-12-23): in Close View a held Shadow Clone is the aim mode (spell-skills.ts); the button's drag no longer steers
  const g = input?.aimDrag?.(c.action); if (!g || Math.hypot(g.x, g.y) < CLONE_AIM.dragDead) return;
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
// Tim (2026-12-07): with the Driver's Whip the clone's swing is a lash as hers is (drivers-whip.ts castLash, from the clone, of the
// step her press took; `step` carries it to the clone's Echo copies): the same S, lingering, each foe in it struck once by the
// swing's blow (cloneLashFoe), and the crack at its tip (DRIVERS_WHIP.crack: `share` of that blow, before Imbue, through
// cloneCrackBlow), so a foe at the sweet spot takes the swing and the crack. Its lashes are a pool of their own (game.cloneLashes,
// DRIVERS_WHIP.lash.clonePool) and never shake the view. Every other weapon (and an `arc` swing) strikes as before.
export function cloneSwing(game, profile, dir, now, scale = 1, arc = false, bonusScale = 1, echoed = false, step = 0) { // bonusScale: a primary swing's glyph damage on the weapon bonus (swingBonus); echoed: the Shadow Clone's own Echo of a swing (late-spells.ts cloneEchoes)
  if (!game.shadowCloneActive(now) || game.shadowClone.charging) return;
  const blade = game.spellbladeOn(now), SB = FIELD_PASSIVES.spellblade;
  if (arc) profile = { ...profile, range: (profile.range + (blade ? SB.reach : 0)) * (1 + game.derivedStats().skillReach) };
  const at = clonePosition(game.player, game.shadowClone); dir = game.cloneAimFrom(at) || dir;
  const lash = !arc && profile.shape === "lash" && isDriversWhip(game.save?.equipment?.primary), n = lash ? Math.max(1, Math.min(DRIVERS_WHIP.steps.length, Math.floor(Number(step) || Number(game.whipCombo?.step) || 1))) : 0;
  const L = lash ? castLash(game, at.x + .5, at.y + .45, dir.x, dir.y, profile.range, n, true) : null;
  const hits = L ? lashFirstHits(game, L, game.enemies, game.cloneLashes?.open || null) : game.attackHits({ ...game.player, x: at.x, y: at.y }, game.enemies.filter((e) => !e.untargetable), game.map, mapWidth(game.map, game.area), profile, dir);
  const share = SHADOW_CLONE.share * scale, mult = (1 + game.armorBonus().attackDamage) * (blade ? 1 + SB.damage : 1) * game.emberScale() /* Ember Form's share (2026-11-29) */, imbue = Math.round(game.imbueBonus(now) * share);
  const H = { clone: true, isEcho: !!echoed, base: Math.max(1, Math.round((profile.damage + game.weaponBonus() * bonusScale) * mult * share)), imbue }; // the clone's blow on each foe (foe-independent); a lash keeps it to strike later and to crack
  if (L) L.hit = H;
  for (const e of hits) game.cloneLashFoe(e, H, now);
  game.shadowClone.swingUntil = now + 240; game.shadowClone.swingDir = { x: dir.x, y: dir.y };
  if (!echoed) for (const c of game.cloneEchoesNow("melee") || []) (game.glyphTimers ||= []).push({ at: now + c.delay, kind: "cloneStrike", profile, dir: { x: dir.x, y: dir.y }, scale: scale * c.share, bonusScale, step: n }); // Echo in the Shadow Clone (late-spells.ts cloneEchoes): `profile` is already stretched
}
// One foe struck by the clone's swing (or entering its lash's S later: drivers-whip.ts tickWhipLashes), from its record `H`
// (cloneSwing: `base` the blow, `imbue` Imbue Weapon's share). The clone's blow is hers: an on-hit Echo hit, and melee.
export function cloneLashFoe(game, e, H, now = game.lastUpdateNow || 0) {
  if (!e || unharmablePerson(e) || e.dead) return; game.alertFoe(e); const before = Math.max(0, e.hp), imbue = H.imbue;
  e.hp -= wayfarerDamage(H.base + imbue); if (imbue > 0) imbueSpark(game, e.x + .5, e.y + .45, now); e.hitFlash = .18;
  if (e.hp <= 0 && !e.dead) { e.dead = true; game.defeatEnemy(e); }
  const dealt = Math.max(0, before - Math.max(0, e.hp)); game.asceticOwn?.(e, dealt); /* her clone's blow: the Headdress's Smite */ game.landHit(e, dealt, now, CLONE_HIT); if (dealt > 0) game.tesseractHitHeal("melee", now, e);
}
// The crack at the tip of the clone's lash (drivers-whip.ts whipCrack): `amount` (DRIVERS_WHIP.crack.share of the clone's blow) on
// foe `e`, with the crack's light stun (`bossStun` of it on a boss or elite); an Echo copy's crack no stun. A second blow of the
// same swing, so no new on-hit Echo hit (landHit). Never shakes the view.
export function cloneCrackBlow(game, e, amount, now, x, y, echo = false) {
  if (!e || e.dead || e.untargetable || unharmablePerson(e) || !(amount > 0)) return 0;
  const C = DRIVERS_WHIP.crack; game.alertFoe(e); const before = Math.max(0, e.hp); e.hp -= wayfarerDamage(Math.max(1, Math.round(amount)));
  e.hitFlash = Math.max(e.hitFlash || 0, .18); if (!echo && C.stun > 0) e.hitStun = Math.max(e.hitStun || 0, e.boss || e.eliteId ? C.stun * C.bossStun : C.stun);
  if (e.hp <= 0 && !e.dead) { e.dead = true; game.defeatEnemy(e); }
  const dealt = Math.max(0, before - Math.max(0, e.hp)); game.asceticOwn?.(e, dealt); return dealt; // her clone's blow: the Headdress's Smite
}
// Echo in the Shadow Clone's own sockets: [{ delay, share }] for a blow of `host` ("melee" a swing, "tool" a shot), or null (no
// Echo there, or no cast clone out: a Shadow Boxing echo and a Marginalia shadow take none).
export function cloneEchoesNow(game, host, now = game.lastUpdateNow || 0) { const c = game.shadowClone; return game.shadowCloneActive(now) && !c.charging && !c.boxing && !c.marginalia ? cloneEchoes(game.glyphLoadout("spell", "shadow-clone"), host) : null; }
// The clone's tool shot `shot` just fired: its Echo copies, queued (glyphTimers "cloneShot"; each fires from where the clone stands then).
export function cloneEchoShot(game, shot, now = game.lastUpdateNow || 0) { for (const c of game.cloneEchoesNow("tool", now) || []) (game.glyphTimers ||= []).push({ at: now + c.delay, kind: "cloneShot", shot: { ...shot, id: `${shot.id}-echo`, hits: {}, age: 0, damage: Math.max(1, Math.round(shot.damage * c.share)), echo: true } }); }
