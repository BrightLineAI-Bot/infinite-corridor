// The Boss Forge's mounts in the Standard View (beast-mounts-render.ts drawMount calls drawForgeMount under the rider, and
// drawForgeMountFront over her). Original designs, drawn in the views' flat-shaded way with no image cache (a few dozen canvas ops a
// frame, only while ridden):
//   Hodback       a small stocky mason-beast in side view: a squat hide body on four short thick legs, a flat steel trowel for a snout
//                 and a lamp-bead eye; on its back an armoured mortar turret (Tim, 2026-12-29: "like you're riding in a tank... only
//                 your head pokes above"): a squat hod-shaped hull of riveted plate, a short mortar barrel pointing forward and up, and a
//                 round hatch ring she sits down in, only her head and shoulders over it. Trowel Smack dips the trowel; Mortar Lob
//                 kicks the barrel back with a puff at its muzzle; Lay Course jolts the hull.
//   Little Keel   a small walking citadel: a round stone keep on four buttress legs, mortar courses across it, a little banner, a
//                 lodestone bead glowing in its gate (brighter on a Tug), roots curling from its feet on a Root Lash, and a booster cowl
//                 under its floor whose flame shows while it lifts. The rider sits down inside it (Tim: "the bottom half of your
//                 character is in the tower"): the far merlons behind her, the near ones and the wall's lip over her waist.
// The rider order (both views; FORGE_MOUNTS[beast].rider): drawForgeMount draws the body (and the far rim) and returns the screen y of the
// cut, above which alone the rider is drawn (renderer.ts clips her there); drawForgeMountFront, after her, draws the near rim over her
// waist. In the Close View the model's rim stands in front of the card, so only the cut is used there (MOUNT_DRAW.skipForged).
// Feet at (x + .5, y + .8) tiles, facing `face` (1 right, -1 left); the rider's feet at MOUNT_BEASTS[beast].seat tiles over the feet.
// Reduced motion and safe mode: no gait bob, no flicker. Pure drawing: nothing kept, nothing allocated but the canvas's own paths.
import { FORGE_MOUNTS, FORGE_POSE } from "./forge-mounts.js?v=r1518-1772243309d6";

const TAU = Math.PI * 2;
function ell(ctx, x, y, rx, ry, fill) { ctx.fillStyle = fill; ctx.beginPath(); ctx.ellipse(x, y, Math.max(.5, rx), Math.max(.5, ry), 0, 0, TAU); ctx.fill(); }
function poly(ctx, fill, pts, stroke = null, w = 1) { ctx.fillStyle = fill; ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]); ctx.closePath(); ctx.fill(); if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = w; ctx.stroke(); } }
const P = []; // one reused point list
function pts(...v) { P.length = 0; for (const n of v) P.push(n); return P; }
const moveT = (id) => (FORGE_POSE.move === id ? Math.max(0, Math.min(1, FORGE_POSE.t / .3)) : -1);
// The last frame's placement (drawForgeMount → drawForgeMountFront): one reused record.
const LAST = { beast: "", fx: 0, fy: 0, u: 0, f: 1, bob: 0, sq: 0, now: 0, reduce: false };
// What the rider order reads (tests/forge-mount-look.test.ts): the cut's height over the feet (tiles) and which parts go over her.
export const FORGE_RIDER_ORDER = Object.freeze({
  hodback: Object.freeze({ behind: Object.freeze(["legs", "body", "head", "hull", "barrel", "hatchBack"]), front: Object.freeze(["hatchFront"]) }),
  littleKeel: Object.freeze({ behind: Object.freeze(["legs", "drum", "gate", "banner", "merlonsBack"]), front: Object.freeze(["lip", "merlonsFront"]) }),
});
// The cut's height in tiles over the feet: the Standard View's `clip`, or the Close View card's `card`.
export const forgeStdBob = () => LAST.bob; // the last drawn mount's bob (px): the rider rides it
export const forgeStdSquash = () => LAST.sq; // and its landing squash (0..)
export const forgeRiderCut = (beast, card = false) => { const R = FORGE_MOUNTS[beast]?.rider; return R ? (card ? R.card : R.clip) : NaN; };

// Draws the forged mount `beast` with its feet at tile (x + .5, y + .8). `step`: the walk's phase (tiles walked). Returns the screen y
// above which the rider is drawn (the cut), or NaN.
export function drawForgeMount(ctx, beast, x, y, s, now, face = 1, step = 0, reduce = false, card = false) {
  let cut = NaN;
  ctx.save(); try {
    const fx = (x + .5) * s, fy = (y + .8) * s, u = s * (Number(FORGE_MOUNTS[beast]?.size) || 1); // u: px a tile of the mount (the Hodback drawn at its `size`)
    ell(ctx, fx, fy + u * .03, u * .62, u * .13, "rgba(4,4,6,.38)"); // the ground shadow
    const bob = stdBob(beast, s, step, reduce);
    // a landing's squash (Ramp Hop, Keel Drop): pressed flat and spread, then back, about the feet
    const land = Math.max(moveT("ramp"), moveT("drop")), sq = land >= 0 && !reduce ? Math.sin(land * Math.PI) * .1 : 0;
    LAST.sq = sq; if (sq) { ctx.translate(fx, fy); ctx.scale(1 + sq * .6, 1 - sq); ctx.translate(-fx, -fy); }
    LAST.beast = beast; LAST.fx = fx; LAST.fy = fy; LAST.u = u; LAST.f = face; LAST.bob = bob; LAST.now = now; LAST.reduce = reduce;
    if (beast === "hodback") drawHodback(ctx, fx, fy, u, now, face, step, reduce, bob);
    else if (beast === "littleKeel") drawKeel(ctx, fx, fy, u, now, face, step, reduce, bob);
    else LAST.beast = "";
    if (LAST.beast) cut = fy - (forgeRiderCut(beast, card) * s + bob) * (1 - sq);
  } finally { ctx.restore(); }
  return cut;
}
// The Standard View's gait bob (px): the Hodback's quick trot, the Keel's heavier stomp; the rider rides it too (drawMount).
const STD_BOB = Object.freeze({ hodback: .028, littleKeel: .022 });
export function stdBob(beast, s, step = 0, reduce = false) { return reduce ? 0 : Math.abs(Math.sin(step * Math.PI)) * s * (STD_BOB[beast] || 0) * (Number(FORGE_MOUNTS[beast]?.size) || 1); }
// The Close View card's rider (the mount is a model): her feet at `cardSeat` (seated: legs and hips under the cut), cut at `card`, both
// raised by `bob` tiles (the model's own bob, close-view.ts, so she rides it). Returns the cut's screen y over feet at tile (x + .5, y + .8).
export function forgeRiderCutY(beast, x, y, s, bob = 0) { return (y + .8) * s - (forgeRiderCut(beast, true) + bob) * s; }
export const forgeCardSeat = (beast) => Number(FORGE_MOUNTS[beast]?.rider?.cardSeat) || 0;
// The lowest row of the card's rider seen from a camera pitched `pitch` radians down (geometry, tests/forge-mount-look.test.ts): the
// card stands at the mount's middle, the rim's near side `wall` tiles in front of it hides what is under rim - wall · tan(pitch), and
// the cut hides what is under it. Tiles over the feet.
export function forgeCardLowest(beast, pitch) { const R = FORGE_MOUNTS[beast]?.rider; if (!R) return NaN; const rim = R.rim ?? R.hatch; return Math.max(R.card, rim - R.wall * Math.tan(Math.max(0, pitch))); }
// The near rim over the rider's waist (after her): the last drawForgeMount's mount, where it stood.
export function drawForgeMountFront(ctx) {
  const L = LAST; if (!L.beast) return false;
  ctx.save(); try {
    if (L.sq) { ctx.translate(L.fx, L.fy); ctx.scale(1 + L.sq * .6, 1 - L.sq); ctx.translate(-L.fx, -L.fy); }
    const X = (dx) => L.fx + dx * L.u * L.f, Y = (dy) => L.fy - dy * L.u - L.bob, u = L.u;
    if (L.beast === "hodback") { const V = FORGE_MOUNTS.hodback.view, j = jolt();
      // the hatch ring's near lip: a band in front of her shoulders, its rivets
      const top = Y(FORGE_MOUNTS.hodback.rider.hatch / FORGE_MOUNTS.hodback.size) - j, hx = X(-.02);
      ctx.fillStyle = V.plate; ctx.beginPath(); ctx.ellipse(hx, top, u * .24, u * .075, 0, 0, Math.PI); ctx.lineTo(hx - u * .24, top - u * .0); ctx.fill();
      poly(ctx, V.plate, pts(hx - u * .24, top, hx + u * .24, top, hx + u * .24, top + u * .07, hx - u * .24, top + u * .07));
      ell(ctx, hx, top + u * .07, u * .24, u * .06, V.plate);
      ctx.strokeStyle = V.hodRim; ctx.lineWidth = Math.max(1, u * .02); ctx.beginPath(); ctx.ellipse(hx, top, u * .24, u * .075, 0, 0, Math.PI); ctx.stroke();
      for (const dx of [-.15, 0, .15]) ell(ctx, hx + dx * u, top + u * .07, u * .018, u * .018, V.rivet);
    } else if (L.beast === "littleKeel") { const V = FORGE_MOUNTS.littleKeel.view, R = FORGE_MOUNTS.littleKeel.rider;
      const Lx = Math.min(X(-.42), X(.42)), Rx = Math.max(X(-.42), X(.42));
      // the wall's near lip, then the near merlons (the 1st and 3rd of the four), over her waist
      ctx.fillStyle = V.stoneLit; ctx.fillRect(Lx, Y(R.rim) - u * .03, Rx - Lx, u * .06);
      for (const i of [0, 2]) { const cx = -.36 + i * .24; ctx.fillStyle = V.stone; ctx.fillRect(Math.min(X(cx), X(cx + .14)), Y(R.rim + .13), u * .14, Y(R.rim) - Y(R.rim + .13));
        ctx.strokeStyle = V.stoneDark; ctx.lineWidth = Math.max(1, u * .02); ctx.strokeRect(Math.min(X(cx), X(cx + .14)), Y(R.rim + .13), u * .14, Y(R.rim) - Y(R.rim + .13)); }
    }
  } finally { ctx.restore(); }
  LAST.beast = ""; return true;
}
const jolt = () => { const k = Math.max(moveT("course"), moveT("lob")); return k >= 0 ? Math.sin(k * Math.PI) * LAST.u * .05 : 0; };
function drawHodback(ctx, fx, fy, u, now, f, step, reduce, bob) {
  const V = FORGE_MOUNTS.hodback.view, HT = FORGE_MOUNTS.hodback.rider.hatch / FORGE_MOUNTS.hodback.size, w = reduce ? 0 : Math.sin(step * Math.PI);
  const sm = moveT("smack"), lob = moveT("lob"), j = jolt(), X = (dx) => fx + dx * u * f, Y = (dy) => fy - dy * u - bob;
  // legs: four short thick posts, the near pair drawn after the body
  const leg = (dx, ph, col) => { const sw = w * ph * u * .06; poly(ctx, col, pts(X(dx - .09) + sw, Y(.3), X(dx + .09) + sw, Y(.3), X(dx + .1) + sw * 1.4, fy, X(dx - .1) + sw * 1.4, fy)); ell(ctx, X(dx) + sw * 1.4, fy - u * .02, u * .12, u * .05, V.foot); };
  leg(-.34, -1, V.hideDark); leg(.3, 1, V.hideDark);
  ell(ctx, X(0), Y(.42), u * .62, u * .28, V.hide); // the squat body
  ell(ctx, X(.02), Y(.32), u * .5, u * .14, V.belly);
  ell(ctx, X(-.6), Y(.5), u * .1, u * .07, V.hideDark); // the tail stub
  leg(-.24, 1, V.hide); leg(.4, -1, V.hide);
  // the head and its trowel snout (dips on a smack)
  const dip = sm >= 0 ? Math.sin(sm * Math.PI) * .18 : 0;
  ell(ctx, X(.58), Y(.5 - dip * .3), u * .2, u * .17, V.hide);
  poly(ctx, V.trowel, pts(X(.7), Y(.52 - dip * .5), X(1.04), Y(.42 - dip), X(1.06), Y(.36 - dip), X(.72), Y(.42 - dip * .5)), V.trowelEdge, Math.max(1, u * .02));
  ell(ctx, X(.62), Y(.56 - dip * .3), u * .045, u * .045, V.eye); // the lamp-bead eye
  // the turret's hull: the hod made a squat armoured box, wider at the top, a darker skirt, a lit top edge, rivets, a strap under it
  ctx.strokeStyle = V.strap; ctx.lineWidth = Math.max(1, u * .04); ctx.beginPath(); ctx.moveTo(X(-.05), Y(.58)); ctx.lineTo(X(-.02), Y(.18)); ctx.stroke();
  const ht = HT - .12; // the hull's top, under the hatch ring (mount units: drawn at FORGE_MOUNTS.hodback.size)
  poly(ctx, V.plate, pts(X(-.46), Y(ht) - j, X(.4), Y(ht) - j, X(.32), Y(.56), X(-.38), Y(.56)), V.hodRim, Math.max(1, u * .025));
  poly(ctx, V.plateLit, pts(X(-.46), Y(ht) - j, X(.4), Y(ht) - j, X(.38), Y(ht - .05) - j, X(-.44), Y(ht - .05) - j));
  poly(ctx, V.hod, pts(X(-.4), Y(.64), X(.34), Y(.64), X(.32), Y(.56), X(-.38), Y(.56)));
  for (const dx of [-.34, -.12, .1, .3]) ell(ctx, X(dx), Y(ht - .1) - j, u * .02, u * .02, V.rivet);
  // the mortar barrel: from the turret forward along her heading, tipped up; it kicks back on a Mortar Lob, a puff at the muzzle
  const kick = lob >= 0 ? Math.sin(lob * Math.PI) * .08 : 0, b0x = .08 - kick, b1x = .74 - kick, by0 = ht + .02, by1 = ht + .16;
  ctx.strokeStyle = V.barrel; ctx.lineCap = "round"; ctx.lineWidth = Math.max(2, u * .13); ctx.beginPath(); ctx.moveTo(X(b0x), Y(by0) - j); ctx.lineTo(X(b1x), Y(by1) - j); ctx.stroke();
  ctx.lineWidth = Math.max(2, u * .16); ctx.beginPath(); ctx.moveTo(X(b1x - .07), Y(by1 - .015) - j); ctx.lineTo(X(b1x), Y(by1) - j); ctx.stroke(); ctx.lineCap = "butt"; // the muzzle's collar
  ell(ctx, X(b1x + .01), Y(by1 + .005) - j, u * .045, u * .06, V.bore);
  if (lob >= 0 && lob < .7) { const k = 1 - lob / .7; ell(ctx, X(b1x + .12), Y(by1 + .04) - j, u * .12 * k + u * .02, u * .1 * k + u * .02, "rgba(230,220,200,.75)"); }
  // the hatch ring's far half and its dark opening (she sits down in it; drawForgeMountFront draws the near lip over her)
  const top = Y(HT) - j, hx = X(-.02);
  poly(ctx, V.plate, pts(hx - u * .24, top, hx + u * .24, top, hx + u * .24, Y(ht) - j, hx - u * .24, Y(ht) - j));
  ell(ctx, hx, top, u * .24, u * .075, V.plateLit); ell(ctx, hx, top + u * .005, u * .19, u * .055, V.hatch);
}
function drawKeel(ctx, fx, fy, u, now, f, step, reduce, bob) {
  const V = FORGE_MOUNTS.littleKeel.view, R = FORGE_MOUNTS.littleKeel.rider, w = reduce ? 0 : Math.sin(step * Math.PI), X = (dx) => fx + dx * u * f, Y = (dy) => fy - dy * u - bob;
  const lash = moveT("lash"), tug = moveT("tug"), boosting = FORGE_POSE.boosting || FORGE_POSE.lift > 0 && FORGE_POSE.beast === "littleKeel";
  // the booster's flame under the floor (while it lifts)
  if (boosting) { const fl = reduce ? 1 : .8 + .2 * Math.sin(now / 40); poly(ctx, V.flame, pts(X(-.16), Y(.24), X(.16), Y(.24), X(0), Y(.24 - .45 * fl))); poly(ctx, V.flameCore, pts(X(-.07), Y(.24), X(.07), Y(.24), X(0), Y(.24 - .22 * fl))); }
  // four buttress legs, splayed
  const leg = (dx, ph, col) => { const sw = w * ph * u * .05; poly(ctx, col, pts(X(dx - .08), Y(.4), X(dx + .08), Y(.4), X(dx * 1.35 + .08) + sw, fy, X(dx * 1.35 - .1) + sw, fy)); };
  leg(-.34, -1, V.stoneDark); leg(.34, 1, V.stoneDark);
  ctx.fillStyle = V.mortar; ctx.fillRect(X(-.3) - (f < 0 ? u * .6 : 0), Y(.3), u * .6, u * .06); // the cowl's rim
  // the keep: a drum of stone up to the rim, mortar courses across it, lit on its near side; the far merlons stand behind her
  const L = Math.min(X(-.42), X(.42)), Rr = Math.max(X(-.42), X(.42)), top = R.rim;
  for (const i of [1, 3]) { const cx = -.36 + i * .24; ctx.fillStyle = V.stoneDark; ctx.fillRect(Math.min(X(cx), X(cx + .14)), Y(top + .13), u * .14, Y(top) - Y(top + .13)); }
  ctx.fillStyle = V.stone; ctx.fillRect(L, Y(top), Rr - L, Y(.3) - Y(top));
  ctx.fillStyle = V.stoneLit; ctx.fillRect(f > 0 ? Rr - u * .14 : L, Y(top), u * .14, Y(.3) - Y(top));
  ctx.strokeStyle = V.mortar; ctx.lineWidth = Math.max(1, u * .02); ctx.beginPath(); for (const h of [.45, .6, .75, .9]) { ctx.moveTo(L, Y(h)); ctx.lineTo(Rr, Y(h)); } ctx.stroke();
  ctx.strokeStyle = V.stoneDark; ctx.lineWidth = Math.max(1, u * .025); ctx.strokeRect(L, Y(top), Rr - L, Y(.3) - Y(top));
  ell(ctx, (L + Rr) / 2, Y(top), (Rr - L) / 2 - u * .03, u * .05, V.well); // the hollow top she sits down in
  // the gate, its lodestone bead (brighter on a Tug)
  const g = tug >= 0 ? 1 - tug * .4 : 0; ctx.fillStyle = "#2a2622"; ctx.beginPath(); ctx.arc(X(.12), Y(.48), u * .1, Math.PI, 0); ctx.fillRect(X(.12) - u * .1, Y(.48), u * .2, u * .12); ctx.fill();
  if (g > 0) ell(ctx, X(.12), Y(.48), u * (.12 + .1 * g), u * (.12 + .1 * g), "rgba(127,208,255,.35)");
  ell(ctx, X(.12), Y(.48), u * .05, u * .05, V.lode); ell(ctx, X(.12), Y(.49), u * .02, u * .02, V.lodeCore);
  // a little banner on a pole at the back
  ctx.strokeStyle = V.stoneDark; ctx.lineWidth = Math.max(1, u * .02); ctx.beginPath(); ctx.moveTo(X(-.4), Y(top + .1)); ctx.lineTo(X(-.4), Y(top + .42)); ctx.stroke();
  poly(ctx, V.banner, pts(X(-.4), Y(top + .42), X(-.62), Y(top + .36), X(-.4), Y(top + .28)));
  leg(-.22, 1, V.stone); leg(.22, -1, V.stone);
  // Root Lash: roots curling from the feet forward
  if (lash >= 0) { ctx.strokeStyle = V.root; ctx.lineWidth = Math.max(1.5, u * .05); ctx.beginPath(); for (const dx of [-.3, .3]) { ctx.moveTo(X(dx * 1.35), fy); ctx.quadraticCurveTo(X(dx + .4), fy - u * .2, X(.6 + lash * .6), fy - u * .05); } ctx.stroke(); }
}
