// One indexed hero, sharing the scene's two actor phases. Ordinary model buffers are untouched.
export const HERO_VERTEX_BODY = `
in vec3 a_pos; in vec3 a_nrm; in vec2 a_uv; in float a_layer; in float a_class;
out vec3 v_pos; out vec3 v_nrm; out vec2 v_uv; out float v_depth; out float v_crystal; out float v_hand;
flat out int v_layer; flat out int v_class;
uniform vec3 u_offset; // zero for the hero; a Shadow Boxing afterimage's place relative to it
// a_class carries the palette class and, in its fraction, the vertex's crystal weight (HERO_CRYSTAL: forearms and shins; zero elsewhere)
// and, in the fraction's low bits, its hand weight (heroClassFractions: the crystal on a grid of 32, the hand in eighths of a cell)
void main() { float d; vec3 p=a_pos+u_offset; gl_Position=project(p,d); v_depth=d; v_pos=p; v_nrm=a_nrm; v_uv=a_uv; v_layer=int(a_layer+.5); int k=int(a_class+.5); v_class=k; v_crystal=clamp((a_class-float(k))/.4,0.0,1.0); v_hand=floor(fract((a_class-float(k))/.4*32.0)*8.0)/7.0; } // .4: HERO_CRYSTAL.step; 32, 8, 7: HERO_CRYSTAL.grid, .hand
`;
export const HERO_FRAGMENT_BODY = `
precision highp sampler2DArray;
in vec3 v_pos; in vec3 v_nrm; in vec2 v_uv; in float v_depth; in float v_crystal; in float v_hand;
flat in int v_layer; flat in int v_class;
uniform sampler2DArray u_hero; uniform float u_pass; uniform float u_alpha; uniform float u_powerSuit;
uniform vec3 u_tint; uniform float u_hit; uniform vec3 u_sil; uniform vec4 u_water;
uniform float u_body; // a body skin's look (cosmetics.ts bodyLook().shade): 0 none, 1 Crystalline armour, 2 Wraith armour, 3 the Ascetic's Headdress, 4 Callow's suit, 5 the Likeness
vec3 g_facet; vec3 g_glint; // the crystal's flat facet normal (toward the eye) and its highlight, set in main() while u_body is on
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
vec3 asceticSkin(vec3 c) {
  float l=dot(c,vec3(.2126,.7152,.0722)), turn=clamp(dot(normalize(v_nrm),normalize(u_eye-v_pos)),0.0,1.0);
  // the painted outfit's shading kept only as a faint mottle (its seams and collar must not read), the form from the turn alone
  vec3 skin=mix(vec3(.70,.54,.41),vec3(.84,.68,.53),.55+.45*smoothstep(.04,.5,l));
  return skin*mix(.5,1.05,smoothstep(.0,.8,turn))+vec3(.07,.01,.0)*(1.0-turn)*(1.0-turn); // warm in the hollows, so the thin limbs and ribs read
}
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
vec3 wayfarerPalette(vec3 c) {
  if(u_body>4.5) return likenessGlaze(c); // the Likeness
  if(u_body>3.5) return callowCloth(c); // Callow's suit
  if(u_body>2.5) return (v_class==4||v_layer==1||v_class==0)?asceticGold(c):asceticSkin(c); // the Ascetic's Headdress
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
  g_facet=vec3(0.0); g_glint=vec3(0.0);
  if(u_body>.5&&u_body<1.5) { vec3 F=normalize(cross(dFdx(v_pos),dFdy(v_pos))); if(dot(F,u_eye-v_pos)<0.0) F=-F; g_facet=F; vec3 dd; lightsAt(v_pos,F,22.0,dd,g_glint); }
  vec3 c=wayfarerPalette(texture(u_hero,vec3(v_uv,float(v_layer))).rgb)*u_tint;
  c=mix(c,vec3(.96,.34,.23),clamp(u_hit,0.0,1.0)*.6);
  vec3 dif,spe; lightsAt(v_pos,normalize(v_nrm),0.0,dif,spe);
  // Source is unlit with painted shading. Broad scene exposure, no second specular highlight.
  c*=max(vec3(.55),mix(vec3(1.0),dif,.35));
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
    const data=new Float32Array(asset.vertexCount*4);
    const fraction=heroClassFractions(asset); // the crystal and hand weights (Crystalline and Wraith armour)
    for(let i=0;i<asset.vertexCount;i++){data[i*4]=asset.arrays.uvs[i*2];data[i*4+1]=asset.arrays.uvs[i*2+1];data[i*4+2]=asset.arrays.materialLayers[i];data[i*4+3]=asset.arrays.paletteClasses[i]+fraction[i];}
    gl.bindBuffer(gl.ARRAY_BUFFER,s.static);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);attr('a_uv',2,16,0);attr('a_layer',1,16,8);attr('a_class',1,16,12);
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
  gl.uniform1i(u.u_hero,3);gl.uniform1f(u.u_pass,pass);gl.uniform1f(u.u_alpha,frame.alpha);gl.uniform1f(u.u_powerSuit,frame.powerSuit?1:0);gl.uniform1f(u.u_body,frame.bodyShade>0?frame.bodyShade:0);gl.uniform3fv(u.u_tint,frame.tint);gl.uniform1f(u.u_hit,frame.hitFlash);gl.uniform3fv(u.u_sil,silhouette);gl.uniform3f(u.u_offset,0,0,0);
  gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D_ARRAY,s.texture);gl.drawElements(gl.TRIANGLES,frame.indexCount,gl.UNSIGNED_SHORT,0);
  let draws=1;const n=pass>.5?0:Math.min(frame.ghostCount|0,(frame.ghosts?.length|0)>>2);
  if(n>0){gl.uniform3fv(u.u_tint,frame.ghostTint);gl.uniform1f(u.u_hit,0);for(let i=0;i<n;i++){const o=i*4;gl.uniform3f(u.u_offset,frame.ghosts[o],frame.ghosts[o+1],frame.ghosts[o+2]);gl.uniform1f(u.u_alpha,frame.ghosts[o+3]);gl.drawElements(gl.TRIANGLES,frame.indexCount,gl.UNSIGNED_SHORT,0);draws++;}gl.uniform3f(u.u_offset,0,0,0);}
  gl.activeTexture(gl.TEXTURE0);return draws;
}
