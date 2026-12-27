// The boss armour skins' looks (Tim, 2026-12-27: "some of these bosses can... give you things you can craft cosmetics from... armour
// skins... they're mostly looks"). Three Wardrobe armour skins, crafted from boss materials (boss-skins.ts holds the recipes and the
// drops; cosmetics.ts COSMETIC_CRAFTED the Wardrobe entries). Presentation only: no rule, stat, damage or generator reads anything here.
//   foldknight  the Unfolder's Net Fragments: an original knight-mecha frame. Pale limestone plates on a graphite under-frame, gold
//               seams laid as the Unfolder's own unfolded net (the cross of six squares) across the breastplate, a white-gold core at
//               its heart, a faceted helm with one lit visor slit and a crest fin, broad angular pauldrons, and two launcher pods
//               of missile tubes on its back. Worn, it also takes the power suit's place (suit-looks.ts: "a different version of the
//               power suit").
//   seraph      the Wandering Belfry's Stones: angelic plate, not a robe. Polished gold with white enamel at the breast, collar, cuffs,
//               tassets and knees, scale-feather engraving, a bell on the breastplate and a small bell at the collar, a winged
//               circlet, and classical feathered wings (white primaries, gold coverts).
//   hoopward    the Hoopwarden's Hoop Shards: interlocking bronze hoop bands round the body, arms and legs, bone hoops at the hips
//               and knees, small eyes set in the bands as on the wheel's rim, a burning eye ringed twice on the breast, ember light
//               in the grooves, ring pauldrons, a gorget ring, a bronze circlet with a fire eye, and a wheel on the back with its
//               own burning hub.
// Both views: Close View paints the body on its bind positions (bossSkinGlsl: the hero shader's u_body BOSS_SKIN_SHADE_FROM + index,
// the relic armour's way, so every mark rides the skin and costs no triangle) and draws a kit of its own in place of the standard
// kit (boss-skin-kits.ts); Standard View draws the sprite's rects in the look's colours with its own marks (drawBossSkinStd, called
// through relic-armor-looks.ts drawRelicArmorStd). Each look also has a bare-headed variant (`Bare`: no helm or circlet) for a head
// piece worn over it (the crystal mask, the Skull Clamp; suit-looks.ts frameHeadLook).
// Original designs throughout. Pure data and strings: no DOM, no GL, no allocation after load.

const F = (o) => Object.freeze(o), A = (...v) => Object.freeze(v);
export const BOSS_SKIN_IDS = Object.freeze(['foldknight', 'seraph', 'hoopward']);
export const BOSS_SKIN_SHADE_FROM = 18; // u_body 18..20 in BOSS_SKIN_IDS order (7-17 the relic armour's, relic-armor-looks.ts)
// The Close View kits' names (boss-skin-kits.ts; merged into relic-armor-kits.ts RELIC_KITS so the overlay loop draws them).
export const bossKitName = (id, bare = false) => `boss${id[0].toUpperCase()}${id.slice(1)}${bare ? 'Bare' : ''}`;

// `close`: the hero shader's numbers (linear 0..1 colours; bind space as relic-armor-looks.ts: y up from the soles, x to her left,
// z forward, the T-posed arms along x: shoulder |x| .32, elbow .71, wrist 1.1); `std`: the Standard View's colours.
export const BOSS_SKIN_LOOKS = F({
  foldknight: F({ name: 'Foldknight frame',
    close: F({ stone: F({ lo: A(.36, .34, .3), hi: A(.86, .82, .74) }), spec: .45, frame: F({ lo: A(.035, .04, .05), hi: A(.17, .18, .21) }),
      gold: A(.95, .74, .3), glow: .75, core: A(1.0, .95, .78), coreGlow: 1.6,
      // the net: square cells of `cell` on the breastplate, centred at `y` (his; hers `yF`), the cross of six (cube net); seam half width
      net: F({ cell: .085, y: 1.66, yF: 1.62, w: .0048 }), coreSize: A(.036, .05),
      lame: F({ arm: .085, leg: .09, back: .11, abs: .068 }), waist: A(1.21, 1.32), elbow: A(.63, .77), knee: A(.55, .66), sole: .04, lens: A(1.0, .86, .5), belt: A(.08, .09, .11) }),
    std: F({ stone: '#d8d1c1', stoneShade: '#a9a193', frame: '#34373e', gold: '#f0c75e', core: '#fff6d6', visor: '#1c1a16', visorGlow: '#ffe39a',
      pod: '#b9b2a4', podShade: '#7d776c', hole: '#17140f' }) }),
  seraph: F({ name: 'Chimewing Seraph',
    close: F({ gold: F({ lo: A(.22, .12, .03), hi: A(.9, .64, .22) }), spec: .85, white: F({ lo: A(.6, .58, .55), hi: A(.98, .97, .94) }),
      engrave: A(.42, .27, .07), bell: A(1.0, .86, .5), bellGlow: .55,
      // the breastplate's white inset: from `top` down to its point at `tip`, `wide` across at the top (his; hers `F`)
      inset: F({ top: 1.93, tip: 1.5, wide: .15, topF: 1.95, tipF: 1.56, wideF: .13 }), bellAt: A(1.74, 1.79), // the bell's centre y (his, hers)
      collar: A(1.92, 1.99), cuff: A(.98, 1.07), bicep: A(.47, .53), knee: A(.56, .66), bootCuff: A(.3, .37), scale: .05, lens: A(.75, .88, 1.0), belt: A(.9, .75, .4) }),
    std: F({ gold: '#d9a83a', goldShade: '#a87a22', white: '#f4f0e6', whiteShade: '#cbc4b4', wing: '#f8f6f0', wingShade: '#d6cfc0', covert: '#e0b552', bell: '#ffe08a', bellDark: '#8a5e18' }) }),
  hoopward: F({ name: 'Hoopward harness',
    close: F({ bronze: F({ lo: A(.16, .09, .035), hi: A(.7, .48, .22) }), spec: .55, bone: F({ lo: A(.5, .45, .36), hi: A(.93, .88, .76) }), char: A(.07, .04, .025),
      ember: A(1.0, .38, .08), emberGlow: .55, fire: F({ core: A(1.0, .95, .66), mid: A(1.0, .58, .08), edge: A(.85, .18, .08), slit: A(.04, .015, .005) }), fireGlow: 1.4,
      iris: A(.8, .5, .15),
      // the bands: trunk from y0 to y1 every `trunk`, arms every `arm` along x, legs every `leg`; the groove's share of a band
      band: F({ y0: 1.3, y1: 1.95, trunk: .085, arm: .07, leg: .085, groove: .13 }), hips: A(1.02, 1.3), boneHip: A(1.12, 1.19), knee: A(.585, .635),
      eye: F({ y: 1.66, yF: 1.62, rx: .078, ry: .04, ring: A(.094, .114) }), studs: .11, lens: A(1.0, .55, .15), belt: A(.3, .16, .06) }),
    std: F({ bronze: '#b98a3e', bronzeLit: '#e6bd6a', bronzeDark: '#6e4a22', bone: '#e9dcc0', fire: '#ffa21c', fireCore: '#fff2a8', slit: '#0c0402', char: '#2a1a0c' }) }),
});
export const bossSkinLook = (id) => (typeof id === 'string' && Object.hasOwn(BOSS_SKIN_LOOKS, id) ? BOSS_SKIN_LOOKS[id] : null);
// The Standard View look a skin wears (cosmetics.ts COSMETIC_CRAFTED std.armour): the relic armour's slot, so the renderer's relic
// branch draws it (relic-armor-looks.ts drawRelicArmorStd hands it to drawBossSkinStd); `helm` false for the bare-headed variant.
export const BOSS_SKIN_STD = Object.freeze(Object.fromEntries(BOSS_SKIN_IDS.map((id) => [id, F({
  full: F({ relic: F({ id, boss: true, helm: true, ...BOSS_SKIN_LOOKS[id].std }) }),
  bare: F({ relic: F({ id, boss: true, helm: false, ...BOSS_SKIN_LOOKS[id].std }) }) })])));

// ---------------------------------------------------------------- Close View: the shader text (after relicArmorGlsl: its rl* helpers)
const glf = (n) => { const t = Number(n).toFixed(4), u = t.includes('.') ? t : t + '.0'; return Number(n) < 0 ? `(${u})` : u; }, glv = (a) => `vec3(${a.map(glf).join(',')})`;
export function bossSkinGlsl() {
  const fk = BOSS_SKIN_LOOKS.foldknight.close, se = BOSS_SKIN_LOOKS.seraph.close, ho = BOSS_SKIN_LOOKS.hoopward.close, N = fk.net, I = se.inset, Bd = ho.band, E = ho.eye;
  const L = (k) => glv(BOSS_SKIN_LOOKS[k].close.lens), Bt = (k) => glv(BOSS_SKIN_LOOKS[k].close.belt);
  return `
// 1 the Foldknight frame (u_body ${BOSS_SKIN_SHADE_FROM})
bool bsNet(float i,float j){ return (abs(i)<.5&&j>-2.5&&j<1.5)||(abs(abs(i)-1.0)<.5&&abs(j)<.5); } // the cube's net: a column of four, a square either side of the second
vec3 bsFold(vec3 c,float l,float turn,vec3 B,float ax,float hand,float near){
  float arm=step(.36,ax)*step(1.6,B.y), front=smoothstep(.04,.1,B.z), back=smoothstep(-.06,-.14,B.z);
  vec3 plate=mix(${glv(fk.stone.lo)},${glv(fk.stone.hi)},smoothstep(.05,.95,turn))*(.9+.2*smoothstep(.05,.4,l))+rlSpec(24.0)*${glf(fk.spec)}+vec3(.04,.04,.05)*pow(1.0-turn,3.0);
  vec3 frame=mix(${glv(fk.frame.lo)},${glv(fk.frame.hi)},smoothstep(0.0,.9,turn))+rlSpec(40.0)*.25;
  float seam=0.0, under=0.0, groove=0.0, core=0.0;
  if(arm>.5){
    under=rlBand(ax,${glf(fk.elbow[0])},${glf(fk.elbow[1])});
    groove=max(groove,rlLine((fract(ax/${glf(fk.lame.arm)})-.5)*${glf(fk.lame.arm)},.003)*step(ax,${glf(fk.elbow[0])})); // the upper arm's lames
    seam=max(seam,rlLine(ax-${glf(fk.elbow[1])}-.012,.0035)); seam=max(seam,rlLine(rlArmAng(B),.035)*step(${glf(fk.elbow[1])},ax)*step(ax,1.06)); // the vambrace's rim and its gold ridge
    groove=max(groove,rlLine(ax-1.06,.004));
  } else if(B.y>1.02){
    under=rlBand(B.y,${glf(fk.waist[0])},${glf(fk.waist[1])});
    float ny=mix(${glf(N.y)},${glf(N.yF)},u_female), u=B.x/${glf(N.cell)}, v=(B.y-ny)/${glf(N.cell)}, i=floor(u+.5), j=floor(v+.5);
    if(front>0.0&&bsNet(i,j)){ float du=abs(fract(u)-.5)*${glf(N.cell)}, dv=abs(fract(v)-.5)*${glf(N.cell)}; seam=max(seam,front*max(rlLine(du,${glf(N.w)}),rlLine(dv,${glf(N.w)})));
      plate*=1.0+.06*front*(1.0-2.0*abs(fract(u)-.5))*(1.0-2.0*abs(fract(v)-.5)); } // each face of the net a little proud
    vec2 q=vec2(ax/${glf(fk.coreSize[0])},abs(B.y-ny)/${glf(fk.coreSize[1])}); core=front*(1.0-rlStep(q.x+q.y-1.0)); // the white-gold core: an octahedron seen face-on
    if(B.y>${glf(fk.waist[1])}&&B.y<1.5&&ax<.18) groove=max(groove,front*rlLine((fract((B.y-${glf(fk.waist[1])})/${glf(fk.lame.abs)})-.5)*${glf(fk.lame.abs)},.003)); // the abdomen's plates
    if(B.y>${glf(fk.waist[1])}) groove=max(groove,back*rlLine((fract(B.y/${glf(fk.lame.back)})-.5)*${glf(fk.lame.back)},.0035)); // the backplate's lames
    under=max(under,back*(1.0-rlStep(abs(B.x)-.03))*rlBand(B.y,1.33,1.95)); // the spine frame
    seam=max(seam,rlLine(ax-.2,.003)*step(${glf(fk.waist[1])},B.y)*(1.0-front)); // the side seams
    if(B.y<${glf(fk.waist[0])}) groove=max(groove,rlLine(B.y-1.1,.004)); // the hip plate's lower lame
  } else {
    under=rlBand(B.y,${glf(fk.knee[0])},${glf(fk.knee[1])});
    if(B.y>${glf(fk.knee[1])}) groove=max(groove,rlLine((fract(B.y/${glf(fk.lame.leg)})-.5)*${glf(fk.lame.leg)},.003));
    seam=max(seam,rlLine(rlLegAng(B,ax),.06)*step(.12,B.y)); // gold down the outer leg
    if(B.y<${glf(fk.knee[0])}&&B.y>.12) seam=max(seam,rlLine(rlLegAng(B,ax)-1.5708,.05)*.8); // and down the greave's front
    if(B.y<.12) groove=max(groove,rlLine(B.y-.08,.004));
    if(B.y<${glf(fk.sole)}) under=1.0;
  }
  vec3 col=mix(plate,frame*(1.0+.18*near*step(.5,fract(B.y*55.0+ax*40.0))),under); // the under-frame's ribbing
  col*=1.0-.5*groove*mix(.5,1.0,near);
  vec3 gl=${glv(fk.gold)}*(.55+.6*turn)+rlSpec(30.0)*.4; float s=seam*mix(.55,1.0,near);
  col=mix(col,gl,s*.9); g_emit+=${glv(fk.gold)}*s*${glf(fk.glow)};
  col=mix(col,${glv(fk.core)},core); g_emit+=${glv(fk.core)}*core*${glf(fk.coreGlow)};
  return mix(col,frame*1.1+${glv(fk.gold)}*.12*step(.88,fract(ax*30.0)),hand); // the gauntlets: graphite, a glint of gold on the knuckles
}
// 2 the Chimewing Seraph (u_body ${BOSS_SKIN_SHADE_FROM + 1})
vec3 bsSeraph(vec3 c,float l,float turn,vec3 B,float ax,float hand,float near){
  float arm=step(.36,ax)*step(1.6,B.y), front=smoothstep(.04,.1,B.z), back=smoothstep(-.06,-.14,B.z);
  vec3 gold=mix(${glv(se.gold.lo)},${glv(se.gold.hi)},smoothstep(0.0,.95,turn))*(.88+.22*smoothstep(.05,.45,l))+rlSpec(44.0)*${glf(se.spec)}+vec3(.12,.08,.02)*pow(1.0-turn,3.0);
  vec3 white=mix(${glv(se.white.lo)},${glv(se.white.hi)},smoothstep(0.0,.9,turn))+rlSpec(30.0)*.25;
  float w=0.0, edge=0.0, eng=0.0, bell=0.0;
  if(arm>.5){
    w=max(w,rlBand(ax,${glf(se.bicep[0])},${glf(se.bicep[1])})); w=max(w,rlBand(ax,${glf(se.cuff[0])},${glf(se.cuff[1])}));
    edge=max(edge,rlLine(ax-${glf(se.cuff[0])},.003)); edge=max(edge,rlLine(ax-${glf(se.bicep[0])},.003)); edge=max(edge,rlLine(ax-${glf(se.bicep[1])},.003));
    float fl=rlArmAng(B); if(ax>.78&&ax<${glf(se.cuff[0])}){ float t=fract((ax-.78)/.05); eng=max(eng,rlLine(abs(fl)-.25*t,.03)*step(abs(fl),.5)); } // fletching down the vambrace's top
  } else if(B.y>1.02){
    float top=mix(${glf(I.top)},${glf(I.topF)},u_female), tip=mix(${glf(I.tip)},${glf(I.tipF)},u_female), wide=mix(${glf(I.wide)},${glf(I.wideF)},u_female);
    float hw=wide*clamp((B.y-tip)/(top-tip),0.0,1.0), ins=front*(1.0-rlStep(ax-hw))*rlBand(B.y,tip,top);
    w=max(w,ins); edge=max(edge,front*rlLine(ax-hw,.0045)*rlBand(B.y,tip,top));
    w=max(w,rlBand(B.y,${glf(se.collar[0])},${glf(se.collar[1])})*step(ax,.24)); edge=max(edge,rlLine(B.y-${glf(se.collar[0])},.003)*step(ax,.24));
    // the bell on the breastplate's white inset: a crown, a waist, a flared mouth, its clapper below
    float by=mix(${glf(se.bellAt[0])},${glf(se.bellAt[1])},u_female), t=(B.y-by)/.065; // -1 the mouth .. 1 the crown
    float bw=mix(.05,.024,smoothstep(-1.0,1.0,t))+.016*(1.0-smoothstep(-1.0,-.55,t));
    bell=front*(1.0-rlStep(ax-bw))*rlBand(t,-1.0,1.0); bell=max(bell,front*(1.0-rlStep(length(vec2(B.x,B.y-by+.078))-.012)));
    // scale-feathers engraved on the gold elsewhere
    if(ins<.5){ float row=floor(B.y/${glf(se.scale)}); vec2 q=vec2(rlTrunkArc(B)/${glf(se.scale)}+.5*mod(row,2.0),fract(B.y/${glf(se.scale)})); eng=max(eng,rlLine(length(vec2(fract(q.x)-.5,q.y))-.5,.05)*near); }
    eng=max(eng,back*rlLine(B.x,.003)*rlBand(B.y,1.3,1.8)); // the spine's line between the wings
  } else {
    float fr=rlLine(rlLegAng(B,ax)-1.5708,.32)*rlBand(B.y,.7,1.0); w=max(w,fr); edge=max(edge,rlLine(rlLegAng(B,ax)-1.5708-.32,.035)*rlBand(B.y,.7,1.0)+rlLine(rlLegAng(B,ax)-1.5708+.32,.035)*rlBand(B.y,.7,1.0)); // the tassets' white fronts
    w=max(w,rlBand(B.y,${glf(se.knee[0])},${glf(se.knee[1])})*step(.4,rlLegAng(B,ax))); // the knee cops
    w=max(w,rlBand(B.y,${glf(se.bootCuff[0])},${glf(se.bootCuff[1])})); edge=max(edge,rlLine(B.y-${glf(se.bootCuff[0])},.003));
    if(B.y<.3&&B.y>.04) eng=max(eng,rlLine(rlLegAng(B,ax)-1.5708,.04));
  }
  vec3 col=mix(gold,white,w); col=mix(col,${glv(se.engrave)}*(.6+.4*turn),eng*.55*mix(.5,1.0,near));
  col=mix(col,gold*1.08,edge*mix(.6,1.0,near));
  vec3 bc=${glv(se.bell)}*(.6+.55*turn)+rlSpec(30.0)*.4; col=mix(col,bc,bell); g_emit+=${glv(se.bell)}*bell*${glf(se.bellGlow)};
  if(B.y<.04) col=gold*.5;
  return mix(col,white*(.9+.1*step(.85,fract(ax*30.0))),hand); // white gauntlets
}
// 3 the Hoopward harness (u_body ${BOSS_SKIN_SHADE_FROM + 2})
// an almond eye at p (half sizes r): 1 inside; d out: the distance from the centre in its own units
float bsEye(vec2 p,vec2 r,out float d){ vec2 q=p/r; d=length(q); float h=1.0-q.x*q.x; return h>0.0?1.0-rlStep(abs(q.y)-h*.9):0.0; }
vec3 bsHoop(vec3 c,float l,float turn,vec3 B,float ax,float hand,float near){
  float arm=step(.36,ax)*step(1.6,B.y), front=smoothstep(.04,.1,B.z);
  vec3 bronze=mix(${glv(ho.bronze.lo)},${glv(ho.bronze.hi)},smoothstep(0.0,.95,turn))*(.85+.3*smoothstep(.05,.45,l))+rlSpec(28.0)*${glf(ho.spec)};
  vec3 bone=mix(${glv(ho.bone.lo)},${glv(ho.bone.hi)},smoothstep(0.0,.9,turn));
  float f=-1.0, isBone=0.0, studs=0.0; vec2 sp=vec2(0.0);
  if(arm>.5){ f=fract(ax/${glf(Bd.arm)}); if(ax>1.06) f=-1.0; isBone=rlBand(ax,.68,.725); sp=vec2(rlArmAng(B)/1.2,f-.45); studs=step(mod(floor(ax/${glf(Bd.arm)}),2.0),.5)*step(.8,ax); }
  else if(B.y>${glf(Bd.y0)}){ f=fract((B.y-${glf(Bd.y0)})/${glf(Bd.trunk)}); if(B.y>${glf(Bd.y1)}) f=-1.0; float k=floor((B.y-${glf(Bd.y0)})/${glf(Bd.trunk)}); studs=step(abs(k-1.0),.5); sp=vec2(rlTrunkArc(B)/${glf(ho.studs)},f-.45); }
  else if(B.y>${glf(ho.hips[0])}){ isBone=rlBand(B.y,${glf(ho.boneHip[0])},${glf(ho.boneHip[1])}); f=fract((B.y-${glf(ho.hips[0])})/.07); }
  else if(B.y>.36){ f=fract(B.y/${glf(Bd.leg)}); isBone=rlBand(B.y,${glf(ho.knee[0])},${glf(ho.knee[1])}); }
  vec3 col=mix(bronze,bone,isBone);
  float ember=0.0;
  if(f>=0.0){ float g=1.0-rlStep(f-${glf(Bd.groove)}); // the groove at each band's foot: charred, an ember glow in it
    col=mix(col*(.92+.16*smoothstep(${glf(Bd.groove)},.9,f)),${glv(ho.char)},g*mix(.6,1.0,near)); col*=1.0+.12*near*rlBand(f,.9,.97); ember=g*(.5+.5*turn); }
  if(B.y<=.36&&arm<.5){ col=bronze*.55; if(B.y<.04) col=${glv(ho.char)}; }
  if(studs>.5&&f>=0.0){ vec2 q=vec2(fract(sp.x)-.5,sp.y); float d, e=bsEye(q,vec2(.3,.32),d)*near; // the small eyes set in the bands, as on the wheel's rim
    vec3 eye=mix(bone,${glv(ho.iris)},1.0-rlStep(d-.45)); eye=mix(eye,${glv(ho.fire.slit)},1.0-rlStep(d-.18)); col=mix(col,eye,e); }
  if(arm<.5&&B.y>1.3){ float ey=mix(${glf(E.y)},${glf(E.yF)},u_female); vec2 p=vec2(B.x,B.y-ey); float d, e=front*bsEye(p,vec2(${glf(E.rx)},${glf(E.ry)}),d), r=length(p);
    float rings=front*max(rlLine(r-${glf(E.ring[0])},.004),rlLine(r-${glf(E.ring[1])},.004)); // wheels within wheels round it
    float inRing=front*(1.0-rlStep(r-${glf(E.ring[0]+.004)})); col=mix(col,${glv(ho.char)},inRing*(1.0-e)*.85);
    float a=atan(p.y,p.x), vein=front*rlLine((fract(a*9.0/6.2832)-.5)*r,.0025)*rlBand(r,${glf(E.rx)}*.6,${glf(E.ring[0])})*(1.0-e)*near; // fiery veins out from it
    vec3 fire=mix(${glv(ho.fire.edge)},${glv(ho.fire.mid)},1.0-smoothstep(.3,1.0,d)); fire=mix(fire,${glv(ho.fire.core)},1.0-smoothstep(.0,.45,d));
    fire=mix(fire,${glv(ho.fire.slit)},(1.0-rlStep(abs(p.x)-.007*(1.0-abs(p.y)/${glf(E.ry)})))*step(abs(p.y),${glf(E.ry)})); // the slit pupil
    col=mix(col,bronze*1.15,rings); col=mix(col,fire,e); col=mix(col,${glv(ho.fire.mid)},vein);
    g_emit+=fire*e*${glf(ho.fireGlow)}+${glv(ho.fire.mid)}*vein*.6; }
  g_emit+=${glv(ho.ember)}*ember*${glf(ho.emberGlow)}*mix(.5,1.0,near);
  return mix(col,${glv(ho.char)}*1.6+bronze*.25*step(.85,fract(ax*28.0)),hand); // charred leather gloves, bronze at the knuckles
}
const vec3 BS_LENS[3]=vec3[3](${L('foldknight')},${L('seraph')},${L('hoopward')});
const vec3 BS_BELT[3]=vec3[3](${Bt('foldknight')},${Bt('seraph')},${Bt('hoopward')});
int bsIndex(){ return clamp(int(u_body+.5)-${BOSS_SKIN_SHADE_FROM},0,2); }
vec3 bossBody(vec3 c){
  if(v_class==4){ vec3 e=BS_LENS[bsIndex()]*clamp(rlLum(c)/.7,0.0,1.0); g_emit+=e*.3; return e; }
  if(v_layer==1||v_class==0) return c; // the mask and the hair: the Wayfarer's own (a helm or circlet is the kit's)
  vec3 B=v_bind;
  if(B.y<-5.0){ float red=smoothstep(.18,.38,(c.r-max(c.g,c.b))/max(c.r,.01))*(1.0-smoothstep(.18,.45,abs(c.g-c.b)/max(max(c.g,c.b),.015))); return mix(c,BS_BELT[bsIndex()]*clamp(.35+1.9*rlLum(c),.4,1.5),red); } // the belt in the look's colour
  float l=rlLum(c), turn=clamp(dot(normalize(v_nrm),normalize(u_eye-v_pos)),0.0,1.0), ax=abs(B.x), hand=smoothstep(.35,.75,v_hand), near=rlNear();
  if(u_body<${BOSS_SKIN_SHADE_FROM}.5) return bsFold(c,l,turn,B,ax,hand,near);
  if(u_body<${BOSS_SKIN_SHADE_FROM + 1}.5) return bsSeraph(c,l,turn,B,ax,hand,near);
  return bsHoop(c,l,turn,B,ax,hand,near);
}
`;
}

// ---------------------------------------------------------------- Standard View
// drawBossSkinStd(rect, R, T, H, facing, layer, F, Hd): relic-armor-looks.ts drawRelicArmorStd's contract (the plain sprite's rects in
// its body units): `R` the look's std (BOSS_SKIN_STD[id].full or .bare's relic), `T` the torso [x, y, w, h], `H` her hips (null for
// his), `layer` 'body' (the back pieces behind the body when she faces the viewer and over it when she turns away, the body, its
// marks), 'head' (the helm or circlet over her head `Hd`, unless the bare variant) or 'feet' (`F` [lx, rx, y, w, h]). Rects only.
export function drawBossSkinStd(rect, R, T, H, facing, layer, F = null, Hd = null) {
  const back = facing === 'up', side = facing === 'left' || facing === 'right', x = T[0], y = T[1], w = T[2], h = T[3], hy = H ? H[1] : y + h * .72, hh = H ? H[3] : h * .28, hx = H ? H[0] : x, hw = H ? H[2] : w;
  const id = R.id;
  if (layer === 'body') {
    const behind = () => {
      if (id === 'foldknight') for (const s of [0, 1]) { const px = s ? x + w * .76 : x - w * .06, pw = w * .3, py = y - h * .26, ph = h * .5; // the launcher pods, above the shoulders
        rect(R.podShade, px, py, pw, ph); rect(R.pod, px + pw * .12, py, pw * .76, ph * .9); rect(R.gold, px, py + ph * .55, pw, .012);
        for (let r = 0; r < 2; r++) for (let k = 0; k < 2; k++) rect(R.hole, px + pw * (.18 + .38 * k), py + ph * (.06 + .2 * r), pw * .26, ph * .13); }
      if (id === 'seraph') for (const s of [-1, 1]) { const ox = s < 0 ? x - w * .32 : x + w * .82, steps = [[0, -.28, .5, .4], [.06, .08, .44, .38], [.12, .42, .36, .36], [.18, .74, .28, .3]]; // the wings, tiered feathers
        for (const [dx, dy, ww, hh2] of steps) { const fx = s < 0 ? ox + w * dx : ox + w * (.5 - dx - ww); rect(R.wingShade, fx, y + h * dy, w * ww, h * hh2); rect(R.wing, fx + (s < 0 ? 0 : w * .04), y + h * dy, w * ww - w * .04, h * hh2 * .8); }
        rect(R.covert, s < 0 ? ox : ox + w * .06, y - h * .28, w * .44, h * .12); }
      if (id === 'hoopward') { const cx = x + w / 2, cy = y + h * .34, r = w * .78, t = w * .12; // the wheel on the back: its rim as eight rects round it
        for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r * .95; rect(i & 1 ? R.bronzeDark : R.bronze, px - t * .9, py - t * .9, t * 1.8, t * 1.8); }
        rect(R.bronzeLit, cx - t * .9, cy - r * .95 - t * .9, t * 1.8, t * .5); }
    };
    if (!back) behind();
    if (id === 'foldknight') {
      rect(R.stone, x, y, w, h); rect(R.stoneShade, x, y + h * .5, w, h * .12); rect(R.frame, x, y + h * .62, w, h * .08); rect(R.stone, hx, hy, hw, hh); rect(R.frame, hx + hw * .44, hy, hw * .12, hh);
      if (!back) { rect(R.gold, x + w * .46, y + h * .06, w * .08, h * .44); rect(R.gold, x + w * .26, y + h * .17, w * .48, h * .06); rect(R.core, x + w * .43, y + h * .14, w * .14, w * .14); } // the net's cross and its core
      for (const s of [0, 1]) { const px = s ? x + w * .72 : x - w * .14; rect(R.stone, px, y - h * .04, w * .42, h * .24); rect(R.stoneShade, px, y + h * .14, w * .42, h * .06); rect(R.gold, px, y + h * .2, w * .42, .012); } // the pauldrons
      if (back) { rect(R.frame, x + w * .44, y, w * .12, h * .6); behind(); }
      return;
    }
    if (id === 'seraph') {
      rect(R.gold, x, y, w, h); rect(R.goldShade, x, y + h * .6, w, h * .1); rect(R.gold, hx, hy, hw, hh); rect(R.white, hx + hw * .22, hy + hh * .3, hw * .2, hh * .7); rect(R.white, hx + hw * .58, hy + hh * .3, hw * .2, hh * .7);
      rect(R.white, x + w * .2, y, w * .6, h * .07); // the collar
      if (!back) { rect(R.white, x + w * .26, y + h * .08, w * .48, h * .2); rect(R.white, x + w * .36, y + h * .28, w * .28, h * .12); rect(R.white, x + w * .44, y + h * .4, w * .12, h * .08); // the breastplate's white inset to its point
        rect(R.bellDark, x + w * .41, y + h * .3, w * .18, h * .04); rect(R.bell, x + w * .43, y + h * .14, w * .14, h * .16); rect(R.bell, x + w * .4, y + h * .27, w * .2, h * .04); } // the bell
      for (const s of [0, 1]) { const px = s ? x + w * .74 : x - w * .1; rect(R.gold, px, y - h * .02, w * .36, h * .18); rect(R.white, px, y + h * .14, w * .36, h * .05); } // the pauldrons, white-rimmed
      if (back) behind();
      return;
    }
    if (id === 'hoopward') {
      rect(R.bronze, x, y, w, h); for (let i = 0; i < 5; i++) { rect(R.bronzeLit, x, y + h * (.04 + i * .14), w, h * .03); rect(R.char, x, y + h * (.13 + i * .14), w, h * .025); } // the hoop bands
      rect(R.bone, hx, hy, hw, hh); rect(R.char, hx, hy + hh * .45, hw, hh * .12);
      if (!back) { rect(R.bronzeDark, x + w * .28, y + h * .17, w * .44, h * .2); rect(R.bone, x + w * .32, y + h * .21, w * .36, h * .12); rect(R.fire, x + w * .4, y + h * .2, w * .2, h * .14); rect(R.fireCore, x + w * .44, y + h * .23, w * .12, h * .08); rect(R.slit, x + w * .48, y + h * .2, w * .04, h * .14); } // the burning eye
      for (const s of [0, 1]) { const px = s ? x + w * .76 : x - w * .1; rect(R.bronze, px, y, w * .34, h * .1); rect(R.char, px, y + h * .1, w * .34, h * .03); rect(R.bronzeLit, px + w * .02, y + h * .13, w * .3, h * .09); } // the ring pauldrons
      rect(R.bronzeLit, x + w * .22, y - h * .04, w * .56, h * .06); // the gorget ring
      if (back) { behind(); const cx = x + w / 2, cy = y + h * .34; rect(R.bone, cx - w * .03, cy - w * .7, w * .06, w * 1.4); rect(R.bone, cx - w * .7, cy - w * .03, w * 1.4, w * .06); rect(R.fire, cx - w * .12, cy - w * .12, w * .24, w * .24); rect(R.slit, cx - w * .025, cy - w * .1, w * .05, w * .2); } // its spokes and burning hub
      return;
    }
    return;
  }
  if (layer === 'head' && Hd && R.helm) { const ax = Hd[0], ay = Hd[1], aw = Hd[2], ah = Hd[3];
    if (id === 'foldknight') { rect(R.stoneShade, ax - aw * .06, ay - ah * .06, aw * 1.12, ah * 1.06); rect(R.stone, ax - aw * .02, ay - ah * .06, aw * 1.04, ah * .62); rect(R.gold, ax + aw * .45, ay - ah * .22, aw * .1, ah * .3); // the helm, its crest fin
      if (!back) { rect(R.visor, ax + aw * .08, ay + ah * .38, aw * .84, ah * .16); rect(R.visorGlow, ax + aw * (side ? (facing === 'left' ? .08 : .5) : .16), ay + ah * .42, aw * (side ? .42 : .68), ah * .08); rect(R.frame, ax + aw * .4, ay + ah * .6, aw * .2, ah * .3); } // the visor's lit slit, the chin
      return; }
    if (id === 'seraph') { rect(R.gold, ax - aw * .02, ay + ah * .14, aw * 1.04, ah * .1); if (!back) rect(R.white, ax + aw * .44, ay + ah * .08, aw * .12, ah * .14); // the circlet, its gem-white boss
      for (const s of [0, 1]) { const px = s ? ax + aw * .92 : ax - aw * .2; rect(R.wing, px, ay - ah * .12, aw * .28, ah * .22); rect(R.covert, px, ay + ah * .08, aw * .28, ah * .06); } return; } // its small wings at the temples
    if (id === 'hoopward') { rect(R.bronze, ax - aw * .03, ay, aw * 1.06, ah * .26); rect(R.char, ax - aw * .03, ay + ah * .26, aw * 1.06, ah * .04); if (!back) { rect(R.fire, ax + aw * .4, ay + ah * .06, aw * .2, ah * .14); rect(R.slit, ax + aw * .48, ay + ah * .06, aw * .04, ah * .14); } return; } // the circlet, the fire eye on its brow
    return;
  }
  if (layer === 'feet' && F) { for (let k = 0; k < 2; k++) { const fx = F[k];
    if (id === 'foldknight') { rect(R.stone, fx - .01, F[2] - .03, F[3] + .02, F[4] + .03); rect(R.frame, fx - .01, F[2] + F[4] * .75, F[3] + .02, F[4] * .25); rect(R.gold, fx + F[3] * .45, F[2] - .03, F[3] * .1, F[4] * .6); }
    else if (id === 'seraph') { rect(R.gold, fx, F[2] - .02, F[3], F[4] + .02); rect(R.white, fx, F[2] - .02, F[3], F[4] * .3); }
    else if (id === 'hoopward') { rect(R.bronze, fx, F[2] - .02, F[3], F[4] + .02); rect(R.char, fx, F[2] + F[4] * .4, F[3], F[4] * .12); rect(R.bronzeDark, fx, F[2] + F[4] * .8, F[3], F[4] * .2); } } }
}
