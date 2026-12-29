// The Sun Titan in Close View (Tim, 2026-12-06; reworked 2026-12-29 to the Standard View's body): the same lion as its standard-view art
// (sun-titan-render.ts) as a solid skinned body on the shared beast rig (close-view-beast-rig.ts). One continuous golden hide lofted from the
// rump to the neck (a deep chest under heavy shoulders, a tucked waist, a round haunch) in the Standard View's ramp, muscle proud of it on
// the bones that move it, heavy lion legs on the shared animal-leg solver, a tail grown out of the haunch in one taper to its tuft of
// flame, and for a head a lion's head shape made wholly of light (the orb channel, brighter as it charges: "the face of God", no eyes,
// nose or mouth), ringed by a mane of flame (the flare channel, on its own bone so it swells as it charges) round the face, back over the
// head and down the neck over the shoulders. Void-touched it takes a second mesh, the gold shaded black. It follows the
// pose contract the standard view reads (e.sunPose, sunAir, sunTail, sunGlow, sunComet) through the standard view's own pose table
// (SUN_POSES), crossfading with the shared blendActs; nothing here reads attack timing or changes the game. Its lionesses have a small body
// of their own in the minion allowance (an ember for a head, the void on them always). Its suns, fang marks, crescents, flames, eruptions,
// the dark and the Nova Lion's flame stand up as cards (drawSunCloseFx). No per-frame closures or allocation: scratch at module scope.
import { SUN_ART, SUN_POSES, SUN_LOOK } from "./sun-titan-render.ts";
import { SUN, SUN_ECHO, sunHeading, sunDarkLevel } from "./sun-titan.ts";
import {
  blendActs, ACT_BLEND, defineSkeleton, solveTwoBone, aimWorld, createPose, resetPose, setEuler, setOffset, resolveBone, boneLocalToWorld, writeSkin, poseAnimalLeg,
  createGait, stepGait, meshBuilder, clamp01, smooth, kick, wobble, TIER_DETAIL,
} from "./close-view-beast-rig.ts";

const hex = (s) => parseInt(s.slice(1), 16);
export const SUN_RIG = Object.freeze({
  closeViewScale: 1.05,
  hip: .66, femur: .25, tibia: .25, hindCannon: .12, humerus: .24, radius: .25, foreCannon: .09, foot: .03, hipWidth: .14, shoulderWidth: .13,
  walk: Object.freeze({ stride: .62, stance: .6 }),
  settle: 7, stepAt: .1, stepTime: .26, turnRate: 4, attackTurnRate: 9, footLift: .12, bob: .02,
  blendMs: 140, deathMs: 2600, hitMs: 300, landMs: 480,
  breathe: Object.freeze({ rate: 1.4, chest: .012 }),
  seg: Object.freeze({ hide: Object.freeze({ full: 22, balanced: 14, low: 8 }), leg: Object.freeze({ full: 10, balanced: 8, low: 5 }) }),
  flares: Object.freeze({ full: 54, balanced: 30, low: 12 }), orb: .23, reach: .27,
  emit: Object.freeze({ orb: .9, orbCharge: .8, flare: .6, flareCharge: .5 }), // the glow of the orb and of its corona, at rest and fully charged (sunGlow 1)
  // its lionesses (the minion allowance)
  lioness: Object.freeze({ closeViewScale: 1.15 }),
});
const G0 = SUN_RIG;
const KEYS = ["hx", "hy", "drop", "front", "back", "tail", "head"], K = KEYS.length;
const KI = Object.freeze(Object.fromEntries(KEYS.map((k, i) => [k, i])));
const POSE_VEC = Object.freeze(Object.fromEntries(Object.entries(SUN_POSES).map(([n, p]) => [n, Float64Array.from(KEYS.map((k) => p[k] || 0))])));

// ------------------------------------------------------------------------------------------------ skeleton
const SPINE_AT = { pelvis: [-.38, .7], spine: [-.05, .72], chest: [.28, .7], neck: [.5, .86], head: [.66, 1.08],
  tail1: [-.62, .72], tail2: [-.84, .62], tail3: [-1.02, .5], tail4: [-1.18, .44], tail5: [-1.32, .5], tuft: [-1.4, .58] };
// The hide's sections, rump to the neck's top: [f, u (centre), half width, half height, bone a, bone b, weight on b].
// (2026-12-29, the Standard View's heavy lion: a deep chest under heavy shoulders, a tucked waist, a round haunch, a thick neck.)
const HIDE = [
  [-.7, .77, 0, 0, 'pelvis'], [-.68, .77, .13, .15, 'pelvis'], [-.62, .76, .22, .24, 'pelvis'], [-.5, .75, .26, .28, 'pelvis'], [-.36, .75, .23, .24, 'pelvis', 'spine', .4],
  [-.22, .76, .2, .2, 'spine', 'pelvis', .3], [-.08, .76, .21, .22, 'spine'], [.06, .75, .25, .29, 'spine', 'chest', .5], [.18, .73, .28, .35, 'chest'], [.3, .75, .28, .36, 'chest'],
  [.4, .81, .25, .31, 'chest', 'neck', .5], [.49, .89, .21, .23, 'neck'], [.56, .97, .17, .17, 'neck', 'head', .4], [.61, 1.03, .12, .11, 'head'], [.63, 1.06, 0, 0, 'head'],
];
const BONES = (() => {
  const W = {}, out = [], add = (name, parent, w) => { W[name] = w; const p = parent ? W[parent] : [0, 0, 0]; out.push({ name, parent, at: [w[0] - p[0], w[1] - p[1], w[2] - p[2]] }); };
  const S = (n) => [SPINE_AT[n][0], 0, SPINE_AT[n][1]];
  add('root', null, [0, 0, 0]); add('pelvis', 'root', S('pelvis')); add('spine', 'pelvis', S('spine')); add('chest', 'spine', S('chest'));
  add('neck', 'chest', S('neck')); add('head', 'neck', S('head')); add('corona', 'head', S('head'));
  add('tail1', 'pelvis', S('tail1')); add('tail2', 'tail1', S('tail2')); add('tail3', 'tail2', S('tail3')); add('tail4', 'tail3', S('tail4')); add('tail5', 'tail4', S('tail5')); add('tuft', 'tail5', S('tuft'));
  for (const [side, s] of [['L', -1], ['R', 1]]) {
    const hx = -.42, hz = G0.hip, hy = s * G0.hipWidth;
    add('thigh' + side, 'pelvis', [hx, hy, hz]); add('shin' + side, 'thigh' + side, [hx, hy, hz - G0.femur]); add('hock' + side, 'shin' + side, [hx, hy, hz - G0.femur - G0.tibia]); add('footH' + side, 'hock' + side, [hx, hy, hz - G0.femur - G0.tibia - G0.hindCannon]);
    const fx = .3, fz = G0.hip - .08, fy = s * G0.shoulderWidth;
    add('arm' + side, 'chest', [fx, fy, fz]); add('fore' + side, 'arm' + side, [fx, fy, fz - G0.humerus]); add('wrist' + side, 'fore' + side, [fx, fy, fz - G0.humerus - G0.radius]); add('footF' + side, 'wrist' + side, [fx, fy, fz - G0.humerus - G0.radius - G0.foreCannon]);
  }
  return out;
})();
export const SUN_SKELETON = defineSkeleton(BONES);
const BI = SUN_SKELETON.index;
const E_ORB = 1, E_FLARE = 2;
const LEGS = [
  { top: 'thighL', mid: 'shinL', low: 'hockL', foot: 'footHL', hind: true, side: -1 },
  { top: 'armL', mid: 'foreL', low: 'wristL', foot: 'footFL', hind: false, side: -1 },
  { top: 'thighR', mid: 'shinR', low: 'hockR', foot: 'footHR', hind: true, side: 1 },
  { top: 'armR', mid: 'foreR', low: 'wristR', foot: 'footFR', hind: false, side: 1 },
];
const WALK_PHASE = [0, .25, .5, .75];
const TAIL = ['tail1', 'tail2', 'tail3', 'tail4', 'tail5', 'tuft'];
const TAIL_I = Int16Array.from(TAIL.map((n) => BI[n]));

// ------------------------------------------------------------------------------------------------ the meshes
const A = SUN_ART;
const lerpHex = (a, b, t) => { t = Math.max(0, Math.min(1, t)); const ch = (sh) => Math.round(((a >> sh) & 255) + ((((b >> sh) & 255) - ((a >> sh) & 255)) * t)); return (ch(16) << 16) | (ch(8) << 8) | ch(0); };
const at = (bone, p) => { const i = BI[bone] * 3, w = SUN_SKELETON.bindWorld; return [p[0] - w[i], p[1] - w[i + 1], p[2] - w[i + 2]]; };
const C0 = { gold: hex(A.gold), light: hex(A.goldLight), deep: hex(A.goldDeep), belly: hex(A.belly), red: hex(A.red), redDeep: hex(A.redDeep), core: hex(A.core), orb: hex(A.orb), cg: hex(A.coronaGold), cr: hex(A.coronaRed), flame: hex(A.flame), ember: hex(A.ember), outline: hex(A.outline), ink: 0x120818 };
// The look (Tim, 2026-12-29: the Standard View's body in Close View): one continuous skinned hide in the Standard View's ramp (SUN_LOOK.hide),
// muscle proud of it on the bones that move it (the shoulder blades, the upper arms and forearms, the chest, the glutes, the thighs and
// the gaskins, the neck's cords), heavy legs on big paws; the head a lion's head shape made wholly of light (the orb channel: no eyes,
// no nose, no mouth), ringed by a mane of flame (the flare channel) that wraps the head, runs down the neck over the shoulders and swells
// as it charges; the tail grown out of the haunch in one taper to its burning tuft.
const frz = (a) => Object.freeze(a.map((x) => Array.isArray(x) ? frz(x) : x));
export const SUN_CV_LOOK = Object.freeze({
  hide: frz(SUN_LOOK.hide.map(hex)), belly: hex("#f6d79a"),
  // muscle: [bone, model point f r u (r mirrored), radius f r u, F, U]
  muscle: frz([
    ['chest', [.3, .2, .9], [.2, .07, .15], [.5, 0, -.86], [.86, 0, .5]], ['chest', [.47, .1, .52], [.13, .1, .14], [.3, 0, -1], [1, 0, .3]],
    ['arm', [.27, .2, .5], [.17, .09, .12], [.2, 0, -1], [1, 0, .2]], ['fore', [.32, .16, .24], [.12, .065, .075], [0, 0, -1], [1, 0, 0]],
    ['pelvis', [-.55, .18, .88], [.22, .08, .16], [1, 0, -.3], [.3, 0, 1]], ['thigh', [-.37, .21, .54], [.2, .1, .15], [-.3, 0, -1], [1, 0, -.3]],
    ['shin', [-.47, .16, .3], [.11, .06, .07], [.35, 0, -1], [1, 0, .35]], ['neck', [.48, .13, .93], [.16, .06, .09], [.8, 0, .6], [-.6, 0, .8]],
  ]),
  head: Object.freeze([[.56, 1.1, .12, .14], [.64, 1.13, .145, .15], [.72, 1.13, .135, .13], [.79, 1.1, .105, .1], [.86, 1.065, .085, .08], [.91, 1.045, .062, .058], [.94, 1.035, 0, 0]]),
  chin: Object.freeze([.8, 1.0, .09, .06, .045]),
  tail: frz([[-.5, .8, .11, 'pelvis', 'tail1', .2], [-.62, .74, .08, 'tail1'], [-.84, .63, .058, 'tail2'], [-1.02, .51, .047, 'tail3'], [-1.18, .45, .041, 'tail4'], [-1.32, .5, .036, 'tail5'], [-1.38, .56, .028, 'tuft'], [-1.41, .59, 0, 'tuft']]),
  maneLen: Object.freeze([.28, .5]), maneBack: Object.freeze([-.12, 0, .02]), neckMane: Object.freeze({ full: 22, balanced: 12, low: 5 }), ruff: Object.freeze({ full: 16, balanced: 11, low: 6 }),
});
const CL = SUN_CV_LOOK;
function buildMesh(tier, voided) {
  const C = C0, B = meshBuilder(SUN_SKELETON, TIER_DETAIL[tier]), low = tier === 'low', full = tier === 'full', vk = voided ? .78 : 0, H = CL.hide;
  const shade = (c, k = 1) => vk ? lerpHex(c, C.ink, vk * k) : c;
  // the hide: the Standard View's tawny gold, darker along the back, a cream belly, its red down the spine; void-touched, black from the top
  const tone = (i, k, st) => { const f = HIDE[i][0]; let c = st > 0 ? lerpHex(H[1], H[2], st * .45) : lerpHex(H[1], H[2], -st * .3);
    if (st < -.35) c = lerpHex(c, CL.belly, smooth(clamp01((-.35 - st) / .5)) * .8);
    if (st > .9 && f > -.6 && f < .46) c = lerpHex(c, C.redDeep, .55);
    return shade(c, .4 + .6 * clamp01(st + .3)); };
  B.color(H[1]).loft({ seg: G0.seg.hide[tier], sections: HIDE.map(([f, u, rx, rz, a, b, w]) => ({ at: [f, 0, u], rx, rz, bones: [a, b ?? a, w || 0] })), tone });
  // muscle on the bones that move it (mirrored; the low tier keeps the shoulder, the glute and the thigh)
  for (let m = 0; m < CL.muscle.length; m++) { const [bone, p, r, F, U] = CL.muscle[m]; if (low && m !== 0 && m !== 4 && m !== 5) continue;
    for (const sd of [-1, 1]) { const bn = bone === 'arm' || bone === 'fore' || bone === 'thigh' || bone === 'shin' ? bone + (sd < 0 ? 'L' : 'R') : bone;
      B.bone(bn).color(shade(m === 1 ? H[2] : H[1], .5)).ellipsoid({ at: at(bn, [p[0], p[1] * sd * .92, p[2]]), radius: [r[0], r[1] * .85, r[2]], F, U, rings: low ? 3 : 4, seg: low ? 6 : 8, minSeg: 4 }); } }
  // the head: a lion's head shape made wholly of light (the orb channel), no features
  B.color(C.core, E_ORB).loft({ seg: low ? 6 : full ? 12 : 9, minSeg: 5, sections: CL.head.map(([f, u, rx, rz], i) => ({ at: [f, 0, u], rx, rz, bones: ['head', i ? 'head' : 'neck', i ? 0 : .2] })) });
  { const c = CL.chin; B.bone('head').color(C.core, E_ORB).ellipsoid({ at: at('head', [c[0], 0, c[1]]), radius: [c[2], c[3], c[4]], rings: low ? 3 : 4, seg: low ? 6 : 8 }); }
  // the mane: flame-locks out of the back of the head in every direction but forward, swept back, longest down the neck (the corona bone,
  // so it swells as it charges), and more down the neck's crest and sides over the shoulders
  { const n = G0.flares[tier], mb = CL.maneBack; B.bone('corona');
    for (let i = 0; i < n; i++) { const k = (i + .5) / n, a = i * 2.39996, f = -.15 - .75 * k, rr = Math.sqrt(Math.max(0, 1 - f * f)), d0 = [f, rr * Math.cos(a), rr * Math.sin(a)];
      const low2 = clamp01(-d0[2] * .8 + .3), len = CL.maneLen[0] + (CL.maneLen[1] - CL.maneLen[0]) * low2, sw = [d0[0] - .45, d0[1], d0[2] - .15 * low2], m = Math.hypot(sw[0], sw[1], sw[2]), d = [sw[0] / m, sw[1] / m, sw[2] / m], w = .06 + .025 * low2;
      B.color(i % 3 === 0 ? C.cr : i % 3 === 1 ? C.cg : C.flame, E_FLARE).lathe({ at: [mb[0] + d0[0] * .12, mb[1] + d0[1] * .13, mb[2] + d0[2] * .13], F: d, rings: [[0, w], [len * .45, w * .75], [len, .003]], seg: low ? 3 : 4, caps: false }); }
    // the ruff: a ring of flame round the back rim of the face, out to every side (up, down and both flanks), leaning back
    const nr = CL.ruff[tier]; for (let i = 0; i < nr; i++) { const a = (i + .5) / nr * Math.PI * 2, cr = Math.cos(a), sr = Math.sin(a), len = .2 + .08 * Math.max(0, -sr) + .04 * (i % 2);
      B.color(i % 3 === 0 ? C.cr : i % 3 === 1 ? C.flame : C.cg, E_FLARE).lathe({ at: [mb[0] + .05, cr * .1, sr * .11], F: [-.45, cr, sr], rings: [[0, .055], [len * .5, .04], [len, .003]], seg: low ? 3 : 4, caps: false }); }
    const nn = CL.neckMane[tier];
    for (let i = 0; i < nn; i++) { const k = i / Math.max(1, nn - 1), f = .58 - k * .36, u = 1.02 - k * .16, sd = i % 2 ? 1 : -1, bone = f > .44 ? 'neck' : 'chest', len = .24 + .14 * Math.sin(k * Math.PI);
      const ring = (i % 4) / 3 - .5; B.bone(bone).color(i % 3 === 0 ? C.cr : i % 3 === 1 ? C.cg : C.flame, E_FLARE).lathe({ at: at(bone, [f, sd * (.06 + .1 * Math.abs(ring)), u - .05 * Math.abs(ring)]), F: [-.7, sd * (.35 + .5 * Math.abs(ring)), .55 - .5 * Math.abs(ring)], rings: [[0, .07], [len * .5, .05], [len, .003]], seg: low ? 3 : 4, caps: false }); } }
  // the tail: one taper out of the haunch, the hide's gold reddening toward its end, and its tuft of flame
  B.color(H[1]).loft({ seg: low ? 4 : 7, minSeg: 4, sections: CL.tail.map(([f, u, r, a, b, w]) => ({ at: [f, 0, u], rx: r, rz: r, bones: [a, b ?? a, w || 0] })),
    tone: (i, k, st) => shade(i > 4 ? C.red : i > 3 ? lerpHex(H[2], C.red, .5) : lerpHex(H[1], H[2], .3 + .3 * Math.max(0, st)), .5) });
  for (let i = 0; i < (low ? 3 : 6); i++) { const a = i / (low ? 3 : 6) * Math.PI * 2, dir = [-.4 + Math.cos(a) * .3, Math.sin(a) * .5, .9];
    B.bone('tuft').color(i % 2 ? C.flame : C.red, E_FLARE).lathe({ at: [0, 0, .01], F: dir, rings: [[0, .075], [.12, .055], [.26, .004]], seg: low ? 3 : 5, caps: false }); }
  if (!low) B.bone('tuft').color(C.core, E_FLARE).lathe({ at: [0, 0, .01], F: [-.2, 0, 1], rings: [[0, .04], [.08, .03], [.16, .002]], seg: 4, caps: false });
  // legs: heavy lion legs into big paws, darkening toward the ground
  const HIND = [[.08, .17, .2, 'p'], [0, .17, .19, 'p', 't', .5], [-.1, .14, .15, 't'], [-.2, .1, .1, 't', 'm', .5], [-.3, .078, .08, 'm'], [-.42, .07, .072, 'm', 'l', .5], [-.55, .07, .07, 'l'], [-.62, .078, .075, 'l']];
  const FORE = [[.06, .17, .18, 'p'], [0, .165, .18, 'p', 't', .5], [-.1, .135, .14, 't'], [-.22, .105, .108, 't', 'm', .5], [-.34, .09, .09, 'm'], [-.46, .082, .08, 'm', 'l', .5], [-.55, .085, .082, 'l']];
  for (const L of LEGS) {
    const W = SUN_SKELETON.bindWorld, t = BI[L.top] * 3, x = W[t], y = W[t + 1], z = W[t + 2], parent = L.hind ? 'pelvis' : 'chest', rows0 = L.hind ? HIND : FORE;
    const rows = rows0.filter((_, i) => !low || i % 2 === 0 || i === rows0.length - 1), bn = (a) => a === 'p' ? parent : a === 't' ? L.top : a === 'm' ? L.mid : L.low;
    B.color(H[1]).loft({ seg: G0.seg.leg[tier], up: [1, 0, 0], sections: rows.map(([u, rx, rz, a, b, w]) => ({ at: [x, y, z + u], rx, rz, bones: [bn(a), bn(b ?? a), w || 0] })),
      tone: (i) => shade(lerpHex(H[1], H[3], i / (rows.length - 1) * .7), .6) });
    B.bone(L.foot).color(shade(H[2], .5)).ellipsoid({ at: [.035, 0, .025], radius: [.12, .095, .045], rings: low ? 2 : 3, seg: low ? 5 : 8 });
  }
  return B.done();
}
const MESHES = new Map();
function meshFor(tier, form) { const k = `${form}:${tier}`; let m = MESHES.get(k); if (!m) { m = form === 'lioness' ? buildLionessMesh(tier) : buildMesh(tier, form === 'void'); MESHES.set(k, m); } return m; }
export function sunMesh(tier = 'full', e = null) { return meshFor(tier, e && sunVoidShown(e) ? 'void' : 'sun'); }
export const sunVoidShown = (e) => (Number(e?.sunVoid) || 0) > Math.max(.5, (Number(e?.sunVoidMax) || 0) * .12);

// ------------------------------------------------------------------------------------------------ the track
export function createSunTrack(kind = 'sunTitan') {
  return {
    pose: createPose(SUN_SKELETON),
    gait: createGait(LEGS.map((L, k) => ({ side: L.side * (L.hind ? G0.hipWidth : G0.shoulderWidth), fore: L.hind ? -.42 : .3, phase: WALK_PHASE[k] }))),
    v: new Float64Array(K), shown: new Float64Array(K), from: new Float64Array(K), key: '', blendAt: -Infinity, blendFor: 0,
    yaw: NaN, at: NaN, hp: NaN, hitAt: -Infinity, hitSide: 1, airWas: 0, landAt: -Infinity, landHard: 0, deathAt: null, deathDir: 1, x: 0, y: 0, z: 0, lookAt: NaN, tailSwing: 0,
    frame: { kind, tier: 'full', mesh: null, skin: null, boneCount: SUN_SKELETON.count, alpha: 1, hit: 0, emitK: new Float32Array(4), emitA: new Float32Array(4),
      x: 0, y: 0, z: 0, yaw: 0, scale: 1, shadow: 1, air: 0, feet: new Float64Array(8), phase: '', contact: 0, cloud: false },
  };
}
const H = new Float64Array(3), T = new Float64Array(3), LEGBONES = new Int16Array(4), LENS = new Float64Array(3), TMP = [0, 0, 0];
function poseBody(tr, e, x, y, z, yaw, S, t, reduce, dead, death, hit, land, glow) {
  const P = tr.pose, G = SUN_RIG, V = tr.shown, moving = tr.gait.moving, cyc = tr.gait.phase * Math.PI * 2, cf = Math.cos(yaw), sf = Math.sin(yaw);
  const roll = dead ? 1.25 * smooth((death - .2) / .35) * tr.deathDir : 0, twist = reduce ? 0 : (Number(e.sunTwist) || 0) * .5;
  resetPose(P);
  setEuler(P, BI.root, yaw, 0, roll + twist); P.scl[BI.root] = S; resolveBone(P, BI.root, x, y, z);
  const bob = moving * G.bob * (.5 - .5 * Math.cos(cyc * 2)), breathe = reduce ? 0 : Math.sin(t * Math.PI * 2 * G.breathe.rate / 3), drop = V[KI.drop];
  setOffset(P, BI.pelvis, 0, 0, -drop * .22 - bob - .03 * Math.abs(hit) - .06 * land - (dead ? .35 * smooth(death / .3) : 0));
  const pitch = (V[KI.back] - V[KI.front]) * .12 + (V[KI.hy] > .6 ? -.2 : 0); // pounce: stretched level; the plunge: tipped forward
  setEuler(P, BI.pelvis, reduce ? 0 : -moving * .04 * Math.sin(cyc), pitch, 0); resolveBone(P, BI.pelvis);
  setEuler(P, BI.spine, 0, -drop * .05, 0); resolveBone(P, BI.spine);
  setEuler(P, BI.chest, 0, drop * .08 - .02 * land, 0); P.scl[BI.chest] = 1 + breathe * G.breathe.chest; resolveBone(P, BI.chest);
  let look = 0; if (tr.lookAt === tr.lookAt) look = tr.lookAt;
  // the neck reaches forward (hx) and down (hy) for the bite and the plunge, back and up for the charge
  setEuler(P, BI.neck, look * .45, V[KI.hy] * .55 - V[KI.hx] * .1 + .25 * hit, 0); setOffset(P, BI.neck, V[KI.hx] * .12, 0, 0); resolveBone(P, BI.neck);
  setEuler(P, BI.head, look * .3 + (reduce ? 0 : .02 * wobble(t * .7, 5)), V[KI.hy] * .3, -hit * .2 * tr.hitSide); setOffset(P, BI.head, V[KI.hx] * .1, 0, -V[KI.hy] * .08); resolveBone(P, BI.head);
  const swell = (dead ? .45 : (.8 + .35 * glow) * V[KI.head]) * (reduce ? 1 : 1 + .04 * Math.sin(t * 6)); setEuler(P, BI.corona, 0, 0, reduce ? 0 : .04 * Math.sin(t * 2.3)); P.scl[BI.corona] = swell; resolveBone(P, BI.corona);
  // the tail: raised high (coiled) or swept low and forward (the lash), a slow sway at rest
  const lift = V[KI.tail];
  for (let i = 0; i < TAIL_I.length; i++) { const w = (i + 1) / TAIL_I.length, sw = (reduce ? 0 : .08 * Math.sin(t * 1.6 - i * .7) * w + moving * .06 * Math.sin(cyc + i * .5)) + tr.tailSwing * (i < 2 ? .5 : 1);
    setEuler(P, TAIL_I[i], sw, -lift * (i < 2 ? .35 : .22) + (i === 0 ? -.25 : 0) - .03 * land, 0); resolveBone(P, TAIL_I[i]); }
  // legs: planted by the gait; in a leap the forelegs reach forward and the hind legs stretch back (front/back)
  const air = Number(e.sunAir) || 0;
  for (let k = 0; k < 4; k++) {
    const L = LEGS[k], top = BI[L.top], hi = top * 3, footH = (G.foot + .01) * S, len = (L.hind ? G.femur + G.tibia + G.hindCannon : G.humerus + G.radius + G.foreCannon) * S;
    resolveBone(P, top); H[0] = P.wp[hi]; H[1] = P.wp[hi + 1]; H[2] = P.wp[hi + 2];
    const lift2 = tr.gait.out[k * 4 + 2]; let fx = tr.gait.out[k * 4], fy = tr.gait.out[k * 4 + 1], fz = z + footH + lift2 * G.footLift * S;
    const body = L.hind ? 'pelvis' : 'chest', bi = BI[body] * 3, jf = SUN_SKELETON.bindWorld[hi] - SUN_SKELETON.bindWorld[bi], ju = SUN_SKELETON.bindWorld[hi + 2] - SUN_SKELETON.bindWorld[bi + 2], sd = L.side * (L.hind ? G.hipWidth : G.shoulderWidth);
    const spread = L.hind ? V[KI.back] : V[KI.front];
    if (air > .05 || Math.abs(spread) > .3) { const reach = L.hind ? Math.min(0, spread) * .55 : Math.max(0, spread) * .55; const p = boneLocalToWorld(P, body, jf + reach + (L.hind ? -.05 : .05), sd, ju - len / S * (air > .05 ? .78 : .95), TMP); const k2 = air > .05 ? 1 : clamp01(Math.abs(spread) - .3); fx += (p[0] - fx) * k2; fy += (p[1] - fy) * k2; fz += (p[2] - fz) * k2; }
    if (dead) { const p = boneLocalToWorld(P, 'root', L.hind ? -.42 : .3, L.side * .45, G.foot + .2 * smooth(death / .3), T); fx = p[0]; fy = p[1]; fz = p[2]; }
    T[0] = fx; T[1] = fy; T[2] = fz;
    const bend = Math.min(1, lift2 * .9 + drop * .6);
    LEGBONES[0] = top; LEGBONES[1] = BI[L.mid]; LEGBONES[2] = BI[L.low]; LEGBONES[3] = BI[L.foot];
    LENS[0] = (L.hind ? G.femur : G.humerus) * S; LENS[1] = (L.hind ? G.tibia : G.radius) * S; LENS[2] = (L.hind ? G.hindCannon : G.foreCannon) * S;
    poseAnimalLeg(P, LEGBONES, H, T, LENS, cf, sf, L.hind, bend, lift2 > 0 ? -.4 * lift2 : 0, L.hind ? -.3 - .4 * bend : .05 + .8 * bend);
    tr.frame.feet[k * 2] = tr.gait.out[k * 4 + 3]; tr.frame.feet[k * 2 + 1] = lift2;
  }
}
export const sunPoseName = (e) => e?.dead ? 'rest' : (e?.sunPose && SUN_POSES[e.sunPose] ? e.sunPose : 'rest');
export function sampleSun(tr, e, env) {
  const now = env.now, reduce = !!env.reduce, S = Math.max(.25, Math.min(6, Number(env.scale) || 1)), G = SUN_RIG;
  const gapMs = Number.isFinite(tr.at) ? now - tr.at : Infinity, dt = Number.isFinite(gapMs) ? Math.min(.1, Math.max(0, gapMs / 1000)) : 0; tr.at = now;
  const dead = !!env.dead;
  if (dead && tr.deathAt == null) tr.deathAt = now;
  if (!dead) { tr.deathAt = null; tr.x = env.x; tr.y = env.y; tr.z = env.z; }
  const death = tr.deathAt == null ? 0 : (now - tr.deathAt) / G.deathMs;
  if (death >= 1) return null;
  const x = tr.x, y = tr.y, t = reduce ? 0 : now / 1000, name = sunPoseName(e);
  blendActs(tr, name, POSE_VEC[name] || POSE_VEC.rest, K, now, gapMs, G.blendMs, false, ACT_BLEND.shared);
  const tailWant = -(Number(e.sunTail) || 0) * 1.4 + (name === 'lashWind' ? .7 : 0); tr.tailSwing = reduce || !(dt > 0) ? tailWant : tr.tailSwing + (tailWant - tr.tailSwing) * Math.min(1, dt * 16);
  const air = dead ? 0 : Math.max(0, Number(e.sunAir) || 0), comet = dead ? 0 : clamp01(Number(e.sunComet) || 0), glow = dead ? 0 : Math.max(0, Math.min(1.2, Number(e.sunGlow) || 0));
  const h = e.sunHeading; let aim = tr.yaw; const dx = env.x - tr.gait.x, dy = env.y - tr.gait.y;
  if (h && (h.x * h.x + h.y * h.y) > 1e-4) aim = Math.atan2(h.y, h.x); else if (Number.isFinite(dx) && Math.sqrt(dx * dx + dy * dy) > .004 * Math.max(1, dt * 60)) aim = Math.atan2(dy, dx);
  if (!Number.isFinite(aim)) aim = e.facingX < 0 ? Math.PI : 0;
  if (!Number.isFinite(tr.yaw)) tr.yaw = aim;
  if (!dead) { const delta = Math.atan2(Math.sin(aim - tr.yaw), Math.cos(aim - tr.yaw)), attacking = !!e.pack?.attack || !!e.sunPose; tr.yaw += Math.max(-1, Math.min(1, dt * (attacking ? G.attackTurnRate : G.turnRate))) * delta; }
  const yaw = tr.yaw, cf = Math.cos(yaw), sf = Math.sin(yaw);
  tr.lookAt = NaN; if (env.target && !dead) { const a = Math.atan2(env.target.y - y, env.target.x - x) - yaw; tr.lookAt = Math.max(-.6, Math.min(.6, Math.atan2(Math.sin(a), Math.cos(a)))) * .5; }
  if (!dead && Number.isFinite(tr.hp) && e.hp < tr.hp) { tr.hitAt = now; const px = env.target?.x ?? x, py = env.target?.y ?? y; tr.hitSide = Math.sign((px - x) * -sf + (py - y) * cf) || 1; }
  tr.hp = e.hp;
  if (tr.airWas > .1 && air <= .1) { tr.landAt = now; tr.landHard = Math.min(1, tr.airWas / 2 + .3); }
  tr.airWas = air;
  if (dead && death < 1e-9) { const px = env.target?.x ?? x, py = env.target?.y ?? y; tr.deathDir = (px - x) * -sf + (py - y) * cf > 0 ? -1 : 1; }
  const hitT = (now - tr.hitAt) / 1000, hit = hitT < G.hitMs / 1000 ? kick(hitT, 16, 10) : 0, landT = (now - tr.landAt) / 1000, land = landT < G.landMs / 1000 ? Math.max(0, kick(landT, 8, 6)) * tr.landHard : 0;
  for (let k = 0; k < 4; k++) { tr.gait.side[k] = LEGS[k].side * (LEGS[k].hind ? G.hipWidth : G.shoulderWidth) * S; tr.gait.fore[k] = (LEGS[k].hind ? -.42 : .3) * S; }
  const still = (!!e.pack?.attack && !['breath'].includes(name)) || air > .1 || dead || e.fleeFade != null;
  stepGait(tr.gait, env.x, env.y, yaw, now, { stride: G.walk.stride * S, stance: G.walk.stance, settle: G.settle, still, snapDistance: 3 * S, stepAt: G.stepAt * S, stepTime: G.stepTime, maxStepping: 2 });
  poseBody(tr, e, x, y, env.z + air, yaw, S, t, reduce, dead, death, hit, land, glow);
  writeSkin(tr.pose);
  const F = tr.frame, life = dead ? Math.max(0, 1 - death * 2.5) : 1, pulse = reduce ? 1 : 1 + .06 * Math.sin(t * 6);
  F.emitK[0] = life * (G.emit.orb + glow * G.emit.orbCharge) * pulse; F.emitK[1] = life * (G.emit.flare + glow * G.emit.flareCharge); F.emitK[2] = 0; F.emitK[3] = 0;
  F.emitA[0] = 1; F.emitA[1] = 1; F.emitA[2] = 1; F.emitA[3] = 1;
  F.tier = env.tier || 'full'; F.mesh = sunMesh(F.tier, e); F.skin = tr.pose.skin;
  const fade = e.fleeFade != null ? clamp01(e.fleeFade) : 1; F.alpha = fade * (1 - comet * .9) * (dead ? 1 - clamp01((death - .82) / .18) : 1);
  F.hit = Math.max(0, Math.min(1, Number(e.hitFlash) || 0)) * .8 + Math.max(0, hit) * .4;
  F.x = x; F.y = y; F.z = env.z; F.yaw = yaw; F.scale = S; F.air = air; F.shadow = 1 - Math.min(.6, air / (3 * S)); F.phase = name; F.contact = 0; F.cloud = false;
  return F;
}

// ------------------------------------------------------------------------------------------------ the lioness (the minion allowance)
// A sleek lioness on twelve bones (BEAST_SLOT.minion.maxBones): the pelvis is the root and carries the whole torso (no chest bone, so
// the head can have a jaw); a red lioness head (Tim, 2026-12-07: a real lioness head, no mane, red from the neck up, a deeper red toward
// a dark muzzle, amber eyes) with a jaw that opens to bite; a tail with a small flame at its tip; legs jointed at the elbow and knee
// (two bones each: the lower bone carries the forearm and paw, or the shin, hock and paw, its chord upright in the bind pose so the
// two-bone solver can aim it), planted by the shared gait. Gold, with black void shading over the back.
export const LIONESS = Object.freeze({
  pelvis: [-.28, .5], head: [.5, .66], jaw: [.6, .6], tail: [-.5, .56],
  hip: [-.3, .085, .48], shoulder: [.24, .08, .46], upper: .2, lowerHind: .28, lowerFore: .26,
  walk: Object.freeze({ stride: .42, stance: .62 }), turn: 7, deathMs: 1200, bite: .55, face: Object.freeze({ red: 0xc4261c, deep: 0x7e1410, muzzle: 0x4a0b0a, nose: 0x1c0606, eye: 0xffb02e, tooth: 0xf3e6c8 }),
});
const LZ = LIONESS;
const LIONESS_BONES = (() => { const out = [], W = {}, add = (n, p, w) => { W[n] = w; const q = p ? W[p] : [0, 0, 0]; out.push({ name: n, parent: p, at: [w[0] - q[0], w[1] - q[1], w[2] - q[2]] }); };
  add('pelvis', null, [LZ.pelvis[0], 0, LZ.pelvis[1]]); add('head', 'pelvis', [LZ.head[0], 0, LZ.head[1]]); add('jaw', 'head', [LZ.jaw[0], 0, LZ.jaw[1]]); add('tail', 'pelvis', [LZ.tail[0], 0, LZ.tail[1]]);
  for (const [s, k] of [['L', -1], ['R', 1]]) {
    add('thigh' + s, 'pelvis', [LZ.hip[0], k * LZ.hip[1], LZ.hip[2]]); add('shin' + s, 'thigh' + s, [LZ.hip[0], k * LZ.hip[1], LZ.hip[2] - LZ.upper]);
    add('arm' + s, 'pelvis', [LZ.shoulder[0], k * LZ.shoulder[1], LZ.shoulder[2]]); add('fore' + s, 'arm' + s, [LZ.shoulder[0], k * LZ.shoulder[1], LZ.shoulder[2] - LZ.upper]);
  }
  return out; })();
export const LIONESS_SKELETON = defineSkeleton(LIONESS_BONES);
const LB = LIONESS_SKELETON.index;
const LLEGS = [
  { top: 'thighL', low: 'shinL', hind: true, side: -1 }, { top: 'armL', low: 'foreL', hind: false, side: -1 },
  { top: 'thighR', low: 'shinR', hind: true, side: 1 }, { top: 'armR', low: 'foreR', hind: false, side: 1 },
];
const LLEG_TOP = Int16Array.from(LLEGS.map((L) => LB[L.top])), LLEG_LOW = Int16Array.from(LLEGS.map((L) => LB[L.low]));
function buildLionessMesh(tier) {
  const B = meshBuilder(LIONESS_SKELETON, TIER_DETAIL[tier]), low = tier === 'low', full = tier === 'full', C = C0, HC = LZ.face;
  const lat = (bone, p) => { const i = LB[bone] * 3, w = LIONESS_SKELETON.bindWorld; return [p[0] - w[i], p[1] - w[i + 1], p[2] - w[i + 2]]; };
  const voidTone = (c, st) => lerpHex(c, C.ink, .78 * smooth(clamp01((st + .15) / 1.05))); // black void shading from the back down
  // the body: rump to the throat; the neck lifts into the head and turns red (Tim: the gold neck blending into the red head)
  const BODY = [[-.52, .52, 0, 0, 'pelvis'], [-.5, .52, .07, .08, 'pelvis'], [-.42, .52, .12, .13, 'pelvis'], [-.28, .53, .12, .12, 'pelvis'], [-.12, .54, .1, .1, 'pelvis'],
    [.04, .53, .11, .13, 'pelvis'], [.18, .52, .13, .16, 'pelvis'], [.3, .55, .12, .14, 'pelvis'], [.4, .61, .085, .09, 'pelvis', 'head', .4], [.47, .65, .07, .075, 'pelvis', 'head', .85], [.5, .67, 0, 0, 'head']];
  const rows = low ? BODY.filter((_, i) => i % 2 === 0 || i === BODY.length - 1) : BODY;
  B.color(C.gold).loft({ seg: full ? 9 : low ? 5 : 7, minSeg: low ? 4 : 5, sections: rows.map(([f, u, rx, rz, a, b2, w]) => ({ at: [f, 0, u], rx, rz, bones: [a, b2 ?? a, w || 0] })),
    tone: (i, k, st) => { const f = rows[i][0]; let c = lerpHex(C.gold, C.belly, smooth(clamp01((-.15 - st) / .6))); c = voidTone(c, st);
      return f > .34 ? lerpHex(c, HC.red, smooth((f - .34) / .14)) : c; } });
  // the head: a red skull, a deeper red muzzle and its dark nose, ears, amber eyes; the lower jaw on its own bone (it opens to bite)
  B.bone('head').color(HC.red).ellipsoid({ at: [.03, 0, .01], radius: [.125, .095, .095], rings: low ? 3 : 5, seg: low ? 6 : 9 });
  B.color(HC.deep).ellipsoid({ at: [.135, 0, -.03], radius: [.095, .066, .056], rings: low ? 3 : 4, seg: low ? 5 : 8 });
  B.color(HC.muzzle).ellipsoid({ at: [.215, 0, -.014], radius: [.032, .034, .026], rings: 2, seg: low ? 4 : 6 });
  if (!low) { for (const k of [-1, 1]) {
      B.color(HC.red).lathe({ at: [-.03, k * .055, .07], F: [-.25, k * .35, 1], rings: [[0, .035], [.07, .004]], seg: 4, caps: true });
      B.color(HC.eye, E_ORB).ellipsoid({ at: [.085, k * .052, .035], radius: [.016, .012, .012], rings: 2, seg: 4 }); } }
  B.bone('jaw').color(HC.deep).ellipsoid({ at: [.065, 0, -.03], radius: [.085, .05, .027], rings: low ? 2 : 3, seg: low ? 4 : 7 });
  if (full) B.color(HC.tooth).ellipsoid({ at: [.1, 0, -.004], radius: [.035, .03, .006], rings: 2, seg: 5 });
  // the tail: long and thin, its last stretch red, a small flame at its tip
  B.color(C.gold).loft({ seg: low ? 3 : 5, minSeg: 3, sections: [[-.48, .54, .03, 'pelvis', 'tail', .5], [-.62, .45, .024, 'tail'], [-.78, .38, .02, 'tail'], [-.9, .42, .016, 'tail'], [-.94, .46, 0, 'tail']]
    .map(([f, u, r, a, b2, w]) => ({ at: [f, 0, u], rx: r, rz: r, bones: [a, b2 ?? a, w || 0] })), tone: (i) => i > 2 ? C.red : voidTone(C.gold, .5) });
  if (!low) B.bone('tail').color(C.flame, E_FLARE).lathe({ at: lat('tail', [-.93, 0, .45]), F: [-.4, 0, 1], rings: [[0, .03], [.09, .002]], seg: 4, caps: false });
  // legs: a muscled upper leg blended into the body, the lower leg (forearm and paw, or shin, hock and paw) and a paw
  for (const L of LLEGS) {
    const W = LIONESS_SKELETON.bindWorld, i = LB[L.top] * 3, x = W[i], y = W[i + 1], z = W[i + 2], up = [1, 0, 0];
    const top = L.hind ? [[.04, .09, .11, 'pelvis', L.top, .5], [-.06, .075, .088, L.top], [-.16, .045, .05, L.top], [-.21, .04, .042, L.top, L.low, .5]]
      : [[.03, .065, .075, 'pelvis', L.top, .5], [-.08, .052, .058, L.top], [-.21, .038, .04, L.top, L.low, .5]];
    B.color(C.gold).loft({ seg: low ? 3 : 5, minSeg: low ? 3 : 4, up, caps: false, sections: (low ? [top[0], top[top.length - 1]] : top).map(([u, rx, rz, a, b2, w]) => ({ at: [x, y, z + u], rx, rz, bones: [a, b2 ?? a, w || 0] })),
      tone: (k, kk, st) => voidTone(L.side > 0 ? C.gold : lerpHex(C.gold, C.deep, .3), (st + 1) * .35) });
    const lowR = L.hind ? [[-.21, .04, .042, 0], [-.3, .03, .032, -.06], [-.36, .028, .03, -.07], [-.45, .026, .028, -.01], [-.48, .03, .03, 0]]
      : [[-.21, .038, .04, 0], [-.33, .03, .032, 0], [-.43, .027, .028, .005], [-.46, .03, .03, .01]];
    B.color(C.gold).loft({ seg: low ? 3 : 5, minSeg: low ? 3 : 4, up, sections: (low ? [lowR[0], lowR[lowR.length - 1]] : full ? lowR : lowR.filter((_, k) => k !== 1)).map(([u, rx, rz, df], i0) => ({ at: [x + df, y, z + u], rx, rz, bones: [i0 === 0 ? L.top : L.low, L.low, i0 === 0 ? .5 : 0] })),
      tone: () => voidTone(lerpHex(C.gold, C.deep, .25), .2) });
    if (!low) B.bone(L.low).color(lerpHex(C.light, C.ink, .2)).ellipsoid({ at: lat(L.low, [x + .03, y, z - .465]), radius: [.05, .035, .018], rings: 2, seg: full ? 6 : 5 });
  }
  return B.done();
}
export function lionessMesh(tier = 'full') { return meshFor(tier, 'lioness'); }
export function createLionessTrack() {
  return { pose: createPose(LIONESS_SKELETON), at: NaN, yaw: NaN, deathAt: null, deathDir: 1, hitAt: -Infinity, hp: NaN, bite: 0,
    gait: createGait(LLEGS.map((L, k) => ({ side: L.side * (L.hind ? LZ.hip[1] : LZ.shoulder[1]), fore: L.hind ? LZ.hip[0] : LZ.shoulder[0], phase: WALK_PHASE[k] }))),
    frame: { kind: 'sunLioness', tier: 'full', mesh: null, skin: null, boneCount: LIONESS_SKELETON.count, alpha: 1, hit: 0, emitK: new Float32Array(4), emitA: new Float32Array(4),
      x: 0, y: 0, z: 0, yaw: 0, scale: 1, shadow: 1, air: 0, feet: new Float64Array(8), phase: '', contact: 0, cloud: false } };
}
const LH = new Float64Array(3), LT = new Float64Array(3), LJ = new Float64Array(3), LPOLE = new Float64Array(3);
export function sampleLioness(tr, e, env) {
  const now = env.now, reduce = !!env.reduce, S = Math.max(.25, Math.min(4, Number(env.scale) || 1)), dead = !!env.dead;
  const dt = Number.isFinite(tr.at) ? Math.min(.1, Math.max(0, (now - tr.at) / 1000)) : 0; tr.at = now;
  if (dead && tr.deathAt == null) tr.deathAt = now; if (!dead) tr.deathAt = null; const death = tr.deathAt == null ? 0 : (now - tr.deathAt) / LZ.deathMs; if (death >= 1) return null;
  const dx = env.x - tr.gait.x, dy = env.y - tr.gait.y; let aim = Number.isFinite(tr.yaw) ? tr.yaw : (e.facingX < 0 ? Math.PI : 0);
  if (Number.isFinite(dx) && Math.hypot(dx, dy) > .003) aim = Math.atan2(dy, dx); else if (env.target) aim = Math.atan2(env.target.y - env.y, env.target.x - env.x);
  if (!Number.isFinite(tr.yaw)) tr.yaw = aim; if (!dead) tr.yaw += Math.atan2(Math.sin(aim - tr.yaw), Math.cos(aim - tr.yaw)) * Math.min(1, dt * LZ.turn);
  const yaw = tr.yaw, cf = Math.cos(yaw), sf = Math.sin(yaw), t = reduce ? 0 : now / 1000;
  if (!dead && Number.isFinite(tr.hp) && e.hp < tr.hp) tr.hitAt = now; tr.hp = e.hp;
  const ph = e.pack?.attack ? e.pack.phase : null, wind = ph === 'windup' ? 1 : 0, strike = ph && ph !== 'windup' ? 1 : 0;
  const biteTo = dead ? .3 : strike ? 1 : wind * .25; tr.bite = reduce || !(dt > 0) ? biteTo : tr.bite + (biteTo - tr.bite) * Math.min(1, dt * 14);
  for (let k = 0; k < 4; k++) { const L = LLEGS[k]; tr.gait.side[k] = L.side * (L.hind ? LZ.hip[1] : LZ.shoulder[1]) * S; tr.gait.fore[k] = (L.hind ? LZ.hip[0] : LZ.shoulder[0]) * S; }
  stepGait(tr.gait, env.x, env.y, yaw, now, { stride: LZ.walk.stride * S, stance: LZ.walk.stance, settle: 8, still: dead || !!strike, snapDistance: 2 * S, stepAt: .06 * S, stepTime: .2, maxStepping: 2 });
  const P = tr.pose, moving = tr.gait.moving, cyc = tr.gait.phase * Math.PI * 2, hitK = (now - tr.hitAt) < 260 ? kick((now - tr.hitAt) / 1000, 16, 10) : 0;
  const crouch = wind * .06 + (dead ? .32 * smooth(death * 3) : 0), bob = moving * .012 * (.5 - .5 * Math.cos(cyc * 2));
  resetPose(P);
  setEuler(P, LB.pelvis, yaw, (dead ? 0 : wind * .06 - strike * .04) + .1 * hitK, dead ? 1.3 * smooth(death * 3) * tr.deathDir : 0); P.scl[LB.pelvis] = S;
  const px = env.x + cf * LZ.pelvis[0] * S, py = env.y + sf * LZ.pelvis[0] * S, pz = env.z + (LZ.pelvis[1] - crouch - bob) * S;
  resolveBone(P, LB.pelvis, px - LZ.pelvis[0], py, pz - LZ.pelvis[1]);
  let look = 0; if (env.target && !dead) { const a = Math.atan2(env.target.y - env.y, env.target.x - env.x) - yaw; look = Math.max(-.7, Math.min(.7, Math.atan2(Math.sin(a), Math.cos(a)))) * .6; }
  setEuler(P, LB.head, look, -wind * .15 + strike * .2 + (dead ? .4 : 0) + (reduce ? 0 : .03 * Math.sin(t * 1.3)), 0); resolveBone(P, LB.head);
  setEuler(P, LB.jaw, 0, tr.bite * LZ.bite, 0); resolveBone(P, LB.jaw);
  setEuler(P, LB.tail, reduce ? 0 : .25 * Math.sin(t * 1.7) + moving * .15 * Math.sin(cyc), .35 - wind * .3, 0); resolveBone(P, LB.tail);
  for (let k = 0; k < 4; k++) {
    const L = LLEGS[k], top = LLEG_TOP[k], low = LLEG_LOW[k]; resolveBone(P, top); LH[0] = P.wp[top * 3]; LH[1] = P.wp[top * 3 + 1]; LH[2] = P.wp[top * 3 + 2];
    const lift = tr.gait.out[k * 4 + 2]; LT[0] = tr.gait.out[k * 4]; LT[1] = tr.gait.out[k * 4 + 1]; LT[2] = env.z + (.03 + lift * .09) * S;
    if (strike && !L.hind) { const r = .22 * S; LT[0] += cf * r; LT[1] += sf * r; LT[2] += .08 * S; } // the forepaws reach as she bites
    if (dead) { const a = L.hind ? -1 : 1, r = .35 * S; LT[0] = LH[0] + cf * a * r - sf * L.side * .25 * S * tr.deathDir; LT[1] = LH[1] + sf * a * r + cf * L.side * .25 * S * tr.deathDir; LT[2] = env.z + .05 * S; }
    LPOLE[0] = cf * (L.hind ? 1 : -1); LPOLE[1] = sf * (L.hind ? 1 : -1); LPOLE[2] = 0;
    const l2 = (L.hind ? LZ.lowerHind : LZ.lowerFore) * S;
    solveTwoBone(LH, LT, LZ.upper * S, l2, LPOLE, LJ);
    aimWorld(P, top, -3, LJ[0] - LH[0], LJ[1] - LH[1], LJ[2] - LH[2], cf, sf, 0); resolveBone(P, top);
    aimWorld(P, low, -3, LT[0] - LJ[0], LT[1] - LJ[1], LT[2] - LJ[2], cf, sf, 0); resolveBone(P, low);
    tr.frame.feet[k * 2] = tr.gait.out[k * 4 + 3]; tr.frame.feet[k * 2 + 1] = lift;
  }
  writeSkin(P);
  const F = tr.frame; F.emitK[0] = .8 * (dead ? 1 - death : 1); F.emitK[1] = 1.1 * (dead ? 1 - death : 1); F.emitK[2] = 0; F.emitK[3] = 0; F.emitA.fill(1);
  F.tier = env.tier || 'full'; F.mesh = lionessMesh(F.tier); F.skin = P.skin; F.alpha = (e.fleeFade != null ? clamp01(e.fleeFade) : 1) * (dead ? 1 - clamp01((death - .7) / .3) : 1); F.hit = Math.max(0, Math.min(1, Number(e.hitFlash) || 0)) * .8;
  F.x = env.x; F.y = env.y; F.z = env.z; F.yaw = yaw; F.scale = S; F.air = 0; F.shadow = 1; F.phase = strike ? 'bite' : wind ? 'crouch' : moving > .1 ? 'walk' : 'rest'; F.contact = 0; F.cloud = false;
  return F;
}

// ------------------------------------------------------------------------------------------------ cards
// Its suns, launched bite marks, fang marks, crescents, eruption columns, the flamethrower's stream, the comet, the dark (stacked opaque
// cards across the zone, so what is inside it cannot be seen), and the Nova Lion's flame from the Wayfarer. `card(X, Y, z0, z1, hw, kind,
// alpha, colour, light)`: kind 0 is solid, 11 a glow. No allocation.
export const SUN_CARDS = Object.freeze({ head: 1.55, orb: .22, shot: .28, fang: .12, wave: 1.2, column: 2.6, breath: .3, darkUp: 3.2, darkRows: 5, smoke: 5, smokeC: 0x1e0e2c, glow: 0xffb02e, hot: 0xfff1b0, red: 0xc4261c, dark: 0x050309, edge: 0x1a0c2a });
export function drawSunCloseFx(enemies, card, reduce = false, now = 0, nova = null) {
  const Cd = SUN_CARDS, t = reduce ? 0 : now / 1000;
  for (const e of enemies || []) {
    if (e.kind !== 'sunTitan' && e.kind !== 'mimicEye') continue; const F = e.sunFx; if (!F) continue; // the Mimic Eye's Sun Titan form too
    for (const q of F.orbs) if (q.on) { card(q.x + .5, q.y + .62, .9 - Cd.orb, .9 + Cd.orb, Cd.orb * 1.8, 11, .55, Cd.glow, 0); card(q.x + .5, q.y + .62, .9 - Cd.orb * .6, .9 + Cd.orb * .6, Cd.orb * .7, 11, 1, Cd.hot, 0); }
    for (const q of F.shots) if (q.on) { card(q.x + .5, q.y + .62, 1 - Cd.shot, 1 + Cd.shot, Cd.shot * 1.6, 11, .8, Cd.red, 0); card(q.x + .5, q.y + .62, 1 - Cd.shot * .5, 1 + Cd.shot * .5, Cd.shot, 11, 1, Cd.hot, 0); }
    for (const q of F.fangs) { if (!q.on) continue; const k = q.t / (q.life || 1), al = (q.t >= SUN.bite.arm ? 1 : .45) * Math.max(0, 1 - k * k) * (q.spent ? .5 : 1);
      for (let j = 0; j <= 3; j++) { const u = j / 3, x = q.x0 + (q.x1 - q.x0) * u + .5, y = q.y0 + (q.y1 - q.y0) * u + .62; card(x, y, 1.05, 1.25, Cd.fang, 11, al, j % 2 ? Cd.hot : Cd.red, 0); } }
    for (const q of F.waves) { if (!q.on) continue; const rise = q.rise > 0 ? 1 - q.rise / SUN.pounce.rise : 1; card(q.x + .5, q.y + .62, 0, Cd.wave * rise, q.r * 1.4, 11, .85, Cd.glow, 0); card(q.x + .5, q.y + .62, 0, Cd.wave * rise * .7, q.r * .6, 11, .9, Cd.hot, 0); }
    for (const q of F.erupts) { if (!q.on || !q.armed || q.t < q.warn) continue; const k = Math.min(1, (q.t - q.warn) / (q.live || .3)); card(q.x + .5, q.y + .62, 0, Cd.column * (.5 + .5 * k), q.r * .7, 11, 1 - k * .6, Cd.glow, 0); card(q.x + .5, q.y + .62, 0, Cd.column * .7, q.r * .3, 11, 1 - k * .5, Cd.hot, 0); }
    for (const q of F.flames) { if (!q.on) continue; const k = q.t / (q.life || 1), a = Math.max(0, Math.min(1, (1 - k) * 3)) * Math.min(1, q.t * 6);
      for (let j = 0; j < 2; j++) { const ph = (t * 1.6 + j * .5 + q.x * .13) % 1; card(q.x + .5 + (j - .5) * q.r * .6, q.y + .62, 0, .3 + .35 * (1 - ph), q.r * .35, 11, a * (1 - ph * .5), j ? Cd.glow : Cd.red, 0); } }
    if (!e.dead && e.sunPose === 'breath') { const h = sunHeading(e), hx = e.x + .5 + h.x * .9, hy = e.y + .62 + h.y * .9, L = SUN.breath.length, half = Math.tan(SUN.breath.arc * Math.PI / 360);
      for (let i = 0; i < 7; i++) { const ph = (t * 2.4 + i / 7) % 1, d = ph * L, w = half * d * .8 + .15; card(hx + h.x * d, hy + h.y * d, Cd.head - .3 - ph * 1.1 - w * .5, Cd.head - .3 - ph * 1.1 + w * .5, w * .6, 11, (1 - ph) * .85, ph < .3 ? Cd.hot : ph < .65 ? Cd.glow : Cd.red, 0); } }
    if (!e.dead && e.sunComet > 0) { const h = sunHeading(e), k = e.sunComet; for (let i = 0; i < 6; i++) { const d = i * .45; card(e.x + .5 - h.x * d, e.y + .62 - h.y * d, .5 + i * .03, 1.3 - i * .06, .45 - i * .06, 11, k * (1 - i / 6), i ? Cd.glow : Cd.hot, 0); } }
    if (!e.dead && !e.sunHidden && sunVoidShown(e)) { const k = Math.min(1, (Number(e.sunVoid) || 0) / Math.max(1, Number(e.sunVoidMax) || 1) * 1.6), sc = Math.max(1, Number(e.scale) || 1); // void smoke off its back
      for (let i = 0; i < Cd.smoke; i++) { const ph = (t * .45 + i / Cd.smoke) % 1, off = (i / (Cd.smoke - 1) - .5) * .9 * sc; card(e.x + .5 + off, e.y + .62, (.9 + ph * 1.1) * sc, (1.1 + ph * 1.5) * sc, (.16 + ph * .2) * sc, 0, k * (1 - ph) * .7, Cd.smokeC, 0); } }
    const D = F.dark, dk = sunDarkLevel(D);
    if (dk > 0) { const r = D.r * Math.max(.05, D.grow), n = Cd.darkRows;
      for (let i = 0; i < n; i++) { const v = (i + .5) / n * 2 - 1, y = D.y + .62 + v * r * .9, w = Math.sqrt(Math.max(0, 1 - v * v)) * r; card(D.x + .5, y, -.1, Cd.darkUp, w * 1.05, 0, dk * SUN.dark.opacity, Cd.dark, 0); }
      card(D.x + .5, D.y + .62 + r, -.1, Cd.darkUp * .6, r * .9, 11, dk * .25, Cd.edge, 0); }
  }
  if (nova) { const L = SUN_ECHO.length, half = Math.tan(SUN_ECHO.arc * Math.PI / 360);
    for (let i = 0; i < 6; i++) { const ph = (t * 2.8 + i / 6) % 1, d = ph * L, w = half * d * .8 + .1; card(nova.x + nova.ax * d, nova.y + .17 + nova.ay * d, .5 - w * .4, .5 + w * .6, w * .6, 11, (1 - ph) * .8, ph < .3 ? Cd.hot : ph < .65 ? Cd.glow : Cd.red, 0); } }
}
