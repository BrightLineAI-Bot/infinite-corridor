// The shot tools: Spark Coil, Needle Caster, Blunderbuss (pellets, Arc Wave), Lumen Spindle (legs, Sunburst Ricochet) and Rift
// Bombard (the lob, its flight record, Cluster Shell), which all fire through the one simple-shot path; and Close View's delayed
// tool use (playerRuntime.pendingToolUse: these three shots, and Hammerfall's prepared blow). Moved out of game.ts unchanged:
// every function takes the Game first and calls the Game's own methods through `game.` (tests and the Proving Ground replace
// some of them on the instance); the runtime stays on the Game (`game.projectiles`, `game.glyphTimers`, `game.pendingToolUse`,
// `game._shotAimPoint`): no state here. game.ts keeps a method of the same name for each (`fireSecondary` keeps the dispatch to
// the other tools and ends in fireSimpleShot), the hooks its rules call and the names tests and the Proving Ground use.
// The Rift Bombard's blast (the detonation callback of updateProjectiles) and the projectile pipeline stay in game.ts.
import { ACTION_MOTION, TOOL_ACTION_TIMING, attackVisualDeadline, normalizeAttackVisual, normalizePendingToolUse, sampleToolActionMotion, simpleToolAppearanceKind, stampAttackVisual, toolUseStartupMs } from "./action-motion.js?v=r1554-3adee01d4d9e";
import { ARC_WAVE, CLUSTER, SUNBURST, TOOL_RANGE, arcWaveEcho, arcWaveLife, retireArcWaves, roundDamage, sharedShotCount, usesRounds, tagRound } from "./tool-forms.js?v=r1554-3adee01d4d9e";
import { FIELD_PASSIVES, fieldOn } from "./lattice-fields.js?v=r1554-3adee01d4d9e";
import { SHADOW_CLONE, clonePosition } from "./late-spells.js?v=r1554-3adee01d4d9e";
import { echoEvent, hasEcho } from "./echoes.js?v=r1554-3adee01d4d9e";
import { REBOUND } from "./beast-passives.js?v=r1554-3adee01d4d9e"; // the Hoopwarden's Rebound (Tim, 2026-12-26)
import { echoPlan } from "./glyphs.js?v=r1554-3adee01d4d9e";
import { hashSeed } from "./random.js?v=r1554-3adee01d4d9e";
import { primaryCarryKind, rangedWeapon } from "./items.js?v=r1554-3adee01d4d9e";
import { TOOL_PRESS, awakenedFan, awakenedFanShare, echoShotTimers } from "./tool-kit.js?v=r1554-3adee01d4d9e";

// Close View's delayed tool use (playerRuntime.pendingToolUse, v1): what a prepared shot or effect carries over a startup and a save.
const PREPARED_SHOT_FIELDS=['dx','dy','speed','life','damage','damageType','path','turnAfter','legRange','returning','blastRadius','glyphHost','pierce','ricochet','sunburst','scale','grow','arcWave','visualFlight'];
function executablePreparedShot(raw){const out={};for(const k of PREPARED_SHOT_FIELDS)if(Object.hasOwn(raw||{},k))out[k]=k==='visualFlight'&&raw[k]?{...raw[k]}:raw[k];return out;}
const PREPARED_EFFECT_FIELDS=['kind','brawler','life','radius','pulse','damage','glyphHost','healShare','imbue'];
function executablePreparedEffect(raw){const out={};for(const k of PREPARED_EFFECT_FIELDS)if(Object.hasOwn(raw||{},k))out[k]=raw[k];return out;}
// Its save record (exportSnapshot) and its restore (the constructor): only while the owner and the place still match.
export function savedPendingToolUse(game,clock){const q=game.pendingToolUse;if(!q||q.v!==1)return null;const remainingMs=Math.max(0,Math.min(q.startupMs,q.releaseAt-clock)),elapsedMs=q.startupMs-remainingMs;return normalizePendingToolUse({...q,acceptedAt:undefined,releaseAt:undefined,elapsedMs,remainingMs});}
export function restorePendingToolUse(game,raw,now){const q=normalizePendingToolUse(raw);if(!q||q.v!==1||q.area!==game.area||q.areaId!==game.areaId()||q.levelId!==String(game.map?.levelId||'root')||!(game.player.hp>0)){game.pendingToolUse=null;return false;}const{elapsedMs,remainingMs,...rest}=q;game.pendingToolUse={...rest,acceptedAt:now-elapsedMs,releaseAt:now+remainingMs};return true;}
// A cancel (dodge, a cast, a stun, a switch, leaving) drops the use; its body action is marked cancelled.
export function cancelPendingToolUse(game,_reason='cancelled'){const q=game.pendingToolUse;if(!q)return false;game.pendingToolUse=null;const v=game.player?.attackVisual;if(v?.toolUse?.v===1&&v.toolUse.id===q.id){v.toolUse={...v.toolUse,phase:'cancelled'};delete v.toolUse.releaseOffsetMs;v.presentationCancelled=true;}return true;}
// The startup is over: the prepared shots (members, Echo timers, the clone's shot) or the prepared effect (Hammerfall) go out now.
export function releasePendingToolUse(game,now){
  const q=game.pendingToolUse;if(!q||q.v!==1||now<q.releaseAt)return{released:false,cancelled:false};
  if(game.paused)return{released:false,cancelled:false};
  if(!(game.player?.hp>0)||q.area!==game.area||q.areaId!==game.areaId()||q.levelId!==String(game.map?.levelId||'root')){game.cancelPendingToolUse('invalid-owner');return{released:false,cancelled:true};}
  game.pendingToolUse=null;const cap=game.area==='dungeon'?32:64;
  if(q.payload.family==='shot'&&sharedShotCount(game.projectiles)>=cap){const v=game.player?.attackVisual;if(v?.toolUse?.v===1&&v.toolUse.id===q.id){v.toolUse={...v.toolUse,phase:'cancelled'};delete v.toolUse.releaseOffsetMs;v.presentationCancelled=true;}return{released:false,cancelled:true};}
  let base=null;
  if(q.payload.family==='shot'){
    const members=Array.isArray(q.payload.members)?q.payload.members:[q.payload.shot];const rebound=hasEcho(game.save,'hoopwarden')?REBOUND.bounces:0;/* Rebound set: each shot turns off a wall (game.ts updateProjectiles) */
    const originX=game.player.x+.5+q.aim.x*.35,originY=game.player.y+.45+q.aim.y*.35;
    for(let i=0;i<members.length;i++){const src=executablePreparedShot(members[i]),p={...src,id:i?`${q.id}-child-${i}`:`${q.id}-base`,x:originX,y:originY,hits:{},age:0,toolUseNewborn:true,...(rebound?{rebound}:{})};game.projectiles.push(p);if(!i)base=p;}
    for(const e of q.payload.echoCopies||[])(game.glyphTimers||=[]).push({at:now+e.delayMs,kind:'shot',shot:{...executablePreparedShot(q.payload.shot),id:`${q.id}-echo-${e.index||1}`,hits:{},damage:Math.max(1,Math.round(q.payload.shot.damage*e.share)),echo:true,...arcWaveEcho(q.payload.shot,q.payload.spread)/* tool-forms.ts ARC_WAVE_ECHO */}});
    if(q.payload.cloneEligible&&game.shadowCloneActive(now)&&!game.shadowClone.charging&&!game.shadowClone.boxing){const at=clonePosition(game.player,game.shadowClone),d=game.cloneAimFrom(at)||q.aim;game.projectiles.push({...executablePreparedShot(q.payload.shot),id:`${q.id}-shadow`,x:at.x+.5+d.x*.35,y:at.y+.45+d.y*.35,dx:d.x,dy:d.y,hits:{},age:0,damage:Math.max(1,Math.round(q.payload.shot.damage*SHADOW_CLONE.share)),glyphHost:null,shadow:true,toolUseNewborn:true});game.cloneEchoShot?.(game.projectiles[game.projectiles.length-1],now);/* Echo in the Shadow Clone (late-spells.ts cloneEchoes) */}
    retireArcWaves(game.projectiles,game.area); // tool-forms.ts ARC_WAVE.maxLive: the oldest crescents make room
    echoEvent(game,'shot',now,{shot:base});
  }else{
    const e=executablePreparedEffect(q.payload.effect),fx={...e,id:`${q.id}-effect`,x:game.player.x+.5,y:game.player.y+.45,hits:{},pulseIndex:0,untilPulse:0,toolUseNewborn:true};game.effects.push(fx);base=fx;
    for(const c of q.payload.echoCopies||[])game.effects.push({...fx,id:`${q.id}-echo-${c.index||1}`,hits:{},delay:c.delayMs/1000,damage:Math.max(1,Math.round(fx.damage*c.share)),imbue:(fx.imbue||0)*c.share,echo:true,toolUseNewborn:true});
    if(q.payload.cloneEligible&&q.payload.cloneProfile&&game.shadowCloneActive(now))game.cloneSwing({shape:'arc',range:1.75,arc:160,damage:(Number(q.payload.cloneProfile.damage)||1)-game.weaponBonus()},q.aim,now,1,true);
  }
  const v=game.player.attackVisual;if(v?.toolUse?.v===1&&v.toolUse.id===q.id&&v.toolUse.phase==='startup'&&!v.presentationCancelled){v.toolUse={...v.toolUse,phase:'released',releaseOffsetMs:q.startupMs};if(base&&q.payload.family==='shot')v.toolShotId=base.id;game.player.actionVisualUntil=now+(v.durationMs-q.startupMs);}
  return{released:true,cancelled:false};
}
// ---- Each tool's own steps (fireSimpleShot calls them in place; the Spark Coil and Needle Caster are table rows only).
// The Rift Bombard's lob: with an aimed point (a tap, _shotAimPoint) the shell flies only that far, at least .08 s.
function bombardLob(weapon, aimedDistance, projectileLifetime) { return Math.max(.08,Math.min(projectileLifetime,aimedDistance/weapon.speed)); }
// 2026-11-14 (tool-forms.ts TOOL_RANGE): the Lumen Spindle flies a cast leg of its range, and back as far after a hit.
function spindleLegs(shot, weapon, reachMultiplier) { shot.legRange = weapon.speed * weapon.lifetime * reachMultiplier; shot.life = TOOL_RANGE["lumen-spindle"].legs * shot.legRange / shot.speed; shot.turnAfter = shot.life; }
// Sunburst Ricochet (the lumen-sunburst passive): the Spindle shot ricochets and bursts into shards (sunburst below).
function sunburstShot(shot) { shot.ricochet = SUNBURST.ricochets; shot.sunburst = true; }
// Release 533 (tool-forms.ts): the Blunderbuss's three-pellet cone, or with Arc Wave one wide wave.
function blunderbussPellets(game, preparedProjectiles, shot, weapon, cone, reachMultiplier) {
  if (fieldOn(game.save, "arc-wave")) { shot.arcWave = true; shot.damage = Math.max(1, Math.round(shot.damage * ARC_WAVE.share)); shot.grow = (shot.grow || 0) + ARC_WAVE.grow; shot.pierce = (shot.pierce || 0) + ARC_WAVE.pierce; shot.speed = ARC_WAVE.speed; shot.life = arcWaveLife(reachMultiplier); } // release 549: every pellet becomes a wave; 2026-11-14: slower, as far, in a wider cone (tool-forms.ts ARC_WAVE)
  for (let i = 1; i < weapon.pellets; i++) { const a = (i % 2 ? 1 : -1) * cone * Math.ceil(i / 2), c = Math.cos(a), sn = Math.sin(a); preparedProjectiles.push({ ...shot, id: `${shot.id}-pellet${i}`, dx: shot.dx * c - shot.dy * sn, dy: shot.dx * sn + shot.dy * c, hits: {} }); }
}
// The simple shot (fireSecondary after its dispatch): the shot literal, then each tool's own steps between the shared steps,
// in the order that fixes the rounding (glyph damage, empowered round, Sunburst flag, Charged Air, pellets and Arc Wave, clone,
// awakened fan, Echo copies). In Close View the Blunderbuss, Lumen Spindle and Rift Bombard are prepared and wait (pendingToolUse).
export function fireSimpleShot(game, now = 0, direction = null, action = null) {
  if (sharedShotCount(game.projectiles)/* Sunburst shards (SUNBURST.maxLive) and Arc Wave crescents (ARC_WAVE.maxLive) have their own caps */ >= (game.area==="dungeon"?32:64)) return false;
  const weapon = rangedWeapon(game.save.equipment.secondary), glyphs = game.glyphLoadout("tool");
  if (!weapon || now < (game.player.attackReadyAt || 0)) return false;
  const acceptedToolKind = weapon.name === "Rift Bombard" ? "rift-bombard" : weapon.name === "Blunderbuss" ? "blunderbuss" : weapon.name === "Lumen Spindle" ? "lumen-spindle" : null;
  if(acceptedToolKind&&game.closeViewActionEligible()){const c=Number(game.save.toolUseCounter);if(!Number.isSafeInteger(c)||c<0||c>=Number.MAX_SAFE_INTEGER)return false;}
  let aimedDistance = null;
  const d = game.shotAim(direction), q = game._shotAimPoint; // AIM_RESOLVE: the lock first (a tap or a stale aim never beats it), then a fresh tap
  if (q) aimedDistance = Math.hypot(q.x-(game.player.x+.5),q.y-(game.player.y+.45));
  game.save.lastAim = d;
  const toolKind = acceptedToolKind;
  const delayed=!!toolKind&&game.closeViewActionEligible(),effectiveCooldown=TOOL_PRESS.ms*glyphs.mods.cooldown*(1-game.armorBonus().attackSpeed),startupMs=delayed?toolUseStartupMs(toolKind,effectiveCooldown):null;
  if(delayed&&startupMs==null)return false;
  const round=usesRounds(weapon)?game.takeRound(glyphs.count("echo")):"none";if(!round)return false; // tool-forms.ts ROUNDS: empowered first, then the belt, then cinder iron
  const preparedProjectiles=delayed?[]:game.projectiles;
  const priorTool=normalizeAttackVisual(game.player.attackVisual),priorDeadline=attackVisualDeadline(game.player,priorTool);
  const priorPose=toolKind&&priorTool?.toolKind===toolKind&&priorTool.toolMotion?.v===1&&!priorTool.presentationCancelled&&priorDeadline>now
    ?sampleToolActionMotion(priorTool,priorTool.durationMs-(priorDeadline-now)):null;
  game.cancelConsumeVisual(game._attackFiring ? 'attack' : 'tool');
  game.player.attackReadyAt = now + effectiveCooldown;
  game.player.attackUntil = now + ACTION_MOTION.toolMs;
  const visualMs=TOOL_ACTION_TIMING[toolKind]?.durationMs||ACTION_MOTION.toolMs;
  const toolVisual = stampAttackVisual(game.player, "emitter", visualMs, d);
  const appearanceKind=simpleToolAppearanceKind(weapon);
  if(toolVisual&&appearanceKind)toolVisual.toolAppearance={v:1,kind:appearanceKind};
  if (toolVisual && toolKind) { const primary=game.save.equipment.primary?.id,baseKind=priorPose?priorTool.toolMotion.baseKind:primary==='primary-cinder-pike'?'cinder-pike':primary==='primary-verge-cleaver'?'verge-cleaver':'salvage-blade';toolVisual.toolKind = toolKind;toolVisual.toolMotion={v:1,entry:priorPose?[priorPose.yaw,priorPose.side,priorPose.up,priorPose.forward,priorPose.weight]:[0,0,0,0,0],direction:1,baseKind,carry:primaryCarryKind(game.save.equipment.primary)/* the carry as accepted (items.ts) */};game.player.actionVisualUntil=now+visualMs; }
  game.player.meleeUntil = 0;
  game.player.meleeStrike = null;
  const derived=game.derivedStats(),reachMultiplier=1+derived.attackReach,projectileLifetime=weapon.lifetime*reachMultiplier;
  preparedProjectiles.push({
    id: `shot-${game.save.dropCounter}-${now}`,
    x: game.player.x + 0.5 + d.x * 0.35,
    y: game.player.y + 0.45 + d.y * 0.35,
    dx: d.x,
    dy: d.y,
    speed: weapon.speed,
    life: weapon.path==="grenade"&&aimedDistance!==null?bombardLob(weapon, aimedDistance, projectileLifetime):projectileLifetime, // the Rift Bombard lands where it was aimed
    damage: Math.round(
      // Release 529: a physical shot adds the melee bonus and armor's blow bonus; magic shots the magic bonus and spell damage.
      // Tim 2026-11-12: the bonus reads the tool's own scaling stat (items.ts TOOL_SCALING; the Needle Caster is Finesse now).
      game.toolMight() /* 2026-11-29: Might Mastery (the Rift Bombard) */ * (weapon.damage + game.toolBonus(weapon.damageType === "physical" ? "melee" : "magic", derived)) * (weapon.share ?? 1) /* items.ts RANGED_WEAPONS `share` */ * (weapon.damageType === "magic" ? 1 + game.armorBonus().spellDamage : 1 + game.armorBonus().attackDamage) * // release 335: armor Ignite on magic shots only
        (weapon.damageType === "magic" && game.magicBuffRemaining > 0
          ? 1.4
          : 1),
    ),
    damageType: weapon.damageType,
    path: weapon.path || "straight",
    age: 0,
    turnAfter: (weapon.turnAfter || weapon.lifetime / 2)*reachMultiplier,
    returning: false,
    hits: {},
    blastRadius: weapon.radius || 0,
    glyphHost: "tool",
    pierce: glyphs.mods.pierce,
  });
  const shot = preparedProjectiles[preparedProjectiles.length - 1];
  if (weapon.legs) spindleLegs(shot, weapon, reachMultiplier); // the Lumen Spindle
  if (weapon.injector) game.injectorShot?.(shot, now); // the Injector (trephining-blade.ts): every second shot an ampoule, paid in blood; before the copies, which carry it
  if(toolVisual&&toolKind){toolVisual.toolShotId=shot.id;if(toolKind==='rift-bombard')shot.visualFlight={v:1,duration:shot.life};}
  shot.damage = Math.max(1, Math.round(shot.damage * glyphs.mods.damage));
  if (round === "empowered") { shot.damage = Math.max(1, Math.round(shot.damage * roundDamage(round))); shot.empowered = true; } else tagRound(shot, round); // the Boss Forge's special rounds (ROUND_KINDS): tagged before the copies, which carry it // ROUNDS.empowered.damage: before the copies below, so pellets, Echoes, fan and clone carry it
  if (weapon.path === "boomerang" && weapon.name === "Lumen Spindle" && fieldOn(game.save, "lumen-sunburst")) sunburstShot(shot); // Sunburst Ricochet: copies below (fan, Echo, clone) ricochet too
  if (fieldOn(game.save, "charged-air") && game.spellRunning(now)) { const C = FIELD_PASSIVES["charged-air"]; shot.damage = Math.max(1, Math.round(shot.damage * (1 + C.damage))); shot.scale = C.scale; shot.grow = C.grow; if (shot.blastRadius) shot.blastRadius *= C.blast; } // release 515: Charged Air
  const cone = weapon.pellets && fieldOn(game.save, "arc-wave") ? ARC_WAVE.spread : weapon.spread; // the pellets' cone: Arc Wave's wider one
  if (weapon.pellets) blunderbussPellets(game, preparedProjectiles, shot, weapon, cone, reachMultiplier); // the Blunderbuss
  const cloneEligible=game.shadowCloneActive(now)&&!game.shadowClone.charging&&!game.shadowClone.boxing;
  if (!delayed&&cloneEligible /* release 503: the Shadow Boxing echo only swings */) { const at = clonePosition(game.player, game.shadowClone), cd = game.cloneAimFrom(at) || d; preparedProjectiles.push({ ...shot, id: `${shot.id}-shadow`, x: at.x + .5 + cd.x * .35, y: at.y + .45 + cd.y * .35, dx: cd.x, dy: cd.y, hits: {}, damage: Math.max(1, Math.round(shot.damage * SHADOW_CLONE.share)), glyphHost: null, shadow: true }); game.cloneEchoShot?.(preparedProjectiles[preparedProjectiles.length - 1], now); } // release 365; 387: at the locked target; Echo in the Shadow Clone (late-spells.ts cloneEchoes)
  const plan = echoPlan(glyphs);
  if(!delayed)echoEvent(game, "shot", now, { shot });
  if (game.save.equipment.secondary?.awakened) awakenedFan(preparedProjectiles, shot, awakenedFanShare(weapon.name)); // awakened tool: a three-shot fan (tool-kit.ts)
  const great = arcWaveEcho(shot, cone); // tool-forms.ts ARC_WAVE_ECHO: with Arc Wave each Echo is one great, fast crescent
  if (!delayed&&plan) echoShotTimers(game, shot, plan, now, great); // release 507: a third shot with two Echo glyphs (tool-kit.ts)
  if (!delayed && shot.arcWave) retireArcWaves(game.projectiles, game.area); // tool-forms.ts ARC_WAVE.maxLive: the oldest crescents make room
  if(delayed){
    const counter=Number(game.save.toolUseCounter);if(!Number.isSafeInteger(counter)||counter<0||counter>=Number.MAX_SAFE_INTEGER)return false;
    const id=`tool-use-${counter+1}`,members=preparedProjectiles.map(p=>{const{x,y,id:_id,hits,age,toolUseNewborn,...rest}=p;return{...rest};}),echoCopies=(plan?.copies||[]).map((c,i)=>({delayMs:c.delay,share:c.share,index:i+1}));
    game.save.toolUseCounter=counter+1;delete toolVisual.toolShotId;toolVisual.toolUse={v:1,id,startupMs,phase:'startup'};
    game.pendingToolUse={v:1,id,toolKind,area:game.area,areaId:game.areaId(),levelId:String(game.map?.levelId||'root'),acceptedAt:now,releaseAt:now+startupMs,startupMs,aim:{...d},payload:{v:1,family:'shot',shot:{...members[0]},members,pellets:Math.max(0,(weapon.pellets||1)-1),spread:Number(cone)||0,awakenedFan:!!game.save.equipment.secondary?.awakened,echoCopies,cloneEligible}};
  }
  return true;
}
// Sunburst Ricochet (tool-forms.ts SUNBURST): a Spindle shot that has just reflected off a wall whose outward face is
// (nx, ny) breaks into a fan of shards. Bounded by SUNBURST.maxLive shards alive at once; returns how many were thrown.
export function sunburst(game, shot, nx, ny) {
  if (!shot?.sunburst || shot.hostile) return 0;
  let live = 0; for (const p of game.projectiles) if (p.shard && !p.dead) live++;
  const S = SUNBURST, n = Math.min(S.shards, S.maxLive - live); if (n <= 0) return 0;
  const m = Math.hypot(nx, ny) || 1, base = Math.atan2(ny / m, nx / m), damage = Math.max(1, Math.round((Number(shot.damage) || 0) * S.share)), burst = { hits: {}, cap: S.perEnemy };
  for (let i = 0; i < n; i++) {
    const a = base + S.spread * ((i + .5) / n - .5);
    game.projectiles.push({ id: `${shot.id}-shard${shot.ricochet}-${i}`, x: shot.x + (nx / m) * S.lift, y: shot.y + (ny / m) * S.lift, dx: Math.cos(a), dy: Math.sin(a), speed: S.speed, life: S.life, damage, damageType: shot.damageType || "magic", path: "straight", age: 0, hits: {}, pierce: S.pierce, shard: true, burst, glyphHost: null, ...(shot.toolUseNewborn ? { toolUseNewborn: true } : {}) });
  }
  return n;
}
// Release 537 (tool-forms.ts CLUSTER): a bursting Bombard shell throws its bomblets (not hostile shells, not bomblets).
export function clusterShell(game, shot) {
  if (shot.hostile || shot.bomblet || shot.glyphHost !== "tool" || !fieldOn(game.save, "cluster-shell")) return;
  const turn = (hashSeed(shot.id) / 4294967296) * Math.PI * 2; // release 539: a fresh line through the burst for every shell (from its id, so a replay matches)
  for (let i = 0; i < CLUSTER.count; i++) { const a = turn + i * Math.PI * 2 / CLUSTER.count, c = Math.cos(a), sn = Math.sin(a); // evenly round it: two at opposite ends
    const r = (shot.blastRadius || 2) * CLUSTER.radius; // release 539: it flies its own blast radius, so that blast's edge meets the first burst's centre
    game.projectiles.push({ id: `${shot.id}-cluster${i}`, x: shot.x, y: shot.y, dx: c, dy: sn, speed: CLUSTER.speed, life: r / CLUSTER.speed, damage: Math.max(1, Math.round(shot.damage * CLUSTER.share)), damageType: shot.damageType, path: "grenade", age: 0, hits: {}, blastRadius: r, glyphHost: "tool", bomblet: true, ...(shot.toolUseNewborn ? { toolUseNewborn: true } : {}) }); }
}
