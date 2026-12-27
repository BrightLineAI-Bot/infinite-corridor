// The Unfolder in the Standard View: its six face plates drawn from the shared pose (unfolder-rig.ts), each a parallelogram (a square
// face seen at its hinge angle in the view's slant), back to front; pale stone outside, warm gold-veined stone inside, gold seams along
// every edge that blaze while it is shut and dim as it opens; its core a glowing octahedron (only once it has opened); the Hypercube's
// inner cube counter-rotating inside it. Shut, its faces stand a little apart and the core's light leaks through the seams (drawn
// between its back and front faces); each face's lit edges catch a bright bevel, its shadowed ones a dark one. On the ground
// (drawUnfolderGround): its shadow, and every mark before a blow: the Net Stamp's net (exactly the cells that land: UNFOLDER_NETS,
// its hinges drawn between them; the pair's second turned 45 degrees), the Strip's swept arc, the Edge Roll's footprints, the Crown's cage, the Theorem's grid
// and its lines arming one at a time, and the bursts where faces land. Fold's faces (its Echo) too (drawFoldFaces).
// Drawing only; nothing here feeds back into the game. Scratch records only: no allocation per frame (colour strings precomputed).
import { UNFOLDER, UNFOLDER_NETS, isUnfolder } from "./unfolder.js?v=r1478-60eed5ee41bb";
import { createUnfolderPose, unfolderPose, faceCorner } from "./unfolder-rig.js?v=r1478-60eed5ee41bb";

const TAU = Math.PI * 2, F = UNFOLDER.face, H = F / 2;
// An original palette: pale limestone outside, warm ochre stone inside, gold in the seams, a white-gold core.
export const UNFOLDER_ART = Object.freeze({
  stone: "#d8d1c1", stoneDark: "#8f877a", inner: "#b8955a", innerDark: "#6c5434", gold: "#f0c75e", goldHot: "#fff1b8", goldDim: "#9c7a34",
  core: "#fff6d6", coreHalo: "rgba(255,226,140,.38)", outline: "rgba(28,22,14,.55)", vein: "rgba(255,214,120,.55)", carve: "rgba(70,60,46,.35)",
  shadow: "rgba(14,8,20,.4)", dust: "rgba(214,200,170,.55)", beam: "#ffe7a0", beamHot: "#fffbe8",
});
// Its danger marks are the shared ones (monster-pack.ts DANGER), and a hot edge for a mark about to land.
export const UNFOLDER_DANGER = Object.freeze({ fill: "rgba(255,80,190,.18)", fillStrong: "rgba(255,80,190,.32)", edge: "rgba(255,130,210,.72)", hot: "rgba(255,230,245,.85)" });
const A = UNFOLDER_ART, D = UNFOLDER_DANGER;
const hexRgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const LV = 16, shades = (hex) => { const m = hexRgb(hex), out = []; for (let k = 0; k < LV; k++) { const l = .38 + .8 * k / (LV - 1); out.push(`rgb(${Math.min(255, Math.round(m[0] * l))},${Math.min(255, Math.round(m[1] * l))},${Math.min(255, Math.round(m[2] * l))})`); } return Object.freeze(out); };
const OUTER = shades(A.stone), INNER = shades(A.inner);
const GOLD_A = Object.freeze(Array.from({ length: 11 }, (_, i) => `rgba(240,199,94,${(i / 10).toFixed(2)})`));
// The view: the Standard View's ground is drawn square (top-down), so a height lifts a point up the screen by `lift` of itself (an
// oblique view: the flat nets lie exactly on their marks); the view direction and the light as world directions (+x east, +y south
// toward the viewer, +z up).
// leak: the light through its seams (its glow's radius in faces, its strength); bevel: its lit and shadowed edges' strength and width;
// rays: the open core's shafts of light (count, length in faces, strength).
export const UNFOLDER_FORM = Object.freeze({ lift: .75, portrait: .32, coreSquash: .55, netAlpha: .92, wallAlpha: .5, ringAlpha: .55, thick: .24, coreLight: 2.4, coreLightAlpha: .42,
  leak: Object.freeze({ r: .95, alpha: .9 }), bevel: Object.freeze({ lit: .7, dark: .55, w: 1.1 }), rays: Object.freeze({ n: 5, len: 1.05, w: .2, alpha: .2 }) });
const norm3 = (x, y, z) => { const m = Math.hypot(x, y, z) || 1; return Object.freeze([x / m, y / m, z / m]); };
const V = norm3(0, UNFOLDER_FORM.lift, 1), L = norm3(-.45, -.4, .8), ZK = UNFOLDER_FORM.lift, SQ = UNFOLDER_FORM.coreSquash;

// ---------------------------------------------------------------- scratch
const POSE = createUnfolderPose(), Q = { x: 0, y: 0, z: 0 }, SX = { x: 0, y: 0 }, ORDER = new Int8Array(6), DEPTH = new Float64Array(6), PTS = new Float64Array(8);
let S_ = 48, OX = 0, OY = 0, BASE_ALPHA = 1;
// A world point (tiles, the tile's centre +.5; z up) on screen: its ground point (tile centre at +.6 down, as the ground's marks) lifted.
function scr(x, y, z) { SX.x = x * S_ + OX; SX.y = (y + .1 - z * ZK) * S_ + OY; return SX; }
// Face i's four corners on screen into PTS (a parallelogram: the face's square in the view's slant).
function facePts(f, i, half) { for (let k = 0; k < 4; k++) { faceCorner(f, i, CORNER[k * 2], CORNER[k * 2 + 1], half, Q); scr(Q.x, Q.y, Q.z); PTS[k * 2] = SX.x; PTS[k * 2 + 1] = SX.y; } }
const CORNER = Int8Array.from([-1, -1, 1, -1, 1, 1, -1, 1]);
function poly(ctx) { ctx.beginPath(); ctx.moveTo(PTS[0], PTS[1]); ctx.lineTo(PTS[2], PTS[3]); ctx.lineTo(PTS[4], PTS[5]); ctx.lineTo(PTS[6], PTS[7]); ctx.closePath(); }
const level = (k) => Math.max(0, Math.min(LV - 1, Math.round(k * (LV - 1))));

// The eased presentation (never game state): [0] last time, [1] seen, [2] death ease.
const EASE = new WeakMap();
function settle(e, now, reduce) { let q = EASE.get(e); if (!q) { q = new Float64Array(3); EASE.set(e, q); } const dt = q[1] ? Math.max(0, Math.min(.1, (now - q[0]) / 1000)) : 1; q[0] = now; q[1] = 1; q[2] += ((e.dead ? 1 : 0) - q[2]) * (reduce || dt >= 1 ? 1 : Math.min(1, dt * .5)); return q; }

// ---------------------------------------------------------------- the body
// Returns false when nothing was drawn. A Bestiary portrait (no pose contract on it) is drawn still, small and closed.
export function drawUnfolder(ctx, e, s, now, ox = 0, oy = 0, pres = null) {
  if (!isUnfolder(e)) return false;
  const reduce = !!(pres?.reduceMotion || pres?.safeMode), q = settle(e, now, reduce), t = reduce ? 0 : now / 1000, portrait = !Number.isFinite(e.unfAlt);
  const alpha = (e.dead ? Math.max(0, 1 - Math.max(0, q[2] - .8) / .2) : 1) * (e.fleeFade != null ? Math.max(0, Math.min(1, e.fleeFade)) : 1); if (!(alpha > .01)) return false;
  const src = portrait ? PORTRAIT_SRC(e) : e; S_ = s; OX = ox; OY = oy; unfolderPose(src, t, POSE, portrait ? UNFOLDER_FORM.portrait : 1);
  ctx.save(); ctx.globalAlpha *= alpha; BASE_ALPHA = ctx.globalAlpha;
  const lw = Math.max(1, s * .025 * POSE.scale), clang = Math.max(0, 1 - (now - (Number(e.unfClang) || -1e9)) / 260);
  // readability: a net held high over her is a little see-through, and so is the cage's near wall (she stays in sight inside it)
  const soft = POSE.shape === "crown" ? -1 : POSE.shape === "theorem" && POSE.open > .3 ? UNFOLDER_FORM.ringAlpha : POSE.open > .5 && POSE.alt > .4 ? UNFOLDER_FORM.netAlpha : 1; // the Theorem's raised ring stays see-through: the grid under it is the danger
  drawFaces(ctx, POSE.f, POSE.half, lw, POSE.seam, clang, t, false, soft, reduce, portrait ? 0 : POSE.leak);
  if (POSE.core.s > .02) { drawCoreLight(ctx, POSE.core, POSE.coreK * POSE.open); drawRays(ctx, POSE.core, POSE.coreK * POSE.open, t); drawCore(ctx, POSE.core, t, reduce); }
  if (POSE.inner.s > .02) drawFaces(ctx, POSE.inner.f, POSE.inner.s * H, lw * .8, Math.max(.6, POSE.seam), 0, t, true, 1, reduce);
  ctx.restore(); return true;
}
const PORT = { kind: "unfolder", x: 0, y: 0, unfShape: "cube", unfOpen: 0, unfAlt: .2, unfYaw: .55, unfTilt: .42, unfSeam: 1, unfCore: 0, unfHyper: 0 };
const PORTRAIT_SRC = (e) => { PORT.x = Number(e.x) || 0; PORT.y = Number(e.y) || 0; return PORT; };
// ---------------------------------------------------------------- cached sprites (made once, on first draw; none headless)
// Each face is its stone texture laid on the face's parallelogram by one affine transform (a square seen at its hinge angle is exactly an
// affine image of the texture), shaded by its light, with a darker rim for the slab's thickness. The textures: worn pale limestone with
// a carved geometric relief and etched lines outside; warm ochre stone with gold inlay inside. A soft white-gold glow sprite lights the
// core and the faces round it. All are drawn once into small canvases; a frame only draws them (no allocation).
const TEX = { tried: false, outer: null, inner: null, glow: null };
const TEXN = 192;
function makeCanvas(n) { if (typeof OffscreenCanvas === "function") return new OffscreenCanvas(n, n); if (typeof document !== "undefined" && document.createElement) { const c = document.createElement("canvas"); c.width = c.height = n; return c; } return null; }
const hashU = (i) => ((Math.imul(i + 11, 2654435761) >>> 0) % 1000) / 1000;
function stoneBase(g, n, base, dark, light) {
  g.fillStyle = base; g.fillRect(0, 0, n, n);
  for (let i = 0; i < 1400; i++) { const x = hashU(i * 3) * n, y = hashU(i * 3 + 1) * n, r = .5 + hashU(i * 3 + 2) * 1.4; g.fillStyle = i % 3 ? dark : light; g.globalAlpha = .05 + hashU(i * 7) * .09; g.fillRect(x, y, r, r); } // fine grain
  g.globalAlpha = 1; const w = g.createLinearGradient(0, 0, n, n); w.addColorStop(0, "rgba(255,255,255,.12)"); w.addColorStop(.5, "rgba(0,0,0,0)"); w.addColorStop(1, "rgba(0,0,0,.12)"); g.fillStyle = w; g.fillRect(0, 0, n, n); // a soft sheen toward one corner
}
// A cut line (a dark groove with a light lip beside it) through points in face units.
function groove(g, pts, n, dark, light, close = false) {
  for (const [col, d] of [[dark, 0], [light, n * .008]]) { g.strokeStyle = col; g.beginPath(); for (let i = 0; i < pts.length; i += 2) { const x = pts[i] * n + d, y = pts[i + 1] * n + d; if (i === 0) g.moveTo(x, y); else g.lineTo(x, y); } if (close) g.closePath(); g.stroke(); } }
const sq = (m) => [m, m, 1 - m, m, 1 - m, 1 - m, m, 1 - m], dia = (c, r) => [c, c - r, c + r, c, c, c + r, c - r, c];
function makeTextures() {
  TEX.tried = true; const n = TEXN, o = makeCanvas(n), i = makeCanvas(n), gl = makeCanvas(64); if (!o || !i || !gl) return;
  // outside: pale stone engraved with a measured figure: a double frame ruled with ticks, a square turned within it, a circle within
  // that and a small square at its heart; a gold stud at each corner where the seams meet
  { const g = o.getContext("2d"); stoneBase(g, n, A.stone, "#6f6656", "#fbf6ea"); g.lineJoin = "miter"; const D2 = "rgba(66,54,40,.66)", L2 = "rgba(255,250,236,.6)", D3 = "rgba(66,54,40,.42)", L3 = "rgba(255,250,236,.38)";
    g.lineWidth = n * .016; groove(g, sq(.09), n, D2, L2, true); g.lineWidth = n * .008; groove(g, sq(.14), n, D3, L3, true); // the double frame
    g.lineWidth = n * .006; for (let k = 1; k < 8; k++) { const u = .14 + .72 * k / 8, L = k % 2 ? .03 : .05; groove(g, [u, .14, u, .14 + L], n, D3, L3); groove(g, [u, .86, u, .86 - L], n, D3, L3); groove(g, [.14, u, .14 + L, u], n, D3, L3); groove(g, [.86, u, .86 - L, u], n, D3, L3); } // its ruled ticks
    g.lineWidth = n * .014; groove(g, dia(.5, .33), n, D2, L2, true); // the square turned within it
    g.lineWidth = n * .008; { const r = .33 * Math.SQRT1_2; g.strokeStyle = D3; g.beginPath(); g.arc(n * .5, n * .5, n * r, 0, TAU); g.stroke(); g.strokeStyle = L3; g.beginPath(); g.arc(n * .5 + n * .008, n * .5 + n * .008, n * r, 0, TAU); g.stroke(); } // the circle within that
    g.lineWidth = n * .012; groove(g, sq(.43), n, D2, L2, true); // the small square at its heart
    g.lineWidth = n * .005; groove(g, [.14, .14, .43, .43], n, D3, L3); groove(g, [.86, .14, .57, .43], n, D3, L3); groove(g, [.86, .86, .57, .57], n, D3, L3); groove(g, [.14, .86, .43, .57], n, D3, L3); // its diagonals
    g.fillStyle = "rgba(240,199,94,.95)"; for (const [x, y] of [[.045, .045], [.955, .045], [.955, .955], [.045, .955]]) { g.fillRect(n * (x - .028), n * (y - .028), n * .056, n * .056); } // gold studs at the corners
    g.fillStyle = "rgba(255,241,184,.75)"; g.fillRect(n * .485, n * .485, n * .03, n * .03);
    g.strokeStyle = "rgba(60,50,40,.35)"; g.lineWidth = n * .005; g.beginPath(); g.moveTo(n * .92, n * .64); g.lineTo(n * .83, n * .7); g.lineTo(n * .85, n * .79); g.stroke(); // a hairline crack
    TEX.outer = o; }
  // inside: warm ochre stone inlaid with gold: a border, a fine grid of thirds, a square turned on it and lines from its corners to a lit heart
  { const g = i.getContext("2d"); stoneBase(g, n, A.inner, "#5a4426", "#e8c890"); const G1 = "rgba(240,199,94,.9)", G2 = "rgba(240,199,94,.45)";
    g.strokeStyle = G1; g.lineWidth = n * .02; g.strokeRect(n * .08, n * .08, n * .84, n * .84);
    g.strokeStyle = G2; g.lineWidth = n * .007; g.beginPath(); for (const u of [1 / 3, 2 / 3]) { const x = .08 + .84 * u; g.moveTo(n * x, n * .08); g.lineTo(n * x, n * .92); g.moveTo(n * .08, n * x); g.lineTo(n * .92, n * x); } g.stroke(); // the grid of thirds
    g.beginPath(); g.moveTo(n * .08, n * .08); g.lineTo(n * .92, n * .92); g.moveTo(n * .92, n * .08); g.lineTo(n * .08, n * .92); g.stroke(); // lines from its corners
    g.strokeStyle = G1; g.lineWidth = n * .014; g.beginPath(); g.moveTo(n * .5, n * .2); g.lineTo(n * .8, n * .5); g.lineTo(n * .5, n * .8); g.lineTo(n * .2, n * .5); g.closePath(); g.stroke(); // the turned square
    const r = g.createRadialGradient(n * .5, n * .5, 0, n * .5, n * .5, n * .1); r.addColorStop(0, "rgba(255,246,214,.7)"); r.addColorStop(1, "rgba(255,214,120,0)"); g.fillStyle = r; g.fillRect(0, 0, n, n); // its lit heart
    g.fillStyle = "rgba(255,241,184,.95)"; g.fillRect(n * .47, n * .47, n * .06, n * .06); TEX.inner = i; }
  { const g = gl.getContext("2d"), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, "rgba(255,248,220,1)"); r.addColorStop(.25, "rgba(255,226,150,.65)"); r.addColorStop(.6, "rgba(255,196,90,.18)"); r.addColorStop(1, "rgba(255,180,60,0)"); g.fillStyle = r; g.fillRect(0, 0, 64, 64); TEX.glow = gl; }
}
const textures = () => { if (!TEX.tried) makeTextures(); return TEX.outer ? TEX : null; };
const SHADE = Object.freeze(Array.from({ length: 16 }, (_, k) => `rgba(18,12,8,${(.62 * (1 - k / 15)).toFixed(3)})`)), LIFT = Object.freeze(Array.from({ length: 16 }, (_, k) => `rgba(255,246,226,${(.22 * k / 15).toFixed(3)})`));
const GLOW_A = Object.freeze(Array.from({ length: 11 }, (_, k) => `rgba(255,206,110,${(.32 * k / 10).toFixed(3)})`));
// The faces back to front; each a two-sided stone slab: the outer stone when it faces the viewer, the inner (gold-inlaid) when its inside
// does; a rim for its thickness; gold seams that glow and pulse while it is shut (dim open), flaring when a blow rings off.
const RIM = new Float64Array(8), RIM_LIT = Object.freeze(Array.from({ length: 11 }, (_, k) => `rgba(255,214,128,${(.75 * k / 10).toFixed(3)})`));
const BEVEL_LIT = Object.freeze(Array.from({ length: 11 }, (_, k) => `rgba(255,250,232,${(UNFOLDER_FORM.bevel.lit * k / 10).toFixed(3)})`)), BEVEL_DARK = Object.freeze(Array.from({ length: 11 }, (_, k) => `rgba(26,18,10,${(UNFOLDER_FORM.bevel.dark * k / 10).toFixed(3)})`));
// the edges of a face in CORNER order and each one's outward side in the face's own axes (a, b)
const EDGE_A = Int8Array.from([0, 1, 0, -1]), EDGE_B = Int8Array.from([-1, 0, 1, 0]);
function drawFaces(ctx, f, half, lw, seam, clang, t, inner, soft = 1, reduce = false, leak = 0) {
  for (let i = 0; i < 6; i++) { const o = i * 12; ORDER[i] = i; DEPTH[i] = f[o + 1] * V[1] + f[o + 2] * V[2]; }
  for (let i = 1; i < 6; i++) { const k = ORDER[i]; let j = i - 1; while (j >= 0 && DEPTH[ORDER[j]] > DEPTH[k]) { ORDER[j + 1] = ORDER[j]; j--; } ORDER[j + 1] = k; } // back first
  const pulse = reduce ? .85 : .7 + .3 * Math.sin(t * 2.6), glow = Math.max(0, Math.min(1, seam * pulse + clang)), T = textures(), thick = UNFOLDER_FORM.thick * (half / H), Bv = UNFOLDER_FORM.bevel;
  let leaked = !(leak > .02);
  for (let n = 0; n < 6; n++) {
    const i = ORDER[n], o = i * 12, nx = f[o + 3], ny = f[o + 4], nz = f[o + 5], view = nx * V[0] + ny * V[1] + nz * V[2], out = view >= 0, sg = out ? 1 : -1;
    if (!leaked && out) { leaked = true; drawLeak(ctx, f, half, leak); } // shut: the core's light behind its front faces, through the seams
    const lit = .3 + .7 * Math.max(0, sg * (nx * L[0] + ny * L[1] + nz * L[2]));
    const fade = soft < 0 ? (out && ny > .55 && nz < .5 ? UNFOLDER_FORM.wallAlpha : 1) : soft; ctx.globalAlpha = BASE_ALPHA * fade;
    // the slab's thickness: the face pushed back away from the viewer, dark stone
    { const bx = -sg * nx * thick, by = -sg * ny * thick, bz = -sg * nz * thick; for (let k = 0; k < 4; k++) { faceCorner(f, i, CORNER[k * 2], CORNER[k * 2 + 1], half, Q); scr(Q.x + bx, Q.y + by, Q.z + bz); RIM[k * 2] = SX.x; RIM[k * 2 + 1] = SX.y; }
      ctx.beginPath(); ctx.moveTo(RIM[0], RIM[1]); ctx.lineTo(RIM[2], RIM[3]); ctx.lineTo(RIM[4], RIM[5]); ctx.lineTo(RIM[6], RIM[7]); ctx.closePath(); ctx.fillStyle = OUTER[3]; ctx.fill(); if (leak > .05) { ctx.fillStyle = RIM_LIT[Math.round(Math.min(1, leak) * 10)]; ctx.fill(); } } // shut, the light inside catches its slabs' edges
    facePts(f, i, half);
    if (T) { ctx.save(); ctx.transform((PTS[2] - PTS[0]) / TEXN, (PTS[3] - PTS[1]) / TEXN, (PTS[6] - PTS[0]) / TEXN, (PTS[7] - PTS[1]) / TEXN, PTS[0], PTS[1]); ctx.drawImage(out ? T.outer : T.inner, 0, 0); ctx.restore();
      const k = level(lit * (inner ? .9 : 1)); poly(ctx); ctx.fillStyle = SHADE[k]; ctx.fill(); if (k > 11) { ctx.fillStyle = LIFT[k]; ctx.fill(); } }
    else { poly(ctx); ctx.fillStyle = (out ? OUTER : INNER)[level(lit * (inner ? .9 : 1))]; ctx.fill(); } // headless: flat stone
    ctx.strokeStyle = A.outline; ctx.lineWidth = lw; poly(ctx); ctx.stroke();
    // its bevel: each edge whose outward side faces the light catches a bright line, each facing away a dark one (slightly inside the edge)
    for (let k = 0; k < 4; k++) {
      const ea = EDGE_A[k], eb = EDGE_B[k], dx = f[o + 6] * ea + f[o + 9] * eb, dy = f[o + 7] * ea + f[o + 10] * eb, dz = f[o + 8] * ea + f[o + 11] * eb, d = dx * L[0] + dy * L[1] + dz * L[2], m = Math.round(Math.min(1, Math.abs(d) * 1.4) * 10);
      if (m < 2) continue; const k2 = (k + 1) & 3, cx = (PTS[0] + PTS[4]) * .5, cy = (PTS[1] + PTS[5]) * .5, ins = .955;
      ctx.strokeStyle = d > 0 ? BEVEL_LIT[m] : BEVEL_DARK[m]; ctx.lineWidth = lw * Bv.w; ctx.beginPath();
      ctx.moveTo(cx + (PTS[k * 2] - cx) * ins, cy + (PTS[k * 2 + 1] - cy) * ins); ctx.lineTo(cx + (PTS[k2 * 2] - cx) * ins, cy + (PTS[k2 * 2 + 1] - cy) * ins); ctx.stroke(); }
    if (glow > .05) { ctx.strokeStyle = GLOW_A[Math.round(glow * 10)]; ctx.lineWidth = lw * (3 + 2 * glow); poly(ctx); ctx.stroke(); } // the seams' soft glow
    ctx.strokeStyle = GOLD_A[Math.round(Math.max(.3, Math.min(1, .35 + glow * .65)) * 10)]; ctx.lineWidth = lw * (1 + glow * .9); poly(ctx); ctx.stroke(); // the gold seams
    if (clang > .05) { ctx.strokeStyle = A.goldHot; ctx.lineWidth = lw * .8; poly(ctx); ctx.stroke(); }
  }
  ctx.globalAlpha = BASE_ALPHA;
}
// Shut, light leaks between its faces: the core's glow (added) at the cube's centre, drawn between its back faces and its front ones.
function drawLeak(ctx, f, half, leak) {
  const T = textures(); if (!T) return; let x = 0, y = 0, z = 0; for (let i = 0; i < 6; i++) { x += f[i * 12]; y += f[i * 12 + 1]; z += f[i * 12 + 2]; }
  scr(x / 6, y / 6, z / 6); const R = UNFOLDER_FORM.leak.r * half * 2 * S_, op = ctx.globalCompositeOperation, a = ctx.globalAlpha;
  ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = BASE_ALPHA * Math.min(1, leak * UNFOLDER_FORM.leak.alpha); ctx.drawImage(T.glow, SX.x - R, SX.y - R, R * 2, R * 2); ctx.drawImage(T.glow, SX.x - R * .5, SX.y - R * .5, R, R);
  ctx.globalCompositeOperation = op; ctx.globalAlpha = a;
}
// The open core's shafts of light, turning slowly (added).
function drawRays(ctx, C, k, t) {
  if (!(k > .05) || !textures()) return; const Ry = UNFOLDER_FORM.rays; scr(C.x, C.y, C.z); const cx = SX.x, cy = SX.y, Lr = Ry.len * F * S_ * k, wd = Ry.w, op = ctx.globalCompositeOperation;
  ctx.globalCompositeOperation = "lighter"; ctx.fillStyle = A.beam;
  for (let i = 0; i < Ry.n; i++) { const a = t * .35 + i * TAU / Ry.n, l = Lr * (.7 + .3 * Math.sin(t * 1.3 + i * 2.1));
    ctx.globalAlpha = BASE_ALPHA * Ry.alpha * k * (.6 + .4 * Math.sin(t * 2 + i)); ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a - wd) * l, cy + Math.sin(a - wd) * l * SQ); ctx.lineTo(cx + Math.cos(a + wd) * l, cy + Math.sin(a + wd) * l * SQ); ctx.closePath(); ctx.fill(); }
  ctx.globalCompositeOperation = op; ctx.globalAlpha = BASE_ALPHA;
}
// The core's light on the faces round it (a soft white-gold glow, added), then the core itself: an octahedron of white-gold light.
function drawCoreLight(ctx, C, k) {
  const T = textures(); scr(C.x, C.y, C.z); if (!T || !(k > .02)) return; const R = UNFOLDER_FORM.coreLight * S_ * k, op = ctx.globalCompositeOperation;
  ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = BASE_ALPHA * UNFOLDER_FORM.coreLightAlpha * k; ctx.drawImage(T.glow, SX.x - R, SX.y - R, R * 2, R * 2); ctx.globalCompositeOperation = op; ctx.globalAlpha = BASE_ALPHA;
}
function drawCore(ctx, C, t, reduce) {
  const r = C.s * 1.25, x = C.x, y = C.y, z = C.z; scr(x, y, z); const cx = SX.x, cy = SX.y, R = r * S_ * 1.1, pulse = reduce ? 1 : .85 + .15 * Math.sin(t * 5), T = textures();
  if (T) { const G = R * 3.4 * pulse; ctx.drawImage(T.glow, cx - G, cy - G, G * 2, G * 2); } else { ctx.fillStyle = A.coreHalo; ctx.beginPath(); ctx.arc(cx, cy, R * 2.1 * pulse, 0, TAU); ctx.fill(); }
  const sp = C.spin, top = scr(x, y, z + r * 1.4).y, bot = scr(x, y, z - r * 1.4).y;
  for (let k = 0; k < 4; k++) { const a0 = sp + k * Math.PI / 2, a1 = a0 + Math.PI / 2, x0 = cx + Math.cos(a0) * R, y0 = cy + Math.sin(a0) * R * SQ, x1 = cx + Math.cos(a1) * R, y1 = cy + Math.sin(a1) * R * SQ;
    const front = Math.sin(a0 + Math.PI / 4) > 0;
    ctx.fillStyle = front ? A.core : A.goldHot; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineTo(cx, top); ctx.closePath(); ctx.fill();
    ctx.fillStyle = front ? A.goldHot : A.gold; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineTo(cx, bot); ctx.closePath(); ctx.fill(); }
  ctx.strokeStyle = A.goldDim; ctx.lineWidth = Math.max(1, S_ * .012); ctx.beginPath(); ctx.moveTo(cx, top); ctx.lineTo(cx, bot); ctx.stroke();
  ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(cx, cy, Math.max(1, R * .22 * pulse), 0, TAU); ctx.fill(); // its white-hot heart
}

// ---------------------------------------------------------------- the ground
// Its shadow (the faces flattened on the ground, fainter the higher it floats), the marks before each blow, the bursts.
export function drawUnfolderGround(ctx, e, s, now, opts = {}) {
  if (!isUnfolder(e)) return; const quiet = !!opts.quiet, t = quiet ? 0 : now / 1000, lw = Math.max(1, s * .03), gx = (x) => (x + .5) * s, gy = (y) => (y + .6) * s, Fx = e.unfFx;
  S_ = s; OX = 0; OY = 0;
  if (Number.isFinite(e.unfAlt)) { unfolderPose(e, t, POSE, 1); const fade = Math.max(.25, 1 - (Number(e.unfAlt) || 0) / 6);
    ctx.save(); ctx.globalAlpha *= fade * (e.dead ? .6 : 1); ctx.fillStyle = A.shadow;
    for (let i = 0; i < 6; i++) { const o = i * 12; if (Math.abs(POSE.f[o + 5]) < .2) continue; ctx.beginPath(); for (let k = 0; k < 4; k++) { faceCorner(POSE.f, i, CORNER[k * 2], CORNER[k * 2 + 1], POSE.half, Q); const X = gx(Q.x - .5), Y = gy(Q.y - .5); if (k === 0) ctx.moveTo(X, Y); else ctx.lineTo(X, Y); } ctx.closePath(); ctx.fill(); }
    ctx.restore(); }
  if (!Fx) return;
  for (const q of Fx.marks) { if (!q.on) continue; const k = q.total > 0 ? 1 - q.warn / q.total : 1, fill = k > .7 ? D.fillStrong : D.fill, x = gx(q.x), y = gy(q.y);
    ctx.save(); ctx.translate(x, y);
    if (q.kind === "cross") { ctx.rotate(q.a); const fs = F * s; netCells(ctx, q.net, fs); ctx.fillStyle = fill; ctx.fill(); netHinges(ctx, q.net, fs); ctx.strokeStyle = D.edge; ctx.lineWidth = lw * .5; ctx.stroke(); // its cells, the hinges between them
      netOutline(ctx, q.net, fs); ctx.strokeStyle = k > .85 ? D.hot : D.edge; ctx.lineWidth = lw * (q.inner ? 1.4 : 1); ctx.stroke();
      ctx.globalAlpha *= .5 + .5 * k; ctx.scale(Math.max(.05, k), Math.max(.05, k)); netCells(ctx, q.net, fs); ctx.fillStyle = D.fill; ctx.fill(); } // its shadow fills toward the slam
    else if (q.kind === "arc") { const R = q.r * s; ctx.fillStyle = fill; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, R, Math.min(q.a, q.a2), Math.max(q.a, q.a2)); ctx.closePath(); ctx.fill(); ctx.strokeStyle = D.edge; ctx.lineWidth = lw; ctx.stroke();
      ctx.strokeStyle = D.hot; ctx.lineWidth = lw * 1.6; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(q.a) * R, Math.sin(q.a) * R); ctx.stroke(); // the hand where it starts
      ctx.setLineDash?.(DASH); ctx.strokeStyle = D.edge; ctx.beginPath(); ctx.arc(0, 0, R - F * s, Math.min(q.a, q.a2), Math.max(q.a, q.a2)); ctx.stroke(); ctx.setLineDash?.(NO_DASH); } // the tip's ring: jump it there
    else if (q.kind === "square") { const r = q.r * s; ctx.rotate(q.a); ctx.fillStyle = fill; ctx.fillRect(-r, -r, r * 2, r * 2); ctx.strokeStyle = k > .85 ? D.hot : D.edge; ctx.lineWidth = lw; ctx.strokeRect(-r, -r, r * 2, r * 2); }
    else if (q.kind === "cage") { const r = q.r * s; ctx.fillStyle = fill; ctx.fillRect(-r, -r, r * 2, r * 2); ctx.strokeStyle = D.hot; ctx.lineWidth = lw * 1.8; ctx.strokeRect(-r, -r, r * 2, r * 2); }
    else if (q.kind === "grid") { const r = q.r * s; ctx.strokeStyle = D.edge; ctx.lineWidth = lw; ctx.setLineDash?.(DASH); ctx.strokeRect(-r, -r, r * 2, r * 2); ctx.setLineDash?.(NO_DASH); }
    ctx.restore(); }
  // the Theorem's lines: faint, brightening through each one's tell, a beam as it fires
  const C = UNFOLDER.theorem;
  for (const L of Fx.lines) { if (!L.on) continue; const tell = Math.max(0, Math.min(1, L.t / C.tell)), firing = L.t >= C.tell;
    ctx.strokeStyle = firing ? A.beamHot : L.t > 0 ? D.edge : D.fill; ctx.lineWidth = firing ? Math.max(2, C.half * 2 * s) : lw * (L.t > 0 ? 1 + tell * 2.2 : .8);
    ctx.beginPath(); ctx.moveTo(gx(L.x0), gy(L.y0)); ctx.lineTo(gx(L.x1), gy(L.y1)); ctx.stroke();
    if (firing) { ctx.strokeStyle = A.beam; ctx.lineWidth = Math.max(1, C.half * s * .6); ctx.stroke(); } }
  // the cage's standing walls: their footing on the ground (the faces stand on them: the body)
  for (const W of Fx.walls) { if (!W.on || W.broken) continue; ctx.strokeStyle = A.goldDim; ctx.lineWidth = lw * 2.2; ctx.beginPath(); ctx.moveTo(gx(W.x0), gy(W.y0)); ctx.lineTo(gx(W.x1), gy(W.y1)); ctx.stroke(); }
  for (const b of Fx.bursts) { if (!b.on) continue; const k = b.t / (b.total || 1), x = gx(b.x), y = gy(b.y), r = b.r * s * (.6 + .6 * k);
    ctx.save(); ctx.globalAlpha *= Math.max(0, 1 - k);
    if (b.kind === 0 || b.kind === 4) { ctx.translate(x, y); ctx.rotate(b.a); netOutline(ctx, b.net, F * s * (1 + k * .08)); ctx.strokeStyle = A.dust; ctx.lineWidth = lw * (3 - 2 * k); ctx.stroke(); } // the net's dust ring
    else { ctx.strokeStyle = b.kind === 3 ? A.gold : A.dust; ctx.lineWidth = lw * (3 - 2 * k); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke(); }
    ctx.restore(); }
}
const DASH = [6, 5], NO_DASH = [];
// A net's cells (UNFOLDER_NETS; face side `f` pixels, the heading along +x, the hub at the origin), its outline (every cell edge with no
// cell beyond it) and its hinges (every edge two cells share), read once into flat segment lists (module load).
const NET_LINES = Object.freeze(UNFOLDER_NETS.map((N) => {
  const has = (u, v) => N.cells.some((c) => c[0] === u && c[1] === v), outl = [], hin = [];
  for (const [u, v] of N.cells) for (const [du, dv] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x0 = u + du * .5 + dv * .5, y0 = v + dv * .5 + du * .5, x1 = u + du * .5 - dv * .5, y1 = v + dv * .5 - du * .5;
    if (!has(u + du, v + dv)) outl.push(x0, y0, x1, y1); else if (du + dv > 0) hin.push(x0, y0, x1, y1); }
  return Object.freeze({ outline: Float32Array.from(outl), hinges: Float32Array.from(hin) });
}));
function netCells(ctx, net, f) { const N = UNFOLDER_NETS[net] || UNFOLDER_NETS[0], h = f / 2; ctx.beginPath(); for (const c of N.cells) { const x = c[0] * f, y = c[1] * f; ctx.moveTo(x - h, y - h); ctx.lineTo(x + h, y - h); ctx.lineTo(x + h, y + h); ctx.lineTo(x - h, y + h); ctx.closePath(); } }
function segs(ctx, L, f) { ctx.beginPath(); for (let i = 0; i < L.length; i += 4) { ctx.moveTo(L[i] * f, L[i + 1] * f); ctx.lineTo(L[i + 2] * f, L[i + 3] * f); } }
const netOutline = (ctx, net, f) => segs(ctx, (NET_LINES[net] || NET_LINES[0]).outline, f), netHinges = (ctx, net, f) => segs(ctx, (NET_LINES[net] || NET_LINES[0]).hinges, f);

// ---------------------------------------------------------------- Fold (its Echo): a stone face hovering where she stepped, then down
export function drawFoldFaces(ctx, faces, s, now, quiet = false) {
  if (!faces) return; void now; void quiet;
  for (const q of faces) { if (!q.on) continue; const k = Math.min(1, q.t / .5), lift = q.struck ? 0 : (1 - k * k) * .9, a = q.struck ? Math.max(0, 1 - q.fade / .45) : 1, x = q.x * s, y = (q.y + .15) * s, h = .5 * s;
    ctx.save(); ctx.globalAlpha *= a; ctx.fillStyle = A.shadow; ctx.fillRect(x - h, y - h, h * 2, h * 2);
    const yy = y - lift * ZK * s; ctx.fillStyle = OUTER[10]; ctx.fillRect(x - h, yy - h, h * 2, h * 2); ctx.strokeStyle = GOLD_A[q.struck ? 10 : 7]; ctx.lineWidth = Math.max(1, s * .05); ctx.strokeRect(x - h, yy - h, h * 2, h * 2);
    ctx.restore(); }
}
