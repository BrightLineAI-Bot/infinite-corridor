// The Kitefather in Close View (Tim, 2026-12-28; design catalogue M4) on the shared beast rig: the stone anchor (an octagonal base, a
// banded tower narrowing up, a mooring ring on its breast, an iron gallery and lantern cage round lit glass, a cap and a fluke finial)
// on four short jointed stone legs, and its four silk kites as bones of its own skeleton (a diamond of silk on a dark cross-spine with
// steel edges, each its own colour), placed each frame where the game has them (kitefather.ts e.kiteFx.kites). A feral kite tumbles;
// one blown away shrinks as it fades. Grounded, the anchor slumps on its side and its lamp goes dark. The lamp's glass glows on emissive
// channel 0, the kites' steel edges on channel 1 (a feral kite's on channel 2, red). The tethers and the Tether Echo's lines stand up as
// cards (drawKiteCloseFx); its marks are on the floor the standard view's ground pass paints. It reads only the pose contract: nothing
// here changes timing, damage, reach or targeting. Reduced motion: no sway, no tumble, no flicker.
import { defineSkeleton, createPose, resetPose, setEuler, setOffset, resolveBone, writeSkin, meshBuilder, kick, span } from "./close-view-beast-rig.js?v=r1495-1e15b698b85d";
import { KITE_KIND, kiteHeading, kiteTetherPoints } from "./kitefather.js?v=r1495-1e15b698b85d";

export const KITE_CV = Object.freeze({
  closeViewScale: 1, deathMs: 1100, turnRate: 3, hitMs: 300,
  // the anchor (tiles): base radius and height, tower radii and height, gallery, cage, cap; the legs' hips, knees and feet
  base: Object.freeze([.92, .34]), tower: Object.freeze([.72, .52, .64]), cage: Object.freeze([.36, .42]), cap: .2,
  hip: Object.freeze([.55, .5, .18]), leg: Object.freeze([.42, .32]), legR: .085,
  kite: Object.freeze({ h: .62, w: .44, thick: .02 }),
  tiers: Object.freeze({ full: Object.freeze({ seg: 16 }), balanced: Object.freeze({ seg: 10 }), low: Object.freeze({ seg: 8 }) }),
  triangles: Object.freeze({ full: 2400, balanced: 1400, low: 800 }),
  cards: Object.freeze({ tether: 0xffe7a0, tetherHot: 0xfff8e0, hot: 0xffb070, echo: 0xffe0a0, perTether: 36, perTile: 6, minTether: 8, perLine: 10 }),
});
const R = KITE_CV, K = R.kite;
const LEGS = ['leg0', 'leg1', 'leg2', 'leg3'], SHINS = ['shin0', 'shin1', 'shin2', 'shin3'], KITES = ['kite0', 'kite1', 'kite2', 'kite3'];
export const KITE_SKELETON = defineSkeleton([
  { name: 'root', parent: null, at: [0, 0, 0] },
  { name: 'body', parent: 'root', at: [0, 0, 0] },
  ...LEGS.map((name, i) => ({ name, parent: 'body', at: [(i < 2 ? 1 : -1) * R.hip[0], (i % 2 ? 1 : -1) * R.hip[1], R.hip[2]] })),
  ...SHINS.map((name, i) => ({ name, parent: LEGS[i], at: [0, 0, 0] })),
  ...KITES.map((name) => ({ name, parent: 'root', at: [0, 0, 0] })),
]);
const BI = KITE_SKELETON.index, E_LAMP = 1, E_EDGE = 2, E_FERAL = 3;
const C = Object.freeze({ stone: 0x8d8c86, stoneLight: 0xaeada6, stoneDark: 0x5a5b5e, band: 0x6c6d70, iron: 0x2a2c30, ironLight: 0x5a5e66, glass: 0xffe7a0, spine: 0x2b2118, edge: 0xe6eef4, feral: 0xff4a3a,
  silk: Object.freeze([0x2fa8a0, 0xe8a23a, 0xc8423e, 0x6a5ab0]), silkLight: Object.freeze([0x8fe0d6, 0xffd98a, 0xff8f80, 0xb4a6ff]) });
const UP = Object.freeze({ F: [0, 0, 1], U: [1, 0, 0] }); // a lathe stood upright
function buildKiteMesh(tier) {
  const T = R.tiers[tier] || R.tiers.full, detail = tier === 'full' ? 1 : tier === 'low' ? .4 : .7, B = meshBuilder(KITE_SKELETON, detail), seg = T.seg;
  const [br, bh] = R.base, [t0, t1, th] = R.tower, [cr, ch] = R.cage, z1 = bh, z2 = bh + th, z3 = z2 + ch;
  B.bone('body').color(C.stoneDark).lathe({ ...UP, at: [0, 0, 0], rings: [[0, br * .82], [bh * .45, br], [bh, br * .92]], seg: 8, minSeg: 8, smooth: false });
  B.color(C.stone).lathe({ ...UP, at: [0, 0, 0], rings: [[bh, br * .92], [bh + .001, 0]], seg: 8, minSeg: 8, smooth: false, caps: false });
  B.color(C.stone).lathe({ ...UP, at: [0, 0, 0], rings: [[z1, t0], [z2, t1]], seg, minSeg: 8 });
  if (tier !== 'low') { B.color(C.band); for (let i = 1; i < 4; i++) { const z = z1 + th * i / 4, r = t0 + (t1 - t0) * i / 4; B.lathe({ ...UP, at: [0, 0, 0], rings: [[z - .012, r + .012], [z + .012, r + .012]], seg, minSeg: 8, caps: false }); } }
  // the mooring ring on its breast (+f)
  B.color(C.iron); const rz = z1 + th * .42, rf = t0 + (t1 - t0) * .42 + .03; for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, b = (i + 1) / 8 * Math.PI * 2, ra = .15; B.box({ at: [rf, Math.cos((a + b) / 2) * ra, rz + Math.sin((a + b) / 2) * ra], F: [1, 0, 0], U: [0, -Math.sin((a + b) / 2), Math.cos((a + b) / 2)], size: [.025, .025, ra * .42], bevel: 0 }); }
  // the gallery, the lantern's glass and cage, the cap and its finial
  B.color(C.iron).lathe({ ...UP, at: [0, 0, 0], rings: [[z2, t1 * 1.25], [z2 + .05, t1 * 1.25]], seg, minSeg: 8 });
  B.color(C.glass, E_LAMP).lathe({ ...UP, at: [0, 0, 0], rings: [[z2 + .05, cr], [z3, cr]], seg: 8, minSeg: 6, smooth: false });
  B.color(C.iron); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; B.box({ at: [Math.cos(a) * cr * 1.02, Math.sin(a) * cr * 1.02, z2 + .05 + ch / 2], size: [.022, .022, ch / 2], bevel: 0 }); }
  B.lathe({ ...UP, at: [0, 0, 0], rings: [[z3, cr * 1.3], [z3 + R.cap, 0]], seg: 8, minSeg: 6 });
  B.color(C.ironLight).box({ at: [0, 0, z3 + R.cap + .09], size: [.02, .02, .09], bevel: 0 }); B.box({ at: [0, 0, z3 + R.cap + .03], size: [.02, .1, .018], bevel: 0 });
  // the legs: a thigh out from the hip and a shin down to the foot (each its own bone, so they step)
  for (let i = 0; i < 4; i++) { B.bone(LEGS[i]).color(C.stoneDark).box({ at: [R.leg[0] / 2, 0, 0], F: [1, 0, 0], size: [R.leg[0] / 2 + R.legR * .6, R.legR, R.legR], bevel: .2 }); B.bone(SHINS[i]).color(C.stone).box({ at: [0, 0, -R.leg[1] / 2], size: [R.legR * .9, R.legR * .9, R.leg[1] / 2], bevel: .2, taper: -.2 }); }
  // the kites: a diamond of silk in the bone's (f, u) plane, a lighter upper panel, the cross-spine, steel edges
  for (let i = 0; i < 4; i++) { const h = K.h, w = K.w; B.bone(KITES[i]).color(C.silk[i]).slab({ at: [0, 0, 0], points: [[0, -h * .8], [w, h * .2], [0, h], [-w, h * .2]], thick: K.thick });
    B.color(C.silkLight[i]).slab({ at: [0, .004, 0], points: [[w * .9, h * .2], [0, h * .95], [-w * .9, h * .2]], thick: K.thick * .5 });
    B.color(C.spine).box({ at: [0, 0, h * .1], size: [.012, .02, h * .9], bevel: 0 }); B.box({ at: [0, 0, h * .2], size: [w * .95, .02, .012], bevel: 0 });
    B.color(C.edge, E_EDGE); const E = [[0, -h * .8], [w, h * .2], [0, h], [-w, h * .2]]; for (let k = 0; k < 4; k++) { const [a0, b0] = E[k], [a1, b1] = E[(k + 1) % 4], L = Math.hypot(a1 - a0, b1 - b0) / 2; B.box({ at: [(a0 + a1) / 2, 0, (b0 + b1) / 2], F: [(a1 - a0) / (2 * L), 0, (b1 - b0) / (2 * L)], U: [0, 1, 0], size: [L, .016, .012], bevel: 0 }); }
    if (tier !== 'low') { B.color(C.feral, E_FERAL).box({ at: [0, .02, h * .05], size: [w * .3, .006, h * .3], bevel: 0 }); } }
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
export function sampleKite(tr, e, env) {
  const now = env.now, reduce = !!env.reduce, S = Math.max(.25, Math.min(5, Number(env.scale) || 1)), P = tr.pose;
  const gapMs = Number.isFinite(tr.at) ? now - tr.at : Infinity, dt = Number.isFinite(gapMs) ? Math.min(.1, Math.max(0, gapMs / 1000)) : 0; tr.at = now;
  const dead = !!env.dead; if (dead && tr.deathAt == null) tr.deathAt = now; if (!dead) { tr.deathAt = null; tr.x = env.x; tr.y = env.y; tr.z = Number(env.z) || 0; }
  const death = tr.deathAt == null ? 0 : (now - tr.deathAt) / R.deathMs; if (death >= 1) return null;
  const h = kiteHeading(e); let want = Math.atan2(h.y, h.x); if (env.target && !dead) { const tx = env.target.x - e.x, ty = env.target.y - e.y; if (Math.hypot(tx, ty) > .2) want = Math.atan2(ty, tx); }
  if (!Number.isFinite(tr.yaw)) tr.yaw = want; tr.yaw = ease(tr.yaw, want, dt > 0 ? Math.min(1, dt * R.turnRate) : 1); const yaw = tr.yaw;
  if (!dead && Number.isFinite(tr.hp) && e.hp < tr.hp) tr.hitAt = now; tr.hp = e.hp; const hT = (now - tr.hitAt) / 1000, hit = hT < R.hitMs / 1000 ? kick(hT, 18, 10) : 0;
  const grounded = (Number(e.kiteGrounded) || 0) > 0 || dead; tr.slump += ((grounded ? 1 : 0) - tr.slump) * (dt > 0 ? Math.min(1, dt * 6) : 1);
  resetPose(P); setEuler(P, BI.root, yaw, 0, 0); P.scl[BI.root] = S; resolveBone(P, BI.root, tr.x, tr.y, tr.z);
  setOffset(P, BI.body, 0, tr.slump * .35, -tr.slump * .12); setEuler(P, BI.body, 0, hit * .04, tr.slump * .45 + (dead ? span(death, 0, .5) * .4 : 0)); resolveBone(P, BI.body);
  // the legs: pairs stepping in turn as it walks (its gait: e.kiteStep), splayed flat when grounded
  const gait = (Number(e.kiteStep) || 0) * 4.2;
  for (let i = 0; i < 4; i++) { const out = Math.atan2(i % 2 ? 1 : -1, i < 2 ? 1 : -1), ph = reduce ? 0 : Math.sin(gait + (i === 0 || i === 3 ? 0 : Math.PI)), lift = Math.max(0, ph) * .35 * (1 - tr.slump);
    setEuler(P, BI[LEGS[i]], out + ph * .2, -.45 - lift + tr.slump * .5, 0); resolveBone(P, BI[LEGS[i]]);
    setOffset(P, BI[SHINS[i]], R.leg[0], 0, 0); setEuler(P, BI[SHINS[i]], 0, .5 + lift * .6 - tr.slump * .6, 0); resolveBone(P, BI[SHINS[i]]); }
  // the kites, where the game has them, in the root's frame; each turned to face the anchor, tumbling when feral
  const cy = Math.cos(yaw), sy = Math.sin(yaw), Kf = e.kiteFx?.kites, t = now / 1000;
  for (let i = 0; i < 4; i++) { const q = Kf?.[i], b = BI[KITES[i]];
    if (!q || dead || (q.st === 'gone' && q.fade >= 1)) { P.scl[b] = .001; resolveBone(P, b); continue; }
    const wx = (q.x - e.x) / S, wy = (q.y - e.y) / S, z = Math.max(.2, Number(q.z) || 0) / S; setOffset(P, b, wx * cy + wy * sy, -wx * sy + wy * cy, z - K.h * .1);
    const face = Math.atan2(e.y - q.y, e.x - q.x) - yaw + Math.PI / 2, tumble = reduce ? 0 : q.st === 'feral' ? Math.sin(q.spin) * .9 : Math.sin(t * 1.3 + i * 1.9) * .12;
    setEuler(P, b, face, q.mode === 'strafe' || q.mode === 'dive' ? .7 : -.15, tumble); P.scl[b] = q.st === 'gone' ? Math.max(.001, 1 - q.fade) : 1; resolveBone(P, b); }
  writeSkin(P);
  const F = tr.frame, life = dead ? 1 - span(death, .4, 1) : 1, lamp = grounded ? 0 : Math.min(1, .45 + (Number(e.kiteLamp) || 0) * .9), feral = Kf?.some((q) => q.st === 'feral') ? 1 : 0;
  F.emitK[0] = life * (.4 + lamp * 1.6) * (reduce ? 1 : 1 + .05 * Math.sin(now / 240)); F.emitK[1] = life * .8; F.emitK[2] = life * (feral ? 1.2 : 0); F.emitK[3] = 0;
  F.emitA[0] = 1; F.emitA[1] = 1; F.emitA[2] = 1; F.emitA[3] = 0;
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
  const Rn = game?.kiteRun; if (!Rn) return;
  for (const L of Rn.lines) { if (!L.on) continue; const k = 1 - L.t / Math.max(.01, L.life);
    for (let i = 0; i <= Cd.perLine; i++) { const u = i / Cd.perLine; card(L.x0 + (L.x1 - L.x0) * u, L.y0 + (L.y1 - L.y0) * u + .17, .05, .16, .07, 11, .8 * k, Cd.echo, 0); } }
}
