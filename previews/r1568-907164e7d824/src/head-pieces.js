// Two head pieces (Tim, 2026-12-27: "form-fitting... change the shape of the head rather than being like some weird thing... some of
// them can be antlers... a broccoli head type thing"): Wardrobe Head skins (cosmetics.ts COSMETIC_HEAD_PIECES, type 'head'), worn as the
// crystal mask is (suit-looks.ts frameHeadLook: over any armour skin, in place of a helm; in the power suit in the helmet's place).
// Second pass (Tim, 2026-12-27: "it needs to actually change... the character's head needs to be a grotesque thing that doesn't
// have eyes... alien and grotesque and organic"; "the antler crown should turn your head into a deer skull... like a hood... the
// face portion a deer skull, the antlers coming up from the top"): both now REPLACE the head, as the crystal mask does: each is a
// closed shell round the whole head (face, crown, back and her hair; crystal-mask-model.js?v=r1568-907164e7d824's rule), so nothing of her face shows.
//   antlerCrest  the Briar Stag's: a hood of dark hide drawn over the head and down the nape, its opening filled by a deer's skull
//                for a face (a long muzzle, a brow ridge, dark sockets with a faint green light deep in them), two antlers rising
//                through the hood, each forking at its tip into a mossed, faintly lit pair of tines. Gated (cosmetic-gate.ts 'far1000').
//   bloomhead    original: a growth of the Lumen Wilds out of the neck, in place of the head (third pass, Tim 2026-12-27: "more
//                alien and more weird... flowing growing fungus that's sprouting out of your neck and reaching towards the heavens"):
//                a dark root out of the collar swelling into an eyeless lumped body (a pale blank face split by one lit fissure),
//                its crown splitting into three fingers that waver up well past the head, each ending in a lit bud (pale cyan,
//                pink, violet) with a soft pulse, and bracket-fungus shelves in tiers up its back. Ungated.
// Close View: parts on the Head bone (node 3) in the hero's bind space, as crystal-mask-model.ts lays its own. The head as it is
// drawn (measured from the rendered mesh, both bodies, in this space): x ±.153, y up to 2.33, z from +.155 (the face) back to -.222
// (hers) or -.277 (his hair's knot at y 2.2-2.25); the shells clear that (the Bloomhead's fingers rise to y 3.23). Within the head's room (close-view-player-forms.ts
// HEAD_OVERLAY_TRIANGLES, 77). Standard View: drawHeadPiecePx, rects over (and covering) her head's rect.
// Data only and pure drawing: no imports (the hero modules read it), nothing allocated per frame.
const f = Object.freeze;
export const HEAD_PIECES = f({
  antlerCrest: f({
    colors: f({ hide: 0x4a3423, hideDark: 0x2e2015, bone: 0xe4d9bf, boneShade: 0xb3a586, socket: 0x24521b, antler: 0xcdbb95, antlerDark: 0x9a8665, moss: 0x7ccf55 }),
    glow: f({ socket: 1.3, moss: 1.3, bone: 1.06 }),
    // the hood: six-sided rings [y, rx, front, back, cz] from the nape up (corner 0 at the front); the two front faces of the lower
    // two bands left open for the skull; its top closed by a fan from the front corner (the crown rides a little higher behind)
    hood: f({ rings: f([f([1.95, .172, .14, .205, -.035]), f([2.22, .195, .2, .3, -.045]), f([2.37, .158, .245, .255, -.065])]), crownRise: f([0, .01, .045, .06, .045, .01]) }),
    // the skull, one side (x >= 0, mirrored; x 0 on the centre line). The hood's opening corners close round it.
    skull: f({ fore: f([0, 2.245, .2]), brow: f([.108, 2.235, .168]), eyeIn: f([.05, 2.17, .2]), eyeOut: f([.148, 2.15, .118]), eyeLow: f([.088, 2.098, .178]),
      muzzle: f([.058, 2.035, .262]), tip: f([0, 1.975, .345]), tipSide: f([.036, 1.968, .322]), cheek: f([.132, 2.03, .1]) }),
    // each antler (mirrored): the beam's base and bend [x, y, z] and radii (the base sunk in the hood's crown), its tip curving up and
    // back; the brow tine (a broad blade seen from both sides) from `at` of the way up the beam, its tip [x, y, z], its width
    beam: f({ base: f([.08, 2.35, -.03]), mid: f([.215, 2.5, -.07]), r: f([.03, .021]), main: f([.31, 2.66, -.17]), at: .9, brow: f([.185, 2.7, .0]), browW: .028 }) }), // the beam out and back; the tine (a broad blade, both faces) up from near the bend, so the antler forks in a Y seen from the front
  bloomhead: f({
    colors: f({ crown: 0x5fe3dc, flesh: 0x23a3b4, fold: 0x3c3a8a, root: 0x2a2766, face: 0x7fd3d2, fissure: 0xff7ccf, shelf: 0x9a7cff, bulb: 0xd2fcff, bulbPink: 0xff8fd6, bulbViolet: 0xb592ff }),
    glow: f({ crown: 1.22, flesh: 1.08, fold: 1.0, root: 1.0, face: 1.05, fissure: 1.7, shelf: 1.2, bulb: 1.8 }),
    // the growth's body: six-sided rings [y, rx, front, back, cz] from the neck up (corner 0 at the front, on the face's ridge), each
    // corner pushed out or in by `lumps` and raised by `rise`, so no band runs level; the lowest band the dark root out of the neck
    rings: f([f([1.9, .125, .16, .17, -.03]), f([2.1, .205, .27, .31, -.05]), f([2.34, .19, .25, .33, -.08])]),
    lumps: f([f([0, .08, -.05, .12, -.04, .1]), f([.03, .2, -.06, .18, -.02, .22]), f([0, .26, .04, .3, -.04, .3])]),
    rise: f([f([0, .01, -.01, .02, 0, .015]), f([0, .03, -.02, .04, -.01, .035]), f([.02, -.03, .05, -.02, .06, -.04])]),
    face: f([5, 0, 1]), // the corners whose band faces (rings 1-2) make the blank face, either side of its ridge
    fissure: f({ top: 2.3, bottom: 1.97, w: .016, out: .012 }), // one lit split up the face's ridge, from jaw to brow, where eyes and a mouth would be
    // the fingers: the top of the growth splits three ways round `split` (a point over the crown), each finger rising from a pair of
    // the top ring's corners and the split: `pair` (those corners), its rings' centres [x, y, z] and sizes (a share of its base's),
    // then its tip, a lit bud (colour 0 pale, 1 pink, 2 violet); between the fingers, folds down to the split
    split: f([0, 2.47, -.1]),
    fingers: f([f({ pair: f([3, 4]), path: f([f([-.06, 2.76, -.22]), f([.05, 3.06, -.16])]), s: f([.3, .44]), tip: f([.01, 3.22, -.21]), color: 0 }),
      f({ pair: f([1, 2]), path: f([f([.19, 2.64, -.08]), f([.3, 2.88, -.06])]), s: f([.28, .4]), tip: f([.26, 3.02, -.12]), color: 1 }),
      f({ pair: f([5, 0]), path: f([f([-.2, 2.68, -.01])]), s: f([.38]), tip: f([-.22, 2.85, -.08]), color: 2 })]),
    // bracket fungi in tiers up the growth's back (the side the camera mostly sees): [x, y, z, facing (radians round, 0 the front), reach, droop, spread (radians either side)]
    shelves: f([f([.05, 2.2, -.42, 2.95, .19, .03, 1.1]), f([-.09, 2.36, -.45, 3.55, .17, .03, 1.05]), f([.13, 2.5, -.34, 2.6, .15, .025, 1.0])]),
    pulse: f({ hz: .45, depth: .35 }) }), // the bulbs' soft pulse: cycles a second, how far the light dips (reduced motion: steady)
});
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function tri(list, a, b, c, core) { const n = cross(sub(b, a), sub(c, a)), m = [(a[0] + b[0] + c[0]) / 3 - core[0], (a[1] + b[1] + c[1]) / 3 - core[1], (a[2] + b[2] + c[2]) / 3 - core[2]]; if (dot(n, m) < 0) list.push(a, c, b); else list.push(a, b, c); }
const part = (color, glow, vertices) => ({ node: 3, color, glow, vertices });
// A skull ring: `sides` corners round [y, rx, front, back, cz] (corner 0 at the front, +x her left), each pushed out by push[i].
export function skullRing([y, rx, front, back, cz], sides, push = null, rise = null, turn = 0) { // `turn`: the corners turned this far round (radians)
  return Array.from({ length: sides }, (_, i) => { const a = i * Math.PI * 2 / sides + turn, s = Math.sin(a), c = Math.cos(a), u = 1 + (push ? push[i % push.length] : 0);
    return [s * rx * u, y + (rise ? rise[i % rise.length] : 0), cz + c * (c >= 0 ? front : back) * u]; });
}
const ringOf = (p, d, r) => { const u = [d[2], 0, -d[0]], l = Math.hypot(...u) || 1, w = cross(d, [u[0] / l, 0, u[2] / l]); // three corners round p across direction d
  return [0, 1, 2].map((k) => { const a = k * Math.PI * 2 / 3, cu = Math.cos(a) * r, su = Math.sin(a) * r; return [p[0] + u[0] / l * cu + w[0] * su, p[1] + w[1] * su, p[2] + u[2] / l * cu + w[2] * su]; }); };
const freezeParts = (out) => f(out.filter((p) => p.vertices.length).map((p) => f({ ...p, vertices: f(p.vertices.map((v) => f(v))) })));

// ---- the Antler Crest: hood, skull, antlers
const antler = (() => { const K = HEAD_PIECES.antlerCrest, C = K.colors, G = K.glow, H = K.hood, core = [0, 2.17, -.03];
  const R = H.rings.map((r, k) => skullRing(r, 6, null, k === 2 ? H.crownRise : null)), hide = [], hideDark = [], bone = [], shade = [], socket = [], horn = [], hornDark = [], moss = [];
  for (let r = 0; r < 2; r++) for (let i = 1; i < 5; i++) { const j = i + 1, L = (i + r) & 1 ? hide : hideDark; tri(L, R[r][i], R[r][j], R[r + 1][j], core); tri(L, R[r][i], R[r + 1][j], R[r + 1][i], core); } // round the back
  for (let i = 1; i < 5; i++) tri(i & 1 ? hideDark : hide, R[2][0], R[2][i], R[2][i + 1], core); // the crown, fanned from the front corner
  const S = K.skull, T = R[2][0], m = (p, s) => [p[0] * s, p[1], p[2]], Fc = S.fore, Tip = S.tip, sk = [0, 2.13, .08];
  for (const s of [1, -1]) { const Ts = R[2][s > 0 ? 1 : 5], H1 = R[1][s > 0 ? 1 : 5], H0 = R[0][s > 0 ? 1 : 5], Fs = m(S.brow, s), Ei = m(S.eyeIn, s), Eo = m(S.eyeOut, s), Eb = m(S.eyeLow, s), Mu = m(S.muzzle, s), Tp = m(S.tipSide, s), Ck = m(S.cheek, s);
    tri(hide, T, Ts, Fs, sk); tri(hideDark, T, Fs, Fc, sk); tri(shade, Ts, H1, Fs, sk); tri(shade, Fs, H1, Eo, sk); // the brow up into the hood
    tri(bone, Fc, Fs, Ei, sk); tri(bone, Fs, Eo, Ei, sk); tri(socket, Ei, Eo, Eb, sk); // the brow ridge over the socket
    tri(bone, Fc, Ei, Eb, sk); tri(bone, Fc, Eb, Mu, sk); tri(bone, Fc, Mu, Tip, sk); tri(shade, Mu, Tp, Tip, sk); // the long bridge to the muzzle's tip
    tri(shade, Eb, Eo, Ck, sk); tri(bone, Eb, Ck, Mu, sk); tri(shade, Eo, H1, Ck, sk); tri(shade, Ck, H1, H0, sk); tri(shade, Mu, Ck, Tp, sk); tri(shade, Ck, H0, Tp, sk); } // the cheek, back to the hood
  const B = K.beam;
  for (const s of [1, -1]) { const p = (q) => [q[0] * s, q[1], q[2]], b0 = p(B.base), b1 = p(B.mid), A = ringOf(b0, sub(b1, b0), B.r[0]), M = ringOf(b1, sub(p(B.main), b1), B.r[1]), c = [(b0[0] + b1[0]) / 2, (b0[1] + b1[1]) / 2, (b0[2] + b1[2]) / 2];
    for (let k = 0; k < 3; k++) { const j = (k + 1) % 3, L = s > 0 ? horn : hornDark; tri(L, A[k], A[j], M[j], c); tri(L, A[k], M[j], M[k], c); } // the beam
    const T2 = p(B.main); for (let k = 0; k < 3; k++) tri(k === 1 ? moss : s > 0 ? horn : hornDark, M[k], M[(k + 1) % 3], T2, b1); // the main tine, moss on its inner face
    const q = [b0[0] + (b1[0] - b0[0]) * B.at, b0[1] + (b1[1] - b0[1]) * B.at, b0[2] + (b1[2] - b0[2]) * B.at], t1 = p(B.brow), a = [q[0] - B.browW * s, q[1] - B.browW * .3, q[2] + B.browW * .3], b = [q[0] + B.browW * s, q[1] + B.browW * .3, q[2] - B.browW * .3];
    (s > 0 ? horn : hornDark).push(a, b, t1, a, t1, b); } // the tine: one blade, both faces
  return freezeParts([part(C.hide, 1, hide), part(C.hideDark, 1, hideDark), part(C.bone, G.bone, bone), part(C.boneShade, 1, shade), part(C.socket, G.socket, socket), part(C.antler, 1.05, horn), part(C.antlerDark, 1.05, hornDark), part(C.moss, G.moss, moss)]); })();
// ---- the Bloomhead: a growth out of the neck for a head, drawn up into reaching stalks with shelf tiers and lit buds
function stalk(lists, tipList, rings, tip) { // a three-sided stalk through `rings` (each three corners; segment r in lists[r]) to a tip in tipList
  for (let r = 0; r + 1 < rings.length; r++) { const A = rings[r], B = rings[r + 1], L = lists[Math.min(r, lists.length - 1)], c = [0, 1, 2].reduce((q, k) => [q[0] + (A[k][0] + B[k][0]) / 6, q[1] + (A[k][1] + B[k][1]) / 6 - .02, q[2] + (A[k][2] + B[k][2]) / 6], [0, 0, 0]);
    for (let k = 0; k < 3; k++) { const j = (k + 1) % 3; tri(L, A[k], A[j], B[j], c); tri(L, A[k], B[j], B[k], c); } }
  const E = rings[rings.length - 1], c = [(E[0][0] + E[1][0] + E[2][0]) / 3, (E[0][1] + E[1][1] + E[2][1]) / 3 - .02, (E[0][2] + E[1][2] + E[2][2]) / 3];
  for (let k = 0; k < 3; k++) tri(tipList, E[k], E[(k + 1) % 3], tip, c); }
const bloom = (() => { const K = HEAD_PIECES.bloomhead, C = K.colors, G = K.glow, core = [0, 2.15, -.07];
  const R = K.rings.map((r, k) => skullRing(r, 6, K.lumps[k], K.rise[k])), crown = [], flesh = [], fold = [], root = [], face = [], fis = [], shelf = [], bulbs = [[], [], []];
  for (let r = 0; r < 2; r++) for (let i = 0; i < 6; i++) { const j = (i + 1) % 6, out = K.lumps[r][i] + K.lumps[r][j] + K.lumps[r + 1][i] + K.lumps[r + 1][j], isFace = r === 1 && K.face.includes(i) && K.face.includes(j);
    const L1 = isFace ? face : r === 0 ? (out > .2 ? fold : root) : out > .45 ? flesh : fold, L2 = isFace ? face : r === 0 ? root : out > .3 ? flesh : fold; tri(L1, R[r][i], R[r][j], R[r + 1][j], core); tri(L2, R[r][i], R[r + 1][j], R[r + 1][i], core); }
  const H = R[2], S = K.split, pair = new Set(K.fingers.flatMap((F) => [F.pair.join()])), tc = [0, 2.3, -.09]; // the crown: the fingers' bases and the folds between them, all to the split
  for (let i = 0; i < 6; i++) { const j = (i + 1) % 6; if (!pair.has(`${i},${j}`)) tri(fold, H[i], H[j], S, tc); }
  { const Q = K.fissure, z = (y) => { const t = (y - K.rings[1][0]) / (K.rings[2][0] - K.rings[1][0]); return R[1][0][2] + (R[2][0][2] - R[1][0][2]) * t + Q.out; }, mid = (Q.top + Q.bottom) / 2; // a long thin diamond, proud of the ridge
    const a = [0, Q.top, z(Q.top)], b = [Q.w, mid, z(mid) + .004], c = [0, Q.bottom, z(Q.bottom)], d = [-Q.w, mid, z(mid) + .004]; tri(fis, a, b, c, core); tri(fis, a, c, d, core); }
  for (const F of K.fingers) { const base = [H[F.pair[0]], H[F.pair[1]], S], o = [0, 1, 2].map((d) => (base[0][d] + base[1][d] + base[2][d]) / 3); // each ring the base's shape, shrunk, carried up the path
    stalk([flesh, crown], bulbs[F.color], [base, ...F.path.map((p, k) => base.map((v) => [p[0] + (v[0] - o[0]) * F.s[k], p[1] + (v[1] - o[1]) * F.s[k], p[2] + (v[2] - o[2]) * F.s[k]]))], F.tip); }
  for (const [x, y, z, face0, reach, droop, spread] of K.shelves) { const at = [x, y, z]; // a shelf: a fan of three out to a drooping rim
    const rim = [-1, -1 / 3, 1 / 3, 1].map((u) => { const a = face0 + u * spread, w = 1 - Math.abs(u) * .3; return [x + Math.sin(a) * reach * w, y - droop * (1 + Math.abs(u)), z + Math.cos(a) * reach * w]; }), below = [x, y - .1, z];
    for (let k = 0; k < 3; k++) tri(shelf, at, rim[k], rim[k + 1], below); }
  return freezeParts([part(C.crown, G.crown, crown), part(C.flesh, G.flesh, flesh), part(C.fold, G.fold, fold), part(C.root, G.root, root), part(C.face, G.face, face), part(C.fissure, G.fissure, fis), part(C.shelf, G.shelf, shelf), part(C.bulb, G.bulb, bulbs[0]), part(C.bulbPink, G.bulb, bulbs[1]), part(C.bulbViolet, G.bulb, bulbs[2])]); })();
export const CLOSE_VIEW_ANTLER_HEAD = antler;
export const CLOSE_VIEW_BLOOM_HEAD = bloom;
export const HEAD_PIECE_KITS = f({ antlerCrest: antler, bloomhead: bloom });
// The bulbs' light this moment (close-view.ts passes it as the head's glow; close-view-models.ts lifts the lit parts by it): 0..1.
export function headPiecePulse(kind, nowMs, reduced = false) { if (kind !== 'bloomhead') return 0; if (reduced) return .5; const P = HEAD_PIECES.bloomhead.pulse; return .5 + .5 * Math.sin(nowMs / 1000 * Math.PI * 2 * P.hz) * P.depth / .35; }

// ---------------------------------------------------------------- Standard View
// drawHeadPiecePx(ctx, cx, cy, rx, ry, facing, kind): over her head's rect (centre, half sizes in pixels), covering it: the piece is
// her head now. Fills only (fillRect), as the sprite is drawn. Seen side on, the shapes are laid out facing right and mirrored.
export const HEAD_PIECES_STD = f({
  antlerCrest: f({ hide: '#4a3423', hideDark: '#2e2015', bone: '#e4d9bf', boneShade: '#b3a586', socket: '#1c2a14', ember: '#8fe36a', antler: '#d8c8a4', antlerDark: '#9c8a6a', moss: '#8fe36a' }),
  bloomhead: f({ crown: '#5fe3dc', flesh: '#23a3b4', fold: '#3c3a8a', root: '#2a2766', face: '#9fe8e2', fissure: '#ff7ccf', shelf: '#9a7cff', bulb: '#e6fdff', pink: '#ff8fd2', violet: '#b592ff' }),
});
// The Bloomhead's rects [colour, x, y, w, h] in her head's half sizes (y down): side on (facing right), and from the front or back
// (`all`), then the back's fold and shelves or the front's blank face. Frozen here, so a frame draws them without allocating.
export const BLOOMHEAD_STD_RECTS = f({
  side: f([f(['flesh', -.85, -2.1, .46, .8]), f(['flesh', -1.0, -2.6, .36, .55]), f(['crown', -1.0, -3.0, .3, .45]), f(['crown', -.92, -3.25, .26, .3]), f(['bulb', -.98, -3.55, .26, .34]), f(['flesh', -.1, -1.85, .38, .55]), f(['crown', .05, -2.25, .28, .45]), f(['pink', .16, -2.58, .22, .34]), // the fingers
    f(['root', -.6, .45, 1.25, .7]), f(['fold', -1.25, -1.35, 2.25, 1.95]), f(['flesh', -1.15, -1.48, 1.95, 1.7]), f(['fold', -.55, -1.5, .22, .5]), f(['shelf', -1.6, -.75, .45, .16]), f(['shelf', -1.45, -.2, .32, .14]), // the body, its root, the shelves behind
    f(['face', .2, -.85, .95, 1.3]), f(['fissure', .98, -.7, .14, 1.15]), f(['fold', -1.15, -1.48, .4, 1.7])]),
  all: f([f(['flesh', -.3, -2.15, .5, .85]), f(['flesh', -.18, -2.6, .36, .5]), f(['crown', -.06, -3.0, .3, .5]), f(['crown', -.14, -3.25, .26, .3]), f(['bulb', -.2, -3.55, .26, .34]), // the tallest finger, from the crown's back, wavering up
    f(['flesh', -.92, -1.9, .36, .55]), f(['crown', -1.08, -2.3, .28, .45]), f(['crown', -1.24, -2.6, .24, .35]), f(['pink', -1.3, -2.9, .22, .32]), f(['flesh', .6, -1.85, .34, .5]), f(['crown', .76, -2.2, .26, .4]), f(['violet', .9, -2.5, .2, .32]), // the side fingers, leaning out
    f(['root', -.72, .5, 1.44, .65]), f(['fold', -1.12, -1.3, 2.24, 1.95]), f(['flesh', -1.02, -1.45, 2.04, 1.8]), f(['fold', -.55, -1.6, .25, .4]), f(['fold', .3, -1.55, .25, .35]), // the root out of the neck, the body, the folds between the fingers
    f(['flesh', -1.22, -1.0, .2, .7]), f(['flesh', 1.02, -1.25, .22, .6]), f(['fold', 1.02, -.65, .14, .5]), f(['shelf', -1.42, -.3, .4, .15]), f(['shelf', 1.06, -.05, .34, .14])]),
  back: f([f(['fold', -.1, -1.45, .2, 1.95]), f(['shelf', -.6, -.2, 1.2, .18]), f(['shelf', -.4, -.75, .8, .14])]),
  face: f([f(['face', -.42, -.98, .84, .25]), f(['face', -.64, -.75, 1.28, 1.05]), f(['face', -.44, .3, .88, .28]), f(['flesh', -.64, -.75, .16, .18]), f(['flesh', .5, .14, .14, .16]), f(['fissure', -.07, -.92, .14, 1.5])]),
});
export function drawHeadPiecePx(ctx, cx, cy, rx, ry, facing, kind) {
  const back = facing === 'up', d = facing === 'left' ? -1 : facing === 'right' ? 1 : 0, m = d < 0 ? -1 : 1;
  const R = (c, x, y, w, h) => { const X = m < 0 ? -x - w : x; ctx.fillStyle = c; ctx.fillRect(Math.round(cx + X * rx), Math.round(cy + y * ry), Math.max(1, Math.round(w * rx)), Math.max(1, Math.round(h * ry))); };
  if (kind === 'antlerCrest') { const S = HEAD_PIECES_STD.antlerCrest;
    for (const s of d ? [-1, 1] : [-1, 1]) { const o = d ? (s < 0 ? -.25 : .25) : 0, x = (q) => s < 0 ? -q - .17 : q; // the antlers first, rising through the hood
      R(s < 0 ? S.antlerDark : S.antler, x(.42) + o, -1.75, .17, .6); R(s < 0 ? S.antlerDark : S.antler, x(.55) + o, -2.1, .17, .4); R(S.antler, x(.25) + o, -2.05, .15, .35); // the beam, leaning out; the brow tine
      R(S.moss, x(.6) + o, -2.4, .16, .32); R(S.moss, x(.2) + o, -2.3, .14, .26); } // the mossed fork at the top
    R(S.hideDark, -1.12, -1.22, 2.24, 2.42); R(S.hide, -1.04, -1.3, 2.08, 2.38); // the hood over the whole head, down to the nape
    if (back) { R(S.hideDark, -.08, -1.25, .16, 2.3); R(S.hideDark, -1.04, .7, 2.08, .18); return; } // a seam down the back, its hem
    if (d) { R(S.hideDark, -1.04, -1.3, .5, 2.38); // the hood's back half in shade, side on; the skull juts out past her head's rect
      R(S.boneShade, -.05, -.85, .95, 1.45); R(S.bone, .1, -.9, .9, 1.0); R(S.bone, .7, -.35, .62, .5); R(S.boneShade, .7, .15, .62, .2); R(S.bone, 1.2, -.3, .25, .55); // the brow, the long muzzle, its tip
      R(S.socket, .32, -.55, .32, .28); R(S.ember, .42, -.48, .12, .12); R(S.socket, 1.25, -.05, .12, .14); return; } // the socket and its light; the nostril
    R(S.boneShade, -.72, -.95, 1.44, 1.2); R(S.bone, -.66, -1.0, 1.32, .55); R(S.bone, -.42, -.48, .84, .7); // the brow plate, the bridge between the sockets
    R(S.socket, -.66, -.55, .42, .36); R(S.socket, .24, -.55, .42, .36); R(S.ember, -.5, -.45, .14, .14); R(S.ember, .36, -.45, .14, .14); // the sockets, a light deep in each
    R(S.bone, -.36, .1, .72, .6); R(S.boneShade, -.3, .6, .6, .5); R(S.bone, -.24, .62, .48, .38); // the long muzzle, narrowing down past her chin
    R(S.socket, -.2, .88, .14, .14); R(S.socket, .06, .88, .14, .14); return; } // the nostrils
  if (kind === 'bloomhead') { const S = HEAD_PIECES_STD.bloomhead, B = BLOOMHEAD_STD_RECTS, L = d ? B.side : B.all;
    for (let i = 0; i < L.length; i++) { const q = L[i]; R(S[q[0]], q[1], q[2], q[3], q[4]); } // side on: leaning back off the neck, the face swelling out front, the fingers up and back
    if (d) return; const E = back ? B.back : B.face; // behind: a fold down the back, the shelves in tiers; in front: the blank face, no eyes, one lit split up it
    for (let i = 0; i < E.length; i++) { const q = E[i]; R(S[q[0]], q[1], q[2], q[3], q[4]); } return; }
}
