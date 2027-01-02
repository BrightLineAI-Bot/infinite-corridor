// The Errata in Close View: the same swarm as its Standard View art (page-swarm.js?v=r1576-4ffd8866bdf4's cards, aimed by errata-moves.ts), on the shared
// beast rig (close-view-beast-rig.ts), so the views agree. No new GPU path: 40 bones, the beast slot's most. Bone 0 is the True Page
// (gilt, its light emissive channel 1); each of the other 39 rides one card of the pool (every third: ERRATA_CV.lead) and carries a small
// sheaf of flat two-sided pages round it (`sheaf` by tier: 5 on full, 3 on balanced, 1 on low, so 195, 117 or 39 pages and the True
// Page), turned and flipped by that card's spin. Meshes are built once per tier and cached; a frame writes only the bones. No allocation
// per frame. The AAA pass (2026-12-28): sheaves on the line from the camera to her, or near the camera, are drawn small (ERRATA_CV.lens),
// the Reading Face's eyes, brows and mouth carry gilt and ink sheets while it is held (ERRATA_CV.features), and the swarm is admitted
// while the True Page's card is out of view (close-view-beasts.ts `offscreen`).
import { ERRATA, ERRATA_SWARM } from "./errata.js?v=r1576-4ffd8866bdf4";
import { errataSwarm } from "./errata-moves.js?v=r1576-4ffd8866bdf4";
import { ERRATA_ART } from "./errata-render.js?v=r1576-4ffd8866bdf4";
import { defineSkeleton, createPose, resetPose, setWorldAxes, resolveBone, writeSkin, meshBuilder, clamp01, TIER_DETAIL } from "./close-view-beast-rig.js?v=r1576-4ffd8866bdf4";

const wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const hex = (s) => parseInt(s.slice(1), 16), A = ERRATA_ART;
const COL = Object.freeze({ paper: hex(A.paper), paperMid: hex(A.paperMid), paperBack: hex(A.paperBack), gilt: hex(A.gilt), giltHi: hex(A.giltHi), kindle: 0xff9a3c, kindleHot: 0xffe2a8, paste: hex(A.pastePaper), seal: hex(A.pasteSeal), ink: hex(A.ink) });
// Its budget (well inside the beast slot's), its emissive channel (1 the True Page), the cards each bone rides (every `lead`th), a page's
// half size (tiles), each tier's sheaf, the sheaf's offsets in the bone's frame, and its fade over her (the chase camera rides behind
// her: a page storm on top of her would hide her and the marks under it).
// The second wave (2026-12-28): the Kindled Leaves' bones carry a kindled rim (channel 2, shown only while they burn: `kindle`), the
// Paste's bones a large pasted sheet with a seal (channel 3, shown only while pasted: `paste`, its size and the share of the light).
export const ERRATA_CV = Object.freeze({ triangles: Object.freeze({ full: 1200, balanced: 800, low: 400 }), emit: Object.freeze({ page: 1, kindle: 2, paste: 3, feature: 4 }), lead: 3, deathMs: 4200,
  kindle: Object.freeze({ size: 1.15, glow: 1.9, face: 1.3 }), held: .2, // a held shape's pages, larger (so the shape reads whole from the chase camera)
  pasteSheet: Object.freeze({ f: .95, u: 1.45, light: .95, dy: .32 }),
  card: Object.freeze([.21, .16]), sheaf: Object.freeze({ full: 5, balanced: 3, low: 1 }),
  offsets: Object.freeze([Object.freeze([0, 0, 0]), Object.freeze([.2, .1, .08]), Object.freeze([-.19, -.08, .12]), Object.freeze([.08, -.12, -.16]), Object.freeze([-.1, .13, -.11])]), fade: Object.freeze({ over: .7, near: 1.5 }),
  // the AAA pass (2026-12-28; Tim: the swarm crowds Close View when it hovers between the camera and her): a sheaf within `clear` tiles
  // of the ground's line from the camera (env.target.cx/cy/cz) to her, short of her, shrinks to `small` of itself (eased over `soft`
  // tiles), and any sheaf nearer the camera than `lens` tiles shrinks with its distance (never under `small`), so the pages never fill
  // the lens and she is always seen through them (`camZ`: the camera's height when it is not known)
  lens: Object.freeze({ clear: .6, soft: .5, small: .22, lens: 3, camZ: 3 }),
  // the Reading Face's features (the AAA pass: in Close View its pages read as a wall): while the face is held, the pages at its eyes
  // carry a gilt sheet (lit), those at its brows, nose and mouth an ink one (emissive channel 4, shown with the face's alignment); its
  // light (kept at 1: above it runs white-hot and greys the ink), a little more as the features kindle (`kindle`); the sheet's size (of
  // a page); the pages drawn `tight` of their size while the face is held (by feature: the outline, an eye, a brow or the nose, the
// mouth), so the two eyes and the mouth read apart
  features: Object.freeze({ glow: 1, kindle: .15, size: 1.05, tight: Object.freeze([1, .45, .7, .7]) }) });
// which face feature each bone's card lies on in the face shape (errata-moves.ts ERRATA_SHAPES.face: card i takes point (i * stride)
// mod cards; points 56-87 the eyes, 88-105 the brows and nose, 106-119 the mouth): 1 an eye, 2 a brow or the nose, 3 the mouth (the
// low tier draws the eyes and the mouth)
const FEATURE = new Uint8Array(40); for (let j = 0; j < 39; j++) { const k = (j * 3 * ERRATA_SWARM.stride) % ERRATA_SWARM.cards; FEATURE[j + 1] = k >= 56 && k < 88 ? 1 : k >= 106 && k < 120 ? 3 : k >= 88 ? 2 : 0; }
// the bones the Kindled Leaves' and the Paste's cards ride (card i rides bone i / lead + 1)
const LEAF_BONE = new Uint8Array(40), PASTE_BONE = new Uint8Array(40); for (const i of ERRATA.leaves.cards) LEAF_BONE[i / 3 + 1] = 1; for (const i of ERRATA.paste.cards) PASTE_BONE[i / 3 + 1] = 1;
const BONES = [{ name: "page", parent: null, at: [0, 0, 0] }]; for (let j = 0; j < 39; j++) BONES.push({ name: `c${j}`, parent: null, at: [0, 0, 0] });
export const ERRATA_SKELETON = defineSkeleton(BONES);
export const ERRATA_BONES = ERRATA_SKELETON.count;

// ---------------------------------------------------------------- the mesh (built once per tier)
// a page in its bone's frame: flat in the f-u plane (its face along r), both sides
function page(mb, at, hf, hu, tilt) {
  const c = Math.cos(tilt), s = Math.sin(tilt), P = (a, b) => [at[0] + a * c, at[1] + a * s * .4, at[2] + b];
  const pts = [P(-hf, -hu), P(hf, -hu), P(hf, hu), P(-hf, hu)]; mb.poly(pts); mb.poly(pts, true);
}
function buildMesh(tier) {
  const mb = meshBuilder(ERRATA_SKELETON, TIER_DETAIL[tier] ?? 1), n = ERRATA_CV.sheaf[tier] ?? 1, [hf, hu] = ERRATA_CV.card;
  mb.bone("page").color(COL.gilt, ERRATA_CV.emit.page); page(mb, [0, 0, 0], hf * 1.4, hu * 1.9, 0); mb.color(COL.giltHi, ERRATA_CV.emit.page); page(mb, [0, .01, 0], hf * .9, hu * 1.3, 0);
  for (let j = 0; j < 39; j++) { mb.bone(`c${j}`); for (let k = 0; k < n; k++) { mb.color(k % 3 === 0 ? COL.paper : k % 3 === 1 ? COL.paperMid : COL.paperBack); page(mb, ERRATA_CV.offsets[k], hf, hu, k * .9 + j * .37); }
    if (LEAF_BONE[j + 1]) { const K = ERRATA_CV.kindle; mb.color(COL.kindle, ERRATA_CV.emit.kindle); page(mb, [0, -.012, 0], hf * K.size, hu * K.size, 0); mb.color(COL.kindleHot, ERRATA_CV.emit.kindle); page(mb, [0, -.02, 0], hf * .8, hu * .8, 0); }
    if (FEATURE[j + 1] && (tier !== "low" || FEATURE[j + 1] !== 2)) { const Z = ERRATA_CV.features.size; mb.color(FEATURE[j + 1] === 1 ? COL.gilt : COL.ink, ERRATA_CV.emit.feature); for (const r of [.022, -.022]) page(mb, [0, r, 0], hf * Z, hu * Z, 0); }
    if (PASTE_BONE[j + 1]) { const Q = ERRATA_CV.pasteSheet; mb.color(COL.paste, ERRATA_CV.emit.paste); page(mb, [0, .015, 0], hf * Q.f, hu * Q.u, 0); mb.color(COL.seal, ERRATA_CV.emit.paste); page(mb, [-hf * .6, .025, -hu * .9], hf * .32, hu * .3, 0); } }
  return mb.done();
}
const MESHES = new Map();
export function errataMesh(tier = "full") { let m = MESHES.get(tier); if (!m) { m = buildMesh(tier); MESHES.set(tier, m); } return m; }

// ---------------------------------------------------------------- a frame
export function createErrataTrack() {
  return { pose: createPose(ERRATA_SKELETON), deathAt: null, frame: { kind: "errata", tier: "full", mesh: null, skin: null, boneCount: ERRATA_SKELETON.count, alpha: 1, hit: 0, emitK: new Float32Array(4), emitA: new Float32Array(4), x: 0, y: 0, z: 0, yaw: 0, scale: 1, shadow: 0, air: 0, phase: "", contact: 0, cloud: false } };
}
function lay(P, i, a, sp, x, y, z, s) { // f (cos a, sin a, 0) flipped about f by sp: r = r0 cos + u0 sin, u = −r0 sin + u0 cos
  const fx = Math.cos(a), fy = Math.sin(a), c = Math.cos(sp), sn = Math.sin(sp), rx = -fy * c, ry = fx * c, rz = sn, ux = fy * sn, uy = -fx * sn, uz = c;
  setWorldAxes(P, i, fx, fy, 0, rx, ry, rz, ux, uy, uz); P.scl[i] = s; const b = P.skeleton.bind; P.off[i * 3] = x - b[i * 3]; P.off[i * 3 + 1] = y - b[i * 3 + 1]; P.off[i * 3 + 2] = z - b[i * 3 + 2]; resolveBone(P, i);
}
const LENS = { cx: 0, cy: 0, cz: 0, vx: 0, vy: 0 };
// a sheaf's size at (x, y, z) for the lens (ERRATA_CV.lens): small on the line from the camera to her, and near the camera
function lensScale(x, y, z) { const L = ERRATA_CV.lens, dx = x - LENS.cx, dy = y - LENS.cy, dz = z - LENS.cz, vv = LENS.vx * LENS.vx + LENS.vy * LENS.vy || 1, k = (dx * LENS.vx + dy * LENS.vy) / vv;
  let f = 1; if (k > 0 && k < 1) { const d = Math.hypot(dx - LENS.vx * k, dy - LENS.vy * k); f = L.small + (1 - L.small) * clamp01((d - L.clear) / L.soft); } // on the ground's line to her
  const dc = Math.hypot(dx, dy, dz); if (dc < L.lens) f = Math.min(f, Math.max(L.small, dc / L.lens)); return f; }
export function sampleErrata(tr, e, env) {
  const now = env.now, reduce = !!env.reduce, dead = !!env.dead || !!e.dead; if (dead && tr.deathAt == null) tr.deathAt = now; if (!dead) tr.deathAt = null;
  const death = tr.deathAt == null ? 0 : (now - tr.deathAt) / ERRATA_CV.deathMs; if (death >= 1) return null;
  const t = reduce ? 0 : now / 1000, P = tr.pose, gz = Number(env.z) || 0, S = Math.max(.5, Math.min(2, Math.max(.6, Number(e.scale) || 1))), /* its own size (the AAA pass: it is admitted off the view too, where env.scale is not its card's) */ sw = errataSwarm(e), X = sw.pos, SP = sw.spin;
  const bx = (Number(e.x) || 0) + .5, by = (Number(e.y) || 0) + .5; // the swarm's frame: tiles, the True Page at the actor (env.x, env.y)
  resetPose(P);
  const alt = e.dead ? Math.max(.03, Number(e.errAlt) || 0) : ERRATA.hover + .15 + (reduce ? 0 : .12 * Math.sin(t * 2.2));
  lay(P, 0, reduce ? 0 : .25 * Math.sin(t * 1.3), Math.PI / 2 - .35, env.x, env.y, gz + alt, S);
  // the lens: the camera's place and hers (a sheaf between them, or near the camera, is drawn small)
  const Lc = ERRATA_CV.lens, T0 = env.target, lensOn = !!(T0 && Number.isFinite(T0.cx) && Number.isFinite(T0.cy) && Number.isFinite(T0.x)) && !dead;
  if (lensOn) { LENS.cx = T0.cx; LENS.cy = T0.cy; LENS.cz = Number.isFinite(T0.cz) ? T0.cz : gz + Lc.camZ; LENS.vx = T0.x + .5 - LENS.cx; LENS.vy = T0.y + .5 - LENS.cy; }
  const faceOn = e.errShape === "face" && !dead, al = clamp01(Number(e.errAlign) || 0), pasted = (Number(e.errPaste) || 0) > 0 && T0 && Number.isFinite(T0.x), leafK = clamp01(Number(e.errLeafK) || 0);
  for (let j = 0; j < 39; j++) { const i = j * ERRATA_CV.lead, o = i * 3, x = env.x + (X[o] - bx), y = env.y + (X[o + 1] - by), z = gz + X[o + 2], ls = lensOn ? lensScale(x, y, z) : 1;
    if (pasted && PASTE_BONE[j + 1]) { const th = Math.atan2(X[o + 1] - (T0.y + .5), X[o] - (T0.x + .5)); lay(P, j + 1, th - Math.PI / 2, (j % 2 ? .25 : -.2), X[o], X[o + 1] + ERRATA_CV.pasteSheet.dy, z, S); continue; } // (on her: never thinned) // pasted round her middle, face out (placed where she stands, not from the swarm's drawn place)
    if (leafK > 0 && LEAF_BONE[j + 1] && e.errShape !== "face") { lay(P, j + 1, Math.atan2(X[o + 1] - by, X[o] - bx) + Math.PI / 2, .35, x, y, z, S * ls); continue; } // a kindled leaf, held face on
    if (al > .01) { const g = e.errAlignMode === 2 ? Math.atan2(X[o + 1] - e.errAlignY, X[o] - e.errAlignX) + Math.PI / 2 : (Number(e.errAlignA) || 0) + ((j % 5) - 2) * .06, h0 = SP[i] * .5 + i, f0 = SP[i], up = e.errAlignUp ? 0 : Math.PI / 2;
      const tight = faceOn ? 1 - (1 - ERRATA_CV.features.tight[FEATURE[j + 1]]) * al : 1;
      lay(P, j + 1, h0 + wrapA(g - h0) * al, f0 + wrapA(up - f0) * al, x, y, z, S * ls * tight * (LEAF_BONE[j + 1] ? 1 : 1 + ERRATA_CV.held * al)); continue; } // a held shape's grain (errata-moves.ts alignPose)
    lay(P, j + 1, SP[i] * .5 + i, SP[i], x, y, z, S * ls); }
  writeSkin(P);
  const Fr = tr.frame, tier = env.tier || "full", glow = clamp01(Number(e.errGlow) || 0) + (e.errOnPage ? .3 : 0), pulse = reduce ? 1 : .85 + .15 * Math.sin(t * 5);
  Fr.emitK[0] = dead ? 0 : (.3 + 1.3 * Math.min(1, glow)) * pulse; Fr.emitK[1] = (e.errShape === "face" ? ERRATA_CV.kindle.face : ERRATA_CV.kindle.glow) * (.6 + .4 * leafK) * (reduce ? 1 : .85 + .15 * Math.sin(t * 22)); Fr.emitK[2] = ERRATA_CV.pasteSheet.light; Fr.emitK[3] = ERRATA_CV.features.glow * (1 + ERRATA_CV.features.kindle * leafK) * (reduce ? 1 : .9 + .1 * Math.sin(t * 6));
  const faceK = faceOn ? al : 0; // the face's features show with its alignment (its kindled rims are the leaves')
  Fr.emitA[0] = 1; Fr.emitA[1] = dead || faceK > 0 ? 0 : leafK > 0 ? 1 : 0; Fr.emitA[2] = pasted && !dead ? 1 : 0; Fr.emitA[3] = faceK; // the kindled rims and the pasted sheets show only while they are so
  let over = 1; const T = env.target; if (T && Number.isFinite(T.x) && Number.isFinite(e.errCX) && Math.hypot(e.errCX - T.x, e.errCY - T.y) < ERRATA_CV.fade.near) over = ERRATA_CV.fade.over;
  Fr.kind = "errata"; Fr.tier = tier; Fr.mesh = errataMesh(tier); Fr.skin = P.skin;
  Fr.alpha = (e.fleeFade != null ? clamp01(e.fleeFade) : 1) * (dead ? 1 - clamp01((death - .75) / .25) : 1) * over; Fr.hit = clamp01(Number(e.hitFlash) || 0) * .5;
  Fr.x = env.x; Fr.y = env.y; Fr.z = gz; Fr.yaw = 0; Fr.scale = S; Fr.shadow = 0; Fr.air = ERRATA.hover; Fr.phase = e.errMove || e.errShape || "cloud"; Fr.contact = 0; Fr.cloud = false;
  return Fr;
}
export const ERRATA_CV_RADIUS = ERRATA.radius;
