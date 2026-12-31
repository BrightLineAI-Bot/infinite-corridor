// The Kitefather in Close View (Tim, 2026-12-28; design catalogue M4; reworked the same day: "a spider with a lighthouse on its back")
// on the shared beast rig. Mostly it reads as a lighthouse: a tower banded cream and rust red on a low dark carapace, an iron gallery
// round the lantern room, lit glass behind its bars, a dark lens in the glass facing forward (the "kite hole" its silk and tethers leave
// from), a domed cap and a finial. Under it, a spider: eight spindly legs of three jointed segments each (a thigh rising to a high knee,
// a long shin down, a short foot), stepping in two alternating sets of four. Its spider face (a dark head, eight red eyes, two pale
// fangs) is shut away behind a stone visor at the carapace's front and shows only while it bites (e.kiteFace: the visor swings up and
// the face comes forward). Its four silk kites are bones of its own skeleton (a diamond of silk on a dark cross-spine with steel edges,
// each its own colour), placed each frame where the game has them (kitefather.ts e.kiteFx.kites). A feral kite tumbles; one blown away
// shrinks as it fades. Grounded, it slumps, the tower leans, its lamp goes dark and its legs thrash at its sides. Emissive channels:
// 0 the lamp's glass and lens, 1 the kites' steel edges, 2 a feral kite (red), 3 its eyes. The tethers, the Web Shot's globs and
// threads, the web patches, her web and the Tether Echo's lines stand up as cards (drawKiteCloseFx); its marks are on the floor the
// standard view's ground pass paints. It reads only the pose contract: nothing here changes timing, damage, reach or targeting.
// Reduced motion: no sway, no tumble, no flicker, the legs' thrash held small.
import { defineSkeleton, createPose, resetPose, setEuler, setOffset, resolveBone, writeSkin, meshBuilder, kick, span, aimWorld } from "./close-view-beast-rig.js?v=r1550-5ac5f69e92a3";
import { KITE_KIND, kiteHeading, kiteTetherPoints, KITE } from "./kitefather.js?v=r1550-5ac5f69e92a3";

const f = Object.freeze;
export const KITE_CV = f({
  closeViewScale: 1, deathMs: 1100, turnRate: 3, hitMs: 300,
  // the carapace (an ellipsoid, radii f, r, u, its centre's height) and the abdomen behind it; the tower on its back: where it stands
  // (f, height), its rings [height, radius] (bands cream and red in turn), the gallery, lantern room, cap and finial (tiles)
  carapace: f([.72, .6, .26, .4]), abdomen: f([-.5, .52, .46, .3, .44]),
  tower: f({ at: f([-.06, .52]), rings: f([[0, .46], [.28, .43], [.56, .4], [.84, .37], [1.12, .34], [1.38, .32]]), gallery: f([.44, .05]), glass: f([.27, .26]), cap: f([.33, .16]), finial: .1, lens: f([.13, .06]) }),
  // the legs: hips round the carapace's rim (f of each pair front to back, `side` out), each pair's splay from straight ahead (deg),
  // the three segments' lengths and their angles from level (deg: + up), the gait's lift and swing, the grounded thrash
  hips: f([.36, .14, -.1, -.32]), hipSide: .42, hipUp: .38, splay: f([38, 72, 104, 138]), seg: f([.62, .8, .3]), angle: f([56, -68, -42]), legR: f([.05, .04, .026]),
  gait: f({ lift: 22, swing: 9 }), thrash: f({ lift: 34, swing: 26, rate: 16, quiet: .15 }),
  // the visor (a plate hung at the carapace's front, its hinge height and half size), how far it swings up open; the face's place
  visor: f({ at: f([.66, 0, .5]), size: f([.05, .26, .17]), open: 2.75 }), face: f({ at: f([.6, 0, .38]), grow: 1.25, rear: .42, pitch: .24, lift: .16 }),
  // the Bite rears it up (`rear` the face's rise, `pitch` the body's rock back, `lift` its rise, tiles and rad): from behind her the face
  // showed only round her back; reared, its eyes and fangs come over her head
  near: f({ at: 1.7, min: .62 }), // a kite nearer her than `at` tiles shrinks toward `min` (the Tangle's ring closed on her hid her behind four kites)
  kite: f({ h: .62, w: .44, thick: .02 }),
  tiers: f({ full: f({ seg: 16 }), balanced: f({ seg: 10 }), low: f({ seg: 7 }) }),
  cards: f({ tether: 0xffe7a0, tetherHot: 0xfff8e0, hot: 0xffb070, echo: 0xffe0a0, perTether: 36, perTile: 6, minTether: 8, perLine: 10,
    silk: 0xf4f6ff, silkDim: 0xc8d0e0, thread: 0xe8ecf8, glob: 6, patchSpokes: 8, patchRings: 2, web: 0xf0f4ff,
    // the lamp's halo round the lantern room (its height over its feet, half size, alpha at rest and at the flash) and Stuck's bands of
    // silk wound round her (how many, their half width, from and to heights)
    halo: 0xffd890, haloZ: 2.08, haloR: .5, haloA: f([.32, .95]), bands: 5, bandW: .5, bandH: .06, bandZ: f([.12, 1.02]) }), // (bandW wider than her, so its ends show either side of her)
});
const R = KITE_CV, K = R.kite;
const PAIRS = 4, LEGS = 8;
const THIGHS = Array.from({ length: LEGS }, (_, i) => `thigh${i}`), SHINS = Array.from({ length: LEGS }, (_, i) => `shin${i}`), FEET = Array.from({ length: LEGS }, (_, i) => `foot${i}`), KITES = ['kite0', 'kite1', 'kite2', 'kite3'];
const legSide = (i) => i < PAIRS ? 1 : -1, legPair = (i) => i % PAIRS;
export const KITE_SKELETON = defineSkeleton([
  { name: 'root', parent: null, at: [0, 0, 0] },
  { name: 'body', parent: 'root', at: [0, 0, 0] },
  { name: 'tower', parent: 'body', at: [R.tower.at[0], 0, R.tower.at[1]] },
  { name: 'visor', parent: 'body', at: [...R.visor.at] },
  { name: 'face', parent: 'body', at: [...R.face.at] },
  ...THIGHS.map((name, i) => ({ name, parent: 'body', at: [R.hips[legPair(i)], legSide(i) * R.hipSide, R.hipUp] })),
  ...SHINS.map((name, i) => ({ name, parent: THIGHS[i], at: [R.seg[0], 0, 0] })),
  ...FEET.map((name, i) => ({ name, parent: SHINS[i], at: [R.seg[1], 0, 0] })),
  ...KITES.map((name) => ({ name, parent: 'root', at: [0, 0, 0] })),
]);
const BI = KITE_SKELETON.index, E_LAMP = 1, E_EDGE = 2, E_FERAL = 3, E_EYE = 4;
const C = f({ chitin: 0x2e2a28, chitinLit: 0x4a4440, rim: 0x5c5650, cream: 0xe6dcc4, red: 0xa3352c, redDark: 0x7a2620, iron: 0x26282c, ironLight: 0x5a5e66, glass: 0xffe7a0, lens: 0x16120c, lensGlow: 0xfff2c0,
  leg: 0x3a3532, legLight: 0x6a625a, knee: 0x8a8076, visor: 0x6c6a64, visorDark: 0x45443f, head: 0x3a1c18, eye: 0xff3a2a, fang: 0xe8dcc0,
  spine: 0x2b2118, edge: 0xe6eef4, feral: 0xff4a3a, silk: f([0x2fa8a0, 0xe8a23a, 0xc8423e, 0x6a5ab0]), silkLight: f([0x8fe0d6, 0xffd98a, 0xff8f80, 0xb4a6ff]) });
const UP = f({ F: [0, 0, 1], U: [1, 0, 0] }); // a lathe stood upright
function buildKiteMesh(tier) {
  const T = R.tiers[tier] || R.tiers.full, detail = tier === 'full' ? 1 : tier === 'low' ? .4 : .7, B = meshBuilder(KITE_SKELETON, detail), seg = T.seg, low = tier === 'low';
  // the carapace and the abdomen behind it: dark chitin, a paler rim band round the carapace
  const [cf, cr, cu, cz] = R.carapace, [af, ar, aw, ah, az] = R.abdomen;
  B.bone('body').color(C.chitin).ellipsoid({ at: [0, 0, cz], radius: [cf, cr, cu], seg, rings: 5 });
  B.color(C.chitinLit).ellipsoid({ at: [af, 0, az], radius: [ar, aw, ah], seg, rings: 5 });
  if (!low) { B.color(C.rim).lathe({ ...UP, at: [0, 0, 0], rings: [[cz - .02, cr * .99], [cz + .03, cr * .97]], seg, minSeg: 8, rs: 1, us: cf / cr, caps: false }); }
  // the tower: bands cream and red in turn, a dark doorway and a window, the gallery, the lantern room (lit glass, iron bars, the
  // dark lens facing forward with its glowing ring), the domed cap and the finial
  const W = R.tower, rings = W.rings, top = rings.at(-1)[0];
  for (let i = 0; i + 1 < rings.length; i++) B.bone('tower').color(i % 2 ? C.red : C.cream).lathe({ ...UP, at: [0, 0, 0], rings: [rings[i], rings[i + 1]], seg, minSeg: 8, caps: i === 0 });
  B.color(C.iron).box({ at: [rings[1][1] * .96, 0, .28], F: [1, 0, 0], size: [.02, .07, .09], bevel: 0 }); if (!low) B.box({ at: [-rings[3][1] * .96, 0, .62], F: [1, 0, 0], size: [.02, .05, .06], bevel: 0 });
  const [gr, gh] = W.gallery, [glr, glh] = W.glass, [cpr, cph] = W.cap, z1 = top, z2 = z1 + gh, z3 = z2 + glh;
  B.color(C.iron).lathe({ ...UP, at: [0, 0, 0], rings: [[z1, gr], [z2, gr]], seg, minSeg: 8 });
  B.color(C.glass, E_LAMP).lathe({ ...UP, at: [0, 0, 0], rings: [[z2, glr], [z3, glr]], seg: 8, minSeg: 6, smooth: false, caps: false });
  B.color(C.iron); const bars = low ? 4 : 8; for (let i = 0; i < bars; i++) { const a = (i + .5) / bars * Math.PI * 2; B.box({ at: [Math.cos(a) * glr * 1.02, Math.sin(a) * glr * 1.02, z2 + glh / 2], size: [.016, .016, glh / 2], bevel: 0 }); }
  if (!low) for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; B.box({ at: [Math.cos(a) * gr * .96, Math.sin(a) * gr * .96, z2 + .05], size: [.012, .012, .05], bevel: 0 }); } // the gallery's railing
  const [lr, ld] = W.lens; B.color(C.lens).lathe({ F: [1, 0, 0], U: [0, 0, 1], at: [glr * .9, 0, z2 + glh * .5], rings: [[0, lr], [ld, lr * .8]], seg: 8, minSeg: 6 });
  B.color(C.lensGlow, E_LAMP).lathe({ F: [1, 0, 0], U: [0, 0, 1], at: [glr * .9 + ld + .002, 0, z2 + glh * .5], rings: [[0, lr * .9], [.004, lr * .55]], seg: 8, minSeg: 6, caps: false });
  B.color(C.red).lathe({ ...UP, at: [0, 0, 0], rings: [[z3, cpr], [z3 + cph * .55, cpr * .7], [z3 + cph, 0]], seg, minSeg: 8 });
  B.color(C.ironLight).box({ at: [0, 0, z3 + cph + R.tower.finial / 2], size: [.016, .016, R.tower.finial / 2], bevel: 0 });
  // the visor: a stone plate hung from its hinge, two rivets
  const [vf, vr, vu] = R.visor.size; B.bone('visor').color(C.visor).box({ at: [vf, 0, -vu], size: [vf, vr, vu], bevel: .3, taper: .15 });
  if (!low) { B.color(C.visorDark).box({ at: [vf * 2.1, 0, -vu * 1.05], size: [.008, vr * .92, .012], bevel: 0 }); }
  // the face behind it: a dark head, eight red eyes (two great ones), two pale fangs curving down
  B.bone('face').color(C.head).ellipsoid({ at: [0, 0, 0], radius: [.22, .26, .19], seg: low ? 6 : 9, rings: 4 });
  B.color(C.eye, E_EYE); const eyes = [[.19, .08, .07, .055], [.19, -.08, .07, .055], [.17, .17, .1, .032], [.17, -.17, .1, .032], [.13, .11, .16, .026], [.13, -.11, .16, .026], [.18, .04, .15, .022], [.18, -.04, .15, .022]];
  for (const [ef, er, eu, rr] of low ? eyes.slice(0, 2) : eyes) B.ellipsoid({ at: [ef, er, eu], radius: [rr * .6, rr, rr], seg: 5, rings: 2 });
  B.color(C.fang); for (const s of [1, -1]) B.lathe({ F: [.35, s * -.12, -1], U: [1, 0, 0], at: [.17, s * .08, -.08], rings: [[0, .035], [.16, 0]], seg: 5, minSeg: 4 });
  // the legs: thigh, shin and foot, each a tapering spindle along its bone's f, a knob at each joint
  for (let i = 0; i < LEGS; i++) { const [l1, l2, l3] = R.seg, [r1, r2, r3] = R.legR;
    const sp = { F: [1, 0, 0], U: [0, 0, 1], seg: low ? 4 : 6, minSeg: 4, smooth: true };
    B.bone(THIGHS[i]).color(C.leg).lathe({ ...sp, at: [0, 0, 0], rings: [[-r1 * .5, r1 * .8], [l1 * .45, r1 * 1.15], [l1, r1 * .8]] }); if (!low) B.color(C.knee).ellipsoid({ at: [l1, 0, 0], radius: [r1 * 1.2, r1 * 1.2, r1 * 1.2], seg: 5, rings: 2 });
    B.bone(SHINS[i]).color(C.legLight).lathe({ ...sp, at: [0, 0, 0], rings: [[0, r2], [l2 * .3, r2 * 1.1], [l2, r2 * .6]] }); if (!low) B.color(C.knee).ellipsoid({ at: [l2, 0, 0], radius: [r2 * .9, r2 * .9, r2 * .9], seg: 4, rings: 2 });
    B.bone(FEET[i]).color(C.leg).lathe({ ...sp, at: [0, 0, 0], rings: [[0, r3], [l3, 0]] }); }
  // the kites: a diamond of silk in the bone's (f, u) plane, a lighter upper panel, the cross-spine, steel edges
  for (let i = 0; i < 4; i++) { const h = K.h, w = K.w; B.bone(KITES[i]).color(C.silk[i]).slab({ at: [0, 0, 0], points: [[0, -h * .8], [w, h * .2], [0, h], [-w, h * .2]], thick: K.thick });
    B.color(C.silkLight[i]).slab({ at: [0, .004, 0], points: [[w * .9, h * .2], [0, h * .95], [-w * .9, h * .2]], thick: K.thick * .5 });
    B.color(C.spine).box({ at: [0, 0, h * .1], size: [.012, .02, h * .9], bevel: 0 }); B.box({ at: [0, 0, h * .2], size: [w * .95, .02, .012], bevel: 0 });
    B.color(C.edge, E_EDGE); const E = [[0, -h * .8], [w, h * .2], [0, h], [-w, h * .2]]; for (let k = 0; k < 4; k++) { const [a0, b0] = E[k], [a1, b1] = E[(k + 1) % 4], L = Math.hypot(a1 - a0, b1 - b0) / 2; B.box({ at: [(a0 + a1) / 2, 0, (b0 + b1) / 2], F: [(a1 - a0) / (2 * L), 0, (b1 - b0) / (2 * L)], U: [0, 1, 0], size: [L, .016, .012], bevel: 0 }); }
    if (!low) { B.color(C.feral, E_FERAL).box({ at: [0, .02, h * .05], size: [w * .3, .006, h * .3], bevel: 0 }); } }
  return B.done();
}
const MESHES = { full: null, balanced: null, low: null };
export function kiteMesh(tier = 'full') { return MESHES[tier] ||= buildKiteMesh(tier); }

export function createKiteTrack() {
  return { pose: createPose(KITE_SKELETON), yaw: NaN, at: NaN, hp: NaN, hitAt: -Infinity, deathAt: null, x: 0, y: 0, z: 0, slump: 0,
    frame: { kind: KITE_KIND, tier: 'full', mesh: null, skin: null, boneCount: KITE_SKELETON.count, alpha: 1, hit: 0, emitK: new Float32Array(4), emitA: new Float32Array(4),
      x: 0, y: 0, z: 0, yaw: 0, scale: 1, shadow: 1, air: 0, feet: new Float64Array(4), phase: '', contact: 0, cloud: false } };
}
const ease = (cur, want, k) => cur + Math.atan2(Math.sin(want - cur), Math.cos(want - cur)) * k;
const DEG = Math.PI / 180;
// A world direction from body-frame components (the body's resolved columns; its scale divided out by aimWorld's normalising).
function bodyDir(P, df, dr, du, out) { const W = P.wr, o = BI.body * 9; out[0] = W[o] * df + W[o + 3] * dr + W[o + 6] * du; out[1] = W[o + 1] * df + W[o + 4] * dr + W[o + 7] * du; out[2] = W[o + 2] * df + W[o + 5] * dr + W[o + 8] * du; return out; }
const DIR = new Float64Array(3), UPW = new Float64Array(3);
// One leg's three segments aimed along the planar splay `psi` (rad from straight ahead, toward its side) at angles a1, a2, a3 from level.
function aimLeg(P, i, psi, a1, a2, a3) {
  const s = legSide(i), of = Math.cos(psi), orr = s * Math.sin(psi); bodyDir(P, 0, 0, 1, UPW);
  for (const [bone, a] of [[THIGHS[i], a1], [SHINS[i], a2], [FEET[i], a3]]) { const c = Math.cos(a), sn = Math.sin(a); bodyDir(P, of * c, orr * c, sn, DIR); aimWorld(P, BI[bone], 0, DIR[0], DIR[1], DIR[2], UPW[0], UPW[1], UPW[2]); resolveBone(P, BI[bone]); }
}
export function sampleKite(tr, e, env) {
  const now = env.now, reduce = !!env.reduce, S = Math.max(.25, Math.min(5, Number(env.scale) || 1)), P = tr.pose;
  const gapMs = Number.isFinite(tr.at) ? now - tr.at : Infinity, dt = Number.isFinite(gapMs) ? Math.min(.1, Math.max(0, gapMs / 1000)) : 0; tr.at = now;
  const dead = !!env.dead; if (dead && tr.deathAt == null) tr.deathAt = now; if (!dead) { tr.deathAt = null; tr.x = env.x; tr.y = env.y; tr.z = Number(env.z) || 0; }
  const death = tr.deathAt == null ? 0 : (now - tr.deathAt) / R.deathMs; if (death >= 1) return null;
  const grounded = (Number(e.kiteGrounded) || 0) > 0 || dead, h = kiteHeading(e); let want = Math.atan2(h.y, h.x); if (env.target && !dead && !grounded) { const tx = env.target.x - e.x, ty = env.target.y - e.y; if (Math.hypot(tx, ty) > .2) want = Math.atan2(ty, tx); }
  if (!Number.isFinite(tr.yaw)) tr.yaw = want; tr.yaw = ease(tr.yaw, want, dt > 0 ? Math.min(1, dt * R.turnRate) : 1); const yaw = tr.yaw;
  if (!dead && Number.isFinite(tr.hp) && e.hp < tr.hp) tr.hitAt = now; tr.hp = e.hp; const hT = (now - tr.hitAt) / 1000, hit = hT < R.hitMs / 1000 ? kick(hT, 18, 10) : 0;
  tr.slump += ((grounded ? 1 : 0) - tr.slump) * (dt > 0 ? Math.min(1, dt * 6) : 1); const sl = tr.slump, face = Math.max(0, Math.min(1, Number(e.kiteFace) || 0));
  resetPose(P); setEuler(P, BI.root, yaw, 0, 0); P.scl[BI.root] = S; resolveBone(P, BI.root, tr.x, tr.y, tr.z);
  const t = now / 1000, gait = (Number(e.kiteStep) || 0) * 4.2, breathe = reduce ? 0 : Math.sin(t * 1.6) * .012;
  // the body: lower when grounded, rocked back as its visor opens, a flinch when struck
  setOffset(P, BI.body, -face * .05, 0, -sl * .2 + breathe + face * R.face.lift); setEuler(P, BI.body, 0, hit * .05 - face * R.face.pitch + sl * .06, sl * .08 + (dead ? span(death, 0, .5) * .35 : 0)); resolveBone(P, BI.body);
  setEuler(P, BI.tower, 0, -face * .08, sl * .32 + (reduce ? 0 : Math.sin(t * .9) * .01)); resolveBone(P, BI.tower);
  setEuler(P, BI.visor, 0, -face * R.visor.open, 0); resolveBone(P, BI.visor);
  setOffset(P, BI.face, face * .12, 0, face * R.face.rear); P.scl[BI.face] = Math.max(.001, face * R.face.grow); resolveBone(P, BI.face);
  // eight legs: two sets of four stepping in turn; grounded they thrash
  const G = R.gait, Th = R.thrash, fl = (Number(e.kiteFlail) || 0) * Th.rate, k = reduce ? Th.quiet : 1;
  for (let i = 0; i < LEGS; i++) { const j = legPair(i), set = (j + (legSide(i) > 0 ? 0 : 1)) % 2, ph = reduce ? 0 : Math.sin(gait + set * Math.PI), lift = Math.max(0, ph) * (1 - sl);
    const th = sl > .01 ? Math.sin(fl + i * 1.7) * k * sl : 0, th2 = sl > .01 ? Math.cos(fl * 1.3 + i * 2.3) * k * sl : 0;
    const psi = (R.splay[j] + ph * G.swing * (1 - sl) + th2 * Th.swing) * DEG, a1 = (R.angle[0] + lift * G.lift + th * Th.lift - sl * 18) * DEG, a2 = (R.angle[1] - lift * G.lift * .5 + th * Th.lift * .6 + sl * 10) * DEG, a3 = (R.angle[2] + lift * 10) * DEG;
    aimLeg(P, i, psi, a1, a2, a3); }
  // the kites, where the game has them, in the root's frame; each turned to face the anchor, tumbling when feral
  const cy = Math.cos(yaw), sy = Math.sin(yaw), Kf = e.kiteFx?.kites;
  for (let i = 0; i < 4; i++) { const q = Kf?.[i], b = BI[KITES[i]];
    if (!q || dead || (q.st === 'gone' && q.fade >= 1)) { P.scl[b] = .001; resolveBone(P, b); continue; }
    const wx = (q.x - e.x) / S, wy = (q.y - e.y) / S, z = Math.max(.2, Number(q.z) || 0) / S; setOffset(P, b, wx * cy + wy * sy, -wx * sy + wy * cy, z - K.h * .1);
    const fc = Math.atan2(e.y - q.y, e.x - q.x) - yaw + Math.PI / 2, tumble = reduce ? 0 : q.st === 'feral' ? Math.sin(q.spin) * .9 : Math.sin(t * 1.3 + i * 1.9) * .12;
    const Nr = R.near, tgt = env.target, near = tgt ? Math.min(1, Math.max(Nr.min, Math.hypot(q.x - tgt.x, q.y - tgt.y) / Nr.at)) : 1;
    setEuler(P, b, fc, q.mode === 'strafe' || q.mode === 'dive' ? .7 : -.15, tumble); P.scl[b] = (q.st === 'gone' ? Math.max(.001, 1 - q.fade) : 1) * near; resolveBone(P, b); }
  writeSkin(P);
  const F = tr.frame, life = dead ? 1 - span(death, .4, 1) : 1, lamp = grounded ? 0 : Math.min(1, .45 + (Number(e.kiteLamp) || 0) * .9), feral = Kf?.some((q) => q.st === 'feral') ? 1 : 0;
  F.emitK[0] = life * (.4 + lamp * 1.6) * (reduce ? 1 : 1 + .05 * Math.sin(now / 240)); F.emitK[1] = life * .8; F.emitK[2] = life * (feral ? 1.2 : 0); F.emitK[3] = life * face * 1.8;
  F.emitA[0] = 1; F.emitA[1] = 1; F.emitA[2] = 1; F.emitA[3] = 1;
  F.tier = env.tier || 'full'; F.mesh = kiteMesh(F.tier); F.skin = P.skin; F.alpha = life;
  F.hit = Math.max(0, Math.min(1, Number(e.hitFlash) || 0)) * .8 + Math.max(0, hit) * .4;
  F.x = tr.x; F.y = tr.y; F.z = tr.z; F.yaw = yaw; F.scale = S; F.air = 0; F.shadow = 1; F.phase = e.pack?.attack ? `${e.pack.attack}:${e.pack.phase}` : dead ? 'death' : grounded ? 'grounded' : 'move';
  F.contact = 0; F.cloud = false;
  return F;
}
const TP = new Float64Array(9);
// The tethers and the Tether Echo's lines in Close View (close-view.ts hands its card helper): each tether as a row of cards along its
// sagging curve from the lamp to its kite (the reeled one brighter and wider, a worn one flickering amber), `perTile` a tile of its
// length (`minTether`..`perTether`); the Echo's lines low over the ground, `perLine` a line. Reduced motion: steady.
export function drawKiteCloseFx(enemies, card, reduce = false, now = 0, game = null) {
  const Cd = R.cards;
  for (const e of enemies || []) {
    if (e.kind !== KITE_KIND || e.dead || !e.kiteFx) continue; const reel = e.pack?.attack === 'kiteReel' ? e.pack.data?.k0 : -1;
    for (const k of e.kiteFx.kites) { if (k.st !== 'fly') continue; kiteTetherPoints(e, k, TP); const hot = k.slot === reel, worn = k.max > 0 ? 1 - k.hp / k.max : 0, n = Math.max(Cd.minTether, Math.min(Cd.perTether, Math.ceil(Math.hypot(k.x - e.x, k.y - e.y, k.z - TP[2]) * Cd.perTile)));
      for (let i = 1; i < n; i++) { const u = i / n, a = (1 - u) * (1 - u), b = 2 * (1 - u) * u, c = u * u, cx = 2 * TP[3] - (TP[0] + TP[6]) / 2, cyy = 2 * TP[4] - (TP[1] + TP[7]) / 2, cz = 2 * TP[5] - (TP[2] + TP[8]) / 2;
        const x = a * TP[0] + b * cx + c * TP[6] + .5, y = a * TP[1] + b * cyy + c * TP[7] + .62, z = a * TP[2] + b * cz + c * TP[8], flick = worn > .5 && !reduce && Math.sin(now / 60 + k.slot + i) > .3;
        card(x, y, z - .04, z + .04, hot ? .11 : .075, 11, hot ? .95 : .75, flick ? Cd.hot : hot ? Cd.tetherHot : Cd.tether, 0); } }
  }
  // bound by the Tangle: strands from the circling kites to her, at her chest's height
  for (const e of enemies || []) { const P = e.kind === KITE_KIND && !e.dead ? e.pack : null; if (!P || P.attack !== 'kiteTangle' || !P.data?.bound) continue;
    for (const k of e.kiteFx.kites) { if (k.mode !== 'tangle' || k.st !== 'fly') continue; for (let i = 1; i < 6; i++) { const u = i / 6; card(k.x + (P.data.cx - k.x) * u + .5, k.y + (P.data.cy - k.y) * u + .62, (k.z + (.9 - k.z) * u) - .03, (k.z + (.9 - k.z) * u) + .03, .05, 11, .85, Cd.tetherHot, 0); } } }
  // the Web Shot's globs (a white ball of silk and a thread paid out behind it back to the lamp) and her web (strands wound round her,
  // more and higher as the stacks build; Stuck, a close bright cocoon)
  for (const e of enemies || []) { if (e.kind !== KITE_KIND || e.dead || !e.kiteFx?.globs) continue; const lampZ = KITE.body.lamp;
    for (const g of e.kiteFx.globs) { if (!g.on) continue; const r = .12; card(g.x + .5, g.y + .62, g.z - r, g.z + r, r, 11, .95, Cd.silk, 0);
      const back = Math.min(g.run, 4), n = Cd.glob; for (let i = 1; i <= n; i++) { const u = i / n, x = g.x - g.ax * back * u, y = g.y - g.ay * back * u, z = g.z + (lampZ - g.z) * u * Math.min(1, back / Math.max(.01, g.run)); card(x + .5, y + .62, z - .015, z + .015, .02, 11, .55 * (1 - u * .6), Cd.thread, 0); } }
    const W = e.kiteWeb; if (!W || !(W.n > 0 || W.stuck > 0)) continue; const stuck = W.stuck > 0, n = stuck ? 7 : W.n + 1, wob = reduce ? 0 : Math.sin(now / 300);
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + wob * .2, rr = stuck ? .24 : .32, z = .12 + i * (stuck ? .15 : .2); card(W.x + .5 + Math.cos(a) * rr, W.y + .62 + Math.sin(a) * rr * .6, z - .045, z + .045, stuck ? .3 : .18, 11, stuck ? .95 : .7, i % 2 ? Cd.silk : Cd.silkDim, 0); }
    if (stuck) { for (let i = 0; i < 4; i++) { const a = i * 1.7 + wob * .3; card(W.x + .5 + Math.cos(a) * .3, W.y + .62 + Math.sin(a) * .18, .05, 1.05, .025, 11, .85, Cd.silk, 0); }
      for (let i = 0; i < Cd.bands; i++) { const z = Cd.bandZ[0] + (Cd.bandZ[1] - Cd.bandZ[0]) * i / (Cd.bands - 1) + wob * .02; card(W.x + .5, W.y + .62, z - Cd.bandH, z + Cd.bandH, Cd.bandW * (1 - Math.abs(i - 2) * .08), 11, .95, Cd.silk, 0); } } } // the cocoon: long strands up her, bands wound round her // the cocoon's long strands up her
  // the lamp's halo: a warm glow round the lantern room (the glass alone read as cream paper), flaring with the lamp; dark when grounded
  for (const e of enemies || []) { if (e.kind !== KITE_KIND || e.dead || (Number(e.kiteGrounded) || 0) > 0) continue; const lamp = Math.max(0, Math.min(1, Number(e.kiteLamp) || 0)), S = Number(e.scale) || 1, z = Cd.haloZ * S, r = Cd.haloR * (1 + lamp * .6);
    card(e.x + .5, e.y + .62, z - r, z + r, r, 11, Cd.haloA[0] + (Cd.haloA[1] - Cd.haloA[0]) * lamp, Cd.halo, 0); }
  const Rn = game?.kiteRun; if (!Rn) return;
  for (const L of Rn.lines) { if (!L.on) continue; const k = 1 - L.t / Math.max(.01, L.life);
    for (let i = 0; i <= Cd.perLine; i++) { const u = i / Cd.perLine; card(L.x0 + (L.x1 - L.x0) * u, L.y0 + (L.y1 - L.y0) * u + .17, .05, .16, .07, 11, .8 * k, Cd.echo, 0); } }
}
