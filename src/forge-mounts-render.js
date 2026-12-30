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
//   Lynx Engine   (2026-12-29; reworked 2026-12-30) a lean clockwork lynx in side view, as tall at the back as her hips: one brass
//                 silhouette (haunch, a back dipping to the saddle, withers, a deep chest, a tucked belly) on a steel belly plate,
//                 steel armour over its shoulder blade and haunch, the lumen core glowing through a round flank vent, two exhaust
//                 stacks, four jointed legs on paw pads (bounding: the fore pair together, the hind pair together), a silver tail,
//                 white quills down its neck, a tufted wedge head with a cheek ruff, a violet visor and two ringed horn-prongs. She sits
//                 astride it on a saddle (cantle, seat, pommel; the near flap and stirrup over her leg). Lightspike Volley flares the
//                 core and lifts the head; Silver Dash stretches it low with a silver streak behind; Quill Shake stands the quills up;
//                 Horn Pounce lands in a squash.
// The rider order (both views; FORGE_MOUNTS[beast].rider): drawForgeMount draws the body (and the far rim) and returns the screen y of the
// cut (NaN for one ridden astride: the Lynx Engine), above which alone the rider is drawn (renderer.ts clips her there); drawForgeMountFront, after her, draws the near rim over her
// waist. In the Close View the model's rim stands in front of the card, so only the cut is used there (MOUNT_DRAW.skipForged).
// Feet at (x + .5, y + .8) tiles, facing `face` (1 right, -1 left); the rider's feet at MOUNT_BEASTS[beast].seat tiles over the feet.
// Reduced motion and safe mode: no gait bob, no flicker. Pure drawing: nothing kept, nothing allocated but the canvas's own paths.
import { FORGE_MOUNTS, FORGE_POSE } from "./forge-mounts.js?v=r1539-57cfaf88e06f";
import { MOUNT_BEASTS } from "./beast-mounts.js?v=r1539-57cfaf88e06f";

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
  lynxEngine: Object.freeze({ behind: Object.freeze(["legsFar", "tail", "body", "bellyPlate", "exhaust", "core", "legsNear", "plates", "neck", "quills", "head", "saddle"]), front: Object.freeze(["flap", "stirrup"]) }), // astride: nothing cut, the near flap over her leg
});
// The cut's height in tiles over the feet: the Standard View's `clip`, or the Close View card's `card`.
export const forgeStdBob = () => LAST.bob; // the last drawn mount's bob (px): the rider rides it
export const forgeStdSquash = () => LAST.sq; // and its landing squash (0..)
export const forgeRiderCut = (beast, card = false) => { const R = FORGE_MOUNTS[beast]?.rider; return R ? (card ? R.card : R.astride ? NaN : R.clip) : NaN; }; // astride (the Lynx Engine): the Standard View draws all of her
export const forgeAstride = (beast) => !!FORGE_MOUNTS[beast]?.rider?.astride;

// Draws the forged mount `beast` with its feet at tile (x + .5, y + .8). `step`: the walk's phase (tiles walked). Returns the screen y
// above which the rider is drawn (the cut), or NaN.
let FA = 1; // the alpha the mount is drawn at (a mount animation fades it: beast-mounts-render.ts drawMount); its glows are shares of it
export function drawForgeMount(ctx, beast, x, y, s, now, face = 1, step = 0, reduce = false, card = false) {
  FA = ctx.globalAlpha;
  let cut = NaN;
  ctx.save(); try {
    const fx = (x + .5) * s, fy = (y + .8) * s, u = s * (Number(FORGE_MOUNTS[beast]?.size) || 1); // u: px a tile of the mount (the Hodback drawn at its `size`)
    ell(ctx, fx, fy + u * .03, u * .62, u * .13, "rgba(4,4,6,.38)"); // the ground shadow
    const bob = stdBob(beast, s, step, reduce);
    // a landing's squash (Ramp Hop, Keel Drop): pressed flat and spread, then back, about the feet
    const land = Math.max(moveT("ramp"), moveT("drop"), moveT("pounce")), sq = land >= 0 && !reduce ? Math.sin(land * Math.PI) * .1 : 0;
    LAST.sq = sq; if (sq) { ctx.translate(fx, fy); ctx.scale(1 + sq * .6, 1 - sq); ctx.translate(-fx, -fy); }
    LAST.beast = beast; LAST.fx = fx; LAST.fy = fy; LAST.u = u; LAST.f = face; LAST.bob = bob; LAST.now = now; LAST.reduce = reduce;
    if (beast === "hodback") drawHodback(ctx, fx, fy, u, now, face, step, reduce, bob);
    else if (beast === "littleKeel") drawKeel(ctx, fx, fy, u, now, face, step, reduce, bob);
    else if (beast === "lynxEngine") drawLynxEngine(ctx, fx, fy, u, now, face, step, reduce, bob);
    else LAST.beast = "";
    if (LAST.beast && Number.isFinite(forgeRiderCut(beast, card))) cut = fy - (forgeRiderCut(beast, card) * s + bob) * (1 - sq);
  } finally { ctx.restore(); }
  return cut;
}
// The Standard View's gait bob (px): the Hodback's quick trot, the Keel's heavier stomp; the rider rides it too (drawMount).
const STD_BOB = Object.freeze({ hodback: .028, littleKeel: .022, lynxEngine: .03 });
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
    } else if (L.beast === "lynxEngine") { const V = FORGE_MOUNTS.lynxEngine.view, foot = (Number(MOUNT_BEASTS.lynxEngine.seat) || 0) / FORGE_MOUNTS.lynxEngine.size; // her feet (mount units)
      // the saddle's near flap over her leg: armoured leather, a lit top edge, a violet seam, two rivets; the stirrup under her foot
      ctx.beginPath(); ctx.moveTo(X(-.17), Y(.91)); ctx.lineTo(X(.1), Y(.91)); ctx.quadraticCurveTo(X(.11), Y(foot + .14), X(.06), Y(foot + .06)); ctx.quadraticCurveTo(X(-.03), Y(foot + .03), X(-.13), Y(foot + .07)); ctx.quadraticCurveTo(X(-.18), Y(foot + .2), X(-.17), Y(.91)); ctx.closePath();
      ctx.fillStyle = V.brassDark; ctx.fill(); ctx.strokeStyle = V.steelDark; ctx.lineWidth = Math.max(1, u * .02); ctx.stroke();
      ctx.strokeStyle = V.brassLit; ctx.lineWidth = Math.max(1, u * .02); ctx.beginPath(); ctx.moveTo(X(-.16), Y(.895)); ctx.lineTo(X(.09), Y(.895)); ctx.stroke();
      ctx.strokeStyle = V.core; ctx.lineWidth = Math.max(1, u * .012); ctx.beginPath(); ctx.moveTo(X(-.13), Y(.86)); ctx.quadraticCurveTo(X(-.15), Y(foot + .2), X(-.1), Y(foot + .09)); ctx.stroke();
      for (const dy of [.86, foot + .1]) ell(ctx, X(.04), Y(dy), u * .014, u * .014, V.brassLit);
      ctx.strokeStyle = V.steelDark; ctx.lineWidth = Math.max(1, u * .022); ctx.beginPath(); ctx.moveTo(X(-.01), Y(foot + .05)); ctx.lineTo(X(-.01), Y(foot - .005)); ctx.stroke(); // the stirrup's strap
      poly(ctx, V.silver, pts(X(-.06), Y(foot), X(.04), Y(foot), X(.05), Y(foot - .035), X(-.07), Y(foot - .035)), V.steelDark, Math.max(1, u * .012)); // the stirrup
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

// The Lynx Engine (side view, `f` its facing; reworked 2026-12-30, Tim: "seated astride... almost like a horse that he's riding"):
// a lean clockwork lynx standing as tall at the back as the rider's hips, so she sits astride it. In order: the far legs, the tail,
// the body (one silhouette: haunch, a back line dipping where the saddle sits, the withers, a deep chest, a tucked belly), the steel
// belly plate, the exhaust stacks over the haunch, the core glowing through its flank vent, the near legs, the steel armour plates
// over the shoulder blade and the haunch (over the near legs' tops, so each leg grows out of the body), the neck and its quills, the
// head (tufted ears, a cheek ruff, the violet visor, the horn-prongs), then the saddle on its back (cantle, seat, pommel). After the
// rider (drawForgeMountFront): the near flap over her leg and the stirrup under her foot. The gait is a bound (the fore pair reaching
// together, the hind pair pushing): each leg turns about its hip and its paw lifts and tucks as it swings forward.
// Mount units (x forward, y up from the feet, drawn at FORGE_MOUNTS.lynxEngine.size); the seat top at LYNX_STD.seat over the feet.
export const LYNX_STD = Object.freeze({
  seat: .93, // the seat pad's top (her hips: MOUNT_BEASTS.lynxEngine.seat + the rider sprite's hips, in mount units)
  // each leg's joints (hip, knee, ankle, paw: x forward, y up) and its widths there (the brass upper's at hip and knee, the steel lower's at knee, ankle and paw)
  fore: Object.freeze({ hip: Object.freeze([.3, .7]), knee: Object.freeze([.23, .4]), ankle: Object.freeze([.28, .12]), paw: Object.freeze([.36, .02]), w: Object.freeze([.16, .09, .08, .06, .055]) }),
  hind: Object.freeze({ hip: Object.freeze([-.38, .72]), knee: Object.freeze([-.25, .46]), ankle: Object.freeze([-.46, .18]), paw: Object.freeze([-.36, .02]), w: Object.freeze([.21, .1, .085, .06, .055]) }),
  swing: .42, lift: .09, // radians a leg turns at full stride; a swinging paw's lift (units)
});
const LEGPT = new Float64Array(8); // one reused leg's screen points (hip, knee, ankle, paw): nothing allocated per leg
// A tapered limb segment from (x0, y0) to (x1, y1), w0 and w1 wide (px), filled and inked.
function limb(ctx, x0, y0, x1, y1, w0, w1, fill, ink, lw) {
  const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
  ctx.beginPath(); ctx.moveTo(x0 + nx * w0 / 2, y0 + ny * w0 / 2); ctx.lineTo(x1 + nx * w1 / 2, y1 + ny * w1 / 2); ctx.arc(x1, y1, w1 / 2, Math.atan2(ny, nx), Math.atan2(-ny, -nx), dx * ny - dy * nx > 0);
  ctx.lineTo(x0 - nx * w0 / 2, y0 - ny * w0 / 2); ctx.arc(x0, y0, w0 / 2, Math.atan2(-ny, -nx), Math.atan2(ny, nx), dx * ny - dy * nx > 0); ctx.closePath();
  ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = ink; ctx.lineWidth = lw; ctx.stroke();
}
function lynxLeg(ctx, X, Y, fy, u, L, ph, w, c, col, colUp, V, low) {
  const a = ph * w * LYNX_STD.swing, ca = Math.cos(a), sa = Math.sin(a), [hx, hy] = L.hip, up = Math.max(0, ph * c) * LYNX_STD.lift; // c: the stride's velocity (cos): forward-swinging legs lift
  LEGPT[0] = X(hx); LEGPT[1] = Y(hy - low);
  for (let i = 0; i < 3; i++) { const q = i === 0 ? L.knee : i === 1 ? L.ankle : L.paw, dx = q[0] - hx, dy = q[1] - hy, k = (i + 1) / 3, y = Math.max(i === 2 ? .02 : .06, hy - low + dy * ca + dx * sa + up * k * (i ? 1.1 : .6));
    LEGPT[2 + i * 2] = X(hx + dx * ca - dy * sa + (i ? up * .5 : 0)); LEGPT[3 + i * 2] = i === 2 ? fy - y * u : Y(y); } // screen points (the paw on the ground, never riding the bob)
  const x0 = LEGPT[0], y0 = LEGPT[1], x1 = LEGPT[2], y1 = LEGPT[3], x2 = LEGPT[4], y2 = LEGPT[5], x3 = LEGPT[6], y3 = LEGPT[7], W = L.w, lw = Math.max(1, u * .018);
  limb(ctx, x2, y2, x3, y3, W[3] * u, W[4] * u, col, V.steelDark, lw); // the paw's reach
  limb(ctx, x1, y1, x2, y2, W[2] * u, W[3] * u, col, V.steelDark, lw); // the lower
  limb(ctx, x0, y0, x1, y1, W[0] * u, W[1] * u, colUp, V.steelDark, lw); // the brass upper
  ell(ctx, x1, y1, u * .04, u * .04, V.brassDark); ell(ctx, x1, y1, u * .02, u * .02, V.brassLit); // the knee's brass joint
  ell(ctx, x2, y2, u * .026, u * .026, V.brassDark);
  ell(ctx, x3 + (x3 > x2 ? 1 : -1) * u * .015, y3 - u * .01, u * .065, u * .03, V.pad); // the paw's pad
}
function drawLynxEngine(ctx, fx, fy, u, now, f, step, reduce, bob) {
  const V = FORGE_MOUNTS.lynxEngine.view, S = LYNX_STD, w = reduce ? 0 : Math.sin(step * Math.PI), c = reduce ? 0 : Math.cos(step * Math.PI);
  const vol = moveT("volley"), dash = moveT("silverDash"), shk = moveT("shake"), X = (dx) => fx + dx * u * f, Y = (dy) => fy - dy * u - bob;
  const low = dash >= 0 ? Math.sin(dash * Math.PI) * .07 : 0, lift = vol >= 0 ? Math.sin(vol * Math.PI) * .06 : 0; // the dash's crouch, the volley's raised head
  const lw = Math.max(1, u * .02);
  lynxLeg(ctx, X, Y, fy, u, S.fore, -1, w, c, V.steelDark, V.brassDark, V, low); lynxLeg(ctx, X, Y, fy, u, S.hind, 1, w, c, V.steelDark, V.brassDark, V, low); // the far pair (a touch behind the near: a half beat)
  // the silver tail: up from the rump in a long S, ringed, a tuft at the tip (swaying with the gait)
  const tw = reduce ? 0 : Math.sin(now / 380) * .04 + w * .03; ctx.lineCap = "round";
  ctx.strokeStyle = V.steelDark; ctx.lineWidth = Math.max(2, u * .075); ctx.beginPath(); ctx.moveTo(X(-.58), Y(.8 - low)); ctx.bezierCurveTo(X(-.8), Y(.78), X(-.9 + tw), Y(.92), X(-.84 + tw), Y(1.1 - low)); ctx.stroke();
  ctx.strokeStyle = V.silver; ctx.lineWidth = Math.max(1.5, u * .05); ctx.stroke(); ctx.lineCap = "butt";
  ctx.strokeStyle = V.steel; ctx.lineWidth = Math.max(1, u * .016); ctx.beginPath(); for (const [rx, ry] of [[-.7, .79], [-.82, .86], [-.87, .98]]) { ctx.moveTo(X(rx + tw * (ry - .78) * 3 - .025), Y(ry - low + .02)); ctx.lineTo(X(rx + tw * (ry - .78) * 3 + .025), Y(ry - low - .02)); } ctx.stroke(); // its steel rings
  ell(ctx, X(-.84 + tw), Y(1.13 - low), u * .045, u * .06, V.silver);
  // the body: one silhouette, brass, inked
  const by = (v) => Y(v - low);
  ctx.beginPath(); ctx.moveTo(X(-.66), by(.74));
  ctx.quadraticCurveTo(X(-.64), by(.94), X(-.42), by(.93)); ctx.quadraticCurveTo(X(-.2), by(.925), X(-.04), by(.88)); // over the haunch, down to the saddle
  ctx.quadraticCurveTo(X(.14), by(.885), X(.26), by(.95)); ctx.quadraticCurveTo(X(.38), by(.985), X(.45), by(.9)); // the withers, to the neck
  ctx.quadraticCurveTo(X(.56), by(.8), X(.52), by(.64)); ctx.quadraticCurveTo(X(.47), by(.46), X(.3), by(.45)); // the chest
  ctx.quadraticCurveTo(X(.1), by(.46), X(-.06), by(.56)); ctx.quadraticCurveTo(X(-.24), by(.6), X(-.4), by(.5)); // the tucked belly, the thigh
  ctx.quadraticCurveTo(X(-.62), by(.5), X(-.66), by(.74)); ctx.closePath();
  ctx.fillStyle = V.brass; ctx.fill(); ctx.strokeStyle = V.steelDark; ctx.lineWidth = lw * 1.4; ctx.stroke();
  // the back's lit edge, a seam of rivets under it
  ctx.strokeStyle = V.brassLit; ctx.lineWidth = Math.max(1, u * .028); ctx.beginPath(); ctx.moveTo(X(-.56), by(.88)); ctx.quadraticCurveTo(X(-.5), by(.905), X(-.4), by(.9)); ctx.quadraticCurveTo(X(-.2), by(.895), X(-.04), by(.852)); ctx.quadraticCurveTo(X(.14), by(.857), X(.26), by(.92)); ctx.quadraticCurveTo(X(.34), by(.945), X(.4), by(.9)); ctx.stroke();
  // the steel belly plate: under the chest and the waist
  ctx.beginPath(); ctx.moveTo(X(.46), by(.54)); ctx.quadraticCurveTo(X(.42), by(.46), X(.3), by(.45)); ctx.quadraticCurveTo(X(.1), by(.46), X(-.06), by(.56)); ctx.quadraticCurveTo(X(-.2), by(.595), X(-.3), by(.56));
  ctx.quadraticCurveTo(X(-.16), by(.645), X(-.04), by(.625)); ctx.quadraticCurveTo(X(.14), by(.53), X(.46), by(.54)); ctx.closePath(); ctx.fillStyle = V.steel; ctx.fill();
  // two exhaust stacks over the haunch, raked back
  ctx.strokeStyle = V.steelDark; ctx.lineWidth = Math.max(2, u * .055); ctx.beginPath(); for (const k of [0, 1]) { ctx.moveTo(X(-.36 - k * .08), by(.9 - k * .01)); ctx.lineTo(X(-.46 - k * .08), by(1.0 - k * .02)); } ctx.stroke();
  ctx.strokeStyle = V.brassDark; ctx.lineWidth = Math.max(1.4, u * .035); ctx.stroke(); for (const k of [0, 1]) ell(ctx, X(-.46 - k * .08), by(1.0 - k * .02), u * .03, u * .02, V.well);
  // the core through its flank vent behind the shoulder: a round port, three slits glowing (brighter on a volley; still under reduced motion)
  const glow = vol >= 0 ? 1 : reduce ? .65 : .55 + .2 * Math.sin(now / 300);
  ell(ctx, X(.1), by(.71), u * .07, u * .07, V.steelDark);
  ctx.globalAlpha = FA * glow; ell(ctx, X(.1), by(.71), u * .052, u * .052, V.core); ctx.globalAlpha = FA;
  ctx.strokeStyle = V.steelDark; ctx.lineWidth = Math.max(1, u * .016); ctx.beginPath(); for (const d of [-.025, 0, .025]) { ctx.moveTo(X(.1 + d), by(.76)); ctx.lineTo(X(.1 + d), by(.66)); } ctx.stroke();
  ell(ctx, X(.1), by(.71), u * .018, u * .018, V.coreHot);
  if (vol >= 0 && vol < .6) { ctx.globalAlpha = FA * (.4 * (1 - vol / .6)); ell(ctx, X(.1), by(.71), u * .2, u * .16, V.coreHot); ctx.globalAlpha = FA; }
  lynxLeg(ctx, X, Y, fy, u, S.hind, -1, w, c, V.steel, V.brass, V, low); lynxLeg(ctx, X, Y, fy, u, S.fore, 1, w, c, V.steel, V.brass, V, low); // the near pair
  // the armour plates over the near shoulder blade and haunch (over the legs' tops), riveted, lit along the top
  poly(ctx, V.steel, pts(X(.16), by(.86), X(.34), by(.9), X(.43), by(.76), X(.36), by(.6), X(.22), by(.63)), V.steelDark, lw);
  poly(ctx, V.steelLit, pts(X(.17), by(.85), X(.34), by(.89), X(.37), by(.85), X(.2), by(.815)));
  poly(ctx, V.steel, pts(X(-.26), by(.88), X(-.5), by(.86), X(-.56), by(.7), X(-.45), by(.6), X(-.3), by(.66)), V.steelDark, lw);
  poly(ctx, V.steelLit, pts(X(-.27), by(.87), X(-.49), by(.85), X(-.51), by(.8), X(-.29), by(.83)));
  for (const [rx, ry] of [[.24, .7], [.33, .66], [-.36, .68], [-.46, .67]]) ell(ctx, X(rx), by(ry), u * .016, u * .016, V.brassLit);
  // the neck: from the withers and chest up to the head, the quills raked back along it (stood up on a Quill Shake)
  const hy = 1.08 + lift - low * 1.4, hx = .64 + (dash >= 0 ? .05 : 0) + (reduce ? 0 : w * .012), HS = 1.3, H = (dx, dy) => [X(hx + dx * HS), Y(hy + dy * HS)];
  const P2 = (...v) => { P.length = 0; for (let i = 0; i < v.length; i += 2) { const [a, b] = H(v[i], v[i + 1]); P.push(a, b); } return P; };
  ctx.beginPath(); ctx.moveTo(X(.26), by(.93)); ctx.quadraticCurveTo(X(hx - .16), Y(hy - .0), X(hx - .08), Y(hy + .08)); ctx.lineTo(X(hx + .08), Y(hy - .1)); ctx.quadraticCurveTo(X(.56), by(.76), X(.5), by(.62)); ctx.closePath(); // the neck, arched
  ctx.fillStyle = V.brass; ctx.fill(); ctx.strokeStyle = V.steelDark; ctx.lineWidth = lw * 1.2; ctx.stroke();
  ctx.strokeStyle = V.brassLit; ctx.lineWidth = Math.max(1, u * .024); ctx.beginPath(); ctx.moveTo(X(.3), by(.93)); ctx.quadraticCurveTo(X(hx - .15), Y(hy - .02), X(hx - .08), Y(hy + .05)); ctx.stroke();
  const up = shk >= 0 ? Math.sin(shk * Math.PI) : 0;
  for (let i = 0; i < 3; i++) { const t = i / 3, bx = hx - .12 - t * .26, byy = hy - .0 - t * .18, L = .1 + up * .1 - i * .01;
    poly(ctx, i % 2 ? V.quillDark : V.quill, pts(X(bx + .03), Y(byy), X(bx - .03), Y(byy - .04), X(bx - .1 - up * .02), Y(byy + L * .7))); }
  // the head: a wedge skull, a ruff of quill-white spikes at the cheek, tall tufted ears, the violet visor, a steel muzzle, the horn-prongs
  poly(ctx, V.brass, P2(-.09, .05, -.05, .21, .01, .07), V.steelDark, lw); poly(ctx, V.steelDark, P2(-.065, .07, -.048, .17, -.015, .075)); poly(ctx, V.brassDark, P2(.0, .08, .04, .22, .08, .06), V.steelDark, lw); // the ears, the far one darker
  ctx.strokeStyle = V.pad; ctx.lineCap = "round"; ctx.lineWidth = Math.max(1, u * .022); ctx.beginPath(); { const [a, b] = H(-.05, .2), [c2, d] = H(-.035, .27), [e, g] = H(.04, .21), [h, i] = H(.055, .28); ctx.moveTo(a, b); ctx.lineTo(c2, d); ctx.moveTo(e, g); ctx.lineTo(h, i); } ctx.stroke(); ctx.lineCap = "butt"; // their black tufts
  poly(ctx, V.brass, P2(-.12, .05, .04, .1, .17, .03, .2, -.02, .15, -.07, .02, -.09, -.1, -.06), V.steelDark, lw * 1.2); // the wedge skull
  poly(ctx, V.quill, P2(-.04, -.03, .03, -.075, -.08, -.12, -.03, -.075, -.11, -.08)); // the cheek ruff
  poly(ctx, V.steel, P2(.12, -.02, .2, -.02, .16, -.07, .08, -.075)); // the steel muzzle
  poly(ctx, V.visor, P2(.0, .04, .15, .02, .13, -.01, -.01, .005)); ctx.globalAlpha = FA * .4; ell(ctx, ...H(.08, .015), u * .08, u * .04, V.coreHot); ctx.globalAlpha = FA; // the visor, glowing
  ctx.strokeStyle = V.horn; ctx.lineCap = "round"; ctx.lineWidth = Math.max(1.5, u * .045);
  for (const k of [0, 1]) { const [a0, b0] = H(.06 - k * .04, .08), [a1, b1] = H(-.04 - k * .04, .16), [a2, b2] = H(-.17 - k * .03, .13 - k * .02); ctx.beginPath(); ctx.moveTo(a0, b0); ctx.quadraticCurveTo(a1, b1, a2, b2); ctx.stroke(); }
  ctx.lineCap = "butt"; ctx.strokeStyle = V.hornDark; ctx.lineWidth = Math.max(1, u * .015); { const [a, b] = H(-.06, .12), [c2, d] = H(-.07, .17); ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c2, d); ctx.stroke(); } // a ring on the horn
  // Silver Dash: a streak behind it
  if (dash >= 0) { const k = 1 - dash; ctx.globalAlpha = FA * (.55 * k); ctx.strokeStyle = V.silver; ctx.lineWidth = Math.max(1, u * .04); ctx.beginPath(); for (const dy of [.5, .7, .9]) { ctx.moveTo(X(-.7), by(dy)); ctx.lineTo(X(-.7 - .7 * k), by(dy)); } ctx.stroke(); ctx.globalAlpha = FA; }
  // the saddle on its back: a violet-edged pad, the seat between a high cantle behind her and a pommel in front (her near flap after her)
  const st = S.seat;
  poly(ctx, V.steelDark, pts(X(-.26), by(.905), X(.18), by(.9), X(.17), by(.85), X(-.24), by(.86)));
  ctx.strokeStyle = V.core; ctx.lineWidth = Math.max(1, u * .014); ctx.beginPath(); ctx.moveTo(X(-.24), by(.867)); ctx.lineTo(X(.17), by(.857)); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(X(-.27), by(st + .1)); ctx.quadraticCurveTo(X(-.22), by(st + .13), X(-.17), by(st + .07)); ctx.quadraticCurveTo(X(-.13), by(st - .02), X(-.04), by(st - .02)); ctx.quadraticCurveTo(X(.07), by(st - .02), X(.11), by(st + .07));
  ctx.lineTo(X(.15), by(st + .05)); ctx.lineTo(X(.14), by(.885)); ctx.lineTo(X(-.23), by(.89)); ctx.closePath(); ctx.fillStyle = V.cradle; ctx.fill(); ctx.strokeStyle = V.steelDark; ctx.lineWidth = lw; ctx.stroke();
  ctx.strokeStyle = V.cradleLit; ctx.lineWidth = Math.max(1, u * .022); ctx.beginPath(); ctx.moveTo(X(-.26), by(st + .1)); ctx.quadraticCurveTo(X(-.22), by(st + .12), X(-.18), by(st + .07)); ctx.stroke(); // the cantle's lit edge
  ell(ctx, X(.125), by(st + .065), u * .028, u * .028, V.brassLit); // the pommel's knob
}
