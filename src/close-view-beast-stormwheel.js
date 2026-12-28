// The Stormwheel in Close View (2026-12-28 rework, and Tim's follow-up: "I like the Stormwheel you had before, but it wasn't textured or
// well-designed enough... a storm within, some structure within the large crystal; the other crystals more faceted; not the spikes"):
// the same storm as its Standard View art, on the shared beast rig (close-view-beast-rig.ts).
// The Hailheart: a clear gem cut like a jewel (pavilion, girdle, crown, table), its edges lit, and inside it a rough-hewn sunburst on
// the `core` bone, a card turned to the camera. Its six hailstones small cut gems, two at a time joined to the
// gem by an arc of lightning. The ring: twelve cloud heaps (a dark belly, two lit crowns), one lit from inside by lightning now and
// then (the `flash` bone). Its moves: two funnels, three thunderheads, three bolts, two firewhirls (a hot core wound with flame) and
// four pieces of debris (a stone, a plank, a branch, a stone).
// Every bone a root laid each frame from the shared pose (stormwheel-rig.ts) and the creature's pools, so the views agree. Its rain,
// its marks, its fires and the eye's rim are the ground pass's (stormwheel-render.ts drawStormwheelGround, captured into Close View's
// floor). Meshes are built once per tier and cached; a frame writes only the bones. No allocation per frame.
// The AAA pass (2026-12-28): the Hailheart an outer gem of glass (drawn in the beast renderer's glass pass, blended, never dithered)
// behind its lit edges, a rough-hewn sunburst card inside turned to the camera; the cloud heaps stood upright with at least six sides (the coarse tiers drew dark diamonds), the
// heart thinned near the lens (CV.lens: between the camera and her, or right over her), and the whole storm admitted while its heart's
// card is out of view (close-view-beasts.ts `offscreen`), so its ring, funnels and whirls stay round her whichever way she looks.
// Release r1503-f310c724dd69 (Tim, 2026-12-28: "the hailstones should become glass", matching the Hailheart): each hailstone a small cut gem of
// clear glass laid past the core mark with the heart's (the same glass pass, the same facet tones), behind its own lit edges (the
// girdle's rim; the table's on full and balanced) and, on full and balanced, a small white glint inside. Presentation only.
import { STORMWHEEL } from "./stormwheel.js?v=r1503-f310c724dd69";
import { createStormwheelPose, stormwheelPose, STORMWHEEL_FORM } from "./stormwheel-rig.js?v=r1503-f310c724dd69";
import { STORMWHEEL_ART, STORMWHEEL_VIEW } from "./stormwheel-render.js?v=r1503-f310c724dd69";
import { defineSkeleton, createPose, resetPose, setWorldAxes, resolveBone, writeSkin, meshBuilder, clamp01, TIER_DETAIL } from "./close-view-beast-rig.js?v=r1503-f310c724dd69";

const hex = (s) => parseInt(s.slice(1), 16), A = STORMWHEEL_ART, F = STORMWHEEL_FORM, U = STORMWHEEL;
const COL = Object.freeze({ heart: hex(A.heart), heartDark: hex(A.heartDark), heartLight: hex(A.heartLight), core: hex("#f4fbff"), vein: hex("#e8f4ff"), inner: hex(A.inner), innerCloud: hex(A.innerCloud), innerLight: hex(A.innerLight), storm: hex("#2b4a74"), cloudBand: hex("#cfe0f4"), hail: hex(A.hail), hailDark: hex(A.shardEdge),
  funnel: hex("#66708a"), cvCloud: hex("#59637a"), cvCloudMid: hex("#6b7690"), cvCloudTop: hex("#a9b4c8"), cvBelly: hex("#373e4a"), flash: hex("#fff2c8"), bolt: hex("#fffbe8"),
  fire: hex(A.fire), fireDeep: hex(A.fireDeep), fireCore: hex(A.fireCore), rock: hex(A.rock), plank: hex(A.plank), leaf: hex(A.leaf) }); // the cloud a shade lighter than the Standard View's: the scene's light darkens it
// Its budget (within the beast slot's, BEAST_SLOT.triangles), its emissive channels (1 the heart's glass, 2 the storm inside it; the hailstones' glass and edges are the heart's, channel 1, 3 lightning:
// the eye inside, its bolts, the arcs, the strikes and the flash in the cloud, 4 fire), its fall.
export const STORMWHEEL_CV = Object.freeze({ triangles: Object.freeze({ full: 4900, balanced: 2950, low: 1180 }), emit: Object.freeze({ heart: 1, hail: 2, bolt: 3, fire: 4 }), deathMs: 2400, closeViewScale: 1, puffs: 12,
  ring: Object.freeze({ lift: -.9, size: .66, behind: -1, side: 6 }), heartZ: .6, funnel: .32,
  heart: 1, // the heart's size in Close View (of the Standard View's)
  hail: .9, // its hailstones' size likewise
  // the Hailheart (Tim, 2026-12-28, after the first AAA pass: "it just looks like a block... a blob of facets... two geometric shapes:
  // the first larger shape can be transparent, and another shape inside it that's not transparent... a sunburst... a 2D sprite that
  // changes direction"): an outer gem of clear glass (its cut: z, radius, of the heart's radius, pavilion to table; `seg` sides by tier;
  // drawn in the glass pass at `glassA`, behind its own lit edges), and inside it a rough-hewn sunburst card that turns to the camera
  gem: Object.freeze([[-1.25, 0], [-.95, .45], [-.6, .82], [-.28, .98], [.28, .98], [.6, .76], [.9, .5], [1.04, .36], [1.1, 0]]),
  gemSeg: Object.freeze({ full: 12, balanced: 10, low: 7 }), glassA: .4, glassRows: Object.freeze([0, 0, 0, 1, 2, 2, 2, 3]), // each band's row: pavilion, girdle, crown, table
  edges: Object.freeze({ rings: Object.freeze([-.28, .28, 1.04]), w: .022, lift: 1.01, spokes: true }), // its lit edges: the girdle's two rims, the table's; every other crown spoke, thinner (all of them read as a cage)
  // the sunburst (the core bone, a card facing the camera): `rays` points (by tier) of radius `long` and `short` (of the heart's), each
  // ray hashed `rough` longer or shorter; an inner star of `inner` of its size; it turns in its own plane at `spin` radians a second
  sun: Object.freeze({ rays: Object.freeze({ full: 11, balanced: 9, low: 7 }), long: .78, short: .3, rough: .22, inner: .45, spin: .5 }),
  // the hailstones (release 1503: glass, matching the heart): each a small cut gem (its cut: z, radius, of the stone's size, pavilion
  // to table; the low tier's a simpler cut; `seg` sides by tier; `rows` each band's facet row as the heart's glassRows), tipped `tip`
  // radians its own way and turned `phase` radians a stone; laid past the core mark and drawn in the glass pass with the heart. Its
  // lit edges (opaque, channel 1): the girdle's rim and, on full and balanced, the table's (`z` of its size), `w` wide (of its size),
  // `lift` off the glass. On full and balanced a small white glint inside it, `glint` of its size (an eight-faced point)
  hailGem: Object.freeze({ cut: Object.freeze([[-1.1, 0], [-.35, .9], [0, 1], [.4, .8], [.7, .45], [.75, 0]]), cutLow: Object.freeze([[-1.1, 0], [0, 1], [.75, 0]]),
    rows: Object.freeze([0, 1, 2, 2, 3]), rowsLow: Object.freeze([0, 2]), seg: Object.freeze({ full: 6, balanced: 6, low: 5 }), tip: .34, phase: .4,
    edges: Object.freeze({ z: Object.freeze([0, .7]), w: .11, lift: 1.04 }), glint: .36 }),
  heap: 6, // a cloud heap's fewest sides at any tier
  glow: Object.freeze({ heart: .9, storm: 1.15 }), // the glass's and its edges' light, and the sunburst's (above 1 it runs white-hot)
  // the heart near the lens (the camera's place: env.target.cx/cy): within `near` tiles of the line from the camera to her, or `over`
  // tiles of her, its glass is drawn at `alpha` of itself and its sunburst at `sun` of its size (eased in over `soft` tiles), so she is
  // never lost behind it
  lens: Object.freeze({ near: 1.15, over: .9, alpha: .3, sun: .45, soft: .45 }),
  clouds: 3, bolts: 3, whirls: 2, debris: 4, arcs: 2, whirlH: 2.8 });
const HAIL = U.stones.count, PUFFS = STORMWHEEL_CV.puffs, CV = STORMWHEEL_CV;
const NAMES = (p, n) => Array.from({ length: n }, (_, i) => `${p}${i}`);
const BONES = ["heart", "core", ...NAMES("hail", HAIL), ...NAMES("puff", PUFFS), "funnel0", "funnel1", "flash", ...NAMES("arc", CV.arcs), ...NAMES("cloud", CV.clouds), ...NAMES("bolt", CV.bolts), ...NAMES("whirl", CV.whirls), ...NAMES("debris", CV.debris)];
export const STORMWHEEL_SKELETON = defineSkeleton(BONES.map((name) => ({ name, parent: null, at: [0, 0, 0] })));
export const STORMWHEEL_BONES = STORMWHEEL_SKELETON.count;
const BI = STORMWHEEL_SKELETON.index, IDX = (p, n) => Int16Array.from(Array.from({ length: n }, (_, i) => BI[`${p}${i}`]));
const HAIL_BONE = IDX("hail", HAIL), PUFF_BONE = IDX("puff", PUFFS), ARC_BONE = IDX("arc", CV.arcs), CLOUD_BONE = IDX("cloud", CV.clouds), BOLT_BONE = IDX("bolt", CV.bolts), WHIRL_BONE = IDX("whirl", CV.whirls), DEBRIS_BONE = IDX("debris", CV.debris);

// ---------------------------------------------------------------- the mesh (built once per tier)
// The gem's facets one by one, each its own colour by its row (pavilion, girdle, crown, table: CV.glassRows) and how it faces a fixed
// light in the gem's own frame, so the cut turns with it; each wound to face out (the glass pass draws its far faces, then its near).
const FACETS = Object.freeze({ crown: Object.freeze([0xf2fbff, 0xd2eefc, 0xaedcf6, 0x8cc6ec]), girdle: Object.freeze([0x9fd2f4, 0x7dbbe8, 0x5c9fd6, 0x4686c2]), pavilion: Object.freeze([0xc4e6fa, 0xa2d2f2, 0x80bae6, 0x64a2d8]), table: 0xf6fcff });
const ROWS = Object.freeze([FACETS.pavilion, FACETS.girdle, FACETS.crown]);
// `rows`: each band's row (CV.glassRows for the heart); `xf`: a turn laid on every point once its facet is wound (a hailstone's tip);
// `phase`: the rings' first corner (radians)
function gemFacets(mb, rings, r, seg, emit, rows = CV.glassRows, xf = null, phase = 0) {
  const ring = (i) => { const [z, w] = rings[i], pts = []; for (let k = 0; k < seg; k++) { const a = phase + k / seg * Math.PI * 2; pts.push([Math.cos(a) * w * r, Math.sin(a) * w * r, z * r]); } return pts; };
  const R = rings.map((_, i) => ring(i)), last = rings.length - 1, tone = (row, k) => { const a = (k + .5) / seg * Math.PI * 2, lit = Math.cos(a - 2.4); return row[lit > .5 ? 0 : lit > 0 ? 1 : lit > -.5 ? 2 : 3]; };
  for (let i = 0; i < last; i++) { const A = R[i], C = R[i + 1], rw = rows[i];
    for (let k = 0; k < seg; k++) { const k2 = (k + 1) % seg; mb.color(rw === 3 ? FACETS.table : tone(ROWS[rw], k + (i % 2) * .5), emit);
      const ra = rings[i][1], rc = rings[i + 1][1], pts = ra > 1e-6 && rc > 1e-6 ? [A[k], A[k2], C[k2], C[k]] : ra > 1e-6 ? [A[k], A[k2], C[k]] : [A[k], C[k2], C[k]];
      const cx = (pts[0][0] + pts[1][0] + pts[2][0]) / 3, cy = (pts[0][1] + pts[1][1] + pts[2][1]) / 3, cz = (pts[0][2] + pts[1][2] + pts[2][2]) / 3, n = [(pts[1][1] - pts[0][1]) * (pts[2][2] - pts[0][2]) - (pts[1][2] - pts[0][2]) * (pts[2][1] - pts[0][1]), (pts[1][2] - pts[0][2]) * (pts[2][0] - pts[0][0]) - (pts[1][0] - pts[0][0]) * (pts[2][2] - pts[0][2]), (pts[1][0] - pts[0][0]) * (pts[2][1] - pts[0][1]) - (pts[1][1] - pts[0][1]) * (pts[2][0] - pts[0][0])];
      const out = n[0] * cx + n[1] * cy + n[2] * cz >= 0 ? pts : pts.slice().reverse(); mb.poly(xf ? out.map(xf) : out); } }
}
// the sunburst: a rough-hewn star in the card's plane (x across, z up; its face along +y, toward the camera); rays hashed (never Math.random)
function sunburst(mb, r, rays, scale, y) {
  const S = CV.sun, n = rays * 2, pt = (i) => { const a = i / n * Math.PI * 2 + .3, long = i % 2 === 0, h = Math.sin(i * 12.9898 + rays * 4.1) * 43758.5453, rough = (h - Math.floor(h)) * 2 - 1, rr = r * scale * (long ? S.long * (1 + S.rough * rough) : S.short * (1 + .5 * S.rough * rough)); return [Math.cos(a) * rr, y, Math.sin(a) * rr]; };
  for (let i = 0; i < n; i++) { const A = pt(i), B = pt((i + 1) % n), C = [0, y, 0]; mb.poly([C, A, B]); } // one side: the card always faces the camera (no culling)
}
// the cut's radius at height z (both of the heart's radius), along its rings
function cutRadius(G, z) { if (z <= G[0][0]) return G[0][1]; for (let i = 1; i < G.length; i++) if (z <= G[i][0]) { const f = (z - G[i - 1][0]) / (G[i][0] - G[i - 1][0]); return G[i - 1][1] + (G[i][1] - G[i - 1][1]) * f; } return G[G.length - 1][1]; }
const gemRadius = (z) => cutRadius(CV.gem, z);
// a strip `w` wide laid on the cut's surface along pts (bone space; the AAA pass: a crossed ribbon seen edge-on vanished), facing out
// (`radius`: the cut's radius at a height, gemRadius for the heart; `xf` as gemFacets')
function gemStrip(mb, pts, w0, r, taper = 0, radius = gemRadius, xf = null) {
  const n = pts.length, side = pts.map((p, k) => { const a = pts[Math.max(0, k - 1)], b = pts[Math.min(n - 1, k + 1)], tx = b[0] - a[0], ty = b[1] - a[1], tz = b[2] - a[2], m = Math.hypot(p[0], p[1]) || 1;
    const z = p[2] / r, slope = (radius(z + .02) - radius(z - .02)) / .04, nx = p[0] / m, ny = p[1] / m, nz = -slope; // outward: (cos, sin, -dr/dz)
    let bx = ny * tz - nz * ty, by = nz * tx - nx * tz, bz = nx * ty - ny * tx; const bl = Math.hypot(bx, by, bz) || 1, w = w0 * (1 - taper * k / Math.max(1, n - 1)); return [bx * w / bl, by * w / bl, bz * w / bl, nx, ny, nz]; }); // each point's side, shared by both its quads (no steps)
  for (let k = 0; k < n - 1; k++) { const a = pts[k], b = pts[k + 1], A = side[k], B = side[k + 1];
    const q = [[a[0] - A[0], a[1] - A[1], a[2] - A[2]], [b[0] - B[0], b[1] - B[1], b[2] - B[2]], [b[0] + B[0], b[1] + B[1], b[2] + B[2]], [a[0] + A[0], a[1] + A[1], a[2] + A[2]]];
    const nn = [(q[1][1] - q[0][1]) * (q[2][2] - q[0][2]) - (q[1][2] - q[0][2]) * (q[2][1] - q[0][1]), (q[1][2] - q[0][2]) * (q[2][0] - q[0][0]) - (q[1][0] - q[0][0]) * (q[2][2] - q[0][2]), (q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) - (q[1][1] - q[0][1]) * (q[2][0] - q[0][0])];
    const out = nn[0] * A[3] + nn[1] * A[4] + nn[2] * A[5] >= 0 ? q : q.slice().reverse(); mb.poly(xf ? out.map(xf) : out); }
}
// a hailstone's tip: its axis turned `tip` off the vertical toward azimuth `az`, after `spin` round it (bone space; a new point)
const hailTurn = (tip, az, spin) => { const ct = Math.cos(tip), st = Math.sin(tip), ca = Math.cos(az), sa = Math.sin(az), cs = Math.cos(spin), ss = Math.sin(spin);
  return (p) => { const x0 = p[0] * cs - p[1] * ss, y0 = p[0] * ss + p[1] * cs, x1 = x0 * ct + p[2] * st, z1 = -x0 * st + p[2] * ct; return [x1 * ca - y0 * sa, x1 * sa + y0 * ca, z1]; }; };
// a glint: an eight-faced point of radius g at the bone's origin, each face wound out
function glint(mb, g) { const V = [[g, 0, 0], [0, g, 0], [-g, 0, 0], [0, -g, 0]], T = [0, 0, g * 1.3], B = [0, 0, -g * 1.3];
  for (let k = 0; k < 4; k++) { const a = V[k], b = V[(k + 1) % 4]; mb.poly([a, b, T]); mb.poly([b, a, B]); } }
// a jagged zig-zag from 0 to 1 along F (a bolt or an arc), hashed
const ZIG = (n, amp, seed) => Array.from({ length: n + 1 }, (_, i) => [i / n, i && i < n ? Math.sin(seed + i * 2.7) * amp : 0, i && i < n ? Math.cos(seed * 1.3 + i * 3.1) * amp : 0]);
function buildMesh(tier) {
  const mb = meshBuilder(STORMWHEEL_SKELETON, TIER_DETAIL[tier] ?? 1), E = CV.emit, low = tier === "low", full = tier === "full", r = F.heart;
  // the heart: a round gem cut on its vertical axis (flat facets: pavilion, girdle, crown, a table on top), lit faintly from within; its
  // girdle a darker band, the storm-glass where the storm inside is seen
  // the heart's lit edges (opaque, channel 1): its girdle's two rims and the table's, and the crown's spokes (the glass itself is
  // laid last, past the core mark: the glass pass)
  const seg = CV.gemSeg[tier] ?? 8, EG = CV.edges; mb.bone("heart").color(COL.heartLight, E.heart);
  for (const z of low ? EG.rings.slice(0, 2) : EG.rings) { const pts = []; for (let k = 0; k <= seg; k++) { const a = k / seg * Math.PI * 2, w = gemRadius(z) * EG.lift; pts.push([Math.cos(a) * w * r, Math.sin(a) * w * r, z * r]); } gemStrip(mb, pts, r * EG.w, r); }
  if (EG.spokes && !low) for (let k = 0; k < seg; k += 2) { const a = k / seg * Math.PI * 2, pts = []; for (const z of [.28, .6, .9, 1.04]) { const w = gemRadius(z) * EG.lift; pts.push([Math.cos(a) * w * r, Math.sin(a) * w * r, z * r]); } gemStrip(mb, pts, r * EG.w * .6, r); }
  // the sunburst inside (its own bone, the core: a card turned to the camera each frame): pale rays round a white-hot heart
  const rays = CV.sun.rays[tier] ?? 9; mb.bone("core").color(COL.cloudBand, E.hail); sunburst(mb, r, rays, 1, 0);
  mb.color(COL.core, E.bolt); sunburst(mb, r, Math.max(5, rays - 2), CV.sun.inner, .012);
  // its hailstones (release 1503: glass, as the heart): here their lit edges (the girdle's rim, the table's on full and balanced) and a
  // small white glint inside; their glass is laid past the core mark with the heart's (below). Each tipped its own way
  const HG = CV.hailGem, h = F.hail * CV.hail, hcut = low ? HG.cutLow : HG.cut, hseg = HG.seg[tier] ?? 6, hRad = (z) => cutRadius(hcut, z), HXF = Array.from({ length: HAIL }, (_, i) => hailTurn(HG.tip, i, i * HG.phase));
  for (let i = 0; i < HAIL; i++) { mb.bone(`hail${i}`).color(COL.heartLight, E.heart);
    for (const z of low ? HG.edges.z.slice(0, 1) : HG.edges.z) { const pts = []; for (let k = 0; k <= hseg; k++) { const a = k / hseg * Math.PI * 2, w = hRad(z) * HG.edges.lift; pts.push([Math.cos(a) * w * h, Math.sin(a) * w * h, z * h]); } gemStrip(mb, pts, h * HG.edges.w, h, 0, hRad, HXF[i]); }
    if (!low) { mb.color(COL.core, E.heart); glint(mb, h * HG.glint); } }
  // the cloud heaps (stood upright, the AAA pass: laid on their side, the coarse tiers drew them as dark diamonds): a dark flat belly, a
  // rounded body, two lit crowns (the low tier a body alone); never fewer than `CV.heap` sides
  const HS = CV.heap;
  for (let i = 0; i < PUFFS; i++) { mb.bone(`puff${i}`); if (!low) mb.color(COL.cvBelly).ellipsoid({ at: [0, 0, -.25], F: [0, 0, 1], U: [1, 0, 0], radius: [.5, 1.3, 1.3], rings: low ? 3 : 4, seg: low ? 6 : 11, minSeg: HS });
    mb.color(i % 2 ? COL.cvCloud : COL.cvCloudMid).ellipsoid({ at: [0, 0, .1], F: [0, 0, 1], U: [1, 0, 0], radius: [low ? .62 : .8, low ? 1.22 : 1.15, low ? 1.22 : 1.15], rings: low ? 4 : full ? 4 : 5, seg: low ? 6 : 11, minSeg: HS, phase: i * .53 });
    if (!low) { mb.color(COL.cvCloudTop).ellipsoid({ at: [-.25, -.2, .55], F: [0, 0, 1], U: [1, 0, 0], radius: [.5, .75, .75], rings: 3, seg: full ? 8 : 7, minSeg: HS }); if (full) mb.color(COL.cvCloudTop).ellipsoid({ at: [.4, .3, .45], F: [0, 0, 1], U: [1, 0, 0], radius: [.4, .55, .55], rings: 3, seg: 7, minSeg: HS }); } }
  // the funnels: a lathe from a narrow foot (z 0) up to a wide mouth under the cloud (z 1, scaled to its reach)
  for (const b of ["funnel0", "funnel1"]) mb.bone(b).color(COL.funnel).lathe({ at: [0, 0, 0], F: [0, 0, 1], U: [1, 0, 0], rings: [[0, .25], [.35, .45], [.7, 1], [1, 1.9]], seg: low ? 8 : 12, smooth: true });
  // the flash: a glow inside one cloud heap
  mb.bone("flash").color(COL.flash, E.bolt).ellipsoid({ at: [0, 0, 0], radius: [.9, .9, .55], rings: 3, seg: low ? 5 : 7 });
  // the arcs: a zig-zag 1 long along F (laid from the core to a hailstone)
  for (let i = 0; i < CV.arcs; i++) mb.bone(`arc${i}`).color(COL.bolt, E.bolt).bolt({ at: [0, 0, 0], F: [1, 0, 0], U: [0, 0, 1], points: ZIG(5, .07, i * 3.3), width: .025 });
  // the thunderheads: three lobes, a dark belly
  for (let i = 0; i < CV.clouds; i++) { mb.bone(`cloud${i}`).color(COL.cvBelly).ellipsoid({ at: [0, 0, -.15], F: [0, 0, 1], U: [1, 0, 0], radius: [.45, 1, 1], rings: low ? 3 : 4, seg: low ? 6 : 9, minSeg: HS });
    for (let k = 0; k < (low ? 1 : 3); k++) { const a = k * 2.094, o = low ? 0 : .45; mb.color(k ? COL.cvCloud : COL.cvCloudMid).ellipsoid({ at: [Math.cos(a) * o, Math.sin(a) * o, low ? .08 : .2 + .1 * k], F: [0, 0, 1], U: [1, 0, 0], radius: [low ? .55 : .5, low ? 1 : .62, low ? 1 : .62], rings: low ? 4 : 3, seg: low ? 6 : 8, minSeg: HS }); } }
  // the bolts: a zig-zag 1 tall along U, a fork
  for (let i = 0; i < CV.bolts; i++) { mb.bone(`bolt${i}`).color(COL.bolt, E.bolt).bolt({ at: [0, 0, 0], F: [0, 0, 1], U: [1, 0, 0], points: ZIG(7, .09, i * 2.2 + 1), width: .05 });
    if (!low) mb.bolt({ at: [0, 0, .55], F: [0, .5, -.6], U: [1, 0, 0], points: ZIG(3, .05, i + 7).map(([f, b, c]) => [f * .35, b, c]), width: .035 }); }
  // the firewhirls: a hot core column, wound round with bands of flame that flare wider as they climb (gaps between them, so it reads as
  // a turning spiral, not a cone); z 0 to 1, scaled to its height
  for (let i = 0; i < CV.whirls; i++) { mb.bone(`whirl${i}`).color(COL.fireCore, E.fire).lathe({ at: [0, 0, 0], F: [0, 0, 1], U: [1, 0, 0], rings: [[0, .16], [.5, .3], [.92, .5], [1, 0]], seg: low ? 6 : 8, minSeg: 5, smooth: true });
    for (let b = 0; b < (low ? 3 : 6); b++) { const n = low ? 3 : 6, z0 = b / n, z1 = z0 + .55 / n, r0 = .35 + 1.05 * z0, r1 = .35 + 1.05 * z1;
      mb.color(b % 2 ? COL.fire : COL.fireDeep, E.fire).lathe({ at: [Math.sin(b * 2.1) * .08, Math.cos(b * 2.1) * .08, 0], F: [0, 0, 1], U: [1, 0, 0], rings: [[z0, r0 * .8], [z0 + .25 / n, r0 * 1.05], [z1, r1 * .9]], seg: low ? 7 : 10, minSeg: 6, smooth: true, phase: b * .7, rs: 1.12 }); } }
  // the debris: a stone, a plank, a branch (with leaves), a stone (as the Standard View draws its pool's slots: kind = slot % 3)
  for (let i = 0; i < CV.debris; i++) { mb.bone(`debris${i}`); const kind = i % 3;
    if (kind === 0) mb.color(COL.rock).box({ at: [0, 0, 0], size: [.28, .22, .2], bevel: .3, taper: .2 });
    else if (kind === 1) mb.color(COL.plank).box({ at: [0, 0, 0], size: [.55, .1, .04], bevel: .1 });
    else { mb.color(COL.plank).lathe({ at: [-.5, 0, 0], F: [1, 0, 0], U: [0, 0, 1], rings: [[0, .05], [1, .03]], seg: 5 }); mb.color(COL.leaf).ellipsoid({ at: [.25, 0, .12], radius: [.18, .14, .1], rings: 2, seg: 5 }); } }
  // last, past the core mark: the gem's glass (the glass pass, close-view-beast-gl.ts: blended at the frame's `glass`, far faces first)
  mb.bone("heart").mark(); gemFacets(mb, CV.gem, r, seg, E.heart);
  for (let i = 0; i < HAIL; i++) { mb.bone(`hail${i}`); gemFacets(mb, hcut, h, hseg, E.heart, low ? HG.rowsLow : HG.rows, HXF[i]); } // the hailstones' glass, with the heart's
  return mb.done();
}
const MESHES = new Map();
export function stormwheelMesh(tier = "full") { let m = MESHES.get(tier); if (!m) { m = buildMesh(tier); MESHES.set(tier, m); } return m; }

// ---------------------------------------------------------------- a frame
export function createStormwheelTrack() {
  return { pose: createPose(STORMWHEEL_SKELETON), up: createStormwheelPose(), deathAt: null, frame: { kind: "stormwheel", tier: "full", mesh: null, skin: null, boneCount: STORMWHEEL_SKELETON.count, alpha: 1, hit: 0, glass: 0, emitK: new Float32Array(4), emitA: new Float32Array(4), x: 0, y: 0, z: 0, yaw: 0, scale: 1, shadow: 0, air: 0, phase: "", contact: 0, cloud: false } };
}
function lay(P, i, fx, fy, fz, rx, ry, rz, ux, uy, uz, x, y, z, s) { setWorldAxes(P, i, fx, fy, fz, rx, ry, rz, ux, uy, uz); P.scl[i] = s; const b = P.skeleton.bind; P.off[i * 3] = x - b[i * 3]; P.off[i * 3 + 1] = y - b[i * 3 + 1]; P.off[i * 3 + 2] = z - b[i * 3 + 2]; resolveBone(P, i); }
// a bone laid with scaled axes (non-uniform: the rig scales uniformly, so the axes carry the stretch)
function layAxes(P, i, fx, fy, fz, rx, ry, rz, ux, uy, uz, x, y, z, S) { setWorldAxes(P, i, fx, fy, fz, rx, ry, rz, ux, uy, uz); P.scl[i] = S; const b = P.skeleton.bind; P.off[i * 3] = x - b[i * 3]; P.off[i * 3 + 1] = y - b[i * 3 + 1]; P.off[i * 3 + 2] = z - b[i * 3 + 2]; resolveBone(P, i); }
const GONE = 1e-3;
const hide = (P, i, env, gz) => lay(P, i, 1, 0, 0, 0, 1, 0, 0, 0, 1, env.x, env.y, gz, GONE);
export function sampleStormwheel(tr, e, env) {
  const now = env.now, reduce = !!env.reduce, S = CV.closeViewScale, /* its own size (the AAA pass: it is admitted off the view too, where env.scale is not its card's) */ dead = !!env.dead || !!e.dead;
  if (dead && tr.deathAt == null) tr.deathAt = now; if (!dead) tr.deathAt = null; const death = tr.deathAt == null ? 0 : (now - tr.deathAt) / CV.deathMs; if (death >= 1) return null;
  const t = reduce ? 0 : now / 1000, W = stormwheelPose(e, t, tr.up), P = tr.pose, bx = (Number(e.x) || 0) + .5, by = (Number(e.y) || 0) + .5, gz = Number(env.z) || 0;
  const wx = (x) => env.x + (x - bx) * S, wy = (y) => env.y + (y - by) * S;
  resetPose(P);
  const H = W.heart, hs = H.spin, c = Math.cos(hs), s = Math.sin(hs), hz = gz + H.z * CV.heartZ * S, hx = wx(H.x), hy = wy(H.y);
  const hS = (dead ? S * Math.max(GONE, 1 - death) : S) * CV.heart;
  // the heart near the lens: between the camera and her, or right over her, its glass thins and its sunburst draws in
  let lensK = 0; const Tg = env.target, camOn = !!(Tg && Number.isFinite(Tg.cx) && Number.isFinite(Tg.cy) && Number.isFinite(Tg.x));
  if (!dead && camOn) { const L = CV.lens, px = Tg.x + .5, py = Tg.y + .5, vx = px - Tg.cx, vy = py - Tg.cy, vv = vx * vx + vy * vy || 1, k = Math.max(0, Math.min(1, ((hx - Tg.cx) * vx + (hy - Tg.cy) * vy) / vv));
    const d = Math.hypot(Tg.cx + vx * k - hx, Tg.cy + vy * k - hy), edge = k < 1 ? L.near : L.over; lensK = clamp01((edge - d) / L.soft); }
  lay(P, BI.heart, c, s, 0, -s, c, 0, 0, 0, 1, hx, hy, hz, hS);
  // the sunburst: a card turned to the camera (its face, +r, toward the eye; its up the world's), turning slowly in its own plane
  { let dx = camOn ? Tg.cx - hx : 0, dy = camOn ? Tg.cy - hy : 1, dz = camOn && Number.isFinite(Tg.cz) ? Tg.cz - hz : .6; const dm = Math.hypot(dx, dy, dz) || 1; dx /= dm; dy /= dm; dz /= dm;
    let ux = -dz * dx, uy = -dz * dy, uz = 1 - dz * dz; const um = Math.hypot(ux, uy, uz); if (um < 1e-3) { ux = 0; uy = 1; uz = 0; } else { ux /= um; uy /= um; uz /= um; }
    const fx = dy * uz - dz * uy, fy = dz * ux - dx * uz, fz = dx * uy - dy * ux, w = t * CV.sun.spin, cw = Math.cos(w), sw = Math.sin(w);
    lay(P, BI.core, fx * cw + ux * sw, fy * cw + uy * sw, fz * cw + uz * sw, dx, dy, dz, ux * cw - fx * sw, uy * cw - fy * sw, uz * cw - fz * sw, hx, hy, hz, hS * (1 - (1 - CV.lens.sun) * lensK)); }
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
  // the heart near the lens: between the camera and her, or right over her, its glass and the storm inside are thinned
  const Fr = tr.frame, tier = env.tier || "full", pulse = reduce ? 1 : .85 + .15 * Math.sin(t * 3), stun = (Number(e.swStun) || 0) > 0 ? (reduce ? .5 : .4 + .6 * Math.abs(Math.sin(t * 24))) : 1, flick = reduce ? 1 : .75 + .25 * Math.abs(Math.sin(t * 31));
  Fr.emitK[0] = dead ? 0 : CV.glow.heart * pulse * stun + .2 * W.close; Fr.emitK[1] = dead ? 0 : CV.glow.storm * (reduce ? 1 : .9 + .1 * Math.sin(t * 5.3)); Fr.emitK[2] = dead ? 0 : 1.6 * flick * stun; Fr.emitK[3] = dead ? 0 : 1.05 * flick;
  Fr.emitA[0] = 1; Fr.emitA[1] = 1; Fr.emitA[2] = 1; Fr.emitA[3] = 1; Fr.glass = dead ? 0 : CV.glassA * (1 - (1 - CV.lens.alpha) * lensK); // the gem's glass (the glass pass)
  Fr.kind = "stormwheel"; Fr.tier = tier; Fr.mesh = stormwheelMesh(tier); Fr.skin = P.skin; Fr.alpha = (e.fleeFade != null ? clamp01(e.fleeFade) : 1) * clamp01(W.fade + .001); Fr.hit = clamp01(Number(e.hitFlash) || 0) * .5;
  Fr.x = env.x; Fr.y = env.y; Fr.z = gz; Fr.yaw = 0; Fr.scale = S; Fr.shadow = 0; Fr.air = 0; Fr.phase = e.swMove || "drift"; Fr.contact = 0; Fr.cloud = false;
  return Fr;
}
// a funnel bone over (x, y): its mouth up at the cloud, reaching `k` of the way down (a lathe 1 tall, scaled up along its axis)
function layFunnel(P, n, x, y, k, env, bx, by, gz, S) {
  const i = BI[n ? "funnel1" : "funnel0"], top = F.cloudZ + .3, foot = top * (1 - k), h = Math.max(.05, top - foot), r = U.funnel.radius * CV.funnel;
  setWorldAxes(P, i, r, 0, 0, 0, r, 0, 0, 0, h); P.scl[i] = S; const b = P.skeleton.bind; P.off[i * 3] = env.x + (x - bx) * S - b[i * 3]; P.off[i * 3 + 1] = env.y + (y - by) * S - b[i * 3 + 1]; P.off[i * 3 + 2] = gz + foot * S - b[i * 3 + 2]; resolveBone(P, i);
}
