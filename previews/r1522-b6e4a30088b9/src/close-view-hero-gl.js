// One indexed hero, sharing the scene's two actor phases. Ordinary model buffers are untouched.
// The Ascetic's Headdress's skin (u_body 3; Tim 2026-12-18, six visual passes: "only wearing a loincloth", her "band across the
// breast", his bare chest; austere, gaunt, never sexual). Painted on the body's own bind positions (v_bind, heroBindPositions:
// y up from the soles, x to her left, z forward; the T-posed arms along x), so every mark rides the skin through every pose, costs
// no triangle and can never clip. The numbers are here; the shader text is built from them (asceticGlsl). Every fine mark fades
// out where it would be finer than a pixel or two (`far`: the range of fwidth(v_bind.y) over which it goes), so it never shimmers.
// - `wrap`: the loincloth's wrapped cloth round the hips and the tops of the thighs, from `top` down to a hem that rises from
//   `base` between the legs to `base + rise` at the outer hip (|x| from `r0` to `r1`) and drops `back` behind; diagonal folds
//   (`folds` a unit of height, slanted `slant` across) and a darker rolled edge (`edge`) at the hem.
// - `band` (hers; u_female): a plain wrapped band right round her chest from `y0` to `y1` (a gentle wave `wave` on its edges),
//   under the arms, flat folds wound across it and rolled edges; its knot between the shoulder blades (`knot`: x, y, radius),
//   where the kit's tail hangs from it.
// - `chest` (both, above her band): the sternum's ridge (`sternum`: half width, y from, y to), the collarbones (`collar`: y at the
//   middle, the rise to the shoulder, x from, x to, half width) and his chest's lower edge (`pec`: y at the middle, the rise out,
//   x to, softness), lightly shaded, nothing more.
// - pass 4, the skin: weathered `tone` (dark to lit), a low `mottle`, `ash` and dust (grey, rising from the feet to `ash.legs`,
//   on the forearms and in faint patches); the `ribs` (each a light ridge and a dark groove, `count` from `y0`, `step` apart,
//   curving down `curve` to the sides, never over the sternum or her band, fainter behind), the sunken `belly`, the `spine`'s
//   knobs and the shoulder `blades` behind; `sinew` along the forearms and the neck; the shin's ridge and the knee's knob;
//   cloth `wraps` round each wrist (arm x from `x0` to `x1`) and ankle (y from `y0` to `y1`), wound in `turns`; the toes; and
//   `spine.groove`: the hollow either side of the spine (kept at any distance, so her back reads from the camera behind her);
//   three pale `scars` ([x, y, z side, angle, length], one on a forearm, one over the ribs, one across a shoulder blade).
import { relicArmorGlsl } from './relic-armor-looks.js?v=r1522-b6e4a30088b9'; // the relic armour's body looks (u_body 7..16)
import { bossSkinGlsl } from './boss-skin-looks.js?v=r1522-b6e4a30088b9'; // the boss armour skins' body looks (u_body 18..20, 2026-12-27)
import { forgeSkinGlsl } from './forge-skin-looks.js?v=r1522-b6e4a30088b9'; // the Boss Forge's armour skins (u_body 21..23, 2026-12-29: palette and accent)
export const HERO_ASCETIC_SKIN = Object.freeze({
  far: Object.freeze([.006, .018]),
  wrap: Object.freeze({ top: 1.17, base: .955, rise: .12, r0: .1, r1: .3, back: .045, x: .38, folds: 24, slant: 8, edge: .016,
    cloth: Object.freeze([.52, .39, .25]), dark: Object.freeze([.3, .22, .14]) }),
  band: Object.freeze({ y0: 1.625, y1: 1.85, wave: .005, x: .335, folds: 26, slant: 1.2, edge: .018, knot: Object.freeze([.02, 1.69, .05]) }),
  tone: Object.freeze({ dark: Object.freeze([.5, .36, .27]), lit: Object.freeze([.73, .56, .42]), hollow: Object.freeze([.06, .012, 0]) }),
  hair: Object.freeze({ sat: .05, light: .3 }), // her white hair kept white (Tim, 2026-12-24): a texel of the head's layer this grey (saturation under `sat`) and this light (over `light`) is hair; the mask's pale panels are greener (about .11) and the hood brown (asceticHair)
  head: .94, // the head under the Skull Clamp: the body's tone a touch darker, so the face sits in the same light as the trunk (asceticHeadSkin)
  mottle: .07, ash: Object.freeze({ color: Object.freeze([.53, .5, .46]), legs: .5, feet: .55, arms: .18, patches: .16 }),
  ribs: Object.freeze({ y0: 1.37, step: .062, count: 6, curve: .9, x0: .045, x1: .31, ridge: .1, groove: .15, back: .28, far: .94 }),
  belly: Object.freeze({ y: 1.29, sigma: .06, x: .13, by: .12 }), spine: Object.freeze({ y0: 1.2, y1: 1.97, step: .065, r: .014, lift: .12, groove: .045, by: .12 }),
  blades: Object.freeze({ x: .17, y: 1.74, rx: .085, ry: .1, by: .12 }),
  sinew: Object.freeze({ arm: Object.freeze([.74, 1.0]), lines: 5, by: .1, neck: Object.freeze([1.92, 2.04, .045, .012]) }),
  shin: Object.freeze({ y0: .14, y1: .55, ridge: .07, knee: .61, kneeBy: .1 }),
  wraps: Object.freeze({ x0: .985, x1: 1.115, y0: .055, y1: .23, turns: 5, slant: .35, edge: .012 }),
  toes: Object.freeze({ y: .055, z: .14, n: 4, w: .042 }),
  scars: Object.freeze([Object.freeze([.86, 1.89, 1, .7, .07]), Object.freeze([-.17, 1.47, 1, -.35, .09]), Object.freeze([-.16, 1.76, -1, .5, .1])]),
  chest: Object.freeze({ sternum: Object.freeze([.012, 1.5, 1.9]), collar: Object.freeze([1.925, .03, .035, .25, .014]), pec: Object.freeze([1.745, .05, .2, .03]) }),
});
// The shader's asceticHair, in JS (the same numbers; tests read it): is a head-layer colour [r, g, b] (0..1, as sampled) her white hair?
export const asceticHairTexel = (c) => { const hi = Math.max(c[0], c[1], c[2]); return hi > HERO_ASCETIC_SKIN.hair.light && (hi - Math.min(c[0], c[1], c[2])) / Math.max(hi, .02) < HERO_ASCETIC_SKIN.hair.sat; };
const glf = (n) => { const t = Number(n).toFixed(4); return t.includes('.') ? t : t + '.0'; }, glv = (a) => `vec3(${a.map(glf).join(',')})`;
function asceticGlsl(S = HERO_ASCETIC_SKIN) {
  const W = S.wrap;
  return `
const vec4 SCARS[${S.scars.length}]=vec4[${S.scars.length}](${S.scars.map(c=>`vec4(${glf(c[0])},${glf(c[1])},${glf(c[3])},${glf(c[4])})`).join(',')});
const float SCAR_SIDE[${S.scars.length}]=float[${S.scars.length}](${S.scars.map(c=>glf(c[2])).join(',')});
float asceticFar() { return smoothstep(${glf(S.far[0])},${glf(S.far[1])},fwidth(v_bind.y)); }
// the loincloth's wrap: 0 off it, 1 on it; its fold shade into 'fold'
float asceticWrap(vec3 B, out float fold) {
  fold=1.0; float ax=abs(B.x); if(B.y>${glf(W.top)}+.02||B.y<.8||ax>${glf(W.x)}) return 0.0;
  float hem=${glf(W.base)}+${glf(W.rise)}*smoothstep(${glf(W.r0)},${glf(W.r1)},ax)-${glf(W.back)}*smoothstep(-.05,-.2,B.z), d=B.y-hem, aa=fwidth(d)+1e-4;
  float t=(B.y-.9)*${glf(W.folds)}+ax*${glf(W.slant)}*(B.z>-.04?1.0:-1.0), f=fract(t), near=1.0-asceticFar();
  fold=mix(1.0,.84+.16*smoothstep(0.0,.55,f)*(1.0-smoothstep(.75,1.0,f)),near); // soft ridges, the crease at each fold's foot
  fold*=mix(.72,1.0,smoothstep(0.0,${glf(W.edge)},d)); // the rolled edge at the hem
  return smoothstep(-aa,aa,d)*(1.0-smoothstep(${glf(W.top)}-aa,${glf(W.top)}+aa,B.y));
}
// her chest band: 0 off it, 1 on it; its fold shade into 'fold'
float asceticBand(vec3 B, out float fold) {
  fold=1.0; if(u_female<.5||abs(B.x)>${glf(S.band.x)}||B.y<${glf(S.band.y0)}-.03||B.y>${glf(S.band.y1)}+.03) return 0.0;
  float wv=${glf(S.band.wave)}*sin(B.x*17.0+B.z*11.0), lo=${glf(S.band.y0)}+wv, hi=${glf(S.band.y1)}-wv*.7, a0=fwidth(B.y)+1e-4, near=1.0-asceticFar();
  float t=(B.y-lo)*${glf(S.band.folds)}+B.x*${glf(S.band.slant)}, f=fract(t);
  fold=mix(1.0,.86+.14*smoothstep(0.0,.5,f)*(1.0-smoothstep(.8,1.0,f)),near);
  fold*=mix(.74,1.0,smoothstep(0.0,${glf(S.band.edge)},B.y-lo))*mix(.8,1.0,smoothstep(0.0,${glf(S.band.edge)},hi-B.y)); // rolled edges
  vec3 K=vec3(${glf(S.band.knot[0])},${glf(S.band.knot[1])},-1.0); float kd=length(vec2(B.x-K.x,(B.y-K.y)*1.3)); if(B.z<-.08) fold*=mix(.72,1.0,smoothstep(${glf(S.band.knot[2])}*.5,${glf(S.band.knot[2])},kd)); // the knot behind
  return smoothstep(lo-a0,lo+a0,B.y)*(1.0-smoothstep(hi-a0,hi+a0,B.y));
}
// the bare chest's bones: a shade (1 plain) from the sternum, the collarbones and the chest's lower edge, front only
float asceticChest(vec3 B) {
  float front=smoothstep(-.02,.06,B.z), ax=abs(B.x), aw=fwidth(B.y)+1e-4, near=1.0-asceticFar(), k=1.0;
  if(front<=0.0||B.y<1.45||B.y>2.0||ax>.34) return 1.0;
  vec3 St=vec3(${S.chest.sternum.map(glf).join(',')}); float sm=smoothstep(St.y,St.y+.06,B.y)*(1.0-smoothstep(St.z-.05,St.z,B.y));
  k*=1.0+.07*sm*(1.0-smoothstep(St.x*.5,St.x+aw,ax))-.07*sm*smoothstep(St.x,St.x+aw,ax)*(1.0-smoothstep(St.x*2.5,St.x*4.0,ax)); // the ridge, a shadow either side
  float cy=${glf(S.chest.collar[0])}+${glf(S.chest.collar[1])}*smoothstep(${glf(S.chest.collar[2])},${glf(S.chest.collar[3])},ax), cd=B.y-cy, cw=${glf(S.chest.collar[4])}, on=smoothstep(${glf(S.chest.collar[2])},${glf(S.chest.collar[2])}+.03,ax)*(1.0-smoothstep(${glf(S.chest.collar[3])},${glf(S.chest.collar[3])}+.04,ax));
  k*=1.0+on*(.1*(1.0-smoothstep(0.0,cw+aw,abs(cd)))-.12*smoothstep(-cw*3.0,-cw,cd)*(1.0-smoothstep(-cw,0.0,cd))); // the collarbone's light, the hollow under it
  if(u_female<.5){float py=${glf(S.chest.pec[0])}+${glf(S.chest.pec[1])}*smoothstep(.0,${glf(S.chest.pec[2])},ax), pd=B.y-py; k*=1.0-.1*(1.0-smoothstep(0.0,${glf(S.chest.pec[3])},abs(pd)+(pd>0.0?.012:0.0)))*(1.0-smoothstep(${glf(S.chest.pec[2])}*.8,${glf(S.chest.pec[2])},ax))*smoothstep(.02,.05,ax);} // the lean chest's lower edge
  return mix(1.0,k,front*mix(.6,1.0,near));
}
float asceticNoise(vec3 p) { return sin(p.x*13.1+sin(p.y*7.3))*sin(p.y*11.7+sin(p.z*9.1))*sin(p.z*12.3+p.x*5.7); } // -1..1, smooth and cheap
// a thin line's coverage at signed distance d, half width w
float asceticLine(float d, float w) { float aa=fwidth(d)+1e-4; return 1.0-smoothstep(w-aa,w+aa,abs(d)); }
// pass 4: the skin's marks as a shade (1 plain); its ash into 'ash' (0..1)
float asceticMarks(vec3 B, out float ash) {
  float ax=abs(B.x), near=1.0-asceticFar(), k=1.0, front=smoothstep(-.06,.04,B.z), n=asceticNoise(B*1.7);
  ash=${glf(S.ash.patches)}*smoothstep(.2,.8,asceticNoise(B*2.3+3.1));
  bool arm=ax>.36&&B.y>1.65, leg=B.y<1.0&&ax<.4;
  if(B.y>1.0&&B.y<2.05&&ax<.36){ // the trunk
    vec4 R=vec4(${glf(S.ribs.y0)},${glf(S.ribs.step)},${glf(S.ribs.curve)},${glf(S.ribs.count)}); float r=(B.y+R.z*ax*ax-R.x)/R.y, f=fract(r);
    float on=step(0.0,r)*step(r,R.w)*smoothstep(${glf(S.ribs.x0)},${glf(S.ribs.x0)}+.03,ax)*(1.0-smoothstep(${glf(S.ribs.x1)}-.04,${glf(S.ribs.x1)},ax))*(u_female>.5?1.0-smoothstep(${glf(S.band.y0)}-.03,${glf(S.band.y0)},B.y):1.0);
    float rib=${glf(S.ribs.ridge)}*smoothstep(.12,.36,f)*(1.0-smoothstep(.42,.66,f))-${glf(S.ribs.groove)}*smoothstep(.7,.84,f)*(1.0-smoothstep(.9,1.0,f));
    k*=1.0+on*mix(${glf(S.ribs.far)}-1.0,rib,near)*mix(${glf(S.ribs.back)},1.0,front);
    k*=1.0-${glf(S.belly.by)}*front*exp(-pow((B.y-${glf(S.belly.y)})/${glf(S.belly.sigma)},2.0))*(1.0-smoothstep(${glf(S.belly.x)}*.6,${glf(S.belly.x)},ax)); // the sunken belly
    if(B.z<-.1){ float sp=fract((B.y-${glf(S.spine.y0)})/${glf(S.spine.step)}), sd=length(vec2(B.x/${glf(S.spine.r)},(sp-.5)*${glf(S.spine.step)}/${glf(S.spine.r)}*.8));
      k*=1.0+${glf(S.spine.lift)}*near*step(${glf(S.spine.y0)},B.y)*step(B.y,${glf(S.spine.y1)})*(1.0-smoothstep(.6,1.0,sd)); // the spine's knobs
      k*=1.0-${glf(S.spine.by)}*(1.0-near*.5)*smoothstep(${glf(S.spine.groove)},${glf(S.spine.groove)}*.3,ax)*smoothstep(.015,.02,ax)*step(1.15,B.y); // the groove either side of it, kept far off
      float bd=length(vec2((ax-${glf(S.blades.x)})/${glf(S.blades.rx)},(B.y-${glf(S.blades.y)})/${glf(S.blades.ry)}));
      k*=1.0-${glf(S.blades.by)}*smoothstep(.7,.95,bd)*(1.0-smoothstep(.95,1.15,bd))*max(1.0-smoothstep(-.4,.1,(ax-${glf(S.blades.x)})/${glf(S.blades.rx)}),1.0-smoothstep(-.5,0.0,(B.y-${glf(S.blades.y)})/${glf(S.blades.ry)})); } // the shoulder blades' inner and lower edges
    float nk=smoothstep(${glf(S.sinew.neck[0])},${glf(S.sinew.neck[0])}+.03,B.y)*(1.0-smoothstep(${glf(S.sinew.neck[1])}-.03,${glf(S.sinew.neck[1])},B.y));
    k*=1.0-.1*nk*front*near*asceticLine(ax-${glf(S.sinew.neck[2])}-(B.y-${glf(S.sinew.neck[0])})*.25,${glf(S.sinew.neck[3])}); } // the neck's cords
  if(arm){ float sx=ax, ang=atan(B.z+.035,B.y-1.865), on=smoothstep(${glf(S.sinew.arm[0])},${glf(S.sinew.arm[0])}+.05,sx)*(1.0-smoothstep(${glf(S.sinew.arm[1])}-.04,${glf(S.sinew.arm[1])},sx));
    k*=1.0-${glf(S.sinew.by)}*on*near*smoothstep(.55,.95,cos(ang*${glf(S.sinew.lines)}+sx*6.0)); // the forearm's sinews
    k*=1.0-.08*near*exp(-pow((sx-.71)/.03,2.0)); // the elbow's knob
    ash=max(ash,${glf(S.ash.arms)}*smoothstep(.7,1.1,sx)); }
  if(leg){ float lx=ax-.205; k*=1.0+${glf(S.shin.ridge)}*near*front*step(${glf(S.shin.y0)},B.y)*step(B.y,${glf(S.shin.y1)})*(1.0-smoothstep(.0,.03,abs(lx))); // the shin's ridge
    k*=1.0-${glf(S.shin.kneeBy)}*near*exp(-pow((B.y-${glf(S.shin.knee)})/.035,2.0))*(1.0-front*.5); // the knee's knob
    ash=max(ash,${glf(S.ash.legs)}*(1.0-smoothstep(.0,.6,B.y))); if(B.y<.06) ash=max(ash,${glf(S.ash.feet)});
    if(B.y<${glf(S.toes.y)}&&B.z>${glf(S.toes.z)}) k*=1.0-.2*near*smoothstep(.75,.95,cos((lx+.1)/${glf(S.toes.w)}*6.2832)); } // the toes
  for(int i=0;i<${S.scars.length};i++){ vec4 sc=SCARS[i]; float side=SCAR_SIDE[i]; if((side>0.0)!=(B.z>-.04)) continue;
    vec2 d=vec2(B.x-sc.x,B.y-sc.y), u=vec2(cos(sc.z),sin(sc.z)); float along=dot(d,u), across=dot(d,vec2(-u.y,u.x));
    k*=1.0+.16*near*asceticLine(across,.005)*(1.0-smoothstep(sc.w*.6,sc.w,abs(along))); } // the pale scars
  return k*(1.0+${glf(S.mottle)}*n);
}
// a wrap's cloth (wrists, ankles): 0 off it; its fold shade into 'fold'
float asceticWraps(vec3 B, out float fold) {
  fold=1.0; float ax=abs(B.x), near=1.0-asceticFar();
  if(ax>${glf(S.wraps.x0)}-.01&&ax<${glf(S.wraps.x1)}+.01&&B.y>1.65){ float ang=atan(B.z+.035,B.y-1.865), t=(ax-${glf(S.wraps.x0)})/(${glf(S.wraps.x1)}-${glf(S.wraps.x0)})*${glf(S.wraps.turns)}+ang*${glf(S.wraps.slant)}, f=fract(t);
    fold=mix(1.0,.78+.22*smoothstep(0.0,.3,f)*(1.0-smoothstep(.85,1.0,f)),near); float aa=fwidth(ax)+1e-4; return smoothstep(${glf(S.wraps.x0)}-aa,${glf(S.wraps.x0)}+aa,ax)*(1.0-smoothstep(${glf(S.wraps.x1)}-aa,${glf(S.wraps.x1)}+aa,ax)); }
  if(B.y<${glf(S.wraps.y1)}+.01&&B.y>${glf(S.wraps.y0)}-.01&&ax<.4){ float ang=atan(B.z,ax-.205), t=(B.y-${glf(S.wraps.y0)})/(${glf(S.wraps.y1)}-${glf(S.wraps.y0)})*${glf(S.wraps.turns)}+ang*${glf(S.wraps.slant)}, f=fract(t);
    fold=mix(1.0,.78+.22*smoothstep(0.0,.3,f)*(1.0-smoothstep(.85,1.0,f)),near); float aa=fwidth(B.y)+1e-4; return smoothstep(${glf(S.wraps.y0)}-aa,${glf(S.wraps.y0)}+aa,B.y)*(1.0-smoothstep(${glf(S.wraps.y1)}-aa,${glf(S.wraps.y1)}+aa,B.y)); }
  return 0.0;
}
vec3 asceticCloth(float fold, float turn) { return mix(${glv(W.dark)},${glv(W.cloth)},fold)*mix(.62,1.02,turn); }
`;
}
export const HERO_VERTEX_BODY = `
in vec3 a_pos; in vec3 a_nrm; in vec2 a_uv; in float a_layer; in float a_class; in vec3 a_bind;
out vec3 v_pos; out vec3 v_nrm; out vec2 v_uv; out float v_depth; out float v_crystal; out float v_hand; out vec3 v_bind;
flat out int v_layer; flat out int v_class;
uniform vec3 u_offset; // zero for the hero; a Shadow Boxing afterimage's place relative to it
// a_class carries the palette class and, in its fraction, the vertex's crystal weight (HERO_CRYSTAL: forearms and shins; zero elsewhere)
// and, in the fraction's low bits, its hand weight (heroClassFractions: the crystal on a grid of 32, the hand in eighths of a cell)
// a_bind: the vertex's own bind position (heroBindPositions), so a body look can paint the skin in the body's own space
void main() { float d; vec3 p=a_pos+u_offset; gl_Position=project(p,d); v_depth=d; v_pos=p; v_nrm=a_nrm; v_uv=a_uv; v_layer=int(a_layer+.5); int k=int(a_class+.5); v_class=k; v_crystal=clamp((a_class-float(k))/.4,0.0,1.0); v_hand=floor(fract((a_class-float(k))/.4*32.0)*8.0)/7.0; v_bind=a_bind; } // .4: HERO_CRYSTAL.step; 32, 8, 7: HERO_CRYSTAL.grid, .hand
`;
export const HERO_FRAGMENT_BODY = `
precision highp sampler2DArray;
in vec3 v_pos; in vec3 v_nrm; in vec2 v_uv; in float v_depth; in float v_crystal; in float v_hand; in vec3 v_bind;
flat in int v_layer; flat in int v_class;
uniform sampler2DArray u_hero; uniform float u_pass; uniform float u_alpha; uniform float u_powerSuit;
uniform vec3 u_tint; uniform float u_hit; uniform vec3 u_sil; uniform vec4 u_water;
uniform vec4 u_skinTone; // her chosen skin tone (cosmetics.ts SKIN_TONES: rgb, and w 1 when one is chosen; 0: Natural): toneSkin
uniform float u_female; // 1 for her body (close-view-hero.ts closeViewHeroBodyAsset), so a body look can dress her apart
uniform float u_body; // a body skin's look (cosmetics.ts bodyLook().shade): 0 none, 1 Crystalline armour, 2 Wraith armour, 3 the Ascetic's Headdress, 4 Callow's suit, 5 the Likeness, 6 the Ascetic's body under the Skull Clamp (close-view.ts), 7-17 the relic armour (relic-armor-looks.ts), 18-20 the boss armour skins (boss-skin-looks.ts), 21-23 the Boss Forge's armour skins (forge-skin-looks.ts)
vec3 g_facet; vec3 g_glint; // the crystal's flat facet normal (toward the eye) and its highlight, set in main() while u_body is on
vec3 g_emit; // a body look's own light (the relic armour's glowing trims), added after the scene's light; zero otherwise
// Crystalline armour (cosmetics step 4): from the elbow down and the knee down (v_crystal, the forearm, hand, shin and foot skin
// weights, so the crystal merges in smoothly where the skin blends) pale prismatic crystal over the source's painted shading, each flat
// facet leaning to a pale tint and catching the light; elsewhere only a faint cool crystalline sheen and glint.
vec3 crystalBody(vec3 result, vec3 c) {
  float l=dot(c,vec3(.2126,.7152,.0722)), lean=clamp(abs(g_facet.x+g_facet.y)*.7,0.0,1.0);
  vec3 ice=mix(vec3(.26,.42,.60),vec3(.66,.82,.94),smoothstep(.02,.5,l));
  ice=mix(ice,g_facet.x+g_facet.y>0.0?vec3(.86,.78,.93):vec3(.62,.86,.98),.45*lean)+vec3(.30,.62,.72)*.06+g_glint*.4;
  vec3 sheen=result*vec3(.90,.98,1.10)+vec3(.004,.012,.026)+g_glint*.08;
  return mix(sheen,ice,smoothstep(0.0,1.0,v_crystal));
}
// Wraith armour (cosmetics step 5): the whole body is the robe's near-black cloth (the source's painted shading kept faintly in
// it) with a faint cool rim where it turns from the eye; only the hands (v_hand, the hand skin weights, so the sleeve ends at the
// wrist where the skin blends) keep their own palette. Inside the hood the mask and hair are in deep shade and the two lenses
// a faint cold glow (HERO_WRAITH: the colours).
vec3 wraithCloth(vec3 result, vec3 c) {
  float l=dot(c,vec3(.2126,.7152,.0722)), rim=1.0-abs(dot(normalize(v_nrm),normalize(u_eye-v_pos)));
  // the painted shading kept only faintly and the rim only at the silhouette (rim^4), so no painted curve (his chest) reads as a form
  vec3 cloth=vec3(.068,.072,.082)*(.94+.14*smoothstep(.03,.5,l))+vec3(.10,.14,.19)*.8*rim*rim*rim*rim;
  return mix(cloth,result,smoothstep(.35,.75,v_hand));
}
vec3 wraithHood(vec3 c) {
  if(v_class==4) return vec3(.56,.74,.80)*(.55+.45*clamp(dot(c,vec3(.2126,.7152,.0722))/.7,0.0,1.0));
  return vec3(.010,.011,.014)+c*.025;
}
// The Ascetic's Headdress (ascetic-headdress.ts ASCETIC_BODY): the outfit is gone, the gaunt body (close-view-hero.ts gauntFit)
// bare, sallow skin whose painted shading is kept only as faint hollows and the turn from the light deepened, so its thin
// shape reads; the source's mask and hair turn to old gold (the Headdress over them), the lenses dark under the gold mask.
${asceticGlsl()}
// Her skin tone (2026-12-24): the tone's colour carrying the skin's own light and shade (its luminance over the natural lit skin's),
// with a little of that shade added back, so a very dark tone still shows the ribs and the turn of the body. Off (w 0): unchanged.
vec3 toneSkinAt(vec3 s,float ref) { if(u_skinTone.w<.5) return s; float k=pow(dot(s,vec3(.2126,.7152,.0722))/ref,1.3); return max(u_skinTone.rgb*k+vec3((k-1.0)*.1),0.0); } // k: the skin's light over ref, the natural lit skin's (so the tone is its lit colour), a little steeper so a pale tone keeps its ribs
vec3 toneSkin(vec3 s) { return toneSkinAt(s,${glf(.2126*HERO_ASCETIC_SKIN.tone.lit[0]+.7152*HERO_ASCETIC_SKIN.tone.lit[1]+.0722*HERO_ASCETIC_SKIN.tone.lit[2])}); } // the Headdress's skin
vec3 asceticSkin(vec3 c) {
  float l=dot(c,vec3(.2126,.7152,.0722)), turn=clamp(dot(normalize(v_nrm),normalize(u_eye-v_pos)),0.0,1.0);
  // the painted outfit's shading kept only as a faint mottle (its seams and collar must not read), the form from the turn alone
  // the source's painted outfit (its seams and collar) is not read at all: the skin's marks are painted on its bind positions
  vec3 skin=mix(${glv(HERO_ASCETIC_SKIN.tone.dark)},${glv(HERO_ASCETIC_SKIN.tone.lit)},smoothstep(.0,.8,turn))+${glv(HERO_ASCETIC_SKIN.tone.hollow)}*(1.0-turn)*(1.0-turn); // warm in the hollows, so the thin limbs and ribs read
  float ash; skin*=asceticChest(v_bind)*asceticMarks(v_bind,ash); skin=toneSkin(skin); // her skin tone, under the ash and the cloth // the bones, ribs, sinews and scars; the ash and dust
  skin=mix(skin,${glv(HERO_ASCETIC_SKIN.ash.color)}*mix(.7,1.0,turn),clamp(ash,0.0,1.0));
  float wf; float wr=asceticWraps(v_bind,wf); skin=mix(skin,asceticCloth(wf,turn)*.92,wr); // the wrist and ankle wraps
  float fold; float w=asceticWrap(v_bind,fold); // the loincloth's wrap (HERO_ASCETIC_SKIN.wrap)
  float bf; float b=asceticBand(v_bind,bf); // her chest band
  return mix(mix(skin,asceticCloth(fold,turn),w),asceticCloth(bf,turn),b);
}
// The head under the Skull Clamp (u_body 6): the body's own weathered tone and its turn, without the trunk's marks (the head mesh's
// bind space is its own, so the body's rib, ash and wrap maps must not be read there: they had turned it a pale ash grey).
vec3 asceticHeadSkin() {
  float turn=clamp(dot(normalize(v_nrm),normalize(u_eye-v_pos)),0.0,1.0);
  return toneSkin((mix(${glv(HERO_ASCETIC_SKIN.tone.dark)},${glv(HERO_ASCETIC_SKIN.tone.lit)},smoothstep(.0,.8,turn))+${glv(HERO_ASCETIC_SKIN.tone.hollow)}*(1.0-turn)*(1.0-turn))*${glf(HERO_ASCETIC_SKIN.head)}); // her skin tone too
}
bool asceticHair(vec3 c) { float hi=max(c.r,max(c.g,c.b)); return hi>${glf(HERO_ASCETIC_SKIN.hair.light)}&&(hi-min(c.r,min(c.g,c.b)))/max(hi,.02)<${glf(HERO_ASCETIC_SKIN.hair.sat)}; } // her white hair (HERO_ASCETIC_SKIN.hair): kept source-painted under the Headdress
vec3 asceticGold(vec3 c) {
  if(v_class==4) return vec3(.10,.06,.02);
  float l=dot(c,vec3(.2126,.7152,.0722)), turn=clamp(dot(normalize(v_nrm),normalize(u_eye-v_pos)),0.0,1.0);
  return mix(vec3(.34,.20,.05),vec3(.92,.70,.28),smoothstep(.05,.75,l))*(.7+.45*turn*turn);
}
// Callow's suit (cosmetics.ts CALLOW_SUIT_LOOK.close: the same numbers): the source's red cloth dyed a deep red (its painted
// shading kept), with a bone chevron banding through it laid in the texture's own space, so it rides the cloth through every
// pose at no cost but a few ALU; the leather, straps, gloves and collar bone white; on the head, the leather hood red and the
// source's silver mask bone (it is behind the kit's faceplate: close-view-player-forms.ts CLOSE_VIEW_CALLOW), the white hair
// kept, the lenses a dark red.
vec3 callowCloth(vec3 c) {
  float l=dot(c,vec3(.2126,.7152,.0722)),hi=max(c.r,max(c.g,c.b)),sat=(hi-min(c.r,min(c.g,c.b)))/max(hi,.02);
  if(v_class==4) return vec3(.62,.09,.09)*clamp(l/.7,0.0,1.0);
  vec3 red=mix(vec3(.2,.028,.036),vec3(.56,.085,.095),smoothstep(.04,.42,l)),bone=vec3(.86,.82,.73)*mix(.62,1.04,smoothstep(.05,.55,l));
  if(v_layer==1||v_class==0) { if(l>.5&&sat<.14) return c; return mix(bone,red,smoothstep(.16,.32,sat)); } // hair; hood red, mask bone
  float isRed=smoothstep(.18,.38,(c.r-max(c.g,c.b))/max(c.r,.01))*(1.0-smoothstep(.18,.45,abs(c.g-c.b)/max(max(c.g,c.b),.015)));
  float t=v_uv.y*7.0+abs(fract(v_uv.x*3.5)-.5)*2.4,f=fract(t),aa=fwidth(t)*1.5;
  float band=smoothstep(.86-aa,.86,f)*(1.0-smoothstep(.94,.94+aa,f))*(1.0-smoothstep(.05,.12,fwidth(t))); // faded out where the band is finer than a pixel or two (far off), so it never shimmers or blotches
  return mix(bone,mix(red,bone*.9,band*.85),isRed);
}
// The Likeness (cosmetics.ts LIKENESS_LOOK.close: the same numbers): the cloth and leather glazed white porcelain over the source's own
// shading (its painted folds kept as the glaze's light and shade), a thin red seam in the joins laid in the texture's own space (as
// Callow's band, faded out far off), the hood white, the white hair kept, the lenses dark behind the kit's porcelain plate.
vec3 likenessGlaze(vec3 c) {
  float l=dot(c,vec3(.2126,.7152,.0722)),hi=max(c.r,max(c.g,c.b)),sat=(hi-min(c.r,min(c.g,c.b)))/max(hi,.02);
  if(v_class==4) return vec3(.07,.06,.07);
  vec3 glaze=mix(vec3(.52,.5,.47),vec3(.95,.93,.9),smoothstep(.03,.5,l));
  if(v_layer==1||v_class==0) { if(l>.5&&sat<.14) return c; return glaze; } // hair kept; hood and mask porcelain
  float t=v_uv.y*5.0+v_uv.x*1.7,f=fract(t),aa=fwidth(t)*1.5;
  float seam=smoothstep(.95-aa,.95,f)*(1.0-smoothstep(.975,.975+aa,f))*(1.0-smoothstep(.05,.12,fwidth(t)));
  return mix(glaze,vec3(.55,.06,.08),seam*.8);
}
${relicArmorGlsl()}
${bossSkinGlsl()}
${forgeSkinGlsl()}
vec3 wayfarerPalette(vec3 c) {
  if(u_body>20.5) return forgeBody(c); // the Boss Forge's armour skins (forge-skin-looks.ts)
  if(u_body>17.5) return bossBody(c); // the boss armour skins (boss-skin-looks.ts)
  if(u_body>6.5) return relicBody(c); // the relic armour (relic-armor-looks.ts)
  if(u_body>5.5) return v_class==4?vec3(.08,.06,.05):(v_layer==1||v_class==0)?(asceticHair(c)?c:asceticHeadSkin()):asceticSkin(c); // (her white hair kept white, 2026-12-24) the Ascetic's body under the Skull Clamp (6): the head and hair in the body's own weathered skin (no gold: the Clamp's iron and thoughtglass are its head); the source's lenses dark sockets, where the Clamp's eyes burn
  if(u_body>4.5) return likenessGlaze(c); // the Likeness
  if(u_body>3.5) return callowCloth(c); // Callow's suit
  if(u_body>2.5) return v_class!=4&&(v_layer==1||v_class==0)&&asceticHair(c)?c:(v_class==4||v_layer==1||v_class==0)?asceticGold(c):asceticSkin(c); // the Ascetic's Headdress (her white hair kept white, 2026-12-24)
  if(u_body>1.5&&(v_class==4||v_layer==1||v_class==0)) return wraithHood(c); // the Wraith's hood: lenses, mask and hair
  // Only the two added aperture lenses: all original mask/hair triangles remain source-painted.
  if (v_class==4) return vec3(.952941,.647059,.360784)*clamp(dot(c,vec3(.2126,.7152,.0722))/.7,0.0,1.0);
  if (v_layer==1 || v_class==0) return c; // silver mask and white hair remain source-painted
  if (u_powerSuit>.5) { // fitted under-suit only; mask, hair and amber lenses bypass above
    float l=dot(c,vec3(.2126,.7152,.0722));
    return mix(vec3(.12,.14,.13),vec3(.29,.34,.30),smoothstep(.04,.48,l))*clamp(.65+l*1.45,.55,1.25);
  }
  if (v_class==2) return vec3(.157,.192,.180); // bounded derivative collar seal
  // Red fabric has nearly equal green/blue channels; warm leather, skin and bronze do not.
  // Relative chroma keeps the same hue selection in the source's painted shadows.
  float red=smoothstep(.18,.38,(c.r-max(c.g,c.b))/max(c.r,.01))*(1.0-smoothstep(.18,.45,abs(c.g-c.b)/max(max(c.g,c.b),.015)));
  float luminance=dot(c,vec3(.2126,.7152,.0722));
  vec3 fabric=mix(vec3(.157,.192,.180),vec3(.392,.471,.420),smoothstep(.08,.42,luminance));
  fabric*=clamp(luminance/.19,.20,1.65);
  vec3 result=mix(c,fabric,red);
  if(v_class==3) { // Offline forearm/hand region only; rigid leather/bronze is excluded.
    float skin=smoothstep(.05,.16,c.r-c.g)*smoothstep(.035,.12,c.g-c.b);
    result=mix(result,vec3(.188,.224,.204)*clamp(luminance*2.5,.35,1.4),skin);
  }
  if(u_body>1.5) return wraithCloth(result,c);
  if(u_body>.5) result=crystalBody(result,c);
  return result;
}
void main() {
  // below the ground, or near the Wayfarer in the water below its surface (CLOSE_VIEW_WATER: the surface, not the bank, is the cut)
  if(u_water.w>0.0&&dot(v_pos.xy-u_water.xy,v_pos.xy-u_water.xy)<u_water.w?v_pos.z<u_water.z:v_pos.z<0.0) discard;
  // Back faces of the added lenses must not shine through the source's open hair geometry.
  // Use the actual surface/view direction rather than the scene projection's winding convention.
  if(v_class==4 && dot(v_nrm,u_eye-v_pos)<=0.0) discard;
  const float bayer[16]=float[16](0.0,8.0,2.0,10.0,12.0,4.0,14.0,6.0,3.0,11.0,1.0,9.0,15.0,7.0,13.0,5.0);
  ivec2 pixel=ivec2(gl_FragCoord.xy)&ivec2(3);
  if(u_alpha <= (bayer[pixel.y*4+pixel.x]+.5)/16.0) discard;
  if(u_pass>.5) { outColor=vec4(u_sil*.1,.1); return; }
  g_facet=vec3(0.0); g_glint=vec3(0.0); g_emit=vec3(0.0);
  if(u_body>.5&&u_body<1.5) { vec3 F=normalize(cross(dFdx(v_pos),dFdy(v_pos))); if(dot(F,u_eye-v_pos)<0.0) F=-F; g_facet=F; vec3 dd; lightsAt(v_pos,F,22.0,dd,g_glint); }
  vec3 c=wayfarerPalette(texture(u_hero,vec3(v_uv,float(v_layer))).rgb)*u_tint;
  c=mix(c,vec3(.96,.34,.23),clamp(u_hit,0.0,1.0)*.6);
  vec3 dif,spe; lightsAt(v_pos,normalize(v_nrm),0.0,dif,spe);
  // Source is unlit with painted shading. Broad scene exposure, no second specular highlight.
  c*=max(vec3(.55),mix(vec3(1.0),dif,.35));
  c+=g_emit*u_tint*(1.0-clamp(u_hit,0.0,1.0)*.6);
  outColor=vec4(finish(atmos(c,v_pos,v_depth,dif)),1.0);
}
`;
// The crystal's weights (cosmetics step 4): per vertex, the share of its skin influence on the bones a crystal region names, so
// it is 1 inside the region, 0 outside it and blends where the skin blends (the elbow, the knee). `forearm`: the LowerArm, Fist
// and Thumb bones (from the elbow down); `shin` (Tim, 2026-11-28: "the feet and up to the shins... like it's made of ice"): the
// LowerLeg and Foot bones, and the rigid laces tied to the feet (an unskinned mesh counts whole when its own node is named).
// Packing (one static float, `a_class`, unchanged layout): palette class + `step` * crystal, crystal = max(forearm, shin) in
// [0, 1]; `step` (.4) keeps the fraction below .5, so the class still rounds to itself. The shader reads it back as v_crystal.
// Baked once per asset (setup only, cached per asset and region).
// Cosmetics step 5 adds the hand weights (`hands`: the Fist and Thumb bones, the Wraith armour's bare hands) in the fraction's low bits:
// heroClassFractions packs step * (crystal on a grid of `grid`, plus the hand in eighths of one grid cell), still below .5, and the
// shader's v_crystal reads the whole fraction over `step` exactly as before (to within one cell, 1/32).
export const HERO_CRYSTAL = Object.freeze({ nodes: /^(LowerArm|Fist\d?|Thumb\d)\.[LR]$/, shin: /^(LowerLeg|Foot|Toe\w*|Shoelace)\.[LR]$/, step: .4, grid: 32, hand: 7, hands: /^(Fist\d?|Thumb\d)\.[LR]$/ });
const REGION = new Map();
function regionWeights(asset, re) {
  let byAsset = REGION.get(re); if (!byAsset) { byAsset = new WeakMap(); REGION.set(re, byAsset); }
  let out = byAsset.get(asset); if (out) return out;
  const a = asset.arrays, nodes = asset.meta.nodes; out = new Float32Array(asset.vertexCount);
  for (const m of asset.meta.meshes) {
    if (!(m.skin >= 0)) { if (re.test(nodes[m.node]?.name || '')) out.fill(1, m.firstVertex, m.firstVertex + m.vertexCount); continue; }
    const joints = asset.skins[m.skin].joints;
    for (let v = m.firstVertex; v < m.firstVertex + m.vertexCount; v++) { let w = 0; for (let k = 0; k < 4; k++) { const j = joints[a.joints[v * 4 + k]]; if (a.weights[v * 4 + k] > 0 && re.test(nodes[j]?.name || '')) w += a.weights[v * 4 + k]; } out[v] = Math.min(1, w); } }
  byAsset.set(asset, out); return out;
}
export const heroForearmWeights = (asset) => regionWeights(asset, HERO_CRYSTAL.nodes);
export const heroShinWeights = (asset) => regionWeights(asset, HERO_CRYSTAL.shin);
const CRYSTAL = new WeakMap();
// The packed crystal weight per vertex: max(forearm, shin). Cached per asset.
export function heroCrystalWeights(asset) {
  let out = CRYSTAL.get(asset); if (out) return out;
  const f = heroForearmWeights(asset), l = heroShinWeights(asset); out = new Float32Array(asset.vertexCount);
  for (let v = 0; v < out.length; v++) out[v] = Math.max(f[v], l[v]);
  CRYSTAL.set(asset, out); return out;
}
// The hand weights the Wraith armour reads (cosmetics step 5): the same, on the hand bones only (HERO_CRYSTAL.hands).
export const heroHandWeights = (asset) => regionWeights(asset, HERO_CRYSTAL.hands);
// Crystal and hands into the fraction of the static palette class (setup only, cached per asset): step * (crystal on a grid of
// `grid`, plus the hand in eighths of one grid cell, centred so the shader's floor never lands a cell low).
const FRACTIONS = new WeakMap();
export function heroClassFractions(asset) {
  let out = FRACTIONS.get(asset); if (out) return out;
  const W = heroCrystalWeights(asset), H = heroHandWeights(asset), C = HERO_CRYSTAL; out = new Float32Array(asset.vertexCount);
  for (let v = 0; v < asset.vertexCount; v++) out[v] = C.step * (Math.round(W[v] * C.grid) + (Math.round(H[v] * C.hand) + .5) / (C.hand + 1)) / C.grid;
  FRACTIONS.set(asset, out); return out;
}
// The static attributes per vertex: uv (2), layer, class, and the bind position (3). The bind position is the source mesh's own
// (skinned meshes only; anything else, rigid pieces and procedural hair, gets `HERO_BIND_NONE`, below every painted region), so a
// pattern laid on it rides the skin through every pose with no per-frame cost. Baked once per asset (setup only, cached).
export const HERO_STATIC_FLOATS = 7;
export const HERO_BIND_NONE = -9;
const BIND = new WeakMap();
export function heroBindPositions(asset) {
  let out = BIND.get(asset); if (out) return out;
  out = new Float32Array(asset.vertexCount * 3); for (let v = 0; v < asset.vertexCount; v++) out[v * 3 + 1] = HERO_BIND_NONE;
  const P = asset.arrays.positions; for (const m of asset.meta.meshes) if (m.skin >= 0 && !m.procedural) out.set(P.subarray(m.firstVertex * 3, (m.firstVertex + m.vertexCount) * 3), m.firstVertex * 3);
  BIND.set(asset, out); return out;
}
export function createHeroGL(gl, compile, vertexCommon, fragmentCommon) {
  return { program: compile(gl, vertexCommon + HERO_VERTEX_BODY, fragmentCommon + HERO_FRAGMENT_BODY), asset: null, vao: null, dynamic: null, static: null, indices: null, texture: null, ready: false, failed: false, uploadBytes: 0 };
}
export function disposeHeroGL(gl, s, destroyProgram = false, keepTexture = false) {
  if (!s) return;
  for (const b of [s.dynamic,s.static,s.indices]) if(b) gl.deleteBuffer(b);
  if(s.vao) gl.deleteVertexArray(s.vao); if(s.texture&&!keepTexture) gl.deleteTexture(s.texture);
  if(destroyProgram&&s.program?.p)gl.deleteProgram(s.program.p);
  s.asset=null; s.ready=false; s.dynamic=s.static=s.indices=s.vao=null; if(!keepTexture){s.texture=null;s.images=null;}
}
export function prepareHeroGL(gl, s, asset) {
  if (!s || s.failed || !asset || gl.isContextLost?.()) return false;
  if (s.asset === asset && s.ready) return true;
  if (asset.images?.length !== 2 || asset.images.some(i => !i || i.width !== 1024 || i.height !== 1024)) return false;
  try {
    // A body switch (close-view-hero.ts closeViewHeroBodyAsset) shares the source textures: only the buffers are rebuilt.
    const reuse=!!s.texture&&s.images===asset.images;
    disposeHeroGL(gl,s,false,reuse);
    s.vao=gl.createVertexArray(); s.dynamic=gl.createBuffer(); s.static=gl.createBuffer(); s.indices=gl.createBuffer(); if(!reuse)s.texture=gl.createTexture();
    if(!s.vao||!s.dynamic||!s.static||!s.indices||!s.texture) throw new Error('Hero GL resources');
    gl.bindVertexArray(s.vao); const a=s.program.A;
    gl.bindBuffer(gl.ARRAY_BUFFER,s.dynamic); gl.bufferData(gl.ARRAY_BUFFER,asset.vertexCount*6*4,gl.DYNAMIC_DRAW);
    const attr=(name,size,stride,offset)=>{const k=a[name]; if(k!==undefined&&k>=0){gl.enableVertexAttribArray(k);gl.vertexAttribPointer(k,size,gl.FLOAT,false,stride,offset);}};
    attr('a_pos',3,24,0); attr('a_nrm',3,24,12);
    const data=new Float32Array(asset.vertexCount*HERO_STATIC_FLOATS),F=HERO_STATIC_FLOATS;
    const fraction=heroClassFractions(asset),bind=heroBindPositions(asset); // the crystal and hand weights (Crystalline and Wraith armour); the bind positions (the Ascetic's painted skin)
    for(let i=0;i<asset.vertexCount;i++){data[i*F]=asset.arrays.uvs[i*2];data[i*F+1]=asset.arrays.uvs[i*2+1];data[i*F+2]=asset.arrays.materialLayers[i];data[i*F+3]=asset.arrays.paletteClasses[i]+fraction[i];data[i*F+4]=bind[i*3];data[i*F+5]=bind[i*3+1];data[i*F+6]=bind[i*3+2];}
    gl.bindBuffer(gl.ARRAY_BUFFER,s.static);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);attr('a_uv',2,F*4,0);attr('a_layer',1,F*4,8);attr('a_class',1,F*4,12);attr('a_bind',3,F*4,16);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,s.indices);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,asset.arrays.indices,gl.STATIC_DRAW);
    if(!reuse){gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D_ARRAY,s.texture);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.pixelStorei(gl.UNPACK_ALIGNMENT,4);
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY,11,gl.RGBA8,1024,1024,2);
    for(let layer=0;layer<2;layer++) gl.texSubImage3D(gl.TEXTURE_2D_ARRAY,0,0,0,layer,1024,1024,1,gl.RGBA,gl.UNSIGNED_BYTE,asset.images[layer]);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_WRAP_T,gl.REPEAT);gl.generateMipmap(gl.TEXTURE_2D_ARRAY);}
    if (typeof gl.getError==='function') { const error=gl.getError(); if(typeof error==='number'&&error!==gl.NO_ERROR) throw new Error('Hero GL upload'); }
    s.asset=asset;s.images=asset.images;s.ready=true;s.uploadBytes=asset.vertexCount*24;
    return true;
  } catch { disposeHeroGL(gl,s);s.failed=true;return false; }
  finally { gl.bindVertexArray(null);gl.activeTexture(gl.TEXTURE0); }
}
export function uploadHeroFrame(gl,s,frame) {
  if(!frame?.ready||!s?.ready||s.asset!==frame.asset) return false;
  gl.bindBuffer(gl.ARRAY_BUFFER,s.dynamic);gl.bufferSubData(gl.ARRAY_BUFFER,0,frame.positionsNormals);return true;
}
// Returns the number of indexed draws. Afterimages (frame.ghosts, at most the pooled trail) are the same uploaded pose
// drawn again in the body pass only, offset and fainter, never as wall silhouettes.
export function drawHeroGL(gl,s,frame,pass,cam,light,silhouette) {
  const p=s.program,u=p.U;gl.useProgram(p.p);gl.bindVertexArray(s.vao);cam(p);light(p);
  gl.uniform1i(u.u_hero,3);gl.uniform1f(u.u_pass,pass);gl.uniform1f(u.u_alpha,frame.alpha);gl.uniform1f(u.u_powerSuit,frame.powerSuit?1:0);gl.uniform1f(u.u_body,frame.bodyShade>0?frame.bodyShade:0);{const T=frame.skinTone;gl.uniform4f(u.u_skinTone,T?T[0]:0,T?T[1]:0,T?T[2]:0,T?T[3]:0);} /* her skin tone (no allocation) */ gl.uniform1f(u.u_female,frame.asset?.body==='female'?1:0);gl.uniform3fv(u.u_tint,frame.tint);gl.uniform1f(u.u_hit,frame.hitFlash);gl.uniform3fv(u.u_sil,silhouette);gl.uniform3f(u.u_offset,0,0,0);
  gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D_ARRAY,s.texture);gl.drawElements(gl.TRIANGLES,frame.indexCount,gl.UNSIGNED_SHORT,0);
  let draws=1;const n=pass>.5?0:Math.min(frame.ghostCount|0,(frame.ghosts?.length|0)>>2);
  if(n>0){gl.uniform3fv(u.u_tint,frame.ghostTint);gl.uniform1f(u.u_hit,0);for(let i=0;i<n;i++){const o=i*4;gl.uniform3f(u.u_offset,frame.ghosts[o],frame.ghosts[o+1],frame.ghosts[o+2]);gl.uniform1f(u.u_alpha,frame.ghosts[o+3]);gl.drawElements(gl.TRIANGLES,frame.indexCount,gl.UNSIGNED_SHORT,0);draws++;}gl.uniform3f(u.u_offset,0,0,0);}
  gl.activeTexture(gl.TEXTURE0);return draws;
}
