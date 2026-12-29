// Moonfall's look (moonfall.ts; presentation only). Standard View draws flat on the canvas (drawMoonfallEffects, from
// combat-visuals.ts); Close View writes two baked meshes, the cratered moon and a meteorite (writeMoonfallMeshes, into the model
// buffer inside MOONFALL_TRIANGLES), and its glows, trails, tethers, shockwave, scorch and dust as decal cards
// (drawMoonfallCloseFx, close-view.js?v=r1528-15bd09bdb2a1's card/flat/ribbon helpers). Nothing allocates per frame: meshes are baked once at load,
// every frame reads the fixed pools in game.moonbeam.moonfall.
//   moonlit foes  a fuchsia-violet glow under and round each, growing with its stacks and brighter at full (a pulsing ring), and
//                 a faint tether to the anchor while it is drawn in.
//   the moon      a pale silver sphere with craters, its leading face burning, falling from `height` tiles up and `slant` tiles
//                 from the north and a little beyond its target, with a fiery trail; the landing throws a shockwave, dust and a scorched crater.
//   meteorites    small burning rocks on short trails, landing in a flash.
// Reduced motion: no tumble, no pulse, no dust thrown, and (moonfall.ts) a shorter fall; the screen shake is the game's own,
// which reduced motion already stills.
import { MOONFALL } from './moonfall.js?v=r1528-15bd09bdb2a1';
export const MOONFALL_LOOK = Object.freeze({
  glow: 0xd14bff, glowFull: 0xf6b0ff, tether: 0xc070ff, fire: 0xff7a22, fireHot: 0xffe08a,
  css: Object.freeze({ glow: '209,75,255', glowFull: '246,176,255', fire: '255,122,34', fireHot: '255,224,138', moon: '#d9dde3', moonDark: '#8d939c', rim: '#f4f6f8', rock: '#4a3b31' }),
  moon: Object.freeze([.78, .8, .84]), crater: Object.freeze([.34, .36, .41]), rimLight: Object.freeze([.95, .96, .98]), burn: Object.freeze([.95, .45, .14]), // lit from within: the model program brightens these
  rock: Object.freeze([.34, .28, .24]), rockHot: Object.freeze([1, .5, .16]),
  moonRadius: 1.15, rockRadius: .2, height: 9, slant: 2, rockHeight: 6, rockSlant: 1.6, trail: 6, closeViewDy: .37,
  glowRadius: Object.freeze([.32, .62]), glowAlpha: Object.freeze([.22, .7]), pulse: 5,
});
const L = MOONFALL_LOOK;
const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, Number.isFinite(v) ? v : lo));
const ease = (x) => 1 - (1 - clamp(x)) * (1 - clamp(x));
// Where a falling body is (rule coordinates and height): `k` 0 at its start, 1 on landing. Writes into `out`.
export function moonPoint(M, out) {
  const k = clamp(M.fall > 0 ? M.t / M.fall : 1), e = 1 - k, off = L.slant * e;
  const ex = M.dx * .5, ey = M.dy * .5 - 1, el = Math.hypot(ex, ey) || 1; out.ex = ex / el; out.ey = ey / el; out.x = M.x + out.ex * off; out.y = M.y + out.ey * off; // in from the north, a little beyond: in view in both cameras
  out.z = L.moonRadius * .9 + (L.height - L.moonRadius * .9) * e; out.k = k; return out;
}
export function rockPoint(q, out) {
  const k = clamp(q.fall > 0 ? q.t / q.fall : 1), e = 1 - k, a = (q.seed % 360) * Math.PI / 180, off = L.rockSlant * e;
  out.x = q.x + Math.cos(a) * off; out.y = q.y + Math.sin(a) * off; out.z = L.rockRadius + (L.rockHeight - L.rockRadius) * e; out.k = k; out.dx = -Math.cos(a); out.dy = -Math.sin(a); return out;
}
// ---------------------------------------------------------------- meshes (baked once)
// The moon: a UV sphere, its vertices coloured by craters (a dark floor, a bright rim) and its leading lower face burning (local +x
// is the way it travels, -z down). 16 segments x 12 rings: 352 triangles. The meteorite: a jittered icosahedron, 20 triangles.
const CRATERS = Object.freeze([[.9, .2, .4, .42], [.2, .9, .3, .34], [-.6, .5, .6, .4], [.3, -.8, .5, .3], [-.4, -.6, -.2, .36], [.6, .5, -.4, .28], [-.9, .1, -.3, .32], [.1, .2, .95, .3], [.5, -.3, .8, .24], [-.2, .7, -.7, .26]]);
function moonColour(v) {
  let floor = 0, rim = 0;
  for (const c of CRATERS) { const l = Math.hypot(c[0], c[1], c[2]), d = Math.acos(clamp((v[0] * c[0] + v[1] * c[1] + v[2] * c[2]) / l, -1, 1)), r = c[3];
    if (d < r) floor = Math.max(floor, 1 - d / r * .5); else if (d < r * 1.3) rim = Math.max(rim, 1 - (d - r) / (r * .3)); }
  const sun = .72 + .28 * clamp(v[0] * .3 - v[1] * .4 + v[2] * .86, -1, 1), heat = clamp((v[0] * .75 - v[2] * .65 - .15) / .7);
  return [0, 1, 2].map((i) => ((L.moon[i] * (1 - floor) + L.crater[i] * floor) * (1 - rim * .4) + L.rimLight[i] * rim * .4) * sun * (1 - heat * .75) + L.burn[i] * heat * .75);
}
function sphere(seg, rings) {
  const tris = [], P = (i, j) => { const th = Math.PI * j / rings, ph = Math.PI * 2 * i / seg; return [Math.sin(th) * Math.cos(ph), Math.sin(th) * Math.sin(ph), Math.cos(th)]; };
  for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) { const a = P(i, j), b = P(i + 1, j), c = P(i + 1, j + 1), d = P(i, j + 1);
    if (j > 0) tris.push(a, b, c); if (j < rings - 1) tris.push(a, c, d); }
  return tris;
}
function ico() {
  const t = (1 + Math.sqrt(5)) / 2, V = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map((p, i) => { const l = Math.hypot(...p), j = .82 + .3 * ((i * 7919) % 11) / 10; return p.map((x) => x / l * j); });
  const F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  const tris = []; for (const f of F) tris.push(V[f[0]], V[f[1]], V[f[2]]); return tris;
}
// A baked mesh: per vertex x y z, nx ny nz, r g b (9 floats); smooth normals for the moon, flat for the rock.
function bake(tris, colour, smooth) {
  const m = new Float32Array(tris.length * 9);
  for (let i = 0; i < tris.length; i += 3) { const a = tris[i], b = tris[i + 1], c = tris[i + 2], ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    for (let k = 0; k < 3; k++) { const p = tris[i + k], o = (i + k) * 9, pl = Math.hypot(p[0], p[1], p[2]) || 1, col = colour(p);
      m[o] = p[0]; m[o + 1] = p[1]; m[o + 2] = p[2]; m[o + 3] = smooth ? p[0] / pl : nx; m[o + 4] = smooth ? p[1] / pl : ny; m[o + 5] = smooth ? p[2] / pl : nz; m[o + 6] = col[0]; m[o + 7] = col[1]; m[o + 8] = col[2]; } }
  return m;
}
const rockColour = (p) => { const heat = clamp((p[0] * .8 - p[2] * .5) / .9); return [0, 1, 2].map((i) => L.rock[i] * (1 - heat) + L.rockHot[i] * heat); };
export const MOONFALL_MESHES = Object.freeze({ moon: bake(sphere(16, 12), moonColour, true), rock: bake(ico(), rockColour, false) });
export const moonfallMeshTriangles = (kind) => (MOONFALL_MESHES[kind]?.length || 0) / 27;
export const MOONFALL_TRIANGLES = moonfallMeshTriangles('moon') + MOONFALL.pools.rocks * moonfallMeshTriangles('rock');
const tierRocks = (tier) => tier === 'full' ? MOONFALL.pools.rocks : tier === 'balanced' ? 8 : 4;
export const moonfallMeshBudget = (tier) => moonfallMeshTriangles('moon') + tierRocks(tier) * moonfallMeshTriangles('rock');
const LIT = 2; // close-view-models.ts LIT_ALPHA: lit from within (the moon glows in the dark)
// One mesh at (x, y, z), scaled `r`, turned `yaw` about z and tumbled `roll` about its own x. Returns the new offset.
function writeMesh(out, offset, end, m, x, y, z, r, yaw, roll) {
  if (offset + m.length / 9 * 10 > Math.min(end, out.length) || !Number.isFinite(x + y + z + r + yaw + roll)) return offset;
  const c = Math.cos(yaw), s = Math.sin(yaw), cr = Math.cos(roll), sr = Math.sin(roll);
  for (let i = 0; i < m.length; i += 9) {
    const ly = m[i + 1] * cr - m[i + 2] * sr, lz = m[i + 1] * sr + m[i + 2] * cr, ny = m[i + 4] * cr - m[i + 5] * sr, nz = m[i + 4] * sr + m[i + 5] * cr;
    out[offset++] = x + (m[i] * c - ly * s) * r; out[offset++] = y + (m[i] * s + ly * c) * r; out[offset++] = z + lz * r;
    out[offset++] = m[i + 3] * c - ny * s; out[offset++] = m[i + 3] * s + ny * c; out[offset++] = nz;
    out[offset++] = m[i + 6]; out[offset++] = m[i + 7]; out[offset++] = m[i + 8]; out[offset++] = LIT + 1;
  }
  return offset;
}
const MP = { x: 0, y: 0, z: 0, k: 0, dx: 0, dy: 0, ex: 0, ey: -1 }, RP = { x: 0, y: 0, z: 0, k: 0, dx: 0, dy: 0 };
// Close View: the moon and the meteorites in the air. `ground(x, y)`: the floor's height there. Returns the new offset.
export function writeMoonfallMeshes(out, offset, end, g, ground, tier = 'balanced', reduce = false, nowMs = 0) {
  const K = g?.moonbeam?.moonfall; if (!K) return offset; const dy = L.closeViewDy, most = tierRocks(tier); let rocks = 0;
  if (K.moon.on) { moonPoint(K.moon, MP); const y = MP.y + dy; offset = writeMesh(out, offset, end, MOONFALL_MESHES.moon, MP.x, y, MP.z + ground(MP.x, y), L.moonRadius, Math.atan2(-MP.ey, -MP.ex), 0); }
  for (const q of K.rocks) { if (!q.on || q.landed || q.wait > 0 || rocks >= most) continue; rocks++; rockPoint(q, RP); const y = RP.y + dy;
    offset = writeMesh(out, offset, end, MOONFALL_MESHES.rock, RP.x, y, RP.z + ground(RP.x, y), L.rockRadius * (q.flavour ? .7 : 1), Math.atan2(RP.dy, RP.dx), reduce ? 0 : nowMs / 1000 * 6 + q.seed); }
  return offset;
}
const foeOf = (g, id) => { for (const e of g.enemies || []) if (String(e.id) === id) return e; return null; };
// Close View's cards: `card(X, Y, z0, z1, hw, kind, a, colour, li)` (close-view.ts), `flat(X, Y, r, kind, a, colour, li)` on the
// floor, `ribbon(x0, y0, z0, x1, y1, z1, w, a, colour)` a streak from tail to head (heights over the floor). Returns cards drawn.
export function drawMoonfallCloseFx(g, card, flat, ribbon, reduce = false, nowMs = 0) {
  const K = g?.moonbeam?.moonfall; if (!K) return 0; const dy = L.closeViewDy, cap = MOONFALL.stacks.cap; let n = 0;
  const anchor = K.anchor ? foeOf(g, K.anchor) : null;
  for (const r of K.marks) { if (!r.on) continue; const e = foeOf(g, r.id); if (!e || e.dead) continue;
    const f = clamp(r.n / cap), full = r.n >= cap - 1e-6, X = e.x + .5, Y = e.y + .82, pulse = full && !reduce ? .75 + .25 * Math.sin(nowMs / 1000 * L.pulse) : 1;
    const R = L.glowRadius[0] + (L.glowRadius[1] - L.glowRadius[0]) * f, A = (L.glowAlpha[0] + (L.glowAlpha[1] - L.glowAlpha[0]) * f) * pulse, col = full ? L.glowFull : L.glow;
    flat(X, Y, R * 1.4, 11, A * .8, col, 0); card(X, Y, .1, .9 + .5 * f, R, 11, A * .55, col, 0); n += 2;
    if (anchor && r.pulled && anchor !== e) { ribbon(X, Y, .35, anchor.x + .5, anchor.y + .82, .35, .05, .3, L.tether); n++; } }
  if (K.moon.on) { moonPoint(K.moon, MP); const X = MP.x, Y = MP.y + dy, R = L.moonRadius;
    for (let i = 1; i <= 5; i++) { const t = .15 + i / 5, x = X + MP.ex * t * 1.6, y = Y + MP.ey * t * 1.6, z = MP.z + t * 2.2, w = R * (1.15 - t * .55); card(x, y, z - w, z + w, w, 11, .75 * (1 - t * .8), i < 3 ? L.fireHot : L.fire, 0); n++; }
    ribbon(X + MP.ex * L.trail * .6, Y + MP.ey * L.trail * .6, MP.z + L.trail, X, Y, MP.z, R * .9, .7, L.fire);
    flat(K.moon.x, K.moon.y + dy, MOONFALL.splash.radius * (.4 + .6 * MP.k), 11, .25 + .35 * MP.k, L.fire, 0); n += 2; } // the mark it falls on
  for (const q of K.rocks) { if (!q.on || q.wait > 0) continue; rockPoint(q, RP); const X = RP.x, Y = RP.y + dy;
    if (q.landed) { const t = 1 - clamp(q.life / MOONFALL.look.rockGlow); flat(X, Y, .3 + .6 * t, 11, .8 * (1 - t), L.fire, 0); n++; continue; }
    ribbon(X - RP.dx * 1.2, Y - RP.dy * 1.2, RP.z + 2, X, Y, RP.z, .16, .75, L.fire); card(X, Y, RP.z - .22, RP.z + .22, .22, 11, .6, L.fireHot, 0); n += 2; }
  for (const q of K.scars) { if (!q.on) continue; const t = 1 - clamp(q.life / q.max), Y = q.y + dy;
    flat(q.x, Y, q.r * .7, 0, .6 * (1 - t * t), 0, 0); n++; // the scorched crater
    if (t < .45) { const w = t / .45; flat(q.x, Y, q.r * (.3 + 1.1 * ease(w)), 11, .9 * (1 - w), L.fireHot, 0); card(q.x, Y, 0, 1.6 * (1 - w) + .2, q.r * .5 * (1 - w) + .2, 11, .8 * (1 - w), L.fire, 0); n += 2; }
    if (!reduce && t < .8) for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + q.x, d = q.r * (.3 + .8 * ease(t)); card(q.x + Math.cos(a) * d, Y + Math.sin(a) * d, .1 + t * .8, .5 + t * 1.2, .25 + .3 * t, 0, .35 * (1 - t), 0, 0); n++; } }
  return n;
}
// ---------------------------------------------------------------- Standard View
const PT = { x: 0, y: 0 };
const rgba = (c, a) => `rgba(${c},${clamp(a).toFixed(3)})`;
function drawMoonDisc(ctx, x, y, R) {
  const C = L.css; ctx.fillStyle = rgba(C.fire, .55); ctx.beginPath(); ctx.arc(x, y, R * 1.18, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = C.moon; ctx.beginPath(); ctx.arc(x, y, R, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(40,44,52,.28)'; ctx.beginPath(); ctx.arc(x + R * .22, y + R * .22, R * .86, 0, Math.PI * 2); ctx.fill(); // the shaded side
  for (const c of CRATERS) { if (c[2] < -.2) continue; const cx = x + c[0] * R * .7, cy = y + c[1] * R * .7, r = c[3] * R * .8;
    ctx.fillStyle = C.moonDark; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = C.rim; ctx.lineWidth = Math.max(1, R * .05); ctx.beginPath(); ctx.arc(cx, cy, r, Math.PI * .9, Math.PI * 1.9); ctx.stroke(); }
  ctx.strokeStyle = rgba(C.fireHot, .85); ctx.lineWidth = Math.max(1.5, R * .1); ctx.beginPath(); ctx.arc(x, y, R, -Math.PI * .1, Math.PI * .9); ctx.stroke(); // the burning leading edge
}
export function drawMoonfallEffects(ctx, game, toScreen, s, reduce = false, nowMs = 0) {
  const K = game?.moonbeam?.moonfall; if (!K) return; const C = L.css, cap = MOONFALL.stacks.cap;
  ctx.save(); try {
    const anchor = K.anchor ? foeOf(game, K.anchor) : null; let ax = 0, ay = 0; if (anchor) { PT.x = anchor.x + .5; PT.y = anchor.y + .45; const a = toScreen(PT); ax = a[0]; ay = a[1]; }
    for (const r of K.marks) { if (!r.on) continue; const e = foeOf(game, r.id); if (!e || e.dead) continue;
      PT.x = e.x + .5; PT.y = e.y + .45; const p = toScreen(PT), x = p[0], y = p[1], f = clamp(r.n / cap), full = r.n >= cap - 1e-6, pulse = full && !reduce ? .75 + .25 * Math.sin(nowMs / 1000 * L.pulse) : 1;
      const R = s * (L.glowRadius[0] + (L.glowRadius[1] - L.glowRadius[0]) * f), A = (L.glowAlpha[0] + (L.glowAlpha[1] - L.glowAlpha[0]) * f) * pulse, col = full ? C.glowFull : C.glow;
      if (anchor && r.pulled && anchor !== e) { ctx.strokeStyle = rgba(C.glow, .32); ctx.lineWidth = Math.max(1, s * .04); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(ax, ay); ctx.stroke(); }
      ctx.fillStyle = rgba(col, A * .7); ctx.beginPath(); ctx.ellipse(x, y + s * .25, R * 1.25, R * .55, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = rgba(col, A); ctx.lineWidth = Math.max(1, s * (full ? .07 : .04)); ctx.beginPath(); ctx.ellipse(x, y, R, R * .9, 0, 0, Math.PI * 2); ctx.stroke(); }
    for (const q of K.scars) { if (!q.on) continue; PT.x = q.x; PT.y = q.y; const p = toScreen(PT), t = 1 - clamp(q.life / q.max), R = q.r * s;
      ctx.fillStyle = rgba('18,12,10', .55 * (1 - t * t)); ctx.beginPath(); ctx.ellipse(p[0], p[1], R * .75, R * .45, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = rgba('60,40,30', .7 * (1 - t)); ctx.lineWidth = Math.max(1, s * .06); ctx.beginPath(); ctx.ellipse(p[0], p[1], R * .5, R * .3, 0, 0, Math.PI * 2); ctx.stroke(); // the crater's lip
      if (t < .5) { const w = t / .5, rr = R * (.3 + 1.1 * ease(w)); ctx.strokeStyle = rgba(C.fireHot, .9 * (1 - w)); ctx.lineWidth = Math.max(2, s * .12 * (1 - w)); ctx.beginPath(); ctx.ellipse(p[0], p[1], rr, rr * .6, 0, 0, Math.PI * 2); ctx.stroke(); }
      if (!reduce && t < .8) { ctx.fillStyle = rgba('138,130,120', .4 * (1 - t)); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + q.x, d = R * (.3 + .8 * ease(t)); ctx.beginPath(); ctx.arc(p[0] + Math.cos(a) * d, p[1] + Math.sin(a) * d * .6 - t * s * .6, s * (.12 + .2 * t), 0, Math.PI * 2); ctx.fill(); } } }
    for (const q of K.rocks) { if (!q.on || q.wait > 0) continue; rockPoint(q, RP); PT.x = RP.x; PT.y = RP.y; const p = toScreen(PT), x = p[0], y = p[1] - RP.z * s * .5;
      if (q.landed) { const t = 1 - clamp(q.life / MOONFALL.look.rockGlow); ctx.fillStyle = rgba(C.fire, .8 * (1 - t)); ctx.beginPath(); ctx.ellipse(x, y, s * (.2 + .5 * t), s * (.12 + .3 * t), 0, 0, Math.PI * 2); ctx.fill(); continue; }
      const tx = x - RP.dx * s * 1.1, ty = y - RP.dy * s * 1.1 - s * 1.2; ctx.strokeStyle = rgba(C.fire, .7); ctx.lineWidth = Math.max(1.5, s * .1); ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(x, y); ctx.stroke();
      ctx.fillStyle = rgba(C.fireHot, .8); ctx.beginPath(); ctx.arc(x, y, s * .16, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = C.rock; ctx.beginPath(); ctx.arc(x, y, s * .11, 0, Math.PI * 2); ctx.fill(); }
    if (K.moon.on) { moonPoint(K.moon, MP); PT.x = K.moon.x; PT.y = K.moon.y; const g0 = toScreen(PT), gx = g0[0], gy = g0[1]; PT.x = MP.x; PT.y = MP.y; const p = toScreen(PT), x = p[0], y = p[1] - MP.z * s * .5, R = L.moonRadius * s, mr = MOONFALL.splash.radius * s * (.4 + .6 * MP.k);
      ctx.fillStyle = rgba(C.fire, .18 + .3 * MP.k); ctx.beginPath(); ctx.ellipse(gx, gy, mr, mr * .6, 0, 0, Math.PI * 2); ctx.fill(); // its mark below
      const tx = x + MP.ex * s * L.trail * .5, ty = y + MP.ey * s * L.trail * .5 - s * L.trail * .5;
      for (let i = 5; i >= 1; i--) { const t = i / 5; ctx.fillStyle = rgba(i < 3 ? C.fireHot : C.fire, .55 * (1 - t * .8)); ctx.beginPath(); ctx.arc(x + (tx - x) * t, y + (ty - y) * t, R * (1.05 - t * .6), 0, Math.PI * 2); ctx.fill(); }
      drawMoonDisc(ctx, x, y, R); }
  } finally { ctx.restore(); }
}
