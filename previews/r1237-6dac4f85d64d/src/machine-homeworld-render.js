// The Machine Homeworld in Standard View (landscape version 35; machine-homeworld.ts holds the tables, landscape.ts applyHomeworld
// lays the ground). Porcelain white is the foundation, crimson the connective tissue, silver and black the accents, a little blue in the
// sensors. Smooth lines: every form is drawn from ellipses and curves, never a hard box.
//
// The floor's kinds are top textures (HOMEWORLD_PAINT, cached by landscape-render.ts per kind, variant and size). A form (dome, bishop
// dome, spire, stepped hall, great dome, great bishop) is drawn whole at its anchor tile (the form's last tile in row order, so after
// every tile it stands over or behind) into the static ground cache; a plant at its own tile; the capital's skyline at the Seam Wall's
// anchors. Nothing is drawn per frame, nothing kept but the cached textures. Heights come from STANDARD (a share of the Close View's).
import { HOMEWORLD_LOOK as L, MACHINE_HOMEWORLD } from "./machine-homeworld.js?v=r1237-6dac4f85d64d";

const TAU = Math.PI * 2;
// Standard View's scale for the forms' heights (tiles of screen per tile of height), the windows, and the skyline by side (a south
// skyline would stand over the playfield: only low finials there).
export const STANDARD = {
  height: .62, oblique: .42, window: { w: .16, h: .5, glow: .55 },
  skyline: { north: 1, west: .62, east: .62, south: .14 },
  plant: { sinewStalk: 1.25, silverFrond: .9, sensorBloom: 1.05, saggarStack: 1.15, mouldRack: 1.2, secondsShelf: 1.1 }, // saggarStack: the Saggars (calcine.ts); mouldRack: the Pattern Store (calcine-store.ts)
};
function rand(seed) { let s = seed >>> 0 || 1; return () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) ^ Math.imul(s ^ (s >>> 13), 3266489917)) >>> 0) / 4294967296; }
function grad(c, x0, y0, x1, y1, stops) { const g = c.createLinearGradient(x0, y0, x1, y1); for (const [o, col] of stops) g.addColorStop(o, col); return g; }
function radial(c, x, y, r0, r1, stops) { if (!c.createRadialGradient) return stops[stops.length - 1][1]; const g = c.createRadialGradient(x, y, r0, x, y, r1); for (const [o, col] of stops) g.addColorStop(o, col); return g; }
const rrect = (c, x, y, w, h, r) => { c.beginPath(); c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r); c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h); c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r); c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y); c.closePath(); };

// ---------------------------------------------------------------- the floor (top textures, s x s)
function plate(c, s, r, a = L.glaze, b = L.plateShade) {
  c.fillStyle = grad(c, 0, 0, s, s, [[0, a], [1, b]]); c.fillRect(0, 0, s, s);
  c.strokeStyle = L.plateDeep + "88"; c.lineWidth = Math.max(1, s * .022); const k = r() < .5;
  rrect(c, s * .05, s * .05, s * .9, s * .9, s * .2); c.stroke(); // a rounded panel seam
  if (k) { c.beginPath(); c.moveTo(s * .05, s * .52); c.quadraticCurveTo(s * .5, s * (.42 + r() * .16), s * .95, s * .5); c.stroke(); }
  c.fillStyle = "#ffffff55"; c.beginPath(); c.ellipse(s * .32, s * .28, s * .2, s * .08, -.5, 0, TAU); c.fill(); // the glaze's sheen
}
function vein(c, s, r, wide = .07) {
  const y0 = s * (.2 + r() * .6), y1 = s * (.2 + r() * .6), m = s * (.2 + r() * .6), horiz = r() < .5;
  const path = () => { c.beginPath(); if (horiz) { c.moveTo(0, y0); c.bezierCurveTo(s * .35, m, s * .65, y1 + (m - y1) * .3, s, y1); } else { c.moveTo(y0, 0); c.bezierCurveTo(m, s * .35, y1 + (m - y1) * .3, s * .65, y1, s); } };
  c.lineCap = "round"; c.strokeStyle = L.sinewDark; c.lineWidth = s * wide * 1.6; path(); c.stroke();
  c.strokeStyle = L.sinew; c.lineWidth = s * wide; path(); c.stroke();
  c.strokeStyle = L.seam + "cc"; c.lineWidth = Math.max(1, s * wide * .3); path(); c.stroke();
}
export const HOMEWORLD_PAINT = {
  porcelainPlate: (c, s, r) => plate(c, s, r),
  porcelainCourt: (c, s, r) => { c.fillStyle = grad(c, 0, 0, s, s, [[0, "#fdfbf8"], [1, L.plate]]); c.fillRect(0, 0, s, s); c.strokeStyle = L.plateShade; c.lineWidth = Math.max(1, s * .02);
    c.beginPath(); c.ellipse(s / 2, s / 2, s * .42, s * .42, 0, 0, TAU); c.stroke(); if (r() < .3) { c.fillStyle = L.sinewLit + "aa"; c.beginPath(); c.arc(s / 2, s / 2, s * .04, 0, TAU); c.fill(); } },
  porcelainTerrace: (c, s, r) => { plate(c, s, r, L.plate, L.plateShade); c.fillStyle = L.sinew + "cc"; c.fillRect(0, s * .9, s, s * .05); c.fillStyle = "#ffffff66"; c.fillRect(0, 0, s, s * .05); },
  silverPlate: (c, s, r) => { c.fillStyle = grad(c, 0, 0, s, s, [[0, L.silverLit], [.5, L.silver], [1, L.silverDark]]); c.fillRect(0, 0, s, s);
    c.strokeStyle = "#ffffff44"; c.lineWidth = 1; for (let y = s * .1; y < s; y += Math.max(2, s * .09)) { c.beginPath(); c.moveTo(0, y); c.lineTo(s, y + (r() - .5) * 2); c.stroke(); }
    c.strokeStyle = L.silverDark; c.lineWidth = Math.max(1, s * .025); rrect(c, s * .06, s * .06, s * .88, s * .88, s * .14); c.stroke();
    c.fillStyle = L.silverDark; for (const [x, y] of [[.16, .16], [.84, .16], [.16, .84], [.84, .84]]) { c.beginPath(); c.arc(s * x, s * y, s * .03, 0, TAU); c.fill(); } },
  sinewVein: (c, s, r) => { plate(c, s, r); vein(c, s, r); },
  sensorMoss: (c, s, r) => { plate(c, s, r, L.plate, L.plateShade); for (let k = 0; k < 9; k++) { const x = s * (.1 + r() * .8), y = s * (.1 + r() * .8), q = s * (.03 + r() * .04);
    c.fillStyle = L.black; c.beginPath(); c.arc(x, y, q, 0, TAU); c.fill(); if (r() < .45) { c.fillStyle = L.blue; c.beginPath(); c.arc(x, y, q * .45, 0, TAU); c.fill(); } } },
  // a form's footprint: the plinth it stands on (the form itself is drawn at its anchor)
  porcelainDome: (c, s, r) => plate(c, s, r, L.plate, L.plateDeep),
  bishopDome: (c, s, r) => plate(c, s, r, L.plate, L.plateDeep),
  porcelainSpire: (c, s, r) => plate(c, s, r, L.plate, L.plateDeep),
  steppedHall: (c, s, r) => plate(c, s, r, L.plate, L.plateDeep),
  // a plant's tile: its floor (the plant is drawn over it)
  sinewStalk: (c, s, r) => { plate(c, s, r); vein(c, s, r, .05); },
  silverFrond: (c, s, r) => HOMEWORLD_PAINT.silverPlate(c, s, r),
  sensorBloom: (c, s, r) => HOMEWORLD_PAINT.sensorMoss(c, s, r),
  // a recast ruin or section border: a smooth porcelain block, bevelled, a crimson seam knotted across it
  porcelainBlock: (c, s, r) => { c.fillStyle = L.plateDeep; c.fillRect(0, 0, s, s); // its shadowed foot, then its face (lower band) and its glazed top
    c.fillStyle = grad(c, 0, s * .66, 0, s, [[0, L.plateShade], [1, L.plateDeep]]); rrect(c, s * .04, s * .3, s * .92, s * .66, s * .22); c.fill();
    c.fillStyle = L.sinew; c.fillRect(s * .1, s * .8, s * .8, Math.max(1, s * .05));
    c.fillStyle = grad(c, 0, 0, s, s * .7, [[0, L.glaze], [1, L.plate]]); rrect(c, s * .04, s * .04, s * .92, s * .68, s * .24); c.fill();
    c.fillStyle = "#ffffff70"; c.beginPath(); c.ellipse(s * .34, s * .22, s * .24, s * .07, -.3, 0, TAU); c.fill();
    if (r() < .4) { c.fillStyle = L.seam + "cc"; c.beginPath(); c.arc(s * (.3 + r() * .4), s * .38, s * .035, 0, TAU); c.fill(); } },
  // the Seam Wall: smooth porcelain coping, a red seam along it; the portal: a sealed crimson iris
  sutureWall: (c, s, r) => { c.fillStyle = grad(c, 0, 0, s, s, [[0, L.glaze], [1, L.plate]]); c.fillRect(0, 0, s, s); c.fillStyle = L.sinew; c.fillRect(0, s * .46, s, s * .08); c.fillStyle = L.seam + "aa"; c.fillRect(0, s * .485, s, s * .02); },
  // the Saggars (calcine.ts): a yard of clinker, dark and lumpy, a little glaze in it; a stack's tile is clinker under the stack
  clinkerYard: (c, s, r) => { c.fillStyle = grad(c, 0, 0, s, s, [[0, "#7c726b"], [1, "#5e5651"]]); c.fillRect(0, 0, s, s);
    for (let k = 0; k < 7; k++) { const x = s * (.1 + r() * .8), y = s * (.1 + r() * .8), q = s * (.05 + r() * .07); c.fillStyle = r() < .5 ? "#4a433f" : "#8a8079"; c.beginPath(); c.ellipse(x, y, q, q * .7, r() * 3, 0, TAU); c.fill(); }
    if (r() < .35) { c.fillStyle = L.sinew + "99"; c.beginPath(); c.arc(s * (.2 + r() * .6), s * (.2 + r() * .6), s * .04, 0, TAU); c.fill(); } },
  saggarStack: (c, s, r) => HOMEWORLD_PAINT.clinkerYard(c, s, r),
  mouldRack: (c, s, r) => HOMEWORLD_PAINT.porcelainCourt(c, s, r), // the Pattern Store (calcine-store.ts): the court under a rack
  secondsShelf: (c, s, r) => HOMEWORLD_PAINT.porcelainCourt(c, s, r), // the vault of seconds (calcine-seconds.ts): the court under a shelf
  // the Signal Pylons (calcine-pylons.ts): a rung of lattice decking (grey iron in a grid over the drop, a red bolt at a corner); a
  // pylon's crown, plated in silver round its lens, a red seam ringing it
  silverRung: (c, s, r) => { c.fillStyle = L.blackLit; c.fillRect(0, 0, s, s); c.strokeStyle = L.silverDark; c.lineWidth = Math.max(1, s * .06);
    for (let k = 1; k < 4; k++) { c.beginPath(); c.moveTo(s * k / 4, 0); c.lineTo(s * k / 4, s); c.moveTo(0, s * k / 4); c.lineTo(s, s * k / 4); c.stroke(); }
    c.strokeStyle = L.silver; c.lineWidth = Math.max(1, s * .08); c.strokeRect(s * .04, s * .04, s * .92, s * .92); if (r() < .4) { c.fillStyle = L.sinewLit; c.beginPath(); c.arc(s * .12, s * .12, s * .04, 0, TAU); c.fill(); } },
  silverCrown: (c, s, r) => { HOMEWORLD_PAINT.silverPlate(c, s, r); c.fillStyle = L.sinew + "bb"; c.fillRect(0, s * .92, s, s * .05); },
  // the Slip Pits (calcine-slip.ts): raw quarry clay, pale and dull, scored by the spades; a mere of white slip, smooth as milk, a
  // slow ring on it and a skin of sheen (no seam, no panel: nothing made, nothing to stand on)
  slipClay: (c, s, r) => { c.fillStyle = grad(c, 0, 0, s, s, [[0, "#d3c9bb"], [1, "#b4a795"]]); c.fillRect(0, 0, s, s);
    c.strokeStyle = "#9c8f7e"; c.lineWidth = Math.max(1, s * .03); for (let k = 0; k < 3; k++) { const y = s * (.2 + r() * .6), x = s * r() * .3; c.beginPath(); c.moveTo(x, y); c.lineTo(x + s * (.3 + r() * .4), y + (r() - .5) * s * .08); c.stroke(); }
    if (r() < .3) { c.fillStyle = "#f4f2ec99"; c.beginPath(); c.ellipse(s * (.25 + r() * .5), s * (.25 + r() * .5), s * .08, s * .05, 0, 0, TAU); c.fill(); } },
  slipMere: (c, s, r) => { c.fillStyle = grad(c, 0, 0, s, s, [[0, "#fbfaf6"], [1, "#e6e2d9"]]); c.fillRect(0, 0, s, s);
    c.strokeStyle = "#d6d1c6"; c.lineWidth = Math.max(1, s * .025); c.beginPath(); c.ellipse(s * (.35 + r() * .3), s * (.35 + r() * .3), s * (.16 + r() * .12), s * (.08 + r() * .05), 0, 0, TAU); c.stroke();
    c.fillStyle = "#ffffff99"; c.beginPath(); c.ellipse(s * .3, s * .26, s * .22, s * .05, -.2, 0, TAU); c.fill(); },
  suturePortal: (c, s, r) => { c.fillStyle = L.sinewDark; c.fillRect(0, 0, s, s); c.fillStyle = radial(c, s / 2, s / 2, 0, s * .5, [[0, L.seam], [.4, L.sinewLit], [1, L.sinewDark]]); c.beginPath(); c.arc(s / 2, s / 2, s * .42, 0, TAU); c.fill();
    c.strokeStyle = L.plate; c.lineWidth = Math.max(1, s * .04); for (let k = 0; k < 6; k++) { const a = k * TAU / 6; c.beginPath(); c.moveTo(s / 2, s / 2); c.quadraticCurveTo(s / 2 + Math.cos(a + .6) * s * .25, s / 2 + Math.sin(a + .6) * s * .25, s / 2 + Math.cos(a) * s * .42, s / 2 + Math.sin(a) * s * .42); c.stroke(); } },
};
// The cliff faces (top colour, foot colour) of a raised homeworld tile (landscape-render.ts FACE).
export const HOMEWORLD_FACE = [L.plateShade, L.plateDeep];

// ---------------------------------------------------------------- a raised tile's face (a dais step, the Seam Wall)
export function homeworldFace(c, t, px, py, s, lift) {
  if (t.kind === "sutureWall" || t.kind === "suturePortal") { // smooth, with a red band near the foot and long lit slots now and then
    c.fillStyle = L.sinew; c.fillRect(px, py + s + lift * .78, s + 1, Math.max(1, lift * .07)); c.fillStyle = L.seam + "88"; c.fillRect(px, py + s + lift * .8, s + 1, Math.max(1, lift * .02));
    if ((t.detail || 0) % 3 === 0) slot(c, px + s * .42, py + s + lift * .16, s * .16, lift * .5);
    c.fillStyle = "#ffffff70"; c.fillRect(px, py + s, s + 1, Math.max(1, s * .04));
  } else { c.fillStyle = L.sinew + "dd"; c.fillRect(px, py + s + lift - Math.max(1, lift * .16), s + 1, Math.max(1, lift * .16)); c.fillStyle = "#ffffff80"; c.fillRect(px, py + s, s + 1, Math.max(1, s * .035)); }
}
// a long oblong window, softly lit
function slot(c, x, y, w, h) {
  c.fillStyle = L.windowGlow + "55"; rrect(c, x - w * .35, y - w * .35, w * 1.7, h + w * .7, w * .85); c.fill();
  c.fillStyle = grad(c, x, y, x, y + h, [[0, L.window], [1, L.windowGlow]]); rrect(c, x, y, w, h, w * .5); c.fill();
  c.strokeStyle = L.sinew + "cc"; c.lineWidth = Math.max(1, w * .18); rrect(c, x, y, w, h, w * .5); c.stroke();
}

// ---------------------------------------------------------------- the forms
// The screen height (pixels) a tile's drawing reaches above its own top, for the ground cache's headroom (renderer.ts).
export function homeworldReach(t, s, liftPerLevel) {
  if (t?.mhForm) return ((t.mhLv || 0) * liftPerLevel + (t.mhH || 0) * STANDARD.height + Math.max(0, (t.mhCy || 0) - t.y)) * s; // its body can stand a row or two behind the anchor
  if (t?.mhSky) return ((t.elev || 0) * liftPerLevel + t.mhSky.h * STANDARD.height * (STANDARD.skyline[t.mhSky.side] ?? 1)) * s;
  if (t?.mhPlant) return STANDARD.plant[t.kind] * s;
  return 0;
}
// Body helpers: lit from the upper left, porcelain.
const bodyFill = (c, x, w, top, bot) => grad(c, x - w, 0, x + w, 0, [[0, L.glaze], [.45, L.plate], [.8, L.plateShade], [1, L.plateDeep]]);
function drum(c, x, yb, w, h, ob, r, windows) {
  c.fillStyle = bodyFill(c, x, w); c.beginPath(); c.moveTo(x - w, yb - h); c.lineTo(x - w, yb); c.ellipse(x, yb, w, w * ob, 0, Math.PI, 0, true); c.lineTo(x + w, yb - h); c.ellipse(x, yb - h, w, w * ob, 0, 0, Math.PI, false); c.closePath(); c.fill();
  c.fillStyle = L.sinew; c.beginPath(); c.ellipse(x, yb - h, w * 1.02, w * ob * 1.02, 0, 0, Math.PI); c.ellipse(x, yb - h + Math.max(1.5, h * .08), w * 1.02, w * ob * 1.02, 0, Math.PI, 0, true); c.closePath(); c.fill(); // the red band at its rim
  if (windows > 0 && h > 6) { const W = STANDARD.window, ww = Math.max(1.5, w * W.w * 1.1), wh = h * W.h; for (let k = 0; k < windows; k++) { const f = (k + .5) / windows * 2 - 1, wx = x + f * w * .78 - ww / 2; slot(c, wx, yb - h * .82 + Math.abs(f) * w * ob * .4, ww * (1 - Math.abs(f) * .4), wh); } }
}
function onion(c, x, yb, w, h, pointed) { // a smooth dome: an onion with a soft point (Turkish / Russian), plain porcelain, red meridians
  c.fillStyle = bodyFill(c, x, w); c.beginPath(); c.moveTo(x - w, yb);
  c.bezierCurveTo(x - w * 1.12, yb - h * .5, x - w * (pointed ? .35 : .6), yb - h * .82, x, yb - h); c.bezierCurveTo(x + w * (pointed ? .35 : .6), yb - h * .82, x + w * 1.12, yb - h * .5, x + w, yb); c.closePath(); c.fill();
  c.strokeStyle = L.sinew + "cc"; c.lineWidth = Math.max(1, w * .05); for (const f of [-.5, 0, .5]) { c.beginPath(); c.moveTo(x + f * w, yb); c.quadraticCurveTo(x + f * w * 1.1, yb - h * .55, x, yb - h); c.stroke(); }
  c.fillStyle = "#ffffff66"; c.beginPath(); c.ellipse(x - w * .4, yb - h * .5, w * .16, h * .22, -.2, 0, TAU); c.fill();
}
function finial(c, x, y, h) { c.strokeStyle = L.silverDark; c.lineWidth = Math.max(1, h * .1); c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - h); c.stroke(); c.fillStyle = radial(c, x - h * .08, y - h * .7, 0, h * .3, [[0, L.silverLit], [1, L.silverDark]]); c.beginPath(); c.arc(x, y - h * .65, h * .22, 0, TAU); c.fill(); }
function mitre(c, x, yb, w, h, cleft, seed) { // the bishop's head: a tall smooth ovoid with a wedge cut from its crown, red tissue inside
  c.fillStyle = bodyFill(c, x, w); c.beginPath(); c.moveTo(x - w * .8, yb); c.bezierCurveTo(x - w * 1.25, yb - h * .45, x - w * .5, yb - h * .98, x, yb - h); c.bezierCurveTo(x + w * .5, yb - h * .98, x + w * 1.25, yb - h * .45, x + w * .8, yb); c.closePath(); c.fill();
  const side = seed % 2 ? 1 : -1, ax = x + side * w * .05, ay = yb - h * .96, bx = x + side * w * .95, by = yb - h * (.48 + cleft * .1), mx = x + side * w * .12, my = yb - h * .5; // the cleft: crown to flank, down to the middle
  c.fillStyle = L.sinewDark; c.beginPath(); c.moveTo(ax, ay); c.quadraticCurveTo(x + side * w * .7, yb - h * .9, bx, by); c.lineTo(mx, my); c.closePath(); c.fill();
  c.fillStyle = L.sinewLit; c.beginPath(); c.moveTo(ax, ay); c.lineTo(mx, my); c.lineTo(mx + side * w * .12, my - h * .04); c.lineTo(ax + side * w * .1, ay + h * .04); c.closePath(); c.fill();
  c.strokeStyle = L.seam + "aa"; c.lineWidth = Math.max(1, w * .04); c.beginPath(); c.moveTo(ax, ay); c.lineTo(mx, my); c.stroke();
  c.fillStyle = "#ffffff70"; c.beginPath(); c.ellipse(x - side * w * .38, yb - h * .55, w * .14, h * .2, 0, 0, TAU); c.fill();
  slot(c, x - side * w * .3 - w * .07, yb - h * .38, w * .14, h * .22);
  finial(c, x, yb - h, h * .14);
}
function needle(c, x, yb, w, h) { // a spire: a smooth tapering needle with a bulb, red seams spiralling, slots up its shaft
  c.fillStyle = bodyFill(c, x, w); c.beginPath(); c.moveTo(x - w, yb); c.quadraticCurveTo(x - w * .7, yb - h * .45, x - w * .2, yb - h * .72); c.lineTo(x, yb - h); c.lineTo(x + w * .2, yb - h * .72); c.quadraticCurveTo(x + w * .7, yb - h * .45, x + w, yb); c.closePath(); c.fill();
  c.fillStyle = bodyFill(c, x, w * .6); c.beginPath(); c.ellipse(x, yb - h * .62, w * .55, h * .08, 0, 0, TAU); c.fill(); c.fillStyle = L.sinew; c.fillRect(x - w * .5, yb - h * .62, w, Math.max(1, h * .012));
  c.strokeStyle = L.sinew + "bb"; c.lineWidth = Math.max(1, w * .07); c.beginPath(); for (let k = 0; k <= 12; k++) { const f = k / 12, yy = yb - f * h * .58, ww = w * (1 - f * .6), xx = x + Math.sin(f * 9) * ww * .8; k ? c.lineTo(xx, yy) : c.moveTo(xx, yy); } c.stroke();
  slot(c, x - w * .12, yb - h * .45, w * .24, h * .12);
}
// Draw a form whole (the anchor tile's), into the ground cache. `liftPerLevel` from landscape.ts.
export function drawHomeworldForm(c, t, s, liftPerLevel) {
  const S = STANDARD, x = t.mhCx * s, yb = t.mhCy * s + t.mhR * s * S.oblique * .6 - (t.mhLv || 0) * liftPerLevel * s, w = t.mhR * s, H = t.mhH * S.height * s, ob = S.oblique, r = rand(t.mhSeed * 31 + 7), F = MACHINE_HOMEWORLD.forms;
  c.fillStyle = L.shadow; c.beginPath(); c.ellipse(x + w * .15, yb + w * ob * .2, w * 1.1, w * ob * 1.05, 0, 0, TAU); c.fill(); // its shadow on the plinth
  const great = t.mhForm === "greatDome" || t.mhForm === "greatBishop";
  if (great) for (const side of [-1, 1]) needle(c, x + side * w * .92, yb + w * ob * .3, w * .16, H * .78); // two small spires flank a great form
  if (t.mhForm === "dome" || t.mhForm === "greatDome") { const dh = H * (great ? F.great.drum : F.dome.drum); drum(c, x, yb, w * .92, dh, ob, r, great ? 5 : 3); onion(c, x, yb - dh, w * .95, H - dh, r() < .6); finial(c, x, yb - H, H * .12); }
  else if (t.mhForm === "bishop" || t.mhForm === "greatBishop") { const dh = H * (great ? F.great.drum : F.bishop.drum); drum(c, x, yb, w * .78, dh, ob, r, great ? 4 : 2); mitre(c, x, yb - dh + w * ob * .2, w * .82, H - dh, great ? F.great.cleft : F.bishop.cleft, t.mhSeed | 0); }
  else if (t.mhForm === "spire") { drum(c, x, yb, w * .9, H * .12, ob, r, 0); needle(c, x, yb - H * .1, w * .62, H * .9); }
  else if (t.mhForm === "stepped") { const tiers = F.stepped.tiers, th = H * .62 / tiers; let y = yb;
    for (let k = 0; k < tiers; k++) { const ww = w * (1 - k * .22); drum(c, x, y, ww, th, ob, r, 3 - k); y -= th; }
    onion(c, x, y, w * (1 - tiers * .22) * .95, H * .38, false); finial(c, x, y - H * .38, H * .1); }
  return true;
}
// The capital's skyline behind the Seam Wall: one tall form at a wall anchor (scaled down by side; see STANDARD.skyline).
export function drawHomeworldSkyline(c, t, x, y, s, liftPerLevel) {
  const k = t.mhSky, f = STANDARD.skyline[k.side] ?? 1, H = k.h * STANDARD.height * f * s; if (H < 2) return;
  const w = k.r * s * (k.side === "south" ? .5 : 1), cx = (x + .5) * s, yb = (y + (k.side === "north" ? .35 : .6)) * s - (t.elev || 0) * liftPerLevel * s, r = rand(k.seed * 17 + 3);
  if (k.side === "south") { finial(c, cx, yb, H); return; }
  c.globalAlpha = .96;
  if (k.form === "spire") needle(c, cx, yb, w * .5, H);
  else if (k.form === "bishop") { drum(c, cx, yb, w * .7, H * .3, STANDARD.oblique, r, 2); mitre(c, cx, yb - H * .3, w * .75, H * .7, MACHINE_HOMEWORLD.forms.bishop.cleft, k.seed | 0); }
  else { drum(c, cx, yb, w * .85, H * .4, STANDARD.oblique, r, 2); onion(c, cx, yb - H * .4, w * .88, H * .6, true); finial(c, cx, yb - H, H * .1); }
  c.globalAlpha = 1;
}
// A plant over its tile (its floor drawn first by the caller).
export function drawHomeworldPlant(c, t, x, y, s) {
  const r = rand((t.detail || 0) * 13 + x * 7 + y * 3 + 1), bx = (x + .5) * s, by = (y + .82) * s, H = STANDARD.plant[t.kind] * s;
  c.fillStyle = L.shadow; c.beginPath(); c.ellipse(bx + s * .06, by, s * .34, s * .12, 0, 0, TAU); c.fill();
  c.lineCap = "round";
  if (t.kind === "sinewStalk") { // porcelain stalks, segmented, wound with red sinew, a glowing red bulb on each
    for (let k = 0; k < 3; k++) { const lean = (k - 1) * .28 + (r() - .5) * .2, h = H * (.6 + r() * .4), tx = bx + Math.sin(lean) * h + (k - 1) * s * .1, ty = by - Math.cos(lean) * h;
      c.strokeStyle = L.plateDeep; c.lineWidth = s * .13; c.beginPath(); c.moveTo(bx + (k - 1) * s * .1, by); c.quadraticCurveTo(bx + (k - 1) * s * .14, by - h * .5, tx, ty); c.stroke();
      c.strokeStyle = L.plate; c.lineWidth = s * .09; c.stroke();
      c.strokeStyle = L.sinew; c.lineWidth = Math.max(1, s * .03); c.beginPath(); for (let j = 0; j <= 8; j++) { const f = j / 8, px = bx + (k - 1) * s * .1 + (tx - bx - (k - 1) * s * .1) * f + Math.sin(f * 14) * s * .05, py = by + (ty - by) * f; j ? c.lineTo(px, py) : c.moveTo(px, py); } c.stroke();
      c.fillStyle = radial(c, tx - s * .02, ty - s * .02, 0, s * .1, [[0, L.seamHot], [.4, L.seam], [1, L.sinewDark]]); c.beginPath(); c.ellipse(tx, ty, s * .08, s * .1, 0, 0, TAU); c.fill(); } }
  else if (t.kind === "silverFrond") { // silver fronds fanning from a black node, white ribs
    c.fillStyle = L.black; c.beginPath(); c.ellipse(bx, by - s * .04, s * .12, s * .07, 0, 0, TAU); c.fill();
    for (let k = 0; k < 6; k++) { const a = -Math.PI / 2 + (k - 2.5) * .36 + (r() - .5) * .1, len = H * (.65 + r() * .35), ex = bx + Math.cos(a) * len, ey = by - s * .04 + Math.sin(a) * len * .9, cx = bx + Math.cos(a) * len * .4 - Math.sin(a) * s * .12, cy = by + Math.sin(a) * len * .5;
      c.fillStyle = grad(c, bx, by, ex, ey, [[0, L.silverDark], [.6, L.silver], [1, L.silverLit]]); c.beginPath(); c.moveTo(bx, by - s * .04); c.quadraticCurveTo(cx - s * .06, cy, ex, ey); c.quadraticCurveTo(cx + s * .06, cy, bx, by - s * .04); c.fill();
      c.strokeStyle = "#ffffffcc"; c.lineWidth = Math.max(1, s * .015); c.beginPath(); c.moveTo(bx, by - s * .04); c.quadraticCurveTo(cx, cy, ex, ey); c.stroke(); } }
  else if (t.kind === "saggarStack") { // stacked saggars: squat fireclay boxes, round, one on another, a little askew, chipped at the rims
    const n = 3 + (r() < .4 ? 1 : 0), hh = H / n;
    for (let k = 0; k < n; k++) { const w = s * (.34 - k * .015), off = (r() - .5) * s * .06, y0 = by - k * hh;
      c.fillStyle = grad(c, bx - w, 0, bx + w, 0, [[0, "#8a6040"], [.45, "#c99b6e"], [1, "#7a5434"]]); c.beginPath(); c.moveTo(bx - w + off, y0); c.lineTo(bx - w + off, y0 - hh * .86); c.ellipse(bx + off, y0 - hh * .86, w, w * .3, 0, Math.PI, TAU); c.lineTo(bx + w + off, y0); c.ellipse(bx + off, y0, w, w * .3, 0, 0, Math.PI); c.fill();
      c.strokeStyle = "#5a3a24"; c.lineWidth = Math.max(1, s * .02); c.beginPath(); c.ellipse(bx + off, y0 - hh * .86, w, w * .3, 0, 0, TAU); c.stroke();
      if (k === n - 1) { c.fillStyle = "#3a2618"; c.beginPath(); c.ellipse(bx + off, y0 - hh * .86, w * .78, w * .22, 0, 0, TAU); c.fill(); }
      if (r() < .3) { c.fillStyle = "#3a2618"; c.beginPath(); c.arc(bx + off + (r() - .5) * w, y0 - hh * .86, s * .04, 0, Math.PI); c.fill(); } } }
  else if (t.kind === "mouldRack") { // a rack of plaster moulds: two posts and a bar, three moulds on pegs, each a creature's shape turned inside out
    c.strokeStyle = L.silverDark; c.lineWidth = s * .06; c.beginPath(); c.moveTo(bx - s * .38, by); c.lineTo(bx - s * .38, by - H); c.moveTo(bx + s * .38, by); c.lineTo(bx + s * .38, by - H); c.moveTo(bx - s * .42, by - H * .92); c.lineTo(bx + s * .42, by - H * .92); c.stroke();
    for (let k = 0; k < 3; k++) { const mx = bx + (k - 1) * s * .25, my = by - H * (.5 + (k % 2) * .08), w = s * (.1 + r() * .03), h = H * (.28 + r() * .08);
      c.fillStyle = "#efe9df"; c.beginPath(); c.ellipse(mx, my, w, h, 0, 0, TAU); c.fill(); c.fillStyle = "#b9ad9c"; c.beginPath(); c.ellipse(mx, my + h * .05, w * .6, h * .7, 0, 0, TAU); c.fill();
      c.strokeStyle = L.plateDeep; c.lineWidth = Math.max(1, s * .015); c.beginPath(); c.moveTo(mx, my - h); c.lineTo(mx, by - H * .92); c.stroke(); } }
  else if (t.kind === "secondsShelf") { // a shelf of flawed ware: two uprights and three boards, cups, a hand and a face on them, each a little wrong
    c.strokeStyle = L.silverDark; c.lineWidth = s * .05; c.beginPath(); c.moveTo(bx - s * .38, by); c.lineTo(bx - s * .38, by - H); c.moveTo(bx + s * .38, by); c.lineTo(bx + s * .38, by - H); c.stroke();
    for (let k = 0; k < 3; k++) { const y0 = by - H * (.12 + k * .38); c.fillStyle = L.plateDeep; c.fillRect(bx - s * .4, y0, s * .8, s * .04);
      for (let j = 0; j < 3; j++) { const px = bx + (j - 1) * s * .24 + (r() - .5) * s * .04, w = s * (.06 + r() * .03), h = H * (.12 + r() * .08); c.fillStyle = r() < .3 ? "#efe9df" : "#e2dacb";
        c.beginPath(); c.ellipse(px, y0 - h * .5, w, h * .5, (r() - .5) * .3, 0, TAU); c.fill(); if (r() < .4) { c.strokeStyle = L.black; c.lineWidth = Math.max(1, s * .012); c.beginPath(); c.moveTo(px - w * .5, y0 - h * .8); c.lineTo(px + w * .2, y0 - h * .3); c.stroke(); } } } }
  else { // a sensor bloom: a black stem, a black cupped bloom, blue eyes glowing
    c.strokeStyle = L.blackLit; c.lineWidth = s * .07; c.beginPath(); c.moveTo(bx, by); c.quadraticCurveTo(bx + s * .1, by - H * .5, bx, by - H * .78); c.stroke();
    const hx = bx, hy = by - H * .8; c.fillStyle = grad(c, hx - s * .3, hy, hx + s * .3, hy, [[0, L.blackLit], [1, L.black]]);
    for (let k = 0; k < 5; k++) { const a = k * TAU / 5 + r() * .3; c.beginPath(); c.ellipse(hx + Math.cos(a) * s * .14, hy + Math.sin(a) * s * .08, s * .13, s * .07, a, 0, TAU); c.fill(); }
    c.fillStyle = radial(c, hx, hy, 0, s * .16, [[0, L.blueLit], [.45, L.blue], [1, L.blue + "00"]]); c.beginPath(); c.arc(hx, hy, s * .16, 0, TAU); c.fill();
    c.fillStyle = L.blueLit; c.beginPath(); c.arc(hx, hy, s * .045, 0, TAU); c.fill(); if (r() < .6) { c.fillStyle = L.blue; c.beginPath(); c.arc(hx + s * .1, hy - s * .12, s * .03, 0, TAU); c.fill(); } }
  c.lineCap = "butt";
}

// ---------------------------------------------------------------- Close View (close-view-outdoor.ts outdoorMesh)
// Each form, skyline tower and plant is a solid of revolution: a profile (radius, height, colour, material) turned round its axis in
// `seg` segments. Long oblong windows are runs of the drum's quads lit softly (material 9, the lit band); the bishop dome's cleft
// is a wedge of its crown's quads drawn sunk in and red. Heights are tiles of the Close View (a level `terrain.level` tall), times
// CLOSE.height. Bounded: the solid's triangles are counted before the buffer is made (homeworldSolidVerts).
export const CLOSE = { seg: 12, height: 1.5, skyline: 1.6, plantSeg: 6, plant: { sinewStalk: 1.7, silverFrond: 1.1, sensorBloom: 1.4, saggarStack: 1.5, mouldRack: 1.4, secondsShelf: 1.3 } };
const hex01 = (h) => { const n = parseInt(String(h).slice(1, 7), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
const C3 = { plate: hex01(L.plate), glaze: hex01(L.glaze), shade: hex01(L.plateShade), deep: hex01(L.plateDeep), sinew: hex01(L.sinew), sinewLit: hex01(L.sinewLit), sinewDark: hex01(L.sinewDark),
  seam: hex01(L.seam), silver: hex01(L.silver), silverLit: hex01(L.silverLit), black: hex01(L.black), blue: hex01(L.blue), blueLit: hex01(L.blueLit), window: hex01(L.windowGlow) };
const MAT = { porcelain: 2, silver: 8, lit: 9, sinew: 1, black: 0 };
const CLAY = { dark: hex01("#7a5434"), mid: hex01("#b8865a"), lit: hex01("#d9b087") }; // the Saggars' fireclay (calcine-render.ts CALCINE_LOOK)
const PF = 10; // floats a vertex (OUTDOOR_FLOATS)
function tri(V, n, a, b, c, col, mat, cx, cy, cz) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
  if (nx * ((a[0] + b[0] + c[0]) / 3 - cx) + ny * ((a[1] + b[1] + c[1]) / 3 - cy) + nz * ((a[2] + b[2] + c[2]) / 3 - cz) < 0) { nx = -nx; ny = -ny; nz = -nz; }
  for (const p of [a, b, c]) { const o = n * PF; V[o] = p[0]; V[o + 1] = p[1]; V[o + 2] = p[2]; V[o + 3] = nx; V[o + 4] = ny; V[o + 5] = nz; V[o + 6] = col[0]; V[o + 7] = col[1]; V[o + 8] = col[2]; V[o + 9] = mat; n++; }
  return n;
}
// A profile: [radius, z, colour, material, window?] from the foot up; the last point's radius 0 closes the top.
function profileOf(form, r, H, cleft) {
  const P = [], F = MACHINE_HOMEWORLD.forms, add = (rr, z, col = C3.plate, mat = MAT.porcelain, win = 0, cut = 0) => P.push([rr, z, col, mat, win, cut]);
  const drum = (z0, h, rr, windows) => { add(rr, z0, C3.shade); add(rr, z0 + h * .12, C3.plate, MAT.porcelain); add(rr, z0 + h * .18, C3.plate, MAT.porcelain, windows); add(rr, z0 + h * .82, C3.plate, MAT.porcelain); add(rr * 1.04, z0 + h * .86, C3.sinew, MAT.lit); add(rr * 1.04, z0 + h, C3.sinew, MAT.lit); return z0 + h; };
  const onion = (z0, h, rr, pointed) => { add(rr * .98, z0, C3.plate); add(rr * 1.08, z0 + h * .22, C3.glaze); add(rr * 1.02, z0 + h * .42, C3.glaze); add(rr * .78, z0 + h * .62, C3.plate); add(rr * (pointed ? .38 : .5), z0 + h * .8, C3.plate); add(rr * .12, z0 + h * .95, C3.silver, MAT.silver); return z0 + h; };
  const fin = (z0, h) => { add(r * .05, z0, C3.silver, MAT.silver); add(r * .16, z0 + h * .45, C3.silverLit, MAT.silver); add(r * .05, z0 + h * .7, C3.silver, MAT.silver); add(0, z0 + h, C3.silverLit, MAT.silver); };
  const great = form === "greatDome" || form === "greatBishop";
  if (form === "dome" || form === "greatDome") { const dh = H * (great ? F.great.drum : F.dome.drum), z = drum(0, dh, r * .92, 1); onion(z, H - dh, r * .95, true); fin(H, H * .12); }
  else if (form === "bishop" || form === "greatBishop") { const dh = H * (great ? F.great.drum : F.bishop.drum), z = drum(0, dh, r * .78, 1), mh = H - dh;
    add(r * .7, z, C3.plate); add(r * .9, z + mh * .18, C3.glaze); add(r * .88, z + mh * .4, C3.glaze, MAT.porcelain, 0, 1); add(r * .7, z + mh * .62, C3.plate, MAT.porcelain, 0, 1); add(r * .42, z + mh * .82, C3.plate, MAT.porcelain, 0, 1); add(r * .1, z + mh * .97, C3.plate); fin(H, H * .1); }
  else if (form === "spire") { add(r * .9, 0, C3.shade); add(r * .9, H * .1, C3.sinew, MAT.lit); add(r * .62, H * .12, C3.plate); add(r * .5, H * .4, C3.plate, MAT.porcelain, 1); add(r * .48, H * .55, C3.plate); add(r * .62, H * .6, C3.glaze); add(r * .4, H * .66, C3.sinew, MAT.lit); add(r * .2, H * .8, C3.plate); add(r * .05, H * .97, C3.silver, MAT.silver); add(0, H, C3.silverLit, MAT.silver); }
  else if (form === "stepped") { const n = F.stepped.tiers, th = H * .62 / n; let z = 0; for (let k = 0; k < n; k++) { const rr = r * (1 - k * .22); if (k) add(r * (1 - (k - 1) * .22), z, C3.plate); z = drum(z, th, rr, 1); }
    onion(z, H * .38, r * (1 - n * .22) * .95, false); fin(H, H * .1); }
  return P;
}
// Triangles a profile turns into (two a quad, a segment), for the buffer's size.
const latheTris = (P, seg) => (P.length - 1) * seg * 2;
function lathe(V, n, P, cx, cy, z0, seg, phase, cleftAt) {
  const pt = (k, j) => { const a = phase + j / seg * TAU, q = P[k]; let rr = q[0]; if (cleftAt && q[5] && cutHere(a, cleftAt)) rr *= .55; return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, z0 + q[1]]; };
  for (let k = 0; k < P.length - 1; k++) { const A = P[k], B = P[k + 1], zc = z0 + (A[1] + B[1]) / 2;
    for (let j = 0; j < seg; j++) { const a = pt(k, j), b = pt(k, j + 1), c = pt(k + 1, j + 1), d = pt(k + 1, j), am = phase + (j + .5) / seg * TAU;
      let col = A[2], mat = A[3];
      if (A[4] && (j % 2 === 0)) { col = C3.window; mat = MAT.lit; } // a long window, every other segment of a window band
      if (cleftAt && (A[5] || B[5]) && cutHere(am, cleftAt)) { col = k % 2 ? C3.sinewLit : C3.sinewDark; mat = MAT.lit; } // the cleft's red tissue
      n = tri(V, n, a, b, c, col, mat, cx, cy, zc); n = tri(V, n, a, c, d, col, mat, cx, cy, zc); } }
  return n;
}
const cutHere = (a, c) => { const d = Math.atan2(Math.sin(a - c.at), Math.cos(a - c.at)); return Math.abs(d) < c.half; };
// Every homeworld solid in a section: [kind, tile, profile, x, y, z0, seg, phase, cleft]. Pure (no buffer).
function solidsOf(map, relief, level) {
  const out = [], T = map?.tiles || [], w = Math.max(1, Number(map?.width) || 32);
  for (const t of T) { if (!t || t.landscape !== "homeworld") continue;
    if (t.mhForm) { const r = rand((t.mhSeed | 0) * 13 + 5), great = /^great/.test(t.mhForm), P = profileOf(t.mhForm, t.mhR, t.mhH * CLOSE.height, 0), z0 = (t.mhLv || 0) * level, ph = r() * TAU;
      const cleft = /ishop/.test(t.mhForm) ? { at: r() * TAU, half: (great ? MACHINE_HOMEWORLD.forms.great.cleft : MACHINE_HOMEWORLD.forms.bishop.cleft) / 2 } : null;
      out.push([t, P, t.mhCx, t.mhCy, z0, CLOSE.seg, ph, cleft]);
      if (great) for (const side of [-1, 1]) out.push([t, profileOf("spire", t.mhR * .18, t.mhH * CLOSE.height * .78, 0), t.mhCx + side * t.mhR * .95, t.mhCy + t.mhR * .3, z0, 8, 0, null]); }
    if (t.mhSky) { const k = t.mhSky, form = k.form === "spire" ? "spire" : k.form === "bishop" ? "bishop" : "dome", r = rand(k.seed * 7 + 1), side = k.side, out2 = 1.2 + k.r;
      const x = t.x + .5 + (side === "west" ? -out2 : side === "east" ? out2 : 0), y = t.y + .5 + (side === "north" ? -out2 : side === "south" ? out2 : 0); // beyond the wall, over the capital's edge
      out.push([t, profileOf(form, k.r, k.h * CLOSE.skyline, 0), x, y, (t.elev || 0) * level * .55, CLOSE.seg, r() * TAU, form === "bishop" ? { at: r() * TAU, half: MACHINE_HOMEWORLD.forms.bishop.cleft / 2 } : null]); }
    if (t.mhPlant) { const P = plantProfile(t.kind), z0 = relief ? Math.max(0, relief.top[t.y * w + t.x]) : 0; out.push([t, P, t.x + .5, t.y + .5, z0, CLOSE.plantSeg, (t.detail || 0) * .37, null]); } }
  return out;
}
function plantProfile(kind) { const H = CLOSE.plant[kind] || 1;
  if (kind === "sinewStalk") return [[.12, 0, C3.shade, MAT.porcelain], [.1, H * .3, C3.plate, MAT.porcelain], [.13, H * .34, C3.sinew, MAT.lit], [.09, H * .38, C3.plate, MAT.porcelain], [.08, H * .7, C3.plate, MAT.porcelain], [.11, H * .74, C3.sinew, MAT.lit], [.16, H * .86, C3.seam, MAT.lit], [.1, H * .97, C3.sinewLit, MAT.lit], [0, H, C3.sinewLit, MAT.lit]].map((q) => [...q, 0, 0]);
  if (kind === "saggarStack") { const P = [], n = 3, /* three rings a box: the stacks are many, the Close View's budget is one section's (homeworldSolidVerts) */ h = H / n; for (let k = 0; k < n; k++) { const z = k * h, r = .34 - k * .015; P.push([r * .96, z, CLAY.dark, MAT.porcelain], [r * 1.03, z + h * .86, CLAY.lit, MAT.porcelain], [r * .88, z + h * .98, CLAY.mid, MAT.porcelain]); } P.push([0, H, CLAY.dark, MAT.porcelain]); return P.map((q) => [...q, 0, 0]); } // the Saggars' stacks (calcine.ts)
  if (kind === "mouldRack") return [[.36, 0, C3.deep, MAT.porcelain], [.38, H * .08, C3.shade, MAT.porcelain], [.34, H * .9, C3.plate, MAT.porcelain], [0, H, C3.glaze, MAT.porcelain]].map((q) => [...q, 0, 0]); // a rack of moulds: a squat plaster block (the racks are many)
  if (kind === "secondsShelf") return [[.38, 0, C3.deep, MAT.porcelain], [.4, H * .06, C3.shade, MAT.porcelain], [.36, H * .92, C3.plate, MAT.porcelain], [0, H, C3.plate, MAT.porcelain]].map((q) => [...q, 0, 0]); // a shelf of seconds: a squat block (the shelves are many)
  if (kind === "silverFrond") return [[.08, 0, C3.black, MAT.black], [.05, H * .25, C3.silver, MAT.silver], [.34, H * .55, C3.silverLit, MAT.silver], [.42, H * .8, C3.silver, MAT.silver], [.2, H * .92, C3.silverLit, MAT.silver], [0, H, C3.silverLit, MAT.silver]].map((q) => [...q, 0, 0]);
  return [[.05, 0, C3.black, MAT.black], [.05, H * .6, C3.black, MAT.black], [.24, H * .72, C3.black, MAT.black], [.26, H * .82, C3.blue, MAT.lit], [.14, H * .9, C3.blueLit, MAT.lit], [0, H * .92, C3.blueLit, MAT.lit]].map((q) => [...q, 0, 0]);
}
// The vertices homeworldSolids will write for this map (the caller sizes its buffer with it).
export function homeworldSolidVerts(map, relief = null, level = 1.2) { let v = 0; for (const s of solidsOf(map, relief, level)) v += latheTris(s[1], s[5]) * 3; return v; }
// Write every homeworld solid into V from vertex n; returns the new n.
export function homeworldSolids(V, n, map, relief = null, level = 1.2) { for (const [, P, x, y, z0, seg, ph, cleft] of solidsOf(map, relief, level)) n = lathe(V, n, P, x, y, z0, seg, ph, cleft); return n; }
