// The crystal mask's head in Close View (suit-looks.ts holds the rules; cosmetics.ts 'crystal-mask:head' is the skin): data only,
// no imports, so the hero modules can read it without a cycle. Its parts ride the Head bone (node 3) in the hero's bind space (+Y up,
// +Z forward; the head spans x ±.152, y 1.944 at the chin to 2.325 at the crown, z -.18 at the back to .232 at the nose), as the
// Skull Clamp's head does (skull-clamp-model.ts): close-view-hero.ts samples them as the head overlay (sampleSkinnedOverlay into
// frame.headPositionsNormals), re-fitted once for her smaller head (sculptOverlays), and close-view.ts writes them after the kit in
// the head's own room (close-view-player-forms.ts HEAD_OVERLAY_TRIANGLES).
//
// THE LOOK (original: Tim, 2026-12-24, "your head will just be replaced with a crystal... a mask structure"): the head is gone and
// a faceted crystal stands in its place, enclosing it whole. A six-sided crystal body, widest at the cheekbones, cut to a point at
// the chin and stepped in at the crown, its facets alternating pale and deep prism blue with a lilac cast; five shards grow out of
// the crown (one tall at the centre, two leaning out at the temples, two short behind); and inside the front facets two narrow
// cuts of light where the eyes would be. Every face is wound outward from its part's `core`.
const f = Object.freeze;
export const CRYSTAL_MASK_LOOK = f({
  colors: f({ pale: 0xcdeaf8, deep: 0x5f93c4, shard: 0xe6d9f7, shardDeep: 0x8fa9e6, eye: 0xf4fbff }),
  glow: f({ pale: 1.18, deep: 1.12, shard: 1.3, eye: 1.7 /* the brightest thing on the head */ }),
  // the body: rings [y, rx, rz, cz] from the chin up, `sides` round, its chin and crown points; `jitter`: each corner pushed in or out
  // a little by its index (fixed), so the facets are uneven, as grown crystal is
  body: f({ sides: 6, turn: Math.PI / 6, rings: f([f([2.0, .175, .205, .045]), f([2.165, .205, .255, .035]), f([2.3, .175, .215, .0])]), chin: f([0, 1.9, .09]), crown: f([0, 2.39, -.02]), jitter: .07 }),
  // shards: [base x, base y, base z, lean x, height, lean z, radius]
  shards: f([f([0, 2.33, -.01, 0, .2, -.02, .05]), f([.1, 2.3, 0, .08, .13, -.01, .038]), f([-.1, 2.3, 0, -.08, .13, -.01, .038]), f([.06, 2.3, -.12, .03, .09, -.06, .03]), f([-.06, 2.3, -.12, -.03, .09, -.06, .03])]),
  eyes: f({ y: 2.19, x: .062, w: .05, h: .014, z: .262 }),
});
const L = CRYSTAL_MASK_LOOK;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function tri(list, a, b, c, core) { const n = cross(sub(b, a), sub(c, a)), m = [(a[0] + b[0] + c[0]) / 3 - core[0], (a[1] + b[1] + c[1]) / 3 - core[1], (a[2] + b[2] + c[2]) / 3 - core[2]]; if (dot(n, m) < 0) list.push(a, c, b); else list.push(a, b, c); }
const parts = [];
const add = (color, glow, vertices, role) => parts.push(f({ node: 3, color, glow, role, vertices: f(vertices.map((v) => f(v))) }));
{
  const C = L.colors, G = L.glow, B = L.body, core = [0, 2.16, .03];
  const ring = (r, i) => Array.from({ length: B.sides }, (_, k) => { const a = k * Math.PI * 2 / B.sides + B.turn, j = 1 + B.jitter * (((k * 3 + i * 2) % 5) - 2) / 2; return [Math.sin(a) * r[1] * j, r[0], r[3] + Math.cos(a) * r[2] * j]; });
  const R = B.rings.map(ring), pale = [], deep = [];
  for (let k = 0; k < B.sides; k++) { const j = (k + 1) % B.sides;
    tri(k % 2 ? deep : pale, B.chin, R[0][k], R[0][j], core); // the chin's point
    for (let r = 0; r < R.length - 1; r++) { const list = (k + r) % 2 ? pale : deep; tri(list, R[r][k], R[r][j], R[r + 1][j], core); tri(list === pale ? deep : pale, R[r][k], R[r + 1][j], R[r + 1][k], core); } // each band's quad cut in two shades, so the edges catch
    tri(k % 2 ? pale : deep, R.at(-1)[k], R.at(-1)[j], B.crown, core); } // the stepped crown
  add(C.pale, G.pale, pale, 'body'); add(C.deep, G.deep, deep, 'body');
  // the crown's shards: a three-sided point each, its foot sunk into the crown
  const lit = [], dark = [];
  for (const [x, y, z, lx, h, lz, r] of L.shards) { const base = [0, 1, 2].map((k) => { const a = k * Math.PI * 2 / 3 + .4; return [x + Math.sin(a) * r, y - .03, z + Math.cos(a) * r]; }), tip = [x + lx, y + h, z + lz];
    for (let k = 0; k < 3; k++) tri(k ? dark : lit, base[k], base[(k + 1) % 3], tip, [x, y - .05, z]); }
  add(C.shard, G.shard, lit, 'shard'); add(C.shardDeep, G.shard * .9, dark, 'shard');
  // the eyes: two narrow cuts of light proud of the front facets (the last part)
  const E = L.eyes, eyes = [];
  for (const side of [-1, 1]) { const x = side * E.x, a = [x - E.w / 2, E.y + E.h * (side < 0 ? .4 : -.4), E.z - .01], b = [x + E.w / 2, E.y + E.h * (side < 0 ? -.4 : .4), E.z - .01], c = [x + E.w / 2 * .2 * side, E.y + E.h, E.z], d = [x - E.w / 2 * .2 * side, E.y - E.h, E.z];
    tri(eyes, a, c, b, core); tri(eyes, a, b, d, core); }
  add(C.eye, G.eye, eyes, 'eyes');
}
export const CLOSE_VIEW_CRYSTAL_MASK_HEAD = f(parts);
export const CRYSTAL_MASK_TRIANGLES = parts.reduce((n, p) => n + p.vertices.length / 3, 0);
