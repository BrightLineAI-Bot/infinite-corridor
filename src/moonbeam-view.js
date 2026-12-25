// Moonbeam presentation only: bake-once solid meshes, fixed effect slots, accepted-action clocks.
import { MOONBEAM } from './moonbeam.js?v=r1441-7a8e23b33a63';
import { part, curvedTube, ellipsoid, block } from './close-view-mesh.js?v=r1441-7a8e23b33a63';
import { sampleSwing, swingTimes, damageAngle, drawSwingSweep, strikeCurve } from './melee-swing.js?v=r1441-7a8e23b33a63';
import { cleaverSlashBlade } from './close-view-player-presentation.js?v=r1441-7a8e23b33a63';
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
// 2026-12-09 (charged thrust): aim reaches the off hand forward like a fencer's aiming arm (MOONBEAM_AIM_HAND); stride
// scales the lunge's step (1 the ordinary lunge); wide spreads the feet sideways (0..1 of MOONBEAM_STANCE.wide).
export const MOONBEAM_POSE_CHANNELS=Object.freeze(['side','up','forward','yaw','pitch','roll','twist','lean','free','lunge','spin','w','aim','stride','wide']);
const CH=MOONBEAM_POSE_CHANNELS,NC=CH.length;
// The rapier's en garde: hand at the lower chest, forearm and blade on one line rising toward the foe, thumb on top,
// the sword shoulder turned forward and the off arm back. The empowered carry rests the wedge's flat on the left shoulder,
// the hand in front of it at the collarbone, the blade sloping back and out, clear of the head.
export const MOONBEAM_GARDE_POSE=Object.freeze({side:.12,up:-.50,forward:.62,yaw:-.18,pitch:.26,roll:1.45,twist:.30,lean:.04,free:.55,lunge:.35,spin:0,w:0,aim:0,stride:1,wide:0});
export const MOONBEAM_SHOULDER_POSE=Object.freeze({side:.04,up:.08,forward:.18,yaw:2.95,pitch:.38,roll:-.35,twist:0,lean:0,free:0,lunge:0,spin:0,w:0,aim:0,stride:1,wide:0});
// The native fallback's sleeve rig (close-view-models MOON_SHOULDER_RIG) keeps the r1210 carry it was built around.
export const MOONBEAM_NATIVE_SHOULDER_POSE=Object.freeze({side:.22,up:.08,forward:.32,yaw:2.95,pitch:.30,twist:0,lean:0});
// Walking: the rapier lowers to a relaxed forward carry at the hip; the shoulder carry is unchanged (it rides the shoulder).
export const MOONBEAM_WALK_POSE=Object.freeze({side:.16,up:-.70,forward:.42,yaw:-.05,pitch:.30,roll:1.45,twist:.10,lean:0,free:.15,lunge:0,spin:0,w:0,aim:0,stride:1,wide:0});
// The rapier's aiming hand while charging (Tim, 2026-12-09): the right hand reaches forward from its shoulder, at about shoulder
// height and a little inward, in shares of arm reach; yaw/pitch turn the open hand's frame. Moonbeam's two-handed grip
// (MOONBEAM_TWO_HAND) owns the same arm whenever it is gripping, so the aim is the rapier's alone.
export const MOONBEAM_AIM_HAND=Object.freeze({side:-.10,up:-.06,forward:.90,yaw:0,pitch:-.15});
// Stance spreads (source units): wide moves each foot this far out from the body's centre line; crouch sinks the pelvis.
export const MOONBEAM_STANCE=Object.freeze({wide:.085,crouch:.035});
// Moonbeam is a two-handed greatblade (Tim, 2026-12-09): the right hand joins the grip below the left, on the pommel, in
// every attack named here, by the share of the action (w) between `from` and `to`. It lets go only as the move settles back
// into the one-handed shoulder carry (rest and walking). The hanging guard and the exhausted drop stay one-handed.
export const MOONBEAM_TWO_HAND=Object.freeze({moves:Object.freeze(['slash1','slash2','thrust','light','full','medium','charge','transform']),from:.3,to:.85});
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
  medium:{from:'rest',keys:[K(1,{side:-.08,up:-.30,forward:.86,yaw:-.02,pitch:0,roll:1.5,twist:.80,lean:.22,free:.85,lunge:1,w:1,aim:0,stride:2,wide:.15}),K(1.10,{side:-.16,up:-.28,forward:.97,twist:.95,lean:.26,free:1}),K(1.80,{side:-.14,up:-.29,forward:.95,twist:.92,lean:.25}),K(2)]},
  guard:{from:'guard',keys:[K(1),K(1.85),K(2)]},
  // The charged thrust (Tim, 2026-12-09), the same body in both forms: the charge draws the blade back at the left hip,
  // the point still on the foe, the right arm reaching forward to aim, a slight crouch over wide feet; past the full
  // threshold the rapier rises into the hanging guard. The release (medium) drives the left arm across the body, the
  // right hand trailing, the left leg forward and bent and the right extended back, and holds that lunge through the glide.
  charge:{from:'rest',keys:[K(1.04),K(1.20,{side:.34,up:-.40,forward:-.20,yaw:-.06,pitch:.10,roll:1.5,twist:-.50,lean:.12,free:0,lunge:.30,w:.9,aim:1,stride:1,wide:1}),K(1.58,{side:.36,up:-.42,forward:-.26,yaw:-.06,pitch:.10,roll:1.5,twist:-.55,lean:.14,free:0,lunge:.32,w:1,aim:1,stride:1,wide:1}),K(1.92,{...GUARD,aim:0,stride:1,wide:0}),K(2,{...GUARD,aim:0,stride:1,wide:0})]},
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
  // The charged thrust, two-handed (Tim, 2026-12-09): both hands draw the greatblade back at the left hip, point forward,
  // over the same crouch and wide feet; the release thrusts it forward in both hands over the rapier's lunge and glide.
  charge:{from:'rest',keys:[K(1.04),K(1.22,{side:.14,up:-.46,forward:-.16,yaw:-.04,pitch:.10,roll:-1.5,twist:-.30,lean:.12,free:0,lunge:.30,w:.9,stride:1,wide:1}),K(1.9,{side:.16,up:-.48,forward:-.22,yaw:-.04,pitch:.10,roll:-1.5,twist:-.36,lean:.14,free:0,lunge:.32,w:1,stride:1,wide:1}),K(2,{side:.16,up:-.48,forward:-.22,yaw:-.04,pitch:.10,roll:-1.5,twist:-.36,lean:.14,free:0,lunge:.32,w:1,stride:1,wide:1})]},
  medium:{from:'rest',keys:[K(1,{side:-.12,up:-.32,forward:.82,yaw:-.02,pitch:0,roll:-1.5,twist:.55,lean:.22,free:0,lunge:1,w:1,stride:2,wide:.15}),K(1.10,{side:-.18,up:-.30,forward:.88,twist:.65,lean:.26}),K(1.85,{side:-.16,up:-.31,forward:.86,twist:.62,lean:.25}),K(2)]},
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
// The channels are written by name from a scratch row: a keyed store of a number (out[CH[j]] = ...) boxes a fresh heap number
// on every write once the store site sees many names, about fifteen small allocations a frame while Moon Phase is held.
const ROW=new Float64Array(NC);
function writeRow(o,R){o.side=R[0];o.up=R[1];o.forward=R[2];o.yaw=R[3];o.pitch=R[4];o.roll=R[5];o.twist=R[6];o.lean=R[7];o.free=R[8];o.lunge=R[9];o.spin=R[10];o.w=R[11];o.aim=R[12];o.stride=R[13];o.wide=R[14];}
function readRow(o,R){R[0]=o.side;R[1]=o.up;R[2]=o.forward;R[3]=o.yaw;R[4]=o.pitch;R[5]=o.roll;R[6]=o.twist;R[7]=o.lean;R[8]=o.free;R[9]=o.lunge;R[10]=o.spin;R[11]=o.w;R[12]=o.aim;R[13]=o.stride;R[14]=o.wide;}
const WALK_ROW=Float64Array.from(CH.map(c=>MOONBEAM_WALK_POSE[c]));
// Catmull-Rom through the keys (continuous velocity: anticipation flows into the strike and on into follow-through).
function sampleKeys(T,k,out){const n=T.length/(NC+1);let i=0;while(i<n-2&&k>T[(i+1)*(NC+1)])i++;const a=Math.max(0,i-1),b=i,c=Math.min(n-1,i+1),d=Math.min(n-1,i+2),k0=T[b*(NC+1)],k1=T[c*(NC+1)],u=k1>k0?Math.max(0,Math.min(1,(k-k0)/(k1-k0))):1,u2=u*u,u3=u2*u;
 const R=ROW;if(u<=0||u>=1){const r=u<=0?b:c;for(let j=0;j<NC;j++)R[j]=T[r*(NC+1)+1+j];}else for(let j=0;j<NC;j++){const p0=T[a*(NC+1)+1+j],p1=T[b*(NC+1)+1+j],p2=T[c*(NC+1)+1+j],p3=T[d*(NC+1)+1+j];R[j]=.5*((2*p1)+(-p0+p2)*u+(2*p0-5*p1+4*p2-p3)*u2+(-p0+3*p1-3*p2+p3)*u3);}
 writeRow(out,R);out.w=Math.max(0,Math.min(1,out.w));out.lunge=Math.max(0,Math.min(1,out.lunge));out.free=Math.max(-.2,Math.min(1.2,out.free));out.aim=Math.max(0,Math.min(1,out.aim));out.stride=Math.max(.5,Math.min(2,out.stride));out.wide=Math.max(0,Math.min(1,out.wide));}
// One pose for both rig routes (imported IK and the native fallback); no allocation after the first call with `out`.
export function sampleMoonbeamPose(move='slash1',form='base',phase=0,contact=.3,out={},walk=0){
 const p=clamp(phase),emp=form==='empowered';let c=Number.isFinite(contact)?Math.max(0,Math.min(.85,contact)):.3;move=ALIAS[move]||move;
 {const T=BAKED[emp?'empowered':'base'][move]||BAKED[emp?'empowered':'base'].slash1;
  // k: 0..1 before contact, 1..2 after. With no contact delay the whole clip is follow-through.
  const k=c<=0?1+p:p<c?p/c:1+(p-c)/(1-c);sampleKeys(T,p<=0&&c>0?0:k,out);
  out.weight=out.w;}
 // Walking carries the rapier lower and relaxed; the shoulder carry already rides the walking shoulder.
 const wk=emp?0:clamp(walk)*(1-clamp(out.w));if(wk>0){const R=ROW,w=out.w;readRow(out,R);for(let j=0;j<NC;j++)R[j]+=(WALK_ROW[j]-R[j])*wk;R[11]=w;writeRow(out,R);}
 out.carry=emp?1-clamp(out.w):0;
 // Moonbeam's second hand on the grip (0 one-handed .. 1 gripping); the rapier is always one-handed.
 const T2=MOONBEAM_TWO_HAND;out.two=emp&&T2.moves.includes(move)?smooth((clamp(out.w)-T2.from)/(T2.to-T2.from)):0;
 return out;
}
// Close View cuts (Tim, 2026-12-11: "they don't have the full step and follow-through you'd be looking for in an actual sword
// swing... the Verge Cleaver works pretty well... it shouldn't look like you're swinging a tool or flailing a wand... he doesn't
// step into the swings"). The keyed taps above turned the blade about the wrist by `yaw` while the hand barely moved, so the
// blade flicked like a wand, and the feet never stepped. In Close View each tap and each cut of the light step is now swung the
// way the Verge Cleaver's weighted swing is (close-view-player-presentation.ts CLOSE_VIEW_SWING_SLASHES, cleaverSlashPose): one
// clock from the shared melee-swing.ts sampler (sampleSwing: ease into the cock, a held cock, a whip of a strike, an overshooting
// follow-through that settles, a recovery) drives the blade round one plane (cleaverSlashBlade), the arm carrying it from a pivot
// in front of the chest, so the blade is the arm's extension and the whole arm swings it. The lead (left) foot steps in on the
// swing's lunge share (melee-swing.ts lunge timing: from 40% of the wind-up, planted by the end of the strike), the hips and
// then the chest turn into the cut, the weight goes forward over the lead foot, and the free (right) arm swings the other way to
// counterbalance; everything returns to the carry (the rapier's en garde, Moonbeam's shoulder rest) by the record's end.
// Presentation only: the record's own duration and contact (moonbeam.ts tap/flurry/crossed) own the clock, and the strike window
// is placed so the blade crosses the aim (plane angle 0; a thrust's point near full extension) exactly at the contact time.
// Units: [side, up, forward] in arm reaches from the sword shoulder, side +1 toward the sword hand (outward); `hand` the radius
// from `pivot`; `ref` the blade at angle 0 and `travel` the way positive angles turn it (degrees from..to, cock and overshoot
// past them, as melee-swing.ts steps); a `thrust` keeps the blade on `ref` and drives the hand from `draw` of `hand` to all of it.
// `roll` turns the hilt about the blade (the keyed channel's meaning: the edge leads). [wind-up, end of strike] pairs, run by the
// strike's sweep (a little past both ends): `twist` the chest (+ the sword shoulder forward), `hip` the hips (the same sign,
// turned first), `lean` forward, `free` the off arm back. `stride` scales the step (PIKE_LUNGE), `shift` moves the pelvis forward
// over the lead foot (source units at full step), `over` lifts the blade (radians) through a wind-up or a recovery that must carry it over the head
// (Moonbeam's shoulder rest lies back over the shoulder: a cut leaves it and returns to it over the top, never through the body).
const V3=(a,b,c)=>Object.freeze([a,b,c]),P2=(a,b)=>Object.freeze([a,b]);
// A jab's point is this share of the way from its draw to full reach at the contact time.
const THRUST_AT=.86;
const cut=o=>{const st={from:o.from??0,to:o.to??0,cock:o.cock??0},k=o.thrust?THRUST_AT:(0-(st.from+st.cock))/((st.to-(st.from+st.cock))||1);let lo=0,hi=1;for(let i=0;i<40;i++){const m=(lo+hi)/2;if(strikeCurve(m)<k)lo=m;else hi=m;}
 // One literal, every field in one order: every cut shares one hidden class, so reading its numbers never boxes them.
 return Object.freeze({from:st.from,to:st.to,cock:st.cock,overshoot:o.overshoot??0,thrust:!!o.thrust,draw:o.draw??1,roll:o.roll??1.5,over:o.over??0,stride:o.stride??1,shift:o.shift??0,
  pivot:o.pivot,hand:o.hand,ref:o.ref??V3(0,0,1),travel:o.travel??V3(-1,0,0),edge:1,twist:o.twist,hip:o.hip,lean:o.lean,free:o.free,aimU:(lo+hi)/2,
  // The plane's basis, from the Cleaver's own plane (cleaverSlashBlade) once at load: the blade at angle 0 and a quarter turn on.
  basis:Object.freeze([...cleaverSlashBlade({ref:o.ref??V3(0,0,1),travel:o.travel??V3(-1,0,0),edge:1},0).slice(0,3),...cleaverSlashBlade({ref:o.ref??V3(0,0,1),travel:o.travel??V3(-1,0,0),edge:1},Math.PI/2).slice(0,3)])});};
export const MOONBEAM_CLOSE_CUTS=Object.freeze({
 // The strike window (ms) of a single tap and of a light-step cut, per form; `holdShare` of the wind-up held at full cock;
 // `followShare` of what follows the strike drawn as follow-through (the rest is recovery; `lightFollowShare` after the light
 // step's last cut, which lands late in its record and needs the time to settle); `minWind` the shortest wind-up as a
 // share of the contact time (the rapier's contact is 60 ms: its wind-up is short, its follow-through and recovery long).
 strike:Object.freeze({base:64,empowered:110}),light:Object.freeze({base:46,empowered:56}),holdShare:.3,followShare:.55,lightFollowShare:.3,minWind:.42,tight:120,

 moves:Object.freeze(['slash1','slash2','thrust','light']),
 base:Object.freeze({
  // 1: a forehand from the sword side (the aim's left) across to the right, a little downward, stepping in on the left foot.
  slash1:cut({pivot:V3(-.20,-.20,.34),hand:.52,travel:V3(-1,-.28,0),from:-92,to:72,cock:-22,overshoot:26,roll:.55,
   twist:P2(-.30,.58),hip:P2(-.18,.32),lean:P2(-.03,.14),free:P2(.15,.85),stride:.85,shift:.05}),
  // 2: the backhand, from across the body back out to the sword side, the wrist turned so the edge leads.
  slash2:cut({pivot:V3(-.16,-.22,.34),hand:.52,travel:V3(1,-.12,0),from:-92,to:76,cock:-20,overshoot:24,roll:2.45,
   twist:P2(.60,-.16),hip:P2(.30,-.12),lean:P2(.02,.12),free:P2(.70,.25),stride:.75,shift:.04}),
  // 3: the lunge jab: drawn back to the hip, then the point driven straight along the aim over a long lunge.
  thrust:cut({thrust:true,draw:.30,pivot:V3(-.06,-.27,.14),hand:.80,ref:V3(-.05,.04,1),roll:1.5,
   twist:P2(-.05,.62),hip:P2(-.10,.36),lean:P2(-.06,.20),free:P2(.35,1.05),stride:1.25,shift:.07}),
  // The light step: three jabs as the step carries her (the flurry's lines): level, high and inside, then low, outside and deep,
  // each drawn well back first so the three read as three from behind.
  light:Object.freeze([
   cut({thrust:true,draw:.38,pivot:V3(-.06,-.27,.16),hand:.78,ref:V3(-.04,.02,1),roll:1.5,twist:P2(.05,.55),hip:P2(0,.30),lean:P2(.04,.16),free:P2(.6,1),stride:1.1,shift:.06}),
   cut({thrust:true,draw:.38,pivot:V3(-.08,-.18,.16),hand:.78,ref:V3(.08,.18,1),roll:1.5,twist:P2(.25,.62),hip:P2(.15,.34),lean:P2(.10,.16),free:P2(.8,1),stride:1.1,shift:.06}),
   cut({thrust:true,draw:.36,pivot:V3(-.04,-.32,.16),hand:.80,ref:V3(-.12,-.16,1),roll:1.5,twist:P2(.25,.66),hip:P2(.15,.38),lean:P2(.12,.24),free:P2(.8,1.05),stride:1.25,shift:.07}),
  ]),
 }),
 empowered:Object.freeze({
  // Two hands on the hilt (MOONBEAM_TWO_HAND): wider, lower, heavier cuts with a bigger turn of the hips; level at contact,
  // in the plane of the crescent each one throws.
  slash1:cut({pivot:V3(-.30,-.20,.38),hand:.42,travel:V3(-1,-.10,0),from:-100,to:84,cock:-22,overshoot:30,roll:0,over:.75,
   twist:P2(-.55,.62),hip:P2(-.30,.38),lean:P2(-.05,.16),free:P2(.2,.6),stride:.95,shift:.06}),
  slash2:cut({pivot:V3(-.26,-.20,.38),hand:.42,travel:V3(1,-.06,0),from:-100,to:84,cock:-20,overshoot:28,roll:3.1,over:.75,
   twist:P2(.72,-.30),hip:P2(.36,-.22),lean:P2(.03,.14),free:P2(.5,.2),stride:.85,shift:.05}),
  // 3: the lunge jab, both hands driving the wedge's point along the aim.
  thrust:cut({thrust:true,draw:.35,pivot:V3(-.20,-.25,.18),hand:.66,ref:V3(.02,.02,1),roll:-1.5,over:.5,
   twist:P2(-.20,.55),hip:P2(-.15,.35),lean:P2(-.08,.22),free:P2(.3,.7),stride:1.25,shift:.08}),
  // The crossed cuts: overhead (the vertical crescent), then level across (the horizontal one), as the step carries him.
  light:Object.freeze([
   cut({pivot:V3(-.22,-.02,.30),hand:.44,ref:V3(-.04,0,1),travel:V3(0,-1,0),from:-66,to:40,cock:-14,overshoot:18,roll:-1.5,
    twist:P2(-.10,.40),hip:P2(-.05,.28),lean:P2(-.10,.24),free:P2(.2,.5),stride:1,shift:.06}),
   cut({pivot:V3(-.30,-.22,.38),hand:.42,travel:V3(-1,-.08,0),from:-96,to:80,cock:-18,overshoot:26,roll:0,over:.75,
    twist:P2(-.45,.60),hip:P2(-.20,.38),lean:P2(.12,.18),free:P2(.3,.6),stride:1.1,shift:.07}),
  ]),
 }),
});
// Cut channels, in this order in the scratch rows: side up forward yaw pitch roll twist hip lean free lunge stride shift.
// Scratch (no allocation per frame): two swing steps and samples (the cut being swung and, in the light step, the one before).
// CUT_K holds the record's numbers for cutStep and cutSweep (D, c, gap, strike ms, the cut's start, the tail ms, the time
// now), so no double crosses a call boxed.
const CUT_ST=[{},{}],CUT_S=[{times:{}},{times:{}}],CUT_T=[{},{}],CUT_A=new Float64Array(13),CUT_B=new Float64Array(13),CUT_C=new Float64Array(13),CUT_K=new Float64Array(7);
// The melee-swing.ts step of cut `i` of a move (single cuts: i 0, contact c), timed so its strike crosses the aim at c.
function cutStep(spec,i,n,out){
 const K=CUT_K,D=K[0],c=K[1],startMs=K[4],at=c+i*K[2],wMin=i===0?at*MOONBEAM_CLOSE_CUTS.minWind:startMs+Math.max(8,(at-startMs)*.35);let active=K[3],wind=at-spec.aimU*active;
 if(wind<wMin){wind=wMin;active=Math.max(8,(at-wind)/Math.max(.05,spec.aimU));}
 const T=MOONBEAM_CLOSE_CUTS,ae=Math.min(D,wind+active);
 out.from=spec.from;out.to=spec.to;out.cock=spec.cock;out.overshoot=spec.overshoot;out.thrust=spec.thrust;out.draw=spec.draw;out.chainMs=null;
 // The light step's last cut lands late in its record (Moonbeam's level cut 280 ms into 350): with little time left, its
 // overshoot and follow-through shrink so the recovery to the carry still has most of what remains (`tight` ms). The last
 // cut's recovery may run `tail` ms (K[5]) past the record's end (MOONBEAM_CLOSE_CUTS.tail).
 const last=i===n-1,R=last?D+K[5]:D,left=R-ae,tight=i>0&&last&&left<T.tight?left/T.tight:1;out.overshoot=spec.overshoot*tight;
 out.windupMs=wind;out.holdMs=wind*(i===0?T.holdShare:.2);out.activeMs=Math.max(1,ae-wind);
 out.followEndMs=last?ae+left*(n>1?T.lightFollowShare:T.followShare)*tight:D;out.recoveryMs=R;return out;}
// Moon Phase's strike as one stroke (2026-12-12; Tim, r1260: "the blade kind of wobbles around a little bit instead of being
// a clean sweep"). melee-swing.js?v=r1441-7a8e23b33a63's strike eases to a dead stop at `to` (strikeCurve's speed is 0 at its end), its speed halves
// in one step halfway through, and the follow-through sets off again from rest, overshoots and swings back to settle: in
// Close View the blade surged, stopped, drifted on, swung back and stopped again before the recovery. Here the angle is one
// cubic Hermite stroke from the cock (at rest) through the aim exactly at contact and through `to` at the strike's end,
// easing on to rest at the full overshoot as the follow-through ends, where the recovery takes it back to the carry. Its
// tangents are chosen so the speed has one peak (at or just before contact) and only falls after it: the speed's slope
// at each end of each piece has the right sign, so there is no stop, no reversal and no kink (with the Fritsch-Carlson
// tangents, still monotone, if those bounds ever cross). A jab's point does the same from its draw, through THRUST_AT of
// the way at contact, to full reach. Overwrites the sample's angle, sweep and reach; the phases, weight and lunge stay melee-swing's.
// Only objects and a small integer cross the call; every double stays local (no allocation).
function cutSweep(st,T,s,i){
 const ph=s.phase,thr=st.thrust,cocked=st.from+st.cock,over=st.to+st.overshoot;
 if(ph==='recover'||ph==='done'){if(!thr){s.angle=over;s.sweep=1;}return;} // the recovery leaves from where the stroke came to rest
 if(ph!=='active'&&(ph!=='follow'||thr))return;
 const K=CUT_K,x0=T.windEnd,x1=K[1]+i*K[2],x2=T.activeEnd;
 const y0=thr?st.draw:cocked,y1=thr?st.draw+(1-st.draw)*THRUST_AT:0,y2=thr?1:st.to,y3=thr?1:over;
 // the follow-through's end (a jab holds full reach through it: its stroke ends with the strike)
 const x3=thr?x2+1:Math.max(x2+1,T.followEnd),h0=x1-x0,h1=x2-x1,h2=x3-x2;if(!(h0>.5&&h1>.5))return; // contact outside the strike: leave melee-swing's
 const d0=(y1-y0)/h0,d1=(y2-y1)/h1,d2=thr?0:(y3-y2)/h2;
 // the follow-through eases out (its speed falls all the way: 1.5 d2 <= m2 <= 3 d2); the strike past contact only slows
 // (1.5 d1 - m2/2 <= m1 <= 3 d1 - 2 m2) and the strike into contact rises from rest (m1 <= 3 d0), peaking at contact if it can (1.5 d0)
 let m2=Math.min(2*d2,d1),m1=Math.max(1.5*d1-.5*m2,Math.min(3*d0,3*d1-2*m2,1.5*d0));
 if(!(d0>0&&d1>0&&d2>=0&&m1<=Math.min(3*d0,3*d1-2*m2)+1e-9&&m2>=1.5*d2-1e-9)){ // Fritsch-Carlson (monotone, the speed may dip)
  let w1=2*h1+h0,w2=h1+2*h0;m1=d0*d1>0?(w1+w2)/(w1/d0+w2/d1):0;w1=2*h2+h1;w2=h2+2*h1;m2=d1*d2>0?(w1+w2)/(w1/d1+w2/d2):0;}
 const e=K[6];let a,b,ya,yb,ma,mb,h;
 if(e<x1){a=x0;h=h0;ya=y0;yb=y1;ma=0;mb=m1;}else if(e<x2){a=x1;h=h1;ya=y1;yb=y2;ma=m1;mb=m2;}else{a=x2;h=h2;ya=y2;yb=y3;ma=m2;mb=0;}
 b=Math.max(0,Math.min(1,(e-a)/h));const u2=b*b,u3=u2*b,v=(2*u3-3*u2+1)*ya+(u3-2*u2+b)*h*ma+(-2*u3+3*u2)*yb+(u3-u2)*h*mb;
 if(thr)s.reach=v;else{s.angle=v;s.sweep=(v-cocked)/((over-cocked)||1);}}
// The pose channels of one cut at its sample (full weight: the cut itself, before the carry blend).
function cutChannels(spec,s,out){
 const a=spec.thrust?0:s.angle*Math.PI/180,B=spec.basis,ca=Math.cos(a),sa=Math.sin(a); // the blade in the cut's plane (cleaverSlashBlade's)
 const cocking=s.phase==='windup'||s.phase==='hold',r=spec.hand*(spec.thrust?(cocking?spec.draw:s.reach):1),P=spec.pivot,d0=B[0]*ca+B[3]*sa,d1=B[1]*ca+B[4]*sa,d2=B[2]*ca+B[5]*sa;
 out[0]=P[0]+r*d0;out[1]=P[1]+r*d1;out[2]=P[2]+r*d2;out[3]=Math.atan2(d0,d2);out[4]=Math.asin(Math.max(-1,Math.min(1,d1)));out[5]=spec.roll;
 // The body's sweep: 0 at full cock .. 1 at the end of the strike, a little past both (a thrust's by its point's travel).
 const sw=spec.thrust?(cocking?0:s.phase==='active'?(s.reach-spec.draw)/((1-spec.draw)||1):1):s.sweep*((spec.to+spec.overshoot-spec.from-spec.cock)/((spec.to-spec.from-spec.cock)||1)),k=Math.max(-.25,Math.min(1.15,sw));
 out[6]=spec.twist[0]+(spec.twist[1]-spec.twist[0])*k;out[7]=spec.hip[0]+(spec.hip[1]-spec.hip[0])*k;out[8]=spec.lean[0]+(spec.lean[1]-spec.lean[0])*k;out[9]=spec.free[0]+(spec.free[1]-spec.free[0])*k;
 out[10]=s.lunge;out[11]=spec.stride;out[12]=spec.shift*s.lunge;return out;}
export const moonbeamCloseCut=move=>MOONBEAM_CLOSE_CUTS.moves.includes(ALIAS[move]||move);
// Moon Phase across records in Close View (2026-12-12), presentation only (close-view-hero.ts moonbeamHandover). A record that
// starts or ends while the last frame's pose was still out (a quick tap cutting a recovery short, a charge let go into its
// thrust, the spin flowing into the dash, a tail cut off by the next action, a change of form) blends in from
// that frame's pose over `ms` instead of jumping; a cut's blend ends by the time it first reaches its cock (so its strike and
// contact are its own). `still`: a weight below this is the carry (nothing to blend from); `gap` (ms): frames further apart
// than this (or out of order) are not one motion.
export const MOONBEAM_HANDOVER=Object.freeze({ms:70,still:.02,gap:250});
// Recoveries that run on past their record's end in Close View (2026-12-12), ms per form; the record, its clock and its hits
// are unchanged (close-view-hero.ts moonbeamPose keeps sampling the move once the record is over). `light`: the light step's
// last cut (applyMoonbeamCut): Moonbeam's level cut lands 280 ms into a 350 ms record and its 250-degree return to the
// shoulder had 40 ms, so the blade snapped back. `medium`: the dash, keyed: it holds its lunge to `keep` of the move as the
// record ends (where the glide stops) and swings back to the shoulder after, where the last 56 ms of the record had it.
export const MOONBEAM_TAIL=Object.freeze({light:Object.freeze({base:0,empowered:200}),medium:Object.freeze({base:0,empowered:150,keep:.85})});
export const moonbeamTail=(move,form)=>{const T=MOONBEAM_TAIL[ALIAS[move]||move];return T?T[form==='empowered'?'empowered':'base']:0;};
// Close View: turns `P` (sampleMoonbeamPose's carry for this move, sampled at phase 0, walking blended in) into the cut at record
// progress `phase` of a `durationMs` record with contact share `contact`. Writes P's channels and its `w`, `weight`, `two`,
// `carry`, plus `hip`, `shift`, `cut` (the cut being swung), `cutPhase`, `angle` (radians in the cut's plane) and `cutReady`
// (ms into the record when the first cut is fully cocked). No allocation. With `tail` the light step's last cut recovers
// MOONBEAM_TAIL.light ms past the record's end, and `phase` may run on past 1 to its end.
// Returns false (P untouched) for a move that is not a Close View cut.
export function applyMoonbeamCut(P,move,form,phase,durationMs,contact,tail=false){
 move=ALIAS[move]||move;if(move!=='slash1'&&move!=='slash2'&&move!=='thrust'&&move!=='light')return false;
 const emp=form==='empowered',F=emp?'empowered':'base',T=MOONBEAM_CLOSE_CUTS,specs=T[F][move],multi=move==='light',n=multi?specs.length:1;
 const D=Math.max(80,Number(durationMs)||0),R=D+(tail&&multi?MOONBEAM_TAIL.light[F]:0),c=Math.max(1,Math.min(D*.85,(Number.isFinite(contact)?contact:.3)*D)),e=Math.max(0,Math.min(R,(Number(phase)||0)*D)),gap=multi?(emp?MOONBEAM.great.crossGap:MOONBEAM.light.gap)*1000:0,act=multi?T.light[F]:T.strike[F];
 // The cut now: the last one whose wind-up has begun (a cut's wind-up starts as the one before finishes its strike).
 const K=CUT_K;K[0]=D;K[1]=c;K[2]=gap;K[3]=act;K[4]=0;K[5]=R-D;K[6]=e;
 let i=0,prevEnd=0;const st0=cutStep(multi?specs[0]:specs,0,n,CUT_ST[0]),ready=st0.windupMs-st0.holdMs;let ae=st0.windupMs+st0.activeMs;
 for(let j=1;j<n;j++){if(e<ae)break;K[4]=ae;const st=cutStep(specs[j],j,n,CUT_ST[j&1]);i=j;prevEnd=ae;ae=st.windupMs+st.activeMs;}
 const spec=multi?specs[i]:specs,st=i===0?st0:CUT_ST[i&1],s=sampleSwing(st,e,1,CUT_S[i&1],swingTimes(st,1,CUT_T[i&1]));cutSweep(st,CUT_T[i&1],s,i);cutChannels(spec,s,CUT_A);
 // In the light step the blade flows out of the last cut's strike into this one's cock (the blade stays out between cuts).
 if(i>0){const j=i-1,pst=j===0?st0:CUT_ST[j&1],q=sampleSwing(pst,e,1,CUT_S[j&1],swingTimes(pst,1,CUT_T[j&1]));cutSweep(pst,CUT_T[j&1],q,j);cutChannels(specs[j],q,CUT_B);
  // (the helpers written out: past V8's inlining budget here a call would box its numbers every frame)
  let u=Math.max(0,Math.min(1,(e-prevEnd)/Math.max(1,st.windupMs-prevEnd)));u=u*u*(3-2*u);
  let dy=(CUT_A[3]-CUT_B[3])%(2*Math.PI);if(dy>Math.PI)dy-=2*Math.PI;else if(dy<=-Math.PI)dy+=2*Math.PI;CUT_A[3]=CUT_B[3]+dy; // the shorter way round
  for(let x=0;x<13;x++)CUT_A[x]=CUT_B[x]+(CUT_A[x]-CUT_B[x])*u;
  // the step stays taken between cuts
  CUT_A[10]=Math.max(CUT_A[10],CUT_B[10]);CUT_A[12]=Math.max(CUT_A[12],CUT_B[12]);}
 const w=i===0||s.phase==='recover'||s.phase==='done'?s.weight:1;
 // The carry blends into the cut over the wind-up and back out over the recovery; a blend that carries the blade across the
 // front from Moonbeam's shoulder rest lifts it on the way (`over`).
 const C=CUT_C;C[0]=P.side;C[1]=P.up;C[2]=P.forward;C[3]=P.yaw;C[4]=P.pitch;C[5]=P.roll;C[6]=P.twist;C[7]=0;C[8]=P.lean;C[9]=P.free;C[10]=P.lunge;C[11]=P.stride;C[12]=0;
 for(let x=0;x<13;x++)C[x]+=(CUT_A[x]-C[x])*w; // yaw too, never wrapped: the blade leaves and rejoins the carry across the front, never behind the body
 const ph=s.phase;if(spec.over>0&&(i===0&&(ph==='windup'||ph==='hold')||ph==='recover'))C[4]+=spec.over*4*w*(1-w);
 P.side=C[0];P.up=C[1];P.forward=C[2];P.yaw=C[3];P.pitch=C[4];P.roll=C[5];P.twist=C[6];P.hip=C[7];P.lean=C[8];P.free=C[9];P.lunge=C[10];P.stride=C[11];P.shift=C[12];
 P.w=w;P.weight=w;P.aim=0;P.wide=0;P.spin=0;P.carry=emp?1-w:0;
 const T2=MOONBEAM_TWO_HAND;let two=Math.max(0,Math.min(1,(w-T2.from)/(T2.to-T2.from)));two=two*two*(3-2*two);P.two=emp?two:0;
 P.cut=i;P.cutPhase=s.phase;P.angle=spec.thrust?0:s.angle*Math.PI/180;P.cutReady=ready;return true;}
export const moonbeamEmpowered=game=>(Number(game?.save?.moonbeam?.uses)>0||game?.moonbeam?.action?.form==='great');
export function moonbeamHeldProfile(game,record,active=false){return(active?record?.moonbeamForm==='empowered':moonbeamEmpowered(game))?'moonphase':'moonbeam';}
// Effects (2026-12-09 effects pass, presentation only). Every form is a closed or two-sided shaped mesh baked once, with a
// per-vertex (u, v) pair: u runs along the form (a crescent tip to tip, a beam end to end, a trail tail to head) and v across
// it (the bright core 0 to the soft edge 1). writeMoonbeamEffectSlot animates each slot from its clock `t` (0..1 of its life)
// or `age` (seconds): crescents grow open from the centre and thin to their edge, beams reveal from the hilt outward with a
// blooming sheath, blasts bloom a dome and a shock ring then collapse, swords fall on a streak, the dash leaves a tapering
// wake. Nothing here allocates per frame; the slots are the same 32 objects. MOONBEAM_FX holds the presentation numbers.
const rgb=h=>[(h>>16&255)/255,(h>>8&255)/255,(h&255)/255];
export const MOONBEAM_FX=Object.freeze({
 core:0xf1ffff,edge:0x90ffff,teal:0x29d5ce,deep:0x1f9fae,
 // Crescents: open over `grow` s, fade over the last `fade` of their range, drawn up to `lead` tiles ahead (where the blade
 // is at contact) and `lift` higher (`liftVertical` for the overhead cut's upright one), both settling onto the true path over
 // `settle` tiles; returning copies at `ghost` alpha. The lifts put each launch at the Close View blade's own height at
 // contact (2026-12-12: 1.00 for the level cuts and 1.06 for the overhead one; they were drawn 5 and 14 cm above it).
 wave:Object.freeze({grow:.12,fade:.3,lead:.9,lift:.25,liftVertical:.16,settle:2.5,alpha:1,ghost:.5,size:1.15}),
 beam:Object.freeze({reveal:.22,bloom:.18,sheath:1.7,z:.9}), // counter beam: reach revealed over .22 of its life, sheath peak
 blast:Object.freeze({ring:1.2,dome:.55,peak:.25,solid:.35,share:.85,lead:.7}), // shock ring to 1.2x radius share; a solid (undithered) flash dome blooms to .55
                                                              // at t .25, stays solid to .35, then collapses and fades; the dash's endpoint blast is drawn `lead` tiles ahead, where
                                                              // the blade point is, rather than under the Wayfarer's feet
 swirl:Object.freeze({share:.75,turn:2.2,z:.55}),             // spin flash: a band of wind round the body
 auger:Object.freeze({spin:9,scale:.55}),                     // rad/s about its axis (none in reduced motion)
 sword:Object.freeze({drop:9,top:3.2,ground:-.12}),           // falling swords: z = drop * wait^2 (capped), tip in the ground on landing
 dagger:Object.freeze({orbit:.38,z:1.75,turn:1.5}),           // banked daggers circle over the head
 wake:Object.freeze({great:1,rapier:.45,alpha:.75,follow:.55,followScale:1.1,followAlpha:.95}),
 pull:Object.freeze({period:.45,inner:.45,rings:3,alpha:.85,glow:.45,reach:2.4,early:.4}), // inward rings while a charge pulls (faint from the light tier,
                                                              // full once Moonbeam's pull starts; drawn from `reach` tiles so they stay in view), the rapier's foot glow
 transform:Object.freeze({rise:1.2,ring:1.4}),
 trail:Object.freeze({samples:10,ms:Object.freeze({base:80,empowered:110}),from:.62,alpha:.6}),
});
const FX=MOONBEAM_FX,FXC={core:rgb(FX.core),edge:rgb(FX.edge),teal:rgb(FX.teal),deep:rgb(FX.deep)};
function fxTri(M,a,b,c){const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;const l=Math.hypot(nx,ny,nz);if(!(l>1e-12))return;nx/=l;ny/=l;nz/=l;for(const p of [a,b,c]){M.p.push(p[0],p[1],p[2],nx,ny,nz,p[3],p[4],p[5]);M.uv.push(p[6],p[7]);}}
const fxV=(x,y,z,col,u,v)=>[x,y,z,col[0],col[1],col[2],u,v];
const mix3=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
// A loft of rings (each an array of vertices) closed round its section; `two` also adds the reversed faces (flat ribbons).
function fxLoft(M,rings,closed=true,two=false){for(let i=1;i<rings.length;i++){const a=rings[i-1],b=rings[i],n=a.length;for(let j=0;j<(closed?n:n-1);j++){const k=(j+1)%n;fxTri(M,a[j],a[k],b[k]);fxTri(M,a[j],b[k],b[j]);if(two){fxTri(M,a[j],b[k],a[k]);fxTri(M,a[j],b[j],b[k]);}}}}
const fxDone=M=>({mesh:Float32Array.from(M.p),uv:Float32Array.from(M.uv)});
// The lunar crescent: thick at its middle, both horns to a point; a diamond section (a bright outer edge, a ridge on each
// face, a soft inner edge), so it reads edge-on and face-on. In the local x-y plane, bulging forward (+x). 64 triangles.
function fxCrescent(){const M={p:[],uv:[]},N=8,A=1.3,rings=[];for(let i=0;i<=N;i++){const u=i/N,a=-A+2*A*u,s=Math.sin(Math.PI*u),ox=Math.cos(a)*.50,oy=Math.sin(a)*.82,l=Math.hypot(ox,oy),w=.26*Math.pow(s,1.25)+.002,h=.05*s+.002,ix=ox-ox/l*w,iy=oy-oy/l*w,mx=(ox+ix)/2,my=(oy+iy)/2;
 rings.push([fxV(ox,oy,0,FXC.core,u,0),fxV(mx,my,h,FXC.edge,u,.5),fxV(ix,iy,0,FXC.teal,u,1),fxV(mx,my,-h,FXC.edge,u,.5)]);}fxLoft(M,rings);return fxDone(M);}
// The counter's lance: a white core inside a cyan sheath, both tapering to points at either end (x -.6..+.6). 96 triangles.
function fxBeam(){const M={p:[],uv:[]};for(const [r0,col,v] of [[.035,FXC.core,0],[.12,FXC.edge,1]]){const rings=[];for(let i=0;i<=6;i++){const u=i/6,x=-.6+1.2*u,t=Math.pow(Math.max(0,1-Math.pow(Math.abs(2*u-1),2)),.6),r=r0*t+.001,c=v?mix3(FXC.edge,FXC.teal,Math.abs(2*u-1)):col;rings.push([fxV(x,r,0,c,u,v),fxV(x,0,r,c,u,v),fxV(x,-r,0,c,u,v),fxV(x,0,-r,c,u,v)]);}fxLoft(M,rings);}return fxDone(M);}
// The auger: two intertwined helices along +x (head at the front, u 1), each a three-sided tube. 96 triangles.
function fxAuger(){const M={p:[],uv:[]},N=8;for(let k=0;k<2;k++){const rings=[];for(let i=0;i<=N;i++){const u=i/N,x=u*1.2,a=i*Math.PI*.6+k*Math.PI,cy=Math.cos(a)*.35,cz=Math.sin(a)*.35,r=.028*(.4+.6*u),ty=-Math.sin(a),tz=Math.cos(a),c=mix3(FXC.teal,k?FXC.edge:FXC.core,u),ring=[];
 for(let j=0;j<3;j++){const b=j*Math.PI*2/3,ny=Math.cos(b),nx=Math.sin(b);ring.push(fxV(x+nx*r*.6,cy+(cy/.35*ny)*r+ty*nx*r*.4,cz+(cz/.35*ny)*r+tz*nx*r*.4,c,u,k));}rings.push(ring);}fxLoft(M,rings);}return fxDone(M);}
// A diamond-section blade along +x (or +z with `up`), with stations [at, half width, half thickness, colour, u, v].
function fxBlade(M,st,up=false){fxLoft(M,st.map(([a,w,h,c,u,v])=>up?[fxV(0,w,a,c,u,v),fxV(h,0,a,c,u,v),fxV(0,-w,a,c,u,v),fxV(-h,0,a,c,u,v)]:[fxV(a,w,0,c,u,v),fxV(a,0,h,c,u,v),fxV(a,-w,0,c,u,v),fxV(a,0,-h,c,u,v)]));}
// A thrown dagger: point +x, a crossguard, a grip, and a fading streak behind it (v 1). 48 triangles.
function fxDagger(){const M={p:[],uv:[]};fxBlade(M,[[-.10,.045,.012,FXC.edge,.8,0],[.04,.05,.012,FXC.core,.9,0],[.24,.001,.001,FXC.core,1,0]]);fxBlade(M,[[-.115,.001,.001,FXC.edge,.7,0],[-.115,.08,.016,FXC.edge,.7,0],[-.125,.08,.016,FXC.edge,.7,0],[-.125,.001,.001,FXC.edge,.7,0]]);
 fxBlade(M,[[-.125,.016,.016,FXC.teal,.7,0],[-.22,.02,.02,FXC.teal,.6,0]]);fxBlade(M,[[-.22,.012,.012,FXC.edge,.6,1],[-.45,.008,.008,FXC.teal,.3,1],[-.8,.001,.001,FXC.deep,0,1]]);return fxDone(M);}
// A slender light-greatsword falling point first: tip at z 0, blade to .95, guard, grip, and a streak above it (v 1). 48 triangles.
function fxSword(){const M={p:[],uv:[]};fxBlade(M,[[0,.001,.001,FXC.core,0,0],[.25,.06,.016,FXC.core,.1,0],[.95,.07,.016,FXC.edge,.4,0]],true);fxBlade(M,[[.95,.001,.001,FXC.edge,.4,0],[.95,.17,.02,FXC.edge,.4,0],[.99,.17,.02,FXC.edge,.4,0],[.99,.001,.001,FXC.edge,.4,0]],true);
 fxBlade(M,[[.99,.02,.02,FXC.teal,.45,0],[1.2,.025,.025,FXC.teal,.5,0]],true);fxBlade(M,[[1.2,.03,.012,FXC.edge,.5,1],[1.8,.02,.008,FXC.teal,.75,1],[2.6,.001,.001,FXC.deep,1,1]],true);return fxDone(M);}
// A blast: a low dome (v 0) under a flat shock ring (v 1), unit radius. 88 triangles.
function fxBlast(){const M={p:[],uv:[]},L=8,rings=[];for(let j=0;j<=2;j++){const e=j/3*Math.PI/2,r=Math.cos(e),z=Math.sin(e),ring=[];for(let i=0;i<L;i++){const a=i*Math.PI*2/L;ring.push(fxV(Math.cos(a)*r,Math.sin(a)*r,z,mix3(FXC.teal,FXC.core,j/2),j/2,0));}rings.push(ring);}
 for(let i=1;i<rings.length;i++){const a=rings[i-1],b=rings[i];for(let j=0;j<L;j++){const k=(j+1)%L;fxTri(M,a[j],a[k],b[k]);fxTri(M,a[j],b[k],b[j]);}}const top=fxV(0,0,1,FXC.core,1,0),last=rings[2];for(let j=0;j<L;j++)fxTri(M,last[j],last[(j+1)%L],top);
 const R=12,outer=[],inner=[];for(let i=0;i<=R;i++){const a=i*Math.PI*2/R;outer.push(fxV(Math.cos(a),Math.sin(a),.02,FXC.edge,i/R,1));inner.push(fxV(Math.cos(a)*.84,Math.sin(a)*.84,.02,FXC.core,i/R,1));}fxLoft(M,[inner,outer],false,true);return fxDone(M);}
// The spin's band of wind: a low, open, upright ribbon round the body over 300 degrees (u 1 at its head). 48 triangles.
function fxSwirl(){const M={p:[],uv:[]},N=12,lo=[],hi=[];for(let i=0;i<=N;i++){const u=i/N,a=-Math.PI*5/6+u*Math.PI*5/3,h=.08+.22*u;lo.push(fxV(Math.cos(a),Math.sin(a),-h,FXC.teal,u,1));hi.push(fxV(Math.cos(a)*1.04,Math.sin(a)*1.04,h,FXC.core,u,0));}fxLoft(M,[lo,hi],false,true);return fxDone(M);}
// The dash's wake: a flat ribbon on the ground along +x, narrow at its tail (u 0) and widest at its head, a bright centre line. 64 triangles.
function fxWake(){const M={p:[],uv:[]},N=8,rings=[];for(let i=0;i<=N;i++){const u=i/N,x=-.7+1.4*u,w=.30*Math.pow(u,.6)+.01;rings.push([fxV(x,-w,0,FXC.teal,u,1),fxV(x,0,.01,FXC.core,u,0),fxV(x,w,0,FXC.teal,u,1)]);}fxLoft(M,rings,false,true);return fxDone(M);}
// A thin flat ring on the ground (unit radius), two-sided: the pull's inward ripples and the rapier's charge glow. 64 triangles.
function fxRing(){const M={p:[],uv:[]},N=16,a=[],b=[];for(let i=0;i<=N;i++){const t=i*Math.PI*2/N;a.push(fxV(Math.cos(t)*.9,Math.sin(t)*.9,0,FXC.teal,i/N,1));b.push(fxV(Math.cos(t),Math.sin(t),0,FXC.core,i/N,0));}fxLoft(M,[a,b],false,true);return fxDone(M);}
export const MOONBEAM_HERO_GEAR=gripTurn(MOONBEAM_GEAR),MOONPHASE_HERO_GEAR=gripTurn(MOONPHASE_GEAR);
const FX_BUILT={crescent:fxCrescent(),beam:fxBeam(),auger:fxAuger(),dagger:fxDagger(),sword:fxSword(),blast:fxBlast(),swirl:fxSwirl(),wake:fxWake(),ring:fxRing()};
export const MOONBEAM_EFFECT_MODELS=Object.freeze(Object.fromEntries(Object.entries(FX_BUILT).map(([k,v])=>[k,v.mesh])));
export const MOONBEAM_EFFECT_UV=Object.freeze(Object.fromEntries(Object.entries(FX_BUILT).map(([k,v])=>[k,v.uv])));
export const MOONBEAM_EFFECT_TRIANGLES=1024;
// Each slot: kind, place (x, y, z), yaw about z, roll about its own forward axis, scale across, sx along, alpha, and its
// clock: t (0..1 of a flash's or effect's life) and age (seconds since a projectile left).
export const MOONBEAM_EFFECT_SLOTS=Object.freeze(Array.from({length:32},()=>({kind:'crescent',x:0,y:0,z:0,yaw:0,roll:0,scale:1,sx:1,alpha:1,t:0,age:1,flat:0})));
export const moonbeamEffectBudget=tier=>tier==='full'?1024:tier==='balanced'?640:320;
export const moonbeamEffectTriangles=kind=>(MOONBEAM_EFFECT_MODELS[kind]?.length||0)/27;
const ease=x=>1-(1-clamp(x))*(1-clamp(x));
// Runtime pools are consumed read-only. Work and slots remain capped even for malformed saves; `reserve` keeps triangles
// for the blade trail (writeMoonbeamTrail) inside the same tier budget.
const PLAN={n:0,tri:0,max:32,budget:0};
function put(kind,x,y,z){const P=PLAN;if(P.n>=P.max||!Number.isFinite(x+y+z))return null;const t=moonbeamEffectTriangles(kind);if(!t||P.tri+t>P.budget)return null;P.tri+=t;const S=MOONBEAM_EFFECT_SLOTS[P.n++];S.kind=kind;S.x=x;S.y=y;S.z=z;S.flat=0;S.yaw=0;S.roll=0;S.scale=1;S.sx=1;S.alpha=1;S.t=0;S.age=1;return S;}
export const moonbeamDaggersShown=game=>typeof game?.moonbeamRephraseOn==='function'?!!game.moonbeamRephraseOn():true; // the real Game always answers; a bare stub keeps the old drawing
export function moonbeamEffectPlan(game,reduce=false,tier='balanced',reserve=0){const K=game?.moonbeam;if(!K)return 0;PLAN.n=0;PLAN.tri=0;PLAN.max=reduce?12:32;PLAN.budget=moonbeamEffectBudget(tier)-Math.max(0,Number(reserve)||0);const pl=game.player,px=Number(pl?.x)+.5,py=Number(pl?.y)+.45,live=Number.isFinite(px+py),now=Number(game.lastUpdateNow)||0;
 // The dash and the light step: a tapering wake from where it began to where he is, and (Moonbeam's dash) the wave that follows close behind him.
 const a=K.action;if((a?.mode==='dash'||a?.mode==='step')&&live&&Number.isFinite(a.startX+a.startY)){const great=a.form==='great',W=FX.wake,len=Math.hypot(px-a.startX,py-a.startY),yaw=Math.atan2(py-a.startY,px-a.startX),S=len>.05?put('wake',(px+a.startX)/2,(py+a.startY)/2,.04):null;
  if(S){S.yaw=yaw;S.sx=Math.max(.1,Math.min(5,len/1.4));S.scale=great?W.great:W.rapier;S.alpha=W.alpha*(great?1:.8);}
  if(great&&a.mode==='dash'&&len>.3){const F=put('crescent',px-Math.cos(yaw)*W.follow,py-Math.sin(yaw)*W.follow,.6);if(F){F.yaw=yaw;F.scale=W.followScale;F.sx=W.followScale;F.alpha=W.followAlpha;}}}
 // A held charge: Moonbeam's pull draws rings inward from the pull's reach; the rapier gathers a glow at its feet, and its
 // counter stance (which also pulls) draws fainter rings. Reduced motion keeps still rings.
 const h=K.hold;if(h?.a&&live){const T=h.a.times||{},el=Number(h.elapsed)-(Number(T.grace)||0),c=clamp(el/(Number(T.full)||1)),great=h.a.form==='great',P=FX.pull,pull=great?(el>=(Number(T.medium)||Infinity)?1:el>=(Number(T.light)||Infinity)?P.early:0):h.stance?.6:0;
  if(pull>0){const R=Math.min(P.reach,Number(MOONBEAM.stance?.radius)||3.5);for(let i=0;i<(reduce?1:P.rings);i++){const f=reduce?.4:((el/P.period)+i/P.rings)%1,S=put('ring',px,py,.03);if(!S)break;S.scale=Math.max(P.inner,R*(1-f));S.alpha=pull*P.alpha*(.3+.7*f);S.yaw=f*2;}}
  if(!great&&el>0){const S=put('ring',px,py,.02);if(S){S.scale=.35+.25*c;S.alpha=P.glow*(.4+.6*c);}}}
 // Flashes (fixed pool of twelve): blasts bloom and collapse, the counter's lance, the spin's wind, a sword's landing.
 if(Array.isArray(K.flashes))for(let i=0;i<Math.min(K.flashes.length,12);i++){const f=K.flashes[i];if(!f?.on||!Number.isFinite(f.x+f.y))continue;const t=1-clamp((Number(f.life)||0)/.3),yaw=Math.atan2(f.dy||0,f.dx||1),r=Math.max(.2,Math.min(20,Number(f.radius)||1));
  if(f.kind==='burst'){const d=Math.hypot(f.dx||0,f.dy||0),lead=live&&d>0&&Math.hypot(f.x-px,f.y-py)<.3?FX.blast.lead/d:0,S=put('blast',f.x+(f.dx||0)*lead,f.y+(f.dy||0)*lead,.03);if(S){S.scale=Math.min(4,r)*FX.blast.share;S.t=t;}}
  else if(f.kind==='counter-beam'){const S=put('beam',f.x,f.y,FX.beam.z);if(S){S.flat=1;S.yaw=yaw;S.sx=Math.max(.2,Math.min(16,r/.6));S.t=t;}const B=put('blast',f.x,f.y,.9);if(B){B.scale=.55;B.t=Math.min(1,t*1.6);}}
  else if(f.kind==='spin'){const S=put('swirl',f.x,f.y,FX.swirl.z);if(S){S.scale=Math.min(4,r)*FX.swirl.share;S.yaw=yaw+(reduce?0:t*FX.swirl.turn);S.t=t;}}
  else if(f.kind==='sword'){const B=put('blast',f.x,f.y,.02);if(B){B.scale=Math.min(2,r);B.t=t;}const S=put('sword',f.x,f.y,FX.sword.ground);if(S){S.yaw=yaw;S.alpha=1-t;S.t=t;}}}
 // Projectiles (fixed pool of 48): crescents and crossed cuts, the auger, thrown daggers and falling swords.
 if(Array.isArray(K.shots))for(let i=0;i<Math.min(K.shots.length,48);i++){const q=K.shots[i];if(!q?.on||!Number.isFinite(q.x+q.y))continue;const waiting=Number(q.wait)>0;if(waiting&&q.kind!=='sword')continue;const yaw=Math.atan2(q.dy||0,q.dx||1),age=Number.isFinite(q.age)?q.age:FX.wave.grow*2,ret=!!q.returning;
  if(q.kind==='wave'||q.kind==='cross'){const W=FX.wave,vertical=q.kind==='cross'&&q.plane==='vertical',gone=Math.max(0,age*(Number(q.speed)||7)),settle=ret?0:1-ease(gone/W.settle),fade=Number.isFinite(q.left)?clamp(q.left/(Math.max(.5,(Number(MOONBEAM.great?.waveRange)||7)*W.fade))):1,
   S=put('crescent',q.x+Math.cos(yaw)*W.lead*settle,q.y+Math.sin(yaw)*W.lead*settle,vertical?.9+W.liftVertical*settle:.75+W.lift*settle);if(!S)continue;S.flat=1;S.yaw=yaw;S.roll=vertical?Math.PI/2:0;S.age=age;S.scale=(q.kind==='cross'?1:Math.max(.35,Math.min(4,(Number(q.width)||1)*W.size)))*(.55+.45*ease(age/W.grow));S.sx=q.kind==='cross'?1:S.scale;S.alpha=(ret?W.ghost:W.alpha)*(.25+.75*fade);}
  else if(q.kind==='auger'){const S=put('auger',q.x,q.y,.75);if(!S)continue;S.yaw=yaw;S.scale=FX.auger.scale;S.roll=reduce?0:age*FX.auger.spin;S.age=age;S.alpha=ret?.5:.85;}
  else if(q.kind==='dagger'){const S=put('dagger',q.x,q.y,.9);if(!S)continue;S.yaw=yaw;S.alpha=ret?.5:.9;S.age=age;}
  else if(q.kind==='sword'){const w=Math.max(0,Number(q.wait)||0),S=put('sword',q.x,q.y,Math.min(FX.sword.top,.05+FX.sword.drop*w*w));if(!S)continue;S.yaw=yaw;S.alpha=.9;S.t=0;}}
 // Banked daggers circle overhead (still in reduced motion), only while Guiding Moonlight is on: the Moon Phase equipped and
 // the passive set. The count is kept in the save (a resource, as the gauge is) but nothing is drawn once either comes off.
 const bank=moonbeamDaggersShown(game)?Math.max(0,Math.min(3,Number(game.save?.moonbeam?.daggers)||0)):0;if(live)for(let i=0;i<bank;i++){const D=FX.dagger,ang=i*Math.PI*2/3+(reduce?0:now/1000*D.turn),S=put('dagger',px+Math.cos(ang)*D.orbit,py+Math.sin(ang)*D.orbit,D.z);if(!S)break;S.yaw=ang;S.scale=.8;S.sx=.8;S.alpha=.7;}
 // The transformation: a ring spreading over the ground and a crescent moon rising overhead (a flat halo, so it reads from
 // every camera; a dome here hid the Wayfarer).
 const v=pl?.attackVisual;if(live&&v?.weaponKind==='moonbeam'&&v.moonbeamMove==='transform'&&now<(Number(pl.attackUntil)||0)){const p=clamp(1-((Number(pl.attackUntil)||0)-now)/(Number(v.durationMs)||700)),B=put('ring',px,py,.05);if(B){B.scale=.3+FX.transform.ring*ease(p);B.yaw=p*2;B.alpha=.9*(1-p);}const S=put('crescent',px,py,1.1+FX.transform.rise*ease(p));if(S){S.yaw=Math.atan2(v.aim?.y||0,v.aim?.x||1);S.age=p*.7;S.scale=.7;S.sx=.7;S.alpha=.9*(1-p*p);}}
 return PLAN.n;}
// Per-vertex animation of one slot: alpha (and for blasts and beams a radial scale) from the slot's clock and the vertex's (u, v).
function fxAnim(S,u,v,out){let a=1,rs=1,zs=1;const t=clamp(S.t);
 switch(S.kind){
  case'crescent':{const g=ease((Number(S.age)||0)/FX.wave.grow),open=Math.abs(2*u-1);a=open<=g*1.02?1:Math.max(0,1-(open-g)/.15);a*=v===0?1:v===.5?.95:.72;break;}
  case'beam':{const r=ease(t/FX.beam.reveal),open=Math.abs(2*u-1);a=(open<=r?1:0)*Math.pow(1-t,.7);if(v===1){rs=1+(FX.beam.sheath-1)*(t<FX.beam.bloom?t/FX.beam.bloom:1-(t-FX.beam.bloom)/(1-FX.beam.bloom));a*=.75;}break;}
  case'blast':{if(v===1){rs=.25+(FX.blast.ring-.25)*ease(t);zs=1;a=Math.pow(1-t,1.2);}else{const k=t<FX.blast.peak?ease(t/FX.blast.peak):1-ease((t-FX.blast.peak)/(1-FX.blast.peak));rs=.05+FX.blast.dome*k;zs=rs;a=t<FX.blast.solid?1:Math.pow(1-(t-FX.blast.solid)/(1-FX.blast.solid),2);}break;}
  case'swirl':{const head=.3+.7*ease(t/.4);a=(u<=head?.35+.65*u/head:0)*(1-t);break;}
  case'auger':a=.35+.65*u;break;
  case'dagger':a=v===1?u:1;break;
  case'sword':a=v===1?(1-u)*1.2:1;break;
  case'wake':a=(.15+.85*u)*(v===1?.6:1);break;
 }out[0]=Math.max(0,Math.min(1,a));out[1]=rs;out[2]=zs;}
const ANIM=new Float64Array(3);
export function writeMoonbeamEffectSlot(out,offset,end,S){
 const m=MOONBEAM_EFFECT_MODELS[S.kind],uv=MOONBEAM_EFFECT_UV[S.kind],roll=Number(S.roll)||0;
 if(!m||!uv||!Number.isSafeInteger(offset)||offset<0||offset+m.length/9*10>Math.min(end,out.length)||!Number.isFinite(S.x+S.y+S.z+S.yaw+S.sx+S.scale+S.alpha+roll)||S.scale<=0||S.sx<=0)return offset;
 const c=Math.cos(S.yaw),s=Math.sin(S.yaw),cr=Math.cos(roll),sr=Math.sin(roll),alpha=clamp(S.alpha),radial=S.kind==='blast';
 for(let i=0,j=0;i<m.length;i+=9,j+=2){
  fxAnim(S,uv[j],uv[j+1],ANIM);const rs=ANIM[1],zs=ANIM[2];
  // Blasts scale out in the ground plane (and the dome up); beams thicken their sheath; others keep their shape.
  const sx=radial?rs:1,sy=rs,sz=radial?zs:rs;
  const x=m[i]*S.sx*sx,ly=m[i+1]*S.scale*sy,lz=m[i+2]*S.scale*sz,y=ly*cr-lz*sr,z=ly*sr+lz*cr;
  out[offset++]=S.x+x*c-y*s;out[offset++]=S.y+x*s+y*c;out[offset++]=S.z+z;
  const nx=m[i+3]/(S.sx*sx),ny=m[i+4]/(S.scale*sy),nz=(m[i+3]===0&&m[i+4]===0&&m[i+5]===0?1:m[i+5])/(S.scale*(sz||1e-3)),ry=ny*cr-nz*sr,rz=ny*sr+nz*cr,l=Math.hypot(nx,ry,rz)||1;
  out[offset++]=(nx*c-ry*s)/l;out[offset++]=(nx*s+ry*c)/l;out[offset++]=rz/l;out[offset++]=m[i+6];out[offset++]=m[i+7];out[offset++]=m[i+8];out[offset++]=2+alpha*ANIM[0];
 }return offset;
}
// The blade's trail in Close View: a fixed ring of recent blade samples (base and tip, world space) drawn as a two-sided
// ribbon that fades with age, so every cut leaves the arc the blade really swept. Imported hero only; no allocation after
// createMoonbeamTrail. Strikes only: never the carry, the charge, the guard or the transformation.
// Close View stands actors at (x + .5, y + .82) while the rules' centre is (x + .5, y + .45): effects planned at rule positions
// move this far in y there so they sit on the Wayfarer and on the foes they hit (the blade trail is already in world space).
export const MOONBEAM_CLOSE_VIEW_DY=.37;
export const MOONBEAM_TRAIL_TRIANGLES=(FX.trail.samples-1)*4;
const TRAIL_MOVES=Object.freeze(['slash1','slash2','thrust','normal','light','medium','full','counter','auger']);
// `cut` marks a sample that starts a new strand (no ribbon joins it to the one before: the light step's cuts are separate
// strokes, 2026-12-12); `gap` that the trail was idle since the last sample.
export function createMoonbeamTrail(){return{n:0,head:0,at:new Float64Array(FX.trail.samples),p:new Float64Array(FX.trail.samples*6),cut:new Uint8Array(FX.trail.samples),gap:true,ms:FX.trail.ms.base,last:-1};}
// Whether a pose frame of this move should lay trail. A Close View cut (the taps and the light step) lays it exactly while its
// blade strikes and follows through (`cutPhase`, the hero's applyMoonbeamCut phase: 2026-12-12, the old share of the record
// drew the light step's turn between its cuts and missed Moonbeam's level cut); the keyed moves from late windup through
// the follow-through after contact.
export function moonbeamTrailActive(move,phase,contact,cutPhase=''){move=ALIAS[move]||move;if(!TRAIL_MOVES.includes(move))return false;
 if(cutPhase&&moonbeamCloseCut(move))return cutPhase==='active'||cutPhase==='follow';const p=clamp(phase),c=Number.isFinite(contact)?Math.max(0,Math.min(.85,contact)):.3;return move==='full'||(c<=0?p<.85:p>=c*.55&&p<=c+(1-c)*.5);}
export function recordMoonbeamTrail(T,now,socket,empowered,active){
 if(!T)return;if(!active||!socket||!Number.isFinite(now)){if(T.n&&now-T.at[(T.head+FX.trail.samples-1)%FX.trail.samples]>T.ms)T.n=0;if(now!==T.last)T.gap=true;return;}
 const ax=Math.hypot(socket[0],socket[1],socket[2]);if(!(ax>1e-6))return;const tip=(.79-(empowered?C.phaseTip:C.tip))*.82,base=(.79-(C.base+((empowered?C.phaseTip:C.tip)-C.base)*FX.trail.from))*.82;
 if(now===T.last)return;T.last=now;T.ms=empowered?FX.trail.ms.empowered:FX.trail.ms.base;const N=FX.trail.samples,o=T.head*6;T.at[T.head]=now;if(T.cut){T.cut[T.head]=T.gap?1:0;T.gap=false;}
 for(let k=0;k<3;k++){T.p[o+k]=socket[12+k]+socket[k]/ax*base;T.p[o+3+k]=socket[12+k]+socket[k]/ax*tip;}T.head=(T.head+1)%N;T.n=Math.min(N,T.n+1);}
export function writeMoonbeamTrail(out,offset,end,T,now,reduce=false){
 if(!T||T.n<2||!Number.isSafeInteger(offset)||offset<0)return offset;const N=FX.trail.samples,cap=Math.min(end,out.length);let prev=-1;
 for(let k=T.n-1;k>=0;k--){const idx=(T.head-1-k+N*2)%N,age=now-T.at[idx];if(!(age>=0&&age<=T.ms)){prev=-1;continue;}
  if(prev>=0&&!T.cut?.[idx]){if(offset+12*10>cap)return offset;const a=prev*6,b=idx*6;let ok=true;for(let k=0;k<6;k++)if(!Number.isFinite(T.p[a+k]+T.p[b+k]))ok=false;if(!ok)return offset;
   const fa=Math.pow(1-clamp((now-T.at[prev])/T.ms),1.5)*FX.trail.alpha*(reduce?.6:1),fb=Math.pow(1-clamp(age/T.ms),1.5)*FX.trail.alpha*(reduce?.6:1);
   offset=trailQuad(out,offset,T.p,a,b,fa,fb);}prev=idx;}
 return offset;}
// Corners of one ribbon quad: (sample, side) with side 0 the base and 1 the tip; both faces, the tip edge bright.
const TRAIL_CORNERS=Object.freeze([0,0,0,1,1,1,0,0,1,1,1,0, 0,0,1,1,0,1,0,0,1,0,1,1]);
function trailQuad(out,o,P,a,b,fa,fb){const ux=P[a+3]-P[a],uy=P[a+4]-P[a+1],uz=P[a+5]-P[a+2],vx=P[b]-P[a],vy=P[b+1]-P[a+1],vz=P[b+2]-P[a+2];let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;const l=Math.hypot(nx,ny,nz)||1;nx/=l;ny/=l;nz/=l;
 for(let i=0;i<24;i+=2){const s=TRAIL_CORNERS[i],tip=TRAIL_CORNERS[i+1],at=(s?b:a)+tip*3,sg=i<12?1:-1,col=tip?FXC.core:FXC.teal,al=(s?fb:fa)*(tip?1:.12);
  out[o++]=P[at];out[o++]=P[at+1];out[o++]=P[at+2];out[o++]=nx*sg;out[o++]=ny*sg;out[o++]=nz*sg;out[o++]=col[0];out[o++]=col[1];out[o++]=col[2];out[o++]=2+al;}
 return o;}
const POSE={},PT={x:0,y:0};
// Standard View's drawn Moon Phase follows the form (Tim, r1212): while an attack's presentation runs it shows the form that
// attack was made with (so the last Moonbeam swing keeps its blade until it ends, and the transformation shows Moonbeam from
// the moment the form changes); otherwise Moonbeam while uses remain, else the rapier. Awakening and reduced motion do not
// change it. Returns the visual record and its phase too, so the caller draws the pose without recomputing.
const STD_FORM={empowered:false,record:null,phase:0,reach:0};
export function moonbeamStandardForm(g,now){const p=g?.player,v=p?.attackVisual,end=Math.max(Number(p?.attackUntil)||0,Number(p?.actionVisualUntil)||0),active=v?.weaponKind==='moonbeam'&&now<end;
 STD_FORM.empowered=active?v.moonbeamForm==='empowered':moonbeamEmpowered(g);STD_FORM.record=active?v:null;STD_FORM.phase=active?Math.max(0,Math.min(1,1-(end-now)/(Number(v.durationMs)||1))):0;
 // A tap's swing is drawn at its real reach (the rules' moonbeamReach: reach stats, Spellblade, the gourd's Pierce rule).
 const base=STD_FORM.empowered?MOONBEAM.great.reach:v?.moonbeamMove==='light'?MOONBEAM.light.reach:MOONBEAM.tap.reach,r=active&&STD_TAP[v.moonbeamMove]?Number(typeof g?.moonbeamReach==='function'?g.moonbeamReach(base):base):0;STD_FORM.reach=Number.isFinite(r)&&r>0?Math.min(40,r):0;return STD_FORM;}
// Standard View's tap swing (Tim, 2026-12-11: "the rapier kind of swings a little bit jiggly... no weight to his swing... it's not
// showing the crescent of the damage like the rest of the weapons... it can be swung around the body, similar to the Verge
// Cleaver"). The taps were drawn by the Close View pose's yaw channel, a spline through four keys that swings out, back across
// and home again inside 280 ms with a blade pivoting at the hand: a wobble. A tap is now one weighted cut around the body on the
// shared swing sampler (melee-swing.ts sampleSwing: cock in the wind-up, a whip of a strike, overshoot and settle) and drawn with
// the shared sweep (drawSwingSweep: the wind-up wedge, then the crescent over the hit area), in Moon Phase colours. The arc is
// the hit's own (MOONBEAM.tap.arc, or great.arc, either side of the aim), from the hand's side (the left: the aim's left first,
// as the Cleaver's forehand); the blade runs from `hilt` out to the reach; the strike starts at the tap's contact, so hit
// timing and areas are the rules' (moonbeam.ts tap). The first cut runs from the aim's left to its right, the second back, and the
// third is a jab of the blade straight out along the aim in both forms: the rapier's thrust line (`lane`: the hit's full width),
// and Moonbeam's, whose blow is still its wide cut, so its whole cone is lit as the jab lands (`cone`, its peak alpha).
// Presentation numbers only: `activeMs` the strike, `holdShare` of the wind-up held at full cock, `followShare` of what is left
// after the strike drawn as follow-through (the rest is recovery), `cock`/`overshoot` degrees past the arc's ends.
export const MOONBEAM_STD_SWING=Object.freeze({hilt:.3,holdShare:.25,followShare:.55,draw:.55,
 activeMs:Object.freeze({base:70,empowered:90}),cock:Object.freeze({base:25,empowered:35}),overshoot:Object.freeze({base:20,empowered:28}),
 cone:.3,cutLead:45,cutActiveMs:40,
 look:Object.freeze({wedge:'#73fff3',cue:'#d8fffb',glow:'rgba(41,213,206,1)',edge:'#d8fffb',blade:null,shaft:null,head:'#f1ffff',lane:2*MOONBEAM.tap.thrustWidth}),
 flurry:Object.freeze({wedge:'#73fff3',cue:'#d8fffb',glow:'rgba(41,213,206,1)',edge:'#d8fffb',blade:null,shaft:null,head:'#f1ffff',lane:2*MOONBEAM.tap.width,laneFromHilt:true})});
// The light charge's cuts (the same pattern, as the step carries her): the rapier's flurry is three jabs along the step, its lane
// the flurry's hit width; Moonbeam's crossed cuts are a jab (the overhead cut, seen from above) then a level cut across the aim.
// Each cut winds up `cutLead` ms before it lands and strikes over `cutActiveMs`; the blade stays out between cuts.
const STD_TAP=Object.freeze({slash1:1,slash2:2,thrust:3,light:4}),DEG=Math.PI/180;
// The swing step of a tap visual (melee-swing.ts step fields), or null for any other move. Writes into `out`.
export function moonbeamSwingStep(move,empowered,durationMs,contactMs,out={},elapsedMs=0){const n=STD_TAP[move];if(!n)return null;const W=MOONBEAM_STD_SWING,f=empowered?'empowered':'base',D=Math.max(80,Number(durationMs)||0),c=Math.max(0,Math.min(D*.6,Number(contactMs)||0)),half=(empowered?MOONBEAM.great.arc:MOONBEAM.tap.arc)/2,side=n===2?-1:1;
 out.cut=0;out.lane=0;if(n===4){const gap=(empowered?MOONBEAM.great.crossGap:MOONBEAM.light.gap)*1000,last=empowered?1:MOONBEAM.light.shares.length-1,e=Number(elapsedMs)||0;let i=0;while(i<last&&e>=c+(i+1)*gap-W.cutLead)i++;
  const at=c+i*gap,h=MOONBEAM.tap.arc/2;out.cut=i;out.thrust=!empowered||i===0;out.cone=0;out.draw=W.draw;out.lane=empowered?0:1;out.from=out.thrust?0:-h;out.to=out.thrust?0:h;out.cock=out.thrust?0:-W.cock[f];out.overshoot=out.thrust?0:W.overshoot[f];
  out.windupMs=at;out.holdMs=Math.min(at,W.cutLead*.3);out.activeMs=Math.min(W.cutActiveMs,Math.max(1,D-at));out.followEndMs=i<last?at+gap-W.cutLead:at+out.activeMs+(D-at-out.activeMs)*W.followShare;out.chainMs=null;out.recoveryMs=D;return out;}
 out.thrust=n===3;out.cone=empowered&&n===3?half:0;out.draw=W.draw;out.from=out.thrust?0:-side*half;out.to=out.thrust?0:side*half;out.cock=out.thrust?0:-side*W.cock[f];out.overshoot=out.thrust?0:side*W.overshoot[f];
 out.windupMs=c;out.holdMs=c*W.holdShare;out.activeMs=Math.min(W.activeMs[f],(D-c)*.4);const ae=c+out.activeMs;out.followEndMs=ae+(D-ae)*W.followShare;out.chainMs=null;out.recoveryMs=D;return out;}
// The tap's swing now, shaped as melee-swing.ts swingIndicator's record (so drawSwingSweep draws it), at canvas point (cx, cy);
// `reach` in tiles. Null when the visual is not a tap. No allocation after the first call.
const SW_ST={},SW_Q={};
export function moonbeamSwingIndicator(record,phase,empowered,reach,cx,cy,out=SW_Q){const st=moonbeamSwingStep(record?.moonbeamMove,empowered,record?.durationMs,record?.moonbeamContactMs,out===SW_Q?SW_ST:(out.stepRecord||(out.stepRecord={})),clamp(phase)*Math.max(80,Number(record?.durationMs)||0));
 const ax=Number(record?.aim?.x),ay=Number(record?.aim?.y);if(!st||!Number.isFinite(ax+ay)||Math.hypot(ax,ay)<1e-6||!(reach>0))return null;
 const e=clamp(phase)*st.recoveryMs,T=swingTimes(st,1,out.times||(out.times={}),0),q=sampleSwing(st,e,1,out.sample||(out.sample={}),T),aim=Math.atan2(ay,ax);
 out.x=cx;out.y=cy;out.aim=aim;out.angle=aim+q.angle*DEG;out.relAngle=q.angle*DEG;out.relFrom=st.from*DEG;out.relTo=st.to*DEG;out.relCocked=(st.from+st.cock)*DEG;
 out.relTrail=q.phase==='active'?damageAngle(st,e,T)*DEG:null;out.trail=out.relTrail==null?null:aim+out.relTrail;out.phase=q.phase;out.weight=q.weight;out.windup=clamp(e/Math.max(1,T.windEnd));
 out.tip=reach;out.hilt=MOONBEAM_STD_SWING.hilt;out.side=0;out.pair=false;out.weapon='moon-phase';out.thrust=st.thrust;out.reach=q.reach;out.draw=st.thrust?st.draw:1;out.elapsedMs=e;out.activeEnd=T.activeEnd;out.windEnd=T.windEnd;out.cone=st.cone*DEG;out.step=STD_TAP[record.moonbeamMove];out.lane=st.lane;
 if(st.cut>0&&(q.phase==='windup'||q.phase==='hold'))out.weight=1; // a later cut of the light charge: the blade is already out
 return out;}
// The drawn blade along +x from the guard at the origin; `len` stretches the blade (not the hilt) along it.
function paintMoonbeamBlade(ctx,s,empowered,len=1){ctx.lineWidth=Math.max(1,s*.025);ctx.strokeStyle='#d9b45c';ctx.beginPath();ctx.moveTo(0,-s*.13);ctx.lineTo(0,s*.13);ctx.moveTo(-s*.15,0);ctx.lineTo(s*.06,0);ctx.stroke();ctx.save();try{ctx.scale(Math.max(.2,len),1);if(empowered){ctx.fillStyle='#29d5ce';ctx.beginPath();ctx.moveTo(s*.06,0);ctx.lineTo(s*.46,s*.13);ctx.lineTo(s*.52,s*.19);ctx.lineTo(s*1.25,0);ctx.closePath();ctx.fill();ctx.strokeStyle='#101a22';ctx.lineWidth=s*.12;ctx.beginPath();ctx.moveTo(s*.06,0);ctx.lineTo(s,0);ctx.stroke();ctx.strokeStyle='#f1ffff';ctx.lineWidth=Math.max(1,s*.018);for(let i=0;i<4;i++){const z=(.23+i*.20)*s;ctx.beginPath();ctx.moveTo(z,s*.055);ctx.lineTo(z+s*.07,s*.13);ctx.lineTo(z,s*.19);ctx.stroke();}}else{ctx.strokeStyle='#cceef0';ctx.beginPath();ctx.moveTo(s*.03,0);ctx.lineTo(s*.9,0);ctx.stroke();}}finally{ctx.restore();}}
const BLADE_LEN={base:.9,empowered:1.25};
// `reach` (tiles, moonbeamStandardForm) draws a tap as its weighted swing around the body: the carry blends into the cut over the
// wind-up and back out over the recovery, so nothing snaps. Without it (icons, the shrine, other moves) the pose draws as before.
export function drawMoonbeamHeld(ctx,cx,cy,s,facing,empowered=false,record=null,phase=0,reach=0){const sw=record&&reach>0?moonbeamSwingIndicator(record,phase,empowered,reach,cx,cy):null,P=sampleMoonbeamPose(sw?undefined:record?.moonbeamMove,empowered?'empowered':'base',record&&!sw?phase:0,record?.moonbeamContactMs/(record?.durationMs||1),POSE),hand=facing==='up'?-1:facing==='down'?1:facing==='right'?-1:1;let x=cx+hand*(.22+.03*P.carry)*s,y=cy+(.18-.32*P.carry)*s;const aim=record&&!sw&&record.aim?Math.atan2(record.aim.y,record.aim.x):-Math.PI/2+.27*hand,a0=record&&!sw?aim-P.yaw:aim,carryAim=facing==='right'?-2.65:facing==='left'?-.49:facing==='up'?-2.15:-.95;let a=a0+Math.atan2(Math.sin(carryAim-a0),Math.cos(carryAim-a0))*P.carry,len=1;
 if(sw){drawSwingSweep(ctx,sw,v=>v,v=>v,s,sw.lane?MOONBEAM_STD_SWING.flurry:MOONBEAM_STD_SWING.look);
  if(sw.cone>0&&sw.elapsedMs>=sw.windEnd){const f=1-clamp((sw.elapsedMs-sw.windEnd)/Math.max(1,sw.activeEnd+180-sw.windEnd));if(f>0){ctx.save();try{ctx.globalAlpha=MOONBEAM_STD_SWING.cone*f;ctx.fillStyle=MOONBEAM_STD_SWING.look.glow;ctx.beginPath();ctx.moveTo(cx,cy);ctx.arc(cx,cy,sw.tip*s,sw.aim-sw.cone,sw.aim+sw.cone);ctx.closePath();ctx.fill();ctx.globalAlpha=.9*f;ctx.strokeStyle=MOONBEAM_STD_SWING.look.edge;ctx.lineWidth=Math.max(2,s*.08);ctx.beginPath();ctx.arc(cx,cy,sw.tip*s*.94,sw.aim-sw.cone,sw.aim+sw.cone);ctx.stroke();}finally{ctx.restore();}}}const w=smooth(sw.weight),R=sw.tip*s,H=sw.hilt*s,L=Math.max(s*.4,R-H),ang=sw.thrust?sw.aim:sw.angle,r=sw.thrust?R*sw.reach-L:H;
  x+=(cx+Math.cos(ang)*r-x)*w;y+=(cy+Math.sin(ang)*r-y)*w;a+=Math.atan2(Math.sin(ang-a),Math.cos(ang-a))*w;len=1+(L/(s*BLADE_LEN[empowered?'empowered':'base'])-1)*w;}
 ctx.save();try{ctx.translate(x,y);ctx.rotate(a);paintMoonbeamBlade(ctx,s,empowered,len);}finally{ctx.restore();}}
// Standard View: the same slots drawn flat with the canvas, shaped like their Close View forms (a filled lunar crescent, a
// tapered lance, a ring that blooms out round a collapsing disc, a tapering wake, falling swords on their streaks).
export function drawMoonbeamEffects(ctx,game,toScreen,s,capture=null){if(capture)return;const reduce=!!(game.presentation?.reduceMotion||game.presentation?.safeMode),n=moonbeamEffectPlan(game,reduce,game.presentation?.quality||'balanced');ctx.save();try{for(let i=0;i<n;i++){const q=MOONBEAM_EFFECT_SLOTS[i],t=clamp(q.t);PT.x=q.x;PT.y=q.y;const a=toScreen(PT);ctx.save();ctx.translate(a[0],a[1]-(q.flat?0:q.z)*s*.5);ctx.rotate(q.yaw);ctx.globalAlpha=clamp(q.alpha);ctx.fillStyle='#73fff3';ctx.strokeStyle='#d8fffb';ctx.lineWidth=Math.max(1,s*.035);ctx.beginPath();
 if(q.kind==='crescent'){const r=s*q.scale*.62,g=ease((Number(q.age)||0)/FX.wave.grow),A=1.3*g,fl=q.roll?.35:1;ctx.scale(fl,1);ctx.arc(0,0,r,-A,A);ctx.ellipse(-r*.3,0,r*.82,r*.9,0,A,-A,true);ctx.closePath();ctx.fill();ctx.beginPath();ctx.arc(0,0,r,-A,A);ctx.stroke();}
 else if(q.kind==='beam'){const L=s*q.sx*.6*ease(t/FX.beam.reveal),w=s*.09*(1+(FX.beam.sheath-1)*(t<FX.beam.bloom?t/FX.beam.bloom:1-t))*(1-t*.5);ctx.globalAlpha*=Math.pow(1-t,.7);ctx.moveTo(-L,0);ctx.quadraticCurveTo(0,-w,L,0);ctx.quadraticCurveTo(0,w,-L,0);ctx.fill();ctx.beginPath();ctx.moveTo(-L,0);ctx.lineTo(L,0);ctx.stroke();}
 else if(q.kind==='blast'){const ring=s*q.scale*(.25+(FX.blast.ring-.25)*ease(t)),k=t<FX.blast.peak?ease(t/FX.blast.peak):1-ease((t-FX.blast.peak)/(1-FX.blast.peak)),dome=s*q.scale*(.05+FX.blast.dome*k);ctx.globalAlpha*=.6*(1-t);ctx.ellipse(0,0,dome,dome*.55,0,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.globalAlpha=clamp(q.alpha)*Math.pow(1-t,1.2);ctx.ellipse(0,0,ring,ring*.55,0,0,Math.PI*2);ctx.stroke();}
 else if(q.kind==='swirl'){const r=s*q.scale,head=.3+.7*ease(t/.4);ctx.globalAlpha*=1-t;ctx.ellipse(0,0,r,r*.55,0,-Math.PI*5/6,-Math.PI*5/6+Math.PI*5/3*head);ctx.stroke();}
 else if(q.kind==='auger'){for(let k=0;k<=12;k++){const x=k*s*.09,y=Math.sin(k*1.5+(Number(q.roll)||0))*s*.16;k?ctx.lineTo(x,y):ctx.moveTo(x,y);}ctx.stroke();ctx.beginPath();for(let k=0;k<=12;k++){const x=k*s*.09,y=-Math.sin(k*1.5+(Number(q.roll)||0))*s*.16;k?ctx.lineTo(x,y):ctx.moveTo(x,y);}ctx.stroke();}
 else if(q.kind==='wake'){const L=s*q.sx*.7,w=s*.3*q.scale;ctx.globalAlpha*=.7;ctx.moveTo(-L,0);ctx.lineTo(L,-w);ctx.lineTo(L,w);ctx.closePath();ctx.fill();}
 else if(q.kind==='ring'){const r=s*q.scale;ctx.ellipse(0,0,r,r*.55,0,0,Math.PI*2);ctx.stroke();}
 else if(q.kind==='sword'){ctx.rotate(-q.yaw);ctx.strokeStyle='#f1ffff';ctx.moveTo(0,0);ctx.lineTo(0,-s*.55);ctx.moveTo(-s*.09,-s*.5);ctx.lineTo(s*.09,-s*.5);ctx.stroke();ctx.beginPath();ctx.globalAlpha*=.4;ctx.moveTo(0,-s*.6);ctx.lineTo(0,-s*1.3);ctx.stroke();}
 else{ctx.strokeStyle='#f1ffff';ctx.moveTo(-s*.14,0);ctx.lineTo(s*.12,0);ctx.stroke();ctx.beginPath();ctx.globalAlpha*=.4;ctx.moveTo(-s*.14,0);ctx.lineTo(-s*.4,0);ctx.stroke();}
 ctx.restore();}}finally{ctx.restore();}}

// Inventory/forge icon: same authored silhouette, isolated from canvas state.
export function drawMoonbeamIcon(ctx,cx,cy,size,empowered=false){ctx.save();try{ctx.translate(cx,cy);ctx.rotate(.25);drawMoonbeamHeld(ctx,0,size*.22,size*.68,'up',empowered);}finally{ctx.restore();}}
export function drawMoonbeamShrine(ctx,o,s,now=0){const x=(o.x+.5)*s,y=(o.y+.65)*s;ctx.save();try{ctx.fillStyle='#182b35';ctx.beginPath();ctx.ellipse(x,y,s*.38,s*.17,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#526e77';ctx.fillRect(x-s*.15,y-s*.45,s*.3,s*.42);ctx.strokeStyle='#8cfff4';ctx.lineWidth=Math.max(1,s*.025);ctx.beginPath();ctx.arc(x,y-s*.66,s*.2,.3,Math.PI*1.8);ctx.stroke();drawMoonbeamIcon(ctx,x,y-s*.65,s*.8,false);}finally{ctx.restore();}}

// Rare shrine prop shares the existing six-prop reservation. Original stone plinth, pale rapier, teal crescent.
export const MOONBEAM_SHRINE_MODEL=(()=>{const parts=[block(0,0,.10,.30,.27,.10,0x263f49),block(0,0,.35,.15,.15,.18,0x526e77)];for(const p of MOONBEAM_GEAR){const m=p.mesh.slice();for(let i=0;i<m.length;i+=9){m[i]=(m[i]-.17)*.60;m[i+1]=(m[i+1]+.25)*.60;m[i+2]=.15+m[i+2]*.60;}parts.push({mesh:m,px:0,pz:0,swing:0});}const arc=[];for(let i=0;i<=8;i++){const a=.3+i*5.1/8;arc.push([.04,Math.cos(a)*.28,1.12+Math.sin(a)*.28,.022]);}parts.push(tube(arc,C.teal));return Object.freeze(parts);})();
export const MOONBEAM_NATIVE_GEAR_TRIANGLES=96;
