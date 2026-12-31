// The Foundry Bailiffs in Close View (Tim, 2026-12-12): the same three robots as their Standard View art, as solid skinned bodies on the
// shared beast rig (close-view-beast-rig.ts). Every bone is laid each frame exactly on the shared pose rig's joints (bruiser-rig.ts
// bruiserJoints) and aimed at the next one, so the views agree and no part can drift off: the head sits on the neck, the arms on the
// shoulders, the weapon in the right hand, the gun in the left, the feet where the rig plants them. Blue plate, chrome edges, glowing
// cyan seams; Rasterjack's screen head shows its bands of colour (emissive), Rictus's chrome skull-like faceplate its red eye lights and
// orange trim, Spindle's smooth seamed cone its sensor band, a ring of slit lights that turns, and its glowing tip. The claw's piston
// rod telescopes (one bone, uniformly scaled between the hand and the claw) and its three talons open. The sentry is a small body in
// the minion allowance. Meshes are built once per look and tier and cached; a frame writes only the bones. No allocation per frame.
import { BRUISERS, isBruiserTurret } from "./bruisers.js?v=r1562-dd3863d6616c";
import { bruHeading, empBall } from "./bruiser-moves.js?v=r1562-dd3863d6616c";
import { BRUISER_EMPOWERED } from "./bruisers.js?v=r1562-dd3863d6616c";
import { bruiserJoints, bruPosture, BRU_BODY, BRU_JOINTS, BRUISER_PISTON, SPINDLE_POINTS } from "./bruiser-rig.js?v=r1562-dd3863d6616c";
import { BRUISER_ART, BRUISER_ART_EMPOWERED } from "./bruiser-render.js?v=r1562-dd3863d6616c";
import { defineSkeleton, createPose, resetPose, setWorldAxes, resolveBone, writeSkin, meshBuilder, clamp01, kick, TIER_DETAIL } from "./close-view-beast-rig.js?v=r1562-dd3863d6616c";

const hex = (s) => parseInt(s.slice(1), 16);
const A = BRUISER_ART;
// The palette as vertex colours; the empowered Bailiffs' (bruisers.ts BRUISER_EMPOWERED.palette: black plate, red trim and glow) beside it.
const cols = (A) => Object.freeze({ plate: hex(A.plate), plateLight: hex(A.plateLight), plateDark: hex(A.plateDark), plateDeep: hex(A.plateDeep), plateHi: hex(A.plateHi), blued: hex(A.blued), chrome: hex(A.chrome), chromeDark: hex(A.chromeDark), seam: hex(A.seam), joint: hex(A.joint), core: hex(A.core),
  steel: hex(A.steel), steelDark: hex(A.steelDark), edge: hex(A.edge), haft: hex(A.haft), trim: hex(A.trim), eye: hex(A.eye), screen: hex(A.screen), bezel: hex(A.bezel), cone: hex(A.cone), coneLight: hex(A.coneLight), band: hex(A.band), slit: hex(A.slit), tip: hex(A.tip),
  gun: hex(A.gun), gunLight: hex(A.gunLight), muzzle: hex(A.muzzle), turretEye: hex(A.turretEye), bars: Object.freeze(A.bars.map(hex)) });
const COL = cols(BRUISER_ART), COL_EMP = cols(BRUISER_ART_EMPOWERED);
let LC = COL; // the palette of the body being built
// Emissive channels: 1 the core and seams, 2 the face (the screen's bands, the skull's eyes, the cone's slits), 3 the cone's tip and the
// claw's hum, 4 the muzzle's flash.
const E_CORE = 1, E_FACE = 2, E_TIP = 3, E_FLASH = 4;
export const BRUISER_RIG = Object.freeze({ closeViewScale: 1, turn: 8, deathMs: 1800, hitMs: 240, rodLen: BRU_BODY.weapon.claw + BRUISER_PISTON, talon: .13, talonOpen: .75, ringSpin: .9,
  // the sentry
  turret: Object.freeze({ closeViewScale: 1.4 }) });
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
// A limb along its bone's +f: a sculpted plate shell (a raised band near each end, a lighter ridge on top) over a blued core.
function limbShell(M, bone, len, r0, r1, col, seg, ridge = true) {
  if (seg <= 6) { M.bone(bone).color(col).lathe({ at: [0, 0, 0], F: [1, 0, 0], rings: [[-r0 * .2, 0], [0, r0], [len * .5, (r0 + r1) * .55], [len, r1], [len + r1 * .3, 0]], seg, minSeg: 5 }); return; } // the low tier: the shell alone
  M.bone(bone).color(LC.blued).lathe({ at: [0, 0, 0], F: [1, 0, 0], rings: [[-r0 * .3, 0], [-r0 * .2, r0 * .8], [0, r0 * .9], [len, r1 * .9], [len + r1 * .2, r1 * .75], [len + r1 * .3, 0]], seg, minSeg: 5 });
  M.color(col).lathe({ at: [0, 0, 0], F: [1, 0, 0], rings: [[len * .08, r0 * .95], [len * .14, r0 * 1.1], [len * .5, (r0 + r1) * .55], [len * .86, r1 * 1.1], [len * .92, r1 * .95]], seg, minSeg: 5, caps: false });
  if (ridge && seg >= 8) M.color(LC.plateLight).box({ at: [len * .5, 0, (r0 + r1) * .55], size: [len * .3, .016, .012], bevel: .4 });
}
// The metal bake (presentation, once a mesh): the shared beast shader has one specular for every beast, so polished blue steel is
// painted into the vertex colours the way the other machine beasts paint their plates' light (close-view-beast-knight.ts `tone`): faces
// turned up lifted toward a cool sheen, faces turned down darkened toward blued shadow, bevel facets (between two axes) given a bright
// edge, a faint glint where a face turns up and forward. Glows (emissive channels) are left alone. Subtle by design (BRUISER_METAL).
export const BRUISER_METAL = Object.freeze({ up: .26, down: .3, edge: .5, edgeFrom: .12, glint: .22, glintPow: 6, sheen: Object.freeze([.62, .78, 1]), shade: Object.freeze([.05, .08, .2]) });
function metalBake(mesh) {
  const C = mesh.colors, N = mesh.normals, S = mesh.skin, T = BRUISER_METAL;
  for (let v = 0; v < mesh.vertexCount; v++) { if (S[v * 4 + 1] > 0) continue; const nx = N[v * 3], ny = N[v * 3 + 1], nz = N[v * 3 + 2], o = v * 3;
    const up = Math.max(0, nz), dn = Math.max(0, -nz), edge = Math.max(0, Math.min(1, (1 - Math.max(Math.abs(nx), Math.abs(ny), Math.abs(nz)) - T.edgeFrom) * 3.5)), glint = Math.pow(Math.max(0, .6 * nz + .45 * nx + .2 * ny), T.glintPow);
    const lift = up * T.up + edge * T.edge + glint * T.glint;
    for (let k = 0; k < 3; k++) { let c = C[o + k]; c = c * (1 - dn * T.down) + T.shade[k] * dn * T.down; c = c + (T.sheen[k] - c) * Math.min(.7, lift * .55) + c * lift * .25; C[o + k] = Math.max(0, Math.min(1, c)); } }
  return mesh;
}
function buildBody(look, tier, C = COL) {
  LC = C; try { return buildBodyIn(look, tier, C); } finally { LC = COL; }
}
function buildBodyIn(look, tier, C) {
  const M = meshBuilder(BRUISER_SKELETON, TIER_DETAIL[tier]), low = tier === "low", full = tier === "full", seg = low ? 6 : full ? 10 : 8, R = BRUISERS[Object.keys(LOOK_OF).find((k) => LOOK_OF[k] === look)], Bd = BRU_BODY;
  const sh = Bd.shoulderZ - Bd.chest; // the shoulders' height over the chest joint
  // pelvis: a bevelled plate, its belt, a hip skirt plate each side
  M.bone("pelvis").color(C.plateDark).box({ at: [0, 0, -.02], size: [.14, .18, .07], bevel: .3 }); M.color(C.chromeDark).box({ at: [.02, 0, .045], size: [.13, .17, .018], bevel: .3 });
  for (const s of [-1, 1]) M.color(C.plate).box({ at: [.02, s * .17, -.06], size: [.1, .035, .08], bevel: .3, F: [1, 0, 0], U: [0, s * .25, 1] });
  // the abdomen: stacked rings (a jointed waist), on the chest bone below its plate
  M.bone("chest"); for (let i = 0; i < (low ? 1 : 3); i++) M.color(i % 2 ? C.blued : C.joint).lathe({ at: [0, 0, -.25 + i * .05], F: [0, 0, 1], rings: [[0, .12 - i * .01], [.035, .135 - i * .01]], seg, rs: 1.2 });
  if (look === "screen") { // Rasterjack: a boxy chest, a vented panel with wiring, round shoulder domes
    M.color(C.plate).box({ at: [.01, 0, .04], size: [.21, .29, .21], bevel: .22 });
    M.color(C.plateHi).box({ at: [.02, 0, .23], size: [.18, .25, .02], bevel: .35 }); // the top plate
    M.color(C.chromeDark).box({ at: [.215, 0, .03], size: [.012, .2, .14], bevel: .3 }); M.color(C.plateDeep).box({ at: [.222, 0, .03], size: [.008, .17, .11] }); // the vented panel's frame and well
    for (let i = 0; i < (low ? 3 : 6); i++) M.color(C.blued).box({ at: [.232, 0, .12 - i * (low ? .07 : .036)], size: [.006, .155, .008] }); // its slats
    M.color(C.core, E_CORE).box({ at: [.232, .13, .14], size: [.006, .02, .02] }); M.color(C.eye, E_FACE).box({ at: [.232, .13, .1], size: [.006, .012, .012] }); // status lights
    if (!low) for (const s of [-1, 1]) { const col = s < 0 ? 0xc8402a : 0xe8a43a; for (let i = 0; i < 4; i++) M.color(col).box({ at: [.18 - i * .1, s * (.28 + .015 * Math.sin(i)), .1 - i * .035], size: [.055, .013, .013], F: [1, 0, -.35] }); } // wiring looping round its flanks to the back
    M.color(C.plateDark).box({ at: [-.22, 0, .05], size: [.04, .2, .16], bevel: .3 }); M.color(C.chromeDark); for (let i = 0; i < 3; i++) M.box({ at: [-.262, 0, .12 - i * .06], size: [.008, .15, .016] }); // the backpack's vents
    for (const s of [-1, 1]) { M.color(C.plate).ellipsoid({ at: [0, s * Bd.shoulderW, sh + .02], radius: [.165, .15, .145], rings: low ? 3 : 6, seg: low ? 7 : 12 });
      M.color(C.chrome).lathe({ at: [0, s * Bd.shoulderW, sh - .045], F: [0, 0, 1], rings: [[0, .158], [.025, .16]], seg: low ? 8 : 14, caps: false, rs: 1.08 });
      M.color(C.plateHi).ellipsoid({ at: [.03, s * (Bd.shoulderW + .02), sh + .1], radius: [.08, .07, .04], rings: 2, seg: low ? 5 : 8 }); }
  } else if (look === "skull") { // Rictus: an angular V chest, a glowing arc band, flared spiked pauldrons, orange trim
    M.color(C.plate).slab({ at: [.02, 0, .02], F: [0, 1, 0], U: [0, 0, 1], thick: .38, bevel: .025, points: [[-.33, .22], [.33, .22], [.3, .1], [.11, -.17], [-.11, -.17], [-.3, .1]] });
    M.color(C.plateHi).slab({ at: [.215, 0, .05], F: [0, 1, 0], U: [0, 0, 1], thick: .03, bevel: .01, points: [[-.25, .16], [.25, .16], [.09, -.12], [-.09, -.12]] });
    for (let i = 0; i < (low ? 5 : 9); i++) { const n = low ? 5 : 9, a = (i / (n - 1) - .5) * 1.6, y = Math.sin(a) * .17, z = .12 - (1 - Math.cos(a)) * .16; M.color(0xffa04a, E_CORE).box({ at: [.235, y, z], size: [.008, .02, .011], F: [1, 0, 0], U: [0, Math.sin(a) * .6, 1] }); } // the arc band
    M.color(C.trim).box({ at: [.232, 0, -.1], size: [.01, .09, .012] }); for (const s of [-1, 1]) M.color(C.trim).box({ at: [.22, s * .23, .08], size: [.012, .012, .1], F: [1, 0, 0], U: [0, s * -.75, 1] }); // the V's orange edges
    M.color(C.plateDark).box({ at: [-.2, 0, .05], size: [.035, .2, .14], bevel: .3 });
    for (const s of [-1, 1]) { M.color(C.plate).ellipsoid({ at: [0, s * (Bd.shoulderW + .06), sh + .03], radius: [.17, .22, .09], rings: low ? 3 : 5, seg: low ? 7 : 11 }); // flared: wide and low
      M.color(C.trim).lathe({ at: [0, s * (Bd.shoulderW + .06), sh - .015], F: [0, 0, 1], rings: [[0, .19], [.018, .192]], rs: 1.12, seg: low ? 8 : 12, caps: false });
      for (let k = 0; k < (low ? 2 : 3); k++) { const a = (k - 1) * .55; M.color(C.chrome).lathe({ at: [Math.sin(a) * .07, s * (Bd.shoulderW + .13), sh + .09], F: [Math.sin(a) * .3, s * .7, 1], rings: [[0, .035], [.16 - Math.abs(k - 1) * .04, 0]], seg: low ? 4 : 6 }); } } // the spikes, up and out
  } else { // Spindle: a sleek tapered chest of layered faceted plates, small faceted shoulders stacked in plates
    M.color(C.plate).lathe({ at: [.01, 0, -.17], F: [0, 0, 1], rings: [[0, .13], [.12, .2], [.3, .26], [.4, .22], [.43, .12]], seg: 8, smooth: false, rs: 1.15, us: .8 });
    for (let i = 0; i < (low ? 1 : 3); i++) M.color(i === 1 ? C.plateHi : C.plateLight).lathe({ at: [.02, 0, .02 + i * .07], F: [0, 0, 1], rings: [[0, .23 - i * .02], [.035, .245 - i * .02]], seg: 8, smooth: false, rs: 1.15, us: .8, caps: false }); // the overlapping plates
    M.color(C.core, E_CORE).lathe({ at: [.215, 0, .04], F: [1, 0, 0], rings: [[0, .035], [.01, .03], [.012, 0]], seg: 6, smooth: false }); // a faceted core
    for (const s of [-1, 1]) M.color(C.seam, E_CORE).box({ at: [.2, s * .1, .14], size: [.006, .05, .006], F: [1, 0, 0], U: [0, s * .45, 1] });
    for (const s of [-1, 1]) for (let k = 0; k < (low ? 1 : 2); k++) M.color(k ? C.plateLight : C.plate).lathe({ at: [0, s * (Bd.shoulderW - .02), sh - .04 + k * .06], F: [0, 0, 1], rings: [[0, .12 - k * .03], [.05, .13 - k * .03], [.08, .07 - k * .02]], seg: 6, smooth: false });
  }
  // the head (its centre at the head bone; the spindle's slit lights follow its facets)
  { const nu = Bd.neckUp[look] ?? Bd.headUp; M.bone("head").color(C.joint).lathe({ at: [0, 0, -nu], F: [0, 0, 1], rings: [[0, .07], [nu * .5, .06], [nu * .8, .055]], seg: low ? 5 : 8 }); if (look === "cone") M.color(C.blued).lathe({ at: [0, 0, -nu * .55], F: [0, 0, 1], rings: [[0, .085], [.03, .09], [.05, .06]], seg: low ? 6 : 8, smooth: false }); } // a faceted collar ring on the spindle's neck
  if (look === "screen") {
    M.color(C.plateDark).box({ at: [0, 0, .03], size: [.125, .205, .165], bevel: .2 }); M.color(C.plateHi).box({ at: [-.02, 0, .195], size: [.1, .18, .014], bevel: .4 });
    M.color(C.bezel).box({ at: [.124, 0, .04], size: [.008, .172, .122] }); M.color(C.screen).box({ at: [.13, 0, .04], size: [.006, .152, .107] });
    const bars = C.bars, n = low ? 4 : bars.length; for (let i = 0; i < n; i++) { const y = -.135 + .27 * (i + .5) / n; M.color(bars[i % bars.length], E_FACE).box({ at: [.137, y, .06], size: [.004, .27 / n / 2, .07] }); }
    M.color(0x141420).box({ at: [.136, 0, -.04], size: [.004, .135, .02] });
    M.color(C.chromeDark); for (let i = 0; i < (low ? 2 : 4); i++) M.box({ at: [-.124, 0, -.04 + i * .04], size: [.006, .13, .008] });
    for (const s of [-1, 1]) M.color(C.chromeDark).box({ at: [0, s * .21, .03], size: [.09, .008, .12], bevel: .3 }); // the casing's side ribs
    M.color(C.eye, E_FACE).box({ at: [.127, .16, -.08], size: [.006, .012, .012] });
  } else if (look === "skull") { // a chrome faceplate under a blue armoured cranium: deep red-lit sockets, cheek plates, a jaw of teeth, orange trim on top
    M.color(C.chrome).ellipsoid({ at: [.02, 0, .0], radius: [.155, .15, .17], rings: low ? 4 : 7, seg: low ? 7 : 12 });
    M.color(C.plate).ellipsoid({ at: [-.1, 0, .04], radius: [.115, .16, .14], rings: low ? 3 : 6, seg: low ? 7 : 12 }); // the cranium plate over the back only: from above the chrome skull shows
    M.color(C.trim).box({ at: [-.015, 0, .163], size: [.09, .016, .012], bevel: .4, F: [1, 0, .05] }); // its orange crest down the skull's crown (seen from above)
    M.color(C.trim).lathe({ at: [-.07, 0, .04], F: [-1, 0, .35], rings: [[0, .145], [.014, .147]], seg: low ? 8 : 14, caps: false, rs: 1.1 }); // the trim round the cranium plate's front edge
    for (const s of [-1, 1]) { M.color(0x08090f).ellipsoid({ at: [.115, s * .062, .045], radius: [.06, .05, .06], rings: 3, seg: low ? 5 : 8 }); // deep sockets, open to the brow so they read from above
      M.color(C.eye, E_FACE).ellipsoid({ at: [.162, s * .062, .04], radius: [.024, .032, .034], rings: 2, seg: low ? 4 : 6 });
      M.color(C.chromeDark).box({ at: [.08, s * .135, -.06], size: [.07, .02, .05], bevel: .3, F: [1, 0, 0], U: [0, s * .3, 1] }); M.color(C.trim).box({ at: [.13, s * .13, -.03], size: [.03, .012, .01] }); } // cheek plates, orange-edged
    M.color(0x08090f).box({ at: [.162, 0, -.03], size: [.01, .02, .026] }); // the nose
    M.color(C.chromeDark).box({ at: [.11, 0, -.12], size: [.06, .1, .04], bevel: .3 }); M.color(0x08090f).box({ at: [.15, 0, -.11], size: [.02, .09, .028] }); // the jaw and its mouth
    M.color(C.chrome); for (let i = 0; i < (low ? 3 : 6); i++) { const n = low ? 3 : 6; M.box({ at: [.168, -.075 + i * (.15 / (n - 1)), -.11], size: [.008, .009, .022] }); } // its teeth
  } else { // the spindle: two faceted points about a sensor band, the chin forward and down, the crown back and up; slits on the band's facets
    const P = SPINDLE_POINTS, n = Bd.spindle.facets, v = (i) => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]];
    for (let k = 0; k < n; k++) { const k2 = (k + 1) % n, lo0 = v(2 + k), lo1 = v(2 + k2), hi0 = v(2 + n + k), hi1 = v(2 + n + k2);
      M.color(k % 2 ? C.cone : C.coneLight).poly([v(0), lo1, lo0]); // the lower point (to the chin)
      M.color(k % 2 ? C.coneLight : C.cone).poly([v(1), hi0, hi1]); // the upper point (to the crown)
      M.color(C.chromeDark).poly([lo0, lo1, hi1, hi0]); // the band
      if (!low || k % 2 === 0) { const c = [(lo0[0] + lo1[0] + hi0[0] + hi1[0]) / 4, (lo0[1] + lo1[1] + hi0[1] + hi1[1]) / 4, (lo0[2] + lo1[2] + hi0[2] + hi1[2]) / 4], nm = Math.hypot(c[0], c[1], c[2] * .1) || 1;
        M.color(C.slit, E_FACE).box({ at: [c[0] * 1.03, c[1] * 1.03, c[2]], size: [.004, .02, .006], F: [c[0] / nm, c[1] / nm, 0] }); } }
    const cr = v(1); M.color(C.tip, E_TIP).ellipsoid({ at: cr, radius: [.026, .026, .026], rings: 2, seg: low ? 4 : 6 }); // the crown's glow
  }
  // the arms (each segment along its bone's +f), the elbows in blued steel, the hands
  for (const s of ["L", "R"]) { limbShell(M, "upper" + s, Bd.upper, .085, .08, look === "cone" ? C.plateLight : C.plate, seg); M.color(C.blued).ellipsoid({ at: [Bd.upper, 0, 0], radius: [.078, .078, .078], rings: 3, seg: low ? 5 : 8 });
    limbShell(M, "fore" + s, Bd.fore, .09, look === "skull" ? .125 : .11, C.plateLight, seg); M.color(look === "skull" ? C.trim : C.chromeDark).lathe({ at: [Bd.fore * .8, 0, 0], F: [1, 0, 0], rings: [[0, .118], [.035, .12]], seg, caps: false });
    M.bone("hand" + s).color(C.chromeDark).box({ at: [.03, 0, 0], size: [.05, .058, .052], bevel: .3 }); M.color(C.blued).box({ at: [.07, 0, .02], size: [.02, .05, .02], bevel: .3 }); }
  // the weapon, on the right hand (+f its blade, haft, or the claw's rod)
  if (R.weapon === "sword") { M.bone("handR").color(C.chrome).box({ at: [.07, 0, 0], size: [.016, .115, .022], bevel: .3 }); M.color(C.steel).slab({ at: [.08, 0, 0], F: [1, 0, 0], U: [0, 1, 0], thick: .018, bevel: .005, points: [[0, -.055], [.68, -.055], [.77, 0], [.68, .055], [0, .055]] });
    M.color(C.steelDark).box({ at: [.4, 0, 0], size: [.3, .012, .011] }); // the fuller
    M.color(C.edge, E_CORE).box({ at: [.42, .057, 0], size: [.34, .004, .006] }); M.color(C.edge, E_CORE).box({ at: [.42, -.057, 0], size: [.34, .004, .006] }); }
  else if (R.weapon === "axe") { M.bone("handR").color(C.haft).lathe({ at: [-.08, 0, 0], F: [1, 0, 0], rings: [[0, .022], [Bd.weapon.axe + .08, .02]], seg: low ? 5 : 7 });
    M.color(C.steel).slab({ at: [Bd.weapon.axe - .04, 0, 0], F: [1, 0, 0], U: [0, 1, 0], thick: .03, bevel: .006, points: [[-.12, .02], [.12, .02], [.16, .2], [0, .24], [-.16, .2]] });
    M.color(C.trim).box({ at: [Bd.weapon.axe - .04, .225, 0], size: [.14, .012, .02] }); M.color(C.steelDark).slab({ at: [Bd.weapon.axe - .04, 0, 0], F: [1, 0, 0], U: [0, -1, 0], thick: .025, points: [[-.05, 0], [.05, 0], [0, .1]] }); }
  else { M.bone("rod").color(C.chrome).lathe({ at: [0, 0, 0], F: [1, 0, 0], rings: [[0, .028], [RG.rodLen, .028]], seg: low ? 5 : 7 });
    M.bone("claw").color(C.chromeDark).ellipsoid({ at: [0, 0, 0], radius: [.05, .06, .06], rings: 3, seg: low ? 6 : 8 }); M.color(C.core, E_TIP).ellipsoid({ at: [.04, 0, 0], radius: [.015, .02, .02], rings: 2, seg: 5 });
    for (let i = 0; i < 3; i++) { M.bone("talon" + i).color(C.steel).box({ at: [RG.talon * .45, 0, 0], size: [RG.talon * .5, .014, .02], taper: .4 }); M.color(C.steel).poly([[RG.talon * .9, -.014, 0], [RG.talon * 1.2, 0, -.03], [RG.talon * .9, .014, 0]]); } }
  // the gun, on the left hand
  if (R.gun === "rifle") { M.bone("handL").color(C.gun).box({ at: [Bd.gun.rifle * .45, 0, 0], size: [Bd.gun.rifle * .55, .025, .035], bevel: .3 }); M.color(C.gunLight).box({ at: [.1, 0, .05], size: [.06, .012, .012] }); M.color(C.gun).box({ at: [-.06, 0, -.02], size: [.07, .025, .045] }); M.color(C.muzzle, E_FLASH).ellipsoid({ at: [Bd.gun.rifle + .04, 0, 0], radius: [.04, .03, .03], rings: 2, seg: 5 }); }
  else if (R.gun === "cannon") { M.bone("handL").color(C.gun).lathe({ at: [-.04, 0, 0], F: [1, 0, 0], rings: [[0, .05], [Bd.gun.cannon + .04, .055], [Bd.gun.cannon + .04, 0]], seg: low ? 6 : 9 }); M.color(C.trim).lathe({ at: [Bd.gun.cannon - .02, 0, 0], F: [1, 0, 0], rings: [[0, .062], [.04, .062]], seg: low ? 6 : 9 }); M.color(C.muzzle, E_FLASH).ellipsoid({ at: [Bd.gun.cannon + .07, 0, 0], radius: [.05, .05, .05], rings: 2, seg: 5 }); }
  else { M.bone("handL").color(C.gun).box({ at: [Bd.gun.pistol * .5, 0, .01], size: [Bd.gun.pistol * .5, .022, .03], bevel: .3 }); M.color(C.gunLight).box({ at: [Bd.gun.pistol * .8, 0, .01], size: [.02, .03, .036] }); M.color(C.muzzle, E_FLASH).ellipsoid({ at: [Bd.gun.pistol + .04, 0, 0], radius: [.035, .03, .03], rings: 2, seg: 5 }); }
  // the legs: sculpted thigh and shin plates, chrome knee guards, heavy boots with a toe plate
  for (const s of ["L", "R"]) { limbShell(M, "thigh" + s, Bd.thigh, .1, .095, C.plate, seg); M.color(C.chrome).ellipsoid({ at: [Bd.thigh, 0, .03], radius: [.065, .085, .085], rings: 3, seg: low ? 5 : 8 });
    limbShell(M, "shin" + s, Bd.shin, .09, .108, look === "skull" ? C.plate : C.plateLight, seg);
    M.bone("foot" + s).color(C.plateDark).box({ at: [.04, 0, -.02], size: [.15, .095, .055], bevel: .3, taper: .2 }); M.color(C.chromeDark).box({ at: [.13, 0, -.05], size: [.06, .09, .02], bevel: .3 });
    if (!low) M.color(look === "skull" ? C.trim : C.plateHi).box({ at: [.1, 0, .03], size: [.05, .07, .012], bevel: .4 }); }
  return metalBake(M.done());
}
function buildTurret(tier, C = COL) {
  const M = meshBuilder(TURRET_SKELETON, TIER_DETAIL[tier]), low = tier === "low";
  M.bone("base").color(C.chromeDark); for (let i = 0; i < 3; i++) { const a = i * 2.0944 + .5; M.box({ at: [Math.cos(a) * .15, Math.sin(a) * .15, .08], size: [.15, .02, .02], F: [Math.cos(a), Math.sin(a), -.55] }); }
  M.color(C.plateDark).lathe({ at: [0, 0, .12], F: [0, 0, 1], rings: [[0, .08], [.06, .07]], seg: low ? 6 : 9 });
  M.bone("dome").color(C.plate).ellipsoid({ at: [0, 0, 0], radius: [.2, .18, .13], rings: low ? 3 : 5, seg: low ? 7 : 11 }); M.color(C.plateLight).ellipsoid({ at: [-.03, 0, .07], radius: [.1, .08, .05], rings: 2, seg: 6 });
  for (const s of [-1, 1]) M.color(C.gunLight).lathe({ at: [.1, s * .05, -.01], F: [1, 0, 0], rings: [[0, .025], [.25, .022]], seg: low ? 5 : 7 });
  M.color(C.turretEye, E_FACE).ellipsoid({ at: [.17, 0, .04], radius: [.025, .025, .025], rings: 2, seg: 5 }); M.color(C.seam, E_CORE).ellipsoid({ at: [0, 0, .13], radius: [.02, .02, .02], rings: 2, seg: 5 });
  M.color(C.muzzle, E_FLASH).ellipsoid({ at: [.38, 0, -.01], radius: [.04, .06, .04], rings: 2, seg: 5 });
  return metalBake(M.done());
}
export const TURRET_SKELETON = defineSkeleton([{ name: "base", parent: null, at: [0, 0, 0] }, { name: "dome", parent: null, at: [0, 0, .26] }]); // both roots, laid each frame
export function bruiserMesh(tier = "full", look = "screen", empowered = false) { const key = `${look}:${tier}${empowered ? ":emp" : ""}`, C = empowered ? COL_EMP : COL; let m = MESHES.get(key); if (!m) { m = look === "turret" ? buildTurret(tier, C) : buildBody(look, tier, C); MESHES.set(key, m); } return m; }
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
  F.kind = e.kind; F.tier = env.tier || "full"; F.mesh = bruiserMesh(F.tier, look, !!e.bruEmpowered); F.skin = P.skin; F.alpha = (e.fleeFade != null ? clamp01(e.fleeFade) : 1) * (dead ? 1 - clamp01((death - .65) / .35) : 1); F.hit = clamp01(Number(e.hitFlash) || 0) * .8;
  F.x = env.x; F.y = env.y; F.z = env.z; F.yaw = yaw; F.scale = S; F.shadow = 1; F.phase = e.bruPose || "rest"; F.contact = 0; F.cloud = false; return F;
}
// For the tests: a track's world joints (the rig's joints laid into the world this frame).
export const bruiserTrackJoints = (tr) => tr.world;

// The empowered Bailiffs in Close View (bruisers.ts BRUISER_EMPOWERED): the rocket pack's red jets while it bursts, the ball it charges,
// carries over its head or throws, and the flames standing along its burning trail (the trail's scorch is on the floor: the ground
// capture). Glow cards only, a fixed number a robot (at most 2 jets, 1 ball, 6 trails × 4 flames); reduced motion holds them still.
const EB = { stage: "", x: 0, y: 0, z: 0, r: 0, k: 0 };
export const BRUISER_EMP_CARDS = Object.freeze({ flames: 4, flameH: .45, flameW: .12 });
export function drawBruiserEmpCloseFx(enemies, card, reduce = false, now = 0) {
  const P = BRUISER_EMPOWERED.palette, flame = hex(P.flame), hot = hex(P.flameHot), ball = hex(P.ball), ballHot = hex(P.ballHot), t = reduce ? 0 : now / 1000, Cd = BRUISER_EMP_CARDS;
  for (const e of enemies || []) {
    if (!e?.bruEmpowered || e.dead || !e.bruEmp) continue; const sc = Number(e.scale) || 1.15, x = e.x + .5, y = e.y + .72;
    const fl = Number(e.bruRocket) || 0; if (fl > 0) { const h = bruHeading(e), L = (.3 + .5 * fl) * sc * (reduce ? 1 : .85 + .15 * Math.sin(t * 40));
      for (const sg of [-1, 1]) { const bx = x - h.x * .25 * sc - h.y * sg * .12 * sc, by = y - h.y * .25 * sc + h.x * sg * .12 * sc; card(bx - h.x * L * .5, by - h.y * L * .5, .55 * sc, .55 * sc + .22 * sc, L * .5, 11, .75, flame, 0); card(bx - h.x * L * .25, by - h.y * L * .25, .6 * sc, .6 * sc + .12 * sc, L * .25, 11, .9, hot, 0); } }
    const B = empBall(e, EB); if (B) { const bx = B.x + .5, by = B.y + .72, z = (B.stage === "fly" ? .6 : B.z + .4) * (B.stage === "fly" ? 1 : 1), r = B.r * (reduce ? 1 : 1 + .06 * Math.sin(t * 14));
      card(bx, by, z - r * 1.6, z + r * 1.6, r * 1.6, 11, .35, ball, 0); card(bx, by, z - r, z + r, r, 11, .85, ball, 0); card(bx, by, z - r * .45, z + r * .45, r * .45, 11, 1, ballHot, 0); }
    for (const q of e.bruEmp.trail || []) { if (!q.on) continue; const a = Math.min(1, q.left);
      for (let i = 0; i < Cd.flames; i++) { const f = (i + .5) / Cd.flames, fx = q.x0 + (q.x1 - q.x0) * f + .5, fy = q.y0 + (q.y1 - q.y0) * f + .72, hgt = Cd.flameH * a * (reduce ? .8 : .7 + .3 * Math.abs(Math.sin(t * 11 + i * 1.7 + q.x0)));
        card(fx, fy, 0, hgt, Cd.flameW, 11, .7 * a, flame, 0); card(fx, fy, 0, hgt * .55, Cd.flameW * .5, 11, .85 * a, hot, 0); } }
  }
}
