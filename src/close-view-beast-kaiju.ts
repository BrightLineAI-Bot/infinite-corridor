// The Joka in Close View: the same upright reptile titan as its Standard View art (kaiju-render.ts), one skinned body of 25 bones on the
// shared beast rig (close-view-beast-rig.ts): a root, the pelvis, spine and chest under one lofted hide (near-black, a moss sheen over
// the back, rust-red banded scutes down the belly), the neck and a broad head with its dropping jaw, ember eyes and the amber ploughshare
// horn; six tail bones under a second loft dragging to the ground, the staggered white tines down the back and tail and the white rake of
// barbs at its end; two column legs (thigh, shin, foot with white claws); two short arms; and two forged-iron spears raked back from
// the shoulders, banded, their roots glowing like a forge. Emissive channel 1 is the forge (the spear roots, the eyes, the belly scutes'
// seams, brighter as it charges its breath), channel 2 the conduit's glow at the spear tips. It moves from the pose contract only
// (kaiju-moves.ts: kjYaw, kjWalk, kjGait, kjAir, kjCrouch, kjHead, kjJaw, kjGlow, kjArc, kjTail, kjLean, kjReach, kjLift); nothing here
// feeds back into the game. Meshes are built once per tier and cached; a frame writes only the bones. No allocation per frame.
import { KAIJU_ART, KAIJU_VIEW } from "./kaiju.ts";
import { defineSkeleton, createPose, resetPose, setEuler, setOffset, resolveBone, writeSkin, meshBuilder, clamp01, smooth, span, easeIn, TIER_DETAIL } from "./close-view-beast-rig.ts";

const hex = (s) => parseInt(s.slice(1), 16), A = KAIJU_ART;
// a shade lighter than the Standard View's (the scene's fog and light grey a dark body to nothing)
const COL = Object.freeze({ hide: hex("#34463a"), hideDark: hex("#1d2820"), hideLit: hex("#587a58"), scute: hex("#9c4428"), scuteDark: hex("#3a160c"), bone: hex(A.bone), boneShade: hex(A.boneShade),
  horn: hex(A.horn), hornDark: hex(A.hornDark), iron: hex("#4c5058"), ironDark: hex("#26272c"), ironLit: hex("#8d939d"), forge: hex(A.forge), eye: hex(A.eye), arc: hex(A.arc) });
// Its budget (the beast slot's), its emissive channels, the death's length, its presentation scale, the gait's swing.
export const KAIJU_CV = Object.freeze({ triangles: Object.freeze({ full: 5000, balanced: 3000, low: 1200 }), emit: Object.freeze({ forge: 1, arc: 2 }), deathMs: 3200, closeViewScale: .8 /* a titan: at full size its head is above the low camera */,
  gait: Object.freeze({ swing: .42, lift: .5 }), tail: 6 });

// ---------------------------------------------------------------- the skeleton (tiles; +f forward, +r its right, +u up)
const TN = KAIJU_CV.tail;
export const KAIJU_SKELETON = defineSkeleton([
  { name: "root", parent: null, at: [0, 0, 0] },
  { name: "pelvis", parent: "root", at: [0, 0, 1.7] },
  { name: "spine", parent: "pelvis", at: [.3, 0, .55] },
  { name: "chest", parent: "spine", at: [.25, 0, .55] },
  { name: "neck", parent: "chest", at: [.3, 0, .45] },
  { name: "head", parent: "neck", at: [.3, 0, .3] },
  { name: "jaw", parent: "head", at: [0, 0, -.13] },
  ...Array.from({ length: TN }, (_, i) => ({ name: `tail${i}`, parent: i ? `tail${i - 1}` : "pelvis", at: i ? [-.6, 0, -.2] : [-.45, 0, -.15] })),
  ...["L", "R"].flatMap((t) => { const s = t === "L" ? -1 : 1; return [{ name: `thigh${t}`, parent: "pelvis", at: [.05, s * .55, -.1] }, { name: `shin${t}`, parent: `thigh${t}`, at: [.15, 0, -.8] }, { name: `foot${t}`, parent: `shin${t}`, at: [-.1, 0, -.72] }]; }),
  ...["L", "R"].flatMap((t) => { const s = t === "L" ? -1 : 1; return [{ name: `arm${t}`, parent: "chest", at: [.2, s * .6, -.1] }, { name: `fore${t}`, parent: `arm${t}`, at: [.25, 0, -.4] }]; }),
  ...["L", "R"].map((t) => ({ name: `spear${t}`, parent: "chest", at: [-.15, (t === "L" ? -1 : 1) * .65, .35] })),
]);
export const KAIJU_BONES = KAIJU_SKELETON.count;
const BI = KAIJU_SKELETON.index, BW = KAIJU_SKELETON.bindWorld;
const bw = (n) => { const i = BI[n] * 3; return [BW[i], BW[i + 1], BW[i + 2]]; };

// ---------------------------------------------------------------- the mesh (built once per tier)
function buildMesh(tier) {
  const mb = meshBuilder(KAIJU_SKELETON, TIER_DETAIL[tier] ?? 1), full = tier === "full", low = tier === "low", E = KAIJU_CV.emit, sg = full ? 14 : low ? 8 : 10;
  // the hide: pelvis to the back of the skull; the belly (the ring's lower front) banded rust-red, the back mossed
  const TORSO = [[-.5, 1.62, .72, .78, "tail0", "pelvis", .6], [-.1, 1.8, .86, .92, "pelvis"], [.25, 2.25, .82, .88, "pelvis", "spine", .5], [.5, 2.7, .74, .78, "spine", "chest", .6],
    [.68, 3.02, .6, .6, "chest"], [.86, 3.28, .44, .44, "chest", "neck", .5], [1.02, 3.45, .36, .36, "neck"], [1.15, 3.55, .32, .32, "neck", "head", .7]];
  mb.color(COL.hide).loft({ seg: sg, minSeg: 7, sections: TORSO.filter((_, i) => !low || i % 2 === 0 || i === TORSO.length - 1).map(([f, u, rx, rz, a, b, w]) => ({ at: [f, 0, u], rx, rz, bones: [a, b ?? a, w || 0] })),
    tone: (i, k, st) => st < -.6 ? (i % 2 ? COL.scute : COL.scuteDark) : st > .55 ? COL.hideLit : COL.hide }); // the belly in bands (one per section), not a plate
  // the tail: a second loft from the hip along its bones, dragging to the ground
  const tailSec = [{ at: [-.3, 0, 1.62], rx: .62, rz: .66, bones: ["pelvis", "tail0", .4] }];
  for (let i = 0; i < TN; i++) { const p = bw(`tail${i}`), q = (i + 1) / (TN + 1); tailSec.push({ at: p, rx: .55 * (1 - q) + .06, rz: .6 * (1 - q) + .06, bones: [`tail${i}`, i < TN - 1 ? `tail${i + 1}` : `tail${i}`, 0] }); }
  { const p = bw(`tail${TN - 1}`); tailSec.push({ at: [p[0] - .4, 0, p[2] - .08], rx: 0, rz: 0, bones: [`tail${TN - 1}`, `tail${TN - 1}`, 0] }); }
  mb.color(COL.hide).loft({ seg: full ? 10 : 7, minSeg: 6, sections: tailSec, tone: (i, k, st) => st < -.5 ? COL.scuteDark : st > .6 ? COL.hideLit : COL.hide });
  // the belly scutes in relief (overlapping bands down the front), their seams the forge's
  if (!low) for (let i = 0; i < 8; i++) { const q = i / 7, f = .05 + q * .75, u = 1.75 + q * 1.4, bone = q < .4 ? "pelvis" : q < .7 ? "spine" : "chest", o = bw(bone);
    mb.bone(bone).color(COL.scute).box({ at: [f + .55 - o[0] - .05 * q, 0, u - o[2] - .1], F: [-.55, 0, 1], U: [1, 0, .5], size: [.075, .36 - .12 * q, .04], bevel: full ? .3 : 0 });
    mb.color(COL.forge, E.forge).box({ at: [f + .58 - o[0] - .05 * q, 0, u - o[2] - .22], F: [-.55, 0, 1], U: [1, 0, .5], size: [.012, .3 - .1 * q, .025], bevel: 0 }); }
  // the dorsal tines: a staggered double row of white sickle hooks raked back, down the back and the tail
  const tines = [["pelvis", [-.4, 0, .78], .7], ["spine", [-.32, 0, .78], .78], ["spine", [-.08, 0, .74], .82], ["chest", [-.28, 0, .66], .78], ["chest", [-.02, 0, .55], .66], ["neck", [-.12, 0, .38], .46]];
  for (let i = 0; i < TN; i++) tines.push([`tail${i}`, [-.1, 0, .55 * (1 - (i + 1) / (TN + 1)) + .08], .55 * (1 - i / TN) + .12]);
  tines.forEach(([bone, p, h], i) => { const r = i % 2 ? .17 : -.17; mb.bone(bone).color(i % 3 ? COL.bone : COL.boneShade).box({ at: [p[0], r, p[2] + h * .5], F: [1, 0, .35], U: [-.6, r > 0 ? .15 : -.15, 1], size: [h * .28, .045, h * .5], taper: .85, skew: -h * .25, bevel: 0 }); });
  // the rake: five white barbs fanned at the tail's end
  for (let k = -2; k <= 2; k++) { const a = k * .38; mb.bone(`tail${TN - 1}`).color(COL.bone).box({ at: [-.35 - Math.cos(a) * .25, Math.sin(a) * .3, .06], F: [-Math.cos(a), Math.sin(a), .15], U: [0, 0, 1], size: [.26, .05, .035], taper: .8, bevel: 0 }); }
  // the head: a broad skull, a blunt snout, the jaw, ember eyes, the ploughshare horn
  mb.bone("head").color(COL.hide).ellipsoid({ at: [.18, 0, .06], radius: [.4, .32, .26], rings: full ? 6 : 4, seg: full ? 12 : 8, minSeg: 6 });
  mb.color(COL.hideDark).box({ at: [.5, 0, -.02], size: [.2, .22, .14], taper: .25, bevel: full ? .3 : 0 });
  mb.color(COL.hideLit).ellipsoid({ at: [0, 0, .2], radius: [.28, .24, .1], rings: 3, seg: 8, minSeg: 5 }); // its brow
  for (const s of [-1, 1]) mb.color(COL.eye, E.forge).ellipsoid({ at: [.3, s * .22, .1], radius: [.05, .03, .035], rings: 2, seg: 6, minSeg: 4 });
  mb.color(COL.horn).slab({ at: [.22, 0, .2], thick: .07, points: [[-.1, 0], [.22, .01], [.5, .12], [.42, .3], [.2, .36], [-.04, .2]], bevel: full ? .015 : 0 }); // the ploughshare: low and hooked forward
  mb.color(COL.hornDark).box({ at: [.52, 0, .3], F: [.5, 0, -1], size: [.08, .045, .02], bevel: 0 }); // the notch's shadow
  mb.bone("jaw").color(COL.hideDark).ellipsoid({ at: [.3, 0, -.04], radius: [.36, .24, .08], rings: 3, seg: 8, minSeg: 5 });
  if (!low) for (let i = 0; i < 4; i++) for (const s of [-1, 1]) mb.color(COL.bone).box({ at: [.25 + i * .1, s * .17, .04], size: [.02, .015, .04], taper: .6, bevel: 0 });
  // the legs: thick columns, a broad foot, white claws; the arms; the spears
  for (const t of ["L", "R"]) {
    mb.bone(`thigh${t}`).color(COL.hide).lathe({ at: [0, 0, 0], F: [.18, 0, -1], U: [1, 0, 0], seg: sg, minSeg: 6, rings: [[-.1, .38], [.15, .5], [.55, .44], [.82, .32]] });
    mb.bone(`shin${t}`).color(COL.hideDark).lathe({ at: [0, 0, 0], F: [-.12, 0, -1], U: [1, 0, 0], seg: sg, minSeg: 6, rings: [[-.05, .33], [.4, .3], [.74, .3]] });
    mb.bone(`foot${t}`).color(COL.hideDark).box({ at: [.15, 0, .02], size: [.38, .3, .09], bevel: full ? .3 : 0 });
    for (let k = -1; k <= 1; k++) mb.color(COL.bone).box({ at: [.55, k * .16, .03], F: [1, k * .2, -.3], size: [.12, .04, .04], taper: .7, bevel: 0 });
    mb.bone(`arm${t}`).color(COL.hide).lathe({ at: [0, 0, 0], F: [.5, 0, -.8], U: [1, 0, .5], seg: low ? 5 : 7, minSeg: 5, rings: [[-.05, .2], [.47, .15]] });
    mb.bone(`fore${t}`).color(COL.hide).lathe({ at: [0, 0, 0], F: [.6, 0, -.4], U: [0, 0, 1], seg: low ? 5 : 7, minSeg: 5, rings: [[0, .15], [.4, .12]] });
    for (let k = -1; k <= 1; k++) mb.color(COL.bone).box({ at: [.45, k * .07, -.12], F: [.6, k * .2, -.7], size: [.07, .02, .02], taper: .7, bevel: 0 });
    // the spears: forged iron, raked back and up, banded, their roots a forge
    const s = t === "L" ? -1 : 1, F = [-.8, s * .55, 1]; // raked back and out, like pikes driven in
    mb.bone(`spear${t}`).color(COL.iron).lathe({ at: [0, 0, 0], F, U: [1, 0, 0], seg: full ? 8 : 6, minSeg: 5, smooth: false, rings: [[-.1, .16], [.25, .15], [1.3, .07], [KAIJU_VIEW.spear, 0]] });
    for (const a of [.45, .85]) mb.color(COL.ironDark).lathe({ at: [0, 0, 0], F, U: [1, 0, 0], seg: full ? 8 : 6, minSeg: 5, rings: [[a, .16 - a * .06], [a + .06, .16 - a * .06]] });
    if (!low) mb.color(COL.ironLit).lathe({ at: [0, 0, 0], F, U: [1, 0, 0], seg: 4, minSeg: 4, phase: .4, rings: [[.3, .06], [1.2, .03]], us: .4 });
    mb.color(COL.forge, E.forge).ellipsoid({ at: [0, 0, -.08], radius: [.24, .24, .14], rings: 3, seg: 8, minSeg: 5 });
    { const n = Math.hypot(F[0], F[1], F[2]), L = KAIJU_VIEW.spear * .96; mb.color(COL.arc, E.arc).ellipsoid({ at: [F[0] / n * L, F[1] / n * L, F[2] / n * L], radius: [.09, .09, .09], rings: 2, seg: 6, minSeg: 4 }); }
  }
  return mb.done();
}
const MESHES = new Map();
export function kaijuMesh(tier = "full") { let m = MESHES.get(tier); if (!m) { m = buildMesh(tier); MESHES.set(tier, m); } return m; }

// ---------------------------------------------------------------- a frame
export function createKaijuTrack() {
  return { pose: createPose(KAIJU_SKELETON), deathAt: null, deathDir: 0, frame: { kind: "kaiju", tier: "full", mesh: null, skin: null, boneCount: KAIJU_SKELETON.count, alpha: 1, hit: 0, emitK: new Float32Array(4), emitA: new Float32Array(4), x: 0, y: 0, z: 0, yaw: 0, scale: 1, shadow: 1, air: 0, phase: "", contact: 0, cloud: false } };
}
export function sampleKaiju(tr, e, env) {
  const now = env.now, reduce = !!env.reduce, dead = !!env.dead || !!e.dead;
  if (dead && tr.deathAt == null) tr.deathAt = now; if (!dead) tr.deathAt = null; const death = tr.deathAt == null ? 0 : (now - tr.deathAt) / KAIJU_CV.deathMs; if (death >= 1) return null;
  const t = reduce ? 0 : now / 1000, P = tr.pose, G = KAIJU_CV.gait, S = KAIJU_CV.closeViewScale;
  const yaw = Number.isFinite(e.kjYaw) ? e.kjYaw : (e.facingX < 0 ? Math.PI : 0), air = dead ? 0 : Math.max(0, Number(e.kjAir) || 0);
  const crouch = clamp01(Number(e.kjCrouch) || 0), head = Math.max(-.5, Math.min(1, Number(e.kjHead) || 0)), walk = clamp01(Number(e.kjWalk) || 0), lean = Math.max(-1, Math.min(1, Number(e.kjLean) || 0));
  const jaw = clamp01(Number(e.kjJaw) || 0), tailS = Math.max(-1, Math.min(1, Number(e.kjTail) || 0)), reach = clamp01(Number(e.kjReach) || 0), lift = clamp01(Number(e.kjLift) || 0), glow = clamp01(Number(e.kjGlow) || 0), arc = clamp01(Number(e.kjArc) || 0);
  const phase = (Number(e.kjGait) || 0) * Math.PI, breathe = reduce ? 0 : Math.sin(t * 1.6);
  if (dead && !tr.deathDir) tr.deathDir = (String(e.id || "").length % 2) ? 1 : -1;
  const sink = dead ? smooth(death / .4) : 0, fall = dead ? easeIn(span(death, .15, .6)) : 0;
  resetPose(P);
  setEuler(P, BI.root, yaw, 0, fall * 1.4 * (tr.deathDir || 1)); P.scl[BI.root] = S; resolveBone(P, BI.root, env.x, env.y, (Number(env.z) || 0) + air * (1 - sink));
  const bob = walk * Math.abs(Math.sin(phase)) * .07;
  setOffset(P, BI.pelvis, 0, walk * .05 * Math.sin(phase), -crouch * .45 - bob - sink * .6); setEuler(P, BI.pelvis, reduce ? 0 : walk * .05 * Math.sin(phase), .08 * head + .1 * Math.abs(lean), lean * .12); resolveBone(P, BI.pelvis);
  setEuler(P, BI.spine, 0, .12 * head + .05 * crouch, 0); resolveBone(P, BI.spine);
  setEuler(P, BI.chest, lean * .15, .1 * head, lean * .2); P.scl[BI.chest] = 1 + breathe * .01; resolveBone(P, BI.chest);
  setEuler(P, BI.neck, 0, .55 * head - .25 * glow * (1 - head), 0); resolveBone(P, BI.neck);
  setEuler(P, BI.head, 0, .45 * head - .1 * jaw, 0); resolveBone(P, BI.head);
  setEuler(P, BI.jaw, 0, .55 * jaw, 0); resolveBone(P, BI.jaw);
  for (let i = 0; i < TN; i++) { const sway = (reduce ? 0 : Math.sin(t * 1.3 - i * .5) * .05) + walk * .07 * Math.sin(phase - i * .4);
    setEuler(P, BI[`tail${i}`], sway + tailS * (.42 - .04 * i), i === 0 ? -.05 + .1 * crouch : .02, 0); resolveBone(P, BI[`tail${i}`]); }
  for (let side = 0; side < 2; side++) { const tg = side ? "R" : "L", s = side ? 1 : -1, ph = phase + (s > 0 ? 0 : Math.PI), sw = Math.sin(ph) * walk * G.swing, up = Math.max(0, Math.cos(ph)) * walk * G.lift;
    const tuck = air > .1 ? .6 : 0, ti = BI[`thigh${tg}`], si = BI[`shin${tg}`], fi = BI[`foot${tg}`], ai = BI[`arm${tg}`], oi = BI[`fore${tg}`];
    setEuler(P, ti, 0, -sw - up * .4 - tuck * .5 + crouch * .35, 0); resolveBone(P, ti);
    setEuler(P, si, 0, up * .9 + tuck + crouch * .1, 0); resolveBone(P, si);
    setEuler(P, fi, 0, sw - up * .3 - crouch * .4, 0); resolveBone(P, fi);
    const grab = s > 0 ? reach : 0, hold = s > 0 ? lift : 0;
    setEuler(P, ai, s * .1, -grab * 1.1 - hold * .7 + (reduce ? 0 : walk * .1 * Math.sin(ph)), 0); resolveBone(P, ai);
    setEuler(P, oi, 0, -grab * .4 - hold * .6, 0); resolveBone(P, oi);
    resolveBone(P, BI[side ? "spearR" : "spearL"]); }
  writeSkin(P);
  const F = tr.frame, tier = env.tier || "full", life = dead ? Math.max(0, 1 - death * 1.5) : 1, flick = reduce ? 1 : .85 + .15 * Math.sin(t * 31);
  F.emitK[0] = life * (.55 + .9 * glow); F.emitK[1] = life * arc * 1.4 * flick; F.emitK[2] = F.emitK[3] = 0; F.emitA[0] = F.emitA[1] = 1; F.emitA[2] = F.emitA[3] = 0;
  F.kind = "kaiju"; F.tier = tier; F.mesh = kaijuMesh(tier); F.skin = P.skin; F.alpha = dead ? 1 - span(death, .8, 1) : 1; F.hit = clamp01(Number(e.hitFlash) || 0) * .7;
  F.x = env.x; F.y = env.y; F.z = Number(env.z) || 0; F.yaw = yaw; F.scale = S; F.air = air; F.shadow = 1 - Math.min(.6, air / 4); F.phase = dead ? "death" : e.kjMove ? e.kjMove : walk > .3 ? "walk" : "idle"; F.contact = 0; F.cloud = false;
  return F;
}
