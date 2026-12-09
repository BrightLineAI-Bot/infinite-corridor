// Moonbeam presentation only: bake-once solid meshes, fixed effect slots, accepted-action clocks.
import { MOONBEAM } from './moonbeam.js?v=r1210-62275d3861c8';
import { part, curvedTube, ellipsoid, block } from './close-view-mesh.js?v=r1210-62275d3861c8';
export const MOONBEAM_LOOK = Object.freeze({ blade:0xcceef0, hilt:0xf2efe1, teal:0x29d5ce, edge:0x90ffff, spine:0x101a22, white:0xf1ffff, base:.89, tip:2.15, phaseTip:2.65, spineShare:.8 });
const C=MOONBEAM_LOOK;
const tube=(pts,color,sides=4)=>part(curvedTube(pts,sides),0,0,0,1,1,1,color);
// A closed diamond-section loft: real front, rear and edge faces, never a camera-facing card.
function blade(stations,color,x=.17,y=-.25){const f=[],ring=(s)=>[[x+s[2],y,s[0]],[x,y+s[1],s[0]],[x-s[2],y,s[0]],[x,y-s[1],s[0]]];for(let i=1;i<stations.length;i++){const a=ring(stations[i-1]),b=ring(stations[i]);for(let j=0;j<4;j++){const k=(j+1)%4;f.push([a[j],a[k],b[k]],[a[j],b[k],b[j]]);}}return part(f,0,0,0,1,1,1,color);}
// A closed broad-faced wedge. Its cyan silhouette exists on only one side of the spine centerline; x is thickness.
function edgeBlade(stations,color,x=.17,y=-.25){const f=[],ring=(s)=>[[x+s[2],y,s[0]],[x+s[2],y+s[1],s[0]],[x-s[2],y+s[1],s[0]],[x-s[2],y,s[0]]],rings=stations.map(ring);for(let i=1;i<rings.length;i++){const a=rings[i-1],b=rings[i];for(let j=0;j<4;j++){const k=(j+1)%4;f.push([a[j],a[k],b[k]],[a[j],b[k],b[j]]);}}const a=rings[0],b=rings.at(-1);f.push([a[0],a[2],a[1]],[a[0],a[3],a[2]],[b[0],b[1],b[2]],[b[0],b[2],b[3]]);return part(f,0,0,0,1,1,1,color);}
const fittings=()=>[tube([[.17,-.25,.66,.025],[.17,-.25,.9,.025]],C.hilt),tube([[.17,-.40,.89,.024],[.17,-.10,.89,.024]],C.hilt)];
export const MOONBEAM_GEAR=Object.freeze([...fittings(),blade([[C.base,.026,.018],[2.02,.016,.01],[C.tip,0,0]],C.blade)]);
// Serrated triangular outline; black spine stops at exactly 80% of the blade, leaving the cyan tip exposed.
const PHASE_EDGE=[[C.base,.31,.045],[1.23,.25,.04],[1.33,.30,.037],[1.67,.17,.03],[1.76,.22,.026],[C.phaseTip,.006,.004]],PHASE_SPINE=[[C.base,.11,.049],[C.base+(C.phaseTip-C.base)*C.spineShare,.045,.025]];
const phaseSample=(stations,z,n)=>{let i=1;while(i<stations.length-1&&z>stations[i][0])i++;const a=stations[i-1],b=stations[i],t=Math.max(0,Math.min(1,(z-a[0])/(b[0]-a[0])));return a[n]+(b[n]-a[n])*t;};
export const MOONPHASE_GEAR=(()=>{const p=[...fittings(),edgeBlade(PHASE_EDGE,C.teal),blade(PHASE_SPINE,C.spine)],zs=[1.12,1.38,1.64,1.90],point=(side,z,f)=>{const edge=phaseSample(PHASE_EDGE,z,1),spine=phaseSample(PHASE_SPINE,z,1),gap=Math.max(.004,edge-spine),y=-.25+spine+.008+Math.max(0,gap-.016)*f,x=.17+side*(phaseSample(PHASE_EDGE,z,2)+.002);return[x,y,z];};for(const z of zs)for(const side of [-1,1]){const a=point(side,z+.08,.18),b=point(side,z,.52),c=point(side,z+.08,.86),d=point(side,z+.035,.52);p.push(part(side>0?[[a,b,d],[b,c,d]]:[[a,d,b],[b,d,c]],0,0,0,1,1,1,C.white));}for(let i=0;i<zs.length-1;i++)for(const side of [-1,1]){const z0=zs[i]+.08,z1=zs[i+1],a=point(side,z0,.47),b=point(side,z0,.57),c=point(side,z1,.57),d=point(side,z1,.47);p.push(part(side>0?[[a,b,c],[a,c,d]]:[[a,c,b],[a,d,c]],0,0,0,1,1,1,C.white));}return Object.freeze(p);})();
// Imported gear uses recipe +Z from the grip; native gear is the same mesh converted once to the existing source arm pivot.
export function nativeMoonbeamGear(empowered=false){return (empowered?MOONPHASE_GEAR:MOONBEAM_GEAR).map(p=>{const m=p.mesh.slice();for(let i=0;i<m.length;i+=9){m[i+2]-=1.19;}return{mesh:m,px:0,pz:1.19,swing:-2};});}
const clamp=x=>Math.max(0,Math.min(1,Number(x)||0)),smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
export const MOONBEAM_MOVES=Object.freeze(['slash1','slash2','thrust','normal','light','medium','full','counter','auger','transform','guard']);
// Output reused by both rig routes. At contact, u=1: slash is crossing forward or thrust fully extended.
function sampleMoonbeamActionPose(move='slash1',form='base',phase=0,contact=.3,out={}){const p=clamp(phase),c=Number.isFinite(contact)?Math.max(0,Math.min(.85,contact)):.3,w=c===0?1-smooth((p-.6)/.4):p<c?smooth(p/c):1-smooth((p-c)/(1-c)),u=c===0?1:smooth(p/c),emp=form==='empowered',thrust=(!emp&&move==='thrust')||move==='medium'||move==='counter';out.weight=w;out.pitch=.65;out.yaw=-.12;out.side=.12;out.up=-.45;out.forward=.40;out.twist=0;out.lean=0;
 if(move==='hold'||move==='transform'){const k=smooth(p);out.up+=.65*k;out.pitch+=.65*k;out.forward=.40;out.weight=k;return out;}
 if(move==='exhausted')return out;
 if(move==='guard'){out.up=.58;out.forward=.34;out.pitch=-1.4;out.weight=1;return out;}
 if(w===0)return out;
 if(!emp&&move==='light'){let drive=0;for(let i=0;i<3;i++){const at=c+i*.225;drive=Math.max(drive,Math.max(0,1-Math.abs(p-at)/.14));}out.pitch*=1-drive;out.forward+=.40*drive;out.up+=.12*drive;out.lean=.08*drive;out.weight=drive;return out;}
 if(emp&&move==='light'){const second=Math.min(.95,c*(1+MOONBEAM.great.crossGap/MOONBEAM.contact.crossed)),pulse=(at)=>Math.max(0,1-Math.abs(p-at)/.14),over=pulse(c),across=pulse(second);out.weight=Math.max(over,across);out.pitch=.65+over*.9-across*.65;out.yaw=-.12-over*.25+across*(-1+2*smooth((p-(second-.14))/.28));out.up=-.45+over*.75+across*.25;out.forward=.40+.2*Math.max(over,across);out.twist=across*.25;out.lean=.10*Math.max(over,across);return out;}
 if(thrust){out.pitch=.65*(1-w);out.forward+=.49*w;out.up+=.10*w;out.lean=.14*w;out.yaw=-.12*(1-w);}
 else{const reverse=move==='slash2'?-1:1,spin=emp&&move==='full',cross=emp&&move==='light';out.yaw+=w*(spin?Math.PI*2*p:reverse*(-1.05+1.80*u));out.pitch+=w*(cross?(p<c*.6?1.1:-.7):emp?-.65:-.4);out.side+=w*reverse*(.32-.58*u);out.up+=w*(cross?.42:emp?.17:.12);out.forward+=.24*w;out.twist=reverse*(.22-.46*u)*w;out.lean=(emp?.12:.05)*w;if(move==='auger'){out.pitch=.65+w*(Math.sin(u*Math.PI*2)*.55-.4);out.yaw=-.12+w*Math.PI*2*u;}}
 return out;}
// Shared carry envelope only; accepted action scalars remain unchanged for both rig consumers.
export const MOONBEAM_SHOULDER_POSE=Object.freeze({side:.22,up:.08,forward:.32,yaw:2.95,pitch:.30,twist:0,lean:0});
export function sampleMoonbeamPose(move='slash1',form='base',phase=0,contact=.3,out={}){
 const P=sampleMoonbeamActionPose(move,form,phase,contact,out);
 const actionWeight=move==='transform'?Math.sin(Math.PI*clamp(phase)):P.weight;
 P.carry=form==='empowered'?1-clamp(actionWeight):0;
 return P;
}
export const moonbeamEmpowered=game=>(Number(game?.save?.moonbeam?.uses)>0||game?.moonbeam?.action?.form==='great');
export function moonbeamHeldProfile(game,record,active=false){return(active?record?.moonbeamForm==='empowered':moonbeamEmpowered(game))?'moonphase':'moonbeam';}
// Small pre-baked effects use the ordinary lit-alpha model shader. Each slot <= 96 triangles.
const effectTube=(pts,color=C.teal)=>tube(pts,color,4).mesh;
function crescent(){const pts=[];for(let i=0;i<=8;i++){const a=-1.35+i*2.7/8;pts.push([Math.cos(a)*.48,Math.sin(a)*.80,0,i===0||i===8?.008:.045]);}return effectTube(pts,C.edge);}
function auger(){const pts=[];for(let i=0;i<=10;i++){const a=i*Math.PI*.6;pts.push([i*.12,Math.cos(a)*.36,Math.sin(a)*.36,.027]);}return effectTube(pts);}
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
export function drawMoonbeamHeld(ctx,cx,cy,s,facing,empowered=false,record=null,phase=0){const P=sampleMoonbeamPose(record?.moonbeamMove,empowered?'empowered':'base',record?phase:0,record?.moonbeamContactMs/(record?.durationMs||1),POSE),hand=facing==='up'?-1:facing==='down'?1:facing==='right'?-1:1,x=cx+hand*(.22+.03*P.carry)*s,y=cy+(.18-.32*P.carry)*s,aim=record?.aim?Math.atan2(record.aim.y,record.aim.x):-Math.PI/2+.27*hand,a0=record?aim-P.yaw:aim,carryAim=facing==='right'?-2.65:facing==='left'?-.49:facing==='up'?-2.15:-.95,a=a0+Math.atan2(Math.sin(carryAim-a0),Math.cos(carryAim-a0))*P.carry;ctx.save();try{ctx.translate(x,y);ctx.rotate(a);ctx.lineWidth=Math.max(1,s*.025);ctx.strokeStyle='#f2efe1';ctx.beginPath();ctx.moveTo(0,-s*.13);ctx.lineTo(0,s*.13);ctx.moveTo(-s*.15,0);ctx.lineTo(s*.06,0);ctx.stroke();if(empowered){ctx.fillStyle='#29d5ce';ctx.beginPath();ctx.moveTo(s*.06,0);ctx.lineTo(s*.46,s*.13);ctx.lineTo(s*.52,s*.19);ctx.lineTo(s*1.25,0);ctx.closePath();ctx.fill();ctx.strokeStyle='#101a22';ctx.lineWidth=s*.12;ctx.beginPath();ctx.moveTo(s*.06,0);ctx.lineTo(s,0);ctx.stroke();ctx.strokeStyle='#f1ffff';ctx.lineWidth=Math.max(1,s*.018);for(let i=0;i<4;i++){const z=(.23+i*.20)*s;ctx.beginPath();ctx.moveTo(z,s*.055);ctx.lineTo(z+s*.07,s*.13);ctx.lineTo(z,s*.19);ctx.stroke();}}else{ctx.strokeStyle='#cceef0';ctx.beginPath();ctx.moveTo(s*.03,0);ctx.lineTo(s*.9,0);ctx.stroke();}}finally{ctx.restore();}}
export function drawMoonbeamEffects(ctx,game,toScreen,s,capture=null){if(capture)return;const n=moonbeamEffectPlan(game,!!(game.presentation?.reduceMotion||game.presentation?.safeMode),game.presentation?.quality||'balanced');ctx.save();try{for(let i=0;i<n;i++){const q=MOONBEAM_EFFECT_SLOTS[i];PT.x=q.x;PT.y=q.y;const a=toScreen(PT);ctx.save();ctx.translate(a[0],a[1]-q.z*s*.5);ctx.rotate(q.yaw);ctx.globalAlpha=q.alpha;ctx.strokeStyle=q.kind==='dagger'||q.kind==='sword'?'#f1ffff':'#73fff3';ctx.lineWidth=Math.max(1,s*.045);ctx.beginPath();if(q.kind==='crescent'){if(q.roll)ctx.ellipse(0,0,s*q.scale*.25,s*q.scale*.8,0,-1.3,1.3);else ctx.arc(0,0,s*q.scale*.6,-1.3,1.3);}else if(q.kind==='blast')ctx.ellipse(0,0,s*q.scale,s*q.scale*.5,0,0,Math.PI*2);else if(q.kind==='auger'){for(let k=0;k<=12;k++){const x=k*s*.09,y=Math.sin(k*1.5)*s*.16;k?ctx.lineTo(x,y):ctx.moveTo(x,y);}}else{ctx.moveTo(-s*q.sx*.5,0);ctx.lineTo(s*q.sx*.5,0);}ctx.stroke();ctx.restore();}}finally{ctx.restore();}}

// Inventory/forge icon: same authored silhouette, isolated from canvas state.
export function drawMoonbeamIcon(ctx,cx,cy,size,empowered=false){ctx.save();try{ctx.translate(cx,cy);ctx.rotate(.25);drawMoonbeamHeld(ctx,0,size*.22,size*.68,'up',empowered);}finally{ctx.restore();}}
export function drawMoonbeamShrine(ctx,o,s,now=0){const x=(o.x+.5)*s,y=(o.y+.65)*s;ctx.save();try{ctx.fillStyle='#182b35';ctx.beginPath();ctx.ellipse(x,y,s*.38,s*.17,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#526e77';ctx.fillRect(x-s*.15,y-s*.45,s*.3,s*.42);ctx.strokeStyle='#8cfff4';ctx.lineWidth=Math.max(1,s*.025);ctx.beginPath();ctx.arc(x,y-s*.66,s*.2,.3,Math.PI*1.8);ctx.stroke();drawMoonbeamIcon(ctx,x,y-s*.65,s*.8,false);}finally{ctx.restore();}}

// Rare shrine prop shares the existing six-prop reservation. Original stone plinth, pale rapier, teal crescent.
export const MOONBEAM_SHRINE_MODEL=(()=>{const parts=[block(0,0,.10,.30,.27,.10,0x263f49),block(0,0,.35,.15,.15,.18,0x526e77)];for(const p of MOONBEAM_GEAR){const m=p.mesh.slice();for(let i=0;i<m.length;i+=9){m[i]=(m[i]-.17)*.60;m[i+1]=(m[i+1]+.25)*.60;m[i+2]=.15+m[i+2]*.60;}parts.push({mesh:m,px:0,pz:0,swing:0});}const arc=[];for(let i=0;i<=8;i++){const a=.3+i*5.1/8;arc.push([.04,Math.cos(a)*.28,1.12+Math.sin(a)*.28,.022]);}parts.push(tube(arc,C.teal));return Object.freeze(parts);})();
export const MOONBEAM_NATIVE_GEAR_TRIANGLES=96;
