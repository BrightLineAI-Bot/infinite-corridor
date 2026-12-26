// The Hoopwarden in Standard View (Tim, 2026-12-26; design catalogue M3): seen from above and a little in front, as every creature here.
// A great wheel stood on its edge: a bronze rim with a bone inner band, eight bone spokes, rim blades that slide out, and one eye at its
// hub. The wheel's face is painted once into a small canvas per size, half and blade state (the haunts' way, monster-render.ts
// cachedHaunt), and each frame only that picture is stamped: turned by how far it has rolled (the spokes turn as it rolls) and squashed
// by its heading, so a wheel rolling across the view shows its face and one rolling toward it shows its edge; spinning like a coin the
// squash beats. Tipping over it sinks into a flat ellipse on the ground. Its eye, its shadow and its stall are drawn live (a few
// fills). Its ground: the marked lanes (the rebound's too), the Coin Spin's ring and the Wobble Fall's shadow (DANGER pink while marked),
// spokes in flight, dust and sparks.
// Reads only the pose contract (hoopwarden.ts); pure drawing. Reduced motion: no wobble sway, no dizzy wheel, steady marks.
import { HOOP, HOOP_KIND, hoopHeading } from "./hoopwarden.ts";

const TAU = Math.PI * 2;
export const HOOP_ART = Object.freeze({ rim: "#b98a3e", rimLight: "#e2b866", rimDark: "#6e4a22", bone: "#e9dcc0", boneDark: "#a8987a", blade: "#d8dde2", bladeEdge: "#ffffff", hub: "#5a3c1c",
  eye: "#ffcf5a", eyeHot: "#fff3c0", pupil: "#1a1208", outline: "#2a1a0c", shadow: "rgba(0,0,0,.26)", dust: "rgba(214,186,130,", spark: "rgba(255,214,120," });
export const HOOP_DANGER = Object.freeze({ fill: "rgba(255,80,190,.18)", fillStrong: "rgba(255,80,190,.32)", edge: "rgba(255,130,210,.72)" });
// The art's sizes, in the wheel's radius: the rim's band, the bone band inside it, the hub, the eye, the blades' reach out; the flat
// wheel's squash; the sprite cache's bound.
export const HOOP_FORM = Object.freeze({ rimBand: .14, bone: .07, hub: .2, eye: .12, blades: 4, bladeOut: .22, flat: .36, edge: .16, sprites: 24, wobble: .16 });
const sprites = new Map();
export const hoopSpriteCount = () => sprites.size;
const radiusOf = (e) => e?.hoopHalf ? HOOP.body.halfRadius : HOOP.body.radius;

// the wheel's face, centred on (cx, cy), radius r pixels; a half draws its own half (1 the upper, 2 the lower)
function paintFace(g, cx, cy, r, half, blades) {
  const A = HOOP_ART, F = HOOP_FORM, a0 = half === 1 ? Math.PI : half === 2 ? 0 : 0, a1 = half ? a0 + Math.PI : TAU, line = Math.max(1, r * .05);
  // blades: wedges out past the rim
  if (blades) for (let i = 0; i < F.blades; i++) { const a = (i / F.blades) * TAU + .4; if (half && !(a >= a0 && a <= a1) && !(a + TAU >= a0 && a + TAU <= a1)) continue;
    g.beginPath(); g.moveTo(cx + Math.cos(a - .18) * r, cy + Math.sin(a - .18) * r); g.lineTo(cx + Math.cos(a + .05) * r * (1 + F.bladeOut), cy + Math.sin(a + .05) * r * (1 + F.bladeOut)); g.lineTo(cx + Math.cos(a + .2) * r, cy + Math.sin(a + .2) * r); g.closePath();
    g.fillStyle = A.blade; g.fill(); g.strokeStyle = A.outline; g.lineWidth = line; g.stroke(); }
  // spokes
  g.strokeStyle = A.bone; g.lineCap = "round"; g.lineWidth = Math.max(1.2, r * .085);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + Math.PI / 8; if (half && !(Math.sin(a) * (half === 1 ? -1 : 1) > 0)) continue; g.beginPath(); g.moveTo(cx + Math.cos(a) * r * F.hub, cy + Math.sin(a) * r * F.hub); g.lineTo(cx + Math.cos(a) * r * (1 - F.rimBand), cy + Math.sin(a) * r * (1 - F.rimBand)); g.stroke(); }
  g.strokeStyle = A.boneDark; g.lineWidth = Math.max(.8, r * .03);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + Math.PI / 8; if (half && !(Math.sin(a) * (half === 1 ? -1 : 1) > 0)) continue; g.beginPath(); g.moveTo(cx + Math.cos(a) * r * .5, cy + Math.sin(a) * r * .5); g.lineTo(cx + Math.cos(a) * r * .56, cy + Math.sin(a) * r * .56); g.stroke(); }
  // the rim: bronze, its bone band inside, a light edge
  g.lineCap = "butt"; g.beginPath(); g.arc(cx, cy, r * (1 - F.rimBand / 2), a0, a1); g.strokeStyle = A.rim; g.lineWidth = r * F.rimBand; g.stroke();
  g.beginPath(); g.arc(cx, cy, r * (1 - F.rimBand - F.bone / 2), a0, a1); g.strokeStyle = A.bone; g.lineWidth = r * F.bone; g.stroke();
  g.beginPath(); g.arc(cx, cy, r, a0, a1); g.strokeStyle = A.outline; g.lineWidth = line; g.stroke();
  g.beginPath(); g.arc(cx, cy, r * (1 - F.rimBand * .35), a0 + .3, a0 + 1.3); g.strokeStyle = A.rimLight; g.lineWidth = r * .03; g.stroke();
  if (half) { g.beginPath(); g.moveTo(cx - r, cy); g.lineTo(cx + r, cy); g.strokeStyle = A.rimDark; g.lineWidth = Math.max(1.5, r * .07); g.stroke(); } // the broken edge
  // the hub (the eye is drawn live over it)
  g.beginPath(); g.arc(cx, cy, r * F.hub, half === 1 ? Math.PI : 0, half === 1 ? TAU : half === 2 ? Math.PI : TAU); g.fillStyle = A.hub; g.fill(); g.strokeStyle = A.outline; g.lineWidth = line; g.stroke();
}
// the face sprite: painted once per size, half and blades (bounded: the oldest goes first)
function faceSprite(r, half, blades) {
  if (typeof document === "undefined" || typeof document.createElement !== "function") return null;
  const u = Math.max(6, Math.round(r)), key = `${half}:${u}:${blades ? 1 : 0}`; let c = sprites.get(key);
  if (!c) { const side = Math.ceil(u * 2 * (1 + HOOP_FORM.bladeOut) + 4); c = document.createElement("canvas"); c.width = c.height = side; const g = c.getContext("2d"); if (!g) return null; paintFace(g, side / 2, side / 2, u, half, blades);
    sprites.set(key, c); if (sprites.size > HOOP_FORM.sprites) sprites.delete(sprites.keys().next().value); }
  return c;
}
// How it stands this frame (pure): { sx, sy } the face's squash, `rot` its turn, `lift` the hub's height (tiles), `dx, dy` the flat wheel's
// shift (tiles), `sway` the wobble's lean
export function hoopStance(e, now = 0, reduce = false) {
  const h = hoopHeading(e), R = radiusOf(e), tip = Math.max(0, Math.min(1, Number(e.hoopTip) || 0)), F = HOOP_FORM, t = reduce ? 0 : now / 1000;
  let sx = Math.max(F.edge, Math.abs(h.x)); if (e.hoopState === "spin" || (e.hoopSpin && (Number(e.hoopBlades) || 0) > .05)) sx = Math.max(F.edge, Math.abs(Math.cos(Number(e.hoopSpin) || 0)));
  const at = e.hoopTipAt || h, flat = tip * tip * (3 - 2 * tip);
  sx = sx + (1 - sx) * flat; const sy = 1 - (1 - F.flat) * flat, lift = R * (1 - flat) + R * F.flat * .15 * flat;
  const sway = reduce ? 0 : Math.sin(t * 13) * F.wobble * (Number(e.hoopWobble) || 0) + (e.hoopState === "stall" ? Math.sin(t * 5) * .05 : 0);
  const rot = (Number(e.hoopRoll) || 0) / Math.max(.3, R) * (h.x < 0 ? -1 : 1) + (e.hoopHalf === 2 ? Math.PI : 0) * 0;
  return { sx, sy, rot, lift, dx: at.x * R * .55 * flat, dy: at.y * R * .55 * flat, sway, flat, R };
}
export function drawHoop(ctx, e, s, now, ox = 0, oy = 0, presentation = null) {
  if (e?.kind !== HOOP_KIND) return false;
  const reduce = !!(presentation?.reduceMotion || presentation?.safeMode), A = HOOP_ART, F = HOOP_FORM, q = hoopStance(e, now, reduce), t = reduce ? 0 : now / 1000;
  const half = e.hoopHalf === 1 || e.hoopHalf === 2 ? e.hoopHalf : 0, r = q.R * s, gx = (e.x + ox + .5 + q.dx) * s, gy = (e.y + oy + .62 + q.dy * .6) * s, cx = gx, cy = gy - q.lift * s;
  ctx.save(); if (e.dead) ctx.globalAlpha *= .6;
  // its shadow: under the hub, flattening as it falls
  ctx.fillStyle = A.shadow; ctx.beginPath(); ctx.ellipse(gx, gy, r * Math.max(.35, q.sx), r * (.22 + .2 * q.flat), 0, 0, TAU); ctx.fill();
  ctx.save(); ctx.translate(cx, cy); if (q.sway) ctx.rotate(q.sway); ctx.scale(q.sx, q.sy); ctx.rotate(q.rot);
  const blades = (Number(e.hoopBlades) || 0) > .4, sp = faceSprite(r, half, blades);
  if (sp) { const k = r / Math.max(6, Math.round(r)); ctx.drawImage(sp, -sp.width * k / 2, -sp.height * k / 2, sp.width * k, sp.height * k); } else paintFace(ctx, 0, 0, r, half, blades);
  // spokes away (Spoke Shot): their sockets show dark
  for (let i = 0; i < (Number(e.hoopSpokesOut) || 0); i++) { const a = (i * 4 / 8) * TAU + Math.PI / 8; ctx.strokeStyle = A.hub; ctx.lineWidth = Math.max(1.2, r * .09); ctx.beginPath(); ctx.moveTo(Math.cos(a) * r * F.hub, Math.sin(a) * r * F.hub); ctx.lineTo(Math.cos(a) * r * .84, Math.sin(a) * r * .84); ctx.stroke(); }
  ctx.restore();
  // the hub's eye: it looks along its heading; open wide and glowing flat (its window), narrowed spinning
  const h = hoopHeading(e), er = r * F.eye * (e.hoopState === "flat" ? 1.35 : 1), ey = cy - (half === 2 ? -r * .12 : half === 1 ? r * .12 : 0) * q.sy, ex = cx;
  ctx.beginPath(); ctx.ellipse(ex, ey, er * Math.max(.45, q.sx), er * (e.hoopState === "spin" ? .45 : 1) * Math.max(.5, q.sy), 0, 0, TAU); ctx.fillStyle = e.hoopState === "flat" ? A.eyeHot : A.eye; ctx.fill(); ctx.strokeStyle = A.outline; ctx.lineWidth = Math.max(1, r * .03); ctx.stroke();
  ctx.beginPath(); ctx.arc(ex + h.x * er * .35 * q.sx, ey + h.y * er * .3 * q.sy, er * .42, 0, TAU); ctx.fillStyle = A.pupil; ctx.fill();
  // stalled: a ring of dust motes over it (still under reduced motion)
  if (e.hoopState === "stall") { ctx.fillStyle = A.spark + ".85)"; for (let i = 0; i < 3; i++) { const a = t * 3 + i * TAU / 3; ctx.beginPath(); ctx.arc(cx + Math.cos(a) * r * .5, cy - r * (q.sy * 1.05) + Math.sin(a) * r * .12, Math.max(1.5, r * .06), 0, TAU); ctx.fill(); } }
  if (e.hitFlash > 0 && !e.dead) { ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = Math.min(.35, e.hitFlash * 2); ctx.fillStyle = "#fff6ea"; ctx.beginPath(); ctx.ellipse(cx, cy, r * q.sx, r * q.sy, 0, 0, TAU); ctx.fill(); ctx.globalCompositeOperation = "source-over"; }
  ctx.restore();
  return true;
}
// Its ground (drawn under the creatures, with the other beasts' ground passes): marks, spokes in flight, bursts.
export function drawHoopGround(ctx, e, s, now, o = {}) {
  const Fx = e?.hoopFx; if (!Fx) return false;
  const quiet = !!o.quiet, D = HOOP_DANGER, A = HOOP_ART, t = quiet ? 0 : now / 1000, P = (x) => (x + .5) * s, Q = (y) => (y + .62) * s;
  ctx.save();
  for (const m of Fx.marks) { if (!m.on) continue;
    const strong = m.warn <= .25, pulse = quiet ? .8 : .65 + .35 * Math.sin(t * 14);
    ctx.fillStyle = strong ? D.fillStrong : D.fill; ctx.strokeStyle = D.edge; ctx.lineWidth = Math.max(1.5, s * .04); ctx.globalAlpha = pulse;
    if (m.kind === "lane") { const x0 = P(m.x), y0 = Q(m.y), px = -m.ay * m.w * s, py = m.ax * m.w * s, x1 = x0 + m.ax * m.len * s, y1 = y0 + m.ay * m.len * s;
      ctx.beginPath(); ctx.moveTo(x0 + px, y0 + py); ctx.lineTo(x1 + px, y1 + py); ctx.lineTo(x1 - px, y1 - py); ctx.lineTo(x0 - px, y0 - py); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    else if (m.kind === "ring") { ctx.beginPath(); ctx.ellipse(P(m.x), Q(m.y), m.r * s, m.r * s * .72, 0, 0, TAU); ctx.fill(); ctx.stroke(); }
    else if (m.kind === "shadow") { const k = m.total > 0 ? 1 - m.warn / m.total : 1; ctx.globalAlpha = 1; ctx.fillStyle = `rgba(0,0,0,${(.12 + .25 * k).toFixed(3)})`; ctx.beginPath(); ctx.ellipse(P(m.x), Q(m.y), m.r * s, m.r * s * .72, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = pulse; ctx.fillStyle = strong ? D.fillStrong : D.fill; ctx.fill(); ctx.stroke(); }
  }
  ctx.globalAlpha = 1;
  for (const q of Fx.spokes) { if (!q.on) continue; const x = P(q.x), y = Q(q.y) - s * .5, a = quiet ? 0 : t * 18, L = s * .55;
    ctx.strokeStyle = A.bone; ctx.lineCap = "round"; ctx.lineWidth = Math.max(1.5, s * .08); ctx.beginPath(); ctx.moveTo(x - Math.cos(a) * L, y - Math.sin(a) * L * .5); ctx.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L * .5); ctx.stroke();
    ctx.fillStyle = A.rim; ctx.beginPath(); ctx.arc(x + Math.cos(a) * L, y + Math.sin(a) * L * .5, Math.max(1.5, s * .06), 0, TAU); ctx.fill();
    ctx.fillStyle = "rgba(0,0,0,.2)"; ctx.beginPath(); ctx.ellipse(x, Q(q.y), s * .3, s * .1, 0, 0, TAU); ctx.fill(); }
  for (const b of Fx.bursts) { if (!b.on) continue; const k = Math.min(1, b.t / Math.max(.01, b.life)), x = P(b.x), y = Q(b.y);
    ctx.globalAlpha = 1 - k; ctx.strokeStyle = b.kind === 1 ? A.spark + ".9)" : b.kind === 2 ? A.rimLight : A.dust + ".8)"; ctx.lineWidth = Math.max(1, s * .05);
    ctx.beginPath(); ctx.ellipse(x, y, b.r * s * (quiet ? 1 : .5 + .6 * k), b.r * s * .6 * (quiet ? 1 : .5 + .6 * k), 0, 0, TAU); ctx.stroke(); }
  ctx.restore();
  return true;
}
