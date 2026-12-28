// The Stormwheel in Close View (2026-12-28 rework, and Tim's follow-up: "I like the Stormwheel you had before, but it wasn't textured or
// well-designed enough... a storm within, some structure within the large crystal; the other crystals more faceted; not the spikes"):
// the same storm as its Standard View art, on the shared beast rig (close-view-beast-rig.ts).
// The Hailheart: the first design's round faceted gem, cut like a jewel (crown, girdle and pavilion facets), lit faintly from within;
// its girdle a band of darker storm-glass, round which the storm inside wheels: pale cloud bands and crawling lightning on the `core`
// bone, turning against the gem (a see-through shell, drawn through the dither, read as a checkerboard on a phone's low tier). Its six hailstones small cut gems, two at a time joined to the
// gem by an arc of lightning. The ring: twelve cloud heaps (a dark belly, two lit crowns), one lit from inside by lightning now and
// then (the `flash` bone). Its moves: two funnels, three thunderheads, three bolts, two firewhirls (a hot core wound with flame) and
// four pieces of debris (a stone, a plank, a branch, a stone).
// Every bone a root laid each frame from the shared pose (stormwheel-rig.ts) and the creature's pools, so the views agree. Its rain,
// its marks, its fires and the eye's rim are the ground pass's (stormwheel-render.ts drawStormwheelGround, captured into Close View's
// floor). Meshes are built once per tier and cached; a frame writes only the bones. No allocation per frame.
import { STORMWHEEL } from "./stormwheel.ts";
import { createStormwheelPose, stormwheelPose, STORMWHEEL_FORM } from "./stormwheel-rig.ts";
import { STORMWHEEL_ART, STORMWHEEL_VIEW } from "./stormwheel-render.ts";
import { defineSkeleton, createPose, resetPose, setWorldAxes, resolveBone, writeSkin, meshBuilder, clamp01, TIER_DETAIL } from "./close-view-beast-rig.ts";

const hex = (s) => parseInt(s.slice(1), 16), A = STORMWHEEL_ART, F = STORMWHEEL_FORM, U = STORMWHEEL;
const COL = Object.freeze({ heart: hex(A.heart), heartDark: hex(A.heartDark), heartLight: hex(A.heartLight), core: hex("#f4fbff"), vein: hex("#e8f4ff"), inner: hex(A.inner), innerCloud: hex(A.innerCloud), innerLight: hex(A.innerLight), storm: hex("#2b4a74"), cloudBand: hex("#cfe0f4"), hail: hex(A.hail), hailDark: hex(A.shardEdge),
  funnel: hex("#66708a"), cvCloud: hex("#59637a"), cvCloudMid: hex("#6b7690"), cvCloudTop: hex("#a9b4c8"), cvBelly: hex("#373e4a"), flash: hex("#fff2c8"), bolt: hex("#fffbe8"),
  fire: hex(A.fire), fireDeep: hex(A.fireDeep), fireCore: hex(A.fireCore), rock: hex(A.rock), plank: hex(A.plank), leaf: hex(A.leaf) }); // the cloud a shade lighter than the Standard View's: the scene's light darkens it
// Its budget (within the beast slot's, BEAST_SLOT.triangles), its emissive channels (1 the heart's glass, 2 the storm inside it (the hailstones are lit, not lit from within), 3 lightning:
// the eye inside, its bolts, the arcs, the strikes and the flash in the cloud, 4 fire), its fall.
export const STORMWHEEL_CV = Object.freeze({ triangles: Object.freeze({ full: 4900, balanced: 2950, low: 1180 }), emit: Object.freeze({ heart: 1, hail: 2, bolt: 3, fire: 4 }), deathMs: 2400, closeViewScale: 1, puffs: 12,
  ring: Object.freeze({ lift: -.9, size: .66, behind: -1, side: 6 }), heartZ: .6, funnel: .32,
  heart: 1, // the heart's size in Close View (of the Standard View's)
  hail: .9, // its hailstones' size likewise
  gem: Object.freeze([[-1.25, 0], [-.85, .6], [-.4, .96], [.32, .96], [.75, .62], [1.05, .32], [1.12, 0]]), // its cut (z, radius, of the heart's radius): pavilion, girdle (the storm-glass), crown, table
  coreSpin: -1.4, // the storm inside turns against the gem (radians a second)
  clouds: 3, bolts: 3, whirls: 2, debris: 4, arcs: 2, whirlH: 2.8 });
const HAIL = U.stones.count, PUFFS = STORMWHEEL_CV.puffs, CV = STORMWHEEL_CV;
const NAMES = (p, n) => Array.from({ length: n }, (_, i) => `${p}${i}`);
const BONES = ["heart", "core", ...NAMES("hail", HAIL), ...NAMES("puff", PUFFS), "funnel0", "funnel1", "flash", ...NAMES("arc", CV.arcs), ...NAMES("cloud", CV.clouds), ...NAMES("bolt", CV.bolts), ...NAMES("whirl", CV.whirls), ...NAMES("debris", CV.debris)];
export const STORMWHEEL_SKELETON = defineSkeleton(BONES.map((name) => ({ name, parent: null, at: [0, 0, 0] })));
export const STORMWHEEL_BONES = STORMWHEEL_SKELETON.count;
const BI = STORMWHEEL_SKELETON.index, IDX = (p, n) => Int16Array.from(Array.from({ length: n }, (_, i) => BI[`${p}${i}`]));
const HAIL_BONE = IDX("hail", HAIL), PUFF_BONE = IDX("puff", PUFFS), ARC_BONE = IDX("arc", CV.arcs), CLOUD_BONE = IDX("cloud", CV.clouds), BOLT_BONE = IDX("bolt", CV.bolts), WHIRL_BONE = IDX("whirl", CV.whirls), DEBRIS_BONE = IDX("debris", CV.debris);

// ---------------------------------------------------------------- the mesh (built once per tier)
// The gem's facets one by one, each its own colour (lit from within, a facet's shade would be lost: the glow drowns the light), by its
// row (pavilion, girdle, crown, table) and how it faces a fixed light in the gem's own frame, so the cut turns with it.
const FACETS = Object.freeze({ crown: Object.freeze([0xeaf9ff, 0xc4e8fc, 0xa0d4f6, 0x7cbbea]), girdle: Object.freeze([0x40639a, 0x324f82, 0x263f6b, 0x1b3054]), pavilion: Object.freeze([0xa4cff0, 0x82b2e0, 0x6496cc, 0x4c7db6]), table: 0xf0faff });
function gemFacets(mb, rings, r, seg, emit) {
  const ring = (i) => { const [z, w] = rings[i], pts = []; for (let k = 0; k < seg; k++) { const a = k / seg * Math.PI * 2; pts.push([Math.cos(a) * w * r, Math.sin(a) * w * r, z * r]); } return pts; };
  const R = rings.map((_, i) => ring(i)), last = rings.length - 1, tone = (row, k) => { const a = (k + .5) / seg * Math.PI * 2, lit = Math.cos(a - 2.4); return row[lit > .5 ? 0 : lit > 0 ? 1 : lit > -.5 ? 2 : 3]; };
  for (let i = 0; i < last; i++) { const A = R[i], C = R[i + 1], row = i < 1 ? FACETS.pavilion : i < 3 ? FACETS.girdle : FACETS.crown;
    for (let k = 0; k < seg; k++) { const k2 = (k + 1) % seg; mb.color(i + 1 === last ? FACETS.table : tone(row, k), emit);
      const ra = rings[i][1], rc = rings[i + 1][1], pts = ra > 1e-6 && rc > 1e-6 ? [A[k], A[k2], C[k2], C[k]] : ra > 1e-6 ? [A[k], A[k2], C[k]] : [A[k], C[k2], C[k]];
      const cx = (pts[0][0] + pts[1][0] + pts[2][0]) / 3, cy = (pts[0][1] + pts[1][1] + pts[2][1]) / 3, n = [(pts[1][1] - pts[0][1]) * (pts[2][2] - pts[0][2]) - (pts[1][2] - pts[0][2]) * (pts[2][1] - pts[0][1]), (pts[1][2] - pts[0][2]) * (pts[2][0] - pts[0][0]) - (pts[1][0] - pts[0][0]) * (pts[2][2] - pts[0][2])];
      mb.poly(n[0] * cx + n[1] * cy >= 0 ? pts : pts.slice().reverse()); } }
}
// a jagged zig-zag from 0 to 1 along F (a bolt or an arc), hashed
const ZIG = (n, amp, seed) => Array.from({ length: n + 1 }, (_, i) => [i / n, i && i < n ? Math.sin(seed + i * 2.7) * amp : 0, i && i < n ? Math.cos(seed * 1.3 + i * 3.1) * amp : 0]);
function buildMesh(tier) {
  const mb = meshBuilder(STORMWHEEL_SKELETON, TIER_DETAIL[tier] ?? 1), E = CV.emit, low = tier === "low", full = tier === "full", r = F.heart;
  // the heart: a round gem cut on its vertical axis (flat facets: pavilion, girdle, crown, a table on top), lit faintly from within; its
  // girdle a darker band, the storm-glass where the storm inside is seen
  mb.bone("heart"); gemFacets(mb, CV.gem, r, low ? 6 : 8, E.heart);
  // the storm inside, seen through its girdle (its own bone, turning against the gem): pale cloud bands wheeling round it, lightning
  // crawling among them
  for (let k = 0; k < (low ? 2 : 4); k++) { const a0 = k * 1.571, pts = []; for (let j = 0; j <= 7; j++) { const a = a0 + j * .2, z = r * (-.28 + .5 * j / 7 + .06 * Math.sin(j * 1.3 + k)), w = r * .99; pts.push([Math.cos(a) * w, Math.sin(a) * w, z]); }
    mb.color(k % 2 ? COL.cloudBand : COL.innerLight, E.hail).bolt({ at: [0, 0, 0], F: [1, 0, 0], U: [0, 0, 1], points: pts, width: r * .06 }); }
  if (!low) for (let k = 0; k < 2; k++) { const a0 = k * 3.14 + 1, pts = []; for (let j = 0; j <= 5; j++) { const a = a0 + j * .22, z = r * (.25 - .5 * j / 5) + Math.sin(j * 2.7 + k) * r * .08; pts.push([Math.cos(a) * r * 1.01, Math.sin(a) * r * 1.01, z]); }
    mb.color(COL.vein, E.bolt).bolt({ at: [0, 0, 0], F: [1, 0, 0], U: [0, 0, 1], points: pts, width: .016 }); }
  // its hailstones: small cut gems (pavilion, girdle, crown, table: flat facets), each tipped its own way
  const h = F.hail * CV.hail; for (let i = 0; i < HAIL; i++) mb.bone(`hail${i}`).color(COL.heart).lathe({ at: [0, 0, 0], F: [.35 * Math.cos(i), .35 * Math.sin(i), 1], U: [1, 0, 0], rings: [[-h * 1.1, 0], [-h * .35, h * .9], [0, h], [h * .4, h * .8], [h * .7, h * .45], [h * .75, 0]], seg: 6, minSeg: 6, smooth: false, phase: i * .4 });
  // the cloud heaps: a dark belly, a body, two lit crowns
  for (let i = 0; i < PUFFS; i++) { mb.bone(`puff${i}`).color(COL.cvBelly).ellipsoid({ at: [0, 0, -.25], radius: [1.3, 1.3, .55], rings: low ? 3 : 4, seg: low ? 7 : 11 });
    mb.color(i % 2 ? COL.cvCloud : COL.cvCloudMid).ellipsoid({ at: [0, 0, .1], radius: [1.15, 1.15, .8], rings: low ? 3 : 5, seg: low ? 7 : 11 });
    if (!low) { mb.color(COL.cvCloudTop).ellipsoid({ at: [-.25, -.2, .55], radius: [.75, .75, .5], rings: 3, seg: full ? 8 : 7 }); if (full) mb.color(COL.cvCloudTop).ellipsoid({ at: [.4, .3, .45], radius: [.55, .55, .4], rings: 3, seg: 7 }); } }
  // the funnels: a lathe from a narrow foot (z 0) up to a wide mouth under the cloud (z 1, scaled to its reach)
  for (const b of ["funnel0", "funnel1"]) mb.bone(b).color(COL.funnel).lathe({ at: [0, 0, 0], F: [0, 0, 1], U: [1, 0, 0], rings: [[0, .25], [.35, .45], [.7, 1], [1, 1.9]], seg: low ? 8 : 12, smooth: true });
  // the flash: a glow inside one cloud heap
  mb.bone("flash").color(COL.flash, E.bolt).ellipsoid({ at: [0, 0, 0], radius: [.9, .9, .55], rings: 3, seg: low ? 5 : 7 });
  // the arcs: a zig-zag 1 long along F (laid from the core to a hailstone)
  for (let i = 0; i < CV.arcs; i++) mb.bone(`arc${i}`).color(COL.bolt, E.bolt).bolt({ at: [0, 0, 0], F: [1, 0, 0], U: [0, 0, 1], points: ZIG(5, .07, i * 3.3), width: .025 });
  // the thunderheads: three lobes, a dark belly
  for (let i = 0; i < CV.clouds; i++) { mb.bone(`cloud${i}`).color(COL.cvBelly).ellipsoid({ at: [0, 0, -.15], radius: [1, 1, .45], rings: low ? 3 : 4, seg: low ? 6 : 9 });
    for (let k = 0; k < 3; k++) { const a = k * 2.094; mb.color(k ? COL.cvCloud : COL.cvCloudMid).ellipsoid({ at: [Math.cos(a) * .45, Math.sin(a) * .45, .2 + .1 * k], radius: [.62, .62, .5], rings: 3, seg: low ? 5 : 8 }); } }
  // the bolts: a zig-zag 1 tall along U, a fork
  for (let i = 0; i < CV.bolts; i++) { mb.bone(`bolt${i}`).color(COL.bolt, E.bolt).bolt({ at: [0, 0, 0], F: [0, 0, 1], U: [1, 0, 0], points: ZIG(7, .09, i * 2.2 + 1), width: .05 });
    if (!low) mb.bolt({ at: [0, 0, .55], F: [0, .5, -.6], U: [1, 0, 0], points: ZIG(3, .05, i + 7).map(([f, b, c]) => [f * .35, b, c]), width: .035 }); }
  // the firewhirls: a hot core column, wound round with bands of flame that flare wider as they climb (gaps between them, so it reads as
  // a turning spiral, not a cone); z 0 to 1, scaled to its height
  for (let i = 0; i < CV.whirls; i++) { mb.bone(`whirl${i}`).color(COL.fireCore, E.fire).lathe({ at: [0, 0, 0], F: [0, 0, 1], U: [1, 0, 0], rings: [[0, .16], [.5, .3], [.92, .5], [1, 0]], seg: low ? 6 : 8, smooth: true });
    for (let b = 0; b < (low ? 3 : 6); b++) { const n = low ? 3 : 6, z0 = b / n, z1 = z0 + .55 / n, r0 = .35 + 1.05 * z0, r1 = .35 + 1.05 * z1;
      mb.color(b % 2 ? COL.fire : COL.fireDeep, E.fire).lathe({ at: [Math.sin(b * 2.1) * .08, Math.cos(b * 2.1) * .08, 0], F: [0, 0, 1], U: [1, 0, 0], rings: [[z0, r0 * .8], [z0 + .25 / n, r0 * 1.05], [z1, r1 * .9]], seg: low ? 7 : 10, smooth: true, phase: b * .7, rs: 1.12 }); } }
  // the debris: a stone, a plank, a branch (with leaves), a stone (as the Standard View draws its pool's slots: kind = slot % 3)
  for (let i = 0; i < CV.debris; i++) { mb.bone(`debris${i}`); const kind = i % 3;
    if (kind === 0) mb.color(COL.rock).box({ at: [0, 0, 0], size: [.28, .22, .2], bevel: .3, taper: .2 });
    else if (kind === 1) mb.color(COL.plank).box({ at: [0, 0, 0], size: [.55, .1, .04], bevel: .1 });
    else { mb.color(COL.plank).lathe({ at: [-.5, 0, 0], F: [1, 0, 0], U: [0, 0, 1], rings: [[0, .05], [1, .03]], seg: 5 }); mb.color(COL.leaf).ellipsoid({ at: [.25, 0, .12], radius: [.18, .14, .1], rings: 2, seg: 5 }); } }
  return mb.done();
}
const MESHES = new Map();
export function stormwheelMesh(tier = "full") { let m = MESHES.get(tier); if (!m) { m = buildMesh(tier); MESHES.set(tier, m); } return m; }

// ---------------------------------------------------------------- a frame
export function createStormwheelTrack() {
  return { pose: createPose(STORMWHEEL_SKELETON), up: createStormwheelPose(), deathAt: null, frame: { kind: "stormwheel", tier: "full", mesh: null, skin: null, boneCount: STORMWHEEL_SKELETON.count, alpha: 1, hit: 0, emitK: new Float32Array(4), emitA: new Float32Array(4), x: 0, y: 0, z: 0, yaw: 0, scale: 1, shadow: 0, air: 0, phase: "", contact: 0, cloud: false } };
}
function lay(P, i, fx, fy, fz, rx, ry, rz, ux, uy, uz, x, y, z, s) { setWorldAxes(P, i, fx, fy, fz, rx, ry, rz, ux, uy, uz); P.scl[i] = s; const b = P.skeleton.bind; P.off[i * 3] = x - b[i * 3]; P.off[i * 3 + 1] = y - b[i * 3 + 1]; P.off[i * 3 + 2] = z - b[i * 3 + 2]; resolveBone(P, i); }
// a bone laid with scaled axes (non-uniform: the rig scales uniformly, so the axes carry the stretch)
function layAxes(P, i, fx, fy, fz, rx, ry, rz, ux, uy, uz, x, y, z, S) { setWorldAxes(P, i, fx, fy, fz, rx, ry, rz, ux, uy, uz); P.scl[i] = S; const b = P.skeleton.bind; P.off[i * 3] = x - b[i * 3]; P.off[i * 3 + 1] = y - b[i * 3 + 1]; P.off[i * 3 + 2] = z - b[i * 3 + 2]; resolveBone(P, i); }
const GONE = 1e-3;
const hide = (P, i, env, gz) => lay(P, i, 1, 0, 0, 0, 1, 0, 0, 0, 1, env.x, env.y, gz, GONE);
export function sampleStormwheel(tr, e, env) {
  const now = env.now, reduce = !!env.reduce, S = Math.max(.25, Math.min(4, (Number(env.scale) || 1) / Math.max(.6, Number(e.scale) || 1))) * CV.closeViewScale, dead = !!env.dead || !!e.dead;
  if (dead && tr.deathAt == null) tr.deathAt = now; if (!dead) tr.deathAt = null; const death = tr.deathAt == null ? 0 : (now - tr.deathAt) / CV.deathMs; if (death >= 1) return null;
  const t = reduce ? 0 : now / 1000, W = stormwheelPose(e, t, tr.up), P = tr.pose, bx = (Number(e.x) || 0) + .5, by = (Number(e.y) || 0) + .5, gz = Number(env.z) || 0;
  const wx = (x) => env.x + (x - bx) * S, wy = (y) => env.y + (y - by) * S;
  resetPose(P);
  const H = W.heart, hs = H.spin, c = Math.cos(hs), s = Math.sin(hs), hz = gz + H.z * CV.heartZ * S, hx = wx(H.x), hy = wy(H.y);
  const hS = (dead ? S * Math.max(GONE, 1 - death) : S) * CV.heart, ca = Math.cos(t * CV.coreSpin + hs * .3), sa = Math.sin(t * CV.coreSpin + hs * .3);
  lay(P, BI.heart, c, s, 0, -s, c, 0, 0, 0, 1, hx, hy, hz, hS); lay(P, BI.core, ca, sa, 0, -sa, ca, 0, 0, 0, 1, hx, hy, hz, hS);
  for (let i = 0; i < HAIL; i++) { const h = W.hail[i]; lay(P, HAIL_BONE[i], 1, 0, 0, 0, 1, 0, 0, 0, 1, wx(h.x), wy(h.y), gz + h.z * CV.heartZ * S, h.on && !dead ? S : GONE); }
  // the arcs: from the core to the hailstones the shared pose lights
  let na = 0; if (!dead) for (let i = 0; i < HAIL && na < CV.arcs; i++) { const h = W.hail[i]; if (!h.on || !h.arc) continue; const tx = wx(h.x), ty = wy(h.y), tz = gz + h.z * CV.heartZ * S, dx = tx - hx, dy = ty - hy, dz = tz - hz, m = Math.hypot(dx, dy) || 1;
    layAxes(P, ARC_BONE[na++], dx / S, dy / S, dz / S, -dy / m, dx / m, 0, 0, 0, 1, hx, hy, hz, S); }
  for (; na < CV.arcs; na++) hide(P, ARC_BONE[na], env, gz);
  const away = !!(e.retreating || e.fleeTo), spread = W.puffs.length / PUFFS;
  // the ring: its puffs high (`lift` over the shared pose's height), smaller than the Standard View's heaps; the near side (between the
  // camera, which sits south of her, and her: `cull`) is cut away so the cloud never fills the screen; the flash in the brightest lit one
  const C = CV.ring, tx = env.target?.x, ty = env.target?.y, cull = Number.isFinite(tx) && Number.isFinite(ty); let glow = 0, gi = -1;
  for (let i = 0; i < PUFFS; i++) { const q = W.puffs[Math.floor(i * spread)], k = (dead ? 1 - clamp01(death * 1.6) : 1) * (away ? .8 : 1), a = Math.atan2(q.y - W.y, q.x - W.x), ca = Math.cos(a), sa = Math.sin(a);
    const near = cull && q.y - .5 > ty + C.behind && Math.abs(q.x - .5 - tx) < C.side;
    lay(P, PUFF_BONE[i], ca, sa, 0, -sa, ca, 0, 0, 0, 1, wx(q.x), wy(q.y), gz + (q.z + C.lift) * S, near ? GONE : Math.max(GONE, S * q.r * C.size * k)); if (!near && q.glow > glow) { glow = q.glow; gi = Math.floor(i * spread); } }
  if (gi >= 0 && !dead) { const q = W.puffs[gi]; lay(P, BI.flash, 1, 0, 0, 0, 1, 0, 0, 0, 1, wx(q.x), wy(q.y), gz + (q.z + C.lift - .1) * S, S * q.r * C.size * (.6 + .4 * glow)); } else hide(P, BI.flash, env, gz);
  // the funnels: the Funnel Drop's circles as they wind up, and a landing's burst
  let n = 0; const Fx = e.swFx;
  if (Fx && !dead) { for (const q of Fx.marks) { if (n >= 2) break; if (!q.on || q.kind !== "funnel") continue; const k = q.total > 0 ? clamp01(1 - q.warn / q.total) : 1; layFunnel(P, n++, q.x + .5, q.y + .5, k, env, bx, by, gz, S); }
    for (const q of Fx.bursts) { if (n >= 2) break; if (!q.on || q.kind !== 1) continue; layFunnel(P, n++, q.x + .5, q.y + .5, 1, env, bx, by, gz, S); } }
  for (; n < 2; n++) hide(P, BI[n ? "funnel1" : "funnel0"], env, gz);
  // the thunderheads, the bolts, the firewhirls, the debris (from the creature's pools)
  let nc = 0, nb = 0, nw = 0;
  if (Fx && !dead && Array.isArray(Fx.clouds)) {
    for (const q of Fx.clouds) { if (!q.on || nc >= CV.clouds) continue; lay(P, CLOUD_BONE[nc++], 1, 0, 0, 0, 1, 0, 0, 0, 1, wx(q.x + .5), wy(q.y + .5), gz + q.z * S, S); }
    for (const q of Fx.bursts) { if (!q.on || nb >= CV.bolts || (q.kind !== 0 && q.kind !== 5)) continue; const k = q.total > 0 ? 1 - q.t / q.total : 0, top = q.kind === 5 ? (q.a || U.cloud.z) : F.cloudZ, sw = (.5 + .5 * k);
      layAxes(P, BOLT_BONE[nb++], sw, 0, 0, 0, sw, 0, 0, 0, top, wx(q.x + .5), wy(q.y + .5), gz, S); }
    for (const q of Fx.whirls) { if (!q.on || nw >= CV.whirls) continue; const f = Math.min(1, q.t * 3, (q.life - q.t) * 2), w = q.r * Math.max(.05, f), a = t * 6, ca = Math.cos(a), sa = Math.sin(a);
      layAxes(P, WHIRL_BONE[nw++], ca * w, sa * w, 0, -sa * w, ca * w, 0, 0, 0, CV.whirlH * Math.max(.05, f), wx(q.x + .5), wy(q.y + .5), gz, S); }
    for (let i = 0; i < CV.debris; i++) { const q = Fx.debris[i]; if (!q || !q.on || q.delay > 0) { hide(P, DEBRIS_BONE[i], env, gz); continue; } const a = q.spin, ca = Math.cos(a), sa = Math.sin(a);
      lay(P, DEBRIS_BONE[i], q.lx * ca, q.ly * ca, sa, -q.ly, q.lx, 0, -q.lx * sa, -q.ly * sa, ca, wx(q.x + .5), wy(q.y + .5), gz + (1.1 + .3 * Math.sin(q.spin * .4)) * S, S * 1.3); }
  } else for (let i = 0; i < CV.debris; i++) hide(P, DEBRIS_BONE[i], env, gz);
  for (; nc < CV.clouds; nc++) hide(P, CLOUD_BONE[nc], env, gz); for (; nb < CV.bolts; nb++) hide(P, BOLT_BONE[nb], env, gz); for (; nw < CV.whirls; nw++) hide(P, WHIRL_BONE[nw], env, gz);
  writeSkin(P);
  const Fr = tr.frame, tier = env.tier || "full", pulse = reduce ? 1 : .85 + .15 * Math.sin(t * 3), stun = (Number(e.swStun) || 0) > 0 ? (reduce ? .5 : .4 + .6 * Math.abs(Math.sin(t * 24))) : 1, flick = reduce ? 1 : .75 + .25 * Math.abs(Math.sin(t * 31));
  Fr.emitK[0] = dead ? 0 : .85 * pulse * stun + .2 * W.close; Fr.emitK[1] = dead ? 0 : .9; Fr.emitK[2] = dead ? 0 : 1.6 * flick * stun; Fr.emitK[3] = dead ? 0 : 1.05 * flick;
  Fr.emitA[0] = 1; Fr.emitA[1] = 1; Fr.emitA[2] = 1; Fr.emitA[3] = 1;
  Fr.kind = "stormwheel"; Fr.tier = tier; Fr.mesh = stormwheelMesh(tier); Fr.skin = P.skin; Fr.alpha = (e.fleeFade != null ? clamp01(e.fleeFade) : 1) * clamp01(W.fade + .001); Fr.hit = clamp01(Number(e.hitFlash) || 0) * .5;
  Fr.x = env.x; Fr.y = env.y; Fr.z = gz; Fr.yaw = 0; Fr.scale = S; Fr.shadow = 0; Fr.air = 0; Fr.phase = e.swMove || "drift"; Fr.contact = 0; Fr.cloud = false;
  return Fr;
}
// a funnel bone over (x, y): its mouth up at the cloud, reaching `k` of the way down (a lathe 1 tall, scaled up along its axis)
function layFunnel(P, n, x, y, k, env, bx, by, gz, S) {
  const i = BI[n ? "funnel1" : "funnel0"], top = F.cloudZ + .3, foot = top * (1 - k), h = Math.max(.05, top - foot), r = U.funnel.radius * CV.funnel;
  setWorldAxes(P, i, r, 0, 0, 0, r, 0, 0, 0, h); P.scl[i] = S; const b = P.skeleton.bind; P.off[i * 3] = env.x + (x - bx) * S - b[i * 3]; P.off[i * 3 + 1] = env.y + (y - by) * S - b[i * 3 + 1]; P.off[i * 3 + 2] = gz + foot * S - b[i * 3 + 2]; resolveBone(P, i);
}
