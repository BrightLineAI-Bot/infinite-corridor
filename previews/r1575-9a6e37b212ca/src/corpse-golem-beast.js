// The Flesh Giant in Close View: a skinned beast body on the shared beast rig (close-view-beast-rig.ts; drawn by close-view-beast-gl.ts),
// posed every frame from the same golemPose as the Standard View (corpse-golem-view.ts), so the two views agree. close-view.ts admits
// him as a companion body beside the hatchling (admitGiant): he never takes a world beast's slot (BEAST_SLOT.maxBeasts), so a world beast
// and the Giant stand on screen together, each within the beast budget per body (BEAST_SLOT.triangles: 5000 / 3000 / 1200).
//
// THE BODY (original; the polish pass, 2027-01: Tim, "a coherent, readable, grotesque but beautiful creature"): a hulking, top-heavy
// butcher-brute stitched from corpses. THE SILHOUETTE reads from above and at a glance: a great yoke of shoulders and trapezius rising
// into a hunched back higher than his head; the small head sunk low and forward between them; four clearly separate arms (the upper,
// personal pair from the tops of the shoulders, held up and out; the lower, work pair from the flanks, long and hanging to his knees);
// a shaped gut sagging over a butcher's leather apron; thick short bowed legs on broad flat feet. THE SURFACES are smooth separate muscle
// masses (deltoids, pectorals, lats, biceps and triceps, the forearms' great slabs, calves), not one barrel: each a smooth-normalled
// ellipsoid or loft, their crevices darkened by an occlusion baked into the vertex colours once per tier. The hide is a patchwork of
// corpses: a rose-grey body with a pallid corpse's shoulder and chest sewn on, a sallow hide over the hump, a bruised flank, raw meat at
// the joins, mottled in broad soft zones; stitched seams with cross-stitches and staples (the sternum, the gut's incision, round the
// pallid patch, across the hump, the scalp, round the elbows and thighs), leather bindings at the wrists and shins, a belt under the gut,
// a rusted meat hook through the hump, a broken bone jutting from it, the knobs of his spine. The head: a heavy brow over deep sockets
// and ember eyes (emissive channel 1), an underbite with two tusks, a torn nose. The gut torn open on one side over a glistening organ,
// a loop of entrails swinging on its own bone. WRAITH FORM: a smooth cape of grave smoke (three bones, two-sided) with an ember-lit hem
// (channel 3) and smoke puffs on it (channel 4); a bearded great axe in his left lower hand and a broad cleaver in his right, crisp dark
// wraith steel with ember edges (channel 2) that run hot as they swing, gripped through the fist. Wraith parts are scaled away outside
// the form. Meshes are built once per tier; a frame writes only the bones (no allocation per frame).
// MOTION (from golemPose, both views, plus render-only touches here): a breathing idle (the chest and gut heave, the shoulders rise);
// a heavy gait (the pelvis rolls onto the planted leg, the torso counter-turns, the feet stay flat and lift through the swing); blows
// with anticipation, a torso twist into the drive and a settling follow-through; the slow dissolve of his fall (dissolveGiant: he
// slumps and sinks into the floor as he fades).
import { CORPSE_GOLEM as G0 } from './corpse-golem.js?v=r1575-9a6e37b212ca';
import { golemPose, golemFalling } from './corpse-golem-view.js?v=r1575-9a6e37b212ca';
import { defineSkeleton, createPose, resetPose, resolveBone, writeSkin, meshBuilder, clamp01, TIER_DETAIL } from './close-view-beast-rig.js?v=r1575-9a6e37b212ca';

const L = G0.look, hex = (s) => parseInt(String(s).slice(1), 16), UP = G0.view.upper;
const COL = Object.freeze({ skinA: hex(L.skinA), skinB: hex(L.skinB), skinC: hex(L.skinC), lit: hex(L.skinLit), pallid: hex(L.pallid), raw: hex(L.raw), meat: hex(L.meat), meatDark: hex(L.meatDark), organ: hex(L.organ), gut: hex(L.gut), stitch: hex(L.stitch),
  bone: hex(L.bone), boneShade: hex(L.boneShade), crevice: hex(L.crevice), staple: hex(L.staple), leather: hex(L.leather), leatherLit: hex(L.leatherLit), blood: hex(L.blood), iron: hex(L.iron), rust: hex(L.rust), haft: hex(L.haft),
  ember: hex(L.emberHot), steel: hex(L.steel), steelLit: hex(L.steelLit), steelEdge: hex(L.steelEdge), smoke: hex(L.smoke), smokeLit: hex(L.smokeLit), wraith: hex(L.wraith), edge: hex(L.wraithEdge) });
export const GIANT_CV = Object.freeze({
  scale: 1.3, // his size in Close View (his hunched height about 1.6 of hers: she stands about 1.38 tall)
  dy: .37, // actors stand at y + .82 in Close View; the rules' centre is y + .45
  emit: Object.freeze({ eyes: 1, edge: 2, hem: 3, smoke: 4 }),
  turn: 8, // his yaw eases toward his facing at this rate (rad/s)
  // render-only motion (radians and model units): breathing, the gait's weight, the twist into a blow, the arms' rest
  breath: Object.freeze({ period: 3.4, chest: .025, gut: .035, lift: .012 }),
  gait: Object.freeze({ roll: .07, yaw: .09, counter: .12, thigh: .5, knee: .55, lift: .06 }),
  twist: .32, // how far the torso turns into a blow (× golemPose's twist)
  rest: Object.freeze({ upperRoll: .42, lowerRoll: .1, lowerBack: .08, gripRest: -1.0, gripAxe: -1.9, gripSwing: -.55 }), // the wrist's pitch with a blade: the cleaver carried forward, the great axe's haft carried up and forward, then in line with the chop // the upper arms held up and out, the lower hanging close: four arms that read apart
  dissolve: Object.freeze({ sink: .9, slump: .5 }), // his fall in Close View: sinks this far (model units) and slumps this much (rad) as he fades
  // the baked occlusion: two probes along each normal (model units) and how much a probe inside another mass darkens the colour
  ao: Object.freeze({ near: .05, far: .13, kNear: .28, kFar: .22, under: .45, most: .62 }),
  // the hide under Close View's dim, cool light: lifted, a little more saturated, lit from above (vertex colours, baked once)
  hide: Object.freeze({ lift: 1.16, sat: 1.25, top: .3, foot: .72, warm: Object.freeze([1.08, 1, .86]) }), // warm: the rose-grey pushed toward flesh, away from the cool light's purple
});
// The skeleton: [f, r, u] bind offsets (model units before his scale), parents first. +r is his right; arm L his left, R his right.
const BONES = [
  ['root', null, [0, 0, 0]], ['pelvis', 'root', [0, 0, .6]], ['belly', 'pelvis', [.18, 0, .16]], ['guts', 'belly', [.28, -.2, -.1]], ['spine', 'pelvis', [-.02, 0, .36]], ['chest', 'spine', [.08, 0, .34]],
  ['neck', 'chest', [.24, 0, .1]], ['head', 'neck', [.1, 0, .05]], ['jaw', 'head', [.06, 0, -.06]],
  ['uaL', 'chest', [.04, -.66, .2]], ['faL', 'uaL', [0, 0, -.4 * UP]], ['hdL', 'faL', [0, 0, -.38 * UP]],
  ['laL', 'spine', [.08, -.58, .14]], ['lfL', 'laL', [0, 0, -.42]], ['lhL', 'lfL', [0, 0, -.4]], ['axL', 'lhL', [.02, 0, -.08]],
  ['uaR', 'chest', [.04, .66, .2]], ['faR', 'uaR', [0, 0, -.4 * UP]], ['hdR', 'faR', [0, 0, -.38 * UP]],
  ['laR', 'spine', [.08, .58, .14]], ['lfR', 'laR', [0, 0, -.42]], ['lhR', 'lfR', [0, 0, -.4]], ['clR', 'lhR', [.02, 0, -.08]],
  ['thL', 'pelvis', [0, -.3, -.04]], ['snL', 'thL', [.02, -.03, -.27]], ['ftL', 'snL', [-.02, 0, -.25]],
  ['thR', 'pelvis', [0, .3, -.04]], ['snR', 'thR', [.02, .03, -.27]], ['ftR', 'snR', [-.02, 0, -.25]],
  ['cape0', 'chest', [-.56, 0, .14]], ['cape1', 'cape0', [-.04, 0, -.42]], ['cape2', 'cape1', [-.03, 0, -.42]],
];
export const GIANT_SKELETON = defineSkeleton(BONES.map(([name, parent, at]) => ({ name, parent, at })));
const BI = GIANT_SKELETON.index, W = GIANT_SKELETON.bindWorld;
const bw = (n) => [W[BI[n] * 3], W[BI[n] * 3 + 1], W[BI[n] * 3 + 2]];
const add = (a, f, r, u) => [a[0] + f, a[1] + r, a[2] + u];
const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

// ---------------------------------------------------------------- the hide's colour (baked once per tier)
// Skin parts are laid in a tag colour; after the build each tagged vertex takes its hide from where it sits (skinAt), then every vertex
// is darkened by the occlusion of the masses round it (bakeHide).
const TAG = 0x010203;
const rgbOf = (h) => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];
// The corpses he is sewn from: [f, r, u, radius, skin] in model bind space, the first that holds a point wins (the rest rose-grey).
const PATCHES = Object.freeze([
  [.26, -.34, 1.34, .34, COL.pallid], [.1, -.7, 1.5, .26, COL.pallid], // a pallid corpse's chest and shoulder sewn on his left
  [-.28, .02, 1.58, .5, COL.skinB], // a sallow hide stretched over the hump
  [.3, .34, .82, .26, COL.skinC], [.02, .62, 1.0, .2, COL.skinC], // a bruised flank and armpit on his right
  [.04, -.3, .44, .2, COL.pallid], // a pallid thigh
  [.08, .6, .9, .17, COL.skinB], [.16, .74, 1.15, .14, COL.skinB], // a sallow forearm and upper arm on his right
  [.42, 0, 1.46, .17, COL.skinB], // the head's own sallow skin
].map((p) => Object.freeze(p)));
function skinAt(x, y, z, out) {
  let c = COL.skinA; for (const p of PATCHES) { const dx = x - p[0], dy = y - p[1], dz = z - p[2]; if (dx * dx + dy * dy + dz * dz < p[3] * p[3]) { c = p[4]; break; } }
  const base = rgbOf(c), lit = rgbOf(COL.lit), bruise = rgbOf(COL.skinC), raw = rgbOf(COL.raw);
  const n1 = Math.sin(x * 9.1 + y * 4.3 + z * 2.1) * Math.cos(y * 7.7 - z * 5.9 + x * 1.3), n2 = Math.sin(z * 11.3 + x * 6.1) * Math.sin(y * 10.7 + 1.7), n3 = Math.sin(x * 15.7 - z * 8.3) * Math.cos(y * 13.1 + z * 3.3);
  const top = clamp01((z - .55) / 1.1), k = .9 + .08 * n1;
  const H = GIANT_CV.hide;
  for (let i = 0; i < 3; i++) { let v = base[i] * k; v += (lit[i] - v) * H.top * top * (c === COL.skinA ? 1 : .6); if (n2 > .5) v += (bruise[i] - v) * (n2 - .5) * 1.1; if (n3 > .72) v += (raw[i] - v) * (n3 - .72) * 1.8; if (z < .35) v *= H.foot + (1 - H.foot) * z / .35; out[i] = v * H.lift * H.warm[i]; }
  const lum = (out[0] + out[1] + out[2]) / 3; for (let i = 0; i < 3; i++) out[i] = Math.min(1, Math.max(0, lum + (out[i] - lum) * H.sat));
  return out;
}
// Baked once per mesh: the hide's colours, then the occlusion (two probes along each vertex's normal; a probe inside another mass darkens it).
function bakeHide(mesh, occ) {
  const P = mesh.positions, N = mesh.normals, C = mesh.colors, n = mesh.vertexCount, A = GIANT_CV.ao, t = rgbOf(TAG), tmp = [0, 0, 0];
  const inside = (x, y, z) => { let k = 0; for (const o of occ) { const dx = (x - o[0]) / o[3], dy = (y - o[1]) / o[4], dz = (z - o[2]) / o[5]; if (dx * dx + dy * dy + dz * dz < 1) { k = 1; break; } } return k; };
  for (let i = 0; i < n; i++) {
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
    if (Math.abs(C[i * 3] - t[0]) < 1e-4 && Math.abs(C[i * 3 + 1] - t[1]) < 1e-4 && Math.abs(C[i * 3 + 2] - t[2]) < 1e-4) { skinAt(x, y, z, tmp); C[i * 3] = tmp[0]; C[i * 3 + 1] = tmp[1]; C[i * 3 + 2] = tmp[2]; }
    const nx = N[i * 3], ny = N[i * 3 + 1], nz = N[i * 3 + 2], o = inside(x + nx * A.near, y + ny * A.near, z + nz * A.near) * A.kNear + inside(x + nx * A.far, y + ny * A.far, z + nz * A.far) * A.kFar + (nz < -.3 ? (-nz - .3) * A.under : 0);
    const k = 1 - Math.min(A.most, o); C[i * 3] *= k; C[i * 3 + 1] *= k; C[i * 3 + 2] *= k;
  }
}

// ---------------------------------------------------------------- the mesh (built once per tier)
function buildMesh(tier) {
  const d = TIER_DETAIL[tier] ?? 1, mb = meshBuilder(GIANT_SKELETON, d), E = GIANT_CV.emit, full = d >= 1, mid = d >= .6, occ = [];
  // an ellipsoid on a bone (its local frame; axis-aligned unless F/U are given), recorded as an occluder for the baked shading
  const ell = (bone, at, radius, o = {}) => { mb.bone(bone).ellipsoid({ at, radius, rings: o.rings ?? 5, seg: o.seg ?? 9, minSeg: mid ? o.minSeg ?? 5 : 4, F: o.F, U: o.U }); if (o.occ !== false) { const b = bw(bone); occ.push([b[0] + at[0], b[1] + at[1], b[2] + at[2], radius[0] * .96, radius[1] * .96, radius[2] * .96]); } };
  const loft = (sections, o = {}) => { mb.loft({ seg: o.seg ?? 12, minSeg: mid ? o.minSeg ?? 6 : 5, sections, tone: o.tone, caps: o.caps, up: o.up ?? [1, 0, 0] }); if (o.occ !== false) for (const s of sections) if (s.rx > .02) occ.push([s.at[0], s.at[1], s.at[2], s.rx * .85, s.rx * .85, (s.rz ?? s.rx) * .85]); };
  // A seam on an ellipsoid's surface (bone-local `at`, `rad`), from direction d0 to d1: the cut (raw), cross-stitches, a staple or two.
  const seam = (bone, at, rad, d0, d1, n, w = .012, staples = 1) => {
    if (!mid) return; const pts = [], nr = [];
    for (let i = 0; i <= n; i++) { const t = i / n, v = [d0[0] + (d1[0] - d0[0]) * t, d0[1] + (d1[1] - d0[1]) * t, d0[2] + (d1[2] - d0[2]) * t], l = Math.hypot(...v) || 1; v[0] /= l; v[1] /= l; v[2] /= l;
      const m = [v[0] / rad[0], v[1] / rad[1], v[2] / rad[2]], ml = Math.hypot(...m) || 1; nr.push([m[0] / ml, m[1] / ml, m[2] / ml]); pts.push([at[0] + v[0] * rad[0] + nr[i][0] * .006, at[1] + v[1] * rad[1] + nr[i][1] * .006, at[2] + v[2] * rad[2] + nr[i][2] * .006]); }
    mb.bone(bone);
    const face = (q, nn, col) => { mb.color(col); const a = q[0], b = q[1], c = q[2], fn = [(b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])]; mb.poly(q, fn[0] * nn[0] + fn[1] * nn[1] + fn[2] * nn[2] < 0); };
    for (let i = 0; i < n; i++) { const a = pts[i], b = pts[i + 1], tg = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], nn = nr[i], px = [tg[1] * nn[2] - tg[2] * nn[1], tg[2] * nn[0] - tg[0] * nn[2], tg[0] * nn[1] - tg[1] * nn[0]], pl = Math.hypot(...px) || 1, s = w / pl;
      face([[a[0] - px[0] * s, a[1] - px[1] * s, a[2] - px[2] * s], [b[0] - px[0] * s, b[1] - px[1] * s, b[2] - px[2] * s], [b[0] + px[0] * s, b[1] + px[1] * s, b[2] + px[2] * s], [a[0] + px[0] * s, a[1] + px[1] * s, a[2] + px[2] * s]], nn, COL.raw);
      if (i > 0) { const s2 = w * 2.6 / pl, tl = Math.hypot(...tg) || 1, th = .0045 / tl, lift = .002; // a cross-stitch over the cut
        face([[a[0] - px[0] * s2 - tg[0] * th + nn[0] * lift, a[1] - px[1] * s2 - tg[1] * th + nn[1] * lift, a[2] - px[2] * s2 - tg[2] * th + nn[2] * lift], [a[0] + px[0] * s2 - tg[0] * th + nn[0] * lift, a[1] + px[1] * s2 - tg[1] * th + nn[1] * lift, a[2] + px[2] * s2 - tg[2] * th + nn[2] * lift], [a[0] + px[0] * s2 + tg[0] * th + nn[0] * lift, a[1] + px[1] * s2 + tg[1] * th + nn[1] * lift, a[2] + px[2] * s2 + tg[2] * th + nn[2] * lift], [a[0] - px[0] * s2 + tg[0] * th + nn[0] * lift, a[1] - px[1] * s2 + tg[1] * th + nn[1] * lift, a[2] - px[2] * s2 + tg[2] * th + nn[2] * lift]], nn, i % 4 === 2 && staples && full ? COL.staple : COL.stitch); } }
  };
  // a band round a limb (a leather binding or a belt): a short smooth ring along the bone's u
  const band = (bone, at, r, h, col, rs = 1, us = 1, seg = 9) => { mb.bone(bone).color(col).lathe({ at, F: [0, 0, 1], U: [1, 0, 0], rings: [[-h, r], [h, r]], seg, minSeg: 6, rs, us, caps: false }); };

  // ---- THE TRUNK: a core hide from the hips to the neck, leaning forward into the hunch (its masses laid over it)
  mb.color(TAG); loft([
    { at: [.02, 0, .44], rx: 0, bones: ['pelvis'] }, { at: [.02, 0, .5], rx: .3, rz: .24, bones: ['pelvis'] }, { at: [.03, 0, .64], rx: .4, rz: .3, bones: ['pelvis'] },
    { at: [.03, 0, .82], rx: .45, rz: .32, bones: ['pelvis', 'spine', .5] }, { at: [.04, 0, 1.0], rx: .54, rz: .36, bones: ['spine'] }, { at: [.05, 0, 1.18], rx: .63, rz: .4, bones: ['spine', 'chest', .6] },
    { at: [.03, 0, 1.36], rx: .66, rz: .42, bones: ['chest'] }, { at: [-.02, 0, 1.5], rx: .56, rz: .38, bones: ['chest'] }, { at: [.04, 0, 1.6], rx: .32, rz: .28, bones: ['chest'] }, { at: [.12, 0, 1.64], rx: 0, bones: ['chest'] },
  ], { seg: full ? 15 : 14, minSeg: 7 });
  // the yoke: a hump of sallow hide higher than his head, the trapezius sloping from it to each shoulder
  mb.color(TAG); ell('chest', [-.22, 0, .24], [.32, .46, .3], { rings: 6, seg: 12 });
  if (mid) for (const sd of [-1, 1]) ell('chest', [-.04, sd * .33, .22], [.25, .27, .18], { rings: 5, seg: 9 });
  // the chest's two slabs, heavy and sagging; the buttocks
  if (mid) for (const sd of [-1, 1]) ell('chest', [.27, sd * .23, -.06], [.16, .24, .19], { rings: 5, seg: 9 });
  if (full) for (const sd of [-1, 1]) ell('pelvis', [-.16, sd * .15, -.04], [.19, .18, .18], { rings: 4, seg: 7 });
  // THE GUT: a shaped belly, not a ball: the upper mass under the chest, a heavier sag below it, a fold between them; torn on his left
  mb.color(TAG); ell('belly', [.08, 0, .03], [.31, .42, .29], { rings: 5, seg: 12 }); ell('belly', [.15, 0, -.15], [.27, .37, .21], { rings: 5, seg: 12 });
  if (mid) { mb.color(COL.crevice); ell('belly', [.31, 0, -.06], [.1, .3, .016], { rings: 3, seg: 9, occ: false, F: [.75, 0, .66], U: [-.66, 0, .75] }); } // the fold where the belly hangs over its sag
  seam('belly', [.15, 0, -.15], [.27, .37, .21], [.35, -.85, .1], [.4, .85, .1], full ? 11 : 6, .013); // the gut's incision, side to side
  seam('chest', [.27, 0, -.03], [.18, .1, .26], [.6, 0, .7], [.7, 0, -.7], full ? 7 : 4); // the sternum seam between the slabs
  seam('chest', [.25, -.34, .03], [.2, .3, .26], [.2, .95, .5], [.6, .3, -.8], full ? 8 : 4); // round the pallid corpse's chest
  seam('chest', [-.22, 0, .24], [.32, .46, .3], [-.5, -.85, .3], [-.5, .85, .3], full ? 11 : 6); // across the hump where the hide is sewn on
  // the gut torn open on his left over a glistening organ; the entrails hang from it on their own bone
  mb.bone('belly').color(COL.meatDark); ell('belly', [.3, -.24, -.08], [.07, .12, .1], { rings: 3, seg: 7, occ: false });
  if (mid) { mb.color(COL.organ); ell('belly', [.35, -.24, -.08], [.05, .08, .065], { rings: 3, seg: 6, minSeg: 4, occ: false }); }
  { const g = bw('guts'); mb.color(COL.gut).loft({ seg: 5, minSeg: 4, caps: false, sections: [{ at: g, rx: .03, bones: ['guts'] }, { at: add(g, .07, .02, -.12), rx: .036, bones: ['guts'] }, { at: add(g, .02, .06, -.26), rx: .036, bones: ['guts'] }, { at: add(g, -.06, .04, -.18), rx: .032, bones: ['guts'] }, { at: add(g, -.04, 0, -.05), rx: 0, bones: ['guts'] }] }); }
  // the back: the knobs of his spine, a broken bone jutting from the hump, a rusted meat hook through it
  if (mid) for (let i = 0; i < (full ? 5 : 3); i++) { mb.color(COL.boneShade); ell('chest', [-.5 + i * .04, .02, .22 - i * .17], [.04, .045, .035], { rings: 3, seg: 5, minSeg: 4, occ: false }); }
  if (mid) mb.bone('chest').color(COL.bone).lathe({ at: [-.4, .22, .42], F: [-.45, .2, .87], rings: [[0, .035], [.14, .028], [.22, 0]], seg: 6, minSeg: 4, caps: false });
  if (mid) { const h = (f, r, u) => [-.48 + f, -.2 + r, 1.62 + u]; mb.color(COL.rust).loft({ seg: 5, minSeg: 4, caps: false, sections: [{ at: h(.06, 0, -.02), rx: .022, bones: ['chest'] }, { at: h(-.08, 0, .06), rx: .024, bones: ['chest'] }, { at: h(-.2, 0, .02), rx: .022, bones: ['chest'] }, { at: h(-.24, 0, -.1), rx: .02, bones: ['chest'] }, { at: h(-.18, 0, -.18), rx: .016, bones: ['chest'] }, { at: h(-.12, 0, -.14), rx: 0, bones: ['chest'] }] }); }
  // raw meat in the joins under the shoulders, where the two pairs of arms meet
  if (mid) for (const sd of [-1, 1]) { mb.color(COL.raw); ell('spine', [.06, sd * .56, .36], [.11, .09, .09], { rings: 3, seg: 6, occ: false }); }
  // the belt under the gut, and the butcher's apron hanging from it, pushed by each thigh as he walks
  if (mid) band('pelvis', [.0, 0, .02], .4, .035, COL.leather, 1.08, .92, 14);
  { const rows = mid ? 5 : 3, cols = mid ? 6 : 4, grid = [], top = .5, bot = .06;
    for (let r = 0; r < rows; r++) { const v = r / (rows - 1), row = []; for (let c = 0; c < cols; c++) { const u = c / (cols - 1) - .5; row.push([.36 + .08 * v - Math.abs(u) * .18 * (1 - v * .3), u * (.56 + .06 * v), top + (bot - top) * v - (r === rows - 1 ? (c % 2 ? .03 : 0) : 0)]); } grid.push(row); }
    mb.color(COL.leather).sheet({ grid, vertBones: (r, c) => { const u = c / (cols - 1) - .5, w = (r / (rows - 1)) * Math.min(1, Math.abs(u) * 2.4) * .7; return u < 0 ? ['pelvis', 'thL', w] : ['pelvis', 'thR', w]; },
      tone: (r, c) => (r > 0 && (r * 3 + c * 5) % 7 === 3 ? COL.blood : (r + c) % 3 === 0 ? COL.leatherLit : COL.leather) }); }

  // ---- THE HEAD: small, sunk low and forward between the shoulders; a heavy brow, deep sockets, ember eyes, an underbite with tusks
  mb.color(TAG); ell('head', [-.02, 0, .02], [.15, .14, .13], { rings: 5, seg: 10 }); ell('head', [.1, 0, .065], [.075, .15, .045], { rings: 3, seg: 8 }); if (mid) ell('head', [.08, 0, -.04], [.1, .12, .085], { rings: 3, seg: 8 });
  for (const sd of [-1, 1]) { if (mid) { mb.color(COL.crevice); ell('head', [.15, sd * .055, .02], [.03, .04, .028], { rings: 2, seg: 5, minSeg: 4, occ: false }); } mb.color(COL.ember, E.eyes); ell('head', [.168, sd * .055, .02], [.016, .022, .016], { rings: 2, seg: 5, minSeg: 4, occ: false }); }
  if (mid) { mb.color(COL.meatDark); ell('head', [.175, 0, -.015], [.025, .03, .03], { rings: 2, seg: 5, minSeg: 4, occ: false }); } // the torn nose
  seam('head', [-.02, 0, .02], [.15, .14, .13], [.3, -.6, .75], [-.6, .5, .6], full ? 6 : 3, .009, 0); // across the scalp
  mb.color(TAG); ell('jaw', [.04, 0, -.03], [.1, .125, .06], { rings: 3, seg: 8 });
  mb.color(COL.meatDark); ell('jaw', [.08, 0, .0], [.06, .095, .028], { rings: 2, seg: 6, minSeg: 4, occ: false }); // the mouth's dark
  if (mid) for (const sd of [-1, 1]) mb.bone('jaw').color(COL.bone).lathe({ at: [.12, sd * .065, .0], F: [.15, sd * .1, 1], rings: [[0, .016], [.055, 0]], seg: 4, minSeg: 4, caps: false }); // two tusks up from the underbite

  // ---- FOUR ARMS: a deltoid over a smooth hide shaped through the biceps and triceps, a stitched elbow, the forearm's great slab, a
  // binding at the wrist, a fist of knuckles burst raw
  const arm = (ua, fa, hd, k, sd, lower) => {
    const s = bw(ua), e = bw(fa), w = bw(hd), L2 = e[2] - w[2];
    mb.color(TAG); ell(ua, [0, sd * .02, .02], [.19 * k, .2 * k, .21 * k], { rings: 5, seg: 9 }); // the deltoid
    loft([{ at: add(s, 0, 0, .04), rx: .13 * k, bones: [ua] }, { at: add(lerp3(s, e, .3), .02 * k, 0, 0), rx: .15 * k, rz: .16 * k, bones: [ua] }, { at: add(lerp3(s, e, .62), .015 * k, 0, 0), rx: .13 * k, rz: .15 * k, bones: [ua] }, { at: add(e, 0, 0, .02), rx: .1 * k, rz: .105 * k, bones: [ua, fa, .5] },
      { at: add(lerp3(e, w, .22), .02 * k, 0, 0), rx: .15 * k, rz: .14 * k, bones: [fa] }, { at: lerp3(e, w, .6), rx: .12 * k, rz: .1 * k, bones: [fa] }, { at: add(w, 0, 0, .04), rx: .085 * k, rz: .075 * k, bones: [fa, hd, .4] }], { seg: full ? 11 : 10, minSeg: 6 });
    if (full) seam(fa, [0, 0, 0], [.105 * k, .105 * k, .08 * k], [0, -1, .05], [0, 1, .05], 7, .009, 0); // round the elbow
    if (mid) band(fa, [0, 0, -L2 + .07 * k], .092 * k, .028, COL.leather); // a binding at the wrist
    if (lower && full) band(fa, [0, 0, -L2 * .5], .128 * k, .016, COL.iron, 1, .88); // an iron band clamped round the work arms
    // the fist: a heavy palm, a row of knuckles burst raw, a thumb across them
    mb.color(TAG); ell(hd, [.02 * k, 0, -.08 * k], [.12 * k, .115 * k, .12 * k], { rings: 4, seg: 8 });
    if (full) { for (let j = 0; j < 4; j++) { mb.color(j % 3 === 1 ? COL.raw : TAG); ell(hd, [.11 * k, (j - 1.5) * .052 * k, -.15 * k], [.05 * k, .034 * k, .05 * k], { rings: 3, seg: 5, minSeg: 4, occ: false }); }
      mb.color(TAG); ell(hd, [.08 * k, -sd * .085 * k, -.06 * k], [.045 * k, .04 * k, .07 * k], { rings: 3, seg: 5, minSeg: 4, occ: false }); }
    else { mb.color(COL.raw); ell(hd, [.11 * k, 0, -.14 * k], [.05 * k, .1 * k, .05 * k], { rings: 3, seg: 6, minSeg: 4, occ: false }); }
  };
  arm('uaL', 'faL', 'hdL', UP, -1, false); arm('uaR', 'faR', 'hdR', UP, 1, false); arm('laL', 'lfL', 'lhL', 1, -1, true); arm('laR', 'lfR', 'lhR', 1, 1, true);
  seam('uaL', [0, -.02, .02], [.19 * UP, .2 * UP, .21 * UP], [.9, -.2, .3], [-.6, -.5, .6], full ? 7 : 4); // round the pallid shoulder

  // ---- THE LEGS: short, thick and bowed; a heavy calf, a binding at the shin, broad flat feet with toes
  for (const [th, sn, ft, sd] of [['thL', 'snL', 'ftL', -1], ['thR', 'snR', 'ftR', 1]]) { const a = bw(th), b = bw(sn), c = bw(ft);
    mb.color(TAG); loft([{ at: add(a, 0, 0, .1), rx: .22, bones: [th] }, { at: add(a, 0, 0, -.04), rx: .24, rz: .23, bones: [th] }, { at: lerp3(a, b, .6), rx: .19, rz: .19, bones: [th] }, { at: b, rx: .15, rz: .15, bones: [th, sn, .5] },
      { at: add(lerp3(b, c, .35), -.03, 0, 0), rx: .155, rz: .16, bones: [sn] }, { at: add(c, 0, 0, .07), rx: .11, rz: .11, bones: [sn] }, { at: c, rx: .1, bones: [sn, ft, .6] }], { seg: 10, minSeg: 6, caps: false });
    if (mid) ell(sn, [-.07, sd * .01, -.08], [.1, .12, .12], { rings: 4, seg: 7 }); // the calf
    if (full) seam(th, [0, 0, -.06], [.235, .235, .2], [.1, -1, 0], [.1, 1, 0], 7, .011, 0); // round the thigh
    if (mid) band(sn, [0, 0, -.15], .132, .028, COL.leather); // a binding at the shin
    mb.color(TAG); ell(ft, [.08, sd * .01, -.0], [.2, .14, .065], { rings: 4, seg: 9 }); // a broad flat foot
    if (full) for (let j = 0; j < 3; j++) { mb.color(j === 1 ? TAG : COL.skinC); ell(ft, [.25, (j - 1) * .065, -.01], [.05, .035, .04], { rings: 3, seg: 5, minSeg: 4, occ: false }); } }

  // ---- WRAITH FORM: a bearded great axe in the left lower hand, a broad cleaver in the right, gripped through the fist (scaled away outside it)
  { const P = (bn) => mb.bone(bn), bv = full ? .008 : 0;
    P('axL').color(COL.haft).lathe({ at: [.02, 0, 0], F: [0, 0, -1], rings: [[-.14, .03], [.8, .026], [.84, .032], [.86, 0]], seg: 6, minSeg: 4 }); // the haft through the fist
    if (mid) for (let j = 0; j < (full ? 3 : 1); j++) band('axL', [.02, 0, -.02 - j * .06], .034, .013, COL.leather, 1, 1, 6);
    P('axL').color(COL.steel).slab({ at: [.02, 0, -.72], F: [1, 0, 0], U: [0, 0, 1], thick: .03, bevel: bv, points: [[.0, .09], [.13, .11], [.27, .18], [.34, .08], [.35, -.06], [.31, -.2], [.22, -.26], [.13, -.12], [.0, -.07]] }); // the bearded head
    if (mid) P('axL').color(COL.steelLit).slab({ at: [.02, 0, -.72], F: [1, 0, 0], U: [0, 0, 1], thick: .036, bevel: 0, points: [[.0, .06], [-.15, .0], [.0, -.04]] }); // its back spike
    P('axL').color(COL.steelEdge, E.edge).slab({ at: [.02, 0, -.72], F: [1, 0, 0], U: [0, 0, 1], thick: .02, bevel: 0, points: [[.27, .18], [.31, .19], [.39, .08], [.4, -.06], [.36, -.21], [.25, -.29], [.22, -.26], [.31, -.2], [.35, -.06], [.34, .08]] }); // its ember edge
    P('clR').color(COL.haft).lathe({ at: [.02, 0, 0], F: [0, 0, -1], rings: [[-.1, .032], [.12, .03], [.14, 0]], seg: 6, minSeg: 4 }); // the cleaver's grip
    P('clR').color(COL.steel).slab({ at: [.02, 0, -.14], F: [1, 0, 0], U: [0, 0, 1], thick: .026, bevel: bv, points: [[-.05, .02], [.2, .02], [.24, -.04], [.25, -.46], [-.05, -.48]] }); // its broad slab
    if (mid) P('clR').color(COL.steelLit).slab({ at: [.02, 0, -.14], F: [1, 0, 0], U: [0, 0, 1], thick: .03, bevel: 0, points: [[-.06, .025], [-.02, .025], [-.02, -.485], [-.06, -.485]] }); // its spine
    P('clR').color(COL.steelEdge, E.edge).slab({ at: [.02, 0, -.14], F: [1, 0, 0], U: [0, 0, 1], thick: .016, bevel: 0, points: [[.24, -.04], [.285, -.04], [.29, -.48], [.25, -.46]] }); // its ember edge
    if (mid) { mb.color(COL.crevice); ell('clR', [.04, 0, -.2], [.025, .02, .025], { rings: 2, seg: 6, minSeg: 4, occ: false }); } } // the hanging hole
  // and the cape of grave smoke: a two-sided sheet over three bones, its hem lit, smoke puffs on it
  { const c0 = bw('cape0'), c1 = bw('cape1'), c2 = bw('cape2'), rows = [c0, add(c0, -.03, 0, -.28), c1, add(c1, -.02, 0, -.28), c2], cols = full ? 7 : mid ? 5 : 4, rb = [['cape0'], ['cape0', 'cape1', .5], ['cape1'], ['cape1', 'cape2', .5], ['cape2']];
    const grid = rows.map((p, r) => { const row = []; for (let c = 0; c < cols; c++) { const v = c / (cols - 1) - .5, w = .42 + r * .06, rag = r >= rows.length - 2 ? (c % 2 ? .12 : -.08) * (r === rows.length - 1 ? 1 : .4) : 0; row.push([p[0] + (1 - Math.cos(v * Math.PI)) * .3 - .02, Math.sin(v * Math.PI) * w * .95, p[2] + rag]); } return row; });
    mb.color(COL.wraith, E.smoke).sheet({ grid, rowBones: rb, tone: (r, c) => (r === rows.length - 1 ? COL.edge : (r + c) % 3 ? COL.smoke : COL.wraith) });
    mb.bone('cape2').color(COL.edge, E.hem).box({ at: [-.02, 0, -.02], size: [.012, .48, .012], bevel: 0 }); // the ember-lit hem
    if (full) for (const [bn, r] of [['cape0', .26], ['cape1', .3], ['cape2', .24]]) mb.bone(bn).color(COL.smokeLit, E.smoke).ellipsoid({ at: [-.12, 0, -.2], radius: [.14, r, .2], rings: 3, seg: 6, minSeg: 4 }); }
  const mesh = mb.done(); bakeHide(mesh, occ); return mesh;
}
const MESHES = new Map();
export function giantMesh(tier = 'full') { let m = MESHES.get(tier); if (!m) { m = buildMesh(tier); MESHES.set(tier, m); } return m; }
export const giantTriangles = (tier) => giantMesh(tier).triangles;

// ---------------------------------------------------------------- a frame (render only: nothing feeds back into the game)
export function createGiantTrack() {
  const tr = { pose: createPose(GIANT_SKELETON), yaw: .5, at: .5, frame: { kind: 'flesh-giant', tier: 'full', mesh: null, skin: null, boneCount: GIANT_SKELETON.count, alpha: .5, hit: .5, emitK: new Float32Array(4), emitA: new Float32Array(4), x: .5, y: .5, z: .5, yaw: .5, scale: .5, shadow: .5, air: .5, phase: '', contact: .5, cloud: false } };
  tr.yaw = NaN; tr.at = NaN; const F = tr.frame; F.alpha = 1; F.hit = 0; F.x = F.y = F.z = F.yaw = F.air = F.contact = 0; F.scale = 1; F.shadow = 1; return tr; // made with fractions so the fields hold doubles in place (no box a write)
}
// His fall's progress (0..1) while its flash lasts (corpse-golem.ts fall: the 'fall' flash where he stood), else 0: Close View keeps his
// body that long, slumping and sinking into the floor (sampleGiant's env.dissolve).
export const giantFalling = golemFalling;
// pose arm i (0 upper-left, 1 lower-left, 2 upper-right, 3 lower-right): shoulder, elbow, hand, side (-1 his left), upper
const ARM_SH = Object.freeze([BI.uaL, BI.laL, BI.uaR, BI.laR]), ARM_EL = Object.freeze([BI.faL, BI.lfL, BI.faR, BI.lfR]), ARM_HD = Object.freeze([BI.hdL, BI.lhL, BI.hdR, BI.lhR]), ARM_SD = Object.freeze([-1, -1, 1, 1]);
// The bones' rotations are written from a scratch array (EA: yaw, pitch, roll), so no number is boxed passing through a call
// (close-view-beast-rig.ts setEuler's own maths, inlined here).
const EA = new Float64Array(3);
function eul(pose, i) { const cy = Math.cos(EA[0]), sy = Math.sin(EA[0]), cp = Math.cos(EA[1]), sp = Math.sin(EA[1]), cr = Math.cos(EA[2]), sr = Math.sin(EA[2]), m = pose.rot, o = i * 9;
  m[o] = cy * cp; m[o + 1] = sy * cp; m[o + 2] = -sp; m[o + 3] = cy * sp * sr - sy * cr; m[o + 4] = sy * sp * sr + cy * cr; m[o + 5] = cp * sr; m[o + 6] = cy * sp * cr + sy * sr; m[o + 7] = sy * sp * cr - cy * sr; m[o + 8] = cp * cr; }
const OF = new Int32Array(1); // (scratch: the offsets are written in place, never passed through a call, so no number is boxed)
const LEG_TH = Object.freeze([BI.thL, BI.thR]), LEG_SN = Object.freeze([BI.snL, BI.snR]), LEG_FT = Object.freeze([BI.ftL, BI.ftR]);
// Lays the giant on `tr` from golem record `G` at (env.x, env.y, env.z) (rules' centre + GIANT_CV.dy; ground height), at env.now. Returns
// the frame. `env.dissolve` (0..1, his fall: close-view.ts) slumps and sinks him into the floor as he fades.
export function sampleGiant(tr, G, env) {
  const now = env.now, reduce = !!env.reduce, t = reduce ? 0 : now / 1000, Q = golemPose(G, now / 1000, reduce), P = tr.pose, dt = Number.isFinite(tr.at) ? Math.min(.1, Math.max(0, (now - tr.at) / 1000)) : 0; tr.at = now;
  const want = Math.atan2(G.dy || 0, G.dx || 1); if (!Number.isFinite(tr.yaw)) tr.yaw = want; else { let dY = want - tr.yaw; while (dY > Math.PI) dY -= Math.PI * 2; while (dY < -Math.PI) dY += Math.PI * 2; tr.yaw += dY * Math.min(1, dt * GIANT_CV.turn); }
  const dis = clamp01(Number(env.dissolve) || 0), D = GIANT_CV.dissolve, rise = Q.rise, S = GIANT_CV.scale * (.3 + .7 * rise), wr = Q.wraith, Bt = GIANT_CV.breath, Ga = GIANT_CV.gait, R = GIANT_CV.rest;
  const br = reduce ? 0 : Math.sin(t * Math.PI * 2 / Bt.period + G.seq), step = reduce ? 0 : (Number(G.walk) || 0) * 2.1, st = G.moving ? Math.sin(step) : 0, sc = G.moving ? Math.cos(step) : 0, tw = Q.twist * GIANT_CV.twist;
  // rising: he climbs out of the floor as he forms; falling: he slumps forward and sinks into it
  const emerge = (1 - rise) * .5 + dis * D.sink;
  resetPose(P); (EA[0] = tr.yaw, EA[1] = 0, EA[2] = 0, eul(P, BI.root)); P.scl[BI.root] = S; resolveBone(P, BI.root, env.x, env.y, env.z - emerge * S);
  (OF[0] = BI.pelvis * 3, P.off[OF[0]] = 0, P.off[OF[0] + 1] = 0, P.off[OF[0] + 2] = -Q.bob * .05 - Q.squash * .5 - dis * .1); (EA[0] = st * Ga.yaw + tw * .3, EA[1] = Q.lean * .2 + dis * D.slump * .5, EA[2] = st * Ga.roll + Q.jig * .02, eul(P, BI.pelvis)); resolveBone(P, BI.pelvis);
  (OF[0] = BI.belly * 3, P.off[OF[0]] = Q.jig * .02, P.off[OF[0] + 1] = 0, P.off[OF[0] + 2] = -Math.abs(Q.jig) * .015); (EA[0] = 0, EA[1] = -Q.jig * .05, EA[2] = Q.jig * .04, eul(P, BI.belly)); P.scl[BI.belly] = 1 + Q.squash * .6 + br * Bt.gut; resolveBone(P, BI.belly);
  (EA[0] = Q.jig * .2, EA[1] = (reduce ? 0 : Math.sin(t * 2.3 + G.seq) * .3) + Q.jig * .3, EA[2] = 0, eul(P, BI.guts)); resolveBone(P, BI.guts);
  (EA[0] = -st * Ga.counter + tw * .35, EA[1] = Q.lean * .35 - Q.rear * .25 + dis * D.slump * .4, EA[2] = -st * Ga.roll * .6, eul(P, BI.spine)); resolveBone(P, BI.spine);
  (OF[0] = BI.chest * 3, P.off[OF[0]] = 0, P.off[OF[0] + 1] = 0, P.off[OF[0] + 2] = br * Bt.lift); (EA[0] = tw * .35, EA[1] = Q.lean * .3 - Q.rear * .3 - br * Bt.chest + dis * D.slump * .5, EA[2] = 0, eul(P, BI.chest)); P.scl[BI.chest] = 1 + br * Bt.chest * .4; resolveBone(P, BI.chest);
  (EA[0] = Q.tilt * .25 - tw * .4, EA[1] = -Q.lean * .3 + Q.rear * .35 + Q.tilt * .25 + dis * D.slump * .5, EA[2] = 0, eul(P, BI.neck)); resolveBone(P, BI.neck);
  (EA[0] = -tw * .3, EA[1] = br * .03, EA[2] = Q.tilt * .3, eul(P, BI.head)); resolveBone(P, BI.head);
  (EA[0] = 0, EA[1] = Q.jaw * .6 + br * .04, EA[2] = 0, eul(P, BI.jaw)); resolveBone(P, BI.jaw);
  for (let i = 0; i < 4; i++) { const sd = ARM_SD[i], upper = i % 2 === 0, a = Q.a[i] - (upper ? 0 : R.lowerBack), b = Q.b[i], walkSw = upper ? 0 : sd * st * .05;
    const roll = sd * (upper ? R.upperRoll : R.lowerRoll) * (1 - .5 * clamp01(Q.a[i] / 2.2)); // raised arms come in over him
    (OF[0] = ARM_SH[i] * 3, P.off[OF[0]] = 0, P.off[OF[0] + 1] = 0, P.off[OF[0] + 2] = upper ? br * Bt.lift * 1.5 : 0); (EA[0] = upper ? sd * .1 : 0, EA[1] = -a + walkSw, EA[2] = roll, eul(P, ARM_SH[i])); resolveBone(P, ARM_SH[i]); (EA[0] = 0, EA[1] = -b, EA[2] = upper ? -sd * .12 : 0, eul(P, ARM_EL[i])); resolveBone(P, ARM_EL[i]);
    (EA[0] = 0, EA[1] = upper ? .1 : wr > 0 ? (Q.swingArm === i ? R.gripSwing : i === 1 ? R.gripAxe : R.gripRest) : .05, EA[2] = 0, eul(P, ARM_HD[i])); resolveBone(P, ARM_HD[i]); }
  { const k = wr > 0 ? 1 : .001; P.scl[BI.axL] = k; (EA[0] = 0, EA[1] = 0, EA[2] = 0, eul(P, BI.axL)); resolveBone(P, BI.axL); P.scl[BI.clR] = k; (EA[0] = 0, EA[1] = 0, EA[2] = 0, eul(P, BI.clR)); resolveBone(P, BI.clR); }
  // the legs: a heavy stride (the thigh swings, the knee bends through the swing, the foot stays flat and lifts), bowed outward
  for (let j = 0; j < 2; j++) { const sd = j ? 1 : -1, s1 = st * sd, swing = Math.max(0, sc * sd), th = -s1 * Ga.thigh + dis * .6, kn = .06 + swing * Ga.knee + dis * .9;
    (EA[0] = 0, EA[1] = th, EA[2] = sd * .05, eul(P, LEG_TH[j])); resolveBone(P, LEG_TH[j]); (EA[0] = 0, EA[1] = kn, EA[2] = -sd * .05, eul(P, LEG_SN[j])); resolveBone(P, LEG_SN[j]); (EA[0] = 0, EA[1] = -th - kn, EA[2] = 0, eul(P, LEG_FT[j])); resolveBone(P, LEG_FT[j]); }
  { const sw = reduce ? 0 : Math.sin(t * 1.7 + G.seq) * .08, k = wr > 0 ? 1 : .001; (EA[0] = sw * .5, EA[1] = .12 + Q.bob * .1, EA[2] = 0, eul(P, BI.cape0)); P.scl[BI.cape0] = k; resolveBone(P, BI.cape0); (EA[0] = -sw, EA[1] = .1 + sw + (G.moving ? .15 : 0), EA[2] = 0, eul(P, BI.cape1)); resolveBone(P, BI.cape1); (EA[0] = sw, EA[1] = .12 - sw + (G.moving ? .2 : 0), EA[2] = 0, eul(P, BI.cape2)); resolveBone(P, BI.cape2); }
  writeSkin(P);
  const F = tr.frame, tier = env.tier || 'full', glow = reduce ? .8 : .7 + .3 * Math.sin(t * 6 + G.seq);
  F.emitK[0] = glow * (wr > 0 ? 2.2 : 1.3) * (1 - dis); F.emitK[1] = wr > 0 ? .6 + 1.4 * Q.swing : 0; F.emitK[2] = wr > 0 ? (reduce ? 1 : .8 + .4 * Math.sin(t * 5)) : 0; F.emitK[3] = .35; F.emitA[0] = 1; F.emitA[1] = 1; F.emitA[2] = 1; F.emitA[3] = .88; // the cape's smoke: dim and a little thin
  F.tier = tier; F.mesh = giantMesh(tier); F.skin = P.skin; F.alpha = clamp01(.25 + .75 * rise) * (1 - dis * dis); F.hit = 0;
  F.x = env.x; F.y = env.y; F.z = env.z; F.yaw = tr.yaw; F.scale = S; F.shadow = 1 - dis; F.air = 0; F.phase = dis > 0 ? 'fall' : G.wraith > 0 ? 'wraith' : G.slamT > 0 ? 'heavy' : G.bileT > 0 ? 'bile' : G.punchT > 0 ? 'punch' : G.moving ? 'walk' : 'idle'; F.contact = 0; F.cloud = false;
  return F;
}
