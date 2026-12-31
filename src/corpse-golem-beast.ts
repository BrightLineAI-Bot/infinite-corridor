// The Flesh Giant in Close View: a skinned beast body on the shared beast rig (close-view-beast-rig.ts; drawn by close-view-beast-gl.ts),
// posed every frame from the same golemPose as the Standard View (corpse-golem-view.ts), so the two views agree. close-view.ts admits
// him as a companion body beside the hatchling (admitGiant): he never takes a world beast's slot (BEAST_SLOT.maxBeasts), so a world beast
// and the Giant stand on screen together, each within the beast budget per body (BEAST_SLOT.triangles: 5000 / 3000 / 1200).
//
// THE BODY (original): a heavyweight butcher-brute of stitched flesh. One continuous hide lofted from the hips through a heavy gut, a
// deep barrel chest and thick shoulders to a short neck, blended across the pelvis, spine and chest bones so it bends as one; a hunch of
// sallow hide over the back with a broken bone jutting from it; the head sunk forward between the shoulders under a heavy brow, a
// hanging jaw, ember eyes (emissive channel 1); the gut torn open on one side over a glistening organ, a loop of entrails hanging out
// on its own bone. FOUR ARMS, each a smooth loft over a shoulder, elbow and wrist: the lower (work) pair from the flanks, the upper
// (personal) pair from the shoulders at `CORPSE_GOLEM.view.upper` of their size; massive forearms, meaty hands. Mismatched skins
// (rose-grey, sallow, bruised), mottled along the hide; crude seams. WRAITH FORM: a smooth cape of grave smoke (three bones, two-sided)
// with an ember-lit hem (channel 3) and smoke puffs on it; a great axe and a cleaver of dark wraith steel in the lower hands, their edges
// ember-orange (channel 2). Wraith parts are scaled away outside the form. Meshes are built once per tier; a frame writes only the bones.
import { CORPSE_GOLEM as G0 } from './corpse-golem.ts';
import { golemPose } from './corpse-golem-view.ts';
import { defineSkeleton, createPose, resetPose, setEuler, setOffset, resolveBone, writeSkin, meshBuilder, clamp01, TIER_DETAIL } from './close-view-beast-rig.ts';

const L = G0.look, hex = (s) => parseInt(String(s).slice(1), 16), UP = G0.view.upper;
const COL = Object.freeze({ skinA: hex(L.skinA), skinB: hex(L.skinB), skinC: hex(L.skinC), lit: hex(L.skinLit), meat: hex(L.meat), meatDark: hex(L.meatDark), organ: hex(L.organ), gut: hex(L.gut), stitch: hex(L.stitch), bone: hex(L.bone), boneShade: hex(L.boneShade),
  ember: hex(L.emberHot), steel: hex(L.steel), steelEdge: hex(L.steelEdge), smoke: hex(L.smoke), smokeLit: hex(L.smokeLit), wraith: hex(L.wraith), edge: hex(L.wraithEdge) });
export const GIANT_CV = Object.freeze({
  scale: 1.22, // his size in Close View (his hunched height about 1.75 of hers: she stands about 1.38 tall)
  dy: .37, // actors stand at y + .82 in Close View; the rules' centre is y + .45
  emit: Object.freeze({ eyes: 1, edge: 2, hem: 3, smoke: 4 }),
  turn: 8, // his yaw eases toward his facing at this rate (rad/s)
});
// The skeleton: [f, r, u] bind offsets (tiles before his scale), parents first. +r is his right; arm 0/1 his left (upper, lower), 2/3 his right.
const BONES = [
  ['root', null, [0, 0, 0]], ['pelvis', 'root', [0, 0, .72]], ['gut', 'pelvis', [.16, 0, .08]], ['guts', 'gut', [.34, -.14, -.02]], ['spine', 'pelvis', [0, 0, .42]], ['chest', 'spine', [.02, 0, .4]],
  ['neck', 'chest', [.16, 0, .22]], ['head', 'neck', [.06, 0, .07]], ['jaw', 'head', [.08, 0, -.06]],
  ['uaL', 'chest', [.02, -.6, .12]], ['faL', 'uaL', [0, 0, -.44 * UP]], ['hdL', 'faL', [0, 0, -.42 * UP]],
  ['laL', 'spine', [.06, -.56, .1]], ['lfL', 'laL', [0, 0, -.46]], ['lhL', 'lfL', [0, 0, -.44]], ['axL', 'lhL', [0, 0, -.04]],
  ['uaR', 'chest', [.02, .6, .12]], ['faR', 'uaR', [0, 0, -.44 * UP]], ['hdR', 'faR', [0, 0, -.42 * UP]],
  ['laR', 'spine', [.06, .56, .1]], ['lfR', 'laR', [0, 0, -.46]], ['lhR', 'lfR', [0, 0, -.44]], ['clR', 'lhR', [0, 0, -.04]],
  ['thL', 'pelvis', [0, -.26, -.04]], ['snL', 'thL', [0, 0, -.36]], ['ftL', 'snL', [0, 0, -.32]],
  ['thR', 'pelvis', [0, .26, -.04]], ['snR', 'thR', [0, 0, -.36]], ['ftR', 'snR', [0, 0, -.32]],
  ['cape0', 'chest', [-.38, 0, .16]], ['cape1', 'cape0', [-.05, 0, -.4]], ['cape2', 'cape1', [-.04, 0, -.4]],
];
export const GIANT_SKELETON = defineSkeleton(BONES.map(([name, parent, at]) => ({ name, parent, at })));
const BI = GIANT_SKELETON.index, W = GIANT_SKELETON.bindWorld;
const bw = (n) => [W[BI[n] * 3], W[BI[n] * 3 + 1], W[BI[n] * 3 + 2]];
const add = (a, f, r, u) => [a[0] + f, a[1] + r, a[2] + u];
// A mottle along a hide: a fixed hash of section and ring position picks a skin; the back (ring angles behind) runs sallow.
const mottle = (seed, back = COL.lit) => (i, k, st) => { const h = Math.abs(Math.sin(Math.floor(i / 2) * 12.9898 + Math.floor(k / 3) * 78.233 + seed * 3.7)) * 43758.5453 % 1; return st < -.6 ? back : h < .08 ? COL.skinC : COL.skinA; }; // broad zones, not noise: a sallow back, a few sewn patches

// ---------------------------------------------------------------- the mesh (built once per tier)
function arm(mb, ua, fa, hd, k, seed, lower, tier) {
  const s = bw(ua), e = bw(fa), w = bw(hd), d = TIER_DETAIL[tier] ?? 1;
  // upper arm and forearm as one smooth hide: a butcher's arm, the forearm the heavier, then a meaty hand
  mb.color(lower ? COL.skinA : COL.skinB).loft({ seg: 10, minSeg: 7, tone: mottle(seed), sections: [
    { at: add(s, 0, 0, .1 * k), rx: .14 * k, rz: .14 * k, bones: [ua] }, { at: add(s, 0, 0, -.04), rx: .19 * k, rz: .18 * k, bones: [ua] },
    { at: [(s[0] + e[0]) / 2, (s[1] + e[1]) / 2, (s[2] + e[2]) / 2], rx: .15 * k, rz: .15 * k, bones: [ua] }, { at: e, rx: .14 * k, rz: .14 * k, bones: [ua, fa, .5] },
    { at: add(e, 0, 0, -.12 * k), rx: .2 * k, rz: .19 * k, bones: [fa] }, { at: add(w, 0, 0, .14 * k), rx: .16 * k, rz: .15 * k, bones: [fa] }, { at: add(w, 0, 0, .02), rx: .13 * k, rz: .12 * k, bones: [fa, hd, .5] } ] });
  mb.bone(hd).color(COL.skinA).ellipsoid({ at: [.02, 0, -.08 * k], radius: [.17 * k, .15 * k, .16 * k], rings: d >= 1 ? 4 : 3, seg: 7, minSeg: 5 }); // a meaty hand
  mb.color(COL.boneShade).ellipsoid({ at: [.12 * k, 0, -.1 * k], radius: [.05 * k, .12 * k, .05 * k], rings: 2, seg: 4, minSeg: 4 }); // the knuckle bones burst through
  if (d >= .7) mb.bone(fa).color(COL.stitch).box({ at: [.15 * k, 0, -.04], size: [.012, .02, .12 * k], bevel: 0 }); // a seam up the forearm
}
function buildMesh(tier) {
  const mb = meshBuilder(GIANT_SKELETON, TIER_DETAIL[tier] ?? 1), d = TIER_DETAIL[tier] ?? 1, E = GIANT_CV.emit, full = d >= 1;
  // the trunk: one hide from the hips through the gut, the chest and the shoulders to the neck (f: forward, so the gut bulges ahead)
  mb.color(COL.skinA).loft({ seg: 18, minSeg: 12, tone: mottle(1.7), sections: [
    { at: [.02, 0, .52], rx: 0, rz: 0, bones: ['pelvis'] }, { at: [.04, 0, .58], rx: .32, rz: .28, bones: ['pelvis'] },
    { at: [.14, 0, .8], rx: .5, rz: .46, bones: ['pelvis', 'gut', .6] }, { at: [.2, 0, 1.0], rx: .5, rz: .52, bones: ['gut', 'spine', .4] },
    { at: [.1, 0, 1.22], rx: .6, rz: .48, bones: ['spine', 'chest', .4] }, { at: [.04, 0, 1.44], rx: .74, rz: .46, bones: ['chest'] },
    { at: [-.02, 0, 1.6], rx: .68, rz: .42, bones: ['chest'] }, { at: [.02, 0, 1.72], rx: .34, rz: .3, bones: ['chest', 'neck', .5] },
    { at: [.12, 0, 1.82], rx: .2, rz: .18, bones: ['neck'] }, { at: [.14, 0, 1.86], rx: 0, rz: 0, bones: ['neck'] } ] });
  mb.bone('chest').color(COL.skinA).ellipsoid({ at: [-.2, -.08, .06], radius: [.24, .4, .24], rings: 4, seg: 8, minSeg: 6 }); // the sallow hunch over the back, sewn on off-centre
  if (d >= .7) for (let i = 0; i < 4; i++) mb.color(COL.boneShade).ellipsoid({ at: [-.36 + i * .015, .1, .2 - i * .2], radius: [.05, .05, .04], rings: 2, seg: 4, minSeg: 4 }); // the knobs of a spine down his back
  if (d >= .7) { mb.color(COL.meat).box({ at: [-.43, -.1, -.1], F: [-1, 0, 0], U: [0, .3, 1], size: [.012, .02, .32], bevel: 0 }); for (let i = 0; i < 4; i++) mb.color(COL.stitch).box({ at: [-.44, -.1 + (i - 1.5) * .02, -.34 + i * .14], size: [.01, .06, .01], bevel: 0 }); } // a raw seam down the back where the hide is sewn on
  for (const sd of [-1, 1]) mb.color(sd < 0 ? COL.skinC : COL.skinA).ellipsoid({ at: [.0, sd * .5, .14], radius: [.24, .22, .2], rings: 3, seg: 7, minSeg: 5 }); // thick shoulders
  mb.color(COL.bone).box({ at: [-.34, .22, .26], F: [-.5, .2, .84], U: [.84, 0, .5], size: [.03, .03, .1], bevel: 0 }); // a broken bone jutting from the hunch
  if (d >= .7) { mb.color(COL.stitch).box({ at: [.42, 0, -.1], size: [.012, .02, .26], bevel: 0 }); for (let i = 0; i < 4; i++) mb.box({ at: [.43, 0, -.3 + i * .12], size: [.01, .06, .01], bevel: 0 }); } // the seam down the breastbone
  // the gut: torn open on one side over a glistening organ; entrails on their own bone
  mb.bone('gut').color(COL.meatDark).ellipsoid({ at: [.36, -.16, .04], radius: [.08, .14, .11], rings: 3, seg: 6, minSeg: 5 });
  mb.color(COL.organ).ellipsoid({ at: [.42, -.16, .04], radius: [.06, .08, .06], rings: 3, seg: 6, minSeg: 4 });
  mb.color(COL.skinC).ellipsoid({ at: [.36, .2, .02], radius: [.08, .14, .12], rings: 2, seg: 6, minSeg: 4 }); // a bruised patch sewn on
  { const g = bw('guts'); mb.color(COL.gut).loft({ seg: 5, minSeg: 4, sections: [{ at: g, rx: .035, bones: ['guts'] }, { at: add(g, .06, .03, -.14), rx: .04, bones: ['guts'] }, { at: add(g, -.02, .05, -.27), rx: .04, bones: ['guts'] }, { at: add(g, -.08, .02, -.16), rx: .035, bones: ['guts'] }, { at: add(g, -.05, 0, -.06), rx: 0, bones: ['guts'] }] }); }
  // the head: sunk forward, a heavy brow, a hanging jaw, ember eyes deep under it
  mb.bone('head').color(COL.skinB).ellipsoid({ at: [0, 0, 0], radius: [.17, .16, .15], rings: 4, seg: 8, minSeg: 6 });
  mb.color(COL.skinB).box({ at: [.12, 0, .06], size: [.05, .15, .035], bevel: 0 });
  for (const sd of [-1, 1]) mb.color(COL.ember, E.eyes).ellipsoid({ at: [.15, sd * .06, .0], radius: [.02, .03, .02], rings: 2, seg: 4, minSeg: 4 });
  mb.bone('jaw').color(COL.meatDark).box({ at: [.04, 0, -.03], size: [.07, .1, .025], bevel: 0 }); mb.color(COL.boneShade).box({ at: [.09, 0, -.005], size: [.012, .08, .012], bevel: 0 });
  // four arms
  arm(mb, 'uaL', 'faL', 'hdL', UP, 3.1, false, tier); arm(mb, 'uaR', 'faR', 'hdR', UP, 4.3, false, tier); arm(mb, 'laL', 'lfL', 'lhL', 1, 5.9, true, tier); arm(mb, 'laR', 'lfR', 'lhR', 1, 6.7, true, tier);
  // the legs: short heavy columns and flat feet
  for (const [th, sn, ft, seed] of [['thL', 'snL', 'ftL', 7.7], ['thR', 'snR', 'ftR', 8.9]]) { const a = bw(th), b = bw(sn), c = bw(ft);
    mb.color(COL.skinB).loft({ seg: 8, minSeg: 5, tone: mottle(seed, COL.skinC), sections: [{ at: add(a, 0, 0, .08), rx: .22, rz: .22, bones: [th] }, { at: add(a, 0, 0, -.12), rx: .22, rz: .21, bones: [th] }, { at: b, rx: .17, rz: .17, bones: [th, sn, .5] }, { at: add(c, 0, 0, .08), rx: .15, rz: .15, bones: [sn] }, { at: c, rx: .14, rz: .14, bones: [sn, ft, .6] }] });
    mb.bone(ft).color(COL.stitch).box({ at: [.07, 0, -.03], size: [.18, .13, .05], bevel: full ? .3 : 0 }); }
  // Wraith form: a great axe in the left lower hand and a cleaver in the right, dark wraith steel with ember edges (scaled away outside it)
  mb.bone('axL').color(COL.steel).box({ at: [0, 0, -.2], size: [.025, .025, .42], bevel: 0 }); // the haft, out past the fist
  mb.slab({ at: [0, 0, -.56], F: [1, 0, 0], U: [0, 0, 1], thick: .03, points: [[.02, .12], [.3, .2], [.36, 0], [.3, -.2], [.02, -.1]], bevel: .01 }); // the bearded head
  mb.color(COL.steelEdge, E.edge).slab({ at: [0, 0, -.56], F: [1, 0, 0], U: [0, 0, 1], thick: .036, points: [[.3, .2], [.37, .2], [.43, 0], [.37, -.2], [.3, -.2], [.36, 0]], bevel: 0 }); // its ember edge
  mb.bone('clR').color(COL.steel).box({ at: [0, 0, -.06], size: [.022, .022, .08], bevel: 0 }); // the cleaver's grip
  mb.slab({ at: [0, 0, -.14], F: [1, 0, 0], U: [0, 0, 1], thick: .025, points: [[-.04, 0], [.24, 0], [.24, -.34], [-.04, -.3]], bevel: .01 }); // its broad slab
  mb.color(COL.steelEdge, E.edge).slab({ at: [0, 0, -.14], F: [1, 0, 0], U: [0, 0, 1], thick: .031, points: [[.24, 0], [.28, 0], [.28, -.35], [.24, -.34]], bevel: 0 }); // its ember edge
  // and the cape of grave smoke: a two-sided sheet over three bones, its hem lit, smoke puffs on it
  { const c0 = bw('cape0'), c1 = bw('cape1'), c2 = bw('cape2'), rows = [c0, add(c0, -.03, 0, -.28), c1, add(c1, -.02, 0, -.28), c2], cols = full ? 7 : 5, rb = [['cape0'], ['cape0', 'cape1', .5], ['cape1'], ['cape1', 'cape2', .5], ['cape2']];
    const grid = rows.map((p, r) => { const row = []; for (let c = 0; c < cols; c++) { const v = c / (cols - 1) - .5, w = .32 + r * .06, rag = r >= rows.length - 2 ? (c % 2 ? .12 : -.08) * (r === rows.length - 1 ? 1 : .4) : 0; row.push([p[0] - Math.abs(v) * .12 + Math.cos(v * 3) * .02, v * 2 * w, p[2] + rag]); } return row; });
    mb.color(COL.wraith, E.smoke).sheet({ grid, rowBones: rb, tone: (r, c) => (r === rows.length - 1 ? COL.edge : (r + c) % 3 ? COL.smoke : COL.wraith) });
    mb.bone('cape2').color(COL.edge, E.hem).box({ at: [-.02, 0, -.02], size: [.012, .38, .012], bevel: 0 }); // the ember-lit hem
    if (d >= 1) for (const [bn, r] of [['cape0', .22], ['cape1', .26], ['cape2', .2]]) mb.bone(bn).color(COL.smokeLit, E.smoke).ellipsoid({ at: [-.12, 0, -.2], radius: [.14, r, .2], rings: 3, seg: 6, minSeg: 4 }); }
  return mb.done();
}
const MESHES = new Map();
export function giantMesh(tier = 'full') { let m = MESHES.get(tier); if (!m) { m = buildMesh(tier); MESHES.set(tier, m); } return m; }
export const giantTriangles = (tier) => giantMesh(tier).triangles;

// ---------------------------------------------------------------- a frame (render only: nothing feeds back into the game)
export function createGiantTrack() {
  return { pose: createPose(GIANT_SKELETON), yaw: NaN, at: NaN, frame: { kind: 'flesh-giant', tier: 'full', mesh: null, skin: null, boneCount: GIANT_SKELETON.count, alpha: 1, hit: 0, emitK: new Float32Array(4), emitA: new Float32Array(4), x: 0, y: 0, z: 0, yaw: 0, scale: 1, shadow: 1, air: 0, phase: '', contact: 0, cloud: false } };
}
const ARM = [['uaL', 'faL', -1], ['laL', 'lfL', -1], ['uaR', 'faR', 1], ['laR', 'lfR', 1]]; // pose arm i (0 upper-left, 1 lower-left, 2 upper-right, 3 lower-right)
// Lays the giant on `tr` from golem record `G` at (env.x, env.y, env.z) (rules' centre + GIANT_CV.dy; ground height), at env.now. Returns the frame.
export function sampleGiant(tr, G, env) {
  const now = env.now, reduce = !!env.reduce, t = reduce ? 0 : now / 1000, Q = golemPose(G, now / 1000, reduce), P = tr.pose, dt = Number.isFinite(tr.at) ? Math.min(.1, Math.max(0, (now - tr.at) / 1000)) : 0; tr.at = now;
  const want = Math.atan2(G.dy || 0, G.dx || 1); if (!Number.isFinite(tr.yaw)) tr.yaw = want; else { let dY = want - tr.yaw; while (dY > Math.PI) dY -= Math.PI * 2; while (dY < -Math.PI) dY += Math.PI * 2; tr.yaw += dY * Math.min(1, dt * GIANT_CV.turn); }
  const rise = Q.rise, S = GIANT_CV.scale * (.3 + .7 * rise), wr = Q.wraith;
  resetPose(P); setEuler(P, BI.root, tr.yaw, 0, 0); P.scl[BI.root] = S; resolveBone(P, BI.root, env.x, env.y, env.z);
  setOffset(P, BI.pelvis, 0, 0, -Q.bob * .05 - Q.squash * .5); setEuler(P, BI.pelvis, 0, Q.lean * .25, Q.jig * .03); resolveBone(P, BI.pelvis);
  setOffset(P, BI.gut, Q.jig * .02, 0, -Math.abs(Q.jig) * .015); setEuler(P, BI.gut, 0, -Q.jig * .06, Q.jig * .04); P.scl[BI.gut] = 1 + Q.squash * .6; resolveBone(P, BI.gut);
  setEuler(P, BI.guts, Q.jig * .2, (reduce ? 0 : Math.sin(t * 2.3 + G.seq) * .3) + Q.jig * .3, 0); resolveBone(P, BI.guts);
  setEuler(P, BI.spine, 0, Q.lean * .35 - Q.rear * .25, 0); resolveBone(P, BI.spine);
  setEuler(P, BI.chest, 0, Q.lean * .3 - Q.rear * .3, 0); resolveBone(P, BI.chest);
  setEuler(P, BI.neck, Q.tilt * .25, -Q.lean * .3 + Q.rear * .35 + Q.tilt * .25, 0); resolveBone(P, BI.neck);
  setEuler(P, BI.head, 0, 0, Q.tilt * .3); resolveBone(P, BI.head);
  setEuler(P, BI.jaw, 0, Q.jaw * .6, 0); resolveBone(P, BI.jaw);
  for (let i = 0; i < 4; i++) { const [sh, el, sd] = ARM[i], a = Q.a[i], b = Q.b[i], upper = i % 2 === 0;
    setEuler(P, BI[sh], 0, -a, sd * (.18 + (upper ? .06 : 0))); resolveBone(P, BI[sh]); setEuler(P, BI[el], 0, -b, 0); resolveBone(P, BI[el]);
    const hd = upper ? (sd < 0 ? 'hdL' : 'hdR') : (sd < 0 ? 'lhL' : 'lhR'); resolveBone(P, BI[hd]); }
  for (const bn of ['axL', 'clR']) { setEuler(P, BI[bn], 0, 0, 0); P.scl[BI[bn]] = wr > 0 ? 1 : .001; resolveBone(P, BI[bn]); }
  for (const [th, sn, sd] of [['thL', 'snL', -1], ['thR', 'snR', 1]]) { const st = Q.stride * sd * .4; setEuler(P, BI[th], 0, -st, 0); resolveBone(P, BI[th]); setEuler(P, BI[sn], 0, Math.max(0, st) * .7 + .05, 0); resolveBone(P, BI[sn]); resolveBone(P, BI[sn === 'snL' ? 'ftL' : 'ftR']); }
  { const sw = reduce ? 0 : Math.sin(t * 1.7 + G.seq) * .08, k = wr > 0 ? 1 : .001; setEuler(P, BI.cape0, sw * .5, .12 + Q.bob * .1, 0); P.scl[BI.cape0] = k; resolveBone(P, BI.cape0); setEuler(P, BI.cape1, -sw, .1 + sw, 0); resolveBone(P, BI.cape1); setEuler(P, BI.cape2, sw, .12 - sw, 0); resolveBone(P, BI.cape2); }
  writeSkin(P);
  const F = tr.frame, tier = env.tier || 'full', glow = reduce ? .8 : .7 + .3 * Math.sin(t * 6 + G.seq);
  F.emitK[0] = glow * (wr > 0 ? 2.2 : 1.3); F.emitK[1] = wr > 0 ? .6 + 1.2 * Q.swing : 0; F.emitK[2] = wr > 0 ? (reduce ? 1 : .8 + .4 * Math.sin(t * 5)) : 0; F.emitK[3] = .35; F.emitA[0] = 1; F.emitA[1] = 1; F.emitA[2] = 1; F.emitA[3] = .88; // the cape's smoke: dim and a little thin
  F.tier = tier; F.mesh = giantMesh(tier); F.skin = P.skin; F.alpha = clamp01(.25 + .75 * rise); F.hit = 0;
  F.x = env.x; F.y = env.y; F.z = env.z; F.yaw = tr.yaw; F.scale = S; F.shadow = 1; F.air = 0; F.phase = G.wraith > 0 ? 'wraith' : G.slamT > 0 ? 'heavy' : G.bileT > 0 ? 'bile' : G.punchT > 0 ? 'punch' : G.moving ? 'walk' : 'idle'; F.contact = 0; F.cloud = false;
  return F;
}
