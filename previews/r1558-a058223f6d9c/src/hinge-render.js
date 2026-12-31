// The Hinge Pair in Standard View (Tim, 2026-12-27; faces rework the same day). Seen from above and a little in front, as every creature
// here: each mask hovers a tile over its shadow, the half of one head: a deep oval face of white porcelain (an uncanny calm sculpt: soft
// sockets, a long nose ridge, faint crazing in the glaze) with its lacquered hollow behind it (deep blue for the first, oxblood for the
// second), a gold rim and brass hinge knuckles on one side; it turns a little toward where it looks, so the lacquer shows at its edge.
// Its face is drawn live from the blended numbers (hinge-pair.ts hingeFaceParams): sockets shaped by the lids (a glare, a squint, shut),
// painted brows, a mouth that curls, gapes and bares teeth, painted tears, and in a move's windup a glow in the eyes (ember, cold, or the
// violet gem on its brow). Joined, the two halves are one head with a face on each side, turning: the face toward you, squeezed as it
// turns, its rim seam crossing the head, then the other face.
// The paired rule reads on the masks: a lone hit rings the glaze (a white ring, a few sparks, the word "ting"), and the struck mask's crack
// glows amber with a ring round it that runs out with its window; a paired hit flashes gold on both and "both!" stands over the beam.
// Torn, the beam is two guttering stubs and each mask keeps a dark crack; the last one's rim smoulders.
// Cheap: the porcelain sculpt and each side's lacquer shell are painted once per size into small canvases (the haunts' way,
// monster-render.ts cachedHaunt; bounded) and stamped; the face is a dozen plain strokes and fills a frame (two actors), the beam, cracks,
// rings and words a few more, placed by arithmetic (nothing allocated, no gradients a frame). Reduced motion: no shimmer, motes or
// pulse. The low tier: no crazing, motes or glow halos.
// Its ground (drawHingeGround): the marked lane, circle, strip, cones and well, the tears' and forks' marks, the blobs' landing rings and the
// lava puddles, bursts, and the statuses it laid on her at her feet. In the air with the masks (drawHinge): the rings of sound, the swarm
// and the frost, the blobs in flight and the forks' strikes. Reads only the pose contract (hinge-pair.ts).
import { HINGE, HINGE_KIND, hingeFace, hingePartnerOf, hingeBeamOn, hingeFaceParams, hingeMorph, HINGE_FACE_PARAMS } from "./hinge-pair.js?v=r1558-a058223f6d9c";

const TAU = Math.PI * 2;
export const HINGE_ART = Object.freeze({
  glaze: "#f4f2ec", glazeMid: "#dcd8cf", glazeShade: "#aaa59a", glazeEdge: "#57524a", craze: "rgba(110,100,90,.22)", ink: "#1a1820", hollow: "#0c0a11", gold: "#d8b24a", goldHi: "#fff0b0",
  tear: "#4f8fd8", tearHi: "#cfe6ff", teeth: "#f7f3e6", lacquer: ["#1d2f5c", "#5a1420"], lacquerHi: ["#38569a", "#8a2a38"], lacquerDark: ["#0e1834", "#2c0810"], brass: "#c39a43", brassDark: "#6e5320",
  ember: "#ff5a2a", emberHi: "#ffd9a8", cold: "#a9dcff", coldHi: "#ffffff", violet: "#b48cff", violetHi: "#efe4ff",
  beam: "rgba(255,240,190,", beamCore: "#fffbe8", crack: "#ffb347", crackDark: "#3b2a1a", ting: "#dff4ff", both: "#ffe27a", shadow: "rgba(0,0,0,.26)", dust: "rgba(230,220,200,",
  sound: "rgba(245,240,255,", crawler: "#1b120e", crawlerLeg: "rgba(30,20,16,.85)", frost: "#d8f2ff", lava: "#ff6a1a", lavaHi: "#ffd26a", crust: "#3a160c", blob: "#ff7a22", blobHi: "#ffe08a",
  bolt: "#f4fbff", boltGlow: "rgba(150,210,255,", well: "rgba(150,110,255,", wet: "#6fb4ff", steam: "rgba(220,225,230,",
});
export const HINGE_DANGER = Object.freeze({ fill: "rgba(255,80,190,.16)", fillStrong: "rgba(255,80,190,.3)", edge: "rgba(255,130,210,.72)",
  // a cone's or well's motif by its tone (1 sound, 2 swarm, 3 frost, 4 gravity)
  tone: Object.freeze(["rgba(255,130,210,.72)", "rgba(255,245,230,.75)", "rgba(40,20,16,.7)", "rgba(190,235,255,.85)", "rgba(185,150,255,.85)"]) });
// The art's sizes in tiles: the mask's height and width and its depth (the joined head's half), the shell's margin round it; the beam's
// glow and core; the words' size; the sprite cache's bound; the face's own placements (shares of the mask's half width and height).
export const HINGE_FORM = Object.freeze({ mask: 1.45, maskW: 1.02, depth: .42, shell: 1.07, beamGlow: .22, beamCore: .05, motes: 5, word: .44, ring: .78, sprites: 16, turn: .55,
  face: Object.freeze({ eyeX: .37, eyeY: -.15, eyeW: .27, eyeH: .13, browY: -.41, browIn: .15, browOut: .62, mouthY: .43, mouthW: .37, gape: .46, gem: -.64, line: .038 }) });
const sprites = new Map();
export const hingeSpriteCount = () => sprites.size;
const canMake = () => typeof document !== "undefined" && typeof document.createElement === "function";
function sprite(key, w, h, paint) {
  if (!canMake()) return null; let c = sprites.get(key);
  if (!c) { c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); if (!g) return null; paint(g, w / 2, h / 2); sprites.set(key, c); if (sprites.size > HINGE_FORM.sprites) sprites.delete(sprites.keys().next().value); }
  return c;
}
const radial = (g, x, y, r0, r1, stops, fallback) => { if (typeof g.createRadialGradient !== "function") return fallback; const q = g.createRadialGradient(x, y, r0, x, y, r1); for (const [k, c] of stops) q.addColorStop(k, c); return q; };
const linear = (g, x0, y0, x1, y1, stops, fallback) => { if (typeof g.createLinearGradient !== "function") return fallback; const q = g.createLinearGradient(x0, y0, x1, y1); for (const [k, c] of stops) q.addColorStop(k, c); return q; };

// The porcelain sculpt, painted once per size (shared by both masks): the glazed oval lit from above left, soft hollows where the eyes sit,
// the brow's ridge, a long nose ridge and its shadow, the cheekbones, the hollow under the lip and the chin, a highlight, fine crazing.
function paintSculpt(g, c, m, u, low) {
  const A = HINGE_ART, F = HINGE_FORM, rx = F.maskW * .5 * u, ry = F.mask * .5 * u, line = Math.max(1, u * .02), Fc = F.face;
  g.beginPath(); g.ellipse(c, m, rx, ry, 0, 0, TAU); g.fillStyle = radial(g, c - rx * .3, m - ry * .38, rx * .08, ry * 1.2, [[0, "#ffffff"], [.38, A.glaze], [.82, A.glazeMid], [1, A.glazeShade]], A.glaze); g.fill();
  g.save(); g.clip();
  // the hollows round the eyes and under the brow; the cheeks' fall-off; the shadow under the lip
  for (const sx of [-1, 1]) { g.beginPath(); g.ellipse(c + sx * rx * Fc.eyeX, m + ry * Fc.eyeY, rx * .27, ry * .17, 0, 0, TAU); g.fillStyle = radial(g, c + sx * rx * Fc.eyeX, m + ry * Fc.eyeY, 0, rx * .3, [[0, "rgba(120,110,100,.32)"], [1, "rgba(120,110,100,0)"]], "rgba(120,110,100,.12)"); g.fill();
    g.beginPath(); g.ellipse(c + sx * rx * .62, m + ry * .2, rx * .3, ry * .3, 0, 0, TAU); g.fillStyle = radial(g, c + sx * rx * .72, m + ry * .24, 0, rx * .4, [[0, "rgba(140,128,118,.18)"], [1, "rgba(140,128,118,0)"]], "rgba(140,128,118,.06)"); g.fill(); }
  g.beginPath(); g.ellipse(c, m + ry * .58, rx * .2, ry * .07, 0, 0, TAU); g.fillStyle = "rgba(120,110,100,.16)"; g.fill();
  g.restore();
  // the brow ridge: a soft light band over the sockets
  g.beginPath(); g.ellipse(c, m - ry * .3, rx * .62, ry * .07, 0, Math.PI, TAU); g.strokeStyle = "rgba(255,255,255,.5)"; g.lineWidth = line * 1.4; g.stroke();
  // the nose: a long ridge from the brow, lit on one side, its shadow on the other, the nostrils' wings
  g.beginPath(); g.moveTo(c - rx * .03, m - ry * .25); g.quadraticCurveTo(c - rx * .05, m + ry * .05, c - rx * .08, m + ry * .19); g.strokeStyle = "rgba(255,255,255,.7)"; g.lineWidth = line * 1.3; g.stroke();
  g.beginPath(); g.moveTo(c + rx * .05, m - ry * .2); g.quadraticCurveTo(c + rx * .08, m + ry * .06, c + rx * .07, m + ry * .19); g.strokeStyle = "rgba(95,86,76,.45)"; g.lineWidth = line * 1.2; g.stroke();
  g.beginPath(); g.moveTo(c - rx * .11, m + ry * .2); g.quadraticCurveTo(c, m + ry * .25, c + rx * .11, m + ry * .2); g.strokeStyle = "rgba(95,86,76,.4)"; g.lineWidth = line; g.stroke();
  // the rim: its edge and the thickness of the glaze inside it, a highlight
  g.beginPath(); g.ellipse(c, m, rx, ry, 0, 0, TAU); g.lineWidth = line * 1.3; g.strokeStyle = A.glazeEdge; g.stroke();
  g.beginPath(); g.ellipse(c, m, rx * .94, ry * .96, 0, Math.PI * .08, Math.PI * .92); g.strokeStyle = "rgba(120,110,95,.3)"; g.lineWidth = line; g.stroke();
  if (!low) { g.beginPath(); g.ellipse(c - rx * .4, m - ry * .5, rx * .17, ry * .08, -.55, 0, TAU); g.fillStyle = "rgba(255,255,255,.8)"; g.fill();
    // crazing: a few fine lines in the glaze (fixed, so every mask of a size alike)
    g.strokeStyle = A.craze; g.lineWidth = Math.max(.6, u * .006); const C = [[-.55, -.62, -.3, -.5, -.36, -.3], [.5, -.55, .3, -.62, .18, -.72], [.62, .3, .42, .48, .5, .66], [-.6, .36, -.48, .55, -.28, .62], [-.15, .74, .05, .66, .2, .78]];
    for (const [a, b, d, e, h, k] of C) { g.beginPath(); g.moveTo(c + rx * a, m + ry * b); g.lineTo(c + rx * d, m + ry * e); g.lineTo(c + rx * h, m + ry * k); g.stroke(); } }
}
// A mask's lacquered shell (seen past its rim as it turns), painted once per size and side: the lacquer, the gold rim, the brass hinge
// knuckles on its hinge side (the first mask's left, the second's right, so joined they stack on one side).
function paintShell(g, c, m, u, side) {
  const A = HINGE_ART, F = HINGE_FORM, rx = F.maskW * .5 * u * F.shell, ry = F.mask * .5 * u * F.shell, line = Math.max(1, u * .02);
  g.beginPath(); g.ellipse(c, m, rx, ry, 0, 0, TAU); g.fillStyle = linear(g, c - rx, m - ry, c + rx, m + ry, [[0, A.lacquerHi[side]], [.55, A.lacquer[side]], [1, A.lacquerDark[side]]], A.lacquer[side]); g.fill();
  g.lineWidth = line * 1.2; g.strokeStyle = "#08060c"; g.stroke();
  g.beginPath(); g.ellipse(c, m, rx * .96, ry * .97, 0, 0, TAU); g.strokeStyle = A.gold; g.lineWidth = line * 1.1; g.stroke();
  const hx = side === 0 ? -1 : 1; g.fillStyle = A.brass; g.strokeStyle = A.brassDark; g.lineWidth = Math.max(.7, u * .01);
  for (const k of [-.45, 0, .45]) { g.beginPath(); g.ellipse(c + hx * rx * Math.sqrt(1 - k * k) * .97, m + ry * k, u * .045, u * .085, 0, 0, TAU); g.fill(); g.stroke(); }
}
function stamp(ctx, sp, x, y, kx, ky = kx) { ctx.drawImage(sp, x - sp.width * kx / 2, y - sp.height * ky / 2, sp.width * kx, sp.height * ky); }

// How it stands this frame (pure): `lift` its middle's height over the floor (tiles), `open` (0 .. 1), `gather` a windup's draw, `k` its
// size, `join` how far it has closed into the head, `flinch` a change of face's squeeze.
export function hingeStance(e) {
  const lift = Number.isFinite(e.hingeAlt) ? e.hingeAlt : HINGE.body.alt, open = Math.max(0, Math.min(1, Number(e.hingeOpen) || 0)), gather = Math.max(0, Math.min(1, Number(e.hingeWind) || 0)), join = Math.max(0, Math.min(1, Number(e.hingeJoin) || 0));
  return { lift, open, gather, join, k: 1 + gather * .06, side: e.hingeSide === 1 ? 1 : 0, flinch: Math.sin(Math.PI * hingeMorph(e)) };
}
// The face, drawn from its numbers `P` about (0, 0) in a frame already placed (rx, ry its half sizes in px), `glow` the move's glow.
export function drawFace(ctx, P, rx, ry, u, glow, low, now = 0, reduce = false) {
  const A = HINGE_ART, Fc = HINGE_FORM.face, line = Math.max(1, u * Fc.line), hollow = P[17], ember = P[14] * glow, cold = P[15] * glow, violet = P[16] * glow;
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  // the eyes: a socket shaped by the upper lid (down: heavy, shut), the lower (up: a smile's squint) and the slant (a glare or grief)
  for (const sx of [-1, 1]) { const i = sx < 0 ? 0 : 1, lid = P[4 + i], low2 = P[7], slant = P[6], ex = sx * rx * Fc.eyeX, ey = ry * Fc.eyeY, ew = rx * Fc.eyeW * (1 + hollow * .18), eh = ry * Fc.eyeH * (1 + hollow * .35);
    const xi = ex - sx * ew, xo = ex + sx * ew, yi = ey + slant * eh * .9, yo = ey - slant * eh * .25, top = ey - eh * (1.05 - 2.1 * lid), bot = ey + eh * (1.05 - 2.2 * low2) - lid * eh * .15;
    if (bot - top > eh * .22) { ctx.beginPath(); ctx.moveTo(xi, yi); ctx.quadraticCurveTo(ex, top, xo, yo); ctx.quadraticCurveTo(ex, bot, xi, yi); ctx.closePath(); ctx.fillStyle = A.hollow; ctx.fill(); ctx.lineWidth = line * .8; ctx.strokeStyle = A.ink; ctx.stroke();
      // the pupils: a glowing point in a move's windup (ember or cold), nothing at rest (the sockets are empty)
      const gk = Math.max(ember, cold); if (gk > .02) { const px = ex + sx * ew * .05, py = (top + bot) / 2 * .5 + ey * .5, col = ember >= cold ? A.ember : A.cold, hi = ember >= cold ? A.emberHi : A.coldHi;
        if (!low) { ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = .35 * gk; ctx.fillStyle = col; ctx.beginPath(); ctx.arc(px, py, rx * .2 * (.7 + .3 * gk), 0, TAU); ctx.fill(); ctx.globalCompositeOperation = "source-over"; }
        ctx.globalAlpha = Math.min(1, gk * 1.4); ctx.fillStyle = col; ctx.beginPath(); ctx.arc(px, py, rx * .065, 0, TAU); ctx.fill(); ctx.fillStyle = hi; ctx.beginPath(); ctx.arc(px, py, rx * .03, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; } }
    else { ctx.beginPath(); ctx.moveTo(xi, yi); ctx.quadraticCurveTo(ex, (top + bot) / 2 + eh * .3, xo, yo); ctx.lineWidth = line * 1.5; ctx.strokeStyle = A.ink; ctx.stroke(); } // shut: one curved line
    // painted tears from the eye's lower lid
    if (P[13] > .02) { ctx.globalAlpha = Math.min(1, P[13]) * (sx < 0 ? 1 : .6); const tx = ex + sx * ew * .1, ty = Math.max(yi, yo, bot - eh * .3);
      ctx.beginPath(); ctx.moveTo(tx, ty); ctx.quadraticCurveTo(tx - sx * rx * .04, ty + ry * .16, tx + sx * rx * .01, ty + ry * .28); ctx.strokeStyle = A.tear; ctx.lineWidth = line * 1.4; ctx.stroke();
      ctx.beginPath(); ctx.ellipse(tx + sx * rx * .01, ty + ry * .31, rx * .05, ry * .045, 0, 0, TAU); ctx.fillStyle = A.tear; ctx.fill(); if (!low) { ctx.fillStyle = A.tearHi; ctx.beginPath(); ctx.arc(tx - sx * rx * .005, ty + ry * .3, Math.max(.6, rx * .016), 0, TAU); ctx.fill(); } ctx.globalAlpha = 1; } }
  // the brows: painted strokes, the inner end lifted (sorrow) or dropped (anger), raised or lowered
  ctx.strokeStyle = A.ink; ctx.lineWidth = line * (1.25 + Math.max(0, -P[0] - P[2]) * .4);
  for (const sx of [-1, 1]) { const tilt = P[sx < 0 ? 0 : 2], raise = P[sx < 0 ? 1 : 3], by = ry * (Fc.browY - raise * .12), xi = sx * rx * Fc.browIn, xo = sx * rx * Fc.browOut, yi = by - tilt * ry * .11, yo = by + tilt * ry * .03;
    ctx.beginPath(); ctx.moveTo(xi, yi); ctx.quadraticCurveTo((xi + xo) / 2, Math.min(yi, yo) - ry * .045, xo, yo); ctx.stroke(); }
  // the mouth: its line curls up or down at each corner; open, the lower lip drops into a dark hollow, teeth bared over and under it
  { const open = Math.max(0, P[11]), cl = P[8], cr = P[9], mw = rx * Fc.mouthW * P[10] * (1 - open * .12), my = ry * Fc.mouthY, drop = open * ry * Fc.gape * .32, yl = my - cl * ry * .1 + drop, yr = my - cr * ry * .1 + drop, cy = my + (cl + cr) * .5 * ry * .14 - open * ry * .02, by = cy + open * ry * Fc.gape;
    if (open > .04) { ctx.beginPath(); ctx.moveTo(-mw, yl); ctx.quadraticCurveTo(0, cy - (by - cy) * .25, mw, yr); ctx.quadraticCurveTo(0, by + (by - cy) * .35, -mw, yl); ctx.closePath(); ctx.fillStyle = A.hollow; ctx.fill();
      if (P[12] > .5 && open > .12) { ctx.save(); ctx.clip(); ctx.fillStyle = A.teeth; const n = 6, top = cy - (by - cy) * .1, bt = by + (by - cy) * .2, h = (bt - top) * .32;
        for (let i = 0; i < n; i++) { const x0 = -mw + (2 * mw) * i / n, x1 = x0 + 2 * mw / n; ctx.beginPath(); ctx.moveTo(x0, top - 2); ctx.lineTo(x1, top - 2); ctx.lineTo((x0 + x1) / 2, top + h); ctx.closePath(); ctx.fill(); }
        for (let i = 0; i < n - 1; i++) { const x0 = -mw + mw / n + (2 * mw) * i / n, x1 = x0 + 2 * mw / n; ctx.beginPath(); ctx.moveTo(x0, bt + 2); ctx.lineTo(x1, bt + 2); ctx.lineTo((x0 + x1) / 2, bt - h); ctx.closePath(); ctx.fill(); } ctx.restore(); }
      if (ember > .05 && !low) { ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = .4 * ember; ctx.fillStyle = A.ember; ctx.beginPath(); ctx.ellipse(0, (cy + by) / 2, mw * .55, (by - cy) * .4, 0, 0, TAU); ctx.fill(); ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1; }
      ctx.beginPath(); ctx.moveTo(-mw, yl); ctx.quadraticCurveTo(0, cy - (by - cy) * .25, mw, yr); ctx.quadraticCurveTo(0, by + (by - cy) * .35, -mw, yl); ctx.closePath(); ctx.lineWidth = line; ctx.strokeStyle = A.ink; ctx.stroke(); }
    else { ctx.beginPath(); ctx.moveTo(-mw, yl); ctx.quadraticCurveTo(0, cy, mw, yr); ctx.lineWidth = line * 1.3; ctx.strokeStyle = A.ink; ctx.stroke(); } }
  // the violet gem on the brow: dim glass at rest, alight in the well's windup
  { const gy = ry * Fc.gem, r = rx * .07; ctx.beginPath(); ctx.moveTo(0, gy - r * 1.4); ctx.lineTo(r, gy); ctx.lineTo(0, gy + r * 1.4); ctx.lineTo(-r, gy); ctx.closePath(); ctx.fillStyle = violet > .05 ? A.violet : "#5d4a86"; ctx.fill(); ctx.lineWidth = Math.max(.6, line * .5); ctx.strokeStyle = A.gold; ctx.stroke();
    if (violet > .05) { if (!low) { ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = .45 * violet * (reduce ? 1 : .8 + .2 * Math.sin(now / 90)); ctx.fillStyle = A.violet; ctx.beginPath(); ctx.arc(0, gy, rx * .26, 0, TAU); ctx.fill(); ctx.globalCompositeOperation = "source-over"; } ctx.globalAlpha = 1; ctx.fillStyle = A.violetHi; ctx.beginPath(); ctx.arc(0, gy, r * .4, 0, TAU); ctx.fill(); } }
}
// The beam between the two (drawn with the first mask, over the floor at the masks' height): glow, core, motes; torn, two stubs.
function drawBeam(ctx, a, b, s, now, ox, oy, reduce, low) {
  const A = HINGE_ART, F = HINGE_FORM, la = Number.isFinite(a.hingeAlt) ? a.hingeAlt : HINGE.body.alt, lb = Number.isFinite(b.hingeAlt) ? b.hingeAlt : HINGE.body.alt;
  const x0 = (a.x + ox + .5) * s, y0 = (a.y + oy + .78 - la) * s, x1 = (b.x + ox + .5) * s, y1 = (b.y + oy + .78 - lb) * s, flick = reduce ? 1 : .85 + .15 * Math.sin(now / 55);
  ctx.save(); ctx.lineCap = "round"; ctx.globalCompositeOperation = "lighter";
  if (!low) { ctx.strokeStyle = A.beam + (.22 * flick).toFixed(3) + ")"; ctx.lineWidth = Math.max(4, s * F.beamGlow); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); }
  ctx.strokeStyle = A.beam + (.55 * flick).toFixed(3) + ")"; ctx.lineWidth = Math.max(2, s * F.beamCore * 2.2); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  ctx.strokeStyle = A.beamCore; ctx.lineWidth = Math.max(1, s * F.beamCore); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  if (!low && !reduce) { ctx.fillStyle = A.beamCore; for (let i = 0; i < F.motes; i++) { const k = ((now / 900) + i / F.motes) % 1, x = x0 + (x1 - x0) * k, y = y0 + (y1 - y0) * k - Math.sin(k * Math.PI * 3 + i) * s * .04; ctx.beginPath(); ctx.arc(x, y, Math.max(1, s * .03), 0, TAU); ctx.fill(); } }
  ctx.restore();
  ctx.save(); ctx.strokeStyle = "rgba(255,230,150,.18)"; ctx.lineWidth = Math.max(1.5, s * .06); ctx.beginPath(); ctx.moveTo(x0, (a.y + oy + .78) * s); ctx.lineTo(x1, (b.y + oy + .78) * s); ctx.stroke(); ctx.restore();
}
function drawStub(ctx, e, q, cx, cy, s, now, reduce) { // torn: a guttering stub of beam toward where the partner is (or was)
  const ang = q ? Math.atan2(q.y - e.y, q.x - e.x) : 0, len = s * (.35 + (reduce ? 0 : .12 * Math.sin(now / 90 + (e.hingeSide ? 2 : 0))));
  ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.lineCap = "round"; ctx.strokeStyle = HINGE_ART.beam + ".5)"; ctx.lineWidth = Math.max(1.5, s * .07);
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(ang) * len, cy + Math.sin(ang) * len * .8); ctx.stroke(); ctx.restore();
}
const PB = [new Float64Array(HINGE_FACE_PARAMS), new Float64Array(HINGE_FACE_PARAMS)]; // the two faces' numbers this frame (reused)
export function drawHinge(ctx, e, s, now, ox = 0, oy = 0, presentation = null, enemies = null) {
  if (e?.kind !== HINGE_KIND) return false;
  const reduce = !!(presentation?.reduceMotion || presentation?.safeMode), low = (presentation?.effectiveQuality || presentation?.quality) === "low", A = HINGE_ART, F = HINGE_FORM, P = HINGE.pair, st = hingeStance(e), side = st.side;
  const gx = (e.x + ox + .5) * s, gy = (e.y + oy + .78) * s, cx = gx, cy = gy - st.lift * s, u = s * st.k, U = Math.max(10, Math.round(s));
  const q = enemies ? hingePartnerOf(e, enemies) : null, joined = !!q && st.join > .5 && (Number(q.hingeJoin) || 0) > .5;
  ctx.save(); if (e.dead) ctx.globalAlpha *= .55;
  // its shadow on the floor (joined: one, under the head)
  if (!joined || side === 0) { ctx.fillStyle = A.shadow; ctx.beginPath(); ctx.ellipse(gx, gy, u * .45, u * .14, 0, 0, TAU); ctx.fill(); }
  if (side === 0 && q && hingeBeamOn(e, q) && !e.dead) drawBeam(ctx, e, q, s, now, ox, oy, reduce, low);
  const rx = u * F.maskW * .5, ry = u * F.mask * .5, SW = Math.ceil(U * (F.maskW * F.shell + .14)), SH = Math.ceil(U * (F.mask * F.shell + .14));
  const sculpt = sprite(`sculpt:${U}:${low ? 1 : 0}`, Math.ceil(U * (F.maskW + .12)), Math.ceil(U * (F.mask + .12)), (g, c, m) => paintSculpt(g, c, m, U, low));
  if (joined) { if (side === 0) drawHead(ctx, e, q, cx, cy, u, U, rx, ry, SW, SH, sculpt, st, now, reduce, low); }
  else {
    // apart: the lacquered shell past its rim on the side away from where it looks, then the porcelain, then the face
    const h = hingeFace(e), turn = Math.max(-1, Math.min(1, h.x)) * F.turn * (1 - st.join), sh = sprite(`shell:${U}:${side}`, SW, SH, (g, c, m) => paintShell(g, c, m, U, side)), kx = (1 - Math.abs(turn) * .2) * (1 - st.flinch * .07), ky = 1 - st.gather * .07;
    if (sh) stamp(ctx, sh, cx - turn * rx * .2, cy - ry * .03, u / U * (1 - Math.abs(turn) * .08), u / U); else { ctx.fillStyle = A.lacquer[side]; ctx.beginPath(); ctx.ellipse(cx - turn * rx * .2, cy - ry * .03, rx * F.shell, ry * F.shell, 0, 0, TAU); ctx.fill(); }
    ctx.save(); ctx.translate(cx + turn * rx * .16, cy); ctx.scale(kx, ky);
    if (sculpt) stamp(ctx, sculpt, 0, 0, u / U); else { ctx.fillStyle = A.glaze; ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, TAU); ctx.fill(); }
    drawFace(ctx, hingeFaceParams(e, PB[side]), rx, ry, u, Number(e.hingeGlow) || 0, low, now, reduce);
    ctx.restore();
    if (e.hingeAlone && !e.dead && !low) { ctx.strokeStyle = `rgba(255,150,60,${(.35 + (reduce ? 0 : .2 * Math.sin(now / 120))).toFixed(3)})`; ctx.lineWidth = Math.max(1.2, s * .04); ctx.beginPath(); ctx.ellipse(cx - turn * rx * .2, cy - ry * .03, rx * F.shell * 1.02, ry * F.shell * 1.01, 0, 0, TAU); ctx.stroke(); }
  }
  // the crack: a lone hit held on it (amber, its window's ring running out), or the Torn Hinge's (dark, for good)
  if (!(joined && side === 1)) {
    const crack = Math.max(0, Math.min(1, Number(e.hingeCrack) || 0)), crx = joined ? rx * 1.05 : rx;
    const crackPath = () => { ctx.beginPath(); ctx.moveTo(cx + crx * .1, cy - ry * .98); ctx.lineTo(cx - crx * .05, cy - ry * .6); ctx.lineTo(cx + crx * .12, cy - ry * .35); ctx.lineTo(cx - crx * .02, cy - ry * .05); ctx.moveTo(cx - crx * .05, cy - ry * .6); ctx.lineTo(cx - crx * .3, cy - ry * .5); };
    if (e.hingeTorn && !e.dead) { crackPath(); ctx.strokeStyle = A.crackDark; ctx.lineWidth = Math.max(1, s * .03); ctx.stroke(); }
    if (crack > .01 && !e.dead) { crackPath(); ctx.strokeStyle = A.crack; ctx.lineWidth = Math.max(1.4, s * .05); ctx.globalAlpha = .4 + .6 * crack; ctx.stroke(); ctx.globalAlpha = 1;
      const left = Math.max(0, Math.min(1, (Number(e.hingeArmed) || 0) / P.window)); ctx.strokeStyle = A.crack; ctx.lineWidth = Math.max(2, s * .06); ctx.beginPath(); ctx.ellipse(cx, cy, crx + s * .16, ry + s * .12, 0, -Math.PI / 2, -Math.PI / 2 + TAU * left); ctx.stroke(); }
  }
  // the cues: "ting" off a lone hit (a white ring and sparks), "both!" over a paired one
  const tT = Number.isFinite(e.hingeTing) ? e.hingeTing : 99; if (tT < P.ting && !e.dead) { const k = tT / P.ting, wx = joined ? (side ? -1 : 1) * rx * .5 : 0; ctx.globalAlpha = 1 - k; ctx.strokeStyle = A.ting; ctx.lineWidth = Math.max(1.5, s * .05); ctx.beginPath(); ctx.ellipse(cx + wx, cy, rx * (1 + .35 * k), ry * (1 + .25 * k), 0, 0, TAU); ctx.stroke();
    ctx.lineCap = "round"; for (let i = 0; i < 4; i++) { const a = -Math.PI / 2 + (i - 1.5) * .7, r0 = ry * (1.05 + .2 * k), r1 = r0 + s * .22; ctx.beginPath(); ctx.moveTo(cx + wx + Math.cos(a) * r0 * .75, cy + Math.sin(a) * r0); ctx.lineTo(cx + wx + Math.cos(a) * r1 * .75, cy + Math.sin(a) * r1); ctx.stroke(); }
    word(ctx, "ting", cx + wx + rx * 1.1, cy - ry * (.8 + .4 * k), s, A.ting, "#203048"); ctx.globalAlpha = 1; }
  const bT = Number.isFinite(e.hingeBoth) ? e.hingeBoth : 99; if (bT < P.both && !e.dead && !(joined && side === 1)) { const k = bT / P.both; ctx.globalAlpha = (1 - k) * .8; ctx.globalCompositeOperation = "lighter"; ctx.fillStyle = A.both; ctx.beginPath(); ctx.ellipse(cx, cy, rx * 1.05, ry * 1.02, 0, 0, TAU); ctx.fill(); ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
    if (side === 0) { const mx = q ? ((e.x + q.x) / 2 + ox + .5) * s : cx, my = q ? ((e.y + q.y) / 2 + oy + .78) * s - st.lift * s - ry * 1.1 : cy - ry * 1.4; ctx.globalAlpha = 1 - k * k; word(ctx, HINGE.text.both, mx, my - k * s * .3, s * 1.25, A.both, "#4a2a08"); ctx.globalAlpha = 1; } }
  if (e.hingeTorn && !e.dead) drawStub(ctx, e, q, cx, cy, s, now, reduce);
  if (e.hitFlash > 0 && !e.dead && !(joined && side === 1)) { ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = Math.min(.35, e.hitFlash * 2); ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU); ctx.fill(); ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1; }
  ctx.restore();
  if (e.hingeFx && !e.dead) drawHingeAir(ctx, e, s, now, ox, oy, reduce, low);
  return true;
}
// Joined: one head, a face on each side, turning (e.hingeSpin: where the first mask's face looks; toward the viewer is +y). The face
// toward you is drawn squeezed as it turns and slid toward where it looks; the rim seam where the halves meet crosses the head.
function drawHead(ctx, a, b, cx, cy, u, U, rx, ry, SW, SH, sculpt, st, now, reduce, low) {
  const A = HINGE_ART, F = HINGE_FORM, sp = Number(a.hingeSpin) || 0, v = Math.sin(sp), c = Math.cos(sp), av = Math.abs(v), front = v >= 0 ? a : b, fs = v >= 0 ? 0 : 1, D = u * F.depth;
  const hw = rx * (F.depth * 2 / F.maskW) * (1 - av) + rx * av, hr = ry; // the head's width: its depth seen side on, its face's width seen face on
  // the head: porcelain all round (both halves are faces), shaded on the side away from the light
  ctx.beginPath(); ctx.ellipse(cx, cy, hw * 1.02, hr * 1.01, 0, 0, TAU); ctx.fillStyle = A.glazeMid; ctx.fill(); ctx.lineWidth = Math.max(1, u * .025); ctx.strokeStyle = A.glazeEdge; ctx.stroke();
  // the face toward you: inside its own rim (an ellipse through the head's middle, side on a line, face on the outline), slid toward
  // where it looks and squeezed as it turns; past the rim, the other half's porcelain
  const sg = v >= 0 ? 1 : -1, fo = sg * c * D * .45, srx = Math.max(1, hw * av), kx = Math.max(.08, av) * (1 - st.flinch * .06);
  ctx.save(); ctx.beginPath(); ctx.ellipse(cx + fo * .5, cy, Math.min(hw * 1.02, srx + Math.abs(fo) * .5), hr * 1.01, 0, 0, TAU); ctx.clip();
  ctx.translate(cx + fo, cy); ctx.scale(kx, 1 - st.gather * .05);
  if (sculpt) stamp(ctx, sculpt, 0, 0, u / U); else { ctx.fillStyle = A.glaze; ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, TAU); ctx.fill(); }
  const fa = Math.max(0, Math.min(1, (av - .3) / .25)); if (fa > 0) { ctx.globalAlpha *= fa; drawFace(ctx, hingeFaceParams(front, PB[fs]), rx, ry, u, Number(front.hingeGlow) || 0, low, now, reduce); }
  ctx.restore();
  // the rim seam: the two lacquered rims and their gold, on the side away from where the face looks
  const seamX = cx - fo * .1;
  ctx.lineWidth = Math.max(2, u * .07); ctx.strokeStyle = A.lacquer[fs]; ctx.beginPath(); ctx.ellipse(seamX, cy, srx, hr, 0, 0, TAU); ctx.stroke();
  ctx.lineWidth = Math.max(1, u * .025); ctx.strokeStyle = A.gold; ctx.beginPath(); ctx.ellipse(seamX, cy, srx * .985, hr * .99, 0, 0, TAU); ctx.stroke();
  if (av < .92) { ctx.fillStyle = A.lacquer[1 - fs]; ctx.globalAlpha = 1 - av; ctx.beginPath(); ctx.ellipse(seamX - sg * c * u * .04, cy, Math.max(1, srx * .16), hr * .98, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; }
  // the brass knuckles, stacked on the hinge side
  ctx.fillStyle = A.brass; ctx.strokeStyle = A.brassDark; ctx.lineWidth = Math.max(.7, u * .012); const kx2 = seamX - srx * .98 * (c >= 0 ? 1 : -1) * sg;
  for (const k of [-.45, 0, .45]) { ctx.beginPath(); ctx.ellipse(kx2, cy + hr * k, u * .05, u * .09, 0, 0, TAU); ctx.fill(); ctx.stroke(); }
}
function word(ctx, text, x, y, s, fill, edge) {
  if (typeof ctx.fillText !== "function") return; const px = Math.max(9, Math.round(s * HINGE_FORM.word));
  ctx.font = `italic bold ${px}px Georgia, serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineWidth = Math.max(2, px * .18); ctx.strokeStyle = edge; ctx.strokeText(text, x, y); ctx.fillStyle = fill; ctx.fillText(text, x, y);
}
// In the air with the masks: the rings of sound, the crawlers and frost motes, the blobs in flight and the forks' strikes.
function drawHingeAir(ctx, e, s, now, ox, oy, reduce, low) {
  const Fx = e.hingeFx, A = HINGE_ART, X = (x) => (x + ox + .5) * s, Y = (y) => (y + oy + .78) * s, alt = HINGE.body.alt * s;
  ctx.save(); ctx.lineCap = "round";
  for (const r of Fx.rings) { if (!r.on) continue; const k = r.r / Math.max(.01, r.reach), a = Math.atan2(r.ay, r.ax), x = X(r.x), y = Y(r.y) - alt * (1 - k * .7);
    ctx.globalAlpha = (1 - k) * .9; ctx.strokeStyle = A.sound + "1)"; ctx.lineWidth = Math.max(1.5, s * .07 * (1 - k * .5));
    ctx.beginPath(); ctx.ellipse(x, y, r.r * s, r.r * s, 0, a - r.half, a + r.half); ctx.stroke();
    if (!low) { ctx.globalAlpha = (1 - k) * .45; ctx.lineWidth = Math.max(1, s * .03); ctx.beginPath(); ctx.ellipse(x, y, Math.max(1, r.r - .22) * s, Math.max(1, r.r - .22) * s, 0, a - r.half * .9, a + r.half * .9); ctx.stroke(); } }
  ctx.globalAlpha = 1;
  // the breath's haze: a dark smear from the mouth along the stream while it pours (the crawlers are thickest near the mouth)
  let hz = 0, hx = 0, hy = 0; for (const m of Fx.swarm) if (m.on && m.kind === 0 && m.t < m.life * .5) { hz++; hx += m.vx; hy += m.vy; }
  if (hz > 4 && !low) { const a = Math.atan2(hy, hx), x0 = X(e.x), y0 = Y(e.y) - alt * .9, L = s * 1.8; ctx.globalAlpha = Math.min(.32, hz * .02); ctx.fillStyle = A.crawler;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + Math.cos(a - .3) * L, y0 + Math.sin(a - .3) * L * .8 + alt * .35); ctx.lineTo(x0 + Math.cos(a + .3) * L, y0 + Math.sin(a + .3) * L * .8 + alt * .35); ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1; }
  for (const m of Fx.swarm) { if (!m.on) continue; const k = m.t / Math.max(.01, m.life), eye = m.kind === 0 && m.seed % 3 === 0 ? (m.seed % 2 ? 1 : -1) : 0, h = alt * (1 - k) * (1 - k * .3) + (eye ? s * .32 * (1 - k) : 0), x = X(m.x) + eye * s * .19 * (1 - k), y = Y(m.y) - h;
    if (m.kind === 0) { const a = Math.atan2(m.vy, m.vx), L = s * (.09 + .04 * ((m.seed % 3) / 2)), wig = reduce ? 0 : Math.sin(now / 40 + m.seed) * .5;
      ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.globalAlpha = Math.min(1, (1 - k) * 1.6);
      ctx.strokeStyle = A.crawlerLeg; ctx.lineWidth = Math.max(.8, s * .012); for (let j = -1; j <= 1; j++) { ctx.beginPath(); ctx.moveTo(j * L * .45, 0); ctx.lineTo(j * L * .45 + L * .25 * wig, -L * .75); ctx.moveTo(j * L * .45, 0); ctx.lineTo(j * L * .45 - L * .25 * wig, L * .75); ctx.stroke(); }
      ctx.fillStyle = A.crawler; ctx.beginPath(); ctx.ellipse(0, 0, L, L * .45, 0, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(L * .95, 0, L * .3, 0, TAU); ctx.fill();
      if (!low && m.seed % 4 === 0) { ctx.fillStyle = "rgba(255,90,40,.8)"; ctx.beginPath(); ctx.arc(L * 1.05, 0, Math.max(.6, L * .1), 0, TAU); ctx.fill(); } ctx.restore(); }
    else { ctx.globalAlpha = (1 - k) * .9; ctx.fillStyle = A.frost; const r = s * .05; ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r * .6, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r * .6, y); ctx.closePath(); ctx.fill(); } }
  ctx.globalAlpha = 1;
  for (const b of Fx.blobs) { if (!b.on || b.t < 0) continue; const k = Math.min(1, b.t / Math.max(.01, b.flight)), x = X(b.x0 + (b.x1 - b.x0) * k), gy = Y(b.y0 + (b.y1 - b.y0) * k), h = (alt * (1 - k) + HINGE.blob.arc * s * 4 * k * (1 - k)), r = s * .17;
    ctx.fillStyle = "rgba(0,0,0,.25)"; ctx.beginPath(); ctx.ellipse(x, gy, r * .9, r * .35, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = A.blob; ctx.beginPath(); ctx.ellipse(x, gy - h, r, r * (.9 + (reduce ? 0 : .12 * Math.sin(now / 60 + b.x1))), 0, 0, TAU); ctx.fill(); ctx.fillStyle = A.blobHi; ctx.beginPath(); ctx.arc(x - r * .3, gy - h - r * .3, r * .35, 0, TAU); ctx.fill();
    if (!low) { ctx.fillStyle = "rgba(255,140,40,.45)"; ctx.beginPath(); ctx.arc(x - r * .6, gy - h + r * .7, r * .3, 0, TAU); ctx.fill(); } }
  for (const q of Fx.drops) { if (!q.on || q.kind !== 1 || q.warn > 0) continue; const k = Math.min(1, (q.t - q.total) / Math.max(.01, HINGE.thunder.strike)), x = X(q.x), y = Y(q.y), top = y - s * 3.2;
    ctx.globalAlpha = 1 - k; ctx.globalCompositeOperation = "lighter"; ctx.strokeStyle = A.boltGlow + ".6)"; ctx.lineWidth = Math.max(3, s * .16); boltPath(ctx, x, top, y, s, q.x * 7 + q.y); ctx.stroke();
    ctx.strokeStyle = A.bolt; ctx.lineWidth = Math.max(1.4, s * .05); boltPath(ctx, x, top, y, s, q.x * 7 + q.y); ctx.stroke(); ctx.globalCompositeOperation = "source-over"; }
  ctx.restore();
}
function boltPath(ctx, x, y0, y1, s, seed) { ctx.beginPath(); ctx.moveTo(x, y0); const n = 6; for (let i = 1; i <= n; i++) { const k = i / n, j = i === n ? 0 : Math.sin(seed * 3.1 + i * 2.3) * s * .22; ctx.lineTo(x + j, y0 + (y1 - y0) * k); } }
// Its ground (drawn under the creatures, with the other beasts' ground passes): marks, the tears and forks, the blobs' landing rings, the
// lava puddles, bursts, and the statuses it laid on her.
export function drawHingeGround(ctx, e, s, now, o = {}) {
  const Fx = e?.hingeFx; if (!Fx) return false;
  const quiet = !!o.quiet, D = HINGE_DANGER, A = HINGE_ART, t = quiet ? 0 : now / 1000, P = (x) => (x + .5) * s, Q = (y) => (y + .78) * s;
  ctx.save();
  for (const m of Fx.marks) { if (!m.on) continue;
    const strong = m.warn <= .2, pulse = quiet ? .8 : .65 + .35 * Math.sin(t * 14), k = m.total > 0 ? 1 - m.warn / m.total : 1;
    ctx.fillStyle = strong ? D.fillStrong : D.fill; ctx.strokeStyle = D.edge; ctx.lineWidth = Math.max(1.5, s * .04); ctx.globalAlpha = pulse;
    if (m.kind === "lane") { const x0 = P(m.x), y0 = Q(m.y), px = -m.ay * m.w * s, py = m.ax * m.w * s, x1 = x0 + m.ax * m.len * s, y1 = y0 + m.ay * m.len * s;
      ctx.beginPath(); ctx.moveTo(x0 + px, y0 + py); ctx.lineTo(x1 + px, y1 + py); ctx.lineTo(x1 - px, y1 - py); ctx.lineTo(x0 - px, y0 - py); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    else if (m.kind === "disc") { const x = P(m.x), y = Q(m.y), r = m.r * s;
      ctx.beginPath(); ctx.ellipse(x, y, r, r * .8, 0, 0, TAU); ctx.fill(); ctx.stroke(); ctx.globalAlpha = 1; ctx.strokeStyle = A.beam + (.45 + .4 * k).toFixed(3) + ")"; ctx.lineWidth = Math.max(1.5, s * .05); ctx.beginPath(); ctx.ellipse(x, y, r * k, r * .8 * k, 0, 0, TAU); ctx.stroke(); }
    else if (m.kind === "strip") { const x = P(m.x), y = Q(m.y), ax = m.ax * m.len * s, ay = m.ay * m.len * s, px = -m.ay * m.w * s, py = m.ax * m.w * s;
      ctx.beginPath(); ctx.moveTo(x - ax + px, y - ay + py); ctx.lineTo(x + ax + px, y + ay + py); ctx.lineTo(x + ax - px, y + ay - py); ctx.lineTo(x - ax - px, y - ay - py); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.globalAlpha = 1; ctx.strokeStyle = D.edge; ctx.setLineDash?.([s * .18, s * .12]); ctx.beginPath(); ctx.moveTo(x - ax, y - ay); ctx.lineTo(x + ax, y + ay); ctx.stroke(); ctx.setLineDash?.([]); }
    else if (m.kind === "cone") { const x = P(m.x), y = Q(m.y), a = Math.atan2(m.ay, m.ax), R = m.len * s, r0 = m.r * s;
      ctx.beginPath(); ctx.ellipse(x, y, R, R, 0, a - m.w, a + m.w); if (r0 > 0) ctx.ellipse(x, y, r0, r0, 0, a + m.w, a - m.w, true); else ctx.lineTo(x, y); ctx.closePath(); ctx.fill(); ctx.stroke();
      // its motif: arcs of sound, a speckle of crawlers, frost's pale edge, filling as it comes
      ctx.globalAlpha = .55 + .4 * k; ctx.strokeStyle = D.tone[m.tone] || D.edge; ctx.lineWidth = Math.max(1, s * .035);
      if (m.tone === 1) { for (let i = 1; i <= 3; i++) { const rr = Math.max(r0 + s * .2, R * (i / 3.4) * (.4 + .6 * k)); ctx.beginPath(); ctx.ellipse(x, y, rr, rr, 0, a - m.w * .9, a + m.w * .9); ctx.stroke(); } }
      else if (m.tone === 2) { ctx.fillStyle = D.tone[2]; for (let i = 0; i < 14; i++) { const fa = a + (((i * 0.618) % 1) * 2 - 1) * m.w * .85, fr = r0 + (R - r0) * (((i * 0.382) % 1) * .85 + .1) * (.3 + .7 * k); ctx.beginPath(); ctx.arc(x + Math.cos(fa) * fr, y + Math.sin(fa) * fr, Math.max(1, s * .035), 0, TAU); ctx.fill(); } }
      else if (m.tone === 3) { ctx.beginPath(); ctx.ellipse(x, y, Math.max(1, R * k), Math.max(1, R * k), 0, a - m.w, a + m.w); ctx.stroke(); } }
    else if (m.kind === "well") { const x = P(m.x), y = Q(m.y), r = m.r * s;
      ctx.beginPath(); ctx.ellipse(x, y, r, r, 0, 0, TAU); ctx.fill(); ctx.stroke(); ctx.globalAlpha = .75; ctx.strokeStyle = D.tone[4]; ctx.lineWidth = Math.max(1.2, s * .04);
      for (let i = 0; i < 3; i++) { const rr = r * (((i / 3) + (quiet ? 0 : t * .6)) % 1) * (1 - k * .2); ctx.beginPath(); ctx.ellipse(x, y, Math.max(1, r - rr), Math.max(1, r - rr), 0, 0, TAU); ctx.stroke(); } }
  }
  ctx.globalAlpha = 1;
  // the active well (its mark is gone at the strike, so the hold is drawn from the mover's move): nothing more to draw here
  for (const q of Fx.drops) { if (!q.on) continue; const x = P(q.x), y = Q(q.y), r = q.r * s;
    if (q.warn > 0) { const k = q.total > 0 ? 1 - q.warn / q.total : 1; ctx.globalAlpha = .8; ctx.fillStyle = k > .8 ? D.fillStrong : D.fill; ctx.strokeStyle = q.kind === 1 ? "rgba(170,220,255,.9)" : D.edge; ctx.lineWidth = Math.max(1.2, s * .035);
      ctx.beginPath(); ctx.ellipse(x, y, r, r * .72, 0, 0, TAU); ctx.fill(); ctx.stroke(); ctx.globalAlpha = 1;
      if (q.kind === 1) { ctx.strokeStyle = "rgba(220,240,255,.85)"; ctx.lineWidth = Math.max(1, s * .03); ctx.beginPath(); ctx.moveTo(x - r * .3, y - r * .4); ctx.lineTo(x + r * .1, y - r * .05); ctx.lineTo(x - r * .1, y + r * .05); ctx.lineTo(x + r * .3, y + r * .4); ctx.stroke(); }
      else { const fallK = Math.max(0, 1 - q.warn / Math.max(.01, HINGE.rain.fall)); if (q.warn <= HINGE.rain.fall) { const h = (1 - fallK) * s * 2.2; ctx.fillStyle = A.tear; ctx.beginPath(); ctx.moveTo(x, y - h - s * .22); ctx.quadraticCurveTo(x + s * .1, y - h, x, y - h + s * .06); ctx.quadraticCurveTo(x - s * .1, y - h, x, y - h - s * .22); ctx.fill(); ctx.fillStyle = A.tearHi; ctx.beginPath(); ctx.arc(x - s * .02, y - h - s * .04, Math.max(1, s * .025), 0, TAU); ctx.fill(); } } }
    else { const k = Math.min(1, (q.t - q.total) / .35); ctx.globalAlpha = 1 - k; ctx.strokeStyle = q.kind === 1 ? A.bolt : A.tear; ctx.lineWidth = Math.max(1.2, s * .04); ctx.beginPath(); ctx.ellipse(x, y, r * (.5 + .7 * k), r * .7 * (.5 + .7 * k), 0, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1; } }
  // the blobs' landing rings (from the windup to the burst)
  for (const b of Fx.blobs) { if (!b.on) continue; const k = b.t < 0 ? 0 : Math.min(1, b.t / Math.max(.01, b.flight)), x = P(b.x1), y = Q(b.y1), r = b.r * s;
    ctx.globalAlpha = quiet ? .8 : .7 + .3 * Math.sin(t * 12); ctx.fillStyle = k > .7 ? D.fillStrong : D.fill; ctx.strokeStyle = "rgba(255,150,60,.9)"; ctx.lineWidth = Math.max(1.2, s * .04);
    ctx.beginPath(); ctx.ellipse(x, y, r, r * .72, 0, 0, TAU); ctx.fill(); ctx.stroke(); ctx.globalAlpha = 1; ctx.strokeStyle = "rgba(255,200,120,.8)"; ctx.beginPath(); ctx.ellipse(x, y, r * Math.max(.05, k), r * .72 * Math.max(.05, k), 0, 0, TAU); ctx.stroke(); }
  // lava puddles: a dark crust round a molten core, bubbling
  for (const u of Fx.puddles) { if (!u.on) continue; const x = P(u.x), y = Q(u.y), r = u.r * s, fade = Math.min(1, (u.life - u.t) / .6, u.t / .2);
    ctx.globalAlpha = fade; ctx.fillStyle = A.crust; ctx.beginPath(); ctx.ellipse(x, y, r * 1.06, r * .78, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = A.lava; ctx.beginPath(); ctx.ellipse(x, y, r * .86, r * .62, 0, 0, TAU); ctx.fill(); ctx.fillStyle = A.lavaHi; ctx.beginPath(); ctx.ellipse(x - r * .15, y - r * .08, r * .4, r * .25, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = A.crust; for (let i = 0; i < 3; i++) { const a = i * 2.1 + u.x, ph = quiet ? .5 : (t * 1.3 + i * .37) % 1; ctx.globalAlpha = fade * (1 - ph) * .8; ctx.beginPath(); ctx.arc(x + Math.cos(a) * r * .45, y + Math.sin(a) * r * .3, Math.max(1, r * .1 * (.5 + ph)), 0, TAU); ctx.fill(); } ctx.globalAlpha = 1; }
  for (const b of Fx.bursts) { if (!b.on) continue; const k = Math.min(1, b.t / Math.max(.01, b.life)), x = P(b.x), y = Q(b.y), rr = b.r * s * (quiet ? 1 : (b.kind === 6 ? 1.1 - .7 * k : .5 + .6 * k));
    ctx.globalAlpha = 1 - k; ctx.strokeStyle = b.kind === 0 ? A.ting : b.kind === 1 ? A.both : b.kind === 2 ? A.dust + ".9)" : b.kind === 4 ? A.lava : b.kind === 5 ? A.bolt : b.kind === 6 ? A.well + ".9)" : b.kind === 7 ? A.frost : b.kind === 8 ? A.wet : A.crack; ctx.lineWidth = Math.max(1, s * (b.kind >= 4 ? .07 : .05));
    ctx.beginPath(); ctx.ellipse(x, y, Math.max(1, rr), Math.max(1, rr * .65), 0, 0, TAU); ctx.stroke();
    if (b.kind === 4) { ctx.fillStyle = A.blob; for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + b.x, d = rr * (.6 + .5 * k); ctx.beginPath(); ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d * .65, Math.max(1, s * .05 * (1 - k)), 0, TAU); ctx.fill(); } }
    if (b.kind === 5 || b.kind === 7) { ctx.globalAlpha = (1 - k) * .35; ctx.fillStyle = b.kind === 5 ? A.boltGlow + "1)" : A.frost; ctx.beginPath(); ctx.ellipse(x, y, Math.max(1, rr), Math.max(1, rr * .65), 0, 0, TAU); ctx.fill(); } }
  ctx.globalAlpha = 1;
  drawStatuses(ctx, Fx, s, t, quiet);
  ctx.restore();
  return true;
}
// The statuses it laid on her, at her feet: Soaked (drops and a blue ring), chilled (a frost ring and flakes), frozen (an ice shell),
// Shocked (sparks), a burn put out (steam). From its own clocks (hinge-pair.ts F.wet, chill, frozen, shock, quench).
function drawStatuses(ctx, Fx, s, t, quiet) {
  const A = HINGE_ART, x = (Fx.px + .5) * s, y = (Fx.py + .78) * s;
  if (Fx.wet > 0) { const a = Math.min(1, Fx.wet / .5); ctx.globalAlpha = .7 * a; ctx.strokeStyle = A.wet; ctx.lineWidth = Math.max(1, s * .035); ctx.beginPath(); ctx.ellipse(x, y, s * .38, s * .13, 0, 0, TAU); ctx.stroke();
    ctx.fillStyle = A.wet; for (let i = 0; i < 3; i++) { const ph = quiet ? .4 : (t * 1.6 + i / 3) % 1; ctx.globalAlpha = .85 * a * (1 - ph); ctx.beginPath(); ctx.ellipse(x + (i - 1) * s * .18, y - s * .85 + ph * s * .7, s * .035, s * .055, 0, 0, TAU); ctx.fill(); } }
  if (Fx.chill > 0) { const a = Math.min(1, Fx.chill / .5); ctx.globalAlpha = .8 * a; ctx.strokeStyle = A.frost; ctx.lineWidth = Math.max(1, s * .04); ctx.beginPath(); ctx.ellipse(x, y, s * .42, s * .15, 0, 0, TAU); ctx.stroke();
    for (let i = 0; i < 4; i++) { const ang = i * TAU / 4 + (quiet ? 0 : t * .8), fx = x + Math.cos(ang) * s * .42, fy = y + Math.sin(ang) * s * .15, r = s * .06; ctx.beginPath(); ctx.moveTo(fx - r, fy); ctx.lineTo(fx + r, fy); ctx.moveTo(fx, fy - r); ctx.lineTo(fx, fy + r); ctx.stroke(); } }
  if (Fx.frozen > 0) { ctx.globalAlpha = .45 * Math.min(1, Fx.frozen / .2); ctx.fillStyle = "rgba(190,235,255,1)"; ctx.beginPath(); ctx.moveTo(x, y - s * 1.1); ctx.lineTo(x + s * .38, y - s * .55); ctx.lineTo(x + s * .3, y); ctx.lineTo(x - s * .3, y); ctx.lineTo(x - s * .38, y - s * .55); ctx.closePath(); ctx.fill(); ctx.globalAlpha = .9; ctx.strokeStyle = "#ffffff"; ctx.lineWidth = Math.max(1, s * .025); ctx.stroke(); }
  if (Fx.shock > 0) { ctx.globalAlpha = Math.min(1, Fx.shock / .3); ctx.strokeStyle = A.bolt; ctx.lineWidth = Math.max(1, s * .03);
    for (let i = 0; i < 3; i++) { const ang = i * 2.1 + (quiet ? 0 : Math.floor(t * 14) * .9), r0 = s * .2, r1 = s * .5, sx = x + Math.cos(ang) * r0, sy = y - s * .45 + Math.sin(ang) * r0; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + Math.cos(ang + .5) * (r1 - r0) * .5, sy + Math.sin(ang + .5) * (r1 - r0) * .5); ctx.lineTo(x + Math.cos(ang) * r1, y - s * .45 + Math.sin(ang) * r1); ctx.stroke(); } }
  if (Fx.quench > 0) { const k = 1 - Fx.quench / .6; ctx.fillStyle = A.steam + ".7)"; for (let i = 0; i < 3; i++) { ctx.globalAlpha = (1 - k) * .7; ctx.beginPath(); ctx.arc(x + (i - 1) * s * .2, y - s * (.5 + k * .6 + i * .1), s * (.1 + .1 * k), 0, TAU); ctx.fill(); } }
  ctx.globalAlpha = 1;
}
