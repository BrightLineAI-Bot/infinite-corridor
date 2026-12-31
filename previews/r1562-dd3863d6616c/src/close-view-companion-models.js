// Data-only native geometry for Close View-visible companions and wandering speakers.
// Admission, actor routing and lifecycle clocks remain with their existing production producers.
import { ellipsoid, verticalLoft, curvedTube, membrane, part, block, MESH_FLOATS } from './close-view-mesh.js?v=r1562-dd3863d6616c';
import { DRIVERS_WHIP, WHIP_MOTION } from './drivers-whip.js?v=r1562-dd3863d6616c';
import { FORGE_MOUNT_MODELS } from './forge-mounts-view.js?v=r1562-dd3863d6616c'; // the Boss Forge's mounts (2026-12-29): the Hodback and the Little Keel under the rider
import { NIMBUS_MODELS } from './nimbus-view.js?v=r1562-dd3863d6616c'; // the Nimbus (2026-12-18): the cloud she rides
import { CLOUD_MODELS } from './cloudfront-view.js?v=r1562-dd3863d6616c'; // the Cloudfront (2026-12-04): its clouds, bolts, arcs, rain, wave and clap
import { GOURD_MODELS } from './benders-gourd-view.js?v=r1562-dd3863d6616c'; // the Bender's Gourd (2026-12-08): slung on her back, its framed writing
import { CLOSE_ARM_FRAMES as SENTINEL_ARM_FRAMES } from './sentinel-rig.js?v=r1562-dd3863d6616c'; // the Sentinel Rig's authored arm angles // the whip's S (its steps' curl and its reach) and its Close View motion

const E6=ellipsoid(6,2),E8=ellipsoid(8,3);
const tube=(points,color,swing,px,pz,sides=4)=>part(curvedTube(points,sides),0,0,0,1,1,1,color,swing,px,pz);

// Corridor Golem (tool-forms.ts): a squat rounded stone figure, two yellow sigil eyes and oversized punching fists.
const golemStone=0x857a68,golemDark=0x3f382e,golemSigil=0xffd23f;
// Four-face volumetric sigils replace box backs; the saved triangles fund real feet.
const sigil=[[[-1,-1,-1],[-1,1,-1],[1,0,0]],[[-1,1,-1],[-1,0,1],[1,0,0]],[[-1,0,1],[-1,-1,-1],[1,0,0]],[[-1,-1,-1],[-1,0,1],[-1,1,-1]]];
const corridorGolem=[
  part(E8,0,0,.72,.39,.34,.52,golemStone,0,0,.72,0,true),
  part(E6,.05,0,1.29,.25,.25,.20,golemStone,0,.05,1.29,0,true),
  part(sigil,.285,-.09,1.32,.025,.045,.035,golemSigil),part(sigil,.285,.09,1.32,.025,.045,.035,golemSigil),
];
for(const side of [-1,1])corridorGolem.push(
  tube([[.01,side*.28,.93,.08],[.18,side*.43,.70,.065],[.32,side*.47,.55,.045]],golemDark,side*2,.01,.93,3),
  part(E6,.39,side*.48,.51,.17,.16,.16,golemStone,side*2,.01,.93,0,true),
  block(.09,side*.19,.13,.23,.15,.13,golemDark,side,0,.26),
);

// Dungeon Reciter (renderer.ts traveler/scholar): road-blue hood and robe, bent reading posture,
// an open pale book held forward and a pilgrim-like walking staff.
const reciterCloth=0x5f6f92,reciterDark=0x2f3550,reciterPage=0xc9cfe6,reciterStaff=0x8c7d64;
const book=membrane([[0,-.16,0],[.02,0,.045],[0,.16,0],[-.03,0,-.035]]);
const dungeonReciter=[
  part(verticalLoft([[0,.16,0],[-.04,.25,.34],[.03,.20,.72]],6),0,0,.36,1,1,1,reciterDark,3,0,.88),
  part(E6,.13,0,1.31,.19,.18,.20,reciterCloth,0,.13,1.31,0,true),
  part(E6,.25,0,1.28,.10,.14,.11,reciterDark,0,.13,1.31,0,true),
  part(book,.37,0,.88,1,1,1,reciterPage,2,.04,1.07,-.18),
  tube([[-.03,.31,1.18,.025],[-.02,.34,.68,.022],[.02,.35,.06,.018]],reciterStaff,2,-.03,1.18),
];
for(const side of [-1,1])dungeonReciter.push(
  tube([[.03,side*.16,1.06,.045],[.18,side*.25,.91,.035],[.32,side*.14,.87,.022]],reciterCloth,side*2,.03,1.06),
  tube([[-.04,side*.12,.52,.055],[-.06,side*.16,.25,.042],[.04,side*.17,.04,.023]],reciterDark,side,0,.54),
);

// Elder Wanderer (renderer.ts drawElder): exceptionally tall rule-cloak, four stilt legs and a pale faceless disc.
// The five accent cells reserve the renderer's dynamic rule colour without baking a particular rule into the body.
const elderCloak=0x17101d,elderLeg=0x342b38,elderRule=0x9b76c8,elderDisc=0xe8e5dc;
const elderWanderer=[
  part(verticalLoft([[0,.23,0],[-.02,.27,.54],[.01,.21,1.14]],7),0,0,.68,1,1,1,elderCloak,3,0,1.28),
  part(E6,.03,0,2.18,.13,.12,.16,elderDisc,8,.03,2.18,0,true),
];
for(let i=0;i<4;i++){const side=i<2?-1:1,front=i%2?-1:1,swing=[-1,-2,1,2][i];elderWanderer.push(
  tube([[0,side*.16,.76,.045],[-.03,side*.39,.38,.030],[front*.12,side*.31,.035,.016]],elderLeg,swing,0,.76),
);}
for(let i=0;i<5;i++){const y=(i%2?-.10:.10),z=.91+i*.20;elderWanderer.push(block(.205,y,z,.018,.055,.045,elderRule,3,0,1.28));}

// Original conjured impact hammer: a broad closed stone head, capped gold ends,
// narrow haft and grip. One immutable recipe shared by every effect/Echo.
const hammerfallConjuration=[
  block(0,0,.225,.45,.20,.225,0xe8d3a2),
  block(-.425,0,.225,.035,.215,.24,0x9b7439),
  block(.425,0,.225,.035,.215,.24,0x9b7439),
  block(0,0,.78,.055,.055,.43,0x8a6a3e),
  block(0,0,1.20,.08,.08,.05,0xffd58a),
];
// The Infector Mite (infector-mite.ts mitePresentation): a small original tick-beetle, a domed violet-black shell with sickly
// green spots and eyes, six legs that scuttle in two alternating groups. Model +X is its heading, +Z up, in tiles.
const miteShell=0x2d1a3f,miteGlow=0x9fe35a,miteEye=0xe6ff9c,miteLeg=0x1a0f26;
const infectorMite=[
  part(E8,-.04,0,.075,.09,.068,.058,miteShell,0,-.04,.075,0,true),
  part(E6,-.075,.032,.118,.016,.016,.01,miteGlow),part(E6,-.015,-.03,.122,.013,.013,.009,miteGlow),
  part(E6,.075,0,.062,.038,.036,.03,miteShell,0,.075,.062,0,true),
  block(.108,.016,.072,.008,.008,.008,miteEye),block(.108,-.016,.072,.008,.008,.008,miteEye),
];
for(let k=0;k<3;k++)for(const side of [-1,1]){const x0=.04-k*.055,swing=(k%2?1:-1)*side;infectorMite.push(
  tube([[x0,side*.045,.06,.011],[x0+.025,side*.115,.075,.008],[x0+.035,side*.15,.004,.006]],miteLeg,swing,x0,.06,3),
);}
// The Driver's Whip's lash while it cracks (drivers-whip.ts lashPresentation; the whip's visual passes, 2026-11-30): from the
// whip hand (WHIP_MOTION.close.hand) out along +X (its heading) to the floor S's tip (`profile.range` along the aim, on the aim
// line), its step's S on the way (DRIVERS_WHIP.steps curl, one full sine along the reach, +Y the aim's right as the floor's S,
// drivers-whip.ts traceLash), rising a little then falling to the floor; a green-lit cracker at the end (0x9dff8a, lit).
// While it unfurls (frames 0 and 1): the rolling loop. The part near the hand is already out along the S, high; at the loop it
// turns back under itself and the rest trails back low toward the hand, the cracker last (it snaps when the loop reaches the
// tip). The root follows the hand from its cock (WHIP_MOTION.close.cock) to the crack. Model +Z up, in tiles. 8 rings of four
// sides and the cracker: 64 triangles each, the budget the whole S had.
const WHIP_HIDE=0x4a3040,WHIP_CRACKER=0x9dff8a,WR=DRIVERS_WHIP.profile.range,WC=WHIP_MOTION.close;
const whipLashModel=(step,frame)=>{const curl=DRIVERS_WHIP.steps[step].curl,H=WC.hand,C=WC.cock[step],lerp=(a,b,t)=>a+(b-a)*t;
  const u=frame<2?WC.frames[frame].u:1,rt=frame===0?.45:frame===1?.85:1,root=[lerp(C[0],H[0],rt),lerp(C[1],H[1],rt),lerp(C[2],H[2],rt)];
  const sy=(x,t)=>root[1]*(1-t)+curl*Math.sin(2*Math.PI*x/WR),zFall=(t)=>root[2]*(1-t)+.12*t+.16*Math.sin(Math.PI*Math.min(1,t*1.4))*(1-t),pts=[];
  if(frame===2){for(let i=0;i<8;i++){const t=i/7,x=root[0]+(WR-root[0])*t;pts.push([x,sy(x,t),zFall(t),.036-.025*t]);}}
  else{const xf=root[0]+(WR-root[0])*u,rest=(WR-root[0])*(1-u),loop=.13,zTop=root[2]+.02+.06*u; // out along the S to the loop, high; back under it, low
    for(let i=0;i<4;i++){const t=i/3,x=root[0]+(xf-root[0])*t;pts.push([x,sy(x,t*u),root[2]+(zTop-root[2])*Math.sin(t*Math.PI/2),.036-.012*t]);}
    pts.push([xf+loop*.7,sy(xf,u),zTop-loop,.022]);
    for(let i=1;i<=3;i++){const t=i/3,x=Math.max(root[0]+.25,xf-rest*t*.9);pts.push([x,sy(xf,u)*(1-t)+(root[1]*1.6+curl*.3)*t,zTop-loop*2-(zTop-loop*2-.14)*t,.02-.008*t]);}} // the trailing strand stays out ahead of her and to the whip side, never back through her
  const a=pts[7],b=pts[6],dx=a[0]-b[0],dy=a[1]-b[1],dz=a[2]-b[2],m=Math.hypot(dx,dy,dz)||1;
  return[tube(pts,WHIP_HIDE,0,0,0,4),tube([[a[0],a[1],a[2],.022],[a[0]+dx/m*.18,a[1]+dy/m*.18,a[2]+dz/m*.18,0]],WHIP_CRACKER,0,0,0,4)];};
const whipLashFore=whipLashModel(0,2),whipLashBack=whipLashModel(1,2),whipLash=whipLashModel(2,2);
const whipLashFore0=whipLashModel(0,0),whipLashFore1=whipLashModel(0,1),whipLashBack0=whipLashModel(1,0),whipLashBack1=whipLashModel(1,1),whipLash0=whipLashModel(2,0),whipLash1=whipLashModel(2,1);
// Plague Mines' mine on the ground (plague-mines.ts minePresentation): a squat clay pod banded in bone, four bone barbs round
// its waist, a sickly green eye on top and two green weep-holes (0x9dff8a, lit in close-view-gl.ts CLOSE_VIEW_ACTOR_LOOK.emissive).
// Model +Z up, in tiles; it sits on the floor. 132 triangles, inside the 256-triangle model budget.
const E6L=ellipsoid(6,1),mineClay=0x6b5a44,mineBone=0xd8ccb0,mineGlow=0x9dff8a,mineSeam=0x2d1a3f;
const plagueMine=[
  part(E8,0,0,.07,.15,.15,.075,mineClay,0,0,.07,0,true),
  part(E6,0,0,.105,.118,.118,.035,mineSeam,0,0,.105,0,true),
  part(E6L,0,0,.14,.04,.04,.025,mineGlow),
  part(E6L,.13,0,.075,.022,.022,.02,mineGlow),part(E6L,-.13,0,.075,.022,.022,.02,mineGlow),
];
for(let i=0;i<4;i++){const a=i*Math.PI/2+Math.PI/4,c=Math.cos(a),sn=Math.sin(a);plagueMine.push(tube([[c*.13,sn*.13,.07,.024],[c*.23,sn*.23,.12,0]],mineBone,0,0,0,3));} // 48 + 24 + 36 + 24 = 132 triangles
// The mine as an Echo turret (plague-mines.ts PLAGUE_MINES.turret; minePresentation turns it, +X toward its target): the pod with a
// violet-black swivel dome on top, a bone barrel banded in seam out along +X, and the lit green bore at its mouth.
const plagueTurret=[...plagueMine,
  part(E6,0,0,.175,.075,.075,.05,mineSeam,0,0,.175,0,true),
  tube([[.02,0,.185,.034],[.14,0,.2,.03],[.25,0,.215,.026]],mineBone,0,0,0,4),
  tube([[.1,0,.197,.037],[.13,0,.2,.037]],mineSeam,0,0,0,4),
  part(E6L,.265,0,.217,.022,.028,.028,mineGlow),
]; // 132 + 24 + 16 + 8 + 12 = 192 triangles
// The Strider Rig (strider-rig.ts; close-view.ts draws it under the rider, who sits on its saddle STRIDER_RIG.view.seat up):
// a compact graphite hip hub under a leather saddle with a brass ring, a hip gatling on the right and a rocket rack on the left,
// and three spindly machined legs (one ahead, two behind at 120 degrees), each a plated square-section thigh up to a brass knee
// with a chrome piston across it, a plated shin down and a tapered steel foot. Each leg walks on its own swing (80, 81, 82:
// close-view-models.ts semanticAngle lifts them in turn, a three-leg gait). Model +X heading, +Z up, in tiles.
// The robot riding it is a capsule dome with one round eye (striderDome, its base on the saddle); the jet (striderJet) is the
// burst dodge's flame along +X.
const rigHub=0x4b525a,rigSeat=0x5a3e2b,rigRing=0xc9a24a,rigPlate=0x5d6670,rigPlateHi=0x8e969f,rigDark=0x2f343a,rigJoint=0xc9a24a,rigPiston=0xd8dee5,rigFoot=0x9aa3ac,rigGun=0x23272c;
const E6S=ellipsoid(6,1);
const striderRig=[
  part(E6,0,0,.6,.19,.19,.12,rigHub,0,0,.6,0,true),
  part(E6S,0,0,.73,.19,.16,.045,rigSeat,0,0,.73,0,true),
  part(E6S,0,0,.68,.21,.21,.025,rigRing),
  block(.12,-.21,.64,.2,.045,.045,rigGun),block(.33,-.21,.64,.035,.03,.03,0xffe08a),
  block(-.06,.2,.68,.08,.045,.06,rigDark),block(.02,.2,.69,.025,.03,.04,0xe2574a), // the rocket rack and its warheads
];
for(let k=0;k<3;k++){const a=k*Math.PI*2/3,c=Math.cos(a),sn=Math.sin(a),sw=80+k,px=c*.16,P=(r,z)=>[c*r,sn*r,z];striderRig.push(
  tube([[...P(.13,.62),.05],[...P(.32,.8),.04],[...P(.44,.92),.032]],rigPlate,sw,px,.62,4), // the thigh, plated (from the hub's hip socket)
  part(E6S,...P(.45,.93),.05,.05,.05,rigJoint,sw,px,.62), // the knee
  tube([[...P(.33,.78),.012],[...P(.52,.55),.012]],rigPiston,sw,px,.62,3), // the piston across the knee
  tube([[...P(.46,.9),.034],[...P(.58,.2),.026]],rigPlate,sw,px,.62,4), // the shin, plated
  tube([[...P(.58,.22),.026],[...P(.66,0),.004]],rigFoot,sw,px,.62,4), // the tapered foot
);}
// Ember Form's mech (strider-rig.ts STRIDER_RIG.view.ember; close-view.ts fades it in over the rig as the rig grows with her):
// the rig turned into a burly mech lower body that takes the Wayfarer's legs. A broad plated hip shell round her waist with a
// skirt of plate down over her legs, ember vents and a hot band, the gatling and the rack bolted on, and three thick plated legs
// on the rig's own hip sockets and swings (80, 81, 82: the same gait and the same burst gather), each a heavy thigh, a bulked
// knee, a broad shin and a hoof. Model +X heading, +Z up, in tiles (at the rig's scale).
const mechPlate=0x3d4248,mechHi=0x7a828b,mechDark=0x1d2024,mechGlow=0xff7a2a,mechJoint=0xb0602a;
const striderMech=[
  part(E6,0,0,.74,.3,.29,.22,mechPlate,0,0,.74,0,true), // the hip shell
  tube([[0,0,.18,.2],[0,0,.68,.29]],mechDark,0,0,0,6), // the skirt of plate over her legs
  block(.27,0,.6,.03,.14,.03,mechGlow),block(.24,0,.36,.03,.1,.025,mechGlow), // ember vents down its front
  part(E6S,0,.27,.84,.12,.09,.08,mechHi,0,0,.84,0,true),part(E6S,0,-.27,.84,.12,.09,.08,mechHi,0,0,.84,0,true), // hip guards
  block(.14,-.33,.68,.22,.06,.06,rigGun),block(.02,.33,.79,.1,.06,.08,mechDark), // the gatling and the rack, bolted on
];
for(let k=0;k<3;k++){const a=k*Math.PI*2/3,c=Math.cos(a),sn=Math.sin(a),sw=80+k,px=c*.16,P=(r,z)=>[c*r,sn*r,z];striderMech.push(
  tube([[...P(.16,.62),.11],[...P(.45,.92),.085]],mechPlate,sw,px,.62,4), // the thigh, heavy
  part(E6S,...P(.46,.93),.11,.11,.1,mechJoint,sw,px,.62), // the bulked knee
  tube([[...P(.47,.88),.09],[...P(.62,.1),.07]],mechPlate,sw,px,.62,4), // the broad shin
  tube([[...P(.62,.12),.1],[...P(.68,0),.075]],mechHi,sw,px,.62,4), // the hoof
);}
// The robot on the rig (strider-rig.ts; close-view.ts draws it in the robot's place): a short seated capsule hull (Tim, 2026-12-02:
// the tall one towered over the small rig; about .58 tall, as STRIDER_RIG.view.seated.domeH shortens Standard View's), banded
// below one round lit eye high on its face. Base at the saddle (model z 0), +X its heading.
const domeBody=0x7d858e,domeBand=0x4b525a,domeEye=0xf3f6f8,domePupil=0x1d5163;
const striderDome=[
  part(ellipsoid(8,3),0,0,.36,.22,.22,.22,domeBody,0,0,.36,0,true),
  tube([[0,0,.06,.21],[0,0,.36,.22]],domeBody,0,0,0,8),
  part(ellipsoid(8,2),0,0,.06,.21,.21,.05,domeBody,0,0,.06,0,true),
  tube([[0,0,.2,.225],[0,0,.235,.225]],domeBand,0,0,0,8),
  part(ellipsoid(8,2),.2,0,.42,.03,.07,.07,domeBand),part(ellipsoid(8,2),.215,0,.42,.022,.055,.055,domeEye),part(E6S,.235,0,.42,.01,.028,.028,domePupil),
  block(.2,0,.3,.03,.11,.016,domeBand),
];
const striderJet=[
  tube([[0,0,0,.1],[.25,0,0,.07],[.55,0,0,0]],0xffb347,0,0,0,5),
  tube([[0,0,0,.055],[.32,0,0,0]],0xfff1b8,0,0,0,4),
];
// The Sky Crash and the Storm Winder lifted off Close View's floor (the visual passes, 2026-12-02; sky-hammer.ts and
// storm-winder.ts capture them through close-view.ts captureActor). Blue and gold (STAR_PALETTE): the user's light is a gold core
// in a blue sheath, all of it lit from within (close-view-gl.ts CLOSE_VIEW_ACTOR_LOOK.emissive). Model +X heading, +Z up, tiles;
// each within the 256-triangle model budget (SKY_EFFECT_TRIANGLES, tests/sky-crash-visual-passes.test.ts).
export const SKY_EFFECT_COLOURS=Object.freeze({gold:0xffc93c,goldCore:0xfff1b8,blue:0x4fa8ff,blueCore:0xcfe8ff,ghost:0x7cc4ff,ghostDark:0x2f4f86,dust:0xa89a82,dustDark:0x857865,wood:0x8a5a32,plank:0x5c3a1f,iron:0x8d929a,ironDark:0x4b4f56,sigil:0x5aa6ff,pupil:0x1d2330,socket:0x1b1d22});
const SC=SKY_EFFECT_COLOURS,lit=(p)=>Object.assign(p,{lit:true}),litAll=(list)=>list.map(lit); // lit: written with close-view-gl.ts litAlpha, so it glows whatever the light
// A light spear at pitch `pitch` (0: flying along +X; PI/2: rising, tip up): a gold shaft and a white-gold head, a blue collar of
// light behind the head and a blue streak trailing off its tail (the gold core in a blue rim), all lit. 72 triangles.
const spearModel=(pitch)=>{const c=Math.cos(pitch),sn=Math.sin(pitch),P=(u,r)=>[u*c,0,u*sn,r];
  return litAll([tube([P(-.5,.012),P(-.4,.03),P(.16,.032)],SC.gold,0,0,0,4), // the shaft
    tube([P(.14,.03),P(.2,.058),P(.5,0)],SC.goldCore,0,0,0,4), // the head
    tube([P(.08,.0),P(.13,.068),P(.19,.04)],SC.blue,0,0,0,4), // its blue collar
    tube([P(-1.05,0),P(-.75,.022),P(-.5,.034),P(-.42,.0)],SC.blue,0,0,0,4)]);}; // the streak behind it
const skySpear=spearModel(0),skySpearTilt=spearModel(Math.PI/4),skySpearRise=spearModel(Math.PI/2);
// An Echo afterimage hammer, head down, falling on the slam's spot: the star-rock a ghost of blue light, the haft up and back.
const skyHammerGhost=litAll([
  part(E8,0,0,.2,.2,.17,.18,SC.ghost,0,0,.2,.3,true),
  part(E6,.06,.05,.14,.1,.09,.08,SC.ghostDark,0,0,.2,0,true),
  tube([[-.02,0,.32,.03],[-.32,0,1.02,.026],[-.36,0,1.1,.034]],SC.ghost,0,0,0,4),
  tube([[.17,.02,.18,.012],[.04,.08,.3,.012],[-.1,.0,.24,0]],SC.blueCore,0,0,0,3),
]);
// The slam's shock: a ring of gold light (radius 1 at scale 1, scaled out as it spreads) and dust thrown up round it.
const ring=(r,z,w,n,color,tilt=0)=>{const pts=[];for(let i=0;i<=n;i++){const a=i*Math.PI*2/n;pts.push([Math.cos(a)*r,Math.sin(a)*r*Math.cos(tilt),z+Math.sin(a)*r*Math.sin(tilt),w]);}return tube(pts,color,0,0,0,3);};
const skyShock=[lit(ring(1,.04,.03,16,SC.gold)),lit(ring(.95,.1,.014,14,SC.goldCore))];
for(let i=0;i<7;i++){const a=i*Math.PI*2/7+.3,r=.8+.12*(i%3);skyShock.push(part(ellipsoid(5,1),Math.cos(a)*r,Math.sin(a)*r,.05+.03*(i%2),.075,.075,.05,i%2?SC.dust:SC.dustDark,0,Math.cos(a)*r,.05,0,true));} // low puffs of dust kicked up, not rocks
// The Starfall wave: a crescent wall of light (radius 1 at scale 1: the floor's arc, centred .6 behind the shot, +-1.1 rad), its
// foot gold, its crest a blue-rimmed gold core, lower at the horns.
const crescent=(z,w,color,dip)=>{const pts=[];for(let i=0;i<=8;i++){const t=-1.1+2.2*i/8,h=1-Math.abs(t)/1.1;pts.push([-.6+Math.cos(t),Math.sin(t),z*(dip?(.35+.65*Math.sqrt(h)):1),w*(.4+.6*h)]);}return tube(pts,color,0,0,0,4);};
const starWave=litAll([crescent(.08,.08,SC.gold,false),crescent(.3,.06,SC.goldCore,true),crescent(.46,.035,SC.blue,true)]);
// The Storm Winder's portal standing open: a blue rim proud of the floor, three arms of gold light winding up out of it and a
// gold heart (radius 1 at scale 1; `yaw` turns the swirl).
const stormPortal=litAll([ring(1,.03,.022,14,SC.blue),ring(.9,.03,.01,10,SC.gold),part(ellipsoid(6,1),0,0,.05,.1,.1,.07,SC.goldCore)]);
for(let k=0;k<3;k++){const a0=k*Math.PI*2/3,pts=[];for(let i=0;i<=5;i++){const u=i/5,a=a0+u*2.1,r=.95-.75*u;pts.push([Math.cos(a)*r,Math.sin(a)*r,.03+.22*Math.sin(u*Math.PI*.85),.014*(1-u*.5)]);}stormPortal.push(lit(tube(pts,SC.gold,0,0,0,3)));}
// The round shield in flight (storm-winder.ts thrownShieldAt): the planked disc, its iron rim, the boss and the Watcher's eye in
// blue set into a socket in the boss and two inlaid channels of the same light, tipped `tilt` off level so its face shows from behind and above; `yaw` spins it.
const shieldTilt=.42,shieldR=.27;
const thrownShield=[
  part(ellipsoid(10,1),0,0,0,shieldR,shieldR,.022,SC.wood,0,0,0,shieldTilt),
  part(ellipsoid(10,1),0,0,-.004,shieldR+.018,shieldR+.018,.013,SC.iron,0,0,0,shieldTilt),
  part(ellipsoid(6,1),0,0,.02,.075,.075,.038,SC.ironDark,0,0,0,shieldTilt,true),
  lit(part(ellipsoid(4,1),0,0,.058,.055,.026,.006,SC.sigil,0,0,0,shieldTilt)),part(ellipsoid(4,1),0,0,.064,.015,.015,.004,SC.pupil,0,0,0,shieldTilt),
  part(ellipsoid(4,1),.1,0,.03,.05,.045,.004,SC.plank,0,0,0,shieldTilt),part(ellipsoid(4,1),-.1,0,.03,.05,.045,.004,SC.plank,0,0,0,shieldTilt),
  part(ellipsoid(4,1),0,0,.05,.066,.066,.004,SC.socket,0,0,0,shieldTilt), // the sigil's socket in the boss
  ...[-1,1].map((k)=>lit(part(ellipsoid(3,1),0,k*.165,.024,.007,.075,.004,SC.sigil,0,0,0,shieldTilt))), // the inlaid channels of light
];
// Mystical Armor on her (storm-winder.ts): three tipped bands of gold light round her at the knee, the waist and the chest;
// `yaw` turns them.
const mysticMantle=litAll([ring(.27,.42,.006,14,SC.gold,.32),ring(.24,.86,.007,14,SC.goldCore,-.26),ring(.21,1.12,.005,12,SC.gold,.22)]);
// Heightened Senses over her head (sky-hammer.ts): eight small gold pips in a ring above her (a halo, read from any side), each
// pip its own colour (SENSES_PIP_COLOUR + i) so the caller's paletteMap lights the first n gold and leaves the rest dim. 64 triangles.
export const SENSES_PIP_COLOUR=0xffd300;
const sensesPips=[];for(let i=0;i<8;i++){const a=i*Math.PI/4;sensesPips.push(lit(part(ellipsoid(4,1),Math.cos(a)*.11,Math.sin(a)*.11,1.44,.018,.018,.028,SENSES_PIP_COLOUR+i)));}
export const SKY_EFFECT_MODELS=Object.freeze({skySpear,skySpearTilt,skySpearRise,skyHammerGhost,skyShock,starWave,stormPortal,thrownShield,mysticMantle,sensesPips});
export const SKY_EFFECT_TRIANGLES=Object.freeze(Object.fromEntries(Object.entries(SKY_EFFECT_MODELS).map(([k,parts])=>[k,parts.reduce((a,p)=>a+p.mesh.length/27,0)])));
// The Sentinel Rig (sentinel-rig.ts; close-view.ts draws it on her back at her body's yaw, outside the actor cap as the Strider Rig):
// a graphite harness plate along her spine with a lit cyan core and two brass shoulder sockets, and up to three arms. Each arm is
// a segmented plated limb (three slate segments, a brass elbow knuckle, a pale claw blade): from its socket up and out over her
// shoulder, then reaching round her side. An arm is drawn as one of a few authored frames of its chop (sentinel-rig.ts
// CLOSE_ARM_FRAMES: degrees from her heading, the left arm's; the right arm mirrors it), its rest (hovering curled beside her) or
// its stab (driven into the floor for Technomancer's Broil). The third arm is a cannon over her head (at rest, firing with a lit
// muzzle, or levelled down for Broil). Model +X her heading, -Y her left (as drawn: see RIG_ARMS), +Z up, in tiles (her feet at z 0).
// Edge's slash (sentinelSlash) is a thin crystalline blade of blue light along +X; the cannon's pulse (sentinelPulse) a lit orb.
const rigHarness=0x3b4049,rigPlateC=0x6d7682,rigEdge=0xb9c3cf,rigKnuckle=0xc9a24a,rigCore=0x7fe7ff,rigClaw=0xdfe8f2,rigBarrel=0x4b525a,rigSlash=0x5aa6ff;
const SR_SOCKET=Object.freeze({x:-.21,y:.13,z:1.18}),SR_DEG=Math.PI/180;
// One arm from its socket to the point `r` tiles out at `deg` degrees from her heading (+ toward her right, as the chop's angles;
// `sign` +1 the left arm, -1 the right), `zElbow`, `zWrist` and `zTip` its heights along the way.
const rigArmModel=(sign,deg,{rElbow=.78,rWrist=1.3,rTip=1.66,zElbow=1.38,zWrist=.92,zTip=.5}={},trail=0)=>{ // `trail`: the forearm's angle off the upper arm's (overlapping action), degrees in the chop's convention
  const a=-deg*SR_DEG*sign,aw=-(deg+trail*.6)*SR_DEG*sign,at=-(deg+trail)*SR_DEG*sign,dir=(r,z,q=a)=>[r*Math.cos(q),r*Math.sin(q),z],S=SR_SOCKET,s0=[S.x,sign*S.y,S.z],s1=[S.x-.08,sign*(S.y+.22),S.z+.12]; // pass 6: lower over the shoulder, so the arms frame the view behind her rather than block it
  const lift=(p,k)=>[p[0]*k+s1[0]*(1-k),p[1]*k+s1[1]*(1-k),p[2]];
  const e=dir(rElbow,zElbow),w=dir(rWrist,zWrist,aw),t=dir(rTip,zTip,at),e0=lift(e,.55);
  return[
    tube([[...s0,.05],[...s1,.05],[...e0,.046],[...e,.042]],rigPlateC,0,0,0,5), // the upper limb, plated
    tube([[...e,.04],[...w,.034]],rigHarness,0,0,0,5), // the forearm
    tube([[...s1,.057],[...lift(e,.25),.055]],rigEdge,0,0,0,4), // a lit plate edge at the root
    part(E6S,...e,.075,.075,.075,rigKnuckle), // the elbow knuckle
    part(E6S,...w,.055,.055,.055,rigKnuckle), // the wrist
    tube([[...w,.045],[...t,0]],rigClaw,0,0,0,4), // the claw blade
  ];};
const rigRest=(sign)=>rigArmModel(sign,-100,{rElbow:.62,rWrist:.8,rTip:.86,zElbow:1.42,zWrist:1.22,zTip:.92}); // pass 6: lower and wider at rest (the camera sits behind her)
const rigStab=(sign)=>rigArmModel(sign,-42,{rElbow:.7,rWrist:1.12,rTip:1.28,zElbow:1.5,zWrist:.6,zTip:-.1}); // pass 6: reaching farther forward into the ground
const sentinelHarness=[
  part(ellipsoid(8,2),-.19,0,1.1,.07,.19,.26,rigHarness,0,-.19,1.1,0,true), // the back plate
  part(E6S,-.25,0,1.16,.03,.06,.06,rigCore), // its lit core
  tube([[-.2,0,.84,.035],[-.2,0,1.38,.035]],rigPlateC,0,0,0,4), // the spine column
  part(E6S,SR_SOCKET.x,SR_SOCKET.y,SR_SOCKET.z,.06,.06,.06,rigKnuckle),part(E6S,SR_SOCKET.x,-SR_SOCKET.y,SR_SOCKET.z,.06,.06,.06,rigKnuckle), // the shoulder sockets
  tube([[-.15,.17,.92,.018],[-.12,.19,1.3,.018]],rigEdge,0,0,0,3),tube([[-.15,-.17,.92,.018],[-.12,-.19,1.3,.018]],rigEdge,0,0,0,3), // the straps
];
const rigCannonModel=(mode)=>{ // mode 0 at rest over her head, 1 firing (recoiled, the muzzle lit), 2 levelled down for Broil
  const Y=.2,root=[-.22,.08,1.3],up=mode===2?[-.28,Y,1.5]:[-.28,Y,1.56],head=mode===2?[-.1,Y,1.6]:[-.12,Y,1.66],k=mode===1?-.05:0,end=mode===2?[.3,Y,1.26]:[.28+k,Y,1.68]; // pass 6: over her right shoulder (+Y here), not straight up behind her head, so the view ahead stays clear // low over her head (pass 2: a taller arm hid the view from behind)
  const dx=end[0]-head[0],dz=end[2]-head[2],m=Math.hypot(dx,dz)||1,mz=[end[0]+dx/m*.05,Y,end[2]+dz/m*.05];
  return[tube([[...root,.06],[...up,.055],[...head,.05]],rigPlateC,0,0,0,5),part(E6S,...head,.08,.08,.08,rigKnuckle),
    tube([[...head,.06],[...end,.05]],rigBarrel,0,0,0,6),tube([[...end,.055],[...mz,.035]],mode===1?rigCore:rigEdge,0,0,0,6)];};
const sentinelCannon=rigCannonModel(0),sentinelCannonFire=rigCannonModel(1),sentinelCannonStab=rigCannonModel(2);
const RIG_ARMS={};
// Close View's model space is mirrored against the floor's (screenshot pass 1: the left arm came round her right): her left is -Y here.
// Each chop frame three ways (sentinel-rig.ts closeArmKind): the forearm in line, trailing the sweep (`T`), or whipping past it (`W`).
SENTINEL_ARM_FRAMES.forEach((deg,i)=>{for(const [k,tr] of [['',0],['T',-22],['W',12]]){RIG_ARMS[`sentinelArmL${k}${i}`]=rigArmModel(-1,deg,undefined,tr);RIG_ARMS[`sentinelArmR${k}${i}`]=rigArmModel(1,deg,undefined,tr);}});
RIG_ARMS.sentinelArmLRest=rigRest(-1);RIG_ARMS.sentinelArmRRest=rigRest(1);RIG_ARMS.sentinelArmLStab=rigStab(-1);RIG_ARMS.sentinelArmRStab=rigStab(1);
const sentinelSlash=[ // a thin crystal blade of light, 1.6 tiles long, along +X (scaled to the slash's chord)
  part([[[-1,0,0],[0,1,0],[1,0,0]],[[1,0,0],[0,-1,0],[-1,0,0]],[[-1,0,0],[0,0,1],[1,0,0]],[[1,0,0],[0,0,-1],[-1,0,0]],[[-1,0,0],[0,1,0],[0,0,1]],[[1,0,0],[0,0,1],[0,1,0]],[[-1,0,0],[0,0,-1],[0,-1,0]],[[1,0,0],[0,-1,0],[0,0,-1]]],0,0,0,.8,.035,.09,rigSlash),
  part([[[-1,0,0],[0,1,0],[1,0,0]],[[1,0,0],[0,-1,0],[-1,0,0]],[[-1,0,0],[0,0,1],[1,0,0]],[[1,0,0],[0,0,-1],[-1,0,0]]],0,0,0,.62,.015,.04,rigCore),
];
const sentinelSpike=[ // Broil's eruption (sentinel-rig.ts eruptPresentation): three crystal spikes thrust up beneath the foe, lit cyan
  tube([[0,0,0,.09],[0,0,.75,0]],rigCore,0,0,0,5),tube([[.12,.08,0,.06],[.2,.14,.5,0]],rigSlash,0,0,0,4),tube([[-.1,-.1,0,.06],[-.18,-.15,.45,0]],rigSlash,0,0,0,4),tube([[.05,-.14,0,.05],[.08,-.24,.38,0]],rigCore,0,0,0,4)];
const sentinelPulse=[part(ellipsoid(8,3),0,0,0,.16,.16,.16,rigCore,0,0,0,0,true),tube([[-.42,0,0,0],[-.12,0,0,.12]],rigSlash,0,0,0,6)];
// The Zipcaster (zipcaster.ts): a small rocket (zipRocket: along +X, a red nose, grey fins, a lit flame behind) and the same one
// falling nose down for Rocket Rain (zipRocketFall: along -Z).
const zipBody=0xd8dee5,zipNose=0xe2574a,zipFin=0x4b525a,zipFlame=0xffc35a;
const rocketParts=(axis)=>{const P=(u,r)=>axis==='x'?[u,0,0,r]:[0,0,-u,r];return[
  tube([P(-.14,.04),P(.1,.04)],zipBody,0,0,0,6),tube([P(.1,.04),P(.2,0)],zipNose,0,0,0,6),tube([P(-.14,.05),P(-.08,.05)],zipFin,0,0,0,4),
  tube([P(-.14,.03),P(-.32,0)],zipFlame,0,0,0,5)];};
const zipRocket=rocketParts('x'),zipRocketFall=rocketParts('z');
// The Atlas Stone lifted off Close View's floor (atlas-stone.ts drawAtlasEffects; Tim, 2026-12-03): weathered grey granite with
// faint gold carved star-lines, a pale silver cratered moon, icy blue-white rings. Model +X its heading, +Z up, tiles; each within
// the 256-triangle model budget (ATLAS_TRIANGLES, tests/atlas-stone.test.ts). The stone (radius ATLAS.stone.radius, standing on
// the floor) has four roll frames (ATLAS_VIEW.close: `frames` of `frameRad`, the three star-line meridians' period, PI/3), so it
// turns over as it rolls without a per-frame mesh.
export const ATLAS_COLOURS=Object.freeze({granite:0x7d7a76,graniteDark:0x5a5753,gold:0xe8c25a,goldCore:0xfff1bf,moon:0xd4d8de,moonDark:0x8c929b,ring:0xbfe6ff,ringCore:0xf2fbff,ice:0x9fdcff,ringDeep:0x3f78b0,flame:0xffb35a});
const AC=ATLAS_COLOURS,AR=.62;
const atlasStoneFrame=(roll,bright=false)=>{const out=[part(ellipsoid(8,4),0,0,AR,AR,AR,AR,AC.granite,0,0,AR,0,true)];
  const rot=(u,v,w)=>{const c=Math.cos(roll),sn=Math.sin(roll);return[(u*c+w*sn)*AR*1.02,v*AR*1.02,AR+(-u*sn+w*c)*AR*1.02];}; // about the axle (Y): the top rolls forward
  for(let k=0;k<3;k++){const ph=k*Math.PI/3,pts=[];for(let i=0;i<=8;i++){const a=i*Math.PI*2/8,[x,y,z]=rot(Math.cos(a)*Math.cos(ph),Math.sin(a),Math.cos(a)*Math.sin(ph));pts.push([x,y,z,bright?.034:.022]);}out.push(lit(tube(pts,bright?AC.goldCore:AC.gold,0,0,0,3)));} // the meridians through the axle (bright: carried, the hunger's swell)
  for(const [u,v,w] of [[.62,.3,.72],[-.3,.42,.86],[.48,-.5,.72],[-.7,.2,.68]]){const n=Math.hypot(u,v,w),[x,y,z]=rot(u/n,v/n,w/n);out.push(lit(part(ellipsoid(3,1),x,y,z,bright?.07:.045,bright?.07:.045,bright?.07:.045,AC.goldCore)));} // the carved stars
  return out;};
const atlasStone0=atlasStoneFrame(0),atlasStone1=atlasStoneFrame(Math.PI/12),atlasStone2=atlasStoneFrame(Math.PI/6),atlasStone3=atlasStoneFrame(Math.PI/4);
const atlasStoneLit0=atlasStoneFrame(0,true),atlasStoneLit1=atlasStoneFrame(Math.PI/12,true),atlasStoneLit2=atlasStoneFrame(Math.PI/6,true),atlasStoneLit3=atlasStoneFrame(Math.PI/4,true); // the star-lines blazing (carried as a lantern; the swell)
const atlasMoon=[part(ellipsoid(6,3),0,0,.2,.2,.2,.2,AC.moon,0,0,.2,0,true),part(ellipsoid(4,1),.12,.08,.32,.06,.06,.02,AC.moonDark,0,0,.32,.5),part(ellipsoid(4,1),-.1,-.1,.3,.05,.05,.02,AC.moonDark,0,0,.3,-.4)];
// The rings as solid luminous bands (visual pass 6, round 2: "thick luminous bands"): each a flat lit ribbon (two-sided; the model
// program draws both faces), its strips [inner radius, colour, outer radius, colour] coloured per vertex, so a strip grades from
// one colour to the next: a deep-blue penumbra fading in, the inner icy stripe, a white core line, the outer pale stripe and the
// penumbra fading out (Saturn-like banding, solid, never alpha: nothing dithers). `n` segments round, tipped `tilt` about X.
// 5 strips x 2 triangles x 24 segments = 240 triangles a band, inside the 256 budget; the stone's pair is two models of one each.
const bandMesh=(strips,n,tilt=0,z=0)=>{const ct=Math.cos(tilt),st=Math.sin(tilt),mesh=new Float32Array(strips.length*n*6*MESH_FLOATS);let k=0;
  const put=(r,a,c)=>{const y0=Math.sin(a)*r;mesh[k++]=Math.cos(a)*r;mesh[k++]=y0*ct;mesh[k++]=z+y0*st;mesh[k++]=0;mesh[k++]=-st;mesh[k++]=ct;mesh[k++]=(c>>16)/255;mesh[k++]=((c>>8)&255)/255;mesh[k++]=(c&255)/255;};
  for(const [r0,c0,r1,c1] of strips)for(let i=0;i<n;i++){const a=i*Math.PI*2/n,b=(i+1)*Math.PI*2/n;put(r0,a,c0);put(r1,a,c1);put(r1,b,c1);put(r0,a,c0);put(r1,b,c1);put(r0,b,c0);}
  return lit({mesh,swing:0,px:0,pz:0});};
// A band's strips at radius 1, `w` its half-width (the pair's broad bands; the aura and the weave, wide rings, finer in proportion).
const bandStrips=(w,s=1)=>{const r=(f)=>s*(1+w*f);return[[r(-1),AC.ringDeep,r(-.55),AC.ice],[r(-.55),AC.ice,r(-.12),AC.ice],[r(-.12),AC.ringCore,r(.12),AC.ringCore],[r(.12),AC.ring,r(.55),AC.ring],[r(.55),AC.ring,r(1),AC.ringDeep]];};
const BAND_N=24;
// The stone's two rings (radius 1 at scale 1; atlas-stone.ts scales them by the rings' radius), tipped either way.
const atlasRings=[bandMesh(bandStrips(.13),BAND_N,-.14)],atlasRingsB=[bandMesh(bandStrips(.12,.84),BAND_N,.16)];
// Her aura ring (the third ring, round her), flat.
const atlasAura=[bandMesh(bandStrips(.065),BAND_N,0)];
// One ring of Titan's Hunger's weave (three, each yawed a third of a turn from the next: an armillary). Close View tips it less
// than Standard View's `ATLAS.hunger.weave.tilt` (.3 rad, not .62): the camera sits behind her, so steep rings at the weave's
// reach would sweep across the screen (visual pass 4).
const atlasWeave=[bandMesh(bandStrips(.055),BAND_N,.3)];
// One extra ring in flight (the awakened volley), tipped a little; atlas-stone.ts scales it by the ring's radius (it grows as it
// flies, to about two tiles), so its band is finer in proportion than the stone's pair. Dissipating, it is drawn in turn as the
// thinner and the faintest band (solid all the way: a faded lit model would dither), then it is gone.
const atlasRing=[bandMesh(bandStrips(.075),BAND_N,.2)],atlasRingThin=[bandMesh(bandStrips(.045),BAND_N,.2)],atlasRingFaint=[bandMesh(bandStrips(.022),BAND_N,.2)];
const atlasShard=[tube([[-.16,0,0,0],[0,0,0,.08],[.2,0,0,0]],AC.moon,0,0,0,4),lit(tube([[-.7,0,0,0],[-.3,0,0,.04],[-.1,0,0,0]],AC.ring,0,0,0,3))];
const atlasMeteor=[part(ellipsoid(6,3),0,0,.16,.16,.16,.16,AC.moon,0,0,.16,0,true),lit(tube([[0,0,.3,.13],[.15,0,.8,.07],[.35,0,1.4,0]],AC.flame,0,0,0,5))];
export const ATLAS_MODELS=Object.freeze({atlasStone0,atlasStone1,atlasStone2,atlasStone3,atlasStoneLit0,atlasStoneLit1,atlasStoneLit2,atlasStoneLit3,atlasMoon,atlasRings,atlasRingsB,atlasAura,atlasWeave,atlasRing,atlasRingThin,atlasRingFaint,atlasShard,atlasMeteor});
export const ATLAS_TRIANGLES=Object.freeze(Object.fromEntries(Object.entries(ATLAS_MODELS).map(([k,parts])=>[k,parts.reduce((a,p)=>a+p.mesh.length/27,0)])));
// The Herald (herald.ts; Tim, 2026-12-28): her spears of light white and gold (no blue), a great feather of light, and her ribbons of
// light: four thin lit strips from her shoulders (the origin: lifted to them by herald.ts) streaming back along -X and out to both sides, the upper pair longer
// and higher (not wings: no vanes, no feathers). Model +X heading (the way she flies), +Z up, tiles; lit; each within 256 triangles.
export const HERALD_COLOURS=Object.freeze({shaft:0xffe08a,head:0xffffff,trail:0xfff1b8,feather:0xfffbe8,quill:0xe9c25a,ribbon:0xfff4cf,ribbonCore:0xffffff,ribbonGold:0xffe08a});
const HC=HERALD_COLOURS;
const heraldSpear=litAll([tube([[-.5,0,0,.012],[-.4,0,0,.03],[.16,0,0,.032]],HC.shaft,0,0,0,4),tube([[.14,0,0,.03],[.2,0,0,.058],[.5,0,0,0]],HC.head,0,0,0,4),tube([[-1,0,0,0],[-.7,0,0,.022],[-.48,0,0,.03],[-.42,0,0,0]],HC.trail,0,0,0,4)]);
const heraldSpearRise=litAll([tube([[0,0,-.5,.01],[0,0,-.3,.02],[0,0,.12,.022]],HC.shaft,0,0,0,4),tube([[0,0,.1,.02],[0,0,.16,.05],[0,0,.24,.042],[0,0,.48,0]],HC.head,0,0,0,4), // a planted spear of light: a thin shaft, a long leaf head
  tube([[0,-.09,.1,.012],[0,0,.13,.016],[0,.09,.1,.012]],HC.shaft,0,0,0,3),tube(Array.from({length:7},(_,i)=>[Math.cos(i*Math.PI/3)*.16,Math.sin(i*Math.PI/3)*.16,-.32,.014]),HC.trail,0,0,0,3)]); // its guard and a ring of light where it stands
const heraldFeather=litAll([part(ellipsoid(6,1),0,0,0,.34,.1,.012,HC.feather),tube([[-.42,0,.01,.012],[.3,0,.012,.004]],HC.quill,0,0,0,3)]);
// The visual passes (2026-12-28): each ribbon seven segments long, tapering to a thread, bowed up and out, a travelling flutter
// along it (`phase`); two frames (heraldRibbons, heraldRibbonsB) half a wave apart, which herald.ts alternates as she flies.
const ribbonStrip=(side,upper,phase)=>{const L=upper?1.6:1.25,out=upper?.8:.55,rise=upper?.7:.35,pts=[];for(let i=0;i<=7;i++){const u=i/7;pts.push([-L*u,side*(.12+out*u*u)+.06*Math.sin(phase+u*5)*u,(upper?.08:0)+rise*u+.2*Math.sin(u*Math.PI)*(upper?1:.6)+.06*Math.cos(phase+u*5)*u,(upper?.042:.036)*(1-u*.9)]);}return [tube(pts.slice(0,4),HC.ribbonCore,0,0,0,3),tube(pts.slice(3),upper?HC.ribbon:HC.ribbonGold,0,0,0,3)];}; // white at the shoulder, gold-white out to the thread
const ribbonsAt=(phase)=>litAll([...ribbonStrip(1,false,phase),...ribbonStrip(-1,false,phase+1.1),...ribbonStrip(1,true,phase+.5),...ribbonStrip(-1,true,phase+1.7)]);
const heraldRibbons=ribbonsAt(0),heraldRibbonsB=ribbonsAt(Math.PI);
export const HERALD_MODELS=Object.freeze({heraldSpear,heraldSpearRise,heraldFeather,heraldRibbons,heraldRibbonsB});
export const HERALD_TRIANGLES=Object.freeze(Object.fromEntries(Object.entries(HERALD_MODELS).map(([k,parts])=>[k,parts.reduce((a,p)=>a+p.mesh.length/27,0)])));
export const CLOSE_VIEW_EFFECT_MODELS=Object.freeze({hammerfallConjuration,infectorMite,whipLash,whipLashFore,whipLashBack,whipLash0,whipLash1,whipLashFore0,whipLashFore1,whipLashBack0,whipLashBack1,plagueMine,plagueTurret,striderRig,striderMech,striderDome,striderJet,
  sentinelHarness,sentinelCannon,sentinelCannonFire,sentinelCannonStab,...RIG_ARMS,sentinelSlash,sentinelPulse,sentinelSpike,zipRocket,zipRocketFall,...SKY_EFFECT_MODELS,...ATLAS_MODELS,...CLOUD_MODELS,...GOURD_MODELS,...NIMBUS_MODELS,...HERALD_MODELS,...FORGE_MOUNT_MODELS});
export const CLOSE_VIEW_COMPANION_MODELS=Object.freeze({corridorGolem,dungeonReciter,elderWanderer});
export const CLOSE_VIEW_COMPANION_KINDS=Object.freeze(Object.keys(CLOSE_VIEW_COMPANION_MODELS));

// Pure local-space presentation evidence. Production actor state owns walking, punches, listening,
// speaking, the Golem's rise/sink and every Elder rule colour/pattern.
export const CLOSE_VIEW_COMPANION_METADATA=Object.freeze({
  corridorGolem:Object.freeze({key:'corridorGolem',head:Object.freeze([.05,0,1.29]),action:Object.freeze([.39,0,.51]),motion:Object.freeze({arms:Object.freeze([-2,2]),lifecycle:'producer-rise-sink'}),palette:Object.freeze([golemStone,golemDark,golemSigil])}),
  dungeonReciter:Object.freeze({key:'dungeonReciter',head:Object.freeze([.13,0,1.31]),action:Object.freeze([.37,0,.88]),held:Object.freeze({book:Object.freeze([.37,0,.88]),staff:Object.freeze([-.02,.34,.68])}),motion:Object.freeze({legs:Object.freeze([-1,1]),arms:Object.freeze([-2,2]),cloth:3}),palette:Object.freeze([reciterCloth,reciterDark,reciterPage,reciterStaff])}),
  elderWanderer:Object.freeze({key:'elderWanderer',head:Object.freeze([.03,0,2.18]),action:Object.freeze([0,0,1.38]),motion:Object.freeze({legs:Object.freeze([-1,-2,1,2]),cloak:3,disc:8}),palette:Object.freeze({cloak:elderCloak,legs:elderLeg,ruleSlot:elderRule,disc:elderDisc})}),
});
