// The Land Crab in Close View (Tim, 2026-12-10): the same crab as its standard-view art (land-crab-render.ts) as a solid skinned body on
// the shared beast rig (close-view-beast-rig.ts): a wide, low orange shell with a serrated rim and a pale belly, a garden of moss, lichen and
// small mushrooms on its back, eyes on two stalks, two great claws (arm, forearm, palm and a moving finger each) and four jointed knife legs a
// side, their points planted where the game's own feet stand (land-crab.ts crabFootAt: what is seen is what hurts). Captain Mushroom rides on
// its own root bones (it flies off on its sorties: e.crabFx.fish), a blue flying fish with wing fins and a red spotted cap. Its Mushroom Guys
// have a small body of their own in the minion allowance. It follows the pose contract (e.crabPose, crabSide, crabClaw, crabOpen, crabSlam,
// crabWalk, crabHeading); nothing here reads attack timing or changes the game. The jet, the spout, the spore clouds and the eruptions stand
// up as cards (drawCrabCloseFx). No per-frame closures or allocation: scratch at module scope.
import { CRAB_ART } from "./land-crab-render.ts";
import { CRAB, crabFootAt, crabHeading } from "./land-crab.ts";
import { defineSkeleton, createPose, resetPose, setEuler, resolveBone, aimWorld, writeSkin, solveTwoBone, meshBuilder, clamp01, smooth, kick, TIER_DETAIL } from "./close-view-beast-rig.ts";

const hex = (s) => parseInt(s.slice(1), 16);
const A = CRAB_ART;
const C = Object.freeze({ shell: hex(A.shell), light: hex(A.shellLight), dark: hex(A.shellDark), belly: hex(A.belly), leg: hex(A.leg), legDark: hex(A.legDark), knife: hex(A.knife), claw: hex(A.claw), clawTip: hex(A.clawTip), eye: hex(A.eye), stalk: hex(A.stalk),
  moss: hex(A.moss), mossLight: hex(A.mossLight), mossDark: hex(A.mossDark), lichen: hex(A.lichen), lichenGrey: hex(A.lichenGrey), shroomCap: hex(A.shroomCap), shroomStem: hex(A.shroomStem),
  fish: hex(A.fish), fishLight: hex(A.fishLight), fishDark: hex(A.fishDark), fin: hex(A.fin), cap: hex(A.cap), capSpot: hex(A.capSpot), capRim: hex(A.capRim),
  badge: hex(A.badge), guyCap: hex(A.guyCap), guyCapLight: hex(A.guyCapLight), guySpot: hex(A.guySpot), guyStem: hex(A.guyStem), guyFoot: hex(A.guyFoot), white: 0xfff6dc });
const E_EYE = 1;
// Its shape in its own units (× the game's scale): the shell `shell` [forward, side, up] radii at `shellZ`; hips `hipSide` out at `hipZ`;
// legs `upper` + `lower` long; the claws' shoulders at `shoulder`, arm `arm`, forearm `fore`, palm `palm` radii, finger `finger` long; eye
// stalks `stalk` tall; the fish `fish` long at `fishScale` of its scale, riding `ride` above the shell's top.
export const CRAB_RIG = Object.freeze({
  closeViewScale: 1,
  shell: Object.freeze([.37, .5, .21]), shellZ: .42, hipSide: .36, hipZ: .38, upper: .44, lower: .52,
  shoulder: Object.freeze([.27, .2, .38]), arm: .2, fore: .2, palm: Object.freeze([.2, .12, .1]), finger: .19, stalk: .16,
  fish: .5, fishScale: .9, turn: 5, deathMs: 1600, hitMs: 260,
});
const R = CRAB_RIG, FEET = CRAB.body.feet;
const LEGS = []; for (const [s, k] of [["L", -1], ["R", 1]]) for (let i = 0; i < FEET; i++) LEGS.push({ s, k, i, top: `leg${s}${i}`, low: `shin${s}${i}`, along: (i - (FEET - 1) / 2) * CRAB.body.pitch * 1.6 * .62 });
const BONES = (() => { const out = [], W = {}, add = (n, p, w) => { W[n] = w; const q = p ? W[p] : [0, 0, 0]; out.push({ name: n, parent: p, at: [w[0] - q[0], w[1] - q[1], w[2] - q[2]] }); };
  add("body", null, [0, 0, R.shellZ]);
  for (const L of LEGS) { const hip = [L.along, L.k * R.hipSide, R.hipZ]; add(L.top, "body", hip); add(L.low, L.top, [hip[0], hip[1] + L.k * R.upper, hip[2]]); }
  for (const [s, k] of [["L", -1], ["R", 1]]) { const sh = [R.shoulder[0], k * R.shoulder[1], R.shoulder[2]];
    add("arm" + s, "body", sh); add("fore" + s, "arm" + s, [sh[0] + R.arm, sh[1], sh[2]]); add("claw" + s, "fore" + s, [sh[0] + R.arm + R.fore, sh[1], sh[2]]); add("pinch" + s, "claw" + s, [sh[0] + R.arm + R.fore + R.palm[0] * .9, sh[1] + k * R.palm[1] * .45, sh[2]]);
    add("eye" + s, "body", [R.shell[0] * .78, k * .08, R.shellZ + R.shell[2] * .6]); }
  add("fish", null, [0, 0, 1]); add("fishTail", "fish", [-R.fish * .45, 0, 1]); add("finL", "fish", [0, -.05, 1.02]); add("finR", "fish", [0, .05, 1.02]);
  return out; })();
export const CRAB_SKELETON = defineSkeleton(BONES);
const B = CRAB_SKELETON.index;
const LEG_TOP = Int16Array.from(LEGS.map((L) => B[L.top])), LEG_LOW = Int16Array.from(LEGS.map((L) => B[L.low]));
const MESHES = new Map();

// The garden on its back (shell-relative [forward, side] on the dome, size, kind 0 moss, 1 lichen, 2 mushroom): the standard view's.
const GARDEN = Object.freeze([[-.3, -.2, .26, 0], [.15, .25, .22, 0], [.25, -.28, .18, 0], [-.05, .02, .3, 0], [-.42, .2, .14, 1], [.36, .05, .1, 1], [-.12, -.36, .09, 1], [.1, -.1, .07, 2], [-.24, .1, .06, 2], [.3, .3, .055, 2], [-.36, -.04, .05, 2], [.02, .34, .06, 2]]);
function domeZ(f, r) { const S = R.shell, q = 1 - (f / S[0]) ** 2 - (r / S[1]) ** 2; return S[2] * Math.sqrt(Math.max(0, q)); }
function buildMesh(tier) {
  const M = meshBuilder(CRAB_SKELETON, TIER_DETAIL[tier]), low = tier === "low", full = tier === "full", S = R.shell;
  // the shell (Tim's review: one solid, well-built body): a thick dark rim all round, the domed carapace rising from it in lighter
  // layers, the pale belly beneath
  M.bone("body").color(C.dark).ellipsoid({ at: [0, 0, -.01], radius: [S[0] * 1.04, S[1] * 1.04, S[2] * .34], rings: low ? 3 : full ? 6 : 4, seg: low ? 10 : full ? 24 : 16 });
  M.color(C.shell).ellipsoid({ at: [0, 0, .005], radius: [S[0], S[1], S[2]], rings: low ? 4 : full ? 10 : 7, seg: low ? 10 : full ? 24 : 16 });
  M.color(C.belly).ellipsoid({ at: [.02, 0, -.06], radius: [S[0] * .92, S[1] * .9, S[2] * .5], rings: low ? 2 : 4, seg: low ? 8 : 14 });
  if (!low) M.color(C.light).ellipsoid({ at: [-.03, -.05, S[2] * .42], radius: [S[0] * .7, S[1] * .62, S[2] * .62], rings: full ? 5 : 3, seg: full ? 16 : 10 });
  const teeth = low ? 6 : full ? 14 : 10; for (let i = 0; i < teeth; i++) { const a = (i / teeth) * Math.PI * 2, f = Math.cos(a) * S[0] * 1.02, r = Math.sin(a) * S[1] * 1.02;
    M.color(C.dark).lathe({ at: [f, r, -.01], F: [Math.cos(a), Math.sin(a), 0], rings: [[0, .045], [.07, .002]], seg: 4, caps: false }); }
  // the mouth parts under the front rim
  M.color(C.dark).ellipsoid({ at: [S[0] * .9, 0, -.04], radius: [.05, .1, .04], rings: 2, seg: low ? 5 : 8 });
  // the garden: moss cushions, lichen rosettes and small mushrooms on the dome
  for (const [u, v, sz, kind] of low ? GARDEN.filter((_, i) => i % 3 === 0) : full ? GARDEN : GARDEN.filter((_, i) => i % 2 === 0)) {
    const f = u * S[0] * 1.4, r = v * S[1] * 1.4, z = domeZ(f, r), s = sz * .55;
    if (kind === 0) { M.color(C.mossDark).ellipsoid({ at: [f, r, z - .01], radius: [s * 1.1, s, s * .35], rings: 2, seg: low ? 5 : 8 }); if (!low) M.color(C.mossLight).ellipsoid({ at: [f - s * .2, r, z + s * .15], radius: [s * .55, s * .5, s * .2], rings: 2, seg: 6 }); continue; }
    if (kind === 1) { M.color(C.lichen).ellipsoid({ at: [f, r, z], radius: [s, s, s * .15], rings: 2, seg: low ? 5 : 7 }); continue; }
    M.color(C.shroomStem).lathe({ at: [f, r, z - .01], F: [0, 0, 1], U: [1, 0, 0], rings: [[0, s * .22], [s * 1.1, s * .18]], seg: 5, caps: false });
    M.color(C.shroomCap).ellipsoid({ at: [f, r, z + s * 1.15], radius: [s * .7, s * .7, s * .4], rings: 2, seg: low ? 5 : 7 }); }
  // eye stalks and their black eyes
  for (const s of ["L", "R"]) { M.bone("eye" + s).color(C.stalk).lathe({ at: [0, 0, 0], F: [0, 0, 1], U: [1, 0, 0], rings: [[0, .028], [R.stalk, .02]], seg: low ? 4 : 6, caps: false });
    M.color(C.eye, E_EYE).ellipsoid({ at: [0, 0, R.stalk + .02], radius: [.035, .035, .035], rings: 2, seg: low ? 5 : 7 }); }
  // the legs: an upper segment out to the knee, a shin tapering to a knife point (both bound along the side, aimed by the solver)
  // jointed: a hip socket under the rim, the thigh out to a knee knob, the shin with its ankle knob, and the knife point past it
  for (const L of LEGS) { const k = L.k, seg = low ? 4 : full ? 7 : 5;
    if (!low) M.bone(L.top).color(C.legDark).ellipsoid({ at: [0, 0, 0], radius: [.055, .055, .05], rings: 2, seg: 6 });
    M.bone(L.top).color(C.leg).lathe({ at: [0, 0, 0], F: [0, k, 0], rings: [[0, .055], [R.upper * .45, .062], [R.upper, .046]], seg, caps: false });
    M.color(C.legDark).ellipsoid({ at: [0, k * R.upper, 0], radius: [.05, .05, .05], rings: 2, seg: low ? 4 : 6 });
    M.bone(L.low).color(C.leg).lathe({ at: [0, 0, 0], F: [0, k, 0], rings: [[0, .045], [R.lower * .3, .048], [R.lower * .55, .034]], seg, caps: false });
    if (!low) M.color(C.legDark).ellipsoid({ at: [0, k * R.lower * .55, 0], radius: [.036, .036, .036], rings: 2, seg: 5 });
    M.color(C.knife).lathe({ at: [0, k * R.lower * .55, 0], F: [0, k, 0], rings: [[0, .032], [R.lower * .45, .002]], seg: low ? 3 : 5, caps: false }); }
  // the claws: an arm and forearm, a big palm with a fixed finger, and the moving finger on its own bone
  for (const [s, k] of [["L", -1], ["R", 1]]) { const seg = low ? 5 : full ? 9 : 7;
    M.bone("arm" + s).color(C.dark).lathe({ at: [0, 0, 0], F: [1, 0, 0], rings: [[0, .058], [R.arm * .5, .068], [R.arm, .06]], seg, caps: false });
    M.bone("fore" + s).color(C.dark).ellipsoid({ at: [0, 0, 0], radius: [.065, .065, .065], rings: 2, seg: low ? 5 : 7 });
    M.color(C.claw).lathe({ at: [0, 0, 0], F: [1, 0, 0], rings: [[0, .06], [R.fore * .5, .078], [R.fore, .07]], seg, caps: false });
    if (!low) M.bone("claw" + s).color(C.dark).ellipsoid({ at: [0, 0, 0], radius: [.06, .07, .06], rings: 2, seg: 7 });
    M.bone("claw" + s).color(C.claw).ellipsoid({ at: [R.palm[0] * .5, 0, 0], radius: R.palm, rings: low ? 3 : 5, seg: low ? 6 : 11 });
    if (!low) M.color(C.light).ellipsoid({ at: [R.palm[0] * .4, 0, R.palm[2] * .6], radius: [R.palm[0] * .5, R.palm[1] * .45, R.palm[2] * .35], rings: 2, seg: 6 });
    M.color(C.claw).lathe({ at: [R.palm[0] * .9, -k * R.palm[1] * .4, 0], F: [1, -k * .15, 0], rings: [[0, .055], [R.finger * .45, .045], [R.finger * .75, .032], [R.finger, .004]], seg: low ? 4 : 6, caps: false });
    if (full) for (let i = 1; i <= 3; i++) M.color(C.white).ellipsoid({ at: [R.palm[0] * .9 + R.finger * i * .2, -k * (R.palm[1] * .4 - .028 + R.finger * i * .03), 0], radius: [.012, .012, .012], rings: 2, seg: 4 });
    M.color(C.clawTip).ellipsoid({ at: [R.palm[0] * .9 + R.finger * .95, -k * (R.palm[1] * .4 + R.finger * .14), 0], radius: [.02, .02, .02], rings: 2, seg: 4 });
    M.bone("pinch" + s).color(C.claw).lathe({ at: [0, 0, 0], F: [1, k * .12, 0], rings: [[0, .05], [R.finger * .45, .042], [R.finger * .75, .03], [R.finger, .004]], seg: low ? 4 : 6, caps: false });
    M.color(C.clawTip).ellipsoid({ at: [R.finger * .93, k * R.finger * .11, 0], radius: [.02, .02, .02], rings: 2, seg: 4 }); }
  // Captain Mushroom: a blue fish, its pale belly, black eyes, wing fins, a forked tail, and the red cap with pale spots
  const fl = R.fish;
  M.bone("fish").color(C.fish).ellipsoid({ at: [0, 0, 0], radius: [fl * .5, fl * .17, fl * .2], rings: low ? 3 : 5, seg: low ? 7 : 11 });
  if (!low) M.color(C.fishLight).ellipsoid({ at: [.01, 0, -fl * .07], radius: [fl * .38, fl * .12, fl * .1], rings: 2, seg: 8 });
  for (const k of [-1, 1]) M.color(C.eye).ellipsoid({ at: [fl * .3, k * fl * .12, fl * .04], radius: [.02, .02, .02], rings: 2, seg: 4 });
  // the cap worn as a captain's hat: a pale brim with a dark peak at the front and a gold badge
  M.color(C.shroomStem).ellipsoid({ at: [fl * .14, 0, fl * .16], radius: [fl * .32, fl * .3, fl * .06], rings: 2, seg: low ? 6 : 10 });
  if (!low) { M.color(C.eye).ellipsoid({ at: [fl * .36, 0, fl * .15], radius: [fl * .1, fl * .2, fl * .03], rings: 2, seg: 6 }); M.color(C.badge).ellipsoid({ at: [fl * .38, 0, fl * .28], radius: [.02, .03, .03], rings: 2, seg: 5 }); }
  M.color(C.cap).ellipsoid({ at: [fl * .14, 0, fl * .2], radius: [fl * .28, fl * .28, fl * .2], rings: low ? 2 : 4, seg: low ? 6 : 10 });
  if (!low) for (const [u, v] of [[.05, -.12], [.22, .08], [.12, .16], [.0, .02]]) M.color(C.capSpot).ellipsoid({ at: [fl * (.14 + u), fl * v, fl * .36], radius: [.025, .025, .012], rings: 2, seg: 5 });
  // a sheet's grid is in bind-world units (unlike the other primitives), so its points are moved onto their bone
  const onBone = (n, g) => { const i = CRAB_SKELETON.index[n] * 3, W = CRAB_SKELETON.bindWorld; return g.map((row) => row.map((q) => [q[0] + W[i], q[1] + W[i + 1], q[2] + W[i + 2]])); };
  M.bone("fishTail").color(C.fishDark).sheet({ grid: onBone("fishTail", [[[0, 0, 0], [0, 0, 0]], [[-fl * .25, 0, fl * .14], [-fl * .25, 0, -fl * .14]]]), rowBones: [["fishTail"], ["fishTail"]] });
  for (const [s, k] of [["L", -1], ["R", 1]]) M.bone("fin" + s).color(C.fin).sheet({ grid: onBone("fin" + s, [[[fl * .12, 0, 0], [-fl * .15, 0, 0]], [[fl * .02, k * fl * .55, fl * .05], [-fl * .3, k * fl * .45, fl * .02]]]), rowBones: [["fin" + s], ["fin" + s]] });
  return M.done();
}
export function crabMesh(tier = "full") { let m = MESHES.get(tier); if (!m) { m = buildMesh(tier); MESHES.set(tier, m); } return m; }
export function createCrabTrack() {
  return { pose: createPose(CRAB_SKELETON), at: NaN, yaw: NaN, deathAt: null, hitAt: -Infinity, hp: NaN, open: 0, claw: 0, slam: 0, fyaw: NaN,
    frame: { kind: "landCrab", tier: "full", mesh: null, skin: null, boneCount: CRAB_SKELETON.count, alpha: 1, hit: 0, emitK: new Float32Array(4), emitA: new Float32Array(4),
      x: 0, y: 0, z: 0, yaw: 0, scale: 1, shadow: 1, air: 0, phase: "", contact: 0, cloud: false } };
}
// How far each claw reaches (its own units) and how high it is raised, for a pose (the standard view's reading, land-crab-render.ts).
function clawPose(e, side) {
  const p = e.crabPose, mine = side === (e.crabSide || 1);
  if (p === "pincerWind") return mine ? [-.05, .8] : [0, .2];
  if (p === "pincer") return mine ? [.35, .05] : [0, .25];
  if (p === "grabWind") return mine ? [-.08, .9] : [0, .2];
  if (p === "grabReach") return mine ? [.55, .25] : [0, .2];
  if (p === "grabHold" || p === "grabToss") return mine ? [.3, 1] : [0, .25];
  if (p === "grab2Wind") return [.05, .9];
  if (p === "grab2Hold") return [.2, 1];
  if (p === "grab2Slam") return [.2, 1 - 1.6 * (Number(e.crabSlam) || 0)];
  if (p === "grappleWind" || p === "grapple") return [.12, .8];
  if (p === "pull") return [.15, .5];
  if (p === "railWind") return [-.1, .95];
  if (p === "railShoot" || p === "rail") return [-.2, .3];
  const used = !!e.crabSlamBoth || mine;
  if (p === "slamWind") return used ? [.1, 1.2] : [0, .25];
  if (p === "slam") return used ? [.4, -.5] : [0, .25];
  return [0, clamp01(Number(e.crabClaw) || 0) * .5];
}
const H = new Float64Array(3), T = new Float64Array(3), J = new Float64Array(3), POLE = new Float64Array(3), FT = { x: 0, y: 0 };
export function sampleCrab(tr, e, env) {
  if (e.kind === "mushroomGuy") return sampleGuy(tr, e, env);
  const now = env.now, reduce = !!env.reduce, S = Math.max(.25, Math.min(4, Number(env.scale) || 1)), dead = !!env.dead;
  const dt = Number.isFinite(tr.at) ? Math.min(.1, Math.max(0, (now - tr.at) / 1000)) : 0; tr.at = now;
  if (dead && tr.deathAt == null) tr.deathAt = now; if (!dead) tr.deathAt = null; const death = tr.deathAt == null ? 0 : (now - tr.deathAt) / R.deathMs; if (death >= 1) return null;
  const h = crabHeading(e), aim = Math.atan2(h.y, h.x); if (!Number.isFinite(tr.yaw)) tr.yaw = aim; if (!dead) tr.yaw += Math.atan2(Math.sin(aim - tr.yaw), Math.cos(aim - tr.yaw)) * Math.min(1, reduce ? 1 : dt * R.turn);
  const yaw = tr.yaw, cf = Math.cos(yaw), sf = Math.sin(yaw), t = reduce ? 0 : now / 1000, ox = env.x - (Number(e.x) || 0), oy = env.y - (Number(e.y) || 0);
  if (!dead && Number.isFinite(tr.hp) && e.hp < tr.hp) tr.hitAt = now; tr.hp = e.hp;
  const hitK = (now - tr.hitAt) < R.hitMs ? kick((now - tr.hitAt) / 1000, 16, 10) : 0, spout = e.crabPose === "spoutWind" || e.crabPose === "spout" ? 1 : 0, sink = dead ? .7 * smooth(death * 2) : 0;
  const openTo = clamp01(Number(e.crabOpen) || 0); tr.open = reduce || !(dt > 0) ? openTo : tr.open + (openTo - tr.open) * Math.min(1, dt * 14);
  const P = tr.pose; resetPose(P);
  // the body: its heading, a little rear when it spouts, a jolt when struck; dying, it settles flat
  setEuler(P, B.body, yaw, -spout * .18 + .08 * hitK, 0); P.scl[B.body] = S;
  const bz = env.z + (R.shellZ * (1 - sink * .55) + spout * .04 + (reduce ? 0 : .01 * Math.sin(t * 1.6))) * S;
  resolveBone(P, B.body, env.x - 0, env.y - 0, bz - R.shellZ);
  // the legs: each knife point planted where the game's foot stands (crabFootAt), its knee up and out
  const walk = Number(e.crabWalk) || 0;
  for (let n = 0; n < LEGS.length; n++) { const L = LEGS[n], top = LEG_TOP[n], low = LEG_LOW[n]; resolveBone(P, top); H[0] = P.wp[top * 3]; H[1] = P.wp[top * 3 + 1]; H[2] = P.wp[top * 3 + 2];
    crabFootAt(e, L.k, L.i, FT); T[0] = FT.x + ox; T[1] = FT.y + oy; const lift = reduce ? 0 : Math.max(0, Math.sin(walk * 7 + L.i * 1.7 + (L.k > 0 ? Math.PI : 0))) * .08 * ((e.crabFx?.moving || 0) > CRAB.feet.minStep ? 1 : 0); T[2] = env.z + lift * S;
    if (dead) { T[0] = H[0] + (T[0] - H[0]) * .45; T[1] = H[1] + (T[1] - H[1]) * .45; T[2] = H[2] - .05 * S; }
    POLE[0] = -sf * L.k; POLE[1] = cf * L.k; POLE[2] = 1.4; solveTwoBone(H, T, R.upper * S, R.lower * S, POLE, J);
    aimWorld(P, top, L.k > 0 ? 1 : -2, J[0] - H[0], J[1] - H[1], J[2] - H[2], cf, sf, 0); resolveBone(P, top);
    aimWorld(P, low, L.k > 0 ? 1 : -2, T[0] - J[0], T[1] - J[1], T[2] - J[2], cf, sf, 0); resolveBone(P, low); }
  // the claws: reach and raise by pose; the moving finger opens
  for (const [s, k] of [["L", -1], ["R", 1]]) { const [ext, raise] = clawPose(e, k), arm = B["arm" + s], fore = B["fore" + s], claw = B["claw" + s], pinch = B["pinch" + s];
    setEuler(P, arm, k * (.35 - ext * .5), -(.5 + raise * .6) + ext * .4 + (dead ? .5 : 0), 0); resolveBone(P, arm);
    setEuler(P, fore, -k * (.55 - ext * .9), .6 + raise * .3 - ext * .9, 0); resolveBone(P, fore);
    const gone = (e.crabPose === "railShoot" || e.crabPose === "rail") && (e.crabFx?.rail?.two || k === (e.crabSide || 1)); // shot out on the rail: the claw is out on the ground
    setEuler(P, claw, -k * .15, -.1 - raise * .2, k * .2); if (gone) P.scl[claw] = 1e-3; resolveBone(P, claw);
    setEuler(P, pinch, k * (.08 + tr.open * .65), 0, 0); resolveBone(P, pinch); }
  for (const s of ["L", "R"]) { const i = B["eye" + s]; setEuler(P, i, 0, (dead ? 1.2 * smooth(death * 2) : reduce ? 0 : .08 * Math.sin(t * 2.2 + (s === "L" ? 0 : 1))), (s === "L" ? -.2 : .2)); resolveBone(P, i); }
  // Captain Mushroom: where the game keeps it (on the back, or aloft); fleeing, gone with the frame's alpha
  const f = e.crabFx?.fish, fishOn = !!f && f.mode !== "gone", FS = S * R.fishScale;
  let fx = env.x, fy = env.y, fz = bz + (R.shell[2] + .1) * S, fyaw = yaw, fa = 1;
  if (fishOn) { fx = f.x + ox; fy = f.y + oy; fyaw = Math.atan2(f.ay, f.ax); if (f.mode !== "ride") fz = env.z + f.z * S * .7 + .2 * S; if (f.mode === "flee") fa = clamp01(1 - f.t / CRAB.fish.flee); }
  if (!Number.isFinite(tr.fyaw)) tr.fyaw = fyaw; tr.fyaw += Math.atan2(Math.sin(fyaw - tr.fyaw), Math.cos(fyaw - tr.fyaw)) * Math.min(1, reduce ? 1 : dt * 8);
  const flying = fishOn && f.mode !== "ride", flap = reduce ? .3 : flying ? Math.sin(t * 16) : .15;
  setEuler(P, B.fish, tr.fyaw, flying ? -.1 : 0, 0); P.scl[B.fish] = fishOn && fa > .02 ? FS : 1e-3; resolveBone(P, B.fish, fx, fy, fz - 1);
  setEuler(P, B.fishTail, reduce ? 0 : .35 * Math.sin(t * (flying ? 14 : 3)), 0, 0); resolveBone(P, B.fishTail);
  setEuler(P, B.finL, 0, 0, .2 + flap * .7); resolveBone(P, B.finL); setEuler(P, B.finR, 0, 0, -.2 - flap * .7); resolveBone(P, B.finR);
  writeSkin(P);
  const F = tr.frame; F.emitK[0] = dead ? 0 : .35; F.emitK[1] = 0; F.emitK[2] = 0; F.emitK[3] = 0; F.emitA.fill(1);
  F.tier = env.tier || "full"; F.mesh = crabMesh(F.tier); F.skin = P.skin; F.alpha = (e.fleeFade != null ? clamp01(e.fleeFade) : 1) * (dead ? 1 - clamp01((death - .7) / .3) : 1); F.hit = clamp01(Number(e.hitFlash) || 0) * .8;
  F.x = env.x; F.y = env.y; F.z = env.z; F.yaw = yaw; F.scale = S; F.air = 0; F.shadow = 1; F.phase = e.crabPose || ((e.crabFx?.moving || 0) > CRAB.feet.minStep ? "walk" : "rest"); F.contact = 0; F.cloud = false;
  return F;
}

// ------------------------------------------------------------------------------------------------ a Mushroom Guy (the minion allowance)
// Four bones: its stalk body (the root), its cap (it ducks to butt), two stubby feet.
export const GUY_SKELETON = defineSkeleton([
  { name: "stalk", parent: null, at: [0, 0, .22] }, { name: "cap", parent: "stalk", at: [0, 0, .2] },
  { name: "footL", parent: "stalk", at: [0, -.08, -.18] }, { name: "footR", parent: "stalk", at: [0, .08, -.18] },
]);
const G = GUY_SKELETON.index;
function buildGuy(tier) {
  const M = meshBuilder(GUY_SKELETON, TIER_DETAIL[tier]), low = tier === "low";
  M.bone("stalk").color(C.guyStem).ellipsoid({ at: [0, 0, 0], radius: [.12, .12, .17], rings: low ? 3 : 4, seg: low ? 6 : 9 });
  for (const k of [-1, 1]) M.color(C.eye).ellipsoid({ at: [.11, k * .045, .03], radius: [.015, .015, .02], rings: 2, seg: 4 });
  M.bone("cap").color(C.guyCap).ellipsoid({ at: [0, 0, .04], radius: [.22, .22, .13], rings: low ? 3 : 4, seg: low ? 7 : 10 });
  if (!low) for (const [u, v] of [[.1, -.08], [-.06, .1], [.02, 0], [-.1, -.1]]) M.color(C.guySpot).ellipsoid({ at: [u, v, .15], radius: [.03, .03, .012], rings: 2, seg: 4 });
  for (const s of ["L", "R"]) M.bone("foot" + s).color(C.guyFoot).ellipsoid({ at: [.03, 0, 0], radius: [.07, .05, .035], rings: 2, seg: low ? 4 : 6 });
  return M.done();
}
export function guyMesh(tier = "full") { const k = `guy:${tier}`; let m = MESHES.get(k); if (!m) { m = buildGuy(tier); MESHES.set(k, m); } return m; }
export function createGuyTrack() {
  return { pose: createPose(GUY_SKELETON), at: NaN, yaw: NaN, deathAt: null, px: NaN, py: NaN, step: 0,
    frame: { kind: "mushroomGuy", tier: "full", mesh: null, skin: null, boneCount: GUY_SKELETON.count, alpha: 1, hit: 0, emitK: new Float32Array(4), emitA: new Float32Array(4),
      x: 0, y: 0, z: 0, yaw: 0, scale: 1, shadow: 1, air: 0, phase: "", contact: 0, cloud: false } };
}
function sampleGuy(tr, e, env) {
  const now = env.now, reduce = !!env.reduce, S = Math.max(.25, Math.min(4, Number(env.scale) || 1)), dead = !!env.dead;
  const dt = Number.isFinite(tr.at) ? Math.min(.1, Math.max(0, (now - tr.at) / 1000)) : 0; tr.at = now;
  if (dead && tr.deathAt == null) tr.deathAt = now; if (!dead) tr.deathAt = null; const death = tr.deathAt == null ? 0 : (now - tr.deathAt) / 600; if (death >= 1) return null;
  const dx = env.x - tr.px, dy = env.y - tr.py, moved = Number.isFinite(dx) ? Math.hypot(dx, dy) : 0; tr.px = env.x; tr.py = env.y; tr.step += moved * 14;
  let aim = Number.isFinite(tr.yaw) ? tr.yaw : 0; if (moved > .002) aim = Math.atan2(dy, dx); else if (env.target) aim = Math.atan2(env.target.y - env.y, env.target.x - env.x);
  if (!Number.isFinite(tr.yaw)) tr.yaw = aim; tr.yaw += Math.atan2(Math.sin(aim - tr.yaw), Math.cos(aim - tr.yaw)) * Math.min(1, reduce ? 1 : dt * 9);
  const ph = e.pack?.attack ? e.pack.phase : null, duck = ph === "windup" ? .35 : ph ? -.25 : 0, P = tr.pose, bob = reduce ? 0 : Math.abs(Math.sin(tr.step)) * .03;
  resetPose(P); setEuler(P, G.stalk, tr.yaw, duck * .5 + (dead ? 1.2 * smooth(death * 2) : 0), 0); P.scl[G.stalk] = S * (dead ? 1 - .5 * death : 1);
  resolveBone(P, G.stalk, env.x, env.y, env.z + bob * S);
  setEuler(P, G.cap, 0, duck, 0); resolveBone(P, G.cap);
  setEuler(P, G.footL, 0, reduce ? 0 : .5 * Math.sin(tr.step), 0); resolveBone(P, G.footL); setEuler(P, G.footR, 0, reduce ? 0 : -.5 * Math.sin(tr.step), 0); resolveBone(P, G.footR);
  writeSkin(P);
  const F = tr.frame; F.emitK.fill(0); F.emitA.fill(1); F.tier = env.tier || "full"; F.mesh = guyMesh(F.tier); F.skin = P.skin; F.alpha = dead ? 1 - death : 1; F.hit = clamp01(Number(e.hitFlash) || 0) * .8;
  F.x = env.x; F.y = env.y; F.z = env.z; F.yaw = tr.yaw; F.scale = S; F.air = 0; F.shadow = 1; F.phase = ph ? "butt" : moved > .002 ? "walk" : "rest"; F.contact = 0; F.cloud = false;
  return F;
}

// ------------------------------------------------------------------------------------------------ cards
// The jet of water along its lane, the spout column, spore clouds and the bursts of the eruptions stand up from the floor (their marks are
// on the floor: drawCrabGround's capture). Bounded by the crab's own pools.
export const CRAB_CARDS = Object.freeze({ water: hex(A.water), waterLight: hex(A.waterLight), spore: 0xd6c878, sporeDeep: 0x96aa50, earth: hex(A.earth), spark: hex(A.spark), jetZ: .55, column: 1.8, cloud: .9 });
export function drawCrabCloseFx(enemies, card, reduce = false, now = 0) {
  const Cd = CRAB_CARDS, t = reduce ? 0 : now / 1000;
  for (const e of enemies || []) {
    if (e.kind !== "landCrab" || e.dead) continue; const F = e.crabFx; if (!F) continue;
    const sp = e.pack?.attack === "crabSpout" && e.pack.phase === "active" && e.pack.data?.left > 0 ? e.pack.data : null;
    if (sp) for (let i = 0; i < 8; i++) { const u = (i + (reduce ? .5 : (t * 4) % 1)) / 8, d = u * sp.len; card(e.x + .5 + sp.aim.x * d, e.y + .62 + sp.aim.y * d, Cd.jetZ - .18, Cd.jetZ + .18, .3, 11, .8, i % 2 ? Cd.water : Cd.waterLight, 0); }
    const Co = F.column; if (Co.on) { const k = Co.t / (Co.life || 1), hgt = Cd.column * Math.sin(Math.PI * Math.min(1, k * 1.4)); card(Co.x + .5, Co.y + .62, 0, hgt, Co.r * .5, 11, .85 * (1 - k * .5), Cd.water, 0); card(Co.x + .5, Co.y + .62, hgt * .7, hgt + .15, Co.r * .45, 11, .9, Cd.waterLight, 0); }
    for (const c of F.clouds) { if (!c.on) continue; const k = c.t / (c.life || 1), al = Math.max(0, Math.min(1, (1 - k) * 3)) * .55;
      for (let i = 0; i < 3; i++) { const a = i * 2.1 + t * .3; card(c.x + .5 + Math.cos(a) * c.r * .35, c.y + .62 + Math.sin(a) * c.r * .25, .05, Cd.cloud * (.7 + .3 * i / 2), c.r * .55, 0, al, i % 2 ? Cd.spore : Cd.sporeDeep, 0); } }
    // the Pincer Rail's live cable (sparks standing along it), its bolts, and the Ground Slam's shockwaves (earth thrown up round the front)
    const Rl = F.rail; if (Rl?.on && Rl.live) for (const [x0, y0, x1, y1] of [[Rl.ax, Rl.ay, Rl.sx, Rl.sy], [Rl.sx, Rl.sy, Rl.bx, Rl.by]]) { const L = Math.hypot(x1 - x0, y1 - y0), n = Math.min(10, Math.ceil(L / .7));
      for (let i = 0; i <= n && L > .1; i++) { const u = i / n, j = reduce ? 0 : Math.sin(i * 2.3 + t * 30) * .05; card(x0 + (x1 - x0) * u + .5, y0 + (y1 - y0) * u + .62, .02, .16 + Math.abs(j) * 2, .07, 11, .85, i % 2 ? Cd.spark : Cd.water, 0); } }
    for (const b of F.bolts || []) { if (!b.on) continue; const k = b.t / (b.life || 1); for (let i = 1; i <= 4; i++) { const d = b.len * i / 4.5, j = Math.sin(b.a * 7 + i * 2.1) * .15; card(b.x + .5 + Math.cos(b.a) * d - Math.sin(b.a) * j, b.y + .62 + Math.sin(b.a) * d + Math.cos(b.a) * j, .1, .5, .07, 11, 1 - k, Cd.spark, 0); } }
    for (const q of F.slams || []) { if (!q.on || !q.down) continue; const k = q.front / CRAB.slam.wave.r; for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; card(q.x + .5 + Math.cos(a) * q.front, q.y + .62 + Math.sin(a) * q.front, 0, .3 * (1 - k) + .05, .22, 0, 1 - k, Cd.earth, 0); } }
    for (const q of F.bursts) { if (!q.on || (q.kind !== 4 && q.kind !== 1 && q.kind !== 2)) continue; const k = q.t / (q.total || 1); card(q.x + .5, q.y + .62, 0, .4 + .6 * Math.sin(Math.PI * k), q.r * .5, q.kind === 4 ? 0 : 11, 1 - k, q.kind === 4 ? Cd.earth : q.kind === 1 ? Cd.waterLight : Cd.spark, 0); }
  }
}
