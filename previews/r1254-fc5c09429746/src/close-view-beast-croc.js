// The crocodiles in Close View (Tim, 2026-12-11): the same two beasts as their standard-view art (croc-render.ts) as solid skinned bodies on
// the shared beast rig (close-view-beast-rig.ts), on one skeleton and two meshes. Their spine follows the standard view's own (crocNodes:
// the tail's sway and sweep, the Augerjaw's fold), their feet stand where the standard view plants them (crocLegJoints), so the views
// agree. The Loamwake: one continuous scaled hide from snout to tail tip, olive above and muddy below, a double row of scutes running
// into the tail's crest, a heavy lower jaw with teeth, yellow eyes that blink (its log or rock disguise its own mesh). The Augerjaw:
// plated and bolted, a drill for a snout, red lenses (emissive), pistons at the jaw and the legs, a tail of separate segments ending
// in a nozzle that glows when it folds down to hover, rocket pods on its shoulders, a core light on its back (its decoy's tell). It
// follows the pose contract (croc-burrow.ts: crocState, crocPose, crocJaw, crocAir, crocFold, crocWalk, crocDisguise, crocRoll,
// crocHeading); nothing here reads attack timing or changes the game. The thrust, the laser and bursts stand up as cards
// (drawCrocCloseFx). No per-frame closures or allocation: scratch at module scope.
import { CROC_ART, CROC_NODES, CROC_FORM, crocNodes, crocLegJoints, crocAirFor, crocBlink } from "./croc-render.js?v=r1254-fc5c09429746";
import { IRON_KIND, crocHeading, crocSinkOf, crocBellyOf } from "./croc-burrow.js?v=r1254-fc5c09429746";
import { defineSkeleton, createPose, resetPose, setEuler, resolveBone, aimWorld, writeSkin, solveTwoBone, meshBuilder, clamp01, smooth, kick, TIER_DETAIL } from "./close-view-beast-rig.js?v=r1254-fc5c09429746";

const hex = (s) => parseInt(s.slice(1), 16);
const AM = CROC_ART.mire, AI = CROC_ART.iron;
const CM = Object.freeze({ top: hex(AM.top), topLight: hex(AM.topLight), side: hex(AM.side), sideDark: hex(AM.sideDark), belly: hex(AM.belly), bellyLight: hex(AM.bellyLight), bellyBand: hex(AM.bellyBand), scute: hex(AM.scute), scuteLight: hex(AM.scuteLight),
  eye: hex(AM.eye), pupil: hex(AM.pupil), lid: hex(AM.lid), mouth: hex(AM.mouth), teeth: hex(AM.teeth), claw: hex(AM.claw), log: hex(AM.log), logLight: hex(AM.logLight), logDark: hex(AM.logDark), ring: hex(AM.ring), rock: hex(AM.rock), rockLight: hex(AM.rockLight), rockDark: hex(AM.rockDark), moss: 0x6f8a3c });
const CI = Object.freeze({ top: hex(AI.top), topLight: hex(AI.topLight), side: hex(AI.side), sideDark: hex(AI.sideDark), belly: hex(AI.belly), seam: hex(AI.seam), bolt: hex(AI.bolt), piston: hex(AI.piston), pistonDark: hex(AI.pistonDark),
  lens: hex(AI.lens), drill: hex(AI.drill), drillLight: hex(AI.drillLight), drillDark: hex(AI.drillDark), core: hex(AI.core), pod: hex(AI.pod), podLight: hex(AI.podLight), hole: hex(AI.hole), mouth: hex(AI.mouth), teeth: hex(AI.teeth), claw: hex(AI.claw), nozzle: 0xbfe8ff });
const E_EYE = 1, E_CORE = 2, E_NOZZLE = 3, E_POD = 4;
// Its shape in its own units (× the game's scale): the standard view's plan (CROC_NODES) × `K` (CROC_FORM.size). The spine's centre line
// stands `mid` × each node's back height; each section `flat` × its half width tall (the tail `tail` × as tall as wide: a crocodile's
// tail is deep and narrow; the Augerjaw's a core `core` × as wide under plates `plate` × a segment long, each `plateLead` over its joint, a dorsal ridge `ridgeW` wide `ridgeUp` over them). Legs: the upper `upper`, the lower `lower` long, `legW` thick; the jaw drops `jawDrop` radians wide open. Its
// body turns to its heading at `turn` a second; a hit jolts it; dying it settles and fades over `deathMs`.
export const CROC_RIG = Object.freeze({
  closeViewScale: 1, K: CROC_FORM.size, mid: .75, flat: .5, tail: .85, upper: .12, lower: .13, legW: Object.freeze([.066, .05]), jawDrop: .62, headLift: .18, core: .62, plate: 1.12, plateLead: .05, ridgeW: .01, ridgeUp: .012,
  stallTilt: .32, nozzle: .012, nozzleTip: .05, nozzleReach: .056, nozzleR: .045, thrustAir: .25, rise: .6, plateClear: 1.5, ridge: .03, underNose: .5, turn: 5, deathMs: 1700, hitMs: 260, ease: 12, bob: .01,
});
const R = CROC_RIG, K = R.K, NN = CROC_NODES.length, TAU = Math.PI * 2;
const nz = (i) => CROC_NODES[i][2] * K * R.mid, nx = (i) => CROC_NODES[i][0] * K, nw = (i) => CROC_NODES[i][1] * K;
// The spine's bones, one per node from the hinge back (the snout is the head's), and the node each stands on.
const SPINE = Object.freeze([["head", 3], ["neck", 4], ["chest", 5], ["body", 6], ["hip", 7], ["tail1", 8], ["tail2", 9], ["tail3", 10], ["tail4", 11], ["tail5", 12], ["tail6", 13]]);
const LEG_DEF = Object.freeze([["F", 0, "chest"], ["H", 1, "hip"]]);
const BONES = (() => { const out = [], W = {}, add = (n, p, w) => { W[n] = w; const q = p ? W[p] : [0, 0, 0]; out.push({ name: n, parent: p, at: [w[0] - q[0], w[1] - q[1], w[2] - q[2]] }); };
  add("body", null, [nx(6), 0, nz(6)]); add("chest", "body", [nx(5), 0, nz(5)]); add("neck", "chest", [nx(4), 0, nz(4)]); add("head", "neck", [nx(3), 0, nz(3)]);
  add("jaw", "head", [nx(3), 0, nz(3) - nw(3) * R.flat * .55]); add("drill", "head", [nx(1), 0, nz(1)]);
  for (const [s, k] of [["L", -1], ["R", 1]]) add("eye" + s, "head", [nx(2), k * nw(2) * .55, nz(2) + nw(2) * R.flat * .75]);
  add("hip", "body", [nx(7), 0, nz(7)]); for (let i = 1; i <= 6; i++) add("tail" + i, i === 1 ? "hip" : "tail" + (i - 1), [nx(7 + i), 0, nz(7 + i)]);
  for (const [s, k] of [["L", -1], ["R", 1]]) add("pod" + s, "chest", [nx(5) - .03, k * nw(5) * .5, nz(5) + nw(5) * R.flat + .03]);
  for (const [f, i, par] of LEG_DEF) for (const [s, k] of [["L", -1], ["R", 1]]) { const [ni, out, fwd] = CROC_FORM.legs[i], hip = [nx(ni) + fwd * K, k * nw(ni) * out, nz(ni) - nw(ni) * R.flat * .35];
    add(`up${f}${s}`, par, hip); add(`low${f}${s}`, `up${f}${s}`, [hip[0], hip[1] + k * R.upper, hip[2]]); }
  return out; })();
export const CROC_SKELETON = defineSkeleton(BONES);
const B = CROC_SKELETON.index;
const MESHES = new Map();
// Its four legs (front and hind, a side each), for the tests and the pose.
export const CROC_LEGS = Object.freeze(LEG_DEF.flatMap(([f, i, par]) => [["L", -1], ["R", 1]].map(([s, k]) => Object.freeze({ i, side: k, top: `up${f}${s}`, low: `low${f}${s}`, parent: par }))));
// A spine section's bones: each node on its own bone, blended half way toward the next bone between nodes.
const BONE_AT = ["head", "head", "head", "head", "neck", "chest", "body", "hip", "tail1", "tail2", "tail3", "tail4", "tail5", "tail6"];
const secBones = (i) => i <= 2 ? ["head", "head", 0] : i === 3 ? ["head", "neck", .3] : [BONE_AT[i], BONE_AT[i], 0];

// ---------------------------------------------------------------- the meshes
function hide(M, C, tier, iron) {
  const low = tier === "low", step = low ? 2 : 1, S = [];
  for (let i = 0; i < NN; i += i >= 7 ? step : 1) { const tail = i >= 8, rx = nw(i) * (tail ? .82 : 1), rz = nw(i) * (tail ? R.tail : R.flat) * (i <= 2 ? .8 : 1);
    S.push({ at: [nx(i), 0, nz(i) + (i <= 2 ? -nw(i) * .12 : 0)], rx: i === NN - 1 ? 0 : rx, rz: i === NN - 1 ? 0 : rz, bones: secBones(i) }); if (i === NN - 1) break; }
  if (S[S.length - 1].rx !== 0) S.push({ at: [nx(NN - 1), 0, nz(NN - 1)], rx: 0, rz: 0, bones: ["tail6", "tail6", 0] });
  S.unshift({ at: [nx(0) + .02, 0, nz(0) - nw(0) * .1], rx: 0, rz: 0, bones: ["head", "head", 0] });
  M.color(C.top).loft({ sections: S, seg: low ? 8 : tier === "full" ? 16 : 12, minSeg: 6, caps: false,
    tone: (i, k, st) => st < -.35 ? (iron ? C.belly : (k % 2 ? C.belly : C.bellyLight)) : st < .1 ? (iron ? C.side : C.side) : (iron ? (i % 2 ? C.top : C.topLight) : (k % 3 === 0 ? C.topLight : C.top)) });
}
// The lower jaw (on its own bone): a wedge under the skull, its mouth's floor dark red, teeth along it.
function lowerJaw(M, C, tier, iron) {
  const j0 = 3, sec = []; for (let i = j0; i >= 0; i--) sec.push({ at: [nx(i) + (i === 0 ? .01 : 0), 0, nz(3) - nw(3) * R.flat * .55 - (i === 0 ? .01 : 0)], rx: nw(i) * .92 * (i === 0 ? .55 : 1), rz: nw(i) * .26, bones: ["jaw", "jaw", 0] });
  M.color(iron ? C.side : C.side).loft({ sections: sec, seg: tier === "low" ? 6 : 10, minSeg: 6, tone: (i, k, st) => st > .3 ? C.mouth : st < -.2 ? (iron ? C.belly : C.bellyLight) : C.side });
  if (tier === "low") return; M.bone("head");
  for (const k of [-1, 1]) for (let i = .4; i <= 2.6; i += tier === "full" ? .45 : .9) { const a = Math.floor(i), f = i - a, x = nx(a) + (nx(a + 1) - nx(a)) * f, w = nw(a) + (nw(a + 1) - nw(a)) * f, z = nz(a) - w * R.flat * .55;
    M.bone("head").color(C.teeth).lathe({ at: [x - nx(3), k * w * .82, z - nz(3) - .005], F: [0, 0, -1], rings: [[0, .012], [.03, 0]], seg: 4, smooth: false });
    M.bone("jaw").color(C.teeth).lathe({ at: [x - nx(3), k * w * .78, z - (nz(3) - nw(3) * R.flat * .55) + .012], F: [0, 0, 1], rings: [[0, .011], [.026, 0]], seg: 4, smooth: false }); }
}
// A leg: thigh and shin one tapering skin from the flank out (bind: straight out to its side), the foot splayed with claws.
function leg(M, C, L, tier, iron) {
  const k = L.side, top = L.top, low = L.low, h = CROC_SKELETON.bindWorld, ti = B[top] * 3, x = h[ti], y = h[ti + 1], z = h[ti + 2], W = R.legW, U = R.upper, Lw = R.lower;
  M.color(iron ? C.sideDark : C.side).loft({ seg: tier === "low" ? 5 : 8, minSeg: 5, sections: [
    { at: [x, y - k * .04, z + .01], rx: W[0] * 1.3, rz: W[0] * 1.2, bones: [L.parent, top, .5] }, { at: [x, y + k * U * .45, z], rx: W[0], rz: W[0] * .9, bones: [top, top, 0] },
    { at: [x, y + k * U, z], rx: W[0] * .8, rz: W[0] * .75, bones: [top, low, .5] }, { at: [x, y + k * (U + Lw * .55), z], rx: W[1], rz: W[1] * .9, bones: [low, low, 0] },
    { at: [x, y + k * (U + Lw), z], rx: W[1] * .7, rz: W[1] * .6, bones: [low, low, 0] }], tone: (i, kk, st) => st < -.3 ? (iron ? C.belly : C.belly) : iron ? C.sideDark : C.side });
  M.bone(low); const fy = k * Lw;
  M.color(iron ? C.sideDark : C.sideDark).ellipsoid({ at: [.02, fy, -.01], radius: [.05, .035, .018], rings: 2, seg: tier === "low" ? 5 : 7 });
  if (tier !== "low") for (const a of [-.55, 0, .55]) M.color(C.claw).lathe({ at: [.03 + Math.cos(a) * .04, fy + k * Math.abs(Math.sin(a)) * .02 + Math.sin(a) * .03, -.015], F: [Math.cos(a), Math.sin(a) * .6, -.2], rings: [[0, .01], [.035, 0]], seg: 4, smooth: false });
  if (iron) { M.bone(top).color(C.piston).lathe({ at: [0, k * U * .15, .03], F: [0, k, 0], rings: [[0, .012], [U * .75, .012]], seg: 5 }); M.color(CI.bolt).ellipsoid({ at: [0, k * U, .012], radius: [.022, .022, .022], rings: 2, seg: 6 }); }
}
// The Loamwake's back: two rows of scutes to the hips, one crest down the tail; rows of studs between.
function scutes(M, tier) {
  if (tier === "low") return; const C = CM, every = tier === "full" ? 1 : 2;
  for (let i = 4, n = 0; i <= 12; i++, n++) { if (n % every) continue; const twin = i < 8, bone = BONE_AT[i], top = nz(i) + nw(i) * (i >= 8 ? R.tail : R.flat), tall = (twin ? .045 : .06 - (i - 8) * .008);
    for (const v of twin ? [-.36, .36] : [0]) M.bone(bone).color(n % 2 ? C.scuteLight : C.topLight).box({ at: [0, v * nw(i), top - nz(i) - .004], size: [.034, .016, tall * .55], bevel: .3, taper: .65 });
    if (twin && tier === "full") for (const v of [-.7, .7]) M.bone(bone).color(C.sideDark).ellipsoid({ at: [0, v * nw(i), top - nz(i) - .02], radius: [.022, .016, .01], rings: 2, seg: 5 }); }
}
// Eyes (on their bones: a blink shrinks them, the lids on the head close over), nostrils on the snout.
function eyes(M, C, tier, iron) {
  for (const s of ["L", "R"]) { const k = s === "L" ? -1 : 1;
    M.bone("head").color(iron ? C.seam : C.lid).ellipsoid({ at: [nx(2) - nx(3), k * nw(2) * .55, nz(2) + nw(2) * R.flat * .7 - nz(3)], radius: [.032, .03, .022], rings: 3, seg: tier === "low" ? 6 : 8 });
    M.bone("eye" + s).color(iron ? C.lens : C.eye, E_EYE).ellipsoid({ at: [0, 0, .006], radius: [.026, .024, .02], rings: 3, seg: tier === "low" ? 6 : 8 });
    if (!iron && tier !== "low") M.color(C.pupil).ellipsoid({ at: [.012, 0, .01], radius: [.008, .007, .016], rings: 2, seg: 5 }); }
  if (!iron && tier !== "low") for (const k of [-1, 1]) M.bone("head").color(C.sideDark).ellipsoid({ at: [nx(0) - nx(3) - .02, k * .025, nz(0) - nz(3) + .02], radius: [.012, .01, .008], rings: 2, seg: 5 });
}
function buildMire(tier) {
  const M = meshBuilder(CROC_SKELETON, TIER_DETAIL[tier]);
  hide(M, CM, tier, false); lowerJaw(M, CM, tier, false); scutes(M, tier); eyes(M, CM, tier, false);
  for (const L of CROC_LEGS) leg(M, CM, L, tier, false);
  return M.done();
}
// The Augerjaw: plates over the hide, bolts, the drill, pods, the core light, a segmented tail ending in its nozzle.
function buildIron(tier) {
  const M = meshBuilder(CROC_SKELETON, TIER_DETAIL[tier]), C = CI, low = tier === "low", full = tier === "full";
  // the hide to the hips (its tail is separate segments)
  const S = [{ at: [nx(1), 0, nz(1)], rx: 0, rz: 0, bones: ["head", "head", 0] }]; for (let i = 1; i <= 8; i++) S.push({ at: [nx(i), 0, nz(i)], rx: nw(i), rz: nw(i) * R.flat, bones: secBones(i) });
  S.push({ at: [nx(8) - .03, 0, nz(8)], rx: 0, rz: 0, bones: ["tail1", "tail1", 0] });
  M.color(C.top).loft({ sections: S, seg: low ? 6 : 8, minSeg: 6, tone: (i, k, st) => st < -.35 ? C.belly : st < .2 ? C.side : (i % 2 ? C.top : C.topLight) });
  lowerJaw(M, C, tier, true);
  // armour plates along its back (bevelled boxes), bolts at their corners
  for (const [bone, i] of [["neck", 4], ["chest", 5], ["body", 6], ["hip", 7]]) { const w = nw(i), top = nz(i) + w * R.flat;
    M.bone(bone).color(C.topLight).box({ at: [0, 0, top - nz(i) + .004], size: [.07, w * .62, .016], bevel: .3, taper: .1 });
    if (!low) for (const v of [-1, 1]) for (const f of [-1, 1]) M.color(C.bolt).ellipsoid({ at: [f * .055, v * w * .5, top - nz(i) + .022], radius: [.008, .008, .006], rings: 2, seg: 4 });
    if (full) for (const v of [-1, 1]) M.color(C.seam).box({ at: [0, v * w * .86, -.01], size: [.075, .012, w * R.flat * .6], bevel: 0 }); }
  // the tail: one armoured tail, a jointed core (a skinned sleeve from the hips to the nozzle, so it bends without a gap at every stage
  // of its fold) under six plated drums, each a little smaller and lapping over the next; its tip a nozzle (glowing when it hovers)
  { const T = [{ at: [nx(8) + .03, 0, nz(8)], rx: nw(8) * R.core, rz: nw(8) * R.core * R.tail, bones: ["tail1", "tail1", 0] }];
    for (let n = 8; n <= 13; n++) T.push({ at: [nx(n), 0, nz(n)], rx: Math.max(.022, nw(n) * R.core), rz: Math.max(.022, nw(n) * R.core) * R.tail, bones: ["tail" + (n - 7), "tail" + (n - 7), 0] });
    T.push({ at: [nx(13) - .03, 0, nz(13)], rx: 0, rz: 0, bones: ["tail6", "tail6", 0] }); M.color(C.pistonDark).loft({ sections: T, seg: low ? 6 : 8, minSeg: 6 });
    // and a dorsal ridge riding over the plates, one line from the hips to the nozzle (skinned the same way)
    if (!low) { const D = []; for (let n = 8; n <= 12; n++) D.push({ at: [nx(n) + (n === 8 ? .02 : 0), 0, nz(n) + (nw(n) * .85 + .012) * R.tail + R.ridgeUp], rx: R.ridgeW, rz: R.ridgeUp * 1.6, bones: ["tail" + (n - 7), "tail" + (n - 7), 0] });
      D.push({ at: [nx(13) + .02, 0, nz(13) + .03], rx: 0, rz: 0, bones: ["tail6", "tail6", 0] }); M.color(C.seam).loft({ sections: D, seg: 6, minSeg: 6 }); } }
  for (let i = 1; i <= 5; i++) { const n = 7 + i, w = nw(n) * .85 + .012, gap = nx(n) - nx(n + 1), len = gap * R.plate;
    M.bone("tail" + i).color(i % 2 ? C.top : C.topLight).box({ at: [-len * .5 + gap * R.plateLead, 0, 0], size: [len * .5, w, w * R.tail], bevel: .25, taper: .2 });
    if (!low) M.color(C.seam).box({ at: [-gap * .02, 0, 0], size: [.012, w * .7, w * R.tail * .7], bevel: 0 }); }
  M.bone("tail6").color(C.pistonDark).lathe({ at: [-.01, 0, 0], F: [-1, 0, 0], rings: [[0, .035], [.03, .045], [.045, .04]], seg: low ? 6 : 8 });
  M.color(C.nozzle, E_NOZZLE).ellipsoid({ at: [-.05, 0, 0], radius: [.006, .032, .032], rings: 2, seg: low ? 6 : 8 });
  // the drill (its snout): a cone of bands, spinning on its bone
  const DL = nx(0) - nx(1) + .1, bands = low ? 3 : 6; for (let b = 0; b < bands; b++) { const u0 = b / bands, u1 = (b + 1) / bands, r0 = .075 * (1 - u0), r1 = .075 * (1 - u1);
    M.bone("drill").color(b % 2 ? C.drillDark : C.drill).lathe({ at: [DL * u0 - .02, 0, 0], F: [1, 0, 0], rings: [[0, r0], [DL * (u1 - u0), r1]], seg: low ? 6 : 8, smooth: false, phase: b * .4, caps: b === 0 }); }
  // the jaw's pistons, either side of the hinge
  for (const k of [-1, 1]) M.bone("head").color(C.piston).lathe({ at: [-.02, k * nw(3) * 1.02, -.01], F: [.8, 0, -.6], rings: [[0, .014], [.08, .012]], seg: 5 });
  // rocket pods on the shoulders: boxes with tube mouths (glowing when they fire)
  for (const s of ["L", "R"]) { M.bone("pod" + s).color(C.pod).box({ at: [0, 0, 0], size: [.07, .04, .028], bevel: .3 });
    for (const [a, b] of [[.03, -.016], [.03, .016], [-.01, -.016], [-.01, .016]]) M.color(C.hole, E_POD).ellipsoid({ at: [a + .04, b, .015], radius: [.004, .011, .011], rings: 2, seg: low ? 4 : 6 }); }
  // the core light on its back
  M.bone("body").color(C.seam).lathe({ at: [-.03, 0, nw(6) * R.flat + .012], F: [0, 0, 1], U: [1, 0, 0], rings: [[0, .045], [.012, .04]], seg: low ? 6 : 10 });
  M.color(C.core, E_CORE).ellipsoid({ at: [-.03, 0, nw(6) * R.flat + .026], radius: [.03, .03, .012], rings: 2, seg: low ? 6 : 8 });
  eyes(M, C, tier, true);
  for (const L of CROC_LEGS) leg(M, C, L, tier, true);
  return M.done();
}
// The Loamwake's disguises, on the same skeleton: a log (bark, the cut end's rings, a branch stub) and a rock (lumps, moss); its eyes
// on their bones on top, blinking (the tell).
function buildLog(tier) {
  const M = meshBuilder(CROC_SKELETON, TIER_DETAIL[tier]), C = CM, low = tier === "low", S = [];
  for (let i = 1; i <= 11; i++) S.push({ at: [nx(i), 0, .11], rx: .11, rz: .1, bones: secBones(i) });
  M.color(C.log).loft({ sections: S, seg: low ? 7 : 12, minSeg: 6, tone: (i, k, st) => k % 3 === 0 ? C.logDark : st < -.4 ? C.logDark : i % 2 ? C.log : C.logLight });
  M.bone("tail4").color(C.ring).ellipsoid({ at: [nx(11) - nx(11), 0, .11 - nz(11)], radius: [.01, .1, .09], rings: 2, seg: low ? 6 : 10 });
  if (!low) M.bone("body").color(C.log).lathe({ at: [0, .09, .12 - nz(6)], F: [.4, 1, .5], rings: [[0, .035], [.12, .02]], seg: 6 });
  for (const s of ["L", "R"]) M.bone("eye" + s).color(C.eye, E_EYE).ellipsoid({ at: [0, 0, -.03], radius: [.022, .02, .016], rings: 3, seg: 6 });
  return M.done();
}
function buildRock(tier) {
  const M = meshBuilder(CROC_SKELETON, TIER_DETAIL[tier]), C = CM, low = tier === "low";
  for (const [bone, r, z, c] of [["body", [.36, .3, .2], .08, C.rock], ["chest", [.22, .22, .16], .06, C.rockLight], ["hip", [.25, .22, .15], .05, C.rockDark], ["tail2", [.17, .15, .1], .03, C.rock], ["head", [.18, .16, .11], .02, C.rockDark]])
    M.bone(bone).color(c).ellipsoid({ at: [0, 0, z - CROC_SKELETON.bindWorld[B[bone] * 3 + 2]], radius: r, rings: low ? 3 : 5, seg: low ? 6 : 10 });
  if (!low) for (const [bone, a, b] of [["body", .1, .15], ["chest", -.05, -.12]]) M.bone(bone).color(C.moss).ellipsoid({ at: [a, b, .25 - CROC_SKELETON.bindWorld[B[bone] * 3 + 2]], radius: [.07, .05, .02], rings: 2, seg: 6 });
  for (const s of ["L", "R"]) M.bone("eye" + s).color(C.eye, E_EYE).ellipsoid({ at: [0, 0, -.02], radius: [.022, .02, .016], rings: 3, seg: 6 });
  return M.done();
}
const BUILD = { mire: buildMire, iron: buildIron, log: buildLog, rock: buildRock };
export function crocMesh(tier = "full", look = "mire") { const key = `${look}:${tier}`; let m = MESHES.get(key); if (!m) { m = (BUILD[look] || buildMire)(tier); MESHES.set(key, m); } return m; }
export const mireCrocMesh = (tier = "full") => crocMesh(tier, "mire");
export const ironCrocMesh = (tier = "full") => crocMesh(tier, "iron");
// Which mesh it wears now: its body, or (the Loamwake in disguise) a log or a rock.
export function crocLook(e) { return e?.kind === IRON_KIND ? "iron" : e?.crocDisguise === "log" || e?.crocDisguise === "rock" ? e.crocDisguise : "mire"; }

const SAMPLED = new WeakMap(); // each crocodile's last Close View frame (weak: gone with it), for its thrust beam's cards
export function createCrocTrack(kind = "mireCroc") {
  return { pose: createPose(CROC_SKELETON), at: NaN, yaw: NaN, deathAt: null, hitAt: -Infinity, hp: NaN, jaw: 0, swing: 0, fold: 0, air: 0, nodes: new Float64Array(NN * 4),
    frame: { kind, tier: "full", mesh: null, skin: null, boneCount: CROC_SKELETON.count, alpha: 1, hit: 0, emitK: new Float32Array(4), emitA: new Float32Array(4),
      x: 0, y: 0, z: 0, yaw: 0, scale: 1, shadow: 1, air: 0, phase: "", contact: 0, cloud: false, nozzle: new Float64Array(3), thrust: 0, sampledAt: -Infinity } };
}
const H = new Float64Array(3), T = new Float64Array(3), J = new Float64Array(3), POLE = new Float64Array(3), HP = { x: 0, y: 0, z: 0 }, KN = { x: 0, y: 0, z: 0 }, FT = { x: 0, y: 0, z: 0 };
const EYES = Object.freeze([B.eyeL, B.eyeR]), PODS = Object.freeze([B.podL, B.podR]), SPINE_I = Int16Array.from(SPINE.map(([n]) => B[n])), SPINE_ORDER = Object.freeze([2, 1, 0, 4, 5, 6, 7, 8, 9, 10]); // parents first
const swingOf = (e) => e.crocPose === "tailL" ? -1 : e.crocPose === "tailR" ? 1 : e.crocPose === "tailWind" ? .35 : 0;
// A spine bone's direction (in the body's frame) now: forward bones (node <= 6) point from their node to the one ahead, tail bones from
// the node behind to theirs (their child lies behind them). Its pitch is measured against the bind's own slope, the fold's drop
// unscaled (a folded tail keeps its length).
const zAt = (N, i, k) => CROC_NODES[i][2] * k * R.mid + (N[i * 4 + 2] - CROC_NODES[i][2] * k);
const pairOf = (node) => node <= 6 ? [node - 1, node] : node >= NN - 1 ? [node - 1, node] : [node, node + 1];
function segYaw(N, node, k) { const [a, b] = pairOf(node); return Math.atan2(N[a * 4 + 1] - N[b * 4 + 1], N[a * 4] - N[b * 4]); }
function segPitch(N, node, k) { const [a, b] = pairOf(node), h = Math.hypot(N[a * 4] - N[b * 4], N[a * 4 + 1] - N[b * 4 + 1]), hb = (CROC_NODES[a][0] - CROC_NODES[b][0]) * k;
  return -(Math.atan2(zAt(N, a, k) - zAt(N, b, k), h) - Math.atan2((CROC_NODES[a][2] - CROC_NODES[b][2]) * k * R.mid, hb)); }
// Folding, how far its body must rise to stand on its tail: each tail bone (its plate's depth, × `plateClear`) and the nozzle (`nozzleR`
// round, its end `nozzleReach` out) kept `nozzle` above the ground, measured on the posed tail.
function foldStand(P, ground, S) { let up = 0;
  for (let n = 8; n < NN; n++) { const b = SPINE_I[n - 3], z = P.wp[b * 3 + 2] - ground;
    if (n < NN - 1) { up = Math.max(up, ((nw(n) * .85 + .012) * R.tail * R.plateClear + .01) * S - z); continue; }
    const ax = P.wr[b * 9 + 2] / S, side = Math.sqrt(Math.max(0, 1 - ax * ax)); // the nozzle: its end (pointing down) or its flank (lying along the ground)
    up = Math.max(up, (R.nozzle + R.nozzleR * side) * S - (z - ax * S * R.nozzleReach)); }
  return up; }
const easeTo = (dt, reduce, cur, to, rate) => reduce || !(dt > 0) ? to : cur + (to - cur) * Math.min(1, dt * rate);
export function sampleCroc(tr, e, env) {
  const now = env.now, reduce = !!env.reduce, S = Math.max(.25, Math.min(4, Number(env.scale) || 1)), dead = !!env.dead, iron = e.kind === IRON_KIND;
  const dt = Number.isFinite(tr.at) ? Math.min(.1, Math.max(0, (now - tr.at) / 1000)) : 0; tr.at = now;
  if (dead && tr.deathAt == null) tr.deathAt = now; if (!dead) tr.deathAt = null; const death = tr.deathAt == null ? 0 : (now - tr.deathAt) / R.deathMs; if (death >= 1) return null;
  const h = crocHeading(e), aim = Math.atan2(h.y, h.x); if (!Number.isFinite(tr.yaw)) tr.yaw = aim; if (!dead) tr.yaw += Math.atan2(Math.sin(aim - tr.yaw), Math.cos(aim - tr.yaw)) * Math.min(1, reduce ? 1 : dt * R.turn);
  const yaw = tr.yaw, cf = Math.cos(yaw), sf = Math.sin(yaw), t = reduce ? 0 : now / 1000;
  if (!dead && Number.isFinite(tr.hp) && e.hp < tr.hp) tr.hitAt = now; tr.hp = e.hp;
  const hitK = (now - tr.hitAt) < R.hitMs ? kick((now - tr.hitAt) / 1000, 16, 10) : 0;
  tr.jaw = easeTo(dt, reduce, tr.jaw, clamp01(Number(e.crocJaw) || 0), e.crocPose === "bite" || e.crocPose === "jawsUp" ? 26 : R.ease); tr.swing = easeTo(dt, reduce, tr.swing, swingOf(e), e.crocPose === "tailL" || e.crocPose === "tailR" ? 22 : 9);
  tr.fold = easeTo(dt, reduce, tr.fold, iron ? clamp01(Number(e.crocFold) || 0) : 0, 9); tr.air = easeTo(dt, reduce, tr.air, Math.max(0, Number(e.crocAir) || 0), 14);
  const sink = crocSinkOf(e), belly = iron ? crocBellyOf(e) : Math.max(crocBellyOf(e), smooth(death * 2.5)), roll = Number(e.crocRoll) || 0, look = crocLook(e), still = look !== "mire" && look !== "iron";
  const slump = iron && (e.crocDisguise === "decoy" || e.crocState === "flip" || dead) ? 1 : 0, walking = (e.crocFx?.moving || 0) > .002 && !reduce ? 1 : 0;
  // the spine: the standard view's (the tail's sway and sweep, the fold), in tiles at this scale
  const k = K * S, N = crocNodes(e, k, t, tr.swing, tr.fold, walking, 0, tr.nodes);
  const stall = iron && e.crocState === "flip" && !dead ? 1 : 0, flip = belly * Math.PI, rolled = flip + roll + stall * R.stallTilt; // knocked down: the Augerjaw lists onto one side
  // folding its tail down into a thruster it rises onto it (its nozzle never under the ground); under the ground only its scutes' tips,
  // its eyes and its snout show (the terrain's depth hides the rest: its head tips up, R.underNose)
  const airUp = tr.air * (1 - (1 - R.rise) * smooth(tr.fold)); // folded, its thrust lifts it `rise` × its air above where it stands on its tail
  const bodyZ = env.z + nz(6) * S - sink * ((nz(6) + nw(6) * R.flat) * S - R.ridge * S) + belly * nw(6) * R.flat * S * .4 - slump * .04 * S + (reduce || still ? 0 : R.bob * Math.sin(t * 1.6)) * S;
  const P = tr.pose; resetPose(P);
  // the body (its middle) turned to its heading, rolled when it is on its back; then each spine bone turned (relative to its parent)
  // along the standard view's spine: forward bones toward the node ahead, tail bones away from the node behind
  setEuler(P, B.body, yaw, -.06 * hitK, rolled); P.scl[B.body] = S;
  resolveBone(P, B.body, env.x - CROC_SKELETON.bind[B.body * 3], env.y - CROC_SKELETON.bind[B.body * 3 + 1], bodyZ - CROC_SKELETON.bind[B.body * 3 + 2]);
  for (const n of SPINE_ORDER) { const [name, node] = SPINE[n], i = SPINE_I[n];
    let yA = 0, pA = 0;
    if (name !== "head") { yA = segYaw(N, node, k); pA = segPitch(N, node, k); }
    const par = n === 0 ? 1 : n <= 3 ? n + 1 : n === 4 ? 3 : n - 1, yP = SPINE[par][0] === "body" ? 0 : segYaw(N, SPINE[par][1], k), pP = SPINE[par][0] === "body" ? 0 : segPitch(N, SPINE[par][1], k);
    setEuler(P, i, name === "head" ? -segYaw(N, 4, k) : yA - yP, name === "head" ? -tr.jaw * R.headLift - segPitch(N, 4, k) : pA - pP - (name === "neck" ? sink * R.underNose : 0), 0); resolveBone(P, i); }
  // folding its tail down it rises onto it (measured on the posed tail: every plate and the nozzle above the ground at every stage), then
  // its thrust lifts it; the body and spine placed again that much higher
  const stand = iron && tr.fold > .01 && !still ? foldStand(P, env.z, S) : 0, lift = stand + airUp;
  if (lift > 0) { resolveBone(P, B.body, env.x - CROC_SKELETON.bind[B.body * 3], env.y - CROC_SKELETON.bind[B.body * 3 + 1], bodyZ + lift - CROC_SKELETON.bind[B.body * 3 + 2]); for (const n of SPINE_ORDER) resolveBone(P, SPINE_I[n]); }
  setEuler(P, B.jaw, 0, tr.jaw * R.jawDrop, 0); resolveBone(P, B.jaw);
  // the drill spins (fast as it drills or charges); the eyes blink (the Loamwake) or dim (the Augerjaw powered down)
  const spin = reduce ? 0 : t * (e.crocPose === "drill" || e.crocPose === "drillWind" || e.crocState === "under" ? 26 : 2.5);
  setEuler(P, B.drill, 0, 0, spin); P.scl[B.drill] = iron ? 1 : 1e-3; resolveBone(P, B.drill);
  const blink = reduce ? 0 : crocBlink(e, t);
  for (const i of EYES) { P.scl[i] = iron ? 1 : Math.max(.08, 1 - blink * .92); resolveBone(P, i); }
  // the pods tip up when they fire
  const pods = iron && (e.crocPose === "podsOpen" || e.crocPose === "pods" || e.crocPose === "hoverPods") ? 1 : 0;
  for (const i of PODS) { setEuler(P, i, 0, -.55 * pods, 0); P.scl[i] = iron ? 1 : 1e-3; resolveBone(P, i); }
  // the legs: on its feet, each foot where the standard view plants it (crocLegJoints); flipped, rolling, swimming, hovering or slumped,
  // posed from the body (up in the air on its back, tucked along its sides under the ground, dangling in a hover, splayed flat)
  crocAirFor(0);
  const grounded = !still && flip + roll === 0 && sink < .3 && lift < .05 && !slump;
  for (const L of CROC_LEGS) { const top = B[L.top], low = B[L.low]; resolveBone(P, top); H[0] = P.wp[top * 3]; H[1] = P.wp[top * 3 + 1]; H[2] = P.wp[top * 3 + 2];
    if (grounded) { crocLegJoints(e, N, k, L.i, L.side, walking, 0, t, HP, KN, FT);
      T[0] = env.x + cf * FT.x - sf * FT.y; T[1] = env.y + sf * FT.x + cf * FT.y; T[2] = env.z + FT.z;
      POLE[0] = (L.i === 0 ? -cf : cf) * .5 - sf * L.side; POLE[1] = (L.i === 0 ? -sf : sf) * .5 + cf * L.side; POLE[2] = 1.2;
      solveTwoBone(H, T, R.upper * S, R.lower * S, POLE, J);
      aimWorld(P, top, L.side > 0 ? 1 : -2, J[0] - H[0], J[1] - H[1], J[2] - H[2], cf, sf, 0); resolveBone(P, top);
      aimWorld(P, low, L.side > 0 ? 1 : -2, T[0] - J[0], T[1] - J[1], T[2] - J[2], cf, sf, 0); resolveBone(P, low); }
    else { // a leg runs along its side axis (±r): a roll about f raises or lowers it, a yaw sweeps it fore or aft
      const k2 = L.side, tuck = sink >= .3, dang = lift >= .05, back = flip + roll !== 0, wig = reduce || !back ? 0 : Math.sin(t * 9 + L.i * 2 + L.side) * .25;
      const yawT = slump ? 0 : tuck ? k2 * .95 : back ? k2 * (L.i ? .2 : -.2) : dang ? k2 * (L.i ? .25 : -.25) : 0, rollT = slump ? .05 : tuck ? -.25 : back ? -(1 + wig) : dang ? -1.05 : -.3, rollL = slump ? -.1 : tuck ? -.2 : back ? -.5 : dang ? -.35 : -.3;
      setEuler(P, top, yawT, 0, k2 * rollT); resolveBone(P, top); setEuler(P, low, 0, 0, k2 * rollL); resolveBone(P, low); }
    if (still) { P.scl[top] = 1e-3; resolveBone(P, top); resolveBone(P, low); } }
  writeSkin(P);
  const F = tr.frame, decoy = e.crocDisguise === "decoy" || e.crocPose === "reboot";
  F.emitK[0] = dead || (iron && (decoy || e.crocState === "flip")) ? 0 : iron ? .95 : .25; F.emitK[1] = iron ? (decoy ? .5 + .5 * Math.sin(t * 6) : .55) : 0; F.emitK[2] = iron ? tr.fold : 0; F.emitK[3] = pods ? .9 : 0; F.emitA.fill(1);
  F.kind = e.kind; F.tier = env.tier || "full"; F.mesh = crocMesh(F.tier, look); F.skin = P.skin; F.alpha = (e.fleeFade != null ? clamp01(e.fleeFade) : 1) * (dead ? 1 - clamp01((death - .7) / .3) : 1); F.hit = clamp01(Number(e.hitFlash) || 0) * .8;
  // its nozzle (the folded tail's tip, in the world; its height above the ground) and its thrust, for the beam's cards (drawCrocCloseFx)
  { const o = B.tail6 * 3, r = B.tail6 * 9, Z = F.nozzle; Z[0] = P.wp[o] - P.wr[r] * R.nozzleTip; Z[1] = P.wp[o + 1] - P.wr[r + 1] * R.nozzleTip; Z[2] = Math.max(0, P.wp[o + 2] - P.wr[r + 2] * R.nozzleTip - env.z);
    F.thrust = iron && !dead && !decoy && e.crocState !== "flip" ? clamp01((tr.fold - .5) * 2) * clamp01(tr.air / R.thrustAir) : 0; F.sampledAt = now; if (SAMPLED.get(e) !== F) SAMPLED.set(e, F); }
  F.x = env.x; F.y = env.y; F.z = env.z; F.yaw = yaw; F.scale = S; F.air = tr.air; F.shadow = sink > .5 ? .3 : 1; F.phase = e.crocPose || e.crocState || "rest"; F.contact = 0; F.cloud = false;
  return F;
}

// ---------------------------------------------------------------- what stands up off the ground: cards
// The thrust beam under a hover (from its nozzle to the ground), the laser's beam, rockets falling onto their marks, earth and sparks.
export const CROC_CARDS = Object.freeze({ thrust: 0xa6dcff, thrustHot: 0xeefaff, laser: 0xff5a30, laserHot: 0xfff0d8, earth: 0x7a5a3a, spark: 0xffe08a, rocket: 0x5d646c, flame: 0xffb050, laserZ: .2 });
// The thrust beam: from the folded tail's nozzle straight down to the ground, a cone of light (cards stacked, narrow at the nozzle and
// widening to the ground, a white-hot core) and a splash of heat where it meets the ground; the standard view's beam (croc-render.ts drawThrust).
// Where its body was drawn this frame, from that body's nozzle; otherwise from the standard view's spine. Reduced motion: steady.
export const CROC_BEAM = Object.freeze({ layers: Object.freeze([[0, .35, .2, .3], [0, .7, .12, .45], [0, 1, .065, .8]]), core: .03, coreA: .75, splash: .34, splashZ: .07, splashA: .5, flicker: .12, rate: 40, stale: 250 });
const BEAM_N = new Float64Array(NN * 4);
function thrustBeam(e, card, reduce, now, t) {
  const Cb = CROC_BEAM, Cd = CROC_CARDS, F = SAMPLED.get(e); let x, y, top, k;
  if (F && Math.abs(now - F.sampledAt) <= Cb.stale) { k = F.thrust; x = F.nozzle[0]; y = F.nozzle[1]; top = F.nozzle[2]; }
  else { const air = Number(e.crocAir) || 0, fold = clamp01(Number(e.crocFold) || 0); k = clamp01((fold - .5) * 2) * clamp01(air / R.thrustAir); if (!(k > 0)) return;
    const S = Math.max(.6, Number(e.scale) || 1.3), N = crocNodes(e, K * S, 0, 0, fold, 0, 0, BEAM_N), h = crocHeading(e), j = (NN - 1) * 4;
    x = e.x + .5 + h.x * N[j] - h.y * N[j + 1]; y = e.y + .7 + h.y * N[j] + h.x * N[j + 1]; top = air + crocFoldStandAt(N, S) + N[j + 2] * R.mid; }
  if (!(k > 0) || !(top > .02)) return;
  const fl = reduce ? 1 : 1 - Cb.flicker + Cb.flicker * Math.sin(t * Cb.rate);
  for (const [z0, z1, w, a] of Cb.layers) card(x, y, top * z0, top * z1, w * fl, 11, a * k, Cd.thrust, 0);
  card(x, y, 0, top, Cb.core, 11, Cb.coreA * k, Cd.thrustHot, 0);
  card(x, y, 0, Cb.splashZ, Cb.splash * fl, 11, Cb.splashA * k, Cd.thrust, 0);
}
const crocFoldStandAt = (N, S) => { const j = (NN - 1) * 4; return Math.max(0, R.nozzle * S - N[j + 2] * R.mid); };
export function drawCrocCloseFx(enemies, card, reduce = false, now = 0) {
  const Cd = CROC_CARDS, t = reduce ? 0 : now / 1000;
  for (const e of enemies || []) {
    if ((e.kind !== "mireCroc" && e.kind !== "ironCroc") || e.dead) continue; const F = e.crocFx; if (!F) continue;
    if (e.kind === "ironCroc") thrustBeam(e, card, reduce, now, t);
    const b = F.beam; if (b.on && !(b.warn > 0)) { for (let i = 1; i <= 8; i++) { const d = b.len * i / 8; card(b.x + .5 + Math.cos(b.a) * d, b.y + .5 + Math.sin(b.a) * d, Cd.laserZ - .05, Cd.laserZ + .05, .2, 11, .9, i % 2 ? Cd.laser : Cd.laserHot, 0); } }
    for (const q of F.hz) { if (!q.on || q.kind !== "ring" || q.src !== "ironRockets" || !(q.warn > 0) || q.warn > .45) continue; const z = q.warn * 6; card(q.x + .5, q.y + .62, z, z + .3, .06, 0, 1, Cd.rocket, 0); card(q.x + .5, q.y + .62, z + .3, z + .5, .05, 11, .9, Cd.flame, 0); }
    for (const q of F.bursts) { if (!q.on || (q.kind !== 1 && q.kind !== 2 && q.kind !== 4)) continue; const u = q.t / (q.total || 1); card(q.x + .5, q.y + .62, 0, .35 + .55 * Math.sin(Math.PI * u), q.r * .5, q.kind === 2 ? 11 : 0, 1 - u, q.kind === 2 ? Cd.spark : q.kind === 4 ? Cd.flame : Cd.earth, 0); }
  }
}
