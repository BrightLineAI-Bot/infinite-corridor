// The Aeromantle in Close View (Tim, 2026-12-18): the same great octopus as its Standard View art, as one solid skinned body on the shared
// beast rig (close-view-beast-rig.ts). Forty bones: eight arms of four bones each (32), the mantle, the head, two eyes, the siphon, its
// jet, the beak and the laser arm's lens. Every bone is laid each frame exactly on the shared pose rig's joints (octopus-rig.ts
// octoJoints) and aimed at the next one, so the two views agree and no arm can come away: each arm is one continuous tapering skin
// blended across its four bones, with cream sucker cups down its underside (the bone's -u, turned toward the ground, or inward when it
// hangs) and blue-green lamps along its back. The mantle is a lofted egg, crimson-violet shading to oxblood with a cream underside,
// lamps round its rim and an ivory band at its base; filling, it swells (its bone's scale) into a balloon. The clean-tech parts: the
// ivory siphon with its teal rings (its jet a two-sided glow that shows only as it fires), the gold sucker plates on arms 1 and 6, and
// the laser arm's ivory sleeve with an amber glow strip and its lamp-glass lens (its halo, like the jet, an optional section).
// Emissive channels: 1 the lamps; 2 the laser (sleeve strip and lens); 3 the halos (two-sided, dithered: the jet and the lens's flare;
// drawn only while one shows); 4 the siphon's rings and the plates' glow. Meshes are built once per tier and cached; a frame writes only
// the bones. No allocation per frame. Nothing here changes timing, damage, reach or targeting.
import { OCTO } from "./great-octopus.js?v=r1370-a748e3c189a6";
import { octoHeading } from "./octopus-moves.js?v=r1370-a748e3c189a6";
import { octoJoints, createOctoStore, OCTO_JOINTS, OJ, ARM_COUNT, ARM_POINTS, OCTO_ARMS, OCTO_RIG, STORE, armJoint } from "./octopus-rig.js?v=r1370-a748e3c189a6";
import { OCTO_ART } from "./octopus-render.js?v=r1370-a748e3c189a6";
import { defineSkeleton, createPose, resetPose, setWorldAxes, resolveBone, writeSkin, meshBuilder, clamp01, kick, TIER_DETAIL } from "./close-view-beast-rig.js?v=r1370-a748e3c189a6";
import { lerpHex } from "./close-view-beast-worm.js?v=r1370-a748e3c189a6";

const hex = (s) => parseInt(String(s).slice(1), 16);
const A = OCTO_ART;
const COL = Object.freeze({ hide: hex(A.hide), hideLight: hex(A.hideLight), hideDark: hex(A.hideDark), hideDeep: hex(A.hideDeep), belly: hex(A.belly), bellyDark: hex(A.bellyDark), sucker: hex(A.sucker), suckerIn: hex(A.suckerIn),
  lamp: hex(A.lamp), ivory: hex(A.ivory), ivoryDark: hex(A.ivoryDark), gold: hex(A.gold), goldLight: hex(A.goldLight), goldDark: hex(A.goldDark), teal: hex(A.teal), eye: hex(A.eye), eyeRing: hex(A.eyeRing), pupil: hex(A.pupil), lid: hex(A.lid), beak: hex(A.beak),
  laser: hex(A.laser), laserCore: hex(A.laserCore), jet: hex(A.jet), rust: hex(A.rust), slate: hex(A.slate), brass: hex(A.brass), brassLight: hex(A.brassLight), brassDark: hex(A.brassDark), steel: hex(A.steel), steelLight: hex(A.steelLight), steelDark: hex(A.steelDark) });
const E_LAMP = 1, E_LASER = 2, E_HALO = 3, E_TECH = 4, E_EYE = E_TECH; // the eyes share the tech channel's steady glow: a wary amber shine at any distance
export const OCTO_CV = Object.freeze({
  closeViewScale: 1, turn: 6, deathMs: 2200, hitMs: 260,
  triangles: Object.freeze({ full: 4900, balanced: 2950, low: 1180 }), // its own budget, inside the beast slot's (BEAST_SLOT.triangles)
  // per tier: an arm's rings and sides, its sucker cups and lamps; the mantle's rings and sides
  tier: Object.freeze({ full: Object.freeze({ rings: 12, seg: 9, suckers: 4, lamps: 2, mRings: 11, mSeg: 14, plates: 4 }), balanced: Object.freeze({ rings: 9, seg: 9, suckers: 3, lamps: 2, mRings: 8, mSeg: 13, plates: 3 }),
    low: Object.freeze({ rings: 6, seg: 7, suckers: 0, lamps: 1, mRings: 6, mSeg: 10, plates: 2 }) }),
  mantlePitch: -.35, // the mantle's long axis leans back from upright (radians)
});
// ------------------------------------------------------------------------------------------------ the skeleton (every bone a root, laid each frame)
const SEG = OCTO_RIG.seg, CUM = [0, SEG[0], SEG[0] + SEG[1], SEG[0] + SEG[1] + SEG[2]], ARM_LEN = SEG[0] + SEG[1] + SEG[2] + SEG[3];
const armZ = (i) => 3 + i * .6; // arms laid apart in bind space (each along +f)
const BONES = [{ name: "mantle", parent: null, at: [0, 0, 0] }, { name: "head", parent: null, at: [0, 0, -2] }, { name: "eyeL", parent: null, at: [1, 0, -2] }, { name: "eyeR", parent: null, at: [1.5, 0, -2] },
  { name: "siphon", parent: null, at: [2, 0, -2] }, { name: "jet", parent: null, at: [2.6, 0, -2] }, { name: "beak", parent: null, at: [3.2, 0, -2] }, { name: "lens", parent: null, at: [3.8, 0, -2] }];
for (let i = 0; i < ARM_COUNT; i++) for (let k = 0; k < 4; k++) BONES.push({ name: `a${i}s${k}`, parent: null, at: [CUM[k], 0, armZ(i)] });
export const OCTO_SKELETON = defineSkeleton(BONES);
const BI = OCTO_SKELETON.index;
export const OCTO_BONES = Object.freeze(OCTO_SKELETON.names.slice());
const armBone = (i, k) => BI[`a${i}s${k}`];
const hash = (n) => { let x = (n | 0) * 374761393 + 668265263; x = (x ^ (x >>> 13)) * 1274126177; return ((x ^ (x >>> 16)) >>> 0) / 4294967296; };

// ------------------------------------------------------------------------------------------------ the mesh
const ARM_R0 = .23, ARM_R1 = .03, radiusAt = (f) => ARM_R0 + (ARM_R1 - ARM_R0) * Math.pow(Math.min(1, f / ARM_LEN), .8);
// One swept skin per arm, bound end to end (as the lemur's limbs, close-view-beast-lemur.ts round 3): a vertex blends the bone it lies on with
// the one before it in the segment's first half and the one after it in its second, so every joint bends as a smooth curve, never a crease
// or a seam. Its root starts inside the body, under the web (the skirt between the arms' roots, on the head), so it grows out of the body.
function bonesAt(i, f) { const b = (k) => `a${i}s${k}`; if (f <= 0) return [b(0), b(0), 0];
  for (let k = 0; k < 4; k++) { const end = k < 3 ? CUM[k + 1] : ARM_LEN + 1; if (f >= end && k < 3) continue; const t = Math.min(1, (f - CUM[k]) / SEG[k]);
    if (t < .5) return k === 0 ? [b(0), b(0), 0] : [b(k - 1), b(k), .5 + t];
    return k < 3 ? [b(k), b(k + 1), t - .5] : [b(3), b(3), 0]; }
  return [b(3), b(3), 0]; }
const mid = (k) => CUM[k] + SEG[k] * .5; // a segment's middle: where its skin rides its own bone alone, so a rigid part there never slides off it
const boneOn = (i, f) => { for (let k = 3; k >= 0; k--) if (f >= CUM[k]) return `a${i}s${k}`; return `a${i}s0`; }; // the bone a rigid part rides
function buildArm(B, i, T, low, full) {
  const z = armZ(i), n = T.rings, plated = OCTO_ARMS.plated.includes(i), laser = i === OCTO_ARMS.laser, sections = [];
  for (let j = 0; j < n; j++) { const f = -.06 + (ARM_LEN + .06) * Math.pow(j / (n - 1), .92), r = j === n - 1 ? 0 : radiusAt(Math.max(0, f)) * (j === 0 ? 1.12 : 1);
    sections.push({ at: [f, 0, z], rx: r, rz: r * .92, bones: bonesAt(i, f) }); }
  // the hide: crimson-violet, darker at the root and paler toward the tip, cream underneath, a ring of shade at each joint
  B.color(COL.hide).loft({ seg: T.seg, minSeg: 5, up: [0, 0, 1], caps: false, sections,
    tone: (si, k, st) => { const g = si / (n - 1), h = hash(i * 131 + si * 17 + k * 5), base0 = g < .5 ? lerpHex(COL.hideDeep, COL.hide, g / .5) : lerpHex(COL.hide, COL.hideLight, (g - .5) / .5),
        base = st > -.2 && h > .78 ? lerpHex(base0, h > .9 ? COL.slate : COL.rust, .55) : si % 3 === 0 ? lerpHex(base0, COL.hideDeep, .3) : base0; // rust and slate mottle; a dark ring every third
      return st < -.35 ? lerpHex(base, COL.bellyDark, Math.min(1, (-st - .35) / .45) * .8) : st > .75 ? lerpHex(base, COL.hideDeep, .3) : base; } });
  // the sucker cups down the underside, shrinking toward the tip (each bone-local: under the arm, -u)
  for (let j = 0; j < T.suckers; j++) { const f = mid(Math.min(3, Math.round(j * 3 / Math.max(1, T.suckers - 1)))), r = radiusAt(f), ba = boneOn(i, f), bo = BI[ba] * 3, bw = OCTO_SKELETON.bindWorld;
    for (const side of SIDES) B.bone(ba).color(COL.sucker).ellipsoid({ at: [f - bw[bo], side * r * .32, -r * .86], radius: [r * .34, r * .34, r * .16], F: [1, 0, 0], U: [0, 0, -1], rings: 2, seg: full ? 6 : 5 }); }
  // the lamps along its back (channel 1)
  for (let j = 0; j < T.lamps; j++) { const f = mid(1 + Math.min(1, j)), r = radiusAt(f), ba = boneOn(i, f), bo = BI[ba] * 3, bw = OCTO_SKELETON.bindWorld;
    B.bone(ba).color(COL.lamp, E_LAMP).ellipsoid({ at: [f - bw[bo], 0, r * .9], radius: [r * .22, r * .22, r * .14], rings: 2, seg: 5 }); }
  // the gold sucker plates (arms 1 and 6): pale gold scales across its back, a bright edge, a glowing stud (channel 4)
  if (plated) for (let j = 0; j < T.plates; j++) { const f = mid(Math.min(3, 4 - T.plates + j)), r = radiusAt(f), ba = boneOn(i, f), bo = BI[ba] * 3, bw = OCTO_SKELETON.bindWorld;
    B.bone(ba).color(COL.brassDark).ellipsoid({ at: [f - bw[bo], 0, r * .72], radius: [r * .62, r * .82, r * .3], rings: low ? 2 : 3, seg: low ? 6 : 9 }); // a brass scale over the suckers' back
    B.color(COL.brass).ellipsoid({ at: [f - bw[bo] + r * .05, 0, r * .8], radius: [r * .52, r * .7, r * .26], rings: 2, seg: low ? 6 : 8 });
    if (!low) for (const side of SIDES) B.color(COL.steel).ellipsoid({ at: [f - bw[bo] - r * .2, side * r * .5, r * .98], radius: [r * .09, r * .09, r * .07], rings: 2, seg: 5 }); // its rivets
    B.color(COL.teal, E_TECH).ellipsoid({ at: [f - bw[bo], 0, r * 1.06], radius: [r * .14, r * .14, r * .08], rings: 2, seg: 5 }); }
  // the laser arm: an ivory sleeve over its outer half, an amber strip along it (channel 2)
  if (laser) for (let k = 2; k < 4; k++) { const b = `a${i}s${k}`, r0 = radiusAt(CUM[k]), r1 = radiusAt(CUM[k] + SEG[k]);
    B.bone(b).color(COL.steel).lathe({ at: [.01, 0, 0], F: [1, 0, 0], seg: low ? 6 : 9, rings: [[0, r0 * 1.12], [SEG[k] * .45, (r0 + r1) * .6], [SEG[k] * .9, r1 * 1.18]], caps: false });
    B.color(COL.brass).lathe({ at: [SEG[k] * .86, 0, 0], F: [1, 0, 0], seg: low ? 6 : 9, rings: [[0, r1 * 1.4], [.035, r1 * 1.4]], caps: false }); // a brass collar
    B.color(COL.laser, E_LASER).box({ at: [SEG[k] * .45, 0, (r0 + r1) * .58], size: [SEG[k] * .4, r0 * .16, r0 * .06], bevel: 0 }); }
}
const SIDES = Object.freeze([-1, 1]);
function buildBody(B, T, low, full) {
  // the mantle: an egg along its own u, crimson shading darker round its back, cream underneath, mottled; lamps round its rim; the ivory band
  const mr = OCTO_RIG.mantle.r, n = T.mRings, sections = [];
  for (let j = 0; j < n; j++) { const g = j / (n - 1), u = -mr[2] * .55 + mr[2] * 1.55 * g, prof = j === n - 1 ? 0 : g < .42 ? .8 + .2 * Math.sin(g / .42 * Math.PI / 2) : Math.sqrt(Math.max(0, 1 - ((g - .42) / .58) ** 2)) * (1 - .06 * (g - .42)); // a round dome over a full belly
    sections.push({ at: [0, 0, u], rx: mr[1] * prof, rz: mr[0] * prof, bones: ["mantle", "mantle", 0] }); }
  B.color(COL.hide).loft({ seg: T.mSeg, minSeg: 8, up: [1, 0, 0], caps: false, sections,
    tone: (si, k, st) => { const g = si / (n - 1), h = hash(si * 31 + k * 7), mot = h > .8 ? (h > .91 ? COL.slate : COL.rust) : 0, base0 = lerpHex(COL.hide, COL.hideLight, .3 * (1 - Math.abs(g - .55) * 2)), base = mot ? lerpHex(base0, mot, .6) : base0;
      const ridge = k % Math.max(3, Math.round(T.mSeg / 6)) === 0 && g > .25 && g < .95; // the ridges down the dome (a balloon's seams as it fills), deep-shadowed
      return ridge ? lerpHex(base, COL.hideDeep, .6) : (k + 1) % Math.max(3, Math.round(T.mSeg / 6)) === 0 && g > .25 ? lerpHex(base, COL.hideLight, .25) : st < -.55 && g < .45 ? lerpHex(base, COL.bellyDark, .6) : st > .6 ? lerpHex(base, COL.hideDark, .35) : base; } });
  if (!low) for (let j = 0; j < (full ? 10 : 6); j++) { const a = hash(j * 7 + 3) * Math.PI * 2, uu = mr[2] * (.2 + .6 * hash(j * 11 + 1)), rr = Math.sqrt(Math.max(0, 1 - ((uu / mr[2] / 1.0 - .2) / .9) ** 2)) * .97; // warts on the dome
    B.bone("mantle").color(COL.hideLight).ellipsoid({ at: [Math.cos(a) * mr[0] * rr, Math.sin(a) * mr[1] * rr, uu], radius: [.04, .04, .03], rings: 2, seg: 5 }); }
  const lamps = low ? 4 : 8; for (let j = 0; j < lamps; j++) { const a = (j / lamps) * Math.PI * 2, u = -mr[2] * .1;
    B.bone("mantle").color(COL.lamp, E_LAMP).ellipsoid({ at: [Math.cos(a) * mr[0] * .93, Math.sin(a) * mr[1] * .93, u], radius: [.035, .035, .035], rings: 2, seg: 5 }); }
  B.bone("mantle").color(COL.steel).lathe({ at: [0, 0, -mr[2] * .42], F: [0, 0, 1], seg: low ? 10 : 16, rings: [[0, mr[1] * .78], [.05, mr[1] * .8], [.08, mr[1] * .74]], caps: false, rs: mr[0] / mr[1] });
  if (!low) B.color(COL.brass).lathe({ at: [0, 0, -mr[2] * .36], F: [0, 0, 1], seg: 16, rings: [[0, mr[1] * .81], [.012, mr[1] * .81]], caps: false, rs: mr[0] / mr[1] });
  // the head: a broad dome under the mantle, cream throat, heavy brows over the eyes
  B.bone("head").color(COL.hide).ellipsoid({ at: [0, 0, 0], radius: [.3, .33, .25], rings: low ? 4 : 6, seg: low ? 8 : 12 });
  B.color(COL.bellyDark).ellipsoid({ at: [.06, 0, -.11], radius: [.2, .22, .1], rings: low ? 3 : 4, seg: low ? 8 : 11 });
  if (!low) for (const s of SIDES) B.color(COL.hideDark).ellipsoid({ at: [.12, s * .2, .15], radius: [.1, .09, .05], F: [1, 0, .2], rings: 3, seg: 7 });
  // the web: the skin between the arms' roots, a dark skirt under the head
  B.bone("head").color(COL.hideDark).lathe({ at: [0, 0, -.2], F: [0, 0, 1], seg: low ? 8 : 16, rings: [[0, .62], [.05, .56], [.13, .38], [.2, .2]], caps: false });
  // the eyes: golden, a dark bar pupil, a heavy lid over each (bone-local: the eye looks along +f)
  // the eyes: large and wary, amber, a horizontal slit, a heavy brow lid down over the top half (bone-local: the eye looks along +f)
  for (const nm of EYE_BONES) { B.bone(nm).color(COL.hideDeep).ellipsoid({ at: [-.02, 0, .01], radius: [.17, .17, .17], rings: 3, seg: low ? 7 : 10 });
    B.color(COL.eye, E_EYE).ellipsoid({ at: [.08, 0, -.02], radius: [.12, .15, .12], rings: 3, seg: low ? 7 : 10 }); B.color(COL.pupil).ellipsoid({ at: [.19, 0, -.03], radius: [.014, .115, .013], rings: 2, seg: 6 }); // the slit
    B.color(COL.lid).ellipsoid({ at: [.07, 0, .085], radius: [.15, .175, .06], F: [1, 0, -.4], rings: 2, seg: low ? 6 : 9 }); if (!low) B.color(0xfff0d0).ellipsoid({ at: [.16, -.05, .0], radius: [.01, .016, .016], rings: 2, seg: 5 }); }
  // the siphon: an ivory nozzle along +f, teal rings (channel 4), a dark bore
  B.bone("siphon").color(COL.steel).lathe({ at: [0, 0, 0], F: [1, 0, 0], seg: low ? 7 : 11, rings: [[0, .1], [.1, .085], [.2, .078], [.25, .1], [.28, .07]], caps: false });
  for (const at of RING_AT) B.color(COL.brass).lathe({ at: [at, 0, 0], F: [1, 0, 0], seg: low ? 7 : 11, rings: [[0, .1], [.03, .1]], caps: false }); // brass collars
  B.color(COL.teal, E_TECH).ellipsoid({ at: [.27, 0, 0], radius: [.01, .055, .055], rings: 2, seg: 8 }); // the bore's glow
  // the beak: a dark hooked beak at the hub of the arms
  B.bone("beak").color(COL.beak).ellipsoid({ at: [0, 0, 0], radius: [.09, .07, .06], rings: 3, seg: 7 }); if (!low) B.color(COL.beak).box({ at: [.08, 0, -.02], size: [.06, .035, .03], bevel: 0, taper: .3, F: [1, 0, -.6] });
  // the laser lens at the laser arm's tip: an ivory housing round an amber lamp-glass lens (channel 2)
  // a brass housing round a steel barrel and the amber glass: big enough to read at the camera's distance
  B.bone("lens").color(COL.steelDark).lathe({ at: [-.08, 0, 0], F: [1, 0, 0], seg: low ? 7 : 11, rings: [[0, .04], [.05, .07], [.1, .075]], caps: false });
  B.color(COL.brass).lathe({ at: [.02, 0, 0], F: [1, 0, 0], seg: low ? 7 : 11, rings: [[0, .1], [.03, .11], [.06, .1], [.07, .07]], caps: false });
  B.color(COL.laser, E_LASER).ellipsoid({ at: [.08, 0, 0], radius: [.025, .065, .065], rings: 2, seg: 9 }); B.color(COL.laserCore, E_LASER).ellipsoid({ at: [.1, 0, 0], radius: [.01, .03, .03], rings: 2, seg: 6 });
}
const EYE_BONES = Object.freeze(["eyeL", "eyeR"]), RING_AT = Object.freeze([.06, .15]);
// The halos (channel 3, two-sided and dithered; after mark(): drawn only while one shows): the jet's cone, the lens's flare.
function buildHalos(B, low) {
  B.mark();
  B.bone("jet").color(COL.jet, E_HALO).lathe({ at: [0, 0, 0], F: [1, 0, 0], seg: low ? 6 : 9, rings: [[0, .05], [.25, .11], [.5, .07], [.6, 0]], caps: false });
  B.bone("lens").color(lerpHex(COL.laser, 0xffffff, .2), E_HALO).ellipsoid({ at: [.07, 0, 0], radius: [.12, .12, .12], rings: 3, seg: low ? 6 : 8 });
}
function buildMesh(tier) {
  const T = OCTO_CV.tier[tier] || OCTO_CV.tier.full, full = tier === "full", low = tier === "low", B = meshBuilder(OCTO_SKELETON, TIER_DETAIL[tier] ?? 1);
  buildBody(B, T, low, full); for (let i = 0; i < ARM_COUNT; i++) buildArm(B, i, T, low, full); buildHalos(B, low);
  return B.done();
}
const MESHES = new Map();
export function octopusMesh(tier = "full") { let m = MESHES.get(tier); if (!m) { m = buildMesh(OCTO_CV.tier[tier] ? tier : "full"); MESHES.set(tier, m); } return m; }

// ------------------------------------------------------------------------------------------------ a frame
export function createOctopusTrack() {
  return { pose: createPose(OCTO_SKELETON), store: createOctoStore(), at: NaN, yaw: NaN, deathAt: null, hitAt: -Infinity, hp: NaN, walk: 0, joints: new Float64Array(OCTO_JOINTS * 3), world: new Float64Array(OCTO_JOINTS * 3),
    frame: { kind: "greatOctopus", tier: "full", mesh: null, skin: null, boneCount: OCTO_SKELETON.count, alpha: 1, hit: 0, emitK: new Float32Array(4), emitA: new Float32Array(4), x: 0, y: 0, z: 0, yaw: 0, scale: 1, shadow: 1, air: 0, phase: "", contact: 0, cloud: false } };
}
const AX = new Float64Array(9);
function lay(P, i, x, y, z, s) { setWorldAxes(P, i, AX[0], AX[1], AX[2], AX[3], AX[4], AX[5], AX[6], AX[7], AX[8]); P.scl[i] = s; const b = P.skeleton.bind; P.off[i * 3] = x - b[i * 3]; P.off[i * 3 + 1] = y - b[i * 3 + 1]; P.off[i * 3 + 2] = z - b[i * 3 + 2]; resolveBone(P, i); }
function aimAxes(dx, dy, dz, hx, hy, hz) { let m = Math.hypot(dx, dy, dz) || 1; const fx = dx / m, fy = dy / m, fz = dz / m; let d = hx * fx + hy * fy + hz * fz, ux = hx - d * fx, uy = hy - d * fy, uz = hz - d * fz; m = Math.hypot(ux, uy, uz);
  if (m < 1e-5) { const ax = Math.abs(fz) < .9 ? 0 : 1, az = Math.abs(fz) < .9 ? 1 : 0; d = ax * fx + az * fz; ux = ax - d * fx; uy = -d * fy; uz = az - d * fz; m = Math.hypot(ux, uy, uz); }
  ux /= m; uy /= m; uz /= m; AX[0] = fx; AX[1] = fy; AX[2] = fz; AX[6] = ux; AX[7] = uy; AX[8] = uz; AX[3] = uy * fz - uz * fy; AX[4] = uz * fx - ux * fz; AX[5] = ux * fy - uy * fx; return AX; }
const easeTo = (dt, reduce, cur, to, rate) => reduce || !(dt > 0) ? to : cur + (to - cur) * Math.min(1, dt * rate);
export function sampleOctopus(tr, e, env) {
  const now = env.now, reduce = !!env.reduce, S = Math.max(.25, Math.min(6, Number(env.scale) || 1)), dead = !!env.dead, G = OCTO_CV;
  const dt = Number.isFinite(tr.at) ? Math.min(.1, Math.max(0, (now - tr.at) / 1000)) : 0; tr.at = now;
  if (dead && tr.deathAt == null) tr.deathAt = now; if (!dead) tr.deathAt = null; const death = tr.deathAt == null ? 0 : (now - tr.deathAt) / G.deathMs; if (death >= 1) return null;
  if (e.octoSub && (Number(e.octoSink) || 0) > .6) return null; // under the water: its shadow only (the ground layer draws it)
  const h = octoHeading(e), aim = Math.atan2(h.y, h.x); if (!Number.isFinite(tr.yaw)) tr.yaw = aim; if (!dead) tr.yaw += Math.atan2(Math.sin(aim - tr.yaw), Math.cos(aim - tr.yaw)) * Math.min(1, reduce ? 1 : dt * G.turn);
  const yaw = tr.yaw, cf = Math.cos(yaw), sf = Math.sin(yaw), t = reduce ? 0 : now / 1000;
  if (!dead && Number.isFinite(tr.hp) && e.hp < tr.hp) tr.hitAt = now; tr.hp = e.hp;
  const walking = (e.octoFx?.moving || 0) > .002 && !reduce ? 1 : 0; tr.walk = easeTo(dt, reduce, tr.walk, walking, 6);
  // the rig in the creature's own facing (the eased yaw): its joints into the world at its scale
  const hx = h.x, hy = h.y; h.x = cf; h.y = sf; const J = octoJoints(e, tr.store, tr.joints, now, t, tr.walk, Math.min(1, death * 1.5), reduce); h.x = hx; h.y = hy;
  const W = tr.world, k = S, hitK = !reduce && now - tr.hitAt < G.hitMs ? kick((now - tr.hitAt) / 1000, 18, 9) * .04 : 0;
  for (let i = 0; i < OCTO_JOINTS; i++) { const f = J[i * 3] * k - hitK, r = J[i * 3 + 1] * k, u = J[i * 3 + 2] * k; W[i * 3] = env.x + cf * f - sf * r; W[i * 3 + 1] = env.y + sf * f + cf * r; W[i * 3 + 2] = env.z + u; }
  const P = tr.pose, F = tr.frame, st = tr.store; resetPose(P);
  const inflate = st[STORE.inflate], jet = st[STORE.jet], glow = st[STORE.glow], rear = st[STORE.rear];
  // the mantle: its long axis up and leaning back, swelling as it fills; the head under it, tipped up as it rears
  { const a = -G.mantlePitch * (1 - .6 * inflate), ca = Math.cos(a), sa = Math.sin(a); aimAxes(cf * ca, sf * ca, sa, -cf * sa, -sf * sa, ca); // f: forward and up; u: up, leaning back
    lay(P, BI.mantle, W[OJ.mantle * 3], W[OJ.mantle * 3 + 1], W[OJ.mantle * 3 + 2], S * (1 + .78 * inflate)); }
  aimAxes(cf * Math.cos(rear * .5), sf * Math.cos(rear * .5), Math.sin(rear * .5), 0, 0, 1); lay(P, BI.head, W[OJ.head * 3], W[OJ.head * 3 + 1], W[OJ.head * 3 + 2], S);
  aimAxes(cf * Math.cos(rear * .5), sf * Math.cos(rear * .5), Math.sin(rear * .5), 0, 0, 1); lay(P, BI.beak, W[OJ.beak * 3], W[OJ.beak * 3 + 1], W[OJ.beak * 3 + 2], S * (rear > .05 || st[STORE.beak] > .1 ? 1 : .6));
  // the eyes: each looks out along the heading, turned a little to its own side
  for (let side = -1; side <= 1; side += 2) { const j = side < 0 ? OJ.eyeL : OJ.eyeR, a = yaw + side * .5; aimAxes(Math.cos(a), Math.sin(a), 0, 0, 0, 1); lay(P, side < 0 ? BI.eyeL : BI.eyeR, W[j * 3], W[j * 3 + 1], W[j * 3 + 2], S); }
  // the siphon from its base to its nozzle; the jet out of the nozzle, scaled by its firing
  { const a = OJ.siphon * 3, b = OJ.nozzle * 3, dx = W[b] - W[a], dy = W[b + 1] - W[a + 1], dz = W[b + 2] - W[a + 2]; aimAxes(dx, dy, dz, 0, 0, 1); lay(P, BI.siphon, W[a], W[a + 1], W[a + 2], S);
    const firing = e.octoBeam?.on && (e.octoBeam.kind === "jet") ? 1 : 0, js = Math.max(1e-3, (firing ? 1.4 : jet * .6)); lay(P, BI.jet, W[b], W[b + 1], W[b + 2], S * js); }
  // every arm bone on its joint, aimed at the next; its u turned up, or out from the body when it hangs (the cups on its inside)
  const mx = W[OJ.head * 3], my = W[OJ.head * 3 + 1];
  for (let i = 0; i < ARM_COUNT; i++) for (let q = 0; q < 4; q++) { const a = armJoint(i, q) * 3, b = armJoint(i, q + 1) * 3, ox = W[a] - mx, oy = W[a + 1] - my, om = Math.hypot(ox, oy) || 1;
    aimAxes(W[b] - W[a], W[b + 1] - W[a + 1], W[b + 2] - W[a + 2], ox / om * .9, oy / om * .9, 1); lay(P, armBone(i, q), W[a], W[a + 1], W[a + 2], S); }
  // the lens at the laser arm's tip, along its last bone
  { const L = OCTO_ARMS.laser, a = armJoint(L, 3) * 3, b = armJoint(L, 4) * 3; aimAxes(W[b] - W[a], W[b + 1] - W[a + 1], W[b + 2] - W[a + 2], 0, 0, 1); lay(P, BI.lens, W[b], W[b + 1], W[b + 2], S); }
  writeSkin(P);
  const pulse = reduce ? .8 : .65 + .35 * Math.sin(t * 2.1), laserOn = !!e.octoBeam?.on && (e.octoBeam.kind === "arc" || e.octoBeam.kind === "lash");
  F.emitK[0] = dead ? 0 : (.75 * pulse) * (1 - clamp01(death * 2)); F.emitK[1] = dead ? 0 : .5 + 1.3 * Math.max(glow, laserOn ? 1 : 0); F.emitK[2] = dead ? 0 : 1.4; F.emitK[3] = dead ? 0 : .6 + .9 * Math.max(jet, glow * .6);
  const halo = dead ? 0 : Math.max(laserOn ? .55 : glow > .5 ? (glow - .5) * .6 : 0, (e.octoBeam?.on && e.octoBeam.kind === "jet") ? .5 : jet > .3 ? jet * .3 : 0);
  F.emitA[0] = 1; F.emitA[1] = 1; F.emitA[2] = Math.min(.55, halo); F.emitA[3] = 1; F.cloud = halo > 0;
  F.kind = e.kind; F.tier = env.tier || "full"; F.mesh = octopusMesh(F.tier); F.skin = P.skin; F.alpha = (e.fleeFade != null ? clamp01(e.fleeFade) : 1) * (dead ? 1 - clamp01((death - .65) / .35) : 1); F.hit = clamp01(Number(e.hitFlash) || 0) * .8;
  F.x = env.x; F.y = env.y; F.z = env.z; F.yaw = yaw; F.scale = S; F.air = Math.max(0, Number(e.octoAlt) || 0); F.shadow = Math.max(.25, 1 - F.air / 6) * (e.octoMedium === "sea" ? .5 : 1); F.phase = e.octoPose || e.octoMedium || "rest"; F.contact = 0;
  return F;
}
// For the tests: a track's world joints (the rig's joints laid into the world this frame).
export const octopusTrackJoints = (tr) => tr.world;
export const OCTO_CV_RIG = OCTO_CV;
