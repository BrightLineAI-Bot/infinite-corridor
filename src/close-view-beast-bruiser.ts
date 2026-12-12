// The Foundry Bailiffs in Close View (Tim, 2026-12-12): the same three robots as their Standard View art, as solid skinned bodies on the
// shared beast rig (close-view-beast-rig.ts). Every bone is laid each frame exactly on the shared pose rig's joints (bruiser-rig.ts
// bruiserJoints) and aimed at the next one, so the views agree and no part can drift off: the head sits on the neck, the arms on the
// shoulders, the weapon in the right hand, the gun in the left, the feet where the rig plants them. Blue plate, chrome edges, glowing
// cyan seams; Rasterjack's screen head shows its bands of colour (emissive), Rictus's chrome skull-like faceplate its red eye lights and
// orange trim, Spindle's smooth seamed cone its sensor band, a ring of slit lights that turns, and its glowing tip. The claw's piston
// rod telescopes (one bone, uniformly scaled between the hand and the claw) and its three talons open. The sentry is a small body in
// the minion allowance. Meshes are built once per look and tier and cached; a frame writes only the bones. No allocation per frame.
import { BRUISERS, isBruiserTurret } from "./bruisers.ts";
import { bruHeading } from "./bruiser-moves.ts";
import { bruiserJoints, bruPosture, BRU_BODY, BRU_JOINTS, BRUISER_PISTON } from "./bruiser-rig.ts";
import { BRUISER_ART } from "./bruiser-render.ts";
import { defineSkeleton, createPose, resetPose, setWorldAxes, resolveBone, writeSkin, meshBuilder, clamp01, kick, TIER_DETAIL } from "./close-view-beast-rig.ts";

const hex = (s) => parseInt(s.slice(1), 16);
const A = BRUISER_ART;
const COL = Object.freeze({ plate: hex(A.plate), plateLight: hex(A.plateLight), plateDark: hex(A.plateDark), plateDeep: hex(A.plateDeep), chrome: hex(A.chrome), chromeDark: hex(A.chromeDark), seam: hex(A.seam), joint: hex(A.joint), core: hex(A.core),
  steel: hex(A.steel), steelDark: hex(A.steelDark), edge: hex(A.edge), haft: hex(A.haft), trim: hex(A.trim), eye: hex(A.eye), screen: hex(A.screen), bezel: hex(A.bezel), cone: hex(A.cone), coneLight: hex(A.coneLight), band: hex(A.band), slit: hex(A.slit), tip: hex(A.tip),
  gun: hex(A.gun), gunLight: hex(A.gunLight), muzzle: hex(A.muzzle), bars: Object.freeze(A.bars.map(hex)) });
// Emissive channels: 1 the core and seams, 2 the face (the screen's bands, the skull's eyes, the cone's slits), 3 the cone's tip and the
// claw's hum, 4 the muzzle's flash.
const E_CORE = 1, E_FACE = 2, E_TIP = 3, E_FLASH = 4;
export const BRUISER_RIG = Object.freeze({ closeViewScale: 1, turn: 8, deathMs: 1800, hitMs: 240, rodLen: BRU_BODY.weapon.claw + BRUISER_PISTON, talon: .13, talonOpen: .75, ringSpin: .9,
  // the sentry
  turret: Object.freeze({ closeViewScale: 1 }) });
const RG = BRUISER_RIG;

// ---------------------------------------------------------------- the skeleton: every bone a root, laid on the rig's joints each frame
const BONE_DEF = Object.freeze([
  ["pelvis", 0], ["chest", 1], ["head", 3], ["ring", 3], ["upperL", 4], ["foreL", 5], ["handL", 6], ["upperR", 7], ["foreR", 8], ["handR", 9], ["rod", 9], ["claw", 16],
  ["talon0", 16], ["talon1", 16], ["talon2", 16], ["thighL", 10], ["shinL", 11], ["footL", 12], ["thighR", 13], ["shinR", 14], ["footR", 15]]);
const REST_J = bruiserJoints({ kind: "bruiserScreen", bruPose: null, bruK: 0 }, 0, 0, 0, new Float64Array(BRU_JOINTS * 3));
export const BRUISER_SKELETON = defineSkeleton(BONE_DEF.map(([name, j]) => ({ name, parent: null, at: [REST_J[j * 3], REST_J[j * 3 + 1], REST_J[j * 3 + 2]] })));
const B = BRUISER_SKELETON.index;
// Each bone's joint, and the joint its +f axis aims at (-1: the body's or the torso's own axes).
export const BRUISER_BONES = Object.freeze(Object.fromEntries(BONE_DEF.map(([n, j]) => [n, j])));
const AIM_AT = Object.freeze({ upperL: 5, foreL: 6, handL: 17, upperR: 8, foreR: 9, handR: 16, rod: 16, thighL: 11, shinL: 12, thighR: 14, shinR: 15 });

// ---------------------------------------------------------------- the meshes (authored along each bone's +f; units: tiles at scale 1)
const MESHES = new Map();
const LOOK_OF = Object.freeze({ bruiserScreen: "screen", bruiserSkull: "skull", bruiserCone: "cone" });
function limbLathe(M, bone, len, r0, r1, col, seg) { M.bone(bone).color(col).lathe({ at: [0, 0, 0], F: [1, 0, 0], rings: [[-r0 * .3, 0], [-r0 * .2, r0 * .85], [0, r0], [len, r1], [len + r1 * .2, r1 * .8], [len + r1 * .3, 0]], seg, minSeg: 5 }); }
function buildBody(look, tier) {
  const M = meshBuilder(BRUISER_SKELETON, TIER_DETAIL[tier]), C = COL, low = tier === "low", seg = low ? 6 : tier === "full" ? 10 : 8, R = BRUISERS[Object.keys(LOOK_OF).find((k) => LOOK_OF[k] === look)], Bd = BRU_BODY;
  // pelvis and belt
  M.bone("pelvis").color(C.plateDark).box({ at: [0, 0, -.02], size: [.14, .18, .07], bevel: .2 }); M.color(C.chromeDark).box({ at: [.02, 0, .045], size: [.12, .16, .02] });
  // the chest: a heavy plate box, the breastplate, the core light, the seams, the belly, the back's vents, the collar, the pauldrons
  M.bone("chest").color(C.plate).box({ at: [.01, 0, .04], size: [.21, .28, .2], bevel: .18, taper: .06 });
  M.color(C.plateLight).box({ at: [.2, 0, .07], size: [.03, .2, .13], bevel: .3 });
  if (look === "skull") M.color(C.trim).box({ at: [.225, 0, -.02], size: [.012, .12, .012] }); else M.color(C.chromeDark).box({ at: [.225, 0, -.02], size: [.012, .12, .012] });
  M.color(C.core, E_CORE).ellipsoid({ at: [.235, 0, .07], radius: [.03, .045, .045], rings: low ? 3 : 4, seg: low ? 6 : 8 });
  for (const s of [-1, 1]) M.color(C.seam, E_CORE).box({ at: [.232, s * .09, .1], size: [.008, .07, .008], F: [0, s * .5, -1] });
  M.color(C.plateDark).box({ at: [0, 0, -.16], size: [.15, .18, .09], bevel: .2 });
  M.color(C.joint); for (let i = 0; i < 3; i++) M.box({ at: [.152, 0, -.12 - i * .045], size: [.01, .1, .012] });
  M.color(C.plateDeep); for (let i = 0; i < 3; i++) M.box({ at: [-.215, 0, .1 - i * .06], size: [.01, .12, .018] });
  M.color(C.chrome).box({ at: [0, 0, .25], size: [.12, .14, .025], bevel: .3 });
  for (const s of [-1, 1]) { M.color(C.plate).ellipsoid({ at: [0, s * Bd.shoulderW, Bd.shoulderZ - Bd.chest + .02], radius: [.16, .14, .13], rings: low ? 3 : 5, seg: low ? 6 : 10 });
    M.color(C.plateLight).ellipsoid({ at: [.02, s * (Bd.shoulderW + .02), Bd.shoulderZ - Bd.chest + .09], radius: [.1, .08, .05], rings: low ? 2 : 3, seg: low ? 5 : 7 });
    M.color(look === "skull" ? C.trim : C.chrome).box({ at: [0, s * (Bd.shoulderW + .13), Bd.shoulderZ - Bd.chest], size: [.11, .012, .025] }); }
  // the head (on the head bone at its centre; the cone's slit lights on the ring bone, which turns)
  M.bone("head").color(C.joint).lathe({ at: [0, 0, -Bd.headUp], F: [0, 0, 1], rings: [[0, .065], [Bd.headUp * .8, .06]], seg: low ? 5 : 7 });
  if (look === "screen") {
    M.color(C.plateDark).box({ at: [0, 0, .03], size: [.12, .2, .16], bevel: .15 }); M.color(C.plate).box({ at: [-.02, 0, .19], size: [.1, .18, .012] });
    M.color(C.bezel).box({ at: [.122, 0, .04], size: [.008, .17, .12] }); M.color(C.screen).box({ at: [.128, 0, .04], size: [.006, .15, .105] });
    const bars = C.bars, n = low ? 4 : bars.length; for (let i = 0; i < n; i++) { const y = -.135 + .27 * (i + .5) / n; M.color(bars[i % bars.length], E_FACE).box({ at: [.135, y, .06], size: [.004, .27 / n / 2, .07] }); }
    M.color(0x141420).box({ at: [.134, 0, -.04], size: [.004, .135, .02] });
    M.color(C.chromeDark); for (let i = 0; i < (low ? 2 : 4); i++) M.box({ at: [-.122, 0, -.04 + i * .04], size: [.006, .13, .008] });
    M.color(C.eye, E_FACE).box({ at: [.125, .16, -.08], size: [.006, .012, .012] });
  } else if (look === "skull") {
    M.color(C.chrome).ellipsoid({ at: [0, 0, .02], radius: [.16, .155, .18], rings: low ? 4 : 7, seg: low ? 7 : 12 });
    M.color(C.chromeDark).ellipsoid({ at: [.07, 0, -.1], radius: [.09, .12, .06], rings: low ? 2 : 4, seg: low ? 6 : 9 });
    for (const s of [-1, 1]) { M.color(0x10121a).ellipsoid({ at: [.12, s * .06, .03], radius: [.04, .045, .04], rings: 3, seg: low ? 5 : 7 }); M.color(C.eye, E_FACE).ellipsoid({ at: [.15, s * .06, .03], radius: [.018, .022, .02], rings: 2, seg: low ? 4 : 6 }); }
    M.color(0x10121a).box({ at: [.15, 0, -.03], size: [.01, .02, .025] });
    M.color(0x10121a).box({ at: [.13, 0, -.1], size: [.02, .085, .03] }); M.color(C.chrome); for (let i = 0; i < (low ? 3 : 5); i++) M.box({ at: [.145, -.06 + i * (.12 / ((low ? 3 : 5) - 1)), -.1], size: [.008, .01, .022] });
    M.color(C.trim).lathe({ at: [0, 0, -.06], F: [0, 0, 1], rings: [[0, .165], [.025, .165]], seg: low ? 8 : 14, rs: 1, caps: false });
  } else { // the cone: a smooth seamed spire on a collar, a dark sensor band; its tip glows
    M.color(C.chromeDark).lathe({ at: [0, 0, -.06], F: [0, 0, 1], rings: [[0, .13], [.03, .15]], seg: low ? 8 : 14 }); // the collar
    M.color(C.cone).lathe({ at: [0, 0, -.03], F: [0, 0, 1], rings: [[0, 0], [0, .15], [.05, .15], [.14, .12], [.26, .075], [.36, .03], [.41, 0]], seg: low ? 8 : 14 });
    M.color(C.chromeDark).lathe({ at: [0, 0, -.015], F: [0, 0, 1], rings: [[0, .157], [.025, .155]], seg: low ? 8 : 14, caps: false });
    if (!low) M.color(C.coneLight).lathe({ at: [0, 0, .11], F: [0, 0, 1], rings: [[0, .132], [.012, .13]], seg: 14, caps: false }); // a seam ring part way up
    M.color(C.tip, E_TIP).ellipsoid({ at: [0, 0, .38], radius: [.028, .028, .028], rings: 3, seg: low ? 5 : 7 });
    M.bone("ring").color(C.slit, E_FACE); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; M.box({ at: [Math.cos(a) * .158, Math.sin(a) * .158, -.003], size: [.006, .016, .006], F: [Math.cos(a), Math.sin(a), 0] }); } // eight small slits all round: no face
  }
  // the arms (each segment along its bone's +f), the hands
  for (const s of ["L", "R"]) { limbLathe(M, "upper" + s, Bd.upper, .085, .08, C.plate, seg); M.color(C.joint).ellipsoid({ at: [Bd.upper, 0, 0], radius: [.075, .075, .075], rings: 3, seg: low ? 5 : 8 });
    limbLathe(M, "fore" + s, Bd.fore, .09, .11, C.plateLight, seg); M.color(C.chromeDark).lathe({ at: [Bd.fore * .82, 0, 0], F: [1, 0, 0], rings: [[0, .117], [.04, .117]], seg, caps: false });
    M.bone("hand" + s).color(C.chromeDark).box({ at: [.03, 0, 0], size: [.05, .055, .05], bevel: .25 }); }
  // the weapon, on the right hand (+f its blade, haft, or the claw's rod)
  if (R.weapon === "sword") { M.bone("handR").color(C.chrome).box({ at: [.07, 0, 0], size: [.015, .11, .02] }); M.color(C.steel).box({ at: [.42, 0, 0], size: [.35, .055, .011], taper: 0 });
    M.color(C.steel).poly([[.77, -.055, 0], [.84, 0, 0], [.77, .055, 0]]); M.color(C.steel).poly([[.77, .055, 0], [.84, 0, 0], [.77, -.055, 0]]);
    M.color(C.edge, E_CORE).box({ at: [.42, .057, 0], size: [.34, .004, .006] }); M.color(C.edge, E_CORE).box({ at: [.42, -.057, 0], size: [.34, .004, .006] }); }
  else if (R.weapon === "axe") { M.bone("handR").color(C.haft).lathe({ at: [-.08, 0, 0], F: [1, 0, 0], rings: [[0, .022], [Bd.weapon.axe + .08, .02]], seg: low ? 5 : 7 });
    M.color(C.steel).slab({ at: [Bd.weapon.axe - .04, 0, 0], F: [1, 0, 0], U: [0, 1, 0], thick: .03, bevel: .006, points: [[-.12, .02], [.12, .02], [.16, .2], [0, .24], [-.16, .2]] });
    M.color(C.trim).box({ at: [Bd.weapon.axe - .04, .225, 0], size: [.14, .012, .02] }); M.color(C.steelDark).slab({ at: [Bd.weapon.axe - .04, 0, 0], F: [1, 0, 0], U: [0, -1, 0], thick: .025, points: [[-.05, 0], [.05, 0], [0, .1]] }); }
  else { M.bone("rod").color(C.chrome).lathe({ at: [0, 0, 0], F: [1, 0, 0], rings: [[0, .028], [RG.rodLen, .028]], seg: low ? 5 : 7 });
    M.bone("claw").color(C.chromeDark).ellipsoid({ at: [0, 0, 0], radius: [.05, .06, .06], rings: 3, seg: low ? 6 : 8 }); M.color(C.core, E_TIP).ellipsoid({ at: [.04, 0, 0], radius: [.015, .02, .02], rings: 2, seg: 5 });
    for (let i = 0; i < 3; i++) { M.bone("talon" + i).color(C.steel).box({ at: [RG.talon * .45, 0, 0], size: [RG.talon * .5, .014, .02], taper: .4 }); M.color(C.steel).poly([[RG.talon * .9, -.014, 0], [RG.talon * 1.2, 0, -.03], [RG.talon * .9, .014, 0]]); } }
  // the gun, on the left hand
  if (R.gun === "rifle") { M.bone("handL").color(C.gun).box({ at: [Bd.gun.rifle * .45, 0, 0], size: [Bd.gun.rifle * .55, .025, .035] }); M.color(C.gunLight).box({ at: [.1, 0, .05], size: [.06, .012, .012] }); M.color(C.gun).box({ at: [-.06, 0, -.02], size: [.07, .025, .045] }); M.color(C.muzzle, E_FLASH).ellipsoid({ at: [Bd.gun.rifle + .04, 0, 0], radius: [.04, .03, .03], rings: 2, seg: 5 }); }
  else if (R.gun === "cannon") { M.bone("handL").color(C.gun).lathe({ at: [-.04, 0, 0], F: [1, 0, 0], rings: [[0, .05], [Bd.gun.cannon + .04, .055], [Bd.gun.cannon + .04, 0]], seg: low ? 6 : 9 }); M.color(C.trim).lathe({ at: [Bd.gun.cannon - .02, 0, 0], F: [1, 0, 0], rings: [[0, .062], [.04, .062]], seg: low ? 6 : 9 }); M.color(C.muzzle, E_FLASH).ellipsoid({ at: [Bd.gun.cannon + .07, 0, 0], radius: [.05, .05, .05], rings: 2, seg: 5 }); }
  else { M.bone("handL").color(C.gun).box({ at: [Bd.gun.pistol * .5, 0, .01], size: [Bd.gun.pistol * .5, .022, .03] }); M.color(C.gunLight).box({ at: [Bd.gun.pistol * .8, 0, .01], size: [.02, .03, .036] }); M.color(C.muzzle, E_FLASH).ellipsoid({ at: [Bd.gun.pistol + .04, 0, 0], radius: [.035, .03, .03], rings: 2, seg: 5 }); }
  // the legs, the boots (on the foot bones, flat along the heading)
  for (const s of ["L", "R"]) { limbLathe(M, "thigh" + s, Bd.thigh, .1, .095, C.plate, seg); M.color(C.chrome).ellipsoid({ at: [Bd.thigh, 0, .02], radius: [.06, .08, .08], rings: 3, seg: low ? 5 : 8 });
    limbLathe(M, "shin" + s, Bd.shin, .09, .105, C.plateLight, seg);
    M.bone("foot" + s).color(C.plateDark).box({ at: [.04, 0, -.02], size: [.14, .09, .055], bevel: .2, taper: .2 }); M.color(C.chromeDark).box({ at: [.12, 0, -.05], size: [.06, .085, .02] }); }
  return M.done();
}
function buildTurret(tier) {
  const M = meshBuilder(TURRET_SKELETON, TIER_DETAIL[tier]), C = COL, low = tier === "low";
  M.bone("base").color(C.chromeDark); for (let i = 0; i < 3; i++) { const a = i * 2.0944 + .5; M.box({ at: [Math.cos(a) * .15, Math.sin(a) * .15, .08], size: [.15, .02, .02], F: [Math.cos(a), Math.sin(a), -.55] }); }
  M.color(C.plateDark).lathe({ at: [0, 0, .12], F: [0, 0, 1], rings: [[0, .08], [.06, .07]], seg: low ? 6 : 9 });
  M.bone("dome").color(C.plate).ellipsoid({ at: [0, 0, 0], radius: [.2, .18, .13], rings: low ? 3 : 5, seg: low ? 7 : 11 }); M.color(C.plateLight).ellipsoid({ at: [-.03, 0, .07], radius: [.1, .08, .05], rings: 2, seg: 6 });
  for (const s of [-1, 1]) M.color(C.gunLight).lathe({ at: [.1, s * .05, -.01], F: [1, 0, 0], rings: [[0, .025], [.25, .022]], seg: low ? 5 : 7 });
  M.color(hex(A.turretEye), E_FACE).ellipsoid({ at: [.17, 0, .04], radius: [.025, .025, .025], rings: 2, seg: 5 }); M.color(C.seam, E_CORE).ellipsoid({ at: [0, 0, .13], radius: [.02, .02, .02], rings: 2, seg: 5 });
  M.color(C.muzzle, E_FLASH).ellipsoid({ at: [.38, 0, -.01], radius: [.04, .06, .04], rings: 2, seg: 5 });
  return M.done();
}
export const TURRET_SKELETON = defineSkeleton([{ name: "base", parent: null, at: [0, 0, 0] }, { name: "dome", parent: null, at: [0, 0, .26] }]); // both roots, laid each frame
export function bruiserMesh(tier = "full", look = "screen") { const key = `${look}:${tier}`; let m = MESHES.get(key); if (!m) { m = look === "turret" ? buildTurret(tier) : buildBody(look, tier); MESHES.set(key, m); } return m; }
export const bruiserLook = (e) => isBruiserTurret(e) ? "turret" : LOOK_OF[e?.kind] || "screen";

// ---------------------------------------------------------------- a frame
export function createBruiserTrack(kind = "bruiserScreen") {
  const turret = kind === "bruiserTurret", sk = turret ? TURRET_SKELETON : BRUISER_SKELETON;
  return { turret, pose: createPose(sk), at: NaN, yaw: NaN, deathAt: null, hitAt: -Infinity, hp: NaN, walk: 0, joints: new Float64Array(BRU_JOINTS * 3), world: new Float64Array(BRU_JOINTS * 3),
    frame: { kind, tier: "full", mesh: null, skin: null, boneCount: sk.count, alpha: 1, hit: 0, emitK: new Float32Array(4), emitA: new Float32Array(4), x: 0, y: 0, z: 0, yaw: 0, scale: 1, shadow: 1, air: 0, phase: "", contact: 0, cloud: false } };
}
const AX = new Float64Array(9);
// Lay bone `i` at world point (x, y, z) with world axes AX (f, r, u, unit), at uniform scale `s`.
function lay(P, i, x, y, z, s) { setWorldAxes(P, i, AX[0], AX[1], AX[2], AX[3], AX[4], AX[5], AX[6], AX[7], AX[8]); P.scl[i] = s; const b = P.skeleton.bind; P.off[i * 3] = x - b[i * 3]; P.off[i * 3 + 1] = y - b[i * 3 + 1]; P.off[i * 3 + 2] = z - b[i * 3 + 2]; resolveBone(P, i); }
// Axes with +f along (dx, dy, dz) and +u as near `hint` as it may be.
function aimAxes(dx, dy, dz, hx, hy, hz) { let m = Math.hypot(dx, dy, dz) || 1; const fx = dx / m, fy = dy / m, fz = dz / m; let d = hx * fx + hy * fy + hz * fz, ux = hx - d * fx, uy = hy - d * fy, uz = hz - d * fz; m = Math.hypot(ux, uy, uz);
  if (m < 1e-5) { const ax = Math.abs(fz) < .9 ? [0, 0, 1] : [1, 0, 0]; d = ax[0] * fx + ax[1] * fy + ax[2] * fz; ux = ax[0] - d * fx; uy = ax[1] - d * fy; uz = ax[2] - d * fz; m = Math.hypot(ux, uy, uz); }
  ux /= m; uy /= m; uz /= m; AX[0] = fx; AX[1] = fy; AX[2] = fz; AX[6] = ux; AX[7] = uy; AX[8] = uz; AX[3] = uy * fz - uz * fy; AX[4] = uz * fx - ux * fz; AX[5] = ux * fy - uy * fx; return AX; }
// The torso's axes (world): u from the pelvis to the neck, r from the left shoulder to the right.
const TOR = new Float64Array(9);
function torsoAxesW(W) { let ux = W[6] - W[0], uy = W[7] - W[1], uz = W[8] - W[2]; let m = Math.hypot(ux, uy, uz) || 1; ux /= m; uy /= m; uz /= m; let rx = W[21] - W[12], ry = W[22] - W[13], rz = W[23] - W[14]; const d = rx * ux + ry * uy + rz * uz; rx -= d * ux; ry -= d * uy; rz -= d * uz; m = Math.hypot(rx, ry, rz) || 1; rx /= m; ry /= m; rz /= m;
  TOR[0] = ry * uz - rz * uy; TOR[1] = rz * ux - rx * uz; TOR[2] = rx * uy - ry * ux; TOR[3] = rx; TOR[4] = ry; TOR[5] = rz; TOR[6] = ux; TOR[7] = uy; TOR[8] = uz; return TOR; }
const easeTo = (dt, reduce, cur, to, rate) => reduce || !(dt > 0) ? to : cur + (to - cur) * Math.min(1, dt * rate);
export function sampleBruiser(tr, e, env) {
  const now = env.now, reduce = !!env.reduce, S = Math.max(.25, Math.min(4, Number(env.scale) || 1)), dead = !!env.dead;
  const dt = Number.isFinite(tr.at) ? Math.min(.1, Math.max(0, (now - tr.at) / 1000)) : 0; tr.at = now;
  if (dead && tr.deathAt == null) tr.deathAt = now; if (!dead) tr.deathAt = null; const death = tr.deathAt == null ? 0 : (now - tr.deathAt) / RG.deathMs; if (death >= 1) return null;
  const h = bruHeading(e), aim = Math.atan2(h.y, h.x); if (!Number.isFinite(tr.yaw)) tr.yaw = aim; if (!dead) tr.yaw += Math.atan2(Math.sin(aim - tr.yaw), Math.cos(aim - tr.yaw)) * Math.min(1, reduce ? 1 : dt * RG.turn);
  const yaw = tr.yaw, cf = Math.cos(yaw), sf = Math.sin(yaw), t = reduce ? 0 : now / 1000;
  if (!dead && Number.isFinite(tr.hp) && e.hp < tr.hp) tr.hitAt = now; tr.hp = e.hp;
  const P = tr.pose, F = tr.frame; resetPose(P);
  if (tr.turret) { const hitK = (now - tr.hitAt) < RG.hitMs ? kick((now - tr.hitAt) / 1000, 18, 10) : 0;
    aimAxes(1, 0, 0, 0, 0, 1); lay(P, 0, env.x, env.y, env.z, S); aimAxes(cf, sf, -.04 * hitK, 0, 0, 1); lay(P, 1, env.x, env.y, env.z + .26 * S, S); writeSkin(P);
    F.emitK[0] = dead ? 0 : .8; F.emitK[1] = dead ? 0 : ((Number(e.bruLife) || 9) < 4 && !reduce ? (Math.sin(t * 12) > 0 ? 1 : .3) : .9); F.emitK[2] = 0; F.emitK[3] = e.bruPose === "fire" && (Number(e.bruK) || 0) < .4 ? 1 : 0; F.emitA.fill(1);
    return finish(F, e, env, P, yaw, S, dead, death, "turret"); }
  const walking = (e.bruFx?.moving || 0) > .002 && !reduce ? 1 : 0; tr.walk = easeTo(dt, reduce, tr.walk, walking, 8);
  const J = bruiserJoints(e, t, tr.walk, Math.min(1, death * 1.6), tr.joints), W = tr.world;
  for (let i = 0; i < BRU_JOINTS; i++) { const f = J[i * 3] * S, r = J[i * 3 + 1] * S, u = J[i * 3 + 2] * S; W[i * 3] = env.x + cf * f - sf * r; W[i * 3 + 1] = env.y + sf * f + cf * r; W[i * 3 + 2] = env.z + u; }
  const T = torsoAxesW(W), at = (j) => j * 3, look = bruiserLook(e);
  // the pelvis on the body's own axes; the chest and the head on the torso's; each limb bone aimed at its next joint
  AX[0] = cf; AX[1] = sf; AX[2] = 0; AX[3] = -sf; AX[4] = cf; AX[5] = 0; AX[6] = 0; AX[7] = 0; AX[8] = 1; lay(P, B.pelvis, W[0], W[1], W[2], S);
  for (let k = 0; k < 9; k++) AX[k] = T[k]; lay(P, B.chest, W[3], W[4], W[5], S); lay(P, B.head, W[9], W[10], W[11], S);
  { const a = reduce ? 0 : t * RG.ringSpin, c = Math.cos(a), sn = Math.sin(a); AX[0] = T[0] * c + T[3] * sn; AX[1] = T[1] * c + T[4] * sn; AX[2] = T[2] * c + T[5] * sn; AX[3] = -T[0] * sn + T[3] * c; AX[4] = -T[1] * sn + T[4] * c; AX[5] = -T[2] * sn + T[5] * c; AX[6] = T[6]; AX[7] = T[7]; AX[8] = T[8];
    lay(P, B.ring, W[9], W[10], W[11], look === "cone" ? S : 1e-3); }
  for (const [name, j] of BONE_DEF) { const to = AIM_AT[name]; if (to === undefined) continue; const o = at(j), q = at(to);
    aimAxes(W[q] - W[o], W[q + 1] - W[o + 1], W[q + 2] - W[o + 2], T[6], T[7], T[8]);
    let s = S; if (name === "rod") s = look === "cone" ? Math.max(1e-3, Math.hypot(W[q] - W[o], W[q + 1] - W[o + 1], W[q + 2] - W[o + 2]) / RG.rodLen) : 1e-3;
    lay(P, B[name], W[o], W[o + 1], W[o + 2], s); }
  // the feet flat along the heading; the claw and its talons at the weapon's tip, opening by the posture's `open`
  for (const [n, j] of [["footL", 12], ["footR", 15]]) { AX[0] = cf; AX[1] = sf; AX[2] = 0; AX[3] = -sf; AX[4] = cf; AX[5] = 0; AX[6] = 0; AX[7] = 0; AX[8] = 1; lay(P, B[n], W[j * 3], W[j * 3 + 1], W[j * 3 + 2], S); }
  { const o = at(9), q = at(16), claw = look === "cone", open = clamp01(bruPosture(e, t)[15]);
    aimAxes(W[q] - W[o], W[q + 1] - W[o + 1], W[q + 2] - W[o + 2], T[6], T[7], T[8]); const f0 = AX[0], f1 = AX[1], f2 = AX[2], u0 = AX[6], u1 = AX[7], u2 = AX[8], r0 = AX[3], r1 = AX[4], r2 = AX[5];
    lay(P, B.claw, W[q], W[q + 1], W[q + 2], claw ? S : 1e-3);
    for (let i = 0; i < 3; i++) { const sp = (i - 1) * (.35 + RG.talonOpen * open), c = Math.cos(sp), sn = Math.sin(sp), down = i === 1 ? -.25 * (1 - open) : 0; // the middle talon below, the others either side
      const dx = f0 * c + r0 * sn + u0 * down, dy = f1 * c + r1 * sn + u1 * down, dz = f2 * c + r2 * sn + u2 * down; aimAxes(dx, dy, dz, u0, u1, u2); lay(P, B["talon" + i], W[q], W[q + 1], W[q + 2], claw ? S : 1e-3); } }
  writeSkin(P);
  const pulse = reduce ? .85 : .7 + .3 * Math.sin(t * 3.1), lode = e.bruPose === "lode" || e.bruPose === "lodeWind";
  F.emitK[0] = dead ? 0 : .9 * pulse; F.emitK[1] = dead ? 0 : look === "screen" ? .95 : .85; F.emitK[2] = dead ? 0 : look === "cone" ? (lode ? 1 : .8) : lode ? 1 : 0; F.emitK[3] = e.bruPose === "fire" && (Number(e.bruK) || 0) < .35 ? 1 : 0; F.emitA.fill(1);
  F.air = Math.max(0, Number(e.bruAir) || 0);
  return finish(F, e, env, P, yaw, S, dead, death, look);
}
function finish(F, e, env, P, yaw, S, dead, death, look) {
  F.kind = e.kind; F.tier = env.tier || "full"; F.mesh = bruiserMesh(F.tier, look); F.skin = P.skin; F.alpha = (e.fleeFade != null ? clamp01(e.fleeFade) : 1) * (dead ? 1 - clamp01((death - .65) / .35) : 1); F.hit = clamp01(Number(e.hitFlash) || 0) * .8;
  F.x = env.x; F.y = env.y; F.z = env.z; F.yaw = yaw; F.scale = S; F.shadow = 1; F.phase = e.bruPose || "rest"; F.contact = 0; F.cloud = false; return F;
}
// For the tests: a track's world joints (the rig's joints laid into the world this frame).
export const bruiserTrackJoints = (tr) => tr.world;
