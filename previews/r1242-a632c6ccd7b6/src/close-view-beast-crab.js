// The Land Crab in Close View (Tim, 2026-12-10): the same crab as its standard-view art (land-crab-render.ts) as a solid skinned body on
// the shared beast rig (close-view-beast-rig.ts): a wide, low orange shell (a sharp frontal edge, side spines) and a pale belly, Captain
// Mushroom's nest of moss, lichen and small mushrooms on its back, eyes on two stalks, two great claws (arm, forearm, palm and a moving
// finger each) and four jointed knife legs a side, thorny (Tim's review 4: not a friendly crab), their points planted where the game's own
// feet stand (land-crab.ts crabFootAt: what is seen is what hurts). Captain Mushroom rides on
// its own root bones (it flies off on its sorties: e.crabFx.fish), a blue flying fish with wing fins and a red spotted cap. Its Mushroom Guys
// have a small body of their own in the minion allowance. It follows the pose contract (e.crabPose, crabSide, crabClaw, crabOpen, crabSlam,
// crabWalk, crabHeading); nothing here reads attack timing or changes the game. The jet, the spout, the spore clouds and the eruptions stand
// up as cards (drawCrabCloseFx). No per-frame closures or allocation: scratch at module scope.
import { CRAB_ART, CRAB_LEG_ROOTS, CRAB_NEST, CRAB_FLOURISH, crabOutline, crabRimFront, crabRimBack, crabNestAt, crabFlourish } from "./land-crab-render.js?v=r1242-a632c6ccd7b6";
import { CRAB, crabFootAt, crabHeading, crabStepPhase } from "./land-crab.js?v=r1242-a632c6ccd7b6";
import { defineSkeleton, createPose, resetPose, setEuler, resolveBone, aimWorld, writeSkin, solveTwoBone, meshBuilder, clamp01, smooth, kick, TIER_DETAIL } from "./close-view-beast-rig.js?v=r1242-a632c6ccd7b6";

const hex = (s) => parseInt(s.slice(1), 16);
const A = CRAB_ART;
const C = Object.freeze({ shell: hex(A.shell), mid: hex(A.shellMid), top: hex(A.shellTop), light: hex(A.shellLight), dark: hex(A.shellDark), belly: hex(A.belly), leg: hex(A.leg), legDark: hex(A.legDark), knife: hex(A.knife), claw: hex(A.claw), clawTip: hex(A.clawTip), eye: hex(A.eye), stalk: hex(A.stalk),
  moss: hex(A.moss), mossLight: hex(A.mossLight), mossDark: hex(A.mossDark), lichen: hex(A.lichen), lichenGrey: hex(A.lichenGrey), shroomCap: hex(A.shroomCap), shroomStem: hex(A.shroomStem),
  fish: hex(A.fish), fishLight: hex(A.fishLight), fishDark: hex(A.fishDark), fin: hex(A.fin), cap: hex(A.cap), capSpot: hex(A.capSpot), capRim: hex(A.capRim),
  badge: hex(A.badge), guyCap: hex(A.guyCap), guyCapLight: hex(A.guyCapLight), guySpot: hex(A.guySpot), guyStem: hex(A.guyStem), guyFoot: hex(A.guyFoot), white: 0xfff6dc });
const E_EYE = 1;
// Its shape in its own units (× the game's scale). Tim's Close View reviews (2026-12-10): legs connected, not blocky or insect-like, eight
// of them; then (review 3) a crab's shell, not a bun: the carapace `shell` [half length, half width, dome] on the standard view's outline
// (a shallow front curve, a deep round back, sharp side spines), low and gently domed, its rim at `shellZ`, its dome centred `middle`;
// eight walking legs rooted on its back curve `hipDrop` under the rim, each ONE skin from a coxa under the shell through the thigh
// (merus, `upper` × `legLen` long, flattened `legW`) and the knee to the shin and knife tip (`lower`); the claws' shoulders under the
// front curve, the arm (merus) `arm` and wrist (carpus) `fore` one skin into a chunky palm `palm` with a fixed and a movable finger
// `finger` long; eye stalks `stalk` tall on the front rim; Captain Mushroom `fish` long at `fishScale`, sat `sit` over the rim in his nest. The claws
// ease to their pose at `ease` a second (`snap` for a strike or slam); a foot lifts `step` and the body bobs `bob` as it walks.
export const CRAB_RIG = Object.freeze({
  closeViewScale: 1,
  shell: Object.freeze([.42, .57, .13]), middle: -.14, shellZ: .46, hipDrop: .04, legLen: Object.freeze([1.15, 1, 1.05, 1.3]), upper: .46, lower: .58, legW: Object.freeze([.094, .058]),
  shoulderAt: .62, shoulderTuck: .8, arm: .26, fore: .22, palm: Object.freeze([.3, .175, .16]), finger: .25, stalk: .13, eyeAt: .22,
  legSeg: 6, fish: .56, fishScale: .9, sit: .17, turn: 5, deathMs: 1600, hitMs: 260, ease: 12, snap: 26, step: .09, bob: .012,
});
const R = CRAB_RIG, FEET = CRAB.body.feet, TAU = Math.PI * 2;
// The carapace's outline is the standard view's (land-crab-render.ts CRAB_OUTLINE; Tim's review 3: a shallow front curve, a deep round
// back, sharp spines at the sides), in [half length, half width] = `shell`; its dome centred `middle` along it. The legs root on its back
// curve, tucked under the rim (CRAB_LEG_ROOTS, as in the standard view); the claws' shoulders under the front curve `shoulderAt` of the
// way out, `shoulderTuck` in; the eyes on the front rim `eyeAt` out.
const RIM = { x: 0, y: 0 };
const LEGS = []; for (const [s, k] of [["L", -1], ["R", 1]]) for (let i = 0; i < FEET; i++) { crabRimBack(CRAB_LEG_ROOTS.legAt[FEET - 1 - i], RIM); const t = CRAB_LEG_ROOTS.tuck;
  LEGS.push({ s, k, i, top: `leg${s}${i}`, low: `shin${s}${i}`, hip: [RIM.x * t * R.shell[0], k * RIM.y * t * R.shell[1], R.shellZ - R.hipDrop], len: R.legLen[i] }); }
const SHOULDER = (k) => { crabRimFront(R.shoulderAt, RIM); return [RIM.x * R.shoulderTuck * R.shell[0], k * RIM.y * R.shoulderTuck * R.shell[1], R.shellZ - .045]; };
const EYE = (k) => { crabRimFront(R.eyeAt, RIM); return [RIM.x * .94 * R.shell[0], k * R.eyeAt * R.shell[1], R.shellZ + .008]; };
const BONES = (() => { const out = [], W = {}, add = (n, p, w) => { W[n] = w; const q = p ? W[p] : [0, 0, 0]; out.push({ name: n, parent: p, at: [w[0] - q[0], w[1] - q[1], w[2] - q[2]] }); };
  add("body", null, [0, 0, R.shellZ]);
  for (const L of LEGS) { add(L.top, "body", L.hip); add(L.low, L.top, [L.hip[0], L.hip[1] + L.k * R.upper * L.len, L.hip[2]]); }
  for (const [s, k] of [["L", -1], ["R", 1]]) { const sh = SHOULDER(k), P = R.palm;
    add("arm" + s, "body", sh); add("fore" + s, "arm" + s, [sh[0] + R.arm, sh[1], sh[2]]); add("claw" + s, "fore" + s, [sh[0] + R.arm + R.fore, sh[1], sh[2]]); add("pinch" + s, "claw" + s, [sh[0] + R.arm + R.fore + P[0] * .92, sh[1] + k * P[1] * .42, sh[2] + P[2] * .12]);
    add("eye" + s, "body", EYE(k)); }
  const fl = R.fish; add("fish", null, [0, 0, 1]); add("fishTail", "fish", [-fl * .7, 0, 1]); add("finL", "fish", [fl * .15, -.06, 1]); add("finR", "fish", [fl * .15, .06, 1]);
  return out; })();
export const CRAB_SKELETON = defineSkeleton(BONES);
const B = CRAB_SKELETON.index;
const LEG_TOP = Int16Array.from(LEGS.map((L) => B[L.top])), LEG_LOW = Int16Array.from(LEGS.map((L) => B[L.low]));
const MESHES = new Map();
// How many walking legs it has (Tim: eight, four a side, and the two claws).
export const CRAB_LEGS = Object.freeze(LEGS.map((L) => Object.freeze({ side: L.k, i: L.i, top: L.top, low: L.low })));

// Its barbs (Tim's review 4, 2026-12-10: "doesn't look so much like a friendly crab": the points and barbs of a wild land crab), each a
// three-faced thorn: [along (× the part's length, or its own units), out, up, direction [f, r, u], length, foot radius]. On each thigh
// (merus) spines along its front edge raked toward the knee and a spur over the knee; on each shin one or two; on each claw's arm spines
// along its top, a strong spine on the inside of the wrist (carpus), tubercles along the palm's top. Per tier: how many of each.
const BARBS = Object.freeze({
  merus: Object.freeze([[.36, .86, .012, [1, .55, .3], .08, .02], [.56, .86, .01, [1, .6, .3], .085, .021], [.76, .84, .008, [1, .7, .3], .075, .019]].map(Object.freeze)),
  spur: Object.freeze([.97, -.1, .85, [-.25, .55, 1], .07, .019]), shin: Object.freeze([[.16, .85, .03, [1, .75, .25], .06, .015], [.38, .85, .024, [1, .8, .2], .05, .013]].map(Object.freeze)),
  arm: Object.freeze([[.45, .02, .92, [.45, -.1, 1], .055, .017], [.75, .02, .9, [.5, -.1, 1], .05, .016]].map(Object.freeze)), wrist: Object.freeze([.42, -.62, .78, [.35, -.75, .7], .085, .022]),
  palm: Object.freeze([[.3, -.18, .9, [.4, 0, 1], .045, .015], [.5, -.12, .97, [.45, 0, 1], .048, .016], [.7, -.14, .88, [.5, 0, 1], .04, .014], [.42, .3, .8, [.3, .3, 1], .034, .012]].map(Object.freeze)),
  tier: Object.freeze({ full: Object.freeze({ merus: 3, spur: 1, shin: 2, arm: 2, wrist: 1, palm: 4, faces: 3, brow: 6 }), balanced: Object.freeze({ merus: 2, spur: 1, shin: 1, arm: 1, wrist: 1, palm: 3, faces: 3, brow: 4 }),
    low: Object.freeze({ merus: 1, spur: 0, shin: 0, arm: 0, wrist: 1, palm: 1, faces: 1, brow: 0 }) }),
  // the frontal edge between the eyes: two sharp lobes `brow` out over the front, a notch between them, `browDrop` deep under the rim
  brow: .05, browDrop: .024,
});
// The dome's height over its rim at `s` of the way from its middle (0) to the rim (1), and at a point of it.
const domeH = (s) => R.shell[2] * Math.max(0, 1 - s * s) ** .6;
// A thorn on the current bone (bone-local): `faces` flat faces from a triangular foot `w` round `at` to its point `len` along `dir`.
const nrm3 = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }, crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
function thorn(M, at, dir, len, w, col, faces) {
  const d = nrm3(dir), a = nrm3(crs(d, Math.abs(d[2]) < .9 ? [0, 0, 1] : [1, 0, 0])), b = crs(d, a), tip = [at[0] + d[0] * len, at[1] + d[1] * len, at[2] + d[2] * len];
  const ft = [0, 1, 2].map((i) => { const th = i / 3 * Math.PI * 2 + .5, c = Math.cos(th) * w, s = Math.sin(th) * w; return [at[0] + a[0] * c + b[0] * s, at[1] + a[1] * c + b[1] * s, at[2] + a[2] * c + b[2] * s]; });
  M.color(col); for (let i = 0; i < faces; i++) { const p = ft[i], q = ft[(i + 1) % 3], n = crs([q[0] - p[0], q[1] - p[1], q[2] - p[2]], [tip[0] - p[0], tip[1] - p[1], tip[2] - p[2]]), m = [(p[0] + q[0]) / 2 - at[0], (p[1] + q[1]) / 2 - at[1], (p[2] + q[2]) / 2 - at[2]];
    M.poly([p, q, tip], n[0] * m[0] + n[1] * m[1] + n[2] * m[2] < 0); }
}
function domeZ(f, r) { return domeH(Math.min(1, Math.hypot((f / R.shell[0] - R.middle) / .85, r / R.shell[1]))); }
// Sparse moss and the odd tiny mushroom on its claws and legs (Tim): [bone, along, across, size, kind 0 moss, 1 mushroom] (bone-local:
// `along` its length, `across` its side; on its top).
const PATCHES = Object.freeze([["clawR", .1, .02, .05, 0], ["clawR", .13, -.03, .045, 1], ["armL", .09, 0, .04, 0], ["foreR", .1, 0, .035, 0], ["legR0", .3, 0, .035, 0], ["legL1", .22, 0, .04, 0], ["legL0", .26, 0, .04, 1], ["legR2", .38, 0, .03, 0]]);
const mix = (a, b, t) => { const c = (s) => ((a >> s) & 255) + ((((b >> s) & 255) - ((a >> s) & 255)) * t); return (Math.round(c(16)) << 16) | (Math.round(c(8)) << 8) | Math.round(c(0)); };
const unpack = (h) => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];
// The carapace: one smooth skin from the middle of its underside, out under the rim, up its low lip and over the gentle dome to its
// crown (Tim's review 3: a low, slightly domed shell, not a thick puck), coloured from the pale plastron through the dark rim to the lit
// crown; its outline the shared one, spines and all. Built once per tier.
function carapace(M, tier) {
  const low = tier === "low", rings = low ? 3 : tier === "full" ? 7 : 5, S = R.shell, O = low ? crabOutline(4, 5) : tier === "full" ? crabOutline(11, 14) : crabOutline(7, 9), N = O.length / 2, mid = R.middle;
  // rows: [s (out from the middle), height, colour]
  const rows = [[.55, -.07, C.belly], [.9, -.05, mix(C.belly, C.dark, .45)], [1, -.022, C.dark], [1, 0, mix(C.dark, C.shell, .15)]];
  for (let j = 1; j < rings; j++) { const ph = j / rings * Math.PI / 2, s = Math.cos(ph), t = j / rings; rows.push([s, domeH(s), j === 1 ? mix(C.dark, C.shell, .6) : t < .4 ? mix(C.shell, C.mid, t / .4) : t < .75 ? mix(C.mid, C.top, (t - .4) / .35) : mix(C.top, C.light, (t - .75) * 1.4)]); }
  const pts = rows.map(([s, z]) => { const row = []; for (let i = 0; i < N; i++) row.push([(mid + (O[i * 2] - mid) * s) * S[0], O[i * 2 + 1] * s * S[1], z]); return row; });
  const bottom = [mid * S[0], 0, -.075], top = [mid * S[0], 0, S[2]], ctr = [mid * S[0], 0, -.02], ids = [];
  M.bone("body");
  const put = (p, n, col) => { M.color(col); return M.vertex(p[0], p[1], p[2], n[0], n[1], n[2]); };
  const bi = put(bottom, [0, 0, -1], C.belly);
  for (let j = 0; j < pts.length; j++) { const row = [], A = pts[Math.max(0, j - 1)], Z = pts[Math.min(pts.length - 1, j + 1)];
    for (let i = 0; i < N; i++) { const p = pts[j][i], q0 = pts[j][(i + N - 1) % N], q1 = pts[j][(i + 1) % N], dn = j === 0 ? bottom : A[i], up = j === pts.length - 1 ? top : Z[i];
      const ta = [q1[0] - q0[0], q1[1] - q0[1], q1[2] - q0[2]], tb = [up[0] - dn[0], up[1] - dn[1], up[2] - dn[2]];
      let n = [ta[1] * tb[2] - ta[2] * tb[1], ta[2] * tb[0] - ta[0] * tb[2], ta[0] * tb[1] - ta[1] * tb[0]]; if (n[0] * (p[0] - ctr[0]) + n[1] * (p[1] - ctr[1]) + n[2] * (p[2] - ctr[2]) < 0) n = [-n[0], -n[1], -n[2]];
      row.push(put(p, n, rows[j][2])); }
    ids.push(row); }
  const ti = put(top, [0, 0, 1], mix(C.top, C.light, .5));
  // wound so the outside faces out (the same sense as the rig's ellipsoids)
  for (let i = 0; i < N; i++) { const i2 = (i + 1) % N; M.tri(bi, ids[0][i2], ids[0][i]); }
  for (let j = 0; j < ids.length - 1; j++) for (let i = 0; i < N; i++) { const i2 = (i + 1) % N, a = ids[j], b = ids[j + 1]; M.tri(a[i], b[i2], b[i]); M.tri(a[i], a[i2], b[i2]); }
  for (let i = 0; i < N; i++) { const i2 = (i + 1) % N, a = ids[ids.length - 1]; M.tri(a[i], a[i2], ti); }
}
// A leg's sections along it from its hip (bind: straight out to its side): [out, half-width, half-height, lift, bone (0 body, 1 coxa: body
// and thigh, 2 thigh, 3 knee: thigh and shin, 4 shin), colour (0 leg, 1 dark band, 2 knife)]. One skin: no gaps at the joints; each joint
// pinched in, dark, between the segments' flared ends (Tim's review 4: sharper, more defined joints).
const LEG_SECTIONS = Object.freeze([[-.15, .055, .05, .03, 0, 0], [-.06, .082, .07, .012, 1, 0], [.02, .058, .047, 0, 2, 0], [.09, .09, .058, 0, 2, 0], [R.upper * .5, R.legW[0], R.legW[1], .008, 2, 0], [R.upper * .86, .086, .052, 0, 2, 0],
  [R.upper, .052, .044, 0, 3, 1], [R.upper + .05, .068, .05, 0, 4, 0], [R.upper + R.lower * .3, .058, .045, .028, 4, 0], [R.upper + R.lower * .52, .046, .038, .022, 4, 0], [R.upper + R.lower * .6, .036, .03, .013, 4, 1],
  [R.upper + R.lower * .82, .021, .019, .004, 4, 2], [R.upper + R.lower, 0, 0, 0, 4, 2]].map(Object.freeze));
const LEG_KEEP = Object.freeze({ full: null, balanced: [0, 1, 2, 4, 5, 6, 7, 9, 10, 11, 12], low: [0, 1, 4, 6, 9, 11, 12] });
function buildMesh(tier) {
  const M = meshBuilder(CRAB_SKELETON, TIER_DETAIL[tier]), low = tier === "low", full = tier === "full", S = R.shell;
  carapace(M, tier);
  // the mouth parts under the front rim
  if (!low) M.bone("body").color(C.dark).ellipsoid({ at: [S[0] * .6, 0, -.04], radius: [.045, .09, .026], rings: 2, seg: 8 }); // (low: unseen under the rim)
  if (!low) M.color(C.belly).ellipsoid({ at: [S[0] * .56, 0, -.06], radius: [.036, .068, .016], rings: 2, seg: 6 });
  // Captain Mushroom's nest (land-crab-render.ts CRAB_NEST, as in the standard view): a hollow of dark old moss where he sits, a ring of moss
  // cushions round it, small mushrooms round its outer edge, lichen rosettes beyond; a few lichens and a moss tuft toward the front
  const N = CRAB_NEST, NP = { x: 0, y: 0 }, nz = domeZ(N.at, 0);
  if (!low) M.color(mix(C.mossDark, 0x2a1e12, .35)).ellipsoid({ at: [N.at, 0, nz - .012], radius: [N.r * N.hollow, N.r * N.hollow * .95, .014], rings: 2, seg: 10 });
  // the ring: one lumpy loft of moss round the hollow (in bind space: over the rim), its lumps the cushions' (thicker where a cushion is), lit along its top
  const cush = N.items.filter((it) => it[3] === 0), ring = low ? 6 : full ? 16 : 11, lump = (th) => { let m = .22; for (const it of cush) { const d = Math.atan2(Math.sin(th - it[0]), Math.cos(th - it[0])); m = Math.max(m, it[2] * Math.exp(-((d / .42) ** 2))); } return m; };
  const rs = []; for (let j = 0; j <= ring; j++) { const th = j / ring * Math.PI * 2, sz = lump(th) * N.r, f = N.at + Math.cos(th) * N.r, r = Math.sin(th) * N.r; rs.push({ at: [f, r, R.shellZ + domeZ(f, r) + sz * .3], rx: sz * .95, rz: sz * .62, bones: ["body"] }); }
  M.loft({ seg: 6, minSeg: 4, caps: false, sections: rs, tone: (i, _, st) => st > .55 ? (i % 3 ? C.mossLight : C.moss) : st > -.2 ? (i % 4 === 1 ? C.mossLight : C.moss) : C.mossDark });
  // round it: mushrooms on its outer edge, a fern or two in it, lichen beyond (full; balanced every other mushroom and lichen; low none)
  const items = N.items.filter((it, i) => it[3] !== 0 && !low && (full || it[3] === 3 || i % 2 === 0));
  for (const it of items) { crabNestAt(it, NP); const f = NP.x, r = NP.y, z = domeZ(f, r), sz = it[2] * N.r, kind = it[3];
    if (kind === 1) { M.color(it[0] > 2 ? C.lichenGrey : C.lichen).ellipsoid({ at: [f, r, z], radius: [sz, sz, sz * .16], rings: 2, seg: 7 }); continue; }
    if (kind === 3) { M.color(C.mossLight).ellipsoid({ at: [f, r, z + sz * .7], radius: [sz * .3, sz * .3, sz * .9], rings: 2, seg: 5 }); continue; }
    const st = sz * 1.2; M.color(C.shroomStem).lathe({ at: [f, r, z - .01], F: [0, 0, 1], U: [1, 0, 0], rings: [[0, st * .24], [st * 1.25, st * .18]], seg: 5, caps: false });
    M.color(C.shroomCap).ellipsoid({ at: [f, r, z + st * 1.3], radius: [st * .72, st * .72, st * .42], rings: 2, seg: 6 }); }
  if (!low) for (const [u, v, sz0, kind] of N.front) { const f = u * S[0] * .92, r = v * S[1] * .92, z = domeZ(f, r), sz = sz0 * N.r;
    M.color(kind === 0 ? C.mossDark : C.lichen).ellipsoid({ at: [f, r, z + (kind === 0 ? sz * .2 : 0)], radius: [sz, sz, kind === 0 ? sz * .55 : sz * .16], rings: 2, seg: 6 }); }
  // the frontal edge between the eyes (Tim's review 4: sharper): two flat, sharp lobes out over the front, a notch between them
  const BT = BARBS.tier[tier];
  if (BT.brow) { const n = BT.brow, edge = [], top = [], bot = [], q = { x: 0, y: 0 };
    for (let j = 0; j <= n; j++) { const v = -R.eyeAt + 2 * R.eyeAt * j / n, w = Math.abs(v) / R.eyeAt, lobe = Math.sin(Math.PI * w) ** .7; crabRimFront(Math.abs(v), q); const x = q.x * S[0], y = v * S[1];
      top.push([x - .03, y, domeZ(x - .03, y) * .9 + .003]); bot.push([x - .012, y, -BARBS.browDrop]); edge.push([x + BARBS.brow * lobe + .004, y * (1 + .05 * lobe), -.006]); }
    M.bone("body"); const mid = Math.round(n / 2);
    for (let j = 0; j < n; j++) { const col = j === mid - 1 || j === mid ? C.dark : mix(C.shell, C.dark, .25); M.color(mix(C.top, C.shell, .4)).poly([top[j], edge[j], edge[j + 1], top[j + 1]]); M.color(col).poly([edge[j], bot[j], bot[j + 1], edge[j + 1]]); } }
  // eye stalks rising from the front rim, a socket at their foot, black eyes
  for (const s of ["L", "R"]) { M.bone("eye" + s);
    if (!low) M.color(C.dark).ellipsoid({ at: [-.01, 0, -.005], radius: [.04, .045, .028], rings: 2, seg: 6 });
    M.color(C.stalk).lathe({ at: [0, 0, 0], F: [.22, 0, 1], U: [1, 0, 0], rings: [[0, .03], [R.stalk * .6, .024], [R.stalk, .021]], seg: low ? 4 : 6, caps: false });
    M.color(C.eye, E_EYE).ellipsoid({ at: [R.stalk * .22, 0, R.stalk + .02], radius: [.036, .034, .038], rings: 2, seg: low ? 5 : 7 });
    if (full) M.color(C.white).ellipsoid({ at: [R.stalk * .22 + .022, 0, R.stalk + .035], radius: [.01, .01, .01], rings: 2, seg: 4 }); }
  // the eight legs: each one skin from its coxa under the rim out to the knife tip, flattened, the thigh arching to the knee
  const keep = LEG_KEEP[tier], legSecs = keep ? keep.map((i) => LEG_SECTIONS[i]) : LEG_SECTIONS, knife = legSecs.findIndex((q) => q[5] === 2);
  for (const L of LEGS) { const k = L.k, h = L.hip, names = [["body"], ["body", L.top, .5], [L.top], [L.top, L.low, .5], [L.low]];
    M.loft({ seg: R.legSeg, minSeg: low ? 4 : 5, caps: false, sections: legSecs.map(([x, rx, rz, lift, b]) => ({ at: [h[0], h[1] + k * (x > 0 ? x * L.len : x), h[2] + lift], rx, rz, bones: names[b] })),
      tone: (i, _, st) => i >= knife ? C.knife : legSecs[i][5] === 1 ? C.legDark : st > .45 ? mix(C.leg, C.light, .22) : st < -.35 ? C.legDark : C.leg });
    if (!low) M.bone(L.top).color(mix(C.leg, C.legDark, .3)).ellipsoid({ at: [0, k * R.upper * L.len, .004], radius: [.056, .046, .05], rings: 2, seg: 6 });
    // its barbs: spines along the thigh's front edge raked toward the knee, a spur over the knee, one or two on the shin (bone-local)
    const bd = (d) => [d[0], k * d[1], d[2]], barb = mix(C.legDark, C.clawTip, .6), ul = R.upper * L.len;
    M.bone(L.top); for (const [u, out, up, d, len, w] of BARBS.merus.slice(0, BT.merus)) thorn(M, [R.legW[0] * out, k * ul * u, up], bd(d), len, w, barb, BT.faces);
    if (BT.spur) { const [u, out, up, d, len, w] = BARBS.spur; thorn(M, [R.legW[0] * out, k * ul * u, R.legW[1] * up], bd(d), len, w, barb, BT.faces); }
    M.bone(L.low); for (const [u, out, up, d, len, w] of BARBS.shin.slice(0, BT.shin)) thorn(M, [.058 * out, k * R.lower * L.len * u, up], bd(d), len, w, barb, BT.faces); }
  // the claws: shoulder under the front rim, the arm and wrist one skin into a chunky, smooth palm; a fixed finger and the movable one
  for (const [s, k] of [["L", -1], ["R", 1]]) { const sh = SHOULDER(k), P = R.palm, Fg = R.finger, a = R.arm, f = R.fore, at = (x, y = 0, z = 0) => [sh[0] + x, sh[1] + k * y, sh[2] + z];
    M.loft({ seg: 10, minSeg: low ? 5 : 6, caps: false, tone: (i, _, st) => st > .5 ? mix(C.claw, C.light, .2) : st < -.4 ? C.dark : C.claw, sections: [
      { at: at(-.12, -.03, .02), rx: .05, rz: .045, bones: ["body"] }, { at: at(-.03), rx: .07, rz: .062, bones: ["body", "arm" + s, .5] }, { at: at(.05), rx: .066, rz: .058, bones: ["arm" + s] },
      { at: at(a * .6), rx: .08, rz: .07, bones: ["arm" + s] }, { at: at(a), rx: .068, rz: .062, bones: ["arm" + s, "fore" + s, .5] }, { at: at(a + f * .45), rx: .088, rz: .075, bones: ["fore" + s] },
      { at: at(a + f * .85), rx: .076, rz: .07, bones: ["fore" + s] }, { at: at(a + f + .03), rx: .068, rz: .066, bones: ["fore" + s, "claw" + s, .5] }, { at: at(a + f + .09), rx: .05, rz: .05, bones: ["claw" + s] }] });
    if (!low) M.bone("fore" + s).color(mix(C.claw, C.dark, .35)).ellipsoid({ at: [0, 0, 0], radius: [.07, .072, .066], rings: 2, seg: 7 });
    M.bone("claw" + s).color(C.claw).ellipsoid({ at: [P[0] * .5, 0, 0], radius: P, rings: low ? 3 : full ? 7 : 5, seg: low ? 7 : full ? 14 : 10 });
    if (!low) { M.color(mix(C.claw, C.light, .45)).ellipsoid({ at: [P[0] * .45, -k * .01, P[2] * .55], radius: [P[0] * .55, P[1] * .5, P[2] * .4], rings: 3, seg: 8 }); M.color(C.dark).ellipsoid({ at: [P[0] * .45, 0, -P[2] * .5], radius: [P[0] * .5, P[1] * .7, P[2] * .4], rings: 2, seg: 8 }); }
    // the fixed finger, from the palm's inner front, curving in to its dark tip; teeth along its inside
    const cw = CRAB_SKELETON.bindWorld, ci = B["claw" + s] * 3, c0 = [cw[ci], cw[ci + 1], cw[ci + 2]], cp = (x, y, z) => [c0[0] + x, c0[1] + k * y, c0[2] + z];
    M.loft({ seg: 8, minSeg: 4, caps: false, tone: (i) => i >= 3 ? C.clawTip : C.claw, sections: [
      { at: cp(P[0] * .78, -P[1] * .32, -.012), rx: .07, rz: .062, bones: ["claw" + s] }, { at: cp(P[0] + Fg * .3, -P[1] * .34, -.012), rx: .056, rz: .05, bones: ["claw" + s] },
      { at: cp(P[0] + Fg * .65, -P[1] * .26, -.01), rx: .04, rz: .035, bones: ["claw" + s] }, { at: cp(P[0] + Fg * .88, -P[1] * .08, -.006), rx: .02, rz: .018, bones: ["claw" + s] }, { at: cp(P[0] + Fg * .95, P[1] * .08, -.004), rx: 0, rz: 0, bones: ["claw" + s] }] });
    if (full) for (let i = 0; i < 3; i++) M.color(C.white).ellipsoid({ at: [P[0] + Fg * (.15 + i * .22), -k * (P[1] * .3 - .035 - i * .01), -.01], radius: [.013, .013, .013], rings: 2, seg: 4 });
    // the movable finger on its own bone: it opens and closes
    const pw = B["pinch" + s] * 3, p0 = [cw[pw], cw[pw + 1], cw[pw + 2]], pp = (x, y, z) => [p0[0] + x, p0[1] + k * y, p0[2] + z];
    M.loft({ seg: 8, minSeg: 4, caps: false, tone: (i) => i >= 3 ? C.clawTip : C.claw, sections: [
      { at: pp(-.03, 0, 0), rx: .066, rz: .058, bones: ["pinch" + s] }, { at: pp(Fg * .33, .005, 0), rx: .056, rz: .05, bones: ["pinch" + s] }, { at: pp(Fg * .68, -.012, 0), rx: .038, rz: .034, bones: ["pinch" + s] },
      { at: pp(Fg * .9, -.05, 0), rx: .018, rz: .016, bones: ["pinch" + s] }, { at: pp(Fg * .96, -.09, 0), rx: 0, rz: 0, bones: ["pinch" + s] }] }); }
  // the claws' barbs: spines along each arm's top, a strong spine inside each wrist, tubercles along each palm's top (bone-local)
  for (const [s, k] of [["L", -1], ["R", 1]]) { const bd = (d) => [d[0], k * d[1], d[2]], col = mix(C.claw, C.clawTip, .55), P = R.palm;
    M.bone("arm" + s); for (const [u, out, up, d, len, w] of BARBS.arm.slice(0, BT.arm)) thorn(M, [R.arm * u, k * out, .07 * up], bd(d), len, w, col, BT.faces);
    if (BT.wrist) { const [u, out, up, d, len, w] = BARBS.wrist; M.bone("fore" + s); thorn(M, [R.fore * u, k * .088 * out, .075 * up], bd(d), len, w, col, BT.faces); }
    M.bone("claw" + s); for (const [u, out, up, d, len, w] of BARBS.palm.slice(0, BT.palm)) { const x = P[0] * u, y = P[1] * out, zz = P[2] * Math.sqrt(Math.max(0, 1 - ((x - P[0] * .5) / P[0]) ** 2 - (y / P[1]) ** 2)) * up; thorn(M, [x, k * y, zz], bd(d), len, w, col, BT.faces); } }
  // sparse moss and a tiny mushroom or two on its claws and legs
  if (!low) for (const [bone, u, v, sz, kind] of PATCHES) { const leg = bone.startsWith("leg"), side = bone.endsWith("L") || bone.startsWith("legL") ? -1 : 1, at = leg ? [v, side * u, R.legW[1] * .8] : bone.startsWith("claw") ? [u, side * v, R.palm[2] * .85] : [u, side * v, .06];
    if (kind === 0) { M.bone(bone).color(C.mossDark).ellipsoid({ at, radius: [sz * 1.1, sz, sz * .45], rings: 2, seg: 6 }); M.color(C.moss).ellipsoid({ at: [at[0] - sz * .2, at[1], at[2] + sz * .28], radius: [sz * .6, sz * .55, sz * .3], rings: 2, seg: 5 }); continue; }
    if (!full) continue;
    M.bone(bone).color(C.shroomStem).lathe({ at, F: [0, 0, 1], U: [1, 0, 0], rings: [[0, sz * .22], [sz, sz * .17]], seg: 5, caps: false }); M.color(C.shroomCap).ellipsoid({ at: [at[0], at[1], at[2] + sz], radius: [sz * .65, sz * .65, sz * .38], rings: 2, seg: 6 }); }
  // Captain Mushroom: a slim, streamlined blue flying fish (one skin, dark above, pale beneath), a forked tail, long fin-wings joined at its
  // sides, a little dorsal fin, and the red spotted cap worn as a captain's hat (pale band, dark peak, gold badge) fitted to its head
  const fl = R.fish, fw = (x, y, z) => [x, y, 1 + z];
  M.loft({ seg: 10, minSeg: 6, caps: false, tone: (i, _, st) => st > .3 ? C.fishDark : st < -.25 ? C.fishLight : C.fish, sections: [
    { at: fw(fl * .52, 0, -.005), rx: 0, rz: 0, bones: ["fish"] }, { at: fw(fl * .47, 0, 0), rx: .032, rz: .036, bones: ["fish"] }, { at: fw(fl * .36, 0, .004), rx: .056, rz: .066, bones: ["fish"] },
    { at: fw(fl * .2, 0, .004), rx: .07, rz: .082, bones: ["fish"] }, { at: fw(fl * .02, 0, 0), rx: .066, rz: .078, bones: ["fish"] }, { at: fw(-fl * .17, 0, 0), rx: .05, rz: .058, bones: ["fish"] },
    { at: fw(-fl * .32, 0, 0), rx: .032, rz: .036, bones: ["fish", "fishTail", .4] }, { at: fw(-fl * .43, 0, 0), rx: .02, rz: .024, bones: ["fishTail"] }, { at: fw(-fl * .5, 0, 0), rx: .012, rz: .03, bones: ["fishTail"] }] });
  for (const k of [-1, 1]) { M.bone("fish").color(C.eye).ellipsoid({ at: [fl * .38 - fl * 0, k * .045, .012], radius: [.018, .014, .018], rings: 2, seg: 5 }); if (full) M.color(C.white).ellipsoid({ at: [fl * .4, k * .052, .02], radius: [.006, .006, .006], rings: 2, seg: 4 }); }
  // the forked tail: two lobes, the lower longer
  M.bone("fishTail").color(C.fishDark).sheet({ grid: [[fw(-fl * .47, 0, .028), fw(-fl * .48, 0, 0), fw(-fl * .47, 0, -.028)], [fw(-fl * .82, 0, .15), fw(-fl * .62, 0, 0), fw(-fl * .88, 0, -.19)]], rowBones: [["fishTail"], ["fishTail"]] });
  if (!low) M.bone("fish").color(C.fishDark).sheet({ grid: [[fw(-fl * .02, 0, .075), fw(-fl * .2, 0, .055)], [fw(-fl * .12, 0, .13), fw(-fl * .26, 0, .08)]], rowBones: [["fish"], ["fish"]] });
  // the fin-wings: rooted along its sides (on the body), long and swept back, ribbed (the ribs a shade darker)
  for (const [s, k] of [["L", -1], ["R", 1]]) M.bone("fin" + s).sheet({ grid: [[fw(fl * .22, k * .055, -.005), fw(fl * .12, k * .06, -.008), fw(fl * .02, k * .06, -.01), fw(-fl * .06, k * .055, -.012)],
    [fw(fl * .2, k * .28, .01), fw(fl * .06, k * .3, .01), fw(-fl * .1, k * .28, .005), fw(-fl * .22, k * .22, -.005)], [fw(fl * .08, k * .5, .02), fw(-fl * .12, k * .52, .015), fw(-fl * .3, k * .46, .01), fw(-fl * .42, k * .36, 0)]],
    rowBones: [["fish", "fin" + s, .15], ["fin" + s], ["fin" + s]], tone: (r, c) => c === 1 || c === 2 ? mix(C.fin, C.fishDark, r ? .25 : .1) : C.fin });
  // the captain's hat, fitted to its head: a pale band round the crown, the red cap over it tipped a little back, a dark peak over its eyes,
  // a gold badge on the front, pale spots
  const hx = fl * .22, hz = .07;
  M.bone("fish").color(C.shroomStem).lathe({ at: [hx, 0, hz - .005], F: [0, 0, 1], U: [1, 0, 0], rings: [[0, .066], [.03, .068]], seg: low ? 7 : 12, caps: false });
  M.color(C.cap).ellipsoid({ at: [hx - .008, 0, hz + .03], radius: [.088, .086, .062], rings: low ? 3 : 5, seg: low ? 8 : 14 });
  M.color(C.eye).ellipsoid({ at: [hx + .07, 0, hz + .012], F: [1, 0, -.35], radius: [.045, .07, .01], rings: 2, seg: low ? 5 : 8 });
  if (!low) { M.color(C.badge).ellipsoid({ at: [hx + .072, 0, hz + .05], radius: [.01, .02, .018], rings: 2, seg: 6 });
    for (const [u, v, w] of [[-.03, -.045, .075], [.02, .05, .07], [-.05, .02, .08], [.03, -.01, .088]]) M.color(C.capSpot).ellipsoid({ at: [hx + u, v, hz + w], radius: [.014, .014, .006], rings: 2, seg: 5 }); }
  return M.done();
}
export function crabMesh(tier = "full") { let m = MESHES.get(tier); if (!m) { m = buildMesh(tier); MESHES.set(tier, m); } return m; }
export function createCrabTrack() {
  return { pose: createPose(CRAB_SKELETON), at: NaN, yaw: NaN, deathAt: null, hitAt: -Infinity, hp: NaN, open: 0, claw: 0, slam: 0, fyaw: NaN, cl: new Float64Array(4), clSet: false, lunge: 0, fold: 1, fk: 0, fo: new Float64Array(5),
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
const H = new Float64Array(3), T = new Float64Array(3), J = new Float64Array(3), POLE = new Float64Array(3), FT = { x: 0, y: 0 }, FLC = { on: 0, u: 0, a: 0, c: 0, z: 0, ta: 1, tc: 0 };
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
  const lunge = e.crabPose === "pincer" || e.crabPose === "grabReach" || e.crabPose === "slam" || e.crabPose === "grab2Slam" ? 1 : 0; tr.lunge += (lunge - tr.lunge) * (reduce || !(dt > 0) ? 1 : Math.min(1, dt * R.ease));
  setEuler(P, B.body, yaw, -spout * .18 + .08 * hitK + tr.lunge * .1, 0); P.scl[B.body] = S;
  const bz = env.z + (R.shellZ * (1 - sink * .55) + spout * .04 + (reduce ? 0 : .01 * Math.sin(t * 1.6) + R.bob * Math.sin((Number(e.crabWalk) || 0) * CRAB.body.gait * 2) * ((e.crabFx?.moving || 0) > CRAB.feet.minStep ? 1 : 0))) * S;
  resolveBone(P, B.body, env.x - 0, env.y - 0, bz - R.shellZ);
  // the legs: each knife point planted where the game's foot stands (crabFootAt), lifted on its own beat of the gait (crabStepPhase: the
  // alternating tetrapod the hit test walks, so neighbours on a side and partners across are out of step), the knee arched up and out
  const walk = Number(e.crabWalk) || 0, moving = (e.crabFx?.moving || 0) > CRAB.feet.minStep ? 1 : 0;
  for (let n = 0; n < LEGS.length; n++) { const L = LEGS[n], top = LEG_TOP[n], low = LEG_LOW[n]; resolveBone(P, top); H[0] = P.wp[top * 3]; H[1] = P.wp[top * 3 + 1]; H[2] = P.wp[top * 3 + 2];
    crabFootAt(e, L.k, L.i, FT); T[0] = FT.x + ox; T[1] = FT.y + oy; T[2] = env.z + (reduce ? 0 : Math.max(0, Math.sin(crabStepPhase(e, L.k, L.i))) * R.step * moving) * S;
    if (dead) { const c = smooth(Math.min(1, death * 2)); T[0] = H[0] + (T[0] - H[0]) * (1 - .5 * c); T[1] = H[1] + (T[1] - H[1]) * (1 - .5 * c); T[2] += (H[2] - .1 * S - T[2]) * c * .6; }
    POLE[0] = -sf * L.k * .8; POLE[1] = cf * L.k * .8; POLE[2] = 1.1; solveTwoBone(H, T, R.upper * L.len * S, R.lower * L.len * S, POLE, J);
    aimWorld(P, top, L.k > 0 ? 1 : -2, J[0] - H[0], J[1] - H[1], J[2] - H[2], cf, sf, 0); resolveBone(P, top);
    aimWorld(P, low, L.k > 0 ? 1 : -2, T[0] - J[0], T[1] - J[1], T[2] - J[2], cf, sf, 0); resolveBone(P, low); }
  // the claws: reach and raise by pose, eased (a strike, a toss or a slam swings fast; nothing jumps); the moving finger opens
  const p = e.crabPose, fast = p === "pincer" || p === "grabReach" || p === "grabToss" || p === "grab2Slam" || p === "slam", ck = reduce || !tr.clSet || !(dt > 0) ? 1 : Math.min(1, dt * (fast ? R.snap : R.ease)); tr.clSet = true;
  for (const [s, k] of [["L", -1], ["R", 1]]) { const [ext0, raise0] = clawPose(e, k), o = k < 0 ? 0 : 2; tr.cl[o] += (ext0 - tr.cl[o]) * ck; tr.cl[o + 1] += (raise0 - tr.cl[o + 1]) * ck;
    const ext = tr.cl[o], raise = tr.cl[o + 1], arm = B["arm" + s], fore = B["fore" + s], claw = B["claw" + s], pinch = B["pinch" + s];
    // at rest folded in front of its mouth (arm out, wrist back in, the chelae angled toward each other); its reach `E` unfolds them
    // forward for a strike; raised, the arm rears up and the wrist lifts
    const E = Math.min(1.3, ext * 2.6);
    setEuler(P, arm, k * (.9 - E * .75), -(.3 + raise * .85) + E * .2 + (dead ? .7 : 0), 0); resolveBone(P, arm);
    setEuler(P, fore, -k * (1.3 - E * 1.15), .3 + raise * .22 - E * .25, 0); resolveBone(P, fore);
    const gone = (p === "railShoot" || p === "rail") && (e.crabFx?.rail?.two || k === (e.crabSide || 1)); // shot out on the rail: the claw is out on the ground
    setEuler(P, claw, -k * Math.max(0, .35 - E * .3), -.05 - raise * .35, k * .25); if (gone) P.scl[claw] = 1e-3; resolveBone(P, claw);
    setEuler(P, pinch, k * (.06 + tr.open * .7), 0, 0); resolveBone(P, pinch); }
  for (const s of ["L", "R"]) { const i = B["eye" + s]; setEuler(P, i, 0, (dead ? 1.2 * smooth(death * 2) : reduce ? 0 : .08 * Math.sin(t * 2.2 + (s === "L" ? 0 : 1))), (s === "L" ? -.2 : .2)); resolveBone(P, i); }
  // Captain Mushroom: where the game keeps it (sat in its nest on the back, or aloft); now and then off its nest on its idle flourish (the
  // standard view's: land-crab-render.ts crabFlourish, presentation only), eased home when cut short; fleeing, gone with the frame's alpha
  const f = e.crabFx?.fish, fishOn = !!f && f.mode !== "gone", FS = S * R.fishScale, riding = fishOn && f.mode === "ride";
  let fx = env.x, fy = env.y, fz = bz + R.sit * S, fyaw = yaw, fa = 1;
  if (fishOn) { fx = f.x + ox; fy = f.y + oy; fyaw = Math.atan2(f.ay, f.ax); if (!riding) fz = env.z + f.z * S * .7 + .2 * S; if (f.mode === "flee") fa = clamp01(1 - f.t / CRAB.fish.flee); }
  if (riding && !reduce && !dead) crabFlourish(e, FLC); else FLC.on = 0;
  if (FLC.on) { tr.fk = 1; tr.fo[0] = FLC.a; tr.fo[1] = FLC.c; tr.fo[2] = FLC.z; tr.fo[3] = FLC.ta; tr.fo[4] = FLC.tc; } else tr.fk = reduce || !riding ? 0 : Math.max(0, tr.fk - dt * CRAB_FLOURISH.ease);
  const fk = tr.fk, up = tr.fo[2] * fk * S, aloft = riding && up > .04 * S;
  if (fk > 0) { const a = tr.fo[0] * fk * S, c = tr.fo[1] * fk * S; fx += cf * a - sf * c; fy += sf * a + cf * c; fz += up; fyaw = Math.atan2(sf * tr.fo[3] + cf * tr.fo[4], cf * tr.fo[3] - sf * tr.fo[4]); }
  if (!Number.isFinite(tr.fyaw)) tr.fyaw = fyaw; tr.fyaw += Math.atan2(Math.sin(fyaw - tr.fyaw), Math.cos(fyaw - tr.fyaw)) * Math.min(1, reduce ? 1 : dt * 8);
  const flying = fishOn && (!riding || aloft), flap = reduce ? .3 : flying ? Math.sin(t * 16) : .15;
  setEuler(P, B.fish, tr.fyaw, flying ? -.1 : 0, 0); P.scl[B.fish] = fishOn && fa > .02 ? FS : 1e-3; resolveBone(P, B.fish, fx, fy, fz - 1);
  setEuler(P, B.fishTail, reduce ? 0 : .35 * Math.sin(t * (flying ? 14 : 3)), 0, 0); resolveBone(P, B.fishTail);
  // its fin-wings beat in flight (a strong downstroke to a high upstroke) and fold back along its sides while it rides
  tr.fold += ((flying ? 0 : 1) - tr.fold) * (reduce || !(dt > 0) ? 1 : Math.min(1, dt * 6)); const fold = tr.fold, beat = (1 - fold) * (.15 + flap * .75) + fold * .12;
  setEuler(P, B.finL, -fold * 1.05, 0, beat); resolveBone(P, B.finL); setEuler(P, B.finR, fold * 1.05, 0, -beat); resolveBone(P, B.finR);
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
