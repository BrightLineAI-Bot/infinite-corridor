// Two head pieces (Tim, 2026-12-27: "form-fitting... change the shape of the head rather than being like some weird thing... some of
// them can be antlers... a broccoli head type thing"): Wardrobe Head skins (cosmetics.ts COSMETIC_CRAFTED, type 'head'), worn as the
// crystal mask is (suit-looks.ts frameHeadLook: over any armour skin, in place of a helm; in the power suit in the helmet's place).
//   antlerCrest  the Briar Stag's: a fitted skull cap of bark, two branching antlers growing from the temples (curved, not large),
//                moss and a faint green light at their tips. Themed on an OLDER monster, so gated (cosmetic-gate.ts 'far1000').
//   bloomhead    original: the top and back of the head become a branching, glowing growth of the Lumen Wilds (cyan, pink), clusters
//                of small lit bulbs at its tips with a soft pulse; the face stays clear. Ungated.
// Close View: parts on the Head bone (node 3) in the hero's bind space, as crystal-mask-model.ts lays its own (the head spans x ±.152,
// y 1.944 chin to 2.325 crown, z -.18 back to .232 nose; her hair rises above the crown), within the head's room
// (close-view-player-forms.ts HEAD_OVERLAY_TRIANGLES, 77). Standard View: drawHeadPiecePx, a few shapes over her head's rect.
// Data only and pure drawing: no imports (the hero modules read it), nothing allocated per frame.
const f = Object.freeze;
export const HEAD_PIECES = f({
  antlerCrest: f({
    colors: f({ bark: 0x5a4028, barkDark: 0x3c2a1a, ridge: 0x7a5a38, antler: 0xcbb896, antlerDark: 0x9c8a6a, moss: 0x7fd65a }), mossGlow: 1.55,
    // the cap: rings [y, rx, rz, cz] from the brow up (eight sides, the first at the front), its apex; the back and sides drawn down to
    // `nape` [y, rx, rz, cz] between the columns `flap` (their indices round the ring: 2 her left, 4 behind, 6 her right)
    cap: f({ rings: f([f([2.215, .17, .268, -.01]), f([2.34, .158, .245, -.045])]), apex: f([0, 2.415, -.05]), nape: f([2.0, .16, .25, -.055]), flap: f([2, 3, 4, 5, 6]) }),
    // each antler (mirrored): the beam's points [x, y, z] from the temple, their radii; its tines: [from point index, tip dx, dy, dz, radius]
    beam: f([f([.138, 2.29, .04]), f([.19, 2.39, .0]), f([.225, 2.5, -.07]), f([.218, 2.6, -.16])]), radius: f([.024, .018, .012, 0]),
    tines: f([f([1, .02, .1, .085, .012]), f([2, .085, .08, .03, .01])]), mossFrom: .62 }),
  bloomhead: f({
    colors: f({ base: 0x239aa6, baseDeep: 0x3d3f8c, flesh: 0x2fc3c8, branch: 0x52e0d4, tip: 0xff6fc4, bulb: 0xc8fbff, bulbPink: 0xff8fd6 }), glow: f({ branch: 1.25, tip: 1.5, bulb: 1.8 }),
    // the growth's cap: rings [y, rx, rz, cz] (it swells as it rises, then rounds over), its crown; down the back and sides to `nape`
    cap: f({ rings: f([f([2.215, .176, .272, -.01]), f([2.37, .205, .27, -.06])]), apex: f([0, 2.5, -.08]), nape: f([2.0, .165, .25, -.055]), flap: f([2, 3, 4, 5, 6]) }),
    // the branches: [base x, y, z, tip dx, dy, dz, radius], each ending in a lit bulb (`bulb`: half size)
    branches: f([f([.06, 2.44, -.03, .06, .14, .03, .03]), f([-.08, 2.43, -.07, -.09, .12, -.03, .03]), f([.15, 2.35, -.12, .12, .09, -.07, .026]), f([-.14, 2.32, -.16, -.11, .08, -.1, .026]), f([.0, 2.38, -.22, .01, .09, -.13, .028])]),
    lumps: f([.012, -.018, .022, -.01, .026, -.02, .016, .03]), // the growth's rings pushed out and in round each column, so it is no smooth cap
    bulb: .052, cluster: f([f([.12, 2.4, .1, .03]), f([-.11, 2.42, .08, .028])]), // small bulbs on the cap's front edge: [x, y, z, half size]
    pulse: f({ hz: .45, depth: .35 }) }), // the bulbs' soft pulse: cycles a second, how far the light dips (reduced motion: steady)
});
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
function tri(list, a, b, c, core) { const n = cross(sub(b, a), sub(c, a)), m = [(a[0] + b[0] + c[0]) / 3 - core[0], (a[1] + b[1] + c[1]) / 3 - core[1], (a[2] + b[2] + c[2]) / 3 - core[2]]; if (dot(n, m) < 0) list.push(a, c, b); else list.push(a, b, c); }
const part = (color, glow, vertices) => ({ node: 3, color, glow, vertices });
// the cap: two rings, the apex, the back and sides drawn down; two parts (its facets in two tones, as bark or growth)
function cap(C, colA, colB, glowA = 1, glowB = 1, lumps = null) {
  const ring = ([y, rx, rz, cz], k = 0) => Array.from({ length: 8 }, (_, i) => { const a = i * Math.PI / 4, u = 1 + (lumps ? lumps[(i + k) % 8] * 4 : 0); return [Math.sin(a) * rx * u, y, cz + Math.cos(a) * rz * u]; });
  const R0 = ring(C.rings[0]), R1 = ring(C.rings[1], 3), N = ring(C.nape, 5), core = [0, 2.2, -.02], A = [], B = [];
  for (let i = 0; i < 8; i++) { const j = (i + 1) % 8, L = i & 1 ? A : B; tri(L, R0[i], R0[j], R1[j], core); tri(L, R0[i], R1[j], R1[i], core); tri(i & 1 ? B : A, R1[i], R1[j], C.apex, core); }
  for (let k = 0; k + 1 < C.flap.length; k++) { const i = C.flap[k], j = C.flap[k + 1], L = k & 1 ? A : B; tri(L, N[i], N[j], R0[j], core); tri(L, N[i], R0[j], R0[i], core); }
  return [part(colA, glowA, A), part(colB, glowB, B)];
}
// a tapered three-sided tube along points with radii (a radius of 0 closes to a point), into `list`
function tube(list, pts, radii) {
  const rings = pts.map((p, i) => { const d = norm(sub(pts[Math.min(i + 1, pts.length - 1)], pts[Math.max(i - 1, 0)])), u = norm(cross(d, Math.abs(d[1]) < .9 ? [0, 1, 0] : [1, 0, 0])), w = cross(d, u);
    return radii[i] > 0 ? [0, 1, 2].map((k) => { const a = k * Math.PI * 2 / 3; return [p[0] + (u[0] * Math.cos(a) + w[0] * Math.sin(a)) * radii[i], p[1] + (u[1] * Math.cos(a) + w[1] * Math.sin(a)) * radii[i], p[2] + (u[2] * Math.cos(a) + w[2] * Math.sin(a)) * radii[i]]; }) : null; });
  for (let i = 0; i + 1 < pts.length; i++) { const a = rings[i], b = rings[i + 1], core = [(pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2, (pts[i][2] + pts[i + 1][2]) / 2];
    for (let k = 0; k < 3; k++) { const j = (k + 1) % 3; if (b) { tri(list, a[k], a[j], b[j], core); tri(list, a[k], b[j], b[k], core); } else tri(list, a[k], a[j], pts[i + 1], core); } }
  return list;
}
// a small four-faced bulb at p (half size r)
function bulb(list, p, r) { const t = [p[0], p[1] + r * 1.3, p[2]], q = [[p[0] - r, p[1] - r * .5, p[2] - r * .6], [p[0] + r, p[1] - r * .5, p[2] - r * .6], [p[0], p[1] - r * .5, p[2] + r]], c = [p[0], p[1], p[2]];
  tri(list, q[0], q[1], t, c); tri(list, q[1], q[2], t, c); tri(list, q[2], q[0], t, c); tri(list, q[0], q[2], q[1], c); return list; }

// ---- the Antler Crest
const antler = (() => { const K = HEAD_PIECES.antlerCrest, C = K.colors, out = cap(K.cap, C.bark, C.barkDark), bone = [], boneDark = [], moss = [];
  for (const s of [1, -1]) { const P = K.beam.map(([x, y, z]) => [x * s, y, z]), n = P.length, cut = Math.max(1, Math.floor((n - 1) * K.mossFrom));
    tube(s > 0 ? bone : boneDark, P.slice(0, cut + 1), K.radius.slice(0, cut + 1)); tube(moss, P.slice(cut), K.radius.slice(cut)); // the beam, its tip mossed
    for (const [from, dx, dy, dz, r] of K.tines) { const a = P[from], tip = [a[0] + dx * s, a[1] + dy, a[2] + dz]; tube(moss, [a, tip], [r, 0]); } }
  out.push(part(C.antler, 1.05, bone), part(C.antlerDark, 1.05, boneDark), part(C.moss, K.mossGlow, moss));
  return f(out.map((p) => f({ ...p, vertices: f(p.vertices.map((v) => f(v))) }))); })();
// ---- the Bloomhead
const bloom = (() => { const K = HEAD_PIECES.bloomhead, C = K.colors, out = cap(K.cap, C.base, C.baseDeep, 1.1, 1.05, K.lumps), br = [], tips = [], bulbs = [], pink = [];
  K.branches.forEach(([x, y, z, dx, dy, dz, r], i) => { const a = [x, y, z], tip = [x + dx, y + dy, z + dz]; tube(br, [a, tip], [r, 0]); bulb(i & 1 ? pink : bulbs, [tip[0], tip[1] - K.bulb * .4, tip[2]], K.bulb * (i % 3 === 2 ? .8 : 1)); });
  for (const [x, y, z, r] of K.cluster) bulb(tips, [x, y, z], r);
  out.push(part(C.branch, K.glow.branch, br), part(C.bulb, K.glow.bulb, bulbs), part(C.bulbPink, K.glow.bulb, pink), part(C.tip, K.glow.tip, tips));
  return f(out.map((p) => f({ ...p, vertices: f(p.vertices.map((v) => f(v))) }))); })();
export const CLOSE_VIEW_ANTLER_HEAD = antler;
export const CLOSE_VIEW_BLOOM_HEAD = bloom;
export const HEAD_PIECE_KITS = f({ antlerCrest: antler, bloomhead: bloom });
// The bulbs' light this moment (close-view.ts passes it as the head's glow; close-view-models.ts lifts the lit parts by it): 0..1.
export function headPiecePulse(kind, nowMs, reduced = false) { if (kind !== 'bloomhead') return 0; if (reduced) return .5; const P = HEAD_PIECES.bloomhead.pulse; return .5 + .5 * Math.sin(nowMs / 1000 * Math.PI * 2 * P.hz) * P.depth / .35; }

// ---------------------------------------------------------------- Standard View
// drawHeadPiecePx(ctx, cx, cy, rx, ry, facing, kind, look): over her head's rect (centre, half sizes in pixels). Fills only.
export const HEAD_PIECES_STD = f({
  antlerCrest: f({ bark: '#5a4028', barkDark: '#3c2a1a', antler: '#d8c8a4', antlerDark: '#9c8a6a', moss: '#8fe36a' }),
  bloomhead: f({ base: '#1f8794', deep: '#14566a', branch: '#4fd8d0', bulb: '#e6fdff', pink: '#ff8fd2' }),
});
export function drawHeadPiecePx(ctx, cx, cy, rx, ry, facing, kind) {
  const back = facing === 'up', R = (c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(Math.round(cx + x * rx), Math.round(cy + y * ry), Math.max(1, Math.round(w * rx)), Math.max(1, Math.round(h * ry))); };
  if (kind === 'antlerCrest') { const S = HEAD_PIECES_STD.antlerCrest;
    R(S.barkDark, -1.08, -1.12, 2.16, back ? 2.0 : .78); R(S.bark, -1.0, -1.1, 2.0, back ? 1.9 : .66); R(S.barkDark, -.5, -1.1, .14, back ? 1.8 : .6); R(S.barkDark, .3, -1.05, .14, back ? 1.7 : .55); // the bark cap
    for (const s of [-1, 1]) { const x0 = s < 0 ? -1.0 : .82; R(S.antler, x0, -1.62, .18, .6); R(s < 0 ? S.antlerDark : S.antler, s < 0 ? -1.35 : 1.0, -1.66, .36, .15); R(S.antler, s < 0 ? -1.35 : 1.17, -2.2, .16, .6); R(S.antler, s < 0 ? -.86 : .72, -1.98, .14, .38); // the beam and a tine
      R(S.moss, s < 0 ? -1.35 : 1.17, -2.32, .16, .14); R(S.moss, s < 0 ? -.86 : .72, -2.08, .14, .12); } // moss at the tips
    return; }
  if (kind === 'bloomhead') { const S = HEAD_PIECES_STD.bloomhead;
    R(S.deep, -1.15, -1.25, 2.3, back ? 2.1 : .9); R(S.base, -1.08, -1.32, 2.16, back ? 1.9 : .74); R(S.deep, -.7, -1.0, .2, .4); R(S.deep, .4, -1.05, .2, .35); // the growth over the crown and back
    for (const [x, y, h, c] of [[-.75, -1.95, .62, S.pink], [-.15, -2.2, .9, S.bulb], [.5, -1.9, .58, S.pink], [1.05, -1.6, .3, S.bulb], [-1.25, -1.55, .3, S.bulb]]) { R(S.branch, x + .04, y + .2, .14, h); R(c, x - .02, y, .26, .24); } // branches, each tipped with a lit bulb
    return; }
}
