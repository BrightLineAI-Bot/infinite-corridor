// The lemurs in Close View (Tim, 2026-12-16): the same small primates as their Standard View art, as solid skinned bodies on the shared
// beast rig (close-view-beast-rig.ts). Every bone is laid each frame exactly on the shared pose rig's joints (lemur-rig.ts lemurJoints)
// and aimed at the next one, so the views agree and nothing can drift off: the head sits on the neck, the arms on the shoulders, the
// legs on the hips, the seven tail links end to end, the borrowed arms and legs on their own second shoulders and hips. Soft grey or
// brown fur, a cream belly, a pale face with a black mask down the snout, big amber eyes (emissive, faintly), round ears with pale rims,
// and a long tail ringed black and white. A borrowed pair wears its owner's coat (the mesh is built per coat and borrowed coat), with a
// pale seam at the join; a lent pair is hidden on its owner (its bones shrunk away) and drawn by the wearer; a pair in the air is laid by
// the rig on its owner along its flight. Meshes are built once per (coat, borrowed coat, tier) and cached; a frame writes only the
// bones. No allocation per frame.
import { LEMUR_LOOKS } from "./lemurs.js?v=r1307-cb48ea945404";
import { lemurHeading } from "./lemur-moves.js?v=r1307-cb48ea945404";
import { lemurJoints, lemurShows, lemurFlyLocal, lemurSpearLocal, lemurPieceScale, LEM_BODY, LEM_JOINTS, LEM_GROUPS } from "./lemur-rig.js?v=r1307-cb48ea945404";
import { defineSkeleton, createPose, resetPose, setWorldAxes, resolveBone, writeSkin, meshBuilder, clamp01, TIER_DETAIL } from "./close-view-beast-rig.js?v=r1307-cb48ea945404";

const hex = (s) => parseInt(s.slice(1), 16);
const B0 = LEM_BODY;
// Emissive channels: 1 the eyes' faint amber.
const E_EYE = 1;
export const LEMUR_RIG = Object.freeze({ closeViewScale: 1.15, turn: 10, deathMs: 1600, swell: .28, wobble: .07 }); // swell, wobble: the Puppet Burst wind-up (as LEMUR_FORM)
const RG = LEMUR_RIG;
// The troupe's own slots (close-view-beasts.ts LEMUR_SLOT): at most this many of a troupe have bodies; each body within `triangles`.
// (round 3, 2026-12-17: one swept skin per limb and the tail, the puppet joints, a real face: raised from 2000 / 1100 / 760, within a
// beast's 5000 / 3000 / 1200; a whole troupe at full under the Foundry Bailiffs' three bodies)
export const LEMUR_CV = Object.freeze({ triangles: Object.freeze({ full: 2700, balanced: 1600, low: 950 }) });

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
// The bind layout (release r3, Tim 2026-12-17): every bone is a root laid on the rig's joints each frame, so where a bone binds is free;
// each chain is bound straight out along +f, end to end (the forearm where the upper arm ends, the shin where the thigh ends, the tail's
// links one after another), so one skin can be swept through a whole limb and bend smoothly at its elbow, knee and tail joints (two
// bones blended). The pieces the Puppet Burst throws apart (head, torso, arms, legs, tail) never share a skin: where each meets the body
// a puppet joint is made, a wooden bead in a socket under a tuft of fur.
const LAY = (() => { const L = Object.create(null), B = B0, TL = B.tail.seg, put = (n, x, y, z = 0) => { L[n] = [x, y, z]; };
  put("pelvis", 0, 0); put("chest", B.spine, 0); put("head", 1, 0); put("jaw", 1, 0);
  const chain = (names, lens, y) => { let x = 0; names.forEach((n, i) => { put(n, x, y); x += lens[i] || 0; }); };
  chain(["upperL", "foreL", "handL"], [B.upper, B.fore], 2); chain(["upperR", "foreR", "handR"], [B.upper, B.fore], 2.5);
  chain(["thighL", "shinL", "footL"], [B.thigh, B.shin], 3); chain(["thighR", "shinR", "footR"], [B.thigh, B.shin], 3.5);
  chain(["tail0", "tail1", "tail2", "tail3", "tail4", "tail5", "tail6"], Array(7).fill(TL), 4);
  chain(["upperL2", "foreL2"], [B.upper], 5); chain(["upperR2", "foreR2"], [B.upper], 5.5); chain(["thighL2", "shinL2"], [B.thigh], 6); chain(["thighR2", "shinR2"], [B.thigh], 6.5);
  put("heldFruit", 0, 7); put("heldSnow", 0, 7.5); return Object.freeze(L); })();
export const LEMUR_SKELETON = defineSkeleton(BONE_DEF.map(([name]) => ({ name, parent: null, at: LAY[name] })));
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
// The puppet joints' wood and the coat's accents (per tier the same; the coat's own colours come from LEMUR_LOOKS).
export const LEMUR_CV_LOOK = Object.freeze({ bead: 0xa87a4c, beadHi: 0xcfa070, socket: 0x2a2320 });
// A model point `f, r, u` along bone `n`'s own bound frame.
const at3 = (n, f, r = 0, u = 0) => [LAY[n][0] + f, LAY[n][1] + r, LAY[n][2] + u];
// A skin through a chain bound end to end: `rows` [f (from the first bone's start), half width, half height, colour, [bone, bone, w]].
function sweep(M, first, rows, seg, minSeg = 4) { const S = rows.map(([f, rx, rz, , bones]) => ({ at: at3(first, f), rx, rz, bones })); M.loft({ sections: S, seg, minSeg, tone: (i) => rows[i][3] }); }
// A puppet joint: a wooden bead at the bone's start, and a tuft of fur round the limb `at` along it (radius `r`).
function joint(M, bone, beadR, at, r, fur, low) {
  M.bone(bone).color(LEMUR_CV_LOOK.bead).ellipsoid({ at: [0, 0, 0], radius: [beadR, beadR, beadR], rings: low ? 2 : 3, seg: low ? 5 : 8, minSeg: 4 });
  if (!low) M.color(fur).lathe({ at: [0, 0, 0], F: [1, 0, 0], rings: [[at - .008, r * .84], [at + .004, r * 1.06], [at + .016, r * .84]], seg: 8, caps: false, minSeg: 4 });
}
// Blend weights along a chain of links of length `L`: near a joint the skin is shared half and half; mid-link it is the link's own.
function chainBones(names, L, f) { const n = names.length, i = Math.max(0, Math.min(n - 1, Math.floor(f / L))), t = f / L - i;
  if (t > .7 && i < n - 1) return [names[i], names[i + 1], (t - .7) / .6]; if (t < .3 && i > 0) return [names[i - 1], names[i], .5 + t / .6]; return [names[i], names[i], 0]; }
function buildBody(look, extraLook, tier) {
  const M = meshBuilder(LEMUR_SKELETON, TIER_DETAIL[tier]), C = colOf(look), X = colOf(extraLook), low = tier === "low", full = tier === "full", J = LEMUR_CV_LOOK;
  const P = ["pelvis", "pelvis", 0], Ch = ["chest", "chest", 0], pc = (w) => ["pelvis", "chest", w];
  // ---- the torso (pelvis → chest, one skin): a rounded rump, a deep chest narrowing to the neck, a cream belly beneath; at the neck a
  // dark socket where the head's bead sits, under a tuft
  { const tone = (i, k, st) => i >= 11 ? J.socket : st < -.22 && i >= 2 && i <= 8 ? C.belly : st > .86 && i >= 3 && i <= 7 ? C.dark : C.fur;
    const R = [[-.13, 0, 0, .03, P], [-.114, .052, .058, .028, P], [-.08, .084, .09, .018, P], [-.02, .094, .102, .006, P], [.06, .09, .104, -.012, pc(.15)], [.15, .083, .1, -.016, pc(.5)],
      [.24, .087, .098, -.006, pc(.85)], [.3, .09, .094, .002, Ch], [.345, .074, .077, .006, Ch], [.378, .054, .054, .006, Ch], [.39, .047, .047, .006, Ch], [.393, 0, 0, .006, Ch]]; // a rounded rump, a slung belly, a deep chest
    M.loft({ sections: R.map(([f, rx, rz, u, bones]) => ({ at: [f, 0, u], rx, rz, bones })), seg: low ? 7 : 10, minSeg: 6, tone });
    M.bone("chest").color(C.light).lathe({ at: [0, 0, .006], F: [1, 0, 0], rings: low ? [[.068, .058], [.086, .05]] : [[.062, .06], [.074, .064], [.088, .05]], seg: low ? 6 : 10, caps: false, minSeg: 5 }); // the ruff round the neck socket
    for (const sd of [-1, 1]) { M.bone("chest").color(J.socket).ellipsoid({ at: [0, sd * B0.shoulderW, 0], radius: [.033, .012, .033], rings: 2, seg: low ? 5 : 7, minSeg: 4 }); M.bone("pelvis").color(J.socket).ellipsoid({ at: [0, sd * B0.hipW, 0], radius: [.037, .012, .037], rings: 2, seg: low ? 5 : 7, minSeg: 4 }); } // the shoulders' and hips' sockets
    if (!low) M.bone("pelvis").color(J.socket).ellipsoid({ at: [-.047, 0, .02], F: [-1, 0, .4], radius: [.012, .03, .03], rings: 2, seg: 7 }); // the tail's
    if (!low) for (const sd of [-1, 1]) { // fur in tufts: over the shoulders, down the haunches, a fluff at the rump
      M.bone("chest").color(C.fur).ellipsoid({ at: [-.02, sd * .07, .05], F: [-1, sd * .4, .3], radius: [.045, .022, .03], rings: 2, seg: 5, minSeg: 4 });
      M.bone("pelvis").color(C.fur).ellipsoid({ at: [-.06, sd * .075, .02], F: [-1, sd * .3, -.4], radius: [.05, .024, .034], rings: 2, seg: 5, minSeg: 4 }); }
    if (!low) M.bone("pelvis").color(C.light).ellipsoid({ at: [-.1, 0, -.035], F: [-1, 0, -.6], radius: [.035, .04, .025], rings: 2, seg: 5, minSeg: 4 }); }
  // ---- the head (+f toward the snout): a round grey crown, a white face, dark patches round big forward amber eyes, a pointed dark
  // muzzle with a black nose, white cheek tufts, pointed furry ears; its bead under the skull
  M.bone("head").color(C.fur).ellipsoid({ at: [-.014, 0, .012], radius: [.07, .066, .062], rings: low ? 3 : 4, seg: low ? 7 : 10 });
  M.color(C.belly).ellipsoid({ at: [.02, 0, -.006], radius: [.05, .062, .052], rings: low ? 3 : 4, seg: low ? 6 : 9 });
  if (!low) M.color(C.fur).ellipsoid({ at: [.012, 0, .036], F: [1, 0, .5], radius: [.045, .04, .022], rings: 3, seg: 8 }); // the grey brow, down between the eyes
  M.color(C.dark).lathe({ at: [.04, 0, -.012], F: [1, 0, -.2], rings: low ? [[0, .028], [.045, .019], [.08, 0]] : [[0, .029], [.028, .024], [.056, .015], [.08, 0]], seg: low ? 6 : 8, rs: 1, us: .82, minSeg: 5, caps: false }); // the muzzle, pointed (fox-like)
  M.color(C.nose).ellipsoid({ at: [.112, 0, -.027], radius: [.012, .013, .01], rings: 2, seg: 6, minSeg: 4 });
  for (const sd of [-1, 1]) {
    M.color(C.mask).ellipsoid({ at: [.05, sd * .03, .006], F: [1, sd * .35, -.7], radius: [.022, .024, .02], rings: low ? 2 : 3, seg: low ? 5 : 6, minSeg: 4 }); // the patch, a teardrop down toward the muzzle
    M.color(C.eye, E_EYE).ellipsoid({ at: [.062, sd * .029, .016], F: [1, sd * .22, 0], radius: [.012, .02, .02], rings: low ? 2 : 3, seg: low ? 5 : 7, minSeg: 4 }); // big, round, forward
    if (!low) { M.color(0x0b0806).ellipsoid({ at: [.072, sd * .03, .016], F: [1, sd * .22, 0], radius: [.004, .009, .012], rings: 2, seg: 5 }); M.color(0xffffff).ellipsoid({ at: [.073, sd * .023, .026], radius: [.003, .004, .004], rings: 2, seg: 4 }); }
    if (!low) for (const [f, u, rr, k] of [[-.005, -.03, .03, 1], [-.03, -.042, .024, .8]]) M.color(C.belly).ellipsoid({ at: [f, sd * .058, u], F: [-.6, sd * .5, -.6], radius: [rr, rr * .6, rr * .75 * k], rings: 2, seg: 5, minSeg: 4 }); // cheek tufts
    // the ear (Tim, 2026-12-17: rounded): a round furry disc up and out, cupped toward the front, a pale inside, a furry root
    const ex = -.03, ey = sd * .062, ez = .062, EF = [1, sd * .4, .1];
    M.color(C.fur).ellipsoid({ at: [ex, ey, ez], F: EF, radius: [.013, .035, .036], rings: low ? 2 : 3, seg: low ? 6 : 9, minSeg: 5 });
    M.color(C.belly).ellipsoid({ at: [ex + .008, ey + sd * .003, ez - .002], F: EF, radius: [.007, .024, .025], rings: 2, seg: low ? 5 : 8, minSeg: 4 });
    if (!low) M.color(C.fur).ellipsoid({ at: [ex - .006, ey - sd * .004, ez - .03], F: EF, radius: [.012, .026, .014], rings: 2, seg: 6, minSeg: 4 }); } // its furry root into the head
  M.bone("head").color(C.fur).lathe({ at: [-.012, 0, -.022], F: [-.45, 0, -1], rings: [[0, .05], [.035, .042], [.048, .034]], seg: low ? 6 : 9, caps: false, minSeg: 5 }); // the nape down to its joint
  M.color(J.bead).ellipsoid({ at: [-.033, 0, -.066], radius: [.03, .03, .026], rings: low ? 2 : 3, seg: low ? 5 : 7, minSeg: 4 }); // the neck's bead
  if (!low) M.color(C.fur).ellipsoid({ at: [-.06, 0, .0], F: [-1, 0, -.5], radius: [.04, .045, .028], rings: 2, seg: 6, minSeg: 4 }); // a scruff at the nape
  M.bone("jaw").color(C.dark).lathe({ at: [.04, 0, -.034], F: [1, 0, -.12], rings: [[0, .02], [.04, .013], [.056, 0]], seg: low ? 5 : 7, rs: 1.1, us: .55, minSeg: 4 });
  // ---- the arms (upper → forearm → hand, one skin each): slender, paler toward the hand; a bead at the shoulder under a tuft; the hand
  // a dark palm with fingers (full: four and a thumb)
  const arm = (u, f, h, Cc, side, own) => { const ub = (w) => [u, f, w], fb = (w) => [f, h, w];
    const rows = own ? [[-.006, 0, 0, Cc.fur, ub(0)], [0, .028, .028, Cc.fur, ub(0)], [.05, .039, .037, Cc.fur, ub(0)], [.118, .032, .031, Cc.fur, ub(.2)], [.15, .028, .028, Cc.light, ub(.5)], [.19, .029, .028, Cc.light, [f, f, 0]], [.286, .02, .02, Cc.light, fb(.4)], [.3, 0, 0, Cc.dark, fb(.5)]]
      : [[-.006, 0, 0, Cc.fur, ub(0)], [.035, .033, .033, Cc.fur, ub(0)], [.15, .026, .026, Cc.light, ub(.5)], [.27, .02, .02, Cc.light, [f, f, 0]], [.29, 0, 0, Cc.light, [f, f, 0]]];
    sweep(M, u, rows, low ? 4 : own ? 7 : 5); if (own && !low) M.bone(f).color(Cc.fur).ellipsoid({ at: [.005, 0, .02], F: [-1, 0, .5], radius: [.03, .018, .014], rings: 2, seg: 5, minSeg: 4 }); // a tuft at the elbow
    joint(M, u, own ? .032 : .028, .04, own ? .038 : .035, Cc.light, low);
    if (h) { M.bone(h).color(Cc.dark).ellipsoid({ at: [.02, 0, -.002], radius: [.027, .024, .012], rings: low ? 2 : 3, seg: low ? 5 : 7, minSeg: 4 });
      if (full) { for (let i = 0; i < 4; i++) { const r = (i - 1.5) * .0105; M.lathe({ at: [.038, r, -.002], F: [1, r * 2.2, -.35], rings: [[0, .006], [.025, 0]], seg: 4, minSeg: 4, caps: false }); }
        M.lathe({ at: [.018, -side * .02, -.002], F: [.55, -side, -.25], rings: [[0, .0065], [.022, 0]], seg: 4, minSeg: 4, caps: false }); }
      else if (!low) M.ellipsoid({ at: [.045, 0, -.004], radius: [.012, .022, .008], rings: 2, seg: 5, minSeg: 4 }); }
    else M.bone(f).color(Cc.dark).ellipsoid({ at: [B0.fore + .014, 0, -.002], radius: [.026, .022, .012], rings: low ? 2 : 3, seg: low ? 5 : 6, minSeg: 4 }); };
  arm("upperL", "foreL", "handL", C, -1, true); arm("upperR", "foreR", "handR", C, 1, true);
  // ---- the legs (thigh → shin → foot, one skin each): a strong thigh (its hind legs longer and heavier than its arms), a lean shin, a
  // long dark foot with toes; a bead at the hip under a tuft
  const leg = (t, sh, ft, Cc, own) => { const tb = (w) => [t, sh, w], sb = (w) => [sh, ft || sh, w];
    const rows = own ? [[-.01, 0, 0, Cc.fur, tb(0)], [0, .038, .038, Cc.fur, tb(0)], [.045, .064, .062, Cc.fur, tb(0)], [.095, .062, .058, Cc.fur, tb(0)], [.142, .042, .04, Cc.fur, tb(.25)], [.16, .035, .034, Cc.light, tb(.5)], [.215, .032, .031, Cc.light, sb(0)], [.3, .021, .021, Cc.light, sb(.35)], [.322, 0, 0, Cc.dark, sb(.5)]] // a heavy thigh, a calf
      : [[-.01, 0, 0, Cc.fur, tb(0)], [.045, .054, .054, Cc.fur, tb(0)], [.1, .05, .048, Cc.fur, tb(0)], [.16, .031, .031, Cc.light, tb(.5)], [.3, .019, .019, Cc.light, [sh, sh, 0]], [.312, 0, 0, Cc.light, [sh, sh, 0]]];
    sweep(M, t, rows, low ? 4 : own ? 7 : 5); joint(M, t, own ? .036 : .032, .045, own ? .06 : .056, Cc.light, low);
    if (ft) { M.bone(ft).color(Cc.dark).lathe({ at: [0, 0, 0], F: [1, 0, 0], rings: low ? [[-.012, 0], [0, .019], [B0.foot, .012], [B0.foot + .01, 0]] : [[-.014, 0], [0, .02], [.05, .018], [B0.foot - .01, .014], [B0.foot + .006, 0]], seg: low ? 5 : 6, rs: 1.25, us: .5, minSeg: 4 });
      if (full) for (let i = 0; i < 3; i++) { const r = (i - 1) * .011; M.lathe({ at: [B0.foot - .006, r, -.002], F: [1, r * 2, -.2], rings: [[0, .0055], [.023, 0]], seg: 4, minSeg: 4, caps: false }); } }
    else M.bone(sh).color(Cc.dark).lathe({ at: [B0.shin - .004, 0, 0], F: [1, 0, -.35], rings: [[-.008, 0], [0, .018], [.07, .012], [.08, 0]], seg: low ? 5 : 6, rs: 1.25, us: .5, minSeg: 4 }); }; // a borrowed foot, off its heel
  leg("thighL", "shinL", "footL", C, true); leg("thighR", "shinR", "footR", C, true);
  // ---- the borrowed pairs (the owner's coat, the same joints)
  arm("upperL2", "foreL2", null, X, -1, false); arm("upperR2", "foreR2", null, X, 1, false); leg("thighL2", "shinL2", null, X, false); leg("thighR2", "shinR2", null, X, false);
  // ---- the tail (one skin through its seven links): thick and soft, ringed black and white, each ring a little fuller in the middle
  // (tufts), carried in its curve by the rig; its bead at the root, under the rump's socket
  { const names = ["tail0", "tail1", "tail2", "tail3", "tail4", "tail5", "tail6"], TL = B0.tail.seg, len = TL * names.length, bands = low ? 5 : 10, b0 = .055, bl = (len - b0) / bands;
    const prof = (f) => f < .06 ? .028 + (.044 - .028) * f / .06 : f < .25 ? .044 + .006 * (f - .06) / .19 : .05 - .02 * Math.pow((f - .25) / (len - .25), 1.4);
    const rows = [[-.004, 0, 0, C.fur, chainBones(names, TL, 0)], [.01, .03, .03, C.fur, chainBones(names, TL, .01)], [b0 - .004, .042, .042, C.fur, chainBones(names, TL, b0 - .004)]];
    for (let i = 0; i < bands; i++) { const col = i === bands - 1 || i % 2 ? C.ringD : C.ringL, f0 = b0 + i * bl, f1 = f0 + bl;
      const k = col === C.ringL ? 1.06 : .97; for (const f of [f0 + .002, f1 - .002]) { const r = prof(f) * k; rows.push([f, r, r, col, chainBones(names, TL, Math.min(len - .001, f))]); } } // crisp rings, the pale ones a little fuller (tufts)
    rows.push([len + .012, 0, 0, C.ringD, chainBones(names, TL, len - .001)]);
    sweep(M, "tail0", rows, low ? 4 : 6); joint(M, "tail0", .028, b0 - .012, .046, C.light, low); }
  // ---- the held things: a cluster of berries, a snowball
  M.bone("heldFruit"); for (let i = 0; i < (low ? 2 : 3); i++) M.color(i % 2 ? 0x6a1d96 : 0xb0183a).ellipsoid({ at: [Math.cos(i * 2.1) * .02, Math.sin(i * 2.1) * .02, (i % 2) * .015], radius: [.018, .018, .018], rings: 2, seg: low ? 4 : 6, minSeg: 4 });
  M.color(0x3c7a2a).box({ at: [0, 0, .03], size: [.004, .004, .012] });
  M.bone("heldSnow").color(0xf4f8fb).ellipsoid({ at: [0, 0, 0], radius: [.035, .035, .035], rings: low ? 2 : 3, seg: low ? 4 : 6, minSeg: 4 });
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
  lemurFlyLocal(e, { x: cf, y: sf }, S); lemurSpearLocal(e, { x: cf, y: sf }, S);
  lemurPieceScale(e.lemurApart ? Math.max(.4, Number(e.scale) || 1) / S : 1); const J = lemurJoints(e, t, tr.walk, Math.min(1, death * 1.5), tr.joints); lemurPieceScale(1); const W = tr.world, P = tr.pose, F = tr.frame;
  for (let i = 0; i < LEM_JOINTS; i++) { const f = J[i * 3] * S, r = J[i * 3 + 1] * S, u = J[i * 3 + 2] * S; W[i * 3] = env.x + cf * f - sf * r; W[i * 3 + 1] = env.y + sf * f + cf * r; W[i * 3 + 2] = env.z + u; }
  resetPose(P);
  const show = lemurShows(e, tr.show), fly = e.lemurFlyLocal?.on ? e.lemurFlyLocal.part : null;
  // up, from the pelvis to the chest (the body's own), the body's axes for bones without an aim
  for (let n = 0; n < BONE_DEF.length; n++) { const name = BONE_DEF[n][0], j = BONE_DEF[n][1], to = BONE_DEF[n][2], i = BI[name], o = j * 3, g = BONE_GROUP[n];
    let s = (g === 1 ? show[0] || fly === "arms" : g === 2 ? show[1] || fly === "legs" : g === 3 ? show[2] : g === 4 ? show[3] : 1) ? S : HIDE;
    if (to >= 0) { const q = to * 3; aimAxes(W[q] - W[o], W[q + 1] - W[o + 1], W[q + 2] - W[o + 2], 0, 0, 1); }
    else if (to === -2) { const q = (j - 1) * 3; let dx = W[o] - W[q], dy = W[o + 1] - W[q + 1], dz = W[o + 2] - W[q + 2]; const m = Math.hypot(dx, dy, dz) || 1, k = clamp01((-dz / m - .35) / .4); // a hand along its forearm; flat on the ground, forward, when the forearm stands on it
      dx = dx / m * (1 - k) + cf * k; dy = dy / m * (1 - k) + sf * k; dz = dz / m * (1 - k) - .12 * k; aimAxes(dx, dy, dz, 0, 0, 1); }
    else { aimAxes(cf, sf, 0, 0, 0, 1); }
    if (name === "jaw") { const jaw = clamp01(Number(e.lemurPose === "chatter" ? .5 + .5 * Math.sin(t * 14) : e.lemurPose === "spray" || e.lemurPose === "gulp" ? 1 : 0)), c = Math.cos(jaw * .5), sn = Math.sin(jaw * .5); // the jaw drops about the head's right axis
      const fx = AX[0] * c - AX[6] * sn, fy = AX[1] * c - AX[7] * sn, fz = AX[2] * c - AX[8] * sn; aimAxes(fx, fy, fz, AX[6], AX[7], AX[8]); }
    if (e.lemurTailOff && !e.lemurSpearLocal?.on && name.startsWith("tail")) s = HIDE; // its tail off and out of sight: the stump's socket shows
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
