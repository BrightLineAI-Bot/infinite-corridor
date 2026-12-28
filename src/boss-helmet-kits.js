// The boss helmets in Close View (boss-helmet-looks.ts holds the data, boss-helmets.ts the rules): each a head overlay as the crystal
// mask is (crystal-mask-model.ts): parts on the Head bone (node 3) in the hero's bind space (+Y up, +Z forward; the head spans x
// ±.152, y 1.944 at the chin to 2.325 at the crown, z -.18 at the back to .232 at the nose), sampled by close-view-hero.ts into
// frame.headPositionsNormals, re-fitted once for her smaller head (sculptOverlays, BOSS_HELMET_HEAD_PARTS), and written by
// close-view-models.ts in the head's own room: every kit is at most HEAD_ROOM triangles (the shared room, close-view-player-forms.ts
// HEAD_OVERLAY_TRIANGLES: 77; a test keeps them within it), so no buffer grows.
//
// THE MOTION: a kit never changes once made. A helmet that moves has a kit a frame (`<kit>#i`; `<kit>~i` while she runs; `<kit>!`
// while she dodges), its still parts shared between them, and helmetFrameKit picks the frame from the clock: no work and no
// allocation a frame, and every frame resumes exactly (the clock is the pose's own). Reduced Motion holds the plain kit (`<kit>`).
// Every number is in BOSS_HELMET_KIT; the builders below only lay them out. Every face is wound outward from its piece's core.
import { BOSS_HELMET_IDS, BOSS_HELMETS, BOSS_HELMET_MOTION } from './boss-helmet-looks.js?v=r1501-545f70bf2e64';

const f = Object.freeze, A = (...v) => f(v), TAU = Math.PI * 2, D = Math.PI / 180;
export const HEAD_ROOM = 77; // close-view-player-forms.ts HEAD_OVERLAY_TRIANGLES (the room every head overlay shares)
export const BOSS_HELMET_KIT = f({
  // a ring is [y, rx, rz, cz]; angles from the front (+z) toward her left (+x)
  voidMask: f({ sides: 8, rings: A(A(1.895, .084, .13, .06), A(2.05, .16, .252, .0), A(2.235, .17, .258, -.04), A(2.375, .14, .228, -.09), A(2.44, .085, .15, -.19)), apex: A(0, 2.462, -.31), // 2026-12-27: drawn in close round the skull, the sweep behind shortened
    colors: f({ shell: 0x16142c, sheen: 0x2a2752, rim: 0x110f22, star: 0xf1e6ff, starDim: 0xb48cff }), glow: f({ shell: 1, sheen: 1.04, rim: 1, star: 2.1, starDim: 1.7 }),
    // the stars: [angle (deg), height on the rings (0 .. 4), size, turns a loop (+ to her left), height swing, its phase]
    stars: A(A(10, 1.7, .028, 1, .5, 0), A(130, 2.4, .024, 1, .35, 1.7), A(230, 1.3, .026, -1, .45, 3.1), A(300, 2.6, .022, 1, .3, 4.4), A(70, 2.9, .02, -1, .25, 5.5)), lift: .006 }),
  // the halo floats over the crown (the head's top is y 2.325; her hair a little over it): a thin hoop, its top a flat ring, tilted up
  // behind, bobbing `bob` up and down `bobs` times a loop
  hoopHalo: f({ band: f({ y: 2.36, h: .03, rx: .155, rz: .176, cz: -.025, sides: 10, width: .038, tilt: .035, bob: .012, bobs: 3 }), // 2026-12-27: a little broader and deeper, so it reads in the field
    colors: f({ band: 0xc9984a, top: 0xe0b462, rim: 0x5f9a7c, iris: 0xff7414 }), glow: f({ band: 1.08, top: 1.16, rim: 1.12, iris: 1.75 }),
    eyes: f({ count: 3, y: .5, outer: .034, inner: .02, sides: 5, iris: A(.011, .016), proud: .006, start: 0 }) }), // y: up the hoop's face (0 .. 1)
  // the rows [y, rx, rz, cz, the face's half-opening (deg)] from the jaw up, rising to the hood's point behind the crown (`apex`) and the
  // arch's point over the brow (`peak`); the rim: a pale moulding round the arch (`w` wide, standing `fwd` forward) and a deep reveal
  // inside it (`reveal`), lit warm near the candles
  belfryCowl: f({ rows: A(A(1.93, .18, .222, -.035, 64), A(2.135, .19, .258, -.05, 56), A(2.32, .158, .236, -.078, 36)),
    points: 8, peak: A(0, 2.45, .155), apex: A(0, 2.445, -.24), rim: f({ w: .026, fwd: .014, reveal: .03 }),
    candles: A(A(.122, 2.075, .13)), flame: A(.017, .062), window: A(0, 2.2, -.322, .02, .06), keystone: A(.024, .07, .012), // flames [x (mirrored), y, z]; half width, height; the lancet [x, y, z, half width, height]; the keystone's half width, height, stand
    flicker: A(1, .84, 1.1, .9, 1.04, .78, .97, 1.08),
    colors: f({ stoneTop: 0xcdbfa3, stone: 0xae9f84, stoneLow: 0x8d7f69, stoneBack: 0x7c705d, rim: 0xd8cdb5, reveal: 0x2e261f, warm: 0x9a6230, candle: 0xffc25a, window: 0xffd47a }),
    glow: f({ stoneTop: 1.04, stone: 1, stoneLow: 1, stoneBack: 1, rim: 1.08, reveal: 1, warm: 1.25, candle: 2.0, window: 1.7 }) }),
  ribbonCrown: f({ band: f({ y: 2.245, h: .045, rx: .174, rz: .224, cz: -.005, sides: 10 }),
    tines: A(A(-78, .048), A(-52, .064), A(-26, .082), A(0, .108), A(26, .082), A(52, .064), A(78, .048)), tineW: .046, lean: .018,
    gem: A(.016, .02), // the red eye on the brow of it: half width, half height
    // the ribbons: [angle round the head (deg, 180 the back), length, width, segments, its phase]
    ribbons: A(A(148, .34, .052, 4, 0), A(176, .4, .058, 4, 1.3), A(206, .36, .052, 4, 2.4), A(126, .24, .042, 3, .7), A(232, .26, .042, 3, 2.9)),
    hang: A(0, -1, -.22), run: A(0, -.55, -1), sway: 16, runSway: 24, wave: .95, // the rest direction; streaming back as she runs; side-to-side sway (deg); the wave's lag down a ribbon
    colors: f({ bone: 0xe9dcc0, boneDark: 0xb9a57c, ribbon: 0xa0182a, ribbonDark: 0x6a0c16, gem: 0xff3b2e }), glow: f({ bone: 1.04, boneDark: 1, ribbon: 1.1, ribbonDark: 1, gem: 2 }) }),
  // a cut cube (a cuboctahedron) fitted to the head: its twelve corners (the top four, the middle four at the eyes, the bottom four);
  // the front square split across the eyes into two plates, the bottom square left open for the neck
  facetHelm: f({ top: f({ y: 2.38, x: .145, f: .19, b: -.25, cz: -.01 }), mid: f({ y: 2.165, x: .18, f: .238, b: -.29 }), bot: f({ y: 1.9, x: .12, f: .19, b: -.165, cz: .03 }), // 2026-12-27: closer to the skull
    gap: .009, raise: .011, part: .03, slit: .011,
    colors: f({ face: 0xddd6c6, side: 0xcdc5b4, top: 0xe8e2d4, corner: 0xb3ab9a, bevel: 0x9d9584, core: 0xc78f2e, slit: 0xffc24a }), glow: f({ face: 1.04, side: 1, top: 1.06, corner: 1, bevel: 1, core: 1.5, coreOpen: 1.95, slit: 1.75 }) }),
  mothVeil: f({ cap: A(A(2.212, .17, .25, -.035), A(2.322, .148, .238, -.085)), capApex: A(0, 2.385, -.11), capPeak: 2.17, capSides: 8,
    // one side (x mirrored): the forewing fanned from its root, its dark rim behind it, the hindwing, the eyespot [x, y, z, half size], the vein
    fore: A(A(.156, 2.16, .095), A(.186, 2.275, .02), A(.226, 2.34, -.19), A(.214, 2.2, -.275), A(.172, 2.08, -.09)), rimGrow: 1.1,
    hind: A(A(.152, 2.07, .06), A(.176, 2.03, -.07), A(.172, 1.96, -.15), A(.152, 1.995, -.01)),
    spot: A(.2, 2.24, -.14, .03), spotCore: .45, vein: .008,
    veil: f({ from: 140, to: 220, cols: 3, down: 2.0, out: .05 }), // the veil at the nape: from and to (deg round the cap's back), its columns, how low, how far it flares out
    antenna: A(A(.035, 2.33, .15), A(.1, 2.47, -.04), .013), // root, tip, the leaf's half width
    // the ash: count, [start x, y, z], the drift a loop [dx, dy, dz], spread, size
    ash: f({ still: f({ n: 6, from: A(.2, 2.22, -.24), drift: A(.05, -.12, -.16), spread: .05, size: .014 }), run: f({ n: 16, from: A(.2, 2.25, -.22), drift: A(.08, -.1, -.6), spread: .07, size: .018 }) }),
    colors: f({ cap: 0x6a625a, capDark: 0x3a3430, wing: 0x77716a, wingLit: 0xa9a196, wingDark: 0x2c2824, hind: 0x5e5750, antenna: 0x9a9288, spot: 0xff6a1a, spotCore: 0x1a1210, vein: 0xff8a2a, ash: 0xb8b0a4, ember: 0xffb04a }),
    glow: f({ cap: 1, capDark: 1, wing: 1.04, wingDark: 1, spot: 1.7, spotCore: 1, vein: 1.5, ash: 1.15, ember: 1.9 }) }),
  // the lantern over the crown: its gallery (a ring [y, outer, inner radius, cz], six sides), the glass room over it [height, radius],
  // the cap's height; eight legs from the gallery's rim [angle (deg from the front), the knee [radius, y], the tip [radius, y]], each
  // a ribbon `legW` wide; the legs flex `flex` (radius) in turn round the loop; two red eyes on the brow [x, y, z, half size]
  spinnerLantern: f({ gallery: A(2.36, .16, .085, -.02), sides: 6, glass: A(.13, .08), cap: .1,
    legs: A(A(24, .19, 2.39, .19, 2.25), A(-24, .19, 2.39, .19, 2.25), A(68, .22, 2.41, .2, 2.12), A(-68, .22, 2.41, .2, 2.12), A(112, .22, 2.41, .2, 2.1), A(-112, .22, 2.41, .2, 2.1), A(156, .2, 2.4, .19, 2.12), A(-156, .2, 2.4, .19, 2.12)),
    legW: .011, flex: .012, eyes: A(.045, 2.215, .232, .016),
    colors: f({ iron: 0x26282c, glass: 0xffe7a0, cap: 0xa8382e, leg: 0x3a3532, knee: 0x8a8076, eye: 0xff3a2a }), glow: f({ iron: 1, glass: 2.1, cap: 1.04, leg: 1, knee: 1.05, eye: 1.8 }) }),
});

// The robot's viewport with a helmet over it (close-view-player-forms.ts CLOSE_VIEW_ROBOT_HEADS): the glass cap in the helmet's two main
// colours, pushed out a little (`push`), its accent for the eyes.
export const BOSS_HELMET_ROBOT_LOOK = f({
  voidMask: f({ pale: 0x2c2856, deep: 0x16142c, eye: 0xf1e6ff, push: 1.12 }), hoopHalo: f({ pale: 0xe0b462, deep: 0x8a6430, eye: 0xff7414, push: 1.0 }),
  belfryCowl: f({ pale: 0xcdbfa3, deep: 0x8d7f69, eye: 0xffc25a, push: 1.06 }), ribbonCrown: f({ pale: 0xe9dcc0, deep: 0xa0182a, eye: 0xff3b2e, push: 1.02 }),
  facetHelm: f({ pale: 0xdcd5c5, deep: 0xc78f2e, eye: 0xffe2a0, push: 1.08 }), mothVeil: f({ pale: 0x8a847c, deep: 0x3a3430, eye: 0xff6a1a, push: 1.04 }),
  spinnerLantern: f({ pale: 0xe8dec6, deep: 0xa8382e, eye: 0xff3a2a, push: 1.04 }),
});
// ---------------------------------------------------------------- builders
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const addv = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
function tri(list, a, b, c, core) { const n = cross(sub(b, a), sub(c, a)), m = sub([(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3], core); if (dot(n, m) < 0) list.push(a, c, b); else list.push(a, b, c); }
const quad = (list, a, b, c, d, core) => { tri(list, a, b, c, core); tri(list, a, c, d, core); };
const part = (color, glow, vertices, role) => f({ node: 3, color, glow, role, vertices: f(vertices.map((v) => f(v.slice()))) });
const ringPt = ([y, rx, rz, cz], a) => [Math.sin(a) * rx, y, cz + Math.cos(a) * rz];

const kits = {}, motionKits = {};
// ---- 1 the Void Mask: a long smooth head (eight sides, five rings swept up and back to a point), the front a broad flat plane, the
// crown's front faces catching a little more light; five small stars on its skin, each drifting round the head a loop
{ const K = BOSS_HELMET_KIT.voidMask, C = K.colors, G = K.glow, S = K.sides, R = K.rings, core = [0, 2.17, -.06];
  const P = (k, i) => ringPt(R[k], (i + .5) * TAU / S), shell = [], sheen = [], rim = [];
  for (let k = 0; k + 1 < R.length; k++) for (let i = 0; i < S; i++) { const a = (i + 1) * TAU / S; // the face's middle angle
    quad(k >= 1 && k <= 3 && (i === S - 1 || i === 0) ? sheen : k === 0 ? rim : shell, P(k, i), P(k, i + 1), P(k + 1, i + 1), P(k + 1, i), core); } // the two columns either side of the front catch a long highlight
  for (let i = 0; i < S; i++) tri(shell, P(R.length - 1, i), P(R.length - 1, i + 1), K.apex, core);
  const still = [part(C.shell, G.shell, shell, 'shell'), part(C.sheen, G.sheen, sheen, 'sheen'), part(C.rim, G.rim, rim, 'rim')];
  // a point on the skin at angle u and ring-height v (0 .. rings - 1), and its outward normal
  const skin = (u, v) => { const k = Math.max(0, Math.min(R.length - 2, Math.floor(v))), t = Math.max(0, Math.min(1, v - k)), a = ringPt(R[k], u), b = ringPt(R[k + 1], u), p = lerp(a, b, t);
    const rx = R[k][1] + (R[k + 1][1] - R[k][1]) * t, rz = R[k][2] + (R[k + 1][2] - R[k][2]) * t, n = unit([Math.sin(u) / rx, (R[k][1] - R[k + 1][1]) * .9, Math.cos(u) / rz]); return [p, n]; };
  const frame = (ph) => { const bright = [], dim = [];
    K.stars.forEach(([deg, v0, size, turns, swing, phase], j) => { const u = deg * D + turns * ph * TAU, v = v0 + swing * Math.sin(ph * TAU + phase), [p, n] = skin(u, v), at = addv(p, n, K.lift);
      const t1 = unit(cross([0, 1, 0], n)), t2 = unit(cross(n, t1)), twinkle = .8 + .2 * Math.cos(ph * TAU * 2 + phase), s = size * twinkle;
      tri(j % 2 ? dim : bright, addv(at, t1, s), addv(addv(at, t1, -s * .5), t2, s * .87), addv(addv(at, t1, -s * .5), t2, -s * .87), addv(at, n, -.2)); });
    return [...still, part(C.star, G.star, bright, 'star'), part(C.starDim, G.starDim, dim, 'star')]; };
  kits.voidMask = frame; }
// ---- 2 the Hoop Halo: a thin bronze hoop floating a little over the crown, never touching the head, tilted up behind; its top a lit
// ring, three eyes ringed in verdigris riding its face, turning slowly round it while the whole hoop bobs gently
{ const K = BOSS_HELMET_KIT.hoopHalo, C = K.colors, G = K.glow, B = K.band, E = K.eyes;
  const frame = (ph) => { const lift = B.bob * Math.sin(ph * TAU * B.bobs), core = [0, B.y + lift, B.cz], face = [], top = [], rims = [], irises = [];
    const yAt = (a) => B.y + lift + B.tilt * (1 - Math.cos(a)) / 2, at = (a, up, k = 1) => [Math.sin(a) * B.rx * k, yAt(a) + up, B.cz + Math.cos(a) * B.rz * k], inK = 1 - B.width / B.rx;
    for (let i = 0; i < B.sides; i++) { const a = i * TAU / B.sides, b = (i + 1) * TAU / B.sides;
      quad(face, at(a, 0), at(b, 0), at(b, B.h), at(a, B.h), core);
      quad(top, at(a, B.h), at(b, B.h), at(b, B.h, inK), at(a, B.h, inK), [0, B.y + lift - 1, B.cz]); }
    for (let j = 0; j < E.count; j++) { const a = E.start + (j + ph) * TAU / E.count, c = at(a, B.h * E.y), n = unit([Math.sin(a) / B.rx, 0, Math.cos(a) / B.rz]), o = addv(c, n, E.proud);
      const t1 = [Math.cos(a), 0, -Math.sin(a)], t2 = [0, 1, 0], ring = (r) => Array.from({ length: E.sides }, (_, i) => { const q = i * TAU / E.sides + Math.PI / 2; return addv(addv(o, t1, Math.cos(q) * r), t2, Math.sin(q) * r); });
      const out = ring(E.outer), inn = ring(E.inner), back = addv(c, n, -.1);
      for (let i = 0; i < E.sides; i++) { const m = (i + 1) % E.sides; quad(rims, out[i], out[m], inn[m], inn[i], back); }
      const o2 = addv(o, n, .002), [w, h] = E.iris; quad(irises, addv(o2, t2, h), addv(o2, t1, w), addv(o2, t2, -h), addv(o2, t1, -w), back); }
    return [part(C.band, G.band, face, 'band'), part(C.top, G.top, top, 'band'), part(C.rim, G.rim, rims, 'rim'), part(C.iris, G.iris, irises, 'eye')]; };
  kits.hoopHalo = frame; }
// ---- 3 the Belfry Cowl: a hood of weathered sandstone rising to a point behind the crown, paler where the light falls on its upper
// course, darker low and behind; the face framed in a pointed arch with a pale moulding, a keystone at its point and a deep reveal
// inside it, lit warm by a candle burning at each cheek (flickering); a lit lancet window at the back
{ const K = BOSS_HELMET_KIT.belfryCowl, C = K.colors, G = K.glow, N = K.points, core = [0, 2.17, -.04];
  const row = (k) => { const [y, rx, rz, cz, gap] = K.rows[k], g = gap * D; return Array.from({ length: N }, (_, i) => ringPt([y, rx, rz, cz], g + (TAU - 2 * g) * i / (N - 1))); };
  const Rw = K.rows.map((_, k) => row(k)), top = [], mid = [], low = [], back = [], rim = [], reveal = [], warm = [], key = [];
  const shade = (k, i) => { const ab = Math.abs(i - (N - 1) / 2) < 1.6; return ab && k < 2 ? back : k === 0 ? low : k === 1 ? mid : top; }; // the columns behind her in shadow
  for (let k = 0; k + 1 < Rw.length; k++) for (let i = 0; i + 1 < N; i++) quad(shade(k, i), Rw[k][i], Rw[k][i + 1], Rw[k + 1][i + 1], Rw[k + 1][i], core);
  const T = Rw.at(-1); for (let i = 0; i + 1 < N; i++) tri(Math.abs(i + .5 - (N - 1) / 2) < 1.6 ? mid : top, T[i], T[i + 1], K.apex, core);
  tri(top, T[0], K.peak, K.apex, core); tri(top, T[N - 1], K.apex, K.peak, core);
  // the arch: along each side from the jaw to the point, a moulding standing forward, then the reveal turning in toward the face
  for (const end of [0, N - 1]) { const edge = [...Rw.map((r) => r[end]), K.peak], n = edge.length;
    const inward = (p, k, d) => k === n - 1 ? [p[0], p[1] - d * 1.5, p[2]] : [p[0] - Math.sign(p[0]) * d, p[1], p[2]];
    const front = edge.map((p) => [p[0], p[1], p[2] + K.rim.fwd]), inner = edge.map((p, k) => { const q = inward(p, k, K.rim.w); return [q[0], q[1], q[2] + K.rim.fwd]; }), deep = edge.map((p, k) => { const q = inward(p, k, K.rim.w + K.rim.reveal * .4); return [q[0], q[1], q[2] - K.rim.reveal]; });
    for (let k = 0; k + 1 < n; k++) { quad(rim, front[k], front[k + 1], inner[k + 1], inner[k], [0, 2.17, -.3]); quad(k <= 1 ? warm : reveal, inner[k], inner[k + 1], deep[k + 1], deep[k], [0, 2.17, .5]); } }
  { const [w, h, st] = K.keystone, P = K.peak, z = P[2] + K.rim.fwd + st; quad(key, [P[0] - w, P[1] - h * .25, z], [P[0] + w, P[1] - h * .25, z], [P[0] + w * .6, P[1] - h, z], [P[0] - w * .6, P[1] - h, z], [0, 2.3, -.3]); } // the keystone, just under the arch's point
  const [wx, wy, wz, ww, wh] = K.window, win = []; quad(win, [wx - ww, wy, wz - .002], [wx + ww, wy, wz - .002], [wx + ww, wy + wh * .7, wz], [wx - ww, wy + wh * .7, wz], [0, 2.2, 0]); tri(win, [wx - ww, wy + wh * .7, wz], [wx + ww, wy + wh * .7, wz], [wx, wy + wh, wz + .004], [0, 2.2, 0]);
  const still = [part(C.stoneTop, G.stoneTop, top, 'stone'), part(C.stone, G.stone, mid, 'stone'), part(C.stoneLow, G.stoneLow, low, 'stone'), part(C.stoneBack, G.stoneBack, back, 'stone'),
    part(C.rim, G.rim, rim, 'rim'), part(C.rim, G.rim, key, 'rim'), part(C.reveal, G.reveal, reveal, 'reveal')];
  const frame = (ph, i) => { const k = K.flicker[i % K.flicker.length], fl = [], [w, h] = K.flame;
    for (const [x, y, z] of K.candles) for (const s of [1, -1]) { const b = [x * s, y, z], c = [x * s, y + 2, z - .5]; tri(fl, [b[0] - w, b[1], b[2]], [b[0] + w, b[1], b[2]], [b[0] + s * .003, b[1] + h * k, b[2] + .002], c); tri(fl, [b[0] - w, b[1], b[2]], [b[0] + w, b[1], b[2]], [b[0], b[1] - h * .3, b[2]], c); }
    return [...still, part(C.warm, G.warm * (.88 + .12 * k), warm, 'reveal'), part(C.candle, G.candle * (.86 + .14 * k), fl, 'candle'), part(C.window, G.window * (.9 + .1 * k), win, 'window')]; };
  kits.belfryCowl = frame; }
// ---- 4 the Crown of Ribbons: a circlet of bone, seven tines rising from it (the tallest at the brow), a red eye set in its front, and
// six wet red ribbons hanging from it (four behind, one at each temple) that sway, the wave running down them; streaming back as she runs
{ const K = BOSS_HELMET_KIT.ribbonCrown, C = K.colors, G = K.glow, B = K.band, core = [0, B.y, B.cz];
  const at = (a, y, k = 1) => [Math.sin(a) * B.rx * k, y, B.cz + Math.cos(a) * B.rz * k], band = [], tines = [], gem = [];
  for (let i = 0; i < B.sides; i++) { const a = (i + .5) * TAU / B.sides, b = (i + 1.5) * TAU / B.sides; quad(band, at(a, B.y), at(b, B.y), at(b, B.y + B.h, 1.02), at(a, B.y + B.h, 1.02), core); }
  for (const [deg, h] of K.tines) { const a = deg * D, w = K.tineW / 2 / B.rx, top = B.y + B.h, l = at(a - w, top - .004, 1.02), r = at(a + w, top - .004, 1.02), tip = at(a, top + h, 1.02 + K.lean / B.rx); tri(tines, l, r, tip, at(a, top, .5)); }
  { const n = at(0, B.y + B.h / 2, 1.02), z = n[2] + .006, [w, h] = K.gem; quad(gem, [0, n[1] + h, z], [w, n[1], z], [0, n[1] - h, z], [-w, n[1], z], [0, n[1], 0]); }
  const still = [part(C.bone, G.bone, band, 'bone'), part(C.boneDark, G.boneDark, tines, 'tine'), part(C.gem, G.gem, gem, 'gem')];
  const rot = (v, axis, ang) => { const c = Math.cos(ang), s = Math.sin(ang), k = axis, d = dot(k, v), x = cross(k, v); return [v[0] * c + x[0] * s + k[0] * d * (1 - c), v[1] * c + x[1] * s + k[1] * d * (1 - c), v[2] * c + x[2] * s + k[2] * d * (1 - c)]; };
  const frame = (ph, i, run) => { const lit = [], dark = [];
    for (const [deg, len, wd, segs, phase] of K.ribbons) { const a = deg * D, root = at(a, B.y + .004, 1.03), side = [Math.cos(a), 0, -Math.sin(a)], out = unit([Math.sin(a), 0, Math.cos(a)]), rest = unit(run ? K.run : addv(K.hang, out, .25));
      let p = root, l = addv(root, side, wd / 2), r = addv(root, side, -wd / 2);
      for (let k = 0; k < segs; k++) { const sw = (run ? K.runSway : K.sway) * D * Math.sin(ph * TAU + phase - k * K.wave) * (k + 1) / segs, d = rot(rot(rest, out, sw), side, (run ? .25 : .12) * Math.sin(ph * TAU * 2 + phase - k * K.wave)), q = addv(p, d, len / segs), taper = 1 - .25 * (k + 1) / segs;
        const ql = addv(q, side, wd / 2 * taper), qr = addv(q, side, -wd / 2 * taper); quad(k % 2 ? dark : lit, l, r, qr, ql, addv(p, out, -1)); p = q; l = ql; r = qr; } }
    return [...still, part(C.ribbon, G.ribbon, lit, 'ribbon'), part(C.ribbonDark, G.ribbonDark, dark, 'ribbon')]; };
  kits.ribbonCrown = frame; }
// ---- 5 the Facet Helm: the head become a cut cube of pale hinged faces (a cuboctahedron: six squares, the corners cut to eight
// triangles), the front square split across the eyes by a lit seam; each face a raised plate inset from its edges, so gold light
// shows in every seam; in a dodge the faces part outward and the seams flare
{ const K = BOSS_HELMET_KIT.facetHelm, C = K.colors, G = K.glow, T = K.top, M = K.mid, B = K.bot, core = [0, 2.15, .02];
  const v = { tf: [0, T.y, T.f], tb: [0, T.y, T.b], tl: [T.x, T.y, T.cz], tr: [-T.x, T.y, T.cz], fl: [M.x, M.y, M.f], fr: [-M.x, M.y, M.f], bl: [M.x, M.y, M.b], br: [-M.x, M.y, M.b],
    cf: [0, B.y, B.f], cb: [0, B.y, B.b], cl: [B.x, B.y, B.cz], cr: [-B.x, B.y, B.cz] };
  // [name, corners, colour, bevelled]
  const faces = [['upper', ['fl', 'tf', 'fr'], C.face, true], ['lower', ['fr', 'cf', 'fl'], C.face, true], ['left', ['tl', 'fl', 'cl', 'bl'], C.side, true], ['right', ['tr', 'br', 'cr', 'fr'], C.side, true],
    ['top', ['tl', 'tb', 'tr', 'tf'], C.top, true], ['back', ['bl', 'cb', 'br', 'tb'], C.side, false],
    ...[['tl', 'fl', 'tf'], ['tr', 'tf', 'fr'], ['tl', 'tb', 'bl'], ['tr', 'br', 'tb'], ['cl', 'cf', 'fl'], ['cr', 'fr', 'cf'], ['cl', 'bl', 'cb'], ['cr', 'cb', 'br']].map((q) => ['corner', q, C.corner, false])];
  const coreTris = [], slit = [];
  for (const [, q] of faces) { const P = q.map((k) => v[k]); for (let i = 1; i + 1 < P.length; i++) tri(coreTris, P[0], P[i], P[i + 1], core); }
  { const s0 = [0, -K.slit, 0], s1 = [0, K.slit, 0], d = [0, 0, .004]; quad(slit, addv(addv(v.fl, s0), d), addv(addv(v.fr, s0), d), addv(addv(v.fr, s1), d), addv(addv(v.fl, s1), d), core); }
  const build = (open) => { const byColor = new Map(), bevel = [];
    for (const [, q, color, bev] of faces) { const P = q.map((k) => v[k]), mid = P.reduce((m, p) => addv(m, p, 1 / P.length), [0, 0, 0]), n0 = unit(cross(sub(P[1], P[0]), sub(P[2], P[0]))), n = dot(n0, sub(mid, core)) < 0 ? n0.map((x) => -x) : n0;
      const lift = open ? K.part : 0, inset = (p, g) => { const d = sub(mid, p), l = Math.hypot(...d); return addv(p, d, g / l); }, base = P.map((p) => addv(inset(p, K.gap * .5), n, lift)), top = P.map((p) => addv(inset(p, K.gap * 1.5), n, lift + K.raise)), pc = addv(mid, n, -.2);
      if (!byColor.has(color)) byColor.set(color, []); const face = byColor.get(color); for (let i = 1; i + 1 < top.length; i++) tri(face, top[0], top[i], top[i + 1], pc);
      if (bev) for (let i = 0; i < P.length; i++) { const j = (i + 1) % P.length; quad(bevel, base[i], base[j], top[j], top[i], pc); } }
    const glowOf = (c) => c === C.top ? G.top : c === C.face ? G.face : c === C.corner ? G.corner : G.side;
    return [part(C.core, open ? G.coreOpen : G.core, coreTris, 'core'), part(C.slit, G.slit, slit, 'slit'), ...[...byColor].map(([c, list]) => part(c, glowOf(c), list, 'plate')), part(C.bevel, G.bevel, bevel, 'bevel')]; };
  kits.facetHelm = (ph, i, run, open) => build(!!open); }
// ---- 6 the Mothwing Veil: a close cap of ash-grey down, dipping to a point at the brow, two feathered feelers swept back from it, and
// at each cheek a moth's wing laid back along the head (a dark rim, an ember eyespot, a lit vein) over a small hindwing; ash drifting off
// behind (a little at rest, a long trail as she runs), an ember among it now and then
{ const K = BOSS_HELMET_KIT.mothVeil, C = K.colors, G = K.glow, S = K.capSides, core = [0, 2.16, -.02], cap = [], capTop = [];
  const ring = (k, i) => { const p = ringPt(K.cap[k], i * TAU / S); if (k === 0 && i % S === 0) p[1] = K.capPeak; return p; };
  for (let i = 0; i < S; i++) { quad(cap, ring(0, i), ring(0, i + 1), ring(1, i + 1), ring(1, i), core); tri(capTop, ring(1, i), ring(1, i + 1), K.capApex, core); }
  const wing = [], wingLit = [], rimW = [], hind = [], spot = [], spotC = [], vein = [], ant = [], veil = [];
  { const V = K.veil; for (let c = 0; c < V.cols; c++) { const a0 = (V.from + (V.to - V.from) * c / V.cols) * D, a1 = (V.from + (V.to - V.from) * (c + 1) / V.cols) * D, t0 = ringPt(K.cap[0], a0), t1 = ringPt(K.cap[0], a1);
    const low = (p, a) => [p[0] * 1.15 + Math.sin(a) * V.out, V.down, p[2] + Math.cos(a) * V.out - .02]; quad(veil, t0, t1, low(t1, a1), low(t0, a0), [0, 2.15, 0]); } }
  for (const s of [1, -1]) { const m = (p) => [p[0] * s, p[1], p[2]], F = K.fore.map(m), in_ = [s * -1, 0, 0], cw = [s * 3, 2.16, -.05];
    for (let i = 1; i + 1 < F.length; i++) tri(i === 2 ? wingLit : wing, F[0], F[i], F[i + 1], [0, F[0][1], F[0][2]]); // the middle panel paler, a band across the wing
    const mid = F.reduce((q, p) => addv(q, p, 1 / F.length), [0, 0, 0]), Rm = F.map((p) => addv(addv(mid, sub(p, mid), K.rimGrow), in_, .004)); for (let i = 1; i + 1 < Rm.length; i++) tri(rimW, Rm[0], Rm[i], Rm[i + 1], [0, Rm[0][1], Rm[0][2]]);
    const H = K.hind.map(m); tri(hind, H[0], H[1], H[2], [0, 2.0, 0]); tri(hind, H[0], H[2], H[3], [0, 2.0, 0]);
    const [sx, sy, sz, r] = K.spot, c = [sx * s + s * .006, sy, sz], dia = (list, k, dx) => quad(list, [c[0] + dx, c[1] + r * k, c[2]], [c[0] + dx, c[1], c[2] + r * k * 1.3], [c[0] + dx, c[1] - r * k, c[2]], [c[0] + dx, c[1], c[2] - r * k * 1.3], [0, c[1], c[2]]);
    dia(spot, 1, 0); dia(spotC, K.spotCore, s * .002);
    { const a0 = addv(F[0], [s * .004, 0, 0]), b0 = addv(F[2], [s * .004, 0, 0]); tri(vein, addv(a0, [0, K.vein, 0]), addv(a0, [0, -K.vein, 0]), b0, cw.map((v, i) => i === 0 ? -v : v)); }
    { const [root, tip, w] = K.antenna, r0 = m(root), t0 = m(tip), mid2 = lerp(r0, t0, .55); quad(ant, r0, addv(mid2, [s * w, 0, 0]), t0, addv(mid2, [0, w * 1.4, .01]), [0, 2.2, -.1]); } }
  const still = [part(C.cap, G.cap, cap, 'cap'), part(C.capDark, G.capDark, capTop, 'cap'), part(C.wingDark, G.wingDark, rimW, 'wing'), part(C.wing, G.wing, wing, 'wing'), part(C.wingLit, G.wing, wingLit, 'wing'), part(C.hind, G.wing, hind, 'wing'),
    part(C.spot, G.spot, spot, 'spot'), part(C.spotCore, G.spotCore, spotC, 'spot'), part(C.vein, G.vein, vein, 'vein'), part(C.antenna, G.cap, ant, 'antenna'), part(C.capDark, G.capDark, veil, 'veil')];
  const frame = (ph, i, run) => { const Q = run ? K.ash.run : K.ash.still, ash = [], ember = [];
    for (let j = 0; j < Q.n; j++) { const s = j % 2 ? 1 : -1, age = (ph + j / Q.n) % 1, wob = Math.sin((j * 2.3 + ph) * TAU) * Q.spread, from = [Q.from[0] * s, Q.from[1] + ((j * 37) % 7 - 3) * .012, Q.from[2]];
      const p = [from[0] + s * (Q.drift[0] * age + wob * .5), from[1] + Q.drift[1] * age + wob * .3, from[2] + Q.drift[2] * age], z = Q.size * (1 - .6 * age), a = j * 1.7;
      tri(j % 5 === 2 ? ember : ash, [p[0] + Math.cos(a) * z, p[1] + Math.sin(a) * z, p[2]], [p[0] + Math.cos(a + 2.1) * z, p[1] + Math.sin(a + 2.1) * z, p[2] + z * .4], [p[0] + Math.cos(a + 4.2) * z, p[1] + Math.sin(a + 4.2) * z, p[2] - z * .4], [p[0] + s, p[1], p[2]]); }
    return [...still, part(C.ash, G.ash, ash, 'ash'), part(C.ember, G.ember, ember, 'ash')]; };
  kits.mothVeil = frame; }

// ---- 7 the Spinner's Lantern (the Kitefather): a little lighthouse lantern over the crown (a six-sided iron gallery, lit glass, a red
// cap), eight thin jointed legs curling down round the head from the gallery's rim like a cage, two red eyes on the brow; the lamp
// breathes and the legs flex a little in turn round the loop
{ const K = BOSS_HELMET_KIT.spinnerLantern, C = K.colors, G = K.glow, [gy, go, gi, gz] = K.gallery, N = K.sides, [hh, hr] = K.glass, core = [0, 2.2, -.02];
  const at = (r, y, a) => [Math.sin(a) * r, y, gz + Math.cos(a) * r], iron = [], glass = [], cap = [], eyes = [];
  for (let i = 0; i < N; i++) { const a = (i + .5) * TAU / N, b = (i + 1.5) * TAU / N;
    quad(iron, at(go, gy, a), at(go, gy, b), at(gi, gy + .012, b), at(gi, gy + .012, a), [0, gy - 1, gz]);
    quad(glass, at(hr, gy + .012, a), at(hr, gy + .012, b), at(hr, gy + hh, b), at(hr, gy + hh, a), [0, gy + hh / 2, gz]);
    tri(cap, at(hr * 1.25, gy + hh, a), at(hr * 1.25, gy + hh, b), [0, gy + hh + K.cap, gz], [0, gy, gz]); }
  { const [x, y, z, r] = K.eyes; for (const sx of [1, -1]) quad(eyes, [sx * x, y + r, z], [sx * x + r, y, z + .004], [sx * x, y - r, z], [sx * x - r, y, z - .004], [0, y, 0]); }
  const still = [part(C.iron, G.iron, iron, 'iron'), part(C.cap, G.cap, cap, 'cap'), part(C.eye, G.eye, eyes, 'eye')];
  const frame = (ph) => { const legs = [], knees = [];
    K.legs.forEach(([deg, kr, ky, tr, ty], j) => { const a = deg * D, flex = K.flex * Math.sin(ph * TAU + j * 1.3), t = [Math.cos(a), 0, -Math.sin(a)], w = K.legW;
      const p0 = at(go * .96, gy, a), p1 = at(kr + flex, ky + flex * .5, a), p2 = at(tr + flex * .6, ty, a), inn = [0, (ky + ty) / 2, gz];
      quad(legs, addv(p0, t, -w), addv(p0, t, w), addv(p1, t, w), addv(p1, t, -w), inn); quad(j % 2 ? legs : knees, addv(p1, t, -w * .9), addv(p1, t, w * .9), addv(p2, t, w * .4), addv(p2, t, -w * .4), inn); });
    return [...still, part(C.glass, G.glass * (.86 + .14 * Math.sin(ph * TAU)), glass, 'glass'), part(C.leg, G.leg, legs, 'leg'), part(C.knee, G.knee, knees, 'leg')]; };
  kits.spinnerLantern = frame; }

// ---------------------------------------------------------------- the frames, and the table both views read
const NAMES = {}, RUN_NAMES = {}, DODGE_NAME = {}, out = {}, KIT_ID = new Map();
const keep = (list) => f(list.filter((p) => p.vertices.length));
for (const id of BOSS_HELMET_IDS) {
  const M = BOSS_HELMET_MOTION[id], base = BOSS_HELMETS[id].kit, make = kits[id]; KIT_ID.set(base, id);
  out[base] = keep(make(0, 0, false, false));
  NAMES[id] = f(Array.from({ length: M.frames }, (_, i) => { const n = `${base}#${i}`; out[n] = keep(make(i / M.frames, i, false, false)); return n; }));
  if (M.run) RUN_NAMES[id] = f(Array.from({ length: M.frames }, (_, i) => { const n = `${base}~${i}`; out[n] = keep(make(i / M.frames, i, true, false)); return n; }));
  if (M.dodge) { const n = `${base}!`; out[n] = keep(make(0, 0, false, true)); DODGE_NAME[id] = n; }
}
export const BOSS_HELMET_HEAD_KITS = f(out);
export const bossHelmetTriangles = (kit) => (BOSS_HELMET_HEAD_KITS[kit] || []).reduce((n, p) => n + p.vertices.length / 3, 0);
// Every part once (still parts are shared between frames), for her re-fit (close-view-hero.ts sculptOverlays).
export const BOSS_HELMET_HEAD_PARTS = f([...new Set(Object.values(out).flat())]);
// The kit to draw for `kit` (a head kit, suit-looks.ts frameHeadLook) at `nowMs`: a boss helmet's frame, or `kit` itself.
export function helmetFrameKit(kit, nowMs = 0, still = false, dodge = false, speed = 0) {
  const id = KIT_ID.get(kit); if (!id) return kit;
  const M = BOSS_HELMET_MOTION[id];
  if (M.dodge) return dodge ? DODGE_NAME[id] : kit;
  if (still || !(M.period > 0) || !Number.isFinite(nowMs)) return kit;
  const i = Math.floor((((nowMs % M.period) + M.period) % M.period) / M.period * M.frames) % M.frames;
  return (M.run && speed > BOSS_HELMET_MOTION.moving ? RUN_NAMES : NAMES)[id][i];
}
export const isBossHelmetKit = (kit) => typeof kit === 'string' && Object.hasOwn(BOSS_HELMET_HEAD_KITS, kit);
