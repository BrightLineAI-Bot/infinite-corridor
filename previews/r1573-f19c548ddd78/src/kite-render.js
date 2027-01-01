// The Kitefather in Standard View (Tim, 2026-12-28; design catalogue M4; reworked the same day: "a spider with a lighthouse on its back").
// Seen from above and a little in front, as every creature here. Mostly a lighthouse: a tower banded cream and rust red standing on a
// low dark carapace, an iron gallery round the lantern room, warm glass behind its bars, a dark lens in the glass turned toward her (the
// "kite hole": its tethers and its silk leave from there), a red domed cap; a slow beam sweeps round from the lamp. Under it a spider:
// eight spindly legs of three jointed segments (a thigh rising to a high knee, a long shin down, a short foot), laid out round its
// heading in the ground plane, stepping in two alternating sets of four. Its face hides behind a stone visor at the carapace's front
// and shows only in its bite (e.kiteFace): the visor lifts, eight red eyes and two pale fangs. Four silk kites fly on glowing tethers
// from the lamp: each a diamond of silk in its own colour on a dark cross-spine, its edges pale steel (razors), a ribboned tail behind;
// a tether is a curve from the lamp through a sagging middle to the kite (kitefather.ts kiteTetherPoints). A feral kite has no tether,
// its silk shot with red, and tumbles; one blown away fades as it drifts off. Grounded, it slumps, the tower leans, the lamp is dark
// and its legs thrash at its sides (the ground shows those sides in DANGER pink). Its silk: the Web Shot's globs flying out from the
// lens on a paid-out thread, the web patches they leave on the ground, and her web (a mat under her feet, strands up round her, a
// cocoon when Stuck).
// Cheap: the tower and carapace and each kite are painted once per size, colour and state into small canvases (the haunts' way,
// monster-render.ts cachedHaunt; bounded by KITE_FORM.sprites) and stamped; the legs, face, lens, tethers, tails, silk and the lamp's
// glow are a few strokes a frame, placed by arithmetic, no gradient, nothing allocated. Reduced motion: the kites hold their lean,
// nothing shimmers, no beam sweeps, the legs barely thrash. The low tier: no tails, no beam.
// Its ground: the marked lanes, the closing Tangle ring, the Line Sweep's and the Bite's arcs, the reeled tether's glow (DANGER pink
// while marked), the grounded sides, the kites' and globs' shadows, cut-silk shreds and the flash; the Lamp Flash's dazzle over the
// whole view (drawKiteGlare), and the Tether Echo's lines (drawTetherLines). Reads only the pose contract (kitefather.ts); pure drawing.
import { KITE, KITE_KIND, kiteHeading, kiteTetherPoints, kiteGlareNow } from "./kitefather.js?v=r1573-f19c548ddd78";

const TAU = Math.PI * 2;
export const KITE_ART = Object.freeze({ chitin: "#2e2a28", chitinLit: "#4c4540", chitinRim: "#7a7068", cream: "#e8dec6", creamLit: "#fff6e2", creamDark: "#b8ab90", red: "#a8382e", redLit: "#d0564a", redDark: "#6e221c",
  iron: "#24262a", ironLight: "#5a5e66", outline: "#141416", leg: "#3a3532", legLit: "#7a7066", knee: "#9a8e82",
  glass: "#ffe7a0", glassDark: "#6a5a3a", lamp: "rgba(255,226,140,", beam: "rgba(255,236,170,", lens: "#18120c", lensGlow: "#fff2c0", shadow: "rgba(0,0,0,.28)",
  visor: "#77736a", visorLit: "#a39e92", visorDark: "#45433e", head: "#3a1c18", eye: "#ff3a2a", eyeHot: "#ffd0b0", fang: "#efe4c8",
  silk: Object.freeze(["#2fa8a0", "#e8a23a", "#c8423e", "#6a5ab0"]), silkLight: Object.freeze(["#8fe0d6", "#ffd98a", "#ff8f80", "#b4a6ff"]), spine: "#2b2118", edge: "#e6eef4", feral: "#ff4a3a",
  tether: "rgba(255,224,150,", tetherCore: "#fff3c8", dust: "rgba(200,196,182,", shred: "rgba(240,236,220,", web: "rgba(244,246,255,", webCore: "#f6f8ff", venom: "rgba(140,255,120," });
export const KITE_DANGER = Object.freeze({ fill: "rgba(255,80,190,.18)", fillStrong: "rgba(255,80,190,.32)", edge: "rgba(255,130,210,.72)" });
// The art's sizes in tiles: `zk` how much of a tile of height shows as screen height; the carapace (half width, half height, its
// centre's height on screen) and the abdomen behind; the tower's base and top half widths, its foot and the gallery's height (the
// lantern room's centre sits at KITE.body.lamp x zk); the legs (body-frame hips, the three segments' lengths and angles from level in
// degrees, their screen widths, each pair's splay from its heading, the gait's lift, the grounded thrash); the visor and face; the
// beam; the kite's half height and width, the tail's bows; the sprite cache's bound
export const KITE_FORM = Object.freeze({ zk: .82, cara: Object.freeze([.78, .34, .34]), abdo: Object.freeze([.6, .3, .58]), tower: Object.freeze([.46, .31, .52, 1.59]), glass: .2, cap: .22,
  hip: .42, hipZ: .38, seg: Object.freeze([.62, .8, .3]), ang: Object.freeze([56, -68, -42]), legW: Object.freeze([.095, .07, .045]), splay: Object.freeze([38, 72, 104, 138]), lift: 22, swing: 9,
  thrash: Object.freeze({ lift: 34, swing: 26, rate: 16, quiet: .15 }), visor: Object.freeze([.24, .15]), beam: Object.freeze({ len: 5.5, w: .55, rate: .55, alpha: .07 }),
  kiteH: .62, kiteW: .44, tail: 3, tailLen: .3, sprites: 40, tetherW: .06,
  bar: 2.38 }); // `bar`: its health bar's height over its feet (tiles), clear of the finial (the generic bar sat across the tower)
const sprites = new Map();
export const kiteSpriteCount = () => sprites.size;
// Where its health bar goes (renderer.ts foeBarY): over the lighthouse's finial, not across the tower.
export const kiteBarY = (e) => e.y + .62 - KITE_FORM.bar;
const canMake = () => typeof document !== "undefined" && typeof document.createElement === "function";
function sprite(key, w, h, paint) {
  if (!canMake()) return null; let c = sprites.get(key);
  if (!c) { c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); if (!g) return null; paint(g); sprites.set(key, c); if (sprites.size > KITE_FORM.sprites) sprites.delete(sprites.keys().next().value); }
  return c;
}
// The lighthouse on its back (feet at (cx, by), `u` pixels a tile): the abdomen behind, the carapace (a rim lit along its top), the
// tower banded cream and red narrowing up (lit down its left, shaded down its right, a doorway and a window), the gallery, the lantern
// room (its glass lit `lit` 0..1 behind iron bars), the red domed cap and its finial. Painted once per size and lit state.
function paintTower(g, cx, by, u, lit) {
  const A = KITE_ART, F = KITE_FORM, line = Math.max(1, u * .04), z = F.zk, [cw, ch, cz] = F.cara, [aw, ah, az] = F.abdo, [tb, tt, tf, tg] = F.tower;
  g.lineJoin = "round"; g.lineCap = "round";
  const Y = (h) => by - h * u; // a height in screen tiles above the feet
  // the abdomen (behind, higher on the screen) and the carapace
  g.beginPath(); g.ellipse(cx, Y(az), aw * u, ah * u, 0, 0, TAU); g.fillStyle = A.chitinLit; g.fill(); g.strokeStyle = A.outline; g.lineWidth = line; g.stroke();
  g.strokeStyle = A.chitin; g.lineWidth = Math.max(1, u * .03); for (let i = -1; i <= 1; i++) { g.beginPath(); g.ellipse(cx, Y(az) - ah * u * .1, aw * u * (.55 + .2 * Math.abs(i)), ah * u * .6, 0, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); }
  g.beginPath(); g.ellipse(cx, Y(cz), cw * u, ch * u, 0, 0, TAU); g.fillStyle = A.chitin; g.fill(); g.strokeStyle = A.outline; g.lineWidth = line; g.stroke();
  g.beginPath(); g.ellipse(cx, Y(cz) - ch * u * .18, cw * u * .86, ch * u * .62, 0, Math.PI * 1.08, Math.PI * 1.92); g.strokeStyle = A.chitinRim; g.lineWidth = Math.max(1, u * .05); g.stroke();
  // the tower
  const y0 = Y(tf), y1 = Y(tg), Wd = (k) => (tb + (tt - tb) * k) * u, band = 5;
  for (let i = 0; i < band; i++) { const k0 = i / band, k1 = (i + 1) / band, ya = y0 + (y1 - y0) * k0, yb = y0 + (y1 - y0) * k1, wa = Wd(k0), wb = Wd(k1), red = i % 2 === 1;
    g.beginPath(); g.moveTo(cx - wa, ya); g.lineTo(cx + wa, ya); g.lineTo(cx + wb, yb); g.lineTo(cx - wb, yb); g.closePath(); g.fillStyle = red ? A.red : A.cream; g.fill();
    g.beginPath(); g.moveTo(cx - wa, ya); g.lineTo(cx - wa * .55, ya); g.lineTo(cx - wb * .55, yb); g.lineTo(cx - wb, yb); g.closePath(); g.fillStyle = red ? A.redLit : A.creamLit; g.globalAlpha = .55; g.fill(); g.globalAlpha = 1;
    g.beginPath(); g.moveTo(cx + wa * .45, ya); g.lineTo(cx + wa, ya); g.lineTo(cx + wb, yb); g.lineTo(cx + wb * .45, yb); g.closePath(); g.fillStyle = red ? A.redDark : A.creamDark; g.globalAlpha = .75; g.fill(); g.globalAlpha = 1; }
  g.beginPath(); g.moveTo(cx - Wd(0), y0); g.lineTo(cx - Wd(1), y1); g.lineTo(cx + Wd(1), y1); g.lineTo(cx + Wd(0), y0); g.strokeStyle = A.outline; g.lineWidth = line; g.stroke();
  g.beginPath(); g.ellipse(cx, y0, Wd(0), u * .08, 0, 0, Math.PI); g.stroke(); // the tower's foot on the carapace
  // a doorway at its foot and a window up it
  g.fillStyle = A.iron; g.beginPath(); g.moveTo(cx - u * .08, y0 + u * .02); g.lineTo(cx - u * .08, y0 - u * .14); g.arc(cx, y0 - u * .14, u * .08, Math.PI, 0); g.lineTo(cx + u * .08, y0 + u * .02); g.closePath(); g.fill();
  g.fillStyle = lit ? A.glass : A.glassDark; g.fillRect(cx - u * .04, y0 + (y1 - y0) * .6, u * .08, u * .1); g.strokeStyle = A.outline; g.lineWidth = Math.max(1, u * .02); g.strokeRect(cx - u * .04, y0 + (y1 - y0) * .6, u * .08, u * .1);
  // the gallery: a dark iron disc wider than the tower's top, its railing
  const gw = Wd(1) * 1.32; g.beginPath(); g.ellipse(cx, y1, gw, u * .09, 0, 0, TAU); g.fillStyle = A.iron; g.fill(); g.strokeStyle = A.outline; g.lineWidth = line; g.stroke();
  // the lantern room: glass behind bars, then the cap
  const lw = Wd(1) * .78, ly1 = y1 - F.glass * u * 1.35; g.fillStyle = lit ? A.glass : A.glassDark; g.fillRect(cx - lw, ly1, lw * 2, y1 - ly1);
  if (lit) { g.fillStyle = "#fffbe8"; g.globalAlpha = .7; g.fillRect(cx - lw * .7, ly1 + (y1 - ly1) * .2, lw * .5, (y1 - ly1) * .6); g.globalAlpha = 1; }
  g.strokeStyle = A.iron; g.lineWidth = Math.max(1, u * .035); for (let i = 0; i <= 4; i++) { const x = cx - lw + lw * 2 * i / 4; g.beginPath(); g.moveTo(x, ly1); g.lineTo(x, y1); g.stroke(); }
  g.strokeStyle = A.outline; g.lineWidth = line; g.strokeRect(cx - lw, ly1, lw * 2, y1 - ly1);
  g.strokeStyle = A.ironLight; g.lineWidth = Math.max(1, u * .02); g.beginPath(); g.moveTo(cx - gw * .95, y1 - u * .06); g.lineTo(cx + gw * .95, y1 - u * .06); g.stroke(); // the rail
  const capH = F.cap * u; g.beginPath(); g.moveTo(cx - lw * 1.25, ly1); g.quadraticCurveTo(cx - lw * 1.1, ly1 - capH * .9, cx, ly1 - capH); g.quadraticCurveTo(cx + lw * 1.1, ly1 - capH * .9, cx + lw * 1.25, ly1); g.closePath(); g.fillStyle = A.red; g.fill(); g.strokeStyle = A.outline; g.stroke();
  g.beginPath(); g.moveTo(cx - lw * .7, ly1 - capH * .2); g.quadraticCurveTo(cx - lw * .5, ly1 - capH * .75, cx - lw * .05, ly1 - capH * .88); g.strokeStyle = A.redLit; g.lineWidth = Math.max(1, u * .035); g.stroke();
  g.beginPath(); g.moveTo(cx, ly1 - capH); g.lineTo(cx, ly1 - capH - u * .12); g.strokeStyle = A.ironLight; g.lineWidth = Math.max(1, u * .03); g.stroke(); g.beginPath(); g.arc(cx, ly1 - capH - u * .13, Math.max(1, u * .03), 0, TAU); g.fillStyle = A.ironLight; g.fill();
  void z;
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

// How it stands this frame (pure): `slump` 0 standing .. 1 grounded; `lamp` its lamp's glow (0 dark .. 1 the flash); `gait` the legs'
// phase; `face` its visor open on its face (0 .. 1); `thrash` the grounded legs' clock
export function kiteStance(e, now = 0, reduce = false) {
  const g = Math.max(0, Number(e.kiteGrounded) || 0), slump = g > 0 ? Math.min(1, (KITE.grounded.seconds - g) / .3, g / .5) : 0;
  const lamp = g > 0 || e.dead ? 0 : Math.max(.35, Math.min(1, Number(e.kiteLamp) || 0) * 1 + .35 + (reduce ? 0 : .05 * Math.sin(now / 240)));
  return { slump, lamp: Math.min(1, lamp), gait: (Number(e.kiteStep) || 0) * 4.2, face: Math.max(0, Math.min(1, Number(e.kiteFace) || 0)), thrash: (Number(e.kiteFlail) || 0) * KITE_FORM.thrash.rate };
}
// One leg's four joints on the screen (written into LEG: hip, knee, ankle, foot as x, y pairs) and whether it is behind the body.
const LEG = new Float64Array(8), DEG = Math.PI / 180;
function legJoints(e, i, s, gx, gy, q, reduce, h) {
  const F = KITE_FORM, T = F.thrash, side = i < 4 ? 1 : -1, j = i % 4, set = (j + (side > 0 ? 0 : 1)) % 2, ph = reduce ? 0 : Math.sin(q.gait + set * Math.PI), lift = Math.max(0, ph) * (1 - q.slump), k = reduce ? T.quiet : 1;
  const th = q.slump > .01 ? Math.sin(q.thrash + i * 1.7) * k * q.slump : 0, th2 = q.slump > .01 ? Math.cos(q.thrash * 1.3 + i * 2.3) * k * q.slump : 0;
  const psi = (F.splay[j] + ph * F.swing * (1 - q.slump) + th2 * T.swing) * DEG, dx = h.x * Math.cos(psi) - h.y * side * Math.sin(psi), dy = h.y * Math.cos(psi) + h.x * side * Math.sin(psi);
  const a = [(F.ang[0] + lift * F.lift + th * T.lift - q.slump * 18) * DEG, (F.ang[1] - lift * F.lift * .5 + th * T.lift * .6 + q.slump * 10) * DEG, (F.ang[2] + lift * 10) * DEG];
  let r = F.hip, z = F.hipZ - q.slump * .2; LEG[0] = gx + dx * r * s; LEG[1] = gy + dy * r * s - z * s * F.zk;
  for (let n = 0; n < 3; n++) { r += F.seg[n] * Math.cos(a[n]); z += F.seg[n] * Math.sin(a[n]); LEG[2 + n * 2] = gx + dx * r * s; LEG[3 + n * 2] = gy + dy * r * s - Math.max(-.02, z) * s * F.zk; }
  return dy < -.15;
}
function drawLeg(ctx, s, lit) {
  const A = KITE_ART, W = KITE_FORM.legW;
  for (let n = 0; n < 3; n++) { ctx.beginPath(); ctx.moveTo(LEG[n * 2], LEG[n * 2 + 1]); ctx.lineTo(LEG[n * 2 + 2], LEG[n * 2 + 3]); ctx.strokeStyle = A.outline; ctx.lineWidth = Math.max(2, s * W[n] + 2); ctx.stroke(); }
  for (let n = 0; n < 3; n++) { ctx.beginPath(); ctx.moveTo(LEG[n * 2], LEG[n * 2 + 1]); ctx.lineTo(LEG[n * 2 + 2], LEG[n * 2 + 3]); ctx.strokeStyle = n === 1 ? (lit ? A.legLit : A.leg) : A.leg; ctx.lineWidth = Math.max(1, s * W[n]); ctx.stroke(); }
  ctx.fillStyle = A.knee; for (let n = 1; n <= 2; n++) { ctx.beginPath(); ctx.arc(LEG[n * 2], LEG[n * 2 + 1], Math.max(1, s * W[n - 1] * .62), 0, TAU); ctx.fill(); }
}
// Its face behind the visor (at (fx, fy), `s` a tile, open `k` 0..1): the visor lifts and the head shows, eight red eyes, two fangs.
function drawFace(ctx, fx, fy, s, k, now, reduce) {
  const A = KITE_ART, [vw, vh] = KITE_FORM.visor, lift = k * s * .28;
  if (k > .02) { const hw = s * .31 * (.6 + .4 * k), hh = s * .21 * (.6 + .4 * k), y = fy + s * .03;
    ctx.beginPath(); ctx.ellipse(fx, y, hw, hh, 0, 0, TAU); ctx.fillStyle = A.head; ctx.fill(); ctx.strokeStyle = A.outline; ctx.lineWidth = Math.max(1, s * .03); ctx.stroke();
    const glow = reduce ? 1 : .85 + .15 * Math.sin(now / 90); ctx.globalAlpha *= Math.min(1, k * 1.4);
    const E = [[-.32, -.1, .2], [.32, -.1, .2], [-.62, -.32, .12], [.62, -.32, .12], [-.14, -.42, .1], [.14, -.42, .1], [-.5, .1, .09], [.5, .1, .09]];
    for (const [ex, ey, er] of E) { ctx.beginPath(); ctx.arc(fx + ex * hw, y + ey * hh, Math.max(1, er * hw), 0, TAU); ctx.fillStyle = A.eye; ctx.fill(); }
    ctx.fillStyle = A.eyeHot; ctx.globalAlpha *= glow; for (const [ex, ey, er] of E) if (er > .15) { ctx.beginPath(); ctx.arc(fx + ex * hw - er * hw * .3, y + ey * hh - er * hw * .3, Math.max(.6, er * hw * .35), 0, TAU); ctx.fill(); }
    ctx.globalAlpha = 1; ctx.fillStyle = A.fang; for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(fx + sx * hw * .32, y + hh * .5); ctx.quadraticCurveTo(fx + sx * hw * .5, y + hh * 1.3, fx + sx * hw * .12, y + hh * (1.2 + .8 * k)); ctx.lineTo(fx + sx * hw * .14, y + hh * .5); ctx.closePath(); ctx.fill(); ctx.strokeStyle = A.outline; ctx.lineWidth = 1; ctx.stroke(); } }
  // the visor: a stone plate on the carapace's front, lifted as it opens
  const x0 = fx - vw * s, y0 = fy - vh * s - lift, w = vw * 2 * s, h2 = vh * 2 * s * (1 - k * .45);
  ctx.beginPath(); ctx.moveTo(x0 + w * .12, y0); ctx.lineTo(x0 + w * .88, y0); ctx.lineTo(x0 + w, y0 + h2 * .55); ctx.quadraticCurveTo(x0 + w * .5, y0 + h2 * 1.15, x0, y0 + h2 * .55); ctx.closePath();
  ctx.fillStyle = A.visor; ctx.fill(); ctx.strokeStyle = A.outline; ctx.lineWidth = Math.max(1, s * .03); ctx.stroke();
  ctx.fillStyle = A.visorLit; ctx.fillRect(x0 + w * .18, y0 + h2 * .12, w * .64, Math.max(1, h2 * .12));
  ctx.fillStyle = A.visorDark; ctx.fillRect(x0 + w * .1, y0 + h2 * .5, w * .8, Math.max(1, h2 * .08)); for (const sx of [.22, .78]) { ctx.beginPath(); ctx.arc(x0 + w * sx, y0 + h2 * .3, Math.max(1, s * .022), 0, TAU); ctx.fill(); }
}
export function drawKite(ctx, e, s, now, ox = 0, oy = 0, presentation = null) {
  if (e?.kind !== KITE_KIND) return false;
  const reduce = !!(presentation?.reduceMotion || presentation?.safeMode), low = (presentation?.effectiveQuality || presentation?.quality) === "low", A = KITE_ART, F = KITE_FORM, q = kiteStance(e, now, reduce), h = kiteHeading(e);
  const gx = (e.x + ox + .5) * s, gy = (e.y + oy + .62) * s, u = Math.max(6, Math.round(s)), k = s / u, tilt = q.slump * .2 * (h.x < 0 ? -1 : 1);
  ctx.save(); if (e.dead) ctx.globalAlpha *= .6;
  ctx.fillStyle = A.shadow; ctx.beginPath(); ctx.ellipse(gx, gy, s * 1.35, s * .48, 0, 0, TAU); ctx.fill();
  // eight legs in the ground plane round its heading: those behind first
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  for (let i = 0; i < 8; i++) if (legJoints(e, i, s, gx, gy, q, reduce, h)) drawLeg(ctx, s, false);
  // the lighthouse on its back (a stamped sprite), leaning when grounded
  const lit = q.lamp > .1 ? 1 : 0, W = Math.ceil(u * 2.2), H = Math.ceil(u * 2.5), sp = sprite(`tower:${u}:${lit}`, W, H, (g) => paintTower(g, W / 2, H - 2, u, lit));
  ctx.save(); ctx.translate(gx, gy); ctx.translate(0, q.slump * s * .12); if (tilt) ctx.rotate(tilt);
  if (sp) ctx.drawImage(sp, -W * k / 2, -(H - 2) * k, W * k, H * k); else paintTower(ctx, 0, 0, s, lit);
  if (e.hitFlash > 0 && !e.dead) { ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = Math.min(.35, e.hitFlash * 2); ctx.fillStyle = "#fff6ea"; ctx.fillRect(-s * .5, -s * 1.9, s, s * 1.6); ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = e.dead ? .6 : 1; }
  ctx.restore();
  // its face behind the visor at the carapace's front, toward its heading (out of sight when it faces away)
  if (h.y > -.45) { const fx = gx + h.x * s * .5, fy = gy - (F.cara[2] - .02 + q.slump * -.12) * s + h.y * s * .14; drawFace(ctx, fx, fy, s, q.face, now, reduce); }
  for (let i = 0; i < 8; i++) if (!legJoints(e, i, s, gx, gy, q, reduce, h)) drawLeg(ctx, s, true);
  // the lens in the lantern's glass, turned toward its heading: the hole its silk and tethers leave from
  const lx = gx + (tilt ? Math.sin(tilt) * KITE.body.lamp * s * F.zk : 0), ly = gy - KITE.body.lamp * s * F.zk + q.slump * s * .2, lw = (F.tower[1] * .78) * s, lnx = lx + h.x * lw * .45, lr = s * .075;
  ctx.beginPath(); ctx.arc(lnx, ly, lr, 0, TAU); ctx.fillStyle = A.lens; ctx.fill(); if (q.lamp > .1 && !e.dead) { ctx.strokeStyle = A.lensGlow; ctx.lineWidth = Math.max(1, s * .025 * (1 + q.lamp)); ctx.stroke(); }
  // the lamp's glow (a few soft rings, no gradient), brighter in a Reel In, a Lamp Flash or a Web Shot; the beam sweeping round
  if (q.lamp > .1 && !e.dead) { ctx.globalCompositeOperation = "lighter";
    if (!reduce && !low) { const B = F.beam, a = now / 1000 * B.rate + (e.id ? (String(e.id).length % 7) : 0), ex = lx + Math.cos(a) * B.len * s, ey = ly + Math.sin(a) * B.len * s * .5, px = -Math.sin(a) * B.w * s, py = Math.cos(a) * B.w * s * .5;
      for (const [wk, al] of [[1, B.alpha], [.45, B.alpha * 1.2]]) { ctx.globalAlpha = al * (.6 + .4 * q.lamp); ctx.fillStyle = A.beam + "1)"; ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(ex + px * wk, ey + py * wk); ctx.lineTo(ex - px * wk, ey - py * wk); ctx.closePath(); ctx.fill(); } }
    for (let i = 3; i >= 1; i--) { ctx.globalAlpha = (.09 + .12 * q.lamp) / i; ctx.fillStyle = A.lamp + "1)"; ctx.beginPath(); ctx.arc(lx, ly, s * (.18 + .22 * i * q.lamp), 0, TAU); ctx.fill(); }
    ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = e.dead ? .6 : 1; }
  drawKites(ctx, e, s, now, ox, oy, lnx, ly, reduce, low);
  drawSilk(ctx, e, s, now, ox, oy, lnx, ly, reduce);
  ctx.restore();
  return true;
}
// The Web Shot's globs (a ball of silk on a thread paid out back to the lens) and her web wound round her (strands up her, more as it
// builds; Stuck, a close cocoon of bright silk).
function drawSilk(ctx, e, s, now, ox, oy, lx, ly, reduce) {
  const Fx = e.kiteFx, A = KITE_ART, zk = KITE_FORM.zk; if (!Fx?.globs || e.dead) return;
  for (const g of Fx.globs) { if (!g.on) continue; const x = (g.x + ox + .5) * s, y = (g.y + oy + .62) * s - g.z * s * zk;
    ctx.strokeStyle = A.web + ".55)"; ctx.lineWidth = Math.max(1, s * .02); ctx.beginPath(); ctx.moveTo(lx, ly); ctx.quadraticCurveTo((lx + x) / 2, (ly + y) / 2 - s * .2, x, y); ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y, s * .21, 0, TAU); ctx.fillStyle = A.web + ".35)"; ctx.fill(); ctx.beginPath(); ctx.arc(x, y, s * .15, 0, TAU); ctx.fillStyle = A.webCore; ctx.fill(); ctx.strokeStyle = "rgba(120,130,170,.95)"; ctx.lineWidth = Math.max(1, s * .035); ctx.stroke();
    ctx.strokeStyle = A.web + ".8)"; ctx.lineWidth = 1; for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + (reduce ? 0 : now / 120); ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * s * .12, y + Math.sin(a) * s * .12); ctx.lineTo(x + Math.cos(a) * s * .24, y + Math.sin(a) * s * .24); ctx.stroke(); } }
  const W = e.kiteWeb; if (!W || !(W.n > 0 || W.stuck > 0)) return;
  const stuck = W.stuck > 0, x = (W.x + ox + .5) * s, y = (W.y + oy + .62) * s, n = stuck ? 6 : W.n, wob = reduce ? 0 : Math.sin(now / 260) * s * .03, flash = Math.min(1, (W.flash || 0) * 3);
  // each strand twice: a dark line under a white one, so the silk reads on pale sand and snow
  ctx.lineCap = "round"; const lw = Math.max(1, s * (stuck ? .055 : .035));
  for (const [col, wk] of [["rgba(40,44,70,.55)", 2.2], [A.web + (stuck ? ".97)" : ".8)"), 1]]) { ctx.strokeStyle = col; ctx.lineWidth = lw * wk;
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI + .3, bx = x + Math.cos(a) * s * .3, top = y - s * (.32 + .07 * i);
      ctx.beginPath(); ctx.moveTo(bx, y + s * .05); ctx.quadraticCurveTo(x + (bx - x) * .2 + wob, (y + top) / 2, x - (bx - x) * .6, top); ctx.stroke(); }
    if (stuck) for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.ellipse(x, y - s * (.06 + i * .15), s * .3, s * .09, (i - 1.5) * .18 + wob * .02, 0, TAU); ctx.stroke(); } }
  if (flash > 0) { ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = .35 * flash; ctx.fillStyle = A.webCore; ctx.beginPath(); ctx.ellipse(x, y - s * .3, s * .4, s * .45, 0, 0, TAU); ctx.fill(); ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1; }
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
  // grounded: its thrashing sides in DANGER pink (front and back left clear), paler through the crash's beat
  if (e.kiteGrounded > 0 && !e.dead) { const h = kiteHeading(e), x = P(e.x), y = Q(e.y), Fl = KITE.flail, hot = KITE.grounded.seconds - e.kiteGrounded >= Fl.warn, base = Math.atan2(h.y, h.x), span = Math.PI - 2 * Fl.front, R0 = (Fl.r + KITE.body.hit * .5) * s;
    ctx.fillStyle = hot ? D.fillStrong : D.fill; ctx.strokeStyle = D.edge; ctx.lineWidth = Math.max(1.5, s * .04); ctx.globalAlpha = quiet ? .85 : .7 + .3 * Math.sin(t * 18);
    for (const side of [1, -1]) { const a = base + side * Math.PI / 2; ctx.beginPath(); ctx.moveTo(x, y); ctx.ellipse(x, y, R0, R0 * .72, 0, a - span / 2, a + span / 2); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    ctx.globalAlpha = 1; }
  // web patches: a wheel of silk on the ground (spokes and rings), fading in and out
  for (const q of Fx.patches || []) { if (!q.on) continue; const x = P(q.x), y = Q(q.y), r = KITE.patch.r * s, a = Math.min(1, q.t / .2, (q.life - q.t) / .8);
    ctx.globalAlpha = .9 * a; ctx.fillStyle = A.web + ".1)"; ctx.beginPath(); ctx.ellipse(x, y, r, r * .72, 0, 0, TAU); ctx.fill();
    for (const [col, wk] of [["rgba(40,44,70,.35)", 2.4], [A.web + ".8)", 1]]) { ctx.strokeStyle = col; ctx.lineWidth = Math.max(1, s * .025) * wk;
      ctx.beginPath(); for (let i = 0; i < 8; i++) { const b = q.a + i / 8 * TAU; ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(b) * r, y + Math.sin(b) * r * .72); } ctx.stroke();
      for (const k of [.38, .7, .97]) { ctx.beginPath(); for (let i = 0; i <= 8; i++) { const b = q.a + i / 8 * TAU, rr = r * k * (i % 2 ? .93 : 1); ctx[i ? "lineTo" : "moveTo"](x + Math.cos(b) * rr, y + Math.sin(b) * rr * .72); } ctx.stroke(); } }
    ctx.globalAlpha = 1; }
  // her web: a mat of silk under her feet, a ring a stack; Stuck, wider and brighter
  { const W = e.kiteWeb; if (W && (W.n > 0 || W.stuck > 0) && !e.dead) { const stuck = W.stuck > 0, x = P(W.x), y = Q(W.y), r = s * (stuck ? .75 : .35 + .1 * W.n), n = stuck ? 4 : W.n;
    for (const [col, wk] of [["rgba(40,44,70,.4)", 2.2], [A.web + (stuck ? ".95)" : ".75)"), 1]]) { ctx.strokeStyle = col; ctx.lineWidth = Math.max(1, s * (stuck ? .04 : .025)) * wk;
      ctx.beginPath(); for (let i = 0; i < 8; i++) { const b = i / 8 * TAU + .2; ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(b) * r, y + Math.sin(b) * r * .6); } ctx.stroke();
      for (let k = 1; k <= n; k++) { ctx.beginPath(); ctx.ellipse(x, y, r * k / n, r * .6 * k / n, 0, 0, TAU); ctx.stroke(); } } } }
  // the kites' shadows on the ground (smaller and fainter the higher they fly), and the tethers' faint shadows
  for (const k of Fx.kites) { if (e.dead || (k.st === "gone" && k.fade >= 1)) continue; const hz = Math.max(0, k.z), a = (.22 - Math.min(.14, hz * .05)) * (k.st === "gone" ? 1 - k.fade : 1);
    ctx.fillStyle = `rgba(0,0,0,${a.toFixed(3)})`; ctx.beginPath(); ctx.ellipse(P(k.x), Q(k.y), s * (.38 - Math.min(.15, hz * .05)), s * .13, 0, 0, TAU); ctx.fill();
    if (k.st === "fly") { ctx.strokeStyle = "rgba(0,0,0,.12)"; ctx.lineWidth = Math.max(1, s * .04); ctx.beginPath(); ctx.moveTo(P(e.x), Q(e.y)); ctx.lineTo(P(k.x), Q(k.y)); ctx.stroke(); } }
  for (const g of Fx.globs || []) { if (!g.on) continue; ctx.fillStyle = "rgba(0,0,0,.2)"; ctx.beginPath(); ctx.ellipse(P(g.x), Q(g.y), s * .16, s * .07, 0, 0, TAU); ctx.fill(); }
  for (const b of Fx.bursts) { if (!b.on) continue; const k = Math.min(1, b.t / Math.max(.01, b.life)), x = P(b.x), y = Q(b.y);
    if (b.kind === 4) { ctx.fillStyle = A.venom + (.85 * (1 - k)).toFixed(3) + ")"; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + .4, r = s * b.r * (.4 + .3 * Math.sin(i * 2.1)); ctx.beginPath(); ctx.arc(x + Math.cos(a) * r, y - s * (.4 + k * (quiet ? .3 : 1.1) + (i % 3) * .15), Math.max(1, s * .05), 0, TAU); ctx.fill(); }
      ctx.strokeStyle = A.venom + (.6 * (1 - k)).toFixed(3) + ")"; ctx.lineWidth = Math.max(1, s * .05); ctx.beginPath(); ctx.ellipse(x, y, b.r * s * (.5 + .5 * k), b.r * s * .72 * (.5 + .5 * k), 0, 0, TAU); ctx.stroke(); continue; }
    if (b.kind === 5) { ctx.strokeStyle = A.web + (.9 * (1 - k)).toFixed(3) + ")"; ctx.lineWidth = Math.max(1, s * .03); ctx.beginPath(); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + .2, r0 = s * b.r * .2, r1 = s * b.r * (.4 + (quiet ? .3 : .8) * k); ctx.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0 * .7); ctx.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1 * .7); } ctx.stroke(); continue; }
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
