import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { MOONBEAM_GEAR, MOONPHASE_GEAR, MOONBEAM_HERO_GEAR, MOONPHASE_HERO_GEAR, MOONBEAM_HILT, MOONPHASE_INLAY, MOONBEAM_LOOK, MOONBEAM_SHOULDER_POSE, MOONBEAM_NATIVE_SHOULDER_POSE, MOONBEAM_GARDE_POSE, MOONBEAM_EFFECT_MODELS, MOONBEAM_EFFECT_SLOTS, MOONBEAM_EFFECT_TRIANGLES, moonbeamEffectBudget, moonbeamEffectPlan, writeMoonbeamEffectSlot, sampleMoonbeamPose, moonbeamHeldProfile, drawMoonbeamHeld, drawMoonbeamEffects } from '../src/moonbeam-view.ts';
import { heroGearParts, writeCloseViewHeroGear, writeCloseViewModel, modelTriangleCount, MODEL_FLOATS } from '../src/close-view-models.ts';
import { closeViewHandRoles, closeViewHeldHand } from '../src/close-view-player-presentation.ts';
import { decodeCloseViewHero, createHeroPoseState, createHeroFrame, sampleCloseViewHero } from '../src/close-view-hero.ts';
const count=(p:any[])=>p.reduce((n,q)=>n+q.mesh.length/27,0);

test('crossed energy cuts share forward travel but occupy vertical then horizontal planes',()=>{
 const game:any={save:{moonbeam:{daggers:0}},player:{x:0,y:0},moonbeam:{flashes:[],shots:[
  {on:true,kind:'cross',plane:'vertical',x:2,y:3,dx:1,dy:0,width:.22},
  {on:true,kind:'cross',plane:'horizontal',x:2,y:3,dx:1,dy:0,width:.85}
 ]}};
 assert.equal(moonbeamEffectPlan(game,false,'full'),2);
 const slots=MOONBEAM_EFFECT_SLOTS.slice(0,2).map(q=>({...q}));
 assert.equal(slots[0].yaw,slots[1].yaw);assert.equal(slots[0].roll,Math.PI/2);assert.equal(slots[1].roll,0);
 const span=(S:any)=>{const out=new Float32Array(moonbeamEffectTrianglesForTest(S.kind)*3*10),end=writeMoonbeamEffectSlot(out,0,out.length,S),z=[] as number[];for(let i=2;i<end;i+=10)z.push(out[i]);return Math.max(...z)-Math.min(...z);};
 assert.ok(span(slots[0])>1,'overhead cut stands vertically');assert.ok(span(slots[1])<.2,'second cut lies horizontally');
 const overhead=sampleMoonbeamPose('light','empowered',.16/.35,.16/.35),horizontal=sampleMoonbeamPose('light','empowered',.28/.35,.16/.35);
 assert.ok(overhead.pitch>horizontal.pitch+.8,'body pose follows the same two actual contact times');
});
const moonbeamEffectTrianglesForTest=(kind:string)=>MOONBEAM_EFFECT_MODELS[kind].length/27;
test('Moonbeam solid held meshes retain the left anatomical socket and existing gear budget',()=>{
 // 2026-12-09 (Moon Phase refinements): the rapier gains a pommel, knuckle bow, quillons, swept rings and a ricasso (78);
 // Moonbeam grows from the same golden hilt and stays exactly 96. The imported hero draws grip-turned copies.
 assert.equal(count(MOONBEAM_GEAR),78);assert.equal(count(MOONPHASE_GEAR),96);
 for(const [name,parts,hero] of [['moonbeam',MOONBEAM_GEAR,MOONBEAM_HERO_GEAR],['moonphase',MOONPHASE_GEAR,MOONPHASE_HERO_GEAR]] as const){assert.equal(heroGearParts(name),hero);assert.equal(count(hero),count(parts));assert.equal(closeViewHeldHand(name),'left');assert.equal(closeViewHandRoles(name).grip,'rightSocket');assert.ok(parts.every(p=>p.mesh.every(Number.isFinite)));assert.ok(hero.every(p=>p.mesh.every(Number.isFinite)));assert.ok(count(parts)<=96);}
 assert.equal(closeViewHandRoles('salvage-blade').grip,'rightSocket');
 const C=MOONBEAM_LOOK,H=MOONBEAM_HILT;
 // One golden hilt: grip, pommel, quillon/knuckle-bow bar and outer swept ring are the same meshes in both forms.
 for(let i=0;i<4;i++)assert.deepEqual(MOONPHASE_GEAR[i].mesh,MOONBEAM_GEAR[i].mesh,`hilt part ${i} is shared`);
 const bar=MOONPHASE_GEAR[2].mesh;let back=Infinity,front=-Infinity,frontZ=-Infinity;for(let i=0;i<bar.length;i+=9){back=Math.min(back,bar[i+1]);if(bar[i+1]>H.y+.06){front=Math.max(front,bar[i+1]);frontZ=Math.max(frontZ,bar[i+2]);}}
 assert.ok(back<H.y-.11-.03,'the back quillon projects past the black spine');assert.ok(front>H.y+.06&&frontZ<C.base,'the front quillon and knuckle bow run under the edge side, below the wedge');
 const cyan=MOONPHASE_GEAR[4].mesh,spine=MOONPHASE_GEAR[5].mesh;let top=-Infinity,minY=Infinity,maxY=-Infinity;for(let i=0;i<spine.length;i+=9){top=Math.max(top,spine[i+2]);minY=Math.min(minY,spine[i+1]);maxY=Math.max(maxY,spine[i+1]);}assert.ok(Math.abs(top-(C.base+(C.phaseTip-C.base)*.8))<1e-6);assert.ok(Math.abs((maxY-minY)/.096-2.2916666667)<1e-6,'black spine is exactly 2.29x its former base width');
 let wedgeLow=Infinity;for(let i=2;i<cyan.length;i+=9)wedgeLow=Math.min(wedgeLow,cyan[i]);assert.ok(Math.abs(wedgeLow-C.base)<1e-6,'the wedge starts at the guard');
 for(let i=1;i<cyan.length;i+=9)assert.ok(cyan[i]>=-.25-1e-7,'cyan wedge never crosses the removed broadface half-plane');
 for(let i=0;i<cyan.length;i+=27){const ax=cyan[i+9]-cyan[i],ay=cyan[i+10]-cyan[i+1],az=cyan[i+11]-cyan[i+2],bx=cyan[i+18]-cyan[i],by=cyan[i+19]-cyan[i+1],bz=cyan[i+20]-cyan[i+2];assert.ok(Math.hypot(ay*bz-az*by,az*bx-ax*bz,ax*by-ay*bx)>1e-9,'closed wedge faces stay nondegenerate');}
 const edgeStations=[[C.base,.31,.045],[1.23,.25,.04],[1.33,.30,.037],[1.67,.17,.03],[1.76,.22,.026],[C.phaseTip,.006,.004]],spineStations=[[C.base,.11,.049],[C.base+(C.phaseTip-C.base)*C.spineShare,.045,.025]],sample=(stations:number[][],z:number,n:number)=>{let i=1;while(i<stations.length-1&&z>stations[i][0])i++;const a=stations[i-1],b=stations[i],t=Math.max(0,Math.min(1,(z-a[0])/(b[0]-a[0])));return a[n]+(b[n]-a[n])*t;};
 const inlays=MOONPHASE_GEAR.slice(6);assert.equal(MOONPHASE_GEAR.length,8,'one connected white inlay on each broadface');assert.equal(inlays.length,2);assert.ok(inlays.some(p=>p.mesh[0]<.17)&&inlays.some(p=>p.mesh[0]>.17));assert.ok(inlays.every(p=>p.mesh.every(Number.isFinite)),'white inlay remains valid on both faces');
 for(const p of inlays){const side=Math.sign(p.mesh[0]-.17);assert.equal(p.mesh.length/27,2*(MOONPHASE_INLAY.length-1));for(let i=0;i<p.mesh.length;i+=9){const x=p.mesh[i],y=p.mesh[i+1],z=p.mesh[i+2],edge=-.25+sample(edgeStations,z,1),spineEdge=-.25+sample(spineStations,z,1),h=sample(edgeStations,z,1),face=.17+side*(sample(edgeStations,z,2)*(1-(y+.25)/h)+.003);assert.ok(y>spineEdge-1e-9&&y<edge-.02,'each white vertex stays clear of spine and cyan edge at its own height');assert.ok(Math.abs(x-face)<1e-6,'white face follows the local wedge face');assert.ok(p.mesh[i+3]*side>.95,'white broadface normal points outward');}
  for(let t=0;t+54<=p.mesh.length-27;t+=54){const shared=[0,9,18].some(a=>[0,9,18].some(b=>[0,1,2].every(k=>Math.abs(p.mesh[t+27+a+k]-p.mesh[t+54+b+k])<1e-12)));assert.ok(shared,'consecutive inlay segments meet (connected)');}}
});
test('gear writer follows source-right anatomical-left socket in front and rear views',()=>{
 for(const yaw of [0,Math.PI]){const c=Math.cos(yaw),s=Math.sin(yaw),socket=(x:number)=>Float32Array.of(c,s,0,0,-s,c,0,0,0,0,1,0,x,2,1,1),left=socket(300),right=socket(3),out=new Float32Array(3000);const end=writeCloseViewHeroGear(out,0,{profile:'moonphase',primaryStage:null,leftSocket:left,rightSocket:right});assert.equal(end,96*3*MODEL_FLOATS);for(let i=0;i<end;i+=MODEL_FLOATS)assert.ok(out[i]<10,'uses anatomical-left socket, never the distant opposite hand');}
});
test('native rapier body stays unchanged and empowered elbow and gear remain inside their budgets',()=>{
 assert.equal(modelTriangleCount('playerMoonbeam'),modelTriangleCount('playerUnarmed'));assert.equal(modelTriangleCount('playerMoonphase'),modelTriangleCount('playerUnarmed')+12,'empowered fallback adds one elbow ring within the existing body budget');
 for(const kind of ['playerMoonbeam','playerMoonphase','playerMoonbeamGear','playerMoonphaseGear'])for(const pose of ['idle','attack']){const out=new Float32Array(256*3*10);const n=writeCloseViewModel(out,0,{kind,pose,x:2,y:3,z:0,yaw:.7,phase:0,pace:0,amount:.3,moonbeamMove:'slash1',moonbeamContact:.3});assert.equal(n,modelTriangleCount(kind)*30);assert.ok(out.slice(0,n).every(Number.isFinite));assert.ok(modelTriangleCount(kind)<=256);}
});

test('both native forms carry their hilt on the anatomical left in front and rear views',()=>{
 for(const kind of ['playerMoonbeamGear','playerMoonphaseGear'])for(const yaw of [0,Math.PI]){
  const out=new Float32Array(modelTriangleCount(kind)*30);writeCloseViewModel(out,0,{kind,pose:'idle',x:0,y:0,z:0,yaw,phase:0,pace:0,amount:0});
  let side=0;const count=MOONBEAM_GEAR[0].mesh.length/9;
  for(let i=0;i<count;i++)side+=-out[i*10]*Math.sin(yaw)+out[i*10+1]*Math.cos(yaw);
  assert.ok(side/count<-.15,`${kind} hilt remains on the left at yaw ${yaw}`);
 }
 assert.equal(closeViewHeldHand('verge-cleaver'),'left');assert.equal(closeViewHeldHand('blunderbuss'),'right');
});

test('Standard View puts Moon Phase in the left hand for every facing',()=>{
 for(const [facing,side] of [['up',-1],['down',1],['right',-1],['left',1]] as const)for(const empowered of [false,true]){
  const shifts:number[][]=[];const ctx:any=new Proxy({translate(x:number,y:number){shifts.push([x,y]);}},{get(o,k){return k in o?o[k]:()=>{};},set(o,k,v){o[k]=v;return true;}});
  drawMoonbeamHeld(ctx,100,100,32,facing,empowered);
  assert.equal(shifts[0][0],100+side*(empowered?.25:.22)*32);assert.equal(shifts[0][1],100+(empowered?-.14:.18)*32);
 }
});
test('native Moonbeam vertices hold en garde (rapier) or the shoulder carry and guard overhead point-down in both views',()=>{
 for(const [kind,parts] of [['playerMoonbeamGear',MOONBEAM_GEAR],['playerMoonphaseGear',MOONPHASE_GEAR]] as const)for(const yaw of [0,Math.PI])for(const reduceMotion of [false,true]){
  // Locate the blade's base and tip in the source mesh, then inspect the corresponding final GPU vertices.
  const bi=parts===MOONBEAM_GEAR?parts.length-1:4,blade=parts[bi].mesh,vertexStart=parts.slice(0,bi).reduce((n,p)=>n+p.mesh.length/9,0);let low=Infinity,high=-Infinity;
  for(let i=2;i<blade.length;i+=9){low=Math.min(low,blade[i]);high=Math.max(high,blade[i]);}
  const ends=(pose:string,move:string)=>{const out=new Float32Array(modelTriangleCount(kind)*30);const n=writeCloseViewModel(out,0,{kind,pose,x:2,y:3,z:.2,yaw,phase:0,pace:0,amount:.3,moonbeamMove:move,moonbeamContact:.3,reduceMotion});assert.equal(n,out.length);const base=[0,0,0],tip=[0,0,0];let nb=0,nt=0;for(let i=0;i<blade.length;i+=9){const b=Math.abs(blade[i+2]-low)<1e-6,t=Math.abs(blade[i+2]-high)<1e-6;if(!b&&!t)continue;const dst=b?base:tip,o=(vertexStart+i/9)*10;for(let j=0;j<3;j++)dst[j]+=out[o+j];if(b)nb++;else nt++;}for(let j=0;j<3;j++){base[j]/=nb;tip[j]/=nt;}const dz=tip[2]-base[2],length=Math.hypot(...tip.map((v,i)=>v-base[i]));return{base,vertical:dz/length};};
  const carry=ends('idle','slash1'),guard=ends('attack','guard');if(kind==='playerMoonphaseGear')assert.ok(Math.abs(carry.vertical-Math.sin(MOONBEAM_NATIVE_SHOULDER_POSE.pitch))<.01,'asymmetric blade centroids slope back over the shoulder; the separate fitting test measures its exact axis');else assert.ok(carry.vertical>.15&&Math.abs(carry.vertical-Math.sin(MOONBEAM_GARDE_POSE.pitch))<.01,`${kind}: en garde points forward and a little up`);assert.ok(guard.vertical<-.8,`${kind}: guard points down`);if(kind==='playerMoonbeamGear')assert.ok(guard.base[2]>carry.base[2]+.2,`${kind}: guard raises the hilt`);
 }
});
test('accepted combo poses have distinct contacts and return to the tip-up carry',()=>{
 const idle=sampleMoonbeamPose('slash1','base',0),a=sampleMoonbeamPose('slash1','base',.3),b=sampleMoonbeamPose('slash2','base',.3),thrust=sampleMoonbeamPose('thrust','base',.3);
 assert.ok(idle.pitch>0);assert.ok(a.yaw>b.yaw);assert.ok(thrust.forward>a.forward);assert.equal(thrust.pitch,0);
 for(const move of ['slash1','slash2','thrust','medium','counter','auger'])assert.deepEqual(sampleMoonbeamPose(move,'base',1),idle);
 assert.notEqual(sampleMoonbeamPose('thrust','empowered',.3).forward,thrust.forward,'greatblade third normal is another horizontal swing');
 const guard=sampleMoonbeamPose('guard','base',.5);assert.ok(guard.pitch<0&&guard.up>0);assert.ok(sampleMoonbeamPose('medium','empowered',0,0).forward>.8,'dash is already committed when contact delay is zero');assert.ok(modelTriangleCount('moonbeamShrine')<=256);
 assert.equal(moonbeamHeldProfile({save:{moonbeam:{uses:0}}},{moonbeamForm:'empowered'},true),'moonphase');
});
const meta=JSON.parse(fs.readFileSync(new URL('../assets/wayfarer/rogue-v2.json',import.meta.url),'utf8')),bytes=fs.readFileSync(new URL('../assets/wayfarer/rogue-v2.bin',import.meta.url)),asset=decodeCloseViewHero(meta,bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
test('existing imported Wayfarer poses both Moonbeam forms with finite left-hand attachment',()=>{
 for(const heldProfile of ['moonbeam','moonphase'])for(const move of ['slash1','slash2','thrust','light','medium','full','guard','auger','transform'])for(const phase of [0,.3,.7,1])for(const reducedMotion of [false,true]){const state=createHeroPoseState(asset),frame=createHeroFrame(asset);assert.equal(sampleCloseViewHero(asset,state,{heldProfile,handProfile:heldProfile,nowMs:1000,reducedMotion,x:0,y:0,groundZ:0,liftZ:0,yaw:0,height:1.38,speed:0,gaitPhase:0,alpha:1,tint:[1,1,1],action:{kind:'melee',profile:'melee',phase,moonbeamMove:move,moonbeamContact:.3}},frame),true);assert.equal(state.clip,heldProfile==='moonphase'?'derived-moonphase':'derived-moonbeam');assert.ok(frame.rightSocket.every(Number.isFinite));assert.ok(Number.isFinite(state.primaryGripResidual));}
});
function scene(){return{presentation:{},moonbeam:{shots:Array.from({length:48},(_,i)=>({on:true,kind:['wave','cross','auger','dagger','sword'][i%5],x:i*.1,y:2,dx:1,dy:0,width:.8,age:.1,wait:0,returning:i%2===0})),flashes:Array.from({length:12},(_,i)=>({on:true,kind:['burst','spin','counter-beam'][i%3],x:2,y:3,dx:1,dy:0,radius:2,life:.2}))}};}
test('fixed effect slots and all quality tiers obey exact triangle bounds with finite normals',()=>{
 assert.ok(moonbeamEffectBudget('unknown')<=moonbeamEffectBudget('low'));const slots=MOONBEAM_EFFECT_SLOTS.slice();
 for(const tier of ['low','balanced','full'])for(const reduce of [false,true]){const g=scene(),before=JSON.stringify(g),n=moonbeamEffectPlan(g,reduce,tier),out=new Float32Array(MOONBEAM_EFFECT_TRIANGLES*30+1).fill(1234),end=moonbeamEffectBudget(tier)*30;let at=0;assert.ok(n<=(reduce?12:32));for(let i=0;i<n;i++){assert.equal(slots[i],MOONBEAM_EFFECT_SLOTS[i]);at=writeMoonbeamEffectSlot(out,at,end,MOONBEAM_EFFECT_SLOTS[i]);}assert.ok(at<=end);assert.equal(out[end],1234);assert.ok(out.slice(0,at).every(Number.isFinite));for(let i=3;i<at;i+=10)assert.ok(Math.abs(Math.hypot(out[i],out[i+1],out[i+2])-1)<1e-5);assert.equal(JSON.stringify(g),before);}
 for(const m of Object.values(MOONBEAM_EFFECT_MODELS)){assert.ok(m.length/27<=96);assert.ok(m.every(Number.isFinite));}
 const augerGame:any={save:{moonbeam:{daggers:0}},player:{x:0,y:0},presentation:{quality:'full'},moonbeam:{flashes:[],shots:[{on:true,kind:'auger',x:1,y:2,dx:1,dy:0,width:.45,age:.1,wait:0}]}};assert.equal(moonbeamEffectPlan(augerGame,false,'full'),1);const augerSlot=MOONBEAM_EFFECT_SLOTS[0],augerMesh=MOONBEAM_EFFECT_MODELS.auger,ys=[];for(let i=1;i<augerMesh.length;i+=9)ys.push(augerMesh[i]*augerSlot.scale);const visualWidth=Math.max(...ys)-Math.min(...ys);assert.equal(augerSlot.scale,.55);assert.ok(visualWidth>=.38&&visualWidth<=.43,`auger visual width ${visualWidth} stays near chest width`);
 const S=MOONBEAM_EFFECT_SLOTS[0],tiny=new Float32Array(12).fill(99);assert.equal(writeMoonbeamEffectSlot(tiny,0,12,S),0);assert.ok(tiny.every(x=>x===99));
});
test('Standard draw balances canvas state and Close View capture omits billboard effects',()=>{
 let depth=0,calls=0;const ctx:any=new Proxy({save(){depth++;},restore(){depth--;}},{get(o,k){return k in o?o[k]:()=>{calls++;};},set(o,k,v){o[k]=v;return true;}});
 for(const empowered of [false,true])drawMoonbeamHeld(ctx,10,10,32,'down',empowered,{moonbeamMove:'slash1',aim:{x:1,y:0},durationMs:300,moonbeamContactMs:90},.3);
 drawMoonbeamEffects(ctx,scene(),p=>[p.x,p.y],32);assert.equal(depth,0);assert.ok(calls>10);const before=calls;drawMoonbeamEffects(ctx,scene(),p=>[p.x,p.y],32,{});assert.equal(calls,before);
});
// Standard View taps as weighted swings round the body (Tim, 2026-12-11: "jiggly... no weight... not showing the crescent").
import { MOONBEAM } from '../src/moonbeam.ts';
import { moonbeamSwingIndicator, moonbeamSwingStep, moonbeamStandardForm, MOONBEAM_STD_SWING } from '../src/moonbeam-view.ts';
const tapRecord=(move:string,form:string,dur:number,contact:number)=>({weaponKind:'moonbeam',moonbeamMove:move,moonbeamForm:form,durationMs:dur,moonbeamContactMs:contact,aim:{x:1,y:0}});
test('Standard View tap swings follow the hit arc in one weighted sweep: cut, cut back, then a jab, in both forms',()=>{
 for(const [form,dur,contact,arc] of [['base',MOONBEAM.tap.cadence*1000,MOONBEAM.contact.rapier*1000,MOONBEAM.tap.arc],['empowered',MOONBEAM.great.cadence*1000,MOONBEAM.contact.great*1000,MOONBEAM.great.arc]] as const){
  const emp=form==='empowered';
  const s1=moonbeamSwingStep('slash1',emp,dur,contact)!,s2=moonbeamSwingStep('slash2',emp,dur,contact)!,s3=moonbeamSwingStep('thrust',emp,dur,contact)!;
  assert.deepEqual([s1.from,s1.to],[-arc/2,arc/2],'first cut: the aim\'s left to its right, the hit\'s own arc');assert.deepEqual([s2.from,s2.to],[arc/2,-arc/2],'second cut back');
  assert.equal(s3.thrust,true,'third: a jab');assert.equal(s1.windupMs,contact,'the strike starts at the tap\'s contact');assert.equal(s1.recoveryMs,dur);
  assert.equal(moonbeamSwingStep('medium',emp,dur,contact),null);
  for(const move of ['slash1','slash2']){const r=tapRecord(move,form,dur,contact);let prev:number|null=null,dir=0,turns=0,trail=false;
   for(let i=0;i<=200;i++){const q:any=moonbeamSwingIndicator(r,i/200,emp,2,0,0,{});if(q.phase==='active'){trail=true;const lo=Math.min(q.relFrom,q.relTo)-1e-9,hi=Math.max(q.relFrom,q.relTo)+1e-9;assert.ok(q.relTrail>=lo&&q.relTrail<=hi,'the crescent stays on the hit arc');}
    if(prev!=null){const d=Math.sign(q.relAngle-prev);if(d&&dir&&d!==dir)turns++;if(d)dir=d;}prev=q.relAngle;}
   assert.ok(trail,`${form} ${move}: a crescent`);assert.ok(turns<=1,`${form} ${move}: no wobble (${turns} turns; only the follow-through settling)`);}
  const before=moonbeamSwingIndicator(tapRecord('slash1',form,dur,contact),(contact-1)/dur,emp,2,0,0,{}) as any,after=moonbeamSwingIndicator(tapRecord('slash1',form,dur,contact),(contact+1)/dur,emp,2,0,0,{}) as any;
  assert.equal(before.phase,'hold');assert.equal(after.phase,'active');
 }
 const jab:any=moonbeamSwingIndicator(tapRecord('thrust','empowered',600,180),.5,true,2.2,0,0,{});assert.ok(Math.abs(jab.cone-MOONBEAM.great.arc/2*Math.PI/180)<1e-9,'Moonbeam\'s jab lights its whole cut cone');
});
test('drawMoonbeamHeld draws a tap at its reach with the crescent, and moonbeamStandardForm supplies that reach',()=>{
 const arcs:number[]=[],styles=new Set<string>();const ctx:any=new Proxy({},{get:(t:any,k)=>k==='arc'?((x:number,y:number,r:number)=>arcs.push(r)):k in t?t[k]:(()=>{}),set:(t:any,k,v)=>{if(k==='fillStyle'||k==='strokeStyle')styles.add(v);t[k]=v;return true;}});
 const r=tapRecord('slash1','base',280,60);drawMoonbeamHeld(ctx,0,0,32,'right',false,r,100/280,1.65);
 assert.ok(arcs.some(a=>Math.abs(a-1.65*32*.94)<1e-6),'the crescent at the reach');assert.ok(styles.has(MOONBEAM_STD_SWING.look.edge)&&styles.has('#cceef0')&&styles.has('#d9b45c'));
 arcs.length=0;drawMoonbeamHeld(ctx,0,0,32,'right',false,r,100/280);assert.equal(arcs.length,0,'without a reach: the pose as before');
 const g:any={save:{moonbeam:{uses:0}},moonbeamReach:(n:number)=>n*2,player:{attackVisual:r,attackUntil:1280,actionVisualUntil:0}};
 assert.ok(Math.abs(moonbeamStandardForm(g,1100).reach-MOONBEAM.tap.reach*2)<1e-9);g.player.attackVisual={...r,moonbeamMove:'light'};assert.ok(Math.abs(moonbeamStandardForm(g,1100).reach-MOONBEAM.light.reach*2)<1e-9,'the flurry at its own reach');
 g.player.attackVisual={...r,moonbeamMove:'medium'};assert.equal(moonbeamStandardForm(g,1100).reach,0);
});
test('the light step leaves the dash wake, and Standard View draws crescents and beams in the swing plane',()=>{
 const game:any={save:{moonbeam:{daggers:0}},player:{x:1,y:0},moonbeam:{action:{mode:'step',form:'rapier',startX:.5,startY:.45},flashes:[{on:true,kind:'counter-beam',x:1,y:1,dx:1,dy:0,radius:9,life:.2}],shots:[{on:true,kind:'wave',x:3,y:.45,dx:1,dy:0,width:.85,age:.05,left:6,speed:7}]}};
 const n=moonbeamEffectPlan(game,false,'full'),slots=MOONBEAM_EFFECT_SLOTS.slice(0,n);
 assert.ok(slots.some(q=>q.kind==='wake'),'a wake behind the step');assert.ok(slots.filter(q=>q.kind==='crescent'||q.kind==='beam').every(q=>q.flat===1));
 game.moonbeam.action.mode='dash';game.moonbeam.action.form='great';game.player.x=2;moonbeamEffectPlan(game,false,'full');
});
test('the light charge draws its cuts on the same pattern: the rapier\'s three jabs, Moonbeam\'s jab then level cut',()=>{
 const F=MOONBEAM.contact.flurry*1000,G=MOONBEAM.light.gap*1000,rapier={weaponKind:'moonbeam',moonbeamMove:'light',moonbeamForm:'base',durationMs:400,moonbeamContactMs:F,aim:{x:0,y:1}};
 for(let i=0;i<3;i++){const q:any=moonbeamSwingIndicator(rapier,(F+i*G+10)/400,false,1.8,0,0,{});assert.equal(q.phase,'active',`cut ${i} strikes at its contact`);assert.equal(q.thrust,true);assert.equal(q.lane,1);assert.ok(Math.abs(q.aim-Math.PI/2)<1e-9,'along the step');}
 const mid:any=moonbeamSwingIndicator(rapier,(F+G-30)/400,false,1.8,0,0,{});assert.equal(mid.weight,1,'the blade stays out between cuts');
 const C=MOONBEAM.contact.crossed*1000,X=MOONBEAM.great.crossGap*1000,crossed={...rapier,moonbeamForm:'empowered',durationMs:350,moonbeamContactMs:C};
 const a:any=moonbeamSwingIndicator(crossed,(C+10)/350,true,2.2,0,0,{}),b:any=moonbeamSwingIndicator(crossed,(C+X+10)/350,true,2.2,0,0,{});
 assert.equal(a.thrust,true);assert.equal(b.thrust,false);assert.equal(b.phase,'active');assert.ok(b.relTrail!=null);
});
