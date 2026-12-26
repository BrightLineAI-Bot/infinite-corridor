// The Skylands' angels in the standard view (sky-angels.ts; monster-pack.ts sixfoldHerald, fourfacedWarden, vigilWheel). Seen from above
// and a little in front, as every creature is: gold, ivory and light, with eyes that blink and turn to follow the Wayfarer.
//
// Cost: each body is painted once per kind, pose (idle, winding up, striking), facing, drawn size and wing-beat frame (`frames`, a few
// a cycle) into a small canvas (cachedAngel, bounded by `max`, as monster-render.ts cachedHaunt does) and stamped every frame. Their
// glows are one cached radial sprite per colour and size (no gradient is made per frame). Only the eyes are drawn live: a filled almond,
// a pupil turned toward her and a lid when it blinks, from per-kind eye tables built once at load (no allocation per frame). Reduced
// Motion holds the wings and rings still and the eyes open; they still turn. Without a DOM canvas (tests) everything paints directly.
import { SKY_ANGELS } from "./sky-angels.ts";

const TAU = Math.PI * 2;
export const ANGEL_SPRITE = Object.freeze({
  max: 96, // cached body pictures at most (oldest dropped first)
  glowMax: 24,
  fps: Object.freeze({ sixfoldHerald: 7, fourfacedWarden: 6, vigilWheel: 5, lotusVotary: 4, cloudbearer: 4 }),
  frames: Object.freeze({ sixfoldHerald: 4, fourfacedWarden: 4, vigilWheel: 8, lotusVotary: 4, cloudbearer: 4 }),
  box: Object.freeze({ sixfoldHerald: Object.freeze({ w: 3.2, h: 3, foot: 2.75 }), fourfacedWarden: Object.freeze({ w: 3, h: 2.9, foot: 2.6 }), vigilWheel: Object.freeze({ w: 3.4, h: 3.3, foot: 2.95 }), lotusVotary: Object.freeze({ w: 2.6, h: 2.6, foot: 2.35 }), cloudbearer: Object.freeze({ w: 2.8, h: 2.5, foot: 2.25 }) }),
  bob: Object.freeze([1.3, .03]),
});
let quietNow = false; // Reduced Motion or safe mode, as the frame's telegraphs and effects were told (monster-render.ts)
export function noteAngelQuiet(v) { quietNow = !!v; }
const sprites = new Map(), glows = new Map();
export const angelSpriteCount = () => sprites.size + glows.size;
const canMake = () => typeof document !== "undefined" && typeof document.createElement === "function";

// ---------------------------------------------------------------- shared strokes
function cachedGlow(ctx, x, y, r, color, alpha) {
  if (!(r > 0)) return;
  if (!canMake()) { ctx.save(); ctx.globalAlpha *= alpha; ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r * .55, 0, TAU); ctx.fill(); ctx.restore(); return; }
  const size = Math.max(4, Math.round(r / 4) * 4), key = `${color}:${size}`;
  let c = glows.get(key);
  if (!c) {
    c = document.createElement("canvas"); c.width = c.height = size * 2; const g = c.getContext("2d"); if (!g) return;
    const grad = g.createRadialGradient(size, size, 0, size, size, size); grad.addColorStop(0, color); grad.addColorStop(.35, color + "88"); grad.addColorStop(1, color + "00");
    g.fillStyle = grad; g.fillRect(0, 0, size * 2, size * 2); glows.set(key, c); if (glows.size > ANGEL_SPRITE.glowMax) glows.delete(glows.keys().next().value);
  }
  const prior = ctx.globalAlpha; ctx.globalAlpha = prior * alpha; ctx.drawImage(c, x - r, y - r, r * 2, r * 2); ctx.globalAlpha = prior;
}
// A feathered wing: `n` long feathers fanning from the root (rx, ry) between angles a0 and a1 (canvas radians), `len` long.
function wing(ctx, rx, ry, a0, a1, len, n, fill, edge, line, u) {
  for (let i = n - 1; i >= 0; i--) {
    const k = n > 1 ? i / (n - 1) : .5, a = a0 + (a1 - a0) * k, L = len * (.72 + .28 * Math.sin(Math.PI * (.25 + .6 * k))), w = len * .13;
    const tx = rx + Math.cos(a) * L, ty = ry + Math.sin(a) * L, nx = -Math.sin(a) * w, ny = Math.cos(a) * w, mx = rx + Math.cos(a) * L * .55, my = ry + Math.sin(a) * L * .55;
    ctx.fillStyle = fill; ctx.strokeStyle = line; ctx.lineWidth = Math.max(1, u * .018);
    ctx.beginPath(); ctx.moveTo(rx, ry); ctx.quadraticCurveTo(mx + nx, my + ny, tx, ty); ctx.quadraticCurveTo(mx - nx, my - ny, rx, ry); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = edge; ctx.lineWidth = Math.max(1, u * .012); ctx.beginPath(); ctx.moveTo(rx + (tx - rx) * .2, ry + (ty - ry) * .2); ctx.lineTo(tx, ty); ctx.stroke();
  }
}
function greatWing(ctx, X, Y, side, feathers, root, u, fill, edge, line) {
  for (let i = feathers.length - 1; i >= 0; i--) {
    const [x, y, a, L] = feathers[i], bx = side * x, tx = side * (x + Math.cos(a) * L), ty = y + Math.sin(a) * L, w = L * .16, nx = -Math.sin(a) * w * side, ny = Math.cos(a) * w, mx = (bx + tx) / 2, my = (y + ty) / 2;
    ctx.fillStyle = fill; ctx.strokeStyle = line; ctx.lineWidth = Math.max(1, u * .016);
    ctx.beginPath(); ctx.moveTo(X(bx), Y(y)); ctx.quadraticCurveTo(X(mx + nx), Y(my + ny), X(tx), Y(ty)); ctx.quadraticCurveTo(X(mx - nx), Y(my - ny), X(bx), Y(y)); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = edge; ctx.lineWidth = Math.max(1, u * .012); ctx.beginPath(); ctx.moveTo(X(bx + (tx - bx) * .15), Y(y + (ty - y) * .15)); ctx.lineTo(X(tx), Y(ty)); ctx.stroke();
  }
  const [wx, wy] = feathers[feathers.length - 1]; // the arm, and the coverts along it
  ctx.strokeStyle = edge; ctx.lineWidth = Math.max(2, u * .06); ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(X(side * root[0]), Y(root[1])); ctx.quadraticCurveTo(X(side * (root[0] + wx) / 2), Y((root[1] + wy) / 2 + .08), X(side * wx), Y(wy)); ctx.stroke();
  ctx.fillStyle = fill; for (let i = 1; i < feathers.length; i += 2) { const [x, y] = feathers[i]; ctx.beginPath(); ctx.ellipse(X(side * x), Y(y - .04), u * .07, u * .045, 0, 0, TAU); ctx.fill(); }
}
function ellipseStroke(ctx, x, y, rx, ry, rot, color, width) { ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath(); ctx.ellipse(x, y, Math.max(.5, rx), Math.max(.5, ry), rot, 0, TAU); ctx.stroke(); }
function flame(ctx, x, y, w, h, outer, inner) {
  ctx.fillStyle = outer; ctx.beginPath(); ctx.moveTo(x, y - h); ctx.bezierCurveTo(x + w * .9, y - h * .45, x + w, y - h * .1, x, y); ctx.bezierCurveTo(x - w, y - h * .1, x - w * .9, y - h * .45, x, y - h); ctx.fill();
  ctx.fillStyle = inner; ctx.beginPath(); ctx.moveTo(x, y - h * .7); ctx.bezierCurveTo(x + w * .45, y - h * .35, x + w * .5, y - h * .08, x, y); ctx.bezierCurveTo(x - w * .5, y - h * .08, x - w * .45, y - h * .35, x, y - h * .7); ctx.fill();
}

// ---------------------------------------------------------------- the eyes (positions in body units: x right of centre, y up from the feet)
// Built once: for each kind, frame and pose (0 idle, 1 windup, 2 attack), a flat table [x, y, r, ...]. Wing eyes ride the wing frames.
const POSES = ["idle", "windup", "attack"];
const beatOf = (kind, frame, pose) => { const n = ANGEL_SPRITE.frames[kind]; return pose === 1 ? -.8 : pose === 2 ? 1 : Math.sin(frame / n * TAU); };
// A great wing (the right one; the left is its mirror): an arm from the root out to the wrist at `arm` radians (math angle, up
// positive) and `reach` long, with `n` long feathers hanging from it: those near the root droop, those at the tip run on along the
// arm, longer toward the tip. Each feather [x, y, angle, length] in body units.
function wingFeathers(root, arm, reach, len, n) {
  const out = []; for (let i = 0; i < n; i++) { const t = .12 + .88 * i / (n - 1), x = root[0] + Math.cos(arm) * reach * t, y = root[1] + Math.sin(arm) * reach * t; out.push([x, y, arm - (1 - t) * 1.75 - .12, len * (.38 + .62 * t)]); }
  return out;
}
function heraldGeometry(frame, pose) {
  const beat = beatOf("sixfoldHerald", frame, pose), part = pose === 1 ? .16 : pose === 2 ? .08 : 0, root = [.14, 1.42];
  return { beat, part, root, feathers: wingFeathers(root, .5 + beat * .45, .62, .78, 8) };
}
function wardenGeometry(frame, pose) { const beat = beatOf("fourfacedWarden", frame, pose), root = [.18, 1.52]; return { beat, spin: frame / ANGEL_SPRITE.frames.fourfacedWarden * TAU / 4, root, feathers: wingFeathers(root, 1.05 + beat * .3, .5, .62, 7) }; }
function wheelGeometry(frame, pose) {
  const n = ANGEL_SPRITE.frames.vigilWheel, ph = frame / n * TAU, flare = pose === 2 ? 1.08 : pose === 1 ? 1.03 : 1;
  return { ph, rings: [[.98 * flare, .3, ph], [.8 * flare, -1.05, ph + 2.1], [.62 * flare, 1.35, ph + 4.2]], c: [0, 1.32] };
}
// The Lotus Votary's eight arms (the right four; the left mirror them): shoulder, angle (math, up positive) and the offering each holds.
const VOTARY_ARMS = Object.freeze([[1.3, "blades"], [.72, "bow"], [.12, "lamp"], [-.45, "noose"]]);
function votaryGeometry(frame, pose) { const sway = Math.sin(frame / ANGEL_SPRITE.frames.lotusVotary * TAU) * .06, lift = pose ? .14 : 0, shoulder = [.15, 1.28], len = .66;
  return { shoulder, len, hands: VOTARY_ARMS.map(([a, what], i) => { const ang = a + sway * (i % 2 ? 1 : -1) + (i === 0 ? lift : 0); return [shoulder[0] + Math.cos(ang) * len, shoulder[1] + Math.sin(ang) * len, ang, what]; }) }; }
function bearerGeometry(frame, pose) { const step = Math.sin(frame / ANGEL_SPRITE.frames.cloudbearer * TAU), curl = pose === 1 ? 1 : pose === 2 ? -1 : 0; return { step, curl }; }
function ringPoint(R, rot, ph, theta, c) { const rx = R, ry = R * (.22 + .78 * Math.abs(Math.cos(ph))), x0 = Math.cos(theta) * rx, y0 = Math.sin(theta) * ry, cr = Math.cos(rot), sr = Math.sin(rot); return [c[0] + x0 * cr + y0 * sr, c[1] + x0 * sr - y0 * cr]; } // on the ring paintWheel strokes (its rotation -rot, canvas y down)
function eyeTable(kind, frame, pose) {
  const out = [];
  if (kind === "sixfoldHerald") {
    const G = heraldGeometry(frame, pose);
    for (const side of [-1, 1]) for (const i of [2, 4, 6, 7]) { const [x, y, a, L] = G.feathers[i]; out.push(side * (x + Math.cos(a) * L * .55), y + Math.sin(a) * L * .55, .07); }
    for (const side of [-1, 1]) out.push(side * (.13 + G.part), 1.86, .055, side * (.09 + G.part * .7), 1.68, .05, side * .16, .62, .055); // two on each face wing, one on each foot wing
  } else if (kind === "fourfacedWarden") {
    const G = wardenGeometry(frame, pose);
    for (const side of [-1, 1]) for (const i of [1, 3, 5]) { const [x, y, a, L] = G.feathers[i]; out.push(side * (x + Math.cos(a) * L * .55), y + Math.sin(a) * L * .55, .062); }
    for (let i = 0; i < 4; i++) { const a = G.spin + i * TAU / 4; out.push(Math.cos(a) * .3, .48 + Math.sin(a) * .38, .05); } // on the wheel's rim
    out.push(-.075, 1.72, .045, .075, 1.72, .045, 0, 1.8, .04, -.42, 1.75, .035, .3, 1.73, .035); // the cat's three, the raptor's, the bull's
  } else if (kind === "lotusVotary") {
    const G = votaryGeometry(frame, pose); out.push(-.05, 1.5, .028, .05, 1.5, .028); // its two, half open
    for (const side of [-1, 1]) for (const [x, y] of G.hands) out.push(side * x, y, .035); // an eye in every palm
  } else if (kind === "cloudbearer") {
    out.push(.7, 1.12, .045); // its eye
    out.push(.34, 1.26, .05, .38, 1.06, .05, .32, .86, .045); // the eyes in the pattern of its ear
  } else if (kind === "vigilWheel") {
    const G = wheelGeometry(frame, pose);
    G.rings.forEach(([R, rot, ph], j) => { for (let i = 0; i < 5; i++) { const [x, y] = ringPoint(R, rot, ph, i * TAU / 5 + j * .6 + ph * .5, G.c); out.push(x, y, .07); } });
    out.push(G.c[0], G.c[1], .16); // the great eye at the centre
  }
  return Float32Array.from(out);
}
const EYES = Object.fromEntries(["sixfoldHerald", "fourfacedWarden", "vigilWheel", "lotusVotary", "cloudbearer"].map((kind) => [kind, POSES.map((_, pose) => Array.from({ length: ANGEL_SPRITE.frames[kind] }, (__, f) => eyeTable(kind, f, pose)))]));
export const angelEyeCount = (kind) => (EYES[kind]?.[0]?.[0]?.length || 0) / 3;
// The eyes, live: almond, iris, a pupil turned toward her, a glint; a lid when this eye blinks.
function drawEyes(ctx, q, kind, frame, pose, quiet, bob = 0) {
  const T = EYES[kind]?.[pose]?.[frame]; if (!T) return;
  const { k, u, flip, e } = q, by = q.b + bob, lx = (Number(e.angelLookX) || 0) * flip, ly = Number(e.angelLookY) || 0, E = SKY_ANGELS.eyes, t = quiet ? 0 : q.t, seed = (e.id?.length || 3) * 1.37;
  const [ivory, deep, gold, light] = q.p, hot = pose > 0;
  for (let i = 0, n = 0; i < T.length; i += 3, n++) {
    const x = k + flip * T[i] * u, y = by - T[i + 1] * u, r = T[i + 2] * u, ph = (t + seed + n * .73) % E.every, lid = !quiet && ph < E.blink ? 1 - Math.abs(ph / E.blink * 2 - 1) : 0;
    ctx.fillStyle = hot ? light : ivory; ctx.beginPath(); ctx.ellipse(x, y, r * 1.35, r * (1 - lid * .9), 0, 0, TAU); ctx.fill();
    if (lid > .6) continue;
    ctx.fillStyle = gold; ctx.beginPath(); ctx.arc(x + lx * r * .35, y + ly * r * .2, r * .62, 0, TAU); ctx.fill();
    ctx.fillStyle = deep; ctx.beginPath(); ctx.ellipse(x + lx * r * .45, y + ly * r * .28, r * (hot ? .2 : .13), r * .5, 0, 0, TAU); ctx.fill(); // a slit, wider as it gathers itself
    ctx.fillStyle = light; ctx.fillRect(x - r * .25, y - r * .35, Math.max(1, r * .2), Math.max(1, r * .2));
  }
}

// ---------------------------------------------------------------- the bodies (painted once a frame of their cycle)
// The Sixfold Herald: a column of steady white fire; the face pair folded across where a face would be, the foot pair draped below,
// the flying pair wide and beating, every feather an eye (drawn live). Winding up, the face pair parts on a blaze of light; striking,
// the flying pair sweeps forward.
function paintHerald(ctx, q, frame, pose) {
  const { k, b, u, p } = q, f = q.flip, [ivory, deep, gold, light] = p, G = heraldGeometry(frame, pose), X = (x) => k + f * x * u, Y = (y) => b - y * u;
  ctx.save(); ctx.fillStyle = "rgba(20,14,4,.32)"; ctx.beginPath(); ctx.ellipse(k, b, u * .55, u * .14, 0, 0, TAU); ctx.fill();
  cachedGlow(ctx, X(0), Y(1.3), u * 1.45, gold, pose ? .5 : .32);
  // halo
  ellipseStroke(ctx, X(0), Y(2.12), u * .36, u * .1, 0, gold, Math.max(1.5, u * .045)); ellipseStroke(ctx, X(0), Y(2.12), u * .3, u * .075, 0, light, Math.max(1, u * .02));
  // the flying pair, behind
  for (const side of [-1, 1]) greatWing(ctx, X, Y, side, G.feathers, G.root, u, ivory, gold, deep);
  // the foot pair, draped and crossing below
  for (const side of [-1, 1]) { const m = side * f; wing(ctx, X(side * .09), Y(1.02), m > 0 ? 1.25 : Math.PI - 1.25, m > 0 ? 2.05 : Math.PI - 2.05, u * .72, 4, ivory, gold, deep, u); }
  // the body of fire
  for (let i = 0; i < 7; i++) { const t = i / 6, side = i % 2 ? 1 : -1, y = .78 + t * .78, w = .2 + .1 * Math.sin(t * Math.PI); flame(ctx, X(side * w), Y(y + .2), u * .07, u * (.26 + .1 * Math.sin(t * 5)), gold, light); } // tongues licking off its sides
  flame(ctx, X(0), Y(.6), u * .32, u * 1.42, gold, light); cachedGlow(ctx, X(0), Y(1.25), u * .45, light, .75);
  for (let i = -2; i <= 2; i++) flame(ctx, X(i * .1), Y(1.66 + (2 - Math.abs(i)) * .06), u * .06, u * (.26 + (2 - Math.abs(i)) * .08), gold, light); // and off its crown, round the wings over its face
  // the face pair, folded across where its face would be; parting when it gathers itself
  if (pose) cachedGlow(ctx, X(0), Y(1.78), u * .5, "#ffffff", .85);
  for (const side of [-1, 1]) { const m = side * f, open = G.part; wing(ctx, X(side * (.06 + open)), Y(1.48), m > 0 ? -2.05 - open * 2 : Math.PI + 2.05 + open * 2, m > 0 ? -1.2 - open * 2.4 : Math.PI + 1.2 + open * 2.4, u * .62, 4, ivory, gold, deep, u); }
  ctx.restore();
}
// The Fourfaced Warden: a wheel of gold turning beneath (and a second through it), a body mantled in its lower wings, the upper pair
// raised in a great V; four faces round one head: a maned cat to the front, a raptor's beak to one side, a three-horned bull to the
// other, a smooth mask with no mouth looking back over the crown.
function paintWarden(ctx, q, frame, pose) {
  const { k, b, u, p } = q, f = q.flip, [ivory, deep, gold, light] = p, G = wardenGeometry(frame, pose), X = (x) => k + f * x * u, Y = (y) => b - y * u, lw = Math.max(1.5, u * .05);
  ctx.save(); ctx.fillStyle = "rgba(20,14,4,.32)"; ctx.beginPath(); ctx.ellipse(k, b, u * .5, u * .13, 0, 0, TAU); ctx.fill();
  cachedGlow(ctx, X(0), Y(1.2), u * 1.3, gold, pose ? .45 : .28);
  // the upper pair, behind
  for (const side of [-1, 1]) greatWing(ctx, X, Y, side, G.feathers, G.root, u, ivory, gold, deep);
  // the wheels
  ellipseStroke(ctx, X(0), Y(.48), u * .3, u * .4, 0, gold, lw * 1.4); ellipseStroke(ctx, X(0), Y(.48), u * .3, u * .4, 0, deep, lw * .35);
  ellipseStroke(ctx, X(0), Y(.48), u * .42, u * .13, 0, gold, lw); ctx.strokeStyle = gold; ctx.lineWidth = Math.max(1, u * .02);
  for (let i = 0; i < 4; i++) { const a = G.spin + i * TAU / 8; ctx.beginPath(); ctx.moveTo(X(Math.cos(a) * .28), Y(.48 + Math.sin(a) * .37)); ctx.lineTo(X(-Math.cos(a) * .28), Y(.48 - Math.sin(a) * .37)); ctx.stroke(); }
  // the body, mantled
  ctx.fillStyle = deep; ctx.beginPath(); ctx.ellipse(X(0), Y(1.12), u * .3, u * .4, 0, 0, TAU); ctx.fill();
  for (const side of [-1, 1]) { const m = side * f; wing(ctx, X(side * .12), Y(1.42), m > 0 ? 1.05 : Math.PI - 1.05, m > 0 ? 1.9 : Math.PI - 1.9, u * .78, 5, ivory, gold, deep, u); }
  // the head: the mask behind and above, the bull to one side, the raptor to the other, the cat to the front
  const ol = Math.max(1, u * .02), outline = () => { ctx.strokeStyle = deep; ctx.lineWidth = ol; ctx.stroke(); };
  ctx.fillStyle = ivory; ctx.beginPath(); ctx.ellipse(X(0), Y(2.0), u * .17, u * .16, 0, 0, TAU); ctx.fill(); outline(); // the mask: smooth, no mouth, its eyes closed
  ctx.strokeStyle = deep; ctx.lineWidth = ol; for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(X(sx * .1), Y(2.04)); ctx.quadraticCurveTo(X(sx * .055), Y(2.0), X(sx * .02), Y(2.04)); ctx.stroke(); }
  ctx.fillStyle = gold; for (const [hx, hy, cx, cy, tx, ty] of [[.2, 1.84, .42, 2.1, .62, 2.06], [.24, 1.76, .52, 1.86, .7, 1.74], [.22, 1.66, .42, 1.6, .56, 1.44]]) { ctx.beginPath(); ctx.moveTo(X(hx - .02), Y(hy + .05)); ctx.quadraticCurveTo(X(cx), Y(cy + .03), X(tx), Y(ty)); ctx.quadraticCurveTo(X(cx), Y(cy - .05), X(hx + .02), Y(hy - .05)); ctx.closePath(); ctx.fill(); outline(); } // the bull's three horns
  ctx.fillStyle = "#c9a256"; ctx.beginPath(); ctx.ellipse(X(.25), Y(1.68), u * .14, u * .12, 0, 0, TAU); ctx.fill(); outline(); ctx.fillStyle = deep; ctx.beginPath(); ctx.ellipse(X(.34), Y(1.63), u * .025, u * .018, 0, 0, TAU); ctx.fill(); // the bull's brow and nostril
  ctx.fillStyle = ivory; ctx.beginPath(); ctx.moveTo(X(-.17), Y(1.82)); ctx.quadraticCurveTo(X(-.5), Y(1.86), X(-.58), Y(1.66)); ctx.quadraticCurveTo(X(-.6), Y(1.54), X(-.52), Y(1.52)); ctx.quadraticCurveTo(X(-.48), Y(1.62), X(-.4), Y(1.64)); ctx.quadraticCurveTo(X(-.3), Y(1.62), X(-.17), Y(1.6)); ctx.closePath(); ctx.fill(); outline(); // the raptor's hooked beak
  ctx.strokeStyle = deep; ctx.lineWidth = ol; ctx.beginPath(); ctx.moveTo(X(-.2), Y(1.71)); ctx.lineTo(X(-.48), Y(1.68)); ctx.stroke(); // its split, where it opens in four
  // the cat's face, its mane a ring of flame; three eyes (drawn live) over a long dark muzzle
  for (let i = 0; i < 11; i++) { const a = i * TAU / 11; flame(ctx, X(Math.cos(a) * .22), Y(1.7 + Math.sin(a) * .2) + u * .06, u * .055, u * .15, gold, light); }
  ctx.fillStyle = "#e7cf96"; ctx.beginPath(); ctx.ellipse(X(0), Y(1.7), u * .16, u * .17, 0, 0, TAU); ctx.fill(); outline();
  ctx.fillStyle = "#b8894a"; ctx.beginPath(); ctx.moveTo(X(-.06), Y(1.64)); ctx.lineTo(X(.06), Y(1.64)); ctx.lineTo(X(.03), Y(1.53)); ctx.lineTo(X(-.03), Y(1.53)); ctx.closePath(); ctx.fill();
  ctx.fillStyle = pose === 2 ? light : deep; ctx.beginPath(); ctx.ellipse(X(0), Y(1.53), u * .035, u * (pose === 2 ? .05 : .012), 0, 0, TAU); ctx.fill();
  if (pose) cachedGlow(ctx, X(0), Y(1.7), u * .45, "#ffffff", pose === 2 ? .75 : .5);
  ctx.restore();
}
// The Vigil Wheel: rays of light behind; three rings at their own tilts, turning every way, their rims thick and gold; a white fire
// where they cross. Its eyes ride the rims (drawn live); a great one opens at the centre.
function paintWheel(ctx, q, frame, pose) {
  const { k, b, u, p } = q, f = q.flip, [ivory, deep, gold, light] = p, G = wheelGeometry(frame, pose), X = (x) => k + f * x * u, Y = (y) => b - y * u, c = G.c;
  ctx.save(); ctx.fillStyle = "rgba(20,14,4,.3)"; ctx.beginPath(); ctx.ellipse(k, b, u * .6, u * .15, 0, 0, TAU); ctx.fill();
  cachedGlow(ctx, X(c[0]), Y(c[1]), u * 1.6, gold, pose ? .55 : .35);
  ctx.strokeStyle = light; ctx.globalAlpha = .45; ctx.lineWidth = Math.max(1, u * .02);
  for (let i = 0; i < 12; i++) { const a = i * TAU / 12 + G.ph * .08, r0 = .3, r1 = 1.25 + (i % 2) * .22; ctx.beginPath(); ctx.moveTo(X(c[0] + Math.cos(a) * r0), Y(c[1] + Math.sin(a) * r0)); ctx.lineTo(X(c[0] + Math.cos(a) * r1), Y(c[1] + Math.sin(a) * r1)); ctx.stroke(); }
  ctx.globalAlpha = 1;
  for (const [R, rot, ph] of G.rings) { const rx = R * u, ry = R * (.22 + .78 * Math.abs(Math.cos(ph))) * u, rr = -rot * f;
    ellipseStroke(ctx, X(c[0]), Y(c[1]), rx, ry, rr, deep, Math.max(2, u * .12)); ellipseStroke(ctx, X(c[0]), Y(c[1]), rx, ry, rr, gold, Math.max(1.5, u * .085)); ellipseStroke(ctx, X(c[0]), Y(c[1]), rx * .97, ry * .97, rr, ivory, Math.max(1, u * .02)); }
  flame(ctx, X(c[0]), Y(c[1] - .22), u * .22, u * .62, gold, light); cachedGlow(ctx, X(c[0]), Y(c[1]), u * .5, "#ffffff", pose ? .9 : .7);
  ctx.restore();
}
// The Lotus Votary: a figure seated on a lotus of light a hand's breadth off the stone, a ring of flame behind it, eight arms fanned out,
// each hand with its offering (a blade, a bow, a lamp, a noose of light) and an eye in its palm (drawn live); a stepped crown; a face
// that never changes. Winding up, the hand whose turn it is lifts and the ring brightens.
function paintVotary(ctx, q, frame, pose) {
  const { k, b, u, p } = q, [ivory, deep, gold, light] = p, G = votaryGeometry(frame, pose), X = (x) => k + q.flip * x * u, Y = (y) => b - y * u, ol = Math.max(1, u * .018);
  ctx.save(); ctx.fillStyle = "rgba(20,14,4,.3)"; ctx.beginPath(); ctx.ellipse(k, b, u * .45, u * .12, 0, 0, TAU); ctx.fill();
  cachedGlow(ctx, X(0), Y(1.2), u * 1.2, gold, pose ? .5 : .3);
  ellipseStroke(ctx, X(0), Y(1.42), u * .74, u * .74, 0, gold, Math.max(2, u * .06)); ellipseStroke(ctx, X(0), Y(1.42), u * .68, u * .68, 0, light, Math.max(1, u * .015)); // the ring of flame
  for (let i = 0; i < 14; i++) { const a = i * TAU / 14, x = Math.cos(a) * .76, y = 1.42 + Math.sin(a) * .76; ctx.save(); ctx.translate(X(x), Y(y)); ctx.rotate(-a * q.flip + Math.PI / 2 * q.flip); flame(ctx, 0, 0, u * .05, u * .16, gold, light); ctx.restore(); }
  for (const side of [-1, 1]) for (const [hx, hy, a, what] of G.hands) { // the arms, behind the body
    const sx = side * G.shoulder[0], sy = G.shoulder[1], ex = side * hx, ey = hy, mx = (sx + ex) / 2 + side * .04, my = (sy + ey) / 2 + .05;
    ctx.strokeStyle = deep; ctx.lineWidth = Math.max(2, u * .07); ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(X(sx), Y(sy)); ctx.quadraticCurveTo(X(mx), Y(my), X(ex), Y(ey)); ctx.stroke();
    ctx.strokeStyle = "#e3c08a"; ctx.lineWidth = Math.max(1.5, u * .05); ctx.beginPath(); ctx.moveTo(X(sx), Y(sy)); ctx.quadraticCurveTo(X(mx), Y(my), X(ex), Y(ey)); ctx.stroke();
    ctx.fillStyle = gold; ctx.beginPath(); ctx.arc(X(sx + (ex - sx) * .75), Y(sy + (ey - sy) * .75), u * .03, 0, TAU); ctx.fill(); // a bracelet
    ctx.fillStyle = "#e3c08a"; ctx.beginPath(); ctx.arc(X(ex), Y(ey), u * .055, 0, TAU); ctx.fill(); ctx.strokeStyle = deep; ctx.lineWidth = ol; ctx.stroke(); // the open hand
    const dx = Math.cos(a) * side, dy = Math.sin(a); ctx.strokeStyle = deep; ctx.lineWidth = ol;
    if (what === "blades") { ctx.fillStyle = light; ctx.beginPath(); ctx.moveTo(X(ex + dx * .04 - dy * .02), Y(ey + dy * .04 + dx * .02)); ctx.lineTo(X(ex + dx * .34), Y(ey + dy * .34)); ctx.lineTo(X(ex + dx * .04 + dy * .02), Y(ey + dy * .04 - dx * .02)); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    else if (what === "bow") { ctx.strokeStyle = gold; ctx.lineWidth = Math.max(1.5, u * .03); ctx.beginPath(); ctx.arc(X(ex + dx * .06), Y(ey + dy * .06), u * .18, -a * q.flip - 1.2, -a * q.flip + 1.2); ctx.stroke(); }
    else if (what === "lamp") { ctx.fillStyle = gold; ctx.beginPath(); ctx.ellipse(X(ex), Y(ey + .07), u * .08, u * .03, 0, 0, TAU); ctx.fill(); flame(ctx, X(ex), Y(ey + .08), u * .045, u * .17, gold, light); }
    else { ctx.strokeStyle = light; ctx.lineWidth = Math.max(1, u * .022); ctx.beginPath(); ctx.ellipse(X(ex + dx * .14), Y(ey + dy * .14), u * .1, u * .08, 0, 0, TAU); ctx.stroke(); }
  }
  // the lotus seat
  for (let i = 0; i < 9; i++) { const a = (i / 8) * Math.PI, x = Math.cos(a) * .42, w = .12; ctx.fillStyle = i % 2 ? "#f6d7d0" : ivory; ctx.beginPath(); ctx.ellipse(X(x), Y(.5 + Math.sin(a) * .06), u * w, u * .2, -Math.cos(a) * .6 * q.flip, 0, TAU); ctx.fill(); ctx.strokeStyle = gold; ctx.lineWidth = ol; ctx.stroke(); }
  // the body, seated: crossed legs, a narrow waist, a broad chest hung with gold
  ctx.fillStyle = "#e3c08a"; ctx.beginPath(); ctx.ellipse(X(0), Y(.66), u * .34, u * .12, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = deep; ctx.lineWidth = ol; ctx.stroke();
  ctx.fillStyle = "#e3c08a"; ctx.beginPath(); ctx.moveTo(X(-.13), Y(.7)); ctx.quadraticCurveTo(X(-.1), Y(1.0), X(-.2), Y(1.3)); ctx.lineTo(X(.2), Y(1.3)); ctx.quadraticCurveTo(X(.1), Y(1.0), X(.13), Y(.7)); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = gold; ctx.lineWidth = Math.max(1.5, u * .03); ctx.beginPath(); ctx.moveTo(X(-.16), Y(1.24)); ctx.quadraticCurveTo(X(0), Y(1.05), X(.16), Y(1.24)); ctx.stroke();
  ctx.fillStyle = "#e3c08a"; ctx.beginPath(); ctx.ellipse(X(0), Y(1.5), u * .13, u * .15, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = deep; ctx.lineWidth = ol; ctx.stroke(); // the face
  ctx.fillStyle = gold; ctx.beginPath(); ctx.moveTo(X(-.14), Y(1.6)); ctx.lineTo(X(-.1), Y(1.78)); ctx.lineTo(X(-.05), Y(1.74)); ctx.lineTo(X(0), Y(1.92)); ctx.lineTo(X(.05), Y(1.74)); ctx.lineTo(X(.1), Y(1.78)); ctx.lineTo(X(.14), Y(1.6)); ctx.closePath(); ctx.fill(); ctx.stroke(); // the crown, stepped
  ctx.strokeStyle = deep; ctx.lineWidth = ol; ctx.beginPath(); ctx.moveTo(X(-.03), Y(1.43)); ctx.quadraticCurveTo(X(0), Y(1.41), X(.03), Y(1.43)); ctx.stroke(); // a still mouth
  if (pose) cachedGlow(ctx, X(0), Y(1.42), u * .55, "#ffffff", .45);
  ctx.restore();
}
// The Cloudbearer: an elephant-like titan in three-quarter view (it faces the way it walks): ivory hide, four columns of legs banded in
// gold, a gold caparison with lotus roundels over its back and a pavilion of light on it under a halo, a great fan ear patterned with eyes
// (drawn live), three trunks, six tusks banded in gold. Winding up its trunks curl up; striking they sweep down and out.
function paintBearer(ctx, q, frame, pose) {
  const { k, b, u, p } = q, [ivory, deep, gold, light] = p, G = bearerGeometry(frame, pose), X = (x) => k + q.flip * x * u, Y = (y) => b - y * u, ol = Math.max(1, u * .015), shade = "#c9b998";
  const leg = (x, dy, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(X(x - .12), Y(.95)); ctx.lineTo(X(x - .13), Y(.04 + dy)); ctx.lineTo(X(x + .13), Y(.04 + dy)); ctx.lineTo(X(x + .12), Y(.95)); ctx.closePath(); ctx.fill(); ctx.strokeStyle = deep; ctx.lineWidth = ol; ctx.stroke(); ctx.fillStyle = gold; ctx.fillRect(Math.min(X(x - .14), X(x + .14)), Y(.2 + dy), Math.abs(X(x + .14) - X(x - .14)), u * .06); };
  ctx.save(); ctx.fillStyle = "rgba(20,14,4,.35)"; ctx.beginPath(); ctx.ellipse(X(.05), b, u * 1.05, u * .22, 0, 0, TAU); ctx.fill();
  cachedGlow(ctx, X(-.25), Y(1.75), u * .8, gold, .32);
  leg(-.5, Math.max(0, G.step) * .05, shade); leg(.42, Math.max(0, -G.step) * .05, shade); // the far legs
  ctx.strokeStyle = deep; ctx.lineWidth = Math.max(1.5, u * .03); ctx.beginPath(); ctx.moveTo(X(-.95), Y(1.05)); ctx.quadraticCurveTo(X(-1.08), Y(.8), X(-1.02), Y(.55)); ctx.stroke(); // its tail
  ctx.fillStyle = ivory; ctx.beginPath(); ctx.ellipse(X(-.15), Y(1.02), u * .86, u * .5, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = deep; ctx.lineWidth = ol; ctx.stroke(); // the body
  ctx.fillStyle = gold; ctx.beginPath(); ctx.moveTo(X(-.82), Y(1.12)); ctx.quadraticCurveTo(X(-.2), Y(1.66), X(.42), Y(1.18)); ctx.lineTo(X(.34), Y(.78)); ctx.quadraticCurveTo(X(-.2), Y(.92), X(-.74), Y(.8)); ctx.closePath(); ctx.fill(); ctx.stroke(); // the caparison
  for (const x of [-.55, -.2, .15]) { const y = 1.05 + (x === -.2 ? .06 : 0); ctx.fillStyle = "#b8325a"; ctx.beginPath(); ctx.arc(X(x), Y(y), u * .075, 0, TAU); ctx.fill(); ctx.fillStyle = light; for (let i = 0; i < 6; i++) { const a = i * TAU / 6; ctx.beginPath(); ctx.arc(X(x + Math.cos(a) * .052), Y(y + Math.sin(a) * .052), u * .022, 0, TAU); ctx.fill(); } } // lotus roundels
  ctx.fillStyle = light; for (let i = 0; i < 12; i++) { const x = -.72 + i * .095, y = .8 + Math.sin((i / 11) * Math.PI) * .1; ctx.beginPath(); ctx.moveTo(X(x - .03), Y(y + .02)); ctx.lineTo(X(x), Y(y - .07)); ctx.lineTo(X(x + .03), Y(y + .02)); ctx.fill(); } // its fringe
  ctx.strokeStyle = light; ctx.globalAlpha = .75; ctx.lineWidth = Math.max(1.5, u * .025); ctx.beginPath(); ctx.moveTo(X(-.5), Y(1.42)); ctx.quadraticCurveTo(X(-.52), Y(1.82), X(-.22), Y(1.9)); ctx.quadraticCurveTo(X(.08), Y(1.82), X(.06), Y(1.42)); ctx.stroke(); ctx.globalAlpha = 1; // the pavilion of light
  ellipseStroke(ctx, X(-.22), Y(2.02), u * .3, u * .08, 0, gold, Math.max(1.5, u * .03)); // its halo
  leg(-.68, Math.max(0, -G.step) * .05, ivory); leg(.24, Math.max(0, G.step) * .05, ivory); // the near legs
  ctx.fillStyle = ivory; ctx.beginPath(); ctx.ellipse(X(.36), Y(1.1), u * .3, u * .4, -.15 * q.flip, 0, TAU); ctx.fill(); ctx.strokeStyle = deep; ctx.lineWidth = ol; ctx.stroke(); ctx.strokeStyle = gold; ctx.beginPath(); ctx.ellipse(X(.36), Y(1.1), u * .23, u * .32, -.15 * q.flip, 0, TAU); ctx.stroke(); // the near ear
  ctx.fillStyle = ivory; ctx.beginPath(); ctx.ellipse(X(.66), Y(1.08), u * .3, u * .3, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = deep; ctx.stroke(); // the head
  ctx.fillStyle = gold; ctx.beginPath(); ctx.moveTo(X(.7), Y(1.36)); ctx.lineTo(X(.77), Y(1.27)); ctx.lineTo(X(.7), Y(1.19)); ctx.lineTo(X(.63), Y(1.27)); ctx.closePath(); ctx.fill(); // the brow jewel
  const tusk = (bx, by, tx, ty, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(X(bx), Y(by + .06)); ctx.quadraticCurveTo(X((bx + tx) / 2), Y((by + ty) / 2 - .02), X(tx), Y(ty)); ctx.quadraticCurveTo(X((bx + tx) / 2 - .03), Y((by + ty) / 2 - .12), X(bx), Y(by - .06)); ctx.closePath(); ctx.fill(); ctx.strokeStyle = deep; ctx.lineWidth = ol; ctx.stroke(); ctx.strokeStyle = gold; ctx.lineWidth = Math.max(1.5, u * .025); ctx.beginPath(); ctx.moveTo(X(bx + (tx - bx) * .2), Y(by + (ty - by) * .2 - .03)); ctx.lineTo(X(bx + (tx - bx) * .2), Y(by + (ty - by) * .2 + .03)); ctx.stroke(); };
  for (const [tx, ty] of [[1.06, 1.02], [1.12, .8], [1.02, .58]]) tusk(.74, .9, tx, ty, shade); // the far three
  const trunk = (x1, y1, c, w) => { ctx.lineCap = "round"; ctx.strokeStyle = deep; ctx.lineWidth = Math.max(3, u * w); ctx.beginPath(); ctx.moveTo(X(.82), Y(.98)); ctx.quadraticCurveTo(X(.98 + c * .1), Y(.6 + c * .5), X(x1), Y(y1)); ctx.stroke(); ctx.strokeStyle = ivory; ctx.lineWidth = Math.max(2, u * (w - .03)); ctx.stroke(); };
  trunk(1.02, .24 + G.curl * .62, G.curl, .12); trunk(.9, .2 + G.curl * .55, G.curl, .11); trunk(1.16, .3 + G.curl * .6, G.curl, .11); // three trunks
  for (const [tx, ty] of [[1.14, 1.1], [1.22, .86], [1.1, .62]]) tusk(.8, .92, tx, ty, ivory); // the near three
  if (pose === 2) cachedGlow(ctx, X(1), Y(.5), u * .5, light, .4);
  ctx.restore();
}
const PAINT = { sixfoldHerald: paintHerald, fourfacedWarden: paintWarden, vigilWheel: paintWheel, lotusVotary: paintVotary, cloudbearer: paintBearer };
const poseIndex = (state) => state === "windup" ? 1 : state === "attack" ? 2 : 0;
// One angel: its body stamped from the cache (bobbing gently), then its eyes.
function drawAngel(ctx, q) {
  const kind = q.e.kind, paint = PAINT[kind]; if (!paint) return;
  const quiet = quietNow || !!q.e.reduceMotion, pose = poseIndex(q.state), n = ANGEL_SPRITE.frames[kind], frame = quiet ? 0 : Math.floor(Math.max(0, q.t) * ANGEL_SPRITE.fps[kind]) % n, box = ANGEL_SPRITE.box[kind];
  const bob = quiet ? 0 : Math.sin(q.t * ANGEL_SPRITE.bob[0]) * q.u * ANGEL_SPRITE.bob[1];
  if (!canMake()) { paint(ctx, q, frame, pose); drawEyes(ctx, q, kind, frame, pose, quiet); return; }
  const u = Math.max(4, Math.round(q.u)), key = `${kind}:${pose}:${q.flip}:${u}:${frame}`;
  let sprite = sprites.get(key);
  if (!sprite) {
    sprite = document.createElement("canvas"); sprite.width = Math.ceil(u * box.w); sprite.height = Math.ceil(u * box.h);
    const g = sprite.getContext("2d"); if (!g) { paint(ctx, q, frame, pose); drawEyes(ctx, q, kind, frame, pose, quiet); return; }
    paint(g, { ...q, u, k: sprite.width / 2, b: u * box.foot, t: 0 }, frame, pose);
    sprites.set(key, sprite); if (sprites.size > ANGEL_SPRITE.max) sprites.delete(sprites.keys().next().value);
  }
  const scale = q.u / u;
  ctx.drawImage(sprite, q.k - sprite.width * scale / 2, q.b - u * box.foot * scale + bob, sprite.width * scale, sprite.height * scale);
  drawEyes(ctx, q, kind, frame, pose, quiet, bob);
}
export const ANGEL_BODIES = { sixfoldHerald: drawAngel, fourfacedWarden: drawAngel, vigilWheel: drawAngel, lotusVotary: drawAngel, cloudbearer: drawAngel };

// ---------------------------------------------------------------- telegraphs (monster-render.ts drawPackTelegraphs) and effects
export const ANGEL_TELE = new Set(["angelGaze", "angelRays", "angelAura"]);
const PINK = { fill: "rgba(255,80,190,.18)", strong: "rgba(255,80,190,.3)", edge: "rgba(255,130,210,.72)" };
export function drawAngelTele(ctx, e, tele, cx, cy, s, now, palette) {
  const gold = palette?.[2] || "#ffd36a", light = palette?.[3] || "#ffffff", quiet = quietNow, pulse = quiet ? .7 : .55 + Math.sin(now / 90) * .25;
  if (tele.type === "angelGaze") {
    const half = tele.arc * Math.PI / 360, L = tele.length * s;
    ctx.fillStyle = tele.charging ? PINK.fill : "rgba(255,220,130,.22)"; ctx.strokeStyle = PINK.edge; ctx.lineWidth = 2; if (tele.charging) ctx.setLineDash([s * .18, s * .1]);
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, L, tele.angle - half, tele.angle + half); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.setLineDash([]);
    if (!tele.charging) { ctx.strokeStyle = gold; ctx.globalAlpha = .5 * pulse; ctx.lineWidth = Math.max(1, s * .05); for (let i = 1; i <= 3; i++) { ctx.beginPath(); ctx.arc(cx, cy, L * i / 3.2, tele.angle - half, tele.angle + half); ctx.stroke(); } ctx.globalAlpha = 1; }
  } else if (tele.type === "angelRays") {
    for (let i = 0; i < tele.n; i++) {
      const a = tele.fan ? tele.angle + (i - (tele.n - 1) / 2) * tele.fan : tele.angle + (tele.halo ? (i + .5) : i) * TAU / tele.n, ex = cx + Math.cos(a) * tele.length * s, ey = cy + Math.sin(a) * tele.length * s;
      if (tele.charging) { ctx.strokeStyle = PINK.edge; ctx.lineWidth = Math.max(1, s * .05); ctx.setLineDash([s * .2, s * .12]); ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(ex, ey); ctx.stroke(); ctx.setLineDash([]); }
      else for (const [w, c] of [[tele.width * 1.6, gold + "44"], [tele.width, gold + "aa"], [tele.width * .35, light]]) { ctx.strokeStyle = c; ctx.lineWidth = Math.max(1, s * w * (.9 + pulse * .2)); ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(ex, ey); ctx.stroke(); }
    }
  } else if (tele.type === "angelAura") {
    const R = tele.radius * s; ctx.fillStyle = tele.charging ? PINK.fill : "rgba(255,220,130,.2)"; ctx.strokeStyle = PINK.edge; ctx.lineWidth = 2; if (tele.charging) ctx.setLineDash([s * .15, s * .1]);
    ctx.beginPath(); ctx.ellipse(cx, cy + s * .15, R, R * .62, 0, 0, TAU); ctx.fill(); ctx.stroke(); ctx.setLineDash([]);
    if (!tele.charging) { ctx.strokeStyle = gold; ctx.globalAlpha = .55 * pulse; ctx.lineWidth = Math.max(1, s * .05); ctx.beginPath(); ctx.ellipse(cx, cy + s * .15, R * .7, R * .43, 0, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1; }
  }
}
// A lance of light in flight (drawn at the height it was thrown from), or a ring of white fire rolling out.
export function drawAngelEffect(ctx, f, s, now, presentation = {}) {
  const quiet = !!(presentation.reduceMotion || presentation.safeMode) || quietNow, x = (f.x + .5) * s, y = (f.y + .62) * s;
  ctx.save(); ctx.lineCap = "round";
  if (f.kind === "angelLance") {
    const a = Math.atan2(f.vy || 0, f.vx || 1), L = s * .9, ly = y - s * .85, tx = x - Math.cos(a) * L, ty = ly - Math.sin(a) * L;
    cachedGlow(ctx, x, ly, s * .45, "#ffd36a", .6);
    for (const [w, c] of [[.22, "#ffd36a88"], [.11, "#fff4c8"], [.045, "#ffffff"]]) { ctx.strokeStyle = c; ctx.lineWidth = Math.max(1, s * w); ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(x, ly); ctx.stroke(); }
    ctx.fillStyle = "rgba(255,80,190,.25)"; ctx.beginPath(); ctx.ellipse(x, y, s * (f.radius + .3), s * (f.radius + .3) * .6, 0, 0, TAU); ctx.fill(); // where it would strike, on the floor
  } else if (f.kind === "angelRing") {
    if (f.arming > 0) { ctx.strokeStyle = PINK.edge; ctx.lineWidth = 1.5; ctx.setLineDash([s * .15, s * .12]); ctx.beginPath(); ctx.ellipse(x, y, f.radius * s, f.radius * s * .6, 0, 0, TAU); ctx.stroke(); ctx.setLineDash([]); }
    else {
      const r = Math.max(.05, Number(f.ring) || 0) * s, alpha = Math.max(.25, Math.min(1, (f.life ?? 0) * 3)); ctx.globalAlpha = alpha;
      for (const [w, c] of [[.34, "rgba(255,190,80,.35)"], [.16, "#ffd36a"], [.06, "#ffffff"]]) { ctx.strokeStyle = c; ctx.lineWidth = Math.max(1, s * w); ctx.beginPath(); ctx.ellipse(x, y, r, r * .6, 0, 0, TAU); ctx.stroke(); }
      ctx.fillStyle = "#fff4c8"; const n = 14, spin = quiet ? 0 : now / 400;
      for (let i = 0; i < n; i++) { const a = i * TAU / n + spin, fx = x + Math.cos(a) * r, fy = y + Math.sin(a) * r * .6, h = s * (.22 + .08 * ((i * 7) % 3)); ctx.beginPath(); ctx.moveTo(fx - s * .05, fy); ctx.lineTo(fx, fy - h); ctx.lineTo(fx + s * .05, fy); ctx.fill(); }
      ctx.strokeStyle = PINK.edge; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(x, y, r, r * .6, 0, 0, TAU); ctx.stroke();
    }
  }
  ctx.restore();
}
