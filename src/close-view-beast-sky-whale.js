// Thunderbelly in Close View: the same whale as its Standard View art, a solid skinned body on the shared beast rig
// (close-view-beast-rig.ts). Every bone is laid each frame on the shared pose (sky-whale-rig.ts: its sections, landmarks and one
// body-to-world transform), so the views agree. One long ribbed hull: above the seam the gasbag (alternating sun-bleached gores that
// radiate from the nose point, a leather cap where they end, rope girths over the crown), below it the whale (slate hide, mottled and
// scarred, a cream belly cut by long grooves), a pewter harness belt along the seam with glowing portholes, big amber eyes under heavy
// lids and a brow, long knobbed flippers with a ducted fan in a nacelle at each tip, a broad notched fluke on a bending tail stock; no
// mouth (Tim, 2026-12-18). Its fittings: a gondola keel faired into the belly with hazard chevrons and clamshell bay doors, rocket racks
// either side, two gun sponsons on the flanks (barrels stowed forward, swung to their aim), the Great Bomb lowered on its cradle, the
// gasbag panels torn open as they burst.
//
// What it throws stands up in the world as bones of its own body (no extra draw call, no allocation): up to SKY_WHALE_CAPS.cvRockets
// rockets (the small, the heavy at 1.8 times, the homing), cvBombs bombs, the Great Bomb as it falls, and the mushroom clouds (the big
// one's stem, cap and collar; a small one's stem and cap), each laid where the game's pools have it and hidden (scale near nothing) when
// unused. 36 bones; triangles within the beast budget per tier (WHALE_CV). Meshes are built once per tier and cached; a frame writes only
// the bones. No allocation per frame.
import { SKY_WHALE, SKY_WHALE_CAPS } from "./sky-whale.js?v=r1374-b6fa70864adc";
import { WHALE_SECTIONS, WHALE_MARKS, createWhalePose, whalePose, bodyToWorld, bodyDir, sectionAt } from "./sky-whale-rig.js?v=r1374-b6fa70864adc";
import { WHALE_ART, WHALE_VENT } from "./sky-whale-render.js?v=r1374-b6fa70864adc";
import { defineSkeleton, createPose, resetPose, setWorldAxes, resolveBone, writeSkin, meshBuilder, clamp01, TIER_DETAIL } from "./close-view-beast-rig.js?v=r1374-b6fa70864adc";

const hex = (s) => parseInt(s.slice(1), 16);
const A = WHALE_ART;
const COL = Object.freeze({ brass: hex(A.brass), brassDark: hex(A.brassDark), steam: 0xf2f1ea, env: hex(A.envelope), envAlt: hex(A.envelopeAlt), envDark: hex(A.envelopeDark), hide: hex(A.hide), hideLight: hex(A.hideLight), hideDark: hex(A.hideDark), belly: hex(A.belly), groove: 0x7d725e,
  rail: hex(A.rail), railDark: hex(A.railDark), glass: hex(A.glass), eyeWhite: hex(A.eyeWhite), iris: hex(A.iris), irisRing: hex(A.irisRing), pupil: hex(A.pupil), lid: hex(A.lid), brow: hex(A.brow), mouth: hex(A.mouth),
  rope: hex(A.rope), hazard: hex(A.hazard), glint: 0xfffdf6, scar: 0xa9b8c8,
  keel: hex(A.keel), keelDark: hex(A.keelDark), stripe: hex(A.stripe), fan: hex(A.fan), fanDark: hex(A.fanDark), gun: hex(A.gun), gunDark: hex(A.gunDark), muzzle: hex(A.muzzle),
  rocket: hex(A.rocket), nose: hex(A.rocketNose), fin: hex(A.rocketFin), flame: 0xffa040, bomb: hex(A.bomb), band: hex(A.bombBand), bombFin: hex(A.bombFin), torn: hex(A.torn), tornEdge: hex(A.tornEdge),
  cap: hex(A.cloudCap), capShade: hex(A.cloudCapShade), under: hex(A.cloudUnder), stem: hex(A.cloudStem), ring: hex(A.cloudRing) });
// Its budget: the beast slot's (BEAST_SLOT.triangles 5000/3000/1200), and what each tier carries (rockets, bombs, the small cloud).
export const WHALE_CV = Object.freeze({ triangles: Object.freeze({ full: 5000, balanced: 3000, low: 1200 }), rockets: Object.freeze({ full: 10, balanced: 6, low: 2 }), bombs: Object.freeze({ full: 5, balanced: 3, low: 2 }), smallCloud: Object.freeze({ full: true, balanced: true, low: false }),
  closeViewScale: 1, deathMs: 3200, heavy: 1.8, emit: Object.freeze({ glass: 1, muzzle: 2, flame: 3, fire: 4 }),
  // the mesh's resolution per tier: the hull's loft (sections × ring; an even ring count, so the gores alternate all the way round)
  body: Object.freeze({ full: [22, 20], balanced: [15, 16], low: [11, 10] }), lidDrop: .2, geyser: 2.6, // the steam column's height at a full vent (tiles, before the scale)
  // the gores' rib seams: how many over the crown, and the stations each runs through (the nose point back to the leather cap)
  ribs: Object.freeze({ full: 6, balanced: 4, low: 0 }), ribAt: Object.freeze({ full: Object.freeze([3.24, 3.1, 2.8, 2.3, 1.4, 0, -1.4, -2.1]), balanced: Object.freeze([3.24, 3.0, 2.4, 1.0, -1.0, -2.1]), low: Object.freeze([]) }) });
const M = WHALE_MARKS, K = M.keel, B = M.bay;
// the gasbag panels sit on the crown (alternating a little to either side)
const PANEL_AT = M.panels.map((f, i) => { const q = { rr: 0, ru: 0, uc: 0 }; sectionAt(f, q); const side = i % 2 ? -.3 : .3; return [f, q.rr * side, q.uc + q.ru * .95]; });
// The skeleton: every bone a root (each is laid in the world from the shared pose), its bind at its pivot in the hull's frame.
const BONES = [
  ["hull", [0, 0, 0]], ["rear", [-1, 0, 0]], ["fins", [M.tail.f, 0, 0]], ["tailFan", [M.tail.fan, 0, 0]], ["steam", [M.valve[0], 0, M.valve[2]]], ["lidL", [M.eye[0], -M.eye[1], M.eye[2]]], ["lidR", M.eye],
  ["fanL", [M.finTip[0], -M.finTip[1], M.finTip[2]]], ["fanR", M.finTip], ["doorL", [(B.f0 + B.f1) / 2, -B.half, K.u - K.depth]], ["doorR", [(B.f0 + B.f1) / 2, B.half, K.u - K.depth]],
  ["gunL", [M.gun[0], -M.gun[1], M.gun[2]]], ["gunR", M.gun], ["cradle", [(B.f0 + B.f1) / 2, 0, K.u - K.depth - .3]], ...PANEL_AT.map((p, i) => [`panel${i}`, p]),
  ...Array.from({ length: SKY_WHALE_CAPS.cvRockets }, (_, i) => [`rocket${i}`, [0, 0, 0]]), ...Array.from({ length: SKY_WHALE_CAPS.cvBombs }, (_, i) => [`bomb${i}`, [0, 0, 0]]),
  ["gbomb", [0, 0, 0]], ["cloudStem", [0, 0, 0]], ["cloudCap", [0, 0, 0]], ["cloudRing", [0, 0, 0]], ["smallStem", [0, 0, 0]], ["smallCap", [0, 0, 0]],
];
export const WHALE_SKELETON = defineSkeleton(BONES.map(([name, at]) => ({ name, parent: null, at: [at[0], at[1], at[2]] })));
export const WHALE_BONES = WHALE_SKELETON.count;
const BI = WHALE_SKELETON.index;

// ---------------------------------------------------------------- the mesh (built once per tier)
const mixHex = (a, b, t) => { t = t < 0 ? 0 : t > 1 ? 1 : t; const ch = (sh) => Math.round(((a >> sh) & 255) * (1 - t) + ((b >> sh) & 255) * t); return (ch(16) << 16) | (ch(8) << 8) | ch(0); };
const ramp = (x, a, b) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const hash = (i, k) => (Math.imul(i * 73 + k * 151 + 17, 2654435761) >>> 0) % 97;
const rearW = (f) => f >= -.8 ? 0 : f <= -1.2 ? 1 : (-.8 - f) / .4; // a vertex's weight on the rear bone (the spine's joint, blended)
// The hull at a vertex: above the seam (and ahead of the gores' end) the gasbag's gores, alternating round the ring so they radiate from
// the nose point, a leather cap where they end; below it slate hide, darker toward the seam, mottled and now and then a pale scar, and the
// cream belly cut by long grooves (every third ring vertex).
function hullTone(f, st, k, i) {
  if (st > M.envelopeLow && f > M.envelopeEnd) return f < M.envelopeEnd + .3 ? COL.envDark : k % 2 ? mixHex(COL.envAlt, COL.envDark, .3) : COL.env; // a strong alternation: the gores read as ribs
  const h = hash(i, k); let c = mixHex(COL.hide, COL.hideDark, ramp(st, -.4, M.envelopeLow) * .6);
  if (h < 9) c = mixHex(c, COL.hideLight, .32); else if (h < 12) c = mixHex(c, COL.scar, .55);
  let b = COL.belly; if (f > -1.6 && f < 3.05 && k % 3 === 0 && -st > .45) b = mixHex(COL.belly, COL.groove, .8);
  return mixHex(c, b, ramp(-st, .3, .5));
}
// A point on a loft's surface (body frame): ring angle a (+pi/2 its top), `k` times out from its centre line.
function surf(table, f, a, k, side = 1, q = { rr: 0, ru: 0, uc: 0 }) { sectionAt(f, q, table); return [f, q.rr * Math.cos(a) * k * side, q.uc + q.ru * Math.sin(a) * k]; }
function buildMesh(tier) {
  const det = TIER_DETAIL[tier] ?? 1, mb = meshBuilder(WHALE_SKELETON, det), lowTier = tier === "low", fullTier = tier === "full", q = { rr: 0, ru: 0, uc: 0 };
  // THE HULL: one smooth loft tail to nose (sections spaced as the table's, denser at the nose and tail), the hull bone ahead of the
  // spine's joint, the rear behind, blended across it
  { const [n, seg] = WHALE_CV.body[tier], sec = [], N = WHALE_SECTIONS.length;
    for (let i = 0; i < n; i++) { const x = i / (n - 1) * (N - 1), j = Math.min(N - 2, Math.floor(x)), f = WHALE_SECTIONS[j][0] + (WHALE_SECTIONS[j + 1][0] - WHALE_SECTIONS[j][0]) * (x - j); sectionAt(f, q); sec.push({ at: [f, 0, q.uc], rx: q.rr, rz: q.ru, bones: ["hull", "rear", rearW(f)] }); }
    mb.loft({ sections: sec, seg, minSeg: seg, tone: (i, k, st) => hullTone(sec[i].at[0], st, k, i), caps: true }); }
  // the eyes: a dark socket, the white, an amber iris in its ring, the pupil, a glint, each set out along the hull's surface normal at
  // the eye (so it sits proud on the curve, never sunk into it); the heavy lid (its own bone) and a brow ridge
  const eW = M.eyeSize / .2; sectionAt(M.eye[0], q); const eS = (M.eye[2] - q.uc) / q.ru, eC = Math.sqrt(Math.max(0, 1 - eS * eS)), eR = q.rr * eC, eU = q.uc + q.ru * eS;
  const nM = Math.hypot(eC / q.rr, eS / q.ru), nr = eC / q.rr / nM, nu = eS / q.ru / nM, out = (side, d) => [M.eye[0], (eR + nr * d) * side, eU + nu * d];
  for (const side of [1, -1]) { const F = [0, side * nr, nu];
    if (!lowTier) mb.bone("hull").color(COL.hide).ellipsoid({ at: out(side, -.02), F, U: [0, 0, 1], radius: [.07, .3 * eW, .25 * eW], rings: 2, seg: 8 });
    mb.bone("hull").color(COL.eyeWhite).ellipsoid({ at: out(side, .0), F, U: [0, 0, 1], radius: [.07, .22 * eW, .17 * eW], rings: 2, seg: lowTier ? 6 : 8 });
    mb.color(COL.irisRing).ellipsoid({ at: out(side, .04), F, U: [0, 0, 1], radius: [.035, .14 * eW, .14 * eW], rings: 2, seg: lowTier ? 6 : 8 });
    if (!lowTier) mb.color(COL.iris).ellipsoid({ at: out(side, .05), F, U: [0, 0, 1], radius: [.032, .12 * eW, .12 * eW], rings: 2, seg: 8 });
    mb.color(COL.pupil).ellipsoid({ at: out(side, .065), F, U: [0, 0, 1], radius: [.025, .045 * eW, .075 * eW], rings: 2, seg: 6 });
    if (!lowTier) { const g = out(side, .085); g[2] += .06 * eW; g[0] -= .04; mb.color(COL.glint, WHALE_CV.emit.glass).ellipsoid({ at: g, F, U: [0, 0, 1], radius: [.01, .025 * eW, .025 * eW], rings: 1, seg: 4 });
      const b = out(side, -.01); b[2] += .2 * eW; mb.color(COL.brow).ellipsoid({ at: b, F, U: [0, 0, 1], radius: [.06, .32 * eW, .07 * eW], rings: 2, seg: 6 }); }
    const lid = out(side, .03); mb.bone(side > 0 ? "lidR" : "lidL").color(COL.lid).ellipsoid({ at: [0, lid[1] - M.eye[1] * side, lid[2] - M.eye[2] + .12 * eW], F, U: [0, 0, 1], radius: [.085, .25 * eW, .11 * eW], rings: 2, seg: lowTier ? 6 : 8 }); }
  // the stabilisers (Tim, 2026-12-19: short, narrow, held in close to the hull; a slight knob along the leading edge) and their ducted fans
  // (their own bones: the nacelle and its blades turn)
  for (const side of [1, -1]) {
    const r0 = [M.finRoot[0], M.finRoot[1] * side, M.finRoot[2]], t0 = [M.finTip[0], M.finTip[1] * side, M.finTip[2]], df = t0[0] - r0[0], dr = Math.abs(t0[1] - r0[1]), ch = M.finChord;
    const pts = lowTier ? [[.22, 0], [df + .1, dr], [df - ch * .55, dr], [-ch + .22, 0]] : [[.22, 0], [.22 + (df - .12) * .33 + .03, dr * .33], [.22 + (df - .12) * .66, dr * .66], [df + .1, dr], [df - ch * .55, dr], [-ch + .22, 0]];
    mb.bone("hull").color(COL.hide).slab({ at: r0, F: [1, 0, 0], U: [0, side, (t0[2] - r0[2]) / dr], thick: .08, points: pts, bevel: fullTier ? .02 : 0 });
    mb.bone(side > 0 ? "fanR" : "fanL").color(COL.fanDark).lathe({ F: [1, 0, 0], rings: [[-.32, M.fan * .45], [-.02, M.fan * .92], [.24, M.fan * .82]], seg: lowTier ? 8 : 10, caps: false }); // a tapered nacelle round the fan (an engine pod, never a wheel)
    if (fullTier) mb.color(COL.rail).lathe({ F: [1, 0, 0], rings: [[.2, M.fan * .96], [.27, M.fan * .9]], seg: 10, caps: false }); // its bright intake lip
    for (let b = 0, nb = lowTier ? 2 : 3; b < nb; b++) { const a = b * Math.PI * 2 / nb; mb.color(COL.fan).box({ at: [0, Math.cos(a) * M.fan * .42, Math.sin(a) * M.fan * .42], F: [1, 0, 0], U: [0, Math.cos(a), Math.sin(a)], size: [.02, .035, M.fan * .42], bevel: 0 }); }
    if (!lowTier) mb.color(COL.gunDark).ellipsoid({ at: [0, 0, 0], radius: [.1, .06, .06], rings: 2, seg: 6 }); }
  // the tail (Tim, 2026-12-19: an airship's): the big ducted fan on the tail cone (its own bone: blades and hub turn; the duct with it, a
  // ring), then the cross of fins behind it (their own bone: a vertical fin above and below, a horizontal one either side, the rudder's
  // sway), each with a pewter spar
  { const T = M.tail;
    mb.bone("tailFan").color(COL.fanDark).lathe({ F: [1, 0, 0], rings: [[-.09, T.fanR * 1.02], [.09, T.fanR]], seg: lowTier ? 10 : 12, caps: false }); if (!lowTier) mb.color(COL.rail).lathe({ F: [1, 0, 0], rings: [[.08, T.fanR * 1.05], [.12, T.fanR * .98]], seg: 12, caps: false });
    for (let b = 0, nb = lowTier ? 2 : 4; b < nb; b++) { const a = b * Math.PI * 2 / nb; mb.color(COL.fan).box({ at: [0, Math.cos(a) * T.fanR * .48, Math.sin(a) * T.fanR * .48], F: [1, 0, 0], U: [0, Math.cos(a), Math.sin(a)], size: [.025, .07, T.fanR * .46], bevel: 0 }); }
    mb.color(COL.gunDark).ellipsoid({ at: [0, 0, 0], radius: [.16, .1, .1], rings: 2, seg: lowTier ? 5 : 7 });
    const fin = [[0, .08], [-.18, 1], [-.82, .96], [-1, .08]].map(([a, b]) => [a * T.chord, b * T.span]);
    for (const [ur, uu] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { mb.bone("fins").color(COL.hide).slab({ at: [0, 0, 0], F: [1, 0, 0], U: [0, ur, uu], thick: .07, points: fin, bevel: fullTier ? .02 : 0 });
      if (!lowTier) mb.color(COL.rail).box({ at: [-T.chord * .45, ur * T.span * .55, uu * T.span * .55], size: [T.chord * .36, .03, .03], bevel: 0 }); } }
  // the ribs: a stitched seam along each gore's edge, all meeting at the nose point and running back to the leather cap (the gores'
  // alternating tones between them)
  { const nR = WHALE_CV.ribs[tier], fs = WHALE_CV.ribAt[tier];
    for (let r = 0; r < nR; r++) { const a = Math.asin(M.rail) + (Math.PI - 2 * Math.asin(M.rail)) * (r + .5) / nR, path = [];
      for (const f of fs) path.push({ at: surf(WHALE_SECTIONS, f, a, 1.012), rx: .024, rz: .024, bones: ["hull", "rear", rearW(f)] });
      mb.color(COL.envDark).loft({ sections: path, seg: 3, minSeg: 3, caps: false }); } }
  // the rope girths: over the gasbag's crown from the harness belt on one flank to the belt on the other
  const sinR = M.rail, cosR = Math.sqrt(1 - sinR * sinR), a0 = Math.asin(sinR), nS = lowTier ? 2 : M.straps.length;
  for (let s = 0; s < nS; s++) { const f = lowTier ? M.straps[1 + s] : M.straps[s], path = [], steps = fullTier ? 8 : 5;
    for (let j = 0; j <= steps; j++) path.push(surf(WHALE_SECTIONS, f, Math.PI - a0 - (Math.PI - 2 * a0) * j / steps, 1.025));
    mb.color(COL.rope).loft({ sections: path.map((p) => ({ at: p, rx: .032, rz: .032, bones: ["hull", "rear", rearW(f)] })), seg: 4, minSeg: 4, caps: false }); }
  // the harness belt round each flank (a pewter strake) and its portholes (glowing)
  for (const side of [1, -1]) { const rs = [];
    for (let i = 0; i <= (lowTier ? 5 : 10); i++) { const f = M.envelopeEnd + .05 + 5.05 * i / (lowTier ? 5 : 10); sectionAt(f, q); rs.push({ at: [f, q.rr * cosR * 1.01 * side, q.uc + q.ru * sinR], rx: .05, rz: .065, bones: ["hull", "rear", rearW(f)] }); }
    mb.color(COL.rail).loft({ sections: rs, seg: lowTier ? 3 : 4, minSeg: lowTier ? 3 : 4, caps: false });
    if (!lowTier) for (const f of [-1.5, -.5, .5, 1.5]) { sectionAt(f, q); mb.bone("hull").color(COL.glass, WHALE_CV.emit.glass).box({ at: [f, q.rr * cosR * 1.03 * side, q.uc + q.ru * sinR - .15], size: [.075, .02, .075], bevel: 0 }); } }
  // the rocket racks: a rail either side of the keel carrying three rockets nose forward (fittings, ivory and teal against the cream belly)
  { const R = M.racks; for (const side of [1, -1]) { mb.bone("hull").color(COL.gunDark).box({ at: [(R.f0 + R.f1) / 2, R.r * side, R.u + .06], size: [(R.f1 - R.f0) / 2 + .06, .05, .04], bevel: .2 });
    for (let j = 0; j < (lowTier ? 1 : fullTier ? R.n : 2); j++) { const rr = R.r * side + (j - (R.n - 1) / 2) * .11 * side, fc = (R.f0 + R.f1) / 2 + .05;
      mb.color(COL.rocket).lathe({ at: [fc, rr, R.u - .02], F: [1, 0, 0], rings: [[-.42, .055], [.3, .06]], seg: 5, caps: false }).color(COL.nose).lathe({ at: [fc, rr, R.u - .02], F: [1, 0, 0], rings: [[.3, .06], [.46, 0]], seg: 5, caps: false });
      if (!lowTier) mb.color(COL.fin).box({ at: [fc - .38, rr, R.u - .02], size: [.05, .08, .08], bevel: 0 }); } } }
  // the gun sponsons: a mount and a twin barrel along the bone's F, a muzzle that flashes; a pod blister on the tail stock under each
  for (const side of [1, -1]) { const g = side > 0 ? "gunR" : "gunL";
    mb.bone(g).color(COL.gunDark).ellipsoid({ at: [0, 0, 0], radius: [.16, .12, .12], rings: 2, seg: 8 }).color(COL.gun).lathe({ at: [0, .045, 0], F: [1, 0, 0], rings: [[0, .04], [M.gunLen, .036]], seg: 6, caps: false }).lathe({ at: [0, -.045, 0], F: [1, 0, 0], rings: [[0, .04], [M.gunLen, .036]], seg: 6, caps: false });
    mb.color(COL.muzzle, WHALE_CV.emit.muzzle).ellipsoid({ at: [M.gunLen + .07, 0, 0], radius: [.09, .08, .08], rings: 2, seg: 6 });
    mb.bone("hull").color(COL.gun).ellipsoid({ at: [M.gun[0], M.gun[1] * side * .93, M.gun[2]], F: [1, 0, 0], radius: [.3, .14, .16], rings: 2, seg: lowTier ? 6 : 8 }); } // the sponson on the flank
  // the gondola keel: a sleek pod under the girth, a teal stripe and hazard chevrons; the bay's dark mouth under it; the clamshell doors
  mb.bone("hull").color(COL.keel).lathe({ at: [0, 0, K.u - K.depth * .5], F: [1, 0, 0], rings: lowTier ? [[K.f0, .05], [K.f0 + .3, .34], [K.f1 - .3, .34], [K.f1, .05]] : [[K.f0, .05], [K.f0 + .18, .28], [K.f0 + .5, .36], [K.f1 - .45, .36], [K.f1 - .15, .27], [K.f1, .05]], rs: 1, us: .55, seg: lowTier ? 8 : 12 });
  mb.color(COL.stripe).box({ at: [(K.f0 + K.f1) / 2, 0, K.u - K.depth * .38], size: [(K.f1 - K.f0) * .4, .372, .022], bevel: 0 });
  if (fullTier) for (const side of [1, -1]) for (let c = 0; c < 2; c++) mb.color(COL.hazard).box({ at: [B.f0 - .14 - c * .16, .35 * side, K.u - K.depth * .62], F: [1, 0, .6], size: [.05, .03, .08], bevel: 0 }); // the chevrons ahead of the bay
  mb.color(COL.mouth).box({ at: [(B.f0 + B.f1) / 2, 0, K.u - K.depth + .005], size: [(B.f1 - B.f0) / 2, B.half * .95, .02], bevel: 0 });
  for (const side of [1, -1]) mb.bone(side > 0 ? "doorR" : "doorL").color(COL.keelDark).box({ at: [0, -side * B.half * .5, -.01], size: [(B.f1 - B.f0) / 2, B.half * .5, .02], bevel: 0 }); if (!lowTier) for (const side of [1, -1]) mb.bone(side > 0 ? "doorR" : "doorL").color(COL.hazard).box({ at: [0, -side * B.half * .92, -.025], size: [(B.f1 - B.f0) / 2, .02, .008], bevel: 0 }); // a hazard stripe on each door's edge
  // the Great Bomb on its cradle (its own bone: hidden until lowered)
  bombMesh(mb.bone("cradle"), true, lowTier);
  // burst panels on the gasbag's crown: a torn dark patch and a ragged pale edge (each its own bone: hidden until it bursts)
  for (let i = 0; i < PANEL_AT.length; i++) { if (lowTier) mb.bone(`panel${i}`).color(COL.torn).box({ at: [0, 0, .01], size: [.36, .22, .03], bevel: 0 }); else mb.bone(`panel${i}`).color(COL.torn).ellipsoid({ at: [0, 0, .01], radius: [.4, .26, .05], rings: 2, seg: 10 }).color(COL.tornEdge).box({ at: [-.1, .15, .1], F: [1, .3, .4], size: [.2, .1, .015], bevel: 0 }); }
  // the brass steam valve on the crown just behind the head (Tim, 2026-12-19), and its steam (its own bone: a column of puffs a unit tall,
  // stood up and scaled by the vent each frame; hidden when shut)
  mb.bone("hull").color(COL.brassDark).lathe({ at: M.valve, F: [0, 0, 1], U: [1, 0, 0], rings: [[-.06, .2], [.06, .12]], seg: lowTier ? 6 : 8 }).color(COL.brass).ellipsoid({ at: [M.valve[0], 0, M.valve[2] + .07], radius: [.1, .1, .06], rings: 2, seg: lowTier ? 5 : 8 });
  for (let i = 0, n = lowTier ? 1 : 3; i < n; i++) { const k = (i + .6) / n; mb.bone("steam").color(COL.steam).ellipsoid({ at: [Math.sin(i * 2.1) * .04, Math.cos(i * 1.7) * .04, k * .9], radius: [.1 + .14 * k, .1 + .14 * k, .17 + .06 * k], rings: lowTier ? 2 : 3, seg: lowTier ? 5 : 7 }); }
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
  mb.color(COL.rocket).lathe({ F: [1, 0, 0], rings: [[-.17, .055], [.1, .06]], seg: low ? 5 : 6 }).color(COL.nose).lathe({ F: [1, 0, 0], rings: [[.1, .06], [.21, 0]], seg: low ? 5 : 6, caps: false });
  if (!low) for (let k = 0; k < 2; k++) { const a = k * Math.PI / 2; mb.color(COL.fin).slab({ at: [-.12, 0, 0], F: [1, 0, 0], U: [0, Math.cos(a), Math.sin(a)], thick: .012, points: [[.05, 0], [-.07, .14], [-.07, -.14]] }); } // four fins: two crossed vanes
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
const AX = new Float64Array(9), QS = { rr: 0, ru: 0, uc: 0 }, Q = { x: 0, y: 0, z: 0 }, Df = { x: 0, y: 0, z: 0 }, Dr = { x: 0, y: 0, z: 0 }, Du = { x: 0, y: 0, z: 0 };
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
    const cr = Math.cos(W.rudder), sr = Math.sin(W.rudder); bodyAxes(W, cb * cr, sr, -sb * cr, -sr, cr, 0, sb, 0, cb); sectionAt(M.tail.f, QS); at(W, M.tail.f, 0, QS.uc); lay(P, BI.fins, Q.x, Q.y, Q.z, S);
    const cf = Math.cos(W.tailFan), sf = Math.sin(W.tailFan); bodyAxes(W, cb, 0, -sb, 0, cf, sf, sb, -sf, cf); sectionAt(M.tail.fan, QS); at(W, M.tail.fan, 0, QS.uc); lay(P, BI.tailFan, Q.x, Q.y, Q.z, S); }
  // the valve's steam: a puff now and then (WHALE_VENT, the Standard View's rhythm), a geyser while a charge holds it open; reduced motion a
  // faint, still wisp; always stood upright
  { const G = WHALE_VENT, ph = ((t + (Number(e.whaleHomeX) || 0) * .13) % G.every) / G.puff, idle = reduce ? G.wisp * .6 : ph < 1 ? Math.sin(Math.PI * ph) * .35 : 0, k = dead ? 0 : Math.max(reduce ? 0 : W.vent, idle);
    at(W, M.valve[0], 0, M.valve[2] + .08); AX[0] = 1; AX[1] = 0; AX[2] = 0; AX[3] = 0; AX[4] = 1; AX[5] = 0; AX[6] = 0; AX[7] = 0; AX[8] = 1;
    if (k > .02) lay(P, BI.steam, Q.x, Q.y, Q.z, S * (.4 + WHALE_CV.geyser * k)); else hide(P, BI.steam, Q.x, Q.y, Q.z); }
  bodyAxes(W, 1, 0, 0, 0, 1, 0, 0, 0, 1); for (const side of [-1, 1]) { at(W, M.eye[0], M.eye[1] * side, M.eye[2] - (1 - W.eye) * WHALE_CV.lidDrop); lay(P, side > 0 ? BI.lidR : BI.lidL, Q.x, Q.y, Q.z, S); }
  for (const side of [-1, 1]) { const a = W.fans * side, c = Math.cos(a), s = Math.sin(a); bodyAxes(W, 1, 0, 0, 0, c, s, 0, -s, c); at(W, M.finTip[0], M.finTip[1] * side, M.finTip[2]); lay(P, side > 0 ? BI.fanR : BI.fanL, Q.x, Q.y, Q.z, S); }
  for (const side of [-1, 1]) { const th = W.bay * 1.25, c = Math.cos(th), s = Math.sin(th) * side; bodyAxes(W, 1, 0, 0, 0, c, s, 0, -s, c); at(W, (B.f0 + B.f1) / 2, B.half * side, K.u - K.depth); lay(P, side > 0 ? BI.doorR : BI.doorL, Q.x, Q.y, Q.z, S); }
  // the guns: stowed pointing forward along the flanks, swung toward their aim (and down to the ground) as they come out
  { bodyDir(W, 1, 0, 0, Df); const k = W.gun, ax = Math.cos(W.gunAim), ay = Math.sin(W.gunAim), dx = Df.x * (1 - k) + ax * k, dy = Df.y * (1 - k) + ay * k, dz = Df.z * (1 - k) - .45 * k; bodyDir(W, 0, 0, 1, Du);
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
