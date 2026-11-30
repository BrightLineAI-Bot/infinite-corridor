// Data-only native geometry for Close View-visible companions and wandering speakers.
// Admission, actor routing and lifecycle clocks remain with their existing production producers.
import { ellipsoid, verticalLoft, curvedTube, membrane, part, block } from './close-view-mesh.js?v=r1127-180f58d8337f';
import { DRIVERS_WHIP } from './drivers-whip.js?v=r1127-180f58d8337f'; // the whip's S (its steps' curl and its reach)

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
// The Driver's Whip's lash while it cracks (drivers-whip.ts lashPresentation): from the hand at the hip out along +X (its heading),
// rising a little then falling to the floor at the tip, `scale` stretching it to the lash's reach; a green-lit cracker at the end
// (0x9dff8a, lit). Model +X heading, +Z up, in tiles. 44 triangles.
const whipLash=[
  tube([[.25,0,.95,.03],[.9,0,1.05,.024],[1.6,0,.9,.018],[2.3,0,.6,.013],[2.9,0,.28,.009],[3.15,0,.14,.006]],0x2a1c22,0,0,0,4),
  tube([[3.15,0,.14,.012],[3.28,0,.1,0]],0x9dff8a,0,0,0,4),
];
// The forehand's and the backhand's lash (Tim, 2026-11-30): the same lash swaying in its step's S (drivers-whip.ts
// DRIVERS_WHIP.steps curl, one full sine along the reach), mirrored between the two; the crack keeps the straight whipLash.
// Model +Y is the aim's right (the floor's S, drivers-whip.ts traceLash). 56 triangles each.
const whipLashS=(curl)=>{const Z=[[.25,.95],[.9,1.05],[1.6,.9],[2.3,.6],[2.9,.28],[3.15,.14]],z=(x)=>{for(let i=1;i<Z.length;i++)if(x<=Z[i][0]){const a=Z[i-1],b=Z[i];return a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0]);}return .14;},y=(x)=>curl*Math.sin(2*Math.PI*x/DRIVERS_WHIP.profile.range),pts=[];
  for(let i=0;i<7;i++){const x=.25+2.9*i/6;pts.push([x,y(x),z(x),.03-.024*i/6]);}
  return[tube(pts,0x2a1c22,0,0,0,4),tube([[3.15,y(3.15),.14,.012],[3.28,y(3.28),.1,0]],0x9dff8a,0,0,0,4)];};
const whipLashFore=whipLashS(DRIVERS_WHIP.steps[0].curl),whipLashBack=whipLashS(DRIVERS_WHIP.steps[1].curl);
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
// The robot on the rig (strider-rig.ts; close-view.ts draws it in the robot's place): a tall capsule hull, banded, one round lit eye
// high on its face. Base at the saddle (model z 0), +X its heading.
const domeBody=0x7d858e,domeBand=0x4b525a,domeEye=0xf3f6f8,domePupil=0x1d5163;
const striderDome=[
  part(ellipsoid(8,3),0,0,.6,.21,.21,.24,domeBody,0,0,.6,0,true),
  tube([[0,0,.06,.2],[0,0,.6,.21]],domeBody,0,0,0,8),
  part(ellipsoid(8,2),0,0,.06,.2,.2,.05,domeBody,0,0,.06,0,true),
  tube([[0,0,.32,.215],[0,0,.36,.215]],domeBand,0,0,0,8),
  part(ellipsoid(8,2),.19,0,.66,.03,.07,.07,domeBand),part(ellipsoid(8,2),.205,0,.66,.022,.055,.055,domeEye),part(E6S,.225,0,.66,.01,.028,.028,domePupil),
  block(.185,0,.48,.03,.12,.018,domeBand),
];
const striderJet=[
  tube([[0,0,0,.1],[.25,0,0,.07],[.55,0,0,0]],0xffb347,0,0,0,5),
  tube([[0,0,0,.055],[.32,0,0,0]],0xfff1b8,0,0,0,4),
];
export const CLOSE_VIEW_EFFECT_MODELS=Object.freeze({hammerfallConjuration,infectorMite,whipLash,whipLashFore,whipLashBack,plagueMine,striderRig,striderDome,striderJet});
export const CLOSE_VIEW_COMPANION_MODELS=Object.freeze({corridorGolem,dungeonReciter,elderWanderer});
export const CLOSE_VIEW_COMPANION_KINDS=Object.freeze(Object.keys(CLOSE_VIEW_COMPANION_MODELS));

// Pure local-space presentation evidence. Production actor state owns walking, punches, listening,
// speaking, the Golem's rise/sink and every Elder rule colour/pattern.
export const CLOSE_VIEW_COMPANION_METADATA=Object.freeze({
  corridorGolem:Object.freeze({key:'corridorGolem',head:Object.freeze([.05,0,1.29]),action:Object.freeze([.39,0,.51]),motion:Object.freeze({arms:Object.freeze([-2,2]),lifecycle:'producer-rise-sink'}),palette:Object.freeze([golemStone,golemDark,golemSigil])}),
  dungeonReciter:Object.freeze({key:'dungeonReciter',head:Object.freeze([.13,0,1.31]),action:Object.freeze([.37,0,.88]),held:Object.freeze({book:Object.freeze([.37,0,.88]),staff:Object.freeze([-.02,.34,.68])}),motion:Object.freeze({legs:Object.freeze([-1,1]),arms:Object.freeze([-2,2]),cloth:3}),palette:Object.freeze([reciterCloth,reciterDark,reciterPage,reciterStaff])}),
  elderWanderer:Object.freeze({key:'elderWanderer',head:Object.freeze([.03,0,2.18]),action:Object.freeze([0,0,1.38]),motion:Object.freeze({legs:Object.freeze([-1,-2,1,2]),cloak:3,disc:8}),palette:Object.freeze({cloak:elderCloak,legs:elderLeg,ruleSlot:elderRule,disc:elderDisc})}),
});
