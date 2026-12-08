import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { sampleMoonbeamPose, MOONBEAM_SHOULDER_POSE, MOONPHASE_GEAR } from '../src/moonbeam-view.ts';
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

test('imported Moonbeam raises its actual left grip and leans back outside the head through idle and walking',()=>{
 for(const speed of [0,1.6])for(const gaitPhase of [0,.25,.5,.75])for(const reducedMotion of [false,true])for(const yaw of [0,Math.PI/2,Math.PI]){
  const {state,frame}=imported({speed,gaitPhase,reducedMotion,yaw}),g=state.global,sh=22*16,grip=16*16;
  assert.ok(g[grip+12]<g[sh+12]-.08,'grip is outside anatomical left shoulder');
  assert.ok(g[grip+13]>g[sh+13]+.02,'actual hand is raised above shoulder');
  assert.ok(g[grip+14]>g[sh+14]+.12,'grip is forward of shoulder');
  assert.ok(state.primaryGripResidual<1e-5,'IK reaches the shoulder grip');
  const s=frame.rightSocket,len=Math.hypot(s[0],s[1],s[2]);
  assert.ok((s[0]*Math.cos(yaw)+s[1]*Math.sin(yaw))/len<-.9,'blade leans backward');
  assert.ok(Math.abs(s[2]/len-Math.sin(MOONBEAM_SHOULDER_POSE.pitch))<1e-5,'blade axis matches the shoulder slope instead of standing through the head');
  const gear=new Float32Array(96*30),end=writeCloseViewHeroGear(gear,0,{profile:'moonphase',primaryStage:null,leftSocket:frame.leftSocket,rightSocket:s});
  assert.ok(end<=96*30);assert.ok(gear.slice(0,end).every(Number.isFinite));
  const bladeStart=(MOONPHASE_GEAR[0].mesh.length+MOONPHASE_GEAR[1].mesh.length)/9*10;
  for(let i=bladeStart;i<end;i+=10)assert.ok(lateral(gear[i],gear[i+1],yaw)<-.12,'solid blade stays outside head centerline');
 }
});

test('native shoulder hilt meets the raised sleeve, with a visible bent elbow and matching outward blade',()=>{
 assert.equal(modelTriangleCount('playerMoonphase'),226);assert.equal(modelTriangleCount('playerMoonbeam'),214);
 assert.ok(modelTriangleCount('playerMoonphase')<=256);assert.ok(modelTriangleCount('playerMoonphaseGear')<=96);
 for(const pose of ['idle','walk'])for(const phase of [0,1.3,3.2])for(const reduceMotion of [false,true])for(const yaw of [0,Math.PI/2,Math.PI]){
  const extra={pose,phase,pace:pose==='walk'?.7:0,reduceMotion,yaw},body=native(extra),gear=native({...extra,kind:'playerMoonphaseGear'});
  assert.ok(body.every(Number.isFinite));assert.ok(gear.every(Number.isFinite));
  // Undo world heading. The first fitting is a symmetric tube with ends at .66/.9.
  const fit=MOONPHASE_GEAR[0].mesh,lo=[0,0,0],hi=[0,0,0];let nl=0,nh=0;
  for(let i=0;i<fit.length;i+=9){const low=fit[i+2]<.78,target=low?lo:hi;for(let j=0;j<3;j++)target[j]+=gear[i/9*10+j];if(low)nl++;else nh++;}
  for(let j=0;j<3;j++){lo[j]/=nl;hi[j]/=nh;}
  const wrist=lo.map((n,i)=>n+(hi[i]-n)*(.79-.66)/(.9-.66)),dir=hi.map((n,i)=>n-lo[i]),length=Math.hypot(...dir);
  assert.ok((dir[0]*Math.cos(yaw)+dir[1]*Math.sin(yaw))/length<-.9);
  assert.ok(Math.abs(dir[2]/length-Math.sin(MOONBEAM_SHOULDER_POSE.pitch))<1e-5);
  assert.ok(lateral(wrist[0],wrist[1],yaw)<-.27);
  // Only the empowered sleeve is subdivided: its 32 triangles follow 140 body triangles.
  const sleeve=body.slice(140*30,172*30);let near=Infinity,low=Infinity;
  for(let i=0;i<sleeve.length;i+=10){near=Math.min(near,Math.hypot(...wrist.map((n,j)=>sleeve[i+j]-n)));low=Math.min(low,sleeve[i+2]);}
  assert.ok(near<.065,'wrist lies inside sleeve cuff');assert.ok(low<wrist[2]-.14,'elbow drops below raised hand');
  const bladeStart=(MOONPHASE_GEAR[0].mesh.length+MOONPHASE_GEAR[1].mesh.length)/9*10;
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
test('approved dash and committed attack poses preserve every original native vertex and imported pose',()=>{
 const cases=[
  ['medium',0,0,'db17fd20b00c1668aac6bc99adbc43c74e3908e9c0a610ea1f1a64993869c280','5d72c715aab420418061ca00674f01794004ddd61c26f9dbaf128a7e8797baff'],
  ['medium',.3,0,'d58e6098f798f909a3dcf6b74794b7b7b8331d98650d9c58229651c963c7145b','5d72c715aab420418061ca00674f01794004ddd61c26f9dbaf128a7e8797baff'],
  ['medium',.6,0,'01df05cedc0139572f5b42a2484957ba78798277d8907fb06d335d8d3942a930','5d72c715aab420418061ca00674f01794004ddd61c26f9dbaf128a7e8797baff'],
  ['guard',.3,.3,'183bfd6a1fc7a467768d0c1e6b4f025aada4fceb3ee1f6ef207f6980d00d5664','0c9a80a751f2921e1f4d6ddc87fd965bafca05cbb6e6010891cb3428b530cac2'],
  ['full',.3,.3,'c89fcc26779b33b1a1de135e96319730f75b36b6cdf267ad1b98c21d83a34db8','262f72a0637c6470e3aaff93dfd7d3c355f3ad90dc8636913eccbec91ccccf9b'],
  ['light',.3,.3,'7cbe2b69fefa155f2277cc6edfb166a99072c21320e6714348c78bed92c2b578','fec984e5d16ef59cef46ebc705a3d29811742b54a68af6859c68f18906776523'],
 ] as const;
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
