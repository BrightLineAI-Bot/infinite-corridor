import { projectileVisualHeight } from "./actor-presentation.js?v=r1252-f6f61aefba58";
const TAU=Math.PI*2;
export const ENEMY_PROJECTILE_CAP=64;
export const DUNGEON_THREAT_TUNING_VERSION=1;

function normalize(v){const m=Math.hypot(Number(v?.x)||0,Number(v?.y)||0)||1;return{x:(Number(v?.x)||0)/m,y:(Number(v?.y)||0)/m}}
function rotate(v,a){return{x:v.x*Math.cos(a)-v.y*Math.sin(a),y:v.x*Math.sin(a)+v.y*Math.cos(a)}}
function scaledDamage(shooter,factor=1){return Math.max(1,Math.ceil((Number(shooter?.damage)||1)*factor))}
function projectile(shooter,now,id,direction,extra={}){const d=normalize(direction);return{x:(Number(shooter.x)||0)+.5,y:(Number(shooter.y)||0)+.42,id:`enemy-shot-${shooter.id}-${now}-${id}`,dx:d.x,dy:d.y,speed:ENEMY_SHOT.speed,life:ENEMY_SHOT.life,damage:scaledDamage(shooter),hostile:true,visualHeight:projectileVisualHeight(shooter),...(typeof shooter.id==='string'?{visualOwnerId:shooter.id}:{}),hits:{},path:'straight',...extra}}
function bounded(shots,activeCount,cap){return shots.slice(0,Math.max(0,Math.min(cap,ENEMY_PROJECTILE_CAP)-Math.max(0,activeCount)))}

export function enemyPatternWindup(shooter){if(shooter?.kind==='gravitantBell'||shooter?.kind==='riftColossus')return 1.15;if(shooter?.kind==='knifeChoir'||shooter?.kind==='vesperwing')return 1;return .9}

export function tuneDungeonThreat(enemy,{damageScale=1.25,cooldownScale=.85,minimumWindup=.62}={}){
 if(!enemy||enemy.dungeonThreatTuningVersion===DUNGEON_THREAT_TUNING_VERSION)return enemy;
 const originalDamage=Math.max(1,Number(enemy.damage)||1),originalMaxHp=Number(enemy.maxHp)||Number(enemy.hp)||1;
 enemy.damage=Math.max(originalDamage,Math.ceil(originalDamage*Math.min(1.35,Math.max(1.2,damageScale))));
 enemy.attackCooldownScale=(Number(enemy.attackCooldownScale)||1)*Math.min(.9,Math.max(.8,cooldownScale));
 enemy.minimumAttackWindup=Math.max(Number(enemy.minimumAttackWindup)||0,Math.min(.75,Math.max(.55,minimumWindup)));
 enemy.dungeonThreatTuningVersion=DUNGEON_THREAT_TUNING_VERSION;
 enemy.dungeonThreatBaseline={damage:originalDamage,maxHp:originalMaxHp};
 return enemy;
}

// The legacy shooters' volleys, as data (honest telegraphs, 2026-11-30): each plan's shots are fired by
// buildEnemyProjectilePattern and drawn ahead of the shot by the renderer's shot lanes (enemyShotPlan with the next sequence),
// so the warning is the volley itself. `angles` turn each shot off the aim; `each` holds the shot's own numbers in authored
// order (`damage` a share of the shooter's damage, `homingTurnRate` as [boss, other]); a plan with `one` fires a single shot
// whose id is its tag. ENEMY_SHOT is what every shot shares: its default speed and life, and `hit`, how near the Wayfarer's
// centre it must pass to land (game.ts updateProjectiles).
export const ENEMY_SHOT=Object.freeze({speed:4.2,life:2.4,hit:.46});
const plan=(tag,angles,each,one=false)=>Object.freeze({tag,angles:Object.freeze(angles),each:Object.freeze(each),one});
export const ENEMY_SHOT_PLANS=Object.freeze({
 foundryCone:plan('foundry-cone',[-.2,0,.2],{damage:.62}),
 foundryArc:plan('foundry-arc',[-.14,.14],{path:'arc',jumpable:true,speed:3.4,life:2.7,damage:.72}),
 foundrySweep:plan('foundry-sweep',[-.28,-.14,0,.14,.28],{speed:5.2,life:1.5,damage:.34}),
 bellRing:plan('ring',Array.from({length:8},(_,i)=>i*TAU/8),{speed:2.75,life:2.25,damage:.32}),
 choirSplit:plan('split',[0],{speed:3.2,life:2.5,damage:.48,splitAfter:.7,splitCount:3,splitSpread:.55},true),
 seeker:plan('seeker',[0],{speed:3.35,life:2.8,damage:.55,homingTurnRate:[1.25,.9],homingUntil:1.35},true),
 sentinelBlast:plan('blast',[0],{path:'grenade',speed:3.15,life:1.25,damage:.8,blastRadius:1.65},true),
 sentinelFan:plan('fan',[-.13,0,.13],{damage:.58,speed:4.8}),
 wispCone:plan('cone',[-.18,0,.18],{damage:.62}),
 wardenArc:plan('arc',[0],{path:'arc',jumpable:true,speed:3.35,life:2.8,damage:1.15},true),
 coilFork:plan('fork',[-.11,.11],{damage:.72}),
 single:plan('single',[0],{},true),
});
// Which plan a shooter fires as its `sequence`-th volley (pure: the renderer asks for the next one without firing it).
export function enemyShotPlan(shooter,sequence){
 const P=ENEMY_SHOT_PLANS,k=shooter?.kind,f=shooter?.foundryAttack;
 if(f==='threeShotCone')return P.foundryCone;
 if(f==='arcBurst')return P.foundryArc;
 if(f==='sweepingBeam')return P.foundrySweep;
 if((k==='gravitantBell'||k==='riftColossus')&&sequence%3===0)return P.bellRing;
 if(k==='knifeChoir'&&sequence%2===0)return P.choirSplit;
 if(k==='vesperwing'||k==='mireApostle')return P.seeker;
 if(k==='voidSentinel'&&sequence%4===0)return P.sentinelBlast;
 if(k==='voidSentinel')return P.sentinelFan;
 if(k==='cinderWisp')return P.wispCone;
 if(k==='sparkWarden'&&sequence%3===0)return P.wardenArc;
 if(k==='coilStalker'&&sequence%3===0)return P.coilFork;
 return P.single;
}
// The plan the shooter's next volley will use (its current windup's), without advancing its sequence.
export const nextEnemyShotPlan=(shooter)=>enemyShotPlan(shooter,(Number(shooter?.shotSequence)||0)+1);
function shotExtra(shooter,each){const out={};for(const k in each){const v=each[k];out[k]=k==='damage'?scaledDamage(shooter,v):k==='homingTurnRate'?(shooter.boss?v[0]:v[1]):v}return out}

export function buildEnemyProjectilePattern(shooter,aim,now=0,{activeCount=0,cap=ENEMY_PROJECTILE_CAP}={}){
 const d=normalize(aim),sequence=(shooter.shotSequence=(shooter.shotSequence||0)+1),P=enemyShotPlan(shooter,sequence);
 const shots=P.angles.map((a,i)=>projectile(shooter,now,P.one?P.tag:`${P.tag}-${i}`,a?rotate(d,a):d,shotExtra(shooter,P.each)));
 return bounded(shots,activeCount,cap);
}

export function advanceEnemyProjectileBehaviors(projectiles,target,dt,{cap=ENEMY_PROJECTILE_CAP}={}){
 const additions=[];
 for(const shot of projectiles){if(shot.dead||!shot.hostile||!(Number(shot.life)>0))continue;const age=Number(shot.age)||0;
  if(shot.homingTurnRate&&age<(shot.homingUntil??Infinity)&&target){const current=Math.atan2(shot.dy,shot.dx),desired=Math.atan2(target.y+.52-shot.y,target.x+.5-shot.x),delta=Math.atan2(Math.sin(desired-current),Math.cos(desired-current)),turn=Math.max(-shot.homingTurnRate*dt,Math.min(shot.homingTurnRate*dt,delta)),next=current+turn;shot.dx=Math.cos(next);shot.dy=Math.sin(next)}
  if(shot.splitAfter!=null&&!shot.splitDone&&age>=shot.splitAfter){shot.splitDone=true;const count=Math.max(2,Math.min(5,shot.splitCount||3)),spread=Math.min(.8,Math.max(.15,shot.splitSpread||.5)),base={x:shot.dx,y:shot.dy};for(let i=0;i<count;i++){const angle=count===1?0:-spread/2+spread*i/(count-1),d=rotate(base,angle);additions.push({...shot,id:`${shot.id}-split-${i}`,dx:d.x,dy:d.y,life:Math.min(1.6,shot.life),damage:Math.max(1,Math.ceil(shot.damage*.65)),age:0,splitAfter:null,splitDone:true})}shot.dead=true}
 }
 const live=projectiles.filter(p=>!p.dead),room=Math.max(0,Math.min(cap,ENEMY_PROJECTILE_CAP)-live.length);
 return [...live,...additions.slice(0,room)];
}
