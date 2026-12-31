// The Skull Clamp's head in Close View (skull-clamp.ts holds the rules): data only, no imports, so the hero modules can read it
// without a cycle. Parts ride the Head bone (node 3) in the hero's bind space (+Y up, +Z forward, the face's front at z ≈ .14, the
// brow at y ≈ 2.27), as the Ascetic's mask does (close-view-player-forms.ts CLOSE_VIEW_ASCETIC); close-view-hero.ts samples them
// as an overlay of their own (sampleSkinnedOverlay into frame.headPositionsNormals), re-fitted once for her smaller head
// (sculptOverlays), and close-view.ts writes them after the kit in a room of their own (CLAMP_HEAD_TRIANGLES).
//
// THE LOOK (original: a mechanical clamp, not a crown or a circlet): a dark iron band bolted round the skull at the brow, an iron
// strap arched over the crown from temple to temple, a squat hex bolt-head at each temple, and through an iron collar on the right
// of the crown a cut, faceted bolt of thoughtglass half sunk into the skull, leaning out and up, its facets alternating pale and
// deep cyan; her eyes burn the same pale cyan. Every face is wound outward from its part's `core` (fixed when it is made).
const f = Object.freeze;
export const CLAMP_HEAD_LOOK = f({
  colors: f({ iron: 0x3a383d, ironLit: 0x7a7680, bolt: 0xc9b07a, glass: 0x8fe3ff, glassDeep: 0x3a8fc0, eye: 0x8fe3ff /* the glass's own hue: its light from inside the skull (Tim, 2026-12-19) */ }),
  glow: f({ glass: 1.75, deep: 1.45, eye: 1.3 /* below the glass: the glass stays the brightest thing on the head */, iron: 1 }),
  // the hero's head in bind space (rogue-v2): x ±.152, y 1.944 (chin) to 2.325 (crown), z -.18 (back) to .232 (nose); eyes near y 2.19
  band: f({ y: 2.196, h: .056, rx: .168, rz: .216, cz: .022, sides: 8 }),
  strap: f({ cy: 2.215, r: .172, w: .04, z: .0, segs: 5 }),
  bolts: f({ x: .174, y: 2.224, z: .07, r: .036, h: .034 }),
  crystal: f({ base: f([.075, 2.29, -.01]), axis: f([.5, .85, -.12]), r: .044, length: .14, sunk: .07, tip: .075, sides: 6 }),
  collar: f({ r: .062, h: .02 }),
  eyes: f({ y: 2.176, x: .056, w: .046, h: .018, z: .232 }),
});
const L = CLAMP_HEAD_LOOK;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a) => { const m = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / m, a[1] / m, a[2] / m]; };
// a triangle wound outward from `core` (its face normal points away from it)
function tri(list, a, b, c, core) { const n = cross(sub(b, a), sub(c, a)), m = [(a[0] + b[0] + c[0]) / 3 - core[0], (a[1] + b[1] + c[1]) / 3 - core[1], (a[2] + b[2] + c[2]) / 3 - core[2]]; if (dot(n, m) < 0) list.push(a, c, b); else list.push(a, b, c); }
const quad = (list, a, b, c, d, core) => { tri(list, a, b, c, core); tri(list, a, c, d, core); };
const parts = [];
const add = (color, glow, vertices, role = '') => parts.push(f({ node: 3, color, glow, role, vertices: f(vertices.map((v) => f(v))) }));
{
  const C = L.colors, G = L.glow, head = [0, 2.13, .026];
  // the brow band: an iron ring round the skull
  const B = L.band, ring = (y) => Array.from({ length: B.sides }, (_, k) => { const a = k * Math.PI * 2 / B.sides; return [Math.sin(a) * B.rx, y, B.cz + Math.cos(a) * B.rz]; });
  const lo = ring(B.y), hi = ring(B.y + B.h), band = [];
  for (let k = 0; k < B.sides; k++) { const j = (k + 1) % B.sides; quad(band, lo[k], lo[j], hi[j], hi[k], [0, B.y, B.cz]); }
  add(C.iron, G.iron, band, 'band');
  // the crown strap: temple to temple over the top
  const S = L.strap, strap = [], P = (u, dz) => { const a = Math.PI * u; return [Math.cos(a) * S.r, S.cy + Math.sin(a) * S.r * .78, S.z + dz]; };
  for (let i = 0; i < S.segs; i++) { const u0 = i / S.segs, u1 = (i + 1) / S.segs; quad(strap, P(u0, -S.w), P(u1, -S.w), P(u1, S.w), P(u0, S.w), [0, S.cy, S.z]); }
  add(C.ironLit, G.iron, strap, 'strap');
  // the temple bolts: a squat four-sided head each, proud of the band
  const T = L.bolts, bolts = [];
  for (const side of [-1, 1]) { const c = [side * T.x, T.y, T.z], tip = [side * (T.x + T.h), T.y, T.z], q = [[side * T.x, T.y + T.r, T.z], [side * T.x, T.y, T.z + T.r], [side * T.x, T.y - T.r, T.z], [side * T.x, T.y, T.z - T.r]];
    for (let k = 0; k < 4; k++) tri(bolts, q[k], q[(k + 1) % 4], tip, c); }
  add(C.bolt, 1.2, bolts, 'bolts');
  // the thoughtglass bolt: a hexagonal shard along `axis`, its foot sunk into the skull, its tip cut to a point; facets alternate
  const K = L.crystal, ax = norm(K.axis), u = norm(cross(ax, [0, 0, 1])), w = norm(cross(ax, u)), foot = sub(K.base, ax.map((v) => v * K.sunk));
  const at = (o, a, r) => [o[0] + (u[0] * Math.cos(a) + w[0] * Math.sin(a)) * r, o[1] + (u[1] * Math.cos(a) + w[1] * Math.sin(a)) * r, o[2] + (u[2] * Math.cos(a) + w[2] * Math.sin(a)) * r];
  const top = [K.base[0] + ax[0] * K.length, K.base[1] + ax[1] * K.length, K.base[2] + ax[2] * K.length], tip = [top[0] + ax[0] * K.tip, top[1] + ax[1] * K.tip, top[2] + ax[2] * K.tip];
  const mid = [(foot[0] + top[0]) / 2, (foot[1] + top[1]) / 2, (foot[2] + top[2]) / 2], lit = [], deep = [];
  for (let k = 0; k < K.sides; k++) { const a0 = k * Math.PI * 2 / K.sides + .3, a1 = (k + 1) * Math.PI * 2 / K.sides + .3, list = k % 2 ? deep : lit;
    quad(list, at(foot, a0, K.r * .9), at(foot, a1, K.r * .9), at(top, a1, K.r), at(top, a0, K.r), mid);
    tri(k % 2 ? lit : deep, at(top, a0, K.r), at(top, a1, K.r), tip, mid); } // the cut point: its facets the other shade, so the edges catch
  add(C.glass, G.glass, lit, 'glass'); add(C.glassDeep, G.deep, deep, 'glass');
  // the collar the bolt stands in: a flat iron hexagon round its foot, on the skull
  const R = L.collar, collar = [], base = K.base;
  for (let k = 0; k < K.sides; k++) { const a0 = k * Math.PI * 2 / K.sides + .3, a1 = (k + 1) * Math.PI * 2 / K.sides + .3; tri(collar, at(base, a0, R.r), at(base, a1, R.r), [base[0] + ax[0] * R.h, base[1] + ax[1] * R.h, base[2] + ax[2] * R.h], head); }
  add(C.iron, G.iron, collar, 'collar');
  // the eyes: two pale plates proud of the face (the last part: close-view-hero.ts reads its centre as where the beams start)
  const E = L.eyes, eyes = [];
  for (const side of [-1, 1]) { const x = side * E.x; quad(eyes, [x - E.w / 2, E.y - E.h / 2, E.z], [x + E.w / 2, E.y - E.h / 2, E.z], [x + E.w / 2, E.y + E.h / 2, E.z - .004], [x - E.w / 2, E.y + E.h / 2, E.z - .004], head); }
  add(C.eye, G.eye, eyes, 'eyes');
}
export const CLOSE_VIEW_CLAMP_HEAD = f(parts);
export const CLAMP_HEAD_TRIANGLES = parts.reduce((n, p) => n + p.vertices.length / 3, 0);
export const CLAMP_EYE_PART = parts.length - 1, CLAMP_GLASS_PART = parts.findIndex((p) => p.role === 'glass');
export const CLAMP_HEAD_RGB = (() => { const rgb = new Float32Array(parts.length * 3); parts.forEach((p, i) => { rgb[i * 3] = (p.color >> 16) / 255 * p.glow; rgb[i * 3 + 1] = ((p.color >> 8) & 255) / 255 * p.glow; rgb[i * 3 + 2] = (p.color & 255) / 255 * p.glow; }); return rgb; })();

// The ruined trepanner's chair (skull-clamp-find.ts) as a Close View object model (close-view-models.ts objects): a tipped iron seat
// on bent legs, its high back with a ring-shaped head-brace, a leather strap, brass bits in the weeds and, until taken, the Clamp
// still bolted in the brace (its shard lit). Model space: x, y on the ground, z up, a tile wide; 9 floats a vertex.
function mtri(o, a, b, c, col) { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz); if (!(l > 1e-12)) return; nx /= l; ny /= l; nz /= l;
  for (const p of [a, b, c]) o.push(p[0], p[1], p[2], nx, ny, nz, col[0], col[1], col[2]); }
const mquad = (o, a, b, c, d, col) => { mtri(o, a, b, c, col); mtri(o, a, c, d, col); };
function mbox(o, x0, x1, y0, y1, z0, z1, k) { mquad(o, [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], k); mquad(o, [x1, y1, z0], [x0, y1, z0], [x0, y1, z1], [x1, y1, z1], k);
  mquad(o, [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], k); mquad(o, [x0, y1, z0], [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], k); mquad(o, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], k); }
const rgb = (h) => [(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255];
const mesh = (list) => f({ mesh: Float32Array.from(list), px: 0, py: 0, pz: 0, swing: 0 });
function chair(withClamp) {
  const iron = [], leather = [], glass = [], I = rgb(0x4a4540), D = rgb(0x2a2622), B = rgb(0xb08a4a), S = rgb(0x5b3a24), G = [.75, 1.15, 1.3];
  mbox(iron, -.28, .2, -.2, .2, .12, .18, D); // the seat, low on its broken legs
  mbox(iron, -.26, -.21, -.18, -.13, 0, .12, I); mbox(iron, .15, .2, -.18, -.13, 0, .12, I); mbox(iron, -.26, -.21, .13, .18, 0, .08, I); mbox(iron, .15, .2, .13, .18, 0, .14, I);
  mbox(iron, -.34, -.28, -.18, .18, .12, .7, D); // the back, leaning
  for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, y = Math.cos(a) * .13, z = .84 + Math.sin(a) * .13; mbox(iron, -.36, -.3, y - .025, y + .025, z - .025, z + .025, I); } // the head-brace ring
  mbox(leather, -.3, -.27, -.16, .16, .45, .5, S); mbox(leather, -.27, .1, .17, .2, .16, .19, S); // straps
  mbox(leather, .26, .32, .1, .13, 0, .02, B); mbox(leather, .34, .38, -.2, -.16, 0, .02, B); mbox(leather, .05, .1, .3, .33, 0, .02, B); // brass trephine bits
  if (withClamp) { mbox(iron, -.38, -.28, -.15, .15, .86, .9, D); mbox(glass, -.36, -.3, .03, .08, .9, 1.06, G); } // the Clamp in the brace, its shard lit
  return f([mesh(iron), mesh(leather), ...(withClamp ? [mesh(glass)] : [])]);
}
export const CLAMP_CHAIR_MODEL = chair(true), CLAMP_CHAIR_OPEN_MODEL = chair(false);
