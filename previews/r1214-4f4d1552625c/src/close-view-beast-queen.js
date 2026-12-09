// The Machine Queen and her machine thralls in Close View (Tim, 2026-12-04): the same figures as their standard-view art
// (machine-queen-render.ts) as solid skinned bodies on the shared beast rig (close-view-beast-rig.ts).
//
// THE QUEEN (the beast slot, BEAST_SLOT): a slender biped on digitigrade legs; a narrow-waisted body of crimson sinew under white
// porcelain rib-plates and a breastplate, a row of plates down the spine; a long segmented neck; an elongated, eyeless skull with a hinged
// jaw; behind and above the head her aureole: a thin porcelain ring with nine long flat blades standing out of it like the rays of a cold
// sun, the middle one tallest, each with a red seam; long arms in plates, forearm fins, long four-clawed hands; a six-bone segmented tail
// ending in a curved flat blade. Emissive channel 1: her seams. She follows the pose contract the standard view reads (e.queenPose,
// queenArm, queenSwing, queenAir, queenHide) through the standard view's own pose table (QUEEN_POSES), crossfaded with the shared
// blendActs (ACT_BLEND.shared). A Shatter Step fades her body (queenHide); its shards and mist stand up as cards (drawQueenCloseFx).
//
// THE THRALLS (the minion allowance, BEAST_SLOT.minion): one twelve-bone skeleton, three bodies by class (small: a low six-legged
// crawler; medium: a hunched long-armed hunter; large and warden: an upright brute, the warden with a small aureole). Emissive channel 1:
// their seams, brighter by tier (thrallLook). A thrall uses its body once its change has passed the swap; before that, and beyond the
// allowance, it keeps its billboard (close-view.ts canModel: a thrall never takes its source creature's native body).
//
// No per-frame closures or allocation: scratch buffers at module scope, meshes built once per tier.
import { QUEEN_ART, QUEEN_POSES, QUEEN_HAND_CURL, QUEEN_FERAL, queenPoseTarget, queenHandCurl, queenShownPose, queenSlamTrack } from "./machine-queen-render.js?v=r1214-4f4d1552625c";
import { QUEEN } from "./machine-queen.js?v=r1214-4f4d1552625c";
import { THRALL, thrallLook } from "./machine-thralls.js?v=r1214-4f4d1552625c";
import {
  blendActs, ACT_BLEND, defineSkeleton, createPose, resetPose, setEuler, setOffset, resolveBone, writeSkin, poseAnimalLeg,
  createGait, stepGait, meshBuilder, clamp01, smooth, kick, TIER_DETAIL,
} from "./close-view-beast-rig.js?v=r1214-4f4d1552625c";

const hex = (s) => parseInt(s.slice(1), 16);
export const QUEEN_RIG = Object.freeze({
  closeViewScale: .9, // pass 14 (Tim, 2026-12-04): a little smaller in Close View only, so her crest stays in frame
  // her proportions (model units; the root bone carries the standard view's scale): hips .74 up, a long body, long arms
  hip: .74, thigh: .33, shin: .33, cannon: .2, hipWidth: .085, shoulderWidth: .16, upper: .37, fore: .36, hand: .13, crouchDrop: .26, rise: .3, bow: .3, /* rise (pass 10): a negative crouch (her tall rest) lifts the hips this much a unit, the legs near straight; bow (pass 11): the mask's rest tilt, face down under the upright crest like a statue's gaze */
  walk: Object.freeze({ stride: .62, stance: .6 }), settle: 6, stepAt: .08, stepTime: .4, turnRate: 3.4, attackTurnRate: 10, footLift: .08, bob: .005,
  // the hands (Tim, 2026-12-04): fingers on a knuckle bone and a talon bone, a thumb on its own, all curled by the pose's hand curl
  // (QUEEN_HAND_CURL, 0 open .. 1 a fist): knuckle and talon bones pitch toward the palm by `knuck` and `tip` (rad at full curl), a
  // little `rest` curl when open; the thumb by `thumb`. Model units: knuckles `palm` below the wrist, the first segment `seg` long.
  hands: Object.freeze({ palm: .09, seg: .055, knuck: 1.5, tip: 1.55, rest: .12, thumb: .95 }),
  blendMs: 120, restBlendMs: 850, deathMs: 2600, hitMs: 300, breathe: .012,
  seg: Object.freeze({ body: Object.freeze({ full: 14, balanced: 10, low: 6 }), limb: Object.freeze({ full: 9, balanced: 7, low: 5 }) }),
  crest: Object.freeze({ rays: Object.freeze({ full: 9, balanced: 7, low: 5 }), ring: .19, long: .46, short: .19, spread: 2.5 }),
});
const G0 = QUEEN_RIG, A = QUEEN_ART;
// The cuirass's bust forms (pass 8): where each sits on the chest (forward, side, height), its radii (forward, across, up), how far it turns out and down.
// The neck's length past the first build (pass 10, a long neck carrying the crest): the head, jaw and crest stand this much higher.
const NECK = .12;
// The mantle's plates (pass 10): cape [forward, side, height, length, width] from the chest; train [length, width] from the hips.
const MANTLE = Object.freeze({ cape: [[-.07, .08, 1.3, .62, .14], [-.09, .05, 1.26, .5, .12]], train: [[.46, .2], [.36, .16]] });
const CUIRASS = Object.freeze({ at: (sd) => [.11, sd * .06, 1.167], r: [.079, .061, .067], turn: .31, droop: .21 }); // pass 14 (Tim): between the pass-8 and pass-13 sizes, a touch under halfway, so it does not jut; hands pass (Tim): 10% smaller again; pass 9: fuller
const KEYS = ["lean", "crouch", "curl", "reach", "head", "jaw", "wide", "aN0", "aN1", "aF0", "aF1", "hN", "hF", "twist"], K = KEYS.length;
const KI = Object.freeze(Object.fromEntries(KEYS.map((k, i) => [k, i])));
const vec = (p, hand = QUEEN_HAND_CURL.idle) => Float64Array.from(KEYS.map((k) => k === "aN0" ? p.aN[0] : k === "aN1" ? p.aN[1] : k === "aF0" ? p.aF[0] : k === "aF1" ? p.aF[1] : k === "hN" ? hand[0] : k === "hF" ? hand[1] : p[k] || 0));
const POSE_VEC = Object.freeze(Object.fromEntries(Object.entries(QUEEN_POSES).map(([n, p]) => [n, vec(p, QUEEN_HAND_CURL[n])])));
const DEAD_VEC = vec({ ...QUEEN_POSES.fistSlam, lean: .9, crouch: 1, head: .6, jaw: .2, aN: [.5, .3], aF: [.4, .3] }, [.55, .55]);

// ------------------------------------------------------------------------------------------------ the queen's skeleton
const B0 = (() => {
  const W = {}, out = [], add = (name, parent, w) => { W[name] = w; const p = parent ? W[parent] : [0, 0, 0]; out.push({ name, parent, at: [w[0] - p[0], w[1] - p[1], w[2] - p[2]] }); };
  add("root", null, [0, 0, 0]); add("pelvis", "root", [0, 0, G0.hip]); add("spine", "pelvis", [.01, 0, .95]); add("chest", "spine", [.03, 0, 1.18]);
  add("neck", "chest", [.05, 0, 1.33]); add("head", "neck", [.08, 0, 1.5 + NECK]); add("jaw", "head", [.1, 0, 1.47 + NECK]); add("crest", "head", [.03, 0, 1.55 + NECK]);
  let tx = -.08, tz = .72; add("tail1", "pelvis", [tx, 0, tz]); for (let i = 2; i <= 6; i++) { tx -= .11; tz -= i < 4 ? .02 : -.01; add("tail" + i, "tail" + (i - 1), [tx, 0, tz]); }
  for (const [side, s] of [["L", -1], ["R", 1]]) {
    const sy = s * G0.shoulderWidth, sz = 1.25;
    add("arm" + side, "chest", [.03, sy, sz]); add("fore" + side, "arm" + side, [.03, sy, sz - G0.upper]); add("hand" + side, "fore" + side, [.03, sy, sz - G0.upper - G0.fore]); { const hz = sz - G0.upper - G0.fore, HN = G0.hands; add("knuck" + side, "hand" + side, [.03, sy, hz - HN.palm]); add("tip" + side, "knuck" + side, [.03, sy, hz - HN.palm - HN.seg]); add("thumb" + side, "hand" + side, [.015, sy - s * .022, hz - .035]); }
    const hy = s * G0.hipWidth;
    add("thigh" + side, "pelvis", [0, hy, G0.hip]); add("shin" + side, "thigh" + side, [0, hy, G0.hip - G0.thigh]); add("hock" + side, "shin" + side, [0, hy, G0.hip - G0.thigh - G0.shin]); add("foot" + side, "hock" + side, [0, hy, G0.hip - G0.thigh - G0.shin - G0.cannon]);
  }
  return out;
})();
export const QUEEN_SKELETON = defineSkeleton(B0);
const BI = QUEEN_SKELETON.index;
const E_SEAM = 1;
const LEGS = [{ top: "thighL", mid: "shinL", low: "hockL", foot: "footL", side: -1 }, { top: "thighR", mid: "shinR", low: "hockR", foot: "footR", side: 1 }];
const TAIL_I = Int16Array.from([1, 2, 3, 4, 5, 6].map((i) => BI["tail" + i]));
let PAL = null;
const pal = () => PAL ||= Object.fromEntries(Object.entries(A).filter(([, v]) => typeof v === "string" && v[0] === "#").map(([k, v]) => [k, hex(v)]));
const lerpHex = (a, b, t) => { t = Math.max(0, Math.min(1, t)); const ch = (sh) => Math.round(((a >> sh) & 255) + ((((b >> sh) & 255) - ((a >> sh) & 255)) * t)); return (ch(16) << 16) | (ch(8) << 8) | ch(0); };
const loc = (sk, bone, p) => { const i = sk.index[bone] * 3, w = sk.bindWorld; return [p[0] - w[i], p[1] - w[i + 1], p[2] - w[i + 2]]; };

// ------------------------------------------------------------------------------------------------ the queen's mesh
function buildQueen(tier) {
  const C = pal(), B = meshBuilder(QUEEN_SKELETON, TIER_DETAIL[tier]), low = tier === "low", full = tier === "full", at = (b, p) => loc(QUEEN_SKELETON, b, p);
  const segB = G0.seg.body[tier], segL = G0.seg.limb[tier];
  // the body: one loft of sinew from the hips up through a narrow waist to the chest and the base of the neck
  const BODY = [[-.0, .64, .0, .0, "pelvis"], [.0, .66, .1, .07, "pelvis"], [.0, .74, .135, .09, "pelvis"], [.01, .84, .1, .07, "pelvis", "spine", .5], [.01, .94, .07, .055, "spine"],
    [.02, 1.04, .085, .065, "spine", "chest", .5], [.03, 1.14, .12, .085, "chest"], [.035, 1.23, .14, .08, "chest"], [.04, 1.3, .08, .06, "chest", "neck", .5], [.045, 1.33, .045, .04, "neck"]];
  B.color(C.sinew).loft({ seg: segB, up: [1, 0, 0], sections: BODY.map(([f, u, rx, rz, a, b, w]) => ({ at: [f, 0, u], rx, rz, bones: [a, b ?? a, w || 0] })),
    tone: (i, k, st) => lerpHex(C.sinew, st > 0 ? C.sinewLit : C.sinewDark, Math.abs(st) * .35 + (k % 3 === 0 ? .15 : 0)) });
  // the rib-plates: white bands round the front of the ribs, from the spine side to the sternum, a dark seam between
  const RIBS = low ? 3 : 5;
  for (let i = 0; i < RIBS; i++) { const u = 1.02 + i * (low ? .08 : .05), bone = u > 1.1 ? "chest" : "spine", [f0, rx, rz] = [.025, .09 + i * .009, .07 + i * .004], pts = [];
    for (let k = 0; k <= 4; k++) { const th = -Math.PI * .45 + Math.PI * .9 * k / 4; pts.push([f0 + Math.cos(th) * rz * 1.08, Math.sin(th) * rx * 1.08, u - Math.abs(Math.sin(th)) * .03]); }
    B.color(C.plate).loft({ seg: 4, minSeg: 4, up: [0, 0, 1], sections: pts.map((p) => ({ at: p, rx: .012, rz: .008, bones: [bone, bone, 0] })) }); }
  // the breastplate and the pelvis plate: smooth porcelain shells
  // the cuirass (pass 8, Tim 2026-12-04: "a little bit more busty"): a sculpted porcelain breastplate, the bust two full rounded forms
  // set a little apart and turned out, over a collar plate; a statue's armour, not a body
  B.bone("chest").color(C.plate).ellipsoid({ at: at("chest", [.075, 0, 1.25]), radius: [.04, .12, .05], rings: low ? 2 : 4, seg: low ? 5 : 9 });
  for (const sd of [-1, 1]) B.bone("chest").color(C.plate).ellipsoid({ at: at("chest", CUIRASS.at(sd)), radius: CUIRASS.r, F: [1, sd * CUIRASS.turn, -CUIRASS.droop], rings: low ? 3 : 5, seg: low ? 6 : 10 });
  if (!low) B.bone("chest").color(C.seam, E_SEAM).ellipsoid({ at: at("chest", [.1, 0, 1.12]), radius: [.006, .1, .006], rings: 2, seg: 4 }); // the red seam under the bust
  B.bone("pelvis").color(C.plate).ellipsoid({ at: at("pelvis", [.03, 0, .72]), radius: [.08, .14, .08], rings: low ? 3 : 4, seg: low ? 6 : 9 });
  // the spine: a row of plates down the back, each with a red seam (emissive) under its edge
  for (let i = 0; i < (low ? 4 : 7); i++) { const u = .78 + i * (low ? .14 : .085), bone = u > 1.1 ? "chest" : u > .9 ? "spine" : "pelvis";
    B.bone(bone).color(i % 2 ? C.plateShade : C.plate).ellipsoid({ at: at(bone, [-.08, 0, u]), radius: [.03, .05, .035], rings: 2, seg: low ? 5 : 6 });
    if (!low) B.color(C.seam, E_SEAM).ellipsoid({ at: at(bone, [-.07, 0, u - .04]), radius: [.012, .035, .006], rings: 2, seg: 4 }); }
  // the mantle (pass 10): stiff porcelain plates falling from the shoulders down her back like a cape, and a train from the hips
  if (!low) { for (const s of [-1, 1]) for (let i = 0; i < MANTLE.cape.length; i++) { const [f, side, z, len, w] = MANTLE.cape[i];
      B.bone("chest").color(i % 2 ? C.plateShade : C.plate).slab({ at: at("chest", [f, s * side, z]), F: [-.28 - i * .08, s * .1, -1], U: [-.55, s, 0], thick: .012, points: [[0, -w * .5], [0, w * .5], [len * .7, w * .62], [len, w * .1], [len, -w * .2]] }); }
    for (let i = 0; i < MANTLE.train.length; i++) { const [len, w] = MANTLE.train[i];
      B.bone("pelvis").color(i % 2 ? C.plate : C.plateShade).slab({ at: at("pelvis", [-.1, 0, .76 - i * .02]), F: [-.6 - i * .35, 0, -1], U: [0, 1, 0], thick: .012, points: [[0, -w * .5], [0, w * .5], [len * .75, w * .45], [len, 0], [len * .75, -w * .45]] }); } }
  // the shoulders: rounded pauldrons
  for (const s of [-1, 1]) B.bone("chest").color(C.plate).ellipsoid({ at: at("chest", [.03, s * (G0.shoulderWidth + .01), 1.28]), radius: [.07, .06, .05], rings: low ? 2 : 4, seg: low ? 5 : 8 });
  // the neck: segmented, sinew between porcelain rings
  B.color(C.sinew).loft({ seg: segL, up: [1, 0, 0], sections: [[.045, 1.3, .045, .04, "chest"], [.06, 1.38 + NECK * .4, .035, .032, "neck"], [.075, 1.46 + NECK * .8, .03, .028, "neck", "head", .5], [.085, 1.52 + NECK, .03, .03, "head"]].map(([f, u, rx, rz, a, b, w]) => ({ at: [f, 0, u], rx, rz, bones: [a, b ?? a, w || 0] })) });
  if (!low) for (let i = 0; i < 3; i++) { const u = 1.35 + i * (.05 + NECK / 3); B.bone("neck").color(C.plate).lathe({ at: at("neck", [.06 + i * .008, 0, u]), F: [.15, 0, 1], rings: [[-.01, .042], [.01, .042]], seg: 7 }); }
  // the head: an elongated eyeless skull, long at the chin, angled forward and down; a dark seam down the face, a faint red glow under it
  B.bone("head").color(C.plate).ellipsoid({ at: at("head", [.14, 0, 1.52 + NECK]), radius: [.17, .07, .075], F: [.85, 0, -.5], rings: low ? 4 : 6, seg: low ? 7 : 12 });
  B.color(C.plateShade).ellipsoid({ at: at("head", [.04, 0, 1.56 + NECK]), radius: [.07, .065, .07], rings: low ? 3 : 4, seg: low ? 6 : 9 });
  B.color(C.seamDark).ellipsoid({ at: at("head", [.2, 0, 1.5 + NECK]), radius: [.11, .004, .012], F: [.85, 0, -.5], U: [.5, 0, .85], rings: 2, seg: 4 });
  if (!low) B.color(C.seam, E_SEAM).ellipsoid({ at: at("head", [.16, 0, 1.535 + NECK]), radius: [.06, .03, .01], F: [.85, 0, -.5], U: [.5, 0, .85], rings: 2, seg: 5 });
  // the jaw: a long plate under the face, hinged at the back (its own bone), a dark mouth and pale teeth inside
  B.bone("jaw").color(C.plateShade).ellipsoid({ at: at("jaw", [.18, 0, 1.43 + NECK]), radius: [.13, .05, .025], F: [.85, 0, -.5], rings: low ? 3 : 4, seg: low ? 6 : 8 });
  B.color(C.sinewDark).ellipsoid({ at: at("jaw", [.17, 0, 1.455 + NECK]), radius: [.11, .035, .012], F: [.85, 0, -.5], rings: 2, seg: low ? 5 : 6 });
  if (full) for (let i = 0; i < 4; i++) for (const s of [-1, 1]) B.color(C.plate).lathe({ at: at("jaw", [.1 + i * .045, s * .03, 1.47 + NECK - i * .026]), F: [0, 0, 1], rings: [[0, .006], [.022, .001]], seg: 3, caps: false });
  // the aureole (crest bone): a thin porcelain ring in the (r, u) plane behind the head, and its blades: flat, long, fanned over the top
  { B.bone("crest"); const CR = G0.crest, n = CR.rays[tier], R0 = CR.ring, cz = 1.6 + NECK, cf = -.02, ring = [];
    for (let k = 0; k <= (low ? 8 : 14); k++) { const a = Math.PI * (-.22 + 1.44 * k / (low ? 8 : 14)); ring.push([cf, Math.cos(a) * R0, cz + Math.sin(a) * R0]); }
    B.color(C.plate).loft({ seg: 4, minSeg: 4, up: [1, 0, 0], sections: ring.map((p) => ({ at: p, rx: .014, rz: .014, bones: ["crest", "crest", 0] })) });
    if (!low) B.color(C.seam, E_SEAM).loft({ seg: 4, minSeg: 4, up: [1, 0, 0], sections: ring.slice(1, -1).map((p) => ({ at: [p[0] + .012, p[1], p[2]], rx: .005, rz: .005, bones: ["crest", "crest", 0] })) });
    for (let i = 0; i < n; i++) { const k = i / (n - 1) - .5, a = Math.PI / 2 + k * CR.spread, mid = 1 - Math.abs(k) * 2, len = CR.short + (CR.long - CR.short) * mid * mid, d = [0, Math.cos(a), Math.sin(a)], base = [cf, d[1] * R0 * .9, cz + d[2] * R0 * .9];
      B.color(i % 2 ? C.plateShade : C.plate).lathe({ at: at("crest", base), F: d, U: [1, 0, 0], rings: [[0, .03 + .012 * mid], [len * .55, .036 + .014 * mid], [len, .002]], rs: 1, us: .22, seg: low ? 4 : 6 });
      if (!low && i % 2 === 0) B.color(C.seam, E_SEAM).lathe({ at: at("crest", [base[0] + .008, base[1], base[2]]), F: d, U: [1, 0, 0], rings: [[0, .008], [len * .7, .004], [len * .78, .001]], us: .5, seg: 3, caps: false }); } }
  // the arms: upper arm and forearm in sinew with porcelain plates; a fin along the forearm; long four-clawed hands
  for (const sd of ["L", "R"]) { const s = sd === "L" ? -1 : 1, sy = s * G0.shoulderWidth, top = 1.25;
    B.color(C.sinew).loft({ seg: segL, up: [1, 0, 0], sections: [[top + .02, .056, "arm" + sd], [top - .18, .044, "arm" + sd], [top - G0.upper, .037, "arm" + sd, "fore" + sd, .5], [top - G0.upper - .18, .032, "fore" + sd], [top - G0.upper - G0.fore + .01, .02, "fore" + sd, "hand" + sd, .5]].map(([u, r, a, b, w]) => ({ at: [.03, sy, u], rx: r, rz: r, bones: [a, b ?? a, w || 0] })) });
    B.bone("arm" + sd).color(C.plate).ellipsoid({ at: at("arm" + sd, [.045, sy + s * .015, top - .16]), radius: [.05, .056, .15], rings: low ? 3 : 4, seg: low ? 5 : 8 });
    B.bone("fore" + sd).color(C.plate).ellipsoid({ at: at("fore" + sd, [.04, sy + s * .01, top - G0.upper - .16]), radius: [.044, .048, .15], rings: low ? 3 : 4, seg: low ? 5 : 8 });
    B.color(C.plateShade).slab({ at: at("fore" + sd, [-.02, sy, top - G0.upper - .17]), F: [1, 0, 0], U: [0, 0, 1], thick: .012, points: [[0, .14], [-.09, .02], [-.02, -.15], [.01, .1]] });
    if (!low) B.color(C.seam, E_SEAM).ellipsoid({ at: at("fore" + sd, [.075, sy, top - G0.upper - .16]), radius: [.004, .008, .12], rings: 2, seg: 4 });
    B.bone("hand" + sd); const hz = top - G0.upper - G0.fore, HN = G0.hands, kz = hz - HN.palm, tz = kz - HN.seg;
    B.color(C.sinew).ellipsoid({ at: at("hand" + sd, [.03, sy, hz - .045]), radius: [.02, .032, .05], rings: 2, seg: low ? 5 : 6 });
    if (low) { // the low tier: a block of fingers that folds into a fist, and two talons
      B.bone("knuck" + sd).color(C.plate).ellipsoid({ at: at("knuck" + sd, [.03, sy, kz - .035]), radius: [.022, .034, .042], rings: 2, seg: 4 });
      for (const k of [-1, 1]) B.bone("tip" + sd).color(C.plate).lathe({ at: at("tip" + sd, [.03, sy + k * .016, tz - .01]), F: [-.45, k * .08, -1], rings: [[0, .011], [.06, .001]], seg: 3, caps: false });
    } else {
      // the back of the hand: a porcelain plate; the knuckle ridge across it
      B.color(C.plate).ellipsoid({ at: at("hand" + sd, [.043, sy, hz - .048]), radius: [.013, .036, .05], rings: full ? 4 : 3, seg: full ? 8 : 6 });
      B.bone("knuck" + sd).color(C.plate).ellipsoid({ at: at("knuck" + sd, [.042, sy, kz + .004]), radius: [.016, .042, .015], rings: full ? 3 : 2, seg: full ? 8 : 6 });
      for (let f = 0; f < 3; f++) { const k = f - 1, y = sy + k * .022, ln = f === 1 ? 1 : .9;
        B.bone("knuck" + sd).color(C.plate).lathe({ at: at("knuck" + sd, [.035, y, kz]), F: [0, k * .06, -1], rings: [[0, .012], [HN.seg * ln, .01]], seg: 5, caps: false });
        B.bone("tip" + sd).color(C.sinew).lathe({ at: at("tip" + sd, [.035, y, tz]), F: [-.15, k * .06, -1], rings: [[0, .01], [.04 * ln, .008]], seg: 4, caps: false });
        B.color(C.plate).lathe({ at: at("tip" + sd, [.029, y, tz - .04 * ln]), F: [-.5, k * .05, -1], rings: [[0, .009], [.03, .006], [.06 * ln, .001]], seg: 4, caps: false });
        if (full) B.color(C.seam, E_SEAM).lathe({ at: at("tip" + sd, [.033, y, tz - .044 * ln]), F: [-.5, k * .05, -1], rings: [[0, .003], [.04 * ln, .001]], seg: 3, caps: false }); }
      // the thumb: opposed, from the palm side by the wrist, its own talon
      B.bone("thumb" + sd).color(C.sinew).lathe({ at: at("thumb" + sd, [.015, sy - s * .022, hz - .035]), F: [-.45, -s * .4, -1], rings: [[0, .012], [.05, .009]], seg: 4, caps: false });
      B.color(C.plate).lathe({ at: at("thumb" + sd, [-.004, sy - s * .036, hz - .074]), F: [-.7, -s * .15, -1], rings: [[0, .009], [.05, .001]], seg: 4, caps: false });
    } }
  // the legs: long thighs and shins in sinew under plates, a reversed hock, three long toes; a spur at the knee
  for (const sd of ["L", "R"]) { const s = sd === "L" ? -1 : 1, hy = s * G0.hipWidth, z0 = G0.hip, z1 = z0 - G0.thigh, z2 = z1 - G0.shin, z3 = z2 - G0.cannon;
    B.color(C.sinew).loft({ seg: segL, up: [1, 0, 0], sections: [[z0 + .03, .08, "thigh" + sd], [z0 - .15, .068, "thigh" + sd], [z1, .05, "thigh" + sd, "shin" + sd, .5], [z1 - .15, .04, "shin" + sd], [z2, .03, "shin" + sd, "hock" + sd, .5], [z2 - .1, .02, "hock" + sd], [z3 + .01, .018, "hock" + sd, "foot" + sd, .5]].map(([u, r, a, b, w]) => ({ at: [0, hy, u], rx: r, rz: r, bones: [a, b ?? a, w || 0] })) });
    B.bone("thigh" + sd).color(C.plate).ellipsoid({ at: at("thigh" + sd, [.03, hy + s * .02, z0 - .14]), radius: [.062, .062, .15], rings: low ? 3 : 4, seg: low ? 5 : 8 });
    B.bone("shin" + sd).color(C.plate).ellipsoid({ at: at("shin" + sd, [.02, hy, z1 - .15]), radius: [.044, .044, .14], rings: low ? 3 : 4, seg: low ? 5 : 7 });
    B.color(C.plate).lathe({ at: at("shin" + sd, [.03, hy, z1 + .01]), F: [1, 0, .3], rings: [[0, .02], [.08, .001]], seg: low ? 3 : 4, caps: false });
    B.bone("foot" + sd); for (let c = -1; c <= 1; c++) B.color(C.plateShade).lathe({ at: at("foot" + sd, [0, hy, z3 + .015]), F: [1, c * .3, -.05], rings: [[0, .016], [.12, .004]], seg: low ? 3 : 4, caps: false }); }
  // the tail: a loft of sinew through the six bones, a white plate on each segment, the last ones' seams lit; the curved blade at its end
  { const T = [[-.08, .72, .05], [-.19, .7, .045], [-.3, .68, .04], [-.41, .67, .033], [-.52, .68, .027], [-.63, .69, .02], [-.7, .7, .012]];
    B.color(C.sinew).loft({ seg: segL, up: [0, 0, 1], sections: T.map(([f, u, r], i) => ({ at: [f, 0, u], rx: r, rz: r, bones: ["tail" + Math.min(6, i + 1), "tail" + Math.min(6, i + 1), 0] })) });
    for (let i = 0; i < 6; i++) { const [f, u, r] = T[i], b = "tail" + (i + 1); B.bone(b).color(i % 2 ? C.plateShade : C.plate).ellipsoid({ at: at(b, [f - .05, 0, u + r * .45]), radius: [.065, r * 1.15, r * .8], rings: low ? 2 : 3, seg: low ? 5 : 7 });
      if (!low && i % 2) B.color(C.seam, E_SEAM).ellipsoid({ at: at(b, [f - .1, 0, u + r * .2]), radius: [.006, r * .9, r * .4], rings: 2, seg: 4 }); }
    B.bone("tail6").color(C.plate).slab({ at: at("tail6", [-.66, 0, .7]), F: [-1, 0, 0], U: [0, 0, 1], thick: .016, bevel: .004, points: [[0, .02], [.18, .1], [.36, .06], [.2, .0], [.02, -.03]] });
    if (!low) B.color(C.seam, E_SEAM).slab({ at: at("tail6", [-.66, 0, .7]), F: [-1, 0, 0], U: [0, 0, 1], thick: .02, points: [[.04, .035], [.2, .105], [.35, .068], [.2, .09]] }); }
  return B.done();
}
const QMESH = new Map();
export function queenMesh(tier = "full") { let m = QMESH.get(tier); if (!m) { m = buildQueen(tier); QMESH.set(tier, m); } return m; }

// ------------------------------------------------------------------------------------------------ the queen's track
export function createQueenTrack() {
  return {
    pose: createPose(QUEEN_SKELETON),
    gait: createGait(LEGS.map((L, k) => ({ side: L.side * G0.hipWidth, fore: 0, phase: k * .5 }))),
    v: new Float64Array(K), shown: new Float64Array(K), from: new Float64Array(K), key: "", blendAt: -Infinity, blendFor: 0,
    yaw: NaN, at: NaN, hp: NaN, hitAt: -Infinity, hitSide: 1, deathAt: null, x: 0, y: 0, z: 0, recAt: null, slamAt: null, slamName: null, shake: 0,
    frame: { kind: "machineQueen", tier: "full", mesh: null, skin: null, boneCount: QUEEN_SKELETON.count, alpha: 1, hit: 0, emitK: new Float32Array(4), emitA: new Float32Array(4),
      x: 0, y: 0, z: 0, yaw: 0, scale: 1, shadow: 1, air: 0, feet: new Float64Array(4), phase: "", contact: 0, cloud: false },
  };
}
const H = new Float64Array(3), T = new Float64Array(3), LEGB = new Int16Array(4), LENS = new Float64Array(3);
export function queenPoseName(e, dead, now = 0, mem = null) { if (dead) return "dead"; const P = mem ? queenShownPose(e, now, mem) : e?.queenPose; return P && QUEEN_POSES[P] ? P : "idle"; }
function poseQueen(tr, e, x, y, z, yaw, S, t, reduce, dead, death, hit) {
  const P = tr.pose, V = tr.shown, moving = tr.gait.moving, cyc = tr.gait.phase * Math.PI * 2, cf = Math.cos(yaw), sf = Math.sin(yaw);
  resetPose(P);
  setEuler(P, BI.root, yaw, 0, 0); P.scl[BI.root] = S; resolveBone(P, BI.root, x, y, z);
  const lean = V[KI.lean] + (dead ? .4 * smooth(death / .4) : 0), crouch = clamp01(V[KI.crouch]), breathe = reduce ? 0 : Math.sin(t * 1.6) * G0.breathe;
  const sh = tr.shake || 0; setOffset(P, BI.pelvis, 0, 0, -sh * .6 - crouch * G0.crouchDrop + Math.max(0, -V[KI.crouch]) * G0.rise - moving * G0.bob * (.5 - .5 * Math.cos(cyc * 2)) + breathe - (dead ? .45 * smooth(death / .5) : 0));
  setEuler(P, BI.pelvis, reduce ? 0 : moving * .05 * Math.sin(cyc), lean * .45, 0); resolveBone(P, BI.pelvis);
  setEuler(P, BI.spine, 0, lean * .3 + .06 * hit, 0); resolveBone(P, BI.spine);
  setEuler(P, BI.chest, (reduce ? 0 : -moving * .06 * Math.sin(cyc)) + V[KI.twist], lean * .25 + sh * QUEEN_FERAL.shake.lean / QUEEN_FERAL.shake.amp, -hit * .1 * tr.hitSide); resolveBone(P, BI.chest);
  const head = V[KI.head];
  setEuler(P, BI.neck, 0, head * .35 - lean * .3, 0); resolveBone(P, BI.neck);
  setEuler(P, BI.head, 0, head * .45 - lean * .2 + G0.bow, 0); resolveBone(P, BI.head);
  setEuler(P, BI.jaw, 0, -.6 * clamp01(V[KI.jaw]), 0); resolveBone(P, BI.jaw); // its plate opens down and back
  setEuler(P, BI.crest, 0, -head * .5 + lean * .15 - G0.bow, 0); resolveBone(P, BI.crest); // the aureole stays upright behind the head
  // arms: shoulder angle (0 hanging, + forward) and elbow, from the standard view's table; a little swing as she walks
  for (const [sd, a1, a2] of [["R", V[KI.aN0], V[KI.aN1]], ["L", V[KI.aF0], V[KI.aF1]]]) { const sw = reduce ? 0 : moving * .25 * Math.sin(cyc + (sd === "L" ? Math.PI : 0));
    setEuler(P, BI["arm" + sd], 0, -(a1 + sw) - lean * .2, (sd === "L" ? -1 : 1) * .12); resolveBone(P, BI["arm" + sd]);
    setEuler(P, BI["fore" + sd], 0, -a2, 0); resolveBone(P, BI["fore" + sd]);
    setEuler(P, BI["hand" + sd], 0, -a2 * .3, 0); resolveBone(P, BI["hand" + sd]);
    const c = clamp01(V[sd === "R" ? KI.hN : KI.hF]), HN = G0.hands; // the fingers curl toward the palm; the thumb closes over them
    setEuler(P, BI["knuck" + sd], 0, HN.rest * (1 - c) + HN.knuck * c, 0); resolveBone(P, BI["knuck" + sd]);
    setEuler(P, BI["tip" + sd], 0, HN.rest * (1 - c) + HN.tip * c, 0); resolveBone(P, BI["tip" + sd]);
    setEuler(P, BI["thumb" + sd], 0, HN.thumb * c, 0); resolveBone(P, BI["thumb" + sd]); }
  // the tail: back and up, curling forward over her back by `curl` (+ pitch: up), a slow sway
  const curl = V[KI.curl], reach = V[KI.reach];
  for (let i = 0; i < 6; i++) { const w = (i + 1) / 6, sway = reduce ? 0 : .08 * Math.sin(t * 1.3 - i * .7) * w;
    setEuler(P, TAIL_I[i], sway, curl * (i ? 1.05 : .5) - (i ? .02 : .1) + (i === 0 ? -lean * .4 : 0), 0); P.scl[TAIL_I[i]] = i ? 1 + (reach - 1) * .6 : 1; resolveBone(P, TAIL_I[i]); }
  // legs: planted by the gait, digitigrade (the hind-leg form: knee forward, hock behind)
  for (let k = 0; k < 2; k++) { const L = LEGS[k], top = BI[L.top], hi = top * 3, len = (G0.thigh + G0.shin + G0.cannon) * S;
    resolveBone(P, top); H[0] = P.wp[hi]; H[1] = P.wp[hi + 1]; H[2] = P.wp[hi + 2];
    const lift = tr.gait.out[k * 4 + 2], wide = V[KI.wide] * .08 * S * L.side; let fx = tr.gait.out[k * 4] - sf * wide, fy = tr.gait.out[k * 4 + 1] + cf * wide, fz = z + .02 * S + lift * G0.footLift * S;
    if (dead) { fx = x + cf * (k ? .2 : -.1) * S - sf * L.side * .12 * S; fy = y + sf * (k ? .2 : -.1) * S + cf * L.side * .12 * S; fz = z + .02 * S; }
    const air = Math.max(0, Number(e.queenAir) || 0); if (air > .05) { const tuck = Math.min(1, air / 1.2); fx += (H[0] - fx) * .2 * tuck; fy += (H[1] - fy) * .2 * tuck; fz += (H[2] - len * .7 - fz) * tuck; }
    T[0] = fx; T[1] = fy; T[2] = fz;
    LEGB[0] = top; LEGB[1] = BI[L.mid]; LEGB[2] = BI[L.low]; LEGB[3] = BI[L.foot]; LENS[0] = G0.thigh * S; LENS[1] = G0.shin * S; LENS[2] = G0.cannon * S;
    poseAnimalLeg(P, LEGB, H, T, LENS, cf, sf, true, Math.min(1, lift * .9 + crouch * .3), lift > 0 ? -.4 * lift : 0);
    tr.frame.feet[k * 2] = tr.gait.out[k * 4 + 3]; tr.frame.feet[k * 2 + 1] = lift; }
}
export function sampleQueen(tr, e, env) {
  const now = env.now, reduce = !!env.reduce, S = Math.max(.25, Math.min(6, Number(env.scale) || 1));
  const gapMs = Number.isFinite(tr.at) ? now - tr.at : Infinity, dt = Number.isFinite(gapMs) ? Math.min(.1, Math.max(0, gapMs / 1000)) : 0; tr.at = now;
  const dead = !!env.dead; if (dead && tr.deathAt == null) tr.deathAt = now; if (!dead) { tr.deathAt = null; tr.x = env.x; tr.y = env.y; tr.z = env.z; }
  const death = tr.deathAt == null ? 0 : (now - tr.deathAt) / G0.deathMs; if (death >= 1) return null;
  const x = tr.x, y = tr.y, t = reduce ? 0 : now / 1000, name = queenPoseName(e, dead, now, tr); tr.shake = dead || reduce ? 0 : queenSlamTrack(name, now, tr);
  let V = dead ? DEAD_VEC : POSE_VEC[name] || POSE_VEC.idle;
  if (!dead && name !== "idle") { const p = queenPoseTarget(e, name); if (p !== QUEEN_POSES[name]) { SWAP.set(vec(p, queenHandCurl(e, name))); V = SWAP; } } // the arms take turns (a rare pose)
  blendActs(tr, name + (V === SWAP ? ":L" : ""), V, K, now, gapMs, name === "idle" ? G0.restBlendMs : G0.blendMs, false, ACT_BLEND.shared); // back to rest: a slow, deliberate recomposure
  const dx = env.x - tr.gait.x, dy = env.y - tr.gait.y, h = e.queenHeading; let aim = tr.yaw;
  if (h && (h.x * h.x + h.y * h.y) > 1e-4) aim = Math.atan2(h.y, h.x); else if (Number.isFinite(dx) && Math.hypot(dx, dy) > .004) aim = Math.atan2(dy, dx);
  if (!Number.isFinite(aim)) aim = e.facingX < 0 ? Math.PI : 0;
  if (!Number.isFinite(tr.yaw)) tr.yaw = aim;
  if (!dead) { const delta = Math.atan2(Math.sin(aim - tr.yaw), Math.cos(aim - tr.yaw)); tr.yaw += Math.max(-1, Math.min(1, dt * (e.pack?.attack ? G0.attackTurnRate : G0.turnRate))) * delta; }
  const yaw = tr.yaw, cf = Math.cos(yaw), sf = Math.sin(yaw);
  if (!dead && Number.isFinite(tr.hp) && e.hp < tr.hp) { tr.hitAt = now; const px = env.target?.x ?? x, py = env.target?.y ?? y; tr.hitSide = Math.sign((px - x) * -sf + (py - y) * cf) || 1; }
  tr.hp = e.hp;
  const hitT = (now - tr.hitAt) / 1000, hit = hitT < G0.hitMs / 1000 ? kick(hitT, 16, 10) : 0;
  for (let k = 0; k < 2; k++) { tr.gait.side[k] = LEGS[k].side * G0.hipWidth * S; tr.gait.fore[k] = 0; }
  const air = dead ? 0 : Math.max(0, Number(e.queenAir) || 0), still = (!!e.pack?.attack && e.queenPose !== "stalk") || air > .05 || dead;
  stepGait(tr.gait, env.x, env.y, yaw, now, { stride: G0.walk.stride * S, stance: G0.walk.stance, settle: G0.settle, still, snapDistance: 3 * S, stepAt: G0.stepAt * S, stepTime: G0.stepTime, maxStepping: 1 });
  poseQueen(tr, e, x, y, env.z + air, yaw, S, t, reduce, dead, death, hit);
  writeSkin(tr.pose);
  const F = tr.frame, hide = clamp01(Number(e.queenHide) || 0), life = dead ? Math.max(0, 1 - death * 2.5) : 1;
  F.emitK[0] = life * (e.pack?.attack ? 1.5 : 1.05) * (reduce ? 1 : .9 + .1 * Math.sin(t * 3)); F.emitK[1] = 0; F.emitK[2] = 0; F.emitK[3] = 0; F.emitA.fill(1);
  F.tier = env.tier || "full"; F.mesh = queenMesh(F.tier); F.skin = tr.pose.skin;
  F.alpha = (1 - hide) * (e.fleeFade != null ? clamp01(e.fleeFade) : 1) * (dead ? 1 - clamp01((death - .82) / .18) : 1);
  F.hit = Math.max(0, Math.min(1, Number(e.hitFlash) || 0)) * .8 + Math.max(0, hit) * .4;
  F.x = x; F.y = y; F.z = env.z; F.yaw = yaw; F.scale = S; F.air = air; F.shadow = 1 - Math.min(.6, air / (3 * S)); F.phase = name; F.contact = 0; F.cloud = false;
  return F;
}
const SWAP = new Float64Array(K);

// ------------------------------------------------------------------------------------------------ the thralls
// One skeleton (12 bones, the minion allowance's cap): a body (pelvis, chest), a head, two arms (upper, fore) and two legs (thigh, shin).
// The crawler uses the arms as its front legs and the legs as its hind legs; its middle pair hangs from the chest.
const TB = (() => {
  const out = [], W = {}, add = (name, parent, w) => { W[name] = w; const p = parent ? W[parent] : [0, 0, 0]; out.push({ name, parent, at: [w[0] - p[0], w[1] - p[1], w[2] - p[2]] }); };
  add("root", null, [0, 0, 0]); add("pelvis", "root", [-.08, 0, .5]); add("chest", "pelvis", [.08, 0, .8]); add("head", "chest", [.16, 0, .95]);
  for (const [sd, s] of [["L", -1], ["R", 1]]) { add("arm" + sd, "chest", [.1, s * .2, .86]); add("fore" + sd, "arm" + sd, [.1, s * .22, .6]); add("leg" + sd, "pelvis", [-.08, s * .12, .5]); add("shin" + sd, "leg" + sd, [-.08, s * .12, .25]); }
  return out;
})();
export const THRALL_SKELETON = defineSkeleton(TB);
const TI = THRALL_SKELETON.index;
export const THRALL_RIG = Object.freeze({ closeViewScale: 1, height: Object.freeze({ small: .42, medium: .78, large: 1.05, warden: 1.12 }), stride: .5, blendMs: 120 });
// Each class's body in model units of its own height (the root's scale is the standard view's).
function buildThrall(cls, tier, glow) {
  const C = pal(), sk = THRALL_SKELETON, B = meshBuilder(sk, TIER_DETAIL[tier]), low = tier === "low", at = (b, p) => loc(sk, b, p), seam = lerpHex(C.seamDark, C.seam, .4 + .6 * glow);
  const rings = low ? 2 : 3, seg = low ? 4 : 6;
  if (cls === "small") { // a low crawler: a long body, a domed shell of plates, a blunt head, six thin legs
    B.bone("pelvis").color(C.sinew).ellipsoid({ at: at("pelvis", [-.05, 0, .2]), radius: [.2, .13, .08], rings, seg });
    B.bone("chest").color(C.sinew).ellipsoid({ at: at("chest", [.15, 0, .22]), radius: [.15, .12, .08], rings, seg });
    for (let i = 0; i < (low ? 2 : 4); i++) { const f = -.18 + i * (low ? .3 : .13), b = f > .05 ? "chest" : "pelvis"; B.bone(b).color(i % 2 ? C.plateShade : C.plate).ellipsoid({ at: at(b, [f, 0, .27]), radius: [.09, .13, .06], rings, seg }); }
    B.bone("chest").color(seam, E_SEAM).ellipsoid({ at: at("chest", [.0, 0, .3]), radius: [.25, .012, .008], rings: 2, seg: 4 });
    B.bone("head").color(C.plate).ellipsoid({ at: at("head", [.36, 0, .22]), radius: [.1, .07, .06], F: [1, 0, -.2], rings, seg });
    if (!low) B.color(C.plate).lathe({ at: at("head", [.32, 0, .27]), F: [-.4, 0, 1], rings: [[0, .02], [.16, .002]], seg: 4, caps: false });
    for (const sd of ["L", "R"]) { const s = sd === "L" ? -1 : 1;
      for (const [b, f] of [["arm" + sd, .2], ["leg" + sd, -.2]]) B.bone(b).color(C.sinew).lathe({ at: at(b, [f, s * .1, .22]), F: [.1, s * .7, -.6], rings: [[0, .02], [.28, .012], [.34, .002]], seg: low ? 3 : 4, caps: false });
      if (!low) B.bone("chest").color(C.sinew).lathe({ at: at("chest", [0, s * .11, .22]), F: [0, s * .7, -.6], rings: [[0, .02], [.3, .002]], seg: 3, caps: false }); }
  } else if (cls === "medium") { // a hunched hunter: a plated back, long arms to the ground, a long wedge of a head
    B.bone("pelvis").color(C.sinew).ellipsoid({ at: at("pelvis", [-.06, 0, .52]), radius: [.13, .11, .1], rings, seg });
    B.bone("chest").color(C.sinew).ellipsoid({ at: at("chest", [.1, 0, .72]), radius: [.18, .14, .12], F: [1, 0, .5], rings, seg });
    for (let i = 0; i < (low ? 2 : 4); i++) { const f = -.1 + i * (low ? .25 : .1), b = i > 1 ? "chest" : "pelvis"; B.bone(b).color(i % 2 ? C.plateShade : C.plate).ellipsoid({ at: at(b, [f, 0, .64 + i * .06]), radius: [.08, .12, .05], F: [1, 0, .5], rings, seg }); }
    B.bone("chest").color(seam, E_SEAM).ellipsoid({ at: at("chest", [.06, 0, .82]), radius: [.18, .01, .008], F: [1, 0, .5], rings: 2, seg: 4 });
    B.bone("head").color(C.plate).ellipsoid({ at: at("head", [.3, 0, .9]), radius: [.15, .06, .055], F: [1, 0, -.2], rings, seg });
    if (!low) B.color(seam, E_SEAM).ellipsoid({ at: at("head", [.33, 0, .88]), radius: [.1, .062, .005], F: [1, 0, -.2], rings: 2, seg: 4 });
    for (const sd of ["L", "R"]) { const s = sd === "L" ? -1 : 1;
      B.bone("arm" + sd).color(C.sinew).lathe({ at: at("arm" + sd, [.1, s * .2, .86]), F: [0, 0, -1], rings: [[0, .04], [.26, .03]], seg: low ? 4 : 5 });
      B.bone("fore" + sd).color(C.plate).lathe({ at: at("fore" + sd, [.1, s * .22, .6]), F: [0, 0, -1], rings: [[0, .035], [.4, .022], [.46, .002]], seg: low ? 4 : 5 });
      B.bone("leg" + sd).color(C.sinew).lathe({ at: at("leg" + sd, [-.08, s * .12, .5]), F: [.2, 0, -1], rings: [[0, .05], [.25, .035]], seg: low ? 4 : 5 });
      B.bone("shin" + sd).color(C.plateShade).lathe({ at: at("shin" + sd, [-.04, s * .12, .25]), F: [-.25, 0, -1], rings: [[0, .03], [.26, .018], [.27, .001]], seg: low ? 4 : 5 }); }
  } else { // large and warden: an upright brute, heavy shoulder plates, fists like hammers
    B.bone("pelvis").color(C.sinew).ellipsoid({ at: at("pelvis", [-.04, 0, .5]), radius: [.13, .17, .11], rings, seg });
    B.bone("chest").color(C.sinew).ellipsoid({ at: at("chest", [0, 0, .78]), radius: [.16, .23, .2], rings, seg: low ? 5 : 8 });
    for (let i = 0; i < (low ? (cls === "warden" ? 0 : 1) : 3); i++) B.color(C.plate).ellipsoid({ at: at("chest", [.11, 0, .64 + i * .1]), radius: [.04, .17 - i * .01, .03], rings: 2, seg });
    B.color(seam, E_SEAM).ellipsoid({ at: at("chest", [.15, 0, .78]), radius: [.006, .012, .16], rings: 2, seg: 4 });
    for (const s of [-1, 1]) for (let i = 0; i < (low ? 1 : 2); i++) B.color(i ? C.plateShade : C.plate).ellipsoid({ at: at("chest", [-.02, s * (.22 - i * .03), .95 + i * .06]), radius: [.13, .11, .07], rings, seg });
    B.bone("head").color(C.plate).ellipsoid({ at: at("head", [.08, 0, 1.0]), radius: [.09, .08, .1], rings, seg });
    if (!low) B.color(seam, E_SEAM).ellipsoid({ at: at("head", [.15, 0, 1.0]), radius: [.006, .01, .08], rings: 2, seg: 4 });
    if (cls === "warden") { const nr = low ? 1 : 5; for (let i = 0; i < nr; i++) { const k = nr > 1 ? i / (nr - 1) - .5 : 0, a = Math.PI / 2 + k * 2.2; B.color(C.plate).lathe({ at: at("head", [-.02, Math.cos(a) * .12, 1.04 + Math.sin(a) * .12]), F: [0, Math.cos(a), Math.sin(a)], rings: [[0, .022], [i === Math.floor(nr / 2) ? .26 : .17, .002]], us: .3, U: [1, 0, 0], seg: 4, caps: false }); } } // the low tier: its tallest spire alone
    for (const sd of ["L", "R"]) { const s = sd === "L" ? -1 : 1;
      B.bone("arm" + sd).color(C.sinew).lathe({ at: at("arm" + sd, [.1, s * .2, .86]), F: [0, 0, -1], rings: [[0, .07], [.26, .055]], seg: low ? 4 : 6 });
      B.bone("fore" + sd).color(C.sinew).lathe({ at: at("fore" + sd, [.1, s * .22, .6]), F: [0, 0, -1], rings: [[0, .055], [.28, .05]], seg: low ? 4 : 6 });
      B.color(C.plate).ellipsoid({ at: at("fore" + sd, [.1, s * .22, .28]), radius: [.09, .08, .08], rings, seg });
      B.bone("leg" + sd).color(C.sinew).lathe({ at: at("leg" + sd, [-.08, s * .12, .5]), F: [0, 0, -1], rings: [[0, .08], [.25, .06]], seg: low ? 4 : 6 });
      B.bone("shin" + sd).color(C.plateShade).lathe({ at: at("shin" + sd, [-.08, s * .12, .25]), F: [0, 0, -1], rings: [[0, .06], [.24, .07], [.25, .001]], seg: low ? 4 : 6 }); }
  }
  return B.done();
}
const TMESH = new Map();
// The tiers' meshes for a class at a look tier (0..4: the escalation's glow; three glow steps are built, so a mesh is shared widely).
export function thrallMesh(tier = "full", foe = null) { const cls = foe?.thrall && THRALL.classes[foe.thrall] ? foe.thrall : "medium", g = Math.min(2, Math.round(thrallLook(foe).glow * 2)), key = `${cls}:${tier}:${g}`; let m = TMESH.get(key); if (!m) { m = buildThrall(cls, tier, g / 2); TMESH.set(key, m); } return m; }
export function createThrallTrack() {
  return { pose: createPose(THRALL_SKELETON), yaw: NaN, at: NaN, x: NaN, y: NaN, walk: 0, moving: 0, hitAt: -Infinity, hp: NaN, deathAt: null,
    frame: { kind: "machineThrall", tier: "full", mesh: null, skin: null, boneCount: THRALL_SKELETON.count, alpha: 1, hit: 0, emitK: new Float32Array(4), emitA: new Float32Array(4),
      x: 0, y: 0, z: 0, yaw: 0, scale: 1, shadow: 1, air: 0, feet: new Float64Array(4), phase: "", contact: 0, cloud: false } };
}
export function sampleThrall(tr, e, env) {
  const now = env.now, reduce = !!env.reduce, cls = THRALL.classes[e.thrall] ? e.thrall : "medium", S = Math.max(.25, Math.min(4, Number(env.scale) || 1)) * THRALL_RIG.height[cls] / (cls === "small" ? .42 : 1);
  const gapMs = Number.isFinite(tr.at) ? now - tr.at : Infinity, dt = Number.isFinite(gapMs) ? Math.min(.1, Math.max(0, gapMs / 1000)) : 0; tr.at = now;
  const dead = !!env.dead; if (dead && tr.deathAt == null) tr.deathAt = now; if (!dead) tr.deathAt = null;
  const death = tr.deathAt == null ? 0 : (now - tr.deathAt) / 1200; if (death >= 1) return null;
  const dx = Number.isFinite(tr.x) ? env.x - tr.x : 0, dy = Number.isFinite(tr.y) ? env.y - tr.y : 0, d = Math.hypot(dx, dy); tr.x = env.x; tr.y = env.y;
  tr.moving += ((d > .002 ? 1 : 0) - tr.moving) * Math.min(1, dt * 8); tr.walk += d / (THRALL_RIG.stride * S) * Math.PI * 2;
  let aim = tr.yaw; if (d > .003) aim = Math.atan2(dy, dx); const a = e.thrallAct; if (a?.on) aim = Math.atan2(a.ay, a.ax); if (!Number.isFinite(aim)) aim = e.facingX < 0 ? Math.PI : 0;
  if (!Number.isFinite(tr.yaw)) tr.yaw = aim; if (!dead) tr.yaw += Math.atan2(Math.sin(aim - tr.yaw), Math.cos(aim - tr.yaw)) * Math.min(1, dt * 9);
  if (!dead && Number.isFinite(tr.hp) && e.hp < tr.hp) tr.hitAt = now; tr.hp = e.hp;
  const P = tr.pose, t = reduce ? 0 : now / 1000, cyc = tr.walk, mv = tr.moving, warn = a?.on && a.phase === "warn" ? 1 : 0, strike = a?.on && a.phase !== "warn" ? 1 : 0, hit = (now - tr.hitAt) < 300 ? kick((now - tr.hitAt) / 1000, 16, 10) : 0;
  resetPose(P); setEuler(P, TI.root, tr.yaw, 0, dead ? 1.2 * smooth(death / .5) : 0); P.scl[TI.root] = S; resolveBone(P, TI.root, env.x, env.y, env.z);
  const bob = reduce ? 0 : mv * .02 * Math.abs(Math.sin(cyc)), crouch = warn * .12 + (dead ? .2 : 0);
  setOffset(P, TI.pelvis, 0, 0, bob - crouch); setEuler(P, TI.pelvis, 0, cls === "medium" ? .35 : 0, 0); resolveBone(P, TI.pelvis);
  setEuler(P, TI.chest, 0, (cls === "large" || cls === "warden" ? warn * -.3 + strike * .5 : warn * .2 - strike * .2) + hit * .1, 0); resolveBone(P, TI.chest);
  setEuler(P, TI.head, reduce ? 0 : .05 * Math.sin(t * 2), cls === "medium" ? -.3 : 0, 0); resolveBone(P, TI.head);
  for (const [sd, ph] of [["L", 0], ["R", Math.PI]]) { const sw = reduce ? 0 : mv * .5 * Math.sin(cyc + ph);
    const up = cls === "large" || cls === "warden" ? warn * -2.6 + strike * -.6 : cls === "medium" ? warn * -1.6 + strike * -1 : 0;
    setEuler(P, TI["arm" + sd], 0, sw * (cls === "small" ? .6 : 1) + up, 0); resolveBone(P, TI["arm" + sd]);
    setEuler(P, TI["fore" + sd], 0, cls === "small" ? 0 : -.3 - warn * .4, 0); resolveBone(P, TI["fore" + sd]);
    setEuler(P, TI["leg" + sd], 0, -sw, 0); resolveBone(P, TI["leg" + sd]);
    setEuler(P, TI["shin" + sd], 0, Math.max(0, sw) * .6 + crouch * 2, 0); resolveBone(P, TI["shin" + sd]); }
  writeSkin(P);
  const F = tr.frame, L = thrallLook(e); F.emitK[0] = (.6 + .9 * L.glow) * (dead ? 1 - death : 1) * (warn ? 1.4 : 1); F.emitK[1] = 0; F.emitK[2] = 0; F.emitK[3] = 0; F.emitA.fill(1);
  F.tier = env.tier || "full"; F.mesh = thrallMesh(F.tier, e); F.skin = P.skin; F.alpha = dead ? 1 - clamp01((death - .6) / .4) : 1;
  F.hit = Math.max(0, Math.min(1, Number(e.hitFlash) || 0)) * .8; F.x = env.x; F.y = env.y; F.z = env.z; F.yaw = tr.yaw; F.scale = S; F.air = 0; F.shadow = 1; F.phase = a?.on ? a.id : "walk"; F.contact = 0; F.cloud = false;
  return F;
}
// A thrall has its body once its change has passed the swap (before that its billboard shows the creature it was, shuddering).
export const thrallBodyEligible = (e) => !!e?.thrall && !(Number(e.thrallConv) < THRALL.convert.swap);

// ------------------------------------------------------------------------------------------------ cards: her streaks, acid, shards
// Drawn with the spell lights and shots (close-view.ts): her hanging and flying streaks, the acid globs in flight, the Shatter Step's
// shards and mist round her, and over a changing thrall its plates closing in and the red light rising. `card(X, Y, z0, z1, hw, kind,
// alpha, colour, light)`; kind 0 is solid, 11 a glow. No allocation.
export const QUEEN_CARDS = Object.freeze({ streak: .12, glob: .13, shard: .06, mist: .7, plate: .07, seam: 0xff3b4e, hot: 0xffd0d4, acid: 0xc4f53a, plateC: 0xf1ece6 });
export function drawQueenCloseFx(enemies, card, reduce = false, now = 0) {
  const Cd = QUEEN_CARDS, t = reduce ? 0 : now / 1000;
  for (const e of enemies || []) {
    if (e.thrall && !e.dead && Number(e.thrallConv) < 1) { const k = clamp01(Number(e.thrallConv) || 0), h = Math.max(.4, Number(e.scale) || 1), n = 6;
      for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + t * 1.4, r = (1 - k) * .9 + .15, px = e.x + .5 + Math.cos(a) * r, py = e.y + .75 + Math.sin(a) * r, z = .2 + h * .5 * (1 - k) + i % 3 * .1;
        card(px, py, z, z + Cd.plate * 2, Cd.plate, 0, Math.min(1, k * 3), Cd.plateC, 0); }
      card(e.x + .5, e.y + .75, 0, h * .9 * Math.min(1, k * 1.3), .25 * h, 11, .55 * Math.min(1, k * 2), Cd.seam, 0); }
    if (e.kind !== "machineQueen") continue;
    const F = e.queenFx; if (!F) continue;
    for (const q of F.streaks) { if (!q.on) continue; const k = q.t / (q.life || 1), al = Math.max(0, 1 - k * k);
      for (let j = 0; j <= 3; j++) { const u = j / 3, x = q.x0 + (q.x1 - q.x0) * u + .5, y = q.y0 + (q.y1 - q.y0) * u + .62; card(x, y, .55, .95, Cd.streak, 11, .8 * al, j % 2 ? Cd.hot : Cd.seam, 0); } }
    for (const q of F.shards) if (q.on) card(q.x + .5, q.y + .62, .5, 1, q.half * .6, 11, .9, Cd.seam, 0);
    for (const q of F.globs) { if (!q.on || q.delay > 0) continue; const k = Math.min(1, q.t / (q.total || 1)), x = q.fx + (q.tx - q.fx) * k + .5, y = q.fy + (q.ty - q.fy) * k + .62, z = Math.sin(Math.PI * k) * 1.6 + (1 - k) * 1.8 + .1;
      card(x, y, z, z + Cd.glob * 2, Cd.glob, 0, 1, Cd.acid, 0); }
    const hide = Number(e.queenHide) || 0;
    if (hide > .02 && !reduce) { const z0 = (Number(e.queenAir) || 0) + .4;
      for (let i = 0; i < 10; i++) { const a = i * 2.39996 + t * (.6 + (i % 3) * .2), r = .3 + hide * (.4 + (i % 4) * .15); card(e.x + .5 + Math.cos(a) * r, e.y + .75 + Math.sin(a) * r * .6, z0 + (i % 5) * .3, z0 + (i % 5) * .3 + Cd.shard * 2, Cd.shard, 0, Math.min(1, hide * 1.5), Cd.plateC, 0); }
      card(e.x + .5, e.y + .75, z0 - .3, z0 + 1.6, Cd.mist * hide, 11, .35 * hide, Cd.seam, 0); }
    for (const q of F.bursts) if (q.on && q.kind === 4) card(q.x + .5, q.y + .62, .9, 1.3, .2, 11, 1 - q.t / (q.total || 1), Cd.seam, 0);
  }
}
export const QUEEN_CV_MOVES = Object.keys(QUEEN.text);
