// The Crown in Standard View (crown-finale.ts, crown-finale-run.ts): the cloud past the parapet (opening on the world after her fall),
// the parapet's shell ribs and its four gate arches (renderer.ts, under the creatures: the gates themselves are creatures, crown-render.ts
// drawWallGate), and its things (renderer.ts, objects of CROWN_KINDS): the throne, the Lens, the still Breakers, Amos on his stool, the
// firing book, Dorcas beside him, and in the Saggars her wheel under a cloth. Drawn from paths only: no gradients, nothing allocated a
// frame. `quiet` (reduced motion) stills the drift of the cloud and the Lens's pulse.
import { HOMEWORLD_LOOK as L } from "./machine-homeworld.js?v=r1243-0457e661ef1d";
import { CALCINE_LOOK as C } from "./calcine-render.js?v=r1243-0457e661ef1d";

const TAU = Math.PI * 2, CLOUD = "#eef0f4", CLOUD_DEEP = "#cfd5de", LAND = "#6d7d55", LAND_DEEP = "#55623f", RIVER = "#8fb3c9", EMBER_COLD = "#5b5550";
const shadow = (c, x, y, rx, ry) => { c.fillStyle = L.shadow; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU); c.fill(); };
// Ten puffs of cloud, fixed (the art reads no state but the clock).
const PUFFS = [[.08, .1, 1.6], [.85, .12, 1.9], [.05, .55, 1.4], [.93, .5, 1.7], [.12, .9, 2.1], [.88, .92, 1.5], [.5, .03, 1.3], [.5, .97, 1.6], [.25, .3, 1.1], [.75, .72, 1.2]];

// `M`: map.mitre (its `crown` record: crown-finale.ts crownGround); `open`: the Queen has fallen (the clouds open on the world below).
export function drawCrownGround(c, M, s, now, quiet = false, open = false) {
  const K = M?.crown; if (!K) return; const t = quiet ? 0 : now / 1000, cx = (K.c.x + .5) * s, cy = (K.c.y + .5) * s, R = K.parapet * s, Wd = 32 * s;
  c.save();
  c.beginPath(); c.rect(0, 0, Wd, Wd); c.arc(cx, cy, R, 0, TAU, true); c.fillStyle = CLOUD_DEEP; c.fill(); // the sky floor, past the parapet
  if (open) { c.fillStyle = LAND; c.fillRect(0, Wd * .62, Wd * .22, Wd * .3); c.fillStyle = LAND_DEEP; c.fillRect(Wd * .03, Wd * .7, Wd * .12, Wd * .1); c.strokeStyle = RIVER; c.lineWidth = Math.max(1, s * .12); c.beginPath(); c.moveTo(0, Wd * .78); c.quadraticCurveTo(Wd * .1, Wd * .72, Wd * .2, Wd * .8); c.stroke(); } // a gap in the cloud: far down, the world
  c.fillStyle = CLOUD;
  for (const [px, py, r] of PUFFS) { const x = ((px * Wd + t * s * .25) % (Wd + 4 * s)) - 2 * s, y = py * Wd; if (Math.hypot(x - cx, y - cy) < R + r * s) continue; c.beginPath(); c.ellipse(x, y, r * s, r * s * .45, 0, 0, TAU); c.fill(); }
  // the parapet: a low white ring with shell ribs
  const r0 = K.r * s + s * .35; c.strokeStyle = L.plateShade; c.lineWidth = (K.parapet - K.r) * s; c.beginPath(); c.arc(cx, cy, (r0 + R) / 2, 0, TAU); c.stroke();
  c.strokeStyle = L.plateDeep; c.lineWidth = Math.max(1, s * .04);
  for (let i = 0; i < 48; i++) { const a = i / 48 * TAU; c.beginPath(); c.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); c.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); c.stroke(); }
  c.strokeStyle = L.plate; c.lineWidth = Math.max(1, s * .06); c.beginPath(); c.arc(cx, cy, r0, 0, TAU); c.stroke();
  // the gate arches in it (shut doors; a live gate draws itself over its own)
  for (const g of K.gates || []) { const x = (g.x + .5) * s, y = (g.y + .5) * s, a = Math.atan2(y - cy, x - cx);
    c.save(); c.translate(x, y); c.rotate(a + Math.PI / 2); c.fillStyle = L.plateDeep; c.beginPath(); c.arc(0, -s * .1, s * .62, Math.PI, 0); c.lineTo(s * .62, s * .3); c.lineTo(-s * .62, s * .3); c.closePath(); c.fill();
    c.fillStyle = L.sinewDark; c.fillRect(-s * .04, -s * .62, s * .08, s * .9); c.restore(); }
  c.restore();
}

export function drawCrownObject(c, o, s, now, quiet = false) {
  const x = (o.x + .5) * s, y = (o.y + .82) * s, u = s, t = quiet ? 0 : now / 1000;
  c.save();
  if (o.kind === "crownThrone") { shadow(c, x, y, u * .6, u * .16); c.fillStyle = L.plateDeep; c.beginPath(); c.moveTo(x - u * .5, y); c.lineTo(x - u * .44, y - u * 1.9); c.quadraticCurveTo(x, y - u * 2.3, x + u * .44, y - u * 1.9); c.lineTo(x + u * .5, y); c.closePath(); c.fill(); // a tall back like her crest
    c.fillStyle = L.plate; c.fillRect(x - u * .46, y - u * .6, u * .92, u * .22); c.fillStyle = L.plateShade; for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(x + i * u * .16, y - u * 1.85); c.lineTo(x + i * u * .2, y - u * 2.25 - (2 - Math.abs(i)) * u * .1); c.lineTo(x + i * u * .16 + u * .05, y - u * 1.85); c.fill(); }
    if (o.left === true) { const sy = y - u * .62; c.fillStyle = L.seam; c.fillRect(x - u * .38, sy - u * .1, u * .2, u * .1); c.fillStyle = L.silverDark; c.fillRect(x - u * .1, sy - u * .14, u * .18, u * .14); c.strokeStyle = L.blackLit; c.lineWidth = Math.max(1, u * .025); c.beginPath(); c.moveTo(x + u * .14, sy - u * .02); c.lineTo(x + u * .42, sy - u * .12); c.stroke(); } // her three things: the brick, the apron, the rake
    if (o.state !== "empty") { c.strokeStyle = L.sinewLit; c.lineWidth = Math.max(1, u * .03); c.beginPath(); c.moveTo(x, y - u * 1.8); c.lineTo(x, y - u * .65); c.stroke(); } }
  else if (o.kind === "crownLens") { const live = o.state !== "dark", my = y - u * .95;
    c.fillStyle = L.plateDeep; c.fillRect(x - u * .3, y - u * .5, u * .6, u * .5); c.fillStyle = L.plateShade; c.fillRect(x - u * .36, y - u * .56, u * .72, u * .1); // the plinth
    if (o.state === "taken") { c.strokeStyle = L.plate; c.lineWidth = Math.max(1, u * .03); c.beginPath(); c.ellipse(x, y - u * .51, u * .22, u * .04, 0, 0, TAU); c.stroke(); c.restore(); return; } // the Lens taken: a paler ring
    c.fillStyle = live ? L.glaze : L.silverDark; c.beginPath(); c.ellipse(x, my, u * .42, u * .28, 0, 0, TAU); c.fill(); c.strokeStyle = L.plateDeep; c.lineWidth = Math.max(1, u * .03); c.stroke();
    if (live) { c.fillStyle = L.seam; c.globalAlpha *= quiet ? .9 : .7 + .3 * Math.sin(t * 2.2); c.beginPath(); c.arc(x, my, u * .12, 0, TAU); c.fill(); c.globalAlpha = 1; } // an open eye, copied by a hand that does not understand it
    else { c.fillStyle = L.blackLit; c.beginPath(); c.arc(x, my, u * .1, 0, TAU); c.fill(); } }
  else if (o.kind === "crownStill") { shadow(c, x, y, u * .5, u * .14); c.fillStyle = L.plateShade; c.fillRect(x - u * .18, y - u * .7, u * .14, u * .7); c.fillRect(x + u * .04, y - u * .7, u * .14, u * .7); // legs
    c.fillStyle = L.plate; c.beginPath(); c.moveTo(x - u * .55, y - u * 1.45); c.lineTo(x + u * .55, y - u * 1.45); c.lineTo(x + u * .32, y - u * .7); c.lineTo(x - u * .32, y - u * .7); c.closePath(); c.fill(); // the shoulders
    c.fillStyle = L.plateDeep; c.fillRect(x - u * .12, y - u * 1.7, u * .24, u * .26); c.fillStyle = L.blackLit; c.fillRect(x - u * .02, y - u * 1.66, u * .04, u * .18); // the slit, out
    c.strokeStyle = L.silverDark; c.lineWidth = Math.max(2, u * .09); c.beginPath(); c.moveTo(x + u * .5, y - u * 1.1); c.lineTo(x + u * .62, y - u * .1); c.stroke(); } // the cleaver, lowered
  else if (o.kind === "crownAmos" || o.kind === "crownDorcas") { const amos = o.kind === "crownAmos";
    shadow(c, x, y, u * .34, u * .1);
    c.fillStyle = amos ? C.clayDark : L.plateShade; c.fillRect(x - u * .2, y - u * .34, u * .4, u * .34); // a kiln-hand's stool / an upturned saggar
    if (amos) { c.fillStyle = L.plate; c.fillRect(x - u * .16, y - u * .3, u * .12, u * .3); c.fillRect(x + u * .04, y - u * .3, u * .12, u * .3); c.strokeStyle = L.plateDeep; c.lineWidth = Math.max(1, u * .02); c.beginPath(); c.moveTo(x - u * .16, y - u * .12); c.lineTo(x - u * .04, y - u * .16); c.stroke(); } // porcelain to the knees, crazed
    c.fillStyle = amos ? C.coat : C.wool; c.beginPath(); c.moveTo(x - u * .2, y - u * .34); c.lineTo(x - u * .16, y - u * .9); c.lineTo(x + u * .16, y - u * .9); c.lineTo(x + u * .2, y - u * .34); c.closePath(); c.fill();
    if (!amos) { c.fillStyle = C.clay; c.fillRect(x - u * .12, y - u * .7, u * .24, u * .34); }
    c.fillStyle = C.skin; c.beginPath(); c.arc(x, y - u * 1.04, u * .13, 0, TAU); c.fill(); c.fillStyle = C.hair; c.beginPath(); c.arc(x, y - u * 1.08, u * .13, Math.PI * 1.05, TAU * .98); c.fill();
    if (amos && o.state !== "sat") { c.strokeStyle = C.coat; c.lineWidth = Math.max(1, u * .06); c.beginPath(); c.moveTo(x + u * .14, y - u * .74); c.lineTo(x + u * .42, y - u * .4); c.stroke(); } // reaching to the firebox
    if (amos) { c.fillStyle = EMBER_COLD; c.fillRect(x + u * .36, y - u * .24, u * .3, u * .24); c.fillStyle = L.blackLit; c.fillRect(x + u * .42, y - u * .18, u * .18, u * .12); } } // the firebox, cold
  else if (o.kind === "crownBook") { c.fillStyle = C.clayDark; c.fillRect(x - u * .26, y - u * .16, u * .52, u * .16); // a brick
    c.fillStyle = L.glaze; c.beginPath(); c.moveTo(x - u * .3, y - u * .2); c.lineTo(x, y - u * .3); c.lineTo(x + u * .3, y - u * .2); c.lineTo(x + u * .3, y - u * .42); c.lineTo(x, y - u * .52); c.lineTo(x - u * .3, y - u * .42); c.closePath(); c.fill();
    c.strokeStyle = L.plateDeep; c.lineWidth = Math.max(1, u * .015); for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(x - u * .24, y - u * (.4 - i * .06)); c.lineTo(x - u * .04, y - u * (.46 - i * .06)); c.moveTo(x + u * .04, y - u * (.46 - i * .06)); c.lineTo(x + u * .24, y - u * (.4 - i * .06)); c.stroke(); }
    if (o.state === "written") { c.strokeStyle = L.blackLit; c.beginPath(); c.moveTo(x + u * .06, y - u * .27); c.lineTo(x + u * .22, y - u * .23); c.stroke(); } } // the last line, yours
  else if (o.kind === "crownWheel") { shadow(c, x, y, u * .36, u * .1); c.fillStyle = C.clayDark; c.fillRect(x - u * .06, y - u * .5, u * .12, u * .5);
    c.fillStyle = C.wool; c.beginPath(); c.ellipse(x, y - u * .55, u * .34, u * .14, 0, 0, TAU); c.fill(); c.beginPath(); c.moveTo(x - u * .34, y - u * .55); c.lineTo(x - u * .3, y - u * .3); c.lineTo(x + u * .3, y - u * .3); c.lineTo(x + u * .34, y - u * .55); c.fill(); } // under a cloth
  c.restore();
}
// The things renderer.ts hands here (exactly these kinds).
export const CROWN_DRAWN = new Set(["crownThrone", "crownLens", "crownAmos", "crownBook", "crownDorcas", "crownStill", "crownWheel"]);
