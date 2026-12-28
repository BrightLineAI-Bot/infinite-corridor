// The Wandering Belfry in Close View (reworked 2026-12-27: "make it more mysterious and engaging"; made decrepit the same day, v3): the
// same eerie walking cathedral tower as its Standard View art, on the shared beast rig (close-view-beast-rig.ts). Its bones are roots
// laid each frame from the shared pose (belfry-rig.ts), so the views agree: 4 legs × 3 stones (capital, shaft, base of one dark stone,
// plates of the cold light on the faces that meet each gap; the shaft's bone stretched up and down to the span the pose gives it, a broken
// leg's stump squat), the nave (grimed, its courses' joints, stones fallen out and two long cracks at full; its ledge, the open belfry's
// posts and its eave ride on it; its lancets as the Standard View's BELFRY_WINDOWS, one whole pane with the Watcher's sigil lit in it, a
// dark door-mouth), the crooked spire (tilted, its finial snapped), the yoke's 2 halves, the verdigris bell, 4 shutters (the door-mouth
// and three window shutters), 4 stilts (a broken leg's timber-and-iron frame) and the strain (glowing cracks laid on the exposed leg's
// knee). 26 bones. Emissive channels: 1 the windows, the sigil and the legs' binding (flare for Choir Windows), 2 the strain's cracks
// (pulsing), 3 the bell (flashes as it tolls), 4 the door's throat (burns while it inhales). A broken leg's knee and foot are laid at
// nothing and its stilt is laid in their place. Meshes are built once per tier and cached; a frame writes only the bones.
import { BELFRY } from "./belfry.js?v=r1486-e7342682a554";
import { createBelfryPose, belfryPose, BEL_STRIDE, BELFRY_FORM, BEL_MAT } from "./belfry-rig.js?v=r1486-e7342682a554";
import { BELFRY_ART, BELFRY_WINDOWS, BELFRY_WINDOW } from "./belfry-render.js?v=r1486-e7342682a554";
import { BELFRY_PARTS } from "./belfry.js?v=r1486-e7342682a554";
import { defineSkeleton, createPose, resetPose, setWorldAxes, resolveBone, writeSkin, meshBuilder, clamp01, TIER_DETAIL } from "./close-view-beast-rig.js?v=r1486-e7342682a554";

const hex = (s) => parseInt(s.slice(1), 16), A = BELFRY_ART, FO = BELFRY_FORM, W = BELFRY_WINDOW;
const COL = Object.freeze({ stone: hex("#6f6b61"), stone2: hex("#5f5c53"), dark: hex("#45423b"), leg: hex("#545048"), grime: hex("#3f3c35"), course: hex("#3a3731"), wall: hex("#625e55"), seam: hex("#62c8f5"), sigil: hex("#e8e0ff"), sigilGlass: hex("#141a2c"), glass: hex("#9fb8cc"), moss: hex(A.moss), roof: hex(A.roof), timber: hex(A.timber), frame: hex("#7d5e40"), iron: hex(A.iron),
  bronze: hex(A.bronze), bronzeHi: hex(A.bronzeHi), window: hex(A.window), glow: hex(A.glow), maw: hex(A.maw), door: hex(A.door), strain: hex(A.strain) });
// Its budget (the beast slot's, and the catalogue's "about 2400" at full), its emissive channels and its presentation.
export const BELFRY_CV = Object.freeze({ triangles: Object.freeze({ full: 2600, balanced: 1400, low: 600 }), emit: Object.freeze({ window: 1, strain: 2, bell: 3, maw: 4 }),
  closeViewScale: .5, /* presentation only: a ten-tile tower would fill the chase camera's frame; its marks keep the true size */ deathMs: 4200, behind: .45,
  stiltHu: 1.15 /* a stilt's mesh half height (tiles): the span from a stump to the ground standing */ });
const LEGS = ["FL", "FR", "BL", "BR"], BONES = [];
for (const l of LEGS) BONES.push(`hip${l}`, `knee${l}`, `foot${l}`);
BONES.push("nave", "spire", "yokeL", "yokeR", "bell", "door", "shutL", "shutR", "shutB");
for (const l of LEGS) BONES.push(`stilt${l}`);
BONES.push("strain");
export const BELFRY_SKELETON = defineSkeleton(BONES.map((name) => ({ name, parent: null, at: [0, 0, 0] })));
export const BELFRY_BONES = BELFRY_SKELETON.count;
const BI = BELFRY_SKELETON.index;

// ---------------------------------------------------------------- the mesh (built once per tier)
function buildMesh(tier) {
  const mb = meshBuilder(BELFRY_SKELETON, TIER_DETAIL[tier] ?? 1), full = tier === "full", low = tier === "low", E = BELFRY_CV.emit, bv = full ? .14 : 0;
  const nh = FO.nave.half, nu = FO.nave.hu, ledgeZ = nu + FO.ledge.hu, postZ = nu + FO.ledge.hu * 2 + FO.post.hu, roofZ = postZ + FO.post.hu + FO.roof.hu;
  LEGS.forEach((l, li) => {
    // a leg (2026-12-27, v3): one broken column of one stone, its capital, shaft and base held apart by the tower's cold light: a lit seam
    // on each lower stone's top and, at full, a thread of the light up its heart across each gap
    const kh = FO.knee.half, ku = FO.knee.max, g = FO.gap, seam = (half, z) => { mb.color(COL.seam, E.window).box({ at: [0, 0, z], size: [half * 1.01, half * 1.01, .025], bevel: 0 }); }; void g; // a plate of the light on a face that meets a gap, its rim just proud of the stone

    mb.bone(`hip${l}`).color(COL.leg).box({ at: [0, 0, 0], size: [FO.hip.half, FO.hip.half, FO.hip.hu], taper: FO.hip.taper, bevel: bv }); if (!low) seam(FO.hip.half, -FO.hip.hu);
    mb.bone(`knee${l}`).color(COL.leg).box({ at: [0, 0, 0], size: [kh, kh, ku], taper: FO.knee.taper, bevel: bv }); if (!low) { seam(kh * (1 - FO.knee.taper), ku); seam(kh, -ku); }
    mb.bone(`foot${l}`).color(COL.leg).box({ at: [0, 0, 0], size: [FO.foot.half, FO.foot.half, FO.foot.hu], taper: FO.foot.taper, bevel: bv }); if (!low) seam(FO.foot.half * (1 - FO.foot.taper), FO.foot.hu);
    // the stilt: four timber uprights (low: one), its iron shoe, and at full two cross-braces and an iron band
    const sh = FO.stilt.half, H = BELFRY_CV.stiltHu; mb.bone(`stilt${l}`).color(COL.frame);
    if (low) mb.box({ at: [0, 0, 0], size: [sh * .6, sh * .6, H], bevel: 0 });
    else { for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) mb.box({ at: [x * sh, y * sh, 0], size: [.085, .085, H], bevel: 0 }); }
    if (full) {
      const bl = Math.hypot(sh * 2, H * 2) / 2; for (const [F, at] of [[[0, 1, 0], [sh, 0, 0]], [[1, 0, 0], [0, sh, 0]]]) mb.color(COL.timber).box({ at, F: [F[0] * sh * 2 / (bl * 2), F[1] * sh * 2 / (bl * 2), H * 2 / (bl * 2)], U: [0, 0, 1], size: [bl, .05, .05], bevel: 0 });
    }
    mb.color(COL.iron).box({ at: [0, 0, -H + FO.stilt.shoeHu], size: [FO.stilt.shoe, FO.stilt.shoe, FO.stilt.shoeHu], bevel: 0 });
  });
  // the nave and what rides on it: the ledge, the open belfry's four posts, its eave; the lancets on its four sides, two tiers of two
  mb.bone("nave").color(COL.wall).box({ at: [0, 0, 0], size: [nh, nh, nu], bevel: full ? .05 : 0 });
  if (full) for (const [x, y] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) mb.color(COL.dark).box({ at: [x * nh, y * nh, 0], size: [.14, .14, nu * 1.01], bevel: 0 }); // its corner quoins
  if (!low) for (const z of [-.86, -.3, .3]) mb.color(z < -.5 ? COL.grime : COL.course).box({ at: [0, 0, z * nu], size: [nh * 1.006, nh * 1.006, z < -.5 ? nu * .14 : .018], bevel: 0 }); // grime at its foot; the courses' joints
  if (full) for (const [fy, pts] of CRACKS) for (let k = 0; k + 1 < pts.length; k++) { const [u0, z0] = pts[k], [u1, z1] = pts[k + 1], du = (u1 - u0) * nh, dz = (z1 - z0) * nu, L = Math.hypot(du, dz); // a long crack down a side
    mb.color(COL.window).box({ at: [(u0 + u1) * .5 * nh, fy * (nh + .006), (z0 + z1) * .5 * nu], F: [du / L, 0, dz / L], U: [-dz / L, 0, du / L], size: [L * .5 + .02, .012, .022], bevel: 0 }); }
  if (full) for (const [fx, fy, u, z, w] of DECAY) mb.color(COL.window).box({ at: [fx * (nh + .005) + (!fx ? u * nh : 0), fy * (nh + .005) + (!fy ? u * nh : 0), z * nu], F: fx ? [0, fx, 0] : [fy, 0, 0], U: [0, 0, 1], size: [w, .02, w * .8], bevel: 0 }); // stones fallen out of its walls
  mb.color(COL.dark).box({ at: [0, 0, ledgeZ], size: [FO.ledge.half, FO.ledge.half, FO.ledge.hu], bevel: 0 });
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) mb.color(COL.stone).box({ at: [sx * FO.post.at, sy * FO.post.at, postZ], size: [FO.post.half, FO.post.half, FO.post.hu], bevel: 0 });
  mb.color(COL.roof).box({ at: [0, 0, roofZ], size: [FO.roof.half, FO.roof.half, FO.roof.hu], taper: FO.roof.taper, bevel: 0 });
  // its lancets, as the Standard View's (belfry-render.ts BELFRY_WINDOWS, by side forward, back, right, left, then tier, then place along
  // the face as that view runs it): the one whole pane with the Watcher's sigil lit in it, shattered ones (dark, a cold light low inside,
  // a shard or two left), hollow ones and ones filled in with stone
  for (let side = 0; side < 4; side++) { const fx = [1, -1, 0, 0][side], fy = [0, 0, 1, -1][side], F = fx ? [0, fx, 0] : [fy, 0, 0], U = [0, 0, 1], run = [1, -1, -1, 1][side]; // `run`: which way the view's places run along the face
    for (let ti = 0; ti < 2; ti++) for (let wi = 0; wi < 2; wi++) { const st = BELFRY_WINDOWS[side * 4 + ti * 2 + wi]; if (st < 0) continue;
      const z = (ti ? .55 : -.24) * nu, o = (wi ? .5 : -.5) * run, along = o * nh, at = [fx * (nh + .01) + (!fx ? along : 0), fy * (nh + .01) + (!fy ? along : 0), z], ww = nh * .2, wh = nu * .26;
      const pt = (du, dz, d) => [at[0] + (!fx ? du : 0) + fx * d, at[1] + (!fy ? du : 0) + fy * d, at[2] + dz];
      if (st === W.bricked) { mb.color(COL.dark).box({ at, F, U, size: [ww, .04, wh], bevel: 0 }); if (full) mb.box({ at: pt(0, wh + .12, 0), F, U, size: [ww, .04, .14], taper: 1, bevel: 0 }); continue; }
      if (st === W.sigil) { mb.color(low ? COL.sigil : COL.sigilGlass, E.window).box({ at, F, U, size: [ww, .03, wh], bevel: 0 }); if (low) continue; // low: a pale pane alone if (full) mb.box({ at: pt(0, wh + .14, 0), F, U, size: [ww, .03, .16], taper: 1, bevel: 0 });
        // the Watcher's sigil, in pale light: its eye's ring, the pupil, the closed lid above, the tools' three stars beneath
        const R = ww * .55, ring = full ? 8 : 6, cz = wh * .12, H = fx ? [0, fx, 0] : [fy, 0, 0]; mb.color(COL.sigil, E.window);
        mb.box({ at: pt(0, cz, .035), F, U, size: [R * .22, .012, R * .22], bevel: 0 });
        for (let k = 0; k < ring; k++) { const a = (k + .5) / ring * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
          mb.box({ at: pt(ca * R, cz + sa * R, .03), F: [H[0] * -sa, H[1] * -sa, ca], U: [H[0] * ca, H[1] * ca, sa], size: [R * Math.PI / ring * 1.05, .012, .035], bevel: 0 }); }
        mb.box({ at: pt(0, cz + R * 1.45, .03), F, U, size: [R * .3, .012, R * .1], bevel: 0 });
        if (full) for (const [du, dz] of [[-.42, -1.32], [.42, -1.58], [0, -2.1]]) mb.box({ at: pt(du * R, cz + dz * R * .7, .03), F, U, size: [R * .1, .012, R * .1], bevel: 0 });
        continue; }
      if (!full) { mb.color(COL.maw, E.window).box({ at, F, U, size: [ww, .03, wh], bevel: 0 }); continue; } // dark, the cold light faint in it
      mb.color(COL.window).box({ at, F, U, size: [ww, .03, wh], bevel: 0 }).box({ at: pt(0, wh + .14, 0), F, U, size: [ww, .03, .16], taper: 1, bevel: 0 });
      mb.color(COL.glow, E.window).box({ at: pt(0, -wh * .55, .01), F, U, size: [ww * .9, .012, wh * .4], bevel: 0 }); // the cold light low inside
      if (st === W.shattered) mb.color(COL.glass).box({ at: pt(-ww * .7, wh * .25, .02), F, U, size: [ww * .3, .01, wh * .35], taper: 1, bevel: 0 }).box({ at: pt(ww * .3, wh * .85, .02), F, U: [0, 0, -1], size: [ww * .35, .01, wh * .25], taper: 1, bevel: 0 }); } }
  // the door-mouth's pointed head and a faint light far inside it
  if (!low) mb.color(COL.door).box({ at: [nh + .01, 0, -nu * .45 + .55 + .14], F: [0, 1, 0], U: [0, 0, 1], size: [.3, .03, .16], taper: 1, bevel: 0 });
  if (!low) mb.color(COL.maw, E.window).box({ at: [nh - .02, 0, -nu * .45 - .4], F: [0, 1, 0], U: [0, 0, 1], size: [.18, .02, .1], bevel: 0 });
  mb.bone("spire").color(COL.roof).box({ at: [0, 0, 0], size: [FO.spire.half, FO.spire.half, FO.spire.hu], taper: FO.spire.taper, bevel: 0 });
  if (!low) mb.color(COL.iron).box({ at: [.05, .08, FO.spire.hu + .24], size: [.03, .03, .24], bevel: 0 }); // its snapped finial
  for (const b of ["yokeL", "yokeR"]) mb.bone(b).color(COL.timber).box({ at: [0, 0, 0], size: [FO.yoke.thick, FO.yoke.half, FO.yoke.thick], bevel: 0 });
  // the bell: hung down its bone's -u from its crown
  const L = FO.bell.length, lip = FO.bell.lip; mb.bone("bell").color(COL.bronze, E.bell).lathe({ at: [0, 0, 0], F: [0, 0, -1], U: [1, 0, 0], seg: full ? 14 : low ? 7 : 10, minSeg: 6,
    rings: low ? [[0, 0], [L * .2, lip * .36], [L * .85, lip * .82], [L, lip], [L * 1.02, 0]] : [[0, 0], [.02, lip * .28], [L * .2, lip * .36], [L * .55, lip * .5], [L * .85, lip * .82], [L, lip], [L * 1.02, lip * .9], [L * 1.02, 0]] });
  if (!low) mb.color(COL.bronzeHi, E.bell).box({ at: [0, 0, .08], size: [.08, .2, .08], bevel: 0 }); // its crown loop
  // the door-mouth (its leaf hinged at one side; the throat behind it burns as it inhales) and three window shutters
  mb.bone("door").color(COL.door).box({ at: [0, .32, 0], size: [.04, .32, .55], bevel: 0 }).color(COL.maw, E.maw).box({ at: [-.06, .32, 0], size: [.015, .26, .45], bevel: 0 });
  if (!low) for (const b of ["shutL", "shutR", "shutB"]) mb.bone(b).color(COL.timber).box({ at: [0, 0, 0], size: [.03, nh * .55, .1], bevel: 0 }).color(COL.glow, E.window).box({ at: [-.03, 0, -.18], size: [.012, nh * .5, .06], bevel: 0 });
  // the strain: glowing cracks over the knee's four faces (laid on the exposed leg)
  mb.bone("strain").color(COL.strain, E.strain); const kh = FO.knee.half + .015, ku = FO.knee.half * 1.3;
  for (let side = 0; side < (low ? 1 : 4); side++) { const fx = [1, -1, 0, 0][side], fy = [0, 0, 1, -1][side], F = fx ? [0, fx, 0] : [fy, 0, 0];
    for (let k = 0; k < (low ? 1 : 2); k++) { const z = (k ? -.35 : .3) * ku, o = (k ? .2 : -.15) * kh, ang = k ? -.5 : .45;
      mb.box({ at: [fx * kh + (!fx ? o : 0), fy * kh + (!fy ? o : 0), z], F, U: [Math.sin(ang) * (fx ? 0 : 1), Math.sin(ang) * (fy ? 0 : 1), Math.cos(ang)], size: [.05, .02, ku * .55], bevel: 0 }); } }
  return mb.done();
}
// where stones have fallen out of the nave's walls (full only): face normal x, y, place along the face (share of its half), height (share
// of its half height), half size (tiles); kept off the lancets and the door
const DECAY = Object.freeze([[1, 0, .92, .1, .12], [1, 0, -.15, .92, .1], [-1, 0, .1, -.6, .12], [0, 1, .95, .2, .11], [0, -1, -.92, -.5, .12]].map(Object.freeze));
// its long cracks (full only): a side (right +1, left -1) and the crack's points (place along the side and height, shares of its halves)
const CRACKS = Object.freeze([[1, Object.freeze([[.05, 1], [-.04, .5], [.06, .05], [-.02, -.45]])], [-1, Object.freeze([[-.1, .98], [.02, .55], [-.08, .12], [.04, -.3]])]].map(Object.freeze));
const MESHES = new Map();
export function belfryMesh(tier = "full") { let m = MESHES.get(tier); if (!m) { m = buildMesh(tier); MESHES.set(tier, m); } return m; }

// ---------------------------------------------------------------- a frame
export function createBelfryTrack() {
  return { pose: createPose(BELFRY_SKELETON), up: createBelfryPose(), deathAt: null, frame: { kind: "belfry", tier: "full", mesh: null, skin: null, boneCount: BELFRY_SKELETON.count, alpha: 1, hit: 0, emitK: new Float32Array(4), emitA: new Float32Array(4), x: 0, y: 0, z: 0, yaw: 0, scale: 1, shadow: 0, air: 0, phase: "", contact: 0, cloud: false } };
}
function lay(P, i, fx, fy, fz, rx, ry, rz, ux, uy, uz, x, y, z, s) { setWorldAxes(P, i, fx, fy, fz, rx, ry, rz, ux, uy, uz); P.scl[i] = s; const b = P.skeleton.bind; P.off[i * 3] = x - b[i * 3]; P.off[i * 3 + 1] = y - b[i * 3 + 1]; P.off[i * 3 + 2] = z - b[i * 3 + 2]; resolveBone(P, i); }
const GONE = 1e-3;
// the bones laid from the pose's blocks (belfry-rig.ts slots), and the shutters', stilts' and strain's bones, as indices (made once)
const SLOT_BONES = Int16Array.from([...LEGS.flatMap((l) => [`hip${l}`, `knee${l}`, `foot${l}`]), "nave", "spire", "yokeL", "yokeR"].map((n) => BI[n]));
const SLOT_OF = Int16Array.from([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 19, 20, 21]);
const SHUT_BONES = Int16Array.from(["shutL", "shutR", "shutB"].map((n) => BI[n]));
const STILT_BONES = Int16Array.from(LEGS.map((l) => BI[`stilt${l}`]));
export function sampleBelfry(tr, e, env) {
  const now = env.now, reduce = !!env.reduce, S = Math.max(.25, Math.min(4, (Number(env.scale) || 1) / Math.max(.6, Number(e.scale) || 1))) * BELFRY_CV.closeViewScale, dead = !!env.dead || !!e.dead;
  if (dead && tr.deathAt == null) tr.deathAt = now; if (!dead) tr.deathAt = null; const death = tr.deathAt == null ? 0 : (now - tr.deathAt) / BELFRY_CV.deathMs; if (death >= 1) return null;
  const t = reduce ? 0 : now / 1000, W = belfryPose(e, t, tr.up, 1), P = tr.pose, bx = (Number(e.x) || 0) + .5, by = (Number(e.y) || 0) + .5, gz = Number(env.z) || 0, B = W.b, c = W.c, s = W.s;
  resetPose(P);
  for (let k = 0; k < SLOT_BONES.length; k++) { const slot = SLOT_OF[k], o = slot * BEL_STRIDE, stilted = slot < 12 && slot % 3 !== 0 && ((B[o + 9] | 0) === BEL_MAT.frame || (B[o + 9] | 0) === BEL_MAT.iron);
    if (slot === 19) { const cr = B[o + 10] / (2 * (B[o + 7] || 1)), um = Math.hypot(cr, 1), ux = -s * cr / um, uy = c * cr / um, uz = 1 / um, rx = uy * 0 - uz * s, ry = uz * c - ux * 0, rz = ux * s - uy * c; // the crooked spire: its up tilted toward its right
      lay(P, SLOT_BONES[k], c, s, 0, rx, ry, rz, ux, uy, uz, env.x + (B[o] - s * B[o + 10] * .5 - bx) * S, env.y + (B[o + 1] + c * B[o + 10] * .5 - by) * S, gz + B[o + 2] * S, W.on[slot] ? S : GONE); continue; }
    const uz = slot < 12 && slot % 3 === 0 ? B[o + 7] / FO.hip.hu : slot < 12 && slot % 3 === 1 ? B[o + 7] / FO.knee.max : 1; // a shaft stretched to the span its stones leave it, a stump squat
    lay(P, SLOT_BONES[k], c, s, 0, -s, c, 0, 0, 0, uz, env.x + (B[o] - bx) * S, env.y + (B[o + 1] - by) * S, gz + B[o + 2] * S, W.on[slot] && !stilted ? S : GONE); }
  // the stilts: a broken leg's knee slot is its frame (laid at the frame's centre, its foot on the ground)
  for (let l = 0; l < 4; l++) { const o = (l * 3 + 1) * BEL_STRIDE, on = W.on[l * 3 + 1] && (B[o + 9] | 0) === BEL_MAT.frame, zc = B[o + 2] - B[o + 7] + BELFRY_CV.stiltHu;
    lay(P, STILT_BONES[l], c, s, 0, -s, c, 0, 0, 0, 1, env.x + (B[o] - bx) * S, env.y + (B[o + 1] - by) * S, gz + zc * S, on ? S : GONE); }
  // the strain: on the exposed leg's knee, swelling in as it comes
  { const x = W.exposed, o = (Math.max(0, x) * 3 + 1) * BEL_STRIDE; lay(P, BI.strain, c, s, 0, -s, c, 0, 0, 0, 1, env.x + (B[o] - bx) * S, env.y + (B[o + 1] - by) * S, gz + B[o + 2] * S, x >= 0 && W.exposeK > .02 && !dead ? S * (.6 + .4 * W.exposeK) : GONE); }
  { const Bl = W.bell; let ux = -Bl.dx, uy = -Bl.dy, uz = -Bl.dz; const um = Math.hypot(ux, uy, uz) || 1; ux /= um; uy /= um; uz /= um; // the bell's up runs from its mouth to its crown
    let fx = c, fy = s, fz = 0; const d = fx * ux + fy * uy + fz * uz; fx -= ux * d; fy -= uy * d; fz -= uz * d; const fm = Math.hypot(fx, fy, fz) || 1; fx /= fm; fy /= fm; fz /= fm;
    const rx = uy * fz - uz * fy, ry = uz * fx - ux * fz, rz = ux * fy - uy * fx, top = Bl.chain ? .45 * FO.bell.length : 0, cx = (Bl.chain ? Bl.x - Bl.dx * top : Bl.px), cy = (Bl.chain ? Bl.y - Bl.dy * top : Bl.py), cz = Bl.chain ? Bl.z - Bl.dz * top : Bl.pz;
    lay(P, BI.bell, fx, fy, fz, rx, ry, rz, ux, uy, uz, env.x + (cx - bx) * S, env.y + (cy - by) * S, gz + cz * S, S); }
  // the door: on the nave's front face, its leaf swung open about its hinge; the shutters on the other three faces
  { const o = 12 * BEL_STRIDE, nx = B[o], ny = B[o + 1], nz = B[o + 2] - FO.nave.hu * .45, h = FO.nave.half + .02, op = W.door * 1.45, oc = Math.cos(op), os = Math.sin(op);
    const hx = nx + c * h + s * .32, hy = ny + s * h - c * .32, fx = c * oc + s * os, fy = s * oc - c * os; // the hinge at the door's left, the leaf turned out
    lay(P, BI.door, fx, fy, 0, -fy, fx, 0, 0, 0, 1, env.x + (hx - bx) * S, env.y + (hy - by) * S, gz + nz * S, S);
    const z2 = B[o + 2] + FO.nave.hu * .78;
    for (let k = 0; k < 3; k++) { const ax = k === 0 ? -s : k === 1 ? s : -c, ay = k === 0 ? c : k === 1 ? -c : -s; lay(P, SHUT_BONES[k], ax, ay, 0, -ay, ax, 0, 0, 0, 1, env.x + (nx + ax * h - bx) * S, env.y + (ny + ay * h - by) * S, gz + z2 * S, S); } }
  writeSkin(P);
  const Fr = tr.frame, tier = env.tier || "full", flick = reduce ? 1 : .84 + .16 * Math.sin(t * 7 + Math.sin(t * 2.3) * 2), tolled = Math.min(1, Math.abs(Number(e.belSwing) || 0) * 1.2), pulse = reduce ? .85 : .65 + .35 * Math.sin(t * BELFRY.expose.pulse * Math.PI * 2);
  Fr.emitK[0] = dead ? 0 : (.7 + 1.1 * W.glow) * flick; Fr.emitK[1] = dead ? 0 : (.4 + 1.2 * pulse) * W.exposeK; Fr.emitK[2] = dead ? 0 : .1 + .5 * tolled; Fr.emitK[3] = dead ? 0 : .2 + 1.3 * W.door; Fr.emitA.fill(1);
  Fr.kind = "belfry"; Fr.tier = tier; Fr.mesh = belfryMesh(tier); Fr.skin = P.skin;
  Fr.alpha = (e.fleeFade != null ? clamp01(e.fleeFade) : 1) * (dead ? 1 - clamp01((death - .75) / .25) : 1) * (1 - (1 - BELFRY_CV.behind) * clamp01(Number(e.belOver) || 0)); Fr.hit = clamp01(Number(e.hitFlash) || 0) * .5;
  Fr.x = env.x; Fr.y = env.y; Fr.z = gz; Fr.yaw = W.yaw; Fr.scale = S; Fr.shadow = 0; Fr.air = 0; Fr.phase = e.belMove || (W.kneel > .5 ? "kneel" : "walk"); Fr.contact = 0; Fr.cloud = false;
  return Fr;
}
export const BELFRY_CV_RADIUS = BELFRY.radius;
