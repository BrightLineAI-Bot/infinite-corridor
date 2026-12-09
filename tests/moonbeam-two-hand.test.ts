import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { sampleMoonbeamPose, MOONBEAM_MOVES, MOONBEAM_TWO_HAND, MOONBEAM_EFFECT_MODELS, MOONBEAM_EFFECT_SLOTS, moonbeamEffectPlan, moonbeamEffectBudget,
  moonbeamEffectTriangles, writeMoonbeamEffectSlot, MOONBEAM_TRAIL_TRIANGLES, createMoonbeamTrail, recordMoonbeamTrail, writeMoonbeamTrail, moonbeamTrailActive } from '../src/moonbeam-view.ts';
import { decodeCloseViewHero, createHeroPoseState, createHeroFrame, sampleCloseViewHero, MOONBEAM_SUPPORT_GRIP } from '../src/close-view-hero.ts';
import { MOONBEAM as M, moonbeamPress, tickMoonbeam, moonbeamCounter } from '../src/moonbeam.ts';

const meta=JSON.parse(fs.readFileSync(new URL('../assets/wayfarer/rogue-v2.json',import.meta.url),'utf8'));
const bytes=fs.readFileSync(new URL('../assets/wayfarer/rogue-v2.bin',import.meta.url));
const asset=decodeCloseViewHero(meta,bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
const input=(profile,extra={})=>({heldProfile:profile,handProfile:profile,nowMs:1000,reducedMotion:false,x:0,y:0,groundZ:0,liftZ:0,yaw:0,height:1.38,speed:0,gaitPhase:0,alpha:1,tint:[1,1,1],action:null,...extra});
function pose(profile,move,phase,contact,extra={}){const state=createHeroPoseState(asset),frame=createHeroFrame(asset);assert.equal(sampleCloseViewHero(asset,state,input(profile,{action:{kind:'melee',profile:'melee',phase,moonbeamMove:move,moonbeamContact:contact},...extra}),frame),true);return{state,frame};}
const CONTACT={medium:0,charge:0,full:.3,transform:.5};
const phases=Array.from({length:21},(_,i)=>i/20);
// Where the right hand's grip node (6, Fist1.L) should be: MOONBEAM_SUPPORT_GRIP in the left hand's weapon frame (node 16).
function supportMiss(state){
 const g=state.global,w=16*16,h=6*16,S=MOONBEAM_SUPPORT_GRIP,ws=state.worldScale,l=[0,1,2].map(a=>Math.hypot(g[w+a*4],g[w+a*4+1],g[w+a*4+2]));let pos=0,rot=0;
 for(let c=0;c<3;c++){const want=g[w+12+c]+(g[w+c]/l[0]*S.at[0]+g[w+4+c]/l[1]*S.at[1]+g[w+8+c]/l[2]*S.at[2])/ws;pos=Math.max(pos,Math.abs(g[h+12+c]-want));}
 for(let j=0;j<3;j++){const lh=Math.hypot(g[h+j*4],g[h+j*4+1],g[h+j*4+2]);let dot=0;for(let c=0;c<3;c++)dot+=g[h+j*4+c]/lh*(g[w+c]/l[0]*S.rot[j]+g[w+4+c]/l[1]*S.rot[3+j]+g[w+8+c]/l[2]*S.rot[6+j]);rot=Math.max(rot,1-dot);}
 return{pos,rot};
}

test('Moonbeam is swung two-handed: the right hand lands on the pommel whenever the pose grips with both',()=>{
 let gripped=0;
 for(const move of MOONBEAM_TWO_HAND.moves)for(const phase of phases){const contact=CONTACT[move]??.3,P=sampleMoonbeamPose(move,'empowered',phase,contact,{});if(P.two<1)continue;gripped++;
  for(const reducedMotion of [false,true]){const {state,frame}=pose('moonphase',move,phase,contact,{reducedMotion}),m=supportMiss(state);
   assert.ok(frame.positionsNormals.every(Number.isFinite));
   assert.ok(m.pos<.004,`${move} ${phase}: right hand on the pommel (${m.pos.toFixed(4)})`);assert.ok(m.rot<.01,`${move} ${phase}: fist turned with the grip (${m.rot.toFixed(4)})`);
   assert.ok(state.primaryGripResidual<.004,`${move} ${phase}: left hand holds the grip`);}}
 assert.ok(gripped>=60,`two-handed frames sampled (${gripped})`);
 for(const move of MOONBEAM_TWO_HAND.moves){const contact=CONTACT[move]??.3;assert.equal(sampleMoonbeamPose(move,'empowered',contact||.5,contact,{}).two,1,`${move} grips with both at contact`);}
});

test('the one-handed carries stay one-handed: rapier, the shoulder rest, guard and counter',()=>{
 for(const move of MOONBEAM_MOVES)for(const phase of phases)assert.equal(sampleMoonbeamPose(move,'base',phase,.3,{}).two,0,`rapier ${move}`);
 for(const move of ['guard','counter','auger'])for(const phase of phases)assert.equal(sampleMoonbeamPose(move,'empowered',phase,.3,{}).two,0,move);
 assert.equal(sampleMoonbeamPose('slash1','empowered',0,.3,{}).two,0,'the shoulder rest');
});

test('charged thrust: crouched wide charge and a held lunge for both forms; the rapier aims with its free hand',()=>{
 const feet=state=>{const g=state.global,a=meta.nodes.findIndex(n=>/Foot.*L|L.*Foot/i.test(n.name)),b=meta.nodes.findIndex(n=>/Foot.*R|R.*Foot/i.test(n.name));return a<0||b<0?null:[g[a*16+12]-g[b*16+12],g[a*16+14]-g[b*16+14]];};
 for(const profile of ['moonbeam','moonphase']){
  const idle=pose(profile,'guard',.3,.3).state,charge=pose(profile,'charge',.5,0).state,lunge=pose(profile,'medium',.5,0).state;
  const fi=feet(idle),fc=feet(charge),fl=feet(lunge);
  assert.ok(fi&&fc&&fl,"foot nodes found");{assert.ok(Math.abs(fc[0])>Math.abs(fi[0])+.04,`${profile}: charge stands wider (${fi[0].toFixed(3)} -> ${fc[0].toFixed(3)})`);}
  {assert.ok(Math.abs(fl[1])>.25,`${profile}: lunge splits the feet front and back (${fl[1].toFixed(3)})`);}
  const s=pose(profile,'charge',.5,0).frame.rightSocket,t=pose(profile,'medium',.5,0).frame.rightSocket,l=Math.hypot(t[0],t[1],t[2]);
  assert.ok(s[12]<t[12]-.25,`${profile}: blade drawn back while charging, driven forward on release`);assert.ok(-t[0]/l>.95,`${profile}: blade leads the lunge`);
 }
 // The rapier's free (anatomical right) hand: forward like an aiming arm while charging, trailing behind the blade on release.
 const g=pose('moonbeam','charge',.5,0).state.global,aim=g[7*16+14]-g[12*16+14];assert.ok(aim>.25,`rapier aims forward (${aim.toFixed(3)})`);
 assert.equal(sampleMoonbeamPose('charge','base',.5,0,{}).aim,1);
 const r=pose('moonbeam','medium',.5,0).state.global;assert.ok(r[7*16+14]<r[18*16+14],'rapier free hand trails the blade hand');
 // The glide holds the lunge: the same pose across the travel, no gait.
 for(const form of ['base','empowered']){const a=sampleMoonbeamPose('medium',form,.15,0,{}),b=sampleMoonbeamPose('medium',form,.75,0,{});assert.ok(Math.abs(a.lunge-b.lunge)<.02&&a.stride===b.stride,`${form}: lunge held through the glide`);}
});

function arena(){
 const g={save:{equipment:{primary:{id:M.key,awakened:null}},activeWeaponSlot:'primary',moonbeam:{v:1,gauge:0,uses:999,daggers:3}},player:{x:0,y:0,hp:100,stamina:100},enemies:[],area:'test',map:{levelId:'root'},time:0,
  moonbeamPower:()=>100,moonbeamReach:n=>n,moonbeamCooldownScale:()=>1,moonbeamAim:d=>d||{x:1,y:0},moonbeamChargeScale:()=>1,moonbeamRephraseOn:()=>false,moonbeamOpen:()=>true,
  moonbeamMove(dx,dy){this.player.x+=dx;this.player.y+=dy;return true;},moonbeamDrag(e,dx,dy){e.x+=dx;e.y+=dy;},moonbeamBlow(e,n){return Math.min(n,e.hp);},moonbeamVisual(){},chargedRelease(){},areaId:()=>'one'};
 for(let i=0;i<6;i++)g.enemies.push({id:`e${i}`,x:1+i,y:(i%3)-1,hp:1e9});return g;
}
test('60 s of cooldown-wiped Moonbeam spam keeps every effect, pool and trail bounded and finite',()=>{
 const g=arena(),out=new Float32Array(1024*30),T=createMoonbeamTrail(),sock=new Float64Array(16);let held=false,maxSlots=0,maxTri=0;
 for(let f=0;f<3750;f++){const dt=.016;g.time+=dt*1000;g.lastUpdateNow=g.time;if(g.moonbeam)g.moonbeam.ready=0;
  if(f%7===0)moonbeamPress(g,g.time,{x:Math.cos(f),y:Math.sin(f)},f%3?'attack':'skill');if(f%53===0)held=!held;if(f%41===0&&g.moonbeam)moonbeamCounter(g,g.time,g.enemies[0]);
  if(f%700===350)g.save.moonbeam.uses=0;if(f%700===0)g.save.moonbeam.uses=999;
  tickMoonbeam(g,dt,g.time,{held:()=>held});
  const K=g.moonbeam;assert.ok(K.shots.length<=48&&K.flashes.length<=12&&K.queue.length<=24,'runtime pools fixed');
  for(const tier of ['full','balanced','low'])for(const reduce of [false,true]){const n=moonbeamEffectPlan(g,reduce,tier,MOONBEAM_TRAIL_TRIANGLES);let tri=0,end=0;
   assert.ok(n<=(reduce?12:32));for(let i=0;i<n;i++){const S=MOONBEAM_EFFECT_SLOTS[i];tri+=moonbeamEffectTriangles(S.kind);end=writeMoonbeamEffectSlot(out,end,out.length,S);}
   assert.ok(tri+MOONBEAM_TRAIL_TRIANGLES<=moonbeamEffectBudget(tier),`${tier} budget (${tri})`);maxSlots=Math.max(maxSlots,n);maxTri=Math.max(maxTri,tri);
   for(let i=0;i<end;i++)if(!Number.isFinite(out[i]))assert.fail(`effect vertex NaN at frame ${f}`);}
  // A sweeping blade socket records the trail; its ring never grows.
  const a=f*.2;sock[0]=Math.cos(a);sock[1]=Math.sin(a);sock[2]=0;sock[12]=g.player.x;sock[13]=g.player.y;sock[14]=1;recordMoonbeamTrail(T,g.time,sock,f%2===0,moonbeamTrailActive('slash1',(f%20)/20,.3));
  const end=writeMoonbeamTrail(out,0,out.length,T,g.time,f%5===0);assert.ok(end<=MOONBEAM_TRAIL_TRIANGLES*30&&T.p.length===60);
  for(let i=0;i<end;i++)if(!Number.isFinite(out[i]))assert.fail('trail NaN');}
 assert.ok(maxSlots>4,`effects were drawn (${maxSlots} slots, ${maxTri} triangles)`);
 for(const [kind,m] of Object.entries(MOONBEAM_EFFECT_MODELS))assert.ok(m.length/27<=96&&m.length%27===0,`${kind} model within 96 triangles`);
});

test('reduced motion stills the auger roll and the orbit',()=>{
 const g={moonbeam:{action:null,hold:null,flashes:[],shots:[{on:true,kind:'auger',x:1,y:1,dx:1,dy:0,age:.5}]},save:{moonbeam:{daggers:2}},player:{x:0,y:0},lastUpdateNow:1234};
 moonbeamEffectPlan(g,true,'full');const s=MOONBEAM_EFFECT_SLOTS[0];assert.equal(s.kind,'auger');assert.equal(s.roll,0);
 const y1=MOONBEAM_EFFECT_SLOTS[1].yaw;g.lastUpdateNow=5000;moonbeamEffectPlan(g,true,'full');assert.equal(MOONBEAM_EFFECT_SLOTS[1].yaw,y1);
 moonbeamEffectPlan(g,false,'full');assert.notEqual(MOONBEAM_EFFECT_SLOTS[0].roll,0);
});
