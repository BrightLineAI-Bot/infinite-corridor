// Gnashmane in Close View (Tim, 2026-12-29): the same beast as its standard-view art (gnashmane-render.ts) as a solid skinned body on the
// shared beast rig (close-view-beast-rig.ts), built the way the Sun Titan's lion is: one continuous red hide lofted from the rump to the
// neck (a long low back, a deep chest), long legs on the shared animal-leg solver, a thick tail tapering to a flat paddle of bone, a ridge
// of bony scutes from the mane to the paddle, a heavy mane of dark-red fur shot through with pale quills (on its own bone, so the quills
// stand up as it bristles: e.gnashMane), and a long flat snout of pale bone with a lower jaw on its own bone (it opens: e.gnashJaw),
// crossing teeth and small amber eyes under heavy brows. It follows the pose contract the standard view reads (e.gnashPose, gnashAir,
// gnashJaw, gnashMane, gnashSplay, gnashWeave, gnashRear) through the standard view's own pose table (GNASH_POSES), crossfading with the
// shared blendActs; nothing here reads attack timing or changes the game. Its quills in flight and its rocks stand up as cards
// (drawGnashCloseFx). No per-frame closures or allocation: scratch at module scope; hypot2 in frame code.
import { GNASH_ART, GNASH_POSES } from "./gnashmane-render.ts";
import { gnashRockAt } from "./gnashmane.ts";
import { hypot2 } from "./close-view-mesh.ts";
import {
  blendActs, ACT_BLEND, defineSkeleton, createPose, resetPose, setEuler, setOffset, resolveBone, boneLocalToWorld, writeSkin, poseAnimalLeg,
  createGait, stepGait, meshBuilder, clamp01, smooth, kick, wobble, TIER_DETAIL,
} from "./close-view-beast-rig.ts";

const hex = (s) => parseInt(s.slice(1), 16);
export const GNASH_RIG = Object.freeze({
  closeViewScale: 1.05,
  hip: .6, femur: .23, tibia: .22, hindCannon: .11, humerus: .22, radius: .22, foreCannon: .09, foot: .03, hipWidth: .16, shoulderWidth: .16,
  walk: Object.freeze({ stride: .6, stance: .6 }),
  settle: 7, stepAt: .1, stepTime: .24, turnRate: 4.5, attackTurnRate: 10, footLift: .12, bob: .02,
  blendMs: 130, deathMs: 2600, hitMs: 300, landMs: 480,
  breathe: Object.freeze({ rate: 1.5, chest: .012 }),
  seg: Object.freeze({ hide: Object.freeze({ full: 22, balanced: 14, low: 8 }), leg: Object.freeze({ full: 10, balanced: 8, low: 5 }) }),
  quills: Object.freeze({ full: 30, balanced: 18, low: 8 }), tufts: Object.freeze({ full: 26, balanced: 16, low: 8 }), scutes: Object.freeze({ full: 14, balanced: 9, low: 5 }), teeth: Object.freeze({ full: 8, balanced: 5, low: 0 }),
  splay: Object.freeze({ drop: .05, out: .16 }), rear: .55, weave: .2, jaw: .6, bristle: .45,
});
const G0 = GNASH_RIG;
const KEYS = ["hx", "hy", "drop", "front", "back", "tail"], K = KEYS.length;
const KI = Object.freeze(Object.fromEntries(KEYS.map((k, i) => [k, i])));
const POSE_VEC = Object.freeze(Object.fromEntries(Object.entries(GNASH_POSES).map(([n, p]) => [n, Float64Array.from(KEYS.map((k) => p[k] || 0))])));

// ------------------------------------------------------------------------------------------------ skeleton
const SPINE_AT = { pelvis: [-.38, .62], spine: [-.05, .63], chest: [.28, .62], neck: [.5, .7], head: [.7, .78], jaw: [.68, .72],
  tail1: [-.62, .62], tail2: [-.86, .54], tail3: [-1.06, .45], tail4: [-1.24, .38], tail5: [-1.4, .33], paddle: [-1.52, .3] };
// The hide's sections, rump to the neck: [f, u (centre), half width, half height, bone a, bone b, weight on b].
const HIDE = [
  [-.66, .64, 0, 0, 'pelvis'], [-.64, .64, .1, .1, 'pelvis'], [-.58, .63, .19, .18, 'pelvis'], [-.47, .63, .23, .2, 'pelvis'], [-.34, .64, .22, .18, 'pelvis', 'spine', .4],
  [-.2, .66, .19, .15, 'spine', 'pelvis', .3], [-.06, .66, .19, .16, 'spine'], [.08, .66, .22, .2, 'spine', 'chest', .5], [.2, .64, .25, .26, 'chest'], [.32, .66, .25, .27, 'chest'],
  [.42, .7, .21, .22, 'chest', 'neck', .5], [.52, .74, .17, .17, 'neck'], [.6, .77, .13, .13, 'neck', 'head', .4], [.66, .78, .08, .08, 'head'], [.68, .78, 0, 0, 'head'],
];
const BONES = (() => {
  const W = {}, out = [], add = (name, parent, w) => { W[name] = w; const p = parent ? W[parent] : [0, 0, 0]; out.push({ name, parent, at: [w[0] - p[0], w[1] - p[1], w[2] - p[2]] }); };
  const S = (n) => [SPINE_AT[n][0], 0, SPINE_AT[n][1]];
  add('root', null, [0, 0, 0]); add('pelvis', 'root', S('pelvis')); add('spine', 'pelvis', S('spine')); add('chest', 'spine', S('chest'));
  add('neck', 'chest', S('neck')); add('mane', 'neck', S('neck')); add('head', 'neck', S('head')); add('jaw', 'head', S('jaw'));
  add('tail1', 'pelvis', S('tail1')); add('tail2', 'tail1', S('tail2')); add('tail3', 'tail2', S('tail3')); add('tail4', 'tail3', S('tail4')); add('tail5', 'tail4', S('tail5')); add('paddle', 'tail5', S('paddle'));
  for (const [side, s] of [['L', -1], ['R', 1]]) {
    const hx = -.42, hz = G0.hip, hy = s * G0.hipWidth;
    add('thigh' + side, 'pelvis', [hx, hy, hz]); add('shin' + side, 'thigh' + side, [hx, hy, hz - G0.femur]); add('hock' + side, 'shin' + side, [hx, hy, hz - G0.femur - G0.tibia]); add('footH' + side, 'hock' + side, [hx, hy, hz - G0.femur - G0.tibia - G0.hindCannon]);
    const fx = .3, fz = G0.hip - .06, fy = s * G0.shoulderWidth;
    add('arm' + side, 'chest', [fx, fy, fz]); add('fore' + side, 'arm' + side, [fx, fy, fz - G0.humerus]); add('wrist' + side, 'fore' + side, [fx, fy, fz - G0.humerus - G0.radius]); add('footF' + side, 'wrist' + side, [fx, fy, fz - G0.humerus - G0.radius - G0.foreCannon]);
  }
  return out;
})();
export const GNASH_SKELETON = defineSkeleton(BONES);
const BI = GNASH_SKELETON.index;
const E_EYE = 1;
const LEGS = [
  { top: 'thighL', mid: 'shinL', low: 'hockL', foot: 'footHL', hind: true, side: -1 },
  { top: 'armL', mid: 'foreL', low: 'wristL', foot: 'footFL', hind: false, side: -1 },
  { top: 'thighR', mid: 'shinR', low: 'hockR', foot: 'footHR', hind: true, side: 1 },
  { top: 'armR', mid: 'foreR', low: 'wristR', foot: 'footFR', hind: false, side: 1 },
];
const WALK_PHASE = [0, .25, .5, .75];
const TAIL = ['tail1', 'tail2', 'tail3', 'tail4', 'tail5', 'paddle'];
const TAIL_I = Int16Array.from(TAIL.map((n) => BI[n]));

// ------------------------------------------------------------------------------------------------ the mesh
const A = GNASH_ART;
const lerpHex = (a, b, t) => { t = Math.max(0, Math.min(1, t)); const ch = (sh) => Math.round(((a >> sh) & 255) + ((((b >> sh) & 255) - ((a >> sh) & 255)) * t)); return (ch(16) << 16) | (ch(8) << 8) | ch(0); };
const at = (bone, p) => { const i = BI[bone] * 3, w = GNASH_SKELETON.bindWorld; return [p[0] - w[i], p[1] - w[i + 1], p[2] - w[i + 2]]; };
const C = { fur: hex(A.fur), light: hex(A.furLight), deep: hex(A.furDeep), far: hex(A.furFar), belly: hex(A.belly), mane: hex(A.mane), maneDeep: hex(A.maneDeep), maneTip: hex(A.maneTip),
  quill: hex(A.quill), bone: hex(A.bone), boneShade: hex(A.boneShade), boneDeep: hex(A.boneDeep), gum: hex(A.gum), tooth: hex(A.tooth), eye: hex(A.eye), claw: hex(A.claw), scute: hex(A.scute) };
// The hide's half height at f along the body (for the scutes' footing).
const hideTop = (f) => { for (let i = 1; i < HIDE.length; i++) if (HIDE[i][0] >= f) { const a = HIDE[i - 1], b = HIDE[i], k = (f - a[0]) / ((b[0] - a[0]) || 1); return a[1] + (b[1] - a[1]) * k + a[3] + (b[3] - a[3]) * k; } return HIDE[HIDE.length - 1][1]; };
function buildMesh(tier) {
  const B = meshBuilder(GNASH_SKELETON, TIER_DETAIL[tier]), low = tier === 'low';
  // the hide: red, a rust belly, a darker topline; muscle catching the light at the shoulder and haunch; shaggy streaks
  const tone = (i, k, st) => { const f = HIDE[i][0]; let c = C.fur;
    if (st > .55) c = lerpHex(c, C.deep, .45); c = lerpHex(c, C.belly, smooth(clamp01((-.1 - st) / .6)));
    { const sh = Math.exp(-((f - .26) ** 2) / .012), hu = Math.exp(-((f + .48) ** 2) / .012), side = 1 - Math.abs(st); if (st > -.4 && st < .75) c = lerpHex(c, C.light, (sh + hu) * side * .35); }
    if (!low && st > .1 && st < .6 && (i + k) % 4 === 0) c = lerpHex(c, C.deep, .3);
    return c; };
  B.color(C.fur).loft({ seg: G0.seg.hide[tier], sections: HIDE.map(([f, u, rx, rz, a, b, w]) => ({ at: [f, 0, u], rx, rz, bones: [a, b ?? a, w || 0] })), tone });
  // the mane: a heavy ruff round the neck and shoulders and the quills through it, all on the mane bone (it swells as it bristles)
  B.bone('mane').color(C.maneDeep).ellipsoid({ at: [-.08, 0, .02], radius: [.2, .23, .21], rings: low ? 4 : 5, seg: low ? 7 : 10 });
  { const n = G0.tufts[tier]; // shaggy tufts of dark-red fur all round the neck, swept back
    for (let i = 0; i < n; i++) { const k = (i + .5) / n, a = i * 2.39996, up = -.55 + 1.5 * k, side = Math.sqrt(Math.max(0, 1 - Math.min(1, up * up))), d = [-.55, side * Math.cos(a) * 1.15, Math.max(-.6, Math.min(1, up))], m = Math.sqrt(d[0] * d[0] + d[1] * d[1] + d[2] * d[2]);
      const dir = [d[0] / m, d[1] / m, d[2] / m], len = .16 + .08 * ((i * 5) % 3) / 2, base = [-.08 + dir[0] * .12 + .06, dir[1] * .2, .02 + dir[2] * .18];
      B.color(i % 2 ? C.mane : C.maneTip).lathe({ at: base, F: dir, rings: [[0, .07], [len * .55, .045], [len, .004]], seg: low ? 3 : 5, caps: false }); } }
  { const n = G0.quills[tier]; // the quills: thin, pale, through the fur, mostly up and back
    for (let i = 0; i < n; i++) { const k = (i + .5) / n, a = i * 2.39996, up = .25 + .75 * k, side = Math.sqrt(Math.max(0, 1 - up * up)), d = [-.45 - .3 * (1 - k), side * Math.cos(a) * 1.1, up], m = Math.sqrt(d[0] * d[0] + d[1] * d[1] + d[2] * d[2]);
      const dir = [d[0] / m, d[1] / m, d[2] / m], len = .22 + .1 * ((i * 7) % 4) / 3, base = [-.08 + dir[0] * .16, dir[1] * .2, .02 + dir[2] * .19];
      B.color(i % 4 === 0 ? C.maneTip : C.quill).lathe({ at: base, F: dir, rings: [[0, .016], [len * .6, .011], [len, .0015]], seg: 3, caps: false }); } }
  // the head: a broad bony skull and brows, the long flat upper snout, the gum line and teeth; the lower jaw on its own bone
  B.bone('head').color(C.boneShade).ellipsoid({ at: [-.01, 0, .02], radius: [.17, .15, .14], rings: low ? 3 : 5, seg: low ? 6 : 10 });
  B.color(C.bone).loft({ seg: low ? 5 : 8, minSeg: 5, sections: [[.02, .08, .11, .08], [.14, .07, .09, .06], [.28, .06, .075, .05], [.42, .055, .06, .04], [.5, .055, .055, .038], [.54, .055, 0, 0]].map(([f, u, rx, rz]) => ({ at: [SPINE_AT.head[0] + f, 0, SPINE_AT.head[1] + u - .07], rx, rz, bones: ['head', 'head', 0] })),
    tone: (i, k, st) => lerpHex(C.bone, C.boneDeep, smooth(clamp01((-.1 - st) / .8)) * .8) });
  if (!low) for (const s of [-1, 1]) {
    B.color(C.boneDeep).ellipsoid({ at: [.06, s * .07, .09], radius: [.07, .04, .03], rings: 2, seg: 6 }); // the brows
    B.color(C.eye, E_EYE).ellipsoid({ at: [.08, s * .085, .05], radius: [.022, .016, .016], rings: 2, seg: 5 });
  }
  B.color(C.gum).ellipsoid({ at: [.27, 0, -.035], radius: [.27, .055, .012], rings: 2, seg: low ? 5 : 8 });
  { const n = G0.teeth[tier]; for (let i = 0; i < n; i++) { const f = .1 + i / Math.max(1, n - 1) * .38; for (const s of [-1, 1]) B.color(C.tooth).lathe({ at: [f, s * (.06 - f * .03), -.03], F: [.1, s * .15, -1], rings: [[0, .012], [.05, .002]], seg: 3, caps: false }); } }
  B.bone('jaw').color(C.boneShade).loft({ seg: low ? 4 : 6, minSeg: 4, sections: [[-.02, .02, .09, .05], [.14, -.01, .07, .035], [.3, -.015, .055, .028], [.44, -.015, .045, .022], [.5, -.012, 0, 0]].map(([f, u, rx, rz]) => ({ at: [SPINE_AT.jaw[0] + f, 0, SPINE_AT.jaw[1] + u], rx, rz, bones: ['jaw', 'jaw', 0] })),
    tone: () => C.boneShade });
  { const n = G0.teeth[tier] - 1; for (let i = 0; i < n; i++) { const f = .12 + i / Math.max(1, n - 1) * .3; for (const s of [-1, 1]) B.color(C.tooth).lathe({ at: [f, s * (.05 - f * .03), 0], F: [.1, s * .2, 1], rings: [[0, .011], [.05, .002]], seg: 3, caps: false }); } }
  // the tail: thick at the root, tapering to the flat paddle of bone at its end
  B.color(C.fur).loft({ seg: low ? 4 : 6, sections: [[-.62, .62, .1, 'tail1'], [-.86, .54, .085, 'tail2'], [-1.06, .45, .07, 'tail3'], [-1.24, .38, .055, 'tail4'], [-1.4, .33, .045, 'tail5'], [-1.5, .31, .035, 'paddle'], [-1.54, .3, 0, 'paddle']].map(([f, u, r, b]) => ({ at: [f, 0, u], rx: r, rz: r, bones: [b, b, 0] })),
    tone: (i) => lerpHex(C.fur, C.far, i / 6) });
  B.bone('paddle').color(C.boneShade).ellipsoid({ at: [-.12, 0, 0], radius: [.2, .1, .025], rings: low ? 2 : 3, seg: low ? 6 : 9 });
  // the scutes: a ridge of bony plates from behind the mane down the back and along the tail (each on the bone under it)
  { const n = G0.scutes[tier];
    for (let i = 0; i < n; i++) { const k = i / Math.max(1, n - 1), f = .18 - k * 1.5, bone = f > .1 ? 'chest' : f > -.25 ? 'spine' : f > -.6 ? 'pelvis' : f > -.9 ? 'tail1' : f > -1.1 ? 'tail2' : f > -1.28 ? 'tail3' : 'tail4';
      const u = f > -.6 ? hideTop(f) : .62 - (-.6 - f) * .4 + .08, h = .08 - k * .035;
      B.bone(bone).color(i % 2 ? C.scute : C.boneShade).lathe({ at: at(bone, [f, 0, u - .01]), F: [-.25, 0, 1], rings: [[0, .045], [h * .6, .03], [h, .004]], seg: low ? 3 : 4, caps: false }); } }
  // legs: long, heavily muscled at the top, black claws
  const HIND = [[.08, .14, .15, 'p'], [0, .13, .14, 'p', 't', .5], [-.1, .1, .11, 't'], [-.2, .075, .08, 't', 'm', .5], [-.3, .06, .065, 'm'], [-.42, .055, .058, 'm', 'l', .5], [-.53, .055, .055, 'l'], [-.58, .06, .058, 'l']];
  const FORE = [[.06, .13, .14, 'p'], [0, .125, .135, 'p', 't', .5], [-.1, .1, .1, 't'], [-.22, .078, .08, 't', 'm', .5], [-.34, .068, .068, 'm'], [-.45, .064, .064, 'm', 'l', .5], [-.53, .066, .064, 'l']];
  for (const L of LEGS) {
    const W = GNASH_SKELETON.bindWorld, t = BI[L.top] * 3, x = W[t], y = W[t + 1], z = W[t + 2], parent = L.hind ? 'pelvis' : 'chest', rows0 = L.hind ? HIND : FORE;
    const rows = rows0.filter((_, i) => !low || i % 2 === 0 || i === rows0.length - 1), bn = (a) => a === 'p' ? parent : a === 't' ? L.top : a === 'm' ? L.mid : L.low;
    B.color(C.fur).loft({ seg: G0.seg.leg[tier], up: [1, 0, 0], sections: rows.map(([u, rx, rz, a, b, w]) => ({ at: [x, y, z + u], rx, rz, bones: [bn(a), bn(b ?? a), w || 0] })),
      tone: (i) => lerpHex(C.fur, L.side < 0 ? C.far : C.deep, .25 + i * .04) });
    B.bone(L.foot).color(C.deep).ellipsoid({ at: [.04, 0, .02], radius: [.1, .075, .035], rings: low ? 2 : 3, seg: low ? 5 : 8 });
    if (!low) for (const s of [-1, 0, 1]) B.color(C.claw).lathe({ at: [.12, s * .035, .015], F: [1, s * .2, -.35], rings: [[0, .014], [.06, .002]], seg: 3, caps: false });
  }
  return B.done();
}
const MESHES = new Map();
export function gnashMesh(tier = 'full') { let m = MESHES.get(tier); if (!m) { m = buildMesh(tier); MESHES.set(tier, m); } return m; }

// ------------------------------------------------------------------------------------------------ the track
export function createGnashTrack() {
  return {
    pose: createPose(GNASH_SKELETON),
    gait: createGait(LEGS.map((L, k) => ({ side: L.side * (L.hind ? G0.hipWidth : G0.shoulderWidth), fore: L.hind ? -.42 : .3, phase: WALK_PHASE[k] }))),
    v: new Float64Array(K), shown: new Float64Array(K), from: new Float64Array(K), key: '', blendAt: -Infinity, blendFor: 0,
    yaw: NaN, at: NaN, hp: NaN, hitAt: -Infinity, hitSide: 1, airWas: 0, landAt: -Infinity, landHard: 0, deathAt: null, deathDir: 1, x: 0, y: 0, z: 0, lookAt: NaN,
    frame: { kind: 'gnashmane', tier: 'full', mesh: null, skin: null, boneCount: GNASH_SKELETON.count, alpha: 1, hit: 0, emitK: new Float32Array(4), emitA: new Float32Array(4),
      x: 0, y: 0, z: 0, yaw: 0, scale: 1, shadow: 1, air: 0, feet: new Float64Array(8), phase: '', contact: 0, cloud: false },
  };
}
const H = new Float64Array(3), T = new Float64Array(3), LEGBONES = new Int16Array(4), LENS = new Float64Array(3), TMP = [0, 0, 0];
function poseBody(tr, e, x, y, z, yaw, S, t, reduce, dead, death, hit, land) {
  const P = tr.pose, G = GNASH_RIG, V = tr.shown, moving = tr.gait.moving, cyc = tr.gait.phase * Math.PI * 2, cf = Math.cos(yaw), sf = Math.sin(yaw);
  const splay = dead ? 0 : clamp01(Number(e.gnashSplay) || 0), rear = dead ? 0 : clamp01(Number(e.gnashRear) || 0), weave = dead || reduce ? 0 : Math.max(-1, Math.min(1, Number(e.gnashWeave) || 0));
  const jaw = dead ? .35 : clamp01(Number(e.gnashJaw) || 0), bristle = clamp01(Number(e.gnashMane) || 0);
  const roll = dead ? 1.25 * smooth((death - .2) / .35) * tr.deathDir : 0;
  resetPose(P);
  setEuler(P, BI.root, yaw + weave * G.weave, 0, roll); P.scl[BI.root] = S; resolveBone(P, BI.root, x, y, z);
  const bob = moving * G.bob * (.5 - .5 * Math.cos(cyc * 2)), breathe = reduce ? 0 : Math.sin(t * Math.PI * 2 * G.breathe.rate / 3), drop = V[KI.drop] + splay * .4;
  setOffset(P, BI.pelvis, 0, 0, -drop * .2 - splay * G.splay.drop - bob - .03 * Math.abs(hit) - .06 * land - (dead ? .3 * smooth(death / .3) : 0));
  const pitch = (V[KI.back] - V[KI.front]) * .12 - rear * G.rear; // reared up: the body tips back on its hips
  setEuler(P, BI.pelvis, (reduce ? 0 : -moving * .05 * Math.sin(cyc)) - weave * G.weave * .8, pitch, 0); resolveBone(P, BI.pelvis);
  setEuler(P, BI.spine, weave * G.weave * .8, -drop * .05, 0); resolveBone(P, BI.spine);
  setEuler(P, BI.chest, weave * G.weave * .6, drop * .06 - .02 * land, 0); P.scl[BI.chest] = 1 + breathe * G.breathe.chest; resolveBone(P, BI.chest);
  let look = 0; if (tr.lookAt === tr.lookAt) look = tr.lookAt;
  setEuler(P, BI.neck, look * .45 - weave * G.weave, V[KI.hy] * .45 - V[KI.hx] * .1 + .2 * hit + rear * .4, 0); setOffset(P, BI.neck, V[KI.hx] * .12, 0, 0); resolveBone(P, BI.neck);
  setEuler(P, BI.mane, reduce ? 0 : .03 * wobble(t * (2 + 6 * bristle), 3) * (.3 + bristle), -bristle * .12, 0); P.scl[BI.mane] = 1 + bristle * G.bristle; resolveBone(P, BI.mane);
  setEuler(P, BI.head, look * .3 + (reduce ? 0 : .02 * wobble(t * .7, 5)), V[KI.hy] * .25 - jaw * .12, -hit * .2 * tr.hitSide); setOffset(P, BI.head, V[KI.hx] * .1, 0, -V[KI.hy] * .06); resolveBone(P, BI.head);
  setEuler(P, BI.jaw, 0, jaw * G.jaw, 0); resolveBone(P, BI.jaw);
  const lift = V[KI.tail];
  for (let i = 0; i < TAIL_I.length; i++) { const w = (i + 1) / TAIL_I.length, sw = (reduce ? 0 : .07 * Math.sin(t * 1.6 - i * .7) * w + moving * .07 * Math.sin(cyc + i * .5)) - weave * .3 * w;
    setEuler(P, TAIL_I[i], sw, -lift * (i < 2 ? .3 : .18) + (i === 0 ? -.15 : .02) - .03 * land, 0); resolveBone(P, TAIL_I[i]); }
  const air = Number(e.gnashAir) || 0;
  for (let k = 0; k < 4; k++) {
    const L = LEGS[k], top = BI[L.top], hi = top * 3, footH = (G.foot + .01) * S, len = (L.hind ? G.femur + G.tibia + G.hindCannon : G.humerus + G.radius + G.foreCannon) * S;
    resolveBone(P, top); H[0] = P.wp[hi]; H[1] = P.wp[hi + 1]; H[2] = P.wp[hi + 2];
    const lift2 = tr.gait.out[k * 4 + 2]; let fx = tr.gait.out[k * 4], fy = tr.gait.out[k * 4 + 1], fz = z + footH + lift2 * G.footLift * S;
    const body = L.hind ? 'pelvis' : 'chest', bi = BI[body] * 3, jf = GNASH_SKELETON.bindWorld[hi] - GNASH_SKELETON.bindWorld[bi], ju = GNASH_SKELETON.bindWorld[hi + 2] - GNASH_SKELETON.bindWorld[bi + 2], sd = L.side * (L.hind ? G.hipWidth : G.shoulderWidth);
    if (splay > .05) { const p = boneLocalToWorld(P, 'root', L.hind ? -.42 - .18 * splay : .3 + .18 * splay, sd + L.side * G.splay.out * splay, 0, TMP); fx += (p[0] - fx) * splay; fy += (p[1] - fy) * splay; } // splayed wide, like a crocodile's
    const spread = L.hind ? V[KI.back] : V[KI.front];
    if (air > .05 || Math.abs(spread) > .3) { const reach = L.hind ? Math.min(0, spread) * .55 : Math.max(0, spread) * .55; const p = boneLocalToWorld(P, body, jf + reach + (L.hind ? -.05 : .05), sd, ju - len / S * (air > .05 ? .78 : .95), TMP); const k2 = air > .05 ? 1 : clamp01(Math.abs(spread) - .3); fx += (p[0] - fx) * k2; fy += (p[1] - fy) * k2; fz += (p[2] - fz) * k2; }
    if (!L.hind && rear > .3) { const p = boneLocalToWorld(P, body, jf + .15, sd, ju - len / S * .7, TMP), k2 = clamp01((rear - .3) / .5); fx += (p[0] - fx) * k2; fy += (p[1] - fy) * k2; fz += (p[2] - fz) * k2; } // reared: the forepaws off the ground
    if (dead) { const p = boneLocalToWorld(P, 'root', L.hind ? -.42 : .3, L.side * .45, G.foot + .2 * smooth(death / .3), T); fx = p[0]; fy = p[1]; fz = p[2]; }
    T[0] = fx; T[1] = fy; T[2] = fz;
    const bend = Math.min(1, lift2 * .9 + drop * .6 + splay * .4);
    LEGBONES[0] = top; LEGBONES[1] = BI[L.mid]; LEGBONES[2] = BI[L.low]; LEGBONES[3] = BI[L.foot];
    LENS[0] = (L.hind ? G.femur : G.humerus) * S; LENS[1] = (L.hind ? G.tibia : G.radius) * S; LENS[2] = (L.hind ? G.hindCannon : G.foreCannon) * S;
    poseAnimalLeg(P, LEGBONES, H, T, LENS, cf, sf, L.hind, bend, lift2 > 0 ? -.4 * lift2 : 0, L.hind ? -.3 - .4 * bend : .05 + .8 * bend);
    tr.frame.feet[k * 2] = tr.gait.out[k * 4 + 3]; tr.frame.feet[k * 2 + 1] = lift2;
  }
}
export const gnashPoseName = (e) => e?.dead ? 'rest' : (e?.gnashPose && GNASH_POSES[e.gnashPose] ? e.gnashPose : 'rest');
export function sampleGnash(tr, e, env) {
  const now = env.now, reduce = !!env.reduce, S = Math.max(.25, Math.min(6, Number(env.scale) || 1)), G = GNASH_RIG;
  const gapMs = Number.isFinite(tr.at) ? now - tr.at : Infinity, dt = Number.isFinite(gapMs) ? Math.min(.1, Math.max(0, gapMs / 1000)) : 0; tr.at = now;
  const dead = !!env.dead;
  if (dead && tr.deathAt == null) tr.deathAt = now;
  if (!dead) { tr.deathAt = null; tr.x = env.x; tr.y = env.y; tr.z = env.z; }
  const death = tr.deathAt == null ? 0 : (now - tr.deathAt) / G.deathMs;
  if (death >= 1) return null;
  const x = tr.x, y = tr.y, t = reduce ? 0 : now / 1000, name = gnashPoseName(e);
  blendActs(tr, name, POSE_VEC[name] || POSE_VEC.rest, K, now, gapMs, G.blendMs, false, ACT_BLEND.shared);
  const air = dead ? 0 : Math.max(0, Number(e.gnashAir) || 0);
  const h = e.gnashHeading; let aim = tr.yaw; const dx = env.x - tr.gait.x, dy = env.y - tr.gait.y;
  if (h && (h.x * h.x + h.y * h.y) > 1e-4) aim = Math.atan2(h.y, h.x); else if (Number.isFinite(dx) && hypot2(dx, dy) > .004 * Math.max(1, dt * 60)) aim = Math.atan2(dy, dx);
  if (!Number.isFinite(aim)) aim = e.facingX < 0 ? Math.PI : 0;
  if (!Number.isFinite(tr.yaw)) tr.yaw = aim;
  if (!dead) { const delta = Math.atan2(Math.sin(aim - tr.yaw), Math.cos(aim - tr.yaw)), attacking = !!e.pack?.attack || !!e.gnashPose; tr.yaw += Math.max(-1, Math.min(1, dt * (attacking ? G.attackTurnRate : G.turnRate))) * delta; }
  const yaw = tr.yaw, cf = Math.cos(yaw), sf = Math.sin(yaw);
  tr.lookAt = NaN; if (env.target && !dead) { const a = Math.atan2(env.target.y - y, env.target.x - x) - yaw; tr.lookAt = Math.max(-.6, Math.min(.6, Math.atan2(Math.sin(a), Math.cos(a)))) * .5; }
  if (!dead && Number.isFinite(tr.hp) && e.hp < tr.hp) { tr.hitAt = now; const px = env.target?.x ?? x, py = env.target?.y ?? y; tr.hitSide = Math.sign((px - x) * -sf + (py - y) * cf) || 1; }
  tr.hp = e.hp;
  if (tr.airWas > .1 && air <= .1) { tr.landAt = now; tr.landHard = Math.min(1, tr.airWas / 2 + .3); }
  tr.airWas = air;
  if (dead && death < 1e-9) { const px = env.target?.x ?? x, py = env.target?.y ?? y; tr.deathDir = (px - x) * -sf + (py - y) * cf > 0 ? -1 : 1; }
  const hitT = (now - tr.hitAt) / 1000, hit = hitT < G.hitMs / 1000 ? kick(hitT, 16, 10) : 0, landT = (now - tr.landAt) / 1000, land = landT < G.landMs / 1000 ? Math.max(0, kick(landT, 8, 6)) * tr.landHard : 0;
  for (let k = 0; k < 4; k++) { tr.gait.side[k] = LEGS[k].side * (LEGS[k].hind ? G.hipWidth : G.shoulderWidth) * S; tr.gait.fore[k] = (LEGS[k].hind ? -.42 : .3) * S; }
  const still = (!!e.pack?.attack && name !== 'slither' && name !== 'run') || air > .1 || dead || e.fleeFade != null;
  stepGait(tr.gait, env.x, env.y, yaw, now, { stride: G.walk.stride * S, stance: G.walk.stance, settle: G.settle, still, snapDistance: 3 * S, stepAt: G.stepAt * S, stepTime: G.stepTime, maxStepping: 2 });
  poseBody(tr, e, x, y, env.z + air, yaw, S, t, reduce, dead, death, hit, land);
  writeSkin(tr.pose);
  const F = tr.frame, life = dead ? Math.max(0, 1 - death * 2.5) : 1;
  F.emitK[0] = life * .6; F.emitK[1] = 0; F.emitK[2] = 0; F.emitK[3] = 0; F.emitA[0] = 1; F.emitA[1] = 1; F.emitA[2] = 1; F.emitA[3] = 1;
  F.tier = env.tier || 'full'; F.mesh = gnashMesh(F.tier); F.skin = tr.pose.skin;
  const fade = e.fleeFade != null ? clamp01(e.fleeFade) : 1; F.alpha = fade * (dead ? 1 - clamp01((death - .82) / .18) : 1);
  F.hit = Math.max(0, Math.min(1, Number(e.hitFlash) || 0)) * .8 + Math.max(0, hit) * .4;
  F.x = x; F.y = y; F.z = env.z; F.yaw = yaw; F.scale = S; F.air = air; F.shadow = 1 - Math.min(.6, air / (3 * S)); F.phase = name; F.contact = 0; F.cloud = false;
  return F;
}

// ------------------------------------------------------------------------------------------------ cards
// Its quills in flight and its rocks in the air (and a glow over each rock's landing mark as it comes). `card(X, Y, z0, z1, hw, kind,
// alpha, colour, light)`: kind 0 is solid, 11 a glow. No allocation.
export const GNASH_CARDS = Object.freeze({ quill: .12, quillZ: .7, rock: .22, quillC: 0xe9dcc0, rockC: 0x6d5a48, mark: 0xc83c28 });
const ROCK = { x: 0, y: 0, z: 0 };
export function drawGnashCloseFx(enemies, card) {
  const Cd = GNASH_CARDS;
  for (const e of enemies || []) {
    if (e.kind !== 'gnashmane') continue; const F = e.gnashFx; if (!F) continue;
    for (const q of F.quills) if (q.on) card(q.x + .5, q.y + .62, Cd.quillZ - Cd.quill, Cd.quillZ + Cd.quill, Cd.quill * .6, 0, 1, Cd.quillC, 0);
    for (const q of F.rocks) { if (!q.on || q.landed) continue; if (gnashRockAt(q, ROCK)) card(ROCK.x + .5, ROCK.y + .62, ROCK.z - Cd.rock, ROCK.z + Cd.rock, Cd.rock, 0, 1, Cd.rockC, 0);
      const k = q.wait > 0 ? 0 : clamp01(q.t / (q.time || 1)); card(q.tx + .5, q.ty + .62, 0, .25 + .35 * k, q.r * .7, 11, .25 + .4 * k, Cd.mark, 0); }
  }
}
