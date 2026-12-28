// The Hitchcrown in Standard View (Tim, 2026-12-27). Seen from above and a little in front, as every creature here: a crown about a tile
// across of six curved bone tines on a thick band of old bone, a wet red eye set in a bone socket at its front, the crown's hollow dark
// and wet inside, and long red ribbons hanging from its band like reins, a wet sheen running down each. Riding, it sits on its host's head:
// the host glows red under it, a ring of black-red thorns (its crown spikes) breaks through the host's scalp round the band, and the reins
// hang to the host's flanks. Alone it stands on six small jointed legs, its ribbons trailing. In a leap it is lifted on its arc over its
// shadow; whipping its Rein Lash the ribbons crack out ahead of it.
// Cheap: the crown (band, tines, hollow, eye and its socket), the thorn ring and the host's glow are painted once each into small canvases
// per size and tier (the haunts' way, monster-render.ts cachedHaunt; bounded) and stamped; the reins and legs are a few strokes a frame,
// placed by arithmetic (nothing allocated). Reduced motion: the reins hang still and nothing pulses. The low tier: no sheen, fewer ridges.
// Fidelity pass (Tim, 2026-12-27: "let's do some visual work on it to make it look better and have better fidelity"): a larger crown
// (a tile and a quarter across), its ribbons drawn as tapered wet strips that ripple (a travelling wave, a gloss band running down each
// and a drop of blood sliding off its end), four of them riding (two long reins and two short streamers behind); cracks, grooves and
// collars on the old bone; a bigger eye under a bone brow whose slit turns to look where the crown faces, with a pulsing rim of red light.
// Its ground: the marked lanes and cone, the landing ring (DANGER pink while marked), darts in flight and bursts.
// Reads only the pose contract (hitchcrown.ts); pure drawing.
import { HITCH, HITCH_KIND, hitchFace } from "./hitchcrown.js?v=r1499-d54e2fb68a5d";

const TAU = Math.PI * 2;
export const HITCH_ART = Object.freeze({ bone: "#efe4c8", boneMid: "#cbb98f", boneDark: "#8d7a55", boneShade: "#5e4c30", outline: "#2a160c", tip: "#7a1018",
  flesh: "#3c070d", fleshWet: "#7a1420", ribbon: "#9a1622", ribbonDark: "#5a0a12", sheen: "rgba(255,150,150,", eyeHot: "#ffe2c8", eyeMid: "#ff3b2e", eyeEdge: "#a00c16", eyeDeep: "#2a0206",
  slit: "#120204", gold: "#d9a441", thorn: "#2a0a0e", thornHi: "#a3242e", glow: "rgba(255,40,40,", shadow: "rgba(0,0,0,.28)", dust: "rgba(190,170,140,", spray: "rgba(220,30,40,", blaze: "#ff6a5a",
  dart: "#efe4c8", leg: "#5a0a12", legJoint: "#cbb98f" });
export const HITCH_DANGER = Object.freeze({ fill: "rgba(255,80,190,.18)", fillStrong: "rgba(255,80,190,.32)", edge: "rgba(255,130,210,.72)" });
// The art's sizes in tiles: the crown's width, its band's height, the tines (front and back), the eye, the thorns, the reins and legs; the
// host's glow (× its scale) and its pulse; the crown's lift over its seat (tiles); the sprite cache's bound.
export const HITCH_FORM = Object.freeze({ width: 1.3, band: .17, bandRy: .2, tine: .58, tineBack: .42, tineBase: .11, eye: .17, thorns: 8, thorn: .22, reins: 2, rein: .13, reinSway: .06,
  legs: 6, leg: .26, glow: 1.25, glowAlpha: .6, glowPulse: .15, sit: .06, sprites: 24, dart: .42, scaleMin: 1, scaleMax: 1.45,
  // a ribbon: `seg` pieces, a ripple of `wave` tiles travelling down it at `waveRate` radians a second (`waveK` radians a piece), tapering to
  // `taper` of its width; its gloss band runs down it every `glossPeriod` s; a drop slides off its end every `dripPeriod` s
  ribbon: Object.freeze({ seg: 7, segLow: 4, wave: .075, waveRate: 4.2, waveK: .95, taper: .5, glossPeriod: 1.6, dripPeriod: 2.3, streamer: .6 }),
  // the eye: its slit looks `look` of its radius toward where the crown faces; its rim light pulses
  look: .18, eyePulse: .35 });
const sprites = new Map();
export const hitchSpriteCount = () => sprites.size;
const canMake = () => typeof document !== "undefined" && typeof document.createElement === "function";
function sprite(key, w, h, paint) {
  if (!canMake()) return null; let c = sprites.get(key);
  if (!c) { c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); if (!g) return null; paint(g, w / 2, h / 2); sprites.set(key, c); if (sprites.size > HITCH_FORM.sprites) sprites.delete(sprites.keys().next().value); }
  return c;
}
const BACK_TINES = Object.freeze([Math.PI * 4 / 3, Math.PI * 5 / 3]); // the back tines' places round the band (the front three at 30°, 90° and 150°)
const grad = (g, x0, y0, x1, y1, stops, fallback) => { if (typeof g.createLinearGradient !== "function") return fallback; const q = g.createLinearGradient(x0, y0, x1, y1); for (const [k, c] of stops) q.addColorStop(k, c); return q; };
const radial = (g, x, y, r0, r1, stops, fallback) => { if (typeof g.createRadialGradient !== "function") return fallback; const q = g.createRadialGradient(x, y, r0, x, y, r1); for (const [k, c] of stops) q.addColorStop(k, c); return q; };

// one curved tine from (bx, by) leaning out along `lean`, `h` tall, `w` across its base: bone with a darker inner edge, ridges and a red tip
function tine(g, bx, by, h, w, lean, low, back) {
  const A = HITCH_ART, tx = bx + lean * h * .45, ty = by - h, cx = bx + lean * h * .05, cy = by - h * .62;
  g.beginPath(); g.moveTo(bx - w, by); g.quadraticCurveTo(cx - w * .7, cy, tx, ty); g.quadraticCurveTo(cx + w * .9, cy + h * .08, bx + w, by); g.closePath();
  g.fillStyle = back ? grad(g, bx - w, by, bx + w, by, [[0, A.boneDark], [1, A.boneMid]], A.boneMid) : grad(g, bx - w, by, bx + w, by - h * .2, [[0, A.boneMid], [.45, A.bone], [1, A.boneDark]], A.bone); g.fill();
  g.lineWidth = Math.max(1, w * .28); g.strokeStyle = A.outline; g.stroke();
  // the blooded tip
  g.beginPath(); g.moveTo(tx, ty); g.quadraticCurveTo(cx - w * .2 + (tx - cx) * .55, cy + (ty - cy) * .55, bx + (tx - bx) * .72 - w * .25, by + (ty - by) * .72); g.lineTo(bx + (tx - bx) * .72 + w * .35, by + (ty - by) * .72); g.closePath(); g.fillStyle = A.tip; g.globalAlpha = back ? .55 : .8; g.fill(); g.globalAlpha = 1;
  if (!low) { g.beginPath(); g.ellipse(bx, by - w * .1, w * 1.05, w * .38, 0, 0, TAU); g.fillStyle = A.boneMid; g.fill(); g.lineWidth = Math.max(.6, w * .16); g.strokeStyle = A.boneShade; g.stroke(); // a collar where it grows from the band
    g.strokeStyle = "rgba(255,252,240,.6)"; g.lineWidth = Math.max(.6, w * .14); g.beginPath(); g.moveTo(bx - w * .35, by - h * .1); g.quadraticCurveTo(cx - w * .45, cy, tx - w * .05, ty + h * .12); g.stroke(); } // its lit edge
  if (!low) { g.strokeStyle = A.boneShade; g.lineWidth = Math.max(.6, w * .16); for (const k of [.3, .5, .66]) { const x = bx + (tx - bx) * k, y = by + (ty - by) * k, hw = w * (1 - k) * .8; g.beginPath(); g.moveTo(x - hw, y + hw * .3); g.quadraticCurveTo(x, y - hw * .25, x + hw, y + hw * .3); g.stroke(); } }
}
// The crown, painted once per size: the hollow, the back of the band and its two tines, then the front band, its three tines, the knuckles
// and the eye in its socket. `u` px a tile; (c, m) the band's centre.
function paintCrown(g, c, m, u, low) {
  if (!low && "shadowBlur" in g) { g.shadowColor = "rgba(24,2,6,.85)"; g.shadowBlur = Math.max(1, u * .035); } // a dark rim round the whole crown, painted once
  const A = HITCH_ART, F = HITCH_FORM, rx = F.width * .5 * u * .78, ry = F.bandRy * u, bh = F.band * u, line = Math.max(1, u * .02);
  const ang = (i) => Math.PI / 6 + i * Math.PI / 3; // six tines round the band: 0..2 the front (sin > 0), 3..5 the back
  // the hollow: dark wet flesh, a sheen
  g.beginPath(); g.ellipse(c, m - bh * .45, rx * .86, ry * .7, 0, 0, TAU); g.fillStyle = radial(g, c, m - bh * .45, 1, rx, [[0, A.fleshWet], [1, A.flesh]], A.flesh); g.fill();
  if (!low) { g.beginPath(); g.ellipse(c - rx * .25, m - bh * .6, rx * .25, ry * .16, -.2, 0, TAU); g.fillStyle = "rgba(255,170,170,.28)"; g.fill(); }
  // the back tines
  for (const a of BACK_TINES) { const bx = c + Math.cos(a) * rx * .9, by = m - bh * .5 + Math.sin(a) * ry * .9; tine(g, bx, by, F.tineBack * u, F.tineBase * u * .85, Math.cos(a) * .9, low, true); } // between the front three, so all five points show
  // the band: its back rim, then the front's thick bone, top-lit, with knuckles between the tines
  g.beginPath(); g.ellipse(c, m - bh * .5, rx, ry, 0, Math.PI, TAU); g.strokeStyle = A.boneDark; g.lineWidth = bh * .55; g.stroke();
  g.beginPath(); g.ellipse(c, m - bh, rx, ry, 0, 0, Math.PI); g.lineTo(c - rx, m); g.ellipse(c, m, rx, ry, 0, Math.PI, 0, true); g.closePath();
  g.fillStyle = grad(g, c, m - bh - ry, c, m + ry, [[0, A.bone], [.55, A.boneMid], [1, A.boneShade]], A.boneMid); g.fill(); g.lineWidth = line; g.strokeStyle = A.outline; g.stroke();
  g.beginPath(); g.ellipse(c, m - bh, rx, ry, 0, .15, Math.PI - .15); g.strokeStyle = "rgba(255,250,235,.55)"; g.lineWidth = Math.max(1, u * .015); g.stroke();
  if (!low) { // a gold filigree line along the band, and gold studs between the tines, each with its glint
    g.beginPath(); g.ellipse(c, m - bh * .5, rx * 1.0, ry, 0, .2, Math.PI - .2); g.strokeStyle = A.gold; g.lineWidth = Math.max(1, u * .012); g.stroke();
    for (let i = 0; i < 5; i++) { const a = .3 + i * (Math.PI - .6) / 4, x = c + Math.cos(a) * rx, y = m - bh * .5 + Math.sin(a) * ry; g.beginPath(); g.ellipse(x, y, u * .028, bh * .3, 0, 0, TAU); g.fillStyle = A.gold; g.fill(); g.lineWidth = Math.max(.6, u * .008); g.strokeStyle = A.outline; g.stroke();
      g.beginPath(); g.arc(x - u * .008, y - bh * .1, Math.max(.6, u * .008), 0, TAU); g.fillStyle = "rgba(255,248,210,.9)"; g.fill(); } }
  if (!low) { // old bone: grooves down the band's face and two cracks, a wet gloss in the hollow
    g.strokeStyle = "rgba(70,52,30,.55)"; g.lineWidth = Math.max(.6, u * .007);
    for (let i = 0; i < 9; i++) { const a = .25 + i * (Math.PI - .5) / 8, x = c + Math.cos(a) * rx, y0 = m - bh + Math.sin(a) * ry; g.beginPath(); g.moveTo(x, y0 + bh * .15); g.lineTo(x, y0 + bh * .85); g.stroke(); }
    g.strokeStyle = A.outline; g.lineWidth = Math.max(.7, u * .009); for (const [a, k] of [[1.05, 1], [2.25, -1]]) { const x = c + Math.cos(a) * rx, y = m - bh + Math.sin(a) * ry; g.beginPath(); g.moveTo(x, y + bh * .05); g.lineTo(x + k * u * .02, y + bh * .4); g.lineTo(x - k * u * .008, y + bh * .62); g.lineTo(x + k * u * .016, y + bh * .95); g.stroke(); }
    g.beginPath(); g.ellipse(c + rx * .2, m - bh * .5, rx * .4, ry * .14, .1, Math.PI * 1.1, Math.PI * 1.9); g.strokeStyle = "rgba(255,200,200,.45)"; g.lineWidth = Math.max(1, u * .012); g.stroke(); }
  // the front tines
  for (const i of [2, 0, 1]) { const a = ang(i), bx = c + Math.cos(a) * rx * .95, by = m - bh + Math.sin(a) * ry * .95; tine(g, bx, by, F.tine * u * (i === 1 ? 1.12 : 1), F.tineBase * u, Math.cos(a) * .8, low, false); }
  // the eye at its heart: a socket of bone with a gold rim, a wet red iris, a dark slit, a bright catchlight
  const ex = c, ey = m - bh * .5 + ry * .92, er = F.eye * u;
  if ("shadowBlur" in g) { g.shadowBlur = 0; g.shadowColor = "rgba(0,0,0,0)"; }
  if (!low) { g.beginPath(); g.ellipse(ex, ey, er * 2.4, er * 2.1, 0, 0, TAU); g.fillStyle = radial(g, ex, ey, er * .5, er * 2.4, [[0, "rgba(255,60,50,.55)"], [1, "rgba(255,40,40,0)"]], "rgba(255,60,50,.2)"); g.fill(); } // the eye's own glow on the bone
  g.beginPath(); g.ellipse(ex, ey, er * 1.45, er * 1.25, 0, 0, TAU); g.fillStyle = A.boneShade; g.fill(); g.lineWidth = Math.max(1, er * .22); g.strokeStyle = A.gold; g.stroke();
  g.beginPath(); g.ellipse(ex, ey, er, er * .9, 0, 0, TAU); g.fillStyle = radial(g, ex - er * .2, ey - er * .25, er * .1, er, [[0, A.eyeHot], [.35, A.eyeMid], [.8, A.eyeEdge], [1, A.eyeDeep]], A.eyeMid); g.fill();
  g.beginPath(); g.ellipse(ex, ey, er * .62, er * .56, 0, 0, TAU); g.strokeStyle = "rgba(255,190,120,.55)"; g.lineWidth = Math.max(.6, er * .1); g.stroke(); // the iris's bright ring
  // a heavy bone brow over it (the slit and catchlight are drawn each frame: the eye looks where it faces)
  g.beginPath(); g.moveTo(ex - er * 1.7, ey - er * .55); g.quadraticCurveTo(ex, ey - er * 1.95, ex + er * 1.7, ey - er * .55); g.quadraticCurveTo(ex, ey - er * 1.25, ex - er * 1.7, ey - er * .55); g.closePath();
  g.fillStyle = grad(g, ex, ey - er * 1.9, ex, ey - er * .6, [[0, A.bone], [1, A.boneDark]], A.boneMid); g.fill(); g.lineWidth = Math.max(.7, er * .12); g.strokeStyle = A.outline; g.stroke();
  g.beginPath(); g.ellipse(ex, ey, er * 1.05, er * .95, 0, Math.PI * 1.12, Math.PI * 1.88); g.strokeStyle = "rgba(30,4,8,.8)"; g.lineWidth = Math.max(1, er * .2); g.stroke(); // the brow's shadow on the eye
}
// the host's crown spikes: a ring of black-red thorns broken through its scalp round the band, painted once per size
function paintThorns(g, c, m, u) {
  const A = HITCH_ART, F = HITCH_FORM, rx = F.width * .5 * u * .95, ry = F.bandRy * u * 1.25;
  for (let i = 0; i < F.thorns; i++) { const a = (i + .5) / F.thorns * TAU, bx = c + Math.cos(a) * rx, by = m + Math.sin(a) * ry, h = F.thorn * u * (Math.sin(a) > 0 ? 1 : .75), w = u * .035, lx = Math.cos(a) * h * .55;
    g.beginPath(); g.moveTo(bx - w, by); g.quadraticCurveTo(bx + lx * .4 - w * .4, by - h * .55, bx + lx, by - h); g.quadraticCurveTo(bx + lx * .4 + w * .6, by - h * .45, bx + w, by); g.closePath();
    g.fillStyle = A.thorn; g.fill(); g.strokeStyle = A.thornHi; g.lineWidth = Math.max(.7, u * .01); g.stroke(); }
}
function paintGlow(g, c, m, r) { g.beginPath(); g.ellipse(c, m, r, r * .8, 0, 0, TAU); g.fillStyle = radial(g, c, m, r * .15, r, [[0, HITCH_ART.glow + ".7)"], [.5, HITCH_ART.glow + ".35)"], [1, HITCH_ART.glow + "0)"]], HITCH_ART.glow + ".25)"); g.fill(); }
function stamp(ctx, sp, x, y, k) { ctx.drawImage(sp, x - sp.width * k / 2, y - sp.height * k / 2, sp.width * k, sp.height * k); }

// How it stands this frame (pure): `lift` its band's height over the ground (tiles), `k` its size, `squash` a windup's coil, `ride`.
export function hitchStance(e) {
  const ride = e.hitchState === "ride", F = HITCH_FORM, hs = Math.max(.6, Number(e.hitchHostScale) || 1), k = ride ? Math.max(F.scaleMin, Math.min(F.scaleMax, Math.pow(hs, .35))) : 1;
  const lift = (Number.isFinite(e.hitchSeat) ? e.hitchSeat : HITCH.body.ground) + Math.max(0, Number(e.hitchAir) || 0) + (ride ? F.sit : 0);
  return { ride, k, lift, squash: 1 - .18 * Math.max(0, Math.min(1, Number(e.hitchCrouch) || 0)), hs };
}
// a ribbon from (x0, y0) to (x1, y1) bowed by (bx, by): a tapered strip in `n` pieces, rippling (a wave travelling down it from the band,
// `ph` its phase), its dark edge, its red body, a wet gloss band running down it and a drop sliding off its end (not low)
const RB = HITCH_FORM.ribbon;
function ribbonAt(i, n, x0, y0, x1, y1, bx, by, amp, ph, out) {
  const k = i / n, q = 1 - k, x = q * q * x0 + 2 * q * k * ((x0 + x1) / 2 + bx) + k * k * x1, y = q * q * y0 + 2 * q * k * ((y0 + y1) / 2 + by) + k * k * y1;
  const tx = 2 * q * ((x0 + x1) / 2 + bx - x0) + 2 * k * (x1 - (x0 + x1) / 2 - bx), ty = 2 * q * ((y0 + y1) / 2 + by - y0) + 2 * k * (y1 - (y0 + y1) / 2 - by), m = Math.hypot(tx, ty) || 1, wv = amp * k * Math.sin(ph - i * RB.waveK);
  out.x = x - ty / m * wv; out.y = y + tx / m * wv; out.nx = -ty / m; out.ny = tx / m; return out;
}
const RP = { x: 0, y: 0, nx: 0, ny: 0 }; // the one scratch point a ribbon is drawn through (no allocation a frame)
function ribbon(ctx, x0, y0, x1, y1, bx, by, w, low, amp = 0, ph = 0, t = 0) {
  const A = HITCH_ART, n = low ? RB.segLow : RB.seg, half = (i) => w * .5 * (1 - (1 - RB.taper) * i / n);
  ctx.beginPath(); for (let i = 0; i <= n; i++) { ribbonAt(i, n, x0, y0, x1, y1, bx, by, amp, ph, RP); const hw = half(i) * 1.3; if (i) ctx.lineTo(RP.x + RP.nx * hw, RP.y + RP.ny * hw); else ctx.moveTo(RP.x + RP.nx * hw, RP.y + RP.ny * hw); }
  for (let i = n; i >= 0; i--) { ribbonAt(i, n, x0, y0, x1, y1, bx, by, amp, ph, RP); const hw = half(i) * 1.3; ctx.lineTo(RP.x - RP.nx * hw, RP.y - RP.ny * hw); }
  ctx.closePath(); ctx.fillStyle = A.ribbonDark; ctx.fill();
  ctx.beginPath(); for (let i = 0; i <= n; i++) { ribbonAt(i, n, x0, y0, x1, y1, bx, by, amp, ph, RP); const hw = half(i) * .85; if (i) ctx.lineTo(RP.x + RP.nx * hw, RP.y + RP.ny * hw); else ctx.moveTo(RP.x + RP.nx * hw, RP.y + RP.ny * hw); }
  for (let i = n; i >= 0; i--) { ribbonAt(i, n, x0, y0, x1, y1, bx, by, amp, ph, RP); const hw = half(i) * .85; ctx.lineTo(RP.x - RP.nx * hw * .6, RP.y - RP.ny * hw * .6); }
  ctx.closePath(); ctx.fillStyle = A.ribbon; ctx.fill();
  if (!low) { // the wet sheen down its lit edge, brightest where the gloss band is running
    const g0 = (t / RB.glossPeriod + ph * .05) % 1; ctx.lineCap = "round";
    for (let i = 0; i < n; i++) { const k = (i + .5) / n, d = Math.abs(k - g0), a = .22 + .6 * Math.max(0, 1 - d * 4);
      ribbonAt(i, n, x0, y0, x1, y1, bx, by, amp, ph, RP); const ax = RP.x + RP.nx * half(i) * .4, ay = RP.y + RP.ny * half(i) * .4; ribbonAt(i + 1, n, x0, y0, x1, y1, bx, by, amp, ph, RP);
      ctx.strokeStyle = A.sheen + a.toFixed(2) + ")"; ctx.lineWidth = Math.max(1, w * .22); ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(RP.x + RP.nx * half(i + 1) * .4, RP.y + RP.ny * half(i + 1) * .4); ctx.stroke(); } }
  // its swallowtail end: two short points past where it ends
  ribbonAt(n - 1, n, x0, y0, x1, y1, bx, by, amp, ph, RP); const px = RP.x, py = RP.y; ribbonAt(n, n, x0, y0, x1, y1, bx, by, amp, ph, RP);
  const dx = RP.x - px, dy = RP.y - py, m = Math.hypot(dx, dy) || 1, ux = dx / m, uy = dy / m, ex = RP.x, ey = RP.y, tw = w * RB.taper; ctx.strokeStyle = A.ribbon; ctx.lineWidth = Math.max(1, tw * .6); ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(ex + (ux - uy * .55) * tw * 2.2, ey + (uy + ux * .55) * tw * 2.2); ctx.moveTo(ex, ey); ctx.lineTo(ex + (ux + uy * .55) * tw * 2.2, ey + (uy - ux * .55) * tw * 2.2); ctx.stroke();
  if (!low && t > 0) { const k = (t / RB.dripPeriod + ph * .13) % 1; if (k < .5) { const dy2 = k * k * w * 14; ctx.fillStyle = A.ribbon; ctx.beginPath(); ctx.ellipse(ex, ey + w * .6 + dy2, Math.max(1, w * .22), Math.max(1.3, w * .32), 0, 0, TAU); ctx.fill(); ctx.fillStyle = A.sheen + ".8)"; ctx.beginPath(); ctx.arc(ex - w * .06, ey + w * .5 + dy2, Math.max(.6, w * .08), 0, TAU); ctx.fill(); } } // a drop of blood slides off its end
}
export function drawHitch(ctx, e, s, now, ox = 0, oy = 0, presentation = null) {
  if (e?.kind !== HITCH_KIND) return false;
  const reduce = !!(presentation?.reduceMotion || presentation?.safeMode), low = (presentation?.effectiveQuality || presentation?.quality) === "low", A = HITCH_ART, F = HITCH_FORM, q = hitchStance(e), t = reduce ? 0 : now / 1000;
  const h = hitchFace(e), u = s * q.k, gx = (e.x + ox + .5) * s, gy = (e.y + oy + .78) * s, cx = gx, cy = gy - q.lift * s, U = Math.max(8, Math.round(u));
  ctx.save(); if (e.dead) ctx.globalAlpha *= .6;
  // its host: the red glow over it (under the crown), then the thorn ring through its scalp
  if (q.ride && !e.dead) {
    const R = Math.max(6, Math.round(s * F.glow * .5 * q.hs)), sg = sprite(`glow:${R}`, R * 2 + 2, R * 2 + 2, (g, c, m) => paintGlow(g, c, m, R)), hy = gy - q.lift * s * .5;
    ctx.globalAlpha = F.glowAlpha + (reduce ? 0 : F.glowPulse * Math.sin(now / 260)); if (sg) stamp(ctx, sg, cx, hy, 1); else paintGlow(ctx, cx, hy, R); ctx.globalAlpha = e.dead ? .6 : 1;
    const st = sprite(`thorns:${U}`, Math.ceil(U * 1.7), Math.ceil(U * .8), (g, c, m) => paintThorns(g, c, m + U * .12, U)); ctx.save(); ctx.translate(cx, cy + u * .05); if (st) stamp(ctx, st, 0, 0, u / U); else paintThorns(ctx, 0, u * .12, u); ctx.restore();
  }
  // its shadow on the ground (alone or in the air)
  if (!q.ride) { const air = Math.max(0, Number(e.hitchAir) || 0), k = 1 / (1 + air * .6); ctx.fillStyle = A.shadow; ctx.beginPath(); ctx.ellipse(gx, gy, u * .36 * k, u * .12 * k, 0, 0, TAU); ctx.fill(); }
  // alone: six small jointed legs under the band, scuttling
  if (!q.ride && e.hitchState !== "leap" && !e.dead) { const walk = t * 14, ly = cy + u * .02; ctx.lineCap = "round";
    for (let i = 0; i < F.legs; i++) { const side = i < 3 ? -1 : 1, j = i % 3, ph = walk + i * 2.1, kx = side * u * (.22 + j * .06), lift = reduce ? 0 : Math.max(0, Math.sin(ph)) * u * .05;
      const x0 = cx + side * u * (.12 + j * .06), y0 = ly - u * .01 * j, x1 = cx + kx + side * u * .08, y1 = ly - u * .07 - lift, x2 = cx + kx + side * u * .14, y2 = gy - (lift * .4);
      ctx.strokeStyle = A.leg; ctx.lineWidth = Math.max(1.2, u * .035); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); if (!low) { ctx.fillStyle = A.legJoint; ctx.beginPath(); ctx.arc(x1, y1, Math.max(1, u * .02), 0, TAU); ctx.fill(); } } }
  // the reins behind the crown when it rides (hanging to the host's flanks) or trailing (alone, in a leap)
  const sway = reduce ? 0 : Math.sin(now / 330) * u * F.reinSway, lash = Math.max(-1, Math.min(1, Number(e.hitchLash) || 0)), rw = Math.max(1.5, u * F.rein);
  const amp = reduce ? 0 : u * RB.wave, wph = t * RB.waveRate;
  const back = (side) => { if (q.ride) { const fx = cx + side * u * .42 * Math.max(1, q.hs * .8); if (!low) ribbon(ctx, cx + side * u * .12, cy - u * .06, cx + side * u * .26 + sway * .5, cy + (gy - s * .2 * q.hs - cy) * RB.streamer, side * u * .05, u * .04, rw * .75, low, amp * .8, wph + 1.7 + side, t); // a short streamer behind
      ribbon(ctx, cx + side * u * .3, cy - u * .02, fx, gy - s * .2 * q.hs, side * u * .12 + sway, u * .08, rw, low, amp, wph + (side > 0 ? .6 : 0), t); }
    else { const tx = cx - h.x * u * .75 + side * u * .18, ty = cy - h.y * u * .3 + u * .25; ribbon(ctx, cx + side * u * .28, cy - u * .02, tx, ty, sway, u * .1, rw, low, amp * 1.3, wph * 1.4 + side, t); } };
  if (lash <= .05) { back(-1); back(1); }
  // the crown itself, squashed by a windup's coil
  ctx.save(); ctx.translate(cx, cy); ctx.scale(1 + (1 - q.squash) * .4, q.squash);
  const sp = sprite(`crown:${U}:${low ? 1 : 0}`, Math.ceil(U * 1.7), Math.ceil(U * 1.25), (g, c, m) => paintCrown(g, c, m + U * .28, U, low));
  if (sp) ctx.drawImage(sp, -sp.width * (u / U) / 2, -sp.height * (u / U) / 2 - u * .38, sp.width * (u / U), sp.height * (u / U)); else paintCrown(ctx, 0, -u * .1, u, low); // the band's centre a little over its seat
  ctx.restore();
  // the Rein Lash: the ribbons crack out ahead along its aim
  if (lash > .05 || lash < -.05) { const reach = HITCH.lash.reach * s * Math.max(.15, lash) * (lash < 0 ? .25 : 1), ax = h.x, ay = h.y * .7;
    for (const side of [-1, 1]) { const x1 = cx + ax * reach - ay * side * u * .3, y1 = cy + ay * reach + ax * side * u * .3 + u * .1; ribbon(ctx, cx + side * u * .25, cy, x1, y1, -ay * side * u * .35, ax * side * u * .2 - u * .1, rw * (lash > 0 ? 1.1 : 1), low, amp * .6, wph * 2 + side, t); }
    if (lash > .6 && !low) { ctx.globalAlpha = (lash - .6) * 1.5; ctx.strokeStyle = A.sheen + ".9)"; ctx.lineWidth = Math.max(1, u * .02); ctx.beginPath(); ctx.arc(cx + ax * reach, cy + ay * reach + u * .1, u * .18, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1; } }
  // the decree's blaze in its eye, and a hit's flash
  const ey = cy - u * .1 - u * HITCH_FORM.band * .5 + u * HITCH_FORM.bandRy * .92; // the eye's place on the band
  if (!e.dead) { const er = F.eye * u * q.squash, lx = h.x * er * F.look, ly = Math.max(-.3, h.y) * er * F.look * .6, sq = q.squash; // its slit looks where it faces; a pulsing rim of red light
    if (!low) { ctx.strokeStyle = A.glow + (.45 + (reduce ? 0 : F.eyePulse * Math.sin(now / 170))).toFixed(3) + ")"; ctx.lineWidth = Math.max(1, er * .25); ctx.beginPath(); ctx.ellipse(cx, ey, er * 1.12, er * 1.0, 0, 0, TAU); ctx.stroke(); }
    ctx.fillStyle = A.slit; ctx.beginPath(); ctx.ellipse(cx + lx, ey + ly, Math.max(.8, er * .17), er * .7 * sq, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,.9)"; ctx.beginPath(); ctx.arc(cx - er * .38, ey - er * .36, Math.max(.8, er * .19), 0, TAU); ctx.fill(); if (!low) { ctx.fillStyle = "rgba(255,255,255,.5)"; ctx.beginPath(); ctx.arc(cx + er * .34, ey + er * .3, Math.max(.5, er * .08), 0, TAU); ctx.fill(); } }
  if (!e.dead && (e.hitchDecree || e.hitchLone) && !low) { ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = .22 + (reduce ? 0 : .12 * Math.sin(now / 120)); ctx.fillStyle = A.blaze; ctx.beginPath(); ctx.arc(cx, ey, u * .16, 0, TAU); ctx.fill(); ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1; }
  if (e.hitFlash > 0 && !e.dead) { ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = Math.min(.4, e.hitFlash * 2); ctx.fillStyle = "#fff0ea"; ctx.beginPath(); ctx.ellipse(cx, cy - u * .12, u * .42, u * .3, 0, 0, TAU); ctx.fill(); ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1; }
  ctx.restore();
  return true;
}
// Its ground (drawn under the creatures, with the other beasts' ground passes): marks, the landing ring, darts in flight, bursts.
export function drawHitchGround(ctx, e, s, now, o = {}) {
  const Fx = e?.hitchFx; if (!Fx) return false;
  const quiet = !!o.quiet, low = !!o.low, D = HITCH_DANGER, A = HITCH_ART, t = quiet ? 0 : now / 1000, P = (x) => (x + .5) * s, Q = (y) => (y + .7) * s;
  ctx.save();
  for (const m of Fx.marks) { if (!m.on) continue;
    const strong = m.warn <= .2, pulse = quiet ? .8 : .65 + .35 * Math.sin(t * 14);
    ctx.fillStyle = strong ? D.fillStrong : D.fill; ctx.strokeStyle = D.edge; ctx.lineWidth = Math.max(1.5, s * .04); ctx.globalAlpha = pulse;
    if (m.kind === "lane") { const x0 = P(m.x), y0 = Q(m.y), px = -m.ay * m.w * s, py = m.ax * m.w * s, x1 = x0 + m.ax * m.len * s, y1 = y0 + m.ay * m.len * s;
      ctx.beginPath(); ctx.moveTo(x0 + px, y0 + py); ctx.lineTo(x1 + px, y1 + py); ctx.lineTo(x1 - px, y1 - py); ctx.lineTo(x0 - px, y0 - py); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    else if (m.kind === "cone") { const x0 = P(m.x), y0 = Q(m.y), a = Math.atan2(m.ay, m.ax), r = m.r * s;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.arc(x0, y0, r, a - m.half, a + m.half); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    else if (m.kind === "ring") { const k = m.total > 0 ? 1 - m.warn / m.total : 1, x = P(m.x), y = Q(m.y), r = m.r * s;
      ctx.beginPath(); ctx.ellipse(x, y, r, r * .72, 0, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.globalAlpha = 1; ctx.strokeStyle = HITCH_ART.glow + (.5 + .4 * k).toFixed(3) + ")"; ctx.lineWidth = Math.max(1.5, s * .05); ctx.beginPath(); ctx.ellipse(x, y, r * (1 - .55 * k), r * .72 * (1 - .55 * k), 0, 0, TAU); ctx.stroke(); }
  }
  ctx.globalAlpha = 1;
  for (const q of Fx.darts) { if (!q.on) continue; const x = P(q.x), y = Q(q.y) - s * .3, sp = Math.hypot(q.vx, q.vy) || 1, L = s * HITCH_FORM.dart * .5, ux = q.vx / sp, uy = q.vy / sp;
    ctx.fillStyle = "rgba(0,0,0,.18)"; ctx.beginPath(); ctx.ellipse(x, Q(q.y), s * .12, s * .05, 0, 0, TAU); ctx.fill();
    ctx.lineCap = "round"; ctx.strokeStyle = A.boneShade; ctx.lineWidth = Math.max(2.5, s * .1); ctx.beginPath(); ctx.moveTo(x - ux * L, y - uy * L); ctx.lineTo(x + ux * L, y + uy * L); ctx.stroke();
    ctx.strokeStyle = A.dart; ctx.lineWidth = Math.max(1.5, s * .065); ctx.stroke(); ctx.fillStyle = A.tip; ctx.beginPath(); ctx.arc(x + ux * L, y + uy * L, Math.max(1.5, s * .045), 0, TAU); ctx.fill();
    if (!low && !quiet) { ctx.strokeStyle = A.sheen + ".35)"; ctx.lineWidth = Math.max(1, s * .03); ctx.beginPath(); ctx.moveTo(x - ux * L * 2.2, y - uy * L * 2.2); ctx.lineTo(x - ux * L, y - uy * L); ctx.stroke(); } }
  for (const b of Fx.bursts) { if (!b.on) continue; const k = Math.min(1, b.t / Math.max(.01, b.life)), x = P(b.x), y = Q(b.y);
    ctx.globalAlpha = 1 - k; ctx.strokeStyle = b.kind === 1 ? A.spray + ".9)" : b.kind === 2 ? A.blaze : A.dust + ".8)"; ctx.lineWidth = Math.max(1, s * .05);
    ctx.beginPath(); ctx.ellipse(x, y, b.r * s * (quiet ? 1 : .5 + .6 * k), b.r * s * .6 * (quiet ? 1 : .5 + .6 * k), 0, 0, TAU); ctx.stroke(); }
  ctx.restore();
  return true;
}
