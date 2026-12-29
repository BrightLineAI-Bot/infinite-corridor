// Authored Close View geometry for player states whose ordinary renderer changes the whole silhouette.
// This module is deliberately data-only: callers decide when the real equipment/runtime state selects a key.
import { bevel, block, curvedTube, ellipsoid, membrane, part, prism, ringLoft, verticalLoft, taper } from './close-view-mesh.js?v=r1522-b6e4a30088b9';
import { BOSS_HELMET_ROBOT_LOOK } from './boss-helmet-kits.js?v=r1522-b6e4a30088b9'; import { CLOSE_VIEW_CLAMP_HEAD } from './skull-clamp-model.js?v=r1522-b6e4a30088b9'; import { CLOSE_VIEW_CRYSTAL_MASK_HEAD } from './crystal-mask-model.js?v=r1522-b6e4a30088b9'; import { HEAD_PIECE_KITS } from './head-pieces.js?v=r1522-b6e4a30088b9'; // the head overlays (suit-looks.ts); the crafted head pieces (2026-12-27)

const coat = 0x303934, hem = 0x28312e, leather = 0x302b29, amber = 0xf3a55c;
const iron = 0x34383d, ironEdge = 0x171a1d, worn = 0x747a80, glass = 0x31505b;
const hullGreen = 0x4b554d, hullRust = 0x765545, suitGreen = 0x48534b, suitLeather = 0x493d34, bronze = 0x9b7950;
const ember = 0xf07839, emberHot = 0xffc06a, emberDark = 0x542d25;

const hood = (color = coat, scale = 1) => [
  part(ellipsoid(6, 2), .02, 0, 1.46 * scale, .19 * scale, .20 * scale, .22 * scale, color, 0, .02, 1.46 * scale, 0, true),
  part(ellipsoid(6, 1), .145 * scale, 0, 1.45 * scale, .10 * scale, .13 * scale, .12 * scale, ironEdge, 0, .145 * scale, 1.45 * scale, 0, true),
  block(.235 * scale, -.055 * scale, 1.47 * scale, .012, .025 * scale, .025 * scale, amber),
  block(.235 * scale, .055 * scale, 1.47 * scale, .012, .025 * scale, .025 * scale, amber),
];
const legs = (color = coat, scale = 1) => [-1, 1].flatMap(side => [
  part(curvedTube([[0,side*.115*scale,.66*scale,.09*scale],[0,side*.12*scale,.33*scale,.075*scale],[.045*scale,side*.12*scale,.08*scale,.055*scale]],4),0,0,0,1,1,1,color,side,0,.68*scale),
  block(.11 * scale, side * .12 * scale, .065 * scale, .13 * scale, .08 * scale, .065 * scale, leather, side, 0, .68 * scale),
]);

// The weapon is a pair, not a recoloured blade: broad iron gauntlets, knuckle plates and amber seams.
const ironFists = [
  part(verticalLoft([[0,.16,-.25],[0,.22,-.04],[-.02,.18,.22],[-.04,.12,.3]],5),0,0,1.02,1,1,1,coat,0,0,1.02,0,true),
  part(membrane([[0,-.19,.12],[-.08,-.19,-.36],[-.02,.02,-.43],[.04,.06,-.1]]),-.03,0,.85,1,1,1,hem,3,-.03,.98),
  ...hood(), ...legs(),
];
for (const side of [-1, 1]) ironFists.push(
  part(curvedTube([[0,side*.24,1.2,.075],[.06,side*.31,.98,.07],[.15,side*.34,.79,.065]],4),0,0,0,1,1,1,coat,side*2,0,1.2),
  part(bevel,.22,side*.35,.76,.17,.14,.18,iron,side*2,0,1.2,-.08,true),
);

// The unempowered robot, in 3D, follows the standard view's robot (drawSubmersible ashore): a
// polished silver pod with one big framed viewport the Wayfarer looks out of, two back boosters,
// bent robotic arms ending in three-fingered manipulators, and short legs on broad foot pads.
// Deliberately bulky and a little absurd, but built from clean, smooth-shaded solids (Tim,
// 2026-11-11: the old one "looks like a failed Blender experiment, a globule").
const podSilver = 0xc3cad2, podDark = 0x3a4048, podArm = 0x8e969f, podLeg = 0x7d858e, podFoot = 0x4b525a, podGlass = 0x1d5163;
// Spherical cap facing +X (apex at u=1), smooth normals from the unit sphere.
const capFan = (sides, angle) => { const rim = Array.from({ length: sides }, (_, i) => { const a = (i + .5) * Math.PI * 2 / sides; return [Math.cos(angle), Math.sin(angle) * Math.cos(a), Math.sin(angle) * Math.sin(a)]; }); return rim.map((p, i) => [[1, 0, 0], p, rim[(i + 1) % sides]]); };
// One three-sided claw finger from a wrist point toward a tip (4 triangles).
const claw = (w, t, r) => { const d = [t[0]-w[0], t[1]-w[1], t[2]-w[2]], l = Math.hypot(...d) || 1, u = Math.abs(d[2] / l) < .9 ? [0, 0, 1] : [1, 0, 0];
  let a = [d[1]*u[2]-d[2]*u[1], d[2]*u[0]-d[0]*u[2], d[0]*u[1]-d[1]*u[0]]; const al = Math.hypot(...a) || 1; a = a.map(q => q / al); const b = [d[1]*a[2]-d[2]*a[1], d[2]*a[0]-d[0]*a[2], d[0]*a[1]-d[1]*a[0]].map(q => q / l);
  const base = [0, 1, 2].map(k => { const q = k * Math.PI * 2 / 3; return [w[0] + (a[0]*Math.cos(q) + b[0]*Math.sin(q)) * r, w[1] + (a[1]*Math.cos(q) + b[1]*Math.sin(q)) * r, w[2] + (a[2]*Math.cos(q) + b[2]*Math.sin(q)) * r]; });
  return [[base[0], base[1], t], [base[1], base[2], t], [base[2], base[0], t], [base[0], base[2], base[1]]]; };
// The pod matches the standard view's proportions: a hull about a tile across riding on stubby legs.
const PC = .96, PR = .52;
const robot = [
  part(ellipsoid(10, 3), 0, 0, PC, PR, PR, PR + .01, podSilver, 0, 0, PC, 0, true),
  part(ringLoft([[0, .35, 0], [.15, .312, 0]], 8), .40, 0, PC, 1, 1, 1, podDark),
  part(capFan(8, .3047), -.424, 0, PC, 1, 1, 1, podGlass, 0, -.424, PC, 0, true),
  part([[[.562, .02, PC + .20], [.560, .13, PC + .17], [.556, .21, PC + .10]], [[.562, .02, PC + .20], [.556, .21, PC + .10], [.563, .11, PC + .13]]], 0, 0, 0, 1, 1, 1, 0xd8f6ff),
];
for (const side of [-1, 1]) robot.push(
  part([[[.582, side * .055, PC + .05], [.580, side * .12, PC + .05], [.580, side * .12, PC + .015]], [[.582, side * .055, PC + .05], [.580, side * .12, PC + .015], [.582, side * .055, PC + .015]]], 0, 0, 0, 1, 1, 1, amber),
  part(prism(4), -.38, side * .25, PC + .17, .095, .095, .24, 0x8f979f),
  part(curvedTube([[0, side * .46, PC + .02, .095], [.07, side * .68, PC - .19, .078], [.18, side * .73, PC - .38, .064]], 4), 0, 0, 0, 1, 1, 1, podArm, side * 2, 0, PC),
  part(ellipsoid(4, 1), .18, side * .73, PC - .40, .07, .07, .055, podDark, side * 2, 0, PC, 0, true),
  ...[-.6, 0, .6].map(f => part(claw([.19, side * .73, PC - .42], [.28 + .045 * Math.cos(f), side * (.73 + .09 * Math.sin(f)), PC - .60], .033), 0, 0, 0, 1, 1, 1, podDark, side * 2, 0, PC)),
  part(curvedTube([[0, side * .19, .52, .10], [.02, side * .20, .12, .085]], 4), 0, 0, 0, 1, 1, 1, podLeg, side, 0, .48),
  block(.05, side * .20, .045, .18, .12, .045, podFoot, side, 0, .48),
);

// Readiness fallback only. The normal path skins the approved imported adult and the bounded overlay
// below. This body matches that 1.68 source-height envelope without the old pelvis gap or diamond head.
const powerSuit = [
  part(verticalLoft([[0,.145,-.36],[.005,.20,-.12],[-.012,.175,.18],[-.035,.115,.34]],6),0,0,1.08,1,1,1,suitGreen,0,0,1.08,0,true),
  part(ellipsoid(6,2),.11,0,1.49,.17,.18,.19,ironEdge,0,.11,1.49,0,true),
  block(.278,0,1.49,.016,.125,.052,glass),
  block(-.13,0,1.12,.07,.135,.22,iron),
  ...legs(suitLeather,1),
];
// The source suit's two-armed amber spiral is body geometry, so it stays on the chest and occludes correctly.
const sigil = [];
for(const arm of [0,Math.PI])for(let i=0;i<4;i++){
  const point=(q,edge)=>{const a=arm+q*4.2,r=.008+q*.045+edge*.005;return [0,Math.cos(a)*r,Math.sin(a)*r];};
  const a=point(i/4,-1),b=point((i+1)/4,-1),c=point((i+1)/4,1),d=point(i/4,1);sigil.push([a,b,c],[a,c,d]);
}
for(let i=0;i<4;i++){const a=i*Math.PI/2,b=(i+1)*Math.PI/2;sigil.push([[0,0,0],[0,Math.cos(a)*.012,Math.sin(a)*.012],[0,Math.cos(b)*.012,Math.sin(b)*.012]]);}
powerSuit.push({...part(sigil,.314,0,1.05,1,1,1,0xb9925f),axialSpin:true});
for (const side of [-1,1]) powerSuit.push(
  part(curvedTube([[-.015,side*.21,1.30,.07],[.035,side*.275,1.05,.055],[.12,side*.28,.80,.042]],3),0,0,0,1,1,1,suitGreen,side*2,0,1.30),
  part(bevel,.14,side*.28,.82,.082,.068,.13,bronze,side*2,0,1.30,0,true),
);

// Bind-space outer-surface armor for the imported adult rig. Each triangle has one deliberate bone
// binding so flexion creases remain clear. Coordinates are measured from the shipped fitted source;
// their .014-.03 source-unit stand-off becomes roughly .008-.018 tile at the approved height.
const armor = [];
const armorQuad = (node,color,a,b,c,d) => armor.push({node,color,vertices:[a,b,c,a,c,d]});
// Graphite pressure-suit plates after the standard view's empowered suit (drawPowerSuit).
const G=0x474c53,L=0x2a2d31,B=0x7c828a,A=0xd39a58;
// Torso: four front facets, three back facets.
armorQuad(24,G,[-.18,1.58,.235],[0,1.56,.255],[0,1.78,.255],[-.17,1.82,.235]);
armorQuad(24,G,[0,1.56,.255],[.18,1.58,.235],[.17,1.82,.235],[0,1.78,.255]);
armorQuad(24,G,[-.17,1.82,.235],[0,1.78,.255],[0,2.00,.225],[-.12,1.98,.215]);
armorQuad(24,G,[0,1.78,.255],[.17,1.82,.235],[.12,1.98,.215],[0,2.00,.225]);
armorQuad(24,L,[-.17,1.60,-.19],[.17,1.60,-.19],[.15,1.78,-.205],[-.15,1.78,-.205]);
armorQuad(24,L,[-.15,1.78,-.205],[0,1.76,-.22],[0,1.99,-.19],[-.12,1.97,-.18]);
armorQuad(24,L,[0,1.76,-.22],[.15,1.78,-.205],[.12,1.97,-.18],[0,1.99,-.19]);
// Collar, clear of the neck flexion ring.
armorQuad(4,B,[-.13,1.94,.15],[0,1.91,.20],[0,2.01,.19],[-.10,2.03,.14]);
armorQuad(4,B,[0,1.91,.20],[.13,1.94,.15],[.10,2.03,.14],[0,2.01,.19]);
armorQuad(4,L,[-.10,2.03,-.08],[.10,2.03,-.08],[.09,2.07,.05],[-.09,2.07,.05]);
for(const [side,node] of [[1,12],[-1,22]]){
  const x=.34*side,outer=.47*side;
  armorQuad(node,G,[x,1.84,.16],[outer,1.80,.10],[outer,1.67,.08],[x,1.70,.17]);
  armorQuad(node,G,[outer,1.80,.10],[.45*side,1.82,-.10],[.44*side,1.68,-.11],[outer,1.67,.08]);
  armorQuad(node,B,[.45*side,1.82,-.10],[x,1.83,-.13],[x,1.69,-.14],[.44*side,1.68,-.11]);
}
for(const [side,thigh,shin] of [[1,30,29],[-1,32,31]]){
  armorQuad(thigh,G,[.07*side,1.21,.205],[.28*side,1.19,.205],[.25*side,.88,.215],[.08*side,.90,.215]);
  armorQuad(thigh,L,[.28*side,1.19,.205],[.30*side,1.16,-.02],[.27*side,.88,-.02],[.25*side,.88,.215]);
  armorQuad(shin,G,[.09*side,.62,.205],[.29*side,.61,.205],[.26*side,.30,.205],[.10*side,.31,.205]);
  armorQuad(shin,B,[.29*side,.61,.205],[.31*side,.58,-.01],[.28*side,.31,-.01],[.26*side,.30,.205]);
}
// Compact two-arm amber chest sigil: six quads / twelve triangles, no independent oscillator.
for(const side of [-1,1])for(let i=0;i<3;i++){
  const y0=1.73+i*.065,y1=y0+.052,x0=side*(.018+i*.025),x1=side*(.035+(i+1)*.025);
  armorQuad(24,A,[x0,y0,.270],[x1,y0+.018,.272],[x1,y1+.018,.272],[x0,y1,.270]);
}
// Every overlay triangle faces away from its piece core. The left half of the chest sigil (and any
// mirrored quad) was authored with reversed winding and lit from behind; orient once at bake time.
function orientOverlay(list,core){
  for(const part of list){const v=part.vertices,c=core(part.node);
    for(let i=0;i<v.length;i+=3){const a=v[i],b=v[i+1],d=v[i+2],ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],wx=d[0]-a[0],wy=d[1]-a[1],wz=d[2]-a[2];
      const nx=uy*wz-uz*wy,ny=uz*wx-ux*wz,nz=ux*wy-uy*wx,mx=(a[0]+b[0]+d[0])/3-c[0],my=(a[1]+b[1]+d[1])/3-c[1],mz=(a[2]+b[2]+d[2])/3-c[2];
      if(nx*mx+ny*my+nz*mz<0){v[i+1]=d;v[i+2]=b;}}}
}
orientOverlay(armor,node=>node===24||node===4?[0,1.76,-.02]:node===12||node===22?[.36*(node===12?1:-1),1.76,0]:node===30||node===32?[.16*(node===30?1:-1),1.04,-.03]:[.19*(node===29?1:-1),.45,-.005]);

// The standard Wayfarer kit (Tim, 2026-11-11: the loose-gear look, a chest piece with a few lights
// on one side, a back pack and thigh/shin plates, as his everyday look). Bind-space, skinned one bone
// per piece like the suit armor, but built as solid plates: each plate is a curved shell with a real
// rim of thickness, so it reads as worn equipment from every side instead of floating cards.
// Measured from the fitted source: torso front z≈.17 / back z≈-.21; thigh centre (±.165,-.03);
// shin centre (±.19,0). All values are data; no gameplay or animation depends on them.
const KIT = Object.freeze({
  plate:0x4a5450, rim:0x8f6d47, iron:0x2a2e30, dark:0x1b1f20, light:0xf09040, lightGlow:1.6,
  canvas:0x5e4d3c, leather:0x3b2f27, roll:0x4f5b52, strap:0x2b2420,
});
const kit=[],suitKit=[];let kitTarget=kit;
const kitAdd=(node,color,core,vertices,glow=1)=>kitTarget.push({node,color,glow,core,vertices});
// Curved shell: rows of [y, centreX, centreZ, radiusX, radiusZ]; columns are angles from the front
// (+z) toward the piece's outer side. Outer face plus the rim between outer and inner surfaces.
// A row may add [spread] to scale its angles; `bump` raises chosen columns (a breastplate ridge).
function kitShell(node,color,rimColor,side,rows,angles,stand,thick,bump=null,skipTop=true){
  const outer=[],inner=[];
  for(const [y,cx,cz,rx,rz,spread=1] of rows){const o=[],n=[];angles.forEach((deg,k)=>{const a=deg*spread*Math.PI/180,s=Math.sin(a)*side,c=Math.cos(a),up=bump?bump[k]:0;o.push([cx+s*(rx+stand+up),y,cz+c*(rz+stand+up)]);n.push([cx+s*(rx+stand-thick),y,cz+c*(rz+stand-thick)]);});outer.push(o);inner.push(n);}
  const mid=rows[rows.length>>1],am=(angles[0]+angles.at(-1))/2*Math.PI/180,core=[mid[1]+Math.sin(am)*side*mid[3]*.2,(rows[0][0]+rows.at(-1)[0])/2,mid[2]+Math.cos(am)*mid[4]*.2];
  const face=[],rim=[],quad=(list,a,b,c,d)=>list.push(a,b,c,a,c,d);
  for(let r=0;r<outer.length-1;r++)for(let i=0;i<angles.length-1;i++)quad(face,outer[r][i],outer[r][i+1],outer[r+1][i+1],outer[r+1][i]);
  const last=outer.length-1,end=angles.length-1;
  // The top rim tucks under a strap, the hip or a knee cop and is never seen; it is not spent.
  for(let i=0;i<end;i++){if(!skipTop)quad(rim,outer[0][i],outer[0][i+1],inner[0][i+1],inner[0][i]);quad(rim,outer[last][i],outer[last][i+1],inner[last][i+1],inner[last][i]);}
  for(let r=0;r<last;r++){quad(rim,outer[r][0],outer[r+1][0],inner[r+1][0],inner[r][0]);quad(rim,outer[r][end],outer[r+1][end],inner[r+1][end],inner[r][end]);}
  kitAdd(node,color,core,face);kitAdd(node,rimColor,core,rim);
  return outer;
}
// Axis-aligned box without its hidden faces (skip lists 'front'|'back'|'top'|'bottom').
function kitBox(node,color,cx,cy,cz,hx,hy,hz,skip=[]){
  const p=(x,y,z)=>[cx+x*hx,cy+y*hy,cz+z*hz],v=[],quad=(a,b,c,d)=>v.push(a,b,c,a,c,d);
  if(!skip.includes('top'))quad(p(-1,1,-1),p(1,1,-1),p(1,1,1),p(-1,1,1));if(!skip.includes('bottom'))quad(p(-1,-1,-1),p(1,-1,-1),p(1,-1,1),p(-1,-1,1));
  quad(p(1,-1,-1),p(1,1,-1),p(1,1,1),p(1,-1,1));quad(p(-1,-1,-1),p(-1,1,-1),p(-1,1,1),p(-1,-1,1));
  if(!skip.includes('back'))quad(p(-1,-1,-1),p(1,-1,-1),p(1,1,-1),p(-1,1,-1));
  if(!skip.includes('front'))quad(p(-1,-1,1),p(1,-1,1),p(1,1,1),p(-1,1,1));
  kitAdd(node,color,[cx,cy,cz],v);
}
// Chest piece: a curved breastplate with a bronze rim.
// Shield-shaped: narrow at the collar, broad across the chest, tapering to the belt.
const chestRows=[[1.935,0,-.02,.185,.19,.78],[1.765,0,-.02,.205,.19,1],[1.585,0,-.02,.19,.185,.82]];
kitShell(24,KIT.plate,KIT.rim,1,chestRows,[-52,-18,18,52],.03,.026);
// Four status lights stacked on the wearer's left breast (source -X): three lit, one dark.
for(let i=0;i<4;i++){
  const a=-37*Math.PI/180,y=1.865-i*.052,rx=.205+.034,rz=.19+.034,x=Math.sin(a)*rx,z=-.02+Math.cos(a)*rz,tx=Math.cos(a)*.017,tz=-Math.sin(a)*.017,h=.017;
  kitAdd(24,i<3?KIT.light:KIT.dark,[0,1.76,-.02],[[x-tx,y-h,z-tz],[x+tx,y-h,z+tz],[x+tx,y+h,z+tz],[x-tx,y-h,z-tz],[x+tx,y+h,z+tz],[x-tx,y+h,z-tz]],i<3?KIT.lightGlow:1);
}
// Back pack: canvas body, leather lid and a rolled bedroll on top, with two shoulder straps.
kitBox(24,KIT.canvas,0,1.70,-.285,.15,.20,.08,['front','top']);
kitBox(24,KIT.leather,0,1.885,-.285,.162,.045,.092,['front','bottom']);
{
  const roll=[],cx=0,cy=1.99,cz=-.29,r=.062,h=.19,ring=x=>Array.from({length:5},(_,i)=>{const a=(i+.5)*Math.PI*2/5;return[x,cy+Math.cos(a)*r,cz+Math.sin(a)*r];}),L=ring(cx-h),R=ring(cx+h);
  for(let i=0;i<5;i++){const j=(i+1)%5;roll.push(L[i],L[j],R[j],L[i],R[j],R[i]);}
  for(let i=1;i<4;i++)roll.push(L[0],L[i],L[i+1],R[0],R[i+1],R[i]);
  kitAdd(24,KIT.roll,[cx,cy,cz],roll);
}
// The Relic Hunter's perch (relic-spider-view.ts; Tim, 2026-12-12): on top of the pack at the end away from its lantern (source
// -X, her left), bind-space on the pack's own bone, the point its feet grip: the bedroll's end on the standard pack (and on the
// kits that keep it), the life-support pack's top corner on the power suit, away from its amber light. close-view-hero.ts
// poses it each frame into the hero frame's `packSocket`, so it follows her pose.
export const CLOSE_VIEW_PACK_PERCH = Object.freeze({ node: 24, standard: Object.freeze([-.13, 2.05, -.29]), suit: Object.freeze([-.085, 1.89, -.29]) });
// A small lit storm-lantern glass hung on the pack's right side (the Wayfarer's Lantern motif).
{const x=.178,y=1.60,z=-.29,h=.032,w=.031;kitAdd(24,KIT.light,[x,y,z],[[x-w,y-h,z],[x+w,y-h,z],[x+w,y+h,z],[x,y-h,z-w],[x,y-h,z+w],[x,y+h,z+w]],KIT.lightGlow);}
for(const side of [-1,1]){
  const w=.026,a=[side*.10,1.93,-.215],b=[side*.13,2.035,-.045],c=[side*.125,1.93,.19],off=p=>[[p[0]-w,p[1],p[2]],[p[0]+w,p[1],p[2]]],[a0,a1]=off(a),[b0,b1]=off(b),[c0,c1]=off(c);
  kitAdd(24,KIT.strap,[side*.12,1.78,-.02],[a0,a1,b1,a0,b1,b0,b0,b1,c1,b0,c1,c0]);
}
// Thigh plates (front and outer thigh) and greaves with a small knee cop.
for(const [side,thigh,shin] of [[1,30,29],[-1,32,31]]){
  kitShell(thigh,KIT.plate,KIT.rim,side,[[1.16,side*.165,-.03,.105,.14],[.88,side*.165,-.03,.095,.13]],[-18,40,98],.024,.022);
  kitShell(shin,KIT.plate,KIT.rim,side,[[.56,side*.19,-.01,.115,.125],[.29,side*.185,-.01,.10,.11]],[-60,8,76],.03,.022);
  const kx=side*.19,ky=.605,kz=.13,cop=[[kx-.055,ky,kz-.02],[kx,ky+.055,kz-.025],[kx+.055,ky,kz-.02],[kx,ky-.05,kz-.015]],tip=[kx,ky+.005,kz+.035],v=[];
  for(let i=0;i<4;i++)v.push(cop[i],cop[(i+1)%4],tip);
  kitAdd(shin,KIT.rim,[kx,ky,kz-.08],v);
}
// The Crystalline armour skin (cosmetics.ts 'crystalline:armour', cosmetics step 4, Tim 2026-11-28): drawn in place of the
// standard kit while the skin is worn, never on the suit. Slender, not bulky: the iron breastplate and thigh plates give way to
// small crystal growths at the collarbones, the tops of the shoulders, the elbows (where the forearms turn to crystal: the hero
// shader, close-view-hero-gl.ts) and the outer hips, and crystal knee cops where the shins turn to crystal (the greaves are gone,
// so the crystal shins show); the pack, its lantern and its straps stay (the straps now end on the chest, with no plate under them). No more triangles than the standard kit
// (CLOSE_VIEW_CRYSTAL_KIT_TRIANGLES <= CLOSE_VIEW_WAYFARER_KIT_TRIANGLES), so it is drawn by the same loop at the same cost.
// Each growth is a few-faced point (or a two-ended point lying along the collarbone) whose base sinks into the body, one bone a
// piece like the rest of the kit, so it follows the body's own skinning; one face of each point is the crystal's inner light.
// Bind space, as the standard kit is authored (male fit; the female body re-fits it once, close-view-hero.ts sculptOverlays).
export const CLOSE_VIEW_CRYSTAL_ARMOR = Object.freeze({
  colors: Object.freeze({ pale: 0xd3ebf7, blue: 0x9dc6df, deep: 0x6f9fc4, prism: 0xeedcf5, light: 0x7fe7ff }), // light: an emissive colour of Close View (close-view-gl.ts CLOSE_VIEW_ACTOR_LOOK)
  // [root (x on the +X side; mirrored), direction, length, radius, faces]: points; `bone` per side [+X, -X]
  shoulder: Object.freeze({ bone: Object.freeze([13, 23]), points: Object.freeze([ // on the shoulder bones, so they stand up whichever way the arm swings
    Object.freeze([[.31, 1.962, -.02], [.18, 1, .02], .1, .032, 3]), Object.freeze([[.37, 1.95, .04], [.5, .8, .4], .075, .026, 3]), Object.freeze([[.355, 1.95, -.085], [.42, .82, -.42], .07, .025, 3])]) }),
  elbow: Object.freeze({ bone: Object.freeze([11, 21]), points: Object.freeze([
    Object.freeze([[.775, 1.835, -.11], [-.4, .12, -1], .085, .028, 3]), Object.freeze([[.785, 1.905, -.06], [-.38, 1, -.3], .068, .024, 3])]) }),
  hip: Object.freeze({ bone: Object.freeze([30, 32]), points: Object.freeze([
    Object.freeze([[.28, 1.13, -.015], [1, .55, -.05], .1, .03, 3]), Object.freeze([[.265, 1.045, .055], [.9, .15, .5], .07, .025, 3])]) }),
  // the collarbones (Torso): [centre, axis toward the shoulder, inner half, outer half, radius, faces]; the sternum: one point
  collar: Object.freeze({ bone: 24, bars: Object.freeze([Object.freeze([[.1, 1.948, .128], [1, .15, -.28], .065, .08, .028, 3])]), sternum: Object.freeze([[0, 1.912, .148], [0, -.25, 1], .05, .028, 4]) }),
  strapEnd: Object.freeze([.125, 1.93, .158]), // where a pack strap ends on the chest (the standard kit's lies on the breastplate)
});
const crystalKit=[];
{
  const C=CLOSE_VIEW_CRYSTAL_ARMOR,K=C.colors,unit=v=>{const l=Math.hypot(v[0],v[1],v[2]);return[v[0]/l,v[1]/l,v[2]/l];},cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const ring=(c,d,r,n,spin)=>{const u=unit(cross(d,Math.abs(d[1])<.9?[0,1,0]:[1,0,0])),w=cross(d,u);return Array.from({length:n},(_,i)=>{const a=spin+i*Math.PI*2/n;return[c[0]+(u[0]*Math.cos(a)+w[0]*Math.sin(a))*r,c[1]+(u[1]*Math.cos(a)+w[1]*Math.sin(a))*r,c[2]+(u[2]*Math.cos(a)+w[2]*Math.sin(a))*r];});};
  const faces=n=>[K.pale,K.blue,K.light,K.prism].slice(0,n-1).concat(n>3?[K.deep]:[]).slice(0,n); // each face its own shade; one is the inner light
  const point=(node,root,dir,length,radius,n,spin=0)=>{const d=unit(dir),base=ring(root,d,radius,n,spin),tip=[root[0]+d[0]*length,root[1]+d[1]*length,root[2]+d[2]*length],f=faces(n);
    for(let i=0;i<n;i++)crystalKit.push({node,color:f[i],glow:1,core:root,vertices:[base[i],base[(i+1)%n],tip]});};
  const bar=(node,centre,axis,inner,outer,radius,n)=>{const d=unit(axis),base=ring(centre,d,radius,n,.4),f=faces(n);
    for(const [tip,shade] of [[[centre[0]+d[0]*outer,centre[1]+d[1]*outer,centre[2]+d[2]*outer],0],[[centre[0]-d[0]*inner,centre[1]-d[1]*inner,centre[2]-d[2]*inner],1]])
      for(let i=0;i<n;i++)crystalKit.push({node,color:f[(i+shade)%n],glow:1,core:centre,vertices:[base[i],base[(i+1)%n],tip]});};
  const mirror=(v,side)=>[v[0]*side,v[1],v[2]];
  // the pack, its lantern (the standard kit's own pieces) and the straps, now ending on the chest
  for(const p of kit.slice(6,10))crystalKit.push(p);
  for(const side of [-1,1]){
    const w=.026,a=[side*.10,1.93,-.215],b=[side*.13,2.035,-.045],c=mirror(C.strapEnd,side),off=p=>[[p[0]-w,p[1],p[2]],[p[0]+w,p[1],p[2]]],[a0,a1]=off(a),[b0,b1]=off(b),[c0,c1]=off(c);
    crystalKit.push({node:24,color:KIT.strap,glow:1,core:[side*.12,1.78,-.02],vertices:[a0,a1,b1,a0,b1,b0,b0,b1,c1,b0,c1,c0]});
  }
  for(const side of [1,-1]){const i=side>0?0:1;
    for(const g of ['shoulder','elbow','hip'])C[g].points.forEach(([root,dir,length,radius,n],k)=>point(C[g].bone[i],mirror(root,side),mirror(dir,side),length,radius,n,k*.9));
    for(const [centre,axis,inner,outer,radius,n] of C.collar.bars)bar(C.collar.bone,mirror(centre,side),mirror(axis,side),inner,outer,radius,n);
  }
  {const [root,dir,length,radius,n]=C.collar.sternum;point(C.collar.bone,root,dir,length,radius,n,Math.PI/4);}
  // the knee cops, in crystal (Tim, 2026-11-28: the shins and feet are crystal themselves now, the hero shader's; no greaves over them)
  for(const p of [kit[16],kit[21]])crystalKit.push({...p,color:K.pale,vertices:p.vertices});
}
// The Wraith armour skin (cosmetics.ts 'wraithsteel:armour', cosmetics step 5, Tim 2026-11-28: "a flowing black cloak and robe
// and hood... It doesn't have to be super flowing. But it covers their whole body... You can still see their weapons and arms").
// Drawn in place of the standard kit while the skin is worn, never on the suit; the hero shader turns the body itself to the
// robe's black cloth (close-view-hero-gl.ts u_body 2: sleeves to the wrist, the face shaded inside the hood, the eyes faint), so
// this kit only adds what stands off the body: a long slim coat from the waist to near the ankles (Tim's follow-up: "a wraith
// coat", not "an old Victorian lady's dress"), open between the legs at the front, with its back carried on up as a cloak hanging
// from the hood, and a hood with its drape over the shoulders.
// The standard kit's pack, plates and lights are under the cloak and are not drawn.
// No more triangles than the standard kit (CLOSE_VIEW_WRAITH_KIT_TRIANGLES <= CLOSE_VIEW_WAYFARER_KIT_TRIANGLES): the same loop.
// The coat and the hood's drape are skinned to two bones a vertex (each vertex [x, y, z, boneA, boneB, weightB], close-view-hero.ts
// sampleSkinnedOverlay): each coat column follows its own leg, thigh then shin, so the two front panels part with each stride; the
// back centre hangs half on each leg and its neighbours take a share of the other leg, so the tail drapes across them (no clock,
// no state: the pose's own, and it resumes exactly). The hood rides the head and its drape the chest. The positions authored here
// are the default; each body's coat is fitted to its own skin once (close-view-hero.ts wraithCoatFit, `coat.fit`). Every shape
// was checked against the legs through the walk and run cycles (tests/wraith-armour.test.ts).
export const CLOSE_VIEW_WRAITH_ARMOR = Object.freeze({
  colors: Object.freeze({ cloth: 0x16181c, fold: 0x111316, hood: 0x141619, brim: 0x1b1e23 }),
  // the coat (Tim 2026-11-28: "a wraith coat", not a skirt: slim, close over the hips and seat, falling nearly straight down
  // the legs, open between the legs at the front): `columns` in degrees round the hips from the left front edge, round the back,
  // to the right front edge (0 would be the front centre; no strip joins the two front edges, so the panels part with each
  // stride). x = sin times the row's half-width, z = cos times its front or back depth. Each column follows its own leg; the
  // back centre hangs half on each and `spread` gives the columns beside it that share of the other leg at the thigh and the
  // hem (not the knee, which bends), so the tail drapes across the legs. Rows [y, halfWidth, front, back]; the hem row alternates `tatter` lower and higher, small ragged points at the front,
  // fading to an even hem behind (times cos).
  coat: Object.freeze({ columns: Object.freeze([10, 46, 80, 112, 140, 162, 180, 198, 220, 248, 280, 314, 350]), spread: Object.freeze({ 162: .15, 198: .15 }),
    // `cloak` (Tim, 2026-11-29: "It should just blend like a cape, or a large cloak hood"): the back of the coat carried on up as
    // one cloak hanging from the hood: its top is anchored across the shoulders: at the shoulder points (`top` [x, y, z]) and
    // round the neck at the hood's own drape ring (`top` angles: the drape ring's, so they are the same points), a row over the shoulder blades (`mid`: its height, its angles, wrapping toward the arms
    // at the sides like a mantle, its gap off the skin, skin read only within `maxX` so the arms never count, `bulge` its outward
    // curve past the straight line from the neck to the waist), and the coat's own waist row at `columns` (coat columns, so it
    // is the same points: no step, no seam). On the Torso. The shared normals run across all of it.
    cloak: Object.freeze({ columns: Object.freeze([140, 162, 180, 198, 220]), top: Object.freeze([Object.freeze([.31, 1.96, -.1]), 135, 180, 225, Object.freeze([-.31, 1.96, -.1])]), bone: 24,
      mid: Object.freeze({ y: 1.68, angles: Object.freeze([115, 150, 180, 210, 245]), gap: .045, maxX: .27, bulge: .035, sector: 24 }) }),
    shade: Object.freeze([.85, 1, .9, .74, .88, .78]), // per row, then the cloak's shoulder-blade row and its top: darker toward the hem
    // (close-view-models.ts KIT_SETS.wraith)
    tail: .08, // the back hangs this much longer at the hem (times -cos), a cloak's tail
    thigh: Object.freeze([30, 32]), shin: Object.freeze([29, 31]), hips: 28, tatter: Object.freeze([-.035, .035]),
    rows: Object.freeze([Object.freeze([1.24, .31, .20, .31]), Object.freeze([.92, .32, .20, .32]), Object.freeze([.58, .33, .19, .23]), Object.freeze([.22, .33, .19, .23])]),
    // the fit to each body (close-view-hero.ts wraithCoatFit, once per pose state's fitted body): per row the gap kept off the
    // skin, the slice of skin read (± `band` in y, ± `sector` degrees round each column), and how much a row may narrow from the
    // one above (`fall`: it falls nearly straight) or must widen at the hem (`flare`); `back` more gap behind (times -cos), where
    // a thigh swung through a stride turns its seat into the coat, and `front` before (times cos), where a bent knee juts; skin
    // between two rows moves the row below out (or, within `pivot` of the row above, that row), so the panels clear it too
    fit: Object.freeze({ gap: Object.freeze([.045, .06, .06, .05]), back: Object.freeze([.09, .12, .03, .03]), front: Object.freeze([0, .02, .06, .01]), band: .07, sector: 16, fall: .93, flare: 1.02, pivot: .3 }),
    // per row: a side column's bones [first, second, weight of the second] (its own leg), the back centre's (both legs). Waist
    // on the hips, the thigh, the knee half and half, the hem on the shin trailing a third toward the thigh's line (the flow).
    side: Object.freeze([Object.freeze(['hips', 'thigh', 0]), Object.freeze(['thigh', 'hips', 0]), Object.freeze(['thigh', 'shin', .5]), Object.freeze(['shin', 'thigh', 0])]),
    centre: Object.freeze([Object.freeze(['hips', 'hips', 0]), Object.freeze(['thighL', 'thighR', .5]), Object.freeze(['thighL', 'thighR', .5]), Object.freeze(['shinL', 'shinR', .5])]) }),
  // the hood: an open-fronted shell about `centre` with `radii`, `sides` columns (0 the front), rings at `lats` (radians up from
  // the centre's level) and a point on top; the face opening spans `open` columns either side of the front up to the last ring;
  // the front columns of that ring stand `brim` farther out (the peak that shades the face); `top` [rise, lean back]: the hood's
  // point. `drape`: a ring on the Torso round the shoulders below it [y, halfWidth, halfDepth, cz], the opening carried down to it.
  hood: Object.freeze({ bone: 3, centre: Object.freeze([0, 2.19, -.07]), radii: Object.freeze([.218, .245, .29]), sides: 8, lats: Object.freeze([-.72, -.18, .36]), top: Object.freeze([.03, -.04]), open: 1, brim: 1.12,
    drape: Object.freeze({ bone: 24, ring: Object.freeze([2.0, .24, .25, -.05]) }) }),
});
const wraithKit=[];
{
  const C=CLOSE_VIEW_WRAITH_ARMOR,K=C.colors,T=Math.PI*2;
  // the coat: one strip per pair of neighbouring columns, one cloth (the folds are its shared normals, close-view-hero.ts
  // smoothCoatNormals), none across the front
  const S=C.coat,other=side=>side>0?1:0,own=side=>side>0?0:1;
  const bone=(name,side)=>name==='hips'?S.hips:name==='thigh'?S.thigh[own(side)]:name==='shin'?S.shin[own(side)]:name==='thighL'?S.thigh[0]:name==='thighR'?S.thigh[1]:name==='shinL'?S.shin[0]:S.shin[1];
  const N=S.columns.length,LAST=S.rows.length-1,grid=S.rows.map(([y,hw,fd,bd],r)=>S.columns.map((deg,k)=>{const a=deg*Math.PI/180,s=Math.sin(a),side=Math.abs(s)<1e-6?0:Math.sign(s),c=Math.cos(a);
    let [A,B,w]=side?S.side[r]:S.centre[r];let b=bone(B,side);const spread=S.spread[deg]||0;
    if(side&&spread&&(r===1||r===LAST)){b=(r===LAST?S.shin:S.thigh)[other(side)];w=spread;} // the tail's share of the other leg
    return[s*hw,y+(r===LAST?S.tatter[k&1]*Math.max(0,c)-S.tail*Math.max(0,-c):0),c>0?c*fd:c*bd,bone(A,side),b,w,k,r];}));
  for(let k=0;k<N-1;k++){const j=k+1,v=[];
    for(let r=0;r<LAST;r++){const a=grid[r][k],b=grid[r][j],c=grid[r+1][j],d=grid[r+1][k];v.push(a,b,c,a,c,d);}
    wraithKit.push({node:grid[0][k][3],color:K.cloth,glow:1,core:[0,.7,-.03],vertices:v});}
  // the cloak: from the hood's drape round the neck (row rows.length + 1), over the shoulder blades (row rows.length) to the coat's
  // waist row (close-view-hero.ts wraithCoatFit places all three for each body)
  {const P=S.cloak,ks=P.columns.map(d=>S.columns.indexOf(d)),M=S.rows.length,[,hw,,bd]=S.rows[0],D=C.hood.drape.ring,v=[];
    const mid=ks.map((k,i)=>{const a=P.mid.angles[i]*Math.PI/180;return[Math.sin(a)*hw*.8,P.mid.y,Math.cos(a)*bd*.8,P.bone,P.bone,0,k,M];});
    const top=ks.map((k,i)=>{const t=P.top[i];if(typeof t!=='number')return[t[0],t[1],t[2],P.bone,P.bone,0,k,M+1];const a=t*Math.PI/180;return[Math.sin(a)*D[1],D[0],D[3]+Math.cos(a)*D[2],P.bone,P.bone,0,k,M+1];});
    for(let i=0;i+1<ks.length;i++){const q=[[top[i],top[i+1],mid[i+1],mid[i]],[mid[i],mid[i+1],grid[0][ks[i+1]],grid[0][ks[i]]]];for(const [a,b,c,d] of q)v.push(a,b,c,a,c,d);}
    wraithKit.push({node:P.bone,color:K.cloth,glow:1,core:[0,1.6,.05],vertices:v});}
  // the hood and its drape: rings of [x, y, z, bone, bone, 0] (the drape ring on the Torso), the opening skipped at the front
  const H=C.hood,[hx,hy,hz]=H.centre,[rx,ry,rz]=H.radii,n=H.sides,D=H.drape.ring;
  const ring=(lat,brim)=>Array.from({length:n},(_,k)=>{const a=k*T/n,f=brim&&(k<=H.open||k>=n-H.open)?H.brim:1;return[hx+Math.sin(a)*Math.cos(lat)*rx*f,hy+Math.sin(lat)*ry,hz+Math.cos(a)*Math.cos(lat)*rz*f,H.bone,H.bone,0];});
  const drape=Array.from({length:n},(_,k)=>{const a=k*T/n;return[Math.sin(a)*D[1],D[0],D[3]+Math.cos(a)*D[2],H.drape.bone,H.drape.bone,0];});
  const rings=[drape,...H.lats.map((l,i)=>ring(l,i===H.lats.length-1))],top=[hx,hy+ry+H.top[0],hz+H.top[1],H.bone,H.bone,0],shell=[],face=k=>k<H.open||k>=n-H.open; // quad k spans columns k..k+1
  for(let r=0;r<rings.length-1;r++)for(let k=0;k<n;k++){if(face(k))continue;const j=(k+1)%n,a=rings[r][k],b=rings[r][j],c=rings[r+1][j],d=rings[r+1][k];shell.push(a,b,c,a,c,d);}
  wraithKit.push({node:H.bone,color:K.hood,glow:1,core:[hx,hy-.05,hz],vertices:shell});
  const cap=[],last=rings.at(-1);for(let k=0;k<n;k++)cap.push(last[k],last[(k+1)%n],top);
  wraithKit.push({node:H.bone,color:K.brim,glow:1,core:[hx,hy,hz],vertices:cap});
}
// The Ascetic's Headdress (ascetic-headdress.ts ASCETIC_BODY, Tim 2026-11-30): while it is equipped the body is gaunt and bare
// (close-view-hero.ts gauntFit thins it once per body; the hero shader's u_body 3 paints it sallow skin and turns the source
// mask and hair to old gold), in tattered rags, and the face wears a gold ceremonial mask under a crown of rays. This kit adds
// what stands off the body. Every piece rides one bone, as the standard kit does; her kit re-fits once (close-view-hero.ts
// sculptOverlays). No more triangles than the standard kit (each kit <= CLOSE_VIEW_WAYFARER_KIT_TRIANGLES), so it is drawn by
// the same loop at the same cost.
// - the mask (Head): a shallow oval shell over the face (`mask.cols` x `mask.rows`, standing `mask.stand` off the face's own front
//   `mask.front`, curving back by `mask.curve` across and `mask.arch` down), its nose ridge raised `mask.nose` down the centre;
//   proud of it the closed eyes (two dark crescents), a small calm mouth and a crimson mark on the brow. A serene face of our own.
// - the crown (Head): a gold band round the brow (`crown.band`) and a fan of `crown.rays` rays rising behind it, alternating long
//   and short, each a two-faced blade so it reads from every side.
// Visual passes 1-6 (Tim, 2026-12-18: "only wearing a loincloth... if they're a woman, a band across the breast... bare chest
// if they're a man"; austere and gaunt, never sexual). The skin itself (ribs, sinew, ash, scars, the hip wrap, her chest band and
// the wrist and ankle wraps) is painted by the hero shader (close-view-hero-gl.ts HERO_ASCETIC_SKIN, on the body's own bind
// positions, so it rides every pose and never clips); this kit adds only what stands off the body:
// - the loincloth (Hips): the rolled top of the wrap round the waist (`loin.band`, fitted to the gaunt hips), a long front flap
//   and a shorter back flap with torn hems (`loin.front`, `loin.back`: columns, rows [y, z], hem heights), and a knot on the
//   left hip (`loin.knot`) with its hanging tail (`loin.tail`). The flaps' and the tail's lower rows are two-bone vertices
//   (Hips blended toward the thigh on their side by `weight`), so the cloth swings with the gait at no cost (the Wraith coat's
//   rule, close-view-hero.ts sampleSkinnedOverlay); each part's `fade` darkens it toward the hem (a shade per vertex).
// - her chest band's knot (Torso, `tail`): the band itself is painted; a short tail hangs from its knot between the shoulder
//   blades, where the camera behind her sees it.
// Groups (`group` on each part): `mask` (the face shell, eyes, mouth, brow mark, the crown's band and rays; always the first
// parts of both kits, CLOSE_VIEW_ASCETIC_MASK_PARTS of them) and `body` (everything else), so a later head piece can take the
// mask's place (CLOSE_VIEW_ASCETIC_BODY_KIT / _F are the kits without it).
export const CLOSE_VIEW_ASCETIC = Object.freeze({
  maskGlow: 1.45, // the mask, band and rays: the kit colour's lift (close-view-models.ts kitRgb), so old gold stays gold out of the light
  colors: Object.freeze({ gold: 0xd9a53a, goldDark: 0x8a5a12, goldLit: 0xf3d27a, lid: 0x5a3a0c, mark: 0xa3122e, rag: 0x8c6c47, ragDark: 0x5e4730, band: 0x4e3a27 }),
  mask: Object.freeze({ cols: Object.freeze([-.135, -.09, -.045, 0, .045, .09, .135]), rows: Object.freeze([2.035, 2.105, 2.175, 2.245, 2.315]), front: .14, stand: .028, curve: 2.6, arch: 1.6, nose: .024, chin: .66, centre: 2.18,
    eyes: Object.freeze({ y: 2.2, x: .058, w: .042, h: .012 }), mouth: Object.freeze({ y: 2.085, w: .032, h: .007 }), markY: 2.27 }),
  crown: Object.freeze({ band: Object.freeze({ y: 2.3, h: .045, rx: .168, rz: .2, cz: -.065, sides: 8 }), rays: 7, spread: 2.5, long: .2, short: .13, base: .03, lean: -.25 }),
  loin: Object.freeze({ band: Object.freeze({ y: 1.1, h: .065, rx: .262, rz: .16, cz: -.045, sides: 8, flare: 1.04 }),
    // a flap: columns (x), rows ([y, z] at the top, the middle, the hem), the hem's heights by column, each lower row's weights
    // [inner, outer] (inner columns: between the two thighs, .5 their mean; outer: from the hips toward the thigh on their side),
    // and the hem's inward taper
    front: Object.freeze({ x: Object.freeze([-.13, -.045, .045, .13]), rows: Object.freeze([Object.freeze([1.115, .118]), Object.freeze([.93, .112]), Object.freeze([0, .1])]), hem: Object.freeze([.745, .7, .725, .69]), weight: Object.freeze([Object.freeze([.5, .2]), Object.freeze([.5, .42])]), taper: .9, fade: Object.freeze([1.08, .7, 1.04, .72, .14]) }),
    back: Object.freeze({ x: Object.freeze([-.165, 0, .165]), rows: Object.freeze([Object.freeze([1.115, -.208]), Object.freeze([.99, -.228]), Object.freeze([0, -.212])]), hem: Object.freeze([.875, .835, .865]), weight: Object.freeze([Object.freeze([0, .15]), Object.freeze([.5, .35])]), taper: .92, fade: Object.freeze([1.08, .84, .9, .66, .1]) }),
    knot: Object.freeze({ a: .78, y: 1.132, r: .03, out: .034 }), tail: Object.freeze({ w: .024, rows: Object.freeze([1.03, .9]), out: .028, weight: Object.freeze([.25, .45]), fade: Object.freeze([1.12, .9, 1, .74]) }) }),
  // her band's knot between the shoulder blades and its short tail (Torso)
  tail: Object.freeze({ x: .02, y: 1.66, z: -.205, w: .026, len: .13, out: .02 }),
});
const asceticKit=[],asceticKitF=[];
{
  const C=CLOSE_VIEW_ASCETIC,K=C.colors,M=C.mask,tri=(list,node,color,core,v,glow=1)=>list.push({node,color,glow,core,vertices:v}),quad=(v,a,b,c,d)=>v.push(a,b,c,a,c,d);
  const both=(node,color,core,v,glow=1)=>{tri(asceticKit,node,color,core,v,glow);tri(asceticKitF,node,color,core,v,glow);};
  // the mask: z of the shell at (x, y), the oval narrowing toward the chin
  const mz=(x,y)=>M.front+M.stand-M.curve*x*x-M.arch*(y-M.centre)*(y-M.centre)+(Math.abs(x)<.03&&y>2.08&&y<2.25?M.nose*(1-Math.abs(x)/.03)*Math.sin((y-2.08)/.17*Math.PI):0);
  const narrow=y=>y<M.centre?M.chin+(1-M.chin)*Math.max(0,Math.min(1,(y-M.rows[0])/(M.centre-M.rows[0]))):1-.08*(y-M.centre)/(M.rows.at(-1)-M.centre);
  const P=(x,y)=>{const xx=x*narrow(y);return[xx,y,mz(xx,y)];},shell=[];
  for(let r=0;r<M.rows.length-1;r++)for(let c=0;c<M.cols.length-1;c++)quad(shell,P(M.cols[c],M.rows[r]),P(M.cols[c+1],M.rows[r]),P(M.cols[c+1],M.rows[r+1]),P(M.cols[c],M.rows[r+1]));
  both(3,K.gold,[0,M.centre,-.05],shell,C.maskGlow); // lifted, so the gold reads as gold in shade (not olive)
  const proud=(x,y,d=.006)=>{const p=P(x,y);return[p[0],p[1],p[2]+d];},E=M.eyes,eyes=[];
  for(const side of [-1,1]){const cx=side*E.x,a=proud(cx-E.w/2,E.y),b=proud(cx+E.w/2,E.y),m=proud(cx,E.y-E.h*1.6),n=proud(cx,E.y-E.h*.4,.008);eyes.push(a,m,n,n,m,b);} // closed eyes: a lid's crescent each
  both(3,K.lid,[0,M.centre,-.05],eyes);
  const Q=M.mouth,mouth=[];quad(mouth,proud(-Q.w,Q.y+Q.h),proud(Q.w,Q.y+Q.h),proud(Q.w*.6,Q.y-Q.h),proud(-Q.w*.6,Q.y-Q.h));
  both(3,K.lid,[0,M.centre,-.05],mouth);
  const mk=[proud(0,M.markY+.022,.008),proud(.014,M.markY,.008),proud(0,M.markY-.022,.008),proud(-.014,M.markY,.008)],mark=[];quad(mark,mk[0],mk[1],mk[2],mk[3]);
  both(3,K.mark,[0,M.centre,-.05],mark);
  // the crown: a band round the brow and a fan of rays behind it
  const B=C.crown.band,band=[],ring=(y)=>Array.from({length:B.sides},(_,k)=>{const a=k*Math.PI*2/B.sides;return[Math.sin(a)*B.rx,y,B.cz+Math.cos(a)*B.rz];});
  const lo=ring(B.y),hi=ring(B.y+B.h);for(let k=0;k<B.sides;k++){const j=(k+1)%B.sides;quad(band,lo[k],lo[j],hi[j],hi[k]);}
  both(3,K.gold,[0,B.y+B.h/2,B.cz],band,C.maskGlow);
  const R=C.crown,rays=[];
  for(let i=0;i<R.rays;i++){const t=(i/(R.rays-1)-.5)*R.spread,len=i%2?R.short:R.long,bx=Math.sin(t)*B.rx*.92,bz=B.cz+Math.cos(t)*B.rz*.55-.05,by=B.y+B.h*.6,ux=Math.sin(t)*.55,uy=Math.cos(t*.7),tip=[bx+ux*len*.5,by+uy*len,bz+R.lean*len],w=R.base,side=[Math.cos(t)*w,0,-Math.sin(t)*w*.3];
    const l=[bx-side[0],by,bz-side[2]],r=[bx+side[0],by,bz+side[2]],back=[bx,by+.01,bz-.025];rays.push(l,r,tip,r,back,tip);} // two faces, each blade reads from in front and behind
  both(3,K.gold,[0,2.2,-.12],rays,C.maskGlow);
  for(const list of [asceticKit,asceticKitF])for(const part of list)part.group='mask'; // everything so far is the mask and its crown
  // the body's parts: `blend` parts carry [x, y, z, boneA, boneB, weightB] (close-view-hero.ts sampleSkinnedOverlay); `fade`
  // [yTop, yHem, top, hem]: a shade per vertex down the cloth (close-view-models.ts KIT_SETS)
  const body=(list,node,color,core,v,{blend=false,fade=null}={})=>list.push({node,color,glow:1,core,vertices:v,group:'body',blend,fade});
  const bodyBoth=(node,color,core,v,o)=>{body(asceticKit,node,color,core,v,o);body(asceticKitF,node,color,core,v.map(p=>p.slice()),o);};
  const HIPS=28,THIGH_L=30,THIGH_R=32,TORSO=24,at=(x,y,z,w=0)=>[x,y,z,HIPS,x>0?THIGH_L:THIGH_R,w];
  // the loincloth: the wrap's rolled top round the waist
  const L=C.loin,LB=L.band,lb=[],lring=(y,k2=1)=>Array.from({length:LB.sides},(_,k)=>{const a=k*Math.PI*2/LB.sides;return[Math.sin(a)*LB.rx*k2,y,LB.cz+Math.cos(a)*LB.rz*k2];});
  const l0=lring(LB.y,LB.flare),l1=lring(LB.y+LB.h);for(let k=0;k<LB.sides;k++){const j=(k+1)%LB.sides;quad(lb,l0[k],l0[j],l1[j],l1[k]);}
  bodyBoth(HIPS,K.band,[0,LB.y,LB.cz],lb);
  // the flaps: a grid of columns by three rows (top, middle, the torn hem), the lower rows leaning toward the thighs
  const flap=(F,color,front)=>{const v=[],n=F.x.length,P=(i,r)=>{const x=F.x[i]*(r===2?F.taper:1),y=r===2?F.hem[i]:F.rows[r][0],z=F.rows[r][1];
      if(r===0)return at(x,y,z,0);const inner=Math.abs(F.x[i])<.06,w=F.weight[r-1][inner?0:1];
      if(!inner)return at(x,y,z,w); // the outer columns lean from the hips toward the thigh on their side
      return w>0?[x,y,z,x>0?THIGH_R:THIGH_L,x>0?THIGH_L:THIGH_R,w]:at(x,y,z,0);}; // the inner ones hang between the thighs (w .5: their mean), so a stride never shears them
    for(let r=0;r<2;r++)for(let i=0;i<n-1;i++)quad(v,P(i,r),P(i+1,r),P(i+1,r+1),P(i,r+1));
    bodyBoth(HIPS,color,[0,1.0,F.rows[0][1]+(front?-.2:.2)],v,{blend:true,fade:F.fade});};
  flap(L.front,K.rag,true);flap(L.back,K.ragDark,false);
  // the knot on the left hip (a low pyramid off the band) and its tail hanging down the thigh
  const N=L.knot,na=N.a,sx=Math.sin(na),cz=Math.cos(na),c=[sx*LB.rx*LB.flare,N.y,LB.cz+cz*LB.rz*LB.flare],t=[cz,0,-sx],add=(p,d,k)=>[p[0]+d[0]*k,p[1]+d[1]*k,p[2]+d[2]*k];
  const b0=add(add(c,t,-N.r),[0,1,0],N.r),b1=add(add(c,t,N.r),[0,1,0],N.r),b2=add(add(c,t,N.r),[0,1,0],-N.r),b3=add(add(c,t,-N.r),[0,1,0],-N.r),apex=add(c,[sx,0,cz],N.out),knot=[];
  knot.push(b0,b1,apex,b1,b2,apex,b2,b3,apex,b3,b0,apex);
  bodyBoth(HIPS,K.rag,add(c,[sx,0,cz],-.1),knot);
  const T=L.tail,top=add(c,[0,1,0],-N.r*.6),o=[sx*T.out,0,cz*T.out],tp=(dx,y,w)=>{const q=add(add([top[0],y,top[2]],t,dx),o,1);return at(q[0],q[1],q[2],w);};
  const tail=[];quad(tail,tp(-T.w,top[1],0),tp(T.w,top[1],0),tp(T.w*.9,T.rows[0],T.weight[0]),tp(-T.w*.9,T.rows[0],T.weight[0]));quad(tail,tp(-T.w*.9,T.rows[0],T.weight[0]),tp(T.w*.9,T.rows[0],T.weight[0]),tp(T.w*.5,T.rows[1],T.weight[1]),tp(-T.w*.2,T.rows[1]-.02,T.weight[1]));
  bodyBoth(HIPS,K.rag,add(c,[sx,0,cz],-.1),tail,{blend:true,fade:T.fade});
  // her band's tail: from the knot between her shoulder blades (the band itself is painted on her skin)
  const BT=C.tail,bt=[];quad(bt,[BT.x-BT.w,BT.y,BT.z],[BT.x+BT.w,BT.y,BT.z],[BT.x+BT.w*.6+.02,BT.y-BT.len,BT.z-BT.out],[BT.x-BT.w*.7+.02,BT.y-BT.len+.015,BT.z-BT.out]);
  body(asceticKitF,TORSO,K.rag,[BT.x,BT.y,BT.z+.2],bt,{fade:[BT.y,BT.y-BT.len,1,.78]});
}
// Callow's suit (cosmetics.ts 'callow:armour', Tim 2026-12-08: given at the end of the Second Wayfarer's trail; "a red and white
// Wayfarer suit... different markings and colours and patterns"; "the masks should just be different. It's like a different
// technology... her crystallisation in the Corridor was just different"). Drawn in place of the standard kit while the skin is
// worn, never on the suit; the hero shader dyes the body itself (close-view-hero-gl.ts u_body 4: the cloth deep red with a bone
// chevron banding, the leather bone white, the hood red). This kit is the standard kit's cut in bone and red (the pack, its
// lantern and its straps kept; the breastplate, thigh plates and greaves bone white with red rims, the knee cops red; no status
// lights, and the greaves without their rims), and a mask of its own over the face: a faceted bone-white plate in eight flat
// facets meeting on a raised centre ridge (where the source mask is one smooth curve), a red stripe down the ridge from the brow
// to one narrow dark slit across the eyes, a short red bar down each cheek under the slit's ends, and two filter vents at the mouth. The plate
// rides the head (node 3) like the Ascetic's mask, so her head re-fits it once (close-view-hero.ts sculptOverlays). No more
// triangles than the standard kit (CLOSE_VIEW_CALLOW_KIT_TRIANGLES <= CLOSE_VIEW_WAYFARER_KIT_TRIANGLES): the same loop, the same cost.
export const CLOSE_VIEW_CALLOW = Object.freeze({
  colors: Object.freeze({ bone: 0xddd4c3, boneShade: 0xb9ae99, red: 0x8e1d24, redLit: 0xb3262e, slit: 0x1d0608, vent: 0x3a2a28 }),
  // the plate: z at (x, y) is front - curve x^2 - arch (y - centre)^2, plus `ridge` along the centre line; its outline points [x, y]
  // (the left half; mirrored), the centre line's three points [y] (brow, middle, chin), `proud` how far the marks stand off it
  plate: Object.freeze({ front: .17, curve: 2.4, arch: 1.5, centre: 2.17, ridge: .016, proud: .007,
    edge: Object.freeze([Object.freeze([-.118, 2.285]), Object.freeze([-.134, 2.15]), Object.freeze([-.072, 2.048])]), line: Object.freeze([2.312, 2.17, 2.024]) }),
  stripe: Object.freeze({ w: .013, top: 2.302, slitGap: .008 }), // the red stripe on the brow, down to the slit
  cheeks: Object.freeze({ x: .082, lean: .008, top: 2.18, bottom: 2.128, w: .009 }), // a short red bar down each cheek under the slit's ends (mirrored): x at the top, inward lean at the foot, half-width
  slit: Object.freeze({ y: 2.2, h: .013, x: .112 }), // across the eyes, to `x` either side
  vents: Object.freeze([Object.freeze([.064, 2.072])]), vent: Object.freeze({ w: .014, h: .01 }), // [x, y] (mirrored), half sizes
});
const callowKit=[];
{
  const C=CLOSE_VIEW_CALLOW,K=C.colors,P=C.plate,add=(node,color,core,v,glow=1)=>callowKit.push({node,color,glow,core,vertices:v}),quad=(v,a,b,c,d)=>v.push(a,b,c,a,c,d);
  // the standard kit's pieces, recoloured: [index, colour] (kit order: 0 breastplate, 1 its rim, 6-9 the pack and lantern,
  // 10-11 the straps, 12/17 thigh plates, 13/18 their rims, 14/19 greaves, 16/21 knee cops); 2-5 the lights and 15/20 the greaves' rims left out
  for(const [i,color] of [[0,K.bone],[1,K.red],[6],[7],[8],[9],[10],[11],[12,K.bone],[13,K.red],[14,K.bone],[16,K.red],[17,K.bone],[18,K.red],[19,K.bone],[21,K.red]])
    callowKit.push(color===undefined?kit[i]:{...kit[i],color});
  const z=(x,y,d=0)=>P.front-P.curve*x*x-P.arch*(y-P.centre)*(y-P.centre)+P.ridge*Math.max(0,1-Math.abs(x)/.06)+d,at=(x,y,d=0)=>[x,y,z(x,y,d)];
  const core=[0,P.centre,-.05],plate=[];
  for(const side of [-1,1]){const e=P.edge.map(([x,y])=>at(x*side,y)),[T,R,B]=P.line.map(y=>at(0,y)),f=(a,b,c)=>side<0?plate.push(a,b,c):plate.push(a,c,b);
    f(T,e[0],R);f(e[0],e[1],R);f(e[1],e[2],R);f(e[2],B,R);}
  add(3,K.bone,core,plate,1.15); // lifted a little, so the bone stays white in shade
  const S=C.stripe,L=C.slit,stripe=[],w=S.w,band=(y0,y1,ww)=>quad(stripe,at(-ww,y1,P.proud),at(ww,y1,P.proud),at(ww,y0,P.proud),at(-ww,y0,P.proud));
  band(L.y+L.h+S.slitGap,S.top,w);
  const Ck=C.cheeks;for(const side of [-1,1]){const x0=side*Ck.x,x1=side*(Ck.x-Ck.lean);quad(stripe,at(x0-Ck.w,Ck.top,P.proud),at(x0+Ck.w,Ck.top,P.proud),at(x1+Ck.w,Ck.bottom,P.proud),at(x1-Ck.w,Ck.bottom,P.proud));}
  add(3,K.red,core,stripe);
  const slit=[];for(const side of [-1,1]){const x0=0,x1=side*L.x;quad(slit,at(x0,L.y+L.h,P.proud*1.2),at(x1,L.y+L.h*.7,P.proud*1.2),at(x1,L.y-L.h*.7,P.proud*1.2),at(x0,L.y-L.h,P.proud*1.2));}
  add(3,K.slit,core,slit);
  const vents=[],V=C.vent;for(const side of [-1,1])for(const [x,y] of C.vents){const cx=x*side;quad(vents,at(cx-V.w,y+V.h,P.proud),at(cx+V.w,y+V.h,P.proud),at(cx+V.w,y-V.h,P.proud),at(cx-V.w,y-V.h,P.proud));}
  add(3,K.vent,core,vents);
}
// The empowered suit's own additions, after drawPowerSuit: a smooth helmet with one smoked visor
// band and a side module with a stub antenna, and a compact life-support pack with hoses to the
// chest and a dim amber status light. The helmet is bound to the Head bone around the rendered
// head (measured in its bind space) and encloses the mask and hair.
// Two helmets (Tim, 2026-12-27): `classic`, this smooth dome, kept exactly as it was for the suit worn with the Ascetic's Headdress
// (drawn as the head overlay over the gaunt body; he likes that look); and `skull`, smaller and shaped to the skull, for the suit
// worn without it (SUIT_HELMET_LOOK picks which; either can be given to either later). Each in the same four parts and 77 triangles.
const suitHelmClassic=[];kitTarget=suitHelmClassic;
{
  const HC=[0,2.19,-.055],HR=[.20,.225,.27],sides=8,lat=[-.55,-.05,.40,.85],ring=l=>Array.from({length:sides},(_,i)=>{const a=(i+.5)*Math.PI*2/sides;return[HC[0]+Math.cos(l)*Math.sin(a)*HR[0],HC[1]+Math.sin(l)*HR[1],HC[2]+Math.cos(l)*Math.cos(a)*HR[2]];}),rings=lat.map(ring),top=[HC[0],HC[1]+HR[1],HC[2]],shell=[];
  for(let r=0;r<rings.length-1;r++)for(let i=0;i<sides;i++){const j=(i+1)%sides;shell.push(rings[r][i],rings[r][j],rings[r+1][j],rings[r][i],rings[r+1][j],rings[r+1][i]);}
  for(let i=0;i<sides;i++)shell.push(rings.at(-1)[i],rings.at(-1)[(i+1)%sides],top);
  kitAdd(3,0x50565e,HC,shell);
  // Visor: a wrap of four facets just proud of the helmet across the front.
  const vis=(l,a,k=1.035)=>[HC[0]+Math.cos(l)*Math.sin(a)*HR[0]*k,HC[1]+Math.sin(l)*HR[1]*k,HC[2]+Math.cos(l)*Math.cos(a)*HR[2]*k],band=[];
  for(let i=0;i<4;i++){const a0=(-1+i/2)*1.05,a1=(-1+(i+1)/2)*1.05;band.push(vis(-.06,a0),vis(-.06,a1),vis(.24,a1),vis(-.06,a0),vis(.24,a1),vis(.24,a0));}
  kitAdd(3,0x15222a,HC,band);
  kitBox(3,0x3b4047,HC[0]-HR[0]*.98,HC[1]+.03,HC[2]-.02,.03,.05,.05,[]);
  kitAdd(3,0x2a2d32,[HC[0]-HR[0],HC[1]+.15,HC[2]],[[HC[0]-HR[0]*.98,HC[1]+.07,HC[2]-.03],[HC[0]-HR[0]*.98,HC[1]+.07,HC[2]-.005],[HC[0]-HR[0]*.98-.004,HC[1]+.24,HC[2]-.02]]);
}
// The skull helmet: eight-sided rings [y, rx, front, back, cz] (corners at the half-angles, so a flat face sits in front for the
// visor) from the jaw up, tapering in at the jaw and the crown, the back drawn in over his hair's knot (the head as drawn, measured:
// x ±.153, the face at +.155, the knot at -.277); the smoked visor across the four front facets; the side module, its stub antenna.
export const SUIT_SKULL_HELMET=Object.freeze({rings:Object.freeze([[1.99,.148,.205,.17,-.035],[2.13,.174,.225,.252,-.045],[2.27,.172,.235,.262,-.055],[2.35,.125,.17,.19,-.07]].map(r=>Object.freeze(r))),apex:Object.freeze([0,2.388,-.07]),
  visor:Object.freeze({y0:2.15,y1:2.205,out:1.035,angles:Object.freeze([-67.5,-22.5,0,22.5,67.5])}),module:Object.freeze({y:2.19,z:-.06,half:Object.freeze([.018,.034,.032])}),antenna:.13});
const suitHelmSkull=[];kitTarget=suitHelmSkull;
{
  const K=SUIT_SKULL_HELMET,HC=[0,2.19,-.055],ring=([y,rx,f,b,cz],a)=>{const s=Math.sin(a),c=Math.cos(a);return[s*rx,y,cz+c*(c>=0?f:b)];},R=K.rings.map(r=>Array.from({length:8},(_,i)=>ring(r,(i+.5)*Math.PI/4))),shell=[];
  for(let r=0;r<R.length-1;r++)for(let i=0;i<8;i++){const j=(i+1)%8;shell.push(R[r][i],R[r][j],R[r+1][j],R[r][i],R[r+1][j],R[r+1][i]);}
  for(let i=0;i<8;i++)shell.push(R.at(-1)[i],R.at(-1)[(i+1)%8],K.apex);
  kitAdd(3,0x50565e,HC,shell);
  // the visor: on the shell's facets between rings 1 and 2 (a point on a facet's chord where an angle falls between corners), pushed out
  const V=K.visor,at=(deg,y)=>{const t=(y-K.rings[1][0])/(K.rings[2][0]-K.rings[1][0]),k=(deg/45+8-.5+8)%8,i=Math.floor(k),w=k-i,j=(i+1)%8,p=(r)=>[R[r][i][0]+(R[r][j][0]-R[r][i][0])*w,R[r][i][2]+(R[r][j][2]-R[r][i][2])*w],a=p(1),b=p(2),x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t;return[x*V.out,y,HC[2]+(z-HC[2])*V.out];},band=[];
  for(let k=0;k+1<V.angles.length;k++){const a0=V.angles[k],a1=V.angles[k+1];band.push(at(a0,V.y0),at(a1,V.y0),at(a1,V.y1),at(a0,V.y0),at(a1,V.y1),at(a0,V.y1));}
  kitAdd(3,0x15222a,HC,band);
  const M=K.module,mx=-K.rings[1][1]*.97;kitBox(3,0x3b4047,mx,M.y,M.z,M.half[0],M.half[1],M.half[2],[]);
  kitAdd(3,0x2a2d32,[mx,M.y+.1,M.z],[[mx,M.y+M.half[1],M.z-.012],[mx,M.y+M.half[1],M.z+.008],[mx-.004,M.y+K.antenna,M.z-.004]]);
}
kitTarget=suitKit; // the pack and its hoses
kitBox(24,0x3a3f45,0,1.72,-.29,.125,.17,.075,['front']);
kitAdd(24,0xd39a58,[0,1.72,-.29],[[.05,1.82,-.367],[.09,1.82,-.367],[.09,1.85,-.367],[.05,1.82,-.367],[.09,1.85,-.367],[.05,1.85,-.367]],1.5);
for(const side of [-1,1]){
  const w=.018,a=[side*.13,1.66,-.26],b=[side*.215,1.70,-.06],c=[side*.15,1.80,.17],pt=p=>[[p[0],p[1]-w,p[2]],[p[0],p[1]+w,p[2]]],[a0,a1]=pt(a),[b0,b1]=pt(b),[c0,c1]=pt(c);
  kitAdd(24,0x202328,[0,1.74,-.02],[a0,a1,b1,a0,b1,b0,b0,b1,c1,b0,c1,c0]);
}
// The suit's plates, rebuilt as solid shells like the standard kit (Tim, 2026-11-11): a graphite
// breastplate carrying the amber sigil, a collar, pauldrons, thigh plates and greaves with knee
// plates. Same bones and colours as the earlier card overlay; every plate now has a rim.
const suitArmor=[];kitTarget=suitArmor;
kitShell(24,G,B,1,[[1.935,0,-.02,.20,.20,.78],[1.765,0,-.02,.22,.20,1],[1.585,0,-.02,.205,.195,.82]],[-52,-18,18,52],.03,.026);
for(const part of armor)if(part.color===A)kitAdd(24,A,[0,1.76,-.02],part.vertices.map(v=>[v[0],v[1],v[2]-.012]));
for(const part of armor)if(part.node===4)kitAdd(4,part.color,[0,1.76,-.02],part.vertices);
for(const [side,node] of [[1,12],[-1,22]])kitShell(node,G,B,side,[[1.88,side*.36,-.01,.075,.10],[1.67,side*.38,-.01,.11,.13]],[-50,30,110],.03,.022);
for(const [side,thigh,shin] of [[1,30,29],[-1,32,31]]){
  kitShell(thigh,G,B,side,[[1.17,side*.165,-.03,.11,.145],[.88,side*.165,-.03,.10,.135]],[-18,40,98],.03,.024);
  kitShell(shin,G,B,side,[[.60,side*.19,-.01,.12,.13],[.29,side*.185,-.01,.10,.11]],[-60,8,76],.035,.024,null,false);
}
kitTarget=kit;
for(const part of [...kit,...suitHelmClassic,...suitHelmSkull,...suitKit,...suitArmor,...crystalKit,...wraithKit,...asceticKit,...asceticKitF.filter(p=>!asceticKit.includes(p))]){const v=part.vertices,c=part.core;for(let i=0;i<v.length;i+=3){const a=v[i],b=v[i+1],d=v[i+2],ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],wx=d[0]-a[0],wy=d[1]-a[1],wz=d[2]-a[2],nx=uy*wz-uz*wy,ny=uz*wx-ux*wz,nz=ux*wy-uy*wx,mx=(a[0]+b[0]+d[0])/3-c[0],my=(a[1]+b[1]+d[1])/3-c[1],mz=(a[2]+b[2]+d[2])/3-c[2];if(nx*mx+ny*my+nz*mz<0){v[i+1]=d;v[i+2]=b;}}}
export const CLOSE_VIEW_POWER_SUIT_ARMOR = Object.freeze(suitArmor.map(({node,color,vertices})=>Object.freeze({node,color,vertices:Object.freeze(vertices)})));
export const CLOSE_VIEW_POWER_SUIT_ARMOR_TRIANGLES = suitArmor.reduce((n,p)=>n+p.vertices.length/3,0);
export const CLOSE_VIEW_WAYFARER_KIT = Object.freeze(kit.map(({node,color,glow,vertices})=>Object.freeze({node,color,glow,vertices:Object.freeze(vertices)})));
export const CLOSE_VIEW_WAYFARER_KIT_TRIANGLES = kit.reduce((n,p)=>n+p.vertices.length/3,0);
export const CLOSE_VIEW_CRYSTAL_KIT = Object.freeze(crystalKit.map(({node,color,glow,vertices})=>Object.freeze({node,color,glow,vertices:Object.freeze(vertices)})));
export const CLOSE_VIEW_CRYSTAL_KIT_TRIANGLES = crystalKit.reduce((n,p)=>n+p.vertices.length/3,0);
// Each vertex [x, y, z, boneA, boneB, weightB] (the orientation pass above swaps whole vertices, so the bones stay with them); a
// coat vertex adds [column, row] (close-view-hero.ts fits the coat to each body's own skin from them, once).
export const CLOSE_VIEW_WRAITH_KIT = Object.freeze(wraithKit.map(({node,color,glow,vertices})=>Object.freeze({node,color,glow,blend:true,vertices:Object.freeze(vertices.map(v=>Object.freeze(v.length>=6?v.slice():[...v,node,node,0])))})));
export const CLOSE_VIEW_WRAITH_KIT_TRIANGLES = wraithKit.reduce((n,p)=>n+p.vertices.length/3,0);
const freezeKit=(list)=>Object.freeze(list.map(({node,color,glow,vertices})=>Object.freeze({node,color,glow,vertices:Object.freeze(vertices)})));
// Which helmet each case wears (Tim, 2026-12-27): the suit on its own the skull helmet; with the Ascetic's Headdress the classic dome,
// exactly as before. Set `headdress` to 'skull' to give that combination the new helmet too (or `plain` to 'classic' to undo it).
export const SUIT_HELMET_LOOK = Object.freeze({ plain: 'skull', headdress: 'classic' });
export const CLOSE_VIEW_SUIT_HELMETS = Object.freeze({ classic: freezeKit(suitHelmClassic), skull: freezeKit(suitHelmSkull) });
export const CLOSE_VIEW_SUIT_KIT = Object.freeze([...CLOSE_VIEW_SUIT_HELMETS[SUIT_HELMET_LOOK.plain], ...freezeKit(suitKit)]); // the helmet, then the pack
export const CLOSE_VIEW_SUIT_KIT_TRIANGLES = CLOSE_VIEW_SUIT_KIT.reduce((n,p)=>n+p.vertices.length/3,0);
// The suit's kit split at the neck (suit-looks.ts, Tim 2026-12-24): its helmet (the Head-bone parts; since 2026-12-27 the helmet the
// Headdress combination wears, SUIT_HELMET_LOOK.headdress) and the rest (the life-support
// pack and its hoses). With the Ascetic's Headdress worn in the suit, the gaunt body takes the suit's place and the helmet is drawn
// as the head overlay; with the crystal mask worn in it, the pack is the kit and the crystal takes the helmet's place. The same part
// objects as CLOSE_VIEW_SUIT_KIT (so her head's re-fit, close-view-hero.ts sculptOverlays, already covers them).
export const CLOSE_VIEW_SUIT_HELMET = CLOSE_VIEW_SUIT_HELMETS[SUIT_HELMET_LOOK.headdress];
export const CLOSE_VIEW_SUIT_PACK_KIT = Object.freeze(CLOSE_VIEW_SUIT_KIT.filter(p=>p.node!==3));
// The head overlays (close-view-hero.ts input.headKit): one is drawn at most, in one room of HEAD_OVERLAY_TRIANGLES (the largest).
export const CLOSE_VIEW_HEAD_KITS = Object.freeze({ clamp: CLOSE_VIEW_CLAMP_HEAD, crystalMask: CLOSE_VIEW_CRYSTAL_MASK_HEAD, helmet: CLOSE_VIEW_SUIT_HELMET, ...HEAD_PIECE_KITS }); // ...: the Antler Crest and the Bloomhead (head-pieces.ts), in the same room
export const HEAD_OVERLAY_TRIANGLES = Math.max(...Object.values(CLOSE_VIEW_HEAD_KITS).map(k=>k.reduce((n,p)=>n+p.vertices.length/3,0)));

// Ember Form grows into a guarded striking form. Curved cinder plates and flame crests change its
// outline; the hot seams remain readable when reduced motion suppresses secondary sway.
const emberForm = [
  part(verticalLoft([[0,.19,-.31],[-.01,.29,-.08],[-.03,.25,.24],[-.06,.15,.37]],6),0,0,1.13,1,1,1,emberDark,0,0,1.13,0,true),
  part(ellipsoid(6,2),.04,0,1.66,.22,.23,.25,emberDark,0,.04,1.66,0,true),
  part(ringLoft([[0,.13,-.04],[.12,.10,.03],[.25,.02,.08]],4),.23,0,1.64,1,1,1,ember),
  block(.27,-.07,1.67,.018,.035,.035,emberHot), block(.27,.07,1.67,.018,.035,.035,emberHot),
  ...legs(emberDark,1.14).filter((_,i)=>i%2===0),
];
for (const side of [-1,1]) emberForm.push(
  part(curvedTube([[0,side*.30,1.47,.12],[.05,side*.42,1.15,.10],[.19,side*.45,.88,.08]],4),0,0,0,1,1,1,emberDark,side*2,0,1.48),
  part(bevel,.24,side*.46,.84,.16,.13,.18,ember,side*2,0,1.48,-.08,true),
);

// The skiff (renderer.ts drawSkiff), drawn on the water under the Wayfarer aboard in Close View (close-view-player-presentation.ts
// CLOSE_VIEW_WATER.boat): an open clinker hull, a pointed bow (+X) and a square transom, floorboards and a thwart. Below the
// waterline the scene cuts it (close-view-gl.ts u_water), so it sits in the sea rather than on it.
const skiffWood = 0x6b4a2f, skiffDark = 0x4a3220, skiffFloor = 0x8a6a45;
const skiffStations = [[-.8, .30], [-.52, .42], [-.15, .47], [.22, .45], [.55, .33], [.84, .015]];
const skiffRing = ([x, w]) => [[x, -w, .36], [x, -w * .78, .1], [x, 0, -.04], [x, w * .78, .1], [x, w, .36]];
const skiffHull = [];
for (let i = 0; i < skiffStations.length - 1; i++) { const a = skiffRing(skiffStations[i]), b = skiffRing(skiffStations[i + 1]);
  for (let k = 0; k < 4; k++) skiffHull.push([a[k], b[k], b[k + 1]], [a[k], b[k + 1], a[k + 1]]); }
const skiffTransom = (() => { const r = skiffRing(skiffStations[0]); return [[r[0], r[2], r[1]], [r[0], r[4], r[2]], [r[2], r[4], r[3]]]; })();
const skiff = [part(skiffHull, 0, 0, 0, 1, 1, 1, skiffWood), part(skiffTransom, 0, 0, 0, 1, 1, 1, skiffDark),
  block(-.02, 0, .12, .66, .3, .02, skiffFloor), block(-.18, 0, .27, .05, .4, .025, skiffDark), block(.5, 0, .25, .04, .26, .02, skiffDark)];
export const CLOSE_VIEW_SKIFF_MODEL = Object.freeze(skiff);

// The robot's viewport with a head look (suit-looks.ts robotHead; Tim 2026-12-24: "you can pretty much see your character while
// you're in the robot"): her head as it is seen through the glass, in the glass cap's own triangles (its eight and the highlight's
// two), so the variant costs what the robot does. `crystal`: the crystal mask: the cap pushed out into a faceted crystal, its facets
// pale and deep in turn, and two cuts of light for eyes in place of the highlight. `ascetic`: the Ascetic's Headdress: the gold
// ceremonial mask's serene face filling the viewport, in two golds, and its closed eyes (a dark lid each) in place of the highlight.
// Not form keys (CLOSE_VIEW_PLAYER_FORM_MODELS keeps its four): close-view-models.ts adds them as `playerRobot:~<head>` and each
// held profile's `playerRobot:<profile>~<head>`.
export const CLOSE_VIEW_ROBOT_HEAD_LOOK = Object.freeze({ crystal: Object.freeze({ pale: 0xcdeaf8, deep: 0x5f93c4, eye: 0xf4fbff, push: 1.1 }), ascetic: Object.freeze({ gold: 0xd9a53a, goldDark: 0x9a6a1c, lid: 0x5a3a0c, push: 1.0 }),
  antlerCrest: Object.freeze({ pale: 0xe4d9bf, deep: 0x4a3423, eye: 0x4fb83a, push: 1.06 }), bloomhead: Object.freeze({ pale: 0x2fb7c4, deep: 0x3d3f8c, eye: 0xff7ccf, push: 1.12 }) }); // the crafted head pieces (head-pieces.ts): the deer's skull in its hood (2026-12-27), and the Lumen growth, with their light for eyes
const robotHead=(a,b,eyes)=>{const cap=capFan(8,.3047),A=[],B=[];cap.forEach((t,i)=>{const q=t.map(v=>v[0]===1&&v[1]===0&&v[2]===0?[a.push,0,0]:v);(i%2?B:A).push(q);});
  return robot.map((p,i)=>i===2?null:i===3?part(eyes,0,0,0,1,1,1,a.eye??a.lid):p).flatMap(p=>p?[p]:[part(A,-.424,0,PC,1,1,1,a.pale??a.gold),part(B,-.424,0,PC,1,1,1,a.deep??a.goldDark)]);};
const robotEyes=(x,z,h)=>[-1,1].map(side=>{const a=[x,side*.05,PC+z+h],b=[x,side*.13,PC+z+h*.4],c=[x,side*.09,PC+z-h];return side>0?[a,c,b]:[a,b,c];}); // wound to face forward (+X)
// The boss helmets (boss-helmet-looks.ts, 2026-12-27; with the head toggle on, cosmetics.ts headOverGear): the viewport in the
// helmet's two main colours and its accent where the eyes are (BOSS_HELMET_ROBOT_LOOK), as the crystal mask's is; keyed by the helmet's id.
export const CLOSE_VIEW_ROBOT_HEADS = Object.freeze({ crystal: Object.freeze(robotHead(CLOSE_VIEW_ROBOT_HEAD_LOOK.crystal,null,robotEyes(.625,.07,.025))), ascetic: Object.freeze(robotHead(CLOSE_VIEW_ROBOT_HEAD_LOOK.ascetic,null,robotEyes(.585,.06,.022))),
  antlerCrest: Object.freeze(robotHead(CLOSE_VIEW_ROBOT_HEAD_LOOK.antlerCrest,null,robotEyes(.6,.065,.022))), bloomhead: Object.freeze(robotHead(CLOSE_VIEW_ROBOT_HEAD_LOOK.bloomhead,null,robotEyes(.63,.07,.025))),
  ...Object.fromEntries(Object.entries(BOSS_HELMET_ROBOT_LOOK).map(([id,a])=>[id,Object.freeze(robotHead(a,null,robotEyes(.6,.065,.023)))])) });
export const CLOSE_VIEW_PLAYER_FORM_MODELS = Object.freeze({
  playerIronFists: ironFists,
  playerRobot: robot,
  playerPowerSuit: powerSuit,
  playerEmberForm: emberForm,
});

export { CLOSE_VIEW_PLAYER_FORM_PROFILES } from './close-view-player-presentation.js?v=r1522-b6e4a30088b9';
// The Ascetic's Headdress kits (his, and hers with her band's tail). The mask's parts lead (`group` 'mask'); the cloth's flaps and
// tail are two-bone (`blend`) parts; `shade` is a part's shade per vertex (its `fade` down the cloth, after the winding is set).
const asceticFreeze=(list)=>Object.freeze(list.map(({node,color,glow,vertices,group,blend,fade})=>{const shade=fade?Object.freeze(vertices.map(v=>{const [y0,y1,a,b,crease=0]=fade,t=Math.max(0,Math.min(1,(y0-v[1])/(y0-y1)));return (a+(b-a)*t)*(1-crease*t*(1-Math.min(1,Math.abs(v[0])/.1)));})):null; // `crease`: the cloth sags darker down its middle
  return Object.freeze({node,color,glow,group,...(blend?{blend:true}:{}),...(shade?{shade}:{}),vertices:Object.freeze(vertices.map(v=>Object.freeze(blend?v.slice():v.slice(0,3))))});}));
export const CLOSE_VIEW_ASCETIC_KIT = asceticFreeze(asceticKit);
export const CLOSE_VIEW_ASCETIC_KIT_TRIANGLES = asceticKit.reduce((n,p)=>n+p.vertices.length/3,0);
export const CLOSE_VIEW_ASCETIC_KIT_F = asceticFreeze(asceticKitF);
export const CLOSE_VIEW_ASCETIC_KIT_F_TRIANGLES = asceticKitF.reduce((n,p)=>n+p.vertices.length/3,0);
// The mask group (the leading parts of both kits) and the kits without it, for a head piece worn in the mask's place.
export const CLOSE_VIEW_ASCETIC_MASK_PARTS = CLOSE_VIEW_ASCETIC_KIT.findIndex(p=>p.group!=='mask');
export const CLOSE_VIEW_ASCETIC_MASK_TRIANGLES = CLOSE_VIEW_ASCETIC_KIT.slice(0,CLOSE_VIEW_ASCETIC_MASK_PARTS).reduce((n,p)=>n+p.vertices.length/3,0);
export const CLOSE_VIEW_ASCETIC_BODY_KIT = Object.freeze(CLOSE_VIEW_ASCETIC_KIT.slice(CLOSE_VIEW_ASCETIC_MASK_PARTS));
export const CLOSE_VIEW_ASCETIC_BODY_KIT_F = Object.freeze(CLOSE_VIEW_ASCETIC_KIT_F.slice(CLOSE_VIEW_ASCETIC_MASK_PARTS));
// Callow's suit's kit (one bone a piece, as the standard kit).
export const CLOSE_VIEW_CALLOW_KIT = Object.freeze(callowKit.map(({node,color,glow,vertices})=>Object.freeze({node,color,glow,vertices:Object.freeze(vertices)})));
export const CLOSE_VIEW_CALLOW_KIT_TRIANGLES = callowKit.reduce((n,p)=>n+p.vertices.length/3,0);
// The Likeness (cosmetics.ts 'likeness:armour', Tim 2026-12-11: the porcelain mask and mantle Dorcas fires from a warden's mould in the
// Calcine): Callow's kit and faceted plate (the same pieces and vertices, so the same triangles and the same head fit), recoloured in
// white porcelain: the bone pieces glazed white, the red rims a pale grey-white, the stripe down the plate's ridge a thin red seam
// (the city's joins), the slit and vents dark. The hero shader glazes the body (close-view-hero-gl.ts u_body 5).
export const CLOSE_VIEW_LIKENESS = Object.freeze({ colors: Object.freeze({ glaze: 0xf3f0ea, rim: 0xd8d2c8, seam: 0x9a1c28, slit: 0x1f1c20, vent: 0x5a5458 }) });
const LIKENESS_RECOLOR=(()=>{const K=CLOSE_VIEW_CALLOW.colors,L=CLOSE_VIEW_LIKENESS.colors;return new Map([[K.bone,L.glaze],[K.red,L.rim],[K.slit,L.slit],[K.vent,L.vent]]);})();
export const CLOSE_VIEW_LIKENESS_KIT = Object.freeze(CLOSE_VIEW_CALLOW_KIT.map((p,i)=>{const head=p.node===3,color=head&&p.color===CLOSE_VIEW_CALLOW.colors.red?CLOSE_VIEW_LIKENESS.colors.seam:LIKENESS_RECOLOR.get(p.color)??p.color;return Object.freeze({node:p.node,color,glow:p.glow,vertices:p.vertices});}));
export const CLOSE_VIEW_LIKENESS_KIT_TRIANGLES = CLOSE_VIEW_LIKENESS_KIT.reduce((n,p)=>n+p.vertices.length/3,0);
// The Watcher's Mantle (cosmetics.ts 'mantle:armour'; the Watcher's arc, step 10): "the suit with the face covering gone and the open eye
// where the face was". Callow's kit and plate (the same pieces and vertices, so the same triangles and the same head fit), recoloured:
// the kit back in the Wayfarer's own plate and bronze; on the face the plate, its stripe, its cheek bars and its vents gone to the dark
// behind them, and the slit across the eyes lit pale: one long open eye.
export const CLOSE_VIEW_MANTLE = Object.freeze({ colors: Object.freeze({ dark: 0x07060c, eye: 0xece6ff }), eyeGlow: 2.4 });
const MANTLE_RECOLOR=(()=>{const K=CLOSE_VIEW_CALLOW.colors;return new Map([[K.bone,KIT.plate],[K.red,KIT.rim]]);})();
export const CLOSE_VIEW_MANTLE_KIT = Object.freeze(CLOSE_VIEW_CALLOW_KIT.map((p)=>{const K=CLOSE_VIEW_CALLOW.colors,M=CLOSE_VIEW_MANTLE,head=p.node===3,eye=head&&p.color===K.slit,color=head?(eye?M.colors.eye:M.colors.dark):MANTLE_RECOLOR.get(p.color)??p.color;return Object.freeze({node:p.node,color,glow:eye?M.eyeGlow:head?1:p.glow,vertices:p.vertices});}));
export const CLOSE_VIEW_MANTLE_KIT_TRIANGLES = CLOSE_VIEW_MANTLE_KIT.reduce((n,p)=>n+p.vertices.length/3,0);
