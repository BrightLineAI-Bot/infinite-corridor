// The Ancient Ankylosaurus in Close View (Tim, 2026-12-02): the same beast as its standard-view art (ankylo-render.ts) as a solid skinned body
// on the shared beast rig (close-view-beast-rig.ts), at the Wild Stegosaurus's and the Pachydomus's standard: one continuous hide lofted from
// the tail tip to the snout, low and very broad; its back a shell of bony plates in rows (each plate a low knobbed dome on the bone beneath
// it), pale spikes along the flanks and at the back corners of the skull, a great two-lobed club at the end of the tail, four short pillar
// legs, and over its small dark eyes long white eyebrows (their own bone, so they sway and droop as it moves). Its boulder is part of the
// body: a separate root bone (`boulder`) placed where the game's boulder rolls (e.ankyloFx.boulder), turning as it rolls, its cracks glowing
// when it is empowered. Two meshes: FLESH, and STONE (its statue: the same body in grey stone with its ribs showing through the cracked
// hide, lichened). It follows the pose contract the standard view reads (e.ankyloPose, ankyloAir, ankyloSpin, ankyloRide) through the
// standard view's own pose table (ANKYLO_POSES), crossfading between acts with the shared blendActs (ACT_BLEND.shared); nothing here
// reads attack timing or changes the game. No per-frame closures or allocation: scratch buffers at module scope, table reads hoisted.
// Its rocks in the air, falling stones, shards and the confusion tell of its Echo stand up as cards (drawAnkyloCloseFx).
import { ANKYLO_ART, ANKYLO_POSES, ankyloPoseName } from "./ankylo-render.js?v=r1453-6861577b291f";
import { ANKYLO } from "./ankylo.js?v=r1453-6861577b291f";
import {
  blendActs, ACT_BLEND, defineSkeleton, createPose, resetPose, setEuler, setOffset, resolveBone, boneLocalToWorld, writeSkin, poseAnimalLeg,
  createGait, stepGait, meshBuilder, clamp01, smooth, kick, wobble, TIER_DETAIL,
} from "./close-view-beast-rig.js?v=r1453-6861577b291f";

const hex = (s) => parseInt(s.slice(1), 16);
export const ANKYLO_RIG = Object.freeze({
  closeViewScale: 1.15,
  hip: .37, crouchDrop: .12, femur: .16, tibia: .13, hindCannon: .06, humerus: .15, radius: .12, foreCannon: .05, foot: .04, hipWidth: .3, shoulderWidth: .27,
  walk: Object.freeze({ stride: .5, stance: .66 }),
  settle: 6, stepAt: .09, stepTime: .32, turnRate: 3.2, attackTurnRate: 7, footLift: .1, bob: .014,
  blendMs: 160, deathMs: 2600, hitMs: 320, landMs: 520, spinLean: .12,
  breathe: Object.freeze({ rate: 1.2, chest: .01 }),
  // the tail's sideways swing (radians a bone, + to its right) by pose: the club wound back, then brought round
  swing: Object.freeze({ clubWind: -.32, club: .42, slingWind: -.24, sling: .38, batSet: -.3, bat: .44, slamRaise: 0, slam: 0 }),
  // exact side counts (ring segments) per tier for the lofts: the hide and the legs
  seg: Object.freeze({ hide: Object.freeze({ full: 22, balanced: 15, low: 9 }), leg: Object.freeze({ full: 12, balanced: 9, low: 6 }), }),
  // the plates: rows over the shell (`rows` rings of `perRow` round the upper body between `from` and `to` along it), fewer at lower tiers
  plates: Object.freeze({ full: Object.freeze({ along: 7, around: 4 }), balanced: Object.freeze({ along: 7, around: 4 }), low: Object.freeze({ along: 5, around: 3 }), from: -.52, to: .4 }),
  // the boulder's mesh is a unit sphere (its bone scaled by the boulder's radius); the statue's stone body stands at `statueScale`
  statueScale: 1.9,
  // the brows (head-local from the head bone: f forward, r out to the side (mirrored), z up; the eye at f .15, r .15, z .035): many thin
  // tapered strands of long eyebrow hair (two-sided cards, like the Questing Beast's fur). Their roots run along the brow ridge from the
  // inner end over the nose (`root[0]`, a gap between the two brows) out to the outer end (`root[2]`); each arches up `arch` and out, then
  // falls to its tip over the eye, its tip falling toward between `tipR` out (partly under its root) and `tipZ` high (shorter and longer by `vary`). Fewer, wider strands at lower tiers.
  brow: Object.freeze({
    root: Object.freeze([Object.freeze([.165, .07, .088]), Object.freeze([.155, .125, .092]), Object.freeze([.115, .175, .055])]),
    count: Object.freeze({ full: 32, balanced: 16, low: 7 }), width: Object.freeze({ full: .009, balanced: .013, low: .022 }),
    arch: .022, out: .018, ahead: .035, tipR: Object.freeze([.125, .2]), tipZ: Object.freeze([-.035, .0]), vary: .25,
  }),
});
const G0 = ANKYLO_RIG, A = ANKYLO_ART;
const KEYS = ["pitch", "head", "crouch", "tail", "curl", "rear", "tuck", "daze", "mouth"], K = KEYS.length;
const KI = Object.freeze(Object.fromEntries(KEYS.map((k, i) => [k, i])));
const POSE_VEC = Object.freeze(Object.fromEntries(Object.entries(ANKYLO_POSES).map(([n, p]) => [n, Float64Array.from(KEYS.map((k) => p[k] || 0))])));

// ------------------------------------------------------------------------------------------------ skeleton
// The trunk's bind spine (forward f, height u): hips at f -.22, a level broad back, the head carried low in front; the tail straight back.
const SPINE_AT = { pelvis: [-.22, .43], spine: [.05, .45], chest: [.32, .42], neck: [.55, .37], head: [.68, .35],
  tail1: [-.5, .42], tail2: [-.75, .39], tail3: [-1.0, .37], tail4: [-1.22, .35], tail5: [-1.42, .34] };
// The hide's sections, tail tip to the back of the head: [f, u (centre), half width, half height, bone a, bone b, weight on b].
const BODY = [
  [-1.52, .34, .0, .0, 'tail5'], [-1.5, .34, .03, .028, 'tail5'], [-1.42, .34, .045, .04, 'tail5'], [-1.3, .35, .06, .05, 'tail5', 'tail4', .5], [-1.18, .355, .075, .06, 'tail4'],
  [-1.05, .365, .095, .074, 'tail4', 'tail3', .5], [-.92, .38, .135, .1, 'tail3'], [-.8, .395, .17, .12, 'tail3', 'tail2', .5], [-.68, .408, .23, .145, 'tail2'],
  [-.56, .42, .27, .168, 'tail2', 'tail1', .5], [-.44, .43, .35, .198, 'tail1', 'pelvis', .5], [-.3, .44, .42, .222, 'pelvis'], [-.15, .445, .46, .234, 'pelvis', 'spine', .5],
  [0, .45, .48, .238, 'spine'], [.15, .445, .47, .232, 'spine', 'chest', .5], [.3, .43, .43, .218, 'chest'], [.42, .41, .34, .184, 'chest', 'neck', .5],
  [.52, .388, .22, .14, 'neck'], [.6, .374, .175, .118, 'neck', 'head', .5],
];
// The head continues the same hide: a broad low skull, a blunt beak.
const HEAD_ROWS = [[.68, .362, .2, .12, 'head'], [.75, .354, .2, .112, 'head'], [.82, .34, .17, .094, 'head'], [.88, .326, .125, .072, 'head'], [.925, .316, .08, .05, 'head'], [.95, .31, .035, .024, 'head'], [.96, .308, 0, 0, 'head']];
const HIDE = BODY.concat(HEAD_ROWS);
function sectionAt(f) { for (let i = 1; i < HIDE.length; i++) if (HIDE[i][0] >= f) { const a = HIDE[i - 1], b = HIDE[i], t = (f - a[0]) / (b[0] - a[0] || 1); return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, a[3] + (b[3] - a[3]) * t, t < .5 ? a[4] : (b[5] && b[6] >= .5 ? b[5] : b[4])]; } const z = HIDE[HIDE.length - 1]; return [z[1], z[2], z[3], z[4]]; }
const BONES = (() => {
  const W = {}, out = [], add = (name, parent, w) => { W[name] = w; const p = parent ? W[parent] : [0, 0, 0]; out.push({ name, parent, at: [w[0] - p[0], w[1] - p[1], w[2] - p[2]] }); };
  const S = (n) => [SPINE_AT[n][0], 0, SPINE_AT[n][1]];
  add('root', null, [0, 0, 0]); add('pelvis', 'root', S('pelvis')); add('spine', 'pelvis', S('spine')); add('chest', 'spine', S('chest'));
  add('neck', 'chest', S('neck')); add('head', 'neck', S('head')); add('jaw', 'head', [SPINE_AT.head[0] + .08, 0, SPINE_AT.head[1] - .07]);
  add('brow', 'head', [SPINE_AT.head[0] + .14, 0, SPINE_AT.head[1] + .06]);
  add('tail1', 'pelvis', S('tail1')); add('tail2', 'tail1', S('tail2')); add('tail3', 'tail2', S('tail3')); add('tail4', 'tail3', S('tail4')); add('tail5', 'tail4', S('tail5'));
  for (const [side, s] of [['L', -1], ['R', 1]]) {
    const hx = -.24, hz = G0.hip, hy = s * G0.hipWidth;
    add('thigh' + side, 'pelvis', [hx, hy, hz]); add('shin' + side, 'thigh' + side, [hx, hy, hz - G0.femur]); add('hock' + side, 'shin' + side, [hx, hy, hz - G0.femur - G0.tibia]); add('footH' + side, 'hock' + side, [hx, hy, hz - G0.femur - G0.tibia - G0.hindCannon]);
    const fx = .34, fz = G0.hip - .02, fy = s * G0.shoulderWidth;
    add('arm' + side, 'chest', [fx, fy, fz]); add('fore' + side, 'arm' + side, [fx, fy, fz - G0.humerus]); add('wrist' + side, 'fore' + side, [fx, fy, fz - G0.humerus - G0.radius]); add('footF' + side, 'wrist' + side, [fx, fy, fz - G0.humerus - G0.radius - G0.foreCannon]);
  }
  add('boulder', null, [0, 0, 0]); // its own root: placed where the game's boulder is (a unit sphere scaled by its radius)
  return out;
})();
export const ANKYLO_SKELETON = defineSkeleton(BONES);
const BI = ANKYLO_SKELETON.index;
const E_EYE = 1, E_LAVA = 2;
const LEGS = [ // gait order: hind left, fore left, hind right, fore right
  { top: 'thighL', mid: 'shinL', low: 'hockL', foot: 'footHL', hind: true, side: -1 },
  { top: 'armL', mid: 'foreL', low: 'wristL', foot: 'footFL', hind: false, side: -1 },
  { top: 'thighR', mid: 'shinR', low: 'hockR', foot: 'footHR', hind: true, side: 1 },
  { top: 'armR', mid: 'foreR', low: 'wristR', foot: 'footFR', hind: false, side: 1 },
];
const WALK_PHASE = [0, .25, .5, .75];
const TAIL = ['tail1', 'tail2', 'tail3', 'tail4', 'tail5'];
const TAIL_I = Int16Array.from(TAIL.map((n) => BI[n]));

// ------------------------------------------------------------------------------------------------ the meshes
let PALETTE = null;
const palette = () => PALETTE ||= Object.fromEntries(Object.entries(A).filter(([, v]) => typeof v === 'string' && v[0] === '#').map(([k, v]) => [k, hex(v)]));
const lerpHex = (a, b, t) => { t = Math.max(0, Math.min(1, t)); const ch = (sh) => Math.round(((a >> sh) & 255) + ((((b >> sh) & 255) - ((a >> sh) & 255)) * t)); return (ch(16) << 16) | (ch(8) << 8) | ch(0); };
const at = (bone, p) => { const i = BI[bone] * 3, w = ANKYLO_SKELETON.bindWorld; return [p[0] - w[i], p[1] - w[i + 1], p[2] - w[i + 2]]; };
// The colours a form paints: flesh (earth-brown over a sand belly) or stone (grey, its top paler, lichen on the shell).
// `bone` (the Bonewild, dino-wilds.ts `dinoBones`): the same body in old ivory bone, its ribs bare, an ember in the socket.
function formColors(stone, bone = false) {
  const C = palette();
  if (bone) return { hide: C.bone, hideLight: C.boneLight, hideDark: C.boneDark, belly: C.boneLight, plate: C.boneDark, plateLight: C.bone, knob: C.boneLight, spike: C.boneLight, spikeDark: C.boneDark, club: C.boneDark, clubLight: C.bone,
    brow: C.boneLight, browShade: C.bone, eye: C.boneGlow, mouth: C.boneDeep, claw: C.bone, rib: C.boneDeep, lichen: C.boneDark };
  return stone ? { hide: C.stone, hideLight: C.stoneLight, hideDark: C.stoneDark, belly: C.stoneLight, plate: C.stoneDark, plateLight: C.stone, knob: C.stoneLight, spike: C.stoneLight, spikeDark: C.stoneDark, club: C.stoneDark, clubLight: C.stone,
    brow: C.stoneLight, browShade: C.stone, eye: C.stoneDeep, mouth: C.stoneDeep, claw: C.stone, rib: C.stoneLight, lichen: C.lichen }
    : { hide: C.hide, hideLight: C.hideLight, hideDark: C.hideDark, belly: C.belly, plate: C.plate, plateLight: C.plateLight, knob: C.knob, spike: C.spike, spikeDark: C.spikeDark, club: C.club, clubLight: C.clubLight,
      brow: C.brow, browShade: C.browShade, eye: C.eye, mouth: C.mouth, claw: C.claw, rib: C.knob, lichen: C.lichen };
}
function buildMesh(tier, form) {
  const stone = form === 'stone', boneForm = form === 'bone', C = formColors(stone, boneForm), P = palette(), B = meshBuilder(ANKYLO_SKELETON, TIER_DETAIL[tier]), low = tier === 'low', full = tier === 'full';
  // the hide: darker along the top (under the plates), a sand belly blended up the flanks; in stone, grey with lichen patches on top
  const tone = (i, k, st) => { const f = HIDE[i][0]; let c = lerpHex(C.hide, C.hideDark, Math.max(0, st) * .35);
    const mot = Math.sin(f * 23 + k * 1.9) * Math.sin(f * 11 - k * 2.7); // old, weathered hide: soft mottling, continuous along the body
    if (mot > .35) c = lerpHex(c, mot > .7 ? C.hideLight : C.hideDark, .35);
    if (st > .8) c = lerpHex(c, C.hideLight, .25); // sun-bleached along the spine
    c = lerpHex(c, C.belly, smooth(clamp01((-.05 - st) / .6)));
    if (stone && st > .4 && ((i * 5 + k * 3) % 7 === 0)) c = lerpHex(c, C.lichen, .55);
    if (boneForm && ((i * 3 + k * 5) % 4 === 0)) c = lerpHex(c, C.mouth, .55); // the gaps between the bones
    if (f > .85 && st < 0) c = lerpHex(c, C.mouth, .2);
    return c; };
  B.color(C.hide).loft({ seg: G0.seg.hide[tier], sections: HIDE.map(([f, u, rx, rz, a, b, w]) => ({ at: [f, 0, u], rx, rz, bones: [a, b ?? a, w || 0] })), tone });
  // the plates: rows of low domed scutes across the shell, each with a pale knob, on the bone under it; largest along the spine
  const PL = G0.plates[tier];
  for (let i = 0; i < PL.along; i++) { const f = G0.plates.from + (G0.plates.to - G0.plates.from) * i / (PL.along - 1), [u, rx, rz, bone] = sectionAt(f);
    for (let j = 0; j < PL.around; j++) { const th = Math.PI * (.5 + (j - (PL.around - 1) / 2) * (.78 / Math.max(1, (PL.around - 1) / 2)) * .5), side = Math.cos(th), up = Math.sin(th);
      const px = f + (j % 2 ? .02 : -.02), py = side * rx * .98, pz = u + up * rz * .98, size = (.055 + .025 * up) * (1 - Math.abs(f + .05) * .35), n = [0, side, up];
      B.bone(bone).color(lerpHex(C.plateLight, C.knob, j % 2 ? .15 : .4)).ellipsoid({ at: at(bone, [px, py, pz]), radius: [size * 1.15, size, size * .5], F: [1, 0, 0], U: n, rings: low ? 2 : 3, seg: low ? 5 : 6 });
      if (!low && !boneForm) B.color(C.knob).lathe({ at: at(bone, [px + n[0] * size * .3, py + n[1] * size * .3, pz + n[2] * size * .3]), F: n, rings: [[0, size * .42], [size * .5, size * .12]], seg: 5, caps: false }); } }
  // the flank spikes: pale horns along the lower rim of the shell, pointing out and a little down and back; bigger over the shoulders
  const NS = low ? 4 : full ? 7 : 5;
  for (let i = 0; i < NS; i++) { const f = -.5 + .88 * i / (NS - 1), [u, rx, rz, bone] = sectionAt(f), len = .1 + .05 * Math.sin(Math.PI * i / (NS - 1)) + (i === NS - 1 ? .04 : 0);
    for (const s of [-1, 1]) { const base = at(bone, [f, s * rx * .92, u - rz * .25]), dir = [-.25, s, -.3];
      B.bone(bone).color(C.spike).lathe({ at: base, F: dir, rings: [[0, .035], [len, .003]], seg: low ? 4 : 6, caps: false }); } }
  // the tail's spikes down each side, and the club: two great lobes and a front knob, knobbled
  for (let i = 0; i < (low ? 2 : 4); i++) { const f = -.62 - i * .19, [u, rx, , bone] = sectionAt(f); for (const s of [-1, 1]) B.bone(bone).color(C.spike).lathe({ at: at(bone, [f, s * rx * .9, u + .01]), F: [-.4, s, .1], rings: [[0, .024], [.07 - i * .008, .002]], seg: low ? 3 : 5, caps: false }); }
  B.bone('tail5');
  for (const s of [-1, 1]) B.color(lerpHex(C.club, C.knob, .35)).ellipsoid({ at: at('tail5', [-1.5, s * .1, .41]), radius: [.16, .13, .1], rings: low ? 4 : 6, seg: low ? 7 : 10 });
  B.color(C.clubLight).ellipsoid({ at: at('tail5', [-1.43, 0, .42]), radius: [.075, .07, .06], rings: low ? 3 : 4, seg: low ? 6 : 8 });
  if (!low) for (let i = 0; i < (full ? 10 : 6); i++) { const a = i / (full ? 10 : 6) * Math.PI * 2, s = i % 2 ? 1 : -1; B.color(C.knob).ellipsoid({ at: at('tail5', [-1.5 + Math.cos(a) * .1, s * (.1 + .12 * Math.abs(Math.sin(a))), .41 + Math.sin(a) * .085]), radius: [.034, .034, .03], rings: 2, seg: 5 }); }
  // the head: horns at the back corners of the skull (one up, one down a side), knobs on the skull, the eyes, the eyebrows, the jaw
  B.bone('head'); const HD = SPINE_AT.head, hb = (f, r, u) => at('head', [HD[0] + f, r, HD[1] + u]);
  for (const s of [-1, 1]) {
    B.color(C.spike).lathe({ at: hb(.02, s * .15, .06), F: [-.6, s * .55, .4], rings: [[0, .03], [.09, .003]], seg: low ? 4 : 6, caps: false });
    B.color(C.spike).lathe({ at: hb(.04, s * .16, -.02), F: [-.5, s * .6, -.45], rings: [[0, .026], [.075, .003]], seg: low ? 4 : 6, caps: false });
    if (!low) for (let i = 0; i < 3; i++) B.color(C.knob).ellipsoid({ at: hb(.04 + i * .07, s * (.06 - i * .012), .1 - i * .018), radius: [.024, .022, .016], rings: 2, seg: 5 });
    B.color(C.eye, stone ? 0 : E_EYE).ellipsoid({ at: hb(.15, s * .15, .035), radius: [.014, .008, stone ? .004 : .011], rings: 2, seg: 5 }); // under the brows
  }
  // the eyebrows (Tim, 2026-12-02: long eyebrows that fall down, hanging over its eyes like Snuffleupagus's and hiding them): on their own
  // bone, many thin tapered strands of pale hair from the brow ridge, arching out a little and falling over the eye; each a two-sided card
  // in three pieces (root, arch, tip), its shade and length varied by a hash
  { B.bone('brow'); const BT = ANKYLO_RIG.brow, n = BT.count[tier], w0 = BT.width[tier], R0 = BT.root, bb = (f, r, u) => at('brow', [HD[0] + f, r, HD[1] + u]);
    const card = (p, q, wp, wq, side) => [[p[0] + side[0] * wp, p[1] + side[1] * wp, p[2] + side[2] * wp], [p[0] - side[0] * wp, p[1] - side[1] * wp, p[2] - side[2] * wp], [q[0] - side[0] * wq, q[1] - side[1] * wq, q[2] - side[2] * wq], [q[0] + side[0] * wq, q[1] + side[1] * wq, q[2] + side[2] * wq]];
    for (const s of [-1, 1]) for (let j = 0; j < n; j++) {
      const k = (j + .5) / n, h = ((((j * 2654435761) ^ (s > 0 ? 40503 : 0)) >>> 0) % 1000) / 1000, h2 = ((((j * 73856093) ^ 19349663) >>> 0) % 1000) / 1000;
      const seg = k < .5 ? 0 : 1, t = k < .5 ? k * 2 : k * 2 - 1, A0 = R0[seg], A1 = R0[seg + 1];
      const root = [A0[0] + (A1[0] - A0[0]) * t, A0[1] + (A1[1] - A0[1]) * t, A0[2] + (A1[2] - A0[2]) * t];
      const len = 1 + (h - .5) * 2 * BT.vary, tip = [root[0] + BT.ahead * (.6 + .8 * h2), root[1] * .4 + (BT.tipR[0] + (BT.tipR[1] - BT.tipR[0]) * k) * .6, root[2] + (BT.tipZ[0] + (BT.tipZ[1] - BT.tipZ[0]) * h2 - root[2]) * len];
      tip[1] = Math.max(tip[1], root[1] + BT.out * .5);
      const mid = [root[0] + (tip[0] - root[0]) * .3, root[1] + (tip[1] - root[1]) * .3 + BT.out * (.3 + .7 * k), root[2] + BT.arch * (1 - .4 * k)];
      const low2 = [root[0] + (tip[0] - root[0]) * .7, tip[1] + BT.out * .3, root[2] + (tip[2] - root[2]) * .6];
      const P = [root, mid, low2, tip].map((p) => bb(p[0], s * p[1], p[2])), wv = w0 * (.8 + .4 * h2);
      // each card faces forward over the inner brow and outward over the outer end (so the hair covers the eye from the front and the side)
      const d = [P[3][0] - P[0][0], P[3][1] - P[0][1], P[3][2] - P[0][2]], nf = [1 - k * .7, s * (.2 + k * .8), 0];
      const sv = [d[1] * nf[2] - d[2] * nf[1], d[2] * nf[0] - d[0] * nf[2], d[0] * nf[1] - d[1] * nf[0]], sl = Math.hypot(sv[0], sv[1], sv[2]) || 1, side = [sv[0] / sl, sv[1] / sl, sv[2] / sl];
      B.color(lerpHex(C.brow, C.browShade, h < .3 ? .7 : h > .8 ? 0 : .25));
      for (const [a, b, wa, wb] of [[P[0], P[1], wv, wv * .8], [P[1], P[2], wv * .8, wv * .5]]) { const q = card(a, b, wa, wb, side); B.poly(q); B.poly([q[3], q[2], q[1], q[0]]); }
      { const a = P[2], wa = wv * .5, q = [[a[0] + side[0] * wa, a[1] + side[1] * wa, a[2] + side[2] * wa], [a[0] - side[0] * wa, a[1] - side[1] * wa, a[2] - side[2] * wa], P[3]]; B.poly(q); B.poly([q[2], q[1], q[0]]); }
    } }
  // the bony collars over the neck (two half-rings of plates), each plate with a pale keel
  for (const [f, bone] of low ? [[.54, 'neck']] : [[.5, 'neck'], [.58, 'neck']]) { const [u, rx, rz] = sectionAt(f);
    for (let k = 0; k < (low ? 3 : 5); k++) { const th = Math.PI * (.12 + .76 * k / ((low ? 3 : 5) - 1)), n = [0, Math.cos(th), Math.sin(th)];
      B.bone(bone).color(C.plate).ellipsoid({ at: at(bone, [f, n[1] * rx * 1.02, u + n[2] * rz * 1.02]), radius: [.03, .045, .02], F: [1, 0, 0], U: n, rings: 2, seg: low ? 4 : 5 });
      if (!low) B.color(C.knob).lathe({ at: at(bone, [f, n[1] * rx * 1.08, u + n[2] * rz * 1.08]), F: n, rings: [[0, .018], [.03, .004]], seg: 4, caps: false }); } }
  { const J = ANKYLO_SKELETON.bindWorld, j = BI.jaw * 3; B.bone('jaw');
    B.color(C.hideDark).loft({ seg: low ? 6 : 8, sections: [[-.04, .0, .13, .04], [.06, -.004, .11, .034], [.14, -.006, .075, .024], [.2, -.004, .03, .012], [.215, -.003, .004, .003]].map(([f, u, rx, rz]) => ({ at: [J[j] + f, 0, J[j + 2] + u], rx, rz, bones: ['jaw', 'jaw', 0] })),
      tone: (i, k, st) => st > .3 ? C.mouth : lerpHex(C.hideDark, C.belly, .35) }); }
  // stone: the ribs show through the cracked hide along the flanks
  if (stone || boneForm) for (let i = 0, n = low ? (boneForm ? 1 : 2) : boneForm && full ? 5 : 6; i < n; i++) { const f = -.3 + i * (low ? .36 : .12), /* the bone form within BEAST_SLOT.triangles: smooth plates (no knob caps), one rib a side on low */ [u, rx, rz, bone] = sectionAt(f);
    for (const s of [-1, 1]) { const pts = []; for (let k = 0; k < 4; k++) { const th = Math.PI * (.35 - k * .22); pts.push([f + .01 * k, s * Math.cos(th) * rx * 1.01, u + Math.sin(th) * rz * 1.01]); }
      B.color(C.rib).loft({ seg: 4, minSeg: 4, sections: pts.map((p) => ({ at: p, rx: .016, rz: .016, bones: [bone, bone, 0] })) }); } }
  // Legs: short pillars of hide from inside the body to broad round feet with blunt claws.
  const HIND = [[.08, .13, .14, 'p'], [0, .135, .145, 'p', 't', .5], [-.08, .125, .13, 't'], [-.18, .1, .105, 't', 'm', .5], [-.28, .085, .088, 'm'], [-.36, .08, .082, 'm', 'l', .5], [-.41, .085, .084, 'l']];
  const FORE = [[.06, .115, .12, 'p'], [0, .12, .125, 'p', 't', .5], [-.08, .11, .115, 't'], [-.17, .09, .094, 't', 'm', .5], [-.27, .078, .08, 'm'], [-.33, .075, .076, 'm', 'l', .5], [-.37, .08, .078, 'l']];
  for (const L of LEGS) {
    const W = ANKYLO_SKELETON.bindWorld, t = BI[L.top] * 3, x = W[t], y = W[t + 1], z = W[t + 2], parent = L.hind ? 'pelvis' : 'chest', rows0 = L.hind ? HIND : FORE;
    const rows = rows0.filter((_, i) => !low || i % 2 === 0 || i === rows0.length - 1);
    B.color(C.hide).loft({ seg: G0.seg.leg[tier], up: [1, 0, 0], sections: rows.map(([u, rx, rz, a, b, w]) => ({ at: [x, y, z + u], rx, rz, bones: [a === 'p' ? parent : a === 't' ? L.top : a === 'm' ? L.mid : L.low, (b ?? a) === 'p' ? parent : (b ?? a) === 't' ? L.top : (b ?? a) === 'm' ? L.mid : L.low, w || 0] })),
      tone: (i, k, st) => lerpHex(C.hide, C.hideDark, Math.max(0, -st) * .3 + i * .04) });
    B.bone(L.foot).color(lerpHex(C.hide, C.hideDark, .4)).ellipsoid({ at: [.012, 0, .02], radius: [.1, .095, .04], rings: 3, seg: low ? 6 : 9 });
    for (let c = 0; c < (low ? 2 : 3); c++) { const s = low ? (c ? .5 : -.5) : c - 1; B.color(C.claw).lathe({ at: [.08, s * .045, .012], F: [1, s * .3, -.3], rings: [[0, .018], [.035, .004]], seg: low ? 3 : 5, caps: false }); }
  }
  // the boulder (its own root bone, a unit sphere): rough stone, a few knots on it, and seams of fire (lit only when empowered)
  if (!stone) { B.bone('boulder');
    B.color(P.rock).ellipsoid({ at: [0, 0, 0], radius: [1, .96, .98], rings: low ? 6 : full ? 8 : 7, seg: low ? 9 : full ? 13 : 11 });
    for (let i = 0; i < (low ? 4 : 9); i++) { const a = i * 2.39996, z = 1 - 2 * (i + .5) / (low ? 4 : 9), r = Math.sqrt(1 - z * z); B.color(i % 2 ? P.rockDark : P.rockLight).ellipsoid({ at: [Math.cos(a) * r * .9, Math.sin(a) * r * .9, z * .9], radius: [.32, .28, .26], rings: 2, seg: 5 }); }
    for (let i = 0; i < (low ? 4 : 8); i++) { const a = i * 1.7 + .4, z = Math.sin(i * 2.3) * .75, r = Math.sqrt(1 - z * z); B.color(i % 2 ? P.lava : P.lavaHot, E_LAVA).ellipsoid({ at: [Math.cos(a) * r * .99, Math.sin(a) * r * .99, z * .99], radius: [.36, .08, .07], F: [-Math.sin(a), Math.cos(a), 0], U: [Math.cos(a) * r, Math.sin(a) * r, z], rings: 2, seg: 4 }); } }
  return B.done();
}
const MESHES = new Map();
function meshFor(tier, form) { const k = `${form}:${tier}`; let m = MESHES.get(k); if (!m) { m = buildMesh(tier, form); MESHES.set(k, m); } return m; }
export function ankyloMesh(tier = 'full', foe = null) { return meshFor(tier, foe?.dinoBones ? 'bone' : 'flesh'); } // the Bonewild's bone form (dino-wilds.ts)
export function ankyloStatueMesh(tier = 'full') { return meshFor(tier, 'stone'); }

// ------------------------------------------------------------------------------------------------ the track
export function createAnkyloTrack(kind = 'ankylo') {
  return {
    pose: createPose(ANKYLO_SKELETON),
    gait: createGait(LEGS.map((L, k) => ({ side: L.side * (L.hind ? G0.hipWidth : G0.shoulderWidth), fore: L.hind ? -.24 : .34, phase: WALK_PHASE[k] }))),
    v: new Float64Array(K), shown: new Float64Array(K), from: new Float64Array(K), key: '', blendAt: -Infinity, blendFor: 0,
    yaw: NaN, at: NaN, hp: NaN, hitAt: -Infinity, hitSide: 1, airWas: 0, landAt: -Infinity, landHard: 0, deathAt: null, deathDir: 1, x: 0, y: 0, z: 0, swing: 0, spin: 0, lookAt: NaN,
    frame: { kind, tier: 'full', mesh: null, skin: null, boneCount: ANKYLO_SKELETON.count, alpha: 1, hit: 0, emitK: new Float32Array(4), emitA: new Float32Array(4),
      x: 0, y: 0, z: 0, yaw: 0, scale: 1, shadow: 1, air: 0, feet: new Float64Array(8), phase: '', contact: 0, cloud: false },
  };
}
const H = new Float64Array(3), T = new Float64Array(3), LEGBONES = new Int16Array(4), LENS = new Float64Array(3), TMP = [0, 0, 0];
const STILL_FX = { on: false, x: 0, y: 0, r: 0, spin: 0, hot: false, live: false, vx: 0, vy: 0 };
// The skeleton posed from the eased pose vector V (tr.shown) at (x, y, z), facing `yaw`. Shared by the beast and its statue.
function poseBody(tr, e, x, y, z, yaw, S, t, reduce, dead, death, name, hit, land, stone) {
  const P = tr.pose, G = ANKYLO_RIG, V = tr.shown, moving = stone ? 0 : tr.gait.moving, cyc = tr.gait.phase * Math.PI * 2, cf = Math.cos(yaw), sf = Math.sin(yaw);
  const daze = V[KI.daze] > 0 && !reduce ? V[KI.daze] * Math.sin(t * 7) : 0, roll = dead ? 1.2 * smooth((death - .2) / .35) * tr.deathDir : 0;
  resetPose(P);
  setEuler(P, BI.root, yaw + tr.spin, 0, roll + (tr.spin ? Math.sin(tr.spin * 2) * G.spinLean : 0)); P.scl[BI.root] = S; resolveBone(P, BI.root, x, y, z);
  const bob = moving * G.bob * (.5 - .5 * Math.cos(cyc * 2)), breathe = reduce || stone ? 0 : Math.sin(t * Math.PI * 2 * G.breathe.rate / 3), pitch = V[KI.pitch] + daze * .05, rear = V[KI.rear];
  setOffset(P, BI.pelvis, 0, reduce ? 0 : moving * .012 * Math.sin(cyc), -V[KI.crouch] * G.crouchDrop - bob - .03 * Math.abs(hit) - .06 * land - (dead ? .22 * smooth(death / .3) : 0));
  setEuler(P, BI.pelvis, reduce ? 0 : -moving * .03 * Math.sin(cyc), -pitch - rear * .18, daze * .04); resolveBone(P, BI.pelvis);
  let look = 0; if (tr.lookAt === tr.lookAt) look = tr.lookAt; // (NaN: no target)
  setEuler(P, BI.spine, 0, 0, 0); resolveBone(P, BI.spine);
  setEuler(P, BI.chest, 0, -rear * .12 - .02 * land, 0); P.scl[BI.chest] = 1 + breathe * G.breathe.chest; resolveBone(P, BI.chest);
  const head = V[KI.head] + .25 * hit;
  setEuler(P, BI.neck, look * .45, -head * .4, 0); resolveBone(P, BI.neck);
  setEuler(P, BI.head, look * .3 + (reduce || stone ? 0 : .015 * wobble(t * .6, 7)), -head * .35, -hit * .2 * tr.hitSide + daze * .1); resolveBone(P, BI.head);
  setEuler(P, BI.jaw, 0, .55 * clamp01(V[KI.mouth] + (dead ? .2 : 0)), 0); resolveBone(P, BI.jaw);
  const sway = reduce || stone ? 0 : .06 * Math.sin(t * 1.3) + moving * .05 * Math.sin(cyc * 2);
  setEuler(P, BI.brow, 0, -sway + head * .7, 0); resolveBone(P, BI.brow); // the brows droop and sway; they keep hanging down as it lifts its head (never sticking up like horns)
  // the tail: raised (and curled forward over the back for the sling), swung round for the club, a slow sway at rest
  const lift = V[KI.tail], curl = V[KI.curl];
  for (let i = 0; i < 5; i++) { const w = (i + 1) / 5, sw = (reduce || stone ? 0 : (.05 * Math.sin(t * 1.5 - i * .6) * w + moving * .04 * Math.sin(cyc + i * .5))) + tr.swing * (i < 2 ? .7 : 1);
    setEuler(P, TAIL_I[i], sw, -(lift * (i < 2 ? .3 : .16) + curl * (i < 1 ? .1 : .32)) + (i === 0 ? pitch * .7 : 0) - .03 * land, 0); resolveBone(P, TAIL_I[i]); }
  // legs: planted by the gait; tucked under in the air; the forelegs lifted as it rears
  for (let k = 0; k < 4; k++) {
    const L = LEGS[k], top = BI[L.top], hi = top * 3, footH = (G.foot + .01) * S, len = (L.hind ? G.femur + G.tibia + G.hindCannon : G.humerus + G.radius + G.foreCannon) * S;
    resolveBone(P, top); H[0] = P.wp[hi]; H[1] = P.wp[hi + 1]; H[2] = P.wp[hi + 2];
    const lift2 = stone ? 0 : tr.gait.out[k * 4 + 2]; let fx = stone ? 0 : tr.gait.out[k * 4], fy = stone ? 0 : tr.gait.out[k * 4 + 1], fz = z + footH + lift2 * G.footLift * S;
    const body = L.hind ? 'pelvis' : 'chest', bi = BI[body] * 3, jf = ANKYLO_SKELETON.bindWorld[hi] - ANKYLO_SKELETON.bindWorld[bi], ju = ANKYLO_SKELETON.bindWorld[hi + 2] - ANKYLO_SKELETON.bindWorld[bi + 2], sd = L.side * (L.hind ? G.hipWidth : G.shoulderWidth);
    if (stone) { const p = boneLocalToWorld(P, body, jf, sd, ju - len / S * 1.02, TMP); fx = p[0]; fy = p[1]; fz = z + footH; }
    const tuck = V[KI.tuck]; if (tuck > .01) { const p = boneLocalToWorld(P, body, jf + (L.hind ? .1 : -.06), sd, ju - len / S * .55, TMP); fx += (p[0] - fx) * tuck; fy += (p[1] - fy) * tuck; fz += (p[2] - fz) * tuck; }
    if (!L.hind && rear > .01) { const p = boneLocalToWorld(P, body, jf + .16, sd, ju - .2, TMP); fx += (p[0] - fx) * rear; fy += (p[1] - fy) * rear; fz += (p[2] - fz) * rear; }
    if (dead) { const p = boneLocalToWorld(P, 'root', L.hind ? -.24 : .34, L.side * .3, G.foot + .14 * smooth(death / .3), T); fx = p[0]; fy = p[1]; fz = p[2]; }
    T[0] = fx; T[1] = fy; T[2] = fz;
    const bend = Math.min(1, lift2 * .9 + Math.max(tuck, L.hind ? 0 : rear) * .8);
    LEGBONES[0] = top; LEGBONES[1] = BI[L.mid]; LEGBONES[2] = BI[L.low]; LEGBONES[3] = BI[L.foot];
    LENS[0] = (L.hind ? G.femur : G.humerus) * S; LENS[1] = (L.hind ? G.tibia : G.radius) * S; LENS[2] = (L.hind ? G.hindCannon : G.foreCannon) * S;
    poseAnimalLeg(P, LEGBONES, H, T, LENS, cf, sf, L.hind, bend, lift2 > 0 ? -.4 * lift2 : 0, L.hind ? -.06 - .4 * bend : .02 + .8 * bend);
    tr.frame.feet[k * 2] = stone ? 1 : tr.gait.out[k * 4 + 3]; tr.frame.feet[k * 2 + 1] = lift2;
  }
}
// The boulder's bone: where the game's boulder stands (on the ground, its radius up), turned by its roll about the axis across its path.
function poseBoulder(P, b, groundZ, reduce, hx, hy) {
  const i = BI.boulder;
  if (!b || !b.on) { P.scl[i] = .001; setEuler(P, i, 0, 0, 0); resolveBone(P, i, hx, hy, groundZ + .3); return 0; } // none: folded away inside the body
  const r = Math.max(.05, b.r), grow = b.live ? 1 : smooth(clamp01(b.grow));
  const head = Math.atan2(b.vy || 0, b.vx || 1e-9);
  setEuler(P, i, head, reduce ? 0 : b.spin, 0); P.scl[i] = r * (.4 + .6 * grow); resolveBone(P, i, b.x + .5, b.y + .75, groundZ + r * (.25 + .7 * grow));
  return b.hot ? 1 : 0;
}
export function sampleAnkylo(tr, e, env) {
  const now = env.now, reduce = !!env.reduce, S = Math.max(.25, Math.min(6, Number(env.scale) || 1)), G = ANKYLO_RIG;
  const gapMs = Number.isFinite(tr.at) ? now - tr.at : Infinity, dt = Number.isFinite(gapMs) ? Math.min(.1, Math.max(0, gapMs / 1000)) : 0; tr.at = now;
  const dead = !!env.dead;
  if (dead && tr.deathAt == null) tr.deathAt = now;
  if (!dead) { tr.deathAt = null; tr.x = env.x; tr.y = env.y; tr.z = env.z; }
  const death = tr.deathAt == null ? 0 : (now - tr.deathAt) / G.deathMs;
  if (death >= 1) return null;
  const x = tr.x, y = tr.y, t = reduce ? 0 : now / 1000, name = dead ? 'dead' : ankyloPoseName(e) || 'idle';
  // the act's pose, crossfaded from the one last shown (the shared blend)
  blendActs(tr, name, POSE_VEC[name] || POSE_VEC.idle, K, now, gapMs, G.blendMs, false, ACT_BLEND.shared);
  const swingWant = G.swing[name] || 0; tr.swing = reduce || !(dt > 0) || !Number.isFinite(tr.yaw) ? swingWant : tr.swing + (swingWant - tr.swing) * Math.min(1, dt * 14);
  const air = dead ? 0 : Math.max(0, Number(e.ankyloAir) || 0);
  // facing: where it heads (the game turns it), else where it goes; standing, the Wayfarer
  const dx = env.x - tr.gait.x, dy = env.y - tr.gait.y, h = e.ankyloHeading; let aim = tr.yaw;
  if (h && (h.x * h.x + h.y * h.y) > 1e-4) aim = Math.atan2(h.y, h.x);
  else if (Number.isFinite(dx) && Math.sqrt(dx * dx + dy * dy) > .004 * Math.max(1, dt * 60)) aim = Math.atan2(dy, dx);
  if (!Number.isFinite(aim)) aim = e.facingX < 0 ? Math.PI : 0;
  const first = !Number.isFinite(tr.yaw); if (first) tr.yaw = aim;
  if (!dead) { const delta = Math.atan2(Math.sin(aim - tr.yaw), Math.cos(aim - tr.yaw)), attacking = !!e.pack?.attack || !!e.ankyloPose; tr.yaw += Math.max(-1, Math.min(1, dt * (attacking ? G.attackTurnRate : G.turnRate))) * delta; }
  tr.spin = dead || reduce ? 0 : Number(e.ankyloSpin) || 0;
  const yaw = tr.yaw, cf = Math.cos(yaw), sf = Math.sin(yaw);
  tr.lookAt = NaN; if (env.target && !dead) { const a = Math.atan2(env.target.y - y, env.target.x - x) - yaw; tr.lookAt = Math.max(-.6, Math.min(.6, Math.atan2(Math.sin(a), Math.cos(a)))) * .5; }
  if (!dead && Number.isFinite(tr.hp) && e.hp < tr.hp) { tr.hitAt = now; const px = env.target?.x ?? x, py = env.target?.y ?? y; tr.hitSide = Math.sign((px - x) * -sf + (py - y) * cf) || 1; }
  tr.hp = e.hp;
  if (tr.airWas > .1 && air <= .1) { tr.landAt = now; tr.landHard = Math.min(1, tr.airWas / 2 + .3); }
  tr.airWas = air;
  if (dead && death < 1e-9) { const px = env.target?.x ?? x, py = env.target?.y ?? y; tr.deathDir = (px - x) * -sf + (py - y) * cf > 0 ? -1 : 1; }
  const hitT = (now - tr.hitAt) / 1000, hit = hitT < G.hitMs / 1000 ? kick(hitT, 16, 10) : 0, landT = (now - tr.landAt) / 1000, land = landT < G.landMs / 1000 ? Math.max(0, kick(landT, 8, 6)) * tr.landHard : 0;
  for (let k = 0; k < 4; k++) { tr.gait.side[k] = LEGS[k].side * (LEGS[k].hind ? G.hipWidth : G.shoulderWidth) * S; tr.gait.fore[k] = (LEGS[k].hind ? -.24 : .34) * S; }
  const still = (!!e.pack?.attack && name !== 'walk') || air > .1 || dead || e.fleeFade != null || !!e.ankyloRide;
  stepGait(tr.gait, env.x, env.y, yaw, now, { stride: G.walk.stride * S, stance: G.walk.stance, settle: G.settle, still, snapDistance: 3 * S, stepAt: G.stepAt * S, stepTime: G.stepTime, maxStepping: 2 });
  poseBody(tr, e, x, y, env.z + air, yaw, S, t, reduce, dead, death, name, hit, land, false);
  const hot = poseBoulder(tr.pose, dead ? null : e.ankyloFx?.boulder || STILL_FX, env.z, reduce, x, y);
  writeSkin(tr.pose);
  const F = tr.frame, life = dead ? Math.max(0, 1 - death * 2) : 1;
  F.emitK[0] = life * (e.pack?.attack ? 1.2 : .9); F.emitK[1] = hot ? 1.4 + (reduce ? 0 : .4 * Math.sin(t * 9)) : 0; F.emitK[2] = 0; F.emitK[3] = 0; // channel 1: the eyes; channel 2 (E_LAVA): the empowered boulder's seams
  F.emitA[0] = 1; F.emitA[1] = 1; F.emitA[2] = 1; F.emitA[3] = 1;
  F.tier = env.tier || 'full'; F.mesh = ankyloMesh(F.tier); F.skin = tr.pose.skin; F.alpha = e.fleeFade != null ? clamp01(e.fleeFade) * (dead ? 1 - clamp01((death - .82) / .18) : 1) : dead ? 1 - clamp01((death - .82) / .18) : 1;
  F.hit = Math.max(0, Math.min(1, Number(e.hitFlash) || 0)) * .8 + Math.max(0, hit) * .4;
  F.x = x; F.y = y; F.z = env.z; F.yaw = yaw; F.scale = S; F.air = air; F.shadow = 1 - Math.min(.6, air / (3 * S)); F.phase = name; F.contact = 0; F.cloud = false;
  return F;
}
export const ankyloBone = (tr, name) => { const i = BI[name]; return [tr.pose.wp[i * 3], tr.pose.wp[i * 3 + 1], tr.pose.wp[i * 3 + 2]]; };

// ------------------------------------------------------------------------------------------------ the statue (ankylo-calm.ts)
// Its stone body at rest where it fell: posed once per frame from its record (x, y, yaw), never moving. `rec`: the statue object.
const STATUE_E = { kind: 'ankylo', hp: 1, pack: null, ankyloPose: null, ankyloAir: 0, ankyloSpin: 0, facingX: 1 };
export function createAnkyloStatueTrack() { const tr = createAnkyloTrack('ankyloStatue'); tr.shown.fill(0); tr.key = 'stone'; return tr; }
export function sampleAnkyloStatue(tr, o, env) {
  const S = Math.max(.25, Math.min(6, Number(env.scale) || 1)), yaw = Number.isFinite(o.yaw) ? o.yaw : o.facing === -1 ? Math.PI : 0;
  tr.shown.fill(0); tr.shown[KI.crouch] = .45; tr.shown[KI.head] = -.25; tr.shown[KI.tail] = -.1; tr.spin = 0; tr.swing = -.12; tr.lookAt = NaN; tr.gait.moving = 0;
  poseBody(tr, STATUE_E, env.x, env.y, env.z, yaw, S, 0, true, false, 0, 'stone', 0, 0, true);
  poseBoulder(tr.pose, null, env.z, true, env.x, env.y); writeSkin(tr.pose);
  const F = tr.frame; F.emitK[0] = 0; F.emitK[1] = 0; F.emitK[2] = 0; F.emitK[3] = 0; F.emitA.fill(1);
  F.tier = env.tier || 'full'; F.mesh = ankyloStatueMesh(F.tier); F.skin = tr.pose.skin; F.alpha = 1; F.hit = 0;
  F.x = env.x; F.y = env.y; F.z = env.z; F.yaw = yaw; F.scale = S; F.air = 0; F.shadow = 1; F.phase = 'stone'; F.contact = 0; F.cloud = false;
  return F;
}

// ------------------------------------------------------------------------------------------------ cards: stones in the air, shards, the Echo's tell
// Drawn with the spell lights and shots (close-view.ts): its slung rocks, lobbed and falling stones, the shards that bounce about, the earth
// wave's crest and the rising lava's glow; and over each foe its Echo confuses, three little stone eyes circling. `card(X, Y, z0, z1, hw, kind,
// alpha, colour, light)`; kind 0 is stone, 11 a glow. No allocation.
export const ANKYLO_CARDS = Object.freeze({ rock: .2, lob: .3, meteor: .34, crest: .32, eyes: .09, orbit: .34, eyesUp: 1.55, glow: 0xff8a3a, gaze: 0xf3efe3, pupil: 0x2a2418 });
export function drawAnkyloCloseFx(enemies, card, reduce = false, now = 0) {
  const Cd = ANKYLO_CARDS, t = reduce ? 0 : now / 1000;
  for (const e of enemies || []) {
    const daze = Number(e.ankyloDaze) || 0;
    if (daze > 0 && !e.dead) { const z = Cd.eyesUp * Math.min(2.4, Math.max(.6, Number(e.scale) || 1)), a = Math.min(1, daze);
      for (let i = 0; i < 3; i++) { const ang = t * 1.8 + i * 2.094, px = e.x + .5 + Math.cos(ang) * Cd.orbit, py = e.y + .75 + Math.sin(ang) * Cd.orbit;
        card(px, py, z - Cd.eyes, z + Cd.eyes, Cd.eyes * 1.2, 11, .8 * a, Cd.gaze, 0); card(px, py, z - Cd.eyes * .4, z + Cd.eyes * .4, Cd.eyes * .45, 0, a, 0, 0); } }
    if (e.kind !== 'ankylo') continue;
    const F = e.ankyloFx; if (!F) continue;
    for (const q of F.rocks) if (q.on) card(q.x + .5, q.y + .62, .35, .35 + Cd.rock * 2, Cd.rock, 0, .95, 0, 0);
    for (const q of F.lobs) { if (!q.on || q.delay > 0) continue; const k = Math.min(1, q.t / (q.total || 1));
      if (q.kind === 1) { const z = (1 - k) * ANKYLO.meteors.height + .2; card(q.tx + .5, q.ty + .62, z, z + Cd.meteor * 2, Cd.meteor, 0, .95, 0, 0); if (!reduce) card(q.tx + .5, q.ty + .62, z + Cd.meteor * 2, z + Cd.meteor * 2 + 1.4, Cd.meteor * .5, 11, .45, 0xffc890, 0); continue; }
      const x = q.fx + (q.tx - q.fx) * k + .5, y = q.fy + (q.ty - q.fy) * k + .62, z = Math.sin(Math.PI * k) * 3.2 + .2, r = q.kind === 0 ? Cd.lob : Cd.rock;
      card(x, y, z, z + r * 2, r, 0, .95, 0, 0); if (q.kind === 3) card(x, y, z, z + r * 2, r * 1.4, 11, .6, Cd.glow, 0); }
    for (const q of F.shards) if (q.on) card(q.x + .5, q.y + .62, 0, q.r * 2, q.r, 0, 1, 0, 0);
    const W = F.wave; if (W.on && W.d < W.len) { const s = W.amp * Math.sin(2 * Math.PI * W.d / W.wind), x = W.ox + W.dx * W.d - W.dy * s + .5, y = W.oy + W.dy * W.d + W.dx * s + .62;
      for (let j = 0; j < 3; j++) { const a = t * 9 + j * 2.1; card(x + Math.cos(a) * .3, y + Math.sin(a) * .3, .1 + .3 * Math.abs(Math.sin(a)), .1 + .3 * Math.abs(Math.sin(a)) + Cd.crest, Cd.crest * .6, 0, .9, 0, 0); } }
    for (const q of F.lava) if (q.on) card(q.x + .5, q.y + .62, 0, .35, q.r * .6, 11, .35 * (1 - q.t / (q.life || 1)), Cd.glow, 0);
  }
}
