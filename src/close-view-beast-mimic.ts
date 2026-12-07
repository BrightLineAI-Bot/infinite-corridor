// The Mimic Eye in Close View (Tim, 2026-12-06): the same chameleon as its standard-view art (mimic-eye-render.ts) as one skinned body on the
// shared beast rig (close-view-beast-rig.ts). Its body is laid by the standard view's own layout (layMimicBody: the spine, its back and
// belly lines, the curled tail, the four limbs, the head) and read here in the round: the side view's forward is the body's +f, its up
// +u, the near limbs on its right (+r) and the far ones on its left. So it prowls on all fours and stands up into its fighting stance
// exactly as the standard view draws it, its tail a third leg. Its turret eyes turn on their own (mimicEyeAim, shared), its bands run
// cool or warm (two emissive band sets crossfaded as it fights), and its cloak fades it to a dither. In a borrowed form it is drawn by
// that beast's own Close View body (its roster entry, on a proxy over the Mimic Eye), switching at the shimmer's middle.
// Bounded: 27 bones (BEAST_SLOT.maxBones 40), the triangle counts within BEAST_SLOT.triangles per tier (tests); no allocation per frame.
import { MIMIC_FORMS, mimicEyeAim, mimicHeading } from "./mimic-eye.ts";
import { MIMIC_ART, MIMIC_BODY, MIMIC_LAID as L, layMimicBody } from "./mimic-eye-body.ts";
import { MONSTER_PACK } from "./monster-pack.ts";
import { STALKER } from "./stalker.ts";
import { defineSkeleton, createPose, resetPose, setEuler, setOffset, resolveBone, writeSkin, meshBuilder, clamp01, kick } from "./close-view-beast-rig.ts";

const TAU = Math.PI * 2;
export const MIMIC_RIG = Object.freeze({
  closeViewScale: 1,
  unit: MIMIC_ART.unit, // model units per layout unit (the standard view's u = tile x scale x unit)
  side: Object.freeze({ arm: .3, leg: .3 }), // the limbs' roots out to each side (layout units)
  flat: .58, // the body's breadth over its depth (a chameleon is narrow from side to side)
  eye: Object.freeze({ at: Object.freeze([.24, -.17]), out: .3, r: .2 }), // the turrets: on the head (its outline's units), out to each side, their radius
  tongue: Object.freeze({ r: .05, tip: .11 }),
  band: Object.freeze({ cool: 1.012, warm: 1.024, at: Object.freeze([2, 4, 6, 8]) }),
  ease: 6, blowMs: 260, deathMs: 1800, deathRoll: 1.3, deathLift: .28, hitMs: 300, shimmerSwap: .5,
  seg: Object.freeze({ full: 14, balanced: 10, low: 7 }),
});
const G = MIMIC_RIG, M = G.unit, HS = MIMIC_BODY.head;
const TAIL_AT = Object.freeze([0, 3, 6, 9, 12, 15, 18, 22]); // tail bones on the tail's points
const LIMBS = Object.freeze([["armR", "foreR", 1, "arm"], ["armL", "foreL", -1, "arm"], ["legR", "shinR", 1, "leg"], ["legL", "shinL", -1, "leg"]]);
const SPINE_AT = Object.freeze([0, 4, 8, 12]);

// ------------------------------------------------------------------------------------------------ the bind layout
const toF = (x) => x * M, toU = (y) => -y * M;
const BIND = (() => {
  layMimicBody(0, null, 0, 0, false, false, 0);
  const sp = SPINE_AT.map((i) => [toF(L.MIDX[i]), 0, toU(L.MIDY[i])]), out = { sp, mid: [], top: [], bot: [], n: [], tail: [], tw: [] };
  for (let i = 0; i <= L.NS; i++) { out.mid.push([toF(L.MIDX[i]), 0, toU(L.MIDY[i])]); out.top.push([toF(L.TOPX[i]), 0, toU(L.TOPY[i])]); out.bot.push([toF(L.BOTX[i]), 0, toU(L.BOTY[i])]); out.n.push([L.NX[i], 0, -L.NY[i]]); }
  for (let i = 0; i <= L.TN; i++) { out.tail.push([toF(L.TLX[i]), 0, toU(L.TLY[i])]); out.tw.push(L.TLW[i] * M); }
  out.head = [toF(L.J.hx), 0, toU(L.J.hy)]; out.ha = L.J.ha;
  const hp = { x: 0, y: 0 }; L.headPt(.3, .2, hp); out.jaw = [toF(hp.x), 0, toU(hp.y)]; L.headPt(.94, .04, hp); out.mouth = [toF(hp.x), 0, toU(hp.y)];
  L.headPt(G.eye.at[0], G.eye.at[1], hp); out.eye = [toF(hp.x), 0, toU(hp.y)];
  out.limb = {}; for (const [up, lo, sd, kind] of LIMBS) { const Q = sd > 0 ? (kind === "arm" ? L.NEAR_F : L.NEAR_H) : (kind === "arm" ? L.FAR_F : L.FAR_H), r = sd * G.side[kind] * M;
    out.limb[up] = [toF(Q.ax), r, toU(Q.ay)]; out.limb[lo] = [toF(Q.kx), r, toU(Q.ky)]; out.limb[lo + "End"] = [toF(Q.fx), r, toU(Q.fy)]; }
  return out;
})();
// bones: root; four along the spine; the head, jaw, two eyes, the tongue's root and tip; each limb's upper and lower; eight along the tail
const B0 = (() => {
  const b = [{ name: "root", parent: null, at: [0, 0, 0] }];
  SPINE_AT.forEach((_, k) => b.push({ name: "sp" + k, parent: "root", at: BIND.sp[k] }));
  b.push({ name: "head", parent: "root", at: BIND.head }, { name: "jaw", parent: "root", at: BIND.jaw });
  for (const sd of [1, -1]) b.push({ name: sd > 0 ? "eyeR" : "eyeL", parent: "root", at: [BIND.eye[0], sd * G.eye.out * M * HS, BIND.eye[2]] });
  b.push({ name: "tongue0", parent: "root", at: BIND.mouth }, { name: "tongue1", parent: "root", at: [BIND.mouth[0] + .05, 0, BIND.mouth[2]] });
  for (const [up, lo] of LIMBS) b.push({ name: up, parent: "root", at: BIND.limb[up] }, { name: lo, parent: "root", at: BIND.limb[lo] });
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
  TAIL_AT.forEach((i, k) => { const a = BIND.tail[i], b = BIND.tail[Math.min(L.TN, i + 3)]; seg("t" + k, a, b); });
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
  return { at: [m[0] + n[0] * c, 0, m[2] + n[2] * c], rx: rz * G.flat, rz, bones: spineBones(i) };
}
function buildMimic(tier) {
  const low = tier === "low", full = tier === "full", seg = G.seg[tier], B = meshBuilder(MIMIC_SKELETON, low ? .4 : full ? 1 : .7);
  // the torso: one skin from the hips to the shoulders, carried on into the neck and the back of the head
  const torso = []; for (let i = 0; i <= L.NS; i++) torso.push(torsoSection(i));
  const hd = BIND.head; torso.push({ at: [hd[0] - .06, 0, hd[2] - .02], rx: .2 * M * HS, rz: .32 * M * HS, bones: ["sp3", "head", .7] });
  B.color(PAL.skin).loft({ seg, minSeg: 6, up: [0, 0, 1], sections: torso, caps: true, tone: (i, k, st) => (st < -.55 ? PAL.belly : st > .9 ? PAL.dark : PAL.skin) });
  // its bands: two sets over the same places, cool and warm, crossfaded (full and balanced)
  if (!low) for (const [grow, col, ch] of [[G.band.cool, PAL.cool, E_COOL], [G.band.warm, PAL.warm, E_WARM]]) for (const i of G.band.at) {
    const a = torsoSection(i, grow), b = torsoSection(i + 1, grow); B.color(col, ch).loft({ seg, minSeg: 6, up: [0, 0, 1], sections: [a, b], caps: false }); }
  // the crest: small spines along its back
  if (!low) for (let i = 1; i < L.NS - 1; i += 2) { const t = BIND.top[i], n = BIND.n[i], [ba] = spineBones(i); B.bone(ba).color(PAL.dark).lathe({ at: loc(ba, t), F: n, rings: [[0, .05 * M], [.14 * M, 0]], seg: 4, caps: false }); }
  // the pale flank stripe, each side
  for (const sd of [1, -1]) for (let i = 2; i < L.NS - 1; i += low ? 4 : 2) { const s0 = torsoSection(i), [ba] = spineBones(i), at = [s0.at[0], sd * s0.rx * .96, s0.at[2] - s0.rz * .25];
    B.bone(ba).color(PAL.stripe).ellipsoid({ at: loc(ba, at), F: [1, 0, 0], U: [0, sd, 0], radius: [.34 * M, .012, .05 * M], rings: 2, seg: 5 }); }
  // the tail: one skin from the hips round its curl
  const tail = []; for (let i = 0; i <= L.TN; i += low ? 3 : 2) tail.push({ at: BIND.tail[i], rx: BIND.tw[i], rz: BIND.tw[i], bones: tailBones(i) });
  if (tail[tail.length - 1].at !== BIND.tail[L.TN]) tail.push({ at: BIND.tail[L.TN], rx: BIND.tw[L.TN], rz: BIND.tw[L.TN], bones: tailBones(L.TN) });
  tail.unshift({ at: BIND.mid[1], rx: torso[1].rx * .9, rz: torso[1].rz * .8, bones: ["sp0", "sp0", 0] });
  B.color(PAL.skin).loft({ seg: Math.max(6, seg - 4), minSeg: 5, up: [0, 1, 0], sections: tail, caps: true, tone: (i) => (i % 3 === 1 ? PAL.dark : PAL.skin) });
  // the head: a long skull under its casque, the snout, the lower jaw, the mouth line
  const H = (p) => loc("head", [hd[0] + p[0] * Math.cos(BIND.ha) + p[2] * Math.sin(BIND.ha), p[1], hd[2] - p[0] * Math.sin(BIND.ha) + p[2] * Math.cos(BIND.ha)]), hs = M * HS;
  B.bone("head").color(PAL.skin).ellipsoid({ at: H([.28 * hs, 0, .05 * hs]), radius: [.62 * hs, .27 * hs, .32 * hs], rings: low ? 4 : 6, seg: low ? 8 : 14 });
  B.color(PAL.skin).lathe({ at: H([.5 * hs, 0, .02 * hs]), F: [1, 0, -.08], rings: [[0, .26 * hs], [.3 * hs, .2 * hs], [.5 * hs, .08 * hs], [.53 * hs, 0]], rs: .85, seg: low ? 6 : 10, caps: false });
  // the casque: a tall thin helmet rising back from the brow (the standard view's outline)
  const cq = [[-.4, .1], [-.6, .7], [-.36, .62], [.0, .46], [.3, .32], [.1, .12]].map(([x, y]) => [x * hs, y * hs]);
  B.color(PAL.casque).slab({ at: H([0, 0, 0]), points: cq, thick: .2 * hs, bevel: full ? .03 : 0 });
  B.color(PAL.skin).ellipsoid({ at: H([-.12 * hs, 0, .3 * hs]), F: [-.6, 0, .8], radius: [.36 * hs, .14 * hs, .2 * hs], rings: low ? 3 : 4, seg: low ? 6 : 9 }); // the casque's swell into the skull
  if (!low) B.color(PAL.mouth).ellipsoid({ at: H([.55 * hs, 0, -.12 * hs]), F: [1, 0, -.1], radius: [.45 * hs, .23 * hs, .008], rings: 2, seg: 8 });
  B.bone("jaw").color(PAL.belly).ellipsoid({ at: loc("jaw", [BIND.jaw[0] + .18 * hs, 0, BIND.jaw[2] + .02 * hs]), F: [1, 0, -.15], radius: [.42 * hs, .21 * hs, .1 * hs], rings: low ? 3 : 4, seg: low ? 6 : 10 });
  // the turret eyes: a scaly cone round a pinhole pupil (the laser's glow), each on its own bone, aimed by the pose
  for (const sd of [1, -1]) { const e = sd > 0 ? "eyeR" : "eyeL", r = G.eye.r * hs;
    B.bone(e).color(PAL.skin).lathe({ at: [-r * .55, 0, 0], F: [1, 0, 0], rings: [[0, r * .8], [r * .35, r], [r * .8, r * .82], [r * 1.05, r * .5], [r * 1.12, 0]], seg: low ? 7 : 11, caps: false });
    if (!low) B.color(PAL.dark).lathe({ at: [r * .2, 0, 0], F: [1, 0, 0], rings: [[0, r * 1.01], [r * .06, r * 1.01]], seg: 11, caps: false });
    B.color(PAL.pupil, E_EYE).ellipsoid({ at: [r * .56, 0, 0], radius: [r * .08, r * .26, r * .26], rings: 2, seg: low ? 5 : 8 }); }
  // the limbs: one skin each, shoulder to wrist (hip to ankle), with a clasping foot (two toe bundles) or, upright, a fist
  for (const [up, lo, sd, kind] of LIMBS) { const a = BIND.limb[up], k = BIND.limb[lo], f = BIND.limb[lo + "End"], w1 = (kind === "arm" ? .15 : .17) * M, w2 = (kind === "arm" ? .115 : .125) * M;
    B.color(PAL.skin).loft({ seg: Math.max(6, seg - 4), minSeg: 5, up: [0, 1, 0], caps: true, sections: [{ at: a, rx: w1 * 1.2, rz: w1 * 1.2, bones: [up, up, 0] }, { at: k, rx: w1, rz: w1, bones: [up, lo, .5] }, { at: f, rx: w2, rz: w2, bones: [lo, lo, 0] }] });
    for (const t of [1, -1]) B.bone(lo).color(PAL.skin).ellipsoid({ at: loc(lo, [f[0] + t * .09 * M, f[1], f[2] - .03 * M]), F: [t, 0, -.3], radius: [.1 * M, .06 * M, .05 * M], rings: 2, seg: low ? 5 : 7 });
    if (kind === "arm") B.color(PAL.skin).ellipsoid({ at: loc(lo, f), radius: [.13 * M, .12 * M, .13 * M], rings: low ? 3 : 4, seg: low ? 6 : 8 }); }
  // the tongue: a pink lash between its two bones, a sticky tip
  B.color(PAL.tongue).loft({ seg: 6, minSeg: 5, up: [0, 0, 1], caps: false, sections: [{ at: BIND.mouth, rx: G.tongue.r * M, rz: G.tongue.r * M, bones: ["tongue0", "tongue0", 0] }, { at: [BIND.mouth[0] + .05, 0, BIND.mouth[2]], rx: G.tongue.r * M, rz: G.tongue.r * M, bones: ["tongue1", "tongue1", 0] }] });
  B.bone("tongue1").color(PAL.tongueTip).ellipsoid({ at: [0, 0, 0], radius: [G.tongue.tip * M, G.tongue.tip * M, G.tongue.tip * M], rings: 3, seg: 6 });
  return B.done();
}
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
  const R = MIMIC_FORMS[id], def = MONSTER_PACK[R.kind]; q.kind = R.kind; q.scale = (R.own ? STALKER.size : (def?.form?.scale || 1)) * R.size; if (R.extra) Object.assign(q, R.extra);
  if (id === "stalker") { const a = e.mimicStalk || { form: "cat", kind: "prowl", t: 0, total: 1 }; q.stalkForm = a.form; q.stalkAct = a; q.stalkLift = Number(e.mimicStalkLift) || 0; }
  return q;
}

// ------------------------------------------------------------------------------------------------ the track
export function createMimicTrack() {
  return {
    pose: createPose(MIMIC_SKELETON), forms: {},
    st: 0, heat: 0, open: 0, phase: 0, yaw: NaN, at: NaN, hp: NaN, hitAt: -Infinity, deathAt: null, blowN: 0, blowAt: -1e9, lx: NaN, ly: NaN,
    frame: { kind: "mimicEye", tier: "full", mesh: null, skin: null, boneCount: MIMIC_SKELETON.count, alpha: 1, hit: 0, emitK: new Float32Array(4), emitA: new Float32Array(4),
      x: 0, y: 0, z: 0, yaw: 0, scale: 1, shadow: 1, air: 0, feet: new Float64Array(4), phase: "", contact: 0, cloud: false },
  };
}
const EYE = { a: 0, pitch: 0 }, HP = { x: 0, y: 0 };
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
  layMimicBody(tr.st, pose, blowK, tr.phase, moving, dead, t);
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
  // the limbs: upper from root to joint, lower from joint to the hand or foot
  for (const [up, lo, sd, kind] of LIMBS) { const Q = sd > 0 ? (kind === "arm" ? L.NEAR_F : L.NEAR_H) : (kind === "arm" ? L.FAR_F : L.FAR_H), r = sd * G.side[kind] * M;
    frameOf((Q.kx - Q.ax) * M, 0, -(Q.ky - Q.ay) * M, 0, 1, 0, LF); place(P, BI[up], toF(Q.ax), r, toU(Q.ay)); resolveBone(P, BI[up]);
    frameOf((Q.fx - Q.kx) * M, 0, -(Q.fy - Q.ky) * M, 0, 1, 0, LF); place(P, BI[lo], toF(Q.kx), r, toU(Q.ky)); resolveBone(P, BI[lo]); }
  // the tail
  for (let k = 0; k < TAIL_AT.length; k++) { const i = TAIL_AT[k], j = Math.min(L.TN, i + 3), a = j > i ? i : i - 3;
    frameOf((L.TLX[j] - L.TLX[a]) * M, 0, -(L.TLY[j] - L.TLY[a]) * M, 0, 1, 0, LF); place(P, BI["t" + k], toF(L.TLX[i]), 0, toU(L.TLY[i])); resolveBone(P, BI["t" + k]); }
  // the tongue: from the mouth along its aim (in the root's frame), out as far as the pose sends it
  { L.headPt(.94, .04, HP); const tk = dead ? 0 : clamp01(Number(e.mimicTongue) || 0), ta = e.mimicTongueAim, grab = pose === "grab" || pose === "hold";
    const reach = tk * (grab ? 4.6 : 6.5) / S, ax = ta ? ta.x * Math.cos(yaw) + ta.y * Math.sin(yaw) : 1, ay = ta ? -ta.x * Math.sin(yaw) + ta.y * Math.cos(yaw) : 0, mx = toF(HP.x), mz = toU(HP.y);
    frameOf(1, 0, 0, 0, 1, 0, LF); place(P, BI.tongue0, mx, 0, mz); P.scl[BI.tongue0] = tk > .02 ? 1 : .2; resolveBone(P, BI.tongue0);
    place(P, BI.tongue1, mx + ax * Math.max(.02, reach), ay * reach, mz - reach * .08); P.scl[BI.tongue1] = tk > .02 ? 1 : .2; resolveBone(P, BI.tongue1); }
  writeSkin(P);
  const F = tr.frame, life = dead ? Math.max(0, 1 - death * 2) : 1, cloak = clamp01(Number(e.mimicCloak) || 0), laser = pose === "laser" ? 1 : pose === "laserWind" ? .45 : 0, pulse = reduce ? 0 : .5 + .5 * Math.sin(t * 18);
  F.emitK[0] = .62 * life; F.emitK[1] = .62 * life; F.emitK[2] = life * (laser > 0 ? 1.4 + 1.6 * laser * (.8 + .2 * pulse) : .0); F.emitK[3] = 0;
  F.emitA[0] = clamp01(1 - tr.heat); F.emitA[1] = clamp01(tr.heat); F.emitA[2] = 1; F.emitA[3] = 1;
  F.tier = env.tier || "full"; F.mesh = mimicMesh(F.tier); F.skin = P.skin;
  F.alpha = (e.fleeFade != null ? clamp01(e.fleeFade) : 1) * (dead ? 1 - clamp01((death - .7) / .3) : 1) * (1 - cloak * .88) * (form === null && Number(e.mimicShimmer) > 0 ? 1 - clamp01(Number(e.mimicShimmer)) * .5 : 1);
  F.hit = Math.max(0, Math.min(1, Number(e.hitFlash) || 0)) * .8 + Math.max(0, hit) * .4;
  F.x = env.x; F.y = env.y; F.z = env.z; F.yaw = yaw; F.scale = S; F.air = 0; F.shadow = 1 - cloak * .8; F.phase = mimicPoseName(e); F.contact = 0; F.cloud = false;
  return F;
}
export const mimicBone = (tr, name) => { const i = BI[name]; return [tr.pose.wp[i * 3], tr.pose.wp[i * 3 + 1], tr.pose.wp[i * 3 + 2]]; };
