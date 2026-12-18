// Thunderbelly in Close View: the same whale as its Standard View art, a solid skinned body on the shared beast rig
// (close-view-beast-rig.ts). Every bone is laid each frame on the shared pose (sky-whale-rig.ts: its sections, landmarks and one
// body-to-world transform), so the views agree: the hull and its bending tail stock, the beating fluke, the jaw that drops on a comb of
// baleen, the heavy lids over its amber eyes, the ducted fans turning at its fin tips, the clamshell bay doors, the two tail guns swung to
// their aim, the Great Bomb lowered on its cradle, and the gasbag panels torn open as they burst. Sun-bleached gores on the envelope (the
// gores alternate in tone), slate hide, a pale pleated throat, a pewter rail with glowing portholes.
//
// What it throws stands up in the world as bones of its own body (no extra draw call, no allocation): up to SKY_WHALE_CAPS.cvRockets
// rockets (the small, the heavy at 1.8 times, the homing), cvBombs bombs, the Great Bomb as it falls, and the mushroom clouds (the big
// one's stem, cap and collar; a small one's stem and cap), each laid where the game's pools have it and hidden (scale near nothing) when
// unused. 38 bones; triangles within the beast budget per tier (WHALE_CV). Meshes are built once per tier and cached; a frame writes only
// the bones. No allocation per frame.
import { SKY_WHALE, SKY_WHALE_CAPS } from "./sky-whale.ts";
import { WHALE_SECTIONS, WHALE_MARKS, createWhalePose, whalePose, bodyToWorld, bodyDir, sectionAt } from "./sky-whale-rig.ts";
import { WHALE_ART, envelopeEdge } from "./sky-whale-render.ts";
import { defineSkeleton, createPose, resetPose, setWorldAxes, resolveBone, writeSkin, meshBuilder, clamp01, TIER_DETAIL } from "./close-view-beast-rig.ts";

const hex = (s) => parseInt(s.slice(1), 16);
const A = WHALE_ART;
const COL = Object.freeze({ env: hex(A.envelope), envAlt: hex(A.envelopeAlt), envDark: hex(A.envelopeDark), hide: hex(A.hide), hideDark: hex(A.hideDark), belly: hex(A.belly), pleat: 0xb0a68f,
  rail: hex(A.rail), railDark: hex(A.railDark), glass: hex(A.glass), eyeWhite: hex(A.eyeWhite), iris: hex(A.iris), pupil: hex(A.pupil), lid: hex(A.lid), baleen: hex(A.baleen), mouth: hex(A.mouth),
  keel: hex(A.keel), keelDark: hex(A.keelDark), stripe: hex(A.stripe), fan: hex(A.fan), fanDark: hex(A.fanDark), gun: hex(A.gun), gunDark: hex(A.gunDark), muzzle: hex(A.muzzle),
  rocket: hex(A.rocket), nose: hex(A.rocketNose), fin: hex(A.rocketFin), flame: 0xffa040, bomb: hex(A.bomb), band: hex(A.bombBand), bombFin: hex(A.bombFin), torn: hex(A.torn), tornEdge: hex(A.tornEdge),
  cap: hex(A.cloudCap), capShade: hex(A.cloudCapShade), under: hex(A.cloudUnder), stem: hex(A.cloudStem), ring: hex(A.cloudRing) });
// Its budget: the beast slot's (BEAST_SLOT.triangles 5000/3000/1200), and what each tier carries (rockets, bombs, the small cloud).
export const WHALE_CV = Object.freeze({ triangles: Object.freeze({ full: 5000, balanced: 3000, low: 1200 }), rockets: Object.freeze({ full: 10, balanced: 6, low: 2 }), bombs: Object.freeze({ full: 5, balanced: 3, low: 2 }), smallCloud: Object.freeze({ full: true, balanced: true, low: false }),
  closeViewScale: 1, deathMs: 3200, heavy: 1.8, emit: Object.freeze({ glass: 1, muzzle: 2, flame: 3, fire: 4 }) });
const M = WHALE_MARKS, K = M.keel, B = M.bay;
const PANEL_AT = M.panels.map((f, i) => { const q = { rr: 0, ru: 0, uc: 0 }; sectionAt(f, q); const side = i % 2 ? -.35 : .35; return [f, q.rr * side, q.uc + q.ru * .93]; });
// The skeleton: every bone a root (each is laid in the world from the shared pose), its bind at its pivot in the hull's frame.
const BONES = [
  ["hull", [0, 0, 0]], ["rear", [-1, 0, 0]], ["fluke", [M.fluke.f, 0, .06]], ["jaw", M.jawHinge], ["lidL", [M.eye[0], -M.eye[1], M.eye[2]]], ["lidR", M.eye],
  ["fanL", [M.finTip[0], -M.finTip[1], M.finTip[2]]], ["fanR", M.finTip], ["doorL", [(B.f0 + B.f1) / 2, -B.half, K.u - K.depth]], ["doorR", [(B.f0 + B.f1) / 2, B.half, K.u - K.depth]],
  ["gunL", [M.gun[0], -M.gun[1], M.gun[2]]], ["gunR", M.gun], ["cradle", [(B.f0 + B.f1) / 2, 0, K.u - K.depth - .3]], ...PANEL_AT.map((p, i) => [`panel${i}`, p]),
  ...Array.from({ length: SKY_WHALE_CAPS.cvRockets }, (_, i) => [`rocket${i}`, [0, 0, 0]]), ...Array.from({ length: SKY_WHALE_CAPS.cvBombs }, (_, i) => [`bomb${i}`, [0, 0, 0]]),
  ["gbomb", [0, 0, 0]], ["cloudStem", [0, 0, 0]], ["cloudCap", [0, 0, 0]], ["cloudRing", [0, 0, 0]], ["smallStem", [0, 0, 0]], ["smallCap", [0, 0, 0]],
];
export const WHALE_SKELETON = defineSkeleton(BONES.map(([name, at]) => ({ name, parent: null, at: [at[0], at[1], at[2]] })));
export const WHALE_BONES = WHALE_SKELETON.count;
const BI = WHALE_SKELETON.index;

// ---------------------------------------------------------------- the mesh (built once per tier)
// A vertex's colour: the envelope's alternating gores above the rail and behind its swept front edge, the slate hide below and on the head
// and tail stock, the pale pleated throat and belly; each boundary blended over a short span (a painted edge, never a stair-step).
const mixHex = (a, b, t) => { t = t < 0 ? 0 : t > 1 ? 1 : t; const ch = (sh) => Math.round(((a >> sh) & 255) * (1 - t) + ((b >> sh) & 255) * t); return (ch(16) << 16) | (ch(8) << 8) | ch(0); };
const ramp = (x, a, b) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function material(f, st, k) {
  const env = (k >> 1) % 2 ? COL.envAlt : COL.env, belly = (f > .6 && k % 2) ? COL.pleat : COL.belly;
  const envK = ramp(st, M.rail - .08, M.rail + .08) * (1 - ramp(f, envelopeEdge(st) - .12, envelopeEdge(st) + .12)) * ramp(f, -2.15, -1.9);
  const bellyK = Math.max(ramp(-st, .34, .5), f > 1.5 ? ramp(-st, .08, .25) * ramp(f, 1.45, 1.7) : 0);
  return mixHex(mixHex(COL.hide, env, envK), belly, bellyK);
}
function buildMesh(tier) {
  const det = TIER_DETAIL[tier] ?? 1, mb = meshBuilder(WHALE_SKELETON, det), lowTier = tier === "low";
  // the hull: one smooth loft tail to nose, the hull bone in front of the spine's joint, the rear behind, blended across it
  const n = lowTier ? 12 : tier === "balanced" ? 19 : 24, sec = [], seg = lowTier ? 12 : tier === "balanced" ? 16 : 20, q = { rr: 0, ru: 0, uc: 0 };
  const f0 = WHALE_SECTIONS[0][0], f1 = WHALE_SECTIONS[WHALE_SECTIONS.length - 1][0];
  for (let i = 0; i < n; i++) { const f = f0 + (f1 - f0) * i / (n - 1); sectionAt(f, q); const w = f >= -.8 ? 0 : f <= -1.2 ? 1 : (-.8 - f) / .4; sec.push({ at: [f, 0, q.uc], rx: q.rr, rz: q.ru, bones: ["hull", "rear", w] }); }
  mb.loft({ sections: sec, seg, minSeg: 10, tone: (i, k, st) => material(sec[i].at[0], st, k), caps: true });
  // the rail along each flank (a pewter strake) and its portholes (glowing)
  for (const side of [1, -1]) { const a0 = Math.asin(M.rail), ca = Math.cos(a0) * side, sa = Math.sin(a0), rs = [];
    for (let i = 0; i <= 10; i++) { const f = -1.8 + 3.3 * i / 10; sectionAt(f, q); const w = f >= -.8 ? 0 : f <= -1.2 ? 1 : (-.8 - f) / .4; rs.push({ at: [f, q.rr * ca * 1.01, q.uc + q.ru * sa], rx: .045, rz: .04, bones: ["hull", "rear", w] }); }
    if (!lowTier) mb.color(COL.rail).loft({ sections: rs, seg: 4, minSeg: 4, caps: false });
    if (!lowTier) for (const f of [-.45, .35, 1.1]) { sectionAt(f, q); mb.bone("hull").color(COL.glass, WHALE_CV.emit.glass).ellipsoid({ at: [f, q.rr * ca * 1.0, q.uc + q.ru * sa * .7], F: [0, side, 0], radius: [.05, .075, .075], rings: 2, seg: 6 }); } }
  // the eyes: white, amber iris, pupil, a glint; a brow ridge
  for (const side of [1, -1]) { const at = [M.eye[0], M.eye[1] * side, M.eye[2]];
    if (!lowTier) mb.bone("hull").color(COL.hideDark).ellipsoid({ at: [at[0], at[1] * .985, at[2] + .03], F: [0, side, 0], radius: [.09, .3, .24], rings: 3, seg: 8 });
    mb.bone("hull").color(COL.eyeWhite).ellipsoid({ at: [at[0], at[1] * 1.02, at[2]], F: [0, side, 0], radius: [.07, .22, .17], rings: lowTier ? 2 : 3, seg: 8 });
    if (!lowTier) mb.color(COL.iris).ellipsoid({ at: [at[0] + .03, at[1] * 1.07, at[2] - .01], F: [0, side, 0], radius: [.03, .13, .13], rings: 2, seg: 8 });
    mb.color(COL.pupil).ellipsoid({ at: [at[0] + .035, at[1] * 1.085, at[2] - .01], F: [0, side, 0], radius: [.02, .065, .08], rings: 2, seg: 6 });
    // the lid (its own bone): a hide shell over the eye's upper part; it slides down to close
    mb.bone(side > 0 ? "lidR" : "lidL").color(COL.lid).ellipsoid({ at: [0, side * .05, .13], F: [0, side, 0], radius: [.08, .26, .12], rings: lowTier ? 2 : 3, seg: 8 }); }
  // the mouth: a dark gape and a comb of baleen inside the head's lower edge (shown when the jaw drops); the jaw (its own bone)
  mb.bone("hull").color(COL.mouth).box({ at: [2.05, 0, -.62], size: [.65, .5, .05], bevel: 0 });
  if (!lowTier) for (let i = 0; i < 6; i++) mb.color(COL.baleen).box({ at: [1.6 + i * .18, 0, -.7], size: [.035, .46, .09], bevel: 0 });
  { const js = []; for (let i = 0; i <= (lowTier ? 5 : 8); i++) { const f = M.jawHinge[0] + (M.jawTip[0] - M.jawHinge[0]) * i / (lowTier ? 5 : 8); sectionAt(f, q); const k = i / (lowTier ? 5 : 8); js.push({ at: [f - M.jawHinge[0], 0, q.uc - q.ru * .62 - M.jawHinge[2] + k * .12], rx: q.rr * .9 * (1 - k * .55) + .02, rz: .2 * (1 - k * .6) + .03, bones: ["jaw", "jaw", 0] }); }
    mb.bone("jaw").loft({ sections: js, seg: lowTier ? 8 : 12, minSeg: 8, tone: (i, k, st) => st > .2 ? COL.hideDark : (k % 3 === 0 ? COL.pleat : COL.belly), caps: true }); }
  // pectoral fins (on the hull) and their ducted fans (their own bones: the duct and three blades turn)
  for (const side of [1, -1]) {
    const r0 = [M.finRoot[0], M.finRoot[1] * side, M.finRoot[2]], t0 = [M.finTip[0], M.finTip[1] * side, M.finTip[2]];
    mb.bone("hull").color(COL.hide).slab({ at: r0, F: [1, 0, 0], U: [0, side, -.25], thick: .07, points: [[.25, 0], [-.4, .1], [t0[0] - r0[0] - .2, Math.abs(t0[1] - r0[1]) * 1.02], [t0[0] - r0[0] + .2, Math.abs(t0[1] - r0[1]) * .98], [.35, .15]], bevel: .02 });
    mb.bone(side > 0 ? "fanR" : "fanL").color(COL.fanDark).lathe({ F: [1, 0, 0], rings: [[-.12, .26], [.12, .26]], seg: lowTier ? 8 : 12, caps: false }); if (!lowTier) mb.color(COL.rail).lathe({ F: [1, 0, 0], rings: [[-.13, .28], [-.11, .29], [.11, .29], [.13, .28]], seg: 12, caps: false });
    for (let b = 0; b < 3; b++) { const a = b * Math.PI * 2 / 3; mb.color(COL.fan).box({ at: [0, Math.cos(a) * .12, Math.sin(a) * .12], F: [1, 0, 0], U: [0, Math.cos(a), Math.sin(a)], size: [.02, .03, .12], bevel: 0 }); }
    mb.color(COL.gunDark).ellipsoid({ at: [0, 0, 0], radius: [.08, .05, .05], rings: 2, seg: 6 }); }
  // the fluke: two broad lobes behind the tail stock's end
  for (const side of [1, -1]) mb.bone("fluke").color(COL.hide).slab({ at: [0, 0, 0], F: [1, 0, 0], U: [0, side, 0], thick: .06, points: [[.05, 0], [.12, .3], [-.42, M.fluke.span], [-.62, M.fluke.span * .62], [-.36, .05]], bevel: .02 });
  // the tail guns: a pylon and a twin barrel along the bone's F, a muzzle that flashes
  for (const side of [1, -1]) { const g = side > 0 ? "gunR" : "gunL";
    mb.bone(g).color(COL.gunDark).ellipsoid({ at: [0, 0, 0], radius: [.12, .1, .1], rings: 2, seg: 8 }).color(COL.gun).lathe({ at: [0, .035, 0], F: [1, 0, 0], rings: [[0, .035], [M.gunLen, .03]], seg: 6 }).lathe({ at: [0, -.035, 0], F: [1, 0, 0], rings: [[0, .035], [M.gunLen, .03]], seg: 6 });
    mb.color(COL.muzzle, WHALE_CV.emit.muzzle).ellipsoid({ at: [M.gunLen + .06, 0, 0], radius: [.08, .07, .07], rings: 2, seg: 6 });
    mb.bone("hull").color(COL.gunDark).box({ at: [M.gun[0] + .1, M.gun[1] * side * .7, M.gun[2] - .05], size: [.18, .16, .05], bevel: .1 }); }
  // the gondola keel: a sleek pod under the girth with a teal stripe; the bay's dark mouth under it; the clamshell doors
  mb.bone("hull").color(COL.keel).lathe({ at: [0, 0, K.u - K.depth * .5], F: [1, 0, 0], rings: [[K.f0, .05], [K.f0 + .18, .28], [K.f0 + .5, .36], [K.f1 - .45, .36], [K.f1 - .15, .27], [K.f1, .05]], rs: 1, us: .55, seg: lowTier ? 8 : 12 });
  mb.color(COL.stripe).box({ at: [(K.f0 + K.f1) / 2, 0, K.u - K.depth * .5], size: [(K.f1 - K.f0) * .38, .372, .025], bevel: 0 });
  mb.color(COL.mouth).box({ at: [(B.f0 + B.f1) / 2, 0, K.u - K.depth + .005], size: [(B.f1 - B.f0) / 2, B.half * .95, .02], bevel: 0 });
  for (const side of [1, -1]) mb.bone(side > 0 ? "doorR" : "doorL").color(COL.keelDark).box({ at: [0, -side * B.half * .5, -.01], size: [(B.f1 - B.f0) / 2, B.half * .5, .02], bevel: 0 });
  // the Great Bomb on its cradle (its own bone: hidden until lowered)
  bombMesh(mb.bone("cradle"), true, lowTier);
  // burst panels: a torn dark patch and a ragged pale edge (each its own bone: hidden until it bursts)
  for (let i = 0; i < PANEL_AT.length; i++) (lowTier ? mb.bone(`panel${i}`).color(COL.torn).box({ at: [0, 0, .01], size: [.36, .22, .03], bevel: 0 }) : mb.bone(`panel${i}`).color(COL.torn).ellipsoid({ at: [0, 0, .01], radius: [.4, .26, .05], rings: 2, seg: 10 })).color(COL.tornEdge).box({ at: [-.1, .15, .1], F: [1, .3, .4], size: [.2, .1, .015], bevel: 0 });
  // the blowhole
  mb.bone("hull").color(COL.hideDark).ellipsoid({ at: M.blowhole, radius: [.12, .07, .03], rings: 2, seg: 6 });
  // what it throws
  for (let i = 0; i < WHALE_CV.rockets[tier]; i++) rocketMesh(mb.bone(`rocket${i}`), lowTier);
  for (let i = 0; i < WHALE_CV.bombs[tier]; i++) smallBombMesh(mb.bone(`bomb${i}`), lowTier);
  bombMesh(mb.bone("gbomb"), true, lowTier);
  cloudMesh(mb, "cloudStem", "cloudCap", "cloudRing", lowTier ? 4 : 7, lowTier);
  if (WHALE_CV.smallCloud[tier]) cloudMesh(mb, "smallStem", "smallCap", null, 4, true);
  return mb.done();
}
// A rocket along +F, nose at +F: an ivory body, a teal nose, a copper band and four fins, the exhaust flame behind (emissive).
function rocketMesh(mb, low) {
  mb.color(COL.rocket).lathe({ F: [1, 0, 0], rings: [[-.17, .055], [.1, .06]], seg: low ? 5 : 7 }).color(COL.nose).lathe({ F: [1, 0, 0], rings: [[.1, .06], [.17, .04], [.21, 0]], seg: low ? 5 : 7, caps: false });
  if (!low) for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; mb.color(COL.fin).slab({ at: [-.12, 0, 0], F: [1, 0, 0], U: [0, Math.cos(a), Math.sin(a)], thick: .012, points: [[.05, .05], [-.07, .14], [-.07, .05]] }); }
  mb.color(COL.flame, WHALE_CV.emit.flame).lathe({ F: [1, 0, 0], rings: [[-.17, .045], [-.38, 0]], seg: 5, caps: false });
}
function smallBombMesh(mb, low) { mb.color(COL.bomb).ellipsoid({ at: [0, 0, 0], radius: [.17, .09, .09], rings: low ? 2 : 3, seg: low ? 5 : 7 }).color(COL.band).lathe({ F: [1, 0, 0], rings: [[-.02, .095], [.02, .095]], seg: 7, caps: false }).color(COL.bombFin).box({ at: [-.18, 0, 0], size: [.04, .1, .1], bevel: 0 }); }
// The Great Bomb along +F, nose at +F: plump iron-blue, a glowing teal band, ivory ring tail and fins.
function bombMesh(mb, great, low) {
  mb.color(COL.bomb).lathe({ F: [1, 0, 0], rings: [[-.5, .08], [-.38, .22], [-.1, .28], [.2, .27], [.42, .18], [.55, 0]], seg: low ? 7 : 11 });
  mb.color(COL.band, WHALE_CV.emit.glass).lathe({ F: [1, 0, 0], rings: [[.02, .285], [.1, .282]], seg: low ? 7 : 11, caps: false });
  mb.color(COL.bombFin).lathe({ F: [1, 0, 0], rings: [[-.72, .2], [-.58, .2]], seg: low ? 6 : 10, caps: false });
  if (!low) for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; mb.slab({ at: [-.45, 0, 0], F: [1, 0, 0], U: [0, Math.cos(a), Math.sin(a)], thick: .02, points: [[.08, .15], [-.27, .3], [-.27, .12]] }); }
  void great;
}
// A mushroom cloud: a stem (unit height, the cloud's own bone scales it), a billowing cap of puffs underlit by fire (emissive), a collar.
function cloudMesh(mb, stem, cap, ring, puffs, low) {
  mb.bone(stem).color(COL.stem).lathe({ F: [0, 0, 1], U: [1, 0, 0], rings: [[0, .26], [.1, .13], [.5, .075], [.85, .09], [1, .14]], seg: low ? 7 : 10, caps: false });
  mb.bone(cap).color(COL.capShade); for (let i = 0; i < puffs; i++) { const a = i / puffs * Math.PI * 2; mb.ellipsoid({ at: [Math.cos(a) * .42, Math.sin(a) * .42, -.04], radius: [.3, .3, .24], rings: low ? 2 : 3, seg: low ? 6 : 8 }); }
  mb.color(COL.cap).ellipsoid({ at: [0, 0, .12], radius: [.55, .55, .36], rings: low ? 3 : 4, seg: low ? 7 : 10 });
  mb.color(COL.under, WHALE_CV.emit.fire).ellipsoid({ at: [0, 0, -.16], radius: [.5, .5, .1], rings: 2, seg: low ? 6 : 9 });
  if (ring) mb.bone(ring).color(COL.ring).lathe({ F: [0, 0, 1], U: [1, 0, 0], rings: [[-.05, .5], [0, .62], [.05, .5]], seg: low ? 8 : 12, caps: false });
}
const MESHES = new Map();
export function whaleMesh(tier = "full") { let m = MESHES.get(tier); if (!m) { m = buildMesh(tier); MESHES.set(tier, m); } return m; }

// ---------------------------------------------------------------- a frame
export function createWhaleTrack() {
  return { pose: createPose(WHALE_SKELETON), wp: createWhalePose(), at: NaN, deathAt: null, hitAt: -Infinity, hp: NaN,
    frame: { kind: "skyWhale", tier: "full", mesh: null, skin: null, boneCount: WHALE_SKELETON.count, alpha: 1, hit: 0, emitK: new Float32Array(4), emitA: new Float32Array(4), x: 0, y: 0, z: 0, yaw: 0, scale: 1, shadow: 0, air: 0, phase: "", contact: 0, cloud: false } };
}
const AX = new Float64Array(9), Q = { x: 0, y: 0, z: 0 }, Df = { x: 0, y: 0, z: 0 }, Dr = { x: 0, y: 0, z: 0 }, Du = { x: 0, y: 0, z: 0 };
function lay(P, i, x, y, z, s) { setWorldAxes(P, i, AX[0], AX[1], AX[2], AX[3], AX[4], AX[5], AX[6], AX[7], AX[8]); P.scl[i] = s; const b = P.skeleton.bind; P.off[i * 3] = x - b[i * 3]; P.off[i * 3 + 1] = y - b[i * 3 + 1]; P.off[i * 3 + 2] = z - b[i * 3 + 2]; resolveBone(P, i); }
function aimAxes(dx, dy, dz, hx, hy, hz) { let m = Math.hypot(dx, dy, dz) || 1; const fx = dx / m, fy = dy / m, fz = dz / m; let d = hx * fx + hy * fy + hz * fz, ux = hx - d * fx, uy = hy - d * fy, uz = hz - d * fz; m = Math.hypot(ux, uy, uz);
  if (m < 1e-5) { const ax = Math.abs(fz) < .9 ? 0 : 1; ux = ax ? 1 : 0; uy = 0; uz = ax ? 0 : 1; d = ux * fx + uz * fz; ux -= d * fx; uy -= d * fy; uz -= d * fz; m = Math.hypot(ux, uy, uz) || 1; }
  ux /= m; uy /= m; uz /= m; AX[0] = fx; AX[1] = fy; AX[2] = fz; AX[6] = ux; AX[7] = uy; AX[8] = uz; AX[3] = uy * fz - uz * fy; AX[4] = uz * fx - ux * fz; AX[5] = ux * fy - uy * fx; }
// Axes from the hull's frame turned by local (f, r, u) columns: AX = body(local f), body(local r), body(local u).
function bodyAxes(P, lf0, lf1, lf2, lr0, lr1, lr2, lu0, lu1, lu2) { bodyDir(P, lf0, lf1, lf2, Df); bodyDir(P, lr0, lr1, lr2, Dr); bodyDir(P, lu0, lu1, lu2, Du); AX[0] = Df.x; AX[1] = Df.y; AX[2] = Df.z; AX[3] = Dr.x; AX[4] = Dr.y; AX[5] = Dr.z; AX[6] = Du.x; AX[7] = Du.y; AX[8] = Du.z; }
const hide = (P, i, x, y, z) => { AX[0] = 1; AX[1] = 0; AX[2] = 0; AX[3] = 0; AX[4] = 1; AX[5] = 0; AX[6] = 0; AX[7] = 0; AX[8] = 1; lay(P, i, x, y, z, 1e-3); };
const at = (P, f, r, u) => bodyToWorld(P, f, r, u, Q);
export function sampleWhale(tr, e, env) {
  const now = env.now, reduce = !!env.reduce, S = Math.max(.25, Math.min(4, Number(env.scale) || 1)), dead = !!env.dead || !!e.dead;
  if (dead && tr.deathAt == null) tr.deathAt = now; if (!dead) tr.deathAt = null; const death = tr.deathAt == null ? 0 : (now - tr.deathAt) / WHALE_CV.deathMs; if (death >= 1) return null;
  if (!dead && Number.isFinite(tr.hp) && e.hp < tr.hp) tr.hitAt = now; tr.hp = e.hp; tr.at = now;
  const t = reduce ? 0 : now / 1000, W = whalePose(e, t, Math.min(1, death * 1.4), tr.wp, S), P = tr.pose, ox = env.x - (Number(e.x) || 0), oy = env.y - (Number(e.y) || 0), gz = Number(env.z) || 0;
  W.x = env.x; W.y = env.y; W.alt = gz + W.alt * S; resetPose(P);
  // the hull
  bodyAxes(W, 1, 0, 0, 0, 1, 0, 0, 0, 1); at(W, 0, 0, 0); lay(P, BI.hull, Q.x, Q.y, Q.z, S);
  { const cb = W.cb, sb = W.sb; bodyAxes(W, cb, 0, -sb, 0, 1, 0, sb, 0, cb); at(W, -1, 0, 0); lay(P, BI.rear, Q.x, Q.y, Q.z, S);
    const a = W.bend + W.fluke, ca = Math.cos(a), sa = Math.sin(a); bodyAxes(W, ca, 0, -sa, 0, 1, 0, sa, 0, ca); at(W, M.fluke.f, 0, .06); lay(P, BI.fluke, Q.x, Q.y, Q.z, S); }
  { const j = W.jaw * .42, cj = Math.cos(j), sj = Math.sin(j); bodyAxes(W, cj, 0, -sj, 0, 1, 0, sj, 0, cj); at(W, M.jawHinge[0], M.jawHinge[1], M.jawHinge[2]); lay(P, BI.jaw, Q.x, Q.y, Q.z, S); }
  bodyAxes(W, 1, 0, 0, 0, 1, 0, 0, 0, 1); for (const side of [-1, 1]) { at(W, M.eye[0], M.eye[1] * side, M.eye[2] - (1 - W.eye) * .14); lay(P, side > 0 ? BI.lidR : BI.lidL, Q.x, Q.y, Q.z, S); }
  for (const side of [-1, 1]) { const a = W.fans * side, c = Math.cos(a), s = Math.sin(a); bodyAxes(W, 1, 0, 0, 0, c, s, 0, -s, c); at(W, M.finTip[0], M.finTip[1] * side, M.finTip[2]); lay(P, side > 0 ? BI.fanR : BI.fanL, Q.x, Q.y, Q.z, S); }
  for (const side of [-1, 1]) { const th = W.bay * 1.25, c = Math.cos(th), s = Math.sin(th) * side; bodyAxes(W, 1, 0, 0, 0, c, s, 0, -s, c); at(W, (B.f0 + B.f1) / 2, B.half * side, K.u - K.depth); lay(P, side > 0 ? BI.doorR : BI.doorL, Q.x, Q.y, Q.z, S); }
  // the guns: stowed along the tail, swung toward their aim (and down to the ground) as they come out
  { bodyDir(W, -1, 0, 0, Df); const k = W.gun, ax = Math.cos(W.gunAim), ay = Math.sin(W.gunAim), dx = Df.x * (1 - k) + ax * k, dy = Df.y * (1 - k) + ay * k, dz = Df.z * (1 - k) - .45 * k; bodyDir(W, 0, 0, 1, Du);
    const kick = .08 * W.fire * W.gun * S; // the recoil: each round knocks the barrels back a touch
    for (const side of [-1, 1]) { aimAxes(dx, dy, dz, Du.x, Du.y, Du.z); at(W, M.gun[0], M.gun[1] * side, M.gun[2]); lay(P, side > 0 ? BI.gunR : BI.gunL, Q.x - AX[0] * kick, Q.y - AX[1] * kick, Q.z - AX[2] * kick, S); } }
  // the Great Bomb lowered on its cradle (pointing down), hidden when stowed
  { const c = W.cradle; at(W, (B.f0 + B.f1) / 2, 0, K.u - K.depth - .25 - c * .55); if (c > .03) { bodyDir(W, 0, 0, -1, Df); bodyDir(W, 1, 0, 0, Du); aimAxes(Df.x, Df.y, Df.z, Du.x, Du.y, Du.z); lay(P, BI.cradle, Q.x, Q.y, Q.z, S * 1.25); } else hide(P, BI.cradle, Q.x, Q.y, Q.z); }
  // the torn panels
  bodyAxes(W, 1, 0, 0, 0, 1, 0, 0, 0, 1); for (let i = 0; i < PANEL_AT.length; i++) { const p = PANEL_AT[i]; at(W, p[0], p[1], p[2]); if (i < W.panels) lay(P, BI[`panel${i}`], Q.x, Q.y, Q.z, S); else hide(P, BI[`panel${i}`], Q.x, Q.y, Q.z); }
  // what it throws: rockets, bombs, the Great Bomb falling, the clouds (each hidden at the hull's centre when unused)
  at(W, 0, 0, 0); const hx = Q.x, hy = Q.y, hz = Q.z, F = e.whaleFx, tier = env.tier || "full", nR = WHALE_CV.rockets[tier] ?? 0, nB = WHALE_CV.bombs[tier] ?? 0; let ri = 0, bi = 0, flame = 0;
  if (F) for (const q of F.rockets) { if (!q.on || ri >= nR) continue; const m = Math.hypot(q.hx, q.hy, q.hz); aimAxes(m > 1e-6 ? q.hx : 0, m > 1e-6 ? q.hy : 0, m > 1e-6 ? q.hz : -1, 0, 0, 1); lay(P, BI[`rocket${ri}`], q.x + ox, q.y + oy, gz + q.z * S, S * (q.type === 1 ? WHALE_CV.heavy : 1)); ri++; flame = 1; }
  for (; ri < SKY_WHALE_CAPS.cvRockets; ri++) hide(P, BI[`rocket${ri}`], hx, hy, hz);
  let gb = false; if (F) for (const q of F.bombs) { if (!q.on) continue; aimAxes(0, 0, -1, 1, 0, 0); if (q.great && !gb) { gb = true; lay(P, BI.gbomb, q.x + ox, q.y + oy, gz + q.z * S, S); } else if (!q.great && bi < nB) { lay(P, BI[`bomb${bi}`], q.x + ox, q.y + oy, gz + q.z * S, S); bi++; } }
  for (; bi < SKY_WHALE_CAPS.cvBombs; bi++) hide(P, BI[`bomb${bi}`], hx, hy, hz); if (!gb) hide(P, BI.gbomb, hx, hy, hz);
  let fire = 0; { let big = null, small = null; if (F) for (const q of F.clouds) { if (!q.on) continue; if (q.big) { if (!big || q.t < big.t) big = q; } else if (!small || q.t < small.t) small = q; }
    fire = Math.max(cloudBones(P, big, BI.cloudStem, BI.cloudCap, BI.cloudRing, ox, oy, gz, S, t, reduce, hx, hy, hz), cloudBones(P, small, BI.smallStem, BI.smallCap, -1, ox, oy, gz, S, t, reduce, hx, hy, hz)); }
  writeSkin(P);
  const Fr = tr.frame; Fr.emitK[0] = dead ? 0 : .85 + (reduce ? 0 : .15 * Math.sin(t * 2.3)); Fr.emitK[1] = W.fire > .3 && W.gun > .5 ? W.fire : 0; Fr.emitK[2] = flame ? (reduce ? .9 : .75 + .25 * Math.sin(t * 31)) : 0; Fr.emitK[3] = fire; Fr.emitA.fill(1);
  Fr.kind = "skyWhale"; Fr.tier = tier; Fr.mesh = whaleMesh(tier); Fr.skin = P.skin; Fr.alpha = (e.fleeFade != null ? clamp01(e.fleeFade) : 1) * (dead ? 1 - clamp01((death - .7) / .3) : 1); Fr.hit = clamp01(Number(e.hitFlash) || 0) * .6;
  Fr.x = env.x; Fr.y = env.y; Fr.z = gz; Fr.yaw = W.yaw; Fr.scale = S; Fr.shadow = 0; Fr.air = Math.max(0, Number(e.whaleAlt) || 0); Fr.phase = e.whaleMove || e.whaleState || "cruise"; Fr.contact = 0; Fr.cloud = false;
  return Fr;
}
// A cloud's bones: its stem rising (scaled to the cloud's height), its cap at the stem's top, its collar partway up. Returns its fire.
function cloudBones(P, q, stem, cap, ring, ox, oy, gz, S, t, reduce, hx, hy, hz) {
  if (!q) { hide(P, stem, hx, hy, hz); hide(P, cap, hx, hy, hz); if (ring >= 0) hide(P, ring, hx, hy, hz); return 0; }
  const k = q.t / (q.life || 1), rise = Math.min(1, k / .22), H = (q.big ? 4.6 : 1.9) * (q.big ? q.r / SKY_WHALE.greatBomb.r : q.r / 1.3) * S, R = (q.big ? 1.9 : .8) * (q.big ? q.r / SKY_WHALE.greatBomb.r : q.r / 1.3) * S, fade = k < .7 ? 1 : Math.max(.05, 1 - (k - .7) / .3), x = q.x + ox, y = q.y + oy;
  const roll = reduce ? 0 : t * .3; AX[0] = Math.cos(roll); AX[1] = Math.sin(roll); AX[2] = 0; AX[3] = -Math.sin(roll); AX[4] = Math.cos(roll); AX[5] = 0; AX[6] = 0; AX[7] = 0; AX[8] = 1;
  lay(P, stem, x, y, gz, Math.max(1e-3, H * rise * fade)); lay(P, cap, x, y, gz + H * rise, Math.max(1e-3, R * 1.55 * (.55 + .45 * rise) * fade));
  if (ring >= 0) { if (rise > .5) lay(P, ring, x, y, gz + H * rise * .55, Math.max(1e-3, R * 1.2 * fade)); else hide(P, ring, hx, hy, hz); }
  return Math.max(0, 1 - k * 2.2);
}
