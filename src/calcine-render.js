// The Calcine's outer quests in Standard View (calcine.ts, calcine-run.ts): the Tithe-Wagon (monster-render.ts BODY.titheWagon), its
// cages and wreck, the fired ruts under it, the slag sluice and its outlet, the Saggars' hearth, Wick and Dorcas Pyne. The Close View
// shows the standing ones as cards drawn from these. Drawn from paths only (nothing cached, nothing allocated past the gradients a
// draw makes); `quiet` (reduced motion or safe mode) stills every flicker. The palette is the homeworld's (HOMEWORLD_LOOK) and the
// Saggars' own warm fireclay.
import { HOMEWORLD_LOOK as L } from "./machine-homeworld.js?v=r1260-f7d77a813800";

const TAU = Math.PI * 2;
export const CALCINE_LOOK = { clay: "#b8865a", clayDark: "#7a5434", clayLit: "#d9b087", fire: "#ffb347", fireHot: "#fff1c2", rut: "#5a3a2a", rutGlaze: "#c98f6a", wool: "#6b6f5e", hair: "#c9c2b6", skin: "#d9a882", coat: "#4a5a6a" };
const C = CALCINE_LOOK;
function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r); c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h); c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r); c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y); c.closePath(); }
const shadow = (c, x, y, rx, ry) => { c.fillStyle = L.shadow; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU); c.fill(); };

// ---------------------------------------------------------------- the Tithe-Wagon (q: monster-render.ts paintPackMonster's record)
export function drawTitheWagon(c, q) {
  const { k, b, u, t, flip, e, state } = q, quiet = !!e?.reduceMotion, sway = quiet ? 0 : Math.sin(t * 2.2) * u * .02;
  c.save(); c.translate(k, b); c.scale(flip, 1);
  shadow(c, 0, 0, u * 1.15, u * .3);
  const wheel = (x, r) => { c.fillStyle = L.black; c.beginPath(); c.arc(x, -r, r, 0, TAU); c.fill(); c.strokeStyle = L.silverDark; c.lineWidth = u * .05; c.beginPath(); c.arc(x, -r, r * .82, 0, TAU); c.stroke();
    const spin = quiet ? 0 : t * 1.4; for (let i = 0; i < 6; i++) { const a = spin + i * TAU / 6; c.beginPath(); c.moveTo(x, -r); c.lineTo(x + Math.cos(a) * r * .8, -r + Math.sin(a) * r * .8); c.stroke(); }
    c.fillStyle = L.sinewLit; c.beginPath(); c.arc(x, -r, r * .18, 0, TAU); c.fill(); };
  wheel(-u * .62, u * .42); wheel(u * .62, u * .42);
  // the slab body: porcelain, a red seam knotted along it, a dark slot of a window
  c.fillStyle = L.plateDeep; rr(c, -u * 1.02, -u * 1.32 + sway, u * 2.04, u * .86, u * .12); c.fill();
  c.fillStyle = L.plate; rr(c, -u * .98, -u * 1.36 + sway, u * 1.96, u * .78, u * .14); c.fill();
  c.fillStyle = L.glaze; rr(c, -u * .9, -u * 1.32 + sway, u * 1.8, u * .16, u * .08); c.fill();
  c.strokeStyle = L.sinew; c.lineWidth = u * .05; c.beginPath(); c.moveTo(-u * .96, -u * .86 + sway); c.bezierCurveTo(-u * .4, -u * .78 + sway, u * .3, -u * .94 + sway, u * .96, -u * .84 + sway); c.stroke();
  c.strokeStyle = L.seam; c.lineWidth = Math.max(1, u * .015); c.stroke();
  // two cages on its flank: bars over dark, something moving in one
  for (let j = 0; j < 2; j++) { const x = j ? u * .08 : -u * .62; c.fillStyle = L.blackLit; rr(c, x, -u * 1.22 + sway, u * .5, u * .32, u * .04); c.fill(); c.strokeStyle = L.silver; c.lineWidth = Math.max(1, u * .03);
    for (let i = 0; i <= 4; i++) { c.beginPath(); c.moveTo(x + i * u * .125, -u * 1.22 + sway); c.lineTo(x + i * u * .125, -u * .9 + sway); c.stroke(); } }
  // the crane: a mast at the back, an arm, a claw. Raised in a windup, thrown forward in the move; broken, it hangs from its pin.
  const mx = -u * .7, my = -u * 1.36 + sway, broken = !!e?.craneBroken;
  c.strokeStyle = L.silverDark; c.lineWidth = u * .12; c.lineCap = "round"; c.beginPath(); c.moveTo(mx, my); c.lineTo(mx, my - u * .55); c.stroke();
  const lift = broken ? 1.25 : state === "windup" ? -.9 : state === "attack" ? .1 : -.35 + (quiet ? 0 : Math.sin(t * 1.3) * .12), len = u * 1.5;
  const ax = mx + Math.cos(lift) * len, ay = my - u * .55 + Math.sin(lift) * len;
  c.strokeStyle = L.silver; c.lineWidth = u * .09; c.beginPath(); c.moveTo(mx, my - u * .55); c.lineTo(ax, ay); c.stroke();
  c.strokeStyle = L.sinew; c.lineWidth = u * .03; c.beginPath(); c.moveTo(mx, my - u * .5); c.lineTo(ax, ay + u * .04); c.stroke();
  c.strokeStyle = L.black; c.lineWidth = u * .06; c.beginPath(); c.moveTo(ax, ay); c.lineTo(ax - u * .14, ay + u * .22); c.moveTo(ax, ay); c.lineTo(ax + u * .14, ay + u * .22); c.stroke();
  c.fillStyle = L.seam; c.beginPath(); c.arc(mx, my - u * .55, u * .07, 0, TAU); c.fill();
  c.lineCap = "butt"; c.restore();
}

// ---------------------------------------------------------------- the Levigator (calcine-slip.ts; q as above)
// A dredging engine: broad dark treads, a squat porcelain hull, a paddle wheel across its front (turning; fast in its drag), a crown
// of pipes with red sinew in their seams, a lamp-eye. Starved (every sluice broken) its paddles hang grey and slow.
export function drawLevigator(c, q) {
  const { k, b, u, t, flip, e, state } = q, quiet = !!e?.reduceMotion, starved = !!e?.levigatorStarved, drag = e?.pack?.attack === "slipDrag";
  const spin = quiet ? 0 : t * (drag ? 6 : starved ? .5 : 1.8), sway = quiet ? 0 : Math.sin(t * 1.7) * u * .02;
  c.save(); c.translate(k, b); c.scale(flip, 1);
  shadow(c, 0, 0, u * 1.2, u * .32);
  c.fillStyle = L.black; rr(c, -u * 1.05, -u * .42, u * 2.1, u * .42, u * .2); c.fill(); // the treads
  c.strokeStyle = L.silverDark; c.lineWidth = Math.max(1, u * .04); for (let i = 0; i < 7; i++) { const x = -u * .9 + ((i * u * .3 + (quiet ? 0 : t * u * .2)) % (u * 1.8)); c.beginPath(); c.moveTo(x, -u * .4); c.lineTo(x, -u * .04); c.stroke(); }
  c.fillStyle = L.plateDeep; rr(c, -u * .95, -u * 1.25 + sway, u * 1.6, u * .9, u * .16); c.fill(); // the hull
  c.fillStyle = L.plate; rr(c, -u * .92, -u * 1.3 + sway, u * 1.54, u * .8, u * .18); c.fill();
  c.fillStyle = L.glaze; rr(c, -u * .84, -u * 1.26 + sway, u * 1.38, u * .14, u * .07); c.fill();
  for (let i = 0; i < 3; i++) { const x = -u * .7 + i * u * .34, h = u * (.42 + (i % 2) * .16); // the pipes
    c.fillStyle = L.silver; rr(c, x, -u * 1.3 - h + sway, u * .14, h, u * .05); c.fill(); c.fillStyle = L.sinew; c.fillRect(x + u * .05, -u * 1.3 - h + sway, u * .04, h); }
  c.fillStyle = state === "windup" ? L.seam : L.sinewLit; c.beginPath(); c.arc(u * .38, -u * .98 + sway, u * .09, 0, TAU); c.fill(); // the lamp-eye
  const wx = u * .9, wy = -u * .62, R = u * .5; // the paddle wheel
  c.strokeStyle = starved ? L.silverDark : L.silver; c.lineWidth = u * .07; c.beginPath(); c.arc(wx, wy, R * .3, 0, TAU); c.stroke();
  for (let i = 0; i < 6; i++) { const a = spin + i * TAU / 6, ex = wx + Math.cos(a) * R, ey = wy + Math.sin(a) * R; c.beginPath(); c.moveTo(wx + Math.cos(a) * R * .3, wy + Math.sin(a) * R * .3); c.lineTo(ex, ey); c.stroke();
    c.fillStyle = starved ? "#a7a197" : "#f6f3ec"; c.beginPath(); c.ellipse(ex, ey, u * .1, u * .06, a, 0, TAU); c.fill(); }
  c.restore();
}

// ---------------------------------------------------------------- the Mould-Keeper and its copies (calcine-store.ts; q as above)
// A tall porcelain warden: a smooth oval head with a red seam down it and no face, a plaster apron to the ground, arms too long,
// wet clay to the elbows. Raised hands in a windup; a copy pressing, the clay drips from them.
export function drawMouldKeeper(c, q) {
  const { k, b, u, t, flip, e, state } = q, quiet = !!e?.reduceMotion, sway = quiet ? 0 : Math.sin(t * 1.9) * u * .03, raise = state === "windup" ? 1 : state === "attack" ? .2 : 0;
  c.save(); c.translate(k, b); c.scale(flip, 1);
  shadow(c, 0, 0, u * .6, u * .18);
  c.fillStyle = L.plateDeep; rr(c, -u * .36, -u * 1.5 + sway, u * .72, u * 1.5, u * .2); c.fill(); // the body under the apron
  c.fillStyle = "#e8e0d2"; c.beginPath(); c.moveTo(-u * .34, -u * 1.1 + sway); c.lineTo(u * .34, -u * 1.1 + sway); c.lineTo(u * .42, 0); c.lineTo(-u * .42, 0); c.closePath(); c.fill(); // the plaster apron
  c.strokeStyle = C.clayDark + "88"; c.lineWidth = Math.max(1, u * .02); c.beginPath(); c.moveTo(-u * .2, -u * .8 + sway); c.lineTo(-u * .24, -u * .1); c.moveTo(u * .12, -u * .9 + sway); c.lineTo(u * .18, -u * .2); c.stroke();
  c.fillStyle = L.plate; c.beginPath(); c.ellipse(0, -u * 1.78 + sway, u * .2, u * .27, 0, 0, TAU); c.fill(); // the head: no face
  c.fillStyle = L.glaze; c.beginPath(); c.ellipse(-u * .06, -u * 1.86 + sway, u * .08, u * .1, -.3, 0, TAU); c.fill();
  c.strokeStyle = L.seam; c.lineWidth = Math.max(1, u * .025); c.beginPath(); c.moveTo(0, -u * 2.04 + sway); c.lineTo(0, -u * 1.52 + sway); c.stroke();
  c.lineCap = "round";
  for (let side = -1; side <= 1; side += 2) { const sx = side * u * .34, sy = -u * 1.4 + sway, hx = sx + side * u * (.32 - raise * .1), hy = sy + u * (1.05 - raise * 1.5);
    c.strokeStyle = L.plate; c.lineWidth = u * .1; c.beginPath(); c.moveTo(sx, sy); c.quadraticCurveTo(sx + side * u * .3, sy + u * .4 - raise * u * .6, hx, hy); c.stroke();
    c.strokeStyle = C.clay; c.lineWidth = u * .13; c.beginPath(); c.moveTo(hx - side * u * .06, hy - u * .2 + raise * u * .2); c.lineTo(hx, hy); c.stroke(); // wet clay to the elbow
    c.fillStyle = C.clayDark; c.beginPath(); c.ellipse(hx, hy + u * .04, u * .1, u * .07, 0, 0, TAU); c.fill();
    if (!quiet && raise) { c.fillStyle = C.clay; c.beginPath(); c.ellipse(hx, hy + u * (.14 + (t * 2 % 1) * .3), u * .03, u * .05, 0, 0, TAU); c.fill(); } }
  c.lineCap = "butt"; c.restore();
}
// The Linesman (calcine-pylons.ts): a maintenance machine all arms and legs, porcelain over grey iron, a coil of cable on one shoulder
// and a cutter folded at the wrist; in a windup it rears and opens the cutter, its cable swinging.
export function drawLinesman(c, q) {
  const { k, b, u, t, flip, e, state } = q, quiet = !!e?.reduceMotion, bob = quiet ? 0 : Math.sin(t * 2.4) * u * .03, raise = state === "windup" ? 1 : state === "attack" ? .3 : 0;
  c.save(); c.translate(k, b); c.scale(flip, 1); shadow(c, 0, 0, u * .62, u * .17); c.lineCap = "round";
  for (let side = -1; side <= 1; side += 2) { // long jointed legs
    c.strokeStyle = L.silverDark; c.lineWidth = u * .08; c.beginPath(); c.moveTo(side * u * .14, -u * 1.0 + bob); c.lineTo(side * u * .42, -u * .55); c.lineTo(side * u * .3, 0); c.stroke();
    c.fillStyle = L.seam; c.beginPath(); c.arc(side * u * .42, -u * .55, u * .045, 0, TAU); c.fill(); }
  c.fillStyle = L.plateDeep; rr(c, -u * .22, -u * 1.5 + bob, u * .44, u * .58, u * .12); c.fill(); // the body
  c.fillStyle = L.plate; rr(c, -u * .2, -u * 1.52 + bob, u * .4, u * .5, u * .12); c.fill();
  c.strokeStyle = L.sinew; c.lineWidth = Math.max(1, u * .03); c.beginPath(); c.moveTo(-u * .18, -u * 1.2 + bob); c.lineTo(u * .18, -u * 1.26 + bob); c.stroke();
  c.strokeStyle = L.silver; c.lineWidth = u * .07; c.beginPath(); c.ellipse(-u * .2, -u * 1.42 + bob, u * .14, u * .1, 0, 0, TAU); c.stroke(); // the coil of cable on its shoulder
  c.fillStyle = L.plate; c.beginPath(); c.ellipse(0, -u * 1.7 + bob, u * .13, u * .15, 0, 0, TAU); c.fill(); // a small head with one lamp
  c.fillStyle = L.sinewLit; c.beginPath(); c.arc(u * .04, -u * 1.72 + bob, u * .04, 0, TAU); c.fill();
  for (let side = -1; side <= 1; side += 2) { // two long arms; the near one ends in the cutter
    const sx = side * u * .22, sy = -u * 1.38 + bob, ex = sx + side * u * .34, ey = sy + u * (.32 - raise * .6), hx = ex + side * u * (.12 + raise * .2), hy = ey + u * (.5 - raise * .7);
    c.strokeStyle = L.silver; c.lineWidth = u * .07; c.beginPath(); c.moveTo(sx, sy); c.lineTo(ex, ey); c.lineTo(hx, hy); c.stroke();
    if (side > 0) { c.strokeStyle = L.black; c.lineWidth = u * .05; const o = .25 + raise * .5; c.beginPath(); c.moveTo(hx, hy); c.lineTo(hx + u * .16 * Math.cos(o), hy + u * .16 * Math.sin(o)); c.moveTo(hx, hy); c.lineTo(hx + u * .16 * Math.cos(-o + 1.2), hy + u * .16 * Math.sin(-o + 1.2)); c.stroke(); }
    else if (raise && !quiet) { c.strokeStyle = L.silverDark; c.lineWidth = Math.max(1, u * .025); c.beginPath(); c.moveTo(hx, hy); c.quadraticCurveTo(hx - u * .4, hy + u * .2 * Math.sin(t * 6), hx - u * .8, hy - u * .1); c.stroke(); } }
  c.lineCap = "butt"; c.restore();
}
// ---------------------------------------------------------------- the Finisher and its half-made thralls (calcine-seconds.ts)
// The Finisher: a glazer in a long apron stiff with old glaze, a broad brush in one hand (wet white at the tip) and a paddle in the
// other, a smooth head with a red seam. In a windup the brush is raised, dripping.
export function drawFinisher(c, q) {
  const { k, b, u, t, flip, e, state } = q, quiet = !!e?.reduceMotion, sway = quiet ? 0 : Math.sin(t * 2) * u * .025, raise = state === "windup" ? 1 : state === "attack" ? .25 : 0;
  c.save(); c.translate(k, b); c.scale(flip, 1); shadow(c, 0, 0, u * .55, u * .16);
  c.fillStyle = L.plateDeep; rr(c, -u * .32, -u * 1.42 + sway, u * .64, u * 1.42, u * .18); c.fill();
  c.fillStyle = "#dcd6cc"; c.beginPath(); c.moveTo(-u * .3, -u * 1.05 + sway); c.lineTo(u * .3, -u * 1.05 + sway); c.lineTo(u * .38, 0); c.lineTo(-u * .38, 0); c.closePath(); c.fill(); // the apron, glaze-stiff
  c.strokeStyle = "#ffffff88"; c.lineWidth = Math.max(1, u * .03); c.beginPath(); c.moveTo(-u * .18, -u * .9 + sway); c.lineTo(-u * .22, -u * .2); c.moveTo(u * .08, -u * .96 + sway); c.lineTo(u * .14, -u * .3); c.stroke(); // old glaze runs
  c.fillStyle = L.plate; c.beginPath(); c.ellipse(0, -u * 1.66 + sway, u * .18, u * .24, 0, 0, TAU); c.fill();
  c.strokeStyle = L.seam; c.lineWidth = Math.max(1, u * .025); c.beginPath(); c.moveTo(0, -u * 1.9 + sway); c.lineTo(0, -u * 1.44 + sway); c.stroke();
  c.lineCap = "round";
  const bx = u * (.46 + raise * .06), by = -u * (1.0 + raise * .7) + sway; // the brush hand (the near side)
  c.strokeStyle = L.plate; c.lineWidth = u * .09; c.beginPath(); c.moveTo(u * .3, -u * 1.3 + sway); c.lineTo(bx, by); c.stroke();
  c.strokeStyle = C.clayDark; c.lineWidth = u * .05; c.beginPath(); c.moveTo(bx, by); c.lineTo(bx + u * .22, by - u * .3); c.stroke();
  c.fillStyle = "#fbfaf7"; c.beginPath(); c.ellipse(bx + u * .26, by - u * .36, u * .07, u * .1, .6, 0, TAU); c.fill();
  if (raise && !quiet) { c.fillStyle = "#fbfaf7"; c.beginPath(); c.ellipse(bx + u * .26, by - u * .2 + (t * 2 % 1) * u * .3, u * .025, u * .04, 0, 0, TAU); c.fill(); }
  c.strokeStyle = L.plate; c.lineWidth = u * .09; c.beginPath(); c.moveTo(-u * .3, -u * 1.3 + sway); c.lineTo(-u * .5, -u * .7 + sway); c.stroke(); // the paddle hand
  c.fillStyle = L.silverDark; rr(c, -u * .62, -u * .74 + sway, u * .2, u * .5, u * .06); c.fill();
  c.lineCap = "butt"; c.restore();
}
// A half-made thrall: a person's shape roughed in fired clay, biscuit-grey and dull, no face; glazed, white and glossy with a red
// seam, standing straighter.
export function drawHalfThrall(c, q) {
  const { k, b, u, t, flip, e, state } = q, quiet = !!e?.reduceMotion, glazed = !!e?.glazed, lurch = quiet || glazed ? 0 : Math.sin(t * 2.8) * u * .03, lean = state === "windup" ? -.12 : state === "attack" ? .18 : glazed ? 0 : .06;
  c.save(); c.translate(k, b); c.scale(flip, 1); shadow(c, 0, 0, u * .32, u * .1); c.rotate(lean);
  c.fillStyle = glazed ? "#f4f1ea" : "#b9ab95"; rr(c, -u * .2, -u * 1.0 + lurch, u * .4, u * .78, u * .1); c.fill(); // the body
  c.fillStyle = glazed ? "#dcd6cc" : "#a8987f"; c.fillRect(-u * .16, -u * .24, u * .12, u * .24); c.fillRect(u * .04, -u * .24, u * .12, u * .24); // legs
  c.fillStyle = glazed ? "#fbfaf7" : "#c9bba6"; c.beginPath(); c.ellipse(0, -u * 1.16 + lurch, u * .15, u * .18, 0, 0, TAU); c.fill(); // the head
  if (glazed) { c.fillStyle = "#ffffffaa"; c.beginPath(); c.ellipse(-u * .05, -u * 1.22, u * .05, u * .07, -.3, 0, TAU); c.fill(); c.strokeStyle = L.seam; c.lineWidth = Math.max(1, u * .025); c.beginPath(); c.moveTo(0, -u * 1.32); c.lineTo(0, -u * .3); c.stroke(); }
  else { c.strokeStyle = "#8a7a64"; c.lineWidth = Math.max(1, u * .02); c.beginPath(); c.moveTo(-u * .12, -u * .8 + lurch); c.lineTo(-u * .04, -u * .6 + lurch); c.lineTo(-u * .1, -u * .42 + lurch); c.stroke(); } // a firing crack
  c.restore();
}

// ---------------------------------------------------------------- the Tollwarden (calcine-tollhouse.ts)
// Broad as a door: porcelain over dark iron, a tower shield as tall as itself on the near side (raised in a windup), portcullis chain
// wound round the free arm, a squat head with one slit.
export function drawTollwarden(c, q) {
  const { k, b, u, t, flip, e, state } = q, quiet = !!e?.reduceMotion, sway = quiet ? 0 : Math.sin(t * 1.4) * u * .02, raise = state === "windup" ? 1 : state === "attack" ? .4 : 0;
  c.save(); c.translate(k, b); c.scale(flip, 1); shadow(c, 0, 0, u * .7, u * .2);
  c.fillStyle = L.blackLit; c.fillRect(-u * .32, -u * .5, u * .22, u * .5); c.fillRect(u * .1, -u * .5, u * .22, u * .5); // legs
  c.fillStyle = L.plateDeep; rr(c, -u * .46, -u * 1.5 + sway, u * .92, u * 1.06, u * .16); c.fill();
  c.fillStyle = L.plate; rr(c, -u * .42, -u * 1.54 + sway, u * .84, u * .9, u * .16); c.fill();
  c.fillStyle = L.plate; rr(c, -u * .18, -u * 1.86 + sway, u * .36, u * .3, u * .08); c.fill(); // the squat head
  c.fillStyle = L.black; c.fillRect(-u * .12, -u * 1.74 + sway, u * .24, u * .04); c.fillStyle = L.sinewLit; c.fillRect(-u * .03, -u * 1.74 + sway, u * .06, u * .04);
  c.strokeStyle = L.silverDark; c.lineWidth = Math.max(1, u * .05); for (let i = 0; i < 4; i++) { c.beginPath(); c.ellipse(-u * .5, -u * 1.2 + i * u * .14 + sway, u * .08, u * .05, 0, 0, TAU); c.stroke(); } // the chain round its free arm
  const sy = -u * (1.6 + raise * .2) + sway, sx = u * (.32 + raise * .12); // the tower shield
  c.fillStyle = L.silverDark; rr(c, sx, sy, u * .34, u * 1.55, u * .08); c.fill();
  c.fillStyle = L.plate; rr(c, sx + u * .04, sy + u * .04, u * .26, u * 1.47, u * .06); c.fill();
  c.strokeStyle = L.seam; c.lineWidth = Math.max(1, u * .03); c.beginPath(); c.moveTo(sx + u * .17, sy + u * .1); c.lineTo(sx + u * .17, sy + u * 1.45); c.moveTo(sx + u * .06, sy + u * .6); c.lineTo(sx + u * .28, sy + u * .6); c.stroke();
  c.restore();
}
// A copy: wet grey clay in a traveller's shape, hood up, a lump at the throat for a clasp, no face; rough, lumpy at the edges.
export function drawClayCopy(c, q) {
  const { k, b, u, t, flip, e, state } = q, quiet = !!e?.reduceMotion, lurch = quiet ? 0 : Math.sin(t * 3.1) * u * .03, lean = state === "windup" ? -.15 : state === "attack" ? .2 : 0;
  c.save(); c.translate(k, b); c.scale(flip, 1); shadow(c, 0, 0, u * .34, u * .1); c.rotate(lean);
  c.fillStyle = "#8a7f70"; c.beginPath(); c.moveTo(-u * .3, 0); c.quadraticCurveTo(-u * .34, -u * .7, -u * .16, -u * 1.0 + lurch); c.lineTo(u * .16, -u * 1.0 + lurch); c.quadraticCurveTo(u * .34, -u * .7, u * .3, 0); c.closePath(); c.fill(); // the cloak
  c.fillStyle = "#9a8f80"; c.beginPath(); c.ellipse(0, -u * 1.12 + lurch, u * .17, u * .2, 0, 0, TAU); c.fill(); // the hood
  c.fillStyle = "#4a4238"; c.beginPath(); c.ellipse(0, -u * 1.1 + lurch, u * .1, u * .12, 0, 0, TAU); c.fill(); // no face under it
  c.fillStyle = "#6e6458"; c.beginPath(); c.arc(0, -u * .9 + lurch, u * .045, 0, TAU); c.fill(); // the clasp's lump
  c.strokeStyle = "#b9ad9c88"; c.lineWidth = Math.max(1, u * .02); c.beginPath(); c.moveTo(-u * .22, -u * .3); c.lineTo(-u * .1, -u * .6); c.moveTo(u * .2, -u * .2); c.lineTo(u * .12, -u * .55); c.stroke(); // finger-drags in the clay
  c.restore();
}

// ---------------------------------------------------------------- the ground: the fired ruts the wagon runs on; the Slip Pits' meres
// gone grey (one for each broken sluice; every one once the Levigator is down), washed over the white tile by tile
export function drawCalcineGround(c, m, s) {
  const P = m?.pits; if (P) { c.save(); c.fillStyle = "#8f8a80aa";
    for (let i = 0; i < P.meres.length; i++) if (P.grey[i]) { const r = P.meres[i]; c.fillRect(r[0] * s, r[1] * s, (r[2] - r[0] + 1) * s, (r[3] - r[1] + 1) * s); }
    c.restore(); }
  const r = m?.ruts; if (!r) return; const cx = (r.x + .5) * s, cy = (r.y + .5) * s, dx = Math.cos(r.angle), dy = Math.sin(r.angle), L2 = s * 40, nx = -dy * s * .55, ny = dx * s * .55;
  c.save(); c.lineCap = "round";
  for (let side = -1; side <= 1; side += 2) { const ox = nx * side, oy = ny * side;
    c.strokeStyle = C.rut + "aa"; c.lineWidth = s * .22; c.beginPath(); c.moveTo(cx + ox - dx * L2, cy + oy - dy * L2); c.lineTo(cx + ox + dx * L2, cy + oy + dy * L2); c.stroke();
    c.strokeStyle = C.rutGlaze + "88"; c.lineWidth = Math.max(1, s * .06); c.stroke(); }
  c.restore();
}

// ---------------------------------------------------------------- the objects
export function drawCalcineObject(c, o, s, now, quiet = false) {
  const x = (o.x + .5) * s, y = (o.y + .82) * s, t = quiet ? 0 : now / 1000;
  c.save();
  if (o.kind === "calcineCage") cage(c, o, x, y, s, t);
  else if (o.kind === "calcineWreck") wreck(c, x, y, s);
  else if (o.kind === "calcineSluice") sluice(c, o, x, y, s, t);
  else if (o.kind === "calcineHearth") hearth(c, x, y, s, t);
  else if (o.kind === "calcineFolk") folk(c, o, x, y, s, t);
  else if (o.kind === "calcineSlipSluice") slipSluice(c, o, x, y, s, t);
  else if (o.kind === "calcineMould") mould(c, o, x, y, s);
  else if (o.kind === "calcineLens") lens(c, o, x, y - (o.lift || 0) * s, s, t);
  else if (o.kind === "calcineLine") line(c, o, x, y - (o.lift || 0) * s, s);
  else if (o.kind === "calcineSecond") second(c, o, x, y, s, t);
  else if (o.kind === "calcineTollPass") tollPass(c, o, x, y, s);
  else if (o.kind === "calcineSignalFire") signalFireBasket(c, o, x, y - (o.lift || 0) * s, s, t);
  else if (o.kind === "sinterWay") sinterWay(c, o, x, y, s, t);
  else if (o.kind === "sinterUnderway") underwayDoor(c, x, y, s);
  else if (o.kind === "sinterFigure") figure(c, o, x, y, s);
  else if (o.kind === "sinterGallery") gallery(c, o, s);
  else if (o.kind === "sinterMask") blankMask(c, o, x, y, s, t);
  else if (o.kind === "sinterChild") child(c, o, x, y, s, t);
  else if (o.kind === "sinterPan") pan(c, o, s);
  else if (o.kind === "sinterWeight") weight(c, x, y, s);
  else if (o.kind === "sinterSeal") seal(c, o, x, y, s);
  else if (o.kind === "sinterKilnDoor") kilnDoorway(c, o, x, y, s, t);
  else if (o.kind === "sinterFoot") mitreFoot(c, o, x, y - (o.lift || 0) * s, s, t);
  c.restore();
}
function cage(c, o, x, y, s, t) {
  const w = s * .8, h = s * .74, open = o.state === "open";
  shadow(c, x, y, w * .6, s * .14);
  c.fillStyle = L.plateDeep; rr(c, x - w / 2, y - s * .1, w, s * .12, s * .03); c.fill();
  c.fillStyle = L.blackLit + "cc"; c.fillRect(x - w / 2 + s * .04, y - h, w - s * .08, h - s * .1);
  if (o.who === "wick" && !open) { // a boy inside with a lamp, his left arm white porcelain
    c.fillStyle = C.coat; rr(c, x - s * .12, y - s * .5, s * .24, s * .36, s * .06); c.fill(); c.fillStyle = C.skin; c.beginPath(); c.arc(x, y - s * .58, s * .1, 0, TAU); c.fill();
    c.strokeStyle = L.glaze; c.lineWidth = s * .07; c.lineCap = "round"; c.beginPath(); c.moveTo(x - s * .12, y - s * .44); c.lineTo(x - s * .22, y - s * .26); c.stroke(); c.lineCap = "butt";
    c.fillStyle = C.fire; c.globalAlpha = .7 + .2 * Math.sin(t * 5); c.beginPath(); c.arc(x + s * .16, y - s * .3, s * .06, 0, TAU); c.fill(); c.globalAlpha = 1; }
  else if (!open) { c.fillStyle = L.silverDark; c.beginPath(); c.ellipse(x, y - s * .3, s * .22, s * .14, 0, 0, TAU); c.fill(); c.fillStyle = L.seam; c.beginPath(); c.arc(x + s * .1, y - s * .34, s * .03, 0, TAU); c.fill(); }
  c.strokeStyle = L.silver; c.lineWidth = Math.max(1, s * .045);
  const bars = 5; for (let i = 0; i < bars; i++) { if (open && (i === 1 || i === 2)) continue; const bx = x - w / 2 + s * .06 + i * (w - s * .12) / (bars - 1); c.beginPath(); c.moveTo(bx, y - s * .1); c.lineTo(bx, y - h); c.stroke(); }
  c.fillStyle = L.plate; rr(c, x - w / 2, y - h - s * .08, w, s * .1, s * .04); c.fill();
  if (o.state === "locked") { c.fillStyle = L.seam; c.beginPath(); c.arc(x + w * .38, y - h * .5, s * .05, 0, TAU); c.fill(); }
  if (open) { c.strokeStyle = L.silverDark; c.beginPath(); c.moveTo(x - w / 2 - s * .05, y - s * .12); c.lineTo(x - w / 2 - s * .22, y - h * .9); c.stroke(); }
}
function wreck(c, x, y, s) {
  shadow(c, x, y, s * 1.3, s * .32);
  c.save(); c.translate(x, y - s * .3); c.rotate(-.18);
  c.fillStyle = L.plateDeep; rr(c, -s * 1, -s * .55, s * 2, s * .7, s * .12); c.fill(); c.fillStyle = L.plateShade; rr(c, -s * .96, -s * .6, s * 1.92, s * .6, s * .12); c.fill();
  c.strokeStyle = L.sinewDark; c.lineWidth = s * .05; c.beginPath(); c.moveTo(-s * .9, -s * .2); c.lineTo(s * .2, -s * .3); c.lineTo(s * .9, -s * .1); c.stroke();
  c.strokeStyle = L.black; c.lineWidth = s * .04; c.beginPath(); c.moveTo(-s * .2, -s * .6); c.lineTo(-s * .05, -s * .3); c.lineTo(-s * .25, -s * .05); c.stroke(); // a crack
  c.restore();
  c.strokeStyle = L.silverDark; c.lineWidth = s * .1; c.lineCap = "round"; c.beginPath(); c.moveTo(x - s * .6, y - s * .8); c.lineTo(x + s * .7, y - s * .15); c.stroke(); c.lineCap = "butt"; // the crane, down
  c.fillStyle = L.black; c.beginPath(); c.ellipse(x + s * .9, y - s * .1, s * .34, s * .12, .3, 0, TAU); c.fill(); // a wheel off
}
function sluice(c, o, x, y, s, t) {
  if (o.inside) { // a grate in the clinker, slag-dark below
    c.fillStyle = L.black; c.beginPath(); c.ellipse(x, y - s * .2, s * .46, s * .24, 0, 0, TAU); c.fill();
    c.strokeStyle = L.silverDark; c.lineWidth = Math.max(1, s * .05); for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(x + i * s * .16, y - s * .4); c.lineTo(x + i * s * .16, y); c.stroke(); }
    return; }
  // a low arch at the wall's foot, black with old glaze, drips of it frozen over the lip
  shadow(c, x, y, s * .6, s * .14);
  c.fillStyle = L.plateDeep; c.beginPath(); c.ellipse(x, y - s * .1, s * .62, s * .7, 0, Math.PI, TAU); c.fill();
  c.fillStyle = L.black; c.beginPath(); c.ellipse(x, y - s * .06, s * .48, s * .56, 0, Math.PI, TAU); c.fill();
  c.fillStyle = C.clayDark; for (let i = -2; i <= 2; i++) { const dx = i * s * .18, h = s * (.12 + ((i + 5) % 3) * .05); c.beginPath(); c.ellipse(x + dx, y - s * .66 + h * .5, s * .04, h * .5, 0, 0, TAU); c.fill(); }
  c.fillStyle = L.sinewLit; c.globalAlpha = .35 + .15 * Math.sin(t * 2); c.beginPath(); c.ellipse(x, y - s * .1, s * .3, s * .08, 0, 0, TAU); c.fill(); c.globalAlpha = 1;
}
// a Slip Pits sluice: a squat porcelain headgate on the bench's edge, a lip pouring white slip toward the mere; broken, cracked and grey
function slipSluice(c, o, x, y, s, t) {
  const broken = o.state === "broken";
  shadow(c, x, y, s * .42, s * .12);
  c.fillStyle = L.plateDeep; rr(c, x - s * .32, y - s * .62, s * .64, s * .58, s * .1); c.fill();
  c.fillStyle = broken ? "#b9b2a6" : L.plate; rr(c, x - s * .3, y - s * .66, s * .6, s * .5, s * .1); c.fill();
  c.fillStyle = L.sinew; c.fillRect(x - s * .3, y - s * .4, s * .6, Math.max(1, s * .05));
  if (broken) { c.strokeStyle = L.black; c.lineWidth = Math.max(1, s * .04); c.beginPath(); c.moveTo(x - s * .1, y - s * .66); c.lineTo(x + s * .02, y - s * .42); c.lineTo(x - s * .06, y - s * .2); c.stroke();
    c.fillStyle = "#8f8a80"; c.beginPath(); c.ellipse(x, y + s * .02, s * .2, s * .06, 0, 0, TAU); c.fill(); return; }
  const f = Math.sin(t * 3) * s * .02; c.fillStyle = "#f8f6f0"; c.beginPath(); c.moveTo(x - s * .12, y - s * .2); c.lineTo(x + s * .12, y - s * .2); c.lineTo(x + s * .16 + f, y + s * .1); c.lineTo(x - s * .16 + f, y + s * .1); c.closePath(); c.fill();
}
// a mould on its own peg-stand: the warden's (a face's hollow, a red seam at its rim; an empty peg once taken), or the empty one (a
// traveller's shape, hood and clasp, the inside smooth and dry)
function mould(c, o, x, y, s) {
  shadow(c, x, y, s * .3, s * .1);
  c.strokeStyle = L.silverDark; c.lineWidth = s * .05; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - s * .9); c.moveTo(x - s * .2, y - s * .86); c.lineTo(x + s * .2, y - s * .86); c.stroke();
  if (o.state === "taken") return;
  if (o.who === "warden") { c.fillStyle = "#efe9df"; c.beginPath(); c.ellipse(x, y - s * .52, s * .2, s * .28, 0, 0, TAU); c.fill(); c.fillStyle = "#c9bfb0"; c.beginPath(); c.ellipse(x, y - s * .5, s * .13, s * .2, 0, 0, TAU); c.fill();
    c.strokeStyle = L.seam; c.lineWidth = Math.max(1, s * .025); c.beginPath(); c.ellipse(x, y - s * .52, s * .2, s * .28, 0, 0, TAU); c.stroke(); return; }
  c.fillStyle = "#efe9df"; c.beginPath(); c.moveTo(x - s * .22, y - s * .1); c.quadraticCurveTo(x - s * .24, y - s * .5, x - s * .1, y - s * .7); c.lineTo(x + s * .1, y - s * .7); c.quadraticCurveTo(x + s * .24, y - s * .5, x + s * .22, y - s * .1); c.closePath(); c.fill();
  c.fillStyle = "#e2dacb"; c.beginPath(); c.ellipse(x, y - s * .74, s * .1, s * .12, 0, 0, TAU); c.fill(); c.fillStyle = "#d6cdbd"; c.beginPath(); c.arc(x, y - s * .6, s * .025, 0, TAU); c.fill();
}
// A signal lens on its pylon's crown (drawn `lift` up, on the crown): a short mast, a yoke and a great round lens, its light thrown
// out as a pale wedge toward the city (`toward`, radians) until turned, then away from it, dimmer. `t` 0 stills its shimmer.
function lens(c, o, x, y, s, t) {
  const a = (o.toward || 0) + (o.state === "away" ? Math.PI : 0), dx = Math.cos(a), dy = Math.sin(a), lx = x, ly = y - s * .78, glow = .5 + .12 * Math.sin(t * 2.3);
  shadow(c, x, y, s * .26, s * .08);
  c.fillStyle = (o.state === "away" ? "#fff6d8" : "#fffdf4") + (o.state === "away" ? "22" : "44"); c.globalAlpha = o.state === "away" ? .6 : glow;
  c.beginPath(); c.moveTo(lx, ly); c.lineTo(lx + (dx * 2.6 - dy * .7) * s, ly + (dy * 2.6 + dx * .7) * s); c.lineTo(lx + (dx * 2.6 + dy * .7) * s, ly + (dy * 2.6 - dx * .7) * s); c.closePath(); c.fill(); c.globalAlpha = 1;
  c.strokeStyle = L.silverDark; c.lineWidth = s * .06; c.beginPath(); c.moveTo(x, y); c.lineTo(x, ly + s * .1); c.moveTo(x - s * .22, ly); c.lineTo(x - s * .22, ly + s * .14); c.lineTo(x + s * .22, ly + s * .14); c.lineTo(x + s * .22, ly); c.stroke();
  c.fillStyle = L.plate; c.beginPath(); c.ellipse(lx, ly, s * .22, s * .24, 0, 0, TAU); c.fill();
  c.fillStyle = o.state === "away" ? "#d9d4c8" : "#fffbe6"; c.beginPath(); c.ellipse(lx + dx * s * .04, ly + dy * s * .03, s * .15, s * .17, 0, 0, TAU); c.fill();
  c.strokeStyle = L.seam; c.lineWidth = Math.max(1, s * .02); c.beginPath(); c.ellipse(lx, ly, s * .22, s * .24, 0, 0, TAU); c.stroke();
}
// The line from the tall crown toward Sinter's walls: a cable sagging away toward the city until it is lost in the distance.
function line(c, o, x, y, s) {
  const a = o.toward || 0, dx = Math.cos(a), dy = Math.sin(a), y0 = y - s * .9, len = s * 9;
  c.strokeStyle = L.silverDark; c.lineWidth = Math.max(1, s * .04); c.globalAlpha = .9;
  c.beginPath(); c.moveTo(x, y0); c.quadraticCurveTo(x + dx * len * .5, y0 + dy * len * .5 + s * .9, x + dx * len, y0 + dy * len - s * .4); c.stroke(); c.globalAlpha = 1;
}
// A second on its shelf's end: a small bundle in white cloth on a stand (a hand, a half face, a lamp showing at its fold); gone once taken.
function second(c, o, x, y, s, t) {
  shadow(c, x, y, s * .26, s * .08);
  c.fillStyle = L.silverDark; c.fillRect(x - s * .03, y - s * .42, s * .06, s * .42); c.fillStyle = L.plateDeep; rr(c, x - s * .2, y - s * .46, s * .4, s * .06, s * .02); c.fill();
  if (o.state === "taken") return;
  c.fillStyle = "#f8f6f0"; c.beginPath(); c.ellipse(x, y - s * .58, s * .18, s * .12, 0, 0, TAU); c.fill(); c.strokeStyle = "#cfc6b8"; c.lineWidth = Math.max(1, s * .02); c.stroke();
  const n = Number(String(o.id).split(":").pop()) || 0; c.fillStyle = n === 2 ? C.fire : L.glaze; c.globalAlpha = n === 2 ? .7 + .2 * Math.sin(t * 3) : 1;
  c.beginPath(); if (n === 0) { for (let i = 0; i < 4; i++) c.ellipse(x - s * .07 + i * s * .045, y - s * .7, s * .015, s * .04, 0, 0, TAU); } else c.ellipse(x + s * .02, y - s * .66, s * .06, s * .05, 0, 0, TAU); c.fill(); c.globalAlpha = 1;
}
// The gate pass at its post in the gateway: a post with a red-sealed clay tablet hung on it; an empty hook once taken.
function tollPass(c, o, x, y, s) {
  shadow(c, x, y, s * .22, s * .07);
  c.fillStyle = L.silverDark; c.fillRect(x - s * .04, y - s * .9, s * .08, s * .9); c.fillRect(x - s * .04, y - s * .9, s * .22, s * .05);
  if (o.state === "taken") return;
  c.fillStyle = C.clay; rr(c, x + s * .06, y - s * .8, s * .2, s * .26, s * .03); c.fill(); c.fillStyle = L.seam; c.beginPath(); c.arc(x + s * .16, y - s * .67, s * .045, 0, TAU); c.fill();
}
// A signal fire on a tower's top (drawn `lift` up): an iron basket, the fire white and tall while the Tollwarden stands, a red glow after.
function signalFireBasket(c, o, x, y, s, t) {
  shadow(c, x, y, s * .3, s * .09);
  c.strokeStyle = L.silverDark; c.lineWidth = s * .05; c.beginPath(); c.moveTo(x - s * .2, y); c.lineTo(x - s * .14, y - s * .4); c.moveTo(x + s * .2, y); c.lineTo(x + s * .14, y - s * .4); c.stroke();
  c.fillStyle = L.blackLit; c.beginPath(); c.ellipse(x, y - s * .42, s * .24, s * .08, 0, 0, TAU); c.fill();
  if (o.state === "out") { c.fillStyle = "#c2412e"; c.globalAlpha = .7; c.beginPath(); c.ellipse(x, y - s * .44, s * .16, s * .05, 0, 0, TAU); c.fill(); c.globalAlpha = 1; return; }
  const f = 1 + .14 * Math.sin(t * 6) + .06 * Math.sin(t * 11);
  c.fillStyle = "#fff6d8"; c.beginPath(); c.moveTo(x - s * .18, y - s * .44); c.quadraticCurveTo(x - s * .1, y - s * .9 * f, x, y - s * 1.1 * f); c.quadraticCurveTo(x + s * .1, y - s * .9 * f, x + s * .18, y - s * .44); c.closePath(); c.fill();
  c.fillStyle = "#ffffff"; c.beginPath(); c.moveTo(x - s * .08, y - s * .46); c.quadraticCurveTo(x, y - s * .74 * f, x + s * .08, y - s * .46); c.closePath(); c.fill();
}
function hearth(c, x, y, s, t) {
  shadow(c, x, y, s * .6, s * .16);
  c.fillStyle = C.clay; for (let i = 0; i < 8; i++) { const a = i * TAU / 8; c.beginPath(); c.ellipse(x + Math.cos(a) * s * .38, y - s * .12 + Math.sin(a) * s * .14, s * .12, s * .08, a, 0, TAU); c.fill(); }
  c.fillStyle = C.clayDark; c.beginPath(); c.ellipse(x, y - s * .12, s * .28, s * .1, 0, 0, TAU); c.fill();
  const f = 1 + .12 * Math.sin(t * 7) + .06 * Math.sin(t * 13);
  c.fillStyle = C.fire; c.beginPath(); c.moveTo(x - s * .18, y - s * .12); c.quadraticCurveTo(x - s * .1, y - s * .5 * f, x, y - s * .62 * f); c.quadraticCurveTo(x + s * .1, y - s * .5 * f, x + s * .18, y - s * .12); c.closePath(); c.fill();
  c.fillStyle = C.fireHot; c.beginPath(); c.moveTo(x - s * .08, y - s * .14); c.quadraticCurveTo(x, y - s * .36 * f, x + s * .08, y - s * .14); c.closePath(); c.fill();
}
function folk(c, o, x, y, s, t) {
  const wick = o.who === "wick", h = wick ? s * .78 : s * .92, bob = Math.sin(t * 1.6) * s * .01;
  shadow(c, x, y, s * .26, s * .09);
  c.fillStyle = wick ? C.coat : C.wool; rr(c, x - s * .17, y - h * .72 + bob, s * .34, h * .72, s * .08); c.fill(); // coat / shawl over a dress
  if (!wick) { c.fillStyle = C.clay; rr(c, x - s * .13, y - h * .5 + bob, s * .26, h * .44, s * .05); c.fill(); } // Dorcas's clay-stained apron
  c.fillStyle = C.skin; c.beginPath(); c.arc(x, y - h * .82 + bob, s * .12, 0, TAU); c.fill();
  c.fillStyle = wick ? "#3a2a20" : C.hair; c.beginPath(); c.arc(x, y - h * .86 + bob, s * .12, Math.PI * 1.05, TAU * .98); c.fill();
  c.lineCap = "round";
  if (wick) { // the left arm porcelain from the shoulder down, a lamp in the right
    c.strokeStyle = L.glaze; c.lineWidth = s * .08; c.beginPath(); c.moveTo(x - s * .17, y - h * .62 + bob); c.lineTo(x - s * .24, y - h * .28 + bob); c.stroke();
    c.strokeStyle = L.sinew; c.lineWidth = Math.max(1, s * .02); c.beginPath(); c.moveTo(x - s * .17, y - h * .62 + bob); c.lineTo(x - s * .24, y - h * .28 + bob); c.stroke();
    c.strokeStyle = C.coat; c.lineWidth = s * .07; c.beginPath(); c.moveTo(x + s * .16, y - h * .6 + bob); c.lineTo(x + s * .24, y - h * .32 + bob); c.stroke();
    c.fillStyle = C.fire; c.globalAlpha = .75 + .2 * Math.sin(t * 4); c.beginPath(); c.arc(x + s * .26, y - h * .22 + bob, s * .07, 0, TAU); c.fill(); c.globalAlpha = 1;
    c.strokeStyle = L.silverDark; c.lineWidth = Math.max(1, s * .02); c.strokeRect(x + s * .2, y - h * .3 + bob, s * .12, s * .14); }
  else { c.strokeStyle = C.wool; c.lineWidth = s * .07; c.beginPath(); c.moveTo(x - s * .16, y - h * .6 + bob); c.lineTo(x - s * .1, y - h * .34 + bob); c.moveTo(x + s * .16, y - h * .6 + bob); c.lineTo(x + s * .1, y - h * .34 + bob); c.stroke(); }
  c.lineCap = "butt";
}

// ---------------------------------------------------------------- Sinter (sinter.ts, sinter-run.ts)
// A way in or out: the Kiln Pass (a white arch, its gate leaf drawn up), the culvert (a grey-lipped mouth), the line's end on a roof.
function sinterWay(c, o, x, y, s, t) {
  if (o.way === "roofs") { c.strokeStyle = L.silverDark; c.lineWidth = Math.max(1, s * .05); c.beginPath(); c.moveTo(x - s * .3, y - s * .1); c.lineTo(x + s * .3, y - s * .9); c.stroke();
    c.fillStyle = L.silver; c.beginPath(); c.arc(x - s * .3, y - s * .1, s * .08, 0, TAU); c.fill(); return; }
  shadow(c, x, y, s * .45, s * .12);
  if (o.way === "culvert") { c.fillStyle = L.plateDeep; c.beginPath(); c.ellipse(x, y - s * .14, s * .42, s * .26, 0, Math.PI, 0); c.fill(); c.fillStyle = L.black; c.beginPath(); c.ellipse(x, y - s * .12, s * .3, s * .18, 0, Math.PI, 0); c.fill();
    c.fillStyle = "#9a958c"; c.fillRect(x - s * .3, y - s * .12, s * .6, s * .07); return; }
  c.fillStyle = L.plate; rr(c, x - s * .42, y - s * .86, s * .84, s * .8, s * .3); c.fill(); c.strokeStyle = L.plateDeep; c.lineWidth = Math.max(1, s * .035); c.stroke();
  c.fillStyle = o.inside ? L.blackLit : L.black; rr(c, x - s * .26, y - s * .64, s * .52, s * .58, s * .22); c.fill();
  c.strokeStyle = L.sinew; c.lineWidth = Math.max(1, s * .05); c.beginPath(); c.moveTo(x - s * .42, y - s * .5); c.lineTo(x + s * .42, y - s * .5); c.stroke();
  c.fillStyle = L.silverDark; for (let i = -2; i <= 2; i++) c.fillRect(x + i * s * .1 - s * .015, y - s * .64, s * .03, s * .14);
}
function underwayDoor(c, x, y, s) {
  shadow(c, x, y, s * .3, s * .08);
  c.fillStyle = C.clayDark; rr(c, x - s * .26, y - s * .5, s * .52, s * .48, s * .12); c.fill(); c.fillStyle = C.clay; rr(c, x - s * .18, y - s * .42, s * .36, s * .4, s * .1); c.fill();
  c.fillStyle = L.glaze; c.beginPath(); c.arc(x, y - s * .24, s * .06, 0, TAU); c.fill();
}
// A faceless figure of the Blank Row: a muted green cloak, a bronze clasp; the one that has moved stands turned a little.
function figure(c, o, x, y, s) {
  const turn = o.state === "turned" ? .25 : 0; shadow(c, x, y, s * .22, s * .07);
  c.fillStyle = "#5d6b58"; c.beginPath(); c.moveTo(x - s * .2, y - s * .04); c.lineTo(x - s * .1 + turn * s * .1, y - s * .62); c.lineTo(x + s * .1 + turn * s * .1, y - s * .62); c.lineTo(x + s * .2, y - s * .04); c.closePath(); c.fill();
  c.fillStyle = L.plate; c.beginPath(); c.ellipse(x + turn * s * .12, y - s * .74, s * .11, s * .13, 0, 0, TAU); c.fill();
  c.fillStyle = "#b07a3a"; c.beginPath(); c.arc(x + turn * s * .1, y - s * .56, s * .035, 0, TAU); c.fill();
}
// A patrol's awareness on the ground: its near circle and its cone, a pale wash, red once it is looking for the Wayfarer. Drawn from
// arcs only (at most a section's watchers; nothing allocated).
export function drawSinterWatch(c, enemies, s) {
  c.save();
  for (const e of enemies || []) {
    const w = e?.sinterWatch; if (!w || e.dead || w.blind) continue; const x = (e.x + .5) * s, y = (e.y + .5) * s, h = e.advHeading, a = Math.atan2(h?.y || 0, h?.x || e.facingX || 1), cone = w.cone * Math.PI / 180;
    c.fillStyle = e.aggro ? "rgba(194,26,46,.16)" : "rgba(255,246,240,.14)";
    c.beginPath(); c.arc(x, y, w.near * s, 0, TAU); c.fill();
    c.beginPath(); c.moveTo(x, y); c.arc(x, y, w.sight * s, a - cone, a + cone); c.closePath(); c.fill();
  }
  c.restore();
}

// ---------------------------------------------------------------- Sinter's heart (sinter-heart.ts, sinter-heart-run.ts; phase 3b)
// The Gallery of Kept Faces: a row of masks along its wall (`span` columns at row `wallY`), each a little different by its place; the
// blank one is drawn by its own object.
function gallery(c, o, s) {
  const [x0, x1] = o.span || [o.x - 3, o.x + 3], y = ((o.wallY ?? o.y - 1) + .55) * s, n = Math.max(2, o.masks || 12), step = (x1 - x0 + 1) * s / n;
  if (o.state === "fallen") { // phase 4b (crown-finale.ts): after the Crown the masks have cracked and fallen; pale marks where they hung, shards below
    for (let i = 0; i < n; i++) { const x = (x0 * s) + step * (i + .5), r = s * .17, fy = y + s * (.85 + (i % 3) * .08), tilt = ((i * 53) % 9 - 4) * .2;
      c.strokeStyle = L.plateDeep; c.lineWidth = Math.max(1, s * .015); c.beginPath(); c.ellipse(x, y, r, r * 1.25, 0, 0, TAU); c.stroke();
      c.fillStyle = L.glaze; c.beginPath(); c.ellipse(x - r * .25, fy, r * .55, r * .3, tilt, 0, Math.PI); c.fill(); c.beginPath(); c.ellipse(x + r * .35, fy + r * .1, r * .4, r * .22, -tilt, Math.PI, TAU); c.fill(); }
    return; }
  for (let i = 0; i < n; i++) { const x = (x0 * s) + step * (i + .5), r = s * .17, tilt = ((i * 37) % 7 - 3) * .03;
    c.fillStyle = L.glaze; c.beginPath(); c.ellipse(x, y, r, r * 1.25, tilt, 0, TAU); c.fill(); c.strokeStyle = L.plateDeep; c.lineWidth = Math.max(1, s * .02); c.stroke();
    c.fillStyle = L.blackLit; c.beginPath(); c.ellipse(x - r * .38, y - r * .2, r * .14, r * .08, 0, 0, TAU); c.ellipse(x + r * .38, y - r * .2, r * .14, r * .08, 0, 0, TAU); c.fill();
    c.strokeStyle = L.blackLit; c.beginPath(); c.moveTo(x - r * .3, y + r * .45 + (i % 3) * r * .05); c.quadraticCurveTo(x, y + r * (.38 + (i % 2) * .16), x + r * .3, y + r * .45); c.stroke(); }
}
// Amos's mask: smooth and blank, warm (a faint red-gold glow) until found.
function blankMask(c, o, x, y, s, t) {
  const my = y - s * .62, r = s * .2;
  if (o.state === "warm") { const g = .35 + .15 * Math.sin(t * 2); c.fillStyle = `rgba(255,179,71,${g.toFixed(3)})`; c.beginPath(); c.arc(x, my, r * 1.9, 0, TAU); c.fill(); }
  c.fillStyle = L.glaze; c.beginPath(); c.ellipse(x, my, r, r * 1.25, 0, 0, TAU); c.fill(); c.strokeStyle = L.plateShade; c.lineWidth = Math.max(1, s * .02); c.stroke();
}
// The Saggar child: a small figure crouched under a stall's awning; gone once the face is found.
function child(c, o, x, y, s, t) {
  c.fillStyle = L.plateDeep; c.fillRect(x - s * .42, y - s * .62, s * .84, s * .08); // the awning's edge
  if (o.state === "gone") return; const bob = Math.sin(t * 3) * s * .01;
  shadow(c, x, y, s * .16, s * .05); c.fillStyle = C.wool; c.beginPath(); c.ellipse(x, y - s * .16 + bob, s * .14, s * .16, 0, 0, TAU); c.fill();
  c.fillStyle = C.skin; c.beginPath(); c.arc(x, y - s * .36 + bob, s * .09, 0, TAU); c.fill(); c.fillStyle = L.plate; c.fillRect(x - s * .06, y - s * .38 + bob, s * .05, s * .03); // a smear of glaze
}
// A scale-pan on the hall floor: a wide white disc with a red rim.
function pan(c, o, s) {
  const x = (o.x + .5) * s, y = (o.y + .5) * s, r = (o.radius || 2) * s;
  c.fillStyle = L.plateShade; c.beginPath(); c.ellipse(x, y, r, r * .92, 0, 0, TAU); c.fill(); c.strokeStyle = L.sinew; c.lineWidth = Math.max(1, s * .08); c.stroke();
  c.strokeStyle = L.plateDeep; c.lineWidth = Math.max(1, s * .03); c.beginPath(); c.ellipse(x, y, r * .7, r * .64, 0, 0, TAU); c.stroke();
}
// A porcelain weight: a squat bell shape with a ring on top.
function weight(c, x, y, s) {
  shadow(c, x, y, s * .26, s * .07); c.fillStyle = L.plate; c.beginPath(); c.moveTo(x - s * .26, y - s * .02); c.quadraticCurveTo(x - s * .22, y - s * .44, x, y - s * .46); c.quadraticCurveTo(x + s * .22, y - s * .44, x + s * .26, y - s * .02); c.closePath(); c.fill();
  c.strokeStyle = L.plateDeep; c.lineWidth = Math.max(1, s * .025); c.stroke(); c.strokeStyle = L.silverDark; c.beginPath(); c.arc(x, y - s * .52, s * .07, 0, TAU); c.stroke();
}
// The Mitre Seal on the open ledger (gone once taken: the ledger alone).
function seal(c, o, x, y, s) {
  shadow(c, x, y, s * .32, s * .08); c.fillStyle = L.glaze; c.fillRect(x - s * .32, y - s * .3, s * .64, s * .26); c.strokeStyle = L.plateDeep; c.lineWidth = Math.max(1, s * .02); c.strokeRect(x - s * .32, y - s * .3, s * .64, s * .26);
  c.beginPath(); c.moveTo(x, y - s * .3); c.lineTo(x, y - s * .04); c.stroke();
  if (o.state === "taken") return; c.fillStyle = L.sinewLit; c.beginPath(); c.arc(x + s * .14, y - s * .17, s * .09, 0, TAU); c.fill();
  c.fillStyle = L.glaze; c.beginPath(); c.moveTo(x + s * .14, y - s * .25); c.lineTo(x + s * .18, y - s * .12); c.lineTo(x + s * .1, y - s * .12); c.closePath(); c.fill();
}
// The Kiln Door: a seamless white door with a seal-shaped hollow; open, heat-light in it.
function kilnDoorway(c, o, x, y, s, t) {
  shadow(c, x, y, s * .4, s * .1); c.fillStyle = L.plate; rr(c, x - s * .36, y - s * .84, s * .72, s * .8, s * .12); c.fill(); c.strokeStyle = L.plateDeep; c.lineWidth = Math.max(1, s * .03); c.stroke();
  if (o.state === "open" || o.inside) { c.fillStyle = `rgba(255,140,60,${(.55 + .15 * Math.sin(t * 3)).toFixed(3)})`; rr(c, x - s * .24, y - s * .7, s * .48, s * .64, s * .08); c.fill(); }
  else { c.fillStyle = L.plateShade; c.beginPath(); c.arc(x, y - s * .46, s * .1, 0, TAU); c.fill(); c.strokeStyle = L.sinew; c.lineWidth = Math.max(1, s * .02); c.stroke(); }
}
// The White Mitre's foot at the bridge's top: the base of a white wall, a red seam rising, a glow once reached.
function mitreFoot(c, o, x, y, s, t) {
  c.fillStyle = L.glaze; c.fillRect(x - s * .5, y - s * 1.1, s, s * 1.06); c.strokeStyle = L.sinew; c.lineWidth = Math.max(1, s * .04); c.beginPath(); c.moveTo(x, y - s * .04); c.bezierCurveTo(x - s * .1, y - s * .5, x + s * .12, y - s * .8, x, y - s * 1.1); c.stroke();
  if (o.state === "reached") { c.fillStyle = `rgba(255,59,78,${(.18 + .08 * Math.sin(t * 2)).toFixed(3)})`; c.beginPath(); c.arc(x, y - s * .5, s * .7, 0, TAU); c.fill(); }
}
// The Great Kiln's heat lanes on the ground: a dull band at rest, an orange glow while warning, white-hot while burning (by play-seconds).
export function drawSinterHeat(c, M, s, now, phaseOf) {
  const H = M?.heat; if (!H?.length) return; c.save();
  for (const L0 of H) { const ph = phaseOf(L0, now); c.fillStyle = ph === "burn" ? "rgba(255,226,170,.55)" : ph === "warn" ? "rgba(255,120,40,.32)" : "rgba(120,40,30,.18)";
    if (L0.axis === "y") c.fillRect(0, L0.at * s, 32 * s, s); else c.fillRect(L0.at * s, 0, s, 32 * s); }
  c.restore();
}
// The Likeness broken (calcine.ts likenessCrack): white shards round the Wayfarer's feet and a thin arc closing as it re-forms (`k`: 0
// just broken .. 1 whole). Nothing allocated.
export function drawLikenessCrack(c, p, s, k) {
  const x = (p.x + .5) * s, y = (p.y + .82) * s; c.save(); c.fillStyle = L.glaze; c.strokeStyle = L.plateDeep; c.lineWidth = Math.max(1, s * .015);
  for (let i = 0; i < 6; i++) { const a = i * 1.07 + .3, r = s * (.3 + (i % 3) * .07), px = x + Math.cos(a) * r, py = y + Math.sin(a) * r * .4; c.beginPath(); c.moveTo(px, py - s * .05); c.lineTo(px + s * .06, py + s * .02); c.lineTo(px - s * .04, py + s * .03); c.closePath(); c.fill(); c.stroke(); }
  c.strokeStyle = L.seam; c.lineWidth = Math.max(1, s * .03); c.beginPath(); c.ellipse(x, y, s * .46, s * .18, 0, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0, Math.min(1, k))); c.stroke(); c.restore();
}
// The Assayer: a tall clerk of white porcelain, a beam across its shoulders with a pan hung from each end, a ledger at its hip.
export function drawAssayer(c, q) {
  const { k, b, u, t, flip, e, state } = q, quiet = !!e?.reduceMotion, sway = quiet ? 0 : Math.sin(t * 1.1) * u * .03, lift = state === "windup" ? .18 : 0;
  c.save(); c.translate(k, b); c.scale(flip, 1); shadow(c, 0, 0, u * .6, u * .18);
  c.fillStyle = L.plateDeep; rr(c, -u * .26, -u * 1.6, u * .52, u * 1.6, u * .14); c.fill(); c.fillStyle = L.plate; rr(c, -u * .22, -u * 1.64, u * .44, u * 1.5, u * .14); c.fill(); // the long coat
  c.fillStyle = L.glaze; c.beginPath(); c.ellipse(0, -u * 1.86, u * .17, u * .2, 0, 0, TAU); c.fill(); c.fillStyle = L.blackLit; c.fillRect(-u * .1, -u * 1.9, u * .2, u * .03); // the head and its slit
  const by = -u * (1.62 + lift) + sway; c.strokeStyle = L.silverDark; c.lineWidth = Math.max(1, u * .06); c.beginPath(); c.moveTo(-u * .9, by + sway); c.lineTo(u * .9, by - sway); c.stroke(); // the beam
  for (const sx of [-1, 1]) { const px = sx * u * .86, py = by - sx * sway; c.strokeStyle = L.silver; c.lineWidth = Math.max(1, u * .02); c.beginPath(); c.moveTo(px, py); c.lineTo(px - u * .14, py + u * .42); c.moveTo(px, py); c.lineTo(px + u * .14, py + u * .42); c.stroke();
    c.fillStyle = L.plateShade; c.beginPath(); c.ellipse(px, py + u * .44, u * .2, u * .06, 0, 0, TAU); c.fill(); c.strokeStyle = L.sinew; c.lineWidth = Math.max(1, u * .02); c.stroke(); }
  c.fillStyle = L.glaze; c.fillRect(u * .16, -u * .9, u * .24, u * .3); c.strokeStyle = L.sinew; c.lineWidth = Math.max(1, u * .015); c.strokeRect(u * .16, -u * .9, u * .24, u * .3); // the ledger
  c.restore();
}
// A porcelain kestrel: a small white bird with a red seam down its back, standing; its head turned along its look.
export function drawSinterKestrel(c, q) {
  const { k, b, u, t, flip, e, state } = q, quiet = !!e?.reduceMotion, hop = state === "attack" && !quiet ? Math.abs(Math.sin(t * 10)) * u * .08 : 0;
  c.save(); c.translate(k, b - hop); c.scale(flip, 1); shadow(c, 0, hop, u * .3, u * .08);
  c.fillStyle = L.plate; c.beginPath(); c.ellipse(0, -u * .42, u * .28, u * .2, -.3, 0, TAU); c.fill(); // the body
  c.fillStyle = L.plateShade; c.beginPath(); c.moveTo(-u * .2, -u * .4); c.lineTo(-u * .52, -u * .3); c.lineTo(-u * .2, -u * .3); c.closePath(); c.fill(); // the tail
  c.fillStyle = L.glaze; c.beginPath(); c.arc(u * .2, -u * .66, u * .13, 0, TAU); c.fill(); // the head
  c.fillStyle = L.silverDark; c.beginPath(); c.moveTo(u * .32, -u * .66); c.lineTo(u * .42, -u * .62); c.lineTo(u * .32, -u * .6); c.closePath(); c.fill(); // the beak
  c.fillStyle = L.black; c.beginPath(); c.arc(u * .24, -u * .69, u * .025, 0, TAU); c.fill();
  c.strokeStyle = L.sinew; c.lineWidth = Math.max(1, u * .03); c.beginPath(); c.moveTo(u * .12, -u * .58); c.quadraticCurveTo(-u * .05, -u * .5, -u * .3, -u * .34); c.stroke(); // the seam
  c.strokeStyle = L.silverDark; c.lineWidth = Math.max(1, u * .025); c.beginPath(); c.moveTo(-u * .04, -u * .24); c.lineTo(-u * .06, 0); c.moveTo(u * .06, -u * .24); c.lineTo(u * .08, 0); c.stroke(); // the legs
  c.restore();
}
