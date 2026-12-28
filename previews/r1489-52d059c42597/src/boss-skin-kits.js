// The boss armour skins' Close View kits (boss-skin-looks.ts): what each look adds off the body, drawn in place of the standard kit
// by close-view-hero.js?v=r1489-52d059c42597's overlay loop, at no more triangles than the standard kit (BOSS_KIT_MAX_TRIANGLES, the relic armour's
// RELIC_KIT_MAX_TRIANGLES: the kit buffer and close-view-models.js?v=r1489-52d059c42597's kit reservation are unchanged). The same frozen form as
// relic-armor-kits.js?v=r1489-52d059c42597's RELIC_KITS ({ list, colors, glows, shade, triangles }), which merges these in, so the overlay loop, her
// re-fit (sculptOverlays) and the kit writer draw them as they draw the relic armour's. Bind space as the standard kit is authored
// (the male fit; her body re-fits every part once). One bone a piece: nothing needs a clock or state, so every frame resumes exactly.
// Every number is in BOSS_KIT; the builders below only lay them out. Each kit has a bare-headed variant (`Bare`: the helm group left
// out) for a head piece worn over it (suit-looks.ts frameHeadLook).
import { BOSS_SKIN_IDS, bossKitName } from './boss-skin-looks.js?v=r1489-52d059c42597';
import { CLOSE_VIEW_ASCETIC_KIT, CLOSE_VIEW_ASCETIC_MASK_PARTS } from './close-view-player-forms.js?v=r1489-52d059c42597'; import { skullRing } from './head-pieces.js?v=r1489-52d059c42597'; // a ring round the skull (2026-12-27) // the Headdress's mask, on the harness under it
const BOSS_KIT_ASCETIC_BAND = 4; // the mask group's band round the brow (close-view-player-forms.ts asceticKit order: shell, eyes, mouth, mark, band, rays), left out

export const BOSS_KIT_MAX_TRIANGLES = 132; // the standard kit's (relic-armor-kits.ts RELIC_KIT_MAX_TRIANGLES; a test keeps them equal)
// The rig's nodes: 3 Head, 24 Torso, 12/22 UpperArm L/R, 29/31 LowerLeg L/R
const N = Object.freeze({ head: 3, torso: 24, upperArm: Object.freeze([12, 22]), shin: Object.freeze([29, 31]) });
const side = (s) => (s > 0 ? 0 : 1); // +x is her left: the .L bones
const F = Object.freeze, A = (...v) => Object.freeze(v);
const D = Math.PI / 180;
export const BOSS_KIT = F({
  // the head's centre and radii as the power suit's helmet measures them (close-view-player-forms.ts): HC [0, 2.19, -.055]
  foldknight: F({
    colors: F({ helm: 0xcfc7b5, helmDark: 0x9c9485, visor: 0xffd98a, crest: 0xe9bb52, pauldron: 0xd4ccba, rim: 0xe0b04c, pod: 0xbdb5a5, podSide: 0x8d867a, tube: 0x241a10, spine: 0x3a3d44, cop: 0x3f434b }),
    visorGlow: 1.45, rimGlow: 1.3, crestGlow: 1.25,
    // the helm (Tim, 2026-12-27: "too big... closer to the shape of a human skull... a suit-of-armour helmet, shapely and form-fitting"):
    // an eight-sided faceted bascinet close round the skull (it clears the head as drawn, measured: x ±.153, the face at +.155, his
    // hair's knot at -.277), rings [y, rx, front, back, cz] from the jaw up, corner 0 at the front pushed out by `prow` (a ridge down
    // the face), its pointed crown; the lit visor slit across the four front facets at eye height; a low crest fin front to back
    helm: F({ rings: A(A(1.975, .138, .182, .175, -.04), A(2.13, .172, .212, .245, -.05), A(2.29, .163, .21, .24, -.06)), apex: A(0, 2.425, -.07), prow: A(1.0, 1.08, 1.1), round: A(.06, .08, .08), // corner 0 (the prow) and the diagonals pushed out, so the facets clear her face and hair
      visor: F({ y: 2.172, h: .026, out: 1.03, cols: A(6, 7, 0, 1, 2) }), crest: A(A(0, 2.37, .09), A(0, 2.45, -.09), A(0, 2.37, -.22)), crestW: .008 }),
    // the pauldrons: rows [y, cx, cz, rx, rz], angles from the front toward its side
    pauldron: F({ rows: A(A(1.99, .31, -.02, .1, .13), A(1.79, .41, -.02, .15, .17)), angles: A(-58, 40, 136), stand: .03, thick: .03 }),
    // the launcher pods on the back: centre [x (mirrored), y, z], half sizes, the outward lean (degrees), the tubes (columns x rows) on top
    pod: F({ c: A(.19, 1.93, -.35), half: A(.11, .17, .09), lean: 16, pitch: 32, tubes: A(3, 2), tube: .6 }), // pitch: the muzzles tipped back toward the eye behind her
    spine: A(0, 1.74, -.28, .07, .2, .05), // the frame between them, against her back
    cop: F({ y: .61, z: .135, r: .062, out: .05 }) }),
  seraph: F({
    colors: F({ feather: A(0xf6f3ec, 0xe9e4d8), covert: 0xd6a43c, covertLit: 0xe8bd5c, pauldron: 0xd9a83a, rim: 0xf3efe4, circlet: 0xdcad44, fin: 0xf4f1ea, bell: 0xe8b84e }),
    featherGlow: 1.12, rimGlow: 1.1,
    // a wing (mirrored): its root on the shoulder blade, its plane swept back by `sweep` and leaned back by `lean`; the leading edge's
    // points [u (out), v (up)] in that plane; the feathers: base t along the leading edge, angle (degrees, 0 straight out, -90 down),
    // length, base width
    wing: F({ root: A(.1, 1.8, -.25), sweep: 28, lean: 16, edge: A(A(0, 0), A(.16, .27), A(.32, .38), A(.45, .32)), covert: .17,
      feathers: A(A(.1, -100, .52, .16), A(.3, -96, .68, .17), A(.5, -91, .8, .17), A(.7, -86, .88, .17), A(.86, -79, .88, .16), A(1, -70, .78, .15)), tip: .85, gap: .007 }),
    pauldron: F({ rows: A(A(1.99, .3, -.01, .085, .11), A(1.86, .37, -.01, .115, .135)), angles: A(-55, 35, 125), stand: .03, thick: .022 }),
    // the circlet (2026-12-27: fitted, not a flat hoop): low on the brow in front, rising `tilt` behind over her hair, the front close to
    // the forehead and the back clear of his hair's knot ([y, h, rx, front, back, cz], flared a little); a gem at the brow; its wings
    circlet: F({ y: 2.238, h: .032, rx: .158, front: .2, back: .232, cz: -.045, sides: 8, tilt: .03, flare: 1.04 }), gem: F({ y: 2.222, w: .022, h: .036, out: .008 }),
    fin: F({ at: A(.158, 2.24, -.03), len: .15, h: .085 }),
    bell: F({ c: A(0, 1.905, .215), top: .012, mouth: .03, h: .045 }) }),
  // the Hoopward harness on the toned body (Tim 2026-12-27: "mostly shirtless and buff... bands on its biceps... hands... knees... a
  // chain mail skirt... bronze and green"): the bands on the arms, wrists, hands and knees are the shader's (boss-skin-looks.ts), so
  // they sit on the skin whatever the figure; the kit adds what stands off it
  hoopward: F({
    colors: F({ mail: A(0x857252, 0x5f513a), mailRing: 0xc4a062, hem: 0x2f5a34, belt: 0x3c2a18, buckle: 0xd2a24c, torque: 0xc08e44, medal: 0xb98a3e, eye: 0xff8a1c, hoop: 0xc89848, circlet: 0xa97b38 }),
    eyeGlow: 2.2, ringGlow: 1.2,
    // the chain-mail skirt: columns round the hips (degrees from the front, all the way round), rows [y, halfWidth, depth, cz, boneA,
    // boneB, weightB] ('own': the thigh on the column's side), so its lower rows swing with each leg; a shade per row (darker at the
    // hem); the hem's green band: from the last row down `hem`
    skirt: F({ columns: A(0, 36, 72, 108, 144, 180, 216, 252, 288, 324, 360), rows: A(A(1.15, .235, .2, -.03, 'hips', 'hips', 0), A(.97, .29, .245, -.035, 'hips', 'own', .45), A(.8, .305, .26, -.035, 'hips', 'own', .8)), shade: A(1.15, .9, .7), hem: .045 }),
    belt: F({ y: 1.13, h: .055, rx: .245, rz: .21, cz: -.03, sides: 10, flare: 1.02 }),
    torque: F({ y: 1.94, h: .035, rx: .15, rz: .165, cz: -.02, sides: 8, flare: 1.08 }),
    medal: F({ c: A(0, 1.79, .2), r: .045, sides: 8, stand: .012 }), // the bronze ring on the chest, on the torque's chain (his; hers sits lower on her band top: the shader's)
    // a single hoop round the left shoulder: [x0, x1, r0, r1], sides; the arm's axis
    hoop: A(.36, .43, .125, .112), hoopSides: 6, axis: A(1.865, -.035),
    circlet: F({ y: 2.238, h: .046, rx: .162, front: .198, back: .236, cz: -.045, sides: 7, tilt: .028, flare: 1.05 }), eye: F({ y: 2.236, w: .03, h: .018 }) }), // seven sides: a corner at the brow for the eye; fitted and tilted as the Seraph's
});

// ---------------------------------------------------------------- builders
const quad = (v, a, b, c, d) => v.push(a, b, c, a, c, d);
function orient(v, core) { // every face away from its piece's centre
  for (let i = 0; i < v.length; i += 3) { const a = v[i], b = v[i + 1], d = v[i + 2], ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = d[0] - a[0], wy = d[1] - a[1], wz = d[2] - a[2];
    const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx, mx = (a[0] + b[0] + d[0]) / 3 - core[0], my = (a[1] + b[1] + d[1]) / 3 - core[1], mz = (a[2] + b[2] + d[2]) / 3 - core[2];
    if (nx * mx + ny * my + nz * mz < 0) { v[i + 1] = d; v[i + 2] = b; } }
  return v;
}
const part = (node, color, core, vertices, glow = 1, group = '') => ({ node, color, glow, group, vertices: orient(vertices, core) });
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
// a flat card seen from both sides: the polygon (a fan from its first point) twice, `t` apart, each wound away from the other
function card(node, color, pts, t, glow = 1, group = '') {
  const n = unit(cross(sub(pts[1], pts[0]), sub(pts[2], pts[0]))), c = pts.reduce((m, p) => add(m, p, 1 / pts.length), [0, 0, 0]), a = [], b = [];
  for (let i = 1; i + 1 < pts.length; i++) { a.push(add(pts[0], n, t), add(pts[i], n, t), add(pts[i + 1], n, t)); b.push(add(pts[0], n, -t), add(pts[i], n, -t), add(pts[i + 1], n, -t)); }
  return [part(node, color, add(c, n, -1), a, glow, group), part(node, color, add(c, n, 1), b, glow, group)];
}
// a curved shell on an upper arm (relic-armor-kits.ts shell's shape): its outer face and its rim (bottom and sides), two parts
function shell(node, s, rows, angles, stand, thick, color, rimColor, rimGlow = 1) {
  const outer = [], inner = [];
  for (const [y, cx, cz, rx, rz] of rows) { const a = [], b = []; for (const deg of angles) { const t = deg * D, x = Math.sin(t) * s, z = Math.cos(t); a.push([cx * s + x * (rx + stand), y, cz + z * (rz + stand)]); b.push([cx * s + x * (rx + stand - thick), y, cz + z * (rz + stand - thick)]); } outer.push(a); inner.push(b); }
  const mid = rows[rows.length >> 1], core = [mid[1] * s, (rows[0][0] + rows.at(-1)[0]) / 2, mid[2]], face = [], rim = [], L = outer.length - 1, E = angles.length - 1;
  for (let r = 0; r < L; r++) for (let i = 0; i < E; i++) quad(face, outer[r][i], outer[r][i + 1], outer[r + 1][i + 1], outer[r + 1][i]);
  for (let i = 0; i < E; i++) quad(rim, outer[L][i], outer[L][i + 1], inner[L][i + 1], inner[L][i]);
  for (let r = 0; r < L; r++) { quad(rim, outer[r][0], outer[r + 1][0], inner[r + 1][0], inner[r][0]); quad(rim, outer[r][E], outer[r + 1][E], inner[r + 1][E], inner[r][E]); }
  return [part(node, color, core, face), part(node, rimColor, core, rim, rimGlow)];
}
// a band round the neck or the head: two rings of `sides` (the upper one flared)
function band(node, color, { y, h, rx, rz, cz, sides, flare = 1 }, glow = 1, group = '') {
  const ring = (yy, k) => Array.from({ length: sides }, (_, i) => { const a = i * Math.PI * 2 / sides; return [Math.sin(a) * rx * k, yy, cz + Math.cos(a) * rz * k]; });
  const lo = ring(y, 1), hi = ring(y + h, flare), v = []; for (let i = 0; i < sides; i++) { const j = (i + 1) % sides; quad(v, lo[i], lo[j], hi[j], hi[i]); }
  return part(node, color, [0, y + h / 2, cz], v, glow, group);
}
// a fitted circlet round the head: two rings of `sides` (corner 0 at the brow), each corner's height falling `tilt` toward the front
// and its reach `front` or `back` of cz, the upper ring flared
function circlet(node, color, { y, h, rx, front, back, cz, sides, tilt = 0, flare = 1 }, glow = 1, group = '') {
  const ring = (yy, k) => Array.from({ length: sides }, (_, i) => { const a = i * Math.PI * 2 / sides, c = Math.cos(a); return [Math.sin(a) * rx * k, yy - tilt * c, cz + c * (c >= 0 ? front : back) * k]; });
  const lo = ring(y, 1), hi = ring(y + h, flare), v = []; for (let i = 0; i < sides; i++) { const j = (i + 1) % sides; quad(v, lo[i], lo[j], hi[j], hi[i]); }
  return part(node, color, [0, y + h / 2, cz], v, glow, group);
}
// a box from its eight corners (p(x, y, z) for x, y, z in -1, 1), `skip` faces left out
function boxAt(node, color, p, core, skip = [], glow = 1) {
  const v = [], f = (a, b, c, d) => quad(v, p(...a), p(...b), p(...c), p(...d));
  if (!skip.includes('top')) f([-1, 1, -1], [1, 1, -1], [1, 1, 1], [-1, 1, 1]); if (!skip.includes('bottom')) f([-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]);
  if (!skip.includes('right')) f([1, -1, -1], [1, 1, -1], [1, 1, 1], [1, -1, 1]); if (!skip.includes('left')) f([-1, -1, -1], [-1, 1, -1], [-1, 1, 1], [-1, -1, 1]);
  if (!skip.includes('back')) f([-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1]); if (!skip.includes('front')) f([-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]);
  return part(node, color, core, v, glow);
}
// a knee cop: a low four-sided point on the shin
function cop(s, color, Q) { const kx = s * .19, P = [[kx - Q.r, Q.y, Q.z - .02], [kx, Q.y + Q.r, Q.z - .025], [kx + Q.r, Q.y, Q.z - .02], [kx, Q.y - Q.r * .9, Q.z - .015]], tip = [kx, Q.y + .005, Q.z + Q.out], v = [];
  for (let i = 0; i < 4; i++) v.push(P[i], P[(i + 1) % 4], tip); return part(N.shin[side(s)], color, [kx, Q.y, Q.z - .08], v); }

const kits = {};
// 1 the Foldknight frame: a faceted helm (its prow, one lit visor slit, a crest fin), broad angular pauldrons with gold rims, two
// launcher pods of missile tubes on the back on a graphite spine, knee cops
{ const K = BOSS_KIT.foldknight, C = K.colors, H = K.helm, list = [], HC = [0, 2.17, -.05];
  const R = H.rings.map((r, k) => skullRing(r, 8, [H.prow[k] - 1, H.round[k], 0, H.round[k], 0, H.round[k], 0, H.round[k]])), helm = [], helmDark = [], helmTop = []; // corner 0 (the prow) pushed out
  for (let r = 0; r + 1 < R.length; r++) for (let i = 0; i < 8; i++) { const j = (i + 1) % 8; quad((i + r) & 1 ? helm : helmDark, R[r][i], R[r][j], R[r + 1][j], R[r + 1][i]); } // the facets, in two tones round the skull
  for (let i = 0; i < 8; i++) helmTop.push(R.at(-1)[i], R.at(-1)[(i + 1) % 8], H.apex);
  list.push(part(N.head, C.helm, HC, helm, 1, 'helm'), part(N.head, C.helmDark, HC, helmDark, 1, 'helm'), part(N.head, C.helmDark, HC, helmTop, 1, 'helm'));
  { const V = H.visor, t = (V.y - H.rings[0][0]) / (H.rings[1][0] - H.rings[0][0]), at = (i, dy) => { const a = R[0][i], b = R[1][i], tt = t + dy / (H.rings[1][0] - H.rings[0][0]); return [(a[0] + (b[0] - a[0]) * tt) * V.out, V.y + dy, HC[2] + ((a[2] + (b[2] - a[2]) * tt) - HC[2]) * V.out]; }, v = [];
    for (let k = 0; k + 1 < V.cols.length; k++) { const a = V.cols[k], b = V.cols[k + 1]; quad(v, at(a, -V.h), at(b, -V.h), at(b, V.h), at(a, V.h)); } // a slit across the front facets, proud of them
    list.push(part(N.head, C.visor, HC, v, K.visorGlow, 'helm')); }
  list.push(...card(N.head, C.crest, H.crest, H.crestW, K.crestGlow, 'helm')); // the crest fin, front to back over the crown
  for (const s of [1, -1]) list.push(...shell(N.upperArm[side(s)], s, K.pauldron.rows, K.pauldron.angles, K.pauldron.stand, K.pauldron.thick, C.pauldron, C.rim, K.rimGlow));
  const P = K.pod;
  for (const s of [1, -1]) { const [cx, cy, cz] = P.c, [hx, hy, hz] = P.half, a = P.lean * D * s, ca = Math.cos(a), sa = Math.sin(a);
    const cp = Math.cos(P.pitch * D), sp = Math.sin(P.pitch * D), p = (x, y, z) => { const lx = x * hx, ly0 = y * hy, lz0 = z * hz, ly = ly0 * cp + lz0 * sp, lz = lz0 * cp - ly0 * sp; return [cx * s + lx * ca + ly * sa, cy + ly * ca - lx * sa, cz + lz]; }; // leaned outward about its own centre (sa carries the side)
    const core = [cx * s, cy, cz];
    list.push(boxAt(N.torso, C.pod, p, core, ['front', 'left', 'right', 'bottom']), boxAt(N.torso, C.podSide, p, core, ['front', 'top', 'back', 'bottom']));
    const [nc, nr] = P.tubes, v = [];
    for (let i = 0; i < nc; i++) for (let j = 0; j < nr; j++) { const u0 = -1 + (2 * i + 1 - P.tube) / nc, u1 = -1 + (2 * i + 1 + P.tube) / nc, w0 = -1 + (2 * j + 1 - P.tube) / nr, w1 = -1 + (2 * j + 1 + P.tube) / nr, up = 1.004;
      quad(v, p(u0, up, w0), p(u1, up, w0), p(u1, up, w1), p(u0, up, w1)); }
    list.push(part(N.torso, C.tube, add(core, [0, -.3, 0]), v)); }
  { const [x, y, z, hx, hy, hz] = K.spine; list.push(boxAt(N.torso, C.spine, (a, b, c) => [x + a * hx, y + b * hy, z + c * hz], [x, y, z], ['front'])); }
  for (const s of [1, -1]) list.push(cop(s, C.cop, K.cop));
  kits[bossKitName('foldknight')] = list; }
// 2 the Chimewing Seraph: classical feathered wings (white primaries, gold coverts), gold pauldrons rimmed white, a winged circlet,
// a small bell at the collar
{ const K = BOSS_KIT.seraph, C = K.colors, W = K.wing, list = [];
  for (const s of [1, -1]) {
    const sw = W.sweep * D, ln = W.lean * D, out = [s * Math.cos(sw), 0, -Math.sin(sw)], up = [0, Math.cos(ln), -Math.sin(ln)], root = [W.root[0] * s, W.root[1], W.root[2]];
    const P = (u, v) => add(add(root, out, u), up, v), E = W.edge.map(([u, v]) => P(u, v));
    const along = (t) => { const f = t * (W.edge.length - 2), k = Math.min(W.edge.length - 3, Math.floor(f)), r = f - k, a = W.edge[k], b = W.edge[k + 1]; return [a[0] + (b[0] - a[0]) * r, a[1] + (b[1] - a[1]) * r]; }; // the leading edge to the wrist
    // the coverts: a gold band under the leading edge (root to tip), seen from both sides
    const cv = []; for (let i = 0; i + 1 < W.edge.length; i++) { const [u0, v0] = W.edge[i], [u1, v1] = W.edge[i + 1], d0 = W.covert * (i ? 1 : .6), d1 = W.covert * (i + 1 === W.edge.length - 1 ? .5 : 1);
      cv.push(...card(N.torso, i & 1 ? C.covertLit : C.covert, [P(u0, v0), P(u1, v1), P(u1 + .02, v1 - d1), P(u0, v0 - d0)], .004)); }
    list.push(...cv);
    W.feathers.forEach(([t, deg, len, wd], i) => { const [u, v] = t >= 1 ? W.edge[W.edge.length - 2] : along(t), a = deg * D, du = Math.cos(a), dv = Math.sin(a), nu = -dv, nv = du, b0u = u + nu * wd * .5, b0v = v + nv * wd * .5, b1u = u - nu * wd * .5, b1v = v - nv * wd * .5;
      const tu = u + du * len, tv = v + dv * len, tw = wd * W.tip * .5, back = -(i + 1) * W.gap; // each a little behind the one before, so the layers never fight
      const q = (uu, vv) => add(P(uu, vv), out, 0), pts = [q(b0u, b0v), q(b1u, b1v), q(tu - nu * tw, tv - nv * tw), q(tu + du * wd * .35 + nu * tw, tv + dv * wd * .35 + nv * tw)].map((p) => add(p, [0, 0, 1], back));
      list.push(...card(N.torso, C.feather[i & 1], pts, .003, K.featherGlow)); });
  }
  for (const s of [1, -1]) list.push(...shell(N.upperArm[side(s)], s, K.pauldron.rows, K.pauldron.angles, K.pauldron.stand, K.pauldron.thick, C.pauldron, C.rim, K.rimGlow));
  list.push(circlet(N.head, C.circlet, K.circlet, 1.15, 'helm'));
  { const G = K.gem, Q = K.circlet, z = Q.cz + Q.front * 1.02 + G.out, v = [[0, G.y + G.h, z], [-G.w, G.y, z], [0, G.y - G.h * .7, z + .004], [0, G.y + G.h, z], [0, G.y - G.h * .7, z + .004], [G.w, G.y, z]]; list.push(part(N.head, C.fin, [0, G.y, Q.cz], v, 1.4, 'helm')); } // the white gem at the brow
  for (const s of [1, -1]) { const [fx, fy, fz] = K.fin.at, b = [fx * s, fy, fz]; list.push(...card(N.head, C.fin, [b, [b[0] + s * .02, b[1] - .03, b[2] - .02], [b[0] + s * .045, b[1] + K.fin.h * .3, b[2] - K.fin.len], [b[0] + s * .03, b[1] + K.fin.h, b[2] - K.fin.len * .7]], .003, 1.1, 'helm')); } // the circlet's small wings, swept back at the temples
  { const B = K.bell, [x, y, z] = B.c, sq = (r, yy) => [[x - r, yy, z - r * .6], [x + r, yy, z - r * .6], [x + r, yy, z + r * .6], [x - r, yy, z + r * .6]], t = sq(B.top, y), m = sq(B.mouth, y - B.h), v = [];
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; quad(v, t[i], t[j], m[j], m[i]); } list.push(part(N.torso, C.bell, [x, y - B.h / 2, z - .01], v, 1.3)); }
  kits[bossKitName('seraph')] = list; }
// 3 the Hoopward harness: the chain-mail skirt (two bones a vertex: it sways with the legs) and its green hem, a belt, a bronze torque
// round the neck with a ring medallion, one hoop round the left shoulder, a bronze circlet with a fire eye on its brow
const boneBy = (a, s) => a === 'hips' ? 28 : a === 'own' ? (s > 0 ? 30 : 32) : 24;
function drape(columns, rows, color, core, shade) { // relic-armor-kits.ts drape's rule, the back and front centres half on each thigh
  const grid = rows.map(([y, hw, d, cz, a, b, w]) => columns.map((deg) => { const t = deg * D, s = Math.abs(Math.sin(t)) < 1e-6 ? 0 : Math.sign(Math.sin(t));
    if (s === 0 && b === 'own') return [0, y, cz + Math.cos(t) * d, 30, 32, .5]; return [Math.sin(t) * hw, y, cz + Math.cos(t) * d, boneBy(a, s), boneBy(b, s), w]; }));
  const out = [];
  for (let k = 0; k + 1 < columns.length; k++) { const v = [];
    for (let r = 0; r + 1 < rows.length; r++) quad(v, grid[r][k], grid[r][k + 1], grid[r + 1][k + 1], grid[r + 1][k]);
    const P = part(28, Array.isArray(color) ? color[k % color.length] : color, core, v); out.push({ ...P, blend: true, shade: P.vertices.map((q) => rowShade(rows, shade, q[1])) }); }
  return out;
}
const rowShade = (rows, shade, y) => { if (!shade) return 1; for (let r = 0; r + 1 < rows.length; r++) if (y >= rows[r + 1][0] - 1e-9) { const t = (rows[r][0] - y) / (rows[r][0] - rows[r + 1][0]); return shade[r] + (shade[r + 1] - shade[r]) * Math.max(0, Math.min(1, t)); } return shade.at(-1); }; // a vertex's shade by its row (after orient's swaps)
{ const K = BOSS_KIT.hoopward, C = K.colors, list = [], S = K.skirt;
  list.push(...drape(S.columns, S.rows, C.mail, [0, .97, 0], S.shade));
  const last = S.rows.at(-1), hemRows = [last, [last[0] - S.hem, last[1] * 1.01, last[2] * 1.01, last[3], last[4], last[5], Math.min(1, last[6] + .1)]];
  for (const p of drape(S.columns, hemRows, C.hem, [0, .9, 0], null)) list.push(p);
  list.push(band(28, C.belt, K.belt), band(24, C.torque, K.torque, K.ringGlow));
  { const M = K.medal, [x, y, z] = M.c, v = []; for (let i = 0; i < M.sides; i++) { const a0 = i * Math.PI * 2 / M.sides, a1 = (i + 1) * Math.PI * 2 / M.sides; v.push([x, y, z + M.stand], [x + Math.sin(a0) * M.r, y + Math.cos(a0) * M.r, z], [x + Math.sin(a1) * M.r, y + Math.cos(a1) * M.r, z]); }
    list.push(part(24, C.medal, [x, y, z - .1], v, K.ringGlow, 'chest')); }
  { const [x0, x1, r0, r1] = K.hoop, [ay, az] = K.axis, n = K.hoopSides, ring = (x, r) => Array.from({ length: n }, (_, i) => { const a = (i + .5) * Math.PI * 2 / n; return [x, ay + Math.cos(a) * r, az + Math.sin(a) * r]; }), lo = ring(x0, r0), hi = ring(x1, r1), v = [];
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; quad(v, lo[i], lo[j], hi[j], hi[i]); } list.push(part(12, C.hoop, [(x0 + x1) / 2, ay, az], v, K.ringGlow)); }
  list.push(circlet(N.head, C.circlet, K.circlet, 1, 'helm'));
  { const E = K.eye, Q = K.circlet, z = Q.cz + Q.front + .006, v = [[-E.w, E.y, z], [0, E.y + E.h, z + .002], [E.w, E.y, z], [-E.w, E.y, z], [E.w, E.y, z], [0, E.y - E.h, z + .002]]; list.push(part(N.head, C.eye, [0, E.y, Q.cz], v, K.eyeGlow, 'helm')); }
  kits[bossKitName('hoopward')] = list; }
// The Hoopward harness under the Ascetic's Headdress (body-types.ts: its toned body wins, the Headdress's gold mask kept): the skirt
// and its hem, and the Headdress's own mask (its shell, eyes, mouth, mark and rays; not its band) in the circlet's place, within budget
{ const L = kits[bossKitName('hoopward')], mask = CLOSE_VIEW_ASCETIC_KIT.slice(0, CLOSE_VIEW_ASCETIC_MASK_PARTS).filter((p, i) => i !== BOSS_KIT_ASCETIC_BAND);
  kits.bossHoopwardAscetic = [...L.filter((p) => p.blend), ...mask.map((p) => ({ node: p.node, color: p.color, glow: p.glow, group: 'mask', vertices: p.vertices.map((v) => v.slice()) }))]; }
// Frozen as relic-armor-kits.ts freezes its own ({ list, colors, glows, shade, triangles }); each kit and its bare-headed variant.
function freeze(list) {
  const parts = list.map((p) => Object.freeze({ node: p.node, color: p.color, glow: p.glow, ...(p.blend ? { blend: true } : {}), vertices: Object.freeze(p.vertices.map((v) => Object.freeze(v.slice()))) }));
  const shade = []; for (const p of list) for (let i = 0; i < p.vertices.length; i++) shade.push(p.shade ? p.shade[i] : 1);
  return Object.freeze({ list: Object.freeze(parts), colors: Object.freeze(list.map((p) => p.color)), glows: Object.freeze(list.map((p) => p.glow)), shade: Float32Array.from(shade), triangles: parts.reduce((n, q) => n + q.vertices.length / 3, 0) });
}
const out = {};
for (const id of BOSS_SKIN_IDS) { const L = kits[bossKitName(id)]; out[bossKitName(id)] = freeze(L); out[bossKitName(id, true)] = freeze(L.filter((p) => p.group !== 'helm')); }
out.bossHoopwardAscetic = freeze(kits.bossHoopwardAscetic);
export const BOSS_KITS = Object.freeze(out);
export const BOSS_HOODED_KITS = Object.freeze([bossKitName('foldknight')]); // her braid tucked under the Foldknight's helm (close-view-hero.ts HERO_HOODED_KITS)
