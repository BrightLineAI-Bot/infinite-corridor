// The Wallwright in Standard View (2026-12-28; design catalogue M2). Seen from above and a little in front, as every creature here, side-on
// to its heading (flipped as it faces left or right): a hunched mason-beetle about three tiles long. A domed carapace of dark slate with a
// seam down its back and dried mortar spattered on it; a blunt head with short mandibles and a lamp burning where an eye should be; six
// stubby legs walking a tripod gait (three planted, three swinging, by the tiles it has walked); a broad trowel on its foreleg that rises
// through a windup; and on its back a hod, a frame of old timber bound with iron, holding dressed stones that empty as it builds (gone in
// Load-Bearing, the frame cracked). In Boulder Charge it hugs a boulder of its own blocks in front of it; dazed, stone chips circle its head.
// Cheap: the carapace, the head, the hod's frame, a stone and the boulder are painted once each into small canvases per size (the haunts'
// way, monster-render.ts cachedHaunt; bounded at WALL_FORM.sprites) and stamped; the lamp's glow is one cached sprite; the legs and the
// trowel are a few strokes a frame. No gradient a frame, nothing allocated a frame. Reduced motion: no bob, no flicker, the legs hold.
// Its ground (drawWallGround): the marks of its moves (the cells of a course or a pillbox to come, the mortar's rings, the boulder's lane,
// the trowel's arc, the drop's landing; DANGER pink while marked), its wet mortar, the sentries' bolts, stones in the air, dust and cracks.
// Its stonework is drawn by the map (renderer.ts buildTile, as her own blocks); a stand-in (WORKS_KIND) adds the wet mortar in the joints,
// the cracks of an old course and a pillbox's slit with its sentry's bolt glinting in it.
// Reads only the pose contract (wallwright.ts); pure drawing.
import { WALL, WALL_KIND, WORKS_KIND, wallHeading, workOwner, workOf } from "./wallwright.js?v=r1493-f8c00c5ceba1";

const TAU = Math.PI * 2;
export const WALL_ART = Object.freeze({ shell: "#4a3d31", shellLight: "#6d5b48", shellDark: "#271f18", seam: "#1c1611", mortar: "#cfc6b4", mortarWet: "#9a917f", outline: "#140f0b",
  head: "#3a2f25", mandible: "#1e1812", leg: "#2e251c", legFar: "#1f1913", lamp: "#ffd36a", lampCore: "#fff4c8", lampRim: "#a8641c", trowel: "#b9bec4", trowelEdge: "#e8ecef",
  trowelDark: "#5d6268", haft: "#6b4a2c", timber: "#7a5634", timberDark: "#4a321c", iron: "#3c3f44", stone: "#a9aeb5", stoneLight: "#c9cdd2", stoneDark: "#6e737a",
  shadow: "rgba(0,0,0,.28)", dust: "rgba(200,186,160,", spark: "rgba(255,214,120,", slit: "#0e0c0a", bolt: "#e8dcc0", boltHead: "#ffe08a" });
export const WALL_DANGER = Object.freeze({ fill: "rgba(255,80,190,.16)", fillStrong: "rgba(255,80,190,.32)", edge: "rgba(255,130,210,.75)" });
// sizes in tiles (facing right, the origin under the middle of its body): the carapace, the head and lamp, the legs' roots and reach, the
// trowel's shoulder and reach, the hod's frame and its stones' rows, the boulder, the lift a level, the sprite cache's bound
export const WALL_FORM = Object.freeze({ shellX: -.1, shellY: -.62, shellRx: 1.05, shellRy: .58, headX: .98, headY: -.5, headR: .36, lampX: 1.22, lampY: -.58, lampR: .1, glow: .34,
  legRoots: Object.freeze([.6, 0, -.6]), legReach: .62, legFarY: -.36, legKnee: .3, stride: .22, step: 2.6, lift: .1,
  shoulderX: .78, shoulderY: -.38, armLen: .62, raise: .75, bladeLen: .42, bladeW: .2,
  hodX: -.25, hodY: -1.42, hodW: 1.0, hodH: .46, rows: Object.freeze([3, 2, 1]), stoneW: .32, stoneH: .17,
  boulderR: .5, boulderX: 1.55, boulderY: -.55, levelLift: .17, bob: .03, sprites: 24, dazeChips: 3 });
const sprites = new Map();
export const wallSpriteCount = () => sprites.size;
const canMake = () => typeof document !== "undefined" && typeof document.createElement === "function";
function sprite(key, w, h, paint) {
  if (!canMake()) return null; let c = sprites.get(key);
  if (!c) { c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); if (!g) return null; paint(g); sprites.set(key, c); if (sprites.size > WALL_FORM.sprites) sprites.delete(sprites.keys().next().value); }
  return c;
}
// the carapace: a dome of slate, its seam and plates, spatters of dried mortar; painted with its centre at (cx, cy), `u` pixels a tile
function paintShell(g, cx, cy, u, cracked) {
  const A = WALL_ART, F = WALL_FORM, rx = F.shellRx * u, ry = F.shellRy * u, line = Math.max(1, u * .04);
  g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, TAU); g.fillStyle = A.shell; g.fill(); g.lineWidth = line * 1.4; g.strokeStyle = A.outline; g.stroke();
  g.beginPath(); g.ellipse(cx - rx * .08, cy - ry * .28, rx * .78, ry * .5, 0, Math.PI * 1.05, Math.PI * 1.95); g.strokeStyle = A.shellLight; g.lineWidth = Math.max(1, u * .07); g.stroke(); // the dome's light
  g.beginPath(); g.moveTo(cx - rx * .95, cy + ry * .05); g.quadraticCurveTo(cx, cy - ry * .2, cx + rx * .9, cy + ry * .02); g.strokeStyle = A.seam; g.lineWidth = line * 1.2; g.stroke(); // the seam
  for (const k of [-.45, .1, .55]) { g.beginPath(); g.ellipse(cx + rx * k, cy + ry * .2, rx * .2, ry * .55, 0, Math.PI * 1.15, Math.PI * 1.85); g.strokeStyle = A.shellDark; g.lineWidth = line; g.stroke(); } // plates
  const dabs = [[-.6, -.2, .08], [-.2, .3, .06], [.3, -.32, .07], [.6, .25, .05], [.05, .05, .045]];
  for (const [x, y, r] of dabs) { g.beginPath(); g.ellipse(cx + rx * x, cy + ry * y, u * r, u * r * .6, .3, 0, TAU); g.fillStyle = A.mortar; g.fill(); }
  if (cracked) { g.strokeStyle = A.outline; g.lineWidth = line; g.beginPath(); g.moveTo(cx - rx * .3, cy - ry * .8); g.lineTo(cx - rx * .18, cy - ry * .3); g.lineTo(cx - rx * .3, cy + ry * .1); g.moveTo(cx + rx * .35, cy - ry * .7); g.lineTo(cx + rx * .45, cy - ry * .2); g.stroke(); }
}
// the head: blunt and plated, short mandibles, the lamp's socket (the lamp itself is drawn over it, lit)
function paintHead(g, cx, cy, u) {
  const A = WALL_ART, F = WALL_FORM, r = F.headR * u, line = Math.max(1, u * .04);
  g.beginPath(); g.moveTo(cx + r * .7, cy + r * .35); g.lineTo(cx + r * 1.25, cy + r * .55); g.lineTo(cx + r * .8, cy + r * .75); g.closePath();
  g.moveTo(cx + r * .55, cy + r * .6); g.lineTo(cx + r * 1.05, cy + r * .95); g.lineTo(cx + r * .45, cy + r * .85); g.closePath(); g.fillStyle = A.mandible; g.fill(); g.strokeStyle = A.outline; g.lineWidth = line; g.stroke();
  g.beginPath(); g.ellipse(cx, cy, r * 1.05, r * .85, -.15, 0, TAU); g.fillStyle = A.head; g.fill(); g.lineWidth = line * 1.3; g.strokeStyle = A.outline; g.stroke();
  g.beginPath(); g.ellipse(cx - r * .15, cy - r * .35, r * .6, r * .28, -.2, Math.PI, TAU); g.strokeStyle = A.shellLight; g.lineWidth = Math.max(1, u * .05); g.stroke();
  g.beginPath(); g.arc(cx + (F.lampX - F.headX) * u, cy + (F.lampY - F.headY) * u, F.lampR * u * 1.35, 0, TAU); g.fillStyle = A.lampRim; g.fill(); g.strokeStyle = A.outline; g.lineWidth = line; g.stroke();
}
// the hod's frame: two uprights and rails of timber bound with iron, open on top; cracked in Load-Bearing
function paintHod(g, x0, y0, w, h, u, cracked, part = 2) {
  const A = WALL_ART, line = Math.max(1, u * .04);
  if (part !== 1) { g.fillStyle = A.timberDark; g.fillRect(x0, y0 + h * .2, w, h * .8); } // its back board (behind its stones)
  if (part === 0) return;
  g.fillStyle = A.timber; g.fillRect(x0, y0 + h * .78, w, h * .22); g.fillRect(x0, y0 + h * .2, w * .06, h * .8); g.fillRect(x0 + w * .94, y0 + h * .2, w * .06, h * .8);
  g.fillStyle = A.iron; g.fillRect(x0 + w * .22, y0 + h * .74, w * .06, h * .26); g.fillRect(x0 + w * .72, y0 + h * .74, w * .06, h * .26);
  g.strokeStyle = A.outline; g.lineWidth = line; g.strokeRect(x0, y0 + h * .3, w, h * .7);
  if (cracked) { g.beginPath(); g.moveTo(x0 + w * .45, y0 + h * .78); g.lineTo(x0 + w * .52, y0 + h); g.moveTo(x0 + w * .08, y0 + h * .5); g.lineTo(x0 + w * .02, y0 + h * .8); g.stroke(); }
}
function paintStone(g, w, h) {
  const A = WALL_ART; g.fillStyle = A.stone; g.fillRect(1, 1, w - 2, h - 2); g.fillStyle = A.stoneLight; g.fillRect(1, 1, w - 2, Math.max(1, (h - 2) * .35));
  g.fillStyle = A.stoneDark; g.fillRect(1, h - 1 - Math.max(1, (h - 2) * .25), w - 2, Math.max(1, (h - 2) * .25)); g.strokeStyle = A.outline; g.lineWidth = 1; g.strokeRect(1, 1, w - 2, h - 2);
}
function paintBoulder(g, c, r) {
  const A = WALL_ART; g.beginPath(); g.arc(c, c, r, 0, TAU); g.fillStyle = A.stoneDark; g.fill(); g.strokeStyle = A.outline; g.lineWidth = Math.max(1, r * .08); g.stroke();
  const blocks = [[-.45, -.35, .5, .34], [.05, -.55, .45, .32], [-.1, -.05, .55, .34], [-.62, .12, .42, .3], [.18, .32, .42, .3], [-.3, .45, .36, .26]];
  for (const [x, y, w, h] of blocks) { g.fillStyle = A.stone; g.fillRect(c + x * r, c + y * r, w * r, h * r); g.fillStyle = A.stoneLight; g.fillRect(c + x * r, c + y * r, w * r, h * r * .3); g.strokeStyle = A.mortar; g.lineWidth = Math.max(1, r * .05); g.strokeRect(c + x * r, c + y * r, w * r, h * r); }
  g.beginPath(); g.arc(c, c, r, 0, TAU); g.strokeStyle = A.outline; g.lineWidth = Math.max(1, r * .07); g.stroke();
}
function paintGlow(g, c, r) {
  if (typeof g.createRadialGradient !== "function") return; const gr = g.createRadialGradient(c, c, 0, c, c, r);
  gr.addColorStop(0, "rgba(255,226,140,.75)"); gr.addColorStop(.4, "rgba(255,190,80,.32)"); gr.addColorStop(1, "rgba(255,170,60,0)"); g.fillStyle = gr; g.fillRect(0, 0, c * 2, c * 2);
}
// a leg: root (rx, ry) on the body, its foot planted or swinging (the tripod: legs 0 and 2 of one side with 1 of the other), knee raised
function leg(ctx, u, rx, ry, i, side, step, still, far) {
  const F = WALL_FORM, ph = step * F.step + ((i + (side > 0 ? 1 : 0)) % 2 ? Math.PI : 0), swing = still ? 0 : Math.sin(ph), up = still ? 0 : Math.max(0, Math.cos(ph)) * F.lift;
  // the far side's knees rise over its back edge; the near side's bow out below its shell, short and stubby
  const fx = rx + F.legReach * (i - 1) * .35 + swing * F.stride, fy = far ? F.legFarY : .14, kx = (rx + fx) / 2 + (i - 1) * .1, ky = far ? Math.min(ry, fy) - F.legKnee - up * 1.5 : (ry + fy) / 2 - .02 - up * .6;
  ctx.beginPath(); ctx.moveTo(rx * u, ry * u); ctx.lineTo(kx * u, ky * u); ctx.lineTo(fx * u, (fy - up) * u);
  ctx.strokeStyle = WALL_ART.outline; ctx.lineWidth = Math.max(2, u * (far ? .1 : .15)); ctx.stroke(); ctx.strokeStyle = far ? WALL_ART.legFar : WALL_ART.leg; ctx.lineWidth = Math.max(1.2, u * (far ? .065 : .1)); ctx.stroke();
  if (!far) { ctx.fillStyle = WALL_ART.outline; ctx.beginPath(); ctx.ellipse(fx * u, (fy - up) * u, u * .07, u * .035, 0, 0, Math.PI * 2); ctx.fill(); } // a blunt foot
}
// The pose drawn (pure, for the tests and both views): its lift in tiles, the trowel's raise, its hod's stones shown, whether it is dazed
export function wallStance(e, now = 0, reduce = false) {
  const lift = Math.max(0, Number(e.wallLift) || 0) * WALL_FORM.levelLift + (reduce || e.dead ? 0 : Math.sin(now / 260) * WALL_FORM.bob), trowel = Math.max(0, Math.min(1, Number(e.wallTrowel) || 0));
  const hod = Math.max(0, Math.min(WALL.hod.max, Number(e.wallHod) || 0)), shown = Math.round(hod / WALL.hod.max * WALL_FORM.rows.reduce((a, b) => a + b, 0));
  return { lift, trowel, shown, dazed: e.wallState === "dazed", boulder: Math.max(0, Math.min(1, Number(e.wallBoulder) || 0)), cracked: e.wallPhase === 2, flip: (e.facingX || wallHeading(e).x || 1) < 0 ? -1 : 1 };
}
export function drawWall(ctx, e, s, now, ox = 0, oy = 0, presentation = null, enemies = null) {
  if (e?.kind === WORKS_KIND) return drawWork(ctx, e, s, now, ox, oy, presentation, enemies);
  if (e?.kind !== WALL_KIND) return false;
  const reduce = !!(presentation?.reduceMotion || presentation?.safeMode), A = WALL_ART, F = WALL_FORM, q = wallStance(e, now, reduce), u = s * Math.max(.6, Number(e.scale) || 1) / 1.5;
  const gx = (e.x + ox + .5) * s, gy = (e.y + oy + .82) * s, still = reduce || e.dead || e.wallState === "dazed";
  ctx.save(); if (e.dead) ctx.globalAlpha *= .6;
  ctx.fillStyle = A.shadow; ctx.beginPath(); ctx.ellipse(gx, gy - q.lift * s * .15, u * 1.35, u * .34, 0, 0, TAU); ctx.fill();
  ctx.save(); ctx.translate(gx, gy - q.lift * s); ctx.scale(q.flip, 1);
  const step = Number(e.wallStep) || 0;
  for (let i = 0; i < 3; i++) leg(ctx, u, F.legRoots[i] * .9, F.shellY - .1, i, -1, step, still, true); // the far side's legs, behind its body
  // its body: the carapace, then the hod, its stones, then the head
  const uk = Math.max(8, Math.round(u)), sw = Math.ceil(uk * 2.4), sh = Math.ceil(uk * 1.5);
  const shell = sprite(`shell:${uk}:${q.cracked ? 1 : 0}`, sw, sh, (g) => paintShell(g, sw / 2, sh / 2, uk, q.cracked));
  if (shell) ctx.drawImage(shell, F.shellX * u - sw / 2 * (u / uk), F.shellY * u - sh / 2 * (u / uk), sw * (u / uk), sh * (u / uk)); else paintShell(ctx, F.shellX * u, F.shellY * u, u, q.cracked);
  const hx = (F.hodX - F.hodW / 2) * u, hy = F.hodY * u, hw = F.hodW * u, hh = F.hodH * u, hsw = Math.ceil(F.hodW * uk) + 2, hsh = Math.ceil(F.hodH * uk) + 2;
  const back = sprite(`hodb:${uk}`, hsw, hsh, (g) => paintHod(g, 1, 1, F.hodW * uk, F.hodH * uk, uk, false, 0));
  if (back) ctx.drawImage(back, hx, hy, hw + 2 * u / uk, hh + 2 * u / uk); else paintHod(ctx, hx, hy, hw, hh, u, false, 0);
  // the stones in its hod: rows of dressed blocks, the top first to go
  let left = q.shown, row = 0; const stw = F.stoneW * u, sth = F.stoneH * u, sk = sprite(`stone:${Math.round(stw)}:${Math.round(sth)}`, Math.max(3, Math.round(stw)), Math.max(3, Math.round(sth)), (g) => paintStone(g, Math.max(3, Math.round(stw)), Math.max(3, Math.round(sth))));
  for (const n of F.rows) { const y = hy + hh * .78 - (row + 1) * sth; for (let k = 0; k < n && left > 0; k++, left--) { const x = F.hodX * u - (n * stw) / 2 + k * stw + (row % 2) * stw * .1;
      if (sk) ctx.drawImage(sk, x, y, stw, sth); else { ctx.fillStyle = A.stone; ctx.fillRect(x, y, stw - 1, sth - 1); } } row++; }
  const hod = sprite(`hodf:${uk}:${q.cracked ? 1 : 0}`, hsw, hsh, (g) => paintHod(g, 1, 1, F.hodW * uk, F.hodH * uk, uk, q.cracked, 1));
  if (hod) ctx.drawImage(hod, hx, hy, hw + 2 * u / uk, hh + 2 * u / uk); else paintHod(ctx, hx, hy, hw, hh, u, q.cracked, 1);
  const hr = Math.ceil(F.headR * uk * 3.2), head = sprite(`head:${uk}`, hr, hr, (g) => paintHead(g, hr * .4, hr * .5, uk));
  if (head) ctx.drawImage(head, F.headX * u - hr * .4 * (u / uk), F.headY * u - hr * .5 * (u / uk), hr * (u / uk), hr * (u / uk)); else paintHead(ctx, F.headX * u, F.headY * u, u);
  // the lamp: its glow (one cached sprite) and its flame
  const lx = F.lampX * u, ly = F.lampY * u, gr = Math.ceil(F.glow * uk * 2), glow = sprite(`glow:${uk}`, gr * 2, gr * 2, (g) => paintGlow(g, gr, gr)), flick = reduce ? 1 : .9 + .1 * Math.sin(now / 90);
  if (glow && !e.dead) { ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha *= .9 * flick; ctx.drawImage(glow, lx - gr * (u / uk), ly - gr * (u / uk), gr * 2 * (u / uk), gr * 2 * (u / uk)); ctx.globalAlpha /= .9 * flick; ctx.globalCompositeOperation = "source-over"; }
  ctx.beginPath(); ctx.arc(lx, ly, F.lampR * u, 0, TAU); ctx.fillStyle = e.dead ? A.lampRim : A.lamp; ctx.fill(); ctx.beginPath(); ctx.arc(lx + F.lampR * u * .2, ly - F.lampR * u * .25, F.lampR * u * .45, 0, TAU); ctx.fillStyle = A.lampCore; ctx.fill();
  for (let i = 0; i < 3; i++) leg(ctx, u, F.legRoots[i], F.shellY + F.shellRy * .75, i, 1, step, still, false); // the near side's legs, from under its shell's rim
  // the trowel on its foreleg: up through a windup, down on the smack
  const sx = F.shoulderX * u, sy = F.shoulderY * u, a = -.25 - q.trowel * F.raise * 1.6, ex = sx + Math.cos(a) * F.armLen * u, ey = sy + Math.sin(a) * F.armLen * u;
  ctx.lineCap = "round"; ctx.strokeStyle = A.outline; ctx.lineWidth = Math.max(2, u * .14); ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke(); ctx.strokeStyle = A.leg; ctx.lineWidth = Math.max(1.2, u * .09); ctx.stroke();
  const ba = a + .5, bx = ex + Math.cos(ba) * F.bladeLen * u, by = ey + Math.sin(ba) * F.bladeLen * u, nx = -Math.sin(ba) * F.bladeW * u, ny = Math.cos(ba) * F.bladeW * u;
  ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(ex + nx * .5 + (bx - ex) * .25, ey + ny * .5 + (by - ey) * .25); ctx.lineTo(bx, by); ctx.lineTo(ex - nx * .5 + (bx - ex) * .25, ey - ny * .5 + (by - ey) * .25); ctx.closePath();
  ctx.fillStyle = A.trowel; ctx.fill(); ctx.strokeStyle = A.trowelDark; ctx.lineWidth = Math.max(1, u * .035); ctx.stroke(); ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(bx, by); ctx.strokeStyle = A.trowelEdge; ctx.lineWidth = Math.max(1, u * .025); ctx.stroke();
  if (q.trowel > .05) { ctx.fillStyle = A.mortarWet; ctx.beginPath(); ctx.ellipse((ex + bx) / 2, (ey + by) / 2, u * .1, u * .06, ba, 0, TAU); ctx.fill(); } // a dollop of mortar on the blade
  // the boulder in its arms
  if (q.boulder > 0 && !e.dead) { const br = F.boulderR * u * (.5 + .5 * q.boulder), bs = Math.ceil(F.boulderR * uk * 2.2), b = sprite(`boulder:${uk}`, bs, bs, (g) => paintBoulder(g, bs / 2, F.boulderR * uk)), roll = e.wallState === "charge" && !reduce ? (Number(e.wallStep) || 0) * 2.2 : 0;
    ctx.save(); ctx.translate(F.boulderX * u, F.boulderY * u + (1 - q.boulder) * u * .4); ctx.rotate(roll); const k = br / (F.boulderR * uk); if (b) ctx.drawImage(b, -bs / 2 * k, -bs / 2 * k, bs * k, bs * k); else paintBoulder(ctx, 0, br); ctx.restore(); }
  // dazed: chips of stone circling its head
  if (q.dazed && !e.dead) { const t = reduce ? 0 : now / 1000; for (let i = 0; i < F.dazeChips; i++) { const ang = t * 3.4 + i * TAU / F.dazeChips; ctx.fillStyle = i % 2 ? A.stoneLight : A.spark + ".9)"; ctx.fillRect(F.headX * u + Math.cos(ang) * u * .45 - u * .05, F.headY * u - u * .55 + Math.sin(ang) * u * .12 - u * .05, u * .1, u * .1); } }
  if (e.hitFlash > 0 && !e.dead) { ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = Math.min(.35, e.hitFlash * 2); ctx.fillStyle = "#fff6ea"; ctx.beginPath(); ctx.ellipse(F.shellX * u, F.shellY * u, F.shellRx * u, F.shellRy * u, 0, 0, TAU); ctx.fill(); ctx.globalCompositeOperation = "source-over"; }
  ctx.restore(); ctx.restore();
  return true;
}
// a stand-in: its structure's wet mortar and cracks, a pillbox's slit and its sentry's bolt (the blocks themselves are the map's)
function drawWork(ctx, e, s, now, ox, oy, presentation, enemies) {
  if (e.dead) return true; const owner = workOwner(e, enemies), W = workOf(owner, e); if (!W) return true;
  const A = WALL_ART, reduce = !!(presentation?.reduceMotion || presentation?.safeMode), px = (x) => (x + ox + .5) * s, py = (y, level) => (y + oy + .5) * s - level * s * .16;
  ctx.save(); const old = W.t > W.life - 3;
  for (const c of W.cells) { if (!c.on) continue; const x = px(c.x), y = py(c.y, c.level);
    ctx.strokeStyle = A.mortarWet; ctx.lineWidth = Math.max(1, s * .04); ctx.beginPath(); ctx.moveTo(x - s * .44, y - s * .02); ctx.lineTo(x + s * .44, y - s * .02); ctx.stroke(); // the wet joint
    ctx.fillStyle = A.mortar; ctx.fillRect(x - s * .3, y + s * .02, s * .05, s * .07); ctx.fillRect(x + s * .18, y + s * .02, s * .04, s * .05); // drips
    if (old && (reduce || Math.sin(now / 120 + c.x) > -.3)) { ctx.strokeStyle = A.outline; ctx.lineWidth = Math.max(1, s * .03); ctx.beginPath(); ctx.moveTo(x - s * .1, y - s * .3); ctx.lineTo(x, y - s * .1); ctx.lineTo(x - s * .05, y + s * .15); ctx.stroke(); } }
  if (W.kind === "pillbox") { let cx = 0, cy = 0, n = 0; for (const c of W.cells) if (c.on) { cx += c.x; cy += c.y; n++; } cx /= n || 1; cy /= n || 1;
    const x = px(cx), y = py(cy, WALL.block.level), sl = Math.atan2(W.sy, W.sx);
    // the sentry's helm over the top, its eye on the slit's way; the slit on the rim toward its aim, the bolt glinting in it before it looses
    ctx.beginPath(); ctx.ellipse(x, y - s * .1, s * .3, s * .22, 0, Math.PI, TAU); ctx.fillStyle = A.iron; ctx.fill(); ctx.strokeStyle = A.outline; ctx.lineWidth = Math.max(1, s * .04); ctx.stroke();
    ctx.beginPath(); ctx.arc(x + W.sx * s * .12, y - s * .2, s * .05, 0, TAU); ctx.fillStyle = A.lamp; ctx.fill();
    const rx = x + W.sx * s * .95, ry = y + W.sy * s * .7 - s * .1; ctx.save(); ctx.translate(rx, ry); ctx.rotate(sl); ctx.fillStyle = A.slit; ctx.fillRect(-s * .08, -s * .2, s * .16, s * .4);
    if (W.next < .35) { const k = reduce ? 1 : .6 + .4 * Math.sin(now / 40); ctx.fillStyle = A.boltHead; ctx.globalAlpha *= k; ctx.fillRect(-s * .03, -s * .05, s * .14, s * .1); }
    ctx.restore(); }
  ctx.restore(); return true;
}
// ---------------------------------------------------------------- its ground
export function drawWallGround(ctx, e, s, now, opts = {}) {
  const F = e?.wallFx; if (!F || e.kind !== WALL_KIND) return false;
  const A = WALL_ART, D = WALL_DANGER, quiet = !!opts.quiet, px = (x) => (x + .5) * s, py = (y) => (y + .62) * s, pulse = quiet ? .8 : .7 + .3 * Math.sin(now / 110);
  ctx.save();
  for (const q of F.patches) { if (!q.on) continue; const fade = Math.min(1, (q.life - q.t) / .6), x = px(q.x), y = py(q.y);
    ctx.globalAlpha = .75 * fade; ctx.fillStyle = A.mortarWet; ctx.beginPath(); ctx.ellipse(x, y, q.r * s, q.r * s * .62, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = A.mortar; for (let i = 0; i < 3; i++) { const a = i * 2.1 + q.x; ctx.beginPath(); ctx.ellipse(x + Math.cos(a) * q.r * s * .45, y + Math.sin(a) * q.r * s * .3, q.r * s * .22, q.r * s * .14, a, 0, TAU); ctx.fill(); }
    ctx.globalAlpha = 1; }
  for (const q of F.marks) { if (!q.on) continue; const k = q.total > 0 ? 1 - q.warn / q.total : 1, live = q.warn > 0;
    ctx.fillStyle = live ? D.fill : D.fillStrong; ctx.strokeStyle = D.edge; ctx.lineWidth = Math.max(1, s * .05); ctx.globalAlpha = live ? pulse : 1;
    if (q.kind === "cell") { const x = q.x * s, y = (q.y + .12) * s; ctx.fillRect(x + s * .06, y + s * .06, s * .88, s * .88); ctx.strokeRect(x + s * .06, y + s * .06, s * .88, s * .88); ctx.fillStyle = D.fillStrong; ctx.fillRect(x + s * .06, y + s * .06 + s * .88 * (1 - k), s * .88, s * .88 * k); }
    else if (q.kind === "ring" || q.kind === "drop") { ctx.beginPath(); ctx.ellipse(px(q.x), py(q.y), q.r * s, q.r * s * .62, 0, 0, TAU); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.ellipse(px(q.x), py(q.y), q.r * s * k, q.r * s * .62 * k, 0, 0, TAU); ctx.fillStyle = D.fillStrong; ctx.fill(); }
    else if (q.kind === "lane") { const a = Math.atan2(q.ay, q.ax); ctx.save(); ctx.translate(px(q.x), py(q.y)); ctx.rotate(a); ctx.fillRect(0, -q.w * s, q.len * s, q.w * s * 2); ctx.strokeRect(0, -q.w * s, q.len * s, q.w * s * 2); ctx.fillStyle = D.fillStrong; ctx.fillRect(0, -q.w * s, q.len * s * k, q.w * s * 2); ctx.restore(); }
    else if (q.kind === "arc") { const a = Math.atan2(q.ay, q.ax); ctx.beginPath(); ctx.moveTo(px(q.x), py(q.y)); ctx.arc(px(q.x), py(q.y), q.r * s, a - q.w, a + q.w); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    ctx.globalAlpha = 1; }
  for (const q of F.bolts) { if (!q.on) continue; const x = px(q.x), y = py(q.y) - s * .35, m = Math.hypot(q.vx, q.vy) || 1, ux = q.vx / m, uy = q.vy / m;
    ctx.strokeStyle = A.bolt; ctx.lineWidth = Math.max(1.5, s * .05); ctx.beginPath(); ctx.moveTo(x - ux * s * .45, y - uy * s * .45); ctx.lineTo(x, y); ctx.stroke(); ctx.fillStyle = A.boltHead; ctx.beginPath(); ctx.arc(x, y, Math.max(1.5, s * .05), 0, TAU); ctx.fill(); }
  for (const q of F.stones) { if (!q.on) continue; const k = Math.min(1, q.t / q.life), x = px(q.x0 + (q.x1 - q.x0) * k), y = py(q.y0 + (q.y1 - q.y0) * k) - Math.sin(Math.PI * k) * q.h * s, w = s * .26;
    ctx.fillStyle = A.stone; ctx.fillRect(x - w / 2, y - w / 2, w, w * .7); ctx.strokeStyle = A.outline; ctx.lineWidth = 1; ctx.strokeRect(x - w / 2, y - w / 2, w, w * .7); }
  for (const q of F.bursts) { if (!q.on) continue; const k = q.t / q.life, x = px(q.x), y = py(q.y); ctx.globalAlpha = 1 - k;
    if (q.kind === 1) { ctx.strokeStyle = A.stoneLight; ctx.lineWidth = Math.max(1, s * .04); for (let i = 0; i < 5; i++) { const a = i * 1.26; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * q.r * s * k * .3, y + Math.sin(a) * q.r * s * k * .2); ctx.lineTo(x + Math.cos(a) * q.r * s * k, y + Math.sin(a) * q.r * s * k * .62); ctx.stroke(); } }
    else { ctx.strokeStyle = q.kind === 2 ? A.mortar : A.dust + ".8)"; ctx.lineWidth = Math.max(1.5, s * .07 * (1 - k)); ctx.beginPath(); ctx.ellipse(x, y, q.r * s * (.4 + .6 * k), q.r * s * .62 * (.4 + .6 * k), 0, 0, TAU); ctx.stroke(); }
    ctx.globalAlpha = 1; }
  ctx.restore(); return true;
}
