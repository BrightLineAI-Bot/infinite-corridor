// Data-only native geometry for Close View-visible companions and wandering speakers.
// Admission, actor routing and lifecycle clocks remain with their existing production producers.
import { ellipsoid, verticalLoft, curvedTube, membrane, part, block } from './close-view-mesh.ts';
import { DRIVERS_WHIP, WHIP_MOTION } from './drivers-whip.ts'; // the whip's S (its steps' curl and its reach) and its Close View motion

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
export const CLOSE_VIEW_EFFECT_MODELS=Object.freeze({hammerfallConjuration,infectorMite,whipLash,whipLashFore,whipLashBack,whipLash0,whipLash1,whipLashFore0,whipLashFore1,whipLashBack0,whipLashBack1,plagueMine,striderRig,striderMech,striderDome,striderJet});
export const CLOSE_VIEW_COMPANION_MODELS=Object.freeze({corridorGolem,dungeonReciter,elderWanderer});
export const CLOSE_VIEW_COMPANION_KINDS=Object.freeze(Object.keys(CLOSE_VIEW_COMPANION_MODELS));

// Pure local-space presentation evidence. Production actor state owns walking, punches, listening,
// speaking, the Golem's rise/sink and every Elder rule colour/pattern.
export const CLOSE_VIEW_COMPANION_METADATA=Object.freeze({
  corridorGolem:Object.freeze({key:'corridorGolem',head:Object.freeze([.05,0,1.29]),action:Object.freeze([.39,0,.51]),motion:Object.freeze({arms:Object.freeze([-2,2]),lifecycle:'producer-rise-sink'}),palette:Object.freeze([golemStone,golemDark,golemSigil])}),
  dungeonReciter:Object.freeze({key:'dungeonReciter',head:Object.freeze([.13,0,1.31]),action:Object.freeze([.37,0,.88]),held:Object.freeze({book:Object.freeze([.37,0,.88]),staff:Object.freeze([-.02,.34,.68])}),motion:Object.freeze({legs:Object.freeze([-1,1]),arms:Object.freeze([-2,2]),cloth:3}),palette:Object.freeze([reciterCloth,reciterDark,reciterPage,reciterStaff])}),
  elderWanderer:Object.freeze({key:'elderWanderer',head:Object.freeze([.03,0,2.18]),action:Object.freeze([0,0,1.38]),motion:Object.freeze({legs:Object.freeze([-1,-2,1,2]),cloak:3,disc:8}),palette:Object.freeze({cloak:elderCloak,legs:elderLeg,ruleSlot:elderRule,disc:elderDisc})}),
});
