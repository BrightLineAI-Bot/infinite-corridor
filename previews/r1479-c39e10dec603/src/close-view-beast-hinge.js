// The Hinge Pair in Close View (Tim, 2026-12-27). Each mask is a small body of three bones on the shared beast rig (and its root): the mask
// (an oval of white glaze, its eyes and mouth dark crescents turned up or down, the smiling one's gold leaf, the weeping one's blue tear,
// emissive channel 1 for its gilt and tear), and the two covers of its frame (cloth over board, a gilt rule, the cream page block at the
// fore-edge, brass at the spine) that swing about the spine like a book's covers. The two masks take the pair's own two slots (`pair`,
// close-view.ts), never a world beast's. The beam between them and the falling tears stand up as cards (drawHingeCloseFx).
// It reads only the pose contract (hinge-pair.ts): nothing here changes timing, damage, reach or targeting. Reduced motion: no bob or pulse.
import { defineSkeleton, createPose, resetPose, setEuler, setOffset, resolveBone, writeSkin, meshBuilder, clamp01, kick, span } from "./close-view-beast-rig.js?v=r1479-c39e10dec603";
import { HINGE, hingeFace, hingePartnerOf, hingeBeamOn } from "./hinge-pair.js?v=r1479-c39e10dec603";

export const HINGE_CV = Object.freeze({
  closeViewScale: 1, // the mask a tile and a half tall, as in the standard view
  mask: Object.freeze([.07, .52, .74]), cover: Object.freeze([.022, .4, .8]), spine: .05, pages: .03,
  tiers: Object.freeze({ full: Object.freeze({ rings: 12, seg: 24 }), balanced: Object.freeze({ rings: 8, seg: 14 }), low: Object.freeze({ rings: 5, seg: 9 }) }),
  triangles: Object.freeze({ full: 1400, balanced: 800, low: 450 }), turnRate: 6, deathMs: 900,
  // the covers' swing about the spine (radians off flat open): shut they fold back behind the mask
  shut: 1.25,
  cards: Object.freeze({ beam: 0xffe8a8, beamHot: 0xfffbe8, tear: 0x4f8fd8, maxBeam: 22 }),
});
const R = HINGE_CV;
export const HINGE_SKELETON = defineSkeleton([
  { name: 'root', parent: null, at: [0, 0, 0] },
  { name: 'mask', parent: 'root', at: [.04, 0, 0] },
  { name: 'coverL', parent: 'root', at: [-.03, R.spine, 0] }, { name: 'coverR', parent: 'root', at: [-.03, -R.spine, 0] },
]);
export const HINGE_BONES = HINGE_SKELETON.count;
const BI = HINGE_SKELETON.index, E_GILT = 1;
const C = Object.freeze({ glaze: 0xf6f1e6, glazeMid: 0xd8d0bf, ink: 0x15121c, gold: 0xd8b24a, tear: 0x4f8fd8, cover: [0x1f3463, 0x5e1622], coverDark: [0x101b36, 0x330a12], brass: 0xc39a43, pages: 0xefe3c4 });
function buildHingeMesh(tier, side) {
  const T = R.tiers[tier] || R.tiers.full, detail = tier === 'full' ? 1 : tier === 'low' ? .4 : .7, B = meshBuilder(HINGE_SKELETON, detail), [mf, mr, mu] = R.mask, up = side === 0 ? 1 : -1;
  // the mask: a shallow glazed dome facing forward (+f), its rim a little darker
  B.bone('mask').color(C.glaze).ellipsoid({ at: [0, 0, 0], radius: [mf, mr, mu], rings: T.rings, seg: T.seg, minSeg: 8 });
  // its features, just proud of the glaze: crescent eyes and a crescent mouth of short tilted strokes (arched up smiling, down weeping),
  // brows above; `seg(r, u, len, tilt)` a stroke at (r, u) on the face, `len` either side, tilted `tilt` radians in the face's plane
  B.color(C.ink); const seg = (r, u, len, tilt, w = .016, f = mf * .9) => B.box({ at: [f, r, u], F: [1, 0, 0], U: [0, -Math.sin(tilt), Math.cos(tilt)], size: [.008, len, w], bevel: 0 });
  for (const s of [-1, 1]) { const er = s * mr * .38, eu = mu * .17; seg(er - .045, eu, .05, up * .55); seg(er + .045, eu, .05, -up * .55); seg(er, eu + up * .025, .03, 0, .014);
    seg(s * mr * .4, mu * .42 + (up > 0 ? 0 : .02), mr * .17, s * (up > 0 ? -.12 : .3), .01, mf * .86); }
  { const mu0 = -mu * .38; seg(0, mu0 - up * .03, mr * .16, 0, .022); for (const s of [-1, 1]) seg(s * mr * .27, mu0 + up * .01, mr * .13, s * up * .5, .02); }
  if (side === 0) { B.color(C.gold, E_GILT); for (const s of [-1, 1]) B.box({ at: [mf * .82, s * mr * .58, -mu * .1], size: [.006, .035, .05], bevel: 0 }); }
  else { B.color(C.tear, E_GILT); B.box({ at: [mf * .86, -mr * .38, -mu * .02], size: [.006, .014, mu * .16], bevel: 0 }); B.box({ at: [mf * .84, -mr * .38, -mu * .22], size: [.006, .03, .03], bevel: 0 }); }
  // the covers: a board each from the spine outward (+r on the left, -r on the right), the page block at its fore-edge, brass at the spine
  for (const [bone, s] of [['coverL', 1], ['coverR', -1]]) { const [cf, cr, cu] = R.cover;
    B.bone(bone).color(C.cover[side]).box({ at: [0, s * cr, 0], size: [cf, cr, cu], bevel: .2 });
    B.color(C.pages).box({ at: [-cf * 2.2, s * (cr * 1.9), 0], size: [R.pages, cr * .1, cu * .94], bevel: 0 });
    if (tier !== 'low') { B.color(C.gold, E_GILT); for (const z of [-1, 1]) B.box({ at: [cf * 1.05, s * cr, z * cu * .86], size: [.004, cr * .86, .008], bevel: 0 }); B.box({ at: [cf * 1.05, s * cr * 1.86, 0], size: [.004, .008, cu * .86], bevel: 0 }); }
    B.color(C.brass); for (const z of [-.6, 0, .6]) B.box({ at: [0, s * .01, z * cu], size: [.03, .03, .07], bevel: .2 }); }
  B.color(C.coverDark[side]).box({ at: [-.03, 0, 0], size: [.03, R.spine, R.cover[2]], bevel: .1 });
  return B.done();
}
const MESHES = [{ full: null, balanced: null, low: null }, { full: null, balanced: null, low: null }];
export function hingeMesh(tier = 'full', foe = null) { const side = foe?.hingeSide === 1 ? 1 : 0; return MESHES[side][tier] ||= buildHingeMesh(tier, side); }

export function createHingeTrack() {
  return {
    pose: createPose(HINGE_SKELETON), yaw: NaN, at: NaN, hp: NaN, hitAt: -Infinity, deathAt: null, x: 0, y: 0, z: 0,
    frame: { kind: 'hingePair', tier: 'full', mesh: null, skin: null, boneCount: HINGE_SKELETON.count, alpha: 1, hit: 0, emitK: new Float32Array(4), emitA: new Float32Array(4),
      x: 0, y: 0, z: 0, yaw: 0, scale: 1, shadow: 1, air: 0, feet: new Float64Array(4), phase: '', contact: 0, cloud: false },
  };
}
const ease = (cur, want, k) => cur + Math.atan2(Math.sin(want - cur), Math.cos(want - cur)) * k;
export function sampleHinge(tr, e, env) {
  const now = env.now, reduce = !!env.reduce, S = Math.max(.25, Math.min(5, Number(env.scale) || 1)), P = tr.pose;
  const gapMs = Number.isFinite(tr.at) ? now - tr.at : Infinity, dt = Number.isFinite(gapMs) ? Math.min(.1, Math.max(0, gapMs / 1000)) : 0; tr.at = now;
  const dead = !!env.dead; if (dead && tr.deathAt == null) tr.deathAt = now; if (!dead) { tr.deathAt = null; tr.x = env.x; tr.y = env.y; tr.z = (Number(env.z) || 0) + (Number.isFinite(e.hingeAlt) ? e.hingeAlt : HINGE.body.alt) * S; }
  const death = tr.deathAt == null ? 0 : (now - tr.deathAt) / R.deathMs; if (death >= 1) return null;
  const h = hingeFace(e); let want = Math.atan2(h.y, h.x); if (env.target && !dead) { const tx = env.target.x - e.x, ty = env.target.y - e.y; if (Math.hypot(tx, ty) > .2) want = Math.atan2(ty, tx); }
  if (!Number.isFinite(tr.yaw)) tr.yaw = want; tr.yaw = ease(tr.yaw, want, dt > 0 ? Math.min(1, dt * R.turnRate) : 1);
  if (!dead && Number.isFinite(tr.hp) && e.hp < tr.hp) tr.hitAt = now; tr.hp = e.hp; const hT = (now - tr.hitAt) / 1000, hit = hT < .3 ? kick(hT, 18, 10) : 0;
  const open = clamp01(Number(e.hingeOpen) || 0), gather = clamp01(Number(e.hingeWind) || 0), ting = Number(e.hingeTing) < HINGE.pair.ting ? 1 - Number(e.hingeTing) / HINGE.pair.ting : 0;
  resetPose(P); setEuler(P, BI.root, tr.yaw, 0, 0); P.scl[BI.root] = S; resolveBone(P, BI.root, tr.x, tr.y, dead ? tr.z * (1 - span(death, 0, 1)) : tr.z);
  // the mask: tipped back in a windup, a shiver on a ting, a tumble as it shatters
  setEuler(P, BI.mask, (reduce ? 0 : ting * .08 * Math.sin(now / 18)), -gather * .2 + hit * .15 + (dead ? death * 1.2 : 0), 0); P.scl[BI.mask] = 1; resolveBone(P, BI.mask);
  // the covers: about the spine, open toward flat, shut folded back behind
  const sw = (1 - open) * R.shut; setEuler(P, BI.coverL, sw, 0, 0); setEuler(P, BI.coverR, -sw, 0, 0); P.scl[BI.coverL] = P.scl[BI.coverR] = 1; resolveBone(P, BI.coverL); resolveBone(P, BI.coverR);
  writeSkin(P);
  const F = tr.frame, life = dead ? 1 - span(death, .3, 1) : 1, both = Number(e.hingeBoth) < HINGE.pair.both ? 1 - Number(e.hingeBoth) / HINGE.pair.both : 0;
  F.emitK[0] = life * (.9 + both * 1.5 + clamp01(Number(e.hingeCrack) || 0) * .8 + (reduce ? 0 : .1 * Math.sin(now / 300))); F.emitK[1] = 0; F.emitK[2] = 0; F.emitK[3] = 0;
  F.emitA[0] = 1; F.emitA[1] = 0; F.emitA[2] = 0; F.emitA[3] = 0;
  F.tier = env.tier || 'full'; F.mesh = hingeMesh(F.tier, e); F.skin = P.skin; F.alpha = life;
  F.hit = Math.max(0, Math.min(1, Number(e.hitFlash) || 0)) * .8 + Math.max(0, hit) * .3 + ting * .5 + both * .6;
  F.x = tr.x; F.y = tr.y; F.z = tr.z; F.yaw = tr.yaw; F.scale = S; F.air = Number.isFinite(e.hingeAlt) ? e.hingeAlt : HINGE.body.alt; F.shadow = 1;
  F.phase = e.pack?.attack ? `${e.pack.attack}:${e.pack.phase}` : dead ? 'death' : e.hingeTorn ? 'torn' : 'move'; F.contact = 0; F.cloud = false;
  return F;
}
// The beam and the tears in Close View (close-view.ts hands its card helper): the beam as a row of cards between the two masks at their
// height (a soft glow and a white-gold core, at most `maxBeam`), a tear as a falling blue card over its mark. Reduced motion: steady.
export function drawHingeCloseFx(enemies, card, reduce = false, now = 0) {
  const Cd = R.cards;
  for (const e of enemies || []) {
    if (e.kind !== 'hingePair' || e.dead) continue; const F = e.hingeFx;
    if (F) for (const q of F.tears) { if (!q.on || !(q.warn > 0) || q.warn > HINGE.rain.fall) continue; const z = (q.warn / HINGE.rain.fall) * 2.2; card(q.x + .5, q.y + .62, z, z + .22, .07, 11, .9, Cd.tear, 0); }
    if (e.hingeSide !== 0) continue; const q = hingePartnerOf(e, enemies); if (!q || !hingeBeamOn(e, q)) continue;
    const za = Number.isFinite(e.hingeAlt) ? e.hingeAlt : HINGE.body.alt, zb = Number.isFinite(q.hingeAlt) ? q.hingeAlt : HINGE.body.alt, len = Math.hypot(q.x - e.x, q.y - e.y), n = Math.min(Cd.maxBeam, Math.max(3, Math.ceil(len / .28))), flick = reduce ? 1 : 1 + .1 * Math.sin(now / 50);
    for (let i = 1; i < n; i++) { const k = i / n, x = e.x + (q.x - e.x) * k + .5, y = e.y + (q.y - e.y) * k + .62, z = za + (zb - za) * k;
      card(x, y, z - .08 * flick, z + .08 * flick, .16, 11, .7, Cd.beam, 0); card(x, y, z - .025, z + .025, .06, 11, 1, Cd.beamHot, 0); }
  }
}
