import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { sampleMoonbeamPose, MOONBEAM_SHOULDER_POSE, MOONBEAM_NATIVE_SHOULDER_POSE, MOONBEAM_HILT, MOONPHASE_GEAR } from '../src/moonbeam-view.ts';
import { writeCloseViewModel, writeCloseViewHeroGear, modelTriangleCount } from '../src/close-view-models.ts';
import { decodeCloseViewHero, createHeroPoseState, createHeroFrame, sampleCloseViewHero } from '../src/close-view-hero.ts';

const meta=JSON.parse(fs.readFileSync(new URL('../assets/wayfarer/rogue-v2.json',import.meta.url),'utf8'));
const bytes=fs.readFileSync(new URL('../assets/wayfarer/rogue-v2.bin',import.meta.url));
const asset=decodeCloseViewHero(meta,bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
const input=(extra={})=>({heldProfile:'moonphase',handProfile:'moonphase',nowMs:1000,reducedMotion:false,x:0,y:0,groundZ:0,liftZ:0,yaw:0,height:1.38,speed:0,gaitPhase:0,alpha:1,tint:[1,1,1],action:null,...extra});
function imported(extra={}){const state=createHeroPoseState(asset),frame=createHeroFrame(asset);assert.equal(sampleCloseViewHero(asset,state,input(extra),frame),true);return{state,frame};}
const actor=(extra={})=>({kind:'playerMoonphase',pose:'idle',x:0,y:0,z:0,yaw:0,phase:0,pace:0,amount:0,...extra});
function native(extra={}){const a=actor(extra),out=new Float32Array(modelTriangleCount(a.kind)*30);assert.equal(writeCloseViewModel(out,0,a),out.length);return out;}
const hash=(...arrays)=>{const h=crypto.createHash('sha256');for(const a of arrays)h.update(new Uint8Array(a.buffer,a.byteOffset,a.byteLength));return h.digest('hex');};
const lateral=(x,y,yaw)=>-x*Math.sin(yaw)+y*Math.cos(yaw);

// 2026-12-09 (Moon Phase refinements): the hand holds the grip at shoulder height in front of the left shoulder and the
// spine rests on top of it, the blade sloping back and up; the grip turn means socket -X now runs up the blade.
test('imported Moonbeam rests its spine on the left shoulder, grip in front, through idle and walking',()=>{
 for(const speed of [0,1.6])for(const gaitPhase of [0,.25,.5,.75])for(const reducedMotion of [false,true])for(const yaw of [0,Math.PI/2,Math.PI]){
  const {state,frame}=imported({speed,gaitPhase,reducedMotion,yaw}),g=state.global,sh=22*16,grip=16*16;
  assert.ok(g[grip+12]<g[sh+12],'grip is at or outside anatomical left shoulder');
  assert.ok(g[grip+13]>g[sh+13]+.02,'actual hand is level with the top of the shoulder');
  assert.ok(g[grip+14]>g[sh+14]+.10,'grip is forward of shoulder');
  assert.ok(state.primaryGripResidual<1e-5,'IK reaches the shoulder grip');
  const s=frame.rightSocket,len=Math.hypot(s[0],s[1],s[2]),d=[-s[0]/len,-s[1]/len,-s[2]/len];
  assert.ok(-(d[0]*Math.cos(yaw)+d[1]*Math.sin(yaw))>.9,'blade leans backward');
  assert.ok(Math.abs(d[2]-Math.sin(MOONBEAM_SHOULDER_POSE.pitch))<1e-5,'blade axis matches the shoulder slope instead of standing through the head');
  // Where the blade passes the shoulder joint (source space), its spine line sits on top: above the joint, not through it.
  const o=[g[grip+12],g[grip+13],g[grip+14]],l=Math.hypot(g[grip],g[grip+1],g[grip+2]),a=[-g[grip]/l,-g[grip+1]/l,-g[grip+2]/l],v=[g[sh+12]-o[0],g[sh+13]-o[1],g[sh+14]-o[2]],t=v[0]*a[0]+v[1]*a[1]+v[2]*a[2],above=o[1]+a[1]*t-g[sh+13];
  assert.ok(t>0&&above>.05&&above<.15,`spine rests on the shoulder (${above.toFixed(3)} above the joint)`);
  const gear=new Float32Array(96*30),end=writeCloseViewHeroGear(gear,0,{profile:'moonphase',primaryStage:null,leftSocket:frame.leftSocket,rightSocket:s});
  assert.ok(end<=96*30);assert.ok(gear.slice(0,end).every(Number.isFinite));
  const bladeStart=MOONPHASE_GEAR.slice(0,4).reduce((n,p)=>n+p.mesh.length/9,0)*10;
  for(let i=bladeStart;i<end;i+=10)assert.ok(lateral(gear[i],gear[i+1],yaw)<-.08,'solid blade stays outside head centerline');
 }
});

test('native shoulder hilt meets the raised sleeve, with a visible bent elbow and matching outward blade',()=>{
 assert.equal(modelTriangleCount('playerMoonphase'),226);assert.equal(modelTriangleCount('playerMoonbeam'),214);
 assert.ok(modelTriangleCount('playerMoonphase')<=256);assert.ok(modelTriangleCount('playerMoonphaseGear')<=96);
 const [g0,g1]=MOONBEAM_HILT.grip;
 for(const pose of ['idle','walk'])for(const phase of [0,1.3,3.2])for(const reduceMotion of [false,true])for(const yaw of [0,Math.PI/2,Math.PI]){
  const extra={pose,phase,pace:pose==='walk'?.7:0,reduceMotion,yaw},body=native(extra),gear=native({...extra,kind:'playerMoonphaseGear'});
  assert.ok(body.every(Number.isFinite));assert.ok(gear.every(Number.isFinite));
  // Undo world heading. The first fitting is the grip, a symmetric tube with ends at MOONBEAM_HILT.grip.
  const fit=MOONPHASE_GEAR[0].mesh,lo=[0,0,0],hi=[0,0,0];let nl=0,nh=0;
  for(let i=0;i<fit.length;i+=9){const low=fit[i+2]<(g0+g1)/2,target=low?lo:hi;for(let j=0;j<3;j++)target[j]+=gear[i/9*10+j];if(low)nl++;else nh++;}
  for(let j=0;j<3;j++){lo[j]/=nl;hi[j]/=nh;}
  const wrist=lo.map((n,i)=>n+(hi[i]-n)*(.79-g0)/(g1-g0)),dir=hi.map((n,i)=>n-lo[i]),length=Math.hypot(...dir);
  assert.ok((dir[0]*Math.cos(yaw)+dir[1]*Math.sin(yaw))/length<-.9);
  assert.ok(Math.abs(dir[2]/length-Math.sin(MOONBEAM_NATIVE_SHOULDER_POSE.pitch))<1e-5);
  assert.ok(lateral(wrist[0],wrist[1],yaw)<-.27);
  // Only the empowered sleeve is subdivided: its 32 triangles follow 140 body triangles.
  const sleeve=body.slice(140*30,172*30);let near=Infinity,low=Infinity;
  for(let i=0;i<sleeve.length;i+=10){near=Math.min(near,Math.hypot(...wrist.map((n,j)=>sleeve[i+j]-n)));low=Math.min(low,sleeve[i+2]);}
  assert.ok(near<.065,'wrist lies inside sleeve cuff');assert.ok(low<wrist[2]-.14,'elbow drops below raised hand');
  const bladeStart=MOONPHASE_GEAR.slice(0,4).reduce((n,p)=>n+p.mesh.length/9,0)*10;
  for(let i=bladeStart;i<gear.length;i+=10)assert.ok(lateral(gear[i],gear[i+1],yaw)<-.15,'wide cyan edge points outward');
 }
});

// Reconstruct the old sleeve's vertex ordering from the extra midpoint quads.
// This checks every original body vertex and normal against r1208 snapshots.
function originalNativeVertices(out:Float32Array){
 const result=new Float32Array(214*30);result.set(out.subarray(0,140*30));let at=140*30;
 for(let side=0;side<6;side++)for(const vertex of [0,1,8,0,8,11]){const start=140*30+side*120+vertex*10;result.set(out.subarray(start,start+10),at);at+=10;}
 result.set(out.subarray(140*30+720,172*30),at);at+=240;result.set(out.subarray(172*30),at);return result;
}
test('two-handed thrust and committed attack poses preserve every original native vertex and imported pose',()=>{
 const cases=[
  ['medium',0,0,'2470a5ab515ad4f580a368df6e01424c9cd660573840115e0bc43cec0e2c8e58','4deafea34b0155c3d55316eb870b592c91d6a282c1c4e3f84cf88ca702ce8477'],
  ['medium',.3,0,'155bab736f1c46a8e0a70c5ca9d2962d9172f1b456e57e155eea80401d0786a3','f71f3ffa1804aaad35859787ffb8adb13fbd02871d92923327f4bbb7836d9a66'],
  ['medium',.6,0,'9062b0a7c5c302dce54e27cbe055bc3d944fde96ed0854e6f9377cd75673e77b','7efdc34d83af8436ff6416dc3994e8c66d9e90a9078b2365b73972f63c8dfb0d'],
  ['guard',.3,.3,'d1c24ab1f115e54663021f42aea3240804492d8963f5ee4c0a7e1f97e70cf1fe','3996afb7fae26dac796b961c0cb69038d6fc641c0f6c5324faba174db00c6b6d'],
  ['full',.3,.3,'03b798419d70b3b7f765c9f80b5e1b428b3d270777455d6473c2d1c028069719','7406f4c528c7c9bcc2c153965b7350154c27c0e4e7b9d16aa7ff377a39c17648'],
  ['light',.3,.3,'4a4bb1d114210cf7c1da928e3d73bffae96a73c86f1af38d550924d9a40ec706','32009fbb0676b5bf680126dfa1d00a8d26258c51218ae8b57357e52fab1966b5'],
 ] as const;
 // 2026-12-09 (Moon Phase effects): Tim replaced the empowered dash with the two-handed charged thrust (both hands on the
 // hilt, lunge held through the glide), and full/light are now swung two-handed, so those imported hashes and the medium
 // native hashes are re-pinned; guard and the full/light native bodies are unchanged. The thrust keeps the blade leading
 // ahead of a centred, forward grip that the IK reaches.
 // 2026-12-11 (Close View cuts): the light step's imported pose is now a stepped, two-handed cut (moonbeam-view.ts
 // applyMoonbeamCut, tests/moonbeam-close-cuts.test.ts), so its imported hash is re-pinned; its native body is unchanged.
 // 2026-12-12 (Close View polish): the dash holds its keyed lunge to .85 of the move over its record and swings back after it
 // (moonbeam-view.ts MOONBEAM_TAIL.medium), and a cut's strike is one stroke (cutSweep), so the medium .3 and .6 and the light
 // imported hashes are re-pinned; medium 0 and every native body are unchanged.
 for(const phase of [0,.3,.6]){const {state,frame}=imported({action:{kind:'melee',profile:'melee',phase,moonbeamMove:'medium',moonbeamContact:0}}),s=frame.rightSocket,l=Math.hypot(s[0],s[1],s[2]);assert.ok(-s[0]/l>.95,'thrust blade leads straight ahead');assert.ok(s[12]>.3&&Math.abs(s[13])<.06,'thrust grip is forward and centred');assert.ok(state.primaryGripResidual<1e-5);}
 for(const [move,phase,contact,nativeHash,heroHash] of cases){
  assert.equal(sampleMoonbeamPose(move,'empowered',phase,contact).carry,0);
  const body=native({pose:'attack',moonbeamMove:move,moonbeamContact:contact,amount:phase});assert.equal(hash(originalNativeVertices(body)),nativeHash,move);
  const {frame}=imported({action:{kind:'melee',profile:'melee',phase,moonbeamMove:move,moonbeamContact:contact}});assert.equal(hash(frame.positionsNormals,frame.rightSocket),heroHash,move);
 }
});

test('shoulder blend has finite geometry through recovery and does not alter the rapier carry',()=>{
 for(const phase of [0,.1,.3,.5,.7,.9,1])for(const move of ['slash1','light','medium','full','guard','transform']){
  const {frame}=imported({action:{kind:'melee',profile:'melee',phase,moonbeamMove:move,moonbeamContact:.3}});assert.ok(frame.positionsNormals.every(Number.isFinite));
  for(const kind of ['playerMoonphase','playerMoonphaseGear'])assert.ok(native({kind,pose:'attack',amount:phase,moonbeamMove:move,moonbeamContact:.3}).every(Number.isFinite));
 }
 assert.equal(sampleMoonbeamPose('slash1','base',0).carry,0);assert.equal(sampleMoonbeamPose('slash1','empowered',0).carry,1);
 assert.ok(MOONBEAM_SHOULDER_POSE.pitch<.4);
});
