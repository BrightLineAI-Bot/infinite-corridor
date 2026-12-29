// The Joka in Close View: the same upright reptile titan as its Standard View art (kaiju-render.ts), one skinned body of 25 bones on the
// shared beast rig (close-view-beast-rig.ts): a root, the pelvis, spine and chest under one lofted hide (near-black, a moss sheen over
// the back, rust-red banded scutes down the belly), the neck and a broad head with its dropping jaw, ember eyes and the amber ploughshare
// horn; six tail bones under a second loft dragging to the ground, the staggered white tines down the back and tail and the white rake of
// barbs at its end; two column legs (thigh, shin, foot with white claws); two short arms; and two forged-iron spears raked back from
// the shoulders, banded, their roots glowing like a forge. Emissive channel 1 is the forge (the spear roots, the eyes, the belly scutes'
// seams, brighter as it charges its breath), channel 2 the conduit's glow at the spear tips. It moves from the pose contract only
// (kaiju-moves.ts: kjYaw, kjWalk, kjGait, kjAir, kjCrouch, kjHead, kjJaw, kjGlow, kjArc, kjTail, kjLean, kjReach, kjLift); nothing here
// feeds back into the game. Meshes are built once per tier and cached; a frame writes only the bones. No allocation per frame.
// The cohesion passes (2026-12-29): leaned forward over its hips at full size (closeViewScale 1), legs and arms one blended loft each,
// feet planted by a two-bone reach, the tail lagging a turn; see KAIJU_CV.pose.
import { KAIJU_ART, KAIJU_VIEW } from "./kaiju.js?v=r1528-15bd09bdb2a1";
import { defineSkeleton, createPose, resetPose, setEuler, setOffset, resolveBone, writeSkin, meshBuilder, clamp01, smooth, span, easeIn, TIER_DETAIL } from "./close-view-beast-rig.js?v=r1528-15bd09bdb2a1";

const hex = (s) => parseInt(s.slice(1), 16), A = KAIJU_ART;
// a shade lighter than the Standard View's (the scene's fog and light grey a dark body to nothing)
const COL = Object.freeze({ hide: hex("#34463a"), hideDark: hex("#1d2820"), hideLit: hex("#587a58"), scute: hex("#9c4428"), scuteDark: hex("#3a160c"), bone: hex(A.bone), boneShade: hex(A.boneShade),
  horn: hex(A.horn), hornDark: hex(A.hornDark), iron: hex("#4c5058"), ironDark: hex("#26272c"), ironLit: hex("#8d939d"), forge: hex(A.forge), eye: hex(A.eye), arc: hex(A.arc) });
// Its budget (the beast slot's), its emissive channels, the death's length, its presentation scale, the gait's swing.
// closeViewScale: 1 (the cohesion passes, 2026-12-29; it was .8 because its head rose over the low chase camera): its bind pose now
// leans forward over its hips like a titan bracing to charge, head thrust out at about the height the .8 body carried it, so it stands
// at its full size and its head and horn stay in the frame. `pose`: the posture's presentation numbers (sampleKaiju): the legs' planted
// stance (feet held on the ground by a two-bone reach), the tail's lag behind a turn, the head held steady against the walk's bob.
export const KAIJU_CV = Object.freeze({ triangles: Object.freeze({ full: 5000, balanced: 3000, low: 1200 }), emit: Object.freeze({ forge: 1, arc: 2 }), deathMs: 3200, closeViewScale: 1,
  gait: Object.freeze({ swing: .42, lift: .5, stride: .5, step: .34 }), tail: 6,
  pose: Object.freeze({ footU: .13, footF: .1, tuck: Object.freeze([.15, -1.05]), lag: 2.2, lagMax: .5, lagRate: 5, steady: .8, sway: .05 }) });

// ---------------------------------------------------------------- the skeleton (tiles; +f forward, +r its right, +u up)
// Leaned forward over the hips (the cohesion passes): the spine climbs at about 45 degrees to a neck thrust forward, the head low.
const TN = KAIJU_CV.tail;
export const KAIJU_SKELETON = defineSkeleton([
  { name: "root", parent: null, at: [0, 0, 0] },
  { name: "pelvis", parent: "root", at: [0, 0, 1.75] },
  { name: "spine", parent: "pelvis", at: [.38, 0, .36] },
  { name: "chest", parent: "spine", at: [.36, 0, .36] },
  { name: "neck", parent: "chest", at: [.36, 0, .3] },
  { name: "head", parent: "neck", at: [.36, 0, .14] },
  { name: "jaw", parent: "head", at: [.02, 0, -.16] },
  ...Array.from({ length: TN }, (_, i) => ({ name: `tail${i}`, parent: i ? `tail${i - 1}` : "pelvis", at: i ? [-.6, 0, -.2] : [-.5, 0, -.12] })),
  ...["L", "R"].flatMap((t) => { const s = t === "L" ? -1 : 1; return [{ name: `thigh${t}`, parent: "pelvis", at: [.05, s * .55, -.1] }, { name: `shin${t}`, parent: `thigh${t}`, at: [.15, 0, -.8] }, { name: `foot${t}`, parent: `shin${t}`, at: [-.1, 0, -.72] }]; }),
  ...["L", "R"].flatMap((t) => { const s = t === "L" ? -1 : 1; return [{ name: `arm${t}`, parent: "chest", at: [.1, s * .56, -.2] }, { name: `fore${t}`, parent: `arm${t}`, at: [.24, 0, -.36] }]; }),
  ...["L", "R"].map((t) => ({ name: `spear${t}`, parent: "chest", at: [-.22, (t === "L" ? -1 : 1) * .5, .38] })),
]);
export const KAIJU_BONES = KAIJU_SKELETON.count;
const BI = KAIJU_SKELETON.index, BW = KAIJU_SKELETON.bindWorld;
const bw = (n) => { const i = BI[n] * 3; return [BW[i], BW[i + 1], BW[i + 2]]; };
const rel = (n, p) => { const o = bw(n); return [p[0] - o[0], p[1] - o[1], p[2] - o[2]]; };

// ---------------------------------------------------------------- the mesh (built once per tier)
// One hide: the trunk is one loft from the tail's root to the back of the skull, the tail a second loft that starts inside it and
// tapers without a break into the rake's plate; each leg is one loft from a haunch sunk into the hip to the ankle, each arm one loft from
// a shoulder mass on the chest to the wrist, all blended across their joints. The belly's scutes are laid along the trunk's underside from
// the throat to the tail's root and its loft's underside is banded on down the tail; the tines stand in two rows on the ridge (half sunk
// in the hide); the spears rise from mounds of hide on the shoulders through a forge-lit collar; the horn sits on a keratin base along
// the snout's ridge.
// The trunk's sections: [f, u, rx, rz, bone a, bone b, weight on b] (model bind space).
const TORSO = Object.freeze([[-.55, 1.62, .7, .74, "tail0", "pelvis", .6], [-.15, 1.8, .84, .9, "pelvis"], [.2, 2.04, .84, .88, "pelvis", "spine", .5], [.5, 2.28, .8, .8, "spine", "chest", .5],
  [.78, 2.52, .7, .68, "chest"], [1.0, 2.7, .54, .52, "chest", "neck", .5], [1.2, 2.83, .42, .42, "neck"], [1.38, 2.92, .36, .35, "neck", "head", .7]]);
// A point on the trunk at q (0 its first section .. 1 its last), `out` of its half-height toward the back (+) or the belly (-), and
// that place's tangent: for the scutes and the tines, so they follow the hide's own curve.
function trunkAt(q, out) { const n = TORSO.length - 1, x = Math.max(0, Math.min(n - 1e-6, q * n)), i = Math.floor(x), k = x - i, A = TORSO[i], B = TORSO[i + 1];
  const f = A[0] + (B[0] - A[0]) * k, u = A[1] + (B[1] - A[1]) * k, rz = A[3] + (B[3] - A[3]) * k, df = B[0] - A[0], du = B[1] - A[1], m = Math.hypot(df, du) || 1;
  return { p: [f - du / m * rz * out, 0, u + df / m * rz * out], t: [df / m, 0, du / m], n: [-du / m, 0, df / m], rx: A[2] + (B[2] - A[2]) * k, bone: k < .5 ? A[4] : (B[5] ?? B[4]) }; }
function buildMesh(tier) {
  const mb = meshBuilder(KAIJU_SKELETON, TIER_DETAIL[tier] ?? 1), full = tier === "full", low = tier === "low", E = KAIJU_CV.emit, sg = full ? 14 : low ? 8 : 10;
  // the trunk: the belly (the ring's lower side) banded rust-red section by section, the back mossed
  mb.color(COL.hide).loft({ seg: sg, minSeg: 7, sections: TORSO.filter((_, i) => !low || i % 2 === 0 || i === TORSO.length - 1).map(([f, u, rx, rz, a, b, w]) => ({ at: [f, 0, u], rx, rz, bones: [a, b ?? a, w || 0] })),
    tone: (i, k, st) => st < -.6 ? (i % 2 ? COL.scute : COL.scuteDark) : st > .55 ? COL.hideLit : COL.hide });
  // the tail: from inside the hip along its bones, tapering on into the rake's plate; its underside banded like the belly's
  const tailSec = [{ at: [-.3, 0, 1.66], rx: .64, rz: .68, bones: ["pelvis", "tail0", .4] }];
  for (let i = 0; i < TN; i++) { const p = bw(`tail${i}`), q = (i + 1) / (TN + 1); tailSec.push({ at: p, rx: .55 * Math.pow(1 - q, .9) + .07, rz: .6 * Math.pow(1 - q, .9) + .06, bones: [`tail${i}`, i < TN - 1 ? `tail${i + 1}` : `tail${i}`, 0] }); }
  { const p = bw(`tail${TN - 1}`); tailSec.push({ at: [p[0] - .42, 0, p[2] - .06], rx: .07, rz: .06, bones: [`tail${TN - 1}`, `tail${TN - 1}`, 0] }); }
  mb.color(COL.hide).loft({ seg: full ? 10 : 7, minSeg: 6, sections: tailSec, tone: (i, k, st) => st < -.55 ? (i % 2 ? COL.scute : COL.scuteDark) : st > .6 ? COL.hideLit : COL.hide });
  // the belly scutes in relief: overlapping plates along the trunk's underside from the throat down to the tail's root, their seams the forge's
  if (!low) for (let i = 0; i < 7; i++) { const q = .84 - i * .12, T = trunkAt(q, -.95), o = bw(T.bone), w = Math.min(.3, T.rx * .36);
    mb.bone(T.bone).color(COL.scute).box({ at: [T.p[0] - o[0], 0, T.p[2] - o[2]], F: T.t, U: [-T.n[0], 0, -T.n[2]], size: [.085, w, .045], bevel: full ? .3 : 0 });
    const S2 = trunkAt(q - .06, -.97); mb.color(COL.forge, E.forge).box({ at: [S2.p[0] - o[0], 0, S2.p[2] - o[2]], F: T.t, U: [-T.n[0], 0, -T.n[2]], size: [.008, w * .8, .02], bevel: 0 }); }
  // the dorsal tines: a staggered double row of white sickle hooks raked back, half sunk in the ridge, down the back and the tail
  const tines = []; for (let i = 0; i < 6; i++) { const T = trunkAt(.92 - i * .16, .78); tines.push([T.bone, rel(T.bone, T.p), .62 + .14 * Math.sin(i / 5 * Math.PI), T.t, T.n]); }
  for (let i = 0; i < TN; i++) { const p = bw(`tail${i}`), q = (i + 1) / (TN + 1); tines.push([`tail${i}`, [-.1, 0, (.6 * Math.pow(1 - q, .9) + .06) * .72], .5 * (1 - i / TN) + .12, [1, 0, -.2], [.2, 0, 1]]); }
  tines.forEach(([bone, p, h, t, n], i) => { const r = i % 2 ? .16 : -.16, U = [n[0] - t[0] * .55, (r > 0 ? .12 : -.12), n[2] - t[2] * .55];
    mb.bone(bone).color(i % 3 ? COL.bone : COL.boneShade).box({ at: [p[0] + U[0] * h * .4, r, p[2] + U[2] * h * .4], F: t, U, size: [h * .3, .05, h * .55], taper: .85, skew: -h * .25, bevel: 0 }); });
  // the rake: a plate of bone at the tail's tip and five white barbs fanned from it
  { const o = [-.42, 0, -.04]; mb.bone(`tail${TN - 1}`).color(COL.boneShade).ellipsoid({ at: o, radius: [.14, .15, .07], rings: 3, seg: 6, minSeg: 5 });
    for (let k = -2; k <= 2; k++) { const a = k * .38, L = .34 - Math.abs(k) * .03; mb.color(COL.bone).box({ at: [o[0] - Math.cos(a) * (L + .06), Math.sin(a) * (L + .06), o[2] + .03], F: [-Math.cos(a), Math.sin(a), .12], U: [0, 0, 1], size: [L, .055, .035], taper: .8, bevel: 0 }); } }
  // the head: a broad skull sunk over the neck's end, a jowl hiding the jaw's hinge, a blunt snout, the jaw, ember eyes under brows
  mb.bone("head").color(COL.hide).ellipsoid({ at: [.12, 0, .04], radius: [.42, .33, .27], rings: full ? 6 : 4, seg: full ? 12 : 8, minSeg: 6 });
  mb.color(COL.hide).ellipsoid({ at: [-.08, 0, -.1], radius: [.3, .3, .22], rings: 3, seg: full ? 10 : 7, minSeg: 5 });
  mb.color(COL.hide).ellipsoid({ at: [.46, 0, -.03], radius: [.26, .21, .15], rings: 3, seg: full ? 10 : 7, minSeg: 5 }); // the snout
  for (const s of [-1, 1]) { mb.color(COL.hideLit).ellipsoid({ at: [.26, s * .2, .19], radius: [.15, .08, .05], rings: 2, seg: 6, minSeg: 4 }); // a brow
    mb.color(COL.eye, E.forge).ellipsoid({ at: [.3, s * .22, .1], radius: [.05, .03, .035], rings: 2, seg: 6, minSeg: 4 }); }
  // the ploughshare: a broad blade hooked forward, grown from a keratin base along the snout's ridge; its notch's shadow
  mb.color(COL.hornDark).box({ at: [.24, 0, .2], F: [1, 0, -.2], size: [.36, .07, .05], bevel: 0 });
  for (const s of [-1, 1]) mb.color(COL.horn).slab({ at: [.08, s * .06, .2], U: [0, -s * .16, 1], thick: .07, points: [[-.1, .04], [.38, -.06], [.42, .12], [.42, .38], [.28, .36], [.02, .2]], bevel: full ? .015 : 0 }); // two leaves leaning together: a wedge
  mb.color(COL.hornDark).box({ at: [.5, 0, .38], F: [.3, 0, -1], size: [.05, .05, .02], bevel: 0 });
  mb.bone("jaw").color(COL.hideDark).ellipsoid({ at: [.3, 0, -.04], radius: [.38, .25, .09], rings: 3, seg: 8, minSeg: 5 });
  if (!low) for (let i = 0; i < 4; i++) for (const s of [-1, 1]) mb.color(COL.bone).box({ at: [.27 + i * .1, s * .16, .05], size: [.02, .015, .04], taper: .6, bevel: 0 });
  // the legs: each one loft from a haunch sunk in the hip to the ankle, the knee blended; a broad foot, white claws
  for (const t of ["L", "R"]) { const s = t === "L" ? -1 : 1, th = `thigh${t}`, sh = `shin${t}`, ft = `foot${t}`;
    const leg = [[0, .52, 1.84, .5, "pelvis", th, .7], [.08, .56, 1.45, .5, th], [.16, .58, 1.08, .4, th], [.2, .58, .85, .34, th, sh, .5], [.16, .58, .5, .3, sh], [.1, .58, .2, .29, sh, ft, .5]];
    mb.color(COL.hide).loft({ seg: sg, minSeg: 6, up: [1, 0, 0], sections: leg.filter((_, i) => !low || i !== 2).map(([f, r, u, rr, a, b, w]) => ({ at: [f, s * r, u], rx: rr, rz: rr * .95, bones: [a, b ?? a, w || 0] })),
      tone: (i) => i > 3 ? COL.hideDark : COL.hide });
    mb.bone(ft).color(COL.hideDark).box({ at: [.15, 0, .02], size: [.38, .3, .09], bevel: full ? .3 : 0 });
    for (let k = -1; k <= 1; k++) mb.color(COL.bone).box({ at: [.55, k * .16, .03], F: [1, k * .2, -.3], size: [.12, .04, .04], taper: .7, bevel: 0 });
    // the arms: a shoulder mass on the chest, the upper arm and forearm one loft to the wrist; white claws
    const ar = `arm${t}`, fo = `fore${t}`, a0 = bw(ar), f0 = bw(fo);
    mb.color(COL.hide).loft({ seg: low ? 6 : 8, minSeg: 5, sections: [{ at: [a0[0] - .12, s * .5, a0[2] + .14], rx: .3, rz: .3, bones: ["chest", "chest", 0] }, { at: [a0[0], s * .58, a0[2]], rx: .23, rz: .23, bones: ["chest", ar, .7] },
      { at: [f0[0], s * .6, f0[2]], rx: .17, rz: .17, bones: [ar, fo, .5] }, { at: [f0[0] + .33, s * .6, f0[2] - .22], rx: .12, rz: .12, bones: [fo, fo, 0] }] });
    mb.bone(fo).color(COL.hide).ellipsoid({ at: [.36, 0, -.25], radius: [.15, .13, .11], rings: 3, seg: low ? 5 : 7, minSeg: 5 }); // the hand
    for (let k = -1; k <= 1; k++) mb.color(COL.bone).box({ at: [.47, k * .07, -.33], F: [.5, k * .25, -.8], size: [.075, .022, .022], taper: .7, bevel: 0 });
    // the spears: forged iron raked back and up, banded; each rises from a mound of hide on the shoulder through a forge-lit collar
    const F = [-1.1, s * .65, .62]; // raked back and out, like pikes driven in (low enough that the chase camera keeps their tips)
    mb.bone(`spear${t}`).color(COL.hide).ellipsoid({ at: [.08, -s * .06, -.14], radius: [.38, .34, .17], rings: 3, seg: low ? 6 : 8, minSeg: 5 });
    mb.color(COL.forge, E.forge).lathe({ at: [0, 0, 0], F, U: [1, 0, 0], seg: full ? 8 : 6, minSeg: 5, rings: [[.02, .2], [.1, .18]] });
    mb.color(COL.iron).lathe({ at: [0, 0, 0], F, U: [1, 0, 0], seg: full ? 8 : 6, minSeg: 5, smooth: false, rings: [[-.15, .16], [.25, .15], [1.3, .07], [KAIJU_VIEW.spear, 0]] });
    for (const a of [.45, .85]) mb.color(COL.ironDark).lathe({ at: [0, 0, 0], F, U: [1, 0, 0], seg: full ? 8 : 6, minSeg: 5, rings: [[a, .16 - a * .06], [a + .06, .16 - a * .06]] });
    if (!low) mb.color(COL.ironLit).lathe({ at: [0, 0, 0], F, U: [1, 0, 0], seg: 4, minSeg: 4, phase: .4, rings: [[.3, .06], [1.2, .03]], us: .4 });
    { const n = Math.hypot(F[0], F[1], F[2]), L = KAIJU_VIEW.spear * .96; mb.color(COL.arc, E.arc).ellipsoid({ at: [F[0] / n * L, F[1] / n * L, F[2] / n * L], radius: [.09, .09, .09], rings: 2, seg: 6, minSeg: 4 }); }
  }
  return mb.done();
}
const MESHES = new Map();
export function kaijuMesh(tier = "full") { let m = MESHES.get(tier); if (!m) { m = buildMesh(tier); MESHES.set(tier, m); } return m; }

// ---------------------------------------------------------------- a frame
export function createKaijuTrack() {
  return { pose: createPose(KAIJU_SKELETON), deathAt: null, deathDir: 0, yaw: NaN, lag: 0, at: NaN, frame: { kind: "kaiju", tier: "full", mesh: null, skin: null, boneCount: KAIJU_SKELETON.count, alpha: 1, hit: 0, emitK: new Float32Array(4), emitA: new Float32Array(4), x: 0, y: 0, z: 0, yaw: 0, scale: 1, shadow: 1, air: 0, phase: "", contact: 0, cloud: false } };
}
// The legs' reach (bind lengths and the bones' rest directions in their own f-u plane).
const LEG = (() => { const a = KAIJU_SKELETON.bind, sh = BI.shinL * 3, ft = BI.footL * 3; return Object.freeze({ l1: Math.hypot(a[sh], a[sh + 2]), a1: Math.atan2(a[sh + 2], a[sh]), l2: Math.hypot(a[ft], a[ft + 2]), a2: Math.atan2(a[ft + 2], a[ft]) }); })();
// Pitch the thigh, shin and foot of one leg so its ankle reaches (tf, tu) in the root's frame (tiles at bind scale), the knee forward.
// Pitch +: f tips down, so a bone's rest direction at angle a points at a - pitch in its parent's plane.
function reachLeg(P, ti, si, fi, hipF, hipU, tf, tu, base, footPitch) {
  const dx = tf - hipF, du = tu - hipU, raw = Math.sqrt(dx * dx + du * du) || 1e-6, L1 = LEG.l1, L2 = LEG.l2, d = Math.min(L1 + L2 - 1e-3, Math.max(Math.abs(L1 - L2) + 1e-3, raw));
  const al = Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d)))), phi1 = Math.atan2(du, dx) + al;
  const kf = hipF + Math.cos(phi1) * L1, ku = hipU + Math.sin(phi1) * L1, ex = hipF + dx / raw * d, eu = hipU + du / raw * d, phi2 = Math.atan2(eu - ku, ex - kf);
  const pt = LEG.a1 - phi1, ps = LEG.a2 - phi2; setEuler(P, ti, 0, pt - base, 0); resolveBone(P, ti); setEuler(P, si, 0, ps - pt, 0); resolveBone(P, si); setEuler(P, fi, 0, footPitch - ps, 0); resolveBone(P, fi);
}
export function sampleKaiju(tr, e, env) {
  const now = env.now, reduce = !!env.reduce, dead = !!env.dead || !!e.dead;
  if (dead && tr.deathAt == null) tr.deathAt = now; if (!dead) tr.deathAt = null; const death = tr.deathAt == null ? 0 : (now - tr.deathAt) / KAIJU_CV.deathMs; if (death >= 1) return null;
  const t = reduce ? 0 : now / 1000, P = tr.pose, G = KAIJU_CV.gait, Q = KAIJU_CV.pose, S = KAIJU_CV.closeViewScale;
  const yaw = Number.isFinite(e.kjYaw) ? e.kjYaw : (e.facingX < 0 ? Math.PI : 0), air = dead ? 0 : Math.max(0, Number(e.kjAir) || 0);
  const crouch = clamp01(Number(e.kjCrouch) || 0), head = Math.max(-.5, Math.min(1, Number(e.kjHead) || 0)), walk = clamp01(Number(e.kjWalk) || 0), lean = Math.max(-1, Math.min(1, Number(e.kjLean) || 0));
  const jaw = clamp01(Number(e.kjJaw) || 0), tailS = Math.max(-1, Math.min(1, Number(e.kjTail) || 0)), reach = clamp01(Number(e.kjReach) || 0), lift = clamp01(Number(e.kjLift) || 0), glow = clamp01(Number(e.kjGlow) || 0), arc = clamp01(Number(e.kjArc) || 0);
  const phase = (Number(e.kjGait) || 0) * Math.PI, breathe = reduce ? 0 : Math.sin(t * 1.6);
  if (dead && !tr.deathDir) tr.deathDir = (String(e.id || "").length % 2) ? 1 : -1;
  const sink = dead ? smooth(death / .4) : 0, fall = dead ? easeIn(span(death, .15, .6)) : 0;
  // the tail's lag: it trails a turn (the yaw's rate, eased), and settles after it; none with reduced motion
  { const dt = Number.isFinite(tr.at) ? Math.max(0, Math.min(.1, (now - tr.at) / 1000)) : 0, dy = Number.isFinite(tr.yaw) ? Math.atan2(Math.sin(yaw - tr.yaw), Math.cos(yaw - tr.yaw)) : 0;
    const want = reduce || dt <= 0 ? 0 : Math.max(-Q.lagMax, Math.min(Q.lagMax, -dy / dt * Q.lag * .1)); tr.lag = reduce ? 0 : tr.lag + (want - tr.lag) * Math.min(1, dt * Q.lagRate); tr.yaw = yaw; tr.at = now; }
  resetPose(P);
  setEuler(P, BI.root, yaw, 0, fall * 1.4 * (tr.deathDir || 1)); P.scl[BI.root] = S; resolveBone(P, BI.root, env.x, env.y, (Number(env.z) || 0) + air * (1 - sink));
  const bob = walk * Math.abs(Math.sin(phase)) * .07, pelvisPitch = .08 * head + .1 * Math.abs(lean) - .06 * crouch;
  // weight: the hips sink and sway over the planted foot; the chest rolls into a lean and counter-turns against the tail's swing
  setOffset(P, BI.pelvis, 0, walk * .06 * Math.sin(phase), -crouch * .45 - bob - sink * .6); setEuler(P, BI.pelvis, reduce ? 0 : walk * .05 * Math.sin(phase), pelvisPitch, lean * .12 + (reduce ? 0 : walk * .04 * Math.sin(phase))); resolveBone(P, BI.pelvis);
  setEuler(P, BI.spine, -tailS * .08, .1 * head + .12 * crouch, 0); resolveBone(P, BI.spine);
  setEuler(P, BI.chest, lean * .15 - tailS * .1, .1 * head + .08 * crouch - .05 * glow, lean * .2); P.scl[BI.chest] = 1 + breathe * .012; resolveBone(P, BI.chest);
  // the head: held steady against the walk's bob (it dips when the hips rise), reared back as it draws breath, thrust down for the horn
  const steady = reduce ? 0 : bob * Q.steady;
  setEuler(P, BI.neck, tailS * .12, .5 * head - .14 * glow * (1 - head) - .1 * crouch + steady, 0); resolveBone(P, BI.neck);
  setEuler(P, BI.head, tailS * .1, .4 * head - .12 * jaw + .05 * crouch - steady * .5, 0); resolveBone(P, BI.head);
  setEuler(P, BI.jaw, 0, .6 * jaw, 0); resolveBone(P, BI.jaw);
  for (let i = 0; i < TN; i++) { const q = (i + 1) / TN, sway = (reduce ? 0 : Math.sin(t * 1.3 - i * .5) * Q.sway) + walk * .07 * Math.sin(phase - i * .4) + tr.lag * q * .5;
    setEuler(P, BI[`tail${i}`], sway + tailS * (.42 - .04 * i), i === 0 ? -.05 + .12 * crouch : .02 + .02 * crouch, 0); resolveBone(P, BI[`tail${i}`]); }
  // the legs: planted (each ankle reaches its foot's mark on the ground while the hips sink), stepping with the gait; tucked in the air
  const cy = Math.cos(yaw), sy = Math.sin(yaw), rx = env.x, ry = env.y, rz = (Number(env.z) || 0) + air * (1 - sink);
  for (let side = 0; side < 2; side++) { const tg = side ? "R" : "L", s = side ? 1 : -1, ph = phase + (s > 0 ? 0 : Math.PI), sw = Math.sin(ph) * walk * G.swing, up = Math.max(0, Math.cos(ph)) * walk * G.lift;
    const ti = BI[`thigh${tg}`], si = BI[`shin${tg}`], fi = BI[`foot${tg}`], ai = BI[`arm${tg}`], oi = BI[`fore${tg}`];
    setEuler(P, ti, 0, 0, 0); resolveBone(P, ti); const hx = (P.wp[ti * 3] - rx) / S, hy = (P.wp[ti * 3 + 1] - ry) / S, hipF = hx * cy + hy * sy, hipU = (P.wp[ti * 3 + 2] - rz) / S;
    if (dead) { setEuler(P, ti, 0, crouch * .35, 0); resolveBone(P, ti); setEuler(P, si, 0, 0, 0); resolveBone(P, si); setEuler(P, fi, 0, 0, 0); resolveBone(P, fi); }
    else if (air > .1) reachLeg(P, ti, si, fi, hipF, hipU, hipF + Q.tuck[0], hipU + Q.tuck[1] * (1 - Math.min(1, air / 2) * .25), pelvisPitch, -.3);
    else reachLeg(P, ti, si, fi, hipF, hipU, Q.footF + sw * G.stride / G.swing * .9 + lean * .1, Q.footU + up * G.step, pelvisPitch, -sw * .5);
    const grab = s > 0 ? reach : 0, hold = s > 0 ? lift : 0;
    // reaching, the arm swings up and out; holding her (where the game holds her, low in front of it), it comes down and closes round her
    setEuler(P, ai, s * .1 - grab * s * .15 * (1 - hold), -grab * 1.1 * (1 - hold) - hold * .1 + crouch * .2 + (reduce ? 0 : walk * .12 * Math.sin(ph + Math.PI)), 0); resolveBone(P, ai);
    setEuler(P, oi, 0, -grab * .4 * (1 - hold) + hold * .3 - crouch * .2, 0); resolveBone(P, oi);
    resolveBone(P, BI[side ? "spearR" : "spearL"]); }
  writeSkin(P);
  const F = tr.frame, tier = env.tier || "full", life = dead ? Math.max(0, 1 - death * 1.5) : 1, flick = reduce ? 1 : .85 + .15 * Math.sin(t * 31);
  F.emitK[0] = life * (.55 + .9 * glow); F.emitK[1] = life * arc * 1.4 * flick; F.emitK[2] = F.emitK[3] = 0; F.emitA[0] = F.emitA[1] = 1; F.emitA[2] = F.emitA[3] = 0;
  F.kind = "kaiju"; F.tier = tier; F.mesh = kaijuMesh(tier); F.skin = P.skin; F.alpha = dead ? 1 - span(death, .8, 1) : 1; F.hit = clamp01(Number(e.hitFlash) || 0) * .7;
  F.x = env.x; F.y = env.y; F.z = Number(env.z) || 0; F.yaw = yaw; F.scale = S; F.air = air; F.shadow = 1 - Math.min(.6, air / 4); F.phase = dead ? "death" : e.kjMove ? e.kjMove : walk > .3 ? "walk" : "idle"; F.contact = 0; F.cloud = false;
  return F;
}
