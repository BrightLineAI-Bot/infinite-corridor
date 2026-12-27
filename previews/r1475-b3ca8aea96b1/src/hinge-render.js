// The Hinge Pair in Standard View (Tim, 2026-12-27). Seen from above and a little in front, as every creature here: each mask hovers a tile
// over its shadow, an oval of white glazed clay a tile and a half tall, set on the spine of a frame of two bound boards (dark cloth over
// board, gilt rules, brass corners, the cream of page edges along the fore-edge) that swing open and shut on the spine like the covers of a
// book. The smiling mask is bound in deep blue, its eyes and mouth crescents turned up and a gold leaf on each cheek; the weeping mask in
// oxblood, its eyes and mouth turned down and a painted blue tear running from one eye. Between them, while the hinge holds, a beam of
// light: a pale gold core in a soft glow, a few motes running along it.
// The paired rule reads on the masks: a lone hit rings the glaze (a white ring, a few sparks, the word "ting"), and the struck mask's crack
// glows amber with a ring round it that runs out with its window; a paired hit flashes gold on both and "both!" stands over the beam.
// Torn, the beam is two guttering stubs and each mask keeps a dark crack; the last one's covers burn at their edges.
// Cheap: each mask's face and each side's cover are painted once per size into small canvases (the haunts' way, monster-render.ts
// cachedHaunt; bounded) and stamped (the covers squeezed by how far open they are); the beam, cracks, rings and words are a few strokes a
// frame, placed by arithmetic (nothing allocated). Reduced motion: no bob shimmer, motes or pulse. The low tier: no gilt, motes or glow.
// Its ground: the marked lane, circle and strip, the tears' marks and their fall, bursts. Reads only the pose contract (hinge-pair.ts).
import { HINGE, HINGE_KIND, hingeFace, hingePartnerOf, hingeBeamOn } from "./hinge-pair.js?v=r1475-b3ca8aea96b1";

const TAU = Math.PI * 2;
export const HINGE_ART = Object.freeze({
  glaze: "#f6f1e6", glazeMid: "#dcd5c6", glazeShade: "#a89f8e", glazeEdge: "#5d5446", ink: "#1c1a22", hollow: "#12101a", gold: "#d8b24a", goldHi: "#fff0b0",
  tear: "#4f8fd8", tearHi: "#cfe6ff", blush: "rgba(230,120,120,.28)",
  cover: ["#1f3463", "#5e1622"], coverHi: ["#3a5a9c", "#8c2a36"], coverDark: ["#101b36", "#330a12"], brass: "#c39a43", brassDark: "#6e5320", pages: "#efe3c4", pageLine: "#b8a77f",
  beam: "rgba(255,240,190,", beamCore: "#fffbe8", crack: "#ffb347", crackDark: "#3b2a1a", ting: "#dff4ff", both: "#ffe27a", shadow: "rgba(0,0,0,.26)", dust: "rgba(230,220,200,",
});
export const HINGE_DANGER = Object.freeze({ fill: "rgba(255,80,190,.16)", fillStrong: "rgba(255,80,190,.3)", edge: "rgba(255,130,210,.72)" });
// The art's sizes in tiles: the mask's height and width, the covers' height, width and depth of their skew, the spine; the beam's glow
// and core; the words' size; the sprite cache's bound.
export const HINGE_FORM = Object.freeze({ mask: 1.5, maskW: 1.08, cover: 1.62, coverW: 1.02, skew: .12, spine: .1, beamGlow: .22, beamCore: .05, motes: 5, word: .44, ring: .78, sprites: 24 });
const sprites = new Map();
export const hingeSpriteCount = () => sprites.size;
const canMake = () => typeof document !== "undefined" && typeof document.createElement === "function";
function sprite(key, w, h, paint) {
  if (!canMake()) return null; let c = sprites.get(key);
  if (!c) { c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); if (!g) return null; paint(g, w / 2, h / 2); sprites.set(key, c); if (sprites.size > HINGE_FORM.sprites) sprites.delete(sprites.keys().next().value); }
  return c;
}
const grad = (g, x0, y0, x1, y1, stops, fallback) => { if (typeof g.createLinearGradient !== "function") return fallback; const q = g.createLinearGradient(x0, y0, x1, y1); for (const [k, c] of stops) q.addColorStop(k, c); return q; };
const radial = (g, x, y, r0, r1, stops, fallback) => { if (typeof g.createRadialGradient !== "function") return fallback; const q = g.createRadialGradient(x, y, r0, x, y, r1); for (const [k, c] of stops) q.addColorStop(k, c); return q; };

// A mask's face, painted once per size: the glazed oval (lit from above left), the brows, the eyes (crescents, turned up smiling or down
// weeping, dark hollows inside), the nose ridge, the mouth, the smiling mask's gold leaf and the weeping mask's painted tear. `u` px a tile.
function paintMask(g, c, m, u, side, low) {
  const A = HINGE_ART, F = HINGE_FORM, rx = F.maskW * .5 * u, ry = F.mask * .5 * u, line = Math.max(1, u * .022), up = side === 0 ? 1 : -1;
  g.beginPath(); g.ellipse(c, m, rx, ry, 0, 0, TAU); g.fillStyle = radial(g, c - rx * .3, m - ry * .35, rx * .1, ry * 1.15, [[0, "#ffffff"], [.35, A.glaze], [.8, A.glazeMid], [1, A.glazeShade]], A.glaze); g.fill();
  g.lineWidth = line * 1.4; g.strokeStyle = A.glazeEdge; g.stroke();
  // the rim's thickness (a second edge inside), and the glaze's highlight
  g.beginPath(); g.ellipse(c, m, rx * .93, ry * .95, 0, Math.PI * .1, Math.PI * .9); g.strokeStyle = "rgba(120,110,95,.35)"; g.lineWidth = line; g.stroke();
  if (!low) { g.beginPath(); g.ellipse(c - rx * .38, m - ry * .45, rx * .2, ry * .1, -.5, 0, TAU); g.fillStyle = "rgba(255,255,255,.75)"; g.fill(); }
  // brows: arched up and out (smiling) or knitted, high in the middle (weeping)
  g.lineCap = "round"; g.strokeStyle = A.ink; g.lineWidth = line * 1.6;
  for (const sx of [-1, 1]) { const bx = c + sx * rx * .4, by = m - ry * .38; g.beginPath(); g.moveTo(bx - sx * rx * .22, by + (up > 0 ? ry * .02 : -ry * .06)); g.quadraticCurveTo(bx, by - ry * .1, bx + sx * rx * .22, by + (up > 0 ? ry * .04 : ry * .08)); g.stroke(); }
  // the eyes: crescent hollows
  for (const sx of [-1, 1]) { const ex = c + sx * rx * .38, ey = m - ry * .17, ew = rx * .24, eh = ry * .09;
    g.beginPath(); g.moveTo(ex - ew, ey); g.quadraticCurveTo(ex, ey - up * eh * 2.4, ex + ew, ey); g.quadraticCurveTo(ex, ey - up * eh * .6, ex - ew, ey); g.closePath(); g.fillStyle = A.hollow; g.fill();
    g.lineWidth = line; g.strokeStyle = A.ink; g.stroke(); }
  // the nose: a ridge and its shadow
  g.beginPath(); g.moveTo(c, m - ry * .12); g.quadraticCurveTo(c + rx * .07, m + ry * .08, c - rx * .05, m + ry * .14); g.strokeStyle = "rgba(90,80,70,.55)"; g.lineWidth = line * 1.2; g.stroke();
  // the mouth: a wide crescent, its hollow dark
  { const mx = c, my = m + ry * .38, mw = rx * .5, mh = ry * .16;
    g.beginPath(); g.moveTo(mx - mw, my - up * mh * .3); g.quadraticCurveTo(mx, my + up * mh * 2, mx + mw, my - up * mh * .3); g.quadraticCurveTo(mx, my + up * mh * .7, mx - mw, my - up * mh * .3); g.closePath(); g.fillStyle = A.hollow; g.fill(); g.lineWidth = line; g.strokeStyle = A.ink; g.stroke(); }
  if (side === 0) { // the smiling mask: gold leaf on each cheek, a blush under it
    for (const sx of [-1, 1]) { const lx = c + sx * rx * .55, ly = m + ry * .12; if (!low) { g.beginPath(); g.ellipse(lx, ly, rx * .16, ry * .07, 0, 0, TAU); g.fillStyle = A.blush; g.fill(); }
      g.beginPath(); g.moveTo(lx, ly - ry * .07); g.quadraticCurveTo(lx + sx * rx * .1, ly, lx, ly + ry * .07); g.quadraticCurveTo(lx - sx * rx * .06, ly, lx, ly - ry * .07); g.fillStyle = A.gold; g.fill(); }
  } else { // the weeping mask: a painted tear running from its left eye, and a second, fainter
    for (const [sx, k, a] of [[-1, 1, 1], [1, .6, .55]]) { const tx = c + sx * rx * .38, ty = m - ry * .08; g.globalAlpha = a;
      g.beginPath(); g.moveTo(tx, ty); g.quadraticCurveTo(tx - sx * rx * .04, ty + ry * .22 * k, tx + sx * rx * .02, ty + ry * .36 * k); g.strokeStyle = A.tear; g.lineWidth = line * 1.5; g.stroke();
      g.beginPath(); g.ellipse(tx + sx * rx * .02, ty + ry * .4 * k, rx * .05, ry * .045, 0, 0, TAU); g.fillStyle = A.tear; g.fill();
      if (!low) { g.beginPath(); g.arc(tx + sx * rx * .005, ty + ry * .385 * k, Math.max(.6, rx * .015), 0, TAU); g.fillStyle = A.tearHi; g.fill(); } g.globalAlpha = 1; }
  }
}
// One cover (the right-hand one; the left is mirrored as it is stamped), painted once per size and side: a board in its binding cloth,
// a gilt rule round it, brass corners, the page edges along its fore-edge. `u` px a tile; the spine is at x = 0 of the canvas's left.
function paintCover(g, w, h, u, side, low) {
  const A = HINGE_ART, k = u * HINGE_FORM.skew, x0 = 1, x1 = w - 1, y0 = 1, y1 = h - 1;
  // the page block peeking out along the fore-edge
  g.beginPath(); g.moveTo(x1 - u * .06, y0 + k + u * .05); g.lineTo(x1, y0 + k + u * .07); g.lineTo(x1, y1 - k - u * .07); g.lineTo(x1 - u * .06, y1 - k - u * .05); g.closePath(); g.fillStyle = A.pages; g.fill();
  if (!low) { g.strokeStyle = A.pageLine; g.lineWidth = Math.max(.6, u * .006); for (let i = 1; i < 6; i++) { const y = y0 + k + u * .07 + (y1 - y0 - 2 * k - u * .14) * i / 6; g.beginPath(); g.moveTo(x1 - u * .055, y); g.lineTo(x1, y); g.stroke(); } }
  // the board: wider at its spine, its fore-edge foreshortened (a little in perspective)
  const fx = x1 - u * .06;
  g.beginPath(); g.moveTo(x0, y0); g.lineTo(fx, y0 + k); g.lineTo(fx, y1 - k); g.lineTo(x0, y1); g.closePath();
  g.fillStyle = grad(g, x0, 0, fx, 0, [[0, A.coverDark[side]], [.35, A.cover[side]], [1, A.coverHi[side]]], A.cover[side]); g.fill(); g.lineWidth = Math.max(1, u * .02); g.strokeStyle = "#0b0910"; g.stroke();
  // the cloth's grain and a worn patch
  if (!low) { g.strokeStyle = "rgba(255,255,255,.05)"; g.lineWidth = 1; for (let i = 0; i < 9; i++) { const y = y0 + (y1 - y0) * (i + .5) / 9; g.beginPath(); g.moveTo(x0 + u * .05, y); g.lineTo(fx - u * .03, y + (k * (1 - 2 * (i + .5) / 9)) * .6); g.stroke(); } }
  // the gilt rule, inset; a gilt lozenge in the middle
  if (!low) { const ins = u * .08; g.beginPath(); g.moveTo(x0 + ins, y0 + ins); g.lineTo(fx - ins, y0 + k + ins); g.lineTo(fx - ins, y1 - k - ins); g.lineTo(x0 + ins, y1 - ins); g.closePath(); g.strokeStyle = A.gold; g.lineWidth = Math.max(.8, u * .012); g.stroke();
    const cx = (x0 + fx) / 2, cy = (y0 + y1) / 2, r = u * .12; g.beginPath(); g.moveTo(cx, cy - r * 1.4); g.lineTo(cx + r, cy); g.lineTo(cx, cy + r * 1.4); g.lineTo(cx - r, cy); g.closePath(); g.stroke();
    g.beginPath(); g.arc(cx, cy, r * .35, 0, TAU); g.fillStyle = A.gold; g.fill(); }
  // brass corners at the fore-edge, and the spine's brass knuckles (the hinge)
  g.fillStyle = A.brass; g.strokeStyle = A.brassDark; g.lineWidth = Math.max(.7, u * .01); const cw = u * .14;
  for (const [y, s] of [[y0 + k, 1], [y1 - k, -1]]) { g.beginPath(); g.moveTo(fx, y); g.lineTo(fx - cw, y + s * cw * .15); g.lineTo(fx, y + s * cw); g.closePath(); g.fill(); g.stroke(); }
  for (let i = 0; i < 3; i++) { const y = y0 + (y1 - y0) * (.2 + .3 * i); g.beginPath(); g.ellipse(x0 + u * .03, y, u * .035, u * .08, 0, 0, TAU); g.fill(); g.stroke(); }
}
function stamp(ctx, sp, x, y, kx, ky = kx) { ctx.drawImage(sp, x - sp.width * kx / 2, y - sp.height * ky / 2, sp.width * kx, sp.height * ky); }

// How it stands this frame (pure): `lift` its middle's height over the floor (tiles), `open` the covers' opening (0 .. 1), `gather` a
// windup's draw, `k` its size.
export function hingeStance(e) {
  const lift = Number.isFinite(e.hingeAlt) ? e.hingeAlt : HINGE.body.alt, open = Math.max(0, Math.min(1, Number(e.hingeOpen) || 0)), gather = Math.max(0, Math.min(1, Number(e.hingeWind) || 0));
  return { lift, open, gather, k: 1 + gather * .06, side: e.hingeSide === 1 ? 1 : 0 };
}
// The beam between the two (drawn with the smiling mask, over the floor at the masks' height): glow, core, motes; torn, two stubs.
function drawBeam(ctx, a, b, s, now, ox, oy, reduce, low) {
  const A = HINGE_ART, F = HINGE_FORM, la = Number.isFinite(a.hingeAlt) ? a.hingeAlt : HINGE.body.alt, lb = Number.isFinite(b.hingeAlt) ? b.hingeAlt : HINGE.body.alt;
  const x0 = (a.x + ox + .5) * s, y0 = (a.y + oy + .78 - la) * s, x1 = (b.x + ox + .5) * s, y1 = (b.y + oy + .78 - lb) * s, flick = reduce ? 1 : .85 + .15 * Math.sin(now / 55);
  ctx.save(); ctx.lineCap = "round"; ctx.globalCompositeOperation = "lighter";
  if (!low) { ctx.strokeStyle = A.beam + (.22 * flick).toFixed(3) + ")"; ctx.lineWidth = Math.max(4, s * F.beamGlow); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); }
  ctx.strokeStyle = A.beam + (.55 * flick).toFixed(3) + ")"; ctx.lineWidth = Math.max(2, s * F.beamCore * 2.2); ctx.stroke(); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  ctx.strokeStyle = A.beamCore; ctx.lineWidth = Math.max(1, s * F.beamCore); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  if (!low && !reduce) { ctx.fillStyle = A.beamCore; for (let i = 0; i < F.motes; i++) { const k = ((now / 900) + i / F.motes) % 1, x = x0 + (x1 - x0) * k, y = y0 + (y1 - y0) * k - Math.sin(k * Math.PI * 3 + i) * s * .04; ctx.beginPath(); ctx.arc(x, y, Math.max(1, s * .03), 0, TAU); ctx.fill(); } }
  ctx.restore();
  // the beam's shadow on the floor: a faint line under it, so where it crosses reads
  ctx.save(); ctx.strokeStyle = "rgba(255,230,150,.18)"; ctx.lineWidth = Math.max(1.5, s * .06); ctx.beginPath(); ctx.moveTo(x0, (a.y + oy + .78) * s); ctx.lineTo(x1, (b.y + oy + .78) * s); ctx.stroke(); ctx.restore();
}
function drawStub(ctx, e, q, cx, cy, s, now, reduce) { // torn: a guttering stub of beam toward where the partner is (or was)
  const ang = q ? Math.atan2(q.y - e.y, q.x - e.x) : 0, len = s * (.35 + (reduce ? 0 : .12 * Math.sin(now / 90 + (e.hingeSide ? 2 : 0))));
  ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.lineCap = "round"; ctx.strokeStyle = HINGE_ART.beam + ".5)"; ctx.lineWidth = Math.max(1.5, s * .07);
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(ang) * len, cy + Math.sin(ang) * len * .8); ctx.stroke(); ctx.restore();
}
export function drawHinge(ctx, e, s, now, ox = 0, oy = 0, presentation = null, enemies = null) {
  if (e?.kind !== HINGE_KIND) return false;
  const reduce = !!(presentation?.reduceMotion || presentation?.safeMode), low = (presentation?.effectiveQuality || presentation?.quality) === "low", A = HINGE_ART, F = HINGE_FORM, P = HINGE.pair, st = hingeStance(e), side = st.side;
  const gx = (e.x + ox + .5) * s, gy = (e.y + oy + .78) * s, cx = gx, cy = gy - st.lift * s, u = s * st.k, U = Math.max(10, Math.round(s));
  const q = enemies ? hingePartnerOf(e, enemies) : null;
  ctx.save(); if (e.dead) ctx.globalAlpha *= .55;
  // its shadow on the floor
  ctx.fillStyle = A.shadow; ctx.beginPath(); ctx.ellipse(gx, gy, u * .45, u * .14, 0, 0, TAU); ctx.fill();
  // the beam (the smiling mask draws it, under both faces)
  if (side === 0 && q && hingeBeamOn(e, q) && !e.dead) drawBeam(ctx, e, q, s, now, ox, oy, reduce, low);
  // the covers behind the mask, swung open about the spine (a squeeze of the stamped board: shut, edge-on behind it)
  const h = hingeFace(e), turn = Math.max(-1, Math.min(1, h.x)) * .12, open = .62 + .38 * st.open; // at rest the covers show either side of the mask; open, they spread wide
  const cw = Math.ceil(U * (F.coverW + .08)), ch = Math.ceil(U * F.cover), cv = sprite(`cover:${U}:${side}:${low ? 1 : 0}`, cw, ch, (g) => paintCover(g, cw, ch, U, side, low));
  for (const dir of [-1, 1]) { const wv = u / U * open * (1 + dir * turn), x = cx + dir * u * F.spine * .5;
    ctx.save(); ctx.translate(x, cy); ctx.scale(dir * wv, u / U * (1 - (1 - open) * .06));
    if (cv) ctx.drawImage(cv, 0, -ch / 2); else { ctx.fillStyle = A.cover[side]; ctx.fillRect(0, -ch / 2, cw, ch); }
    ctx.restore();
    if (e.hingeAlone && !e.dead && !low) { ctx.strokeStyle = `rgba(255,150,60,${(.35 + (reduce ? 0 : .2 * Math.sin(now / 120 + dir))).toFixed(3)})`; ctx.lineWidth = Math.max(1.2, s * .04); const fx = x + dir * cw * wv; ctx.beginPath(); ctx.moveTo(fx, cy - u * F.cover * .45); ctx.lineTo(fx, cy + u * F.cover * .45); ctx.stroke(); } }
  // the spine
  ctx.fillStyle = HINGE_ART.coverDark[side]; ctx.fillRect(cx - u * F.spine / 2, cy - u * F.cover * .5, u * F.spine, u * F.cover);
  // the mask (a windup tips it back a little)
  const ms = sprite(`mask:${U}:${side}:${low ? 1 : 0}`, Math.ceil(U * (F.maskW + .12)), Math.ceil(U * (F.mask + .12)), (g, c, m) => paintMask(g, c, m, U, side, low));
  ctx.save(); ctx.translate(cx, cy); ctx.scale(1, 1 - st.gather * .07); if (ms) stamp(ctx, ms, 0, 0, u / U); else { ctx.fillStyle = A.glaze; ctx.beginPath(); ctx.ellipse(0, 0, u * F.maskW / 2, u * F.mask / 2, 0, 0, TAU); ctx.fill(); } ctx.restore();
  // the crack: a lone hit held on it (amber, its window's ring running out), or the Torn Hinge's (dark, for good)
  const crack = Math.max(0, Math.min(1, Number(e.hingeCrack) || 0)), rx = u * F.maskW * .5, ry = u * F.mask * .5;
  const crackPath = () => { ctx.beginPath(); ctx.moveTo(cx + rx * .1, cy - ry * .98); ctx.lineTo(cx - rx * .05, cy - ry * .6); ctx.lineTo(cx + rx * .12, cy - ry * .35); ctx.lineTo(cx - rx * .02, cy - ry * .05); ctx.moveTo(cx - rx * .05, cy - ry * .6); ctx.lineTo(cx - rx * .3, cy - ry * .5); };
  if (e.hingeTorn && !e.dead) { crackPath(); ctx.strokeStyle = A.crackDark; ctx.lineWidth = Math.max(1, s * .03); ctx.stroke(); }
  if (crack > .01 && !e.dead) { crackPath(); ctx.strokeStyle = A.crack; ctx.lineWidth = Math.max(1.4, s * .05); ctx.globalAlpha = .4 + .6 * crack; ctx.stroke(); ctx.globalAlpha = 1;
    const left = Math.max(0, Math.min(1, (Number(e.hingeArmed) || 0) / P.window)); ctx.strokeStyle = A.crack; ctx.lineWidth = Math.max(2, s * .06); ctx.beginPath(); ctx.ellipse(cx, cy, rx + s * .16, ry + s * .12, 0, -Math.PI / 2, -Math.PI / 2 + TAU * left); ctx.stroke(); }
  // the cues: "ting" off a lone hit (a white ring and sparks), "both!" over a paired one
  const tT = Number.isFinite(e.hingeTing) ? e.hingeTing : 99; if (tT < P.ting && !e.dead) { const k = tT / P.ting; ctx.globalAlpha = 1 - k; ctx.strokeStyle = A.ting; ctx.lineWidth = Math.max(1.5, s * .05); ctx.beginPath(); ctx.ellipse(cx, cy, rx * (1 + .35 * k), ry * (1 + .25 * k), 0, 0, TAU); ctx.stroke();
    ctx.lineCap = "round"; for (let i = 0; i < 4; i++) { const a = -Math.PI / 2 + (i - 1.5) * .7, r0 = ry * (1.05 + .2 * k), r1 = r0 + s * .22; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * r0 * .75, cy + Math.sin(a) * r0); ctx.lineTo(cx + Math.cos(a) * r1 * .75, cy + Math.sin(a) * r1); ctx.stroke(); }
    word(ctx, "ting", cx + rx * 1.1, cy - ry * (.8 + .4 * k), s, A.ting, "#203048"); ctx.globalAlpha = 1; }
  const bT = Number.isFinite(e.hingeBoth) ? e.hingeBoth : 99; if (bT < P.both && !e.dead) { const k = bT / P.both; ctx.globalAlpha = (1 - k) * .8; ctx.globalCompositeOperation = "lighter"; ctx.fillStyle = A.both; ctx.beginPath(); ctx.ellipse(cx, cy, rx * 1.05, ry * 1.02, 0, 0, TAU); ctx.fill(); ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
    if (side === 0) { const mx = q ? ((e.x + q.x) / 2 + ox + .5) * s : cx, my = q ? ((e.y + q.y) / 2 + oy + .78) * s - st.lift * s - ry * 1.1 : cy - ry * 1.4; ctx.globalAlpha = 1 - k * k; word(ctx, HINGE.text.both, mx, my - k * s * .3, s * 1.25, A.both, "#4a2a08"); ctx.globalAlpha = 1; } }
  // torn: the beam's stub
  if (e.hingeTorn && !e.dead) drawStub(ctx, e, q, cx, cy, s, now, reduce);
  if (e.hitFlash > 0 && !e.dead) { ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = Math.min(.35, e.hitFlash * 2); ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU); ctx.fill(); ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1; }
  ctx.restore();
  return true;
}
function word(ctx, text, x, y, s, fill, edge) {
  if (typeof ctx.fillText !== "function") return; const px = Math.max(9, Math.round(s * HINGE_FORM.word));
  ctx.font = `italic bold ${px}px Georgia, serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineWidth = Math.max(2, px * .18); ctx.strokeStyle = edge; ctx.strokeText(text, x, y); ctx.fillStyle = fill; ctx.fillText(text, x, y);
}
// Its ground (drawn under the creatures, with the other beasts' ground passes): marks, the tears, bursts.
export function drawHingeGround(ctx, e, s, now, o = {}) {
  const Fx = e?.hingeFx; if (!Fx) return false;
  const quiet = !!o.quiet, D = HINGE_DANGER, A = HINGE_ART, t = quiet ? 0 : now / 1000, P = (x) => (x + .5) * s, Q = (y) => (y + .78) * s;
  ctx.save();
  for (const m of Fx.marks) { if (!m.on) continue;
    const strong = m.warn <= .2, pulse = quiet ? .8 : .65 + .35 * Math.sin(t * 14);
    ctx.fillStyle = strong ? D.fillStrong : D.fill; ctx.strokeStyle = D.edge; ctx.lineWidth = Math.max(1.5, s * .04); ctx.globalAlpha = pulse;
    if (m.kind === "lane") { const x0 = P(m.x), y0 = Q(m.y), px = -m.ay * m.w * s, py = m.ax * m.w * s, x1 = x0 + m.ax * m.len * s, y1 = y0 + m.ay * m.len * s;
      ctx.beginPath(); ctx.moveTo(x0 + px, y0 + py); ctx.lineTo(x1 + px, y1 + py); ctx.lineTo(x1 - px, y1 - py); ctx.lineTo(x0 - px, y0 - py); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    else if (m.kind === "disc") { const x = P(m.x), y = Q(m.y), r = m.r * s, k = m.total > 0 ? 1 - m.warn / m.total : 1;
      ctx.beginPath(); ctx.ellipse(x, y, r, r * .8, 0, 0, TAU); ctx.fill(); ctx.stroke(); ctx.globalAlpha = 1; ctx.strokeStyle = A.beam + (.45 + .4 * k).toFixed(3) + ")"; ctx.lineWidth = Math.max(1.5, s * .05); ctx.beginPath(); ctx.ellipse(x, y, r * k, r * .8 * k, 0, 0, TAU); ctx.stroke(); }
    else if (m.kind === "strip") { const x = P(m.x), y = Q(m.y), ax = m.ax * m.len * s, ay = m.ay * m.len * s, px = -m.ay * m.w * s, py = m.ax * m.w * s;
      ctx.beginPath(); ctx.moveTo(x - ax + px, y - ay + py); ctx.lineTo(x + ax + px, y + ay + py); ctx.lineTo(x + ax - px, y + ay - py); ctx.lineTo(x - ax - px, y - ay - py); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.globalAlpha = 1; ctx.strokeStyle = D.edge; ctx.setLineDash?.([s * .18, s * .12]); ctx.beginPath(); ctx.moveTo(x - ax, y - ay); ctx.lineTo(x + ax, y + ay); ctx.stroke(); ctx.setLineDash?.([]); }
  }
  ctx.globalAlpha = 1;
  for (const q of Fx.tears) { if (!q.on) continue; const x = P(q.x), y = Q(q.y), r = q.r * s;
    if (q.warn > 0) { const k = q.total > 0 ? 1 - q.warn / q.total : 1; ctx.globalAlpha = .8; ctx.fillStyle = k > .8 ? D.fillStrong : D.fill; ctx.strokeStyle = D.edge; ctx.lineWidth = Math.max(1.2, s * .035);
      ctx.beginPath(); ctx.ellipse(x, y, r, r * .72, 0, 0, TAU); ctx.fill(); ctx.stroke(); ctx.globalAlpha = 1;
      const fallK = Math.max(0, 1 - q.warn / Math.max(.01, HINGE.rain.fall)); if (q.warn <= HINGE.rain.fall) { const h = (1 - fallK) * s * 2.2; ctx.fillStyle = A.tear; ctx.beginPath(); ctx.moveTo(x, y - h - s * .22); ctx.quadraticCurveTo(x + s * .1, y - h, x, y - h + s * .06); ctx.quadraticCurveTo(x - s * .1, y - h, x, y - h - s * .22); ctx.fill(); ctx.fillStyle = A.tearHi; ctx.beginPath(); ctx.arc(x - s * .02, y - h - s * .04, Math.max(1, s * .025), 0, TAU); ctx.fill(); } }
    else { const k = Math.min(1, (q.t - q.total) / .35); ctx.globalAlpha = 1 - k; ctx.strokeStyle = A.tear; ctx.lineWidth = Math.max(1.2, s * .04); ctx.beginPath(); ctx.ellipse(x, y, r * (.5 + .7 * k), r * .7 * (.5 + .7 * k), 0, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1; } }
  for (const b of Fx.bursts) { if (!b.on) continue; const k = Math.min(1, b.t / Math.max(.01, b.life)), x = P(b.x), y = Q(b.y);
    ctx.globalAlpha = 1 - k; ctx.strokeStyle = b.kind === 0 ? A.ting : b.kind === 1 ? A.both : b.kind === 2 ? A.dust + ".9)" : A.crack; ctx.lineWidth = Math.max(1, s * .05);
    ctx.beginPath(); ctx.ellipse(x, y, b.r * s * (quiet ? 1 : .5 + .6 * k), b.r * s * .6 * (quiet ? 1 : .5 + .6 * k), 0, 0, TAU); ctx.stroke(); }
  ctx.restore();
  return true;
}
