// The Sidelong in Close View (the rework, 2026-12-28; Tim: "a body she can see and attack ... AAA feel"): the same thin, folded-over
// wading thing as its Standard View art, on the shared beast rig (close-view-beast-rig.ts). Its bones are laid each frame along the
// shared pose (sidelong-rig.ts), so the two views agree joint for joint: 6 body bones (the wading leg's shin and thigh, the tucked leg on
// the thigh, the spine, the hunched back with its pale bone plates and hanging moss, the neck, the long eyeless head), 6 arms of 5 bones
// each (the last carrying a long three-fingered hand), and the false image of Both Edges as 4 bones of its own (leg, body, neck, head) in
// a dusk glow. 40 bones: the slot's most. The plates are emissive channel 1 (they light when it is caught in her sight or lies open), the
// false image channel 2 (its own fade). Unseen it is drawn thin (`unseen`), but a reaching arm is solid; near Close View's camera (which
// rides behind her, where it keeps) its body is not drawn, so it never fills the lens, and its arms still reach in from behind. Meshes are built once per tier and cached; a frame writes only the bones. No
// allocation per frame.
import { SIDELONG_VIEW } from "./sidelong.js?v=r1541-438450d7127f";
import { createSidelongPose, sidelongPose, SIDELONG_FORM, SIDELONG_SEGS } from "./sidelong-rig.js?v=r1541-438450d7127f";
import { defineSkeleton, createPose, resetPose, setWorldAxes, resolveBone, writeSkin, meshBuilder, clamp01, TIER_DETAIL } from "./close-view-beast-rig.js?v=r1541-438450d7127f";

const hex = (s) => parseInt(s.slice(1), 16), FO = SIDELONG_FORM;
// a shade lighter than the Standard View's (the scene's fog and light grey a dark body to nothing)
const COL = Object.freeze({ bark: hex("#8d887a"), barkDark: hex("#534f46"), barkLit: hex("#bab3a0"), lichen: hex("#9fb07a"), joint: hex("#cdc6b0"), head: hex("#6b665b"), crown: hex("#d6d0bd"), plate: hex("#ffe2a0"), claw: hex("#f2efe2"), fake: hex("#9a8fcc") }); // sidelong-render.ts SIDELONG_ART, lifted
// Its budget (the beast slot's), emissive channels, the death's length, the arm segment's bind length, the unseen and near-camera fades
// (the camera rides `cam` tiles behind her along her look: within `near` tiles of it the body is not drawn); its plates' light at most
// `plateMax` (above 1 it runs white), lying open pulsing up by `openGlow` (was 1.3: it sat white-hot, its pulse lost under the cap).
export const SIDELONG_CV = Object.freeze({ triangles: Object.freeze({ full: 5000, balanced: 3000, low: 1200 }), emit: Object.freeze({ plate: 1, fake: 2 }), deathMs: 3600,
  armSeg: 1, unseen: .55, cam: 2.5, camZ: 3.2, near: 2, lens: 1.5, fakeGlow: .55, closeViewScale: 1, plateMax: 1.05, openGlow: .75,
  // its arms and hands (the AAA pass): a segment's root radius (`r0`, thinning `thin` a segment), its profile ([along, radius] of its
  // length and r0: swelling near the root, pinched before the knuckle); the palm's half sizes; each finger's [spread (radians), length
  // (tiles)], its three bones' shares (the balanced tier two, `bonesB`, and a coarser profile, `profileB`), its radius, its curl down at each knuckle and fan outward; the claw's length
  hand: Object.freeze({ r0: .066, thin: .1, profile: Object.freeze([[0, .72], [.1, .88], [.3, .8], [.62, .5], [.86, .56], [1, .62]]), profileB: Object.freeze([[0, .72], [.14, .84], [.6, .5], [1, .62]]), palm: Object.freeze([.1, .075, .03]),
    fingers: Object.freeze([Object.freeze([-.5, .42]), Object.freeze([-.16, .5]), Object.freeze([.18, .48]), Object.freeze([.95, .26])]), bones: Object.freeze([.45, .33, .22]), bonesB: Object.freeze([.55, .45]), fingerR: .018, curl: .28, fan: .12, claw: .07 }) });
const BODY = ["shin", "thigh", "spine", "back", "neck", "head"], ARMS = 6, FAKE = ["fLeg", "fBody", "fNeck", "fHead"];
const NAMES = [...BODY]; for (let i = 0; i < ARMS; i++) for (let j = 0; j < SIDELONG_SEGS; j++) NAMES.push(`arm${i}_${j}`); NAMES.push(...FAKE);
export const SIDELONG_SKELETON = defineSkeleton(NAMES.map((name) => ({ name, parent: null, at: [0, 0, 0] })));
export const SIDELONG_BONES = SIDELONG_SKELETON.count;
const BI = SIDELONG_SKELETON.index, ARM0 = BI.arm0_0, FAKE_L = [FO.seg[0] + FO.seg[1], 1.6, FO.seg[4], FO.seg[5]];

// ---------------------------------------------------------------- the mesh (built once per tier; each part along its bone's +f, +u its back)
function buildMesh(tier) {
  const mb = meshBuilder(SIDELONG_SKELETON, TIER_DETAIL[tier] ?? 1), full = tier === "full", low = tier === "low", L = FO.seg, E = SIDELONG_CV.emit, sg = full ? 10 : 7;
  // the shin: a stalk, long toes splayed at its foot, a knob of a knee
  mb.bone("shin").color(COL.barkDark).lathe({ at: [0, 0, 0], seg: sg, minSeg: 5, rings: [[0, .05], [L[0] * .5, .042], [L[0], .058]] });
  mb.color(COL.joint).ellipsoid({ at: [L[0], 0, 0], radius: [.09, .085, .085], rings: 3, seg: 7, minSeg: 5 });
  for (let f = -1; f <= 1; f++) mb.color(COL.barkDark).box({ at: [.03, f * .09, -.2], U: [0, f * .35, -1], F: [1, 0, 0], size: [.02, .022, .2], bevel: 0 });
  // the thigh, and the tucked leg folded up under the body
  mb.bone("thigh").color(COL.bark).lathe({ at: [0, 0, 0], seg: sg, minSeg: 5, rings: [[0, .065], [L[1] * .6, .09], [L[1], .13]] });
  mb.color(COL.barkDark).box({ at: [L[1] * .75, -.14, -.22], F: [-.5, 0, -1], size: [.24, .035, .035], bevel: 0 }).box({ at: [L[1] * .55, -.14, -.42], F: [-1, 0, .2], size: [.2, .03, .03], bevel: 0 });
  // the spine and the hunched back: one thick bark trunk, pale bone plates down its ridge (they light), moss hanging from its belly
  mb.bone("spine").color(COL.bark).lathe({ at: [0, 0, 0], seg: full ? 12 : 8, minSeg: 6, rs: .85, rings: [[-.05, .12], [.25, .2], [.65, .25], [L[2] + .05, .26]] });
  if (!low) for (let i = 0; i < 3; i++) mb.color(COL.barkDark).box({ at: [.2 + i * .3, (i % 2 ? .1 : -.1), .22], size: [.08, .06, .03], bevel: 0 });
  mb.bone("back").color(COL.bark).lathe({ at: [0, 0, 0], seg: full ? 12 : 8, minSeg: 6, rs: .9, rings: [[-.08, .25], [.3, .28], [.62, .23], [L[3] + .05, .15]] });
  mb.color(COL.barkLit).ellipsoid({ at: [.3, 0, .12], radius: [.35, .2, .16], rings: 3, seg: 8, minSeg: 5 }); // its lit hump
  for (let i = 0; i < 4; i++) mb.color(COL.plate, E.plate).box({ at: [.08 + i * .22, 0, .27 - i * .02], U: [-.35, 0, 1], size: [.11, .085 - i * .01, .06], taper: .7, skew: .05, bevel: full ? .3 : 0 }); // shingled scutes, leaning back down the ridge (the AAA pass: upright blocks read as boxes)
  if (!low) for (let i = 0; i < 5; i++) for (let sd = -1; sd <= 1; sd += 2) mb.color(COL.barkDark).box({ at: [-.05 + i * .2, sd * .17, .2], U: [0, sd * .7, 1], size: [.035, .03, .12 - i * .012], taper: .85, bevel: 0 }); // bark spurs either side of its ridge
  if (!low) for (let i = 0; i < (full ? 6 : 4); i++) { const f = .05 + i * .15, r = (i % 2 ? .12 : -.12), h = .35 + .15 * ((i * 5) % 3); mb.color(COL.lichen).box({ at: [f, r, -.2 - h / 2], size: [.025, .02, h / 2], taper: .6, bevel: 0 }); }
  // the neck and the long smooth eyeless head: a pale crown, a seam where a mouth would be
  mb.bone("neck").color(COL.bark).lathe({ at: [0, 0, 0], seg: sg, minSeg: 5, rings: [[-.05, .12], [L[4] * .5, .08], [L[4] + .05, .07]] });
  mb.bone("head").color(COL.head).ellipsoid({ at: [L[5] * .5, 0, 0], radius: [L[5] * .7, .16, .18], rings: full ? 6 : 4, seg: full ? 10 : 7, minSeg: 5 });
  mb.color(COL.crown).ellipsoid({ at: [L[5] * .35, 0, .08], radius: [L[5] * .5, .14, .12], rings: 4, seg: 8, minSeg: 5 }); // its smooth pale skull, no eyes
  mb.color(COL.crown).lathe({ at: [L[5] * 1.1, 0, -.02], seg: 6, minSeg: 4, rings: [[0, .06], [.35, 0]] }); // a long bill of a jaw
  mb.color(COL.barkDark).box({ at: [L[5] * .6, 0, -.11], size: [L[5] * .32, .016, .012], bevel: 0 });
  // the arms (the AAA pass, Tim 2026-12-28: "they look like tubes and pipes... weird, stretching, slender man-hands... extra joints"):
  // each segment a sinewy limb, swelling near its root and pinched thin before the next knuckle, a pale tendon down its back, a knobbed
  // knuckle cap at its far joint; the last carries a long hand: a narrow palm and four slender fingers of three bones each, curling,
  // pale knuckle caps at their roots, claws at their tips (SIDELONG_CV.hand). The low tier keeps a plain taper and three fingers.
  const H = SIDELONG_CV.hand;
  for (let i = 0; i < ARMS; i++) for (let j = 0; j < SIDELONG_SEGS; j++) { const s = SIDELONG_CV.armSeg, r0 = H.r0 * (1 - H.thin * j), b = mb.bone(`arm${i}_${j}`), last = j === SIDELONG_SEGS - 1;
    if (low) { b.color(j % 2 ? COL.bark : COL.barkDark).lathe({ at: [0, 0, 0], seg: 5, minSeg: 4, caps: false, rings: [[0, r0 * .8], [s * .25, r0], [s, r0 * .55]] });
      if (last) for (let f = -1; f <= 1; f++) { const a = f * .38; b.color(COL.barkDark).box({ at: [s + Math.cos(a) * .3, Math.sin(a) * .3, -.03], F: [Math.cos(a), Math.sin(a), -.2], size: [.3, .02, .018], taper: .75, bevel: 0 }); } continue; } // thin dark fingers, tapering (pale prongs read as a rake)
    b.color(j % 2 ? COL.bark : COL.barkDark).lathe({ at: [0, 0, 0], seg: 6, minSeg: 5, caps: false, smooth: true, rings: (full ? H.profile : H.profileB).map(([f, k]) => [s * f, r0 * k]) });
    b.color(COL.barkLit).lathe({ at: [s * .12, 0, r0 * .62], seg: 4, minSeg: 4, caps: false, rings: [[0, r0 * .2], [s * .4, r0 * .26], [s * .74, r0 * .12]] }); // a tendon down its back
    if (!last) { b.color(COL.joint).ellipsoid({ at: [s * .98, 0, r0 * .3], radius: [r0 * .9, r0 * .75, r0 * .7], rings: 2, seg: 5, minSeg: 4 }); continue; } // a knobbed knuckle
    // the hand: a narrow palm past the wrist, four long fingers (three bones each, curling down), pale caps on their root knuckles
    b.color(COL.barkDark).ellipsoid({ at: [s + H.palm[0], 0, 0], radius: [H.palm[0], H.palm[1], H.palm[2]], rings: 3, seg: 6, minSeg: 4 });
    for (let k = 0; k < H.fingers.length; k++) { const [spread, len] = H.fingers[k]; let px = s + H.palm[0] * 1.7, py = Math.sin(spread) * H.palm[1] * 1.2, pz = 0, a = spread, pitch = 0;
      const BN = full ? H.bones : H.bonesB; for (let q = 0; q < BN.length; q++) { const L = BN[q] * len, dx = Math.cos(a) * Math.cos(pitch), dy = Math.sin(a) * Math.cos(pitch), dz = -Math.sin(pitch), rr = H.fingerR * (1 - .25 * q);
        b.color(q % 2 ? COL.bark : COL.barkDark).lathe({ at: [px, py, pz], F: [dx, dy, dz], U: [0, 0, 1], seg: 4, minSeg: 4, caps: false, rings: [[0, rr], [L, rr * .8]] });
        if (q === 0 && full) b.color(COL.joint).ellipsoid({ at: [px, py, pz + rr * .4], radius: [rr * 1.5, rr * 1.4, rr * 1.2], rings: 2, seg: 4, minSeg: 4 });
        px += dx * L; py += dy * L; pz += dz * L; pitch += H.curl; a += spread * H.fan; }
      b.color(COL.claw).box({ at: [px, py, pz], F: [Math.cos(a) * Math.cos(pitch), Math.sin(a) * Math.cos(pitch), -Math.sin(pitch)], size: [H.claw, H.fingerR * .6, H.fingerR * .5], taper: .8, bevel: 0 }); } }
  // the false image: the same shape in four bones, a dusk glow (channel 2: its own fade)
  mb.bone("fLeg").color(COL.fake, E.fake).lathe({ at: [0, 0, 0], seg: 6, minSeg: 4, rings: [[0, .05], [FAKE_L[0], .1]] });
  mb.bone("fBody").color(COL.fake, E.fake).lathe({ at: [0, 0, 0], seg: full ? 10 : 7, minSeg: 5, rs: .85, rings: [[-.08, .12], [.5, .25], [1.1, .27], [FAKE_L[1], .14]] });
  mb.bone("fNeck").color(COL.fake, E.fake).lathe({ at: [0, 0, 0], seg: 6, minSeg: 4, rings: [[0, .14], [FAKE_L[2], .09]] });
  mb.bone("fHead").color(COL.fake, E.fake).ellipsoid({ at: [FAKE_L[3] * .5, 0, 0], radius: [FAKE_L[3] * .62, .13, .15], rings: 4, seg: 8, minSeg: 5 });
  return mb.done();
}
const MESHES = new Map();
export function sidelongMesh(tier = "full") { let m = MESHES.get(tier); if (!m) { m = buildMesh(tier); MESHES.set(tier, m); } return m; }

// ---------------------------------------------------------------- a frame
export function createSidelongTrack() {
  return { pose: createPose(SIDELONG_SKELETON), shape: createSidelongPose(), deathAt: null, frame: { kind: "sidelong", tier: "full", mesh: null, skin: null, boneCount: SIDELONG_SKELETON.count, alpha: 1, hit: 0, emitK: new Float32Array(4), emitA: new Float32Array(4), x: 0, y: 0, z: 0, yaw: 0, scale: 1, shadow: 0, air: 0, phase: "", contact: 0, cloud: false } };
}
const T = { ox: 0, oy: 0, gx: 0, gy: 0, gz: 0, rx: 1, ry: 0 }; // this frame's mapping from the pose's tiles to the scene, and the body's right
// Lay bone i from (ax, ay, az) to (bx, by, bz) (pose tiles), its bind length `len` (so its scale is the span's share of it). `side` the
// reference across it: the body's right for the body bones (so every body bone's +u is its back), else the world's up.
function layAlong(P, i, ax, ay, az, bx, by, bz, len, body) {
  let fx = bx - ax, fy = by - ay, fz = bz - az; const d = Math.hypot(fx, fy, fz) || 1e-6; fx /= d; fy /= d; fz /= d;
  let rx, ry, rz, ux, uy, uz;
  if (body) { rx = T.rx; ry = T.ry; rz = 0; ux = fy * rz - fz * ry; uy = fz * rx - fx * rz; uz = fx * ry - fy * rx; const m = Math.hypot(ux, uy, uz) || 1; ux /= m; uy /= m; uz /= m; rx = uy * fz - uz * fy; ry = uz * fx - ux * fz; rz = ux * fy - uy * fx; }
  else { ux = -fz * fx; uy = -fz * fy; uz = 1 - fz * fz; let m = Math.hypot(ux, uy, uz); if (m < 1e-3) { ux = T.ry; uy = -T.rx; uz = 0; m = 1; } ux /= m; uy /= m; uz /= m; rx = uy * fz - uz * fy; ry = uz * fx - ux * fz; rz = ux * fy - uy * fx; }
  setWorldAxes(P, i, fx, fy, fz, rx, ry, rz, ux, uy, uz); P.scl[i] = d / len;
  const b = P.skeleton.bind; P.off[i * 3] = T.ox + ax - b[i * 3]; P.off[i * 3 + 1] = T.oy + ay - b[i * 3 + 1]; P.off[i * 3 + 2] = T.gz + az - b[i * 3 + 2]; resolveBone(P, i);
}
// A bone with nothing to show: shrunk to nothing at the body's middle.
function hide(P, i) { setWorldAxes(P, i, 1, 0, 0, 0, 1, 0, 0, 0, 1); P.scl[i] = 1e-4; const b = P.skeleton.bind; P.off[i * 3] = T.gx - b[i * 3]; P.off[i * 3 + 1] = T.gy - b[i * 3 + 1]; P.off[i * 3 + 2] = T.gz + 2 - b[i * 3 + 2]; resolveBone(P, i); }
// The camera's rough place (behind her along her look, `cam` out and `camZ` up) and how near an arm segment passes it: a segment nearer
// than `lens` is not drawn (it would fill the screen).
const CAMP = { x: 0, y: 0 };
function segNear(Q, o) { const ax = Q[o], ay = Q[o + 1], az = Q[o + 2], vx = Q[o + 3] - ax, vy = Q[o + 4] - ay, vz = Q[o + 5] - az, L = vx * vx + vy * vy + vz * vz || 1;
  const k = Math.max(0, Math.min(1, ((CAMP.x - ax) * vx + (CAMP.y - ay) * vy + (SIDELONG_CV.camZ - az) * vz) / L)); return Math.hypot(ax + vx * k - CAMP.x, ay + vy * k - CAMP.y, az + vz * k - SIDELONG_CV.camZ); }
export function sampleSidelong(tr, e, env) {
  const now = env.now, reduce = !!env.reduce, dead = !!env.dead || !!e.dead;
  if (dead && tr.deathAt == null) tr.deathAt = now; if (!dead) tr.deathAt = null; const death = tr.deathAt == null ? 0 : (now - tr.deathAt) / SIDELONG_CV.deathMs; if (death >= 1) return null;
  const t = reduce ? 0 : now / 1000, P = tr.pose, S = sidelongPose(e, t, tr.shape, reduce), I = S.imgs[0], J = I.J, gz = Number(env.z) || 0;
  T.ox = env.x - (Number(e.x) || 0); T.oy = env.y - (Number(e.y) || 0); T.gz = gz; T.gx = env.x; T.gy = env.y; T.rx = -I.fy; T.ry = I.fx;
  resetPose(P);
  // near the camera (it rides behind her, where it keeps): its body is not drawn (it would fill the lens), its arms still reach in
  let near = false, camOn = false; const Tg = env.target, lx = Number(e.sdlLookX), ly = Number(e.sdlLookY);
  if (Tg && Number.isFinite(Tg.x) && Number.isFinite(lx) && Number.isFinite(ly)) { const m = Math.hypot(lx, ly) || 1; CAMP.x = Tg.x - lx / m * SIDELONG_CV.cam - T.ox; CAMP.y = Tg.y - ly / m * SIDELONG_CV.cam - T.oy; camOn = true; // in the pose's tiles
    near = Math.hypot(J[9] - CAMP.x, J[10] - CAMP.y) < SIDELONG_CV.near && !dead; }
  if (near) for (let b = 0; b < 6; b++) hide(P, BI[BODY[b]]); else
  for (let b = 0; b < 6; b++) { const o = b * 3; layAlong(P, BI[BODY[b]], J[o], J[o + 1], J[o + 2], J[o + 3], J[o + 4], J[o + 5], FO.seg[b], true); }
  for (let i = 0; i < ARMS; i++) { const R = S.arms[i], Q = R.pts; for (let j = 0; j < SIDELONG_SEGS; j++) { const bi = ARM0 + i * SIDELONG_SEGS + j, o = j * 3; if (!R.on) { hide(P, bi); continue; } if (camOn && segNear(Q, o) < SIDELONG_CV.lens) { hide(P, bi); continue; } layAlong(P, bi, Q[o], Q[o + 1], Q[o + 2], Q[o + 3], Q[o + 4], Q[o + 5], SIDELONG_CV.armSeg, false); } }
  const F = S.imgs[1];
  if (F.on) { const K = F.J; T.rx = -F.fy; T.ry = F.fx; layAlong(P, BI.fLeg, K[0], K[1], K[2], K[6], K[7], K[8], FAKE_L[0], true); layAlong(P, BI.fBody, K[6], K[7], K[8], K[12], K[13], K[14], FAKE_L[1], true);
    layAlong(P, BI.fNeck, K[12], K[13], K[14], K[15], K[16], K[17], FAKE_L[2], true); layAlong(P, BI.fHead, K[15], K[16], K[17], K[18], K[19], K[20], FAKE_L[3], true); }
  else for (const n of FAKE) hide(P, BI[n]);
  writeSkin(P);
  // how much of it is there: a flight fades it; unseen it is thin; near the camera (behind her, where it keeps) thinner still
  const fade = Number.isFinite(e.sdlFade) ? clamp01(e.sdlFade) : 1, whole = dead || !!e.sdlSeen || (Number(e.sdlExposed) || 0) > .3 || (Number(e.sdlStoop) || 0) > .05 || !Number.isFinite(e.sdlFade);
  const Fr = tr.frame, tier = env.tier || "full", pulse = reduce ? 1 : .75 + .25 * Math.sin(t * 8), ex = clamp01(Number(e.sdlExposed) || 0), seen = !!e.sdlSeen;
  const glow = Math.max(seen ? .5 + .5 * clamp01(Number(e.sdlCaught) || 0) : 0, ex * pulse * SIDELONG_CV.openGlow);
  Fr.emitK[0] = dead ? 0 : Math.min(SIDELONG_CV.plateMax, .45 + glow); // (the AAA pass: capped, so the plates glow warm bone, never white-hot boxes) Fr.emitK[1] = SIDELONG_CV.fakeGlow * (reduce ? 1 : .85 + .15 * Math.sin(t * 7)); Fr.emitK[2] = Fr.emitK[3] = 0;
  let reaching = false; for (const R of S.arms) if (R.on && R.mode > 0 && !R.img) reaching = true; // a reaching arm is solid: that is the blow coming
  const real = fade * (whole || reaching || near ? 1 : SIDELONG_CV.unseen) * (dead ? 1 - clamp01((death - .7) / .3) : 1);
  const fakeA = F.on ? clamp01(Number(e.sdlFake) || 0) * (e.sdlFakeSeen ? .9 : SIDELONG_VIEW.unseenAlpha) : 0;
  Fr.alpha = Math.max(real, .001); Fr.emitA[0] = 1; Fr.emitA[1] = clamp01(fakeA / Fr.alpha); Fr.emitA[2] = Fr.emitA[3] = 1;
  Fr.kind = "sidelong"; Fr.tier = tier; Fr.mesh = sidelongMesh(tier); Fr.skin = P.skin; Fr.hit = clamp01(Number(e.hitFlash) || 0) * .6;
  Fr.x = env.x; Fr.y = env.y; Fr.z = gz; Fr.yaw = I.face; Fr.scale = 1; Fr.shadow = 0; Fr.air = 0; Fr.phase = e.sdlMove || (ex > .3 ? "open" : "stalk"); Fr.contact = 0; Fr.cloud = false;
  return Fr;
}
