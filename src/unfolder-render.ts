// The Unfolder in the Standard View: its six face plates drawn from the shared pose (unfolder-rig.ts), each a parallelogram (a square
// face seen at its hinge angle in the view's slant), back to front; pale stone outside, warm gold-veined stone inside, gold seams along
// every edge that blaze while it is shut and dim as it opens; its core a glowing octahedron (only once it has opened); the Hypercube's
// inner cube counter-rotating inside it. On the ground (drawUnfolderGround): its shadow, and every mark before a blow: the Net Stamp's
// cross (the pair's second turned 45 degrees), the Strip's swept arc, the Edge Roll's footprints, the Crown's cage, the Theorem's grid
// and its lines arming one at a time, and the bursts where faces land. Fold's faces (its Echo) too (drawFoldFaces).
// Drawing only; nothing here feeds back into the game. Scratch records only: no allocation per frame (colour strings precomputed).
import { UNFOLDER, isUnfolder } from "./unfolder.ts";
import { createUnfolderPose, unfolderPose, faceCorner } from "./unfolder-rig.ts";

const TAU = Math.PI * 2, F = UNFOLDER.face, H = F / 2;
// An original palette: pale limestone outside, warm ochre stone inside, gold in the seams, a white-gold core.
export const UNFOLDER_ART = Object.freeze({
  stone: "#d8d1c1", stoneDark: "#8f877a", inner: "#b8955a", innerDark: "#6c5434", gold: "#f0c75e", goldHot: "#fff1b8", goldDim: "#9c7a34",
  core: "#fff6d6", coreHalo: "rgba(255,226,140,.38)", outline: "rgba(28,22,14,.55)", vein: "rgba(255,214,120,.55)", carve: "rgba(70,60,46,.35)",
  shadow: "rgba(16,12,8,.28)", dust: "rgba(214,200,170,.55)", beam: "#ffe7a0", beamHot: "#fffbe8",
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
export const UNFOLDER_FORM = Object.freeze({ lift: .75, portrait: .32, coreSquash: .55, netAlpha: .8, wallAlpha: .45 });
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
  const soft = POSE.shape === "crown" ? -1 : POSE.open > .5 && POSE.alt > .4 ? UNFOLDER_FORM.netAlpha : 1;
  drawFaces(ctx, POSE.f, POSE.half, lw, POSE.seam, clang, t, false, soft);
  if (POSE.core.s > .02) drawCore(ctx, POSE.core, t, reduce);
  if (POSE.inner.s > .02) drawFaces(ctx, POSE.inner.f, POSE.inner.s * H, lw * .8, Math.max(.6, POSE.seam), 0, t, true);
  ctx.restore(); return true;
}
const PORT = { kind: "unfolder", x: 0, y: 0, unfShape: "cube", unfOpen: 0, unfAlt: .2, unfYaw: .55, unfTilt: .42, unfSeam: 1, unfCore: 0, unfHyper: 0 };
const PORTRAIT_SRC = (e) => { PORT.x = Number(e.x) || 0; PORT.y = Number(e.y) || 0; return PORT; };
// The faces back to front; each two-sided: the outer stone when it faces the viewer, the inner (gold-veined) when its inside does.
function drawFaces(ctx, f, half, lw, seam, clang, t, inner, soft = 1) {
  for (let i = 0; i < 6; i++) { const o = i * 12; ORDER[i] = i; DEPTH[i] = f[o + 1] * V[1] + f[o + 2] * V[2]; }
  for (let i = 1; i < 6; i++) { const k = ORDER[i]; let j = i - 1; while (j >= 0 && DEPTH[ORDER[j]] > DEPTH[k]) { ORDER[j + 1] = ORDER[j]; j--; } ORDER[j + 1] = k; } // back first
  const glow = Math.max(0, Math.min(1, seam * .85 + clang)), gw = lw * (1.2 + glow * 1.4);
  for (let n = 0; n < 6; n++) {
    const i = ORDER[n], o = i * 12, nx = f[o + 3], ny = f[o + 4], nz = f[o + 5], view = nx * V[0] + ny * V[1] + nz * V[2], out = view >= 0, sg = out ? 1 : -1;
    const lit = .3 + .7 * Math.max(0, sg * (nx * L[0] + ny * L[1] + nz * L[2]));
    const fade = soft < 0 ? (out && ny > .55 && nz < .5 ? UNFOLDER_FORM.wallAlpha : 1) : soft; ctx.globalAlpha = BASE_ALPHA * fade;
    facePts(f, i, half); poly(ctx); ctx.fillStyle = (out ? OUTER : INNER)[level(lit * (inner ? .9 : 1))]; ctx.fill();
    if (!out) { ctx.strokeStyle = A.vein; ctx.lineWidth = lw * .8; ctx.beginPath(); ctx.moveTo((PTS[0] + PTS[2]) / 2, (PTS[1] + PTS[3]) / 2); ctx.lineTo((PTS[4] + PTS[6]) / 2, (PTS[5] + PTS[7]) / 2); ctx.moveTo((PTS[2] + PTS[4]) / 2, (PTS[3] + PTS[5]) / 2); ctx.lineTo((PTS[6] + PTS[0]) / 2, (PTS[7] + PTS[1]) / 2); ctx.stroke(); } // its inside: a gold cross of veins
    else { const mx = (PTS[0] + PTS[2] + PTS[4] + PTS[6]) / 4, my = (PTS[1] + PTS[3] + PTS[5] + PTS[7]) / 4, k = .68; ctx.strokeStyle = A.carve; ctx.lineWidth = lw * .7; ctx.beginPath();
      for (let c = 0; c < 4; c++) { const X = mx + (PTS[c * 2] - mx) * k, Y = my + (PTS[c * 2 + 1] - my) * k; if (c === 0) ctx.moveTo(X, Y); else ctx.lineTo(X, Y); } ctx.closePath(); ctx.stroke(); } // its outside: a carved inner square
    ctx.strokeStyle = A.outline; ctx.lineWidth = lw; poly(ctx); ctx.stroke();
    ctx.strokeStyle = GOLD_A[Math.round(Math.max(.25, glow) * 10)]; ctx.lineWidth = gw; poly(ctx); ctx.stroke(); // the gold seams
    if (clang > .05) { ctx.strokeStyle = A.goldHot; ctx.lineWidth = lw * .8; poly(ctx); ctx.stroke(); }
  }
  ctx.globalAlpha = BASE_ALPHA;
}
// The core: an octahedron of white-gold light (four upper and four lower facets), a halo round it.
function drawCore(ctx, C, t, reduce) {
  const r = C.s, x = C.x, y = C.y, z = C.z; scr(x, y, z); const cx = SX.x, cy = SX.y, R = r * S_ * 1.1, pulse = reduce ? 1 : .85 + .15 * Math.sin(t * 5);
  ctx.fillStyle = A.coreHalo; ctx.beginPath(); ctx.arc(cx, cy, R * 2.1 * pulse, 0, TAU); ctx.fill();
  const sp = C.spin, top = scr(x, y, z + r * 1.4).y, bot = scr(x, y, z - r * 1.4).y;
  for (let k = 0; k < 4; k++) { const a0 = sp + k * Math.PI / 2, a1 = a0 + Math.PI / 2, x0 = cx + Math.cos(a0) * R, y0 = cy + Math.sin(a0) * R * SQ, x1 = cx + Math.cos(a1) * R, y1 = cy + Math.sin(a1) * R * SQ;
    const front = Math.sin(a0 + Math.PI / 4) > 0, shade = front ? A.core : A.goldHot;
    ctx.fillStyle = shade; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineTo(cx, top); ctx.closePath(); ctx.fill();
    ctx.fillStyle = front ? A.goldHot : A.gold; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineTo(cx, bot); ctx.closePath(); ctx.fill(); }
  ctx.strokeStyle = A.goldDim; ctx.lineWidth = Math.max(1, S_ * .012); ctx.beginPath(); ctx.moveTo(cx, top); ctx.lineTo(cx, bot); ctx.stroke();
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
    if (q.kind === "cross") { ctx.rotate(q.a); crossPath(ctx, F * s); ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = k > .85 ? D.hot : D.edge; ctx.lineWidth = lw * (q.inner ? 1.4 : 1); ctx.stroke();
      ctx.globalAlpha *= .5 + .5 * k; ctx.scale(Math.max(.05, k), Math.max(.05, k)); crossPath(ctx, F * s); ctx.fillStyle = D.fill; ctx.fill(); } // its shadow fills toward the slam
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
    if (b.kind === 0 || b.kind === 4) { ctx.translate(x, y); ctx.rotate(b.a); crossPath(ctx, F * s * (1 + k * .08)); ctx.strokeStyle = A.dust; ctx.lineWidth = lw * (3 - 2 * k); ctx.stroke(); } // the cross's dust ring
    else { ctx.strokeStyle = b.kind === 3 ? A.gold : A.dust; ctx.lineWidth = lw * (3 - 2 * k); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke(); }
    ctx.restore(); }
}
const DASH = [6, 5], NO_DASH = [];
// The cross net's outline (face side `f` pixels), the column along +x: cells -1..2, arms at cell 0.
function crossPath(ctx, f) { const h = f / 2; ctx.beginPath(); ctx.moveTo(-f - h, -h); ctx.lineTo(-h, -h); ctx.lineTo(-h, -f - h); ctx.lineTo(h, -f - h); ctx.lineTo(h, -h); ctx.lineTo(2 * f + h, -h); ctx.lineTo(2 * f + h, h); ctx.lineTo(h, h); ctx.lineTo(h, f + h); ctx.lineTo(-h, f + h); ctx.lineTo(-h, h); ctx.lineTo(-f - h, h); ctx.closePath(); }

// ---------------------------------------------------------------- Fold (its Echo): a stone face hovering where she stepped, then down
export function drawFoldFaces(ctx, faces, s, now, quiet = false) {
  if (!faces) return; void now; void quiet;
  for (const q of faces) { if (!q.on) continue; const k = Math.min(1, q.t / .5), lift = q.struck ? 0 : (1 - k * k) * .9, a = q.struck ? Math.max(0, 1 - q.fade / .45) : 1, x = q.x * s, y = (q.y + .15) * s, h = .5 * s;
    ctx.save(); ctx.globalAlpha *= a; ctx.fillStyle = A.shadow; ctx.fillRect(x - h, y - h, h * 2, h * 2);
    const yy = y - lift * ZK * s; ctx.fillStyle = OUTER[10]; ctx.fillRect(x - h, yy - h, h * 2, h * 2); ctx.strokeStyle = GOLD_A[q.struck ? 10 : 7]; ctx.lineWidth = Math.max(1, s * .05); ctx.strokeRect(x - h, yy - h, h * 2, h * 2);
    ctx.restore(); }
}
