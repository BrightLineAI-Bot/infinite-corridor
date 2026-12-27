// The Hoopwarden in Standard View (Tim, 2026-12-26; repass 2026-12-27: "more compact... tighter... wheels within wheels... eyes that
// rotate around while the eye is stable... a fiery eye at the centre"). Seen from above and a little in front, as every creature here: a
// wheel of bronze and bone a little over two tiles across, stood on its edge. Its outer rim carries a band of small eyes and four bone
// spokes; inside it two more rings turn on their own axes, one upright and one tilted, each set with eyes that turn with it; at the hub,
// never turning, a burning eye with a dark slit pupil and fiery veins running out from it. The rim is rigid: it turns as it rolls and
// is never squashed by its heading (only the Wobble Fall's tell sways it, and tipping over flattens it onto the ground).
// Cheap: the outer rim with its eyes and spokes, and the central eye, are painted once each into small canvases per size, half and tier
// (the haunts' way, monster-render.ts cachedHaunt; bounded) and stamped; the inner rings are two strokes and a few small fills a frame,
// placed by arithmetic (nothing allocated). Reduced motion: the inner rings turn slowly and nothing shimmers. The low tier: fewer eyes.
// Its ground: the marked lanes (the rebound's too), the Coin Spin's ring, the Wobble Fall's shadow (DANGER pink while marked), the Fire
// Wheel's glowing floor and fireballs, the beams' scorch, spokes in flight, dust and sparks. The beams themselves are drawn from the eye.
// Reads only the pose contract (hoopwarden.ts); pure drawing.
import { HOOP, HOOP_KIND, hoopHeading } from "./hoopwarden.js?v=r1464-0a0a33f00427";

const TAU = Math.PI * 2;
export const HOOP_ART = Object.freeze({ rim: "#b98a3e", rimLight: "#e6bd6a", rimDark: "#6e4a22", bone: "#e9dcc0", boneDark: "#a8987a", blade: "#d8dde2", outline: "#2a1a0c", hub: "#3a2412",
  white: "#f4ecd8", iris: "#c98a2a", pupil: "#140c06", lid: "#6e4a22", shadow: "rgba(0,0,0,.26)", dust: "rgba(214,186,130,", spark: "rgba(255,214,120,",
  // the central eye: fire, not the body
  fireCore: "#fff2a8", fireMid: "#ffa21c", fireEdge: "#d8321a", fireDeep: "#5a0e06", vein: "#ff5a1e", slit: "#0c0402", socket: "#1c0f08",
  ball: "#ffb030", ballCore: "#fff4c0", ballEdge: "rgba(255,90,20,", beam: "rgba(255,110,30,", beamCore: "#fff6d8", scorch: "rgba(40,18,8,", flare: "rgba(255,140,40," });
export const HOOP_DANGER = Object.freeze({ fill: "rgba(255,80,190,.18)", fillStrong: "rgba(255,80,190,.32)", edge: "rgba(255,130,210,.72)" });
// The art's sizes in the wheel's radius: the rim's band and its bone, the inner rings' radii and their turning rates (radians a second;
// `quiet` × under reduced motion), the eyes on each ring (full and low), the eye's size, the central eye's radius and its veins, the
// flat wheel's squash, the beams' widths (tiles), the sprite cache's bound.
export const HOOP_FORM = Object.freeze({ rimBand: .2, bone: .06, inner: .74, tilt: .56, tiltAngle: .8, innerRate: 1.2, tiltRate: -1.8, quiet: .12,
  eyes: Object.freeze({ rim: 10, rimLow: 6, inner: 6, innerLow: 3, tilt: 4, tiltLow: 0 }), eye: .115, central: .25, veins: 9, flat: .38, spokes: 4,
  blades: 4, bladeOut: .24, beamWidth: .28, aimWidth: .04, beamDraw: 34, wobble: .14, sprites: 32, ballR: .2 });
const sprites = new Map();
export const hoopSpriteCount = () => sprites.size;
const radiusOf = (e) => e?.hoopHalf ? HOOP.body.halfRadius : HOOP.body.radius;
const canMake = () => typeof document !== "undefined" && typeof document.createElement === "function";
function sprite(key, side, paint) {
  if (!canMake()) return null; let c = sprites.get(key);
  if (!c) { c = document.createElement("canvas"); c.width = c.height = side; const g = c.getContext("2d"); if (!g) return null; paint(g, side / 2); sprites.set(key, c); if (sprites.size > HOOP_FORM.sprites) sprites.delete(sprites.keys().next().value); }
  return c;
}
// a small eye at (x, y), `r` across, its lids `open` of the way, squashed to `wx` of its width (turned away), looking along (lx, ly)
function smallEye(g, x, y, r, wx, rot, lx = 0, ly = 0) {
  const A = HOOP_ART; g.save(); g.translate(x, y); g.rotate(rot); g.scale(Math.max(.05, wx), 1);
  g.beginPath(); g.ellipse(0, 0, r, r * .62, 0, 0, TAU); g.fillStyle = A.white; g.fill(); g.lineWidth = Math.max(.6, r * .22); g.strokeStyle = A.lid; g.stroke();
  g.beginPath(); g.arc(lx * r * .3, ly * r * .2, r * .42, 0, TAU); g.fillStyle = A.iris; g.fill();
  g.beginPath(); g.arc(lx * r * .3, ly * r * .2, r * .2, 0, TAU); g.fillStyle = A.pupil; g.fill(); g.restore();
}
// the outer rim: bronze and bone, a band of eyes round it, four spokes, a dark socket at the hub; a half draws its own half (1 upper)
function paintRim(g, c, r, half, nEyes, blades) {
  const A = HOOP_ART, F = HOOP_FORM, a0 = half === 1 ? Math.PI : 0, a1 = half ? a0 + Math.PI : TAU, line = Math.max(1, r * .05), keep = (a) => !half || (Math.sin(a) * (half === 1 ? -1 : 1) > .02);
  if (blades) for (let i = 0; i < F.blades; i++) { const a = (i / F.blades) * TAU + .4; if (!keep(a)) continue;
    g.beginPath(); g.moveTo(c + Math.cos(a - .2) * r, c + Math.sin(a - .2) * r); g.lineTo(c + Math.cos(a + .04) * r * (1 + F.bladeOut), c + Math.sin(a + .04) * r * (1 + F.bladeOut)); g.lineTo(c + Math.cos(a + .2) * r, c + Math.sin(a + .2) * r); g.closePath();
    g.fillStyle = A.blade; g.fill(); g.strokeStyle = A.outline; g.lineWidth = line; g.stroke(); }
  g.lineCap = "round"; for (let i = 0; i < F.spokes; i++) { const a = (i / F.spokes) * TAU + Math.PI / 4; if (!keep(a)) continue; g.strokeStyle = A.boneDark; g.lineWidth = Math.max(1.2, r * .07); g.beginPath(); g.moveTo(c + Math.cos(a) * r * F.central * 1.1, c + Math.sin(a) * r * F.central * 1.1); g.lineTo(c + Math.cos(a) * r * (1 - F.rimBand), c + Math.sin(a) * r * (1 - F.rimBand)); g.stroke(); }
  g.lineCap = "butt"; g.beginPath(); g.arc(c, c, r * (1 - F.rimBand / 2), a0, a1); g.strokeStyle = A.rim; g.lineWidth = r * F.rimBand; g.stroke();
  g.beginPath(); g.arc(c, c, r * (1 - F.rimBand - F.bone / 2), a0, a1); g.strokeStyle = A.bone; g.lineWidth = r * F.bone; g.stroke();
  g.beginPath(); g.arc(c, c, r, a0, a1); g.strokeStyle = A.outline; g.lineWidth = line; g.stroke(); g.beginPath(); g.arc(c, c, r * (1 - F.rimBand - F.bone), a0, a1); g.stroke();
  g.beginPath(); g.arc(c, c, r * .96, a0 + .25, a0 + 1.1); g.strokeStyle = A.rimLight; g.lineWidth = Math.max(1, r * .03); g.stroke();
  for (let i = 0; i < nEyes; i++) { const a = (i + .5) / nEyes * TAU; if (!keep(a)) continue; smallEye(g, c + Math.cos(a) * r * (1 - F.rimBand / 2), c + Math.sin(a) * r * (1 - F.rimBand / 2), r * F.eye, 1, a + Math.PI / 2); }
  if (half) { g.beginPath(); g.moveTo(c - r, c); g.lineTo(c + r, c); g.strokeStyle = A.rimDark; g.lineWidth = Math.max(1.5, r * .07); g.stroke(); }
  if (half !== 1) { g.beginPath(); g.arc(c, c, r * F.central * 1.1, half === 2 ? 0 : 0, half === 2 ? Math.PI : TAU); g.fillStyle = A.socket; g.fill(); g.strokeStyle = A.rimDark; g.lineWidth = line; g.stroke(); } // the second half's empty socket (the first keeps the eye)
}
// the central eye: a dark socket, fiery veins running out from it, a burning iris (bright at its heart, deep red at its edge) and a dark
// vertical slit; painted once per size (its one gradient costs nothing after)
function paintEye(g, c, r) {
  const A = HOOP_ART, F = HOOP_FORM;
  g.beginPath(); g.arc(c, c, r * 1.18, 0, TAU); g.fillStyle = A.socket; g.fill();
  g.lineCap = "round"; for (let i = 0; i < F.veins; i++) { const a = (i / F.veins) * TAU + .2, j = (i % 2 ? .35 : -.3);
    g.strokeStyle = A.vein; g.lineWidth = Math.max(.8, r * (i % 3 ? .07 : .11)); g.beginPath(); g.moveTo(c + Math.cos(a) * r * .8, c + Math.sin(a) * r * .8);
    g.lineTo(c + Math.cos(a + j * .25) * r * 1.35, c + Math.sin(a + j * .25) * r * 1.35); g.lineTo(c + Math.cos(a - j * .15) * r * (1.45 + (i % 3) * .1), c + Math.sin(a - j * .15) * r * (1.45 + (i % 3) * .1)); g.stroke(); }
  let fill = A.fireMid; if (typeof g.createRadialGradient === "function") { const gr = g.createRadialGradient(c, c, r * .1, c, c, r); gr.addColorStop(0, A.fireCore); gr.addColorStop(.45, A.fireMid); gr.addColorStop(.85, A.fireEdge); gr.addColorStop(1, A.fireDeep); fill = gr; }
  g.beginPath(); g.ellipse(c, c, r, r * .92, 0, 0, TAU); g.fillStyle = fill; g.fill(); g.strokeStyle = A.fireDeep; g.lineWidth = Math.max(1, r * .08); g.stroke();
  g.beginPath(); g.ellipse(c, c, r * .16, r * .78, 0, 0, TAU); g.fillStyle = A.slit; g.fill();
  g.beginPath(); g.arc(c - r * .35, c - r * .35, r * .12, 0, TAU); g.fillStyle = "rgba(255,250,220,.7)"; g.fill();
}
function stamp(ctx, sp, x, y, k) { ctx.drawImage(sp, x - sp.width * k / 2, y - sp.height * k / 2, sp.width * k, sp.height * k); }
// How it stands this frame (pure): `rot` the rim's turn, `sy` its flattening as it tips, `lift` the hub's height (tiles), `dx, dy` the flat
// wheel's shift (tiles), `sway` the Wobble Fall's tell, `flat` 0 .. 1. The rim is never squashed by its heading (rigid).
export function hoopStance(e, now = 0, reduce = false) {
  const h = hoopHeading(e), R = radiusOf(e), tip = Math.max(0, Math.min(1, Number(e.hoopTip) || 0)), F = HOOP_FORM, t = reduce ? 0 : now / 1000, fire = e.hoopState === "fire";
  const at = fire ? { x: 0, y: 0 } : e.hoopTipAt || h, flat = tip * tip * (3 - 2 * tip), sy = 1 - (1 - F.flat) * flat, lift = R * (1 - flat) + (fire ? R * .35 : R * F.flat * .15) * flat;
  const w = Number(e.hoopWobble) || 0, sway = reduce || !w ? 0 : Math.sin(t * 13) * F.wobble * w;
  const coin = e.hoopState === "spin" ? Number(e.hoopSpin) || 0 : 0;
  const rot = fire ? Number(e.hoopSpin) || 0 : (Number(e.hoopRoll) || 0) / Math.max(.3, R) * (h.x < 0 ? -1 : 1);
  return { sx: coin ? Math.max(.2, Math.abs(Math.cos(coin))) : 1, sy, rot, lift, dx: at.x * R * .55 * flat, dy: at.y * R * .55 * flat, sway, flat, R };
}
// one inner ring: radius rr, turning about its own axis by `p` (radians), tilted `tilt` in the picture; its eyes (`n`) turn with it
function ring(ctx, rr, p, tilt, n, eyeR, A) {
  const cp = Math.cos(p), sp = Math.sin(p);
  ctx.save(); ctx.rotate(tilt);
  ctx.beginPath(); ctx.ellipse(0, 0, Math.max(.5, rr * Math.abs(cp)), rr, 0, 0, TAU); ctx.strokeStyle = A.rimDark; ctx.lineWidth = Math.max(1.5, rr * .16); ctx.stroke();
  ctx.strokeStyle = A.rim; ctx.lineWidth = Math.max(1, rr * .1); ctx.stroke();
  for (let i = 0; i < n; i++) { const th = (i + .25) / n * TAU, c = Math.cos(th), s = Math.sin(th), facing = c * sp; if (facing < .15) continue; smallEye(ctx, rr * c * cp, rr * s, eyeR, facing, 0); }
  ctx.restore();
}
export function drawHoop(ctx, e, s, now, ox = 0, oy = 0, presentation = null) {
  if (e?.kind !== HOOP_KIND) return false;
  const reduce = !!(presentation?.reduceMotion || presentation?.safeMode), low = (presentation?.effectiveQuality || presentation?.quality) === "low", A = HOOP_ART, F = HOOP_FORM, q = hoopStance(e, now, reduce), t = now / 1000 * (reduce ? F.quiet : 1);
  const half = e.hoopHalf === 1 || e.hoopHalf === 2 ? e.hoopHalf : 0, r = q.R * s, gx = (e.x + ox + .5 + q.dx) * s, gy = (e.y + oy + .62 + q.dy * .6) * s, cx = gx, cy = gy - q.lift * s;
  ctx.save(); if (e.dead) ctx.globalAlpha *= .6;
  ctx.fillStyle = A.shadow; ctx.beginPath(); ctx.ellipse(gx, gy, r * .9, r * (.24 + .3 * q.flat), 0, 0, TAU); ctx.fill();
  ctx.save(); ctx.translate(cx, cy); if (q.sway) ctx.rotate(q.sway); ctx.scale(q.sx, q.sy);
  // the inner rings (a whole wheel only), behind the outer rim's spokes
  if (!half && !e.dead) { const fire = e.hoopState === "fire" ? 3 : 1; ring(ctx, r * F.inner, t * F.innerRate * fire, 0, low ? F.eyes.innerLow : F.eyes.inner, r * F.eye * .9, A); if (!low || F.eyes.tiltLow) ring(ctx, r * F.tilt, t * F.tiltRate * fire, F.tiltAngle, low ? F.eyes.tiltLow : F.eyes.tilt, r * F.eye * .8, A); }
  ctx.rotate(q.rot);
  const blades = (Number(e.hoopBlades) || 0) > .4, nEyes = low ? F.eyes.rimLow : F.eyes.rim, u = Math.max(6, Math.round(r)), side = Math.ceil(u * 2 * (1 + F.bladeOut) + 4);
  const sp = sprite(`rim:${half}:${u}:${blades ? 1 : 0}:${nEyes}`, side, (g, c) => paintRim(g, c, u, half, nEyes, blades));
  if (sp) stamp(ctx, sp, 0, 0, r / u); else paintRim(ctx, 0, r, half, nEyes, blades); // (headless: painted in place; `c` 0 is the centre)
  for (let i = 0; i < (Number(e.hoopSpokesOut) || 0); i++) { const a = (i * 2 / F.spokes) * TAU + Math.PI / 4; ctx.strokeStyle = A.socket; ctx.lineWidth = Math.max(1.2, r * .08); ctx.beginPath(); ctx.moveTo(Math.cos(a) * r * F.central * 1.1, Math.sin(a) * r * F.central * 1.1); ctx.lineTo(Math.cos(a) * r * .8, Math.sin(a) * r * .8); ctx.stroke(); }
  ctx.restore();
  // the central eye: stable (never turns with the rings); flat, it looks up from the ground
  if (half !== 2) { const er = r * F.central * (half ? .85 : 1), es = Math.max(6, Math.round(er)), side2 = Math.ceil(es * 3.6), ey = cy + (half === 1 ? -r * .1 : 0) * q.sy, sp2 = sprite(`eye:${es}`, side2, (g, c) => paintEye(g, c, es));
    const flare = e.hoopState === "flat" ? 1.2 : e.pack?.attack === "hoopLance" || e.pack?.attack === "hoopSear" || e.hoopState === "fire" ? 1.12 : 1;
    ctx.save(); ctx.translate(cx, ey); ctx.scale(flare, flare * Math.max(.45, q.sy)); if (sp2) stamp(ctx, sp2, 0, 0, er / es); else paintEye(ctx, 0, er); ctx.restore();
    if (!reduce && flare > 1) { ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = .25 + .1 * Math.sin(now / 70); ctx.fillStyle = A.fireMid; ctx.beginPath(); ctx.arc(cx, ey, er * 1.4, 0, TAU); ctx.fill(); ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = e.dead ? .6 : 1; } }
  if (e.hoopState === "stall") { ctx.fillStyle = A.spark + ".85)"; const ts = reduce ? 0 : now / 1000; for (let i = 0; i < 3; i++) { const a = ts * 3 + i * TAU / 3; ctx.beginPath(); ctx.arc(cx + Math.cos(a) * r * .5, cy - r * 1.05 + Math.sin(a) * r * .12, Math.max(1.5, r * .06), 0, TAU); ctx.fill(); } }
  if (e.hitFlash > 0 && !e.dead) { ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = Math.min(.35, e.hitFlash * 2); ctx.fillStyle = "#fff6ea"; ctx.beginPath(); ctx.ellipse(cx, cy, r * q.sx, r * q.sy, 0, 0, TAU); ctx.fill(); ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1; }
  drawBeam(ctx, e, s, now, cx, cy, gx, gy, reduce, low);
  ctx.restore();
  return true;
}
// its beam from the eye (the Eye Lance, the Searing Roll): the aiming line while it traces, then a fiery edge round a white-hot core;
// drawn at the eye's height across the ground (the Searing Roll's to `beamDraw` tiles: past the view)
function drawBeam(ctx, e, s, now, cx, cy, gx, gy, reduce, low) {
  const B = e.hoopFx?.beam; if (!B?.on || e.dead) return; const A = HOOP_ART, F = HOOP_FORM, len = Math.min(B.len, F.beamDraw) * s, ux = Math.cos(B.a), uy = Math.sin(B.a), x1 = cx + ux * len, y1 = cy + uy * len;
  ctx.lineCap = "round";
  if (B.aim) { ctx.strokeStyle = HOOP_DANGER.edge; ctx.lineWidth = Math.max(1, s * F.aimWidth * 2); ctx.globalAlpha = reduce ? .8 : .55 + .35 * Math.sin(now / 60); ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(x1, y1); ctx.stroke(); ctx.globalAlpha = 1; return; }
  const shimmer = reduce || low ? 1 : 1 + .12 * Math.sin(now / 35);
  if (!low) { ctx.strokeStyle = A.beam + ".35)"; ctx.lineWidth = s * F.beamWidth * 3 * shimmer; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(x1, y1); ctx.stroke(); }
  ctx.strokeStyle = A.beam + ".9)"; ctx.lineWidth = s * F.beamWidth * 1.6 * shimmer; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(x1, y1); ctx.stroke();
  ctx.strokeStyle = A.beamCore; ctx.lineWidth = Math.max(1.5, s * F.beamWidth * .5); ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(x1, y1); ctx.stroke();
}
// Its ground (drawn under the creatures, with the other beasts' ground passes): marks, fireballs, spokes in flight, bursts.
export function drawHoopGround(ctx, e, s, now, o = {}) {
  const Fx = e?.hoopFx; if (!Fx) return false;
  const quiet = !!o.quiet, low = !!o.low, D = HOOP_DANGER, A = HOOP_ART, t = quiet ? 0 : now / 1000, P = (x) => (x + .5) * s, Q = (y) => (y + .62) * s;
  ctx.save();
  for (const m of Fx.marks) { if (!m.on) continue;
    const strong = m.warn <= .25, pulse = quiet ? .8 : .65 + .35 * Math.sin(t * 14);
    ctx.fillStyle = strong ? D.fillStrong : D.fill; ctx.strokeStyle = D.edge; ctx.lineWidth = Math.max(1.5, s * .04); ctx.globalAlpha = pulse;
    if (m.kind === "lane" || m.kind === "scorch") { const x0 = P(m.x), y0 = Q(m.y), px = -m.ay * m.w * s, py = m.ax * m.w * s, x1 = x0 + m.ax * m.len * s, y1 = y0 + m.ay * m.len * s;
      if (m.kind === "scorch") { const k = Math.max(0, 1 - m.t / Math.max(.01, m.life)); ctx.globalAlpha = 1; ctx.fillStyle = A.scorch + (.55 * k).toFixed(3) + ")"; ctx.strokeStyle = A.beam + (.5 * k).toFixed(3) + ")"; }
      ctx.beginPath(); ctx.moveTo(x0 + px, y0 + py); ctx.lineTo(x1 + px, y1 + py); ctx.lineTo(x1 - px, y1 - py); ctx.lineTo(x0 - px, y0 - py); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    else if (m.kind === "ring") { ctx.beginPath(); ctx.ellipse(P(m.x), Q(m.y), m.r * s, m.r * s * .72, 0, 0, TAU); ctx.fill(); ctx.stroke(); }
    else if (m.kind === "flare") { ctx.globalAlpha = 1; ctx.strokeStyle = A.flare + (quiet ? .7 : .5 + .3 * Math.sin(t * 10)).toFixed(3) + ")"; ctx.fillStyle = A.flare + ".14)"; ctx.lineWidth = Math.max(2, s * .08); ctx.beginPath(); ctx.ellipse(P(m.x), Q(m.y), m.r * s, m.r * s * .72, 0, 0, TAU); ctx.fill(); ctx.stroke(); }
    else if (m.kind === "shadow") { const k = m.total > 0 ? 1 - m.warn / m.total : 1; ctx.globalAlpha = 1; ctx.fillStyle = `rgba(0,0,0,${(.12 + .25 * k).toFixed(3)})`; ctx.beginPath(); ctx.ellipse(P(m.x), Q(m.y), m.r * s, m.r * s * .72, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = pulse; ctx.fillStyle = strong ? D.fillStrong : D.fill; ctx.fill(); ctx.stroke(); }
  }
  ctx.globalAlpha = 1;
  for (const q of Fx.fire || []) { if (!q.on) continue; const x = P(q.x), y = Q(q.y) - s * .4, R = s * HOOP_FORM.ballR, sp = Math.hypot(q.vx, q.vy) || 1;
    ctx.fillStyle = "rgba(0,0,0,.18)"; ctx.beginPath(); ctx.ellipse(x, Q(q.y), R * .9, R * .35, 0, 0, TAU); ctx.fill();
    if (!low) for (let k = 1; k <= 2; k++) { ctx.fillStyle = A.ballEdge + (.45 / k).toFixed(2) + ")"; ctx.beginPath(); ctx.arc(x - q.vx / sp * R * 1.4 * k, y - q.vy / sp * R * 1.4 * k * .6, R * (1 - .25 * k), 0, TAU); ctx.fill(); }
    ctx.fillStyle = A.ball; ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.fill(); ctx.fillStyle = A.ballCore; ctx.beginPath(); ctx.arc(x, y, R * .5, 0, TAU); ctx.fill(); }
  for (const q of Fx.spokes) { if (!q.on) continue; const x = P(q.x), y = Q(q.y) - s * .4, a = quiet ? 0 : t * 18, L = s * .4;
    ctx.strokeStyle = A.bone; ctx.lineCap = "round"; ctx.lineWidth = Math.max(1.5, s * .07); ctx.beginPath(); ctx.moveTo(x - Math.cos(a) * L, y - Math.sin(a) * L * .5); ctx.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L * .5); ctx.stroke();
    ctx.fillStyle = A.rim; ctx.beginPath(); ctx.arc(x + Math.cos(a) * L, y + Math.sin(a) * L * .5, Math.max(1.5, s * .05), 0, TAU); ctx.fill();
    ctx.fillStyle = "rgba(0,0,0,.2)"; ctx.beginPath(); ctx.ellipse(x, Q(q.y), s * .25, s * .08, 0, 0, TAU); ctx.fill(); }
  for (const b of Fx.bursts) { if (!b.on) continue; const k = Math.min(1, b.t / Math.max(.01, b.life)), x = P(b.x), y = Q(b.y);
    ctx.globalAlpha = 1 - k; ctx.strokeStyle = b.kind === 1 ? A.spark + ".9)" : b.kind === 2 ? A.rimLight : A.dust + ".8)"; ctx.lineWidth = Math.max(1, s * .05);
    ctx.beginPath(); ctx.ellipse(x, y, b.r * s * (quiet ? 1 : .5 + .6 * k), b.r * s * .6 * (quiet ? 1 : .5 + .6 * k), 0, 0, TAU); ctx.stroke(); }
  ctx.restore();
  return true;
}
