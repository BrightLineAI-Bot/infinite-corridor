// The White Mitre in Standard View (mitre.ts, mitre-generals.ts, mitre-run.ts): its generals' bodies (monster-render.ts BODY.glazier,
// BODY.concord, BODY.ligature, BODY.ligatureAnchor), its things (renderer.ts, objects of MITRE_KINDS) and the marks on its floors that the
// shared telegraphs cannot draw (renderer.ts, under the creatures): the span's drop, the Glazier's walls, the poured bar, the kilns'
// channels venting in turn, the crazing about to burst; the Concord's beams; the Ligature's snapping rows, its sagging segment, its
// cables. Every danger mark uses the shared danger colours (monster-pack.ts DANGER) and stands for the whole windup. Drawn from paths
// only: no gradients, nothing allocated a frame. The art reads only the pose contract and the creatures' kept state (never timing but the
// windup share). `quiet` (reduced motion) stills sway and flicker.
import { HOMEWORLD_LOOK as L } from "./machine-homeworld.js?v=r1244-72854d09bb42";
import { DANGER } from "./monster-pack.js?v=r1244-72854d09bb42";
import { MITRE_GENERALS, generalWindup } from "./mitre-generals.js?v=r1244-72854d09bb42";

const TAU = Math.PI * 2, GL = MITRE_GENERALS.glazier, CO = MITRE_GENERALS.concord, LI = MITRE_GENERALS.ligature;
const GREEN = "#5d7154", GREEN_DARK = "#3f4f3a", BRONZE = "#a7793f", CLOUD = "#eef0f4", CLOUD_DEEP = "#cfd5de", EMBER = "#ff8a3d";
const shadow = (c, x, y, rx, ry) => { c.fillStyle = L.shadow; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU); c.fill(); };
function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r); c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h); c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r); c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y); c.closePath(); }
const pose = (e) => String(e?.generalPose || "");

// ---------------------------------------------------------------- the Glazier
// A tall figure in thick glossy glaze-armour: a bell of a skirt, a rounded helm with one slot, a long iron ladle in both hands like a
// halberd (raised back in a windup, swung low in the strike). The glost coat: a wet sheen and a bright outline over everything.
export function drawGlazier(c, q) {
  const { k, b, u, t, flip, e } = q, quiet = !!e?.reduceMotion, p = pose(e), wind = generalWindup(e), coat = Number(e?.glazierCoat) > 0;
  const sway = quiet ? 0 : Math.sin(t * 1.8) * u * .02;
  c.save(); c.translate(k, b); c.scale(flip, 1); shadow(c, 0, 0, u * .62, u * .2);
  c.fillStyle = L.plateDeep; c.beginPath(); c.moveTo(-u * .46, 0); c.quadraticCurveTo(-u * .4, -u * .7, -u * .22, -u * 1.05); c.lineTo(u * .22, -u * 1.05); c.quadraticCurveTo(u * .4, -u * .7, u * .46, 0); c.closePath(); c.fill(); // the skirt
  c.fillStyle = L.plate; c.beginPath(); c.moveTo(-u * .3, -u * .04); c.quadraticCurveTo(-u * .28, -u * .7, -u * .16, -u * 1.02); c.lineTo(u * .2, -u * 1.02); c.quadraticCurveTo(u * .36, -u * .7, u * .4, -u * .04); c.closePath(); c.fill();
  c.fillStyle = L.sinewLit; c.fillRect(-u * .4, -u * .3, u * .82, Math.max(1, u * .05)); // a glaze-red band at the hem
  c.fillStyle = L.plateShade; rr(c, -u * .3, -u * 1.5 + sway, u * .6, u * .56, u * .2); c.fill(); // the chest
  c.fillStyle = L.glaze; rr(c, -u * .22, -u * 1.46 + sway, u * .3, u * .4, u * .14); c.fill();
  c.fillStyle = L.plate; c.beginPath(); c.arc(0, -u * 1.68 + sway, u * .22, 0, TAU); c.fill(); // the helm
  c.fillStyle = L.black; c.fillRect(-u * .1, -u * 1.7 + sway, u * .22, Math.max(1, u * .05)); // its slot
  if (wind > 0) { c.fillStyle = EMBER; c.globalAlpha *= .4 + .6 * wind; c.fillRect(-u * .08, -u * 1.7 + sway, u * .18, Math.max(1, u * .04)); c.globalAlpha /= .4 + .6 * wind; }
  // the ladle: a long iron haft and a deep bowl, red-hot glaze in it
  const a = p.endsWith(":wind") ? -1.9 + wind * -.5 : p.endsWith(":strike") ? .5 : -1.1 + sway / u;
  c.save(); c.translate(u * .2, -u * 1.25 + sway); c.rotate(a);
  c.strokeStyle = L.blackLit; c.lineWidth = Math.max(2, u * .08); c.lineCap = "round"; c.beginPath(); c.moveTo(-u * .5, 0); c.lineTo(u * 1.25, 0); c.stroke();
  c.fillStyle = L.silverDark; c.beginPath(); c.arc(u * 1.32, u * .06, u * .18, 0, Math.PI); c.fill();
  c.fillStyle = L.seam; c.beginPath(); c.ellipse(u * 1.32, u * .07, u * .14, u * .05, 0, 0, TAU); c.fill();
  c.restore();
  if (coat) { c.strokeStyle = L.seamHot; c.lineWidth = Math.max(1, u * .04); c.globalAlpha *= quiet ? .8 : .6 + .3 * Math.sin(t * 6); c.beginPath(); c.arc(0, -u * .9, u * .9, 0, TAU); c.stroke(); c.globalAlpha = 1; }
  c.restore();
}

// ---------------------------------------------------------------- the Concord
// One of five: a slender white figure on a plinth's foot, the same calm face on each (two closed eyes, a level mouth). The one carrying
// the seam has a red seam from crown to hem, glowing. A lunge leans it forward; a turn shows it crazed all over.
export function drawConcord(c, q) {
  const { k, b, u, t, flip, e } = q, quiet = !!e?.reduceMotion, p = pose(e), seamed = !!e?.concordSeamed, head = Array.isArray(e?.concordIds);
  const lean = p === "concordFormation:lunge" ? .28 : 0, breath = quiet ? 0 : Math.sin(t * 2 + (head ? 0 : 1)) * u * .015;
  c.save(); c.translate(k, b); c.scale(flip, 1); shadow(c, 0, 0, u * .36, u * .12); c.rotate(lean);
  c.fillStyle = L.plateShade; c.beginPath(); c.moveTo(-u * .26, 0); c.lineTo(-u * .16, -u * 1.05); c.lineTo(u * .16, -u * 1.05); c.lineTo(u * .26, 0); c.closePath(); c.fill(); // the robe
  c.fillStyle = L.plate; c.beginPath(); c.moveTo(-u * .1, 0); c.lineTo(-u * .06, -u * 1.05); c.lineTo(u * .16, -u * 1.05); c.lineTo(u * .26, 0); c.closePath(); c.fill();
  c.fillStyle = L.plate; c.beginPath(); c.arc(0, -u * 1.24 + breath, u * .18, 0, TAU); c.fill(); // the head
  c.strokeStyle = L.plateDeep; c.lineWidth = Math.max(1, u * .025); c.beginPath(); c.moveTo(-u * .09, -u * 1.27 + breath); c.lineTo(-u * .03, -u * 1.27 + breath); c.moveTo(u * .03, -u * 1.27 + breath); c.lineTo(u * .09, -u * 1.27 + breath); c.moveTo(-u * .04, -u * 1.17 + breath); c.lineTo(u * .04, -u * 1.17 + breath); c.stroke(); // the one face
  if (seamed) { c.strokeStyle = L.seam; c.lineWidth = Math.max(1.5, u * .05); c.beginPath(); c.moveTo(0, -u * 1.4 + breath); c.lineTo(u * .02, -u * 1.05); c.lineTo(-u * .02, -u * .6); c.lineTo(u * .03, 0); c.stroke();
    c.strokeStyle = L.seamHot; c.lineWidth = Math.max(1, u * .02); c.globalAlpha *= quiet ? .7 : .5 + .4 * Math.sin(t * 4); c.stroke(); c.globalAlpha = 1; }
  if (p === "concordTurn:wind" || (e?.pack?.tele?.type === "brace" && !seamed && !head)) { c.strokeStyle = L.plateDeep; c.lineWidth = Math.max(1, u * .02); c.beginPath(); c.moveTo(-u * .14, -u * .9); c.lineTo(u * .05, -u * .6); c.lineTo(-u * .08, -u * .3); c.moveTo(u * .12, -u * .8); c.lineTo(-u * .02, -u * .5); c.stroke(); } // crazed
  c.restore();
}

// ---------------------------------------------------------------- the Ligature
// Red sinew, many-limbed: a knot of a body, eight jointed limbs. Hung, it is lifted off the span with cables running up out of sight;
// dropped, it crouches on the span with its cables trailing behind.
export function drawLigature(c, q) {
  const { k, b, u, t, flip, e } = q, quiet = !!e?.reduceMotion, low = !!e?.ligLow, lift = low ? 0 : u * 1.1, turn = quiet ? 0 : Math.sin(t * .9) * .15, wind = generalWindup(e);
  c.save(); c.translate(k, b); c.scale(flip, 1); shadow(c, 0, 0, u * (low ? .7 : .45), u * (low ? .22 : .14));
  c.translate(0, -u * .55 - lift); c.rotate(turn);
  if (!low) { c.strokeStyle = L.sinewDark; c.lineWidth = Math.max(1.5, u * .05); c.beginPath(); c.moveTo(-u * .1, -u * .2); c.lineTo(-u * .9, -u * 2.2); c.moveTo(u * .1, -u * .2); c.lineTo(u * .9, -u * 2.2); c.stroke(); } // the cables up
  for (let i = 0; i < 8; i++) { const side = i < 4 ? -1 : 1, j = i % 4, a = side * (.5 + j * .35) + (quiet ? 0 : Math.sin(t * 2 + i) * .08), r1 = u * .42, r2 = u * (low ? .78 : .7);
    const mx = Math.sin(a) * r1, my = -Math.cos(a) * r1 * .4 + u * .05, ex = Math.sin(a) * r2, ey = low ? u * .5 : u * .35 + j * u * .06;
    c.strokeStyle = L.sinew; c.lineWidth = Math.max(1.5, u * .07); c.lineCap = "round"; c.beginPath(); c.moveTo(0, 0); c.lineTo(mx, my); c.lineTo(ex, ey); c.stroke();
    c.strokeStyle = L.sinewLit; c.lineWidth = Math.max(1, u * .025); c.beginPath(); c.moveTo(mx * .3, my * .3); c.lineTo(mx, my); c.stroke(); }
  c.fillStyle = L.sinew; c.beginPath(); c.ellipse(0, 0, u * .32, u * .26, 0, 0, TAU); c.fill(); // the knot
  c.fillStyle = L.sinewLit; c.beginPath(); c.ellipse(-u * .08, -u * .06, u * .14, u * .1, 0, 0, TAU); c.fill();
  c.fillStyle = L.plate; c.beginPath(); c.arc(0, -u * .02, u * .08, 0, TAU); c.fill(); // a white boss at its middle
  if (wind > 0) { c.fillStyle = L.seam; c.globalAlpha *= .3 + .7 * wind; c.beginPath(); c.arc(0, -u * .02, u * .05, 0, TAU); c.fill(); c.globalAlpha /= .3 + .7 * wind; }
  c.restore();
}
// A porcelain bollard bolted to the span, a red cable wound round it and running up toward the Ligature.
export function drawLigatureAnchor(c, q) {
  const { k, b, u, flip, e } = q;
  c.save(); c.translate(k, b); c.scale(flip, 1); shadow(c, 0, 0, u * .3, u * .1);
  c.fillStyle = L.plateShade; rr(c, -u * .2, -u * .62, u * .4, u * .62, u * .08); c.fill(); c.fillStyle = L.plate; rr(c, -u * .12, -u * .6, u * .26, u * .56, u * .06); c.fill();
  c.fillStyle = L.silverDark; c.fillRect(-u * .24, -u * .08, u * .48, u * .08);
  c.strokeStyle = L.sinewLit; c.lineWidth = Math.max(1.5, u * .05); for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(-u * .2, -u * (.2 + i * .12)); c.lineTo(u * .2, -u * (.26 + i * .12)); c.stroke(); }
  c.beginPath(); c.moveTo(0, -u * .6); c.lineTo(0, -u * 1.6); c.stroke(); // the cable up
  if (e?.hitFlash > 0) { c.fillStyle = L.seamHot; c.globalAlpha *= .5; rr(c, -u * .2, -u * .62, u * .4, u * .62, u * .08); c.fill(); c.globalAlpha = 1; }
  c.restore();
}

// ---------------------------------------------------------------- the things
export function drawMitreObject(c, o, s, now, quiet = false) {
  const x = (o.x + .5) * s, y = (o.y + .82) * s, u = s, t = quiet ? 0 : now / 1000;
  c.save();
  if (o.kind === "mitreStair") { c.fillStyle = L.plateDeep; rr(c, x - u * .45, y - u * 1.1, u * .9, u * 1.05, u * .3); c.fill(); c.fillStyle = L.black; rr(c, x - u * .32, y - u * .95, u * .64, u * .9, u * .24); c.fill();
    c.fillStyle = L.plateShade; for (let i = 0; i < 4; i++) c.fillRect(x - u * .3 + i * u * .03, y - u * .2 - i * u * .18, u * .6 - i * u * .06, u * .08); // the steps
    if (o.state === "shut") { c.fillStyle = L.plate; rr(c, x - u * .34, y - u * .97, u * .68, u * .94, u * .24); c.fill(); c.strokeStyle = L.plateDeep; c.lineWidth = Math.max(1, u * .03); c.beginPath(); c.moveTo(x, y - u * .95); c.lineTo(x, y - u * .05); c.stroke(); }
    else { c.fillStyle = o.dir === "up" ? L.windowGlow : L.blackLit; c.globalAlpha *= .5; c.beginPath(); c.moveTo(x - u * .1, y - u * .6); c.lineTo(x, y - u * (o.dir === "up" ? .78 : .42)); c.lineTo(x + u * .1, y - u * .6); c.fill(); c.globalAlpha = 1; } }
  else if (o.kind === "mitreOut") { c.fillStyle = L.plate; c.fillRect(x - u * .45, y - u * 1.2, u * .9, u * 1.15); c.fillStyle = L.sinewDark; c.fillRect(x - u * .07, y - u * 1.1, u * .14, u * 1.05); c.fillStyle = L.seam; c.globalAlpha *= quiet ? .8 : .6 + .3 * Math.sin(t * 2); c.fillRect(x - u * .03, y - u * 1.05, u * .06, u * .98); c.globalAlpha = 1; }
  else if (o.kind === "mitreWindow" || o.kind === "mitreLook") { const look = o.kind === "mitreLook";
    c.fillStyle = L.plateDeep; c.beginPath(); c.ellipse(x, y - u * .65, u * .34, u * .6, 0, 0, TAU); c.fill();
    c.fillStyle = look ? CLOUD : L.window; c.beginPath(); c.ellipse(x, y - u * .65, u * .24, u * .48, 0, 0, TAU); c.fill();
    c.fillStyle = look ? CLOUD_DEEP : L.windowGlow; c.globalAlpha *= .7; c.fillRect(x - u * .2, y - u * .62, u * .4, u * .08); c.globalAlpha = 1;
    if (look) { c.fillStyle = L.plateDeep; c.fillRect(x - u * .02, y - u * .5, u * .04, u * .04); } } // a gap in the cloud, and the city very small
  else if (o.kind === "mitreLift") { c.strokeStyle = L.silverDark; c.lineWidth = Math.max(1.5, u * .05); rr(c, x - u * .38, y - u * 1.15, u * .76, u * 1.1, u * .06); c.stroke();
    for (let i = 1; i < 4; i++) { c.beginPath(); c.moveTo(x - u * .38 + i * u * .19, y - u * 1.15); c.lineTo(x - u * .38 + i * u * .19, y - u * .05); c.stroke(); }
    c.strokeStyle = L.sinewLit; c.beginPath(); c.moveTo(x, y - u * 1.15); c.lineTo(x, y - u * 1.9); c.stroke(); c.fillStyle = L.seam; c.beginPath(); c.arc(x + u * .2, y - u * .6, u * .05, 0, TAU); c.fill(); } // the cable; a thumbprint in glaze
  else if (o.kind === "mitreStatue" || o.kind === "mitreBlank") { c.fillStyle = L.plateDeep; c.fillRect(x - u * .36, y - u * .3, u * .72, u * .3); c.fillStyle = L.plateShade; c.fillRect(x - u * .32, y - u * .34, u * .64, u * .08); // the plinth
    if (o.kind === "mitreBlank") { c.fillStyle = GREEN_DARK; c.beginPath(); c.moveTo(x - u * .26, y - u * .32); c.lineTo(x - u * .14, y - u * 1.2); c.lineTo(x + u * .14, y - u * 1.2); c.lineTo(x + u * .26, y - u * .32); c.closePath(); c.fill();
      c.fillStyle = GREEN; c.beginPath(); c.moveTo(x - u * .08, y - u * .32); c.lineTo(x - u * .04, y - u * 1.18); c.lineTo(x + u * .14, y - u * 1.2); c.lineTo(x + u * .26, y - u * .32); c.closePath(); c.fill();
      c.fillStyle = BRONZE; c.beginPath(); c.arc(x, y - u * 1.16, u * .05, 0, TAU); c.fill(); c.fillStyle = L.plate; c.beginPath(); c.arc(x, y - u * 1.38, u * .17, 0, TAU); c.fill(); } // a clasp; a head with no face
    else if (o.state !== "empty") { c.fillStyle = L.plateShade; c.beginPath(); c.moveTo(x - u * .2, y - u * .32); c.lineTo(x - u * .12, y - u * 1.25); c.lineTo(x + u * .12, y - u * 1.25); c.lineTo(x + u * .2, y - u * .32); c.closePath(); c.fill(); c.fillStyle = L.plate; c.beginPath(); c.arc(x, y - u * 1.42, u * .15, 0, TAU); c.fill();
      c.strokeStyle = L.plateDeep; c.lineWidth = Math.max(1, u * .02); c.beginPath(); c.moveTo(x - u * .07, y - u * 1.44); c.lineTo(x - u * .02, y - u * 1.44); c.moveTo(x + u * .02, y - u * 1.44); c.lineTo(x + u * .07, y - u * 1.44); c.stroke(); } }
  else if (o.kind === "mitreKiln") { c.fillStyle = L.plateShade; c.beginPath(); c.moveTo(x - u * .5, y); c.quadraticCurveTo(x - u * .6, y - u * .9, x - u * .14, y - u * 1.3); c.lineTo(x + u * .14, y - u * 1.3); c.quadraticCurveTo(x + u * .6, y - u * .9, x + u * .5, y); c.closePath(); c.fill();
    c.fillStyle = L.black; c.beginPath(); c.arc(x, y - u * .3, u * .2, Math.PI, 0); c.fill(); c.fillStyle = EMBER; c.globalAlpha *= quiet ? .7 : .5 + .3 * Math.sin(t * 3 + o.x); c.beginPath(); c.arc(x, y - u * .3, u * .13, Math.PI, 0); c.fill(); c.globalAlpha = 1; }
  else if (o.kind === "mitreDoor") { c.fillStyle = L.plateDeep; c.beginPath(); c.arc(x, y - u * .7, u * .6, 0, TAU); c.fill(); c.fillStyle = L.plate; c.beginPath(); c.arc(x, y - u * .7, u * .5, 0, TAU); c.fill();
    c.strokeStyle = L.windowGlow; c.lineWidth = Math.max(1, u * .04); c.globalAlpha *= quiet ? .7 : .5 + .3 * Math.sin(t * 1.5); c.beginPath(); c.arc(x, y - u * .7, u * .55, 0, TAU); c.stroke(); c.globalAlpha = 1; }
  else if (o.kind === "mitreLeaf" && o.state !== "taken") { const f = quiet ? 0 : Math.sin(t * 7) * .25; c.translate(x, y - u * .3); c.rotate(f); c.fillStyle = L.glaze; c.fillRect(-u * .16, -u * .2, u * .32, u * .4); c.strokeStyle = L.plateDeep; c.lineWidth = Math.max(1, u * .02);
    for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(-u * .11, -u * .12 + i * u * .08); c.lineTo(u * .1, -u * .12 + i * u * .08); c.stroke(); } }
  c.restore();
}

// ---------------------------------------------------------------- the floors' marks (under the creatures)
const px = (v, s) => (v + .5) * s, py = (v, s) => (v + .55) * s;
// A capsule round the segment (x0, y0)-(x1, y1) of radius r (tiles): what a segment-distance test takes.
function capsule(c, s, x0, y0, x1, y1, r, fill, edge) {
  const ax = px(x0, s), ay = py(y0, s), bx = px(x1, s), by = py(y1, s), R = r * s, a = Math.atan2(by - ay, bx - ax);
  c.beginPath(); c.arc(bx, by, R, a - Math.PI / 2, a + Math.PI / 2); c.arc(ax, ay, R, a + Math.PI / 2, a + Math.PI * 1.5); c.closePath();
  c.fillStyle = fill; c.fill(); if (edge) { c.strokeStyle = edge; c.lineWidth = Math.max(1, s * .05); c.stroke(); }
}
// `M`: map.mitre; `enemies`: the floor's creatures; `player`: the Wayfarer (the reel's cable).
export function drawMitreGround(c, M, enemies, s, now, quiet = false, player = null) {
  if (!M) return; const t = quiet ? 0 : now / 1000;
  c.save();
  if (M.floor === "span") for (const r of M.air || []) { // the drop: cloud far below, and a streak or two of it
    c.fillStyle = CLOUD_DEEP; c.fillRect(r[0] * s, r[1] * s, (r[2] - r[0] + 1) * s, s); c.fillStyle = CLOUD; c.globalAlpha = .6;
    const w = (r[2] - r[0] + 1) * s, off = ((r[1] * 37) % 11) / 11; c.fillRect(r[0] * s + ((off * w + t * s * .3) % w), r[1] * s + s * .4, Math.min(w, s * 2), s * .18); c.globalAlpha = 1; }
  for (const e of enemies || []) {
    if (e.dead) continue; const d = e.pack?.data, A = e.pack?.attack, wind = generalWindup(e);
    if (e.kind === "glazier") {
      for (const w of e.glazierWalls || []) { capsule(c, s, w.x0, w.y0, w.x1, w.y1, .22, w.hot > 0 ? EMBER : L.glaze, L.plateDeep); // a low glaze wall (hot for a moment)
        if (A === "glazeCrazing") { capsule(c, s, w.x0, w.y0, w.x1, w.y1, GL.craze.radius, DANGER.fill, DANGER.edge); c.strokeStyle = L.sinewDark; c.lineWidth = Math.max(1, s * .03); c.beginPath(); for (let i = 0; i <= 6; i++) { const k = i / 6, j = i % 2 ? .12 : -.12; c.lineTo(px(w.x0 + (w.x1 - w.x0) * k, s) + j * s, py(w.y0 + (w.y1 - w.y0) * k, s) - j * s); } c.stroke(); } }
      if (A === "glazePour" && d?.spot) { const a = d.aim, h = GL.pour.half; capsule(c, s, d.spot.x + a.y * h, d.spot.y - a.x * h, d.spot.x - a.y * h, d.spot.y + a.x * h, GL.pour.width, wind > .7 ? DANGER.fillStrong : DANGER.fill, DANGER.edge); }
      if (A === "glazeFiring" && d?.order && Array.isArray(e.glazierChannels)) { const F = GL.fire;
        d.order.forEach((ci, k) => { const ch = e.glazierChannels[ci], t0 = k * F.every + F.warn; if (!ch || d.el > t0 + F.burn) return; const burn = d.el >= t0;
          capsule(c, s, ch.x0, ch.y0, ch.x1, ch.y1, F.width, burn ? EMBER : DANGER.fill, burn ? L.seam : DANGER.edge); }); }
    }
    if (e.kind === "concord" && Array.isArray(e.concordIds) && A === "concordChorus" && d?.mark) { c.strokeStyle = L.seam; c.lineWidth = Math.max(1, s * .04); c.globalAlpha = .35 + .5 * wind; // the beams meet on the mark
      for (const id of e.concordIds) { const f = (enemies || []).find((q) => q.id === id); if (!f || f.dead) continue; c.beginPath(); c.moveTo(px(f.x, s), py(f.y, s) - s * .8); c.lineTo(px(d.mark.x, s), py(d.mark.y, s)); c.stroke(); } c.globalAlpha = 1; }
    if (e.kind === "ligatureAnchor") { const L0 = (enemies || []).find((q) => q.id === e.ligAnchorOf && !q.dead); if (L0) { c.strokeStyle = L.sinewLit; c.lineWidth = Math.max(1.5, s * .06); c.beginPath(); c.moveTo(px(e.x, s), py(e.y, s) - s * .6); c.lineTo(px(L0.x, s), py(L0.y, s) - s * 1.6); c.stroke(); } }
    if (e.kind === "ligature" && Array.isArray(e.ligSpan)) { const [x0, x1] = e.ligSpan;
      if (A === "ligatureSnap" && d?.rows) for (const r of d.rows) { c.fillStyle = wind > .7 ? DANGER.fillStrong : DANGER.fill; c.fillRect(x0 * s, (r - LI.snap.width + .55) * s, (x1 - x0 + 1) * s, LI.snap.width * 2 * s); c.strokeStyle = DANGER.edge; c.lineWidth = Math.max(1, s * .04); c.strokeRect(x0 * s, (r - LI.snap.width + .55) * s, (x1 - x0 + 1) * s, LI.snap.width * 2 * s); }
      if (A === "ligatureDrop" && Number.isInteger(d?.seg) && e.ligSegments?.[d.seg]) { const g = e.ligSegments[d.seg], X = x0 * s, Y = (g[0] - .5 + .55) * s, Wd = (x1 - x0 + 1) * s, Hd = (g[1] - g[0] + 1) * s;
        c.fillStyle = DANGER.fill; c.fillRect(X, Y, Wd, Hd); c.fillStyle = DANGER.fillStrong; c.fillRect(X, Y, Wd, Hd * wind); c.strokeStyle = DANGER.edge; c.lineWidth = Math.max(1, s * .05); c.strokeRect(X, Y, Wd, Hd); } // fills as it comes
      if (A === "ligatureReel" && d?.caught && player) { c.strokeStyle = L.sinewLit; c.lineWidth = Math.max(1.5, s * .06); c.beginPath(); c.moveTo(px(e.x, s), py(e.y, s) - s * .5); c.lineTo(px(player.x, s), py(player.y, s) - s * .4); c.stroke(); }
    }
  }
  c.restore();
}
// The things renderer.ts hands here (exactly these kinds).
export const MITRE_DRAWN = new Set(["mitreOut", "mitreStair", "mitreWindow", "mitreLift", "mitreStatue", "mitreBlank", "mitreKiln", "mitreDoor", "mitreLook", "mitreLeaf"]);
