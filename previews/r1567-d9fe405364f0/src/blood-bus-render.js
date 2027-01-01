// The Blood Bus in the standard view (blood-bus.ts, blood-bus-hooks.ts). Three hooks from renderer.ts:
//   drawBloodBusGround(ctx, g, s, view, now, quiet)  world space, over the ground: the reddened water, the wake, the path ahead, the
//                                                    headlights' beams and the eruptions' and bursts' marks
//   drawBloodBusWorld(ctx, g, s, now, quiet)         world space, over the creatures: the bus (one body along its stations, centipede legs when it inches,
//                                                    insect wings over a chasm, BLOOD in blood red on its side), the foes' blood
//                                                    shields and the bursts
//   drawBloodRain(ctx, g, w, h, s, now, quality, quiet)  screen space: the red haze and the blood rain (both views), and an edge mark
//                                                    pointing to the bus while it is off screen
// `quiet` (reduced motion or safe mode): nothing that moves on its own (no rain streaks, no flap, no pulse). Nothing is allocated
// per frame beyond the canvas calls themselves.
import { BLOOD_BUS, BLOOD_EMPOWER, SECTION, bloodWaterTile, bloodAtlasMarks, BLOOD_ATLAS } from "./blood-bus.js?v=r1567-d9fe405364f0";
import { bloodBusView, bloodWaterShare } from "./blood-bus-hooks.js?v=r1567-d9fe405364f0";
import { BLOODSTORM, bloodstormView } from "./bloodstorm.js?v=r1567-d9fe405364f0";
import { LIFT_PER_LEVEL } from "./landscape.js?v=r1567-d9fe405364f0";
import { hypot2 } from "./close-view-mesh.js?v=r1567-d9fe405364f0";

export const BLOOD_BUS_ART = Object.freeze({
  yellow: "#f2c418", yellowDark: "#c99a0c", roof: "#f7d64a", glass: "#1b1d22", wheel: "#141414", trim: "#262626", letter: "#b0000f", letterEdge: "#3a0005",
  head: "rgba(255,244,200,", tail: "#d8180e", leg: "#3a0d10", wing: "rgba(217,228,210,.62)", wingVein: "rgba(90,40,40,.5)",
  water: "140,4,16", wake: "160,6,26", path: "#e0182a", shield: "224,24,42", rain: "rgba(196,10,28,.62)", haze: "110,0,10",
  height: 1.1, // the body's drawn height, tiles
  hood: .5, hoodHeight: .5, archStd: .55, // the hood's reach and height (of the body's), and how much of the inchworm's arch the flat view shows
  bands: Object.freeze({ belt: .56, top: .86, rails: Object.freeze([.27, .45]) }), // the glass band and the rub rails, shares of the height
  wheels: Object.freeze([.1, .8]), stopArm: .18, word: .55, letterW: .27, letterGap: .05,
  rainCount: Object.freeze({ full: 70, balanced: 40, low: 18 }), hazeAlpha: .17,
});
const A = BLOOD_BUS_ART, NST = BLOOD_BUS.body.stations;
// The body's outline this frame, screen pixels (relative to the world transform): per station its right and left sill points and
// how far up the body stands (the arch and the ground's height already in). Filled by outline(), read by the passes.
const HAZE = { haze: 0, on: false }; // (no Blood Bus runtime: the Bloodstorm's rain alone)
const OL = { rx: new Float64Array(NST), ry: new Float64Array(NST), lx: new Float64Array(NST), ly: new Float64Array(NST), cx: new Float64Array(NST), cy: new Float64Array(NST), H: 0, fx: 0, fy: 0, nx: 0, ny: 0 };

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
    if (R.wings < .5) { const c = Math.cos(R.yaw), sn = Math.sin(R.yaw), hx = R.head[0] + c * BLOOD_BUS_ART.hood, hy = R.head[1] + sn * BLOOD_BUS_ART.hood - R.st[2] * LIFT_PER_LEVEL;
      for (let side = 1; side >= -1; side -= 2) { const bx = hx - sn * side * .42, by = hy + c * side * .42; ctx.fillStyle = `${A.head}${R.moving ? .28 : .16})`; ctx.beginPath();
        ctx.moveTo(bx * s, by * s); ctx.lineTo((bx + c * 4 - sn * side * .9 - sn * .5) * s, (by + sn * 4 + c * side * .9 + c * .5) * s); ctx.lineTo((bx + c * 4 - sn * side * .9 + sn * .5) * s, (by + sn * 4 + c * side * .9 - c * .5) * s); ctx.closePath(); ctx.fill(); } }
    ctx.fillStyle = "rgba(0,0,0,.24)"; for (let i = 0; i < NST; i += 2) { const x = R.st[i * 4], y = R.st[i * 4 + 1]; ctx.beginPath(); ctx.ellipse(x * s, (y - lift(x, y)) * s, R.len / (NST - 1) * 1.2 * s, BLOOD_BUS.body.width * .55 * s, R.st[i * 4 + 3], 0, 6.2832); ctx.fill(); }
  }
  const E = BLOOD_EMPOWER;
  for (const q of R.erupt) if (q.on && !q.burst) { const k = Math.min(1, q.t / q.warn), r = E.erupt.radius * s; ctx.strokeStyle = A.path; ctx.lineWidth = 2; ctx.globalAlpha = .5 + .5 * k; ctx.beginPath(); ctx.ellipse(q.x * s, q.y * s, r, r * .6, 0, 0, 6.2832); ctx.stroke();
    ctx.fillStyle = `rgba(${A.shield},${(.15 + .35 * k).toFixed(3)})`; ctx.beginPath(); ctx.ellipse(q.x * s, q.y * s, r * k, r * .6 * k, 0, 0, 6.2832); ctx.fill(); ctx.globalAlpha = 1; }
  for (const q of R.bursts) if (q.on && !q.burst) { const k = Math.min(1, q.t / E.burst.fuse), r = E.burst.radius * s * (.5 + .5 * k); ctx.strokeStyle = A.path; ctx.lineWidth = 2.5; ctx.globalAlpha = .6 + .4 * k; ctx.beginPath(); ctx.ellipse(q.x * s, q.y * s, r, r * .6, 0, 0, 6.2832); ctx.stroke(); ctx.globalAlpha = 1; }
  ctx.restore();
}

export function drawBloodBusWorld(ctx, g, s, now, quiet) {
  const R = bloodBusView(g); if (!R || g.area !== "overworld") return;
  ctx.save();
  if (R.empowered) { const pulse = quiet ? .85 : .7 + .3 * Math.sin(now / 160); // the blood shields: a red rim round each empowered foe, as thick as the shield is full
    for (const e of g.enemies || []) { if (!e.bloodEmpowered || e.dead) continue; const k = e.bloodShieldMax > 0 ? e.bloodShield / e.bloodShieldMax : 0, cx = (e.x + .5) * s, cy = (e.y + .3) * s;
      ctx.strokeStyle = `rgba(${A.shield},${(.35 + .5 * k) * pulse})`; ctx.lineWidth = 1.5 + 3 * k; ctx.beginPath(); ctx.ellipse(cx, cy, s * .62, s * .74, 0, 0, 6.2832); ctx.stroke();
      ctx.fillStyle = `rgba(${A.shield},${.08 + .1 * k})`; ctx.fill(); } }
  if (R.on) {
    outline(R, s);
    if (R.climb > .05) legs(ctx, s, R, quiet);
    body(ctx, s, R);
    if (R.wings > .02) wings(ctx, s, R, quiet);
    if (R.horn < 1.2) { const k = R.horn / 1.2, x = OL.cx[0] + OL.fx * A.hood * s, y = OL.cy[0] + OL.fy * A.hood * s - OL.H * .5; ctx.strokeStyle = `rgba(255,236,160,${(1 - k) * .8})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, s * (.5 + k * 1.6), 0, 6.2832); ctx.stroke(); } // the horn
  }
  for (const q of R.erupt) if (q.on && q.burst) { const t = Math.min(1, (q.t - q.warn) / .6), x = q.x * s, y = q.y * s; ctx.fillStyle = `rgba(190,8,20,${(1 - t) * .85})`;
    for (let k = 0; k < 5; k++) { const a = k * 1.2566 + .3, d = (.2 + t * .5) * s; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * d * .3, y); ctx.lineTo(x + Math.cos(a) * d, y - s * (.5 + .7 * (1 - t)) - Math.sin(a) * d * .3); ctx.lineTo(x + Math.cos(a + .25) * d * .3, y); ctx.fill(); } }
  for (const q of R.bursts) if (q.on && q.burst) { const t = Math.min(1, (q.t - BLOOD_EMPOWER.burst.fuse) / .7), x = q.x * s, y = (q.y - .3) * s, r = BLOOD_EMPOWER.burst.radius * s * (.4 + .7 * t);
    ctx.fillStyle = `rgba(200,10,24,${(1 - t) * .55})`; ctx.beginPath(); ctx.ellipse(x, y, r, r * .7, 0, 0, 6.2832); ctx.fill();
    ctx.fillStyle = `rgba(120,0,10,${(1 - t) * .9})`; for (let k = 0; k < 8; k++) { const a = k * .785 + .2, d = r * (.55 + .35 * ((k * 7) % 3) / 2); ctx.beginPath(); ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d * .7, s * .08, 0, 6.2832); ctx.fill(); } }
  ctx.restore();
}
// The body's outline: each station's sill points to its right and left, lifted by its ground and the inchworm's arch.
function outline(R, s) {
  const hw = BLOOD_BUS.body.width / 2;
  for (let i = 0; i < NST; i++) { const o = i * 4, x = R.st[o], y = R.st[o + 1], c = Math.cos(R.st[o + 3]), sn = Math.sin(R.st[o + 3]), up = R.st[o + 2] * LIFT_PER_LEVEL + R.arch[i] * A.archStd;
    OL.cx[i] = x * s; OL.cy[i] = (y - up) * s; OL.rx[i] = (x - sn * hw) * s; OL.ry[i] = (y + c * hw - up) * s; OL.lx[i] = (x + sn * hw) * s; OL.ly[i] = (y - c * hw - up) * s; }
  const c0 = Math.cos(R.st[3]), s0 = Math.sin(R.st[3]); OL.fx = c0; OL.fy = s0; OL.nx = -s0; OL.ny = c0; OL.H = A.height * s * (1 - .2 * R.climb);
}
// A band of one side between stations i and i + 1, from share f0 to f1 of the height (side: 1 right, -1 left).
function band(ctx, side, i, f0, f1) {
  const X = side > 0 ? OL.rx : OL.lx, Y = side > 0 ? OL.ry : OL.ly, H = OL.H;
  ctx.moveTo(X[i], Y[i] - H * f0); ctx.lineTo(X[i + 1], Y[i + 1] - H * f0); ctx.lineTo(X[i + 1], Y[i + 1] - H * f1); ctx.lineTo(X[i], Y[i] - H * f1); ctx.closePath();
}
function body(ctx, s, R) {
  const H = OL.H, Bn = A.bands, n = NST - 1;
  // the ends: the tail's face when it turns toward the viewer, then the sides, the hood and windscreen, the roof
  for (let pass = 0; pass < 2; pass++) for (let side = 1; side >= -1; side -= 2) {
    const X = side > 0 ? OL.rx : OL.lx, Y = side > 0 ? OL.ry : OL.ly;
    for (let i = 0; i < n; i++) { const vis = sideVisible(side, i); if (pass === 0 ? vis : !vis) continue; // hidden sides first, visible ones over them
      ctx.fillStyle = A.yellow; ctx.beginPath(); band(ctx, side, i, 0, Bn.belt); ctx.fill();
      ctx.fillStyle = A.glass; ctx.beginPath(); band(ctx, side, i, Bn.belt, Bn.top); ctx.fill();
      ctx.fillStyle = A.yellowDark; ctx.beginPath(); band(ctx, side, i, Bn.top, 1); ctx.fill();
      if (!vis) continue;
      ctx.fillStyle = A.trim; for (const r of Bn.rails) { ctx.beginPath(); band(ctx, side, i, r, r + .035); ctx.fill(); }
      ctx.strokeStyle = A.yellow; ctx.lineWidth = Math.max(1.5, s * .05); ctx.beginPath(); ctx.moveTo(X[i + 1], Y[i + 1] - H * Bn.belt); ctx.lineTo(X[i + 1], Y[i + 1] - H * Bn.top); ctx.stroke(); } } // a pillar at each station
  // the folding entry door on its right side, just behind the windscreen: glass from the step to the window band, a post down it
  if (sideVisible(1, 0)) { const X = OL.rx, Y = OL.ry, a = .23, b = .98; const x0 = X[0] + (X[1] - X[0]) * a, y0 = Y[0] + (Y[1] - Y[0]) * a, x1 = X[0] + (X[1] - X[0]) * b, y1 = Y[0] + (Y[1] - Y[0]) * b; // (the first station's span: its first half tile)
    ctx.fillStyle = A.glass; ctx.beginPath(); ctx.moveTo(x0, y0 - H * .08); ctx.lineTo(x1, y1 - H * .08); ctx.lineTo(x1, y1 - H * Bn.top); ctx.lineTo(x0, y0 - H * Bn.top); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = A.yellow; ctx.lineWidth = Math.max(1, s * .04); ctx.beginPath(); ctx.moveTo((x0 + x1) / 2, (y0 + y1) / 2 - H * .08); ctx.lineTo((x0 + x1) / 2, (y0 + y1) / 2 - H * Bn.top); ctx.stroke(); }
  // wheels in their arches, on the sides the viewer sees
  for (const u of A.wheels) { const f = u * n, i = Math.min(n - 1, Math.floor(f)), w = f - i;
    for (let side = 1; side >= -1; side -= 2) { if (!sideVisible(side, i)) continue; const X = side > 0 ? OL.rx : OL.lx, Y = side > 0 ? OL.ry : OL.ly, x = X[i] + (X[i + 1] - X[i]) * w, y = Y[i] + (Y[i + 1] - Y[i]) * w;
      ctx.fillStyle = "#2a2205"; ctx.beginPath(); ctx.ellipse(x, y - s * .06, s * .3, s * .28, 0, Math.PI, 0); ctx.fill();
      ctx.fillStyle = A.wheel; ctx.beginPath(); ctx.ellipse(x, y, s * .22, s * .2, 0, 0, 6.2832); ctx.fill(); ctx.fillStyle = "#8a8a84"; ctx.beginPath(); ctx.arc(x, y, s * .06, 0, 6.2832); ctx.fill(); } }
  // the tail's face, the hood and the windscreen when they turn toward the viewer
  const tailVis = OL.cy[n] > OL.cy[n - 1] - 1e-6, frontVis = OL.fy > 0;
  if (tailVis) { ctx.fillStyle = A.yellowDark; ctx.beginPath(); ctx.moveTo(OL.rx[n], OL.ry[n]); ctx.lineTo(OL.lx[n], OL.ly[n]); ctx.lineTo(OL.lx[n], OL.ly[n] - H); ctx.lineTo(OL.rx[n], OL.ry[n] - H); ctx.closePath(); ctx.fill();
    ctx.fillStyle = A.glass; ctx.beginPath(); ctx.moveTo(OL.rx[n], OL.ry[n] - H * Bn.belt); ctx.lineTo(OL.lx[n], OL.ly[n] - H * Bn.belt); ctx.lineTo(OL.lx[n], OL.ly[n] - H * Bn.top); ctx.lineTo(OL.rx[n], OL.ry[n] - H * Bn.top); ctx.closePath(); ctx.fill();
    for (const k of [.15, .85]) { const x = OL.rx[n] + (OL.lx[n] - OL.rx[n]) * k, y = OL.ry[n] + (OL.ly[n] - OL.ry[n]) * k - H * .32; ctx.fillStyle = A.tail; ctx.fillRect(x - s * .07, y - s * .05, s * .14, s * .1); } }
  hood(ctx, s, frontVis);
  // the roof: the tops of both sides, the cab's end round to the tail's; a paler crown along its spine
  ctx.fillStyle = A.roof; ctx.strokeStyle = A.yellowDark; ctx.lineWidth = 1; ctx.beginPath();
  for (let i = 0; i <= n; i++) { if (i) ctx.lineTo(OL.rx[i], OL.ry[i] - H); else ctx.moveTo(OL.rx[i], OL.ry[i] - H); }
  for (let i = n; i >= 0; i--) ctx.lineTo(OL.lx[i], OL.ly[i] - H); ctx.closePath(); ctx.fill(); ctx.stroke();
  // the roof's curve: a shaded band in along each edge, the crown lighter along the spine
  ctx.strokeStyle = "rgba(160,110,0,.35)"; ctx.lineWidth = Math.max(2, s * .13); ctx.lineJoin = "round"; for (let side = 1; side >= -1; side -= 2) { const X = side > 0 ? OL.rx : OL.lx, Y = side > 0 ? OL.ry : OL.ly; ctx.beginPath();
    for (let i = 0; i <= n; i++) { const x = X[i] + (OL.cx[i] - X[i]) * .14, y = Y[i] - H + (OL.cy[i] - Y[i]) * .14; if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); } ctx.stroke(); }
  ctx.strokeStyle = "rgba(255,240,170,.7)"; ctx.lineWidth = Math.max(2, s * .16); ctx.lineCap = "round"; ctx.beginPath();
  for (let i = 0; i <= n; i++) { const x = OL.cx[i], y = OL.cy[i] - H * 1.02; if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); } ctx.stroke(); ctx.lineCap = "butt";
  if (!frontVis) hood(ctx, s, false, true);
  // two roof hatches along its spine, and the warning lamps at the roof's front and back corners (red outside, amber in)
  for (const u of [.26, .66]) { const f = u * n, i = Math.min(n - 1, Math.floor(f)), w = f - i, x = OL.cx[i] + (OL.cx[i + 1] - OL.cx[i]) * w, y = OL.cy[i] + (OL.cy[i + 1] - OL.cy[i]) * w - H * 1.02, a = Math.atan2(OL.cy[i + 1] - OL.cy[i], OL.cx[i + 1] - OL.cx[i]);
    ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.fillStyle = "#d8b21a"; ctx.strokeStyle = A.yellowDark; ctx.lineWidth = 1; ctx.fillRect(-s * .2, -s * .22, s * .4, s * .44); ctx.strokeRect(-s * .2, -s * .22, s * .4, s * .44); ctx.restore(); }
  for (const end of [0, n]) for (const [k, col] of [[.12, A.tail], [.32, "#ffa41c"], [.68, "#ffa41c"], [.88, A.tail]]) { const x = OL.rx[end] + (OL.lx[end] - OL.rx[end]) * k, y = OL.ry[end] + (OL.ly[end] - OL.ry[end]) * k - H; ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, s * .06, 0, 6.2832); ctx.fill(); }
  // the stop arm on its left, out from the side behind the cab; the mirrors at the windscreen's corners
  if (sideVisible(-1, Math.min(n - 1, Math.floor(A.stopArm * n)))) { const f = A.stopArm * n, i = Math.min(n - 1, Math.floor(f)), w = f - i, x = OL.lx[i] + (OL.lx[i + 1] - OL.lx[i]) * w - OL.nx * s * .32, y = OL.ly[i] + (OL.ly[i + 1] - OL.ly[i]) * w - OL.ny * s * .32 - H * .5;
    ctx.strokeStyle = A.trim; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + OL.nx * s * .3, y + OL.ny * s * .3); ctx.lineTo(x, y); ctx.stroke();
    ctx.fillStyle = "#c8141a"; ctx.strokeStyle = "#f4f0e8"; ctx.lineWidth = 1.2; ctx.beginPath(); for (let k = 0; k < 8; k++) { const a = (k + .5) * Math.PI / 4; ctx.lineTo(x + Math.cos(a) * s * .17, y + Math.sin(a) * s * .17); } ctx.closePath(); ctx.fill(); ctx.stroke(); }
  for (let side = 1; side >= -1; side -= 2) { const X = side > 0 ? OL.rx : OL.lx, Y = side > 0 ? OL.ry : OL.ly, x = X[0] + side * OL.nx * s * .2 + OL.fx * s * .05, y = Y[0] + side * OL.ny * s * .2 - H * .62;
    ctx.fillStyle = A.trim; ctx.fillRect(x - s * .05, y - s * .09, s * .1, s * .18); }
  word(ctx, s, R);
}
// Whether the viewer sees a side over interval i: its outward normal turned down the screen.
function sideVisible(side, i) { const dx = OL.cx[i + 1] - OL.cx[i], dy = OL.cy[i + 1] - OL.cy[i]; // (dx, dy) runs cab to tail: the right side's outward normal is (dy, -dx), seen when it turns down the screen
  return side * (-dx) > 0 || (dx === 0 && side * dy > 0); }
// The hood ahead of the windscreen: its top, the face toward the viewer, the grille and the lamps. `late`: just the top (drawn over the roof).
function hood(ctx, s, front, late = false) {
  const h = A.hood * s, hw = BLOOD_BUS.body.width * .38 * s, H = OL.H * A.hoodHeight, bx = OL.cx[0], by = OL.cy[0], fx = OL.fx, fy = OL.fy, nx = OL.nx, ny = OL.ny;
  const ax = bx + fx * h, ay = by + fy * h;
  if (!late) { ctx.fillStyle = A.yellowDark; for (let side = 1; side >= -1; side -= 2) { if (side * ny <= 0) continue; ctx.beginPath(); ctx.moveTo(bx + nx * hw * side, by + ny * hw * side); ctx.lineTo(ax + nx * hw * side, ay + ny * hw * side); ctx.lineTo(ax + nx * hw * side, ay + ny * hw * side - H); ctx.lineTo(bx + nx * hw * side, by + ny * hw * side - H); ctx.closePath(); ctx.fill(); } }
  if (front && !late) { ctx.fillStyle = A.yellow; ctx.beginPath(); ctx.moveTo(ax - nx * hw, ay - ny * hw); ctx.lineTo(ax + nx * hw, ay + ny * hw); ctx.lineTo(ax + nx * hw, ay + ny * hw - H); ctx.lineTo(ax - nx * hw, ay - ny * hw - H); ctx.closePath(); ctx.fill();
    ctx.fillStyle = A.trim; ctx.beginPath(); ctx.moveTo(ax - nx * hw * .6, ay - ny * hw * .6 - H * .15); ctx.lineTo(ax + nx * hw * .6, ay + ny * hw * .6 - H * .15); ctx.lineTo(ax + nx * hw * .6, ay + ny * hw * .6 - H * .8); ctx.lineTo(ax - nx * hw * .6, ay - ny * hw * .6 - H * .8); ctx.closePath(); ctx.fill();
    for (let side = 1; side >= -1; side -= 2) { ctx.fillStyle = "#fff4c8"; ctx.beginPath(); ctx.arc(ax + nx * hw * .82 * side, ay + ny * hw * .82 * side - H * .5, s * .08, 0, 6.2832); ctx.fill(); }
    ctx.fillStyle = "#161616"; ctx.beginPath(); ctx.moveTo(ax - nx * hw * 1.1, ay - ny * hw * 1.1); ctx.lineTo(ax + nx * hw * 1.1, ay + ny * hw * 1.1); ctx.lineTo(ax + nx * hw * 1.1, ay + ny * hw * 1.1 - H * .18); ctx.lineTo(ax - nx * hw * 1.1, ay - ny * hw * 1.1 - H * .18); ctx.closePath(); ctx.fill(); } // the bumper
  { ctx.fillStyle = A.roof; ctx.beginPath(); ctx.moveTo(bx - nx * hw, by - ny * hw - H); ctx.lineTo(bx + nx * hw, by + ny * hw - H); ctx.lineTo(ax + nx * hw, ay + ny * hw - H); ctx.lineTo(ax - nx * hw, ay - ny * hw - H); ctx.closePath(); ctx.fill(); }
  { const gx = ax - fx * s * .06, gy = ay - fy * s * .06 - H; ctx.strokeStyle = A.trim; ctx.lineWidth = Math.max(2, s * .08); ctx.beginPath(); ctx.moveTo(gx - nx * hw * .7, gy - ny * hw * .7); ctx.lineTo(gx + nx * hw * .7, gy + ny * hw * .7); ctx.stroke(); // the grille's top, and the lamps either side of it
    ctx.fillStyle = "#fff4c8"; for (let side = 1; side >= -1; side -= 2) { ctx.beginPath(); ctx.arc(gx + nx * hw * .88 * side, gy + ny * hw * .88 * side, s * .065, 0, 6.2832); ctx.fill(); } }
  if (front && !late) { ctx.fillStyle = A.glass; const X0 = OL.rx[0], Y0 = OL.ry[0], X1 = OL.lx[0], Y1 = OL.ly[0], Hb = OL.H; ctx.beginPath(); ctx.moveTo(X0, Y0 - Hb * A.bands.belt); ctx.lineTo(X1, Y1 - Hb * A.bands.belt); ctx.lineTo(X1, Y1 - Hb * A.bands.top); ctx.lineTo(X0, Y0 - Hb * A.bands.top); ctx.closePath(); ctx.fill(); } // the windscreen
}
// BLOOD along each side the viewer sees, in blood red with a dark rim, its letters set along the body (so the word bends and
// stretches with it), read left to right on the screen.
const WORD = "BLOOD";
function word(ctx, s, R) {
  const n = NST - 1, L0 = BLOOD_BUS.body.length, du = (A.letterW + A.letterGap) / L0, H = OL.H;
  ctx.font = `900 ${Math.round(H * .36)}px sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineWidth = Math.max(1.5, s * .05); ctx.strokeStyle = A.letterEdge; ctx.fillStyle = A.letter;
  for (let side = 1; side >= -1; side -= 2) { const X = side > 0 ? OL.rx : OL.lx, Y = side > 0 ? OL.ry : OL.ly; const fm = A.word * n, im = Math.min(n - 1, Math.floor(fm)); if (!sideVisible(side, im)) continue;
    const ltr = X[n] < X[0] ? -1 : 1; // the tail to the left of the cab: the word runs tail to cab along it
    for (let k = 0; k < 5; k++) { const u = A.word + (k - 2) * du * ltr, f = Math.max(0, Math.min(n - 1e-6, u * n)), i = Math.floor(f), w = f - i;
      const x = X[i] + (X[i + 1] - X[i]) * w, y = Y[i] + (Y[i + 1] - Y[i]) * w - H * .28; let ax = X[i + 1] - X[i], ay = Y[i + 1] - Y[i]; if (ax < 0) { ax = -ax; ay = -ay; } const a = Math.atan2(ay, ax);
      ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.strokeText(WORD[k], 0, 0); ctx.fillText(WORD[k], 0, 0); ctx.restore(); } }
}
// Centipede legs climbing: a pair at each inner station, rippling tail to cab with the inching.
function legs(ctx, s, R, quiet) {
  const ph = quiet ? 0 : R.inch * Math.PI * 6; ctx.strokeStyle = A.leg; ctx.lineWidth = Math.max(2, s * .07); ctx.lineCap = "round";
  for (let i = 1; i < NST - 1; i++) for (let side = 1; side >= -1; side -= 2) { const w = Math.sin(ph - i * .9 + (side > 0 ? 0 : Math.PI)), X = side > 0 ? OL.rx : OL.lx, Y = side > 0 ? OL.ry : OL.ly, hx = X[i], hy = Y[i] - OL.H * .2;
    const fx = hx + side * OL.nx * s * (.45 * R.climb) + OL.fx * w * s * .2, fy = hy + side * OL.ny * s * (.45 * R.climb) + OL.H * .2 + R.arch[i] * A.archStd * s - Math.max(0, w) * s * .1;
    ctx.beginPath(); ctx.moveTo(hx, hy); ctx.quadraticCurveTo((hx + fx) / 2 + side * OL.nx * s * .2, Math.min(hy, fy) - s * .2, fx, fy); ctx.stroke(); }
  ctx.lineCap = "butt";
}
function wings(ctx, s, R, quiet) {
  const i = Math.round(.32 * (NST - 1)), x = OL.cx[i], y = OL.cy[i] - OL.H, yaw = R.st[i * 4 + 3], k = R.wings, beat = quiet ? .5 : .5 + .5 * Math.sin(R.flap);
  ctx.save(); ctx.translate(x, y);
  for (let side = 1; side >= -1; side -= 2) { ctx.save(); ctx.rotate(yaw + side * (Math.PI / 2) * (.75 + .25 * beat)); ctx.scale(k, k * (.45 + .55 * beat));
    ctx.fillStyle = A.wing; ctx.strokeStyle = A.wingVein; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(s * .95, 0, s * 1.0, s * .36, 0, 0, 6.2832); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(s * 1.85, 0); ctx.moveTo(s * .5, 0); ctx.lineTo(s * 1.3, -s * .25); ctx.moveTo(s * .5, 0); ctx.lineTo(s * 1.3, s * .25); ctx.stroke(); ctx.restore(); }
  ctx.restore();
}

// Screen space: the haze and rain while it is (or was just) in the section, and an edge mark toward it when off screen.
export function drawBloodRain(ctx, g, w, h, s, now, quality, quiet, edge = true) {
  const R0 = bloodBusView(g), K = bloodstormView(g), bus = R0 && g.area === "overworld" ? R0.haze : 0, storm = K ? K.rain * BLOODSTORM.rain.haze : 0, haze = Math.max(bus, storm); // the Blood Bus's rain, or the Bloodstorm's lighter one
  if (!(haze > .01) && !(R0?.on && g.area === "overworld")) return; const R = R0 || HAZE; HAZE.haze = haze;
  if (haze > .01) { const RH = R.haze; R.haze = haze; ctx.save(); ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1; ctx.fillStyle = `rgba(${A.haze},${(A.hazeAlpha * R.haze).toFixed(3)})`; ctx.fillRect(0, 0, w, h);
    if (!quiet) { const n = Math.round((A.rainCount[quality] || A.rainCount.balanced) * R.haze), t = now / 1000; ctx.strokeStyle = A.rain; ctx.lineWidth = 1.3; ctx.beginPath();
      for (let i = 0; i < n; i++) { const fx = ((i * 0.6180339 + .13) % 1), sp = .9 + (i % 5) * .12, fy = ((t * sp * .9 + i * .3819) % 1), x = fx * (w + 40) - 20, y = fy * (h + 40) - 20; ctx.moveTo(x, y); ctx.lineTo(x - 5, y + 16); }
      ctx.stroke(); }
    ctx.restore(); R.haze = RH; }
  if (edge && R.on && g.area === "overworld" && g.player) { // off screen: a red chevron at the edge toward it
    const p = g.player, dx = (R.head[0] - p.x - .5) * s, dy = (R.head[1] - p.y - .75) * s, mx = w / 2 - 18, my = h / 2 - 18;
    if (Math.abs(dx) > mx || Math.abs(dy) > my) { const k = Math.min(mx / Math.max(1e-6, Math.abs(dx)), my / Math.max(1e-6, Math.abs(dy))), x = w / 2 + dx * k, y = h / 2 + dy * k, a = Math.atan2(dy, dx);
      ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.fillStyle = "#f2c418"; ctx.strokeStyle = "#b0000f"; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(12, 0); ctx.lineTo(-8, -9); ctx.lineTo(-3, 0); ctx.lineTo(-8, 9); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore(); } }
}

// The Bloodstorm (bloodstorm.ts) in the standard view, world space: under her, the puddles her blood dash leaves and her wake's
// ripples; over her, the blood smear of a dash and the sprays off the Trephining Blade's foes. Anywhere she is.
export function drawBloodstormGround(ctx, g, s, now, quiet) {
  const K = bloodstormView(g); if (!K?.on) return; const ps = Number(g.save?.playSeconds) || 0, Dd = BLOODSTORM.dash, Wk = BLOODSTORM.wake;
  ctx.save();
  for (let i = 0; i < K.puddles.length; i += 3) { const k = 1 - (ps - K.puddles[i + 2]) / Dd.life; if (!(k > 0) || k > 1.01) continue; const x = K.puddles[i] * s, y = K.puddles[i + 1] * s, r = s * (.38 + .12 * (1 - k));
    ctx.fillStyle = `rgba(122,0,16,${(.7 * Math.min(1, k * 2)).toFixed(3)})`; ctx.beginPath(); ctx.ellipse(x, y, r, r * .55, 0, 0, 6.2832); ctx.fill(); }
  ctx.lineWidth = Math.max(1.5, s * .05);
  for (let i = 0; i < K.ripples.length; i += 3) { const k = 1 - (ps - K.ripples[i + 2]) / Wk.life; if (!(k > 0) || k > 1.01) continue; const x = K.ripples[i] * s, y = K.ripples[i + 1] * s, r = s * (.3 + (1 - k) * .9);
    ctx.strokeStyle = `rgba(170,14,30,${(.6 * k).toFixed(3)})`; ctx.beginPath(); ctx.ellipse(x, y, r, r * .5, 0, 0, 6.2832); ctx.stroke(); }
  // viscera piles (1541): a dark heap of gore with a wet sheen, fading its last seconds; a fresh one bursts as it falls
  const Vs = BLOODSTORM.viscera;
  for (let i = 0; i < K.piles.length; i += 3) { const age = ps - K.piles[i + 2]; if (!(age >= 0) || age > Vs.life) continue; const x = K.piles[i] * s, y = K.piles[i + 1] * s, f = Math.min(1, (Vs.life - age) / Vs.fade), r = s * .3;
    ctx.fillStyle = `rgba(70,0,8,${(.85 * f).toFixed(3)})`; ctx.beginPath(); ctx.ellipse(x, y, r * 1.25, r * .6, 0, 0, 6.2832); ctx.fill();
    ctx.fillStyle = `rgba(128,6,20,${(.95 * f).toFixed(3)})`; for (let j = 0; j < 4; j++) { const ox = (j - 1.5) * r * .45, oy = -r * (.15 + .12 * (j % 2)); ctx.beginPath(); ctx.ellipse(x + ox, y + oy, r * .32, r * .26, j * .7, 0, 6.2832); ctx.fill(); }
    ctx.fillStyle = `rgba(232,222,203,${(.7 * f).toFixed(3)})`; ctx.beginPath(); ctx.ellipse(x + r * .35, y - r * .35, r * .14, r * .06, -.5, 0, 6.2832); ctx.fill(); // a shard of bone
    ctx.fillStyle = `rgba(255,150,150,${(.5 * f * (quiet ? .6 : .7 + .3 * Math.sin(now / 300 + i))).toFixed(3)})`; ctx.beginPath(); ctx.ellipse(x - r * .25, y - r * .32, r * .2, r * .07, 0, 0, 6.2832); ctx.fill(); // its wet sheen
    if (age < Vs.burst && !quiet) { const k = age / Vs.burst; ctx.fillStyle = `rgba(160,0,16,${(1 - k).toFixed(3)})`; for (let j = 0; j < 8; j++) { const a = j * .785 + i, d = s * (.2 + k * .9); ctx.beginPath(); ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d * .6 - s * .5 * Math.sin(Math.PI * k), s * .06 * (1 - k * .5), 0, 6.2832); ctx.fill(); } } }
  // the volatile blood flame's rings (1541): a red ring racing out with tongues of flame riding it
  const Vo = BLOODSTORM.volatile;
  for (let i = 0; i < K.waves.length; i += 3) { const k = (ps - K.waves[i + 2]) / Vo.life; if (!(k >= 0) || k > 1) continue; const x = K.waves[i] * s, y = K.waves[i + 1] * s, r = s * Vo.radius * (quiet ? .8 : .25 + .75 * Math.sqrt(k)), a = 1 - k * k;
    ctx.lineWidth = Math.max(2, s * .09 * (1 - k * .5)); ctx.strokeStyle = `rgba(200,16,24,${(.85 * a).toFixed(3)})`; ctx.beginPath(); ctx.ellipse(x, y, r, r * .55, 0, 0, 6.2832); ctx.stroke();
    for (let j = 0; j < Vo.tongues; j++) { const q = j * 6.2832 / Vo.tongues + (quiet ? 0 : k * 1.4), tx = x + Math.cos(q) * r, ty = y + Math.sin(q) * r * .55, h = s * (.3 + .25 * ((j * 5) % 3) / 2) * (1 - k * .6), w = s * .075;
      ctx.fillStyle = `rgba(255,${60 + (j % 3) * 30},30,${(.9 * a).toFixed(3)})`; ctx.beginPath(); ctx.moveTo(tx - w, ty); ctx.quadraticCurveTo(tx, ty - h * .5, tx, ty - h); ctx.quadraticCurveTo(tx, ty - h * .5, tx + w, ty); ctx.fill(); } }
  ctx.restore();
}
export function drawBloodstormWorld(ctx, g, s, now, quiet) {
  const K = bloodstormView(g), p = g.player; if (!K?.on || !p) return; const ps = Number(g.save?.playSeconds) || 0;
  ctx.save();
  if (K.smear > .02) { const x = (p.x + .5) * s, y = (p.y + .35) * s; ctx.fillStyle = `rgba(160,4,20,${(.75 * K.smear).toFixed(3)})`; ctx.beginPath(); ctx.ellipse(x, y, s * .42, s * .62, 0, 0, 6.2832); ctx.fill(); // she runs as blood
    ctx.fillStyle = `rgba(110,0,12,${(.8 * K.smear).toFixed(3)})`; for (let k = 0; k < 4; k++) { const dx = (k - 1.5) * s * .2, len = s * (.25 + .12 * ((k * 5) % 3)); ctx.beginPath(); ctx.ellipse(x + dx, y + s * .55 + len * .5, s * .06, len * .5, 0, 0, 6.2832); ctx.fill(); } }
  for (let i = 0; i < K.sprays.length; i += 3) { const t = (ps - K.sprays[i + 2]) / BLOODSTORM.blade.sprayLife; if (!(t >= 0) || t > 1) continue; const x = K.sprays[i] * s, y = K.sprays[i + 1] * s;
    ctx.fillStyle = `rgba(190,8,24,${(1 - t).toFixed(3)})`; for (let k = 0; k < 7; k++) { const a = k * .9 + i, d = s * (.15 + t * .7) * (.6 + .4 * ((k * 3) % 2)); ctx.beginPath(); ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d * .7 - s * t * .2, s * (.07 - t * .04), 0, 6.2832); ctx.fill(); } }
  // the banked blood-flame charges (1541): pips over her blade hand, lit while banked, a flash as she coats the blade
  if (K.charges > 0) { const Vs = BLOODSTORM.viscera, hx = (p.x + .5) * s + s * .34, hy = (p.y + .05) * s, pulse = quiet ? 1 : .8 + .2 * Math.sin(now / 160);
    for (let j = 0; j < Vs.bank; j++) { const x = hx, y = hy - j * s * .16, lit = j < K.charges; ctx.fillStyle = lit ? `rgba(255,60,40,${(.95 * pulse).toFixed(3)})` : "rgba(60,0,8,.55)"; ctx.beginPath(); ctx.arc(x, y, s * (lit ? .06 : .045), 0, 6.2832); ctx.fill();
      if (lit) { ctx.fillStyle = "rgba(255,210,170,.9)"; ctx.beginPath(); ctx.arc(x - s * .015, y - s * .015, s * .022, 0, 6.2832); ctx.fill(); } }
    const c = ps - K.coatAt; if (c >= 0 && c < .4) { const k = c / .4; ctx.strokeStyle = `rgba(255,70,40,${(1 - k).toFixed(3)})`; ctx.lineWidth = Math.max(1.5, s * .05); ctx.beginPath(); ctx.ellipse((p.x + .5) * s, (p.y + .5) * s, s * (.3 + k * .5), s * (.2 + k * .3), 0, 0, 6.2832); ctx.stroke(); } }
  // blood-soaked foes (1541): a thin red sheen and drops as it builds (never Soaked's full sheen), the gourd's faint gold tingle
  const Sk = BLOODSTORM.soak, T = now / 1000;
  for (let i = 0; i < K.soakFoes.length; i++) { const e = K.soakFoes[i], lv = K.soakLv[i]; if (!e || e.dead || !(lv > 0)) continue; const k = lv / Sk.cap, x = (e.x + .5) * s, y = (e.y + .3) * s, body = Math.max(1, (Number(e.bodyRadius) || .38) / .38);
    ctx.fillStyle = `rgba(176,10,26,${(.45 * k).toFixed(3)})`; ctx.beginPath(); ctx.ellipse(x, y, s * .32 * body, s * .22 * body, 0, 0, 6.2832); ctx.fill(); ctx.strokeStyle = `rgba(255,120,120,${(.5 * k).toFixed(3)})`; ctx.lineWidth = Math.max(1, s * .02); ctx.beginPath(); ctx.ellipse(x - s * .06, y - s * .05, s * .18 * body, s * .08 * body, 0, 3.4, 5.3); ctx.stroke();
    ctx.fillStyle = `rgba(150,4,18,${(.85 * k).toFixed(3)})`; const n = 1 + Math.round(2 * k); for (let j = 0; j < n; j++) { const ph = quiet ? .3 : (T * 1.4 + j / n + i * .37) % 1; ctx.beginPath(); ctx.ellipse(x + (j - (n - 1) / 2) * s * .15, y - s * .1 + ph * s * .45, s * .04, s * .06, 0, 0, 6.2832); ctx.fill(); }
    const sp = ps - K.soakSpark[i]; if (sp >= 0 && sp < Sk.tingle.life) { const f = 1 - sp / Sk.tingle.life; ctx.lineCap = "round";
      for (let pass = 0; pass < 2; pass++) { ctx.strokeStyle = pass ? `rgba(255,208,74,${(.95 * f).toFixed(3)})` : `rgba(18,13,8,${(.6 * f).toFixed(3)})`; ctx.lineWidth = Math.max(1, s * (pass ? .02 : .05)); ctx.beginPath();
        for (let j = 0; j < 3; j++) { const a = j * 2.1 + i + (quiet ? 0 : Math.floor(T * 14)), r0 = s * .12, r1 = s * .28; ctx.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0 * .7); ctx.lineTo(x + Math.cos(a + .4) * (r0 + r1) / 2, y + Math.sin(a + .4) * (r0 + r1) * .3); ctx.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1 * .7); } ctx.stroke(); } } }
  ctx.restore();
}

// The Atlas (main.ts, beside the Stormwheel's storm, stormwheel-render.ts drawStormAtlas): a red haze over the Blood Bus's section,
// its rain slanting through it and a small yellow bus in it; the section it reddened under a fainter haze while its stain lasts.
// `view`: the Atlas's { x, y, panX, panY, zoom }; `cell`: a section's size on it.
export function drawBloodAtlas(ctx, save, w, h, cell, view, now) {
  const marks = bloodAtlasMarks(save); if (!marks.length) return false; const t = now / 1000;
  ctx.save();
  for (const m of marks) { const cx = w / 2 + (m.rx - view.x) * cell + (Number(view.panX) || 0), cy = h / 2 + (m.ry - view.y) * cell + (Number(view.panY) || 0); if (cx < -cell || cy < -cell || cx > w + cell || cy > h + cell) continue;
    const r = cell * .62, k = m.k, g = ctx.createRadialGradient(cx, cy, r * .1, cx, cy, r); g.addColorStop(0, `rgba(190,10,28,${(.75 * k).toFixed(3)})`); g.addColorStop(1, "rgba(120,0,12,0)");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.2832); ctx.fill();
    ctx.strokeStyle = `rgba(230,40,50,${(.55 * k).toFixed(3)})`; ctx.lineWidth = Math.max(1, cell * .025); ctx.beginPath();
    for (let i = 0; i < 7; i++) { const fx = ((i * .618 + .1) % 1) - .5, fy = ((t * .5 + i * .383) % 1) - .5, x = cx + fx * r * 1.3, y = cy + fy * r * 1.3; ctx.moveTo(x, y); ctx.lineTo(x - cell * .05, y + cell * .14); } ctx.stroke();
    if (m.bus) { const bw = cell * .36, bh = cell * .16; ctx.fillStyle = "#f2c418"; ctx.strokeStyle = "#3a0005"; ctx.lineWidth = Math.max(1, cell * .02); ctx.fillRect(cx - bw / 2, cy - bh / 2, bw, bh); ctx.strokeRect(cx - bw / 2, cy - bh / 2, bw, bh);
      ctx.fillStyle = "#b0000f"; ctx.fillRect(cx - bw * .35, cy - bh * .1, bw * .7, bh * .3);
      if (cell >= 28) { ctx.font = `bold ${Math.max(9, Math.round(cell * .13))}px sans-serif`; ctx.textAlign = "center"; ctx.fillStyle = "#ffd6d6"; ctx.fillText(BLOOD_ATLAS.label, cx, cy + r * .9); } } }
  ctx.restore(); return true;
}
