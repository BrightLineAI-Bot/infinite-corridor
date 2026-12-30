// The Blood Bus in the standard view (blood-bus.ts, blood-bus-hooks.ts). Three hooks from renderer.ts:
//   drawBloodBusGround(ctx, g, s, view, now, quiet)  world space, over the ground: the reddened water, the wake, the path ahead, the
//                                                    headlights' beams and the eruptions' and bursts' marks
//   drawBloodBusWorld(ctx, g, s, now, quiet)         world space, over the creatures: the bus (four segments, legs when it climbs,
//                                                    insect wings over a chasm, BLOOD in blood red on its side), the foes' blood
//                                                    shields and the bursts
//   drawBloodRain(ctx, g, w, h, s, now, quality, quiet)  screen space: the red haze and the blood rain (both views), and an edge mark
//                                                    pointing to the bus while it is off screen
// `quiet` (reduced motion or safe mode): nothing that moves on its own (no rain streaks, no flap, no pulse). Nothing is allocated
// per frame beyond the canvas calls themselves.
import { BLOOD_BUS, BLOOD_EMPOWER, SECTION, bloodWaterTile } from "./blood-bus.ts";
import { bloodBusView, bloodWaterShare } from "./blood-bus-hooks.ts";
import { LIFT_PER_LEVEL } from "./landscape.ts";
import { hypot2 } from "./close-view-mesh.ts";

export const BLOOD_BUS_ART = Object.freeze({
  yellow: "#f2c418", yellowDark: "#c99a0c", roof: "#f7d64a", glass: "#1b1d22", wheel: "#141414", trim: "#262626", letter: "#b0000f", letterEdge: "#3a0005",
  head: "rgba(255,244,200,", tail: "#d8180e", leg: "#3a0d10", wing: "rgba(217,228,210,.62)", wingVein: "rgba(90,40,40,.5)",
  water: "140,4,16", wake: "160,6,26", path: "#e0182a", shield: "224,24,42", rain: "rgba(196,10,28,.62)", haze: "110,0,10",
  height: 1.05, // the body's drawn height, tiles
  rainCount: Object.freeze({ full: 70, balanced: 40, low: 18 }), hazeAlpha: .17,
});
const A = BLOOD_BUS_ART, NSEG = BLOOD_BUS.body.segments;
const ORDER = new Int8Array(NSEG), DEPTH = new Float64Array(NSEG), WQ = new Float64Array(7);
const CORNER = new Float64Array(8);

export function drawBloodBusGround(ctx, g, s, view, now, quiet) {
  const R = bloodBusView(g); if (!R || g.area !== "overworld" || !g.map?.tiles) return;
  const map = g.map, W = map.width || SECTION, S = g.save?.bloodBus?.stain, ps = g.save?.playSeconds || 0, lift = (x, y) => ((map.tiles[Math.floor(y) * W + Math.floor(x)]?.elev) || 0) * LIFT_PER_LEVEL;
  ctx.save();
  if (S && S.rx === g.rx && S.ry === g.ry) { // the water's red: from the side it came in, spreading
    ctx.fillStyle = `rgb(${A.water})`;
    for (let y = Math.max(0, view.t); y < Math.min(view.b, SECTION); y++) for (let x = Math.max(0, view.l); x < Math.min(view.r, W); x++) { const t = map.tiles[y * W + x]; if (!bloodWaterTile(t)) continue;
      const k = bloodWaterShare(g.save, x, y, ps); if (k <= .02) continue; ctx.globalAlpha = k * BLOOD_BUS.water.alpha; ctx.fillRect(x * s, (y - lift(x, y)) * s, s + 1, s + 1); }
    ctx.globalAlpha = 1;
  }
  for (let i = 0; i < R.nWake; i++) { const age = ps - R.wake[i * 3 + 2], k = 1 - age / BLOOD_BUS.wake.life; if (k <= 0) continue; const x = R.wake[i * 3] - R.ox, y = R.wake[i * 3 + 1] - R.oy, r = (.5 + (1 - k)) * s;
    ctx.fillStyle = `rgba(${A.wake},${(.45 * k).toFixed(3)})`; ctx.beginPath(); ctx.ellipse(x * s, y * s, r, r * .55, R.yaw, 0, 6.2832); ctx.fill(); }
  if (R.on) {
    // the path ahead: a dashed red line with chevrons (its pulse held under reduced motion)
    const pulse = quiet ? .8 : .6 + .4 * Math.sin(now / 180);
    ctx.strokeStyle = A.path; ctx.globalAlpha = .75 * pulse; ctx.lineWidth = Math.max(2, s * .09); ctx.setLineDash([s * .35, s * .25]); ctx.beginPath();
    for (let i = 0; i < R.nPath; i++) { const x = R.path[i * 2] * s, y = (R.path[i * 2 + 1] - lift(R.path[i * 2], R.path[i * 2 + 1])) * s; if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
    ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
    // the headlights' beams
    if (R.wings < .5) { const c = Math.cos(R.yaw), sn = Math.sin(R.yaw), hx = R.head[0], hy = R.head[1] - R.segs[2] * LIFT_PER_LEVEL;
      for (let side = 1; side >= -1; side -= 2) { const bx = hx - sn * side * .42, by = hy + c * side * .42; ctx.fillStyle = `${A.head}${R.moving ? .28 : .16})`; ctx.beginPath();
        ctx.moveTo(bx * s, by * s); ctx.lineTo((bx + c * 4 - sn * side * .9 - sn * .5) * s, (by + sn * 4 + c * side * .9 + c * .5) * s); ctx.lineTo((bx + c * 4 - sn * side * .9 + sn * .5) * s, (by + sn * 4 + c * side * .9 - c * .5) * s); ctx.closePath(); ctx.fill(); } }
    ctx.fillStyle = "rgba(0,0,0,.28)"; for (let i = 0; i < NSEG; i++) { const x = R.segs[i * 4], y = R.segs[i * 4 + 1]; ctx.beginPath(); ctx.ellipse(x * s, (y - lift(x, y)) * s, BLOOD_BUS.body.seg * .6 * s, BLOOD_BUS.body.width * .55 * s, R.segs[i * 4 + 3], 0, 6.2832); ctx.fill(); }
  }
  const E = BLOOD_EMPOWER;
  for (const q of R.erupt) if (q.on && !q.burst) { const k = Math.min(1, q.t / q.warn), r = E.erupt.radius * s; ctx.strokeStyle = A.path; ctx.lineWidth = 2; ctx.globalAlpha = .5 + .5 * k; ctx.beginPath(); ctx.ellipse(q.x * s, q.y * s, r, r * .6, 0, 0, 6.2832); ctx.stroke();
    ctx.fillStyle = `rgba(${A.shield},${(.15 + .35 * k).toFixed(3)})`; ctx.beginPath(); ctx.ellipse(q.x * s, q.y * s, r * k, r * .6 * k, 0, 0, 6.2832); ctx.fill(); ctx.globalAlpha = 1; }
  for (const q of R.bursts) if (q.on && !q.burst) { const k = Math.min(1, q.t / E.burst.fuse), r = E.burst.radius * s * (.5 + .5 * k); ctx.strokeStyle = A.path; ctx.lineWidth = 2.5; ctx.globalAlpha = .6 + .4 * k; ctx.beginPath(); ctx.ellipse(q.x * s, q.y * s, r, r * .6, 0, 0, 6.2832); ctx.stroke(); ctx.globalAlpha = 1; }
  ctx.restore();
}

// One segment, drawn from its footprint: the faces toward the viewer (the south-facing ones), then the roof.
function segment(ctx, s, R, i, quiet, now) {
  const o = i * 4, x = R.segs[o], y = R.segs[o + 1], yaw = R.segs[o + 3], up = R.segs[o + 2] * LIFT_PER_LEVEL, hgt = A.height + (i === 0 ? 0 : 0);
  const c = Math.cos(yaw), sn = Math.sin(yaw), hl = BLOOD_BUS.body.seg / 2 + (R.climb < .1 ? .015 : 0), hw = BLOOD_BUS.body.width / 2;
  // corners: front-left, front-right, back-right, back-left (left = -side)
  CORNER[0] = x + c * hl + sn * hw; CORNER[1] = y + sn * hl - c * hw; CORNER[2] = x + c * hl - sn * hw; CORNER[3] = y + sn * hl + c * hw;
  CORNER[4] = x - c * hl - sn * hw; CORNER[5] = y - sn * hl + c * hw; CORNER[6] = x - c * hl + sn * hw; CORNER[7] = y - sn * hl - c * hw;
  const wheelY = (y - up) * s;
  for (let e = 0; e < 4; e++) { // each edge, a face, if it faces the viewer (its outward normal has +y on screen)
    const a = e, b = (e + 1) % 4, ax = CORNER[a * 2], ay = CORNER[a * 2 + 1], bx = CORNER[b * 2], by = CORNER[b * 2 + 1], nx = by - ay, ny = -(bx - ax); // outward for clockwise corners
    if (ny <= 0) continue;
    const X0 = ax * s, Y0 = (ay - up) * s, X1 = bx * s, Y1 = (by - up) * s, H = hgt * s;
    const long = e === 1 || e === 3, front = e === 0, back = e === 2;
    ctx.fillStyle = long ? A.yellow : A.yellowDark; ctx.beginPath(); ctx.moveTo(X0, Y0); ctx.lineTo(X1, Y1); ctx.lineTo(X1, Y1 - H); ctx.lineTo(X0, Y0 - H); ctx.closePath(); ctx.fill();
    ctx.fillStyle = A.glass; ctx.beginPath(); ctx.moveTo(X0, Y0 - H * .66); ctx.lineTo(X1, Y1 - H * .66); ctx.lineTo(X1, Y1 - H * .93); ctx.lineTo(X0, Y0 - H * .93); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = long ? A.yellow : A.yellowDark; ctx.lineWidth = Math.max(1.5, s * .05); ctx.beginPath(); // the window pillars
    for (let k = long ? 1 : 1; k < (long ? 3 : 2); k++) { const q = k / (long ? 3 : 2); ctx.moveTo(X0 + (X1 - X0) * q, Y0 + (Y1 - Y0) * q - H * .66); ctx.lineTo(X0 + (X1 - X0) * q, Y0 + (Y1 - Y0) * q - H * .93); } ctx.stroke();
    ctx.strokeStyle = A.trim; ctx.lineWidth = Math.max(1, s * .035); ctx.beginPath(); ctx.moveTo(X0, Y0 - H * .2); ctx.lineTo(X1, Y1 - H * .2); ctx.moveTo(X0, Y0 - H * .62); ctx.lineTo(X1, Y1 - H * .62); ctx.stroke(); // the rub rails
    if (long) { // wheels and, on the middle and rear segments, the word
      ctx.fillStyle = A.wheel; ctx.beginPath(); ctx.ellipse((X0 + X1) / 2, (Y0 + Y1) / 2, s * .2, s * .17, 0, 0, 6.2832); ctx.fill();
      if (i > 0) { if (R.climb < .15) { if (i === 2) { WQ[0] = X0; WQ[1] = Y0; WQ[2] = X1; WQ[3] = Y1; WQ[4] = H; WQ[5] = c; WQ[6] = 1; } } else word(ctx, s, R, i, X0, Y0, X1, Y1, H, c); }
    }
    if (i === 0 && front) for (let k = .18; k < 1; k += .64) { const lx = X0 + (X1 - X0) * k, ly = Y0 + (Y1 - Y0) * k - H * .3; ctx.fillStyle = "#fff4c8"; ctx.beginPath(); ctx.arc(lx, ly, s * .09, 0, 6.2832); ctx.fill(); }
    if (i === NSEG - 1 && back) for (let k = .18; k < 1; k += .64) { const lx = X0 + (X1 - X0) * k, ly = Y0 + (Y1 - Y0) * k - H * .32; ctx.fillStyle = A.tail; ctx.fillRect(lx - s * .07, ly - s * .05, s * .14, s * .1); }
  }
  // the roof
  ctx.fillStyle = i === 0 ? A.roof : A.yellow; ctx.strokeStyle = A.yellowDark; ctx.lineWidth = 1; ctx.beginPath();
  for (let k = 0; k < 4; k++) { const X = CORNER[k * 2] * s, Y = (CORNER[k * 2 + 1] - up) * s - hgt * s; if (k) ctx.lineTo(X, Y); else ctx.moveTo(X, Y); }
  ctx.closePath(); ctx.fill(); ctx.stroke();
  if (Math.abs(c) < .45 && i > 0) { // heading up or down the screen: the word on the roof too, so it is read from any heading
    ctx.save(); ctx.translate(x * s, (y - up) * s - hgt * s); ctx.rotate(yaw + (sn > 0 ? -Math.PI / 2 : Math.PI / 2)); ctx.fillStyle = A.letter; ctx.font = `bold ${Math.round(s * .34)}px sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(i === 1 ? (sn > 0 ? "D" : "BL") : i === 2 ? "OO" : (sn > 0 ? "BL" : "D"), 0, 0); ctx.restore(); }
  return wheelY;
}
// BLOOD along a side face, in blood red with a dark rim, read left to right: rigid, the whole word across the middle and rear
// segments (drawn once, from the rear); climbing, a piece a segment.
const PIECE_FWD = ["", "BL", "OO", "D"], PIECE_BACK = ["", "D", "OO", "BL"];
function word(ctx, s, R, i, X0, Y0, X1, Y1, H, c) {
  const rigid = R.climb < .15, ltr = X1 >= X0; if (rigid && i !== 2) return;
  const sx = ltr ? X0 : X1, sy = ltr ? Y0 : Y1, ex = ltr ? X1 : X0, ey = ltr ? Y1 : Y0, len = hypot2(ex - sx, ey - sy); if (len < s * .25) return;
  const ux = (ex - sx) / len, uy = (ey - sy) / len, k = rigid ? 3 : 1, text = rigid ? "BLOOD" : (c < 0 ? PIECE_FWD : PIECE_BACK)[i]; // the cab on the left of the screen: the word starts at it
  ctx.save(); ctx.transform(ux, uy, 0, 1, (sx + ex) / 2, (sy + ey) / 2 - H * .34); ctx.font = `900 ${Math.round(H * .36)}px sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.lineWidth = Math.max(1.5, s * .05); ctx.strokeStyle = A.letterEdge; ctx.fillStyle = A.letter; const fit = Math.min(1, len * k * .9 / Math.max(1, ctx.measureText(text).width)); if (fit < 1) ctx.scale(fit, 1);
  ctx.strokeText(text, 0, 0); ctx.fillText(text, 0, 0); ctx.restore();
}
export function drawBloodBusWorld(ctx, g, s, now, quiet) {
  const R = bloodBusView(g); if (!R || g.area !== "overworld") return;
  ctx.save();
  if (R.empowered) { const pulse = quiet ? .85 : .7 + .3 * Math.sin(now / 160); // the blood shields: a red rim round each empowered foe, as thick as the shield is full
    for (const e of g.enemies || []) { if (!e.bloodEmpowered || e.dead) continue; const k = e.bloodShieldMax > 0 ? e.bloodShield / e.bloodShieldMax : 0, cx = (e.x + .5) * s, cy = (e.y + .3) * s;
      ctx.strokeStyle = `rgba(${A.shield},${(.35 + .5 * k) * pulse})`; ctx.lineWidth = 1.5 + 3 * k; ctx.beginPath(); ctx.ellipse(cx, cy, s * .62, s * .74, 0, 0, 6.2832); ctx.stroke();
      ctx.fillStyle = `rgba(${A.shield},${.08 + .1 * k})`; ctx.fill(); } }
  if (R.on) {
    // segments back to front by their depth on screen
    for (let i = 0; i < NSEG; i++) { ORDER[i] = i; DEPTH[i] = R.segs[i * 4 + 1]; }
    for (let i = 1; i < NSEG; i++) { const k = ORDER[i]; let j = i - 1; while (j >= 0 && DEPTH[ORDER[j]] > DEPTH[k]) { ORDER[j + 1] = ORDER[j]; j--; } ORDER[j + 1] = k; }
    if (R.climb > .05) { legs(ctx, s, R, now, quiet); // and the joints between the parted segments: one body, a centipede's
      ctx.strokeStyle = A.leg; ctx.lineWidth = Math.max(3, s * .28 * R.climb); ctx.lineCap = "round"; ctx.beginPath();
      for (let i = 0; i < NSEG; i++) { const x = R.segs[i * 4] * s, y = (R.segs[i * 4 + 1] - R.segs[i * 4 + 2] * LIFT_PER_LEVEL - A.height * .45) * s; if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); } ctx.stroke(); ctx.lineCap = "butt"; }
    WQ[6] = 0; for (let n = 0; n < NSEG; n++) segment(ctx, s, R, ORDER[n], quiet, now);
    if (WQ[6]) word(ctx, s, R, 2, WQ[0], WQ[1], WQ[2], WQ[3], WQ[4], WQ[5]); // rigid: the whole word, over all three segments' side
    if (R.wings > .02) wings(ctx, s, R, quiet);
    if (R.horn < 1.2) { const k = R.horn / 1.2, x = R.head[0] * s, y = (R.head[1] - R.segs[2] * LIFT_PER_LEVEL - A.height * .5) * s; ctx.strokeStyle = `rgba(255,236,160,${(1 - k) * .8})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, s * (.5 + k * 1.6), 0, 6.2832); ctx.stroke(); } // the horn
  }
  for (const q of R.erupt) if (q.on && q.burst) { const t = Math.min(1, (q.t - q.warn) / .6), x = q.x * s, y = q.y * s; ctx.fillStyle = `rgba(190,8,20,${(1 - t) * .85})`;
    for (let k = 0; k < 5; k++) { const a = k * 1.2566 + .3, d = (.2 + t * .5) * s; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * d * .3, y); ctx.lineTo(x + Math.cos(a) * d, y - s * (.5 + .7 * (1 - t)) - Math.sin(a) * d * .3); ctx.lineTo(x + Math.cos(a + .25) * d * .3, y); ctx.fill(); } }
  for (const q of R.bursts) if (q.on && q.burst) { const t = Math.min(1, (q.t - BLOOD_EMPOWER.burst.fuse) / .7), x = q.x * s, y = (q.y - .3) * s, r = BLOOD_EMPOWER.burst.radius * s * (.4 + .7 * t);
    ctx.fillStyle = `rgba(200,10,24,${(1 - t) * .55})`; ctx.beginPath(); ctx.ellipse(x, y, r, r * .7, 0, 0, 6.2832); ctx.fill();
    ctx.fillStyle = `rgba(120,0,10,${(1 - t) * .9})`; for (let k = 0; k < 8; k++) { const a = k * .785 + .2, d = r * (.55 + .35 * ((k * 7) % 3) / 2); ctx.beginPath(); ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d * .7, s * .08, 0, 6.2832); ctx.fill(); } }
  ctx.restore();
}
function legs(ctx, s, R, now, quiet) {
  const ph = quiet ? 0 : (g0(R) * 6); ctx.strokeStyle = A.leg; ctx.lineWidth = Math.max(2, s * .07); ctx.lineCap = "round";
  for (let i = 0; i < NSEG; i++) { const o = i * 4, x = R.segs[o], y = R.segs[o + 1], yaw = R.segs[o + 3], up = R.segs[o + 2] * LIFT_PER_LEVEL, c = Math.cos(yaw), sn = Math.sin(yaw);
    for (let side = 1; side >= -1; side -= 2) { const w = Math.sin(ph + i * 1.6 + (side > 0 ? Math.PI : 0)), hx = x - sn * side * .55, hy = y + c * side * .55 - up - .3, reach = .5 + .45 * R.climb;
      const kx = hx - sn * side * reach * .6 + c * w * .15, ky = hy + c * side * reach * .6 - .35, fx = hx - sn * side * reach + c * w * .25, fy = hy + c * side * reach + .35 + Math.max(0, w) * -.12;
      ctx.beginPath(); ctx.moveTo(hx * s, hy * s); ctx.lineTo(kx * s, ky * s); ctx.lineTo(fx * s, fy * s); ctx.stroke(); } }
  ctx.lineCap = "butt";
}
const g0 = (R) => R.flap * .02 + R.climb; // the legs' step clock: moves with the bus (its flap clock runs on play time)
function wings(ctx, s, R, quiet) {
  const o = 4, x = R.segs[o], y = R.segs[o + 1], up = R.segs[o + 2] * LIFT_PER_LEVEL + A.height, yaw = R.segs[o + 3], k = R.wings, beat = quiet ? .5 : .5 + .5 * Math.sin(R.flap);
  ctx.save(); ctx.translate(x * s, (y - up) * s);
  for (let side = 1; side >= -1; side -= 2) { ctx.save(); ctx.rotate(yaw + side * (Math.PI / 2) * (.75 + .25 * beat)); ctx.scale(k, k * (.45 + .55 * beat));
    ctx.fillStyle = A.wing; ctx.strokeStyle = A.wingVein; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(s * .95, 0, s * 1.0, s * .36, 0, 0, 6.2832); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(s * 1.85, 0); ctx.moveTo(s * .5, 0); ctx.lineTo(s * 1.3, -s * .25); ctx.moveTo(s * .5, 0); ctx.lineTo(s * 1.3, s * .25); ctx.stroke(); ctx.restore(); }
  ctx.restore();
}

// Screen space: the haze and rain while it is (or was just) in the section, and an edge mark toward it when off screen.
export function drawBloodRain(ctx, g, w, h, s, now, quality, quiet, edge = true) {
  const R = bloodBusView(g); if (!R || g.area !== "overworld") return;
  if (R.haze > .01) { ctx.save(); ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1; ctx.fillStyle = `rgba(${A.haze},${(A.hazeAlpha * R.haze).toFixed(3)})`; ctx.fillRect(0, 0, w, h);
    if (!quiet) { const n = Math.round((A.rainCount[quality] || A.rainCount.balanced) * R.haze), t = now / 1000; ctx.strokeStyle = A.rain; ctx.lineWidth = 1.3; ctx.beginPath();
      for (let i = 0; i < n; i++) { const fx = ((i * 0.6180339 + .13) % 1), sp = .9 + (i % 5) * .12, fy = ((t * sp * .9 + i * .3819) % 1), x = fx * (w + 40) - 20, y = fy * (h + 40) - 20; ctx.moveTo(x, y); ctx.lineTo(x - 5, y + 16); }
      ctx.stroke(); }
    ctx.restore(); }
  if (edge && R.on && g.player) { // off screen: a red chevron at the edge toward it
    const p = g.player, dx = (R.head[0] - p.x - .5) * s, dy = (R.head[1] - p.y - .75) * s, mx = w / 2 - 18, my = h / 2 - 18;
    if (Math.abs(dx) > mx || Math.abs(dy) > my) { const k = Math.min(mx / Math.max(1e-6, Math.abs(dx)), my / Math.max(1e-6, Math.abs(dy))), x = w / 2 + dx * k, y = h / 2 + dy * k, a = Math.atan2(dy, dx);
      ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.fillStyle = "#f2c418"; ctx.strokeStyle = "#b0000f"; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(12, 0); ctx.lineTo(-8, -9); ctx.lineTo(-3, 0); ctx.lineTo(-8, 9); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore(); } }
}
