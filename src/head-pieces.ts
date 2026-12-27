// Two head pieces (Tim, 2026-12-27: "form-fitting... change the shape of the head rather than being like some weird thing... some of
// them can be antlers... a broccoli head type thing"): Wardrobe Head skins (cosmetics.ts COSMETIC_HEAD_PIECES, type 'head'), worn as the
// crystal mask is (suit-looks.ts frameHeadLook: over any armour skin, in place of a helm; in the power suit in the helmet's place).
// Second pass (Tim, 2026-12-27: "it needs to actually change... the character's head needs to be a grotesque thing that doesn't
// have eyes... alien and grotesque and organic"; "the antler crown should turn your head into a deer skull... like a hood... the
// face portion a deer skull, the antlers coming up from the top"): both now REPLACE the head, as the crystal mask does: each is a
// closed shell round the whole head (face, crown, back and her hair; crystal-mask-model.ts's rule), so nothing of her face shows.
//   antlerCrest  the Briar Stag's: a hood of dark hide drawn over the head and down the nape, its opening filled by a deer's skull
//                for a face (a long muzzle, a brow ridge, dark sockets with a faint green light deep in them), two antlers rising
//                through the hood, each forking at its tip into a mossed, faintly lit pair of tines. Gated (cosmetic-gate.ts 'far1000').
//   bloomhead    original: the whole head swollen into one eyeless growth of the Lumen Wilds, lopsided and lumped, rising up and
//                back; a pale blank face in front split by one lit fissure, violet folds between cyan swellings, and lit bulbs
//                (pale cyan, pink, violet) budding from the crown and the back with a soft pulse. Ungated.
// Close View: parts on the Head bone (node 3) in the hero's bind space, as crystal-mask-model.ts lays its own. The head as it is
// drawn (measured from the rendered mesh, both bodies, in this space): x ±.153, y up to 2.33, z from +.155 (the face) back to -.222
// (hers) or -.277 (his hair's knot at y 2.2-2.25); the shells clear that. Within the head's room (close-view-player-forms.ts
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
    colors: f({ crown: 0x5fe3dc, flesh: 0x2fb9c2, fold: 0x3c3a8a, face: 0x7fd3d2, fissure: 0xff7ccf, bulb: 0xd2fcff, bulbPink: 0xff8fd6, bulbViolet: 0xb592ff }),
    glow: f({ crown: 1.22, flesh: 1.08, fold: 1.0, face: 1.05, fissure: 1.7, bulb: 1.8 }),
    // the growth: eight-sided rings [y, rx, front, back, cz] from the jaw up (corner 0 at the front), each corner pushed out or in by
    // `lumps` (a ring's row, so no two match), and its lopsided crown; facets bulging out are flesh, those pushed in the violet folds
    rings: f([f([1.93, .136, .172, .17, -.012]), f([2.075, .18, .205, .248, -.02]), f([2.24, .2, .222, .322, -.045]), f([2.385, .155, .16, .29, -.09])]),
    lumps: f([f([0, .05, -.03, .07, .02, .06, -.03, .04]), f([.02, -.1, .15, -.05, .12, -.07, .14, .02]), f([0, .3, -.08, .24, -.04, .29, -.1, .02]), f([.05, .52, -.1, .42, -.06, .55, -.14, .1])]),
    rise: f([f([0, 0, 0, 0, 0, 0, 0, 0]), f([0, .01, -.015, .02, 0, .02, -.015, .01]), f([0, .035, -.025, .045, -.015, .04, -.035, .025]), f([.03, -.025, .055, -.035, .045, -.02, .065, 0])]), // the rings waved, so no band runs level
    turn: f([.39, 0, 0, .39]), // rings 0 and 3 turned half a corner: the facets between them zigzag, as a growth's would, not a cut stone's
    apex: f([.06, 2.53, -.19]),
    face: f([7, 0, 1]), // the corners whose band faces (rings 1-2) make the blank face
    fissure: f({ top: 2.215, bottom: 2.0, w: .016, out: .012 }), // one lit split down the face, from brow to jaw, where eyes and a mouth would be
    // the bulbs: [x, y, z, half size, colour 0 pale, 1 pink, 2 violet], budding from the crown and the back
    bulbs: f([f([.06, 2.5, -.08, .07, 0]), f([-.13, 2.44, -.14, .064, 1]), f([.2, 2.4, -.22, .058, 2]), f([-.06, 2.34, -.39, .064, 0])]),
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
// a small four-faced bulb at p (half size r)
function bulb(list, p, r) { const t = [p[0], p[1] + r * 1.3, p[2]], q = [[p[0] - r, p[1] - r * .5, p[2] - r * .6], [p[0] + r, p[1] - r * .5, p[2] - r * .6], [p[0], p[1] - r * .5, p[2] + r]], c = [p[0], p[1], p[2]];
  tri(list, q[0], q[1], t, c); tri(list, q[1], q[2], t, c); tri(list, q[2], q[0], t, c); tri(list, q[0], q[2], q[1], c); return list; }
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
// ---- the Bloomhead: one lumped growth for a head, a blank lit-split face, bulbs
const bloom = (() => { const K = HEAD_PIECES.bloomhead, C = K.colors, G = K.glow, core = [0, 2.19, -.06];
  const R = K.rings.map((r, k) => skullRing(r, 8, K.lumps[k], K.rise[k], K.turn[k])), crown = [], flesh = [], fold = [], face = [], fis = [], bulbs = [[], [], []];
  for (let r = 0; r < 3; r++) for (let i = 0; i < 8; i++) { const j = (i + 1) % 8, bulge = K.lumps[r][i] + K.lumps[r][j] + K.lumps[r + 1][i] + K.lumps[r + 1][j], isFace = r >= 1 && r <= 1 && K.face.includes(i) && K.face.includes(j);
    const avg = (K.lumps[r].reduce((a, b) => a + b, 0) + K.lumps[r + 1].reduce((a, b) => a + b, 0)) / 4, L1 = isFace ? face : bulge >= avg ? flesh : fold, L2 = isFace ? face : bulge >= avg - .04 ? flesh : fold; tri(L1, R[r][i], R[r][j], R[r + 1][j], core); tri(L2, R[r][i], R[r + 1][j], R[r + 1][i], core); }
  for (let i = 0; i < 8; i++) tri((K.lumps[3][i] + K.lumps[3][(i + 1) % 8]) > .3 ? crown : (K.lumps[3][i] + K.lumps[3][(i + 1) % 8]) > 0 ? flesh : fold, R[3][i], R[3][(i + 1) % 8], K.apex, core); // the crown, lit where it swells
  { const Q = K.fissure, z = (y) => { const t = (y - K.rings[1][0]) / (K.rings[2][0] - K.rings[1][0]); return R[1][0][2] + (R[2][0][2] - R[1][0][2]) * t + Q.out; }, mid = (Q.top + Q.bottom) / 2; // a long thin diamond, proud of the face
    const a = [0, Q.top, z(Q.top)], b = [Q.w, mid, z(mid) + .004], c = [0, Q.bottom, z(Q.bottom)], d = [-Q.w, mid, z(mid) + .004]; tri(fis, a, b, c, core); tri(fis, a, c, d, core); }
  for (const [x, y, z, r, k] of K.bulbs) bulb(bulbs[k], [x, y, z], r);
  return freezeParts([part(C.crown, G.crown, crown), part(C.flesh, G.flesh, flesh), part(C.fold, G.fold, fold), part(C.face, G.face, face), part(C.fissure, G.fissure, fis), part(C.bulb, G.bulb, bulbs[0]), part(C.bulbPink, G.bulb, bulbs[1]), part(C.bulbViolet, G.bulb, bulbs[2])]); })();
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
  bloomhead: f({ flesh: '#2fb9c2', fold: '#3c3a8a', foldDeep: '#2a2766', face: '#9fe8e2', fissure: '#ff7ccf', bulb: '#e6fdff', pink: '#ff8fd2', violet: '#b592ff' }),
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
  if (kind === 'bloomhead') { const S = HEAD_PIECES_STD.bloomhead;
    R(S.foldDeep, -1.14, -1.3, 2.28, 2.45); R(S.flesh, -1.04, -1.42, 2.08, 2.45); R(S.flesh, -.62, -1.72, .95, .42); R(S.flesh, .05, -1.92, .82, .62); R(S.fold, .3, -1.6, .14, .5); // one swollen, lopsided mass, rising up and back
    R(S.fold, -1.04, .2, .3, .85); R(S.fold, .78, -.3, .26, 1.2); R(S.fold, -.55, -1.42, .18, .55); // folds between the swellings
    for (const [x, y, w, c] of [[-.7, -1.95, .3, S.pink], [.2, -2.25, .36, S.bulb], [.72, -1.92, .26, S.violet], [1.02, -1.45, .24, S.bulb], [-1.2, -1.05, .24, S.pink]]) R(c, x, y, w, w); // the lit bulbs budding from it
    if (back) { R(S.fold, -.1, -1.3, .2, 2.1); return; } // no face behind: a fold down the back
    if (d) { R(S.face, .3, -.75, .85, 1.45); R(S.fissure, .92, -.55, .12, 1.0); R(S.fold, -1.04, -1.42, .45, 2.45); return; } // the blank face swells out past her head's rect, side on
    R(S.face, -.48, -.92, .96, .3); R(S.face, -.68, -.66, 1.36, 1.0); R(S.face, -.5, .34, 1.0, .3); R(S.flesh, -.68, -.66, .14, .14); R(S.flesh, .54, -.66, .14, .14); R(S.fissure, -.07, -.62, .14, 1.12); return; } // the blank face, no eyes, one lit split down it
}
