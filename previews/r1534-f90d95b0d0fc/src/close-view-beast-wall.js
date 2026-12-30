// The Wallwright in Close View (2026-12-28; design catalogue M2): one skinned body on the shared beast rig. A domed carapace of slate with
// a seam and plates and dried mortar on it, a blunt head with mandibles and the lamp (emissive channel 1) where its eye should be; six
// stubby legs, each an upper and a lower bone, walking a tripod gait from the tiles it has walked (the six-legged extension of the crab's
// rig: two bones a leg, as the catalogue drew it); a foreleg of two bones carrying the trowel; on its back the hod, its timber frame and
// four stone bones that leave as the hod empties; and a boulder bone, shown only while it hugs one (Boulder Charge). 23 bones.
// The rework (Tim, 2026-12-28 wave 2: "its back is a workers' quarters"): the hod is its quarters now: a timber deck, a plank cabin with a
// slate roof, a lit window (emissive channel 2, dark in Load-Bearing), a chimney, a scaffold at the rear and a jib over the front; the
// stone bones its pallet. Two wing bones (amber membranes, shown only as its wing cases open) and a carried block on the trowel (Block
// Hurl). 26 bones. Its charges, grenades, shells and the gunners' shots are cards (drawWallCloseFx); its workers keep their billboards.
// It reads only the pose contract (wallwright.ts): nothing here changes timing, damage, reach or targeting. Reduced motion: no bob, the
// legs hold still, the lamp does not flicker. Its stonework is the map's own stone (building.ts, drawn by the Close View's blocks); its
// sentries' bolts and the stones and mortar it throws are cards (drawWallCloseFx).
import { defineSkeleton, createPose, resetPose, setEuler, setOffset, resolveBone, writeSkin, meshBuilder, clamp01, span, kick } from "./close-view-beast-rig.js?v=r1534-f90d95b0d0fc";
import { WALL, wallHeading } from "./wallwright.js?v=r1534-f90d95b0d0fc";

export const WALL_CV = Object.freeze({
  closeViewScale: 1, // already its own size in tiles (about three long)
  shell: Object.freeze([1.05, .8, .48]), shellZ: .62, head: Object.freeze([.38, .42, .3]), headF: 1.02, headZ: .55, lamp: .09,
  legRoots: Object.freeze([.6, 0, -.6]), legOut: .62, legZ: -.28, upper: .3, lower: .34, stride: .38, lift: .55, step: 2.6,
  armAt: Object.freeze([.85, .5, -.1]), armLen: .55, raise: 1.05, hodAt: Object.freeze([-.25, 0, .42]), stones: 4, boulder: .55, boulderF: 1.75, levelZ: .34, bob: .03,
  tiers: Object.freeze({ full: Object.freeze({ seg: 14, rings: 7, dabs: 6 }), balanced: Object.freeze({ seg: 10, rings: 5, dabs: 3 }), low: Object.freeze({ seg: 8, rings: 4, dabs: 0 }) }),
  turnRate: 7, deathMs: 1400, hitMs: 300,
  cards: Object.freeze({ bolt: 0xe8dcc0, boltHot: 0xffe08a, stone: 0xa8a294, mortar: 0x9a917f, charge: 0x1d1714, fuse: 0xffb347, blink: 0xff4a3a, shot: 0xffd678, glow: 0xff5a32, glowR: .42 }),
});
const R = WALL_CV, SIDES = Object.freeze([-1, 1]);
const legName = (side, i, part) => `${part}${side < 0 ? "L" : "R"}${i}`;
export const WALL_SKELETON = defineSkeleton([
  { name: "root", parent: null, at: [0, 0, 0] },
  { name: "body", parent: "root", at: [-.1, 0, R.shellZ] },
  { name: "head", parent: "body", at: [R.headF + .1, 0, R.headZ - R.shellZ] },
  { name: "hod", parent: "body", at: [R.hodAt[0], R.hodAt[1], R.hodAt[2]] },
  ...Array.from({ length: R.stones }, (_, i) => ({ name: "stone" + i, parent: "hod", at: [.4 + ((i % 2) - .5) * .2, (i < 2 ? -.18 : -.05), .08 + (i >> 1) * .11] })),
  ...SIDES.flatMap((side) => [0, 1, 2].flatMap((i) => [
    { name: legName(side, i, "hip"), parent: "body", at: [R.legRoots[i], side * R.legOut, R.legZ] },
    { name: legName(side, i, "shin"), parent: legName(side, i, "hip"), at: [0, side * R.upper, .12] },
  ])),
  { name: "arm", parent: "body", at: [R.armAt[0], R.armAt[1], R.armAt[2]] },
  { name: "trowel", parent: "arm", at: [R.armLen, 0, 0] },
  { name: "boulder", parent: "root", at: [R.boulderF, 0, R.boulder] },
  ...SIDES.map((side) => ({ name: side < 0 ? "wingL" : "wingR", parent: "body", at: [.1, side * .3, R.shell[2] * .7] })),
  { name: "carry", parent: "trowel", at: [.3, 0, .18] },
]);
const BI = WALL_SKELETON.index, E_LAMP = 1, E_WINDOW = 2;
const C = Object.freeze({ shell: 0x4a3d31, shellLight: 0x6d5b48, shellDark: 0x271f18, belly: 0x2c241c, mortar: 0xcfc6b4, head: 0x3a2f25, mandible: 0x1e1812, lamp: 0xffd36a, rim: 0xa8641c,
  leg: 0x2e251c, timber: 0x8a6238, timberDark: 0x4a321c, iron: 0x3c3f44, stone: 0xa8a294, stoneDark: 0x7c7669, trowel: 0xb9bec4, haft: 0x6b4a2c, roof: 0x3d4450, window: 0xffc861,
  wing: 0xd8a856, hat: 0xf2c230 });
function buildWallMesh(tier) {
  const T = R.tiers[tier] || R.tiers.full, detail = tier === "full" ? 1 : tier === "low" ? .4 : .7, B = meshBuilder(WALL_SKELETON, detail);
  // the carapace and its belly, the seam, the plates and the mortar on it
  B.bone("body").color(C.shell).ellipsoid({ at: [0, 0, 0], radius: [...R.shell], rings: T.rings, seg: T.seg });
  B.color(C.belly).ellipsoid({ at: [0, 0, -.18], radius: [R.shell[0] * .9, R.shell[1] * .85, .26], rings: Math.max(3, T.rings - 2), seg: T.seg });
  B.color(C.shellDark).box({ at: [0, 0, R.shell[2] - .02], size: [R.shell[0] * .88, .02, .025], bevel: 0 });
  if (tier !== "low") for (const k of [-.5, .1, .6]) B.color(C.shellLight).box({ at: [k * R.shell[0], 0, R.shell[2] * .78], size: [.06, R.shell[1] * .7, .02], bevel: 0, U: [0, 0, 1] });
  for (let i = 0; i < T.dabs; i++) { const a = i * 2.39, rr = .45 + (i % 3) * .12; B.color(C.mortar).ellipsoid({ at: [Math.cos(a) * rr * R.shell[0] * .7, Math.sin(a) * rr * R.shell[1] * .6, R.shell[2] * .86], radius: [.1, .08, .025], rings: 2, seg: 5 }); }
  // the head, its mandibles and the lamp
  B.bone("head").color(C.head).ellipsoid({ at: [0, 0, 0], radius: [...R.head], rings: T.rings - 1, seg: T.seg });
  for (const side of SIDES) B.color(C.mandible).slab({ at: [R.head[0] * .75, side * .16, -.12], F: [1, 0, 0], U: [0, side, 0], thick: .05, points: [[0, 0], [.26, .08], [.2, .14], [0, .1]] });
  B.color(C.rim).lathe({ at: [R.head[0] * .82, 0, .06], F: [1, 0, 0], U: [0, 0, 1], rings: [[-.02, R.lamp * 1.45], [.04, R.lamp * 1.45]], seg: 10, smooth: false });
  B.color(C.lamp, E_LAMP).ellipsoid({ at: [R.head[0] * .82 + .05, 0, .06], radius: [R.lamp * .7, R.lamp, R.lamp], rings: 4, seg: 10, minSeg: 8 });
  // its quarters on the hod bone: the deck on posts, the cabin, its slate roof (two slabs), the window, the chimney, the scaffold, the jib
  B.bone("hod").color(C.timber).box({ at: [0, 0, 0], size: [.62, .44, .03], bevel: 0 });
  if (tier !== "low") for (const sf of SIDES) for (const sr of SIDES) B.color(C.timberDark).box({ at: [sf * .55, sr * .38, -.08], size: [.03, .03, .08], bevel: 0 });
  B.color(C.timber).box({ at: [-.05, 0, .2], size: [.24, .3, .17], bevel: .1 });
  for (const sr of SIDES) B.color(C.roof).slab({ at: [-.05, sr * .36, .35], F: [1, 0, 0], U: [0, -sr * .7, .72], thick: .025, points: [[-.3, 0], [.3, 0], [.3, .5], [-.3, .5]] }); // its pitched roof: eaves to ridge
  B.color(C.window, E_WINDOW).box({ at: [.2, -.12, .22], size: [.006, .07, .05], bevel: 0 });
  B.color(C.window, E_WINDOW).box({ at: [-.05, -.31, .22], size: [.07, .006, .05], bevel: 0 });
  B.color(C.stoneDark).box({ at: [-.18, .14, .5], size: [.04, .04, .1], bevel: 0 });
  if (tier !== "low") { for (const sr of SIDES) B.color(C.timberDark).box({ at: [-.55, sr * .3, .3], size: [.02, .02, .32], bevel: 0 }); B.color(C.timber).box({ at: [-.55, 0, .42], size: [.04, .34, .015], bevel: 0 });
    B.color(C.hat).ellipsoid({ at: [-.55, .1, .5], radius: [.04, .04, .025], rings: 2, seg: 5 }); }
  B.color(C.timberDark).box({ at: [.42, .2, .3], size: [.02, .02, .3], bevel: 0 }); B.color(C.timberDark).box({ at: [.6, .2, .58], size: [.2, .015, .015], bevel: 0 });
  for (let i = 0; i < R.stones; i++) B.bone("stone" + i).color(i % 2 ? C.stone : C.stoneDark).box({ at: [0, 0, 0], size: [.1, .07, .05], bevel: .15 });
  // its wings: a long amber membrane each, veined (shown only as its wing cases open)
  for (const side of SIDES) { B.bone(side < 0 ? "wingL" : "wingR").color(C.wing).slab({ at: [0, 0, 0], F: [-1, 0, 0], U: [0, side, 0], thick: .012, points: [[0, 0], [.6, .12], [1.2, .32], [1.1, .48], [.5, .3], [0, .12]] }); }
  // a block on its trowel (Block Hurl)
  B.bone("carry").color(C.stone).box({ at: [0, 0, 0], size: [.16, .13, .11], bevel: .15 });
  // the legs: an upper bone out and up to the knee, a lower one down to the foot
  for (const side of SIDES) for (let i = 0; i < 3; i++) {
    B.bone(legName(side, i, "hip")).color(C.leg).box({ at: [0, side * R.upper / 2, .06], size: [.07, R.upper / 2, .06], bevel: .2 });
    B.bone(legName(side, i, "shin")).color(C.leg).box({ at: [0, side * .06, -R.lower / 2], size: [.055, .05, R.lower / 2], bevel: .2, taper: -.2 });
    if (tier === "full") B.color(C.shellDark).box({ at: [0, side * .08, -R.lower], size: [.07, .06, .03], bevel: 0 }); }
  // the foreleg and the trowel
  B.bone("arm").color(C.leg).box({ at: [R.armLen / 2, 0, 0], size: [R.armLen / 2, .06, .06], bevel: .2 });
  B.bone("trowel").color(C.haft).box({ at: [.06, 0, 0], size: [.06, .03, .03], bevel: 0 });
  B.color(C.trowel).slab({ at: [.1, 0, 0], F: [1, 0, 0], U: [0, 1, 0], thick: .025, points: [[0, -.04], [.22, -.2], [.46, 0], [.22, .2], [0, .04]] });
  // the boulder of its own blocks
  B.bone("boulder").color(C.stoneDark).ellipsoid({ at: [0, 0, 0], radius: [R.boulder, R.boulder, R.boulder], rings: T.rings, seg: T.seg });
  if (tier !== "low") for (let i = 0; i < 5; i++) { const a = i * 1.26, b = (i % 2 ? .35 : -.25); B.color(C.stone).box({ at: [Math.cos(a) * R.boulder * .82 * Math.cos(b), Math.sin(a) * R.boulder * .82 * Math.cos(b), Math.sin(b) * R.boulder * .82], size: [.16, .16, .1], bevel: .1, F: [Math.cos(a), Math.sin(a), 0] }); }
  return B.done();
}
const MESHES = { full: null, balanced: null, low: null };
export function wallMesh(tier = "full") { return MESHES[tier] ||= buildWallMesh(tier); }

export function createWallTrack() {
  return {
    pose: createPose(WALL_SKELETON), yaw: NaN, at: NaN, hp: NaN, hitAt: -Infinity, deathAt: null, x: 0, y: 0, z: 0,
    frame: { kind: "wallwright", tier: "full", mesh: null, skin: null, boneCount: WALL_SKELETON.count, alpha: 1, hit: 0, emitK: new Float32Array(4), emitA: new Float32Array(4),
      x: 0, y: 0, z: 0, yaw: 0, scale: 1, shadow: 1, air: 0, feet: new Float64Array(4), phase: "", contact: 0, cloud: false },
  };
}
const ease = (cur, want, k) => cur + Math.atan2(Math.sin(want - cur), Math.cos(want - cur)) * k;
export function sampleWall(tr, e, env) {
  const now = env.now, reduce = !!env.reduce, S = Math.max(.25, Math.min(5, Number(env.scale) || 1)), P = tr.pose;
  const gapMs = Number.isFinite(tr.at) ? now - tr.at : Infinity, dt = Number.isFinite(gapMs) ? Math.min(.1, Math.max(0, gapMs / 1000)) : 0; tr.at = now;
  const dead = !!env.dead; if (dead && tr.deathAt == null) tr.deathAt = now; if (!dead) { tr.deathAt = null; tr.x = env.x; tr.y = env.y; tr.z = env.z; }
  const death = tr.deathAt == null ? 0 : (now - tr.deathAt) / R.deathMs; if (death >= 1) return null;
  const h = wallHeading(e), want = Math.atan2(h.y, h.x); if (!Number.isFinite(tr.yaw)) tr.yaw = want; tr.yaw = ease(tr.yaw, want, dt > 0 ? Math.min(1, dt * R.turnRate) : 1);
  if (!dead && Number.isFinite(tr.hp) && e.hp < tr.hp) tr.hitAt = now; tr.hp = e.hp; const hT = (now - tr.hitAt) / 1000, hit = hT < R.hitMs / 1000 ? kick(hT, 18, 10) : 0;
  const lift = Math.max(0, Number(e.wallLift) || 0) * R.levelZ, bob = reduce || dead ? 0 : Math.sin(now / 260) * R.bob, sink = dead ? span(death, 0, .6) * .3 : 0;
  resetPose(P); setEuler(P, BI.root, tr.yaw, 0, 0); P.scl[BI.root] = S; resolveBone(P, BI.root, tr.x, tr.y, env.z + lift);
  const dazed = e.wallState === "dazed", tilt = dazed && !reduce ? Math.sin(now / 160) * .08 : 0;
  setOffset(P, BI.body, 0, 0, bob - sink); /* (an offset from its bind place) */ setEuler(P, BI.body, 0, hit * .05 + (e.wallState === "charge" ? .12 : 0), tilt); resolveBone(P, BI.body);
  setEuler(P, BI.head, dazed && !reduce ? Math.sin(now / 130) * .25 : 0, (Number(e.wallTrowel) || 0) * -.1, 0); resolveBone(P, BI.head);
  resolveBone(P, BI.hod);
  const shown = Math.ceil(Math.max(0, Math.min(WALL.hod.max, Number(e.wallHod) || 0)) / WALL.hod.max * R.stones);
  for (let i = 0; i < R.stones; i++) { P.scl[BI["stone" + i]] = i < shown && !dead ? 1 : .001; resolveBone(P, BI["stone" + i]); }
  // the tripod: legs 0 and 2 of one side with 1 of the other swing together, by the tiles walked
  const still = reduce || dead || dazed, step = Number(e.wallStep) || 0;
  for (const side of SIDES) for (let i = 0; i < 3; i++) {
    const ph = step * R.step + ((i + (side > 0 ? 1 : 0)) % 2 ? Math.PI : 0), sw = still ? 0 : Math.sin(ph), up = still ? 0 : Math.max(0, Math.cos(ph));
    const hip = BI[legName(side, i, "hip")], shin = BI[legName(side, i, "shin")];
    setEuler(P, hip, sw * R.stride * side * -1 + (i - 1) * .25 * side, 0, side * (.35 + up * R.lift)); resolveBone(P, hip);
    setEuler(P, shin, 0, 0, side * (-.55 - up * R.lift * .6 + (dead ? .6 : 0))); resolveBone(P, shin); }
  // the foreleg: the trowel up through a windup, out in front
  const raise = clamp01(Math.max(Number(e.wallTrowel) || 0, (Number(e.wallCarry) || 0) * 1.3));
  setEuler(P, BI.arm, -.2, -raise * R.raise, 0); resolveBone(P, BI.arm); setEuler(P, BI.trowel, .3, raise * .4, 0); resolveBone(P, BI.trowel);
  // its wings (the bind: folded back along its sides; opening, they swing out and up, beating in flight)
  const wings = clamp01(Number(e.wallWings) || 0), beat = reduce ? 0 : e.wallState === "fly" ? Math.sin(now / 28) * .35 : Math.sin(now / 90) * .1 * wings;
  for (const side of SIDES) { const b = BI[side < 0 ? "wingL" : "wingR"]; setEuler(P, b, side * wings * .9, -wings * .5, side * (wings * .6 + beat)); P.scl[b] = wings > .04 && !dead ? 1 : .001; resolveBone(P, b); }
  const carry = clamp01(Number(e.wallCarry) || 0); P.scl[BI.carry] = carry > .05 && !dead ? 1 : .001; resolveBone(P, BI.carry);
  const boulder = clamp01(Number(e.wallBoulder) || 0), roll = e.wallState === "charge" && !reduce ? -step * 2 : 0;
  setOffset(P, BI.boulder, 0, 0, 0); setEuler(P, BI.boulder, 0, roll, 0); P.scl[BI.boulder] = boulder > .02 && !dead ? .5 + .5 * boulder : .001; resolveBone(P, BI.boulder);
  writeSkin(P);
  const F = tr.frame, life = dead ? 1 - span(death, .5, 1) : 1, burn = dead ? .2 : dazed ? .6 : e.pack?.attack ? 1.35 : 1.1;
  F.emitK[0] = life * burn * (reduce ? 1 : .92 + .08 * Math.sin(now / 90)); F.emitK[1] = e.wallPhase === 2 || dead ? 0 : (reduce ? .9 : .8 + .2 * Math.sin(now / 170 + 1.3)); F.emitK[2] = 0; F.emitK[3] = 0;
  F.emitA[0] = 1; F.emitA[1] = e.wallPhase === 2 ? 0 : life; F.emitA[2] = 0; F.emitA[3] = 0;
  F.tier = env.tier || "full"; F.mesh = wallMesh(F.tier); F.skin = P.skin; F.alpha = life;
  F.hit = Math.max(0, Math.min(1, Number(e.hitFlash) || 0)) * .8 + Math.max(0, hit) * .4;
  F.x = tr.x; F.y = tr.y; F.z = env.z + lift; F.yaw = tr.yaw; F.scale = S; F.air = lift > .05 ? 1 : 0; F.shadow = 1; F.phase = e.pack?.attack ? `${e.pack.attack}:${e.pack.phase}` : dead ? "death" : e.wallState || "walk";
  F.contact = 0; F.cloud = false;
  return F;
}
// Its throws in Close View (close-view.ts hands its card helper): sentries' bolts as bright darts at a pillbox's height, stones and gobs of
// mortar on their arcs. At most WALL_CAPS' own pools. Reduced motion: steady.
export function drawWallCloseFx(enemies, card, reduce = false, now = 0) {
  const Cd = R.cards;
  for (const e of enemies || []) {
    if (e.kind !== "wallwright" || e.dead || !e.wallFx) continue; const F = e.wallFx;
    for (const q of F.bolts) { if (!q.on) continue; const m = Math.hypot(q.vx, q.vy) || 1; for (let i = 0; i < 3; i++) { const k = i * .14; card(q.x + .5 - q.vx / m * k, q.y + .62 - q.vy / m * k, .5, .58, .05, 11, 1 - i * .25, i ? Cd.bolt : q.shot ? Cd.shot : Cd.boltHot, 0); } }
    for (const q of F.stones) { if (!q.on) continue; const k = Math.min(1, q.t / q.life), x = q.x0 + (q.x1 - q.x0) * k + .5, y = q.y0 + (q.y1 - q.y0) * k + .62, z = Math.sin(Math.PI * k) * q.h + .2, r = q.big ? .26 : .14; card(x, y, z - r * .85, z + r * .85, r, 11, 1, Cd.stone, 0); }
    // its charges: a dark charge with a spark on its fuse (blinking red as it runs out), riding on her when stuck; a fuse on each charge block
    for (const q of F.blasts || []) { if (!q.on || q.air > 0 || (!q.lit && q.kind !== "prox")) continue; const hot = q.lit && q.warn < .6 && (reduce || Math.sin(now / 40) > 0), z = q.stuck ? .9 : q.kind === "prox" || q.kind === "timed" ? .5 : .12;
      // (cards are light: a dark charge drew nothing, so the charge reads as a hot red glow, quickening as its fuse runs down)
      if (q.kind !== "prox" && q.kind !== "timed") { const k = q.lit ? Math.max(0, Math.min(1, 1 - q.warn / Math.max(.01, q.total || 1))) : 0, beat = reduce ? 1 : .7 + .3 * Math.sin(now / (90 - 50 * k)); card(q.x + .5, q.y + .62, z - Cd.glowR, z + Cd.glowR, Cd.glowR, 11, (.45 + .5 * k) * beat, Cd.glow, 0); }
      card(q.x + .5, q.y + .62, z + .1, z + .18, .06, 11, 1, hot ? Cd.blink : Cd.fuse, 1); }
    for (const q of F.patches) { if (!q.on || reduce) continue; const a = now / 900 + q.x; card(q.x + .5 + Math.cos(a) * .2, q.y + .62 + Math.sin(a) * .2, .02, .08, .12, 11, .5, Cd.mortar, 0); }
  }
}
export const wallBone = (tr, name) => { const i = BI[name]; return [tr.pose.wp[i * 3], tr.pose.wp[i * 3 + 1], tr.pose.wp[i * 3 + 2]]; };
