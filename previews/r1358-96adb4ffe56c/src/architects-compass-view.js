// The Architect's Compass's presentation (architects-compass.ts holds the rules). Presentation only: bake-once meshes, fixed pools
// of effect slots and depth-sorted draw records, the Standard View's canvas drawing and the hero's pose clock. Nothing here
// allocates per frame.
//
// THE COMPASS: an original drafting compass of brass and dark stone, held reverse-grip like a karambit: a brass ring at the hinge
// for her finger, a short stone head with a teal inlay over it, and below the fist two legs: a straight steel needle and a long
// brass leg curved forward into a hook (the karambit's blade). Close View draws it in the right hand (CLOSE_VIEW_HELD_GEAR); the
// Standard View draws it at the hand on the same key poses.
// THE POSES (both views, from one table, COMPASS_LOOK.moves): a tap is a backhand draw on a figure-eight (tap-a and tap-b loop
// opposite ways), always resolving into the upward slicing raise as the block erupts (tap-b adds a short downward
// follow-through); the Tile Volley a sharp outward backhand fling; the Great Spire a two-handed upward heave from a half crouch;
// the full release a deep crouch then a whole-body upward sweep; the held charge sinks her lower as the bands pass.
// EFFECTS: blocks (stone, a brass-ruled top tile that spins when awakened), the spire (three stacked stones, or Earth Mother's
// tree of stone and leaf), flying tiles, the upheaval's heaving tiles, the Engine Worm (ceramic plates over sinew, ribs and
// cables, a glowing core; overgrown with moss and roots under Earth Mother), its sweeping beam, the cables' and roots' snaking
// lines, seeds, rocks, briars and flashes. Reduced motion keeps every form, still.
import { ARCHITECTS_COMPASS as C, wormPhase, wormPoint, wormBeamAngle, cablePoint, compassLift, compassBands } from './architects-compass.js?v=r1358-96adb4ffe56c';
import { chargeRingSpec, ringFromBands, drawChargeRing, windowOf, CHARGE_RING_PASS } from './charge-ring.js?v=r1358-96adb4ffe56c'; // the shared charge ring (2026-12-16)
import { LIFT_PER_LEVEL } from './landscape.js?v=r1358-96adb4ffe56c';

const f = Object.freeze;
export const COMPASS_LOOK = f({
  brass: 0xc9a24a, brassDark: 0x7d6228, steel: 0xb9c2c8, stone: 0x6f675d, stoneLight: 0x9a9083, stoneTop: 0x857b6e, inlay: 0x6fe3cf, mortar: 0x3e3832,
  bark: 0x5a4632, leaf: 0x4f8a3a, leafLight: 0x79b250, moss: 0x6f9a48, thorn: 0x3d2a1c, seed: 0xc8a050,
  sinew: 0x7a2e3a, plate: 0xd8cfb8, rib: 0x9a8a7a, cable: 0x2b2b30, core: 0xffb347, beam: 0xffd38a, root: 0x5d3a22,
  css: f({ brass: '#c9a24a', brassDark: '#7d6228', steel: '#b9c2c8', stone: '#6f675d', stoneLight: '#9a9083', stoneTop: '#857b6e', stoneDark: '#4a443c', inlay: '#6fe3cf', mortar: '#3e3832',
    bark: '#5a4632', leaf: '#4f8a3a', leafLight: '#79b250', moss: '#6f9a48', thorn: '#3d2a1c', seed: '#c8a050', briar: '#5d3a22',
    sinew: '#7a2e3a', sinewDark: '#4a1a22', plate: '#e6dfcc', plateEdge: '#9c9480', rib: '#9a8a7a', cable: '#2b2b30', cableHi: '#6c6c78', core: '#ffb347', coreHot: '#fff1c4', beam: '#ffd38a', beamCore: '#fffbe8', root: '#5d3a22', dust: '#a89a86' }),
  // Key poses (shoulder-relative, in arm reaches: side out (+ the weapon side), up, forward) at fractions `at` of the move.
  // two: the other hand's share of the same target (the heave and the sweep are two-handed); crouch: plantedCrouch's depth;
  // lean: the chest (+ forward). Shared by close-view-hero.ts compassPose and the Standard View's hand.
  moves: f({
    'tap-a': f({ keys: f([f([0, -.35, -.55, .45]), f([.3, .55, -.3, .7]), f([.62, .35, .9, .55]), f([1, .3, .55, .6])]), two: 0, crouch: .12, lean: .08 }),
    'tap-b': f({ keys: f([f([0, .7, .2, .6]), f([.28, -.25, -.5, .55]), f([.6, .3, .9, .55]), f([.8, .3, .15, .75]), f([1, .3, .25, .7])]), two: 0, crouch: .15, lean: .1 }),
    volley: f({ keys: f([f([0, -.45, .15, .3]), f([.35, -.5, .2, .35]), f([.6, .95, .3, .55]), f([1, .85, .25, .6])]), two: 0, crouch: .05, lean: .05 }),
    spire: f({ keys: f([f([0, .15, -.6, .55]), f([.35, .15, -.65, .6]), f([.7, .25, .95, .4]), f([1, .25, .9, .4])]), two: 1, crouch: .55, lean: -.12, crouchEnd: .45 }),
    full: f({ keys: f([f([0, .2, -.75, .5]), f([.3, .2, -.8, .55]), f([.75, .35, 1, .25]), f([1, .35, .95, .25])]), two: 1, crouch: 1, lean: -.2, crouchEnd: .4 }),
    charge: f({ keys: f([f([0, .2, -.55, .5]), f([1, .2, -.6, .5])]), two: .6, crouch: .35, lean: .1 }),
  }),
  std: f({ crouch: .34, lean: .26, hand: f([.36, .5]) }), // Standard View: the squash at full crouch, the lean (radians), the hand's reach (tiles: side, up)
  fx: f({ slots: 96, reduced: 64, budget: f({ full: 2600, balanced: 1700, low: 900 }), cableSegs: 5, wormSegs: 10, wormSegsLow: 6, heave: 14,
    // The worm's look (tiles): `radius` the body at the head end, tapering to `tail` × it; `dip` how far under the floor a segment
    // starts before it breaks the surface; `sway` the spine's vertical undulation; `jaw` the mandibles' opening (radians).
    worm: f({ radius: .42, tail: .45, dip: .9, sway: .12, swayHz: 1.6, jaw: .55, collapseLag: .5 }),
    beam: f({ core: .07, shell: .19, glow: f([.9, .5, .28, .14]), alpha: f([.1, .14, .2, .5]) }) }),
  closeViewDy: .37,
});
const L = COMPASS_LOOK, K = L.css;
const rgb = (h) => [(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255];
const clamp = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, Number.isFinite(x) ? x : lo));
const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };

// ---------------------------------------------------------------- the pose clock (both views)
// Writes the hand's key pose for `move` at fraction `u` into `out` ([side, up, forward], two, crouch, lean); no allocation.
const POSE = { side: 0, up: 0, fwd: 0, two: 0, crouch: 0, lean: 0, on: false };
export function compassPoseAt(move, u, charge = 0, out = POSE) {
  const m = L.moves[move]; out.on = !!m; if (!m) { out.side = out.up = out.fwd = out.two = out.crouch = out.lean = 0; return out; }
  const k = m.keys, t = clamp(u); let i = 1; while (i < k.length - 1 && k[i][0] < t) i++;
  const a = k[i - 1], b = k[i], w = smooth((t - a[0]) / Math.max(1e-6, b[0] - a[0]));
  out.side = a[1] + (b[1] - a[1]) * w; out.up = a[2] + (b[2] - a[2]) * w; out.fwd = a[3] + (b[3] - a[3]) * w; out.two = m.two;
  const end = m.crouchEnd ?? 1; // the crouch sinks in over the first part of the move and rises out of it by `end`
  out.crouch = m.crouch * (move === 'charge' ? .4 + .6 * clamp(charge) : t < end ? smooth(t / Math.max(.05, end * .6)) * (1 - smooth((t - end * .6) / Math.max(.05, end * .4))) : 0);
  out.lean = m.lean * (move === 'charge' ? 1 : Math.sin(Math.PI * t)); return out;
}
// The Wayfarer's compass pose now: the move from her attack visual (or the held charge), its fraction and the charge (0..1).
const NOW = { move: '', u: 0, charge: 0 };
export function compassMoveNow(game, nowMs = NaN, out = NOW) {
  out.move = ''; out.u = 0; out.charge = 0; const p = game?.player, v = p?.attackVisual, now = Number.isFinite(nowMs) ? nowMs : Number(game?.lastUpdateNow) || 0;
  const h = game?.compass?.hold; if (h && h.elapsed > C.hold.grace) { out.move = 'charge'; out.charge = clamp((h.elapsed - C.hold.grace) / (game.compass.armed ? C.bands.full : C.bands.small + .4)); return out; }
  if (v?.weaponKind !== 'architects-compass' || !(now < (p.attackUntil || 0))) return out;
  const dur = Math.max(1, Number(v.durationMs) || (p.attackUntil - (v.startedAt || now)) || 400), start = Number.isFinite(v.startedAt) ? v.startedAt : p.attackUntil - dur;
  out.move = v.compassMove === 'charge' ? '' : String(v.compassMove || ''); out.u = clamp((now - start) / dur); return out;
}

// ---------------------------------------------------------------- bake-once meshes (9 floats a vertex: position, normal, rgb)
function tri(out, a, b, c, col) { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz); if (!(l > 1e-12)) return; nx /= l; ny /= l; nz /= l;
  const k = rgb(col); for (const p of [a, b, c]) out.push(p[0], p[1], p[2], nx, ny, nz, k[0], k[1], k[2]); }
const quad = (o, a, b, c, d, col) => { tri(o, a, b, c, col); tri(o, a, c, d, col); };
// An axis-aligned box [x0,x1]×[y0,y1]×[z0,z1], outward wound; `top` false leaves the top open.
function box(o, x0, x1, y0, y1, z0, z1, col, topCol = col, top = true) {
  quad(o, [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], col); quad(o, [x1, y1, z0], [x0, y1, z0], [x0, y1, z1], [x1, y1, z1], col);
  quad(o, [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], col); quad(o, [x0, y1, z0], [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], col);
  if (top) quad(o, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], topCol);
}
// A tapered square column from half-width a at z0 to b at z1.
function taper(o, a, b, z0, z1, col, topCol = col) {
  const P = (h, z) => [[-h, -h, z], [h, -h, z], [h, h, z], [-h, h, z]], A = P(a, z0), B = P(b, z1);
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; quad(o, A[i], A[j], B[j], B[i], col); } quad(o, B[0], B[1], B[2], B[3], topCol);
}
function gem(o, col, w, h, z = 0) { const P = [[w, 0, z], [0, w, z], [-w, 0, z], [0, -w, z]], top = [0, 0, z + h], bot = [0, 0, z - h]; for (let i = 0; i < 4; i++) { tri(o, P[i], P[(i + 1) % 4], top, col); tri(o, P[(i + 1) % 4], P[i], bot, col); } }
// A 4-sided rod along +x from 0 to 1 (half-width w, half-height t), no caps.
function rod(o, w, t, col) { const R = (x) => [[x, -w, 0], [x, 0, t], [x, w, 0], [x, 0, -t]], A = R(0), B = R(1); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; quad(o, A[i], B[i], B[j], A[j], col); } }
const mesh = (list) => ({ mesh: Float32Array.from(list), px: 0, py: 0, pz: 0, swing: 0 });

// The compass in recipe space (the hero's held gear: grip at (.17, -.25, .79), +Z up the fist). Reverse grip: the legs hang
// below the fist (-Z), the curved brass leg hooking forward (+X) like a karambit's blade.
function compassParts() { // 92 triangles (inside the 96 of held gear)
  const X = .17, Y = -.25, Z = .79, brass = [], stone = [], steel = [];
  // A 4-sided rod from p to q, half-width w (8 triangles, no caps).
  const seg = (o, p, q, w, col) => { const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l = Math.hypot(...d), t = d.map((v) => v / l), u = Math.abs(t[1]) < .9 ? [0, 1, 0] : [1, 0, 0];
    const dot = u[0] * t[0] + u[1] * t[1] + u[2] * t[2], n0 = [u[0] - t[0] * dot, u[1] - t[1] * dot, u[2] - t[2] * dot], nl = Math.hypot(...n0), n = n0.map((v) => v / nl), b = [t[1] * n[2] - t[2] * n[1], t[2] * n[0] - t[0] * n[2], t[0] * n[1] - t[1] * n[0]];
    const R = (c) => [0, 1, 2, 3].map((i) => { const a = i * Math.PI / 2, cs = Math.cos(a) * w, sn = Math.sin(a) * w; return [c[0] + n[0] * cs + b[0] * sn, c[1] + n[1] * cs + b[1] * sn, c[2] + n[2] * cs + b[2] * sn]; });
    const A = R(p), B = R(q); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; quad(o, A[i], A[j], B[j], B[i], col); } };
  const ring = (a) => [X + Math.cos(a) * .07, Y, Z + .11 + Math.sin(a) * .07]; // the finger ring at the hinge: a brass diamond
  for (let i = 0; i < 4; i++) seg(brass, ring(i * Math.PI / 2), ring((i + 1) * Math.PI / 2), .014, L.brass);
  box(stone, X - .045, X + .045, Y - .04, Y + .04, Z - .09, Z + .04, L.stone, L.inlay); // the stone head in the fist, its teal inlay on top
  seg(steel, [X - .02, Y, Z - .09], [X - .02, Y, Z - .6], .011, L.steel); gem(steel, L.steel, .012, .05, Z - .64); // the needle leg
  const P = (u) => [X + .02 + .22 * u * u * u, Y, Z - .09 - .56 * u + .24 * u * u * u * u]; // the curved brass leg: a karambit's hook, forward
  for (let i = 0; i < 4; i++) seg(brass, P(i / 4), P((i + 1) / 4), .026 * (1 - .45 * (i + 1) / 4), i === 3 ? L.steel : L.brass);
  return f([mesh(brass), mesh(stone), mesh(steel)]);
}
export const COMPASS_HERO_GEAR = compassParts();

// The cairn (a prop: architects-compass-find.ts): three stacked stones with the compass laid on top.
export const COMPASS_CAIRN_MODEL = (() => { const a = [], b = [], c = [];
  box(a, -.3, .3, -.24, .24, 0, .18, L.stone, L.stoneTop); box(b, -.22, .2, -.18, .2, .18, .34, L.stoneLight, L.stoneTop); box(c, -.14, .14, -.12, .12, .34, .46, L.stone, L.stoneTop);
  gem(c, L.inlay, .05, .07, .56); box(c, -.2, .2, -.02, .02, .47, .5, L.brass);
  return f([mesh(a), mesh(b), mesh(c)]); })();

// ---------------------------------------------------------------- effect forms (local: +x forward, +z up; unit tiles; sz scales height)
function blockForm() { const o = []; box(o, -.44, .44, -.44, .44, 0, 1, L.stone, L.stoneTop);
  for (const z of [.33, .66]) box(o, -.445, .445, -.445, .445, z - .015, z + .015, L.mortar, L.mortar, false); return o; } // 30 + 16
function topForm() { const o = []; box(o, -.4, .4, -.4, .4, 0, .12, L.stoneLight, L.stoneTop); box(o, -.3, .3, -.02, .02, .12, .135, L.brass); box(o, -.02, .02, -.3, .3, .12, .135, L.brass); gem(o, L.inlay, .05, .03, .14); return o; }
// The spire's body (stretched to its height; strata bands and dark cracks read at any stretch) and its crown (uniform scale: a
// broad cap she stands on, a ring of jagged teeth, a teal inlay), so a three-level spire never looks like a stretched stake.
function spireForm() { const o = [], bands = [[0, .2, .46, .42, L.stone], [.2, .34, .42, .4, L.mortar], [.34, .56, .4, .36, L.stoneLight], [.56, .66, .36, .35, L.mortar], [.66, .86, .35, .31, L.stone], [.86, 1, .31, .3, L.stoneLight]];
  for (const [z0, z1, a, b, c] of bands) taper(o, a, b, z0, z1, c, L.stoneTop);
  for (const [x, y, z0, z1] of [[.44, -.1, .05, .3], [-.41, .15, .38, .62], [.1, .38, .7, .95], [-.2, -.39, .12, .5]]) { const nx = Math.sign(x) * (Math.abs(x) > Math.abs(y) ? 1 : 0), ny = nx ? 0 : Math.sign(y); // cracks
    quad(o, [x + nx * .012 - ny * .02, y + ny * .012 + nx * .02, z0], [x + nx * .012 + ny * .02, y + ny * .012 - nx * .02, z0], [x + nx * .012 + ny * .01, y + ny * .012 - nx * .01, z1], [x + nx * .012 - ny * .01, y + ny * .012 + nx * .01, z1], L.mortar); }
  return o; }
function crownForm() { const o = []; taper(o, .34, .4, -.08, .06, L.stoneTop, L.stoneTop); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3, c = Math.cos(a) * .36, d = Math.sin(a) * .36; tri(o, [c - d * .25, d + c * .25, .06], [c + d * .25, d - c * .25, .06], [c * 1.05, d * 1.05, .2 + .06 * (i % 2)], L.stone); tri(o, [c + d * .25, d - c * .25, .06], [c - d * .25, d + c * .25, .06], [c * .9, d * .9, .18], L.stoneLight); }
  box(o, -.07, .07, -.07, .07, .06, .08, L.inlay); return o; }
function trunkForm() { const o = []; taper(o, .3, .2, 0, .5, L.bark); taper(o, .2, .14, .5, 1, L.bark, L.leaf);
  for (const [a, r] of [[.4, .5], [2.5, .62], [4.4, .44]]) { const c = Math.cos(a), d = Math.sin(a); quad(o, [c * .05, d * .05, r], [c * .1, d * .1, r - .05], [c * .38, d * .38, r + .12], [c * .32, d * .32, r + .17], L.bark); } return o; } // limbs
// The canopy: a ring of leaf masses round an open middle (her footing on the crown stays clear), proportioned to the tile, not the height.
function canopyForm() { const o = []; for (let i = 0; i < 7; i++) { const a = i * Math.PI * 2 / 7, R = .62, x = Math.cos(a) * R, y = Math.sin(a) * R, r = .3 + .06 * (i % 3), z = .05 * (i % 2), c = i % 3 === 0 ? L.leafLight : i % 3 === 1 ? L.leaf : L.moss;
    const P = [[x + r, y, z], [x, y + r, z], [x - r, y, z], [x, y - r, z]], top = [x, y, z + r * .8], bot = [x, y, z - r * .45]; for (let k = 0; k < 4; k++) { tri(o, P[k], P[(k + 1) % 4], top, c); tri(o, P[(k + 1) % 4], P[k], bot, c); } }
  taper(o, .28, .24, -.05, .02, L.bark, L.moss); return o; }
function tileForm() { const o = []; box(o, -.32, .32, -.32, .32, -.05, .05, L.stoneLight, L.stoneTop); box(o, -.24, .24, -.015, .015, .05, .06, L.brass); return o; }
// A worm segment along +x (-.5 to .5), round in y and z (radius .5 before scale): a hexagonal loft of sinew, bulging in the
// middle and pinched at both ends so the joints read; a rib band; a ceramic dorsal plate arched over it; a cable down each flank.
const ringAt = (x, r, n = 6, phase = 0) => { const out = []; for (let i = 0; i < n; i++) { const a = phase + i * Math.PI * 2 / n; out.push([x, Math.cos(a) * r, Math.sin(a) * r]); } return out; };
function loftX(o, stations, n, cols) { for (let i = 1; i < stations.length; i++) { const A = ringAt(stations[i - 1][0], stations[i - 1][1], n), B = ringAt(stations[i][0], stations[i][1], n); for (let k = 0; k < n; k++) { const m = (k + 1) % n; quad(o, A[k], B[k], B[m], A[m], cols[i - 1]); } } }
function segmentForm() { const o = []; loftX(o, [[-.5, .26], [-.3, .47], [.1, .5], [.36, .44], [.5, .26]], 8, [L.sinew, L.rib, L.sinew, L.rib]);
  for (let k = 0; k < 3; k++) { const y0 = -.3 + k * .2, y1 = y0 + .2, z = (y) => .47 + .08 * Math.sqrt(Math.max(0, 1 - (y / .3) * (y / .3))); quad(o, [-.28, y0, z(y0)], [-.28, y1, z(y1)], [.3, y1, z(y1) - .02], [.3, y0, z(y0) - .02], L.plate); } // the plate: a narrow dorsal shield, the ribbed sinew showing round it
  for (const side of [-1, 1]) { const y = side * .5, A = ringAt(-.5, .045, 4).map((p) => [p[0], p[1] + y, p[2] + .02]), B = ringAt(.5, .045, 4).map((p) => [p[0], p[1] + y, p[2] + .02]); for (let k = 0; k < 4; k++) { const m = (k + 1) % 4; quad(o, A[k], B[k], B[m], A[m], L.cable); } } // flank cables
  return o; }
// The head along +x: a plated skull narrowing to the mouth, two mandibles (one form each side, opened by the slot's roll), the core.
function headForm() { const o = []; loftX(o, [[-.5, .32], [-.15, .5], [.25, .46], [.5, .26]], 6, [L.sinew, L.plate, L.plate]);
  for (let k = 0; k < 3; k++) { const y0 = -.4 + k * .27, y1 = y0 + .27; quad(o, [-.2, y0, .5], [-.2, y1, .5], [.36, y1, .44], [.36, y0, .44], L.rib); } // the brow plate
  return o; }
function jawForm() { const o = []; tri(o, [0, -.06, -.05], [0, .06, -.05], [.62, 0, .14], L.plate); tri(o, [0, .06, -.05], [0, .06, .1], [.62, 0, .14], L.rib); tri(o, [0, -.06, .1], [0, -.06, -.05], [.62, 0, .14], L.rib); tri(o, [0, .06, .1], [0, -.06, .1], [.62, 0, .14], L.plate); return o; }
function coreForm() { const o = []; gem(o, L.core, .16, .16); gem(o, 0xfff1c4, .08, .2); return o; }
function cableForm() { const o = []; rod(o, .05, .05, L.cable); return o; }
function rootForm() { const o = []; rod(o, .07, .06, L.root); for (const x of [.3, .7]) gem(o, L.thorn, .02, .07, .05); return o; }
function beamForm() { const o = []; rod(o, 1, 1, L.beam); return o; } // scaled to the shell; opaque and lit from within (no dithered fade)
function beamCoreForm() { const o = []; rod(o, 1, 1, 0xfff6d8); return o; }
function seedForm() { const o = []; gem(o, L.seed, .07, .09); return o; }
function rockForm() { const o = []; gem(o, L.stoneLight, .09, .08); return o; }
function briarForm() { const o = []; for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3, c = Math.cos(a), s = Math.sin(a); tri(o, [c * .9, s * .9, .02], [-s * .12, c * .12, 0], [0, 0, .25], i % 2 ? L.thorn : L.root); tri(o, [0, 0, .25], [s * .12, -c * .12, 0], [c * .9, s * .9, .02], i % 2 ? L.root : L.thorn); } return o; }
function ringForm() { const o = [], N = 16; for (let i = 0; i < N; i++) { const a0 = i * Math.PI * 2 / N, a1 = (i + 1) * Math.PI * 2 / N, p = (a, r) => [Math.cos(a) * r, Math.sin(a) * r, 0]; quad(o, p(a0, .8), p(a0, 1), p(a1, 1), p(a1, .8), L.inlay); } return o; }
function heaveForm() { const o = []; box(o, -.45, .45, -.45, .45, -.2, .2, L.stone, L.stoneTop); return o; }
const FORMS = { block: [blockForm(), 0], top: [topForm(), 0], spire: [spireForm(), 0], crown: [crownForm(), 0], trunk: [trunkForm(), 0], canopy: [canopyForm(), 0], segment: [segmentForm(), 0], jaw: [jawForm(), 0], core: [coreForm(), 1], beamCore: [beamCoreForm(), 1], tile: [tileForm(), 0], head: [headForm(), 0], cable: [cableForm(), 0], root: [rootForm(), 0], beam: [beamForm(), 1], seed: [seedForm(), 0], rock: [rockForm(), 0], briar: [briarForm(), 0], ring: [ringForm(), 1], heave: [heaveForm(), 0] };
export const COMPASS_EFFECT_MODELS = f(Object.fromEntries(Object.entries(FORMS).map(([k, v]) => [k, Float32Array.from(v[0])])));
const GLOW = f(Object.fromEntries(Object.entries(FORMS).map(([k, v]) => [k, v[1]])));
export const compassEffectTriangles = (kind) => (COMPASS_EFFECT_MODELS[kind]?.length || 0) / 27;
export const COMPASS_EFFECT_TRIANGLES = L.fx.budget.full;
export const compassEffectBudget = (tier) => L.fx.budget[tier] ?? L.fx.budget.low;
export const COMPASS_EFFECT_SLOTS = f(Array.from({ length: L.fx.slots }, () => ({ kind: 'block', x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, scale: 1, sx: 1, sz: 1, alpha: 1, ground: false })));

// ---------------------------------------------------------------- the plan (read-only over game.compass)
const PLAN = { n: 0, tri: 0, max: 0, budget: 0 }, Q = { x: 0, y: 0, z: 0 }, Q2 = { x: 0, y: 0, z: 0 };
function put(kind, x, y, z) { const P = PLAN; if (P.n >= P.max || !Number.isFinite(x + y + z)) return null; const t = compassEffectTriangles(kind); if (!t || P.tri + t > P.budget) return null;
  P.tri += t; const S = COMPASS_EFFECT_SLOTS[P.n++]; S.kind = kind; S.x = x; S.y = y; S.z = z; S.yaw = 0; S.pitch = 0; S.roll = 0; S.scale = 1; S.sx = 1; S.sz = 1; S.alpha = 1; S.ground = false; return S; }
// The worm's spine at body fraction u (0 the head, 1 the tail), in tiles: (x, y) on the floor from the rules (wormPoint), z the
// body's centre over the floor and r its radius (tapering to the tail). EMERGE: each segment breaks the surface in turn from the
// head, rising from `dip` under the floor. THRASH: low, the spine undulating up and down along its length. REAR and BEAM: the
// front third lifts high in a smooth curve, the head highest. COLLAPSE: it slumps from the head back and sinks, a wave down its
// length. Writes into `out` ({ x, y, z, r }); no allocation. `still`: reduced motion (no undulation).
export function wormSpine(w, u, out, still = false) {
  const W = C.worm, V = L.fx.worm, t = w.age, ph = wormPhase(t), R = V.radius * (1 - (1 - V.tail) * u); wormPoint(w, u, t, out);
  let z = R + (still ? 0 : Math.sin(t * V.swayHz * Math.PI * 2 - u * 7) * V.sway * (ph === 'thrash' ? 1.6 : 1));
  const emerge = clamp(t / W.emerge * 1.7 - u * .9); if (emerge < 1) z = -V.dip + (z + V.dip) * smooth(emerge);
  if (ph === 'rear' || ph === 'beam' || ph === 'collapse' || ph === 'done') { const up = ph === 'rear' ? smooth((t - W.emerge - W.thrash) / W.rear) : 1, front = Math.max(0, 1 - u / .4); z += up * 2.1 * front * front; }
  let r = R; if (ph === 'collapse' || ph === 'done') { const c = smooth((t - W.emerge - W.thrash - W.rear - W.beam) / W.collapse * 1.5 - (1 - u) * V.collapseLag); z = z * (1 - c) - V.dip * .5 * c; r *= 1 - .25 * c; }
  out.z = z; out.r = r; return out;
}
// The upheaval's tiles: `L.fx.heave` slabs round the worm, rising and falling for C.upheaval.heave s. Written into `out`.
export function heaveTile(w, i, out) { const U = C.upheaval, n = L.fx.heave, a = i * 2.39996 + w.seq, r = U.radius * Math.sqrt((i + .5) / n);
  out.x = w.x + Math.cos(a) * r; out.y = w.y + Math.sin(a) * r; const t = w.age; out.z = t < U.heave ? U.amp * Math.sin(t * 7 + i * 1.7) * (1 - t / U.heave) : 0; return out; }
// Fills the slots in priority order (blocks and spires, the worm and its beam, flying tiles, cables and roots, briars, seeds,
// rocks, the upheaval, flashes). `unit`: the drawn height of one level (Close View's, or the Standard View's). Returns the count.
export function compassEffectPlan(game, reduce = false, tier = 'balanced', unit = LIFT_PER_LEVEL, nowMs = NaN) {
  const k = game?.compass; PLAN.n = 0; PLAN.tri = 0; if (!k) return 0; PLAN.max = reduce ? L.fx.reduced : L.fx.slots; PLAN.budget = compassEffectBudget(tier);
  const now = (Number.isFinite(nowMs) ? nowMs : Number(game.lastUpdateNow) || 0) / 1000;
  for (const b of k.blocks) { if (!b.on) continue; const S = put('block', b.x, b.y, -.02); if (!S) break; S.sz = Math.max(.02, b.h * unit) + .02;
    if (b.top && b.h > .05) { const T = put('top', b.x, b.y, b.h * unit - .1 * Math.min(1, unit)); if (T) { T.yaw = b.spin > 0 && !reduce ? now * C.awakened.spin : 0; T.sz = Math.min(1, unit * 1.6); } } }
  for (const s of k.spires) { if (!s.on) continue; const H = Math.max(.02, s.h * unit);
    if (s.tree) { const T = put('trunk', s.x, s.y, -.02); if (!T) break; T.sz = H + .02; const Cn = put('canopy', s.x, s.y, H - .15); if (Cn) { const k2 = smooth(s.h / C.spire.height) * 1.5; Cn.scale = Math.max(.05, k2); Cn.sx = Cn.scale; Cn.sz = Cn.scale; Cn.yaw = reduce ? 0 : Math.sin(now * .8 + s.seq) * .06; } }
    else { const B = put('spire', s.x, s.y, -.02); if (!B) break; B.sz = H + .02; const Cr = put('crown', s.x, s.y, H); if (Cr) { Cr.scale = 1.05; Cr.sx = 1.05; Cr.sz = 1.05; Cr.yaw = s.seq * .7; } } }
  for (const w of k.worms) { if (!w.on) continue; const N = tier === 'low' ? L.fx.wormSegsLow : L.fx.wormSegs, V = L.fx.worm, ph = wormPhase(w.age);
    // the spine, tail first (so a crowded frame keeps the head): a segment from each point toward the next, oriented along the spine in 3D
    for (let i = N - 1; i >= 0; i--) { wormSpine(w, i / N, Q, reduce); wormSpine(w, (i + 1) / N, Q2, reduce); if (Q.z + Q.r < -.05 && Q2.z + Q2.r < -.05) continue; // still under the floor
      const dx = Q.x - Q2.x, dy = Q.y - Q2.y, dz = Q.z - Q2.z, flat = Math.sqrt(dx * dx + dy * dy), len = Math.sqrt(flat * flat + dz * dz);
      const S = put(i ? 'segment' : 'head', (Q.x + Q2.x) / 2, (Q.y + Q2.y) / 2, (Q.z + Q2.z) / 2); if (!S) break; S.yaw = Math.atan2(dy, dx); S.pitch = Math.atan2(dz, flat); S.sx = len * 1.12 + .02; S.scale = Q.r * 2; S.sz = Q.r * 2;
      if (i === 0) { // the jaws (opened wide as it rears and fires) and the core in the mouth
        const open = ph === 'rear' || ph === 'beam' ? V.jaw : ph === 'emerge' ? V.jaw * .4 : V.jaw * (reduce ? .3 : .3 + .2 * Math.sin(now * 9)), c = Math.cos(S.yaw), sn = Math.sin(S.yaw), hx = Q.x + c * Math.cos(S.pitch) * .1, hy = Q.y + sn * Math.cos(S.pitch) * .1;
        for (let side = -1; side <= 1; side += 2) { const J = put('jaw', hx - sn * side * Q.r * .45, hy + c * side * Q.r * .45, Q.z - Q.r * .15); if (J) { J.yaw = S.yaw + side * open * .6; J.pitch = S.pitch - .15; J.scale = Q.r * 2; J.sx = Q.r * 1.6; J.sz = Q.r * 1.6; } }
        const Co = put('core', Q.x + c * Math.cos(S.pitch) * Q.r * .7, Q.y + sn * Math.cos(S.pitch) * Q.r * .7, Q.z + Math.sin(S.pitch) * Q.r * .7); if (Co) { const hot = ph === 'beam' ? 1.25 : ph === 'rear' ? 1.1 : .85; Co.scale = hot; Co.sx = hot; Co.sz = hot; Co.yaw = reduce ? 0 : now * 3; } }
      if (w.rooted && i % 3 === 1) { const Rt = put('root', Q.x, Q.y, Q.z + Q.r * .8); if (Rt) { Rt.yaw = S.yaw + 1.3; Rt.sx = .75; Rt.pitch = .5; } } }
    // the beam: a lit core inside a lit shell, opaque (Close View's own translucency is dithered); its soft falloff is on the floor
    if (ph === 'beam') { wormSpine(w, 0, Q, reduce); const a = wormBeamAngle(w), Bm = L.fx.beam, len = C.worm.beamRange, z0 = Q.z, pitch = -Math.atan2(Math.max(0, z0 - .15), len), flick = reduce ? 1 : .92 + .08 * Math.sin(now * 37);
      const Sh = put('beam', Q.x, Q.y, z0); if (Sh) { Sh.yaw = a; Sh.pitch = pitch; Sh.sx = len; Sh.scale = Bm.shell * flick; Sh.sz = Bm.shell * flick; }
      const Cc = put('beamCore', Q.x, Q.y, z0); if (Cc) { Cc.yaw = a; Cc.pitch = pitch; Cc.sx = len + .1; Cc.scale = Bm.core; Cc.sz = Bm.core; }
      const Im = put('core', Q.x + Math.cos(a) * len, Q.y + Math.sin(a) * len, .15); if (Im) { Im.scale = 1.6 * flick; Im.sx = Im.scale; Im.sz = .6; } }
    if (w.age < C.upheaval.heave) for (let i = 0; i < L.fx.heave; i++) { heaveTile(w, i, Q); const H = put('heave', Q.x, Q.y, (Q.z || 0) * Math.max(.5, unit * 2)); if (!H) break; H.yaw = i * .7; } }
  for (const q of k.tiles) { if (!q.on) continue; const S = put('tile', q.x, q.y, (q.z || 0) * Math.max(.6, unit * 2)); if (!S) break; S.yaw = reduce ? 0 : q.spin; S.roll = reduce ? 0 : q.spin * .5; }
  for (const q of k.cables) { if (!q.on) continue; const segs = L.fx.cableSegs, fade = q.s >= q.range ? 1 - q.linger / C.worm.linger : 1;
    for (let i = 0; i < segs; i++) { const s0 = q.s * i / segs, s1 = q.s * (i + 1) / segs; if (s1 - s0 < .02) break; cablePoint(q, s0, Q); cablePoint(q, s1, Q2);
      const S = put(q.root ? 'root' : 'cable', Q.x, Q.y, .08); if (!S) break; S.yaw = Math.atan2(Q2.y - Q.y, Q2.x - Q.x); S.sx = Math.sqrt((Q2.x - Q.x) * (Q2.x - Q.x) + (Q2.y - Q.y) * (Q2.y - Q.y)) + .04; S.alpha = clamp(fade); } }
  for (const q of k.briars) { if (!q.on) continue; const S = put('briar', q.x, q.y, 0); if (!S) break; S.scale = C.earthMother.briars.radius; S.sx = S.scale; S.yaw = q.x * 2.1; S.alpha = clamp(q.life / .6); S.ground = true; }
  for (const q of k.seeds) { if (!q.on) continue; const S = put('seed', q.x, q.y, (1 - q.t) * 2.4 + .05); if (!S) break; S.yaw = reduce ? 0 : now * 6 + q.x; }
  for (const q of k.rocks) { if (!q.on) continue; const S = put('rock', q.x, q.y, .45); if (!S) break; S.yaw = q.x * 3; }
  for (const q of k.flashes) { if (!q.on) continue; const t = 1 - clamp(q.life / (q.max || .3)), S = put('ring', q.x, q.y, .04); if (!S) break; S.scale = q.r * (.4 + .8 * t); S.sx = S.scale; S.alpha = (1 - t) * .8; S.ground = true; }
  return PLAN.n;
}
// One slot into Close View's model stream (MODEL_FLOATS 10: position, normal, rgb, alpha; +2 lit from within).
export function writeCompassEffectSlot(out, offset, end, S) {
  const m = COMPASS_EFFECT_MODELS[S.kind]; if (!m || !Number.isSafeInteger(offset) || offset < 0 || offset + m.length / 9 * 10 > Math.min(end, out.length)) return offset;
  if (!Number.isFinite(S.x + S.y + S.z + S.yaw + S.pitch + S.roll + S.scale + S.sx + S.sz + S.alpha) || !(S.scale > 0) || !(S.sx > 0) || !(S.sz > 0)) return offset;
  const cy = Math.cos(S.yaw), sy = Math.sin(S.yaw), cp = Math.cos(S.pitch), sp = Math.sin(S.pitch), cr = Math.cos(S.roll), sr = Math.sin(S.roll), glow = GLOW[S.kind] ? 2 : 0, a = clamp(S.alpha);
  for (let i = 0; i < m.length; i += 9) {
    const lx0 = m[i] * S.sx, ly0 = m[i + 1] * S.scale, lz0 = m[i + 2] * S.sz, ly = ly0 * cr - lz0 * sr, lz = ly0 * sr + lz0 * cr, px = lx0 * cp - lz * sp, pz = lx0 * sp + lz * cp;
    out[offset++] = S.x + px * cy - ly * sy; out[offset++] = S.y + px * sy + ly * cy; out[offset++] = S.z + pz;
    const nx0 = m[i + 3] / S.sx, ny1 = m[i + 4] / S.scale, nz1 = m[i + 5] / S.sz, ny0 = ny1 * cr - nz1 * sr, nz0 = ny1 * sr + nz1 * cr, nx = nx0 * cp - nz0 * sp, nz = nx0 * sp + nz0 * cp, wx = nx * cy - ny0 * sy, wy = nx * sy + ny0 * cy, l = Math.hypot(wx, wy, nz) || 1;
    out[offset++] = wx / l; out[offset++] = wy / l; out[offset++] = nz / l; out[offset++] = m[i + 6]; out[offset++] = m[i + 7]; out[offset++] = m[i + 8]; out[offset++] = glow + a;
  }
  return offset;
}

// ---------------------------------------------------------------- Standard View (canvas)
// Blocks and spires stand in the depth-sorted world (renderer.ts draws: `compassDraws`), so she stands on them and foes behind
// them are hidden; everything else is drawn over the world (drawCompassEffects). A fixed pool of draw records, made once.
const STD_CANOPY = f([f([0, 0, .55, K.leaf]), f([-.32, .12, .36, K.leafLight]), f([.32, .1, .38, K.moss]), f([0, -.28, .34, K.leafLight])]); // the tree's leaf masses (Standard View)
const DRAWS = Array.from({ length: C.pools.blocks + C.pools.spires + C.pools.worms }, () => ({ x: 0, y: 0, lift: 0, fn: null, kind: 0, i: 0 }));
const LIVE = { ctx: null, g: null, s: 1, now: 0, list: [] };
function stoneBlock(ctx, x0, y0, s, H, top, spin, still, now) {
  const w = s * .88, l = x0 + s * .06, t = y0 + s * .06 - H, h = s * .88;
  ctx.fillStyle = K.stoneDark; ctx.fillRect(l, t + h, w, H); // the front face
  ctx.fillStyle = K.mortar; for (let j = 1; j < 3; j++) ctx.fillRect(l, t + h + H * j / 3, w, Math.max(1, s * .02));
  ctx.fillStyle = K.stone; ctx.fillRect(l, t, w, h); ctx.strokeStyle = K.mortar; ctx.lineWidth = Math.max(1, s * .025); ctx.strokeRect(l, t, w, h); // the top
  if (top) { const cx = l + w / 2, cy = t + h / 2, r = s * .34; ctx.save(); ctx.translate(cx, cy); if (spin && !still) ctx.rotate(now * C.awakened.spin * .001);
    ctx.fillStyle = K.stoneTop; ctx.fillRect(-r, -r, r * 2, r * 2); ctx.strokeStyle = K.brass; ctx.lineWidth = Math.max(1, s * .03); ctx.beginPath(); ctx.moveTo(-r * .7, 0); ctx.lineTo(r * .7, 0); ctx.moveTo(0, -r * .7); ctx.lineTo(0, r * .7); ctx.stroke();
    ctx.fillStyle = K.inlay; ctx.beginPath(); ctx.arc(0, 0, s * .045, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
}
function drawRecord(d) {
  const { ctx, g, s, now } = LIVE, k = g?.compass; if (!ctx || !k) return; const still = !!(g.presentation?.reduceMotion || g.presentation?.safeMode), unit = LIFT_PER_LEVEL * s;
  if (d.kind === 0) { const b = k.blocks[d.i]; if (!b?.on) return; stoneBlock(ctx, b.tx * s, b.ty * s, s, b.h * unit, b.top && b.h > .05, b.spin > 0, still, now); return; }
  if (d.kind === 1) { const q = k.spires[d.i]; if (!q?.on) return; const H = q.h * unit, x0 = q.tx * s, y0 = q.ty * s;
    if (q.tree) { stoneBlock(ctx, x0, y0, s, Math.min(H, unit * .6), false, false, still, now); const cx = x0 + s / 2, base = y0 + s * .5 - Math.min(H, unit * .6), top = y0 + s * .5 - H * 1.25;
      ctx.fillStyle = K.bark; ctx.beginPath(); ctx.moveTo(cx - s * .16, base); ctx.lineTo(cx - s * .06, top + s * .3); ctx.lineTo(cx + s * .06, top + s * .3); ctx.lineTo(cx + s * .16, base); ctx.fill();
      const sway = still ? 0 : Math.sin(now / 500 + q.seq) * s * .03; for (const [ox, oy, r, c] of STD_CANOPY) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(cx + ox * s + sway, top + oy * s, r * s, 0, Math.PI * 2); ctx.fill(); }
      return; }
    for (let j = 0; j < 3; j++) { const hj = Math.max(0, Math.min(unit, H - j * unit)); if (!(hj > 0)) break; const inset = j * s * .07; stoneBlock(ctx, x0 + inset, y0 - j * unit + inset * .5, s - inset * 2, hj, false, false, still, now); }
    if (H >= 3 * unit - 1) { ctx.fillStyle = K.inlay; ctx.globalAlpha = still ? .8 : .6 + .3 * Math.sin(now / 200); ctx.beginPath(); ctx.arc(x0 + s / 2, y0 + s / 2 - H - s * .05, s * .08, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1; }
    return; }
  const w = k.worms[d.i]; if (!w?.on) return; drawWorm(ctx, w, s, now, still);
}
const WP = { x: 0, y: 0, z: 0, r: 0 }, WP2 = { x: 0, y: 0, z: 0, r: 0 }, SP = new Float64Array(4 * 12); // the spine, sampled once a draw
// The worm in the Standard View, on the same spine as Close View (wormSpine): cables slung along both flanks, then tail to head
// each segment as a ribbed body under a ceramic plate with sinew at its joints, then the head with its mandibles and the core's glow.
function drawWorm(ctx, w, s, now, still) {
  const N = L.fx.wormSegs, zU = s * .75, ph = wormPhase(w.age);
  for (let i = 0; i <= N; i++) { wormSpine(w, i / N, WP, still); SP[i * 4] = WP.x * s; SP[i * 4 + 1] = WP.y * s - Math.max(-.2, WP.z) * zU; SP[i * 4 + 2] = WP.r * s; SP[i * 4 + 3] = WP.z + WP.r; }
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (let side = -1; side <= 1; side += 2) { ctx.strokeStyle = K.cable; ctx.lineWidth = Math.max(1, s * .035); ctx.beginPath(); let started = false; // the flank cables
    for (let i = 0; i <= N; i++) { if (SP[i * 4 + 3] < 0) { started = false; continue; } const j = Math.min(N, i + 1), dx = SP[j * 4] - SP[i * 4] || 1e-6, dy = SP[j * 4 + 1] - SP[i * 4 + 1], l = Math.sqrt(dx * dx + dy * dy) || 1, r = SP[i * 4 + 2] * .9, x = SP[i * 4] - dy / l * r * side, y = SP[i * 4 + 1] + dx / l * r * side + r * .25;
      if (started) ctx.lineTo(x, y); else { ctx.moveTo(x, y); started = true; } } ctx.stroke(); }
  for (let i = N - 1; i >= 0; i--) { if (SP[i * 4 + 3] < 0 && SP[(i + 1) * 4 + 3] < 0) continue; const x0 = SP[i * 4], y0 = SP[i * 4 + 1], x1 = SP[(i + 1) * 4], y1 = SP[(i + 1) * 4 + 1], r = SP[i * 4 + 2], ang = Math.atan2(y0 - y1, x0 - x1), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, len = Math.sqrt((x0 - x1) * (x0 - x1) + (y0 - y1) * (y0 - y1)) * .62 + r * .3;
    ctx.fillStyle = K.sinewDark; ctx.beginPath(); ctx.arc(x1, y1, r * .62, 0, Math.PI * 2); ctx.fill(); // the joint
    if (i === 0) continue;
    ctx.fillStyle = K.sinew; ctx.beginPath(); ctx.ellipse(cx, cy, len, r, ang, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = K.rib; ctx.lineWidth = Math.max(1, s * .03); for (let kk = 0; kk < 2; kk++) { const k = kk ? .15 : -.45; { const ox = Math.cos(ang) * len * k, oy = Math.sin(ang) * len * k; ctx.beginPath(); ctx.ellipse(cx + ox, cy + oy, r * .22, r * .98, ang, 0, Math.PI * 2); ctx.stroke(); } } // ribs
    ctx.fillStyle = K.plate; ctx.beginPath(); ctx.ellipse(cx, cy - r * .32, len * .82, r * .55, ang, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = K.plateEdge; ctx.lineWidth = Math.max(1, s * .02); ctx.stroke(); // the plate
    if (w.rooted && i % 2) { ctx.fillStyle = K.moss; ctx.beginPath(); ctx.arc(cx - r * .3, cy - r * .7, r * .34, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = K.root; ctx.lineWidth = Math.max(1, s * .04); ctx.beginPath(); ctx.moveTo(cx, cy - r * .4); ctx.quadraticCurveTo(cx + r * 1.1, cy - r * 1.3, cx + r * 1.5, cy - r * .1); ctx.stroke(); } }
  if (SP[3] < 0) return; const hx = SP[0], hy = SP[1], r = SP[2] * 1.05, a = Math.atan2(SP[1] - SP[5], SP[0] - SP[4]), c = Math.cos(a), sn = Math.sin(a), open = ph === 'rear' || ph === 'beam' ? L.fx.worm.jaw : L.fx.worm.jaw * (still ? .3 : .3 + .2 * Math.sin(now / 110));
  ctx.fillStyle = K.plate; ctx.beginPath(); ctx.ellipse(hx, hy, r * 1.1, r * .85, a, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = K.plateEdge; ctx.lineWidth = Math.max(1, s * .025); ctx.stroke(); // the skull
  for (let side = -1; side <= 1; side += 2) { const b = a + side * open, bx = hx + c * r * .6 - sn * side * r * .35, by = hy + sn * r * .6 + c * side * r * .35; ctx.fillStyle = K.rib; ctx.beginPath(); ctx.moveTo(bx - sn * side * r * .2, by + c * side * r * .2); ctx.quadraticCurveTo(bx + Math.cos(b) * r * 1.1, by + Math.sin(b) * r * 1.1, bx + Math.cos(b) * r * 1.5 + Math.cos(b - side * 1.2) * r * .3, by + Math.sin(b) * r * 1.5 + Math.sin(b - side * 1.2) * r * .3); ctx.lineTo(bx + sn * side * r * .1, by - c * side * r * .1); ctx.closePath(); ctx.fill(); } // the mandibles
  const hot = ph === 'beam' ? 1 : ph === 'rear' ? .75 : .45, pulse = still ? 1 : .85 + .15 * Math.sin(now / 90), mx = hx + c * r * .55, my = hy + sn * r * .55;
  for (let k = 3; k >= 0; k--) { ctx.globalAlpha = (.1 + .2 * (3 - k) / 3) * hot * pulse; ctx.fillStyle = K.core; ctx.beginPath(); ctx.arc(mx, my, r * (.35 + k * .3) * (.8 + .4 * hot), 0, Math.PI * 2); ctx.fill(); } // the core's soft glow
  ctx.globalAlpha = 1; ctx.fillStyle = K.coreHot; ctx.beginPath(); ctx.arc(mx, my, r * .28 * (.8 + .4 * hot), 0, Math.PI * 2); ctx.fill();
}
// The beam: a smooth glowing column (layered strokes, soft falloff, a white-hot core) from the mouth to where it strikes, and its
// glow on the ground. `toScreen` maps rules coordinates; `lift` the mouth's height in px. Used by both views (Close View: on the floor).
const BP = { x: 0, y: 0, z: 0, r: 0 };
function drawBeam(ctx, w, toScreen, s, still, now, floorOnly) {
  wormSpine(w, 0, BP, still); const h = toScreen(BP); if (!h) return; const B = L.fx.beam, ang = wormBeamAngle(w), R = C.worm.beamRange * s, ex = h[0] + Math.cos(ang) * R, ey = h[1] + Math.sin(ang) * R, flick = still ? 1 : .9 + .1 * Math.sin(now / 27), z = floorOnly ? 0 : BP.z * s * .75, wd = C.worm.beamWidth * s;
  ctx.lineCap = 'round'; ctx.strokeStyle = K.core; for (let k = 0; k < B.glow.length; k++) { ctx.globalAlpha = B.alpha[k] * flick * (floorOnly ? .8 : 1); ctx.lineWidth = wd * 2 * (1 + B.glow[k] * 2); ctx.beginPath(); ctx.moveTo(h[0], h[1] - z); ctx.lineTo(ex, ey); ctx.stroke(); } // the falloff
  if (!floorOnly) { ctx.globalAlpha = .95; ctx.strokeStyle = K.beam; ctx.lineWidth = wd * .9; ctx.beginPath(); ctx.moveTo(h[0], h[1] - z); ctx.lineTo(ex, ey); ctx.stroke(); ctx.globalAlpha = 1; ctx.strokeStyle = K.beamCore; ctx.lineWidth = Math.max(2, wd * .32); ctx.beginPath(); ctx.moveTo(h[0], h[1] - z); ctx.lineTo(ex, ey); ctx.stroke(); }
  for (let k = 0; k < 3; k++) { ctx.globalAlpha = (.12 + .1 * k) * flick; ctx.fillStyle = k === 2 ? K.beamCore : K.beam; ctx.beginPath(); ctx.ellipse(ex, ey, s * (.9 - k * .25), s * (.45 - k * .12), 0, 0, Math.PI * 2); ctx.fill(); } // where it strikes
  ctx.globalAlpha = 1;
}
// The draw records for the renderer's depth sort ({ x, y, lift, fn }, sorted by y with the actors). Reused; none in Close View.
export function compassDraws(ctx, game, s, now, closeCapture = false) {
  const k = game?.compass, out = LIVE.list; out.length = 0; if (!k || closeCapture) return out;
  LIVE.ctx = ctx; LIVE.g = game; LIVE.s = s; LIVE.now = now; let n = 0;
  const add = (kind, i, x, y) => { const d = DRAWS[n++]; d.kind = kind; d.i = i; d.x = x; d.y = y; d.lift = 0; d.fn ||= () => drawRecord(d); out.push(d); };
  for (let i = 0; i < k.blocks.length; i++) if (k.blocks[i].on) add(0, i, k.blocks[i].tx, k.blocks[i].ty - .55);
  for (let i = 0; i < k.spires.length; i++) if (k.spires[i].on) add(1, i, k.spires[i].tx, k.spires[i].ty - .55);
  for (let i = 0; i < k.worms.length; i++) if (k.worms[i].on) add(2, i, NaN, k.worms[i].y - .2);
  return out;
}
const PT = { x: 0, y: 0, z: 0 };
// Over the world: flying tiles, the upheaval's heaving slabs, the beam, cables and roots, briars, seeds, rocks and flashes.
const RING = chargeRingSpec({ small: K.stoneLight, medium: K.brass, full: K.inlay, track: '#2a2620', off: '#3a3530' });
function compassRing(ctx, game, toScreen, s, still) {
  const k = game?.compass, h = k?.hold; if (!h || !(h.elapsed > C.hold.grace) || !(game.player?.hp > 0)) return;
  PT.x = game.player.x + .5; PT.y = game.player.y + .45; const a = toScreen(PT); if (!a) return;
  const kk = clamp(game.compassChargeScale?.(C.breath.span) ?? game.chargeQuicken?.(C.breath.span) ?? 1, .05, 1), held = h.elapsed - C.hold.grace;
  ringFromBands(RING, compassBands(kk), k.armed ? held : Math.min(held, compassBands(kk).full - .001), kk, windowOf(game), !!k.armed); RING.fullOff = !k.armed;
  drawChargeRing(ctx, a[0], a[1], s * .7, RING, still, (Number(game.lastUpdateNow) || 0) / 1000);
}
// The ring alone (combat-visuals.ts draws it last, over every effect).
export function drawCompassRing(ctx, game, toScreen, s) {
  const still = !!(game?.presentation?.reduceMotion || game?.presentation?.safeMode); ctx.save(); try { compassRing(ctx, game, toScreen, s, still); } finally { ctx.restore(); }
}
export function drawCompassEffects(ctx, game, toScreen, s, capture = null) {
  const k = game?.compass; if (!k) return;
  if (capture) { const still0 = !!(game.presentation?.reduceMotion || game.presentation?.safeMode); ctx.save(); try { for (const w of k.worms) if (w.on && wormPhase(w.age) === 'beam') drawBeam(ctx, w, toScreen, s, still0, Number(game.lastUpdateNow) || 0, true); } finally { ctx.restore(); } return; } // Close View: the beam's soft glow on the floor (smooth canvas alpha); the column itself is a lit model
  const still = !!(game.presentation?.reduceMotion || game.presentation?.safeMode), now = Number(game.lastUpdateNow) || 0, low = game.presentation?.effectiveQuality === 'low';
  ctx.save(); try { ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const w of k.worms) { if (!w.on) continue;
      if (w.age < C.upheaval.heave) for (let i = 0; i < L.fx.heave; i += low ? 2 : 1) { heaveTile(w, i, PT); const a = toScreen(PT); if (!a) continue; const z = (PT.z || 0) * s * .6; ctx.globalAlpha = 1 - w.age / C.upheaval.heave;
        ctx.fillStyle = K.stoneDark; ctx.fillRect(a[0] - s * .4, a[1] - s * .4 - z, s * .8, s * .8 + Math.max(0, z)); ctx.fillStyle = z > 0 ? K.stoneTop : K.stone; ctx.fillRect(a[0] - s * .4, a[1] - s * .4 - z, s * .8, s * .8); }
      ctx.globalAlpha = 1;
      if (wormPhase(w.age) === 'beam') drawBeam(ctx, w, toScreen, s, still, now, false);
    }
    for (const q of k.briars) { if (!q.on) continue; PT.x = q.x; PT.y = q.y; const a = toScreen(PT); if (!a) continue; const r = C.earthMother.briars.radius * s; ctx.globalAlpha = clamp(q.life / .6) * .9;
      ctx.fillStyle = 'rgba(70,40,25,.35)'; ctx.beginPath(); ctx.ellipse(a[0], a[1], r, r * .55, 0, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = K.briar; ctx.lineWidth = Math.max(1, s * .04);
      for (let i = 0; i < 7; i++) { const t = i * 2.4 + q.x, x = a[0] + Math.cos(t) * r * .7, y = a[1] + Math.sin(t) * r * .38; ctx.beginPath(); ctx.moveTo(x - s * .12, y); ctx.quadraticCurveTo(x, y - s * .3, x + s * .14, y - s * .05); ctx.stroke(); ctx.fillStyle = K.thorn; ctx.beginPath(); ctx.moveTo(x, y - s * .2); ctx.lineTo(x + s * .05, y - s * .3); ctx.lineTo(x + s * .06, y - s * .17); ctx.fill(); } }
    ctx.globalAlpha = 1;
    for (const q of k.cables) { if (!q.on || q.s < .05) continue; const fade = q.s >= q.range ? 1 - q.linger / C.worm.linger : 1; ctx.globalAlpha = clamp(fade); const segs = low ? 6 : 12;
      for (const pass of [0, 1]) { ctx.strokeStyle = pass ? (q.root ? K.moss : K.cableHi) : (q.root ? K.root : K.cable); ctx.lineWidth = (pass ? .35 : 1) * s * (q.root ? .14 : .1); ctx.beginPath();
        for (let i = 0; i <= segs; i++) { cablePoint(q, q.s * i / segs, PT); const a = toScreen(PT); if (!a) continue; const z = s * .12; if (i) ctx.lineTo(a[0], a[1] - z); else ctx.moveTo(a[0], a[1] - z); } ctx.stroke(); }
      PT.x = q.x; PT.y = q.y; const a = toScreen(PT); if (a) { ctx.fillStyle = q.root ? K.thorn : K.core; ctx.beginPath(); ctx.arc(a[0], a[1] - s * .12, s * (q.root ? .07 : .06), 0, Math.PI * 2); ctx.fill(); } }
    ctx.globalAlpha = 1;
    for (const q of k.tiles) { if (!q.on) continue; PT.x = q.x; PT.y = q.y; const a = toScreen(PT); if (!a) continue; const z = (q.z || 0) * s * .8;
      ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(a[0], a[1], s * .25, s * .1, 0, 0, Math.PI * 2); ctx.fill();
      ctx.save(); ctx.translate(a[0], a[1] - z); ctx.rotate(still ? 0 : q.spin); ctx.scale(1, still ? 1 : .55 + .45 * Math.abs(Math.cos(q.spin * .5)));
      ctx.fillStyle = K.stoneTop; ctx.fillRect(-s * .28, -s * .28, s * .56, s * .56); ctx.strokeStyle = K.brass; ctx.lineWidth = Math.max(1, s * .03); ctx.strokeRect(-s * .28, -s * .28, s * .56, s * .56); ctx.restore(); }
    for (const q of k.seeds) { if (!q.on) continue; PT.x = q.x; PT.y = q.y; const a = toScreen(PT); if (!a) continue; const z = (1 - q.t) * s * 2.2;
      ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.beginPath(); ctx.ellipse(a[0], a[1], s * .1 * (.5 + q.t), s * .05, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = K.seed; ctx.beginPath(); ctx.ellipse(a[0], a[1] - z, s * .06, s * .09, 0, 0, Math.PI * 2); ctx.fill(); }
    for (const q of k.rocks) { if (!q.on) continue; PT.x = q.x; PT.y = q.y; const a = toScreen(PT); if (!a) continue; ctx.fillStyle = K.stoneLight; ctx.beginPath(); ctx.arc(a[0], a[1] - s * .35, s * .08, 0, Math.PI * 2); ctx.fill(); }
    for (const q of k.flashes) { if (!q.on) continue; PT.x = q.x; PT.y = q.y; const a = toScreen(PT); if (!a) continue; const t = 1 - clamp(q.life / (q.max || .3)), r = q.r * s * (.4 + .8 * t);
      ctx.globalAlpha = (1 - t) * .85; ctx.strokeStyle = q.kind === 'armed' ? K.inlay : q.kind === 'seed' ? K.leafLight : q.kind === 'pulse' ? K.inlay : K.dust; ctx.lineWidth = Math.max(2, s * .06 * (1 - t));
      ctx.beginPath(); ctx.ellipse(a[0], a[1], r, r * .55, 0, 0, Math.PI * 2); ctx.stroke();
      if (q.kind === 'erupt' || q.kind === 'spire' || q.kind === 'upheaval' || q.kind === 'shatter') { ctx.fillStyle = K.dust; for (let i = 0; i < 6; i++) { const ang = i * 1.05 + q.x, d = r * .7, h = t * s * (.5 + .2 * (i % 3)); ctx.fillRect(a[0] + Math.cos(ang) * d - s * .04, a[1] + Math.sin(ang) * d * .55 - h, s * .09, s * .09); } } }
    ctx.globalAlpha = 1;
    // The charge ring round her (the shared ring, charge-ring.ts): small, medium and (armed) full bands, the full segment greyed
    // and without its perfect window while unarmed. Drawn last by combat-visuals.ts while it defers the rings.
    if (!CHARGE_RING_PASS.deferred) compassRing(ctx, game, toScreen, s, still);
  } finally { ctx.restore(); }
}

// ---------------------------------------------------------------- the compass in hand (Standard View) and its icon
// Her pose this frame for the sprite: the hand's offset (tiles), the compass's angle, the crouch (0..1) and the lean (radians).
const STD = { hx: 0, hy: 0, ang: 0, crouch: 0, lean: 0, on: false };
export function compassStdPose(game, facing, nowMs = NaN, out = STD) {
  const m = compassMoveNow(game, nowMs), P = compassPoseAt(m.move, m.u, m.charge), S = L.std, side = facing === 'left' ? -1 : 1, depth = facing === 'up' ? -1 : facing === 'down' ? 1 : 0;
  out.on = P.on; out.crouch = P.crouch; out.lean = P.lean * S.lean * side * (depth ? 0 : 1);
  out.hx = (P.on ? P.side * S.hand[0] + (depth ? 0 : P.fwd * .25) : .2) * side; out.hy = -(P.on ? P.up * S.hand[1] : -.05) + .05;
  out.ang = P.on ? Math.atan2(-P.up, P.side * side + .001) : side > 0 ? .4 : Math.PI - .4; return out;
}
// The compass itself at (x, y) px, `ang` its legs' heading (reverse grip: the legs point along `ang`), `s` the tile's size.
export function drawCompassShape(ctx, x, y, s, ang) {
  ctx.save(); try { ctx.translate(x, y); ctx.rotate(ang); ctx.lineCap = 'round';
    ctx.strokeStyle = K.steel; ctx.lineWidth = Math.max(1, s * .03); ctx.beginPath(); ctx.moveTo(0, -s * .02); ctx.lineTo(s * .4, -s * .05); ctx.stroke(); // the needle
    ctx.strokeStyle = K.brassDark; ctx.lineWidth = Math.max(2, s * .07); ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(s * .3, s * .04, s * .42, s * .17); ctx.stroke(); // the hooked leg
    ctx.strokeStyle = K.brass; ctx.lineWidth = Math.max(1, s * .04); ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(s * .3, s * .04, s * .42, s * .17); ctx.stroke();
    ctx.fillStyle = K.stone; ctx.fillRect(-s * .07, -s * .05, s * .1, s * .1); ctx.fillStyle = K.inlay; ctx.fillRect(-s * .035, -s * .02, s * .04, s * .04); // the stone head
    ctx.strokeStyle = K.brass; ctx.lineWidth = Math.max(1, s * .025); ctx.beginPath(); ctx.arc(-s * .1, 0, s * .055, 0, Math.PI * 2); ctx.stroke(); // the finger ring
  } finally { ctx.restore(); }
}
export function drawCompassHeld(ctx, cx, cy, s, facing, game = null, now = NaN) { const P = compassStdPose(game, facing, now); drawCompassShape(ctx, cx + P.hx * s, cy + P.hy * s, s, P.ang); }
export function drawCompassIcon(ctx, cx, cy, size) { drawCompassShape(ctx, cx - size * .15, cy - size * .12, size * 1.3, .9); }
export function drawCompassCairn(ctx, o, s) { const x = (o.x + .5) * s, y = (o.y + .7) * s; ctx.save(); try {
  for (const [w, h, dy, c] of [[.62, .2, 0, K.stone], [.46, .16, -.18, K.stoneLight], [.3, .13, -.33, K.stone]]) { ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x, y + dy * s, w * s / 2, h * s / 2 + s * .05, 0, 0, Math.PI * 2); ctx.fill(); }
  if (o.state !== 'opened') drawCompassShape(ctx, x - s * .15, y - s * .5, s, .5); } finally { ctx.restore(); } }
// Her lift on the compass's ground (tiles) for the Standard View; Close View scales it to its own level height.
export const compassStdLift = (game) => compassLift(game) * LIFT_PER_LEVEL;
