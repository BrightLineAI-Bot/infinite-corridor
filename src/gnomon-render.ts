// The Gnomon in the Standard View (Full Boss II, 2026-12-28: one machine, enormous). A sundial the size of a tower: a black basalt
// obelisk-blade, taller than the screen, rising at a lean from a round sandstone dial with a bronze rim; a gold seam down its spine and
// the hour notches cut across it; a gold arm reaching out from the blade to hold its captive sun (a white-gold core in rings of warm
// light), and a second arm and paler sun at Two Suns; twelve standing hour stones round the dial, each joined to the dial by an inlaid
// gold spoke and each lit with its own hour's glyph (lightning, fire, lava, frost, wind, swords, fuses, clockwork, the guardian's
// crown), the stone the shadow points at haloed (the hour now); broken, a stone is a dark stump and its spoke goes dead. Off-centre the
// blade is cracked and the cracks and the dial's rim pulse red (its rage); disorganised, the stones' rims pulse red too. The master's
// hand: a vast porcelain hand with gold-banded knuckles coming down out of the sky, its shadow on the ground first.
// On the ground (drawGnomonGround): the dial and its spokes, each sun's shadow (the long dark blade on the ground, the clock's hand),
// Noon's disc, Midnight's dark and its keyhole, every move's and every hour's mark, the fire and lava and frost, the lightning and the
// wind, the swords and fuses, the clockwork, the bursts, and her Umbra as five pips round her feet. In Close View's floor capture
// (opts.capture) the stones, the blade and the clockwork are the 3D ones, so only their footprints are painted. Drawing only; nothing
// here feeds back into the game. Colour strings are precomputed; no allocation per frame.
import { GNOMON, UMBRA, HOUR_STONE, HOUR_KINDS, HOURS, HOUR_STRIKES, hourStoneBonus, isGnomon } from "./gnomon.ts";
import { createGnomonPose, gnomonPose, GNOMON_FORM } from "./gnomon-rig.ts";
import { gnomonPoseDefaults, midnightHole } from "./gnomon-moves.ts";

const TAU = Math.PI * 2, U = GNOMON, F = GNOMON_FORM, HS = HOUR_STRIKES;
// An original palette: basalt and soot for the blade, gold for its seam and the arm, sun-gold and white for the captive sun, sandstone
// and bronze for the dial, porcelain for the hand, a violet dusk for the shadow and Umbra, and a furnace red for its rage.
export const GNOMON_ART = Object.freeze({
  lit: "#8a7d79", mid: "#5f5355", dark: "#3a2f33", edge: "#1a1316", litEdge: "#c9b9a6", // warm basalt, its values near the sand's so it sits in the desert
 seam: "#f0c25a", notch: "#ffd476", gold: "#d9a640", goldLit: "#ffe39a", goldDark: "#7a5418",
  sun: "#ffe9a8", sunHot: "#ffffff", corona: "#e07a1c", rim: "#9a3d0c", sun2: "#ffe7b0", stall: "#9aa0b4",
  stone: "#bba27c", stoneDark: "#7d6849", stoneTop: "#dcc8a0", band: "#3b2f24", cap: "#9a6a2a", capLit: "#e0a850", crack: "#2a2018", dead: "#4a3e32",
  dial: "#a89070", dialLit: "#cbb48c", dialDark: "#6f5c44", pave: "rgba(176,150,108,.28)", kerb: "#a08a68", kerbDark: "rgba(60,44,28,.55)", kerbLit: "rgba(240,224,190,.5)", groove: "rgba(70,50,30,.22)", inlayDark: "rgba(50,34,18,.45)", dialRim: "#8a5a22", dialRimLit: "#d89a42", inlay: "rgba(255,206,110,.55)", inlayDead: "rgba(60,40,30,.5)",
  plinth: "#8f7b5c", plinthTop: "#b8a27c", plinthSide: "#5e4c38", plinthDeep: "#45372a",
  shadow: "rgba(22,12,40,.52)", shadowEdge: "rgba(120,80,190,.6)", night: "rgba(8,4,22,.68)", hole: "rgba(255,236,170,.55)", holeEdge: "rgba(255,246,210,.9)",
  bolt: "#e8ecf4", boltEdge: "#5a6070", fuse: "#c8902e", fuseLit: "#ffd06a", umbra: "#8a62d8", umbraOff: "rgba(40,30,60,.55)", hourStone: "#f2c46a",
  hand: "#efe6d8", handLit: "#fffaf0", handDark: "#b8aa96", handBand: "#d9a640", handLine: "#8a7a66",
  rage: "#ff3a22", brass: "#c08a3a", brassLit: "#f0c070", brassDark: "#5e3e14", cog: "#ffd27a",
  fire: "#ff8a2a", fireHot: "#ffe08a", lava: "#ff4a14", lavaCrust: "#3a120a", ice: "#cfeeff", iceEdge: "#7fc4ff", wind: "rgba(210,250,210,.55)", bolt2: "#eaf8ff", scorch: "rgba(24,20,44,.62)", windEdge: "rgba(28,96,70,.8)", windDark: "rgba(20,60,44,.35)", // scorch / windEdge / windDark: a dark under-line so a live bolt or gust reads on pale sand and in Close View's lit floor
});
export const GNOMON_DANGER = Object.freeze({ fill: "rgba(255,80,190,.18)", fillStrong: "rgba(255,80,190,.32)", edge: "rgba(255,130,210,.72)", hot: "rgba(255,230,245,.85)" });
const A = GNOMON_ART, D = GNOMON_DANGER;
const ramp = (rgb) => Object.freeze(Array.from({ length: 11 }, (_, i) => `rgba(${rgb},${(i / 10).toFixed(2)})`));
const hexRgb = (h) => `${parseInt(h.slice(1, 3), 16)},${parseInt(h.slice(3, 5), 16)},${parseInt(h.slice(5, 7), 16)}`;
const GLOW = ramp("255,168,64"), WHITE = ramp("255,250,232"), PALE = ramp("200,206,226"), NOTCH = ramp("255,207,106"), VIOLET = ramp("138,98,216"), RED = ramp("255,58,34"), DUSK = ramp("10,6,24"), SHADE = ramp("0,0,0");
const KIND_IDS = Object.freeze(Object.keys(HOUR_KINDS)), KIND_RAMP = Object.freeze(Object.fromEntries(KIND_IDS.map((k) => [k, ramp(hexRgb(HOUR_KINDS[k].glyph))])));
const HOUR_RAMP = Object.freeze(HOURS.map((k) => KIND_RAMP[k])), HOUR_GLYPH = Object.freeze(HOURS.map((k) => HOUR_KINDS[k].glyph));
const rp = (R, k) => R[Math.max(0, Math.min(10, Math.round(k * 10)))];
export const GNOMON_VIEW = Object.freeze({ lift: .58, portrait: .2, notches: 9, cracks: 5 });
// The dial lies on the ground: in the Standard View its paving, kerb, minute marks and spokes are kept off any tile that stands above
// the dial's own ground (raised terrain, a wall, a rock), so they never paint over it. `step`: how much higher (tiles) counts as raised.
// The mask (one Path2D: per column, the merged screen spans those tiles cover, their raised faces included) is rebuilt only when the
// map, the scale or the dial's tile changes; one cached slot, no per-frame allocation.
export const GNOMON_DIAL_MASK = Object.freeze({ step: .05, pad: 1.5 });
const MASK = { map: null, s: 0, cx: NaN, cy: NaN, path: null };
const SPANS = new Float32Array(64 * 2);
function dialMask(map, liftOf, ex, ey, s, R) {
  if (typeof Path2D === "undefined" || !map?.tiles || typeof liftOf !== "function") return null; const cx = Math.round(ex), cy = Math.round(ey);
  if (MASK.map === map && MASK.s === s && MASK.cx === cx && MASK.cy === cy) return MASK.path;
  const w = Number(map.width) || 32, h = Math.floor(map.tiles.length / w), M = GNOMON_DIAL_MASK, l0 = Number(liftOf(cx, cy)) || 0, r = Math.ceil(R + M.pad), path = new Path2D(); let any = false;
  for (let x = Math.max(0, cx - r); x <= Math.min(w - 1, cx + r); x++) { let n = 0;
    for (let y = Math.max(0, cy - r); y <= Math.min(h - 1, cy + r); y++) { const t = map.tiles[y * w + x]; if (!t) continue; const up = (Number(liftOf(x, y)) || 0) - l0;
      if (!(up > M.step || (t.blocked && !(up < -M.step)))) continue; const top = (y - Math.max(0, up)) * s, bot = (y + 1) * s;
      if (n && top <= SPANS[n * 2 - 1] + .5) SPANS[n * 2 - 1] = Math.max(SPANS[n * 2 - 1], bot); else if (n < 64) { SPANS[n * 2] = top; SPANS[n * 2 + 1] = bot; n++; } }
    for (let i = 0; i < n; i++) { path.rect(x * s, SPANS[i * 2], s, SPANS[i * 2 + 1] - SPANS[i * 2]); any = true; } }
  if (any) path.rect((cx - r - 2) * s, (cy - r - 2) * s - s * 8, (r * 2 + 5) * s, (r * 2 + 5) * s + s * 8); // the whole dial round them: evenodd leaves the raised spans out
  MASK.map = map; MASK.s = s; MASK.cx = cx; MASK.cy = cy; MASK.path = any ? path : null; return MASK.path;
}
const ZK = GNOMON_VIEW.lift, POSE = createGnomonPose(), GPOSE = createGnomonPose(), SX = { x: 0, y: 0 };
let S_ = 1, OX = 0, OY = 0;
function scr(x, y, z) { SX.x = x * S_ + OX; SX.y = (y + .1 - z * ZK) * S_ + OY; return SX; }
const PORT = { kind: "gnomon", x: 0, y: 0, id: "portrait", ...gnomonPoseDefaults(), gnoLeanA: -2.3, gnoSunA: -.5 };
const PORTRAIT_SRC = (e) => { PORT.x = Number(e.x) || 0; PORT.y = Number(e.y) || 0; return PORT; };
// a crack's fixed path along the blade (fractions along it, across it): drawn as the tier rises
const CRACKS = Object.freeze([[.12, .3, .22, -.2, .3, .15], [.35, -.4, .45, .1, .52, -.25], [.58, .3, .66, -.1, .72, .2], [.2, -.1, .27, .35, .33, .05], [.78, -.2, .84, .15, .9, -.05]]);

// ---------------------------------------------------------------- a sun, and the gold arm that holds it
function drawArm(ctx, P, S, s, two) {
  if (!(S.k > .02)) return; const a = scr(P.armX, P.armY, P.armZ), ax = a.x, ay = a.y, b = scr(S.x, S.y, S.z), lw = Math.max(1.5, s * .09);
  ctx.globalAlpha *= S.k; ctx.lineCap = "round"; ctx.strokeStyle = A.goldDark; ctx.lineWidth = lw * 1.7; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(b.x, b.y); ctx.stroke();
  ctx.strokeStyle = two ? A.goldLit : A.gold; ctx.lineWidth = lw; ctx.stroke(); ctx.strokeStyle = A.goldLit; ctx.lineWidth = lw * .35; ctx.beginPath(); ctx.moveTo(ax, ay - lw * .3); ctx.lineTo(b.x, b.y - lw * .3); ctx.stroke();
  ctx.fillStyle = A.gold; ctx.beginPath(); ctx.arc(ax, ay, lw * 1.4, 0, TAU); ctx.fill(); ctx.strokeStyle = A.goldDark; ctx.lineWidth = lw * .5; ctx.beginPath(); ctx.arc(b.x, b.y, F.sunR * s * 1.45, 0, TAU); ctx.stroke(); // its collar on the blade; the ring it holds the sun in
  ctx.strokeStyle = A.gold; ctx.lineWidth = lw * .3; ctx.stroke(); ctx.lineCap = "butt"; ctx.globalAlpha /= Math.max(.02, S.k);
}
function drawSun(ctx, S, s, t, stall, two, dim) {
  if (!(S.k > .02)) return; const P = scr(S.x, S.y, S.z), r = F.sunR * s * (two ? .85 : 1) * (.4 + .6 * S.k), fl = stall > 0 ? .5 + .5 * Math.abs(Math.sin(t * 22)) : 1, k = S.k * dim * fl;
  ctx.fillStyle = rp(GLOW, .14 * k); ctx.beginPath(); ctx.arc(P.x, P.y, r * 3.6, 0, TAU); ctx.fill();
  ctx.fillStyle = rp(GLOW, .3 * k); ctx.beginPath(); ctx.arc(P.x, P.y, r * 2, 0, TAU); ctx.fill();
  ctx.strokeStyle = stall > 0 ? A.stall : A.corona; ctx.lineWidth = Math.max(1, s * .04); ctx.globalAlpha *= Math.max(.05, k); // the corona's flares
  ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = i * TAU / 10 + t * (two ? -.8 : .8), L = 1.75 + .3 * Math.sin(t * 5 + i); ctx.moveTo(P.x + Math.cos(a) * r * 1.25, P.y + Math.sin(a) * r * 1.25); ctx.lineTo(P.x + Math.cos(a) * r * L, P.y + Math.sin(a) * r * L); } ctx.stroke();
  ctx.fillStyle = A.rim; ctx.beginPath(); ctx.arc(P.x, P.y, r * 1.18, 0, TAU); ctx.fill(); // a dark ember rim, so it reads on pale sand
  ctx.fillStyle = stall > 0 ? A.stall : two ? A.sun2 : A.sun; ctx.beginPath(); ctx.arc(P.x, P.y, r, 0, TAU); ctx.fill();
  ctx.fillStyle = A.sunHot; ctx.beginPath(); ctx.arc(P.x - r * .2, P.y - r * .2, r * .45, 0, TAU); ctx.fill(); ctx.globalAlpha /= Math.max(.05, k);
}
// ---------------------------------------------------------------- the blade
// A tapered body along the axis foot -> mid -> top, its two faces (the lit and the shade) split down the spine; its gold seam and hour
// notches; its cracks (one more each tier), glowing red with its rage; its gold collar where it meets the dial.
function drawBlade(ctx, P, s, t, quiet) {
  const a = scr(P.x, P.y, P.footZ), ax = a.x, ay = a.y, m = scr(P.midX, P.midY, P.midZ), mx = m.x, my = m.y, b = scr(P.topX, P.topY, P.topZ), bx = b.x, by = b.y;
  let dx = bx - ax, dy = by - ay; const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L; const nx = -dy, ny = dx; // the screen's across
  const w0 = F.foot * s * .5, w1 = F.mid * s * .5, w2 = F.tip * s * .5, lw = Math.max(1, s * .03), pulse = quiet ? .8 : .55 + .45 * Math.abs(Math.sin(t * Math.PI * U.rage.pulse / 2));
  // its gold collar, a short band the blade is seated in (GNOMON_SEAT.collar): the blade's faces run down behind the band's front, so its
  // foot is hidden, never cut off; first the band's top and its shade inside, under the blade
  const C = GNOMON_SEAT.collar, R = w0 * C.r, hc = s * C.h, cyT = ay - hc, cyM = ay - hc * C.tuck, th = Math.acos(Math.min(1, w0 / R)), dep = cyM + R - ay;
  ctx.fillStyle = A.gold; ctx.beginPath(); ctx.arc(ax, cyT, R, 0, TAU); ctx.fill(); ctx.fillStyle = A.goldDark; ctx.beginPath(); ctx.arc(ax, cyT, R * C.hole, 0, TAU); ctx.fill(); ctx.fillStyle = rp(SHADE, C.holeK); ctx.fill();
  // a soft dark halo so it reads against any ground (faint: it should sit in the scene, not float over it)
  ctx.strokeStyle = rp(SHADE, C.halo); ctx.lineWidth = w0 * .45; ctx.lineJoin = "round"; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(mx, my); ctx.lineTo(bx, by); ctx.stroke();
  const fx0 = ax - w0, fy0 = cyM + R * Math.sin(th), fx1 = ax + w0, fy1 = fy0; // the foot's corners and its bottom: an arc down the middle of the band, behind its front
  // the shade face (right of the spine) then the lit face (left: the light is from the north-west), then the lit bevel
  ctx.fillStyle = A.dark; ctx.beginPath(); ctx.moveTo(ax, ay + dep); ctx.arc(ax, cyM, R, Math.PI / 2, th, true); ctx.lineTo(mx + nx * w1, my + ny * w1); ctx.lineTo(bx + nx * w2, by + ny * w2); ctx.lineTo(bx, by - lw); ctx.lineTo(mx, my); ctx.closePath(); ctx.fill();
  ctx.fillStyle = A.lit; ctx.beginPath(); ctx.moveTo(ax, ay + dep); ctx.arc(ax, cyM, R, Math.PI / 2, Math.PI - th); ctx.lineTo(mx - nx * w1, my - ny * w1); ctx.lineTo(bx - nx * w2, by - ny * w2); ctx.lineTo(bx, by - lw); ctx.lineTo(mx, my); ctx.closePath(); ctx.fill();
  ctx.fillStyle = A.mid; ctx.beginPath(); ctx.moveTo(ax - w0 * .35, ay + dep - s * .05); ctx.lineTo(mx - nx * w1 * .35, my - ny * w1 * .35); ctx.lineTo(bx, by); ctx.lineTo(mx, my); ctx.lineTo(ax, ay + dep); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = A.edge; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(fx0, fy0); ctx.lineTo(mx - nx * w1, my - ny * w1); ctx.lineTo(bx - nx * w2, by - ny * w2); ctx.lineTo(bx, by - lw); ctx.lineTo(bx + nx * w2, by + ny * w2); ctx.lineTo(mx + nx * w1, my + ny * w1); ctx.lineTo(fx1, fy1); ctx.stroke();
  ctx.strokeStyle = A.litEdge; ctx.lineWidth = Math.max(1, s * .04); ctx.beginPath(); ctx.moveTo(fx0 + nx * w0 * .04, fy0 + ny * w0 * .04); ctx.lineTo(mx - nx * w1 * .96, my - ny * w1 * .96); ctx.lineTo(bx - nx * w2, by - ny * w2); ctx.stroke(); // the lit edge
  // the gold seam down its spine (red-hot in its rage), and the hour notches across the lit face
  ctx.strokeStyle = A.seam; ctx.lineWidth = Math.max(1.5, s * .05); ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(mx, my); ctx.lineTo(bx, by); ctx.stroke();
  if (P.rage > .02) { ctx.strokeStyle = rp(RED, P.rage * pulse); ctx.lineWidth = Math.max(1.5, s * .07); ctx.stroke(); }
  const glow = quiet ? .75 : .6 + .3 * Math.sin(t * 1.4); ctx.strokeStyle = rp(NOTCH, glow); ctx.lineWidth = Math.max(1, s * .05); ctx.beginPath();
  for (let i = 1; i <= GNOMON_VIEW.notches; i++) { const f = i / (GNOMON_VIEW.notches + 1), px = ax + (bx - ax) * f, py = ay + (by - ay) * f, w = (w0 + (w2 - w0) * f) * .8, long = i % 3 === 0 ? 1 : .55; ctx.moveTo(px - nx * w * .12, py - ny * w * .12); ctx.lineTo(px - nx * w * long, py - ny * w * long); } ctx.stroke();
  // its cracks: one a tier, dark fissures that glow red while it rages
  const nc = Math.min(GNOMON_VIEW.cracks, P.tier + (P.tier >= 4 ? 1 : 0));
  for (let c = 0; c < nc; c++) { const C = CRACKS[c]; ctx.beginPath(); for (let j = 0; j < 3; j++) { const f = C[j * 2], o = C[j * 2 + 1], w = w0 + (w2 - w0) * f, px = ax + (bx - ax) * f + nx * w * o, py = ay + (by - ay) * f + ny * w * o; if (j) ctx.lineTo(px, py); else ctx.moveTo(px, py); }
    ctx.strokeStyle = A.edge; ctx.lineWidth = Math.max(1.2, s * .05); ctx.stroke(); ctx.strokeStyle = P.rage > .02 ? rp(RED, .35 + .65 * P.rage * pulse) : rp(NOTCH, .3); ctx.lineWidth = Math.max(1, s * .022); ctx.stroke(); }
  // its foot in shade where it enters the collar (bands of shadow up from the band, fading)
  ctx.lineCap = "butt"; for (let i = 0; i < C.aoBands; i++) { const f0 = C.ao * i / C.aoBands, f1 = C.ao * (i + 1) / C.aoBands, wd = 2 * (w0 + (w1 - w0) * (f0 + f1) / 2 / F.shaft) * .98;
    ctx.strokeStyle = rp(SHADE, C.aoK * (1 - i / C.aoBands)); ctx.lineWidth = wd; ctx.beginPath(); ctx.moveTo(ax + (mx - ax) * f0, (i ? ay : cyM) + (my - ay) * f0); ctx.lineTo(ax + (mx - ax) * f1, ay + (my - ay) * f1); ctx.stroke(); }
  // the collar's front: the band between its top's front arc and its foot's, shaded left to right, a dark seam where the blade enters,
  // a lit lip along its upper left and a dark line where it sits on the drum
  ctx.fillStyle = A.gold; ctx.beginPath(); ctx.arc(ax, ay, R, 0, Math.PI); ctx.lineTo(ax - R, cyT); ctx.arc(ax, cyT, R, Math.PI, 0, true); ctx.closePath(); ctx.fill();
  ctx.fillStyle = A.goldDark; ctx.beginPath(); ctx.arc(ax, ay, R, 0, Math.PI * .45); ctx.lineTo(ax + R * Math.cos(Math.PI * .45), cyT + R * Math.sin(Math.PI * .45)); ctx.arc(ax, cyT, R, Math.PI * .45, 0, true); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = rp(SHADE, .55); ctx.lineWidth = Math.max(1, s * .05); ctx.beginPath(); ctx.arc(ax, cyT, R, .12, Math.PI - .12); ctx.stroke();
  ctx.strokeStyle = A.goldLit; ctx.lineWidth = Math.max(1, s * .045); ctx.beginPath(); ctx.arc(ax, cyT + s * .03, R, Math.PI * .55, Math.PI * .92); ctx.stroke();
  ctx.strokeStyle = A.brassDark; ctx.lineWidth = Math.max(1, s * .04); ctx.beginPath(); ctx.arc(ax, ay, R, .05, Math.PI - .05); ctx.stroke();
}
// ---------------------------------------------------------------- the master's hand
// A vast porcelain hand, palm down, coming out of the sky (only its lower part when high: the rest is off the top of the screen), its
// knuckles banded in gold; righting, it rises along the blade.
function drawHand(ctx, P, s, t) {
  const H = P.hand; if (!(H.k > .01)) return; const c = scr(H.x, H.y, H.z), x = c.x, y = c.y, pw = F.palm * s * .5, fl = F.finger * s * .5, spread = .55 + .45 * Math.min(1, H.k * 1.3), lw = Math.max(1.5, s * .05);
  ctx.save(); ctx.globalAlpha *= Math.min(1, H.k * 2.5); ctx.lineJoin = "round";
  // the forearm, rising off the top of the screen, and its gold cuff
  ctx.fillStyle = A.handLine; ctx.fillRect(x - pw * .62 - lw, y - s * 40, pw * 1.24 + lw * 2, s * 40); ctx.fillStyle = A.handDark; ctx.fillRect(x - pw * .62, y - s * 40, pw * 1.24, s * 40); ctx.fillStyle = A.hand; ctx.fillRect(x - pw * .5, y - s * 40, pw * .62, s * 40);
  ctx.fillStyle = A.handBand; ctx.fillRect(x - pw * .7, y - pw * .95, pw * 1.4, pw * .3); ctx.fillStyle = A.goldLit; ctx.fillRect(x - pw * .7, y - pw * .95, pw * 1.4, pw * .08);
  // the hand itself, turned so its fingers reach toward the blade
  ctx.translate(x, y); ctx.rotate(Math.atan2(Math.sin(H.yaw), Math.cos(H.yaw)) + Math.PI / 2); // its fingers along -y, toward the blade
  const finger = (ang, len, wd) => { const ex = Math.sin(ang) * len, ey = -pw * .55 - Math.cos(ang) * len;
    ctx.strokeStyle = A.handLine; ctx.lineCap = "round"; ctx.lineWidth = wd + lw * 2; ctx.beginPath(); ctx.moveTo(Math.sin(ang) * pw * .45, -pw * .45); ctx.lineTo(ex, ey); ctx.stroke();
    ctx.strokeStyle = A.hand; ctx.lineWidth = wd; ctx.stroke(); ctx.strokeStyle = A.handLit; ctx.lineWidth = wd * .3; ctx.beginPath(); ctx.moveTo(Math.sin(ang) * pw * .45 - wd * .2, -pw * .45); ctx.lineTo(ex - wd * .2, ey); ctx.stroke();
    ctx.fillStyle = A.handBand; ctx.beginPath(); ctx.arc(Math.sin(ang) * (pw * .45 + len * .45), -pw * .5 - Math.cos(ang) * len * .45, wd * .42, 0, TAU); ctx.fill(); ctx.lineCap = "butt"; };
  ctx.fillStyle = A.handLine; ctx.beginPath(); ctx.ellipse(0, 0, pw * 1.02 + lw, pw * .92 + lw, 0, 0, TAU); ctx.fill(); // the palm's outline, then its back
  for (let k = 0; k < 4; k++) finger((k - 1.5) * .32 * spread, fl * (k === 1 || k === 2 ? 1 : .82), pw * .34);
  finger(-1.45 * spread, fl * .62, pw * .36); // the thumb
  ctx.fillStyle = A.handDark; ctx.beginPath(); ctx.ellipse(0, 0, pw, pw * .9, 0, 0, TAU); ctx.fill(); ctx.fillStyle = A.hand; ctx.beginPath(); ctx.ellipse(-pw * .1, -pw * .08, pw * .86, pw * .76, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = A.handLit; ctx.beginPath(); ctx.ellipse(-pw * .3, -pw * .25, pw * .35, pw * .25, -.4, 0, TAU); ctx.fill();
  ctx.strokeStyle = A.handBand; ctx.lineWidth = lw * 1.4; ctx.beginPath(); ctx.arc(0, 0, pw * .62, -Math.PI * .85, -Math.PI * .15); ctx.stroke(); // a gold band across the knuckles
  ctx.restore();
}

// ---------------------------------------------------------------- an hour stone, and its glyph
// The glyph of hour `i` at (x, y), `r` across, in `col`: lightning, fire, lava, frost, wind, swords, fuses, clockwork, the guardian's crown.
function glyph(ctx, kind, x, y, r) {
  ctx.beginPath();
  if (kind === "lightning") { ctx.moveTo(x + r * .2, y - r); ctx.lineTo(x - r * .35, y + r * .05); ctx.lineTo(x + r * .2, y + r * .05); ctx.lineTo(x - r * .25, y + r); }
  else if (kind === "fire") { ctx.moveTo(x, y - r); ctx.quadraticCurveTo(x + r * .9, y + r * .1, x, y + r); ctx.quadraticCurveTo(x - r * .9, y + r * .1, x, y - r); }
  else if (kind === "lava") { ctx.moveTo(x - r * .8, y + r * .5); ctx.quadraticCurveTo(x, y - r * .2, x + r * .8, y + r * .5); ctx.moveTo(x, y - r); ctx.lineTo(x, y); }
  else if (kind === "ice") { for (let k = 0; k < 3; k++) { const a = k * Math.PI / 3; ctx.moveTo(x - Math.cos(a) * r, y - Math.sin(a) * r); ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } }
  else if (kind === "wind") { ctx.moveTo(x - r, y - r * .35); ctx.quadraticCurveTo(x + r * .6, y - r * .9, x + r * .5, y - r * .2); ctx.moveTo(x - r, y + r * .35); ctx.quadraticCurveTo(x + r, y - r * .1, x + r * .7, y + r * .6); }
  else if (kind === "swords") { ctx.moveTo(x - r, y - r); ctx.lineTo(x + r, y + r); ctx.moveTo(x + r, y - r); ctx.lineTo(x - r, y + r); ctx.moveTo(x - r * .6, y + r * .2); ctx.lineTo(x - r * .2, y + r * .6); }
  else if (kind === "grenades") { ctx.arc(x, y + r * .2, r * .7, 0, TAU); ctx.moveTo(x + r * .4, y - r * .4); ctx.lineTo(x + r * .8, y - r); }
  else if (kind === "clockwork") { ctx.arc(x, y, r * .6, 0, TAU); for (let k = 0; k < 6; k++) { const a = k * TAU / 6; ctx.moveTo(x + Math.cos(a) * r * .6, y + Math.sin(a) * r * .6); ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } }
  else { ctx.moveTo(x - r, y + r * .6); ctx.lineTo(x - r, y - r * .4); ctx.lineTo(x - r * .4, y + r * .1); ctx.lineTo(x, y - r); ctx.lineTo(x + r * .4, y + r * .1); ctx.lineTo(x + r, y - r * .4); ctx.lineTo(x + r, y + r * .6); ctx.closePath(); } // the guardian's crown
  ctx.stroke();
}
// A standing hour stone: a tall sandstone monolith with a bronze cap, its hour's glyph lit on its face (brighter flaring, haloed as the
// hour now, red-rimmed when its stones go disorganised); broken, a dark stump. Or its footprint only.
function drawStone(ctx, q, i, s, t, quiet, foot, wild, rage) {
  const P = scr(q.x, q.y, 0), x = P.x, y = P.y, w = F.stoneW * s * .5, h = (q.broken ? F.stoneH * .35 : F.stoneH) * s * ZK;
  ctx.fillStyle = "rgba(20,14,10,.38)"; ctx.beginPath(); ctx.ellipse(x + w * .3, y, w * 1.5, w * .6, 0, 0, TAU); ctx.fill(); if (foot) { if (!q.broken) { ctx.strokeStyle = rp(HOUR_RAMP[i], q.hour ? .9 : .45); ctx.lineWidth = Math.max(1, s * .05); ctx.beginPath(); ctx.ellipse(x, y, w * 1.3, w * .55, 0, 0, TAU); ctx.stroke(); } return; }
  const pulse = quiet ? .8 : .5 + .5 * Math.abs(Math.sin(t * Math.PI * U.rage.pulse / 2 + i * .7));
  if (q.hour && !q.broken) { ctx.fillStyle = rp(HOUR_RAMP[i], .22 + (quiet ? 0 : .08 * Math.sin(t * 4))); ctx.beginPath(); ctx.ellipse(x, y - h * .5, w * 2.6, h * .8, 0, 0, TAU); ctx.fill(); } // the hour now
  // its body: the shade face, the lit face, a dark band where the hour is cut
  ctx.fillStyle = A.stoneDark; ctx.fillRect(x - w, y - h, w * 2, h); ctx.fillStyle = A.stone; ctx.fillRect(x - w, y - h, w * 1.05, h);
  if (q.broken) { ctx.fillStyle = A.dead; ctx.beginPath(); ctx.moveTo(x - w, y - h); ctx.lineTo(x - w * .3, y - h * 1.5); ctx.lineTo(x + w * .2, y - h * .9); ctx.lineTo(x + w * .6, y - h * 1.3); ctx.lineTo(x + w, y - h); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = A.crack; ctx.lineWidth = Math.max(1, s * .03); ctx.beginPath(); ctx.moveTo(x - w * .6, y - h); ctx.lineTo(x - w * .1, y - h * .4); ctx.stroke(); return; }
  // its bronze cap (a shallow pyramid)
  ctx.fillStyle = A.cap; ctx.beginPath(); ctx.moveTo(x - w * 1.12, y - h); ctx.lineTo(x, y - h - w * .9); ctx.lineTo(x + w * 1.12, y - h); ctx.closePath(); ctx.fill(); ctx.fillStyle = A.capLit; ctx.beginPath(); ctx.moveTo(x - w * 1.12, y - h); ctx.lineTo(x, y - h - w * .9); ctx.lineTo(x - w * .05, y - h); ctx.closePath(); ctx.fill();
  ctx.fillStyle = A.band; ctx.fillRect(x - w * .78, y - h * .8, w * 1.56, h * .5);
  const k = q.flare ? (quiet ? 1 : .75 + .25 * Math.sin(t * 18)) : q.hour ? .95 : .6;
  if (q.flare) { ctx.fillStyle = rp(HOUR_RAMP[i], .4); ctx.beginPath(); ctx.arc(x, y - h * .55, w * 2.6, 0, TAU); ctx.fill(); }
  ctx.strokeStyle = rp(HOUR_RAMP[i], k); ctx.lineWidth = Math.max(1.5, s * .065); ctx.lineCap = "round"; glyph(ctx, HOURS[i], x, y - h * .55, w * .55); ctx.lineCap = "butt";
  // disorganised: its rim pulses red
  if (wild) { ctx.strokeStyle = rp(RED, .3 + .6 * pulse * Math.max(.4, rage)); ctx.lineWidth = Math.max(1.5, s * .06); ctx.strokeRect(x - w, y - h, w * 2, h); }
}
// ---------------------------------------------------------------- the clockwork: a walker (a brass barrel on two legs, a cog on its back, a jabbing arm) or the guardian (taller, a crowned shield of brass)
function drawBot(ctx, q, s, t, quiet, foot) {
  const P = scr(q.x, q.y, 0), x = P.x, y = P.y, g = q.kind === 1, sz = (g ? F.guard : F.bot) * s, h = sz * (g ? 2 : 1.6), sw = quiet ? 0 : Math.sin(q.step * 6) * sz * .18;
  ctx.fillStyle = "rgba(20,14,10,.4)"; ctx.beginPath(); ctx.ellipse(x, y, sz * .75, sz * .3, 0, 0, TAU); ctx.fill(); if (foot) return;
  ctx.fillStyle = A.brassDark; ctx.fillRect(x - sz * .32 + sw, y - h * .35, sz * .16, h * .35); ctx.fillRect(x + sz * .16 - sw, y - h * .35, sz * .16, h * .35); // legs
  ctx.fillStyle = A.brass; ctx.beginPath(); ctx.ellipse(x, y - h * .62, sz * .5, h * .34, 0, 0, TAU); ctx.fill(); ctx.fillStyle = A.brassLit; ctx.beginPath(); ctx.ellipse(x - sz * .15, y - h * .68, sz * .2, h * .22, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = A.brassDark; ctx.lineWidth = Math.max(1, s * .03); ctx.beginPath(); ctx.ellipse(x, y - h * .62, sz * .5, h * .34, 0, 0, TAU); ctx.stroke();
  const ca = quiet ? 0 : t * (g ? 2 : 4); ctx.strokeStyle = A.cog; ctx.lineWidth = Math.max(1, s * .035); ctx.beginPath(); ctx.arc(x, y - h * .62, sz * .22, 0, TAU); for (let k = 0; k < 6; k++) { const a = ca + k * TAU / 6; ctx.moveTo(x + Math.cos(a) * sz * .22, y - h * .62 + Math.sin(a) * sz * .22); ctx.lineTo(x + Math.cos(a) * sz * .32, y - h * .62 + Math.sin(a) * sz * .32); } ctx.stroke();
  const ax = Math.cos(q.face) * sz * (q.wind ? .3 : .75), ay = Math.sin(q.face) * sz * .4; ctx.strokeStyle = A.brassDark; ctx.lineWidth = Math.max(2, s * .08); ctx.beginPath(); ctx.moveTo(x, y - h * .62); ctx.lineTo(x + ax, y - h * .55 + ay); ctx.stroke(); // its arm (drawn back as it winds up)
  if (q.wind) { ctx.fillStyle = rp(RED, .6); ctx.beginPath(); ctx.arc(x, y - h * .95, sz * .12, 0, TAU); ctx.fill(); }
  if (g) { ctx.fillStyle = A.brassLit; ctx.beginPath(); ctx.moveTo(x - sz * .35, y - h * .92); ctx.lineTo(x - sz * .35, y - h * 1.08); ctx.lineTo(x - sz * .12, y - h * .98); ctx.lineTo(x, y - h * 1.12); ctx.lineTo(x + sz * .12, y - h * .98); ctx.lineTo(x + sz * .35, y - h * 1.08); ctx.lineTo(x + sz * .35, y - h * .92); ctx.closePath(); ctx.fill(); }
  else { ctx.fillStyle = A.cog; ctx.beginPath(); ctx.arc(x, y - h * .98, sz * .1, 0, TAU); ctx.fill(); } // its lamp eye
}

// ---------------------------------------------------------------- the body
export function drawGnomon(ctx, e, s, now, ox = 0, oy = 0, pres = null) {
  if (!isGnomon(e)) return false;
  const quiet = !!(pres?.reduceMotion || pres?.safeMode), t = quiet ? 0 : now / 1000, portrait = !Number.isFinite(e.gnoSunA) || !Number.isFinite(e.gnoLeanA), src = portrait ? PORTRAIT_SRC(e) : e;
  const alpha = (e.fleeFade != null ? Math.max(0, Math.min(1, e.fleeFade)) : 1) * (1 - .55 * Math.max(0, Math.min(1, Number(e.gnoOver) || 0))); if (!(alpha > .01)) return false;
  S_ = portrait ? s * GNOMON_VIEW.portrait : s; OX = ox + (portrait ? (Number(e.x) + .5) * s * (1 - GNOMON_VIEW.portrait) : 0); OY = oy + (portrait ? (Number(e.y) + .5) * s * (1 - GNOMON_VIEW.portrait) : 0);
  gnomonPose(src, t, POSE); const sc = S_;
  ctx.save(); ctx.globalAlpha *= alpha;
  const dim = 1 - .7 * POSE.hide, dark = POSE.dark;
  if (portrait) { const d = scr(POSE.x, POSE.y, 0); ctx.fillStyle = A.dial; ctx.beginPath(); ctx.ellipse(d.x, d.y, F.plinth * sc * .5, F.plinth * sc * .5 * .7, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = A.dialRimLit; ctx.lineWidth = Math.max(1, sc * .12); ctx.stroke();
    const ring = 3.4; for (let i = 0; i < 12; i++) { const a = -Math.PI / 2 + i * TAU / 12; const q = POSE.stones[i]; q.x = POSE.x + Math.cos(a) * ring; q.y = POSE.y + Math.sin(a) * ring * .7; q.broken = false; q.hour = i === 1; if (q.y < POSE.y) drawStone(ctx, q, i, sc, t, quiet, false, false, 0); } }
  // the suns (and their arms) behind the blade (north of its foot) first, the rest after it
  for (let i = 0; i < 2; i++) if (POSE.sun[i].y < POSE.y) { drawArm(ctx, POSE, POSE.sun[i], sc, i === 1); drawSun(ctx, POSE.sun[i], sc, t, POSE.stall, i === 1, dim); }
  drawBlade(ctx, POSE, sc, t, quiet);
  if (dark > .05) { ctx.globalAlpha *= .4 * dark; ctx.fillStyle = A.dark; const b = scr(POSE.midX, POSE.midY, POSE.midZ); ctx.beginPath(); ctx.ellipse(b.x, b.y, sc * 2, sc * 5, 0, 0, TAU); ctx.fill(); ctx.globalAlpha /= .4 * dark; }
  for (let i = 0; i < 2; i++) if (POSE.sun[i].y >= POSE.y) { drawArm(ctx, POSE, POSE.sun[i], sc, i === 1); drawSun(ctx, POSE.sun[i], sc, t, POSE.stall, i === 1, dim); }
  if (portrait) for (let i = 0; i < 12; i++) { const q = POSE.stones[i]; if (q.y >= POSE.y) drawStone(ctx, q, i, sc, t, quiet, false, false, 0); }
  ctx.restore();
  if (!portrait) { ctx.save(); drawHand(ctx, POSE, sc, t); ctx.restore(); } // the hand is never see-through
  return true;
}

// The plinth, the stone drum the blade stands in (the Standard View): a soft contact shadow on the dial round its foot (down and right,
// away from the north-west light), its side lit on the left and shaded to the right, its top in the dial's stone with the light's
// lift toward the north-west, a bronze lip lit along its upper-left arc only, its hour marks, and the socket's shade round the collar
// so the blade and drum read as one carved piece. Its numbers: GNOMON_SEAT.
export const GNOMON_SEAT = Object.freeze({ collar: Object.freeze({ r: 1.12, h: .5, tuck: .5, hole: .93, holeK: .3, halo: .12, ao: .16, aoBands: 4, aoK: .34 }), ao: Object.freeze([[1.16, .1, .1], [1.07, .16, .06], [1.01, .22, .03]]), side: Object.freeze([.5, .62, .78]), socket: 1.5, socketK: .2, rim: .07, lip: .045 });
const SIDE_G = { key: "", ctx: null, g: null }; // one cached gradient for the drum's side (rebuilt when the dial moves or the canvas changes)
function drawPlinth(ctx, cx, cy, pr, dz, s, P, pulse) {
  const G = GNOMON_SEAT, top = cy - dz;
  for (const [r, k, o] of G.ao) { ctx.fillStyle = rp(SHADE, k); ctx.beginPath(); ctx.arc(cx + pr * o * .6, cy + pr * o, pr * r, 0, TAU); ctx.fill(); } // its contact shadow
  const key = `${cx}|${pr}`; if ((SIDE_G.key !== key || SIDE_G.ctx !== ctx) && typeof ctx.createLinearGradient === "function") { const g = ctx.createLinearGradient(cx - pr, 0, cx + pr, 0); SIDE_G.key = key; SIDE_G.ctx = ctx; SIDE_G.g = null; if (g && typeof g.addColorStop === "function") { g.addColorStop(0, A.dial); g.addColorStop(G.side[0], A.dialDark); g.addColorStop(G.side[1], A.plinthSide); g.addColorStop(G.side[2], A.plinthDeep); g.addColorStop(1, A.plinthDeep); SIDE_G.g = g; } }
  ctx.fillStyle = SIDE_G.g || A.dialDark; ctx.beginPath(); ctx.arc(cx, cy, pr, 0, Math.PI); ctx.lineTo(cx - pr, top); ctx.lineTo(cx + pr, top); ctx.closePath(); ctx.fill(); // its side
  ctx.strokeStyle = rp(SHADE, .35); ctx.lineWidth = Math.max(1, s * .04); ctx.beginPath(); ctx.arc(cx, cy, pr, .05, Math.PI - .05); ctx.stroke(); // where it meets the dial
  ctx.fillStyle = A.dial; ctx.beginPath(); ctx.arc(cx, top, pr, 0, TAU); ctx.fill(); ctx.fillStyle = A.dialLit; ctx.beginPath(); ctx.arc(cx - pr * .1, top - pr * .1, pr * .8, 0, TAU); ctx.fill(); // its top
  ctx.strokeStyle = P.rage > .02 ? rp(RED, .4 + .6 * P.rage * pulse) : A.dialRim; ctx.lineWidth = Math.max(1.5, s * G.rim); ctx.beginPath(); ctx.arc(cx, top, pr, 0, TAU); ctx.stroke(); // its bronze lip
  ctx.strokeStyle = A.dialRimLit; ctx.lineWidth = Math.max(1, s * G.lip); ctx.beginPath(); ctx.arc(cx, top - s * .02, pr - s * .03, Math.PI * .95, Math.PI * 1.75); ctx.stroke(); // lit along the upper left
  ctx.strokeStyle = A.dialRim; ctx.lineWidth = Math.max(1, s * .05); ctx.beginPath(); for (let i = 0; i < 12; i++) { const a = -Math.PI / 2 + i * TAU / 12; ctx.moveTo(cx + Math.cos(a) * pr * .66, top + Math.sin(a) * pr * .66); ctx.lineTo(cx + Math.cos(a) * pr * .84, top + Math.sin(a) * pr * .84); } ctx.stroke(); // its twelve hour marks
  const w0 = F.foot * s * .5; ctx.fillStyle = rp(SHADE, G.socketK); ctx.beginPath(); ctx.arc(cx + w0 * .12, top + w0 * .1, w0 * G.socket, 0, TAU); ctx.fill(); // the socket's shade round the collar
  if (P.dark > .02) { ctx.fillStyle = rp(DUSK, Math.min(.6, P.dark * .55)); ctx.beginPath(); ctx.arc(cx, top, pr, 0, TAU); ctx.fill(); } // Midnight's dark falls on it too
}
// ---------------------------------------------------------------- the ground
// `opts`: quiet (reduced motion), capture (Close View's floor: footprints only), player (her place, for the Umbra pips), size (the section's width).
export function drawGnomonGround(ctx, e, s, now, opts = {}) {
  if (!isGnomon(e) || !Number.isFinite(e.gnoSunA)) return; const quiet = !!opts.quiet, t = quiet ? 0 : now / 1000, lw = Math.max(1, s * .03), Fx = e.gnoFx, gx = (x) => (x + .5) * s, gy = (y) => (y + .6) * s;
  S_ = s; OX = 0; OY = 0; gnomonPose(e, t, GPOSE, Number(opts.size) || Number(e.gnoSize) || U.dial.size); const P = GPOSE, cx = gx(e.x), cy = gy(e.y), fade = e.fleeFade != null ? Math.max(0, Math.min(1, e.fleeFade)) : 1;
  const pulse = quiet ? .8 : .5 + .5 * Math.abs(Math.sin(t * Math.PI * U.rage.pulse / 2));
  ctx.save(); ctx.globalAlpha *= fade;
  // the dial, one paved disc: its kerb at the stones' ring (they stand on it), minute marks along the kerb, inlaid gold spokes from the
  // plinth to each stone (dead to a broken one, bright to the hour now), the sun's groove, and the plinth, a stone drum the blade stands on
  const R0 = U.dial.ring * s, pr = F.plinth * s * .5, dz = F.drum * ZK * s, live = !e.retreating && !e.fleeTo;
  const mask = opts.capture ? null : dialMask(opts.map, opts.lift, e.x, e.y, s, U.dial.ring + F.kerb); if (mask) { ctx.save(); ctx.clip(mask, "evenodd"); } // never over raised ground (GNOMON_DIAL_MASK)
  ctx.fillStyle = A.pave; ctx.beginPath(); ctx.arc(cx, cy, R0 + F.kerb * s, 0, TAU); ctx.fill();
  ctx.strokeStyle = A.kerbDark; ctx.lineWidth = s * .62; ctx.beginPath(); ctx.arc(cx, cy + s * .06, R0, 0, TAU); ctx.stroke(); ctx.strokeStyle = A.kerb; ctx.lineWidth = s * .5; ctx.beginPath(); ctx.arc(cx, cy, R0, 0, TAU); ctx.stroke();
  ctx.strokeStyle = A.kerbLit; ctx.lineWidth = Math.max(1, s * .05); ctx.beginPath(); ctx.arc(cx, cy, R0 - s * .25, 0, TAU); ctx.stroke();
  ctx.strokeStyle = A.dialRim; ctx.lineWidth = Math.max(1, s * .045); ctx.beginPath(); for (let i = 0; i < 60; i++) { if (i % 5 === 0) continue; const a = -Math.PI / 2 + i * TAU / 60; ctx.moveTo(cx + Math.cos(a) * (R0 - s * .14), cy + Math.sin(a) * (R0 - s * .14)); ctx.lineTo(cx + Math.cos(a) * (R0 + s * .14), cy + Math.sin(a) * (R0 + s * .14)); } ctx.stroke();
  if (live) for (let i = 0; i < 12; i++) { const q = P.stones[i], a = -Math.PI / 2 + i * TAU / 12, x0 = cx + Math.cos(a) * pr, y0 = cy + Math.sin(a) * pr, x1 = cx + Math.cos(a) * (R0 - s * .3), y1 = cy + Math.sin(a) * (R0 - s * .3);
    ctx.strokeStyle = A.inlayDark; ctx.lineWidth = Math.max(2, s * .12); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    ctx.strokeStyle = q.broken ? A.inlayDead : q.hour ? rp(HOUR_RAMP[i], .9) : A.inlay; ctx.lineWidth = Math.max(1.2, s * .055); ctx.stroke(); }
  ctx.strokeStyle = A.groove; ctx.lineWidth = Math.max(1, s * .05); ctx.beginPath(); ctx.arc(cx, cy, U.sun.orbit * s, 0, TAU); ctx.stroke(); // the sun's groove
  if (mask) ctx.restore();
  const run = e.gnoRun, mv = run?.move, ph = run?.phase;
  // Midnight's dark (and its keyhole of light)
  if (P.dark > .02) { const k = P.dark * (opts.capture ? 1.3 : 1); ctx.fillStyle = A.night; ctx.globalAlpha *= k; ctx.beginPath(); ctx.arc(cx, cy, U.midnight.radius * s, 0, TAU); ctx.fill(); ctx.globalAlpha /= k; } // Close View's floor shades what it captures: a little more there
  // its shadows: the long dark blade from the foot, away from each sun (Noon: a disc at its foot)
  if (!e.dead) for (let i = 0; i < 2; i++) { const k = (i ? P.two : 1) * (1 - P.noon) * (1 - P.hide); if (k < .03) continue; const a = (i ? P.sun2A : P.sunA) + Math.PI, dx = Math.cos(a), dy = Math.sin(a), Sh = U.shadow;
    const x0 = cx, y0 = cy, x1 = cx + dx * Sh.length * s, y1 = cy + dy * Sh.length * s;
    ctx.globalAlpha *= k; ctx.fillStyle = A.shadow; ctx.beginPath(); ctx.moveTo(x0 - dy * Sh.half0 * s, y0 + dx * Sh.half0 * s); ctx.lineTo(x1 - dy * Sh.half1 * s, y1 + dx * Sh.half1 * s); ctx.lineTo(x1 + dx * Sh.half1 * s * .9, y1 + dy * Sh.half1 * s * .9); ctx.lineTo(x1 + dy * Sh.half1 * s, y1 - dx * Sh.half1 * s); ctx.lineTo(x0 + dy * Sh.half0 * s, y0 - dx * Sh.half0 * s); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = A.shadowEdge; ctx.lineWidth = lw; ctx.stroke(); ctx.globalAlpha /= k; }
  if (mv === "gnoNoon" && ph === "windup") { ctx.fillStyle = A.shadow; ctx.beginPath(); ctx.arc(cx, cy, U.noon.radius * s * (.4 + .6 * P.noon), 0, TAU); ctx.fill(); }
  drawPlinth(ctx, cx, cy, pr, dz, s, P, pulse); // the drum, after the shadows: they fall from its foot and pass under it
  if (Fx && Array.isArray(Fx.zones)) {
    // the fire and the lava (under everything that moves)
    for (const z of Fx.zones) { if (!z.on) continue; const x = gx(z.x), y = gy(z.y), r = z.r * s, k = z.total > 0 ? 1 - z.warn / z.total : 1;
      if (z.warn > 0) { const R = z.kind === "ice" ? KIND_RAMP.ice : z.kind === "lava" ? KIND_RAMP.lava : KIND_RAMP.fire; ctx.fillStyle = rp(R, .12 + .25 * k); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.strokeStyle = rp(R, .6 + .4 * k); ctx.lineWidth = lw * 1.6; ctx.stroke();
        if (z.kind === "ice") { ctx.beginPath(); ctx.arc(x, y, r * (1.8 - .8 * k), 0, TAU); ctx.stroke(); } continue; }
      if (z.kind === "lava") { ctx.fillStyle = A.lavaCrust; ctx.beginPath(); ctx.arc(x, y, r * 1.08, 0, TAU); ctx.fill(); ctx.fillStyle = A.lava; ctx.beginPath(); ctx.arc(x, y, r * .9, 0, TAU); ctx.fill(); ctx.fillStyle = rp(KIND_RAMP.fire, .7 + (quiet ? 0 : .2 * Math.sin(t * 6 + z.x))); ctx.beginPath(); ctx.arc(x - r * .15, y - r * .1, r * .45, 0, TAU); ctx.fill(); }
      else { const fl = quiet ? 1 : 1 + .15 * Math.sin(t * 14 + z.x * 3); ctx.fillStyle = rp(KIND_RAMP.fire, .45); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.fillStyle = A.fire; ctx.beginPath(); ctx.moveTo(x - r * .6, y); ctx.quadraticCurveTo(x - r * .4, y - r * 1.3 * fl, x, y - r * 1.7 * fl); ctx.quadraticCurveTo(x + r * .4, y - r * 1.3 * fl, x + r * .6, y); ctx.closePath(); ctx.fill();
        ctx.fillStyle = A.fireHot; ctx.beginPath(); ctx.moveTo(x - r * .25, y); ctx.quadraticCurveTo(x, y - r * fl, x + r * .25, y); ctx.closePath(); ctx.fill(); } }
    // the lightning and the wind
    for (const b of Fx.beams) { if (!b.on) continue; const x = gx(b.x), y = gy(b.y), ca = Math.cos(b.a), sa = Math.sin(b.a), L = b.len * s, R = HOUR_RAMP[b.h] || KIND_RAMP.lightning;
      if (b.warn > 0) { const k = b.total > 0 ? 1 - b.warn / b.total : 1; ctx.save(); ctx.translate(x, y); ctx.rotate(b.a); ctx.fillStyle = k > .7 || opts.capture ? D.fillStrong : D.fill; ctx.fillRect(0, -b.half * s, L, b.half * 2 * s); ctx.fillStyle = rp(R, .25 + .35 * k); ctx.fillRect(0, -b.half * s * .35, L, b.half * s * .7);
        ctx.strokeStyle = k > .85 ? D.hot : D.edge; ctx.lineWidth = lw * 1.5; ctx.strokeRect(0, -b.half * s, L, b.half * 2 * s); ctx.fillStyle = rp(R, .5); ctx.fillRect(0, -b.half * s, L * k, b.half * 2 * s * .2); ctx.restore(); continue; } // its band, filling along as it comes
      if (b.kind === "lightning") { ctx.strokeStyle = A.scorch; ctx.lineWidth = s * b.half * 2.6; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + ca * L, y + sa * L); ctx.stroke(); ctx.strokeStyle = rp(KIND_RAMP.lightning, .55); ctx.lineWidth = s * b.half * 2.2; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + ca * L, y + sa * L); ctx.stroke(); ctx.strokeStyle = A.bolt2; ctx.lineWidth = Math.max(3, s * .2); ctx.beginPath(); ctx.moveTo(x, y);
        for (let k = 1; k <= 10; k++) { const f = k / 10, j = (k === 10 ? 0 : ((k * 7 + Math.floor(t * 20)) % 5 - 2) * s * .18); ctx.lineTo(x + ca * L * f - sa * j, y + sa * L * f + ca * j); } ctx.stroke(); }
      else { ctx.save(); ctx.translate(x, y); ctx.rotate(b.a); ctx.fillStyle = A.windDark; ctx.fillRect(0, -b.half * s, L, b.half * 2 * s); ctx.fillStyle = A.wind; ctx.fillRect(0, -b.half * s * .8, L, b.half * 1.6 * s); ctx.strokeStyle = A.windEdge; ctx.lineWidth = lw * 2; ctx.strokeRect(0, -b.half * s, L, b.half * 2 * s); ctx.strokeStyle = rp(KIND_RAMP.wind, .9); ctx.lineWidth = lw * 1.5; ctx.beginPath(); for (let k = 0; k < 6; k++) { const o = ((k * .37 + t * 2.2) % 1) * L, yy = ((k % 3) - 1) * b.half * s * .6; ctx.moveTo(o, yy); ctx.lineTo(o + s * 1.2, yy); } ctx.stroke(); ctx.restore(); } }
  }
  if (Fx) {
    for (const q of Fx.marks) { if (!q.on) continue; const k = q.total > 0 ? 1 - q.warn / q.total : 1, x = gx(q.x), y = gy(q.y);
      if (q.kind === "bite") { const r = q.r * s * (1 + 1.2 * (1 - k)); ctx.fillStyle = k > .7 ? D.fillStrong : D.fill; ctx.beginPath(); ctx.arc(x, y, q.r * s, 0, TAU); ctx.fill(); ctx.strokeStyle = rp(VIOLET, .9); ctx.lineWidth = lw * 2; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke(); ctx.strokeStyle = k > .85 ? D.hot : D.edge; ctx.lineWidth = lw; ctx.beginPath(); ctx.arc(x, y, q.r * s, 0, TAU); ctx.stroke(); }
      else if (q.kind === "disc" || q.kind === "tollWarn") { ctx.fillStyle = k > .7 ? D.fillStrong : D.fill; ctx.beginPath(); ctx.arc(x, y, q.r * s, 0, TAU); ctx.fill(); ctx.strokeStyle = k > .85 ? D.hot : D.edge; ctx.lineWidth = lw * 1.5; ctx.stroke(); ctx.beginPath(); ctx.arc(x, y, q.r * s * k, 0, TAU); ctx.stroke(); }
      else if (q.kind === "toll") { ctx.strokeStyle = rp(WHITE, .9); ctx.lineWidth = Math.max(3, s * HS.lava.radius * 0 + s * U.toll.band * .6); ctx.beginPath(); ctx.arc(x, y, q.r * s, 0, TAU); ctx.stroke(); ctx.strokeStyle = D.edge; ctx.lineWidth = lw * 2; ctx.stroke(); }
      else if (q.kind === "hand") { const r = q.r * s; ctx.fillStyle = rp(DUSK, .2 + .5 * k); ctx.beginPath(); ctx.ellipse(x, y, r * (.6 + .5 * k), r * (.45 + .4 * k), 0, 0, TAU); ctx.fill(); ctx.strokeStyle = k > .85 ? D.hot : D.edge; ctx.lineWidth = lw * 2; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke(); ctx.fillStyle = k > .7 ? D.fillStrong : D.fill; ctx.fill(); }
      else if (q.kind === "line") { const S = U.strike; ctx.save(); ctx.translate(x, y); ctx.rotate(q.a); ctx.fillStyle = k > .7 ? D.fillStrong : D.fill; ctx.fillRect(-.6 * s, -S.half * s, (q.r + .6) * s, S.half * 2 * s); ctx.strokeStyle = k > .85 ? D.hot : D.edge; ctx.lineWidth = lw * 1.5; ctx.strokeRect(-.6 * s, -S.half * s, (q.r + .6) * s, S.half * 2 * s); ctx.fillStyle = D.fill; ctx.fillRect(-.6 * s, -S.half * s, (q.r + .6) * s * k, S.half * 2 * s); ctx.restore(); }
      else if (q.kind === "hole") { const live = mv === "gnoMidnight" && ph === "active", r = q.r * s; ctx.fillStyle = opts.capture ? A.holeEdge : A.hole; ctx.globalAlpha *= live ? 1 : .5 + .5 * k; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.strokeStyle = A.holeEdge; ctx.lineWidth = lw * (opts.capture ? 3 : 1.5); ctx.stroke(); ctx.globalAlpha /= live ? 1 : .5 + .5 * k; } }
    for (const b of Fx.bolts) { if (!b.on) continue; const x = gx(b.x), y = gy(b.y);
      if (b.kind === 1) { const H = HS.grenades, k = Math.min(1, b.t / H.flight), z = b.t < H.flight ? Math.sin(k * Math.PI) * 2.4 * s : 0, tx = gx(b.tx), ty = gy(b.ty), fz = b.t >= H.flight ? (b.t - H.flight) / H.fuse : 0;
        ctx.fillStyle = D.fill; ctx.beginPath(); ctx.arc(tx, ty, H.radius * s, 0, TAU); ctx.fill(); ctx.strokeStyle = fz > .6 ? D.hot : D.edge; ctx.lineWidth = lw * 1.5; ctx.stroke(); ctx.beginPath(); ctx.arc(tx, ty, H.radius * s * (b.t >= H.flight ? fz : k * .3), 0, TAU); ctx.stroke(); // where it lands
        ctx.fillStyle = A.fuse; ctx.beginPath(); ctx.arc(x, y - z - s * .15, s * .2, 0, TAU); ctx.fill(); ctx.fillStyle = (quiet || Math.floor(t * 12) % 2) ? A.fuseLit : A.rage; ctx.beginPath(); ctx.arc(x + s * .1, y - z - s * .32, s * .07, 0, TAU); ctx.fill(); continue; }
      const m = Math.hypot(b.vx, b.vy) || 1, ux = b.vx / m, uy = b.vy / m; ctx.strokeStyle = rp(PALE, .45); ctx.lineWidth = s * .14; ctx.beginPath(); ctx.moveTo(x - ux * s * .9, y - uy * s * .9); ctx.lineTo(x, y); ctx.stroke(); // a sword: its blade and its gold guard
      ctx.fillStyle = A.bolt; ctx.strokeStyle = A.boltEdge; ctx.lineWidth = Math.max(1, s * .02); ctx.beginPath(); ctx.moveTo(x + ux * s * .45, y + uy * s * .45 - s * .2); ctx.lineTo(x - uy * s * .09, y + ux * s * .09 - s * .2); ctx.lineTo(x - ux * s * .25, y - uy * s * .25 - s * .2); ctx.lineTo(x + uy * s * .09, y - ux * s * .09 - s * .2); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = A.gold; ctx.lineWidth = Math.max(1.5, s * .05); ctx.beginPath(); ctx.moveTo(x - ux * s * .25 - uy * s * .14, y - uy * s * .25 + ux * s * .14 - s * .2); ctx.lineTo(x - ux * s * .25 + uy * s * .14, y - uy * s * .25 - ux * s * .14 - s * .2); ctx.stroke(); }
    for (const q of Fx.bursts) { if (!q.on) continue; const k = q.total > 0 ? q.t / q.total : 1, x = gx(q.x), y = gy(q.y), r = q.r * s * (.4 + .6 * k);
      if (q.kind === 5) { ctx.save(); ctx.translate(gx(e.x), gy(e.y)); ctx.rotate(q.a); ctx.fillStyle = rp(PALE, .6 * (1 - k)); ctx.fillRect(0, -s * (1.1 + 2 * k), U.strike.length * s, s * 2 * (1.1 + 2 * k)); ctx.restore(); continue; }
      if (q.kind === 13) { ctx.strokeStyle = rp(WHITE, 1 - k); ctx.lineWidth = s * .3 * (1 - k); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(q.a) * q.r * s, y + Math.sin(q.a) * q.r * s); ctx.stroke(); continue; }
      if (q.kind === 8 || q.kind === 6) { ctx.fillStyle = rp(q.kind === 8 ? WHITE : GLOW, .35 * (1 - k)); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }
      const R = q.h >= 0 && (q.kind === 3 || q.kind === 4 || q.kind === 7 || q.kind >= 9) ? HOUR_RAMP[q.h] : q.kind === 1 ? VIOLET : q.kind === 2 || q.kind === 8 ? WHITE : GLOW;
      ctx.strokeStyle = rp(R, 1 - k); ctx.lineWidth = lw * (q.kind === 6 || q.kind === 8 ? 4 : 2); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
      if (q.kind === 9 || q.kind === 10 || q.kind === 11) { ctx.fillStyle = rp(R, .45 * (1 - k)); ctx.fill(); } }
  }
  // the hour stones and the clockwork (standing; in Close View's floor, footprints only), back to front
  if (!e.retreating && !e.fleeTo) { for (let i = 0; i < 12; i++) if (P.stones[i].y < P.y) drawStone(ctx, P.stones[i], i, s, t, quiet, !!opts.capture, P.wild, P.rage);
    for (const q of P.bots) if (q.on) drawBot(ctx, q, s, t, quiet, !!opts.capture);
    for (let i = 0; i < 12; i++) if (P.stones[i].y >= P.y) drawStone(ctx, P.stones[i], i, s, t, quiet, !!opts.capture, P.wild, P.rage); }
  // the hand's shadow on the ground as it comes down
  if (P.hand.k > .01) { const H = P.hand, x = (H.x) * s, y = (H.y + .1) * s, r = F.palm * s * (.5 + .3 * H.k); ctx.fillStyle = rp(DUSK, .15 + .35 * H.k); ctx.beginPath(); ctx.ellipse(x, y, r, r * .6, 0, 0, TAU); ctx.fill(); }
  // her Umbra: five pips round her feet, filled as it counts
  const pl = opts.player, n = Number(e.gnoUmbra) || 0;
  if (pl && n > .05 && !e.dead) { const x = (pl.x + .5) * s, y = (pl.y + .95) * s; for (let i = 0; i < UMBRA.max; i++) { const a = Math.PI * (.15 + .7 * i / (UMBRA.max - 1)), px = x + Math.cos(a) * s * .55, py = y + Math.sin(a) * s * .22, f = Math.max(0, Math.min(1, n - i));
    ctx.fillStyle = A.umbraOff; ctx.beginPath(); ctx.arc(px, py, s * .09, 0, TAU); ctx.fill(); if (f > 0) { ctx.fillStyle = rp(VIOLET, .35 + .65 * f); ctx.beginPath(); ctx.arc(px, py, s * .09 * (.5 + .5 * f), 0, TAU); ctx.fill(); } } }
  ctx.restore();
}
// Hour Stone, its Echo: a small clock face round her feet, its hand turning through the twelve seconds and the arc it has swept lit,
// warm to white as her damage climbs; a flash as it falls back.
export function drawHourStone(ctx, S, s, now, quiet = false) {
  if (!S?.on) return; const x = (S.x + .5) * s, y = (S.y + .95) * s, k = Math.max(0, Math.min(1, hourStoneBonus(S.clock) / HOUR_STONE.max)), R = s * .62, ry = R * .42, a0 = -Math.PI / 2, a1 = a0 + TAU * (S.clock / HOUR_STONE.cycle);
  ctx.save(); ctx.translate(x, y); ctx.scale(1, ry / R);
  ctx.strokeStyle = A.band; ctx.lineWidth = Math.max(2, s * .1); ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke();
  ctx.strokeStyle = rp(k > .8 ? WHITE : NOTCH, .55 + .45 * k); ctx.lineWidth = Math.max(2, s * .07); ctx.beginPath(); ctx.arc(0, 0, R, a0, a1); ctx.stroke();
  ctx.strokeStyle = rp(NOTCH, .7); ctx.lineWidth = Math.max(1, s * .035); ctx.beginPath(); for (let i = 0; i < 12; i++) { const a = i * TAU / 12; ctx.moveTo(Math.cos(a) * R * .8, Math.sin(a) * R * .8); ctx.lineTo(Math.cos(a) * R * 1.12, Math.sin(a) * R * 1.12); } ctx.stroke();
  ctx.strokeStyle = A.sunHot; ctx.lineWidth = Math.max(1.5, s * .05); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a1) * R * 1.15, Math.sin(a1) * R * 1.15); ctx.stroke();
  if (S.clock < .25 && S.turns > 0 && !quiet) { ctx.fillStyle = rp(WHITE, .5 * (1 - S.clock / .25)); ctx.beginPath(); ctx.arc(0, 0, R * 1.4, 0, TAU); ctx.fill(); }
  ctx.restore();
}
export const gnomonHole = midnightHole;
