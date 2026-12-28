// The Hinge Pair in Close View (Tim, 2026-12-27; faces rework the same day). Each mask is the half of one head on the shared beast rig: a
// deep porcelain face (a half ellipsoid from its rim forward), its lacquered back (deep blue or oxblood) behind the rim, a gold rim band
// and three brass hinge knuckles on its hinge side, a violet gem on its brow. Its face is rigged: the sockets (they widen into hollow
// voids), an upper and a lower lid of porcelain over each (shut, a squint, a glare's slant), painted brows that tilt and rise, a mouth line
// of four strokes along a curve that its corners pull up or down, a lower lip that drops, a dark gape and teeth inside it, painted tears.
// Every feature is moved from the blended face numbers each frame (hinge-pair.ts hingeFaceParams), so a change of face is a real morph.
// The eyes' glow: ember pupils (emissive channel 2), cold pupils (3), the gem (4), shown only as a move's face asks (their alpha 0
// otherwise); the gilt and tears on channel 1. Joined, the two halves meet rim to rim at one point, back to back, and turn together: one
// head with a face on each side (e.hingeJoin, e.hingeSpin). The two masks take the pair's own two slots (`pair`, close-view.ts), never a
// world beast's. The beam, the tears and forks, the blobs, the rings of sound, the swarm and the frost stand up as cards (drawHingeCloseFx).
// It reads only the pose contract (hinge-pair.ts): nothing here changes timing, damage, reach or targeting. Reduced motion: no bob or pulse.
import { defineSkeleton, createPose, resetPose, setEuler, setOffset, resolveBone, writeSkin, meshBuilder, clamp01, kick, span } from "./close-view-beast-rig.js?v=r1488-2e907d4fec93";
import { HINGE, hingeFace, hingePartnerOf, hingeBeamOn, hingeFaceParams, hingeMorph, HINGE_FACE_PARAMS } from "./hinge-pair.js?v=r1488-2e907d4fec93";

export const HINGE_CV = Object.freeze({
  closeViewScale: 1, // the mask a tile and a half tall, as in the standard view
  // the face: its depth forward of the rim, half width, half height (tiles); the eyes' place and size, the brows', the mouth's (shares
  // of the half width and height, as the standard view's HINGE_FORM.face)
  mask: Object.freeze([.4, .52, .74]),
  face: Object.freeze({ eyeR: .37, eyeU: .15, eyeW: .27, eyeH: .11, browU: .41, browIn: .15, browOut: .62, mouthU: -.43, mouthW: .37, gape: .46, gem: .64, proud: .012 }),
  tiers: Object.freeze({ full: Object.freeze({ rings: 9, seg: 32 }), balanced: Object.freeze({ rings: 6, seg: 20 }), low: Object.freeze({ rings: 4, seg: 10 }) }),
  // budgets (triangles a mask): full and balanced as before; low 560 (was 450: the rigged face's lids, brows and mouth strokes)
  triangles: Object.freeze({ full: 1400, balanced: 800, low: 560 }), turnRate: 6, deathMs: 900,
  cards: Object.freeze({ beam: 0xffe8a8, beamHot: 0xfffbe8, tear: 0x4f8fd8, bolt: 0xd8f0ff, blob: 0xff7a22, lava: 0xff5a10, sound: 0xf0ecff, frost: 0xcfeeff, ember: 0xff4a1a, crawler: 0x7a4020, maxBeam: 22, maxRing: 5 }),
});
const R = HINGE_CV, FC = R.face, [MD, MR, MU] = R.mask;
const MOUTH = ['m0', 'm1', 'm2', 'm3'], LIP = ['d0', 'd1'];
export const HINGE_SKELETON = defineSkeleton([
  { name: 'root', parent: null, at: [0, 0, 0] },
  { name: 'mask', parent: 'root', at: [0, 0, 0] },
  ...['sockL', 'sockR', 'browL', 'browR', 'lidL', 'lidR', 'lowL', 'lowR', ...MOUTH, ...LIP, 'maw', 'teeth', 'tearL', 'tearR'].map((name) => ({ name, parent: 'mask', at: [0, 0, 0] })),
]);
export const HINGE_BONES = HINGE_SKELETON.count;
const BI = HINGE_SKELETON.index, E_GILT = 1, E_EMBER = 2, E_COLD = 3, E_GEM = 4;
const C = Object.freeze({ glaze: 0xf2efe8, lid: 0xefece4, ink: 0x15121c, hollow: 0x0b0910, gold: 0xd8b24a, tear: 0x4f8fd8, teeth: 0xf4efe0, lacquer: [0x1d2f5c, 0x5a1420], brass: 0xc39a43, ember: 0xff5a2a, cold: 0xb8e4ff, gem: 0xb48cff });
// the face's surface depth at (r, u) (an ellipsoid), and a feature's depth just proud of it
const surf = (r, u) => MD * Math.sqrt(Math.max(0, 1 - (r / MR) ** 2 - (u / MU) ** 2));
const SEG = .04; // a mouth stroke's half length as built (scaled to its length each frame)
function buildHingeMesh(tier, side) {
  const T = R.tiers[tier] || R.tiers.full, detail = tier === 'full' ? 1 : tier === 'low' ? .4 : .7, B = meshBuilder(HINGE_SKELETON, detail);
  // the face: a half ellipsoid forward of the rim
  const rings = []; for (let i = 0; i <= T.rings; i++) { const a = MD * i / T.rings; rings.push([a, Math.sqrt(Math.max(0, 1 - (a / MD) ** 2))]); }
  B.bone('mask').color(C.glaze).lathe({ at: [0, 0, 0], rings, rs: MR, us: MU, seg: T.seg, minSeg: 10, caps: false });
  // the lacquered back over the rim, the gold band round it, the brass knuckles on the hinge side (the first mask's -r, the second's +r)
  B.color(C.lacquer[side]).lathe({ at: [0, 0, 0], rings: [[-.004, 1], [-.03, .94], [-.034, 0]], rs: MR, us: MU, seg: T.seg, minSeg: 10, caps: false });
  if (tier !== 'low') B.color(C.gold, E_GILT).lathe({ at: [0, 0, 0], rings: [[-.012, 1.03], [.018, 1.03]], rs: MR, us: MU, seg: T.seg, minSeg: 10, caps: false });
  B.color(C.brass); const hs = side === 0 ? -1 : 1; for (const k of [-.45, 0, .45]) B.box({ at: [0, hs * MR * Math.sqrt(1 - k * k) * 1.02, MU * k], size: [.035, .03, .065], bevel: 0 });
  // the violet gem on the brow
  B.color(C.gem, E_GEM).box({ at: [surf(0, MU * FC.gem) + FC.proud, 0, MU * FC.gem], U: [0, 0, 1], F: [1, 0, 0], size: [.01, .03, .045], bevel: 0 });
  // the pupils (lit only in a move's windup): ember and cold, one of each in each socket
  for (const s of [-1, 1]) { const r = s * MR * FC.eyeR, u = MU * FC.eyeU, f = surf(r, u) + .03;
    B.color(C.ember, E_EMBER).box({ at: [f, r, u], size: [.006, .03, .03], bevel: 0 }); B.color(C.cold, E_COLD).box({ at: [f + .002, r, u], size: [.006, .026, .026], bevel: 0 }); }
  // the sockets (built about their bone's origin, placed each frame)
  for (const b of ['sockL', 'sockR']) B.bone(b).color(C.hollow).ellipsoid({ at: [0, 0, 0], radius: [.012, MR * FC.eyeW, MU * FC.eyeH], rings: 3, seg: 10, minSeg: 8 });
  // the lids: porcelain plates over the sockets, a hair darker so their edge reads
  for (const b of ['lidL', 'lidR', 'lowL', 'lowR']) B.bone(b).color(C.lid).box({ at: [0, 0, 0], size: [.008, MR * FC.eyeW * 1.15, MU * FC.eyeH * .95], bevel: 0 });
  // the brows: painted strokes
  for (const b of ['browL', 'browR']) B.bone(b).color(C.ink).box({ at: [0, 0, 0], size: [.006, MR * (FC.browOut - FC.browIn) * .55, .014], bevel: 0 });
  // the mouth: four strokes along its line, two along its lower lip, its gape and teeth
  for (const b of [...MOUTH, ...LIP]) B.bone(b).color(C.ink).box({ at: [0, 0, 0], size: [.006, SEG, .011], bevel: 0 });
  B.bone('maw').color(C.hollow).ellipsoid({ at: [0, 0, 0], radius: [.01, .1, .1], rings: 3, seg: 12, minSeg: 8 });
  B.bone('teeth').color(C.teeth); for (let i = 0; i < 5; i++) { const r = (i - 2) * .036; B.box({ at: [.004, r, .035], size: [.004, .013, .016], bevel: 0, taper: .9 }); B.box({ at: [.004, r + .018, -.035], size: [.004, .012, .014], bevel: 0 }); }
  // painted tears (shown on a sad face)
  for (const b of ['tearL', 'tearR']) { B.bone(b).color(C.tear, E_GILT).box({ at: [0, 0, -.06], size: [.004, .009, .06], bevel: 0 }); B.box({ at: [0, 0, -.13], size: [.005, .02, .022], bevel: 0 }); }
  return B.done();
}
const MESHES = [{ full: null, balanced: null, low: null }, { full: null, balanced: null, low: null }];
export function hingeMesh(tier = 'full', foe = null) { const side = foe?.hingeSide === 1 ? 1 : 0; return MESHES[side][tier] ||= buildHingeMesh(tier, side); }

export function createHingeTrack() {
  return {
    pose: createPose(HINGE_SKELETON), yaw: NaN, at: NaN, hp: NaN, hitAt: -Infinity, deathAt: null, x: 0, y: 0, z: 0, face: new Float64Array(HINGE_FACE_PARAMS),
    frame: { kind: 'hingePair', tier: 'full', mesh: null, skin: null, boneCount: HINGE_SKELETON.count, alpha: 1, hit: 0, emitK: new Float32Array(4), emitA: new Float32Array(4),
      x: 0, y: 0, z: 0, yaw: 0, scale: 1, shadow: 1, air: 0, feet: new Float64Array(4), phase: '', contact: 0, cloud: false },
  };
}
const ease = (cur, want, k) => cur + Math.atan2(Math.sin(want - cur), Math.cos(want - cur)) * k;
// place a feature bone at (r, u) on the face (just proud), turned `roll` in the face's plane, scaled `k`
function feat(P, b, r, u, roll = 0, k = 1, lift = 0) { setOffset(P, b, surf(r, u) + FC.proud + lift, r, u); setEuler(P, b, 0, 0, roll); P.scl[b] = k; resolveBone(P, b); }
// a quadratic's point (the mouth's curves) into Q[0], Q[1]
const Q = new Float64Array(2); function bez(x0, y0, cx, cy, x1, y1, t) { const a = (1 - t) * (1 - t), b = 2 * (1 - t) * t, c = t * t; Q[0] = a * x0 + b * cx + c * x1; Q[1] = a * y0 + b * cy + c * y1; }
function strokeAlong(P, b, x0, y0, cx, cy, x1, y1, t0, t1, lift) { bez(x0, y0, cx, cy, x1, y1, t0); const ax = Q[0], ay = Q[1]; bez(x0, y0, cx, cy, x1, y1, t1); const bx = Q[0], by = Q[1], len = Math.hypot(bx - ax, by - ay);
  feat(P, b, (ax + bx) / 2, (ay + by) / 2, Math.atan2(by - ay, bx - ax), Math.max(.15, len / (2 * SEG)), lift); }
export function sampleHinge(tr, e, env) {
  const now = env.now, reduce = !!env.reduce, S = Math.max(.25, Math.min(5, Number(env.scale) || 1)), P = tr.pose;
  const gapMs = Number.isFinite(tr.at) ? now - tr.at : Infinity, dt = Number.isFinite(gapMs) ? Math.min(.1, Math.max(0, gapMs / 1000)) : 0; tr.at = now;
  const dead = !!env.dead; if (dead && tr.deathAt == null) tr.deathAt = now; if (!dead) { tr.deathAt = null; tr.x = env.x; tr.y = env.y; tr.z = (Number(env.z) || 0) + (Number.isFinite(e.hingeAlt) ? e.hingeAlt : HINGE.body.alt) * S; }
  const death = tr.deathAt == null ? 0 : (now - tr.deathAt) / R.deathMs; if (death >= 1) return null;
  const join = clamp01(Number(e.hingeJoin) || 0), h = hingeFace(e); let want = Math.atan2(h.y, h.x);
  if (join > .5) want = Number(e.hingeSpin) || 0; else if (env.target && !dead) { const tx = env.target.x - e.x, ty = env.target.y - e.y; if (Math.hypot(tx, ty) > .2) want = Math.atan2(ty, tx); }
  if (!Number.isFinite(tr.yaw)) tr.yaw = want; tr.yaw = ease(tr.yaw, want, join > .5 ? 1 : dt > 0 ? Math.min(1, dt * R.turnRate) : 1);
  if (!dead && Number.isFinite(tr.hp) && e.hp < tr.hp) tr.hitAt = now; tr.hp = e.hp; const hT = (now - tr.hitAt) / 1000, hit = hT < .3 ? kick(hT, 18, 10) : 0;
  const gather = clamp01(Number(e.hingeWind) || 0), ting = Number(e.hingeTing) < HINGE.pair.ting ? 1 - Number(e.hingeTing) / HINGE.pair.ting : 0, flinch = Math.sin(Math.PI * hingeMorph(e));
  resetPose(P); setEuler(P, BI.root, tr.yaw, 0, 0); P.scl[BI.root] = S; resolveBone(P, BI.root, tr.x, tr.y, dead ? tr.z * (1 - span(death, 0, 1)) : tr.z);
  // the mask: tipped back in a windup (not joined), a shiver on a ting, a flinch as its face changes, a tumble as it shatters
  setEuler(P, BI.mask, (reduce ? 0 : ting * .08 * Math.sin(now / 18)), (-gather * .2 + hit * .15) * (1 - join) + (dead ? death * 1.2 : 0), flinch * .05); P.scl[BI.mask] = 1 - flinch * .03; resolveBone(P, BI.mask);
  // the face, from its numbers (L is the viewer's left: the mask's +r)
  const V = hingeFaceParams(e, tr.face), hollow = V[17], eu = MU * FC.eyeU, eh = MU * FC.eyeH;
  for (let i = 0; i < 2; i++) { const sr = i === 0 ? 1 : -1, r = sr * MR * FC.eyeR, lid = V[4 + i], low = V[7], slant = V[6];
    feat(P, BI[i ? 'sockR' : 'sockL'], r, eu, 0, 1 + hollow * .25, -.002);
    feat(P, BI[i ? 'lidR' : 'lidL'], r, eu + eh * (1.95 - 2.05 * lid), sr * slant * .45, 1, -.03 + .05 * Math.min(1, lid * 5));
    feat(P, BI[i ? 'lowR' : 'lowL'], r, eu - eh * (1.95 - 1.7 * low), -sr * slant * .15, 1, -.03 + .05 * Math.min(1, low * 5));
    const tilt = V[i * 2], raise = V[i * 2 + 1], bu = MU * (FC.browU + raise * .12), br = sr * MR * (FC.browIn + FC.browOut) / 2;
    feat(P, BI[i ? 'browR' : 'browL'], br, bu - tilt * MU * .03, -sr * tilt * .32, 1 + Math.max(0, -V[0] - V[2]) * .15, .035);
    feat(P, BI[i ? 'tearR' : 'tearL'], r * .98, eu - eh * 1.1, 0, Math.max(.001, V[13] * (i ? .7 : 1)), .036); }
  { const open = Math.max(0, V[11]), mw = MR * FC.mouthW * V[10] * (1 - open * .12), mu = MU * FC.mouthU, drop = open * MU * FC.gape * .32, ul = mu + V[8] * MU * .1 - drop, ur = mu + V[9] * MU * .1 - drop, cy = mu - (V[8] + V[9]) * .5 * MU * .14 + open * MU * .02, by = cy - open * MU * FC.gape;
    // the line from the viewer's left corner (+r) to the right (-r) through its control; the lower lip under it when it gapes
    for (let k = 0; k < 4; k++) strokeAlong(P, BI[MOUTH[k]], mw, ul, 0, cy + (cy - by) * .25, -mw, ur, k / 4, (k + 1) / 4, .012);
    for (let k = 0; k < 2; k++) strokeAlong(P, BI[LIP[k]], mw, ul, 0, by - (cy - by) * .35, -mw, ur, k / 2, (k + 1) / 2, .012);
    // the gape: a dark disc filling the space between the two curves (their middles), never wider than the mouth
    const top = (ul + ur) / 4 + (cy + (cy - by) * .25) / 2, bot = (ul + ur) / 4 + (by - (cy - by) * .35) / 2, gape = open > .04 ? Math.max(.001, Math.min((top - bot) / 2 / .1 * .92, mw / .1 * .95)) : .001;
    feat(P, BI.maw, 0, (top + bot) / 2, 0, gape, -.003); feat(P, BI.teeth, 0, (top + bot) / 2, 0, V[12] > .5 && open > .12 ? Math.min(1, (cy - by) / .1) : .001, .01); }
  writeSkin(P);
  const F = tr.frame, life = dead ? 1 - span(death, .3, 1) : 1, both = Number(e.hingeBoth) < HINGE.pair.both ? 1 - Number(e.hingeBoth) / HINGE.pair.both : 0, glow = clamp01(Number(e.hingeGlow) || 0), pulse = reduce ? 1 : .85 + .15 * Math.sin(now / 80);
  F.emitK[0] = life * (.9 + both * 1.5 + clamp01(Number(e.hingeCrack) || 0) * .8 + (reduce ? 0 : .1 * Math.sin(now / 300)));
  F.emitK[1] = life * (.9 + .5 * glow * pulse); F.emitK[2] = life * (1 + .6 * glow * pulse); F.emitK[3] = life * (.35 + V[16] * glow * .9 * pulse);
  F.emitA[0] = 1; F.emitA[1] = clamp01(V[14] * glow * 1.6); F.emitA[2] = clamp01(V[15] * glow * 1.6); F.emitA[3] = 1;
  F.tier = env.tier || 'full'; F.mesh = hingeMesh(F.tier, e); F.skin = P.skin; F.alpha = life;
  F.hit = Math.max(0, Math.min(1, Number(e.hitFlash) || 0)) * .8 + Math.max(0, hit) * .3 + ting * .5 + both * .6;
  F.x = tr.x; F.y = tr.y; F.z = tr.z; F.yaw = tr.yaw; F.scale = S; F.air = Number.isFinite(e.hingeAlt) ? e.hingeAlt : HINGE.body.alt; F.shadow = join > .5 && e.hingeSide === 1 ? 0 : 1;
  F.phase = e.pack?.attack ? `${e.pack.attack}:${e.pack.phase}` : dead ? 'death' : e.hingeTorn ? 'torn' : 'move'; F.contact = 0; F.cloud = false;
  return F;
}
// The beam and the moves in the air in Close View (close-view.ts hands its card helper): the beam as a row of cards between the two masks at
// their height (a soft glow and a white-gold core, at most `maxBeam`), a tear as a falling blue card over its mark, a fork as a column of
// white-blue light, a blob as an orange glow on its arc, a ring of sound as a few pale cards along its arc, a crawler as a dull rust glint (the cards add light), a
// frost mote a pale one, a lava puddle's glow. Reduced motion: steady.
export function drawHingeCloseFx(enemies, card, reduce = false, now = 0) {
  const Cd = R.cards, alt = HINGE.body.alt;
  for (const e of enemies || []) {
    if (e.kind !== 'hingePair' || e.dead) continue; const F = e.hingeFx;
    if (F) {
      for (const q of F.drops) { if (!q.on) continue;
        if (q.kind === 0) { if (!(q.warn > 0) || q.warn > HINGE.rain.fall) continue; const z = (q.warn / HINGE.rain.fall) * 2.2; card(q.x + .5, q.y + .62, z, z + .22, .07, 11, .9, Cd.tear, 0); }
        else if (!(q.warn > 0)) { const k = Math.min(1, (q.t - q.total) / HINGE.thunder.strike); card(q.x + .5, q.y + .62, 0, 3.2, .12, 11, 1 - k, Cd.bolt, 0); card(q.x + .5, q.y + .62, 0, 3.2, .04, 11, 1 - k, 0xffffff, 0); } }
      for (const b of F.blobs) { if (!b.on || b.t < 0) continue; const k = Math.min(1, b.t / b.flight), z = alt * (1 - k) + HINGE.blob.arc * 4 * k * (1 - k), x = b.x0 + (b.x1 - b.x0) * k + .5, y = b.y0 + (b.y1 - b.y0) * k + .62; card(x, y, z - .14, z + .14, .17, 11, 1, Cd.blob, 0); }
      for (const u of F.puddles) { if (!u.on) continue; card(u.x + .5, u.y + .62, 0, .16, u.r * .8, 11, .55 * Math.min(1, (u.life - u.t) / .6), Cd.lava, 0); }
      for (const r of F.rings) { if (!r.on) continue; const k = r.r / Math.max(.01, r.reach), a = Math.atan2(r.ay, r.ax), z = alt * (1 - k * .7);
        for (let i = 0; i < Cd.maxRing; i++) { const t = a + r.half * (i / (Cd.maxRing - 1) * 2 - 1); card(r.x + .5 + Math.cos(t) * r.r, r.y + .62 + Math.sin(t) * r.r, z - .12, z + .12, .14, 11, (1 - k) * .8, Cd.sound, 0); } }
      for (const m of F.swarm) { if (!m.on) continue; const k = m.t / Math.max(.01, m.life), z = alt * (1 - k) * (1 - k * .3);
        if (m.kind === 0) { const eye = m.seed % 3 === 0 ? (m.seed % 2 ? 1 : -1) * .19 * (1 - k) : 0, ez = m.seed % 3 === 0 ? .32 * (1 - k) : 0; card(m.x + .5 + eye, m.y + .62, z + ez - .09, z + ez + .09, .13, 11, 1 - k * .4, Cd.crawler, 0); /* the fx pass adds light: a crawler is a dull rust glint */ if (m.seed % 2 === 0) card(m.x + .5 + eye, m.y + .62, z + ez - .02, z + ez + .02, .025, 11, 1 - k, Cd.ember, 0); }
        else card(m.x + .5, m.y + .62, z - .04, z + .04, .05, 11, (1 - k) * .9, Cd.frost, 0); }
    }
    if (e.hingeSide !== 0) continue; const q = hingePartnerOf(e, enemies); if (!q || !hingeBeamOn(e, q)) continue;
    const za = Number.isFinite(e.hingeAlt) ? e.hingeAlt : alt, zb = Number.isFinite(q.hingeAlt) ? q.hingeAlt : alt, len = Math.hypot(q.x - e.x, q.y - e.y), n = Math.min(Cd.maxBeam, Math.max(3, Math.ceil(len / .28))), flick = reduce ? 1 : 1 + .1 * Math.sin(now / 50);
    for (let i = 1; i < n; i++) { const k = i / n, x = e.x + (q.x - e.x) * k + .5, y = e.y + (q.y - e.y) * k + .62, z = za + (zb - za) * k;
      card(x, y, z - .08 * flick, z + .08 * flick, .16, 11, .7, Cd.beam, 0); card(x, y, z - .025, z + .025, .06, 11, 1, Cd.beamHot, 0); }
  }
}
