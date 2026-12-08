// The Bender's Gourd's drawing (benders-gourd.ts holds the rules and numbers). Standard View: the gourd slung on the Wayfarer's
// back (renderer.ts, around her sprite) and its shrine in the world; the water (combat-visuals.ts): ripples, fists, the Tide Fist,
// the ward's columns, the vortex, the clap's hands, tide pools, the charge ring and Slipstream's trail. Close View projects the
// floor layer this draws (capture), as the Quandrix Staff's slam is. Every pass reads the fixed pools only; nothing is allocated per
// frame. Reduced motion and Safe Mode keep still shapes and the ring.
//
// HOW IT IS WORN (Tim, 2026-12-08): big, about two thirds of her height; two lobes (the lower larger) with a narrow waist tied in
// thick rope; slung diagonally across her back, the big lobe low on her right hip, the neck, cap and spout rising above her LEFT
// shoulder so the spout pokes up past the left of her head; a rope sling across her chest from the left shoulder to the right hip.
// Her right shoulder is kept clear (a weapon resting there never meets it). The water pours from the spout.
import { BENDERS_GOURD, GOURD_FIND } from "./benders-gourd.js?v=r1201-fb5e4917702e";
import { ellipsoid, curvedTube, part } from "./close-view-mesh.js?v=r1201-fb5e4917702e"; // Close View: the gourd slung on her back (GOURD_MODELS)

export const GOURD_LOOK = Object.freeze({
  // The slung gourd in sprite units (a tile = 1; from her body centre, x + .5, y + .45 tiles). `u` runs to HER left, `v` down.
  // `base`: the lower lobe's centre (low on her right hip); `tip`: the spout's top (above her left shoulder). Lobes and neck along
  // that axis: [fraction along it, radius].
  base: Object.freeze([-.13, .16]), tip: Object.freeze([.24, -.7]),
  // Along the axis (fraction of base->tip) and radius (tiles): the lobes, the pinched waist (its sash), the neck tube, the rope tie
  // round the neck's top, the stopper in its mouth.
  lower: Object.freeze([.2, .21]), waist: Object.freeze([.44, .072]), upper: Object.freeze([.57, .13]), neck: Object.freeze([.66, .045]), tie: .79, mouth: .93,
  side: Object.freeze({ base: Object.freeze([-.2, .16]), tip: Object.freeze([-.08, -.7]) }), // in profile: behind her, the tip tipped back
  sash: Object.freeze({ width: .085, tail: .07 }), // the yellow sash round the waist (tiles across the axis; its knot's short tail)
  stopper: Object.freeze({ len: .07, r: .05 }),
  // Two thick twisted ropes (shimenawa-like) tied round the neck's top; their loose ends hang (tiles) at clearly different lengths.
  ropes: Object.freeze({ ring: .075, thick: .05, ends: Object.freeze([.16, .34]), twist: .045, sway: Object.freeze({ k: 40, damp: 7, push: .5, max: .5, dtMax: .05 }) }),
  // The writing on the lobes (Tim, 2026-12-08): real Japanese, written vertically in yellow brush strokes. Hand-authored strokes
  // (GOURD_GLYPHS), never fillText (the game is offline and CJK fonts differ between devices). Each group: its text (the
  // GOURD_GLYPHS keys, top to bottom), the lobe, where along the gourd its column is centred (fraction of base -> tip), its offset
  // across (tiles; the two groups sit on opposite sides) and a character's size (tiles). Below `readPx` pixels a character is drawn
  // as a few yellow marks in its place instead (the top-down sprite is too small to read).
  writing: Object.freeze([
    Object.freeze({ text: Object.freeze(["溺", "れ", "神"]), along: .2, across: .045, size: .105 }), // "drowned god", on the large lower lobe
    Object.freeze({ text: Object.freeze(["通", "路"]), along: .57, across: -.03, size: .08 }), // "passage", on the upper lobe, the other side
  ]),
  readPx: 14,
  // The frame (a cartouche) round each writing group, in the writing's own frame: `pad` inside it and `line` its stroke, both
  // as fractions of a character's size; below `readPx` it is a faint box (`faint` alpha) behind the marks, and below `minPx` a
  // character it is left out (it would only add noise).
  frame: Object.freeze({ pad: .16, line: .07, faint: .2, minPx: 5 }),
  // The item icon (main.ts gearIcon and the forge row): the gourd stood upright, `fill` of the box's height, its writing in full
  // strokes from `readPx` drawing units a character (the Pack's smaller group is about 5.5 of its 72); the Pack's 72-unit icon is drawn on a canvas `scale` times as large and the
  // forge row's at `forgePx` CSS pixels, where the writing reads.
  icon: Object.freeze({ fill: .96, readPx: 4, scale: 2, forgePx: 128 }),
  // The sling (tiles from her body centre; `u` toward her left): from her left shoulder's corner down to her right hip, never over
  // her head. `head`: a box round the sprite's head (renderer.ts STD_FEMALE.head and the plain body's, both drawn from 0.37 tiles
  // below the centre) the sling is clipped out of; `torso`: the box it is clipped to. Profile: down her near side.
  strap: Object.freeze({ shoulder: Object.freeze([.2, -.2]), hip: Object.freeze([-.16, .22]), side: Object.freeze([Object.freeze([.02, -.2]), Object.freeze([-.09, .2])]),
    head: Object.freeze([-.19, -.41, .38, .305]), torso: Object.freeze([-.25, -.21, .5, .53]), width: .065, core: .035 }),
  // The palette (Tim, 2026-12-08): a light-brown body a little darker than tan, a yellow sash, a near-black cap and stopper, red,
  // yellow and white twisted through the ropes, yellow brush marks a touch deeper than the sash (readable on the body).
  colors: Object.freeze({ shell: "#b5875a", shellLit: "#d0a877", shellDark: "#7c5632", line: "#3e2814", sash: "#f2c22e", sashDark: "#b88a12", cap: "#1c1410", capLit: "#3a2c24",
    ropeBase: "#efe6d2", ropeStripes: Object.freeze(["#c8282d", "#f2c22e", "#fbf7ee"]), ropeShade: "#6e5a44", sling: "#c9a86a", slingDark: "#5e4526", mark: "#f0b400", markShade: "#4a2c10", // the writing: a touch deeper than the sash, with a faint dark under-stroke
    water: "#5ab4e6", waterLit: "#c8ecff", waterDeep: "#1f6fa8", foam: "#f2fbff", ward: "#8fd4ff", perfect: "#ffe7a0", grey: "#8b95a0", teal: "#5fe0d0", white: "#ffffff", steam: "#f3e2d6" }),
  // Close View (GOURD_MODELS; close-view.ts writes them at her body's yaw and height, as the Sentinel Rig's harness): model space,
  // x forward (her back is -x), z up, her LEFT -Y. Lobes [x, y, z, rx, ry, rz]; tubes [x, y, z, r] points. The big lobe low on
  // her right hip, the spout above her left shoulder, her right shoulder clear. `script`: the writing on the lobes' backs (the
  // real strokes as flat ribbons laid on the lobe, `lift` off it), each group's char `size`, its column's centre on the lobe and
  // `across` (+: toward her right, the characters' right seen from behind), `stroke` and the frame's `pad` and `line` (of a
  // char). Two models, each within one 256-triangle actor slot; the pair within the 512 the Sentinel Rig's whole rig is held to.
  close: Object.freeze({
    lower: Object.freeze([-.3, .12, .8, .15, .18, .19]), upper: Object.freeze([-.27, -.03, 1.12, .1, .115, .115]),
    sash: Object.freeze([Object.freeze([-.292, .05, .955, .07]), Object.freeze([-.284, .02, 1.015, .07])]), tail: Object.freeze([Object.freeze([-.33, .04, .97, .02]), Object.freeze([-.35, .07, .9, .006])]),
    neck: Object.freeze([Object.freeze([-.27, -.06, 1.2, .042]), Object.freeze([-.25, -.16, 1.44, .04])]),
    stopper: Object.freeze([Object.freeze([-.25, -.16, 1.44, .05]), Object.freeze([-.246, -.175, 1.5, .05])]), cap: Object.freeze([-.244, -.182, 1.53, .045, .045, .04]),
    tie: Object.freeze([Object.freeze([-.258, -.125, 1.35, .058]), Object.freeze([-.254, -.14, 1.39, .058])]), knot: Object.freeze([-.3, -.175, 1.37]),
    ends: Object.freeze([Object.freeze([-.32, -.2, 1.2]), Object.freeze([-.33, -.23, 1.02])]), ropeR: .016, twist: .012, tassel: .03, // the ends hang off her left of the neck, clear of the upper lobe and its writing
    sling: Object.freeze([Object.freeze([-.13, -.17, 1.2]), Object.freeze([0, -.16, 1.27]), Object.freeze([.12, -.1, 1.15]), Object.freeze([.12, .12, .88]), Object.freeze([-.06, .19, .8])]), slingR: .018,
    script: Object.freeze([Object.freeze({ lobe: "lower", size: .075, across: .03 }), Object.freeze({ lobe: "upper", size: .056, across: -.015 })]), stroke: .1, pad: .16, line: .07, lift: .016, frameSegs: 4,
  }),
  ward: Object.freeze({ radius: .62, height: .7 }),
  ring: Object.freeze({ radius: .55, faint: .16, lit: .7 }),
  trail: Object.freeze({ alpha: .1, grow: .3, max: .55, bright: .8 }),
});
const L = GOURD_LOOK, C = L.colors, G = BENDERS_GOURD;
// The characters' brush strokes, hand-authored: each stroke a polyline of points (x, y) in a unit box, x right and y down, in
// stroke order. Kept to the strokes' shapes and proportions so they read at a large size.
const P = (...pts) => Object.freeze(pts);
export const GOURD_GLYPHS = Object.freeze({
  "溺": Object.freeze([ // 氵 + 弱
    P(.1, .1, .17, .19), P(.05, .36, .14, .44), P(.04, .88, .19, .6),
    P(.3, .1, .58, .1, .58, .28), P(.58, .28, .31, .28, .31, .46, .58, .46, .58, .9, .52, .85), P(.36, .55, .43, .62), P(.33, .79, .47, .71),
    P(.66, .1, .94, .1, .94, .28), P(.94, .28, .67, .28, .67, .46, .94, .46, .94, .9, .88, .85), P(.72, .55, .79, .62), P(.69, .79, .83, .71),
  ]),
  "れ": Object.freeze([P(.3, .06, .3, .94), P(.06, .36, .42, .29, .13, .8, .52, .42, .67, .4, .65, .82, .95, .74)]),
  "神": Object.freeze([ // 礻 + 申
    P(.17, .05, .24, .14), P(.05, .29, .37, .29, .07, .62), P(.24, .44, .24, .96), P(.28, .55, .38, .65),
    P(.48, .22, .48, .7), P(.48, .22, .92, .22, .92, .7), P(.48, .46, .92, .46), P(.48, .69, .92, .69), P(.7, .03, .7, .98),
  ]),
  "通": Object.freeze([ // 甬 + 辶
    P(.42, .07, .84, .07, .66, .21), P(.6, .16, .71, .25),
    P(.44, .3, .44, .7, .4, .76), P(.44, .3, .88, .3, .88, .72, .83, .67), P(.44, .44, .88, .44), P(.44, .57, .88, .57), P(.66, .3, .66, .73),
    P(.13, .06, .21, .15), P(.04, .29, .22, .29, .1, .45), P(.07, .49, .2, .53, .2, .78, .1, .88, .42, .86, .98, .95),
  ]),
  "路": Object.freeze([ // ⻊ + 各
    P(.08, .08, .08, .3), P(.08, .08, .34, .08, .34, .3), P(.08, .3, .34, .3), P(.21, .3, .21, .8), P(.22, .54, .37, .54), P(.09, .46, .09, .86), P(.03, .9, .41, .76),
    P(.63, .04, .48, .3), P(.57, .14, .86, .14, .5, .5), P(.66, .31, .97, .48),
    P(.54, .57, .54, .95), P(.54, .57, .88, .57, .88, .95), P(.54, .93, .88, .93),
  ]),
});
// A character too small to read: a few marks in its place (its first strokes' extents), in its proportions.
const SMALL = Object.freeze([P(.2, .2, .8, .2), P(.5, .1, .5, .9), P(.2, .65, .8, .6)]);

const stillOf = (game) => !!(game?.presentation?.reduceMotion || game?.presentation?.safeMode);

// ---------------------------------------------------------------- the gourd on her back
// Her left in screen x for a facing: down (toward the camera) her left is screen right; up, screen left; in profile none.
const leftOf = (facing) => (facing === "down" ? 1 : facing === "up" ? -1 : 0);
// The spout's top in pixels for a body centre (cx, cy): where the water pours from.
export function gourdSpout(cx, cy, s, facing, out = { x: 0, y: 0 }) {
  const l = leftOf(facing), back = facing === "left" ? 1 : facing === "right" ? -1 : 0;
  if (l) { out.x = cx + L.tip[0] * l * s; out.y = cy + L.tip[1] * s; } else { out.x = cx + back * Math.abs(L.side.tip[0]) * s; out.y = cy + L.side.tip[1] * s; }
  return out;
}
// The hanging rope ends' sway: one small spring (fixed, made once) driven by dt from the change in `t` and the gourd's sideways
// movement on screen; still (reduced motion, Safe Mode, the menu sprite) it hangs straight.
const SWAY = { a: 0, v: 0, t: NaN, x: NaN };
function swayStep(t, x, still) {
  const W = L.ropes.sway;
  if (still || !Number.isFinite(t)) { SWAY.a = 0; SWAY.v = 0; SWAY.t = NaN; SWAY.x = NaN; return 0; }
  const dt = Number.isFinite(SWAY.t) ? Math.max(0, Math.min(W.dtMax, t - SWAY.t)) : 0;
  if (dt > 0) { const vx = Number.isFinite(SWAY.x) ? (x - SWAY.x) / dt : 0; SWAY.v += (-W.k * SWAY.a - W.damp * SWAY.v - vx * W.push * .01) * dt; SWAY.a = Math.max(-W.max, Math.min(W.max, SWAY.a + SWAY.v * dt)); }
  if (dt > 0 || !Number.isFinite(SWAY.t)) { SWAY.t = t; SWAY.x = x; }
  return SWAY.a;
}
const DASH = [0, 0], NODASH = []; // the rope's twist stripes (one array, reused)
// A stretch of twisted rope from (ax, ay) to (bx, by) in the current frame: a pale core, then red, yellow and white stripes.
function rope(ctx, ax, ay, bx, by, w, qx = NaN, qy = NaN) {
  const R = L.ropes, path = () => { ctx.beginPath(); ctx.moveTo(ax, ay); if (Number.isFinite(qx)) ctx.quadraticCurveTo(qx, qy, bx, by); else ctx.lineTo(bx, by); };
  ctx.lineCap = "round"; path(); ctx.strokeStyle = C.ropeShade; ctx.lineWidth = w * 1.25; ctx.stroke(); ctx.strokeStyle = C.ropeBase; ctx.lineWidth = w; ctx.stroke();
  ctx.lineCap = "butt"; const seg = Math.max(1, w * R.twist / R.thick * 1.6); DASH[0] = seg; DASH[1] = seg * 2; ctx.lineWidth = w * .8;
  for (let i = 0; i < 3; i++) { ctx.setLineDash(DASH); ctx.lineDashOffset = -i * seg; ctx.strokeStyle = C.ropeStripes[i]; path(); ctx.stroke(); }
  ctx.setLineDash(NODASH); ctx.lineDashOffset = 0; ctx.lineCap = "round";
}
// The gourd along the axis (x0, y0) -> (x1, y1) in pixels (base -> the stopper's top). `water`: 0..1 shimmer at the mouth.
// `sway`: the hanging rope ends' swing (radians).
function gourdBody(ctx, x0, y0, x1, y1, s, water, t, sway = 0, readPx = L.readPx) { // readPx: the writing's full strokes from this character size (the icon draws them smaller)
  const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy) || 1, ang = Math.atan2(dy, dx), lw = Math.max(1.2, s * .028);
  ctx.save(); ctx.translate(x0, y0); ctx.rotate(ang); ctx.lineJoin = "round"; ctx.lineCap = "round";
  const X = (f) => f * len;
  // the neck: a cylinder from the upper lobe to the mouth
  const nr = L.neck[1] * s, n0 = X(L.neck[0] - .08), n1 = X(L.mouth);
  ctx.fillStyle = C.shell; ctx.strokeStyle = C.line; ctx.lineWidth = lw; ctx.beginPath(); ctx.rect(n0, -nr, n1 - n0, nr * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = C.shellLit; ctx.fillRect(n0, -nr * .6, n1 - n0, nr * .35);
  // the lobes, the lower the larger
  for (let j = 0; j < 2; j++) { const f = j ? L.upper[0] : L.lower[0], r = j ? L.upper[1] : L.lower[1]; ctx.fillStyle = C.shell; ctx.beginPath(); ctx.ellipse(X(f), 0, r * s * 1.08, r * s, 0, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = C.shellLit; ctx.beginPath(); ctx.ellipse(X(f) + r * s * .15, -r * s * .4, r * s * .35, r * s * .2, 0, 0, 7); ctx.fill();
    ctx.fillStyle = C.shellDark; ctx.globalAlpha = .35; ctx.beginPath(); ctx.ellipse(X(f) - r * s * .1, r * s * .5, r * s * .6, r * s * .28, 0, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
  // the pinched waist, wrapped in the yellow sash (knotted, a short tail)
  { const wx = X(L.waist[0]), w = L.sash.width * s, h = (L.waist[1] + .05) * s;
    ctx.fillStyle = C.shell; ctx.beginPath(); ctx.ellipse(wx, 0, w * 1.4, L.waist[1] * s * 1.5, 0, 0, 7); ctx.fill();
    ctx.fillStyle = C.sash; ctx.strokeStyle = C.sashDark; ctx.lineWidth = lw * .8; ctx.beginPath(); ctx.rect(wx - w / 2, -h, w, h * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = C.sashDark; ctx.beginPath(); ctx.moveTo(wx - w / 6, -h); ctx.lineTo(wx + w / 6, h); ctx.stroke();
    ctx.fillStyle = C.sash; ctx.beginPath(); ctx.moveTo(wx, h * .7); ctx.lineTo(wx - L.sash.tail * s * .5, h + L.sash.tail * s); ctx.lineTo(wx + w * .1, h + L.sash.tail * s * .7); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  // the writing, vertical down each lobe (a character's up is toward the spout; read top to bottom), in yellow brush strokes
  for (const w of L.writing) { const k = w.size * s, read = k >= readPx, n = w.text.length, top = X(w.along) + k * n / 2, off = w.across * s;
    { const Fr = L.frame, p = k * Fr.pad, x0 = top - n * k - p, len = n * k + 2 * p, y0 = off - k / 2 - p, wid = k + 2 * p; // the cartouche, aligned with the column
      if (read) { for (let pass = 0; pass < 2; pass++) { ctx.strokeStyle = pass ? C.mark : C.markShade; ctx.globalAlpha = pass ? 1 : .45; ctx.lineWidth = Math.max(1, k * Fr.line) + (pass ? 0 : Math.max(1, k * .04)); ctx.lineJoin = "miter"; ctx.strokeRect(x0, y0, len, wid); } }
      else if (k >= Fr.minPx) { ctx.fillStyle = C.mark; ctx.globalAlpha = Fr.faint; ctx.fillRect(x0, y0, len, wid); }
      ctx.globalAlpha = 1; }
    for (let pass = 0; pass < 2; pass++) { ctx.strokeStyle = pass ? C.mark : C.markShade; ctx.globalAlpha = pass ? 1 : .45; ctx.lineWidth = Math.max(1, k * (read ? .09 : .14) + (pass ? 0 : Math.max(1, k * .05))); ctx.lineCap = "round"; ctx.lineJoin = "round";
      ctx.beginPath();
      for (let c = 0; c < n; c++) { const strokes = read ? GOURD_GLYPHS[w.text[c]] : SMALL, ax = top - c * k, pad = k * .08, u = k - pad * 2; // char box: along from ax (its top) down by k
        for (const st of strokes) for (let i = 0; i < st.length; i += 2) { const px = ax - pad - st[i + 1] * u, py = off + (st[i] - .5) * u; if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); } }
      ctx.stroke(); } }
  ctx.globalAlpha = 1;
  // the stopper in the mouth and its dark cap
  { const m = X(L.mouth), sl = L.stopper.len * s, sr = L.stopper.r * s; ctx.fillStyle = C.cap; ctx.strokeStyle = C.line; ctx.lineWidth = lw; ctx.beginPath(); ctx.rect(m - sl * .3, -nr * 1.15, sl * .35, nr * 2.3); ctx.fill();
    ctx.beginPath(); ctx.ellipse(m + sl * .45, 0, sl * .55, sr, 0, 0, 7); ctx.fill(); ctx.fillStyle = C.capLit; ctx.beginPath(); ctx.ellipse(m + sl * .5, -sr * .45, sl * .25, sr * .2, 0, 0, 7); ctx.fill(); }
  // the two thick ropes looped round the neck's top, and their loose ends hanging (gravity is screen-down, turned into this frame)
  { const R = L.ropes, tx = X(L.tie), rr = R.ring * s, w = Math.max(2, R.thick * s);
    for (const k of [-1, 1]) rope(ctx, tx + k * w * .55, -rr, tx + k * w * .55, rr, w, tx + k * w * 1.1, 0);
    const gx = Math.sin(ang), gy = Math.cos(ang); // screen-down in this frame
    for (let i = 0; i < 2; i++) { const L2 = R.ends[i] * s, a = sway * (i ? 1 : .7), cs = Math.cos(a), sn = Math.sin(a), hx = gx * cs - gy * sn, hy = gx * sn + gy * cs, ox = tx + (i ? w * .3 : -w * 1.1), oy = rr * .85;
      rope(ctx, ox, oy, ox + hx * L2, oy + hy * L2, w * (i ? .85 : .75), ox + hx * L2 * .5 + (i ? 1 : -1) * w * .3, oy + hy * L2 * .5); }
    ctx.fillStyle = C.ropeStripes[0]; ctx.beginPath(); ctx.arc(tx, rr * .85, w * .45, 0, 7); ctx.fill(); } // the knot
  if (water > 0) { const k = .5 + .5 * Math.sin(t * 9), m = X(L.mouth) + L.stopper.len * s; ctx.fillStyle = C.waterLit; ctx.globalAlpha = .55 * water * (.6 + .4 * k); ctx.beginPath(); ctx.arc(m, 0, s * (.05 + .03 * k), 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
  ctx.restore();
}
// The sling's two ends for a facing, in tiles from her body centre (screen x, y), into `out` [x0, y0, x1, y1].
export function gourdStrapPoints(facing, out = [0, 0, 0, 0]) {
  const T = L.strap, l = leftOf(facing);
  if (l) { out[0] = T.shoulder[0] * l; out[1] = T.shoulder[1]; out[2] = T.hip[0] * l; out[3] = T.hip[1]; }
  else { const b = facing === "left" ? 1 : -1; out[0] = T.side[0][0] * b; out[1] = T.side[0][1]; out[2] = T.side[1][0] * b; out[3] = T.side[1][1]; }
  return out;
}
const STRAP = [0, 0, 0, 0];
// The sling, clipped to her torso and out of her head's box (even-odd), so it never crosses her face or the back of her head.
function gourdStrap(ctx, cx, cy, s, facing) {
  const T = L.strap, P = gourdStrapPoints(facing, STRAP), H = T.head, B = T.torso;
  ctx.save(); try {
    ctx.beginPath(); ctx.rect(cx + B[0] * s, cy + B[1] * s, B[2] * s, B[3] * s); ctx.rect(cx + H[0] * s, cy + H[1] * s, H[2] * s, H[3] * s); ctx.clip("evenodd");
    ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(cx + P[0] * s, cy + P[1] * s); ctx.lineTo(cx + P[2] * s, cy + P[3] * s);
    ctx.strokeStyle = C.slingDark; ctx.lineWidth = Math.max(2.5, s * T.width); ctx.stroke(); ctx.strokeStyle = C.sling; ctx.lineWidth = Math.max(1.5, s * T.core); ctx.stroke();
  } finally { ctx.restore(); }
}
// The gourd slung on her back, around her sprite (renderer.ts). `layer` "back": before the body (behind her unless her back is to the
// camera); "front": after it (the whole gourd when she faces up; the chest sling when she faces the camera). (cx, cy): her body
// centre in pixels; `water` 0..1 (the spout alive while she bends).
export function drawGourdBack(ctx, cx, cy, s, facing, layer, still = false, t = 0, water = 0) {
  const l = leftOf(facing), back = facing === "up", sway = layer === "back" ? swayStep(t, cx, still) : SWAY.a * (still ? 0 : 1);
  ctx.save(); try {
    if (l) {
      if ((layer === "front") === back) gourdBody(ctx, cx + L.base[0] * l * s, cy + L.base[1] * s, cx + L.tip[0] * l * s, cy + L.tip[1] * s, s, still ? water * .6 : water, t, sway);
      if (layer === "front") gourdStrap(ctx, cx, cy, s, facing); // the sling: across her chest from the left shoulder to the right hip; seen from behind, across her back and over the gourd
    } else if (layer === "back") { // in profile: behind her, the tip tipped back over her shoulder
      const b = facing === "left" ? 1 : -1, S = L.side;
      gourdBody(ctx, cx + S.base[0] * b * s, cy + S.base[1] * s, cx + Math.abs(S.tip[0]) * b * s, cy + S.tip[1] * s, s, still ? water * .6 : water, t, sway);
    } else gourdStrap(ctx, cx, cy, s, facing); // in profile: the sling down her near side
  } finally { ctx.restore(); }
}

// The item icon: the gourd stood upright, centred on (cx, cy) in a square `size` across (the Pack's 72 units; the forge row's
// larger canvas), its writing framed and in full strokes. No fillText. Upright so the columns read straight down.
export function drawGourdIcon(ctx, cx, cy, size) {
  // along the axis (tiles): the lower lobe's bottom to the stopper's top, so the gourd's height is `fill` of the box
  const I = L.icon, A = Math.hypot(L.tip[0] - L.base[0], L.tip[1] - L.base[1]), lo = L.lower[0] * A - L.lower[1] * 1.08, hi = L.mouth * A + L.stopper.len,
    s = size * I.fill / (hi - lo), by = cy + size * I.fill / 2 + lo * s; // the base point, so the lobe's bottom sits on the box's lower edge
  ctx.save(); try { gourdBody(ctx, cx, by, cx, by - A * s, s, 0, 0, 0, I.readPx); } finally { ctx.restore(); }
}
// ---------------------------------------------------------------- Close View: the gourd slung on her back
// Built once at load (data only). `gourdSlung`: the lobes, the sash, the neck, the near-black stopper and cap, the two twisted ropes
// (red, yellow and white) at two lengths with their tassels, and the sling across her chest; `gourdScript`: 溺れ神 and 通路 in
// yellow framed columns on the lobes' backs, the same hand-authored strokes as Standard View.
function buildGourdModels() {
  const V = L.close, Cc = (h) => parseInt(h.slice(1), 16), tube = (pts, color, sides) => part(curvedTube(pts, sides), 0, 0, 0, 1, 1, 1, Cc(color)), lobe = (q, sides, bands, color) => part(ellipsoid(sides, bands), q[0], q[1], q[2], q[3], q[4], q[5], Cc(color), 0, q[0], q[2], 0, true);
  const K = V.knot, R = V.ropeR, W = V.twist, rope = (end, dy, color) => tube([[K[0], K[1] + dy, K[2], R], [(K[0] + end[0]) / 2 - W, (K[1] + end[1]) / 2 + dy + W, (K[2] + end[2]) / 2, R], [end[0], end[1] + dy, end[2], R * .8]], color, 3);
  const slung = [lobe(V.lower, 8, 3, C.shell), lobe(V.upper, 8, 2, C.shell), tube(V.sash, C.sash, 8), tube(V.tail, C.sash, 3), tube(V.neck, C.shell, 6), tube(V.stopper, C.cap, 6),
    part(ellipsoid(6, 1), V.cap[0], V.cap[1], V.cap[2], V.cap[3], V.cap[4], V.cap[5], Cc(C.cap)), tube(V.tie, C.ropeBase, 6),
    rope(V.ends[0], -W, C.ropeStripes[0]), rope(V.ends[0], W, C.ropeStripes[2]), rope(V.ends[1], -W, C.ropeStripes[1]), rope(V.ends[1], W, C.ropeStripes[0]), // the two ends, each two strands twisted
    ...V.ends.map((e, i) => part(ellipsoid(4, 1), e[0], e[1], e[2] - V.tassel * .6, V.tassel * .6, V.tassel * .6, V.tassel, Cc(i ? C.ropeStripes[2] : C.ropeStripes[1]))), // their tassels
    tube(V.sling.map((q) => [q[0], q[1], q[2], V.slingR]), C.sling, 3)];
  // the writing: (along, across) on a lobe's back -> model space, laid onto the lobe's surface (`lift` off it)
  const ay = L.close.upper[1] - L.close.lower[1], az = L.close.upper[2] - L.close.lower[2], an = Math.hypot(ay, az), Ay = ay / an, Az = az / an, Ny = Az, Nz = -Ay; // along: toward the spout; across: the characters' right
  const tris = [], at = (q, a, c) => { const y = q[1] + Ay * a + Ny * c, z = q[2] + Az * a + Nz * c, dy = (y - q[1]) / q[4], dz = (z - q[2]) / q[5]; return [q[0] - q[3] * Math.sqrt(Math.max(.05, 1 - dy * dy - dz * dz)) - V.lift, y, z]; };
  const ribbon = (q, a0, c0, a1, c1, w) => { const da = a1 - a0, dc = c1 - c0, m = Math.hypot(da, dc) || 1, na = -dc / m * w / 2, nc = da / m * w / 2, p = at(q, a0 + na, c0 + nc), r = at(q, a1 + na, c1 + nc), t = at(q, a1 - na, c1 - nc), u = at(q, a0 - na, c0 - nc); if (((r[1] - p[1]) * (t[2] - p[2]) - (r[2] - p[2]) * (t[1] - p[1])) > 0) tris.push([p, t, r], [p, u, t]); else tris.push([p, r, t], [p, t, u]); }; // wound to face out of her back (-x)
  for (let gi = 0; gi < L.writing.length; gi++) { const w = L.writing[gi], S = V.script[gi], q = V[S.lobe], k = S.size, n = w.text.length, top = k * n / 2, pad = k * .08, u = k - pad * 2;
    for (let c = 0; c < n; c++) for (const st of GOURD_GLYPHS[w.text[c]]) for (let i = 2; i < st.length; i += 2) ribbon(q, top - c * k - pad - st[i - 1] * u, S.across + (st[i - 2] - .5) * u, top - c * k - pad - st[i + 1] * u, S.across + (st[i] - .5) * u, k * V.stroke);
    const p = k * V.pad, a0 = -top - p, a1 = top + p, c0 = S.across - k / 2 - p, c1 = S.across + k / 2 + p, lw = k * V.line; // the frame round the column
    for (let j = 0; j < V.frameSegs; j++) { const b0 = a0 + (a1 - a0) * j / V.frameSegs, b1 = a0 + (a1 - a0) * (j + 1) / V.frameSegs; ribbon(q, b0, c0, b1, c0, lw); ribbon(q, b0, c1, b1, c1, lw); } /* the long sides in pieces, so they follow the lobe's curve */ ribbon(q, a0, c0 - lw / 2, a0, c1 + lw / 2, lw); ribbon(q, a1, c0 - lw / 2, a1, c1 + lw / 2, lw); }
  return Object.freeze({ gourdSlung: Object.freeze(slung), gourdScript: Object.freeze([part(tris, 0, 0, 0, 1, 1, 1, Cc(C.mark))]) });
}
export const GOURD_MODELS = buildGourdModels();
export const GOURD_CLOSE_KINDS = Object.freeze(Object.keys(GOURD_MODELS));
// ---------------------------------------------------------------- the shrine in the world
export function drawGourdShrine(ctx, o, s, now = 0) {
  const cx = (o.x + .5) * s, cy = (o.y + .75) * s, open = o.state === "opened", pulse = open ? 0 : .5 + .5 * Math.sin(now / 520 + o.x);
  ctx.save(); try {
    ctx.translate(cx, cy); ctx.scale(GOURD_FIND.drawn, GOURD_FIND.drawn); ctx.translate(-cx, -cy);
    ctx.fillStyle = "#00000044"; ctx.beginPath(); ctx.ellipse(cx, cy + s * .04, s * .34, s * .1, 0, 0, 7); ctx.fill();
    ctx.fillStyle = "#6f6a60"; ctx.fillRect(cx - s * .3, cy - s * .12, s * .6, s * .14); // the plinth
    ctx.fillStyle = "#8a8577"; ctx.fillRect(cx - s * .24, cy - s * .62, s * .48, s * .5); // the stone niche
    ctx.fillStyle = "#3a352e"; ctx.beginPath(); ctx.moveTo(cx - s * .15, cy - s * .14); ctx.lineTo(cx - s * .15, cy - s * .44); ctx.quadraticCurveTo(cx, cy - s * .58, cx + s * .15, cy - s * .44); ctx.lineTo(cx + s * .15, cy - s * .14); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#5d574c"; ctx.beginPath(); ctx.moveTo(cx - s * .3, cy - s * .6); ctx.lineTo(cx, cy - s * .78); ctx.lineTo(cx + s * .3, cy - s * .6); ctx.closePath(); ctx.fill(); // the little roof
    if (!open) {
      ctx.globalAlpha = .25 + .2 * pulse; ctx.fillStyle = C.water; ctx.beginPath(); ctx.arc(cx, cy - s * .3, s * .26, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
      gourdBody(ctx, cx - s * .04, cy - s * .18, cx + s * .06, cy - s * .5, s * .55, .6 + .4 * pulse, now / 1000);
      ctx.strokeStyle = C.line; ctx.lineWidth = Math.max(1, s * .02); ctx.beginPath(); ctx.moveTo(cx - s * .06, cy - s * .26); ctx.lineTo(cx - s * .02, cy - s * .2); ctx.lineTo(cx - s * .05, cy - s * .15); ctx.stroke(); // its crack
    }
  } finally { ctx.restore(); }
}

// ---------------------------------------------------------------- the water
const ARC = Object.freeze([0, 1, 2]); // the vortex's three spiral arms
const SPOUT = { x: 0, y: 0 };
function fistShape(ctx, x, y, a, r, alpha, steam) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.globalAlpha = alpha;
  ctx.fillStyle = steam ? C.steam : C.water; ctx.strokeStyle = C.foam; ctx.lineWidth = Math.max(1, r * .12);
  ctx.beginPath(); ctx.ellipse(0, 0, r, r * .82, 0, 0, 7); ctx.fill(); ctx.stroke(); // the fist
  ctx.fillStyle = steam ? C.white : C.waterLit; for (let k = -1; k <= 1; k++) { ctx.beginPath(); ctx.arc(r * .7, k * r * .32, r * .2, 0, 7); ctx.fill(); } // knuckles
  ctx.fillStyle = C.waterDeep; ctx.globalAlpha = alpha * .5; ctx.beginPath(); ctx.ellipse(-r * .2, r * .25, r * .35, r * .2, 0, 0, 7); ctx.fill();
  ctx.restore();
}
// The water of the gourd: everything in game.gourd (Standard View; Close View's floor through `capture`).
export function drawGourd(ctx, game, toScreen, s, t, capture = null) {
  const K = game?.gourd; if (!K) return; void capture;
  const still = stillOf(game), p = game.player, now = Number(game.lastUpdateNow) || 0, steam = typeof game.emberScale === "function" && game.emberScale() > 1; // Ember Form: scalding steam
  ctx.save(); try {
    // Slipstream's trail: faint water at her feet, growing with the stacks; bright at the cap, with a ring as it is reached
    const SL = K.slip; if (SL.n > 0 && SL.count > 1) { const N = G.slipstream.trail, k = SL.k, bright = SL.max;
      for (let j = 1; j < SL.count; j++) { const i = (SL.head - 1 - j + N * 2) % N, [x, y] = toScreen({ x: SL.trail[i * 2], y: SL.trail[i * 2 + 1] }), f = 1 - j / SL.count;
        ctx.globalAlpha = Math.min(1, (bright ? L.trail.bright : L.trail.alpha + L.trail.max * k) * f); ctx.fillStyle = bright ? C.waterLit : C.water; ctx.beginPath(); ctx.ellipse(x, y, s * (.12 + L.trail.grow * k * f), s * (.05 + .08 * k * f), 0, 0, 7); ctx.fill(); }
      ctx.globalAlpha = 1; }
    if (SL.ring > 0) { const [x, y] = toScreen({ x: p.x + .5, y: p.y + .8 }), f = SL.ring / G.slipstream.through.ring; ctx.globalAlpha = f; ctx.strokeStyle = C.waterLit; ctx.lineWidth = Math.max(1.5, s * .05); ctx.beginPath(); ctx.ellipse(x, y, s * (.3 + (still ? 0 : .35 * (1 - f))), s * (.14 + (still ? 0 : .15 * (1 - f))), 0, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; }
    // tide pools
    for (const q of K.pools) { if (!q.on) continue; const [x, y] = toScreen(q), R = G.crash.pool.radius * s, f = Math.min(1, q.left / .4); ctx.globalAlpha = .35 * f; ctx.fillStyle = C.water; ctx.beginPath(); ctx.ellipse(x, y, R, R * .55, 0, 0, 7); ctx.fill(); ctx.globalAlpha = .6 * f; ctx.strokeStyle = C.waterLit; ctx.lineWidth = Math.max(1, s * .03); ctx.stroke(); }
    ctx.globalAlpha = 1;
    // the charge ring at her feet: faint, bright at the medium (teal) and full (white) points; the ward's part grey while it recharges
    const P = K.press, [fx, fy] = toScreen({ x: p.x + .5, y: p.y + .8 }), RR = L.ring.radius * s;
    if (P.on && !P.released) {
      const c = Math.max(0, P.held - G.hold.grace), full = K.times.full || 1, k = Math.min(1, c / full), tier = P.tier;
      ctx.lineWidth = Math.max(2, s * .05); ctx.globalAlpha = L.ring.faint; ctx.strokeStyle = C.ward; ctx.beginPath(); ctx.ellipse(fx, fy, RR, RR * .5, 0, 0, 7); ctx.stroke();
      ctx.globalAlpha = tier ? L.ring.lit : L.ring.faint * 2; ctx.strokeStyle = tier === 2 ? C.white : tier === 1 ? C.teal : C.ward; ctx.beginPath(); ctx.ellipse(fx, fy, RR, RR * .5, 0, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k); ctx.stroke();
      const cool = now < (Number(game.gourdVortexReadyAt) || 0); if (cool) { ctx.globalAlpha = .35; ctx.strokeStyle = C.grey; ctx.beginPath(); ctx.ellipse(fx, fy, RR * 1.12, RR * .56, 0, -Math.PI / 2 + Math.PI * 2 * (K.times.medium / full), Math.PI * 1.5); ctx.stroke(); }
      if (!(now >= (Number(game.gourdWardReadyAt) || 0)) && !(now < (Number(game.gourdWardUntil) || 0))) { ctx.globalAlpha = .45; ctx.strokeStyle = C.grey; ctx.beginPath(); ctx.ellipse(fx, fy, RR * .85, RR * .42, 0, 0, 7); ctx.stroke(); } // no ward: a grey inner ring
      if (tier >= 1 && !P.vortex) { // the Tide Fist gathering over her left shoulder (by the spout)
        const sp = gourdSpout(fx, fy - .35 * s, s, p.facing, SPOUT), f = Math.min(1, (c - K.times.medium) / Math.max(.05, full - K.times.medium)); fistShape(ctx, sp.x, sp.y - s * .1, -Math.PI / 2, s * (.14 + .14 * f), .85, steam); }
      ctx.globalAlpha = 1;
    }
    // the ward: water columns round her; the perfect part has a gold rim
    if (now < (Number(game.gourdWardUntil) || 0)) {
      const left = (Number(game.gourdWardUntil) - now) / G.ward.ms, perfect = now < (Number(game.gourdPerfectUntil) || 0), n = G.ward.columns, W = L.ward;
      for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + (still ? 0 : t * 1.5), x = fx + Math.cos(a) * W.radius * s, y = fy + Math.sin(a) * W.radius * s * .5, h = W.height * s * Math.min(1, left * 3 + .2) * (still ? 1 : .85 + .15 * Math.sin(t * 12 + i));
        ctx.globalAlpha = .55; ctx.fillStyle = steam ? C.steam : C.water; ctx.fillRect(x - s * .045, y - h, s * .09, h);
        ctx.globalAlpha = .9; ctx.fillStyle = perfect ? C.perfect : C.foam; ctx.fillRect(x - s * .05, y - h - s * .02, s * .1, s * .04); }
      ctx.globalAlpha = 1;
    }
    if (now - (Number(game.gourdParryFlashAt) || -1e9) < 400) { const f = 1 - (now - game.gourdParryFlashAt) / 400; ctx.globalAlpha = f; ctx.strokeStyle = C.perfect; ctx.lineWidth = Math.max(2, s * .08); ctx.beginPath(); ctx.ellipse(fx, fy - s * .3, s * (.6 + (still ? 0 : .5 * (1 - f))), s * (.35 + (still ? 0 : .3 * (1 - f))), 0, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; }
    // the vortex: three spiral arms turning, spray at the rim, the gold pulse in the clap's perfect band
    const V = K.vortex; if (V.on) { const [x, y] = toScreen(V), R = G.vortex.radius * s, spin = still ? 0 : -t * 5, w = game.chargeWindow ? game.chargeWindow() : 1, Pf = G.clap.perfect, mid = (Pf[0] + Pf[1]) / 2, half = (Pf[1] - Pf[0]) / 2 * w, gold = V.age >= mid - half && V.age <= mid + half;
      ctx.globalAlpha = .25; ctx.fillStyle = C.waterDeep; ctx.beginPath(); ctx.ellipse(x, y, R, R * .55, 0, 0, 7); ctx.fill();
      ctx.globalAlpha = .85; ctx.strokeStyle = steam ? C.steam : C.waterLit; ctx.lineWidth = Math.max(2, s * .06);
      for (const k of ARC) { ctx.beginPath(); for (let i = 0; i <= 12; i++) { const f = i / 12, r = R * (1 - f * .9), q = spin + k * Math.PI * 2 / 3 + f * 3.2; i ? ctx.lineTo(x + Math.cos(q) * r, y + Math.sin(q) * r * .55) : ctx.moveTo(x + Math.cos(q) * r, y + Math.sin(q) * r * .55); } ctx.stroke(); }
      if (gold) { ctx.globalAlpha = still ? .7 : .5 + .4 * Math.sin(t * 24); ctx.strokeStyle = C.perfect; ctx.lineWidth = Math.max(2, s * .07); ctx.beginPath(); ctx.ellipse(x, y, R * 1.05, R * .58, 0, 0, 7); ctx.stroke(); }
      ctx.globalAlpha = 1; }
    // the clap's two hands slamming together across the aim
    const CL = K.clap; if (CL.life > 0) { const [x, y] = toScreen(CL), f = CL.life / G.clap.life, close = still ? 0 : Math.max(0, (f - .5) * 2), nx = -CL.ay, ny = CL.ax, Lh = G.clap.length / 2 * s;
      for (const sd of [-1, 1]) { const d = (sd < 0 ? CL.neg : CL.pos) * s * close, hx = x + nx * sd * d, hy = y + ny * sd * d * .55;
        ctx.globalAlpha = (CL.echo ? G.extra.alpha : 1) * Math.min(1, f * 1.6); ctx.strokeStyle = steam ? C.steam : C.water; ctx.lineWidth = Math.max(3, s * .16); ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(hx - CL.ax * Lh, hy - CL.ay * Lh * .55); ctx.lineTo(hx + CL.ax * Lh, hy + CL.ay * Lh * .55); ctx.stroke();
        ctx.strokeStyle = CL.kind === "perfect" ? C.perfect : C.foam; ctx.lineWidth = Math.max(1, s * .04); ctx.stroke(); }
      ctx.globalAlpha = 1; }
    // the Tide Fist
    const TF = K.tide; if (TF.life > 0) { const [x, y] = toScreen(TF), f = TF.life / G.tide.life; fistShape(ctx, x, y - s * (TF.punch ? .3 : .25 + .4 * f), Math.atan2(TF.ay, TF.ax), s * .36, Math.min(1, f * 1.5), steam); }
    // the water pours from the spout (above her left shoulder) down to each of her fists while it runs out along the ground
    { let first = true; const sp = gourdSpout(fx, fy - .35 * s, s, p.facing, SPOUT);
      for (const r of K.ripples) { if (!r.on || r.phase !== "run") continue; const [x, y] = toScreen(r);
        if (first) { ctx.strokeStyle = steam ? C.steam : C.water; ctx.lineWidth = Math.max(1.5, s * .05); ctx.globalAlpha = .7; first = false; }
        ctx.beginPath(); ctx.moveTo(sp.x, sp.y); ctx.quadraticCurveTo(sp.x + (x - sp.x) * .2, sp.y - s * .25, x, y); ctx.stroke(); }
      ctx.globalAlpha = 1; }
    // ripples and fists (hers, then the echo and clone hands, fainter and smaller)
    for (const pool of [K.ripples, K.extras]) for (const r of pool) { if (!r.on) continue; const [x, y] = toScreen(r), a = Math.atan2(r.dy, r.dx), al = r.kind === "own" ? 1 : G.extra.alpha;
      if (r.phase === "run") { ctx.globalAlpha = .8 * al; ctx.strokeStyle = C.waterLit; ctx.lineWidth = Math.max(1.5, s * .04); ctx.beginPath(); ctx.moveTo(x - Math.cos(a - .5) * s * .3, y - Math.sin(a - .5) * s * .3 * .55); ctx.lineTo(x, y); ctx.lineTo(x - Math.cos(a + .5) * s * .3, y - Math.sin(a + .5) * s * .3 * .55); ctx.stroke(); } // the V-wake
      else { const rise = r.phase === "rise" ? Math.min(1, r.t / G.fist.contact) : 1, fade = r.phase === "fade" ? 1 - r.t / G.fist.fade : 1; fistShape(ctx, x + r.hand * s * .05, y - s * .25 * rise, r.crash ? 0 : a, s * (r.crash ? .3 : .17) * r.scale, al * fade, steam); } }
    for (const f of K.splashes) { if (!(f.life > 0)) continue; const [x, y] = toScreen(f), k = f.life / f.max, R = f.r * s * (still ? 1 : 1.2 - .3 * k); ctx.globalAlpha = .55 * k; ctx.strokeStyle = f.kind === "parry" ? C.perfect : C.foam; ctx.lineWidth = Math.max(1.5, s * .05 * k); ctx.beginPath(); ctx.ellipse(x, y, R, R * .55, 0, 0, 7); ctx.stroke(); }
    ctx.globalAlpha = 1;
  } finally { ctx.restore(); }
}
