// The great tree's crown relics in Close View (Tim, 2026-12-24: "the Divine Viscera, and the gate to go to the Skylands, or to
// enter the great-tree dungeon, are still flat two-dimensional things, not beautiful ornate doors or things that speak of a
// civilization that has come and gone"). Authored solids, original designs, baked once from the shared primitives (close-view-mesh.ts)
// and placed by close-view.js?v=r1567-d9fe405364f0's props (CLOSE_VIEW_PROPS) on the crown's own surface, in place of the cards they were:
// - the Sky Gate (a crown door to a cloud hold, `canopyGate` with dest "cloud"): a ring of pale old stone borne up on two pillars on a
//   stepped plinth, bark grown up the pillars and over the ring, a keystone; between them a veil of light with cloud wisps turning
//   slowly in it and runes lit round the ring.
// - the Star Door (a crown door to a Starfield crossing, dest "starfield"): a heavy trilithon set in the crown's wood, square pillars
//   on plinths, a lintel under a cornice and a stepped crest, a star carved in the lintel, roots wrapped round the pillars and
//   spilling over the lintel; its opening the dark full of stars, a few turning about its middle.
// - the Reliquary of Divine Viscera (the Rite of Ascendancy's `visceraBloom`): a stepped octagonal plinth, a waisted stem with lit
//   veins, a gilt bowl and four bone ribs curling up round a heart of Divine Viscera that floats over it, turning and beating slowly.
// Each is a frame (static) and a second model: the doors' veils (or, for a door whose state is not "open", a sealed one), the heart.
// The game removes a gathered bloom, so the reliquary has no spent model. The glowing parts are lit from within (the model program's
// lit path, close-view-models.ts LIT_ALPHA). Motion is the model clock only (the veils' axialSpin on the actor's effect time; the
// heart's beat, turn and float from crownRelicPose), none under reduced motion. Every model is within the 256-triangle model budget
// (close-view-models.ts MODEL_MAX_VERTICES); CROWN_RELICS.budget is this file's own, lower cap. Presentation only: nothing here reads
// or writes the game, its generation or the save.
import { MESH_FLOATS, prism, bevel, ellipsoid, verticalLoft, curvedTube, membrane, part, block } from './close-view-mesh.js?v=r1567-d9fe405364f0';

const f = Object.freeze;
export const CROWN_RELICS = f({
  budget: 250, // triangles a model at most (the model cap is 256)
  // object kind (and dest) -> its models: [frame, open, sealed]; the reliquary's second model is the heart
  gate: f({ cloud: f(['crownSkyGate', 'crownSkyVeil', 'crownSkySeal']), starfield: f(['crownStarDoor', 'crownStarVeil', 'crownStarSeal']) }),
  sling: f(['crownSling']), slingBound: f(['crownSlingBound']), bloom: f(['visceraReliquary', 'visceraHeart']), spentBloom: f(['visceraReliquarySpent']), rest: f(['crownRest']), restLit: f(['crownRestLit']),
  face: Math.PI / 2, // a door's front faces the middle of its crown (crownDoorFacing); +y, the bottom of the map, when that cannot be told
  facing: f({ snap: Math.PI / 4, least: .3 }), // turned in eighths of a turn; a door within `least` tiles of the middle keeps `face`
  heart: f({ lift: 1.12, beatSec: 1.6, beat: .05, turnSec: 24, float: .025, floatSec: 4.2 }),
  glow: f({ crownRestLit: f([.4, .75, .45]), crownSkyVeil: f([.42, .56, .72]), crownStarVeil: f([.5, .36, .72]), visceraHeart: f([.75, .26, .3]), crownSkySeal: f([.3, .34, .4]), crownStarSeal: f([.3, .24, .4]) }),
  colours: f({
    stone: 0x948a76, pillar: 0x857b68, stoneHi: 0xb0a58e, stoneDark: 0x5e564a, lip: 0x5a5246, bark: 0x4e3320, barkDark: 0x33210f, moss: 0x5f7f3a, bronze: 0xa8843e,
    sky: 0x86bfe8, skyMid: 0xc4e5fb, skyCore: 0xffffff, skyRune: 0x9fe4ff, skyWisp: 0xf4fbff, seal: 0x6d675c, sealRune: 0x7d8a96,
    deepStone: 0x5e5866, deepStoneHi: 0x7a7383, deepEdge: 0x3c3742, deepDark: 0x06070d, star: 0xfff0c4, starBlue: 0xbfd8ff, starRune: 0xc58cff,
    altar: 0xbdb6c9, altarHi: 0xe4def0, altarDark: 0x7d768a, gilt: 0xc8a046, bowl: 0x2a0d16, bone: 0xe8e0cc,
    heart: 0x9e1f33, heartHi: 0xc23a4a, vessel: 0x6e1424, vein: 0xff6b8a, tarnish: 0x6e5a34, hollow: 0x0b0608, boneOld: 0xb8ae98, veinDead: 0x4a1a24,
    restStone: 0x8a8272, restHi: 0xa39a88, restMoss: 0x3f5f2c, restRune: 0x6f7a66, restGlow: 0x9dffae,
  }),
});
const C = CROWN_RELICS.colours, TAU = Math.PI * 2;
const lit = (p) => ({ ...p, lit: true });
const spin = (p) => ({ ...p, axialSpin: true });
const tube = (points, color, sides = 4) => part(curvedTube(points, sides), 0, 0, 0, 1, 1, 1, color);
// one-sided faces in the gate's plane (x = const), seen from +x (front) or -x (back): a fan round (y, z)
const fan = (x, y, z, r, n, back = false, rot = 0, squash = 1) => { const out = []; for (let i = 0; i < n; i++) { const a0 = rot + i / n * TAU, a1 = rot + (i + 1) / n * TAU, P = (a) => [x, y + Math.cos(a) * r, z + Math.sin(a) * r * squash];
  out.push(back ? [[x, y, z], P(a1), P(a0)] : [[x, y, z], P(a0), P(a1)]); } return out; };
// a small four-pointed glint (a rune, a star) in the plane x, one-sided; `wide` lies it on its side
const glint = (x, y, z, r, back = false, wide = false) => { const q = wide ? [[x, y, z + r * .3], [x, y + r, z], [x, y, z - r * .3], [x, y - r, z]] : [[x, y, z + r], [x, y + r * .45, z], [x, y, z - r], [x, y - r * .45, z]]; return back ? [[q[0], q[1], q[2]], [q[0], q[2], q[3]]] : [[q[0], q[2], q[1]], [q[0], q[3], q[2]]]; };
// a torus segment ring in the y-z plane (a tube along a circle), `segs` segments
const ringPath = (z0, R, r, segs, from = 0, to = TAU) => { const pts = []; for (let i = 0; i <= segs; i++) { const a = from + (to - from) * i / segs; pts.push([0, Math.cos(a) * R, z0 + Math.sin(a) * R, r]); } return pts; };

// a root wrapped round an upright (a pillar at (cx, cy)): `turns` times round at `R` from its axis, from z0 up to z1, thinning
const wrap = (cx, cy, z0, z1, R, turns, r0, r1, phase, n, color) => tube(Array.from({ length: n }, (_, i) => { const t = i / (n - 1), a = phase + t * turns * TAU;
  return [cx + Math.cos(a) * R, cy + Math.sin(a) * R, z0 + (z1 - z0) * t, r0 + (r1 - r0) * t]; }), color);

// ------------------------------------------------------------------------------------------------ the Sky Gate
const SKY = f({ ringZ: 1.72, ringR: .66, ringT: .09, postY: .62, veilR: .58, gap: f([2.2, 2.62]) }); // gap: where the ring is broken (radians round it, from +y)
function skyGate() { // the ring is broken at its left shoulder (`gap`), the stone held together by the root grown across it
  const G = SKY.gap, P = [
    block(0, 0, .06, .34, .9, .06, C.stoneDark), block(0, 0, .15, .27, .8, .04, C.stone), // the stepped plinth
    part(bevel, 0, -SKY.postY, .86, .15, .15, .66, C.pillar), part(bevel, 0, SKY.postY, .86, .15, .15, .66, C.pillar), // the pillars
    block(0, -SKY.postY, 1.56, .17, .17, .05, C.stoneHi), block(0, SKY.postY, 1.56, .17, .17, .05, C.stoneHi), // their caps
    tube(ringPath(SKY.ringZ, SKY.ringR, SKY.ringT, 9, G[1], G[0] + TAU), C.stone), // the ring, broken
    part(prism(4, .55), 0, 0, SKY.ringZ + SKY.ringR + .1, .13, .16, .11, C.stoneHi), // the keystone
    // bark grown up the pillars, and the root that holds the ring across its break
    wrap(0, -SKY.postY, .14, 1.5, .19, 1.15, .075, .035, .4, 4, C.bark), wrap(0, SKY.postY, .14, 1.35, .19, -.9, .07, .035, 2.2, 4, C.barkDark),
    tube([[.02, -SKY.postY - .1, 1.52, .07], [.1, Math.cos(G[0]) * (SKY.ringR + .05), SKY.ringZ + Math.sin(G[0]) * (SKY.ringR + .05), .06], [.08, Math.cos((G[0] + G[1]) / 2) * (SKY.ringR + .1), SKY.ringZ + Math.sin((G[0] + G[1]) / 2) * (SKY.ringR + .1), .055], [.0, Math.cos(G[1] + .25) * SKY.ringR, SKY.ringZ + Math.sin(G[1] + .25) * SKY.ringR, .04]], C.bark),
  ];
  return P;
}
function skyVeil(open) {
  const z = SKY.ringZ, R = SKY.veilR, out = [
    tube(ringPath(z, R + .02, .045, 9, SKY.gap[1], SKY.gap[0] + TAU), C.lip, 3), // the ring's inner lip, darker, framing the veil (broken with it)
    ...[-1, 1].map((k) => part(prism(6), 0, k * SKY.postY, 1.18, .175, .175, .035, C.bronze)), // a bronze band round each pillar
  ];
  if (open) { // the veil: deep sky at its rim to white at its heart, three cloud wisps each face turning slowly about its middle
    out.push(lit(part(membrane(Array.from({ length: 12 }, (_, i) => [0, Math.cos(i / 12 * TAU) * R, z + Math.sin(i / 12 * TAU) * R])), 0, 0, 0, 1, 1, 1, C.sky)));
    out.push(lit(part([...fan(.01, 0, z, R * .72, 10), ...fan(-.01, 0, z, R * .72, 10, true)], 0, 0, 0, 1, 1, 1, C.skyMid)));
    out.push(lit(part([...fan(.016, 0, z, R * .36, 8), ...fan(-.016, 0, z, R * .36, 8, true)], 0, 0, 0, 1, 1, 1, C.skyCore)));
    for (const side of [1, -1]) { const x = side * .024, w = [];
      for (let k = 0; k < 3; k++) { const a = k / 3 * TAU, arc = (t, r) => [x, Math.cos(a + t) * r, Math.sin(a + t) * r];
        w.push(...membrane([arc(0, R * .82), arc(.5, R * .88), arc(1, R * .8), arc(.95, R * .64), arc(.45, R * .68)])); }
      out.push(spin(lit(part(w, 0, 0, z, 1, 1, 1, C.skyWisp, 0, 0, z)))); }
  } else out.push(block(0, 0, z, .03, R * .72, R, C.seal), part([...fan(.045, 0, z, R * .5, 6), ...fan(-.045, 0, z, R * .5, 6, true)], 0, 0, 0, 1, 1, 1, C.stoneDark)); // sealed: a stone disc, a dead boss in it
  const runes = []; for (let k = 0; k < 6; k++) { const a = (k + .5) / 6 * TAU + .2, y = Math.cos(a) * SKY.ringR, zz = z + Math.sin(a) * SKY.ringR; // six runes round the ring, each face
    runes.push(...glint(SKY.ringT + .005, y, zz, .075), ...glint(-SKY.ringT - .005, y, zz, .075, true)); }
  const R2 = part(runes, 0, 0, 0, 1, 1, 1, open ? C.skyRune : C.sealRune); out.push(open ? lit(R2) : R2);
  return out;
}

// ------------------------------------------------------------------------------------------------ the Star Door
const STAR = f({ pillarY: .5, open: .33, high: 1.6, lintelZ: 1.74 });
function starDoor() {
  const y = STAR.pillarY;
  return [
    block(0, 0, .04, .36, .66, .04, C.deepStone), // the threshold
    block(0, -y, .14, .22, .2, .1, C.deepStoneHi), block(0, y, .14, .22, .2, .1, C.deepStoneHi), // the pillars' plinths
    part(prism(4, .86), 0, -y, .92, .17 * Math.SQRT2, .15 * Math.SQRT2, .7, C.deepStone, 0, 0, .92, 0), part(prism(4, .86), 0, y, .92, .17 * Math.SQRT2, .15 * Math.SQRT2, .7, C.deepStone, 0, 0, .92, 0),
    block(0, -y, 1.6, .2, .19, .05, C.deepStoneHi), block(0, y, 1.6, .2, .19, .05, C.deepStoneHi), // their capitals
    block(0, 0, STAR.lintelZ, .23, .8, .13, C.deepStone), block(.01, 0, 1.92, .26, .88, .05, C.deepStoneHi), // the lintel and its cornice
    block(0, 0, 2.03, .2, .56, .06, C.deepStone), block(0, 0, 2.14, .16, .3, .05, C.deepStoneHi), // the stepped crest
    // roots wrapped round the pillars, and spilling over the lintel's ends down to the wood
    wrap(0, -y, .06, 1.5, .22, 1.4, .08, .035, .3, 5, C.bark),
    wrap(0, y, .06, 1.25, .22, -1.1, .075, .035, 2.6, 4, C.barkDark),
    tube([[.1, -.25, 1.98, .06], [.13, -.84, 1.9, .055], [.18, -.94, 1.3, .04], [.24, -.86, .55, .02]], C.bark),
    tube([[-.05, .3, 2.0, .06], [.0, .86, 1.86, .05], [.14, .92, 1.2, .035], [.22, .8, .7, .015]], C.barkDark),
  ];
}
function starVeil(open) {
  const a = STAR.open, top = STAR.high, zc = .85, y = STAR.pillarY, out = [];
  // the star carved in the lintel, and runes down each pillar's faces: lit while the door is open, dead stone once it is sealed
  const marks = [...glint(.235, 0, STAR.lintelZ, .11), ...glint(.236, 0, STAR.lintelZ, .17, false, true), ...glint(-.235, 0, STAR.lintelZ, .11, true), ...glint(-.236, 0, STAR.lintelZ, .17, true, true)];
  for (const k of [-1, 1]) for (let i = 0; i < 4; i++) { const zz = .42 + i * .3; marks.push(...glint(.185, k * y, zz, .06), ...glint(-.185, k * y, zz, .06, true)); }
  const M = part(marks, 0, 0, 0, 1, 1, 1, open ? C.starRune : C.sealRune); out.push(open ? lit(M) : M);
  // the carving round the opening: a dark moulding proud of the jambs and under the lintel, the opening's head cut to a pointed arch
  // (a spandrel in each upper corner, both faces), and flared bells under the capitals
  out.push(block(.03, -a - .03, top / 2 + .05, .2, .03, top / 2 - .02, C.deepEdge), block(.03, a + .03, top / 2 + .05, .2, .03, top / 2 - .02, C.deepEdge), block(.03, 0, top + .04, .2, a + .06, .035, C.deepEdge));
  const sp = []; for (const k of [-1, 1]) { const arc = (t) => [k * a * (1 - t), top - .38 * Math.cos(t * Math.PI / 2) + .0]; const P = (u, x) => [x, u[0], u[1]], c0 = [k * a, top];
    for (let i = 0; i < 4; i++) { const p0 = arc(i / 4), p1 = arc((i + 1) / 4);
      for (const x of [.035, -.035]) { const tri = [P(c0, x), P(p0, x), P(p1, x)], cr = (tri[1][1] - tri[0][1]) * (tri[2][2] - tri[0][2]) - (tri[1][2] - tri[0][2]) * (tri[2][1] - tri[0][1]); sp.push((cr > 0) === (x > 0) ? tri : [tri[0], tri[2], tri[1]]); } } }
  out.push(part(sp, 0, 0, 0, 1, 1, 1, C.deepStone), ...[-1, 1].map((k) => part(prism(6, 1.45), 0, k * y, 1.5, .13, .13, .05, C.deepStoneHi)));
  if (!open) { out.push(block(0, 0, top / 2 + .04, .05, a, top / 2, C.deepStone), part([...glint(.052, 0, zc + .2, .14), ...glint(-.052, 0, zc + .2, .14, true)], 0, 0, 0, 1, 1, 1, C.sealRune)); return out; }
  const q = (x, back) => back ? [[[x, a, .08], [x, -a, .08], [x, -a, top]], [[x, a, .08], [x, -a, top], [x, a, top]]] : [[[x, -a, .08], [x, a, .08], [x, a, top]], [[x, -a, .08], [x, a, top], [x, -a, top]]];
  out.push(part([...q(.01, false), ...q(-.01, true)], 0, 0, 0, 1, 1, 1, C.deepDark));
  const still = [], turning = [], h = (k, s) => ((Math.sin(k * 12.9898 + s * 78.233) * 43758.5453) % 1 + 1) % 1;
  for (let k = 0; k < 7; k++) { const yy = (h(k, 1) - .5) * a * 1.7, zz = .2 + h(k, 2) * (top - .35), r = .025 + .025 * h(k, 3); still.push(...glint(.02, yy, zz, r), ...glint(-.02, yy, zz, r, true)); }
  for (let k = 0; k < 6; k++) { const ang = k / 6 * TAU + .3, rr = .1 + .17 * h(k, 4), r = .03 + .03 * h(k, 5); turning.push(...glint(.026, Math.cos(ang) * rr, Math.sin(ang) * rr, r), ...glint(-.026, Math.cos(ang) * rr, Math.sin(ang) * rr, r, true)); }
  out.push(lit(part(still, 0, 0, 0, 1, 1, 1, C.star)), spin(lit(part(turning, 0, 0, zc, 1, 1, 1, C.starBlue, 0, 0, zc)))); // the turning ones about the opening's middle
  return out;
}

// ------------------------------------------------------------------------------------------------ the Reliquary of Divine Viscera
function reliquary(spent = false) { // spent (its heart gathered): the gilt tarnished, the hollow black, one rib snapped, the veins dark
  const P = [
    part(prism(8), 0, 0, .07, .46, .46, .07, C.altarDark), part(prism(8), 0, 0, .19, .37, .37, .05, C.altar), // the stepped plinth
    part(verticalLoft([[0, .15, .24], [0, .08, .44], [0, .1, .6], [0, .17, .72]], 6), 0, 0, 0, 1, 1, 1, spent ? C.altar : C.altarHi, 0, 0, 0, 0, true), // the waisted stem
    part(verticalLoft([[0, .17, .72], [0, .29, .8], [0, .33, .88]], 8), 0, 0, 0, 1, 1, 1, spent ? C.tarnish : C.gilt, 0, 0, 0, 0, true), // the gilt bowl
    part(Array.from({ length: 8 }, (_, i) => { const a0 = (i + .5) / 8 * TAU, a1 = (i + 1.5) / 8 * TAU; return [[0, 0, .8], [Math.cos(a0) * .32, Math.sin(a0) * .32, .875], [Math.cos(a1) * .32, Math.sin(a1) * .32, .875]]; }), 0, 0, 0, 1, 1, 1, spent ? C.hollow : C.bowl), // its dark hollow
  ];
  for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + TAU / 8, c = Math.cos(a), s = Math.sin(a), t = -s * .12, u = c * .12, pts = [[c * .3, s * .3, .86, .035], [c * .36 + t, s * .36 + u, 1.12, .03], [c * .25 + t * 1.6, s * .25 + u * 1.6, 1.4, .022], [c * .07 + t * 1.4, s * .07 + u * 1.4, 1.5, .01]]; // four bone ribs curling up and in round the heart
    P.push(tube(spent && k === 1 ? pts.slice(0, 2) : pts, spent ? C.boneOld : C.bone, 3)); }
  const veins = []; for (let k = 0; k < 3; k++) { const a = k / 3 * TAU + .4, c = Math.cos(a), s = Math.sin(a);
    veins.push(...curvedTube([[c * .17, s * .17, .74, .016], [c * .1 + s * .03, s * .1 - c * .03, .5, .014], [c * .16 - s * .04, s * .16 + c * .04, .25, .01]], 3)); }
  const V = part(veins, 0, 0, 0, 1, 1, 1, spent ? C.veinDead : C.vein); P.push(spent ? V : lit(V)); // veins of light down the stem; dark once spent
  return P;
}
// ------------------------------------------------------------------------------------------------ the Crown Rest
// The great tree's Crown Rest (game.ts touchCrownRest; not a keep's or an arcology's Rest): a sunken ring of carved stone, its floor
// moss, six worn standing stones round it each with a leaf-rune on its face, runes cut round the ring's top. Lit (the active rest
// point): the runes glow green and a mote of light hangs over each stone. It shares its tile with a risen rite tree's bloom, so its
// middle is left open at the floor: the reliquary stands in the ring, inside the stones.
const REST = f({ outer: .62, inner: .5, high: .1, stone: .56, stones: 6 });
function crownRest(lit) {
  const R = REST, n = 12, ring = (r, z) => Array.from({ length: n }, (_, i) => { const a = (i + .5) / n * TAU; return [Math.cos(a) * r, Math.sin(a) * r, z]; });
  const o0 = ring(R.outer, 0), o1 = ring(R.outer * .94, R.high), i0 = ring(R.inner, .01), i1 = ring(R.inner * 1.03, R.high), wall = [], top = [], floor = [];
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; wall.push([o0[i], o0[j], o1[j]], [o0[i], o1[j], o1[i]], [i0[j], i0[i], i1[i]], [i0[j], i1[i], i1[j]]); top.push([o1[i], o1[j], i1[j]], [o1[i], i1[j], i1[i]]); floor.push([[0, 0, .012], [i0[i][0], i0[i][1], .012], [i0[j][0], i0[j][1], .012]]); }
  const P = [part(wall, 0, 0, 0, 1, 1, 1, C.restStone), part(top, 0, 0, 0, 1, 1, 1, C.restHi), part(floor, 0, 0, 0, 1, 1, 1, C.restMoss)];
  const runes = [], motes = [];
  for (let k = 0; k < R.stones; k++) { const a = k / R.stones * TAU + TAU / 12, c = Math.cos(a), s = Math.sin(a), h = .3 + .08 * ((k * 7) % 3) / 2;
    P.push(part(prism(4, .6), c * R.stone, s * R.stone, R.high + h / 2, .07, .07, h / 2, k % 2 ? C.restStone : C.restHi, 0, c * R.stone, R.high + h / 2, (k % 3 - 1) * .08)); // a worn standing stone, leaning a little
    const fx = c * (R.stone + .052), fy = s * (R.stone + .052), zz = R.high + h * .55; // a leaf-rune on its outer face
    runes.push([[fx, fy, zz + .06], [fx - s * .025, fy + c * .025, zz], [fx, fy, zz - .05]], [[fx, fy, zz + .06], [fx, fy, zz - .05], [fx + s * .025, fy - c * .025, zz]]);
    if (lit) motes.push(...ellipsoid(4, 1).map((t) => t.map(([x, y, z]) => [c * R.stone + x * .035, s * R.stone + y * .035, R.high + h + .16 + z * .035]))); }
  for (let k = 0; k < 12; k++) { const a = (k + .5) / 12 * TAU, c = Math.cos(a), s = Math.sin(a), r = (R.outer * .94 + R.inner * 1.03) / 2, z = R.high + .004; // runes round the ring's top
    runes.push([[c * (r - .035), s * (r - .035), z], [c * r - s * .018, s * r + c * .018, z], [c * (r + .035), s * (r + .035), z]], [[c * (r - .035), s * (r - .035), z], [c * (r + .035), s * (r + .035), z], [c * r + s * .018, s * r - c * .018, z]]); }
  const RU = part(runes, 0, 0, 0, 1, 1, 1, lit ? C.restGlow : C.restRune); P.push(lit ? { ...RU, lit: true } : RU);
  if (lit) P.push({ ...part(motes, 0, 0, 0, 1, 1, 1, C.restGlow), lit: true });
  return P;
}
function visceraHeart() { // centred on its own middle, so it beats and turns about it (crownRelicPose lifts it over the bowl)
  const P = [
    part(ellipsoid(8, 3), 0, 0, -.02, .16, .14, .17, C.heart, 0, 0, 0, 0, true),
    part(ellipsoid(6, 2), .05, -.07, .1, .09, .085, .09, C.heartHi, 0, 0, 0, 0, true), part(ellipsoid(6, 2), -.04, .08, .08, .085, .08, .1, C.heartHi, 0, 0, 0, 0, true),
    tube([[.02, -.04, .12, .05], [.04, -.05, .24, .04], [.1, -.02, .3, .03]], C.vessel), tube([[-.03, .05, .13, .045], [-.06, .08, .25, .035], [-.02, .14, .3, .025]], C.vessel),
    tube([[-.05, -.06, .1, .04], [-.1, -.1, .2, .03], [-.16, -.08, .24, .02]], C.vessel),
  ];
  const veins = []; for (let k = 0; k < 3; k++) { const a = k / 3 * TAU, c = Math.cos(a), s = Math.sin(a);
    veins.push(...curvedTube([[c * .15, s * .13, .08, .014], [c * .17, s * .15, -.02, .016], [c * .13 - s * .05, s * .12 + c * .05, -.12, .012], [c * .06, s * .06, -.17, .008]], 3)); }
  P.push(lit(part(veins, 0, 0, 0, 1, 1, 1, C.vein)));
  return P;
}

// The Crown Sling (crown-sling.ts; 2026-12-30): a living bough grown out of the crown's wood, a knot of roots at its foot. Loosable,
// it arches up and back over itself with a cupped leaf at its tip, held by a vine tether to a root peg in front, vine wound up its
// length. Bound (before the Watcher is faced), it is hauled right down to the peg, the tether doubled and knotted, the leaf folded shut.
// It faces the crown's middle (crownDoorFacing), the leaf toward it: +x is its front.
const SLING = f({ bark: 0x5a3b22, barkHi: 0x8a6238, barkDark: 0x3a2414, vine: 0x4f8a32, leaf: 0x5fae3e, leafDark: 0x2f6a24, knot: 0x2f4a1e, peg: 0x4a3220 });
const bez = (a, c, b, t) => { const u = 1 - t; return [u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1], u * u * a[2] + 2 * u * t * c[2] + t * t * b[2]]; };
function crownSling(bound) {
  const S = SLING, base = [-.08, 0, .02], ctl = bound ? [-.2, 0, .75] : [-.62, 0, 1.75], tip = bound ? [.3, 0, .36] : [.14, 0, 1.36], peg = [.42, 0, 0];
  const bough = Array.from({ length: 7 }, (_, i) => { const t = i / 6, q = bez(base, ctl, tip, t); return [q[0], q[1], q[2], .085 - .05 * t]; });
  const P = [
    part(ellipsoid(5, 2), -.08, 0, .03, .2, .17, .07, S.barkDark), // the knot of roots it grows from
    tube([[-.08, 0, .04, .05], [.06, .12, .02, .035], [.18, .2, -.01, .02]], S.barkDark, 3), tube([[-.08, 0, .04, .05], [-.2, -.12, .02, .035], [-.3, -.18, -.01, .02]], S.barkDark, 3),
    tube([[-.08, 0, .04, .05], [-.22, .1, .02, .035], [-.34, .14, -.01, .02]], S.barkDark, 3),
    tube(bough, S.bark, 4), // the bough
    part(prism(4, .6), peg[0], 0, .08, .045, .045, .08, S.peg), // the root peg
  ];
  const vine = Array.from({ length: 10 }, (_, i) => { const t = .08 + i / 9 * .84, q = bez(base, ctl, tip, t), a = t * (bound ? 5 : 3) * TAU, r = .1 - .05 * t; return [q[0] + Math.cos(a) * r * .3, q[1] + Math.sin(a) * r, q[2] + Math.cos(a) * r * .7, .016]; });
  P.push(tube(vine, S.vine, 3)); // vine wound up its length
  const sag = [(tip[0] + peg[0]) / 2 + .05, 0, (tip[2] + .16) / 2 - .05];
  P.push(tube([[tip[0], .02, tip[2], .014], [sag[0], .02, sag[2], .014], [peg[0], .02, .16, .014]], S.vine, 3)); // the tether, tip to peg
  if (bound) {
    P.push(tube([[tip[0], -.03, tip[2] - .02, .014], [sag[0] + .03, -.03, sag[2] - .02, .014], [peg[0], -.03, .13, .014]], S.vine, 3)); // doubled
    P.push(part(ellipsoid(4, 1), peg[0], 0, .17, .05, .05, .045, S.knot), part(ellipsoid(4, 1), sag[0], 0, sag[2], .04, .04, .035, S.knot)); // knotted
    P.push(part(ellipsoid(6, 2), tip[0], 0, tip[2] + .03, .15, .05, .06, S.leafDark), part(ellipsoid(4, 1), tip[0], 0, tip[2] + .06, .04, .07, .03, S.knot)); // the leaf folded and tied shut
  } else {
    P.push(part(ellipsoid(7, 2), tip[0] + .06, 0, tip[2] + .02, .3, .22, .07, S.leaf, 0, tip[0], tip[2], -.18)); // the cupped leaf
    P.push(part(ellipsoid(6, 1), tip[0] + .06, 0, tip[2] + .07, .21, .15, .025, S.leafDark, 0, tip[0], tip[2], -.18)); // its hollow
  }
  return P;
}
export const CLOSE_VIEW_CROWN_RELIC_MODELS = f({
  crownSkyGate: skyGate(), crownSkyVeil: skyVeil(true), crownSkySeal: skyVeil(false),
  crownStarDoor: starDoor(), crownStarVeil: starVeil(true), crownStarSeal: starVeil(false),
  visceraReliquary: reliquary(), visceraHeart: visceraHeart(), visceraReliquarySpent: reliquary(true), crownRest: crownRest(false), crownRestLit: crownRest(true), crownSling: crownSling(false), crownSlingBound: crownSling(true),
});
export const CROWN_RELIC_KINDS = f(Object.keys(CLOSE_VIEW_CROWN_RELIC_MODELS));
export const crownRelicTriangles = (kind) => (CLOSE_VIEW_CROWN_RELIC_MODELS[kind] || []).reduce((n, p) => n + p.mesh.length / MESH_FLOATS / 3, 0);
// The models an object on the crown stands as (frame first), or null: a crown door by where it leads (its veil while it is open, sealed
// otherwise), the bloom as its reliquary and heart (a gathered one, `spent`, its empty reliquary), a great tree's Crown Rest as its ring
// of stones (`lit`: it is the active rest point). Pure.
export function crownRelicModels(o, lit = false, bound = false) {
  if (!o || typeof o !== 'object') return null;
  if (o.kind === 'crownSling') return bound ? CROWN_RELICS.slingBound : CROWN_RELICS.sling; // the Crown Sling (crown-sling.ts): bound until the Watcher is faced
  if (o.kind === 'canopyGate') { const G = CROWN_RELICS.gate[o.dest === 'starfield' ? 'starfield' : 'cloud']; return [G[0], o.state === 'open' ? G[1] : G[2]]; }
  if (o.kind === 'visceraBloom') return o.state === 'spent' ? CROWN_RELICS.spentBloom : CROWN_RELICS.bloom;
  if (o.kind === 'crownRest' && !o.keepRest) return lit ? CROWN_RELICS.restLit : CROWN_RELICS.rest;
  if (o.kind === 'groveRest') return o.state === 'lit' ? CROWN_RELICS.restLit : CROWN_RELICS.rest; // a Grove Ascent's lantern rest (grove-ascent.ts): the ring, lit once reached
  return null;
}
// A crown relic model's pose this frame: { lift, yaw, scale } (as close-view.ts closeViewPropPose). The doors face `face` (crownDoorFacing); the heart
// floats `heart.lift` over its plinth, turns once in `turnSec`, beats (a soft double beat) and drifts a little; still when `reduce`.
export function crownRelicPose(kind, o, now, reduce = false, face = CROWN_RELICS.face) {
  if (kind !== 'visceraHeart') return { lift: 0, yaw: CROWN_RELICS.gate.cloud.includes(kind) || CROWN_RELICS.gate.starfield.includes(kind) || kind === 'crownSling' || kind === 'crownSlingBound' ? face : 0, scale: 1 };
  const H = CROWN_RELICS.heart; if (reduce) return { lift: H.lift, yaw: 0, scale: 1 };
  const t = (Number(now) || 0) / 1000, b = (t / H.beatSec) % 1, beat = Math.exp(-Math.pow((b - .1) / .06, 2)) + .6 * Math.exp(-Math.pow((b - .3) / .06, 2));
  return { lift: H.lift + H.float * Math.sin(t / H.floatSec * TAU), yaw: t / H.turnSec * TAU, scale: 1 + H.beat * beat };
}
// Tim, 2026-12-24 ("face the centre"): the way a crown door's front faces, as a yaw (the model's +x turned to it): toward the middle of
// the crown it stands on (the mean of the crown's tiles, canopyTrunk at map.canopy.top), in eighths of a turn; `face` when the map has
// no crown or the door stands within `facing.least` of its middle. Pure and deterministic per tree; worked out once a map and door.
const FACING = new WeakMap();
export function crownDoorFacing(map, o) {
  const F = CROWN_RELICS.facing, top = map?.canopy?.top; if (!o || !Array.isArray(map?.tiles) || !Number.isFinite(top)) return CROWN_RELICS.face;
  let byDoor = FACING.get(map); if (!byDoor) FACING.set(map, (byDoor = new Map())); const key = `${o.x},${o.y}`; if (byDoor.has(key)) return byDoor.get(key);
  let sx = 0, sy = 0, n = 0; for (const t of map.tiles) if (t && t.kind === 'canopyTrunk' && t.elev === top) { sx += t.x + .5; sy += t.y + .5; n++; }
  let yaw = CROWN_RELICS.face; if (n) { const dx = sx / n - (Number(o.x) + .5), dy = sy / n - (Number(o.y) + .5); if (Math.hypot(dx, dy) >= F.least) yaw = Math.round(Math.atan2(dy, dx) / F.snap) * F.snap; }
  byDoor.set(key, yaw); return yaw;
}
