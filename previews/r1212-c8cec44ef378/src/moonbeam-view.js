// Moonbeam presentation only: bake-once solid meshes, fixed effect slots, accepted-action clocks.
import { MOONBEAM } from './moonbeam.js?v=r1212-c8cec44ef378';
import { part, curvedTube, ellipsoid, block } from './close-view-mesh.js?v=r1212-c8cec44ef378';
export const MOONBEAM_LOOK = Object.freeze({ blade:0xcceef0, hilt:0xd9b45c, teal:0x29d5ce, edge:0x90ffff, spine:0x101a22, white:0xf1ffff, base:.89, tip:2.15, phaseTip:2.65, spineShare:.8 });
const C=MOONBEAM_LOOK;
const tube=(pts,color,sides=4)=>part(curvedTube(pts,sides),0,0,0,1,1,1,color);
// A closed diamond-section loft: real front, rear and edge faces, never a camera-facing card.
function blade(stations,color,x=.17,y=-.25){const f=[],ring=(s)=>[[x+s[2],y,s[0]],[x,y+s[1],s[0]],[x-s[2],y,s[0]],[x,y-s[1],s[0]]];for(let i=1;i<stations.length;i++){const a=ring(stations[i-1]),b=ring(stations[i]);for(let j=0;j<4;j++){const k=(j+1)%4;f.push([a[j],a[k],b[k]],[a[j],b[k],b[j]]);}}return part(f,0,0,0,1,1,1,color);}
// A closed broad-faced wedge. Its cyan silhouette exists on only one side of the spine centerline; x is thickness.
function edgeBlade(stations,color,x=.17,y=-.25){const f=[],ring=(s)=>[[x+s[2],y,s[0]],[x+s[2],y+s[1],s[0]],[x-s[2],y+s[1],s[0]],[x-s[2],y,s[0]]],rings=stations.map(ring);for(let i=1;i<rings.length;i++){const a=rings[i-1],b=rings[i];for(let j=0;j<4;j++){const k=(j+1)%4;f.push([a[j],a[k],b[k]],[a[j],b[k],b[j]]);}}const a=rings[0],b=rings.at(-1);f.push([a[0],a[2],a[1]],[a[0],a[3],a[2]],[b[0],b[1],b[2]],[b[0],b[2],b[3]]);return part(f,0,0,0,1,1,1,color);}
// The golden hilt both forms share (Tim, 2026-12-09: the Moonbeam wedge grows out of the rapier's own hilt). Bake-time
// shapes in the gear's own frame (blade along +z from C.base, edge side +y, broadfaces +-x): a wire-wrapped grip, a tapered
// pommel, one bar running from the back quillon (curled toward the blade, past the spine) across the guard into the knuckle
// bow on the edge side down to the pommel, and a swept ring on the outer face. HILT_SHAPE holds the measurements.
export const MOONBEAM_HILT=Object.freeze({x:.17,y:-.25,grip:[.70,.875],pommel:[.655,.034],back:[-.165,.93],front:[.085,.87],bow:[.10,.77],ring:[.06,.95],ringSpan:.065});
const H=MOONBEAM_HILT;
const hilt=(rings=[1])=>{const X=H.x,Y=H.y,g=C.hilt,p=[tube([[X,Y,H.grip[0],.022],[X,Y,H.grip[1],.025]],C.spine,3),tube([[X,Y,H.grip[0]+.006,H.pommel[1]*.75],[X,Y,H.pommel[0],H.pommel[1]]],g,3),
 tube([[X,Y+H.back[0],H.back[1],.014],[X,Y+H.front[0],H.front[1],.019],[X,Y+H.bow[0],H.bow[1],.015],[X,Y+.03,H.grip[0]+.004,.012]],g,3)];
 for(const side of rings)p.push(tube([[X+side*.026,Y+H.ringSpan,C.base-.004,.011],[X+side*H.ring[0],Y,H.ring[1],.011],[X+side*.026,Y-H.ringSpan,C.base-.004,.011]],g,3));return p;};
// The rapier: both swept rings, a parallel ricasso, then a slim diamond blade tapering to the point (78 triangles).
export const MOONBEAM_GEAR=Object.freeze([...hilt([1,-1]),blade([[C.base,.022,.013],[1.0,.021,.012],[2.02,.011,.006],[C.tip,0,0]],C.blade)]);
// Moonbeam: the same hilt (one swept ring) under a single-edged wedge with a triangular section (thick at the spine, the edge
// at the apex) and the jagged rhythm of PHASE_EDGE, a black spine, and one connected white zigzag inlay on each broadface.
// Exactly 96 triangles: hilt 42 + wedge 30 + spine 8 + inlay 16.
const PHASE_EDGE=[[C.base,.31,.045],[1.23,.25,.04],[1.33,.30,.037],[1.67,.17,.03],[1.76,.22,.026],[C.phaseTip,.006,.004]],PHASE_SPINE=[[C.base,.11,.049],[C.base+(C.phaseTip-C.base)*C.spineShare,.045,.025]];
export const MOONPHASE_INLAY=Object.freeze([[1.05,.30],[1.30,.74],[1.52,.30],[1.74,.74],[1.98,.34]]);
function wedge(stations,color,x=H.x,y=H.y){const f=[],ring=s=>[[x+s[2],y,s[0]],[x,y+s[1],s[0]],[x-s[2],y,s[0]]];for(let i=1;i<stations.length;i++){const a=ring(stations[i-1]),b=ring(stations[i]);for(let j=0;j<3;j++){const k=(j+1)%3;f.push([a[j],a[k],b[k]],[a[j],b[k],b[j]]);}}return part(f,0,0,0,1,1,1,color);}
const phaseSample=(stations,z,n)=>{let i=1;while(i<stations.length-1&&z>stations[i][0])i++;const a=stations[i-1],b=stations[i],t=Math.max(0,Math.min(1,(z-a[0])/(b[0]-a[0])));return a[n]+(b[n]-a[n])*t;};
// A point on one broadface (side +-1) at height share f between the spine's front and the edge (plus dy), lifted .003 off the face.
export function moonphaseFacePoint(side,z,f,dy=0){const h=phaseSample(PHASE_EDGE,z,1),t=phaseSample(PHASE_EDGE,z,2),spine=phaseSample(PHASE_SPINE,z,1),y=spine+(h-spine)*f+dy;return[H.x+side*(t*(1-y/h)+.003),H.y+y,z];}
// Winds a face triangle so its normal points to the broadface on `side` (+-x).
const outward=(t,side)=>{const[a,b,c]=t,nx=(b[1]-a[1])*(c[2]-a[2])-(b[2]-a[2])*(c[1]-a[1]);return nx*side>0?t:[a,c,b];};
export const MOONPHASE_GEAR=(()=>{const p=[...hilt([1]),wedge(PHASE_EDGE,C.teal),blade(PHASE_SPINE,C.spine)],w=.011;
 for(const side of [1,-1]){const f=[];for(let i=1;i<MOONPHASE_INLAY.length;i++){const[z0,f0]=MOONPHASE_INLAY[i-1],[z1,f1]=MOONPHASE_INLAY[i],a=moonphaseFacePoint(side,z0,f0,-w),b=moonphaseFacePoint(side,z0,f0,w),c=moonphaseFacePoint(side,z1,f1,w),d=moonphaseFacePoint(side,z1,f1,-w);for(const t of [[a,b,c],[a,c,d]])f.push(outward(t,side));}p.push(part(f,0,0,0,1,1,1,C.white));}
 return Object.freeze(p);})();
const gripTurn=parts=>Object.freeze(parts.map(p=>{const m=p.mesh.slice();for(let i=0;i<m.length;i+=9){m[i+1]=-.5-m[i+1];m[i+2]=1.58-m[i+2];m[i+4]=-m[i+4];m[i+5]=-m[i+5];}return{...p,mesh:m};}));
// Imported gear uses recipe +Z from the grip; native gear is the same mesh converted once to the existing source arm pivot.
export function nativeMoonbeamGear(empowered=false){return (empowered?MOONPHASE_GEAR:MOONBEAM_GEAR).map(p=>{const m=p.mesh.slice();for(let i=0;i<m.length;i+=9){m[i+2]-=1.19;}return{mesh:m,px:0,pz:1.19,swing:-2};});}
const clamp=x=>Math.max(0,Math.min(1,Number(x)||0)),smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
export const MOONBEAM_MOVES=Object.freeze(['slash1','slash2','thrust','normal','light','medium','full','counter','auger','transform','guard','charge','exhausted']);
// Pose channels, all presentation only. The hand target is shoulder + arm reach * (side outward, up, forward); the blade
// points along yaw (+ outward) and pitch (+ up); roll turns the hilt about the blade; twist/lean turn the torso and chest;
// free swings the off arm back; lunge opens the stance (leading left foot); spin turns the whole body; w is the action share.
export const MOONBEAM_POSE_CHANNELS=Object.freeze(['side','up','forward','yaw','pitch','roll','twist','lean','free','lunge','spin','w']);
const CH=MOONBEAM_POSE_CHANNELS,NC=CH.length;
// The rapier's en garde: hand at the lower chest, forearm and blade on one line rising toward the foe, thumb on top,
// the sword shoulder turned forward and the off arm back. The empowered carry rests the wedge's flat on the left shoulder,
// the hand in front of it at the collarbone, the blade sloping back and out, clear of the head.
export const MOONBEAM_GARDE_POSE=Object.freeze({side:.12,up:-.50,forward:.62,yaw:-.18,pitch:.26,roll:1.45,twist:.30,lean:.04,free:.55,lunge:.35,spin:0,w:0});
export const MOONBEAM_SHOULDER_POSE=Object.freeze({side:.04,up:.08,forward:.18,yaw:2.95,pitch:.38,roll:-.35,twist:0,lean:0,free:0,lunge:0,spin:0,w:0});
// The native fallback's sleeve rig (close-view-models MOON_SHOULDER_RIG) keeps the r1210 carry it was built around.
export const MOONBEAM_NATIVE_SHOULDER_POSE=Object.freeze({side:.22,up:.08,forward:.32,yaw:2.95,pitch:.30,twist:0,lean:0});
// Walking: the rapier lowers to a relaxed forward carry at the hip; the shoulder carry is unchanged (it rides the shoulder).
export const MOONBEAM_WALK_POSE=Object.freeze({side:.16,up:-.70,forward:.42,yaw:-.05,pitch:.30,roll:1.45,twist:.10,lean:0,free:.15,lunge:0,spin:0,w:0});
// Keyframes per move. k in 0..1 runs from the action's start to its accepted contact time; 1..2 from contact to its end,
// so every strike reaches its line exactly at contact whatever the duration. Channels left out hold their previous value.
// 'rest' starts from the form's carry (garde or shoulder); 'guard' starts from the counter stance. Each move ends at rest.
const K=(k,o={})=>({k,...o});
const GUARD={side:.30,up:.62,forward:.30,yaw:.35,pitch:-1.15,roll:1.2,twist:.18,lean:-.04,free:.35,lunge:.35,w:1};
export const MOONBEAM_KEYS=Object.freeze({
 base:{
  slash1:{from:'rest',keys:[K(.55,{side:.42,up:-.08,forward:.34,yaw:1.30,pitch:.50,roll:.55,twist:-.20,lean:0,free:.30,w:1}),K(1,{side:.06,up:-.34,forward:.86,yaw:.10,pitch:.06,roll:.45,twist:.42,lean:.10,free:.70,lunge:.55}),K(1.38,{side:-.26,up:-.58,forward:.58,yaw:-1.20,pitch:-.30,roll:.60,twist:.55,lean:.12}),K(2)]},
  slash2:{from:'rest',keys:[K(.55,{side:-.22,up:-.28,forward:.44,yaw:-1.30,pitch:.22,roll:2.40,twist:.55,lean:.04,free:.60,w:1}),K(1,{side:.06,up:-.32,forward:.86,yaw:-.10,pitch:.14,roll:2.50,twist:.20,lean:.10,free:.40,lunge:.55}),K(1.38,{side:.44,up:-.10,forward:.56,yaw:1.30,pitch:.42,roll:2.40,twist:-.12,lean:.06}),K(2)]},
  thrust:{from:'rest',keys:[K(.55,{side:.12,up:-.46,forward:.26,yaw:-.06,pitch:.14,roll:1.50,twist:.10,lean:-.06,free:.40,lunge:.20,w:1}),K(1,{side:.02,up:-.30,forward:.93,yaw:-.08,pitch:0,roll:1.50,twist:.55,lean:.16,free:.95,lunge:1}),K(1.30,{forward:.84,up:-.34}),K(2)]},
  light:{from:'rest',keys:[K(.6,{side:.30,up:-.20,forward:.45,yaw:.80,pitch:.40,roll:.60,twist:0,free:.45,w:1}),K(1,{side:.02,up:-.36,forward:.90,yaw:-.55,pitch:.10,roll:.60,twist:.45,lean:.10,lunge:.70}),K(1.14,{side:.30,up:-.22,forward:.70,yaw:.75,pitch:.30,roll:2.40}),K(1.28,{side:.00,up:-.34,forward:.92,yaw:-.50,pitch:.12,roll:2.40}),K(1.42,{side:.28,up:-.24,forward:.70,yaw:.45,pitch:.30,roll:1.50}),K(1.56,{side:.04,up:-.30,forward:.88,yaw:-.08,pitch:.02,roll:1.50,twist:.55,lunge:1}),K(1.70,{side:.10,up:-.42,forward:.62,yaw:-.10,pitch:.20,twist:.30,lunge:.40}),K(2)]},
  medium:{from:'rest',keys:[K(1,{side:.02,up:-.30,forward:.93,yaw:-.08,pitch:0,roll:1.50,twist:.55,lean:.18,free:1,lunge:1,w:1}),K(1.70,{forward:.84,up:-.34}),K(2)]},
  guard:{from:'guard',keys:[K(1),K(1.85),K(2)]},
  charge:{from:'rest',keys:[K(1.06),K(1.22,{side:.18,up:-.52,forward:.34,yaw:-.04,pitch:.18,roll:1.5,twist:.40,lean:-.04,free:.80,lunge:.60,w:.6}),K(1.55,{side:.26,up:-.05,forward:.22,yaw:.30,pitch:-.20,roll:1.35,twist:.32,lean:-.06,free:.55,lunge:.45,w:.85}),K(1.92,GUARD),K(2,GUARD)]},
  counter:{from:'guard',keys:[K(.45,{side:.40,up:.10,forward:.46,yaw:.85,pitch:-.20,roll:.9,twist:-.10,lean:0,free:.30,lunge:.10}),K(1,{side:.02,up:-.30,forward:.93,yaw:-.08,pitch:0,roll:1.50,twist:.60,lean:.18,free:1,lunge:1}),K(1.45,{forward:.84,up:-.34}),K(2,{})]},
  auger:{from:'guard',keys:[K(.35,{side:.36,up:.05,forward:.55,yaw:.70,pitch:.55,roll:1.5,twist:0,lean:0,free:.4,lunge:.4}),K(.7,{side:-.10,up:-.15,forward:.70,yaw:-.60,pitch:.20,roll:1.5,twist:.30}),K(1,{side:.04,up:-.30,forward:.93,yaw:-.06,pitch:.04,roll:1.5,twist:.55,lean:.14,free:.9,lunge:.9}),K(1.4,{forward:.84,up:-.34}),K(2)]},
  exhausted:{from:'guard',keys:[K(1),K(1.45,{side:.22,up:-.80,forward:.36,yaw:.10,pitch:-.95,roll:1.5,twist:.05,lean:.20,free:.05,lunge:.15,w:.8}),K(2)]},
 },
 empowered:{
  slash1:{from:'rest',keys:[K(.55,{side:.55,up:-.15,forward:.10,yaw:2.05,pitch:.16,roll:0,twist:-.55,lean:-.04,free:.25,lunge:.40,w:1}),K(1,{side:.10,up:-.30,forward:.80,yaw:0,pitch:.04,roll:-.10,twist:.40,lean:.14,free:.70,lunge:.80}),K(1.40,{side:-.38,up:-.45,forward:.48,yaw:-1.45,pitch:-.12,roll:-.25,twist:.75,lean:.12}),K(2)]},
  slash2:{from:'rest',keys:[K(.55,{side:-.30,up:-.25,forward:.42,yaw:-1.55,pitch:.10,roll:3.0,twist:.75,lean:.04,free:.55,lunge:.40,w:1}),K(1,{side:.10,up:-.30,forward:.82,yaw:0,pitch:.06,roll:3.1,twist:.20,lean:.14,free:.40,lunge:.80}),K(1.40,{side:.55,up:-.18,forward:.30,yaw:1.70,pitch:.14,roll:3.0,twist:-.40,lean:.06}),K(2)]},
  thrust:{from:'rest',keys:[K(.55,{side:.30,up:.40,forward:.20,yaw:1.10,pitch:1.10,roll:-.30,twist:-.35,lean:-.10,free:.30,lunge:.40,w:1}),K(1,{side:.06,up:-.18,forward:.82,yaw:.10,pitch:.10,roll:-.40,twist:.35,lean:.20,free:.70,lunge:.90}),K(1.40,{side:-.30,up:-.65,forward:.45,yaw:-.80,pitch:-.55,roll:-.40,twist:.55,lean:.22}),K(2)]},
  // Crossed cuts: the overhead cut lands at k=1 (p=.457), the level cut at the second contact (.28 s of .35 s: p=.8, k=1+.12/.19).
  light:{from:'rest',keys:[K(.6,{side:.15,up:.45,forward:.15,yaw:.20,pitch:1.40,roll:-1.5,twist:-.10,lean:-.10,free:.30,lunge:.30,w:1}),K(1,{side:.06,up:-.10,forward:.80,yaw:0,pitch:.62,roll:-1.5,twist:.25,lean:.18,free:.60,lunge:.80}),K(1.16,{side:.10,up:-.40,forward:.62,yaw:-.10,pitch:-.45,roll:-1.5,twist:.30,lean:.20}),K(1.40,{side:.50,up:-.24,forward:.36,yaw:1.45,pitch:.05,roll:0,twist:-.30,lean:.06,lunge:.50}),K(1+.12/.19,{side:.06,up:-.32,forward:.82,yaw:0,pitch:-.20,roll:0,twist:.40,lean:.14,lunge:.90}),K(1.84,{side:-.36,up:-.42,forward:.50,yaw:-1.35,pitch:-.25,roll:0,twist:.70}),K(2)]},
  full:{from:'rest',keys:[K(.6,{side:.50,up:-.30,forward:.40,yaw:1.30,pitch:.0,roll:0,twist:-.50,lean:.05,free:.60,lunge:.50,spin:0,w:1}),K(1,{side:.40,up:-.32,forward:.62,yaw:.95,pitch:-.02,twist:-.10,lean:.12,free:.85,spin:-1.4}),K(1.45,{spin:-3.4}),K(1.82,{side:.30,up:-.30,forward:.66,yaw:.55,spin:-5.6,twist:.10}),K(2,{side:.02,up:-.30,forward:.95,yaw:0,pitch:.02,roll:0,twist:.35,lean:.14,free:.9,lunge:.9,spin:-6.283185307179586})]},
  charge:{from:'rest',keys:[K(1.06),K(1.3,{side:.40,up:-.42,forward:.05,yaw:2.30,pitch:-.20,roll:0,twist:-.35,lean:.05,free:.45,lunge:.55,w:.8}),K(1.55,{side:.48,up:-.48,forward:-.02,yaw:2.55,pitch:-.30,roll:0,twist:-.55,lean:.10,free:.60,lunge:.80,w:1}),K(1.9,{side:.50,up:-.46,forward:-.04,yaw:2.65,pitch:-.30,twist:-.65,lean:.12,free:.65,lunge:.85,w:1}),K(2,{side:.50,up:-.46,forward:-.04,yaw:2.65,pitch:-.30,twist:-.65,lean:.12,free:.65,lunge:.85,w:1})]},
  guard:{from:'guard',keys:[K(1),K(1.85),K(2)]}, // the hanging guard, as the rapier's (the stance itself is rapier-only)
  exhausted:{from:'rest',keys:[K(1),K(2)]},
  transform:{from:'guard',keys:[K(1.22,{side:.10,up:.95,forward:.18,yaw:0,pitch:1.45,roll:1.5,twist:.10,lean:-.08,free:.20,lunge:.2,w:1}),K(1.5,{side:.10,up:.92,forward:.18}),K(1.78,{side:.20,up:.15,forward:.30,yaw:2.0,pitch:.9,roll:.8,twist:0,lean:0,free:.05,lunge:0,w:.6}),K(2)]},
 },
});
// Precomputed once: per move a Float32Array of rows [k, ...channels], every channel filled.
function bakeMove(spec,rest){const rows=[],cur={...(spec.from==='guard'?{...rest,...GUARD}:rest)};rows.push([0,...CH.map(c=>cur[c])]);for(const key of spec.keys){for(const c of CH)if(key[c]!==undefined)cur[c]=key[c];if(key.k===2&&Object.keys(key).length===1)Object.assign(cur,rest);rows.push([key.k,...CH.map(c=>cur[c])]);}return Float64Array.from(rows.flat());}
const BAKED={base:{},empowered:{}};
for(const form of ['base','empowered'])for(const [move,spec] of Object.entries(MOONBEAM_KEYS[form]))BAKED[form][move]=bakeMove(spec,form==='base'?MOONBEAM_GARDE_POSE:MOONBEAM_SHOULDER_POSE);
const ALIAS=Object.freeze({normal:'slash1',hold:'charge',stance:'guard'});
// Catmull-Rom through the keys (continuous velocity: anticipation flows into the strike and on into follow-through).
function sampleKeys(T,k,out){const n=T.length/(NC+1);let i=0;while(i<n-2&&k>T[(i+1)*(NC+1)])i++;const a=Math.max(0,i-1),b=i,c=Math.min(n-1,i+1),d=Math.min(n-1,i+2),k0=T[b*(NC+1)],k1=T[c*(NC+1)],u=k1>k0?Math.max(0,Math.min(1,(k-k0)/(k1-k0))):1,u2=u*u,u3=u2*u;
 if(u<=0||u>=1){const r=u<=0?b:c;for(let j=0;j<NC;j++)out[CH[j]]=T[r*(NC+1)+1+j];}else for(let j=0;j<NC;j++){const p0=T[a*(NC+1)+1+j],p1=T[b*(NC+1)+1+j],p2=T[c*(NC+1)+1+j],p3=T[d*(NC+1)+1+j];out[CH[j]]=.5*((2*p1)+(-p0+p2)*u+(2*p0-5*p1+4*p2-p3)*u2+(-p0+3*p1-3*p2+p3)*u3);}
 out.w=Math.max(0,Math.min(1,out.w));out.lunge=Math.max(0,Math.min(1,out.lunge));out.free=Math.max(-.2,Math.min(1.2,out.free));}
function setPose(out,P){for(const c of CH)out[c]=P[c];}
// The r1208/r1209 owner-approved Moonbeam dash, kept exactly (contact delay zero: already committed).
function approvedDash(p,c,out){const w=c===0?1-smooth((p-.6)/.4):p<c?smooth(p/c):1-smooth((p-c)/(1-c));setPose(out,MOONBEAM_SHOULDER_POSE);out.weight=w;out.pitch=.65*(1-w);out.yaw=-.12*(1-w);out.side=.12;out.up=-.45+.10*w;out.forward=.40+.49*w;out.twist=0;out.lean=.14*w;out.w=w;
 const S=MOONBEAM_SHOULDER_POSE,k=1-w;for(const key of ['side','up','forward','yaw','pitch','twist','lean'])out[key]+=(S[key]-out[key])*k;return out;}
// One pose for both rig routes (imported IK and the native fallback); no allocation after the first call with `out`.
export function sampleMoonbeamPose(move='slash1',form='base',phase=0,contact=.3,out={},walk=0){
 const p=clamp(phase),emp=form==='empowered';let c=Number.isFinite(contact)?Math.max(0,Math.min(.85,contact)):.3;move=ALIAS[move]||move;
 if(emp&&move==='medium')approvedDash(p,c,out);
 else{const T=BAKED[emp?'empowered':'base'][move]||BAKED[emp?'empowered':'base'].slash1;
  // k: 0..1 before contact, 1..2 after. With no contact delay the whole clip is follow-through.
  const k=c<=0?1+p:p<c?p/c:1+(p-c)/(1-c);sampleKeys(T,p<=0&&c>0?0:k,out);
  out.weight=out.w;}
 // Walking carries the rapier lower and relaxed; the shoulder carry already rides the walking shoulder.
 const wk=emp?0:clamp(walk)*(1-clamp(out.w));if(wk>0)for(const ch of CH)if(ch!=='w')out[ch]+=(MOONBEAM_WALK_POSE[ch]-out[ch])*wk;
 out.carry=emp?1-clamp(out.w):0;
 return out;
}
export const moonbeamEmpowered=game=>(Number(game?.save?.moonbeam?.uses)>0||game?.moonbeam?.action?.form==='great');
export function moonbeamHeldProfile(game,record,active=false){return(active?record?.moonbeamForm==='empowered':moonbeamEmpowered(game))?'moonphase':'moonbeam';}
// Small pre-baked effects use the ordinary lit-alpha model shader. Each slot <= 96 triangles.
const effectTube=(pts,color=C.teal)=>tube(pts,color,4).mesh;
function crescent(){const pts=[];for(let i=0;i<=8;i++){const a=-1.35+i*2.7/8;pts.push([Math.cos(a)*.48,Math.sin(a)*.80,0,i===0||i===8?.008:.045]);}return effectTube(pts,C.edge);}
function auger(){const pts=[];for(let i=0;i<=10;i++){const a=i*Math.PI*.6;pts.push([i*.12,Math.cos(a)*.36,Math.sin(a)*.36,.027]);}return effectTube(pts);}
export const MOONBEAM_HERO_GEAR=gripTurn(MOONBEAM_GEAR),MOONPHASE_HERO_GEAR=gripTurn(MOONPHASE_GEAR);
export const MOONBEAM_EFFECT_MODELS=Object.freeze({crescent:crescent(),beam:effectTube([[-.6,0,0,.03],[.6,0,0,.03]],C.edge),auger:auger(),dagger:effectTube([[-.28,0,0,0],[.08,0,0,.04],[.22,0,0,0]],C.white),sword:effectTube([[0,0,-.6,0],[0,0,.35,.065],[0,0,.48,.025]],C.white),blast:part(ellipsoid(8,2),0,0,0,1,1,.45,C.teal).mesh,wake:effectTube([[-.7,0,0,.10],[.7,0,0,.02]],C.teal)});
export const MOONBEAM_EFFECT_TRIANGLES=1024;
export const MOONBEAM_EFFECT_SLOTS=Object.freeze(Array.from({length:32},()=>({kind:'crescent',x:0,y:0,z:0,yaw:0,roll:0,scale:1,sx:1,alpha:1})));
export const moonbeamEffectBudget=tier=>tier==='full'?1024:tier==='balanced'?640:320;
export const moonbeamEffectTriangles=kind=>(MOONBEAM_EFFECT_MODELS[kind]?.length||0)/27;
// Runtime pools are consumed read-only. Work and slots remain capped even for malformed saves.
export function moonbeamEffectPlan(game,reduce=false,tier='balanced'){const K=game?.moonbeam;let n=0,tri=0;if(!K)return 0;const max=reduce?12:32,budget=moonbeamEffectBudget(tier);
 const a=K.action;if(a?.mode==='dash'&&a.form==='great'&&Number.isFinite(a.startX+a.startY+game.player?.x+game.player?.y)){const x=game.player.x+.5,y=game.player.y+.45,S=MOONBEAM_EFFECT_SLOTS[n++];S.kind='wake';S.roll=0;S.x=(x+a.startX)/2;S.y=(y+a.startY)/2;S.z=.15;S.yaw=Math.atan2(y-a.startY,x-a.startX);S.sx=Math.max(.1,Math.min(5,Math.hypot(x-a.startX,y-a.startY)/1.4));S.scale=1;S.alpha=.6;tri+=moonbeamEffectTriangles('wake');}
 const bank=Math.max(0,Math.min(3,Number(game.save?.moonbeam?.daggers)||0));if(Number.isFinite(game.player?.x+game.player?.y))for(let i=0;i<bank;i++){const S=MOONBEAM_EFFECT_SLOTS[n++];S.kind='dagger';S.roll=0;S.x=game.player.x+.5+(i-1)*.28;S.y=game.player.y+.5;S.z=1.6;S.yaw=-Math.PI/2;S.sx=.8;S.scale=.8;S.alpha=.65;tri+=moonbeamEffectTriangles('dagger');}
 for(let pass=0;pass<2;pass++){const pool=pass===0?K.flashes:K.shots;if(!Array.isArray(pool))continue;for(let i=0;i<Math.min(pool.length,pass===0?12:48)&&n<max;i++){const p=pool[i];if(!p?.on||(p.wait>0&&p.kind!=='sword')||!Number.isFinite(p.x+p.y))continue;const kind=p.kind==='counter-beam'?'beam':p.kind==='cross'?'crescent':p.kind==='wave'||p.kind==='spin'?'crescent':p.kind==='burst'?'blast':p.kind;if(!Object.hasOwn(MOONBEAM_EFFECT_MODELS,kind))continue;const t=moonbeamEffectTriangles(kind);if(tri+t>budget)continue;tri+=t;const s=MOONBEAM_EFFECT_SLOTS[n++];s.kind=kind;s.roll=p.kind==='cross'&&p.plane==='vertical'?Math.PI/2:0;s.x=p.x;s.y=p.y;s.z=kind==='sword'?.25+Math.max(0,Number(p.wait)||0)*4:kind==='blast'?.25:.75;s.yaw=Math.atan2(p.dy||0,p.dx||1);s.scale=kind==='auger'?.55:kind==='beam'||p.kind==='cross'?1:Math.max(.35,Math.min(4,Number(p.radius)||Number(p.width)||1));s.sx=kind==='beam'?Math.max(.2,Math.min(16,p.kind==='counter-beam'?(Number(p.radius)||1)/.6:1)):kind==='auger'?1:s.scale;s.alpha=p.returning?.48:.78;}}return n;}
export function writeMoonbeamEffectSlot(out,offset,end,S){
 const m=MOONBEAM_EFFECT_MODELS[S.kind],roll=Number(S.roll)||0;
 if(!m||!Number.isSafeInteger(offset)||offset<0||offset+m.length/9*10>Math.min(end,out.length)||!Number.isFinite(S.x+S.y+S.z+S.yaw+S.sx+S.scale+S.alpha+roll)||S.scale<=0||S.sx<=0)return offset;
 const c=Math.cos(S.yaw),s=Math.sin(S.yaw),cr=Math.cos(roll),sr=Math.sin(roll);
 for(let i=0;i<m.length;i+=9){
  const x=m[i]*S.sx,ly=m[i+1]*S.scale,lz=m[i+2]*S.scale,y=ly*cr-lz*sr,z=ly*sr+lz*cr;
  out[offset++]=S.x+x*c-y*s;out[offset++]=S.y+x*s+y*c;out[offset++]=S.z+z;
  const nx=m[i+3]/S.sx,ny=m[i+4]/S.scale,nz=(m[i+3]===0&&m[i+4]===0&&m[i+5]===0?1:m[i+5])/S.scale,ry=ny*cr-nz*sr,rz=ny*sr+nz*cr,l=Math.hypot(nx,ry,rz)||1;
  out[offset++]=(nx*c-ry*s)/l;out[offset++]=(nx*s+ry*c)/l;out[offset++]=rz/l;out[offset++]=m[i+6];out[offset++]=m[i+7];out[offset++]=m[i+8];out[offset++]=2+clamp(S.alpha);
 }return offset;
}
const POSE={},PT={x:0,y:0};
export function drawMoonbeamHeld(ctx,cx,cy,s,facing,empowered=false,record=null,phase=0){const P=sampleMoonbeamPose(record?.moonbeamMove,empowered?'empowered':'base',record?phase:0,record?.moonbeamContactMs/(record?.durationMs||1),POSE),hand=facing==='up'?-1:facing==='down'?1:facing==='right'?-1:1,x=cx+hand*(.22+.03*P.carry)*s,y=cy+(.18-.32*P.carry)*s,aim=record?.aim?Math.atan2(record.aim.y,record.aim.x):-Math.PI/2+.27*hand,a0=record?aim-P.yaw:aim,carryAim=facing==='right'?-2.65:facing==='left'?-.49:facing==='up'?-2.15:-.95,a=a0+Math.atan2(Math.sin(carryAim-a0),Math.cos(carryAim-a0))*P.carry;ctx.save();try{ctx.translate(x,y);ctx.rotate(a);ctx.lineWidth=Math.max(1,s*.025);ctx.strokeStyle='#d9b45c';ctx.beginPath();ctx.moveTo(0,-s*.13);ctx.lineTo(0,s*.13);ctx.moveTo(-s*.15,0);ctx.lineTo(s*.06,0);ctx.stroke();if(empowered){ctx.fillStyle='#29d5ce';ctx.beginPath();ctx.moveTo(s*.06,0);ctx.lineTo(s*.46,s*.13);ctx.lineTo(s*.52,s*.19);ctx.lineTo(s*1.25,0);ctx.closePath();ctx.fill();ctx.strokeStyle='#101a22';ctx.lineWidth=s*.12;ctx.beginPath();ctx.moveTo(s*.06,0);ctx.lineTo(s,0);ctx.stroke();ctx.strokeStyle='#f1ffff';ctx.lineWidth=Math.max(1,s*.018);for(let i=0;i<4;i++){const z=(.23+i*.20)*s;ctx.beginPath();ctx.moveTo(z,s*.055);ctx.lineTo(z+s*.07,s*.13);ctx.lineTo(z,s*.19);ctx.stroke();}}else{ctx.strokeStyle='#cceef0';ctx.beginPath();ctx.moveTo(s*.03,0);ctx.lineTo(s*.9,0);ctx.stroke();}}finally{ctx.restore();}}
export function drawMoonbeamEffects(ctx,game,toScreen,s,capture=null){if(capture)return;const n=moonbeamEffectPlan(game,!!(game.presentation?.reduceMotion||game.presentation?.safeMode),game.presentation?.quality||'balanced');ctx.save();try{for(let i=0;i<n;i++){const q=MOONBEAM_EFFECT_SLOTS[i];PT.x=q.x;PT.y=q.y;const a=toScreen(PT);ctx.save();ctx.translate(a[0],a[1]-q.z*s*.5);ctx.rotate(q.yaw);ctx.globalAlpha=q.alpha;ctx.strokeStyle=q.kind==='dagger'||q.kind==='sword'?'#f1ffff':'#73fff3';ctx.lineWidth=Math.max(1,s*.045);ctx.beginPath();if(q.kind==='crescent'){if(q.roll)ctx.ellipse(0,0,s*q.scale*.25,s*q.scale*.8,0,-1.3,1.3);else ctx.arc(0,0,s*q.scale*.6,-1.3,1.3);}else if(q.kind==='blast')ctx.ellipse(0,0,s*q.scale,s*q.scale*.5,0,0,Math.PI*2);else if(q.kind==='auger'){for(let k=0;k<=12;k++){const x=k*s*.09,y=Math.sin(k*1.5)*s*.16;k?ctx.lineTo(x,y):ctx.moveTo(x,y);}}else{ctx.moveTo(-s*q.sx*.5,0);ctx.lineTo(s*q.sx*.5,0);}ctx.stroke();ctx.restore();}}finally{ctx.restore();}}

// Inventory/forge icon: same authored silhouette, isolated from canvas state.
export function drawMoonbeamIcon(ctx,cx,cy,size,empowered=false){ctx.save();try{ctx.translate(cx,cy);ctx.rotate(.25);drawMoonbeamHeld(ctx,0,size*.22,size*.68,'up',empowered);}finally{ctx.restore();}}
export function drawMoonbeamShrine(ctx,o,s,now=0){const x=(o.x+.5)*s,y=(o.y+.65)*s;ctx.save();try{ctx.fillStyle='#182b35';ctx.beginPath();ctx.ellipse(x,y,s*.38,s*.17,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#526e77';ctx.fillRect(x-s*.15,y-s*.45,s*.3,s*.42);ctx.strokeStyle='#8cfff4';ctx.lineWidth=Math.max(1,s*.025);ctx.beginPath();ctx.arc(x,y-s*.66,s*.2,.3,Math.PI*1.8);ctx.stroke();drawMoonbeamIcon(ctx,x,y-s*.65,s*.8,false);}finally{ctx.restore();}}

// Rare shrine prop shares the existing six-prop reservation. Original stone plinth, pale rapier, teal crescent.
export const MOONBEAM_SHRINE_MODEL=(()=>{const parts=[block(0,0,.10,.30,.27,.10,0x263f49),block(0,0,.35,.15,.15,.18,0x526e77)];for(const p of MOONBEAM_GEAR){const m=p.mesh.slice();for(let i=0;i<m.length;i+=9){m[i]=(m[i]-.17)*.60;m[i+1]=(m[i+1]+.25)*.60;m[i+2]=.15+m[i+2]*.60;}parts.push({mesh:m,px:0,pz:0,swing:0});}const arc=[];for(let i=0;i<=8;i++){const a=.3+i*5.1/8;arc.push([.04,Math.cos(a)*.28,1.12+Math.sin(a)*.28,.022]);}parts.push(tube(arc,C.teal));return Object.freeze(parts);})();
export const MOONBEAM_NATIVE_GEAR_TRIANGLES=96;
