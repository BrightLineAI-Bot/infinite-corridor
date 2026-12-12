// The Mimic Eye in Close View (Tim, 2026-12-06): the same chameleon as its standard-view art (mimic-eye-render.ts) as one skinned body on the
// shared beast rig (close-view-beast-rig.ts). Its body is laid by the standard view's own layout (layMimicBody: the spine, its back and
// belly lines, the curled tail, the four limbs, the head) and read here in the round: the side view's forward is the body's +f, its up
// +u, the near limbs on its right (+r) and the far ones on its left. So it prowls on all fours and stands up into its fighting stance
// exactly as the standard view draws it, its tail a third leg. Its turret eyes turn on their own (mimicEyeAim, shared), its bands run
// cool or warm (two emissive band sets crossfaded as it fights), and its cloak fades it to a dither. In a borrowed form it is drawn by
// that beast's own Close View body (its roster entry, on a proxy over the Mimic Eye), switching at the shimmer's middle.
// Bounded: 40 bones (BEAST_SLOT.maxBones 40), the triangle counts within BEAST_SLOT.triangles per tier (tests); no allocation per frame.
import { MIMIC, MIMIC_FORMS, mimicEyeAim, mimicHeading, mimicGrabReach } from "./mimic-eye.js?v=r1257-fd86d9a96368";
import { MIMIC_ART, MIMIC_BODY, MIMIC_LAID as L, MIMIC_SKIN, layMimicBody, mimicTailEase, mimicWhipClock, mimicGrabTarget, mimicSkinMemory, mimicSkinTick } from "./mimic-eye-body.js?v=r1257-fd86d9a96368";
import { ATLAS_TILE_COLORS } from "./atlas-colors.js?v=r1257-fd86d9a96368";
import { MONSTER_PACK } from "./monster-pack.js?v=r1257-fd86d9a96368";
import { STALKER } from "./stalker.js?v=r1257-fd86d9a96368";
import { defineSkeleton, createPose, resetPose, setEuler, setOffset, resolveBone, writeSkin, meshBuilder, clamp01, kick, boneLocalToWorld } from "./close-view-beast-rig.js?v=r1257-fd86d9a96368";

const TAU = Math.PI * 2;
export const MIMIC_RIG = Object.freeze({
  closeViewScale: 1,
  unit: MIMIC_ART.unit, // model units per layout unit (the standard view's u = tile x scale x unit)
  // The limbs (Tim, 2026-12-06: "the legs ... they're not connected"): each one skin from inside the body out. `at` the torso section
  // its root sits on; `side` how far out the root, the elbow (knee) and the wrist (ankle) sit, as shares of the torso's half width
  // there (under 1 at the root: the shoulder swells out of the flank, never stuck on it; over 1 at the elbow: a chameleon's splay);
  // `r` the radii (layout units): inside the body, the shoulder (hip), mid upper, elbow (knee), mid lower (the forearm's swell), wrist.
  limb: Object.freeze({
    arm: Object.freeze({ at: 11, side: Object.freeze([.6, 1.75, 1.35]), r: Object.freeze([.36, .33, .23, .13, .15, .088]) }),
    leg: Object.freeze({ at: 1, side: Object.freeze([.75, 1.8, 1.4]), r: Object.freeze([.56, .52, .35, .17, .18, .1]) }) }),
  // the masses the limbs come out from under, fixed to the body (on the spine): the shoulder's and the haunch's swell over each limb's
  // root (radii f, r, u in layout units; `out` how far out to the side as a share of the root's own; `up` raised toward the back), and
  // the pelvis under the hips (both sides: the weight sits on it standing)
  mass: Object.freeze({ arm: Object.freeze({ r: Object.freeze([.42, .25, .38]), out: .9, up: .1 }), leg: Object.freeze({ r: Object.freeze([.58, .32, .52]), out: .9, up: .05 }),
    pelvis: Object.freeze({ r: Object.freeze([.5, 1.3, .38]), down: .5 }) }),
  // the torso's section: its body (`body`: a share of the laid depth) and a narrower keel along its back (a chameleon is tall and thin,
  // never round): the keel's centre (`at`, a share of the back's height), its half depth and its breadth (shares of the body's)
  torso: Object.freeze({ body: .92, keel: Object.freeze({ at: .45, depth: .6, breadth: .55 }) }),
  // the grasping feet (zygodactyl: a bundle of toes forward, one back): each bundle's reach forward (+) or back (-), its radius at the
  // wrist and mid-way, its lift off the ground at mid-way (layout units); `fist` the hand's size when it stands and fights
  foot: Object.freeze({ lift: .1, lifted: .15, bundles: Object.freeze([[.3, .085, .07], [-.24, .07, .055]]), arch: .07, fist: .62 }),
  tailFine: .55, tailBand: 6, // from this share of the tail on (its coil), full detail lofts a section at every point
  flat: .52, // the body's breadth over its depth (a chameleon is narrow from side to side)
  // the casque's ridge: [forward, up, its breadth in the head's plane, its thickness] from the skull's top to its crest (head units);
  // the sockets round the turrets' roots
  casque: Object.freeze({ ridge: Object.freeze([[.15, .18, .3, .2], [-.08, .36, .27, .15], [-.3, .52, .2, .09], [-.5, .66, .11, .045], [-.6, .72, .03, .02]]),
    socket: Object.freeze({ f: -.03, out: .7, r: Object.freeze([.25, .17, .24]) }) }),
  eye: Object.freeze({ at: MIMIC_BODY.eye.at, out: MIMIC_BODY.eye.out, r: .2, pupil: .6 }), // the turrets: where both views put them (MIMIC_BODY.eye), their radius, the pupil's place along each (shares of it)
  tongue: Object.freeze({ r: [.11, .065], tip: [.24, .19] }), // the lash's radius at the mouth and before the tip; the sticky bulb's (long, round)
  band: Object.freeze({ cool: 1.012, warm: 1.024, at: Object.freeze([2, 4, 6, 8]) }),
  ease: 6, blowMs: 260, deathMs: 1800, deathRoll: 1.3, deathLift: .28, hitMs: 300, shimmerSwap: .5,
  seg: Object.freeze({ full: 14, balanced: 10, low: 7 }),
});
const G = MIMIC_RIG, M = G.unit, HS = MIMIC_BODY.head;
const TAIL_AT = Object.freeze([0, 3, 6, 9, 12, 15, 18, 21, 24, 26, 28, 30, 32, 34, 36, 38, 40]); // tail bones on every third of the tail's points, every second along its coil (so its spiral, and a grab's wrap, turn smoothly) to its tip
const TAIL_RUN = Object.freeze(TAIL_AT.map((i) => { const j = Math.min(L.TN, i + 2); return Object.freeze(j > i ? [i, j] : [i - 2, i]); })); // each tail bone's run: on to the next point but one
const LIMBS = Object.freeze([["armR", "foreR", 1, "arm", "handR"], ["armL", "foreL", -1, "arm", "handL"], ["legR", "shinR", 1, "leg", "footR"], ["legL", "shinL", -1, "leg", "footL"]]);
const SPINE_AT = Object.freeze([0, 4, 8, 12]);

// ------------------------------------------------------------------------------------------------ the bind layout
const toF = (x) => x * M, toU = (y) => -y * M;
// The torso's half width at a section of the resting (all fours) body, in model units: the limbs' roots and splay are shares of it.
const LIMB_SIDE = (() => { layMimicBody(0, null, 0, 0, false, false, 0); const o = {};
  for (const kind of ["arm", "leg"]) { const C = G.limb[kind], i = C.at, top = Math.hypot(L.TOPX[i] - L.MIDX[i], L.TOPY[i] - L.MIDY[i]), bot = Math.hypot(L.BOTX[i] - L.MIDX[i], L.BOTY[i] - L.MIDY[i]), rx = (top + bot) / 2 * M * G.flat;
    o[kind] = Object.freeze(C.side.map((k) => k * rx)); }
  return Object.freeze(o); })();
const BIND = (() => {
  layMimicBody(0, null, 0, 0, false, false, 0);
  const sp = SPINE_AT.map((i) => [toF(L.MIDX[i]), 0, toU(L.MIDY[i])]), out = { sp, mid: [], top: [], bot: [], n: [], tail: [], tw: [] };
  for (let i = 0; i <= L.NS; i++) { out.mid.push([toF(L.MIDX[i]), 0, toU(L.MIDY[i])]); out.top.push([toF(L.TOPX[i]), 0, toU(L.TOPY[i])]); out.bot.push([toF(L.BOTX[i]), 0, toU(L.BOTY[i])]); out.n.push([L.NX[i], 0, -L.NY[i]]); }
  for (let i = 0; i <= L.TN; i++) { out.tail.push([toF(L.TLX[i]), 0, toU(L.TLY[i])]); out.tw.push(L.TLW[i] * M); }
  out.head = [toF(L.J.hx), 0, toU(L.J.hy)]; out.ha = L.J.ha;
  const hp = { x: 0, y: 0 }; L.headPt(.3, .2, hp); out.jaw = [toF(hp.x), 0, toU(hp.y)]; L.headPt(.94, .04, hp); out.mouth = [toF(hp.x), 0, toU(hp.y)];
  L.headPt(G.eye.at[0], G.eye.at[1], hp); out.eye = [toF(hp.x), 0, toU(hp.y)];
  out.limb = {}; for (const [up, lo, sd, kind, hand] of LIMBS) { const Q = sd > 0 ? (kind === "arm" ? L.NEAR_F : L.NEAR_H) : (kind === "arm" ? L.FAR_F : L.FAR_H), S = LIMB_SIDE[kind];
    out.limb[up] = [toF(Q.ax), sd * S[0], toU(Q.ay)]; out.limb[lo] = [toF(Q.kx), sd * S[1], toU(Q.ky)]; out.limb[hand] = out.limb[lo + "End"] = [toF(Q.fx), sd * S[2], toU(Q.fy)]; }
  return out;
})();
// bones: root; four along the spine; the head, jaw, two eyes, the tongue's root and tip; each limb's upper, lower and foot; seventeen
// along the tail (40 in all: BEAST_SLOT.maxBones)
const B0 = (() => {
  const b = [{ name: "root", parent: null, at: [0, 0, 0] }];
  SPINE_AT.forEach((_, k) => b.push({ name: "sp" + k, parent: "root", at: BIND.sp[k] }));
  b.push({ name: "head", parent: "root", at: BIND.head }, { name: "jaw", parent: "root", at: BIND.jaw });
  for (const sd of [1, -1]) b.push({ name: sd > 0 ? "eyeR" : "eyeL", parent: "root", at: [BIND.eye[0], sd * G.eye.out * M * HS, BIND.eye[2]] });
  b.push({ name: "tongue0", parent: "root", at: BIND.mouth }, { name: "tongue1", parent: "root", at: [BIND.mouth[0] + .05, 0, BIND.mouth[2]] });
  for (const [up, lo, , , hand] of LIMBS) b.push({ name: up, parent: "root", at: BIND.limb[up] }, { name: lo, parent: "root", at: BIND.limb[lo] }, { name: hand, parent: "root", at: BIND.limb[hand] });
  TAIL_AT.forEach((i, k) => b.push({ name: "t" + k, parent: "root", at: BIND.tail[i] }));
  return b;
})();
export const MIMIC_SKELETON = defineSkeleton(B0);
const BI = MIMIC_SKELETON.index;
const loc = (b, p) => { const i = BI[b] * 3, w = MIMIC_SKELETON.bindWorld; return [p[0] - w[i], p[1] - w[i + 1], p[2] - w[i + 2]]; };

// ------------------------------------------------------------------------------------------------ frames (model space)
// A bone's frame from a direction and a side hint: f along d, r the hint made square to it, u = f x r.
function frameOf(dx, dy, dz, hx, hy, hz, out, o = 0) {
  let l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
  // r = hint less its f part; if degenerate, the body's side
  let d = hx * dx + hy * dy + hz * dz, rx = hx - d * dx, ry = hy - d * dy, rz = hz - d * dz; l = Math.hypot(rx, ry, rz);
  if (l < 1e-5) { rx = 0; ry = 1; rz = 0; d = dy; rx -= d * dx; ry -= d * dy; rz -= d * dz; l = Math.hypot(rx, ry, rz) || 1; }
  rx /= l; ry /= l; rz /= l;
  out[o] = dx; out[o + 1] = dy; out[o + 2] = dz; out[o + 3] = rx; out[o + 4] = ry; out[o + 5] = rz;
  out[o + 6] = dy * rz - dz * ry; out[o + 7] = dz * rx - dx * rz; out[o + 8] = dx * ry - dy * rx; return out;
}
const NBONE = MIMIC_SKELETON.count, BF = new Float64Array(NBONE * 9), LF = new Float64Array(9);
function bindFrames() {
  for (let i = 0; i < NBONE; i++) frameOf(1, 0, 0, 0, 1, 0, BF, i * 9);
  const seg = (name, a, b) => frameOf(b[0] - a[0], b[1] - a[1], b[2] - a[2], 0, 1, 0, BF, BI[name] * 9);
  SPINE_AT.forEach((i, k) => { const a = BIND.mid[Math.max(0, i - 1)], b = BIND.mid[Math.min(L.NS, i + 1)]; seg("sp" + k, a, b); });
  frameOf(Math.cos(BIND.ha), 0, -Math.sin(BIND.ha), 0, 1, 0, BF, BI.head * 9); for (let k = 0; k < 9; k++) BF[BI.jaw * 9 + k] = BF[BI.head * 9 + k];
  for (const [up, lo] of LIMBS) { seg(up, BIND.limb[up], BIND.limb[lo]); seg(lo, BIND.limb[lo], BIND.limb[lo + "End"]); }
  TAIL_AT.forEach((i, k) => { const [p, q] = TAIL_RUN[k]; seg("t" + k, BIND.tail[p], BIND.tail[q]); });
}
bindFrames();
// Bone b's local rotation (a child of the root, in the root's model frame) so its bind frame turns into the live frame LF; its offset
// so its origin sits at model point (f, r, u).
function place(P, b, f, r, u) {
  const o = b * 9, m = P.rot;
  for (let j = 0; j < 3; j++) { const bf = BF[o + j], br = BF[o + 3 + j], bu = BF[o + 6 + j];
    m[o + j * 3] = LF[0] * bf + LF[3] * br + LF[6] * bu; m[o + j * 3 + 1] = LF[1] * bf + LF[4] * br + LF[7] * bu; m[o + j * 3 + 2] = LF[2] * bf + LF[5] * br + LF[8] * bu; }
  const sk = MIMIC_SKELETON; setOffset(P, b, f - sk.bind[b * 3], r - sk.bind[b * 3 + 1], u - sk.bind[b * 3 + 2]);
}

// ------------------------------------------------------------------------------------------------ the mesh
function hslHex(h, s, l) { s /= 100; l /= 100; const k = (n) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l), f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1)); return (Math.round(f(0) * 255) << 16) | (Math.round(f(8) * 255) << 8) | Math.round(f(4) * 255); }
const hex = (s) => parseInt(s.slice(1), 16);
const A = MIMIC_ART;
const PAL = Object.freeze({ skin: hslHex(A.hue, A.skin[0], A.skin[1]), dark: hslHex(A.hue, A.skin[0], A.skin[1] - 14), belly: hslHex(A.hue + 10, A.belly[0], A.belly[1]), stripe: hslHex(A.hue + 40, A.stripe[0], A.stripe[1]),
  cool: hslHex(A.hue + 60, A.band[0], A.band[1] + 8), warm: hslHex(A.warm + 14, 62, 46), casque: hslHex(A.hue + 25, A.casque[0], A.casque[1] - 8), mouth: hex(A.mouth), tongue: hex(A.tongue), tongueTip: hex(A.tongueTip), pupil: 0x5a0f1c });
const E_COOL = 1, E_WARM = 2, E_EYE = 3; // emit channels: the cool bands (emitK[0]), the warm bands (emitK[1]), the pupils' laser glow (emitK[2])
function spineBones(i) { const f = i / 4, a = Math.min(3, Math.floor(f)), b = Math.min(3, a + 1); return ["sp" + a, "sp" + b, f - a]; }
function tailBones(i) { let k = 0; while (k < TAIL_AT.length - 1 && TAIL_AT[k + 1] <= i) k++; const a = TAIL_AT[k], b = TAIL_AT[Math.min(TAIL_AT.length - 1, k + 1)]; return ["t" + k, "t" + Math.min(TAIL_AT.length - 1, k + 1), b > a ? clamp01((i - a) / (b - a)) : 0]; }
function torsoSection(i, grow = 1) {
  const m = BIND.mid[i], t = BIND.top[i], b = BIND.bot[i], n = BIND.n[i], top = Math.hypot(t[0] - m[0], t[2] - m[2]), bot = Math.hypot(b[0] - m[0], b[2] - m[2]), c = (top - bot) / 2, rz = (top + bot) / 2 * grow;
  return { at: [m[0] + n[0] * c, 0, m[2] + n[2] * c], rx: rz * G.flat, rz: rz * G.torso.body, bones: spineBones(i) };
}
// The keel along its back at section i: narrower than the body, rising to the crest line, so the body's section is tall and thin
function keelSection(i, grow = 1) {
  const K = G.torso.keel, m = BIND.mid[i], t = BIND.top[i], n = BIND.n[i], top = Math.hypot(t[0] - m[0], t[2] - m[2]), body = torsoSection(i, grow);
  return { at: [m[0] + n[0] * top * K.at, 0, m[2] + n[2] * top * K.at], rx: body.rx * K.breadth, rz: top * K.depth * grow, bones: body.bones };
}
function buildMimic(tier) {
  const low = tier === "low", full = tier === "full", seg = G.seg[tier], B = meshBuilder(MIMIC_SKELETON, low ? .4 : full ? 1 : .7);
  // the torso: one skin from the hips to the shoulders, carried on into the neck and the back of the head
  const torso = []; for (let i = 0; i <= L.NS; i++) torso.push(torsoSection(i));
  const hd = BIND.head; torso.push({ at: [hd[0] - .06, 0, hd[2] - .02], rx: .2 * M * HS, rz: .32 * M * HS, bones: ["sp3", "head", .7] });
  B.color(PAL.skin).loft({ seg, minSeg: 6, up: [0, 0, 1], sections: torso, caps: true, tone: (i, k, st) => (st < -.55 ? PAL.belly : st > .9 ? PAL.dark : PAL.skin) });
  const keel = []; for (let i = 1; i < L.NS; i++) keel.push(keelSection(i));
  if (!low) B.color(PAL.skin).loft({ seg: Math.max(6, seg - 2), minSeg: 6, up: [0, 0, 1], sections: keel, caps: true, tone: (i, k, st) => (st > .7 ? PAL.dark : PAL.skin) });
  // its bands: two sets over the same places, cool and warm, crossfaded (full and balanced)
  if (!low) for (const [grow, col, ch] of [[G.band.cool, PAL.cool, E_COOL], [G.band.warm, PAL.warm, E_WARM]]) for (const i of G.band.at) {
    const a = torsoSection(i, grow), b = torsoSection(i + 1, grow); B.color(col, ch).loft({ seg, minSeg: 6, up: [0, 0, 1], sections: [a, b], caps: false });
    B.color(col, ch).loft({ seg: Math.max(6, seg - 2), minSeg: 6, up: [0, 0, 1], sections: [keelSection(i, grow), keelSection(i + 1, grow)], caps: false }); } // over the keel too: each band one ring round the whole body
  // the crest: small spines along its back
  if (!low) for (let i = 1; i < L.NS - 1; i += 2) { const t = BIND.top[i], n = BIND.n[i], [ba] = spineBones(i); B.bone(ba).color(PAL.dark).lathe({ at: loc(ba, t), F: n, rings: [[0, .05 * M], [.14 * M, 0]], seg: 4, caps: false }); }
  // the pale flank stripe, each side
  for (const sd of [1, -1]) for (let i = 2; i < L.NS - 1; i += low ? 4 : 2) { const s0 = torsoSection(i), [ba] = spineBones(i), at = [s0.at[0], sd * s0.rx * .96, s0.at[2] - s0.rz * .25];
    B.bone(ba).color(PAL.stripe).ellipsoid({ at: loc(ba, at), F: [1, 0, 0], U: [0, sd, 0], radius: [.34 * M, .012, .05 * M], rings: 2, seg: 5 }); }
  // the tail: one tapering tube lofted along its spiral from inside the hips to the fine point at its heart, skinned to its bones;
  // its bands rings round the tube (so they turn with it)
  const tail = [], tix = [-1]; for (let i = 0; i <= L.TN; i += low ? 3 : full || i >= G.tailFine * L.TN ? 1 : 2) { tail.push({ at: BIND.tail[i], rx: BIND.tw[i], rz: BIND.tw[i], bones: tailBones(i) }); tix.push(i); } // finer where the coil tightens
  if (tail[tail.length - 1].at !== BIND.tail[L.TN]) { tail.push({ at: BIND.tail[L.TN], rx: BIND.tw[L.TN], rz: BIND.tw[L.TN], bones: tailBones(L.TN) }); tix.push(L.TN); }
  tail.unshift({ at: BIND.mid[1], rx: torso[1].rx * .9, rz: torso[1].rz * .8, bones: ["sp0", "sp0", 0] });
  B.color(PAL.skin).loft({ seg: low ? 6 : seg, minSeg: low ? 5 : 6, up: [0, 1, 0], sections: tail, caps: true, tone: (i) => (tix[i] >= 0 && (tix[i] + 1) % G.tailBand < G.tailBand / 2 ? PAL.dark : PAL.skin) }); // its bands: every G.tailBand points along the tube
  // the head: a long skull under its casque, the snout, the lower jaw, the mouth line
  const Hm = (p) => [hd[0] + p[0] * Math.cos(BIND.ha) + p[2] * Math.sin(BIND.ha), p[1], hd[2] - p[0] * Math.sin(BIND.ha) + p[2] * Math.cos(BIND.ha)], H = (p) => loc("head", Hm(p)), hs = M * HS; // Hm: model (bind) space, for lofts; H: the head bone's own
  B.bone("head").color(PAL.skin).ellipsoid({ at: H([.28 * hs, 0, .05 * hs]), radius: [.62 * hs, .27 * hs, .32 * hs], rings: low ? 4 : 6, seg: low ? 8 : 14 });
  B.color(PAL.skin).lathe({ at: H([.5 * hs, 0, .02 * hs]), F: [1, 0, -.08], rings: [[0, .26 * hs], [.3 * hs, .2 * hs], [.5 * hs, .08 * hs], [.53 * hs, 0]], rs: .85, seg: low ? 6 : 10, caps: false });
  // the casque: a tall thin helmet rising back from the brow (the standard view's outline)
  // the casque: a blade grown out of the skull, thick where it rises and thin at its crest, lofted up and back along its ridge
  const CQ = G.casque; B.color(PAL.skin).loft({ seg: low ? 6 : 10, minSeg: 6, up: [0, 1, 0], caps: true, sections: CQ.ridge.map(([f, u, w, th], i) => ({ at: Hm([f * hs, 0, u * hs]), rx: w * hs, rz: th * hs, bones: ["head", "head", 0] })),
    tone: (i, k, st) => (i >= CQ.ridge.length - 2 ? PAL.casque : PAL.skin) });
  // the turrets' sockets: a swell of the skull round each turret's root, so the eye rises out of the head
  for (const sd of [1, -1]) B.bone("head").color(PAL.skin).ellipsoid({ at: loc("head", [BIND.eye[0] + CQ.socket.f * hs, sd * G.eye.out * M * HS * CQ.socket.out, BIND.eye[2]]), radius: CQ.socket.r.map((x) => x * hs), rings: low ? 3 : 4, seg: low ? 6 : 9 });
  B.color(PAL.skin).ellipsoid({ at: H([-.12 * hs, 0, .3 * hs]), F: [-.6, 0, .8], radius: [.36 * hs, .14 * hs, .2 * hs], rings: low ? 3 : 4, seg: low ? 6 : 9 }); // the casque's swell into the skull
  if (!low) B.color(PAL.mouth).ellipsoid({ at: H([.55 * hs, 0, -.12 * hs]), F: [1, 0, -.1], radius: [.45 * hs, .23 * hs, .008], rings: 2, seg: 8 });
  B.bone("jaw").color(PAL.belly).ellipsoid({ at: loc("jaw", [BIND.jaw[0] + .18 * hs, 0, BIND.jaw[2] + .02 * hs]), F: [1, 0, -.15], radius: [.42 * hs, .21 * hs, .1 * hs], rings: low ? 3 : 4, seg: low ? 6 : 10 });
  // the turret eyes: a scaly cone round a pinhole pupil (the laser's glow), each on its own bone, aimed by the pose
  for (const sd of [1, -1]) { const e = sd > 0 ? "eyeR" : "eyeL", r = G.eye.r * hs;
    B.bone(e).color(PAL.skin).lathe({ at: [-r * .55, 0, 0], F: [1, 0, 0], rings: [[-r * .2, r * 1.05], [r * .35, r], [r * .8, r * .82], [r * 1.05, r * .5], [r * 1.12, 0]], seg: low ? 7 : 11, caps: false });
    B.color(PAL.pupil, E_EYE).ellipsoid({ at: [r * (G.eye.pupil - .04), 0, 0], radius: [r * .08, r * .26, r * .26], rings: 2, seg: low ? 5 : 8 }); }
  // the limbs: one skin each, from inside the body (on its spine bone) through the shoulder or hip (blended from the spine into the
  // limb), the upper limb, the elbow or knee, the forearm's or shin's swell, to the wrist; then the grasping foot on its own bone
  // the shoulders and haunches: masses fixed to the body over each limb's root, the limb coming out from under them; the pelvis
  for (const [up, , sd, kind] of LIMBS) { const Ms = G.mass[kind], C = G.limb[kind], a = BIND.limb[up], m = BIND.mid[C.at], n = BIND.n[C.at], [s0, s1, sw] = spineBones(C.at);
    B.bone(sw < .5 ? s0 : s1).color(PAL.skin).ellipsoid({ at: loc(sw < .5 ? s0 : s1, [a[0] + n[0] * Ms.up * M, sd * LIMB_SIDE[kind][0] * Ms.out, a[2] + n[2] * Ms.up * M]), F: [m[0] - BIND.mid[Math.max(0, C.at - 1)][0], 0, m[2] - BIND.mid[Math.max(0, C.at - 1)][2]],
      radius: Ms.r.map((x) => x * M), rings: low ? 3 : 5, seg: low ? 6 : 10 }); }
  if (!low) { const Pv = G.mass.pelvis, i = G.limb.leg.at, m = BIND.mid[i], b = BIND.bot[i], d = Math.hypot(b[0] - m[0], b[2] - m[2]), n = BIND.n[i];
    B.bone("sp0").color(PAL.skin).ellipsoid({ at: loc("sp0", [m[0] - n[0] * d * Pv.down, 0, m[2] - n[2] * d * Pv.down]), F: [1, 0, 0], radius: [Pv.r[0] * M, Pv.r[1] * LIMB_SIDE.leg[0], Pv.r[2] * M], rings: low ? 3 : 5, seg: low ? 6 : 10 }); }
  const F_ = G.foot, lim = (p, q, k) => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, p[2] + (q[2] - p[2]) * k];
  for (const [up, lo, sd, kind, hand] of LIMBS) { const C = G.limb[kind], R = C.r.map((x) => x * M), a = BIND.limb[up], k = BIND.limb[lo], f = BIND.limb[hand];
    const [s0, s1, sw] = spineBones(C.at), m = BIND.mid[C.at], inside = [m[0] + (a[0] - m[0]) * .2, sd * LIMB_SIDE[kind][0] * .15, m[2] + (a[2] - m[2]) * .2], wr = [f[0], f[1], f[2] + F_.lift * M];
    const deep = { at: inside, rx: R[0], rz: R[0] * 1.1, bones: [s0, s1, sw] }, sh = { at: lim(inside, a, .78), rx: R[1], rz: R[1] * 1.12, bones: [s0, up, .55] };
    B.color(PAL.skin).loft({ seg: Math.max(7, seg - 3), minSeg: 6, up: [1, 0, 0], caps: true, tone: (i, kk, st) => (i <= 1 && st > .4 ? PAL.dark : PAL.skin), sections: [
      deep, sh, { at: lim(a, k, .45), rx: R[2], rz: R[2], bones: [up, up, 0] }, { at: k, rx: R[3], rz: R[3] * 1.1, bones: [up, lo, .5] },
      { at: lim(k, wr, .4), rx: R[4], rz: R[4], bones: [lo, lo, 0] }, { at: lim(k, wr, .9), rx: R[5], rz: R[5], bones: [lo, hand, .3] }, { at: wr, rx: R[5] * .92, rz: R[5] * .92, bones: [lo, hand, .7] }] });
    // the foot: two toe bundles (two toes one way, three the other), splayed fore and aft from the wrist and gripping the ground; a
    // claw at each tip. Standing, its hand bone draws them in to a fist.
    for (const [reach, r0, r1] of F_.bundles) { const dir = Math.sign(reach), tip = [f[0] + reach * M, f[1], f[2] + .015 * M], mid = [f[0] + reach * .5 * M, f[1], f[2] + F_.arch * M];
      B.color(PAL.skin).loft({ seg: low ? 5 : 7, minSeg: 5, up: [0, 1, 0], caps: false, tone: (i) => (i >= 2 ? PAL.dark : PAL.skin), sections: [
        { at: wr, rx: r0 * M * .9, rz: r0 * M, bones: [hand, hand, 0] }, { at: mid, rx: r1 * M * 1.15, rz: r1 * M * .8, bones: [hand, hand, 0] },
        { at: tip, rx: r1 * M * .55, rz: r1 * M * .45, bones: [hand, hand, 0] }, { at: [tip[0] + dir * .06 * M, tip[1], tip[2] - .01 * M], rx: 0, rz: 0, bones: [hand, hand, 0] }] }); } }
  // the tongue: a pink lash between its two bones, a sticky tip
  B.color(PAL.tongue).loft({ seg: 6, minSeg: 5, up: [0, 0, 1], caps: false, sections: [{ at: BIND.mouth, rx: G.tongue.r[0] * M, rz: G.tongue.r[0] * M, bones: ["tongue0", "tongue0", 0] }, { at: [BIND.mouth[0] + .05, 0, BIND.mouth[2]], rx: G.tongue.r[1] * M, rz: G.tongue.r[1] * M, bones: ["tongue1", "tongue1", 0] }] });
  B.bone("tongue1").color(PAL.tongue).ellipsoid({ at: [G.tongue.tip[0] * M * .5, 0, 0], radius: [G.tongue.tip[0] * M, G.tongue.tip[1] * M, G.tongue.tip[1] * M], rings: low ? 3 : 4, seg: low ? 6 : 8 }); // the sticky bulb
  if (!low) B.bone("tongue1").color(PAL.tongueTip).ellipsoid({ at: [G.tongue.tip[0] * M * 1.2, 0, 0], radius: [G.tongue.tip[0] * M * .32, G.tongue.tip[1] * M * .8, G.tongue.tip[1] * M * .8], rings: 2, seg: 6 }); // its darker pad
  return paintable(B.done());
}

// ------------------------------------------------------------------------------------------------ its skin's changes (vertex colours)
// The skin's schemes (MIMIC_SKIN, mimicSkinTick: the same changes as the standard view's) repaint the mesh's vertex colours in place,
// never rebuilding it: each vertex has a role (which of the palette's parts it was built in) and, on the body, the tail and the upper
// limbs, its share of each pattern's marks (spots, net, speckle; laid once from where it sits in the bind pose). Its own look (palette 0)
// is the colours it was built with; another scheme recolours by role and mixes the marks' colour in by those shares; a change
// crossfades the two. The band rings (emit channels 0 and 1) fade out with a pattern that is not bands. `paint.stamp` moves when the
// colours change: the beast renderer re-sends that mesh's colours then (close-view-beast-gl.ts), and only then (a change's fade, or
// stepping onto a new ground while it matches it). One mesh a tier, shared, so two Mimic Eyes in sight at once wear one skin.
const R_FIXED = 0, R_SKIN = 1, R_DARK = 2, R_BELLY = 3, R_STRIPE = 4, R_CASQUE = 5, R_COOL = 6, R_TAILBAND = 7, ROLES = 8;
export const MIMIC_PAINT = Object.freeze({ spots: Object.freeze([9, 11, 10, .3, .18]), net: Object.freeze([6.5, .2, .1]), speck: Object.freeze([13, .8]), step: 1 / 40 });
const near = (c, i, hexv) => Math.abs(c[i] - ((hexv >> 16) & 255) / 255) + Math.abs(c[i + 1] - ((hexv >> 8) & 255) / 255) + Math.abs(c[i + 2] - (hexv & 255) / 255) < .01;
const sm = (x) => { const k = clamp01(x); return k * k * (3 - 2 * k); };
function paintable(mesh) {
  const n = mesh.vertexCount, c = mesh.colors, role = new Uint8Array(n), mask = new Float32Array(n * 3), tail = new Set(TAIL_AT.map((_, k) => BI["t" + k]));
  const body = new Set([...SPINE_AT.map((_, k) => BI["sp" + k]), ...tail, BI.armR, BI.armL, BI.legR, BI.legL, BI.root]), Sp = MIMIC_PAINT.spots, Nt = MIMIC_PAINT.net, Sk = MIMIC_PAINT.speck;
  for (let i = 0; i < n; i++) { const o = i * 3, emit = Math.round(mesh.skin[i * 4 + 1]), bone = Math.round(mesh.skin[i * 4]);
    role[i] = emit === 1 ? R_COOL : emit !== 0 ? R_FIXED : near(c, o, PAL.skin) ? R_SKIN : near(c, o, PAL.dark) ? (tail.has(bone) ? R_TAILBAND : R_DARK) : near(c, o, PAL.belly) ? R_BELLY
      : near(c, o, PAL.stripe) ? R_STRIPE : near(c, o, PAL.casque) ? R_CASQUE : R_FIXED;
    if (!body.has(bone) || role[i] === R_FIXED || role[i] === R_COOL) continue;
    const x = mesh.positions[o], y = mesh.positions[o + 1], z = mesh.positions[o + 2];
    mask[o] = sm((Math.sin(Sp[0] * x + 1.3) * Math.sin(Sp[1] * y + .7) * Math.sin(Sp[2] * z + 2.1) - Sp[3]) / Sp[4]);
    mask[o + 1] = Math.max(sm((Nt[1] - Math.abs(Math.sin(Nt[0] * (x + z)))) / Nt[2]), sm((Nt[1] - Math.abs(Math.sin(Nt[0] * (x - z) + 1))) / Nt[2]));
    const h = Math.sin(Math.floor(x * Sk[0]) * 12.9898 + Math.floor(y * Sk[0]) * 78.233 + Math.floor(z * Sk[0]) * 37.719) * 43758.5453; mask[o + 2] = h - Math.floor(h) > Sk[1] ? 1 : 0; }
  return Object.freeze({ ...mesh, paint: { stamp: 0, sig: new Float64Array(9).fill(NaN), orig: Float32Array.from(c), role, mask, rgb: new Float32Array(ROLES * 3 * 2), band: new Float32Array(2) } });
}
function hslRgb(h, s, l, out, o) { s = clamp01(s / 100); l = clamp01(l / 100); h = ((h % 360) + 360) % 360; const a = s * Math.min(l, 1 - l);
  for (let j = 0; j < 3; j++) { const k = ([0, 8, 4][j] + h / 30) % 12; out[o + j] = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); } }
// The roles' colours for one scheme (h/s/l, bh/bs/bl) into rgb[at..]: as the standard view shades the same parts.
const HUE_OF = [0, 0, 0, 10, 40, 25, 0, 0];
function schemeRgb(rgb, at, h, s, l, bh, bs, bl) {
  const sr = Math.min(1.3, s / A.skin[0]), dl = (l - A.skin[1]) * .5;
  hslRgb(h, s, l, rgb, at + R_SKIN * 3); hslRgb(h, s, l - 14, rgb, at + R_DARK * 3); hslRgb(h + HUE_OF[R_BELLY], A.belly[0] * sr, A.belly[1] + dl, rgb, at + R_BELLY * 3);
  hslRgb(h + HUE_OF[R_STRIPE], A.stripe[0] * sr, A.stripe[1] + dl, rgb, at + R_STRIPE * 3); hslRgb(h + HUE_OF[R_CASQUE], A.casque[0] * sr, A.casque[1] - 8 + dl, rgb, at + R_CASQUE * 3);
  hslRgb(bh, bs, bl + 8, rgb, at + R_COOL * 3); hslRgb(bh, bs, bl, rgb, at + R_TAILBAND * 3); hslRgb(bh, bs, bl, rgb, at + R_FIXED * 3); } // R_FIXED's slot holds the marks' colour
// One vertex's colour under a scheme: its own (palette 0), or its role's with the marks mixed in. Into out[0..2].
const VC = new Float32Array(3);
function vertexRgb(P, i, own, rgb, at, p, out) {
  const o = i * 3, r = P.role[i];
  if (own || r === R_FIXED) { out[0] = P.orig[o]; out[1] = P.orig[o + 1]; out[2] = P.orig[o + 2]; return; }
  const q = at + (r === R_TAILBAND && p !== 0 ? R_SKIN : r) * 3; out[0] = rgb[q]; out[1] = rgb[q + 1]; out[2] = rgb[q + 2];
  const m = p === 1 ? P.mask[o] : p === 2 ? P.mask[o + 1] : p === 3 ? P.mask[o + 2] : 0;
  if (m > 0) { const b = at + R_FIXED * 3; out[0] += (rgb[b] - out[0]) * m; out[1] += (rgb[b + 1] - out[1]) * m; out[2] += (rgb[b + 2] - out[2]) * m; }
}
// Paint `mesh` for the blend `SK` (mimicSkinTick's out) and the two schemes it runs between (K.from, K.to). True when it changed.
export function paintMimicMesh(mesh, K) {
  const P = mesh?.paint; if (!P) return false; const SK = K.out, A_ = K.from, B_ = K.to, kq = Math.round(SK.k / MIMIC_PAINT.step) * MIMIC_PAINT.step;
  const ownA = A_.idx === 0 && A_.p === 0, ownB = B_.idx === 0 && B_.p === 0, G_ = P.sig;
  if (G_[0] === A_.idx && G_[1] === A_.p && G_[2] === A_.h && G_[3] === A_.l && G_[4] === B_.idx && G_[5] === B_.p && G_[6] === B_.h && G_[7] === B_.l && G_[8] === kq) return false;
  G_[0] = A_.idx; G_[1] = A_.p; G_[2] = A_.h; G_[3] = A_.l; G_[4] = B_.idx; G_[5] = B_.p; G_[6] = B_.h; G_[7] = B_.l; G_[8] = kq;
  schemeRgb(P.rgb, 0, A_.h, A_.s, A_.l, A_.bh, A_.bs, A_.bl); schemeRgb(P.rgb, ROLES * 3, B_.h, B_.s, B_.l, B_.bh, B_.bs, B_.bl);
  const c = mesh.colors, n = mesh.vertexCount;
  for (let i = 0; i < n; i++) { const o = i * 3; vertexRgb(P, i, ownB, P.rgb, ROLES * 3, B_.p, VC);
    if (kq < 1) { const x = VC[0], y = VC[1], z = VC[2]; vertexRgb(P, i, ownA, P.rgb, 0, A_.p, VC); c[o] = VC[0] + (x - VC[0]) * kq; c[o + 1] = VC[1] + (y - VC[1]) * kq; c[o + 2] = VC[2] + (z - VC[2]) * kq; }
    else { c[o] = VC[0]; c[o + 1] = VC[1]; c[o + 2] = VC[2]; } }
  P.band[0] = A_.p === 0 ? 1 : 0; P.band[1] = B_.p === 0 ? 1 : 0; P.stamp++; return true;
}
// The ground's colour under it (the Atlas's colour of that tile's kind), or null.
const groundHex = (map, x, y) => { const w = Number(map?.width) || 0, t = w > 0 ? map.tiles?.[Math.floor(y + .5) * w + Math.floor(x + .5)] : null; return (t && ATLAS_TILE_COLORS[t.kind]) || null; };
const MESH = new Map();
export function mimicMesh(tier = "full", foe = null) {
  const form = foe ? shownForm(foe) : null; if (form) { const spec = formSpec(form); if (spec) return spec.mesh(tier, formProxy(foe, form)); }
  let m = MESH.get(tier); if (!m) { m = buildMimic(tier); MESH.set(tier, m); } return m;
}

// ------------------------------------------------------------------------------------------------ its forms (their own bodies)
// close-view-beasts.ts CLOSE_VIEW_BEASTS, handed in (it imports this module). Kept on a hoisted function, not a `let`: close-view-beasts.ts
// may run its install before this module's body has run (an import cycle), and a function declaration is ready from the start.
function roster() { return roster.held || null; }
export function installMimicRoster(r) { roster.held = r; }
const formSpec = (id) => { const R = MIMIC_FORMS[id], T = roster(); return R && T ? T[R.kind] || null : null; };
// The form drawn now: its form once the shimmer is past its middle (and the last form until then, on the way back).
const SHOWN = new WeakMap();
function shownForm(e) {
  const k = clamp01(Number(e.mimicShimmer) || 0), mem = SHOWN.get(e) || { form: null, last: null };
  if ((e.mimicForm || null) !== mem.form) { mem.last = mem.form; mem.form = e.mimicForm || null; SHOWN.set(e, mem); }
  if (e.dead) return null;
  if (e.mimicForm) return k > G.shimmerSwap ? null : e.mimicForm;
  return k > G.shimmerSwap ? mem.last : null;
}
const PROXY = new WeakMap();
function formProxy(e, id) {
  let q = PROXY.get(e); if (!q || q._mimicForm !== id) { q = Object.create(e); q._mimicForm = id; PROXY.set(e, q); }
  const R = MIMIC_FORMS[id], def = MONSTER_PACK[R.kind]; q.kind = R.kind; q.scale = (R.own ? STALKER.size : (R.base || def?.form?.scale || 1)) * R.size; if (R.extra) Object.assign(q, R.extra);
  if (id === "stalker") { const a = e.mimicStalk || { form: "cat", kind: "prowl", t: 0, total: 1 }; q.stalkForm = a.form; q.stalkAct = a; q.stalkLift = Number(e.mimicStalkLift) || 0; }
  return q;
}

// ------------------------------------------------------------------------------------------------ the track
export function createMimicTrack() {
  return {
    pose: createPose(MIMIC_SKELETON), forms: {}, skin: mimicSkinMemory(),
    st: 0, heat: 0, open: 0, phase: 0, curl: NaN, yaw: NaN, at: NaN, hp: NaN, hitAt: -Infinity, deathAt: null, blowN: 0, blowAt: -1e9, lx: NaN, ly: NaN,
    frame: { kind: "mimicEye", tier: "full", mesh: null, skin: null, boneCount: MIMIC_SKELETON.count, alpha: 1, hit: 0, emitK: new Float32Array(4), emitA: new Float32Array(4),
      x: 0, y: 0, z: 0, yaw: 0, scale: 1, shadow: 1, air: 0, feet: new Float64Array(4), phase: "", contact: 0, cloud: false },
  };
}
const REACH = { k: 0, hold: 0, dist: 0, ax: 0, ay: 0 }, EYE = { a: 0, pitch: 0 }, HP = { x: 0, y: 0 }, PUPIL = [0, 0, 0];
export const mimicPoseName = (e) => e?.dead ? "dead" : e?.mimicForm ? "form" : e?.mimicPose || (Number(e?.mimicStand) > .5 ? "stand" : "prowl");
export function sampleMimic(tr, e, env) {
  const form = shownForm(e);
  if (form) { const spec = formSpec(form); if (spec) { let sub = tr.forms[form]; if (!sub) sub = tr.forms[form] = spec.createTrack(); const q = formProxy(e, form), keep = env.scale;
      env.scale = Math.max(.6, Number(q.scale) || 1) * (spec.scale || 1); const F = spec.sample(sub, q, env); env.scale = keep;
      if (F) { const k = clamp01(Number(e.mimicShimmer) || 0); F.alpha *= 1 - k * .6; } return F; } }
  const now = env.now, reduce = !!env.reduce, S = Math.max(.25, Math.min(6, Number(env.scale) || 1)), P = tr.pose;
  const dt = Number.isFinite(tr.at) ? Math.min(.1, Math.max(0, (now - tr.at) / 1000)) : 0; tr.at = now;
  const dead = !!env.dead; if (dead && tr.deathAt == null) tr.deathAt = now; if (!dead) tr.deathAt = null;
  const death = tr.deathAt == null ? 0 : (now - tr.deathAt) / G.deathMs; if (death >= 1) return null;
  const first = !Number.isFinite(tr.yaw), t = reduce ? 0 : now / 1000, ease = (cur, to, r = G.ease) => first || reduce || !(dt > 0) ? to : cur + (to - cur) * Math.min(1, dt * r);
  const pose = dead ? null : e.mimicPose || null;
  tr.st = ease(tr.st, dead ? 0 : clamp01(Number(e.mimicStand) || 0)); tr.heat = ease(tr.heat, !dead && pose && pose !== "recover" ? 1 : 0, 1.1);
  if ((Number(e.mimicBlow) || 0) !== tr.blowN) { tr.blowN = Number(e.mimicBlow) || 0; tr.blowAt = now; }
  const blowK = clamp01((now - tr.blowAt) / G.blowMs);
  const h = mimicHeading(e); let aim = Math.atan2(h.y, h.x); if (!Number.isFinite(aim)) aim = (Number(e.facingX) || 1) < 0 ? Math.PI : 0;
  if (first) tr.yaw = aim; else if (!dead) tr.yaw += Math.atan2(Math.sin(aim - tr.yaw), Math.cos(aim - tr.yaw)) * Math.min(1, dt * 10);
  const yaw = tr.yaw, mv = Number.isFinite(tr.lx) ? Math.hypot((Number(e.x) || 0) - tr.lx, (Number(e.y) || 0) - tr.ly) : 0; tr.lx = Number(e.x) || 0; tr.ly = Number(e.y) || 0;
  const moving = !dead && !reduce && dt > 0 && mv / dt > .35; if (moving) tr.phase += dt * (4 + mv / dt * 2.2);
  if (!dead && Number.isFinite(tr.hp) && e.hp < tr.hp) tr.hitAt = now; tr.hp = e.hp;
  const hitT = (now - tr.hitAt) / 1000, hit = hitT < G.hitMs / 1000 ? kick(hitT, 14, 9) : 0, sink = dead ? .08 * Math.min(1, death * 3) : 0;
  tr.curl = mimicTailEase(tr.curl, e.mimicHolding ? "hold" : pose, dead, e.mimicTail === "tail", dt, first || reduce); // the tail winds and unwinds, never jumps
  mimicWhipClock(tr, pose, now, reduce); // its spin's whip, on this view's own clock
  { const R = mimicGrabReach(e, tr, dt, first || reduce, REACH); // a tail grab: she, in the body's own frame and layout units
    if (R.k > 0) { const c = Math.cos(yaw), sn = Math.sin(yaw), f = R.ax * c + R.ay * sn, r = -R.ax * sn + R.ay * c, k = R.dist / (S * M); mimicGrabTarget(R.k, R.hold, f * k, r * k, r < 0 ? -1 : 1); } }
  layMimicBody(tr.st, pose, blowK, tr.phase, moving, dead, t, tr.curl);
  const fall = dead ? Math.min(1, death * 2.5) : 0, roll = fall * fall * G.deathRoll; // it keels onto its side
  resetPose(P); setEuler(P, BI.root, yaw, 0, roll); P.scl[BI.root] = S; resolveBone(P, BI.root, env.x, env.y, env.z - sink * S + Math.sin(roll) * G.deathLift * S);
  // the spine
  for (let k = 0; k < SPINE_AT.length; k++) { const i = SPINE_AT[k], a = Math.max(0, i - 1), b = Math.min(L.NS, i + 1);
    frameOf((L.MIDX[b] - L.MIDX[a]) * M, 0, -(L.MIDY[b] - L.MIDY[a]) * M, 0, 1, 0, LF); place(P, BI["sp" + k], toF(L.MIDX[i]), 0, toU(L.MIDY[i]) + (k > 1 ? hit * .02 : 0)); resolveBone(P, BI["sp" + k]); }
  // the head and jaw
  frameOf(Math.cos(L.J.ha), 0, -Math.sin(L.J.ha), 0, 1, 0, LF); place(P, BI.head, toF(L.J.hx), 0, toU(L.J.hy)); resolveBone(P, BI.head);
  tr.open = ease(tr.open, L.SIL.gape, 14); const g = tr.open * .45;
  frameOf(Math.cos(L.J.ha - g), 0, -Math.sin(L.J.ha - g), 0, 1, 0, LF); L.headPt(.3, .2, HP); place(P, BI.jaw, toF(HP.x), 0, toU(HP.y)); resolveBone(P, BI.jaw);
  // the turret eyes, each looking where it will (mimic-eye.ts mimicEyeAim): its world look less the body's yaw
  L.headPt(G.eye.at[0], G.eye.at[1], HP);
  for (let i = 0; i < 2; i++) { mimicEyeAim(e, i, t, EYE); const rel = EYE.a - yaw, side = i === 0 ? -1 : 1; // eye 0 on its left
    frameOf(Math.cos(rel), Math.sin(rel), EYE.pitch * .6, -Math.sin(rel), Math.cos(rel), 0, LF); // f along the look, r level beside it
    const b = side > 0 ? BI.eyeR : BI.eyeL; place(P, b, toF(HP.x), side * G.eye.out * M * HS, toU(HP.y)); resolveBone(P, b); }
  // where its pupils are this frame (presentation only, never saved): each beam stands up from there (drawMimicCloseFx)
  { let cv = e.mimicEyeCV; if (!cv) { cv = { x: new Float64Array(2), y: new Float64Array(2), z: new Float64Array(2), gz: 0, at: -1 }; Object.defineProperty(e, "mimicEyeCV", { value: cv, enumerable: false, configurable: true, writable: true }); }
    for (let i = 0; i < 2; i++) { boneLocalToWorld(P, i ? "eyeR" : "eyeL", G.eye.r * M * HS * G.eye.pupil, 0, 0, PUPIL); cv.x[i] = PUPIL[0]; cv.y[i] = PUPIL[1]; cv.z[i] = PUPIL[2]; }
    cv.gz = env.z; cv.at = now; }
  // the limbs: upper from root to joint, lower from joint to the hand or foot
  // the limbs: upper from the shoulder (hip) to the elbow (knee), lower on to the wrist (ankle), each splayed as its bind; the foot on
  // its own bone, level on the ground (its toes grip it whatever the shin does), along the shin when lifted (a kick), and drawn in to
  // a fist when it stands and fights
  for (const [up, lo, sd, kind, hand] of LIMBS) { const Q = sd > 0 ? (kind === "arm" ? L.NEAR_F : L.NEAR_H) : (kind === "arm" ? L.FAR_F : L.FAR_H), S = LIMB_SIDE[kind];
    frameOf((Q.kx - Q.ax) * M, sd * (S[1] - S[0]), -(Q.ky - Q.ay) * M, 0, 1, 0, LF); place(P, BI[up], toF(Q.ax), sd * S[0], toU(Q.ay)); resolveBone(P, BI[up]);
    frameOf((Q.fx - Q.kx) * M, sd * (S[2] - S[1]), -(Q.fy - Q.ky) * M, 0, 1, 0, LF); place(P, BI[lo], toF(Q.kx), sd * S[1], toU(Q.ky)); resolveBone(P, BI[lo]);
    const fist = kind === "arm" && L.SIL.fist, grounded = Q.fy > -G.foot.lifted;
    if (fist || !grounded) frameOf((Q.fx - Q.kx) * M, sd * (S[2] - S[1]), -(Q.fy - Q.ky) * M, 0, 1, 0, LF); else frameOf(1, 0, 0, 0, 1, 0, LF);
    place(P, BI[hand], toF(Q.fx), sd * S[2], toU(Q.fy)); P.scl[BI[hand]] = fist ? G.foot.fist : 1; resolveBone(P, BI[hand]); }
  // the tail
  // the tail: each bone on its point of the laid spiral, along it; swung round by the whip (TLZ its side), its level turned with it
  { const g = L.SIL.reach; // reaching to grab it runs every way, so its level is kept by the up
    for (let k = 0; k < TAIL_AT.length; k++) { const i = TAIL_AT[k], a = TAIL_RUN[k][0], j = TAIL_RUN[k][1], ya = L.TLA[i];
      frameOf((L.TLX[j] - L.TLX[a]) * M, (L.TLZ[j] - L.TLZ[a]) * M, -(L.TLY[j] - L.TLY[a]) * M, Math.sin(ya) * (1 - g), Math.cos(ya) * (1 - g), g, LF); place(P, BI["t" + k], toF(L.TLX[i]), L.TLZ[i] * M, toU(L.TLY[i])); resolveBone(P, BI["t" + k]); } }
  // the tongue: from the mouth along its aim (in the root's frame), out as far as the pose sends it
  { L.headPt(.94, .04, HP); const grab = pose === "grab" || pose === "hold" || !!e.mimicHolding, tk = dead || (grab && e.mimicTail === "tail") ? 0 : clamp01(Number(e.mimicTongue) || 0), ta = e.mimicTongueAim; // a tail grab keeps it in
    // where it strikes: her middle (MIMIC_ART.tongueShape.lift over the ground), where the grab has her (mimicGrabReach, reeled in), or
    // as far along its aim as the lash has flown
    let wx = ta ? ta.x : 1, wy = ta ? ta.y : 0, d = tk * MIMIC.tongue.reach; { const l = Math.hypot(wx, wy) || 1; wx /= l; wy /= l; }
    if (grab) { wx = REACH.ax; wy = REACH.ay; d = REACH.dist; }
    const fx = (wx * Math.cos(yaw) + wy * Math.sin(yaw)) * d / S, rx = (-wx * Math.sin(yaw) + wy * Math.cos(yaw)) * d / S, mx = toF(HP.x), mz = toU(HP.y); // its mark, from its middle
    const tz = mz + (MIMIC_ART.tongueShape.lift / S - mz) * Math.min(1, d / 2), lx = fx - mx, lz = tz - mz, ll = Math.hypot(lx, rx, lz) || 1, back = Math.min(ll * .5, G.tongue.tip[0] * M * 1.4) / ll;
    frameOf(1, 0, 0, 0, 1, 0, LF); place(P, BI.tongue0, mx, 0, mz); P.scl[BI.tongue0] = tk > .02 ? 1 : .2; resolveBone(P, BI.tongue0);
    frameOf(lx, rx, lz, 0, 0, 1, LF); // the bulb along the lash, ending on her
    place(P, BI.tongue1, tk > .02 ? fx - lx * back : mx + .02, tk > .02 ? rx - rx * back : 0, tk > .02 ? tz - lz * back : mz); P.scl[BI.tongue1] = tk > .02 ? 1 : .2; resolveBone(P, BI.tongue1); }
  writeSkin(P);
  const F = tr.frame, life = dead ? Math.max(0, 1 - death * 2) : 1, cloak = clamp01(Number(e.mimicCloak) || 0), laser = pose === "laser" ? 1 : pose === "laserWind" ? .45 : 0, pulse = reduce ? 0 : .5 + .5 * Math.sin(t * 18);
  F.tier = env.tier || "full"; F.mesh = mimicMesh(F.tier); F.skin = P.skin;
  const SK = mimicSkinTick(tr.skin, e.id, now, e.pack?.seq ?? null, reduce, groundHex(env.map, e.x, e.y), e.pack?.attack ?? null); paintMimicMesh(F.mesh, tr.skin); // its skin's scheme (shared with the standard view's)
  const bands = SK.pa === SK.pb ? (SK.pb === 0 ? 1 : 0) : (SK.pa === 0 ? 1 - SK.k : 0) + (SK.pb === 0 ? SK.k : 0); // the band rings, with a banded pattern only
  F.emitK[0] = .62 * life; F.emitK[1] = .62 * life; F.emitK[2] = life * (laser > 0 ? 1.4 + 1.6 * laser * (.8 + .2 * pulse) : .0); F.emitK[3] = 0;
  F.emitA[0] = clamp01(1 - tr.heat) * bands; F.emitA[1] = clamp01(tr.heat) * bands; F.emitA[2] = 1; F.emitA[3] = 1;
  F.alpha = (e.fleeFade != null ? clamp01(e.fleeFade) : 1) * (dead ? 1 - clamp01((death - .7) / .3) : 1) * (1 - cloak * .88) * (form === null && Number(e.mimicShimmer) > 0 ? 1 - clamp01(Number(e.mimicShimmer)) * .5 : 1);
  F.hit = Math.max(0, Math.min(1, Number(e.hitFlash) || 0)) * .8 + Math.max(0, hit) * .4;
  F.x = env.x; F.y = env.y; F.z = env.z; F.yaw = yaw; F.scale = S; F.air = 0; F.shadow = 1 - cloak * .8; F.phase = mimicPoseName(e); F.contact = 0; F.cloud = false;
  return F;
}
export const mimicBone = (tr, name) => { const i = BI[name]; return [tr.pose.wp[i * 3], tr.pose.wp[i * 3 + 1], tr.pose.wp[i * 3 + 2]]; };

// ------------------------------------------------------------------------------------------------ what stands above the floor
// Its eye beams, the upheaval's flying pieces and its copied bolts, drawn with the scene's camera-facing cards (close-view.ts `card`:
// kind 11 an added glow of the colour given, depth-tested against the bodies, so the far eye's beam passes behind its head and the
// near eye's in front; kind 0 a dark disc). The floor's part (the sweeps, the marks, the broken ground) comes with the standard view's
// capture (drawMimicGround). Bounded by its pools (MIMIC.caps) and MIMIC_CARDS; nothing allocated.
// `card(X, Y, z0, z1, halfWidth, kind, alpha, colour, light, absolute)`.
export const MIMIC_CARDS = Object.freeze({ beamCards: 40, beamW: .1, beamGrow: .06, glow: 0xff4a78, core: 0xfff0f4, flare: .2, debris: .3, debrisZ: .1, bolt: .14, boltTrail: 3, shot: 0xffd27a, spell: 0xc68cff, live: 250 });
export function drawMimicCloseFx(enemies, card, reduce = false, now = 0) {
  const Cd = MIMIC_CARDS, t = reduce ? 0 : now / 1000;
  for (const e of enemies || []) {
    if (e.kind !== "mimicEye" || e.dead) continue; const F = e.mimicFx; if (!F) continue;
    const cv = e.mimicEyeCV, live = !!cv && Math.abs(now - cv.at) < Cd.live, flick = reduce ? 1 : .9 + .1 * Math.sin(t * 40);
    for (let i = 0; i < F.beams.length; i++) { const b = F.beams[i]; if (!b.on) continue; // one column from its pupil to the end of its line
      const ex = b.x + Math.cos(b.a) * b.len + .5, ey = b.y + Math.sin(b.a) * b.len + .62, sx = live ? cv.x[i] : b.x + .5, sy = live ? cv.y[i] : b.y + .62;
      const gz = live ? cv.gz : 0, sz = live ? cv.z[i] : gz + (Number(b.z) || 1), n = Cd.beamCards, step = Math.hypot(ex - sx, ey - sy) / n, dz = Math.abs(sz - gz) / n;
      for (let k = 0; k <= n; k++) { const u = k / n, x = sx + (ex - sx) * u, y = sy + (ey - sy) * u, z = sz + (gz + .15 - sz) * u, w = (Cd.beamW + Cd.beamGrow * u) * flick, gap = dz * 1.2 + step * .5;
        card(x, y, z - w - gap, z + w + gap, Math.max(w * 1.6, step * .8), 11, .42, Cd.glow, 0, true); card(x, y, z - w * .4 - gap, z + w * .4 + gap, Math.max(w * .5, step * .6), 11, .85, Cd.core, 0, true); } // overlapping: one unbroken beam
      card(sx, sy, sz - Cd.flare, sz + Cd.flare, Cd.flare * 1.2, 11, .9, Cd.core, 0, true); // the flare at its pupil
      card(ex, ey, gz, gz + .5, .4, 11, .5, Cd.glow, 0, true); } // where it strikes
    for (const d of F.debris) { if (!d.on) continue; const z = Cd.debrisZ + (Number(d.lift) || 0); card(d.x + .5, d.y + .62, z - Cd.debris, z + Cd.debris, Cd.debris, 0, .95, 0, 0); }
    for (const q of F.bolts) { if (!q.on) continue; const m = Math.hypot(q.vx, q.vy) || 1, dx = q.vx / m, dy = q.vy / m, c = q.magic ? Cd.spell : Cd.shot, z = .55;
      for (let j = 0; j <= Cd.boltTrail; j++) { const k = 1 - j / (Cd.boltTrail + 1), r = Cd.bolt * k; card(q.x + .5 - dx * j * .2, q.y + .62 - dy * j * .2, z - r, z + r, r, 11, .9 * k, c, 0); } }
  }
}
