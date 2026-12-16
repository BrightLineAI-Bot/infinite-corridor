// The lemurs in Close View (Tim, 2026-12-16): the same small primates as their Standard View art, as solid skinned bodies on the shared
// beast rig (close-view-beast-rig.ts). Every bone is laid each frame exactly on the shared pose rig's joints (lemur-rig.ts lemurJoints)
// and aimed at the next one, so the views agree and nothing can drift off: the head sits on the neck, the arms on the shoulders, the
// legs on the hips, the seven tail links end to end, the borrowed arms and legs on their own second shoulders and hips. Soft grey or
// brown fur, a cream belly, a pale face with a black mask down the snout, big amber eyes (emissive, faintly), round ears with pale rims,
// and a long tail ringed black and white. A borrowed pair wears its owner's coat (the mesh is built per coat and borrowed coat), with a
// pale seam at the join; a lent pair is hidden on its owner (its bones shrunk away) and drawn by the wearer; a pair in the air is laid by
// the rig on its owner along its flight. Meshes are built once per (coat, borrowed coat, tier) and cached; a frame writes only the
// bones. No allocation per frame.
import { LEMUR_LOOKS } from "./lemurs.ts";
import { lemurHeading } from "./lemur-moves.ts";
import { lemurJoints, lemurShows, lemurFlyLocal, lemurPieceScale, LEM_BODY, LEM_JOINTS, LEM_GROUPS } from "./lemur-rig.ts";
import { defineSkeleton, createPose, resetPose, setWorldAxes, resolveBone, writeSkin, meshBuilder, clamp01, TIER_DETAIL } from "./close-view-beast-rig.ts";

const hex = (s) => parseInt(s.slice(1), 16);
const B0 = LEM_BODY;
// Emissive channels: 1 the eyes' faint amber.
const E_EYE = 1;
export const LEMUR_RIG = Object.freeze({ closeViewScale: 1.15, turn: 10, deathMs: 1600, swell: .28, wobble: .07 }); // swell, wobble: the Puppet Burst wind-up (as LEMUR_FORM)
const RG = LEMUR_RIG;
// The troupe's own slots (close-view-beasts.ts LEMUR_SLOT): at most this many of a troupe have bodies; each body within `triangles`.
export const LEMUR_CV = Object.freeze({ triangles: Object.freeze({ full: 2000, balanced: 1100, low: 760 }) });

// ---------------------------------------------------------------- the skeleton: every bone a root, laid on the rig's joints each frame
// [name, joint, the joint it aims at (-1: the body's own axes)]
const BONE_DEF = Object.freeze([
  ["pelvis", 0, 1], ["chest", 1, 2], ["head", 3, 4], ["jaw", 3, 4],
  ["upperL", 7, 8], ["foreL", 8, 9], ["handL", 9, -2], ["upperR", 10, 11], ["foreR", 11, 12], ["handR", 12, -2],
  ["thighL", 13, 14], ["shinL", 14, 15], ["footL", 15, 16], ["thighR", 17, 18], ["shinR", 18, 19], ["footR", 19, 20],
  ["tail0", 21, 22], ["tail1", 22, 23], ["tail2", 23, 24], ["tail3", 24, 25], ["tail4", 25, 26], ["tail5", 26, 27], ["tail6", 27, 28],
  ["upperL2", 29, 30], ["foreL2", 30, 31], ["upperR2", 32, 33], ["foreR2", 33, 34],
  ["thighL2", 35, 36], ["shinL2", 36, 37], ["thighR2", 38, 39], ["shinR2", 39, 40],
  ["heldFruit", 41, -1], ["heldSnow", 41, -1]]);
const REST_J = lemurJoints({ lemurPose: null, lemurK: 0 }, 0, 0, 0, new Float64Array(LEM_JOINTS * 3));
export const LEMUR_SKELETON = defineSkeleton(BONE_DEF.map(([name, j]) => ({ name, parent: null, at: [REST_J[j * 3], REST_J[j * 3 + 1], REST_J[j * 3 + 2]] })));
const BI = LEMUR_SKELETON.index;
export const LEMUR_BONES = Object.freeze(Object.fromEntries(BONE_DEF.map(([n, j]) => [n, j])));
export const LEMUR_AIM = Object.freeze(Object.fromEntries(BONE_DEF.filter(([, , a]) => a >= 0).map(([n, , a]) => [n, a])));
// The bones of each limb group (hidden together).
// Each bone's group (0 none, 1 own arms, 2 own legs, 3 borrowed arms, 4 borrowed legs), by BONE_DEF order.
const GROUP_BONES = Object.freeze({ arms: ["upperL", "foreL", "handL", "upperR", "foreR", "handR"], legs: ["thighL", "shinL", "footL", "thighR", "shinR", "footR"], arms2: ["upperL2", "foreL2", "upperR2", "foreR2"], legs2: ["thighL2", "shinL2", "thighR2", "shinR2"] });
void LEM_GROUPS;
const BONE_GROUP = Uint8Array.from(BONE_DEF, ([n]) => GROUP_BONES.arms.includes(n) ? 1 : GROUP_BONES.legs.includes(n) ? 2 : GROUP_BONES.arms2.includes(n) ? 3 : GROUP_BONES.legs2.includes(n) ? 4 : 0);

// ---------------------------------------------------------------- the meshes (authored along each bone's +f; tiles at scale 1)
const MESHES = new Map();
const colOf = (look) => { const L = LEMUR_LOOKS[look] || LEMUR_LOOKS[0]; return { fur: hex(L.fur), light: hex(L.furLight), dark: hex(L.furDark), belly: hex(L.belly), mask: hex(L.mask), eye: hex(L.eye), ringL: hex(L.ringLight), ringD: hex(L.ringDark), nose: hex(L.nose) }; };
function limbLathe(M, bone, len, r0, r1, col, seg, end = 0, endCol = null) {
  M.bone(bone).color(col).lathe({ at: [0, 0, 0], F: [1, 0, 0], rings: seg > 5 ? [[-r0 * .6, 0], [0, r0], [len * .5, (r0 + r1) * .55], [len, r1], [len + r1 * .6, 0]] : [[-r0 * .5, 0], [0, r0], [len, r1], [len + r1 * .5, 0]], seg, minSeg: 4 });
  if (end > 0) M.color(endCol ?? col).ellipsoid({ at: [len + end * .3, 0, 0], radius: [end * 1.2, end, end * .8], rings: 2, seg: Math.max(4, seg - 2), minSeg: 4 });
}
function buildBody(look, extraLook, tier) {
  const M = meshBuilder(LEMUR_SKELETON, TIER_DETAIL[tier]), C = colOf(look), X = colOf(extraLook), low = tier === "low", full = tier === "full", seg = low ? 4 : full ? 7 : 6, ts = low ? 4 : full ? 6 : 5;
  // the body: the rump and the barrel along the spine (pelvis → chest), a cream belly beneath, a darker line down the back
  M.bone("pelvis").color(C.fur).ellipsoid({ at: [.02, 0, .005], radius: [.12, .105, .105], rings: low ? 3 : 5, seg: seg + 2, minSeg: 5 });
  M.color(C.fur).lathe({ at: [0, 0, 0], F: [1, 0, 0], rings: [[.04, .1], [B0.spine * .5, .102], [B0.spine * .9, .09]], seg: seg + 3, caps: false, us: .95 });
  M.color(C.belly).ellipsoid({ at: [B0.spine * .5, 0, -.058], radius: [B0.spine * .44, .072, .05], rings: low ? 2 : 3, seg: seg + 1, minSeg: 4 });
  // the chest: shoulders and the neck up to the head
  M.bone("chest").color(C.fur).ellipsoid({ at: [0, 0, 0], radius: [.09, .108, .092], rings: low ? 2 : 4, seg: seg + 2, minSeg: 5 });
  if (!low) M.color(C.belly).ellipsoid({ at: [.04, 0, -.04], radius: [.05, .07, .05], rings: 3, seg });
  M.color(C.fur).lathe({ at: [0, 0, 0], F: [1, 0, 0], rings: [[0, .065], [B0.neck, .055], [B0.neck + .01, 0]], seg });
  // the head (+f toward the snout): a round skull, the pale face, the black mask tapering down the snout, big amber eyes, round ears
  M.bone("head").color(C.fur).ellipsoid({ at: [-.01, 0, .005], radius: [.075, .07, .066], rings: low ? 3 : full ? 6 : 5, seg: seg + (low ? 2 : 3) });
  M.color(C.belly).ellipsoid({ at: [.03, 0, -.006], radius: [.05, .062, .05], rings: low ? 2 : 4, seg: seg + 1 });
  M.color(C.mask).lathe({ at: [.025, 0, -.005], F: [1, 0, -.12], rings: low ? [[0, .032], [B0.snout * .8, .016], [B0.snout + .004, 0]] : [[0, .032], [.045, .028], [B0.snout * .8, .016], [B0.snout, .008], [B0.snout + .004, 0]], seg: seg + 1, rs: 1.1, us: .85, minSeg: 4 });
  M.color(C.nose).ellipsoid({ at: [B0.snout - .002, 0, -.012], radius: [.012, .014, .01], rings: 2, seg: 5 });
  for (const s of [-1, 1]) {
    if (!low) M.color(C.mask).ellipsoid({ at: [.045, s * .035, .018], radius: [.02, .03, .03], rings: 3, seg: full ? 8 : 6 }); // the dark ring round each eye
    M.color(C.eye, E_EYE).ellipsoid({ at: [.056, s * .036, .02], radius: [.014, .024, .024], rings: low ? 2 : 3, seg: low ? 4 : full ? 8 : 6, minSeg: 4 });
    if (!low) { M.color(0x0b0806).ellipsoid({ at: [.068, s * .036, .02], radius: [.006, .011, .013], rings: 2, seg: 5 }); M.color(0xffffff).ellipsoid({ at: [.07, s * .03, .03], radius: [.003, .004, .004], rings: 2, seg: 4 }); }
    const ex = -B0.earBack, ey = s * B0.earOut, ez = B0.earUp; // the ear (as the rig sets its tip), a pale rim round a dark middle
    M.color(C.belly).ellipsoid({ at: [ex, ey, ez - .01], radius: [.012, .036, .036], rings: low ? 2 : 3, seg: low ? 4 : 7, minSeg: 4 }); if (!low) M.color(C.dark).ellipsoid({ at: [ex + .008, ey * .97, ez - .012], radius: [.006, .022, .024], rings: 2, seg: 6 }); }
  // the jaw (hinged at the head, +f toward the snout): its chin and lower lip, dark
  M.bone("jaw").color(C.mask).lathe({ at: [.03, 0, -.035], F: [1, 0, -.05], rings: [[0, .022], [B0.snout * .55, .014], [B0.snout * .7, 0]], seg: low ? 5 : 7, rs: 1.2, us: .6 });
  // arms and legs (fur, paler toward the hand, dark hands and feet)
  const arm = (u, f, h, Cc) => { limbLathe(M, u, B0.upper, .036, .03, Cc.fur, seg); limbLathe(M, f, B0.fore, .03, .024, Cc.light, seg); if (h) M.bone(h).color(Cc.dark).ellipsoid({ at: [.015, 0, 0], radius: [.03, .022, .014], rings: 3, seg: low ? 5 : 7 }); };
  arm("upperL", "foreL", "handL", C); arm("upperR", "foreR", "handR", C);
  const leg = (t, s, f, Cc) => { M.bone(t).color(Cc.fur).lathe({ at: [0, 0, 0], F: [1, 0, 0], rings: [[-.035, 0], [-.02, .06], [B0.thigh * .4, .062], [B0.thigh, .035], [B0.thigh + .018, 0]], seg: seg + 1, minSeg: 5 }); limbLathe(M, s, B0.shin, .034, .024, Cc.light, seg); if (f) M.bone(f).color(Cc.dark).lathe({ at: [0, 0, 0], F: [1, 0, 0], rings: [[-.012, 0], [0, .02], [B0.foot, .014], [B0.foot + .01, 0]], seg: low ? 5 : 6, rs: 1.4, us: .6 }); };
  leg("thighL", "shinL", "footL", C); leg("thighR", "shinR", "footR", C);
  // the borrowed pair (its owner's coat, a pale seam at the join; hands and feet at the ends of the forearm and shin)
  for (const [u, f] of [["upperL2", "foreL2"], ["upperR2", "foreR2"]]) { limbLathe(M, u, B0.upper, .03, .026, X.fur, seg); M.color(C.belly).lathe({ at: [0, 0, 0], F: [1, 0, 0], rings: [[-.004, .036], [.008, .036]], seg, caps: false }); limbLathe(M, f, B0.fore, .026, .021, X.light, seg, .024, X.dark); }
  for (const [t, s] of [["thighL2", "shinL2"], ["thighR2", "shinR2"]]) { M.bone(t).color(X.fur).lathe({ at: [0, 0, 0], F: [1, 0, 0], rings: [[-.025, 0], [-.015, .04], [B0.thigh * .4, .045], [B0.thigh, .028], [B0.thigh + .012, 0]], seg, minSeg: 5 }); M.color(C.belly).lathe({ at: [0, 0, 0], F: [1, 0, 0], rings: [[-.004, .05], [.008, .05]], seg, caps: false }); limbLathe(M, s, B0.shin, .028, .02, X.light, seg, .022, X.dark); }
  // the tail: seven links, two bands each, black and white, thinning to a dark tip
  const TL = B0.tail.seg, n = B0.tail.n;
  for (let i = 0; i < n; i++) { const r0 = .03 - .012 * i / n, r1 = .03 - .012 * (i + 1) / n, mid = TL / 2;
    M.bone("tail" + i).color(i % 2 ? C.ringD : C.ringL).lathe({ at: [0, 0, 0], F: [1, 0, 0], rings: [[-r0 * .25, r0], [mid, (r0 + r1) / 2]], seg: ts, caps: i === 0, minSeg: 4 });
    M.color(i % 2 ? C.ringL : C.ringD).lathe({ at: [0, 0, 0], F: [1, 0, 0], rings: i === n - 1 ? [[mid, (r0 + r1) / 2], [TL, r1], [TL + r1, 0]] : [[mid, (r0 + r1) / 2], [TL + r1 * .25, r1]], seg: ts, caps: false, minSeg: 4 }); }
  // the held things: a cluster of berries, a snowball
  M.bone("heldFruit"); for (let i = 0; i < (low ? 2 : 3); i++) M.color(i % 2 ? 0x6a1d96 : 0xb0183a).ellipsoid({ at: [Math.cos(i * 2.1) * .02, Math.sin(i * 2.1) * .02, (i % 2) * .015], radius: [.018, .018, .018], rings: 2, seg: low ? 4 : 6, minSeg: 4 });
  M.color(0x3c7a2a).box({ at: [0, 0, .03], size: [.004, .004, .012] });
  M.bone("heldSnow").color(0xf4f8fb).ellipsoid({ at: [0, 0, 0], radius: [.035, .035, .035], rings: low ? 2 : 4, seg: low ? 4 : 7, minSeg: 4 });
  return M.done();
}
export function lemurMesh(tier = "full", look = 0, extraLook = look) { const key = `${look}:${extraLook}:${tier}`; let m = MESHES.get(key); if (!m) { m = buildBody(look, extraLook, tier); MESHES.set(key, m); if (MESHES.size > 48) MESHES.delete(MESHES.keys().next().value); } return m; }
export const lemurLook = (e) => Number.isInteger(e?.lemurLook) && LEMUR_LOOKS[e.lemurLook] ? e.lemurLook : 0;
export const lemurExtraLook = (e) => { const b = e?.lemurBorrowed; return b && Number.isInteger(b.look) && LEMUR_LOOKS[b.look] ? b.look : lemurLook(e); };

// ---------------------------------------------------------------- a frame
export function createLemurTrack() {
  return { pose: createPose(LEMUR_SKELETON), at: NaN, yaw: NaN, deathAt: null, walk: 0, joints: new Float64Array(LEM_JOINTS * 3), world: new Float64Array(LEM_JOINTS * 3), show: new Uint8Array(4),
    frame: { kind: "lemur", tier: "full", mesh: null, skin: null, boneCount: LEMUR_SKELETON.count, alpha: 1, hit: 0, emitK: new Float32Array(4), emitA: new Float32Array(4), x: 0, y: 0, z: 0, yaw: 0, scale: 1, shadow: 1, air: 0, phase: "", contact: 0, cloud: false } };
}
const AX = new Float64Array(9);
function lay(P, i, x, y, z, s) { setWorldAxes(P, i, AX[0], AX[1], AX[2], AX[3], AX[4], AX[5], AX[6], AX[7], AX[8]); P.scl[i] = s; const b = P.skeleton.bind; P.off[i * 3] = x - b[i * 3]; P.off[i * 3 + 1] = y - b[i * 3 + 1]; P.off[i * 3 + 2] = z - b[i * 3 + 2]; resolveBone(P, i); }
function aimAxes(dx, dy, dz, hx, hy, hz) { let m = Math.hypot(dx, dy, dz) || 1; const fx = dx / m, fy = dy / m, fz = dz / m; let d = hx * fx + hy * fy + hz * fz, ux = hx - d * fx, uy = hy - d * fy, uz = hz - d * fz; m = Math.hypot(ux, uy, uz);
  if (m < 1e-5) { const ax = Math.abs(fz) < .9 ? [0, 0, 1] : [1, 0, 0]; d = ax[0] * fx + ax[1] * fy + ax[2] * fz; ux = ax[0] - d * fx; uy = ax[1] - d * fy; uz = ax[2] - d * fz; m = Math.hypot(ux, uy, uz); }
  ux /= m; uy /= m; uz /= m; AX[0] = fx; AX[1] = fy; AX[2] = fz; AX[6] = ux; AX[7] = uy; AX[8] = uz; AX[3] = uy * fz - uz * fy; AX[4] = uz * fx - ux * fz; AX[5] = ux * fy - uy * fx; return AX; }
const easeTo = (dt, reduce, cur, to, rate) => reduce || !(dt > 0) ? to : cur + (to - cur) * Math.min(1, dt * rate);
const HIDE = 1e-3;
export function sampleLemur(tr, e, env) {
  const now = env.now, reduce = !!env.reduce, dead = !!env.dead; let S = Math.max(.25, Math.min(4, Number(env.scale) || 1));
  if (e.lemurPose === "burstWind" && !dead) { const k = clamp01(Number(e.lemurK) || 0); S *= (1 + RG.swell * k) * (1 + (reduce ? 0 : Math.sin(now / 1000 * (18 + 14 * k)) * RG.wobble * k)); } // the Puppet Burst wind-up: it puffs up (wobbling, unless reduced)
  const dt = Number.isFinite(tr.at) ? Math.min(.1, Math.max(0, (now - tr.at) / 1000)) : 0; tr.at = now;
  if (dead && tr.deathAt == null) tr.deathAt = now; if (!dead) tr.deathAt = null; const death = tr.deathAt == null ? 0 : (now - tr.deathAt) / RG.deathMs; if (death >= 1) return null;
  const h = lemurHeading(e), aim = Math.atan2(h.y, h.x); if (!Number.isFinite(tr.yaw)) tr.yaw = aim; if (!dead) tr.yaw += Math.atan2(Math.sin(aim - tr.yaw), Math.cos(aim - tr.yaw)) * Math.min(1, reduce ? 1 : dt * RG.turn);
  const yaw = tr.yaw, cf = Math.cos(yaw), sf = Math.sin(yaw), t = reduce ? 0 : now / 1000;
  const walking = (e.lemurFx?.moving || 0) > .002 && !reduce ? 1 : 0; tr.walk = easeTo(dt, reduce, tr.walk, walking, 9);
  lemurFlyLocal(e, { x: cf, y: sf }, S);
  lemurPieceScale(e.lemurApart ? Math.max(.4, Number(e.scale) || 1) / S : 1); const J = lemurJoints(e, t, tr.walk, Math.min(1, death * 1.5), tr.joints); lemurPieceScale(1); const W = tr.world, P = tr.pose, F = tr.frame;
  for (let i = 0; i < LEM_JOINTS; i++) { const f = J[i * 3] * S, r = J[i * 3 + 1] * S, u = J[i * 3 + 2] * S; W[i * 3] = env.x + cf * f - sf * r; W[i * 3 + 1] = env.y + sf * f + cf * r; W[i * 3 + 2] = env.z + u; }
  resetPose(P);
  const show = lemurShows(e, tr.show), fly = e.lemurFlyLocal?.on ? e.lemurFlyLocal.part : null;
  // up, from the pelvis to the chest (the body's own), the body's axes for bones without an aim
  for (let n = 0; n < BONE_DEF.length; n++) { const name = BONE_DEF[n][0], j = BONE_DEF[n][1], to = BONE_DEF[n][2], i = BI[name], o = j * 3, g = BONE_GROUP[n];
    let s = (g === 1 ? show[0] || fly === "arms" : g === 2 ? show[1] || fly === "legs" : g === 3 ? show[2] : g === 4 ? show[3] : 1) ? S : HIDE;
    if (to >= 0) { const q = to * 3; aimAxes(W[q] - W[o], W[q + 1] - W[o + 1], W[q + 2] - W[o + 2], 0, 0, 1); }
    else if (to === -2) { const pj = j - 1, q = pj * 3; aimAxes(W[o] - W[q], W[o + 1] - W[q + 1], W[o + 2] - W[q + 2], 0, 0, 1); } // a hand along its forearm
    else { aimAxes(cf, sf, 0, 0, 0, 1); }
    if (name === "jaw") { const jaw = clamp01(Number(e.lemurPose === "chatter" ? .5 + .5 * Math.sin(t * 14) : e.lemurPose === "spray" || e.lemurPose === "gulp" ? 1 : 0)), c = Math.cos(jaw * .5), sn = Math.sin(jaw * .5); // the jaw drops about the head's right axis
      const fx = AX[0] * c - AX[6] * sn, fy = AX[1] * c - AX[7] * sn, fz = AX[2] * c - AX[8] * sn; aimAxes(fx, fy, fz, AX[6], AX[7], AX[8]); }
    if (name === "heldFruit") s = e.lemurAmmo === "fruit" ? S : HIDE;
    if (name === "heldSnow") s = e.lemurPose === "snowPack" || e.lemurPose === "throw" && e.lemurSnow ? S : HIDE;
    lay(P, i, W[o], W[o + 1], W[o + 2], s); }
  writeSkin(P);
  F.emitK[0] = dead ? 0 : .35; F.emitK[1] = 0; F.emitK[2] = 0; F.emitK[3] = 0; F.emitA.fill(1);
  F.kind = e.kind; F.tier = env.tier || "full"; F.mesh = lemurMesh(F.tier, lemurLook(e), lemurExtraLook(e)); F.skin = P.skin;
  F.alpha = (e.fleeFade != null ? clamp01(e.fleeFade) : 1) * (dead ? 1 - clamp01((death - .6) / .4) : 1); F.hit = clamp01(Number(e.hitFlash) || 0) * .8;
  F.x = env.x; F.y = env.y; F.z = env.z; F.yaw = yaw; F.scale = S; F.shadow = 1; F.air = Math.max(0, Number(e.lemurAir) || 0) * S; F.phase = e.lemurPose || "rest"; F.contact = 0; F.cloud = false;
  return F;
}
// For the tests: a track's world joints (the rig's joints laid into the world this frame).
export const lemurTrackJoints = (tr) => tr.world;
