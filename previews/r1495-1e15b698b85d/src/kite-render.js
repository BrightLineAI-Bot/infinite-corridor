// The Kitefather in Standard View (Tim, 2026-12-28; design catalogue M4). Seen from above and a little in front, as every creature here:
// a squat anchor of banded grey stone on four short jointed legs (the spider half), a mooring ring on its breast, an iron lantern cage
// in its crown with a warm lamp behind the glass (the lighthouse half), and four silk kites flown on glowing tethers from the lamp.
// Each kite is a diamond of silk in its own colour on a dark cross-spine, its edges pale steel (razors), a ribboned tail behind it;
// a tether is a curve from the lamp through a sagging middle to the kite (kitefather.ts kiteTetherPoints). A feral kite has no tether,
// its silk shot with red, and tumbles; one blown away fades as it drifts off. Grounded, the anchor slumps on its side, its lamp dark.
// Cheap: the anchor and each kite are painted once per size, colour and state into small canvases (the haunts' way, monster-render.ts
// cachedHaunt; bounded by KITE_FORM.sprites) and stamped; the legs, tethers, tails and the lamp's glow are a few strokes a frame, placed
// by arithmetic, no gradient, nothing allocated. Reduced motion: the kites hold their lean, nothing shimmers. The low tier: no tails.
// Its ground: the marked lane, the closing Tangle ring, the Line Sweep's arc, the reeled tether's glow (DANGER pink while marked), the
// kites' shadows, cut-silk shreds and the flash; the Lamp Flash's dazzle over the whole view (drawKiteGlare), and the Tether Echo's
// lines (drawTetherLines). Reads only the pose contract (kitefather.ts); pure drawing.
import { KITE, KITE_KIND, kiteHeading, kiteTetherPoints, kiteGlareNow } from "./kitefather.js?v=r1495-1e15b698b85d";

const TAU = Math.PI * 2;
export const KITE_ART = Object.freeze({ stone: "#8d8c86", stoneLight: "#b9b8b0", stoneDark: "#55565a", band: "#6c6d70", iron: "#2a2c30", ironLight: "#5a5e66", outline: "#17181b",
  glass: "#ffe7a0", glassDark: "#8a6a2a", lamp: "rgba(255,226,140,", ring: "#3a3d44", shadow: "rgba(0,0,0,.26)",
  silk: Object.freeze(["#2fa8a0", "#e8a23a", "#c8423e", "#6a5ab0"]), silkLight: Object.freeze(["#8fe0d6", "#ffd98a", "#ff8f80", "#b4a6ff"]), spine: "#2b2118", edge: "#e6eef4", feral: "#ff4a3a",
  tether: "rgba(255,224,150,", tetherCore: "#fff3c8", dust: "rgba(200,196,182,", shred: "rgba(240,236,220," });
export const KITE_DANGER = Object.freeze({ fill: "rgba(255,80,190,.18)", fillStrong: "rgba(255,80,190,.32)", edge: "rgba(255,130,210,.72)" });
// The art's sizes in tiles: the anchor's base and tower widths and heights, the lamp's height (screen tiles: KITE.body.lamp x `zk`), the
// kite's half height and width, the tail's bows; `zk` how much of a tile of height shows as screen height; the sprite cache's bound
export const KITE_FORM = Object.freeze({ zk: .82, base: 2.15, tower: 1.6, top: 1.15, baseH: .4, towerH: .74, cage: .5, cap: .18, legs: .78, leg: .14,
  kiteH: .62, kiteW: .44, tail: 3, tailLen: .3, sprites: 40, tetherW: .06 });
const sprites = new Map();
export const kiteSpriteCount = () => sprites.size;
const canMake = () => typeof document !== "undefined" && typeof document.createElement === "function";
function sprite(key, w, h, paint) {
  if (!canMake()) return null; let c = sprites.get(key);
  if (!c) { c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); if (!g) return null; paint(g); sprites.set(key, c); if (sprites.size > KITE_FORM.sprites) sprites.delete(sprites.keys().next().value); }
  return c;
}
// The anchor's body (feet at (cx, by), `u` pixels a tile): an octagonal base, a banded tower narrowing up, a mooring ring on its breast,
// the lantern cage (its glass lit `lit` 0..1) and a cap with a small finial. Painted once per size and lit state.
function paintAnchor(g, cx, by, u, lit) {
  const A = KITE_ART, F = KITE_FORM, line = Math.max(1, u * .045), z = F.zk;
  const b0 = by, b1 = by - F.baseH * u, t1 = b1 - F.towerH * u, c1 = t1 - F.cage * u, k1 = c1 - F.cap * u, bw = F.base * u / 2, tw = F.tower * u / 2, tt = F.top * u / 2;
  void z; g.lineJoin = "round";
  // the base: a squat octagon seen from the front (its top face a lighter band)
  g.beginPath(); g.moveTo(cx - bw * .7, b0); g.lineTo(cx + bw * .7, b0); g.lineTo(cx + bw, b0 - (b0 - b1) * .45); g.lineTo(cx + bw * .92, b1); g.lineTo(cx - bw * .92, b1); g.lineTo(cx - bw, b0 - (b0 - b1) * .45); g.closePath();
  g.fillStyle = A.stoneDark; g.fill(); g.strokeStyle = A.outline; g.lineWidth = line; g.stroke();
  g.beginPath(); g.ellipse(cx, b1, bw * .92, u * .12, 0, 0, TAU); g.fillStyle = A.stone; g.fill(); g.stroke();
  // the tower: narrowing up, its courses of stone
  g.beginPath(); g.moveTo(cx - tw, b1); g.lineTo(cx + tw, b1); g.lineTo(cx + tt, t1); g.lineTo(cx - tt, t1); g.closePath(); g.fillStyle = A.stone; g.fill(); g.stroke();
  g.strokeStyle = A.band; g.lineWidth = Math.max(1, u * .03);
  for (let i = 1; i < 4; i++) { const y = b1 - (b1 - t1) * i / 4, w2 = tw + (tt - tw) * i / 4; g.beginPath(); g.moveTo(cx - w2, y); g.lineTo(cx + w2, y); g.stroke(); for (let j = -1; j <= 1; j++) { const x = cx + j * w2 * .5 + (i % 2 ? w2 * .25 : 0); g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + (b1 - t1) / 4); g.stroke(); } }
  g.fillStyle = A.stoneLight; g.globalAlpha = .35; g.beginPath(); g.moveTo(cx - tw * .85, b1); g.lineTo(cx - tw * .45, b1); g.lineTo(cx - tt * .45, t1); g.lineTo(cx - tt * .85, t1); g.closePath(); g.fill(); g.globalAlpha = 1;
  // the mooring ring on its breast
  g.beginPath(); g.ellipse(cx, b1 - (b1 - t1) * .42, u * .17, u * .2, 0, 0, TAU); g.strokeStyle = A.ring; g.lineWidth = Math.max(1.5, u * .065); g.stroke(); g.strokeStyle = A.ironLight; g.lineWidth = Math.max(1, u * .02); g.stroke();
  g.fillStyle = A.iron; g.fillRect(cx - u * .07, b1 - (b1 - t1) * .65, u * .14, u * .08);
  // the gallery round the lantern
  g.beginPath(); g.ellipse(cx, t1, tt * 1.25, u * .09, 0, 0, TAU); g.fillStyle = A.iron; g.fill(); g.strokeStyle = A.outline; g.lineWidth = line; g.stroke();
  // the lantern: glass behind an iron cage
  const cw = tt * .78; g.fillStyle = lit ? A.glass : A.glassDark; g.fillRect(cx - cw, c1, cw * 2, t1 - c1);
  g.strokeStyle = A.iron; g.lineWidth = Math.max(1, u * .045); for (let i = 0; i <= 4; i++) { const x = cx - cw + cw * 2 * i / 4; g.beginPath(); g.moveTo(x, c1); g.lineTo(x, t1); g.stroke(); }
  g.beginPath(); g.moveTo(cx - cw, (c1 + t1) / 2); g.lineTo(cx + cw, (c1 + t1) / 2); g.lineWidth = Math.max(1, u * .025); g.stroke();
  g.strokeStyle = A.outline; g.lineWidth = line; g.strokeRect(cx - cw, c1, cw * 2, t1 - c1);
  // the cap and its finial (a little anchor fluke)
  g.beginPath(); g.moveTo(cx - cw * 1.25, c1); g.lineTo(cx + cw * 1.25, c1); g.lineTo(cx, k1); g.closePath(); g.fillStyle = A.iron; g.fill(); g.stroke();
  g.beginPath(); g.moveTo(cx, k1); g.lineTo(cx, k1 - u * .14); g.moveTo(cx - u * .09, k1 - u * .05); g.quadraticCurveTo(cx, k1 + u * .02, cx + u * .09, k1 - u * .05); g.strokeStyle = A.ironLight; g.lineWidth = Math.max(1, u * .035); g.stroke();
}
// One kite (its centre at (cx, cy), `u` pixels a tile): a diamond of silk in colour `ci` (feral: shot with red), a lighter upper panel,
// a dark cross-spine and pale steel edges.
function paintKite(g, cx, cy, u, ci, feral) {
  const A = KITE_ART, F = KITE_FORM, h = F.kiteH * u, w = F.kiteW * u, top = cy - h, bot = cy + h * .8, line = Math.max(1, u * .03);
  g.lineJoin = "round"; g.beginPath(); g.moveTo(cx, top); g.lineTo(cx + w, cy - h * .2); g.lineTo(cx, bot); g.lineTo(cx - w, cy - h * .2); g.closePath(); g.fillStyle = A.silk[ci]; g.fill();
  g.beginPath(); g.moveTo(cx, top); g.lineTo(cx + w, cy - h * .2); g.lineTo(cx, cy - h * .2); g.lineTo(cx - w, cy - h * .2); g.closePath(); g.fillStyle = A.silkLight[ci]; g.globalAlpha = .55; g.fill(); g.globalAlpha = 1;
  if (feral) { g.beginPath(); g.moveTo(cx, cy - h * .2); g.lineTo(cx + w * .6, cy + h * .1); g.lineTo(cx, bot); g.lineTo(cx - w * .3, cy + h * .25); g.closePath(); g.fillStyle = A.feral; g.globalAlpha = .55; g.fill(); g.globalAlpha = 1; }
  g.strokeStyle = A.spine; g.lineWidth = Math.max(1, u * .035); g.beginPath(); g.moveTo(cx, top); g.lineTo(cx, bot); g.moveTo(cx - w, cy - h * .2); g.lineTo(cx + w, cy - h * .2); g.stroke();
  g.beginPath(); g.moveTo(cx, top); g.lineTo(cx + w, cy - h * .2); g.lineTo(cx, bot); g.lineTo(cx - w, cy - h * .2); g.closePath(); g.strokeStyle = feral ? A.feral : A.edge; g.lineWidth = Math.max(1.2, u * .05); g.stroke(); g.strokeStyle = A.outline; g.lineWidth = line * .6; g.stroke();
}
function stamp(ctx, sp, x, y, k) { ctx.drawImage(sp, x - sp.width * k / 2, y - sp.height * k / 2, sp.width * k, sp.height * k); }
const TP = new Float64Array(9); // the one scratch tether (no allocation a frame)
// where a kite is on the screen (and its tail's way back)
const kx = (k, s, ox) => (k.x + ox + .5) * s, ky = (k, s, oy) => (k.y + oy + .62) * s - k.z * s * KITE_FORM.zk;

// How it stands this frame (pure): `slump` 0 standing .. 1 grounded on its side; `lamp` its lamp's glow (0 dark .. 1 the flash); `gait` the legs' phase
export function kiteStance(e, now = 0, reduce = false) {
  const g = Math.max(0, Number(e.kiteGrounded) || 0), slump = g > 0 ? Math.min(1, (KITE.grounded.seconds - g) / .3, g / .5) : 0;
  const lamp = g > 0 || e.dead ? 0 : Math.max(.35, Math.min(1, Number(e.kiteLamp) || 0) * 1 + .35 + (reduce ? 0 : .05 * Math.sin(now / 240)));
  return { slump, lamp: Math.min(1, lamp), gait: (Number(e.kiteStep) || 0) * 4.2 };
}
export function drawKite(ctx, e, s, now, ox = 0, oy = 0, presentation = null) {
  if (e?.kind !== KITE_KIND) return false;
  const reduce = !!(presentation?.reduceMotion || presentation?.safeMode), low = (presentation?.effectiveQuality || presentation?.quality) === "low", A = KITE_ART, F = KITE_FORM, q = kiteStance(e, now, reduce), h = kiteHeading(e);
  const gx = (e.x + ox + .5) * s, gy = (e.y + oy + .62) * s, u = Math.max(6, Math.round(s)), k = s / u, tilt = q.slump * .32 * (h.x < 0 ? -1 : 1);
  ctx.save(); if (e.dead) ctx.globalAlpha *= .6;
  ctx.fillStyle = A.shadow; ctx.beginPath(); ctx.ellipse(gx, gy, s * 1.15, s * .38, 0, 0, TAU); ctx.fill();
  // four short legs, jointed, in pairs that step in turn (the gait), splayed flat when grounded
  ctx.lineCap = "round"; for (let i = 0; i < 4; i++) { const sx = i % 2 ? 1 : -1, fy = i < 2 ? -1 : 1, ph = reduce ? 0 : Math.sin(q.gait + (i === 0 || i === 3 ? 0 : Math.PI)), lift = Math.max(0, ph) * s * .1 * (1 - q.slump);
    const hx = gx + sx * s * .55, hy = gy - s * .2 + fy * s * .08, kx2 = gx + sx * s * (F.legs + .1 + q.slump * .2), ky2 = hy - s * (.28 - q.slump * .2) - lift, fx = gx + sx * s * (F.legs + .32 + q.slump * .3) + ph * sx * s * .06, fyy = gy + fy * s * .16 - lift * .4;
    ctx.strokeStyle = A.outline; ctx.lineWidth = Math.max(2.5, s * F.leg * 1.35); ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(kx2, ky2); ctx.lineTo(fx, fyy); ctx.stroke();
    ctx.strokeStyle = i < 2 ? A.stoneDark : A.stone; ctx.lineWidth = Math.max(1.5, s * F.leg); ctx.stroke(); }
  // the anchor (a stamped sprite), slumped over on its side when grounded
  const lit = q.lamp > .1 ? 1 : 0, W = Math.ceil(u * 2.6), H = Math.ceil(u * 2.4), sp = sprite(`anchor:${u}:${lit}`, W, H, (g) => paintAnchor(g, W / 2, H - 2, u, lit));
  ctx.save(); ctx.translate(gx, gy); if (tilt) ctx.rotate(tilt); ctx.translate(0, q.slump * s * .15);
  if (sp) ctx.drawImage(sp, -W * k / 2, -(H - 2) * k, W * k, H * k); else paintAnchor(ctx, 0, 0, s, lit);
  if (e.hitFlash > 0 && !e.dead) { ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = Math.min(.35, e.hitFlash * 2); ctx.fillStyle = "#fff6ea"; ctx.fillRect(-s * .75, -s * 1.25, s * 1.5, s * 1.2); ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = e.dead ? .6 : 1; }
  ctx.restore();
  // the lamp's glow (a few soft rings, no gradient), brighter in a Reel In or a Lamp Flash
  const lx = gx, ly = gy - KITE.body.lamp * s * F.zk;
  if (q.lamp > .1 && !e.dead) { ctx.globalCompositeOperation = "lighter"; for (let i = 3; i >= 1; i--) { ctx.globalAlpha = (.09 + .12 * q.lamp) / i; ctx.fillStyle = A.lamp + "1)"; ctx.beginPath(); ctx.arc(lx, ly, s * (.18 + .22 * i * q.lamp), 0, TAU); ctx.fill(); } ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = e.dead ? .6 : 1; }
  drawKites(ctx, e, s, now, ox, oy, lx, ly, reduce, low);
  ctx.restore();
  return true;
}
// its kites and their tethers (pose contract e.kiteFx.kites)
function drawKites(ctx, e, s, now, ox, oy, lx, ly, reduce, low) {
  const K = e.kiteFx?.kites; if (!K) return; const A = KITE_ART, F = KITE_FORM, u = Math.max(6, Math.round(s)), sk = s / u, t = reduce ? 0 : now / 1000, reel = e.pack?.attack === "kiteReel" ? e.pack.data?.k0 : -1;
  for (const k of K) { if (k.st !== "fly" || e.dead) continue; kiteTetherPoints(e, k, TP);
    const x2 = kx(k, s, ox), y2 = ky(k, s, oy), mx = (TP[3] + ox + .5) * s, my = (TP[4] + oy + .62) * s - TP[5] * s * F.zk, cx = 2 * mx - (lx + x2) / 2, cy = 2 * my - (ly + y2) / 2, hot = k.slot === reel, worn = k.max > 0 ? 1 - k.hp / k.max : 0;
    ctx.lineCap = "round"; ctx.strokeStyle = A.tether + (hot ? .7 : .32).toFixed(2) + ")"; ctx.lineWidth = Math.max(2, s * F.tetherW * (hot ? 3.2 : 2.2)); ctx.beginPath(); ctx.moveTo(lx, ly); ctx.quadraticCurveTo(cx, cy, x2, y2); ctx.stroke();
    ctx.strokeStyle = worn > .5 && !reduce && Math.sin(now / 60 + k.slot) > 0 ? "#ffb070" : A.tetherCore; ctx.lineWidth = Math.max(1, s * F.tetherW * (1 - worn * .5)); ctx.stroke(); }
  // bound by the Tangle: silk strands from each circling kite to her, wound round her a few times
  const P2 = e.pack; if (P2?.attack === "kiteTangle" && P2.data?.bound && !e.dead) { const bx = (P2.data.cx + ox + .5) * s, by = (P2.data.cy + oy + .62) * s - s * .55;
    ctx.strokeStyle = A.tetherCore; ctx.lineWidth = Math.max(1, s * .035); ctx.globalAlpha = .85; for (const k of K) if (k.mode === "tangle" && k.st === "fly") { ctx.beginPath(); ctx.moveTo(kx(k, s, ox), ky(k, s, oy)); ctx.lineTo(bx, by); ctx.stroke(); }
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.ellipse(bx, by - s * (.2 - i * .2), s * .34, s * .1, (reduce ? 0 : Math.sin(t * 3 + i)) * .25 + (i - 1) * .2, 0, TAU); ctx.stroke(); } ctx.globalAlpha = 1; }
  for (const k of K) { if (k.st === "gone" && k.fade >= 1) continue; if (e.dead && k.st !== "gone") continue;
    const x = kx(k, s, ox), y = ky(k, s, oy), feral = k.st === "feral", alpha = k.st === "gone" ? 1 - k.fade : 1, ci = k.slot % 4;
    const lean = reduce ? 0 : feral ? Math.sin(k.spin) * .9 : Math.sin(t * 1.3 + k.slot * 1.9) * .12 + (k.mode === "strafe" || k.mode === "dive" ? .5 : 0);
    ctx.save(); ctx.globalAlpha *= alpha;
    if (!low) { ctx.strokeStyle = feral ? A.feral : A.silkLight[ci]; ctx.lineWidth = Math.max(1, s * .03); ctx.beginPath(); ctx.moveTo(x, y + F.kiteH * .8 * s);
      for (let i = 1; i <= F.tail; i++) { const sway = reduce ? 0 : Math.sin(t * 5 + i + k.slot) * s * .07; ctx.lineTo(x + sway, y + (F.kiteH * .8 + F.tailLen * i) * s); } ctx.stroke();
      ctx.fillStyle = A.silk[(ci + 1) % 4]; for (let i = 1; i <= F.tail; i++) { const sway = reduce ? 0 : Math.sin(t * 5 + i + k.slot) * s * .07, bx = x + sway, by = y + (F.kiteH * .8 + F.tailLen * i) * s; ctx.beginPath(); ctx.moveTo(bx - s * .06, by - s * .03); ctx.lineTo(bx + s * .06, by + s * .03); ctx.lineTo(bx + s * .06, by - s * .03); ctx.lineTo(bx - s * .06, by + s * .03); ctx.closePath(); ctx.fill(); } }
    const Wk = Math.ceil(u * 1.1), Hk = Math.ceil(u * 1.25), sp = sprite(`kite:${u}:${ci}:${feral ? 1 : 0}`, Wk, Hk, (g) => paintKite(g, Wk / 2, Hk * .52, u, ci, feral));
    ctx.translate(x, y); if (lean) ctx.rotate(lean); if (sp) ctx.drawImage(sp, -Wk * sk / 2, -Hk * .52 * sk, Wk * sk, Hk * sk); else paintKite(ctx, 0, 0, s, ci, feral);
    if (k.hitAt != null && e.kiteFx && e.kiteFx.clock - k.hitAt < .15) { ctx.globalCompositeOperation = "lighter"; ctx.fillStyle = "rgba(255,240,200,.5)"; ctx.beginPath(); ctx.arc(0, 0, s * .4, 0, TAU); ctx.fill(); }
    ctx.restore(); }
}
// Its ground (drawn under the creatures, with the other beasts' ground passes): marks, the kites' shadows, shreds and the flash.
export function drawKiteGround(ctx, e, s, now, o = {}) {
  const Fx = e?.kiteFx; if (!Fx) return false;
  const quiet = !!o.quiet, D = KITE_DANGER, A = KITE_ART, t = quiet ? 0 : now / 1000, P = (x) => (x + .5) * s, Q = (y) => (y + .62) * s;
  ctx.save();
  for (const m of Fx.marks) { if (!m.on) continue;
    const strong = m.warn <= .25, pulse = quiet ? .8 : .65 + .35 * Math.sin(t * 14);
    ctx.fillStyle = strong ? D.fillStrong : D.fill; ctx.strokeStyle = D.edge; ctx.lineWidth = Math.max(1.5, s * .04); ctx.globalAlpha = pulse;
    if (m.kind === "lane") { const x0 = P(m.x), y0 = Q(m.y), px = -m.ay * m.w * s, py = m.ax * m.w * s, x1 = x0 + m.ax * m.len * s, y1 = y0 + m.ay * m.len * s;
      ctx.beginPath(); ctx.moveTo(x0 + px, y0 + py); ctx.lineTo(x1 + px, y1 + py); ctx.lineTo(x1 - px, y1 - py); ctx.lineTo(x0 - px, y0 - py); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    else if (m.kind === "ring") { ctx.beginPath(); ctx.ellipse(P(m.x), Q(m.y), m.r * s, m.r * s * .72, 0, 0, TAU); ctx.fill(); ctx.stroke(); }
    else if (m.kind === "arc") { const x = P(m.x), y = Q(m.y), a0 = m.a - m.span / 2, a1 = m.a + m.span / 2; ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, m.r * s, a0, a1); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    else if (m.kind === "line") { const k = Fx.kites[m.kite]; if (!k || k.st !== "fly") continue; ctx.lineCap = "round"; ctx.strokeStyle = strong ? D.fillStrong : D.fill; ctx.lineWidth = m.w * 2 * s; ctx.beginPath(); ctx.moveTo(P(e.x), Q(e.y)); ctx.lineTo(P(k.x), Q(k.y)); ctx.stroke(); ctx.strokeStyle = D.edge; ctx.lineWidth = Math.max(1.5, s * .04); ctx.stroke(); }
  }
  ctx.globalAlpha = 1;
  // the kites' shadows on the ground (smaller and fainter the higher they fly), and the tethers' faint shadows
  for (const k of Fx.kites) { if (e.dead || (k.st === "gone" && k.fade >= 1)) continue; const hz = Math.max(0, k.z), a = (.22 - Math.min(.14, hz * .05)) * (k.st === "gone" ? 1 - k.fade : 1);
    ctx.fillStyle = `rgba(0,0,0,${a.toFixed(3)})`; ctx.beginPath(); ctx.ellipse(P(k.x), Q(k.y), s * (.38 - Math.min(.15, hz * .05)), s * .13, 0, 0, TAU); ctx.fill();
    if (k.st === "fly") { ctx.strokeStyle = "rgba(0,0,0,.12)"; ctx.lineWidth = Math.max(1, s * .04); ctx.beginPath(); ctx.moveTo(P(e.x), Q(e.y)); ctx.lineTo(P(k.x), Q(k.y)); ctx.stroke(); } }
  for (const b of Fx.bursts) { if (!b.on) continue; const k = Math.min(1, b.t / Math.max(.01, b.life)), x = P(b.x), y = Q(b.y);
    if (b.kind === 0) { ctx.fillStyle = A.shred + (.9 * (1 - k)).toFixed(3) + ")"; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .3, r = s * b.r * (.3 + k * (quiet ? .4 : .9)); ctx.fillRect(x + Math.cos(a) * r - s * .05, y + Math.sin(a) * r * .6 - s * (.6 + k * .3), s * .1, s * .05); } continue; }
    ctx.globalAlpha = 1 - k; ctx.strokeStyle = b.kind === 1 ? "rgba(255,246,210,.95)" : A.dust + ".85)"; ctx.lineWidth = Math.max(1, s * (b.kind === 1 ? .1 : .05));
    const grow = quiet ? 1 : .4 + .7 * k; ctx.beginPath(); ctx.ellipse(x, y, b.r * s * grow, b.r * s * .72 * grow, 0, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1; }
  ctx.restore();
  return true;
}
// The Lamp Flash's dazzle over the whole view (both views; screen space): a warm white wash that fades as it clears.
export function drawKiteGlare(ctx, g, w, h) {
  const k = kiteGlareNow(g); if (!(k > 0)) return false;
  ctx.save(); ctx.globalAlpha = Math.min(.82, .2 + .62 * k); ctx.fillStyle = "#fff8e6"; ctx.fillRect(0, 0, w, h); ctx.restore(); return true;
}
// The Tether Echo's lines (kitefather.ts kiteRun): a shot paying out its line, and the lines hanging after, on the ground.
export function drawTetherLines(ctx, g, s, now, quiet = false) {
  const R = g?.kiteRun; if (!R) return false; let n = 0; const A = KITE_ART, Y = (y) => (y + .17) * s;
  ctx.save(); ctx.lineCap = "round";
  for (const L of R.lines) { if (!L.on) continue; n++; const k = 1 - L.t / Math.max(.01, L.life), shimmer = quiet ? 1 : .8 + .2 * Math.sin(now / 70 + L.x0);
    ctx.strokeStyle = A.tether + (.35 * k).toFixed(3) + ")"; ctx.lineWidth = Math.max(2, s * .16); ctx.beginPath(); ctx.moveTo(L.x0 * s, Y(L.y0)); ctx.lineTo(L.x1 * s, Y(L.y1)); ctx.stroke();
    ctx.strokeStyle = A.tetherCore; ctx.globalAlpha = k * shimmer; ctx.lineWidth = Math.max(1, s * .05); ctx.stroke(); ctx.globalAlpha = 1; }
  for (const W of R.watch) { if (!W.on) continue; n++; ctx.strokeStyle = A.tether + ".5)"; ctx.lineWidth = Math.max(1, s * .05); ctx.beginPath(); ctx.moveTo(W.x0 * s, Y(W.y0)); ctx.lineTo(W.x * s, Y(W.y)); ctx.stroke(); }
  ctx.restore(); return n > 0;
}
