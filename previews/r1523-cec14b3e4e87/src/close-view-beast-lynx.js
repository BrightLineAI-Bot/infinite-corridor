// Lumenlynx in Close View (2026-12-29): the same lean white cat-lizard as its Standard View art (lumen-lynx-render.ts), on the shared
// beast rig (close-view-beast-rig.ts). Its bones are root bones laid each frame along joints worked out here from its pose contract
// (lumen-lynx-moves.ts: e.lnxAct, lnxAir, lnxDrill, lnxHide, lnxGlow, lnxEyes, lnxMouth, lnxFaceA, lnxGait), so it never needs a
// hierarchy to hide a part: 17 bones (the body, the neck, the head with its swept frill, the jaw, three tail bones and the tail's fan of
// quills, two bones a leg, and the drill). The freckles and the mane's tips are emissive channel 2 (they light before the quills), the eyes
// channel 1 (the Twin Gaze), the drill channel 3. Its drill (Tim, 2026-12-29: no whole body turned over for a spin) is its own bone: a
// violet cone of spiral ridges with a white streak behind; while it drills the body's bones are put away, and the drill's bone turns
// about its own long axis only (the whirl). Its afterimages, quills, beams and meteors stand up as cards (drawLynxCloseFx). Meshes are
// built once per tier and cached; a frame writes only the bones. No allocation per frame.
import { LYNX, LYNX_VIEW } from "./lumen-lynx.js?v=r1523-cec14b3e4e87";
import { quillAt } from "./lumen-lynx-moves.js?v=r1523-cec14b3e4e87";
import { defineSkeleton, createPose, resetPose, setWorldAxes, resolveBone, writeSkin, meshBuilder, clamp01, solveTwoBone, TIER_DETAIL } from "./close-view-beast-rig.js?v=r1523-cec14b3e4e87";

const hex = (s) => parseInt(s.slice(1), 16);
const COL = Object.freeze({ white: hex("#f4f2fa"), shade: hex("#cdc8de"), deep: hex("#9a93b2"), pearl: hex("#e4def6"), violet: hex("#8a5cd6"), violetDeep: hex("#5a37a0"), violetLit: hex("#c3a2ff"),
  eye: hex("#d2b4ff"), freckle: hex("#e9dcff"), pupil: hex("#2a1450"), mouth: hex("#3b2060"), claw: hex("#fbfaff"), glow: hex("#efe2ff") });
// Its budget (the beast slot's), its emissive channels, the death's length, the bind lengths of its bones (tiles), the joints of its
// standing pose (tiles: forward, up), its legs' lengths, its stride, and the cards' sizes.
export const LYNX_CV = Object.freeze({ triangles: Object.freeze({ full: 5000, balanced: 3000, low: 1200 }), emit: Object.freeze({ eyes: 1, freckle: 2, drill: 3 }), deathMs: 2400, closeViewScale: 1,
  L: Object.freeze({ body: 1.5, neck: .6, head: .7, jaw: .5, tail: .65, fan: .5, upper: .5, lower: .52, drill: 1.7 }),
  rump: Object.freeze([-.95, .95]), shoulder: Object.freeze([.55, 1.02]), head: Object.freeze([1.0, 1.42]), nose: Object.freeze([1.66, 1.18]), hip: .22, shoulderW: .2,
  stride: .32, lift: .16, crouch: .25, bob: .03, glowBase: .55, drillTuck: .35 });
const L = LYNX_CV.L;
const NAMES = ["body", "neck", "head", "jaw", "tail1", "tail2", "tail3", "fan", "flU", "flL", "frU", "frL", "hlU", "hlL", "hrU", "hrL", "drill"];
export const LYNX_SKELETON = defineSkeleton(NAMES.map((name) => ({ name, parent: null, at: [0, 0, 0] })));
const BI = LYNX_SKELETON.index, E = LYNX_CV.emit;
const LEGS = Object.freeze([["flU", "flL", 1, -1], ["frU", "frL", 1, 1], ["hlU", "hlL", 0, -1], ["hrU", "hrL", 0, 1]]); // [upper, lower, fore?, side]

// ---------------------------------------------------------------- the mesh (built once per tier; each part along its bone's +f, +u its back)
function buildMesh(tier) {
  const mb = meshBuilder(LYNX_SKELETON, TIER_DETAIL[tier] ?? 1), full = tier === "full", low = tier === "low", sg = full ? 12 : low ? 6 : 9;
  // the body: a lean cat's trunk from rump to shoulders, a deep chest, a tucked waist, pearl scale along the flanks
  mb.bone("body").color(COL.white).lathe({ at: [0, 0, 0], seg: sg + 2, minSeg: 6, us: 1.05, rings: [[-.32, .05], [-.2, .26], [.15, .3], [.6, .22], [1.05, .27], [1.45, .3], [1.75, .12]] });
  mb.color(COL.shade).ellipsoid({ at: [.8, 0, -.18], radius: [.7, .2, .1], rings: 3, seg: 8, minSeg: 5 }); // the shaded belly
  mb.color(COL.white).ellipsoid({ at: [.05, 0, .02], radius: [.36, .3, .3], rings: low ? 3 : 5, seg: sg, minSeg: 6 }); // the haunch
  mb.color(COL.white).ellipsoid({ at: [1.45, 0, .02], radius: [.33, .3, .32], rings: low ? 3 : 5, seg: sg, minSeg: 6 }); // the shoulders
  if (!low) for (let i = 0; i < (full ? 8 : 5); i++) for (const sd of [-1, 1]) mb.color(COL.pearl).ellipsoid({ at: [.3 + i * .14, sd * .27, -.02 + (i % 2) * .04], radius: [.06, .02, .04], rings: 2, seg: 4, minSeg: 4 });
  // star-freckles across the shoulders (channel 2: they light before the quills)
  for (let i = 0; i < (low ? 3 : 6); i++) for (const sd of [-1, 1]) mb.color(COL.freckle, E.freckle).ellipsoid({ at: [1.3 + (i % 3) * .1, sd * (.27 - (i >> 1) * .015), .1 + (i >> 1) * .07], radius: [.03, .015, .03], rings: 2, seg: 4, minSeg: 4 });
  // the mane: one ridge riding the spine, not a row of cones: overlapping tufts sunk into the back (their bases inside the hide), each
  // leaning back, a darker root and a lighter crest, the last few running down into the tail's root; the tips catch the freckles' glow
  { const n = low ? 7 : full ? 16 : 11; for (let i = 0; i < n; i++) { const u = i / (n - 1), f = 1.72 - u * 1.95, h = (.2 - .09 * u) * (i % 2 ? .82 : 1), r = .1 - .03 * u;
    mb.color(COL.violetDeep).ellipsoid({ at: [f, 0, .2], radius: [r * 1.5, r * .9, r * .9], rings: low ? 2 : 3, seg: low ? 5 : 7, minSeg: 4 }); // its root, sunk into the back
    mb.color(i % 2 ? COL.violet : COL.violetDeep).lathe({ at: [f, 0, .22], F: [-.7, 0, 1], seg: low ? 4 : 6, minSeg: 4, us: .7, rings: [[0, r], [h * .55, r * .8], [h, .018]] });
    if (!low && i % 2 === 0) mb.color(COL.violetLit, E.freckle).ellipsoid({ at: [f - h * .55, 0, .22 + h * .8], radius: [.025, .022, .025], rings: 2, seg: 4, minSeg: 4 }); } }
  // the neck
  mb.bone("neck").color(COL.white).lathe({ at: [0, 0, 0], seg: sg, minSeg: 6, rings: [[-.08, .24], [L.neck * .5, .17], [L.neck + .05, .15]] });
  for (let i = 0; i < (low ? 3 : 5); i++) { const f = i * (low ? .22 : .14); mb.color(COL.violetDeep).ellipsoid({ at: [f, 0, .13 - f * .08], radius: [.1, .07, .07], rings: 2, seg: 6, minSeg: 4 }); mb.color(i % 2 ? COL.violet : COL.violetDeep).lathe({ at: [f, 0, .15 - f * .08], F: [-.7, 0, 1], seg: low ? 4 : 6, minSeg: 4, us: .7, rings: [[0, .08], [.14, .06], [.26, .014]] }); } // the mane runs on up the neck to the frill
  // the head: a wedge of a skull, a long snout, violet slit eyes (channel 1) and the flat frill swept back from the skull, white to violet
  mb.bone("head").color(COL.white).ellipsoid({ at: [.12, 0, .04], radius: [.2, .16, .15], rings: low ? 3 : 5, seg: sg, minSeg: 6 });
  mb.color(COL.white).lathe({ at: [.12, 0, .0], seg: sg, minSeg: 5, us: .75, rings: [[0, .15], [.35, .1], [L.head, .045]] });
  mb.color(COL.deep).box({ at: [L.head - .02, 0, .02], size: [.025, .04, .015], bevel: 0 }); // its nose
  for (const sd of [-1, 1]) { mb.color(COL.eye, E.eyes).ellipsoid({ at: [.24, sd * .11, .08], radius: [.05, .02, .03], rings: 2, seg: 5, minSeg: 4 }); if (!low) mb.color(COL.pupil).ellipsoid({ at: [.26, sd * .125, .08], radius: [.012, .01, .026], rings: 2, seg: 4, minSeg: 4 }); }
  // the frill: a flat fan swept back from the back of the skull, five tapering rays rooted under the skull's crown (so it grows out of
  // the head), white at the root and violet out to the rim, a thin web between neighbouring rays
  { const n = low ? 3 : 5; for (let k = 0; k < n; k++) { const a = (k / (n - 1) - .5) * 1.5, dir = [-.82, Math.sin(a) * .7, .55 + Math.cos(a) * .25], L = .36 + .06 * (1 - Math.abs(a)), m = Math.hypot(dir[0], dir[1], dir[2]), d = [dir[0] / m, dir[1] / m, dir[2] / m];
    mb.color(COL.white).lathe({ at: [-.02, Math.sin(a) * .05, .1], F: d, seg: low ? 4 : 5, minSeg: 4, us: .35, rings: [[0, .07], [L * .45, .06], [L * .5, .055]] });
    mb.color(COL.violet).lathe({ at: [-.02 + d[0] * L * .45, Math.sin(a) * .05 + d[1] * L * .45, .1 + d[2] * L * .45], F: d, seg: low ? 4 : 5, minSeg: 4, us: .35, rings: [[0, .058], [L * .35, .045], [L * .55, .008]] });
    if (!low && k < n - 1) { const b2 = ((k + .5) / (n - 1) - .5) * 1.5; mb.color(COL.violetDeep).box({ at: [-.02 - .82 * L * .5, Math.sin(b2) * .2, .1 + .5 * L * .55], F: [-.82, Math.sin(b2) * .7, .55], U: [0, -Math.cos(b2), Math.sin(b2) * .3], size: [L * .3, .006, .06], taper: .5, bevel: 0 }); } } }
  // the jaw (it opens for the breath and the roar)
  mb.bone("jaw").color(COL.shade).lathe({ at: [0, 0, 0], seg: low ? 5 : 7, minSeg: 4, us: .55, rings: [[0, .1], [L.jaw * .6, .07], [L.jaw, .03]] });
  if (!low) mb.color(COL.mouth).box({ at: [L.jaw * .5, 0, .045], size: [L.jaw * .4, .045, .01], bevel: 0 });
  // the tail: white, banded violet toward its end, and its fan of fur-tipped quills
  for (let i = 0; i < 3; i++) { const r0 = .1 - i * .025, c = i === 2 ? COL.violet : COL.white; mb.bone(`tail${i + 1}`).color(c).lathe({ at: [0, 0, 0], seg: low ? 5 : 8, minSeg: 4, rings: [[-.04, r0], [L.tail * .5, r0 * .9], [L.tail + .03, r0 * .78]] });
    if (i === 1 && !low) for (let b = 0; b < 2; b++) mb.color(COL.violet).lathe({ at: [L.tail * (.45 + b * .3), 0, 0], seg: 8, minSeg: 4, caps: false, rings: [[0, r0 * .95], [.07, r0 * .95]] }); }
  for (let i = 0; i < (low ? 4 : 8); i++) { const n = low ? 4 : 8, a = i / n * Math.PI * 2; mb.bone("fan").color(i % 2 ? COL.violet : COL.violetDeep).lathe({ at: [.02, 0, 0], F: [1, Math.cos(a) * .55, Math.sin(a) * .55], seg: 4, minSeg: 4, rings: [[0, .06], [L.fan * .5, .05], [L.fan, .012]] }); }
  // the legs: a muscled upper leg, a slim lower leg, a white paw with pale claws
  for (const [u, l] of LEGS) { mb.bone(u).color(COL.white).lathe({ at: [0, 0, 0], seg: low ? 5 : 8, minSeg: 4, rings: [[-.08, .16], [L.upper * .35, .14], [L.upper, .075]] }); // a thigh or shoulder mass that roots into the body
    mb.bone(l).color(COL.white).lathe({ at: [0, 0, 0], seg: low ? 5 : 7, minSeg: 4, rings: [[-.03, .07], [L.lower * .7, .055], [L.lower, .06]] });
    mb.color(COL.shade).ellipsoid({ at: [L.lower, 0, 0], radius: [.06, .08, .1], rings: 2, seg: 6, minSeg: 4 });
    if (!low) for (let c = -1; c <= 1; c++) mb.color(COL.claw).box({ at: [L.lower + .03, c * .045, .1], F: [0, 0, 1], U: [1, 0, 0], size: [.04, .01, .012], taper: .7, bevel: 0 }); }
  // the drill: a violet cone of spiral ridges, point forward, a white streak trailing (channel 3)
  mb.bone("drill").color(COL.violetDeep, E.drill).lathe({ at: [0, 0, 0], seg: full ? 14 : 9, minSeg: 6, rings: [[0, .55], [L.drill * .5, .32], [L.drill, .02]] });
  for (let i = 0; i < (low ? 4 : 8); i++) { const u = i / (low ? 4 : 8); mb.color(COL.violetLit, E.drill).lathe({ at: [L.drill * u * .95, 0, 0], seg: full ? 14 : 9, minSeg: 6, caps: false, phase: u * 2, rings: [[0, (.57 - .55 * u) * 1.02], [.06, (.57 - .55 * (u + .035)) * 1.02]] }); }
  mb.color(COL.glow, E.drill).lathe({ at: [-.1, 0, 0], F: [-1, 0, 0], seg: 8, minSeg: 5, rings: [[0, .42], [.9, .18], [1.8, .01]] });
  return mb.done();
}
const MESHES = new Map();
export function lynxMesh(tier = "full") { let m = MESHES.get(tier); if (!m) { m = buildMesh(tier); MESHES.set(tier, m); } return m; }

// ---------------------------------------------------------------- a frame
export function createLynxTrack() {
  return { pose: createPose(LYNX_SKELETON), deathAt: null, deathDir: 1, at: NaN, yaw: NaN, spin: 0,
    frame: { kind: "lumenLynx", tier: "full", mesh: null, skin: null, boneCount: LYNX_SKELETON.count, alpha: 1, hit: 0, emitK: new Float32Array(4), emitA: new Float32Array(4), x: 0, y: 0, z: 0, yaw: 0, scale: 1, shadow: 1, air: 0, phase: "", contact: 0, cloud: false } };
}
const T = { ox: 0, oy: 0, gz: 0, rx: 0, ry: 1 }; // this frame's offset from the creature's tiles to the scene, the ground, and the body's right
function layAlong(P, i, ax, ay, az, bx, by, bz, len, roll = 0) {
  let fx = bx - ax, fy = by - ay, fz = bz - az; const d = Math.sqrt(fx * fx + fy * fy + fz * fz) || 1e-6; fx /= d; fy /= d; fz /= d;
  let rx = T.rx, ry = T.ry, rz = 0; if (roll) { const c = Math.cos(roll), s = Math.sin(roll); const ux0 = fy * rz - fz * ry, uy0 = fz * rx - fx * rz, uz0 = fx * ry - fy * rx; rx = rx * c + ux0 * s; ry = ry * c + uy0 * s; rz = rz * c + uz0 * s; }
  let ux = fy * rz - fz * ry, uy = fz * rx - fx * rz, uz = fx * ry - fy * rx; const m = Math.sqrt(ux * ux + uy * uy + uz * uz) || 1; ux /= m; uy /= m; uz /= m;
  rx = uy * fz - uz * fy; ry = uz * fx - ux * fz; rz = ux * fy - uy * fx;
  setWorldAxes(P, i, fx, fy, fz, rx, ry, rz, ux, uy, uz); P.scl[i] = d / len;
  P.off[i * 3] = T.ox + ax; P.off[i * 3 + 1] = T.oy + ay; P.off[i * 3 + 2] = T.gz + az; resolveBone(P, i);
}
function hide(P, i, x, y) { setWorldAxes(P, i, 1, 0, 0, 0, 1, 0, 0, 0, 1); P.scl[i] = 1e-4; P.off[i * 3] = T.ox + x; P.off[i * 3 + 1] = T.oy + y; P.off[i * 3 + 2] = T.gz + .5; resolveBone(P, i); }
// Joint scratch (world tiles, x y z), filled each frame.
const J = { rump: new Float64Array(3), sh: new Float64Array(3), hb: new Float64Array(3), nose: new Float64Array(3), chin: new Float64Array(3), t1: new Float64Array(3), t2: new Float64Array(3), t3: new Float64Array(3), tip: new Float64Array(3) };
const H = new Float64Array(3), F = new Float64Array(3), K = new Float64Array(3), POLE = new Float64Array(3);
let CF = 1, SF = 0, BX = 0, BY = 0, BZ = 0;
function at(out, f, side, up) { out[0] = BX + CF * f - SF * side; out[1] = BY + SF * f + CF * side; out[2] = BZ + up; return out; }
const lay = (P, name, A, B, len) => layAlong(P, BI[name], A[0], A[1], A[2], B[0], B[1], B[2], len);
export function sampleLynx(tr, e, env) {
  const now = env.now, reduce = !!env.reduce, dead = !!env.dead || !!e.dead, C = LYNX_CV, S = C.closeViewScale; // its joints are laid in tiles, the Standard View's size (env.scale carries the pack's size class, which the art already has)
  if (dead && tr.deathAt == null) tr.deathAt = now; if (!dead) tr.deathAt = null; const death = tr.deathAt == null ? 0 : (now - tr.deathAt) / C.deathMs; if (death >= 1) return null;
  const dt = Number.isFinite(tr.at) ? Math.min(.1, Math.max(0, (now - tr.at) / 1000)) : 0; tr.at = now;
  const hideK = clamp01(Number(e.lnxHide) || 0), air = Math.max(0, Number(e.lnxAir) || 0); if (hideK > .9 && air < .5 && !dead) return null; // under the ground: only its ripple (the floor's marks)
  const t = reduce ? 0 : now / 1000, act = e.lnxAct || "prowl", P = tr.pose, gz = Number(env.z) || 0, drill = dead ? 0 : clamp01(Number(e.lnxDrill) || 0);
  let yaw = Number.isFinite(e.lnxFaceA) ? e.lnxFaceA : (e.facingX < 0 ? Math.PI : 0); if (!Number.isFinite(tr.yaw)) tr.yaw = yaw; tr.yaw += Math.atan2(Math.sin(yaw - tr.yaw), Math.cos(yaw - tr.yaw)) * Math.min(1, dt * 14); yaw = tr.yaw;
  CF = Math.cos(yaw); SF = Math.sin(yaw); T.ox = env.x - (Number(e.x) || 0); T.oy = env.y - (Number(e.y) || 0); T.gz = gz; T.rx = -SF; T.ry = CF;
  const crouch = (act === "crouch" || act === "dig" ? C.crouch : act === "quills" ? C.crouch * .4 : 0) + drill * C.drillTuck + (dead ? .6 * clamp01(death * 3) : 0), /* drilling, it tucks down behind its whirl */ gait = reduce ? 0 : (Number(e.lnxGait) || 0) / C.stride, moving = act === "prowl" || act === "dash" || act === "roar";
  BX = Number(e.x) || 0; BY = Number(e.y) || 0; BZ = (air * LYNX_VIEW.lift + (moving ? C.bob * Math.abs(Math.sin(gait)) : 0) - crouch) * S;
  resetPose(P);
  const sc = (v) => v * S; // the pose's tiles at Close View's scale
  // the body's joints
  const headUp = (act === "roar" ? .3 : act === "dig" ? -.4 : act === "breath" || act === "gaze" ? .08 : 0) - drill * .3, rk = act === "rake" || act === "erupt" ? Math.sin(Math.min(1, (Number(e.lnxK) || 0) * 1.2) * Math.PI) : 0;
  at(J.rump, sc(C.rump[0]), 0, sc(C.rump[1])); at(J.sh, sc(C.shoulder[0]), 0, sc(C.shoulder[1]));
  at(J.hb, sc(C.head[0]), 0, sc(C.head[1] + headUp)); at(J.nose, sc(C.nose[0] + rk * .1), 0, sc(C.nose[1] + headUp * 1.2 - (act === "dig" ? .2 : 0)));
  const jaw = act === "breath" ? .25 + .35 * clamp01(Number(e.lnxMouth) || 0) : act === "roar" ? .5 : rk * .3;
  at(J.chin, sc(C.nose[0] - .1), 0, sc(C.nose[1] + headUp - .07 - jaw * .5));
  const sw = reduce ? 0 : Math.sin(t * 2.2) * (moving ? .25 : .12);
  at(J.t1, sc(C.rump[0] - .6), sc(sw * .3), sc(C.rump[1] - .18)); at(J.t2, sc(C.rump[0] - 1.18), sc(sw * .7), sc(C.rump[1] + .02)); at(J.t3, sc(C.rump[0] - 1.45), sc(sw), sc(C.rump[1] + .5)); at(J.tip, sc(C.rump[0] - 1.32), sc(sw * 1.1), sc(C.rump[1] + .95)); // an S that rises to the flourish, its sway lagging the stride
  const bodyOn = hideK < .5; // drilling, its body stays: tucked low behind the whirl that leads from its head (the drill is never a floating cone)
  if (bodyOn) { lay(P, "body", J.rump, J.sh, L.body); lay(P, "neck", J.sh, J.hb, L.neck); lay(P, "head", J.hb, J.nose, L.head); at(H, sc(C.head[0] - .02), 0, sc(C.head[1] + headUp - .1)); lay(P, "jaw", H, J.chin, L.jaw);
    lay(P, "tail1", J.rump, J.t1, L.tail); lay(P, "tail2", J.t1, J.t2, L.tail); lay(P, "tail3", J.t2, J.t3, L.tail); lay(P, "fan", J.t3, J.tip, L.fan);
    // the legs: hips under the trunk, paws on the gait (a trot: diagonal pairs together), the forelegs reaching for a rake, tucked in the air
    for (let k = 0; k < 4; k++) { const [u, l, fore, side] = LEGS[k], ph = gait + ((k === 0 || k === 3) ? 0 : Math.PI), hipF = fore ? C.shoulder[0] - .05 : C.rump[0] + .12, hipW = side * (fore ? C.shoulderW : C.hip);
      at(H, sc(hipF), sc(hipW), sc((fore ? C.shoulder[1] : C.rump[1]) - .15));
      const swing = moving ? Math.sin(ph) * C.stride : 0, lift = moving ? Math.max(0, Math.cos(ph)) * C.lift : 0, reach = fore && side > 0 ? rk * .55 : 0, tuck = air > .3 || drill > .3 ? .35 : 0;
      at(F, sc(hipF + swing + reach + (fore ? tuck : -tuck)), sc(hipW * 1.05), sc(lift + reach * .6 + tuck) - BZ + (air > .3 ? BZ * .6 : 0) + (dead ? sc(.1) : 0));
      POLE[0] = fore ? -CF : CF; POLE[1] = fore ? -SF : SF; POLE[2] = 0; solveTwoBone(H, F, sc(L.upper), sc(L.lower), POLE, K);
      layAlong(P, BI[u], H[0], H[1], H[2], K[0], K[1], K[2], L.upper); layAlong(P, BI[l], K[0], K[1], K[2], F[0], F[1], F[2], L.lower); } }
  else for (const n of NAMES) if (n !== "drill") hide(P, BI[n], BX, BY);
  // the drill: point first along its facing, whirling about its own long axis only
  if (drill > .02 && hideK < .5) { tr.spin = reduce ? 0 : tr.spin + dt * 14; at(H, sc(C.head[0] - .15), 0, sc(C.head[1] - .12 - drill * .3)); at(F, sc(C.head[0] - .15 + L.drill * (.4 + .6 * drill)), 0, sc(C.head[1] - .12 - drill * .3)); /* out of its head and frill, point first */ layAlong(P, BI.drill, H[0], H[1], H[2], F[0], F[1], F[2], L.drill, tr.spin); }
  else hide(P, BI.drill, BX, BY);
  writeSkin(P);
  const Fr = tr.frame, tier = env.tier || "full", pulse = reduce ? 1 : .85 + .15 * Math.sin(t * 9);
  Fr.emitK[0] = dead ? 0 : .15 + clamp01(Number(e.lnxEyes) || 0) * 1.1; Fr.emitK[1] = dead ? 0 : C.glowBase + clamp01(Number(e.lnxGlow) || 0) * 1.1 * pulse; Fr.emitK[2] = .9 * drill * pulse; Fr.emitK[3] = 0; Fr.emitA.fill(1);
  Fr.kind = "lumenLynx"; Fr.tier = tier; Fr.mesh = lynxMesh(tier); Fr.skin = P.skin; Fr.hit = clamp01(Number(e.hitFlash) || 0) * .7;
  Fr.alpha = Math.max(.001, (1 - hideK) * (e.fleeFade != null ? clamp01(e.fleeFade) : 1) * (dead ? 1 - clamp01((death - .7) / .3) : 1));
  Fr.x = env.x; Fr.y = env.y; Fr.z = gz; Fr.yaw = yaw; Fr.scale = 1; Fr.shadow = 1 - Math.min(.7, air / 6); Fr.air = air; Fr.phase = act; Fr.contact = 0; Fr.cloud = false;
  return Fr;
}

// ---------------------------------------------------------------- cards
// Its afterimages (a violet silhouette of glows), its quills on their curving trails, its beams, Starfall's falling meteors and the drill's
// streak. `card(X, Y, z0, z1, hw, kind, alpha, colour, light)`: kind 11 a glow. No allocation.
export const LYNX_CARDS = Object.freeze({ img: 0xa77cf0, imgLit: 0xd8c2ff, quill: 0xefe2ff, quillTrail: 0xa070ff, beam: 0xc8a6ff, hot: 0xffffff, meteor: 0xb48cff, streak: 0xf4f2ff });
const QP = { x: 0, y: 0, z: 0 };
export function drawLynxCloseFx(enemies, card, reduce = false, now = 0) {
  const Cd = LYNX_CARDS, t = reduce ? 0 : now / 1000;
  for (const e of enemies || []) {
    if (e.kind !== "lumenLynx" || e.dead) continue; const Fx = e.lnxFx; if (!Fx) continue;
    for (const I of Fx.images) { if (!I.on || !(I.alpha > .02)) continue; const c = Math.cos(I.face), s = Math.sin(I.face), al = .5 * I.alpha * (reduce ? 1 : .85 + .15 * Math.sin(t * 14));
      for (let k = 0; k < 4; k++) { const f = -.9 + k * .7; card(I.x + .5 + c * f, I.y + .62 + s * f, .35, 1.15 + (k === 3 ? .3 : 0), .45, 11, al, k % 2 ? Cd.img : Cd.imgLit, 0); }
      card(I.x + .5 + c * 1.5, I.y + .62 + s * 1.5, 1.1, 1.6, .28, 11, al, Cd.imgLit, 0); }
    const R = e.lnxRun?.d, tx = Number(R?.cx) || e.x, ty = Number(R?.cy) || e.y;
    for (const u of Fx.quills) { if (!u.on || u.done) continue; for (let i = 0; i < 4; i++) { const tt = Math.max(0, u.t - i * .07); quillAt(u, tx, ty, tt, QP); card(QP.x + .5, QP.y + .62, QP.z * LYNX_VIEW.lift + .3 - .08, QP.z * LYNX_VIEW.lift + .3 + .08, i ? .09 : .14, 11, i ? .6 - i * .12 : 1, i ? Cd.quillTrail : Cd.quill, 0); } }
    if (e.lnxBeam) { const on = clamp01(Number(e.lnxBeamOn) || 0), two = e.lnxBeam === 1, n = two ? 2 : 1, len = two ? LYNX.gaze.length : LYNX.breath.length, w = two ? LYNX.gaze.half : LYNX.breath.half, x0 = Number(e.lnxBeamX) + .5, y0 = Number(e.lnxBeamY) + .62;
      for (let b = 0; b < n; b++) { const a = b ? e.lnxBeamB : e.lnxBeamA, c = Math.cos(a), s = Math.sin(a);
        for (let i = 0; i < 10; i++) { const d = (i + .5) / 10 * len, z = LYNX_VIEW.mouth * (1 - d / len); if (on < .5) { if (i % 2 === 0) card(x0 + c * d, y0 + s * d, z - .03, z + .03, .04, 11, .6, Cd.beam, 0); continue; }
          card(x0 + c * d, y0 + s * d, z - w * .6, z + w * .6, w * .8, 11, .7, Cd.beam, 0); card(x0 + c * d, y0 + s * d, z - w * .25, z + w * .25, w * .3, 11, 1, Cd.hot, 0); } } }
    for (const m of Fx.meteors) { if (!m.on || m.fell) continue; const left = (m.total || 1) - m.t; if (left > .5) continue; const h = left / .5 * 7; card(m.x + .5 + h * .2, m.y + .62, h, h + .7, .22, 11, .95, Cd.meteor, 0); card(m.x + .5 + h * .2, m.y + .62, h + .1, h + .4, .12, 11, 1, Cd.hot, 0); }
    if ((Number(e.lnxDrill) || 0) > .5 || e.lnxAct === "dash" || e.lnxAct === "pounce") for (let i = 0; i < Fx.streak.length; i++) { const q = Fx.streak[i]; if (!q.on) continue; const a = clamp01(1 - q.t / .4) * LYNX_VIEW.streakAlpha; card(q.x + .5, q.y + .62, .3, .9, .3 * a + .05, 11, a, Cd.streak, 0); }
    if (e.lnxAct === "rise" || e.lnxAct === "sky" || e.lnxAct === "land") { const z = (Number(e.lnxAir) || 0) * LYNX_VIEW.lift; if (z > .5) { card(e.x + .5, e.y + .62, z, z + 1.6, .5, 11, .9, Cd.meteor, 0); card(e.x + .5, e.y + .62, z + .2, z + 1.2, .25, 11, 1, Cd.hot, 0); } }
  }
}
