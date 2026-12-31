// The Boss Forge's armour skins' looks (phase 3, 2026-12-29: Gilt armour from the Errata's Gilt Leaf, Mason's Hod armour from the
// Wallwright's Mortar Keystones, Lamplighter armour from the Kitefather's Kite Silk). Palette and accent only: the Wayfarer's own cut
// and kit, her cloth recoloured. Presentation only: no rule, stat, damage or generator reads anything here. cosmetics.ts
// COSMETIC_FORGED_ART holds the Wardrobe entries; boss-forge.ts FORGE_RECIPES the recipes.
// - Close View (close-view-hero-gl.ts u_body FORGE_SKIN_SHADE_FROM + index, forgeSkinGlsl): the source's red fabric (the cloth the
//   standard palette turns green) is laid in the look's `lo`..`hi` by its own light and shade, with a thin `accent` seam band in the
//   texture's own space (faded out far off, as Callow's band); leather and bronze are warmed a little toward the accent; the
//   lenses take `lens`; the mask and her hair keep their own paint. No triangle added.
// - Standard View (`std`, renderer.js?v=r1552-234ec715089e's suit drawing through cosmetics.ts std.armour.suit): the body's rects in `body`/`side`, the
//   `band` accent at the yoke, chevrons and belt, the hood, the plain silver `mask` with its `mark` stripe, the `eye` slit, the boots.
// Original designs. Pure data and strings: no DOM, no GL.
const F = Object.freeze;
export const FORGE_SKIN_SHADE_FROM = 21; // u_body 21..26 in FORGE_ARMOUR_LOOKS order (18-20 the boss armour skins; 24-26 the new world beasts', 2026-12-29)
export const FORGE_ARMOUR_LOOKS = F({
  gilt: F({ id: 'gilt:armour', name: 'Gilt armour', set: 'gilt', from: 'errata', material: 'giltLeaf',
    close: F({ lo: F([.26, .16, .05]), hi: F([.92, .72, .32]), accent: F([.48, .1, .07]), lens: F([1.0, .86, .5]) }),
    std: F({ body: '#c9a04a', side: '#9a7430', band: '#7a2a20', bandShade: '#5a1e16', hood: '#b08a3a', mask: '#d8dcdf', mark: '#7a2a20', eye: '#2a1e10', boot: '#4a3418' }) }),
  masonsHod: F({ id: 'masons-hod:armour', name: "Mason's Hod armour", set: 'masonsHod', from: 'wallwright', material: 'mortarKeystone',
    close: F({ lo: F([.14, .13, .12]), hi: F([.62, .59, .54]), accent: F([.52, .2, .12]), lens: F([.78, .84, .9]) }),
    std: F({ body: '#8c857a', side: '#666058', band: '#9a4a30', bandShade: '#70321f', hood: '#7a7368', mask: '#d8dcdf', mark: '#9a4a30', eye: '#1e1c1a', boot: '#3a3430' }) }),
  lamplighter: F({ id: 'lamplighter:armour', name: 'Lamplighter armour', set: 'lamplighter', from: 'kitefather', material: 'kiteSilk',
    close: F({ lo: F([.03, .05, .12]), hi: F([.2, .3, .55]), accent: F([.95, .62, .18]), lens: F([1.0, .74, .3]) }),
    std: F({ body: '#2a3a66', side: '#1c2848', band: '#e0a040', bandShade: '#a8701e', hood: '#22305a', mask: '#d8dcdf', mark: '#e0a040', eye: '#ffc25a', boot: '#161c30' }) }),
  // The three new world beasts (2026-12-29; Tim: "all these bosses get cosmetic rewards"), each themed on its beast, in its own colours:
  //   Quillmane armour (Gnashmane's Gnash Quill): mane-red cloth, a quill-bone seam, an amber lens.
  //   Forgeback armour (the Joka's Forge-Iron): near-black hide with a moss sheen, a forge-orange seam, an ember lens.
  //   Lumenpelt armour (Lumenlynx's Lumen Fur): pale pearl fur-white, a violet seam, a violet glow in the lens.
  quillmane: F({ id: 'quillmane:armour', name: 'Quillmane armour', set: 'quillmane', from: 'gnashmane', material: 'gnashQuill',
    close: F({ lo: F([.2, .04, .03]), hi: F([.78, .22, .14]), accent: F([.9, .85, .72]), lens: F([1.0, .7, .2]) }),
    std: F({ body: '#a42a1c', side: '#741a12', band: '#e9dcc0', bandShade: '#b8a684', hood: '#962216', mask: '#d8dcdf', mark: '#e9dcc0', eye: '#ffb22e', boot: '#3a120c' }) }),
  forgeback: F({ id: 'forgeback:armour', name: 'Forgeback armour', set: 'forgeback', from: 'kaiju', material: 'jokaIron',
    close: F({ lo: F([.03, .05, .04]), hi: F([.2, .3, .2]), accent: F([1.0, .54, .16]), lens: F([1.0, .78, .3]) }),
    std: F({ body: '#25332a', side: '#141c16', band: '#ff8a2a', bandShade: '#a85418', hood: '#1f2a22', mask: '#d8dcdf', mark: '#8a3a22', eye: '#ffcf5a', boot: '#0d120e' }) }),
  lumenpelt: F({ id: 'lumenpelt:armour', name: 'Lumenpelt armour', set: 'lumenpelt', from: 'lumenLynx', material: 'lumenFur',
    close: F({ lo: F([.42, .4, .5]), hi: F([.96, .95, .99]), accent: F([.55, .36, .85]), lens: F([.85, .7, 1.0]) }),
    std: F({ body: '#e6e2f0', side: '#c9c5d8', band: '#8a5cd6', bandShade: '#55339a', hood: '#d3cfe0', mask: '#d8dcdf', mark: '#8a5cd6', eye: '#c8a6ff', boot: '#55339a' }) }),
});
export const FORGE_ARMOUR_IDS = F(Object.keys(FORGE_ARMOUR_LOOKS));

const glf = (n) => { const t = Number(n).toFixed(4), u = t.includes('.') ? t : t + '.0'; return Number(n) < 0 ? `(${u})` : u; }, glv = (a) => `vec3(${a.map(glf).join(',')})`;
// The shader text (close-view-hero-gl.ts wayfarerPalette, before the boss skins): forgeBody(c) for u_body FORGE_SKIN_SHADE_FROM and up.
export function forgeSkinGlsl() {
  const fn = FORGE_ARMOUR_IDS.map((k, i) => { const C = FORGE_ARMOUR_LOOKS[k].close, S = glf(FORGE_SKIN_SHADE_FROM + i - .5);
    return `  if(u_body>${S}){ lo=${glv(C.lo)}; hi=${glv(C.hi)}; ac=${glv(C.accent)}; ln=${glv(C.lens)}; }`; }).reverse().join(' else\n');
  return `
vec3 forgeBody(vec3 c){
  vec3 lo=vec3(0.0),hi=vec3(0.0),ac=vec3(0.0),ln=vec3(0.0);
${fn}
  float l=dot(c,vec3(.2126,.7152,.0722));
  if(v_class==4) return ln*clamp(l/.7,0.0,1.0); // the lenses
  if(v_layer==1||v_class==0) return c; // the mask and her hair keep their own paint
  float red=smoothstep(.18,.38,(c.r-max(c.g,c.b))/max(c.r,.01))*(1.0-smoothstep(.18,.45,abs(c.g-c.b)/max(max(c.g,c.b),.015)));
  vec3 cloth=mix(lo,hi,smoothstep(.04,.42,l))*clamp(.75+l*.9,.6,1.25);
  float t=v_uv.y*6.0+v_uv.x*1.3,fr=fract(t),aa=fwidth(t)*1.5;
  float seam=smoothstep(.9-aa,.9,fr)*(1.0-smoothstep(.95,.95+aa,fr))*(1.0-smoothstep(.05,.12,fwidth(t)));
  cloth=mix(cloth,ac*mix(.7,1.05,smoothstep(.05,.5,l)),seam*.85);
  vec3 rest=mix(c,ac*(l*1.6+.08),.22); // leather and bronze warmed toward the accent
  return mix(rest,cloth,red);
}`;
}
