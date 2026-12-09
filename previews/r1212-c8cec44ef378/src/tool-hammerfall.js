// Hammerfall's own runtime (brawler-spells.ts BRAWLER / HAMMER_CLAP, tool-forms.ts GOLEM): the press (brawlerTool, shared
// with the Great Sweep), its Close View startup (the state machine and its save record), the awakened clap and the Corridor
// Golem. Moved out of game.ts unchanged: every function takes the Game first and calls the Game's own methods through `game.`
// (tests replace some of them on the instance); the runtime stays on the Game (`game.hammerfallStartup`, `game.toolReadyAt`,
// `game.golems`, `game.golemReadyAt`): no state here. game.ts keeps a method of the same name for each (the hooks its rules
// call, and the names tests and the Proving Ground use). The Iron Fists side of the startup (fistReleaseIntent) stays in game.ts.
import { BRAWLER, BRAWLER_ECHO, HAMMER_CLAP, hammerClapEnd, hammerClapPose, hammerClapSpan, hammerClapCatches, hammerClapStrikeAt, clipHammerClap } from "./brawler-spells.js?v=r1212-c8cec44ef378";
import { GOLEM, MIRAGE } from "./tool-forms.js?v=r1212-c8cec44ef378";
import { TOOL_ACTION_TIMING, toolUseStartupMs, normalizeAttackVisual, attackVisualDeadline, sampleToolActionMotion, stampAttackVisual, recentHeroPresentation, normalizeHammerfallStartup } from "./action-motion.js?v=r1212-c8cec44ef378";
import { primaryProfile, primaryCarryKind } from "./items.js?v=r1212-c8cec44ef378";
import { FIELD_PASSIVES, fieldOn } from "./lattice-fields.js?v=r1212-c8cec44ef378";
import { echoPlan } from "./glyphs.js?v=r1212-c8cec44ef378";
import { artAnchored } from "./weapon-arts.js?v=r1212-c8cec44ef378";
import { enemyBodyRadius } from "./combat.js?v=r1212-c8cec44ef378";
import { unharmablePerson } from "./townsfolk.js?v=r1212-c8cec44ef378"; // Tim (2026-11-20): no non-hostile person can be harmed
import { nextEffectId, projectileDirection } from "./tool-kit.js?v=r1212-c8cec44ef378";

// The awakened Hammerfall's clap (brawler-spells.ts HAMMER_CLAP). clapClear: whether foe `e` can be seen from the clap's
// centre line, at the point level with it (clamped to the clipped ends): a clap never strikes or draws in a foe past a wall.
export function clapClear(game, fx, e) {
  if (!fx?.clap || !e) return true;
  const ex = e.x + .5, ey = e.y + .45, a = Math.max(-hammerClapEnd(fx, -1), Math.min(hammerClapEnd(fx, 1), (ex - fx.x) * fx.ax + (ey - fx.y) * fx.ay));
  return game.sightFrom({ x: fx.x + fx.ax * a, y: fx.y + fx.ay * a }, { x: ex, y: ey }, true);
}
// While a clap's lines close, each foe in its band is drawn toward the centre line at `pull` tiles a second (never past it),
// through the collision mover; anchored foes (bosses, elites, world beasts...) hold their ground. Called each frame before
// updateEffects; nothing allocated.
export function tickHammerClaps(game, dt) {
  if (!(dt > 0)) return;
  for (const fx of game.effects) {
    if (!fx.clap || fx.delay > 0 || !(fx.life > 0) || hammerClapPose(hammerClapSpan() - fx.life)?.phase !== "close") continue;
    for (const e of game.enemies) {
      if (e.dead || e.untargetable || artAnchored(e)) continue;
      const ex = e.x + .5, ey = e.y + .45; if (!hammerClapCatches(fx, ex, ey, Math.max(0, enemyBodyRadius(e) - .38)) || !game.clapClear(fx, e)) continue;
      const across = (ey - fx.y) * fx.ax - (ex - fx.x) * fx.ay, m = Math.min(Math.abs(across), HAMMER_CLAP.pull * dt); if (!(m > 1e-6)) continue;
      const k = across > 0 ? -m : m; game.moveGrounded(e, -fx.ay * k, fx.ax * k); // toward the centre line, across the aim
    }
  }
}
// Release 535 (tool-forms.ts GOLEM): the Hammerfall's Corridor Golem; 2026-12-06: twin golems. `golems` (at most GOLEM.count,
// each { x, y, start, nextAt, punches, targetId, sinkAt, face, where, punchAt }) and `golemReadyAt` are runtime only.
// No new pair rises while either golem is up, or before `golemReadyAt`.
export function raiseGolem(game, at, start) {
  if (game.golems?.length || start < (game.golemReadyAt || 0)) return false;
  const where = `${game.area}:${game.areaId()}`, list = game.golems = [];
  for (let i = 0; i < GOLEM.count; i++) {
    const side = GOLEM.count > 1 ? (i % 2 ? 1 : -1) * Math.ceil((i + 1) / 2) : 0, ox = at.x + side * GOLEM.offset;
    const x = side && game.quandrixOpen?.(ox, at.y) === false ? at.x : ox; // side by side; on the blow itself where its side is a wall
    list.push({ x, y: at.y, start, nextAt: start + (GOLEM.rise + i * GOLEM.stagger) * 1000, punches: GOLEM.punches, targetId: null, sinkAt: null, face: 1, where });
  }
  game.golemReadyAt = start + GOLEM.cooldown * 1000 * game.toolCooldownScale(); return true; // release 539: shortened like the tool's own cooldown
}
// Golem `g`'s foe: the one it holds while that lives and stays in `range`; else the nearest in range that its twin does not
// hold, else the nearest (both on the one when only one is near).
export function golemFoe(game, g) {
  const live = (e) => e && !e.dead && !e.untargetable && !e.hidden && !unharmablePerson(e) && Math.hypot(e.x + .5 - g.x, e.y + .45 - g.y) <= GOLEM.range;
  const held = game.enemies.find((e) => e.id === g.targetId); if (live(held)) return held;
  let best = null, bd = Infinity, free = null, fd = Infinity;
  for (const e of game.enemies) {
    if (!live(e)) continue; const d = Math.hypot(e.x + .5 - g.x, e.y + .45 - g.y); if (d < bd) { bd = d; best = e; }
    if (d < fd && !heldByTwin(game, g, e.id)) { fd = d; free = e; }
  }
  return free || best;
}
function heldByTwin(game, g, id) { const list = game.golems; if (list) for (const o of list) if (o !== g && !o.sinkAt && o.targetId === id) return true; return false; }
function tickOneGolem(game, g, now) {
  if (g.sinkAt) return now - g.sinkAt < GOLEM.sink * 1000; // false: sunk, gone
  if (now < g.nextAt) return true;
  const foe = g.punches > 0 ? game.golemFoe(g) : null; if (!foe) { g.sinkAt = now; return true; } // blows spent or no one near: back into the floor
  const fx = foe.x + .5, fy = foe.y + .45, d = Math.hypot(fx - g.x, fy - g.y) || 1; // the dash: up to the foe, `reach` short
  g.x = fx - (fx - g.x) / d * Math.min(d, GOLEM.reach); g.y = fy - (fy - g.y) / d * Math.min(d, GOLEM.reach); g.face = fx >= g.x ? 1 : -1;
  game.effects.push({ id: nextEffectId(game.save, "tool"), kind: "golem-punch", x: fx, y: fy, life: .2, radius: GOLEM.radius, pulse: 99, untilPulse: 0, damage: Math.max(1, Math.round(game.toolPower(false) * GOLEM.share)), pulseIndex: 0, hits: {}, glyphHost: "tool", stun: GOLEM.stun });
  g.targetId = foe.id; g.punches--; g.punchAt = now; g.nextAt = now + GOLEM.gap * 1000;
  return true;
}
export function tickGolem(game, now = game.lastUpdateNow || 0) {
  const list = game.golems; if (!list?.length) return;
  const here = `${game.area}:${game.areaId()}`; let n = 0;
  for (let i = 0; i < list.length; i++) { const g = list[i]; if (g && g.where === here && tickOneGolem(game, g, now)) list[n++] = g; } // a new area: they stay in the old floor
  list.length = n; // in place: nothing allocated
}

// Hammerfall's Close View startup (game.hammerfallStartup; playerRuntime.hammerfallStartup in the save): the hammer has been
// accepted and its blow waits out its delay. Every primary path asks toolUseBlocksPrimary first; reconcile ends the record when
// the blow lands (released) or is gone (ended: the attack buffer and the fists' release intent are dropped with it).
export function resolveHammerfallStartup(game, observedOriginal=null){
  const q=game.hammerfallStartup;if(!q||q.v!==1)return{status:'none',effect:null};
  if(!(game.player?.hp>0)||q.area!==game.area||q.areaId!==game.areaId()||q.levelId!==String(game.map?.levelId||'root'))return{status:'ended',effect:null};
  const observed=observedOriginal===game._hammerfallObserved&&observedOriginal?.id===q.effectId,effect=observed?observedOriginal:(game.effects||[]).find(e=>e?.id===q.effectId),valid=effect?.id===q.effectId&&effect.kind==='hammerfall'&&effect.brawler===true&&effect.glyphHost==='tool'&&!effect.echo&&!effect.hostile&&Number.isFinite(effect.delay)&&effect.delay<=BRAWLER.hammerfall.delay&&Number.isFinite(effect.life)&&(observed&&effect.pulseIndex>0||effect.life>=0&&effect.life<=BRAWLER.hammerfall.lifetime)&&effect.pulse===99&&Number.isInteger(effect.pulseIndex)&&effect.pulseIndex>=0;
  if(!valid)return{status:'ended',effect:null};
  return{status:effect.pulseIndex>0?'released':'pending',effect};
}
export function reconcileHammerfallStartup(game, observedOriginal=null){const q=game.hammerfallStartup;if(!q||q.v!==1)return{released:false,ended:false};const r=game.resolveHammerfallStartup(observedOriginal);if(r.status==='pending')return{released:false,ended:false};game.hammerfallStartup=null;if(r.status==='released')return{released:true,ended:false};game.clearAttackBuffer();game.fistReleaseIntent=null;return{released:false,ended:true};}
export function clearHammerfallStartup(game, _reason='cancelled'){if(!game.hammerfallStartup)return false;game.hammerfallStartup=null;game.clearAttackBuffer?.();game.fistReleaseIntent=null;return true;}
export function startupGuardWait(game, now=0){if(game.pendingMeleeContact?.v===1)return Math.max(0,game.pendingMeleeContact.releaseAt-now);if(game.pendingToolUse?.v===1)return Math.max(0,game.pendingToolUse.releaseAt-now);const r=game.resolveHammerfallStartup();return r.status==='pending'?Math.max(0,(Number(r.effect.delay)||0)*1000):Infinity;}
export function toolUseBlocksPrimary(game){return game.pendingMeleeContact?.v===1&&!game._toolInputUpdate||game.pendingToolUse?.v===1||game.resolveHammerfallStartup().status==='pending';}
export function savedHammerfallStartup(game){const q=game.hammerfallStartup;if(q?.v===1)return normalizeHammerfallStartup(q);const old=game.save.session.playerRuntime.hammerfallStartup;return Number.isInteger(old?.v)&&old.v>1?structuredClone(old):null;}
export function restoreHammerfallStartup(game, raw){const q=normalizeHammerfallStartup(raw);game.hammerfallStartup=q?.v===1?q:null;if(game.hammerfallStartup&&game.resolveHammerfallStartup().status!=='pending')game.hammerfallStartup=null;if(game.hammerfallStartup&&game.pendingToolUse)game.cancelPendingToolUse('dual-startup-restore');return !!game.hammerfallStartup;}
// Release 493: Hammerfall and Great Sweep as tools (BRAWLER numbers): the press. The Great Sweep's swing and Mirage of Blades
// run in tool-sweep.ts (game.startToolSwing, game.mirageThrow).
export function brawlerTool(game, kind, now = game.lastUpdateNow || 0, direction = null) {
  if(!game._toolInputUpdate)game.releasePendingToolUse(now);game.reconcileHammerfallStartup();if(game.toolUseBlocksPrimary())return false;
  if (game.cursed("tools", now)) return false; // release 737: NO TOOLS (Hammerfall, Great Sweep, Mirage of Blades)
  if (kind === 'great-sweep' && fieldOn(game.save, 'nanoknives')) { const accepted=game.mirageThrow(now); if(accepted){game.cancelConsumeVisual('tool');game.startToolSwing(now,{mirage:true,cooldownMs:MIRAGE.cooldown*1000*game.toolCooldownScale()});} return accepted; } // release 533; 649: Mirage of Blades (2026-11-14: he still swings it all the way round; the swing deals nothing)
  const B = BRAWLER[kind], p = game.player, boxing = now < (game.boxingUntil || 0) ? BRAWLER["shadow-boxing"] : null; if (!B || now < (game.toolReadyAt || 0)) return false;
  if(kind==='great-sweep'&&game.closeViewActionEligible()){const counter=Number(game.save.toolUseCounter),effective=B.cooldown*1000*game.glyphLoadout('tool').mods.cooldown*(1-game.armorBonus().attackSpeed);if(toolUseStartupMs(kind,effective)==null||!Number.isSafeInteger(counter)||counter<0||counter>=Number.MAX_SAFE_INTEGER)return false;}
  const priorTool=normalizeAttackVisual(p.attackVisual),priorDeadline=attackVisualDeadline(p,priorTool),continuing=priorTool?.toolKind==='great-sweep'&&priorTool.toolMotion?.v===1&&!priorTool.presentationCancelled&&priorDeadline>now,sweepDirection=continuing?-(priorTool.toolMotion.direction||1):1;
  const priorPose=kind==='great-sweep'&&continuing?sampleToolActionMotion(priorTool,priorTool.durationMs-(priorDeadline-now)):null;
  if (boxing && kind === "great-sweep") game.shadowBoxStep(B.radius * .6, now); // release 495: Shadow Boxing carries the sweep to the foe
  const cx = p.x + .5, cy = p.y + .45;
  game.toolReadyAt = now + B.cooldown * 1000 * game.glyphLoadout("tool").mods.cooldown * (1 - game.armorBonus().attackSpeed);
  // Release 569 (Tim: "spell blade works for both. But charged air only works for the great sweep"): while a spell runs,
  // Spellblade strengthens Hammerfall and the Great Sweep (more damage; the hammer reaches and the sweep spreads farther),
  // and Charged Air the Great Sweep alone (more damage, a wider sweep).
  const blade = game.spellbladeOn(now), air = kind === "great-sweep" && fieldOn(game.save, "charged-air") && game.spellRunning(now), SB = FIELD_PASSIVES.spellblade, CA = FIELD_PASSIVES["charged-air"];
  const skillReach = game.derivedStats().skillReach; // Ember Form's reach (constellation.ts SKILL_MELEE), on the melee tools too (Tim, 2026-11-19)
  const fieldMult = (blade ? 1 + SB.damage : 1) * (air ? 1 + CA.damage : 1), fieldGrow = (kind === "great-sweep" && blade ? 1 + SB.reach / B.radius : 1) * (air ? CA.blast : 1) * (kind === "great-sweep" ? 1 + skillReach : 1);
  if (kind === 'great-sweep') { const plan=echoPlan(game.glyphLoadout('tool')); game.startToolSwing(now,{mirage:false,damage:Math.max(1,Math.round(game.toolPower()*B.share*(1+(boxing?.damage||0))*fieldMult)),radius:B.radius*fieldGrow,imbue:game.imbueBonus(now),healShare:boxing?.heal||0,echoCopies:(plan?.copies||[]).map((c,i)=>({delayMs:BRAWLER_ECHO.toolGap*1000*(i+1),share:c.share,index:i+1})),priorTool,priorPose,direction:sweepDirection}); game.cloneSwing({ ...BRAWLER_ECHO.cloneArc, damage: primaryProfile(game.save.equipment.primary).damage }, projectileDirection(game.save.lastAim?.x || 0, game.save.lastAim?.y || 0, p.facing), now, 1, true); game.cancelConsumeVisual('tool'); game.message = 'Great Sweep!'; return true; } // great-sweep.ts (2026-11-14): the blade itself, swung all the way round, deals the damage
  if(kind==='great-sweep'&&game.closeViewActionEligible()){
    const effectiveCooldown=B.cooldown*1000*game.glyphLoadout('tool').mods.cooldown*(1-game.armorBonus().attackSpeed),startupMs=toolUseStartupMs(kind,effectiveCooldown),counter=Number(game.save.toolUseCounter);if(startupMs==null||!Number.isSafeInteger(counter)||counter<0||counter>=Number.MAX_SAFE_INTEGER)return false;
    const id=`tool-use-${counter+1}`,plan=echoPlan(game.glyphLoadout('tool')),effect={kind,brawler:true,life:B.lifetime,radius:B.radius*fieldGrow,pulse:99,damage:Math.max(1,Math.round(game.toolPower()*B.share*(1+(boxing?.damage||0))*fieldMult)),glyphHost:'tool',healShare:boxing?.heal||0,imbue:game.imbueBonus(now)},echoCopies=(plan?.copies||[]).map((c,i)=>({delayMs:BRAWLER_ECHO.toolGap*1000*(i+1),share:c.share,index:i+1}));
    game.save.toolUseCounter=counter+1;p.attackUntil=now+240;const toolVisual=stampAttackVisual(p,'sweep',TOOL_ACTION_TIMING[kind].durationMs,null);if(!toolVisual)return false;const primary=game.save.equipment.primary?.id,baseKind=priorPose?priorTool.toolMotion.baseKind:primary==='primary-cinder-pike'?'cinder-pike':primary==='primary-verge-cleaver'?'verge-cleaver':'salvage-blade';toolVisual.toolKind=kind;toolVisual.heldTool=true;toolVisual.toolMotion={v:1,entry:priorPose?[priorPose.yaw,priorPose.side,priorPose.up,priorPose.forward,priorPose.weight]:[0,0,0,0,0],direction:sweepDirection,baseKind,carry:primaryCarryKind(game.save.equipment.primary)/* the carry as accepted (items.ts) */};toolVisual.toolUse={v:1,id,startupMs,phase:'startup'};p.actionVisualUntil=now+toolVisual.durationMs;
    game.pendingToolUse={v:1,id,toolKind:kind,area:game.area,areaId:game.areaId(),levelId:String(game.map?.levelId||'root'),acceptedAt:now,releaseAt:now+startupMs,startupMs,aim:projectileDirection(game.save.lastAim?.x||0,game.save.lastAim?.y||0,p.facing),payload:{v:1,family:'sweep',effect,pellets:0,spread:0,awakenedFan:false,echoCopies,cloneEligible:game.shadowCloneActive(now)&&!game.shadowClone.charging,cloneProfile:{...BRAWLER_ECHO.cloneArc,damage:primaryProfile(game.save.equipment.primary).damage+game.weaponBonus()}}};game.message='Great Sweep!';game.cancelConsumeVisual('tool');return true;
  }
  let visualAim = null;
  const fx = (x, y, extra = {}) => { const e = { id: `tool-${(game.save.effectCounter = (game.save.effectCounter || 0) + 1)}`, kind, brawler: true, x, y, life: B.lifetime, radius: B.radius, pulse: 99, untilPulse: 0, damage: Math.max(1, Math.round(game.toolPower() * B.share * (1 + (boxing?.damage || 0)) * fieldMult)), pulseIndex: 0, hits: {}, glyphHost: "tool", healShare: boxing?.heal || 0, imbue: game.imbueBonus(now), ...extra }; if (fieldGrow !== 1) e.radius *= fieldGrow; /* release 495: boxing damage and heal; 569: Spellblade and Charged Air */ game.effects.push(e); return e; };
  let main;
  if (kind === "hammerfall") {
    const reach = (B.reach + (boxing ? boxing.stick : 0) + (blade ? SB.reach : 0)) * (1 + skillReach); // release 495: with Shadow Boxing the hammer reaches farther; 569: Spellblade too
    let { d, foe } = game.brawlerAim(reach + 1); if (!foe && direction && Math.hypot(direction.x, direction.y) > .01) d = projectileDirection(direction.x, direction.y, p.facing);
    const fd = foe ? Math.hypot(foe.x + .5 - cx, foe.y + .45 - cy) : Infinity, at = fd <= reach + .5 ? { x: foe.x + .5, y: foe.y + .45 } : { x: cx + d.x * B.reach, y: cy + d.y * B.reach };
    visualAim = d;
    main = fx(at.x, at.y, { delay: B.delay, stun: B.stun });
    if (fieldOn(game.save, "corridor-golem")) game.raiseGolem(at, now + B.delay * 1000); // release 535
  } else main = fx(cx, cy); // Great Sweep: all round you
  { const plan = echoPlan(game.glyphLoadout("tool")); if (plan && main) plan.copies.forEach((c, i) => game.effects.push({ ...main, id: main.id + (i ? `-echo${i + 1}` : "-echo"), hits: {}, delay: (main.delay || 0) + BRAWLER_ECHO.toolGap * (i + 1), damage: Math.max(1, Math.round(main.damage * c.share)), imbue: (main.imbue || 0) * c.share, echo: true })); } // release 503: Echo in the tool repeats the blow; 507: one more per Echo glyph, bang, bang, boom
  // The awakened Hammerfall's clap (brawler-spells.ts HAMMER_CLAP; Tim, 2026-11-14): one per press, in addition to the hammer's
  // blow and its Echo copies, waiting with the hammer and then on its own clock (saved with the area's effects).
  if (kind === "hammerfall" && main && game.save.equipment.secondary?.awakened) { const C = HAMMER_CLAP, vx = Number(visualAim?.x) || 0, vy = Number(visualAim?.y) || 0, n = Math.hypot(vx, vy), ax = n > 1e-6 ? vx / n : 1, ay = n > 1e-6 ? vy / n : 0; fx(main.x, main.y, { kind: "hammer-clap", clap: 1, ax, ay, radius: C.length, spread: C.spread, delay: main.delay, life: hammerClapSpan(), untilPulse: hammerClapStrikeAt(), damage: Math.max(1, Math.round(game.toolPower() * C.share * (1 + (boxing?.damage || 0)) * fieldMult)), imbue: 0, stun: C.stun }); clipHammerClap(game.effects[game.effects.length - 1], (x, y) => game.quandrixOpen(x, y)); } // the lines never pass a wall: clipped once, here, and kept on the effect
  game.cloneSwing({ ...BRAWLER_ECHO.cloneArc, damage: primaryProfile(game.save.equipment.primary).damage }, projectileDirection(game.save.lastAim?.x || 0, game.save.lastAim?.y || 0, p.facing), now, 1, true); // release 503: the Shadow Clone swings along
  p.attackUntil = now + 240;
  const hammerDurationMs=B.delay*1000+B.lifetime*1000;
  const visualMs=kind==='great-sweep'?TOOL_ACTION_TIMING['great-sweep'].durationMs:hammerDurationMs;
  const toolVisual = stampAttackVisual(p, kind === "hammerfall" ? "hammer" : "sweep", visualMs, visualAim);
  if (toolVisual && kind === "hammerfall") { Object.assign(toolVisual, { hammerEffectId: main.id, hammerDelayMs: B.delay * 1000, hammerRecoveryMs: B.lifetime * 1000 }); p.actionVisualUntil = now + hammerDurationMs; const logicalNow = now - (game.presentationPausedMs || 0), prior = recentHeroPresentation(p, logicalNow, p.x, p.y); if (prior) toolVisual.facingYaw = Math.atan2(Math.sin(prior.yaw), Math.cos(prior.yaw)); }
  if(kind==='hammerfall'&&game.closeViewActionEligible())game.hammerfallStartup={v:1,effectId:main.id,area:game.area,areaId:game.areaId(),levelId:String(game.map?.levelId||'root')};
  if (toolVisual && kind === "great-sweep") { const primary=game.save.equipment.primary?.id,baseKind=priorPose?priorTool.toolMotion.baseKind:primary==='primary-cinder-pike'?'cinder-pike':primary==='primary-verge-cleaver'?'verge-cleaver':'salvage-blade';toolVisual.toolKind = "great-sweep";toolVisual.heldTool=true;toolVisual.toolMotion={v:1,entry:priorPose?[priorPose.yaw,priorPose.side,priorPose.up,priorPose.forward,priorPose.weight]:[0,0,0,0,0],direction:sweepDirection,baseKind,carry:primaryCarryKind(game.save.equipment.primary)/* the carry as accepted (items.ts) */};p.actionVisualUntil=now+visualMs; }
  game.cancelConsumeVisual('tool');
  game.message = kind === "hammerfall" ? "Hammerfall!" : "Great Sweep!";
  return true;
}
