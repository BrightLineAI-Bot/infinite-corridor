// The Sun Titan in Close View (Tim, 2026-12-06): the same lion as its standard-view art (sun-titan-render.ts) as a solid skinned body on the
// shared beast rig (close-view-beast-rig.ts). One continuous golden hide lofted from the rump to the neck (a deep chest, a tucked waist, a
// round haunch), long lion legs on the shared animal-leg solver, a long tail ending in a tuft of flame, and in place of a head the solar orb:
// a white-hot sphere (its own emissive channel, brighter as it charges) ringed by a corona of flares that is its mane (a second channel,
// on its own bone so the corona swells as it charges). No face. Void-touched it takes a second mesh, the gold shaded black. It follows the
// pose contract the standard view reads (e.sunPose, sunAir, sunTail, sunGlow, sunComet) through the standard view's own pose table
// (SUN_POSES), crossfading with the shared blendActs; nothing here reads attack timing or changes the game. Its lionesses have a small body
// of their own in the minion allowance (an ember for a head, the void on them always). Its suns, fang marks, crescents, flames, eruptions,
// the dark and the Nova Lion's flame stand up as cards (drawSunCloseFx). No per-frame closures or allocation: scratch at module scope.
import { SUN_ART, SUN_POSES } from "./sun-titan-render.ts";
import { SUN, SUN_ECHO, sunHeading, sunDarkLevel } from "./sun-titan.ts";
import {
  blendActs, ACT_BLEND, defineSkeleton, createPose, resetPose, setEuler, setOffset, resolveBone, boneLocalToWorld, writeSkin, poseAnimalLeg,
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
  seg: Object.freeze({ hide: Object.freeze({ full: 18, balanced: 13, low: 8 }), leg: Object.freeze({ full: 10, balanced: 8, low: 5 }) }),
  flares: Object.freeze({ full: 30, balanced: 18, low: 9 }), orb: .23, reach: .27,
  emit: Object.freeze({ orb: .7, orbCharge: .8, flare: .35, flareCharge: .45 }), // the glow of the orb and of its corona, at rest and fully charged (sunGlow 1)
  // its lionesses (the minion allowance)
  lioness: Object.freeze({ closeViewScale: 1.05, seg: Object.freeze({ full: 9, balanced: 7, low: 4 }) }),
});
const G0 = SUN_RIG;
const KEYS = ["hx", "hy", "drop", "front", "back", "tail", "head"], K = KEYS.length;
const KI = Object.freeze(Object.fromEntries(KEYS.map((k, i) => [k, i])));
const POSE_VEC = Object.freeze(Object.fromEntries(Object.entries(SUN_POSES).map(([n, p]) => [n, Float64Array.from(KEYS.map((k) => p[k] || 0))])));

// ------------------------------------------------------------------------------------------------ skeleton
const SPINE_AT = { pelvis: [-.38, .7], spine: [-.05, .72], chest: [.28, .7], neck: [.5, .86], head: [.66, 1.08],
  tail1: [-.62, .72], tail2: [-.84, .62], tail3: [-1.02, .5], tail4: [-1.18, .44], tail5: [-1.32, .5], tuft: [-1.4, .58] };
// The hide's sections, rump to the neck's top: [f, u (centre), half width, half height, bone a, bone b, weight on b].
const HIDE = [
  [-.66, .74, 0, 0, 'pelvis'], [-.64, .74, .1, .12, 'pelvis'], [-.58, .73, .18, .2, 'pelvis'], [-.47, .72, .21, .23, 'pelvis'], [-.34, .73, .2, .2, 'pelvis', 'spine', .4],
  [-.2, .76, .17, .16, 'spine', 'pelvis', .3], [-.06, .77, .175, .17, 'spine'], [.08, .76, .2, .22, 'spine', 'chest', .5], [.2, .74, .23, .29, 'chest'], [.32, .76, .23, .3, 'chest'],
  [.42, .83, .19, .24, 'chest', 'neck', .5], [.5, .91, .15, .17, 'neck'], [.57, .99, .11, .12, 'neck', 'head', .4], [.62, 1.04, .07, .07, 'head'], [.64, 1.06, 0, 0, 'head'],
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
function buildMesh(tier, voided) {
  const C = C0, B = meshBuilder(SUN_SKELETON, TIER_DETAIL[tier]), low = tier === 'low', full = tier === 'full', vk = voided ? .78 : 0;
  const shade = (c, k = 1) => vk ? lerpHex(c, C.ink, vk * k) : c;
  // the hide: gold, a pale belly, a red line down the spine; void-touched, black shading from the top down
  const tone = (i, k, st) => { const f = HIDE[i][0]; let c = C.gold;
    if (st > .55) c = lerpHex(c, C.deep, .35); if (st > .9 && f > -.55 && f < .45) c = C.red;
    c = lerpHex(c, C.belly, smooth(clamp01((-.1 - st) / .6)));
    if (!low && st > .2 && st < .7 && ((i + k) % 5 === 0) && f > -.3 && f < .2) c = lerpHex(c, C.red, .45); // flame marks on the flank
    return shade(c, .4 + .6 * clamp01(st + .3)); };
  B.color(C.gold).loft({ seg: G0.seg.hide[tier], sections: HIDE.map(([f, u, rx, rz, a, b, w]) => ({ at: [f, 0, u], rx, rz, bones: [a, b ?? a, w || 0] })), tone });
  // the neck's ruff: red-gold flares down the back of the neck
  for (let i = 0; i < (low ? 2 : 4); i++) { const f = .36 + i * .08, u = .92 + i * .05; for (const s of low ? [0] : [-1, 1]) B.bone(i < 2 ? 'chest' : 'neck').color(i % 2 ? C.cr : C.cg, E_FLARE).lathe({ at: at(i < 2 ? 'chest' : 'neck', [f, s * .05, u]), F: [-.6, s * .4, .7], rings: [[0, .05], [.16, .004]], seg: low ? 3 : 5, caps: false }); }
  // the orb: a white-hot sphere (its own channel) backed by a molten shell set behind it (red from behind, the flare channel)
  B.bone('head').color(C.cr, E_FLARE).ellipsoid({ at: [-.07, 0, 0], radius: [G0.orb * .95, G0.orb * .96, G0.orb * .96], rings: low ? 4 : 6, seg: low ? 7 : 11 });
  B.color(C.core, E_ORB).ellipsoid({ at: [.03, 0, 0], radius: [G0.orb, G0.orb, G0.orb], rings: low ? 5 : full ? 9 : 7, seg: low ? 8 : full ? 14 : 11 });
  // the corona (its mane): a sunburst of flares out of the orb in every direction but its face (a golden-angle spiral about the forward
  // axis, from sideways to swept back), longer round the rim, alternately red, gold and flame; on its own bone so it swells as it charges
  { const n = G0.flares[tier]; B.bone('corona');
    for (let i = 0; i < n; i++) { const k = (i + .5) / n, f = -.08 - .8 * k * k, rr = Math.sqrt(Math.max(0, 1 - f * f)), a = i * 2.39996, d = [f, rr * Math.cos(a), rr * Math.sin(a)];
      const rim = 1 - Math.abs(f + .1), len = G0.reach * (.55 + .6 * rim) * (.85 + .3 * ((i * 5) % 3) / 2), w = .055 + .02 * rim;
      B.color(i % 3 === 0 ? C.cr : i % 3 === 1 ? C.cg : C.flame, E_FLARE).lathe({ at: [d[0] * G0.orb * .8, d[1] * G0.orb * .8, d[2] * G0.orb * .8], F: d, rings: [[0, w], [len * .5, w * .7], [len, .003]], seg: low ? 3 : 4, caps: false }); } }
  // the tail: a long gold tail, red near its end, and its tuft of flame (the flare channel)
  B.color(C.gold).loft({ seg: low ? 4 : 6, sections: [[-.62, .72, .045, 'tail1'], [-.84, .62, .04, 'tail2'], [-1.02, .5, .035, 'tail3'], [-1.18, .44, .032, 'tail4'], [-1.32, .5, .03, 'tail5'], [-1.38, .56, .022, 'tuft'], [-1.4, .58, 0, 'tuft']].map(([f, u, r, b]) => ({ at: [f, 0, u], rx: r, rz: r, bones: [b, b, 0] })),
    tone: (i) => shade(i > 3 ? C.red : C.gold, .5) });
  for (let i = 0; i < (low ? 3 : 6); i++) { const a = i / (low ? 3 : 6) * Math.PI * 2, dir = [-.4 + Math.cos(a) * .3, Math.sin(a) * .5, .9];
    B.bone('tuft').color(i % 2 ? C.flame : C.red, E_FLARE).lathe({ at: [0, 0, .01], F: dir, rings: [[0, .06], [.1, .045], [.2, .004]], seg: low ? 3 : 5, caps: false }); }
  // legs: long lion legs, a red tip at each paw
  const HIND = [[.08, .13, .15, 'p'], [0, .125, .14, 'p', 't', .5], [-.1, .1, .11, 't'], [-.2, .07, .075, 't', 'm', .5], [-.3, .055, .06, 'm'], [-.42, .05, .055, 'm', 'l', .5], [-.55, .05, .052, 'l'], [-.62, .055, .055, 'l']];
  const FORE = [[.06, .12, .13, 'p'], [0, .115, .13, 'p', 't', .5], [-.1, .095, .1, 't'], [-.22, .075, .078, 't', 'm', .5], [-.34, .065, .066, 'm'], [-.46, .06, .06, 'm', 'l', .5], [-.55, .062, .06, 'l']];
  for (const L of LEGS) {
    const W = SUN_SKELETON.bindWorld, t = BI[L.top] * 3, x = W[t], y = W[t + 1], z = W[t + 2], parent = L.hind ? 'pelvis' : 'chest', rows0 = L.hind ? HIND : FORE;
    const rows = rows0.filter((_, i) => !low || i % 2 === 0 || i === rows0.length - 1), bn = (a) => a === 'p' ? parent : a === 't' ? L.top : a === 'm' ? L.mid : L.low;
    B.color(C.gold).loft({ seg: G0.seg.leg[tier], up: [1, 0, 0], sections: rows.map(([u, rx, rz, a, b, w]) => ({ at: [x, y, z + u], rx, rz, bones: [bn(a), bn(b ?? a), w || 0] })),
      tone: (i, k, st) => shade(lerpHex(C.gold, L.side * (L.hind ? 1 : -1) > 0 ? C.deep : C.gold, .3 + i * .03), .6) });
    B.bone(L.foot).color(shade(C.light, .5)).ellipsoid({ at: [.03, 0, .02], radius: [.09, .07, .035], rings: low ? 2 : 3, seg: low ? 5 : 8 });
    if (!low) B.color(C.red).ellipsoid({ at: [.085, 0, .015], radius: [.025, .045, .015], rings: 2, seg: 5 });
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
  const swell = (dead ? .45 : (.8 + .35 * glow) * V[KI.head]) * (reduce ? 1 : 1 + .04 * Math.sin(t * 6)); setEuler(P, BI.corona, reduce ? 0 : t * .3, 0, 0); P.scl[BI.corona] = swell; resolveBone(P, BI.corona);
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
// A small body: ten bones (the minion limit is BEAST_SLOT.minion.maxBones), legs that swing from the hip and shoulder, an ember for a head.
const LIONESS_BONES = (() => { const out = [], W = {}, add = (n, p, w) => { W[n] = w; const q = p ? W[p] : [0, 0, 0]; out.push({ name: n, parent: p, at: [w[0] - q[0], w[1] - q[1], w[2] - q[2]] }); };
  add('root', null, [0, 0, 0]); add('pelvis', 'root', [-.3, 0, .55]); add('chest', 'pelvis', [.25, 0, .55]); add('head', 'chest', [.52, 0, .74]); add('tail1', 'pelvis', [-.48, 0, .55]); add('tail2', 'tail1', [-.78, 0, .42]);
  for (const [s, k] of [['L', -1], ['R', 1]]) { add('hind' + s, 'pelvis', [-.32, k * .1, .5]); add('front' + s, 'chest', [.25, k * .1, .48]); }
  return out; })();
export const LIONESS_SKELETON = defineSkeleton(LIONESS_BONES);
const LB = LIONESS_SKELETON.index;
function buildLionessMesh(tier) {
  const B = meshBuilder(LIONESS_SKELETON, TIER_DETAIL[tier]), seg = G0.lioness.seg[tier], low = tier === 'low', C = C0;
  const tone = (i, k, st) => lerpHex(lerpHex(C.gold, C.belly, smooth(clamp01((-.1 - st) / .6))), C.ink, .55 * clamp01(st + .4));
  B.color(C.gold).loft({ seg, minSeg: 4, sections: [[-.48, .56, 0, 0, 'pelvis'], [-.44, .56, .1, .12, 'pelvis'], [-.3, .55, .12, .14, 'pelvis'], [-.05, .56, .1, .11, 'pelvis', 'chest', .5], [.2, .55, .12, .16, 'chest'], [.36, .62, .1, .12, 'chest', 'head', .3], [.46, .7, .07, .07, 'head'], [.5, .73, 0, 0, 'head']]
    .filter((_, i, a) => !low || i % 2 === 0 || i === a.length - 1).map(([f, u, rx, rz, a, b, w]) => ({ at: [f, 0, u], rx, rz, bones: [a, b ?? a, w || 0] })), tone });
  B.bone('head').color(C.ember, E_ORB).ellipsoid({ at: [.04, 0, .02], radius: [.1, .1, .1], rings: low ? 3 : 4, seg: low ? 5 : 7 });
  B.color(C.gold).loft({ seg: 4, minSeg: 3, sections: [[-.48, .55, .025, 'tail1'], [-.78, .42, .02, 'tail2'], [-.9, .48, 0, 'tail2']].map(([f, u, r, b]) => ({ at: [f, 0, u], rx: r, rz: r, bones: [b, b, 0] })), tone: () => C.redDeep });
  for (const n of ['hindL', 'hindR', 'frontL', 'frontR']) { const i = LB[n] * 3, W = LIONESS_SKELETON.bindWorld;
    B.color(C.gold).loft({ seg: low ? 3 : 5, minSeg: 3, up: [1, 0, 0], sections: [[.02, .065], [-.2, .045], [-.46, .03], [-.5, .03]].map(([u, r]) => ({ at: [W[i], W[i + 1], W[i + 2] + u], rx: r, rz: r, bones: [n, n, 0] })), tone: (k) => lerpHex(C.gold, C.ink, .3 + k * .1) });
    if (!low) B.bone(n).color(lerpHex(C.gold, C.ink, .45)).ellipsoid({ at: [.04, 0, -.5], radius: [.06, .045, .025], rings: 2, seg: 5 }); }
  return B.done();
}
export function lionessMesh(tier = 'full') { return meshFor(tier, 'lioness'); }
export function createLionessTrack() {
  return { pose: createPose(LIONESS_SKELETON), at: NaN, x: NaN, y: NaN, yaw: NaN, phase: 0, deathAt: null,
    frame: { kind: 'sunLioness', tier: 'full', mesh: null, skin: null, boneCount: LIONESS_SKELETON.count, alpha: 1, hit: 0, emitK: new Float32Array(4), emitA: new Float32Array(4),
      x: 0, y: 0, z: 0, yaw: 0, scale: 1, shadow: 1, air: 0, feet: new Float64Array(8), phase: '', contact: 0, cloud: false } };
}
export function sampleLioness(tr, e, env) {
  const now = env.now, reduce = !!env.reduce, S = Math.max(.25, Math.min(4, Number(env.scale) || 1)), dead = !!env.dead;
  const dt = Number.isFinite(tr.at) ? Math.min(.1, Math.max(0, (now - tr.at) / 1000)) : 0; tr.at = now;
  if (dead && tr.deathAt == null) tr.deathAt = now; if (!dead) tr.deathAt = null; const death = tr.deathAt == null ? 0 : (now - tr.deathAt) / 1200; if (death >= 1) return null;
  const moved = Number.isFinite(tr.x) ? Math.hypot(env.x - tr.x, env.y - tr.y) : 0; let aim = Number.isFinite(tr.yaw) ? tr.yaw : (e.facingX < 0 ? Math.PI : 0);
  if (moved > .002) aim = Math.atan2(env.y - tr.y, env.x - tr.x); else if (env.target) aim = Math.atan2(env.target.y - env.y, env.target.x - env.x);
  if (!Number.isFinite(tr.yaw)) tr.yaw = aim; tr.yaw += Math.atan2(Math.sin(aim - tr.yaw), Math.cos(aim - tr.yaw)) * Math.min(1, dt * 8); tr.x = env.x; tr.y = env.y;
  tr.phase += moved * 2.4 / Math.max(.3, S); const P = tr.pose, sw = reduce ? 0 : Math.sin(tr.phase * Math.PI * 2) * Math.min(1, moved / Math.max(1e-4, dt * 3 || 1) * 3) * .6;
  const atk = e.pack?.attack ? (e.pack.phase === 'windup' ? -1 : 1) : 0;
  resetPose(P); setEuler(P, LB.root, tr.yaw, 0, dead ? 1.3 * smooth(death * 3) : 0); P.scl[LB.root] = S; resolveBone(P, LB.root, env.x, env.y, env.z);
  setOffset(P, LB.pelvis, 0, 0, atk < 0 ? -.08 : 0); setEuler(P, LB.pelvis, 0, atk > 0 ? -.12 : 0, 0); resolveBone(P, LB.pelvis);
  setEuler(P, LB.chest, 0, atk < 0 ? .1 : atk > 0 ? -.05 : 0, 0); resolveBone(P, LB.chest); setEuler(P, LB.head, 0, atk > 0 ? .25 : 0, 0); resolveBone(P, LB.head);
  setEuler(P, LB.tail1, reduce ? 0 : .2 * Math.sin(now / 400), -.2, 0); resolveBone(P, LB.tail1); setEuler(P, LB.tail2, 0, .3, 0); resolveBone(P, LB.tail2);
  for (const [n, k] of [['hindL', 1], ['hindR', -1], ['frontL', -1], ['frontR', 1]]) { setEuler(P, LB[n], 0, sw * k + (atk > 0 && n.startsWith('front') ? -.7 : 0), 0); resolveBone(P, LB[n]); }
  writeSkin(P);
  const F = tr.frame; F.emitK[0] = 1.3 * (dead ? 1 - death : 1); F.emitK[1] = 0; F.emitK[2] = 0; F.emitK[3] = 0; F.emitA.fill(1);
  F.tier = env.tier || 'full'; F.mesh = lionessMesh(F.tier); F.skin = P.skin; F.alpha = (e.fleeFade != null ? clamp01(e.fleeFade) : 1) * (dead ? 1 - death : 1); F.hit = Math.max(0, Math.min(1, Number(e.hitFlash) || 0)) * .8;
  F.x = env.x; F.y = env.y; F.z = env.z; F.yaw = tr.yaw; F.scale = S; F.air = 0; F.shadow = 1; F.phase = atk ? 'attack' : 'walk'; F.contact = 0; F.cloud = false;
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
    if (e.kind !== 'sunTitan') continue; const F = e.sunFx; if (!F) continue;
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
