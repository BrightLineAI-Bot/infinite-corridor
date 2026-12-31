import { PRIMARY_SWINGS } from './melee-swing.js?v=r1552-234ec715089e'; // the Charnel Censer's drop timing (censerPose)
import { hypot2, hypot3, hypot4 } from './close-view-mesh.js?v=r1552-234ec715089e'; // Math.hypot without its per-call garbage, bit-identical (phone performance audit, 2026-12-12)
import { sampleMoonbeamPose, applyMoonbeamCut, moonbeamCloseCut, moonbeamTail, MOONBEAM_AIM_HAND, MOONBEAM_STANCE, MOONBEAM_HANDOVER, MOONBEAM_TAIL } from './moonbeam-view.js?v=r1552-234ec715089e';
import { GREATBOW_LOOK, GREATBOW_NOCK_RECIPE } from './greatbow-view.js?v=r1552-234ec715089e';
import { compassPoseAt } from './architects-compass-view.js?v=r1552-234ec715089e'; // the Architect's Compass's key poses (2026-12-12) // the Greatbow's draw (2026-12-09)
// Imported Wayfarer presentation only. No simulation, storage, or import-time I/O.
import { CLOSE_VIEW_PACK_PERCH, CLOSE_VIEW_POWER_SUIT_ARMOR, CLOSE_VIEW_POWER_SUIT_ARMOR_TRIANGLES, CLOSE_VIEW_WAYFARER_KIT, CLOSE_VIEW_WAYFARER_KIT_TRIANGLES, CLOSE_VIEW_SUIT_KIT, CLOSE_VIEW_SUIT_KIT_TRIANGLES, CLOSE_VIEW_CRYSTAL_KIT, CLOSE_VIEW_CRYSTAL_KIT_TRIANGLES, CLOSE_VIEW_WRAITH_KIT, CLOSE_VIEW_WRAITH_KIT_TRIANGLES, CLOSE_VIEW_WRAITH_ARMOR, CLOSE_VIEW_ASCETIC_KIT, CLOSE_VIEW_ASCETIC_KIT_TRIANGLES, CLOSE_VIEW_ASCETIC_KIT_F, CLOSE_VIEW_ASCETIC_KIT_F_TRIANGLES, CLOSE_VIEW_CALLOW_KIT, CLOSE_VIEW_CALLOW_KIT_TRIANGLES, CLOSE_VIEW_LIKENESS_KIT, CLOSE_VIEW_MANTLE_KIT, CLOSE_VIEW_MANTLE_KIT_TRIANGLES } from './close-view-player-forms.js?v=r1552-234ec715089e';
import { HEAD_PIECE_KITS, CLOSE_VIEW_ANTLER_HEAD, CLOSE_VIEW_BLOOM_HEAD } from './head-pieces.js?v=r1552-234ec715089e'; // the crafted head pieces (2026-12-27)
import { RELIC_KITS, RELIC_KIT_LISTS, RELIC_HOODED_KITS, RELIC_COAT_KITS, RELIC_KIT_PARTS } from './relic-armor-kits.js?v=r1552-234ec715089e'; // the relic armour's kits (2026-12-24)
const HEAD_PIECE_HEADS = new Set(['crystalMask', ...Object.keys(HEAD_PIECE_KITS)]); // the head pieces worn in place of her head or the suit's helmet (suit-looks.ts)
const KIT_BUFFER_TRIANGLES = Math.max(...Object.values(RELIC_KITS).map((k) => k.triangles), CLOSE_VIEW_WAYFARER_KIT_TRIANGLES, CLOSE_VIEW_SUIT_KIT_TRIANGLES, CLOSE_VIEW_CRYSTAL_KIT_TRIANGLES, CLOSE_VIEW_WRAITH_KIT_TRIANGLES, CLOSE_VIEW_ASCETIC_KIT_TRIANGLES, CLOSE_VIEW_ASCETIC_KIT_F_TRIANGLES, CLOSE_VIEW_CALLOW_KIT_TRIANGLES, CLOSE_VIEW_MANTLE_KIT_TRIANGLES);
// Body skins (cosmetics.ts bodyLook, cosmetics step 4): the kit a skin draws in place of the standard one (input.bodyKit names it).
// Never on the suit, which keeps its own helmet and pack; the shader's body look (input.bodyShade, frame.bodyShade) is off there too.
// `hood`: the kits whose hood covers the head, so her braid is tucked away under it (not drawn: its triangles are the last of
// her index buffer, so the draw stops short of them; cosmetics step 5).
// asceticBare / asceticFBare: the Ascetic's body and rags without the mask, band and rays (every Head piece), for the Skull Clamp worn
// with the Headdress (Tim, 2026-12-19: "rather than showing the ascetic's headdress... it'll have the skull clamp on its head").
export const CLOSE_VIEW_ASCETIC_BARE_KIT = CLOSE_VIEW_ASCETIC_BODY_KIT, CLOSE_VIEW_ASCETIC_BARE_KIT_F = CLOSE_VIEW_ASCETIC_BODY_KIT_F; // close-view-player-forms.ts: the kits without the mask group
export const HERO_BODY_KITS = Object.freeze({ crystal: CLOSE_VIEW_CRYSTAL_KIT, wraith: CLOSE_VIEW_WRAITH_KIT, ascetic: CLOSE_VIEW_ASCETIC_KIT, asceticF: CLOSE_VIEW_ASCETIC_KIT_F, asceticBare: CLOSE_VIEW_ASCETIC_BARE_KIT, asceticFBare: CLOSE_VIEW_ASCETIC_BARE_KIT_F, callow: CLOSE_VIEW_CALLOW_KIT, likeness: CLOSE_VIEW_LIKENESS_KIT, mantle: CLOSE_VIEW_MANTLE_KIT, ...RELIC_KIT_LISTS }); // ascetic: the Ascetic's Headdress (his; asceticF hers, with the chest wrap); callow: Callow's suit (its own faceted mask)
export const HERO_HOODED_KITS = Object.freeze(new Set(['wraith', ...RELIC_HOODED_KITS])); // relic: the Spider Silk Cloak's hood
import { CLOSE_VIEW_SHADOW_FORMS } from './close-view-shadow-forms.js?v=r1552-234ec715089e';
import { CLOSE_VIEW_ASCETIC_BODY_KIT, CLOSE_VIEW_ASCETIC_BODY_KIT_F, CLOSE_VIEW_HEAD_KITS, HEAD_OVERLAY_TRIANGLES, CLOSE_VIEW_SUIT_PACK_KIT, CLOSE_VIEW_SUIT_HELMET } from './close-view-player-forms.js?v=r1552-234ec715089e'; // the head overlays and the suit's pack (suit-looks.ts, 2026-12-24)
import { CLOSE_VIEW_CRYSTAL_MASK_HEAD } from './crystal-mask-model.js?v=r1552-234ec715089e';
import { BOSS_HELMET_HEAD_KITS, BOSS_HELMET_HEAD_PARTS, isBossHelmetKit } from './boss-helmet-kits.js?v=r1552-234ec715089e'; // the boss helmets' heads (2026-12-27)
import { CLOSE_VIEW_CLAMP_HEAD, CLAMP_HEAD_TRIANGLES, CLAMP_EYE_PART, CLAMP_GLASS_PART } from './skull-clamp-model.js?v=r1552-234ec715089e'; // the Skull Clamp's head (2026-12-19)
import { CLOSE_VIEW_HERO_WEAPON_FORM } from './close-view-models.js?v=r1552-234ec715089e'; // the Carbine's stock, for its shouldered hold
import { sampleSweepPose } from './great-sweep.js?v=r1552-234ec715089e'; // the Great Sweep's 360° swing clock (2026-11-14)
import { TOOL_ACTION_TIMING, sampleToolActionMotion, toolUsePoseTime, primaryVisualStage, cleaverCarryFrame, sampleCycloneMotion } from './action-motion.js?v=r1552-234ec715089e';
import { CARBINE_HOLD, sampleWhipThrow, CLOSE_VIEW_WHIP_THROWS, CLOSE_VIEW_RIFLE_GRIP, closeViewHeldHand, closeViewHeldScale, cleaverHandRoles, cleaverCutMotion, sampleMeleeActionPose, CLOSE_VIEW_CLEAVER_SLASHES, CLOSE_VIEW_CLEAVER_SLASH_TIMING, sampleCleaverSlash, CLOSE_VIEW_SWING_SLASHES, sampleSwingSlash, CLOSE_VIEW_DAGGER_CUTS, cleaverSlashBlade, cleaverSlashAngle, CLOSE_VIEW_GREAT_SWEEP, sampleGreatSweep, greatSweepBlade, sampleDrinkPose, sampleShovelDigPose, stonePlaceWeight, cacheReachWeight, chestOpenWeight, FALL_POSE, sampleFallPose, CLOSE_VIEW_WATER } from './close-view-player-presentation.js?v=r1552-234ec715089e';
import { sampleNunchakuStrike } from './close-view-player-presentation.js?v=r1552-234ec715089e'; // the Nunchaku's strike (nunchakuStrikePose)
export const HERO_BODY_TRIANGLES = 3328;
export const HERO_PROPORTIONS = Object.freeze({width:.80,depth:.82,hands:.62});
// The female Wayfarer (Tim, 2026-11-25): the same rig, clips, textures, palette and gear sockets, sculpted once per pose
// state in fitted bind space (fitProportions, never per frame): narrower shoulders, waist and limbs, a slightly smaller
// head and a bust (HERO_FEMALE.sculpt.bust); the small back bun of the source hair is left out and a long white braid hangs down the back
// (HERO_BRAID). The male body is the asset as converted and is not touched by any of this.
export const HERO_BODIES = Object.freeze(['male', 'female']);
export const HERO_FEMALE = Object.freeze({
  proportions: Object.freeze({ width: .80, depth: .80, hands: .56, head: .365 }),
  // Fitted bind space (T-pose, +Y up, +Z forward, metres-ish). Torso x is scaled by a height profile inside `core`;
  // past it (the arms) the same inward shift applies rigidly. Limbs thin radially about their own axes.
  sculpt: Object.freeze({ core: .26, shoulderY: 1.62, shoulder: .84, hipY: 1.08, hip: .93, waistY: 1.31, waistSigma: .12, pinch: .12,
    limb: .80, armY: 1.863, armZ: -.03, wristX: .90, legX: .16, legZ: -.02, ankleY: .24, legTop: 1.0,
    // Her legs (Tim, 2026-11-26: "more shapely and naturally filled out", a slight gap between the thighs, not a wide one):
    // about each leg's own axis the calf keeps `calf` of the male girth, rising past the knee (`kneeY` to `thighY`) to `thigh`
    // (about his; 1.12 in release 1075, a little slimmer since Tim's 2026-11-26 follow-up; full girth only from `thighY`, .82
    // until Tim's 2026-11-27 markup asked for thighs tapering a little more toward the knee); a gentle hip curve swells the
    // outside of the hip and upper thigh (`hips`, outward only; a little wider and smoother with the slimmer waist).
    thigh: 1.05, calf: .86, kneeY: .56, thighY: .92, hips: Object.freeze({ y: .98, sigma: .14, out: .03, edge: .06 }),
    // Her buttocks (Tim, 2026-11-26/27: clearly rounder and noticeable from the side and the back, shapely and smooth, never
    // angular; not exaggerated; tasteful, she's an armoured adventurer; his traced side profile: one long convex arc from just
    // under the belt, fullest about a third of the way down, sweeping in to the fold): behind fitted z `z` (easing in over
    // `back`) the back of the hips swells back by `depth`, a dome exp(-|t|^power) fullest at `y`, its long upper side (`up`)
    // starting right under the belt (the belt moves with it) and its rounder underside (`down`; short and firm, so the fullest
    // point sits a little high and reads perky, Tim 2026-11-27) curving into a soft fold. Across
    // x it is fullest about each cheek (`x`, `sx`): only a little less on the centre line (a subtle cleft) and easing toward the
    // outer hip. On the refined mesh (HERO_FEMALE.refine) the swell is sampled finely enough to read round.
    glutes: Object.freeze({ y: .995, up: .12, down: .095, x: .07, sx: .17, z: -.08, back: .08, depth: .056, power: 3 }),
    // A slimmer waist front to back (Tim, 2026-11-26), with a straight back: the source back bulges about 5 cm behind the
    // line from the shoulder blades to the hips at the waist; `back` takes out just that, so the back reads straight (within
    // about 8 mm) down to the top of the buttocks, and `front` draws the belly in. About `y` (`sigma`) the back moves forward by
    // `back` behind `backZ` (across x by `backSx`) and the belly moves back by `front` ahead of `frontZ` (across x by
    // `frontSx`), each easing in over `ease`. A shift, not a squash: the belt and pouches over the waist move with the body.
    // Fitted y .91-1.57 only, so the bust, the backside and the thigh plates are left as they are.
    waistDepth: Object.freeze({ y: 1.24, sigma: .11, back: .05, backZ: -.10, backSx: .22, front: .03, frontZ: 0, frontSx: .14, ease: .08 }),
    // The bust (Tim, 2026-11-26: "slightly fuller... easy to tell she's a woman just by looking at her, but not exaggerated";
    // later a small step trimmer, fit rather than busty, and smooth like the buttocks: `depth` .05 -> .045, `down` .05 -> .045,
    // on the refined chest; the chest plates of the kit and the suit take `kit` more depth and `kitDown` more underside so
    // they keep their clearance over the rounder chest):
    // the front of the upper chest swells forward by `depth`, fully from `from` to `to` (fitted y) and across the chest to
    // `x`, easing out over `edge` toward the armpits, with a long gentle upper slope (`up`) and a shorter, rounder underside
    // (`down`); under it the front of the ribs eases back `tuck` (about `tuckY`, `tuckSigma`; across x by `tuckSx`) so the
    // underside reads against the waist. The source chest is low-poly (front vertices only on the centre line and near
    // x .18-.20), so the swell is flat across them; HERO_FEMALE.refine adds the vertices between that let it read round.
    bust: Object.freeze({ from: 1.70, to: 1.81, up: .07, down: .045, x: .17, edge: .12, depth: .040, front: .06, tuckY: 1.63, tuckSigma: .05, tuckSx: .16, tuck: .02, kit: .012, kitDown: .02 }) }),
  // Her buttocks and bust get more geometry (Tim, 2026-11-26: round and smooth, not angular), once when her asset is derived: each pass
  // splits the body triangles whose centroid (fitted bind) lies in one of its boxes (behind fitted z `back`, or ahead of `front`)
  // 1->4 at the edge midpoints, and their neighbours 1->2 or 1->3 so there are no cracks or T-junctions (the second pass only
  // within triangles the first split); then `smooth` Laplacian passes (weight `lambda`) round the vertices of the refined
  // buttocks patch and the ring around it, so it blends into the hips and thighs (the inner thighs, |x| < `ring.x` below
  // `ring.y`, held, so the gap stays open). The buttocks get two passes, the bust (Tim: the same treatment)
  // one, unsmoothed so the chest kit keeps its fit: its new vertices carry the smooth bust swell.
  refine: Object.freeze({ passes: Object.freeze([
    Object.freeze([Object.freeze({ y0: .72, y1: 1.10, x: .22, back: -.08 }), Object.freeze({ y0: 1.62, y1: 1.88, x: .24, front: .08, smooth: false })]),
    Object.freeze([Object.freeze({ y0: .90, y1: .98, x: .12, back: -.20 })])]), smooth: 2, lambda: .5, ring: Object.freeze({ x: .08, y: 1.0 }) }),
});
export const heroBodyProportions = (body) => body === 'female' ? HERO_FEMALE.proportions : HERO_PROPORTIONS;
const gauss = (t) => Math.exp(-t * t);
// One point of fitted bind space through the female sculpt. Pure; used for joints, skin, rigid parts and overlays alike.
export function sculptHeroPoint(S, x, y, z, out) {
  const ax = Math.abs(x), sg = x < 0 ? -1 : 1;
  let s = y >= S.shoulderY ? S.shoulder : y <= S.hipY ? S.hip : S.hip + (S.shoulder - S.hip) * smoothstep((y - S.hipY) / (S.shoulderY - S.hipY));
  s *= 1 - S.pinch * gauss((y - S.waistY) / S.waistSigma);
  let nx = ax <= S.core ? ax * s : S.core * s + (ax - S.core), ny = y, nz = z;
  if (y > 1.55 && ax > S.core) { // the arm (T-pose): thinner about its axis, the hand left to HERO proportions
    const k = smoothstep((ax - S.core) / .06) * (1 - smoothstep((ax - S.wristX + .06) / .06)), f = 1 - (1 - S.limb) * k;
    ny = S.armY + (y - S.armY) * f; nz = S.armZ + (z - S.armZ) * f;
  } else if (y < S.legTop) { // the leg: a slim calf and a fuller thigh about its own (narrowed) axis; boots and hip join unchanged
    const girth = S.calf + (S.thigh - S.calf) * smoothstep((y - S.kneeY) / (S.thighY - S.kneeY));
    const k = smoothstep((y - S.ankleY) / .1) * (1 - smoothstep((y - S.legTop + .12) / .12)), f = 1 - (1 - girth) * k, c = S.legX * s;
    nx = c + (nx - c) * f; nz = S.legZ + (z - S.legZ) * f;
  }
  { const H = S.hips, c = S.legX * s; if (y < S.shoulderY && nx > c) nx += H.out * gauss((y - H.y) / H.sigma) * smoothstep((nx - c) / H.edge); } // the hip curve, outside only
  { const G = S.glutes; if (z < G.z && y > G.y - 3 * G.down && y < G.y + 3 * G.up) nz -= G.depth * Math.exp(-Math.pow(Math.abs(y - G.y) / (y < G.y ? G.down : G.up), G.power)) * gauss((nx - G.x) / G.sx) * smoothstep((G.z - z) / G.back); } // the buttocks, behind only
  { const D = S.waistDepth; if (y > D.y - 3 * D.sigma && y < D.y + 3 * D.sigma) { const g = gauss((y - D.y) / D.sigma); // the waist, front to back
    if (z < D.backZ) nz += D.back * g * gauss(nx / D.backSx) * smoothstep((D.backZ - z) / D.ease); else if (z > D.frontZ) nz -= D.front * g * gauss(nx / D.frontSx) * smoothstep((z - D.frontZ) / D.ease); } }
  const B = S.bust;
  if (z > 0 && y > B.from - 3 * B.down && y < B.to + 3 * B.up) nz += B.depth * (1 - smoothstep((nx - B.x) / B.edge)) * (y < B.from ? gauss((y - B.from) / B.down) : y > B.to ? gauss((y - B.to) / B.up) : 1) * smoothstep(z / B.front);
  if (z > 0 && Math.abs(y - B.tuckY) < 3 * B.tuckSigma) nz -= B.tuck * gauss(nx / B.tuckSx) * gauss((y - B.tuckY) / B.tuckSigma) * smoothstep(z / B.front);
  out[0] = sg * nx; out[1] = ny; out[2] = nz; return out;
}
// The point and the normal (by the sculpt's numerical Jacobian, cofactor form) in place.
function sculptVertex(S, p, n, o, scratch) {
  const x = p[o], y = p[o + 1], z = p[o + 2], h = 1e-3, J = scratch;
  sculptHeroPoint(S, x, y, z, J); const px = J[0], py = J[1], pz = J[2];
  for (let a = 0; a < 3; a++) { sculptHeroPoint(S, x + (a === 0 ? h : 0), y + (a === 1 ? h : 0), z + (a === 2 ? h : 0), J); J[3 + a * 3] = (J[0] - px) / h; J[4 + a * 3] = (J[1] - py) / h; J[5 + a * 3] = (J[2] - pz) / h; }
  p[o] = px; p[o + 1] = py; p[o + 2] = pz;
  if (!n) return;
  // columns c0=J[3..5] (d/dx), c1=J[6..8], c2=J[9..11]; normal' = (c1×c2, c2×c0, c0×c1) · n
  const a0 = J[3], a1 = J[4], a2 = J[5], b0 = J[6], b1 = J[7], b2 = J[8], c0 = J[9], c1 = J[10], c2 = J[11], nx = n[o], ny = n[o + 1], nz = n[o + 2];
  const rx = (b1 * c2 - b2 * c1) * nx + (c1 * a2 - c2 * a1) * ny + (a1 * b2 - a2 * b1) * nz;
  const ry = (b2 * c0 - b0 * c2) * nx + (c2 * a0 - c0 * a2) * ny + (a2 * b0 - a0 * b2) * nz;
  const rz = (b0 * c1 - b1 * c0) * nx + (c0 * a1 - c1 * a0) * ny + (a0 * b1 - a1 * b0) * nz, l = hypot3(rx, ry, rz) || 1;
  n[o] = rx / l; n[o + 1] = ry / l; n[o + 2] = rz / l;
}
const TAU = Math.PI * 2, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
// Source arms. Source-left (sign +1, +X) is the displayed anatomical right; source-right the left.
const SOURCE_LEFT_ARM = Object.freeze({ left: true, shoulder: 12, elbow: 11, wrist: 7, grip: 6, free: 22, freeElbow: 21, sign: 1 });
const SOURCE_RIGHT_ARM = Object.freeze({ left: false, shoulder: 22, elbow: 21, wrist: 18, grip: 16, free: 12, freeElbow: 11, sign: -1 });
// Every sword is in the displayed left hand. The Cleaver cuts were authored on source-left;
// CLEAVER_ARM mirrors them (lateral offsets, yaw, roll) onto source-right.
const CLEAVER_ARM = SOURCE_RIGHT_ARM;
const heldArm = profile => closeViewHeldHand(profile) === 'right' ? SOURCE_LEFT_ARM : SOURCE_RIGHT_ARM;
let loaded = null, loading = null, assetStatus = 'not-requested';
// Observation only: reading status never starts or retries asset loading.
export const closeViewHeroAssetStatus = () => assetStatus;
export const getCloseViewHeroAsset = () => loaded;

export function closeViewHeroAssetUrl(moduleUrl = import.meta.url) {
  const url = new URL(moduleUrl), match = /^(.*\/)src\/[^/]+\.(?:js|ts)$/.exec(url.pathname);
  if (!match) throw new Error('Unsupported hero module URL layout');
  url.pathname = `${match[1]}assets/wayfarer/rogue-v2.json`;
  url.search = '';
  url.hash = '';
  return url;
}

export function decodeCloseViewHero(meta, binary, images = []) {
  if (meta?.version !== 2 || !(binary instanceof ArrayBuffer) || !Number.isInteger(meta.vertexCount) || meta.vertexCount < 1 || meta.vertexCount > 65535 || !Number.isInteger(meta.indexCount) || meta.indexCount % 3 || meta.indexCount > HERO_BODY_TRIANGLES * 3) throw new Error('Invalid hero header');
  const arrays = Object.create(null), types = { f32: Float32Array, u16: Uint16Array, u8: Uint8Array };
  for (const [key, d] of Object.entries(meta.arrays || {})) {
    const Type = types[d.componentType];
    if (!Type || !Number.isSafeInteger(d.count) || d.count < 0 || !Number.isSafeInteger(d.byteOffset) || d.byteOffset < 0 || d.byteOffset % 4 || d.byteOffset + d.count * Type.BYTES_PER_ELEMENT > binary.byteLength) throw new Error('Invalid hero array ' + key);
    const a = arrays[key] = new Type(binary, d.byteOffset, d.count);
    if (d.componentType === 'f32') for (let i = 0; i < a.length; i++) if (!Number.isFinite(a[i])) throw new Error('Nonfinite hero array');
  }
  for (const [key, width] of Object.entries({ positions: 3, normals: 3, uvs: 2, joints: 4, weights: 4, materialLayers: 1, paletteClasses: 1 })) if (arrays[key]?.length !== meta.vertexCount * width) throw new Error('Invalid hero ' + key);
  if (arrays.indices?.length !== meta.indexCount) throw new Error('Invalid hero indices');
  for (const i of arrays.indices) if (i >= meta.vertexCount) throw new Error('Hero index out of bounds');
  const n = meta.nodes?.length;
  if (!n || n > 128) throw new Error('Invalid hero nodes');
  const rest = new Float64Array(n * 10), order = [], visit = new Uint8Array(n);
  function walk(i) { if (visit[i] === 1) throw new Error('Hero hierarchy cycle'); if (visit[i] === 2) return; visit[i] = 1; const p = meta.nodes[i].parent; if (!Number.isInteger(p) || p < -1 || p >= n) throw new Error('Invalid hero parent'); if (p >= 0) walk(p); visit[i] = 2; order.push(i); }
  for (let i = 0; i < n; i++) { const v = meta.nodes[i]; if (v.translation?.length !== 3 || v.rotation?.length !== 4 || v.scale?.length !== 3) throw new Error('Invalid hero TRS'); rest.set(v.translation, i * 10); rest.set(v.rotation, i * 10 + 3); rest.set(v.scale, i * 10 + 7); walk(i); }
  for (const v of rest) if (!Number.isFinite(v)) throw new Error('Nonfinite hero TRS');
  const clips = Object.create(null);
  for (const c of meta.clips || []) {
    if (!(c.duration >= 0) || !Number.isFinite(c.duration)) throw new Error('Invalid hero clip');
    const tracks = [];
    for (const ch of c.channels) {
      const width = ch.path === 'rotation' ? 4 : 3, times = arrays[ch.times], values = arrays[ch.values];
      if (!['translation', 'rotation', 'scale'].includes(ch.path) || ch.interpolation !== 'LINEAR' || !Number.isInteger(ch.node) || ch.node < 0 || ch.node >= n || !times?.length || values?.length !== times.length * width) throw new Error('Invalid hero track');
      for (let i = 1; i < times.length; i++) if (times[i] <= times[i - 1]) throw new Error('Unordered hero track');
      tracks.push({ offset: ch.node * 10 + (ch.path === 'rotation' ? 3 : ch.path === 'scale' ? 7 : 0), width, times, values });
    }
    clips[c.name] = { name: c.name, duration: c.duration, tracks };
  }
  if (!clips.Idle || !clips.Roll) throw new Error('Missing hero reference clips');
  const skins = meta.skins.map(s => { const inverse = arrays[s.inverseBindMatrices]; if (inverse?.length !== s.joints.length * 16 || s.joints.some(i => !Number.isInteger(i) || i < 0 || i >= n)) throw new Error('Invalid hero skin'); return { joints: s.joints, inverse }; });
  const seen = new Uint8Array(meta.vertexCount);
  for (const m of meta.meshes) {
    if (!Number.isInteger(m.node) || m.node < 0 || m.node >= n || !Number.isInteger(m.firstVertex) || !Number.isInteger(m.vertexCount) || m.firstVertex < 0 || m.vertexCount < 1 || m.firstVertex + m.vertexCount > meta.vertexCount || (m.skin !== -1 && !skins[m.skin])) throw new Error('Invalid hero mesh');
    for (let v = m.firstVertex; v < m.firstVertex + m.vertexCount; v++) { if (seen[v]++) throw new Error('Overlapping hero mesh'); if (arrays.materialLayers[v] > 1 || arrays.paletteClasses[v] > 4) throw new Error('Invalid hero material'); if (m.skin >= 0) { let total = 0; for (let k = 0; k < 4; k++) { const o = v * 4 + k; if (arrays.joints[o] >= skins[m.skin].joints.length || arrays.weights[o] < 0) throw new Error('Invalid hero influence'); total += arrays.weights[o]; } if (Math.abs(total - 1) > .001) throw new Error('Unnormalized hero weights'); } }
  }
  if (seen.some(v => v !== 1)) throw new Error('Uncovered hero vertex');
  const head = meta.headAttachment;
  if (!head || head.node >= n || head.parent >= n || head.collarVertexIndices?.length !== 6 || head.collarVertexIndices.some(i => !Number.isInteger(i) || i < 0 || i >= meta.vertexCount)) throw new Error('Invalid hero head');
  return { meta, arrays, rest, order, skins, clips, images, vertexCount: meta.vertexCount, indexCount: meta.indexCount };
}

// Called explicitly by the view. Tests use decodeCloseViewHero with local bytes.
export function loadCloseViewHero() {
  if (loaded) return Promise.resolve(loaded);
  if (loading) return loading;
  if (typeof window === 'undefined' || typeof fetch !== 'function') return Promise.resolve(null);
  assetStatus = 'loading';
  loading = (async () => {
    try {
      const url = closeViewHeroAssetUrl(), r = await fetch(url); if (!r.ok) { assetStatus = 'unavailable'; return null; }
      const meta = await r.json(), b = await fetch(new URL(meta.binary, url)); if (!b.ok) { assetStatus = 'unavailable'; return null; }
      const bytes = await b.arrayBuffer(), images = [];
      for (const t of meta.textures) { const r = await fetch(new URL(t.file, url)); if (!r.ok) throw new Error('Hero texture unavailable'); const blob = await r.blob(); let image;
        if (typeof createImageBitmap === 'function') image = await createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none', imageOrientation: 'none' });
        else { const u = URL.createObjectURL(blob); try { image = await new Promise((resolve, reject) => { const im = new Image(); im.onload = () => resolve(im); im.onerror = reject; im.src = u; }); } finally { URL.revokeObjectURL(u); } }
        if (image.width !== 1024 || image.height !== 1024) throw new Error('Hero texture size'); images[t.layer] = image;
      }
      if (images.length !== 2 || !images[0] || !images[1]) throw new Error('Hero texture layers');
      loaded = decodeCloseViewHero(meta, bytes, images); assetStatus = 'ready'; return loaded;
    } catch { assetStatus = 'unavailable'; return null; }
  })();
  return loading;
}

function multiply(out, o, a, x, b, y) {
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) out[o + c * 4 + r] = a[x + r] * b[y + c * 4] + a[x + 4 + r] * b[y + c * 4 + 1] + a[x + 8 + r] * b[y + c * 4 + 2] + a[x + 12 + r] * b[y + c * 4 + 3];
}
function trs(out, o, a, k) {
  const x = a[k + 3], y = a[k + 4], z = a[k + 5], w = a[k + 6], sx = a[k + 7], sy = a[k + 8], sz = a[k + 9];
  out[o] = (1 - 2 * (y * y + z * z)) * sx; out[o + 1] = 2 * (x * y + z * w) * sx; out[o + 2] = 2 * (x * z - y * w) * sx; out[o + 3] = 0;
  out[o + 4] = 2 * (x * y - z * w) * sy; out[o + 5] = (1 - 2 * (x * x + z * z)) * sy; out[o + 6] = 2 * (y * z + x * w) * sy; out[o + 7] = 0;
  out[o + 8] = 2 * (x * z + y * w) * sz; out[o + 9] = 2 * (y * z - x * w) * sz; out[o + 10] = (1 - 2 * (x * x + y * y)) * sz; out[o + 11] = 0;
  out[o + 12] = a[k]; out[o + 13] = a[k + 1]; out[o + 14] = a[k + 2]; out[o + 15] = 1;
}
function normalMatrix(out, o, m, k) {
  const a = m[k], b = m[k + 4], c = m[k + 8], d = m[k + 1], e = m[k + 5], f = m[k + 9], g = m[k + 2], h = m[k + 6], i = m[k + 10];
  const det = a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g), inv = Math.abs(det) > 1e-12 ? 1 / det : 0;
  out[o] = (e * i - f * h) * inv; out[o + 1] = (c * h - b * i) * inv; out[o + 2] = (b * f - c * e) * inv;
  out[o + 3] = (f * g - d * i) * inv; out[o + 4] = (a * i - c * g) * inv; out[o + 5] = (c * d - a * f) * inv;
  out[o + 6] = (d * h - e * g) * inv; out[o + 7] = (b * g - a * h) * inv; out[o + 8] = (a * e - b * d) * inv;
}
function inverseAffine(out,o,m,k) {
  const a=m[k],b=m[k+4],c=m[k+8],d=m[k+1],e=m[k+5],f=m[k+9],g=m[k+2],h=m[k+6],i=m[k+10];
  const det=a*(e*i-f*h)-b*(d*i-f*g)+c*(d*h-e*g);if(Math.abs(det)<1e-12)throw new Error('Singular hero bind');const q=1/det;
  out[o]=(e*i-f*h)*q;out[o+4]=(c*h-b*i)*q;out[o+8]=(b*f-c*e)*q;
  out[o+1]=(f*g-d*i)*q;out[o+5]=(a*i-c*g)*q;out[o+9]=(c*d-a*f)*q;
  out[o+2]=(d*h-e*g)*q;out[o+6]=(b*g-a*h)*q;out[o+10]=(a*e-b*d)*q;
  out[o+3]=out[o+7]=out[o+11]=0;out[o+15]=1;
  for(let r=0;r<3;r++)out[o+12+r]=-(out[o+r]*m[k+12]+out[o+4+r]*m[k+13]+out[o+8+r]*m[k+14]);
}
// Build-space derivative only, once per pose state. Animated poses are never squeezed in world space.
// Original rotations and translation deltas then act on the consistently fitted skeleton/mesh.
function fitProportions(asset,proportions,sculpt=null) {
  const n=asset.meta.nodes.length,original=new Float64Array(n*16),fitted=new Float64Array(n*16),local=new Float64Array(16),invOld=new Float64Array(16),invNew=new Float64Array(16),transform=new Float64Array(16),scaled=new Float64Array(16),norm=new Float64Array(9),offsets=new Float64Array(n*3),jointMap=new Int16Array(n).fill(-1);
  const skin=asset.skins[0];for(let i=0;i<skin.joints.length;i++)jointMap[skin.joints[i]]=i;
  const width=proportions.width,depth=proportions.depth,S=sculpt,J=new Float64Array(12);
  for(const i of asset.order){const o=i*16,parent=asset.meta.nodes[i].parent,j=jointMap[i];
    if(j>=0){inverseAffine(original,o,skin.inverse,j*16);for(let k=0;k<16;k++)fitted[o+k]=original[o+k];fitted[o+12]*=width;fitted[o+14]*=depth;if(S)sculptVertex(S,fitted,null,o+12,J);
      if(parent>=0){inverseAffine(invOld,0,original,parent*16);inverseAffine(invNew,0,fitted,parent*16);
        for(let r=0;r<3;r++){const before=invOld[r]*original[o+12]+invOld[4+r]*original[o+13]+invOld[8+r]*original[o+14]+invOld[12+r],after=invNew[r]*fitted[o+12]+invNew[4+r]*fitted[o+13]+invNew[8+r]*fitted[o+14]+invNew[12+r];offsets[i*3+r]=after-before;}
      }else{offsets[i*3]=fitted[o+12]-original[o+12];offsets[i*3+2]=fitted[o+14]-original[o+14];}
    }else{trs(local,0,asset.rest,i*10);if(parent>=0){multiply(original,o,original,parent*16,local,0);multiply(fitted,o,fitted,parent*16,local,0);}else for(let k=0;k<16;k++)original[o+k]=fitted[o+k]=local[k];}
  }
  const inverseBinds=asset.skins.map(s=>{const result=new Float64Array(s.joints.length*16);for(let j=0;j<s.joints.length;j++)inverseAffine(result,j*16,fitted,s.joints[j]*16);return result;});
  const positions=Float64Array.from(asset.arrays.positions),normals=Float64Array.from(asset.arrays.normals);
  for(const mesh of asset.meta.meshes){if(mesh.node===asset.meta.headAttachment.node||mesh.procedural)continue;
    if(mesh.skin<0){inverseAffine(invNew,0,fitted,mesh.node*16);for(let c=0;c<4;c++){const o=mesh.node*16+c*4;scaled[c*4]=original[o]*width;scaled[c*4+1]=original[o+1];scaled[c*4+2]=original[o+2]*depth;scaled[c*4+3]=original[o+3];}multiply(transform,0,invNew,0,scaled,0);normalMatrix(norm,0,transform,0);}
    for(let v=mesh.firstVertex;v<mesh.firstVertex+mesh.vertexCount;v++){const o=v*3,x=positions[o],y=positions[o+1],z=positions[o+2],nx=normals[o],ny=normals[o+1],nz=normals[o+2];
      if(mesh.skin>=0){positions[o]=x*width;positions[o+2]=z*depth;normals[o]=nx/width;normals[o+2]=nz/depth;if(S){const l=hypot3(normals[o],normals[o+1],normals[o+2])||1;normals[o]/=l;normals[o+1]/=l;normals[o+2]/=l;sculptVertex(S,positions,normals,o,J);}}
      else if(S){ // rigid parts (belt, pouch, guard, laces): through the sculpt in fitted space, then back into the node
        const sx=scaled,gx=scaled[0]*x+scaled[4]*y+scaled[8]*z+scaled[12],gy=scaled[1]*x+scaled[5]*y+scaled[9]*z+scaled[13],gz=scaled[2]*x+scaled[6]*y+scaled[10]*z+scaled[14];
        positions[o]=gx;positions[o+1]=gy;positions[o+2]=gz;normals[o]=(sx[0]*nx+sx[4]*ny+sx[8]*nz)/(width*width);normals[o+1]=sx[1]*nx+sx[5]*ny+sx[9]*nz;normals[o+2]=(sx[2]*nx+sx[6]*ny+sx[10]*nz)/(depth*depth);
        const l=hypot3(normals[o],normals[o+1],normals[o+2])||1;normals[o]/=l;normals[o+1]/=l;normals[o+2]/=l;sculptVertex(S,positions,normals,o,J);
        const qx=positions[o],qy=positions[o+1],qz=positions[o+2],mx=normals[o],my=normals[o+1],mz=normals[o+2];
        positions[o]=invNew[0]*qx+invNew[4]*qy+invNew[8]*qz+invNew[12];positions[o+1]=invNew[1]*qx+invNew[5]*qy+invNew[9]*qz+invNew[13];positions[o+2]=invNew[2]*qx+invNew[6]*qy+invNew[10]*qz+invNew[14];
        normals[o]=invNew[0]*mx+invNew[4]*my+invNew[8]*mz;normals[o+1]=invNew[1]*mx+invNew[5]*my+invNew[9]*mz;normals[o+2]=invNew[2]*mx+invNew[6]*my+invNew[10]*mz;}
      else{positions[o]=transform[0]*x+transform[4]*y+transform[8]*z+transform[12];positions[o+1]=transform[1]*x+transform[5]*y+transform[9]*z+transform[13];positions[o+2]=transform[2]*x+transform[6]*y+transform[10]*z+transform[14];normals[o]=norm[0]*nx+norm[3]*ny+norm[6]*nz;normals[o+1]=norm[1]*nx+norm[4]*ny+norm[7]*nz;normals[o+2]=norm[2]*nx+norm[5]*ny+norm[8]*nz;}
      const length=hypot3(normals[o],normals[o+1],normals[o+2])||1;normals[o]/=length;normals[o+1]/=length;normals[o+2]/=length;
    }
  }
  return{positions,normals,offsets,inverseBinds};
}
function quaternion(out, o, a, x, b, y, t) {
  let dot = 0; for (let k = 0; k < 4; k++) dot += a[x + k] * b[y + k];
  const sign = dot < 0 ? -1 : 1; dot = Math.abs(dot); let wa = 1 - t, wb = t;
  if (dot < .9995) { const theta = Math.acos(clamp(dot, -1, 1)), inv = 1 / Math.sin(theta); wa = Math.sin((1 - t) * theta) * inv; wb = Math.sin(t * theta) * inv; }
  let len = 0; for (let k = 0; k < 4; k++) { const v = a[x + k] * wa + b[y + k] * wb * sign; out[o + k] = v; len += v * v; }
  len = len > 1e-20 ? 1 / Math.sqrt(len) : 1; for (let k = 0; k < 4; k++) out[o + k] *= len;
}
function clipPose(asset, clip, seconds, out) {
  out.set(asset.rest); if (!clip) return;
  for (const ch of clip.tracks) {
    const times = ch.times, values = ch.values; let lo = 0, hi = times.length - 1;
    while (lo + 1 < hi) { const mid = (lo + hi) >>> 1; if (times[mid] <= seconds) lo = mid; else hi = mid; }
    if (seconds >= times[hi]) lo = hi; else if (seconds <= times[0]) lo = hi = 0;
    const t = lo === hi ? 0 : clamp((seconds - times[lo]) / (times[hi] - times[lo]));
    if (ch.width === 4) quaternion(out, ch.offset, values, lo * 4, values, hi * 4, t);
    else for (let k = 0; k < 3; k++) out[ch.offset + k] = values[lo * 3 + k] * (1 - t) + values[hi * 3 + k] * t;
  }
}
function blend(out, other, t) { for (let i = 0; i < out.length; i += 10) { for (let k = 0; k < 3; k++) { out[i + k] += (other[i + k] - out[i + k]) * t; out[i + 7 + k] += (other[i + 7 + k] - out[i + 7 + k]) * t; } quaternion(out, i + 3, out, i + 3, other, i + 3, t); } }
function smoothstep(t){t=clamp(t);return t*t*(3-2*t);}
function loopPose(asset,clip,phase,out,scratch){const q=((phase%1)+1)%1;clipPose(asset,clip,q*clip.duration,out);if(q>.9){clipPose(asset,clip,0,scratch);blend(out,scratch,smoothstep((q-.9)/.1));}}
function alignJoint(state,pose,node,effector,tx,ty,tz){
  const j=node*16,e=effector*16,jx=state.global[j+12],jy=state.global[j+13],jz=state.global[j+14],ax=state.global[e+12]-jx,ay=state.global[e+13]-jy,az=state.global[e+14]-jz,bx=tx-jx,by=ty-jy,bz=tz-jz,al=hypot3(ax,ay,az),bl=hypot3(bx,by,bz);if(al<1e-7||bl<1e-7)return;
  const ux=ax/al,uy=ay/al,uz=az/al,vx=bx/bl,vy=by/bl,vz=bz/bl,cx=uy*vz-uz*vy,cy=uz*vx-ux*vz,cz=ux*vy-uy*vx,cl=hypot3(cx,cy,cz),dot=clamp(ux*vx+uy*vy+uz*vz,-1,1);if(cl<1e-8)return;
  const parent=state.asset.meta.nodes[node].parent,pm=parent*16,wx=cx/cl,wy=cy/cl,wz=cz/cl,c0=hypot3(state.global[pm],state.global[pm+1],state.global[pm+2])||1,c1=hypot3(state.global[pm+4],state.global[pm+5],state.global[pm+6])||1,c2=hypot3(state.global[pm+8],state.global[pm+9],state.global[pm+10])||1,lx=(wx*state.global[pm]+wy*state.global[pm+1]+wz*state.global[pm+2])/c0,ly=(wx*state.global[pm+4]+wy*state.global[pm+5]+wz*state.global[pm+6])/c1,lz=(wx*state.global[pm+8]+wy*state.global[pm+9]+wz*state.global[pm+10])/c2,ll=hypot3(lx,ly,lz)||1,angle=Math.acos(dot),s=Math.sin(angle/2)/ll,dw=Math.cos(angle/2),dx=lx*s,dy=ly*s,dz=lz*s,o=node*10+3,x=pose[o],y=pose[o+1],z=pose[o+2],w=pose[o+3];
  pose[o]=dw*x+dx*w+dy*z-dz*y;pose[o+1]=dw*y-dx*z+dy*w+dz*x;pose[o+2]=dw*z+dx*y-dy*x+dz*w;pose[o+3]=dw*w-dx*x-dy*y-dz*z;
}
function qmul(out,o,a,x,b,y){const ax=a[x],ay=a[x+1],az=a[x+2],aw=a[x+3],bx=b[y],by=b[y+1],bz=b[y+2],bw=b[y+3];out[o]=aw*bx+ax*bw+ay*bz-az*by;out[o+1]=aw*by-ax*bz+ay*bw+az*bx;out[o+2]=aw*bz+ax*by-ay*bx+az*bw;out[o+3]=aw*bw-ax*bx-ay*by-az*bz;const l=hypot4(out[o],out[o+1],out[o+2],out[o+3])||1;out[o]/=l;out[o+1]/=l;out[o+2]/=l;out[o+3]/=l;}
function qinv(out,o,a,x){out[o]=-a[x];out[o+1]=-a[x+1];out[o+2]=-a[x+2];out[o+3]=a[x+3];}
function qrot(out,o,q,x,vx,vy,vz){const qx=q[x],qy=q[x+1],qz=q[x+2],qw=q[x+3],tx=2*(qy*vz-qz*vy),ty=2*(qz*vx-qx*vz),tz=2*(qx*vy-qy*vx);out[o]=vx+qw*tx+qy*tz-qz*ty;out[o+1]=vy+qw*ty+qz*tx-qx*tz;out[o+2]=vz+qw*tz+qx*ty-qy*tx;}
function matrixQuat(out,o,m,x){const l0=hypot3(m[x],m[x+1],m[x+2])||1,l1=hypot3(m[x+4],m[x+5],m[x+6])||1,l2=hypot3(m[x+8],m[x+9],m[x+10])||1,a=m[x]/l0,b=m[x+1]/l0,c=m[x+2]/l0,d=m[x+4]/l1,e=m[x+5]/l1,f=m[x+6]/l1,g=m[x+8]/l2,h=m[x+9]/l2,i=m[x+10]/l2,trace=a+e+i;let qx,qy,qz,qw;if(trace>0){const s=Math.sqrt(trace+1)*2;qw=s/4;qx=(f-h)/s;qy=(g-c)/s;qz=(b-d)/s;}else if(a>e&&a>i){const s=Math.sqrt(1+a-e-i)*2;qw=(f-h)/s;qx=s/4;qy=(d+b)/s;qz=(g+c)/s;}else if(e>i){const s=Math.sqrt(1+e-a-i)*2;qw=(g-c)/s;qx=(d+b)/s;qy=s/4;qz=(h+f)/s;}else{const s=Math.sqrt(1+i-a-e)*2;qw=(b-d)/s;qx=(g+c)/s;qy=(h+f)/s;qz=s/4;}const l=hypot4(qx,qy,qz,qw)||1;out[o]=qx/l;out[o+1]=qy/l;out[o+2]=qz/l;out[o+3]=qw/l;}
function solveArmLegacy(state,pose,left,target,frameYaw=0){const upper=left?12:22,lower=left?11:21,wrist=left?7:18,thumb=left?9:20,grip=left?6:16,side=left?1:-1,q=state.primaryScratch,so=upper*16,eo=lower*16,wo=wrist*16,go=grip*16;build(state.asset,state,pose);matrixQuat(q,0,state.global,wo);matrixQuat(q,4,state.global,go);qinv(q,8,q,0);qmul(q,12,q,8,q,4);qinv(q,16,q,12);const half=(frameYaw-Math.PI/2)/2;q[20]=0;q[21]=Math.sin(half);q[22]=0;q[23]=Math.cos(half);qmul(q,24,q,20,q,16);qrot(q,28,q,8,state.global[go+12]-state.global[wo+12],state.global[go+13]-state.global[wo+13],state.global[go+14]-state.global[wo+14]);qrot(q,32,q,24,q[28],q[29],q[30]);const tx=target[0]-q[32],ty=target[1]-q[33],tz=target[2]-q[34],sx=state.global[so+12],sy=state.global[so+13],sz=state.global[so+14],ex=state.global[eo+12],ey=state.global[eo+13],ez=state.global[eo+14],wx=state.global[wo+12],wy=state.global[wo+13],wz=state.global[wo+14],a=hypot3(ex-sx,ey-sy,ez-sz),b=hypot3(wx-ex,wy-ey,wz-ez),rx=tx-sx,ry=ty-sy,rz=tz-sz,raw=hypot3(rx,ry,rz)||1,d=Math.max(Math.abs(a-b)+1e-4,Math.min(a+b-1e-4,raw)),dx=rx/raw,dy=ry/raw,dz=rz/raw;let px=side,py=-.45,pz=0,pdot=px*dx+py*dy+pz*dz;px-=pdot*dx;py-=pdot*dy;pz-=pdot*dz;let pl=hypot3(px,py,pz);if(pl<1e-5){px=0;py=-dz;pz=dy;pl=hypot3(px,py,pz)||1;}px/=pl;py/=pl;pz/=pl;const along=(a*a-b*b+d*d)/(2*d),height=Math.sqrt(Math.max(0,a*a-along*along)),jx=sx+dx*along+px*height,jy=sy+dy*along+py*height,jz=sz+dz*along+pz*height;alignJoint(state,pose,upper,lower,jx,jy,jz);build(state.asset,state,pose);alignJoint(state,pose,lower,wrist,tx,ty,tz);build(state.asset,state,pose);matrixQuat(q,36,state.global,eo);qinv(q,40,q,36);qmul(q,44,q,40,q,24);const po=wrist*10+3,to=thumb*10+3;qinv(q,48,pose,po);qmul(q,52,q,44,q,48);qmul(q,56,q,52,pose,to);for(let k=0;k<4;k++){pose[po+k]=q[44+k];pose[to+k]=q[56+k];}build(state.asset,state,pose);return hypot3(state.global[go+12]-target[0],state.global[go+13]-target[1],state.global[go+14]-target[2]);}
function primaryPoseLegacy(state,pose,profile,p){return profile&&p;}
function toolPoseLegacy(state,pose,profile,p,weight){
  state.other.set(pose);build(state.asset,state,state.other);const shoulder=22*16,target=state.primaryTarget;
  let frameYaw=0,side=0,up=-.10,forward=.47;
  if(profile==='lumen-spindle'){side=-.03;up=.18;forward=.54;}
  else if(profile==='rift-bombard'){side=-.05;up=-.13;forward=.43;}
  else if(profile==='blunderbuss'){side=-.04;up=-.08;forward=.50;}
  else if(profile==='great-sweep'){
    const a=p<.18?-65+(p/.18)*38:p<.56?-27+((p-.18)/.38)*112:85-((p-.56)/.44)*150;
    frameYaw=a*Math.PI/180;side=Math.sin(frameYaw)*.22;up=p<.56?.08:-.10;forward=.38+Math.cos(frameYaw)*.13;
  }
  target[0]=state.global[shoulder+12]+side;target[1]=state.global[shoulder+13]+up;target[2]=state.global[shoulder+14]+forward;
  solveArmLegacy(state,state.other,false,target,frameYaw);blend(pose,state.other,weight);
  state.clip=profile==='great-sweep'?'derived-great-sweep':profile==='lumen-spindle'?'derived-raised-wand':'derived-braced-tool';state.clipTime=p;
}
function anklePoint(state,left,out){const lower=left?29:31,o=lower*16,k=left?0:3,g=state.global,a=state.ankleLocal,x=a[k],y=a[k+1],z=a[k+2];out[0]=g[o]*x+g[o+4]*y+g[o+8]*z+g[o+12];out[1]=g[o+1]*x+g[o+5]*y+g[o+9]*z+g[o+13];out[2]=g[o+2]*x+g[o+6]*y+g[o+10]*z+g[o+14];return out;}
function alignJointPoint(state,pose,node,point,tx,ty,tz){
  const j=node*16,jx=state.global[j+12],jy=state.global[j+13],jz=state.global[j+14],ax=point[0]-jx,ay=point[1]-jy,az=point[2]-jz,bx=tx-jx,by=ty-jy,bz=tz-jz,al=hypot3(ax,ay,az),bl=hypot3(bx,by,bz);if(al<1e-7||bl<1e-7)return;
  const ux=ax/al,uy=ay/al,uz=az/al,vx=bx/bl,vy=by/bl,vz=bz/bl,cx=uy*vz-uz*vy,cy=uz*vx-ux*vz,cz=ux*vy-uy*vx,cl=hypot3(cx,cy,cz),dot=clamp(ux*vx+uy*vy+uz*vz,-1,1);if(cl<1e-8)return;
  const parent=state.asset.meta.nodes[node].parent,pm=parent*16,wx=cx/cl,wy=cy/cl,wz=cz/cl,c0=hypot3(state.global[pm],state.global[pm+1],state.global[pm+2])||1,c1=hypot3(state.global[pm+4],state.global[pm+5],state.global[pm+6])||1,c2=hypot3(state.global[pm+8],state.global[pm+9],state.global[pm+10])||1,lx=(wx*state.global[pm]+wy*state.global[pm+1]+wz*state.global[pm+2])/c0,ly=(wx*state.global[pm+4]+wy*state.global[pm+5]+wz*state.global[pm+6])/c1,lz=(wx*state.global[pm+8]+wy*state.global[pm+9]+wz*state.global[pm+10])/c2,ll=hypot3(lx,ly,lz)||1,angle=Math.acos(dot),s=Math.sin(angle/2)/ll,dw=Math.cos(angle/2),dx=lx*s,dy=ly*s,dz=lz*s,o=node*10+3,x=pose[o],y=pose[o+1],z=pose[o+2],w=pose[o+3];pose[o]=dw*x+dx*w+dy*z-dz*y;pose[o+1]=dw*y-dx*z+dy*w+dz*x;pose[o+2]=dw*z+dx*y-dy*x+dz*w;pose[o+3]=dw*w-dx*x-dy*y-dz*z;
}
const LEG_POLE=new Float64Array(2); // the knee pole's outward and upward lean at full weight (0 0: straight ahead, as every pose but the cross-legged seat)
function solveLeg(state,pose,left,target,weight,data) {
  const upper=left?30:32,lower=left?29:31,foot=left?1:36,g=state.global,ho=upper*16,ko=lower*16,ankle=state.anklePoint;
  build(state.asset,state,pose);anklePoint(state,left,ankle);
  const hx=g[ho+12],hy=g[ho+13],hz=g[ho+14],kx=g[ko+12],ky=g[ko+13],kz=g[ko+14];
  const a=hypot3(kx-hx,ky-hy,kz-hz),b=hypot3(ankle[0]-kx,ankle[1]-ky,ankle[2]-kz),rx=target[0]-hx,ry=target[1]-hy,rz=target[2]-hz;
  const raw=hypot3(rx,ry,rz)||1,d=clamp(raw,Math.abs(a-b)+1e-5,a+b-1e-5),dx=rx/raw,dy=ry/raw,dz=rz/raw;
  // Approach the source knee plane continuously, then use a forward knee pole at full weight.
  let px=(kx-hx)*(1-weight)+(left?1:-1)*LEG_POLE[0]*weight,py=(ky-hy)*(1-weight)+LEG_POLE[1]*weight,pz=(kz-hz)*(1-weight)+weight; // LEG_POLE: the knee turned out and up (sat cross-legged, HERO_SEAT.crossed)
  const dot=px*dx+py*dy+pz*dz;px-=dot*dx;py-=dot*dy;pz-=dot*dz;
  const plen=hypot3(px,py,pz)||1;px/=plen;py/=plen;pz/=plen;
  const along=(a*a-b*b+d*d)/(2*d),height=Math.sqrt(Math.max(0,a*a-along*along));
  alignJoint(state,pose,upper,lower,hx+dx*along+px*height,hy+dy*along+py*height,hz+dz*along+pz*height);
  build(state.asset,state,pose);anklePoint(state,left,ankle);alignJointPoint(state,pose,lower,ankle,hx+dx*d,hy+dy*d,hz+dz*d);
  build(state.asset,state,pose);anklePoint(state,left,ankle);
  const fx=ankle[0]+data[3]*(1-weight),fy=ankle[1]+data[4]*(1-weight),fz=ankle[2]+data[5]*(1-weight),q=state.primaryScratch;
  inverseAffine(q,0,g,38*16);const o=foot*10;
  pose[o]=q[0]*fx+q[4]*fy+q[8]*fz+q[12]-state.fit.offsets[foot*3];
  pose[o+1]=q[1]*fx+q[5]*fy+q[9]*fz+q[13]-state.fit.offsets[foot*3+1];
  pose[o+2]=q[2]*fx+q[6]*fy+q[10]*fz+q[14]-state.fit.offsets[foot*3+2];
  quaternion(q,16,data,6,state.hammerFeet,(left?0:1)*8+3,weight);
  matrixQuat(q,20,g,38*16);qinv(q,24,q,20);qmul(pose,o+3,q,24,q,16);
}
// Ordinary-air articulation consumes captured physical clocks; it never supplies world lift.
// Authored beats (Tim, 2026-11-11, a readable full sequence): a crouched push at takeoff, knees
// tucked and arms lifted out for balance through the rise and hang, then legs reaching down,
// arms settling and the chest leaning in to meet the ground. Legs read only the fixed rise/fall
// clocks; every layer is scaled by the connection envelope, so both ends are the ground pose.
const slew=(a,b,step)=>b>a?Math.min(b,a+step):Math.max(b,a-step*FALL_POSE.slewMs/FALL_POSE.slewDownMs); // a fall: slow rises, quicker falls (still faster than its own settle curve)
const FALL_SAMPLE = new Float64Array(6); // sampleFallPose's output, reused every frame
const AIR_POSE = Object.freeze({ tuck: .19, tuckLead: .03, tuckBack: .06, armRaise: .34, armOut: .22, elbow: .30, arch: .05, landLean: .09 });
function ordinaryAirPose(asset,state,pose,air,reducedMotion,twoHanded=false,nowMs=NaN){
  if(air?.v!==1)return;
  const elapsed=Number(air.elapsedMs),remaining=Number(air.remainingMs),duration=Number(air.durationMs),rise=Number(air.rise),fall=Number(air.fall),lift=Number(air.lift);
  if(!Number.isFinite(elapsed)||!Number.isFinite(remaining)||!Number.isFinite(duration)||!Number.isFinite(rise)||!Number.isFinite(fall)||!Number.isFinite(lift)||elapsed<0||remaining<0||duration<=0||elapsed>duration||remaining>duration||rise<0||rise>1||fall<0||fall>1||lift<0)return;
  // FALL_POSE: a real fall (not a plunge) grows from a small arms-out reaction into a slow arm wheel and leg cycle on its own clock;
  // it meets the ground over FALL_POSE.endMs (a frame's step of the fall never leaves more than a sliver of the pose at touchdown).
  const falling=air.falling===true&&air.flail!==false,F=FALL_POSE;
  const connection=smoothstep(elapsed/60)*smoothstep(remaining/(falling?F.endMs:60));if(!(connection>0))return;
  const flail=falling?sampleFallPose(elapsed,remaining,reducedMotion,FALL_SAMPLE):null;
  let fold=flail?flail[1]*(1-smoothstep((fall-.3)/.45)):smoothstep(rise/.55)*(1-smoothstep(fall/.75));
  const takeoff=flail?0:smoothstep(elapsed/18)*(1-smoothstep(elapsed/70)),flourish=reducedMotion?.55:1;
  let raise=flail?flail[0]*connection:smoothstep(rise/.40)*(1-smoothstep(fall/.90))*connection*flourish;let land=smoothstep((fall-.35)/.55)*connection*flourish,legs=connection;const A=AIR_POSE;
  let loop=flail?flail[2]*connection:0,torso=flail?flail[4]*connection:0,head=flail?flail[5]*connection:0;const ph=flail?flail[3]:0;
  if(flail){ // FALL_POSE.slewMs: the drawn weights never jump frame to frame (state.fallLast: at, raise, loop, phase, fold, torso, head, live, land, legs)
    const L=state.fallLast,dt=nowMs-L[0],step=L[7]===1&&dt>0&&dt<=100?dt/F.slewMs:Infinity;
    raise=slew(L[1],raise,step);loop=slew(L[2],loop,step);fold=slew(L[4],fold,step);torso=slew(L[5],torso,step);head=slew(L[6],head,step);land=slew(L[8],land,step);legs=slew(L[9],legs,step);
    if(Number.isFinite(nowMs)){L[0]=nowMs;L[1]=raise;L[2]=loop;L[3]=ph;L[4]=fold;L[5]=torso;L[6]=head;L[7]=1;L[8]=land;L[9]=legs;}
  }
  const layer=state.hammerLayer,data=state.hammerLegData,g=state.global,target=state.primaryTarget;
  layer.set(pose);build(asset,state,pose);
  // Preserve each current source sole/ankle frame before solving the independent foot roots.
  for(let side=0;side<2;side++){const left=side===0,foot=left?1:36,o=side*10;anklePoint(state,left,target);for(let k=0;k<3;k++){data[o+k]=target[k];data[o+3+k]=g[foot*16+12+k]-target[k];}matrixQuat(data,o+6,g,foot*16);}
  rotateX(layer,27,.07*takeoff*flourish-A.arch*raise*(1-land)+A.landLean*land);rotateX(layer,24,.045*takeoff*flourish+.04*land);rotateX(layer,4,-.03*takeoff*flourish-.04*land);
  // Arms lift forward and out for balance, elbows soften; a two-handed polearm keeps its frame.
  // A fall's loop: the arms wheel slowly in turn (each half a cycle apart), up and out; each leg cycles opposite its own arm.
  if(flail)fallTorso(layer,torso,head,loop,ph);
  if(!twoHanded&&flail&&raise>0)fallArms(asset,state,layer,raise,loop,ph);
  else if(!twoHanded&&raise>0)for(let k=0;k<2;k++){const shoulder=k?22:12,elbow=k?21:11,out=k?1:-1;rotateX(layer,shoulder,-A.armRaise*raise);rotateZ(layer,shoulder,out*A.armOut*raise);rotateX(layer,elbow,-A.elbow*raise);}
  for(let side=0;side<2;side++){const left=side===0,o=side*10,tuck=A.tuck+(left?A.tuckLead:0),w=ph+(left?Math.PI:0);target[0]=data[o]+(left?.015:-.015)*fold;target[1]=data[o+1]+tuck*fold+F.legLift*loop*(.5+.5*Math.sin(w));target[2]=data[o+2]-A.tuckBack*fold+F.legStride*loop*Math.cos(w);solveLeg(state,layer,left,target,legs,state.hammerLegSides[side]);}
  pose.set(layer);state.clip='derived-ordinary-jump';state.clipTime=elapsed/duration;
}
// FALL_POSE arms, in the model's frame (x across, y up, z forward): each upper arm turns from where it hangs toward a direction out
// and up (abduction armOut, plus armRise as the loop builds), wheeling slowly around it: up/down by armWheelOut and fore/aft by
// armSwing, the two arms half a cycle apart. `raise` blends from the hanging arm (0) to that direction (1); elbows soften with it.
function fallArms(asset,state,pose,raise,loop,ph){
  const F=FALL_POSE,g=state.global;build(asset,state,pose);const cx=g[27*16+12];
  for(let k=0;k<2;k++){
    const shoulder=k?22:12,elbow=k?21:11,so=shoulder*16,eo=elbow*16,sx=g[so+12],sy=g[so+13],sz=g[so+14];
    let rx=g[eo+12]-sx,ry=g[eo+13]-sy,rz=g[eo+14]-sz;const len=hypot3(rx,ry,rz);if(!(len>1e-6))continue;rx/=len;ry/=len;rz/=len;
    const side=sx>=cx?1:-1,w=ph+k*Math.PI,a=F.armOut+F.armRise*loop+F.armWheelOut*loop*Math.cos(w),c=F.armSwing*loop*Math.sin(w),sa=Math.sin(a),ca=Math.cos(a);
    let dx=side*sa*Math.cos(c),dy=-ca*Math.cos(F.armFwd),dz=sa*Math.sin(c)+Math.abs(ca)*Math.sin(F.armFwd);const dl=hypot3(dx,dy,dz)||1;
    dx=rx+(dx/dl-rx)*raise;dy=ry+(dy/dl-ry)*raise;dz=rz+(dz/dl-rz)*raise;const bl=hypot3(dx,dy,dz)||1;
    alignJoint(state,pose,shoulder,elbow,sx+dx/bl*len,sy+dy/bl*len,sz+dz/bl*len);
    rotateX(pose,elbow,-F.elbow*raise-F.elbowCycle*loop*(.5+.5*Math.sin(w-F.elbowLag))); // the forearm trails the upper arm
  }
}
// FALL_POSE torso: the chest opens first at the onset, then sways (pitch and a little roll) ahead of the arm wheel; the head tips to
// look down as a long fall goes on. Body 27, chest 24, head 4.
function fallTorso(pose,torso,head,loop,ph){
  const F=FALL_POSE,w=Math.sin(ph+F.swayLead);
  rotateX(pose,27,-F.chestOpen*torso);rotateX(pose,24,F.sway*loop*w);rotateZ(pose,24,F.roll*loop*Math.cos(ph+F.swayLead));rotateX(pose,4,F.headDown*head);
}
// FALL_POSE.releaseMs: when the falling pose stops without a landing (the drone's catch, a roof met before the ground under it), the
// last arms and chest ease down over the next pose instead of vanishing. Only over the plain body or a jump's hang; any action of its
// own (a dodge or roll, a cast, a hit, a defeat) owns the body at once and ends the release.
function fallRelease(asset,state,kind,profile,nowMs,twoHanded){
  const L=state.fallLast;if(L[7]!==1)return;const dt=nowMs-L[0];if(!(dt>0))return;
  if(kind&&!(kind==='jump'&&profile!=='cling')||!(dt<FALL_POSE.releaseMs)){L[7]=0;return;}
  const k=1-smoothstep(dt/FALL_POSE.releaseMs);fallTorso(state.pose,L[5]*k,L[6]*k,L[2]*k,L[3]);if(!twoHanded&&L[1]*k>0)fallArms(asset,state,state.pose,L[1]*k,L[2]*k,L[3]);
}
// Stegosaur's Grip (game.ts wallCling): the still cling pose's arm reach and elbow bend, the body's lean in and the head's look up
// (radians on the source's shoulders 12/22, elbows 11/21, body 27 and head 4).
const CLING_POSE = Object.freeze({ reach: 2.5, elbow: .35, lean: .12, look: .18 });
const CLING_ARMS = Object.freeze([Object.freeze([12, 11]), Object.freeze([22, 21])]);
const HURT_FLINCH = Object.freeze({ lateral: .16, peak: .22, chest: .16, upper: .08, head: .14, twist: .07, guard: .30, elbow: .35 });
// Touchdown absorb after an ordinary jump: the pelvis sinks and recovers over the accepted landing
// clock while both soles stay planted (flat) where they are. Presentation only; u is 0..1.
const LAND_POSE = Object.freeze({ drop: .13, lean: .16, neck: -.07, arms: .16 });
function landingAbsorbPose(asset,state,pose,u,reducedMotion){
  if(!(u>0&&u<1))return;
  const k=(u<.28?smoothstep(u/.28):1-smoothstep((u-.28)/.72))*(reducedMotion?.6:1);if(!(k>0))return;
  plantedCrouch(asset,state,pose,k,LAND_POSE.drop);rotateX(pose,27,LAND_POSE.lean*k);rotateX(pose,4,LAND_POSE.neck*k);rotateZ(pose,12,-LAND_POSE.arms*k);rotateZ(pose,22,LAND_POSE.arms*k);
  state.clip='derived-landing';state.clipTime=u;
}
function soleMinimum(points,q,o) {
  const x=q[o],y=q[o+1],z=q[o+2],w=q[o+3],rx=2*(x*y+z*w),ry=1-2*(x*x+z*z),rz=2*(y*z-x*w);let low=Infinity;
  for(let i=0;i<points.length;i+=3)low=Math.min(low,rx*points[i]+ry*points[i+1]+rz*points[i+2]);
  return low;
}
function hammerPose(asset,state,pose,p) {
  const elapsed=p*570,descent=smoothstep((elapsed-240)/80),weight=smoothstep(elapsed/160)*(1-smoothstep((elapsed-400)/170));
  if(!(weight>0))return;
  const layer=state.hammerLayer,data=state.hammerLegData,g=state.global,target=state.primaryTarget;
  layer.set(pose);build(asset,state,pose);
  // Read the unmodified gait/sole frame BEFORE the pelvis drops.
  for(let side=0;side<2;side++){
    const left=side===0,foot=left?1:36,o=side*10;anklePoint(state,left,target);
    for(let k=0;k<3;k++){data[o+k]=target[k];data[o+3+k]=g[foot*16+12+k]-target[k];}
    matrixQuat(data,o+6,g,foot*16);
  }
  clipPose(asset,asset.clips.Punch,asset.clips.Punch.duration*.40,state.fistSource);
  for(const node of FIST_OWN)for(let k=0;k<4;k++)layer[node*10+3+k]=state.fistSource[node*10+3+k];
  build(asset,state,layer);
  const midX=(g[12*16+12]+g[22*16+12])/2,midY=(g[12*16+13]+g[22*16+13])/2,midZ=(g[12*16+14]+g[22*16+14])/2;
  for(let side=0;side<2;side++){
    const left=side===0,sign=left?1:-1,shoulder=left?12:22,elbow=left?11:21,wrist=left?7:18;
    build(asset,state,layer);const reach=hypot3(g[elbow*16+12]-g[shoulder*16+12],g[elbow*16+13]-g[shoulder*16+13],g[elbow*16+14]-g[shoulder*16+14])+hypot3(g[wrist*16+12]-g[elbow*16+12],g[wrist*16+13]-g[elbow*16+13],g[wrist*16+14]-g[elbow*16+14]);
    const crossX=midX-sign*.08,crossY=midY-(left?.20:.15),crossZ=midZ+(left?.34:.23);
    target[0]=crossX+(g[shoulder*16+12]+sign*.04-crossX)*descent;
    target[1]=crossY+(g[shoulder*16+13]-.65*reach-crossY)*descent;
    target[2]=crossZ+(midZ+.16-crossZ)*descent;
    solveArm(state,layer,left,target,0);
  }
  blend(pose,layer,weight);
  pose[33*10+1]-=.07*descent*weight;
  for(let side=0;side<2;side++){
    const left=side===0,o=side*10,r=side*8,sign=left?1:-1;
    const lift=left?0:.40*(1-descent)+(elapsed<320?.02*descent:0);
    target[0]=data[o]+(state.hammerFeet[r]+sign*.075*descent-data[o])*weight;
    target[1]=data[o+1]+(state.hammerFeet[r+1]+lift-data[o+1])*weight;
    target[2]=data[o+2]+(state.hammerFeet[r+2]-data[o+2])*weight;
    // A slerped sole can rotate below the linear path of its two endpoint soles. Lift the
    // ankle target by that geometric sag, so the connected leg follows the corrected foot.
    const q=state.primaryScratch,sole=state.hammerSoles[side];quaternion(q,0,data,o+6,state.hammerFeet,r+3,weight);
    target[1]+=Math.max(0,soleMinimum(sole,data,o+6)*(1-weight)+soleMinimum(sole,state.hammerFeet,r+3)*weight-soleMinimum(sole,q,0));
    solveLeg(state,pose,left,target,weight,state.hammerLegSides[side]);
  }
  state.clip='derived-hammerfall-stomp';state.clipTime=p;
}
// Grip frame from yaw/pitch: Ry(yaw - 90deg) * Rz(pitch); socket +X is the held item axis.
function solveArm(state,pose,left,target,frameYaw=0,framePitch=0){const q=state.primaryScratch,half=(frameYaw-Math.PI/2)/2,qs=Math.sin(half),qc=Math.cos(half),sp=Math.sin(framePitch/2),cp=Math.cos(framePitch/2);q[20]=qs*sp;q[21]=qs*cp;q[22]=qc*sp;q[23]=qc*cp;return solveArmFrame(state,pose,left,target);}
// Solves the arm so the grip reaches `target` with the source-space grip orientation held in primaryScratch[20..23].
function solveArmFrame(state,pose,left,target){const upper=left?12:22,lower=left?11:21,wrist=left?7:18,thumb=left?9:20,grip=left?6:16,side=left?1:-1,q=state.primaryScratch,so=upper*16,eo=lower*16,wo=wrist*16,go=grip*16;build(state.asset,state,pose);matrixQuat(q,0,state.global,wo);matrixQuat(q,4,state.global,go);qinv(q,8,q,0);qmul(q,12,q,8,q,4);qinv(q,16,q,12);qmul(q,24,q,20,q,16);qrot(q,28,q,8,state.global[go+12]-state.global[wo+12],state.global[go+13]-state.global[wo+13],state.global[go+14]-state.global[wo+14]);qrot(q,32,q,24,q[28],q[29],q[30]);const tx=target[0]-q[32],ty=target[1]-q[33],tz=target[2]-q[34],sx=state.global[so+12],sy=state.global[so+13],sz=state.global[so+14],ex=state.global[eo+12],ey=state.global[eo+13],ez=state.global[eo+14],wx=state.global[wo+12],wy=state.global[wo+13],wz=state.global[wo+14],a=hypot3(ex-sx,ey-sy,ez-sz),b=hypot3(wx-ex,wy-ey,wz-ez),rx=tx-sx,ry=ty-sy,rz=tz-sz,raw=hypot3(rx,ry,rz)||1,d=Math.max(Math.abs(a-b)+1e-4,Math.min(a+b-1e-4,raw)),dx=rx/raw,dy=ry/raw,dz=rz/raw;let px=side,py=-.45,pz=0,pdot=px*dx+py*dy+pz*dz;px-=pdot*dx;py-=pdot*dy;pz-=pdot*dz;let pl=hypot3(px,py,pz);if(pl<1e-5){px=0;py=-dz;pz=dy;pl=hypot3(px,py,pz)||1;}px/=pl;py/=pl;pz/=pl;const along=(a*a-b*b+d*d)/(2*d),height=Math.sqrt(Math.max(0,a*a-along*along)),jx=sx+dx*along+px*height,jy=sy+dy*along+py*height,jz=sz+dz*along+pz*height;alignJoint(state,pose,upper,lower,jx,jy,jz);build(state.asset,state,pose);alignJoint(state,pose,lower,wrist,tx,ty,tz);build(state.asset,state,pose);matrixQuat(q,36,state.global,eo);qinv(q,40,q,36);qmul(q,44,q,40,q,24);const po=wrist*10+3,to=thumb*10+3;qinv(q,48,pose,po);qmul(q,52,q,44,q,48);qmul(q,56,q,52,pose,to);for(let k=0;k<4;k++){pose[po+k]=q[44+k];pose[to+k]=q[56+k];}build(state.asset,state,pose);return hypot3(state.global[go+12]-target[0],state.global[go+13]-target[1],state.global[go+14]-target[2]);}
// Presentation stages never own hit events. All three return to the same carry pose.
const PRIMARY_CUTS = Object.freeze([
  Object.freeze({ yawA:.55, yawB:1.15, pitchA:.22, pitchB:.58, side:.10, twist:.18 }),
  Object.freeze({ yawA:-.85, yawB:-1.25, pitchA:.16, pitchB:.42, side:-.18, twist:-.18 }),
  Object.freeze({ yawA:.08, yawB:-.45, pitchA:-.12, pitchB:-.55, side:-.04, twist:.06 }),
]);
// The Trephining Blade's three cuts (trephining-blade.ts; Tim, 2026-12-17; reworked 2026-12-18 when the cuts never moved her arm):
// the Blade is gripped on the weapon socket (close-view-player-presentation.ts closeViewHandRoles: rightSocket), so its cuts solve
// that arm, and the blade follows the live swing's own angle (close-view.ts action.bladeAngle, the same angle the slash streak is drawn from), so
// the tip sweeps where the streak is: a cut, a cut back, then a rising slash from low to high. Per step: `height` the hand's height
// against the shoulder line at the start and end of the cut (in arm reaches), `pitch` the blade's climb (radians) at each end,
// `radius` the hand's distance out from the chest (in reaches), `twist` the torso's turn with the blade (a share of its angle),
// `lean` the chest's bow into the cut, `roll` the wrist's turn of the blade about its own length (radians) so that its curved,
// serrated cutting edge leads the stroke and the spine trails (Tim, 2026-12-18: "you can't be hitting people with a non cutting
// edge"): the cut back turns the blade over. Presentation only.
export const BLADE_CUTS = Object.freeze([
  Object.freeze({ height: Object.freeze([-.30, -.26]), pitch: Object.freeze([.06, .02]), radius: .66, twist: .34, lean: .10, roll: 0 }),
  Object.freeze({ height: Object.freeze([-.24, -.30]), pitch: Object.freeze([.02, .08]), radius: .66, twist: .34, lean: .08, roll: Math.PI }),
  Object.freeze({ height: Object.freeze([-.66, .30]), pitch: Object.freeze([-.80, .95]), radius: .62, twist: .26, lean: .16, roll: .7 }),
]);
export const BLADE_POSE = Object.freeze({ yawSign: 1, yawOffset: 0, pitchSign: 1, sideSign: 1 }); // the source-space frame (probed)
function rotateY(pose,node,angle){const o=node*10+3,s=Math.sin(angle/2),c=Math.cos(angle/2),x=pose[o],y=pose[o+1],z=pose[o+2],w=pose[o+3];pose[o]=x*c-z*s;pose[o+1]=y*c+w*s;pose[o+2]=z*c+x*s;pose[o+3]=w*c-y*s;}
// The Cinder Pike's three thrusts (close-view-hero primaryPose). Per step: the shaft's yaw and pitch (radians, model space),
// its height and the drive forward (shares of arm reach), a sideways offset, and how far the lunge opens. Presentation only:
// the hit is the unchanged narrow forward cone (items.ts PRIMARY_PROFILES 'primary-cinder-pike').
// 2026-11-14 (the staff-length wooden pike with its butt trailing): the line now runs past the rear hand's hip (PIKE_CARRY.hip),
// each yaw turned in so the point still meets the aim, and the lunge turns the body further (-.5) so the front hand reaches.
const PIKE_THRUST = Object.freeze([
  Object.freeze({ yaw: .22, pitch: -.02, height: .06, base: .04, drive: .32, side: -.02, lunge: 1 }), // a level thrust at the waist
  Object.freeze({ yaw: .08, pitch: .05, height: .22, base: .02, drive: .28, side: -.06, lunge: .8 }), // high, across to the left
  Object.freeze({ yaw: .26, pitch: -.08, height: -.10, base: .04, drive: .30, side: .01, lunge: 1.2 }), // low and deep, to the right
]);
// The lunge: the left foot steps `front` forward, the right `back` behind, the pelvis sinks `drop` (source units); the body
// turns `turn`, the spine leans `lean`, the chest `chest`, the head looks up `look` (radians); `draw` pulls the shaft back.
const PIKE_LUNGE = Object.freeze({ front: .17, back: .13, drop: .07, turn: -.5, lean: .16, chest: .08, look: .10, draw: .10 });
// The two-handed carry (Tim, 2026-11-14: held in both hands across the body, ready): the shaft's yaw and pitch (radians, model
// space; yaw near a quarter turn lays it across the chest), the hands' mid-point to the side (source units), below the
// shoulders and forward of them (shares of arm reach). `hip` moves the thrust line toward the rear hand's side (source units),
// so the butt trails past the hip instead of through the torso.
const PIKE_CARRY = Object.freeze({ yaw: 1.40, pitch: 1.0, side: 0, height: -.36, forward: .40, hip: -.2 });
// A lunge of weight k (0 leaves the pose alone): both soles stay flat on the ground, one ahead of the other.
// `wide` (source units, Moon Phase's charge) also spreads each foot outward from the centre line (source-left is +X) and
// sinks the pelvis by `crouch`; the pike passes neither.
// `shift` (source units, Moon Phase's cuts) carries the pelvis forward over the planted feet: the weight onto the lead foot.
function lungeStance(state,pose,k,scale=1,mirror=false,wide=0,crouch=0,shift=0){
  if(!(k>0))return;const L=PIKE_LUNGE,data=state.hammerLegData,g=state.global,target=state.primaryTarget;build(state.asset,state,pose);
  for(let side=0;side<2;side++){const left=side===0,foot=left?1:36,o=side*10;anklePoint(state,left,target);for(let q=0;q<3;q++){data[o+q]=target[q];data[o+3+q]=g[foot*16+12+q]-target[q];}matrixQuat(data,o+6,g,foot*16);}
  pose[33*10+1]-=L.drop*scale*k+crouch;if(shift)pose[33*10+2]+=shift;
  for(let side=0;side<2;side++){const left=side===0,o=side*10;target[0]=data[o]+(left?wide:-wide);target[1]=data[o+1];target[2]=data[o+2]+(left!==mirror?L.front:-L.back)*scale*k;solveLeg(state,pose,left,target,k,state.hammerLegSides[side]);}
}
const MOON_POSE={},MOON_ROW=new Float64Array(18);
// Moon Phase across records (moonbeam-view.ts MOONBEAM_HANDOVER, 2026-12-12; presentation only). The pose's channels in one
// row (side up forward yaw pitch roll twist hip lean free lunge stride shift w two wide aim spin), written by name.
function readMoonRow(P,R){R[0]=P.side;R[1]=P.up;R[2]=P.forward;R[3]=P.yaw;R[4]=P.pitch;R[5]=P.roll;R[6]=P.twist;R[7]=P.hip;R[8]=P.lean;R[9]=P.free;R[10]=P.lunge;R[11]=P.stride;R[12]=P.shift;R[13]=P.w;R[14]=P.two;R[15]=P.wide;R[16]=P.aim;R[17]=P.spin;}
function writeMoonRow(P,R){P.side=R[0];P.up=R[1];P.forward=R[2];P.yaw=R[3];P.pitch=R[4];P.roll=R[5];P.twist=R[6];P.hip=R[7];P.lean=R[8];P.free=R[9];P.lunge=R[10];P.stride=R[11];P.shift=R[12];P.w=R[13];P.two=R[14];P.wide=R[15];P.aim=R[16];P.spin=R[17];}
// state.moonT: [0] last frame posed, [1] its time, [2] its phase, [3] its record ms, [4] its source (0 carry, 1 a record,
// 2 the light step's tail), [5] blending in, [6] from when, [7] over how long, [8] a tail to come, [9] when its record ends,
// [10] its record ms, [11] its contact share. state.moonLast: the last frame's row; state.moonFrom: the row blended from.
// A new source (another record, the same one restarted, a record ending or cut short) whose last frame was still out (or
// another form) blends in from that frame; a re-render at the same time changes nothing.
function moonbeamHandover(state,P,move,form,D,p,type,cut,now){
 const X=state.moonT,L=state.moonLast,F=state.moonFrom,H=MOONBEAM_HANDOVER,R=MOON_ROW;readMoonRow(P,R);
 const live=X[0]===1&&now>=X[1]&&now-X[1]<=H.gap,later=live&&now>X[1];
 const fresh=type===1?X[4]!==1||state.moonSrcMove!==move||state.moonSrcForm!==form||X[3]!==D||p<X[2]-1e-6:type===2?X[4]===0:X[4]!==0;
 if(!live)X[5]=0;
 else if(later&&(fresh||state.moonSrcForm!==form)&&(L[13]>H.still||state.moonSrcForm!==form)){F.set(L);X[5]=1;X[6]=X[1];X[7]=cut&&type===1?Math.max(1,Math.min(H.ms,Number(P.cutReady)||H.ms)):H.ms;
  F[3]+=TAU*Math.round((R[3]-F[3])/TAU);F[17]+=TAU*Math.round((R[17]-F[17])/TAU);} // the blade's yaw and the body's spin the shorter way, chosen once
 if(X[5]===1){const u=(now-X[6])/X[7];if(u>=1)X[5]=0;else{const b=u<=0?0:u*u*(3-2*u);for(let j=0;j<18;j++)R[j]=F[j]+(R[j]-F[j])*b;writeMoonRow(P,R);}}
 L.set(R);X[0]=1;X[1]=now;X[2]=p;X[3]=D;X[4]=type;state.moonSrcMove=move;state.moonSrcForm=form;
}
// Moonbeam's second hand (Tim, 2026-12-09: swung two-handed). The right hand takes the grip below the left, on the pommel:
// its fist is the left's fist mirrored across the plane through the grip axis and the left hand's knuckles, slid toward the
// pommel by one hand's width, so both sets of knuckles face the same way. MOONBEAM_SUPPORT_GRIP is that placement of the
// right hand's grip node (Fist1.L, the left socket) in the frame of the left hand's weapon node (Weapon.R): `rot` (rows are
// the weapon frame's axes) and `at` (world units at the Close View height, divided by the pose's world scale). Fitted once to the imported Wayfarer with both fists made mirror images
// (tests/moonbeam-two-hand.test.ts measures the landing). MOONBEAM_SUPPORT_FIST: the right fist's joints and the left
// fist's joints they mirror (wrist, thumb, fingers): a local rotation (x,y,z,w) mirrors to (x,-y,-z,w).
export const MOONBEAM_SUPPORT_GRIP=Object.freeze({rot:Object.freeze([-1,0.00158,0.00058,-0.00134,-0.53651,-0.84389,-0.00102,-0.84389,0.53651]),at:Object.freeze([0.07569,-0.0027,-0.00454])});
const MOONBEAM_SUPPORT_FIST=Object.freeze([7,18,9,20,5,14,6,17,8,19]);
// Before the left hand is solved: keep the grip target where the right arm can still reach the pommel (alternating
// projections onto the two arms' reach), weighted by the two-handed share so the one-handed carry is never moved.
function moonbeamTwoHandReach(state,A,R,two){
 const g=state.global,q=state.primaryScratch,t=state.primaryTarget,G=MOONBEAM_SUPPORT_GRIP.at,fs=A.free*16,fe=A.freeElbow*16,fw=(A.left?18:7)*16,sh=A.shoulder*16;
 const Rf=hypot3(g[fe+12]-g[fs+12],g[fe+13]-g[fs+13],g[fe+14]-g[fs+14])+hypot3(g[fw+12]-g[fe+12],g[fw+13]-g[fe+13],g[fw+14]-g[fe+14]);
 qrot(q,56,q,20,G[0],G[1],G[2]); // the pommel offset turned by the wanted grip frame (q[20..23], set by the caller)
 const ws=state.worldScale>0?state.worldScale:1,ox=q[56]/ws,oy=q[57]/ws,oz=q[58]/ws,x0=t[0],y0=t[1],z0=t[2];
 for(let it=0;it<4;it++){
  let dx=t[0]+ox-g[fs+12],dy=t[1]+oy-g[fs+13],dz=t[2]+oz-g[fs+14],d=hypot3(dx,dy,dz),lim=Rf*.97;
  if(d>lim){const k=lim/d-1;t[0]+=dx*k;t[1]+=dy*k;t[2]+=dz*k;}
  dx=t[0]-g[sh+12];dy=t[1]-g[sh+13];dz=t[2]-g[sh+14];d=hypot3(dx,dy,dz);lim=R*.985;
  if(d>lim){const k=lim/d-1;t[0]+=dx*k;t[1]+=dy*k;t[2]+=dz*k;}
 }
 t[0]=x0+(t[0]-x0)*two;t[1]=y0+(t[1]-y0)*two;t[2]=z0+(t[2]-z0)*two;
}
// After the left hand is solved: the right hand to its place on the pommel (its fist mirrored), solved in state.other
// (the caller blends it in by the two-handed share). Leaves the target in primaryTarget; returns the miss.
function moonbeamSupportSolve(asset,state,pose){
 const o=state.other,g=state.global,F=state.sweepScratch,q=state.primaryScratch,t=state.primaryTarget,S=MOONBEAM_SUPPORT_GRIP,M=MOONBEAM_SUPPORT_FIST,w=16*16,rest=asset.rest;
 o.set(pose);
 for(let i=0;i<M.length;i+=2){const a=M[i]*10+3,b=M[i+1]*10+3;o[a]=rest[b];o[a+1]=-rest[b+1];o[a+2]=-rest[b+2];o[a+3]=rest[b+3];}
 const l0=hypot3(g[w],g[w+1],g[w+2])||1,l1=hypot3(g[w+4],g[w+5],g[w+6])||1,l2=hypot3(g[w+8],g[w+9],g[w+10])||1,ws=state.worldScale>0?state.worldScale:1;
 for(let j=0;j<3;j++)for(let c=0;c<3;c++)F[j*4+c]=g[w+c]/l0*S.rot[j]+g[w+4+c]/l1*S.rot[3+j]+g[w+8+c]/l2*S.rot[6+j];
 matrixQuat(q,20,F,0);
 for(let c=0;c<3;c++)t[c]=g[w+12+c]+(g[w+c]/l0*S.at[0]+g[w+4+c]/l1*S.at[1]+g[w+8+c]/l2*S.at[2])/ws;
 return solveArmFrame(state,o,true,t);
}
// The rapier's charge: the right arm reaches forward to aim (MOONBEAM_AIM_HAND), blended by its share.
function moonbeamAimHand(asset,state,pose,A,share){
 const o=state.other,g=state.global,t=state.primaryTarget,H=MOONBEAM_AIM_HAND,fs=A.free*16,fe=A.freeElbow*16,fw=(A.left?18:7)*16;
 const Rf=hypot3(g[fe+12]-g[fs+12],g[fe+13]-g[fs+13],g[fe+14]-g[fs+14])+hypot3(g[fw+12]-g[fe+12],g[fw+13]-g[fe+13],g[fw+14]-g[fe+14]);
 t[0]=g[fs+12]-A.sign*Rf*H.side;t[1]=g[fs+13]+Rf*H.up;t[2]=g[fs+14]+Rf*H.forward;
 o.set(pose);solveArm(state,o,!A.left,t,-A.sign*H.yaw,H.pitch);blend(pose,o,share);build(asset,state,pose);
}
// Moon Phase on the imported Wayfarer (moonbeam-view.ts sampleMoonbeamPose owns every channel). The grip frame is the
// blade frame turned half a turn about the hand's knuckle axis, so the blade leaves the fist on the thumb and index side
// and the pommel on the little-finger side, with the forearm behind it (never out of the back of the hand or the palm).
function moonbeamPose(asset,state,pose,profile,action,p,reducedMotion,speed=0,nowMs=0){
 const form=profile==='moonphase'?'empowered':'base',rec=action?.kind==='melee',X=state.moonT,now=Number(nowMs)||0;
 let move=rec?action.moonbeamMove:'slash1',D=Math.max(80,Number(action?.durationMs)||0),contact=action?.moonbeamContact,ph=p,cut=rec&&moonbeamCloseCut(move),type=rec?1:0,tail=rec?moonbeamTail(move,form):0;
 // Recoveries that run on past their record's end (moonbeam-view.ts MOONBEAM_TAIL): note where the record ends, then keep
 // sampling the move there once it has (the same form, nothing else begun). A keyed move (the dash) plays `keep` of itself
 // over its record and the rest in its tail.
 if(rec){if(tail>0){X[8]=1;X[9]=now+(1-p)*D;X[10]=D;X[11]=Number.isFinite(contact)?contact:NaN;state.moonTailMove=move;state.moonTailForm=form;}else X[8]=0;}
 else if(X[8]===1&&state.moonTailForm===form&&now>=X[9]-1&&now<X[9]+(tail=moonbeamTail(state.moonTailMove,form))){move=state.moonTailMove;D=X[10];contact=X[11];ph=1+Math.max(0,now-X[9])/D;cut=moonbeamCloseCut(move);type=2;}
 else{X[8]=0;tail=0;}
 const KT=tail>0&&!cut?MOONBEAM_TAIL[move]:null,keyed=KT?(ph<=1?KT.keep*ph:KT.keep+(1-KT.keep)*Math.min(1,(ph-1)*D/tail)):rec&&!cut?p:0;
 // A tap or the light step is a Close View cut (moonbeam-view.ts applyMoonbeamCut): its carry, swung round the cut's plane.
 const walk=Math.max(0,Math.min(1,(Number(speed)||0)/1.6)),P=sampleMoonbeamPose(move,form,keyed,contact,MOON_POSE,walk),A=heldArm('moonbeam'),m=A.sign,body=reducedMotion?.5:1;
 if(cut)applyMoonbeamCut(P,move,form,ph,D,contact,true);else{P.hip=0;P.shift=0;}
 state.moonCutPhase=cut?P.cutPhase:''; // the blade trail follows the strike (close-view.ts moonbeamTrailActive)
 moonbeamHandover(state,P,move,form,D,p,type,cut,now);
 if(P.spin&&!reducedMotion)state.sweepSpin=P.spin*m; // the whole body turns (as the Great Sweep's spin)
 if(P.lunge>0&&walk<1){const W=P.wide*(1-walk)*body;lungeStance(state,pose,P.lunge*(1-walk)*body,P.stride,true,MOONBEAM_STANCE.wide*W,MOONBEAM_STANCE.crouch*W,P.shift*(1-walk)*body);}
 if(P.hip)rotateY(pose,28,-P.hip*m*body); // the hips lead the turn into the cut
 rotateY(pose,27,-P.twist*m*body);rotateX(pose,24,P.lean*body); // twist + brings the sword shoulder forward
 if(P.free){rotateX(pose,A.free,P.free*body);rotateZ(pose,A.free,-.35*P.free*m*body);rotateX(pose,A.freeElbow,-.5*P.free*body);}
 build(asset,state,pose);
 const g=state.global,sh=A.shoulder*16,e=A.elbow*16,w=A.wrist*16,t=state.primaryTarget,R=hypot3(g[e+12]-g[sh+12],g[e+13]-g[sh+13],g[e+14]-g[sh+14])+hypot3(g[w+12]-g[e+12],g[w+13]-g[e+13],g[w+14]-g[e+14]);
 t[0]=g[sh+12]+R*P.side*m;t[1]=g[sh+13]+R*P.up;t[2]=g[sh+14]+R*P.forward;
 // Blade frame Ry(yaw-90deg)*Rz(pitch)*Rx(roll), then the grip's half turn about socket Y: socket -X runs up the blade.
 const q=state.primaryScratch,h=(P.yaw*m-Math.PI/2)/2,hs=Math.sin(h),hc=Math.cos(h),ps=Math.sin(P.pitch/2),pc=Math.cos(P.pitch/2),rs=Math.sin(P.roll*m/2),rc=Math.cos(P.roll*m/2);
 const ax=hs*ps,ay=hs*pc,az=hc*ps,aw=hc*pc,bx=aw*rs+ax*rc,by=ay*rc+az*rs,bz=az*rc-ay*rs,bw=aw*rc-ax*rs;
 q[20]=-bz;q[21]=bw;q[22]=bx;q[23]=-by;
 const two=P.two>0?P.two:0,W=state.sweepScratch;
 if(two>0)moonbeamTwoHandReach(state,A,R,two);
 W[16]=t[0];W[17]=t[1];W[18]=t[2];for(let k=0;k<4;k++)W[12+k]=q[20+k]; // the left hand's target and grip frame, kept across the passes below
 let r=0;
 // Two-handed: solve the left hand, then the right on the pommel; if the right falls short, move both by its miss and
 // solve again (at most three passes), so both hands land. One-handed: a single pass.
 for(let pass=0;pass<3;pass++){
  t[0]=W[16];t[1]=W[17];t[2]=W[18];for(let k=0;k<4;k++)q[20+k]=W[12+k];
  r=solveArmFrame(state,pose,A.left,t);
  if(r>2e-3){ // past full reach: draw the point back along the shoulder line by the miss, so the grip lands on it
   const dx=t[0]-g[sh+12],dy=t[1]-g[sh+13],dz=t[2]-g[sh+14],k=Math.max(0,1-r/(hypot3(dx,dy,dz)||1));
   t[0]=g[sh+12]+dx*k;t[1]=g[sh+13]+dy*k;t[2]=g[sh+14]+dz*k;r=solveArmFrame(state,pose,A.left,t);}
  if(!(two>0))break;
  const r2=moonbeamSupportSolve(asset,state,pose);
  if(r2<=1e-3||pass===2){if(two>=1)r=Math.max(r,r2);break;}
  const o=6*16;W[16]+=g[o+12]-t[0];W[17]+=g[o+13]-t[1];W[18]+=g[o+14]-t[2]; // t holds the right hand's target here
 }
 if(two>0){if(two>=1)pose.set(state.other);else blend(pose,state.other,two);build(asset,state,pose);}
 else if(P.aim>0)moonbeamAimHand(asset,state,pose,A,P.aim*(1-walk));
 state.primaryGripResidual=r;state.clip=profile==='moonphase'?'derived-moonphase':'derived-moonbeam';state.clipTime=p;
}
function primaryPose(state,pose,profile,p,step=1){
  step=Number.isInteger(step)&&step>=1&&step<=3?step:1;
  const commit=p<.12?smoothstep(p/.12):p<=.40?1:1-smoothstep((p-.40)/.60);
  const travel=smoothstep((p-.12)/.28),cut=PRIMARY_CUTS[step-1],pike=profile==='cinder-pike';
  // Torso commitment and a free-arm counterbalance leave the independent source feet alone.
  if(commit>0){if(pike){const L=PIKE_LUNGE,T=PIKE_THRUST[step-1],k=commit*(.55+.45*smoothstep((p-.14)/.16));lungeStance(state,pose,commit,T.lunge);rotateY(pose,27,L.turn*commit);const u=commit*state.standShare,S=HERO_STAND;rotateX(pose,27,L.lean*k+S.spine*u);rotateX(pose,24,L.chest*k+S.chest*u);rotateX(pose,4,-L.look*k+S.neck*u);}else{rotateY(pose,27,cut.twist*commit);rotateX(pose,24,(step===3?.15:.07)*commit);rotateX(pose,4,-.05*commit);rotateX(pose,12,-.28*commit);rotateZ(pose,12,-cut.twist*.4*commit);}}
  build(state.asset,state,pose);
  const t=state.primaryTarget,g=state.global,ls=12*16,le=11*16,lw=7*16,rs=22*16,re=21*16,rw=18*16,rg=16*16;
  const leftReach=hypot3(g[le+12]-g[ls+12],g[le+13]-g[ls+13],g[le+14]-g[ls+14])+hypot3(g[lw+12]-g[le+12],g[lw+13]-g[le+13],g[lw+14]-g[le+14]);
  const rightReach=hypot3(g[re+12]-g[rs+12],g[re+13]-g[rs+13],g[re+14]-g[rs+14])+hypot3(g[rw+12]-g[re+12],g[rw+13]-g[re+13],g[rw+14]-g[re+14]);
  const reach=Math.min(leftReach,rightReach),cx=(g[ls+12]+g[rs+12])/2,cy=(g[ls+13]+g[rs+13])/2,cz=(g[ls+14]+g[rs+14])/2;
  if(pike){
    // A single raised diagonal shaft joins both hands across the torso (the carry). Each accepted
    // thrust (Tim, 2026-11-13: "three thrusts... lunge stance... both hands on the shaft one in
    // front of the other... leaning into a forward stab") levels the shaft forward at the waist,
    // draws it back a little, then drives it out over the lunge and returns to the same carry.
    const T=PIKE_THRUST[step-1],draw=p<.12?smoothstep(p/.12):1-smoothstep((p-.12)/.10),stab=smoothstep((p-.14)/.16)*(1-smoothstep((p-.44)/.40));
    const C=PIKE_CARRY,yaw=C.yaw*(1-commit)+T.yaw*commit;
    const pitch=C.pitch*(1-commit)+T.pitch*commit;
    const nx=Math.sin(yaw)*Math.cos(pitch),ny=Math.sin(pitch),nz=Math.cos(yaw)*Math.cos(pitch),half=reach*.23;
    const x=cx+C.side*(1-commit)+(C.hip+T.side)*commit;
    const y=cy+(C.height*(1-commit)+(T.height-.36)*commit)*reach,z=cz+(C.forward*(1-commit)+(.22+T.base-PIKE_LUNGE.draw*draw+T.drive*stab)*commit)*reach;
    t[0]=x-nx*half;t[1]=y-ny*half;t[2]=z-nz*half;const rr=solveArm(state,pose,false,t,yaw,pitch);
    t[0]=x+nx*half;t[1]=y+ny*half;t[2]=z+nz*half;const lr=solveArm(state,pose,true,t,yaw,pitch);
    state.primaryGripResidual=Math.max(rr,lr);state.clip='derived-polearm-thrust';
  }else{
    // Low one-hand hip carry. Source hand travel supplies the walking bob; the floor bound
    // keeps the unchanged gladius length clear without resizing the weapon or body.
    const carryX=g[rs+12]-.08,carryY=Math.max(g[rs+13]-rightReach*.80,state.minY+state.referenceHeight*.52),carryZ=g[rs+14]+.06+.04*Math.tanh((g[rg+14]-g[rs+14])*3);
    const yaw=-.20+(cut.yawA+(cut.yawB-cut.yawA)*travel+.20)*commit;
    const pitch=-.70+(cut.pitchA+(cut.pitchB-cut.pitchA)*travel+.70)*commit;
    t[0]=carryX+(cx+cut.side-carryX)*commit;t[1]=carryY+(cy-reach*.44-carryY)*commit;t[2]=carryZ+(cz+reach*.46-carryZ)*commit;
    state.primaryGripResidual=solveArm(state,pose,false,t,yaw,pitch);state.clip='derived-onehand-gladius';
  }
  state.clipTime=p;state.primaryStep=step;
}

// The Blade's cut (BLADE_CUTS): solved on a copy at full commitment, then blended over the carry by `commit` (0 at rest, 1 through
// the cut); `angle` is the blade's angle from her facing (radians, the swing's own), `along` how far through the cut (0..1).
function bladeCutPose(state,pose,angle,commit,along,step=1){
  step=Number.isInteger(step)&&step>=1&&step<=3?step:1;const C=BLADE_CUTS[step-1],P=BLADE_POSE,o=state.other;
  if(!(commit>0)){state.primaryGripResidual=0;state.clip='derived-blade-cut';state.clipTime=0;state.primaryStep=step;return;}
  o.set(pose);
  const tw=Math.max(-.7,Math.min(.7,angle*C.twist))*P.sideSign;rotateY(o,27,tw*.55);rotateY(o,24,tw*.45);rotateX(o,24,C.lean);rotateX(o,27,C.lean*.5);
  build(state.asset,state,o);
  const g=state.global,ls=12*16,rs=22*16,re=21*16,rw=18*16,t=state.primaryTarget;
  const reach=hypot3(g[re+12]-g[rs+12],g[re+13]-g[rs+13],g[re+14]-g[rs+14])+hypot3(g[rw+12]-g[re+12],g[rw+13]-g[re+13],g[rw+14]-g[re+14]);
  const cx=(g[ls+12]+g[rs+12])/2,cy=(g[ls+13]+g[rs+13])/2,cz=(g[ls+14]+g[rs+14])/2,u=clamp(along),h=C.height[0]+(C.height[1]-C.height[0])*u,pitch=C.pitch[0]+(C.pitch[1]-C.pitch[0])*u;
  const sx=Math.sin(angle)*P.sideSign,sz=Math.cos(angle),r=C.radius*reach*Math.cos(Math.max(-1.2,Math.min(1.2,pitch))*.35);
  t[0]=cx+sx*r;t[1]=cy+h*reach;t[2]=cz+sz*r;
  state.primaryGripResidual=solveArm(state,o,false,t,P.yawSign*angle+P.yawOffset,P.pitchSign*pitch);
  if(C.roll)rotateX(o,16,C.roll); // the weapon socket's own +X is the blade's length: turned about it, the edge faces the stroke
  blend(pose,o,commit);build(state.asset,state,pose);
  state.clip='derived-blade-cut';state.clipTime=u;state.primaryStep=step;
}

// The Charnel Censer (charnel-censer.ts; Tim, 2026-12-30: the visual passes, "a AAA feel"): her own poses for each move, driven by
// charnel-censer-rig.ts censerMotion through close-view.ts (input.censerMode, censerAlong, censerCommit, censerAngle: the move's
// angle relative to her yaw, as the Blade's cut). The censer is held on the weapon socket (as every one-handed primary) and its chain
// and thurible hang from that socket (charnel-censer-cv.ts), so the arm is the whole silhouette: WHIRL / BACKWHIRL a wrist-and-shoulder
// circle out in front, the torso turning with it and the weight shifting; DROP raised high overhead (arched back), then slammed down with
// a bent knee; SPIN the arm out and up, the chest turned with the orbit (CONE: swung side to side ahead); the CHARGE's wind-ups (small:
// low at her side; medium: drawn back at the shoulder; full: lassoed over her head); SLAM two-handed, both fists high, then smashed
// down with both knees bent; SWEEP across the front; BURST driven down. Each row: `h` the hand's height against the shoulder line, `r`
// its distance out (both in arm reaches), `tw` the torso's turn as a share of the angle, `lean` the chest's bow, `knee` the lunge.
// Presentation only.
export const CENSER_POSES = Object.freeze({
  whirl: Object.freeze({ h: -.04, bob: .12, r: .64, tw: .38, lean: .1, knee: .15 }),
  backwhirl: Object.freeze({ h: -.04, bob: .12, r: .64, tw: .38, lean: .1, knee: .15 }),
  spin: Object.freeze({ h: .34, bob: 0, r: .82, tw: .55, lean: -.04, knee: .2 }),
  cone: Object.freeze({ h: .04, bob: .05, r: .76, tw: .42, lean: .08, knee: .1 }),
  sweep: Object.freeze({ h: -.12, bob: 0, r: .72, tw: .5, lean: .14, knee: .35 }),
});
const CENSER_DROP_WIND = (() => { const d = PRIMARY_SWINGS['charnel-censer'].steps[2]; return d.windupMs / (d.windupMs + d.activeMs); })(); // the drop's wind-up over its wind-up and strike (melee-swing.ts)
function censerPose(state,pose,mode,along,commit,angle,reduce=false){
  const k=clamp(commit),u=clamp(along);if(!(k>0)||!mode){state.primaryGripResidual=0;return false;}
  const o=state.other;o.set(pose);const P=BLADE_POSE,two=mode==='slam';
  let th=Number.isFinite(angle)?angle:0,h=0,r=.6,tw=0,lean=0,knee=0;const row=CENSER_POSES[mode];
  if(row){h=row.h+(reduce?0:row.bob*Math.sin(u*Math.PI*4));r=row.r;tw=th*row.tw;lean=row.lean;knee=row.knee;}
  else if(mode==='drop'){const W=CENSER_DROP_WIND,up=u<W,a=smoothstep(up?u/W:(u-W)/(1-W));th=0;if(up){h=-.1+.72*a;r=.24;lean=-.18*a;}else{h=.62-1.1*a;r=.24+.42*a;lean=-.18+.46*a;knee=a;}} // raised through the wind-up, down through the strike: it lands on the hit (along 1 at contact)
  else if(mode==='charge-small'){th=-1.1+.25*Math.sin(angle);h=-.38;r=.5;tw=-.25;lean=.05;knee=.25;}
  else if(mode==='charge-medium'){th=-2.2;h=.12;r=.46;tw=-.55;lean=-.04;knee=.3;}
  else if(mode==='charge-full'){h=.66;r=.22;tw=.15*Math.sin(angle);lean=-.14;knee=.2;}
  else if(mode==='slam'){th=0;if(u<.1){const a=smoothstep(u/.1);h=.5+.18*a;r=.16;lean=-.2-.04*a;}else{const a=smoothstep((u-.1)/.16);h=.68-1.16*a;r=.16+.48*a;lean=-.24+.6*a;knee=1.2*a;}} // from the full charge's lift: a short gather, then the smash on the blow
  else if(mode==='burst'){th=0;if(u<.1){h=.3;r=.26;lean=-.08;}else{const a=smoothstep((u-.1)/.16);h=.3-.8*a;r=.26+.3*a;lean=.3*a;knee=.8*a;}}
  const turn=Math.max(-.9,Math.min(.9,tw))*P.sideSign;if(turn){rotateY(o,28,turn*.35);rotateY(o,27,turn*.45);rotateY(o,24,turn*.3);}
  if(lean){rotateX(o,27,lean*.5);rotateX(o,24,lean*.5);}
  if(knee>0)lungeStance(state,o,Math.min(1.2,knee)*.8);
  build(state.asset,state,o);
  const g=state.global,ls=12*16,rs=22*16,re=21*16,rw=18*16,t=state.primaryTarget;
  const reach=hypot3(g[re+12]-g[rs+12],g[re+13]-g[rs+13],g[re+14]-g[rs+14])+hypot3(g[rw+12]-g[re+12],g[rw+13]-g[re+13],g[rw+14]-g[re+14]);
  const cx=(g[ls+12]+g[rs+12])/2,cy=(g[ls+13]+g[rs+13])/2,cz=(g[ls+14]+g[rs+14])/2,sx=Math.sin(th)*P.sideSign,sz=Math.cos(th);
  t[0]=cx+sx*r*reach+(two?-.04:0);t[1]=cy+h*reach;t[2]=cz+sz*r*reach;
  const pitch=Math.max(-1.2,Math.min(1.2,h*1.4));state.primaryGripResidual=solveArm(state,o,false,t,P.yawSign*th+P.yawOffset,P.pitchSign*pitch);
  if(two){t[0]=cx+sx*r*reach+.08;solveArm(state,o,true,t,P.yawSign*th+P.yawOffset,P.pitchSign*pitch);} // the Slam: both hands on the grip
  blend(pose,o,k);build(state.asset,state,pose);
  state.clip='derived-censer';state.clipTime=u;return true;
}

// The Rampart Staff (rampart-staff.ts; Tim, 2026-12-18: "carried across his body with both hands... uses his staff for all the
// things"): a Bo staff always in both hands, solved as the pike's shaft is (one line through both grips), never one-handed and
// never on the back. Each pose is the shaft's yaw (radians, model space: ~a quarter turn lays it across the chest) and pitch, and
// its middle's height below the shoulder line and its distance forward (shares of arm reach); `twist` turns the chest with it.
// CARRY: a diagonal across the body. GUARD (the Ironwood Guard, and the brace while a charge is held): level across the chest.
// The moves are sampled along their own swing (`along` 0..1, close-view.ts staffHeroSwing reads the live swing, as the Blade's cut):
// SPIN, the staff level over her head turning a whole turn (its tips draw the spin's ring); TWIST, level at the waist, swept across
// the front from one side to the other (both ends whip across); SLAM, raised high and brought down in front; GROUNDSWELL, low and
// turning a whole turn; STONEWAKE, lifted overhead, then driven down into the ground. OVERHEAD (phase 2, the Skull Clamp's great
// blasts): lifted level over her head in both hands. Presentation only.
export const STAFF_POSES = Object.freeze({
  carry: Object.freeze({ yaw: 1.40, pitch: .9, height: -.34, forward: .40, twist: 0 }),
  guard: Object.freeze({ yaw: 1.57, pitch: .06, height: -.14, forward: .46, twist: 0 }),
  overhead: Object.freeze({ yaw: 1.57, pitch: .04, height: .42, forward: .14, twist: 0 }),
});
const STAFF_SAMPLE = { yaw: 0, pitch: 0, height: 0, forward: 0, twist: 0, lean: 0 };
export function sampleStaffMove(mode, along, out = STAFF_SAMPLE) {
  const u = clamp(along), e = smoothstep(u), TAU = Math.PI * 2;
  out.lean = 0;
  if (mode === 'spin') { out.yaw = 1.57 + TAU * e; out.pitch = .05; out.height = .26; out.forward = .16; out.twist = .22 * Math.sin(TAU * e); }
  else if (mode === 'twist') { out.yaw = 1.25 - 2.3 * e; out.pitch = .02; out.height = -.14; out.forward = .5 + .16 * Math.sin(Math.PI * u); out.twist = .85 - 1.7 * e; out.lean = .06; } // 2026-12-19: the whole body turns through the twist
  else if (mode === 'slam') { const lift = smoothstep(u / .3), d = u < .45 ? 0 : smoothstep((u - .45) / .35); out.yaw = .12; out.pitch = 1.05 + .42 * lift - 1.5 * d; out.height = .2 + .48 * lift - .86 * d; out.forward = .18 - .08 * lift + .5 * d; out.twist = -.08; out.lean = -.2 * lift * (1 - d) + .24 * d; } // 2026-12-19: lifted high overhead (arched back), then brought down hard (bowed in)
  else if (mode === 'groundswell') { out.yaw = 1.57 + TAU * e; out.pitch = -.18; out.height = -.44; out.forward = .30; out.twist = .18 * Math.sin(TAU * e); }
  else if (mode === 'stonewake') { const d = u < .45 ? 0 : smoothstep((u - .45) / .3); out.yaw = .1; out.pitch = 1.35 - 1.85 * d; out.height = .52 - .98 * d; out.forward = .16 + .44 * d; out.twist = 0; }
  else { const K = STAFF_POSES[mode] || STAFF_POSES.carry; out.yaw = K.yaw; out.pitch = K.pitch; out.height = K.height; out.forward = K.forward; out.twist = K.twist; }
  return out;
}
const STAFF_BASE = { yaw: 0, pitch: 0, height: 0, forward: 0, twist: 0, lean: 0 };
function staffPose(state,pose,mode,along,commit,guard=false){
  const B=sampleStaffMove(guard==='overhead'?'overhead':guard?'guard':'carry',0,STAFF_BASE),k=clamp(commit),M=mode?sampleStaffMove(mode,along):B;
  const yaw=B.yaw+(M.yaw-B.yaw)*k,pitch=B.pitch+(M.pitch-B.pitch)*k,height=B.height+(M.height-B.height)*k,forward=B.forward+(M.forward-B.forward)*k,twist=B.twist+(M.twist-B.twist)*k,lean=(M.lean||0)*k;
  if(twist){rotateY(pose,28,twist*.35);rotateY(pose,27,twist*.45);rotateY(pose,24,twist*.35);} // the hips lead, the chest follows
  if(lean){rotateX(pose,27,lean*.5);rotateX(pose,24,lean*.5);}
  build(state.asset,state,pose);
  const t=state.primaryTarget,g=state.global,ls=12*16,le=11*16,lw=7*16,rs=22*16,re=21*16,rw=18*16;
  const reach=Math.min(hypot3(g[le+12]-g[ls+12],g[le+13]-g[ls+13],g[le+14]-g[ls+14])+hypot3(g[lw+12]-g[le+12],g[lw+13]-g[le+13],g[lw+14]-g[le+14]),hypot3(g[re+12]-g[rs+12],g[re+13]-g[rs+13],g[re+14]-g[rs+14])+hypot3(g[rw+12]-g[re+12],g[rw+13]-g[re+13],g[rw+14]-g[re+14]));
  const cx=(g[ls+12]+g[rs+12])/2,cy=(g[ls+13]+g[rs+13])/2,cz=(g[ls+14]+g[rs+14])/2;
  const nx=Math.sin(yaw)*Math.cos(pitch),ny=Math.sin(pitch),nz=Math.cos(yaw)*Math.cos(pitch),half=reach*.24,x=cx,y=cy+height*reach,z=cz+forward*reach;
  t[0]=x-nx*half;t[1]=y-ny*half;t[2]=z-nz*half;const rr=solveArm(state,pose,false,t,yaw,pitch);
  t[0]=x+nx*half;t[1]=y+ny*half;t[2]=z+nz*half;const lr=solveArm(state,pose,true,t,yaw,pitch);
  state.primaryGripResidual=Math.max(rr,lr);state.clip=mode?`derived-staff-${mode}`:guard==='overhead'?'derived-staff-overhead':guard?'derived-staff-guard':'derived-staff-carry';state.clipTime=clamp(along);
}
// The Skull Clamp's head motions (skull-clamp.ts head.kind; `u` 0..1 through the move): THRUST (Mind Lance) the head driven forward
// and back, TILT (Recoil Wave) a sharp sideways cant, NOD (Ring Pulse, Perform) a deep nod, RAISE (a Coda) the head thrown back
// to the sky, then forward. Neck (4) and head (3) only, so the hands keep the weapon. Reduced motion: a third of it.
export const CLAMP_HEAD_POSES = Object.freeze({ thrust: Object.freeze({ neck: .32, head: .18 }), tilt: Object.freeze({ roll: .42, head: .1 }), nod: Object.freeze({ neck: .38, head: .3 }), raise: Object.freeze({ neck: -.42, head: -.3, drive: .5 }) });
function clampHeadPose(pose,kind,u,still){
  const K=CLAMP_HEAD_POSES[kind];if(!K)return;const q=still?.33:1,hit=u<.3?smoothstep(u/.3):1-smoothstep((u-.3)/.7);
  if(kind==='thrust'){rotateX(pose,4,K.neck*hit*q);rotateX(pose,3,-K.head*hit*q);}
  else if(kind==='tilt'){rotateZ(pose,4,K.roll*hit*q);rotateX(pose,3,K.head*hit*q);}
  else if(kind==='nod'){rotateX(pose,4,K.neck*hit*q);rotateX(pose,3,K.head*hit*q);}
  else if(kind==='raise'){const back=u<.45?smoothstep(u/.45):1-smoothstep((u-.45)/.55),drive=u<.45?0:Math.sin(Math.PI*(u-.45)/.55);rotateX(pose,4,(K.neck*back+K.drive*drive*.5)*q);rotateX(pose,3,(K.head*back+K.drive*drive*.3)*q);}
}
function cleaverFourPose(state,pose,p,stage){
  const A=CLEAVER_ARM,m=A.sign,cut=cleaverCutMotion(stage,p),w=cut.weight;
  if(w>0){rotateY(pose,27,m*cut.twist);rotateX(pose,24,(.10-.05*cut.rise)*w);rotateX(pose,4,-.045*w);rotateX(pose,A.free,-.28*w);rotateZ(pose,A.free,m*cut.twist*.4);}
  build(state.asset,state,pose);
  const g=state.global,s=A.shoulder*16,e=A.elbow*16,h=A.wrist*16,grip=A.grip*16,t=state.primaryTarget;
  const reach=hypot3(g[e+12]-g[s+12],g[e+13]-g[s+13],g[e+14]-g[s+14])+hypot3(g[h+12]-g[e+12],g[h+13]-g[e+13],g[h+14]-g[e+14]);
  const carryX=g[s+12]+m*.08,carryY=Math.max(g[s+13]-reach*.80,state.minY+state.referenceHeight*.52),carryZ=g[s+14]+.06+.04*Math.tanh((g[grip+14]-g[s+14])*3);
  t[0]=carryX+(g[s+12]+m*cut.side-carryX)*w;
  t[1]=carryY+(g[s+13]-reach*(.58-.36*cut.rise)-carryY)*w;
  t[2]=carryZ+(g[s+14]+reach*.48-carryZ)*w;
  state.primaryGripResidual=solveArm(state,pose,A.left,t,m*(.20+(cut.yaw-.20)*w),-.70+(cut.pitch+.70)*w);
  state.clip='derived-left-cleaver-four';state.clipTime=p;state.primaryStep=stage?.step||1;
}

function choreographedCleaverPose(state, pose, frame, reducedMotion) {
  const load = reducedMotion ? .55 : 1, A = CLEAVER_ARM, m = A.sign;
  rotateY(pose, 28, m * frame.twist * .36 * load);
  rotateY(pose, 27, m * frame.twist * .64 * load);
  rotateX(pose, 24, frame.lean * load);
  rotateY(pose, 4, -m * frame.twist * .32 * load);
  rotateX(pose, A.free, -frame.lean * .65 * load);
  build(state.asset, state, pose);
  const g = state.global, shoulder = A.shoulder * 16, elbow = A.elbow * 16, wrist = A.wrist * 16, grip = A.grip * 16, target = state.primaryTarget;
  const reach = hypot3(g[elbow+12]-g[shoulder+12],g[elbow+13]-g[shoulder+13],g[elbow+14]-g[shoulder+14]) +
    hypot3(g[wrist+12]-g[elbow+12],g[wrist+13]-g[elbow+13],g[wrist+14]-g[elbow+14]);
  // Start at the existing gait-driven carry. Blend the rig-specific offset away
  // as the hand leaves the hip, so the authored endpoints keep their full reach.
  const carry = cleaverCarryFrame();
  const leaveCarry = smoothstep(hypot3(frame.side - carry.side, frame.up - carry.up, frame.forward - carry.forward) / .45);
  const carryX = g[shoulder+12] + m * .08;
  const carryY = Math.max(g[shoulder+13] - reach * .80, state.minY + state.referenceHeight * .52);
  const carryZ = g[shoulder+14] + .06 + .04 * Math.tanh((g[grip+14] - g[shoulder+14]) * 3);
  target[0] = carryX + (g[shoulder+12] + m * frame.side * reach - carryX) * leaveCarry;
  target[1] = carryY + (g[shoulder+13] + frame.up * reach - carryY) * leaveCarry;
  target[2] = carryZ + (g[shoulder+14] + frame.forward * reach - carryZ) * leaveCarry;
  state.primaryGripResidual = solveArm(state, pose, A.left, target, m * frame.yaw, frame.pitch);
  state.clip = 'derived-choreographed-cleaver';
}

// Reachable source-space targets for the resolved free hand. The weapon hand remains
// whatever carry/attack layer established; this solver runs last so casting never
// yanks an accepted weapon socket off its grip.
const CAST_HAND_TARGETS=Object.freeze({
  'focus-forward':Object.freeze([.05,.02,.42,-.10,.10,0.025,0.005,0.07]),'fan-release':Object.freeze([.18,.05,.38,-.30,.18,0.065,0.015,0.045]),
  'outward-ring':Object.freeze([.48,-.04,.22,-.65,.05,0.075,-0.01,0.02]),'raised-orb':Object.freeze([.12,.38,.18,-.15,-.45,0.02,0.06,-0.025]),'form-rise':Object.freeze([.18,.34,.14,-.25,-.38,0.015,0.055,0.005]),
  compression:Object.freeze([-.12,-.13,.30,.35,.08,-0.045,-0.035,0.015]),'orbit-gather':Object.freeze([-.08,-.08,.34,.25,.15,-0.03,0.025,0.035]),
  'time-ward':Object.freeze([-.10,-.10,.34,.42,-.05,-0.025,0.015,0.03]),'crossed-ward':Object.freeze([-.16,-.16,.30,.55,-.10,-0.04,0.02,0.025]),'body-ward':Object.freeze([-.20,-.04,.28,.62,-.05,-0.025,0.025,0.02]),
  'dusk-split':Object.freeze([.46,-.08,.20,-.75,.02,0.075,-0.01,0.025]),'dusk-swap':Object.freeze([.34,.02,.35,-.55,.14,0.055,0.02,0.035]),'rift-fold':Object.freeze([.36,.04,.38,-.58,.18,0.06,0.015,0.04]),
  'fighting-stance':Object.freeze([.06,-.12,.35,-.12,.22,0.015,-0.015,0.05]),'weapon-imbue':Object.freeze([-.12,-.22,.24,.38,.12,-0.025,-0.025,0.035]),'power-draw':Object.freeze([-.08,-.12,.28,.30,.05,-0.035,-0.02,0.03]),
  'flow-forward':Object.freeze([.12,-.02,.40,-.22,.16,0.035,-0.005,0.06]),acceleration:Object.freeze([.18,-.06,.38,-.30,.18,0.05,0.005,0.05]),'orbit-launch':Object.freeze([.10,.08,.44,-.18,.20,0.03,0.04,0.065]),
  'traversal-brace':Object.freeze([.20,.12,.30,-.32,-.05,0.035,0.04,0.025]),
});
function castPose(state,pose,profile,p,sourceLeft=true){
  const spec=CAST_HAND_TARGETS[profile];if(!spec)return;
  const commit=p<=.08?smoothstep(p/.08):p<.62?1:1-smoothstep((p-.62)/.38);if(!(commit>0))return;
  build(state.asset,state,pose);const g=state.global,s=(sourceLeft?12:22)*16,grip=(sourceLeft?6:16)*16,t=state.primaryTarget,follow=Math.sin(Math.PI*clamp((p-.08)/.54)),side=sourceLeft?1:-1;
  // Immediate spell release remains authoritative. Only the free arm follows through,
  // then retracts; its shoulder and neck counterbalance never move the held grip. The 2026-11-11
  // cast gesture leads with the free shoulder and the head only: the chest is a held-arm ancestor.
  const tail=1-p,flow=16*p*p*tail*tail;
  const x=g[s+12]+(spec[0]+spec[5]*flow)*side,y=g[s+13]+spec[1]+follow*.035+spec[6]*flow,z=g[s+14]+spec[2]+follow*.045+spec[7]*flow;
  t[0]=g[grip+12]+(x-g[grip+12])*commit;t[1]=g[grip+13]+(y-g[grip+13])*commit;t[2]=g[grip+14]+(z-g[grip+14])*commit;
  rotateX(pose,sourceLeft?13:23,-.05*flow*commit);rotateY(pose,sourceLeft?13:23,-side*.10*flow*commit);rotateZ(pose,sourceLeft?13:23,-side*.07*flow*commit);rotateY(pose,4,-side*.045*flow*commit);rotateX(pose,4,.03*flow*commit);
  solveArm(state,pose,sourceLeft,t,spec[3]*commit*side,spec[4]*commit);
}

// The cast flourish (Tim, 2026-11-15: "slightly more flourish... a fuller arm arc/wrist turn, slight follow-through"): over the
// solved free arm of castPose, the wrist turns open through the release and rolls back, the upper arm's arc swings a little wider,
// and after the release the forearm follows through and settles. Hands and wrists trail the shoulder (`lag`). Presentation only:
// it runs after the arm is solved, never moves the held grip, and is zero at both ends of the cast's own clock.
const CAST_FLOURISH = Object.freeze({ arc: .10, wrist: .42, palm: .22, follow: .12, lag: .07, reduced: .5 });
function castFlourish(pose,p,sourceLeft,reducedMotion){
  const F=CAST_FLOURISH,side=sourceLeft?1:-1,k=reducedMotion?F.reduced:1,u=clamp((p-F.lag)/(1-F.lag)),turn=Math.sin(Math.PI*clamp(u/.62)),settle=u>.45?Math.sin(Math.PI*clamp((u-.45)/.55)):0,arc=Math.sin(Math.PI*clamp(p/.7));
  if(!(turn>0||settle>0||arc>0))return;
  rotateZ(pose,sourceLeft?12:22,-side*F.arc*arc*k);
  rotateY(pose,sourceLeft?7:18,side*F.wrist*turn*k);rotateX(pose,sourceLeft?7:18,-F.palm*turn*k);
  rotateX(pose,sourceLeft?11:21,-F.follow*settle*k);
}
// A spell's cast (castPose, unchanged: its reach and timing are the release's) with the flourish over the solved arm. Unknown
// future profiles stay neutral.
function castBlend(state,profile,p,sourceLeft,reducedMotion){
  if(!CAST_HAND_TARGETS[profile])return;
  castPose(state,state.pose,profile,p,sourceLeft);castFlourish(state.pose,p,sourceLeft,reducedMotion);
}
// Aerial Step's cast (Tim, 2026-11-15: "leans slightly and sweeps both arms back behind him, palms facing down (not fully
// extended), then returns to normal"), in both views (the standard view draws this same rig). An anticipation (the chest lifts,
// the arms draw a touch forward and the hips sink), then the sweep: the shoulders lead, the forearms and hands trail by `lag`, the
// torso leans in over a small hip shift; a hold; and an eased return with a slight forward follow-through. Over the cast's clock
// (ACTION_MOTION.castMs); when the cast is cut short (a dodge, a blow, an attack) the last pose eases out over `outMs` instead of
// popping. The carried weapon is put away for it (AERIAL_HANDS_FREE, below), so both arms sweep and the torso leans whatever is
// carried (`keep`, a held arm left still, is kept for the shape's callers but no longer used). Runtime only on the pose state (aerialW, aerialP, aerialAt); nothing allocated.
// AERIAL_HANDS_FREE (Tim, 2026-11-18: "the weapon disappears during the Aerial Step cast... then returns"): the one deliberate
// exception to the casting rule that a cast never moves the held weapon. For Aerial Step's cast (live, or easing out when cut short)
// the carried weapon and off-hand tool are not drawn (close-view.ts gear.profile; renderer.ts in the standard view), and both arms
// sweep (aerialCastLayer with no held arm kept). Every other cast keeps its grip and follow-through.
export const aerialHandsFree = (state) => !!state && state.aerialW > 0;
export const AERIAL_CAST_POSE = Object.freeze({ sweep: .85, spread: .62, elbow: .22, palm: .3, roll: 1.3, lean: .17, chest: .06, head: -.12, hips: .05, sink: .04,
  antic: .16, ready: .14, over: .10, lag: .07, rise: .34, hold: .64, outMs: 120, reduced: .7 });
// The sweep's lead envelope at cast phase p (0..1), for the standard view's drawn cast (renderer.ts aerialCastStd). Pure.
export function aerialCastLead(p){const A=AERIAL_CAST_POSE;p=clamp(p);return p<A.ready?0:p<A.rise?smoothstep((p-A.ready)/(A.rise-A.ready)):p<A.hold?1:1-smoothstep((p-A.hold)/(1-A.hold));}
function aerialCastShape(pose,p,w,reducedMotion,keep=0){
  const A=AERIAL_CAST_POSE,k=w*(reducedMotion?A.reduced:1);if(!(k>0))return;
  const lead=p<A.ready?0:p<A.rise?smoothstep((p-A.ready)/(A.rise-A.ready)):p<A.hold?1:1-smoothstep((p-A.hold)/(1-A.hold));
  const q=clamp((p-A.lag)/(1-A.lag)),trail=q<A.ready?0:q<A.rise?smoothstep((q-A.ready)/(A.rise-A.ready)):q<A.hold?1:1-smoothstep((q-A.hold)/(1-A.hold));
  const antic=Math.sin(Math.PI*clamp(p/A.rise))*(1-lead),over=p>A.hold&&!reducedMotion?Math.sin(Math.PI*clamp((p-A.hold)/(1-A.hold))):0;
  for(let i=0;i<2;i++){const side=i?-1:1,sh=i?22:12,el=i?21:11,hand=i?18:7;if(sh===keep)continue;
    rotateZ(pose,sh,side*(A.sweep*lead-A.antic*antic-A.over*over)*k);rotateX(pose,sh,A.spread*lead*k);
    rotateX(pose,el,-A.elbow*trail*k);rotateX(pose,hand,A.palm*trail*k);rotateY(pose,hand,side*A.roll*trail*k);}
  if(!keep){rotateX(pose,28,-A.sink*antic*k);rotateZ(pose,28,A.hips*lead*k);rotateZ(pose,27,-A.hips*.6*lead*k);rotateX(pose,27,(A.lean*lead+.03*over)*k);rotateX(pose,24,(A.chest*lead-A.chest*antic)*k);}
  rotateX(pose,4,(A.head*lead+(keep?A.lean*.5*lead:0))*k); // with a carried weapon only the neck leans: the torso is the held arm's ancestor
}
function aerialCastLayer(state,pose,live,p,nowMs,reducedMotion,keep=0){
  const A=AERIAL_CAST_POSE;
  if(live){state.aerialP=p;state.aerialAt=nowMs;state.aerialW=1;state.aerialKeep=keep;aerialCastShape(pose,p,1,reducedMotion,keep);return;}
  if(!(state.aerialW>0))return;const age=nowMs-(state.aerialAt??nowMs),w=age>=0?1-smoothstep(age/A.outMs):0;
  if(!(w>0)||state.aerialP>=1){state.aerialW=0;return;}aerialCastShape(pose,state.aerialP,w,reducedMotion,state.aerialKeep||0);
}
// Added body loading belongs only to accepted phased tools, never legacy or opaque records.
const TOOL_BODY_LOAD=Object.freeze({
  'rift-bombard':Object.freeze({twist:.055,brace:.085,guard:.10}),
  blunderbuss:Object.freeze({twist:.035,brace:.055,guard:.08}),
  'lumen-spindle':Object.freeze({twist:.018,brace:.025,guard:.035}),
  'great-sweep':Object.freeze({twist:.13,brace:.07,guard:.12}),
});
const TOOL_LIFE = Object.freeze({ load: 1.6, kick: .16, head: .06 });
function phasedToolBodyLoad(pose,profile,p,action,A=SOURCE_RIGHT_ARM){
  const recipe=TOOL_BODY_LOAD[profile];if(!recipe||action?.toolMotion?.v!==1||action?.toolUse?.v!==1)return;
  // toolPose already validates the receipt. Reuse its scalar clock fields without another phase object.
  const use=action.toolUse,duration=Number(action.durationMs),startup=Number(use.startupMs),before=use.phase==='startup';
  if(!before&&use.phase!=='released')return;
  if(!Number.isFinite(startup)||!(startup>0&&startup<=duration))return;
  const elapsed=Math.max(0,p*duration),age=before?Math.min(elapsed,startup):Math.max(0,Math.max(startup,elapsed)-Number(use.releaseOffsetMs));
  // Settle within two stored startup intervals, before the earliest legal repeat.
  const settle=Math.max(1,Math.min(duration-startup,2*startup));
  const u=clamp(before?age/startup:age/settle);
  if(!(u>0&&u<1))return;
  const tail=1-u,pulse=before?16*u*u*tail*tail:(729/16)*u*u*tail*tail*tail*tail;
  // Authored for a source-right (displayed-left) hold; a right-hand tool mirrors the twist.
  const direction=(profile==='great-sweep'&&action.toolMotion.direction===-1?-1:1)*-A.sign,twist=recipe.twist*TOOL_LIFE.load*pulse*direction*(before?-1:1),brace=recipe.brace*TOOL_LIFE.load*pulse*(before?.65:-1);
  // Release recoil: the firing shoulder kicks up and the head rides back with it.
  if(!before&&profile!=='great-sweep'){rotateX(pose,A.shoulder,TOOL_LIFE.kick*pulse);rotateX(pose,4,-TOOL_LIFE.head*pulse);}
  // The independent leg hierarchy and both grip solutions are unchanged at entry/release/expiry.
  rotateY(pose,28,twist*.35);rotateY(pose,27,twist);rotateY(pose,24,twist*.65);
  rotateX(pose,27,brace*.4);rotateX(pose,24,brace);rotateY(pose,4,-twist*.6);
  rotateX(pose,A.free,-recipe.guard*pulse);rotateZ(pose,A.free,-A.sign*twist*.3);
}
// The Injector (trephining-blade.ts; 2026-12-18 polish): the hand crossbow raised and aimed level at eye height, its arm a little
// across the body; each shot kicks the hand back and up (`kick`, peaking at `kickAt` of the shot and settled by `recover`), and
// when the next shot is an ampoule the free hand comes up to the magazine and seats it (`load`, from..to of the shot). Shoulder-
// relative offsets in source units (side, up, forward), as toolPose. Reduced motion: the kick at `reduced` of its size.
export const INJECTOR_POSE = Object.freeze({ aim: Object.freeze({ side: .05, up: -.02, forward: .58, pitch: .02 }), kick: Object.freeze({ back: .09, lift: .03, pitch: .3 }), kickAt: .07, recover: .42,
  load: Object.freeze({ from: .42, rise: .16, to: .86, up: .08, over: .02, back: -.06 }), reduced: .45 });
function injectorPose(state,pose,p,weight,load,reduce){
  const P=INJECTOR_POSE,A=heldArm('injector'),r=-A.sign,o=state.other,g=state.global,t=state.primaryTarget;
  o.set(pose);build(state.asset,state,o);
  const kick=(p<P.kickAt?smoothstep(p/P.kickAt):1-smoothstep((p-P.kickAt)/(P.recover-P.kickAt)))*(reduce?P.reduced:1),sh=A.shoulder*16;
  t[0]=g[sh+12]+P.aim.side*r;t[1]=g[sh+13]+P.aim.up+P.kick.lift*kick;t[2]=g[sh+14]+P.aim.forward-P.kick.back*kick;
  state.primaryGripResidual=solveArm(state,o,A.left,t,0,P.aim.pitch+P.kick.pitch*kick);
  if(load){const L=smoothstep((p-P.load.from)/P.load.rise)*(1-smoothstep((p-P.load.to)/Math.max(.05,1-P.load.to)));
    if(L>0){build(state.asset,state,o);const gp=A.grip*16,fr=A.free*16,fx=g[fr+12],fy=g[fr+13]-.12,fz=g[fr+14]+.1;
      t[0]=fx+(g[gp+12]+P.load.over*r-fx)*L;t[1]=fy+(g[gp+13]+P.load.up-fy)*L;t[2]=fz+(g[gp+14]+P.load.back-fz)*L;solveArm(state,o,!A.left,t,0,0);}}
  blend(pose,o,weight);state.clip='derived-injector';state.clipTime=p;
}
function toolPose(state,pose,profile,p,weight,action){
  if(action?.toolMotion&&action.toolMotion.v!==1)return;
  if(action?.toolUse&&['unknown','cancelled'].includes(toolUsePoseTime(action,p*(Number(action?.durationMs)||180)).phase))return;
  // Motions are authored for a source-right hold; r mirrors side and yaw onto a right-hand tool.
  const A=heldArm(profile),r=-A.sign,rifle=Object.hasOwn(CLOSE_VIEW_RIFLE_GRIP,profile)?CLOSE_VIEW_RIFLE_GRIP[profile]:null;
  state.other.set(pose);build(state.asset,state,state.other);const shoulder=A.shoulder*16,target=state.primaryTarget;
  const motion=sampleToolActionMotion(action,p*(Number(action?.durationMs)||180));let frameYaw=0,side=0,up=-.10,forward=.47;
  if(motion){({yaw:frameYaw,side,up,forward,weight}=motion);}
  else if(profile==='lumen-spindle'){side=-.03;up=.18;forward=.54;}
  else if(profile==='rift-bombard'){side=-.05;up=-.13;forward=.43;}
  else if(profile==='blunderbuss'){side=-.04;up=-.08;forward=.50;}
  else if(profile==='great-sweep'){const a=p<.18?-65+(p/.18)*38:p<.56?-27+((p-.18)/.38)*112:85-((p-.56)/.44)*150;frameYaw=a*Math.PI/180;side=Math.sin(frameYaw)*.22;up=p<.56?.08:-.10;forward=.38+Math.cos(frameYaw)*.13;}
  side*=r;frameYaw*=r;let framePitch=0;
  // Rifle grip: the same accepted raise envelope lifts the trigger hand toward the chest
  // centre line so the barrel is shouldered and level while firing.
  if(rifle){side-=A.sign*rifle.raise[0]*weight;up+=rifle.raise[1]*weight;forward+=rifle.raise[2]*weight;framePitch=rifle.pitch*weight;}
  target[0]=state.global[shoulder+12]+side;target[1]=state.global[shoulder+13]+up;target[2]=state.global[shoulder+14]+forward;
  solveArm(state,state.other,A.left,target,frameYaw,framePitch);blend(pose,state.other,weight);
  phasedToolBodyLoad(pose,profile,p,action,A);
  if(rifle&&weight>0)rifleSupportHand(state,pose,profile,rifle,A,weight);
  state.clip=profile==='great-sweep'?'derived-great-sweep':profile==='lumen-spindle'?'derived-raised-wand':rifle?'derived-rifle-grip':'derived-braced-tool';state.clipTime=p;
}
// The free hand takes the barrel from below: a point along the drawn barrel (the exact recipe
// conversion of writeCloseViewHeroGear, in source units), then the arm is solved to it last.
// Great Sweep (CLOSE_VIEW_GREAT_SWEEP): the held carry, and each accepted use as one arc in a single
// swing plane. The hand target and grip frame blend from the carry to the arc and back by the sampled
// weight; through the arc the grip frame only turns in the plane, so the blade never spins or rolls.
// Socket +X is the blade and socket Z its width (writeCloseViewHeroGear), so the edge is socket +Z.
// The arc is anchored at the shoulder before the body load, so the twist never bends the blade path.
// `sample` null is the carry alone. No allocation: scratch lives on the pose state.
function greatSweepFrame(F,o,dx,dy,dz,ex,ey,ez){
  const dl=hypot3(dx,dy,dz)||1;dx/=dl;dy/=dl;dz/=dl;const along=ex*dx+ey*dy+ez*dz;ex-=along*dx;ey-=along*dy;ez-=along*dz;
  let el=hypot3(ex,ey,ez);if(el<1e-6){ex=-dz;ey=0;ez=dx;el=hypot3(ex,ey,ez)||1;}ex/=el;ey/=el;ez/=el;
  F[32]=dx;F[33]=dy;F[34]=dz;F[36]=ey*dz-ez*dy;F[37]=ez*dx-ex*dz;F[38]=ex*dy-ey*dx;F[40]=ex;F[41]=ey;F[42]=ez;matrixQuat(F,o,F,32);
}
// The accepted record's clock: the stored startup is the release; a record without a receipt uses the
// nominal startup. A cancelled or unknown receipt shows the carry.
function greatSweepActionSample(action,p,out){
  const duration=Number(action?.durationMs)>0?Number(action.durationMs):TOOL_ACTION_TIMING['great-sweep'].durationMs;
  if(action?.sweepSwing?.v===1)return sampleSweepPose(CLOSE_VIEW_GREAT_SWEEP,p*duration,duration,out); // great-sweep.ts: the swing the hit follows
  const q=toolUsePoseTime(action,p*duration);
  if((action?.toolMotion&&action.toolMotion.v!==1)||q.phase==='cancelled'||q.phase==='unknown'){sampleGreatSweep(duration,NaN,duration,out);return out;}
  return sampleGreatSweep(q.elapsedMs,q.phase==='legacy'?NaN:q.startupMs,duration,out);
}
function greatSweepPose(state,pose,sample,reducedMotion){
  const S=CLOSE_VIEW_GREAT_SWEEP,C=S.carry,A=heldArm('great-sweep'),m=A.sign,w=sample?clamp(Number(sample.weight)||0):0,F=state.sweepScratch,q=state.primaryScratch,t=state.primaryTarget;
  build(state.asset,state,pose);
  const g=state.global,s=A.shoulder*16,e=A.elbow*16,h=A.wrist*16,sx=g[s+12],sy=g[s+13],sz=g[s+14];
  const reach=hypot3(g[e+12]-sx,g[e+13]-sy,g[e+14]-sz)+hypot3(g[h+12]-g[e+12],g[h+13]-g[e+13],g[h+14]-g[e+14]);
  // Carry: low at the sweep hip; the floor bound keeps the long blade's hand clear of a deep crouch.
  greatSweepFrame(F,0,m*C.blade[0],C.blade[1],C.blade[2],m*C.edge[0],C.edge[1],C.edge[2]);
  t[0]=sx+reach*m*C.hand[0];t[1]=Math.max(sy+reach*C.hand[1],state.minY+state.referenceHeight*.42);t[2]=sz+reach*C.hand[2];
  for(let k=0;k<4;k++)q[20+k]=F[k];
  if(w>0){
    const b=greatSweepBlade(sample.angle,state.sweepBlade),P=S.pivot,r=reach*S.hand;
    greatSweepFrame(F,4,m*b[0],b[1],b[2],m*b[3],b[4],b[5]);quaternion(q,20,F,0,F,4,w);
    const hx=sx+reach*m*P[0]+r*m*b[0],hy=sy+reach*P[1]+r*b[1],hz=sz+reach*P[2]+r*b[2];
    t[0]+=(hx-t[0])*w;t[1]+=(hy-t[1])*w;t[2]+=(hz-t[2])*w;
    const load=(reducedMotion?S.reducedBody:1)*w*Math.sin(Math.PI*clamp(Number(sample.swing)||0)),twist=S.twist*load,lean=S.lean*load;
    rotateY(pose,28,m*twist*.35);rotateY(pose,27,m*twist*.65);rotateY(pose,4,-m*twist*.5);
    rotateX(pose,24,lean);rotateX(pose,4,-lean*.5);rotateX(pose,A.free,-S.guard*w);
  }
  state.primaryGripResidual=solveArmFrame(state,pose,A.left,t);
}
// The Aether Orrery held (Tim, 2026-11-14: "his right hand is held out, palm up, and the Orrery floats just above it"): the
// right forearm out in front at the waist, the hand turned palm up and its fingers opened, the same through idle and walking
// (solved last, over the gait). CLOSE_VIEW_ORRERY_PALM: `hand` from the shoulder in arm reaches [side, up, forward]; `thumb`
// and `face` the socket's +X and +Z (the grip frame, as the Great Sweep's carry); `open` and `tip` uncurl the two finger joints.
export const CLOSE_VIEW_ORRERY_PALM = Object.freeze({ hand: Object.freeze([.18, -.52, .62]), thumb: Object.freeze([1, .1, .15]), face: Object.freeze([0, -1, .2]), open: -.9, tip: -.6 });
function orreryPalmPose(state,pose){
  const P=CLOSE_VIEW_ORRERY_PALM,A=heldArm('orrery-tap'),m=A.sign,F=state.sweepScratch,q=state.primaryScratch,t=state.primaryTarget;
  build(state.asset,state,pose);
  const g=state.global,s=A.shoulder*16,e=A.elbow*16,h=A.wrist*16,sx=g[s+12],sy=g[s+13],sz=g[s+14];
  const reach=hypot3(g[e+12]-sx,g[e+13]-sy,g[e+14]-sz)+hypot3(g[h+12]-g[e+12],g[h+13]-g[e+13],g[h+14]-g[e+14]);
  greatSweepFrame(F,0,m*P.thumb[0],P.thumb[1],P.thumb[2],m*P.face[0],P.face[1],P.face[2]);for(let k=0;k<4;k++)q[20+k]=F[k];
  t[0]=sx+reach*m*P.hand[0];t[1]=sy+reach*P.hand[1];t[2]=sz+reach*P.hand[2];
  state.primaryGripResidual=solveArmFrame(state,pose,A.left,t);
  rotateX(pose,A.grip,P.open);rotateX(pose,A.left?5:14,P.tip);
}
function rifleSupportHand(state,pose,profile,rifle,A,weight){
  build(state.asset,state,pose);
  const g=state.global,o=state.asset.meta.sockets[A.left?'left':'right'].node*16,ax=hypot3(g[o],g[o+1],g[o+2]),scale=state.worldScale>0?state.worldScale:1;
  if(!(ax>1e-6))return;
  const along=(rifle.support[0]-.79)*.82*closeViewHeldScale(profile)/scale,t=state.primaryTarget;
  // Socket +X is the barrel. The hand sits under it (source +Y is up).
  t[0]=g[o+12]+g[o]/ax*along;t[1]=g[o+13]+g[o+1]/ax*along-rifle.support[1]/scale;t[2]=g[o+14]+g[o+2]/ax*along;
  state.other.set(pose);solveArm(state,state.other,!A.left,t,A.sign*rifle.supportYaw,rifle.supportPitch);blend(pose,state.other,weight);
}
// The Carbine shouldered (CARBINE_HOLD): solved last over the gait, from nothing but the posed shoulder, so the same body
// gives the same arms on every frame (a charge's restamps no longer restart a raise). `recoil` 0..1 is one shot's kick.
function carbineHoldPose(state,pose,recoil){
  const H=CARBINE_HOLD,F=CLOSE_VIEW_HERO_WEAPON_FORM.carbine,A=heldArm('carbine'),m=A.sign,t=state.primaryTarget,k=clamp(Number(recoil)||0);
  rotateZ(pose,4,-m*H.head.roll);rotateX(pose,4,H.head.nod+HERO_STAND.neck*state.standShare);rotateY(pose,4,m*H.head.turn); // the cheek down on the stock: HERO_STAND's head-up is given back
  build(state.asset,state,pose);
  const g=state.global,s=A.shoulder*16,e=A.elbow*16,h=A.wrist*16,sx=g[s+12],sy=g[s+13],sz=g[s+14],scale=state.worldScale>0?state.worldScale:1;
  const reach=hypot3(g[e+12]-sx,g[e+13]-sy,g[e+14]-sz)+hypot3(g[h+12]-g[e+12],g[h+13]-g[e+13],g[h+14]-g[e+14]);
  const yaw=-m*H.yaw,pitch=H.pitch+H.recoil.rise*k,dx=Math.sin(yaw)*Math.cos(pitch),dy=Math.sin(pitch),dz=Math.cos(yaw)*Math.cos(pitch);
  const pull=(.79-F.stock[0])*.82*closeViewHeldScale('carbine')/scale,back=H.recoil.back*k*reach;
  t[0]=sx+reach*m*H.butt[0]+dx*pull;t[1]=sy+reach*H.butt[1]+dy*pull;t[2]=sz+reach*H.butt[2]+dz*pull-back;
  state.primaryGripResidual=solveArm(state,pose,A.left,t,yaw,pitch);
  rifleSupportHand(state,pose,'carbine',H,A,1);
  state.clip='derived-carbine-shoulder';
}

// The Greatbow (greatbow-view.ts GREATBOW_LOOK.arms): `raise` 0..1 brings the bow from its low carry up onto the aim, upright;
// `draw` 0..1 turns the chest side-on and brings the other hand back to the string's nock (the drawn gear's V); `snap` 1..0 is the
// string hand's flick back after a loose. Solved last over the gait, from the posed shoulders, so it is the same every frame.
// The Architect's Compass (architects-compass-view.ts COMPASS_LOOK.moves): the weapon hand on the move's key poses (a backhand on
// a figure-eight resolving into the upward raise, the volley's fling, the heave and the full sweep), the other hand joining for
// the two-handed moves, over a planted crouch and the chest's lean. Solved last over the gait, like greatbowPose; no state of its own.
const COMPASS_CROUCH_DROP=3.2; // the heave's and the full release's crouch: this many times a landing's drop (LAND_POSE.drop)
const COMPASS_CLIPS=Object.freeze({'tap-a':'derived-compass-tap-a','tap-b':'derived-compass-tap-b',volley:'derived-compass-volley',spire:'derived-compass-spire',full:'derived-compass-full',charge:'derived-compass-charge'});
function compassPose(state,pose,move,u,charge,reducedMotion){
  const P=compassPoseAt(move,u,charge);if(!P.on)return;
  const A=heldArm('architects-compass'),m=A.sign,k=reducedMotion?.6:1,t=state.primaryTarget;
  if(P.crouch>0)plantedCrouch(state.asset,state,pose,Math.min(1,P.crouch*k*1.4),LAND_POSE.drop*COMPASS_CROUCH_DROP); // a real crouch, deeper than a landing's absorb
  if(P.lean)rotateX(pose,27,P.lean*k);
  build(state.asset,state,pose);
  const g=state.global,s=A.shoulder*16,e=A.elbow*16,h=A.wrist*16,sx=g[s+12],sy=g[s+13],sz=g[s+14];
  const R=hypot3(g[e+12]-sx,g[e+13]-sy,g[e+14]-sz)+hypot3(g[h+12]-g[e+12],g[h+13]-g[e+13],g[h+14]-g[e+14]);
  const n=hypot3(P.side,P.up,P.fwd)||1,c=Math.min(1,.98/n); // inside the arm's reach
  t[0]=sx+R*P.side*c*m;t[1]=sy+R*P.up*c;t[2]=sz+R*P.fwd*c;
  state.primaryGripResidual=solveArm(state,pose,A.left,t,-m*.35,.4+.9*Math.max(0,P.up));
  if(P.two>0){t[0]-=m*.14*R;state.other.set(pose);solveArm(state,state.other,!A.left,t,m*.35,.4+.9*Math.max(0,P.up));blend(pose,state.other,P.two);}
  state.clip=COMPASS_CLIPS[move]||'derived-compass';state.clipTime=u;
}
function greatbowPose(state,pose,raise,draw,snap,reducedMotion){
  const P=GREATBOW_LOOK.arms,A=heldArm('greatbow'),m=A.sign,w=clamp(Number(raise)||0),d=clamp(Number(draw)||0),k=clamp(Number(snap)||0)*(reducedMotion?.5:1),t=state.primaryTarget;
  if(d>0){rotateY(pose,27,m*P.turn*d);rotateY(pose,4,-m*P.turn*.8*d);rotateX(pose,24,P.lean*d);} // side-on to the aim, the head kept on it
  build(state.asset,state,pose);
  const g=state.global,s=A.shoulder*16,e=A.elbow*16,h=A.wrist*16,sx=g[s+12],sy=g[s+13],sz=g[s+14],scale=state.worldScale>0?state.worldScale:1;
  const R=hypot3(g[e+12]-sx,g[e+13]-sy,g[e+14]-sz)+hypot3(g[h+12]-g[e+12],g[h+13]-g[e+13],g[h+14]-g[e+14]),q=(i)=>P.rest[i]+(P.aim[i]-P.rest[i])*w;
  // The bow arm (source +Z is the aim: the body's root faces it; only the chest turned).
  t[0]=sx+R*q(0)*m;t[1]=sy+R*q(1);t[2]=sz+R*q(2);
  state.primaryGripResidual=solveArm(state,pose,A.left,t,-m*q(3),q(4));
  const pull=Math.max(d,k*.85);if(!(pull>0))return;
  build(state.asset,state,pose);
  const G=A.grip*16,nock=GREATBOW_NOCK_RECIPE*.82*closeViewHeldScale('greatbow')/scale*(d>0?1:.6);
  t[0]=g[G+12]-m*.02*R;t[1]=g[G+13]+.02*R;t[2]=g[G+14]-nock-.06*k*R; // the nock behind the grip, the hand flicking back after a loose
  state.other.set(pose);solveArm(state,state.other,!A.left,t,m*P.hand[0],P.hand[1]);blend(pose,state.other,pull);
  state.clip='derived-greatbow-draw';
}

// The state's fields are read once per call, not once per node (several builds a frame, about 40 nodes each); same values.
function build(asset, state, pose) {
  const head = asset.meta.headAttachment, nodes = asset.meta.nodes, order = asset.order, local = state.local, global = state.global, normals = state.nodeNormals, offsets = state.fit.offsets, hands = state.proportions.hands, headNode = head.node;
  for (let n = 0; n < order.length; n++) { const i = order[n];
    const o = i * 16, p = nodes[i].parent; trs(local, o, pose, i * 10);
    local[o+12]+=offsets[i*3];local[o+13]+=offsets[i*3+1];local[o+14]+=offsets[i*3+2];
    // Palm and sibling thumb roots share the wrist pivot; fingers and grip sockets inherit once.
    if(i===7||i===9||i===18||i===20)for(let k=0;k<11;k++)if(k%4!==3)local[o+k]*=hands;
    if (i === headNode) { const s = state.headScale; for (let k = 0; k < 15; k++) if (k % 4 !== 3) local[o + k] *= s; local[o + 13] += state.seatY; }
    if (p < 0) for (let k = 0; k < 16; k++) global[o + k] = local[o + k]; else multiply(global, o, global, p * 16, local, o);
    normalMatrix(normals, i * 9, global, o);
  }
  for (let s = 0; s < asset.skins.length; s++) { const skin = asset.skins[s]; for (let j = 0; j < skin.joints.length; j++) { multiply(state.skinMatrices[s], j * 16, state.global, skin.joints[j] * 16, state.fit.inverseBinds[s], j * 16); normalMatrix(state.skinNormals[s], j * 9, state.skinMatrices[s], j * 16); } }
}
// Every frame, every vertex: the arrays, matrices and mesh fields are read into locals once per mesh (the asset's `arrays` is
// a dictionary-mode object and his and her meshes, assets and states differ in shape; a load of any of them per vertex was a
// polymorphic or dictionary lookup that cost far more on some CPUs than here). Same arithmetic, in the same order, as before,
// but the normal's length by Math.sqrt (Math.hypot is a slow builtin call, about 35 ns, once per vertex; unit-length normals
// cannot overflow, so the two differ in the last bit at most).
function deform(asset, state) {
  const a = asset.arrays, out = state.vertices, weights = a.weights, joints = a.joints, meshes = asset.meta.meshes, fit = state.fit, P = fit.positions, N = fit.normals;
  for (let mi = 0; mi < meshes.length; mi++) { const mesh = meshes[mi]; if (mesh.procedural) continue;
    const first = mesh.firstVertex, last = first + mesh.vertexCount, skin = mesh.skin;
    if (skin >= 0) { const m = state.skinMatrices[skin], n = state.skinNormals[skin];
      for (let v = first; v < last; v++) {
        const p = v * 3, o = v * 6, x = P[p], y = P[p + 1], z = P[p + 2], nx = N[p], ny = N[p + 1], nz = N[p + 2];
        let px = 0, py = 0, pz = 0, qx = 0, qy = 0, qz = 0;
        for (let influence = v * 4, end = influence + 4; influence < end; influence++) { const w = weights[influence]; if (!w) continue; const joint = joints[influence], b = joint * 16, c = joint * 9;
          px += w * (m[b] * x + m[b + 4] * y + m[b + 8] * z + m[b + 12]); py += w * (m[b + 1] * x + m[b + 5] * y + m[b + 9] * z + m[b + 13]); pz += w * (m[b + 2] * x + m[b + 6] * y + m[b + 10] * z + m[b + 14]);
          qx += w * (n[c] * nx + n[c + 3] * ny + n[c + 6] * nz); qy += w * (n[c + 1] * nx + n[c + 4] * ny + n[c + 7] * nz); qz += w * (n[c + 2] * nx + n[c + 5] * ny + n[c + 8] * nz);
        }
        const length = Math.sqrt(qx * qx + qy * qy + qz * qz) || 1; out[o] = px; out[o + 1] = py; out[o + 2] = pz; out[o + 3] = qx / length; out[o + 4] = qy / length; out[o + 5] = qz / length;
      }
    } else { const m = state.global, n = state.nodeNormals, b = mesh.node * 16, c = mesh.node * 9;
      const m0 = m[b], m1 = m[b + 1], m2 = m[b + 2], m4 = m[b + 4], m5 = m[b + 5], m6 = m[b + 6], m8 = m[b + 8], m9 = m[b + 9], m10 = m[b + 10], m12 = m[b + 12], m13 = m[b + 13], m14 = m[b + 14];
      const n0 = n[c], n1 = n[c + 1], n2 = n[c + 2], n3 = n[c + 3], n4 = n[c + 4], n5 = n[c + 5], n6 = n[c + 6], n7 = n[c + 7], n8 = n[c + 8];
      for (let v = first; v < last; v++) { // one rigid influence of weight 1: 0 + 1 * t, kept so the results stay bit for bit
        const p = v * 3, o = v * 6, x = P[p], y = P[p + 1], z = P[p + 2], nx = N[p], ny = N[p + 1], nz = N[p + 2];
        const px = 0 + 1 * (m0 * x + m4 * y + m8 * z + m12), py = 0 + 1 * (m1 * x + m5 * y + m9 * z + m13), pz = 0 + 1 * (m2 * x + m6 * y + m10 * z + m14);
        const qx = 0 + 1 * (n0 * nx + n3 * ny + n6 * nz), qy = 0 + 1 * (n1 * nx + n4 * ny + n7 * nz), qz = 0 + 1 * (n2 * nx + n5 * ny + n8 * nz);
        const length = Math.sqrt(qx * qx + qy * qy + qz * qz) || 1; out[o] = px; out[o + 1] = py; out[o + 2] = pz; out[o + 3] = qx / length; out[o + 4] = qy / length; out[o + 5] = qz / length;
      }
    }
  }
}
// The Ascetic's Headdress's gaunt body (ascetic-headdress.ts ASCETIC_BODY, Tim 2026-11-30: "an emaciated, gaunt body in tattered
// rags"): drawn while input.bodyShade is `shade`, from a second fit of the same body, made once per fit (cached; setup only, never
// per frame) and swapped in for the skinning alone, so the skeleton, the joints, every pose, socket and overlay are the body's own.
// In fitted bind space every limb vertex is drawn in toward its own bone line (the hip, knee and foot joints; the shoulder, elbow
// and wrist), its distance from the line scaled by `limb` and softly capped at the limb's `cap` (thigh to calf, upper arm to
// forearm, tapering), so the source's coat skirt and sleeves fold onto thin bare legs and arms; the hands and feet are kept. The
// trunk narrows about its own centre line (`torso` across, `depth` front to back), the belly is drawn in (`belly`) and the hips
// (`hips`) ease into the legs. Below the crotch a vertex on the trunk's bones follows the leg on its side. The rigid pieces of the
// outfit (belt, pouch, wrist guard, laces) fold to a point, so they are not drawn.
// Visual pass 1 (Tim, 2026-12-18: gaunt "but readable and not grotesque"): `knob` widens the cap a little at the knee and the elbow
// (bony joints on thin shafts, gauss over `sigma`), `waist` draws the trunk in below the ribcage (x by `by` more, centred on `y`),
// so the ribs stand wider than the belly; the neck is thinner; `foot` slims the kept boot into a bare foot (x toward its own
// line by `width`, the instep above `top` lowered by `instep`); `ribs` flares the ribcage back out a little over the waist.
export const HERO_GAUNT = Object.freeze({ shade: 3, bare: 6 /* the Skull Clamp worn with it: the same gaunt fit, skin for the head (close-view-hero-gl.ts u_body 6) */, limb: .8, cap: Object.freeze({ thigh: .072, knee: .052, ankle: .04, arm: .044, wrist: .033 }), feet: .09, hands: .035,
  knob: Object.freeze({ knee: .014, elbow: .011, sigma: .07 }), waist: Object.freeze({ y: 1.28, sigma: .11, by: .18 }), ribs: Object.freeze({ y: 1.64, sigma: .12, by: .05 }),
  torso: .8, depth: .8, belly: Object.freeze({ y: 1.3, sigma: .09, by: .08 }), neck: .74, hips: Object.freeze({ y0: 1.0 }),
  foot: Object.freeze({ width: .8, top: .05, instep: .5 }) });
// The toned body (Tim, 2026-12-27, the Hoopward harness: "buff and toned, so the female will be buff and toned and the man will be
// buff and toned... mostly shirtless"; rework the same day: "the buff body looks horrendous... go back to the normal character
// model... take the clothes off of that, and then make it more fit... instead of adding too much to it"). The same fit as the
// gaunt body's (bodyFit), its own numbers, kept close to her own figure: each limb's sleeve or coat skirt folded onto a natural
// limb round its bone line (`limb` 1: a slim limb is kept as it is, only cloth past `cap` is drawn in), the muscle a gentle swell
// over it (`bulge`: by, at t along the segment, sigma); the trunk her own width (`torso`), a little slimmer front to back once
// the coat is off (`depth`, `back`), the shoulders sloping from the neck (`slope`: lowered by `by` per unit of |x| past `x0`, above `y`), the shoulders and lats a touch wider (`ribs`), the waist a touch trimmer across and front to back (`waist`; hers by `female.waist` of it, her own figure trim already), the belly flat
// (`belly`), the small of the back curving in (`lumbar`), the chest barely forward (`chest`); the boots kept (`foot` 1, no instep). The form is in the shading
// (boss-skin-looks.ts bsHoop), never in lumps of geometry.
// Chosen by input.bodyType 'toned' (body-types.ts; suit-looks.ts setHeroHeadInput sets it from cosmetics.ts bodyLook().body).
export const HERO_BUFF = Object.freeze({ limb: 1, cap: Object.freeze({ thigh: .1, knee: .062, ankle: .046, arm: .061, wrist: .04 }), feet: .09, hands: .035,
  knob: Object.freeze({ knee: .004, elbow: .003, sigma: .07 }), waist: Object.freeze({ y: 1.34, sigma: .12, by: .15, depth: .06 }), ribs: Object.freeze({ y: 1.74, sigma: .16, by: .1 }),
  torso: .94, depth: .92, back: .84, belly: Object.freeze({ y: 1.3, sigma: .09, by: .04 }), neck: .96, slope: Object.freeze({ y: 1.76, s: .12, x0: .1, by: .24 }), hips: Object.freeze({ y0: 1.0 }),
  foot: Object.freeze({ width: 1, top: .05, instep: 0 }), chest: Object.freeze({ y: 1.72, sigma: .07, by: .014 }), lumbar: Object.freeze({ y: 1.24, sigma: .1, by: .035 }), female: Object.freeze({ waist: .55 }),
  bulge: Object.freeze({ delt: Object.freeze({ by: .018, t: 0, sigma: .14 }), bicep: Object.freeze({ by: .013, t: .55, sigma: .22 }), forearm: Object.freeze({ by: .01, t: .25, sigma: .2 }), thigh: Object.freeze({ by: .012, t: .35, sigma: .25 }), calf: Object.freeze({ by: .014, t: .3, sigma: .18 }) }),
  // Visual passes 2026-12-27 (Tim: "the male body needs... a little bit more buff, a little bit more shapely... more mass on it... more
  // meat and tone"; hers "a light touch... a bit more toned, a bit more shapely"): each body's own overrides over the shared numbers
  // (`his`, `hers`, merged once per fit). `limb` past 1 fills a slim limb out from its bone line (the cap still bounds the cloth), and
  // `swell` makes each muscle's bulge a gain on the radius as well (1 + bulge * swell), so the swell shows on a limb under its cap;
  // `pec` lifts the chest forward either side of the sternum (centred at `x` across, `sx` wide; `up` the slow rise above `y`, `down`
  // the firmer shelf below it); `trap` raises the trapezius between the neck and the shoulder (by, at |x| `x`, `sx` wide, above `y`); `under` the trunk's width and depth
  // below `y` (eased over `s`), so his fuller chest does not push his hips through the kit's skirt.
  his: Object.freeze({ limb: 1.15, swell: 6, cap: Object.freeze({ thigh: .12, knee: .077, ankle: .052, arm: .094, wrist: .054 }), torso: 1, depth: .96, back: .9, neck: 1.06, under: Object.freeze({ y: 1.12, s: .14, torso: .92, depth: .9, back: .8 }),
    ribs: Object.freeze({ y: 1.72, sigma: .17, by: .18 }), slope: Object.freeze({ y: 1.78, s: .12, x0: .12, by: .17 }), chest: Object.freeze({ y: 1.7, sigma: .08, by: .022 }),
    pec: Object.freeze({ y: 1.67, x: .085, sx: .07, up: .07, down: .03, by: .066 }), trap: Object.freeze({ y: 1.84, x: .1, sx: .05, by: .024 }),
    bulge: Object.freeze({ delt: Object.freeze({ by: .046, t: .03, sigma: .14 }), bicep: Object.freeze({ by: .03, t: .55, sigma: .2 }), forearm: Object.freeze({ by: .022, t: .22, sigma: .2 }), thigh: Object.freeze({ by: .024, t: .32, sigma: .25 }), calf: Object.freeze({ by: .028, t: .28, sigma: .17 }) }) }),
  hers: Object.freeze({ limb: 1.04, swell: 3, cap: Object.freeze({ thigh: .102, knee: .065, ankle: .047, arm: .066, wrist: .043 }), ribs: Object.freeze({ y: 1.74, sigma: .16, by: .11 }), female: Object.freeze({ waist: .75 }),
    bulge: Object.freeze({ delt: Object.freeze({ by: .024, t: .02, sigma: .14 }), bicep: Object.freeze({ by: .015, t: .55, sigma: .21 }), forearm: Object.freeze({ by: .011, t: .25, sigma: .2 }), thigh: Object.freeze({ by: .015, t: .33, sigma: .25 }), calf: Object.freeze({ by: .016, t: .3, sigma: .18 }) }) }) });
const BUFF = new WeakMap();
const GAUNT = new WeakMap();
const LEG_NODES = Object.freeze({ 30: 1, 29: 1, 32: -1, 31: -1 }), ARM_NODES = Object.freeze({ 12: 1, 11: 1, 22: -1, 21: -1 }), END_NODES = new Set([1, 36, 7, 6, 5, 9, 8, 18, 17, 14, 16, 20, 19]); // legs and arms (by side, the joints' own sign of x); the feet and hands, kept
function gauntFit(asset, state) { return bodyFit(asset, state, HERO_GAUNT, GAUNT); }
const bulgeAt = (B, t) => (B ? B.by * gauss((t - B.t) / B.sigma) : 0); // a muscle's swell along its segment (none for the gaunt body)
function bodyFit(asset, state, G0, CACHE) {
  const base = state.fit; let out = CACHE.get(base); if (out) return out;
  const own = asset.body === 'female' ? G0.hers : G0.his, G = own ? { ...G0, ...own } : G0; // each body's own overrides (HERO_BUFF his, hers)
  const P0 = base.positions, N0 = base.normals, positions = Float64Array.from(P0), normals = Float64Array.from(N0), a = asset.arrays, skin = asset.skins[0], T = new Float64Array(16);
  const at = (node) => { const j = skin.joints.indexOf(node); inverseAffine(T, 0, base.inverseBinds[0], j * 16); return [T[12], T[13], T[14]]; };
  const side = (L, R) => { const l = at(L), r = at(R); return l[0] > 0 ? { [1]: l, [-1]: r } : { [1]: r, [-1]: l }; };
  const hip = side(30, 32), knee = side(29, 31), foot = side(1, 36), shoulder = side(12, 22), elbow = side(11, 21), wrist = side(7, 18), spine = [at(28), at(27), at(24), at(4)];
  const soft = (r, cap) => cap * Math.tanh(r * G.limb / cap), waistBy = G.waist.by * (asset.body === 'female' && G.female ? G.female.waist : 1); // her figure is already trim at the waist
  // the nearest point on segment p-q to (x, y, z), its parameter, into Q
  const Q = [0, 0, 0, 0], near = (p, q, x, y, z) => { const dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2], l2 = dx * dx + dy * dy + dz * dz || 1, t = clamp(((x - p[0]) * dx + (y - p[1]) * dy + (z - p[2]) * dz) / l2); Q[0] = p[0] + dx * t; Q[1] = p[1] + dy * t; Q[2] = p[2] + dz * t; Q[3] = t; return Q; };
  const toLine = (o, x, y, z, cap, gain = 1) => { const rx = x - Q[0], ry = y - Q[1], rz = z - Q[2], r = hypot3(rx, ry, rz); if (r < 1e-9) { o[0] = x; o[1] = y; o[2] = z; return o; } const k = soft(r, cap) * gain / r; o[0] = Q[0] + rx * k; o[1] = Q[1] + ry * k; o[2] = Q[2] + rz * k; return o; };
  const spineZ = (y) => { for (let i = 0; i < spine.length - 1; i++) if (y <= spine[i + 1][1] || i === spine.length - 2) { const t = clamp((y - spine[i][1]) / (spine[i + 1][1] - spine[i][1])); return spine[i][2] + (spine[i + 1][2] - spine[i][2]) * t; } return 0; };
  // kind: 1 leg, 2 arm, 3 trunk, 4 foot, 0 kept; sg its side
  const shape = (x, y, z, kind, sg, o) => {
    if (kind === 1) { const h = hip[sg], k = knee[sg], f = foot[sg], upper = y >= k[1]; near(upper ? h : k, upper ? k : f, x, y, z); const t = Q[3];
      const bl = upper ? bulgeAt(G.bulge?.thigh, t) : bulgeAt(G.bulge?.calf, t), cap = (upper ? G.cap.thigh + (G.cap.knee - G.cap.thigh) * t : G.cap.knee + (G.cap.ankle - G.cap.knee) * t) + bl + G.knob.knee * gauss((y - k[1]) / G.knob.sigma); toLine(o, x, y, z, cap, 1 + bl * (G.swell || 0));
      const keep = 1 - smoothstep((y - f[1] - G.feet * .3) / G.feet); // the foot kept
      o[0] += (x - o[0]) * keep; o[1] += (y - o[1]) * keep; o[2] += (z - o[2]) * keep; return o; }
    if (kind === 2) { const s0 = shoulder[sg], e = elbow[sg], w = wrist[sg], upper = Math.abs(x) <= Math.abs(e[0]); near(upper ? s0 : e, upper ? e : w, x, y, z); const t = Q[3];
      const bl = upper ? bulgeAt(G.bulge?.bicep, t) + bulgeAt(G.bulge?.delt, t) : bulgeAt(G.bulge?.forearm, t);
      toLine(o, x, y, z, (upper ? G.cap.arm : G.cap.arm + (G.cap.wrist - G.cap.arm) * t) + bl + G.knob.elbow * gauss((Math.abs(x) - Math.abs(e[0])) / G.knob.sigma), 1 + bl * (G.swell || 0));
      const keep = smoothstep((Math.abs(x) - Math.abs(w[0]) + G.hands) / G.hands); o[0] += (x - o[0]) * keep; o[1] += (y - o[1]) * keep; o[2] += (z - o[2]) * keep; return o; }
    if (kind === 3) { const cz = spineZ(y), neck = smoothstep((y - 1.9) / .1), lo = G.under ? 1 - smoothstep((y - G.under.y) / G.under.s) : 0, torso = G.torso + ((G.under?.torso ?? G.torso) - G.torso) * lo, fx = torso + (G.neck - torso) * neck - waistBy * gauss((y - G.waist.y) / G.waist.sigma) + G.ribs.by * gauss((y - G.ribs.y) / G.ribs.sigma), d = (z < cz && G.back ? G.back + ((G.under?.back ?? G.back) - G.back) * lo : G.depth + ((G.under?.depth ?? G.depth) - G.depth) * lo) - (G.waist.depth || 0) * gauss((y - G.waist.y) / G.waist.sigma), fz = d + (G.neck - d) * neck; o[0] = x * fx; o[1] = y; o[2] = cz + (z - cz) * fz;
      if (G.slope) o[1] -= G.slope.by * Math.max(0, Math.abs(x) - G.slope.x0) * smoothstep((y - G.slope.y) / G.slope.s); // the toned body's shoulders slope from the neck (the coat's are square)
      if (z > cz) o[2] -= G.belly.by * gauss((y - G.belly.y) / G.belly.sigma) * smoothstep((z - cz) / .08);
      if (G.lumbar && z < cz) o[2] += G.lumbar.by * gauss((y - G.lumbar.y) / G.lumbar.sigma) * smoothstep((cz - z) / .08); // the toned body's small of the back curves in
      if (G.chest && z > cz) o[2] += G.chest.by * gauss((y - G.chest.y) / G.chest.sigma) * smoothstep((z - cz) / .08); // the buff body's chest stands forward
      if (G.pec && z > cz) { const P = G.pec, dy = y - P.y; o[2] += P.by * gauss((Math.abs(x) - P.x) / P.sx) * gauss(dy / (dy > 0 ? P.up : P.down)) * smoothstep((z - cz) / .06); } // his pectorals, a shelf beneath
      if (G.trap) o[1] += G.trap.by * gauss((Math.abs(x) - G.trap.x) / G.trap.sx) * smoothstep((y - G.trap.y) / .06) * (1 - neck); // his trapezius
      return o; }
    if (kind === 4) { const f = foot[sg], F = G.foot; o[0] = f[0] + (x - f[0]) * F.width; o[1] = y > F.top ? F.top + (y - F.top) * (1 - F.instep) : y; o[2] = z; return o; } // the bare foot
    o[0] = x; o[1] = y; o[2] = z; return o; };
  const J = new Float64Array(12), h = 1e-3;
  for (const m of asset.meta.meshes) { if (!(m.skin >= 0) || m.procedural) continue; const joints = skin.joints;
    for (let v = m.firstVertex; v < m.firstVertex + m.vertexCount; v++) { const o = v * 3, x = P0[o], y = P0[o + 1], z = P0[o + 2];
      let best = -1, bw = -1; for (let k = 0; k < 4; k++) { const w = a.weights[v * 4 + k]; if (w > bw) { bw = w; best = joints[a.joints[v * 4 + k]]; } }
      let kind = 3, sg = x >= 0 ? 1 : -1;
      if (best === 1 || best === 36) kind = 4; else if (END_NODES.has(best)) kind = 0; else if (LEG_NODES[best]) kind = 1; else if (ARM_NODES[best]) kind = 2; else if (y < G.hips.y0) kind = 1; // below the crotch the trunk's skirt follows the leg on its side
      shape(x, y, z, kind, sg, J); const px = J[0], py = J[1], pz = J[2];
      for (let d = 0; d < 3; d++) { shape(x + (d === 0 ? h : 0), y + (d === 1 ? h : 0), z + (d === 2 ? h : 0), kind, sg, J); J[3 + d * 3] = (J[0] - px) / h; J[4 + d * 3] = (J[1] - py) / h; J[5 + d * 3] = (J[2] - pz) / h; }
      positions[o] = px; positions[o + 1] = py; positions[o + 2] = pz;
      const a0 = J[3], a1 = J[4], a2 = J[5], b0 = J[6], b1 = J[7], b2 = J[8], c0 = J[9], c1 = J[10], c2 = J[11], nx = N0[o], ny = N0[o + 1], nz = N0[o + 2];
      const rx = (b1 * c2 - b2 * c1) * nx + (c1 * a2 - c2 * a1) * ny + (a1 * b2 - a2 * b1) * nz, ry = (b2 * c0 - b0 * c2) * nx + (c2 * a0 - c0 * a2) * ny + (a2 * b0 - a0 * b2) * nz, rz = (b0 * c1 - b1 * c0) * nx + (c0 * a1 - c1 * a0) * ny + (a0 * b1 - a1 * b0) * nz, l = hypot3(rx, ry, rz) || 1;
      normals[o] = rx / l; normals[o + 1] = ry / l; normals[o + 2] = rz / l; } }
  const head = asset.meta.headAttachment.node; // the outfit's rigid pieces folded away (the head and its mask kept)
  for (const m of asset.meta.meshes) if (m.skin < 0 && !m.procedural && m.node !== head) { const o0 = m.firstVertex * 3; for (let v = m.firstVertex; v < m.firstVertex + m.vertexCount; v++) { positions[v * 3] = P0[o0]; positions[v * 3 + 1] = P0[o0 + 1]; positions[v * 3 + 2] = P0[o0 + 2]; } }
  out = { positions, normals, offsets: base.offsets, inverseBinds: base.inverseBinds }; CACHE.set(base, out); return out;
}
const NUMBER = NaN; // a pose state's number fields start as this (a double), so a later fraction never changes the state's map
export function createHeroPoseState(asset,proportions=heroBodyProportions(asset.body)) {
  const size = asset.rest.length, n = asset.meta.nodes.length;
  if(!Number.isFinite(proportions.width)||!Number.isFinite(proportions.depth)||!Number.isFinite(proportions.hands)||Math.min(proportions.width,proportions.depth,proportions.hands)<.25||Math.max(proportions.width,proportions.depth,proportions.hands)>1)throw new Error('Invalid hero proportions');
  if(proportions.head!==undefined&&!(proportions.head>=.25&&proportions.head<=.5))throw new Error('Invalid hero head scale');
  // One shape for every pose state, his and hers, from birth to the last frame (2026-11-28): every field the state ever holds is
  // declared here, in this order, and every number field is born a double (NUMBER, then its real starting value below). A
  // field added later, or a small integer later overwritten by a fraction (a Smi to double change deprecates the map), gave
  // each state a dozen maps while it was built and posed; build, deform, the braid and the sampler then saw dozens of maps
  // per site and went megamorphic (a global stub-cache probe per load, in place of one map check), about 5% of the frame for
  // both bodies. tests/hero-pose-shape.test.ts holds this.
  const s = { asset, pose: new Float64Array(size), other: new Float64Array(size), loop: new Float64Array(size),fallLast:new Float64Array(10),fistSource:new Float64Array(size),fistScratch:new Float64Array(63),fistBindLocal:new Float64Array(n*9),fistBindGlobal:new Float64Array(n*9),fistMirrorC:new Float64Array(n*n*9), primaryTarget:new Float64Array(3),primaryScratch:new Float64Array(60),sweepScratch:new Float64Array(48),sweepBlade:new Float64Array(6),sweepSample:{},sweepSpin:NUMBER,slash:{},whipThrow:{hand:new Float64Array(3),yaw:NUMBER,pitch:NUMBER,twist:NUMBER,lean:NUMBER,weight:NUMBER,phase:'',name:''},slashFrame:new Float64Array(20),slashMatrix:new Float64Array(16),slashBlade:new Float64Array(6),primaryGripResidual:NUMBER,worldScale:NUMBER,hammerLayer:new Float64Array(size),hammerLegData:new Float64Array(20),hammerFeet:new Float64Array(16),ankleLocal:new Float64Array(6),anklePoint:new Float64Array(3),local: new Float64Array(n * 16), global: new Float64Array(n * 16), nodeNormals: new Float64Array(n * 9), skinMatrices: asset.skins.map(k => new Float64Array(k.joints.length * 16)), skinNormals: asset.skins.map(k => new Float64Array(k.joints.length * 9)), vertices: new Float64Array(asset.vertexCount * 6), headScale: NUMBER, seatY: NUMBER, minY: NUMBER, referenceHeight: NUMBER, downClearance: NUMBER, rollX: NUMBER, rollZ: NUMBER, clip: 'Idle', clipTime: NUMBER, moonLast: new Float64Array(18), moonFrom: new Float64Array(18), moonT: new Float64Array(12), moonSrcMove: '', moonSrcForm: '', moonTailMove: '', moonTailForm: '', moonCutPhase: '', rollCompX: NUMBER, rollCompZ: NUMBER,
    overlayParts: null, braid: null, // set only for her (sculptOverlays, initBraid), declared for both so his and her states share one shape
    hammerLegSides: null, sourceAnkle: null, standFeet: null, standShare: NUMBER, proportions: null, sculpt: null, fit: null, sourceFit: null, fistMirrorRestError: NUMBER, restHip: null, hammerSoles: null,
    // written while posing: the draw floor, the cut or thrust shown, AERIAL_CAST_POSE's ease-out, and the drink and shovel-dig samples (sampleDrinkPose, sampleShovelDigPose)
    drawFloor: NUMBER, primaryStep: 0, aerialP: NUMBER, aerialAt: NUMBER, aerialW: NUMBER, aerialKeep: NUMBER, weight: NUMBER, down: NUMBER, lever: NUMBER, recover: NUMBER, sip: NUMBER, arm: NUMBER, head: NUMBER };
  s.sweepSpin=0;s.primaryGripResidual=0;s.worldScale=1;s.headScale=asset.meta.headAttachment.defaultScale;s.seatY=0;s.minY=0;s.referenceHeight=1;s.downClearance=0;s.rollX=0;s.rollZ=0;s.clipTime=0;s.rollCompX=0;s.rollCompZ=0;
  s.aerialW=0; // AERIAL_CAST_POSE: nothing to ease out (was absent; the others are written before they are read)
  s.hammerLegSides=[s.hammerLegData.subarray(0,10),s.hammerLegData.subarray(10,20)];
  s.sourceAnkle=new Float64Array(6);s.standFeet=new Float64Array(20);s.standShare=1; // HERO_STAND: the ankles on the source skeleton; the stance's share of the pose (the idle's)
  if(proportions.head!==undefined)s.headScale=proportions.head;
  const sculpt=asset.body==='female'?HERO_FEMALE.sculpt:null;
  s.proportions={width:proportions.width,depth:proportions.depth,hands:proportions.hands};s.sculpt=sculpt;s.fit=fitProportions(asset,s.proportions,sculpt);
  if(sculpt)s.overlayParts=sculptOverlays(sculpt,proportions.depth/HERO_PROPORTIONS.depth,s.headScale/asset.meta.headAttachment.defaultScale);
  clipPose(asset, asset.clips.Idle, 0, s.pose); build(asset, s, s.pose); deform(asset, s);
  const ankleLocal=(out)=>{const inv=s.primaryScratch;for(const [side,lower,foot] of [[0,29,1],[1,31,36]]){inverseAffine(inv,0,s.global,lower*16);const x=s.global[foot*16+12],y=s.global[foot*16+13],z=s.global[foot*16+14],o=side*3;out[o]=inv[0]*x+inv[4]*y+inv[8]*z+inv[12];out[o+1]=inv[1]*x+inv[5]*y+inv[9]*z+inv[13];out[o+2]=inv[2]*x+inv[6]*y+inv[10]*z+inv[14];}};
  ankleLocal(s.ankleLocal);
  {const fit=s.fit;s.sourceFit={offsets:new Float64Array(n*3),inverseBinds:fit.inverseBinds};s.fit=s.sourceFit;build(asset,s,s.pose);ankleLocal(s.sourceAnkle);s.fit=fit;build(asset,s,s.pose);}
  {const q=s.fistScratch,a=new Float64Array(9),b=new Float64Array(9);for(let node=0;node<n;node++){qmat(s.fistBindLocal,node*9,asset.rest,node*10+3);matrixQuat(q,0,s.global,node*16);qmat(s.fistBindGlobal,node*9,q,0);}for(const [l,r] of FIST_PAIRS)for(const [target,source] of [[l,r],[r,l]]){const tp=asset.meta.nodes[target].parent,sp=asset.meta.nodes[source].parent;m3transpose(a,0,s.fistBindGlobal,tp*9);for(let k=0;k<9;k++)b[k]=s.fistBindGlobal[sp*9+k];b[0]*=-1;b[3]*=-1;b[6]*=-1;m3mul(s.fistMirrorC,(target*n+source)*9,a,0,b,0);}s.fistSource.set(asset.rest);s.other.set(asset.rest);s.fistMirrorRestError=0;for(const [l,r] of FIST_PAIRS)for(const [target,source] of [[l,r],[r,l]]){fistMirroredRotation(s,target,source);const o=target*10+3,d=Math.min(hypot4(s.other[o]-asset.rest[o],s.other[o+1]-asset.rest[o+1],s.other[o+2]-asset.rest[o+2],s.other[o+3]-asset.rest[o+3]),hypot4(s.other[o]+asset.rest[o],s.other[o+1]+asset.rest[o+1],s.other[o+2]+asset.rest[o+2],s.other[o+3]+asset.rest[o+3]));s.fistMirrorRestError=Math.max(s.fistMirrorRestError,d);}}
  let collar = Infinity, head = Infinity; for (const v of asset.meta.headAttachment.collarVertexIndices) collar = Math.min(collar, s.vertices[v * 6 + 1]);
  for (const m of asset.meta.meshes) if (m.node === asset.meta.headAttachment.node) for (let i = m.firstVertex; i < m.firstVertex + m.vertexCount; i++) head = Math.min(head, s.vertices[i * 6 + 1]);
  const axis = s.global[asset.meta.headAttachment.parent * 16 + 5]; if (!Number.isFinite(head) || Math.abs(axis) < .1) throw new Error('Invalid hero head seating');
  s.seatY = (collar - asset.meta.headAttachment.seatOverlap - head) / axis;
  build(asset, s, s.pose); deform(asset, s); let max = -Infinity; s.minY = Infinity;
  // Bounds belong to rendered triangles, never unused source vertices left by extraction.
  const braidFrom=asset.braid?asset.braid.firstVertex:Infinity;
  for (const v of asset.arrays.indices) { if(v>=braidFrom)continue; const y=s.vertices[v*6+1]; s.minY = Math.min(s.minY, y); max = Math.max(max, y); s.downClearance=Math.max(s.downClearance,-s.vertices[v*6+2]+.02); }
  s.referenceHeight = max - s.minY; if (!(s.referenceHeight > .1)) throw new Error('Invalid hero height');
  s.restHip = Float64Array.of(s.global[33*16+12], s.global[33*16+13], s.global[33*16+14]); // the idle hips: a swimmer's body is drawn about them (swimPose)
  // HERO_STAND's straighter back reaches further behind the hips: a knockdown's clearance allows for it
  {s.other.set(s.pose);standPose(asset,s,s.other);deform(asset,s);for(const v of asset.arrays.indices)if(v<braidFrom)s.downClearance=Math.max(s.downClearance,-s.vertices[v*6+2]+.02);build(asset,s,s.pose);deform(asset,s);}
  for(let side=0;side<2;side++){
    const foot=side===0?1:36,r=side*8,points=[],q=s.primaryScratch;let sole=Infinity;
    matrixQuat(q,0,s.global,foot*16);qinv(q,4,q,0);
    for(const mesh of asset.meta.meshes){if(mesh.skin<0)continue;const skin=asset.skins[mesh.skin];for(let v=mesh.firstVertex;v<mesh.firstVertex+mesh.vertexCount;v++){let influence=0;for(let k=0;k<4;k++)if(skin.joints[asset.arrays.joints[v*4+k]]===foot)influence+=asset.arrays.weights[v*4+k];if(influence>.5){sole=Math.min(sole,s.vertices[v*6+1]);qrot(q,8,q,4,s.vertices[v*6]-s.global[foot*16+12],s.vertices[v*6+1]-s.global[foot*16+13],s.vertices[v*6+2]-s.global[foot*16+14]);points.push(q[8],q[9],q[10]);}}}
    (s.hammerSoles||=[])[side]=Float64Array.from(points);
    s.hammerFeet[r]=s.global[foot*16+12];s.hammerFeet[r+1]=s.global[foot*16+13]+s.minY-sole+.0045;s.hammerFeet[r+2]=s.global[foot*16+14];matrixQuat(s.hammerFeet,r+3,s.global,foot*16);
  }

  if(asset.braid){build(asset,s,s.pose);deform(asset,s);initBraid(asset,s);}
  clipPose(asset, asset.clips.Roll, .08, s.other); build(asset, s, s.other); const b = asset.meta.reference.bodyNode * 16; s.rollX = s.global[b + 12]; s.rollZ = s.global[b + 14];
  return s;
}
export function createHeroFrame(asset) { return { asset, positionsNormals: new Float32Array(asset.vertexCount * 6), vertexCount: asset.vertexCount, indexCount: asset.indexCount, alpha: 1, tint: new Float32Array([1, 1, 1]), hitFlash: 0, leftSocket: new Float32Array(16), rightSocket: new Float32Array(16), packSocket: new Float32Array(16), packReady: false, powerSuit: false, suitPositionsNormals: new Float32Array(CLOSE_VIEW_POWER_SUIT_ARMOR_TRIANGLES * 3 * 6), suitVertexCount: 0, kitPositionsNormals: new Float32Array(KIT_BUFFER_TRIANGLES * 3 * 6), kitVertexCount: 0, kitSet: '', headPositionsNormals: new Float32Array(HEAD_OVERLAY_TRIANGLES * 3 * 6), skinTone: new Float32Array(4) /* her skin tone (cosmetics.ts skinToneVec): the hero shader's u_skinTone */, headVertexCount: 0, headKit: '', clampEye: new Float32Array(3), clampGlass: new Float32Array(3), clampEyeReady: false, bodyShade: 0,
  // Shadow Boxing afterimages: the same posed body drawn again, offset [dx, dy, dz, alpha] each (close-view-shadow-forms.ts).
  ghosts: new Float32Array(CLOSE_VIEW_SHADOW_FORMS.trail.max * 4), ghostCount: 0, ghostTint: new Float32Array(CLOSE_VIEW_SHADOW_FORMS.trail.tint), ready: false }; }

// ---------------------------------------------------------------- the female body and her braid
// The braid: a short chain of points hung from behind the head (head-local `root`, source Cleric units), drawn as a
// flattened, plaited tube of `sides` facets with a leather tie and a small tuft, in the hero's own indexed draw (no new
// buffer, texture, pass or draw call). Tim (2026-11-26): it no longer runs down her back over the pack; it comes from behind
// her head over the shoulder of the off hand and rests down her front, as in Standard View. Her blades are held in the
// source-right hand (anatomical left; the `rightSocket`), so the braid lies on torso-local +X (`side`), her right shoulder.
// Each frame the chain takes one damped Verlet step in model space with gravity, a little drag from the Wayfarer's own
// travel and lag from turning, then follow-the-leader lengths, a pull toward its rest `path` (torso-local, strongest where
// it crosses the shoulder: `hold` per segment), the front of the chest (and kit) and the floor. Fixed size: `segments` + 1
// points, at most `maxDt` per step.
export const HERO_BRAID = Object.freeze({
  segments: 8, length: .80, sides: 6, ringsPerSegment: 2,
  side: 1, // torso-local +X: the source-left arm, her anatomical right (the hand that does not hold the blade)
  root: Object.freeze([.26, -.22, -.13]), // head-local: behind the ear on that side, where the hair is gathered
  // The rest path, torso-local (x on `side`): from behind the head, over the top of the shoulder, down the front of the chest.
  // Only its directions are used (each segment's rest direction); the root itself follows the head.
  path: Object.freeze([[.10, .56, -.14], [.15, .48, -.08], [.165, .47, .02], [.15, .42, .11], [.14, .33, .17], [.135, .23, .20], [.13, .13, .19], [.13, .03, .18], [.13, -.07, .18]].map(Object.freeze)),
  hold: Object.freeze([.9, .9, .85, .6, .35, .22, .16, .16]), // per segment: the pull toward the path (over the shoulder it barely moves)
  radius: .046, tipRadius: .030, flat: .72, crease: .74, // plaits: every other ring narrower and turned half a facet
  tie: Object.freeze({ from: .86, to: .90, radius: 1.06 }), tuft: Object.freeze({ at: .95, flare: 1.2, tip: 1.0 }),
  hair: Object.freeze([Object.freeze([.47, .22]), Object.freeze([.44, .21])]), leather: Object.freeze([.40, .70]), // cleric-head.png texels
  gravity: 9, damping: .88, drag: .10, dragMax: .03, turnLag: .85, gap: .006,
  // The front surface under the braid: torso-local rays along +Z at `x` (on `side`) and `spread` either side, one per height
  // bin from `from` up to `top` (the shoulder; above it nothing is cast, so the root's run behind the neck is never pushed).
  profile: Object.freeze({ from: -.8, step: .05, bins: 25, x: .13, spread: .02 }), maxDt: .05, resetDt: .25, teleport: 2,
  frame: .6, // the tube's flat face turns toward the torso's up blended with this much of its forward (shoulder top, then chest)
});
// Source Cleric hair locks that form the small bun at the back of the head (connected pieces lying wholly behind it).
const BUN = Object.freeze({ behind: -.05, reach: -.40, locks: 4 });
const derived = new WeakMap();
function bunVertices(asset) {
  const head = asset.meta.meshes.find(m => m.node === asset.meta.headAttachment.node && m.name === 'ClericHead'), P = asset.arrays.positions, I = asset.arrays.indices;
  if (!head) return null;
  const parent = new Map(), keyOf = v => `${P[v * 3].toFixed(4)},${P[v * 3 + 1].toFixed(4)},${P[v * 3 + 2].toFixed(4)}`, find = k => { let r = k; while (parent.get(r) !== r) r = parent.get(r); parent.set(k, r); return r; };
  for (let v = head.firstVertex; v < head.firstVertex + head.vertexCount; v++) { const k = keyOf(v); if (!parent.has(k)) parent.set(k, k); }
  const last = head.firstVertex + head.vertexCount;
  for (let i = 0; i < I.length; i += 3) { if (I[i] < head.firstVertex || I[i] >= last) continue; const a = find(keyOf(I[i])); for (let k = 1; k < 3; k++) { const b = find(keyOf(I[i + k])); if (b !== a) parent.set(b, a); } }
  const reach = new Map();
  for (let v = head.firstVertex; v < last; v++) { const r = find(keyOf(v)), z = P[v * 3 + 2], e = reach.get(r) || [Infinity, -Infinity]; e[0] = Math.min(e[0], z); e[1] = Math.max(e[1], z); reach.set(r, e); }
  const locks = new Set([...reach].filter(([, e]) => e[1] < BUN.behind && e[0] < BUN.reach).map(([r]) => r));
  if (locks.size !== BUN.locks) return null;
  const out = new Uint8Array(asset.vertexCount); for (let v = head.firstVertex; v < last; v++) if (locks.has(find(keyOf(v)))) out[v] = 1;
  return out;
}
// The asset a body draws: the converted asset for the male Wayfarer; for the female one a derived copy (cached per source
// asset) without the bun and with the braid's vertices and triangles appended. Same nodes, clips, skins and textures.
export function closeViewHeroBodyAsset(asset, body) {
  if (!asset || body !== 'female') return asset;
  if (derived.has(asset)) return derived.get(asset);
  const bun = bunVertices(asset); if (!bun) { derived.set(asset, asset); return asset; }
  const B = HERO_BRAID, a = asset.arrays, remap = new Int32Array(asset.vertexCount).fill(-1);
  let kept = 0; for (let v = 0; v < asset.vertexCount; v++) if (!bun[v]) remap[v] = kept++;
  const hairRings = B.segments * B.ringsPerSegment + 1, braidVertices = (hairRings + 4) * B.sides + 1;
  const braidTriangles = (hairRings - 1) * B.sides * 2 + B.sides * 2 + B.sides * 2 + B.sides, vertexCount = kept + braidVertices;
  const tri = []; for (let i = 0; i < a.indices.length; i += 3) if (!bun[a.indices[i]] && !bun[a.indices[i + 1]] && !bun[a.indices[i + 2]]) tri.push(remap[a.indices[i]], remap[a.indices[i + 1]], remap[a.indices[i + 2]]);
  const bodyIndexCount = tri.length, indexCount = bodyIndexCount + braidTriangles * 3;
  if (indexCount > HERO_BODY_TRIANGLES * 3 || vertexCount > 65535) { derived.set(asset, asset); return asset; }
  const copy = (src, width, Type) => { const out = new Type(vertexCount * width); for (let v = 0; v < asset.vertexCount; v++) if (remap[v] >= 0) for (let k = 0; k < width; k++) out[remap[v] * width + k] = src[v * width + k]; return out; };
  const arrays = Object.assign(Object.create(null), a, { positions: copy(a.positions, 3, Float32Array), normals: copy(a.normals, 3, Float32Array), uvs: copy(a.uvs, 2, Float32Array), joints: copy(a.joints, 4, Uint16Array), weights: copy(a.weights, 4, Float32Array), materialLayers: copy(a.materialLayers, 1, Uint8Array), paletteClasses: copy(a.paletteClasses, 1, Uint8Array), indices: new Uint16Array(indexCount) });
  arrays.indices.set(tri);
  // Braid vertex layout: hair rings, two tie rings, two tuft rings, the tip. Texels: plait crests light, creases shaded.
  const first = kept, ring = (r) => first + r * B.sides, tieA = hairRings, tieB = hairRings + 1, tuftA = hairRings + 2, tuftB = hairRings + 3, tip = first + (hairRings + 4) * B.sides;
  for (let r = 0; r < hairRings + 4; r++) for (let k = 0; k < B.sides; k++) { const v = ring(r) + k, leather = r === tieA || r === tieB, uv = leather ? B.leather : B.hair[r < hairRings ? r & 1 : (r === tuftA ? 1 : 0)]; arrays.uvs[v * 2] = uv[0]; arrays.uvs[v * 2 + 1] = uv[1]; arrays.materialLayers[v] = 1; arrays.paletteClasses[v] = 0; }
  arrays.uvs[tip * 2] = B.hair[0][0]; arrays.uvs[tip * 2 + 1] = B.hair[0][1]; arrays.materialLayers[tip] = 1; arrays.paletteClasses[tip] = 0;
  let o = bodyIndexCount; const quad = (r0, r1) => { for (let k = 0; k < B.sides; k++) { const k1 = (k + 1) % B.sides, a0 = ring(r0) + k, a1 = ring(r0) + k1, b0 = ring(r1) + k, b1 = ring(r1) + k1; arrays.indices.set([a0, b0, b1, a0, b1, a1], o); o += 6; } };
  for (let r = 0; r < hairRings - 1; r++) quad(r, r + 1);
  quad(tieA, tieB); quad(tuftA, tuftB);
  for (let k = 0; k < B.sides; k++) { arrays.indices.set([ring(tuftB) + k, tip, ring(tuftB) + (k + 1) % B.sides], o); o += 3; }
  const meshes = []; let firstIndex = 0;
  for (const m of asset.meta.meshes) {
    let fv = -1, count = 0; for (let v = m.firstVertex; v < m.firstVertex + m.vertexCount; v++) if (remap[v] >= 0) { if (fv < 0) fv = remap[v]; count++; }
    let ic = 0; for (let i = 0; i < tri.length; i += 3) if (tri[i] >= fv && tri[i] < fv + count) ic += 3;
    if (count) meshes.push({ ...m, firstVertex: fv, vertexCount: count, firstIndex, indexCount: ic }); firstIndex += ic;
  }
  meshes.push({ name: 'Braid', node: asset.meta.headAttachment.parent, skin: -1, procedural: 'braid', firstVertex: first, vertexCount: braidVertices, firstIndex: bodyIndexCount, indexCount: braidTriangles * 3, materialLayer: 1, paletteClass: 'source' });
  const head = asset.meta.headAttachment, meta = { ...asset.meta, vertexCount, indexCount, meshes, headAttachment: { ...head, collarVertexIndices: head.collarVertexIndices.map(v => remap[v]) } };
  const out = refineHeroBody({ ...asset, meta, arrays, vertexCount, indexCount, body: 'female', braid: { firstVertex: first, vertexCount: braidVertices, hairRings, bunTriangles: (a.indices.length - bodyIndexCount) / 3, triangles: braidTriangles } });
  derived.set(asset, out); return out;
}
// HERO_FEMALE.refine on the derived female asset (setup only): the body mesh (first, from vertex 0 and index 0) gains vertices
// at its end and triangles in place; everything after it shifts. Attributes interpolate at midpoints: position, normal, uv,
// the four strongest joint weights (renormalised), material and palette class from the edge's first end. Over the triangle
// cap, the unrefined asset is kept.
function refineHeroBody(asset) {
  const R = HERO_FEMALE.refine, W = HERO_FEMALE.proportions, a = asset.arrays, body = asset.meta.meshes[0];
  if (!R || body?.name !== 'RogueBody' || body.firstVertex !== 0 || body.firstIndex !== 0) return asset;
  const n0 = body.vertexCount, pos = [], nor = [], uv = [], jn = [], wt = [], ml = [], pc = [];
  for (let v = 0; v < n0; v++) { for (let k = 0; k < 3; k++) { pos.push(a.positions[v * 3 + k]); nor.push(a.normals[v * 3 + k]); } uv.push(a.uvs[v * 2], a.uvs[v * 2 + 1]); for (let k = 0; k < 4; k++) { jn.push(a.joints[v * 4 + k]); wt.push(a.weights[v * 4 + k]); } ml.push(a.materialLayers[v]); pc.push(a.paletteClasses[v]); }
  const key = (v) => Math.round(pos[v * 3] * 1e5) + ',' + Math.round(pos[v * 3 + 1] * 1e5) + ',' + Math.round(pos[v * 3 + 2] * 1e5);
  const edgeKey = (p, q) => { const x = key(p), y = key(q); return x < y ? x + '|' + y : y + '|' + x; };
  const mid = (p, q) => {
    const v = pos.length / 3;
    for (let k = 0; k < 3; k++) { pos.push((pos[p * 3 + k] + pos[q * 3 + k]) / 2); nor.push(nor[p * 3 + k] + nor[q * 3 + k]); }
    const l = hypot3(nor[v * 3], nor[v * 3 + 1], nor[v * 3 + 2]) || 1; for (let k = 0; k < 3; k++) nor[v * 3 + k] /= l;
    uv.push((uv[p * 2] + uv[q * 2]) / 2, (uv[p * 2 + 1] + uv[q * 2 + 1]) / 2);
    const w = new Map(); for (const s of [p, q]) for (let k = 0; k < 4; k++) if (wt[s * 4 + k] > 0) w.set(jn[s * 4 + k], (w.get(jn[s * 4 + k]) || 0) + wt[s * 4 + k] / 2);
    const top = [...w].sort((x, y) => y[1] - x[1]).slice(0, 4), sum = top.reduce((t, e) => t + e[1], 0) || 1;
    for (let k = 0; k < 4; k++) { jn.push(top[k] ? top[k][0] : 0); wt.push(top[k] ? top[k][1] / sum : 0); }
    ml.push(ml[p]); pc.push(pc[p]); return v;
  };
  let tris = []; for (let i = 0; i < body.indexCount; i += 3) tris.push([a.indices[i], a.indices[i + 1], a.indices[i + 2], 0]);
  for (const [pass, B] of R.passes.entries()) {
    const inBox = (t) => { let x = 0, y = 0, z = 0; for (let k = 0; k < 3; k++) { x += pos[t[k] * 3]; y += pos[t[k] * 3 + 1]; z += pos[t[k] * 3 + 2]; } x *= W.width / 3; y /= 3; z *= W.depth / 3;
      const b = B.find(b => y > b.y0 && y < b.y1 && Math.abs(x) < b.x && (b.back !== undefined ? z < b.back : z > b.front)); return b ? (b.smooth === false ? 4 : 1) : 0; };
    const marked = tris.map(t => (pass === 0 || t[3] === 1) ? inBox(t) : 0), split = new Set();
    tris.forEach((t, i) => { if (marked[i]) for (let k = 0; k < 3; k++) split.add(edgeKey(t[k], t[(k + 1) % 3])); });
    const cache = new Map(), m = (p, q) => { const k = p < q ? p + ',' + q : q + ',' + p; if (!cache.has(k)) cache.set(k, mid(p, q)); return cache.get(k); }, next = [];
    tris.forEach((t, i) => {
      const s = [0, 1, 2].map(k => split.has(edgeKey(t[k], t[(k + 1) % 3]))), c = s.filter(Boolean).length, f = marked[i] || (c === 3 ? (t[3] === 4 ? 4 : 1) : t[3] === 1 ? 2 : t[3]);
      if (c === 0) { next.push(t); return; }
      if (c === 3) { const [p, q, r] = t, pq = m(p, q), qr = m(q, r), rp = m(r, p); next.push([p, pq, rp, f], [pq, q, qr, f], [rp, qr, r, f], [pq, qr, rp, f]); return; }
      const o = c === 1 ? s.indexOf(true) : s.indexOf(false) === 0 ? 1 : s.indexOf(false) === 1 ? 2 : 0; // c 1: the split edge first; c 2: the unsplit edge last
      const p = t[o], q = t[(o + 1) % 3], r = t[(o + 2) % 3], g = t[3] === 1 ? 2 : t[3];
      if (c === 1) { const pq = m(p, q); next.push([p, pq, r, g], [pq, q, r, g]); }
      else { const pq = m(p, q), qr = m(q, r); next.push([pq, q, qr, g], [p, pq, qr, g], [p, qr, r, g]); }
    });
    tris = next;
  }
  // Laplacian rounding of the patch's inside: position groups (seam copies move together) touched only by fully split triangles.
  const groups = new Map(), gOf = []; for (let v = 0; v < pos.length / 3; v++) { const k = key(v); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(v); gOf[v] = k; }
  const inside = new Map(), nbr = new Map();
  const touched = new Map(); // with R.ring, also the ring of vertices around the patch (touched by its border triangles), so it blends in
  for (const t of tris) for (let k = 0; k < 3; k++) { const g = gOf[t[k]]; inside.set(g, (inside.get(g) ?? true) && t[3] === 1); touched.set(g, (touched.get(g) ?? 0) | (t[3] === 1 || t[3] === 2 ? 1 : t[3] === 4 ? 2 : 0)); if (!nbr.has(g)) nbr.set(g, new Set()); nbr.get(g).add(gOf[t[(k + 1) % 3]]); nbr.get(g).add(gOf[t[(k + 2) % 3]]); }
  const crotch = (g) => { const v = groups.get(g)[0]; return Math.abs(pos[v * 3]) * W.width < R.ring.x && pos[v * 3 + 1] < R.ring.y; }; // the inner thighs keep their gap
  const movable = R.ring ? [...touched].filter(e => e[1] === 1 && (inside.get(e[0]) || !crotch(e[0]))).map(e => e[0]) : [...inside].filter(e => e[1]).map(e => e[0]), at = new Map(); for (const [g, vs] of groups) at.set(g, [pos[vs[0] * 3], pos[vs[0] * 3 + 1], pos[vs[0] * 3 + 2]]);
  for (let it = 0; it < R.smooth; it++) {
    const moved = movable.map(g => { const c = [0, 0, 0], ns = nbr.get(g); for (const h of ns) { const q = at.get(h); c[0] += q[0]; c[1] += q[1]; c[2] += q[2]; } const p = at.get(g); return p.map((x, k) => x + R.lambda * (c[k] / ns.size - x)); });
    movable.forEach((g, i) => at.set(g, moved[i]));
  }
  const fn = new Map(); for (const t of tris) { const [p, q, r] = t.slice(0, 3).map(v => at.get(gOf[v])), u = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], w = [r[0] - p[0], r[1] - p[1], r[2] - p[2]], c = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; for (let k = 0; k < 3; k++) { const g = gOf[t[k]], e = fn.get(g) || [0, 0, 0]; e[0] += c[0]; e[1] += c[1]; e[2] += c[2]; fn.set(g, e); } }
  for (const g of movable) { const p = at.get(g), e = fn.get(g), l = Math.hypot(...e) || 1; for (const v of groups.get(g)) for (let k = 0; k < 3; k++) { pos[v * 3 + k] = p[k]; nor[v * 3 + k] = e[k] / l; } }
  const added = pos.length / 3 - n0, bodyIndices = tris.length * 3, delta = bodyIndices - body.indexCount, vertexCount = asset.vertexCount + added, indexCount = asset.indexCount + delta;
  if (indexCount > HERO_BODY_TRIANGLES * 3 || vertexCount > 65535) return asset;
  const shift = (v) => v < n0 ? v : v + added, grow = (src, width, Type, mine) => { const out = new Type(vertexCount * width); out.set(mine, 0); out.set(src.subarray(n0 * width), (n0 + added) * width); return out; };
  const indices = new Uint16Array(indexCount); tris.forEach((t, i) => { indices[i * 3] = t[0]; indices[i * 3 + 1] = t[1]; indices[i * 3 + 2] = t[2]; });
  for (let i = body.indexCount; i < asset.indexCount; i++) indices[i + delta] = shift(a.indices[i]);
  const arrays = Object.assign(Object.create(null), a, { positions: grow(a.positions, 3, Float32Array, pos), normals: grow(a.normals, 3, Float32Array, nor), uvs: grow(a.uvs, 2, Float32Array, uv), joints: grow(a.joints, 4, Uint16Array, jn), weights: grow(a.weights, 4, Float32Array, wt), materialLayers: grow(a.materialLayers, 1, Uint8Array, ml), paletteClasses: grow(a.paletteClasses, 1, Uint8Array, pc), indices });
  const meshes = asset.meta.meshes.map((m, i) => i === 0 ? { ...m, vertexCount: n0 + added, indexCount: bodyIndices } : { ...m, firstVertex: m.firstVertex + added, firstIndex: m.firstIndex + delta });
  const head = asset.meta.headAttachment, meta = { ...asset.meta, vertexCount, indexCount, meshes, headAttachment: { ...head, collarVertexIndices: head.collarVertexIndices.map(shift) } };
  return { ...asset, meta, arrays, vertexCount, indexCount, braid: { ...asset.braid, firstVertex: asset.braid.firstVertex + added }, refined: { vertices: added, triangles: delta / 3 } };
}
// Standard kit, suit kit and suit armour pieces re-fitted once to the sculpted body (bind space, as authored for the male fit).
function sculptOverlays(S, depthRatio, headRatio) {
  const map = new Map(), p = new Float64Array(3), hx = 0, hy = 2.127, hz = 0;
  const chest = { ...S, bust: { ...S.bust, depth: S.bust.depth + S.bust.kit, down: S.bust.down + S.bust.kitDown } }; // the plates on the chest (node 24) keep their clearance to the refined, rounder bust
  for (const part of [...CLOSE_VIEW_WAYFARER_KIT, ...CLOSE_VIEW_SUIT_KIT, ...CLOSE_VIEW_SUIT_HELMET, ...CLOSE_VIEW_POWER_SUIT_ARMOR, ...CLOSE_VIEW_CRYSTAL_KIT, ...CLOSE_VIEW_WRAITH_KIT, ...CLOSE_VIEW_ASCETIC_KIT, ...CLOSE_VIEW_ASCETIC_KIT_F, ...CLOSE_VIEW_CALLOW_KIT, ...CLOSE_VIEW_LIKENESS_KIT, ...CLOSE_VIEW_MANTLE_KIT, ...CLOSE_VIEW_CLAMP_HEAD, ...CLOSE_VIEW_CRYSTAL_MASK_HEAD, ...CLOSE_VIEW_ANTLER_HEAD, ...CLOSE_VIEW_BLOOM_HEAD, ...BOSS_HELMET_HEAD_PARTS, ...RELIC_KIT_PARTS]) {
    map.set(part, part.vertices.map(v => {
      if (part.node === 3) return [hx + (v[0] - hx) * headRatio, hy + (v[1] - hy) * headRatio, hz + (v[2] - hz) * headRatio];
      sculptHeroPoint(part.node === 24 ? chest : S, v[0], v[1], v[2] * depthRatio, p); return [p[0], p[1], p[2]];
    }));
  }
  return map;
}
function torsoLocal(g, o, x, y, z, out) { const dx = x - g[o + 12], dy = y - g[o + 13], dz = z - g[o + 14]; out[0] = g[o] * dx + g[o + 1] * dy + g[o + 2] * dz; out[1] = g[o + 4] * dx + g[o + 5] * dy + g[o + 6] * dz; out[2] = g[o + 8] * dx + g[o + 9] * dy + g[o + 10] * dz; return out; }
// Once per pose state: the front surface under the braid (body, and every strap or plate the kit may draw) as the torso sees it.
function initBraid(asset, s) {
  const B = HERO_BRAID, F = B.profile, front = new Float64Array(F.bins).fill(-Infinity), g = s.global, t = 24 * 16, tri = new Float64Array(9), q = new Float64Array(3);
  // Rays along torso-local +Z at the braid's line and either side of it, one per height bin, against every rendered triangle.
  const hit = () => {
    const x0 = tri[0], y0 = tri[1], x1 = tri[3], y1 = tri[4], x2 = tri[6], y2 = tri[7], den = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2); if (Math.abs(den) < 1e-12) return;
    const lo = Math.max(0, Math.floor((Math.min(y0, y1, y2) - F.from) / F.step)), hi = Math.min(F.bins - 1, Math.floor((Math.max(y0, y1, y2) - F.from) / F.step) + 1);
    for (let bin = lo; bin <= hi; bin++) for (let r = -1; r <= 1; r++) {
      const x = B.side * F.x + r * F.spread, y = F.from + (bin + .5) * F.step, l0 = ((y1 - y2) * (x - x2) + (x2 - x1) * (y - y2)) / den, l1 = ((y2 - y0) * (x - x2) + (x0 - x2) * (y - y2)) / den, l2 = 1 - l0 - l1;
      if (l0 >= 0 && l1 >= 0 && l2 >= 0) front[bin] = Math.max(front[bin], l0 * tri[2] + l1 * tri[5] + l2 * tri[8]);
    }
  };
  const braidFrom = asset.braid.firstVertex, I = asset.arrays.indices;
  for (let i = 0; i < asset.indexCount; i += 3) { if (I[i] >= braidFrom) continue; for (let k = 0; k < 3; k++) { const v = I[i + k] * 6; torsoLocal(g, t, s.vertices[v], s.vertices[v + 1], s.vertices[v + 2], q); tri.set(q, k * 3); } hit(); }
  const skin = asset.skins[0], m = s.skinMatrices[0];
  for (const part of [...CLOSE_VIEW_WAYFARER_KIT, ...CLOSE_VIEW_SUIT_KIT, ...CLOSE_VIEW_POWER_SUIT_ARMOR]) {
    const j = skin.joints.indexOf(part.node); if (j < 0 || part.node === 3) continue; const k = j * 16, verts = s.overlayParts?.get(part) || part.vertices;
    for (let i = 0; i + 2 < verts.length; i += 3) { for (let c = 0; c < 3; c++) { const v = verts[i + c]; torsoLocal(g, t, m[k] * v[0] + m[k + 4] * v[1] + m[k + 8] * v[2] + m[k + 12], m[k + 1] * v[0] + m[k + 5] * v[1] + m[k + 9] * v[2] + m[k + 13], m[k + 2] * v[0] + m[k + 6] * v[1] + m[k + 10] * v[2] + m[k + 14], q); tri.set(q, c * 3); } hit(); }
  }
  // Each bin answers for its neighbours too, so a sloping surface never lets a point slip under it between bins.
  const wide = Float64Array.from(front); for (let i = 0; i < F.bins; i++) for (const n of [i - 1, i + 1]) if (n >= 0 && n < F.bins) wide[i] = Math.max(wide[i], front[n]);
  const n = B.segments + 1, rest = new Float64Array(B.segments * 3); // each segment's rest direction, torso-local
  for (let i = 0; i < B.segments; i++) { const a = B.path[i], b = B.path[i + 1], d = [(b[0] - a[0]) * B.side, b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d); for (let k = 0; k < 3; k++) rest[i * 3 + k] = d[k] / l; }
  s.braid = { front: wide, rest, dir: new Float64Array(3), points: new Float64Array(n * 3), prev: new Float64Array(n * 3), scratch: new Float64Array(3), local: new Float64Array(3), ready: false, lastMs: 0, lastX: 0, lastY: 0, lastYaw: 0, segment: B.length / B.segments };
  braidStep(asset, s, null, 0, 1); writeBraid(asset, s);
}
function braidRoot(s, out) {
  const r = HERO_BRAID.root, g = s.global, o = 41 * 16; // the Cleric head node: scale and seat included
  out[0] = g[o] * r[0] + g[o + 4] * r[1] + g[o + 8] * r[2] + g[o + 12]; out[1] = g[o + 1] * r[0] + g[o + 5] * r[1] + g[o + 9] * r[2] + g[o + 13]; out[2] = g[o + 2] * r[0] + g[o + 6] * r[1] + g[o + 10] * r[2] + g[o + 14];
}
// Segment i's rest direction in model space (the torso's own frame turns its path), into s.braid.dir.
function braidRestDir(s, i) { const R = s.braid.rest, d = s.braid.dir, g = s.global, t = 24 * 16, o = i * 3, x = R[o], y = R[o + 1], z = R[o + 2]; d[0] = g[t] * x + g[t + 4] * y + g[t + 8] * z; d[1] = g[t + 1] * x + g[t + 5] * y + g[t + 9] * z; d[2] = g[t + 2] * x + g[t + 6] * y + g[t + 10] * z; const l = Math.sqrt(d[0] * d[0] + d[1] * d[1] + d[2] * d[2]) || 1; d[0] /= l; d[1] /= l; d[2] /= l; return d; }
// One step of the chain. `input` null (or reduced motion, a long gap, a teleport) hangs it at rest from the current pose.
function braidStep(asset, s, input, yaw, scale) {
  const B = HERO_BRAID, F = B.profile, b = s.braid, P = b.points, Q = b.prev, g = s.global, t = 24 * 16, q = b.scratch, n = B.segments + 1, L = b.segment;
  const radius = B.radius * B.flat + B.gap, d = b.dir;
  braidRoot(s, q);
  const dt = input ? (input.nowMs - b.lastMs) / 1000 : NaN, moved = input ? hypot2(input.x - b.lastX, input.y - b.lastY) : 0;
  const rest = !input || input.reducedMotion || !b.ready || !(dt >= 0) || dt > B.resetDt || moved > B.teleport;
  if (rest) { P[0] = q[0]; P[1] = q[1]; P[2] = q[2]; for (let i = 1; i < n; i++) { braidRestDir(s, i - 1); P[i * 3] = P[i * 3 - 3] + d[0] * L; P[i * 3 + 1] = P[i * 3 - 2] + d[1] * L; P[i * 3 + 2] = P[i * 3 - 1] + d[2] * L; } }
  else if (dt > 0) {
    const h = Math.min(dt, B.maxDt), damp = Math.pow(B.damping, h * 60), cy = Math.cos(yaw), sy = Math.sin(yaw);
    // travel and turning: the world-fixed air the braid hangs in, seen from the body
    let wx = input.x - b.lastX, wy = input.y - b.lastY, mz = (wx * cy + wy * sy) / scale * B.drag, mx = (-wx * sy + wy * cy) / scale * B.drag; const ml = hypot2(mx, mz); if (ml > B.dragMax) { mx *= B.dragMax / ml; mz *= B.dragMax / ml; }
    let turn = yaw - b.lastYaw; turn = Math.atan2(Math.sin(turn), Math.cos(turn)) * B.turnLag; const tc = Math.cos(turn), ts = Math.sin(turn);
    for (let i = 1; i < n * 2; i++) { if (i === n) continue; const A = i < n ? P : Q, o = (i % n) * 3, x = A[o] - q[0], z = A[o + 2] - q[2]; A[o] = q[0] + (-z * ts + x * tc) - mx; A[o + 2] = q[2] + (z * tc + x * ts) - mz; }
    for (let i = 1; i < n; i++) { const o = i * 3; for (let k = 0; k < 3; k++) { const v = (P[o + k] - Q[o + k]) * damp; Q[o + k] = P[o + k]; P[o + k] += v + (k === 1 ? -B.gravity * h * h : 0); } }
    P[0] = q[0]; P[1] = q[1]; P[2] = q[2];
  } else return; // the same clock (a pause, a second draw of one frame): the braid is held exactly where it was
  // One follow-the-leader pass from the root: the length (with a pull toward the rest path), the front of the chest and kit
  // (pushed out along the torso's forward, then set back on the segment's length) and the floor.
  for (let i = 1; i < n; i++) {
    const o = i * 3, k = B.hold[i - 1]; let dx = P[o] - P[o - 3], dy = P[o + 1] - P[o - 2], dz = P[o + 2] - P[o - 1], l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
    braidRestDir(s, i - 1); dx = dx / l * (1 - k) + d[0] * k; dy = dy / l * (1 - k) + d[1] * k; dz = dz / l * (1 - k) + d[2] * k; l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
    P[o] = P[o - 3] + dx / l * L; P[o + 1] = P[o - 2] + dy / l * L; P[o + 2] = P[o - 1] + dz / l * L;
    const c = torsoLocal(g, t, P[o], P[o + 1], P[o + 2], b.local), bin = Math.floor((c[1] - F.from) / F.step), surface = bin >= 0 && bin < F.bins ? b.front[bin] + radius : -Infinity;
    if (c[2] < surface) {
      const push = surface - c[2]; dx = P[o] + g[t + 8] * push - P[o - 3]; dy = P[o + 1] + g[t + 9] * push - P[o - 2]; dz = P[o + 2] + g[t + 10] * push - P[o - 1]; l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
      P[o] = P[o - 3] + dx / l * L; P[o + 1] = P[o - 2] + dy / l * L; P[o + 2] = P[o - 1] + dz / l * L;
    }
    const floor = s.minY + B.radius; if (P[o + 1] < floor) P[o + 1] = floor;
  }
  if (rest) Q.set(P);
  if (input) { b.ready = true; b.lastMs = input.nowMs; b.lastX = input.x; b.lastY = input.y; b.lastYaw = yaw; }
}
// The tube's facet directions, once: for facet k of a ring turned by `twist` (0 or half a facet), the lateral and depth
// weights of the vertex (cos, sin) and of its normal (cos and sin / flat, divided by that length, which is the same for every
// ring since the frame's two axes are unit and square). [plain ring: c, s, nc, ns per facet; then the half-turned ring]
const BRAID_FACETS = (() => { const B = HERO_BRAID, step = TAU / B.sides, out = new Float64Array(B.sides * 8);
  for (let h = 0; h < 2; h++) for (let k = 0; k < B.sides; k++) { const a = k * step + h * step / 2, c = Math.cos(a), sn = Math.sin(a), l = Math.sqrt(c * c + sn * sn / (B.flat * B.flat)) || 1, o = (h * B.sides + k) * 4; out[o] = c; out[o + 1] = sn; out[o + 2] = c / l; out[o + 3] = sn / B.flat / l; }
  return out; })();
// One ring of the tube at `u` along the chain (r < 0: the tip vertex). Module-level, so a frame allocates nothing.
function braidRing(asset, s, r, u, radius, half) {
  const B = HERO_BRAID, P = s.braid.points, v = s.vertices, n = B.segments + 1, g = s.global, t = 24 * 16, A = asset.braid, first = A.firstVertex, sides = B.sides;
  const f = clamp(u) * (n - 1), i = Math.min(n - 2, Math.floor(f)), w = f - i, o = i * 3;
  const px = P[o] + (P[o + 3] - P[o]) * w, py = P[o + 1] + (P[o + 4] - P[o + 1]) * w, pz = P[o + 2] + (P[o + 5] - P[o + 2]) * w;
  let tx = P[o + 3] - P[o], ty = P[o + 4] - P[o + 1], tz = P[o + 5] - P[o + 2]; { const l = Math.sqrt(tx * tx + ty * ty + tz * tz) || 1; tx /= l; ty /= l; tz /= l; }
  // depth axis: the torso's up blended with its forward, kept square to the tangent (the flat face lies on the shoulder's
  // top, then on the chest); the lateral axis completes the frame (depth = tangent x lateral, as the winding expects)
  let bx = g[t + 4] + g[t + 8] * B.frame, by = g[t + 5] + g[t + 9] * B.frame, bz = g[t + 6] + g[t + 10] * B.frame; let d = bx * tx + by * ty + bz * tz; bx -= d * tx; by -= d * ty; bz -= d * tz;
  let l = Math.sqrt(bx * bx + by * by + bz * bz); if (l < .2) { bx = g[t]; by = g[t + 1]; bz = g[t + 2]; d = bx * tx + by * ty + bz * tz; bx -= d * tx; by -= d * ty; bz -= d * tz; l = Math.sqrt(bx * bx + by * by + bz * bz); } // (a tangent along it: the side instead)
  l = l || 1; bx /= l; by /= l; bz /= l;
  const ax = by * tz - bz * ty, ay = bz * tx - bx * tz, az = bx * ty - by * tx;
  if (r < 0) { const o2 = (first + (A.hairRings + 4) * sides) * 6; v[o2] = px; v[o2 + 1] = py; v[o2 + 2] = pz; v[o2 + 3] = tx; v[o2 + 4] = ty; v[o2 + 5] = tz; return; }
  const T = BRAID_FACETS, fy = B.flat * radius;
  for (let k = 0, e = half ? sides * 4 : 0; k < sides; k++, e += 4) {
    const c = T[e] * radius, sn = T[e + 1] * fy, nc = T[e + 2], ns = T[e + 3], o2 = (first + r * sides + k) * 6;
    v[o2] = px + ax * c + bx * sn; v[o2 + 1] = py + ay * c + by * sn; v[o2 + 2] = pz + az * c + bz * sn;
    v[o2 + 3] = ax * nc + bx * ns; v[o2 + 4] = ay * nc + by * ns; v[o2 + 5] = az * nc + bz * ns;
  }
}
// The tube, written into the posed vertex array (model space) once the chain has stepped.
function writeBraid(asset, s) {
  const B = HERO_BRAID, H = asset.braid.hairRings, T = B.tie, U = B.tuft;
  for (let r = 0; r < H; r++) { const u = r / (H - 1) * T.from, radius = B.radius + (B.tipRadius - B.radius) * clamp(u / T.from); braidRing(asset, s, r, u, radius * (r & 1 ? B.crease : 1), (r & 1) === 1); }
  braidRing(asset, s, H, T.from, B.tipRadius * T.radius, false); braidRing(asset, s, H + 1, T.to, B.tipRadius * T.radius, false);
  braidRing(asset, s, H + 2, T.to, B.tipRadius * .9, true); braidRing(asset, s, H + 3, U.at, B.tipRadius * U.flare, true); braidRing(asset, s, -1, U.tip, 0, false);
}

// Source action intervals/contact markers are visual only; no event is emitted here.
export const HERO_CLIP_POLICY = Object.freeze({ melee: 'Dagger_Attack', hammer: 'Dagger_Attack2', punch: 'Punch', dodge: 'Roll', hit: 'RecieveHit', death: 'Death', interact: 'PickUp', contact: .18, sourceContact: .35 });
function rotateX(pose, node, angle) { const o = node * 10 + 3, s = Math.sin(angle / 2), c = Math.cos(angle / 2), x = pose[o], y = pose[o + 1], z = pose[o + 2], w = pose[o + 3]; pose[o] = x * c + w * s; pose[o + 1] = y * c + z * s; pose[o + 2] = z * c - y * s; pose[o + 3] = w * c - x * s; }
function rotateZ(pose,node,angle){const o=node*10+3,s=Math.sin(angle/2),c=Math.cos(angle/2),x=pose[o],y=pose[o+1],z=pose[o+2],w=pose[o+3];pose[o]=x*c+y*s;pose[o+1]=y*c-x*s;pose[o+2]=z*c+w*s;pose[o+3]=w*c-z*s;}
const FIST_PAIRS=[[13,23],[12,22],[11,21],[7,18]],FIST_ARMS=[13,23,12,22,11,21,7,18],FIST_OWN=[6,5,9,8,17,14,20,19];
function qmat(out,o,q,k){const x=q[k],y=q[k+1],z=q[k+2],w=q[k+3];out[o]=1-2*(y*y+z*z);out[o+1]=2*(x*y+z*w);out[o+2]=2*(x*z-y*w);out[o+3]=2*(x*y-z*w);out[o+4]=1-2*(x*x+z*z);out[o+5]=2*(y*z+x*w);out[o+6]=2*(x*z+y*w);out[o+7]=2*(y*z-x*w);out[o+8]=1-2*(x*x+y*y);}
function m3mul(out,o,a,x,b,y){for(let c=0;c<3;c++)for(let r=0;r<3;r++)out[o+c*3+r]=a[x+r]*b[y+c*3]+a[x+3+r]*b[y+c*3+1]+a[x+6+r]*b[y+c*3+2];}
function m3transpose(out,o,a,x){for(let c=0;c<3;c++)for(let r=0;r<3;r++)out[o+c*3+r]=a[x+r*3+c];}
function m3quat(out,o,m,k){const a=m[k],b=m[k+1],c=m[k+2],d=m[k+3],e=m[k+4],f=m[k+5],g=m[k+6],h=m[k+7],i=m[k+8],tr=a+e+i;let x,y,z,w;if(tr>0){const s=Math.sqrt(tr+1)*2;w=s/4;x=(f-h)/s;y=(g-c)/s;z=(b-d)/s;}else if(a>e&&a>i){const s=Math.sqrt(1+a-e-i)*2;w=(f-h)/s;x=s/4;y=(d+b)/s;z=(g+c)/s;}else if(e>i){const s=Math.sqrt(1+e-a-i)*2;w=(g-c)/s;x=(d+b)/s;y=s/4;z=(h+f)/s;}else{const s=Math.sqrt(1+i-a-e)*2;w=(b-d)/s;x=(g+c)/s;y=(h+f)/s;z=s/4;}const l=hypot4(x,y,z,w)||1;out[o]=x/l;out[o+1]=y/l;out[o+2]=z/l;out[o+3]=w/l;}
function fistMirroredRotation(state,target,source){const s=state.fistScratch,bo=source*9,co=(target*state.asset.meta.nodes.length+source)*9,so=source*10+3,to=target*10+3;qmat(s,0,state.fistSource,so);m3transpose(s,9,state.fistBindLocal,bo);m3mul(s,18,s,0,s,9);m3mul(s,27,state.fistMirrorC,co,s,18);m3transpose(s,36,state.fistMirrorC,co);m3mul(s,45,s,27,s,36);m3mul(s,54,s,45,state.fistBindLocal,target*9);m3quat(state.other,to,s,54);}
function fistPose(asset,state,time,lead){clipPose(asset,asset.clips.Punch,time,state.fistSource);state.other.set(state.pose);for(const node of FIST_OWN)for(let k=0;k<4;k++)state.other[node*10+3+k]=state.fistSource[node*10+3+k];if(lead==='left'){for(const [l,r] of FIST_PAIRS){fistMirroredRotation(state,l,r);fistMirroredRotation(state,r,l);}}else for(const node of FIST_ARMS)for(let k=0;k<4;k++)state.other[node*10+3+k]=state.fistSource[node*10+3+k];}
function fistLayer(pose,step,lead,amount){const opening=lead==='left'?'left':'right',hand=step===2?(opening==='left'?'right':'left'):opening,left=hand==='left',upper=left?12:22,lower=left?11:21,other=left?22:12,side=left?-1:1,w=clamp(amount);
  rotateX(pose,28,-.05*w);rotateX(pose,27,(step===3?.20:.10)*w);rotateZ(pose,27,side*(step===2?-.10:.13)*w);rotateZ(pose,24,side*(step===2?-.16:.20)*w);
  if(step===3){rotateX(pose,upper,-.62*w);rotateZ(pose,upper,side*.72*w);rotateX(pose,lower,-.78*w);}else rotateX(pose,other,-.08*w);
}
function sourceTime(p, duration) { return duration * (p < .18 ? p / .18 * .35 : .35 + (p - .18) / .82 * .65); }
function fistSourceTime(p,duration){return duration*(p<.08?.35+.05*smoothstep(p/.08):.4+.35*smoothstep((p-.08)/.92));}
function fistReadyPose(asset,state,pose,charge,lead){const w=clamp(charge);if(!(w>0))return;fistPose(asset,state,asset.clips.Punch.duration*.2,lead);blend(pose,state.other,.58*w);}
// The Iron Fists' training chain (Tim, 2026-11-13: "right cross, left jab, right uppercut, then the kick... wind-up, punch,
// follow-through", one rhythm, back to a guard). Presentation only: the accepted action's clock and contact own the blow.
// Per step, hand targets from the striking shoulder as [out, up, forward] in arm reaches (out < 0 crosses toward the centre
// line): the chamber (the wind-up's end), the strike (at contact) and the follow-through; then the hand is back in guard by
// `guardAt` (the next step may begin there: IRON_FISTS.gate over the 380 ms record), the guard is held to `holdTo` and eases
// to the carry by the end. `twist` [wind-up, strike]: the striking shoulder drawn back (+) and driven through (-), radians;
// `lean` [wind-up, strike] forward (+); `dip`: the uppercut's planted crouch in the wind-up, rising through the blow.
// Displayed right = source-left arm. A step thrown out of the last one's guard (record `fistChain`) starts in guard; a charged
// release starts at its chamber. Reduced motion keeps the arm paths and `reduced` of the body motion.
export const FIST_CHAIN_POSE = Object.freeze({
  chamberAt: .62, followTo: .45, guardAt: .55, holdTo: .62, reduced: .55,
  guard: Object.freeze([-.16, .22, .42]), charge: Object.freeze([.06, -.06, -.18]),
  steps: Object.freeze({
    dash: Object.freeze({ chamber: Object.freeze([.06, -.06, .10]), strike: Object.freeze([-.26, .10, .98]), follow: Object.freeze([-.34, .08, .92]), twist: Object.freeze([.32, -.46]), lean: Object.freeze([-.04, .24]), dip: 0, pitch: -.05 }),
    jab: Object.freeze({ chamber: Object.freeze([-.22, .20, .22]), strike: Object.freeze([-.14, .14, 1]), follow: Object.freeze([-.18, .18, .62]), twist: Object.freeze([.08, -.24]), lean: Object.freeze([0, .12]), dip: 0, pitch: -.05 }),
    uppercut: Object.freeze({ chamber: Object.freeze([.06, -.46, .20]), strike: Object.freeze([-.24, .30, .62]), follow: Object.freeze([-.26, .42, .50]), twist: Object.freeze([.24, -.30]), lean: Object.freeze([.16, -.10]), dip: .4, pitch: -.45 }),
  }),
  // The awakened kick (fistStep 4, the roundhouse): the knee chambered, the leg out at contact while she spins once (a sweep all
  // round), held, drawn back and planted; `up`/`fwd` are the right ankle's lift and reach in heights of the hero.
  kick: Object.freeze({ chamber: Object.freeze([.44, .08]), strike: Object.freeze([.30, .44]), spinFrom: .12, spinTo: .62, lean: .16 }),
});
const FIST_DESCRIPTORS = Object.freeze(Object.fromEntries(['dash','jab','uppercut'].map(m=>[m,Object.freeze({v:1,kind:'iron-fists',move:m,contactMs:90,durationMs:380})])));
const FIST_MOVES = Object.freeze(['dash','dash','jab','uppercut']), BOTH_ARMS = Object.freeze([SOURCE_LEFT_ARM, SOURCE_RIGHT_ARM]);
function lerp3(out,o,a,b,k){for(let i=0;i<3;i++)out[o+i]=a[i]+(b[i]-a[i])*k;}
// Where the striking hand is (written to out.aim, arm reaches) and the body's twist/lean/dip shares at progress p.
function fistChainSample(S,p,c,chained,fromCharge,out){
  const F=FIST_CHAIN_POSE,w0=c*F.chamberAt,f1=c+(F.guardAt-c)*F.followTo,a=out.aim,G=F.guard;
  if(p<w0){const k=smoothstep(p/Math.max(1e-6,w0));if(fromCharge>0){for(let i=0;i<3;i++)a[i]=S.chamber[i]+F.charge[i]*fromCharge*(1-k);out.load=1;}else{lerp3(a,0,G,S.chamber,k);out.load=k;}out.drive=0;} // a charged release leaves its held chamber
  else if(p<c){const k=smoothstep((p-w0)/Math.max(1e-6,c-w0));lerp3(a,0,S.chamber,S.strike,k);out.load=1-k;out.drive=k;}
  else if(p<f1){const k=smoothstep((p-c)/Math.max(1e-6,f1-c));lerp3(a,0,S.strike,S.follow,k);out.load=0;out.drive=1;}
  else if(p<F.guardAt){const k=smoothstep((p-f1)/Math.max(1e-6,F.guardAt-f1));lerp3(a,0,S.follow,G,k);out.load=0;out.drive=1-k;}
  else{lerp3(a,0,G,G,0);out.load=0;out.drive=0;}
  // the guard's own weight: in from the carry over the wind-up (or held from the last step or the charge), out after `holdTo`
  const into=chained||fromCharge>0?1:smoothstep(p/Math.max(1e-6,w0)),outOf=1-smoothstep((p-F.holdTo)/(1-F.holdTo));
  out.weight=Math.min(into,outOf);
}
const FIST_SAMPLE={aim:new Float64Array(3),load:0,drive:0,weight:0};
function fistArmTarget(state,arm,R,off,t){const g=state.global,s=arm.shoulder*16;t[0]=g[s+12]+arm.sign*off[0]*R;t[1]=g[s+13]+off[1]*R;t[2]=g[s+14]+off[2]*R;}
function fistReach(state,arm){const g=state.global,s=arm.shoulder*16,e=arm.elbow*16,h=arm.wrist*16;return hypot3(g[e+12]-g[s+12],g[e+13]-g[s+13],g[e+14]-g[s+14])+hypot3(g[h+12]-g[e+12],g[h+13]-g[e+13],g[h+14]-g[e+14]);}
// Both hands to the guard, and the striking one along its path; the body loads and drives. `charge` > 0: held at the chamber,
// tightening (a charge in progress, or the entry of a charged release).
function fistChainPose(asset,state,pose,move,p,contact,lead,chained=false,fromCharge=false,held=0,reducedMotion=false){
  const F=FIST_CHAIN_POSE,S=F.steps[move]||F.steps.dash,c=clamp(contact,.05,.5),q=FIST_SAMPLE;
  fistChainSample(S,p,c,chained,+fromCharge||0,q);
  if(held>0){const h=clamp(held);q.aim[0]=S.chamber[0]+F.charge[0]*h;q.aim[1]=S.chamber[1]+F.charge[1]*h;q.aim[2]=S.chamber[2]+F.charge[2]*h;q.load=.7+.3*h;q.drive=0;q.weight=1;}
  const w=q.weight;state.clip=move==='dash'?'derived-right-cross':move==='jab'?'derived-left-jab':'derived-right-uppercut';state.clipTime=p;if(!(w>0))return;
  const strike=lead>0?SOURCE_LEFT_ARM:SOURCE_RIGHT_ARM,guardArm=strike===SOURCE_LEFT_ARM?SOURCE_RIGHT_ARM:SOURCE_LEFT_ARM,body=(reducedMotion?F.reduced:1)*w;
  const twist=(S.twist[0]*q.load+S.twist[1]*q.drive)*body,lean=(S.lean[0]*q.load+S.lean[1]*q.drive)*body;
  // the body: hips and chest turn the striking shoulder back then through; the weight forward; the head stays on the foe
  rotateY(pose,27,strike.sign*twist*.55);rotateY(pose,24,strike.sign*twist*.45);rotateX(pose,24,lean);rotateX(pose,4,-.5*lean);rotateY(pose,4,-strike.sign*twist*.6);
  if(S.dip>0){const dip=S.dip*q.load*body;if(dip>0)plantedCrouch(asset,state,pose,dip,.10);}
  state.other.set(pose);build(asset,state,state.other);
  const t=state.primaryTarget,R=fistReach(state,strike),Rg=fistReach(state,guardArm);
  fistArmTarget(state,guardArm,Rg,F.guard,t);solveArm(state,state.other,guardArm.left,t,guardArm.left?-.08:.08,-.05);
  build(asset,state,state.other);fistArmTarget(state,strike,R,q.aim,t);solveArm(state,state.other,strike.left,t,strike.left?-.08:.08,S.pitch*q.drive);
  blend(pose,state.other,w);
}
// The Bender's Gourd's bending (benders-gourd.ts; profile 'gourd', close-view.ts closeViewGourdAction): her own fists drive the
// water's, so each tap is a short punch with the hand that throws it (the water fist rises on that side), the Tide Fist an
// overhand slam with the left hand that held it gathered over her left shoulder (or a straight left when dragged), Tide Crash both
// fists hammered down together, the clap both palms brought together. Held: the hands come up in a guard as the ward rises, the
// left climbs over her shoulder as the Tide Fist gathers there, and while the vortex churns both hands circle out in front of her.
// Hand targets from each shoulder as [out, up, forward] in arm reaches (out < 0 toward the centre line), as FIST_CHAIN_POSE's:
// `chamber` (the wind-up's end, reached at .62 of `contact`), `strike` (at `contact`), `follow`, back to `guard` by `guardAt`, held
// to `holdTo`. `twist` [wind-up, strike] turns the striking shoulder back then through; `lean` forward; `dip` a planted crouch
// (rising through the blow for `rise`, sinking into it otherwise); `pitch` the fist's knuckles at the strike; `both`: both hands
// strike, mirrored. `lead` fixes the striking hand (-1 her left); else it is the record's. Presentation only: the gourd's rules and
// clocks own every blow. Reduced motion keeps the arm paths and `reduced` of the body's motion.
export const GOURD_BEND_POSE = Object.freeze({
  reduced: .55, guard: Object.freeze([-.18, .30, .46]), guardAt: .78, holdTo: .82,
  moves: Object.freeze({
    tap: Object.freeze({ chamber: Object.freeze([-.02, .10, .12]), strike: Object.freeze([-.12, .14, 1]), follow: Object.freeze([-.16, .16, .80]), twist: Object.freeze([.30, -.44]), lean: Object.freeze([-.04, .20]), dip: 0, pitch: -.05, contact: .3, both: false, lead: 0,
      antic: Object.freeze([.14, -.06, -.28]), over: .16, plant: Object.freeze({ front: .12, push: .07, drop: .05 }) }),
    slam: Object.freeze({ chamber: Object.freeze([.10, 1.02, .02]), strike: Object.freeze([-.14, -.04, .94]), follow: Object.freeze([-.14, -.24, .80]), twist: Object.freeze([.30, -.42]), lean: Object.freeze([-.10, .38]), dip: .38, pitch: -.6, contact: .3, both: false, lead: -1, held: true,
      antic: Object.freeze([.06, .14, -.24]), over: .22, plant: Object.freeze({ front: .14, push: .06, drop: .05 }) }),
    punch: Object.freeze({ chamber: Object.freeze([.10, .06, -.12]), strike: Object.freeze([-.20, .14, 1]), follow: Object.freeze([-.22, .12, .90]), twist: Object.freeze([.44, -.54]), lean: Object.freeze([-.06, .30]), dip: .12, pitch: -.05, contact: .3, both: false, lead: -1, held: true,
      antic: Object.freeze([.16, -.02, -.24]), over: .18, plant: Object.freeze({ front: .17, push: .08, drop: .045 }) }),
    crash: Object.freeze({ chamber: Object.freeze([.16, 1.0, .10]), strike: Object.freeze([-.18, -.40, .74]), follow: Object.freeze([-.18, -.46, .68]), twist: Object.freeze([0, 0]), lean: Object.freeze([-.12, .46]), dip: .5, pitch: -1.1, contact: .34, both: true, lead: 0,
      antic: Object.freeze([.04, .14, -.22]), over: .16, plant: Object.freeze({ front: .08, push: .05, drop: .06 }) }),
    clap: Object.freeze({ chamber: Object.freeze([.60, .26, .50]), strike: Object.freeze([-.34, .26, .86]), follow: Object.freeze([-.34, .24, .82]), twist: Object.freeze([0, 0]), lean: Object.freeze([-.04, .16]), dip: .12, pitch: 0, contact: .45, both: true, lead: 0,
      antic: Object.freeze([.14, .02, -.12]), over: .10, plant: Object.freeze({ front: .06, push: .03, drop: .03 }) }),
  }),
  // held: `ward` both hands up before her as the ward stands (`wardLean` back a little); `gather` her left hand up over her left
  // shoulder (the Tide Fist gathers there) while the right keeps the guard; `churn` both hands out in front circling `churnR`
  // (arm reaches) at `churnRate` rad/s, opposite each other, leaning into it
  // The weight pass (Tim, 2026-12-11: "a triple-A pass like the Verge Cleaver's"). Each blow now runs: the cock (`antic`, added to
  // the move's chamber: the hand drawn further back while the body loads, by `anticAt` of `contact`), the drive accelerating
  // into the strike (ease-in) and past it by `over` of the chamber-to-strike path, a visual hit-stop of `stop` of the move held at
  // that overshoot, then the settle back to `follow` by `settle` of the way to the guard. The body carries `overBody` more of its
  // drive turn and lean at the overshoot. `plant`: a planted step-in, presentation only (no root motion): the foot opposite the
  // striking hand steps `front` forward (a two-handed blow: her left), the pelvis carries `push` forward and sinks `drop`
  // (source units), rising with the drive, held through the stop and let go over the recovery. `held`: the Tide Fist's blows
  // start from the gathered fist over her shoulder (hold.gather) at full weight, as the hold left her, not from the carry.
  // Reduced motion: no cock, no overshoot, no stop, and `reduced` of the body and the step.
  beat: Object.freeze({ anticAt: .55, stop: .12, settle: .45, overBody: .35, anticSink: .03 }),
  hold: Object.freeze({ ward: Object.freeze([-.10, .52, .48]), wardLean: -.05, gather: Object.freeze([.08, 1.0, -.02]), gatherLean: -.08, churn: Object.freeze([-.10, .18, .84]), churnR: .16, churnRate: 7, churnLean: .2, dip: .16 }),
});
const GOURD_SAMPLE={aim:new Float64Array(3),load:0,drive:0,weight:0,antic:0,over:0,stop:0,plant:0},GOURD_AIM2=new Float64Array(3),GOURD_COCK=new Float64Array(3),GOURD_OVER=new Float64Array(3);
// The striking hand's place on its path and the body's shares at progress p (exported for tests; pure, no allocation): `aim` the
// hand [out, up, forward] in arm reaches, `load`/`drive` the body's wind and drive, `antic` the cock's share, `over` the
// overshoot's, `stop` 1 through the hit-stop, `plant` the step-in's, `weight` the pose's blend over the carry.
export function gourdBendSample(S,p,c,out,reducedMotion=false){
  const F=GOURD_BEND_POSE,B=F.beat,G=F.guard,a=out.aim,cock=GOURD_COCK,O=GOURD_OVER,ov=reducedMotion?0:S.over||0;
  const ca=c*B.anticAt,stop=reducedMotion?0:B.stop,ce=Math.min(F.guardAt-.05,c+stop),f1=ce+(F.guardAt-ce)*B.settle;
  for(let i=0;i<3;i++){cock[i]=S.chamber[i]+(reducedMotion||!S.antic?0:S.antic[i]);O[i]=S.strike[i]+(S.strike[i]-S.chamber[i])*ov;}
  out.antic=0;out.over=0;out.stop=0;out.plant=0;
  if(p<ca){const k=smoothstep(p/Math.max(1e-6,ca));lerp3(a,0,S.held?F.hold.gather:G,cock,k);out.load=k;out.drive=0;out.antic=reducedMotion?0:k;}
  else if(p<c){const u=clamp((p-ca)/Math.max(1e-6,c-ca)),e=u*u;lerp3(a,0,cock,O,e);out.load=1-e;out.drive=e;out.antic=reducedMotion?0:1-smoothstep(u*1.6);out.over=ov>0?e:0;out.plant=smoothstep(u);} // accelerating into the blow
  else if(p<ce){for(let i=0;i<3;i++)a[i]=O[i];out.load=0;out.drive=1;out.over=ov>0?1:0;out.stop=1;out.plant=1;} // the hit-stop, held at the overshoot
  else if(p<f1){const k=smoothstep((p-ce)/Math.max(1e-6,f1-ce));lerp3(a,0,O,S.follow,k);out.load=0;out.drive=1;out.over=ov>0?1-k:0;out.plant=1;} // the settle back
  else if(p<F.guardAt){const k=smoothstep((p-f1)/Math.max(1e-6,F.guardAt-f1));lerp3(a,0,S.follow,G,k);out.load=0;out.drive=1-k;out.plant=1-.6*k;}
  else{lerp3(a,0,G,G,0);out.load=0;out.drive=0;out.plant=.4*(1-smoothstep((p-F.guardAt)/(1-F.guardAt)));}
  out.weight=Math.min(S.held?1:smoothstep(p/Math.max(1e-6,ca*.5)),1-smoothstep((p-F.holdTo)/(1-F.holdTo)));
  return out;
}
// The planted step-in (GOURD_BEND_POSE `plant`, weight k): the feet's places kept, the pelvis carried forward and down, one foot
// stepped ahead (`left`: the source-left foot, her right). Presentation only; no allocation.
function gourdPlant(state,pose,k,P,left){
  if(!(k>0)||!P)return;const data=state.hammerLegData,g=state.global,target=state.primaryTarget;build(state.asset,state,pose);
  for(let side=0;side<2;side++){const l=side===0,foot=l?1:36,o=side*10;anklePoint(state,l,target);for(let q=0;q<3;q++){data[o+q]=target[q];data[o+3+q]=g[foot*16+12+q]-target[q];}matrixQuat(data,o+6,g,foot*16);}
  pose[33*10+1]-=P.drop*k;pose[33*10+2]+=P.push*k;
  for(let side=0;side<2;side++){const l=side===0,o=side*10;target[0]=data[o];target[1]=data[o+1];target[2]=data[o+2]+(l===left?P.front*k:0);solveLeg(state,pose,l,target,k,state.hammerLegSides[side]);}
}
// move: a GOURD_BEND_POSE.moves key (an attack at progress p, lead > 0 her right hand) or 'hold' (ward, gather, churn: 0..1 each;
// spin: the churn's clock in seconds).
function gourdBendPose(asset,state,pose,move,p,lead,ward,gather,churn,spin,reducedMotion){
  const F=GOURD_BEND_POSE,body=reducedMotion?F.reduced:1,t=state.primaryTarget;
  if(move==='hold'){
    const H=F.hold,wd=clamp(ward),ga=clamp(gather),ch=clamp(churn),w=Math.max(wd,ga,ch);state.clip='derived-gourd-hold';state.clipTime=w;if(!(w>0))return;
    rotateX(pose,24,(H.wardLean*wd*(1-ch)+H.gatherLean*ga*(1-ch)+H.churnLean*ch)*body);rotateX(pose,4,-.4*H.churnLean*ch*body);
    if(ch>0)plantedCrouch(asset,state,pose,H.dip*ch*body,.10);
    state.other.set(pose);build(asset,state,state.other);
    const a=reducedMotion?0:spin*H.churnRate;
    for(const arm of BOTH_ARMS){const R=fistReach(state,arm),q=GOURD_AIM2,mine=arm===SOURCE_RIGHT_ARM; // SOURCE_RIGHT_ARM is her left hand (displayed left)
      for(let i=0;i<3;i++)q[i]=F.guard[i]+(H.ward[i]-F.guard[i])*wd;
      if(mine&&ga>0)for(let i=0;i<3;i++)q[i]+=(H.gather[i]-q[i])*ga;
      if(ch>0){const ph=a+(mine?Math.PI:0);for(let i=0;i<3;i++)q[i]+=(H.churn[i]-q[i])*ch;q[0]+=Math.cos(ph)*H.churnR*ch;q[1]+=Math.sin(ph)*H.churnR*ch;}
      fistArmTarget(state,arm,R,q,t);solveArm(state,state.other,arm.left,t,arm.left?-.08:.08,mine&&ga>0?-.9*ga*(1-ch):-.05);build(asset,state,state.other);}
    blend(pose,state.other,w);return;
  }
  const S=F.moves[move]||F.moves.tap,q=GOURD_SAMPLE;gourdBendSample(S,p,clamp(S.contact,.05,.6),q,reducedMotion);
  const w=q.weight;state.clip='derived-gourd-'+(F.moves[move]?move:'tap');state.clipTime=p;if(!(w>0))return;
  const hand=S.lead||(lead<0?-1:1),strike=S.both?null:hand>0?SOURCE_LEFT_ARM:SOURCE_RIGHT_ARM,guardArm=strike===SOURCE_LEFT_ARM?SOURCE_RIGHT_ARM:SOURCE_LEFT_ARM,k=body*w;
  const drive=q.drive*(1+F.beat.overBody*q.over),twist=(S.twist[0]*q.load+S.twist[1]*drive)*k,lean=(S.lean[0]*q.load+S.lean[1]*drive)*k,sg=strike?strike.sign:0;
  rotateY(pose,27,sg*twist*.55);rotateY(pose,24,sg*twist*.45);rotateX(pose,24,lean);rotateX(pose,4,-.5*lean);rotateY(pose,4,-sg*twist*.6);
  if(S.dip>0||q.antic>0){const dip=S.dip*(S.both||S.lead?Math.max(q.load,q.drive*.8):q.load)*k+F.beat.anticSink*q.antic*k/.10;if(dip>0)plantedCrouch(asset,state,pose,dip,.10);} // the cock sinks the knees a little
  if(q.plant>0)gourdPlant(state,pose,q.plant*k,S.plant,strike?strike===SOURCE_RIGHT_ARM:false); // her left hand strikes: her right foot (source-left) steps in, and the reverse
  state.other.set(pose);build(asset,state,state.other);
  for(const arm of BOTH_ARMS){const R=fistReach(state,arm),on=S.both||arm===strike;
    fistArmTarget(state,arm,R,on?q.aim:F.guard,t);solveArm(state,state.other,arm.left,t,arm.left?-.08:.08,on?S.pitch*q.drive:-.05);build(asset,state,state.other);}
  blend(pose,state.other,w);
}
// A charge in progress (profile fistCharge): the step's chamber, tightening as it fills; the kick chambers its knee.
function fistChargePose(asset,state,pose,step,lead,charge,reducedMotion){
  const k=clamp(charge);if(step===4){kickChain(asset,state,pose,0,.5,true,k,reducedMotion);return;}
  const move=FIST_MOVES[step]||'dash',openingRight=lead!=='left',right=move==='jab'?!openingRight:openingRight;
  fistChainPose(asset,state,pose,move,0,.24,right?1:-1,true,true,Math.max(.05,k),reducedMotion);
  state.clip='derived-fist-charge';state.clipTime=k;
}
// The awakened kick on the chain's rhythm; `held` > 0: a charge holding the chambered knee.
function kickChain(asset,state,pose,p,c,chained,held=0,reducedMotion=false){
  const F=FIST_CHAIN_POSE,K=F.kick,w0=c*F.chamberAt,f1=c+(F.guardAt-c)*F.followTo;
  let up=0,fwd=0,leg=0;
  if(held>0){up=K.chamber[0]*(.8+.2*held);fwd=K.chamber[1];leg=1;}
  else if(p<w0){const k=smoothstep(p/Math.max(1e-6,w0));up=K.chamber[0]*k;fwd=K.chamber[1]*k;leg=k;}
  else if(p<c){const k=smoothstep((p-w0)/Math.max(1e-6,c-w0));up=K.chamber[0]+(K.strike[0]-K.chamber[0])*k;fwd=K.chamber[1]+(K.strike[1]-K.chamber[1])*k;leg=1;}
  else if(p<f1){up=K.strike[0];fwd=K.strike[1];leg=1;}
  else if(p<F.guardAt){const k=smoothstep((p-f1)/Math.max(1e-6,F.guardAt-f1));up=K.strike[0]+(K.chamber[0]-K.strike[0])*k;fwd=K.strike[1]+(K.chamber[1]-K.strike[1])*k;leg=1;}
  else{const k=smoothstep((p-F.guardAt)/Math.max(1e-6,F.holdTo-F.guardAt));up=K.chamber[0]*(1-k);fwd=K.chamber[1]*(1-k);leg=1-k;}
  const w=held>0?1:Math.min(chained?1:smoothstep(p/Math.max(1e-6,w0)),1-smoothstep((p-F.holdTo)/(1-F.holdTo)));
  if(!reducedMotion&&held<=0){const spin=smoothstep((p-K.spinFrom)/(K.spinTo-K.spinFrom));if(spin>0&&spin<1)state.sweepSpin+=TAU*spin;}
  rotateX(pose,27,-K.lean*leg*w);rotateX(pose,4,.5*K.lean*leg*w);
  state.other.set(pose);build(asset,state,state.other);const t=state.primaryTarget;
  for(const arm of BOTH_ARMS){build(asset,state,state.other);fistArmTarget(state,arm,fistReach(state,arm),F.guard,t);solveArm(state,state.other,arm.left,t,arm.left?-.08:.08,-.05);}
  blend(pose,state.other,w);
  if(leg>0)kickLeg(asset,state,pose,false,up,fwd,leg*w);
  state.clip=held>0?'derived-kick-charge':'derived-roundhouse';state.clipTime=held>0?held:p;
}
function weightedMeleePose(asset,state,pose,motion,reducedMotion=false) {
  const w=motion.weight,d=motion.drive;if(!(w>0))return;
  if(motion.kind==='iron-fists'){fistChainPose(asset,state,pose,motion.move,motion.progress,motion.contact,motion.lead,motion.chained===true,false,0,reducedMotion);return;}
  if(motion.kind==='fourfold-daggers'){daggerCutPose(asset,state,pose,motion,reducedMotion);return;} // the weighted swing's dagger cuts (melee-swing.ts)
  // Quick (v2) Cleaver actions are the three authored slashes; v1 four-cut records keep their cut below.
  if(motion.kind==='verge-cleaver'&&(motion.actionVersion===2||motion.actionVersion===3)){cleaverSlashPose(asset,state,pose,motion,reducedMotion);return;} // 3: the weighted swing (melee-swing.ts)
  const A=CLEAVER_ARM,m=A.sign;
  rotateY(pose,27,m*motion.twist);rotateX(pose,24,(.12-.05*motion.rise)*w);rotateX(pose,4,-.055*w);
  rotateX(pose,m>0?30:32,-.18*d);rotateX(pose,m>0?32:30,.10*d);build(asset,state,pose);state.other.set(pose);
  const g=state.global,s=A.shoulder*16,t=state.primaryTarget;
  // Displayed left hand: a low rusty-gladius carry, then the accepted alternating diagonals.
  t[0]=g[s+12]+m*(.10+motion.side);t[1]=g[s+13]-.18+.18*motion.rise;t[2]=g[s+14]+.28+.16*motion.drive;
  state.primaryGripResidual=solveArm(state,state.other,A.left,t,m*motion.yaw,motion.pitch);blend(pose,state.other,w);
  state.clip='derived-weighted-cleaver-'+motion.cutIndex;state.clipTime=motion.progress;
}
// Verge Cleaver slashes (CLOSE_VIEW_CLEAVER_SLASHES). cleaverFourPose has already solved the hip
// carry (guard), so the current grip is the guard: the hand target and grip frame blend from it to
// the authored arc and back by the slash weight. The arc is anchored at the pre-twist shoulder,
// so the body load never bends the blade path. No allocation: scratch lives on the pose state.
const CLEAVER_SLASH_CLIPS = Object.freeze(CLOSE_VIEW_CLEAVER_SLASHES.map(s => 'derived-cleaver-slash-' + s.name));
const SWING_SLASH_CLIPS = Object.freeze(CLOSE_VIEW_SWING_SLASHES.map(s => 'derived-cleaver-' + s.name));
function cleaverSlashPose(asset,state,pose,motion,reducedMotion){
  const swing=motion.actionVersion===3,slash=swing?sampleSwingSlash(motion.cutIndex,motion.elapsedMs,state.slash||(state.slash={})):sampleCleaverSlash(motion.cutIndex,motion.progress,motion.contact,state.slash),w=slash.weight,spec=slash.spec;
  state.clip=swing?SWING_SLASH_CLIPS[CLOSE_VIEW_SWING_SLASHES.indexOf(spec)]:CLEAVER_SLASH_CLIPS[CLOSE_VIEW_CLEAVER_SLASHES.indexOf(spec)];state.clipTime=motion.progress;state.primaryStep=motion.cutIndex;
  if(!(w>0))return;
  const A=CLEAVER_ARM,m=A.sign,g=state.global,F=state.slashFrame,M=state.slashMatrix,b=state.slashBlade,t=state.primaryTarget,q=state.primaryScratch;
  build(asset,state,pose);
  const s=A.shoulder*16,e=A.elbow*16,h=A.wrist*16,grip=A.grip*16;
  const reach=hypot3(g[e+12]-g[s+12],g[e+13]-g[s+13],g[e+14]-g[s+14])+hypot3(g[h+12]-g[e+12],g[h+13]-g[e+13],g[h+14]-g[e+14]);
  matrixQuat(F,0,g,grip);
  // Guard blade direction in the character frame; wind-up and recovery turn in the slash plane from it.
  const ax=hypot3(g[grip],g[grip+1],g[grip+2])||1,guard=cleaverSlashAngle(spec,m*g[grip]/ax,g[grip+1]/ax,g[grip+2]/ax);
  // The grip frame is the slash-plane frame times the guard's small offset from it, which fades
  // out by the weight; the large turn is always the in-plane angle, so it never flips or spins.
  slashPlaneFrame(spec,guard,m,b,M,F,8);qinv(F,12,F,8);qmul(F,12,F,12,F,0);F[16]=F[17]=F[18]=0;F[19]=1;quaternion(F,12,F,12,F,16,w);
  slashPlaneFrame(spec,guard+(slash.angle-guard)*w,m,b,M,F,4);
  const dx=M[0],dy=M[1],dz=M[2];
  const P=spec.pivot,r=reach*spec.hand;
  for(let k=0;k<3;k++){const carry=g[grip+12+k],hand=g[s+12+k]+reach*(k===0?m*P[0]:P[k])+r*(k===0?dx:k===1?dy:dz);t[k]=carry+(hand-carry)*w;}
  const body=reducedMotion?CLOSE_VIEW_CLEAVER_SLASH_TIMING.reducedBody:1,sweep=swing?Math.max(-.25,Math.min(1.15,slash.swing)):clamp(slash.swing); // a weighted swing winds the torso a little past its start and carries it past its end
  const twist=(spec.twist[0]+(spec.twist[1]-spec.twist[0])*sweep)*w*body,lean=(spec.lean[0]+(spec.lean[1]-spec.lean[0])*sweep)*w*body;
  rotateY(pose,28,m*twist*.35);rotateY(pose,27,m*twist*.65);rotateY(pose,4,-m*twist*.5);
  rotateX(pose,24,lean);rotateX(pose,4,-lean*.5);rotateX(pose,A.free,-spec.guard*w*body);
  qmul(q,20,F,4,F,12);
  state.primaryGripResidual=solveArmFrame(state,pose,A.left,t);
}
// The Driver's Whip's lash (close-view-player-presentation.ts CLOSE_VIEW_WHIP_THROWS, sampleWhipThrow; 2026-11-30): the whip
// hand thrown from the step's cock through the crack (the lifted lash unrolling from it, drivers-whip.ts WHIP_MOTION.close) into
// the follow-through, the chest turning and leaning with it; the free arm swings a little the other way for balance. Reduced
// motion keeps the arm's whole swing arc (cock, crack, follow-through), as the Verge Cleaver's slash and the daggers' cuts do,
// with `reducedBody` of the chest's turn and lean (Tim, 2026-11-30: "keep the arm swinging for reduced motion"). Solved on
// the scratch pose and blended in by the throw's weight, so both ends are the carry. No allocation (state.whipThrow is made with the state).
// The Sky Crash (sky-hammer.ts; 2026-11-30): carried in one hand over the shoulder, the haft angled up and back and the
// star-rock behind the head. A slam (`k` 0..1 of the accepted record) raises it overhead by `raiseEnd`, brings it down ahead
// from `strikeAt` over `strikeLen` (the impact, at SKY_HAMMER.slam.windupMs of durationMs), holds it low with the body bent
// into a planted crouch until `holdEnd`, then shoulders it again. Impact Crater's charge (`raise` 0..1) holds it overhead, the
// back arched; its release slams from there. The haft's angle runs on one pitch about a backward heading (yaw π): `carry` up and
// back, `over` nearly upright, `strike` forward and down (so the turn over the top is continuous). `hand`: the grip's target
// from the shoulder in arm reaches [side (outward), up, forward] at each of the three. Presentation only; no allocation.
// The visual passes (2026-12-02): anticipation (`antic` of the slam: the knees give and the hammer drops back `anticPitch` before
// it rises), the fall accelerating onto the impact (ease-in, landing at `strikeAt + strikeLen`, the impact's own share,
// SKY_HAMMER.slam.windupMs / durationMs), a rebound of `rebound` off the ground over `reboundLen`, the chest leading the arm.
export const SKY_HAMMER_POSE = Object.freeze({ carry: .85, over: 1.5, strike: 4.3, raiseEnd: .34, strikeAt: .34, strikeLen: .129, holdEnd: .72,
  antic: .1, anticPitch: .35, anticCrouch: .18, rebound: .1, reboundLen: .15, lead: .12,
  hand: Object.freeze({ carry: Object.freeze([.05, -.12, .3]), over: Object.freeze([-.05, .82, .12]), strike: Object.freeze([.28, -.9, .6]) }), // the visual passes: struck out beside her lead foot, where the camera behind her sees it land
  bend: .55, chest: .2, crouch: .45, arch: .14, free: .5 });
function skyHammerPose(asset,state,pose,k,raise,reducedMotion){
  const S=SKY_HAMMER_POSE,A=CLEAVER_ARM,m=A.sign,H=S.hand;let u=0;
  let antic=0,lead=0;
  if(k>=0&&k<=1){const up=smoothstep((k-(reducedMotion?0:S.antic*.6))/(S.raiseEnd-(reducedMotion?0:S.antic*.6))),f=clamp((k-S.strikeAt)/S.strikeLen),down=f*f,home=smoothstep((k-S.holdEnd)/(1-S.holdEnd)),land=S.strikeAt+S.strikeLen;
    const rb=reducedMotion||k<land||k>land+S.reboundLen?0:S.rebound*Math.sin(Math.PI*(k-land)/S.reboundLen);u=(up+down-rb)*(1-home);
    antic=reducedMotion?0:Math.sin(Math.PI*clamp(k/S.antic));lead=reducedMotion?0:S.lead*Math.sin(Math.PI*clamp((k-S.strikeAt+.04)/(S.strikeLen+.04)));}
  else if(raise>0)u=smoothstep(Math.min(1,raise*2.5));
  const lo=Math.min(1,u),hi=Math.max(0,u-1),pitch=(u<=1?S.carry+(S.over-S.carry)*lo:S.over+(S.strike-S.over)*hi)-S.anticPitch*antic,body=reducedMotion?.6:1;
  if(antic>0)plantedCrouch(asset,state,pose,antic,S.anticCrouch); // anticipation: the knees give before the raise
  if(lead>0)rotateX(pose,24,lead); // the chest leads the hammer down
  if(hi>0){rotateX(pose,27,S.bend*hi*body);rotateX(pose,24,S.chest*hi*body);rotateX(pose,A.free,-S.free*hi*body);plantedCrouch(asset,state,pose,hi*body,S.crouch);}
  else if(lo>0){rotateX(pose,27,-S.arch*lo*body);rotateX(pose,4,-.08*lo*body);}
  build(asset,state,pose);
  const g=state.global,sh=A.shoulder*16,e=A.elbow*16,w=A.wrist*16,t=state.primaryTarget;
  const R=hypot3(g[e+12]-g[sh+12],g[e+13]-g[sh+13],g[e+14]-g[sh+14])+hypot3(g[w+12]-g[e+12],g[w+13]-g[e+13],g[w+14]-g[e+14]);
  for(let i=0;i<3;i++){const a=u<=1?H.carry[i]+(H.over[i]-H.carry[i])*lo:H.over[i]+(H.strike[i]-H.over[i])*hi;t[i]=g[sh+12+i]+R*a*(i===0?m:1);}
  state.primaryGripResidual=solveArm(state,pose,A.left,t,Math.PI,pitch);
  state.clip=hi>0?'derived-sky-hammer-slam':lo>0?'derived-sky-hammer-raise':'derived-sky-hammer-carry';state.clipTime=k>=0?k:raise;
}
// The Storm Winder's throw (storm-winder.ts sampleShieldThrow; the visual passes, 2026-12-02) in place of the generic tool-use
// arm raise: the shield arm drawn back across her body as the press is held (`cock`), whipped out at the foe (`release`), carried
// through past it (`follow`), and reached out ahead to `catch` the shield coming home. Each key: `hand` the hand's target from the
// shoulder in arm reaches [side (outward), up, forward]; `twist` the chest's turn toward the shield side (rad) and `lean` forward.
// Blended by the sample's shares over the hand where the pose already put it (so both ends are the carry), the grip keeping its
// own turn; reduced motion takes `reducedBody` of the body's turn. No allocation.
export const SHIELD_THROW_POSE = Object.freeze({
  cock: Object.freeze({ hand: Object.freeze([-.5, .08, .38]), twist: -.6, lean: -.06 }),
  release: Object.freeze({ hand: Object.freeze([.3, .1, .95]), twist: .38, lean: .14 }),
  follow: Object.freeze({ hand: Object.freeze([.72, -.3, .55]), twist: .62, lean: .2 }),
  catch: Object.freeze({ hand: Object.freeze([.12, .16, .86]), twist: .08, lean: .05 }),
  keys: Object.freeze(['cock', 'release', 'follow', 'catch']), reducedBody: .5 });
function shieldThrowPose(state,pose,T,reducedMotion){
  const S=SHIELD_THROW_POSE,w=clamp(Number(T?.weight)||0);if(!(w>0))return;
  const A=heldArm('storm-winder'),m=A.sign,body=reducedMotion?S.reducedBody:1,t=state.primaryTarget,q=state.primaryScratch;let tw=0,ln=0;
  for(const k of S.keys){const v=clamp(Number(T[k])||0);tw+=S[k].twist*v;ln+=S[k].lean*v;}
  tw*=body;ln*=body;rotateY(pose,28,m*tw*.35);rotateY(pose,27,m*tw*.65);rotateY(pose,4,-m*tw*.45);rotateX(pose,24,ln);rotateX(pose,4,-ln*.5);
  build(state.asset,state,pose);
  const g=state.global,sh=A.shoulder*16,e=A.elbow*16,h=A.wrist*16,sx=g[sh+12],sy=g[sh+13],sz=g[sh+14],grip=(A.left?6:16)*16;
  const reach=hypot3(g[e+12]-sx,g[e+13]-sy,g[e+14]-sz)+hypot3(g[h+12]-g[e+12],g[h+13]-g[e+13],g[h+14]-g[e+14]);
  matrixQuat(q,20,g,grip); // the grip keeps the turn the pose gave it
  t[0]=g[h+12]*(1-w);t[1]=g[h+13]*(1-w);t[2]=g[h+14]*(1-w);
  for(const k of S.keys){const v=clamp(Number(T[k])||0);if(!(v>0))continue;const H=S[k].hand;t[0]+=(sx+reach*m*H[0])*v;t[1]+=(sy+reach*H[1])*v;t[2]+=(sz+reach*H[2])*v;}
  state.primaryGripResidual=solveArmFrame(state,pose,A.left,t);
  state.clip='derived-shield-throw';state.clipTime=clamp(Number(T.release)+Number(T.follow)*.5+Number(T.catch));
}
// The Cloudfront's dance (cloudfront.ts CLOUD_VIEW.dance; Tim, 2026-12-04): each press that splits or pops strikes a pose, both
// arms together. `nw`: both up and out to her upper left (the left arm out at 45 degrees, the right crossing in front of her
// chest pointing the same way); `ne` the mirror, to her upper right; `up` both straight up over her head. Each hand's target
// from its own shoulder in arm reaches: [out (toward that arm's own side; negative crosses the body), up, forward]. `look` lifts
// the head after the hands (rad; reduced motion `reducedBody` of it). Solved one arm then the other over the pose already made
// (the gait, the carry), blended by the sample's weight, so both ends are the carry; the grip keeps its own turn. No allocation.
// The weight pass (Tim, 2026-12-11: "a triple-A pass like the Verge Cleaver's"; the beats are cloudfront.ts CLOUD_VIEW.dance.beat,
// sampled into the input's `antic`, `over`, `breath` and `land` shares, as SHIELD_THROW_POSE's keys): `antic` both hands drawn
// low and the other way (the wind-up), the knees giving `anticDrop`, the chest leaning `anticLean` and turned `anticTwist`
// away from the pose's `side` (+1 her left); `over` each hand carried on past its mark by its offset while the chest arches by
// the pose's `arch`, tips `tilt` toward its side, the head lifts `overLook` and the chest turns `overTwist` toward the side; the hold `breath`es (the hands
// `breathHand` reaches and the chest `breathChest` rad up and down); `land` the knees give `landDrop` as the arms come down.
// Reduced motion: none of these (the input's shares are 0), the pose itself as before.
export const CLOUD_DANCE_POSE = Object.freeze({
  nw: Object.freeze({ left: Object.freeze([.68, .66, .22]), right: Object.freeze([-.86, .34, .5]), look: .14, side: 1, arch: .10, tilt: .12,
    antic: Object.freeze({ left: Object.freeze([-.45, -.72, .35]), right: Object.freeze([.32, -.8, .2]) }), over: Object.freeze({ left: Object.freeze([.22, .08, -.18]), right: Object.freeze([-.12, .12, -.1]) }) }),
  ne: Object.freeze({ left: Object.freeze([-.86, .34, .5]), right: Object.freeze([.68, .66, .22]), look: .14, side: -1, arch: .10, tilt: .12,
    antic: Object.freeze({ left: Object.freeze([.32, -.8, .2]), right: Object.freeze([-.45, -.72, .35]) }), over: Object.freeze({ left: Object.freeze([-.12, .12, -.1]), right: Object.freeze([.22, .08, -.18]) }) }),
  up: Object.freeze({ left: Object.freeze([.12, .97, .12]), right: Object.freeze([.12, .97, .12]), look: .24, side: 0, arch: .2, tilt: 0,
    antic: Object.freeze({ left: Object.freeze([-.12, -.78, .4]), right: Object.freeze([-.12, -.78, .4]) }), over: Object.freeze({ left: Object.freeze([.1, .02, -.24]), right: Object.freeze([.1, .02, -.24]) }) }),
  body: Object.freeze({ anticDrop: .12, anticLean: .16, anticTwist: .22, overLook: .14, overTwist: .12, breathHand: .06, breathChest: .05, landDrop: .06 }),
  clips: Object.freeze({ nw: 'derived-cloud-dance-nw', ne: 'derived-cloud-dance-ne', up: 'derived-cloud-dance-up' }), reducedBody: .5 });
// One arm: its hand from wherever the pose put it toward the pose's mark (weight w, carried past it by `ov` of its over offset,
// breathing by `br`) and toward the wind-up's (`an`); the two shares never add past 1.
function cloudDanceArm(state,pose,A,K,side,w,an,ov,br){
  build(state.asset,state,pose);
  const g=state.global,m=A.sign,sh=A.shoulder*16,e=A.elbow*16,h=A.wrist*16,sx=g[sh+12],sy=g[sh+13],sz=g[sh+14],t=state.primaryTarget;
  const reach=hypot3(g[e+12]-sx,g[e+13]-sy,g[e+14]-sz)+hypot3(g[h+12]-g[e+12],g[h+13]-g[e+13],g[h+14]-g[e+14]);
  matrixQuat(state.primaryScratch,20,g,A.grip*16); // the grip keeps the turn the pose gave it
  const H=K[side],Ha=K.antic[side],Ho=K.over[side],sum=w+an,n=sum>1?1/sum:1,ww=w*n,aa=an*n,rest=1-Math.min(1,sum),bh=CLOUD_DANCE_POSE.body.breathHand*br;
  for(let i=0;i<3;i++){const d=(H[i]+Ho[i]*ov+(i===1?bh:0))*ww+Ha[i]*aa;t[i]=g[h+12+i]*rest+(i===0?sx:i===1?sy:sz)*(ww+aa)+reach*(i===0?m:1)*d;}
  return solveArmFrame(state,pose,A.left,t);
}
function cloudDancePose(state,pose,D,reducedMotion){
  const P=CLOUD_DANCE_POSE,K=D&&Object.hasOwn(P.clips,D.key)?P[D.key]:null,w=clamp(Number(D?.weight)||0),still=!!reducedMotion;
  const an=still?0:clamp(Number(D?.antic)||0),ov=still?0:clamp(Number(D?.over)||0),br=still?0:Math.max(-1,Math.min(1,Number(D?.breath)||0)),ld=still?0:clamp(Number(D?.land)||0);
  if(!K||!(w>0||an>0||ld>0))return;
  const B=P.body,side=K.side,crouch=Math.max(an,ld);
  if(crouch>0)plantedCrouch(state.asset,state,pose,crouch,(an*B.anticDrop+ld*B.landDrop)/crouch); // the knees give into the wind-up, and as the arms come down
  if(an>0||ov>0){rotateY(pose,27,side*(B.overTwist*ov*w-B.anticTwist*an));rotateX(pose,24,B.anticLean*an-K.arch*ov*w);if(K.tilt)rotateZ(pose,27,side*K.tilt*(ov*w-.5*an));}
  if(br!==0)rotateX(pose,24,-B.breathChest*br*w);
  rotateX(pose,4,-(K.look*w+B.overLook*ov*w)*(still?P.reducedBody:1));
  cloudDanceArm(state,pose,SOURCE_RIGHT_ARM,K,'left',w,an,ov,br); // source-right: her left arm
  state.primaryGripResidual=cloudDanceArm(state,pose,SOURCE_LEFT_ARM,K,'right',w,an,ov,br); // source-left: her right arm, the remote's
  state.clip=P.clips[D.key];state.clipTime=w;
}
const WHIP_CLIPS=Object.freeze(['derived-whip-forehand','derived-whip-backhand','derived-whip-crack']);
function whipLashPose(asset,state,pose,step,p,reducedMotion){
  const W=sampleWhipThrow(step,p,state.whipThrow),w=W.weight; // reduced motion swings the same arc (only the body's share is less, below)
  state.clip=WHIP_CLIPS[step-1];state.clipTime=p;state.primaryStep=step;
  if(!(w>0))return;
  const A=CLEAVER_ARM,m=A.sign,body=(reducedMotion?CLOSE_VIEW_WHIP_THROWS.reducedBody:1)*w,tw=W.twist*body,ln=W.lean*body;
  rotateY(pose,28,m*tw*.3);rotateY(pose,27,m*tw*.7);rotateY(pose,4,-m*tw*.45);rotateX(pose,24,ln);rotateX(pose,4,-ln*.5);
  rotateX(pose,A.free,.35*tw*m*(W.name==='overhead crack'?0:1)-.2*ln);
  state.other.set(pose);build(asset,state,state.other);
  const g=state.global,s=A.shoulder*16,e=A.elbow*16,h=A.wrist*16,t=state.primaryTarget,H=W.hand;
  const R=hypot3(g[e+12]-g[s+12],g[e+13]-g[s+13],g[e+14]-g[s+14])+hypot3(g[h+12]-g[e+12],g[h+13]-g[e+13],g[h+14]-g[e+14]);
  t[0]=g[s+12]+R*m*H[0];t[1]=g[s+13]+R*H[1];t[2]=g[s+14]+R*H[2];
  state.primaryGripResidual=solveArm(state,state.other,A.left,t,m*W.yaw,W.pitch);blend(pose,state.other,w);
}
// The Nunchaku's strike (close-view-player-presentation.ts CLOSE_VIEW_NUNCHAKU_STRIKES, sampleNunchakuStrike; 2026-12-11) in
// place of the generic braced tool raise: the stick hand (the displayed right) cocked back with the chest wound away, snapped
// through the contact, flung past it and settled into a high guard, the knees giving into the blow and the free hand swinging
// the other way for balance. `side` alternates each press (tool-nunchaku.ts N.side: +1 forehand, -1 backhand); `contactMs` the
// press's contact (N.contactMs: where the blow lands at the press the wind-up is cut short). Solved on the
// scratch pose and blended in by the strike's weight, so both ends are the carry; reduced motion keeps the arm's arc and takes
// `reducedBody` of the body's. No allocation (NUNCHAKU_STRIKE_SAMPLE is made once; the pose state keeps its shape).
const NUNCHAKU_STRIKE_SAMPLE={hand:new Float64Array(3),yaw:0,pitch:0,twist:0,lean:0,dip:0,weight:0,arc:0,body:1,side:1,phase:'',name:''};
function nunchakuStrikePose(asset,state,pose,side,p,durationMs,contactMs,reducedMotion){
  const W=sampleNunchakuStrike(side,p,NUNCHAKU_STRIKE_SAMPLE,reducedMotion,durationMs,contactMs),w=W.weight;
  state.clip=side<0?'derived-nunchaku-backhand':'derived-nunchaku-forehand';state.clipTime=p;
  if(!(w>0))return;
  const A=heldArm('nunchaku'),m=A.sign,body=W.body*w,tw=W.twist*body,ln=W.lean*body;
  if(W.dip>0)plantedCrouch(asset,state,pose,w,W.dip*W.body);
  rotateY(pose,28,m*tw*.3);rotateY(pose,27,m*tw*.7);rotateY(pose,4,-m*tw*.45);rotateX(pose,24,ln);rotateX(pose,4,-ln*.5);
  rotateX(pose,A.free,.4*tw-.15*ln);
  state.other.set(pose);build(asset,state,state.other);
  const g=state.global,s=A.shoulder*16,t=state.primaryTarget,H=W.hand,R=fistReach(state,A);
  t[0]=g[s+12]+R*m*H[0];t[1]=g[s+13]+R*H[1];t[2]=g[s+14]+R*H[2];
  state.primaryGripResidual=solveArm(state,state.other,A.left,t,m*W.yaw,W.pitch);blend(pose,state.other,w);
}
// Fourfold Daggers (CLOSE_VIEW_DAGGER_CUTS): a dagger in each hand. The cutting hand runs a level arc in front of the chest
// around its own shoulder, the blade heading at the sampled angle (source +x is the displayed right, so the hit's angle is the
// grip yaw); the other hand holds its dagger up at guard; a paired step cuts with both, mirrored. Solved on the scratch pose
// and blended in by the swing's weight, so both ends are the carry. No allocation.
function daggerCutPose(asset,state,pose,motion,reducedMotion){
  const C=CLOSE_VIEW_DAGGER_CUTS,w=motion.weight;state.clip='derived-dagger-cut-'+motion.cutIndex;state.clipTime=motion.progress;state.primaryStep=motion.cutIndex;
  if(!(w>0))return;
  const body=(reducedMotion?C.reducedBody:1)*w,sweep=Math.max(-.25,Math.min(1.2,Number(motion.sweep)||0)),hand=motion.hand>=0?1:-1,twist=motion.pair?0:hand*C.twist*(.5-sweep)*body;
  rotateY(pose,27,twist*.6);rotateY(pose,24,twist*.4);rotateY(pose,4,-twist*.5);rotateX(pose,24,C.lean*body);rotateX(pose,4,-C.lean*.5*body);
  state.other.set(pose);const t=state.primaryTarget,g=state.global;let residual=0;
  for(const arm of BOTH_ARMS){
    build(asset,state,state.other);const side=arm.sign,R=fistReach(state,arm),s=arm.shoulder*16,cutting=motion.pair||side===hand;
    if(cutting){const a=side===hand?motion.angle:-motion.angle;
      t[0]=g[s+12]+R*(side*C.pivot[0]+C.hand*Math.sin(a));t[1]=g[s+13]+R*C.pivot[1];t[2]=g[s+14]+R*(C.pivot[2]+C.hand*Math.cos(a));
      residual=Math.max(residual,solveArm(state,state.other,arm.left,t,a,C.pitch));}
    else{const G=C.guard;t[0]=g[s+12]+R*side*G.hand[0];t[1]=g[s+13]+R*G.hand[1];t[2]=g[s+14]+R*G.hand[2];solveArm(state,state.other,arm.left,t,side*G.yaw,G.pitch);}
  }
  blend(pose,state.other,w);state.primaryGripResidual=residual;
}
// Source-space grip quaternion (written at F[o..o+3]) for the blade at a slash angle; M keeps the axes.
// Character side +1 is the sword hand: source x = m * side. The frame keeps blade (+X) and edge (+Y).
function slashPlaneFrame(spec,angle,m,b,M,F,o){
  cleaverSlashBlade(spec,angle,b);
  const dx=m*b[0],dy=b[1],dz=b[2],ex=m*b[3],ey=b[4],ez=b[5];
  M[0]=dx;M[1]=dy;M[2]=dz;M[4]=ex;M[5]=ey;M[6]=ez;M[8]=dy*ez-dz*ey;M[9]=dz*ex-dx*ez;M[10]=dx*ey-dy*ex;
  matrixQuat(F,o,M,0);
}
// Descriptor-owned counter-load and settling around the canonical contact pose.
// Endpoints and contact are exact zeros: no new clock, root travel, leg solver or grip pass.
const MELEE_LIFE = 2.2;
function weightedMeleeLoad(pose, motion) {
  const p=motion.progress,c=motion.contact;
  if(!(p>0&&p<1)||p===c)return;
  const before=p<c,u=clamp(before?p/Math.max(1e-6,c):(p-c)/Math.max(1e-6,1-c));
  // A flat-ended pulse gives acceleration into the load and deceleration out of follow-through.
  const pulse=16*u*u*(1-u)*(1-u),fist=motion.kind==='iron-fists',jab=motion.move==='jab',upper=motion.move==='uppercut';
  const direction=fist?motion.lead:CLEAVER_ARM.sign*(motion.cutIndex<=2?-1:1),load=direction*pulse*(before?-1:1);
  // Stronger anticipation and follow-through around the unchanged contact pose (zero at contact).
  const scale=(jab?.55:upper?1.10:1)*MELEE_LIFE;
  // Hips are a torso parent; the independent thigh/foot hierarchy is intentionally untouched.
  rotateY(pose,28,.045*load*scale);rotateY(pose,27,.085*load*scale);rotateY(pose,24,.065*load*scale);
  rotateX(pose,27,(before?(upper?-.055:.035):.025)*pulse*scale);
  rotateX(pose,24,(before?.055:-.025)*pulse*scale);rotateY(pose,4,-.065*load*scale);
  const guard=fist?(motion.lead<0?22:12):CLEAVER_ARM.free;
  rotateX(pose,guard,-(before?.11:.055)*pulse*scale);
  rotateZ(pose,guard,.055*load*scale);
}
function socket(out, g, o, scale, cy, sy, input, dx, dz, floor) {
  for (let c = 0; c < 4; c++) { const k = o + c * 4, x = g[k] + (c === 3 ? dx : 0), y = g[k + 1] - (c === 3 ? floor : 0), z = g[k + 2] + (c === 3 ? dz : 0); out[c * 4] = (z * cy - x * sy) * scale + (c === 3 ? input.x : 0); out[c * 4 + 1] = (z * sy + x * cy) * scale + (c === 3 ? input.y : 0); out[c * 4 + 2] = y * scale + (c === 3 ? input.groundZ + input.liftZ : 0); out[c * 4 + 3] = c === 3 ? 1 : 0; }
}
// The pack's perch (close-view-player-forms.ts CLOSE_VIEW_PACK_PERCH) posed into `out` like a hand's socket: columns 0-2 the pack
// bone's source X (her right), Y (up) and Z (forward) in the world (unit length times the bone's own scale), column 3 the perch
// point, skinned by the pack's bone as the kit is. False (and nothing written) when the skin has no such bone.
function packSocket(out, asset, state, input, scale, cy, sy, dx, dz, suit) {
  const joint = asset.skins[0]?.joints.indexOf(CLOSE_VIEW_PACK_PERCH.node) ?? -1; if (joint < 0) return false;
  const m = state.skinMatrices[0], o = joint * 16, P = suit ? CLOSE_VIEW_PACK_PERCH.suit : CLOSE_VIEW_PACK_PERCH.standard;
  for (let c = 0; c < 3; c++) { const k = o + c * 4, x = m[k], y = m[k + 1], z = m[k + 2], l = hypot3(x, y, z) || 1; out[c * 4] = (z * cy - x * sy) / l; out[c * 4 + 1] = (z * sy + x * cy) / l; out[c * 4 + 2] = y / l; out[c * 4 + 3] = 0; }
  const x = m[o] * P[0] + m[o + 4] * P[1] + m[o + 8] * P[2] + m[o + 12] + dx, y = m[o + 1] * P[0] + m[o + 5] * P[1] + m[o + 9] * P[2] + m[o + 13], z = m[o + 2] * P[0] + m[o + 6] * P[1] + m[o + 10] * P[2] + m[o + 14] + dz;
  out[12] = input.x + (z * cy - x * sy) * scale; out[13] = input.y + (z * sy + x * cy) * scale; out[14] = input.groundZ + input.liftZ + (y - state.drawFloor) * scale; out[15] = 1; return true;
}
function knockdownSocket(m,input,cy,sy,c,s,lift) {
  for(let column=0;column<4;column++) { const o=column*4,point=column===3;
    const x=m[o]-(point?input.x:0),y=m[o+1]-(point?input.y:0),z=m[o+2]-(point?input.groundZ+input.liftZ:0),f=x*cy+y*sy,l=-x*sy+y*cy,forward=f*c-z*s;
    m[o]=forward*cy-l*sy+(point?input.x:0);m[o+1]=forward*sy+l*cy+(point?input.y:0);m[o+2]=z*c+f*s+(point?input.groundZ+input.liftZ+lift:0);
  }
}
function applyKnockdown(out,input,cy,sy,amount,clearance) {
  // knockdownPose supplies amount: 0 -> 1, held at 1, then 1 -> 0 on get-up.
  // One rigid transform for the complete body and equipment, including the source's root-parented feet.
  const c=Math.cos(amount*Math.PI/2),s=Math.sin(amount*Math.PI/2),lift=clearance*s,a=out.positionsNormals;
  for(let o=0;o<a.length;o+=6) {
    const x=a[o]-input.x,y=a[o+1]-input.y,z=a[o+2]-input.groundZ-input.liftZ,f=x*cy+y*sy,l=-x*sy+y*cy,forward=f*c-z*s;
    a[o]=input.x+forward*cy-l*sy;a[o+1]=input.y+forward*sy+l*cy;a[o+2]=input.groundZ+input.liftZ+z*c+f*s+lift;
    const nf=a[o+3]*cy+a[o+4]*sy,nl=-a[o+3]*sy+a[o+4]*cy,nz=a[o+5],ff=nf*c-nz*s;
    a[o+3]=ff*cy-nl*sy;a[o+4]=ff*sy+nl*cy;a[o+5]=nz*c+nf*s;
  }
  knockdownSocket(out.leftSocket,input,cy,sy,c,s,lift);knockdownSocket(out.rightSocket,input,cy,sy,c,s,lift);if(out.packReady)knockdownSocket(out.packSocket,input,cy,sy,c,s,lift);
}
// Bind-space overlays (suit armor, standard kit) follow the deforming skin one bone per piece.
// Returns the written vertex count, or -1 when a piece names a bone outside the skin.
// The Wraith armour's coat fitted to a body's own skin (cosmetics step 5, Tim 2026-11-28: slim, "a wraith coat", not a skirt):
// once per fitted body (the pose state's `fit`, cached), each coat column at each row stands its row's gap off the farthest skin
// in its direction (the body's fitted bind positions within the row's band and the column's sector, about the slice's centre),
// no row narrower than `fall` of the one above (so it falls nearly straight) and the hem `flare` wider than the knee. The
// coat keeps its authored bones and weights; only the positions are the body's. Setup only, never per frame after the first.
const COAT_FIT=new WeakMap();
function wraithCoatFit(asset,state){
  const fit=state.fit;let out=COAT_FIT.get(fit);if(out)return out;
  const C=CLOSE_VIEW_WRAITH_ARMOR.coat,F=C.fit,P=fit.positions,skinned=[],R=C.rows.map(()=>C.columns.map(()=>0)),centre=[];
  for(const m of asset.meta.meshes)if(m.skin>=0&&!m.procedural)for(let v=m.firstVertex;v<m.firstVertex+m.vertexCount;v++)skinned.push(v);
  C.rows.forEach(([y],r)=>{const slice=[],hi=r?(y+C.rows[r-1][0])/2:y+F.band,lo=r<C.rows.length-1?(y+C.rows[r+1][0])/2:y-F.band;let z0=Infinity,z1=-Infinity; // the skin from halfway to the row above to halfway to the one below
    for(const v of skinned){const py=P[v*3+1];if(py>hi||py<lo||Math.abs(P[v*3])>.6)continue;slice.push(v);z0=Math.min(z0,P[v*3+2]);z1=Math.max(z1,P[v*3+2]);}
    const cz=slice.length?(z0+z1)/2:0;centre.push(cz);
    C.columns.forEach((deg,k)=>{let far=0;for(const v of slice){const dx=P[v*3],dz=P[v*3+2]-cz,d=Math.abs(((Math.atan2(dx,dz)*180/Math.PI-deg)%360+540)%360-180);if(d<=F.sector)far=Math.max(far,hypot2(dx,dz));}
      R[r][k]=far>0?far+F.gap[r]+F.back[r]*Math.max(0,-Math.cos(deg*Math.PI/180))+F.front[r]*Math.max(0,Math.cos(deg*Math.PI/180)):0;});});
  for(let r=0;r<C.rows.length;r++)for(let k=0;k<R[r].length;k++){const above=r?R[r-1][k]:0;R[r][k]=Math.max(R[r][k],above*(r===R.length-1?F.flare:F.fall));}
  // the panels between rows clear the skin too (her seat between the waist and the thigh): where the straight line from one row to
  // the next would pass inside the skin, the row nearer that skin moves out, so the coat slopes smoothly over it from the waist
  for(let r=0;r+1<C.rows.length;r++){const y0=C.rows[r][0],y1=C.rows[r+1][0];
    for(let pass=0;pass<2;pass++)for(const v of skinned){const py=P[v*3+1];if(py>=y0||py<=y1||Math.abs(P[v*3])>.6)continue;const t=(y0-py)/(y0-y1),cz=centre[r]+(centre[r+1]-centre[r])*t,dx=P[v*3],dz=P[v*3+2]-cz,a=Math.atan2(dx,dz)*180/Math.PI,need=hypot2(dx,dz)+F.gap[r]+(F.gap[r+1]-F.gap[r])*t;
      C.columns.forEach((deg,k)=>{if(Math.abs(((a-deg)%360+540)%360-180)>F.sector)return;const have=R[r][k]*(1-t)+R[r+1][k]*t;if(have>=need)return;if(t<F.pivot)R[r][k]+=(need-have)/(1-t);else R[r+1][k]+=(need-have)/t;});}}
  // the cloak (CLOSE_VIEW_WRAITH_ARMOR.coat.cloak): its top is the hood's drape ring exactly as this body draws it (her head is
  // smaller: the hood's fitted points); its shoulder-blade row stands `gap` off the back (arms left out), clears the skin between
  // it and the neck and the waist, and bulges a little past the straight line from the neck to the waist, so the back falls in
  // one convex curve from the hood to the coat
  const K=C.cloak,M=C.rows.length,dist=(x,z,cz)=>hypot2(x,z-cz),wrap=d=>((d%360)+540)%360-180,hood=CLOSE_VIEW_WRAITH_KIT.find(p=>p.node===3),hoodAt=state.overlayParts?.get(hood),top=K.top.map((deg,i)=>{
    if(typeof deg!=='number'){if(!state.sculpt)return[deg[0],deg[1],deg[2]];const q=new Float64Array(3);sculptHeroPoint(state.sculpt,deg[0],deg[1],deg[2]*state.proportions.depth/HERO_PROPORTIONS.depth,q);return[q[0],q[1],q[2]];} // a shoulder point (her shoulders: through her sculpt)
    const D=CLOSE_VIEW_WRAITH_ARMOR.hood.drape.ring,a=deg*Math.PI/180,x=Math.sin(a)*D[1],z=D[3]+Math.cos(a)*D[2],at=hood.vertices.findIndex(v=>Math.abs(v[0]-x)<1e-9&&Math.abs(v[1]-D[0])<1e-9&&Math.abs(v[2]-z)<1e-9);
    return at>=0&&hoodAt?hoodAt[at]:[x,D[0],z];});
  {const slice=[];let z0=Infinity,z1=-Infinity;for(const v of skinned){if(Math.abs(P[v*3+1]-K.mid.y)>F.band||Math.abs(P[v*3])>K.mid.maxX)continue;slice.push(v);z0=Math.min(z0,P[v*3+2]);z1=Math.max(z1,P[v*3+2]);}
    const cz=slice.length?(z0+z1)/2:0,mid=K.mid.angles.map(deg=>{let far=0;for(const v of slice){if(Math.abs(wrap(Math.atan2(P[v*3],P[v*3+2]-cz)*180/Math.PI-deg))<=K.mid.sector)far=Math.max(far,dist(P[v*3],P[v*3+2],cz));}return far>0?far+K.mid.gap:0;}); // a side with no back skin in reach (the arms are left out): the line from the neck to the waist, below
    const ks=K.columns.map(d=>C.columns.indexOf(d));
    K.mid.angles.forEach((deg,i)=>{const a=deg*Math.PI/180,s=Math.sin(a),c=Math.cos(a),k=ks[i],wa=C.columns[k]*Math.PI/180,waist=[Math.sin(wa)*R[0][k],C.rows[0][0],centre[0]+Math.cos(wa)*R[0][k]],y0=top[i][1],y1=waist[1],ym=K.mid.y;
      // skin between the rows: the shoulder-blade row moves out until the lines to the neck and to the waist clear it
      for(const v of skinned){const py=P[v*3+1];if(py>=y0||py<=y1||Math.abs(P[v*3])>K.mid.maxX)continue;if(Math.abs(wrap(Math.atan2(P[v*3],P[v*3+2]-cz)*180/Math.PI-deg))>K.mid.sector)continue;
        const upper=py>ym,t=upper?(y0-py)/(y0-ym):(ym-py)/(ym-y1),end=upper?top[i]:waist,endR=s*(end[0])+c*(end[2]-cz),need=dist(P[v*3],P[v*3+2],cz)+K.mid.gap*.6;
        const have=upper?endR*(1-t)+mid[i]*t:mid[i]*(1-t)+endR*t,w=upper?t:1-t;if(have<need&&w>.2)mid[i]+=(need-have)/w;}
      // and a gentle convex curve: past the straight line from the neck to the waist by `bulge`
      const t=(y0-ym)/(y0-y1),line=(s*top[i][0]+c*(top[i][2]-cz))*(1-t)+(s*waist[0]+c*(waist[2]-cz))*t;mid[i]=Math.max(mid[i],line+K.mid.bulge);});
    out=new Map();
    for(const part of CLOSE_VIEW_WRAITH_KIT){if(part.vertices[0].length<8)continue;
      out.set(part,part.vertices.map(v=>{const k=v[6],r=v[7];if(r===M+1)return top[ks.indexOf(k)];
        if(r===M){const i=ks.indexOf(k),a=K.mid.angles[i]*Math.PI/180;return[Math.sin(a)*mid[i],K.mid.y,cz+Math.cos(a)*mid[i]];}
        const a=C.columns[k]*Math.PI/180,rr=R[r][k];return[Math.sin(a)*rr,v[1],centre[r]+Math.cos(a)*rr];}));}}
  COAT_FIT.set(fit,out);return out;
}
// A two-bone part's matrix offsets and weights for a skin, built once (the first time the part is drawn with that skin): per
// vertex the skin matrix offsets of its two bones and the second bone's weight. Null if a bone is not in the skin.
const OVERLAY_BLEND=new WeakMap();
function overlayBlend(part,skin){let B=OVERLAY_BLEND.get(part);if(B&&B.skin===skin)return B.ok?B:null;
  const n=part.vertices.length,a=new Int32Array(n),b=new Int32Array(n),w=new Float32Array(n);let ok=true;
  for(let i=0;i<n;i++){const q=part.vertices[i],ja=skin.joints.indexOf(q[3]),jb=skin.joints.indexOf(q[4]);if(ja<0||jb<0)ok=false;a[i]=ja*16;b[i]=jb*16;w[i]=q[5];}
  B={skin,ok,a,b,w};OVERLAY_BLEND.set(part,B);return ok?B:null;}
// The coat's grid point of each wraith-kit vertex (row * columns + column; -1 off the coat), built once at load, and the scratch
// its normals are summed in (no allocation per frame). The coat's strips are drawn first in the kit, so its vertices lead.
const COAT_GRID=(()=>{const N=CLOSE_VIEW_WRAITH_ARMOR.coat.columns.length,out=[];for(const part of CLOSE_VIEW_WRAITH_KIT){if(part.vertices[0].length<8)break;for(const v of part.vertices)out.push(v[7]*N+v[6]);}return Int16Array.from(out);})();
const COAT_LEVEL_BELOW=CLOSE_VIEW_WRAITH_ARMOR.coat.columns.length; // grid row 0
const COAT_CLOAK_FROM=CLOSE_VIEW_WRAITH_ARMOR.coat.columns.length*CLOSE_VIEW_WRAITH_ARMOR.coat.rows.length,COAT_CLOAK_TILT=.2; // the cloak's rows; how far up their normals may lean (tan)
const COAT_NORMALS=new Float32Array(CLOSE_VIEW_WRAITH_ARMOR.coat.columns.length*(CLOSE_VIEW_WRAITH_ARMOR.coat.rows.length+2)*3); // and the cloak's two rows
function smoothCoatNormals(dst){
  const G=COAT_GRID,S=COAT_NORMALS;S.fill(0);
  for(let i=0;i<G.length;i++){const g=G[i]*3,o=i*6;S[g]+=dst[o+3];S[g+1]+=dst[o+4];S[g+2]+=dst[o+5];}
  // the waist row never faces up (the overhead light would make a pale streak across the back): its normals are tilted level;
  // the cloak above it keeps its curve and folds, its normals leaning up no more than COAT_CLOAK_TILT, so no pale streak
  for(let i=0;i<G.length;i++){const g=G[i]*3,o=i*6,x=S[g],y=S[g+1],z=G[i]<COAT_LEVEL_BELOW?Math.min(0,S[g+2]):G[i]>=COAT_CLOAK_FROM?Math.min(S[g+2],COAT_CLOAK_TILT*Math.sqrt(x*x+y*y)):S[g+2],l=Math.sqrt(x*x+y*y+z*z);if(l>1e-8){dst[o+3]=x/l;dst[o+4]=y/l;dst[o+5]=z/l;}}
}
function sampleSkinnedOverlay(parts,asset,state,input,dst,scale,cy,sy,dx,dz,knocked,p) {
  const skin=asset.skins[0],matrices=state.skinMatrices[0],normals=state.skinNormals[0],coat=parts===CLOSE_VIEW_WRAITH_KIT||RELIC_COAT_KITS.has(parts)?wraithCoatFit(asset,state):null; // the Spellshaper's robe is the Wraith coat's own parts, leading its kit
  let o=0;
  for(let pi=0;pi<parts.length;pi++) {const part=parts[pi]; // indexed (phone performance audit, 2026-12-12: an array iterator a part and a vertex was the frame's largest garbage)
    // A two-bone part (the Wraith armour's coat and hood, close-view-player-forms.ts CLOSE_VIEW_WRAITH_KIT): each source vertex
    // [x, y, z, boneA, boneB, weightB] is blended between its two bones (looked up once per part and skin, overlayBlend).
    if(part.blend){const B=overlayBlend(part,skin);if(!B)return -1;const verts=coat?.get(part)||state.overlayParts?.get(part)||part.vertices,A=B.a,Bb=B.b,W=B.w;
      for(let i=0;i<verts.length;i++){const v=verts[i],a=A[i],w=W[i],x=v[0],y=v[1],z=v[2];let px,py,pz;
        if(w>0){const b=Bb[i],u=1-w;px=u*(matrices[a]*x+matrices[a+4]*y+matrices[a+8]*z+matrices[a+12])+w*(matrices[b]*x+matrices[b+4]*y+matrices[b+8]*z+matrices[b+12])+dx;
          py=u*(matrices[a+1]*x+matrices[a+5]*y+matrices[a+9]*z+matrices[a+13])+w*(matrices[b+1]*x+matrices[b+5]*y+matrices[b+9]*z+matrices[b+13]);
          pz=u*(matrices[a+2]*x+matrices[a+6]*y+matrices[a+10]*z+matrices[a+14])+w*(matrices[b+2]*x+matrices[b+6]*y+matrices[b+10]*z+matrices[b+14])+dz;}
        else{px=matrices[a]*x+matrices[a+4]*y+matrices[a+8]*z+matrices[a+12]+dx;py=matrices[a+1]*x+matrices[a+5]*y+matrices[a+9]*z+matrices[a+13];pz=matrices[a+2]*x+matrices[a+6]*y+matrices[a+10]*z+matrices[a+14]+dz;} // one bone
        dst[o++]=input.x+(pz*cy-px*sy)*scale;dst[o++]=input.y+(pz*sy+px*cy)*scale;dst[o++]=input.groundZ+input.liftZ+(py-state.drawFloor)*scale;
        o+=3;} // normals: recomputed below from the skinned face
      continue;}
    const joint=skin.joints.indexOf(part.node);if(joint<0)return -1;const m=joint*16,n=joint*9;
    const verts=state.overlayParts?.get(part)||part.vertices;for(let vi=0;vi<verts.length;vi++){const v=verts[vi],x=v[0],y=v[1],z=v[2],px=matrices[m]*x+matrices[m+4]*y+matrices[m+8]*z+matrices[m+12]+dx,py=matrices[m+1]*x+matrices[m+5]*y+matrices[m+9]*z+matrices[m+13],pz=matrices[m+2]*x+matrices[m+6]*y+matrices[m+10]*z+matrices[m+14]+dz;
      // Recipe faces are deliberately outward-wound; transform their bind-space face normal below.
      dst[o++]=input.x+(pz*cy-px*sy)*scale;dst[o++]=input.y+(pz*sy+px*cy)*scale;dst[o++]=input.groundZ+input.liftZ+(py-state.drawFloor)*scale;
      // Filled after each triangle so the same skinned face normal is shared by its three vertices.
      dst[o++]=normals[n+6]*cy-normals[n]*sy;dst[o++]=normals[n+6]*sy+normals[n]*cy;dst[o++]=normals[n+3];
    }
  }
  // Recompute geometric normals after skinning; this also validates every authored plate face.
  for(let i=0;i<o;i+=18){const ax=dst[i],ay=dst[i+1],az=dst[i+2],ux=dst[i+6]-ax,uy=dst[i+7]-ay,uz=dst[i+8]-az,vx=dst[i+12]-ax,vy=dst[i+13]-ay,vz=dst[i+14]-az,nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,len=hypot3(nx,ny,nz);if(!(len>1e-8))return -1;for(let k=0;k<3;k++){dst[i+k*6+3]=nx/len;dst[i+k*6+4]=ny/len;dst[i+k*6+5]=nz/len;}}
  if(coat)smoothCoatNormals(dst); // the coat's soft folds: one normal per point of its grid, shared by the strips that meet there
  if(knocked&&p>0){const c=Math.cos(p*Math.PI/2),s=Math.sin(p*Math.PI/2),lift=state.downClearance*scale*s;for(let i=0;i<o;i+=6){const x=dst[i]-input.x,y=dst[i+1]-input.y,z=dst[i+2]-input.groundZ-input.liftZ,f=x*cy+y*sy,l=-x*sy+y*cy,forward=f*c-z*s;dst[i]=input.x+forward*cy-l*sy;dst[i+1]=input.y+forward*sy+l*cy;dst[i+2]=input.groundZ+input.liftZ+z*c+f*s+lift;const nf=dst[i+3]*cy+dst[i+4]*sy,nl=-dst[i+3]*sy+dst[i+4]*cy,nz=dst[i+5],ff=nf*c-nz*s;dst[i+3]=ff*cy-nl*sy;dst[i+4]=ff*sy+nl*cy;dst[i+5]=nz*c+nf*s;}}
  return o/6;
}
function samplePowerSuitArmor(asset,state,input,out,scale,cy,sy,dx,dz,knocked,p) {
  const count=sampleSkinnedOverlay(CLOSE_VIEW_POWER_SUIT_ARMOR,asset,state,input,out.suitPositionsNormals,scale,cy,sy,dx,dz,knocked,p);
  if(count<0)return false;out.suitVertexCount=count;return true;
}
// Aliveness (Tim, 2026-11-11: "the character should be alive... responsive... a living thing").
// Additive, clock-driven layers on the accepted locomotion pose: breathing, a slow weight shift and
// glances while standing; a lean into acceleration and back when stopping; the chest and head
// leading a turn in place. All are zero at a zero clock, and reduced motion freezes the idle clock.
const LIFE = Object.freeze({ breathS: 3.6, breath: .024, shiftS: 5.3, shift: .032, lookS: 8.3, look: .075, accel: .13, accelHead: .05, turnChest: .16, turnHead: .18, turnHips: .035 });
function alivePose(pose,idleSec,speed,input){
  const still=1-Math.min(1,speed/1.2);
  if(still>0&&idleSec>0){const b=Math.sin(TAU*idleSec/LIFE.breathS),w=Math.sin(TAU*idleSec/LIFE.shiftS),l=Math.sin(TAU*idleSec/LIFE.lookS)*Math.sin(TAU*idleSec/(LIFE.lookS*.41));
    rotateX(pose,24,-LIFE.breath*b*still);rotateZ(pose,28,LIFE.shift*w*still);rotateZ(pose,27,-LIFE.shift*.7*w*still);rotateY(pose,4,LIFE.look*l*still);}
  const a=clamp(Number(input.accel)||0,-1,1);if(a&&!input.reducedMotion){rotateX(pose,27,LIFE.accel*a);rotateX(pose,4,-LIFE.accelHead*a);}
  const t=clamp(Number(input.turn)||0,-1,1)*still;if(t){rotateY(pose,27,LIFE.turnChest*t);rotateY(pose,4,LIFE.turnHead*t);rotateZ(pose,28,LIFE.turnHips*t);}
}
// Weapon arts (weapon-arts.ts; game.ts artVisual stamps `weaponArt` on the accepted record): one layered pose over the carry,
// every layer scaled by an envelope that is zero at both ends of the record. Radians on the source's shoulders (12/22),
// elbows (11/21), spine (27), chest (24) and head (4); `crouch` is a planted crouch's depth. Presentation only.
const ART_POSE = Object.freeze({
  'lava-slash': Object.freeze({ raise: 2.7, chop: 2.05, elbow: .45, arch: .14, bend: .52, chest: .2, crouch: .2, raiseEnd: .34, chopAt: .34, chopLen: .14 }),
  'cinder-javelin': Object.freeze({ back: 2.5, throw: 1.25, aim: 1.15, twist: .5, follow: .4, arch: .1, lean: .26, windEnd: .44, throwAt: .44, throwLen: .14 }),
  'ki-blast': Object.freeze({ push: 1.45, elbow: .22, close: .22, lean: .12, at: .22 }),
  'blade-stream': Object.freeze({ spread: 1.15, whirl: .55, turns: 3, lean: .08 }),
  transpose: Object.freeze({ raise: 2.2, plant: 1.9, free: .6, bend: .36, crouch: .24, raiseEnd: .3, plantAt: .3, plantLen: .18 }),
  breach: Object.freeze({ raise: 2.7, crack: 1.55, elbow: .5, free: .95, spread: .55, arch: .16, bend: .34, crouch: .22, raiseEnd: .3, crackAt: .3, crackLen: .12 }), // the Driver's Whip's art (drivers-whip.ts BREACH): the whip high, cracked down, the free hand flung out
  charge: Object.freeze({ lean: .12, turn: .22, draw: .5, crouch: .5, drop: .12 }),
  // The Atlas Stone (atlas-stone.ts; game.ts atlasPoseTick; Tim, 2026-12-03 round 2). `atlas-carry`: both arms driven up over
  // her head under the stone (shoulders `raise`, elbows bent `elbow` to cradle it, a little `splay`), the back arched, a dip of
  // the knees as it comes up (`dip`) and a settled bend under its weight (`load`); it rises over `rise` of its (4 s) record and
  // never fades (the hold ends the record). `atlas-carry-held`: the same, already up. `atlas-hoist`: Titan's Hunger's swell, the
  // stone held up as it brightens, the knees sinking deeper (`sink`). `atlas-throw` (from the hold): a short pull back over the
  // head (`pull`, to `windEnd`), then thrown forward (arms to `throw`, the back and chest leaning in `lean`/`chest`, a step's
  // `crouch`, from `throwAt` over `throwLen`), following through. `atlas-push`: the one-handed palm strike (the right arm out
  // `push`, the elbow unbending from `cock`, the chest turned `twist` into it, the free arm back `free`, a `lean`, at `at`).
  // `atlas-blast`: the hunger's burst, the arms flung up and wide (`fling`, `spread`), the back arched (`arch`).
  'atlas-carry': Object.freeze({ raise: 2.75, elbow: .55, splay: .2, arch: .1, dip: .22, load: .1, rise: .05 }),
  'atlas-carry-held': Object.freeze({ raise: 2.75, elbow: .55, splay: .2, arch: .1, dip: 0, load: .1, rise: 0 }),
  'atlas-hoist': Object.freeze({ raise: 2.75, elbow: .55, splay: .2, arch: .14, dip: 0, load: .1, rise: 0, sink: .16, sinkEnd: .12 }),
  'atlas-throw': Object.freeze({ raise: 2.75, elbow: .55, splay: .2, pull: .35, arch: .1, back: .14, throw: 1.05, lean: .38, chest: .2, crouch: .26, windEnd: .16, throwAt: .16, throwLen: .2, fade: .34 }),
  'atlas-push': Object.freeze({ push: 1.5, cock: 1.2, twist: .38, free: .45, lean: .16, crouch: .12, at: .24 }),
  'atlas-blast': Object.freeze({ fling: 2.9, spread: .7, arch: .22, crouch: .2, at: .12 }),
  broil: Object.freeze({ raise: 1.6, plant: 1.5, free: .8, bend: .3, crouch: .3, raiseEnd: .3, plantAt: .3, plantLen: .18 }), // the Sentinel Rig's art (sentinel-rig.ts BROIL): her hands raised, then driven down with the arms into the ground (the transpose plant, deeper)
});
// The Atlas Stone's poses (ART_POSE 'atlas-*'): their own envelopes (the hold never fades in or out on its own; the throw starts
// from the hold, so it never fades in). Reduced motion calms them (`calm`), never removing a phase.
// Both arms up under the stone (`k` 0..1), and her hips lowered `d` with the feet kept where they stand. No allocation.
function atlasOverhead(pose,A,k){for(let side=1;side>=-1;side-=2){const sh=side>0?12:22,el=side>0?11:21;rotateX(pose,sh,-A.raise*k);rotateZ(pose,sh,side*A.splay*k);rotateX(pose,el,-A.elbow*k);}rotateX(pose,27,-A.arch*k);}
function atlasSink(state,pose,d){if(d>1e-4)plantedCrouch(state.asset,state,pose,1,d);}
function atlasArtPose(state,pose,art,p,reducedMotion){
  const A=ART_POSE[art],calm=reducedMotion?.7:1;
  if(art==='atlas-carry'||art==='atlas-carry-held'||art==='atlas-hoist'){const up=A.rise>0?smoothstep(p/A.rise):1,dip=A.dip*Math.sin(Math.PI*Math.min(1,p/Math.max(1e-3,A.rise*1.6)))*(A.rise>0?1:0),sink=A.sink?A.sink*smoothstep(p/A.sinkEnd):0;
    atlasOverhead(pose,A,up*calm);atlasSink(state,pose,Math.min(1,(dip+A.load*up+sink)*calm));state.clip=art==='atlas-hoist'?'derived-atlas-hoist':'derived-atlas-carry';state.clipTime=p;return;}
  if(art==='atlas-throw'){const env=smoothstep((1-p)/A.fade)*calm,wind=smoothstep(p/A.windEnd),go=smoothstep((p-A.throwAt)/A.throwLen),held=1-go;
    for(let side=1;side>=-1;side-=2){const sh=side>0?12:22,el=side>0?11:21;rotateX(pose,sh,(-(A.raise+A.pull*wind)*held-A.throw*go)*env);rotateZ(pose,sh,side*A.splay*held*env);rotateX(pose,el,-A.elbow*held*(1-wind*.4)*env);}
    rotateX(pose,27,(-(A.arch+A.back*wind)*held+A.lean*go)*env);rotateX(pose,24,A.chest*go*env);atlasSink(state,pose,(.1*held+A.crouch*go)*env);state.clip='derived-atlas-throw';state.clipTime=p;return;}
  const env=Math.min(1,smoothstep(p/.08),smoothstep((1-p)/.3))*calm;if(!(env>0))return;
  if(art==='atlas-push'){const k=smoothstep(p/A.at)*env,cock=(1-smoothstep(p/A.at))*env;rotateX(pose,22,-A.push*k-.5*cock);rotateX(pose,21,-A.cock*cock);rotateY(pose,27,(-A.twist*k+A.twist*.5*cock));rotateX(pose,12,A.free*k);rotateX(pose,27,A.lean*k);atlasSink(state,pose,A.crouch*k);state.clip='derived-atlas-push';}
  else if(art==='atlas-blast'){const k=smoothstep(p/A.at)*env;for(let side=1;side>=-1;side-=2){const sh=side>0?12:22;rotateX(pose,sh,-A.fling*k);rotateZ(pose,sh,side*A.spread*k);}rotateX(pose,27,-A.arch*k);atlasSink(state,pose,A.crouch*k);state.clip='derived-atlas-blast';}
  state.clipTime=p;
}
function weaponArtPose(state,pose,art,p,reducedMotion){
  if(typeof art==='string'&&art.startsWith('atlas-')&&ART_POSE[art]){atlasArtPose(state,pose,art,p,reducedMotion);return;}
  const A=ART_POSE[art];if(!A)return;const env=Math.min(1,smoothstep(p/.08),smoothstep((1-p)/.22))*(reducedMotion?.7:1);if(!(env>0))return;
  if(art==='lava-slash'){const up=smoothstep(p/A.raiseEnd),down=smoothstep((p-A.chopAt)/A.chopLen),arm=(-A.raise*up+A.chop*down)*env;
    for(const [sh,el] of [[12,11],[22,21]]){rotateX(pose,sh,arm);rotateX(pose,el,-A.elbow*up*(1-down)*env);}
    rotateX(pose,27,(-A.arch*up*(1-down)+A.bend*down)*env);rotateX(pose,24,A.chest*down*env);plantedCrouch(state.asset,state,pose,down*env,A.crouch);state.clip='derived-lava-slash';}
  else if(art==='cinder-javelin'){const wind=smoothstep(p/A.windEnd),go=smoothstep((p-A.throwAt)/A.throwLen),back=wind*(1-go);
    rotateX(pose,22,(-A.back*back-A.throw*go)*env);rotateX(pose,12,-A.aim*back*env);rotateY(pose,27,(A.twist*back-A.follow*go)*env);rotateX(pose,27,(-A.arch*back+A.lean*go)*env);state.clip='derived-cinder-javelin';}
  else if(art==='ki-blast'){const k=smoothstep(p/A.at)*env;for(const [sh,el,side] of [[12,11,1],[22,21,-1]]){rotateX(pose,sh,-A.push*k);rotateZ(pose,sh,side*A.close*k);rotateX(pose,el,A.elbow*k);}rotateX(pose,27,A.lean*k);state.clip='derived-ki-blast';}
  else if(art==='blade-stream'){const whirl=reducedMotion?0:Math.sin(p*Math.PI*2*A.turns)*A.whirl;rotateZ(pose,12,-A.spread*env);rotateZ(pose,22,A.spread*env);rotateY(pose,27,whirl*env);rotateX(pose,27,A.lean*env);state.clip='derived-blade-stream';}
  else if(art==='breach'){const up=smoothstep(p/A.raiseEnd),down=smoothstep((p-A.crackAt)/A.crackLen);rotateX(pose,22,(-A.raise*up+A.crack*down)*env);rotateX(pose,21,-A.elbow*up*(1-down)*env);rotateX(pose,12,-A.free*down*env);rotateZ(pose,12,A.spread*down*env);rotateX(pose,27,(-A.arch*up*(1-down)+A.bend*down)*env);plantedCrouch(state.asset,state,pose,down*env,A.crouch);state.clip='derived-breach';}
  else if(art==='transpose'||art==='broil'){const up=smoothstep(p/A.raiseEnd),down=smoothstep((p-A.plantAt)/A.plantLen);rotateX(pose,22,(-A.raise*up+A.plant*down)*env);rotateX(pose,12,-A.free*down*env);rotateX(pose,27,A.bend*down*env);plantedCrouch(state.asset,state,pose,down*env,A.crouch);state.clip='derived-transpose';}
  state.clipTime=p;
}
// Holding a charge (input.artCharge 0..1): the weapon drawn back, the body coiled and low. Zero leaves the pose alone.
function weaponArtChargePose(state,pose,c,reducedMotion){
  const A=ART_POSE.charge,k=smoothstep(c*2)*(reducedMotion?.7:1);if(!(k>0))return;
  rotateY(pose,27,A.turn*k);rotateX(pose,27,A.lean*k);rotateX(pose,22,A.draw*k);plantedCrouch(state.asset,state,pose,k*A.crouch,A.drop);state.clip='derived-art-charge';state.clipTime=c;
}
// Awakened arts (awakened-arts.ts; the record wears `awakenedArt`): Fissure, Returning blades, Lance and Spell runes layer over
// the third swing's own pose; the Iron Fists' roundhouse and axe kick are whole-body moves on a punch record (the punch clip
// is skipped). Every layer is zero at both ends of the record; reduced motion keeps the kicks but not the spin. Radians on the
// source joints as ART_POSE; a kick's `up`/`fwd` are the right ankle's lift and reach in heights of the hero.
const AWAKENED_POSE = Object.freeze({
  fissure: Object.freeze({ bend: .35, chest: .18, crouch: .3, drop: .14, at: .3, len: .25 }),
  'returning-blades': Object.freeze({ fling: 1.3, spread: .45, out: .25, back: .55, len: .3 }),
  lance: Object.freeze({ reach: .9, lead: .5, lean: .26, at: .25 }),
  'spell-runes': Object.freeze({ trace: 1.1, out: .3 }),
  roundhouse: Object.freeze({ up: .42, fwd: .3, guard: .55, lean: .15, kickAt: .1, kickLen: .2, holdEnd: .65, spinEnd: .85 }),
  'axe-kick': Object.freeze({ up: .55, fwd: .22, guard: .4, arch: .12, slam: .3, riseEnd: .35, fallAt: .4, fallLen: .2, crouch: .35, drop: .12 }),
  // The Cyclone Heel (brawler-spells.ts CYCLONE_HEEL) on its shared clock (action-motion.ts sampleCycloneMotion): the right knee
  // chambers (`chamber` [up, fwd]) as the body coils, the leg drives out level (`out`) and is held while she turns, arms tucked to
  // the guard and a lean back against the leg, then the leg is drawn back and set down as the turn runs out on her heading.
  'cyclone-heel': Object.freeze({ chamber: Object.freeze([.42, .1]), out: Object.freeze([.38, .44]), guard: .5, lean: .12 }),
});
const AWAKENED_KICKS = new Set(['roundhouse', 'axe-kick', 'cyclone-heel']), AWAKENED_CLIP = Object.freeze(Object.fromEntries(Object.keys(AWAKENED_POSE).map((k) => [k, `derived-${k}`])));
// One leg's ankle lifted `up` and carried `fwd` (heights of the hero), weighted by w; the other sole stays put.
function kickLeg(asset,state,pose,left,up,fwd,w,out=0){ // out: the ankle moved out from her midline (a share of her height: astride a mount)
  if(!(w>0))return;const data=state.hammerLegData,g=state.global,target=state.primaryTarget,side=left?0:1,o=side*10,foot=left?1:36,H=state.referenceHeight;
  build(asset,state,pose);anklePoint(state,left,target);for(let q=0;q<3;q++){data[o+q]=target[q];data[o+3+q]=g[foot*16+12+q]-target[q];}matrixQuat(data,o+6,g,foot*16);
  target[0]=data[o]+(out?(data[o]-g[33*16+12]>=0?1:-1)*out*H*w:0);target[1]=data[o+1]+up*H*w;target[2]=data[o+2]+fwd*H*w;solveLeg(state,pose,left,target,w,state.hammerLegSides[side]);
}
// Swimming (close-view-player-presentation.ts CLOSE_VIEW_WATER.stroke; input.swim { stroke, tread, move, weight }): the
// Wayfarer treading water upright, or, moving, laid out along the surface in a front crawl. The tread (in `pose`) and the
// crawl (in state.other) are each built whole and slerped by `move`, so a stroke never pops as the pace changes. Crawl: the
// body pitched forward about the root (the feet go with it), the head lifted to look ahead, the arms wheeling in turn (the
// recovery swung wide over the back, elbow bent; the pull through the water straight), a flutter kick. Tread: nearly upright,
// the arms out at the sides sculling, the legs turning slow circles. The feet keep their own turn (no planted sole in water).
// Radians on the root 38, head 4, upper arms 12/22 and elbows 11/21; kicks through kickLeg (heights of the hero).
const SWIM_FOOT=new Float64Array(8);
function swimLegs(asset,state,pose,kick,phase,circle){
  for(let side=0;side<2;side++){const left=side===0,foot=left?1:36,o=foot*10+3,a=phase+(left?0:Math.PI);for(let k=0;k<4;k++)SWIM_FOOT[side*4+k]=pose[o+k];
    kickLeg(asset,state,pose,left,kick*Math.sin(a),circle?kick*Math.cos(a):0,1);for(let k=0;k<4;k++)pose[o+k]=SWIM_FOOT[side*4+k];}
}
function swimPose(asset,state,pose,swim,reducedMotion){
  const S=CLOSE_VIEW_WATER.stroke,w=clamp(Number(swim?.weight)||0);if(!(w>0))return false;
  const move=clamp(Number(swim.move)||0),sp=TAU*(Number(swim.stroke)||0),tp=TAU*(Number(swim.tread)||0),calm=reducedMotion?.5:1;
  if(move>0){const crawl=state.other;crawl.set(pose);
    rotateX(crawl,38,S.pitch);rotateX(crawl,4,-S.head);
    for(let k=0;k<2;k++){const shoulder=k?22:12,elbow=k?21:11,side=k?-1:1,a=sp+k*Math.PI,over=Math.max(0,Math.sin(a));
      rotateX(crawl,shoulder,a);rotateZ(crawl,shoulder,-side*.55*over);rotateX(crawl,elbow,-S.recoverElbow*over);}
    swimLegs(asset,state,crawl,S.kick*calm,sp*2,false);
    if(move<1)swimTread(asset,state,pose,S,tp,calm);
    if(move>=1)pose.set(crawl);else blend(pose,crawl,move);}
  else swimTread(asset,state,pose,S,tp,calm);
  state.clip=move>.5?'derived-swim':'derived-tread';state.clipTime=(move>.5?sp:tp)/TAU;return true;
}
function swimTread(asset,state,pose,S,tp,calm){
  rotateX(pose,38,S.treadPitch);rotateX(pose,4,-S.treadHead);
  for(let k=0;k<2;k++){const shoulder=k?22:12,elbow=k?21:11,side=k?-1:1,sweep=Math.sin(tp+k*Math.PI)*calm;
    rotateZ(pose,shoulder,-side*S.scullOut);rotateY(pose,shoulder,side*S.scullSweep*sweep);rotateX(pose,elbow,-S.scullElbow);}
  swimLegs(asset,state,pose,S.treadKick*calm,tp,true);
}
// Seated on the Strider Rig (strider-rig.ts; input.seat, close-view.ts): both ankles drawn up `up` and forward `fwd` (heights
// of the hero) through the leg IK, so the thighs reach forward from the hips, the knees bend and the shins hang down; the pelvis
// turns by `tilt` and the spine by `lean` (both forward) so she sits upright, not reclined. The legs only: arms, chest and head keep
// whatever an attack, a cast or the aim gives them. The hips are then the floor the body is placed by (its saddle height).
// `tuck` (2026-12-29, the Boss Forge's mounts, input.seatTuck): sat down inside the mount's shell, her legs hanging straight under her
// hips (knees barely bent, the feet a touch back), so nothing of them reaches out past its hatch or rim.
// `astride` (2026-12-30, the caught mounts in Close View, input.seatWide): sat astride a beast's back, like a rider on a horse: the knees
// bent and the ankles drawn up `up`, a touch forward `fwd`, and out to either side by input.seatWide (a share of her height: the body's
// half width under the saddle, close-view-mount-ride.ts MOUNT_RIDE_CV), so her legs straddle the back down its flanks instead of
// reaching out in front of her or into it.
// `crossed` (2026-12-30, the Mountain Turtle's summit seat, input.seatCross; Tim: "seated cross-legged sitting on top of a ziggurat"):
// both ankles drawn up `up` almost to her hips, forward `fwd`, and across her midline `cross` (each to the other side, the left a
// touch higher, `over`, so its shin lies over the right one), the knees turned out and up (`pole`, `poleUp`: the knee pole's lean), the
// back upright (`tilt`, `lean`). input.seatLean (radians, + forward): her spine's lean on top (the Triceratops' charge and drill).
export const HERO_SEAT = Object.freeze({ up: .2, fwd: .27, tilt: .1, lean: .15, tuck: Object.freeze({ up: .1, fwd: -.02 }), astride: Object.freeze({ up: .13, fwd: .07, tilt: .06, lean: .1 }),
  crossed: Object.freeze({ up: .4, fwd: .15, cross: .07, over: .025, pole: .9, poleUp: .45, tilt: .02, lean: .04 }) });
function seatPose(asset,state,pose,w,tuck=false,wide=0,cross=false,lean=0){
  if(!(w>0))return false;const S=HERO_SEAT,C=cross&&!tuck?S.crossed:null,A=!C&&wide>0&&!tuck?S.astride:null,up=C?C.up:A?A.up:tuck?S.tuck.up:S.up,fwd=C?C.fwd:A?A.fwd:tuck?S.tuck.fwd:S.fwd;
  if(C){LEG_POLE[0]=C.pole;LEG_POLE[1]=C.poleUp;}
  for(let side=0;side<2;side++){const left=side===0,foot=left?1:36,o=foot*10+3;for(let k=0;k<4;k++)SWIM_FOOT[side*4+k]=pose[o+k];kickLeg(asset,state,pose,left,(up+(C&&left?C.over:0))*w,(fwd+(C&&left?C.over:0))*w,1,C?-C.cross*w:A?wide*w:0);for(let k=0;k<4;k++)pose[o+k]=SWIM_FOOT[side*4+k];}
  LEG_POLE[0]=LEG_POLE[1]=0;
  rotateX(pose,38,(C?C.tilt:A?A.tilt:S.tilt)*w);rotateX(pose,27,((C?C.lean:A?A.lean:S.lean)+(Number.isFinite(lean)?lean:0))*w);return true;
}
const CYCLONE_SAMPLE={stage:'',turn:0,chamber:0,extend:0,weight:0};
function awakenedArtPose(asset,state,pose,art,p,reducedMotion,contact=.24,chained=false,cycloneWindup=NaN,cycloneRecover=NaN,cycloneEnter=0){
  if(art==='roundhouse'){kickChain(asset,state,pose,p,contact,chained,0,reducedMotion);return;} // the chain's fourth step (FIST_CHAIN_POSE.kick)
  if(art==='cyclone-heel'){ // its own envelope (sampleCycloneMotion): at rest at both ends, or already chambered on a Shadow Boxing blink's first frame
    const A=AWAKENED_POSE[art],m=sampleCycloneMotion(p,cycloneWindup,cycloneRecover,CYCLONE_SAMPLE,undefined,cycloneEnter),c=m.chamber,x=m.extend;
    if(m.weight>0){rotateX(pose,12,-A.guard*m.weight);rotateX(pose,22,-A.guard*m.weight);}if(c>0)rotateX(pose,27,-A.lean*x*c);
    if(c>0)kickLeg(asset,state,pose,false,(A.chamber[0]+(A.out[0]-A.chamber[0])*x)*c,(A.chamber[1]+(A.out[1]-A.chamber[1])*x)*c,1); // full IK weight: the target itself starts at the planted ankle
    if(!reducedMotion&&p<1)state.sweepSpin+=TAU*m.turn; // the turns that strike (whole turns by the end); reduced motion keeps the leg but does not turn
    state.clip=AWAKENED_CLIP[art];state.clipTime=p;return;}
  const A=AWAKENED_POSE[art];if(!A)return;const env=Math.min(1,smoothstep(p/.08),smoothstep((1-p)/.2));if(!(env>0))return;
  if(art==='fissure'){const k=smoothstep((p-A.at)/A.len)*env;rotateX(pose,27,A.bend*k);rotateX(pose,24,A.chest*k);plantedCrouch(asset,state,pose,k*A.crouch,A.drop);}
  else if(art==='returning-blades'){const k=smoothstep(p/A.out)*(1-smoothstep((p-A.back)/A.len))*env;rotateX(pose,12,-A.fling*k);rotateX(pose,22,-A.fling*k);rotateZ(pose,12,-A.spread*k);rotateZ(pose,22,A.spread*k);}
  else if(art==='lance'){const k=smoothstep(p/A.at)*env;rotateX(pose,22,-A.reach*k);rotateX(pose,12,-A.lead*k);rotateX(pose,27,A.lean*k);}
  else if(art==='spell-runes'){const k=Math.sin(Math.PI*p)*env;rotateX(pose,12,-A.trace*k);rotateZ(pose,12,-A.out*k);}
  else if(art==='axe-kick'){const rise=smoothstep(p/A.riseEnd)*(1-smoothstep((p-A.fallAt)/A.fallLen))*env,down=smoothstep((p-A.fallAt)/A.fallLen)*env;
    rotateX(pose,12,-A.guard*env);rotateX(pose,22,-A.guard*env);rotateX(pose,27,-A.arch*rise+A.slam*down);kickLeg(asset,state,pose,false,A.up*rise,A.fwd*rise,rise);plantedCrouch(asset,state,pose,down*A.crouch,A.drop);}
  state.clip=AWAKENED_CLIP[art];state.clipTime=p;
}
// Planted crouch: the pelvis sinks while both soles stay where they are (flattening by k).
function plantedCrouch(asset,state,pose,k,drop){
  if(!(k>0))return;const data=state.hammerLegData,g=state.global,target=state.primaryTarget;build(asset,state,pose);
  for(let side=0;side<2;side++){const left=side===0,foot=left?1:36,o=side*10;anklePoint(state,left,target);for(let q=0;q<3;q++){data[o+q]=target[q];data[o+3+q]=g[foot*16+12+q]-target[q];}matrixQuat(data,o+6,g,foot*16);}
  pose[33*10+1]-=drop*k;
  for(let side=0;side<2;side++){const left=side===0,o=side*10;target[0]=data[o];target[1]=data[o+1];target[2]=data[o+2];solveLeg(state,pose,left,target,k,state.hammerLegSides[side]);}
}
// The standing stance (Tim, 2026-11-26: both Wayfarers stood "hunched from the hips with knees bent, as if slightly squatting,
// with a curved back"). The source Idle clip is corrected where it is sampled, before the gait blend, so walking and running
// fade it out as they fade the idle out (none of it is left from 1.6 tiles/s). The hips rise, the feet fixed and the knee
// plane kept, until each hip-to-ankle span takes `legs` of the remaining knee bend out; the spine (Abdomen), chest (Torso)
// and neck straighten by `spine`, `chest` and `neck` (radians, + is back / head up). The feet, their roots and soles are
// untouched, so they stay planted on groundZ. It is solved on the source skeleton (no fit offsets), so it is the same pose
// for every body and proportion. It is the idle every action starts from and returns to, as the source Idle was: an
// action that plays its own clip (a dodge's roll, a strike, a pick-up) blends away from it to its own animation as before,
// and a layered pose (a carry, a cast's arm) is laid over the standing body.
export const HERO_STAND = Object.freeze({ legs: .90, spine: .09, chest: .05, neck: .05 });
function standPose(asset,state,pose){
  const S=HERO_STAND,fit=state.fit,ankles=state.ankleLocal;state.fit=state.sourceFit;state.ankleLocal=state.sourceAnkle;
  const data=state.hammerLegData,g=state.global,target=state.primaryTarget,q=state.primaryScratch,feet=state.standFeet;build(asset,state,pose);
  for(let i=0;i<10;i++){feet[i]=pose[10+i];feet[10+i]=pose[360+i];} // the feet (nodes 1 and 36) are kept exactly as the clip put them
  let rise=Infinity;
  for(let side=0;side<2;side++){const left=side===0,foot=left?1:36,ho=(left?30:32)*16,ko=(left?29:31)*16,o=side*10;anklePoint(state,left,target);
    for(let c=0;c<3;c++){data[o+c]=target[c];data[o+3+c]=g[foot*16+12+c]-target[c];}matrixQuat(data,o+6,g,foot*16);
    const a=hypot3(g[ko+12]-g[ho+12],g[ko+13]-g[ho+13],g[ko+14]-g[ho+14]),b=hypot3(target[0]-g[ko+12],target[1]-g[ko+13],target[2]-g[ko+14]);
    const hx=g[ho+12]-target[0],hy=g[ho+13]-target[1],hz=g[ho+14]-target[2],d=hypot3(hx,hy,hz),want=d+Math.max(0,a+b-d)*S.legs;
    rise=Math.min(rise,Math.sqrt(Math.max(0,want*want-hx*hx-hz*hz))-hy);}
  // the hips' rise in model space, into the Root's frame (the Body's parent)
  inverseAffine(q,0,g,38*16);const o=33*10;pose[o]+=q[4]*rise;pose[o+1]+=q[5]*rise;pose[o+2]+=q[6]*rise;
  for(let side=0;side<2;side++){const o2=side*10;target[0]=data[o2];target[1]=data[o2+1];target[2]=data[o2+2];solveLeg(state,pose,side===0,target,0,state.hammerLegSides[side]);}
  for(let i=0;i<10;i++){pose[10+i]=feet[i];pose[360+i]=feet[10+i];}state.fit=fit;state.ankleLocal=ankles;
  rotateX(pose,27,-S.spine);rotateX(pose,24,-S.chest);rotateX(pose,4,-S.neck);build(asset,state,pose);
}
// Fire Lord's flame clones (pyromancer.ts; flame-clone-view.ts flameClonePose; Tim, 2026-12-12: "take the Wayfarer's model
// exactly"): her own body in the leap-slam, from her own pose channels. input.fireClone (0..1 each): `crouch` the pelvis sinks
// with the soles planted (climbing out of the fire; the landing), `tuck` both feet drawn up under her in the air, `raise` the
// Verge Cleaver lifted overhead (the free arm thrown out for balance, the back arched), `slam` the blade brought down in front of
// her with the body pitched into it. Arm targets are from her blade shoulder in arm reaches (side +out, up, forward), with the
// blade's yaw and pitch for solveArm; leg heights in reference heights. No state is added (hammerLayer, hammerLegData and
// primaryTarget are the shared scratch every derived pose uses).
export const FIRE_CLONE_POSE = Object.freeze({ drop: .36, tuck: .32, tuckBack: -.05, tuckLean: .2, spread: .04, lean: .3, arch: .2, slamLean: .42, slamChest: .26, look: .22,
  raised: Object.freeze([-.08, .8, -.25, .1, 2.2]), slammed: Object.freeze([-.25, -.68, .74, .05, -1.15]),
  freeUp: 1.1, freeOut: 1.0, freeBack: .7, freeElbow: .55 });
function fireClonePose(asset,state,pose,F){
  const P=FIRE_CLONE_POSE,A=CLEAVER_ARM,crouch=clamp(Number(F.crouch)||0),tuck=clamp(Number(F.tuck)||0),raise=clamp(Number(F.raise)||0),slam=clamp(Number(F.slam)||0),up=raise*(1-slam);
  rotateX(pose,27,P.lean*crouch+P.tuckLean*tuck-P.arch*up+P.slamLean*slam);rotateX(pose,24,P.slamChest*slam-.5*P.arch*up);rotateX(pose,4,-P.look*(up+.5*slam));
  // the free arm: up and out for balance in the leap, swept back behind her in the slam
  rotateX(pose,A.free,-P.freeUp*up+P.freeBack*slam);rotateZ(pose,A.free,A.sign*P.freeOut*(up+slam));rotateX(pose,A.freeElbow,-P.freeElbow*(up+slam));
  // the blade arm: from where the carry left the grip, to overhead, to the slam
  if(raise>0||slam>0){build(asset,state,pose);const g=state.global,s=A.shoulder*16,e=A.elbow*16,h=A.wrist*16,gr=A.grip*16,t=state.primaryTarget,m=A.sign,R=P.raised,S=P.slammed;
    const reach=hypot3(g[e+12]-g[s+12],g[e+13]-g[s+13],g[e+14]-g[s+14])+hypot3(g[h+12]-g[e+12],g[h+13]-g[e+13],g[h+14]-g[e+14]),w=Math.max(raise,slam);
    const ux=R[0]+(S[0]-R[0])*slam,uy=R[1]+(S[1]-R[1])*slam,uz=R[2]+(S[2]-R[2])*slam,yaw=R[3]+(S[3]-R[3])*slam,pitch=R[4]+(S[4]-R[4])*slam;
    t[0]=g[gr+12]+(g[s+12]+m*ux*reach-g[gr+12])*w;t[1]=g[gr+13]+(g[s+13]+uy*reach-g[gr+13])*w;t[2]=g[gr+14]+(g[s+14]+uz*reach-g[gr+14])*w;
    state.primaryGripResidual=solveArm(state,pose,A.left,t,m*(.20+(yaw-.20)*w),-.70+(pitch+.70)*w);}
  if(crouch>0)plantedCrouch(asset,state,pose,crouch,P.drop);
  if(tuck>0){const layer=state.hammerLayer,data=state.hammerLegData,g=state.global,target=state.primaryTarget,H=state.referenceHeight;layer.set(pose);build(asset,state,pose);
    for(let side=0;side<2;side++){const left=side===0,foot=left?1:36,o=side*10;anklePoint(state,left,target);for(let k=0;k<3;k++){data[o+k]=target[k];data[o+3+k]=g[foot*16+12+k]-target[k];}matrixQuat(data,o+6,g,foot*16);}
    for(let side=0;side<2;side++){const left=side===0,o=side*10,lead=left?1:.8;target[0]=data[o]+(left?P.spread:-P.spread)*H*tuck;target[1]=data[o+1]+P.tuck*H*tuck*lead;target[2]=data[o+2]-P.tuckBack*H*tuck;solveLeg(state,layer,left,target,1,state.hammerLegSides[side]);}
    pose.set(layer);}
  state.clip='derived-fire-clone';state.clipTime=slam>0?.5+.5*slam:.5*Math.max(raise,tuck);
}
const PICKUP_POSE = Object.freeze({ drop: .36, chestDrop: .17, bend: .46, upper: .22, reach: .30 });
const DRINK_LIFE = Object.freeze({ tilt: .26, arch: .10, shoulder: .08 });
// Model space to world, every vertex every frame: its own small function, so it is optimised on its own whatever becomes of
// sampleCloseViewHero (large, and polymorphic over every action), and reads only locals. The same arithmetic as before.
function placeVertices(v, dst, ix, iy, iz, dx, dz, floor, cy, sy, scale) {
  for (let i = 0; i < v.length; i += 6) { const x = v[i] + dx, y = v[i + 1] - floor, z = v[i + 2] + dz; dst[i] = ix + (z * cy - x * sy) * scale; dst[i + 1] = iy + (z * sy + x * cy) * scale; dst[i + 2] = iz + y * scale; dst[i + 3] = v[i + 5] * cy - v[i + 3] * sy; dst[i + 4] = v[i + 5] * sy + v[i + 3] * cy; dst[i + 5] = v[i + 4]; }
}
export function sampleCloseViewHero(asset, state, input, out) {
  out.ready = false;out.packReady = false;out.ghostCount=0;state.sweepSpin=0;out.powerSuit=false;out.suitVertexCount=0;out.kitVertexCount=0;out.kitSet='';out.bodyShade=0;state.worldScale=input.height/state.referenceHeight;
  if (out.asset !== asset || !Number.isFinite(input.nowMs) || !Number.isFinite(input.x) || !Number.isFinite(input.y) || !Number.isFinite(input.groundZ) || !Number.isFinite(input.liftZ) || !Number.isFinite(input.yaw) || !(input.height > 0) || !Number.isFinite(input.height)) return false;
  // Input speed is tiles/second; the existing gait phase is already distance-driven radians.
  const speed = Math.max(0,Number(input.speed)||0), phase = ((Number(input.gaitPhase) || 0) / TAU % 1 + 1) % 1;
  const action=input.action,p=clamp(Number(action?.phase)||0),knocked=action?.kind==='hit'&&action.profile==='knockdown';
  // Accepted action progress, not wall-clock idle breathing, owns every action blend.
  const hammerAction=action?.kind==='melee'&&action.profile==='hammer';
  const timedPrimary=action?.kind==='melee'&&['melee','cinder-pike','verge-cleaver','trephining-blade','fist','fistCharge','gourd'].includes(action.profile)&&Number.isFinite(action.poseMs),timedAction=action?.kind==='dodge'||timedPrimary;
  const idleMs=timedAction&&Number.isFinite(action.poseMs)?action.profile==='fistCharge'||action.profile==='gourd'&&action.gourdMove==='hold'?action.poseMs:action.poseMs+p*(Number(action.durationMs)||(timedPrimary?240:260)):input.nowMs;
  const chestOpening=action?.kind==='interact'&&action.profile==='chest-open';
  const shovelDigging=action?.kind==='interact'&&(action.profile==='shovel-dig'||action.profile==='iron-shovel-dig');
  const placingStone=action?.kind==='interact'&&action.profile==='stone-place';
  const locomotionLayer=action?.kind==='drink'||(action?.kind==='interact'&&(action.profile==='cache-pickup'||chestOpening||shovelDigging||placingStone));
  // The Carbine in hand (close-view.ts input.carbineHold): carried, charging or firing, only over the plain carry or its own
  // record. Its idle is held still too, so a charge starting from the carry does not jump the shoulders (CARBINE_HOLD).
  const carbineHeld=input.carbineHold===true&&!knocked&&(!action||!action.kind||action.kind==='ranged'&&action.profile==='emitter');
  // FALL_POSE: a real fall keeps the idle breathing under it, so neither its start nor its touchdown jumps the body to a frozen idle.
  const airFall=action?.kind==='jump'&&action.jumpAir?.falling===true&&action.jumpAir.flail!==false;
  const idleFrozen = input.reducedMotion || carbineHeld || action&&!timedAction&&!hammerAction&&!locomotionLayer&&!airFall, idleSec = idleFrozen ? 0 : idleMs / 1000;
  clipPose(asset, asset.clips.Idle, idleFrozen ? 0 : ((idleMs / 1000) % asset.clips.Idle.duration + asset.clips.Idle.duration) % asset.clips.Idle.duration, state.pose);
  state.standShare=speed<1.6?1-speed/1.6:0;if(state.standShare>0)standPose(asset,state,state.pose); // HERO_STAND: the idle stood up straight (the gait blend below fades it with the idle)
  if (speed > 0 && !knocked) { const walk = asset.clips.Walk || asset.clips.Idle, run = asset.clips.Run || walk; clipPose(asset, walk, phase * walk.duration, state.other); blend(state.pose, state.other, Math.min(1, speed / 1.6)); if (speed > 2.8) { loopPose(asset,run,phase,state.other,state.loop); blend(state.pose,state.other,smoothstep((speed-2.8)/1.2)); } }
  if(!knocked)alivePose(state.pose,idleSec,speed,input);
  const moonHeld=(input.heldProfile==='moonbeam'||input.heldProfile==='moonphase')&&!knocked&&(!action?.kind||action.kind==='melee');
  const bowHeld=(input.heldProfile==='greatbow'||input.heldProfile==='greatbow-drawn')&&!knocked&&action?.kind!=='death'&&action?.kind!=='dodge'; // the Greatbow: its own carry and draw (greatbowPose, after the gait)
  const hammerHeld=input.heldProfile==='sky-hammer'&&!knocked&&action?.kind!=='death'&&action?.kind!=='dodge'; // the Sky Crash's own carry, slam and raise (skyHammerPose)
  const whipAction=action?.kind==='melee'&&action.profile==='melee'&&input.heldProfile==='drivers-whip'&&!action.weaponArt&&!action.awakenedArt; // drivers-whip.ts: a lash's throw (whipLashPose)
  const primaryAction=action?.kind==='melee'&&!action.weaponArt&&['cinder-pike','verge-cleaver','trephining-blade','rampart-staff','charnel-censer'].includes(action.profile)?action.profile:null,heldPrimary=['cinder-pike','verge-cleaver','trephining-blade','rampart-staff','charnel-censer'].includes(input.heldProfile)?input.heldProfile:null,
    meleeMotion=action?.kind==='melee'?sampleMeleeActionPose(action.meleeAction??(action.profile==='fist'&&!action.awakenedArt&&[1,2,3].includes(action.fistStep)?FIST_DESCRIPTORS[FIST_MOVES[action.fistStep]]:null)/* a fist record with no contact descriptor: the chain's own timing */,p,action?.primaryStage?.step??action?.primaryMotion?.step??action?.primaryStep??action?.fistStep,action?.fistLead):null;
  let clip = null, weight = 0, time = 0, dx = 0, dz = 0, aerialCast = false;
  state.clip = speed > 2.8 ? 'Run' : speed > 0 ? 'Walk' : 'Idle'; state.clipTime = phase;
  const primaryStage=primaryAction?(primaryVisualStage(action)||(action.primaryMotion?{kind:'opaque'}:{kind:'legacy',step:1})):input.primaryCarryStage,
    carryProfile=primaryAction||heldPrimary,roles=cleaverHandRoles(input.handProfile??carryProfile,primaryStage);
  if(!moonHeld){state.moonT[0]=0;state.moonT[8]=0;state.moonCutPhase='';} // Moon Phase's handover and tail start afresh after anything else
  if(moonHeld)moonbeamPose(asset,state,state.pose,input.heldProfile,action,p,input.reducedMotion,speed,input.nowMs);
  else if(carryProfile==='verge-cleaver'&&input.cleaverFrame){
    choreographedCleaverPose(state,state.pose,input.cleaverFrame,input.reducedMotion);
    state.clipTime=p;
    state.primaryStep=primaryStage?.step||1;
  }
  else if(meleeMotion){
    if(meleeMotion.kind==='verge-cleaver')cleaverFourPose(state,state.pose,0,meleeMotion.actionVersion===1?{kind:'cleaver-four',step:meleeMotion.cutIndex}:input.primaryCarryStage?.kind==='cleaver-four'?input.primaryCarryStage:{kind:'cleaver-four',step:1});
    if(meleeMotion.kind==='iron-fists')fistChainPose(asset,state,state.pose,meleeMotion.move,p,meleeMotion.contact,meleeMotion.lead,action.fistChain===true,clamp(Number(action?.fistCharge)||0),0,input.reducedMotion); // the training chain (FIST_CHAIN_POSE)
    else{weightedMeleePose(asset,state,state.pose,meleeMotion,input.reducedMotion);
    if(meleeMotion.actionVersion!==2&&meleeMotion.actionVersion!==3)weightedMeleeLoad(state.pose,meleeMotion);}
  }
  else if(action?.kind==='melee'&&action.profile==='fistCharge')fistChargePose(asset,state,state.pose,Number(action.fistStep)||1,action.fistLead,p,input.reducedMotion); // a fist step held to charge
  else if(action?.kind==='melee'&&action.profile==='gourd')gourdBendPose(asset,state,state.pose,action.gourdMove,p,action.gourdLead,Number(action.gourdWard)||0,Number(action.gourdGather)||0,Number(action.gourdChurn)||0,Number(action.gourdSpin)||0,input.reducedMotion); // the Bender's Gourd's bending (GOURD_BEND_POSE)
  else if(carryProfile==='verge-cleaver'&&primaryStage?.kind==='opaque')state.primaryGripResidual=0;
  else if(carryProfile==='verge-cleaver'&&primaryStage?.kind==='cleaver-three')cleaverFourPose(state,state.pose,0,{kind:'cleaver-four',step:1});
  else if(carryProfile==='verge-cleaver'&&(!primaryStage||primaryStage.kind==='cleaver-four'))cleaverFourPose(state,state.pose,primaryAction?p:0,primaryStage);
  else if(hammerHeld)skyHammerPose(asset,state,state.pose,action?.kind==='melee'?(action.weaponArt==='impact-crater'?.34+.66*p:action.weaponArt?-1:p):-1,clamp(Number(input.artCharge)||0),input.reducedMotion); // sky-hammer.ts: carried over the shoulder, slammed, raised by Impact Crater's charge
  else if(whipAction)whipLashPose(asset,state,state.pose,[1,2,3].includes(action.primaryStep)?action.primaryStep:1,p,input.reducedMotion);
  else if(primaryAction==='rampart-staff'||(!primaryAction&&heldPrimary==='rampart-staff'))staffPose(state,state.pose,primaryAction?String(action.staffMode||''):'',Number(action?.staffAlong)||0,primaryAction?clamp(Number(action.staffCommit)||0):0,input.staffOverhead===true?'overhead':input.staffGuard===true); // the Rampart Staff: both hands on the staff, always (STAFF_POSES)
  else if((primaryAction==='charnel-censer'||heldPrimary==='charnel-censer')&&input.censerMode&&censerPose(state,state.pose,input.censerMode,Number(input.censerAlong)||0,Number(input.censerCommit)||0,Number(input.censerAngle)||0,input.reducedMotion===true)){} // the Charnel Censer: its own poses (CENSER_POSES), from charnel-censer-rig.ts censerMotion
  else if(primaryAction==='trephining-blade'&&Number.isFinite(action.bladeAngle))bladeCutPose(state,state.pose,action.bladeAngle,clamp(Number(action.bladeCommit)||0),clamp(Number(action.bladeAlong)||0),action.primaryStep);
  else if(primaryAction)primaryPose(state,state.pose,primaryAction,p,action.primaryStep);
  else if(heldPrimary)primaryPose(state,state.pose,heldPrimary,0);
  else state.primaryGripResidual=0;
  if(input.clampHead)clampHeadPose(state.pose,input.clampHead,clamp(Number(input.clampHeadT)||0),input.reducedMotion===true); // the Skull Clamp: the head does the work (skull-clamp.ts head); the arms keep the weapon
  let sweepPosed=false;
  if (action&&!meleeMotion&&!(action.kind==='melee'&&(AWAKENED_KICKS.has(action.awakenedArt)||action.profile==='fistCharge'||action.profile==='gourd'))) { // awakened-arts.ts: a kick is its own whole-body pose
    const kind = action.kind, profile = action.profile;
    if (kind === 'melee') { if (moonHeld || bowHeld || whipAction || hammerHeld || input.heldProfile === 'architects-compass') clip = null; /* the compass: its own key poses (compassPose) */ /* the whip's throw, the hammer's slam: their own poses above */ /* the whip's own throw above */ else if (profile === 'fist' || profile === 'fistCharge' || profile === 'unarmed') clip = asset.clips.Punch; else if (profile === 'melee' || profile === 'blade' || profile === 'sweep' || profile === 'mirage' || profile === 'orrery' || profile === 'orrery-tap' || profile === 'orrery-release') clip = asset.clips.Dagger_Attack; }
    else if (kind === 'hit'&&!knocked) clip = asset.clips.RecieveHit; else if (kind === 'death') clip = asset.clips.Death; else if (kind === 'interact'&&profile!=='cache-pickup'&&!chestOpening&&!shovelDigging&&!placingStone) clip = asset.clips.PickUp;
    weight = kind === 'death' ? 1 : Math.min(1, p / .08, (1 - p) / .12);
    if (kind === 'hit' && profile === 'hurt' && input.reducedMotion) weight *= .65;
    if(kind==='dodge') {
      const yaw=Number.isFinite(action.yaw)?action.yaw:input.yaw,mx=Number(action.moveX)||0,my=Number(action.moveY)||0,ml=hypot2(mx,my)||1,forward=(mx*Math.cos(yaw)+my*Math.sin(yaw))/ml,side=(-mx*Math.sin(yaw)+my*Math.cos(yaw))/ml;
      const envelope=p<.18?smoothstep(p/.18):p<.68?1:1-smoothstep((p-.68)/.32),drive=p<.34?smoothstep(p/.34):p<.68?1:1-smoothstep((p-.68)/.32),source=forward<-.35?.18-drive*.01:.08+drive*.10,forwardLean=forward<0?-forward*.5:forward;
      if(envelope>0){clipPose(asset,asset.clips.Roll,source,state.other);blend(state.pose,state.other,envelope);
        rotateX(state.pose,27,(.03+.22*forwardLean)*envelope);rotateX(state.pose,24,.14*forwardLean*envelope);rotateX(state.pose,4,-.08*forwardLean*envelope);rotateZ(state.pose,27,-.18*side*envelope);rotateZ(state.pose,24,-.14*side*envelope);rotateZ(state.pose,4,.08*side*envelope);}
      state.clip=Math.abs(side)>.55?(side>0?'derived-quickstep-right':'derived-quickstep-left'):(forward<0?'derived-quickstep-back':'derived-quickstep-forward');state.clipTime=p;weight=envelope;
    } else if(knocked) { state.clip='derived-knockdown';state.clipTime=p; }
    else if (clip) { time = kind === 'melee' ? (profile==='fist'?fistSourceTime(p,clip.duration):sourceTime(p, clip.duration)) : p * clip.duration;const fistProfile=kind==='melee'&&(profile==='fist'||profile==='fistCharge'),lead=action.fistLead==='left'?'left':'right',step=[1,2,3].includes(action.fistStep)?action.fistStep:1,strikeLead=step===2?(lead==='left'?'right':'left'):lead;if(fistProfile)fistPose(asset,state,time,strikeLead);else clipPose(asset,clip,time,state.other);
      if(fistProfile){if(profile==='fistCharge'){fistReadyPose(asset,state,state.pose,p,strikeLead);state.clip='derived-fist-charge';state.clipTime=p;clip=null;}else{const envelope=Math.min(1,p/.08,(1-p)/.16),carry=clamp(Number(action.fistCharge)||0)*(1-p);if(carry>0){fistReadyPose(asset,state,state.pose,carry,strikeLead);fistPose(asset,state,time,strikeLead);}fistLayer(state.other,step,lead,step===3?.9:.65);weight=envelope;state.clip=step===1?'derived-dash-punch':step===2?'derived-opposite-jab':'derived-rising-uppercut';state.clipTime=p;}}
      if (kind === 'dodge') { build(asset, state, state.other); const b = asset.meta.reference.bodyNode * 16; dx = -(state.global[b + 12] - state.rollX) * weight; dz = -(state.global[b + 14] - state.rollZ) * weight; }

      if(clip){if(!fistProfile||weight>0)blend(state.pose, state.other, weight);if(!fistProfile){state.clip = clip.name; state.clipTime = time;}}
      // The source RecieveHit is faint at Close View distance: add a sharp flinch (chest and head snap
      // back, guard arms rise) that peaks early and eases out. Same accepted clock, zero at both ends.
      if(clip&&kind==='hit'&&profile==='hurt'&&weight>0){const f=weight*(p<HURT_FLINCH.peak?smoothstep(p/HURT_FLINCH.peak):1-smoothstep((p-HURT_FLINCH.peak)/(1-HURT_FLINCH.peak)));const front=Number.isFinite(input.hurtFront)?clamp(input.hurtFront,-1,1):1,side=Number.isFinite(input.hurtSide)?clamp(input.hurtSide,-1,1):0;rotateX(state.pose,27,-HURT_FLINCH.chest*f*front);rotateX(state.pose,24,-HURT_FLINCH.upper*f*front);rotateX(state.pose,4,-HURT_FLINCH.head*f*front);rotateZ(state.pose,27,HURT_FLINCH.lateral*f*side);rotateY(state.pose,24,-HURT_FLINCH.twist*f*side);rotateZ(state.pose,24,HURT_FLINCH.twist*f*(1-Math.abs(side)));rotateX(state.pose,12,-HURT_FLINCH.guard*f);rotateX(state.pose,22,-HURT_FLINCH.guard*f);rotateX(state.pose,11,-HURT_FLINCH.elbow*f);rotateX(state.pose,21,-HURT_FLINCH.elbow*f);}
    } else if (kind === 'melee' && profile === 'hammer') {
      hammerPose(asset,state,state.pose,p);
    } else if (kind === 'melee' && profile === 'great-sweep') {
      greatSweepPose(state,state.pose,greatSweepActionSample(action,p,state.sweepSample),input.reducedMotion);sweepPosed=true;state.sweepSpin=state.sweepSample.spin;
      state.clip='derived-great-sweep';state.clipTime=p;
    } else if(shovelDigging) {
      const dig=sampleShovelDigPose(p,input.reducedMotion,state);
      if(dig.weight>0){rotateX(state.pose,22,-1.08*dig.down+.34*dig.lever);rotateX(state.pose,21,-.48*dig.down-.30*dig.lever);rotateX(state.pose,18,.18*dig.down-.28*dig.lever);rotateX(state.pose,12,-.42*dig.down-.24*dig.lever);rotateX(state.pose,11,.22*dig.down);rotateX(state.pose,4,.34*dig.down-.16*dig.lever);}
      state.clip=profile==='iron-shovel-dig'?'derived-iron-shovel-dig':'derived-shovel-dig';state.clipTime=p;
    } else if(placingStone) {
      const place=stonePlaceWeight(p,input.reducedMotion);
      if(place>0){if(heldPrimary!=='cinder-pike'){const freeLeft=roles.free==='leftSocket';rotateX(state.pose,freeLeft?12:22,-.88*place);rotateX(state.pose,freeLeft?11:21,.40*place);rotateX(state.pose,freeLeft?7:18,.24*place);}rotateX(state.pose,4,.28*place);rotateX(state.pose,27,.09*place);}
      state.clip='derived-stone-place';state.clipTime=p;
    } else if(kind==='interact'&&(profile==='cache-pickup'||chestOpening)) {
      const reach=chestOpening?chestOpenWeight(p,input.reducedMotion):cacheReachWeight(p,input.reducedMotion);
      const lift=chestOpening?smoothstep(clamp((p-.32)/.25)):0;
      if(reach>0){
        // Leave the gait and occupied hand alone. A two-handed carry gets a brief head cue.
        if(heldPrimary!=='cinder-pike'){
          const freeLeft=roles.free==='leftSocket';
          rotateX(state.pose,freeLeft?12:22,-(chestOpening ? .49+.64*lift : .64)*reach);
          rotateX(state.pose,freeLeft?11:21,(chestOpening ? .18+.44*lift : .29)*reach);
          rotateX(state.pose,freeLeft?7:18,(chestOpening ? -.22+.48*lift : .16)*reach);
        }
        rotateX(state.pose,4,(chestOpening ? .28-.12*lift : .21)*reach);
        // A real crouch and reach (Tim, 2026-11-11): knees bend with the soles planted, the waist
        // folds, and the free hand goes down to the floor; a chest only needs half the depth.
        const c=reach*(chestOpening?.5*(1-.5*lift):1);plantedCrouch(asset,state,state.pose,c,(chestOpening?PICKUP_POSE.chestDrop:PICKUP_POSE.drop));
        rotateX(state.pose,27,PICKUP_POSE.bend*c);rotateX(state.pose,24,PICKUP_POSE.upper*c);
        if(heldPrimary!=='cinder-pike'&&!chestOpening)rotateX(state.pose,roles.free==='leftSocket'?12:22,-PICKUP_POSE.reach*c);
      }
      state.clip=chestOpening?'derived-chest-open':'derived-cache-pickup';state.clipTime=p;
    } else if(kind==='drink') {
      const drink=sampleDrinkPose(p,input.reducedMotion,state),freeLeft=roles.free==='leftSocket',t=state.primaryTarget;
      if(drink.weight>0){state.other.set(state.pose);build(asset,state,state.other);const shoulder=(freeLeft?12:22)*16;
        t[0]=state.global[shoulder+12]+(freeLeft?.10:-.10);t[1]=state.global[shoulder+13]+.38*drink.arm;t[2]=state.global[shoulder+14]+.20*drink.arm;
        solveArm(state,state.other,freeLeft,t,freeLeft?-.12:.12,-.72*drink.arm);
        rotateX(state.other,24,.08*drink.head);rotateX(state.other,4,-.12*drink.head-DRINK_LIFE.tilt*drink.sip);rotateX(state.other,27,-DRINK_LIFE.arch*drink.sip);rotateZ(state.other,freeLeft?13:23,(freeLeft?-1:1)*DRINK_LIFE.shoulder*drink.sip);blend(state.pose,state.other,drink.weight);}
      state.clip='derived-drink';state.clipTime=p;
    } else if (kind === 'ranged' || kind === 'cast' || kind === 'jump') {
      // Explicit derivative pose layers: this source contains no ranged/cast/jump clips.
      const pulse = Math.sin(p * Math.PI) * weight;
      if (kind === 'ranged' && ['rift-bombard','blunderbuss','lumen-spindle'].includes(profile)) toolPose(state,state.pose,profile,p,weight,action);
      // The simple shooting tools (Spark Coil, Needle Caster: profile 'emitter') aim forward from a
      // braced chest-height hold like the named tools, rather than pointing at the ceiling.
      else if (kind === 'ranged' && profile === 'emitter' && carbineHeld) state.clip='derived-carbine-shoulder'; // the Carbine: shouldered below, not raised
      else if (kind === 'ranged' && profile === 'emitter' && (action.nunchaku === 1 || action.nunchaku === -1)) nunchakuStrikePose(asset,state,state.pose,action.nunchaku,p,action.durationMs,action.nunchakuContact,input.reducedMotion); // tool-nunchaku.ts: the stick's strike, forehand or backhand
      else if (kind === 'ranged' && profile === 'emitter' && input.injectorHold === true) injectorPose(state,state.pose,p,weight,action.injectorLoad===true,input.reducedMotion); // the Injector: aimed at eye level, a recoil kick, the ampoule loaded every second shot (INJECTOR_POSE)
      else if (kind === 'ranged' && profile === 'emitter') { toolPose(state,state.pose,profile,p,weight,action); state.clip='derived-ranged'; }
      else if (kind === 'ranged') { const A=heldArm(profile); rotateX(state.pose, A.shoulder, -.8 * weight); rotateX(state.pose, A.elbow, -.4 * weight - .15 * pulse); }
      else if (kind === 'cast') {
        // Orrery tools and pre-descriptor saves retain their established cast layer.
        // Unknown future spell profiles remain neutral until they have a recipe.
        if(profile==='cast'||profile==='orrery-tap'||profile==='orrery-release'){rotateX(state.pose,12,-.65*pulse);rotateX(state.pose,22,-.8*pulse);}
        else if(profile==='traversal-brace')aerialCast=true; // Aerial Step: its own whole-body cast (aerialCastLayer, below)
        else castBlend(state,profile,p,roles.free==='leftSocket',input.reducedMotion);
      }
      // Stegosaur's Grip: holding a wall, both arms reach up onto it and the body leans in; held still (Reduced Motion alike).
      else if (profile === 'cling') { const A = CLING_POSE; for (const [shoulder, elbow] of CLING_ARMS) { rotateX(state.pose, shoulder, -A.reach * weight); rotateX(state.pose, elbow, -A.elbow * weight); } rotateX(state.pose, 27, A.lean * weight); rotateX(state.pose, 4, -A.look * weight); state.clip = 'derived-cling'; state.clipTime = .5; }
      else { // Legacy jumps keep their brace; reviewed ordinary-air records add connected legs.
        rotateX(state.pose, 12, -.25 * pulse); rotateX(state.pose, 22, -.25 * pulse);
        ordinaryAirPose(asset,state,state.pose,action.jumpAir,input.reducedMotion,input.heldProfile==='cinder-pike',input.nowMs);
      }
      if(state.clip!=='derived-ordinary-jump'&&state.clip!=='derived-cling'&&state.clip!=='derived-injector'&&!(kind==='ranged'&&['rift-bombard','blunderbuss','lumen-spindle'].includes(profile)))state.clip = kind==='ranged'?'derived-ranged':kind==='cast'?'derived-cast':'derived-jump';
    }
  }
  fallRelease(asset,state,action?.kind||'',action?.profile,input.nowMs,input.heldProfile==='cinder-pike');
  const swimming=!action&&!knocked&&input.swim?swimPose(asset,state,state.pose,input.swim,input.reducedMotion):false; // CLOSE_VIEW_WATER: treading or the crawl
  const seated=!swimming&&!knocked&&action?.kind!=='death'&&Number(input.seat)>0&&seatPose(asset,state,state.pose,clamp(Number(input.seat)),input.seatTuck===true,Math.max(0,Number(input.seatWide)||0),input.seatCross===true,Number(input.seatLean)||0); // the Strider Rig: seated (HERO_SEAT), the upper body left to the action
  // The Great Sweep stays drawn between uses (input.heldTool): the carry rides over walking, running,
  // dodging, jumping and flinching. A knockdown or defeat keeps the hand where the body throws it.
  if(action?.kind==='melee'&&action.weaponArt)weaponArtPose(state,state.pose,action.weaponArt,p,input.reducedMotion);
  else if(!action&&input.artCharge>0&&input.heldProfile!=='sky-hammer')weaponArtChargePose(state,state.pose,clamp(input.artCharge),input.reducedMotion);
  if(action?.kind==='melee'&&typeof action.awakenedArt==='string')awakenedArtPose(asset,state,state.pose,action.awakenedArt,p,input.reducedMotion,action.meleeAction?.contactMs>0&&action.meleeAction.durationMs>0?action.meleeAction.contactMs/action.meleeAction.durationMs:FIST_DESCRIPTORS.dash.contactMs/FIST_DESCRIPTORS.dash.durationMs,action.fistChain===true,action.cycloneWindup,action.cycloneRecover,action.cycloneEnter);
  if(!sweepPosed&&input.heldTool==='great-sweep'&&!knocked&&action?.kind!=='death')greatSweepPose(state,state.pose,null,input.reducedMotion);
  if(input.shieldThrow&&input.shieldThrow.weight>0&&!knocked&&action?.kind!=='death'&&action?.kind!=='dodge')shieldThrowPose(state,state.pose,input.shieldThrow,input.reducedMotion); // the Storm Winder's throw (SHIELD_THROW_POSE), over the gait and the tool record
  if(input.cloudDance&&(input.cloudDance.weight>0||input.cloudDance.antic>0||input.cloudDance.land>0)&&!knocked&&action?.kind!=='death'&&action?.kind!=='dodge'&&action?.kind!=='hit')cloudDancePose(state,state.pose,input.cloudDance,input.reducedMotion); // the Cloudfront's dance (CLOUD_DANCE_POSE): yields to a flinch, a dodge, a knockdown and defeat
  if(input.heldProfile==='architects-compass'&&input.compassMove&&!knocked&&action?.kind!=='death'&&action?.kind!=='dodge'&&action?.kind!=='hit')compassPose(state,state.pose,input.compassMove,input.compassU,input.compassCharge,input.reducedMotion); // the Architect's Compass's key poses (COMPASS_LOOK.moves)
  if(bowHeld)greatbowPose(state,state.pose,input.greatbowRaise,input.greatbowDraw,input.greatbowSnap,input.reducedMotion); // the Greatbow carried low, raised on the aim and drawn (GREATBOW_LOOK.arms)
  if(carbineHeld)carbineHoldPose(state,state.pose,input.carbineRecoil); // the Carbine shouldered (CARBINE_HOLD), over the gait and any carbine record
  if(input.heldTool==='orrery'&&!knocked&&action?.kind!=='death'&&action?.kind!=='cast')orreryPalmPose(state,state.pose); // the Orrery floats over the open right palm
  if(!action&&Number.isFinite(input.landing))landingAbsorbPose(asset,state,state.pose,clamp(Number(input.landing)),input.reducedMotion);
  if(!action&&input.fireClone)fireClonePose(asset,state,state.pose,input.fireClone); // Fire Lord's flame clones (FIRE_CLONE_POSE)
  if(!knocked&&action?.kind!=='death')aerialCastLayer(state,state.pose,aerialCast,p,input.nowMs,input.reducedMotion,0); else state.aerialW=0; // AERIAL_CAST_POSE (eases out when cut short); AERIAL_HANDS_FREE: the weapon is put away for it, so both arms sweep whatever is carried
  // Shadow Boxing charge (close-view-shadow-forms.ts): a forward lean over whatever the swing is doing, head up on the
  // foe, the free arm swept back. Presentation weight only; zero leaves the pose untouched.
  {const w=clamp(Number(input.charge)||0);if(w>0){const L=CLOSE_VIEW_SHADOW_FORMS.dash.lean*w*(input.reducedMotion?.5:1);rotateX(state.pose,27,L);rotateX(state.pose,24,.45*L);rotateX(state.pose,4,-.7*L);if(heldPrimary!=='cinder-pike')rotateX(state.pose,roles.free==='leftSocket'?12:22,1.1*L);if(!action)plantedCrouch(asset,state,state.pose,CLOSE_VIEW_SHADOW_FORMS.dash.crouch*w,CLOSE_VIEW_SHADOW_FORMS.dash.drop);}} // 2026-11-14: low in the charge (not over a swing's own legs)
  // The Verge Cleaver's Lava Slash rush (2026-11-14; input.rushGrip, the rush's charge weight): over that lean, the blade carried
  // low and trailing, the weapon shoulder swung back and its elbow eased (close-view-shadow-forms.ts CLOSE_VIEW_SHADOW_FORMS.rush).
  {const k=clamp(Number(input.rushGrip)||0)*(input.reducedMotion?.5:1);if(k>0){const R=CLOSE_VIEW_SHADOW_FORMS.rush,right=roles.free==='leftSocket';rotateX(state.pose,right?22:12,R.grip*k);rotateX(state.pose,right?21:11,-R.elbow*k);}}
  build(asset,state,state.pose);if(action?.kind==='dodge'){const b=asset.meta.reference.bodyNode*16;dx=-(state.global[b+12]-state.rollX)*weight;dz=-(state.global[b+14]-state.rollZ)*weight;} if((input.bodyShade===HERO_GAUNT.shade||input.bodyShade===HERO_GAUNT.bare)&&input.powerSuit!==true&&input.wayfarerKit===true){const fit=state.fit;state.fit=gauntFit(asset,state);try{deform(asset,state);}finally{state.fit=fit;}}else if(input.bodyType==='toned'&&input.powerSuit!==true&&input.wayfarerKit===true){const fit=state.fit;state.fit=bodyFit(asset,state,HERO_BUFF,BUFF);try{deform(asset,state);}finally{state.fit=fit;}} /* the buff body (HERO_BUFF) */else deform(asset, state); /* the Ascetic's Headdress: the gaunt body (gauntFit) */ state.rollCompX = dx; state.rollCompZ = dz;
  // a swimmer is drawn about the idle hips (its root turned under it), and from the hips down, so liftZ is the hips' depth under the water
  let floor=state.minY;if(seated)floor=state.global[33*16+13];/* seated: the hips on the saddle (input.liftZ is the saddle's height) */if(swimming){const b=33*16;dx=state.restHip[0]-state.global[b+12];dz=state.restHip[2]-state.global[b+14];floor=state.global[b+13];}state.drawFloor=floor;
  const scale = input.height / state.referenceHeight, yaw = (action && Number.isFinite(action.yaw) ? action.yaw : input.yaw) + state.sweepSpin, cy = Math.cos(yaw), sy = Math.sin(yaw), v = state.vertices, dst = out.positionsNormals;
  // the female Wayfarer's braid (HERO_BRAID): always stepped (so it hangs where it would whatever is worn); not written under a hood,
  // which hides it (HERO_HOODED_KITS: the draw stops short of its triangles, below)
  const hooded=!!asset.braid&&input.wayfarerKit===true&&input.powerSuit!==true&&typeof input.bodyKit==='string'&&HERO_HOODED_KITS.has(input.bodyKit);
  if (asset.braid && state.braid) { braidStep(asset, state, input, yaw, scale); if (!hooded) writeBraid(asset, state); }
  // Source +Z faces forward, source Y is up. The cyclic permutation preserves handedness.
  placeVertices(v, dst, input.x, input.y, input.groundZ + input.liftZ, dx, dz, floor, cy, sy, scale);
  socket(out.leftSocket, state.global, asset.meta.sockets.left.node * 16, scale, cy, sy, input, dx, dz, floor); socket(out.rightSocket, state.global, asset.meta.sockets.right.node * 16, scale, cy, sy, input, dx, dz, floor);
  out.packReady = !!out.packSocket && packSocket(out.packSocket, asset, state, input, scale, cy, sy, dx, dz, input.powerSuit === true); // the Relic Hunter's perch on the pack (relic-spider-view.ts)
  if(input.powerSuit===true){if(!samplePowerSuitArmor(asset,state,input,out,scale,cy,sy,dx,dz,knocked,p))return false;out.powerSuit=true;}
  // The kit is opt-in per caller: the standard Wayfarer kit, or on the suit its helmet and pack
  // (never the standard kit over the suit armor). A bad piece only drops the kit.
  // A body skin (input.bodyKit, HERO_BODY_KITS) draws its own kit in place of the standard one, by the same loop.
  const bodyKit=!out.powerSuit&&typeof input.bodyKit==='string'&&input.bodyKit&&Object.hasOwn(HERO_BODY_KITS,input.bodyKit)?input.bodyKit:'';
  if(input.wayfarerKit===true&&out.kitPositionsNormals?.length===KIT_BUFFER_TRIANGLES*18){const suitPack=out.powerSuit&&(HEAD_PIECE_HEADS.has(input.headKit)||isBossHelmetKit(input.headKit)),set=out.powerSuit?(suitPack?CLOSE_VIEW_SUIT_PACK_KIT:CLOSE_VIEW_SUIT_KIT):bodyKit?HERO_BODY_KITS[bodyKit]:CLOSE_VIEW_WAYFARER_KIT,count=sampleSkinnedOverlay(set,asset,state,input,out.kitPositionsNormals,scale,cy,sy,dx,dz,knocked,p);if(count>0){out.kitVertexCount=count;out.kitSet=out.powerSuit?(suitPack?'suitPack':'suit'):bodyKit||'standard';}}
  // The head overlay after the kit (suit-looks.ts frameHeadLook decides which): the Skull Clamp's head (skull-clamp-model.ts), never
  // on the suit (its helmet wins); the crystal mask (crystal-mask-model.ts), on foot or in the suit's helmet's place; or the suit's
  // helmet itself, on the gaunt body the Headdress makes in the suit; or a boss helmet's frame (boss-helmet-kits.ts), on foot. The Clamp's eye plates' centre is kept as where its beams
  // start (close-view.ts clampOverlay).
  out.headVertexCount=0;out.headKit='';out.clampEyeReady=false;
  if((HEAD_PIECE_HEADS.has(input.headKit)||input.headKit==='helmet'&&!out.powerSuit||isBossHelmetKit(input.headKit))&&out.headPositionsNormals?.length===HEAD_OVERLAY_TRIANGLES*18){const H=CLOSE_VIEW_HEAD_KITS[input.headKit]||BOSS_HELMET_HEAD_KITS[input.headKit],count=sampleSkinnedOverlay(H,asset,state,input,out.headPositionsNormals,scale,cy,sy,dx,dz,knocked,p);if(count>0){out.headVertexCount=count;out.headKit=input.headKit;}}
  else if(input.headKit==='clamp'&&!out.powerSuit&&out.headPositionsNormals?.length===HEAD_OVERLAY_TRIANGLES*18){const count=sampleSkinnedOverlay(CLOSE_VIEW_CLAMP_HEAD,asset,state,input,out.headPositionsNormals,scale,cy,sy,dx,dz,knocked,p);
    if(count===CLAMP_HEAD_TRIANGLES*3){out.headVertexCount=count;out.headKit='clamp';const n=CLOSE_VIEW_CLAMP_HEAD[CLAMP_EYE_PART].vertices.length,o=(count-n)*6,E=out.clampEye,H=out.headPositionsNormals;E[0]=E[1]=E[2]=0;for(let i=0;i<n;i++){E[0]+=H[o+i*6]/n;E[1]+=H[o+i*6+1]/n;E[2]+=H[o+i*6+2]/n;}
    let g0=0;for(let k=0;k<CLAMP_GLASS_PART;k++)g0+=CLOSE_VIEW_CLAMP_HEAD[k].vertices.length;const gn=CLOSE_VIEW_CLAMP_HEAD[CLAMP_GLASS_PART].vertices.length,G=out.clampGlass;G[0]=G[1]=G[2]=0;for(let i=0;i<gn;i++){G[0]+=H[(g0+i)*6]/gn;G[1]+=H[(g0+i)*6+1]/gn;G[2]+=H[(g0+i)*6+2]/gn;}out.clampEyeReady=true;}} // the glass's centre: its glow (close-view.ts clampOverlay)
  {const T=input.skinTone,o=out.skinTone;for(let k=0;k<4;k++)o[k]=T&&Number.isFinite(T[k])?T[k]:0;} // her skin tone (cosmetics.ts SKIN_TONES), copied: the shader reads the frame
  out.bodyShade=out.powerSuit?0:Number(input.bodyShade)>0?Number(input.bodyShade)|0:0; // the hero shader's body look (close-view-hero-gl.ts u_body)
  out.indexCount=hooded?asset.indexCount-asset.braid.triangles*3:asset.indexCount; // her braid tucked under the hood
  if(knocked&&p>0)applyKnockdown(out,input,cy,sy,p,state.downClearance*scale);
  out.alpha = clamp(Number.isFinite(input.alpha) ? input.alpha : 1); out.hitFlash = clamp(Number(input.hitFlash) || 0); for (let k = 0; k < 3; k++) out.tint[k] = Number.isFinite(input.tint?.[k]) ? input.tint[k] : 1;
  out.ready = true; return true;
}
