// The Watcher's Swordsman in Close View (Tim, 2026-12-31: "in Close View the model looks like a two dimensional rendering of the character
// just enlarged... we need that actual three dimensional rendering... the triple-A feel"). A skinned body on the shared beast rig
// (close-view-beast-rig.ts): pelvis, spine, chest, neck and a head with its one eye (a socket, the white, a violet iris that glows, the
// pupil), a brow, the long beard and hair; long arms and legs lofted as one hide across the joints; the linen wrap, its rope and the two
// falls; feet bound in linen; the crude iron cleaver; the great energy blade round it; the off hand's energy blade; the light in the open
// palm; the ward it stands in while it changes. Its skin by half: red, then the grey-violet (watcher-sword-render.ts SWORD_SKINS), and the
// after-images as violet copies of the same body, upright, translucent (`ghost`). No mouth (Tim, 2026-12-31): the beard covers it; the
// beard sways and settles on its turns, its cuts and its kicks (one small spring, `beard`).
//
// The motion is the Standard View figure's own (watcher-sword-render.ts swordJoints: the same pose from the fight, the spins with the hips
// leading, the corkscrew, all fours, the knee and the roundhouse, the hover and the leap): every bone is set at its joint and aimed at the
// next, so both views show one animation. Nothing here changes timing, damage, reach or targeting. Bounded: one mesh per skin and tier,
// built once; at most `ghosts` after-image bodies; nothing allocated a frame.
import { defineSkeleton, createPose, resetPose, setEuler, resolveBone, aimWorld, setWorldAxes, writeSkin, meshBuilder, TIER_DETAIL } from "./close-view-beast-rig.js?v=r1576-4ffd8866bdf4";
import { swordJoints, swordPoseNow, SWORD_SKINS, swordCvSeen } from "./watcher-sword-render.js?v=r1576-4ffd8866bdf4";

export const SWORDSMAN_CV = Object.freeze({
  // Off (Tim, 2026-12-31: "he's the same in standard and close view... you can't fully comprehend him"): Close View shows the Swordsman
  // as his 2D figure on his card, as Standard View does (watcher-sword-render.ts drawSwordsman). This body stays, switched off here, so it
  // can come back by turning this on.
  on: false,
  ghosts: 4, // after-image bodies drawn at once (the fight's own pool is the cap: watcher-sword.ts caps.ghosts)
  ghostAlpha: .5, // an after-image's strength at its fullest
  turnRate: 10, lift: Object.freeze({ hover: .5, leap: 1.25 }), // as the Standard View figure (its LIFT table)
  corkPitch: 1.38, pivot: 1.1, // the dive laid along its flight (radians forward) about this height
  // the beard's spring: how far it swings back against a turn (per radian a second) and a cut or kick, how stiff, how damped, its reach
  beard: Object.freeze({ turn: .05, cut: .35, stiff: 38, damp: 7, max: .7 }),
  energy: Object.freeze({ core: 0xe8dcff, eye: 0xb48cff, ward: 0xc9b4ff }),
  iron: Object.freeze({ blade: 0x55575d, edge: 0xb9bcc2, wrap: 0xbfae8a }),
  limb: 1.22, lighten: .18, // its hide a little lighter than the drawing's (the scene's light takes some away)
});

// ------------------------------------------------------------------------------------------------ the skeleton (its bind, in its own units: watcher-sword-render.ts RIG)
const BIND = Object.freeze({
  root: [0, 0, 0], pelvis: [0, 0, 1.18], thighL: [0, -.12, 1.16], shinL: [0, -.13, .6], footL: [0, -.15, .05], thighR: [0, .12, 1.16], shinR: [0, .13, .6], footR: [0, .15, .05],
  clothF: [.11, 0, 1.14], clothB: [-.11, 0, 1.14], spine: [0, 0, 1.5], chest: [0, 0, 1.96], neck: [0, 0, 2.1], head: [0, 0, 2.29], beard: [.12, 0, 2.2], hair: [-.1, 0, 2.36],
  armL: [0, -.25, 1.96], foreL: [0, -.27, 1.56], handL: [0, -.28, 1.19], offBlade: [0, -.28, 1.19], palm: [0, -.28, 1.12],
  armR: [0, .25, 1.96], foreR: [0, .27, 1.56], handR: [0, .28, 1.19], blade: [0, .28, 1.19], ward: [0, 0, 0],
});
const PARENT = Object.freeze({ pelvis: 'root', thighL: 'pelvis', shinL: 'thighL', footL: 'shinL', thighR: 'pelvis', shinR: 'thighR', footR: 'shinR', clothF: 'pelvis', clothB: 'pelvis', spine: 'pelvis', chest: 'spine', neck: 'chest', head: 'neck', beard: 'head', hair: 'head',
  armL: 'chest', foreL: 'armL', handL: 'foreL', offBlade: 'handL', palm: 'handL', armR: 'chest', foreR: 'armR', handR: 'foreR', blade: 'handR', ward: 'root' });
export const SWORDSMAN_SKELETON = defineSkeleton(Object.keys(BIND).map((name) => { const p = PARENT[name] || null, a = BIND[name], b = p ? BIND[p] : [0, 0, 0]; return { name, parent: p, at: [a[0] - b[0], a[1] - b[1], a[2] - b[2]] }; }));
const BI = SWORDSMAN_SKELETON.index;

// ------------------------------------------------------------------------------------------------ the body
const hex = (h) => parseInt(String(h).slice(1), 16);
function mixHex(a, b, t) { const c = (s) => Math.round(((a >> s) & 255) + ((((b >> s) & 255) - ((a >> s) & 255)) * t)); return (c(16) << 16) | (c(8) << 8) | c(0); }
const MESHES = new Map();
// Its limbs a little fuller than the drawing's lines (`limb`): a gaunt body still reads as a body at Close View's range.
const limb = (S) => S.map((q) => ({ ...q, rx: q.rx * SWORDSMAN_CV.limb }));
// `variant`: "red", "violet" or "ghost"; `tier`: full, balanced, low. Built once each.
export function swordsmanMesh(tier = 'full', foe = null, variant = null) {
  const v = variant || (foe?.watcherFight?.sw?.half ? 'violet' : 'red'), key = `${v}:${tier}`; let m = MESHES.get(key);
  if (!m) { m = buildMesh(v, tier); MESHES.set(key, m); } return m;
}
function buildMesh(variant, tier) {
  const d = TIER_DETAIL[tier] ?? 1, B = meshBuilder(SWORDSMAN_SKELETON, d), K = SWORD_SKINS[variant] || SWORD_SKINS.red, C = SWORDSMAN_CV, ghost = variant === 'ghost';
  const up = (h) => mixHex(hex(h), 0xffffff, SWORDSMAN_CV.lighten), skin = up(K.skin), lit = up(K.lit), shade = up(K.shade), deep = hex(K.deep), hair = hex(K.hair), hairDark = hex(K.hairDark), cloth = hex(K.cloth), clothDark = hex(K.clothDark), rope = hex(K.rust);
  const seg = tier === 'full' ? 14 : tier === 'balanced' ? 11 : 8;
  // a hide that turns from lit (its front and the light's side) to shaded (its back): its own volume, under the scene's light
  const hide = (i, k) => mixHex(shade, mixHex(skin, lit, .35), .5 + .5 * Math.cos((k / seg) * Math.PI * 2 + 1.2));
  // ---- the trunk: hips, a narrow old man's waist, the ribcage and its breadth across the shoulders
  B.loft({ up: [1, 0, 0], seg, tone: hide, sections: [
    { at: [0, 0, 1.0], rx: .1, rz: .085, bones: ['pelvis'] }, { at: [0, 0, 1.13], rx: .15, rz: .11, bones: ['pelvis'] }, { at: [0, 0, 1.3], rx: .125, rz: .092, bones: ['pelvis', 'spine', .5] },
    { at: [0, 0, 1.46], rx: .112, rz: .084, bones: ['spine'] }, { at: [0, 0, 1.62], rx: .145, rz: .1, bones: ['spine', 'chest', .45] }, { at: [0, 0, 1.78], rx: .19, rz: .118, bones: ['spine', 'chest', .85] },
    { at: [0, 0, 1.9], rx: .235, rz: .122, bones: ['chest'] }, { at: [0, 0, 1.99], rx: .21, rz: .105, bones: ['chest'] }, { at: [0, 0, 2.05], rx: .1, rz: .07, bones: ['chest', 'neck', .5] }, { at: [0, 0, 2.07], rx: 0, bones: ['neck'] }] });
  // its ribs and the line down its belly, a shade darker, standing proud of the hide
  if (tier !== 'low') { B.bone('chest').color(shade); for (let r = 0; r < 3; r++) for (const sd of [-1, 1]) B.box({ at: [.115 - r * .004, sd * (.07 + r * .006), -.24 - r * .07], size: [.008, .05 - r * .006, .007], bevel: 0 });
    B.bone('spine').color(shade).box({ at: [.088, 0, .02], size: [.006, .006, .12], bevel: 0 }); }
  // ---- the neck and the head: tall, a bald dome, the jaw narrowing; its one eye where a face's two would be, under a heavy brow
  B.loft({ up: [1, 0, 0], seg: Math.max(6, seg - 4), tone: hide, sections: [{ at: [0, 0, 2.0], rx: .066, rz: .06, bones: ['neck'] }, { at: [.01, 0, 2.2], rx: .056, rz: .052, bones: ['neck', 'head', .7] }] });
  B.bone('head').color(skin).ellipsoid({ at: [.005, 0, .07], radius: [.17, .114, .128], rings: 7, seg: 12, F: [0, 0, 1], U: [1, 0, 0] });
  B.bone('head').color(shade).ellipsoid({ at: [.035, 0, -.07], radius: [.085, .088, .1], rings: 5, seg: 10 }); // the jaw, hollow under the cheekbones
  B.bone('head').color(lit).ellipsoid({ at: [-.01, 0, .17], radius: [.08, .085, .05], rings: 4, seg: 10 }); // the light on its crown
  B.bone('head').color(deep).ellipsoid({ at: [.098, 0, .06], radius: [.035, .074, .054], rings: 4, seg: 10 }); // the socket, deep
  B.bone('head').color(ghost ? 0xf4f0ff : 0xf1eee6).ellipsoid({ at: [.112, 0, .06], radius: [.026, .062, .04], rings: 4, seg: 10 }); // the eye's white
  B.bone('head').color(C.energy.eye, 3).ellipsoid({ at: [.133, 0, .06], radius: [.01, .03, .03], rings: 3, seg: 8 }); // its iris, glowing violet
  B.bone('head').color(0x0b0614).ellipsoid({ at: [.142, 0, .06], radius: [.006, .012, .024], rings: 3, seg: 6 }); // the pupil, a slit
  B.bone('head').color(deep).box({ at: [.118, 0, .112], size: [.025, .082, .016], bevel: .3 }); // the brow
  // the beard, long and grey from the jaw (its own bone: it sways), and the hair to its shoulders behind
  B.loft({ up: [1, 0, 0], seg: Math.max(5, seg - 6), tone: (i) => i > 1 ? hair : mixHex(hair, hairDark, .3), sections: [
    { at: [.12, 0, 2.21], rx: .066, rz: .032, bones: ['beard'] }, { at: [.14, 0, 2.06], rx: .055, rz: .028, bones: ['beard'] }, { at: [.155, 0, 1.9], rx: .036, rz: .021, bones: ['beard'] }, { at: [.162, 0, 1.76], rx: 0, bones: ['beard'] }] });
  for (let k = 0; k < 5; k++) { const r = (k - 2) * .045, back = -.035 * Math.abs(k - 2); B.bone('hair').color(k % 2 ? hairDark : hair).slab({ at: [back, r, 0], points: [[.01, .03], [-.04, .02], [-.07, -.3 + Math.abs(k - 2) * .03], [-.03, -.33 + Math.abs(k - 2) * .03]], thick: .02 }); } // thin locks round the back of its head
  for (const s of [-1, 1]) { const T = s > 0 ? 'R' : 'L';
  // ---- the arms: long, sinew over bone, one hide from shoulder to wrist; the hands
    B.loft({ up: [1, 0, 0], seg: Math.max(6, seg - 4), tone: hide, sections: limb([
      { at: [0, .25 * s, 1.99], rx: .076, bones: [`arm${T}`] }, { at: [0, .26 * s, 1.86], rx: .072, bones: [`arm${T}`] }, { at: [0, .265 * s, 1.7], rx: .06, bones: [`arm${T}`] },
      { at: [0, .27 * s, 1.56], rx: .05, bones: [`arm${T}`, `fore${T}`, .5] }, { at: [0, .275 * s, 1.44], rx: .053, bones: [`fore${T}`] }, { at: [0, .28 * s, 1.28], rx: .04, bones: [`fore${T}`] }, { at: [0, .28 * s, 1.2], rx: .034, bones: [`fore${T}`, `hand${T}`, .6] }]) });
    B.bone(`hand${T}`).color(skin).ellipsoid({ at: [0, 0, -.06], radius: [.068, .036, .045], rings: 4, seg: 8, F: [0, 0, 1], U: [1, 0, 0] });
  // ---- the legs: long thighs, knotted knees, the calves; feet bound in linen
    B.loft({ up: [1, 0, 0], seg: Math.max(6, seg - 3), tone: hide, sections: limb([
      { at: [0, .12 * s, 1.16], rx: .1, bones: [`thigh${T}`] }, { at: [0, .125 * s, 1.0], rx: .094, bones: [`thigh${T}`] }, { at: [0, .128 * s, .8], rx: .074, bones: [`thigh${T}`] },
      { at: [0, .13 * s, .6], rx: .058, bones: [`thigh${T}`, `shin${T}`, .5] }, { at: [.01, .135 * s, .46], rx: .063, bones: [`shin${T}`] }, { at: [0, .14 * s, .26], rx: .045, bones: [`shin${T}`] }, { at: [0, .15 * s, .08], rx: .036, bones: [`shin${T}`, `foot${T}`, .6] }]) });
    B.bone(`foot${T}`).color(cloth).box({ at: [.07, 0, -.015], size: [.11, .046, .038], bevel: .35, taper: .2 });
    B.bone(`foot${T}`).color(clothDark).box({ at: [0, 0, .03], size: [.05, .05, .03], bevel: .3 }); }
  // ---- the wrap, its rope and its two falls
  B.bone('pelvis').color(cloth).box({ at: [0, 0, -.04], size: [.122, .172, .07], bevel: .35 });
  B.bone('pelvis').color(rope).box({ at: [0, 0, .025], size: [.128, .178, .013], bevel: .2 });
  B.bone('clothF').color(cloth).box({ at: [0, 0, -.22], size: [.014, .1, .22], bevel: .2, taper: -.15 });
  B.bone('clothB').color(clothDark).box({ at: [0, 0, -.18], size: [.014, .12, .18], bevel: .2, taper: -.1 });
  // ---- the cleaver along the blade bone's +f from the fist: its wrapped grip, the rough iron, its nicked edge
  { const I = C.iron; B.bone('blade').color(ghost ? cloth : I.wrap).box({ at: [-.02, 0, 0], size: [.075, .024, .024], bevel: .2 });
    B.bone('blade').color(ghost ? lit : I.blade).slab({ at: [0, 0, 0], points: [[.06, -.055], [.85, -.06], [1.4, -.09], [1.55, -.04], [1.52, .1], [1.2, .07], [1.12, .03], [1.04, .075], [.65, .07], [.58, .03], [.52, .07], [.06, .055]], thick: .022 });
    B.bone('blade').color(ghost ? 0xffffff : I.edge).box({ at: [.85, 0, -.062], size: [.72, .013, .006], bevel: 0 }); }
  // ---- the great energy blade round the iron (channel 1), the off hand's blade and the light in its palm (channel 2): drawn only while they burn
  B.bone('blade').color(C.energy.core, 1).slab({ at: [0, 0, 0], points: [[.08, -.15], [2.6, -.12], [3.72, -.05], [3.88, 0], [3.72, .06], [2.6, .14], [.08, .17]], thick: .06 });
  B.bone('offBlade').color(C.energy.core, 2).slab({ at: [0, 0, 0], points: [[.04, -.05], [1.15, -.035], [1.32, 0], [1.15, .035], [.04, .05]], thick: .035 });
  B.bone('palm').color(C.energy.core, 2).ellipsoid({ at: [0, 0, 0], radius: [.09, .09, .09], rings: 4, seg: 8 }); // (scaled up from nothing while it gathers)
  // ---- the ward it stands in while it changes (channel 4): ribs of light round it
  for (let q = 0; q < 6; q++) { const a = q * Math.PI / 3; B.bone('ward').color(C.energy.ward, 4).box({ at: [Math.cos(a) * .72, Math.sin(a) * .72, 1.3], size: [.012, .012, 1.25], bevel: 0 }); }
  return B.done();
}

// ------------------------------------------------------------------------------------------------ the pose
function makeFrame() { return { kind: 'listener', tier: 'full', mesh: null, skin: null, boneCount: SWORDSMAN_SKELETON.count, alpha: 1, hit: 0, emitK: new Float32Array(4), emitA: new Float32Array(4), x: 0, y: 0, z: 0, yaw: 0, scale: 1, shadow: 1, air: 0, feet: new Float64Array(4), phase: '', contact: 0, cloud: false, glass: 0 }; }
export function createSwordsmanTrack() {
  const extra = []; for (let i = 0; i < SWORDSMAN_CV.ghosts; i++) extra.push({ pose: createPose(SWORDSMAN_SKELETON), frame: makeFrame() });
  return { pose: createPose(SWORDSMAN_SKELETON), yaw: NaN, at: NaN, frame: makeFrame(), extra, nExtra: 0, beard: 0, beardV: 0, beardYaw: 0, beardYawV: 0, cutWas: 0 };
}
// Where a joint (the figure's own space: X across, Y up, Z front) lands in the world: the root at (x, y, z), turned to `yaw`, `S` its
// size; the corkscrew lays it along its flight (`pitch` about its own right, about `piv`).
const M = { x: 0, y: 0, z: 0, cf: 1, sf: 0, S: 1, cp: 1, sp: 0, piv: 1.1, beard: 0, beardYaw: 0 };
const W1 = new Float64Array(3), W2 = new Float64Array(3), W3 = new Float64Array(3);
function world(p, o) { const f0 = p.Z, r = p.X, u0 = p.Y - M.piv, f = f0 * M.cp + u0 * M.sp, u = M.piv + u0 * M.cp - f0 * M.sp; o[0] = M.x + (M.cf * f - M.sf * r) * M.S; o[1] = M.y + (M.sf * f + M.cf * r) * M.S; o[2] = M.z + u * M.S; return o; }
function dir(a, b, o) { world(a, W2); world(b, W3); o[0] = W3[0] - W2[0]; o[1] = W3[1] - W2[1]; o[2] = W3[2] - W2[2]; const l = Math.sqrt(o[0] * o[0] + o[1] * o[1] + o[2] * o[2]) || 1; o[0] /= l; o[1] /= l; o[2] /= l; return o; }
// Bone i (its parent resolved) placed at world point `w`: its local offset set so it lands there.
function place(pose, i, w) {
  const sk = pose.skeleton, p = sk.parent[i], W = pose.wr, P = pose.wp, q = p * 9, dx = w[0] - P[p * 3], dy = w[1] - P[p * 3 + 1], dz = w[2] - P[p * 3 + 2], s2 = W[q] * W[q] + W[q + 1] * W[q + 1] + W[q + 2] * W[q + 2] || 1;
  for (let k = 0; k < 3; k++) pose.off[i * 3 + k] = (W[q + k * 3] * dx + W[q + k * 3 + 1] * dy + W[q + k * 3 + 2] * dz) / s2 - sk.bind[i * 3 + k];
}
const A1 = new Float64Array(3), A2 = new Float64Array(3), A3 = new Float64Array(3), FWD = new Float64Array(3);
// A trunk bone's axes: up along `u`, its right toward `rr` (made square to it), its front their cross.
function trunkAxes(pose, i, u, rr) {
  const d = rr[0] * u[0] + rr[1] * u[1] + rr[2] * u[2]; let rx = rr[0] - d * u[0], ry = rr[1] - d * u[1], rz = rr[2] - d * u[2]; const l = Math.sqrt(rx * rx + ry * ry + rz * rz) || 1; rx /= l; ry /= l; rz /= l;
  const fx = ry * u[2] - rz * u[1], fy = rz * u[0] - rx * u[2], fz = rx * u[1] - ry * u[0]; setWorldAxes(pose, i, fx, fy, fz, rx, ry, rz, u[0], u[1], u[2]);
}
const FALLS = Object.freeze([Object.freeze([BI.clothF, 'cloF', 1]), Object.freeze([BI.clothB, 'cloB', -1])]);
function leg(pose, hip, knee, foot, toe, ti, si, fi) {
  world(hip, W1); place(pose, ti, W1); dir(hip, knee, A3); aimWorld(pose, ti, -3, A3[0], A3[1], A3[2], FWD[0], FWD[1], FWD[2]); resolveBone(pose, ti);
  world(knee, W1); place(pose, si, W1); dir(knee, foot, A3); aimWorld(pose, si, -3, A3[0], A3[1], A3[2], FWD[0], FWD[1], FWD[2]); resolveBone(pose, si);
  world(foot, W1); place(pose, fi, W1); dir(foot, toe, A3); aimWorld(pose, fi, 0, A3[0], A3[1], A3[2], 0, 0, 1); resolveBone(pose, fi);
}
function arm(pose, sh, el, hand, ai, fi, hi) {
  world(sh, W1); place(pose, ai, W1); dir(sh, el, A3); aimWorld(pose, ai, -3, A3[0], A3[1], A3[2], -FWD[0], -FWD[1], -FWD[2]); resolveBone(pose, ai);
  world(el, W1); place(pose, fi, W1); dir(el, hand, A3); aimWorld(pose, fi, -3, A3[0], A3[1], A3[2], -FWD[0], -FWD[1], -FWD[2]); resolveBone(pose, fi);
  world(hand, W1); place(pose, hi, W1); aimWorld(pose, hi, -3, A3[0], A3[1], A3[2], FWD[0], FWD[1], FWD[2]); resolveBone(pose, hi);
}
// The body posed from the fight's pose `P` at (x, y, z) facing `yaw`, `S` its size (M.beard, M.beardYaw: the beard's swing).
function poseBody(pose, P, t, reduce, rest, x, y, z, yaw, S) {
  const J = swordJoints(P, t, reduce, rest), Q = swordPoseNow(), L = SWORDSMAN_CV.lift, hov = Math.max(0, Number(P.hover) || 0), air = Math.max(0, Number(P.air) || 0);
  M.x = x; M.y = y; M.z = z + (hov * L.hover + air * L.leap) * S; M.cf = Math.cos(yaw); M.sf = Math.sin(yaw); M.S = S; M.piv = SWORDSMAN_CV.pivot;
  const pitch = Q.cork >= 0 ? SWORDSMAN_CV.corkPitch * Math.sin(Math.min(1, Q.cork * 4) * Math.PI / 2) * (Q.cork > .85 ? (1 - Q.cork) / .15 : 1) : 0; M.cp = Math.cos(pitch); M.sp = Math.sin(pitch);
  resetPose(pose); setEuler(pose, BI.root, yaw, 0, 0); pose.scl[BI.root] = S; resolveBone(pose, BI.root, x, y, M.z);
  FWD[0] = M.cf * M.cp; FWD[1] = M.sf * M.cp; FWD[2] = -M.sp; // the body's front, for the limbs' bend
  // the trunk: pelvis first, then the legs and the falls of the wrap, then spine, chest, neck, head
  dir(J.hipL, J.hipR, A2); dir(J.pel, J.chest, A1); world(J.pel, W1); place(pose, BI.pelvis, W1); trunkAxes(pose, BI.pelvis, A1, A2); resolveBone(pose, BI.pelvis);
  leg(pose, J.hipL, J.kneeL, J.footL, J.toeL, BI.thighL, BI.shinL, BI.footL); leg(pose, J.hipR, J.kneeR, J.footR, J.toeR, BI.thighR, BI.shinR, BI.footR);
  const sway = reduce ? 0 : Math.sin(t * 3.1) * .08, wind = (Number(P.swing) || 0) * .25 + (Q.spin >= 0 ? .4 * Math.sin(Math.PI * Q.spin) : 0) + (Number(P.kick) || 0) * .3;
  for (const [b, j, sg] of FALLS) { world(J[j], W1); place(pose, b, W1); aimWorld(pose, b, -3, -FWD[0] * sg * (wind + sway), -FWD[1] * sg * (wind + sway), -1, FWD[0], FWD[1], 0); resolveBone(pose, b); }
  world(J.pel, W2); world(J.chest, W3); W1[0] = W2[0] + (W3[0] - W2[0]) * .41; W1[1] = W2[1] + (W3[1] - W2[1]) * .41; W1[2] = W2[2] + (W3[2] - W2[2]) * .41; // the waist
  dir(J.shL, J.shR, A2); place(pose, BI.spine, W1); trunkAxes(pose, BI.spine, A1, A2); resolveBone(pose, BI.spine);
  dir(J.chest, J.neck, A1); world(J.chest, W1); place(pose, BI.chest, W1); trunkAxes(pose, BI.chest, A1, A2); resolveBone(pose, BI.chest);
  dir(J.neck, J.head, A1); world(J.neck, W1); place(pose, BI.neck, W1); trunkAxes(pose, BI.neck, A1, A2); resolveBone(pose, BI.neck);
  world(J.head, W1); place(pose, BI.head, W1); trunkAxes(pose, BI.head, A1, A2); resolveBone(pose, BI.head);
  setEuler(pose, BI.beard, M.beardYaw, -M.beard - sway * .3, 0); resolveBone(pose, BI.beard); setEuler(pose, BI.hair, -M.beardYaw * .6, M.beard * .8 + sway * .4, 0); resolveBone(pose, BI.hair);
  // the arms: the sword arm to its hand, the cleaver along the blade; the off arm, its energy blade or its open hand
  arm(pose, J.shR, J.elR, J.handR, BI.armR, BI.foreR, BI.handR); world(J.handR, W1); place(pose, BI.blade, W1); dir(J.handR, J.tip, A3); aimWorld(pose, BI.blade, 0, A3[0], A3[1], A3[2], 0, 0, 1); resolveBone(pose, BI.blade);
  arm(pose, J.shL, J.elL, J.handL, BI.armL, BI.foreL, BI.handL);
  world(J.handL, W1); place(pose, BI.offBlade, W1); if (Q.off > .02) dir(J.handL, J.offTip, A3); else dir(J.elL, J.handL, A3); aimWorld(pose, BI.offBlade, 0, A3[0], A3[1], A3[2], 0, 0, 1); resolveBone(pose, BI.offBlade);
  pose.scl[BI.palm] = Math.max(1e-3, Q.palm * (reduce ? 1 : 1 + .12 * Math.sin(t * 22))); resolveBone(pose, BI.palm);
  resolveBone(pose, BI.ward);
  return Q;
}
const GHOST_P = { blade: .6, lift: 0, lean: 0, swing: 0, spin: 0, crouch: 0, dir: 1, trail: 0, walk: 0, turn: -1, twist: 0, step: 0, roar: 0, hover: 0, great: 0, fours: 0, cork: -1, off: 0, offSwing: 0, air: 0, palm: 0, knee: 0, kick: 0 };
// One frame of the Swordsman's body (close-view.ts admitBeasts): its fight's own pose; its skin by half; the energy blades and the ward lit
// by what it is doing. `env`: x, y, z (its feet), scale, now (ms), reduce, tier, target (the Wayfarer), dead.
export function sampleSwordsman(tr, e, env) {
  if (env.dead) return null; const F = e.watcherFight, sw = F?.sw, P = sw?.pose || GHOST_P, now = env.now, reduce = !!env.reduce, t = reduce ? 0 : now / 1000, S = Math.max(.25, Number(env.scale) || 1), Bd = SWORDSMAN_CV.beard;
  const gap = Number.isFinite(tr.at) ? Math.min(.1, Math.max(0, (now - tr.at) / 1000)) : 0; tr.at = now;
  // facing: the Wayfarer; through a dash or a dive, the way it goes
  const tx = env.target ? env.target.x + .5 - env.x : 0, ty = env.target ? env.target.y + .82 - env.y : 1; let want = tx * tx + ty * ty > .36 || !Number.isFinite(tr.yaw) ? Math.atan2(ty, tx) : tr.yaw; // (right over her, it keeps its facing)
  if (sw && (P.cork >= 0 || sw.phase === 'dash') && Number.isFinite(sw.ax)) { const dx = sw.ax - (e.x + .5), dy = sw.ay - (e.y + .45); if (dx * dx + dy * dy > .04) want = Math.atan2(dy, dx); }
  if (!Number.isFinite(tr.yaw)) tr.yaw = want; const turn = Math.atan2(Math.sin(want - tr.yaw), Math.cos(want - tr.yaw)) * Math.min(1, gap * SWORDSMAN_CV.turnRate); tr.yaw += turn;
  // the beard: swings back against a turn (its body's and its spins'), flicks with a cut or a kick, and settles (a damped spring)
  if (gap > 0 && !reduce) { const spinRate = sw?.pose?.turn >= 0 ? (P.dir < 0 ? -1 : 1) * 2 * Math.PI / Math.max(.2, Number(sw.pose.turnLen) || .46) : 0, rate = turn / gap + spinRate, cut = Math.max(Number(P.swing) || 0, Number(P.kick) || 0, Number(P.knee) || 0);
    tr.beardYawV += ((-rate * Bd.turn - tr.beardYaw) * Bd.stiff - tr.beardYawV * Bd.damp) * gap; tr.beardYaw = Math.max(-Bd.max, Math.min(Bd.max, tr.beardYaw + tr.beardYawV * gap)); // swung back against the turn, toward rest
    tr.beardV += Math.max(0, cut - tr.cutWas) * Bd.cut * 30 * gap / Math.max(gap, 1 / 60) - (tr.beard * Bd.stiff + tr.beardV * Bd.damp) * gap; tr.cutWas = cut; tr.beard = Math.max(-Bd.max, Math.min(Bd.max, tr.beard + tr.beardV * gap)); } // flicked by a cut or a kick, settling
  if (reduce) { tr.beard = tr.beardYaw = tr.beardV = tr.beardYawV = 0; }
  M.beard = tr.beard; M.beardYaw = tr.beardYaw;
  const rest = !!F?.breath || sw?.rest > 0, Q = poseBody(tr.pose, P, t, reduce, rest, env.x, env.y, env.z, tr.yaw, S); writeSkin(tr.pose);
  const Fr = tr.frame, cg = sw?.change, ward = cg?.on && !cg.out ? Math.min(1, cg.t / .2) : 0;
  Fr.emitK[0] = Q.great * (reduce ? 1.2 : 1.2 + .25 * Math.sin(t * 17)); Fr.emitA[0] = Q.great > .02 ? Math.min(1, Q.great * 1.4) : 0; // the great blade
  Fr.emitK[1] = 1.3 * Math.max(Q.off, Q.palm); Fr.emitA[1] = (Q.off > .02 && !Q.two) || Q.palm > .02 ? 1 : 0; // the off hand's blade, the light in its palm
  Fr.emitK[2] = 1.1 + (F?.gaze ? .5 : 0) + (Number(P.roar) || 0) * .4; Fr.emitA[2] = 1; // its eye
  Fr.emitK[3] = ward * (reduce ? .8 : .8 + .4 * Math.sin(t * 9)); Fr.emitA[3] = ward > 0 ? ward * .85 : 0; // its ward
  Fr.kind = e.kind; Fr.tier = env.tier || 'full'; Fr.mesh = swordsmanMesh(Fr.tier, e); Fr.skin = tr.pose.skin; Fr.alpha = 1; Fr.hit = Math.max(0, Math.min(1, Number(e.hitFlash) || 0)) * .8;
  Fr.x = env.x; Fr.y = env.y; Fr.z = env.z; Fr.yaw = tr.yaw; Fr.scale = S; Fr.air = (M.z - env.z) / S; Fr.shadow = 1 / (1 + Fr.air * 1.4); Fr.phase = sw?.id || ''; Fr.contact = 0; Fr.cloud = false;
  // the after-images: the fight's own slash ghosts, each the same body in violet light, upright, mid-cut, fading
  tr.nExtra = 0; M.beard = 0; M.beardYaw = 0;
  if (sw?.ghosts) for (const q of sw.ghosts) { if (!q.on || q.kind !== 'slash' || tr.nExtra >= tr.extra.length) continue;
    const fade = q.t > q.hitAt ? Math.max(0, 1 - (q.t - q.hitAt) / .35) : Math.min(1, q.t / .12); if (fade <= .02) continue;
    const G = tr.extra[tr.nExtra++], gp = GHOST_P, cut = q.t >= q.hitAt ? 1 - fade : 0; gp.dir = q.dir; gp.swing = cut; gp.lift = q.t < q.hitAt ? .8 : -.2; gp.twist = cut > 0 ? 1 - cut : -.8; gp.lean = .4 * gp.dir; gp.step = cut;
    poseBody(G.pose, gp, t, reduce, false, q.x, q.y + .37, env.z, q.a, S); writeSkin(G.pose);
    const g = G.frame; g.kind = e.kind; g.tier = 'low'; g.mesh = swordsmanMesh('low', null, 'ghost'); g.skin = G.pose.skin; g.alpha = fade * SWORDSMAN_CV.ghostAlpha; g.hit = 0;
    g.emitK[0] = 0; g.emitA[0] = 0; g.emitK[1] = 0; g.emitA[1] = 0; g.emitK[2] = 1.2; g.emitA[2] = 1; g.emitK[3] = 0; g.emitA[3] = 0;
    g.x = q.x; g.y = q.y + .37; g.z = env.z; g.yaw = q.a; g.scale = S; g.air = 0; g.shadow = .3 * fade; g.phase = 'ghost'; g.contact = 0; g.cloud = false; }
  swordCvSeen(e, now); // (its 2D after-images are not drawn on the floor beneath these)
  return Fr;
}
// The after-image bodies sampled with the last frame (close-view.ts admitBeasts draws them after it): how many, and each frame.
export function swordsmanExtras(tr) { return tr.nExtra; } // (functions, not consts: the roster reads them while this module may still be loading)
export function swordsmanExtra(tr, i) { return tr.extra[i].frame; }
// Close View shows this body for the Watcher's last life (its Swordsman), once it has stood up out of the eye, while SWORDSMAN_CV.on.
export function swordsmanBodyEligible(e) {
  const F = e?.watcherFight; if (!SWORDSMAN_CV.on || !e?.watcherBoss || !F) return false; const life = F.breath ? 3 : Number(F.life) || 1; if (life < 3) return false;
  return !(F.shift && F.shift.to === 3 && F.shift.left > F.shift.total * .45);
}
