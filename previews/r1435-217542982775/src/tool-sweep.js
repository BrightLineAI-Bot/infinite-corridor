// The Great Sweep's runtime (great-sweep.ts holds its tables, sampler, freeze meter and save normaliser): the 360° swing
// (game.toolSwing, saved with the journey), the awakened sweep's freeze touches, and Mirage of Blades (tool-forms.ts MIRAGE: the
// thrown blades are projectiles, runtime only). Moved out of game.ts unchanged: every function takes the Game first and calls
// the Game's own methods through `game.` (tests replace some of them on the instance); the runtime stays on the Game
// (`game.toolSwing`, `game.mirageTurn`, `game._sweepT`, `game._sweepHits`): no state here. game.ts keeps a method of the same
// name for each (the hooks its rules call, and the names tests, renderers and the Proving Ground use).
// A module of its own rather than great-sweep.ts: great-sweep.ts is a leaf that brawler-spells.ts, atlas-stone.ts,
// hit-cast-passives.ts and the Close View import, and this runtime needs brawler-spells.ts, items.ts, combat.ts and the enemy
// brains, which would put great-sweep.ts in import cycles. Only game.ts imports this module.
import { GREAT_SWEEP_SWING, GREAT_SWEEP_RECORD_VERSION, sweepTempo, sweepTimes, sweepDamageAngle, sweptArcTouches, SWEEP_FREEZE, sweepFreezeTouch, tickSweepFreeze, sweepFrozen } from "./great-sweep.js?v=r1435-217542982775";
import { BRAWLER } from "./brawler-spells.js?v=r1435-217542982775";
import { MIRAGE } from "./tool-forms.js?v=r1435-217542982775";
import { normalizeAttackVisual, attackVisualDeadline, stampAttackVisual } from "./action-motion.js?v=r1435-217542982775";
import { rangedWeapon, primaryCarryKind } from "./items.js?v=r1435-217542982775";
import { enemyBodyRadius } from "./combat.js?v=r1435-217542982775";
import { staggerClass, cancelPackAttack, resetGateAttack } from "./monster-pack.js?v=r1435-217542982775";
import { cancelStalkerAct } from "./stalker.js?v=r1435-217542982775";
import { SEA_CREATURES } from "./sea-creatures.js?v=r1435-217542982775";
import { soaked } from "./cloudfront.js?v=r1435-217542982775"; // a Soaked foe freezes faster (the Bender's Gourd, 2026-12-08)
import { BENDERS_GOURD } from "./benders-gourd.js?v=r1435-217542982775";
import { holdFoe } from "./hitstop-actors.js?v=r1435-217542982775";
import { FIELD_PASSIVES, fieldOn } from "./lattice-fields.js?v=r1435-217542982775";
import { echoPlan } from "./glyphs.js?v=r1435-217542982775";
import { unharmablePerson } from "./townsfolk.js?v=r1435-217542982775"; // Tim (2026-11-20): no non-hostile person can be harmed
import { AIM_MARK, mapWidth, projectileDirection } from "./tool-kit.js?v=r1435-217542982775";
import { relicStatusDuration } from "./relic-armor.js?v=r1435-217542982775"; // the Timemaster's Garb

// ---- The Great Sweep's 360° swing (great-sweep.ts GREAT_SWEEP_SWING; Tim 2026-11-14). One record, game.toolSwing, saved with
// the journey (exact resume); the same clock, hit and drawing in every area and both views. `mirage`: the Mirage of Blades swing,
// drawn only (the thrown blades deal the damage).
export function startToolSwing(game, now,o){
  const p=game.player,S=GREAT_SWEEP_SWING,mirage=o.mirage===true,tempo=sweepTempo(mirage?o.cooldownMs*S.mirage.fit/S.recoveryMs:game.toolCooldownScale()),T=sweepTimes(tempo,{});
  const prior=mirage?normalizeAttackVisual(p.attackVisual):o.priorTool,deadline=mirage?attackVisualDeadline(p,prior):0,continuing=mirage?prior?.toolKind==='great-sweep'&&prior.toolMotion?.v===1&&!prior.presentationCancelled&&deadline>now:!!o.priorPose,direction=mirage?(continuing?-(prior.toolMotion.direction||1):1):(o.direction===-1?-1:1);
  const aim=projectileDirection(game.save.lastAim?.x||0,game.save.lastAim?.y||0,p.facing),id=`sweep-${(game.save.effectCounter=(game.save.effectCounter||0)+1)}`;
  game.toolSwing={v:GREAT_SWEEP_RECORD_VERSION,id,mirage,freeze:!mirage&&game.sweepAwakened()/* great-sweep.ts SWEEP_FREEZE */,direction,tempo,elapsedMs:0,lastNow:now,busy:game.toolSwingBusy(now),stopLeft:0,stopUsed:false,contacted:false,hits:[],area:game.area,areaId:game.areaId(),levelId:String(game.map?.levelId||'root'),aim:{x:aim.x,y:aim.y},
    payload:{damage:mirage?0:o.damage,radius:mirage?BRAWLER['great-sweep'].radius:o.radius,imbue:mirage?0:o.imbue||0,healShare:mirage?0:o.healShare||0,echoCopies:mirage?[]:o.echoCopies||[]}};
  p.attackUntil=now+(mirage?200:240);
  const visual=stampAttackVisual(p,'sweep',T.recovery,null);if(!visual)return;
  const primary=game.save.equipment.primary?.id,priorPose=mirage?null:o.priorPose,baseKind=priorPose?prior.toolMotion.baseKind:primary==='primary-cinder-pike'?'cinder-pike':primary==='primary-verge-cleaver'?'verge-cleaver':'salvage-blade';
  visual.toolKind='great-sweep';if(!mirage)visual.heldTool=true;visual.toolMotion={v:1,entry:priorPose?[priorPose.yaw,priorPose.side,priorPose.up,priorPose.forward,priorPose.weight]:[0,0,0,0,0],direction,baseKind,carry:primaryCarryKind(game.save.equipment.primary)/* the carry as accepted (items.ts) */};visual.sweepSwing={v:1,id,tempo};p.actionVisualUntil=now+T.recovery;
}
// One tick: advance the clock (held in hit-stop), then, in the active window, hit what the blade crossed since the last tick
// (hilt to tip, all round) and the body bubble, once each per swing. The hits land through updateEffects (one short-lived
// effect limited to those foes, `only`), so glyphs, Imbue, Shadow Boxing's heal and the frenzy work as for every tool blow.
// Cancels (Tim, 2026-11-14: "the animation cancels but the Great Sweep still deals all its damage"): when the player starts
// anything else (a primary or Fists attack, another tool use, a dodge, a jump, a spell), the rest of the sweep resolves at
// once (resolveToolSwing) and the swing ends. `busy` holds what was already under way when the swing started or last ticked
// (2 casting, 4 dodging, 8 a Fists charge; a jump cancels where it starts), so only something newly begun cancels. Death, a stun and a change of area drop it.
export function tickToolSwing(game, now){
  const q=game.toolSwing;if(q?.v!==GREAT_SWEEP_RECORD_VERSION)return;
  const p=game.player,S=GREAT_SWEEP_SWING;
  if(!(p?.hp>0)||q.area!==game.area||q.areaId!==game.areaId()||q.levelId!==String(game.map?.levelId||'root')||now<(p.stunnedUntil||0)){game.toolSwing=null;return;} // a committed swing lands even if the gear changes under it, as an accepted tool shot does
  const v=p.attackVisual,busy=game.toolSwingBusy(now),begun=busy&~(Number(q.busy)||0);q.busy=busy;
  if(v?.sweepSwing?.id!==q.id||v.presentationCancelled||begun){game.resolveToolSwing(now);return;} // another action took the body: the rest of the blow lands now
  let d=Math.max(0,Math.min(1000,now-(Number(q.lastNow)||now)));q.lastNow=now;
  if(q.stopLeft>0){const held=Math.min(q.stopLeft,d);q.stopLeft-=held;d-=held;}
  const T=sweepTimes(q.tempo,game._sweepT||(game._sweepT={})),prev=q.elapsedMs,cur=prev+d;q.elapsedMs=cur;
  if(!q.mirage&&cur>T.windEnd&&prev<T.activeEnd){
    const aim=Math.atan2(q.aim.y,q.aim.x),deg=Math.PI/180,hits=game.toolSwingHits(q,aim+sweepDamageAngle(Math.max(prev,T.windEnd),T,q.direction)*deg,aim+sweepDamageAngle(Math.min(cur,T.activeEnd),T,q.direction)*deg);
    if(hits.length&&!q.stopUsed){q.stopUsed=true;const ms=game.hitStopConnect(now,'swing',hits,{ms:S.hitStopMs});q.stopMs=ms;if(ms>0){q.stopLeft=ms;p.attackUntil=Math.max(p.attackUntil||0,now)+ms;p.actionVisualUntil=(p.actionVisualUntil||now)+ms;v.hitStopMs=(Number(v.hitStopMs)||0)+ms;}}else if(hits.length&&q.stopMs>0)for(const e of hits)holdFoe(e,q.stopMs); // hit-stop (hitstop-actors.ts): the Wayfarer once, on the first hit; each foe the blade strikes pauses (later ones too)
  }
  if(cur>=T.recovery)game.toolSwing=null;
}
// What the Wayfarer has under way that a newly begun one cancels the swing: 2 casting, 4 dodging, 8 a Fists charge (a jump calls
// resolveToolSwing where it starts, so being put in the air by anything else does not cancel it).
// The awakened Great Sweep (great-sweep.ts SWEEP_FREEZE; Tim 2026-11-14): the equipped tool is the Great Sweep and is awakened.
export function sweepAwakened(game){const t=game.save.equipment.secondary;return!!t?.awakened&&rangedWeapon(t)?.brawlerTool==='great-sweep';}
// Its freeze class: the stagger governor's (bosses, guardians, world beasts and Gate Revenants are 'boss'; the Stalker too).
export function sweepFreezeClass(game, e){const k=staggerClass(e);return k==='elite'?'elite':k||e?.staggerImmune?'boss':'ordinary';}
// One touch of a freezing blade. A foe that is leaving (a retreat, a passing beast, at play) or cannot be struck is not frozen.
export function sweepFreezeHit(game, e,amount){
  if(!e||e.dead||e.untargetable||e.hidden||unharmablePerson(e)||e.retreating||e.fleeTo||e.passingBeast||e.playing||e.astralMount?.status==='mounted')return false;
  const wet=soaked(e,game.lastUpdateNow||0)?BENDERS_GOURD.soakedFreeze:1; // Soaked foes freeze faster (benders-gourd.ts BENDERS_GOURD.soakedFreeze)
  const on=sweepFreezeTouch(e,game.sweepFreezeClass(e),amount*wet,relicStatusDuration(game.save)); // the Timemaster's Garb (relic-armor.ts): the freeze holds longer
  if(on){const p=game.player;if(p&&p.heldBy===e.id){p.heldUntil=0;p.heldFirm=false;}game.cancelFrozenAttack(e,game.lastUpdateNow||0);} // frozen, it lets go of a held Wayfarer and drops its attack
  return on;
}
// Tim, 2026-11-14: "Freezes cancel the attacks they're winding up." A freeze ends whatever the foe was preparing or doing, by
// each brain's own cancel: an ordinary or elite foe's telegraph, strike, melee pattern and elite wind-up; a pack beast's
// attack as a poise break ends it (monster-pack.ts cancelPackAttack); a Gate Revenant's (resetGateAttack); the Stalker's act
// (stalker.ts cancelStalkerAct); a surfaced sea creature's telegraphed strike. Hazards it laid that have not yet armed (pack
// effects, elite and domain hazards, affix and boss-kit hazards) are taken back, so nothing of the cancelled attack lands.
// Shots already loosed fly on. Once thawed it starts afresh (its boss-kit and affix clocks are held while frozen).
export function cancelFrozenAttack(game, e,now){
  e.telegraph=0;e.strike=0;e.meleePhase=null;e.threatRange=null;e.windupStagger=null;e.strikeGeometry=null;e.attackAim=null;e.eliteWindup=0;e.eliteActive=0;
  if(e.packKind)cancelPackAttack(e);
  if(e.gatePredator)resetGateAttack(e);
  if(e.stalker||e.stalkerKin||e.stalkerDecoy)cancelStalkerAct(e);
  const sea=e.seaKind&&e.sea,sd=sea&&SEA_CREATURES[e.seaKind];if(sea&&sea.phase==='telegraph'&&['line','leap','ambush'].includes(sd?.pattern)){sea.phase='lurk';sea.t=0;}if(e.seaKind)e.seaTele=null;
  const id=e.id,keep=(list,pending)=>{if(!Array.isArray(list)||!list.length)return list;let n=0;for(const q of list)if(!pending(q))list[n++]=q;list.length=n;return list;};
  keep(game.packEffects,(f)=>f.owner===id&&f.arming>0);
  keep(game.eliteHazards,(h)=>h.owner===id&&h.arming>0);
  keep(game.affixHazards,(h)=>h.by===id&&now<h.armAt);
}
// Every frame: count the meters down; a filling meter slows its foe through the glyph slow (its own record, renewed briefly).
export function tickSweepFreezes(game, dt,now){
  for(const e of game.enemies){if(!e.sweepFreeze)continue;if(e.dead){delete e.sweepFreeze;continue;}
    if(sweepFrozen(e)){const ms=dt*1000,a=e.kitClock,b=e.affixClock;if(a)for(const k in a)if(Number.isFinite(a[k]))a[k]+=ms;if(b)for(const k in b)if(Number.isFinite(b[k]))b[k]+=ms;} // its boss-kit and affix moves wait out the freeze
    const f=tickSweepFreeze(e,game.sweepFreezeClass(e),dt);if(!(f<1))continue;const g=e.glyphSlow,until=now+SWEEP_FREEZE.slowMs;
    if(g?.frost){g.until=until;g.factor=f;}else if(g&&(g.until||0)>now){g.until=Math.max(g.until,until);g.factor=Math.min(Number(g.factor)||1,f);}else e.glyphSlow={until,factor:f,frost:true};}
}
export function toolSwingBusy(game, now){const p=game.player;return(now<(p.castUntil||0)?2:0)|(now<(p.dodgeUntil||0)?4:0)|(game.fistCharge?8:0);}
// The blow on the foes the blade touches sweeping from a0 to a1 (world radians), or, `full`, anywhere in the whole annulus;
// plus the body bubble; line of sight; once each per swing. The Echo glyph's repeats start with the first contact.
export function toolSwingHits(game, q,a0,a1,full=false){
  const p=game.player,S=GREAT_SWEEP_SWING,P=q.payload,cx=p.x+.5,cy=p.y+.45,tip=P.radius,width=mapWidth(game.map,game.area);
  if(!q.contacted){q.contacted=true;for(const c of P.echoCopies)game.effects.push({id:`${q.id}-echo-${c.index||1}`,kind:'great-sweep',brawler:true,x:cx,y:cy,life:BRAWLER['great-sweep'].lifetime,radius:tip,pulse:99,untilPulse:0,pulseIndex:0,hits:{},delay:c.delayMs/1000,damage:Math.max(1,Math.round(P.damage*c.share)),glyphHost:'tool',healShare:P.healShare,imbue:P.imbue*c.share,echo:true});} // the Echo glyph repeats the blow, as before
  const hits=(game._sweepHits||=[]);hits.length=0;
  for(const e of game.enemies){if(e.dead||e.untargetable||!game.bodyReach(e))continue;const id=String(e.id);if(q.hits.includes(id))continue;
    const extra=Math.max(0,enemyBodyRadius(e)-.38),r=extra+S.foePad,ex=e.x+.5,ey=e.y+.45,range=Math.hypot(ex-cx,ey-cy);
    if(range>S.bubble+extra&&!(full?range>=S.hilt-r&&range<=tip+r:sweptArcTouches(ex,ey,r,cx,cy,S.hilt,tip,a0,a1)))continue;
    let open=true;const n=Math.ceil(range*4);for(let i=1;i<n&&open;i++)if(!game.mapTileOpen(game.map,width,cx+(ex-cx)*i/n,cy+(ey-cy)*i/n))open=false;if(!open)continue;
    if(q.hits.length<S.maxHits)q.hits.push(id);hits.push(e);}
  if(q.freeze)for(const e of hits)game.sweepFreezeHit(e,SWEEP_FREEZE.touch.blade); // the awakened Great Sweep: what the blade touches freezes (great-sweep.ts SWEEP_FREEZE)
  if(hits.length)game.effects.push({id:`${q.id}-hit-${q.hits.length}`,kind:'great-sweep',brawler:true,swingHit:true,x:cx,y:cy,life:1e-4,radius:tip+8,pulse:99,untilPulse:0,pulseIndex:0,hits:{},only:hits.slice(),damage:P.damage,glyphHost:'tool',healShare:P.healShare,imbue:P.imbue});
  return hits;
}
// A cancelled swing: every foe still inside the whole circle that the blade has not struck is struck now, with the same blow
// (the Mirage swing deals nothing and just ends); the swing's own drawing stops and the new action proceeds at once.
export function resolveToolSwing(game, now){
  const q=game.toolSwing;if(q?.v!==GREAT_SWEEP_RECORD_VERSION)return;game.toolSwing=null;
  const v=game.player?.attackVisual;if(v?.sweepSwing?.id===q.id&&!v.presentationCancelled)v.presentationCancelled=true;
  if(q.mirage||q.elapsedMs>=sweepTimes(q.tempo,game._sweepT||(game._sweepT={})).activeEnd)return;
  game.toolSwingHits(q,0,0,true);
}
// Release 649 (tool-forms.ts MIRAGE): the Great Sweep with Mirage of Blades throws a spinning great blade (more with Echo),
// out to its reach and home again to the Wayfarer. Runtime only: the blades are projectiles.
export function mirageThrow(game, now = game.lastUpdateNow || 0) {
  if (now < (game.toolReadyAt || 0)) return false;
  const M = MIRAGE, p = game.player, glyphs = game.glyphLoadout("tool"), cx = p.x + .5, cy = p.y + .45, foe = game.mirageFoe();
  game.toolReadyAt = now + M.cooldown * 1000 * glyphs.mods.cooldown * (1 - game.armorBonus().attackSpeed);
  const d = foe ? projectileDirection(foe.x + .5 - cx, foe.y + .45 - cy, p.facing) : projectileDirection(game.save.lastAim?.x || 0, game.save.lastAim?.y || 0, p.facing);
  if (foe) game.aimMark = { id: foe.id, until: now + AIM_MARK.ms };
  const air = fieldOn(game.save, "charged-air") && game.spellRunning(now), CA = FIELD_PASSIVES["charged-air"], base = game.toolPower() * M.share * (air ? 1 + CA.damage : 1);
  const plan = echoPlan(glyphs), shares = [1, ...(plan ? plan.copies.map((c) => c.share) : [])].slice(0, M.max), frost = game.sweepAwakened();
  shares.forEach((share, i) => {
    const live = game.projectiles.filter((q) => q.mirage && !q.dead);
    if (live.length >= M.max) live.sort((a, b) => (b.returning ? 1 : 0) - (a.returning ? 1 : 0) || a.born - b.born)[0].dead = true; // the oldest on its way home goes
    const a = i ? (i % 2 ? 1 : -1) * M.spread * Math.ceil(i / 2) : 0, c = Math.cos(a), sn = Math.sin(a), blade = (game.mirageTurn = ((game.mirageTurn || 0) + 1) % 3);
    game.projectiles.push({ id: `mirage-${(game.save.effectCounter = (game.save.effectCounter || 0) + 1)}`, x: cx, y: cy, dx: d.x * c - d.y * sn, dy: d.x * sn + d.y * c, speed: M.speed, life: M.out / M.speed + M.back + 1, outFor: M.out / M.speed, damage: Math.max(1, Math.round(base * share * glyphs.mods.damage)), damageType: "physical", path: "straight", age: 0, hits: {}, glyphHost: "tool", pierce: 0, knife: true, mirage: true, ...(frost ? { sweepFreeze: true } : {}) /* the awakened Great Sweep: its blades freeze too */, blade: (blade + 2) % 3, born: now + i, grow: M.grow + (air ? CA.grow * 2 : 0), ...(air ? { scale: CA.scale } : {}), ...(i ? { echo: true } : {}) });
  });
  p.attackUntil = now + 200; stampAttackVisual(p, "mirage", 200, d); game.message = "Mirage of Blades!";
  return true;
}
// One frame of the mirage blades: out for `outFor` s, then home on the Wayfarer until caught or `back` s have passed.
export function tickMirage(game, dt) {
  const M = MIRAGE, p = game.player, px = p.x + .5, py = p.y + .45;
  for (const q of game.projectiles) {
    if (!q.mirage || q.dead) continue;
    if (!q.returning && q.age >= q.outFor) { q.returning = true; q.backAt = q.age; q.hits = {}; } // a fresh cut on the way in
    if (!q.returning) continue;
    const ax = px - q.x, ay = py - q.y, dist = Math.hypot(ax, ay);
    if (dist < M.catch || q.age - (q.backAt ?? q.age) >= M.back) { q.dead = true; continue; }
    let turn = Math.atan2(ay, ax) - Math.atan2(q.dy, q.dx); turn = Math.atan2(Math.sin(turn), Math.cos(turn)); // it turns (an arc), never snaps round
    const a = Math.atan2(q.dy, q.dx) + Math.max(-M.seekTurn * dt, Math.min(M.seekTurn * dt, turn)); q.dx = Math.cos(a); q.dy = Math.sin(a); q.speed = M.backSpeed;
  }
}
