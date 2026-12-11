// The Crown's creatures in Standard View (crown-breaker.ts, crown-hookwing.ts, crown-spawner.ts; monster-render.ts BODY.breaker,
// BODY.hookwing, BODY.distributor, BODY.wallGate). The Close View shows each as a card of this drawing, as it does the Calcine's
// bosses. Drawn from paths only: no gradients, nothing allocated; each body is painted into the shared per-actor sprite cache
// (monster-render.ts drawPackSprite), so a crowd of them costs a blit a frame. The art reads only the pose contract (never timing):
// e.breakerPose/Arm/Shift/Fist/Shield/Hand/Rage, e.hookPose/Air/Holding, crownSpawnProgress. `quiet` (reduced motion) stills sway.
// Palette: the homeworld's (HOMEWORLD_LOOK): white porcelain, silver, red sinew and seams, black, a little blue.
import { HOMEWORLD_LOOK as L } from "./machine-homeworld.js?v=r1245-2214f8d1146e";
import { BREAKER } from "./crown-breaker.js?v=r1245-2214f8d1146e";
import { crownSpawnProgress } from "./crown-spawner.js?v=r1245-2214f8d1146e";

const TAU = Math.PI * 2;
function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r); c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h); c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r); c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y); c.closePath(); }
const shadow = (c, x, y, rx, ry) => { c.fillStyle = L.shadow; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU); c.fill(); };
const windupShare = (e) => { const s = e?.pack; if (!s?.attack || s.phase !== "windup") return 0; return Math.max(0, Math.min(1, 1 - Math.max(0, s.t) / (s.windupTotal || 1))); };

// ---------------------------------------------------------------- the Breaker
// A lineman's bulk in porcelain: thick black-jointed legs, a wedge torso under two huge white shoulder plates seamed in red, a small
// black head sunk between them with one vertical red slit (it flares in every windup and burns solid when enraged) over a grille of red
// slots. The right hand: an oversized cleaver. The left arm: whichever form it holds (cannon, fist, hammer, shield), a scatter of
// plates through a reconfigure, a second cleaver enraged.
function cleaver(c, u, x, y, a, big = 1) {
  c.save(); c.translate(x, y); c.rotate(a);
  c.fillStyle = L.black; rr(c, -u * .05, -u * .05, u * .34, u * .1, u * .04); c.fill(); // the grip
  c.fillStyle = L.silverDark; c.beginPath(); c.moveTo(u * .26, -u * .2 * big); c.lineTo(u * 1.02 * big, -u * .26 * big); c.lineTo(u * 1.08 * big, u * .12 * big); c.lineTo(u * .26, u * .16 * big); c.closePath(); c.fill();
  c.fillStyle = L.silver; c.beginPath(); c.moveTo(u * .3, -u * .16 * big); c.lineTo(u * .98 * big, -u * .22 * big); c.lineTo(u * 1.02 * big, u * .02 * big); c.lineTo(u * .3, u * .04 * big); c.closePath(); c.fill();
  c.strokeStyle = L.silverLit; c.lineWidth = Math.max(1, u * .03); c.beginPath(); c.moveTo(u * .3, u * .14 * big); c.lineTo(u * 1.06 * big, u * .1 * big); c.stroke(); // the edge
  c.fillStyle = L.sinewLit; c.beginPath(); c.arc(u * .42, -u * .06, u * .045, 0, TAU); c.fill();
  c.restore();
}
const CHOP_ANGLE = { chopWind: -2.3, chop: .55, sweepWind: 2.4, sweep: -.35, chargeWind: .9, charge: .1, furyWind: -2.1 };
export function drawBreaker(c, q) {
  const { k, b, u, t, flip, e, state } = q, quiet = !!e?.reduceMotion, pose = e?.breakerPose || null, rage = !!e?.breakerRage;
  const arm = rage ? "cleaver" : BREAKER.arms.includes(e?.breakerArm) ? e.breakerArm : "cannon", wind = windupShare(e);
  const breath = quiet ? 0 : Math.sin(t * 2.1) * u * .02, crouch = pose === "chargeWind" ? u * .1 : pose === "charge" ? u * .06 : 0, by = breath + crouch;
  c.save(); c.translate(k, b); c.scale(flip, 1);
  shadow(c, 0, 0, u * .78, u * .22);
  // the legs: thick, black-jointed, a stride in the charge
  const stride = pose === "charge" ? u * .16 : quiet ? 0 : Math.sin(t * 3) * u * .02;
  for (const [x, d] of [[-u * .26, -stride], [u * .26, stride]]) { c.fillStyle = L.blackLit; rr(c, x - u * .15 + d, -u * .78, u * .3, u * .78, u * .1); c.fill(); c.fillStyle = L.plateDeep; rr(c, x - u * .17 + d, -u * .7, u * .34, u * .3, u * .1); c.fill(); c.fillStyle = L.black; rr(c, x - u * .2 + d, -u * .12, u * .4, u * .12, u * .05); c.fill(); }
  // the torso: a wedge, broad at the shoulders
  c.fillStyle = L.plateDeep; c.beginPath(); c.moveTo(-u * .42, -u * .72 + by); c.lineTo(u * .42, -u * .72 + by); c.lineTo(u * .66, -u * 1.62 + by); c.lineTo(-u * .66, -u * 1.62 + by); c.closePath(); c.fill();
  c.fillStyle = L.plate; c.beginPath(); c.moveTo(-u * .36, -u * .78 + by); c.lineTo(u * .36, -u * .78 + by); c.lineTo(u * .56, -u * 1.56 + by); c.lineTo(-u * .56, -u * 1.56 + by); c.closePath(); c.fill();
  c.strokeStyle = rage ? L.seam : L.sinew; c.lineWidth = Math.max(1, u * .04); c.beginPath(); c.moveTo(0, -u * .8 + by); c.lineTo(0, -u * 1.5 + by); c.moveTo(-u * .3, -u * 1.15 + by); c.lineTo(u * .3, -u * 1.15 + by); c.stroke(); // the seams
  c.fillStyle = L.black; rr(c, -u * .4, -u * .84 + by, u * .8, u * .1, u * .04); c.fill(); // the belt
  // the left arm (behind the body: drawn first)
  const lx = -u * .5, ly = -u * 1.42 + by;
  drawBreakerArm(c, u, lx, ly, arm, pose, wind, e, t, quiet);
  // the shoulder plates: huge, white, red-seamed
  for (const x of [-u * .56, u * .56]) { c.fillStyle = L.plateDeep; c.beginPath(); c.ellipse(x, -u * 1.56 + by, u * .38, u * .26, 0, 0, TAU); c.fill(); c.fillStyle = L.plate; c.beginPath(); c.ellipse(x, -u * 1.6 + by, u * .34, u * .22, 0, 0, TAU); c.fill(); c.fillStyle = L.glaze; c.beginPath(); c.ellipse(x - u * .06, -u * 1.68 + by, u * .18, u * .07, 0, 0, TAU); c.fill(); c.strokeStyle = L.sinew; c.lineWidth = Math.max(1, u * .03); c.beginPath(); c.ellipse(x, -u * 1.6 + by, u * .26, u * .15, 0, .3, 2.8); c.stroke(); }
  // the head: small, sunk between the shoulders; the slit (the tell) and the grille
  c.fillStyle = L.black; rr(c, -u * .17, -u * 1.9 + by, u * .34, u * .36, u * .1); c.fill();
  const flare = rage ? 1 : state === "windup" ? .55 + .45 * wind : state === "attack" ? .7 : .25, sw = u * (.035 + .05 * flare);
  c.fillStyle = L.seam; rr(c, u * .02 - sw / 2, -u * 1.86 + by, sw, u * .2, sw / 2); c.fill();
  if (flare > .5) { c.fillStyle = L.seamHot; rr(c, u * .02 - sw / 5, -u * 1.83 + by, sw * .4, u * .14, sw / 5); c.fill(); }
  c.fillStyle = L.sinewLit; for (let i = 0; i < 3; i++) c.fillRect(-u * .11 + i * u * .09, -u * 1.63 + by, u * .05, u * .04); // the grille
  // the right arm and its cleaver (in front)
  const rx = u * .6, ry = -u * 1.46 + by, furyR = pose === "fury" && e?.breakerHand !== "L";
  const ca = pose === "fury" ? (furyR ? .6 : -2.1) : CHOP_ANGLE[pose] ?? (.95 + (quiet ? 0 : Math.sin(t * 1.6) * .05));
  const hx = rx + Math.cos(ca) * u * .5, hy = ry + Math.sin(ca) * u * .5;
  c.strokeStyle = L.plateShade; c.lineWidth = u * .2; c.lineCap = "round"; c.beginPath(); c.moveTo(rx, ry); c.lineTo(hx, hy); c.stroke(); c.lineCap = "butt";
  c.fillStyle = L.blackLit; c.beginPath(); c.arc(hx, hy, u * .1, 0, TAU); c.fill();
  cleaver(c, u, hx, hy, ca, 1);
  if (rage) { c.strokeStyle = L.seam + "88"; c.lineWidth = Math.max(1, u * .03); c.beginPath(); c.moveTo(-u * .5, -u * 1.0 + by); c.lineTo(-u * .2, -u * 1.4 + by); c.moveTo(u * .5, -u * 1.0 + by); c.lineTo(u * .2, -u * 1.4 + by); c.stroke(); }
  c.restore();
}
function drawBreakerArm(c, u, x, y, arm, pose, wind, e, t, quiet) {
  const shift = Math.max(0, Math.min(1, Number(e?.breakerShift) || 0));
  if (pose === "shift" || shift > 0) { // the plates clatter apart, then close
    const open = Math.sin(shift * Math.PI);
    c.fillStyle = L.blackLit; rr(c, x - u * .1, y, u * .2, u * .6, u * .08); c.fill();
    for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + shift * 2, r = u * (.12 + .32 * open); c.fillStyle = i % 2 ? L.plate : L.silver; rr(c, x + Math.cos(a) * r - u * .09, y + u * .3 + Math.sin(a) * r - u * .06, u * .18, u * .12, u * .03); c.fill(); }
    return; }
  c.strokeStyle = L.plateShade; c.lineWidth = u * .2; c.lineCap = "round";
  if (arm === "cannon") { // a long barrel held across the chest, glowing root to muzzle through the windup
    const aim = pose === "cannonWind" || pose === "cannon" || e?.pack?.attack === "breakerCannon";
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + u * .3, y + u * .3); c.stroke(); c.lineCap = "butt";
    const bx = x + u * .2, bY = y + u * .22 - (aim ? u * .08 : 0), len = u * 1.25;
    c.fillStyle = L.silverDark; rr(c, bx, bY, len, u * .22, u * .08); c.fill(); c.fillStyle = L.silver; rr(c, bx, bY, len, u * .1, u * .05); c.fill();
    c.fillStyle = L.black; rr(c, bx + len - u * .1, bY - u * .03, u * .16, u * .28, u * .05); c.fill();
    const glowLen = e?.pack?.attack === "breakerCannon" ? (e.pack.phase === "windup" ? wind : 1) : 0;
    if (glowLen > 0) { c.fillStyle = L.seam; c.fillRect(bx + u * .05, bY + u * .13, (len - u * .15) * glowLen, u * .05); c.fillStyle = L.blue; c.beginPath(); c.arc(bx + len + u * .04, bY + u * .11, u * (.04 + .06 * glowLen), 0, TAU); c.fill(); }
    else { c.fillStyle = L.blue; c.fillRect(bx + u * .2, bY + u * .13, u * .1, u * .04); }
    return; }
  if (arm === "fist") { // cocked back in the windup (the fist swells), thrown out along the lane
    const out = Math.max(0, Math.min(1, Number(e?.breakerFist) || 0)), back = pose === "fistWind" ? wind : 0;
    const fx = x + u * (.25 + out * 1.15 - back * .3), fy = y + u * (.5 - out * .2), r = u * (.17 + .08 * back + .1 * out);
    c.beginPath(); c.moveTo(x, y); c.lineTo(fx, fy); c.stroke(); c.lineCap = "butt";
    if (out > 0) { c.strokeStyle = L.silverDark; c.lineWidth = u * .08; c.beginPath(); c.moveTo(x + u * .2, y + u * .45); c.lineTo(fx, fy); c.stroke(); }
    c.fillStyle = L.plate; c.beginPath(); c.arc(fx, fy, r, 0, TAU); c.fill(); c.fillStyle = L.black; c.beginPath(); c.arc(fx + r * .3, fy, r * .55, -1.2, 1.2); c.fill();
    c.strokeStyle = L.sinew; c.lineWidth = Math.max(1, u * .03); c.beginPath(); c.arc(fx, fy, r * .8, 2, 4.3); c.stroke();
    return; }
  if (arm === "hammer") { // the mallet: raised high in the windup, slammed down in the blow
    const a = pose === "hammerWind" ? -1.6 - .6 * wind : pose === "hammer" ? .7 : .25 + (quiet ? 0 : Math.sin(t * 1.4) * .05);
    const hx = x + Math.cos(a) * u * .45, hy = y + Math.sin(a) * u * .45; c.beginPath(); c.moveTo(x, y); c.lineTo(hx, hy); c.stroke(); c.lineCap = "butt";
    c.save(); c.translate(hx, hy); c.rotate(a);
    c.fillStyle = L.black; c.fillRect(0, -u * .04, u * .7, u * .08);
    c.fillStyle = L.silverDark; rr(c, u * .56, -u * .26, u * .34, u * .52, u * .06); c.fill(); c.fillStyle = L.plate; rr(c, u * .6, -u * .22, u * .26, u * .44, u * .05); c.fill();
    c.fillStyle = L.seam; c.fillRect(u * .7, -u * .2, u * .05, u * .4); c.restore();
    return; }
  if (arm === "shield") { // a tall white tower shield before the body; a blue shimmer while it deflects, fading out before it drops
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + u * .5, y + u * .3); c.stroke(); c.lineCap = "butt";
    const sx = x + u * .78, sy = y - u * .05, up = Number(e?.breakerShield) || 0, braced = pose === "brace";
    c.fillStyle = L.silverDark; rr(c, sx, sy, u * .3, u * 1.05, u * .1); c.fill(); c.fillStyle = L.plate; rr(c, sx + u * .04, sy + u * .04, u * .22, u * .97, u * .08); c.fill();
    c.strokeStyle = L.sinew; c.lineWidth = Math.max(1, u * .04); c.beginPath(); c.moveTo(sx + u * .15, sy + u * .1); c.lineTo(sx + u * .15, sy + u * .95); c.stroke();
    const shine = up > 0 ? Math.min(1, up / BREAKER.shield.fade) : braced ? wind * .6 : 0;
    if (shine > 0) { c.globalAlpha *= .3 + .6 * shine; c.strokeStyle = L.blueLit; c.lineWidth = Math.max(1.5, u * .07); rr(c, sx - u * .05, sy - u * .05, u * .4, u * 1.15, u * .14); c.stroke(); c.strokeStyle = L.blue; c.lineWidth = Math.max(1, u * .03); c.beginPath(); c.moveTo(sx + u * .05, sy + u * (.2 + ((quiet ? 0 : t * .8) % .7))); c.lineTo(sx + u * .25, sy + u * (.1 + ((quiet ? 0 : t * .8) % .7))); c.stroke(); c.globalAlpha /= .3 + .6 * shine; }
    return; }
  // enraged: the second cleaver, swung by turns in the fury
  const furyL = pose === "fury" && e?.breakerHand === "L";
  const a = pose === "furyWind" ? -1.9 : pose === "fury" ? (furyL ? .6 : -2.1) : 1.1 + (quiet ? 0 : Math.sin(t * 1.7 + 1) * .05);
  const hx = x + Math.cos(a) * u * .45, hy = y + Math.sin(a) * u * .45; c.beginPath(); c.moveTo(x, y); c.lineTo(hx, hy); c.stroke(); c.lineCap = "butt";
  cleaver(c, u, hx, hy, a, .9);
}

// ---------------------------------------------------------------- the Hookwing
// A porcelain flier: a narrow white body like a seed pod, two long angular silver wings edged in black, one red eye and a blue lamp,
// two long black limbs ending in hooks with red cable trailing. Drawn e.hookAir tiles above its shadow; the wings sweep back in the dive,
// the hooks close in the carry.
export function drawHookwing(c, q) {
  const { k, b, u, t, flip, e, state } = q, quiet = !!e?.reduceMotion, pose = e?.hookPose || null, air = Math.max(0, Number(e?.hookAir ?? 1)) * (q.s || u);
  const flap = quiet ? .3 : Math.sin(t * (pose === "carry" ? 9 : 6)), dive = pose === "dive" || pose === "rake", bank = pose === "bank" || pose === "rakeWind";
  c.save(); c.translate(k, b); c.scale(flip, 1);
  shadow(c, 0, 0, u * .5, u * .14);
  c.translate(0, -air - u * .2);
  if (bank) c.rotate(.35); else if (dive) c.rotate(.6);
  // the hooks first (below and behind the body)
  const closed = pose === "carry" || e?.hookHolding, reach = closed ? u * .32 : dive || bank ? u * .55 : u * .42;
  c.strokeStyle = L.sinew; c.lineWidth = Math.max(1, u * .025); c.beginPath(); c.moveTo(-u * .05, 0); c.quadraticCurveTo(-u * .5, u * .2, -u * .8, u * (.1 + (quiet ? 0 : Math.sin(t * 4) * .06))); c.stroke(); // the trailing cable
  for (const side of [-1, 1]) { const x0 = side * u * .08, x1 = side * u * (closed ? .06 : .18), y1 = reach;
    c.strokeStyle = L.black; c.lineWidth = Math.max(1, u * .05); c.beginPath(); c.moveTo(x0, u * .05); c.lineTo(x1, y1); c.stroke();
    c.strokeStyle = L.silverDark; c.lineWidth = Math.max(1, u * .045); c.beginPath(); c.arc(x1 + side * (closed ? -u * .02 : u * .05), y1 + u * .06, u * .07, closed ? -1.4 : -2.4, closed ? 1.8 : 1.2); c.stroke(); }
  // the wings
  const sweep = dive ? .55 : bank ? .25 : 0, wy = flap * u * .22;
  for (const side of [-1, 1]) { c.fillStyle = L.black; c.beginPath(); c.moveTo(side * u * .06, -u * .06); c.lineTo(side * u * (.95 - sweep * .5), -u * .18 - wy - side * sweep * u * .1); c.lineTo(side * u * (.7 - sweep * .4), u * .04 - wy * .4); c.closePath(); c.fill();
    c.fillStyle = side < 0 ? L.silverDark : L.silver; c.beginPath(); c.moveTo(side * u * .06, -u * .08); c.lineTo(side * u * (.88 - sweep * .5), -u * .2 - wy - side * sweep * u * .1); c.lineTo(side * u * (.6 - sweep * .4), -u * .02 - wy * .4); c.closePath(); c.fill(); }
  // the body: a white pod, a red seam, the eye and the lamp
  c.fillStyle = L.plateDeep; c.beginPath(); c.ellipse(0, -u * .02, u * .2, u * .14, 0, 0, TAU); c.fill();
  c.fillStyle = L.plate; c.beginPath(); c.ellipse(u * .02, -u * .05, u * .18, u * .11, 0, 0, TAU); c.fill();
  c.fillStyle = L.glaze; c.beginPath(); c.ellipse(u * .04, -u * .1, u * .1, u * .03, 0, 0, TAU); c.fill();
  c.strokeStyle = L.sinew; c.lineWidth = Math.max(1, u * .02); c.beginPath(); c.moveTo(-u * .16, -u * .02); c.lineTo(u * .18, -u * .03); c.stroke();
  c.fillStyle = state === "windup" ? L.seamHot : L.seam; c.beginPath(); c.arc(u * .15, -u * .06, u * (state === "windup" ? .05 : .035), 0, TAU); c.fill();
  c.fillStyle = L.blue; c.beginPath(); c.arc(-u * .1, -u * .1, u * .025, 0, TAU); c.fill();
  c.restore();
}

// ---------------------------------------------------------------- the distributor
// A red-and-white reactor jewel set in the floor: a ring of silver plate with a red seam when sunk; rising, a tall faceted jewel lifts out
// of it (white facets, red bands, a blue heart that brightens while it stands and makes).
export function drawDistributor(c, q) {
  const { k, b, u, t, flip, e } = q, quiet = !!e?.reduceMotion, ph = e?.crownSpawn?.phase || "rest", prog = crownSpawnProgress(e);
  const h = ph === "rest" ? 0 : ph === "rise" ? prog : ph === "active" ? 1 : 1 - prog, pulse = quiet ? .7 : .55 + .45 * Math.sin(t * (ph === "active" ? 5 : 2.4));
  c.save(); c.translate(k, b); c.scale(flip, 1);
  c.fillStyle = L.silverDark; c.beginPath(); c.ellipse(0, -u * .05, u * .62, u * .22, 0, 0, TAU); c.fill(); // the floor ring
  c.fillStyle = L.black; c.beginPath(); c.ellipse(0, -u * .06, u * .48, u * .16, 0, 0, TAU); c.fill();
  c.strokeStyle = L.seam; c.lineWidth = Math.max(1, u * .03); c.globalAlpha *= .5 + .5 * pulse; c.beginPath(); c.ellipse(0, -u * .06, u * .55, u * .19, 0, 0, TAU); c.stroke(); c.globalAlpha /= .5 + .5 * pulse;
  if (h > .02) {
    const H = u * 1.5 * h, top = -u * .08 - H, w = u * .42;
    c.fillStyle = L.plateDeep; c.beginPath(); c.moveTo(-w, -u * .08 - H * .3); c.lineTo(0, top); c.lineTo(w, -u * .08 - H * .3); c.lineTo(w * .7, -u * .08); c.lineTo(-w * .7, -u * .08); c.closePath(); c.fill();
    c.fillStyle = L.plate; c.beginPath(); c.moveTo(-w * .2, -u * .08 - H * .3); c.lineTo(0, top); c.lineTo(w, -u * .08 - H * .3); c.lineTo(w * .7, -u * .08); c.lineTo(-w * .1, -u * .08); c.closePath(); c.fill();
    c.fillStyle = L.sinewLit; c.fillRect(-w * .85, -u * .08 - H * .34, w * 1.7, Math.max(1, u * .07)); c.fillRect(-w * .62, -u * .08 - H * .12, w * 1.24, Math.max(1, u * .05)); // the red bands
    c.fillStyle = L.blue; c.globalAlpha *= .6 + .4 * pulse; c.beginPath(); c.arc(0, -u * .08 - H * .55, u * (.07 + .05 * pulse) * Math.max(.4, h), 0, TAU); c.fill(); c.globalAlpha /= .6 + .4 * pulse;
    c.fillStyle = L.blueLit; c.beginPath(); c.arc(0, -u * .08 - H * .55, u * .03, 0, TAU); c.fill();
  }
  c.restore();
}

// ---------------------------------------------------------------- the wall gate
// A gate in the wall: a silver arch with red lamps either side and two black-and-white doors that slide apart as it opens (a red glow
// inside while it spews), and close again.
export function drawWallGate(c, q) {
  const { k, b, u, t, e } = q, quiet = !!e?.reduceMotion, ph = e?.crownSpawn?.phase || "rest", prog = crownSpawnProgress(e);
  const open = ph === "rest" ? 0 : ph === "rise" ? prog : ph === "active" ? 1 : 1 - prog, pulse = quiet ? .7 : .55 + .45 * Math.sin(t * 4);
  c.save(); c.translate(k, b);
  c.fillStyle = L.plateDeep; rr(c, -u * .8, -u * 1.7, u * 1.6, u * 1.7, u * .2); c.fill(); // the frame
  c.fillStyle = L.plate; rr(c, -u * .74, -u * 1.66, u * 1.48, u * .2, u * .1); c.fill();
  c.fillStyle = L.black; rr(c, -u * .56, -u * 1.42, u * 1.12, u * 1.42, u * .12); c.fill(); // the dark inside
  if (open > 0) { c.fillStyle = L.sinew; c.globalAlpha *= .35 + .4 * open * pulse; rr(c, -u * .5, -u * 1.36, u * 1.0, u * 1.36, u * .1); c.fill(); c.globalAlpha /= .35 + .4 * open * pulse; }
  const dw = u * .56 * (1 - open * .85); // the doors, sliding apart
  for (const side of [-1, 1]) { const x = side < 0 ? -u * .56 : u * .56 - dw; c.fillStyle = L.silver; c.fillRect(x, -u * 1.42, dw, u * 1.42); c.fillStyle = L.plate; c.fillRect(x + dw * .1, -u * 1.36, dw * .8, u * .5); c.fillStyle = L.sinewLit; c.fillRect(side < 0 ? x + dw - u * .04 : x, -u * 1.42, u * .04, u * 1.42); }
  for (const side of [-1, 1]) { c.fillStyle = ph === "rest" ? L.sinew : L.seam; c.globalAlpha *= ph === "rest" ? 1 : .5 + .5 * pulse; c.beginPath(); c.arc(side * u * .68, -u * 1.2, u * .06, 0, TAU); c.fill(); c.globalAlpha /= ph === "rest" ? 1 : .5 + .5 * pulse; }
  c.fillStyle = L.blue; c.beginPath(); c.arc(0, -u * 1.56, u * .04, 0, TAU); c.fill();
  c.restore();
}
