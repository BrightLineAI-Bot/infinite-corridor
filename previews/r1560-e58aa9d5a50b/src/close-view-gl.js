import { MODEL_FLOATS, SKY_HAMMER_CRACKS, SKY_HAMMER_COLOURS, SKY_HAMMER_VEIN_UNIFORM } from "./close-view-models.js?v=r1560-e58aa9d5a50b";
import { OUTDOOR, GREAT_TREE_DRESS, SKY_FACE } from "./close-view-outdoor.js?v=r1560-e58aa9d5a50b"; // the towering structures' faces, air and cloud deck (OUTDOOR.towering)
import { buildVisualRevision } from "./building.js?v=r1560-e58aa9d5a50b";
import { TURNING } from "./treasure-annex-state.js?v=r1560-e58aa9d5a50b"; // turning crossings: the gilt seams in the walls (TURNING.seams)
const gilf = (v) => Number(v).toFixed(4); // (the wall shader is written before glf below)
import { createHeroGL, prepareHeroGL, uploadHeroFrame, drawHeroGL, disposeHeroGL } from './close-view-hero-gl.js?v=r1560-e58aa9d5a50b';
import { createFireCloneGL, drawFireClonesGL, disposeFireCloneGL } from './fire-clone-hero.js?v=r1560-e58aa9d5a50b'; // Fire Lord's flame clones on the hero model (2026-12-12)
import { createBeastGL, prepareBeastMesh, drawBeastsGL, disposeBeastGL } from './close-view-beast-gl.js?v=r1560-e58aa9d5a50b'; // release 891: world beasts' skinned bodies
// Close View's GPU scene (version 4, release 793; version 5, release 794).
//
// Version 4 (Tim, 2026-11-06: "the floor moves and shifts a lot... it's re-rendered every time you walk... it looks like it's
// just made of water... there should be a ceiling... the walls look like they're just 3D rendered... the holes and so on look
// weird... it seems a little bit choppy"). Why the floor swam (versions 1-3): the floor was a stack of screen-space bands, each
// one or two triangles of the ground texture under an affine map. A floor seen in perspective is a projective map; an affine
// map is exact only at its corners, so inside every band the floor was stretched and squeezed by a few pixels, in a pattern
// fixed to the screen. Here the floor is not mapped at all: one full-screen pass casts a ray from the camera through every
// pixel to the floor plane (or up to the ceiling plane) and shades that exact world point. Nothing swims.
//
// Version 5 (release 794; Tim, 2026-11-06: "the look of the keep is more like a backrooms, instead of some kind of oppressive,
// dark, ancient structure... more detail and structure... it seems like you're just in a room instead of in an environment
// or atmosphere. We need more atmosphere... where we're tearing through the walls"). The place is now built and lit, not
// painted:
// - A theme per building kind (CLOSE_VIEW.themes; close-view.ts closeViewTheme) sets every material, light and the air.
// - The floor is procedural in the shader, world-anchored and crisp at any distance (flagstones, planks, a worn rug, packed
//   dirt, resin, plating...), by the material of each tile (the mask). The ordinary renderer's ground texture now carries
//   only what lies on the floor (telegraphs, traps, marks, the aim chevron), composited over it: the magnified tile art is gone.
// - Walls are coursed stone (or dirt and roots, chitin ribs, decayed panels) with bevelled blocks and deep mortar, lit through
//   a normal taken from a procedural height (derivative bump mapping), with real geometry for pilasters, a plinth and a cornice,
//   and arches with a soffit over doorways, built once a floor into a static vertex buffer (no per-frame wall work on the CPU).
// - The ceiling has vault ribs (or beams, organic ribs, conduits) and falls into darkness above.
// - Light is low ambient, the Wayfarer's carried light with a soft falloff, and up to 8 placed sources (sconces, candles,
//   pods, failing lamps) chosen from the map, each a warm pool with a gentle flicker (still with reduced motion); distance fog
//   and a low ground haze lit by the lights; a colour grade and vignette per theme; dust motes near lights (full tier).
// - Nothing is ever drawn translucent to show the Wayfarer: the camera is pulled in along the boom instead (close-view.ts), and
//   anything that must still hide them shows them as a crisp silhouette through it (the depth GREATER pass).
// - That silhouette pass (Tim, 2026-11-19) compares against walls and solid architecture only: the props (crates, cabinets,
//   furniture: the solids buffer's prop range, GLF.propA..propB) are drawn after it, so nothing shows through a prop; and only the
//   model vertex runs close-view.ts lists (GLF.silRuns: the Wayfarer, and creatures not within CLOSE_VIEW_VISIBILITY.silhouette.near
//   of her, not engaging her, not dying) take it. Cards and beasts carry the same rule in their own data.
// - The fixed-distance orbit (Tim, 2026-11-18; close-view.ts CLOSE_VIEW.camera.orbit) replaces that pull: the camera keeps its
//   distance, and walls, trim and ceilings between the eye and the Wayfarer are cut away inside a modest screen-space ellipse round
//   her body (WALL_CUT_GLSL, in the walls' depth pass; the floor's underside in the environment pass). Only nearer than her body,
//   only inside the ellipse: nothing else is ever seen through a wall.
//
// Nothing here is allocated per frame: the dynamic vertex arrays are preallocated and grown by doubling; the static wall buffer
// is uploaded once a floor; the mask (one texel a tile) is rebuilt only when the floor or what has been seen of it changes.
// Without WebGL2 (an old browser, a lost context, the tests' recording canvases) close-view.ts draws its 2D view as before.

const VS_COMMON = `#version 300 es
precision highp float;
uniform vec2 u_cam; uniform vec2 u_fwd; uniform vec2 u_right; uniform float u_hc; uniform float u_cosP; uniform float u_sinP; uniform float u_F; uniform vec2 u_pp; uniform vec2 u_size;
const float NEAR = 0.05; const float FAR = 64.0;
vec4 project(vec3 P, out float depth) {
  vec2 d = P.xy - u_cam; float u = dot(d, u_right), v = dot(d, u_fwd), dz = P.z - u_hc;
  depth = v * u_cosP - dz * u_sinP; float up = v * u_sinP + dz * u_cosP;
  float X = u_pp.x * depth + u_F * u, Y = u_pp.y * depth - u_F * up;
  return vec4(2.0 * X / u_size.x - depth, depth - 2.0 * Y / u_size.y, (depth * (FAR + NEAR) - 2.0 * FAR * NEAR) / (FAR - NEAR), depth);
}
`;
// Lights, fog, haze and the finish, shared by every pass that shades the place.
const FS_COMMON = `#version 300 es
precision highp float;
precision highp int;
uniform vec2 u_player; uniform vec3 u_eye; uniform float u_time; uniform vec2 u_dev;
uniform vec3 u_amb; uniform vec3 u_torch; uniform vec4 u_torchP; // torch: colour; (reach, strength, height, wrap)
uniform vec4 u_lp[8]; uniform vec4 u_lc[8]; uniform int u_nl; // placed lights: (x, y, z, reach), (r, g, b, strength)
uniform vec4 u_sun; uniform vec3 u_sunC; // outdoors (close-view-outdoor.ts): the sun's direction and colour; black indoors, so it adds nothing
uniform vec4 u_fogP; uniform vec3 u_fog; uniform vec3 u_haze; uniform vec4 u_grade; uniform vec4 u_finish; // fogP: near, far, haze density, haze height; grade: tint, contrast; finish: vignette, haze light, ambient floor, -
float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec2 hash22(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.xx + p3.yz) * p3.zy); }
float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1, 0)), u.x), mix(hash12(i + vec2(0, 1)), hash12(i + vec2(1, 1)), u.x), u.y); }
float fbm(vec2 p) { return vnoise(p) * .55 + vnoise(p * 2.07 + 7.3) * .3 + vnoise(p * 4.3 - 3.1) * .15; }
// voronoi cells (resin, chitin): the distance to the nearest centre and to the border, and the cell's id
vec3 cells(vec2 p) { vec2 i = floor(p), f = fract(p); float d1 = 8.0, d2 = 8.0; vec2 id = vec2(0.0);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y), o = hash22(i + g) * 0.8 + 0.1, r = g + o - f; float d = dot(r, r); if (d < d1) { d2 = d1; d1 = d; id = i + g; } else if (d < d2) d2 = d; }
  return vec3(sqrt(d1), sqrt(d2) - sqrt(d1), hash12(id)); }
// an antialiased line of half-width w (in the units of x) at x = 0
float aline(float x, float w) { float f = max(fwidth(x), 1e-4); return 1.0 - smoothstep(w - f, w + f, abs(x)); }
// a light's falloff: full near, soft, nothing at its reach
float falloff(float d, float R) { float x = d / R; float k = clamp(1.0 - x * x, 0.0, 1.0); return k * k / (1.0 + 2.5 * x * x); }
// the light reaching P (normal N, seen from the eye): diffuse into dif, a highlight into spe
void lightsAt(vec3 P, vec3 N, float shin, out vec3 dif, out vec3 spe) {
  vec3 V = normalize(u_eye - P); dif = u_amb; spe = vec3(0.0);
  vec3 L = vec3(u_player, u_torchP.z) - P; float l = max(length(L), 1e-3); L /= l; float a = falloff(l, u_torchP.x) * u_torchP.y;
  float nd = dot(N, L); dif += u_torch * a * clamp((nd + u_torchP.w) / (1.0 + u_torchP.w), 0.0, 1.0);
  if (shin > 0.0) spe += u_torch * a * pow(max(dot(reflect(-L, N), V), 0.0), shin);
  dif += u_sunC * clamp((dot(N, u_sun.xyz) + .12) / 1.12, 0.0, 1.0); if (shin > 0.0) spe += u_sunC * pow(max(dot(reflect(-u_sun.xyz, N), V), 0.0), shin) * .6;
  for (int i = 0; i < 8; i++) { if (i >= u_nl) break; vec3 Q = u_lp[i].xyz - P; float q = max(length(Q), 1e-3); Q /= q; float k = falloff(q, u_lp[i].w) * u_lc[i].w;
    if (k <= 0.0) continue; dif += u_lc[i].rgb * k * clamp((dot(N, Q) + .25) / 1.25, 0.0, 1.0); if (shin > 0.0 && i < 2) spe += u_lc[i].rgb * k * pow(max(dot(reflect(-Q, N), V), 0.0), shin); } // highlights from the carried light and the two nearest only
}
// towering structures (close-view-outdoor.ts OUTDOOR.towering): the air far below the eye on a towering top (u_tower: most,
// from, full, -), and far above it at a towering structure's foot (u_towerR), fading toward u_towerC; zero indoors
// CANOPY_BANDS (close-view-outdoor.ts canopyBands): a great tree's levels seen apart: the w of either is the most it fades (0: 0.9, as before),
// and u_keep (x, y, z, radius; radius 0: none) a place it never fades (the way on, the warden), seen through the air as a beacon
uniform vec4 u_tower; uniform vec4 u_towerR; uniform vec3 u_towerC; uniform vec4 u_keep;
vec3 towerAir(vec3 col, vec3 P) { float d = u_eye.z - P.z;
  float k = u_tower.x * smoothstep(u_tower.y, u_tower.z, d) + u_towerR.x * smoothstep(u_towerR.y, u_towerR.z, -d), cap = max(u_tower.w, u_towerR.w);
  if (u_keep.w > 0.0) k *= smoothstep(u_keep.w * 0.6, u_keep.w, length(P - u_keep.xyz)); return mix(col, u_towerC, clamp(k, 0.0, cap > 0.0 ? cap : 0.9)); }
// the air between the eye and P: a low haze that the lights glow in, then the fog
vec3 atmos(vec3 col, vec3 P, float depth, vec3 lit) {
  float f = clamp((depth - u_fogP.x) / (u_fogP.y - u_fogP.x), 0.0, 1.0); f = f * f * (3.0 - 2.0 * f);
  float hz = u_finish.z > 0.5 ? (1.0 - exp(-depth * u_fogP.z)) * exp(-max(P.z, 0.0) / u_fogP.w) : 0.0;
  col = mix(col, u_haze + lit * u_finish.y, clamp(hz, 0.0, 0.8));
  return mix(towerAir(col, P), u_fog, f);
}
// the finish: a gentle shoulder, the theme's grade, the vignette
vec3 finish(vec3 c) { c = max(c, 0.0); c = c / (1.0 + c * 0.22); c = pow(c, vec3(u_grade.w)) * u_grade.rgb;
  vec2 q = gl_FragCoord.xy / u_dev - 0.5; return c * (1.0 - u_finish.x * smoothstep(0.28, 0.86, length(q * vec2(1.0, 1.12)))); }
// bump: the normal of a surface (true normal N, world point P) whose height above it is h (derivatives in screen space)
vec3 bump(vec3 N, vec3 P, float h) { vec3 dpx = dFdx(P), dpy = dFdy(P); float hx = dFdx(h), hy = dFdy(h);
  vec3 r1 = cross(dpy, N), r2 = cross(N, dpx); float det = dot(dpx, r1); if (abs(det) < 1e-9) return N;
  vec3 g = sign(det) * (hx * r1 + hy * r2); return normalize(abs(det) * N - g); }
// coursed stone in (x along, y up), tiles: courses ch high, blocks about bl long; returns the height (0 in the joints,
// 1 on a block's face), the block's id, and the mortar's share
float ashlar(vec2 q, float ch, float bl, float bev, float rough, out vec2 id, out float mortar) {
  float row = floor(q.y / ch), ry = q.y - row * ch, cw = bl * 0.5, x = q.x + hash12(vec2(row, 7.13)) * bl * 3.0, cell = floor(x / cw), fx = x - cell * cw;
  float dl = fx, dr = cw - fx; bool jl = hash12(vec2(cell, row)) > 0.42, jr = hash12(vec2(cell + 1.0, row)) > 0.42;
  if (!jl) dl += cw; if (!jr) dr += cw; id = vec2(jl ? cell : cell - 1.0, row);
  float lift = (hash12(id + 3.7) - 0.5) * ch * 0.16; // each block sits a little high or low in its course
  float dy = min(ry - max(lift, 0.0), ch - ry + min(lift, 0.0)), e = min(min(dl, dr), dy);
  float m = u_finish.z > 0.5 ? 0.008 + 0.009 * vnoise(q * 13.0) + rough * 0.012 * step(0.82, vnoise(q * 5.0 + id)) : 0.012; // low tier: plain joints // chipped: the joint widens where an edge broke
  mortar = 1.0 - smoothstep(m - fwidth(e), m + fwidth(e), e);
  float h = smoothstep(m, m + bev * (0.6 + 0.8 * hash12(id)), e);
  if (u_finish.z > 0.5) h *= 0.82 + 0.18 * vnoise(q * 9.0 + id * 3.1) - rough * 0.25 * smoothstep(0.72, 0.95, vnoise(q * 17.0 + id)); // pits and chips in the face
  return h;
}
out vec4 outColor;
`;

// ---------------------------------------------------------------------------------------------- the environment: floor, ceiling, pits, lava
const ENV_VS = `#version 300 es
in vec2 a_pos; void main() { gl_Position = vec4(a_pos, 1.0, 1.0); }`; // at the far plane: behind every wall
const ENV_FS = FS_COMMON + `
uniform vec2 u_cam; uniform vec2 u_fwd; uniform vec2 u_right; uniform float u_hc; uniform float u_cosP; uniform float u_sinP; uniform float u_F; uniform vec2 u_pp; uniform vec2 u_size;
uniform float u_terrain;
uniform sampler2D u_ground; uniform vec4 u_gmap; uniform vec2 u_tex; // gmap: px per tile, x0, y0 (device px of world 0,0), the texture's last row of ground
uniform highp usampler2D u_mask; uniform ivec2 u_mapSize;
uniform vec4 u_ceil; uniform vec3 u_ceilRGB; uniform vec4 u_ceilK; // ceil: height, on (0/1), bay (tiles), detail (0/1); ceilK: kind, rib width, darkness above, -
uniform vec4 u_space; /* seed realms: the cosmos below glass and through open bays (on, strength, nebula detail, -) */ uniform vec4 u_hall; uniform vec3 u_backdrop[3]; // backdrop kind, open roof, skylight (1) or arena sky (2), shaft depth
uniform vec4 u_pit; uniform vec3 u_stone; uniform vec3 u_lip; uniform vec3 u_safe; uniform vec4 u_safeP; // pit: hole depth, chasm depth, darkening a tile, lip width; safeP: near, full, breath, on
uniform vec4 u_lava; uniform vec3 u_lavaA; uniform vec3 u_lavaB; uniform vec3 u_lavaC; uniform vec3 u_chasm; // lava: scale, flow, light, light reach
uniform vec3 u_inlayColors[3];
uniform vec4 u_floorP; uniform vec3 u_floorRGB; uniform vec3 u_floorJ; uniform vec3 u_rug; uniform vec4 u_floorQ; // floorP: kind, stone size, wear, sewer; floorQ: bump on, wet, detail on, -
// outdoors (close-view-outdoor.ts): outdoor: on, the ordinary art's blend band (from, to: tiles from the Wayfarer), detail on;
// skyZ: zenith, cloud cover; skyH: horizon, ridge height; ridge: its colour, roughness; outW: water base, glance, ripple scale,
// ripple strength; outR: a level's foot width, its darkness, the lip's width, its light; outD: detail strength, its near and
// far fade, the sun's glint on water. terrainTex: one texel a tile (colour; flags: water, outcrop, level, surface class).
uniform float u_edge; // tiles past the section's edge over which the open ground melts into the far haze (CLOSE_VIEW.camera.edgeFog; 0 indoors)
uniform vec4 u_outdoor; uniform vec4 u_skyZ; uniform vec4 u_skyH; uniform vec4 u_ridge; uniform vec4 u_lm[6]; uniform vec4 u_lmC[6]; uniform vec4 u_outW; uniform vec4 u_outR; uniform vec4 u_outD; uniform sampler2D u_terrainTex;
// outX (the world pass, close-view-outdoor.ts OUTDOOR.ground and OUTDOOR.water): how much of the ordinary art's tile-scale
// detail a land texel keeps (the rest is its own smoothed colour), the shore's wet band (tiles), foam strength, and 1 when
// the water must keep the ordinary art (rafts drawn on it); outY: deep water's darkening, shallow water's lift, the
// shoreline's wander (tiles), the reflection's clouds (1 balanced and full)
uniform vec4 u_outX; uniform vec4 u_outY; uniform vec4 u_sea; // u_sea (close-view-outdoor.ts OUTDOOR.sea): the open water's swell (strength, wavenumber a tile, speed) and how far the sea runs on toward the horizon (0: no farther than the ground; negative on a coast, whose edge tiles run on instead of open sea)
// the sky's mood (close-view-outdoor.ts OUTDOOR.moods): mood: stars, the clouds' dark undersides, the moon (1: its disc for the
// sun's), a distant lightning flash now (0-1; 0 with reduced motion); moodC: the clouds' colour, the flash's azimuth (radians)
uniform vec4 u_mood; uniform vec4 u_moodC;
// the orbit's cutout (close-view.ts wallCutout): cut: centre (device px), half width (device px), depth; cutB: on, height share,
// soft share, eye under the floor; cutC: eye over the ceiling, eye over the walls' tops or in a wall, rock share, underside share
uniform vec4 u_cut; uniform vec4 u_cutB; uniform vec4 u_cutC;
float cutR() { return length((gl_FragCoord.xy - u_cut.xy) / max(vec2(u_cut.z, u_cut.z * u_cutB.y), vec2(1.0))); }
uvec4 maskAt(ivec2 T) { if (T.x < 0 || T.y < 0 || T.x >= u_mapSize.x || T.y >= u_mapSize.y) return uvec4(0u, 0u, 0u, 1u); return texelFetch(u_mask, T, 0); }
bool pitCode(uint g) { return g == 1u || g == 3u || g == 4u || g == 5u; }
bool wallAt(ivec2 T) { return (maskAt(T).a & 1u) == 1u; }
uint matAt(ivec2 T) { return maskAt(T).b >> 1u; }
// what lies on the floor (the ordinary renderer's marks and telegraphs, premultiplied; clear where nothing does)
vec4 overlayAt(vec2 P) { vec2 px = P * u_gmap.x + u_gmap.yz; if (px.x < 0.0 || px.y < 0.0 || px.y > u_gmap.w || px.x > u_tex.x) return vec4(0.0); return texture(u_ground, px / u_tex); }
// down through a hole: the first inner wall the ray meets, or the bottom
vec3 pitColor(vec2 P, vec3 dir, uint code, bool safe) {
  float D = code == 5u ? u_hall.w : code == 3u ? u_pit.y : u_pit.x; vec2 h = dir.xy; float hl = max(length(h), 1e-5); vec2 hd = h / hl; float descent = -dir.z / hl;
  ivec2 T = ivec2(floor(P)); vec2 st = vec2(hd.x >= 0.0 ? 1.0 : -1.0, hd.y >= 0.0 ? 1.0 : -1.0); vec2 ah = max(abs(hd), vec2(1e-5));
  vec2 tMax = (vec2(T) + max(st, vec2(0.0)) - P) / (st * ah), tDelta = 1.0 / ah; float hitT = -1.0, side = 0.0;
  for (int i = 0; i < 10; i++) { float tN = min(tMax.x, tMax.y); if (tN * descent >= D) break;
    if (tMax.x < tMax.y) { T.x += int(st.x); tMax.x += tDelta.x; side = 0.0; } else { T.y += int(st.y); tMax.y += tDelta.y; side = 1.0; }
    uvec4 m = maskAt(T); if (!pitCode(m.g)) { hitT = tN; break; } }
  if (hitT < 0.0) { return code == 5u ? u_backdrop[0] : code == 3u ? u_chasm * 0.55 : vec3(0.0); }
  float depth = hitT * descent; vec2 W = P + hd * hitT; float along = side < 0.5 ? W.y : W.x;
  float strata = aline(fract(depth * 3.2 + hash12(vec2(floor(along * 1.5), 3.0)) * 0.3) - 0.5, 0.06);
  vec3 c = u_stone * (0.82 + 0.22 * vnoise(vec2(along * 5.0, depth * 7.0))) * (1.0 - 0.35 * strata) * (side < 0.5 ? 0.8 : 1.0);
  vec3 dif, spe; lightsAt(vec3(W, -depth), vec3(0.0, 0.0, 1.0), 0.0, dif, spe); c *= dif * exp(-depth * u_pit.z);
  if (code == 3u) c += u_chasm * smoothstep(0.0, D, depth) * 0.6;
  if (code == 5u) c = mix(c, u_backdrop[1] * 0.3, smoothstep(0.0, D, depth));
  float lip = 1.0 - smoothstep(u_pit.w * 0.6, u_pit.w, depth);
  vec3 lipC = u_lip * dif;
  if (safe && u_safeP.w > 0.5) { float d = length(W - u_player), a = (1.0 - smoothstep(u_safeP.y, u_safeP.x, d)) * u_safeP.z; lipC = mix(lipC, u_safe, a); }
  return mix(c, lipC, lip);
}
vec3 lavaColor(vec2 P, ivec2 T) {
  vec2 q = P * u_lava.x; float t = u_time * u_lava.y;
  float n = vnoise(q + vec2(t, t * 0.6)) * 0.62 + vnoise(q * 2.3 - vec2(t * 0.7, t * 1.3)) * 0.38;
  float vein = 1.0 - smoothstep(0.0, 0.07, abs(n - 0.52));
  vec3 c = mix(u_lavaA, u_lavaB, smoothstep(0.32, 0.72, n)); c = mix(c, u_lavaC, vein * 0.85);
  vec2 f = fract(P); float e = 1.0;
  if (maskAt(T + ivec2(-1, 0)).g != 2u) e = min(e, f.x); if (maskAt(T + ivec2(1, 0)).g != 2u) e = min(e, 1.0 - f.x);
  if (maskAt(T + ivec2(0, -1)).g != 2u) e = min(e, f.y); if (maskAt(T + ivec2(0, 1)).g != 2u) e = min(e, 1.0 - f.y);
  return mix(u_lavaA * 0.6, c, smoothstep(0.02, 0.16, e));
}
// how far P is from the edge of its tile's run of the same material (for a rug's border)
float runEdge(vec2 P, ivec2 T, uint mat) { vec2 f = fract(P); float e = 1.0;
  if (matAt(T + ivec2(-1, 0)) != mat || wallAt(T + ivec2(-1, 0))) e = min(e, f.x); if (matAt(T + ivec2(1, 0)) != mat || wallAt(T + ivec2(1, 0))) e = min(e, 1.0 - f.x);
  if (matAt(T + ivec2(0, -1)) != mat || wallAt(T + ivec2(0, -1))) e = min(e, f.y); if (matAt(T + ivec2(0, 1)) != mat || wallAt(T + ivec2(0, 1))) e = min(e, 1.0 - f.y); return e; }
// The floor's material at P: albedo, height (for the bump) and wetness (for a highlight). mat: 0 the theme's own floor,
// 1 mosaic, 2 planks, 3 a rug, 4 ceramic tiles, 5 concrete, 6 packed dirt, 7 resin, 8 flesh, 9 crystal, 10 plating.
vec3 floorMat(vec2 P, ivec2 T, uint mat, out float h, out float wet) {
  uint k = mat == 0u ? uint(u_floorP.x) : mat; vec3 c = u_floorRGB; h = 1.0; wet = u_floorQ.y; vec2 id; float mortar;
  float grime = u_finish.z > 0.5 ? vnoise(P * 1.3) : 0.0; float wear = u_floorP.z;
  if (k == 0u || k == 1u || k == 3u) { // flagstones (also under a rug and between the mosaic's stones)
    float s = u_floorP.y; h = ashlar(vec2(P.x, P.y), s, s * 1.6, 0.05, 0.3, id, mortar);
    c = u_floorRGB * (0.72 + 0.4 * hash12(id)) * (u_finish.z > 0.5 ? 0.85 + 0.25 * vnoise(P * 3.0 + id) : 1.0); c = mix(c, u_floorJ, mortar);
    if (k == 1u) { vec2 t = P * 10.0 + vec2(vnoise(P * 3.0), vnoise(P * 3.0 + 5.0)) * 0.35; vec2 tf = abs(fract(t) - 0.5); float tess = smoothstep(0.36 - fwidth(t.x), 0.44, max(tf.x, tf.y)); vec2 ti = floor(t); // an old mosaic: small, uneven tesserae
      float lat = abs(fract(P.x * 0.5) - 0.5) + abs(fract(P.y * 0.5) - 0.5), band = step(abs(lat - 0.3), 0.06) + step(lat, 0.08); vec3 a = vec3(0.24, 0.22, 0.19), b = vec3(0.21, 0.1, 0.08);
      c = mix(mix(a, b, clamp(band, 0.0, 1.0)) * (0.7 + 0.45 * hash12(ti)) * (0.75 + 0.3 * fbm(P * 1.1)), u_floorJ, tess * 0.85); h = 1.0 - tess * 0.5; if (hash12(ti + 3.0) > 0.93) { c = u_floorJ * 1.2; h = 0.2; } } // a few lost
    if (k == 3u) { float e = runEdge(P, T, mat); float fringe = vnoise(P * 40.0) * 0.03; float inRug = smoothstep(0.05 + fringe, 0.08 + fringe, e);
      float border = aline(e - 0.17, 0.025) + aline(e - 0.24, 0.012); float weave = 0.85 + 0.15 * vnoise(vec2(P.x * 60.0, P.y * 6.0)) * vnoise(vec2(P.x * 6.0, P.y * 60.0));
      float lat = abs(fract(P.x * 1.25) - 0.5) + abs(fract(P.y * 1.25) - 0.5), motif = aline(lat - 0.34, 0.018) + aline(lat - 0.12, 0.012) * 0.6; // a worn lattice, medallions in it
      vec3 r = u_rug * weave * (0.7 + 0.35 * fbm(P * 0.9)); r = mix(r, u_rug * vec3(2.1, 1.7, 1.2), clamp(border + motif * 0.7, 0.0, 1.0) * 0.55);
      r *= 1.0 - 0.45 * smoothstep(0.55, 0.85, vnoise(P * 2.2)) * wear; // worn through to the weft
      c = mix(c, r, inRug); h = mix(h, 1.0, inRug); wet = mix(wet, 0.0, inRug); }
  } else if (k == 2u) { // planks along x, dark gaps, grain, nail heads
    float w = 0.24, row = floor(P.y / w), ry = P.y - row * w, off = hash12(vec2(row, 1.7)) * 2.0, len = 1.2 + hash12(vec2(row, 2.9)) * 1.3, px = P.x + off, pi = floor(px / len), fx = px - pi * len;
    float gap = 1.0 - smoothstep(0.006, 0.012 + fwidth(ry), min(ry, w - ry)), end = 1.0 - smoothstep(0.004, 0.01 + fwidth(fx), min(fx, len - fx)); id = vec2(pi, row);
    float grain = vnoise(vec2(px * 3.0, ry * 90.0 + hash12(id) * 9.0)); c = vec3(0.27, 0.19, 0.12) * (0.65 + 0.5 * hash12(id)) * (0.8 + 0.3 * grain);
    float nail = 1.0 - smoothstep(0.008, 0.014, length(vec2(min(fx, len - fx) - 0.06, ry - w * 0.5))); c = mix(c, vec3(0.08), max(max(gap, end), nail * 0.8)); h = 1.0 - max(gap, end); wet *= 0.3;
  } else if (k == 4u) { // ceramic tiles, cracked, grout
    vec2 t = P * 2.0; vec2 tf = abs(fract(t) - 0.5); float g = smoothstep(0.455, 0.48, max(tf.x, tf.y)); id = floor(t);
    c = vec3(0.36, 0.37, 0.35) * (0.8 + 0.3 * hash12(id)); float crack = aline(vnoise(P * 6.0 + id) - 0.5, 0.004) * step(0.7, hash12(id + 9.0)); c = mix(c, vec3(0.08), max(g * 0.8, crack)); h = 1.0 - g;
  } else if (k == 5u) { c = vec3(0.3, 0.3, 0.29) * (0.75 + 0.35 * fbm(P * 2.0)); float crack = aline(vnoise(P * 2.6) - 0.5, 0.006) * step(0.45, vnoise(P * 0.8 + 4.0)); c *= 1.0 - 0.55 * crack; h = 1.0 - crack * 0.5;
  } else if (k == 6u) { // packed dirt: clods, pebbles, root threads
    float n = fbm(P * 2.3); c = vec3(0.23, 0.17, 0.11) * (0.7 + 0.5 * n); vec3 pc = cells(P * 5.0); float peb = 1.0 - smoothstep(0.08, 0.13, pc.x); peb *= step(0.9, pc.z);
    c = mix(c, c * 1.25 + 0.02, peb * 0.6); float root = aline(vnoise(P * vec2(1.3, 4.0)) - 0.5, 0.02) * step(0.5, vnoise(P * 0.7)); c = mix(c, vec3(0.12, 0.08, 0.05), root * 0.8);
    h = n * 0.5 - root * 0.1; wet *= 0.5;
  } else if (k == 7u || k == 8u || k == 9u) { // resin, flesh, crystal resin: cells with wet sheen and faint light in the seams
    vec3 v = cells(P * (k == 8u ? 2.2 : 3.2)); float seam = 1.0 - smoothstep(0.02, 0.07, v.y);
    vec3 base = k == 7u ? vec3(0.17, 0.12, 0.13) : k == 8u ? vec3(0.27, 0.09, 0.08) : vec3(0.1, 0.12, 0.17);
    c = base * (0.7 + 0.5 * v.z) * (0.8 + 0.4 * smoothstep(0.0, 0.5, v.x)); c = mix(c, base * 0.3, seam);
    if (k == 9u) { float facet = step(0.5, fract((P.x + P.y) * 4.0 + v.z * 3.0)); c *= 0.85 + 0.3 * facet; }
    h = smoothstep(0.0, 0.45, v.x) * (1.0 - seam); wet = max(wet, 0.8);
  } else { // plating: plates with bolts, grooves, grime
    vec2 t = P * 2.0; vec2 tf = abs(fract(t) - 0.5); float g = smoothstep(0.46, 0.485, max(tf.x, tf.y)); id = floor(t);
    vec2 bf = abs(fract(t) - 0.5); float bolt = 1.0 - smoothstep(0.03, 0.05, length(bf - 0.4)); float tread = step(0.5, fract((t.x + t.y) * 6.0)) * step(0.7, hash12(id));
    c = vec3(0.24, 0.26, 0.25) * (0.75 + 0.3 * hash12(id)) * (1.0 - 0.12 * tread); c = mix(c, vec3(0.07), g); c = mix(c, vec3(0.42, 0.4, 0.36), bolt * 0.7); h = 1.0 - g + bolt * 0.5; wet = max(wet, 0.25);
  }
  // grime and damp, darker near walls (the mask: walls round this tile)
  vec2 f = fract(P); float nearW = 1.0;
  if (wallAt(T + ivec2(-1, 0))) nearW = min(nearW, f.x); if (wallAt(T + ivec2(1, 0))) nearW = min(nearW, 1.0 - f.x); if (wallAt(T + ivec2(0, -1))) nearW = min(nearW, f.y); if (wallAt(T + ivec2(0, 1))) nearW = min(nearW, 1.0 - f.y);
  float foot = 1.0 - smoothstep(0.0, 0.45, nearW); c *= 1.0 - 0.45 * foot; wet = max(wet, foot * u_floorQ.y * 1.3);
  if (u_finish.z > 0.5) c *= 1.0 - wear * 0.3 * smoothstep(0.45, 0.8, grime);
  // a sewer's channel down the middle of a passage (the Pentagon): wet, sunk, under an iron grate every few tiles
  if (u_floorP.w > 0.5) { bool ew = wallAt(T + ivec2(0, -1)) && wallAt(T + ivec2(0, 1)) && !wallAt(T + ivec2(-1, 0)) && !wallAt(T + ivec2(1, 0)), ns = wallAt(T + ivec2(-1, 0)) && wallAt(T + ivec2(1, 0)) && !wallAt(T + ivec2(0, -1)) && !wallAt(T + ivec2(0, 1));
    if (ew || ns) { float across = ew ? f.y : f.x, along = ew ? P.x : P.y, d = abs(across - 0.5), ch = 1.0 - smoothstep(0.1, 0.12 + fwidth(d), d);
      if (ch > 0.0) { bool grate = fract(along / 3.0) < 0.3; float bars = grate ? aline(fract(along * 9.0) - 0.5, 0.18) : 0.0, frame = grate ? aline(d - 0.11, 0.012) : 0.0;
        vec3 water = vec3(0.03, 0.04, 0.035) + vec3(0.05, 0.06, 0.05) * vnoise(vec2(along * 3.0 - u_time * 0.0004, across * 10.0));
        vec3 chan = mix(water, vec3(0.1, 0.09, 0.08), max(bars, frame)); c = mix(c, chan, ch); h = mix(h, grate ? max(bars, frame) : -0.6, ch); wet = mix(wet, grate ? 0.4 : 1.0, ch); } } }
  return c;
}
// The ceiling plane fills the bays between the structural ribs in the static mesh.
uniform vec4 u_cave; uniform vec4 u_caveB; uniform vec3 u_caveGlow; uniform vec3 u_caveFleck; // 2026-11-11, the Deep's living rock: cave (moss, glowing spots, flecks, glow), caveB (glowing cracks, boulder scale, -, -)
// The Deep's living rock (wall material 7, ceiling kind 5; close-view.ts CLOSE_VIEW_DEEP): boulders split by cracks, moss in
// drifts, a few glowing growths and fine spore flecks. Returns the height (0 in a crack); the rest as shares (0..1).
float caveRock(vec2 q, float k, out float crack, out float moss, out float spot, out float fleck) {
  vec3 cl = cells(q * u_caveB.y + vec2(k * 0.37, k * 0.11));
  crack = 1.0 - smoothstep(0.015, 0.05 + fwidth(cl.y) * 1.5, cl.y);
  float n = fbm(q * 2.7 + cl.z * 4.0);
  moss = smoothstep(0.5, 0.72, fbm(q * vec2(1.3, 2.2) + 3.7) + 0.25 * (n - 0.5)) * u_cave.x;
  vec3 sp = cells(q * 4.2 + 17.0);
  spot = (1.0 - smoothstep(0.07, 0.11, sp.x)) * step(1.0 - u_cave.y, sp.z);
  fleck = u_finish.z > 0.5 ? step(1.0 - 0.025 * u_cave.z, hash12(floor(q * 34.0))) : 0.0;
  return (1.0 - crack) * (0.45 + 0.55 * (1.0 - smoothstep(0.0, 0.7, cl.x))) * (0.8 + 0.3 * n);
}
vec3 ceilMat(vec2 P, out float h, out float dark) {
  float B = u_ceil.z, k = u_ceilK.x; vec3 c = u_ceilRGB; h = 0.0; dark = 0.0;
  if (k < 0.5) {
    vec2 b = fract((P - 0.5) / B);
    float edge = min(min(b.x, 1.0 - b.x), min(b.y, 1.0 - b.y)) * B;
    vec2 id; float mortar;
    h = ashlar(P, 0.32, 0.59, 0.035, 0.72, id, mortar);
    c *= (0.72 + 0.34 * hash12(id)) * (0.82 + 0.24 * vnoise(P * 9.0 + id));
    c = mix(c, u_ceilRGB * 0.35, mortar * 0.88);
    dark = (0.14 + 0.24 * smoothstep(0.0, B * 0.45, edge)) * u_ceilK.z;
  } else if (k < 1.5) { float beam = 1.0 - smoothstep(0.1, 0.12 + fwidth(P.x), abs(fract(P.x) - 0.5)), joist = 1.0 - smoothstep(0.03, 0.04 + fwidth(P.y), abs(fract(P.y * 2.6) - 0.5) * 0.385);
    float grain = vnoise(vec2(P.x * 20.0, P.y * 1.5)); c = vec3(0.16, 0.11, 0.07) * (0.7 + 0.4 * grain); vec3 plank = vec3(0.1, 0.07, 0.05) * (0.7 + 0.5 * vnoise(vec2(P.x * 4.0, P.y * 30.0)));
    c = mix(plank, c, max(beam, joist)); h = beam * 1.0 + joist * 0.5; dark = (1.0 - max(beam, joist)) * u_ceilK.z;
  } else if (k < 2.5) { float w = P.x * 2.2 + sin(P.y * 1.3 + sin(P.x * 0.6)) * 0.25, rb = abs(fract(w) - 0.5); float rib = (1.0 - smoothstep(0.05, 0.12, rb)) * (0.75 + 0.25 * sin(P.y * 9.0 + floor(w))); // vertebrae: ribs knuckled along their length
    vec3 v = cells(P * 2.5); c = mix(vec3(0.06, 0.045, 0.05) * (0.7 + 0.5 * v.z), vec3(0.16, 0.11, 0.1), rib); h = rib - (1.0 - smoothstep(0.02, 0.06, v.y)) * 0.3; dark = (1.0 - rib) * u_ceilK.z;
  } else if (k > 4.5) { // the Deep's rock overhead (2026-11-11): rough lumps and cracks falling into the dark
    float crack, moss, spot, fleck; h = caveRock(P * 1.5, 3.0, crack, moss, spot, fleck);
    c = u_ceilRGB * (0.45 + 0.5 * h) * (0.8 + 0.3 * vnoise(P * 5.0)); c = mix(c, u_ceilRGB * 0.3, crack * 0.7);
    dark = (0.25 + 0.45 * (1.0 - h)) * u_ceilK.z;
  } else if (k > 3.5) { // a starship's ceiling (seed realms): clean panels, a seam each tile, a light panel in each bay
    vec2 f = abs(fract(P) - 0.5), b = fract(P / B); float seam = smoothstep(0.47, 0.49, max(f.x, f.y));
    float lit = (1.0 - smoothstep(0.08, 0.1, abs(b.x - 0.5))) * (1.0 - smoothstep(0.3, 0.32, abs(b.y - 0.5)));
    c = u_ceilRGB * (0.9 + 0.08 * vnoise(P * 20.0)); c = mix(c, u_ceilRGB * 0.4, seam); c = mix(c, vec3(1.2, 1.45, 1.6), lit); h = 1.0 - seam; dark = seam * 0.3 * u_ceilK.z;
  } else { // an old machine's underside: heavy girders each bay, deep dark coffers between, pipes, the odd dead lamp
    vec2 b = fract(P / B); float e = min(min(b.x, 1.0 - b.x), min(b.y, 1.0 - b.y)) * B; float girder = 1.0 - smoothstep(0.1, 0.12 + fwidth(e), e);
    float pipe = (1.0 - smoothstep(0.035, 0.05, abs(fract(P.y * 0.5 + 0.3) - 0.5))) * step(0.12, e), bolt = (1.0 - smoothstep(0.015, 0.025, abs(e - 0.06))) * step(0.5, fract((P.x + P.y) * 4.0));
    vec2 cf = abs(fract(P / B * 2.0) - 0.5); float rib = aline(min(cf.x, cf.y), 0.02) * (1.0 - girder);
    c = mix(vec3(0.05, 0.055, 0.055), vec3(0.17, 0.18, 0.17) * (0.8 + 0.3 * vnoise(P * 3.0)), max(girder, rib * 0.7)); c = mix(c, vec3(0.16, 0.13, 0.1), pipe); c = mix(c, vec3(0.24, 0.22, 0.19), bolt * girder * 0.35);
    h = girder + rib * 0.5 + pipe * 0.7; dark = (1.0 - max(girder, max(pipe, rib))) * u_ceilK.z; }
  return c;
}
// the open sky: horizon to zenith, the sun (or the moon) and its glow, stars, clouds drifting (still with reduced motion), a
// distant lightning flash in a storm, the far ridge line
vec3 outdoorSky(vec3 ray, bool full) {
  vec3 d = normalize(ray); float up = clamp(d.z, 0.0, 1.0), sd = max(dot(d, u_sun.xyz), 0.0);
  float disc = smoothstep(0.9993, 0.9997, sd);
  vec3 c = mix(u_skyH.rgb, u_skyZ.rgb, pow(up, 0.5)) + u_sunC * (0.16 * pow(sd, 5.0) + 0.45 * pow(sd, 60.0) + 2.0 * disc * (1.0 - u_mood.z));
  float cover = 0.0;
  if (u_mood.x > 0.0 && d.z > 0.0) { vec2 sp = d.xy / (d.z + 0.35) * 70.0; vec2 cell = floor(sp); float h = hash12(cell); // stars: one hash a cell, fixed to the sky
    vec2 o = vec2(hash12(cell + 7.1), hash12(cell + 3.3)) * 0.6 + 0.2; float r = length(fract(sp) - o);
    float star = step(0.965, h) * smoothstep(0.16, 0.0, r) * (0.45 + 0.55 * fract(h * 37.0)) * (0.8 + 0.2 * sin(u_time * 0.002 + h * 60.0));
    c += vec3(0.85, 0.9, 1.0) * star * u_mood.x * smoothstep(0.02, 0.3, d.z); }
  if (u_mood.z > 0.5) { float m = smoothstep(0.99935, 0.99965, sd); c = mix(c, vec3(0.86, 0.88, 0.95) * (0.85 + 0.15 * vnoise(d.xy * 900.0)), m); } // the moon's disc
  if (u_sun.w > 0.0) { vec3 pd = normalize(vec3(0.36, 0.9, 0.24)); float pc = dot(d, pd); // an airless sky's great pale planet (u_sun.w: close-view-outdoor.ts sky planet), lit on the sun's side
    c += vec3(0.38, 0.52, 0.8) * 0.22 * smoothstep(0.9845, 0.9895, pc) * (1.0 - smoothstep(0.9897, 0.9903, pc)) * u_sun.w;
    if (pc > 0.9895) { vec3 q = (d - pd * pc) / 0.1445; float z = sqrt(max(0.0, 1.0 - dot(q, q))); vec3 n = q - pd * z; float lit = clamp(dot(n, u_sun.xyz) * 0.95 + 0.1, 0.0, 1.0);
      vec3 pcol = vec3(0.64, 0.73, 0.86) * (0.86 + 0.14 * sin(q.z * 11.0 + vnoise(q.xy * 3.0 + 5.0) * 3.0)) * (0.9 + 0.1 * vnoise(q.xy * 9.0));
      c = mix(c, pcol * (0.16 + lit), smoothstep(0.9897, 0.9903, pc) * u_sun.w); } } // its night side faintly lit, so the disc always reads
  if (!full) return c;
  if (u_skyZ.w > 0.0 && d.z > 0.0) { vec2 q = d.xy / (d.z + 0.16) * 0.9 + vec2(u_time * 0.000006, u_time * 0.0000025); // the low tier: one layer of noise, not three
    float n = u_finish.z > 0.5 ? fbm(q * 1.5) : vnoise(q * 1.5) * 0.85 + 0.08; cover = smoothstep(1.0 - u_skyZ.w * 0.7, 1.12 - u_skyZ.w * 0.45, n + 0.12);
    vec3 cc = mix(u_skyH.rgb, u_moodC.rgb, 0.5) * (0.82 + 0.3 * n) * (1.0 - u_mood.y * (1.0 - n) * 0.85) + u_sunC * 0.18 * pow(sd, 3.0);
    c = mix(c, cc, cover * smoothstep(0.0, 0.14, d.z) * 0.85); }
  if (u_mood.w > 0.0) { float sa = mod(atan(d.y, d.x) - u_moodC.w + 3.14159265, 6.2831853) - 3.14159265, a = abs(sa); // distant lightning: the clouds lit from within near its bearing
    float g = u_mood.w * exp(-a * a * 9.0) * exp(-max(d.z, 0.0) * 5.0);
    c += vec3(0.62, 0.68, 0.9) * g * (0.35 + 1.1 * cover);
    if (u_finish.z > 0.5 && u_mood.w > 0.55) { float off = (vnoise(vec2(d.z * 60.0, u_moodC.w * 10.0)) - 0.5) * 0.05 + (vnoise(vec2(d.z * 210.0, u_moodC.w * 3.0)) - 0.5) * 0.012; // its bolt (detail tiers)
      c += vec3(0.9, 0.93, 1.0) * smoothstep(0.004, 0.0, abs(sa - off)) * step(0.0, d.z) * (1.0 - smoothstep(0.12, 0.2, d.z)) * u_mood.w; } }
  if (u_skyH.w > 0.0) { vec2 a = normalize(d.xy + vec2(1e-5)); float fw = 1.5 / u_F;
    float far = u_skyH.w * 0.62 * (0.4 + 0.6 * vnoise(a * 5.0 + 11.0)); // a paler, farther range behind
    c = mix(c, mix(u_ridge.rgb, u_skyH.rgb, 0.62), 1.0 - smoothstep(far - fw, far + fw, d.z));
    float rh = u_skyH.w * (0.35 + 0.65 * fbm(a * (1.6 + 3.5 * u_ridge.w) + 3.7));
    vec3 rc = mix(u_ridge.rgb, u_skyH.rgb, 0.18 + 0.4 * (1.0 - clamp(d.z / max(rh, 1e-3), 0.0, 1.0)));
    c = mix(c, rc, 1.0 - smoothstep(rh - fw, rh + fw, d.z)); }
  // horizon landmarks (horizon-landmarks.ts HORIZON): the tall things of the sections round her, nearer than the far ridge, hazed by distance
  { float az = atan(d.y, d.x), fw = 1.5 / u_F;
    for (int i = 0; i < 6; i++) { vec4 L = u_lm[i]; if (L.z <= 0.0) continue; float da = mod(az - L.x + 3.14159265, 6.2831853) - 3.14159265, t = da / max(L.y, 1e-4); if (abs(t) > 1.3 || d.z > L.z + fw) continue;
      float top = 0.0, bot = -1.0, at = abs(t), fi = float(i);
      if (L.w < 1.5) top = L.z * (1.0 - 0.2 * pow(at, 4.0)) * (1.0 - smoothstep(0.78, 0.86, at)) * (0.95 + 0.05 * vnoise(vec2(t * 9.0, fi))); // a karst tower: sheer sides, a rounded summit
      else if (L.w < 2.5) top = L.z * max(0.0, 1.0 - at) * (0.84 + 0.16 * vnoise(vec2(t * 14.0, fi * 3.1))); // a range's crest
      else if (L.w < 3.5) { float r = sqrt(max(0.0, 1.0 - t * t)); top = at < 1.0 ? L.z * (0.6 + 0.4 * r) * (0.94 + 0.06 * vnoise(vec2(t * 11.0, fi))) : 0.0; bot = at < 0.09 ? -1.0 : L.z * (0.6 - 0.28 * r); } // a great tree: a crown on its trunk
      else top = L.z * (1.0 - smoothstep(0.92, 1.0, at)) * (0.9 + 0.1 * vnoise(vec2(t * 18.0, fi))); // a great canyon's rim: a long flat top
      float m = (1.0 - smoothstep(top - fw, top + fw, d.z)) * (bot < 0.0 ? 1.0 : smoothstep(bot - fw, bot + fw, d.z));
      c = mix(c, u_lmC[i].rgb, m * u_lmC[i].w); } }
  return c;
}
uint outdoorFlags(ivec2 T) { return uint(texelFetch(u_terrainTex, clamp(T, ivec2(0), u_mapSize - 1), 0).a * 255.0 + 0.5); }
// surface detail by class, world-anchored: grass, sand ripples, snow, rock plates, paving, glass, earth (about -1..1)
float outdoorDetail(vec2 P, uint cls, float hf) {
  if (cls == 1u) return (fbm(P * 0.9) - 0.5) * 0.7 + (vnoise(P * 23.0) * 0.6 + vnoise(P * 57.0) * 0.4 - 0.5) * 1.1 * hf;
  if (cls == 2u) return sin((P.x * 0.7 + P.y * 0.45) * 9.0 + vnoise(P * 1.3) * 5.0) * 0.35 * (0.4 + 0.6 * hf) + (vnoise(P * 41.0) - 0.5) * 0.5 * hf;
  if (cls == 3u) return (fbm(P * 1.6) - 0.5) * 0.45 + (vnoise(P * 33.0) - 0.5) * 0.25 * hf;
  if (cls == 4u) { vec3 k = cells(P * 2.2); return (k.z - 0.5) * 0.6 - (1.0 - smoothstep(0.02, 0.08, k.y)) * 0.9 * (0.3 + 0.7 * hf); }
  if (cls == 5u) { vec2 id; float mortar; ashlar(P, 0.5, 0.8, 0.04, 0.3, id, mortar); return (hash12(id) - 0.5) * 0.5 - mortar * 0.9 * (0.3 + 0.7 * hf); }
  if (cls == 6u) { vec3 k = cells(P * 1.6); return (k.z - 0.5) * 0.5 - (1.0 - smoothstep(0.01, 0.05, k.y)) * 0.35 * hf; }
  return (fbm(P * 2.5) - 0.5) * 0.8 + (vnoise(P * 37.0) - 0.5) * 0.3 * hf;
}
bool waterTile(ivec2 T) { if (u_sea.w > 0.0 && (T.x < 0 || T.y < 0 || T.x >= u_mapSize.x || T.y >= u_mapSize.y)) return true; // past an open sea's edge: the sea (a coast's edge tiles run on, u_sea.w < 0)
  return (outdoorFlags(T) & 1u) == 1u; }
// how much water is at P, 0 to 1: the four nearest tile centres' water, blended bilinearly at a point wandered a little by
// noise, so a coast is a curve and not a staircase (a water tile's own middle is always water, dry ground's always dry)
float waterField(vec2 P) { vec2 Q0 = P - 0.5; ivec2 T0 = ivec2(floor(Q0)); // all four nearest middles alike (most of the ground, open water): no shore here, no noise
  bool w0 = waterTile(T0), w1 = waterTile(T0 + ivec2(1, 0)), w2 = waterTile(T0 + ivec2(0, 1)), w3 = waterTile(T0 + ivec2(1, 1)); if (w0 == w1 && w0 == w2 && w0 == w3) return w0 ? 1.0 : 0.0;
  vec2 Q = Q0 + (vec2(vnoise(P * 1.7), vnoise(P * 1.7 + 9.2)) - 0.5) * u_outY.z; vec2 b = floor(Q), f = fract(Q); f = f * f * (3.0 - 2.0 * f); ivec2 T = ivec2(b);
  float a = waterTile(T) ? 1.0 : 0.0, c = waterTile(T + ivec2(1, 0)) ? 1.0 : 0.0, d = waterTile(T + ivec2(0, 1)) ? 1.0 : 0.0, e = waterTile(T + ivec2(1, 1)) ? 1.0 : 0.0;
  return mix(mix(a, c, f.x), mix(d, e, f.x), f.y); }
// the open ground: the ordinary art near (its tile lines softened into its own colour), the section's own colours beyond,
// lit by the sun; water is the sky's mirror over a depth that darkens away from the shore, with a line of foam and a wet band
vec3 outdoorGround(vec2 P, vec3 dir, float depth, vec4 surface, float z) { // z: the ground's height there (the heightfield's top; 0 for the far plane)
  ivec2 T = ivec2(floor(P)); uint fl = outdoorFlags(T), cls = fl >> 5u; float lv = float((fl >> 2u) & 7u);
  vec2 warp = vec2(vnoise(P * 0.9), vnoise(P * 0.9 + 17.3)) - 0.5; // the tiles' colours, their grid broken by a gentle warp
  vec3 farC = texture(u_terrainTex, (P + warp * 0.7) / vec2(u_mapSize)).rgb * (0.9 + 0.2 * vnoise(P * 0.45 + 3.1));
  vec2 dd = abs(P - u_player); float near = (1.0 - smoothstep(u_outdoor.y, u_outdoor.z, max(dd.x, dd.y))) * surface.a;
  if (u_edge > 0.0 && (P.x < 0.0 || P.y < 0.0 || P.x > float(u_mapSize.x) || P.y > float(u_mapSize.y))) near = 0.0;
  vec3 art = surface.rgb / max(surface.a, 1e-3);
  float wf = waterField(P), wet = smoothstep(0.5 - u_outX.y, 0.5, wf); bool water = wf > 0.5;
  if (near > 0.0 && u_outX.x < 0.999) art = mix(farC, art, water && u_outX.w < 0.5 ? 0.12 : u_outX.x); // the tile lines softened into the ground's own warped colour (no extra texture read)
  vec3 alb = mix(farC, art, near);
  vec3 N = vec3(0.0, 0.0, 1.0), W3 = vec3(P, z);
  if (u_outdoor.w > 0.5 && !water) { float fw = length(fwidth(P)), hf = 1.0 - smoothstep(0.012, 0.045, fw), amp = u_outD.x * (1.0 - smoothstep(u_outD.y, u_outD.z, depth));
    float det = outdoorDetail(P, cls, hf); alb *= 1.0 + amp * det; if (u_finish.z > 0.5) N = bump(N, W3, det * amp * 0.05); }
  alb *= 1.0 - 0.32 * wet * (water ? 0.0 : 1.0); // the shore's wet band, darker
  vec3 dif, spe; lightsAt(W3, N, 0.0, dif, spe); vec3 col = alb * dif;
  if (u_finish.z > 0.5) { // relief: the foot of a higher level or an outcrop in soft shade, the lip of a level in light
    vec2 f = fract(P); float foot = 1.0, lip = 1.0;
    for (int i = 0; i < 4; i++) { ivec2 o = i == 0 ? ivec2(-1, 0) : i == 1 ? ivec2(1, 0) : i == 2 ? ivec2(0, -1) : ivec2(0, 1);
      float e = i == 0 ? f.x : i == 1 ? 1.0 - f.x : i == 2 ? f.y : 1.0 - f.y; uint q = outdoorFlags(T + o); float ln = float((q >> 2u) & 7u);
      if (ln > lv || (q & 2u) == 2u) foot = min(foot, e); else if (ln < lv) lip = min(lip, e); }
    col *= 1.0 - u_outR.y * (1.0 - smoothstep(0.0, u_outR.x, foot)); col *= 1.0 + u_outR.w * (1.0 - smoothstep(0.0, u_outR.z, lip)); }
  float seaFade = 1.0, swell = 0.0;
  if (water) { vec3 n = vec3(0.0, 0.0, 1.0); float t = u_time * 0.0004;
    // the depth: how far into the water this is (its own field), and how much water lies two tiles round it
    float ring = 0.0; for (int i = 0; i < 8; i++) { ivec2 o = i == 0 ? ivec2(2, 0) : i == 1 ? ivec2(-2, 0) : i == 2 ? ivec2(0, 2) : i == 3 ? ivec2(0, -2) : i == 4 ? ivec2(2, 2) : i == 5 ? ivec2(-2, 2) : i == 6 ? ivec2(2, -2) : ivec2(-2, -2); ring += waterTile(T + o) ? 0.125 : 0.0; }
    float deep = smoothstep(0.5, 1.0, wf) * (0.35 + 0.65 * ring);
    if (u_finish.z > 0.5) { vec2 q = P * u_outW.z; // two swells crossing, and a finer chop near the eye
      seaFade = 1.0 - smoothstep(u_fogP.x, u_fogP.y * 1.6, depth); // far off the noise would only shimmer: it settles into the long swell's shading
      vec2 sw = vec2(vnoise(q + vec2(t, 0.0)) - vnoise(q + vec2(3.1, t)), vnoise(q * 1.3 - vec2(t * 0.7, t)) - vnoise(q * 1.3 + 5.7)) * seaFade;
      if (depth < 9.0) sw += (vec2(vnoise(q * 2.7 - vec2(t * 1.9, 0.0)), vnoise(q * 2.9 + vec2(0.0, t * 1.6))) - 0.5) * 0.45 * (1.0 - smoothstep(6.0, 9.0, depth));
      if (u_sea.x > 0.0) { // the open sea's long swell (OUTDOOR.sea): two trains of waves rolling across it, strongest in deep water
        vec2 k1 = vec2(0.8, 0.6) * u_sea.y, k2 = vec2(-0.42, 0.91) * u_sea.y * 1.37; float p1 = dot(P, k1) - u_time * u_sea.z, p2 = dot(P, k2) - u_time * u_sea.z * 1.21;
        swell = (sin(p1) + 0.6 * sin(p2)) * deep; sw -= (vec2(0.8, 0.6) * cos(p1) + vec2(-0.42, 0.91) * cos(p2) * 0.6) * u_sea.x * deep * (0.35 + 0.65 * seaFade) / max(u_outW.w, 1e-3); }
      n = normalize(vec3(sw * u_outW.w, 1.0)); }
    vec3 body = mix(alb * (1.0 + u_outY.y) + vec3(0.02, 0.05, 0.05), alb * (1.0 - u_outY.x), deep);
    col = body * (dif * 0.75 + 0.25);
    vec3 v = normalize(dir), r = reflect(v, n); r.z = abs(r.z);
    float fres = u_outW.x + (u_outW.y - u_outW.x) * pow(1.0 - clamp(-dot(v, n), 0.0, 1.0), 4.0);
    col = mix(col, outdoorSky(r, u_outY.w > 0.5), fres) + u_sunC * pow(max(dot(r, u_sun.xyz), 0.0), 140.0) * u_outD.w;
    // foam where the water meets the shore: a broken line that breathes (still with reduced motion)
    float edge = 1.0 - smoothstep(0.5, 0.5 + u_outX.y * 0.9, wf);
    if (edge > 0.001) { float br = vnoise(P * 6.0 + vec2(t * 2.5, -t * 1.7)) * 0.6 + vnoise(P * 15.0 - t * 3.0) * 0.4;
      float foam = edge * smoothstep(0.35, 0.75, br + edge * 0.35) * u_outX.z; col = mix(col, vec3(0.92, 0.95, 0.96) * (dif * 0.6 + 0.4), clamp(foam, 0.0, 0.85)); }
    if (u_sea.x > 0.0 && u_finish.z > 0.5) { float cap = smoothstep(1.15, 1.55, swell) * smoothstep(0.62, 0.9, vnoise(vec2(P.x * 7.0 + P.y * 2.0, P.y * 7.0 - P.x * 2.0) + vec2(t * 1.3, -t))); // flecks of white on the swell's crests
      col = mix(col, vec3(0.9, 0.94, 0.96) * (dif * 0.6 + 0.4), cap * 0.22 * seaFade * smoothstep(2.0, 7.0, depth)); }
    if (u_outX.w > 0.5) col = mix(col, art * dif, near * 0.6); }
  // past the section's edge (2026-11-13): no ordinary art there (it drew the off-map void as a dark checker); the ground
  // melts into the far haze over u_edge tiles, as if it lay at the fog's far edge, so the edge reads as distance, not a hole
  vec2 off = max(-P, P - vec2(u_mapSize)); float beyond = max(off.x, off.y);
  // the open sea runs on past the edge to the horizon (OUTDOOR.sea.reach): its fog stretched, so it fades into the haze far off
  if (water && u_sea.w != 0.0) return atmos(col, W3, depth > u_fogP.x ? u_fogP.x + (depth - u_fogP.x) / abs(u_sea.w) : depth, dif);
  if (u_edge > 0.0 && beyond > 0.0) return atmos(col, W3, mix(depth, max(depth, u_fogP.y), smoothstep(0.0, u_edge, beyond)), dif);
  return atmos(col, W3, depth, dif);
}
vec3 hallBackdrop(vec3 ray) {
  vec3 d = normalize(ray);
  vec2 p = d.xy / (0.55 + abs(d.z));
  vec3 c = mix(u_backdrop[0], u_backdrop[1] * 0.36, pow(max(0.0, d.z), 1.4));
  if (u_hall.x < 1.5) {
    vec2 cell = p * 52.0, id = floor(cell);
    float star = step(0.96, hash12(id)) * (1.0 - smoothstep(0.06, 0.23, length(fract(cell) - 0.5)));
    c += u_backdrop[2] * star * 0.5;
  } else if (u_hall.x < 2.5) {
    float ledge = abs(fract(d.z * 11.0) - 0.5);
    c += u_backdrop[2] * (1.0 - smoothstep(0.02, 0.08, ledge)) * step(0.78, hash12(floor(p * 19.0))) * 0.2;
  } else if (u_hall.x < 3.5) {
    vec2 g = abs(fract(vec2(p.x + p.y * 0.7, p.y - p.x * 0.53) * 5.0) - 0.5);
    c += u_backdrop[2] * (1.0 - smoothstep(0.012, 0.04, min(g.x, g.y))) * 0.16;
  } else {
    c += u_backdrop[2] * pow(max(0.0, d.z), 6.0) * 0.18;
  }
  return c;
}
// Seed realms (the Drifting Ship): the cosmos seen through its glass, its windows and its open bay. The same sky above and
// below, fixed to the view's direction (infinitely far): two layers of stars, a nebula (on the detail tiers) and a spiral galaxy.
vec3 spaceSky(vec3 ray) {
  vec3 d = normalize(ray); vec2 p = d.xy / (0.35 + abs(d.z));
  vec3 c = vec3(0.006, 0.008, 0.02);
  vec2 cell = p * 60.0, id = floor(cell); float s = step(0.955, hash12(id)) * (1.0 - smoothstep(0.03, 0.16, length(fract(cell) - 0.5 - (vec2(hash12(id + 7.0), hash12(id + 9.0)) - 0.5) * 0.5)));
  c += vec3(0.85, 0.9, 1.0) * s * (0.4 + 0.6 * hash12(id + 3.0));
  cell = p * 23.0; id = floor(cell); s = step(0.985, hash12(id + 11.0)) * (1.0 - smoothstep(0.02, 0.12, length(fract(cell) - 0.5))); c += vec3(1.0, 0.92, 0.8) * s;
  float n = vnoise(p * 1.3 + 4.0); if (u_space.z > 0.5) n = n * 0.6 + vnoise(p * 3.1 - 2.0) * 0.4; // the nebula: one octave on the light tiers
  c += mix(vec3(0.26, 0.06, 0.3), vec3(0.04, 0.18, 0.3), vnoise(p * 0.7 + 9.0)) * smoothstep(0.4, 0.85, n) * 0.7;
  c += vec3(0.1, 0.1, 0.16) * exp(-abs(p.y + p.x * 0.3) * 2.5) * (0.6 + 0.4 * n); // a faint band of distant stars
  for (int k = 0; k < 2; k++) { // two spiral galaxies, one large, one far off across the sky
    vec2 g = (p - (k == 0 ? vec2(0.7, -0.45) : vec2(-1.1, 0.8))) * (k == 0 ? 0.45 : 1.1); g = vec2(g.x * 0.8 - g.y * 0.6, (g.x * 0.6 + g.y * 0.8) * 2.2); float r = length(g) + 1e-4, a = atan(g.y, g.x);
    float arms = pow(0.5 + 0.5 * cos(2.0 * a - log(r) * 4.5), 4.0) * exp(-r * 4.5);
    c += vec3(0.55, 0.62, 1.0) * arms * 1.1 + vec3(1.0, 0.86, 0.66) * exp(-r * r * 160.0) * 1.3 + vec3(0.6, 0.5, 0.85) * exp(-r * 6.0) * 0.3; }
  return c * u_space.y;
}
void main() {
  vec2 css = vec2(gl_FragCoord.x, u_dev.y - gl_FragCoord.y) * (u_size / u_dev);
  float b = (css.x - u_pp.x) / u_F, a = (u_pp.y - css.y) / u_F;
  vec3 dir = vec3(u_fwd * (u_cosP + a * u_sinP) + u_right * b, -u_sinP + a * u_cosP);
  vec3 col = (u_terrain > .5 || u_hall.z > 1.5) && dir.z > 0.0 && u_hall.x > 0.0 ? hallBackdrop(dir) : u_fog;
  if (u_cutB.x > 0.5 && u_cutB.w > 0.5) { // the eye under the floor (the orbit, 2026-11-18): its underside hides all above it but the ellipse
    if (dir.z > 1e-5 && cutR() >= 1.0) { float t = -u_hc / dir.z; vec3 W3 = vec3(u_cam + dir.xy * t, 0.0);
      outColor = vec4(finish(mix(u_stone * u_cutC.w * (0.8 + 0.35 * vnoise(W3.xy * 2.3)), u_fog, clamp((t - u_fogP.x) / (u_fogP.y - u_fogP.x), 0.0, 1.0))), 1.0); return; }
    outColor = vec4(finish(u_fog * 0.6), 1.0); return; }
  if (u_outdoor.x > 0.5 && dir.z >= 0.0) { outColor = vec4(finish(outdoorSky(dir, true)), 1.0); return; }
  if (u_terrain > .5) { // the heightfield's floors are its own mesh; the eye over the walls or in one (the orbit): a wall tile, or off the floor, reads as solid rock
    if (u_cutC.y > 0.5 && dir.z < -1e-5) { float t = -u_hc / dir.z; vec2 P = u_cam + dir.xy * t; if (wallAt(ivec2(floor(P)))) col = mix(u_stone * u_cutC.z * (0.75 + 0.4 * vnoise(P * 3.1)), u_fog, clamp((t - u_fogP.x) / (u_fogP.y - u_fogP.x), 0.0, 1.0)); }
    else if (u_cutC.y > 0.5 && dir.z > 1e-5 && u_ceil.y > 0.5 && u_hc < u_ceil.x) { float t = (u_ceil.x - u_hc) / dir.z; vec2 P = u_cam + dir.xy * t; if (wallAt(ivec2(floor(P)))) col = mix(u_stone * u_cutC.z * (0.75 + 0.4 * vnoise(P * 3.1)), u_fog, clamp((t - u_fogP.x) / (u_fogP.y - u_fogP.x), 0.0, 1.0)); } // the eye in a wall, looking up: the wall's mass over it reads as rock too, never a black void (2026-11-19)
    outColor = vec4(finish(col), 1.0); return; }
  if (dir.z < -1e-5) { float t = -u_hc / dir.z; vec2 P = u_cam + dir.xy * t; ivec2 T = ivec2(floor(P)); uvec4 m = maskAt(T);
    float depth = t /* dir's component along the view axis is 1: t is the camera depth */, fogK = clamp((depth - u_fogP.x) / (u_fogP.y - u_fogP.x), 0.0, 1.0);
    if (fogK < 0.999 || u_sea.w != 0.0 && u_outdoor.x > 0.5 && (depth - u_fogP.x) < (u_fogP.y - u_fogP.x) * abs(u_sea.w) && waterTile(T)) { // the open sea: on past the fog (OUTDOOR.sea.reach)
      vec3 dif, spe; vec3 W3 = vec3(P, 0.0);
      if ((m.r & 2u) == 2u) { col = u_fog; } // unseen: the dark keeps its secrets
      else if (u_cutC.y > 0.5 && wallAt(T)) { col = mix(u_stone * u_cutC.z * (0.75 + 0.4 * vnoise(P * 3.1)), u_fog, fogK); } // the eye over the walls' tops or in a wall: a wall tile reads as solid rock
      else if (u_space.x > 0.5 && (m.r & 8u) == 8u) { vec4 sf = overlayAt(P); col = mix(mix(spaceSky(dir), sf.rgb, sf.a * (m.g == 3u ? 0.15 : 0.3)), u_fog, fogK * 0.5); } // seed realms: the cosmos below the glass
      else if (u_floorQ.w > 0.5) {
        vec4 surface = overlayAt(P);
        col = u_outdoor.x > 0.5 ? outdoorGround(P, dir, depth, surface, 0.0) : atmos(u_fog * (1.0 - surface.a) + surface.rgb, W3, depth, u_amb);
      }
      else if (m.g == 1u || m.g == 3u || m.g == 5u) { col = pitColor(P, dir, m.g, (m.b & 1u) == 1u); lightsAt(W3, vec3(0, 0, 1), 0.0, dif, spe); col = atmos(col, W3, depth, dif * 0.3); }
      else if (m.g == 2u) { col = atmos(lavaColor(P, T), W3, depth, vec3(0.0)); }
      else { float h, wet; uint mat = m.b >> 1u; vec3 alb = floorMat(P, T, mat, h, wet);
        vec2 inlayFootprint = u_hall.x > 0.0 ? fwidth(P) : vec2(0.0);
        uint inlay = m.a >> 1u;
        if (inlay > 0u) {
          vec2 cell = abs(fract(P) - 0.5);
          float edge = max(cell.x, cell.y);
          float aa = clamp(max(inlayFootprint.x, inlayFootprint.y), 0.005, 0.06);
          float rim = 1.0 - smoothstep(0.44 - aa, 0.44 + aa, edge);
          float center = 1.0 - smoothstep(0.35 - aa, 0.35 + aa, edge);
          vec3 metal = inlay == 4u || inlay == 2u ? u_inlayColors[2] : u_inlayColors[1];
          alb = mix(alb, u_inlayColors[0], rim * 0.8);
          if (inlay > 1u) alb = mix(alb, metal, center * 0.88);
        }
        vec3 N = u_floorQ.x > 0.5 ? bump(vec3(0.0, 0.0, 1.0), W3, h * 0.035) : vec3(0.0, 0.0, 1.0);
        lightsAt(W3, N, wet > 0.05 ? 24.0 : 0.0, dif, spe); col = alb * dif + spe * wet * 0.35;
        // the lit lip at a drop's edge (the floor's broken edge catches the light)
        vec2 f = fract(P); float w = u_pit.w; float e = 1.0;
        if (f.x < w && pitCode(maskAt(T + ivec2(-1, 0)).g)) e = min(e, f.x); if (f.x > 1.0 - w && pitCode(maskAt(T + ivec2(1, 0)).g)) e = min(e, 1.0 - f.x);
        if (f.y < w && pitCode(maskAt(T + ivec2(0, -1)).g)) e = min(e, f.y); if (f.y > 1.0 - w && pitCode(maskAt(T + ivec2(0, 1)).g)) e = min(e, 1.0 - f.y);
        if (e < 1.0) { float k = 1.0 - smoothstep(0.0, w, e); col = mix(col, u_lip * dif * 1.6, k * 0.55); col *= 1.0 - 0.45 * (1.0 - smoothstep(0.0, w * 0.35, e)); }
        // lava lights the floor round it
        if (u_lava.w > 0.0) { vec3 glow = vec3(0.0);
          for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { if (maskAt(T + ivec2(i, j)).g != 2u) continue; vec2 lo = vec2(T + ivec2(i, j)), d = max(max(lo - P, P - lo - 1.0), 0.0); glow += u_lavaB * exp(-length(d) * u_lava.w); }
          col += alb * glow * u_lava.z * 2.0; dif += glow * u_lava.z; }
        // what lies on the floor: telegraphs, traps, marks (kept readable in the dark)
        vec4 ov = overlayAt(P); float lum = clamp(dot(dif, vec3(0.33)), 0.0, 1.0); col = col * (1.0 - ov.a) + ov.rgb * (0.5 + 0.5 * lum);
        col = atmos(col, W3, depth, dif); }
    } else col = u_space.x > 0.5 && ((m.r & 8u) == 8u || any(lessThan(T, ivec2(0))) || any(greaterThanEqual(T, u_mapSize))) ? mix(spaceSky(dir), u_fog, 0.35) : u_fog; // seed realms: out of the bay, the cosmos goes on past the fog and the map
  } else if (dir.z > 1e-5 && u_ceil.y > 0.5 && u_terrain < .5 && u_cutC.x < 0.5 /* the eye over the ceiling: it is left out */) { float t = (u_ceil.x - u_hc) / dir.z; vec2 P = u_cam + dir.xy * t; uvec4 m = maskAt(ivec2(floor(P)));
    float depth = t;
    bool skylight = u_hall.z > 0.5 && (m.r & 4u) == 4u;
    ivec2 CT = ivec2(floor(P)); if (u_space.x > 0.5 && ((m.r & 19u) == 16u || any(lessThan(CT, ivec2(0))) || any(greaterThanEqual(CT, u_mapSize)))) col = spaceSky(dir); // seed realms: an open bay looks out on the cosmos
    else if ((m.r & 2u) == 0u && u_hall.x > 0.0 && (u_hall.y > 0.5 || skylight)) {
      col = hallBackdrop(dir);
    } else if ((m.r & 1u) == 1u && (m.r & 2u) == 0u) { vec3 W3 = vec3(P, u_ceil.x); float h = 0.0, dark = 0.0; vec3 c = u_ceilRGB;
      if (u_ceil.w > 0.5) c = ceilMat(P, h, dark);
      vec3 N = u_ceil.w > 0.5 ? bump(vec3(0.0, 0.0, -1.0), W3, h * 0.04) : vec3(0.0, 0.0, -1.0); vec3 dif, spe; lightsAt(W3, N, 0.0, dif, spe);
      c *= dif * (1.0 - dark); col = atmos(c, W3, depth, dif * 0.5);
      if (u_hall.x > 0.0) col = mix(col, hallBackdrop(dir), 0.24 + dark * 0.25); }
    else if (u_cutC.y > 0.5 && (m.a & 1u) == 1u) col = mix(u_stone * u_cutC.z * (0.75 + 0.4 * vnoise(P * 3.1)), u_fog, clamp((depth - u_fogP.x) / (u_fogP.y - u_fogP.x), 0.0, 1.0)); // the eye in a wall, looking up: rock, never a black void (2026-11-19)
    else col = u_fog;
  }
  outColor = vec4(finish(col), 1.0);
}`;

// ---------------------------------------------------------------------------------------------- walls, their trim, arches and props
// The static buffer (built once a floor in close-view.ts, glStaticWalls). a_pos: world x, y, z; a_tex: along (tiles, continuous
// along a run), u (0..1 across the face), z (tiles up), top (the face's height); a_nrm: normal x, y, part, material;
// a_col: rgb; a_meta: deco, grit (variant*4 + instance*2 + flip), bits (corner | ao << 2), hash; a_tile: the tile it belongs to.
// part: 0 a wall face, 1 a low wall's top, 2 a pilaster, 3 plinth or cornice, 4 an arch's face, 5 an arch's soffit, 6 iron,
// 7 stone or clay (an urn, rubble), 8 wax (candles), 9 wood (a coffin). material: 0 stone, 1 dirt, 2 chitin, 3 panels, 4 hedge, 5 a door's dark.
// deco (on a wall face): 1 banner, 2 tapestry, 3 arrow slit, 4 roots, 6 niche, 7 glowing pods, 8 vent.
const WALL_VS = VS_COMMON + `
invariant gl_Position; // the depth pass and the shading pass put every wall pixel at exactly the same depth
in vec3 a_pos; in vec4 a_tex; in vec4 a_nrm; in vec3 a_col; in vec4 a_meta; in vec2 a_tile;
uniform highp usampler2D u_mask; uniform ivec2 u_mapSize; uniform float u_reach;
out vec3 v_world; out vec4 v_tex; out vec4 v_nrm; out vec3 v_col; out vec4 v_meta; out float v_depth;
void main() { float d; gl_Position = project(a_pos, d); v_depth = d; v_world = a_pos; v_tex = a_tex; v_nrm = a_nrm; v_col = a_col; v_meta = a_meta;
  ivec2 T = ivec2(a_tile); bool unseen = T.x >= 0 && T.y >= 0 && T.x < u_mapSize.x && T.y < u_mapSize.y && (texelFetch(u_mask, T, 0).r & 2u) == 2u;
  bool far = length(a_tile + 0.5 - u_cam) > u_reach, back = dot(a_nrm.xy, a_nrm.xy) > 0.5 && dot(a_nrm.xy, u_cam - a_pos.xy) < -0.01;
  if (unseen || far || back) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }`;
const SURFACE_FUNCTIONS = ENV_FS.slice(FS_COMMON.length, ENV_FS.indexOf("void main()"));
const WALL_FS = FS_COMMON + SURFACE_FUNCTIONS + `
in vec3 v_world; in vec4 v_tex; in vec4 v_nrm; in vec3 v_col; in vec4 v_meta; in float v_depth;
uniform sampler2D u_grit; uniform vec4 u_detail; uniform float u_gritA[9]; uniform vec4 u_shimmer;
uniform vec4 u_stoneP; uniform vec4 u_wallP; uniform vec3 u_mortar; uniform vec3 u_damp; uniform vec3 u_deco1; uniform vec3 u_deco2; uniform vec4 u_arch; uniform vec3 u_glowRGB;
// stoneP: course, block, bevel, roughness; wallP: damp height, damp amount, bump on, top falloff; arch: spring, radius, band, -
void main() {
  vec3 c = v_col; float along = v_tex.x, u = v_tex.y, z = v_tex.z, top = v_tex.w, part = v_nrm.z, mat = v_nrm.w, deco = v_meta.x;
  if (part > 19.5) { // (a half-integer edge: an interpolated part can land a hair under its integer, 2026-11-19)
    vec2 P = v_world.xy; ivec2 T = ivec2(floor(P)); uvec4 m = maskAt(T);
    vec3 N = normalize(cross(dFdx(v_world), dFdy(v_world)));
    if (part < 20.5 && N.z < 0.0 || part >= 20.5 && N.z > 0.0) N = -N;
    vec3 dif, spe, alb; float relief = 0.0, wetness = 0.0;
    if(part >= 21.5) {
      vec3 ray=normalize(v_world-u_eye),col=pitColor(P,ray,m.g,(m.b&1u)==1u);
      lightsAt(v_world,vec3(0,0,1),0.0,dif,spe);
      outColor=vec4(finish(atmos(col,v_world,v_depth,dif*.3)),1);return;
    }
    if (part >= 20.5) { float dark = 0.0; alb = u_ceil.w > 0.5 ? ceilMat(P, relief, dark) : u_ceilRGB; alb *= 1.0 - dark; }
    else if (m.g == 2u) { outColor = vec4(finish(atmos(lavaColor(P,T),v_world,v_depth,vec3(0))),1); return; }
    else {
      alb = floorMat(P, T, m.b >> 1u, relief, wetness);
      uint inlay = m.a >> 1u;
      if(inlay > 0u) {
        float edge=max(abs(fract(P).x-.5),abs(fract(P).y-.5)), aa=clamp(max(fwidth(P).x,fwidth(P).y),.005,.06);
        alb=mix(alb,u_inlayColors[0],(1.0-smoothstep(.44-aa,.44+aa,edge))*.8);
        if(inlay>1u) alb=mix(alb,inlay==4u||inlay==2u?u_inlayColors[2]:u_inlayColors[1],(1.0-smoothstep(.35-aa,.35+aa,edge))*.88);
      }
    }
    if(u_floorQ.x>.5) N=bump(N,v_world,relief*.035);
    lightsAt(v_world,N,wetness>.05?24.0:0.0,dif,spe);
    vec3 col=alb*dif+spe*wetness*.35;
    if(part<20.5){vec4 ov=overlayAt(P);col=col*(1.0-ov.a)+ov.rgb*(.5+.5*clamp(dot(dif,vec3(.33)),0.0,1.0));}
    outColor=vec4(finish(atmos(col,v_world,v_depth,dif)),1.0); return;
  }
  vec3 N0 = vec3(v_nrm.xy, 0.0); if (dot(N0, N0) < 0.25) N0 = vec3(0.0, 0.0, (part > 4.5 && part < 5.5) || fract(part) > 0.1 ? -1.0 : 1.0); // a flat face: up, or down (a soffit, a cornice's underside: part x.25)
  float h = 1.0, shin = 0.0, wet = 0.0; vec3 emit = vec3(0.0); vec2 id; float mortar = 0.0; vec2 q = vec2(along, z);
  if (part > 11.5 && part < 12.5) { // 2026-11-11: a growth or a feature of the Deep (a cap, a shard, a column...): its own colour, lit from within by deco
    N0 = normalize(N0); c = v_col * (0.82 + 0.3 * vnoise(vec2(along * 7.0, z * 9.0) + v_meta.w));
    emit = v_col * deco * (u_shimmer.z > 0.5 ? 1.0 : 0.85 + 0.15 * sin(u_time * 0.0017 + v_meta.w)); shin = deco > 0.05 ? 20.0 : 0.0; wet = deco * 0.4;
  } else if (part > 9.5) { // structural ceiling beams and their undersides
    vec2 surface = abs(N0.z) > 0.5 ? v_world.xy : vec2(along, top - z);
    if (mat < 0.5) {
      h = ashlar(surface, u_stoneP.x * 0.62, u_stoneP.y, u_stoneP.z, u_stoneP.w, id, mortar);
      c *= (0.78 + 0.32 * hash12(id)) * (0.83 + 0.25 * vnoise(surface * 11.0 + id));
      c = mix(c, c * 0.36, mortar);
    } else if (mat < 1.5) {
      h = vnoise(surface * vec2(25.0, 2.0));
      c *= 0.7 + 0.55 * h;
    } else if (mat < 2.5) {
      h = 0.55 + 0.38 * vnoise(surface * 9.0);
      c *= 0.7 + 0.54 * h;
      shin = 24.0;
    } else {
      float seam = aline(fract(surface.x * 2.0) - 0.5, 0.028);
      c *= (0.78 + 0.34 * vnoise(surface * 12.0)) * (1.0 - seam * 0.46);
      h = 1.0 - seam * 0.65; shin = 18.0;
    }
  } else if (mat > 6.5 && part < 3.5) { // 2026-11-11: the Deep's living rock (CLOSE_VIEW_DEEP): boulders and cracks, moss thickest low, glowing growths, spore flecks
    vec2 cq = abs(N0.z) > 0.5 ? v_world.xy * 1.3 : q; float crack, moss, spot, fleck;
    h = caveRock(cq, v_meta.w, crack, moss, spot, fleck); id = floor(cq); float n = vnoise(cq * 6.0), near = 1.0 - smoothstep(4.0, 9.0, v_depth);
    c *= (0.7 + 0.5 * h) * (0.85 + 0.3 * n); c = mix(c, u_mortar, crack * 0.85);
    moss *= 0.55 + 0.45 * (1.0 - smoothstep(0.3, 1.8, z)); c = mix(c, u_damp * (0.55 + 0.6 * n), moss);
    float pulse = u_shimmer.z > 0.5 ? 1.0 : 0.8 + 0.2 * sin(u_time * 0.0013 + v_meta.w);
    spot *= step(0.15, z) * (1.0 - smoothstep(1.7, 2.2, z)); c = mix(c, u_caveGlow * 0.5, spot); emit += u_caveGlow * spot * u_cave.w * pulse;
    emit += u_caveGlow * crack * u_caveB.x * (0.6 + 0.4 * n) * (1.0 - smoothstep(0.6, 1.6, z)) * pulse; // a lava bog's seams glow near the foot
    c = mix(c, u_caveFleck, fleck * near * 0.8); emit += u_caveFleck * fleck * near * 0.3;
    h -= moss * 0.15; wet = 0.2 * (1.0 - moss);
  } else if (mat > 5.5 && part < 4.5) { // a starship's panels (seed realms): brushed composite, crisp seams, a light strip and a kick strip
    vec2 t = vec2(along, z * 0.8); vec2 tf = abs(fract(t) - 0.5); id = floor(t); float aa = fwidth(along) + 0.004;
    float seam = smoothstep(0.475 - aa, 0.49, max(tf.x, tf.y)), brushed = 0.92 + 0.07 * vnoise(vec2(along * 42.0, z * 1.5 + id.x * 3.1));
    c = c * brushed * (0.93 + 0.1 * hash12(id)); c = mix(c, u_mortar, seam * 0.85);
    float strip = 1.0 - smoothstep(0.03, 0.045, abs(z - 1.95)), kick = 1.0 - smoothstep(0.015, 0.03, abs(z - 0.16));
    c = mix(c, vec3(0.78, 0.92, 1.0), strip); if (z < 0.12) c *= 0.5; emit += u_glowRGB * (strip * 0.9 + kick * 0.45);
    h = 1.0 - seam * 0.7; shin = 48.0; wet = 0.25;
  } else if (part > 3.5 && part < 4.5) { // an arch's face: the opening cut out, voussoirs round it, coursed stone above
    vec2 r = vec2((u - 0.5), z - u_arch.x); float rr = length(r); // the opening was cut out by the depth pass (WALL_DEPTH_FS): no discard here, so the early depth test holds
    if (u_arch.y < 0.01) { // a flat lintel: one long block over the way through
      if (z < u_arch.x + u_arch.z) { mortar = aline(z - u_arch.x - u_arch.z, 0.012) + aline(u - 0.02, 0.012) + aline(u - 0.98, 0.012); h = 1.0 - clamp(mortar, 0.0, 1.0); id = vec2(3.0, 7.0); c *= 0.9; }
      else h = ashlar(q, u_stoneP.x, u_stoneP.y, u_stoneP.z, u_stoneP.w, id, mortar); }
    else if (rr < u_arch.y + u_arch.z) { float ang = atan(r.y, r.x), seg = ang / 3.14159 * 9.0, sj = abs(fract(seg) - 0.5); id = vec2(floor(seg), 9.0);
      mortar = max(1.0 - smoothstep(0.03, 0.06, sj * 0.35), aline(rr - u_arch.y - u_arch.z, 0.01)); h = (1.0 - mortar) * smoothstep(0.0, 0.03, min(rr - u_arch.y, u_arch.y + u_arch.z - rr)); c *= 1.12; }
    else h = ashlar(q, u_stoneP.x, u_stoneP.y, u_stoneP.z, u_stoneP.w, id, mortar);
    c *= 0.78 + 0.35 * hash12(id); c = mix(c, u_mortar, mortar * 0.85);
  } else if (part > 4.5 && part < 5.5) { float seg = u * 9.0, sj = abs(fract(seg) - 0.5); mortar = 1.0 - smoothstep(0.42, 0.47, sj); id = vec2(floor(seg), 2.0); c *= (0.6 + 0.3 * hash12(id)); c = mix(c, u_mortar, mortar); h = 1.0 - mortar;
  } else if (part > 5.5 && part < 6.5) { c = vec3(0.09, 0.085, 0.08) * (0.8 + 0.4 * vnoise(q * 20.0)); shin = 30.0; wet = 0.6; h = 1.0;
  } else if (part > 6.5 && part < 7.5) { float bands = aline(fract(z * 4.0) - 0.5, 0.05); c *= (0.8 + 0.3 * vnoise(q * 9.0 + v_meta.w)) * (1.0 - 0.3 * bands); h = 1.0 - bands * 0.5;
  } else if (part > 7.5 && part < 8.5) { c = vec3(0.72, 0.66, 0.52) * (0.85 + 0.2 * vnoise(q * 30.0)); emit = vec3(0.25, 0.14, 0.05) * smoothstep(top - 0.06, top, z);
  } else if (part > 8.5) { float grain = vnoise(vec2(along * 3.0, z * 40.0)); c = vec3(0.2, 0.13, 0.08) * (0.7 + 0.4 * grain); float lid = aline(min(u, 1.0 - u) - 0.08, 0.012) + aline(min(z, top - z) - 0.1, 0.012); c *= 1.0 - 0.5 * clamp(lid, 0.0, 1.0); h = 1.0 - lid;
  } else if (part > 0.5 && part < 1.5) { c *= 1.1 * (0.7 + 0.4 * vnoise(v_world.xy * 7.0)); h = vnoise(v_world.xy * 9.0);
  } else if (mat > 4.5) { // a door out at the floor's edge: a dark way through, with a frame
    float fr = aline(min(u, 1.0 - u), 0.06) + aline(z - top + 0.06, 0.05); c = mix(c * 0.25, c * 1.8, clamp(fr, 0.0, 1.0));
  } else if (mat < 0.5 || part > 1.5) { // stone: coursed blocks (pilasters and trim in smaller courses)
    float ch = part > 2.5 ? u_stoneP.x * 0.55 : part > 1.5 ? u_stoneP.x * 1.3 : u_stoneP.x, bl = part > 1.5 ? u_stoneP.y * 0.7 : u_stoneP.y;
    if (abs(N0.z) > 0.5) { h = 0.9 + 0.1 * vnoise(v_world.xy * 9.0); id = floor(v_world.xy * 2.0); mortar = 0.0; } // a plinth's top, a cornice's underside: one dressed stone
    else h = ashlar(part > 1.5 && part < 2.5 ? vec2(u * 0.34, z) : q, ch, bl, u_stoneP.z, u_stoneP.w, id, mortar);
    c *= (0.76 + 0.4 * hash12(id)) * (u_finish.z > 0.5 ? 0.86 + 0.22 * vnoise(q * 2.5 + id) : 1.0); c = mix(c, u_mortar, mortar);
    if (u_finish.z > 0.5) c *= 1.0 - 0.3 * smoothstep(0.55, 0.9, vnoise(vec2(along * 2.3, z * 0.45 + v_meta.w))) - 0.2 * smoothstep(1.6, 2.4, z) * vnoise(vec2(along * 1.7, 3.0)); // grime running down, soot up high
    if (part > 2.5) { c *= 0.85; h = mix(h, 1.0, 0.5) + aline(z - top + 0.02, 0.01) * 0.6; }
  } else if (mat < 1.5) { // packed dirt between timber posts, roots hanging from above
    float n = fbm(q * vec2(2.6, 3.0)), n2 = vnoise(q * 11.0); c = vec3(0.22, 0.16, 0.1) * (0.55 + 0.6 * n) * (0.85 + 0.3 * n2); h = n * 0.8 + n2 * 0.3;
    vec3 st = cells(q * vec2(3.2, 3.6)); float stone = (1.0 - smoothstep(0.24, 0.3, st.x)) * step(0.62, st.z); // stones packed into the earth
    c = mix(c, vec3(0.3, 0.28, 0.25) * (0.7 + 0.5 * st.z), stone); h = mix(h, 1.0 + (0.3 - st.x), stone);
    if (z < 0.62) { vec2 fid; float fm; float fh = ashlar(q * 1.6, 0.24, 0.5, 0.03, 1.0, fid, fm); c = mix(vec3(0.27, 0.25, 0.22) * (0.7 + 0.4 * hash12(fid)), vec3(0.06, 0.05, 0.04), fm); h = fh; } // a footing of rough stones
    float post = 1.0 - smoothstep(0.07, 0.09 + fwidth(along), abs(fract(along / 1.5) - 0.5) * 1.5); if (post > 0.0) { float gr = vnoise(vec2(along * 30.0, z * 2.0)); c = mix(c, vec3(0.17, 0.11, 0.06) * (0.7 + 0.4 * gr), post); h = mix(h, 1.2, post); }
    float strata = aline(fract(z * 2.3 + n * 0.4) - 0.5, 0.04); c *= 1.0 - 0.25 * strata;
  } else if (mat < 2.5) { // chitin: ribs rising up the wall, resin between, wet, faint light in the seams
    float w = along / 0.42 + sin(z * 1.9 + along * 0.7) * 0.18, rb = abs(fract(w) - 0.5); float rib = 1.0 - smoothstep(0.12, 0.26, rb);
    vec3 v = vec3(0.0); float seam = 0.0; v.x = vnoise(q * 6.0); seam = aline(vnoise(q * vec2(3.0, 1.2)) - 0.5, 0.015);
    c = mix(vec3(0.1, 0.06, 0.07) * (0.7 + 0.6 * v.x), vec3(0.24, 0.17, 0.15) * (0.85 + 0.3 * vnoise(q * 11.0)), rib); h = rib * (1.0 - rb) + v.x * 0.2;
    float segs = aline(fract(z * 1.6 + floor(w) * 0.37) - 0.5, 0.03) * rib; c *= 1.0 - 0.5 * segs; shin = 36.0; wet = 0.7 - rib * 0.3;
    emit = u_glowRGB * seam * (1.0 - rib) * 0.1 * (0.6 + 0.4 * vnoise(q * 0.7 + u_time * 0.00015));
  } else if (mat < 3.5) { // panels of an old machine: deep seams, bolts, a conduit band, rust running down
    vec2 t = vec2(along * 2.0, z * 1.6); vec2 tf = abs(fract(t) - 0.5); float g = smoothstep(0.44, 0.48, max(tf.x, tf.y)); id = floor(t);
    float bolt = 1.0 - smoothstep(0.03, 0.05, length(tf - 0.38)); float conduit = 1.0 - smoothstep(0.05, 0.07, abs(z - 1.95));
    float rust = smoothstep(0.55, 0.8, vnoise(vec2(along * 6.0, z * 0.8 + hash12(id) * 4.0))) * smoothstep(top, 0.3, z);
    c = c * (0.7 + 0.35 * hash12(id)); c = mix(c, vec3(0.04), g); c = mix(c, vec3(0.3, 0.28, 0.24), bolt * 0.6); c = mix(c, vec3(0.13, 0.12, 0.1), conduit); c = mix(c, vec3(0.2, 0.1, 0.05), rust * 0.6);
    h = 1.0 - g + conduit * 0.6 + bolt * 0.3; shin = 18.0; wet = 0.3;
    float lamp = (1.0 - smoothstep(0.015, 0.03, length(vec2(fract(along * 0.5) - 0.5, z - 1.95)))) * step(0.6, hash12(floor(vec2(along * 0.5, 3.0)))); emit += vec3(0.5, 0.25, 0.08) * lamp * 0.6;
  } else { float n = fbm(q * 6.0); c = vec3(0.08, 0.15, 0.07) * (0.6 + 0.7 * n); h = n; }
  // decorations on a wall face (chosen once a face, close-view.ts)
  if (part < 0.5 && deco > 0.5) {
    if (deco < 1.5 || (deco > 1.5 && deco < 2.5)) { // a banner (narrow, pointed) or a tapestry (wide)
      bool tap = deco > 1.5; float x0 = tap ? 0.08 : 0.3, x1 = tap ? 0.92 : 0.7, zt = tap ? 2.05 : 2.15, zb = tap ? 0.6 : 0.75, tip = tap ? 0.0 : 0.16;
      float cu = (u - x0) / (x1 - x0), bot = zb + tip * (1.0 - abs(cu - 0.5) * 2.0);
      if (cu > 0.0 && cu < 1.0 && z < zt && z > bot) { float fold = 0.78 + 0.22 * sin(cu * (tap ? 40.0 : 18.0)); float edge = min(min(cu, 1.0 - cu) * (x1 - x0), min(zt - z, z - bot));
        vec3 cl = u_deco1 * fold * (0.8 + 0.3 * vnoise(vec2(u * 50.0, z * 50.0)));
        cl = mix(cl, u_deco2 * fold, aline(edge - 0.05, 0.015));
        vec2 m = vec2((cu - 0.5) * (x1 - x0), z - (zt + bot) * 0.5); float sig = aline(length(m) - 0.13, 0.014) + aline(m.x, 0.012) * step(abs(m.y), 0.2) + (tap ? aline(abs(m.x) + abs(m.y) - 0.3, 0.012) : 0.0);
        cl = mix(cl, u_deco2 * fold * 0.9, clamp(sig, 0.0, 1.0));
        float rot = smoothstep(0.6, 0.9, vnoise(vec2(u * 9.0, z * 4.0))) * step(z, bot + 0.3); if (rot < 0.5) { c = cl; h = 0.8 + 0.2 * fold; shin = 0.0; wet = 0.0; } } }
    else if (deco < 3.5) { float d = abs(u - 0.5); if (z > 1.0 && z < 1.9) { float slit = 1.0 - smoothstep(0.03, 0.035 + fwidth(u), d); float frame = 1.0 - smoothstep(0.03, 0.09, d);
        c = mix(c, c * 0.55, frame); c = mix(c, vec3(0.01), slit); emit += vec3(0.22, 0.27, 0.34) * slit * 0.6 * smoothstep(1.0, 1.4, z) * smoothstep(1.9, 1.6, z); h = mix(h, 0.0, slit); } }
    else if (deco < 4.5) { for (int i = 0; i < 3; i++) { float fi = float(i), x = 0.2 + 0.3 * fi + 0.08 * sin(z * 3.0 + fi * 2.0 + v_meta.w), len = 0.9 + 0.5 * hash12(vec2(fi, v_meta.w));
        float root = aline(u - x, 0.018 + 0.012 * (z - (top - len)) / len) * step(top - len, z); c = mix(c, vec3(0.1, 0.07, 0.04), root); h = max(h, root * 1.3); } }
    else if (deco > 5.5 && deco < 6.5) { vec2 r = vec2(u - 0.5, z - 1.05); float inside = step(abs(r.x), 0.22) * step(0.4, z) * step(z, 1.05) + step(length(r), 0.22) * step(1.05, z);
      if (inside > 0.5) { c = vec3(0.03, 0.025, 0.02); h = -1.0; float skull = 1.0 - smoothstep(0.05, 0.065, length(vec2(r.x, z - 0.52))); c = mix(c, vec3(0.42, 0.39, 0.32), skull); } }
    else if (deco > 6.5 && deco < 7.5) { for (int i = 0; i < 4; i++) { float fi = float(i); vec2 cpos = vec2(0.25 + 0.17 * fi, 0.4 + 0.5 * hash12(vec2(fi, v_meta.w))), r = vec2(u, z) - cpos; float rad = 0.07 + 0.04 * hash12(vec2(v_meta.w, fi));
        float pod = 1.0 - smoothstep(rad - 0.01, rad, length(r)); c = mix(c, vec3(0.1, 0.14, 0.12), pod); emit += u_glowRGB * pod * (0.55 + 0.45 * smoothstep(rad, 0.0, length(r))); h = max(h, pod * 1.4); } }
    else if (deco > 7.5) { if (z > 0.3 && z < 0.9 && u > 0.25 && u < 0.75) { float slat = aline(fract(z * 14.0) - 0.5, 0.2); c = mix(vec3(0.03), c * 0.6, slat); h = slat; } }
  }
  // damp: the foot of the wall darker and wetter, a tide line
  if (part < 3.5 && mat < 3.5) { float dz = u_wallP.x * (0.7 + 0.6 * vnoise(vec2(along * 1.3, 3.0))); float damp = (1.0 - smoothstep(dz * 0.6, dz, z)) * u_wallP.y;
    c = mix(c, c * u_damp, damp); wet = max(wet, damp * 0.8); c *= 1.0 - 0.2 * aline(z - dz, 0.012) * u_wallP.y; }
  // the grit (version 3's wear, painted once into an atlas)
  float gv = floor(v_meta.y / 4.0);
  if (u_detail.x > 0.5 && part < 0.5 && gv > 0.5 && v_depth < u_detail.z && mat < 5.5) { // (a starship's panels stay clean)
    float inst = mod(floor(v_meta.y / 2.0), 2.0), flip = mod(v_meta.y, 2.0), uu = flip > 0.5 ? 1.0 - u : u;
    vec4 t = texture(u_grit, vec2(((gv * 2.0 + inst) + uu) * u_shimmer.w, 1.0 - z / max(top, 0.01)));
    float fade = 1.0 - clamp((v_depth - u_detail.y) / (u_detail.z - u_detail.y), 0.0, 1.0);
    float ga = u_gritA[int(gv)] * fade * 0.55;
    if (gv > 7.5) ga *= 1.0 - u_shimmer.x * (u_shimmer.z > 0.5 ? 0.5 : 0.5 + 0.5 * sin(u_time / u_shimmer.y * 6.2832 + v_meta.w * 0.37));
    c = c * (1.0 - t.a * ga) + t.rgb * ga * 0.6;
  }
  // a turning crossing's gilt seams (treasure-annex-state.ts TURNING.seams, turningGilt): the wall's own tile carries its stage and
  // the style's gold in the mask; two courses and a joint between them, lit from within
  if (part < 0.5) { ivec2 GT = ivec2(floor(v_world.xy - N0.xy * 0.02)); uint ga = maskAt(GT).a, lv = (ga >> 1u) & 3u;
    if ((ga & 1u) == 1u && lv > 0u) { uint gs = min((ga >> 3u) & 3u, 2u);
      vec3 gc = gs == 0u ? vec3(${TURNING.seams.gilt[0].map(gilf).join(', ')}) : gs == 1u ? vec3(${TURNING.seams.gilt[1].map(gilf).join(', ')}) : vec3(${TURNING.seams.gilt[2].map(gilf).join(', ')});
      float wz = ${gilf(TURNING.seams.width * .5)}, az = fwidth(z) + 0.004, z0 = top * ${gilf(TURNING.seams.rows[0])}, z1 = top * ${gilf(TURNING.seams.rows[1])};
      float course = max(1.0 - smoothstep(wz, wz + az, abs(z - z0)), 1.0 - smoothstep(wz, wz + az, abs(z - z1)));
      float joint = (1.0 - smoothstep(wz, wz + fwidth(along) + 0.004, abs(fract(along + float((GT.x + GT.y) & 1) * 0.5) - 0.25))) * step(z0, z) * step(z, z1);
      float gilt = clamp(course + joint, 0.0, 1.0); c = mix(c, gc, gilt * 0.7); emit += gc * gilt * (lv == 1u ? ${gilf(TURNING.seams.glow[0])} : ${gilf(TURNING.seams.glow[1])}); h += gilt * 0.15; } }
  // corners: soft occlusion up an inside corner, the dark at the foot
  if (part < 0.5) { float bits = v_meta.z, ab = floor(bits / 4.0);
    if (mod(ab, 2.0) > 0.5) c *= 1.0 - 0.55 * (1.0 - smoothstep(0.0, 0.35, u)); if (ab > 1.5) c *= 1.0 - 0.55 * (1.0 - smoothstep(0.0, 0.35, 1.0 - u)); }
  c *= 1.0 - 0.5 * (1.0 - smoothstep(0.0, 0.12, z));
  vec3 N = u_wallP.z > 0.5 && (mat < 4.5 || mat > 6.5) ? bump(N0, v_world, h * 0.022) : N0;
  vec3 dif, spe; lightsAt(v_world, N, shin > 0.0 ? shin : (wet > 0.05 ? 20.0 : 0.0), dif, spe);
  vec3 col = c * dif + spe * max(wet, shin > 0.0 ? 0.5 : 0.0) * 0.4 + emit;
  col *= mix(1.0, u_wallP.w, smoothstep(1.2, 2.4, z)); // high up the wall it falls into the dark
  outColor = vec4(finish(atmos(col, v_world, v_depth, dif)), 1.0);
}`;

// The walls' depth pass: depth only (an arch's opening cut out), so the shading pass shades each wall pixel once (depth EQUAL),
// whatever order the static buffer draws in.
// The orbit's cutout (2026-11-18, close-view.ts CLOSE_VIEW.camera.orbit.cutout): a fragment nearer the eye than the Wayfarer's body
// (u_cut.w) inside the screen ellipse round it is cut away, its outer u_cutB.z share screen-door dithered; with the eye under the
// floor everything outside the ellipse is left to the floor's underside; with the eye over the ceiling the ceiling's beams and
// bays are left out; and anything nearer the eye than u_cutNear (orbit.cutout.near) is left out everywhere. Only this depth pass discards: the shading pass (depth EQUAL) then has nothing to shade there.
// Tim's bug (2026-11-19): a level floor or ceiling (an interior heightfield's floor, its pits' floors, its ceiling and a slab's
// underside: parts 20-22; the ceiling's beams: parts 10-11) only stands between the eye and the Wayfarer when its height lies
// between theirs (u_cutZ: the eye's height, the body's, the margin; close-view.ts cutFlatAcross mirrors it). Otherwise the floor
// he stands on and the ceiling over him are never cut (in the ellipse nor at the lens), which had left black half-ovals in both.
const WALL_CUT_GLSL = `uniform vec4 u_cut; uniform vec4 u_cutB; uniform vec4 u_cutC; uniform float u_cutNear; uniform vec4 u_cutZ;
bool cutAway(float depth, float part, float z) {
  if (u_cutC.x > 0.5 && (part > 9.5 && part < 11.5 || part >= 20.5 && part < 21.5)) return true;
  bool level = part > 19.5 && part < 22.5 || part > 9.5 && part < 11.5; // a floor, a ceiling, a slab's underside, a beam (half-integer edges: the varying is interpolated)
  bool across = !level || z - min(u_cutZ.x, u_cutZ.y) > u_cutZ.z && max(u_cutZ.x, u_cutZ.y) - z > u_cutZ.z; // between the eye and the body
  if (depth < u_cutNear && across) return true; // at the lens: a face the eye stands at (a wall it is in or against) never fills the view
  if (u_cutB.x < 0.5) return false;
  float r = length((gl_FragCoord.xy - u_cut.xy) / max(vec2(u_cut.z, u_cut.z * u_cutB.y), vec2(1.0)));
  if (u_cutB.w > 0.5 && r >= 1.0) return true;
  if (r >= 1.0 || depth >= u_cut.w || !across) return false;
  if (u_cutB.z <= 0.0) return true;
  // the soft rim (the polish pass, 2026-11-19): an 8x8 ordered dither (64 levels, was 4x4's 16) under a smoother falloff, so the
  // edge reads as a gradual fade rather than a coarse screen door. Bayer by bit interleave: reverse(interleave(x ^ y, y)).
  ivec2 pc = ivec2(gl_FragCoord.xy) & 7; int bx = pc.x ^ pc.y, by = pc.y;
  int bv = ((bx & 1) << 5) | ((by & 1) << 4) | ((bx & 2) << 2) | ((by & 2) << 1) | ((bx & 4) >> 1) | ((by & 4) >> 2);
  float e = smoothstep(1.0 - u_cutB.z, 1.0, r); e = e * e * (3.0 - 2.0 * e);
  return e <= (float(bv) + 0.5) / 64.0;
}
`;
// The floor's underside seen from below (the orbit, 2026-11-18): a full-screen depth write at the near plane everywhere outside the
// cutout's ellipse, so nothing drawn after it (decals, cards, bodies) shows through the floor but inside the ellipse. Optional:
// without it the underside still hides the walls and the floor (the environment pass), and only the actors show through.
const UNDER_VS = `#version 300 es
in vec2 a_pos; void main() { gl_Position = vec4(a_pos, -1.0, 1.0); }`;
const UNDER_FS = `#version 300 es
precision highp float; uniform vec4 u_cut; uniform vec4 u_cutB; out vec4 outColor;
void main() { if (length((gl_FragCoord.xy - u_cut.xy) / max(vec2(u_cut.z, u_cut.z * u_cutB.y), vec2(1.0))) < 1.0) discard; outColor = vec4(0.0); }`;
const WALL_DEPTH_FS = `#version 300 es
precision highp float;
in vec3 v_world; in vec4 v_tex; in vec4 v_nrm; in float v_depth; uniform vec4 u_arch; out vec4 outColor;
` + WALL_CUT_GLSL + `void main() { if (v_nrm.z > 3.5 && v_nrm.z < 4.5 && (v_tex.z < u_arch.x || length(vec2(v_tex.y - 0.5, v_tex.z - u_arch.x)) < u_arch.y)) discard; if (cutAway(v_depth, v_nrm.z, v_world.z)) discard; outColor = vec4(0.0); }`;

// ---------------------------------------------------------------------------------------------- creatures: camera-facing cards from the sprite atlas
// a_meta: opacity, hit flash, silhouette (0 none; up to 1 a creature's; 1 + a the Wayfarer's; 3 + a a far creature out of sight, the
// hint: Tim's review, 2026-11-18), light at its feet. u_pass: 0 the cards, 1 the silhouettes through walls, 2 the hints (over walls too)
const BOARD_VS = VS_COMMON + `
in vec3 a_pos; in vec2 a_uv; in vec4 a_meta; uniform float u_pass; out vec2 v_uv; out vec4 v_meta; out float v_depth;
void main() { float d; gl_Position = project(a_pos, d); v_depth = d; v_uv = a_uv; v_meta = a_meta; if (u_pass > 0.5 && (a_meta.z <= 0.0 || (u_pass > 1.5) != (a_meta.z > 2.5))) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }`;
const BOARD_FS = `#version 300 es
precision highp float;
uniform sampler2D u_ground; uniform float u_pass; uniform vec2 u_dev; uniform vec4 u_grade; uniform vec4 u_finish; uniform vec3 u_fog; uniform vec4 u_fogP; uniform vec3 u_sil; uniform vec3 u_silFoe;
in vec2 v_uv; in vec4 v_meta; in float v_depth; out vec4 outColor;
void main() { vec4 c = textureLod(u_ground, v_uv, 0.0);
  if (u_pass > 1.5) { if (c.a < 0.02) discard; float a = v_meta.z - 3.0; outColor = vec4(vec3(0.58, 0.6, 0.64) * a, a); return; } // the hint: a far creature out of sight, one faint neutral shape (labyrinths.ts SIGHT_LINES.silhouette), over walls and the dark
  if (u_pass > 0.5) { // through a wall: a crisp silhouette, never a faded copy
    if (c.a < 0.5) discard; bool me = v_meta.z > 1.0; float a = me ? v_meta.z - 1.0 : v_meta.z; vec2 e = vec2(dFdx(c.a), dFdy(c.a)); float rim = clamp(length(e) * 4.0, 0.0, 1.0);
    vec3 s = me ? u_sil : u_silFoe; float k = me ? 0.55 + 0.45 * rim : 0.25 + 0.75 * rim; outColor = vec4(s * a * k, a * k); return; } // a creature: mostly its outline
  float a = v_meta.x; float l = v_meta.w; c.rgb *= l; c.rgb += c.rgb * v_meta.y * 2.0;
  float f = clamp((v_depth - u_fogP.x) / (u_fogP.y - u_fogP.x), 0.0, 1.0); c.rgb = mix(c.rgb, u_fog * c.a, f * f);
  c.rgb = max(c.rgb, 0.0); c.rgb = c.rgb / (1.0 + c.rgb * 0.22); c.rgb = pow(c.rgb, vec3(u_grade.w)) * u_grade.rgb;
  vec2 q = gl_FragCoord.xy / u_dev - 0.5; c.rgb *= 1.0 - u_finish.x * smoothstep(0.28, 0.86, length(q * vec2(1.0, 1.12)));
  c *= a; if (c.a < 0.004) discard; outColor = c; }`;

// Native models share the environment's camera, lights and fog.
// Solid creatures (Tim, 2026-11-11: "firm and concrete, so they come into view easily"): a body takes the fog `fogLate` tiles
// later than the walls behind it (still wholly fogged at the far end), so a creature a few tiles off stands out from the
// stone instead of sinking into it. A body drawn below full opacity (a spectral kind, or a designed phase or departure;
// close-view.ts closeViewCreatureIntrinsicAlpha) is screen-door dithered as before and also takes a cold rim light
// (`spectralRim`, up to `spectralGlow` at `ghostFull` of the way to transparent) so a ghost still reads at a glance.
// Materials (the refinement pass): `floor` is the least light a body takes (it was .28: a creature beyond the torch sank into
// the dark); `rimWarm` is the old warm edge (times rim squared) and `rimCool` a cool back-edge (times rim cubed) that cuts every
// silhouette out of a dark room; `emissive` lists the authored colours that are lit from within (embers, lantern glass, eyes,
// sparks, rift seams): such a part takes `glow` of its own colour whatever the light, and only `emitFog` of the fog, so a
// creature's eyes and embers are what you see first in the dark. Exact colours only (a part's colour, not a guess at it).
// Lighting (Tim, 2026-11-19: "creatures shouldn't get their own lighting, they should just match the lighting of the
// surroundings"). A body takes exactly the light the floor would take where it stands: `env` is lightsAt() at the vertex with
// the floor's up normal (the same ambient, torch, sun and placed sources the floor's shader adds). `form` only redistributes
// that light for volume: a face turned away from the lights takes its own (lower) lightsAt() share, mixed in by `form`, and
// never more than `env` (lit = mix(env, min(own, env), form)), so a body is never brighter than the floor under it: dim in a
// dim corner, torchlit in the torch. No light floor, no rim, no fill, no highlight of its own (`rim` 0, `spec` 0). `floor`
// is no longer read by any shader (kept for tests/close-view-creature-materials.test.ts until that contract is updated).
// Designed light is unchanged: emissive parts (`emissive`, `glow`) and the spectral rim of a ghost.
export const CLOSE_VIEW_ACTOR_LOOK = Object.freeze({ fogLate: 2, spectralRim: Object.freeze([.45, .66, .92]), spectralGlow: .7, ghostFull: .4,
  form: .6, rim: 0, spec: 0,
  floor: .42, rimWarm: Object.freeze([.19, .15, .11]), rimCool: Object.freeze([.17, .2, .27]), glow: .85, emitFog: .55,
  emissive: Object.freeze([0xf3a55c /* ember: Ashling cracks, the Wayfarer's lamp */, 0xefb15d /* Cinder Wisp core */, 0xd1e86a /* Hanged Choir lamps */,
    0x9dff8a /* Grave Lantern glass */, 0xffc35a /* Cinder Seraph fire */, 0x7fe7ff /* Lumen Wraith light */, 0xff6b8a /* Veil Spinner eyes */,
    0xc58cff /* Rift Lynx seams */, 0xffd25a /* Thunderhorn charge */, 0xff9d4a /* Siege Beetle furnace */, 0x5aa6ff /* Gloomwisp eyes */,
    0x6ab4ff /* Gloomgorge maw */, 0xd88f80 /* Pallid Crawler eyes */, 0xc18a63 /* Ashen Hound eyes */,
    0xc09b58 /* Spark Warden bars and staff */, 0xb896cf /* Void Sentinel eye */, 0xaab7aa /* Glass Mite mandibles */]),
  litAlpha: 2 /* a vertex's alpha + litAlpha: lit from within at that alpha, whatever its colour (the model program below) */ });
const glc = (c) => `vec3(${glf((c >> 16) / 255)}, ${glf(((c >> 8) & 255) / 255)}, ${glf((c & 255) / 255)})`;
const glf = (v) => Number(v).toFixed(4);
const MODEL_VS = VS_COMMON + `
in vec3 a_pos; in vec3 a_nrm; in vec3 a_col; in float a_alpha;
out vec3 v_pos; out vec3 v_nrm; out vec3 v_col; out float v_depth; out float v_alpha;
void main() {
  float d;
  gl_Position = project(a_pos, d);
  v_pos = a_pos; v_nrm = a_nrm; v_col = a_col; v_depth = d; v_alpha = a_alpha;
}`;
// The Sky Crash's cracks (close-view-models.ts SKY_HAMMER_CRACKS): a rock shell's fragment carries its place in the head in
// v_col and the band in v_alpha; the edge distance of a 3D cell pattern there opens the crack (discarded: the light inside
// shows through), darkens its lips and lets the light bleed out over the rock; finer branches are painted in, fading out below
// a pixel (the footprint from fwidth of the place, taken before any branch). Hashes are fixed: the same crack every frame.
const KC = SKY_HAMMER_CRACKS;
const MODEL_FS = FS_COMMON + `
in vec3 v_pos; in vec3 v_nrm; in vec3 v_col; in float v_depth; in float v_alpha;
uniform float u_pass; uniform vec3 u_sil; uniform vec4 u_water; uniform vec4 u_vein;
vec3 crackHash(vec3 c) { return fract(sin(vec3(dot(c, vec3(127.1, 311.7, 74.7)), dot(c, vec3(269.5, 183.3, 246.1)), dot(c, vec3(113.5, 271.9, 124.6)))) * 43758.5453); }
float crackEdge(vec3 x) {
  vec3 c = floor(x), f = x - c; float d1 = 8.0, d2 = 8.0;
  for (int k = -1; k <= 1; k++) for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec3 g = vec3(float(i), float(j), float(k)), r = g + crackHash(c + g) - f; float d = dot(r, r);
    if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
  return sqrt(d2) - sqrt(d1);
}
void main() {
  // below the ground, or near the Wayfarer in the water below its surface (CLOSE_VIEW_WATER: the surface, not the bank, is the cut)
  if (u_water.w > 0.0 && dot(v_pos.xy - u_water.xy, v_pos.xy - u_water.xy) < u_water.w ? v_pos.z < u_water.z : v_pos.z < 0.0) discard;
  // Identical, time-independent coverage in the silhouette and depth-writing body passes.
  // Alpha remains a separate float; a packed 32-bit RGBA integer would lose precision.
  const float bayer[16] = float[16](0.0,8.0,2.0,10.0,12.0,4.0,14.0,6.0,3.0,11.0,1.0,9.0,15.0,7.0,13.0,5.0);
  ivec2 pixel = ivec2(gl_FragCoord.xy) & ivec2(3);
  // A vertex written with CLOSE_VIEW_ACTOR_LOOK.litAlpha added to its alpha (close-view-models.ts LIT_ALPHA) is lit from within whatever its colour (a part whose
  // colour is driven per frame, the Sky Crash's light; the user's light, close-view-companion-models.ts SKY_EFFECT_MODELS).
  // One with SKY_HAMMER_CRACKS.band or bandDark added is a cracked rock shell of the Sky Crash.
  float shellA = step(${glf(KC.band - .5)}, v_alpha), shellB = step(${glf(KC.bandDark - .5)}, v_alpha);
  float litV = step(${glf(CLOSE_VIEW_ACTOR_LOOK.litAlpha - .5)}, v_alpha) * (1.0 - shellA);
  float alphaV = v_alpha - ${glf(CLOSE_VIEW_ACTOR_LOOK.litAlpha)} * litV - ${glf(KC.band)} * (shellA - shellB) - ${glf(KC.bandDark)} * shellB;
  vec3 footprint = fwidth(v_col); // before any branch: the crack's pixel width
  if (alphaV <= (bayer[pixel.y * 4 + pixel.x] + 0.5) / 16.0) discard;
  vec3 base = v_col; float edge = 9.0, fine = 0.0, inside = 0.0, gape = 0.0;
  if (shellA > 0.5) {
    vec3 q = (v_col * 2.0 - 1.0) * ${glf(KC.freq)}; q.xy += (vec2(vnoise(q.yz * ${glf(KC.warpFreq)} + 1.7), vnoise(q.zx * ${glf(KC.warpFreq)} - 4.2)) - 0.5) * ${glf(KC.warp)}; // jagged, not a honeycomb
    float fw = max(length(footprint) * ${glf(2 * KC.freq)}, 1e-4);
    edge = crackEdge(q);
    inside = step(dot(v_nrm, u_eye - v_pos), 0.0); // the shell's inner face (its outward normal turned away), seen through a crack: the light inside
    gape = smoothstep(0.3, 0.7, vnoise(q.xy * 0.9 + q.z * vec2(0.7, -0.5) + 3.1)); // along its length a crack gapes or closes to a hairline
    float openW = ${glf(KC.open)} * (${glf(KC.closed)} + ${glf(1 - KC.closed)} * gape);
    if (inside < 0.5 && edge < openW - fw * 0.5) discard; // open: the light shows through
    float ff = fw * ${glf(KC.fineFreq / KC.freq)};
    fine = max(1.0 - smoothstep(${glf(KC.hair)}, ${glf(KC.hair)} + fw, edge), // the closed stretches still glow as a hairline
      (1.0 - smoothstep(${glf(KC.fineWidth)}, ${glf(KC.fineWidth)} + ff, crackEdge(q * ${glf(KC.fineFreq / KC.freq)} + 17.0))) * (1.0 - smoothstep(0.08, 0.3, ff)) * (1.0 - smoothstep(openW, openW + ${glf(KC.lip)}, edge)) * gape) // finer branches off the open ones
      * (1.0 - smoothstep(0.15, 0.4, fw));
    edge -= openW;
    base = mix(${glc(SKY_HAMMER_COLOURS.rock)}, ${glc(SKY_HAMMER_COLOURS.rockDark)}, shellB) * mix(${glf(KC.lipDark)}, 1.0, smoothstep(0.0, ${glf(KC.lip)}, edge));
  }
  if (u_pass > 0.5) { outColor = vec4(u_sil * 0.1, 0.1); return; }
  vec3 normal = normalize(v_nrm), toEye = normalize(u_eye - v_pos);
  vec3 dif, spe;
  lightsAt(v_pos, normal, 14.0, dif, spe);
  float rim = 1.0 - max(0.0, dot(normal, toEye));
  const vec3 EMIT[${CLOSE_VIEW_ACTOR_LOOK.emissive.length}] = vec3[](${CLOSE_VIEW_ACTOR_LOOK.emissive.map(glc).join(', ')});
  float emit = litV; if (shellA < 0.5) for (int i = 0; i < ${CLOSE_VIEW_ACTOR_LOOK.emissive.length}; i++) { vec3 e = abs(base - EMIT[i]); if (e.r + e.g + e.b < 0.012) emit = 1.0; }
  vec3 env, envS; lightsAt(v_pos, vec3(0.0, 0.0, 1.0), 0.0, env, envS); // the floor's light here (Tim, 2026-11-19: match the surroundings)
  vec3 lit = mix(env, min(dif, env), ${glf(CLOSE_VIEW_ACTOR_LOOK.form)}); // shading for volume only: never above the floor's light
  vec3 color = base * lit + spe * ${glf(CLOSE_VIEW_ACTOR_LOOK.spec)} + (vec3(${CLOSE_VIEW_ACTOR_LOOK.rimWarm.map(glf).join(', ')}) * rim * rim
    + vec3(${CLOSE_VIEW_ACTOR_LOOK.rimCool.map(glf).join(', ')}) * rim * rim * rim) * ${glf(CLOSE_VIEW_ACTOR_LOOK.rim)};
  color = mix(color, max(color, base * ${glf(CLOSE_VIEW_ACTOR_LOOK.glow)}), emit);
  if (shellA > 0.5) { // the light in the stone: the inner face lit, the branches painted in, the glow seeping out over the rock round each crack
    float heat = clamp(u_vein.w, 0.0, 1.0);
    color += u_vein.rgb * (${glf(KC.bleed)} * (0.35 + 0.65 * heat) * (0.3 + 0.7 * gape)) * exp(-max(edge, 0.0) / ${glf(KC.spread)});
    color = mix(color, u_vein.rgb * (0.7 + 0.3 * heat), fine * ${glf(KC.fineShare)});
    color = mix(color, mix(u_vein.rgb * ${glf(KC.inner)}, mix(u_vein.rgb, vec3(1.0), ${glf(KC.hot)} * heat), smoothstep(0.95, 0.45, length(v_col * 2.0 - 1.0))) * (0.8 + 0.4 * heat), inside);
    emit = max(inside, fine * ${glf(KC.fineShare)});
  }
  float ghost = clamp((1.0 - alphaV) / ${glf(CLOSE_VIEW_ACTOR_LOOK.ghostFull)}, 0.0, 1.0);
  color += (base * 0.5 + vec3(${CLOSE_VIEW_ACTOR_LOOK.spectralRim.map(glf).join(', ')})) * (0.18 + rim * rim) * ghost * ${glf(CLOSE_VIEW_ACTOR_LOOK.spectralGlow)};
  float late = u_fogP.x + ${glf(CLOSE_VIEW_ACTOR_LOOK.fogLate)}, f = clamp((v_depth - late) / max(u_fogP.y - late, 0.001), 0.0, 1.0); f = f * f * (3.0 - 2.0 * f);
  float hz = u_finish.z > 0.5 ? (1.0 - exp(-v_depth * u_fogP.z)) * exp(-max(v_pos.z, 0.0) / u_fogP.w) : 0.0;
  color = towerAir(mix(color, u_haze + dif * u_finish.y, clamp(hz, 0.0, 0.8)), v_pos);
  outColor = vec4(finish(mix(color, u_fog, f * (1.0 - emit * (1.0 - ${glf(CLOSE_VIEW_ACTOR_LOOK.emitFog)})))), 1.0);
}`;

// ---------------------------------------------------------------------------------------------- the open world's heightfield
// The overworld's relief (close-view-outdoor.ts outdoorTerrainMesh): each tile's top at its level, shaded exactly as the
// environment shades the open ground (the ordinary art near, the per-tile colour beyond, water, detail), and the faces down
// every level's edge as earth and rock with strata, a pit's walls and floor darkening with depth. a_mat: the face's kind (0
// top, 1 cliff, a branch's edge, underside or limb, 2 a pit's wall, 3 a pit's floor, 5 the ground in a great tree's shade). Drawn opaque with depth before the environment, which then shades only the
// sky and what lies beyond the section.
const TERRAIN_VS = VS_COMMON + `
in vec3 a_pos; in vec3 a_nrm; in vec3 a_col; in float a_mat;
out vec3 v_pos; out vec3 v_nrm; out vec3 v_col; out float v_kind; out float v_depth;
void main() { float d; gl_Position = project(a_pos, d); v_pos = a_pos; v_nrm = a_nrm; v_col = a_col; v_kind = a_mat; v_depth = d; }`;
const TERRAIN_FS = ENV_FS.slice(0, ENV_FS.lastIndexOf("void main() {")) + `
in vec3 v_pos; in vec3 v_nrm; in vec3 v_col; in float v_kind; in float v_depth; uniform vec4 u_canopyFx;
void main() {
  vec3 dir = v_pos - vec3(u_cam, u_hc);
  if (v_kind < 0.5) { outColor = vec4(finish(outdoorGround(v_pos.xy, dir, v_depth, overlayAt(v_pos.xy), v_pos.z)), 1.0); return; }
  if (v_kind > 7.5) { /* a barracks box's timber face (OUTDOOR.timber): upright planks, dark seams, a rail */ vec3 N8 = normalize(v_nrm); float u8 = dot(v_pos.xy, vec2(-N8.y, N8.x)) * ${glf(OUTDOOR.timber.planks)}, p8 = fract(u8), seam8 = 1.0 - smoothstep(0.0, ${glf(OUTDOOR.timber.seam)}, min(p8, 1.0 - p8)), rail8 = aline(fract(v_pos.z * ${glf(OUTDOOR.timber.rail)}) - 0.5, ${glf(OUTDOOR.timber.railW)}); vec3 c8 = v_col * (1.0 - ${glf(OUTDOOR.timber.tone)} * hash12(vec2(floor(u8), 7.0))) * (0.85 + 0.2 * vnoise(vec2(u8 * 9.0, v_pos.z * 2.0))); c8 = mix(c8, v_col * ${glf(OUTDOOR.timber.dark)}, max(seam8, rail8) * 0.85); vec3 dif8, spe8; lightsAt(v_pos, N8, 0.0, dif8, spe8); outColor = vec4(finish(atmos(c8 * dif8, v_pos, v_depth, dif8)), 1.0); return; }
  if (v_kind > 6.5) { /* Skylands v3 (close-view-outdoor.ts SKY_FACE): an island's cliff of pale stone, a gold course under every level's lip, its foot lost in the cloud below */
    vec3 N7 = normalize(v_nrm); vec2 q7 = vec2(dot(v_pos.xy, vec2(-N7.y, N7.x)), v_pos.z); float n7 = fbm(q7 * vec2(1.3, 2.2));
    float lip = smoothstep(${glf(SKY_FACE.band[0])}, ${glf(SKY_FACE.band[1])}, fract(v_pos.z / ${glf(OUTDOOR.terrain.level)} - 0.001)), foot = 1.0 - smoothstep(0.0, ${glf(SKY_FACE.foot)}, v_pos.z);
    vec3 c7 = v_col * (${glf(SKY_FACE.light[0])} + ${glf(SKY_FACE.light[1])} * n7); c7 = mix(c7, vec3(${SKY_FACE.gold.map(glf).join(", ")}), lip * ${glf(SKY_FACE.goldMix)}); c7 = mix(c7, vec3(${SKY_FACE.cloud.map(glf).join(", ")}), foot * ${glf(SKY_FACE.cloudMix)});
    vec3 Nb7 = u_finish.z > 0.5 ? bump(N7, v_pos, n7 * 0.03) : N7; vec3 dif7, spe7; lightsAt(v_pos, Nb7, 0.0, dif7, spe7);
    outColor = vec4(finish(atmos(c7 * (dif7 * ${glf(SKY_FACE.lit)} + u_amb * ${glf(SKY_FACE.ambient)}), v_pos, v_depth, dif7)), 1.0); return; }
  if (v_kind > 5.5) { /* a towering structure's face (OUTDOOR.towering.face): coursed masonry, string courses, streaks, a darker foot */
    vec3 N6 = normalize(v_nrm); vec2 q6 = vec2(dot(v_pos.xy, vec2(-N6.y, N6.x)), v_pos.z); vec2 id6; float mortar6;
    float h6 = ashlar(q6, ${glf(OUTDOOR.towering.face.course)}, ${glf(OUTDOOR.towering.face.block)}, 0.05, 0.4, id6, mortar6);
    float band = aline(fract(v_pos.z / ${glf(OUTDOOR.towering.face.band)} + 0.02) - 0.5, 0.035), streak = vnoise(vec2(q6.x * 3.1, q6.y * 0.12)), foot = smoothstep(0.0, ${glf(OUTDOOR.towering.face.foot)}, v_pos.z);
    vec3 c6 = v_col * (0.5 + 0.26 * hash12(id6)) * (0.8 + 0.22 * streak) * (0.72 + 0.28 * foot); c6 = mix(c6, c6 * 0.45, mortar6); c6 = mix(c6, v_col * 0.4, band * 0.85);
    vec3 Nb6 = u_finish.z > 0.5 ? bump(N6, v_pos, h6 * 0.04 - band * 0.03) : N6; vec3 dif6, spe6; lightsAt(v_pos, Nb6, 0.0, dif6, spe6);
    outColor = vec4(finish(atmos(c6 * dif6, v_pos, v_depth, dif6)), 1.0); return; }
  if (v_kind > 4.5) { vec3 dif0, spe0; lightsAt(v_pos, vec3(0.0, 0.0, 1.0), 0.0, dif0, spe0); float fl0 = u_canopyFx.x > 0.0 ? smoothstep(0.55, 0.85, vnoise(v_pos.xy * ${glf(GREAT_TREE_DRESS.polish.shade.scale)} * 0.7 + vec2(u_canopyFx.w, u_canopyFx.w * 0.6))) * u_canopyFx.x * 2.2 : 0.0; outColor = vec4(finish(atmos(v_col * (0.85 + 0.3 * vnoise(v_pos.xy * 2.0) + fl0) * dif0, v_pos, v_depth, dif0)), 1.0); return; } // the ground in a great tree's shade (round 6: flecks of sun through the crown)
  vec3 N = normalize(v_nrm); vec2 q = vec2(dot(v_pos.xy, vec2(-N.y, N.x)), v_pos.z);
  float n = fbm(q * vec2(1.7, 2.6)), strata = aline(fract(v_pos.z * 2.3 + n * 0.55) - 0.5, 0.07);
  vec3 c = v_col * (0.5 + 0.38 * n) * (1.0 - 0.22 * strata) + vec3(0.02, 0.018, 0.015);
  if (v_kind > 2.5 && v_kind < 3.5) c = mix(v_col * 0.18, vec3(0.015, 0.016, 0.022), 0.7); // a pit's floor, lost in the dark
  float below = max(0.0, -v_pos.z), fall = exp(-below * 0.75); // a pit's walls: lit stone at the lip, lost in the dark as they go down
  vec3 Nb = u_finish.z > 0.5 ? bump(N, v_pos, (n - strata * 0.4) * 0.05) : N; vec3 dif, spe; lightsAt(v_pos, Nb, 0.0, dif, spe);
  vec3 col = v_kind > 1.5 && v_kind < 3.5 ? c * (dif * 0.55 + u_amb * 0.6 + 0.12) * fall * (0.75 + 0.25 * smoothstep(-0.25, 0.0, v_pos.z)) : c * dif;
  outColor = vec4(finish(atmos(col, v_pos, v_depth, dif)), 1.0);
}`;

// ---------------------------------------------------------------------------------------------- the open world's solids
// Outcrops and standing trees outdoors (close-view-outdoor.ts outdoorMesh): one static buffer a section, drawn opaque before
// the environment so the ground is never shaded under them. a_mat: 0 rock, 1 masonry, 2 ice and crystal, 3 glass and
// obsidian, 4 foliage, 5 bark and wood, 6 vitrified rubble; the props (version 2): 7 painted or oiled wood and cloth,
// 8 metal fittings, 9 a lit ring or band (its own light, a little of the scene's).
// Great trees, round 6 (close-view-outdoor.ts GREAT_TREE_DRESS.polish.sway): a_mat 10 is foliage that sways, shaded as 4: a
// gentle drift of each vertex by a smooth field of its place and the time (u_sway: amplitude, time in seconds, spatial frequency,
// on). Uniform time alone: nothing is rebuilt; u_sway.w is 0 with reduced motion, indoors and off a great tree.
const PROP_VS = VS_COMMON + `
in vec3 a_pos; in vec3 a_nrm; in vec3 a_col; in float a_mat; uniform vec4 u_sway;
out vec3 v_pos; out vec3 v_nrm; out vec3 v_col; out float v_mat; out float v_depth;
void main() { vec3 P = a_pos; float m = a_mat;
  if (m > 9.5) { m = 4.0; if (u_sway.w > 0.5) { vec2 q = a_pos.xy * u_sway.z; float t = u_sway.y;
    P.xy += u_sway.x * vec2(sin(t * ${glf(GREAT_TREE_DRESS.polish.sway.speed[0])} + q.x + q.y * 0.6 + a_pos.z * 0.35), sin(t * ${glf(GREAT_TREE_DRESS.polish.sway.speed[1])} + q.y * 1.2 - q.x * 0.45 + a_pos.z * 0.3 + 1.7)); P.z += u_sway.x * 0.3 * sin(t * 1.6 + q.x * 0.8 - q.y); } }
  float d; gl_Position = project(P, d); v_pos = P; v_nrm = a_nrm; v_col = a_col; v_mat = m; v_depth = d; }`;
const PROP_FS = FS_COMMON + `
in vec3 v_pos; in vec3 v_nrm; in vec3 v_col; in float v_mat; in float v_depth;
uniform highp usampler2D u_mask; uniform ivec2 u_mapSize; uniform float u_sight; // the sight field (2026-11-18): indoors, a prop on a tile out of sight is left out
uniform vec4 u_canopyFx; // great trees, round 6: dapple strength, the lowest height it reaches, the shade under a deck, the dapple's drift (0 with reduced motion); x 0: none
void main() {
  /*CUT*/
  if (u_sight > 0.5) { ivec2 T = ivec2(floor(v_pos.xy)); if (T.x >= 0 && T.y >= 0 && T.x < u_mapSize.x && T.y < u_mapSize.y && (texelFetch(u_mask, T, 0).r & 2u) == 2u) discard; }
  vec3 N = normalize(v_nrm), c = v_col; float h = 0.5, shin = 0.0, m = v_mat; bool level = abs(N.z) > 0.6;
  vec2 q = level ? v_pos.xy : vec2(dot(v_pos.xy, vec2(-N.y, N.x)), v_pos.z);
  if (m > 6.5) { // the props' own: painted wood (grain across), metal (bright, sharp highlight), a lit ring (glows)
    if (m < 7.5) { float g = vnoise(vec2(q.x * 22.0, q.y * 2.2)); c *= 0.8 + 0.3 * g; h = g * 0.6; shin = 10.0; }
    else if (m < 8.5) { float g = vnoise(q * 9.0); c *= 0.85 + 0.25 * g; h = g * 0.3; shin = 70.0; }
    else { vec3 dif0, spe0; lightsAt(v_pos, N, 0.0, dif0, spe0); float pulse = 0.85 + 0.15 * sin(u_time * 0.003 + v_pos.x * 3.0 + v_pos.y * 2.0);
      outColor = vec4(finish(atmos(c * (0.9 * pulse + 0.25 * dif0) + c * c * 0.35, v_pos, v_depth, dif0)), 1.0); return; }
  } else if (m < 0.5 || m > 5.5) { // rock and rubble: grain, plates and cracks, strata on the sides; rubble of the waste has a glassy sheen
    float n = fbm(q * 2.4); vec3 k = cells(q * vec2(2.0, 3.0)); float crack = 1.0 - smoothstep(0.015, 0.06, k.y), strata = level ? 0.0 : aline(fract(v_pos.z * 2.6 + n * 0.5) - 0.5, 0.06);
    c *= (0.7 + 0.5 * n) * (0.85 + 0.25 * k.z) * (1.0 - 0.35 * crack) * (1.0 - 0.18 * strata); h = n - crack * 0.5; if (m > 5.5) shin = 18.0;
  } else if (m < 1.5) { vec2 id; float mortar; h = ashlar(q, 0.34, 0.66, 0.04, 0.45, id, mortar); c *= (0.78 + 0.32 * hash12(id)) * (0.85 + 0.25 * vnoise(q * 7.0 + id)); c = mix(c, c * 0.42, mortar);
  } else if (m < 2.5) { float n = vnoise(q * vec2(3.0, 0.8)); c *= 0.85 + 0.25 * n; c += vec3(0.08, 0.1, 0.12) * pow(1.0 - abs(dot(N, normalize(u_eye - v_pos))), 2.0); h = n; shin = 48.0;
  } else if (m < 3.5) { float n = vnoise(q * 5.0); c *= 0.8 + 0.3 * n; h = n; shin = 64.0;
  } else if (m < 4.5) { vec3 k = cells(v_pos.xy * 4.2 + vec2(v_pos.z * 3.1, -v_pos.z * 2.3)); float leaf = smoothstep(0.0, 0.5, k.x); c *= (0.62 + 0.5 * k.z) * (0.75 + 0.35 * leaf); h = leaf * 0.8 + k.z * 0.2;
  } else { float g = vnoise(vec2(q.x * 16.0, q.y * 1.6)); c *= 0.7 + 0.45 * g; h = g; }
  vec3 N0 = N; if (u_finish.z > 0.5) N = bump(N, v_pos, h * 0.035);
  vec3 dif, spe; lightsAt(v_pos, N, shin, dif, spe);
  vec3 col = c * dif * (0.55 + 0.45 * smoothstep(0.0, 0.7, v_pos.z)) + spe * (shin > 0.0 ? 0.35 : 0.0); // darker at the foot
  if (u_canopyFx.x > 0.0 && v_pos.z > u_canopyFx.y) { // great trees, round 6 (GREAT_TREE_DRESS.polish.shade): flecks of sun on what faces up, a soft green shade under a deck
    float fl = smoothstep(0.52, 0.82, vnoise(v_pos.xy * ${glf(GREAT_TREE_DRESS.polish.shade.scale)} + vec2(u_canopyFx.w, u_canopyFx.w * 0.6)));
    col *= 1.0 + u_canopyFx.x * (fl * 1.6 - 0.45) * smoothstep(0.35, 0.85, N0.z);
    col = mix(col, col * vec3(0.5, 0.6, 0.48), u_canopyFx.z * smoothstep(0.2, 0.8, -N0.z)); }
  outColor = vec4(finish(atmos(col, v_pos, v_depth, dif)), 1.0);
}`;
// A house roof part way through its fade (OUTDOOR.buildings.fade): the same shading, screen-door dithered by u_cut (its
// opacity), still opaque and depth-written. A program of its own, so the solids' ordinary pass keeps no discard (early depth).
const PROP_CUT_FS = PROP_FS.replace("void main() {\n  /*CUT*/", `uniform float u_cut;
void main() {
  { const float bayerR[16] = float[16](0.0,8.0,2.0,10.0,12.0,4.0,14.0,6.0,3.0,11.0,1.0,9.0,15.0,7.0,13.0,5.0); ivec2 pr = ivec2(gl_FragCoord.xy) & 3;
    if (u_cut <= (bayerR[pr.y * 4 + pr.x] + 0.5) / 16.0) discard; }`);
// What stands between the camera and the Wayfarer (2026-11-13, CLOSE_VIEW.camera.occlude): a cone from the eye to the
// Wayfarer's body (radius u_occC.x at the eye, u_occB.w at the body; it stops u_occC.w short of the body) cuts a screen-door
// dithered window through every solid and terrain face inside it, down to u_occC.z opacity at its core. Its own programs: the
// ordinary solids and heightfield passes keep no discard (early depth); close-view.ts draws with these only on a frame whose
// bounded probe finds something in the cone. closeViewOccluderAlpha (close-view.ts) is this function's twin, for tests.
const OCC_GLSL = `uniform vec4 u_occA; uniform vec4 u_occB; uniform vec4 u_occC; uniform vec4 u_occD; // eye xyz, strength; body xyz, radius there; eye radius, soft share, least opacity, stop; the near window (CANOPY_WINDOW): its radius at the eye, the length it narrows to nothing over
void occlude(vec3 P) {
  if (u_occA.w <= 0.0) return; vec3 d = u_occB.xyz - u_occA.xyz; float L = length(d); if (L < 1e-3) return; vec3 u = d / L;
  float s = dot(P - u_occA.xyz, u); if (s <= 0.0 || s >= L - u_occC.w) return;
  float r = max(max(u_occC.x, u_occB.w * s / L), u_occD.x * max(0.0, 1.0 - s / max(u_occD.y, 1e-3))), e = length(P - u_occA.xyz - u * s); if (e >= r) return;
  float a = mix(1.0, mix(u_occC.z, 1.0, smoothstep(r * u_occC.y, r, e)), u_occA.w);
  const float bayerO[16] = float[16](0.0,8.0,2.0,10.0,12.0,4.0,14.0,6.0,3.0,11.0,1.0,9.0,15.0,7.0,13.0,5.0); ivec2 po = ivec2(gl_FragCoord.xy) & 3;
  if (a <= (bayerO[po.y * 4 + po.x] + 0.5) / 16.0) discard;
}
`;
const PROP_OCC_FS = PROP_FS.replace("void main() {\n  /*CUT*/", OCC_GLSL + "void main() {\n  occlude(v_pos);");
const TERRAIN_OCC_FS = TERRAIN_FS.replace("void main() {\n  vec3 dir = v_pos - vec3(u_cam, u_hc);", OCC_GLSL + "void main() {\n  occlude(v_pos);\n  vec3 dir = v_pos - vec3(u_cam, u_hc);");
// A towering top's cloud deck (close-view-outdoor.ts OUTDOOR.towering.clouds): a quad u_deck.y tiles round the eye at height
// u_deck.x, its alpha (u_deck.z) from drifting noise (offset u_deck.w: held still with reduced motion), softened toward its
// rim, lit on its crowns and shaded in its hollows, and taking the fog as the ground beyond it does.
const DECK_VS = VS_COMMON + `
in vec2 a_pos; uniform vec4 u_deck; out vec3 v_pos; out float v_depth;
void main() { vec3 P = vec3(u_cam + a_pos * u_deck.y, u_deck.x); float d; gl_Position = project(P, d); v_pos = P; v_depth = d; }`;
const DECK_FS = FS_COMMON + `
in vec3 v_pos; in float v_depth; uniform vec2 u_cam; uniform vec4 u_deck; uniform vec4 u_deckP; uniform vec3 u_deckC; uniform vec3 u_deckS;
void main() {
  vec2 p = v_pos.xy * u_deckP.z + vec2(u_deck.w, u_deck.w * 0.37);
  float n = fbm(p) * 0.65 + fbm(p * 2.7 + vec2(5.1, -2.3) + vec2(u_deck.w * 0.6, 0.0)) * 0.35;
  float cov = smoothstep(u_deckP.x, u_deckP.x + u_deckP.y, n), r = length(v_pos.xy - u_cam) / u_deck.y, edge = 1.0 - smoothstep(1.0 - u_deckP.w, 1.0, r);
  float a = cov * edge * u_deck.z; if (a < 0.004) discard;
  vec3 c = mix(u_deckS, u_deckC, smoothstep(u_deckP.x, u_deckP.x + 0.3, n));
  float f = clamp((v_depth - u_fogP.x) / (u_fogP.y - u_fogP.x), 0.0, 1.0);
  outColor = vec4(finish(mix(c, u_fog, f * f)) * a, a);
}`;
// ---------------------------------------------------------------------------------------------- decals, props and glows
// a_loc: -1..1 across the quad; a_meta: kind, alpha, a parameter, light. Kinds, blended: 0 contact shadow, 1 wind-up ring,
// 4 cobweb (a corner triangle), 5 chain, 7 spike (a small metal spike, a card), 8 bones, 15 the landing and danger mark, 16 a tint (blood-bus-view.ts); added in
// light: 2 wind-up glow, 3 flame, 6 dust mote, 9 a flame's halo.
const DECAL_VS = VS_COMMON + `
in vec3 a_pos; in vec2 a_loc; in vec4 a_meta; out vec2 v_loc; out vec4 v_meta; out float v_depth; out vec2 v_world; flat out highp uint v_rgb;
void main() { float d; gl_Position = project(a_pos, d); v_depth = d; v_loc = a_loc; v_meta = a_meta; v_world = a_pos.xy; v_rgb = a_meta.x > 10.5 && a_meta.x < 11.5 || a_meta.x > 15.5 && a_meta.x < 16.5 ? uint(a_meta.z) : 0u; }`;
const DECAL_FS = `#version 300 es
precision highp float;
precision highp int;
uniform vec3 u_ring; uniform vec3 u_glow; uniform float u_time; uniform vec3 u_fog; uniform vec4 u_fogP; in vec2 v_loc; in vec4 v_meta; in float v_depth; in vec2 v_world; flat in highp uint v_rgb; out vec4 outColor;
uniform highp usampler2D u_mask; uniform ivec2 u_mapSize; uniform vec3 u_hue5; // 2026-11-11: hue 5, the theme's own glow (the Deep's growths)
vec3 hue(float p) { return p < 0.5 ? vec3(1.0, 0.55, 0.22) : p < 1.5 ? vec3(0.3, 0.95, 0.8) : p < 2.5 ? vec3(0.55, 0.72, 1.0) : p < 3.5 ? vec3(1.0, 0.75, 0.35) : p < 4.5 ? vec3(0.62, 0.86, 1.0) : u_hue5; } // warm, bioluminescent, ghost-light, a failing lamp, a starship's light strip
float h12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
void main() { float r = length(v_loc), a, k = v_meta.x, fogK = clamp((v_depth - u_fogP.x) / (u_fogP.y - u_fogP.x), 0.0, 1.0), keep = 1.0 - fogK; vec3 lit = vec3(v_meta.w);
  if (k < 0.5) { a = v_meta.y * (1.0 - smoothstep(0.35, 1.0, r)); outColor = vec4(0.0, 0.0, 0.0, a); return; }
  if (k < 1.5) { float f = max(fwidth(r), 1e-3); a = v_meta.y * (1.0 - smoothstep(v_meta.z - f, v_meta.z + f, abs(r - 1.0 + v_meta.z))); outColor = vec4(u_ring * a, a); return; }
  if (k < 2.5) { a = v_meta.y * pow(max(0.0, 1.0 - r), 1.6); outColor = vec4(u_glow * a, 0.0); return; }
  if (k < 3.5) { // a flame: a teardrop, hot at its root
    vec2 p = v_loc; float w = 0.55 * (1.0 - (p.y + 1.0) * 0.5) + 0.12; float d = length(vec2(p.x / w, (p.y + 0.35) * 0.9)); float fl = 1.0 - smoothstep(0.6, 1.0, d);
    vec3 c = mix(hue(v_meta.z) * vec3(1.0, 0.8, 0.6), vec3(1.0, 0.95, 0.82), smoothstep(0.7, 0.0, d)); a = fl * v_meta.y; outColor = vec4(c * a * keep, 0.0); return; }
  if (k < 4.5) { // a cobweb: strands from the corner and rings across them
    vec2 p = (v_loc + 1.0) * 0.5; float ang = atan(p.y, p.x), rad = length(p); if (p.x + p.y > 1.0) discard;
    float fa = ang / 1.5708 * 6.0, sp = abs(fract(fa) - 0.5), spoke = 1.0 - smoothstep(0.03, 0.03 + 1.5 * fwidth(fa), sp);
    float fr = rad * 7.0 + sin(ang * 6.0) * 0.06, rg = abs(fract(fr) - 0.5), ring = 1.0 - smoothstep(0.035, 0.035 + 1.5 * fwidth(fr), rg);
    a = clamp(spoke + ring * 0.8, 0.0, 1.0) * v_meta.y * (1.0 - smoothstep(0.6, 1.0, p.x + p.y)) * keep; vec3 c = vec3(0.55, 0.55, 0.52) * lit; outColor = vec4(c * a, a); return; }
  if (k < 5.5) { // a chain: oval links, alternately seen face on and edge on
    float y = (v_loc.y + 1.0) * 0.5 * v_meta.z, li = floor(y * 7.0), ly = fract(y * 7.0) - 0.5; float edge = mod(li, 2.0);
    float d = edge > 0.5 ? abs(v_loc.x) * 2.2 : abs(length(vec2(v_loc.x * 1.3, ly * 1.6)) - 0.55); float m = 1.0 - smoothstep(0.18, 0.3, d); if (edge > 0.5) m *= 1.0 - smoothstep(0.42, 0.5, abs(ly));
    a = m * v_meta.y * keep; vec3 c = vec3(0.16, 0.15, 0.14) * lit * (0.7 + 0.6 * (1.0 - abs(v_loc.x))); outColor = vec4(c * a, a); if (a < 0.01) discard; return; }
  if (k < 6.5) { a = v_meta.y * pow(max(0.0, 1.0 - r), 2.0) * keep; outColor = vec4(mix(hue(v_meta.z), vec3(1.0), 0.5) * a, 0.0); return; }
  if (k < 7.5) { // a spike: a narrow cone of iron, lit down one side
    float y = (v_loc.y + 1.0) * 0.5, w = (1.0 - y) * 0.9 + 0.04; if (abs(v_loc.x) > w) discard; float s = 0.5 + 0.5 * (v_loc.x / w);
    vec3 c = mix(vec3(0.12, 0.12, 0.13), vec3(0.62, 0.6, 0.56), s * s) * lit * (0.6 + 0.6 * y); a = v_meta.y; outColor = vec4(mix(c, u_fog, fogK) * a, a); return; }
  if (k < 8.5) { // bones: a scatter of pale shards and a skull's dome
    vec2 p = v_loc; float m = 0.0; for (int i = 0; i < 5; i++) { float fi = float(i); vec2 c0 = vec2(h12(vec2(fi, v_meta.z)) - 0.5, h12(vec2(v_meta.z, fi)) - 0.5) * 1.2; float an = h12(vec2(fi * 3.0, v_meta.z)) * 3.14;
      vec2 q = p - c0; q = vec2(cos(an) * q.x - sin(an) * q.y, sin(an) * q.x + cos(an) * q.y); float bone = 1.0 - smoothstep(0.05, 0.08, length(vec2(max(abs(q.x) - 0.22, 0.0), q.y))); float knob = 1.0 - smoothstep(0.06, 0.09, length(vec2(abs(q.x) - 0.22, abs(q.y) - 0.04))); m = max(m, max(bone, knob)); }
    float skull = 1.0 - smoothstep(0.16, 0.2, length(p - vec2(0.25, -0.2))); m = max(m, skull); float eye = (1.0 - smoothstep(0.03, 0.05, length(p - vec2(0.2, -0.24)))) + (1.0 - smoothstep(0.03, 0.05, length(p - vec2(0.31, -0.24))));
    vec3 c = vec3(0.55, 0.51, 0.42) * lit * (1.0 - 0.8 * clamp(eye, 0.0, 1.0) * skull); a = m * v_meta.y * keep; outColor = vec4(c * a, a); return; }
  if (k > 15.5 && k < 16.5) { // a blended tint (blood-bus-view.ts: the Blood Bus's reddened water and its wake, the Bloodstorm's puddles): v_meta.z its colour packed, v_meta.w 2 a ring, 1 a square (soft edged), 0 a soft disc
    uint rgb16 = v_rgb; vec3 tint16 = vec3(float(rgb16 >> 16u), float((rgb16 >> 8u) & 255u), float(rgb16 & 255u)) / 255.0;
    float sh16 = v_meta.w > 1.5 ? (1.0 - smoothstep(0.0, 0.16, abs(r - 0.82))) /* a ring (the Bloodstorm's wake) */ : v_meta.w > 0.5 ? 1.0 - smoothstep(0.86, 1.0, max(abs(v_loc.x), abs(v_loc.y))) * 0.35 : 1.0 - smoothstep(0.2, 1.0, r);
    a = v_meta.y * sh16 * keep; if (a < 0.004) discard; outColor = vec4(tint16 * a, a); return; }
  if (k > 14.5 && k < 15.5) { // the landing and danger mark (close-view.ts MOVE_CAMERA.mark): a ring, a faint fill and a dot; v_meta.z 0 neutral, 1 red (the landing would kill)
    float f = max(fwidth(r), 1e-3), ring = 1.0 - smoothstep(0.11 - f, 0.11 + f, abs(r - 0.82)), fill = (1.0 - smoothstep(0.76 - f, 0.76 + f, r)) * 0.2, dotm = (1.0 - smoothstep(0.17 - f, 0.17 + f, r)) * 0.85;
    vec3 c = v_meta.z > 0.5 ? vec3(1.0, 0.2, 0.14) : vec3(0.95, 0.93, 0.86); a = v_meta.y * clamp(max(ring, max(fill, dotm)), 0.0, 1.0) * keep; if (a < 0.004) discard; outColor = vec4(c * a, a); return; }
  if (k > 13.5 && k < 14.5) { // a canopy creature's tell on its deck (close-view.ts CLOSE_VIEW_DECK_TELL): v_meta.z its half-angle (a sector of the unit disc; pi a whole circle), below zero a strip (the quad itself); a soft pink fill and a brighter rim, as the standard view's
    float f = max(fwidth(r), 1e-3), inside, edge;
    if (v_meta.z < 0.0) { vec2 q = abs(v_loc); float d = max(q.x, q.y), fd = max(fwidth(d), 1e-3); inside = 1.0 - smoothstep(1.0 - fd, 1.0, d); edge = smoothstep(0.86 - fd, 0.86 + fd, d); }
    else { float ang = abs(atan(v_loc.y, v_loc.x)), fa = max(fwidth(ang), 1e-3), side = v_meta.z > 3.1 ? 0.0 : smoothstep(v_meta.z - 0.09 / max(r, 0.15) - fa, v_meta.z - 0.09 / max(r, 0.15) + fa, ang);
      inside = (1.0 - smoothstep(1.0 - f, 1.0, r)) * (v_meta.z > 3.1 ? 1.0 : 1.0 - smoothstep(v_meta.z - fa, v_meta.z + fa, ang)); edge = max(smoothstep(0.88 - f, 0.88 + f, r), side); }
    a = v_meta.y * inside * (0.24 + 0.6 * edge) * keep; if (a < 0.004) discard; outColor = vec4(vec3(1.0, 0.36, 0.78) * a, a); return; }
  if (k > 12.5) { // a flame wing (Fire Lord's clones, fire-clone-hero.ts): v_meta.z its side (+1 right, -1 left), v_meta.w 1 flickering (0 held still)
    float sd = v_meta.z < 0.0 ? -1.0 : 1.0; vec2 p = vec2(v_loc.x * sd, v_loc.y); float u = clamp((p.x + 1.0) * 0.5, 0.0, 1.0), t = u_time * 0.001 * v_meta.w;
    float top = -0.3 + 1.25 * pow(u, 0.6), th = mix(1.15, 0.14, u) * (0.82 + 0.18 * abs(sin(u * 9.42 - t * 5.0))), bot = top - th; // the leading edge sweeping up and out; the trailing edge in flame feathers
    float inside = smoothstep(bot - 0.03, bot + 0.16, p.y) * (1.0 - smoothstep(top - 0.12, top + 0.02, p.y)) * smoothstep(0.0, 0.1, u) * (1.0 - smoothstep(0.86, 1.0, u));
    float lead = 1.0 - smoothstep(0.0, 0.22, top - p.y), heat = clamp(lead * 0.75 + (1.0 - u) * 0.55 + 0.15 * sin(p.y * 7.0 + t * 9.0), 0.0, 1.0);
    vec3 c = mix(vec3(0.95, 0.2, 0.02), vec3(1.0, 0.74, 0.32), heat); a = inside * v_meta.y * keep * (0.3 + 0.7 * max(lead, 1.0 - u)); outColor = vec4(c * a * (0.55 + 0.7 * heat), 0.0); return; }
  if (k > 11.5) { // foam at a waterline (CLOSE_VIEW_WATER): a ring broken into flecks; v_meta.z: its width, plus a whole-number seed
    float wd = fract(v_meta.z), sd = floor(v_meta.z), f = max(fwidth(r), 1e-3), ang = atan(v_loc.y, v_loc.x);
    float band = 1.0 - smoothstep(wd - f, wd + f, abs(r - 1.0 + wd)), br = 0.55 + 0.45 * sin(ang * 9.0 + sd * 1.7) * sin(ang * 4.0 - sd * 2.3 + 1.1);
    a = v_meta.y * band * clamp(br + 0.25, 0.0, 1.0) * keep; outColor = vec4(vec3(0.9, 0.95, 0.97) * lit * a, a); return; }
  if (k > 10.5) {
    ivec2 tile = ivec2(floor(v_world));
    if (any(lessThan(tile, ivec2(0))) || any(greaterThanEqual(tile, u_mapSize)) ||
        (texelFetch(u_mask, tile, 0).r & 2u) != 0u) discard;
    uint rgb = v_rgb;
    vec3 tint = vec3(float(rgb >> 16u), float((rgb >> 8u) & 255u), float(rgb & 255u)) / 255.0;
    float shape = v_meta.w > 0.5 ? (1.0 - abs(v_loc.y)) * smoothstep(-1.0, 1.0, v_loc.x)
      : 1.0 - smoothstep(0.08, 1.0, r);
    outColor = vec4(tint * shape * v_meta.y * keep, 0.0);
    return;
  }
  if (k > 9.5) {
    ivec2 tile = ivec2(floor(v_world));
    if (any(lessThan(tile, ivec2(0))) || any(greaterThanEqual(tile, u_mapSize))) discard;
    uvec4 m = texelFetch(u_mask, tile, 0);
    if ((m.r & 2u) != 0u || (m.a & 1u) != 0u || (m.g != 0u && m.g != 4u)) discard;
    a = v_meta.y * (1.0 - smoothstep(0.32, 1.0, r)) * keep;
    outColor = vec4(0.0, 0.0, 0.0, a);
    return;
  }
  // a flame's halo, added in light
  a = v_meta.y * pow(max(0.0, 1.0 - r), 2.4) * keep; outColor = vec4(hue(v_meta.z) * a, 0.0); }`;

// ---------------------------------------------------------------------------------------------- state
// How often a frame asks the GPU for its error flag (drawSceneGL): every frame for the first `warm` of a context, then every `every`.
export const GL_ERROR_CHECK = Object.freeze({ warm: 8, every: 1 });
export const closeViewGLStats = { ready: false, failed: false, reason: "", frames: 0, drawCalls: 0, walls: 0, staticVerts: 0, staticBuilds: 0, boards: 0, decals: 0, lights: 0, maskBuilds: 0, uploads: 0, uploadRows: 0, groundRows: 0, errorChecks: 0, lost: false, models: 0, modelTriangles: 0, props: 0, dying: 0 }; // props: 2026-11-11, CLOSE_VIEW_PROPS models this frame
// Coarse observational history only; never expose driver logs or probe hardware.
const GPU_DIAGNOSTICS={attempted:false,contextLost:false,lastFailure:'none',frameFailure:'none',lastHeroFailure:'none',frameDetail:'none',frameAt:0,lastDetail:'none',lastAfter:-1};
// CLOSE_VIEW_FRAME_FAILURE_DETAIL (Tim, 2026-12-22, r1374: "chopping up"; his diagnostics showed two failed Close View frames,
// lastFailure "frame-error", which a headless replay of his journey could not reproduce). What made the last failed GPU frame fail,
// coarsely: the GL error code's name (gl-invalid-operation, gl-out-of-memory, ...) or an exception's class and the function it was
// thrown in (exception-typeerror@drawBeastsGL), and how many GPU frames had been drawn before it (lastFailureAfter: 0 is the first
// frame of a context). Read only on a failed frame; never a driver log, a message or a hardware identifier.
const GL_ERROR_NAMES = Object.freeze({ INVALID_ENUM: 'gl-invalid-enum', INVALID_VALUE: 'gl-invalid-value', INVALID_OPERATION: 'gl-invalid-operation', OUT_OF_MEMORY: 'gl-out-of-memory', INVALID_FRAMEBUFFER_OPERATION: 'gl-invalid-framebuffer-operation', CONTEXT_LOST_WEBGL: 'gl-context-lost' });
export function closeViewGLErrorDetail(gl, error) { for (const k in GL_ERROR_NAMES) if (gl?.[k] === error) return GL_ERROR_NAMES[k]; return 'gl-other'; }
export function closeViewExceptionDetail(err) {
  const kind = err instanceof TypeError ? 'typeerror' : err instanceof RangeError ? 'rangeerror' : err instanceof ReferenceError ? 'referenceerror' : 'other';
  const at = /\n\s*at (?:new |async )?([A-Za-z_$][\w$.]{0,47})[ (]/.exec(String(err?.stack || '')); return `exception-${kind}${at ? `@${at[1]}` : ''}`;
}
export function closeViewGLDiagnostics(){return {
  state:!GPU_DIAGNOSTICS.attempted?'not-attempted':GPU_DIAGNOSTICS.contextLost?'context-lost':S.gl&&closeViewGLStats.ready?'ready':closeViewGLStats.failed?'unavailable':'not-ready',
  lastFailure:GPU_DIAGNOSTICS.lastFailure,
  heroState:!S.gl||GPU_DIAGNOSTICS.contextLost?'not-prepared':!S.hero?'program-unavailable':S.hero.failed?'upload-failed':S.hero.ready?'ready':'not-prepared',
  lastHeroFailure:GPU_DIAGNOSTICS.lastHeroFailure,
  lastFailureDetail:GPU_DIAGNOSTICS.lastDetail,lastFailureAfter:GPU_DIAGNOSTICS.lastAfter,
};}
export function noteCloseViewGLFrameAbort(){GPU_DIAGNOSTICS.lastFailure=GPU_DIAGNOSTICS.frameFailure==='none'?'frame-aborted':GPU_DIAGNOSTICS.frameFailure;GPU_DIAGNOSTICS.lastDetail=GPU_DIAGNOSTICS.frameFailure==='none'?'none':GPU_DIAGNOSTICS.frameDetail;GPU_DIAGNOSTICS.lastAfter=GPU_DIAGNOSTICS.frameFailure==='none'?-1:GPU_DIAGNOSTICS.frameAt;}
globalThis.__closeViewGL = closeViewGLStats; // read by the browser harness and the lab's console (diagnostics only)
const S = { canvas: null, gl: null, hero: null, fire: null, beast: null, env: null, wall: null, wallZ: null, board: null, decal: null, model: null, prop: null, propCut: null, propOcc: null, terrOcc: null, deck: null, under: null, vbo: { env: null, wall: null, board: null, decal: null, model: null, prop: null }, vao: { env: null, wall: null, wallZ: null, board: null, decal: null, model: null, prop: null, propCut: null, propOcc: null, terrOcc: null, under: null },
  tex: { ground: null, mask: null, grit: null, terrain: null }, outdoorKey: null, outdoorVerts: 0, groundW: 0, groundH: 0, groundHi: 0, groundRect: true, glFrames: 0, gritReady: false, aniso: null, maskMap: null, maskAt: 0, maskW: 0, maskH: 0, maskData: null, lavaTiles: 0, staticKey: null, staticVerts: 0 };
// The dynamic vertex arrays, grown by doubling (never per frame once warm).
export const WALL_FLOATS = 20, BOARD_FLOATS = 9, DECAL_FLOATS = 9;
export const GLB = { board: new Float32Array(BOARD_FLOATS * 6 * 64), decal: new Float32Array(DECAL_FLOATS * 6 * 160), nBoard: 0, nDecal: 0, nGlowStart: 0, nHint: 0, nSilCard: 0 }; // nHint: far creatures' silhouettes among the boards (the hint pass)
export function glEnsure(kind, verts) { const per = kind === "board" ? BOARD_FLOATS : DECAL_FLOATS, need = verts * per; let a = GLB[kind]; if (a.length >= need) return a; let n = a.length; while (n < need) n *= 2; const b = new Float32Array(n); b.set(a); GLB[kind] = b; return b; }

function compile(gl, vs, fs) {
  const mk = (type, src) => { const sh = gl.createShader(type); gl.shaderSource(sh, src); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) { const log = gl.getShaderInfoLog(sh); gl.deleteShader(sh); throw new Error(log || "shader"); } return sh; };
  const p = gl.createProgram(), a = mk(gl.VERTEX_SHADER, vs), b = mk(gl.FRAGMENT_SHADER, fs); gl.attachShader(p, a); gl.attachShader(p, b); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || "link");
  const U = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const info = gl.getActiveUniform(p, i), name = info.name.replace(/\[0\]$/, ""); U[name] = gl.getUniformLocation(p, info.name); }
  const A = {}, m = gl.getProgramParameter(p, gl.ACTIVE_ATTRIBUTES); for (let i = 0; i < m; i++) { const info = gl.getActiveAttrib(p, i); A[info.name] = gl.getAttribLocation(p, info.name); }
  return { p, U, A };
}
function layout(gl, prog, vbo, stride, attrs) {
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); let off = 0;
  for (const [name, size] of attrs) { const loc = prog.A[name]; if (loc !== undefined && loc >= 0) { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride * 4, off * 4); } off += size; }
  gl.bindVertexArray(null); return vao;
}
// Ready to draw with the GPU? Creates the context once (from the host's canvas factory); false without WebGL2.
export function closeViewGLReady(makeCanvas) {
  GPU_DIAGNOSTICS.attempted=true;
  if (S.gl) { if (S.gl.isContextLost()) { closeViewGLStats.lost = true; closeViewGLStats.ready = false; closeViewGLStats.failed = true; closeViewGLStats.reason = "context lost"; GPU_DIAGNOSTICS.lastFailure='context-lost';GPU_DIAGNOSTICS.lastDetail='none';GPU_DIAGNOSTICS.lastAfter=-1;GPU_DIAGNOSTICS.contextLost=true; S.gl = null; return false; } return true; }
  if (closeViewGLStats.failed) return false;
  try {
    if (typeof WebGL2RenderingContext === "undefined") throw new Error("no WebGL2");
    const c = makeCanvas(); const gl = c?.getContext?.("webgl2", { alpha: false, antialias: true, depth: true, stencil: false, premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: "default" });
    if (!(gl instanceof WebGL2RenderingContext)) throw new Error("no WebGL2 context");
    c.addEventListener?.("webglcontextlost", (e) => { e.preventDefault?.(); closeViewGLStats.lost = true; GPU_DIAGNOSTICS.lastFailure='context-lost';GPU_DIAGNOSTICS.lastDetail='none';GPU_DIAGNOSTICS.lastAfter=-1;if(S.canvas===c)GPU_DIAGNOSTICS.contextLost=true; });
    c.addEventListener?.("webglcontextrestored", () => { if(S.canvas===c) resetCloseViewGL(); });
    S.env = compile(gl, ENV_VS, ENV_FS); S.wall = compile(gl, WALL_VS, WALL_FS); S.wallZ = compile(gl, WALL_VS, WALL_DEPTH_FS); S.board = compile(gl, BOARD_VS, BOARD_FS); S.decal = compile(gl, DECAL_VS, DECAL_FS);
    S.model = compile(gl, MODEL_VS, MODEL_FS);
    // The optional hero program may fail without taking the ordinary renderer down.
    try { S.hero = createHeroGL(gl, compile, VS_COMMON, FS_COMMON); } catch { S.hero = null; GPU_DIAGNOSTICS.lastHeroFailure='program-unavailable'; }
    try { S.fire = S.hero ? createFireCloneGL(gl, compile, VS_COMMON, FS_COMMON) : null; } catch { S.fire = null; } // optional: without it the flame clones keep their native model
    try { S.beast = createBeastGL(gl, compile, VS_COMMON, FS_COMMON, CLOSE_VIEW_ACTOR_LOOK); } catch { S.beast = null; } // optional too: beasts keep their billboards without it
    for (const k of ["env", "wall", "board", "decal", "model"]) S.vbo[k] = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, S.vbo.env); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    S.vao.env = layout(gl, S.env, S.vbo.env, 2, [["a_pos", 2]]);
    S.vao.wall = layout(gl, S.wall, S.vbo.wall, WALL_FLOATS, [["a_pos", 3], ["a_tex", 4], ["a_nrm", 4], ["a_col", 3], ["a_meta", 4], ["a_tile", 2]]); S.vao.wallZ = layout(gl, S.wallZ, S.vbo.wall, WALL_FLOATS, [["a_pos", 3], ["a_tex", 4], ["a_nrm", 4], ["a_col", 3], ["a_meta", 4], ["a_tile", 2]]);
    S.vao.board = layout(gl, S.board, S.vbo.board, BOARD_FLOATS, [["a_pos", 3], ["a_uv", 2], ["a_meta", 4]]);
    S.vao.decal = layout(gl, S.decal, S.vbo.decal, DECAL_FLOATS, [["a_pos", 3], ["a_loc", 2], ["a_meta", 4]]);
    S.vao.model = layout(gl, S.model, S.vbo.model, MODEL_FLOATS, [["a_pos", 3], ["a_nrm", 3], ["a_col", 3], ["a_alpha", 1]]);
    for (const k of ["ground", "mask", "grit"]) S.tex[k] = gl.createTexture();
    // The open world's solids are optional too (made after the critical resources): without them the overworld keeps its flat ground.
    try { S.prop = compile(gl, PROP_VS, PROP_FS); S.vbo.prop = gl.createBuffer(); S.vao.prop = layout(gl, S.prop, S.vbo.prop, 10, [["a_pos", 3], ["a_nrm", 3], ["a_col", 3], ["a_mat", 1]]); S.tex.terrain = gl.createTexture(); } catch { S.prop = null; S.vbo.prop = S.vao.prop = S.tex.terrain = null; }
    // a house roof's fade (optional: without it a fading roof is simply left out until it is back): the solids' buffer, its own program and layout
    try { if (!S.prop) throw new Error("no solids"); S.propCut = compile(gl, PROP_VS, PROP_CUT_FS); S.vao.propCut = layout(gl, S.propCut, S.vbo.prop, 10, [["a_pos", 3], ["a_nrm", 3], ["a_col", 3], ["a_mat", 1]]); } catch { S.propCut = null; S.vao.propCut = null; }
    // the overworld's heightfield (optional again: without it the open ground stays the flat plane and nothing is lifted)
    try { if (!S.prop) throw new Error("no solids"); S.terr = compile(gl, TERRAIN_VS, TERRAIN_FS); S.vbo.terr = gl.createBuffer(); S.vao.terr = layout(gl, S.terr, S.vbo.terr, 10, [["a_pos", 3], ["a_nrm", 3], ["a_col", 3], ["a_mat", 1]]); } catch { S.terr = null; S.vbo.terr = null; S.vao.terr = null; }
    // the occluder window (optional: without it nothing is cut, and the camera keeps pulling in before solids as it did)
    const attrs = [["a_pos", 3], ["a_nrm", 3], ["a_col", 3], ["a_mat", 1]];
    try { if (!S.prop) throw new Error("no solids"); S.propOcc = compile(gl, PROP_VS, PROP_OCC_FS); S.vao.propOcc = layout(gl, S.propOcc, S.vbo.prop, 10, attrs); } catch { S.propOcc = null; S.vao.propOcc = null; }
    try { if (!S.terr) throw new Error("no relief"); S.terrOcc = compile(gl, TERRAIN_VS, TERRAIN_OCC_FS); S.vao.terrOcc = layout(gl, S.terrOcc, S.vbo.terr, 10, attrs); } catch { S.terrOcc = null; S.vao.terrOcc = null; }
    try { S.under = compile(gl, UNDER_VS, UNDER_FS); S.vao.under = layout(gl, S.under, S.vbo.env, 2, [["a_pos", 2]]); } catch { S.under = null; S.vao.under = null; } // the floor's underside from below (the orbit)
    // a towering top's cloud deck (optional: without it the haze alone shows the height)
    try { if (!S.terr) throw new Error("no relief"); S.deck = compile(gl, DECK_VS, DECK_FS); S.vbo.deck = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, S.vbo.deck); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]), gl.STATIC_DRAW); S.vao.deck = layout(gl, S.deck, S.vbo.deck, 2, [["a_pos", 2]]); closeViewGLStats.deck = ""; } catch (err) { S.deck = null; S.vbo.deck = S.vao.deck = null; closeViewGLStats.deck = String(err?.message || err).slice(0, 200); }
    S.outdoorKey = null; S.outdoorVerts = 0; S.terrKey = null; S.terrVerts = 0;
    S.aniso = gl.getExtension("EXT_texture_filter_anisotropic");
    S.canvas = c; S.gl = gl; S.staticKey = null; S.groundW = S.groundH = S.groundHi = 0; S.glFrames = 0; closeViewGLStats.ready = true;GPU_DIAGNOSTICS.contextLost=false; return true;
  } catch (err) { const message=String(err?.message||err);GPU_DIAGNOSTICS.lastFailure=message==='no WebGL2'?'no-webgl2':message==='no WebGL2 context'?'no-context':'initialization-failed';GPU_DIAGNOSTICS.lastDetail='none';GPU_DIAGNOSTICS.lastAfter=-1;closeViewGLStats.failed = true; closeViewGLStats.reason = message.slice(0, 400); S.gl = null; return false; }
}
// Critical resources for a frame that will suppress ordinary floor bodies. Optional uniforms may be
// optimized out; programs, buffers, vertex arrays and textures may not. This check is deliberately
// free of GPU commands beyond the existing context-loss check; coarse diagnostic
// recording does not change admission before the ordinary renderer captures the floor.
export function closeViewGLFrameReady() {
  GPU_DIAGNOSTICS.frameFailure='none'; GPU_DIAGNOSTICS.frameDetail='none'; GPU_DIAGNOSTICS.frameAt=S.glFrames;
  const gl = S.gl;
  if (!gl || gl.isContextLost?.()) {GPU_DIAGNOSTICS.frameFailure=gl?'context-lost':'frame-unavailable';return false;}
  for (const k of ["env", "wall", "wallZ", "board", "decal", "model"]) if (!S[k]?.p) {GPU_DIAGNOSTICS.frameFailure='frame-resources';return false;}
  for (const k of ["env", "wall", "board", "decal", "model"]) if (!S.vbo[k]) {GPU_DIAGNOSTICS.frameFailure='frame-resources';return false;}
  for (const k of ["env", "wall", "wallZ", "board", "decal", "model"]) if (!S.vao[k]) {GPU_DIAGNOSTICS.frameFailure='frame-resources';return false;}
  for (const k of ["ground", "mask", "grit"]) if (!S.tex[k]) {GPU_DIAGNOSTICS.frameFailure='frame-resources';return false;}
  return true;
}
export const closeViewGLCanvas = () => S.canvas;
export const closeViewOutdoorAvailable = () => !!(S.gl && S.prop && S.tex.terrain); // the open world's solids can be drawn
// Call before admitting the imported body; absent decoded images/context keeps the existing presentation.
// Release 887: a beast's mesh, uploaded once per context; false keeps that beast on its billboard.
export const prepareCloseViewBeastMesh = (mesh) => !!S.gl && !!S.beast && prepareBeastMesh(S.gl, S.beast, mesh);
export const closeViewFireCloneGLReady = () => !!S.gl && !!S.fire && !S.fire.failed; // Fire Lord's flame clones can be drawn on the hero model (fire-clone-hero.ts)
export const prepareCloseViewHeroGL = (asset) => {const ready=!!S.gl&&prepareHeroGL(S.gl,S.hero,asset);if(S.hero?.failed)GPU_DIAGNOSTICS.lastHeroFailure='upload-failed';return ready;};
// For tests and the lab: forget the context (the next frame asks again).
export function resetCloseViewGL() { GPU_DIAGNOSTICS.contextLost=false;if(S.gl) { disposeHeroGL(S.gl,S.hero,true); disposeFireCloneGL(S.gl,S.fire,true); disposeBeastGL(S.gl,S.beast,true); } S.hero = null; S.fire = null; S.beast = null; S.gl = null; S.canvas = null; S.gritReady = false; S.groundW = S.groundH = 0; S.groundHi = 0; S.glFrames = 0; S.maskMap = null; S.maskW = S.maskH = 0; S.maskAt = 0; S.staticKey = null; S.staticVerts = 0; S.aniso = null; for(const k of ["ground","mask","grit","terrain"])S.tex[k]=null; S.prop = null; S.vbo.prop = S.vao.prop = null; S.propCut = null; S.vao.propCut = null; S.propOcc = S.terrOcc = null; S.vao.propOcc = S.vao.terrOcc = null; S.deck = null; S.vbo.deck = S.vao.deck = null; S.outdoorKey = null; S.outdoorVerts = 0; S.terr = null; S.vbo.terr = S.vao.terr = null; S.terrKey = null; S.terrVerts = 0; closeViewGLStats.failed = false; closeViewGLStats.ready = false; closeViewGLStats.reason = ""; closeViewGLStats.projectedShots = 0; }

// ---------------------------------------------------------------------------------------------- the mask: one texel a tile
// r: bits for ceiling, unseen and skylight; g: 0 floor, 1 hole, 2 lava, 3 chasm, 4 bridge, 5 hall shaft.
// b: low bit a safe drop, remaining bits floor material; a: low bit a wall, remaining bits floor inlay.
// Hazards show only where the Wayfarer has seen (the fog of war keeps its secrets). Pure: tests read it.
const HOLE = /hole|pit|abyss|void/i, LAVA = /lava|magma/i;
export function closeViewHazardCode(t) { if (!t) return 0; if (t.bridge) return 4; if (t.hallVoid) return 5; if (t.chasm) return t.blocked && !/void|chasm|abyss|canyon/i.test(String(t.kind || "")) ? 0 : 3; const k = String(t.kind || ""); if (t.hole || (!t.blocked && HOLE.test(k))) return 1; if (LAVA.test(k)) return 2; return 0; }
// A tile's floor material (the shader's floorMat): 0 the theme's own, 1 mosaic, 2 planks, 3 a rug, 4 ceramic tiles,
// 5 concrete, 6 packed dirt, 7 resin, 8 flesh, 9 crystal resin, 10 plating.
const FLOOR_MATERIAL = Object.freeze({ mosaicFloor: 1, plankFloor: 2, logBridge: 2, bridge: 2, carpetFloor: 3, tileFloor: 4, concreteFloor: 5, cellarFloor: 6, rootFloor: 6, chitinFloor: 7, fleshFloor: 8, crystalFloor: 9, arcFloor: 10, arcologyFloor: 10 });
export const closeViewFloorMaterial = (t) => FLOOR_MATERIAL[t?.kind] || 0;
export function closeViewMask(map, seen = null, safe = null, out = null, remap = null) {
  const w = Math.max(1, Number(map?.width) || 32), tiles = map?.tiles || [], h = Math.max(1, Number(map?.height) || Math.floor(tiles.length / w)), data = out && out.length >= w * h * 4 ? out : new Uint8Array(w * h * 4);
  let lava = 0; const giltF = map?._turning, giltT = giltF?.gilt && giltF.plan === map.treasureAnnex && giltF.gilt.length >= w * h ? giltF.gilt : null, giltS = Math.max(0, TURNING.seams.styles.indexOf(map?.treasureAnnex?.style));
  const skylights = map?.hall?.sky ? (map.hall.features || []).filter((f) => f.kind === "skylight") : [];
  if (map?.hall?.sky && !skylights.length) skylights.push({ x: Math.floor(w / 2), y: Math.floor(h / 2) });
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const k = y * w + x, t = tiles[k], o = k * 4; if (!t) { data[o] = 0; data[o + 1] = 0; data[o + 2] = 0; data[o + 3] = 1; continue; }
    const open = t.courtyard === true || t.openAir === true || t.pentRoof === true || t.pentBalcony === true || t.open === true || t.kind === "yardGrass";
    const vis = !seen || (t.blocked && seen.wall ? seen.wall(x, y) : seen(x, y)), code = vis ? closeViewHazardCode(t) : 0, mat = closeViewFloorMaterial(t);
    const sky = skylights.length && skylights.some((f) => Math.abs(f.x - x) <= 1 && Math.abs(f.y - y) <= 1);
    const space = t.realm === "ship" && (t.kind === "shipGlass" || t.kind === "shipStarWindow" || (t.chasm && !t.catwalk)), bay = t.realm === "ship" && (t.catwalk || (t.chasm && !t.bored)); // seed realms: the cosmos below (space), and above an open bay and its catwalks (bay)
    data[o] = (open || bay ? 0 : 1) | (vis ? 0 : 2) | (sky ? 4 : 0) | (space ? 8 : 0) | (bay ? 16 : 0); data[o + 1] = code; data[o + 2] = (code === 1 && safe && safe[k] === 1 ? 1 : 0) | ((remap ? remap[mat] ?? mat : mat) << 1); const inlay = !t.blocked && (map.hall || map.building?.adventure) && vis ? (t.sigil === "pupil" ? 4 : t.sigil ? 3 : t.inlay === 2 ? 2 : t.inlay === 1 ? 1 : 0) : 0;
    const gilt = t.blocked && !code && giltT ? giltT[k] : 0; // a turning crossing's gilded walls: stage (bits 1-2) and style (bits 3-4) (TURNING.seams)
    data[o + 3] = (t.blocked && !code ? 1 : 0) | (inlay << 1) | (gilt ? (gilt << 1) | (giltS << 3) : 0); if (code === 2) lava++; }
  return { data, w, h, lava };
}
// `key`: the sight field's stamp (close-view.ts visSeen; -1 without one): a change rebuilds the mask at once. A `seen` with
// timed === false (the field alone, no fog of war) is not rebuilt on the clock.
export function glMask(map, now, seen, safe, everyMs, remap = null, key = -1) {
  const gl = S.gl; if (!gl) return;
  const buildRevision = buildVisualRevision(map);
  const giltRev = map?._turning?.giltRev | 0; // a turning crossing's gilded walls changed (turningGilt)
  if (S.maskMap === map && S.maskBuildRevision === buildRevision && S.maskKey === key && S.maskGilt === giltRev && (!seen || seen.timed === false || now - S.maskAt < everyMs)) return;
  const m = closeViewMask(map, seen, safe, S.maskData, remap); S.maskData = m.data; S.lavaTiles = m.lava;
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, S.tex.mask); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  if (S.maskMap !== map || S.maskW !== m.w || S.maskH !== m.h) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8UI, m.w, m.h, 0, gl.RGBA_INTEGER, gl.UNSIGNED_BYTE, m.data.subarray(0, m.w * m.h * 4)); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); }
  else gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, m.w, m.h, gl.RGBA_INTEGER, gl.UNSIGNED_BYTE, m.data.subarray(0, m.w * m.h * 4));
  S.maskMap = map; S.maskBuildRevision = buildRevision; S.maskKey = key; S.maskGilt = giltRev; S.maskAt = now; S.maskW = m.w; S.maskH = m.h; closeViewGLStats.maskBuilds++;
}
export const glLavaTiles = () => S.lavaTiles;
// The grit atlas: every painted variant side by side (cell = the textures' size), uploaded once.
export function glGrit(build) { if (S.gritReady || !S.gl) return; const c = build(); if (!c) return; const gl = S.gl; gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, S.tex.grit); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); S.gritReady = true; }
// The walls, trim, arches and props of a floor: uploaded once (key: the floor's geometry and theme), drawn every frame.
export function glStaticWalls(key, build) {
  const gl = S.gl; if (!gl || S.staticKey === key) return; const data = build(); if (!data) return;
  gl.bindBuffer(gl.ARRAY_BUFFER, S.vbo.wall); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); S.staticKey = key; S.staticVerts = data.length / WALL_FLOATS; closeViewGLStats.staticBuilds++; closeViewGLStats.staticVerts = S.staticVerts;
}

// The open world's scene (close-view-outdoor.ts outdoorScene): its per-tile ground and its solids, uploaded only when the
// scene's key changes (a new section, a dig, a felled tree). False without the optional outdoor program.
export function glOutdoor(scene) {
  const gl = S.gl; if (!gl || !S.prop || !S.tex.terrain || !scene) return false; if (S.outdoorKey === scene.key) return true;
  const T = scene.terrain; gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, S.tex.terrain); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, T.w, T.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, T.data.subarray(0, T.w * T.h * 4));
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.activeTexture(gl.TEXTURE0);
  const solids = scene.solids || scene.mesh; gl.bindBuffer(gl.ARRAY_BUFFER, S.vbo.prop); gl.bufferData(gl.ARRAY_BUFFER, solids.data, gl.STATIC_DRAW);
  S.outdoorKey = scene.key; S.outdoorVerts = solids.verts; closeViewGLStats.outdoorBuilds = (closeViewGLStats.outdoorBuilds || 0) + 1; closeViewGLStats.outdoorVerts = S.outdoorVerts; return true;
}
// An interior floor's props (close-view-outdoor.ts propScene) in the same solids buffer and program, uploaded only when a
// prop changes or the floor does. False without the optional program.
export function glProps(scene) {
  const gl = S.gl; if (!gl || !S.prop || !scene) return false; if (S.outdoorKey === scene.key) return true;
  gl.bindBuffer(gl.ARRAY_BUFFER, S.vbo.prop); gl.bufferData(gl.ARRAY_BUFFER, scene.solids.data, gl.STATIC_DRAW);
  S.outdoorKey = scene.key; S.outdoorVerts = scene.solids.verts; closeViewGLStats.propBuilds = (closeViewGLStats.propBuilds || 0) + 1; closeViewGLStats.outdoorVerts = S.outdoorVerts; return true;
}
export const closeViewPropsAvailable = () => !!(S.gl && S.prop);
export const closeViewOccluderAvailable = () => !!(S.gl && S.propOcc && (S.terrOcc || !S.terr)); // the occluder window can be cut through solids (CLOSE_VIEW.camera.occlude) // props can be drawn as solids (else they stay cards)
export const closeViewReliefAvailable = () => !!(S.gl && S.prop && S.tex.terrain && S.terr); // the overworld's heightfield can be drawn
// The heightfield's triangles, uploaded only when the section's relief changes (a new section, a dig).
export function glRelief(scene) {
  const gl = S.gl; if (!gl || !S.terr || !scene?.ground) return false; if (S.terrKey === scene.ground) return true;
  gl.bindBuffer(gl.ARRAY_BUFFER, S.vbo.terr); gl.bufferData(gl.ARRAY_BUFFER, scene.ground.data, gl.STATIC_DRAW); S.terrKey = scene.ground; S.terrVerts = scene.ground.verts;
  closeViewGLStats.reliefBuilds = (closeViewGLStats.reliefBuilds || 0) + 1; closeViewGLStats.reliefVerts = S.terrVerts; return true;
}
// ---------------------------------------------------------------------------------------------- one frame
// F: the frame's numbers, filled by close-view.ts (a preallocated object). ground: the ground canvas (what lies on the floor
// above F.atlasY, the billboards' atlas below). Draws into the GL canvas; the caller copies it to the screen.
export const GLF = { devW: 1, devH: 1, w: 1, h: 1, cx: 0, cy: 0, fx: 1, fy: 0, rx: 0, ry: 1, hc: 1.6, cosP: 1, sinP: 0, F: 300, ppx: 0, ppy: 0, px: 0, py: 0, fogNear: 3, fogFar: 12, reach: 14,
  fog: new Float32Array(3), haze: new Float32Array(3), fogP: new Float32Array(4), amb: new Float32Array(3), torch: new Float32Array(3), torchP: new Float32Array(4), grade: new Float32Array(4), finish: new Float32Array(4),
  lp: new Float32Array(32), lc: new Float32Array(32), nl: 0, sil: new Float32Array(3), silFoe: new Float32Array(3),
  time: 0, gmapK: 44, gmapX: 0, gmapY: 0, atlasY: 0, groundRows: 0, mip: true, aniso: 4, ceiling: 1, ceilH: 2.4, ceilDetail: 1,
  // outdoors (close-view-outdoor.ts); sunC stays black and outdoor 0 indoors
  sea: new Float32Array(4), // the open sea's swell and reach (close-view-outdoor.ts OUTDOOR.sea; zero: none)
  water: new Float32Array(4), // the waterline the figures near the Wayfarer are cut at (x, y, height, reach squared; 0: none): close-view-player-presentation.ts CLOSE_VIEW_WATER
  outdoor: 0, sun: new Float32Array([0, 0, 1, 0]), sunC: new Float32Array(3), outdoorP: new Float32Array(4), skyZ: new Float32Array(4), skyH: new Float32Array(4), ridge: new Float32Array(4), lm: new Float32Array(24), lmC: new Float32Array(24), outW: new Float32Array(4), outR: new Float32Array(4), outD: new Float32Array(4), outX: new Float32Array(4), outY: new Float32Array(4), mood: new Float32Array(4), moodC: new Float32Array(4), props: 0,
  // the solids drawn in runs (start, count) when a house's roof is left out; nRuns 0: the whole buffer in one call
  runs: new Int32Array(2 * 16), nRuns: 0, relief: 0,
  // roofs part way through their fade (OUTDOOR.buildings.fade): start, count, opacity; each drawn screen-door dithered
  fades: new Float32Array(3 * 16), nFades: 0,
  // the occluder window (CLOSE_VIEW.camera.occlude): its cone (see OCC_GLSL), and whether this frame's probe found solids or
  // terrain inside it (only then are the cutting programs used); edge: the open ground's haze past the section's edge
  occA: new Float32Array(4), occB: new Float32Array(4), occC: new Float32Array(4), occD: new Float32Array(4), occSolid: 0, occTerrain: 0, edge: 0,
  // the orbit's cutout (close-view.ts wallCutout; WALL_CUT_GLSL): zero, nothing is cut
  cut: new Float32Array(4), cutB: new Float32Array(4), cutC: new Float32Array(4), cutNear: 0,
  cutZ: new Float32Array(4), // the eye's height, the body's and the margin: a level floor or ceiling is cut only between them (2026-11-19)
  // the sight field (close-view.ts visSeen, 2026-11-18): 1 indoors with it, so the props leave out what stands on a tile out of sight
  sight: 0,
  // the props' vertex range in the solids buffer (close-view-outdoor.ts propsAt..housesAt outdoors; the whole buffer indoors): drawn
  // after the silhouette pass so a creature never shows through one (Tim, 2026-11-19). Empty (propB <= propA): nothing deferred.
  propA: 0, propB: 0,
  // the model buffer's vertex runs (start, count) that take the silhouette pass (close-view.ts buildActorModels); nSil -1: the whole buffer
  silRuns: new Int32Array(2 * 16), nSil: -1, silFoes: 0, // silFoes: how many of those are creatures (the props wait only for a creature's silhouette)
  // towering structures (close-view-outdoor.ts outdoorTowerAir): the air below and above the eye and its colour; the cloud deck
  // (height, radius, alpha, drift), its noise (cover, softness, scale, edge) and its lit and shaded colours. Zero: none.
  tower: new Float32Array(4), towerR: new Float32Array(4), towerC: new Float32Array(3), keep: new Float32Array(4) /* CANOPY_BANDS: the place never faded */, deck: new Float32Array(4), deckP: new Float32Array(4), deckC: new Float32Array(3), deckS: new Float32Array(3),
  sway: new Float32Array(4), canopyFx: new Float32Array(4) }; // great trees, round 6 (close-view-outdoor.ts greatTreeAir): the leaves' sway, the dapple and the shade under a deck
export function drawSceneGL(ground, U, models = null, hero = null, beasts = null, fire = null) {
  const gl = S.gl; if (!closeViewGLFrameReady()) return false; const F = GLF; let calls = 0;
  try {
  const c = S.canvas; if (c.width !== F.devW || c.height !== F.devH) { c.width = F.devW; c.height = F.devH; }
  gl.viewport(0, 0, F.devW, F.devH);
  // what lies on the floor (and the billboards' atlas below it): copied up once a frame
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, S.tex.ground); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  // Frame cost (2026-12-11): only the rows that can differ from the texture go up. F.groundRows (close-view.ts glScene) is the
  // ground plus the atlas rows this frame's cards use; packBillboards clears the whole atlas first, so every row past it is
  // transparent in the canvas, and the texture's rows past the last frame's extent (S.groundHi) are transparent too. Uploading
  // [0, max(this frame's rows, last frame's)) therefore leaves the texture identical to a whole-canvas upload. 0: the whole canvas.
  const want = F.groundRows > 0 ? Math.min(ground.height, Math.ceil(F.groundRows)) : ground.height; F.groundRows = 0;
  if (S.groundW !== ground.width || S.groundH !== ground.height) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, ground); S.groundW = ground.width; S.groundH = ground.height;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, F.mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); if (S.aniso) gl.texParameterf(gl.TEXTURE_2D, S.aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(F.aniso, gl.getParameter(S.aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT) || 1));
    closeViewGLStats.uploadRows = ground.height; }
  else { const rows = Math.max(want, Math.min(ground.height, S.groundHi));
    if (rows >= ground.height || S.groundRect === false) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, ground);
    else { try { gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, ground.width, rows, gl.RGBA, gl.UNSIGNED_BYTE, ground); } catch { S.groundRect = false; gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, ground); } } // a browser without WebGL2's sub-rectangle upload: the whole canvas, as before
    closeViewGLStats.uploadRows = S.groundRect === false ? ground.height : rows; }
  S.groundHi = want; closeViewGLStats.groundRows = want;
  if (F.mip) gl.generateMipmap(gl.TEXTURE_2D); closeViewGLStats.uploads++;
  const cam = (P) => { gl.uniform2f(P.U.u_cam, F.cx, F.cy); gl.uniform2f(P.U.u_fwd, F.fx, F.fy); gl.uniform2f(P.U.u_right, F.rx, F.ry); gl.uniform1f(P.U.u_hc, F.hc); gl.uniform1f(P.U.u_cosP, F.cosP); gl.uniform1f(P.U.u_sinP, F.sinP); gl.uniform1f(P.U.u_F, F.F); gl.uniform2f(P.U.u_pp, F.ppx, F.ppy); gl.uniform2f(P.U.u_size, F.w, F.h); };
  const light = (P) => { const u = P.U; gl.uniform2f(u.u_player, F.px, F.py); gl.uniform3f(u.u_eye, F.cx, F.cy, F.hc); gl.uniform1f(u.u_time, F.time); gl.uniform2f(u.u_dev, F.devW, F.devH);
    gl.uniform3fv(u.u_amb, F.amb); gl.uniform3fv(u.u_torch, F.torch); gl.uniform4fv(u.u_torchP, F.torchP); gl.uniform4fv(u.u_lp, F.lp); gl.uniform4fv(u.u_lc, F.lc); gl.uniform1i(u.u_nl, F.nl);
    gl.uniform4fv(u.u_fogP, F.fogP); gl.uniform3fv(u.u_fog, F.fog); gl.uniform3fv(u.u_haze, F.haze); gl.uniform4fv(u.u_grade, F.grade); gl.uniform4fv(u.u_finish, F.finish);
    if (u.u_water) gl.uniform4fv(u.u_water, F.water); gl.uniform4fv(u.u_sun, F.sun); gl.uniform3fv(u.u_sunC, F.sunC); gl.uniform4fv(u.u_tower, F.tower); gl.uniform4fv(u.u_towerR, F.towerR); if (u.u_keep) gl.uniform4fv(u.u_keep, F.keep); gl.uniform3fv(u.u_towerC, F.towerC);
    if (u.u_sway) gl.uniform4fv(u.u_sway, F.sway); if (u.u_canopyFx) gl.uniform4fv(u.u_canopyFx, F.canopyFx); }; // great trees, round 6
  const cutU = (P) => { if (P.U.u_cut) gl.uniform4fv(P.U.u_cut, F.cut); if (P.U.u_cutB) gl.uniform4fv(P.U.u_cutB, F.cutB); if (P.U.u_cutC) gl.uniform4fv(P.U.u_cutC, F.cutC); if (P.U.u_cutNear) gl.uniform1f(P.U.u_cutNear, F.cutNear); if (P.U.u_cutZ) gl.uniform4fv(P.U.u_cutZ, F.cutZ); }; // the orbit's cutout
  gl.clearColor(F.fog[0], F.fog[1], F.fog[2], 1); gl.clearDepth(1); gl.disable(gl.SCISSOR_TEST); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  // 1. walls, trim, arches and props: the static buffer, opaque, with depth (first, so the environment is never shaded where a wall stands)
  gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, S.tex.mask); gl.activeTexture(gl.TEXTURE0);
  if (S.staticVerts > 0) { const Z = S.wallZ; gl.useProgram(Z.p); cam(Z); gl.uniform1i(Z.U.u_mask, 1); gl.uniform2i(Z.U.u_mapSize, S.maskW, S.maskH); gl.uniform1f(Z.U.u_reach, F.reach); U.arch(gl, Z.U); cutU(Z);
    gl.colorMask(false, false, false, false); gl.bindVertexArray(S.vao.wallZ); gl.drawArrays(gl.TRIANGLES, 0, S.staticVerts); calls++; gl.colorMask(true, true, true, true); // depth only
    gl.depthFunc(gl.EQUAL); gl.depthMask(false);
    gl.useProgram(S.wall.p); cam(S.wall); light(S.wall); U.wall(gl, S.wall.U, F);
    U.env(gl,S.wall.U,F,S.lavaTiles); gl.uniform1i(S.wall.U.u_ground,0); gl.uniform4f(S.wall.U.u_gmap,F.gmapK,F.gmapX,F.gmapY,F.atlasY); gl.uniform2f(S.wall.U.u_tex,ground.width,ground.height); gl.uniform1i(S.wall.U.u_grit, 2); gl.uniform1i(S.wall.U.u_mask, 1); gl.uniform2i(S.wall.U.u_mapSize, S.maskW, S.maskH); gl.uniform1f(S.wall.U.u_reach, F.reach);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, S.tex.grit); gl.activeTexture(gl.TEXTURE0);
    gl.bindVertexArray(S.vao.wall); gl.drawArrays(gl.TRIANGLES, 0, S.staticVerts); calls++; gl.depthFunc(gl.LEQUAL); }
  // 1b. outdoors: the outcrops and trees, one static buffer, opaque, with depth
  const outdoor = F.outdoor > 0 && !!S.prop && S.outdoorKey !== null;
  const outdoorU = (P) => { const u = P.U; gl.uniform1i(u.u_ground, 0); gl.uniform1i(u.u_mask, 1); gl.uniform4f(u.u_gmap, F.gmapK, F.gmapX, F.gmapY, F.atlasY); gl.uniform2f(u.u_tex, ground.width, ground.height); gl.uniform2i(u.u_mapSize, S.maskW, S.maskH);
    gl.uniform4f(u.u_outdoor, outdoor ? 1 : 0, F.outdoorP[1], F.outdoorP[2], F.outdoorP[3]); gl.uniform4fv(u.u_skyZ, F.skyZ); gl.uniform4fv(u.u_skyH, F.skyH); gl.uniform4fv(u.u_ridge, F.ridge); if (u.u_lm) { gl.uniform4fv(u.u_lm, F.lm); gl.uniform4fv(u.u_lmC, F.lmC); } gl.uniform4fv(u.u_outW, F.outW); gl.uniform4fv(u.u_outR, F.outR); gl.uniform4fv(u.u_outD, F.outD); gl.uniform4fv(u.u_outX, F.outX); gl.uniform4fv(u.u_outY, F.outY); if (u.u_sea) gl.uniform4fv(u.u_sea, F.sea); gl.uniform4fv(u.u_mood, F.mood); gl.uniform4fv(u.u_moodC, F.moodC); gl.uniform1f(u.u_edge, outdoor ? F.edge : 0);
    gl.uniform1i(u.u_terrainTex, outdoor ? 3 : 0); if (outdoor) { gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, S.tex.terrain); gl.activeTexture(gl.TEXTURE0); } };
  // 1a. outdoors: the heightfield (its tops shaded as the open ground, its cliffs and pits), opaque, with depth
  const sightU = (P) => { const u = P.U; if (u.u_sight) gl.uniform1f(u.u_sight, !outdoor && F.sight > 0 ? 1 : 0); if (u.u_mask) gl.uniform1i(u.u_mask, 1); if (u.u_mapSize) gl.uniform2i(u.u_mapSize, S.maskW, S.maskH); }; // the sight field (2026-11-18)
  const occU = (P) => { gl.uniform4fv(P.U.u_occA, F.occA); gl.uniform4fv(P.U.u_occB, F.occB); gl.uniform4fv(P.U.u_occC, F.occC); if (P.U.u_occD) gl.uniform4fv(P.U.u_occD, F.occD); };
  if (outdoor && F.relief > 0 && S.terr && S.terrVerts > 0) { const T = F.occTerrain > 0 && S.terrOcc ? S.terrOcc : S.terr; gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.useProgram(T.p); cam(T); light(T); outdoorU(T); if (T !== S.terr) occU(T);
    gl.bindVertexArray(T === S.terr ? S.vao.terr : S.vao.terrOcc); gl.drawArrays(gl.TRIANGLES, 0, S.terrVerts); calls++; }
  // the props (GLF.propA..propB) wait until after the silhouette pass (Tim, 2026-11-19: no creature seen through a crate); not
  // while the eye is under the floor (its underside hides all drawn after it)
  const solids = (outdoor || (F.props > 0 && !!S.prop && S.outdoorKey !== null)) && S.outdoorVerts > 0, Pp = solids ? (F.occSolid > 0 && S.propOcc ? S.propOcc : S.prop) : null;
  // only when some creature takes the silhouette pass this frame (else the props keep their place and their one call; the
  // Wayfarer's own silhouette then still shows through them, as before)
  let silAny = GLB.nBoard > 0 && GLB.nSilCard > 0 || (!!models?.length && F.nSil !== 0 && F.silFoes > 0); if (!silAny && beasts?.count && S.beast) for (let i = 0; i < beasts.count; i++) if (beasts.items[i].noSil === false) { silAny = true; break; }
  const under = F.cutB[0] > 0.5 && F.cutB[3] > 0.5 && !!S.under && !!S.vao.under, pa = Math.max(0, F.propA | 0), pb = Math.min(S.outdoorVerts, F.propB | 0), defer = solids && silAny && !under && pb > pa;
  const span = (a, c, only) => { const e = a + c; if (c <= 0) return; // only: the props' share of [a, a + c); else the rest of it
    if (only) { const s0 = Math.max(a, pa), s1 = Math.min(e, pb); if (s1 > s0) { gl.drawArrays(gl.TRIANGLES, s0, s1 - s0); calls++; } return; }
    if (!defer || e <= pa || a >= pb) { gl.drawArrays(gl.TRIANGLES, a, c); calls++; return; }
    if (pa > a) { gl.drawArrays(gl.TRIANGLES, a, pa - a); calls++; } if (e > pb) { gl.drawArrays(gl.TRIANGLES, pb, e - pb); calls++; } };
  const solidRuns = (only) => { if (F.nRuns > 0) { for (let i = 0; i < F.nRuns; i++) { const a = F.runs[i * 2]; span(a, Math.min(F.runs[i * 2 + 1], S.outdoorVerts - a), only); } } else span(0, S.outdoorVerts, only); };
  if (solids) { gl.depthFunc(gl.LEQUAL); gl.depthMask(true); /* the walls' colour pass leaves depth writes off */ gl.useProgram(Pp.p); cam(Pp); light(Pp); sightU(Pp); if (Pp !== S.prop) occU(Pp); gl.bindVertexArray(Pp === S.prop ? S.vao.prop : S.vao.propOcc);
    if (F.nRuns > 0) { solidRuns(false); // a roof left out: the rest in runs
      if (F.nFades > 0 && S.propCut) { const P = S.propCut; gl.useProgram(P.p); cam(P); light(P); gl.bindVertexArray(S.vao.propCut); // a roof fading: dithered by its opacity (without the program, left out)
        for (let i = 0; i < F.nFades; i++) { const a = F.fades[i * 3], c = Math.min(F.fades[i * 3 + 1], S.outdoorVerts - a); if (c > 0) { gl.uniform1f(P.U.u_cut, F.fades[i * 3 + 2]); gl.drawArrays(gl.TRIANGLES, a, c); calls++; } } } }
    else solidRuns(false); }
  // 2. the environment: floor, ceiling, pits, lava; a full-screen triangle at the far plane, depth-tested and not written, so
  // the early depth test leaves every pixel a wall covers unshaded
  gl.depthMask(false); gl.useProgram(S.env.p); gl.uniform1f(S.env.U.u_terrain,F.terrain?1:0); cam(S.env); light(S.env); U.env(gl, S.env.U, F, S.lavaTiles);
  gl.uniform1i(S.env.U.u_ground, 0); gl.uniform1i(S.env.U.u_mask, 1); gl.uniform4f(S.env.U.u_gmap, F.gmapK, F.gmapX, F.gmapY, F.atlasY); gl.uniform2f(S.env.U.u_tex, ground.width, ground.height); gl.uniform2i(S.env.U.u_mapSize, S.maskW, S.maskH);
  outdoorU(S.env); cutU(S.env);
  gl.bindVertexArray(S.vao.env); gl.drawArrays(gl.TRIANGLES, 0, 3); calls++;
  if (F.cutB[0] > 0.5 && F.cutB[3] > 0.5 && S.under && S.vao.under) { gl.useProgram(S.under.p); cutU(S.under); gl.depthFunc(gl.ALWAYS); gl.depthMask(true); gl.colorMask(false, false, false, false); gl.bindVertexArray(S.vao.under); gl.drawArrays(gl.TRIANGLES, 0, 3); calls++; gl.colorMask(true, true, true, true); gl.depthMask(false); gl.depthFunc(gl.LEQUAL); } // the eye under the floor: its underside hides all after it but the ellipse
  // 3. the floor's decals and the props drawn as cards (shadows, rings, cobwebs, chains, spikes, bones): blended, depth-tested, not written
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
  const decalU = () => { cam(S.decal); U.decal(gl, S.decal.U); gl.uniform1i(S.decal.U.u_mask, 1); gl.uniform2i(S.decal.U.u_mapSize, S.maskW, S.maskH); gl.uniform1f(S.decal.U.u_time, F.time); gl.uniform3fv(S.decal.U.u_fog, F.fog); gl.uniform4fv(S.decal.U.u_fogP, F.fogP); };
  if (GLB.nDecal > 0) { gl.useProgram(S.decal.p); decalU(); gl.bindBuffer(gl.ARRAY_BUFFER, S.vbo.decal); gl.bufferData(gl.ARRAY_BUFFER, GLB.decal.subarray(0, GLB.nDecal * DECAL_FLOATS), gl.DYNAMIC_DRAW); gl.bindVertexArray(S.vao.decal);
    if (GLB.nGlowStart > 0) { gl.drawArrays(gl.TRIANGLES, 0, GLB.nGlowStart); calls++; } }
  // Compare silhouettes against wall depth before the opaque models write actor depth.
  const model = S.model, hasModels = !!models?.length, hasHero = uploadHeroFrame(gl,S.hero,hero);
  if (hero && !hasHero) return false;
  const useBoards = () => { gl.useProgram(S.board.p); gl.bindVertexArray(S.vao.board); };
  if (GLB.nBoard > 0) { useBoards(); cam(S.board); gl.uniform1i(S.board.U.u_ground, 0); gl.uniform2f(S.board.U.u_dev, F.devW, F.devH); gl.uniform4fv(S.board.U.u_grade, F.grade); gl.uniform4fv(S.board.U.u_finish, F.finish); gl.uniform3fv(S.board.U.u_fog, F.fog); gl.uniform4fv(S.board.U.u_fogP, F.fogP); gl.uniform3fv(S.board.U.u_sil, F.sil); gl.uniform3fv(S.board.U.u_silFoe, F.silFoe);
    gl.bindBuffer(gl.ARRAY_BUFFER, S.vbo.board); gl.bufferData(gl.ARRAY_BUFFER, GLB.board.subarray(0, GLB.nBoard * BOARD_FLOATS), gl.DYNAMIC_DRAW);
    gl.depthFunc(gl.GREATER); gl.uniform1f(S.board.U.u_pass, 1); gl.drawArrays(gl.TRIANGLES, 0, GLB.nBoard); calls++;
    gl.depthFunc(gl.LEQUAL); }
  if (hasModels) {
    gl.useProgram(model.p); cam(model); light(model); gl.uniform3fv(model.U.u_sil, F.sil); if (model.U.u_vein) gl.uniform4fv(model.U.u_vein, SKY_HAMMER_VEIN_UNIFORM);
    gl.bindVertexArray(S.vao.model); gl.bindBuffer(gl.ARRAY_BUFFER, S.vbo.model);
    gl.bufferData(gl.ARRAY_BUFFER, models, gl.DYNAMIC_DRAW);
    const vertices = models.length / MODEL_FLOATS;
    gl.depthFunc(gl.GREATER); gl.uniform1f(model.U.u_pass, 1);
    if (F.nSil < 0) { gl.drawArrays(gl.TRIANGLES, 0, vertices); calls++; } // no runs listed: the whole buffer (as before)
    else for (let i = 0; i < F.nSil; i++) { const a = F.silRuns[i * 2], c = Math.min(F.silRuns[i * 2 + 1], vertices - a); if (c > 0) { gl.drawArrays(gl.TRIANGLES, a, c); calls++; } } // only the listed bodies
  }
  const hasBeasts = !!(beasts?.count && S.beast);
  if(hasBeasts) { gl.depthFunc(gl.GREATER); calls += drawBeastsGL(gl,S.beast,beasts,1,cam,light,F.sil); }
  // the deferred props, opaque, writing depth: they cover any creature silhouette behind them (and the bodies drawn next test against them)
  if (defer) { gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND); gl.useProgram(Pp.p); gl.bindVertexArray(Pp === S.prop ? S.vao.prop : S.vao.propOcc); solidRuns(true); gl.depthMask(false); gl.enable(gl.BLEND); }
  if (GLB.nHint > 0) useBoards(); // (nHint > 0: the cards were uploaded this frame)
  if (GLB.nHint > 0) { gl.depthFunc(gl.ALWAYS); gl.uniform1f(S.board.U.u_pass, 2); gl.drawArrays(gl.TRIANGLES, 0, GLB.nBoard); calls++; gl.depthFunc(gl.LEQUAL); } // far creatures out of sight: the hint, wherever they stand, over walls and props (the bodies drawn after still cover it)
  if(hasHero) { gl.depthFunc(gl.GREATER); drawHeroGL(gl,S.hero,hero,1,cam,light,F.sil); calls++; } // the Wayfarer's own silhouette: through props too
  if(hasModels || hasHero || hasBeasts) {
    gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND);
    if(hasModels) { gl.useProgram(model.p); gl.bindVertexArray(S.vao.model); gl.uniform1f(model.U.u_pass, 0); gl.drawArrays(gl.TRIANGLES, 0, models.length/MODEL_FLOATS); calls++; }
    if(hasHero) calls += drawHeroGL(gl,S.hero,hero,0,cam,light,F.sil);
    if(hasBeasts) calls += drawBeastsGL(gl,S.beast,beasts,0,cam,light,F.sil);
    gl.depthMask(false); gl.enable(gl.BLEND);
  }
  if (GLB.nBoard > 0) { useBoards(); gl.uniform1f(S.board.U.u_pass, 0); gl.drawArrays(gl.TRIANGLES, 0, GLB.nBoard); calls++; }
  // 4a. Fire Lord's flame clones (fire-clone-hero.ts): translucent over all drawn so far, each a depth pass then its blended flame
  if (fire?.n && S.fire && S.hero) { const c = drawFireClonesGL(gl, S.fire, S.hero, fire, cam, light); calls += c; closeViewGLStats.fireCloneDraws = c; gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.depthFunc(gl.LEQUAL); } else closeViewGLStats.fireCloneDraws = 0;
  // 4b. a towering top's cloud deck (OUTDOOR.towering.clouds): one quad under the eye, blended over all below it, depth-tested
  // so the roof and all on it stay in front; drawn only while it shows
  if (F.deck[2] > 0 && S.deck && F.deck[0] < F.hc) { const P = S.deck; gl.useProgram(P.p); cam(P); light(P); gl.uniform4fv(P.U.u_deck, F.deck); gl.uniform4fv(P.U.u_deckP, F.deckP); gl.uniform3fv(P.U.u_deckC, F.deckC); gl.uniform3fv(P.U.u_deckS, F.deckS);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.bindVertexArray(S.vao.deck); gl.drawArrays(gl.TRIANGLES, 0, 6); calls++; }
  closeViewGLStats.modelTriangles = (hasModels ? models.length / (3 * MODEL_FLOATS) : 0) + (hasHero ? hero.indexCount/3 : 0);
  closeViewGLStats.heroTriangles = hasHero ? hero.indexCount/3 : 0;
  { let bt = 0; if (hasBeasts) for (let i = 0; i < beasts.count; i++) { const f = beasts.items[i]; bt += (f.cloud ? f.mesh.triangles : f.mesh.coreTriangles); } closeViewGLStats.beastTriangles = bt; closeViewGLStats.beasts = hasBeasts ? beasts.count : 0; closeViewGLStats.modelTriangles += bt; }
  closeViewGLStats.heroUploadBytes = hasHero ? S.hero.uploadBytes : 0;
  // 5. flames, halos, motes and wind-up glows, added in light
  if (GLB.nDecal > GLB.nGlowStart) { gl.useProgram(S.decal.p); decalU(); gl.bindVertexArray(S.vao.decal); gl.blendFunc(gl.ONE, gl.ONE); gl.drawArrays(gl.TRIANGLES, GLB.nGlowStart, GLB.nDecal - GLB.nGlowStart); calls++; }
  gl.bindVertexArray(null); gl.depthMask(true); gl.disable(gl.BLEND);
  // getError is asked on the first GL_ERROR_CHECK.warm frames of a context and then every GL_ERROR_CHECK.every frames. `every`
  // stays 1: the fallback contract (tests/close-view-town-stability.test.ts) fails over on the very frame that errs, so the
  // check is not sampled. isContextLost (no round trip) is asked every frame.
  const check = S.glFrames++ < GL_ERROR_CHECK.warm || S.glFrames % GL_ERROR_CHECK.every === 0;
  const error=check&&typeof gl.getError === "function"?(closeViewGLStats.errorChecks++,gl.getError()):undefined;
  const lost=gl.isContextLost?.();if (lost || (Number.isFinite(error) && error !== gl.NO_ERROR)) {GPU_DIAGNOSTICS.frameFailure=lost?'context-lost':'frame-error';GPU_DIAGNOSTICS.frameDetail=lost?'context-lost':closeViewGLErrorDetail(gl,error);return false;}
  closeViewGLStats.frames++; closeViewGLStats.drawCalls = calls; closeViewGLStats.walls = S.staticVerts / 6; closeViewGLStats.boards = GLB.nBoard / 6; closeViewGLStats.decals = GLB.nDecal / 6; closeViewGLStats.lights = F.nl;
  return true;
  } catch (err) {
    GPU_DIAGNOSTICS.frameFailure='frame-error'; GPU_DIAGNOSTICS.frameDetail=closeViewExceptionDetail(err);
    closeViewGLStats.reason = String(err?.message || err).slice(0, 400);
    return false;
  }
}
